# FACTORYOS — DATABASE & BACKUP REPORT

## 1. Active Database Integrity & Preservation
- **Active DB:** SQLite (`prisma/dev.db`) — **untouched during improvement implementation & isolated verification (`verify_fixes.js` ran strictly against a temporary isolated copy `test_isolated.db` which was removed afterward).**
- **Pre-Cleanup Rollback Backup:** `backups/pre-cleanup-2026-12-01.db` (`1,363,968` bytes) preserved intact.
- **Database Integrity Check (`node test_db_integrity.js`):** Exit code `0` (`0` negative inventory, `0` orphaned employees across `6` employee records; `1` expected `[WARN]` for `Heavy Duty Horizontal Lathe` marked `Breakdown` with `0` active maintenance logs post-cleanup).
- **Schema Validation (`npx prisma validate`):** Valid across all 70 Prisma models; no schema modifications were required.

## 2. Transactions & Data Integrity Improvements Implemented
- **Unified Invitations (`settings/route.ts`):** `Employee`, `User`, `Invitation`, and `AuditLog` created atomically inside `db.$transaction`.
- **Procurement GRN (`procurement/route.ts`):** PO awarding (`selectQuotation`) and Goods Receipt + Quarantined `MaterialBatch` creation (`createGRN`) wrapped inside `db.$transaction` with `409` duplicate PO receipt guard.
- **Quality Release (`quality/route.ts`):** QC inspection, `MaterialBatch` quarantine release (`Quarantined -> Approved`), `RawMaterial.currentStock` increment, warehouse `InventoryItem` upsert, `StockMovement` log, and NCR `OperationalAlert` creation wrapped atomically in `db.$transaction`.
- **Production Double-Completion (`production/route.ts`):** Atomic `updateMany` claim on `status` prevents concurrent or duplicate `Completed` / `Cancelled` transitions (`409`).

## 3. SQLite Suitability & PostgreSQL Recommendation
- **Single-Plant Controlled Pilot:** SQLite (`prisma/dev.db`) with atomic Prisma `$transaction` blocks and encrypted off-OneDrive backups is suitable for single-node pilot deployment (`<= 50` concurrent users on one Next.js process).
- **Full Production Scale:** Migrate `datasource db` in `prisma/schema.prisma` from `sqlite` to `postgresql` (hosted PostgreSQL / Neon / RDS) before multi-worker clustering or concurrent shift-change clock-in spikes across large worker counts, and pair with Redis-backed rate limiting (`src/lib/rate-limit.ts`).
- **Backup & Restore:** Continue running scheduled off-OneDrive encrypted DB + Vault backups and periodic isolated restore drills before deploying schema migrations.
