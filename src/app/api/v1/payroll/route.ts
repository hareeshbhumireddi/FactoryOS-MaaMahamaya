import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const targetEmployeeId = searchParams.get('employeeId') || session.employeeId;
    const month = searchParams.get('month') ? parseInt(searchParams.get('month')!) : undefined;
    const year = searchParams.get('year') ? parseInt(searchParams.get('year')!) : undefined;
    if (
      (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) ||
      (year !== undefined && (!Number.isInteger(year) || year < 2000 || year > new Date().getFullYear() + 1))
    ) {
      return NextResponse.json({ error: 'A valid month and year are required.' }, { status: 400 });
    }

    // Strict Role-Based Privacy Check
    if (session.role === 'Employee') {
      // An employee can ONLY access their own salary records
      if (!session.employeeId || (targetEmployeeId && targetEmployeeId !== session.employeeId)) {
        return NextResponse.json({ error: 'Forbidden: You can only access your own salary records.' }, { status: 403 });
      }

      const payslips = await db.payslip.findMany({
        where: {
          companyId: session.companyId,
          employeeId: session.employeeId,
          ...(month && { month }),
          ...(year && { year }),
        },
        include: {
          employee: {
            select: {
              fullName: true,
              employeeCode: true,
              dept: { select: { name: true } },
              designation: { select: { title: true } },
              bankAccountNumber: true,
              bankIfsc: true,
              bankName: true,
              panNumber: true,
              pfNumber: true,
            },
          },
        },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
      });

      return NextResponse.json({ payslips });
    }

    // HR Admin / Company Admin / Super Admin view
    if (!['Super Admin', 'Company Admin', 'Owner', 'Admin', 'HR Admin'].includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const whereClause: Prisma.PayslipWhereInput = {
      companyId: session.companyId,
    };
    if (targetEmployeeId) whereClause.employeeId = targetEmployeeId;
    if (month) whereClause.month = month;
    if (year) whereClause.year = year;

    const [payslips, periods] = await Promise.all([
      db.payslip.findMany({
        where: whereClause,
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              dept: { select: { name: true } },
              designation: { select: { title: true } },
              status: true,
            },
          },
        },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
      }),
      db.payrollPeriod.findMany({
        where: { companyId: session.companyId },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
      }),
    ]);

    return NextResponse.json({ payslips, periods });
  } catch (error) {
    console.error('Payroll fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!['Super Admin', 'Company Admin', 'Owner', 'Admin', 'HR Admin'].includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Only HR or Company Admin can process payroll.' }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    // 1. Process Monthly Payroll
    if (action === 'process') {
      const { month, year } = body;
      const m = parseInt(month);
      const y = parseInt(year);

      if (!m || !y || m < 1 || m > 12) {
        return NextResponse.json({ error: 'Valid month (1-12) and year are required.' }, { status: 400 });
      }

      const employees = await db.employee.findMany({
        where: {
          companyId: session.companyId,
          status: 'Active',
          deletedAt: null,
        },
      });

      if (employees.length === 0) {
        return NextResponse.json({ error: 'No active employees found to process.' }, { status: 400 });
      }

      let totalGross = 0;
      let totalDeductions = 0;
      let totalNet = 0;

      const startDate = new Date(y, m - 1, 1);
      const endDate = new Date(y, m, 0);

      const existingPeriod = await db.payrollPeriod.findUnique({
        where: {
          companyId_month_year: {
            companyId: session.companyId,
            month: m,
            year: y,
          },
        },
        select: { id: true, status: true },
      });
      if (existingPeriod?.status === 'Paid') {
        return NextResponse.json(
          { error: 'This payroll period has been paid and is locked against recalculation.' },
          { status: 409 },
        );
      }

      const alreadyPaidSlips = await db.payslip.count({
        where: { companyId: session.companyId, month: m, year: y, paymentStatus: 'Paid' },
      });
      if (alreadyPaidSlips > 0) {
        return NextResponse.json(
          { error: 'This period contains paid payslips and cannot be recalculated.' },
          { status: 409 },
        );
      }

      const generatedPayslips = [];

      for (const emp of employees) {
        const basic = emp.basicSalary || (emp.grossSalary ? emp.grossSalary * 0.5 : 25000);
        const hra = emp.hra || basic * 0.4;
        const conv = emp.conveyanceAllowance || 1600;
        const med = emp.medicalAllowance || 1250;
        const spec = emp.specialAllowance || 0;
        const gross = basic + hra + conv + med + spec;

        // Deductions
        const pf = emp.pfApplicable ? Math.round(basic * 0.12) : 0;
        const esi = (emp.esiApplicable && gross <= 21000) ? Math.round(gross * 0.0075) : 0;
        const pt = 200; // Standard professional tax
        const tds = gross > 50000 ? Math.round(gross * 0.05) : 0;
        const deductions = pf + esi + pt + tds;
        const net = gross - deductions;

        totalGross += gross;
        totalDeductions += deductions;
        totalNet += net;

        // Upsert payslip
        const payslip = await db.payslip.upsert({
          where: {
            employeeId_month_year: {
              employeeId: emp.id,
              month: m,
              year: y,
            },
          },
          update: {
            basicSalary: basic,
            hra,
            conveyanceAllowance: conv,
            medicalAllowance: med,
            specialAllowance: spec,
            grossEarnings: gross,
            pfDeduction: pf,
            esiDeduction: esi,
            professionalTax: pt,
            tdsDeduction: tds,
            totalDeductions: deductions,
            netSalary: net,
            paymentStatus: 'Pending',
          },
          create: {
            companyId: session.companyId,
            employeeId: emp.id,
            month: m,
            year: y,
            basicSalary: basic,
            hra,
            conveyanceAllowance: conv,
            medicalAllowance: med,
            specialAllowance: spec,
            grossEarnings: gross,
            pfDeduction: pf,
            esiDeduction: esi,
            professionalTax: pt,
            tdsDeduction: tds,
            totalDeductions: deductions,
            netSalary: net,
            paymentStatus: 'Pending',
          },
        });

        generatedPayslips.push(payslip);
      }

      // Upsert Payroll Period record
      const period = await db.payrollPeriod.upsert({
        where: {
          companyId_month_year: {
            companyId: session.companyId,
            month: m,
            year: y,
          },
        },
        update: {
          status: 'Approved',
          totalGross,
          totalDeductions,
          totalNet,
          processedById: session.userId,
          processedAt: new Date(),
        },
        create: {
          companyId: session.companyId,
          month: m,
          year: y,
          startDate,
          endDate,
          status: 'Approved',
          totalGross,
          totalDeductions,
          totalNet,
          processedById: session.userId,
          processedAt: new Date(),
        },
      });

      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Process Payroll',
          entity: 'Payroll',
          entityId: period.id,
          details: `Processed payroll for ${m}/${y}: ₹${totalNet.toLocaleString()} net for ${employees.length} employees`,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Processed payroll for ${employees.length} employees for ${m}/${y}.`,
        period,
        count: generatedPayslips.length,
      });
    }

    // 2. Mark Payslip / Period as Paid
    if (action === 'markPaid') {
      const { payslipId, periodId, paymentReference = `PAY-NEFT-${Date.now().toString().slice(-6)}` } = body;

      if (payslipId) {
        const payslip = await db.payslip.findFirst({
          where: { id: payslipId, companyId: session.companyId },
          select: { id: true },
        });
        if (!payslip) {
          return NextResponse.json({ error: 'Payslip not found.' }, { status: 404 });
        }
        const updated = await db.payslip.update({
          where: { id: payslip.id },
          data: {
            paymentStatus: 'Paid',
            paymentDate: new Date(),
            paymentMode: 'BankTransfer',
            paymentReference,
          },
        });
        return NextResponse.json({ success: true, payslip: updated });
      }

      if (periodId) {
        const period = await db.payrollPeriod.findUnique({ where: { id: periodId } });
        if (!period || period.companyId !== session.companyId) {
          return NextResponse.json({ error: 'Payroll period not found.' }, { status: 404 });
        }
        if (period) {
          await db.$transaction([
            db.payrollPeriod.update({
              where: { id: periodId },
              data: { status: 'Paid' },
            }),
            db.payslip.updateMany({
              where: {
                companyId: session.companyId,
                month: period.month,
                year: period.year,
              },
              data: {
                paymentStatus: 'Paid',
                paymentDate: new Date(),
                paymentMode: 'BankTransfer',
                paymentReference,
              },
            }),
          ]);
        }
        return NextResponse.json({ success: true, message: 'All payslips marked Paid.' });
      }

      return NextResponse.json({ error: 'payslipId or periodId is required.' }, { status: 400 });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Payroll action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
