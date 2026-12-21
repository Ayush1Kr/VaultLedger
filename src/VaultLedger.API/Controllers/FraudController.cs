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
}
