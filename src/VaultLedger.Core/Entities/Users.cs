namespace VaultLedger.Core;

public enum UserRoleType
{
    Customer = 1,
    Teller = 2,
    Compliance = 3,
    SuperAdmin = 4,
    Auditor = 5,
    Support = 6,
    Admin = 7
}

public class AppUser
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty; // Unique
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty; // BCrypt hash
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public UserRoleType Role { get; set; } = UserRoleType.Support;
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
    public int? CreatedById { get; set; }
    public AppUser? CreatedBy { get; set; }

    public string FullName => $"{FirstName} {LastName}";

    // Navigation
    public int? CustomerId { get; set; }
    public Customer? Customer { get; set; }
}

public class Role
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty; // Customer, Teller, Compliance, SuperAdmin
    public string Description { get; set; } = string.Empty;
    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
}

public class UserRole
{
    public int UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public int RoleId { get; set; }
    public Role Role { get; set; } = null!;
}