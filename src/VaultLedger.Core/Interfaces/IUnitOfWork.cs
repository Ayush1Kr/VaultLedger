namespace VaultLedger.Core;

public interface IUnitOfWork : IAsyncDisposable
{
    IRepository<Customer> Customers { get; }
    IRepository<Account> Accounts { get; }
    IRepository<JournalHeader> Journals { get; }
    IRepository<Currency> Currencies { get; }
    IRepository<ChartOfAccount> ChartOfAccounts { get; }
    IRepository<IdempotencyKey> IdempotencyKeys { get; }
    IRepository<Hold> Holds { get; }
    IRepository<StandingInstruction> StandingInstructions { get; }
    IRepository<InterestAccrual> InterestAccruals { get; }
    IRepository<FeeRule> FeeRules { get; }
    IRepository<FraudRule> FraudRules { get; }
    IRepository<FraudAlert> FraudAlerts { get; }
    IRepository<AuditLog> AuditLogs { get; }
    IRepository<MakerCheckerRequest> MakerCheckerRequests { get; }
    IRepository<AppUser> Users { get; }
    IRepository<Role> Roles { get; }
    IRepository<ExternalPayment> ExternalPayments { get; }
    IRepository<ReconciliationException> ReconciliationExceptions { get; }
    IRepository<SplitPayment> SplitPayments { get; }
    IRepository<EODJobRun> EODJobRuns { get; }

    Task<int> SaveChangesAsync(CancellationToken ct = default);
}

public interface IRepository<T> where T : class
{
    Task<T?> GetByIdAsync(object id, CancellationToken ct = default);
    Task AddAsync(T entity, CancellationToken ct = default);
    void Update(T entity);
    void Remove(T entity);
}
