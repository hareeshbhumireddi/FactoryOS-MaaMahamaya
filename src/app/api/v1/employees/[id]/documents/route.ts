import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  DOCUMENT_CATEGORY_MAP,
  EMPLOYEE_DOCUMENT_CATEGORIES,
} from '@/lib/employee-lifecycle';
import {
  VaultEncryptionUnavailableError,
  canAccessEmployeeDocument,
  employeeDocumentsRoot,
  encryptVaultBytesIfConfigured,
  getVaultDiagnostics,
  isConfidentialCategory,
  resolveSafeStoragePath,
  validateEmployeeUploadFile,
} from '@/lib/employee-documents';

export const runtime = 'nodejs';

const HR_ADMIN_ROLES = new Set(['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin']);
const HR_ONLY_UPLOAD_CATEGORIES = new Set(['OfferLetter', 'AppointmentLetter']);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: employeeId } = await context.params;
    const targetEmployee = await db.employee.findFirst({
      where: { id: employeeId, companyId: session.companyId, deletedAt: null },
      select: { id: true, departmentId: true, fullName: true },
    });
    if (!targetEmployee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const isAdminOrHr = HR_ADMIN_ROLES.has(session.role);
    const isSelf = Boolean(session.employeeId && session.employeeId === employeeId);
    let viewerDepartmentId: string | null = null;

    if (!isAdminOrHr && !isSelf) {
      if (session.role === 'Department Manager' && session.employeeId) {
        const viewer = await db.employee.findFirst({
          where: { id: session.employeeId, companyId: session.companyId, deletedAt: null },
          select: { departmentId: true },
        });
        viewerDepartmentId = viewer?.departmentId || null;
        if (!viewerDepartmentId || viewerDepartmentId !== targetEmployee.departmentId) {
          return NextResponse.json({ error: 'Forbidden: You cannot access documents outside your department.' }, { status: 403 });
        }
      } else {
        return NextResponse.json({ error: 'Forbidden: You do not have permission to view these employee documents.' }, { status: 403 });
      }
    }

    const documents = await db.employeeDocument.findMany({
      where: { companyId: session.companyId, employeeId, deletedAt: null },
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
        updatedAt: true,
        uploadedBy: { select: { id: true, name: true, role: true } },
        verifiedBy: { select: { id: true, name: true, role: true } },
      },
    });

    const visibleDocs = documents
      .filter((doc) =>
        canAccessEmployeeDocument({
          viewerRole: session.role,
          viewerEmployeeId: session.employeeId,
          viewerDepartmentId,
          targetEmployeeId: targetEmployee.id,
          targetDepartmentId: targetEmployee.departmentId,
          isConfidential: doc.isConfidential,
        }),
      )
      .map((doc) =>
        isAdminOrHr || isSelf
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
              updatedAt: doc.updatedAt,
            },
      );

    const presentCategories = new Set((isAdminOrHr || isSelf ? documents : visibleDocs).map((d) => d.category));
    const missingRecommended = EMPLOYEE_DOCUMENT_CATEGORIES
      .filter((c) => c.recommendedForOnboarding && (isAdminOrHr || isSelf || !c.isConfidential) && !presentCategories.has(c.key))
      .map((c) => ({ key: c.key, label: c.label }));

    const diagnostics = getVaultDiagnostics();

    return NextResponse.json({
      employeeId: targetEmployee.id,
      documents: visibleDocs,
      categories: EMPLOYEE_DOCUMENT_CATEGORIES,
      missingRecommended,
      encryptionActive: diagnostics.encryptionActive,
      encryptionRequired: diagnostics.encryptionRequired,
      activeKeyId: diagnostics.activeKeyId,
      legacyKeyCount: diagnostics.legacyKeyCount,
      oneDriveSafe: diagnostics.oneDriveSafe,
      vaultDiagnostics: diagnostics,
      storageNotice: diagnostics.encryptionActive
        ? `Encrypted external server vault active (AES-256-GCM at rest, keyId=${diagnostics.activeKeyId}).`
        : diagnostics.encryptionRequired
          ? 'Vault encryption key is missing — document uploads are blocked by fail-closed policy (HTTP 503).'
          : 'Unencrypted local external vault explicitly allowed via opt-in flag. Do not upload real employee PII documents.',
    });
  } catch (error) {
    console.error('Employee documents GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: employeeId } = await context.params;
    const isAdminOrHr = HR_ADMIN_ROLES.has(session.role);
    const isSelf = Boolean(session.employeeId && session.employeeId === employeeId);

    if (!isAdminOrHr && !isSelf) {
      return NextResponse.json(
        { error: 'Forbidden: Only HR/Admin or the owning employee may upload employee documents.' },
        { status: 403 },
      );
    }

    const employee = await db.employee.findFirst({
      where: { id: employeeId, companyId: session.companyId, deletedAt: null },
      select: { id: true, fullName: true },
    });
    if (!employee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const category = String(formData.get('category') || '').trim();
    const titleInput = String(formData.get('title') || '').trim();
    const descriptionInput = String(formData.get('description') || '').trim();
    const expiryDateInput = String(formData.get('expiryDate') || '').trim();
    const replaceDocumentId = String(formData.get('replaceDocumentId') || '').trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a PDF, PNG, or JPEG file to upload.' }, { status: 400 });
    }
    if (!DOCUMENT_CATEGORY_MAP.has(category)) {
      return NextResponse.json({ error: 'Invalid document category specified.' }, { status: 400 });
    }
    if (!isAdminOrHr && HR_ONLY_UPLOAD_CATEGORIES.has(category)) {
      return NextResponse.json(
        { error: `Only HR or Company Administrators can issue or replace ${category} documents.` },
        { status: 403 },
      );
    }

    let expiryDate: Date | null = null;
    if (expiryDateInput) {
      const parsedExp = new Date(expiryDateInput);
      if (Number.isNaN(parsedExp.getTime())) {
        return NextResponse.json({ error: 'Invalid document expiry date.' }, { status: 400 });
      }
      expiryDate = parsedExp;
    }

    let nextVersion = 1;
    let previousDoc: { id: string; version: number; verificationStatus: string; category: string; storageKey: string } | null = null;
    if (replaceDocumentId) {
      previousDoc = await db.employeeDocument.findFirst({
        where: { id: replaceDocumentId, employeeId, companyId: session.companyId, deletedAt: null },
        select: { id: true, version: true, verificationStatus: true, category: true, storageKey: true },
      });
      if (!previousDoc) {
        return NextResponse.json({ error: 'Document to replace was not found.' }, { status: 404 });
      }
      if (!isAdminOrHr && HR_ONLY_UPLOAD_CATEGORIES.has(previousDoc.category)) {
        return NextResponse.json({ error: 'Forbidden: Only HR/Admin can replace HR-issued employment letters.' }, { status: 403 });
      }
      nextVersion = previousDoc.version + 1;
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const validation = validateEmployeeUploadFile(file.name, file.type, bytes);
    if (!validation.valid || !validation.ext || !validation.canonicalMime || !validation.normalizedName) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const storageKey = `${randomUUID()}${validation.ext}`;
    const root = employeeDocumentsRoot();
    const filePath = resolveSafeStoragePath(root, storageKey);
    if (!filePath) {
      return NextResponse.json({ error: 'Failed to resolve safe vault path.' }, { status: 500 });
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
    await writeFile(filePath, encoded.data, { flag: 'wx', mode: 0o600 });

    const categoryMeta = DOCUMENT_CATEGORY_MAP.get(category)!;
    const isConfidential = isConfidentialCategory(category);
    const title = titleInput || categoryMeta.label;

    try {
      const createdDoc = await db.$transaction(async (tx) => {
        const doc = await tx.employeeDocument.create({
          data: {
            companyId: session.companyId,
            employeeId,
            uploadedById: session.userId,
            category,
            title,
            description: descriptionInput || null,
            originalName: validation.normalizedName!,
            storageKey,
            mimeType: validation.canonicalMime!,
            sizeBytes: bytes.length,
            verificationStatus: 'Pending Verification',
            expiryDate,
            isConfidential,
            version: nextVersion,
          },
          select: {
            id: true,
            category: true,
            title: true,
            description: true,
            originalName: true,
            mimeType: true,
            sizeBytes: true,
            verificationStatus: true,
            expiryDate: true,
            isConfidential: true,
            version: true,
            createdAt: true,
          },
        });

        if (previousDoc) {
          await tx.employeeDocument.update({
            where: { id: previousDoc.id },
            data: {
              replacedById: doc.id,
              deletedAt: new Date(),
            },
          });
        }

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: previousDoc ? 'Employee Document Replaced' : 'Employee Document Uploaded',
            entity: 'EmployeeDocument',
            entityId: doc.id,
            details: `${previousDoc ? `Replaced v${previousDoc.version} -> v${nextVersion}` : 'Uploaded'} ${category} (${validation.normalizedName}) for employee ${employeeId}`,
          },
        });

        return doc;
      });

      if (previousDoc) {
        const prevPath = resolveSafeStoragePath(root, previousDoc.storageKey);
        if (prevPath) {
          await rm(prevPath, { force: true }).catch(() => {});
        }
      }

      return NextResponse.json({ success: true, document: createdDoc }, { status: 201 });
    } catch (err) {
      await rm(filePath, { force: true }).catch(() => {});
      throw err;
    }
  } catch (error) {
    console.error('Employee documents POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
