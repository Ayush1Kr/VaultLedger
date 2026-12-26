using System.IdentityModel.Tokens.Jwt;
using System.Security.Cryptography;
using System.Text;
using BCrypt.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Services;

public class OtpService : IOtpService
{
    private readonly VaultLedgerDbContext _db;
    private readonly IEmailService _emailService;
    private readonly ISmsService _smsService;

    public OtpService(VaultLedgerDbContext db, IEmailService emailService, ISmsService smsService)
    {
        _db = db;
        _emailService = emailService;
        _smsService = smsService;
    }

    public async Task<OtpResult> RequestOtpAsync(string emailOrPhone, string purpose, CancellationToken ct = default)
    {
        var input = emailOrPhone.Trim().ToLowerInvariant();

        var staff = await _db.StaffUsers.FirstOrDefaultAsync(s =>
            s.Email.ToLower() == input || s.Username.ToLower() == input, ct);
        var customer = await _db.Customers.FirstOrDefaultAsync(c =>
            c.Email.ToLower() == input, ct);

        if (staff == null && customer == null)
            return new OtpResult(false, "User not found");

        var code = new Random().Next(100000, 999999).ToString("D6");
        var otp = new OtpToken
        {
            EmailOrPhone = input,
            Code = code,
            ExpiresAt = DateTime.UtcNow.AddMinutes(10),
            Purpose = purpose
        };
        _db.OtpTokens.Add(otp);
        await _db.SaveChangesAsync(ct);

        try
        {
            if (input.Contains("@"))
            {
                var fullName = staff?.FullName ?? $"{customer?.FirstName} {customer?.LastName}" ?? "User";
                await _emailService.SendEmailVerificationAsync(input, fullName, code);
            }
            else
            {
                await _smsService.SendAsync(input, $"Your VaultLedger verification code is: {code}. Valid for 10 minutes.");
            }
        }
        catch
        {
            // If sending fails, we still return success to avoid revealing info
        }

        return new OtpResult(true, null, MaskContact(input));
    }

    private string MaskContact(string input)
    {
        if (input.Contains("@"))
        {
            var parts = input.Split('@');
            var local = parts[0];
            var domain = parts[1];
            if (local.Length <= 2) return input;
            return $"{local[0]}{new string('*', local.Length - 2)}{local[^1]}@{domain}";
        }
        else
        {
            if (input.Length <= 4) return input;
            return $"{input.Substring(0, 3)}****{input.Substring(input.Length - 4)}";
        }
    }
}