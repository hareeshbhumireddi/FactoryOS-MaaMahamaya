# Security and Audit Report

- **Encryption**: Bank account numbers encrypted with AES-256-GCM; plaintext account numbers are never returned by APIs or stored in logs.
- **Separation of Duties**: `canApproveBankDetails`, `canApproveMonthlyShifts`, and `canApproveLeavePolicies` prevent `Company Admin` from approving their own submissions.
- **Server-Side RBAC**: Every `/api/v1/hrms/*` route validates `getSession(request)` and role permissions.
