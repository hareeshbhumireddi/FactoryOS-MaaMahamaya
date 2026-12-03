import { readFile, rm } from 'node:fs/promises';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  VaultDecryptionError,
  canAccessEmployeeDocument,
  decryptVaultBytesIfNeeded,
  employeeDocumentsRoot,
  resolveSafeStoragePath,
} from '@/lib/employee-documents';

export const runtime = 'nodejs';

const HR_ADMIN_ROLES = new Set(['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin']);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ documentId: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { documentId } = await context.params;
    const document = await db.employeeDocument.findFirst({
      where: { id: documentId, companyId: session.companyId, deletedAt: null },
      include: {
        employee: { select: { id: true, departmentId: true, fullName: true } },
      },
    });
    if (!document) {
      return NextResponse.json({ error: 'Employee document not found.' }, { status: 404 });
    }

    let viewerDepartmentId: string | null = null;
    if (!HR_ADMIN_ROLES.has(session.role) && session.employeeId !== document.employeeId) {
      if (session.role === 'Department Manager' && session.employeeId) {
        const viewer = await db.employee.findFirst({
          where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
          select: { departmentId: true },
        });
        viewerDepartmentId = viewer?.departmentId || null;
      }
    }

    const allowed = canAccessEmployeeDocument({
      viewerRole: session.role,
      viewerEmployeeId: session.employeeId,
      viewerDepartmentId,
      targetEmployeeId: document.employee.id,
      targetDepartmentId: document.employee.departmentId,
      isConfidential: document.isConfidential,
    });
    if (!allowed) {
      return NextResponse.json(
        { error: 'Forbidden: You are not authorized to access this employee document.' },
        { status: 403 },
      );
    }

    const filePath = resolveSafeStoragePath(employeeDocumentsRoot(), document.storageKey);
    if (!filePath) {
      console.error('Invalid employee document storage key:', document.id);
      return NextResponse.json({ error: 'Document unavailable.' }, { status: 500 });
    }

    let stored: Buffer;
    try {
      stored = await readFile(filePath);
    } catch {
      return NextResponse.json({ error: 'Stored document file is missing or unreadable.' }, { status: 404 });
    }

    let bytes: Buffer;
    try {
      bytes = decryptVaultBytesIfNeeded(stored);
    } catch (err) {
      if (err instanceof VaultDecryptionError) {
        return NextResponse.json(
          { error: 'Stored document could not be decrypted or authenticated with configured vault keys.' },
          { status: 500 },
        );
      }
      return NextResponse.json({ error: 'Stored document decryption failed.' }, { status: 500 });
    }

    const isDownload = req.nextUrl.searchParams.get('download') === '1';
    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: isDownload ? 'Employee Document Downloaded' : 'Employee Document Viewed',
        entity: 'EmployeeDocument',
        entityId: document.id,
        details: `${isDownload ? 'Downloaded' : 'Viewed'} ${document.category} (${document.originalName}) for employee ${document.employeeId}`,
      },
    });

    const disposition = isDownload ? 'attachment' : 'inline';
    const safeName = encodeURIComponent(document.originalName);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': document.mimeType || 'application/pdf',
        'Content-Length': String(bytes.length),
        'Content-Disposition': `${disposition}; filename="employee-document"; filename*=UTF-8''${safeName}`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Referrer-Policy': 'no-referrer',
      },
    });
  } catch (error) {
    console.error('Employee document GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ documentId: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!HR_ADMIN_ROLES.has(session.role)) {
      return NextResponse.json(
        { error: 'Forbidden: Only HR or Company Administrators can verify or reject documents.' },
        { status: 403 },
      );
    }

    const { documentId } = await context.params;
    const document = await db.employeeDocument.findFirst({
      where: { id: documentId, companyId: session.companyId, deletedAt: null },
    });
    if (!document) {
      return NextResponse.json({ error: 'Employee document not found.' }, { status: 404 });
    }

    // Prevent self-verification even if HR user holds an employee profile
    if (session.employeeId && document.employeeId === session.employeeId) {
      return NextResponse.json(
        { error: 'Forbidden: Self-verification of your own documents is prohibited.' },
        { status: 403 },
      );
    }

    const body = await req.json();
    const { verificationStatus, verificationNotes, description, title } = body;

    if (
      verificationStatus !== undefined &&
      !['Pending Verification', 'Verified', 'Rejected'].includes(verificationStatus)
    ) {
      return NextResponse.json({ error: 'Invalid verification status.' }, { status: 400 });
    }

    const updated = await db.$transaction(async (tx) => {
      const doc = await tx.employeeDocument.update({
        where: { id: document.id },
        data: {
          ...(verificationStatus !== undefined
            ? {
              verificationStatus,
              verifiedById: verificationStatus === 'Pending Verification' ? null : session.userId,
              verifiedAt: verificationStatus === 'Pending Verification' ? null : new Date(),
            }
            : {}),
          ...(verificationNotes !== undefined ? { verificationNotes: verificationNotes || null } : {}),
          ...(typeof description === 'string' ? { description: description || null } : {}),
          ...(typeof title === 'string' && title.trim() ? { title: title.trim() } : {}),
        },
        select: {
          id: true,
          category: true,
          title: true,
          description: true,
          verificationStatus: true,
          verifiedAt: true,
          verificationNotes: true,
          verifiedBy: { select: { id: true, name: true, role: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: `Employee Document ${verificationStatus || 'Updated'}`,
          entity: 'EmployeeDocument',
          entityId: document.id,
          details: `Document ${document.category} for employee ${document.employeeId} marked ${verificationStatus || 'updated'}${verificationNotes ? `: ${verificationNotes}` : ''}`,
        },
      });

      return doc;
    });

    return NextResponse.json({ success: true, document: updated });
  } catch (error) {
    console.error('Employee document PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ documentId: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { documentId } = await context.params;
    const document = await db.employeeDocument.findFirst({
      where: { id: documentId, companyId: session.companyId, deletedAt: null },
    });
    if (!document) {
      return NextResponse.json({ error: 'Employee document not found.' }, { status: 404 });
    }

    const isAdminOrHr = HR_ADMIN_ROLES.has(session.role);
    const isOwner = Boolean(session.employeeId && session.employeeId === document.employeeId);

    if (!isAdminOrHr && !(isOwner && document.verificationStatus !== 'Verified')) {
      return NextResponse.json(
        { error: 'Forbidden: Only HR/Admin can delete verified or another employee’s documents.' },
        { status: 403 },
      );
    }

    await db.$transaction(async (tx) => {
      await tx.employeeDocument.update({
        where: { id: document.id },
        data: { deletedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Employee Document Deleted',
          entity: 'EmployeeDocument',
          entityId: document.id,
          details: `Archived ${document.category} (${document.originalName}) for employee ${document.employeeId}`,
        },
      });
    });

    const filePath = resolveSafeStoragePath(employeeDocumentsRoot(), document.storageKey);
    if (filePath) {
      await rm(filePath, { force: true }).catch(() => { });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Employee document DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
