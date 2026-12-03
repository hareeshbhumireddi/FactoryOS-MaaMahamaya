import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasPermission(session.role, 'reports:view')) {
      return NextResponse.json(
        { error: 'Forbidden: Reporting access requires Manager, HR, or Admin permissions.' },
        { status: 403 },
      );
    }

    const { companyId } = session;
    const { searchParams } = new URL(req.url);
    const startParam = searchParams.get('startDate');
    const endParam = searchParams.get('endDate');

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (startParam) {
      const s = new Date(startParam);
      if (!Number.isNaN(s.getTime())) dateFilter.gte = s;
    }
    if (endParam) {
      const e = new Date(endParam);
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        dateFilter.lte = e;
      }
    }
    const hasDateFilter = Boolean(dateFilter.gte || dateFilter.lte);

    const canFinance = hasPermission(session.role, 'finance:view');
    const canProduction = hasPermission(session.role, 'production:view');
    const canInventory = hasPermission(session.role, 'inventory:view');

    let financial: Record<string, unknown>;
    if (!canFinance) {
      financial = {
        authorized: false,
        error: 'Financial reports require Finance or Company Admin permissions.',
      };
    } else {
      try {
        const [invoices, expenses] = await Promise.all([
          db.invoice.findMany({
            where: {
              companyId,
              deletedAt: null,
              ...(hasDateFilter ? { createdAt: dateFilter } : {}),
            },
            select: { id: true, subTotal: true, createdAt: true },
          }),
          db.expense.findMany({
            where: {
              companyId,
              deletedAt: null,
              ...(hasDateFilter ? { date: dateFilter } : {}),
            },
            select: { id: true, category: true, amount: true, date: true },
          }),
        ]);
        financial = { authorized: true, invoices, expenses };
      } catch (err) {
        console.error('Reports financial section error:', err);
        financial = { authorized: true, error: 'Failed to load financial metrics.' };
      }
    }

    let production: Record<string, unknown>;
    if (!canProduction) {
      production = {
        authorized: false,
        error: 'Production reports require Production or Operations permissions.',
      };
    } else {
      try {
        const productionOrders = await db.productionOrder.findMany({
          where: {
            companyId,
            deletedAt: null,
            ...(hasDateFilter ? { createdAt: dateFilter } : {}),
          },
          select: { id: true, status: true, quantity: true, actualQuantity: true, cost: true, createdAt: true },
        });
        production = { authorized: true, productionOrders };
      } catch (err) {
        console.error('Reports production section error:', err);
        production = { authorized: true, error: 'Failed to load production metrics.' };
      }
    }

    let inventory: Record<string, unknown>;
    if (!canInventory) {
      inventory = {
        authorized: false,
        error: 'Inventory reports require Inventory or Operations permissions.',
      };
    } else {
      try {
        const [inventoryItems, rawMaterials] = await Promise.all([
          db.inventoryItem.findMany({
            where: { companyId, deletedAt: null },
            include: {
              product: { select: { name: true, cost: true } },
              rawMaterial: { select: { name: true, cost: true } },
            },
          }),
          db.rawMaterial.findMany({
            where: { companyId, deletedAt: null },
            select: { id: true, sku: true, name: true, currentStock: true, minStock: true, unit: true },
          }),
        ]);
        const lowStock = rawMaterials.filter((r) => r.currentStock <= r.minStock);
        inventory = { authorized: true, inventoryItems, lowStock };
      } catch (err) {
        console.error('Reports inventory section error:', err);
        inventory = { authorized: true, error: 'Failed to load inventory metrics.' };
      }
    }

    return NextResponse.json({ financial, production, inventory });
  } catch (error) {
    console.error('Reports endpoint error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
