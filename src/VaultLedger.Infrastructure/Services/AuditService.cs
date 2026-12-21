using VaultLedger.Infrastructure.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using VaultLedger.Core;
using VaultLedger.Core;

namespace VaultLedger.Infrastructure.Services;

public class AuditService : IAuditService
{
    private readonly VaultLedgerDbContext _db;
    private static readonly object _chainLock = new();

    public AuditService(VaultLedgerDbContext db) => _db = db;

    public async Task<string> AppendAsync(string entityType, int entityId, string action, string payloadJson,
        string changedBy, string? previousHash, int? journalHeaderId = null, CancellationToken ct = default)
    {
        string currentHash;
        lock (_chainLock)
        {
            // Use supplied previousHash, or fall back to the latest audit log's current hash
            var prev = previousHash ?? _db.AuditLogs.OrderByDescending(a => a.Id).Select(a => a.CurrentHash).FirstOrDefault();
            previousHash = prev;
            var payload = $"{payloadJson}|{prev ?? string.Empty}";
            currentHash = ComputeSha256(payload);
        }

        var log = new AuditLog
        {
            EntityType = entityType,
            EntityId = entityId,
            Action = action,
            PreviousHash = previousHash,
            CurrentHash = currentHash,
            PayloadJson = payloadJson,
            ChangedBy = changedBy,
            ChangedAt = DateTime.UtcNow,
            JournalHeaderId = journalHeaderId
        };
        _db.AuditLogs.Add(log);
        _db.SaveChanges();
        return currentHash;
    }

    public bool VerifyChain(int? fromId = null)
    {
        var logs = _db.AuditLogs
            .OrderBy(a => a.Id)
            .Where(a => fromId == null || a.Id >= fromId)
            .ToList();

        string? prevHash = null;
        if (fromId.HasValue)
        {
            var prior = _db.AuditLogs.Where(a => a.Id < fromId.Value).OrderByDescending(a => a.Id).FirstOrDefault();
            prevHash = prior?.CurrentHash;
        }

        foreach (var log in logs)
        {
            var expected = ComputeSha256($"{log.PayloadJson}|{prevHash ?? string.Empty}");
            if (log.CurrentHash != expected) return false;
            if (log.PreviousHash != prevHash) return false;
            prevHash = log.CurrentHash;
        }
        return true;
    }

    private static string ComputeSha256(string input)
    {
        var bytes = Encoding.UTF8.GetBytes(input);
        var hash = SHA256.HashData(bytes);
        return Convert.ToHexString(hash);
    }
}


