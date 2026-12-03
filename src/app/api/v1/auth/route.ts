import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { comparePasswords, createSessionToken, setSessionCookie, clearSessionCookie, getSession } from '@/lib/auth';
import { getHomeRouteForRole } from '@/lib/permissions';

// GET /api/v1/auth - Fetch active user session information
export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch user details, linked employee & company details
    const user = await db.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        employeeId: true,
        company: {
          select: {
            id: true,
            name: true,
            code: true,
            gstNumber: true,
            address: true,
          },
        },
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            fullName: true,
            employmentType: true,
            joiningDate: true,
            status: true,
            photoUrl: true,
            qrVerificationToken: true,
            departmentId: true,
            designationId: true,
            shiftId: true,
            siteLocationId: true,
            reportingManager: { select: { id: true, fullName: true, employeeCode: true } },
            dept: { select: { name: true, code: true } },
            designation: { select: { title: true } },
            shift: { select: { name: true, startTime: true, endTime: true } },
            siteLocation: { select: { id: true, name: true, code: true, geofenceRadiusMeters: true, status: true } },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.isActive === 'false') {
      return NextResponse.json({ error: 'Account is deactivated. Please contact HR or administrator.' }, { status: 403 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        employeeId: user.employeeId,
        employee: user.employee,
      },
      companyId: user.company.id,
      companyName: user.company.name,
      companyCode: user.company.code,
    });
  } catch (error) {
    console.error('Session retrieve error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/v1/auth - Sign-in endpoint
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const user = await db.user.findFirst({
      where: {
        email: email.toLowerCase().trim(),
        deletedAt: null,
      },
      include: {
        company: true,
        employee: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    if (user.isActive === 'false') {
      return NextResponse.json({ error: 'Account is deactivated. Please contact company administration.' }, { status: 403 });
    }

    if (user.accountStatus === 'Suspended') {
      return NextResponse.json({ error: 'Account is suspended. Please contact company administration.' }, { status: 403 });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json({ error: 'Account is temporarily locked. Try again later.' }, { status: 423 });
    }

    if (!user.passwordHash) {
      return NextResponse.json({ error: 'Account does not have a password configured. Please use account activation.' }, { status: 401 });
    }

    const passwordMatch = await comparePasswords(password, user.passwordHash);
    if (!passwordMatch) {
      const failedAttempts = (user.failedLoginAttempts || 0) + 1;
      await db.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: failedAttempts,
          ...(failedAttempts >= 5
            ? { lockedUntil: new Date(Date.now() + 15 * 60 * 1000), accountStatus: 'Locked' }
            : {}),
        },
      });
      await db.auditLog.create({
        data: {
          companyId: user.companyId,
          userId: user.id,
          action: 'Failed Login',
          entity: 'User',
          entityId: user.id,
          details: 'Failed password attempt for ' + email,
        },
      });
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    // Update lastLoginAt
    await db.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
        accountStatus: 'Active',
      },
    });

    // Generate JWT token
    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      companyId: user.companyId,
      employeeId: user.employeeId || undefined,
    });

    // Write audit log
    await db.auditLog.create({
      data: {
        companyId: user.companyId,
        userId: user.id,
        action: 'Login',
        entity: 'User',
        entityId: user.id,
        details: `Successful user authentication: ${user.name} (${user.role})`,
      },
    });

    const redirectUrl = getHomeRouteForRole(user.role);

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        employeeId: user.employeeId,
      },
      redirectUrl,
    });

    // Set HTTPOnly cookie
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/v1/auth - Logout endpoint
export async function DELETE(req: NextRequest) {
  const session = await getSession(req);
  const response = NextResponse.json({ success: true });
  
  if (session) {
    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: 'Logout',
        entity: 'User',
        entityId: session.userId,
        details: 'User logged out',
      },
    });
  }

  clearSessionCookie(response);
  return response;
}
