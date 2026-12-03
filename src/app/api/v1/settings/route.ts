import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { getSession, hashPassword, normalizeRole } from '@/lib/auth';
import { getVaultDiagnostics } from '@/lib/employee-documents';
import { isHrOrAdminRole } from '@/lib/hrms-access';
import { hasPermission } from '@/lib/permissions';
import { sendTransactionalEmail } from '@/lib/email';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { companyId } = session;

    // Fetch Company Details
    const company = await db.company.findUnique({
      where: { id: companyId },
    });

    // Fetch all users in company
    const members = await db.user.findMany({
      where: { companyId, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { role: 'asc' },
    });

    // Fetch all Company Settings
    const settings = await db.settings.findMany({
      where: { companyId },
    });

    const isAdminOrHr = isHrOrAdminRole(session.role);
    const vaultDiagnostics = isAdminOrHr ? getVaultDiagnostics() : undefined;

    // Explicit allowlisted DTO — never expose company member directory to non-admin roles
    const safeCompany = isAdminOrHr
      ? company
      : company
        ? {
            id: company.id,
            name: company.name,
            code: company.code,
            industryType: company.industryType,
            plantLocation: company.plantLocation,
          }
        : null;

    return NextResponse.json({
      company: safeCompany,
      members: isAdminOrHr ? members : [],
      settings: isAdminOrHr ? settings : [],
      ...(vaultDiagnostics ? { vaultDiagnostics } : {}),
    });
  } catch (error) {
    console.error('Settings GET failure:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { companyId } = session;
    const body = await req.json();
    const { action } = body;

    // Require canonical company management permissions (Super Admin, Company Admin, Owner)
    if (!hasPermission(session.role, 'company:manage')) {
      return NextResponse.json({ error: 'Forbidden. Company administrator permissions required.' }, { status: 403 });
    }

    if (action === 'updateCompany') {
      const { name, phone, address, gstNumber } = body;

      if (!name) {
        return NextResponse.json({ error: 'Company Name is required' }, { status: 400 });
      }

      const company = await db.company.update({
        where: { id: companyId },
        data: {
          name,
          phone,
          address,
          gstNumber,
        },
      });

      // Audit Log
      await db.auditLog.create({
        data: {
          companyId,
          userId: session.userId,
          action: 'Update Settings',
          entity: 'Company',
          entityId: companyId,
          details: `Updated company metadata: ${name}`,
        },
      });

      return NextResponse.json(company);
    }

    if (action === 'inviteUser') {
      const { name, email, role = 'Employee', departmentId, designationId } = body;

      if (!name || typeof name !== 'string' || !name.trim() || !email || typeof email !== 'string') {
        return NextResponse.json({ error: 'Full name and email are required.' }, { status: 400 });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const targetRole = normalizeRole(role);
      const allowedTargetRoles = [
        'Super Admin',
        'Company Admin',
        'HR Admin',
        'Department Manager',
        'Supervisor',
        'Employee',
      ];
      if (!allowedTargetRoles.includes(targetRole)) {
        return NextResponse.json({ error: 'Invalid canonical role specified.' }, { status: 400 });
      }

      // Privilege escalation check: only Super Admin / Owner may assign Super Admin
      const callerNorm = normalizeRole(session.role);
      if (targetRole === 'Super Admin' && session.role !== 'Super Admin' && session.role !== 'Owner' && callerNorm !== 'Super Admin') {
        return NextResponse.json({ error: 'Forbidden: Only Super Admin can assign Super Admin privileges.' }, { status: 403 });
      }

      const [existingUser, existingEmployee] = await Promise.all([
        db.user.findFirst({ where: { email: normalizedEmail, deletedAt: null } }),
        db.employee.findFirst({ where: { companyId, workEmail: normalizedEmail, deletedAt: null } }),
      ]);

      if (existingUser || existingEmployee) {
        return NextResponse.json({ error: 'Email is already registered in this workspace.' }, { status: 400 });
      }

      const empCount = await db.employee.count({ where: { companyId } });
      const employeeCode = `MMA-EMP-${String(empCount + 1).padStart(3, '0')}`;
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const placeholderHash = await hashPassword(crypto.randomBytes(24).toString('hex'));

      const nameParts = name.trim().split(/\s+/);
      const firstName = nameParts[0] || name.trim();
      const lastName = nameParts.slice(1).join(' ') || '-';

      const created = await db.$transaction(async (tx) => {
        const employee = await tx.employee.create({
          data: {
            companyId,
            employeeCode,
            firstName,
            lastName,
            fullName: name.trim(),
            workEmail: normalizedEmail,
            status: 'Active',
            departmentId: departmentId || null,
            designationId: designationId || null,
          },
        });

        const user = await tx.user.create({
          data: {
            companyId,
            email: normalizedEmail,
            passwordHash: placeholderHash,
            name: name.trim(),
            role: targetRole,
            isActive: 'false',
            employeeId: employee.id,
          },
        });

        const invitation = await tx.invitation.create({
          data: {
            companyId,
            employeeId: employee.id,
            email: normalizedEmail,
            role: targetRole,
            token,
            status: 'Pending',
            expiresAt,
            createdById: session.userId,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId,
            userId: session.userId,
            action: 'Invite User',
            entity: 'User',
            entityId: user.id,
            details: `Created linked Employee (${employeeCode}) and single-use invitation for ${name.trim()} (${targetRole})`,
          },
        });

        return { employee, user, invitation };
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const activationUrl = `/activate?token=${token}`;
      const emailResult = await sendTransactionalEmail({
        to: normalizedEmail,
        subject: 'Activate Your FactoryOS Account — Maa Mahamaya Industries Limited',
        text: `Hello ${name.trim()}, you have been invited to FactoryOS as ${targetRole}. Activate your account at ${appUrl}${activationUrl}`,
        html: `<p>Hello <strong>${name.trim()}</strong>,</p><p>You have been invited to FactoryOS as <strong>${targetRole}</strong>.</p><p><a href="${appUrl}${activationUrl}">Activate Your Account</a> (valid for 7 days)</p>`,
      });

      return NextResponse.json(
        {
          id: created.user.id,
          name: created.user.name,
          email: created.user.email,
          role: created.user.role,
          employeeCode: created.employee.employeeCode,
          activationUrl,
          emailSent: emailResult.sent,
          emailConfigured: emailResult.configured,
          createdAt: created.user.createdAt,
        },
        { status: 201 },
      );
    }

    if (action === 'updateInvoiceLayout') {
      const { layout } = body;

      if (!layout) {
        return NextResponse.json({ error: 'Layout configuration is required' }, { status: 400 });
      }

      const setting = await db.settings.upsert({
        where: {
          companyId_key: {
            companyId,
            key: 'billing_template_layout',
          },
        },
        update: {
          value: JSON.stringify(layout),
        },
        create: {
          companyId,
          key: 'billing_template_layout',
          value: JSON.stringify(layout),
        },
      });

      // Audit Log
      await db.auditLog.create({
        data: {
          companyId,
          userId: session.userId,
          action: 'Update Settings',
          entity: 'Settings',
          entityId: setting.id,
          details: 'Updated customizable invoice layout configuration',
        },
      });

      return NextResponse.json(setting);
    }

    return NextResponse.json({ error: 'Invalid operation' }, { status: 400 });
  } catch (error) {
    console.error('Settings POST failure:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
