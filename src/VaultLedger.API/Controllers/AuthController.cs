using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VaultLedger.Infrastructure.Services;

namespace VaultLedger.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _auth;

    public AuthController(IAuthService auth)
    {
        _auth = auth;
    }

    [HttpPost("customer/login")]
    public async Task<IActionResult> LoginCustomer([FromBody] LoginCustomerDto dto, CancellationToken ct = default)
    {
        var result = await _auth.LoginCustomerAsync(dto.Email, dto.Password, ct);
        if (!result.Success)
            return Unauthorized(new { error = result.Error });

        return Ok(new
        {
            accessToken = result.AccessToken,
            refreshToken = result.RefreshToken,
            user = new
            {
                id = result.UserId,
                type = result.UserType,
                fullName = result.FullName,
                role = result.Role?.ToString()
            }
        });
    }

    [HttpPost("staff/login")]
    public async Task<IActionResult> LoginStaff([FromBody] LoginStaffDto dto, CancellationToken ct = default)
    {
        var result = await _auth.LoginStaffAsync(dto.Username, dto.Password, ct);
        if (!result.Success)
            return Unauthorized(new { error = result.Error });

        return Ok(new
        {
            accessToken = result.AccessToken,
            refreshToken = result.RefreshToken,
            user = new
            {
                id = result.UserId,
                type = result.UserType,
                fullName = result.FullName,
                role = result.Role?.ToString()
            }
        });
    }

    [HttpPost("customer/register")]
    public async Task<IActionResult> RegisterCustomer([FromBody] Infrastructure.Services.RegisterCustomerDto dto, CancellationToken ct = default)
    {
        var result = await _auth.RegisterCustomerAsync(dto, ct);
        if (!result.Success)
            return BadRequest(new { error = result.Error });

        return Ok(new
        {
            message = "Registration successful. Please check your email to verify your account.",
            userId = result.UserId
        });
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> RefreshToken([FromBody] RefreshTokenDto dto, CancellationToken ct = default)
    {
        var result = await _auth.RefreshTokenAsync(dto.RefreshToken, ct);
        if (!result.Success)
            return Unauthorized(new { error = result.Error });

        return Ok(new
        {
            accessToken = result.AccessToken,
            refreshToken = result.RefreshToken,
            user = new
            {
                id = result.UserId,
                type = result.UserType,
                fullName = result.FullName,
                role = result.Role?.ToString()
            }
        });
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout([FromBody] RefreshTokenDto dto, CancellationToken ct = default)
    {
        await _auth.RevokeRefreshTokenAsync(dto.RefreshToken, ct);
        return Ok(new { message = "Logged out successfully" });
    }

    [HttpGet("verify-email")]
    public async Task<IActionResult> VerifyEmail([FromQuery] string token, CancellationToken ct = default)
    {
        var success = await _auth.VerifyEmailAsync(token, ct);
        if (!success)
            return BadRequest(new { error = "Invalid or expired verification token" });

        return Ok(new { message = "Email verified successfully. You can now log in." });
    }

    [HttpPost("password/reset-request")]
    public async Task<IActionResult> RequestPasswordReset([FromBody] PasswordResetRequestDto dto, CancellationToken ct = default)
    {
        var success = await _auth.RequestPasswordResetAsync(dto.Email, ct);
        // Always return success to prevent email enumeration
        return Ok(new { message = "If the email exists, a password reset link has been sent." });
    }

    [HttpPost("password/reset")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto, CancellationToken ct = default)
    {
        var success = await _auth.ResetPasswordAsync(dto.Token, dto.NewPassword, ct);
        if (!success)
            return BadRequest(new { error = "Invalid or expired reset token" });

        return Ok(new { message = "Password reset successfully. You can now log in with your new password." });
    }

    [HttpPost("password/change")]
    [Authorize]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto, CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var isStaff = User.FindFirst("user_type")?.Value == "Staff";

        var success = await _auth.ChangePasswordAsync(userId, dto.CurrentPassword, dto.NewPassword, isStaff, ct);
        if (!success)
            return BadRequest(new { error = "Current password is incorrect" });

        return Ok(new { message = "Password changed successfully" });
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetCurrentUser(CancellationToken ct = default)
    {
        var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
        var isStaff = User.FindFirst("user_type")?.Value == "Staff";
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        if (isStaff)
        {
            var staff = await _auth.GetStaffByIdAsync(userId, ct);
            if (staff == null)
                return NotFound(new { error = "User not found" });

            return Ok(new
            {
                id = staff.Id,
                username = staff.Username,
                email = staff.Email,
                fullName = staff.FullName,
                role = staff.Role.ToString(),
                type = "Staff"
            });
        }
        else
        {
            var customer = await _auth.GetCustomerByIdAsync(userId, ct);
            if (customer == null)
                return NotFound(new { error = "User not found" });

            return Ok(new
            {
                id = customer.Id,
                customerCode = customer.CustomerCode,
                email = customer.Email,
                fullName = $"{customer.FirstName} {customer.LastName}",
                kycStatus = customer.KYCStatus.ToString(),
                type = "Customer"
            });
        }
    }
}

public record LoginCustomerDto(string Email, string Password);
public record LoginStaffDto(string Username, string Password);
public record RefreshTokenDto(string RefreshToken);
public record PasswordResetRequestDto(string Email);
public record ResetPasswordDto(string Token, string NewPassword);
public record ChangePasswordDto(string CurrentPassword, string NewPassword);