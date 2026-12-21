using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/standing-instructions")]
[Authorize]
public class StandingInstructionsController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;

    public StandingInstructionsController(VaultLedgerDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetInstructions(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<StandingInstruction> query = _db.StandingInstructions
            .Include(i => i.SourceAccount)
            .Include(i => i.DestinationAccount)
            .OrderBy(i => i.NextExecutionAt);

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(i => i.CustomerId == userId.Value);
        }

        var instructions = await query
            .Select(i => new
            {
                i.Id,
                i.ReferenceNumber,
                i.CustomerId,
                SourceAccountId = i.SourceAccountId,
                SourceAccountNumber = i.SourceAccount.AccountNumber,
                DestinationAccountId = i.DestinationAccountId,
                DestinationAccountNumber = i.DestinationAccount == null ? i.DestinationAccountNumber : i.DestinationAccount.AccountNumber,
                Amount = i.Amount.Amount,
                CurrencyCode = i.Amount.CurrencyCode,
                i.Frequency,
                i.StartDate,
                i.EndDate,
                i.MaxRetries,
                i.RetryCount,
                i.IsActive,
                i.LastExecutedAt,
                i.NextExecutionAt,
                i.Purpose
            })
            .ToListAsync(ct);
        return Ok(instructions);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStandingInstructionDto request, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        if (request.Amount <= 0 || !new[] { "Daily", "Weekly", "Monthly" }.Contains(request.Frequency))
            return BadRequest(new { error = "A positive amount and supported frequency are required." });
        if (request.EndDate.HasValue && request.EndDate.Value.Date < request.StartDate.Date)
            return BadRequest(new { error = "End date must be on or after the start date." });

        var source = await _db.Accounts.FirstOrDefaultAsync(a => a.Id == request.SourceAccountId, ct);
        var destination = await _db.Accounts.FirstOrDefaultAsync(a => a.Id == request.DestinationAccountId, ct);
        if (source == null || destination == null) return BadRequest(new { error = "Source and destination accounts must exist." });
        if (source.Id == destination.Id) return BadRequest(new { error = "Source and destination accounts must be different." });
        if (source.LedgerBalance.CurrencyCode != request.CurrencyCode || destination.LedgerBalance.CurrencyCode != request.CurrencyCode)
            return BadRequest(new { error = "Both accounts must use the selected currency." });

        // Customer can only create standing instructions from their own accounts
        if (userType == "Customer" && source.CustomerId != userId)
            return Forbid();

        var now = DateTime.UtcNow;
        var startAt = DateTime.SpecifyKind(request.StartDate.Date, DateTimeKind.Utc);
        var instruction = new StandingInstruction
        {
            ReferenceNumber = $"SI-{Guid.NewGuid():N}"[..19].ToUpperInvariant(),
            CustomerId = source.CustomerId,
            SourceAccountId = source.Id,
            DestinationAccountId = destination.Id,
            Amount = new Money(request.Amount, request.CurrencyCode),
            Frequency = request.Frequency,
            StartDate = startAt,
            EndDate = request.EndDate.HasValue ? DateTime.SpecifyKind(request.EndDate.Value.Date, DateTimeKind.Utc) : null,
            MaxRetries = Math.Clamp(request.MaxRetries, 1, 10),
            IsActive = true,
            NextExecutionAt = startAt < now ? now : startAt,
            Purpose = request.Purpose
        };

        _db.StandingInstructions.Add(instruction);
        await _db.SaveChangesAsync(ct);
        return Ok(new { instruction.Id, instruction.ReferenceNumber });
    }

    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        var instruction = await _db.StandingInstructions.FindAsync(new object[] { id }, ct);
        if (instruction == null) return NotFound(new { error = "Standing instruction not found." });

        // Customer can only cancel their own instructions
        if (userType == "Customer" && instruction.CustomerId != userId)
            return Forbid();

        instruction.IsActive = false;
        await _db.SaveChangesAsync(ct);
        return Ok(new { success = true });
    }
}

public record CreateStandingInstructionDto(int SourceAccountId, int DestinationAccountId, decimal Amount,
    string CurrencyCode, string Frequency, DateTime StartDate, DateTime? EndDate, int MaxRetries, string? Purpose);
