namespace VaultLedger.Core;

public class ReconciliationException
{
    public int Id { get; set; }
    public string ExternalReferenceId { get; set; } = string.Empty;
    public string ExceptionType { get; set; } = string.Empty; // Missing, Duplicate, AmountMismatch
    public string Description { get; set; } = string.Empty;
    public decimal? ExternalAmount { get; set; }
    public decimal? InternalAmount { get; set; }
    public string Status { get; set; } = "Open"; // Open, Resolved
    public int? SuspenseJournalHeaderId { get; set; }
    public JournalHeader? SuspenseJournalHeader { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ResolvedAt { get; set; }
    public string? ResolvedBy { get; set; }
}


