import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { validateCoordinates } from '@/lib/geofence';

const SITE_ADMIN_ROLES = new Set(['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin']);

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const canManage = SITE_ADMIN_ROLES.has(session.role);
    const sites = await db.siteLocation.findMany({
      where: {
        companyId: session.companyId,
        deletedAt: null,
        ...(canManage ? {} : { status: 'Active' }),
      },
      include: {
        _count: { select: { employees: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Never leak qrToken to non-admin callers via directory listing (must be scanned physically on site)
    const sanitized = sites.map((s) => ({
      id: s.id,
      companyId: s.companyId,
      name: s.name,
      code: s.code,
      address: s.address,
      latitude: s.latitude,
      longitude: s.longitude,
      geofenceRadiusMeters: s.geofenceRadiusMeters,
      maxGpsAccuracyMeters: s.maxGpsAccuracyMeters,
      outsideGeofencePolicy: s.outsideGeofencePolicy,
      qrVerificationMode: s.qrVerificationMode,
      qrRotatedAt: s.qrRotatedAt,
      qrExpiresAt: s.qrExpiresAt,
      qrToken: canManage ? s.qrToken : undefined,
      status: s.status,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      _count: s._count,
    }));

    return NextResponse.json(sanitized);
  } catch (error) {
    console.error('Sites GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!SITE_ADMIN_ROLES.has(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Only administrators can configure site locations.' }, { status: 403 });
    }

    const body = await req.json();
    const {
      name,
      code,
      address,
      latitude,
      longitude,
      geofenceRadiusMeters = 100,
      maxGpsAccuracyMeters = 150,
      outsideGeofencePolicy = 'STRICT_REJECT',
      qrVerificationMode = 'OPTIONAL',
      qrExpiresInHours = null,
      status = 'Active',
    } = body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Site name is required.' }, { status: 400 });
    }

    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    const coordCheck = validateCoordinates(latNum, lngNum);
    if (!coordCheck.valid) {
      return NextResponse.json({ error: coordCheck.error }, { status: 400 });
    }

    const radius = Number(geofenceRadiusMeters);
    if (!Number.isFinite(radius) || radius < 50 || radius > 100) {
      return NextResponse.json({ error: 'Geofence radius must be between 50 and 100 meters.' }, { status: 400 });
    }

    const accuracy = Number(maxGpsAccuracyMeters);
    if (!Number.isFinite(accuracy) || accuracy < 10 || accuracy > 2000) {
      return NextResponse.json({ error: 'Max GPS accuracy threshold must be between 10 and 2,000 meters.' }, { status: 400 });
    }

    if (!['FLAG_FOR_REVIEW', 'STRICT_REJECT'].includes(outsideGeofencePolicy)) {
      return NextResponse.json({ error: 'Invalid outside geofence policy.' }, { status: 400 });
    }
    if (!['DISABLED', 'OPTIONAL', 'REQUIRED'].includes(qrVerificationMode)) {
      return NextResponse.json({ error: 'Invalid QR verification mode. Must be DISABLED, OPTIONAL, or REQUIRED.' }, { status: 400 });
    }
    if (!['Active', 'Inactive'].includes(status)) {
      return NextResponse.json({ error: 'Site status must be Active or Inactive.' }, { status: 400 });
    }

    let qrExpiresAt: Date | null = null;
    if (qrExpiresInHours !== null && qrExpiresInHours !== undefined && qrExpiresInHours !== '') {
      const hours = Number(qrExpiresInHours);
      if (!Number.isFinite(hours) || hours <= 0 || hours > 8760) {
        return NextResponse.json({ error: 'QR expiry hours must be between 1 and 8760.' }, { status: 400 });
      }
      qrExpiresAt = new Date(Date.now() + hours * 3600_000);
    }

    const siteCode = (typeof code === 'string' && code.trim())
      ? code.trim().toUpperCase()
      : `SITE-${Date.now().toString().slice(-5)}`;

    const existingCode = await db.siteLocation.findFirst({
      where: { companyId: session.companyId, code: siteCode, deletedAt: null },
    });
    if (existingCode) {
      return NextResponse.json({ error: `A site with code "${siteCode}" already exists.` }, { status: 409 });
    }

    const qrToken = crypto.randomBytes(24).toString('base64url');

    const site = await db.$transaction(async (tx) => {
      const created = await tx.siteLocation.create({
        data: {
          companyId: session.companyId,
          name: name.trim(),
          code: siteCode,
          address: typeof address === 'string' ? address.trim() || null : null,
          latitude: latNum,
          longitude: lngNum,
          geofenceRadiusMeters: Math.round(radius),
          maxGpsAccuracyMeters: Math.round(accuracy),
          outsideGeofencePolicy,
          qrToken,
          qrVerificationMode,
          qrRotatedAt: new Date(),
          qrExpiresAt,
          status,
        },
      });

      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Site Location Created',
          entity: 'SiteLocation',
          entityId: created.id,
          details: `Configured site ${created.name} (${created.code}) with radius ${created.geofenceRadiusMeters}m`,
        },
      });

      return created;
    });

    return NextResponse.json(site, { status: 201 });
  } catch (error) {
    console.error('Sites POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!SITE_ADMIN_ROLES.has(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Only administrators can update site locations.' }, { status: 403 });
    }

    const body = await req.json();
    const {
      id,
      name,
      address,
      latitude,
      longitude,
      geofenceRadiusMeters,
      maxGpsAccuracyMeters,
      outsideGeofencePolicy,
      qrVerificationMode,
      rotateQrToken,
      qrExpiresInHours,
      status,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Site ID is required.' }, { status: 400 });
    }

    const existing = await db.siteLocation.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Site location not found.' }, { status: 404 });
    }

    const updateData: {
      name?: string;
      address?: string | null;
      latitude?: number;
      longitude?: number;
      geofenceRadiusMeters?: number;
      maxGpsAccuracyMeters?: number;
      outsideGeofencePolicy?: string;
      qrVerificationMode?: string;
      qrToken?: string;
      qrRotatedAt?: Date;
      qrExpiresAt?: Date | null;
      status?: string;
    } = {};

    if (typeof name === 'string' && name.trim()) updateData.name = name.trim();
    if (address !== undefined) updateData.address = typeof address === 'string' ? address.trim() || null : null;

    if (latitude !== undefined || longitude !== undefined) {
      const latNum = latitude !== undefined ? Number(latitude) : existing.latitude;
      const lngNum = longitude !== undefined ? Number(longitude) : existing.longitude;
      const coordCheck = validateCoordinates(latNum, lngNum);
      if (!coordCheck.valid) {
        return NextResponse.json({ error: coordCheck.error }, { status: 400 });
      }
      updateData.latitude = latNum;
      updateData.longitude = lngNum;
    }

    if (geofenceRadiusMeters !== undefined) {
      const radius = Number(geofenceRadiusMeters);
      if (!Number.isFinite(radius) || radius < 50 || radius > 100) {
        return NextResponse.json({ error: 'Geofence radius must be between 50 and 100 meters.' }, { status: 400 });
      }
      updateData.geofenceRadiusMeters = Math.round(radius);
    }

    if (maxGpsAccuracyMeters !== undefined) {
      const accuracy = Number(maxGpsAccuracyMeters);
      if (!Number.isFinite(accuracy) || accuracy < 10 || accuracy > 2000) {
        return NextResponse.json({ error: 'Max GPS accuracy threshold must be between 10 and 2,000 meters.' }, { status: 400 });
      }
      updateData.maxGpsAccuracyMeters = Math.round(accuracy);
    }

    if (outsideGeofencePolicy !== undefined) {
      if (!['FLAG_FOR_REVIEW', 'STRICT_REJECT'].includes(outsideGeofencePolicy)) {
        return NextResponse.json({ error: 'Invalid outside geofence policy.' }, { status: 400 });
      }
      updateData.outsideGeofencePolicy = outsideGeofencePolicy;
    }

    if (qrVerificationMode !== undefined) {
      if (!['DISABLED', 'OPTIONAL', 'REQUIRED'].includes(qrVerificationMode)) {
        return NextResponse.json({ error: 'Invalid QR verification mode.' }, { status: 400 });
      }
      updateData.qrVerificationMode = qrVerificationMode;
    }

    if (rotateQrToken === true || !existing.qrToken) {
      updateData.qrToken = crypto.randomBytes(24).toString('base64url');
      updateData.qrRotatedAt = new Date();
    }

    if (qrExpiresInHours !== undefined) {
      if (qrExpiresInHours === null || qrExpiresInHours === '') {
        updateData.qrExpiresAt = null;
      } else {
        const hours = Number(qrExpiresInHours);
        if (!Number.isFinite(hours) || hours <= 0 || hours > 8760) {
          return NextResponse.json({ error: 'QR expiry hours must be between 1 and 8760.' }, { status: 400 });
        }
        updateData.qrExpiresAt = new Date(Date.now() + hours * 3600_000);
      }
    }

    if (status !== undefined) {
      if (!['Active', 'Inactive'].includes(status)) {
        return NextResponse.json({ error: 'Site status must be Active or Inactive.' }, { status: 400 });
      }
      updateData.status = status;
    }

    const updated = await db.$transaction(async (tx) => {
      const site = await tx.siteLocation.update({
        where: { id: existing.id },
        data: updateData,
      });
      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: rotateQrToken ? 'Site QR Token Rotated' : 'Site Location Updated',
          entity: 'SiteLocation',
          entityId: site.id,
          details: `Updated site ${site.name} (${site.code}): radius=${site.geofenceRadiusMeters}m, policy=${site.outsideGeofencePolicy}, qrMode=${site.qrVerificationMode}, status=${site.status}`,
        },
      });
      return site;
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Sites PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
