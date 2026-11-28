# Manufacturing & Production Operations Guide

## 1. Creating a Bill of Materials (BOM)
1. Go to `/app/production`.
2. Click **Create BOM Recipe**.
3. Select the finished product and specify required raw materials and quantities per unit.

## 2. Allocating a Production Order
1. Click **Create Production Order**.
2. Select the product, BOM, machine, and target batch quantity.
3. The system validates inventory availability before creating the order. If insufficient raw materials exist, the order is blocked with a detailed shortage alert.
4. On approval, raw materials are deducted from warehouse inventory with a **Consumption** stock movement.

## 3. Shopfloor Execution & Supervisor Verification
1. The supervisor views the order on the **Supervisor Desk** (`/app/supervisor`).
2. Log actual produced quantities and rejected scrap units.
3. Add supervisor verification notes and submit output.