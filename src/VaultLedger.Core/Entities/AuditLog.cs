namespace VaultLedger.Core;

public class AuditLog
{
    public int Id { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public int EntityId { get; set; }
    public string Action { get; set; } = string.Empty; // CREATE, UPDATE, DELETE, POST, REVERSE
    public string? PreviousHash { get; set; } // Hash-chained
    public string CurrentHash { get; set; } = string.Empty; // SHA256(CurrentPayload + PreviousHash)
    public string PayloadJson { get; set; } = string.Empty;
    public string ChangedBy { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
    public int? JournalHeaderId { get; set; }
    public JournalHeader? JournalHeader { get; set; }
}


