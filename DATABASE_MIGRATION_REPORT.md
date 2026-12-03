# DATABASE MIGRATION REPORT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Database Engine:** SQLite (`prisma/dev.db`) via Prisma `6.19.3`  
**Date:** 2026-12-01  

---

## 1. Pre-Migration Safety & Verified Backup

Before applying any schema changes to [`prisma/schema.prisma`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/prisma/schema.prisma):
- Active database verified at `prisma/dev.db`.
- Created pre-migration backup copy: `prisma/backups/hrms_enhancement_2026-12-01T07-15-56-612Z.db` (**1,060,864 bytes**, verified nonzero size).
- Confirmed non-destructive schema path via `npx prisma migrate diff --from-url "file:./prisma/dev.db"` (strictly `CREATE TABLE` and additive `INSERT INTO new_... SELECT ...` table rebuilds; zero `DROP` data loss, zero `migrate reset`).

---

## 2. Schema Extensions (`prisma/schema.prisma`)

### 2.1 New Models
1. **`SiteLocation`**: Multi-site plant coordinates (`latitude`, `longitude`), `geofenceRadiusMeters`, `maxGpsAccuracyMeters`, `outsideGeofencePolicy` (`FLAG_FOR_REVIEW` / `STRICT_REJECT`), `status`, soft-delete (`deletedAt`), linked to `Company`, `Employee`, and `Attendance`.
2. **`EmployeeDocument`**: Secure metadata for employee documents (`category`, `title`, `fileName`, `mimeType`, `fileSize`, `storageKey`, `version`, `isLatest`, `parentDocumentId`, `isConfidential`, `verificationStatus`, `verificationNotes`, `verifiedById`, `verifiedAt`, `uploadedById`, `deletedAt`).
3. **`AttendanceAuditLog`**: Immutable correction & verification log (`companyId`, `attendanceId`, `action`, `modifiedById`, `modifiedByName`, `modifiedByRole`, `originalValues`, `newValues`, `reason`, `approvalDetails`, `verificationStatus`, `createdAt`).

### 2.2 Additive Columns on Existing Models
- **`Employee`**: `photoStorageKey`, `photoUrl`, `siteLocationId`, `qrVerificationToken` (unique indexed).
- **`Attendance`**: `siteLocationId`, `verificationStatus`, `verificationReason`, `checkInLat`, `checkInLng`, `checkInAccuracyMeters`, `checkInDistanceMeters`, `checkOutLat`, `checkOutLng`, `checkOutAccuracyMeters`, `clientTimestamp`, `anomalousFlag`, `attendanceSource`.
- **`AttendanceCorrection`**: `attendanceId`, `requestedStatus`, `supportingEvidence`, `reviewedByRole`.

---

## 3. Execution, Data Initialization & Data Preservation

1. Stopped Next.js server process cleanly to prevent Windows `query_engine-windows.dll.node` `EPERM` lock.
2. Executed `npx prisma validate` -> **Exit code 0**.
3. Applied schema changes cleanly via `npx prisma db push` -> **Exit code 0**, and regenerated client (`npx prisma generate`, Prisma `v6.19.3`) -> **Exit code 0**.
4. Initialized default active plant site `SITE-MAIN` (*Maa Mahamaya Main Manufacturing Plant*, `22.7196, 75.8577`, radius `250m`, max GPS accuracy `150m`, policy `FLAG_FOR_REVIEW`).
5. Linked all existing employees to `SITE-MAIN` and backfilled unique cryptographic `qrVerificationToken` values without touching joining dates, attendance history, or payroll ledger rows.

### Post-Migration Integrity Verification
- Observed directly via `node test_db_integrity.js` (**Exit code 0**):
  - **5** raw material records: 0 negative balances
  - **1** production order: valid actual/scrap quantities
  - **12** payslips: 100% `Net = Gross - Deductions` mathematical consistency
  - **19** employee records (18 baseline + 1 isolated workflow test record from `test_workflows.js` Workflow 5; synthetic `test_hrms_security.js` employees deleted cleanly in `finally`): 0 orphaned records
  - **5** machine units: valid maintenance mapping
  - Baseline **87** attendance rows and **12** attendance corrections preserved intact.
