using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class HoldsController : ControllerBase
{
    private readonly IHoldService _hold;
    private readonly VaultLedgerDbContext _db;
    private readonly ILogger<HoldsController> _logger;

    public HoldsController(IHoldService hold, VaultLedgerDbContext db, ILogger<HoldsController> logger)
    {
        _hold = hold;
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetHolds(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<Hold> query = _db.Holds
            .Include(h => h.Account)
            .ThenInclude(a => a.Currency)
            .OrderByDescending(h => h.CreatedAt);

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(h => h.Account.CustomerId == userId.Value);
        }

        var holds = await query
            .Select(h => new
            {
                h.Id,
                h.AccountId,
                AccountNumber = h.Account.AccountNumber,
                CurrencyCode = h.AmountCurrency,
                Amount = h.AmountAmount,
                Status = h.Status.ToString(),
                h.Purpose,
                AuthReference = h.AuthorizationReference,
                h.ExpiresAt,
                h.CreatedAt,
                h.CapturedAt,
                h.ReleasedAt
            })
            .ToListAsync(ct);

        return Ok(holds);
    }

    [HttpPost("place")]
    public async Task<IActionResult> PlaceHold([FromBody] PlaceHoldDto dto, CancellationToken ct = default)
    {
        try
        {
            var userId = CurrentUserHelper.GetUserId(User);
            var userType = CurrentUserHelper.GetUserType(User);

            // Customer can only place holds on their own accounts
            if (userType == "Customer" && userId.HasValue)
            {
                var account = await _db.Accounts.FirstOrDefaultAsync(a => a.Id == dto.AccountId, ct);
                if (account == null || account.CustomerId != userId.Value)
                    return Forbid();
            }

            var createdBy = userId?.ToString() ?? dto.CreatedBy ?? "api";
            var result = await _hold.PlaceHoldAsync(dto.AccountId, dto.Amount, dto.CurrencyCode, dto.Purpose, dto.AuthReference, createdBy, ct);
            if (!result.Success) return BadRequest(new { error = result.ErrorMessage, code = "HOLD_FAILED" });
            return Ok(new { success = true, holdId = result.HoldId });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Hold error");
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{holdId:int}/capture")]
    public async Task<IActionResult> Capture(int holdId, [FromBody] CaptureHoldDto dto, CancellationToken ct = default)
    {
        var hold = await _db.Holds.Include(h => h.Account).FirstOrDefaultAsync(h => h.Id == holdId, ct);
        if (hold == null) return NotFound(new { error = "Hold not found", code = "HOLD_NOT_FOUND" });

        var userId = CurrentUserHelper.GetUserId(User);
        if (CurrentUserHelper.IsCustomer(User) && hold.Account.CustomerId != userId)
            return Forbid();

        var decidedBy = userId?.ToString() ?? dto.DecidedBy ?? "api";
        var result = await _hold.CaptureHoldAsync(holdId, dto.JournalRef, decidedBy, ct);
        if (!result.Success) return BadRequest(new { error = result.ErrorMessage, code = "CAPTURE_FAILED" });
        return Ok(new { success = true, holdId = result.HoldId });
    }

    [HttpPost("{holdId:int}/release")]
    public async Task<IActionResult> Release(int holdId, [FromBody] ReleaseHoldDto dto, CancellationToken ct = default)
    {
        var hold = await _db.Holds.Include(h => h.Account).FirstOrDefaultAsync(h => h.Id == holdId, ct);
        if (hold == null) return NotFound(new { error = "Hold not found", code = "HOLD_NOT_FOUND" });

        var userId = CurrentUserHelper.GetUserId(User);
        if (CurrentUserHelper.IsCustomer(User) && hold.Account.CustomerId != userId)
            return Forbid();

        var decidedBy = userId?.ToString() ?? dto.DecidedBy ?? "api";
        var result = await _hold.ReleaseHoldAsync(holdId, decidedBy, ct);
        if (!result.Success) return BadRequest(new { error = result.ErrorMessage, code = "RELEASE_FAILED" });
        return Ok(new { success = true, holdId = result.HoldId });
    }
}

public record PlaceHoldDto(int AccountId, decimal Amount, string CurrencyCode, string Purpose, string? AuthReference, string? CreatedBy);
public record CaptureHoldDto(string? JournalRef, string? DecidedBy);
public record ReleaseHoldDto(string? DecidedBy);
