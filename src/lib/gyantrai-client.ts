/**
 * Server-side GyantrAI Document Extraction Client
 *
 * Authenticates via GyantrAI's POST /api/v1/auth/login using a dedicated
 * service account (GYANTRAI_SERVICE_EMAIL / GYANTRAI_SERVICE_PASSWORD),
 * caches the JWT in memory, refreshes on expiry or 401, and calls
 * POST /api/v1/documents/extract.
 *
 * NEVER import this file in client components or expose tokens to the browser.
 */

export type GyantraiExtractionStatus = 'extracted' | 'no_template' | 'error' | 'unavailable';

export interface GyantraiExtractionResponse {
  status: GyantraiExtractionStatus;
  extracted_data: Record<string, unknown> | null;
  confidence: number | null;
  extraction_method: string | null;
  template_id: string | null;
  template_version: number | null;
  parser_job_id: string | null;
  error_message: string | null;
}

export interface GyantraiExtractRequest {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  documentType: string;
  sourceIdentifier: string;
  vaultId?: string;
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;
const DEFAULT_TIMEOUT_MS = 25000;

export function isGyantraiConfigured(): boolean {
  return Boolean(
    process.env.GYANTRAI_API_URL &&
      process.env.GYANTRAI_SERVICE_EMAIL &&
      process.env.GYANTRAI_SERVICE_PASSWORD
  );
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getGyantraiAccessToken(forceRefresh = false): Promise<string> {
  const baseUrl = process.env.GYANTRAI_API_URL?.replace(/\/+$/, '');
  const email = process.env.GYANTRAI_SERVICE_EMAIL;
  const password = process.env.GYANTRAI_SERVICE_PASSWORD;
  const tenantSlug = process.env.GYANTRAI_TENANT_SLUG;

  if (!baseUrl || !email || !password) {
    throw new Error('GyantrAI service credentials are not configured.');
  }

  if (!forceRefresh && cachedToken && Date.now() < cachedToken.expiresAtMs - 30_000) {
    return cachedToken.accessToken;
  }

  const res = await fetchWithTimeout(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      ...(tenantSlug ? { tenant_slug: tenantSlug } : {}),
    }),
  });

  if (!res.ok) {
    cachedToken = null;
    throw new Error(`GyantrAI authentication failed (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!data.access_token) {
    cachedToken = null;
    throw new Error('GyantrAI authentication response missing access_token.');
  }

  const ttlMs = (typeof data.expires_in === 'number' ? data.expires_in : 1800) * 1000;
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + ttlMs,
  };

  return cachedToken.accessToken;
}

export async function extractDocumentWithGyantrai(
  req: GyantraiExtractRequest
): Promise<GyantraiExtractionResponse> {
  const baseUrl = process.env.GYANTRAI_API_URL?.replace(/\/+$/, '');
  if (!baseUrl || !isGyantraiConfigured()) {
    return {
      status: 'unavailable',
      extracted_data: null,
      confidence: null,
      extraction_method: null,
      template_id: null,
      template_version: null,
      parser_job_id: null,
      error_message: 'GyantrAI OCR service is not configured.',
    };
  }

  const attemptExtract = async (token: string): Promise<Response> => {
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(req.fileBuffer)], {
      type: req.mimeType || 'application/pdf',
    });
    formData.append('file', blob, req.fileName);
    formData.append('document_type', req.documentType);
    formData.append('source_identifier', req.sourceIdentifier);
    if (req.vaultId) {
      formData.append('vault_id', req.vaultId);
    }

    return fetchWithTimeout(`${baseUrl}/api/v1/documents/extract`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
  };

  try {
    let token = await getGyantraiAccessToken(false);
    let res = await attemptExtract(token);

    if (res.status === 401) {
      token = await getGyantraiAccessToken(true);
      res = await attemptExtract(token);
    }

    if (!res.ok) {
      return {
        status: 'error',
        extracted_data: null,
        confidence: null,
        extraction_method: null,
        template_id: null,
        template_version: null,
        parser_job_id: null,
        error_message: `GyantrAI extraction returned HTTP ${res.status}.`,
      };
    }

    const payload = (await res.json()) as Partial<GyantraiExtractionResponse>;
    const normalizedStatus: GyantraiExtractionStatus =
      payload.status === 'extracted' || payload.status === 'no_template' || payload.status === 'error'
        ? payload.status
        : 'error';

    return {
      status: normalizedStatus,
      extracted_data: payload.extracted_data ?? null,
      confidence: typeof payload.confidence === 'number' ? payload.confidence : null,
      extraction_method: payload.extraction_method ?? null,
      template_id: payload.template_id ?? null,
      template_version: typeof payload.template_version === 'number' ? payload.template_version : null,
      parser_job_id: payload.parser_job_id ?? null,
      error_message: payload.error_message ?? null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'GyantrAI service unavailable.';
    return {
      status: 'unavailable',
      extracted_data: null,
      confidence: null,
      extraction_method: null,
      template_id: null,
      template_version: null,
      parser_job_id: null,
      error_message: message,
    };
  }
}
