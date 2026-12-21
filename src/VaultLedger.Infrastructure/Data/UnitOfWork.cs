using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;

namespace VaultLedger.Infrastructure.Data;

public class UnitOfWork : IUnitOfWork
{
    private readonly VaultLedgerDbContext _db;
    public UnitOfWork(VaultLedgerDbContext db) => _db = db;

    public IRepository<Customer> Customers => new Repository<Customer>(_db);
    public IRepository<Account> Accounts => new Repository<Account>(_db);
    public IRepository<JournalHeader> Journals => new Repository<JournalHeader>(_db);
    public IRepository<Currency> Currencies => new Repository<Currency>(_db);
    public IRepository<ChartOfAccount> ChartOfAccounts => new Repository<ChartOfAccount>(_db);
    public IRepository<IdempotencyKey> IdempotencyKeys => new Repository<IdempotencyKey>(_db);
    public IRepository<Hold> Holds => new Repository<Hold>(_db);
    public IRepository<StandingInstruction> StandingInstructions => new Repository<StandingInstruction>(_db);
    public IRepository<InterestAccrual> InterestAccruals => new Repository<InterestAccrual>(_db);
    public IRepository<FeeRule> FeeRules => new Repository<FeeRule>(_db);
    public IRepository<FraudRule> FraudRules => new Repository<FraudRule>(_db);
    public IRepository<FraudAlert> FraudAlerts => new Repository<FraudAlert>(_db);
    public IRepository<AuditLog> AuditLogs => new Repository<AuditLog>(_db);
    public IRepository<MakerCheckerRequest> MakerCheckerRequests => new Repository<MakerCheckerRequest>(_db);
    public IRepository<AppUser> Users => new Repository<AppUser>(_db);
    public IRepository<Role> Roles => new Repository<Role>(_db);
    public IRepository<ExternalPayment> ExternalPayments => new Repository<ExternalPayment>(_db);
    public IRepository<ReconciliationException> ReconciliationExceptions => new Repository<ReconciliationException>(_db);
    public IRepository<SplitPayment> SplitPayments => new Repository<SplitPayment>(_db);
    public IRepository<EODJobRun> EODJobRuns => new Repository<EODJobRun>(_db);

    public async Task<int> SaveChangesAsync(CancellationToken ct = default) => await _db.SaveChangesAsync(ct);
    public async ValueTask DisposeAsync() => await _db.DisposeAsync();
}
