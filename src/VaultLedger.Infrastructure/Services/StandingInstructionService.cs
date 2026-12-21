using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class StandingInstructionService : IStandingInstructionService
{
    private readonly VaultLedgerDbContext _db;
    private readonly ITransferService _transfer;

    public StandingInstructionService(VaultLedgerDbContext db, ITransferService transfer)
    {
        _db = db;
        _transfer = transfer;
    }

    public async Task ProcessDueInstructionsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var due = await _db.StandingInstructions
            .Where(si => si.IsActive && si.NextExecutionAt <= now && (si.EndDate == null || si.EndDate >= now))
            .ToListAsync(ct);

        foreach (var si in due)
        {
            try
            {
                var req = new TransferRequest(
                    IdempotencyKey: $"SI-{si.ReferenceNumber}-{si.NextExecutionAt:yyyyMMdd}",
                    DebitAccountId: si.SourceAccountId,
                    CreditAccountId: si.DestinationAccountId ?? 0,
                    Amount: si.Amount.Amount,
                    CurrencyCode: si.Amount.CurrencyCode,
                    Description: $"Standing Instruction: {si.Purpose ?? si.ReferenceNumber}",
                    Narration: si.Purpose,
                    CreatedBy: "system"
                );
                var result = await _transfer.TransferAsync(req, ct);
                if (result.Success)
                {
                    si.LastExecutedAt = now;
                    si.RetryCount = 0;
                    si.NextExecutionAt = ComputeNext(si.Frequency, now);
                    if (si.EndDate.HasValue && si.NextExecutionAt > si.EndDate.Value)
                        si.IsActive = false;
                }
                else
                {
                    si.RetryCount++;
                    if (si.RetryCount >= si.MaxRetries) si.IsActive = false;
                    si.NextExecutionAt = now.AddHours(1);
                }
                _db.StandingInstructions.Update(si);
            }
            catch (Exception) when (!ct.IsCancellationRequested)
            {
                si.RetryCount++;
                if (si.RetryCount >= si.MaxRetries) si.IsActive = false;
                si.NextExecutionAt = now.AddHours(1);
                _db.StandingInstructions.Update(si);
            }
        }
        await _db.SaveChangesAsync(ct);
    }

    private static DateTime ComputeNext(string frequency, DateTime from) =>
        frequency switch
        {
            "Daily" => from.AddDays(1),
            "Weekly" => from.AddDays(7),
            "Monthly" => from.AddMonths(1),
            _ => from.AddDays(1)
        };
}
