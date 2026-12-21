using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class FeeService : IFeeService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IAuditService _audit;

    public FeeService(VaultLedgerDbContext db, IAuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task PostMonthlyFeesAsync(CancellationToken ct = default)
    {
        var rules = await _db.FeeRules.Where(fr => fr.IsActive).ToListAsync();
        var accounts = await _db.Accounts.Where(a => a.Status == AccountStatus.Active).ToListAsync();

        foreach (var acct in accounts)
        {
            foreach (var rule in rules)
            {
                if (rule.AppliesToAccountType.HasValue && rule.AppliesToAccountType.Value != acct.AccountType)
                    continue;

                var amount = new Money(rule.Amount, rule.CurrencyCode);
                if (acct.AvailableBalance.Amount < amount.Amount) continue;

                acct.LedgerBalance = acct.LedgerBalance - amount;
                _db.Accounts.Update(acct);

                var journal = new JournalHeader
                {
                    ReferenceNumber = $"FEE-{rule.RuleCode}-{acct.Id}-{DateTime.UtcNow:yyyyMM}",
                    Description = $"Monthly fee: {rule.Name}",
                    TransactionDate = DateTime.UtcNow,
                    Status = JournalStatus.Posted,
                    CreatedBy = "system"
                };
                _db.JournalHeaders.Add(journal);
                await _db.SaveChangesAsync(ct);

                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeaderId = journal.Id,
                    AccountId = acct.Id,
                    CurrencyId = acct.CurrencyId,
                    EntryType = EntryType.Debit,
                    Amount = amount,
                    Narration = rule.Description
                });
                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeaderId = journal.Id,
                    AccountId = acct.Id,
                    CurrencyId = acct.CurrencyId,
                    EntryType = EntryType.Credit,
                    Amount = amount,
                    Narration = "Fee income"
                });
            }
        }
        await _db.SaveChangesAsync(ct);
        await _audit.AppendAsync("Fee", 0, "POST", "Monthly fees posted", "system", previousHash: null, ct: ct);
    }
}
