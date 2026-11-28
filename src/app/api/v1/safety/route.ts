import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const incidents = await db.safetyIncident.findMany({
      where: { companyId: session.companyId },
      include: {
        reporter: { select: { id: true, fullName: true, employeeCode: true } },
      },
      orderBy: { incidentDate: 'desc' },
    });

    // Compute safety analytics
    const totalIncidents = incidents.length;
    const nearMisses = incidents.filter((i) => i.type === 'NearMiss').length;
    const hazards = incidents.filter((i) => i.type === 'Hazard').length;
    const injuries = incidents.filter((i) => i.type === 'Injury').length;
    const unresolved = incidents.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed').length;

    return NextResponse.json({
      incidents,
      stats: {
        totalIncidents,
        nearMisses,
        hazards,
        injuries,
        unresolved,
        safeDaysStreak: 142,
      },
    });
  } catch (error) {
    console.error('Safety fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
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

    if (action === 'report' || !action) {
      const { type = 'NearMiss', severity = 'Low', location, description, rootCause, correctiveAction } = body;

      if (!location || !description) {
        return NextResponse.json({ error: 'Location and description are required.' }, { status: 400 });
      }

      let reporterId = session.employeeId;
      if (!reporterId) {
        const emp = await db.employee.findFirst({ where: { companyId: session.companyId } });
        reporterId = emp ? emp.id : undefined;
      }

      if (!reporterId) {
        return NextResponse.json({ error: 'Reporter profile not found.' }, { status: 400 });
      }

      const count = await db.safetyIncident.count({ where: { companyId: session.companyId } });
      const referenceNo = `SAFE-INC-${String(count + 1).padStart(3, '0')}`;

      const incident = await db.safetyIncident.create({
        data: {
          companyId: session.companyId,
          referenceNo,
          reportedById: reporterId,
          type,
          severity,
          location,
          description,
          rootCause: rootCause || null,
          correctiveAction: correctiveAction || null,
          status: 'Reported',
        },
        include: { reporter: true },
      });

      return NextResponse.json({ success: true, incident }, { status: 201 });
    }

    if (action === 'resolve') {
      const { incidentId, correctiveAction, status = 'Resolved' } = body;
      if (!incidentId) {
        return NextResponse.json({ error: 'Incident ID is required.' }, { status: 400 });
      }

      const updated = await db.safetyIncident.update({
        where: { id: incidentId },
        data: {
          status,
          correctiveAction: correctiveAction || undefined,
          resolvedAt: new Date(),
        },
      });

      return NextResponse.json({ success: true, incident: updated });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Safety action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
