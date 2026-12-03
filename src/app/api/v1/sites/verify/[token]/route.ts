import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  checkSlidingRateLimit,
  getClientIpKey,
  getDefaultRateLimitMax,
  getDefaultRateLimitWindowMs,
} from '@/lib/rate-limit';

function rateLimitedSiteResponse(retryAfterSeconds: number) {
  return NextResponse.json(
    { valid: false, error: 'Too many site QR verification attempts.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  );
}

/**
 * Authenticated Site QR Verification Endpoint (SEC-07).
 * Validates scanned site QR token against caller's company, site status, expiration, and employee site assignment.
 * Enforces client, per-user, per-token, and enumeration rate limiting and records non-sensitive audit events.
 * Exposes zero GPS coordinates, internal secrets, or employee records.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const clientKey = getClientIpKey(req.headers);
    const windowMs = getDefaultRateLimitWindowMs();
    const maxClientRequests = getDefaultRateLimitMax();
    const maxTokenRequests = Math.min(
      maxClientRequests,
      Math.max(1, Number(process.env.QR_VERIFY_TOKEN_LIMIT || 30) || 30),
    );
    const maxInvalidRequests = Math.min(
      maxClientRequests,
      Math.max(1, Number(process.env.QR_VERIFY_INVALID_LIMIT || 20) || 20),
    );

    const rate = checkSlidingRateLimit(`site-qr:client:${clientKey}`, maxClientRequests, windowMs);
    if (!rate.allowed) {
      return rateLimitedSiteResponse(rate.retryAfterSeconds);
    }

    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized: Sign in required to verify a plant site QR.' }, { status: 401 });
    }

    const userRate = checkSlidingRateLimit(`site-qr:user:${session.userId}`, maxClientRequests, windowMs);
    if (!userRate.allowed) {
      return rateLimitedSiteResponse(userRate.retryAfterSeconds);
    }

    const { token } = await context.params;
    if (!token || !/^[A-Za-z0-9_-]{24,64}$/.test(token)) {
      const invalidRate = checkSlidingRateLimit(`site-qr:invalid:${clientKey}`, maxInvalidRequests, windowMs);
      if (!invalidRate.allowed) {
        return rateLimitedSiteResponse(invalidRate.retryAfterSeconds);
      }
      return NextResponse.json({ valid: false, error: 'Malformed site QR token.' }, { status: 400 });
    }

    const tokenRate = checkSlidingRateLimit(`site-qr:token:${token}`, maxTokenRequests, windowMs);
    if (!tokenRate.allowed) {
      return rateLimitedSiteResponse(tokenRate.retryAfterSeconds);
    }

    const site = await db.siteLocation.findFirst({
      where: {
        qrToken: token,
        companyId: session.companyId,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        qrVerificationMode: true,
        qrExpiresAt: true,
      },
    });

    if (!site) {
      const invalidRate = checkSlidingRateLimit(`site-qr:invalid:${clientKey}`, maxInvalidRequests, windowMs);
      if (!invalidRate.allowed) {
        return rateLimitedSiteResponse(invalidRate.retryAfterSeconds);
      }
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'SITE_QR_VERIFY_REJECTED',
          entity: 'SiteLocation',
          entityId: session.companyId,
          details: 'Rejected unrecognized or rotated site QR token.',
        },
      }).catch(() => {});
      return NextResponse.json({ valid: false, error: 'Site QR token is invalid or rotated.' }, { status: 404 });
    }

    if (site.status !== 'Active') {
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'SITE_QR_VERIFY_REJECTED',
          entity: 'SiteLocation',
          entityId: site.id,
          details: `Rejected QR verification for inactive site ${site.code}.`,
        },
      }).catch(() => {});
      return NextResponse.json({ valid: false, error: `Site "${site.name}" is inactive.` }, { status: 403 });
    }

    if (site.qrVerificationMode === 'DISABLED') {
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'SITE_QR_VERIFY_REJECTED',
          entity: 'SiteLocation',
          entityId: site.id,
          details: `Rejected QR verification for site ${site.code} (mode DISABLED).`,
        },
      }).catch(() => {});
      return NextResponse.json({ valid: false, error: 'QR verification is disabled for this site.' }, { status: 403 });
    }

    if (site.qrExpiresAt && site.qrExpiresAt < new Date()) {
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'SITE_QR_VERIFY_REJECTED',
          entity: 'SiteLocation',
          entityId: site.id,
          details: `Rejected expired site QR token for site ${site.code}.`,
        },
      }).catch(() => {});
      return NextResponse.json({ valid: false, error: 'Site QR token has expired and must be rotated by HR/Admin.' }, { status: 403 });
    }

    if (session.employeeId) {
      const emp = await db.employee.findFirst({
        where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
        select: { siteLocationId: true },
      });
      if (emp && emp.siteLocationId !== site.id) {
        await db.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'SITE_QR_VERIFY_REJECTED',
            entity: 'SiteLocation',
            entityId: site.id,
            details: `Rejected wrong-site QR scan for site ${site.code}.`,
          },
        }).catch(() => {});
        return NextResponse.json(
          { valid: false, error: 'Forbidden: This site QR belongs to a different plant site than your assignment.' },
          { status: 403 },
        );
      }
    }

    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: 'SITE_QR_VERIFIED',
        entity: 'SiteLocation',
        entityId: site.id,
        details: `Verified site QR for ${site.name} (${site.code}, mode=${site.qrVerificationMode}).`,
      },
    }).catch(() => {});

    return NextResponse.json({
      valid: true,
      siteCode: site.code,
      siteName: site.name,
      qrVerificationMode: site.qrVerificationMode,
      expiresAt: site.qrExpiresAt,
    });
  } catch (error) {
    console.error('Site QR verify error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
