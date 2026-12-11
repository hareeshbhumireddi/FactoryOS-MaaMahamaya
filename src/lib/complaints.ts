import crypto from 'crypto';
import path from 'path';
import type { UserSession } from '@/lib/auth';
import { normalizeRole } from '@/lib/permissions';
import {
  STAFF_COMPLAINT_CATEGORIES,
  VILLAGE_COMPLAINT_CATEGORIES,
  RECORDED_THROUGH_OPTIONS,
  COMPLAINT_STATUSES,
  COMPLAINT_PRIORITIES,
  DEFAULT_SLA_HOURS,
} from '@/lib/complaint-constants';

export {
  STAFF_COMPLAINT_CATEGORIES,
  VILLAGE_COMPLAINT_CATEGORIES,
  RECORDED_THROUGH_OPTIONS,
  COMPLAINT_STATUSES,
  COMPLAINT_PRIORITIES,
  DEFAULT_SLA_HOURS,
};

export function computeTargetResolutionDate(priority: string, fromDate: Date = new Date()): Date {
  const hours = DEFAULT_SLA_HOURS[priority.toUpperCase()] ?? 168;
  return new Date(fromDate.getTime() + hours * 60 * 60 * 1000);
}

export function isSensitiveCategory(categoryName: string): boolean {
  return categoryName.toLowerCase().includes('harassment') || categoryName.toLowerCase().includes('misconduct');
}

export function canAccessVillageComplaints(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager', 'Supervisor'].includes(role);
}

export function canViewInternalNotes(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager', 'Supervisor'].includes(role);
}

export function canAssignComplaint(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager'].includes(role);
}

export function canResolveOrCloseComplaint(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager'].includes(role);
}

export function canAccessComplaint(
  session: UserSession,
  complaint: {
    complaintType: string;
    employeeId?: string | null;
    recordedByUserId?: string | null;
    departmentId?: string | null;
    assignedDepartmentId?: string | null;
    assignedOfficerUserId?: string | null;
    isConfidential?: boolean;
    categoryName?: string;
  }
): boolean {
  const role = normalizeRole(session.role);
  if (role === 'Super Admin' || role === 'Company Admin') return true;

  const isOwner =
    (session.employeeId && complaint.employeeId === session.employeeId) ||
    complaint.recordedByUserId === session.userId;

  if (role === 'Employee') {
    if (complaint.complaintType !== 'STAFF') return false;
    return Boolean(isOwner);
  }

  if (role === 'HR Admin') {
    if (complaint.complaintType === 'STAFF') return true;
    return complaint.assignedOfficerUserId === session.userId || Boolean(isOwner);
  }

  if (role === 'Department Manager' || role === 'Supervisor') {
    if (complaint.isConfidential && !isOwner && complaint.assignedOfficerUserId !== session.userId) {
      return false;
    }
    if (complaint.categoryName && isSensitiveCategory(complaint.categoryName) && !isOwner) {
      return false;
    }
    if (isOwner || complaint.assignedOfficerUserId === session.userId) return true;
    if (
      session.departmentId &&
      (complaint.departmentId === session.departmentId ||
        complaint.assignedDepartmentId === session.departmentId)
    ) {
      return true;
    }
    return false;
  }

  return false;
}

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const ALLOWED_ATTACHMENT_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);

export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateAttachmentFile(fileName: string, mimeType: string, buffer: Buffer): string | null {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
    return `Unsupported file extension: ${ext}. Allowed: JPG, JPEG, PNG, WEBP, PDF.`;
  }
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType.toLowerCase())) {
    return `Unsupported MIME type: ${mimeType}.`;
  }
  if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
    return `File size must be between 1 byte and ${MAX_ATTACHMENT_SIZE_BYTES / (1024 * 1024)} MB.`;
  }

  if (ext === '.pdf') {
    if (buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      return 'Invalid PDF file signature.';
    }
  } else if (ext === '.png') {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    if (!buffer.subarray(0, 4).equals(pngSig)) {
      return 'Invalid PNG file signature.';
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return 'Invalid JPEG file signature.';
    }
  } else if (ext === '.webp') {
    if (
      buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      return 'Invalid WEBP file signature.';
    }
  }

  return null;
}

export function generateSafeStoredFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  return `${crypto.randomUUID()}${ext}`;
}
