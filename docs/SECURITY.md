# FactoryOS AI — Enterprise Security & Privacy Controls

## 1. Authentication & Cookie Security
- Stateless JSON Web Tokens (JWT) signed with HS256 algorithm and 24-hour expiration.
- Tokens stored in `HttpOnly`, `SameSite=Lax` cookies preventing XSS token exfiltration.
- Passwords hashed using standard `bcryptjs` with 10 salt rounds.

## 2. Role-Based Access Control (RBAC) & Route Protection
- Six primary roles: Super Admin, Company Admin, HR Admin, Department Manager, Supervisor, Employee.
- Enforced on backend API endpoints and database queries, not merely client-side sidebar hiding.
- Self-approval prevention on critical workflows (leaves, purchase requests).

## 3. Sensitive Data & Payroll Privacy
- Strictly isolated salary visibility: Regular employees can ONLY query and inspect their own salary records and payslips.
- Directory queries for regular employees sanitize basic salary, HRA, gross salary, bank account numbers, and PAN.
- AI Co-Pilot blocks employees from querying company-wide payroll or financial balances.

## 4. Multi-Tenant Data Isolation
- All tables indexed and partitioned by `companyId`.
- All mutation transactions enforce company ownership verification before write.