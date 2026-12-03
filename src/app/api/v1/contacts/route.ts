import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(session.role, 'contacts:view') && !hasPermission(session.role, 'inventory:view')) {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges to access contacts.' }, { status: 403 });
    }

    const [suppliers, customers] = await Promise.all([
      db.supplier.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        include: { purchaseOrders: { where: { deletedAt: null } } },
        orderBy: { createdAt: 'desc' },
      }),
      db.customer.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        include: { salesOrders: { where: { deletedAt: null } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return NextResponse.json({ suppliers, customers });
  } catch (error) {
    console.error('Contacts fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(session.role, 'contacts:manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { type, name, contactName, email, phone, address, creditLimit, rating } = body;

    if (!type || !name) {
      return NextResponse.json({ error: 'type and name are required' }, { status: 400 });
    }

    if (type === 'supplier') {
      const supplier = await db.supplier.create({
        data: {
          companyId: session.companyId,
          name: name.trim(),
          contactName: contactName || null,
          email: email || null,
          phone: phone || null,
          address: address || null,
          rating: parseFloat(rating) || 5.0,
        },
      });
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Create Supplier',
          entity: 'Supplier',
          entityId: supplier.id,
          details: `Created supplier: ${name}`,
        },
      });
      return NextResponse.json(supplier, { status: 201 });
    }

    if (type === 'customer') {
      const customer = await db.customer.create({
        data: {
          companyId: session.companyId,
          name: name.trim(),
          contactName: contactName || null,
          email: email || null,
          phone: phone || null,
          address: address || null,
          creditLimit: parseFloat(creditLimit) || 0.0,
        },
      });
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Create Customer',
          entity: 'Customer',
          entityId: customer.id,
          details: `Created customer: ${name}`,
        },
      });
      return NextResponse.json(customer, { status: 201 });
    }

    return NextResponse.json({ error: 'Invalid type. Must be supplier or customer.' }, { status: 400 });
  } catch (error) {
    console.error('Contact create error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(session.role, 'contacts:manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { id, type, name, contactName, email, phone, address, creditLimit, rating } = body;
    if (!id || !type || !name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'id, type, and valid name are required' }, { status: 400 });
    }

    if (type === 'supplier') {
      const existing = await db.supplier.findFirst({
        where: { id, companyId: session.companyId, deletedAt: null },
      });
      if (!existing) return NextResponse.json({ error: 'Supplier not found' }, { status: 404 });

      const updated = await db.supplier.update({
        where: { id },
        data: {
          name: name.trim(),
          contactName: contactName ?? existing.contactName,
          email: email ?? existing.email,
          phone: phone ?? existing.phone,
          address: address ?? existing.address,
          rating: rating !== undefined ? parseFloat(rating) || existing.rating : existing.rating,
        },
      });
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Update Supplier',
          entity: 'Supplier',
          entityId: id,
          details: `Updated supplier: ${updated.name}`,
        },
      });
      return NextResponse.json(updated);
    }

    if (type === 'customer') {
      const existing = await db.customer.findFirst({
        where: { id, companyId: session.companyId, deletedAt: null },
      });
      if (!existing) return NextResponse.json({ error: 'Customer not found' }, { status: 404 });

      const updated = await db.customer.update({
        where: { id },
        data: {
          name: name.trim(),
          contactName: contactName ?? existing.contactName,
          email: email ?? existing.email,
          phone: phone ?? existing.phone,
          address: address ?? existing.address,
          creditLimit: creditLimit !== undefined ? parseFloat(creditLimit) || 0 : existing.creditLimit,
        },
      });
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Update Customer',
          entity: 'Customer',
          entityId: id,
          details: `Updated customer: ${updated.name}`,
        },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: 'Invalid type. Must be supplier or customer.' }, { status: 400 });
  } catch (error) {
    console.error('Contact update error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(session.role, 'contacts:manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const type = searchParams.get('type');
    if (!id || !type || !['supplier', 'customer'].includes(type)) {
      return NextResponse.json({ error: 'Valid id and type query params are required' }, { status: 400 });
    }

    if (type === 'supplier') {
      const existing = await db.supplier.findFirst({
        where: { id, companyId: session.companyId, deletedAt: null },
      });
      if (!existing) return NextResponse.json({ error: 'Supplier not found' }, { status: 404 });

      await db.supplier.update({ where: { id }, data: { deletedAt: new Date() } });
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Delete Supplier',
          entity: 'Supplier',
          entityId: id,
          details: `Soft-deleted supplier: ${existing.name}`,
        },
      });
      return NextResponse.json({ success: true });
    }

    const existing = await db.customer.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
    });
    if (!existing) return NextResponse.json({ error: 'Customer not found' }, { status: 404 });

    await db.customer.update({ where: { id }, data: { deletedAt: new Date() } });
    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: 'Delete Customer',
        entity: 'Customer',
        entityId: id,
        details: `Soft-deleted customer: ${existing.name}`,
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Contact delete error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
