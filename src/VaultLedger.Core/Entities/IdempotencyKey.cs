namespace VaultLedger.Core;

public class IdempotencyKey
{
    public int Id { get; set; }
    public string Key { get; set; } = string.Empty; // Unique
    public string ReceiptReference { get; set; } = string.Empty; // Cached receipt / journal ref
    public string ResponsePayload { get; set; } = string.Empty; // Cached response
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}


