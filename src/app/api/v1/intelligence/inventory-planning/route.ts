import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Fetch raw materials with inventory levels and BOM allocations
    const rawMaterials = await db.rawMaterial.findMany({
      where: { companyId: session.companyId },
      include: {
        inventoryReservations: {
          where: { status: 'RESERVED' },
        },
        materialBatches: {
          where: {
            status: { in: ['Received', 'Approved', 'AVAILABLE'] },
            inspectionStatus: { in: ['Pending', 'Approved', 'PASSED'] },
          },
        },
      },
    });

    // 2. Fetch active reservations
    const reservations = await db.inventoryReservation.findMany({
      where: { companyId: session.companyId },
      include: {
        rawMaterial: true,
        productionOrder: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // 3. Compute material availability and shortages
    const materialPlanning = rawMaterials.map((rm) => {
      const totalReserved = rm.inventoryReservations.reduce((sum, r) => sum + r.quantityReserved, 0);
      const usableBatchStock = rm.materialBatches.reduce((sum, b) => sum + b.currentQty, 0);
      const onHandStock = rm.currentStock > 0 ? rm.currentStock : usableBatchStock;
      const freeAvailableStock = Math.max(0, onHandStock - totalReserved);
      const isShortage = freeAvailableStock < rm.minStock;
      const shortageQuantity = isShortage ? rm.minStock - freeAvailableStock : 0;

      return {
        id: rm.id,
        name: rm.name,
        sku: rm.sku,
        unit: rm.unit,
        minStock: rm.minStock,
        currentStock: onHandStock,
        reservedStock: totalReserved,
        freeAvailableStock,
        status: isShortage ? 'SHORTAGE' : (freeAvailableStock === 0 ? 'CRITICAL' : 'OPTIMAL'),
        shortageQuantity,
        reorderRecommendation: isShortage ? shortageQuantity + rm.minStock : 0,
      };
    });

    const activeReservationsCount = reservations.filter((r) => r.status === 'RESERVED').length;
    const shortagesCount = materialPlanning.filter((m) => m.status === 'SHORTAGE' || m.status === 'CRITICAL').length;

    return NextResponse.json({
      materialPlanning,
      reservations,
      stats: {
        totalMaterials: rawMaterials.length,
        activeReservations: activeReservationsCount,
        materialShortages: shortagesCount,
        readinessScore: `${(((rawMaterials.length - shortagesCount) / (rawMaterials.length || 1)) * 100).toFixed(0)}%`,
      },
    });
  } catch (error: any) {
    console.error('Inventory Reservation GET error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action } = body;

    // Action 1: Reserve Stock for Production Order (Transaction-safe)
    if (action === 'reserve') {
      const { productionOrderId, rawMaterialId, quantity } = body;
      if (!productionOrderId || !rawMaterialId || !quantity) {
        return NextResponse.json({ error: 'Production Order, Raw Material, and quantity are required' }, { status: 400 });
      }

      const qtyToReserve = Number(quantity);

      // Execute inside Prisma interactive transaction to prevent race conditions
      const result = await db.$transaction(async (tx) => {
        const material = await tx.rawMaterial.findUnique({
          where: { id: rawMaterialId },
          include: {
            inventoryReservations: { where: { status: 'RESERVED' } },
            materialBatches: {
              where: {
                status: { in: ['Approved', 'AVAILABLE', 'Received'] },
                inspectionStatus: { in: ['Approved', 'PASSED', 'Pending'] },
              },
            },
          },
        });

        if (!material) throw new Error('Raw material not found.');

        const alreadyReserved = material.inventoryReservations.reduce((sum, r) => sum + r.quantityReserved, 0);
        const usableStock = material.currentStock > 0 ? material.currentStock : material.materialBatches.reduce((s, b) => s + b.currentQty, 0);
        const availableToReserve = usableStock - alreadyReserved;

        if (availableToReserve < qtyToReserve) {
          throw new Error(`Insufficient stock. Available: ${availableToReserve} ${material.unit}, Requested: ${qtyToReserve} ${material.unit}`);
        }

        const count = await tx.inventoryReservation.count({ where: { companyId: session.companyId } });
        const reservationNumber = `RES-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

        const reservation = await tx.inventoryReservation.create({
          data: {
            companyId: session.companyId,
            reservationNumber,
            productionOrderId,
            rawMaterialId,
            quantityReserved: qtyToReserve,
            unit: material.unit,
            status: 'RESERVED',
          },
        });

        // Audit Trail
        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'INVENTORY_RESERVED',
            entity: 'Inventory',
            entityType: 'InventoryReservation',
            entityId: reservation.id,
            details: JSON.stringify({ productionOrderId, rawMaterialId, qtyToReserve, reservationNumber }),
          },
        });

        return reservation;
      });

      return NextResponse.json({ success: true, reservation: result });
    }

    // Action 2: Release or Consume Reservation
    if (action === 'release' || action === 'consume') {
      const { id, notes } = body;
      if (!id) return NextResponse.json({ error: 'Reservation ID is required' }, { status: 400 });

      const newStatus = action === 'consume' ? 'CONSUMED' : 'RELEASED';
      const updated = await db.inventoryReservation.update({
        where: { id },
        data: {
          status: newStatus,
          releasedAt: new Date(),
          notes: notes || `Marked ${newStatus} by ${session.name || session.email}`,
        },
      });

      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: `INVENTORY_RESERVATION_${newStatus}`,
          entity: 'Inventory',
          entityType: 'InventoryReservation',
          entityId: updated.id,
          details: JSON.stringify({ reservationNumber: updated.reservationNumber, status: newStatus }),
        },
      });

      return NextResponse.json({ success: true, reservation: updated });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('Inventory Reservation Action error:', error);
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}
