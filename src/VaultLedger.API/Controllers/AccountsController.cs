using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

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

        var accounts = await query.ToListAsync(ct);

        return Ok(accounts.Select(a => new
        {
            a.Id,
            a.AccountNumber,
            CustomerCode = a.Customer.CustomerCode,
            Currency = a.Currency.Code,
            AccountType = a.AccountType.ToString(),
            Status = a.Status.ToString(),
            LedgerBalance = a.LedgerBalance.Amount,
            HoldBalance = a.HoldBalance.Amount,
            AvailableBalance = a.AvailableBalance.Amount,
            a.MinimumBalance,
            a.DailyDebitLimit,
            a.OverdraftLimit
        }));
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetMyAccounts(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        if (!userId.HasValue) return Unauthorized();

        var accounts = await _db.Accounts
            .Include(a => a.Currency)
            .Where(a => a.CustomerId == userId.Value)
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync(ct);

        return Ok(accounts.Select(a => new
        {
            accountId = a.Id,
            accountNumber = a.AccountNumber,
            currency = a.Currency.Code,
            accountType = a.AccountType,
            status = a.Status,
            ledgerBalance = a.LedgerBalance,
            holdBalance = a.HoldBalance,
            availableBalance = a.AvailableBalance,
            minimumBalance = a.MinimumBalance,
            dailyDebitLimit = a.DailyDebitLimit,
            overdraftLimit = a.OverdraftLimit
        }));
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
            .Include(a => a.Currency)
            .Where(a => a.CustomerId == customerId)
            .ToListAsync(ct);

        return Ok(accounts.Select(a => new
        {
            accountId = a.Id,
            accountNumber = a.AccountNumber,
            currency = a.Currency.Code,
            accountType = a.AccountType,
            status = a.Status,
            ledgerBalance = a.LedgerBalance,
            holdBalance = a.HoldBalance,
            availableBalance = a.AvailableBalance
        }));
    }

    [HttpPost]
    public async Task<IActionResult> CreateAccount([FromBody] CreateAccountDto dto, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        // Customer can only create accounts for themselves
        if (userType == "Customer" && dto.CustomerId != userId)
            return Forbid();

        var customer = await _db.Customers.FindAsync(new object[] { dto.CustomerId }, ct);
        if (customer == null) return BadRequest(new { error = "Customer not found", code = "CUSTOMER_NOT_FOUND" });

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
            AccountType = account.AccountType.ToString(),
            Status = account.Status.ToString(),
            account.CreatedAt
        });
    }

    [HttpPost("{id:int}/freeze")]
    public async Task<IActionResult> Freeze(int id, CancellationToken ct = default)
    {
        var acct = await _db.Accounts.FindAsync(new object[] { id }, ct);
        if (acct == null) return NotFound();
        acct.Status = AccountStatus.Frozen;
        acct.UpdatedAt = DateTime.UtcNow;
        _db.Accounts.Update(acct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { accountId = acct.Id, status = acct.Status });
    }

    [HttpPost("{id:int}/unfreeze")]
    public async Task<IActionResult> Unfreeze(int id, CancellationToken ct = default)
    {
        var acct = await _db.Accounts.FindAsync(new object[] { id }, ct);
        if (acct == null) return NotFound();
        acct.Status = AccountStatus.Active;
        acct.UpdatedAt = DateTime.UtcNow;
        _db.Accounts.Update(acct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { accountId = acct.Id, status = acct.Status });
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
