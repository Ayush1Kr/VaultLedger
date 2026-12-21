using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace VaultLedger.Infrastructure.Services;

public interface IEmailService
{
    Task SendEmailVerificationAsync(string email, string fullName, string token);
    Task SendPasswordResetAsync(string email, string fullName, string token);
    Task SendWelcomeAsync(string email, string fullName);
    Task SendTransactionAlertAsync(string email, string fullName, string type, decimal amount, string currency);
}

public class EmailService : IEmailService
{
    private readonly IConfiguration _config;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IConfiguration config, ILogger<EmailService> logger)
    {
        _config = config;
        _logger = logger;
    }

    public async Task SendEmailVerificationAsync(string email, string fullName, string token)
    {
        var verificationUrl = $"{_config["App:BaseUrl"]}/verify-email?token={token}";
        var subject = "Verify your VaultLedger account";
        var body = $@"
            <h2>Welcome to VaultLedger, {fullName}!</h2>
            <p>Please verify your email address by clicking the link below:</p>
            <p><a href='{verificationUrl}'>Verify Email</a></p>
            <p>This link expires in 24 hours.</p>
            <p>If you didn't create this account, please ignore this email.</p>
        ";

        await SendEmailAsync(email, subject, body);
    }

    public async Task SendPasswordResetAsync(string email, string fullName, string token)
    {
        var resetUrl = $"{_config["App:BaseUrl"]}/reset-password?token={token}";
        var subject = "Reset your VaultLedger password";
        var body = $@"
            <h2>Password Reset Request</h2>
            <p>Hello {fullName},</p>
            <p>You requested to reset your password. Click the link below:</p>
            <p><a href='{resetUrl}'>Reset Password</a></p>
            <p>This link expires in 1 hour.</p>
            <p>If you didn't request this, please ignore this email.</p>
        ";

        await SendEmailAsync(email, subject, body);
    }

    public async Task SendWelcomeAsync(string email, string fullName)
    {
        var subject = "Welcome to VaultLedger!";
        var body = $@"
            <h2>Welcome to VaultLedger, {fullName}!</h2>
            <p>Your account has been verified and is now active.</p>
            <p>You can now log in and start using VaultLedger's banking services.</p>
        ";

        await SendEmailAsync(email, subject, body);
    }

    public async Task SendTransactionAlertAsync(string email, string fullName, string type, decimal amount, string currency)
    {
        var subject = $"Transaction Alert: {type}";
        var body = $@"
            <h2>Transaction Alert</h2>
            <p>Hello {fullName},</p>
            <p>A {type.ToLower()} of {amount:N2} {currency} has been processed on your account.</p>
            <p>If you didn't authorize this transaction, please contact support immediately.</p>
        ";

        await SendEmailAsync(email, subject, body);
    }

    private async Task SendEmailAsync(string to, string subject, string body)
    {
        // In development, log to console
        _logger.LogInformation("EMAIL TO: {To}, SUBJECT: {Subject}", to, subject);
        _logger.LogDebug("EMAIL BODY: {Body}", body);

        // TODO: Implement actual SMTP sending in production
        // var smtpConfig = _config.GetSection("Smtp");
        // using var client = new SmtpClient(smtpConfig["Host"], int.Parse(smtpConfig["Port"]));
        // client.Credentials = new NetworkCredential(smtpConfig["User"], smtpConfig["Password"]);
        // client.EnableSsl = true;
        // var mail = new MailMessage(smtpConfig["From"], to, subject, body) { IsBodyHtml = true };
        // await client.SendMailAsync(mail);

        await Task.CompletedTask;
    }
}