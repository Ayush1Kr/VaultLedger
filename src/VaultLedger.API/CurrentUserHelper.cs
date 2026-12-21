using System.Security.Claims;

namespace VaultLedger.API;

public static class CurrentUserHelper
{
    public static int? GetUserId(ClaimsPrincipal user)
    {
        var val = user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(val, out var id) ? id : null;
    }

    public static string? GetUserType(ClaimsPrincipal user)
    {
        return user.FindFirst("user_type")?.Value;
    }

    public static bool IsCustomer(ClaimsPrincipal user) => GetUserType(user) == "Customer";
    public static bool IsStaff(ClaimsPrincipal user) => GetUserType(user) == "Staff";
}
