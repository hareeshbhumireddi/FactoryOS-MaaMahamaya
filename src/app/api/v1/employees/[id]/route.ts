import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { canAccessSalary } from '@/lib/permissions';
import {
  HR_COMPANY_ADMIN_ROLES,
  canAccessScopedEmployeeRecord,
  getRequesterEmployeeScope,
  sanitizeAuditDetails,
} from '@/lib/hrms-access';
import {
  calculateServiceDuration,
  EMPLOYEE_DOCUMENT_CATEGORIES,
  formatJoiningDate,
  toCalendarDateParts,
} from '@/lib/employee-lifecycle';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const isAdminOrHr = HR_COMPANY_ADMIN_ROLES.has(session.role);
    const isSelf = Boolean(session.employeeId && session.employeeId === id);
    const isManagerOrSupervisor = ['Department Manager', 'Supervisor'].includes(session.role);

    if (!isAdminOrHr && !isSelf && !isManagerOrSupervisor) {
      return NextResponse.json({ error: 'Forbidden: You cannot view this employee profile.' }, { status: 403 });
    }

    const requesterScope = !isAdminOrHr && !isSelf && isManagerOrSupervisor
      ? await getRequesterEmployeeScope(session)
      : null;

    if (!isAdminOrHr && !isSelf && isManagerOrSupervisor) {
      if (!requesterScope?.departmentId) {
        return NextResponse.json({ error: 'Forbidden: Department scope is missing.' }, { status: 403 });
      }
      if (session.role === 'Supervisor' && !requesterScope.siteLocationId) {
        return NextResponse.json({ error: 'Forbidden: Supervisor site scope is missing.' }, { status: 403 });
      }
    }

    const employee = await db.employee.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
      include: {
        company: { select: { id: true, name: true, code: true, plantLocation: true, industryType: true } },
        dept: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, title: true, code: true, level: true } },
        reportingManager: { select: { id: true, fullName: true, employeeCode: true } },
        shift: { select: { id: true, name: true, code: true, startTime: true, endTime: true, isOvernight: true } },
        siteLocation: {
          select: {
            id: true,
            name: true,
            code: true,
            address: true,
            geofenceRadiusMeters: true,
            status: true,
          },
        },
        user: { select: { id: true, email: true, role: true, isActive: true, lastLoginAt: true } },
        attendance: {
          where: { deletedAt: null },
          orderBy: { date: 'desc' },
          take: 60,
          include: {
            shift: { select: { name: true } },
            siteLocation: { select: { name: true, code: true } },
          },
        },
        leaveBalances: {
          where: { year: new Date().getFullYear() },
          include: { leaveType: { select: { name: true, code: true } } },
        },
        leaveRequests: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { leaveType: { select: { name: true, code: true } } },
        },
        documents: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            category: true,
            title: true,
            description: true,
            originalName: true,
            mimeType: true,
            sizeBytes: true,
            verificationStatus: true,
            verifiedAt: true,
            verificationNotes: true,
            expiryDate: true,
            isConfidential: true,
            version: true,
            createdAt: true,
            uploadedBy: { select: { name: true, role: true } },
            verifiedBy: { select: { name: true, role: true } },
          },
        },
      },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const accessCheck = canAccessScopedEmployeeRecord({
      session,
      requesterScope,
      targetEmployeeId: employee.id,
      targetDepartmentId: employee.departmentId,
      targetSiteLocationId: employee.siteLocationId,
    });
    if (!accessCheck.allowed) {
      return NextResponse.json({ error: accessCheck.reason }, { status: 403 });
    }

    // Ensure QR verification token exists (non-predictable cryptographic token)
    let qrToken = employee.qrVerificationToken;
    if (!qrToken) {
      qrToken = crypto.randomBytes(24).toString('base64url');
      await db.employee.update({
        where: { id: employee.id },
        data: { qrVerificationToken: qrToken },
      });
    }

    const allowedSalary = canAccessSalary(session, employee.id);
    const allowedConfidentialDocs = isAdminOrHr || isSelf;
    const allowedDocuments = isAdminOrHr || isSelf || session.role === 'Department Manager';
    const allowedAuditHistory = isAdminOrHr || isSelf;

    const payslips = allowedSalary
      ? await db.payslip.findMany({
          where: { companyId: session.companyId, employeeId: employee.id },
          orderBy: [{ year: 'desc' }, { month: 'desc' }],
          take: 12,
        })
      : [];

    const auditHistory = allowedAuditHistory
      ? await db.auditLog.findMany({
          where: {
            companyId: session.companyId,
            OR: [
              { entity: 'Employee', entityId: employee.id },
              { entity: 'EmployeeDocument', details: { contains: employee.id } },
              { entity: 'Attendance', details: { contains: employee.id } },
            ],
          },
          orderBy: { createdAt: 'desc' },
          take: 30,
          include: { user: { select: { name: true, role: true } } },
        })
      : [];

    const rawAttendanceAuditLogs = (isAdminOrHr || isSelf || isManagerOrSupervisor)
      ? await db.attendanceAuditLog.findMany({
          where: { companyId: session.companyId, employeeId: employee.id },
          orderBy: { createdAt: 'desc' },
          take: 30,
        })
      : [];

    const attendanceAuditLogs = rawAttendanceAuditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      reason: sanitizeAuditDetails(log.reason, { isAdminOrHr }),
      approvalDetails: sanitizeAuditDetails(log.approvalDetails, { isAdminOrHr }),
      verificationStatus: log.verificationStatus,
      modifiedByName: log.modifiedByName,
      modifiedByRole: log.modifiedByRole,
      createdAt: log.createdAt,
    }));

    const visibleDocs = !allowedDocuments
      ? []
      : employee.documents
          .filter((doc) => allowedConfidentialDocs || !doc.isConfidential)
          .map((doc) =>
            allowedConfidentialDocs
              ? doc
              : {
                  id: doc.id,
                  category: doc.category,
                  title: doc.title,
                  verificationStatus: doc.verificationStatus,
                  expiryDate: doc.expiryDate,
                  isConfidential: doc.isConfidential,
                  version: doc.version,
                  createdAt: doc.createdAt,
                },
          );
    const uploadedCategories = new Set(
      (allowedConfidentialDocs ? employee.documents : visibleDocs).map((d) => d.category),
    );
    const recommendedMissing = !allowedDocuments
      ? []
      : EMPLOYEE_DOCUMENT_CATEGORIES.filter(
          (c) =>
            c.recommendedForOnboarding &&
            (!c.isConfidential || allowedConfidentialDocs) &&
            !uploadedCategories.has(c.key),
        ).map((c) => ({ key: c.key, label: c.label }));

    const tenure = calculateServiceDuration(employee.joiningDate);

    return NextResponse.json({
      id: employee.id,
      employeeCode: employee.employeeCode,
      firstName: employee.firstName,
      lastName: employee.lastName,
      fullName: employee.fullName,
      workEmail: employee.workEmail,
      personalEmail: allowedConfidentialDocs ? employee.personalEmail : undefined,
      phone: employee.phone,
      departmentId: employee.departmentId,
      department: employee.dept?.name || employee.department || 'Operations',
      designationId: employee.designationId,
      designation: employee.designation?.title || employee.role || 'Staff',
      systemRole: employee.user?.role || employee.role || 'Employee',
      employmentType: employee.employmentType,
      status: employee.status,
      joiningDate: employee.joiningDate,
      joiningDateFormatted: formatJoiningDate(employee.joiningDate),
      serviceDuration: tenure,
      reportingManager: employee.reportingManager,
      shift: employee.shift,
      siteLocation: employee.siteLocation,
      photoUrl: employee.photoUrl,
      qrVerificationToken: (isAdminOrHr || isSelf) ? qrToken : null,
      company: employee.company,
      user: employee.user,
      permissions: {
        canEditProfile: isAdminOrHr,
        canViewSalary: allowedSalary,
        canViewDocuments: allowedDocuments,
        canViewConfidentialDocs: allowedConfidentialDocs,
        canVerifyDocs: isAdminOrHr,
        canUploadDocs: isAdminOrHr || isSelf,
        canViewAuditHistory: allowedAuditHistory,
      },
      // Restricted financial & personal compliance identifiers
      salaryDetails: allowedSalary
        ? {
            basicSalary: employee.basicSalary,
            hra: employee.hra,
            conveyanceAllowance: employee.conveyanceAllowance,
            medicalAllowance: employee.medicalAllowance,
            specialAllowance: employee.specialAllowance,
            grossSalary: employee.grossSalary,
            bankName: employee.bankName,
            bankAccountNumber: employee.bankAccountNumber,
            bankIfsc: employee.bankIfsc,
            panNumber: employee.panNumber,
            pfNumber: employee.pfNumber,
            esiNumber: employee.esiNumber,
          }
        : null,
      payslips,
      attendance: employee.attendance,
      attendanceAuditLogs,
      leaveBalances: employee.leaveBalances,
      leaveRequests: employee.leaveRequests,
      documents: visibleDocs,
      recommendedMissingDocuments: recommendedMissing,
      auditHistory,
    });
  } catch (error) {
    console.error('Employee profile GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!HR_COMPANY_ADMIN_ROLES.has(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Only HR or Company Administrators can modify employee lifecycle profiles.' }, { status: 403 });
    }

    const { id } = await context.params;
    const existing = await db.employee.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const body = await req.json();

    // Never allow manual editing of calculated experience duration
    if (
      body.experience !== undefined ||
      body.yearsOfService !== undefined ||
      body.experienceYears !== undefined ||
      body.serviceDuration !== undefined
    ) {
      return NextResponse.json(
        { error: 'Experience duration is dynamically calculated from joining date and cannot be manually edited.' },
        { status: 400 },
      );
    }

    const updateData: Record<string, unknown> = {};

    if (typeof body.firstName === 'string' && body.firstName.trim()) {
      updateData.firstName = body.firstName.trim();
    }
    if (typeof body.lastName === 'string') {
      updateData.lastName = body.lastName.trim();
    }
    if (typeof body.fullName === 'string' && body.fullName.trim()) {
      updateData.fullName = body.fullName.trim();
    } else if (updateData.firstName || updateData.lastName !== undefined) {
      updateData.fullName = `${updateData.firstName || existing.firstName} ${updateData.lastName ?? existing.lastName}`.trim();
    }

    if (body.phone !== undefined) updateData.phone = body.phone || null;
    if (body.employmentType !== undefined) {
      if (!['FullTime', 'Contract', 'Intern', 'Probation', 'PartTime'].includes(body.employmentType)) {
        return NextResponse.json({ error: 'Invalid employment type.' }, { status: 400 });
      }
      updateData.employmentType = body.employmentType;
    }

    if (body.status !== undefined) {
      if (!['Active', 'Inactive', 'OnLeave', 'Terminated', 'Resigned'].includes(body.status)) {
        return NextResponse.json({ error: 'Invalid employee status.' }, { status: 400 });
      }
      updateData.status = body.status;
    }

    if (body.joiningDate !== undefined) {
      const parts = toCalendarDateParts(body.joiningDate);
      if (!parts) {
        return NextResponse.json({ error: 'Invalid joining date format. Use YYYY-MM-DD.' }, { status: 400 });
      }
      const parsedJoining = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0));
      updateData.joiningDate = parsedJoining;
    }

    if (body.departmentId !== undefined) {
      if (body.departmentId) {
        const dept = await db.department.findFirst({
          where: { id: body.departmentId, companyId: session.companyId, deletedAt: null },
        });
        if (!dept) return NextResponse.json({ error: 'Department not found.' }, { status: 400 });
        updateData.departmentId = dept.id;
        updateData.department = dept.name;
      } else {
        updateData.departmentId = null;
      }
    }

    if (body.designationId !== undefined) {
      if (body.designationId) {
        const desig = await db.designation.findFirst({
          where: { id: body.designationId, companyId: session.companyId, deletedAt: null },
        });
        if (!desig) return NextResponse.json({ error: 'Designation not found.' }, { status: 400 });
        updateData.designationId = desig.id;
      } else {
        updateData.designationId = null;
      }
    }

    if (body.reportingManagerId !== undefined) {
      if (body.reportingManagerId === existing.id) {
        return NextResponse.json({ error: 'Employee cannot be their own reporting manager.' }, { status: 400 });
      }
      if (body.reportingManagerId) {
        const mgr = await db.employee.findFirst({
          where: { id: body.reportingManagerId, companyId: session.companyId, deletedAt: null },
        });
        if (!mgr) return NextResponse.json({ error: 'Reporting manager not found.' }, { status: 400 });
        updateData.reportingManagerId = mgr.id;
      } else {
        updateData.reportingManagerId = null;
      }
    }

    if (body.shiftId !== undefined) {
      if (body.shiftId) {
        const shift = await db.shift.findFirst({
          where: { id: body.shiftId, companyId: session.companyId, deletedAt: null },
        });
        if (!shift) return NextResponse.json({ error: 'Shift not found.' }, { status: 400 });
        updateData.shiftId = shift.id;
      } else {
        updateData.shiftId = null;
      }
    }

    if (body.siteLocationId !== undefined) {
      if (body.siteLocationId) {
        const site = await db.siteLocation.findFirst({
          where: { id: body.siteLocationId, companyId: session.companyId, deletedAt: null },
        });
        if (!site) return NextResponse.json({ error: 'Site location not found.' }, { status: 400 });
        updateData.siteLocationId = site.id;
      } else {
        updateData.siteLocationId = null;
      }
    }

    if (body.rotateQrToken === true) {
      updateData.qrVerificationToken = crypto.randomBytes(24).toString('base64url');
      updateData.qrVerificationUpdatedAt = new Date();
    }

    if (body.qrExpiresInDays !== undefined) {
      if (body.qrExpiresInDays === null || body.qrExpiresInDays === '') {
        updateData.qrVerificationExpiresAt = null;
      } else {
        const days = Number(body.qrExpiresInDays);
        if (!Number.isFinite(days) || days < 1 || days > 3650) {
          return NextResponse.json({ error: 'QR expiry must be between 1 and 3650 days.' }, { status: 400 });
        }
        updateData.qrVerificationExpiresAt = new Date(Date.now() + days * 86_400_000);
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id: existing.id },
        data: updateData,
      });

      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: body.rotateQrToken ? 'Digital ID QR Token Rotated' : 'Employee Profile Updated',
          entity: 'Employee',
          entityId: emp.id,
          details: `Updated fields [${Object.keys(updateData).join(', ')}] for ${emp.fullName} (${emp.employeeCode})`,
        },
      });

      return emp;
    });

    return NextResponse.json({
      success: true,
      employee: updated,
      serviceDuration: calculateServiceDuration(updated.joiningDate),
    });
  } catch (error) {
    console.error('Employee profile PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
