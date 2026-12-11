# Phase 2 — GyantrAI Authentication Contract Report

**Date:** 2026-12-11  
**Source Inspected:** `D:\Object Dection App\GyantrAI\backend\app\core\auth.py`, `backend\app\core\dependencies.py`, `backend\app\modules\document\router.py`

---

## 1. Actual GyantrAI Authentication Mechanism

`POST /api/v1/documents/extract` is protected by:
- `Depends(require_module_enabled("documents"))`
- `Depends(require_permissions("documents.view"))`
- `get_token_payload` (`HTTPBearer` JWT Bearer token)

`TokenPayload` requires a signed JWT containing:
- `sub` (`user_id`)
- `tenant_id`
- `permissions` (must include `documents.view` or `documents.*` or `*`)
- `subscription` (must have `documents` module enabled)

**Finding:** GyantrAI does **not** currently accept an arbitrary static `GYANTRAI_SERVICE_TOKEN` or `X-API-Key` header. Sending a static token will result in `401 Unauthorized`.

---

## 2. Two Options to Proceed (Approval Required)

- **Option A (Recommended — Zero GyantrAI Code Changes):**  
  Use a dedicated GyantrAI service-account user (with `documents` module enabled and `documents.view` permission). FactoryOS's `src/lib/gyantrai-client.ts` authenticates server-side via GyantrAI's `POST /api/v1/auth/login` using `GYANTRAI_SERVICE_EMAIL` and `GYANTRAI_SERVICE_PASSWORD` from `.env`, caches the JWT in memory, and refreshes it on expiry/401.

- **Option B (Requires Modifying GyantrAI):**  
  Add a dedicated `X-Service-Token` + `X-Tenant-ID` authentication dependency in `D:\Object Dection App\GyantrAI\backend\app\core\dependencies.py` that validates a shared `GYANTRAI_SERVICE_TOKEN` environment variable.

Per Phase 2 rules, **implementation is paused** until you approve Option A or Option B.
