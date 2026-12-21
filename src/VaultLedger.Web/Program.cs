using Microsoft.AspNetCore.Components;
using VaultLedger.Web.Components;
using VaultLedger.Web.Components.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorComponents()
    .AddInteractiveServerComponents();

// HttpClient for API calls
builder.Services.AddHttpClient("VaultLedgerApi", client =>
{
    var baseUrl = builder.Configuration["ApiSettings:BaseUrl"] ?? "http://localhost:5001";
    client.BaseAddress = new Uri(baseUrl);
    client.DefaultRequestHeaders.Add("Accept", "application/json");
});

// Typed API services
builder.Services.AddScoped<ApiClient>();
builder.Services.AddScoped<CustomerService>();
builder.Services.AddScoped<AccountService>();
builder.Services.AddScoped<TransferService>();
builder.Services.AddScoped<HoldService>();
builder.Services.AddScoped<SplitPaymentService>();
builder.Services.AddScoped<StandingInstructionService>();
builder.Services.AddScoped<FraudService>();
builder.Services.AddScoped<EodService>();
builder.Services.AddScoped<AuditService>();
builder.Services.AddScoped<MakerCheckerService>();

// SignalR for real-time dashboard
builder.Services.AddSignalR(e =>
{
    e.MaximumReceiveMessageSize = 1024000;
});

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
    app.UseHsts();
}

app.UseStatusCodePagesWithReExecute("/not-found", createScopeForStatusCodePages: true);
app.UseHttpsRedirection();
app.UseAntiforgery();
app.MapStaticAssets();
app.MapRazorComponents<App>()
    .AddInteractiveServerRenderMode();

app.Run();
