using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VaultLedger.Core;
using VaultLedger.Core;
using VaultLedger.Core;
using VaultLedger.Core;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class TransfersController : ControllerBase
{
    private readonly ITransferService _transfer;
    private readonly ILogger<TransfersController> _logger;

    public TransfersController(ITransferService transfer, ILogger<TransfersController> logger)
    {
        _transfer = transfer;
        _logger = logger;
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

        var svcReq = new TransferRequest(
            IdempotencyKey: idempotencyKey,
            DebitAccountId: request.DebitAccountId,
            CreditAccountId: request.CreditAccountId,
            Amount: request.Amount,
            CurrencyCode: request.CurrencyCode,
            Description: request.Description,
            Narration: request.Narration,
            ExternalReference: request.ExternalReference,
            CreatedBy: request.CreatedBy ?? "api"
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
