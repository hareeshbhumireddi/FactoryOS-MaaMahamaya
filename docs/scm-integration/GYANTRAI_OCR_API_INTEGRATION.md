# GyantrAI OCR API Integration Contract

**Source:** `D:\Object Dection App\GyantrAI\backend\app\modules\document\router.py` and `backend\app\modules\scm\`

---

## 1. GyantrAI Endpoints to Reuse

- **Document Vault & Extraction (`/documents`):**
  - `POST /documents/vault` — Register uploaded document metadata
  - Extraction & Template endpoints in `app.modules.document.extraction.service.ExtractionService` (`ExtractionResultSchema`, `ApprovalResultSchema`)
- **SCM-Specific Extraction (`app/modules/scm/`):**
  - `freight_invoice_extraction.py` — Freight invoice field extraction
  - `grn_document_extraction.py` — Goods Receipt Note (GRN) extraction
  - `po_extraction_templates.py` — Purchase Order template extraction
  - `invoice_ingestion_agent.py` — Supplier / GST invoice ingestion

---

## 2. FactoryOS Integration Flow

1. **Upload:** Authorized FactoryOS user uploads PDF/image to FactoryOS `/api/v1/documents/ocr`.
2. **Proxy:** FactoryOS validates session & RBAC, then forwards the file to GyantrAI FastAPI using `GYANTRAI_SERVICE_TOKEN`.
3. **Extract:** GyantrAI returns structured JSON (vendor, GSTIN, line items, quantities, totals, confidence scores).
4. **Verify & Correct:** FactoryOS UI displays extracted fields side-by-side with the document for human review and correction.
5. **Approve & Match:** Only after explicit authorized approval in FactoryOS does FactoryOS match the document to a `PurchaseOrder`, `GoodsReceiptNote`, or `PurchaseInvoice`.
