export interface GeofenceSiteConfig {
  id: string;
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  maxGpsAccuracyMeters: number;
  outsideGeofencePolicy: string; // 'FLAG_FOR_REVIEW' | 'STRICT_REJECT'
  status: string;
}

export interface ShiftScheduleConfig {
  id: string;
  name: string;
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  isOvernight: boolean;
}

export interface CheckInVerificationInput {
  employeeStatus: string;
  site: GeofenceSiteConfig | null;
  shift: ShiftScheduleConfig | null;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  gpsUnavailable?: boolean;
  clientTimestamp?: string | Date | null;
  serverNow?: Date;
}

export interface CheckInVerificationResult {
  allowed: boolean;
  httpStatus: number;
  attendanceStatus: 'Present' | 'Late' | 'Flagged';
  verificationStatus: 'Verified' | 'Flagged' | 'Pending Review' | 'Rejected';
  verificationReason: string;
  distanceMeters: number | null;
  anomalousFlag: boolean;
  lateMinutes: number;
  alertTitle?: string;
  alertDescription?: string;
  alertSeverity?: 'MEDIUM' | 'HIGH';
}

const EARTH_RADIUS_METERS = 6_371_000;

export function validateCoordinates(lat: unknown, lng: unknown): { valid: boolean; error?: string } {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, error: 'GPS coordinates must be valid numbers.' };
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { valid: false, error: 'GPS coordinates are out of valid latitude/longitude bounds.' };
  }
  if (lat === 0 && lng === 0) {
    return { valid: false, error: 'Null-island (0, 0) coordinates are not accepted as a valid plant location.' };
  }
  return { valid: true };
}

/**
 * Computes geodesic distance between two WGS-84 coordinates in meters using the Haversine formula.
 */
export function calculateDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 100) / 100;
}

function getMinutesInIST(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function evaluateShiftWindow(
  shift: ShiftScheduleConfig | null,
  serverNow: Date,
): { withinWindow: boolean; lateMinutes: number; reason?: string } {
  if (!shift) {
    return { withinWindow: false, lateMinutes: 0, reason: 'Employee has no assigned shift schedule' };
  }

  const currentMins = getMinutesInIST(serverNow);
  const startMins = parseTimeToMinutes(shift.startTime);
  const endMins = parseTimeToMinutes(shift.endTime);

  // Allow check-in up to 120 minutes before shift start
  const earlyWindowMins = 120;
  const graceMinutes = 15;

  if (!shift.isOvernight && endMins > startMins) {
    const earliest = startMins - earlyWindowMins;
    if (currentMins < earliest || currentMins > endMins) {
      return {
        withinWindow: false,
        lateMinutes: 0,
        reason: `Check-in attempted outside assigned shift (${shift.name}: ${shift.startTime} - ${shift.endTime})`,
      };
    }
    const diffAfterStart = currentMins - startMins;
    const lateMinutes = diffAfterStart > graceMinutes ? diffAfterStart : 0;
    return { withinWindow: true, lateMinutes };
  }

  // Overnight shift (e.g., 22:00 - 06:00)
  const inNightWindow = currentMins >= startMins - earlyWindowMins || currentMins <= endMins;
  if (!inNightWindow) {
    return {
      withinWindow: false,
      lateMinutes: 0,
      reason: `Check-in attempted outside assigned overnight shift (${shift.name}: ${shift.startTime} - ${shift.endTime})`,
    };
  }
  const diffAfterStart =
    currentMins >= startMins ? currentMins - startMins : currentMins + 1440 - startMins;
  const lateMinutes = diffAfterStart > graceMinutes && diffAfterStart < 600 ? diffAfterStart : 0;
  return { withinWindow: true, lateMinutes };
}

/**
 * Evaluates check-in security signals.
 * Note: Browser GPS is treated as a signal (can be spoofed/inaccurate), never absolute proof of physical presence.
 */
export function evaluateCheckInSecurity(input: CheckInVerificationInput): CheckInVerificationResult {
  const serverNow = input.serverNow || new Date();

  if (input.employeeStatus !== 'Active') {
    return {
      allowed: false,
      httpStatus: 403,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Rejected',
      verificationReason: `Employee status is "${input.employeeStatus}". Only Active employees may check in.`,
      distanceMeters: null,
      anomalousFlag: true,
      lateMinutes: 0,
    };
  }

  if (!input.site || input.site.status !== 'Active') {
    return {
      allowed: false,
      httpStatus: 400,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Rejected',
      verificationReason: input.site
        ? `Assigned site "${input.site.name}" is inactive.`
        : 'Employee has no assigned site location. Contact HR/Admin to assign a site.',
      distanceMeters: null,
      anomalousFlag: true,
      lateMinutes: 0,
    };
  }

  // Check client timestamp tampering (> 5 minutes skew from server UTC clock)
  let anomalousFlag = false;
  let timestampAnomalyReason: string | null = null;
  if (input.clientTimestamp) {
    const parsedClient = input.clientTimestamp instanceof Date ? input.clientTimestamp : new Date(input.clientTimestamp);
    if (Number.isNaN(parsedClient.getTime())) {
      anomalousFlag = true;
      timestampAnomalyReason = 'Invalid client timestamp format detected; server time enforced.';
    } else if (Math.abs(serverNow.getTime() - parsedClient.getTime()) > 5 * 60 * 1000) {
      anomalousFlag = true;
      timestampAnomalyReason = 'Anomalous client clock skew (>5 mins vs server time) detected; server time enforced.';
    }
  }

  // Validate coordinates if provided
  const hasCoords = input.latitude !== undefined && input.latitude !== null && input.longitude !== undefined && input.longitude !== null;
  if (hasCoords) {
    const coordCheck = validateCoordinates(input.latitude, input.longitude);
    if (!coordCheck.valid) {
      return {
        allowed: false,
        httpStatus: 400,
        attendanceStatus: 'Flagged',
        verificationStatus: 'Rejected',
        verificationReason: coordCheck.error || 'Invalid GPS coordinates.',
        distanceMeters: null,
        anomalousFlag: true,
        lateMinutes: 0,
      };
    }
  }

  const strictReject = input.site.outsideGeofencePolicy === 'STRICT_REJECT';

  // Case A: GPS Missing or Unavailable
  if (!hasCoords || input.gpsUnavailable) {
    if (strictReject) {
      return {
        allowed: false,
        httpStatus: 403,
        attendanceStatus: 'Flagged',
        verificationStatus: 'Rejected',
        verificationReason: 'GPS location signal is required by site policy for check-in.',
        distanceMeters: null,
        anomalousFlag: true,
        lateMinutes: 0,
        alertTitle: 'Check-In Rejected: GPS Unavailable',
        alertDescription: `Check-in rejected at ${input.site.name} because GPS location was unavailable.`,
        alertSeverity: 'MEDIUM',
      };
    }
    return {
      allowed: true,
      httpStatus: 200,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Pending Review',
      verificationReason: timestampAnomalyReason || 'GPS Unavailable — Location signal missing; pending supervisor/HR review.',
      distanceMeters: null,
      anomalousFlag: true,
      lateMinutes: 0,
      alertTitle: 'Check-In Flagged: GPS Unavailable',
      alertDescription: `Employee checked in at ${input.site.name} without GPS coordinates. Review required.`,
      alertSeverity: 'MEDIUM',
    };
  }

  // Case B: GPS Accuracy Validation
  const accuracy = typeof input.accuracyMeters === 'number' && Number.isFinite(input.accuracyMeters) ? input.accuracyMeters : null;
  if (accuracy === null || accuracy <= 0) {
    return {
      allowed: false,
      httpStatus: 400,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Rejected',
      verificationReason: 'GPS accuracy reading is invalid or missing.',
      distanceMeters: null,
      anomalousFlag: true,
      lateMinutes: 0,
    };
  }

  const distanceMeters = calculateDistanceMeters(
    input.latitude as number,
    input.longitude as number,
    input.site.latitude,
    input.site.longitude,
  );

  // Case C: Outside Geofence Check (Sunil scenario)
  if (distanceMeters > input.site.geofenceRadiusMeters) {
    const roundedDist = Math.round(distanceMeters);
    const reason = `Outside Geofence (${roundedDist}m from ${input.site.name}; allowed radius: ${input.site.geofenceRadiusMeters}m)`;
    if (strictReject) {
      return {
        allowed: false,
        httpStatus: 403,
        attendanceStatus: 'Flagged',
        verificationStatus: 'Rejected',
        verificationReason: reason,
        distanceMeters,
        anomalousFlag: true,
        lateMinutes: 0,
        alertTitle: 'Check-In Rejected: Outside Site Geofence',
        alertDescription: `${reason}.`,
        alertSeverity: 'HIGH',
      };
    }
    return {
      allowed: true,
      httpStatus: 200,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Flagged',
      verificationReason: reason,
      distanceMeters,
      anomalousFlag: true,
      lateMinutes: 0,
      alertTitle: 'Check-In Flagged: Outside Site Geofence',
      alertDescription: `${reason}. Attendance NOT marked Present pending supervisor/HR review.`,
      alertSeverity: 'HIGH',
    };
  }

  // Case D: Poor GPS Accuracy Check
  if (accuracy > input.site.maxGpsAccuracyMeters) {
    const reason = `GPS Accuracy Insufficient (${Math.round(accuracy)}m accuracy > ${input.site.maxGpsAccuracyMeters}m threshold)`;
    if (strictReject) {
      return {
        allowed: false,
        httpStatus: 403,
        attendanceStatus: 'Flagged',
        verificationStatus: 'Rejected',
        verificationReason: reason,
        distanceMeters,
        anomalousFlag: true,
        lateMinutes: 0,
      };
    }
    return {
      allowed: true,
      httpStatus: 200,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Pending Review',
      verificationReason: reason,
      distanceMeters,
      anomalousFlag: true,
      lateMinutes: 0,
      alertTitle: 'Check-In Flagged: Low GPS Accuracy',
      alertDescription: `${reason} at ${input.site.name}.`,
      alertSeverity: 'MEDIUM',
    };
  }

  // Case E: Shift Window Validation
  const shiftCheck = evaluateShiftWindow(input.shift, serverNow);
  if (!shiftCheck.withinWindow) {
    return {
      allowed: true,
      httpStatus: 200,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Pending Review',
      verificationReason: `${shiftCheck.reason}. Location signal: ${Math.round(distanceMeters)}m from ${input.site.name}.`,
      distanceMeters,
      anomalousFlag: true,
      lateMinutes: 0,
      alertTitle: 'Check-In Flagged: Outside Shift Window',
      alertDescription: shiftCheck.reason,
      alertSeverity: 'MEDIUM',
    };
  }

  // Case F: Anomalous timestamp despite valid geofence
  if (anomalousFlag && timestampAnomalyReason) {
    return {
      allowed: true,
      httpStatus: 200,
      attendanceStatus: 'Flagged',
      verificationStatus: 'Flagged',
      verificationReason: timestampAnomalyReason,
      distanceMeters,
      anomalousFlag: true,
      lateMinutes: shiftCheck.lateMinutes,
      alertTitle: 'Check-In Flagged: Timestamp Anomaly',
      alertDescription: timestampAnomalyReason,
      alertSeverity: 'HIGH',
    };
  }

  // Valid Verified Check-In
  const attendanceStatus: 'Present' | 'Late' = shiftCheck.lateMinutes > 0 ? 'Late' : 'Present';
  const lateNote = shiftCheck.lateMinutes > 0 ? ` (${shiftCheck.lateMinutes} min late)` : '';
  return {
    allowed: true,
    httpStatus: 200,
    attendanceStatus,
    verificationStatus: 'Verified',
    verificationReason: `Location Verified (${Math.round(distanceMeters)}m from ${input.site.name}, ±${Math.round(accuracy)}m accuracy)${lateNote}`,
    distanceMeters,
    anomalousFlag: false,
    lateMinutes: shiftCheck.lateMinutes,
  };
}

export interface CheckOutVerificationInput {
  site: GeofenceSiteConfig | null;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  gpsUnavailable?: boolean;
  clientTimestamp?: string | Date | null;
  serverNow?: Date;
}

export interface CheckOutVerificationResult {
  allowed: boolean;
  httpStatus: number;
  verificationStatus: 'Verified' | 'Flagged' | 'Pending Review' | 'Rejected';
  verificationReason: string;
  distanceMeters: number | null;
  anomalousFlag: boolean;
  alertTitle?: string;
  alertDescription?: string;
  alertSeverity?: 'MEDIUM' | 'HIGH';
}

/**
 * Evaluates check-out geographic & timestamp telemetry against site policy (SEC-06).
 * Preserves existing check-in history rather than deleting attendance records,
 * but never silently retains "Verified" when check-out fails location verification.
 */
export function evaluateCheckOutSecurity(input: CheckOutVerificationInput): CheckOutVerificationResult {
  const serverNow = input.serverNow || new Date();
  if (!input.site || input.site.status !== 'Active') {
    return {
      allowed: false,
      httpStatus: 400,
      verificationStatus: 'Rejected',
      verificationReason: input.site
        ? `Assigned site "${input.site.name}" is inactive for check-out.`
        : 'Employee has no assigned active work site.',
      distanceMeters: null,
      anomalousFlag: true,
    };
  }

  let anomalousFlag = false;
  let timestampAnomalyReason: string | null = null;
  if (input.clientTimestamp) {
    const parsedClient = input.clientTimestamp instanceof Date ? input.clientTimestamp : new Date(input.clientTimestamp);
    if (Number.isNaN(parsedClient.getTime())) {
      anomalousFlag = true;
      timestampAnomalyReason = 'Invalid client check-out timestamp format detected; server time enforced.';
    } else if (Math.abs(serverNow.getTime() - parsedClient.getTime()) > 5 * 60 * 1000) {
      anomalousFlag = true;
      timestampAnomalyReason = 'Anomalous client clock skew (>5 mins vs server time) detected on check-out; server time enforced.';
    }
  }

  const hasCoords = input.latitude !== undefined && input.latitude !== null && input.longitude !== undefined && input.longitude !== null;
  if (hasCoords) {
    const coordCheck = validateCoordinates(input.latitude, input.longitude);
    if (!coordCheck.valid) {
      return {
        allowed: false,
        httpStatus: 400,
        verificationStatus: 'Rejected',
        verificationReason: coordCheck.error || 'Invalid check-out GPS coordinates.',
        distanceMeters: null,
        anomalousFlag: true,
      };
    }
  }

  const strictReject = input.site.outsideGeofencePolicy === 'STRICT_REJECT';

  if (!hasCoords || input.gpsUnavailable) {
    if (strictReject) {
      return {
        allowed: false,
        httpStatus: 403,
        verificationStatus: 'Rejected',
        verificationReason: 'GPS location signal is required by site policy for check-out.',
        distanceMeters: null,
        anomalousFlag: true,
        alertTitle: 'Check-Out Rejected: GPS Unavailable',
        alertDescription: `Check-out rejected at ${input.site.name} because GPS location was unavailable.`,
        alertSeverity: 'MEDIUM',
      };
    }
    return {
      allowed: true,
      httpStatus: 200,
      verificationStatus: 'Pending Review',
      verificationReason: timestampAnomalyReason || 'Check-Out GPS Unavailable — Pending supervisor/HR review.',
      distanceMeters: null,
      anomalousFlag: true,
      alertTitle: 'Check-Out Flagged: GPS Unavailable',
      alertDescription: `Employee checked out without GPS signal at ${input.site.name}. Review required.`,
      alertSeverity: 'MEDIUM',
    };
  }

  const accuracy = typeof input.accuracyMeters === 'number' && Number.isFinite(input.accuracyMeters) ? input.accuracyMeters : null;
  if (accuracy === null || accuracy <= 0) {
    return {
      allowed: false,
      httpStatus: 400,
      verificationStatus: 'Rejected',
      verificationReason: 'Check-out GPS accuracy reading is invalid or missing.',
      distanceMeters: null,
      anomalousFlag: true,
    };
  }

  const distanceMeters = calculateDistanceMeters(
    input.latitude as number,
    input.longitude as number,
    input.site.latitude,
    input.site.longitude,
  );

  if (distanceMeters > input.site.geofenceRadiusMeters) {
    const roundedDist = Math.round(distanceMeters);
    const reason = `Check-Out Outside Geofence (${roundedDist}m from ${input.site.name}; allowed radius: ${input.site.geofenceRadiusMeters}m)`;
    if (strictReject) {
      return {
        allowed: false,
        httpStatus: 403,
        verificationStatus: 'Rejected',
        verificationReason: reason,
        distanceMeters,
        anomalousFlag: true,
        alertTitle: 'Check-Out Rejected: Outside Site Geofence',
        alertDescription: `${reason}.`,
        alertSeverity: 'HIGH',
      };
    }
    return {
      allowed: true,
      httpStatus: 200,
      verificationStatus: 'Flagged',
      verificationReason: reason,
      distanceMeters,
      anomalousFlag: true,
      alertTitle: 'Check-Out Flagged: Outside Site Geofence',
      alertDescription: `${reason}. Requires review.`,
      alertSeverity: 'HIGH',
    };
  }

  if (accuracy > input.site.maxGpsAccuracyMeters) {
    const reason = `Check-Out GPS Accuracy Insufficient (${Math.round(accuracy)}m accuracy > ${input.site.maxGpsAccuracyMeters}m threshold)`;
    if (strictReject) {
      return {
        allowed: false,
        httpStatus: 403,
        verificationStatus: 'Rejected',
        verificationReason: reason,
        distanceMeters,
        anomalousFlag: true,
      };
    }
    return {
      allowed: true,
      httpStatus: 200,
      verificationStatus: 'Pending Review',
      verificationReason: reason,
      distanceMeters,
      anomalousFlag: true,
      alertTitle: 'Check-Out Flagged: Low GPS Accuracy',
      alertDescription: `${reason} at ${input.site.name}.`,
      alertSeverity: 'MEDIUM',
    };
  }

  if (anomalousFlag && timestampAnomalyReason) {
    return {
      allowed: true,
      httpStatus: 200,
      verificationStatus: 'Flagged',
      verificationReason: timestampAnomalyReason,
      distanceMeters,
      anomalousFlag: true,
      alertTitle: 'Check-Out Flagged: Timestamp Anomaly',
      alertDescription: timestampAnomalyReason,
      alertSeverity: 'HIGH',
    };
  }

  return {
    allowed: true,
    httpStatus: 200,
    verificationStatus: 'Verified',
    verificationReason: `Check-Out Verified (${Math.round(distanceMeters)}m from ${input.site.name}, ±${Math.round(accuracy)}m accuracy)`,
    distanceMeters,
    anomalousFlag: false,
  };
}
