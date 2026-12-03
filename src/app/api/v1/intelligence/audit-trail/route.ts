import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getRequesterEmployeeScope, isHrOrAdminRole, sanitizeAuditDetails } from '@/lib/hrms-access';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isAdminOrHr = isHrOrAdminRole(session.role);
    const isScopedSupervisorOrMgr = ['Department Manager', 'Supervisor'].includes(session.role);

    if (!isAdminOrHr && !isScopedSupervisorOrMgr) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized administrators or scoped supervisors/managers may view audit logs.' },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(req.url);
    const moduleFilter = searchParams.get('module') || '';
    const actionFilter = searchParams.get('action') || '';
    const search = searchParams.get('search') || '';
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 100) || 100));

    const andFilters: Prisma.AuditLogWhereInput[] = [
      { companyId: session.companyId },
    ];

    if (!isAdminOrHr) {
      const scope = await getRequesterEmployeeScope(session);
      if (!scope?.departmentId || (session.role === 'Supervisor' && !scope.siteLocationId)) {
        return NextResponse.json({ error: 'Forbidden: Department/site scope not configured for audit view.' }, { status: 403 });
      }
      if (moduleFilter === 'EmployeeDocument') {
        return NextResponse.json({ error: 'Forbidden: Document audit logs are restricted to HR/Admin.' }, { status: 403 });
      }
      // Restrict Manager/Supervisor strictly to logs triggered within their dept (+ site for Supervisor), excluding confidential EmployeeDocument logs
      andFilters.push({
        entity: { notIn: ['EmployeeDocument', 'User', 'Payroll', 'Payslip'] },
        user: {
          employee: {
            departmentId: scope.departmentId,
            ...(session.role === 'Supervisor' && scope.siteLocationId ? { siteLocationId: scope.siteLocationId } : {}),
          },
        },
      });
    }

    if (moduleFilter && moduleFilter !== 'ALL') {
      andFilters.push({ entity: moduleFilter });
    }
    if (actionFilter && actionFilter !== 'ALL') {
      andFilters.push({ action: { contains: actionFilter } });
    }
    if (search) {
      andFilters.push({
        OR: [
          { action: { contains: search } },
          { entity: { contains: search } },
          { entityType: { contains: search } },
          { details: { contains: search } },
        ],
      });
    }

    const logs = await db.auditLog.findMany({
      where: { AND: andFilters },
      include: {
        user: { select: { id: true, name: true, email: isAdminOrHr, role: true } },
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
        details: sanitizeAuditDetails(l.details, { isAdminOrHr }),
        user: l.user ? `${l.user.name} (${l.user.role})` : 'System',
        ...(isAdminOrHr
          ? {
              userEmail: l.user?.email || 'system@factoryos.local',
              ipAddress: l.ipAddress || '127.0.0.1',
            }
          : {}),
        timestamp: l.createdAt,
      })),
      totalCount: logs.length,
    });
  } catch (error) {
    console.error('Audit Log GET error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
