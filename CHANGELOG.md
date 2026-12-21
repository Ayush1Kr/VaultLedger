# VaultLedger Change Log

All notable changes to this project will be documented in this file.

## Format

This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project follows [Semantic Versioning](https://semver.org/specify.html).

### Unreleased

### Added
- DELETE /api/customers/{customerId} endpoint (customer deletion)
- customerApi.delete() method in frontend API client

### Changed
- UI: Customers.tsx - Eye button now shows customer details, Trash2 button now deletes customer
- UI: StaffManagement.tsx - Migrated from raw fetch() to api client with auth token support
- UI: StaffManagement.tsx - Fixed table structure using shared Table/TableCell components
- UI: Admin.tsx - Interest Rate and Fee Rule forms now call real API endpoints
- UI: Admin.tsx - Chart of Accounts uses shared Table component
- UI: MakerChecker.tsx - Replaced mock data with real makerCheckerApi calls
- UI: MakerChecker.tsx - Standardized buttons using shared Button component
- UI: AuditLog.tsx - Removed mock data fallback, uses real auditApi calls
- UI: AuditLog.tsx - Standardized buttons using shared Button component
- UI: FraudAlerts.tsx - Migrated from raw <table> to shared Table component
- UI: Transfers.tsx - Reset button now uses shared Button component
- UI: Transfers.tsx - Idempotency key refresh button now uses shared Button component
- UI: StandingInstructions.tsx - All buttons now use shared Button component
- API: CustomersController.cs - Added DELETE customer endpoint with staff authorization

### Fixed
- UI: Customers.tsx - Eye and Trash2 buttons had empty onClick handlers
- UI: StaffManagement.tsx - Raw fetch() bypassed auth interceptor and token refresh
- UI: StaffManagement.tsx - Duplicate isCustomerRole check (always same condition)
- UI: StaffManagement.tsx - Broken table structure (TableRow outside TableBody)
- UI: Admin.tsx - Interest Rate and Fee Rule Save buttons had no API connection
- UI: MakerChecker.tsx - Used hardcoded mock data instead of API
- UI: AuditLog.tsx - Fell back to mock data when API returned empty
- UI: FraudAlerts.tsx - Used raw <table> instead of shared Table component
- UI: Multiple pages - Raw <button> elements inconsistent with shared Button component

## [0.1.0] - 2026-12-21

### Added
- Change tracking system (CHANGELOG.md created)
- Initial change report generation
- Project structure documentation

### Changed
- UI pages: FraudAlerts.tsx, StaffManagement.tsx, Admin.tsx, Accounts.tsx, Transfers.tsx
- API: StaffController.cs updated
- Build artifacts refreshed

### Fixed
- (None yet)

### Security
- (None yet)
