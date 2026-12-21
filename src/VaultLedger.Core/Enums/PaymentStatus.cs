namespace VaultLedger.Core;

public enum PaymentStatus
{
    Initiated = 0,
    SentToClearing = 1,
    Settled = 2,
    Failed = 3,
    Reversed = 4
}


