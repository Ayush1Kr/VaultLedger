using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class SplitPayment
{
    public int Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty; // Unique
    public int BuyerAccountId { get; set; }
    public Account BuyerAccount { get; set; } = null!;

    public decimal TotalAmountAmount { get; set; }
    public string TotalAmountCurrency { get; set; } = "INR";

    [NotMapped]
    public Money TotalAmount
    {
        get => new(TotalAmountAmount, TotalAmountCurrency);
        set { TotalAmountAmount = value.Amount; TotalAmountCurrency = value.CurrencyCode; }
    }

    public decimal PlatformCommissionAmount { get; set; }
    public string PlatformCommissionCurrency { get; set; } = "INR";

    [NotMapped]
    public Money PlatformCommission
    {
        get => new(PlatformCommissionAmount, PlatformCommissionCurrency);
        set { PlatformCommissionAmount = value.Amount; PlatformCommissionCurrency = value.CurrencyCode; }
    }

    public int? PlatformCommissionAccountId { get; set; } // GL account
    public string Status { get; set; } = "Initiated"; // Initiated, Completed, Failed
    public int? JournalHeaderId { get; set; }
    public JournalHeader? JournalHeader { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<SplitPaymentLeg> Legs { get; set; } = new List<SplitPaymentLeg>();
}

public class SplitPaymentLeg
{
    public int Id { get; set; }
    public int SplitPaymentId { get; set; }
    public SplitPayment SplitPayment { get; set; } = null!;
    public int VendorAccountId { get; set; }
    public Account VendorAccount { get; set; } = null!;

    public decimal AmountAmount { get; set; }
    public string AmountCurrency { get; set; } = "INR";

    [NotMapped]
    public Money Amount
    {
        get => new(AmountAmount, AmountCurrency);
        set { AmountAmount = value.Amount; AmountCurrency = value.CurrencyCode; }
    }
}
