namespace VaultLedger.Infrastructure.Services;

public interface ISmsService
{
    Task SendAsync(string to, string message);
}

public class SmsService : ISmsService
{
    public async Task SendAsync(string to, string message)
    {
        Console.WriteLine($"[SMS] To: {to} | Message: {message}");
        await Task.CompletedTask;
    }
}