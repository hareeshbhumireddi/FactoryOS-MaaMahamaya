import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { db } from '@/lib/db';
import {
  computeTargetResolutionDate,
  generateSafeStoredFilename,
  validateAttachmentFile,
} from '@/lib/complaints';

const PUBLIC_VILLAGE_CATEGORIES = [
  'Water Supply Problem',
  'Road and Infrastructure Issues',
  'Pollution',
  'Dust and Air Quality',
  'Noise Pollution',
  'Industrial Emissions and Environmental Concerns',
  'Drainage and Sewage Problems',
  'Transportation Issues',
  'Public Safety Concerns',
  'Employment-Related Requests',
  'Community Development',
  'Waste Disposal and Sanitation',
  'Other',
] as const;

const MAX_FILES = 5;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    const rawCategory = String(formData.get('categoryName') || '').trim();
    const customCategory = String(formData.get('customCategory') || '').trim();
    const subject = String(formData.get('subject') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const villageName = String(formData.get('villageName') || '').trim();
    const mandal = String(formData.get('mandal') || '').trim();
    const district = String(formData.get('district') || '').trim();
    const landmark = String(formData.get('landmark') || '').trim();
    const complainantName = String(formData.get('complainantName') || '').trim();
    const complainantContact = String(formData.get('complainantContact') || '').trim();
    const complainantEmail = String(formData.get('complainantEmail') || '').trim();

    if (!PUBLIC_VILLAGE_CATEGORIES.includes(rawCategory as (typeof PUBLIC_VILLAGE_CATEGORIES)[number])) {
      return NextResponse.json({ error: 'Please select a valid Village Complaint Category.' }, { status: 400 });
    }
    if (rawCategory === 'Other' && !customCategory) {
      return NextResponse.json({ error: 'Please specify the complaint category.' }, { status: 400 });
    }
    if (!subject || !description) {
      return NextResponse.json({ error: 'Complaint subject and detailed description are required.' }, { status: 400 });
    }
    if (!villageName || !mandal || !district) {
      return NextResponse.json({ error: 'Village Name, Mandal, and District are required.' }, { status: 400 });
    }

    if (complainantContact && !/^[0-9+\-\s()]{7,15}$/.test(complainantContact)) {
      return NextResponse.json({ error: 'Please enter a valid phone number.' }, { status: 400 });
    }
    if (complainantEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(complainantEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const files = formData.getAll('files') as File[];
    if (files.length > MAX_FILES) {
      return NextResponse.json({ error: `Maximum ${MAX_FILES} attachments are allowed.` }, { status: 400 });
    }

    const validatedFiles: Array<{ file: File; buffer: Buffer; storedFileName: string }> = [];
    for (const file of files) {
      if (!file || file.size === 0) continue;
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const validationError = validateAttachmentFile(file.name, file.type, buffer);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }
      validatedFiles.push({
        file,
        buffer,
        storedFileName: generateSafeStoredFilename(file.name),
      });
    }

    const finalCategoryName = rawCategory === 'Other' ? `Other: ${customCategory}` : rawCategory;
    const fullDescription = landmark ? `${description}\n\nNearby Landmark: ${landmark}` : description;

    const now = new Date();
    const recordedTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const year = now.getFullYear();
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const complaintNumber = `CMP-VLG-${year}-${randomSuffix}`;
    const targetResolutionDate = computeTargetResolutionDate('MEDIUM', now);

    const complaint = await db.$transaction(async (tx) => {
      const created = await tx.complaint.create({
        data: {
          complaintNumber,
          complaintType: 'VILLAGE',
          categoryName: finalCategoryName,
          subject,
          description: fullDescription,
          recordedDate: now,
          recordedTime,
          recordedThrough: 'Official Website',
          recordedByName: 'Public Website Visitor',
          villageName,
          mandal,
          district,
          complainantName: complainantName || null,
          complainantContact: complainantContact || null,
          complainantEmail: complainantEmail || null,
          priority: 'MEDIUM',
          status: 'REGISTERED',
          targetResolutionDate,
        },
      });

      await tx.complaintStatusHistory.create({
        data: {
          complaintId: created.id,
          previousStatus: null,
          newStatus: 'REGISTERED',
          changedByUserId: 'PUBLIC_PORTAL',
          changedByName: complainantName || 'Public Website Visitor',
          remarks: 'Submitted via Official Website public complaint form',
        },
      });

      await tx.complaintNotification.create({
        data: {
          complaintId: created.id,
          eventType: 'COMPLAINT_REGISTERED',
          channel: 'IN_APP',
          deliveryStatus: 'SENT',
          providerResponse: 'Public village complaint logged for admin review',
        },
      });

      return created;
    });

    if (validatedFiles.length > 0) {
      const storageDir = path.join(process.cwd(), 'storage', 'complaints', complaint.id);
      await fs.mkdir(storageDir, { recursive: true });
      for (const item of validatedFiles) {
        const storagePath = path.join(storageDir, item.storedFileName);
        await fs.writeFile(storagePath, item.buffer);
        await db.complaintAttachment.create({
          data: {
            complaintId: complaint.id,
            fileName: item.file.name,
            storedFileName: item.storedFileName,
            mimeType: item.file.type,
            fileSize: item.buffer.length,
            storagePath,
            uploadedByUserId: 'PUBLIC_PORTAL',
            uploadedByName: complainantName || 'Public Website Visitor',
            stage: 'REGISTRATION',
          },
        });
      }
    }

    return NextResponse.json(
      {
        complaintNumber: complaint.complaintNumber,
        recordedDate: complaint.recordedDate,
        categoryName: complaint.categoryName,
        villageName: complaint.villageName,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Public complaint POST error:', error);
    return NextResponse.json({ error: 'Failed to submit complaint. Please try again.' }, { status: 500 });
  }
}
