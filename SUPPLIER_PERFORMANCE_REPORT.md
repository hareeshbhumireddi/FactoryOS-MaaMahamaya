# SUPPLIER PERFORMANCE MANAGEMENT REPORT
**FactoryOS AI — Maa Mahamaya Industries**

## 1. Overview
The Supplier Performance Management module provides mathematical, evidence-based vendor ratings directly computed from real business transactions:
- **Purchase Orders Fulfillment Ratio**: Tracking total POs against completed/received POs.
- **On-Time Delivery Rate**: Automated calculation of delivery timeliness based on PO due dates and GRN arrival timestamps.
- **Material Rejection Index**: Direct aggregation of quarantined, rejected, or recalled material batches supplied by each vendor.
- **Evaluation Matrix**: Multi-factor scorecard assessing Quality (30%), Delivery (30%), Commercial (20%), and Responsiveness (20%).

## 2. Mathematical Scoring Formulas
$$\text{Rejection Rate (\%)} = \left( \frac{\text{Rejected Batches + Recalled Batches}}{\text{Total Batches Received}} \right) \times 100$$
$$\text{Vendor Score} = \left( \frac{\text{Quality} + \text{Delivery} + \text{Commercial} + \text{Responsiveness}}{20} \right) \times 100$$

## 3. Database Schema Models
- **`Supplier`**: Core vendor ledger tracking contact records, GST credentials, and aggregate rolling rating.
- **`SupplierEvaluation`**: Formal periodic audits recorded by procurement managers with immutable audit trails.

## 4. Verification Evidence
- Successfully tested through `test_intelligence.js`:
  - Fetched live vendor matrix: `HTTP 200`.
  - Recorded evaluation for Tata Steel Tubes & Pipes Division: Score **96.0/100** (`HTTP 200`).
  - Action recorded in `AuditLog` with actor attribution.
