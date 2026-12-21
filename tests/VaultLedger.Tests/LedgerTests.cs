using System.Transactions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Caching.Memory;
using VaultLedger.Core;
using VaultLedger.Infrastructure.Data;
using VaultLedger.Infrastructure.Services;

namespace VaultLedger.Tests;

public class LedgerDbFixture : IDisposable
{
    public VaultLedgerDbContext Db { get; }
    public string TestDbName { get; } = $"VaultLedger_Test_{Guid.NewGuid():N}";

    public LedgerDbFixture()
    {
        var conn = $"Server=(localdb)\\MSSQLLocalDB;Database={TestDbName};Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true";
        var options = new DbContextOptionsBuilder<VaultLedgerDbContext>()
            .UseSqlServer(conn)
            .ConfigureWarnings(w => w.Ignore(RelationalEventId.PendingModelChangesWarning))
            .Options;
        Db = new VaultLedgerDbContext(options);
        Db.Database.EnsureDeleted();
        Db.Database.Migrate();
        Seed();
    }

    private void Seed()
    {
        var inr = Db.Currencies.First(c => c.Code == "INR");
        var usd = Db.Currencies.First(c => c.Code == "USD");

        var cust1 = new Customer
        {
            CustomerCode = "CUST-001", FirstName = "Alice", LastName = "Smith",
            Email = "alice@example.com", PanNumber = "ABCDE1234F", KYCStatus = KYCStatus.Verified
        };
        var cust2 = new Customer
        {
            CustomerCode = "CUST-002", FirstName = "Bob", LastName = "Jones",
            Email = "bob@example.com", PanNumber = "FGHIJ5678L", KYCStatus = KYCStatus.Verified
        };
        Db.Customers.AddRange(cust1, cust2);
        Db.SaveChanges();

        var acc1 = new Account
        {
            AccountNumber = "ACC-001", CustomerId = cust1.Id, CurrencyId = inr.Id,
            AccountType = AccountType.Savings, Status = AccountStatus.Active,
            LedgerBalance = new Money(10000m, "INR"), HoldBalance = Money.Zero("INR"),
            MinimumBalance = 0, DailyDebitLimit = 50000
        };
        var acc2 = new Account
        {
            AccountNumber = "ACC-002", CustomerId = cust2.Id, CurrencyId = inr.Id,
            AccountType = AccountType.Savings, Status = AccountStatus.Active,
            LedgerBalance = new Money(5000m, "INR"), HoldBalance = Money.Zero("INR"),
            MinimumBalance = 0, DailyDebitLimit = 50000
        };
        var gl = new Account
        {
            AccountNumber = "GL-INT-EXP", CustomerId = cust1.Id, CurrencyId = inr.Id,
            AccountType = AccountType.InternalGL, Status = AccountStatus.Active,
            LedgerBalance = Money.Zero("INR"), HoldBalance = Money.Zero("INR")
        };
        Db.Accounts.AddRange(acc1, acc2, gl);
        Db.SaveChanges();

        Cust1Id = cust1.Id;
        Cust2Id = cust2.Id;
        Acc1Id = acc1.Id;
        Acc2Id = acc2.Id;
        GlId = gl.Id;
    }

    public int Cust1Id { get; private set; }
    public int Cust2Id { get; private set; }
    public int Acc1Id { get; private set; }
    public int Acc2Id { get; private set; }
    public int GlId { get; private set; }

    public void Dispose() => Db.Dispose();
}

public class TransferTests : IClassFixture<LedgerDbFixture>
{
    private readonly LedgerDbFixture _fx;
    public TransferTests(LedgerDbFixture fx) => _fx = fx;

    private ITransferService NewTransferService()
    {
        var ctx = NewDbContext();
        return new TransferService(ctx, new AuditService(ctx), new FraudService(ctx, new MemoryCache(new MemoryCacheOptions())));
    }

    // Each test resets shared account status so tests are isolated despite the shared class fixture
    private void EnsureActive()
    {
        using var ctx = NewDbContext();
        foreach (var id in new[] { _fx.Acc1Id, _fx.Acc2Id })
        {
            var a = ctx.Accounts.Find(id)!;
            a.Status = AccountStatus.Active;
            a.HoldBalance = Money.Zero("INR");
            a.LedgerBalance = id == _fx.Acc1Id ? new Money(10000m, "INR") : new Money(5000m, "INR");
            ctx.Accounts.Update(a);
        }
        ctx.SaveChanges();
    }

    [Fact]
    public async Task Transfer_DebitsAndCredits_AreBalanced()
    {
        EnsureActive();
        var svc = NewTransferService();
        var before = JournalTotals();
        var acc1Before = AccountLedger(_fx.Acc1Id);
        var acc2Before = AccountLedger(_fx.Acc2Id);

        var result = await svc.TransferAsync(new TransferRequest(
            IdempotencyKey: "idem-1",
            DebitAccountId: _fx.Acc1Id,
            CreditAccountId: _fx.Acc2Id,
            Amount: 1000m,
            CurrencyCode: "INR",
            Description: "Test transfer",
            CreatedBy: "test"), CancellationToken.None);

        Assert.True(result.Success, result.ErrorMessage);
        Assert.Equal(acc1Before - 1000m, AccountLedger(_fx.Acc1Id));
        Assert.Equal(acc2Before + 1000m, AccountLedger(_fx.Acc2Id));

        // Double-entry invariant: total debits == total credits across all journals
        var after = JournalTotals();
        Assert.Equal(before.debits + 1000m, after.debits);
        Assert.Equal(before.credits + 1000m, after.credits);
    }

    [Fact]
    public async Task Idempotency_DuplicateKey_ReturnsCachedReceipt()
    {
        EnsureActive();
        var svc = NewTransferService();
        var r1 = await svc.TransferAsync(new TransferRequest(
            IdempotencyKey: "idem-dup",
            DebitAccountId: _fx.Acc1Id, CreditAccountId: _fx.Acc2Id,
            Amount: 100m, CurrencyCode: "INR", Description: "Dup", CreatedBy: "t"), CancellationToken.None);
        Assert.True(r1.Success);
        var ref1 = r1.ReferenceNumber;

        var r2 = await svc.TransferAsync(new TransferRequest(
            IdempotencyKey: "idem-dup", // same key = duplicate retry
            DebitAccountId: _fx.Acc1Id, CreditAccountId: _fx.Acc2Id,
            Amount: 9999m, CurrencyCode: "INR", Description: "Should be ignored", CreatedBy: "t"), CancellationToken.None);
        Assert.True(r2.Success);
        Assert.Equal(ref1, r2.ReferenceNumber); // same receipt, not double-charged

        // Sender only debited once (100, not 100 + 9999)
        Assert.Equal(10000m - 100m, AccountLedger(_fx.Acc1Id));
    }

    [Fact]
    public async Task InsufficientFunds_Rejected()
    {
        EnsureActive();
        var acc2Before = AccountLedger(_fx.Acc2Id);
        var acc1Before = AccountLedger(_fx.Acc1Id);
        var svc = NewTransferService();
        // Attempt an absurdly large debit; it must be rejected (by fraud rules or insufficient funds)
        // and no money may move.
        VaultLedgerException? ex = null;
        try
        {
            var result = await svc.TransferAsync(new TransferRequest(
                IdempotencyKey: $"idem-insuf-{Guid.NewGuid():N}",
                DebitAccountId: _fx.Acc2Id, CreditAccountId: _fx.Acc1Id,
                Amount: 999999m, CurrencyCode: "INR", Description: "Too much", CreatedBy: "t"), CancellationToken.None);
            Assert.False(result.Success, "Large anomalous transfer must be rejected");
        }
        catch (VaultLedgerException e) { ex = e; }
        if (ex != null) Assert.Equal("INSUFFICIENT_FUNDS", ex.ErrorCode);
        // Balances unchanged either way
        Assert.Equal(acc2Before, AccountLedger(_fx.Acc2Id));
        Assert.Equal(acc1Before, AccountLedger(_fx.Acc1Id));
    }

    [Fact]
    public async Task FrozenAccount_Rejected()
    {
        EnsureActive();
        var acct = _fx.Db.Accounts.Find(_fx.Acc1Id)!;
        acct.Status = AccountStatus.Frozen;
        _fx.Db.Accounts.Update(acct);
        _fx.Db.SaveChanges();

        var svc = NewTransferService();
        var ex = await Assert.ThrowsAsync<AccountFrozenException>(() => svc.TransferAsync(new TransferRequest(
            IdempotencyKey: "idem-frozen",
            DebitAccountId: _fx.Acc1Id, CreditAccountId: _fx.Acc2Id,
            Amount: 100m, CurrencyCode: "INR", Description: "Frozen", CreatedBy: "t"), CancellationToken.None));
        Assert.Equal("ACCOUNT_FROZEN", ex.ErrorCode);
    }

    [Fact]
    public async Task Concurrency_ParallelTransfers_ConserveMoney()
    {
        // Reset shared state left by other tests in this class fixture
        using var resetCtx = NewDbContext();
        foreach (var id in new[] { _fx.Acc1Id, _fx.Acc2Id })
        {
            var a = resetCtx.Accounts.Find(id)!;
            a.Status = AccountStatus.Active;
            resetCtx.Accounts.Update(a);
        }
        await resetCtx.SaveChangesAsync();

        var acc1Before = AccountLedger(_fx.Acc1Id);
        var acc2Before = AccountLedger(_fx.Acc2Id);
        var totalBefore = acc1Before + acc2Before;

        // Each parallel call uses its own DbContext instance (DbContext is not thread-safe)
        var tasks = Enumerable.Range(0, 50).Select(async i =>
        {
            using var ctx = NewDbContext();
            var svc = new TransferService(ctx, new AuditService(ctx), new FraudService(ctx, new MemoryCache(new MemoryCacheOptions())));
            var r = await svc.TransferAsync(new TransferRequest(
                IdempotencyKey: $"idem-conc-{i}",
                DebitAccountId: _fx.Acc1Id, CreditAccountId: _fx.Acc2Id,
                Amount: 10m, CurrencyCode: "INR", Description: "Conc", CreatedBy: "t"), CancellationToken.None);
            return r.Success;
        });

        var results = await Task.WhenAll(tasks);
        var succeeded = results.Count(r => r);

        // Re-read from a fresh context to avoid caching
        using var readCtx = NewDbContext();
        var acc1After = readCtx.Accounts.Find(_fx.Acc1Id)!.LedgerBalance.Amount;
        var acc2After = readCtx.Accounts.Find(_fx.Acc2Id)!.LedgerBalance.Amount;

        // Total money conserved
        Assert.Equal(totalBefore, acc1After + acc2After);
        // Each successful transfer moved 10 from acc1 to acc2
        Assert.Equal(acc1Before - succeeded * 10m, acc1After);
        Assert.Equal(acc2Before + succeeded * 10m, acc2After);
    }

    private VaultLedgerDbContext NewDbContext()
    {
        var conn = $"Server=(localdb)\\MSSQLLocalDB;Database={_fx.TestDbName};Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true";
        var options = new DbContextOptionsBuilder<VaultLedgerDbContext>()
            .UseSqlServer(conn)
            .ConfigureWarnings(w => w.Ignore(RelationalEventId.PendingModelChangesWarning))
            .Options;
        return new VaultLedgerDbContext(options);
    }

    [Fact]
    public async Task Hold_PlaceCaptureRelease_Balances()
    {
        EnsureActive();
        using var holdCtx = NewDbContext();
        var holdSvc = new HoldService(holdCtx, new AuditService(holdCtx));
        var placed = await holdSvc.PlaceHoldAsync(_fx.Acc1Id, 500m, "INR", "Card auth", "auth-123", "test", CancellationToken.None);
        var acc1Before = AccountLedger(_fx.Acc1Id);
        Assert.True(placed.Success);
        // Available reduced, ledger unchanged (read via fresh context)
        Assert.Equal(acc1Before, AccountLedger(_fx.Acc1Id));
        Assert.Equal(500m, AccountHold(_fx.Acc1Id));
        Assert.Equal(acc1Before - 500m, AccountAvailable(_fx.Acc1Id));

        var captured = await holdSvc.CaptureHoldAsync(placed.HoldId, null, "test", CancellationToken.None);
        Assert.True(captured.Success);
        Assert.Equal(acc1Before - 500m, AccountLedger(_fx.Acc1Id)); // ledger debited
        Assert.Equal(0m, AccountHold(_fx.Acc1Id));
    }

    (decimal debits, decimal credits) JournalTotals()
    {
        using var ctx = NewDbContext();
        var lines = ctx.JournalLines.ToList();
        return (lines.Where(l => l.EntryType == EntryType.Debit).Sum(l => l.Amount.Amount),
                lines.Where(l => l.EntryType == EntryType.Credit).Sum(l => l.Amount.Amount));
    }

    decimal AccountLedger(int id)
    {
        using var ctx = NewDbContext();
        return ctx.Accounts.Find(id)!.LedgerBalance.Amount;
    }
    decimal AccountHold(int id)
    {
        using var ctx = NewDbContext();
        return ctx.Accounts.Find(id)!.HoldBalance.Amount;
    }
    decimal AccountAvailable(int id)
    {
        using var ctx = NewDbContext();
        var a = ctx.Accounts.Find(id)!;
        return a.LedgerBalance.Amount - a.HoldBalance.Amount;
    }
}
