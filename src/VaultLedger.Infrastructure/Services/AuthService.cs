using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using BCrypt.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public interface IAuthService
{
    Task<AuthResult> LoginCustomerAsync(string email, string password, CancellationToken ct = default);
    Task<AuthResult> LoginStaffAsync(string username, string password, CancellationToken ct = default);
    Task<AuthResult> RegisterCustomerAsync(RegisterCustomerDto dto, CancellationToken ct = default);
    Task<AuthResult> RefreshTokenAsync(string refreshToken, CancellationToken ct = default);
    Task<bool> RevokeRefreshTokenAsync(string refreshToken, CancellationToken ct = default);
    Task<bool> VerifyEmailAsync(string token, CancellationToken ct = default);
    Task<bool> RequestPasswordResetAsync(string email, CancellationToken ct = default);
    Task<bool> ResetPasswordAsync(string token, string newPassword, CancellationToken ct = default);
    Task<bool> ChangePasswordAsync(int userId, string currentPassword, string newPassword, bool isStaff, CancellationToken ct = default);
    Task<Customer?> GetCustomerByIdAsync(int id, CancellationToken ct = default);
    Task<StaffUser?> GetStaffByIdAsync(int id, CancellationToken ct = default);
}

public record AuthResult(
    bool Success,
    string? AccessToken = null,
    string? RefreshToken = null,
    int? UserId = null,
    string? UserType = null, // "Customer" or "Staff"
    string? Error = null,
    string? FullName = null,
    UserRoleType? Role = null
);

public record RegisterCustomerDto(
    string FirstName,
    string LastName,
    string Email,
    string Password,
    string PanNumber,
    string? AadhaarNumber = null,
    string? PhoneNumber = null
);

public class AuthService : IAuthService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IConfiguration _config;
    private readonly IEmailService _emailService;

    public AuthService(VaultLedgerDbContext db, IConfiguration config, IEmailService emailService)
    {
        _db = db;
        _config = config;
        _emailService = emailService;
    }

    public async Task<AuthResult> LoginCustomerAsync(string email, string password, CancellationToken ct = default)
    {
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.Email == email, ct);
        if (customer == null)
            return new AuthResult(false, null, null, null, null, "Invalid email or password");

        if (!BCrypt.Net.BCrypt.Verify(password, customer.PasswordHash))
            return new AuthResult(false, null, null, null, null, "Invalid email or password");

        if (!customer.IsActive)
            return new AuthResult(false, null, null, null, null, "Account is deactivated. Contact support.");

        if (!customer.EmailVerified)
            return new AuthResult(false, null, null, null, null, "Please verify your email before logging in.");

        // Generate tokens
        var accessToken = GenerateAccessToken(customer.Id, "Customer", UserRoleType.Customer);
        var refreshToken = GenerateRefreshToken();

        // Store refresh token
        customer.RefreshToken = HashToken(refreshToken);
        customer.RefreshTokenExpiry = DateTime.UtcNow.AddDays(7);
        customer.LastLoginAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new AuthResult(
            true,
            accessToken,
            refreshToken,
            customer.Id,
            "Customer",
            null,
            $"{customer.FirstName} {customer.LastName}",
            UserRoleType.Customer
        );
    }

    public async Task<AuthResult> LoginStaffAsync(string username, string password, CancellationToken ct = default)
    {
        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s => s.Username == username || s.Email == username, ct);
        if (staff == null)
            return new AuthResult(false, null, null, null, null, "Invalid username or password");

        if (!BCrypt.Net.BCrypt.Verify(password, staff.PasswordHash))
            return new AuthResult(false, null, null, null, null, "Invalid username or password");

        if (!staff.IsActive)
            return new AuthResult(false, null, null, null, null, "Account is deactivated. Contact administrator.");

        // Map StaffRole to UserRoleType for JWT
        var userRole = MapStaffRoleToUserRoleType(staff.Role);

        // Generate tokens
        var accessToken = GenerateAccessToken(staff.Id, "Staff", userRole);
        var refreshToken = GenerateRefreshToken();

        // Store refresh token
        staff.RefreshToken = HashToken(refreshToken);
        staff.RefreshTokenExpiry = DateTime.UtcNow.AddDays(7);
        staff.LastLoginAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new AuthResult(
            true,
            accessToken,
            refreshToken,
            staff.Id,
            "Staff",
            null,
            staff.FullName,
            userRole
        );
    }

    public async Task<AuthResult> RegisterCustomerAsync(RegisterCustomerDto dto, CancellationToken ct = default)
    {
        // Check if email exists
        if (await _db.Customers.AnyAsync(c => c.Email == dto.Email, ct))
            return new AuthResult(false, null, null, null, null, "Email already registered");

        // Check PAN uniqueness
        if (await _db.Customers.AnyAsync(c => c.PanNumber == dto.PanNumber, ct))
            return new AuthResult(false, null, null, null, null, "PAN/Tax ID already registered");

        // Check Aadhaar uniqueness
        if (!string.IsNullOrWhiteSpace(dto.AadhaarNumber))
        {
            if (await _db.Customers.AnyAsync(c => c.AadhaarNumber == dto.AadhaarNumber, ct))
                return new AuthResult(false, null, null, null, null, "Aadhaar number already registered");
        }

        // Hash password
        var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password, BCrypt.Net.BCrypt.GenerateSalt(12));

        // Generate email verification token
        var verificationToken = GenerateSecureToken();
        var verificationTokenExpiry = DateTime.UtcNow.AddHours(24);

        // Create customer
        var customer = new Customer
        {
            CustomerCode = $"CUST-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}".ToUpper(),
            FirstName = dto.FirstName,
            LastName = dto.LastName,
            Email = dto.Email,
            PasswordHash = passwordHash,
            PanNumber = dto.PanNumber,
            AadhaarNumber = dto.AadhaarNumber,
            PhoneNumber = dto.PhoneNumber,
            KYCStatus = KYCStatus.Pending,
            EmailVerificationToken = verificationToken,
            EmailVerificationTokenExpiry = verificationTokenExpiry,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.Customers.Add(customer);
        await _db.SaveChangesAsync(ct);

        // Send verification email
        await _emailService.SendEmailVerificationAsync(customer.Email, $"{customer.FirstName} {customer.LastName}", verificationToken);

        return new AuthResult(
            true,
            null,
            null,
            customer.Id,
            "Customer",
            null,
            $"{customer.FirstName} {customer.LastName}",
            UserRoleType.Customer
        );
    }

    public async Task<AuthResult> RefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        var hashedToken = HashToken(refreshToken);

        // Check customer
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.RefreshToken == hashedToken, ct);
        if (customer != null)
        {
            if (customer.RefreshTokenExpiry < DateTime.UtcNow)
                return new AuthResult(false, null, null, null, null, "Refresh token expired");

            var newAccessToken = GenerateAccessToken(customer.Id, "Customer", UserRoleType.Customer);
            var newRefreshToken = GenerateRefreshToken();

            customer.RefreshToken = HashToken(newRefreshToken);
            customer.RefreshTokenExpiry = DateTime.UtcNow.AddDays(7);
            await _db.SaveChangesAsync(ct);

            return new AuthResult(
                true,
                newAccessToken,
                newRefreshToken,
                customer.Id,
                "Customer",
                null,
                $"{customer.FirstName} {customer.LastName}",
                UserRoleType.Customer
            );
        }

        // Check staff
        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s => s.RefreshToken == hashedToken, ct);
        if (staff != null)
        {
            if (staff.RefreshTokenExpiry < DateTime.UtcNow)
                return new AuthResult(false, null, null, null, null, "Refresh token expired");

            var userRole = MapStaffRoleToUserRoleType(staff.Role);
            var newAccessToken = GenerateAccessToken(staff.Id, "Staff", userRole);
            var newRefreshToken = GenerateRefreshToken();

            staff.RefreshToken = HashToken(newRefreshToken);
            staff.RefreshTokenExpiry = DateTime.UtcNow.AddDays(7);
            await _db.SaveChangesAsync(ct);

            return new AuthResult(
                true,
                newAccessToken,
                newRefreshToken,
                staff.Id,
                "Staff",
                null,
                staff.FullName,
                userRole
            );
        }

        return new AuthResult(false, null, null, null, null, "Invalid refresh token");
    }

    public async Task<bool> RevokeRefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        var hashedToken = HashToken(refreshToken);

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.RefreshToken == hashedToken, ct);
        if (customer != null)
        {
            customer.RefreshToken = null;
            customer.RefreshTokenExpiry = null;
            await _db.SaveChangesAsync(ct);
            return true;
        }

        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s => s.RefreshToken == hashedToken, ct);
        if (staff != null)
        {
            staff.RefreshToken = null;
            staff.RefreshTokenExpiry = null;
            await _db.SaveChangesAsync(ct);
            return true;
        }

        return false;
    }

    public async Task<bool> VerifyEmailAsync(string token, CancellationToken ct = default)
    {
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.EmailVerificationToken == token, ct);
        if (customer == null)
            return false;

        if (customer.EmailVerificationTokenExpiry < DateTime.UtcNow)
            return false;

        customer.EmailVerified = true;
        customer.EmailVerificationToken = null;
        customer.EmailVerificationTokenExpiry = null;
        customer.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        await _emailService.SendWelcomeAsync(customer.Email, $"{customer.FirstName} {customer.LastName}");
        return true;
    }

    public async Task<bool> RequestPasswordResetAsync(string email, CancellationToken ct = default)
    {
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.Email == email, ct);
        if (customer == null)
            return true; // Don't reveal if email exists

        var resetToken = GenerateSecureToken();
        customer.PasswordResetToken = resetToken;
        customer.PasswordResetTokenExpiry = DateTime.UtcNow.AddHours(1);
        customer.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        await _emailService.SendPasswordResetAsync(customer.Email, $"{customer.FirstName} {customer.LastName}", resetToken);
        return true;
    }

    public async Task<bool> ResetPasswordAsync(string token, string newPassword, CancellationToken ct = default)
    {
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.PasswordResetToken == token, ct);
        if (customer == null)
            return false;

        if (customer.PasswordResetTokenExpiry < DateTime.UtcNow)
            return false;

        customer.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword, BCrypt.Net.BCrypt.GenerateSalt(12));
        customer.PasswordResetToken = null;
        customer.PasswordResetTokenExpiry = null;
        customer.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return true;
    }

    public async Task<bool> ChangePasswordAsync(int userId, string currentPassword, string newPassword, bool isStaff, CancellationToken ct = default)
    {
        if (isStaff)
        {
            var staff = await _db.StaffUsers.FindAsync(new object[] { userId }, ct);
            if (staff == null) return false;
            if (!BCrypt.Net.BCrypt.Verify(currentPassword, staff.PasswordHash)) return false;

            staff.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword, BCrypt.Net.BCrypt.GenerateSalt(12));
            staff.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
            return true;
        }
        else
        {
            var customer = await _db.Customers.FindAsync(new object[] { userId }, ct);
            if (customer == null) return false;
            if (!BCrypt.Net.BCrypt.Verify(currentPassword, customer.PasswordHash)) return false;

            customer.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword, BCrypt.Net.BCrypt.GenerateSalt(12));
            customer.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
            return true;
        }
    }

    public async Task<Customer?> GetCustomerByIdAsync(int id, CancellationToken ct = default)
    {
        return await _db.Customers.FindAsync(new object[] { id }, ct);
    }

    public async Task<StaffUser?> GetStaffByIdAsync(int id, CancellationToken ct = default)
    {
        return await _db.StaffUsers.FindAsync(new object[] { id }, ct);
    }

    private UserRoleType MapStaffRoleToUserRoleType(StaffRole role)
    {
        return role switch
        {
            StaffRole.SuperAdmin => UserRoleType.SuperAdmin,
            StaffRole.Admin => UserRoleType.SuperAdmin,
            StaffRole.Teller => UserRoleType.Teller,
            StaffRole.ComplianceOfficer => UserRoleType.Compliance,
            StaffRole.Auditor => UserRoleType.Auditor,
            StaffRole.Support => UserRoleType.Support,
            _ => UserRoleType.Support
        };
    }

    private string GenerateAccessToken(int userId, string userType, UserRoleType role)
    {
        var jwtSettings = _config.GetSection("Jwt");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings["Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new("user_type", userType),
            new(ClaimTypes.Role, role.ToString())
        };

        var token = new JwtSecurityToken(
            issuer: jwtSettings["Issuer"],
            audience: jwtSettings["Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(int.Parse(jwtSettings["AccessTokenExpiryMinutes"]!)),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private string GenerateRefreshToken()
    {
        return Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
    }

    private string HashToken(string token)
    {
        using var sha256 = SHA256.Create();
        return Convert.ToBase64String(sha256.ComputeHash(Encoding.UTF8.GetBytes(token)));
    }

    private string GenerateSecureToken()
    {
        return Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    }
}