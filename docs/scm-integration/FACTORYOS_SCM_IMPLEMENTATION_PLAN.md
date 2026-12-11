# FactoryOS + GyantrAI SCM Implementation Plan

**Target Branch:** `feature/gyantrai-scm-integration`  
**Status:** **Awaiting User Approval** (No application code modified yet)

---

## Phase 1 — Environment & Service-to-Service Bridge
- Add `GYANTRAI_API_URL` and `GYANTRAI_SERVICE_TOKEN` to `.env.example` (never overwrite `.env`).
- Create `src/lib/gyantrai-client.ts` with typed fetch wrapper, timeout handling, and audit logging.

## Phase 2 — RBAC & Permission Hardening
- Extend `src/lib/permissions.ts` with granular `scm.*` and `ocr.*` permissions matching `SCM_ROLE_PERMISSION_MATRIX.md`.
- Ensure `HR Admin` is explicitly restricted from procurement/payment approvals.

## Phase 3 — Document OCR Integration
- Connect FactoryOS `/app/documents` and `/api/v1/documents` to GyantrAI's extraction endpoints.
- Build human-in-the-loop verification, field correction, and PO/GRN/Invoice matching UI.

## Phase 4 — SCM Advisory & Operational Intelligence
- Surface GyantrAI vendor allocation recommendations and receivables/dispatch alerts in FactoryOS `/app/procurement` and `/app/intelligence`.

## Phase 5 — Verification & Testing (`FACTORYOS_SCM_TESTING_REPORT.md`)
- Test all 6 roles (positive + negative RBAC), OCR extraction, invoice verification, and regression-test existing HRMS, Complaints, and ERP workflows using isolated test records.
