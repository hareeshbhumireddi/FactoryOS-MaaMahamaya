# INVENTORY RESERVATION & MATERIAL PLANNING DOCUMENTATION
**FactoryOS AI — Maa Mahamaya Industries**

## 1. Concurrency Safeguards & Transaction Safety
- Uses Prisma interactive database transactions (`db.$transaction`) to calculate net usable stock and lock inventory allocations simultaneously.
- **Formula**:
  $$\text{Free Usable Stock} = \text{Physical On-Hand Stock} - \sum \text{Active Reservations} - \text{Quarantined/Recalled Lots}$$
- Rejects reservations immediately if $\text{Free Usable Stock} < \text{Requested Quantity}$.

## 2. Reservation Lifecycle
1. **Creation (`RESERVED`)**: Stock locked when production orders are scheduled.
2. **Shopfloor Issue (`CONSUMED`)**: Marked consumed when raw material batches are fed into production.
3. **Cancellation (`RELEASED`)**: Automatically released back to general inventory if production orders are cancelled or modified.

## 3. Database Schema Models
- **`InventoryReservation`**:
  - `reservationNumber`: Unique sequential tracking code (`RES-YYYY-NNNNN`).
  - `productionOrderId`: Direct foreign key to `ProductionOrder`.
  - `rawMaterialId`: Direct foreign key to `RawMaterial`.
  - `quantityReserved`: Exact numeric quantity locked.
  - `status`: Lifecycle indicator (`RESERVED`, `CONSUMED`, `RELEASED`, `CANCELLED`).

## 4. Verification Evidence
- Tested via `test_intelligence.js`:
  - Material availability matrix evaluated across 5 raw materials (`HTTP 200`).
  - Lot reserved for production order: `RES-2026-00001` (`HTTP 200`).
  - Released on order completion: `HTTP 200`.
