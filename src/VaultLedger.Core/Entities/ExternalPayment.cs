using System.ComponentModel.DataAnnotations.Schema;

namespace VaultLedger.Core;

public class ExternalPayment
{
    public int Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty; // Unique - UPI/NEFT/RTGS/IMPS ref
    public string Rail { get; set; } = string.Empty; // NEFT, RTGS, IMPS, UPI
    public int DebitAccountId { get; set; }
    public Account DebitAccount { get; set; } = null!;
    public string? CreditAccountNumber { get; set; } // External beneficiary
    public string? CreditIFSC { get; set; }

    public decimal AmountAmount { get; set; }
    public string AmountCurrency { get; set; } = "INR";

    [NotMapped]
    public Money Amount
    {
        get => new(AmountAmount, AmountCurrency);
        set { AmountAmount = value.Amount; AmountCurrency = value.CurrencyCode; }
    }

    public PaymentStatus Status { get; set; } = PaymentStatus.Initiated;
    public string? ExternalReferenceId { get; set; } // From clearing bank callback
    public DateTime? SentToClearingAt { get; set; }
    public DateTime? SettledAt { get; set; }
    public DateTime? FailedAt { get; set; }
    public string? FailureReason { get; set; }
    public int? JournalHeaderId { get; set; }
    public int? ReversalJournalHeaderId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? WebhookPayloadJson { get; set; }
}
