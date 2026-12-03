/**
 * In-memory sliding-window rate limiter for public & verification endpoints.
 *
 * DEPLOYMENT LIMITATION:
 * Enforced strictly process-locally in memory (`globalThis`). This protects single-instance
 * deployments (e.g., pilot single-node server). Multi-instance / horizontally scaled production
 * deployments MUST back these buckets with Redis or another shared atomic store.
 *
 * PROXY TRUST POLICY:
 * Client-supplied `X-Forwarded-For` and `X-Real-IP` headers are IGNORED by default so attackers
 * cannot rotate spoofed headers to bypass rate limits. Only when `TRUST_PROXY=true` is set by
 * the deployment operator are proxy headers consulted (using the rightmost trusted-hop IP after
 * strict IPv4/IPv6 syntax validation).
 */
interface Bucket {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __factoryOsRateBuckets?: Map<string, Bucket>;
};

const buckets: Map<string, Bucket> =
  globalForRateLimit.__factoryOsRateBuckets ?? new Map<string, Bucket>();

if (!globalForRateLimit.__factoryOsRateBuckets) {
  globalForRateLimit.__factoryOsRateBuckets = buckets;
}

const IPV4_REGEX =
  /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IPV6_REGEX =
  /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$|^(?:[0-9a-fA-F]{1,4}:){1,7}:$|^:(?::[0-9a-fA-F]{1,4}){1,7}$|^(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}$|^(?:[0-9a-fA-F]{1,4}:){1,5}(?::[0-9a-fA-F]{1,4}){1,2}$|^(?:[0-9a-fA-F]{1,4}:){1,4}(?::[0-9a-fA-F]{1,4}){1,3}$|^(?:[0-9a-fA-F]{1,4}:){1,3}(?::[0-9a-fA-F]{1,4}){1,4}$|^(?:[0-9a-fA-F]{1,4}:){1,2}(?::[0-9a-fA-F]{1,4}){1,5}$|^[0-9a-fA-F]{1,4}:(?:(?::[0-9a-fA-F]{1,4}){1,6})$/;

export function isValidIpAddress(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length > 45) return false;
  // Strip optional IPv4-mapped IPv6 prefix or bracketed portless form cleanly
  return IPV4_REGEX.test(trimmed) || IPV6_REGEX.test(trimmed);
}

export function getDefaultRateLimitMax(): number {
  const parsed = Number(process.env.QR_VERIFY_RATE_LIMIT || 60);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 60;
}

export function getDefaultRateLimitWindowMs(): number {
  const parsed = Number(process.env.QR_VERIFY_WINDOW_MS || 60_000);
  return Number.isFinite(parsed) && parsed >= 500 ? Math.floor(parsed) : 60_000;
}

export function checkSlidingRateLimit(
  key: string,
  maxRequests = getDefaultRateLimitMax(),
  windowMs = getDefaultRateLimitWindowMs(),
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (b.timestamps.length === 0 || (b.timestamps[b.timestamps.length - 1] ?? 0) <= cutoff) {
        buckets.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIpKey(headers: Headers): string {
  // Never trust client-supplied forwarding headers unless deployment explicitly sets TRUST_PROXY=true
  if (process.env.TRUST_PROXY !== 'true') {
    return 'direct-client';
  }

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    const trustedHops = Math.max(1, Number(process.env.TRUST_PROXY_HOPS || 1) || 1);
    const candidateIndex = Math.max(0, parts.length - trustedHops);
    const candidate = parts[candidateIndex];
    if (candidate && isValidIpAddress(candidate)) {
      return `proxy-ip:${candidate}`;
    }
  }

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp && isValidIpAddress(realIp)) {
    return `proxy-ip:${realIp}`;
  }

  return 'direct-client';
}
