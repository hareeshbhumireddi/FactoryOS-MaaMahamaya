import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission, canAccessSalary } from '@/lib/permissions';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');

    // If regular Employee, they only see themselves or limited team list
    const whereClause: Prisma.EmployeeWhereInput = {
      companyId: session.companyId,
      deletedAt: null,
    };

    if (session.role === 'Employee') {
      if (!session.employeeId) {
        return NextResponse.json([], { status: 200 });
      }
      whereClause.id = session.employeeId;
    } else if (session.role === 'Department Manager' || session.role === 'Supervisor') {
      if (session.employeeId) {
        const managerEmployee = await db.employee.findUnique({
          where: { id: session.employeeId },
          select: { departmentId: true },
        });
        if (managerEmployee?.departmentId) {
          whereClause.departmentId = managerEmployee.departmentId;
        } else {
          return NextResponse.json([], { status: 200 });
        }
      } else {
        return NextResponse.json([], { status: 200 });
      }
    }

    if (departmentId && departmentId !== 'all') {
      whereClause.departmentId = departmentId;
    }

    if (status) {
      whereClause.status = status;
    }

    const employees = await db.employee.findMany({
      where: whereClause,
      include: {
        dept: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, title: true, code: true } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        reportingManager: { select: { id: true, fullName: true, employeeCode: true } },
        user: { select: { id: true, email: true, role: true, isActive: true, lastLoginAt: true } },
        attendance: {
          where: { deletedAt: null },
          select: { id: true, date: true, status: true, clockIn: true, clockOut: true },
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

    // Sanitize salary for unauthorized viewers
    const sanitized = employees.map((emp) => {
      const allowedSalary = canAccessSalary(session, emp.id);
      return {
        ...emp,
        name: emp.fullName || `${emp.firstName} ${emp.lastName}`.trim(),
        email: emp.workEmail || emp.personalEmail,
        department: emp.dept?.name || emp.department || 'Unassigned',
        role: emp.designation?.title || emp.role || emp.user?.role || null,
        basicSalary: allowedSalary ? emp.basicSalary : undefined,
        hra: allowedSalary ? emp.hra : undefined,
        grossSalary: allowedSalary ? emp.grossSalary : undefined,
        salary: allowedSalary ? emp.salary : undefined,
        bankAccountNumber: allowedSalary ? emp.bankAccountNumber : undefined,
        panNumber: allowedSalary ? emp.panNumber : undefined,
        pfNumber: allowedSalary ? emp.pfNumber : undefined,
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
    const {
      firstName,
      lastName,
      fullName: providedFullName,
      workEmail,
      personalEmail,
      phone,
      departmentId,
      designationId,
      reportingManagerId,
      shiftId,
      employmentType = 'FullTime',
      joiningDate,
      role = 'Employee',
      basicSalary = 0,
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

    const allowedForCompanyAdmin = new Set([
      'Employee',
      'Supervisor',
      'Department Manager',
      'HR Admin',
      'Company Admin',
    ]);
    if (!allowedForCompanyAdmin.has(role) && role !== 'Super Admin') {
      return NextResponse.json({ error: 'Invalid role assignment.' }, { status: 400 });
    }
    if (role === 'Super Admin' && session.role !== 'Super Admin') {
      return NextResponse.json({ error: 'Only a Super Admin can assign the Super Admin role.' }, { status: 403 });
    }
    if (session.role === 'HR Admin' && !['Employee', 'Supervisor', 'Department Manager', 'HR Admin'].includes(role)) {
      return NextResponse.json({ error: 'HR Admin cannot assign this privileged role.' }, { status: 403 });
    }
    if (session.role === 'Company Admin' && role === 'Company Admin') {
      // Company Admin may manage its own company users but cannot mint another Company Admin here.
      return NextResponse.json({ error: 'Company Admin role assignment requires a Super Admin.' }, { status: 403 });
    }
    if (!['Super Admin', 'Company Admin', 'HR Admin'].includes(session.role) && role !== 'Employee') {
      return NextResponse.json({ error: 'Role assignment is not authorized for this account.' }, { status: 403 });
    }

    const fName = (firstName || '').trim();
    const lName = (lastName || '').trim();
    const fullName = providedFullName || `${fName} ${lName}`.trim() || 'Employee';

    if (!workEmail) {
      return NextResponse.json({ error: 'Work email is required.' }, { status: 400 });
    }

    // Check duplicate email
    const existingUser = await db.user.findFirst({
      where: { email: workEmail.toLowerCase().trim() },
    });
    if (existingUser) {
      return NextResponse.json({ error: 'A user account with this email already exists.' }, { status: 400 });
    }

    // Generate unique employee code: MMA-EMP-XXX
    const count = await db.employee.count({ where: { companyId: session.companyId } });
    const employeeCode = `MMA-EMP-${String(count + 101).padStart(3, '0')}`;

    const numBasic = parseFloat(basicSalary) || 0;
    const numHra = parseFloat(hra) || 0;
    const numConv = parseFloat(conveyanceAllowance) || 0;
    const numMed = parseFloat(medicalAllowance) || 0;
    const numSpec = parseFloat(specialAllowance) || 0;
    const grossSalary = numBasic + numHra + numConv + numMed + numSpec;

    // Generate activation token
    const token = crypto.randomBytes(32).toString('hex');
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
          workEmail: workEmail.toLowerCase().trim(),
          personalEmail: personalEmail?.toLowerCase().trim() || null,
          phone: phone || null,
          departmentId: departmentId || null,
          designationId: designationId || null,
          reportingManagerId: reportingManagerId || null,
          shiftId: shiftId || null,
          employmentType,
          joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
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
