namespace VaultLedger.Core;

public class FraudRule
{
    public int Id { get; set; }
    public string RuleCode { get; set; } = string.Empty; // VELOCITY, AMOUNT_ANOMALY, BLACKLIST, GEO_DEVICE
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public FraudAction DefaultAction { get; set; } = FraudAction.HoldForReview;
    public bool IsActive { get; set; } = true;
    public string ConfigurationJson { get; set; } = "{}"; // Velocity limits, thresholds, etc.
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}


