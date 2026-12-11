import crypto from 'crypto';
import type { UserSession } from '@/lib/auth';
import { normalizeRole } from '@/lib/permissions';

const RAW_KEY = process.env.BANK_ENCRYPTION_KEY || process.env.JWT_SECRET || 'factoryos-local-bank-encryption-key-32';
const KEY = crypto.createHash('sha256').update(RAW_KEY).digest();

export function encryptBankAccount(accountNumber: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const encrypted = Buffer.concat([cipher.update(accountNumber, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function maskBankAccount(accountNumber: string): string {
  const clean = accountNumber.replace(/\s+/g, '');
  const last4 = clean.slice(-4).padStart(4, 'X');
  return `XXXX XXXX ${last4}`;
}

export function validateBankAccountNumber(accountNumber: string): boolean {
  return /^\d{9,18}$/.test(accountNumber.replace(/\s+/g, ''));
}

export function validateIFSC(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());
}

export function canSubmitBankDetails(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin'].includes(role);
}

export function canApproveBankDetails(session: UserSession, submittedByUserId?: string): boolean {
  const role = normalizeRole(session.role);
  if (!['Super Admin', 'Company Admin'].includes(role)) return false;
  if (submittedByUserId && submittedByUserId === session.userId && role !== 'Super Admin') {
    return false;
  }
  return true;
}

export function canManageMonthlyShifts(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin'].includes(role);
}

export function canApproveMonthlyShifts(session: UserSession, createdByUserId?: string): boolean {
  const role = normalizeRole(session.role);
  if (!['Super Admin', 'Company Admin'].includes(role)) return false;
  if (createdByUserId && createdByUserId === session.userId && role !== 'Super Admin') {
    return false;
  }
  return true;
}

export function canManageLeavePolicies(session: UserSession): boolean {
  const role = normalizeRole(session.role);
  return ['Super Admin', 'Company Admin', 'HR Admin'].includes(role);
}

export function canApproveLeavePolicies(session: UserSession, createdByUserId?: string): boolean {
  const role = normalizeRole(session.role);
  if (!['Super Admin', 'Company Admin'].includes(role)) return false;
  if (createdByUserId && createdByUserId === session.userId && role !== 'Super Admin') {
    return false;
  }
  return true;
}
