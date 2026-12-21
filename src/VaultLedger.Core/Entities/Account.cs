using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class Account
{
    public int Id { get; set; }
    public string AccountNumber { get; set; } = string.Empty; // Unique
    public int CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public AccountType AccountType { get; set; } = AccountType.Savings;
    public AccountStatus Status { get; set; } = AccountStatus.Active;

    // Backing columns for Money (mapped to SQL)
    public decimal LedgerBalanceAmount { get; set; }
    public string LedgerBalanceCurrency { get; set; } = "INR";
    public decimal HoldBalanceAmount { get; set; }
    public string HoldBalanceCurrency { get; set; } = "INR";

    [NotMapped]
    public Money LedgerBalance
    {
        get => new(LedgerBalanceAmount, LedgerBalanceCurrency);
        set { LedgerBalanceAmount = value.Amount; LedgerBalanceCurrency = value.CurrencyCode; }
    }

    [NotMapped]
    public Money HoldBalance
    {
        get => new(HoldBalanceAmount, HoldBalanceCurrency);
        set { HoldBalanceAmount = value.Amount; HoldBalanceCurrency = value.CurrencyCode; }
    }

    [NotMapped]
    public Money AvailableBalance => LedgerBalance - HoldBalance;

    public decimal? DailyDebitLimit { get; set; }
    public decimal? MinimumBalance { get; set; }
    public decimal? OverdraftLimit { get; set; }
    public DateTime? ClosedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<JournalLine> JournalLines { get; set; } = new List<JournalLine>();
    public ICollection<Hold> Holds { get; set; } = new List<Hold>();
}
