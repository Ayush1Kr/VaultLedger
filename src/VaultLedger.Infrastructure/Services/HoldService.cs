using System.Data;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class HoldService : IHoldService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IAuditService _audit;

    public HoldService(VaultLedgerDbContext db, IAuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task<HoldResult> PlaceHoldAsync(int accountId, decimal amount, string currencyCode, string purpose,
        string? authReference, string createdBy, CancellationToken ct = default)
    {
        if (amount <= 0)
            return new HoldResult(false, 0, "Hold amount must be greater than zero");
        if (string.IsNullOrWhiteSpace(purpose))
            return new HoldResult(false, 0, "Purpose is required");
        if (string.IsNullOrWhiteSpace(currencyCode))
            return new HoldResult(false, 0, "Currency is required");

        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var acct = await _db.Accounts
                .FromSqlInterpolated<Account>($"SELECT * FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = {accountId}")
                .FirstOrDefaultAsync(ct);
            if (acct == null) return new HoldResult(false, 0, "Account not found");
            if (acct.Status != AccountStatus.Active) return new HoldResult(false, 0, "Account not active");
            if (!string.Equals(acct.LedgerBalance.CurrencyCode, currencyCode.Trim(), StringComparison.OrdinalIgnoreCase))
                return new HoldResult(false, 0, $"Currency mismatch: account {acct.AccountNumber} is in {acct.LedgerBalance.CurrencyCode}");
            if (acct.AccountType == AccountType.InternalGL)
                return new HoldResult(false, 0, "Holds cannot be placed on internal GL accounts");

            var money = new Money(amount, currencyCode.Trim().ToUpperInvariant());
            if (acct.AvailableBalance.Amount < amount)
                return new HoldResult(false, 0, "Insufficient available balance for hold");

            var hold = new Hold
            {
                AccountId = accountId,
                Amount = money,
                Status = HoldStatus.Active,
                Purpose = purpose.Trim(),
                AuthorizationReference = string.IsNullOrWhiteSpace(authReference) ? null : authReference.Trim(),
                ExpiresAt = DateTime.UtcNow.AddDays(7),
                CreatedAt = DateTime.UtcNow
            };
            _db.Holds.Add(hold);

            // Increase hold balance (reserves funds; available balance drops, ledger stays unchanged)
            acct.HoldBalance = acct.HoldBalance + money;
            acct.UpdatedAt = DateTime.UtcNow;
            _db.Accounts.Update(acct);

            await _db.SaveChangesAsync(ct);
            await _audit.AppendAsync("Hold", hold.Id, "CREATE", $"Hold {money} on account {acct.AccountNumber}", createdBy, previousHash: null, ct: ct);
            await tx.CommitAsync(ct);

            return new HoldResult(true, hold.Id, null);
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            return new HoldResult(false, 0, $"Hold placement failed: {ex.Message}");
        }
    }

    public async Task<HoldResult> CaptureHoldAsync(int holdId, string? journalRef, string decidedBy, CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var hold = await _db.Holds
                .Include(h => h.Account)
                .FirstOrDefaultAsync(h => h.Id == holdId, ct);
            if (hold == null) return new HoldResult(false, 0, "Hold not found");
            if (hold.Status != HoldStatus.Active) return new HoldResult(false, 0, $"Hold is already {hold.Status}");

            var acct = hold.Account;
            if (acct.LedgerBalance.Amount < hold.Amount.Amount)
                return new HoldResult(false, 0, "Account ledger balance is insufficient to capture this hold");

            hold.Status = HoldStatus.Captured;
            hold.CapturedAt = DateTime.UtcNow;
            _db.Holds.Update(hold);

            // Convert hold to actual ledger debit: reduce LedgerBalance and HoldBalance by hold amount
            acct.LedgerBalance = acct.LedgerBalance - hold.Amount;
            acct.HoldBalance = acct.HoldBalance - hold.Amount;
            acct.UpdatedAt = DateTime.UtcNow;
            _db.Accounts.Update(acct);

            // Record a balanced journal entry (Debit customer account, Credit InternalGL clearing) when a GL account exists.
            var glAccount = await _db.Accounts
                .Where(a => a.AccountType == AccountType.InternalGL
                    && a.Status == AccountStatus.Active
                    && a.CurrencyId == acct.CurrencyId)
                .OrderBy(a => a.AccountNumber.StartsWith(SystemLedgerProvisioner.ClearingAccountPrefix) ? 0 : 1)
                .ThenBy(a => a.Id)
                .FirstOrDefaultAsync(ct);

            if (glAccount != null)
            {
                var journal = new JournalHeader
                {
                    ReferenceNumber = $"HOLD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8]}".ToUpperInvariant(),
                    Description = $"Hold capture #{hold.Id}: {hold.Purpose}",
                    TransactionDate = DateTime.UtcNow,
                    Status = JournalStatus.Posted,
                    CreatedBy = decidedBy
                };
                _db.JournalHeaders.Add(journal);
                await _db.SaveChangesAsync(ct);

                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeaderId = journal.Id,
                    AccountId = acct.Id,
                    CurrencyId = acct.CurrencyId,
                    EntryType = EntryType.Debit,
                    Amount = hold.Amount,
                    Narration = journalRef ?? $"Hold capture: {hold.Purpose}"
                });
                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeaderId = journal.Id,
                    AccountId = glAccount.Id,
                    CurrencyId = acct.CurrencyId,
                    EntryType = EntryType.Credit,
                    Amount = hold.Amount,
                    Narration = journalRef ?? $"Hold capture contra: {hold.Purpose}"
                });
            }

            await _db.SaveChangesAsync(ct);
            await _audit.AppendAsync("Hold", hold.Id, "CAPTURE", $"Captured {hold.Amount}", decidedBy, previousHash: null, ct: ct);
            await tx.CommitAsync(ct);
            return new HoldResult(true, hold.Id, null);
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            return new HoldResult(false, 0, $"Hold capture failed: {ex.Message}");
        }
    }

    public async Task<HoldResult> ReleaseHoldAsync(int holdId, string decidedBy, CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var hold = await _db.Holds
                .Include(h => h.Account)
                .FirstOrDefaultAsync(h => h.Id == holdId, ct);
            if (hold == null) return new HoldResult(false, 0, "Hold not found");
            if (hold.Status != HoldStatus.Active) return new HoldResult(false, 0, $"Hold is already {hold.Status}");

            hold.Status = HoldStatus.Released;
            hold.ReleasedAt = DateTime.UtcNow;
            _db.Holds.Update(hold);

            var acct = hold.Account;
            acct.HoldBalance = acct.HoldBalance - hold.Amount;
            acct.UpdatedAt = DateTime.UtcNow;
            _db.Accounts.Update(acct);

            await _db.SaveChangesAsync(ct);
            await _audit.AppendAsync("Hold", hold.Id, "RELEASE", $"Released {hold.Amount}", decidedBy, previousHash: null, ct: ct);
            await tx.CommitAsync(ct);
            return new HoldResult(true, hold.Id, null);
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            return new HoldResult(false, 0, $"Hold release failed: {ex.Message}");
        }
    }
}
