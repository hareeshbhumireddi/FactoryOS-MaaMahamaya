import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword } from '@/lib/auth';

// GET /api/v1/auth/activate?token=... - Verify activation token
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');

    if (!token) {
      return NextResponse.json({ error: 'Activation token is required' }, { status: 400 });
    }

    const invitation = await db.invitation.findUnique({
      where: { token },
      include: {
        company: { select: { name: true, code: true } },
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
    });

    if (!invitation) {
      return NextResponse.json({ error: 'Invalid activation link.' }, { status: 404 });
    }

    if (invitation.status === 'Accepted') {
      return NextResponse.json({ error: 'This account has already been activated. Please proceed to login.' }, { status: 400 });
    }

    if (new Date() > new Date(invitation.expiresAt)) {
      return NextResponse.json({ error: 'This activation link has expired. Please contact HR for a new invite.' }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      email: invitation.email,
      role: invitation.role,
      companyName: invitation.company.name,
      employeeName: invitation.employee.fullName,
      employeeCode: invitation.employee.employeeCode,
      department: invitation.employee.dept?.name || 'General',
      designation: invitation.employee.designation?.title || 'Team Member',
    });
  } catch (error) {
    console.error('Verify activation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/v1/auth/activate - Activate account with chosen password
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json({ error: 'Token and password are required' }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters long.' }, { status: 400 });
    }

    const invitation = await db.invitation.findUnique({
      where: { token },
      include: {
        employee: true,
      },
    });

    if (!invitation) {
      return NextResponse.json({ error: 'Invalid activation link.' }, { status: 404 });
    }

    if (invitation.status === 'Accepted') {
      return NextResponse.json({ error: 'This account is already activated.' }, { status: 400 });
    }

    if (new Date() > new Date(invitation.expiresAt)) {
      return NextResponse.json({ error: 'Activation link has expired. Please contact HR.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);

    // Update or create linked User record and mark Invitation accepted
    await db.$transaction(async (tx) => {
      // Find or create User
      let user = await tx.user.findFirst({
        where: { email: invitation.email.toLowerCase().trim() },
      });

      if (user) {
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            passwordHash,
            isActive: 'true',
            role: invitation.role,
            employeeId: invitation.employeeId,
          },
        });
      } else {
        user = await tx.user.create({
          data: {
            companyId: invitation.companyId,
            employeeId: invitation.employeeId,
            email: invitation.email.toLowerCase().trim(),
            passwordHash,
            name: invitation.employee.fullName,
            role: invitation.role,
            isActive: 'true',
          },
        });
      }

      // Mark invitation accepted
      await tx.invitation.update({
        where: { id: invitation.id },
        data: {
          status: 'Accepted',
          acceptedAt: new Date(),
        },
      });

      // Update employee status to Active if it was pending
      await tx.employee.update({
        where: { id: invitation.employeeId },
        data: {
          status: 'Active',
        },
      });

      // Audit log
      await tx.auditLog.create({
        data: {
          companyId: invitation.companyId,
          userId: user.id,
          action: 'Activate Account',
          entity: 'User',
          entityId: user.id,
          details: `Account activated for ${invitation.employee.fullName} (${invitation.role})`,
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: 'Account activated successfully. You can now log in.',
    });
  } catch (error) {
    console.error('Activation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
