import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  HR_COMPANY_ADMIN_ROLES,
  canAccessScopedEmployeeRecord,
  getRequesterEmployeeScope,
} from '@/lib/hrms-access';
import {
  EMPLOYEE_PHOTO_MAX_BYTES,
  VaultDecryptionError,
  VaultEncryptionUnavailableError,
  decryptVaultBytesIfNeeded,
  employeePhotosRoot,
  encryptVaultBytesIfConfigured,
  resolveSafeStoragePath,
  validateEmployeeUploadFile,
} from '@/lib/employee-documents';

export const runtime = 'nodejs';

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
    const employee = await db.employee.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
      select: { id: true, departmentId: true, siteLocationId: true, photoStorageKey: true },
    });
    if (!employee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const requesterScope = ['Department Manager', 'Supervisor'].includes(session.role)
      ? await getRequesterEmployeeScope(session)
      : null;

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

    if (!employee.photoStorageKey) {
      return NextResponse.json({ error: 'Profile photo not found.' }, { status: 404 });
    }

    const filePath = resolveSafeStoragePath(employeePhotosRoot(), employee.photoStorageKey);
    if (!filePath) {
      return NextResponse.json({ error: 'Invalid photo storage key.' }, { status: 500 });
    }

    let stored: Buffer;
    try {
      stored = await readFile(filePath);
    } catch {
      return NextResponse.json({ error: 'Photo file missing or unreadable.' }, { status: 404 });
    }

    let bytes: Buffer;
    try {
      bytes = decryptVaultBytesIfNeeded(stored);
    } catch (err) {
      if (err instanceof VaultDecryptionError) {
        return NextResponse.json(
          { error: 'Stored photo could not be decrypted or authenticated with configured vault keys.' },
          { status: 500 },
        );
      }
      return NextResponse.json({ error: 'Photo decryption failed.' }, { status: 500 });
    }

    const contentType = employee.photoStorageKey.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error('Employee photo GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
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
    const isSelf = session.employeeId === id;
    if (!isAdminOrHr && !isSelf) {
      return NextResponse.json({ error: 'Forbidden: You cannot update another employee profile photo.' }, { status: 403 });
    }

    const employee = await db.employee.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
      select: { id: true, photoStorageKey: true, fullName: true },
    });
    if (!employee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Select a PNG or JPEG photo to upload.' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const validation = validateEmployeeUploadFile(file.name, file.type, bytes, {
      imagesOnly: true,
      maxBytes: EMPLOYEE_PHOTO_MAX_BYTES,
    });
    if (!validation.valid || !validation.ext) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const storageKey = `${randomUUID()}${validation.ext}`;
    const root = employeePhotosRoot();
    const targetPath = resolveSafeStoragePath(root, storageKey);
    if (!targetPath) {
      return NextResponse.json({ error: 'Could not resolve safe storage path.' }, { status: 500 });
    }

    let encoded: { data: Buffer; encrypted: boolean; keyId: string | null };
    try {
      encoded = encryptVaultBytesIfConfigured(bytes);
    } catch (err) {
      if (err instanceof VaultEncryptionUnavailableError) {
        return NextResponse.json({ error: err.message }, { status: 503 });
      }
      throw err;
    }
    await mkdir(root, { recursive: true });
    await writeFile(targetPath, encoded.data, { flag: 'wx', mode: 0o600 });

    const photoUrl = `/api/v1/employees/${employee.id}/photo?v=${Date.now()}`;
    try {
      await db.$transaction(async (tx) => {
        await tx.employee.update({
          where: { id: employee.id },
          data: {
            photoStorageKey: storageKey,
            photoUrl,
          },
        });
        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'Employee Photo Updated',
            entity: 'Employee',
            entityId: employee.id,
            details: `Profile photo updated for ${employee.fullName}`,
          },
        });
      });

      if (employee.photoStorageKey) {
        const oldPath = resolveSafeStoragePath(root, employee.photoStorageKey);
        if (oldPath) {
          await rm(oldPath, { force: true }).catch(() => { });
        }
      }

      return NextResponse.json({ success: true, photoUrl });
    } catch (error) {
      await rm(targetPath, { force: true }).catch(() => { });
      throw error;
    }
  } catch (error) {
    console.error('Employee photo POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
