namespace VaultLedger.Core;

public class FeeRule
{
    public int Id { get; set; }
    public string RuleCode { get; set; } = string.Empty; // MAINT-FEE, LOW-BAL, TXN-FEE
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string CurrencyCode { get; set; } = "INR";
    public AccountType? AppliesToAccountType { get; set; }
    public bool IsActive { get; set; } = true;
    public string Frequency { get; set; } = string.Empty; // Monthly, PerTransaction
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}


