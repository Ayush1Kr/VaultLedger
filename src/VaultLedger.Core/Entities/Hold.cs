using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class Hold
{
    public int Id { get; set; }
    public int AccountId { get; set; }
    public Account Account { get; set; } = null!;

    public decimal AmountAmount { get; set; }
    public string AmountCurrency { get; set; } = "INR";

    [NotMapped]
    public Money Amount
    {
        get => new(AmountAmount, AmountCurrency);
        set { AmountAmount = value.Amount; AmountCurrency = value.CurrencyCode; }
    }

    public HoldStatus Status { get; set; } = HoldStatus.Active;
    public string? AuthorizationReference { get; set; } // Card auth / escrow ref
    public string? Purpose { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CapturedAt { get; set; }
    public DateTime? ReleasedAt { get; set; }

    public ICollection<JournalLine> JournalLines { get; set; } = new List<JournalLine>();
}
