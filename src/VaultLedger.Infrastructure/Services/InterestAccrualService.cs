using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class InterestAccrualService : IInterestAccrualService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IAuditService _audit;

    public InterestAccrualService(VaultLedgerDbContext db, IAuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task AccrueDailyInterestAsync(DateTime forDate, CancellationToken ct = default)
    {
        var savedRate = await _db.SystemSettings
            .Where(s => s.Key == "SavingsInterestRate")
            .Select(s => s.Value)
            .FirstOrDefaultAsync(ct);
        var rate = decimal.TryParse(savedRate, System.Globalization.NumberStyles.Number,
            System.Globalization.CultureInfo.InvariantCulture, out var configuredRate) ? configuredRate : 0.04m;
        var accounts = await _db.Accounts
            .Where(a => a.AccountType == AccountType.Savings && a.Status == AccountStatus.Active)
            .ToListAsync(ct);

        foreach (var acct in accounts)
        {
            var dailyInterest = acct.LedgerBalance.Amount * rate / 365m;
            if (dailyInterest <= 0) continue;

            _db.InterestAccruals.Add(new InterestAccrual
            {
                AccountId = acct.Id,
                AccrualDate = forDate,
                Principal = acct.LedgerBalance,
                Rate = rate,
                AccruedInterest = new Money(dailyInterest, acct.LedgerBalance.CurrencyCode),
                IsPosted = false,
                CreatedAt = DateTime.UtcNow
            });
        }
        await _db.SaveChangesAsync(ct);
    }

    public async Task PostAccruedInterestAsync(CancellationToken ct = default)
    {
        var unposted = await _db.InterestAccruals
            .Include(ia => ia.Account)
            .Where(ia => !ia.IsPosted)
            .ToListAsync(ct);

        var byAccount = unposted.GroupBy(ia => ia.AccountId);
        foreach (var group in byAccount)
        {
            var acct = group.First().Account;
            var total = group.Sum(ia => ia.AccruedInterest.Amount);
            if (total <= 0) continue;

            acct.LedgerBalance = acct.LedgerBalance + new Money(total, acct.LedgerBalance.CurrencyCode);
            _db.Accounts.Update(acct);

            var journal = new JournalHeader
            {
                ReferenceNumber = $"INT-{DateTime.UtcNow:yyyyMMdd}-{acct.Id}",
                Description = $"Interest posting for account {acct.AccountNumber}",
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
                EntryType = EntryType.Credit,
                Amount = new Money(total, acct.LedgerBalance.CurrencyCode),
                Narration = "Interest credited"
            });

            // Debit Interest Expense GL - use a system GL account (GL-3001 mapped to an account)
            // For a balanced double entry we debit the Interest Expense GL account.
            var glAccount = await _db.Accounts.FirstOrDefaultAsync(a => a.AccountType == AccountType.InternalGL, ct);
            if (glAccount != null)
            {
                _db.JournalLines.Add(new JournalLine
                {
                    JournalHeaderId = journal.Id,
                    AccountId = glAccount.Id,
                    CurrencyId = acct.CurrencyId,
                    EntryType = EntryType.Debit,
                    Amount = new Money(total, acct.LedgerBalance.CurrencyCode),
                    Narration = "Interest expense"
                });
            }

            foreach (var ia in group)
            {
                ia.IsPosted = true;
                ia.PostedAt = DateTime.UtcNow;
                ia.JournalHeaderId = journal.Id;
                _db.InterestAccruals.Update(ia);
            }
        }
        await _db.SaveChangesAsync(ct);
        await _audit.AppendAsync("InterestAccrual", 0, "POST", "Monthly interest posted", "system", previousHash: null, journalHeaderId: null, ct: ct);
    }
}
