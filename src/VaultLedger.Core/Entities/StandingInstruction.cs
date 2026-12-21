using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class StandingInstruction
{
    public int Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty; // Unique
    public int CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public int SourceAccountId { get; set; }
    public Account SourceAccount { get; set; } = null!;
    public int? DestinationAccountId { get; set; } // Internal transfer
    public Account? DestinationAccount { get; set; }
    public string? DestinationAccountNumber { get; set; } // External
    public decimal AmountAmount { get; set; }
    public string AmountCurrency { get; set; } = "INR";

    [NotMapped]
    public Money Amount
    {
        get => new(AmountAmount, AmountCurrency);
        set { AmountAmount = value.Amount; AmountCurrency = value.CurrencyCode; }
    }

    public string Frequency { get; set; } = string.Empty; // Daily, Weekly, Monthly
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; } // Expiry
    public int MaxRetries { get; set; } = 3;
    public int RetryCount { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime LastExecutedAt { get; set; }
    public DateTime NextExecutionAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? Purpose { get; set; } // e.g. SIP, EMI, Rent
}


