import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import {
  CORRECTION_APPROVER_ROLES,
  canAccessScopedEmployeeRecord,
  getRequesterEmployeeScope,
  isHrOrAdminRole,
  sanitizeAuditDetails,
} from '@/lib/hrms-access';
import {
  evaluateCheckInSecurity,
  evaluateCheckOutSecurity,
} from '@/lib/geofence';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const targetEmployeeId = searchParams.get('employeeId') || session.employeeId;
    const isDepartmentView = searchParams.get('departmentView') === 'true';
    const monthValue = searchParams.get('month');
    const yearValue = searchParams.get('year');
    if ((monthValue && !yearValue) || (!monthValue && yearValue)) {
      return NextResponse.json({ error: 'Month and year must be supplied together.' }, { status: 400 });
    }

    const requestedMonth = monthValue ? Number(monthValue) : new Date().getMonth() + 1;
    const requestedYear = yearValue ? Number(yearValue) : new Date().getFullYear();
    if (
      !Number.isInteger(requestedMonth) ||
      requestedMonth < 1 ||
      requestedMonth > 12 ||
      !Number.isInteger(requestedYear) ||
      requestedYear < 2000 ||
      requestedYear > new Date().getFullYear() + 1
    ) {
      return NextResponse.json({ error: 'A valid month and year are required.' }, { status: 400 });
    }
    const periodStart = new Date(requestedYear, requestedMonth - 1, 1);
    const periodEnd = new Date(requestedYear, requestedMonth, 1);

    // Department / Plant Oversight view for Manager, Supervisor, HR, Admin
    if (
      isDepartmentView &&
      ['Department Manager', 'Supervisor', 'HR Admin', 'Company Admin', 'Super Admin', 'Owner', 'Admin'].includes(session.role)
    ) {
      const isDeptScoped = ['Department Manager', 'Supervisor'].includes(session.role);
      const requesterScope = isDeptScoped ? await getRequesterEmployeeScope(session) : null;

      if (isDeptScoped && !requesterScope?.departmentId) {
        return NextResponse.json({ error: 'Department access is not configured for this account.' }, { status: 403 });
      }
      if (session.role === 'Supervisor' && !requesterScope?.siteLocationId) {
        return NextResponse.json({ error: 'Site location access is not configured for this supervisor.' }, { status: 403 });
      }

      const employeeScopeFilter = {
        companyId: session.companyId,
        ...(isDeptScoped && requesterScope?.departmentId ? { departmentId: requesterScope.departmentId } : {}),
        ...(session.role === 'Supervisor' && requesterScope?.siteLocationId
          ? { siteLocationId: requesterScope.siteLocationId }
          : {}),
      };

      const attendanceList = await db.attendance.findMany({
        where: {
          employee: employeeScopeFilter,
          date: { gte: periodStart, lt: periodEnd },
          deletedAt: null,
        },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              departmentId: true,
              siteLocationId: true,
              dept: { select: { name: true } },
              shift: { select: { name: true, startTime: true, endTime: true } },
              siteLocation: { select: { name: true, code: true } },
            },
          },
          shift: true,
          siteLocation: { select: { id: true, name: true, code: true, geofenceRadiusMeters: true } },
        },
        orderBy: [{ date: 'desc' }, { clockIn: 'desc' }],
      });

      const corrections = await db.attendanceCorrection.findMany({
        where: {
          companyId: session.companyId,
          employee: isDeptScoped && requesterScope?.departmentId
            ? {
                departmentId: requesterScope.departmentId,
                ...(session.role === 'Supervisor' && requesterScope?.siteLocationId
                  ? { siteLocationId: requesterScope.siteLocationId }
                  : {}),
              }
            : undefined,
        },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              dept: { select: { name: true } },
              siteLocation: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });

      const auditLogs = await db.attendanceAuditLog.findMany({
        where: {
          companyId: session.companyId,
          ...(isDeptScoped && requesterScope?.departmentId
            ? {
                employee: {
                  departmentId: requesterScope.departmentId,
                  ...(session.role === 'Supervisor' && requesterScope.siteLocationId
                    ? { siteLocationId: requesterScope.siteLocationId }
                    : {}),
                },
              }
            : {}),
        },
        include: {
          employee: { select: { fullName: true, employeeCode: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });

      const sanitizedLogs = auditLogs.map((log) => ({
        ...log,
        reason: sanitizeAuditDetails(log.reason, { isAdminOrHr: !isDeptScoped }) || log.reason,
        approvalDetails: sanitizeAuditDetails(log.approvalDetails, { isAdminOrHr: !isDeptScoped }),
      }));

      return NextResponse.json({ todayList: attendanceList, corrections, auditLogs: sanitizedLogs });
    }

    // Default: Self / Specified Employee view
    if (!targetEmployeeId) {
      return NextResponse.json({
        today: null,
        history: [],
        corrections: [],
        auditLogs: [],
        assignedSite: null,
        stats: { totalPresent: 0, totalAbsent: 0, flaggedCount: 0, lateArrivals: 0, overtimeHours: 0, totalWorkingHours: 0 },
      });
    }

    const targetEmployee = await db.employee.findFirst({
      where: { id: targetEmployeeId, companyId: session.companyId, deletedAt: null },
      select: {
        id: true,
        departmentId: true,
        siteLocationId: true,
        status: true,
        siteLocation: {
          select: {
            id: true,
            name: true,
            code: true,
            geofenceRadiusMeters: true,
            maxGpsAccuracyMeters: true,
            outsideGeofencePolicy: true,
            status: true,
          },
        },
        shift: { select: { id: true, name: true, startTime: true, endTime: true, isOvernight: true } },
      },
    });
    if (!targetEmployee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    if (targetEmployeeId !== session.employeeId) {
      const requesterScope = ['Department Manager', 'Supervisor'].includes(session.role)
        ? await getRequesterEmployeeScope(session)
        : null;
      const access = canAccessScopedEmployeeRecord({
        session,
        requesterScope,
        targetEmployeeId: targetEmployee.id,
        targetDepartmentId: targetEmployee.departmentId,
        targetSiteLocationId: targetEmployee.siteLocationId,
      });
      if (!access.allowed) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    const todayRecord = await db.attendance.findFirst({
      where: {
        employeeId: targetEmployeeId,
        date: { gte: startOfToday, lt: startOfTomorrow },
        deletedAt: null,
      },
      include: {
        shift: true,
        siteLocation: { select: { id: true, name: true, code: true, geofenceRadiusMeters: true } },
      },
    });

    const monthlyRecords = await db.attendance.findMany({
      where: {
        employeeId: targetEmployeeId,
        date: { gte: periodStart, lt: periodEnd },
        deletedAt: null,
      },
      orderBy: { date: 'desc' },
      include: {
        shift: true,
        siteLocation: { select: { id: true, name: true, code: true, geofenceRadiusMeters: true } },
      },
    });

    const corrections = await db.attendanceCorrection.findMany({
      where: {
        employeeId: targetEmployeeId,
        attendanceDate: { gte: periodStart, lt: periodEnd },
      },
      orderBy: { createdAt: 'desc' },
    });

    const auditLogs = await db.attendanceAuditLog.findMany({
      where: {
        companyId: session.companyId,
        employeeId: targetEmployeeId,
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    // Compute stats — flagged/pending review records MUST NOT be counted as verified Present attendance
    let totalPresent = 0;
    let totalAbsent = 0;
    let flaggedCount = 0;
    let lateArrivals = 0;
    let overtimeHours = 0;
    let totalWorkingHours = 0;

    for (const r of monthlyRecords) {
      const isFlaggedState =
        r.status === 'Flagged' ||
        ['Flagged', 'Pending Review', 'Rejected'].includes(r.verificationStatus || '');
      if (isFlaggedState) {
        flaggedCount++;
      } else if (r.status === 'Present' || r.status === 'Late') {
        totalPresent++;
      } else if (r.status === 'Absent') {
        totalAbsent++;
      }
      if (r.lateMinutes > 0 && !isFlaggedState) lateArrivals++;
      if (!isFlaggedState) {
        overtimeHours += r.overtimeHours || 0;
        totalWorkingHours += r.workingHours || 0;
      }
    }

    const safeAuditLogs = auditLogs.map((log) => ({
      ...log,
      reason: sanitizeAuditDetails(log.reason, { isAdminOrHr: isHrOrAdminRole(session.role) }) || log.reason,
      approvalDetails: sanitizeAuditDetails(log.approvalDetails, { isAdminOrHr: isHrOrAdminRole(session.role) }),
    }));

    return NextResponse.json({
      today: todayRecord,
      history: monthlyRecords,
      corrections,
      auditLogs: safeAuditLogs,
      assignedSite: targetEmployee.siteLocation,
      assignedShift: targetEmployee.shift,
      stats: {
        totalPresent,
        totalAbsent,
        flaggedCount,
        lateArrivals,
        overtimeHours: parseFloat(overtimeHours.toFixed(1)),
        totalWorkingHours: parseFloat(totalWorkingHours.toFixed(1)),
      },
    });
  } catch (error) {
    console.error('Attendance fetch error:', error);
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

    // ---------------------------------------------------------
    // ACTION: markAttendance / directEdit (Strictly Authorized HR/Admin & Dept Manager Only; No Self-Edit; No Supervisors)
    // ---------------------------------------------------------
    if (action === 'markAttendance' || action === 'editAttendance') {
      if (!hasPermission(session.role, 'attendance:manage') || !CORRECTION_APPROVER_ROLES.has(session.role)) {
        return NextResponse.json(
          { error: 'Forbidden: Only authorized HR/Company Administrators or Department Managers may mark or edit attendance.' },
          { status: 403 },
        );
      }

      const { employeeId, status, date, reason } = body;
      if (!employeeId || !['Present', 'Absent', 'Late', 'Leave'].includes(status)) {
        return NextResponse.json({ error: 'A valid employee and attendance status are required.' }, { status: 400 });
      }
      if (!reason || typeof reason !== 'string' || !reason.trim()) {
        return NextResponse.json({ error: 'A written reason is required for every manual attendance edit or marking.' }, { status: 400 });
      }
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json({ error: 'A valid attendance date (YYYY-MM-DD) is required.' }, { status: 400 });
      }

      const [, yearText, monthText, dayText] = date.match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
      const attendanceDate = new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
      if (
        Number.isNaN(attendanceDate.getTime()) ||
        attendanceDate.getFullYear() !== Number(yearText) ||
        attendanceDate.getMonth() !== Number(monthText) - 1 ||
        attendanceDate.getDate() !== Number(dayText)
      ) {
        return NextResponse.json({ error: 'A valid attendance date is required.' }, { status: 400 });
      }

      const tomorrow = new Date();
      tomorrow.setHours(0, 0, 0, 0);
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (attendanceDate >= tomorrow) {
        return NextResponse.json({ error: 'Attendance cannot be marked for a future date.' }, { status: 400 });
      }

      const employee = await db.employee.findFirst({
        where: { id: employeeId, companyId: session.companyId, deletedAt: null },
        select: { id: true, departmentId: true, siteLocationId: true, fullName: true },
      });
      if (!employee) {
        return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
      }

      // Consistent self-edit prohibition across ALL roles (including HR Admin & Company Admin)
      if (session.employeeId && employee.id === session.employeeId) {
        return NextResponse.json(
          { error: 'Forbidden: You cannot manually mark or edit your own attendance. Submit an attendance correction request for independent approval.' },
          { status: 403 },
        );
      }

      // Enforce department scope strictly for Department Managers
      if (session.role === 'Department Manager') {
        const requester = await getRequesterEmployeeScope(session);
        if (!requester?.departmentId || requester.departmentId !== employee.departmentId) {
          return NextResponse.json({ error: 'You can only mark attendance for employees in your department.' }, { status: 403 });
        }
      }

      const nextDay = new Date(attendanceDate);
      nextDay.setDate(nextDay.getDate() + 1);
      const trimmedReason = String(reason).trim();

      // Prevent bypassing pending correction approval requests via direct editAttendance
      const pendingCorrection = await db.attendanceCorrection.findFirst({
        where: {
          companyId: session.companyId,
          employeeId: employee.id,
          attendanceDate: { gte: attendanceDate, lt: nextDay },
          status: { in: ['Pending', 'InfoRequested'] },
        },
        select: { id: true },
      });
      if (pendingCorrection && session.role === 'Department Manager') {
        return NextResponse.json(
          { error: 'An active correction request exists for this date. Review it through the correction approval workflow.' },
          { status: 409 },
        );
      }

      // Manual overrides NEVER silently stamp location "Verified" — always "Manually Corrected"
      const effectiveVerificationStatus = 'Manually Corrected';

      const attendance = await db.$transaction(async (tx) => {
        const existing = await tx.attendance.findFirst({
          where: {
            employeeId,
            date: { gte: attendanceDate, lt: nextDay },
            deletedAt: null,
          },
        });

        const originalSnapshot = existing
          ? JSON.stringify({
              status: existing.status,
              verificationStatus: existing.verificationStatus,
              clockIn: existing.clockIn,
              clockOut: existing.clockOut,
            })
          : null;

        const record = existing
          ? await tx.attendance.update({
              where: { id: existing.id },
              data: {
                status,
                verificationStatus: effectiveVerificationStatus,
                verificationReason: `${trimmedReason} (Manual correction by ${session.name}, ${session.role})`,
                attendanceSource: 'ManualCorrection',
                verifiedBy: session.name,
                notes: trimmedReason,
              },
            })
          : await tx.attendance.create({
              data: {
                employeeId,
                siteLocationId: employee.siteLocationId,
                date: attendanceDate,
                status,
                verificationStatus: effectiveVerificationStatus,
                verificationReason: `${trimmedReason} (Marked by ${session.name}, ${session.role})`,
                attendanceSource: 'HRMark',
                verifiedBy: session.name,
                notes: trimmedReason,
              },
            });

        await tx.attendanceAuditLog.create({
          data: {
            companyId: session.companyId,
            attendanceId: record.id,
            employeeId,
            action: existing ? 'DirectEdit' : 'MarkAttendance',
            originalValues: originalSnapshot,
            newValues: JSON.stringify({
              status: record.status,
              verificationStatus: record.verificationStatus,
              clockIn: record.clockIn,
              clockOut: record.clockOut,
            }),
            modifiedById: session.userId,
            modifiedByName: session.name,
            modifiedByRole: session.role,
            reason: trimmedReason,
            approvalDetails: `Manual ${existing ? 'edit' : 'entry'} by ${session.name} (${session.role})`,
            verificationStatus: record.verificationStatus,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: existing ? 'Edit Attendance' : 'Mark Attendance',
            entity: 'Attendance',
            entityId: record.id,
            details: `Marked employee ${employeeId} ${status} (${effectiveVerificationStatus}) for ${date}: ${trimmedReason}`,
          },
        });

        return record;
      });

      return NextResponse.json({ success: true, attendance });
    }

    // ---------------------------------------------------------
    // ACTION: clockIn (Server-Authenticated & Geofence Verified)
    // ---------------------------------------------------------
    if (action === 'clockIn') {
      // Prevent employeeId spoofing in request body
      if (body.employeeId && body.employeeId !== session.employeeId) {
        return NextResponse.json(
          { error: 'Forbidden: Forged employee identity rejected. Check-in must use your authenticated session.' },
          { status: 403 },
        );
      }

      const employeeId = session.employeeId;
      if (!employeeId) {
        return NextResponse.json(
          { error: 'No active employee profile is linked to this user account. Contact HR/Admin.' },
          { status: 400 },
        );
      }

      const employee = await db.employee.findFirst({
        where: { id: employeeId, companyId: session.companyId, deletedAt: null },
        include: {
          siteLocation: true,
          shift: true,
        },
      });
      if (!employee) {
        return NextResponse.json({ error: 'Employee profile not found.' }, { status: 404 });
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Duplicate check-in protection
      const existing = await db.attendance.findFirst({
        where: {
          employeeId: employee.id,
          date: { gte: today, lt: tomorrow },
          deletedAt: null,
        },
      });

      if (existing && existing.clockIn) {
        return NextResponse.json({ error: 'You have already checked in for today.' }, { status: 400 });
      }

      const serverNow = new Date();
      const latitude = body.latitude !== undefined && body.latitude !== null ? Number(body.latitude) : (body.coords?.lat !== undefined ? Number(body.coords.lat) : null);
      const longitude = body.longitude !== undefined && body.longitude !== null ? Number(body.longitude) : (body.coords?.lng !== undefined ? Number(body.coords.lng) : null);
      const accuracyMeters = body.accuracyMeters !== undefined && body.accuracyMeters !== null ? Number(body.accuracyMeters) : (body.coords?.accuracy !== undefined ? Number(body.coords.accuracy) : null);

      // Server-Side Site QR Verification (SEC-07)
      let siteQrVerified = false;
      const providedSiteQr = typeof body.siteQrToken === 'string' ? body.siteQrToken.trim() : '';
      if (providedSiteQr) {
        if (!/^[A-Za-z0-9_-]{24,64}$/.test(providedSiteQr)) {
          await db.attendanceAuditLog.create({
            data: {
              companyId: session.companyId,
              employeeId: employee.id,
              action: 'CheckInRejected',
              modifiedById: session.userId,
              modifiedByName: session.name,
              modifiedByRole: session.role,
              reason: 'Malformed site QR token provided at check-in.',
              verificationStatus: 'Rejected',
            },
          });
          return NextResponse.json({ error: 'Invalid site QR code format.' }, { status: 400 });
        }

        const qrSite = await db.siteLocation.findFirst({
          where: { qrToken: providedSiteQr, companyId: session.companyId, deletedAt: null },
        });
        let qrRejectReason: string | null = null;
        let qrHttpStatus = 403;
        if (!qrSite) {
          qrRejectReason = 'Site QR code is invalid or has been rotated.';
          qrHttpStatus = 400;
        } else if (qrSite.status !== 'Active') {
          qrRejectReason = `Site QR rejected: Site "${qrSite.name}" is inactive.`;
        } else if (qrSite.qrVerificationMode === 'DISABLED') {
          qrRejectReason = `Site QR verification is disabled for "${qrSite.name}".`;
        } else if (qrSite.qrExpiresAt && qrSite.qrExpiresAt < serverNow) {
          qrRejectReason = `Site QR token for "${qrSite.name}" has expired.`;
        } else if (!employee.siteLocationId || qrSite.id !== employee.siteLocationId) {
          qrRejectReason = `Site QR mismatch: Scanned QR belongs to "${qrSite.name}", not your assigned work site.`;
        }

        if (qrRejectReason) {
          await db.attendanceAuditLog.create({
            data: {
              companyId: session.companyId,
              employeeId: employee.id,
              action: 'CheckInRejected',
              modifiedById: session.userId,
              modifiedByName: session.name,
              modifiedByRole: session.role,
              reason: qrRejectReason,
              verificationStatus: 'Rejected',
            },
          });
          return NextResponse.json({ error: qrRejectReason, verificationStatus: 'Rejected' }, { status: qrHttpStatus });
        }
        siteQrVerified = true;
      }

      if (employee.siteLocation?.status === 'Active' && employee.siteLocation.qrVerificationMode === 'REQUIRED' && !siteQrVerified) {
        const msg = `Site QR scan verification is required by "${employee.siteLocation.name}" policy to check in.`;
        await db.$transaction(async (tx) => {
          await tx.attendanceAuditLog.create({
            data: {
              companyId: session.companyId,
              employeeId: employee.id,
              action: 'CheckInRejected',
              modifiedById: session.userId,
              modifiedByName: session.name,
              modifiedByRole: session.role,
              reason: msg,
              verificationStatus: 'Rejected',
            },
          });
          const alertCount = await tx.operationalAlert.count({ where: { companyId: session.companyId } });
          await tx.operationalAlert.create({
            data: {
              companyId: session.companyId,
              alertNumber: `ALT-ATT-${Date.now().toString().slice(-6)}-${alertCount + 1}`,
              category: 'ATTENDANCE_EXCEPTION',
              severity: 'HIGH',
              title: `Check-In Blocked: Site QR Required (${employee.fullName})`,
              description: msg,
              entityType: 'Employee',
              entityId: employee.id,
              assignedRole: 'Supervisor',
            },
          });
        });
        return NextResponse.json({ error: msg, verificationStatus: 'Rejected' }, { status: 403 });
      }

      const verification = evaluateCheckInSecurity({
        employeeStatus: employee.status,
        site: employee.siteLocation,
        shift: employee.shift,
        latitude: Number.isNaN(latitude as number) ? (body.latitude as number) : latitude,
        longitude: Number.isNaN(longitude as number) ? (body.longitude as number) : longitude,
        accuracyMeters: Number.isNaN(accuracyMeters as number) ? null : accuracyMeters,
        gpsUnavailable: Boolean(body.gpsUnavailable),
        clientTimestamp: body.clientTimestamp || null,
        serverNow,
      });

      if (!verification.allowed) {
        await db.$transaction(async (tx) => {
          await tx.attendanceAuditLog.create({
            data: {
              companyId: session.companyId,
              employeeId: employee.id,
              action: 'CheckInRejected',
              newValues: JSON.stringify({
                latitude,
                longitude,
                accuracyMeters,
                distanceMeters: verification.distanceMeters,
                clientTimestamp: body.clientTimestamp || null,
              }),
              modifiedById: session.userId,
              modifiedByName: session.name,
              modifiedByRole: session.role,
              reason: verification.verificationReason,
              verificationStatus: 'Rejected',
            },
          });

          if (verification.alertTitle) {
            const alertCount = await tx.operationalAlert.count({ where: { companyId: session.companyId } });
            await tx.operationalAlert.create({
              data: {
                companyId: session.companyId,
                alertNumber: `ALT-ATT-${Date.now().toString().slice(-6)}-${alertCount + 1}`,
                category: 'ATTENDANCE_EXCEPTION',
                severity: verification.alertSeverity || 'HIGH',
                title: `${verification.alertTitle} (${employee.fullName})`,
                description: verification.alertDescription || verification.verificationReason,
                entityType: 'Employee',
                entityId: employee.id,
                assignedRole: 'Supervisor',
              },
            });
          }
        });

        return NextResponse.json(
          {
            error: verification.verificationReason,
            verificationStatus: verification.verificationStatus,
            distanceMeters: verification.distanceMeters,
          },
          { status: verification.httpStatus },
        );
      }

      const parsedClientTs = body.clientTimestamp ? new Date(body.clientTimestamp) : null;
      const safeClientTs = parsedClientTs && !Number.isNaN(parsedClientTs.getTime()) ? parsedClientTs : null;

      const finalVerificationReason = siteQrVerified
        ? `${verification.verificationReason} | Site QR Verified`
        : verification.verificationReason;

      const attendance = await db.$transaction(async (tx) => {
        const recordData = {
          siteLocationId: employee.siteLocationId,
          shiftId: employee.shiftId,
          clockIn: serverNow, // Server timestamp ALWAYS enforced
          status: verification.attendanceStatus,
          verificationStatus: verification.verificationStatus,
          verificationReason: finalVerificationReason,
          lateMinutes: verification.lateMinutes,
          checkInLat: latitude,
          checkInLng: longitude,
          checkInAccuracyMeters: accuracyMeters,
          checkInDistanceMeters: verification.distanceMeters,
          siteQrVerified,
          clientTimestamp: safeClientTs,
          anomalousFlag: verification.anomalousFlag,
          attendanceSource: body.attendanceSource === 'Mobile' ? 'Mobile' : (siteQrVerified ? 'SiteQR' : 'Web'),
        };

        const record = existing
          ? await tx.attendance.update({ where: { id: existing.id }, data: recordData })
          : await tx.attendance.create({
              data: {
                employeeId: employee.id,
                date: today,
                ...recordData,
              },
            });

        await tx.attendanceAuditLog.create({
          data: {
            companyId: session.companyId,
            attendanceId: record.id,
            employeeId: employee.id,
            action: 'CheckIn',
            newValues: JSON.stringify({
              status: record.status,
              verificationStatus: record.verificationStatus,
              clockIn: record.clockIn,
              distanceMeters: record.checkInDistanceMeters,
              accuracyMeters: record.checkInAccuracyMeters,
              siteQrVerified: record.siteQrVerified,
            }),
            modifiedById: session.userId,
            modifiedByName: session.name,
            modifiedByRole: session.role,
            reason: finalVerificationReason,
            verificationStatus: record.verificationStatus,
          },
        });

        if (verification.alertTitle) {
          const alertCount = await tx.operationalAlert.count({ where: { companyId: session.companyId } });
          await tx.operationalAlert.create({
            data: {
              companyId: session.companyId,
              alertNumber: `ALT-ATT-${Date.now().toString().slice(-6)}-${alertCount + 1}`,
              category: 'ATTENDANCE_EXCEPTION',
              severity: verification.alertSeverity || 'HIGH',
              title: `${verification.alertTitle} (${employee.fullName})`,
              description: verification.alertDescription || verification.verificationReason,
              entityType: 'Attendance',
              entityId: record.id,
              assignedRole: 'Supervisor',
            },
          });
        }

        return record;
      });

      const isFlagged = verification.verificationStatus !== 'Verified';
      return NextResponse.json({
        success: true,
        flagged: isFlagged,
        verificationStatus: verification.verificationStatus,
        verificationReason: verification.verificationReason,
        distanceMeters: verification.distanceMeters,
        message: isFlagged
          ? `Check-in recorded as ${verification.verificationStatus} (NOT marked Present): ${verification.verificationReason}`
          : verification.verificationReason,
        attendance,
      });
    }

    // ---------------------------------------------------------
    // ACTION: clockOut (SEC-06 Geofenced & Accuracy-Verified Check-Out)
    // ---------------------------------------------------------
    if (action === 'clockOut') {
      if (body.employeeId && body.employeeId !== session.employeeId) {
        return NextResponse.json(
          { error: 'Forbidden: Forged employee identity rejected on clock-out.' },
          { status: 403 },
        );
      }

      const employeeId = session.employeeId;
      if (!employeeId) {
        return NextResponse.json({ error: 'Employee profile not linked.' }, { status: 400 });
      }

      const employee = await db.employee.findFirst({
        where: { id: employeeId, companyId: session.companyId, deletedAt: null },
        include: { siteLocation: true },
      });
      if (!employee) {
        return NextResponse.json({ error: 'Employee profile not found.' }, { status: 404 });
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const existing = await db.attendance.findFirst({
        where: {
          employeeId,
          date: { gte: today, lt: tomorrow },
          deletedAt: null,
        },
      });

      if (!existing || !existing.clockIn) {
        return NextResponse.json({ error: 'You have not checked in today yet.' }, { status: 400 });
      }
      if (existing.clockOut) {
        return NextResponse.json({ error: 'You have already checked out for today.' }, { status: 400 });
      }

      const serverNow = new Date();
      const lat = body.latitude !== undefined && body.latitude !== null ? Number(body.latitude) : (body.coords?.lat !== undefined ? Number(body.coords.lat) : null);
      const lng = body.longitude !== undefined && body.longitude !== null ? Number(body.longitude) : (body.coords?.lng !== undefined ? Number(body.coords.lng) : null);
      const acc = body.accuracyMeters !== undefined && body.accuracyMeters !== null ? Number(body.accuracyMeters) : (body.coords?.accuracy !== undefined ? Number(body.coords.accuracy) : null);

      const checkOutEval = evaluateCheckOutSecurity({
        site: employee.siteLocation,
        latitude: lat !== null && Number.isNaN(lat) ? (body.latitude as number) : lat,
        longitude: lng !== null && Number.isNaN(lng) ? (body.longitude as number) : lng,
        accuracyMeters: acc !== null && Number.isNaN(acc) ? null : acc,
        gpsUnavailable: Boolean(body.gpsUnavailable),
        clientTimestamp: body.clientTimestamp || null,
        serverNow,
      });

      if (!checkOutEval.allowed) {
        await db.$transaction(async (tx) => {
          await tx.attendanceAuditLog.create({
            data: {
              companyId: session.companyId,
              attendanceId: existing.id,
              employeeId,
              action: 'CheckOutRejected',
              originalValues: JSON.stringify({
                status: existing.status,
                verificationStatus: existing.verificationStatus,
                clockIn: existing.clockIn,
                clockOut: null,
              }),
              newValues: JSON.stringify({
                latitude: lat,
                longitude: lng,
                accuracyMeters: acc,
                distanceMeters: checkOutEval.distanceMeters,
                clientTimestamp: body.clientTimestamp || null,
              }),
              modifiedById: session.userId,
              modifiedByName: session.name,
              modifiedByRole: session.role,
              reason: checkOutEval.verificationReason,
              verificationStatus: 'Rejected',
            },
          });

          if (checkOutEval.alertTitle) {
            const alertCount = await tx.operationalAlert.count({ where: { companyId: session.companyId } });
            await tx.operationalAlert.create({
              data: {
                companyId: session.companyId,
                alertNumber: `ALT-ATT-${Date.now().toString().slice(-6)}-${alertCount + 1}`,
                category: 'ATTENDANCE_EXCEPTION',
                severity: checkOutEval.alertSeverity || 'HIGH',
                title: `${checkOutEval.alertTitle} (${employee.fullName})`,
                description: checkOutEval.alertDescription || checkOutEval.verificationReason,
                entityType: 'Attendance',
                entityId: existing.id,
                assignedRole: 'Supervisor',
              },
            });
          }
        });

        return NextResponse.json(
          {
            error: checkOutEval.verificationReason,
            verificationStatus: checkOutEval.verificationStatus,
            distanceMeters: checkOutEval.distanceMeters,
          },
          { status: checkOutEval.httpStatus },
        );
      }

      const diffMs = Math.max(0, serverNow.getTime() - new Date(existing.clockIn).getTime());
      const workingHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2));
      const overtimeHours = workingHours > 8.5 ? parseFloat((workingHours - 8.5).toFixed(2)) : 0;

      // Do NOT silently retain Verified status if check-out location failed verification (SEC-06)
      const checkOutFailed = checkOutEval.verificationStatus !== 'Verified';
      const overallVerificationStatus = checkOutFailed && existing.verificationStatus === 'Verified'
        ? checkOutEval.verificationStatus
        : existing.verificationStatus;
      const combinedReason = checkOutFailed
        ? `${existing.verificationReason || 'Check-In'} | ${checkOutEval.verificationReason}`
        : `${existing.verificationReason || 'Check-In Verified'} | ${checkOutEval.verificationReason}`;

      const updated = await db.$transaction(async (tx) => {
        const record = await tx.attendance.update({
          where: { id: existing.id },
          data: {
            clockOut: serverNow,
            workingHours,
            overtimeHours,
            checkOutLat: lat,
            checkOutLng: lng,
            checkOutAccuracyMeters: acc,
            checkOutDistanceMeters: checkOutEval.distanceMeters,
            checkOutVerificationStatus: checkOutEval.verificationStatus,
            verificationStatus: overallVerificationStatus,
            verificationReason: combinedReason,
            anomalousFlag: existing.anomalousFlag || checkOutEval.anomalousFlag,
          },
        });

        await tx.attendanceAuditLog.create({
          data: {
            companyId: session.companyId,
            attendanceId: record.id,
            employeeId,
            action: 'CheckOut',
            originalValues: JSON.stringify({
              clockOut: null,
              workingHours: existing.workingHours,
              verificationStatus: existing.verificationStatus,
            }),
            newValues: JSON.stringify({
              clockOut: record.clockOut,
              workingHours,
              overtimeHours,
              checkOutDistanceMeters: checkOutEval.distanceMeters,
              checkOutVerificationStatus: checkOutEval.verificationStatus,
              verificationStatus: record.verificationStatus,
            }),
            modifiedById: session.userId,
            modifiedByName: session.name,
            modifiedByRole: session.role,
            reason: checkOutEval.verificationReason,
            verificationStatus: record.verificationStatus,
          },
        });

        if (checkOutEval.alertTitle) {
          const alertCount = await tx.operationalAlert.count({ where: { companyId: session.companyId } });
          await tx.operationalAlert.create({
            data: {
              companyId: session.companyId,
              alertNumber: `ALT-ATT-${Date.now().toString().slice(-6)}-${alertCount + 1}`,
              category: 'ATTENDANCE_EXCEPTION',
              severity: checkOutEval.alertSeverity || 'HIGH',
              title: `${checkOutEval.alertTitle} (${employee.fullName})`,
              description: checkOutEval.alertDescription || checkOutEval.verificationReason,
              entityType: 'Attendance',
              entityId: record.id,
              assignedRole: 'Supervisor',
            },
          });
        }

        return record;
      });

      return NextResponse.json({
        success: true,
        flagged: checkOutFailed,
        verificationStatus: updated.verificationStatus,
        checkOutVerificationStatus: checkOutEval.verificationStatus,
        distanceMeters: checkOutEval.distanceMeters,
        attendance: updated,
      });
    }

    // ---------------------------------------------------------
    // ACTION: requestCorrection
    // ---------------------------------------------------------
    if (action === 'requestCorrection') {
      if (body.employeeId && body.employeeId !== session.employeeId) {
        return NextResponse.json(
          { error: 'Forbidden: You cannot submit an attendance correction pretending to be another employee.' },
          { status: 403 },
        );
      }

      const employeeId = session.employeeId;
      if (!employeeId) {
        return NextResponse.json({ error: 'Employee profile not linked.' }, { status: 400 });
      }

      const { attendanceDate, requestedClockIn, requestedClockOut, requestedStatus = 'Present', reason, supportingEvidence } = body;
      if (!attendanceDate || !reason || !String(reason).trim()) {
        return NextResponse.json({ error: 'Attendance date and reason are required.' }, { status: 400 });
      }
      if (!['Present', 'Late'].includes(requestedStatus)) {
        return NextResponse.json({ error: 'Invalid requested attendance status.' }, { status: 400 });
      }

      const parsedDate = new Date(attendanceDate);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json({ error: 'Invalid attendance date.' }, { status: 400 });
      }

      const startOfDay = new Date(parsedDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(startOfDay);
      endOfDay.setDate(endOfDay.getDate() + 1);

      const tomorrow = new Date();
      tomorrow.setHours(0, 0, 0, 0);
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (startOfDay >= tomorrow) {
        return NextResponse.json({ error: 'Cannot request attendance correction for a future date.' }, { status: 400 });
      }

      let parsedReqClockIn: Date | null = null;
      if (requestedClockIn) {
        parsedReqClockIn = new Date(requestedClockIn);
        if (Number.isNaN(parsedReqClockIn.getTime())) {
          return NextResponse.json({ error: 'Invalid requested clock-in timestamp.' }, { status: 400 });
        }
      }

      let parsedReqClockOut: Date | null = null;
      if (requestedClockOut) {
        parsedReqClockOut = new Date(requestedClockOut);
        if (Number.isNaN(parsedReqClockOut.getTime())) {
          return NextResponse.json({ error: 'Invalid requested clock-out timestamp.' }, { status: 400 });
        }
      }

      const existingAtt = await db.attendance.findFirst({
        where: { employeeId, date: { gte: startOfDay, lt: endOfDay }, deletedAt: null },
        select: { id: true },
      });

      const correction = await db.$transaction(async (tx) => {
        const created = await tx.attendanceCorrection.create({
          data: {
            companyId: session.companyId,
            employeeId,
            attendanceId: existingAtt?.id || null,
            attendanceDate: startOfDay,
            requestedClockIn: parsedReqClockIn,
            requestedClockOut: parsedReqClockOut,
            requestedStatus,
            reason: String(reason).trim(),
            supportingEvidence: supportingEvidence ? String(supportingEvidence).trim() : null,
            status: 'Pending',
          },
        });

        await tx.attendanceAuditLog.create({
          data: {
            companyId: session.companyId,
            attendanceId: existingAtt?.id || null,
            employeeId,
            correctionRequestId: created.id,
            action: 'CorrectionRequested',
            newValues: JSON.stringify({
              attendanceDate,
              requestedClockIn,
              requestedClockOut,
              requestedStatus,
              supportingEvidence: created.supportingEvidence,
            }),
            modifiedById: session.userId,
            modifiedByName: session.name,
            modifiedByRole: session.role,
            reason: created.reason,
            verificationStatus: 'Pending Review',
          },
        });

        return created;
      });

      return NextResponse.json({ success: true, correction }, { status: 201 });
    }

    // ---------------------------------------------------------
    // ACTION: reviewCorrection (Approver with Strict RBAC + Self-Approval Guard)
    // ---------------------------------------------------------
    if (action === 'reviewCorrection') {
      if (!CORRECTION_APPROVER_ROLES.has(session.role)) {
        return NextResponse.json(
          { error: 'Forbidden: Only authorized HR, Company Admin, or Department Managers may approve or reject attendance corrections.' },
          { status: 403 },
        );
      }

      const { correctionId, decision, reviewNotes } = body;
      if (!correctionId || !['Approved', 'Rejected', 'InfoRequested'].includes(decision)) {
        return NextResponse.json({ error: 'Valid correction ID and decision (Approved, Rejected, InfoRequested) are required.' }, { status: 400 });
      }

      const correction = await db.attendanceCorrection.findFirst({
        where: { id: correctionId, companyId: session.companyId },
        include: {
          employee: { select: { id: true, departmentId: true, siteLocationId: true, fullName: true } },
        },
      });
      if (!correction) {
        return NextResponse.json({ error: 'Correction request not found.' }, { status: 404 });
      }

      // Block self-approval strictly
      if (session.employeeId && correction.employeeId === session.employeeId) {
        return NextResponse.json(
          { error: 'Forbidden: Self-approval or self-review of your own attendance correction request is strictly prohibited.' },
          { status: 403 },
        );
      }

      // Enforce department scope for Department Managers
      if (session.role === 'Department Manager') {
        const managerEmp = session.employeeId
          ? await db.employee.findFirst({
              where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
              select: { departmentId: true },
            })
          : null;
        if (!managerEmp?.departmentId || managerEmp.departmentId !== correction.employee.departmentId) {
          return NextResponse.json(
            { error: 'Forbidden: Department Managers can only review correction requests within their own department.' },
            { status: 403 },
          );
        }
      }

      if (['Approved', 'Rejected'].includes(correction.status)) {
        return NextResponse.json(
          { error: `This correction request has already been finalized as "${correction.status}".` },
          { status: 409 },
        );
      }

      const updatedCorrection = await db.$transaction(async (tx) => {
        const reviewed = await tx.attendanceCorrection.update({
          where: { id: correctionId },
          data: {
            status: decision,
            reviewedById: session.userId,
            reviewedByRole: session.role,
            reviewedAt: new Date(),
            reviewNotes: reviewNotes || null,
          },
        });

        const attDate = new Date(correction.attendanceDate);
        attDate.setHours(0, 0, 0, 0);
        const nextDay = new Date(attDate);
        nextDay.setDate(nextDay.getDate() + 1);

        const existingAtt = correction.attendanceId
          ? await tx.attendance.findUnique({ where: { id: correction.attendanceId } })
          : await tx.attendance.findFirst({
              where: { employeeId: correction.employeeId, date: { gte: attDate, lt: nextDay }, deletedAt: null },
            });

        const originalSnapshot = existingAtt
          ? JSON.stringify({
              status: existingAtt.status,
              verificationStatus: existingAtt.verificationStatus,
              clockIn: existingAtt.clockIn,
              clockOut: existingAtt.clockOut,
              workingHours: existingAtt.workingHours,
            })
          : null;

        let affectedAttId = existingAtt?.id || null;
        let newSnapshot = originalSnapshot;

        if (decision === 'Approved') {
          const cin = correction.requestedClockIn || (existingAtt ? existingAtt.clockIn : new Date(attDate.getTime() + 9 * 3600000));
          const cout = correction.requestedClockOut || (existingAtt ? existingAtt.clockOut : null);
          let wh = existingAtt?.workingHours || 8.0;
          if (cin && cout) {
            wh = parseFloat(Math.max(0, (new Date(cout).getTime() - new Date(cin).getTime()) / (1000 * 60 * 60)).toFixed(2));
          }
          const ot = wh > 8.5 ? parseFloat((wh - 8.5).toFixed(2)) : 0;

          const attRecord = existingAtt
            ? await tx.attendance.update({
                where: { id: existingAtt.id },
                data: {
                  clockIn: cin,
                  clockOut: cout,
                  workingHours: wh,
                  overtimeHours: ot,
                  status: correction.requestedStatus || 'Present',
                  verificationStatus: 'Manually Corrected',
                  verificationReason: `Approved Correction (${session.name}, ${session.role}): ${reviewNotes || correction.reason}`,
                  attendanceSource: 'ManualCorrection',
                  verifiedBy: session.name,
                },
              })
            : await tx.attendance.create({
                data: {
                  employeeId: correction.employeeId,
                  siteLocationId: correction.employee.siteLocationId,
                  date: attDate,
                  clockIn: cin,
                  clockOut: cout,
                  workingHours: wh,
                  overtimeHours: ot,
                  status: correction.requestedStatus || 'Present',
                  verificationStatus: 'Manually Corrected',
                  verificationReason: `Approved Correction (${session.name}, ${session.role}): ${reviewNotes || correction.reason}`,
                  attendanceSource: 'ManualCorrection',
                  verifiedBy: session.name,
                },
              });

          affectedAttId = attRecord.id;
          newSnapshot = JSON.stringify({
            status: attRecord.status,
            verificationStatus: attRecord.verificationStatus,
            clockIn: attRecord.clockIn,
            clockOut: attRecord.clockOut,
            workingHours: attRecord.workingHours,
          });
        } else if (decision === 'Rejected' && existingAtt && ['Flagged', 'Pending Review'].includes(existingAtt.verificationStatus)) {
          const rejectedAtt = await tx.attendance.update({
            where: { id: existingAtt.id },
            data: {
              verificationStatus: 'Rejected',
              verificationReason: `Correction Rejected (${session.name}): ${reviewNotes || 'Rejected'}`,
              verifiedBy: session.name,
            },
          });
          newSnapshot = JSON.stringify({
            status: rejectedAtt.status,
            verificationStatus: rejectedAtt.verificationStatus,
          });
        }

        await tx.attendanceAuditLog.create({
          data: {
            companyId: session.companyId,
            attendanceId: affectedAttId,
            employeeId: correction.employeeId,
            correctionRequestId: correction.id,
            action: `Correction${decision}`,
            originalValues: originalSnapshot,
            newValues: newSnapshot,
            modifiedById: session.userId,
            modifiedByName: session.name,
            modifiedByRole: session.role,
            reason: correction.reason,
            approvalDetails: reviewNotes || `Reviewed by ${session.name} (${session.role})`,
            verificationStatus: decision === 'Approved' ? 'Manually Corrected' : (decision === 'Rejected' ? 'Rejected' : 'Pending Review'),
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: `Attendance Correction ${decision}`,
            entity: 'AttendanceCorrection',
            entityId: correction.id,
            details: `${decision} correction for ${correction.employee.fullName}${reviewNotes ? `: ${reviewNotes}` : ''}`,
          },
        });

        return reviewed;
      });

      return NextResponse.json({
        success: true,
        correction: updatedCorrection,
        message: `Correction request ${decision}.`,
      });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Attendance mutation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE() {
  return NextResponse.json(
    { error: 'Forbidden: Historical attendance records cannot be deleted. Use the correction audit workflow.' },
    { status: 403 },
  );
}
