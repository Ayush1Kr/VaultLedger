# VaultLedger

Core Banking & Double-Entry Ledger System built with ASP.NET Core 10, React + Vite, and SQL Server.

## Architecture

| Component | Technology |
|-----------|-----------|
| API | ASP.NET Core Web API (net10.0) |
| Web | Blazor Server |
| Frontend | React 19 + TypeScript + Vite |
| Database | SQL Server (LocalDB dev, RDS prod) |
| Auth | JWT Bearer |
| Tests | xUnit (7 tests) |

## Project Structure

```
/src
  VaultLedger.API/       # ASP.NET Core API (port 5082)
  VaultLedger.Web/       # Blazor Server app
  VaultLedger.Core/      # Domain entities, enums, interfaces
  VaultLedger.Infrastructure/  # EF Core DbContext, repositories, migrations
  VaultLedger.Services/  # Business logic services
/tests
  VaultLedger.Tests/     # xUnit ledger tests
/vaultledger-ui/         # React + Vite frontend (port 3000)
```

## Security Configuration

### Secrets Management

**Never commit real secrets to GitHub.** All sensitive values must be provided via environment variables:

| Environment Variable | Description | Required |
|---------------------|-------------|----------|
| `VaultLedger__Jwt__Key` | JWT signing key (min 32 chars) | **Yes** |
| `VaultLedger__ConnectionStrings__VaultLedger` | SQL Server connection string | **Yes** |
| `VaultLedger__Smtp__User` | SMTP username | No |
| `VaultLedger__Smtp__Password` | SMTP password | No |
| `VaultLedger__App__BaseUrl` | Application base URL | No |

### Local Development

```bash
# Set JWT key (required)
setx VaultLedger__Jwt__Key "your-32-char-min-secret-key-here"

# Run the API
cd src/VaultLedger.API
dotnet run

# Run the frontend (separate terminal)
cd vaultledger-ui
npm run dev
```

### AWS Deployment

Recommended architecture:
- **API**: ECS Fargate or Elastic Beanstalk
- **Frontend**: S3 + CloudFront (static hosting) or ECS
- **Database**: RDS SQL Server
- **Secrets**: AWS Secrets Manager or Parameter Store
- **Load Balancer**: Application Load Balancer

#### Environment Variables for AWS (ECS task definition):

```
VaultLedger__ConnectionStrings__VaultLedger=Server=<rds-endpoint>;Database=VaultLedger;User Id=<user>;Password=<password>;TrustServerCertificate=True
VaultLedger__Jwt__Key=<generate-32-char-secret>
VaultLedger__App__BaseUrl=https://<your-domain>.com
VaultLedger__Smtp__User=<smtp-user>
VaultLedger__Smtp__Password=<smtp-password>
```

#### Frontend environment (Vite):

Create `vaultledger-ui/.env` from `.env.example`:
```
VITE_API_BASE_URL=https://api.<your-domain>.com
```

## Build & Test

```bash
# Build the .NET solution
dotnet build VaultLedger.slnx

# Run tests
dotnet test

# Build the frontend
cd vaultledger-ui
npm run build
```

## Database Migrations

```bash
cd src/VaultLedger.API
dotnet ef database update --project ../VaultLedger.Infrastructure/VaultLedger.Infrastructure.csproj
```

## License

Internal use.
