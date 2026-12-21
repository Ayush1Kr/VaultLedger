namespace VaultLedger.Core;

public enum StaffRole
{
    SuperAdmin = 1,
    Admin = 2,
    Teller = 3,
    ComplianceOfficer = 4,
    Auditor = 5,
    Support = 6,
    Custom = 7
}

public class StaffUser
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty; // Unique
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty; // BCrypt hash
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public StaffRole Role { get; set; } = StaffRole.Support;
    public string? CustomPermissions { get; set; } = null; // Comma-separated permissions for custom roles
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
    public StaffUser? CreatedBy { get; set; }

    public string FullName => $"{FirstName} {LastName}";
}

// Permission definitions for the banking system
public static class StaffPermissions
{
    public const string ViewCustomers = "customers.view";
    public const string CreateCustomer = "customers.create";
    public const string EditCustomer = "customers.edit";
    public const string DeleteCustomer = "customers.delete";
    public const string UpdateKyc = "customers.kyc_update";

    public const string ViewAccounts = "accounts.view";
    public const string CreateAccount = "accounts.create";
    public const string EditAccount = "accounts.edit";
    public const string FreezeAccount = "accounts.freeze";
    public const string DeleteAccount = "accounts.delete";

    public const string ViewTransfers = "transfers.view";
    public const string CreateTransfer = "transfers.create";
    public const string ApproveTransfer = "transfers.approve";
    public const string ViewAllTransfers = "transfers.view_all";

    public const string ViewHolds = "holds.view";
    public const string PlaceHold = "holds.place";
    public const string CaptureHold = "holds.capture";
    public const string ReleaseHold = "holds.release";

    public const string ViewSplitPayments = "split_payments.view";
    public const string CreateSplitPayment = "split_payments.create";
    public const string ApproveSplitPayment = "split_payments.approve";

    public const string ViewStandingInstructions = "standing_instructions.view";
    public const string CreateStandingInstruction = "standing_instructions.create";
    public const string ExecuteStandingInstruction = "standing_instructions.execute";
    public const string ApproveStandingInstruction = "standing_instructions.approve";

    public const string ViewEodJobs = "eod.view";
    public const string RunEodJobs = "eod.run";
    public const string ConfigureEod = "eod.configure";

    public const string ViewFraudAlerts = "fraud.view";
    public const string ReviewFraudAlert = "fraud.review";
    public const string ResolveFraudAlert = "fraud.resolve";

    public const string ViewAuditLogs = "audit.view";

    public const string ViewMakerChecker = "maker_checker.view";
    public const string ApproveMakerChecker = "maker_checker.approve";
    public const string RejectMakerChecker = "maker_checker.reject";

    public const string ManageStaff = "staff.manage";
    public const string ConfigureSystem = "system.configure";

    // All permissions list
    public static readonly string[] AllPermissions = new[]
    {
        ViewCustomers, CreateCustomer, EditCustomer, DeleteCustomer, UpdateKyc,
        ViewAccounts, CreateAccount, EditAccount, FreezeAccount, DeleteAccount,
        ViewTransfers, CreateTransfer, ApproveTransfer, ViewAllTransfers,
        ViewHolds, PlaceHold, CaptureHold, ReleaseHold,
        ViewSplitPayments, CreateSplitPayment, ApproveSplitPayment,
        ViewStandingInstructions, CreateStandingInstruction, ExecuteStandingInstruction, ApproveStandingInstruction,
        ViewEodJobs, RunEodJobs, ConfigureEod,
        ViewFraudAlerts, ReviewFraudAlert, ResolveFraudAlert,
        ViewAuditLogs,
        ViewMakerChecker, ApproveMakerChecker, RejectMakerChecker,
        ManageStaff, ConfigureSystem
    };

    // Predefined role permissions
    public static readonly Dictionary<StaffRole, string[]> RolePermissions = new()
    {
        [StaffRole.SuperAdmin] = AllPermissions,
        [StaffRole.Admin] = new[]
        {
            ViewCustomers, CreateCustomer, EditCustomer, DeleteCustomer, UpdateKyc,
            ViewAccounts, CreateAccount, EditAccount, FreezeAccount, DeleteAccount,
            ViewTransfers, CreateTransfer, ApproveTransfer, ViewAllTransfers,
            ViewHolds, PlaceHold, CaptureHold, ReleaseHold,
            ViewSplitPayments, CreateSplitPayment, ApproveSplitPayment,
            ViewStandingInstructions, CreateStandingInstruction, ExecuteStandingInstruction, ApproveStandingInstruction,
            ViewEodJobs, RunEodJobs, ConfigureEod,
            ViewFraudAlerts, ReviewFraudAlert, ResolveFraudAlert,
            ViewAuditLogs,
            ViewMakerChecker, ApproveMakerChecker, RejectMakerChecker,
            ManageStaff
        },
        [StaffRole.Teller] = new[]
        {
            ViewCustomers, CreateCustomer, EditCustomer,
            ViewAccounts, CreateAccount, EditAccount,
            ViewTransfers, CreateTransfer,
            ViewHolds, PlaceHold, CaptureHold, ReleaseHold,
            ViewSplitPayments, CreateSplitPayment,
            ViewStandingInstructions, CreateStandingInstruction,
            ViewFraudAlerts, ReviewFraudAlert,
            ViewMakerChecker
        },
        [StaffRole.ComplianceOfficer] = new[]
        {
            ViewCustomers, UpdateKyc,
            ViewAccounts, ViewTransfers, ViewHolds, ViewSplitPayments,
            ViewStandingInstructions, ViewFraudAlerts, ReviewFraudAlert, ResolveFraudAlert,
            ViewAuditLogs, ViewMakerChecker
        },
        [StaffRole.Auditor] = new[]
        {
            ViewCustomers, ViewAccounts, ViewTransfers, ViewHolds, ViewSplitPayments,
            ViewStandingInstructions, ViewFraudAlerts,
            ViewAuditLogs, ViewMakerChecker
        },
        [StaffRole.Support] = new[]
        {
            ViewCustomers, EditCustomer,
            ViewAccounts,
            ViewFraudAlerts
        }
    };
}