namespace VaultLedger.Core;

public class OtpToken
{
    public int Id { get; set; }
    public string EmailOrPhone { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty; // 6-digit numeric
    public string Purpose { get; set; } = string.Empty; // LOGIN, REGISTER, PASSWORD_RESET
    public DateTime ExpiresAt { get; set; }
    public bool IsUsed { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}