import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export const runtime = 'nodejs';

const ALLOWED_ROLES = ['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin'];

function documentRoot() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.CANDIDATE_DOCUMENTS_DIR || path.join(process.cwd(), 'private', 'candidate-documents'));
}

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
      select: { id: true, candidateId: true, originalName: true, storageKey: true },
    });
    if (!document) return NextResponse.json({ error: 'Candidate document not found.' }, { status: 404 });
    if (!/^[0-9a-f-]{36}\.pdf$/i.test(document.storageKey)) {
      console.error('Candidate document has invalid storage key:', document.id);
      return NextResponse.json({ error: 'Candidate document is unavailable.' }, { status: 500 });
    }

    let bytes: Buffer;
    try {
      bytes = await readFile(path.join(/*turbopackIgnore: true*/ documentRoot(), document.storageKey));
    } catch (error) {
      console.error('Private candidate document is missing:', document.id, error);
      return NextResponse.json({ error: 'Candidate document is unavailable.' }, { status: 404 });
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
        'Content-Type': 'application/pdf',
        'Content-Length': String(bytes.length),
        'Content-Disposition': `${disposition}; filename="candidate-document.pdf"; filename*=UTF-8''${safeName}`,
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
