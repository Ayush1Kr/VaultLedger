using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/admin/eod")]
[Authorize(Roles = "SuperAdmin,Admin,Teller,Compliance,Auditor,Support")]
public class OperationsController : ControllerBase
{
    private readonly IEODService _eod;
    private readonly VaultLedgerDbContext _db;

    public OperationsController(IEODService eod, VaultLedgerDbContext db)
    {
        _eod = eod;
        _db = db;
    }

    [HttpGet("jobs")]
    public async Task<IActionResult> GetJobs(CancellationToken ct = default) =>
        Ok(await _db.EODJobRuns.OrderByDescending(j => j.StartedAt).Take(100).ToListAsync(ct));

    [HttpGet("reconciliation/exceptions")]
    public async Task<IActionResult> GetExceptions(CancellationToken ct = default) =>
        Ok(await _db.ReconciliationExceptions.OrderByDescending(e => e.CreatedAt).Take(500).ToListAsync(ct));

    [HttpPost("reconciliation")]
    [RequestSizeLimit(5_242_880)]
    public async Task<IActionResult> Reconcile([FromForm] IFormFile file, CancellationToken ct = default)
    {
        if (file == null || file.Length == 0) return BadRequest(new { error = "Upload a non-empty CSV file." });
        var records = new List<ExternalSettlementRecord>();
        using var reader = new StreamReader(file.OpenReadStream());
        var headerLine = await reader.ReadLineAsync(ct);
        if (headerLine == null) return BadRequest(new { error = "The CSV file is empty." });
        var headers = ParseCsv(headerLine).Select((value, index) => (value: value.Trim(), index))
            .ToDictionary(x => x.value, x => x.index, StringComparer.OrdinalIgnoreCase);
        if (!TryHeader(headers, out var referenceIndex, "externalReferenceId", "reference", "external_reference_id") ||
            !TryHeader(headers, out var amountIndex, "amount") ||
            !TryHeader(headers, out var currencyIndex, "currencyCode", "currency") ||
            !TryHeader(headers, out var dateIndex, "settlementDate", "date"))
            return BadRequest(new { error = "CSV headers must include externalReferenceId, amount, currencyCode, and settlementDate." });
        TryHeader(headers, out var narrationIndex, "narration", "description");

        var lineNumber = 1;
        while (await reader.ReadLineAsync(ct) is { } line)
        {
            lineNumber++;
            if (string.IsNullOrWhiteSpace(line)) continue;
            var fields = ParseCsv(line);
            if (new[] { referenceIndex, amountIndex, currencyIndex, dateIndex }.Any(i => i >= fields.Count) ||
                !decimal.TryParse(fields[amountIndex], NumberStyles.Number, CultureInfo.InvariantCulture, out var amount) || amount < 0 ||
                !DateTime.TryParse(fields[dateIndex], CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var date) ||
                string.IsNullOrWhiteSpace(fields[referenceIndex]) || string.IsNullOrWhiteSpace(fields[currencyIndex]))
                return BadRequest(new { error = $"Invalid CSV values on line {lineNumber}." });
            records.Add(new ExternalSettlementRecord(fields[referenceIndex].Trim(), amount,
                fields[currencyIndex].Trim().ToUpperInvariant(), date, narrationIndex >= 0 && narrationIndex < fields.Count ? fields[narrationIndex] : null));
        }

        if (records.Count == 0) return BadRequest(new { error = "The CSV contains no settlement records." });
        return Ok(await _eod.ReconcileExternalFileAsync(records, ct));
    }

    [HttpPost("reconciliation/exceptions/{id:int}/resolve")]
    public async Task<IActionResult> ResolveException(int id, [FromBody] ResolveExceptionDto request, CancellationToken ct = default)
    {
        var exception = await _db.ReconciliationExceptions.FindAsync(new object[] { id }, ct);
        if (exception == null) return NotFound(new { error = "Reconciliation exception not found." });
        if (exception.Status == "Resolved") return BadRequest(new { error = "Exception is already resolved." });
        exception.Status = "Resolved";
        exception.ResolvedBy = string.IsNullOrWhiteSpace(request.ResolvedBy) ? "web" : request.ResolvedBy;
        exception.ResolvedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return Ok(new { success = true });
    }

    private static bool TryHeader(Dictionary<string, int> headers, out int index, params string[] aliases)
    {
        foreach (var alias in aliases)
            if (headers.TryGetValue(alias, out index)) return true;
        index = -1;
        return false;
    }

    private static List<string> ParseCsv(string line)
    {
        var fields = new List<string>();
        var value = new System.Text.StringBuilder();
        var quoted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (c == '"' && quoted && i + 1 < line.Length && line[i + 1] == '"')
            {
                value.Append('"');
                i++;
            }
            else if (c == '"') quoted = !quoted;
            else if (c == ',' && !quoted)
            {
                fields.Add(value.ToString());
                value.Clear();
            }
            else value.Append(c);
        }
        fields.Add(value.ToString());
        return fields;
    }
}

public record ResolveExceptionDto(string? ResolvedBy);
