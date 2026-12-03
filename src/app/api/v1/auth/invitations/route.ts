import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { sendTransactionalEmail } from '@/lib/email';
import crypto from 'crypto';

// GET /api/v1/auth/invitations - List all employee invitations
export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.role, 'employees:manage') && !['Super Admin', 'Company Admin', 'HR Admin'].includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const invitations = await db.invitation.findMany({
      where: { companyId: session.companyId },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            workEmail: true,
            dept: { select: { name: true } },
            designation: { select: { title: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ invitations });
  } catch (error) {
    console.error('Fetch invitations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/v1/auth/invitations - Create or re-issue an invitation for an employee
export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.role, 'employees:manage') && !['Super Admin', 'Company Admin', 'HR Admin'].includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { employeeId, email, role = 'Employee' } = body;

    if (!employeeId || !email) {
      return NextResponse.json({ error: 'Employee ID and email are required.' }, { status: 400 });
    }

    const employee = await db.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee || employee.companyId !== session.companyId) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    // Generate secure random token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // Revoke previous pending invitations for this employee
    await db.invitation.updateMany({
      where: {
        employeeId,
        status: 'Pending',
      },
      data: {
        status: 'Revoked',
      },
    });

    const invitation = await db.invitation.create({
      data: {
        companyId: session.companyId,
        employeeId,
        email: email.toLowerCase().trim(),
        role,
        token,
        status: 'Pending',
        expiresAt,
        createdById: session.userId,
      },
    });

    // In local / demo mode, return the full direct activation URL
    const activationUrl = `/activate?token=${token}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const emailResult = await sendTransactionalEmail({
      to: email.toLowerCase().trim(),
      subject: 'Activate Your FactoryOS Account',
      text: `Hello ${employee.fullName}, activate your FactoryOS account (${role}) at ${appUrl}${activationUrl}`,
      html: `<p>Hello <strong>${employee.fullName}</strong>,</p><p>Please activate your FactoryOS account (${role}) using <a href="${appUrl}${activationUrl}">this link</a>.</p>`,
    });

    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: 'Create Invitation',
        entity: 'Invitation',
        entityId: invitation.id,
        details: `Created activation invite for ${employee.fullName} (${email}, role: ${role})`,
      },
    });

    return NextResponse.json({
      success: true,
      invitation: {
        id: invitation.id,
        token: invitation.token,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        status: invitation.status,
      },
      activationUrl,
      emailSent: emailResult.sent,
      emailConfigured: emailResult.configured,
      message: emailResult.sent
        ? 'Invitation generated and activation email dispatched.'
        : 'Invitation generated. Email provider is not configured; share the activation link directly.',
    });
  } catch (error) {
    console.error('Create invitation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
