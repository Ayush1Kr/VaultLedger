using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

/// <summary>
/// Ensures the system-owned InternalGL clearing accounts used as the contra side of
/// staff credits, interest postings, and split-payment commissions exist on startup.
/// </summary>
public static class SystemLedgerProvisioner
{
    public const string SystemCustomerCode = "SYS-INTERNAL";
    public const string ClearingAccountPrefix = "GL-CLEARING-";

    public static async Task EnsureProvisionedAsync(VaultLedgerDbContext db, CancellationToken ct = default)
    {
        var systemCustomer = await db.Customers
            .FirstOrDefaultAsync(c => c.CustomerCode == SystemCustomerCode, ct);

        if (systemCustomer == null)
        {
            systemCustomer = new Customer
            {
                CustomerCode = SystemCustomerCode,
                FirstName = "System",
                LastName = "Ledger",
                Email = "system-ledger@vaultledger.internal",
                // Non-login customer: inactive with a random, unknown password hash.
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString("N")),
                PanNumber = "SYSINTERNAL",
                KYCStatus = KYCStatus.Verified,
                KYCVerifiedAt = DateTime.UtcNow,
                IsActive = false,
                EmailVerified = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            db.Customers.Add(systemCustomer);
            await db.SaveChangesAsync(ct);
        }

        var currencies = await db.Currencies.Where(c => c.IsActive).ToListAsync(ct);
        foreach (var currency in currencies)
        {
            var accountNumber = $"{ClearingAccountPrefix}{currency.Code}";
            if (await db.Accounts.AnyAsync(a => a.AccountNumber == accountNumber, ct))
                continue;

            db.Accounts.Add(new Account
            {
                AccountNumber = accountNumber,
                CustomerId = systemCustomer.Id,
                CurrencyId = currency.Id,
                AccountType = AccountType.InternalGL,
                Status = AccountStatus.Active,
                LedgerBalance = new Money(0, currency.Code),
                HoldBalance = new Money(0, currency.Code),
                MinimumBalance = 0,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });
        }

        await db.SaveChangesAsync(ct);
    }
}
