using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace VaultLedger.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UpdateAdminPassword : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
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
                columns: new[] { "FirstName", "LastName", "PasswordHash" },
                values: new object[] { "Ayush", "Kumar", "$2a$12$hFraBzRRCUfM7TbU2RARLexK.Ru29NgMsfgRtHIFBsCv6TWOjwN.W" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 1,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 269, DateTimeKind.Utc).AddTicks(9816));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 2,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 270, DateTimeKind.Utc).AddTicks(2288));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 3,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 270, DateTimeKind.Utc).AddTicks(2293));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 4,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 270, DateTimeKind.Utc).AddTicks(2295));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 5,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 270, DateTimeKind.Utc).AddTicks(2296));

            migrationBuilder.UpdateData(
                table: "ChartOfAccounts",
                keyColumn: "Id",
                keyValue: 6,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 270, DateTimeKind.Utc).AddTicks(2298));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 1,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 269, DateTimeKind.Utc).AddTicks(1111));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 2,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 269, DateTimeKind.Utc).AddTicks(2899));

            migrationBuilder.UpdateData(
                table: "Currencies",
                keyColumn: "Id",
                keyValue: 3,
                column: "CreatedAt",
                value: new DateTime(2026, 12, 18, 9, 56, 47, 269, DateTimeKind.Utc).AddTicks(2901));

            migrationBuilder.UpdateData(
                table: "StaffUsers",
                keyColumn: "Id",
                keyValue: 1,
                columns: new[] { "FirstName", "LastName", "PasswordHash" },
                values: new object[] { "System", "Administrator", "$2a$11$8K1p/a0dhrxI7.8VxYQ2eOJqZQ8J9K7L3M2N1O0P9Q8R7S6T5U4V3W2" });
        }
    }
}
