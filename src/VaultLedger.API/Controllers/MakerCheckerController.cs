using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/makerchecker")]
[Authorize]
public class MakerCheckerController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;
    private readonly IMakerCheckerService _service;

    public MakerCheckerController(VaultLedgerDbContext db, IMakerCheckerService service)
    {
        _db = db;
        _service = service;
    }

    [HttpGet("requests")]
    public async Task<IActionResult> GetRequests(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<MakerCheckerRequest> query = _db.MakerCheckerRequests
            .OrderByDescending(r => r.CreatedAt);

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(r => r.MakerId == userId.Value);
        }

        var requests = await query
            .Select(r => new
            {
                r.Id,
                r.ReferenceNumber,
                r.RequestType,
                r.PayloadJson,
                r.Status,
                r.MakerId,
                r.CheckerId,
                r.CheckerRemarks,
                r.CreatedAt,
                r.DecidedAt
            })
            .ToListAsync(ct);

        return Ok(requests);
    }

    [HttpPost("requests")]
    public async Task<IActionResult> CreateRequest([FromBody] CreateMakerCheckerRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.RequestType) || string.IsNullOrWhiteSpace(request.PayloadJson) || request.MakerId <= 0)
            return BadRequest(new { error = "Request type, payload, and a valid maker ID are required." });

        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        // Customer can only create requests as themselves
        if (userType == "Customer" && request.MakerId != userId)
            return Forbid();

        var id = await _service.CreateRequestAsync(request.RequestType, request.PayloadJson, request.MakerId, ct);
        return Ok(new { id });
    }

    [HttpPost("{requestId:int}/approve")]
    public async Task<IActionResult> Approve(int requestId, [FromBody] MakerCheckerDecision decision, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can approve requests", code = "FORBIDDEN" });
        var checkerId = CurrentUserHelper.GetUserId(User) ?? decision.CheckerId;
        var result = await _service.ApproveAsync(requestId, checkerId, decision.Remarks, ct);
        if (!result.Success) return BadRequest(new { error = result.ErrorMessage, status = result.Status });
        return Ok(new { success = true, status = result.Status });
    }

    [HttpPost("{requestId:int}/reject")]
    public async Task<IActionResult> Reject(int requestId, [FromBody] MakerCheckerDecision decision, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can reject requests", code = "FORBIDDEN" });
        var checkerId = CurrentUserHelper.GetUserId(User) ?? decision.CheckerId;
        var result = await _service.RejectAsync(requestId, checkerId, decision.Remarks, ct);
        if (!result.Success) return BadRequest(new { error = result.ErrorMessage, status = result.Status });
        return Ok(new { success = true, status = result.Status });
    }
}

public record CreateMakerCheckerRequest(string RequestType, string PayloadJson, int MakerId);
public record MakerCheckerDecision(int CheckerId, string? Remarks);
