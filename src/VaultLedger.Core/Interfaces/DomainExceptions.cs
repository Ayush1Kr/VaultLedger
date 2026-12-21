namespace VaultLedger.Core;

public class VaultLedgerException : Exception
{
    public string ErrorCode { get; }
    public VaultLedgerException(string message, string errorCode = "ERR") : base(message)
    {
        ErrorCode = errorCode;
    }
}

public sealed class InsufficientFundsException : VaultLedgerException
{
    public InsufficientFundsException(string message) : base(message, "INSUFFICIENT_FUNDS") { }
}
public sealed class AccountFrozenException : VaultLedgerException
{
    public AccountFrozenException(string message) : base(message, "ACCOUNT_FROZEN") { }
}
public sealed class AccountNotFoundException : VaultLedgerException
{
    public AccountNotFoundException(string message) : base(message, "ACCOUNT_NOT_FOUND") { }
}
public sealed class UnbalancedJournalException : VaultLedgerException
{
    public UnbalancedJournalException(string message) : base(message, "UNBALANCED_JOURNAL") { }
}
public sealed class IdempotencyConflictException : VaultLedgerException
{
    public IdempotencyConflictException(string message) : base(message, "IDEMPOTENCY_CONFLICT") { }
}
public sealed class KYCNotVerifiedException : VaultLedgerException
{
    public KYCNotVerifiedException(string message) : base(message, "KYC_NOT_VERIFIED") { }
}


