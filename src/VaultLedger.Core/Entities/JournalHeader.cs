namespace VaultLedger.Core;

public class JournalHeader
{
    public int Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty; // Unique transaction reference
    public string? IdempotencyKey { get; set; } // For idempotent retries
    public string Description { get; set; } = string.Empty;
    public DateTime TransactionDate { get; set; } = DateTime.UtcNow;
    public JournalStatus Status { get; set; } = JournalStatus.Posted;
    public string? ReversedFromJournalId { get; set; } // Reference to original for reversals
    public string? ReversalReason { get; set; }
    public string CreatedBy { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<JournalLine> Lines { get; set; } = new List<JournalLine>();
    public ICollection<AuditLog> AuditLogs { get; set; } = new List<AuditLog>();
}


