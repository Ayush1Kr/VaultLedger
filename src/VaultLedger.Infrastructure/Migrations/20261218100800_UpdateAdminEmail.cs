using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace VaultLedger.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UpdateAdminEmail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 1,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 119, DateTimeKind.Utc).AddTicks(7245));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 2,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 120, DateTimeKind.Utc).AddTicks(1519));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 3,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 120, DateTimeKind.Utc).AddTicks(1525));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 4,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 120, DateTimeKind.Utc).AddTicks(1527));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 5,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 120, DateTimeKind.Utc).AddTicks(1529));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 6,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 120, DateTimeKind.Utc).AddTicks(1531));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 1,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 118, DateTimeKind.Utc).AddTicks(5022));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 2,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 118, DateTimeKind.Utc).AddTicks(7839));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 3,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 7, 59, 118, DateTimeKind.Utc).AddTicks(7842));

            migrationBuilder.UpdateData(
                table: "StaffUsers",
                keyColumn: "Id",
                keyValue: 1,
                column: "Email",
                value: "a4ayush2004@gmail.com");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 1,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 940, DateTimeKind.Utc).AddTicks(553));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 2,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 940, DateTimeKind.Utc).AddTicks(3073));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 3,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 940, DateTimeKind.Utc).AddTicks(3079));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 4,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 940, DateTimeKind.Utc).AddTicks(3081));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 5,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 940, DateTimeKind.Utc).AddTicks(3082));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 6,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 940, DateTimeKind.Utc).AddTicks(3083));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 1,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 939, DateTimeKind.Utc).AddTicks(169));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 2,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 939, DateTimeKind.Utc).AddTicks(2164));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 3,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 10, 4, 11, 939, DateTimeKind.Utc).AddTicks(2168));

            migrationBuilder.UpdateData(
                table: "StaffUsers",
                keyColumn: "Id",
                keyValue: 1,
                column: "Email",
                value: "admin@vaultledger.local");
        }
    }
}
