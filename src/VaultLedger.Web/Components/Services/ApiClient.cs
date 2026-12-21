using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace VaultLedger.Web.Components.Services;

public class ApiClient
{
    private readonly HttpClient _http;
    private readonly JsonSerializerOptions _json = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public ApiClient(IHttpClientFactory factory) => _http = factory.CreateClient("VaultLedgerApi");

    public async Task<T?> GetAsync<T>(string path, CancellationToken ct = default)
    {
        var resp = await _http.GetAsync(path, ct);
        if (!resp.IsSuccessStatusCode) return default;
        return await resp.Content.ReadFromJsonAsync<T>(_json, ct);
    }

    public async Task<T?> PostAsync<T>(string path, object? body = null, Dictionary<string, string>? headers = null, CancellationToken ct = default)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, path);
        if (body != null)
        {
            req.Content = new StringContent(JsonSerializer.Serialize(body, _json), Encoding.UTF8, "application/json");
        }
        if (headers != null)
        {
            foreach (var h in headers) req.Headers.TryAddWithoutValidation(h.Key, h.Value);
        }
        var resp = await _http.SendAsync(req, ct);
        if (!resp.IsSuccessStatusCode) return default;
        return await resp.Content.ReadFromJsonAsync<T>(_json, ct);
    }

    public async Task<bool> PostRawAsync(string path, object? body = null, Dictionary<string, string>? headers = null, CancellationToken ct = default)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, path);
        if (body != null)
        {
            req.Content = new StringContent(JsonSerializer.Serialize(body, _json), Encoding.UTF8, "application/json");
        }
        if (headers != null)
        {
            foreach (var h in headers) req.Headers.TryAddWithoutValidation(h.Key, h.Value);
        }
        var resp = await _http.SendAsync(req, ct);
        return resp.IsSuccessStatusCode;
    }
}

public class CustomerDto { public int Id {get;set;} public string CustomerCode {get;set;}=""; public string FirstName {get;set;}=""; public string LastName {get;set;}=""; public string Email {get;set;}=""; public string PanNumber {get;set;}=""; public string? AadhaarNumber {get;set;} public string? PhoneNumber {get;set;} public string KYCStatus {get;set;}=""; public string KycStatus => KYCStatus; public bool IsActive {get;set;} }
public class AccountDto { public int Id {get;set;} public string AccountNumber {get;set;}=""; public string CustomerCode {get;set;}=""; public string Currency {get;set;}=""; public string AccountType {get;set;}=""; public string Status {get;set;}=""; public decimal LedgerBalance {get;set;} public decimal HoldBalance {get;set;} public decimal AvailableBalance {get;set;} public decimal? MinimumBalance {get;set;} public decimal? DailyDebitLimit {get;set;} public decimal? OverdraftLimit {get;set;} }
public class TransferResponse { public bool Success {get;set;} public string? ReferenceNumber {get;set;} public string? ErrorMessage {get;set;} public object? Journal {get;set;} }
public class HoldResponse { public bool Success {get;set;} public int HoldId {get;set;} public string? ErrorMessage {get;set;} }
public class JournalLineDto { public int Id {get;set;} public int AccountId {get;set;} public string AccountNumber {get;set;}=""; public string EntryType {get;set;}=""; public decimal Amount {get;set;} public string CurrencyCode {get;set;}=""; public string? Narration {get;set;} }
public class JournalHeaderDto { public int Id {get;set;} public string ReferenceNumber {get;set;}=""; public string Description {get;set;}=""; public DateTime TransactionDate {get;set;} public string Status {get;set;}=""; public List<JournalLineDto> Lines {get;set;}=new(); }
public class TrialBalanceResult { public bool Balanced {get;set;} public decimal TotalDebits {get;set;} public decimal TotalCredits {get;set;} public decimal Difference {get;set;} public int JournalCount {get;set;} }
public class FraudAlertDto { public int Id {get;set;} public string AlertCode {get;set;}=""; public int CustomerId {get;set;} public string CustomerCode {get;set;}=""; public int? AccountId {get;set;} public string RuleCode {get;set;}=""; public string ActionTaken {get;set;}=""; public string DetailsJson {get;set;}="{}"; public string Status {get;set;}=""; public DateTime CreatedAt {get;set;} }
public class EODJobRunDto { public int Id {get;set;} public string JobType {get;set;}=""; public DateTime RunDate {get;set;} public string Status {get;set;}=""; public string ResultJson {get;set;}="{}"; public DateTime StartedAt {get;set;} public DateTime? CompletedAt {get;set;} public string? ErrorMessage {get;set;} }
public class MakerCheckerDto { public int Id {get;set;} public string ReferenceNumber {get;set;}=""; public string RequestType {get;set;}=""; public string PayloadJson {get;set;}=""; public string Status {get;set;}=""; public int MakerId {get;set;} public int? CheckerId {get;set;} public string? CheckerRemarks {get;set;} public DateTime CreatedAt {get;set;} public DateTime? DecidedAt {get;set;} }
