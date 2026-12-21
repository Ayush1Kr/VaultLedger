using System.Text.Json;
using System.Text.Json.Serialization;

namespace VaultLedger.Core;

[JsonConverter(typeof(MoneyJsonConverter))]
public readonly record struct Money(decimal Amount, string CurrencyCode)
{
    public static Money Zero(string currencyCode) => new(0m, currencyCode);

    public static Money operator +(Money left, Money right)
    {
        if (left.CurrencyCode != right.CurrencyCode)
            throw new InvalidOperationException($"Cannot add different currencies: {left.CurrencyCode} and {right.CurrencyCode}");
        return new Money(left.Amount + right.Amount, left.CurrencyCode);
    }

    public static Money operator -(Money left, Money right)
    {
        if (left.CurrencyCode != right.CurrencyCode)
            throw new InvalidOperationException($"Cannot subtract different currencies: {left.CurrencyCode} and {right.CurrencyCode}");
        return new Money(left.Amount - right.Amount, left.CurrencyCode);
    }

    public static Money operator *(Money money, decimal multiplier) => new(money.Amount * multiplier, money.CurrencyCode);

    public bool IsPositive => Amount > 0;
    public bool IsNegative => Amount < 0;
    public bool IsZero => Amount == 0;

    public override string ToString() => $"{Amount:N2} {CurrencyCode}";
}

internal sealed class MoneyJsonConverter : JsonConverter<Money>
{
    public override Money Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType != JsonTokenType.StartObject)
            throw new JsonException("Expected Money object");
        reader.Read(); // StartObject
        decimal amount = 0;
        string? currency = null;
        while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
        {
            if (reader.TokenType != JsonTokenType.PropertyName) continue;
            var prop = reader.GetString()!;
            reader.Read();
            if (prop == "Amount") amount = reader.GetDecimal();
            else if (prop == "CurrencyCode") currency = reader.GetString();
        }
        if (currency == null) throw new JsonException("Money missing CurrencyCode");
        return new Money(amount, currency);
    }

    public override void Write(Utf8JsonWriter writer, Money value, JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        writer.WriteNumber("Amount", value.Amount);
        writer.WriteString("CurrencyCode", value.CurrencyCode);
        writer.WriteEndObject();
    }
}


