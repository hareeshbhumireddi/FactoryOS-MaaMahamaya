# APPROVAL WORKFLOW DOCUMENTATION
**FactoryOS AI — Maa Mahamaya Industries**

## 1. Governance Architecture
Centralized approval system controlling critical manufacturing and financial events:
1. **Purchase Requisitions**: Approval required before sourcing and RFQ submission.
2. **Purchase Orders**: Financial authorization required before PO transmission to suppliers.
3. **Quotation Awards**: Selection of winning bidder against competitive quotes.
4. **GRN Exceptions & Quarantine Releases**: Quality overrides requiring Department Manager sign-off.
5. **NCR and CAPA Closures**: Formal sign-off on non-conformance remediation.

## 2. Strict Security Constraints
- **Self-Approval Prevention Rule**: A requester is strictly prohibited from approving their own request. Enforced server-side in `/api/v1/intelligence/approvals/route.ts` with `HTTP 403 Forbidden`.
- **Role Authority Hierarchy**:
  - Super Admin: Universal override capability.
  - Company Admin: Full operational and financial sign-off.
  - Department Manager: Departmental purchase and quality sign-off.
  - Supervisor & Employee: View only / creation only; no approval rights.

## 3. Verification Evidence
- Tested via `test_intelligence.js`:
  - Department Manager created high-value purchase order approval `APR-2026-0003` (`HTTP 200`).
  - Department Manager attempted self-approval $\rightarrow$ **Blocked with `HTTP 403`**.
  - Company Admin authorized request $\rightarrow$ **Approved (`HTTP 200`)**; auto-synchronized downstream PO and created audit log.
