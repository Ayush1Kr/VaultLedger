using System.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;
using VaultLedger.Infrastructure.Services;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AccountsController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;
    private readonly ILogger<AccountsController> _logger;

    public AccountsController(VaultLedgerDbContext db, ILogger<AccountsController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetAccounts(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<Account> query = _db.Accounts
            .Include(a => a.Customer)
            .Include(a => a.Currency)
            .OrderByDescending(a => a.CreatedAt);

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(a => a.CustomerId == userId.Value);
        }
        else
        {
            // Internal GL clearing/control accounts are system infrastructure, not customer-facing accounts.
            query = query.Where(a => a.AccountType != AccountType.InternalGL);
        }

        var accounts = await query.ToListAsync(ct);

        return Ok(accounts.Select(a => new
        {
            a.Id,
            a.AccountNumber,
            a.CustomerId,
            a.CurrencyId,
            CustomerCode = a.Customer.CustomerCode,
            Currency = a.Currency.Code,
            AccountType = a.AccountType.ToString(),
            Status = a.Status.ToString(),
            LedgerBalance = a.LedgerBalance.Amount,
            HoldBalance = a.HoldBalance.Amount,
            AvailableBalance = a.AvailableBalance.Amount,
            a.MinimumBalance,
            a.DailyDebitLimit,
            a.OverdraftLimit,
            a.CreatedAt,
            a.UpdatedAt
        }));
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetMyAccounts(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        if (!userId.HasValue) return Unauthorized();

        var accounts = await _db.Accounts
            .Include(a => a.Customer)
            .Include(a => a.Currency)
            .Where(a => a.CustomerId == userId.Value)
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync(ct);

        return Ok(accounts.Select(a => new
        {
            a.Id,
            a.AccountNumber,
            a.CustomerId,
            a.CurrencyId,
            CustomerCode = a.Customer.CustomerCode,
            Currency = a.Currency.Code,
            AccountType = a.AccountType.ToString(),
            Status = a.Status.ToString(),
            LedgerBalance = a.LedgerBalance.Amount,
            HoldBalance = a.HoldBalance.Amount,
            AvailableBalance = a.AvailableBalance.Amount,
            a.MinimumBalance,
            a.DailyDebitLimit,
            a.OverdraftLimit,
            a.CreatedAt,
            a.UpdatedAt
        }));
    }

    [HttpGet("verify/{accountNumber}")]
    public async Task<IActionResult> VerifyAccountByNumber(string accountNumber, CancellationToken ct = default)
    {
        var normalized = accountNumber?.Trim();
        if (string.IsNullOrWhiteSpace(normalized))
            return BadRequest(new { verified = false, code = "INVALID_ACCOUNT_NUMBER", message = "Account number is required" });

        var acct = await _db.Accounts
            .Include(a => a.Customer)
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.AccountNumber == normalized, ct);

        if (acct == null)
            return NotFound(new { verified = false, code = "ACCOUNT_NOT_FOUND", message = "Account number not found" });

        var isActive = acct.Status == AccountStatus.Active && acct.Customer.IsActive;
        var reason = acct.Status != AccountStatus.Active
            ? $"Account is {acct.Status} and cannot receive transfers"
            : !acct.Customer.IsActive
                ? "Account holder is inactive"
                : "Account verified";

        return Ok(new
        {
            verified = isActive,
            accountId = acct.Id,
            accountNumber = acct.AccountNumber,
            customerCode = acct.Customer.CustomerCode,
            customerName = $"{acct.Customer.FirstName} {acct.Customer.LastName}".Trim(),
            currency = acct.Currency.Code,
            status = acct.Status.ToString(),
            message = reason
        });
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetAccountById(int id, CancellationToken ct = default)
    {
        var acct = await _db.Accounts
            .Include(a => a.Customer)
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.Id == id, ct);
        if (acct == null) return NotFound(new { error = "Account not found", code = "ACCOUNT_NOT_FOUND" });

        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);
        if (userType == "Customer" && acct.CustomerId != userId)
            return Forbid();

        return Ok(new
        {
            acct.Id,
            acct.AccountNumber,
            acct.CustomerId,
            acct.CurrencyId,
            CustomerCode = acct.Customer.CustomerCode,
            Currency = acct.Currency.Code,
            AccountType = acct.AccountType.ToString(),
            Status = acct.Status.ToString(),
            LedgerBalance = acct.LedgerBalance.Amount,
            HoldBalance = acct.HoldBalance.Amount,
            AvailableBalance = acct.AvailableBalance.Amount,
            acct.MinimumBalance,
            acct.DailyDebitLimit,
            acct.OverdraftLimit,
            acct.CreatedAt,
            acct.UpdatedAt
        });
    }

    [HttpGet("{id:int}/balance")]
    public async Task<IActionResult> GetBalance(int id, CancellationToken ct = default)
    {
        var acct = await _db.Accounts
            .Include(a => a.Customer)
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.Id == id, ct);
        if (acct == null) return NotFound(new { error = "Account not found", code = "ACCOUNT_NOT_FOUND" });

        // Customer can only view their own accounts
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);
        if (userType == "Customer" && acct.CustomerId != userId)
            return Forbid();

        return Ok(new
        {
            accountId = acct.Id,
            accountNumber = acct.AccountNumber,
            customer = acct.Customer.CustomerCode,
            currency = acct.Currency.Code,
            accountType = acct.AccountType,
            status = acct.Status,
            ledgerBalance = acct.LedgerBalance,
            holdBalance = acct.HoldBalance,
            availableBalance = acct.AvailableBalance,
            minimumBalance = acct.MinimumBalance,
            dailyDebitLimit = acct.DailyDebitLimit,
            overdraftLimit = acct.OverdraftLimit
        });
    }

    [HttpGet("customer/{customerId:int}")]
    public async Task<IActionResult> GetCustomerAccounts(int customerId, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        if (userType == "Customer" && customerId != userId)
            return Forbid();

        var accounts = await _db.Accounts
            .Include(a => a.Customer)
            .Include(a => a.Currency)
            .Where(a => a.CustomerId == customerId)
            .ToListAsync(ct);

        return Ok(accounts.Select(a => new
        {
            a.Id,
            a.AccountNumber,
            a.CustomerId,
            a.CurrencyId,
            CustomerCode = a.Customer.CustomerCode,
            Currency = a.Currency.Code,
            AccountType = a.AccountType.ToString(),
            Status = a.Status.ToString(),
            LedgerBalance = a.LedgerBalance.Amount,
            HoldBalance = a.HoldBalance.Amount,
            AvailableBalance = a.AvailableBalance.Amount,
            a.MinimumBalance,
            a.DailyDebitLimit,
            a.OverdraftLimit,
            a.CreatedAt,
            a.UpdatedAt
        }));
    }

    [HttpPost]
    public async Task<IActionResult> CreateAccount([FromBody] CreateAccountDto dto, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return Forbid();

        var customer = await _db.Customers.FindAsync(new object[] { dto.CustomerId }, ct);
        if (customer == null) return BadRequest(new { error = "Customer not found", code = "CUSTOMER_NOT_FOUND" });
        if (customer.CustomerCode == SystemLedgerProvisioner.SystemCustomerCode)
            return BadRequest(new { error = "Cannot create accounts for the system ledger customer", code = "SYSTEM_CUSTOMER" });

        var currency = await _db.Currencies.FirstOrDefaultAsync(c => c.Code == dto.CurrencyCode, ct);
        if (currency == null) return BadRequest(new { error = "Invalid currency", code = "INVALID_CURRENCY" });

        if (!Enum.TryParse<AccountType>(dto.AccountType, true, out var accountType))
            return BadRequest(new { error = "Invalid account type", code = "INVALID_ACCOUNT_TYPE" });

        var accountNumber = $"ACC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}".ToUpper();
        if (await _db.Accounts.AnyAsync(a => a.AccountNumber == accountNumber, ct))
            return BadRequest(new { error = "Account number collision, retry", code = "ACCOUNT_NUMBER_COLLISION" });

        var account = new Account
        {
            AccountNumber = accountNumber,
            CustomerId = dto.CustomerId,
            CurrencyId = currency.Id,
            AccountType = accountType,
            Status = AccountStatus.Active,
            LedgerBalance = new Money(0, dto.CurrencyCode),
            HoldBalance = new Money(0, dto.CurrencyCode),
            MinimumBalance = dto.MinimumBalance,
            DailyDebitLimit = dto.DailyDebitLimit,
            OverdraftLimit = dto.OverdraftLimit,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.Accounts.Add(account);
        await _db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetBalance), new { id = account.Id }, new
        {
            account.Id,
            account.AccountNumber,
            account.CustomerId,
            account.CurrencyId,
            CustomerCode = customer.CustomerCode,
            Currency = currency.Code,
            AccountType = account.AccountType.ToString(),
            Status = account.Status.ToString(),
            LedgerBalance = account.LedgerBalance.Amount,
            HoldBalance = account.HoldBalance.Amount,
            AvailableBalance = account.AvailableBalance.Amount,
            account.MinimumBalance,
            account.DailyDebitLimit,
            account.OverdraftLimit,
            account.CreatedAt,
            account.UpdatedAt
        });
    }

    [HttpPost("{id:int}/freeze")]
    public async Task<IActionResult> Freeze(int id, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return Forbid();

        var acct = await _db.Accounts.FindAsync(new object[] { id }, ct);
        if (acct == null) return NotFound(new { error = "Account not found", code = "ACCOUNT_NOT_FOUND" });
        if (acct.AccountType == AccountType.InternalGL)
            return BadRequest(new { error = "Internal GL accounts cannot be frozen", code = "SYSTEM_ACCOUNT" });
        acct.Status = AccountStatus.Frozen;
        acct.UpdatedAt = DateTime.UtcNow;
        _db.Accounts.Update(acct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { accountId = acct.Id, status = acct.Status });
    }

    [HttpPost("{id:int}/unfreeze")]
    public async Task<IActionResult> Unfreeze(int id, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return Forbid();

        var acct = await _db.Accounts.FindAsync(new object[] { id }, ct);
        if (acct == null) return NotFound(new { error = "Account not found", code = "ACCOUNT_NOT_FOUND" });
        if (acct.AccountType == AccountType.InternalGL)
            return BadRequest(new { error = "Internal GL accounts are managed by the system", code = "SYSTEM_ACCOUNT" });
        acct.Status = AccountStatus.Active;
        acct.UpdatedAt = DateTime.UtcNow;
        _db.Accounts.Update(acct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { accountId = acct.Id, status = acct.Status });
    }

    // Credit balance to an account (staff only - internal credit/deposit)
    [HttpPost("{id:int}/credit")]
    public async Task<IActionResult> CreditAccount(int id, [FromBody] CreditAccountDto dto, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        if (userType != "Staff")
            return StatusCode(403, new { error = "Only staff can credit accounts", code = "FORBIDDEN" });

        var acct = await _db.Accounts
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.Id == id, ct);
        if (acct == null) return NotFound(new { error = "Account not found", code = "ACCOUNT_NOT_FOUND" });

        if (acct.AccountType == AccountType.InternalGL)
            return BadRequest(new { error = "Internal GL accounts cannot be credited from this screen", code = "SYSTEM_ACCOUNT" });

        if (acct.Status != AccountStatus.Active)
            return BadRequest(new { error = "Account is not active", code = "ACCOUNT_NOT_ACTIVE" });

        if (dto.Amount <= 0)
            return BadRequest(new { error = "Amount must be greater than zero", code = "INVALID_AMOUNT" });

        if (string.IsNullOrWhiteSpace(dto.CurrencyCode))
            return BadRequest(new { error = "Currency code is required", code = "INVALID_CURRENCY" });

        var currency = await _db.Currencies.FirstOrDefaultAsync(c => c.Code == dto.CurrencyCode, ct);
        if (currency == null) return BadRequest(new { error = "Invalid currency", code = "INVALID_CURRENCY" });

        if (acct.Currency.Code != dto.CurrencyCode)
            return BadRequest(new { error = "Currency mismatch", code = "CURRENCY_MISMATCH" });

        var amount = new Money(dto.Amount, dto.CurrencyCode);

        // Debit side must be a real InternalGL Account row (JournalLine.AccountId references Accounts, not ChartOfAccounts).
        var clearingAccount = await _db.Accounts
            .Where(a => a.AccountType == AccountType.InternalGL
                && a.Status == AccountStatus.Active
                && a.CurrencyId == currency.Id)
            .OrderBy(a => a.AccountNumber.StartsWith(SystemLedgerProvisioner.ClearingAccountPrefix) ? 0 : 1)
            .ThenBy(a => a.Id)
            .FirstOrDefaultAsync(ct);
        if (clearingAccount == null)
            return BadRequest(new { error = "No active Internal GL clearing account is configured for this currency", code = "NO_CLEARING_ACCOUNT" });

        using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        try
        {
            // Apply credit movement to the customer account
            acct.LedgerBalance = acct.LedgerBalance + amount;
            acct.UpdatedAt = DateTime.UtcNow;

            // Build journal entry: Debit Clearing GL, Credit Customer Account
            var journal = new JournalHeader
            {
                ReferenceNumber = $"JNL-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8]}".ToUpper(),
                Description = dto.Description ?? "Internal credit / deposit",
                TransactionDate = DateTime.UtcNow,
                Status = JournalStatus.Posted,
                CreatedBy = userId.ToString()
            };
            _db.JournalHeaders.Add(journal);
            await _db.SaveChangesAsync(ct);

            _db.JournalLines.Add(new JournalLine
            {
                JournalHeaderId = journal.Id,
                AccountId = clearingAccount.Id,
                CurrencyId = currency.Id,
                EntryType = EntryType.Debit,
                Amount = amount,
                Narration = dto.Description ?? "Internal credit to customer account"
            });
            _db.JournalLines.Add(new JournalLine
            {
                JournalHeaderId = journal.Id,
                AccountId = acct.Id,
                CurrencyId = currency.Id,
                EntryType = EntryType.Credit,
                Amount = amount,
                Narration = dto.Description ?? "Internal credit to customer account"
            });

            await _db.SaveChangesAsync(ct);
            _db.Accounts.Update(acct);
            await _db.SaveChangesAsync(ct);

            await tx.CommitAsync(ct);

            return Ok(new
            {
                accountId = acct.Id,
                accountNumber = acct.AccountNumber,
                amount = amount.Amount,
                currency = amount.CurrencyCode,
                newBalance = acct.LedgerBalance.Amount,
                journalReference = journal.ReferenceNumber,
                message = "Account credited successfully"
            });
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(ct);
            return StatusCode(500, new { error = $"Credit failed: {ex.Message}", code = "CREDIT_FAILED" });
        }
    }
}

public record CreateAccountDto(
    int CustomerId,
    string CurrencyCode,
    string AccountType,
    decimal? MinimumBalance = null,
    decimal? DailyDebitLimit = null,
    decimal? OverdraftLimit = null
);

public record CreditAccountDto(
    decimal Amount,
    string CurrencyCode,
    string? Description = null
);
