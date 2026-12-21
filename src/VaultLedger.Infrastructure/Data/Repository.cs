using Microsoft.EntityFrameworkCore;
using VaultLedger.Core;

namespace VaultLedger.Infrastructure.Data;

public class Repository<T> : IRepository<T> where T : class
{
    private readonly VaultLedgerDbContext _db;
    private readonly DbSet<T> _set;
    public Repository(VaultLedgerDbContext db)
    {
        _db = db;
        _set = db.Set<T>();
    }
    public virtual Task<T?> GetByIdAsync(object id, CancellationToken ct = default) => _set.FindAsync(id, ct).AsTask();
    public virtual Task AddAsync(T entity, CancellationToken ct = default) { _set.Add(entity); return Task.CompletedTask; }
    public virtual void Update(T entity) => _set.Update(entity);
    public virtual void Remove(T entity) => _set.Remove(entity);
}
