using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class TransfersController : ControllerBase
{
    private readonly ITransferService _transfer;
    private readonly VaultLedgerDbContext _db;
    private readonly ILogger<TransfersController> _logger;

    public TransfersController(ITransferService transfer, VaultLedgerDbContext db, ILogger<TransfersController> logger)
    {
        _transfer = transfer;
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetHistory(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        IQueryable<JournalHeader> query = _db.JournalHeaders
            .Include(j => j.Lines)
                .ThenInclude(l => l.Account)
            .AsQueryable();

        if (userType == "Customer" && userId.HasValue)
        {
            query = query.Where(j => j.Lines.Any(l => l.Account.CustomerId == userId.Value));
        }

        var journals = await query
            .OrderByDescending(j => j.TransactionDate)
            .Take(200)
            .ToListAsync(ct);

        var reversedReferences = await _db.JournalHeaders
            .Where(j => j.ReversedFromJournalId != null)
            .Select(j => j.ReversedFromJournalId!)
            .ToListAsync(ct);
        var reversedSet = new HashSet<string>(reversedReferences, StringComparer.OrdinalIgnoreCase);

        return Ok(journals.Select(j =>
        {
            var lines = j.Lines.Select(l => new
            {
                l.Id,
                l.AccountId,
                AccountNumber = l.Account != null ? l.Account.AccountNumber : string.Empty,
                EntryType = l.EntryType.ToString(),
                Amount = l.AmountAmount,
                CurrencyCode = l.AmountCurrency,
                l.Narration
            }).ToList();
            var debits = lines.Where(l => l.EntryType == "Debit").ToList();
            var credits = lines.Where(l => l.EntryType == "Credit").ToList();
            var isReversed = reversedSet.Contains(j.ReferenceNumber);
            return new
            {
                j.Id,
                j.ReferenceNumber,
                j.Description,
                j.TransactionDate,
                Status = j.Status.ToString(),
                j.CreatedBy,
                j.ReversedFromJournalId,
                j.ReversalReason,
                IsReversed = isReversed,
                IsReversible = j.ReversedFromJournalId == null && !isReversed &&
                    lines.Count == 2 && debits.Count == 1 && credits.Count == 1,
                Amount = debits.Sum(l => l.Amount),
                CurrencyCode = lines.Count > 0 ? lines[0].CurrencyCode : null,
                DebitAccountId = debits.FirstOrDefault()?.AccountId,
                DebitAccountNumber = debits.FirstOrDefault()?.AccountNumber,
                CreditAccountId = credits.FirstOrDefault()?.AccountId,
                CreditAccountNumber = credits.FirstOrDefault()?.AccountNumber,
                Lines = lines
            };
        }));
    }

    [HttpPost("{journalId:int}/reverse")]
    public async Task<IActionResult> Reverse(int journalId, [FromBody] ReverseTransferDto dto, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can reverse transfers", code = "FORBIDDEN" });
        if (string.IsNullOrWhiteSpace(dto.Reason))
            return BadRequest(new { error = "A reversal reason is required.", code = "REVERSAL_REASON_REQUIRED" });

        var userId = CurrentUserHelper.GetUserId(User);
        try
        {
            var result = await _transfer.ReverseAsync(journalId, dto.Reason.Trim(), userId?.ToString() ?? "staff", ct);
            if (!result.Success)
                return BadRequest(new { error = result.ErrorMessage, code = "REVERSAL_DECLINED" });
            return Ok(new { success = true, reference = result.ReferenceNumber, message = "Transfer reversed successfully" });
        }
        catch (VaultLedgerException ex)
        {
            return BadRequest(new { error = ex.Message, code = ex.ErrorCode });
        }
    }

    /// <summary>
    /// Execute an atomic double-entry transfer between two accounts.
    /// Idempotency-Key header prevents double-charging on retries.
    /// </summary>
    [HttpPost]
    public async Task<IActionResult> Transfer(
        [FromHeader(Name = "Idempotency-Key")] string idempotencyKey,
        [FromBody] TransferRequestDto request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
            return BadRequest(new { error = "Idempotency-Key header is required", code = "MISSING_IDEMPOTENCY_KEY" });

        if (request.DebitAccountId == request.CreditAccountId)
            return BadRequest(new { error = "Sender and receiver accounts must be different", code = "SAME_ACCOUNT_TRANSFER" });

        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);
        if (userType == "Customer" && userId.HasValue)
        {
            var ownsDebitAccount = await _db.Accounts.AnyAsync(
                a => a.Id == request.DebitAccountId && a.CustomerId == userId.Value, ct);
            if (!ownsDebitAccount)
                return StatusCode(403, new { error = "You can only transfer from your own account", code = "DEBIT_ACCOUNT_FORBIDDEN" });
        }

        var svcReq = new TransferRequest(
            IdempotencyKey: idempotencyKey,
            DebitAccountId: request.DebitAccountId,
            CreditAccountId: request.CreditAccountId,
            Amount: request.Amount,
            CurrencyCode: request.CurrencyCode,
            Description: request.Description,
            Narration: request.Narration,
            ExternalReference: request.ExternalReference,
            CreatedBy: userId?.ToString() ?? request.CreatedBy ?? "api"
        );

        try
        {
            var result = await _transfer.TransferAsync(svcReq, ct);
            if (!result.Success)
                return BadRequest(new { error = result.ErrorMessage, code = "TRANSFER_DECLINED", reference = result.ReferenceNumber });

            return Ok(new { success = true, reference = result.ReferenceNumber, journal = result.Journal });
        }
        catch (InsufficientFundsException ex)
        {
            return BadRequest(new { error = ex.Message, code = ex.ErrorCode });
        }
        catch (AccountFrozenException ex)
        {
            return BadRequest(new { error = ex.Message, code = ex.ErrorCode });
        }
        catch (VaultLedgerException ex)
        {
            return BadRequest(new { error = ex.Message, code = ex.ErrorCode });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Transfer error");
            return StatusCode(500, new { error = "Internal server error", code = "INTERNAL_ERROR" });
        }
    }
}

public record TransferRequestDto(
    int DebitAccountId,
    int CreditAccountId,
    decimal Amount,
    string CurrencyCode,
    string Description,
    string? Narration = null,
    string? ExternalReference = null,
    string? CreatedBy = null
);

public record ReverseTransferDto(string Reason);
