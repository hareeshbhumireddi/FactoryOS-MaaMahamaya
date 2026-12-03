import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {
  CONFIDENTIAL_DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_MAP,
} from './employee-lifecycle';

export const EMPLOYEE_DOC_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const EMPLOYEE_PHOTO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function defaultLocalVaultBase(): string {
  // Store outside public web root AND outside OneDrive-synced Desktop workspace
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    return path.join(/*turbopackIgnore: true*/ process.env.LOCALAPPDATA, 'FactoryOS-Vault');
  }
  return path.join(/*turbopackIgnore: true*/ os.homedir(), '.local', 'share', 'FactoryOS-Vault');
}

export function employeeDocumentsRoot(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.EMPLOYEE_DOCUMENTS_DIR ||
      path.join(defaultLocalVaultBase(), 'employee-documents'),
  );
}

export function employeePhotosRoot(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.EMPLOYEE_PHOTOS_DIR ||
      path.join(defaultLocalVaultBase(), 'employee-photos'),
  );
}

export function candidateDocumentsRoot(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.CANDIDATE_DOCUMENTS_DIR ||
      path.join(defaultLocalVaultBase(), 'candidate-documents'),
  );
}

export function isVaultPathInsideOneDrive(targetPath: string): boolean {
  return targetPath.toLowerCase().includes('onedrive');
}

const VAULT_ENC_V1_MAGIC = Buffer.from('FOSV1', 'ascii');
const VAULT_ENC_V2_MAGIC = Buffer.from('FOSV2', 'ascii');

export class VaultEncryptionUnavailableError extends Error {
  constructor(message = 'Document vault encryption key is not configured. Upload rejected (fail-closed policy).') {
    super(message);
    this.name = 'VaultEncryptionUnavailableError';
  }
}

export class VaultDecryptionError extends Error {
  constructor(message = 'Encrypted vault payload could not be authenticated or decrypted.') {
    super(message);
    this.name = 'VaultDecryptionError';
  }
}

function parseVaultKeyMaterial(raw: string | undefined): Buffer | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  try {
    const b64 = Buffer.from(trimmed, 'base64');
    if (b64.length === 32) return b64;
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves 32-byte AES-256-GCM active encryption key from runtime environment ONLY.
 * Never hardcodes fallback secrets in source code.
 */
function resolveVaultKey(): Buffer | null {
  return parseVaultKeyMaterial(process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY);
}

export function resolveActiveVaultKeyId(): string {
  const raw = (process.env.EMPLOYEE_VAULT_KEY_ID || 'k1').trim();
  return /^[A-Za-z0-9_-]{1,16}$/.test(raw) ? raw : 'k1';
}

/**
 * Resolves optional legacy/rotated keys from `EMPLOYEE_VAULT_LEGACY_KEYS`.
 * Accepts JSON object (`{"k0":"<key>"}`), JSON array (`["<key>"]`), or comma-separated `id:key` pairs.
 */
function resolveLegacyVaultKeys(): { byId: Map<string, Buffer>; unnamed: Buffer[] } {
  const raw = process.env.EMPLOYEE_VAULT_LEGACY_KEYS?.trim();
  const byId = new Map<string, Buffer>();
  const unnamed: Buffer[] = [];
  if (!raw) return { byId, unnamed };

  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [id, val] of Object.entries(parsed)) {
        if (typeof val === 'string' && /^[A-Za-z0-9_-]{1,16}$/.test(id)) {
          const buf = parseVaultKeyMaterial(val);
          if (buf) byId.set(id, buf);
        }
      }
      return { byId, unnamed };
    } catch {
      return { byId, unnamed };
    }
  }

  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw) as unknown[];
      for (const entry of parsed) {
        if (typeof entry === 'string') {
          const buf = parseVaultKeyMaterial(entry);
          if (buf) unnamed.push(buf);
        }
      }
      return { byId, unnamed };
    } catch {
      return { byId, unnamed };
    }
  }

  for (const part of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const colonIdx = part.indexOf(':');
    if (colonIdx > 0) {
      const id = part.slice(0, colonIdx).trim();
      const val = part.slice(colonIdx + 1).trim();
      const buf = parseVaultKeyMaterial(val);
      if (buf && /^[A-Za-z0-9_-]{1,16}$/.test(id)) {
        byId.set(id, buf);
      }
    } else {
      const buf = parseVaultKeyMaterial(part);
      if (buf) unnamed.push(buf);
    }
  }

  return { byId, unnamed };
}

export function isVaultEncryptionConfigured(): boolean {
  return resolveVaultKey() !== null;
}

export function getVaultDiagnostics() {
  const docsRoot = employeeDocumentsRoot();
  const photosRoot = employeePhotosRoot();
  const encryptionActive = resolveVaultKey() !== null;
  const allowUnencrypted = process.env.ALLOW_UNENCRYPTED_LOCAL_VAULT === 'true';
  const legacy = resolveLegacyVaultKeys();
  return {
    encryptionActive,
    encryptionRequired: !allowUnencrypted,
    activeKeyId: encryptionActive ? resolveActiveVaultKeyId() : null,
    legacyKeyCount: legacy.byId.size + legacy.unnamed.length,
    allowLegacyPlaintextRead: process.env.ALLOW_LEGACY_PLAINTEXT_VAULT_READ === 'true',
    oneDriveSafe: !isVaultPathInsideOneDrive(docsRoot) && !isVaultPathInsideOneDrive(photosRoot),
  };
}

export function encryptVaultBytesIfConfigured(plain: Buffer): { data: Buffer; encrypted: boolean; keyId: string | null } {
  const key = resolveVaultKey();
  if (!key) {
    if (process.env.ALLOW_UNENCRYPTED_LOCAL_VAULT === 'true') {
      return { data: plain, encrypted: false, keyId: null };
    }
    throw new VaultEncryptionUnavailableError();
  }

  const keyId = resolveActiveVaultKeyId();
  const keyIdBuf = Buffer.from(keyId, 'utf8');
  const header = Buffer.concat([VAULT_ENC_V2_MAGIC, Buffer.from([keyIdBuf.length]), keyIdBuf]);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(header);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    data: Buffer.concat([header, iv, tag, encrypted]),
    encrypted: true,
    keyId,
  };
}

function tryGcmDecrypt(key: Buffer, iv: Buffer, tag: Buffer, ciphertext: Buffer, aad?: Buffer): Buffer | null {
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    if (aad) decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    return null;
  }
}

export function decryptVaultBytesIfNeeded(stored: Buffer): Buffer {
  // Format 1: Key-versioned AES-256-GCM ("FOSV2" | keyIdLen | keyId | 12B iv | 16B tag | ciphertext)
  if (stored.length >= VAULT_ENC_V2_MAGIC.length + 1 + 12 + 16 && stored.subarray(0, 5).equals(VAULT_ENC_V2_MAGIC)) {
    const keyIdLen = stored[5];
    const headerLen = 6 + keyIdLen;
    if (keyIdLen < 1 || keyIdLen > 16 || stored.length < headerLen + 12 + 16) {
      throw new VaultDecryptionError('Corrupted FOSV2 vault envelope header.');
    }
    const header = stored.subarray(0, headerLen);
    const keyId = stored.subarray(6, headerLen).toString('utf8');
    const iv = stored.subarray(headerLen, headerLen + 12);
    const tag = stored.subarray(headerLen + 12, headerLen + 28);
    const ciphertext = stored.subarray(headerLen + 28);

    const activeKey = resolveVaultKey();
    const activeId = resolveActiveVaultKeyId();
    const legacy = resolveLegacyVaultKeys();

    const candidateKeys: Buffer[] = [];
    if (activeKey && keyId === activeId) {
      candidateKeys.push(activeKey);
    }
    const mappedLegacy = legacy.byId.get(keyId);
    if (mappedLegacy) {
      candidateKeys.push(mappedLegacy);
    }
    if (candidateKeys.length === 0 && !activeKey && legacy.byId.size === 0) {
      throw new VaultDecryptionError(`Vault decryption key "${keyId}" is not configured.`);
    }

    for (const key of candidateKeys) {
      const plain = tryGcmDecrypt(key, iv, tag, ciphertext, header);
      if (plain) return plain;
    }
    throw new VaultDecryptionError(`Vault authentication failed or key "${keyId}" mismatch.`);
  }

  // Format 2: Legacy AES-256-GCM without key ID ("FOSV1" | 12B iv | 16B tag | ciphertext)
  if (
    stored.length >= VAULT_ENC_V1_MAGIC.length + 12 + 16 &&
    stored.subarray(0, VAULT_ENC_V1_MAGIC.length).equals(VAULT_ENC_V1_MAGIC)
  ) {
    const ivStart = VAULT_ENC_V1_MAGIC.length;
    const tagStart = ivStart + 12;
    const bodyStart = tagStart + 16;
    const iv = stored.subarray(ivStart, tagStart);
    const tag = stored.subarray(tagStart, bodyStart);
    const ciphertext = stored.subarray(bodyStart);

    const activeKey = resolveVaultKey();
    const legacy = resolveLegacyVaultKeys();
    const candidates: Buffer[] = [
      ...(activeKey ? [activeKey] : []),
      ...Array.from(legacy.byId.values()),
      ...legacy.unnamed,
    ];
    if (candidates.length === 0) {
      throw new VaultDecryptionError('Encrypted FOSV1 document requires EMPLOYEE_VAULT_ENCRYPTION_KEY.');
    }
    for (const key of candidates) {
      const plain = tryGcmDecrypt(key, iv, tag, ciphertext);
      if (plain) return plain;
    }
    throw new VaultDecryptionError('Vault authentication failed for legacy FOSV1 payload.');
  }

  // Unencrypted plaintext payload on disk: fail closed unless explicitly opted in for legacy migration
  if (process.env.ALLOW_LEGACY_PLAINTEXT_VAULT_READ === 'true') {
    return stored;
  }

  throw new VaultDecryptionError('Unencrypted vault file rejected by fail-closed security policy.');
}

const ALLOWED_DOCUMENT_TYPES = [
  { ext: '.pdf', mime: 'application/pdf' },
  { ext: '.png', mime: 'image/png' },
  { ext: '.jpg', mime: 'image/jpeg' },
  { ext: '.jpeg', mime: 'image/jpeg' },
];

export function validateEmployeeUploadFile(
  fileName: string,
  mimeType: string,
  bytes: Buffer,
  options?: { imagesOnly?: boolean; maxBytes?: number },
): { valid: boolean; ext?: string; canonicalMime?: string; normalizedName?: string; error?: string } {
  const maxBytes = options?.maxBytes ?? EMPLOYEE_DOC_MAX_BYTES;
  if (!bytes || bytes.length === 0 || bytes.length > maxBytes) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }

  // Reject path traversal attempts in raw filename
  if (fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
    return { valid: false, error: 'Invalid file name: path characters are prohibited.' };
  }

  const baseName = path.basename(fileName);
  const normalizedName = baseName.replace(/[^\w.-]/g, '_').slice(0, 120) || 'document';
  const ext = path.extname(normalizedName).toLowerCase();

  const allowedSet = options?.imagesOnly
    ? ALLOWED_DOCUMENT_TYPES.filter((t) => t.ext !== '.pdf')
    : ALLOWED_DOCUMENT_TYPES;

  const matched = allowedSet.find((t) => t.ext === ext && t.mime === mimeType);
  if (!matched) {
    return {
      valid: false,
      error: options?.imagesOnly
        ? 'Only PNG and JPEG image files are accepted for profile photos.'
        : 'Only PDF, PNG, and JPEG files are accepted.',
    };
  }

  // Magic bytes verification to prevent extension spoofing or disguised executables
  if (ext === '.pdf') {
    if (bytes.length < 5 || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return { valid: false, error: 'File content does not match PDF signature.' };
    }
  } else if (ext === '.png') {
    const isPng =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    if (!isPng) {
      return { valid: false, error: 'File content does not match PNG signature.' };
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    const isJpg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (!isJpg) {
      return { valid: false, error: 'File content does not match JPEG signature.' };
    }
  }

  return {
    valid: true,
    ext: ext === '.jpeg' ? '.jpg' : ext,
    canonicalMime: matched.mime,
    normalizedName,
  };
}

export function isValidStorageKey(storageKey: string): boolean {
  return /^[0-9a-f-]{36}\.(pdf|png|jpg|doc|docx)$/i.test(storageKey);
}

export function resolveSafeStoragePath(rootDir: string, storageKey: string): string | null {
  if (!isValidStorageKey(storageKey)) return null;
  const resolvedRoot = path.resolve(rootDir);
  const target = path.resolve(/*turbopackIgnore: true*/ resolvedRoot, storageKey);
  if (!target.startsWith(resolvedRoot + path.sep)) {
    return null;
  }
  return target;
}

export function isConfidentialCategory(category: string): boolean {
  const cfg = DOCUMENT_CATEGORY_MAP.get(category);
  return cfg ? cfg.isConfidential : CONFIDENTIAL_DOCUMENT_CATEGORIES.has(category);
}

const HR_ADMIN_ROLES = new Set(['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin']);

export function canAccessEmployeeDocument(params: {
  viewerRole: string;
  viewerEmployeeId?: string;
  viewerDepartmentId?: string | null;
  targetEmployeeId: string;
  targetDepartmentId?: string | null;
  isConfidential: boolean;
}): boolean {
  if (HR_ADMIN_ROLES.has(params.viewerRole)) return true;

  const isOwner = Boolean(params.viewerEmployeeId && params.viewerEmployeeId === params.targetEmployeeId);
  if (isOwner) return true;

  // Confidential documents (Aadhaar, PAN, IdentityProof, BankDocument, Offer/Appointment Letter)
  // are strictly restricted to HR/Admin and the owning employee.
  if (params.isConfidential) return false;

  // Non-confidential certificates/policies may be inspected read-only by the employee's own Department Manager.
  if (
    params.viewerRole === 'Department Manager' &&
    params.viewerDepartmentId &&
    params.targetDepartmentId &&
    params.viewerDepartmentId === params.targetDepartmentId
  ) {
    return true;
  }

  return false;
}
