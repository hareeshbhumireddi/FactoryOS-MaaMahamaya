# FACTORYOS — TECHNICAL ARCHITECTURE

## 1. Architecture Overview
FactoryOS is a monolithic full-stack Next.js `16.4.6` App Router application backed by SQLite via Prisma ORM `6.19.3`:
- **Presentation Layer (`src/app/**`, `src/components/**`):** Server-rendered shells + interactive Client Components (`'use client'`), Tailwind CSS `v4`, `recharts` analytics, `framer-motion` transitions.
- **Edge/Proxy Guard (`src/proxy.ts`):** Verifies `HS256` `session` cookie with `jose`, enforces unauthenticated redirect to `/login`, and applies role-based route guards for `/app/*`.
- **API Layer (`src/app/api/v1/**`):** 57 REST Route Handlers reading/writing via `db` (`src/lib/db.ts`), validating sessions via `getSession(req)`, logging state mutations to `AuditLog`, and returning JSON/binary streams (encrypted documents).
- **Domain Libraries (`src/lib/**`):**
  - `auth.ts`: `bcryptjs`, `jose` JWT signing/verification, `checkRole`, `normalizeRole`.
  - `permissions.ts`: Granular `Permission` map + salary/detail helpers + role home routes.
  - `hrms-access.ts`: `CORRECTION_APPROVER_ROLES`, `isHrOrAdminRole`, `getRequesterEmployeeScope`, `sanitizeAuditDetails` (PII/PAN/Aadhaar/IP/path redaction).
  - `employee-documents.ts`: AES-256-GCM key-versioned (`FOSV2`) vault stored off-OneDrive with legacy key rotation support.
  - `geofence.ts`: Haversine distance validation against active `SiteLocation`.
  - `rate-limit.ts`: Fixed-window in-memory rate limiter resilient to `X-Forwarded-For` / `X-Real-IP` spoofing.

## 2. Key Architectural Inconsistencies
1. **Dual RBAC Patterns:** HRMS routes use `permissions.ts` + `hrms-access.ts` (normalized modern roles + department/site scoping), while legacy ERP routes (`finance`, `orders`, `contacts`, `inventory`, `machines`, `production`, `raw-materials`) call `checkRole()` with outdated role strings (`Admin`, `Manager`, `Production`, `Accountant`).
2. **Client-Side Aggregation in Reports (`/app/reports`):** Fetches 4 entire endpoints (`/dashboard`, `/finance`, `/inventory`, `/production`) in the browser and aggregates client-side instead of a dedicated server reporting endpoint.
3. **In-Memory Rate Limiting:** `src/lib/rate-limit.ts` works on a single Node instance, but resets on process restart and does not share state across multiple workers.
4. **No External SMTP / Email Queue:** Invitations and password reset tokens generate URLs/tokens in DB/API responses rather than sending transactional emails.
