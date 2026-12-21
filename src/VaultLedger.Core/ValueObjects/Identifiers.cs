namespace VaultLedger.Core;

public sealed record Email
{
    public string Value { get; set; } = string.Empty;

    public Email(string value)
    {
        Value = value ?? throw new ArgumentNullException(nameof(value));
        if (!Value.Contains('@')) throw new ArgumentException("Invalid email", nameof(value));
    }
}

public sealed record TaxId
{
    public string Value { get; set; } = string.Empty;

    public TaxId(string value)
    {
        Value = value ?? throw new ArgumentNullException(nameof(value));
        if (string.IsNullOrWhiteSpace(Value)) throw new ArgumentException("Tax ID required", nameof(value));
    }
}
