# FactoryOS + GyantrAI SCM Integration Architecture

## 1. Architectural Principles

- **Dual-Database Independence:**
  - **FactoryOS** (`D:\FactoryOS-MaaMahamaya`) owns `prisma/prisma/dev.db` (SQLite) and remains the System of Record for Employees, HRMS, Complaints, Manufacturing, Inventory, Suppliers, and Financial Ledgers.
  - **GyantrAI** (`D:\Object Dection App\GyantrAI`) owns its own PostgreSQL/SQLite database and runs as an independent FastAPI microservice.
- **Secure Service-to-Service API Boundary:**
  - FactoryOS Next.js API routes (`/api/v1/scm/...` and `/api/v1/documents/...`) act as an authenticated BFF (Backend-for-Frontend) proxy to GyantrAI FastAPI endpoints.
  - Service-to-service calls use a dedicated server-side credential (`GYANTRAI_API_URL`, `GYANTRAI_SERVICE_TOKEN` in `.env`, never exposed to the browser).
- **Zero Automatic Ledger Mutation:**
  - GyantrAI OCR / AI recommendations return structured JSON payloads to FactoryOS.
  - Human verification and role-based approval in FactoryOS are **mandatory** before any `StockMovement`, `GoodsReceiptNote`, `PurchaseInvoice`, or `Payment` is committed.
- **No Schema Merging / No Duplicate Masters:**
  - Do not merge Alembic and Prisma schemas.
  - Do not duplicate `Supplier`, `Product`, `RawMaterial`, or `InventoryItem` tables.
