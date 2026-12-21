using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly IUnitOfWork _uow;
    private readonly VaultLedgerDbContext _db;
    private readonly ILogger<CustomersController> _logger;

    public CustomersController(IUnitOfWork uow, VaultLedgerDbContext db, ILogger<CustomersController> logger)
    {
        _uow = uow;
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetCustomers(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        if (userType == "Customer" && userId.HasValue)
        {
            var customer = await _db.Customers
                .Where(c => c.Id == userId.Value)
                .Select(c => new
                {
                    c.Id,
                    c.CustomerCode,
                    c.FirstName,
                    c.LastName,
                    c.Email,
                    c.PanNumber,
                    c.AadhaarNumber,
                    c.PhoneNumber,
                    KYCStatus = c.KYCStatus.ToString(),
                    c.IsActive
                })
                .FirstOrDefaultAsync(ct);

            return customer == null ? NotFound() : Ok(new[] { customer });
        }

        var customers = await _db.Customers
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new
            {
                c.Id,
                c.CustomerCode,
                c.FirstName,
                c.LastName,
                c.Email,
                c.PanNumber,
                c.AadhaarNumber,
                c.PhoneNumber,
                KYCStatus = c.KYCStatus.ToString(),
                c.IsActive
            })
            .ToListAsync(ct);

        return Ok(customers);
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetMe(CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        if (!userId.HasValue) return Unauthorized();

        var customer = await _db.Customers
            .Where(c => c.Id == userId.Value)
            .Select(c => new
            {
                c.Id,
                c.CustomerCode,
                c.FirstName,
                c.LastName,
                c.Email,
                c.PanNumber,
                c.AadhaarNumber,
                c.PhoneNumber,
                KYCStatus = c.KYCStatus.ToString(),
                c.IsActive,
                c.EmailVerified,
                c.CreatedAt
            })
            .FirstOrDefaultAsync(ct);

        return customer == null ? NotFound() : Ok(customer);
    }

    [HttpPost("onboard")]
    public async Task<IActionResult> Onboard([FromBody] CustomerOnboardDto dto, CancellationToken ct = default)
    {
        // Uniqueness constraints enforced by DB + checked here
        if (await _db.Customers.AnyAsync(c => c.PanNumber == dto.PanNumber, ct))
            return BadRequest(new { error = "PAN/Tax ID already exists", code = "DUPLICATE_TAX_ID" });
        if (!string.IsNullOrWhiteSpace(dto.AadhaarNumber) &&
            await _db.Customers.AnyAsync(c => c.AadhaarNumber != null && c.AadhaarNumber == dto.AadhaarNumber, ct))
            return BadRequest(new { error = "Aadhaar already exists", code = "DUPLICATE_AADHAAR" });

        var customer = new Customer
        {
            CustomerCode = $"CUST-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}".ToUpper(),
            FirstName = dto.FirstName,
            LastName = dto.LastName,
            Email = new Email(dto.Email).Value,
            PanNumber = new TaxId(dto.PanNumber).Value,
            AadhaarNumber = string.IsNullOrWhiteSpace(dto.AadhaarNumber) ? null : new TaxId(dto.AadhaarNumber).Value,
            PhoneNumber = dto.PhoneNumber,
            KYCStatus = KYCStatus.Pending,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        await _uow.Customers.AddAsync(customer, ct);
        await _uow.SaveChangesAsync(ct);

        return Ok(new { customer.Id, customer.CustomerCode, customer.KYCStatus, message = "Customer onboarded. KYC pending." });
    }

    [HttpDelete("{customerId:int}")]
    public async Task<IActionResult> DeleteCustomer(int customerId, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        if (userType != "Staff")
            return Forbid("Only staff can delete customers");

        var customer = await _db.Customers.FindAsync(new object[] { customerId }, ct);
        if (customer == null) return NotFound(new { error = "Customer not found" });

        _db.Customers.Remove(customer);
        await _db.SaveChangesAsync(ct);

        return Ok(new { message = "Customer deleted successfully" });
    }

    [HttpPost("{customerId:int}/kyc/{status}")]
    public async Task<IActionResult> UpdateKYC(int customerId, KYCStatus status, [FromBody] KycUpdateDto dto, CancellationToken ct = default)
    {
        var customer = await _db.Customers.FindAsync(new object[] { customerId }, ct);
        if (customer == null) return NotFound();

        customer.KYCStatus = status;
        customer.KYCVerifiedAt = status == KYCStatus.Verified ? DateTime.UtcNow : null;
        customer.KYCRemarks = dto.Remarks;
        customer.UpdatedAt = DateTime.UtcNow;
        _db.Customers.Update(customer);
        await _db.SaveChangesAsync(ct);

        return Ok(new { customer.Id, customer.KYCStatus });
    }
}

public record CustomerOnboardDto(string FirstName, string LastName, string Email, string PanNumber, string? AadhaarNumber, string? PhoneNumber);
public record KycUpdateDto(string? Remarks);
