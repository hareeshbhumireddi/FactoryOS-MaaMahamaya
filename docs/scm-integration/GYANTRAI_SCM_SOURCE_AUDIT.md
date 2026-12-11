# GyantrAI SCM Source Audit

**Source Repository:** `D:\Object Dection App\GyantrAI` (Read-Only Audit)  
**Checkpoint Branch:** `backup/gyantrai-pre-factoryos-integration` (`8a7d4773ea0bfc9cde0436d4b6e2213a232827f4`)

---

## 1. Technology Stack

- **Backend:** Python, FastAPI (`>=0.110.0`), SQLAlchemy Async (`>=2.0.25`), Alembic (`>=1.13.0`), Pydantic (`>=2.5.0`)
- **Database:** PostgreSQL (`asyncpg`) / SQLite (`aiosqlite`)
- **Background Jobs & Cache:** Redis (`>=5.0.0`), Celery (`>=5.3.0`)
- **AI / LLM:** LangChain (`>=0.1.0`), OpenAI (`>=1.10.0`), Anthropic (`>=0.18.0`)
- **Storage:** Cloudflare R2 via `boto3` (S3-compatible)
- **Frontend:** Next.js / React (`frontend/src`)

---

## 2. Reusable SCM & Document Modules (`backend/app/modules/`)

### A. `scm/` (Supply Chain Orchestration — `router.py`, `service.py`)
- **Inbound Order Management:** `client_inbound.py`, `supplier_inbound.py`, `client_po_fulfillment.py`
- **Vendor Allocation & Recommendations:** `allocation_display.py`, `allocation_telegram.py`, `allocation_telegram_vendor_picker.py`
- **PO & Sales Order Bridges:** `purchase_order_bridge.py`, `sales_order_bridge.py`, `po_confirmation_service.py`, `po_editing_service.py`
- **Dispatch & Gate Pass:** `dispatch_telegram.py`, `proactive_delivery.py`
- **Receivables & Reminders:** `receivables_dashboard.py`, `receivables_notifications.py`, `receivables_reminder_engine.py`, `reminder_email.py`
- **SCM Document Extraction:** `document_processor.py`, `freight_invoice_extraction.py`, `grn_document_extraction.py`, `invoice_ingestion_agent.py`, `po_extraction_templates.py`, `scm_document_service.py`
- **AI Agent:** `scm_agent_service.py`, `scm_agent_system_prompt.py`, `agent_tools.py`

### B. `document/` (Document Vault & Extraction Engine)
- **Router Prefix:** `/documents` (requires `documents` module + `documents.view` permission)
- **Core Extraction:** `extraction/extraction_engine.py`, `extraction/text_extractor.py`, `extraction/template_generator.py`, `extraction/service.py`
- **Capabilities:** Document Vault CRUD, Parser Jobs, Document Verification, On-Prem Archive, Template-based field extraction & approval.

### C. Supporting ERP Modules
- `supplier/` (`models.py`, `router.py`, `schemas.py`, `service.py`)
- `purchase/` (`models.py`, `router.py`, `schemas.py`, `service.py`)
- `inventory/` (`models.py`, `router.py`, `schemas.py`, `service.py`)
- `sales/` (`models.py`, `router.py`, `schemas.py`, `service.py`)
- `deliveries/`, `finance/`, `expense/`, `tms/`, `trade/`, `workflow/`, `rbac/`, `audit/`

---

## 3. Recommended Reusable Capabilities for FactoryOS

1. **Document OCR & Extraction Engine** (`document/extraction/` + `scm/*_extraction.py`) for Supplier Invoices, POs, GRNs, Freight Invoices, and Delivery Challans.
2. **Vendor Allocation & Recommendation Logic** (`scm/allocation_*`) as an advisory service.
3. **PO / GRN / Invoice Matching & Completeness Checks** (`scm/document_completeness_service.py`).
