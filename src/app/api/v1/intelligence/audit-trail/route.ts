import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const moduleFilter = searchParams.get('module') || '';
    const actionFilter = searchParams.get('action') || '';
    const search = searchParams.get('search') || '';
    const limit = Number(searchParams.get('limit') || 100);

    const logs = await db.auditLog.findMany({
      where: {
        companyId: session.companyId,
        ...(moduleFilter && moduleFilter !== 'ALL' ? { entity: moduleFilter } : {}),
        ...(actionFilter && actionFilter !== 'ALL' ? { action: { contains: actionFilter } } : {}),
        ...(search
          ? {
              OR: [
                { action: { contains: search } },
                { entity: { contains: search } },
                { entityType: { contains: search } },
                { details: { contains: search } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({
      logs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        module: l.entity,
        entityType: l.entityType,
        entityId: l.entityId,
        details: l.details,
        user: l.user ? `${l.user.name} (${l.user.role})` : 'System',
        userEmail: l.user?.email || 'system@factoryos.local',
        ipAddress: l.ipAddress || '127.0.0.1',
        timestamp: l.createdAt,
      })),
      totalCount: logs.length,
    });
  } catch (error: any) {
    console.error('Audit Log GET error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
