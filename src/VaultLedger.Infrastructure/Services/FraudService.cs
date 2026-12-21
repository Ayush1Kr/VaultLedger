using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class FraudService : IFraudService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IMemoryCache _cache;

    public FraudService(VaultLedgerDbContext db, IMemoryCache cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task<FraudEvaluation> EvaluateAsync(int customerId, int? accountId, decimal amount, string currencyCode, CancellationToken ct = default)
    {
        var triggered = new List<string>();
        var action = FraudAction.Allow;

        // Velocity: max 10 tx per 5-min window per customer (Redis stand-in = MemoryCache)
        var velocityKey = $"vel:{customerId}";
        var count = _cache.Get<int>(velocityKey) + 1;
        _cache.Set(velocityKey, count, TimeSpan.FromMinutes(5));
        if (count > 10)
        {
            triggered.Add("VELOCITY");
            action = FraudAction.BlockAndFreeze;
        }

        // Amount anomaly: > 3x the user's 30-day average credit
        var thirtyDaysAgo = DateTime.UtcNow.AddDays(-30);
        var avgTx = await _db.JournalLines
            .Where(jl => jl.JournalHeader.TransactionDate >= thirtyDaysAgo
                      && jl.EntryType == EntryType.Credit
                      && jl.Currency.Code == currencyCode)
            .AverageAsync(jl => (double?)jl.AmountAmount, ct) ?? 0;
        if (avgTx > 0 && amount > (decimal)(avgTx * 3))
        {
            triggered.Add("AMOUNT_ANOMALY");
            if (action == FraudAction.Allow) action = FraudAction.HoldForReview;
        }

        // Blacklist: frozen KYC
        var customer = await _db.Customers.FindAsync(new object[] { customerId }, ct);
        if (customer != null && customer.KYCStatus == KYCStatus.Frozen)
        {
            triggered.Add("BLACKLIST");
            action = FraudAction.BlockAndFreeze;
        }

        if (triggered.Count > 0)
        {
            _db.FraudAlerts.Add(new FraudAlert
            {
                AlertCode = $"FRAUD-{DateTime.UtcNow:yyyyMMddHHmmss}-{customerId}",
                CustomerId = customerId,
                AccountId = accountId,
                RuleCode = string.Join(",", triggered),
                ActionTaken = action,
                DetailsJson = JsonSerializer.Serialize(new { amount, currencyCode, count, avgTx }),
                Status = "Open",
                CreatedAt = DateTime.UtcNow
            });
            await _db.SaveChangesAsync(ct);
        }

        return new FraudEvaluation(action, action == FraudAction.BlockAndFreeze, triggered.ToArray(),
            triggered.Count > 0 ? string.Join("; ", triggered) : "Passed");
    }
}
