using VaultLedger.Infrastructure.Data;
using VaultLedger.Core;
using VaultLedger.Core;
using VaultLedger.Core;

namespace VaultLedger.Infrastructure.Services;

public class MakerCheckerService : IMakerCheckerService
{
    private readonly VaultLedgerDbContext _db;

    public MakerCheckerService(VaultLedgerDbContext db) => _db = db;

    public async Task<int> CreateRequestAsync(string requestType, string payloadJson, int makerId, CancellationToken ct = default)
    {
        var req = new MakerCheckerRequest
        {
            ReferenceNumber = $"MC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8]}".ToUpper(),
            RequestType = requestType,
            PayloadJson = payloadJson,
            Status = "Pending",
            MakerId = makerId,
            CreatedAt = DateTime.UtcNow
        };
        _db.MakerCheckerRequests.Add(req);
        await _db.SaveChangesAsync(ct);
        return req.Id;
    }

    public async Task<MakerCheckerResult> ApproveAsync(int requestId, int checkerId, string? remarks, CancellationToken ct = default)
    {
        var req = await _db.MakerCheckerRequests.FindAsync(new object[] { requestId }, ct);
        if (req == null) return new MakerCheckerResult(false, "NotFound", "Request not found");
        if (req.Status != "Pending") return new MakerCheckerResult(false, req.Status, "Already decided");
        if (req.MakerId == checkerId)
            return new MakerCheckerResult(false, req.Status, "Maker cannot approve own request");

        req.Status = "Approved";
        req.CheckerId = checkerId;
        req.CheckerRemarks = remarks;
        req.DecidedAt = DateTime.UtcNow;
        _db.MakerCheckerRequests.Update(req);
        await _db.SaveChangesAsync(ct);
        return new MakerCheckerResult(true, "Approved", null);
    }

    public async Task<MakerCheckerResult> RejectAsync(int requestId, int checkerId, string? remarks, CancellationToken ct = default)
    {
        var req = await _db.MakerCheckerRequests.FindAsync(new object[] { requestId }, ct);
        if (req == null) return new MakerCheckerResult(false, "NotFound", "Request not found");
        if (req.Status != "Pending") return new MakerCheckerResult(false, req.Status, "Already decided");
        if (req.MakerId == checkerId)
            return new MakerCheckerResult(false, req.Status, "Maker cannot reject own request");

        req.Status = "Rejected";
        req.CheckerId = checkerId;
        req.CheckerRemarks = remarks;
        req.DecidedAt = DateTime.UtcNow;
        _db.MakerCheckerRequests.Update(req);
        await _db.SaveChangesAsync(ct);
        return new MakerCheckerResult(true, "Rejected", null);
    }
}


