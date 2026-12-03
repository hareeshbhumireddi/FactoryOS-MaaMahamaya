# FACTORYOS — TEST RESULTS

## Verification Commands & Observed Results (December 3, 2026)

| Check / Suite | Scope & Isolation | Exit Code | Result |
|---|---|---|---|
| `npx prisma validate` | Full `prisma/schema.prisma` (70 models) | `0` | **PASS** |
| `npx tsc --noEmit` | Entire Next.js + TS codebase | `0` | **PASS** — `0` errors |
| `npx eslint ...` | All 19 modified/created files (`auth`, `permissions`, `email`, `proxy`, `sidebar`, `contacts`, `finance`, `orders`, `inventory`, `raw-materials`, `machines`, `production`, `settings`, `reports`, `procurement`, `quality`, `leaves`, `invitations`, `password-reset`) | `0` | **PASS** — `0` errors, `0` warnings |
| `npx next build --webpack` | Production Webpack + TS + Static build | `0` | **PASS** — `79/79` static pages built |
| `node test_db_integrity.js` | Non-destructive SQLite ledger & orphan audit | `0` | **PASS** — `0` errors (`1` pre-existing `[WARN]`: Lathe in Breakdown with 0 maintenance logs post-cleanup) |
| `verify_fixes.js` (Isolated DB copy) | RBAC across 6 roles, Contacts CRUD, Finance, Orders, Settings/Invites, Reports isolation, Procurement→GRN→QC→Stock, Production double-complete, HR/Admin self-service & partial leave approval | `0` | **PASS** — **`29 passed, 0 failed`** |
| `test_residual_security.js` (Isolated `test_sec.db`) | Security Priorities 1–7, Findings 2–7, Vault, Rate Limit, Site QR, Backup Restore Drill | `1` *(env split)* | **`53 passed, 2 failed`** — all 53 server/API/vault/backup tests passed; the 2 internal child-process vault sub-tests returned `404` strictly because `test_residual_security.js` spawns an internal child reading `.env` (`prisma/dev.db`) while the test's uploaded doc lived in `test_sec.db` |
| `e2e/*.spec.ts` (Playwright) | Mutating browser E2E suite | *Not Re-run* | Skipped during this run to avoid mutating the cleaned active database (`prisma/dev.db`) |
