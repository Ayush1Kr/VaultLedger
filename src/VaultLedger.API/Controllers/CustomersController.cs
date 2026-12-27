using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;
using VaultLedger.Infrastructure.Services;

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
            .Where(c => c.CustomerCode != SystemLedgerProvisioner.SystemCustomerCode)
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

    [HttpGet("{customerId:int}")]
    public async Task<IActionResult> GetCustomer(int customerId, CancellationToken ct = default)
    {
        var userId = CurrentUserHelper.GetUserId(User);
        var userType = CurrentUserHelper.GetUserType(User);

        if (userType == "Customer" && customerId != userId)
            return Forbid();

        var customer = await _db.Customers
            .Where(c => c.Id == customerId && c.CustomerCode != SystemLedgerProvisioner.SystemCustomerCode)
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
                c.CreatedAt,
                c.UpdatedAt
            })
            .FirstOrDefaultAsync(ct);

        return customer == null ? NotFound(new { error = "Customer not found" }) : Ok(customer);
    }

    [HttpPut("{customerId:int}")]
    public async Task<IActionResult> UpdateCustomer(int customerId, [FromBody] CustomerUpdateDto dto, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can update customers", code = "FORBIDDEN" });

        var customer = await _db.Customers.FindAsync(new object[] { customerId }, ct);
        if (customer == null) return NotFound(new { error = "Customer not found" });
        if (customer.CustomerCode == SystemLedgerProvisioner.SystemCustomerCode)
            return BadRequest(new { error = "The system ledger customer cannot be modified", code = "SYSTEM_CUSTOMER" });

        if (string.IsNullOrWhiteSpace(dto.FirstName) || string.IsNullOrWhiteSpace(dto.LastName))
            return BadRequest(new { error = "First name and last name are required." });
        if (string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains('@'))
            return BadRequest(new { error = "A valid email address is required." });
        if (string.IsNullOrWhiteSpace(dto.PanNumber))
            return BadRequest(new { error = "PAN/Tax ID is required." });

        var pan = new TaxId(dto.PanNumber).Value;
        var email = new Email(dto.Email).Value;
        var aadhaar = string.IsNullOrWhiteSpace(dto.AadhaarNumber) ? null : new TaxId(dto.AadhaarNumber).Value;

        if (await _db.Customers.AnyAsync(c => c.Id != customerId && c.Email == email, ct))
            return BadRequest(new { error = "Email already exists", code = "DUPLICATE_EMAIL" });
        if (await _db.Customers.AnyAsync(c => c.Id != customerId && c.PanNumber == pan, ct))
            return BadRequest(new { error = "PAN/Tax ID already exists", code = "DUPLICATE_TAX_ID" });
        if (aadhaar != null && await _db.Customers.AnyAsync(c => c.Id != customerId && c.AadhaarNumber != null && c.AadhaarNumber == aadhaar, ct))
            return BadRequest(new { error = "Aadhaar already exists", code = "DUPLICATE_AADHAAR" });

        customer.FirstName = dto.FirstName.Trim();
        customer.LastName = dto.LastName.Trim();
        customer.Email = email;
        customer.PanNumber = pan;
        customer.AadhaarNumber = aadhaar;
        customer.PhoneNumber = string.IsNullOrWhiteSpace(dto.PhoneNumber) ? null : dto.PhoneNumber.Trim();
        customer.UpdatedAt = DateTime.UtcNow;
        _db.Customers.Update(customer);
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            customer.Id,
            customer.CustomerCode,
            customer.FirstName,
            customer.LastName,
            customer.Email,
            customer.PanNumber,
            customer.AadhaarNumber,
            customer.PhoneNumber,
            KYCStatus = customer.KYCStatus.ToString(),
            customer.IsActive,
            customer.CreatedAt,
            customer.UpdatedAt,
            message = "Customer updated successfully"
        });
    }

    [HttpPost("onboard")]
    public async Task<IActionResult> Onboard([FromBody] CustomerOnboardDto dto, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can onboard customers", code = "FORBIDDEN" });

        if (string.IsNullOrWhiteSpace(dto.FirstName) || string.IsNullOrWhiteSpace(dto.LastName))
            return BadRequest(new { error = "First name and last name are required." });
        if (string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains('@'))
            return BadRequest(new { error = "A valid email address is required." });
        if (string.IsNullOrWhiteSpace(dto.PanNumber))
            return BadRequest(new { error = "PAN/Tax ID is required." });

        var pan = new TaxId(dto.PanNumber).Value.Trim();
        var email = new Email(dto.Email).Value.Trim();
        var aadhaar = string.IsNullOrWhiteSpace(dto.AadhaarNumber) ? null : new TaxId(dto.AadhaarNumber).Value.Trim();

        if (await _db.Customers.AnyAsync(c => c.PanNumber == pan, ct))
            return BadRequest(new { error = "PAN/Tax ID already exists", code = "DUPLICATE_TAX_ID" });
        if (await _db.Customers.AnyAsync(c => c.Email == email, ct))
            return BadRequest(new { error = "Email already exists", code = "DUPLICATE_EMAIL" });
        if (aadhaar != null &&
            await _db.Customers.AnyAsync(c => c.AadhaarNumber != null && c.AadhaarNumber == aadhaar, ct))
            return BadRequest(new { error = "Aadhaar already exists", code = "DUPLICATE_AADHAAR" });

        var customer = new Customer
        {
            CustomerCode = $"CUST-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}".ToUpper(),
            FirstName = dto.FirstName.Trim(),
            LastName = dto.LastName.Trim(),
            Email = email,
            PanNumber = pan,
            AadhaarNumber = aadhaar,
            PhoneNumber = string.IsNullOrWhiteSpace(dto.PhoneNumber) ? null : dto.PhoneNumber.Trim(),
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
            return StatusCode(403, new { error = "Only staff can delete customers", code = "FORBIDDEN" });

        var customer = await _db.Customers.FindAsync(new object[] { customerId }, ct);
        if (customer == null) return NotFound(new { error = "Customer not found" });
        if (customer.CustomerCode == SystemLedgerProvisioner.SystemCustomerCode)
            return BadRequest(new { error = "The system ledger customer cannot be deleted", code = "SYSTEM_CUSTOMER" });

        if (await _db.Accounts.AnyAsync(a => a.CustomerId == customerId, ct))
            return BadRequest(new { error = "Cannot delete a customer who still has accounts. Freeze the accounts instead.", code = "CUSTOMER_HAS_ACCOUNTS" });

        _db.Customers.Remove(customer);
        await _db.SaveChangesAsync(ct);

        return Ok(new { message = "Customer deleted successfully" });
    }

    [HttpPost("{customerId:int}/kyc/{status}")]
    public async Task<IActionResult> UpdateKYC(int customerId, KYCStatus status, [FromBody] KycUpdateDto dto, CancellationToken ct = default)
    {
        if (!CurrentUserHelper.IsStaff(User))
            return StatusCode(403, new { error = "Only staff can update KYC status", code = "FORBIDDEN" });

        var customer = await _db.Customers.FindAsync(new object[] { customerId }, ct);
        if (customer == null) return NotFound(new { error = "Customer not found" });
        if (customer.CustomerCode == SystemLedgerProvisioner.SystemCustomerCode)
            return BadRequest(new { error = "The system ledger customer cannot be modified", code = "SYSTEM_CUSTOMER" });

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
public record CustomerUpdateDto(string FirstName, string LastName, string Email, string PanNumber, string? AadhaarNumber, string? PhoneNumber);
public record KycUpdateDto(string? Remarks);
