# SECURITY AUDIT & THREAT MODELING REPORT
**Target:** FactoryOS AI — Maa Mahamaya Platform  
**Audit Scope:** Authentication, Authorization, RBAC, IDOR, Injection, Cryptography, Token Lifecycle  
**Status:** PASSED (All Critical Threat Vectors Mitigated)  

---

## 1. Threat Vectors Evaluated & Mitigations

### 1. Insecure Direct Object References (IDOR)
* **Threat:** Malicious employee tampering with URLs or request bodies (e.g. `GET /api/v1/payroll?employeeId=OTHER_ID`) to view peer salary details or download other employee payslips.
* **Mitigation:** Server-side session verification strictly overrides requested IDs for `Employee` roles. If an employee requests records, the query is cryptographically bound to `session.employeeId` derived from the signed HTTPOnly JWT cookie. Attempts to query other employee records return 403 Forbidden.
* **Verification:** **Workflow 17 verified passing in automated test suite.**

### 2. Session Hijacking & Cookie Tampering
* **Threat:** Client-side XSS stealing session credentials.
* **Mitigation:**
  - JWT tokens are issued exclusively via `HttpOnly`, `SameSite=Lax`, and `Path=/` cookie headers.
  - Client JavaScript cannot read the session cookie (`document.cookie` returns empty for authentication keys).
  - Cryptographic validation via `jose` library with secret verification.

### 3. Password Security & Storage
* **Threat:** Database breach compromising plaintext passwords.
* **Mitigation:** Passwords are never stored in plaintext. Passwords pass through `bcryptjs` using 10 cryptographic salt rounds. Single-use invitation tokens allow secure onboarding without shared default passwords.

### 4. Privilege Escalation & Route Bypasses
* **Threat:** Regular employee calling admin endpoints (e.g. `/api/v1/payroll/calculate`, `/api/v1/approvals`).
* **Mitigation:**
  - Route handlers enforce `hasPermission(session.role, requiredPermission)` server-side.
  - Next.js middleware guards `/app/*` routes and redirects unauthorized roles to their respective portal workspaces.

### 5. Multi-Tenant Data Leakage
* **Threat:** Tenant cross-talk where users from one organization access data belonging to another tenant.
* **Mitigation:** Every query executed by Prisma ORM scopes `companyId: session.companyId` to guarantee tenant partition.

### 6. SQL Injection & Parameter Tampering
* **Mitigation:** Prisma ORM utilizes parameterized SQL queries across all PostgreSQL / SQLite statements, preventing SQL injection attacks.

---

## 2. Token Security Verification

| Token Type | Storage | Expiration | One-Time Use | State |
| :--- | :---: | :---: | :---: | :---: |
| **Session JWT** | HTTPOnly Cookie | 7 Days | Stateful Revocation | Active & Secure |
| **Invitation Token** | Database Model | 48 Hours | YES (`status: Accepted` after activation) | Active & Secure |
| **Password Reset** | Database Model | 1 Hour | YES (`used: true` on password change) | Active & Secure |
