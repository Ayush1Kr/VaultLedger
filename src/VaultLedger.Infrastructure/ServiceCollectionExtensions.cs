using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;
using VaultLedger.Infrastructure.Services;

namespace VaultLedger.Infrastructure;

public static class InfrastructureServiceCollectionExtensions
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var conn = configuration.GetConnectionString("VaultLedger")
                   ?? "Server=(localdb)\\mssqllocaldb;Database=VaultLedger;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true";

        services.AddDbContext<VaultLedgerDbContext>(options =>
            options.UseSqlServer(conn));

        services.AddScoped(typeof(IRepository<>), typeof(Repository<>));
        services.AddScoped<IUnitOfWork, UnitOfWork>();

        // Domain services
        services.AddScoped<ITransferService, TransferService>();
        services.AddScoped<IFraudService, FraudService>();
        services.AddScoped<IHoldService, HoldService>();
        services.AddScoped<IStandingInstructionService, StandingInstructionService>();
        services.AddScoped<IInterestAccrualService, InterestAccrualService>();
        services.AddScoped<IFeeService, FeeService>();
        services.AddScoped<IEODService, EODService>();
        services.AddScoped<IAuditService, AuditService>();
        services.AddScoped<IMakerCheckerService, MakerCheckerService>();
        services.AddScoped<ISplitPaymentService, SplitPaymentService>();

        // Caching (Redis stand-in for velocity counters)
        services.AddMemoryCache();

        return services;
    }
}

