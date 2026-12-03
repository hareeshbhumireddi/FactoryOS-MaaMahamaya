import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { calculateServiceDuration, formatJoiningDate } from '@/lib/employee-lifecycle';
import {
  checkSlidingRateLimit,
  getClientIpKey,
  getDefaultRateLimitMax,
  getDefaultRateLimitWindowMs,
} from '@/lib/rate-limit';

function rateLimitedResponse(retryAfterSeconds: number) {
  return NextResponse.json(
    {
      valid: false,
      verificationStatus: 'RATE_LIMITED',
      message: 'Too many verification attempts. Please retry shortly.',
    },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    },
  );
}

/**
 * Public / Security-Gate Verification Endpoint for Employee Digital ID QR Codes.
 * Strictly returns ONLY approved, non-sensitive verification fields.
 * Enforces client, per-token, and enumeration rate limiting, token format checks, expiration, and zero-PII responses.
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

    const rate = checkSlidingRateLimit(`emp-qr:client:${clientKey}`, maxClientRequests, windowMs);
    if (!rate.allowed) {
      return rateLimitedResponse(rate.retryAfterSeconds);
    }

    const { token } = await context.params;
    if (!token || !/^[A-Za-z0-9_-]{24,64}$/.test(token)) {
      const invalidRate = checkSlidingRateLimit(`emp-qr:invalid:${clientKey}`, maxInvalidRequests, windowMs);
      if (!invalidRate.allowed) {
        return rateLimitedResponse(invalidRate.retryAfterSeconds);
      }
      return NextResponse.json(
        {
          valid: false,
          verificationStatus: 'INVALID_TOKEN',
          message: 'Invalid or malformed employee verification token.',
        },
        { status: 400 },
      );
    }

    const tokenRate = checkSlidingRateLimit(`emp-qr:token:${token}`, maxTokenRequests, windowMs);
    if (!tokenRate.allowed) {
      return rateLimitedResponse(tokenRate.retryAfterSeconds);
    }

    const employee = await db.employee.findFirst({
      where: {
        qrVerificationToken: token,
        deletedAt: null,
      },
      select: {
        employeeCode: true,
        fullName: true,
        employmentType: true,
        joiningDate: true,
        qrVerificationExpiresAt: true,
        status: true,
        dept: { select: { name: true } },
        department: true,
        designation: { select: { title: true } },
        role: true,
        siteLocation: { select: { name: true, code: true } },
        company: {
          select: {
            name: true,
            code: true,
            industryType: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!employee || employee.company.deletedAt) {
      const invalidRate = checkSlidingRateLimit(`emp-qr:invalid:${clientKey}`, maxInvalidRequests, windowMs);
      if (!invalidRate.allowed) {
        return rateLimitedResponse(invalidRate.retryAfterSeconds);
      }
      return NextResponse.json(
        {
          valid: false,
          verificationStatus: 'INVALID_TOKEN',
          message: 'Verification token not recognized or has been revoked.',
        },
        { status: 404 },
      );
    }

    if (employee.qrVerificationExpiresAt && employee.qrVerificationExpiresAt < new Date()) {
      return NextResponse.json(
        {
          valid: false,
          verificationStatus: 'EXPIRED_TOKEN',
          message: 'This Digital ID QR token has expired. HR must issue a refreshed badge QR.',
        },
        { status: 403 },
      );
    }

    const isActive = employee.status === 'Active';
    const tenure = calculateServiceDuration(employee.joiningDate);

    return NextResponse.json({
      valid: isActive,
      verificationStatus: isActive ? 'ACTIVE_VERIFIED' : 'INACTIVE_EMPLOYEE',
      verifiedAt: new Date().toISOString(),
      message: isActive
        ? 'Verified active personnel record.'
        : `Personnel record is currently marked "${employee.status}". Access should not be granted without HR clearance.`,
      company: {
        name: employee.company.name,
        code: employee.company.code,
        industryType: employee.company.industryType,
      },
      employee: {
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        designation: employee.designation?.title || employee.role || 'Staff',
        department: employee.dept?.name || employee.department || 'Operations',
        employmentType: employee.employmentType,
        joiningDateFormatted: formatJoiningDate(employee.joiningDate),
        tenureLabel: tenure.label,
        status: employee.status,
        siteName: employee.siteLocation?.name || null,
        siteCode: employee.siteLocation?.code || null,
      },
    });
  } catch (error) {
    console.error('QR verification endpoint error:', error);
    return NextResponse.json({ error: 'Verification service error' }, { status: 500 });
  }
}
