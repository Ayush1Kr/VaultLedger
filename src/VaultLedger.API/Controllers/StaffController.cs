using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.Json.Serialization;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/admin/staff")]
[Authorize]
public class StaffController : ControllerBase
{
    private readonly VaultLedgerDbContext _db;
    private readonly ILogger<StaffController> _logger;

    public StaffController(VaultLedgerDbContext db, ILogger<StaffController> logger)
    {
        _db = db;
        _logger = logger;
    }

    // Get all staff members
    [HttpGet]
    public async Task<IActionResult> GetStaff(CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        if (role != "SuperAdmin" && role != "Admin")
            return StatusCode(403, new { error = "Insufficient permissions", code = "FORBIDDEN" });

        var staffQuery = _db.StaffUsers.AsQueryable();

        if (role != "SuperAdmin")
        {
            staffQuery = staffQuery.Where(s => s.CreatedById == userId || s.Id == userId);
        }

        var staff = await staffQuery
            .Select(s => new StaffDto
            {
                Id = s.Id,
                Username = s.Username,
                Email = s.Email,
                FirstName = s.FirstName,
                LastName = s.LastName,
                FullName = s.FullName,
                Role = s.Role.ToString(),
                RoleValue = (int)s.Role,
                CustomPermissions = s.CustomPermissions,
                IsActive = s.IsActive,
                IsEmailVerified = s.EmailVerified,
                LastLoginAt = s.LastLoginAt,
                CreatedAt = s.CreatedAt,
                Permissions = GetEffectivePermissions(s)
            })
            .ToListAsync(ct);

        return Ok(staff);
    }

    // Get single staff member
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetStaffById(int id, CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (staff == null) return NotFound(new { error = "Staff not found" });

        if (role != "SuperAdmin" && staff.CreatedById != userId)
            return StatusCode(403, new { error = "Insufficient permissions", code = "FORBIDDEN" });

        return Ok(new StaffDto
        {
            Id = staff.Id,
            Username = staff.Username,
            Email = staff.Email,
            FirstName = staff.FirstName,
            LastName = staff.LastName,
            FullName = staff.FullName,
            Role = staff.Role.ToString(),
            RoleValue = (int)staff.Role,
            CustomPermissions = staff.CustomPermissions,
            IsActive = staff.IsActive,
            IsEmailVerified = staff.EmailVerified,
            LastLoginAt = staff.LastLoginAt,
            CreatedAt = staff.CreatedAt,
            Permissions = GetEffectivePermissions(staff)
        });
    }

    // Create staff member
    [HttpPost]
    public async Task<IActionResult> CreateStaff([FromBody] CreateStaffDto dto, CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        if (role != "SuperAdmin" && role != "Admin")
            return StatusCode(403, new { error = "Insufficient permissions - only SuperAdmin or Admin can create staff", code = "FORBIDDEN" });

        // Check if username or email already exists
        if (await _db.StaffUsers.AnyAsync(s => s.Username == dto.Username, ct))
            return BadRequest(new { error = "Username already exists" });

        if (await _db.StaffUsers.AnyAsync(s => s.Email == dto.Email, ct))
            return BadRequest(new { error = "Email already exists" });

        // Parse role string to StaffRole enum
        StaffRole staffRole = StaffRole.Support; // default
        if (!string.IsNullOrWhiteSpace(dto.Role))
        {
            if (!Enum.TryParse<StaffRole>(dto.Role, true, out var parsedRole))
                throw new ArgumentException($"Invalid role: {dto.Role}");
            staffRole = parsedRole;
        }

        // Validate permissions
        var permissions = ValidatePermissions(staffRole, dto.CustomPermissions);

        var staff = new StaffUser
        {
            Username = dto.Username,
            Email = dto.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password, BCrypt.Net.BCrypt.GenerateSalt(12)),
            FirstName = dto.FirstName,
            LastName = dto.LastName,
            Role = staffRole,
            CustomPermissions = staffRole == StaffRole.Custom ? dto.CustomPermissions : null,
            IsActive = true,
            EmailVerified = true,
            CreatedById = userId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.StaffUsers.Add(staff);
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            id = staff.Id,
            username = staff.Username,
            email = staff.Email,
            fullName = staff.FullName,
            role = staff.Role.ToString(),
            message = "Staff member created successfully"
        });
    }

    // Update staff member
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateStaff(int id, [FromBody] UpdateStaffDto dto, CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (staff == null) return NotFound(new { error = "Staff not found" });

        if (role != "SuperAdmin" && staff.CreatedById != userId)
            return StatusCode(403, new { error = "Insufficient permissions", code = "FORBIDDEN" });

        // Update fields
        if (!string.IsNullOrWhiteSpace(dto.FirstName))
            staff.FirstName = dto.FirstName;
        if (!string.IsNullOrWhiteSpace(dto.LastName))
            staff.LastName = dto.LastName;
        if (!string.IsNullOrWhiteSpace(dto.Email))
        {
            if (await _db.StaffUsers.AnyAsync(s => s.Email == dto.Email && s.Id != id, ct))
                return BadRequest(new { error = "Email already exists" });
            staff.Email = dto.Email;
        }
        if (!string.IsNullOrWhiteSpace(dto.Role))
        {
            StaffRole parsedRole;
            if (!Enum.TryParse<StaffRole>(dto.Role, true, out parsedRole))
                throw new ArgumentException($"Invalid role: {dto.Role}");
            staff.Role = parsedRole;
            staff.CustomPermissions = staff.Role == StaffRole.Custom ? dto.CustomPermissions : null;
        }
        if (dto.IsActive.HasValue)
            staff.IsActive = dto.IsActive.Value;

        if (!string.IsNullOrWhiteSpace(dto.Password))
        {
            staff.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password, BCrypt.Net.BCrypt.GenerateSalt(12));
        }

        staff.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            id = staff.Id,
            username = staff.Username,
            email = staff.Email,
            fullName = staff.FullName,
            role = staff.Role.ToString(),
            message = "Staff updated successfully"
        });
    }

    // Delete staff member
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteStaff(int id, CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (staff == null) return NotFound(new { error = "Staff not found" });

        if (role != "SuperAdmin" && staff.CreatedById != userId)
            return StatusCode(403, new { error = "Insufficient permissions", code = "FORBIDDEN" });

        if (staff.Id == userId)
            return BadRequest(new { error = "Cannot delete yourself" });

        _db.StaffUsers.Remove(staff);
        await _db.SaveChangesAsync(ct);

        return Ok(new { message = "Staff deleted successfully" });
    }

    // Get all available permissions
    [HttpGet("permissions")]
    public IActionResult GetPermissions()
    {
        return Ok(StaffPermissions.AllPermissions.Select(p => new
        {
            id = p,
            name = GetPermissionDisplayName(p),
            category = GetPermissionCategory(p)
        }));
    }

    // Get role permissions
    [HttpGet("roles")]
    public IActionResult GetRoles()
    {
        return Ok(StaffPermissions.RolePermissions.Select(rp => new
        {
            role = rp.Key.ToString(),
            roleValue = (int)rp.Key,
            permissions = rp.Value,
            permissionCount = rp.Value.Length
        }));
    }

    private static List<string> GetEffectivePermissions(StaffUser staff)
    {
        if (staff.Role == StaffRole.SuperAdmin)
            return StaffPermissions.AllPermissions.ToList();

        if (staff.Role == StaffRole.Custom && !string.IsNullOrEmpty(staff.CustomPermissions))
            return staff.CustomPermissions.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList();

        if (StaffPermissions.RolePermissions.TryGetValue(staff.Role, out var perms))
            return perms.ToList();

        return new List<string>();
    }

    private string GetPermissionDisplayName(string permission)
    {
        return permission switch
        {
            "customers.view" => "View Customers",
            "customers.create" => "Create Customer",
            "customers.edit" => "Edit Customer",
            "customers.delete" => "Delete Customer",
            "customers.kyc_update" => "Update KYC Status",
            "accounts.view" => "View Accounts",
            "accounts.create" => "Create Account",
            "accounts.edit" => "Edit Account",
            "accounts.freeze" => "Freeze/Unfreeze Account",
            "accounts.delete" => "Delete Account",
            "transfers.view" => "View Transfers",
            "transfers.create" => "Create Transfer",
            "transfers.approve" => "Approve Transfer",
            "transfers.view_all" => "View All Transfers",
            "holds.view" => "View Holds",
            "holds.place" => "Place Hold",
            "holds.capture" => "Capture Hold",
            "holds.release" => "Release Hold",
            "split_payments.view" => "View Split Payments",
            "split_payments.create" => "Create Split Payment",
            "split_payments.approve" => "Approve Split Payment",
            "standing_instructions.view" => "View Standing Instructions",
            "standing_instructions.create" => "Create Standing Instruction",
            "standing_instructions.execute" => "Execute Standing Instruction",
            "standing_instructions.approve" => "Approve Standing Instruction",
            "eod.view" => "View EOD Jobs",
            "eod.run" => "Run EOD Jobs",
            "eod.configure" => "Configure EOD Jobs",
            "fraud.view" => "View Fraud Alerts",
            "fraud.review" => "Review Fraud Alert",
            "fraud.resolve" => "Resolve Fraud Alert",
            "audit.view" => "View Audit Logs",
            "maker_checker.view" => "View Maker-Checker Requests",
            "maker_checker.approve" => "Approve Maker-Checker",
            "maker_checker.reject" => "Reject Maker-Checker",
            "staff.manage" => "Manage Staff",
            "system.configure" => "Configure System",
            _ => permission
        };
    }

    private string GetPermissionCategory(string permission)
    {
        if (permission.StartsWith("customers")) return "Customers";
        if (permission.StartsWith("accounts")) return "Accounts";
        if (permission.StartsWith("transfers")) return "Transfers";
        if (permission.StartsWith("holds")) return "Holds";
        if (permission.StartsWith("split_payments")) return "Split Payments";
        if (permission.StartsWith("standing_instructions")) return "Standing Instructions";
        if (permission.StartsWith("eod")) return "EOD Jobs";
        if (permission.StartsWith("fraud")) return "Fraud Alerts";
        if (permission.StartsWith("audit")) return "Audit Logs";
        if (permission.StartsWith("maker_checker")) return "Maker-Checker";
        if (permission.StartsWith("staff")) return "Staff Management";
        if (permission.StartsWith("system")) return "System";
        return "Other";
    }

    private string ValidatePermissions(StaffRole? role, string? customPermissions)
    {
        // Role is optional - if null, no predefined permissions are assigned
        if (role == null)
            return string.Empty;

        if (role == StaffRole.Custom && string.IsNullOrWhiteSpace(customPermissions))
            throw new ArgumentException("Custom permissions are required for custom role");

        if (role != StaffRole.Custom && !string.IsNullOrWhiteSpace(customPermissions))
            throw new ArgumentException("Custom permissions only allowed for custom role");

        return customPermissions ?? string.Empty;
    }
}

public record CreateStaffDto(
    string Username,
    string Email,
    string Password,
    string FirstName,
    string LastName,
    string? Role = null,
    string? CustomPermissions = null
);

public record UpdateStaffDto(
    string? FirstName = null,
    string? LastName = null,
    string? Email = null,
    string? Role = null,
    string? CustomPermissions = null,
    string? Password = null,
    bool? IsActive = null
);

public class StaffDto
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int RoleValue { get; set; }
    public string? CustomPermissions { get; set; }
    public bool IsActive { get; set; }
    public bool IsEmailVerified { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<string> Permissions { get; set; } = new();
}