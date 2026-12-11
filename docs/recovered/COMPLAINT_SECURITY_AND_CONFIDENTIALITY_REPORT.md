# Complaint Security and Confidentiality Report

- **Server-Side RBAC**: All `/api/v1/complaints/*` routes authenticate via `getSession(request)` and enforce `canAccessComplaint`, `canAssignComplaint`, `canResolveOrCloseComplaint`, and `canViewInternalNotes` in `src/lib/complaints.ts`.
- **Employee Identity Integrity**: Staff complaint registration derives `employeeId`, `employeeCode`, `employeeName`, `departmentId`, `departmentName`, and `designationName` from the authenticated user's database record—never trusting client-submitted IDs.
- **Confidentiality & Harassment Isolation**: Confidential and Harassment/Misconduct complaints are restricted to `Super Admin`, `Company Admin`, `HR Admin`, the complaint owner, or the explicitly assigned officer.
- **Conflict-of-Interest Guard**: `PATCH /api/v1/complaints/[id]` blocks assigning a staff complaint to the complainant/subject themselves.
- **IDOR Prevention**: Every `GET`, `PATCH`, `POST /attachments`, and `GET /attachments/[attachmentId]` verifies `canAccessComplaint(session, complaint)` before returning data or files.
