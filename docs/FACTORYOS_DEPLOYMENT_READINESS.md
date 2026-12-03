# FACTORYOS — DEPLOYMENT READINESS

## Verdict: READY FOR CONTROLLED SINGLE-PLANT PILOT

FactoryOS has been verified as ready for a **controlled company pilot** on a single Node.js host with SQLite, provided deployment checklist items below are followed.

## Required Environment Variables Checklist
| Variable | Status | Purpose |
|---|---|---|
| `DATABASE_URL` | Configured | Prisma database connection string |
| `JWT_SECRET` | Configured | Required in `NODE_ENV=production` for `HS256` session signing |
| `EMPLOYEE_VAULT_ENCRYPTION_KEY` | Configured | AES-256-GCM key (`FOSV2`) for Employee & Candidate documents |
| `EMPLOYEE_VAULT_KEY_ID` | Configured | Key version identifier (`k1`, `k2`, etc.) |
| `EMPLOYEE_VAULT_STORAGE_ROOT` | Optional / Off-OneDrive Default | Explicit path outside cloud-synced folders |
| `RESEND_API_KEY` or `EMAIL_WEBHOOK_URL` | **Optional (Unset)** | Enables automated activation, password reset, and invite emails |
| `EMAIL_FROM` / `SMTP_FROM` | Optional | Sender email address (defaults to `noreply@mangaltmt.in`) |
| `GEMINI_API_KEY` | **Optional (Unset)** | Enables AI OCR purchase invoice extraction (`/api/v1/documents/extract`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | **Optional (Unset)** | Enables Google OAuth login button |

## Pre-Go-Live Operational Actions
1. Rotate `JWT_SECRET` and escrow `EMPLOYEE_VAULT_ENCRYPTION_KEY` securely off-host before pilot onboarding.
2. Disable or replace the 6 demo accounts (`*.demo`) with real employee accounts via `/app/hrms` or `/app/settings` linked invitations before opening external network access.
3. Configure off-host automated encrypted backups of `prisma/dev.db` and `EMPLOYEE_VAULT_STORAGE_ROOT`.
4. Review [FACTORYOS_REMAINING_ISSUES.md](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/docs/FACTORYOS_REMAINING_ISSUES.md) for non-blocking post-pilot scaling items (PostgreSQL & Redis).
