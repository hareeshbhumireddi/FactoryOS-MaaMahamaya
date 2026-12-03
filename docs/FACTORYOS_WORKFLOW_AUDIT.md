# FACTORYOS — COMPLETE WORKFLOW AUDIT

## 1. Employee Self-Service Workflow
- **Sequence:** Login (`/login`) → Auto-route to `/app/portal` → Today's Attendance (`POST /api/v1/attendance` GPS + Site QR) → View History → Apply Leave (`POST /api/v1/leaves`) → View Leave Status / Reason / Partial Approval → View Payslips & Digital ID Card.
- **Result:** **FULLY WORKING.** Verified for all 6 active DB roles. Out-of-range GPS `(0, 0)` clock-in reliably rejected (`400`).

## 2. HR Attendance & Leave Governance Workflow
- **Sequence:** Login (`hr@maa-mahamaya.demo`) → `/app/hrms` → Leave Approvals tab (10-item pagination) → Choose **Approve Full**, **Partial**, or **Reject** → `LeaveDecisionModal` enforces mandatory `decisionReason` (and `remarks` if `"Other"`) → Server validates RBAC, blocks self-approval (`403`), atomically claims `Pending` record (`409` on concurrent/duplicate), deducts `effectiveApprovedDays` from `LeaveBalance`, writes `OperationalAlert` & `AuditLog`.
- **Also HR Personal Self-Service:** HR clicks **My Attendance & Leave** in sidebar → `/app/portal` → Marks own attendance & applies for own leave (reviewed by `Company Admin` / `Super Admin`).
- **Result:** **FULLY WORKING.**

## 3. Admin & User Settings Workflow
- **Sequence:** Login (`admin@maa-mahamaya.demo` or `superadmin@factoryos.demo`) → `/app/dashboard` / `/app/settings` → Edit Company Details or Invite User (`POST /api/v1/settings`).
- **Result:** **PARTIALLY WORKING / BROKEN on Settings POST.** Reading settings works (`200`), and onboarding employees via `/app/hrms` -> `/api/v1/employees` + `/api/v1/auth/invitations` + `/activate` works (`43/43` workflow suite), **but** updating company settings or inviting via `/app/settings` (`POST /api/v1/settings`) fails with `403 Forbidden` because `settings/route.ts:79` checks `'Owner'` / `'Admin'` instead of `'Super Admin'` / `'Company Admin'`.

## 4. Recruitment & Careers Funnel Workflow
- **Sequence:** Public user opens `/careers` → Submits application + resume (`POST /api/v1/careers/apply`) → Resume stored AES-256-GCM encrypted (`FOSV2`) off-OneDrive → Appears in `/app/hrms` Candidates & Resumes → HR schedules interview (`Interview` model) & views encrypted resume.
- **Result:** **FULLY WORKING.**

## 5. Inventory, Procurement & Production Workflow
- **Sequence:** Raw Material → Supplier → Requisition / Purchase Order → GRN → MaterialBatch → BOM → ProductionOrder → Machine → QualityInspection / NCR / BatchRecall → Traceability.
- **Result:** **PARTIALLY WORKING.** Works cleanly when executed by `Super Admin` (verified in `test_workflows.js`: `43 PASSED, 0 FAILED`), **blocked (`403`)** for `Company Admin` and `Department Manager` on write endpoints (`checkRole` legacy role strings). Schema also has parallel unused/legacy models (`PurchaseRequest` alongside `ProcurementRequisition`, `GoodsReceipt` alongside `GoodsReceiptNote`).

## 6. Purchase Invoice AI OCR Workflow
- **Sequence:** Upload supplier invoice at `/app/documents/purchase-invoice` → `POST /api/v1/documents/extract` → `POST /api/v1/documents/match` → `POST /api/v1/documents/approve`.
- **Result:** **BLOCKED WITHOUT EXTERNAL KEY (`503`).** `GEMINI_API_KEY` is not set in `.env`.
