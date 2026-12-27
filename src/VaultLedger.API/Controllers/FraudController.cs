using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/fraud")]
[Authorize]
public class FraudController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;

    public FraudController(VaultLedgerDbContext db) => _db = db;

    [HttpGet("alerts")]
    public async Task<IActionResult> GetAlerts(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<FraudAlert> query = _db.FraudAlerts
            .Include(a => a.Customer)
            .OrderByDescending(a => a.CreatedAt);

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(a => a.CustomerId == userId.Value);
        }

        var alerts = await query
            .Select(a => new
            {
                a.Id,
                a.AlertCode,
                a.CustomerId,
                CustomerCode = a.Customer.CustomerCode,
                a.AccountId,
                a.RuleCode,
                ActionTaken = a.ActionTaken.ToString(),
                a.DetailsJson,
                a.Status,
                a.CreatedAt
            })
            .ToListAsync(ct);

        return Ok(alerts);
    }

    [HttpPost("alerts/{id:int}/resolve")]
    public async Task<IActionResult> ResolveAlert(int id, CancellationToken ct = default)
        => await SetAlertStatus(id, "Resolved", ct);

    [HttpPost("alerts/{id:int}/dismiss")]
    public async Task<IActionResult> DismissAlert(int id, CancellationToken ct = default)
        => await SetAlertStatus(id, "Dismissed", ct);

    private async Task<IActionResult> SetAlertStatus(int id, string status, CancellationToken ct)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can review fraud alerts", code = "FORBIDDEN" });

        var alert = await _db.FraudAlerts.FindAsync(new object[] { id }, ct);
        if (alert == null) return NotFound(new { error = "Fraud alert not found" });
        if (!string.Equals(alert.Status, "Open", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { error = $"Alert is already {alert.Status}" });

        alert.Status = status;
        alert.ResolvedAt = DateTime.UtcNow;
        alert.ResolvedBy = CurrentUserHelper.GetUserId(User)?.ToString() ?? "staff";
        _db.FraudAlerts.Update(alert);
        await _db.SaveChangesAsync(ct);

        return Ok(new { success = true, id = alert.Id, status = alert.Status });
    }
}
