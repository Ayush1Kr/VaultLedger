using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class JournalLine
{
    public int Id { get; set; }
    public int JournalHeaderId { get; set; }
    public JournalHeader JournalHeader { get; set; } = null!;
    public int AccountId { get; set; }
    public Account Account { get; set; } = null!;
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public EntryType EntryType { get; set; } // Debit or Credit

    public decimal AmountAmount { get; set; }
    public string AmountCurrency { get; set; } = "INR";

    [NotMapped]
    public Money Amount
    {
        get => new(AmountAmount, AmountCurrency);
        set { AmountAmount = value.Amount; AmountCurrency = value.CurrencyCode; }
    }

    public string? Narration { get; set; }
    public string? ExternalReference { get; set; } // For external rail reconciliation
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
