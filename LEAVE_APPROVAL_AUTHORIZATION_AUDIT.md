# Leave & Approval Workflow Authorization Audit Report (SEC-02)

**Date:** 2026-12-01  
**Project:** Maa Mahamaya FactoryOS  
**Endpoints Audited & Remediated:**
- `src/app/api/v1/leaves/route.ts` (`GET`, `POST action='apply'`, `POST action='review'`)
- `src/app/api/v1/approvals/route.ts` (`GET`, `POST`)
- `src/app/api/v1/intelligence/approvals/route.ts` (`GET`, `POST action='create'`, `POST action='decide'`)
- Shared Authorization Helpers: `src/lib/hrms-access.ts`

---

## 1. Original Defects Remediated

1. **`POST /api/v1/leaves` (`action: 'review'`):** Previously only verified `['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager'].includes(session.role)` without verifying department ownership, soft-delete state, `Pending` status transition, self-approval, or writing leave review audit logs. A Production `Department Manager` could approve/reject a Quality/Stores employee leave request.
2. **`POST /api/v1/leaves` (`action: 'apply'`) & `GET ?approvalView=true`:** Previously did not explicitly reject forged `body.employeeId` or invalid durations/date ranges, and fell through cleanly when an `Employee` passed `approvalView=true`.
3. **`POST /api/v1/approvals`:** Previously permitted any authenticated role (`Employee`, `Supervisor`) to decide requests, exempted `Super Admin` and `Owner` from self-approval prohibition, lacked `status === 'Pending'` guards, omitted `LeaveRequest` department scoping and `LeaveBalance` adjustments, and returned company-wide approvals to non-admin roles on `GET`.
4. **`POST /api/v1/intelligence/approvals` (`action: 'decide'`):** Previously fetched by `where: { id }` without `companyId` tenant scoping on the query, exempted `Super Admin` from self-approval, lacked `Pending` state transition checks, and did not scope `Department Manager` decisions or linked `LeaveRequest`/`LeaveBalance` updates.

---

## 2. Final Role & Scope Matrix

| Endpoint / Action | Employee | Supervisor | Department Manager | HR Admin / Company Admin / Super Admin / Owner / Admin |
| :--- | :--- | :--- | :--- | :--- |
| **`GET /api/v1/leaves` (self / target)** | Own records only (`403` for peers) | Scoped to own dept + site (`403` outside) | Scoped to own department (`403` outside) | Full company tenant |
| **`GET /api/v1/leaves?approvalView=true`** | **Forbidden (`403`)** | Read-only scoped to dept + site | Scoped to own department | Full company tenant |
| **`POST /api/v1/leaves` (`apply`)** | Own `session.employeeId` only; forged `employeeId` -> **`403`** | Own `session.employeeId` only; forged `employeeId` -> **`403`** | Own `session.employeeId` only | Own `session.employeeId` only |
| **`POST /api/v1/leaves` (`review`)** | **Forbidden (`403`)** | **Forbidden (`403`)** | **Own department ONLY** (server DB scope; ignores body hints; **`403`** cross-dept & self-approval; **`409`** non-`Pending`) | Company-wide except **own leave (`403` self-approval ban)**; **`409`** non-`Pending` |
| **`GET /api/v1/approvals` & `/intelligence/approvals`** | Own requests (`requestedById`) only | Own requests (`requestedById`) only | Own requests + same-department employee requests | Full company tenant |
| **`POST /api/v1/approvals` & `/intelligence/approvals` (`decide`)** | **Forbidden (`403`)** | **Forbidden (`403`)** | **Own department ONLY**, independent requester (`requestedById !== session.userId` -> **`403`**), **`409`** non-`Pending` | Company-wide, **unconditional self-approval ban (`403` for ALL roles incl. Super Admin/Owner)**, **`409`** non-`Pending` |

---

## 3. Concurrency, Integrity & Audit Controls Enforced

- **Atomic Claim Guard (`updateMany` where `status: 'Pending'`):** Prevents duplicate/concurrent approvals from adjusting `LeaveBalance` twice (`409 Conflict` if already transitioned).
- **Authoritative Server Scope (`getRequesterEmployeeScope`):** Department and site scopes are loaded exclusively from the database for `session.employeeId`; caller-supplied `departmentId`, `siteLocationId`, or `companyId` in request bodies are ignored.
- **Transactional Sync & Audit Logging:** Leave decisions synchronize `LeaveRequest`, `LeaveBalance` (`pending`, `used`, `remaining`), linked `ApprovalRequest`, and immutable `AuditLog` (`LEAVE_APPROVED` / `LEAVE_REJECTED` / `${decision} Request`) atomically inside `db.$transaction`.
- **Verification Proof:** All 15 `SEC-02` authorization, cross-department, self-approval, role-rejection, forged-payload, and `409 Conflict` checks passed in `test_residual_security.js` (`46 passed, 0 failed`), and existing `test_workflows.js` (`43 passed, 0 failed`) and `test_intelligence.js` (100% pass) continued passing.
