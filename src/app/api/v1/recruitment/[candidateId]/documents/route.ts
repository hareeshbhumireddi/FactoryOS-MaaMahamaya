import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  VaultEncryptionUnavailableError,
  candidateDocumentsRoot,
  encryptVaultBytesIfConfigured,
  resolveSafeStoragePath,
} from '@/lib/employee-documents';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_ROLES = ['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin'];

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ candidateId: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ALLOWED_ROLES.includes(session.role)) {
      return NextResponse.json({ error: 'Only authorized HR and company administrators can manage candidate documents.' }, { status: 403 });
    }

    const { candidateId } = await context.params;
    const candidate = await db.candidate.findFirst({
      where: { id: candidateId, companyId: session.companyId, deletedAt: null },
      select: { id: true, companyId: true },
    });
    if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

    const formData = await req.formData();
    const file = formData.get('file');
    const documentType = formData.get('documentType');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Select a PDF document to upload.' }, { status: 400 });
    }
    if (documentType !== 'Resume' && documentType !== 'Supporting') {
      return NextResponse.json({ error: 'Choose Resume or Supporting Document.' }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Documents must be between 1 byte and 10 MB.' }, { status: 400 });
    }

    const normalizedName = path.basename(file.name).replace(/[^\w.-]/g, '_').slice(0, 120);
    if (path.extname(normalizedName).toLowerCase() !== '.pdf' || file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'Only PDF files are accepted for candidate documents.' }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length < 5 || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return NextResponse.json({ error: 'The file content is not a valid PDF document.' }, { status: 400 });
    }

    const storageKey = `${randomUUID()}.pdf`;
    const root = candidateDocumentsRoot();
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

    try {
      const document = await db.$transaction(async (tx) => {
        const savedDocument = await tx.candidateDocument.create({
          data: {
            companyId: session.companyId,
            candidateId,
            uploadedById: session.userId,
            originalName: normalizedName || 'candidate-document.pdf',
            storageKey,
            documentType,
            mimeType: 'application/pdf',
            sizeBytes: bytes.length,
          },
          select: {
            id: true,
            originalName: true,
            documentType: true,
            mimeType: true,
            sizeBytes: true,
            createdAt: true,
          },
        });
        if (documentType === 'Resume') {
          await tx.candidate.update({
            where: { id: candidate.id },
            data: { resumeFileName: normalizedName, resumeUrl: null },
          });
        }

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'Candidate document uploaded',
            entity: 'CandidateDocument',
            entityId: savedDocument.id,
            details: `${documentType} uploaded for candidate ${candidateId}`,
          },
        });
        return savedDocument;
      });

      return NextResponse.json({ success: true, document }, { status: 201 });
    } catch (error) {
      await rm(filePath, { force: true });
      throw error;
    }
  } catch (error) {
    console.error('Candidate document upload error:', error);
    return NextResponse.json({ error: 'Could not save candidate document.' }, { status: 500 });
  }
}
