namespace VaultLedger.Core;

public class MakerCheckerRequest
{
    public int Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty; // Unique
    public string RequestType { get; set; } = string.Empty; // Transfer, Adjustment, Unfreeze
    public string PayloadJson { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending, Approved, Rejected
    public int MakerId { get; set; } // User who initiated
    public int? CheckerId { get; set; } // Supervisor who approved
    public string? CheckerRemarks { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DecidedAt { get; set; }
    public int? JournalHeaderId { get; set; }
    public JournalHeader? JournalHeader { get; set; }
}


