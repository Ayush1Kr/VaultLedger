using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using VaultLedger.Core;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "SuperAdmin,Admin,Teller,Compliance,Auditor,Support")]
public class AdminController : ControllerBase
{
    private readonly IEODService _eod;
    private readonly IFeeService _fee;
    private readonly IInterestAccrualService _interest;
    private readonly IStandingInstructionService _si;
    private readonly VaultLedgerDbContext _db;
    private readonly ILogger<AdminController> _logger;

    public AdminController(IEODService eod, IFeeService fee, IInterestAccrualService interest,
        IStandingInstructionService si, VaultLedgerDbContext db, ILogger<AdminController> logger)
    {
        _eod = eod;
        _fee = fee;
        _interest = interest;
        _si = si;
        _db = db;
        _logger = logger;
    }

    [HttpGet("interest-rate")]
    public async Task<IActionResult> GetInterestRate(CancellationToken ct = default)
    {
        var value = await _db.SystemSettings.Where(s => s.Key == "SavingsInterestRate")
            .Select(s => s.Value).FirstOrDefaultAsync(ct);
        var rate = decimal.TryParse(value, NumberStyles.Number, CultureInfo.InvariantCulture, out var saved) ? saved : 0.04m;
        return Ok(new { rate });
    }

    [HttpPut("interest-rate")]
    public async Task<IActionResult> SaveInterestRate([FromBody] SaveInterestRateDto request, CancellationToken ct = default)
    {
        if (request.Rate < 0 || request.Rate > 1)
            return BadRequest(new { error = "Rate must be between 0 and 1 (0% to 100%)." });
        var setting = await _db.SystemSettings.FindAsync(new object[] { "SavingsInterestRate" }, ct);
        if (setting == null)
        {
            setting = new SystemSetting { Key = "SavingsInterestRate" };
            _db.SystemSettings.Add(setting);
        }
        setting.Value = request.Rate.ToString(CultureInfo.InvariantCulture);
        setting.UpdatedAt = DateTime.UtcNow;
        setting.UpdatedBy = string.IsNullOrWhiteSpace(request.UpdatedBy) ? "web" : request.UpdatedBy;
        await _db.SaveChangesAsync(ct);
        return Ok(new { rate = request.Rate });
    }

    [HttpGet("fees")]
    public async Task<IActionResult> GetFeeRules(CancellationToken ct = default)
    {
        var rules = await _db.FeeRules.OrderBy(r => r.RuleCode).ToListAsync(ct);
        return Ok(rules);
    }

    [HttpPut("fees/{ruleCode}")]
    public async Task<IActionResult> SaveFeeRule(string ruleCode, [FromBody] SaveFeeRuleDto request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(ruleCode) || request.Amount < 0 || string.IsNullOrWhiteSpace(request.CurrencyCode))
            return BadRequest(new { error = "Rule code, non-negative amount, and currency are required." });
        var rule = await _db.FeeRules.FirstOrDefaultAsync(r => r.RuleCode == ruleCode, ct);
        if (rule == null)
        {
            rule = new FeeRule { RuleCode = ruleCode.Trim().ToUpperInvariant() };
            _db.FeeRules.Add(rule);
        }
        rule.Name = string.IsNullOrWhiteSpace(request.Name) ? rule.RuleCode : request.Name.Trim();
        rule.Description = request.Description?.Trim() ?? string.Empty;
        rule.Amount = request.Amount;
        rule.CurrencyCode = request.CurrencyCode.Trim().ToUpperInvariant();
        rule.Frequency = string.IsNullOrWhiteSpace(request.Frequency) ? "Monthly" : request.Frequency;
        rule.IsActive = request.IsActive;
        rule.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return Ok(rule);
    }

    [HttpGet("chart-of-accounts")]
    public async Task<IActionResult> GetChartOfAccounts(CancellationToken ct = default) =>
        Ok(await _db.ChartOfAccounts.OrderBy(a => a.AccountCode).ToListAsync(ct));

    [HttpPost("eod/trial-balance")]
    public async Task<IActionResult> TrialBalance(DateTime? forDate = null, CancellationToken ct = default)
    {
        var date = forDate ?? DateTime.UtcNow.Date;
        var result = await _eod.RunTrialBalanceAsync(date, ct);
        return Ok(new { balanced = result.Balanced, totalDebits = result.TotalDebits, totalCredits = result.TotalCredits, difference = result.Difference, journalCount = result.JournalCount });
    }

    public record SaveInterestRateDto(decimal Rate, string? UpdatedBy = null);
    public record SaveFeeRuleDto(decimal Amount, string CurrencyCode = "INR", string? Name = null,
        string? Description = null, string? Frequency = "Monthly", bool IsActive = true);

    [HttpPost("fees/post-monthly")]
    public async Task<IActionResult> PostFees(CancellationToken ct = default)
    {
        await _fee.PostMonthlyFeesAsync(ct);
        return Ok(new { message = "Monthly fees posted" });
    }

    [HttpPost("interest/accrue-daily")]
    public async Task<IActionResult> AccrueDaily(DateTime forDate, CancellationToken ct = default)
    {
        await _interest.AccrueDailyInterestAsync(forDate, ct);
        return Ok(new { message = $"Daily interest accrued for {forDate:yyyy-MM-dd}" });
    }

    [HttpPost("interest/post")]
    public async Task<IActionResult> PostInterest(CancellationToken ct = default)
    {
        await _interest.PostAccruedInterestAsync(ct);
        return Ok(new { message = "Accrued interest posted" });
    }

    [HttpPost("standing-instructions/process")]
    public async Task<IActionResult> ProcessStandingInstructions(CancellationToken ct = default)
    {
        await _si.ProcessDueInstructionsAsync(ct);
        return Ok(new { message = "Due standing instructions processed" });
    }
}
