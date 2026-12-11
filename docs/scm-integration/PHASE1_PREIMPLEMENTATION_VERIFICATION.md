# Phase 1 — Pre-Implementation Verification Report

**Date:** 2026-12-11  
**Project:** FactoryOS (`D:\FactoryOS-MaaMahamaya`) + GyantrAI (`D:\Object Dection App\GyantrAI`)

---

## 1. Git Verification (FactoryOS)

| Check | Result |
| :--- | :--- |
| **Current Branch** | `feature/gyantrai-scm-integration` |
| **Current HEAD** | `5971411de343e65bd5e95bf6b5d395a2f77f2f30` |
| **Checkpoint Branch (`backup/factoryos-pre-gyantrai-integration`)** | `5971411de343e65bd5e95bf6b5d395a2f77f2f30` (unchanged) |
| **Remote (`origin/feature/gyantrai-scm-integration`)** | `5971411de343e65bd5e95bf6b5d395a2f77f2f30` (verified match) |
| **Working Tree** | Clean of modified tracked files (only untracked checkpoint/audit docs & `prisma/prisma/dev.db`) |

---

## 2. GyantrAI OCR HTTP Endpoint Inventory

All document routers are registered in `backend/app/main.py` under `/api/v1` (`app.include_router(document_router, prefix="/api/v1")`), with router prefix `/documents`.

### Primary Extraction Endpoint
- **Method & Path:** `POST /api/v1/documents/extract`
- **Authentication:** `Depends(require_module_enabled("documents"))`, `Depends(require_permissions("documents.view"))`, JWT Bearer (`get_current_user`, `get_tenant_id`)
- **Request Content-Type:** `multipart/form-data`
- **Required Fields:** `file` (`UploadFile`), `document_type` (`str`), `source_identifier` (`str`); optional `vault_id` (`UUID`)
- **Response (`ExtractionResultSchema`):** `status` (`"extracted" | "no_template" | "error"`), `extracted_data` (`dict | null`), `confidence` (`float | null`), `extraction_method` (`str | null`), `template_id` (`UUID | null`), `template_version` (`int | null`), `parser_job_id` (`UUID | null`), `error_message` (`str | null`)
- **Operational Status:** Implemented in `backend/app/modules/document/router.py:327`.

### Supporting Document & SCM Endpoints
- `POST /api/v1/documents/extraction-templates/generate` — Generate extraction template from sample PDF via LLM.
- `POST /api/v1/documents/vault`, `GET /api/v1/documents/vault` — Document Vault CRUD.
- `POST /api/v1/documents/verifications/{verification_id}/verify` — Document verification.
- `POST /api/v1/scm/trips/{trip_id}/upload-grn-preview` — SCM trip GRN preview upload.

---

## 3. OCR Functionality Verification

- **PDF & Text Extraction (`TextExtractor` in `backend/app/modules/document/extraction/text_extractor.py`):**
  - Supports PDF bytes/paths via `pymupdf`, `pypdf`, `pdfplumber`, and fallback OCR (`ocr_openai`, `ocr_tesseract`).
  - Returns `TextExtractionResult` (`text`, `page_count`, `method`, `char_count`).
- **Structured Extraction & Confidence:**
  - `ExtractionResultSchema` returns `extracted_data` and `confidence` (`float`).
- **Limitations / Gaps:**
  - `POST /api/v1/documents/extract` requires `document_type` and `source_identifier` to match a stored template (returns `"no_template"` if none exists; does not auto-classify arbitrary unknown documents without a template).
  - `TextExtractor` is built for PDFs; direct raw image uploads (`.jpg`/`.png`) outside `scm/trips/{trip_id}/upload-grn-preview` may require PDF wrapping or an image-enabled endpoint if needed later.

---

## 4. FactoryOS Integration Dependencies & Target Files

- **Auth & RBAC:** `src/lib/auth.ts`, `src/lib/permissions.ts` (defines `Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`). `HR Admin` must explicitly remain excluded from procurement/payment approvals.
- **Existing Document APIs:**
  - `src/app/api/v1/documents/extract/route.ts`
  - `src/app/api/v1/documents/match/route.ts`
  - `src/app/api/v1/documents/approve/route.ts`
  - `src/app/api/v1/documents/aliases/route.ts`
- **Existing Document UI:** `src/app/app/documents/page.tsx`
- **New Client Required:** `src/lib/gyantrai-client.ts` (server-side BFF proxy using `GYANTRAI_API_URL` and `GYANTRAI_SERVICE_TOKEN`).

---

## 5. Risks & Recommended Implementation Sequence

1. **Risk — Template Dependency:** GyantrAI `/api/v1/documents/extract` returns `no_template` if a template for `(document_type, source_identifier)` is not seeded. **Mitigation:** Fallback gracefully to FactoryOS's existing extraction or prompt template generation.
2. **Risk — Service Availability:** GyantrAI FastAPI may be offline during local dev. **Mitigation:** Timeout + circuit-breaker error handling in `gyantrai-client.ts` so FactoryOS never crashes.
3. **Recommended Sequence:**
   1. Add `GYANTRAI_API_URL` / `GYANTRAI_SERVICE_TOKEN` to `.env.example` and create `src/lib/gyantrai-client.ts`.
   2. Add granular `scm.*` / `ocr.*` permissions in `src/lib/permissions.ts` (keeping `HR Admin` restricted).
   3. Wire `src/app/api/v1/documents/extract/route.ts` to call GyantrAI when configured, preserving human-in-the-loop verification in `src/app/app/documents/page.tsx`.
   4. Run 6-role RBAC + OCR + regression tests.
