import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSlidingRateLimit, getClientIpKey } from '@/lib/rate-limit';
import {
  VaultEncryptionUnavailableError,
  candidateDocumentsRoot,
  encryptVaultBytesIfConfigured,
  resolveSafeStoragePath,
} from '@/lib/employee-documents';
import { hasPermission } from '@/lib/permissions';
import {
  dispatchCandidateNotification,
  issueCandidateTrackingToken,
} from '@/lib/recruitment-notifications';

export const runtime = 'nodejs';

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const ALLOWED_RESUME_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_RESUME_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function validateResumeFile(fileName: string, mimeType: string, bytes: Buffer): { valid: boolean; ext?: string; canonicalMime?: string; normalizedName?: string; error?: string } {
  const normalizedName = path.basename(fileName).replace(/[^\w.-]/g, '_').slice(0, 120);
  const ext = path.extname(normalizedName).toLowerCase();
  if (!ALLOWED_RESUME_EXTENSIONS.has(ext) || !ALLOWED_RESUME_MIMES.has(mimeType)) {
    return { valid: false, error: 'Only PDF, DOC, and DOCX resume files are accepted.' };
  }
  if (bytes.length === 0 || bytes.length > MAX_RESUME_BYTES) {
    return { valid: false, error: 'Resume file must be between 1 byte and 10 MB.' };
  }

  // Magic-byte verification: %PDF- for PDF, D0CF11E0 for DOC (OLE2), PK\x03\x04 for DOCX (ZIP)
  if (ext === '.pdf') {
    if (bytes.length < 5 || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return { valid: false, error: 'File content does not match PDF signature.' };
    }
    return { valid: true, ext: '.pdf', canonicalMime: 'application/pdf', normalizedName };
  }
  if (ext === '.doc') {
    const isOle = bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
    if (!isOle) {
      return { valid: false, error: 'File content does not match DOC signature.' };
    }
    return { valid: true, ext: '.doc', canonicalMime: 'application/msword', normalizedName };
  }
  const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (!isZip) {
    return { valid: false, error: 'File content does not match DOCX signature.' };
  }
  return {
    valid: true,
    ext: '.docx',
    canonicalMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    normalizedName,
  };
}

export async function POST(req: NextRequest) {
  try {
    const clientKey = getClientIpKey(req.headers);
    const rate = checkSlidingRateLimit(`careers-apply:${clientKey}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many application submissions. Please try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const formData = await req.formData();
    const fullName = String(formData.get('fullName') || '').trim();
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const phone = String(formData.get('phone') || '').trim();
    const position = String(formData.get('position') || '').trim();
    const jobOpeningIdRaw = String(formData.get('jobOpeningId') || '').trim();
    const highestQualification = String(formData.get('highestQualification') || '').trim();
    const experienceYearsRaw = String(formData.get('experienceYears') || '0').trim();
    const consent = formData.get('consent') === 'true' || formData.get('consent') === 'on';
    const currentLocation = String(formData.get('currentLocation') || '').trim();
    const currentCompany = String(formData.get('currentCompany') || '').trim();
    const noticePeriod = String(formData.get('noticePeriod') || '').trim();
    const linkedinUrl = String(formData.get('linkedinUrl') || '').trim();
    const portfolioUrl = String(formData.get('portfolioUrl') || '').trim();
    const coverLetter = String(formData.get('coverLetter') || '').trim();
    const additionalInfo = String(formData.get('additionalInfo') || '').trim();
    const file = formData.get('resume');

    if (!fullName || !email || !phone || (!position && !jobOpeningIdRaw) || !highestQualification || !consent) {
      return NextResponse.json(
        { error: 'Full name, email, mobile number, position, highest qualification, and consent are required.' },
        { status: 400 },
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }
    if (!/^[+\d\s()-]{8,20}$/.test(phone)) {
      return NextResponse.json({ error: 'Please provide a valid mobile number.' }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please upload your Resume / CV (PDF, DOC, or DOCX).' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const validation = validateResumeFile(file.name, file.type, bytes);
    if (!validation.valid || !validation.ext || !validation.canonicalMime || !validation.normalizedName) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const company = await db.company.findFirst({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' }, select: { id: true } });
    if (!company) {
      return NextResponse.json({ error: 'Organization configuration unavailable.' }, { status: 500 });
    }

    let resolvedOpening: { id: string; title: string } | null = null;
    if (jobOpeningIdRaw) {
      resolvedOpening = await db.jobOpening.findFirst({
        where: { id: jobOpeningIdRaw, companyId: company.id, status: 'Published', deletedAt: null },
        select: { id: true, title: true },
      });
      if (!resolvedOpening) {
        return NextResponse.json({ error: 'Selected job opening is no longer accepting applications.' }, { status: 404 });
      }
    }

    // Duplicate application check within 24 hours for same email & job
    const dupCutoff = new Date(Date.now() - 24 * 3600_000);
    const duplicate = await db.candidate.findFirst({
      where: {
        companyId: company.id,
        email,
        jobOpeningId: resolvedOpening ? resolvedOpening.id : null,
        appliedAt: { gte: dupCutoff },
        deletedAt: null,
      },
      select: { id: true, referenceNumber: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `An application for this position was already submitted recently (Ref: ${duplicate.referenceNumber || duplicate.id}).` },
        { status: 409 },
      );
    }

    const storageKey = `${randomUUID()}${validation.ext}`;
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

    const experienceYears = Math.max(0, Number(experienceYearsRaw) || 0);
    const referenceNumber = `MMIL-APP-${new Date().getFullYear()}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const appliedTitle = resolvedOpening?.title || position;

    try {
      const created = await db.$transaction(async (tx) => {
        const candidate = await tx.candidate.create({
          data: {
            companyId: company.id,
            jobOpeningId: resolvedOpening?.id || null,
            referenceNumber,
            fullName,
            email,
            phone,
            highestQualification,
            currentLocation: currentLocation || null,
            currentCompany: currentCompany || null,
            noticePeriod: noticePeriod || null,
            linkedinUrl: linkedinUrl || null,
            portfolioUrl: portfolioUrl || null,
            coverLetter: coverLetter || null,
            additionalInfo: additionalInfo || null,
            consentGiven: true,
            experienceYears,
            resumeFileName: validation.normalizedName,
            resumeUrl: null,
            status: 'Application Submitted',
          },
          select: { id: true, referenceNumber: true, fullName: true, appliedAt: true },
        });

        await tx.candidateStatusHistory.create({
          data: {
            companyId: company.id,
            candidateId: candidate.id,
            previousStatus: null,
            newStatus: 'Application Submitted',
            changedByName: fullName,
            reason: 'Application submitted via public Careers portal',
          },
        });

        await tx.candidateDocument.create({
          data: {
            companyId: company.id,
            candidateId: candidate.id,
            uploadedById: 'PUBLIC_CAREERS_PORTAL',
            originalName: validation.normalizedName!,
            storageKey,
            documentType: 'Resume',
            mimeType: validation.canonicalMime!,
            sizeBytes: bytes.length,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: company.id,
            action: 'CAREERS_APPLICATION_SUBMITTED',
            entity: 'Candidate',
            entityId: candidate.id,
            details: `Public application ${referenceNumber} submitted for "${appliedTitle}"`,
          },
        });

        return candidate;
      });

      // Role-based permission-filtered notifications (graceful if notification dispatch fails)
      let notifiedRolesCount = 0;
      try {
        const companyUsers = await db.user.findMany({
          where: { companyId: company.id, deletedAt: null, isActive: 'true' },
          select: { role: true },
        });
        const authorizedRoles = Array.from(
          new Set(
            companyUsers
              .map((u) => u.role)
              .filter((role) => hasPermission(role, 'careers:view_applications')),
          ),
        );

        for (const role of authorizedRoles) {
          const alertNumber = `ALT-CAR-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 4).toUpperCase()}`;
          await db.operationalAlert.create({
            data: {
              companyId: company.id,
              alertNumber,
              category: 'CAREERS_APPLICATION',
              severity: 'MEDIUM',
              title: `New Job Application: ${fullName} (${appliedTitle})`,
              description: `Ref: ${referenceNumber} | Exp: ${experienceYears} yrs | Qualification: ${highestQualification} | Submitted: ${created.appliedAt.toISOString()} | Review at /app/hrms?tab=recruitment`,
              entityType: 'Candidate',
              entityId: created.id,
              assignedRole: role,
            },
          });
          notifiedRolesCount++;
        }
      } catch (notifErr) {
        console.error('Careers notification dispatch failed gracefully (application saved):', notifErr);
      }

      // Issue secure candidate tracking link + send Application Received notification
      let trackingUrl: string | null = null;
      try {
        const tracking = await issueCandidateTrackingToken(company.id, created.id);
        trackingUrl = tracking.trackingPath;
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        await dispatchCandidateNotification({
          companyId: company.id,
          candidateId: created.id,
          recipient: email,
          eventType: 'APPLICATION_RECEIVED',
          candidateName: fullName,
          jobTitle: appliedTitle,
          trackingUrl: `${appUrl}${tracking.trackingPath}`,
          idempotencyKey: `app-received-${created.id}`,
        });
      } catch (trackErr) {
        console.error('Candidate tracking/notification error:', trackErr);
      }

      return NextResponse.json(
        {
          success: true,
          referenceNumber: created.referenceNumber,
          trackingUrl,
          message:
            'Thank you for applying to Maa Mahamaya Industries Limited. Your application has been successfully submitted. Our recruitment team will review your profile.',
          notifiedRolesCount,
        },
        { status: 201 },
      );
    } catch (dbErr) {
      await rm(filePath, { force: true }).catch(() => {});
      throw dbErr;
    }
  } catch (error) {
    console.error('Public careers apply POST error:', error);
    return NextResponse.json({ error: 'Unable to submit application. Please try again.' }, { status: 500 });
  }
}
