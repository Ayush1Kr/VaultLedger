using System.Data;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class SplitPaymentService : ISplitPaymentService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IAuditService _audit;
    private readonly IFraudService _fraud;

    public SplitPaymentService(VaultLedgerDbContext db, IAuditService audit, IFraudService fraud)
    {
        _db = db;
        _audit = audit;
        _fraud = fraud;
    }

    public async Task<SplitPaymentResult> ExecuteAsync(SplitPaymentRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.IdempotencyKey) || request.IdempotencyKey.Length > 80)
            return new(false, null, "A valid idempotency key is required.");
        if (request.Legs.Count == 0 || request.Legs.Any(l => l.Amount <= 0))
            return new(false, null, "At least one vendor leg with a positive amount is required.");
        if (request.PlatformCommission < 0 || (request.PlatformCommission > 0 && !request.PlatformCommissionAccountId.HasValue))
            return new(false, null, "A commission account is required when the commission is greater than zero.");

        var reference = $"SPLIT-{request.IdempotencyKey}";
        var existing = await _db.SplitPayments.FirstOrDefaultAsync(p => p.ReferenceNumber == reference, ct);
        if (existing != null)
            return new(existing.Status == "Completed", existing.ReferenceNumber,
                existing.Status == "Completed" ? null : "A prior request with this idempotency key did not complete.");

        var vendorIds = request.Legs.Select(l => l.VendorAccountId).ToArray();
        if (vendorIds.Distinct().Count() != vendorIds.Length || vendorIds.Contains(request.BuyerAccountId))
            return new(false, null, "The buyer and each vendor must use different accounts.");

        var total = request.Legs.Sum(l => l.Amount) + request.PlatformCommission;
        if (total <= 0)
            return new(false, null, "The total payment must be greater than zero.");

        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var accountIds = vendorIds.Append(request.BuyerAccountId)
                .Concat(request.PlatformCommission > 0 ? new[] { request.PlatformCommissionAccountId!.Value } : Array.Empty<int>())
                .Distinct()
                .OrderBy(id => id)
                .ToArray();
            var accounts = new Dictionary<int, Account>();
            foreach (var id in accountIds)
            {
                var account = await _db.Accounts
                    .FromSqlInterpolated($"SELECT * FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = {id}")
                    .FirstOrDefaultAsync(ct);
                if (account == null) return await Reject(tx, "One or more accounts could not be found.", ct);
                accounts.Add(id, account);
            }

            var buyer = accounts[request.BuyerAccountId];
            var creditAccounts = request.Legs.Select(l => accounts[l.VendorAccountId]).ToList();
            var commissionAccount = request.PlatformCommissionAccountId.HasValue
                ? accounts.GetValueOrDefault(request.PlatformCommissionAccountId.Value)
                : null;
            if (buyer.Status != AccountStatus.Active || creditAccounts.Any(a => a.Status != AccountStatus.Active))
                return await Reject(tx, "Buyer and vendor accounts must be active.", ct);
            if (request.PlatformCommission > 0 && (commissionAccount == null || commissionAccount.AccountType != AccountType.InternalGL))
                return await Reject(tx, "The commission account must be an internal GL account.", ct);

            var currency = await _db.Currencies.FirstOrDefaultAsync(c => c.Code == request.CurrencyCode && c.IsActive, ct);
            if (currency == null) return await Reject(tx, "The requested currency is not active.", ct);
            if (accounts.Values.Any(a => a.LedgerBalance.CurrencyCode != request.CurrencyCode))
                return await Reject(tx, "All split accounts must use the requested currency.", ct);
            if (buyer.AvailableBalance.Amount < total)
                return await Reject(tx, "The buyer account has insufficient available balance.", ct);

            var fraud = await _fraud.EvaluateAsync(buyer.CustomerId, buyer.Id, total, request.CurrencyCode, ct);
            if (fraud.Action != FraudAction.Allow)
            {
                // Persist the fraud alert (and any account freeze) so staff can review it.
                if (fraud.Action == FraudAction.BlockAndFreeze)
                {
                    buyer.Status = AccountStatus.Frozen;
                    _db.Accounts.Update(buyer);
                    await _db.SaveChangesAsync(ct);
                }
                await tx.CommitAsync(ct);
                return new(false, null, $"Split payment was not authorized: {fraud.Reason}");
            }

            buyer.LedgerBalance = buyer.LedgerBalance - new Money(total, request.CurrencyCode);
            for (var i = 0; i < request.Legs.Count; i++)
                creditAccounts[i].LedgerBalance = creditAccounts[i].LedgerBalance + new Money(request.Legs[i].Amount, request.CurrencyCode);
            if (request.PlatformCommission > 0)
                commissionAccount!.LedgerBalance = commissionAccount.LedgerBalance + new Money(request.PlatformCommission, request.CurrencyCode);

            var journal = new JournalHeader
            {
                ReferenceNumber = $"JNL-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid():N}"[..21].ToUpperInvariant(),
                Description = "Split payment",
                TransactionDate = DateTime.UtcNow,
                Status = JournalStatus.Posted,
                CreatedBy = request.CreatedBy
            };
            var split = new SplitPayment
            {
                ReferenceNumber = reference,
                BuyerAccountId = buyer.Id,
                TotalAmount = new Money(total, request.CurrencyCode),
                PlatformCommission = new Money(request.PlatformCommission, request.CurrencyCode),
                PlatformCommissionAccountId = commissionAccount?.Id,
                Status = "Completed",
                JournalHeader = journal,
                CreatedAt = DateTime.UtcNow
            };
            foreach (var leg in request.Legs)
                split.Legs.Add(new SplitPaymentLeg
                {
                    VendorAccountId = leg.VendorAccountId,
                    Amount = new Money(leg.Amount, request.CurrencyCode)
                });

            _db.SplitPayments.Add(split);
            _db.Accounts.UpdateRange(accounts.Values);
            _db.JournalLines.Add(new JournalLine
            {
                JournalHeader = journal,
                AccountId = buyer.Id,
                CurrencyId = currency.Id,
                EntryType = EntryType.Debit,
                Amount = new Money(total, request.CurrencyCode),
                Narration = "Split payment buyer debit"
            });
            for (var i = 0; i < request.Legs.Count; i++)
                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeader = journal,
                    AccountId = creditAccounts[i].Id,
                    CurrencyId = currency.Id,
                    EntryType = EntryType.Credit,
                    Amount = new Money(request.Legs[i].Amount, request.CurrencyCode),
                    Narration = "Split payment vendor credit"
                });
            if (request.PlatformCommission > 0)
                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeader = journal,
                    AccountId = commissionAccount!.Id,
                    CurrencyId = currency.Id,
                    EntryType = EntryType.Credit,
                    Amount = new Money(request.PlatformCommission, request.CurrencyCode),
                    Narration = "Platform commission"
                });

            await _db.SaveChangesAsync(ct);
            await _audit.AppendAsync("SplitPayment", split.Id, "POST", reference, request.CreatedBy, null,
                journal.Id, ct);
            await tx.CommitAsync(ct);
            return new(true, reference, null);
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            return new(false, null, ex.Message);
        }
    }

    private static async Task<SplitPaymentResult> Reject(
        Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction tx, string message, CancellationToken ct)
    {
        await tx.RollbackAsync(ct);
        return new(false, null, message);
    }
}
