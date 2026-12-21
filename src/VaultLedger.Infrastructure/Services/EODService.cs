using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class EODService : IEODService
{
    private readonly VaultLedgerDbContext _db;

    public EODService(VaultLedgerDbContext db) => _db = db;

    public async Task<EODResult> RunTrialBalanceAsync(DateTime forDate, CancellationToken ct = default)
    {
        var lines = await _db.JournalLines.ToListAsync(ct);
        var debits = lines.Where(l => l.EntryType == EntryType.Debit).Sum(l => l.Amount.Amount);
        var credits = lines.Where(l => l.EntryType == EntryType.Credit).Sum(l => l.Amount.Amount);
        var diff = Math.Abs(debits - credits);
        var balanced = diff < 0.0001m;
        var count = await _db.JournalHeaders.CountAsync(ct);

        var run = new EODJobRun
        {
            JobType = "TrialBalance",
            RunDate = forDate,
            Status = balanced ? "Completed" : "Failed",
            ResultJson = JsonSerializer.Serialize(new { debits, credits, diff, balanced }),
            StartedAt = DateTime.UtcNow,
            CompletedAt = DateTime.UtcNow
        };
        _db.EODJobRuns.Add(run);
        await _db.SaveChangesAsync(ct);

        return new EODResult(balanced, debits, credits, diff, count);
    }

    public async Task<ReconciliationResult> ReconcileExternalFileAsync(IEnumerable<ExternalSettlementRecord> records, CancellationToken ct = default)
    {
        var processed = 0;
        var matched = 0;
        var exceptions = new List<ReconciliationExceptionDto>();
        var seenReferences = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var rec in records)
        {
            processed++;
            if (!seenReferences.Add(rec.ExternalReferenceId))
            {
                var duplicate = new ReconciliationException
                {
                    ExternalReferenceId = rec.ExternalReferenceId,
                    ExceptionType = "Duplicate",
                    Description = "The external settlement file contains this reference more than once.",
                    ExternalAmount = rec.Amount,
                    Status = "Open",
                    CreatedAt = DateTime.UtcNow
                };
                _db.ReconciliationExceptions.Add(duplicate);
                exceptions.Add(new ReconciliationExceptionDto(duplicate.Id, duplicate.ExternalReferenceId,
                    duplicate.ExceptionType, duplicate.Description, duplicate.ExternalAmount, duplicate.InternalAmount));
                continue;
            }

            var extPay = await _db.ExternalPayments
                .FirstOrDefaultAsync(e => e.ExternalReferenceId == rec.ExternalReferenceId, ct);

            if (extPay == null)
            {
                var ex = new ReconciliationException
                {
                    ExternalReferenceId = rec.ExternalReferenceId,
                    ExceptionType = "Missing",
                    Description = "External reference not found in internal ledger",
                    ExternalAmount = rec.Amount,
                    InternalAmount = null,
                    Status = "Open",
                    CreatedAt = DateTime.UtcNow
                };
                _db.ReconciliationExceptions.Add(ex);
                exceptions.Add(new ReconciliationExceptionDto(ex.Id, ex.ExternalReferenceId, ex.ExceptionType, ex.Description, ex.ExternalAmount, ex.InternalAmount));
                continue;
            }

            if (Math.Abs(extPay.Amount.Amount - rec.Amount) > 0.005m)
            {
                var ex = new ReconciliationException
                {
                    ExternalReferenceId = rec.ExternalReferenceId,
                    ExceptionType = "AmountMismatch",
                    Description = $"Amount mismatch: external {rec.Amount} vs internal {extPay.Amount.Amount}",
                    ExternalAmount = rec.Amount,
                    InternalAmount = extPay.Amount.Amount,
                    Status = "Open",
                    CreatedAt = DateTime.UtcNow
                };
                _db.ReconciliationExceptions.Add(ex);
                exceptions.Add(new ReconciliationExceptionDto(ex.Id, ex.ExternalReferenceId, ex.ExceptionType, ex.Description, ex.ExternalAmount, ex.InternalAmount));
                continue;
            }

            matched++;
        }

        await _db.SaveChangesAsync(ct);
        return new ReconciliationResult(processed, matched, exceptions.Count, exceptions);
    }
}
