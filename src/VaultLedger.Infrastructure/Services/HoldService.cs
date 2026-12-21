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
        var acct = await _db.Accounts.FindAsync(new object[] { accountId }, ct);
        if (acct == null) return new HoldResult(false, 0, "Account not found");
        if (acct.Status != AccountStatus.Active) return new HoldResult(false, 0, "Account not active");

        var money = new Money(amount, currencyCode);
        if (acct.AvailableBalance.Amount < amount)
            return new HoldResult(false, 0, "Insufficient available balance for hold");

        var hold = new Hold
        {
            AccountId = accountId,
            Amount = money,
            Status = HoldStatus.Active,
            Purpose = purpose,
            AuthorizationReference = authReference,
            ExpiresAt = DateTime.UtcNow.AddDays(7),
            CreatedAt = DateTime.UtcNow
        };
        _db.Holds.Add(hold);

        // Increase hold balance
        acct.HoldBalance = acct.HoldBalance + money;
        _db.Accounts.Update(acct);

        await _db.SaveChangesAsync(ct);
        await _audit.AppendAsync("Hold", hold.Id, "CREATE", $"Hold {money} on account {acct.AccountNumber}", createdBy, previousHash: null, ct: ct);

        return new HoldResult(true, hold.Id, null);
    }

    public async Task<HoldResult> CaptureHoldAsync(int holdId, string? journalRef, string decidedBy, CancellationToken ct = default)
    {
        var hold = await _db.Holds.Include(h => h.Account).FirstOrDefaultAsync(h => h.Id == holdId, ct);
        if (hold == null) return new HoldResult(false, 0, "Hold not found");
        if (hold.Status != HoldStatus.Active) return new HoldResult(false, 0, "Hold not active");

        hold.Status = HoldStatus.Captured;
        hold.CapturedAt = DateTime.UtcNow;
        _db.Holds.Update(hold);

        // Convert hold to actual ledger debit: reduce LedgerBalance by hold amount, reduce HoldBalance by same (net: ledger down, hold down)
        var acct = hold.Account;
        acct.LedgerBalance = acct.LedgerBalance - hold.Amount;
        acct.HoldBalance = acct.HoldBalance - hold.Amount;
        _db.Accounts.Update(acct);

        await _db.SaveChangesAsync(ct);
        await _audit.AppendAsync("Hold", hold.Id, "CAPTURE", $"Captured {hold.Amount}", decidedBy, previousHash: null, ct: ct);
        return new HoldResult(true, hold.Id, null);
    }

    public async Task<HoldResult> ReleaseHoldAsync(int holdId, string decidedBy, CancellationToken ct = default)
    {
        var hold = await _db.Holds.Include(h => h.Account).FirstOrDefaultAsync(h => h.Id == holdId, ct);
        if (hold == null) return new HoldResult(false, 0, "Hold not found");
        if (hold.Status != HoldStatus.Active) return new HoldResult(false, 0, "Hold not active");

        hold.Status = HoldStatus.Released;
        hold.ReleasedAt = DateTime.UtcNow;
        _db.Holds.Update(hold);

        var acct = hold.Account;
        acct.HoldBalance = acct.HoldBalance - hold.Amount;
        _db.Accounts.Update(acct);

        await _db.SaveChangesAsync(ct);
        await _audit.AppendAsync("Hold", hold.Id, "RELEASE", $"Released {hold.Amount}", decidedBy, previousHash: null, ct: ct);
        return new HoldResult(true, hold.Id, null);
    }
}


