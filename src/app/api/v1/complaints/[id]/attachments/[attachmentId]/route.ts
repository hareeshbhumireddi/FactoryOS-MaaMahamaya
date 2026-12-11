import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { canAccessComplaint } from '@/lib/complaints';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; attachmentId: string }> }
) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, attachmentId } = await context.params;
    const complaint = await db.complaint.findFirst({ where: { id, deletedAt: null } });
    if (!complaint) {
      return NextResponse.json({ error: 'Complaint not found' }, { status: 404 });
    }
    if (!canAccessComplaint(session, complaint)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const attachment = await db.complaintAttachment.findFirst({
      where: { id: attachmentId, complaintId: id },
    });
    if (!attachment) {
      return NextResponse.json({ error: 'Attachment not found' }, { status: 404 });
    }

    const fileBuffer = await fs.readFile(attachment.storagePath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': attachment.mimeType,
        'Content-Disposition': `inline; filename="${encodeURIComponent(attachment.fileName)}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Complaint attachment download error:', error);
    return NextResponse.json({ error: 'Failed to download attachment' }, { status: 500 });
  }
}
