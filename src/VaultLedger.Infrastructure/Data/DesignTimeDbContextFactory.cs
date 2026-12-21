using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace VaultLedger.Infrastructure.Data;

public class VaultLedgerDbContextFactory : IDesignTimeDbContextFactory<VaultLedgerDbContext>
{
    public VaultLedgerDbContext CreateDbContext(string[] args)
    {
        var connectionString = "Server=(localdb)\\mssqllocaldb;Database=VaultLedger;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true";

        var options = new DbContextOptionsBuilder<VaultLedgerDbContext>()
            .UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure())
            .Options;

        return new VaultLedgerDbContext(options);
    }
}
