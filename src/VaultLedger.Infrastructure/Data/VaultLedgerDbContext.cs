using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VaultLedger.Core;
using VaultLedger.Core;

namespace VaultLedger.Infrastructure.Data;

public class VaultLedgerDbContext : DbContext
{
    public VaultLedgerDbContext(DbContextOptions<VaultLedgerDbContext> options) : base(options) { }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        base.OnConfiguring(optionsBuilder);
        optionsBuilder.ConfigureWarnings(w => w.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));
    }

    public DbSet<Currency> Currencies => Set<Currency>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<ChartOfAccount> ChartOfAccounts => Set<ChartOfAccount>();
    public DbSet<JournalHeader> JournalHeaders => Set<JournalHeader>();
    public DbSet<JournalLine> JournalLines => Set<JournalLine>();
    public DbSet<IdempotencyKey> IdempotencyKeys => Set<IdempotencyKey>();
    public DbSet<Hold> Holds => Set<Hold>();
    public DbSet<StandingInstruction> StandingInstructions => Set<StandingInstruction>();
    public DbSet<InterestAccrual> InterestAccruals => Set<InterestAccrual>();
    public DbSet<FeeRule> FeeRules => Set<FeeRule>();
    public DbSet<FraudRule> FraudRules => Set<FraudRule>();
    public DbSet<FraudAlert> FraudAlerts => Set<FraudAlert>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<MakerCheckerRequest> MakerCheckerRequests => Set<MakerCheckerRequest>();
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<StaffUser> StaffUsers => Set<StaffUser>();
    public DbSet<ExternalPayment> ExternalPayments => Set<ExternalPayment>();
    public DbSet<ReconciliationException> ReconciliationExceptions => Set<ReconciliationException>();
    public DbSet<SplitPayment> SplitPayments => Set<SplitPayment>();
    public DbSet<SplitPaymentLeg> SplitPaymentLegs => Set<SplitPaymentLeg>();
    public DbSet<EODJobRun> EODJobRuns => Set<EODJobRun>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();
    public DbSet<OtpToken> OtpTokens => Set<OtpToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Money is mapped via backing decimal/string columns ([NotMapped] computed Money properties).
        modelBuilder.Entity<JournalLine>(e =>
        {
            e.Property(x => x.AmountAmount).HasColumnName("Amount").HasColumnType("decimal(18,4)").IsRequired();
            e.Property(x => x.AmountCurrency).HasColumnName("AmountCurrency").HasMaxLength(3).IsRequired();
            e.ToTable(t => t.HasCheckConstraint("CK_JournalLine_Amount_Positive", "[Amount] > 0"));
        });

        modelBuilder.Entity<Hold>(e =>
        {
            e.Property(x => x.AmountAmount).HasColumnName("Amount").HasColumnType("decimal(18,4)").IsRequired();
            e.Property(x => x.AmountCurrency).HasColumnName("AmountCurrency").HasMaxLength(3).IsRequired();
            e.ToTable(t => t.HasCheckConstraint("CK_Hold_Amount_Positive", "[Amount] > 0"));
        });

        modelBuilder.Entity<InterestAccrual>(e =>
        {
            e.Property(x => x.PrincipalAmount).HasColumnType("decimal(18,4)");
            e.Property(x => x.PrincipalCurrency).HasMaxLength(3);
            e.Property(x => x.AccruedInterestAmount).HasColumnType("decimal(18,4)");
            e.Property(x => x.AccruedInterestCurrency).HasMaxLength(3);
        });

        modelBuilder.Entity<ExternalPayment>(e =>
        {
            e.Property(x => x.AmountAmount).HasColumnName("Amount").HasColumnType("decimal(18,4)");
            e.Property(x => x.AmountCurrency).HasColumnName("AmountCurrency").HasMaxLength(3);
        });

        modelBuilder.Entity<SplitPayment>(e =>
        {
            e.Property(x => x.TotalAmountAmount).HasColumnName("TotalAmount").HasColumnType("decimal(18,4)");
            e.Property(x => x.TotalAmountCurrency).HasColumnName("TotalAmountCurrency").HasMaxLength(3);
            e.Property(x => x.PlatformCommissionAmount).HasColumnName("PlatformCommission").HasColumnType("decimal(18,4)");
            e.Property(x => x.PlatformCommissionCurrency).HasColumnName("PlatformCommissionCurrency").HasMaxLength(3);
        });

        modelBuilder.Entity<SplitPaymentLeg>(e =>
        {
            e.Property(x => x.AmountAmount).HasColumnName("Amount").HasColumnType("decimal(18,4)");
            e.Property(x => x.AmountCurrency).HasColumnName("AmountCurrency").HasMaxLength(3);
        });

        // Account
        modelBuilder.Entity<Account>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.AccountNumber).IsUnique();
            e.HasIndex(x => x.CustomerId);
            e.HasIndex(x => x.Status);
            e.Property(x => x.LedgerBalanceAmount).HasColumnType("decimal(18,4)");
            e.Property(x => x.HoldBalanceAmount).HasColumnType("decimal(18,4)");
            e.Property(x => x.DailyDebitLimit).HasColumnType("decimal(18,4)");
            e.Property(x => x.MinimumBalance).HasColumnType("decimal(18,4)");
            e.Property(x => x.OverdraftLimit).HasColumnType("decimal(18,4)");

            // CHECK constraints - SQL Server integrity
            e.ToTable(t => t.HasCheckConstraint("CK_Account_LedgerBalance_NonNegative", "[LedgerBalanceAmount] >= 0"));
            e.ToTable(t => t.HasCheckConstraint("CK_Account_HoldBalance_NonNegative", "[HoldBalanceAmount] >= 0"));
            e.ToTable(t => t.HasCheckConstraint("CK_Account_Hold_Not_Exceed_Ledger", "[HoldBalanceAmount] <= [LedgerBalanceAmount]"));

            e.HasOne(x => x.Customer).WithMany(c => c.Accounts).HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Currency).WithMany().HasForeignKey(x => x.CurrencyId).OnDelete(DeleteBehavior.Restrict);
        });

        // Customer
        modelBuilder.Entity<Customer>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.CustomerCode).IsUnique();
            e.HasIndex(x => x.PanNumber).IsUnique();
            e.HasIndex(x => x.AadhaarNumber).IsUnique().HasFilter("[AadhaarNumber] IS NOT NULL");
            e.HasIndex(x => x.KYCStatus);
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.Email).HasMaxLength(200).IsRequired();
            e.Property(x => x.PanNumber).HasMaxLength(20).IsRequired();
            e.Property(x => x.AadhaarNumber).HasMaxLength(20);
            e.Property(x => x.PasswordHash).HasMaxLength(200).IsRequired();
            e.Property(x => x.EmailVerificationToken).HasMaxLength(500);
            e.Property(x => x.PasswordResetToken).HasMaxLength(500);
            e.Property(x => x.RefreshToken).HasMaxLength(500);
        });

        // JournalHeader
        modelBuilder.Entity<JournalHeader>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.ReferenceNumber).IsUnique();
            e.HasIndex(x => x.IdempotencyKey).IsUnique().HasFilter("[IdempotencyKey] IS NOT NULL");
            e.HasIndex(x => x.TransactionDate);
            e.HasIndex(x => x.Status);
            e.Property(x => x.ReversedFromJournalId).HasMaxLength(50);
        });

        // JournalLine
        modelBuilder.Entity<JournalLine>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.JournalHeaderId);
            e.HasIndex(x => x.AccountId);
            e.HasIndex(x => x.CurrencyId);
            e.ToTable(t => t.HasCheckConstraint("CK_JournalLine_Amount_Positive", "[Amount] > 0"));

            e.HasOne(x => x.JournalHeader).WithMany(j => j.Lines).HasForeignKey(x => x.JournalHeaderId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Account).WithMany(a => a.JournalLines).HasForeignKey(x => x.AccountId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Currency).WithMany().HasForeignKey(x => x.CurrencyId).OnDelete(DeleteBehavior.Restrict);
        });

        // IdempotencyKey
        modelBuilder.Entity<IdempotencyKey>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Key).IsUnique();
        });

        // Hold
        modelBuilder.Entity<Hold>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.AccountId);
            e.HasIndex(x => x.Status);
            e.ToTable(t => t.HasCheckConstraint("CK_Hold_Amount_Positive", "[Amount] > 0"));
            e.HasOne(x => x.Account).WithMany(a => a.Holds).HasForeignKey(x => x.AccountId).OnDelete(DeleteBehavior.Restrict);
        });

        // ChartOfAccount
        modelBuilder.Entity<ChartOfAccount>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.AccountCode).IsUnique();
            e.HasIndex(x => x.IsControlAccount);
        });

        // Currency
        modelBuilder.Entity<Currency>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Code).IsUnique();
        });

        // StandingInstruction
        modelBuilder.Entity<StandingInstruction>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.ReferenceNumber).IsUnique();
            e.HasIndex(x => x.NextExecutionAt);
            e.ComplexProperty(si => si.Amount, mb =>
            {
                mb.Property(x => x.Amount).HasColumnType("decimal(18,4)");
                mb.Property(x => x.CurrencyCode).HasMaxLength(3);
            });
        });

        // FeeRule
        modelBuilder.Entity<FeeRule>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.RuleCode).IsUnique();
            e.Property(x => x.Amount).HasColumnType("decimal(18,4)");
        });

        // FraudRule
        modelBuilder.Entity<FraudRule>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.RuleCode).IsUnique();
        });

        // FraudAlert
        modelBuilder.Entity<FraudAlert>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.CustomerId);
            e.HasIndex(x => x.Status);
        });

        // AuditLog
        modelBuilder.Entity<AuditLog>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.EntityType);
            e.HasIndex(x => x.EntityId);
            e.HasIndex(x => x.ChangedAt);
            e.HasIndex(x => x.PreviousHash);
        });

        // MakerCheckerRequest
        modelBuilder.Entity<MakerCheckerRequest>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.ReferenceNumber).IsUnique();
            e.HasIndex(x => x.Status);
        });

        // AppUser
        modelBuilder.Entity<AppUser>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Username).IsUnique();
            e.HasIndex(x => x.Email).IsUnique();
        });

        // Role
        modelBuilder.Entity<Role>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Name).IsUnique();
        });

        // UserRole
        modelBuilder.Entity<UserRole>(e =>
        {
            e.HasKey(x => new { x.UserId, x.RoleId });
        });

        // StaffUser
        modelBuilder.Entity<StaffUser>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Username).IsUnique();
            e.HasIndex(x => x.Email).IsUnique();
            e.HasIndex(x => x.Role);
            e.HasIndex(x => x.IsActive);
        });

        // ExternalPayment
        modelBuilder.Entity<ExternalPayment>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.ReferenceNumber).IsUnique();
            e.HasIndex(x => x.Status);
            e.HasIndex(x => x.ExternalReferenceId).HasFilter("[ExternalReferenceId] IS NOT NULL");
            e.HasOne(x => x.DebitAccount).WithMany().HasForeignKey(x => x.DebitAccountId).OnDelete(DeleteBehavior.Restrict);
        });

        // ReconciliationException
        modelBuilder.Entity<ReconciliationException>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Status);
            e.Property(x => x.ExternalAmount).HasColumnType("decimal(18,4)");
            e.Property(x => x.InternalAmount).HasColumnType("decimal(18,4)");
        });

        // SplitPayment
        modelBuilder.Entity<SplitPayment>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.ReferenceNumber).IsUnique();
        });

        // SplitPaymentLeg
        modelBuilder.Entity<SplitPaymentLeg>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.SplitPaymentId);
            e.HasIndex(x => x.VendorAccountId);
            e.HasOne(x => x.SplitPayment).WithMany(s => s.Legs).HasForeignKey(x => x.SplitPaymentId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.VendorAccount).WithMany().HasForeignKey(x => x.VendorAccountId).OnDelete(DeleteBehavior.Restrict);
        });

        // EODJobRun
        modelBuilder.Entity<EODJobRun>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.JobType);
            e.HasIndex(x => x.RunDate);
        });

        modelBuilder.Entity<SystemSetting>(e =>
        {
            e.HasKey(x => x.Key);
            e.Property(x => x.Key).HasMaxLength(100);
            e.Property(x => x.Value).HasMaxLength(4000);
            e.Property(x => x.UpdatedBy).HasMaxLength(100);
        });

        SeedData(modelBuilder);
    }

    private static void SeedData(ModelBuilder mb)
    {
        mb.Entity<Currency>().HasData(
            new Currency { Id = 1, Code = "INR", Name = "Indian Rupee", DecimalPlaces = 2, IsActive = true },
            new Currency { Id = 2, Code = "USD", Name = "US Dollar", DecimalPlaces = 2, IsActive = true },
            new Currency { Id = 3, Code = "EUR", Name = "Euro", DecimalPlaces = 2, IsActive = true }
        );

        mb.Entity<ChartOfAccount>().HasData(
            new ChartOfAccount { Id = 1, AccountCode = "GL-1001", AccountName = "Cash Vault GL", ParentAccountCode = null, IsControlAccount = true, IsActive = true, CurrencyCode = "INR" },
            new ChartOfAccount { Id = 2, AccountCode = "GL-2001", AccountName = "Fee Income GL", ParentAccountCode = null, IsControlAccount = true, IsActive = true, CurrencyCode = "INR" },
            new ChartOfAccount { Id = 3, AccountCode = "GL-3001", AccountName = "Interest Expense GL", ParentAccountCode = null, IsControlAccount = true, IsActive = true, CurrencyCode = "INR" },
            new ChartOfAccount { Id = 4, AccountCode = "GL-4001", AccountName = "Suspense GL", ParentAccountCode = null, IsControlAccount = true, IsActive = true, CurrencyCode = "INR" },
            new ChartOfAccount { Id = 5, AccountCode = "GL-5001", AccountName = "FX Clearing GL", ParentAccountCode = null, IsControlAccount = true, IsActive = true, CurrencyCode = "INR" },
            new ChartOfAccount { Id = 6, AccountCode = "GL-6001", AccountName = "Platform Commission GL", ParentAccountCode = null, IsControlAccount = true, IsActive = true, CurrencyCode = "INR" }
        );

        mb.Entity<Role>().HasData(
            new Role { Id = 1, Name = "Customer", Description = "View own accounts, initiate transfers, download statements" },
            new Role { Id = 2, Name = "Teller", Description = "Approve KYC, release holds, resolve reconciliation exceptions" },
            new Role { Id = 3, Name = "Compliance", Description = "Read-only access to all ledgers, fraud alerts, audit logs" },
            new Role { Id = 4, Name = "SuperAdmin", Description = "Configure interest rates, fee rules, and GL accounts" }
        );

        // Default admin user - CHANGE PASSWORD IN PRODUCTION
        // Seed password hash is for development only. Rotate via migration or initialization script on first deploy.
        mb.Entity<StaffUser>().HasData(
            new StaffUser
            {
                Id = 1,
                Username = "admin",
                Email = "a4ayush2004@gmail.com",
                PasswordHash = "$2a$12$hFraBzRRCUfM7TbU2RARLexK.Ru29NgMsfgRtHIFBsCv6TWOjwN.W", // BCrypt of "Ayush@Kumar@135"
                FirstName = "Ayush",
                LastName = "Kumar",
                Role = StaffRole.SuperAdmin,
                IsActive = true,
                EmailVerified = true,
                CreatedAt = new DateTime(2024, 1, 1, 0, 0, 0, DateTimeKind.Utc),
                UpdatedAt = new DateTime(2024, 1, 1, 0, 0, 0, DateTimeKind.Utc)
            }
        );
    }

    public override int SaveChanges()
    {
        ApplyBalanceConcurrency();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        ApplyBalanceConcurrency();
        return base.SaveChangesAsync(ct);
    }

    private void ApplyBalanceConcurrency()
    {
        foreach (var entry in ChangeTracker.Entries<Account>())
        {
            if (entry.State == EntityState.Modified)
            {
                var available = entry.Entity.LedgerBalance.Amount - entry.Entity.HoldBalance.Amount;
                if (available < 0)
                    throw new InvalidOperationException("Available balance cannot go negative");
            }
        }
    }
}

