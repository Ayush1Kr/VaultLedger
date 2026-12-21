namespace VaultLedger.Core;

public class FraudAlert
{
    public int Id { get; set; }
    public string AlertCode { get; set; } = string.Empty;
    public int CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public int? AccountId { get; set; }
    public Account? Account { get; set; }
    public string RuleCode { get; set; } = string.Empty;
    public FraudAction ActionTaken { get; set; }
    public string DetailsJson { get; set; } = "{}";
    public string Status { get; set; } = "Open"; // Open, Resolved, Dismissed
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ResolvedAt { get; set; }
    public string? ResolvedBy { get; set; }
}


