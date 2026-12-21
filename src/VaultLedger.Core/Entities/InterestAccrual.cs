using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class InterestAccrual
{
    public int Id { get; set; }
    public int AccountId { get; set; }
    public Account Account { get; set; } = null!;
    public DateTime AccrualDate { get; set; } // The date interest is calculated for

    public decimal PrincipalAmount { get; set; }
    public string PrincipalCurrency { get; set; } = "INR";

    [NotMapped]
    public Money Principal
    {
        get => new(PrincipalAmount, PrincipalCurrency);
        set { PrincipalAmount = value.Amount; PrincipalCurrency = value.CurrencyCode; }
    }

    public decimal Rate { get; set; } // Annual rate

    public decimal AccruedInterestAmount { get; set; }
    public string AccruedInterestCurrency { get; set; } = "INR";

    [NotMapped]
    public Money AccruedInterest
    {
        get => new(AccruedInterestAmount, AccruedInterestCurrency);
        set { AccruedInterestAmount = value.Amount; AccruedInterestCurrency = value.CurrencyCode; }
    }

    public bool IsPosted { get; set; } = false;
    public DateTime? PostedAt { get; set; }
    public int? JournalHeaderId { get; set; }
    public JournalHeader? JournalHeader { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
