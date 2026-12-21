namespace VaultLedger.Core;

public class ChartOfAccount
{
    public int Id { get; set; }
    public string AccountCode { get; set; } = string.Empty; // e.g. GL-1001
    public string AccountName { get; set; } = string.Empty;
    public string? ParentAccountCode { get; set; } // For closed-loop accounting tree
    public bool IsControlAccount { get; set; } // Cannot be posted to directly
    public bool IsActive { get; set; } = true;
    public string CurrencyCode { get; set; } = "INR";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<JournalLine> JournalLines { get; set; } = new List<JournalLine>();
}


