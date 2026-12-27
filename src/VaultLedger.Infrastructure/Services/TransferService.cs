using System.Data;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class TransferService : ITransferService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IAuditService _audit;
    private readonly IFraudService _fraud;

    public TransferService(VaultLedgerDbContext db, IAuditService audit, IFraudService fraud)
    {
        _db = db;
        _audit = audit;
        _fraud = fraud;
    }

    public async Task<TransferResult> TransferAsync(TransferRequest request, CancellationToken ct = default)
    {
        // Idempotency: return cached receipt for duplicate retries
        var existingKey = await _db.IdempotencyKeys
            .FirstOrDefaultAsync(k => k.Key == request.IdempotencyKey, ct);
        if (existingKey != null)
            return new TransferResult(true, existingKey.ReceiptReference, null, null);

        // Deterministic locking order: lock smaller AccountId first (deadlock prevention)
        var (firstId, secondId) = request.DebitAccountId < request.CreditAccountId
            ? (request.DebitAccountId, request.CreditAccountId)
            : (request.CreditAccountId, request.DebitAccountId);

        using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        try
        {
            var firstAcct = await _db.Accounts
                .FromSqlInterpolated<Account>($"SELECT * FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = {firstId}")
                .FirstOrDefaultAsync(ct);
            var secondAcct = await _db.Accounts
                .FromSqlInterpolated<Account>($"SELECT * FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = {secondId}")
                .FirstOrDefaultAsync(ct);

            var debitAcct = request.DebitAccountId == firstId ? firstAcct : secondAcct;
            var creditAcct = request.CreditAccountId == firstId ? firstAcct : secondAcct;

            if (debitAcct == null) throw new AccountNotFoundException($"Debit account {request.DebitAccountId} not found");
            if (creditAcct == null) throw new AccountNotFoundException($"Credit account {request.CreditAccountId} not found");
            if (debitAcct.Status != AccountStatus.Active)
                throw new AccountFrozenException($"Debit account {debitAcct.AccountNumber} is {debitAcct.Status}");
            if (creditAcct.Status != AccountStatus.Active)
                throw new AccountFrozenException($"Credit account {creditAcct.AccountNumber} is {creditAcct.Status}");

            var currency = await _db.Currencies.FirstOrDefaultAsync(c => c.Code == request.CurrencyCode, ct)
                ?? throw new VaultLedgerException($"Currency {request.CurrencyCode} not found", "INVALID_CURRENCY");

            // Fraud evaluation
            var fraud = await _fraud.EvaluateAsync(debitAcct.CustomerId, debitAcct.Id, request.Amount, request.CurrencyCode, ct);
            if (fraud.Action == FraudAction.BlockAndFreeze)
            {
                debitAcct.Status = AccountStatus.Frozen;
                _db.Accounts.Update(debitAcct);
                await _db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return new TransferResult(false, null, "Transaction blocked and account frozen due to fraud rule", null);
            }
            if (fraud.Action == FraudAction.HoldForReview)
            {
                // Persist the fraud alert created during evaluation so staff can review it.
                await tx.CommitAsync(ct);
                return new TransferResult(false, null, "Transaction held for manual review (fraud)", null);
            }

            var amount = new Money(request.Amount, request.CurrencyCode);

            // Same-currency transfer only in this phase
            if (debitAcct.LedgerBalance.CurrencyCode != request.CurrencyCode ||
                creditAcct.LedgerBalance.CurrencyCode != request.CurrencyCode)
                throw new VaultLedgerException("Cross-currency transfers require FX service", "CROSS_CURRENCY_NOT_IMPL");

            var available = debitAcct.AvailableBalance;
            if (available.Amount < amount.Amount)
                throw new InsufficientFundsException($"Insufficient funds. Available: {available}");

            if (debitAcct.MinimumBalance.HasValue && debitAcct.OverdraftLimit == null)
            {
                var postDebit = debitAcct.LedgerBalance.Amount - amount.Amount;
                if (postDebit < debitAcct.MinimumBalance.Value)
                    throw new InsufficientFundsException($"Would breach minimum balance {debitAcct.MinimumBalance}");
            }

            // Apply double-entry movement to balances
            debitAcct.LedgerBalance = debitAcct.LedgerBalance - amount;
            creditAcct.LedgerBalance = creditAcct.LedgerBalance + amount;

            // Build journal
            var journal = new JournalHeader
            {
                ReferenceNumber = $"JNL-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8]}".ToUpper(),
                IdempotencyKey = request.IdempotencyKey,
                Description = request.Description,
                TransactionDate = DateTime.UtcNow,
                Status = JournalStatus.Posted,
                CreatedBy = request.CreatedBy
            };
            _db.JournalHeaders.Add(journal);
            await _db.SaveChangesAsync(ct);

            _db.JournalLines.Add(new JournalLine
            {
                JournalHeaderId = journal.Id,
                AccountId = debitAcct.Id,
                CurrencyId = currency.Id,
                EntryType = EntryType.Debit,
                Amount = amount,
                Narration = request.Narration,
                ExternalReference = request.ExternalReference
            });
            _db.JournalLines.Add(new JournalLine
            {
                JournalHeaderId = journal.Id,
                AccountId = creditAcct.Id,
                CurrencyId = currency.Id,
                EntryType = EntryType.Credit,
                Amount = amount,
                Narration = request.Narration,
                ExternalReference = request.ExternalReference
            });

            // Idempotency receipt
            _db.IdempotencyKeys.Add(new IdempotencyKey
            {
                Key = request.IdempotencyKey,
                ReceiptReference = journal.ReferenceNumber,
                ResponsePayload = $"Transferred {amount} from {debitAcct.AccountNumber} to {creditAcct.AccountNumber}",
                ExpiresAt = DateTime.UtcNow.AddDays(90)
            });

            _db.Accounts.Update(debitAcct);
            _db.Accounts.Update(creditAcct);

            await _audit.AppendAsync("JournalHeader", journal.Id, "CREATE",
                $"{request.Description} {amount}", request.CreatedBy, previousHash: null, journalHeaderId: journal.Id, ct: ct);

            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return new TransferResult(true, journal.ReferenceNumber, null, ToDto(journal, debitAcct, creditAcct));
        }
        catch (VaultLedgerException)
        {
            await tx.RollbackAsync(ct);
            throw;
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            if (ex is VaultLedgerException vle) throw vle;
            throw new VaultLedgerException($"Transfer failed: {ex.Message}", "TRANSFER_FAILED");
        }
    }

    public async Task<TransferResult> ReverseAsync(int journalId, string reason, string reversedBy, CancellationToken ct = default)
    {
        using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var original = await _db.JournalHeaders
                .Include(j => j.Lines)
                .FirstOrDefaultAsync(j => j.Id == journalId, ct);
            if (original == null)
                return new TransferResult(false, null, "Journal entry not found", null);
            if (original.ReversedFromJournalId != null)
                return new TransferResult(false, null, "Reversal journals cannot be reversed again", null);
            if (original.Lines.Count != 2)
                return new TransferResult(false, null, "Only two-line transfer journals can be reversed", null);

            var alreadyReversed = await _db.JournalHeaders
                .AnyAsync(j => j.ReversedFromJournalId == original.ReferenceNumber, ct);
            if (alreadyReversed)
                return new TransferResult(false, null, $"Journal {original.ReferenceNumber} has already been reversed", null);

            var originalDebit = original.Lines.FirstOrDefault(l => l.EntryType == EntryType.Debit);
            var originalCredit = original.Lines.FirstOrDefault(l => l.EntryType == EntryType.Credit);
            if (originalDebit == null || originalCredit == null ||
                originalDebit.AmountAmount != originalCredit.AmountAmount ||
                originalDebit.AmountCurrency != originalCredit.AmountCurrency)
                return new TransferResult(false, null, "Journal is not a balanced two-line transfer", null);

            // Reversal debits the original receiver (credit line account) and credits the original sender.
            var debitAccountId = originalCredit.AccountId;
            var creditAccountId = originalDebit.AccountId;
            var amount = new Money(originalDebit.AmountAmount, originalDebit.AmountCurrency);

            var (firstId, secondId) = debitAccountId < creditAccountId
                ? (debitAccountId, creditAccountId)
                : (creditAccountId, debitAccountId);

            var firstAcct = await _db.Accounts
                .FromSqlInterpolated<Account>($"SELECT * FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = {firstId}")
                .FirstOrDefaultAsync(ct);
            var secondAcct = await _db.Accounts
                .FromSqlInterpolated<Account>($"SELECT * FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = {secondId}")
                .FirstOrDefaultAsync(ct);
            var debitAcct = debitAccountId == firstId ? firstAcct : secondAcct;
            var creditAcct = creditAccountId == firstId ? firstAcct : secondAcct;

            if (debitAcct == null || creditAcct == null)
                return new TransferResult(false, null, "One of the accounts for this journal no longer exists", null);
            if (debitAcct.Status != AccountStatus.Active)
                throw new AccountFrozenException($"Account {debitAcct.AccountNumber} is {debitAcct.Status}");
            if (debitAcct.AvailableBalance.Amount < amount.Amount)
                throw new InsufficientFundsException($"Receiver account {debitAcct.AccountNumber} has insufficient available funds to reverse this transfer");

            debitAcct.LedgerBalance = debitAcct.LedgerBalance - amount;
            creditAcct.LedgerBalance = creditAcct.LedgerBalance + amount;

            var reversal = new JournalHeader
            {
                ReferenceNumber = $"REV-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8]}".ToUpper(),
                IdempotencyKey = $"REV-{original.ReferenceNumber}",
                Description = $"Reversal of {original.ReferenceNumber}: {reason}",
                TransactionDate = DateTime.UtcNow,
                Status = JournalStatus.Posted,
                ReversedFromJournalId = original.ReferenceNumber,
                ReversalReason = reason,
                CreatedBy = reversedBy
            };
            _db.JournalHeaders.Add(reversal);
            await _db.SaveChangesAsync(ct);

            _db.JournalLines.Add(new JournalLine
            {
                JournalHeaderId = reversal.Id,
                AccountId = debitAcct.Id,
                CurrencyId = originalDebit.CurrencyId,
                EntryType = EntryType.Debit,
                Amount = amount,
                Narration = $"Reversal: {reason}"
            });
            _db.JournalLines.Add(new JournalLine
            {
                JournalHeaderId = reversal.Id,
                AccountId = creditAcct.Id,
                CurrencyId = originalDebit.CurrencyId,
                EntryType = EntryType.Credit,
                Amount = amount,
                Narration = $"Reversal: {reason}"
            });

            _db.Accounts.Update(debitAcct);
            _db.Accounts.Update(creditAcct);

            await _audit.AppendAsync("JournalHeader", reversal.Id, "REVERSE",
                $"Reversal of {original.ReferenceNumber}: {reason} ({amount})", reversedBy,
                previousHash: null, journalHeaderId: reversal.Id, ct: ct);

            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return new TransferResult(true, reversal.ReferenceNumber, null, null);
        }
        catch (VaultLedgerException)
        {
            await tx.RollbackAsync(ct);
            throw;
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            throw new VaultLedgerException($"Reversal failed: {ex.Message}", "REVERSAL_FAILED");
        }
    }

    private static JournalHeaderDto ToDto(JournalHeader j, Account d, Account c)
    {
        return new JournalHeaderDto(
            j.Id, j.ReferenceNumber, j.Description, j.TransactionDate, j.Status.ToString(),
            new List<JournalLineDto>
            {
                new(d.Id, d.Id, d.AccountNumber, EntryType.Debit, d.LedgerBalance.Amount, d.LedgerBalance.CurrencyCode, null),
                new(c.Id, c.Id, c.AccountNumber, EntryType.Credit, c.LedgerBalance.Amount, c.LedgerBalance.CurrencyCode, null)
            });
    }
}
