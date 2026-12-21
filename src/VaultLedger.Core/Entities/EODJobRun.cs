namespace VaultLedger.Core;

public class EODJobRun
{
    public int Id { get; set; }
    public string JobType { get; set; } = string.Empty; // TrialBalance, InterestAccrual, FeePosting, Reconciliation
    public DateTime RunDate { get; set; }
    public string Status { get; set; } = string.Empty; // Started, Completed, Failed
    public string ResultJson { get; set; } = "{}";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
    public string? ErrorMessage { get; set; }
}


