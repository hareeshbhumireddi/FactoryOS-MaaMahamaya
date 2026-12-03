import { db } from './db';
import { UserSession } from './auth';

export const HR_COMPANY_ADMIN_ROLES = new Set([
  'Super Admin',
  'Company Admin',
  'HR Admin',
  'Owner',
  'Admin',
]);

export const CORRECTION_APPROVER_ROLES = new Set([
  'Super Admin',
  'Company Admin',
  'HR Admin',
  'Department Manager',
  'Owner',
  'Admin',
]);

export interface RequesterScope {
  departmentId: string | null;
  siteLocationId: string | null;
}

export function isHrOrAdminRole(role: string): boolean {
  return HR_COMPANY_ADMIN_ROLES.has(role);
}

/**
 * Resolves authoritative department and site assignments from the database for scoped roles.
 * Never trusts query/body parameters to widen caller privileges.
 */
export async function getRequesterEmployeeScope(session: UserSession): Promise<RequesterScope | null> {
  if (!session.employeeId) return null;
  const emp = await db.employee.findFirst({
    where: {
      id: session.employeeId,
      companyId: session.companyId,
      deletedAt: null,
    },
    select: {
      departmentId: true,
      siteLocationId: true,
    },
  });
  return emp ?? null;
}

/**
 * Checks whether an authenticated user can inspect a target employee record/profile/photo/leave.
 */
export function canAccessScopedEmployeeRecord(params: {
  session: UserSession;
  requesterScope: RequesterScope | null;
  targetEmployeeId: string;
  targetDepartmentId: string | null | undefined;
  targetSiteLocationId: string | null | undefined;
}): { allowed: boolean; reason?: string } {
  const { session, requesterScope, targetEmployeeId, targetDepartmentId, targetSiteLocationId } = params;

  if (isHrOrAdminRole(session.role)) {
    return { allowed: true };
  }

  if (session.employeeId && session.employeeId === targetEmployeeId) {
    return { allowed: true };
  }

  if (session.role === 'Department Manager') {
    if (!requesterScope?.departmentId || requesterScope.departmentId !== targetDepartmentId) {
      return { allowed: false, reason: 'Forbidden: You can only access employees in your department.' };
    }
    return { allowed: true };
  }

  if (session.role === 'Supervisor') {
    if (!requesterScope?.departmentId || requesterScope.departmentId !== targetDepartmentId) {
      return { allowed: false, reason: 'Forbidden: You can only access employees in your department.' };
    }
    if (!requesterScope.siteLocationId || targetSiteLocationId !== requesterScope.siteLocationId) {
      return { allowed: false, reason: 'Forbidden: Supervisors can only access employees at their assigned site.' };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'Forbidden: You are not authorized to access this employee record.' };
}

const SENSITIVE_JSON_KEY_REGEX =
  /^(?:email|workemail|personalemail|phone|mobile|aadhaar|pan|bank|bankaccount|account|accountnumber|ifsc|token|qrtoken|verificationtoken|jwt|apikey|secret|password|encryptionkey|path|filepath|ip|ipaddress|useremail)$/i;
const MINIMIZED_SCOPED_KEY_REGEX = /^(?:reason|notes|remarks|description|details)$/i;

function safeUrlDecodeOnce(input: string): string {
  if (!/%[0-9a-fA-F]{2}/.test(input)) return input;
  try {
    return decodeURIComponent(input);
  } catch {
    return input.replace(/%40/gi, '@').replace(/%2F/gi, '/').replace(/%5C/gi, '\\').replace(/%3A/gi, ':');
  }
}

function sanitizeTextSegment(raw: string, isAdminOrHr: boolean): string {
  // 1. Unicode NFKC normalization & zero-width/invisible character removal
  let sanitized = raw.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');

  // 2. Decode URL-encoded obfuscation before pattern inspection
  sanitized = safeUrlDecodeOnce(sanitized);

  // 3. Protect standard hyphenated UUIDs from partial numeric redaction
  const uuids: string[] = [];
  sanitized = sanitized.replace(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
    (m) => {
      const idx = uuids.push(m) - 1;
      return `__UUID_PLACEHOLDER_${idx}__`;
    },
  );

  // 4. Local / UNC / Unix / relative filesystem paths
  sanitized = sanitized.replace(/[A-Za-z]:[\\/][^\s"',;}\]]+/g, '[REDACTED_PATH]');
  sanitized = sanitized.replace(/\\\\[^\s"',;}\]]+/g, '[REDACTED_PATH]');
  sanitized = sanitized.replace(/\/(?:Users|home|var|etc|tmp|srv|opt|app|root)\/[^\s"',;}\]]+/g, '[REDACTED_PATH]');
  sanitized = sanitized.replace(/(?:\.{1,2}[\\/])+(?:prisma|private|backups|secrets|config)[\\/][^\s"',;}\]]+/gi, '[REDACTED_PATH]');

  // 5. JWTs, Bearer headers, and keyed secrets (including short keys)
  sanitized = sanitized.replace(/\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\b/g, '[REDACTED_TOKEN]');
  sanitized = sanitized.replace(/\bBearer\s+[A-Za-z0-9._-]{4,}/gi, 'Bearer [REDACTED_TOKEN]');
  sanitized = sanitized.replace(
    /("?(?:qrToken|verificationToken|encryptionKey|jwt|apiKey|secret|password|token|key)"?\s*[:=]\s*"?)([A-Za-z0-9._+/=-]{4,})("?)/gi,
    '$1[REDACTED_TOKEN]$3',
  );
  sanitized = sanitized.replace(/\b(?:fos|tok|sk|pk|key)[-_][A-Za-z0-9_-]{4,}\b/gi, '[REDACTED_TOKEN]');

  // 6. Email addresses
  sanitized = sanitized.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]');

  // 7. IPv4 & IPv6 (including trailing-zero compressed forms like fe80:: / 2001:db8::)
  sanitized = sanitized.replace(
    /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g,
    '[REDACTED_IP]',
  );
  sanitized = sanitized.replace(
    /(?<![A-Za-z0-9_])(?:(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,5})?::(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,5})?)(?![A-Za-z0-9_])/g,
    '[REDACTED_IP]',
  );

  // 8. Case-insensitive PAN, grouped Aadhaar, phones, and 9-18 digit numbers
  sanitized = sanitized.replace(/\b[A-Za-z]{5}[0-9]{4}[A-Za-z]\b/g, '[REDACTED_PAN]');
  sanitized = sanitized.replace(/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, '[REDACTED_AADHAAR]');
  sanitized = sanitized.replace(/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, '[REDACTED_PHONE]');
  sanitized = sanitized.replace(/\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,5}[\s-]?\d{4,6}/g, '[REDACTED_PHONE]');
  sanitized = sanitized.replace(/\b\d{9,18}\b/g, '[REDACTED_NUMBER]');

  // 9. High-entropy tokens >= 24 chars
  sanitized = sanitized.replace(
    /\b(?!\d{4}-\d{2}-\d{2})(?=[A-Za-z0-9_-]*[A-Z])(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[0-9])[A-Za-z0-9_-]{24,}\b/g,
    '[REDACTED_TOKEN]',
  );
  sanitized = sanitized.replace(/\b[a-f0-9]{32,}\b/gi, '[REDACTED_TOKEN]');

  // 10. Free-text reason/notes minimization for scoped non-HR/Admin callers
  if (!isAdminOrHr) {
    sanitized = sanitized.replace(/(\b(?:Reason|Notes|Remarks)\s*:\s*)([^|;,\n]+)/gi, '$1[MINIMIZED_FOR_PRIVACY]');
  }

  // 11. Restore preserved UUIDs
  sanitized = sanitized.replace(/__UUID_PLACEHOLDER_(\d+)__/g, (_, i) => uuids[Number(i)] || '');

  return sanitized;
}

function sanitizeJsonNode(node: unknown, isAdminOrHr: boolean): unknown {
  if (typeof node === 'string') {
    return sanitizeTextSegment(node, isAdminOrHr);
  }
  if (Array.isArray(node)) {
    return node.map((item) => sanitizeJsonNode(item, isAdminOrHr));
  }
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (SENSITIVE_JSON_KEY_REGEX.test(k)) {
        out[k] = '[REDACTED]';
      } else if (!isAdminOrHr && MINIMIZED_SCOPED_KEY_REGEX.test(k)) {
        out[k] = '[MINIMIZED_FOR_PRIVACY]';
      } else {
        out[k] = sanitizeJsonNode(v, isAdminOrHr);
      }
    }
    return out;
  }
  return node;
}

/**
 * Redacts PII, credentials/tokens, network addresses, and local filesystem paths from
 * serialized audit log text before exposing records over HTTP endpoints.
 * Fails closed if unexpected parsing/normalization errors occur.
 */
export function sanitizeAuditDetails(
  details: string | null | undefined,
  options?: { isAdminOrHr?: boolean },
): string | null {
  if (!details) return details ?? null;
  const isAdminOrHr = options?.isAdminOrHr !== false;
  try {
    const trimmed = details.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        const parsed = JSON.parse(trimmed);
        return JSON.stringify(sanitizeJsonNode(parsed, isAdminOrHr));
      } catch {
        // Fall through to text sanitizer if malformed JSON
      }
    }
    return sanitizeTextSegment(details, isAdminOrHr);
  } catch {
    return '[REDACTED_AUDIT_DETAILS]';
  }
}
