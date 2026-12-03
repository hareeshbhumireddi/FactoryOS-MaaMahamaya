# Key Recovery and Escrow Readiness Report

**Date:** 2026-12-01  
**Findings:** Finding 8 (Off-Host Key Recovery) & Finding 10 (Single-Node Limitations)  

## 1. Current Key-Management Design & Recovery Simulation
- Active 256-bit `EMPLOYEE_VAULT_ENCRYPTION_KEY` (`keyId="k1"`) is stored in gitignored `.env` on this single workstation.
- **Synthetic Key-Recovery Simulation (`exit 0`):** Verified using an isolated synthetic 32-byte key wrapped with `scrypt` + AES-256-GCM into a simulated off-host escrow envelope, recovered, and used to decrypt a synthetic document (`keyRecoverySimulationPassed: true`, `activeEnvUntouched: true`).
- **Operational Condition:** No real off-host KMS/password-manager escrow is configured yet; loss of `.env` on this host remains a blocker for real PII.

## 2. Single-Node Deployment Limitations (Finding 10)
- **SQLite (`prisma/dev.db`):** Single-writer file database; multi-instance production requires PostgreSQL.
- **Rate Limiter (`src/lib/rate-limit.ts`):** Process-local `globalThis` `Map`; multi-instance production requires Redis.
- **Proxy Trust (`TRUST_PROXY`):** Currently `false`; must only be enabled behind a reverse proxy that strips/appends `X-Forwarded-For`.
- **Transport & Headers:** Production requires HTTPS/TLS termination, HSTS, and strict CSP at the reverse proxy/gateway.
- **Status:** **Open Operational Condition** (documented; not migrated in this task).
