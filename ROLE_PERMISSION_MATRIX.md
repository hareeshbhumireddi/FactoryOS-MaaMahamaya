# ROLE PERMISSION MATRIX

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Scope:** Employee Lifecycle, Digital ID, Document Vault, Site Geofencing, & Attendance Correction Permissions  
**Date:** 2026-12-01  

---

## 1. HRMS Lifecycle, ID & Document Vault Matrix

| Capability / API Endpoint | Super Admin / Company Admin | HR Admin | Department Manager | Supervisor | Employee (Self) | Peer Employee / Unauth |
|---|---|---|---|---|---|---|
| **View Employee Directory (`GET /api/v1/employees`)** | All tenant employees | All tenant employees | All tenant (salary/QR stripped for others) | All tenant (salary/QR stripped for others) | Denied (`403`) | Denied (`401`/`403`) |
| **Onboard Employee + Joining Date (`POST /api/v1/employees`)** | Allowed | Allowed | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied |
| **Edit Joining Date, Site, Status, Employment Type (`PATCH /api/v1/employees/[id]`)** | Allowed | Allowed | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied |
| **Manually Edit Computed Experience** | **Blocked (`400`)** | **Blocked (`400`)** | **Blocked (`400`)** | **Blocked (`400`)** | **Blocked (`400`)** | **Blocked** |
| **Rotate QR Verification Token (`PATCH /api/v1/employees/[id]`)** | Allowed | Allowed | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied |
| **Public Gate QR Check (`GET /api/v1/employees/verify/[token]`)** | Minimal non-PII status | Minimal non-PII status | Minimal non-PII status | Minimal non-PII status | Minimal non-PII status | Minimal non-PII status (Public Gate) |
| **View / Download Confidential Docs (Aadhaar, PAN, Bank, Offer, Appointment, ID Proof)** | Allowed | Allowed | **Denied (`403`)** | **Denied (`403`)** | Own docs only | **Denied (`401`/`403`)** |
| **View Non-Confidential Docs (Resume, Certs, Signed Policies)** | Allowed | Allowed | Own dept only | Denied (`403`) | Own docs only | Denied (`401`/`403`) |
| **Upload / Replace Employee Documents** | Allowed | Allowed | Denied (`403`) | Denied (`403`) | Own vault only | Denied (`401`/`403`) |
| **Verify / Reject Documents (`PATCH /api/v1/employees/documents/[id]`)** | Allowed (except self) | Allowed (except self) | Denied (`403`) | Denied (`403`) | **Blocked (`403`)** | Denied |
| **Soft-Archive Documents (`DELETE /api/v1/employees/documents/[id]`)** | Allowed | Allowed | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied |

---

## 2. Site Geofence & Attendance Security Matrix

| Capability / API Endpoint | Super Admin / Company Admin | HR Admin | Department Manager | Supervisor | Employee (Self) | Peer Employee / Unauth |
|---|---|---|---|---|---|---|
| **Configure Site Coordinates, Geofence Radius & Policy (`/api/v1/sites`)** | Create / Update | Create / Update | Read-only (`GET`) | Read-only (`GET`) | Read-only (`GET`) | Denied (`401`) |
| **Self Check-In / Check-Out (`POST /api/v1/attendance` `clockIn`/`clockOut`)** | Own `employeeId` only | Own `employeeId` only | Own `employeeId` only | Own `employeeId` only | Own `employeeId` only (Forged ID `403`) | Denied (`401`) |
| **View Dept / Shift Flagged Attendance (`GET /api/v1/attendance?departmentView=true`)** | Tenant-wide | Tenant-wide | Own `departmentId` only | Own dept + assigned site | Denied / self-scoped | Denied (`401`) |
| **Mark / Direct-Edit Employee Attendance (`markAttendance`/`editAttendance`)** | Allowed (with audit log) | Allowed (with audit log) | Denied (`403`) | Denied (`403`) | **Blocked (`403`)** | Denied |
| **Submit Attendance Correction Request** | Own record | Own record | Own record | Own record | Own record (with reason/evidence) | Denied |
| **Approve / Reject Attendance Correction (`reviewCorrection`)** | Tenant-wide (no self-approval) | Tenant-wide (no self-approval) | Own department only (cross-dept `403`, no self-approval) | **Blocked (`403`)** | **Blocked (`403`)** | Denied |
| **Inspect `AttendanceAuditLog` History** | Allowed | Allowed | Own department | Own dept/shift oversight | Own attendance logs | Denied |
| **Delete Attendance Records (`DELETE /api/v1/attendance`)** | **Blocked (`403`)** | **Blocked (`403`)** | **Blocked (`403`)** | **Blocked (`403`)** | **Blocked (`403`)** | **Blocked** |
