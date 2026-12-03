export interface ServiceDuration {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  isFuture: boolean;
  isValid: boolean;
  label: string;
  shortLabel: string;
}

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Extract calendar YYYY-MM-DD in factory timezone (Asia/Kolkata) or preserve explicit YYYY-MM-DD strings.
 */
export function toCalendarDateParts(input: Date | string | null | undefined): { year: number; month: number; day: number } | null {
  if (!input) return null;

  if (typeof input === 'string') {
    const plainDateMatch = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (plainDateMatch) {
      const year = Number(plainDateMatch[1]);
      const month = Number(plainDateMatch[2]);
      const day = Number(plainDateMatch[3]);
      const check = new Date(Date.UTC(year, month - 1, day));
      if (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() + 1 === month &&
        check.getUTCDate() === day
      ) {
        return { year, month, day };
      }
      return null;
    }
  }

  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;

  const formatted = IST_DATE_FORMATTER.format(d);
  const [y, m, day] = formatted.split('-').map(Number);
  if (!y || !m || !day) return null;
  return { year: y, month: m, day };
}

/**
 * Dynamically calculates employee service duration from joiningDate to referenceDate (defaults to now).
 * Never manually edited or cached in the database.
 */
export function calculateServiceDuration(
  joiningDateInput: Date | string | null | undefined,
  referenceDateInput: Date | string = new Date(),
): ServiceDuration {
  const start = toCalendarDateParts(joiningDateInput);
  const end = toCalendarDateParts(referenceDateInput);

  if (!start || !end) {
    return {
      years: 0,
      months: 0,
      days: 0,
      totalDays: 0,
      isFuture: false,
      isValid: false,
      label: 'Joining date unavailable',
      shortLabel: 'N/A',
    };
  }

  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day);
  const diffDays = Math.round((endUtc - startUtc) / 86_400_000);

  if (diffDays < 0) {
    const daysUntil = Math.abs(diffDays);
    return {
      years: 0,
      months: 0,
      days: 0,
      totalDays: 0,
      isFuture: true,
      isValid: true,
      label: `Upcoming (starts in ${daysUntil} ${daysUntil === 1 ? 'day' : 'days'})`,
      shortLabel: 'Upcoming',
    };
  }

  let y2 = end.year;
  let m2 = end.month;
  const d2 = end.day;

  let days = d2 - start.day;
  if (days < 0) {
    // Days in previous month relative to end date
    const daysInPrevMonth = new Date(Date.UTC(y2, m2 - 1, 0)).getUTCDate();
    days += daysInPrevMonth;
    m2 -= 1;
  }

  let months = m2 - start.month;
  if (months < 0) {
    months += 12;
    y2 -= 1;
  }

  const years = y2 - start.year;

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'Year' : 'Years'}`);
  if (months > 0 || years > 0) parts.push(`${months} ${months === 1 ? 'Month' : 'Months'}`);
  parts.push(`${days} ${days === 1 ? 'Day' : 'Days'}`);

  let shortLabel = `${days}d`;
  if (years > 0) {
    shortLabel = `${years}y ${months}m`;
  } else if (months > 0) {
    shortLabel = `${months}m ${days}d`;
  }

  return {
    years,
    months,
    days,
    totalDays: diffDays,
    isFuture: false,
    isValid: true,
    label: parts.join(', '),
    shortLabel,
  };
}

export function formatJoiningDate(dateInput: Date | string | null | undefined): string {
  const parts = toCalendarDateParts(dateInput);
  if (!parts) return 'Not recorded';
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export interface DocumentCategoryConfig {
  key: string;
  label: string;
  isConfidential: boolean;
  recommendedForOnboarding: boolean;
  description: string;
}

export const EMPLOYEE_DOCUMENT_CATEGORIES: DocumentCategoryConfig[] = [
  { key: 'Resume', label: 'Resume / CV', isConfidential: false, recommendedForOnboarding: false, description: 'Candidate curriculum vitae or skill summary' },
  { key: 'IdentityProof', label: 'Identity Proof', isConfidential: true, recommendedForOnboarding: true, description: 'Government-issued photo ID (Passport / Voter ID / DL)' },
  { key: 'Aadhaar', label: 'Aadhaar Document', isConfidential: true, recommendedForOnboarding: true, description: 'Restricted Aadhaar verification copy' },
  { key: 'PAN', label: 'PAN Document', isConfidential: true, recommendedForOnboarding: true, description: 'Permanent Account Number card for TDS compliance' },
  { key: 'EducationalCertificate', label: 'Educational Certificates', isConfidential: false, recommendedForOnboarding: false, description: 'Degrees, diplomas, or technical ITI certifications' },
  { key: 'PreviousEmployment', label: 'Previous Employment Documents', isConfidential: false, recommendedForOnboarding: false, description: 'Relieving letter or prior payslips' },
  { key: 'ExperienceCertificate', label: 'Experience Certificates', isConfidential: false, recommendedForOnboarding: false, description: 'Verified work experience certificates' },
  { key: 'BankDocument', label: 'Bank Documents', isConfidential: true, recommendedForOnboarding: true, description: 'Cancelled cheque or bank passbook copy for payroll' },
  { key: 'OfferLetter', label: 'Offer Letter', isConfidential: true, recommendedForOnboarding: false, description: 'Signed employment offer letter' },
  { key: 'AppointmentLetter', label: 'Appointment Letter', isConfidential: true, recommendedForOnboarding: false, description: 'Formal appointment & terms document' },
  { key: 'SignedPolicy', label: 'Signed Company Policies', isConfidential: false, recommendedForOnboarding: true, description: 'Safety, NDA, and factory floor conduct acknowledgment' },
  { key: 'Other', label: 'Other Documents', isConfidential: false, recommendedForOnboarding: false, description: 'Miscellaneous employee records' },
];

export const DOCUMENT_CATEGORY_MAP = new Map(
  EMPLOYEE_DOCUMENT_CATEGORIES.map((c) => [c.key, c]),
);

export const CONFIDENTIAL_DOCUMENT_CATEGORIES = new Set(
  EMPLOYEE_DOCUMENT_CATEGORIES.filter((c) => c.isConfidential).map((c) => c.key),
);
