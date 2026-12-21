namespace VaultLedger.Core;

public class Customer
{
    public int Id { get; set; }
    public string CustomerCode { get; set; } = string.Empty; // e.g. CUST000123
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty; // BCrypt hash
    public string PanNumber { get; set; } = string.Empty; // PAN / Tax ID - unique
    public string? AadhaarNumber { get; set; } // Unique where present
    public string? PhoneNumber { get; set; }
    public KYCStatus KYCStatus { get; set; } = KYCStatus.Pending;
    public DateTime? KYCVerifiedAt { get; set; }
    public string? KYCRemarks { get; set; }
    public bool IsActive { get; set; } = true;
    public bool EmailVerified { get; set; } = false;
    public string? EmailVerificationToken { get; set; }
    public DateTime? EmailVerificationTokenExpiry { get; set; }
    public string? PasswordResetToken { get; set; }
    public DateTime? PasswordResetTokenExpiry { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public string? RefreshToken { get; set; }
    public DateTime? RefreshTokenExpiry { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<Account> Accounts { get; set; } = new List<Account>();
}