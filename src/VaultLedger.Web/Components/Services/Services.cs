using System.Net.Http.Json;

namespace VaultLedger.Web.Components.Services;

public class CustomerService
{
    private readonly ApiClient _api;
    public CustomerService(ApiClient api) => _api = api;

    public Task<List<CustomerDto>> GetCustomersAsync(CancellationToken ct = default) =>
        _api.GetAsync<List<CustomerDto>>("api/customers", ct) ?? Task.FromResult<List<CustomerDto>>(new());

    public Task<CustomerDto?> OnboardAsync(string firstName, string lastName, string email, string panNumber, string? aadhaar, string? phone, CancellationToken ct = default) =>
        _api.PostAsync<CustomerDto>("api/customers/onboard", new
        {
            FirstName = firstName,
            LastName = lastName,
            Email = email,
            PanNumber = panNumber,
            AadhaarNumber = aadhaar,
            PhoneNumber = phone
        }, ct: ct);

    public Task<bool> UpdateKycAsync(int customerId, string status, string? remarks, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/customers/{customerId}/kyc/{status}", new { Remarks = remarks }, ct: ct);
}

public class AccountService
{
    private readonly ApiClient _api;
    public AccountService(ApiClient api) => _api = api;

    public Task<List<AccountDto>> GetAccountsAsync(CancellationToken ct = default) =>
        _api.GetAsync<List<AccountDto>>("api/accounts", ct) ?? Task.FromResult<List<AccountDto>>(new());

    public Task<List<AccountDto>> GetCustomerAccountsAsync(int customerId, CancellationToken ct = default) =>
        _api.GetAsync<List<AccountDto>>($"api/accounts/customer/{customerId}", ct) ?? Task.FromResult<List<AccountDto>>(new());

    public Task<bool> FreezeAsync(int id, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/accounts/{id}/freeze", ct: ct);

    public Task<bool> UnfreezeAsync(int id, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/accounts/{id}/unfreeze", ct: ct);
}

public class TransferService
{
    private readonly ApiClient _api;
    public TransferService(ApiClient api) => _api = api;

    public Task<TransferResponse?> TransferAsync(string idempotencyKey, int debitAccountId, int creditAccountId, decimal amount, string currencyCode, string description, string? narration = null, string createdBy = "web", CancellationToken ct = default)
    {
        var headers = new Dictionary<string, string> { { "Idempotency-Key", idempotencyKey } };
        return _api.PostAsync<TransferResponse>("api/transfers", new
        {
            DebitAccountId = debitAccountId,
            CreditAccountId = creditAccountId,
            Amount = amount,
            CurrencyCode = currencyCode,
            Description = description,
            Narration = narration,
            CreatedBy = createdBy
        }, headers, ct);
    }
}

public class HoldService
{
    private readonly ApiClient _api;
    public HoldService(ApiClient api) => _api = api;

    public Task<HoldResponse?> PlaceHoldAsync(int accountId, decimal amount, string currencyCode, string purpose, string? authReference, string createdBy = "web", CancellationToken ct = default) =>
        _api.PostAsync<HoldResponse>("api/holds/place", new
        {
            AccountId = accountId,
            Amount = amount,
            CurrencyCode = currencyCode,
            Purpose = purpose,
            AuthReference = authReference,
            CreatedBy = createdBy
        }, ct: ct);

    public Task<bool> CaptureAsync(int holdId, string? journalRef, string decidedBy, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/holds/{holdId}/capture", new { JournalRef = journalRef, DecidedBy = decidedBy }, ct: ct);

    public Task<bool> ReleaseAsync(int holdId, string decidedBy, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/holds/{holdId}/release", new { DecidedBy = decidedBy }, ct: ct);
}

public class SplitPaymentService
{
    private readonly ApiClient _api;
    public SplitPaymentService(ApiClient api) => _api = api;
}

public class StandingInstructionService
{
    private readonly ApiClient _api;
    public StandingInstructionService(ApiClient api) => _api = api;

    public Task<bool> ProcessAsync(CancellationToken ct = default) =>
        _api.PostRawAsync("api/admin/standing-instructions/process", ct: ct);
}

public class FraudService
{
    private readonly ApiClient _api;
    public FraudService(ApiClient api) => _api = api;

    public Task<List<FraudAlertDto>> GetAlertsAsync(CancellationToken ct = default) =>
        _api.GetAsync<List<FraudAlertDto>>("api/fraud/alerts", ct) ?? Task.FromResult<List<FraudAlertDto>>(new());
}

public class EodService
{
    private readonly ApiClient _api;
    public EodService(ApiClient api) => _api = api;

    public Task<TrialBalanceResult?> TrialBalanceAsync(DateTime? forDate = null, CancellationToken ct = default) =>
        _api.PostAsync<TrialBalanceResult>("api/admin/eod/trial-balance", new { forDate = forDate ?? DateTime.UtcNow.Date }, ct: ct);

    public Task<bool> PostFeesAsync(CancellationToken ct = default) =>
        _api.PostRawAsync("api/admin/fees/post-monthly", ct: ct);

    public Task<bool> AccrueDailyAsync(DateTime forDate, CancellationToken ct = default) =>
        _api.PostRawAsync("api/admin/interest/accrue-daily", new { forDate }, ct: ct);

    public Task<bool> PostInterestAsync(CancellationToken ct = default) =>
        _api.PostRawAsync("api/admin/interest/post", ct: ct);
}

public class AuditService
{
    private readonly ApiClient _api;
    public AuditService(ApiClient api) => _api = api;

    public Task<List<object>?> GetAuditLogsAsync(CancellationToken ct = default) =>
        _api.GetAsync<List<object>>("api/audit/logs", ct);
}

public class MakerCheckerService
{
    private readonly ApiClient _api;
    public MakerCheckerService(ApiClient api) => _api = api;

    public Task<List<MakerCheckerDto>> GetRequestsAsync(CancellationToken ct = default) =>
        _api.GetAsync<List<MakerCheckerDto>>("api/makerchecker/requests", ct) ?? Task.FromResult<List<MakerCheckerDto>>(new());

    public Task<bool> ApproveAsync(int requestId, int checkerId, string? remarks, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/makerchecker/{requestId}/approve", new { CheckerId = checkerId, Remarks = remarks }, ct: ct);

    public Task<bool> RejectAsync(int requestId, int checkerId, string? remarks, CancellationToken ct = default) =>
        _api.PostRawAsync($"api/makerchecker/{requestId}/reject", new { CheckerId = checkerId, Remarks = remarks }, ct: ct);
}
