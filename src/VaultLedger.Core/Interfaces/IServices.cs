namespace VaultLedger.Core;

public interface ITransferService
{
    /// <summary>
    /// Executes an atomic double-entry transfer between two accounts.
    /// </summary>
    Task<TransferResult> TransferAsync(TransferRequest request, CancellationToken ct = default);

    /// <summary>
    /// Posts a contra journal entry that reverses a previously posted two-line journal.
    /// </summary>
    Task<TransferResult> ReverseAsync(int journalId, string reason, string reversedBy, CancellationToken ct = default);
}

public record TransferRequest(
    string IdempotencyKey,
    int DebitAccountId,
    int CreditAccountId,
    decimal Amount,
    string CurrencyCode,
    string Description,
    string? Narration = null,
    string? ExternalReference = null,
    string CreatedBy = "system"
);

public record TransferResult(
    bool Success,
    string ReferenceNumber,
    string? ErrorMessage,
    JournalHeaderDto? Journal
);

public record JournalHeaderDto(
    int Id,
    string ReferenceNumber,
    string Description,
    DateTime TransactionDate,
    string Status,
    ICollection<JournalLineDto> Lines
);

public record JournalLineDto(
    int Id,
    int AccountId,
    string AccountNumber,
    EntryType EntryType,
    decimal Amount,
    string CurrencyCode,
    string? Narration
);

public interface IFraudService
{
    Task<FraudEvaluation> EvaluateAsync(int customerId, int? accountId, decimal amount, string currencyCode, CancellationToken ct = default);
}

public record FraudEvaluation(
    FraudAction Action,
    bool IsBlocked,
    string[] TriggeredRules,
    string Reason
);

public interface IHoldService
{
    Task<HoldResult> PlaceHoldAsync(int accountId, decimal amount, string currencyCode, string purpose, string? authReference, string createdBy, CancellationToken ct = default);
    Task<HoldResult> CaptureHoldAsync(int holdId, string? journalRef, string decidedBy, CancellationToken ct = default);
    Task<HoldResult> ReleaseHoldAsync(int holdId, string decidedBy, CancellationToken ct = default);
}

public record HoldResult(bool Success, int HoldId, string? ErrorMessage);

public interface IStandingInstructionService
{
    Task ProcessDueInstructionsAsync(CancellationToken ct = default);
}

public interface IInterestAccrualService
{
    Task AccrueDailyInterestAsync(DateTime forDate, CancellationToken ct = default);
    Task PostAccruedInterestAsync(CancellationToken ct = default);
}

public interface IFeeService
{
    Task PostMonthlyFeesAsync(CancellationToken ct = default);
}

public interface IEODService
{
    Task<EODResult> RunTrialBalanceAsync(DateTime forDate, CancellationToken ct = default);
    Task<ReconciliationResult> ReconcileExternalFileAsync(IEnumerable<ExternalSettlementRecord> records, CancellationToken ct = default);
}

public record EODResult(bool Balanced, decimal TotalDebits, decimal TotalCredits, decimal Difference, int JournalCount);
public record ReconciliationResult(int Processed, int Matched, int Exceptions, List<ReconciliationExceptionDto> ExceptionsList);
public record ReconciliationExceptionDto(int Id, string ExternalReferenceId, string ExceptionType, string Description, decimal? ExternalAmount, decimal? InternalAmount);
public record ExternalSettlementRecord(string ExternalReferenceId, decimal Amount, string CurrencyCode, DateTime SettlementDate, string? Narration);

public interface IAuditService
{
    Task<string> AppendAsync(string entityType, int entityId, string action, string payloadJson, string changedBy, string? previousHash, int? journalHeaderId = null, CancellationToken ct = default);
    bool VerifyChain(int? fromId = null);
}

public interface IMakerCheckerService
{
    Task<int> CreateRequestAsync(string requestType, string payloadJson, int makerId, CancellationToken ct = default);
    Task<MakerCheckerResult> ApproveAsync(int requestId, int checkerId, string? remarks, CancellationToken ct = default);
    Task<MakerCheckerResult> RejectAsync(int requestId, int checkerId, string? remarks, CancellationToken ct = default);
}

public record MakerCheckerResult(bool Success, string Status, string? ErrorMessage);

public interface ISplitPaymentService
{
    Task<SplitPaymentResult> ExecuteAsync(SplitPaymentRequest request, CancellationToken ct = default);
}

public record SplitPaymentLegRequest(int VendorAccountId, decimal Amount);
public record SplitPaymentRequest(string IdempotencyKey, int BuyerAccountId, string CurrencyCode,
    decimal PlatformCommission, int? PlatformCommissionAccountId, IReadOnlyList<SplitPaymentLegRequest> Legs, string CreatedBy);
public record SplitPaymentResult(bool Success, string? ReferenceNumber, string? ErrorMessage);


