import { readFile } from 'node:fs/promises';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  VaultDecryptionError,
  candidateDocumentsRoot,
  decryptVaultBytesIfNeeded,
  resolveSafeStoragePath,
} from '@/lib/employee-documents';

export const runtime = 'nodejs';

const ALLOWED_ROLES = ['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin'];

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ documentId: string }> },
) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ALLOWED_ROLES.includes(session.role)) {
      return NextResponse.json({ error: 'You are not allowed to view candidate documents.' }, { status: 403 });
    }

    const { documentId } = await context.params;
    const document = await db.candidateDocument.findFirst({
      where: { id: documentId, companyId: session.companyId },
      select: { id: true, candidateId: true, originalName: true, storageKey: true, mimeType: true },
    });
    if (!document) return NextResponse.json({ error: 'Candidate document not found.' }, { status: 404 });
    const filePath = resolveSafeStoragePath(candidateDocumentsRoot(), document.storageKey);
    if (!filePath) {
      console.error('Candidate document has invalid storage key:', document.id);
      return NextResponse.json({ error: 'Candidate document is unavailable.' }, { status: 500 });
    }

    let stored: Buffer;
    try {
      stored = await readFile(filePath);
    } catch (error) {
      console.error('Private candidate document is missing:', document.id, error);
      return NextResponse.json({ error: 'Candidate document is unavailable.' }, { status: 404 });
    }

    let bytes: Buffer;
    try {
      bytes = decryptVaultBytesIfNeeded(stored);
    } catch (err) {
      if (err instanceof VaultDecryptionError) {
        return NextResponse.json(
          { error: 'Stored candidate document could not be decrypted or authenticated with configured vault keys.' },
          { status: 500 },
        );
      }
      return NextResponse.json({ error: 'Stored candidate document decryption failed.' }, { status: 500 });
    }

    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: req.nextUrl.searchParams.get('download') === '1' ? 'Candidate document downloaded' : 'Candidate document viewed',
        entity: 'CandidateDocument',
        entityId: document.id,
        details: `Candidate document accessed for candidate ${document.candidateId}`,
      },
    });

    const disposition = req.nextUrl.searchParams.get('download') === '1' ? 'attachment' : 'inline';
    const safeName = encodeURIComponent(document.originalName);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': document.mimeType || 'application/pdf',
        'Content-Length': String(bytes.length),
        'Content-Disposition': `${disposition}; filename="candidate-document"; filename*=UTF-8''${safeName}`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Referrer-Policy': 'no-referrer',
      },
    });
  } catch (error) {
    console.error('Candidate document access error:', error);
    return NextResponse.json({ error: 'Could not access candidate document.' }, { status: 500 });
  }
}
