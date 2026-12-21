using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/statements")]
[Authorize]
public class StatementsController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;

    public StatementsController(VaultLedgerDbContext db) => _db = db;

    [HttpGet("{accountId:int}")]
    public async Task<IActionResult> GetStatement(int accountId, [FromQuery] int year, [FromQuery] int month, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        var account = await _db.Accounts
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.Id == accountId, ct);
        if (account == null) return NotFound(new { error = "Account not found." });

        // Customer can only view statements for their own accounts
        if (userType == "Customer" && account.CustomerId != userId)
            return Forbid();

        var statement = await BuildStatement(accountId, year, month, ct);
        return statement == null ? NotFound(new { error = "Account not found." }) : Ok(statement);
    }

    [HttpGet("{accountId:int}/csv")]
    public async Task<IActionResult> DownloadCsv(int accountId, [FromQuery] int year, [FromQuery] int month, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        var account = await _db.Accounts
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.Id == accountId, ct);
        if (account == null) return NotFound(new { error = "Account not found." });

        if (userType == "Customer" && account.CustomerId != userId)
            return Forbid();

        var statement = await BuildStatement(accountId, year, month, ct);
        if (statement == null) return NotFound(new { error = "Account not found." });
        var csv = new StringBuilder("Date,Reference,Narration,Debit,Credit,Running Balance\r\n");
        csv.AppendLine($"{statement.StartDate:yyyy-MM-dd},,,,{statement.OpeningBalance.ToString("0.00", CultureInfo.InvariantCulture)}");
        foreach (var row in statement.Transactions)
            csv.AppendLine(string.Join(',', Csv(row.Date.ToString("yyyy-MM-dd HH:mm:ss")), Csv(row.ReferenceNumber), Csv(row.Narration ?? string.Empty),
                row.EntryType == "Debit" ? row.Amount.ToString("0.00", CultureInfo.InvariantCulture) : string.Empty,
                row.EntryType == "Credit" ? row.Amount.ToString("0.00", CultureInfo.InvariantCulture) : string.Empty,
                row.RunningBalance.ToString("0.00", CultureInfo.InvariantCulture)));
        csv.AppendLine($"{statement.EndDate:yyyy-MM-dd},,Closing Balance,,,{statement.ClosingBalance.ToString("0.00", CultureInfo.InvariantCulture)}");
        return File(Encoding.UTF8.GetBytes(csv.ToString()), "text/csv", $"statement-{statement.AccountNumber}-{year:D4}-{month:D2}.csv");
    }

    [HttpGet("{accountId:int}/pdf")]
    public async Task<IActionResult> DownloadPdf(int accountId, [FromQuery] int year, [FromQuery] int month, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        var account = await _db.Accounts
            .Include(a => a.Currency)
            .FirstOrDefaultAsync(a => a.Id == accountId, ct);
        if (account == null) return NotFound(new { error = "Account not found." });

        if (userType == "Customer" && account.CustomerId != userId)
            return Forbid();

        var statement = await BuildStatement(accountId, year, month, ct);
        if (statement == null) return NotFound(new { error = "Account not found." });
        var lines = new List<string>
        {
            "VaultLedger - Account Statement",
            $"Account: {statement.AccountNumber}    Currency: {statement.CurrencyCode}",
            $"Period: {statement.StartDate:yyyy-MM-dd} to {statement.EndDate:yyyy-MM-dd}",
            $"Opening balance: {statement.OpeningBalance.ToString("N2", CultureInfo.InvariantCulture)}",
            "Date          Reference       Type     Amount       Balance"
        };
        lines.AddRange(statement.Transactions.Select(t =>
            $"{t.Date:yyyy-MM-dd}  {t.ReferenceNumber}  {t.EntryType,-6}  {t.Amount.ToString("N2", CultureInfo.InvariantCulture)}  {t.RunningBalance.ToString("N2", CultureInfo.InvariantCulture)}"));
        lines.Add($"Closing balance: {statement.ClosingBalance.ToString("N2", CultureInfo.InvariantCulture)}");
        return File(CreatePdf(lines), "application/pdf", $"statement-{statement.AccountNumber}-{year:D4}-{month:D2}.pdf");
    }

    private async Task<AccountStatementDto?> BuildStatement(int accountId, int year, int month, CancellationToken ct)
    {
        if (year < 1900 || year > 9998 || month is < 1 or > 12) return null;
        var account = await _db.Accounts.Include(a => a.Currency).FirstOrDefaultAsync(a => a.Id == accountId, ct);
        if (account == null) return null;

        var start = new DateTime(year, month, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = start.AddMonths(1);
        var journalLines = await _db.JournalLines
            .Include(l => l.JournalHeader)
            .Where(l => l.AccountId == accountId)
            .OrderBy(l => l.JournalHeader.TransactionDate)
            .ThenBy(l => l.Id)
            .ToListAsync(ct);
        decimal Movement(JournalLine line) => line.EntryType == EntryType.Credit ? line.Amount.Amount : -line.Amount.Amount;
        var opening = account.LedgerBalance.Amount - journalLines
            .Where(l => l.JournalHeader.TransactionDate >= start)
            .Sum(Movement);
        var running = opening;
        var rows = journalLines
            .Where(l => l.JournalHeader.TransactionDate >= start && l.JournalHeader.TransactionDate < end)
            .Select(l =>
            {
                running += Movement(l);
                return new StatementTransactionDto(l.JournalHeader.TransactionDate, l.JournalHeader.ReferenceNumber,
                    l.Narration ?? l.JournalHeader.Description, l.EntryType.ToString(), l.Amount.Amount, running);
            })
            .ToList();

        return new AccountStatementDto(account.Id, account.AccountNumber, account.Currency.Code, start, end.AddDays(-1), opening,
            rows.LastOrDefault()?.RunningBalance ?? opening, rows);
    }

    private static string Csv(string value) => $"\"{value.Replace("\"", "\"\"")}\"";

    private static byte[] CreatePdf(IReadOnlyList<string> lines)
    {
        var content = new StringBuilder("BT\n/F1 9 Tf\n45 750 Td\n");
        foreach (var line in lines.Take(48))
        {
            var safe = new string(line.Select(c => c is >= ' ' and <= '~' ? c : '?').ToArray())
                .Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");
            content.Append('(').Append(safe).Append(") Tj\n0 -15 Td\n");
        }
        content.Append("ET");
        var stream = Encoding.ASCII.GetBytes(content.ToString());
        var objects = new[]
        {
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
        };
        using var output = new MemoryStream();
        var offsets = new List<long> { 0 };
        Write(output, "%PDF-1.4\n");
        for (var i = 0; i < objects.Length; i++)
        {
            offsets.Add(output.Position);
            Write(output, $"{i + 1} 0 obj\n{objects[i]}\nendobj\n");
        }
        offsets.Add(output.Position);
        Write(output, $"5 0 obj\n<< /Length {stream.Length} >>\nstream\n");
        output.Write(stream);
        Write(output, "\nendstream\nendobj\n");
        var xref = output.Position;
        Write(output, $"xref\n0 {offsets.Count}\n0000000000 65535 f \n");
        foreach (var offset in offsets.Skip(1)) Write(output, $"{offset:D10} 00000 n \n");
        Write(output, $"trailer\n<< /Size {offsets.Count} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF");
        return output.ToArray();
    }

    private static void Write(Stream stream, string value)
    {
        var bytes = Encoding.ASCII.GetBytes(value);
        stream.Write(bytes);
    }
}

public record AccountStatementDto(int AccountId, string AccountNumber, string CurrencyCode, DateTime StartDate,
    DateTime EndDate, decimal OpeningBalance, decimal ClosingBalance, List<StatementTransactionDto> Transactions);
public record StatementTransactionDto(DateTime Date, string ReferenceNumber, string? Narration, string EntryType,
    decimal Amount, decimal RunningBalance);
