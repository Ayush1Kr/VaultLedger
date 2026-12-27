using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/audit")]
[Authorize(Roles = "SuperAdmin,Admin,Teller,Compliance,Auditor,Support")]
public class AuditController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;
    private readonly IAuditService _audit;

    public AuditController(VaultLedgerDbContext db, IAuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    [HttpGet("logs")]
    public async Task<IActionResult> GetLogs(CancellationToken ct = default)
    {
        var logs = await _db.AuditLogs
            .OrderByDescending(a => a.ChangedAt)
            .Take(500)
            .Select(a => new
            {
                a.Id,
                a.EntityType,
                a.EntityId,
                a.Action,
                a.PreviousHash,
                a.CurrentHash,
                a.PayloadJson,
                a.ChangedBy,
                a.ChangedAt,
                a.JournalHeaderId
            })
            .ToListAsync(ct);

        return Ok(logs);
    }

    [HttpPost("verify")]
    public IActionResult VerifyChain([FromQuery] int? fromId = null)
    {
        var valid = _audit.VerifyChain(fromId);
        return Ok(new { valid, message = valid ? "Audit chain is valid." : "Audit chain integrity check failed." });
    }
}
