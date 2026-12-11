import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  canAccessComplaint,
  generateSafeStoredFilename,
  validateAttachmentFile,
} from '@/lib/complaints';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const complaint = await db.complaint.findFirst({ where: { id, deletedAt: null } });
    if (!complaint) {
      return NextResponse.json({ error: 'Complaint not found' }, { status: 404 });
    }
    if (!canAccessComplaint(session, complaint)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const stage = String(formData.get('stage') || 'REGISTRATION').toUpperCase();

    if (!files || files.length === 0) {
      return NextResponse.json({ error: 'No files provided' }, { status: 400 });
    }

    const storageDir = path.join(process.cwd(), 'storage', 'complaints', id);
    await fs.mkdir(storageDir, { recursive: true });

    const createdAttachments = [];
    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const validationError = validateAttachmentFile(file.name, file.type, buffer);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }

      const storedFileName = generateSafeStoredFilename(file.name);
      const storagePath = path.join(storageDir, storedFileName);
      await fs.writeFile(storagePath, buffer);

      const attachment = await db.complaintAttachment.create({
        data: {
          complaintId: id,
          fileName: file.name,
          storedFileName,
          mimeType: file.type,
          fileSize: buffer.length,
          storagePath,
          uploadedByUserId: session.userId,
          uploadedByName: session.name,
          stage,
        },
      });
      createdAttachments.push(attachment);
    }

    return NextResponse.json({ attachments: createdAttachments }, { status: 201 });
  } catch (error) {
    console.error('Complaint attachment upload error:', error);
    return NextResponse.json({ error: 'Failed to upload attachment' }, { status: 500 });
  }
}
