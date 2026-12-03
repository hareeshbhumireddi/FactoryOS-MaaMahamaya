import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission, canAccessSalary } from '@/lib/permissions';
import { getRequesterEmployeeScope, isHrOrAdminRole } from '@/lib/hrms-access';
import {
  calculateServiceDuration,
  formatJoiningDate,
  toCalendarDateParts,
} from '@/lib/employee-lifecycle';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedDepartmentId = searchParams.get('departmentId');
    const requestedSiteId = searchParams.get('siteLocationId');
    const status = searchParams.get('status');
    const search = searchParams.get('search')?.trim();
    const limitParam = searchParams.get('limit');
    const pageParam = searchParams.get('page');

    const isHrOrAdmin = isHrOrAdminRole(session.role);
    const andFilters: Prisma.EmployeeWhereInput[] = [
      { companyId: session.companyId, deletedAt: null },
    ];

    if (session.role === 'Employee') {
      if (
        (requestedDepartmentId && requestedDepartmentId !== 'all') ||
        (requestedSiteId && requestedSiteId !== 'all')
      ) {
        return NextResponse.json({ error: 'Forbidden: Employees cannot query department or site rosters.' }, { status: 403 });
      }
      if (!session.employeeId) {
        return NextResponse.json([], { status: 200 });
      }
      andFilters.push({ id: session.employeeId });
    } else if (session.role === 'Department Manager' || session.role === 'Supervisor') {
      const scope = await getRequesterEmployeeScope(session);
      if (!scope?.departmentId) {
        return NextResponse.json([], { status: 200 });
      }
      if (
        requestedDepartmentId &&
        requestedDepartmentId !== 'all' &&
        requestedDepartmentId !== scope.departmentId
      ) {
        return NextResponse.json(
          { error: 'Forbidden: You cannot filter or access employees outside your authorized department.' },
          { status: 403 },
        );
      }
      andFilters.push({ departmentId: scope.departmentId });

      if (session.role === 'Supervisor') {
        if (!scope.siteLocationId) {
          return NextResponse.json([], { status: 200 });
        }
        if (
          requestedSiteId &&
          requestedSiteId !== 'all' &&
          requestedSiteId !== scope.siteLocationId
        ) {
          return NextResponse.json(
            { error: 'Forbidden: Supervisors cannot filter or access employees outside their assigned site.' },
            { status: 403 },
          );
        }
        andFilters.push({ siteLocationId: scope.siteLocationId });
      } else if (requestedSiteId && requestedSiteId !== 'all') {
        andFilters.push({ siteLocationId: requestedSiteId });
      }
    } else if (isHrOrAdmin) {
      if (requestedDepartmentId && requestedDepartmentId !== 'all') {
        andFilters.push({ departmentId: requestedDepartmentId });
      }
      if (requestedSiteId && requestedSiteId !== 'all') {
        andFilters.push({ siteLocationId: requestedSiteId });
      }
    } else {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (status && status !== 'all') {
      andFilters.push({ status });
    }

    if (search) {
      andFilters.push({
        OR: [
          { fullName: { contains: search } },
          { employeeCode: { contains: search } },
          { workEmail: { contains: search } },
        ],
      });
    }

    const parsedLimit = limitParam ? Math.min(200, Math.max(1, Number(limitParam) || 50)) : undefined;
    const parsedPage = pageParam ? Math.max(1, Number(pageParam) || 1) : 1;

    const employees = await db.employee.findMany({
      where: { AND: andFilters },
      ...(parsedLimit ? { take: parsedLimit, skip: (parsedPage - 1) * parsedLimit } : {}),
      include: {
        dept: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, title: true, code: true } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        siteLocation: { select: { id: true, name: true, code: true, geofenceRadiusMeters: true, status: true } },
        reportingManager: { select: { id: true, fullName: true, employeeCode: true } },
        user: { select: { id: true, email: true, role: true, isActive: true, lastLoginAt: true } },
        attendance: {
          where: { deletedAt: null },
          select: { id: true, date: true, status: true, verificationStatus: true, clockIn: true, clockOut: true },
          orderBy: { date: 'desc' },
        },
        invitations: {
          where: { status: 'Pending' },
          take: 1,
          select: { id: true, status: true, expiresAt: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Explicit allowlisted DTO — never spread raw Prisma Employee records or expose banking/PII columns
    const sanitized = employees.map((emp) => {
      const allowedSalary = canAccessSalary(session, emp.id);
      const isSelf = session.employeeId === emp.id;
      const serviceDuration = calculateServiceDuration(emp.joiningDate);
      return {
        id: emp.id,
        companyId: emp.companyId,
        employeeCode: emp.employeeCode,
        firstName: emp.firstName,
        lastName: emp.lastName,
        fullName: emp.fullName,
        name: emp.fullName || `${emp.firstName} ${emp.lastName}`.trim(),
        workEmail: emp.workEmail,
        email: emp.workEmail || (isHrOrAdmin || isSelf ? emp.personalEmail : null),
        phone: emp.phone,
        departmentId: emp.departmentId,
        department: emp.dept?.name || emp.department || 'Unassigned',
        designationId: emp.designationId,
        designation: emp.designation,
        role: emp.designation?.title || emp.role || emp.user?.role || null,
        systemRole: emp.user?.role || emp.role || 'Employee',
        employmentType: emp.employmentType,
        status: emp.status,
        joiningDate: emp.joiningDate,
        joiningDateFormatted: formatJoiningDate(emp.joiningDate),
        serviceDuration,
        photoUrl: emp.photoUrl,
        dept: emp.dept,
        shift: emp.shift,
        siteLocation: emp.siteLocation,
        reportingManager: emp.reportingManager,
        user: emp.user,
        attendance: emp.attendance,
        invitations: isHrOrAdmin ? emp.invitations : [],
        qrVerificationToken: (isHrOrAdmin || isSelf) ? emp.qrVerificationToken : undefined,
        ...(allowedSalary
          ? {
              basicSalary: emp.basicSalary,
              hra: emp.hra,
              grossSalary: emp.grossSalary,
              salary: emp.salary,
            }
          : {}),
      };
    });

    return NextResponse.json(sanitized);
  } catch (error) {
    console.error('Employees fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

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

    if (
      body.experience !== undefined ||
      body.yearsOfService !== undefined ||
      body.experienceYears !== undefined
    ) {
      return NextResponse.json(
        { error: 'Experience duration is calculated dynamically from joiningDate and cannot be manually entered.' },
        { status: 400 },
      );
    }

    const {
      firstName,
      lastName,
      fullName: providedFullName,
      name: legacyName,
      workEmail: providedWorkEmail,
      email: legacyEmail,
      personalEmail,
      phone,
      departmentId: providedDepartmentId,
      department: departmentName,
      designationId: providedDesignationId,
      designationTitle,
      reportingManagerId,
      shiftId: providedShiftId,
      siteLocationId: providedSiteLocationId,
      employmentType = 'FullTime',
      joiningDate,
      role: requestedRole = 'Employee',
      basicSalary: providedBasicSalary = 0,
      salary: legacySalary,
      hra = 0,
      conveyanceAllowance = 0,
      medicalAllowance = 0,
      specialAllowance = 0,
      pfApplicable = true,
      pfNumber,
      esiApplicable = true,
      esiNumber,
      panNumber,
      bankAccountNumber,
      bankIfsc,
      bankName,
    } = body;

    const allowedSystemRoles = new Set([
      'Employee',
      'Supervisor',
      'Department Manager',
      'HR Admin',
      'Company Admin',
      'Super Admin',
    ]);
    // Support quick-add job title passed in `role` from directory modal when not a system role
    const role = allowedSystemRoles.has(requestedRole) ? requestedRole : 'Employee';
    const jobTitle = allowedSystemRoles.has(requestedRole) ? designationTitle : (designationTitle || requestedRole);

    if (role === 'Super Admin' && session.role !== 'Super Admin') {
      return NextResponse.json({ error: 'Only a Super Admin can assign the Super Admin role.' }, { status: 403 });
    }
    if (session.role === 'HR Admin' && !['Employee', 'Supervisor', 'Department Manager', 'HR Admin'].includes(role)) {
      return NextResponse.json({ error: 'HR Admin cannot assign this privileged role.' }, { status: 403 });
    }
    if (session.role === 'Company Admin' && role === 'Company Admin') {
      return NextResponse.json({ error: 'Company Admin role assignment requires a Super Admin.' }, { status: 403 });
    }
    if (!['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin'].includes(session.role) && role !== 'Employee') {
      return NextResponse.json({ error: 'Role assignment is not authorized for this account.' }, { status: 403 });
    }

    const combinedName = (providedFullName || legacyName || '').trim();
    const splitParts = combinedName ? combinedName.split(/\s+/) : [];
    const fName = (firstName || splitParts[0] || '').trim();
    const lName = (lastName || splitParts.slice(1).join(' ') || '').trim();
    const fullName = combinedName || `${fName} ${lName}`.trim() || 'Employee';
    const workEmail = (providedWorkEmail || legacyEmail || '').trim();

    if (!workEmail) {
      return NextResponse.json({ error: 'Work email is required.' }, { status: 400 });
    }

    // Validate joining date
    let parsedJoiningDate = new Date();
    if (joiningDate) {
      const dateParts = toCalendarDateParts(joiningDate);
      if (!dateParts) {
        return NextResponse.json({ error: 'Invalid joining date format. Use YYYY-MM-DD.' }, { status: 400 });
      }
      parsedJoiningDate = new Date(Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day, 0, 0, 0));
    }

    // Check duplicate email
    const existingUser = await db.user.findFirst({
      where: { email: workEmail.toLowerCase() },
    });
    if (existingUser) {
      return NextResponse.json({ error: 'A user account with this email already exists.' }, { status: 400 });
    }

    // Resolve departmentId if department name was passed
    let resolvedDepartmentId: string | null = providedDepartmentId || null;
    if (!resolvedDepartmentId && departmentName) {
      const matchedDept = await db.department.findFirst({
        where: {
          companyId: session.companyId,
          deletedAt: null,
          OR: [{ name: departmentName }, { code: departmentName.toUpperCase() }],
        },
        select: { id: true },
      });
      resolvedDepartmentId = matchedDept?.id || null;
    }

    // Resolve default siteLocationId if not explicitly passed null
    let resolvedSiteLocationId: string | null = providedSiteLocationId === null ? null : (providedSiteLocationId || null);
    if (providedSiteLocationId === undefined) {
      const defaultSite = await db.siteLocation.findFirst({
        where: { companyId: session.companyId, status: 'Active', deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      resolvedSiteLocationId = defaultSite?.id || null;
    } else if (resolvedSiteLocationId) {
      const validSite = await db.siteLocation.findFirst({
        where: { id: resolvedSiteLocationId, companyId: session.companyId, deletedAt: null },
        select: { id: true },
      });
      if (!validSite) {
        return NextResponse.json({ error: 'Selected work site was not found.' }, { status: 400 });
      }
    }

    // Resolve default shift if not specified
    let resolvedShiftId: string | null = providedShiftId || null;
    if (providedShiftId === undefined) {
      const defaultShift = await db.shift.findFirst({
        where: { companyId: session.companyId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      resolvedShiftId = defaultShift?.id || null;
    }

    // Generate unique employee code: MMA-EMP-XXX
    const count = await db.employee.count({ where: { companyId: session.companyId } });
    const employeeCode = `MMA-EMP-${String(count + 101).padStart(3, '0')}`;

    const basicSalary = providedBasicSalary || legacySalary || 0;
    const numBasic = parseFloat(basicSalary) || 0;
    const numHra = parseFloat(hra) || 0;
    const numConv = parseFloat(conveyanceAllowance) || 0;
    const numMed = parseFloat(medicalAllowance) || 0;
    const numSpec = parseFloat(specialAllowance) || 0;
    const grossSalary = numBasic + numHra + numConv + numMed + numSpec;

    // Generate activation token & non-predictable QR verification token
    const token = crypto.randomBytes(32).toString('hex');
    const qrVerificationToken = crypto.randomBytes(24).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const result = await db.$transaction(async (tx) => {
      // 1. Create Employee
      const employee = await tx.employee.create({
        data: {
          companyId: session.companyId,
          employeeCode,
          firstName: fName || fullName,
          lastName: lName,
          fullName,
          workEmail: workEmail.toLowerCase(),
          personalEmail: personalEmail?.toLowerCase().trim() || null,
          phone: phone || null,
          departmentId: resolvedDepartmentId,
          department: departmentName || null,
          designationId: providedDesignationId || null,
          role: jobTitle || role,
          reportingManagerId: reportingManagerId || null,
          shiftId: resolvedShiftId,
          siteLocationId: resolvedSiteLocationId,
          employmentType,
          joiningDate: parsedJoiningDate,
          qrVerificationToken,
          qrVerificationUpdatedAt: new Date(),
          status: 'Active',
          basicSalary: numBasic,
          hra: numHra,
          conveyanceAllowance: numConv,
          medicalAllowance: numMed,
          specialAllowance: numSpec,
          grossSalary,
          salary: grossSalary,
          pfApplicable: Boolean(pfApplicable),
          pfNumber: pfNumber || null,
          esiApplicable: Boolean(esiApplicable),
          esiNumber: esiNumber || null,
          panNumber: panNumber || null,
          bankAccountNumber: bankAccountNumber || null,
          bankIfsc: bankIfsc || null,
          bankName: bankName || null,
        },
      });

      // 2. Create linked User with Pending state
      const user = await tx.user.create({
        data: {
          companyId: session.companyId,
          employeeId: employee.id,
          name: fullName,
          email: workEmail.toLowerCase().trim(),
          role,
          isActive: 'true',
        },
      });

      // 3. Create single-use activation invitation
      const invitation = await tx.invitation.create({
        data: {
          companyId: session.companyId,
          employeeId: employee.id,
          email: workEmail.toLowerCase().trim(),
          role,
          token,
          status: 'Pending',
          expiresAt,
          createdById: session.userId,
        },
      });

      // 4. Initialize standard leave balances (CL, SL, EL)
      const leaveTypes = await tx.leaveType.findMany({
        where: { companyId: session.companyId },
      });

      for (const lt of leaveTypes) {
        await tx.leaveBalance.create({
          data: {
            companyId: session.companyId,
            employeeId: employee.id,
            leaveTypeId: lt.id,
            year: new Date().getFullYear(),
            totalAllocated: lt.annualQuota,
            remaining: lt.annualQuota,
            used: 0,
            pending: 0,
          },
        });
      }

      // 5. Audit log
      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Register Employee',
          entity: 'Employee',
          entityId: employee.id,
          details: `Registered ${fullName} (${employeeCode}), role: ${role}`,
        },
      });

      return { employee, user, invitation };
    });

    const activationUrl = `/activate?token=${token}`;

    return NextResponse.json({
      success: true,
      employee: result.employee,
      user: {
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
      },
      invitation: {
        id: result.invitation.id,
        token: result.invitation.token,
        expiresAt: result.invitation.expiresAt,
      },
      activationUrl,
      message: 'Employee registered and invitation created successfully.',
    }, { status: 201 });
  } catch (error) {
    console.error('Create employee error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
