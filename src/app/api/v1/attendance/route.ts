import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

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

    // Department view for Manager or Supervisor
    if (isDepartmentView && ['Department Manager', 'Supervisor', 'HR Admin', 'Company Admin', 'Super Admin'].includes(session.role)) {
      const departmentScope = ['Department Manager', 'Supervisor'].includes(session.role)
        ? await db.employee.findFirst({
            where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
            select: { departmentId: true },
          })
        : null;
      if (['Department Manager', 'Supervisor'].includes(session.role) && !departmentScope?.departmentId) {
        return NextResponse.json({ error: 'Department access is not configured for this account.' }, { status: 403 });
      }

      const attendanceList = await db.attendance.findMany({
        where: {
          employee: {
            companyId: session.companyId,
            ...(departmentScope?.departmentId ? { departmentId: departmentScope.departmentId } : {}),
          },
          date: { gte: periodStart, lt: periodEnd },
          deletedAt: null,
        },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              dept: { select: { name: true } },
              shift: { select: { name: true, startTime: true, endTime: true } },
            },
          },
          shift: true,
        },
        orderBy: { clockIn: 'desc' },
      });

      const corrections = await db.attendanceCorrection.findMany({
        where: {
          companyId: session.companyId,
          status: 'Pending',
          attendanceDate: { gte: periodStart, lt: periodEnd },
          ...(departmentScope?.departmentId ? { employee: { departmentId: departmentScope.departmentId } } : {}),
        },
        include: {
          employee: { select: { id: true, fullName: true, employeeCode: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      return NextResponse.json({ todayList: attendanceList, corrections });
    }

    // Default: Self / Specified Employee view
    if (!targetEmployeeId) {
      return NextResponse.json({
        today: null,
        history: [],
        stats: { totalPresent: 0, totalAbsent: 0, lateArrivals: 0, overtimeHours: 0 },
      });
    }

    const targetEmployee = await db.employee.findFirst({
      where: { id: targetEmployeeId, companyId: session.companyId, deletedAt: null },
      select: { id: true, departmentId: true },
    });
    if (!targetEmployee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    if (targetEmployeeId !== session.employeeId) {
      if (['Department Manager', 'Supervisor'].includes(session.role)) {
        const requester = session.employeeId
          ? await db.employee.findFirst({
              where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
              select: { departmentId: true },
            })
          : null;
        if (!requester?.departmentId || requester.departmentId !== targetEmployee.departmentId) {
          return NextResponse.json({ error: 'You can only view attendance in your department.' }, { status: 403 });
        }
      } else if (!['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin'].includes(session.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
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
      include: { shift: true },
    });

    const monthlyRecords = await db.attendance.findMany({
      where: {
        employeeId: targetEmployeeId,
        date: { gte: periodStart, lt: periodEnd },
        deletedAt: null,
      },
      orderBy: { date: 'desc' },
      include: { shift: true },
    });

    const corrections = await db.attendanceCorrection.findMany({
      where: {
        employeeId: targetEmployeeId,
        attendanceDate: { gte: periodStart, lt: periodEnd },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Compute stats
    let totalPresent = 0;
    let totalAbsent = 0;
    let lateArrivals = 0;
    let overtimeHours = 0;
    let totalWorkingHours = 0;

    for (const r of monthlyRecords) {
      if (r.status === 'Present') totalPresent++;
      else if (r.status === 'Absent') totalAbsent++;
      if (r.lateMinutes > 0) lateArrivals++;
      overtimeHours += r.overtimeHours || 0;
      totalWorkingHours += r.workingHours || 0;
    }

    return NextResponse.json({
      today: todayRecord,
      history: monthlyRecords,
      corrections,
      stats: {
        totalPresent,
        totalAbsent,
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

    if (action === 'markAttendance') {
      if (!hasPermission(session.role, 'attendance:manage')) {
        return NextResponse.json({ error: 'You are not allowed to mark attendance.' }, { status: 403 });
      }

      const { employeeId, status, date } = body;
      if (!employeeId || !['Present', 'Absent', 'Late', 'Leave'].includes(status)) {
        return NextResponse.json({ error: 'A valid employee and attendance status are required.' }, { status: 400 });
      }
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json({ error: 'A valid attendance date is required.' }, { status: 400 });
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
        select: { id: true, departmentId: true },
      });
      if (!employee) {
        return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
      }

      if (['Department Manager', 'Supervisor'].includes(session.role)) {
        const requester = session.employeeId
          ? await db.employee.findFirst({
              where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
              select: { departmentId: true },
            })
          : null;
        if (!requester?.departmentId || requester.departmentId !== employee.departmentId) {
          return NextResponse.json({ error: 'You can only mark attendance for employees in your department.' }, { status: 403 });
        }
      }

      const nextDay = new Date(attendanceDate);
      nextDay.setDate(nextDay.getDate() + 1);
      const attendance = await db.$transaction(async (tx) => {
        const existing = await tx.attendance.findFirst({
          where: {
            employeeId,
            date: { gte: attendanceDate, lt: nextDay },
            deletedAt: null,
          },
        });
        const record = existing
          ? await tx.attendance.update({
              where: { id: existing.id },
              data: { status, verifiedBy: session.name },
            })
          : await tx.attendance.create({
              data: {
                employeeId,
                date: attendanceDate,
                status,
                verifiedBy: session.name,
              },
            });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'Mark Attendance',
            entity: 'Attendance',
            entityId: record.id,
            details: `Marked employee ${employeeId} ${status} for ${date}`,
          },
        });
        return record;
      });

      return NextResponse.json({ success: true, attendance });
    }

    // 1. Clock In
    if (action === 'clockIn') {
      let employeeId = session.employeeId;

      // Ensure employee record exists
      if (!employeeId) {
        let emp = await db.employee.findFirst({
          where: { companyId: session.companyId, workEmail: session.email },
        });
        if (!emp) {
          emp = await db.employee.create({
            data: {
              companyId: session.companyId,
              employeeCode: `MMA-EMP-${Date.now().toString().slice(-4)}`,
              firstName: session.name,
              lastName: '',
              fullName: session.name,
              workEmail: session.email,
              status: 'Active',
            },
          });
          await db.user.update({
            where: { id: session.userId },
            data: { employeeId: emp.id },
          });
        }
        employeeId = emp.id;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Check if already punched today
      const existing = await db.attendance.findFirst({
        where: {
          employeeId,
          date: { gte: today },
        },
      });

      if (existing && existing.clockIn) {
        return NextResponse.json({ error: 'You have already punched in for today.' }, { status: 400 });
      }

      const now = new Date();
      const attendance = existing
        ? await db.attendance.update({
            where: { id: existing.id },
            data: { clockIn: now, status: 'Present' },
          })
        : await db.attendance.create({
            data: {
              employeeId,
              date: today,
              clockIn: now,
              status: 'Present',
            },
          });

      return NextResponse.json({ success: true, attendance });
    }

    // 2. Clock Out
    if (action === 'clockOut') {
      const employeeId = session.employeeId;
      if (!employeeId) {
        return NextResponse.json({ error: 'Employee profile not linked.' }, { status: 400 });
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const existing = await db.attendance.findFirst({
        where: {
          employeeId,
          date: { gte: today },
        },
      });

      if (!existing || !existing.clockIn) {
        return NextResponse.json({ error: 'You have not punched in today yet.' }, { status: 400 });
      }

      const now = new Date();
      const diffMs = now.getTime() - new Date(existing.clockIn).getTime();
      const workingHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2));
      const overtimeHours = workingHours > 8.5 ? parseFloat((workingHours - 8.5).toFixed(2)) : 0;

      const updated = await db.attendance.update({
        where: { id: existing.id },
        data: {
          clockOut: now,
          workingHours,
          overtimeHours,
        },
      });

      return NextResponse.json({ success: true, attendance: updated });
    }

    // 3. Request Correction
    if (action === 'requestCorrection') {
      const employeeId = session.employeeId;
      if (!employeeId) {
        return NextResponse.json({ error: 'Employee profile not linked.' }, { status: 400 });
      }

      const { attendanceDate, requestedClockIn, requestedClockOut, reason } = body;
      if (!attendanceDate || !reason) {
        return NextResponse.json({ error: 'Date and reason are required.' }, { status: 400 });
      }

      const correction = await db.attendanceCorrection.create({
        data: {
          companyId: session.companyId,
          employeeId,
          attendanceDate: new Date(attendanceDate),
          requestedClockIn: requestedClockIn ? new Date(requestedClockIn) : null,
          requestedClockOut: requestedClockOut ? new Date(requestedClockOut) : null,
          reason,
          status: 'Pending',
        },
      });

      return NextResponse.json({ success: true, correction });
    }

    // 4. Review Correction (Approver)
    if (action === 'reviewCorrection') {
      if (!['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager'].includes(session.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const { correctionId, decision, reviewNotes } = body; // decision: 'Approved' | 'Rejected'
      if (!correctionId || !['Approved', 'Rejected'].includes(decision)) {
        return NextResponse.json({ error: 'Valid correction ID and decision are required.' }, { status: 400 });
      }

      const correction = await db.attendanceCorrection.findUnique({
        where: { id: correctionId },
      });

      if (!correction || correction.companyId !== session.companyId) {
        return NextResponse.json({ error: 'Correction request not found.' }, { status: 404 });
      }

      await db.attendanceCorrection.update({
        where: { id: correctionId },
        data: {
          status: decision,
          reviewedById: session.userId,
          reviewedAt: new Date(),
          reviewNotes: reviewNotes || null,
        },
      });

      // If approved, update or insert the attendance record
      if (decision === 'Approved') {
        const attDate = new Date(correction.attendanceDate);
        attDate.setHours(0, 0, 0, 0);

        const existingAtt = await db.attendance.findFirst({
          where: {
            employeeId: correction.employeeId,
            date: attDate,
          },
        });

        const cin = correction.requestedClockIn || (existingAtt ? existingAtt.clockIn : new Date());
        const cout = correction.requestedClockOut || (existingAtt ? existingAtt.clockOut : null);
        let wh = 8.0;
        if (cin && cout) {
          wh = parseFloat(((new Date(cout).getTime() - new Date(cin).getTime()) / (1000 * 60 * 60)).toFixed(2));
        }

        if (existingAtt) {
          await db.attendance.update({
            where: { id: existingAtt.id },
            data: {
              clockIn: cin,
              clockOut: cout,
              workingHours: wh,
              status: 'Present',
              verifiedBy: session.name,
            },
          });
        } else {
          await db.attendance.create({
            data: {
              employeeId: correction.employeeId,
              date: attDate,
              clockIn: cin,
              clockOut: cout,
              workingHours: wh,
              status: 'Present',
              verifiedBy: session.name,
            },
          });
        }
      }

      return NextResponse.json({ success: true, message: `Correction request ${decision}.` });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Attendance mutation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
