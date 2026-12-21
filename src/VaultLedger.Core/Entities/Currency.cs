namespace VaultLedger.Core;

public class Currency
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty; // INR, USD, EUR
    public string Name { get; set; } = string.Empty;
    public int DecimalPlaces { get; set; } = 2;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}


