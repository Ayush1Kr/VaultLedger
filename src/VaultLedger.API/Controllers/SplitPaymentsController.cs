using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/split-payments")]
[Authorize]
public class SplitPaymentsController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;
    private readonly ISplitPaymentService _service;

    public SplitPaymentsController(VaultLedgerDbContext db, ISplitPaymentService service)
    {
        _db = db;
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> GetPayments(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<SplitPayment> query = _db.SplitPayments
            .Include(p => p.BuyerAccount)
            .Include(p => p.Legs)
                .ThenInclude(l => l.VendorAccount)
            .OrderByDescending(p => p.CreatedAt)
            .Take(100);

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(p => p.BuyerAccount.CustomerId == userId.Value);
        }

        var payments = await query
            .Select(p => new
            {
                p.Id,
                p.ReferenceNumber,
                BuyerAccountId = p.BuyerAccountId,
                BuyerAccountNumber = p.BuyerAccount.AccountNumber,
                TotalAmount = p.TotalAmountAmount,
                CurrencyCode = p.TotalAmountCurrency,
                p.PlatformCommissionAmount,
                p.Status,
                p.CreatedAt,
                Legs = p.Legs.Select(l => new { l.VendorAccountId, AccountNumber = l.VendorAccount.AccountNumber, Amount = l.AmountAmount })
            })
            .ToListAsync(ct);
        return Ok(payments);
    }

    [HttpGet("commission-accounts")]
    public async Task<IActionResult> GetCommissionAccounts(CancellationToken ct = default)
    {
        var accounts = await _db.Accounts
            .Where(a => a.AccountType == AccountType.InternalGL && a.Status == AccountStatus.Active)
            .OrderBy(a => a.AccountNumber)
            .Select(a => new
            {
                a.Id,
                a.AccountNumber,
                AccountType = a.AccountType.ToString(),
                Currency = a.LedgerBalanceCurrency,
                Status = a.Status.ToString()
            })
            .ToListAsync(ct);
        return Ok(accounts);
    }

    [HttpPost]
    public async Task<IActionResult> Execute([FromBody] SplitPaymentRequestDto request, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        // Customer can only create split payments from their own accounts
        if (userType == "Customer" && userId.HasValue)
        {
            var buyerAccount = await _db.Accounts.FirstOrDefaultAsync(a => a.Id == request.BuyerAccountId, ct);
            if (buyerAccount == null || buyerAccount.CustomerId != userId.Value)
                return Forbid();
        }

        var result = await _service.ExecuteAsync(new SplitPaymentRequest(
            request.IdempotencyKey,
            request.BuyerAccountId,
            request.CurrencyCode,
            request.PlatformCommission,
            request.PlatformCommissionAccountId,
            request.Legs.Select(l => new SplitPaymentLegRequest(l.VendorAccountId, l.Amount)).ToList(),
            request.CreatedBy ?? "web"), ct);

        if (!result.Success) return BadRequest(new { success = false, error = result.ErrorMessage });
        return Ok(new { success = true, referenceNumber = result.ReferenceNumber });
    }
}

public record SplitPaymentLegDto(int VendorAccountId, decimal Amount);
public record SplitPaymentRequestDto(string IdempotencyKey, int BuyerAccountId, string CurrencyCode,
    decimal PlatformCommission, int? PlatformCommissionAccountId, List<SplitPaymentLegDto> Legs, string? CreatedBy);
