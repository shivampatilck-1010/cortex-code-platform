import { createHmac, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';

export type HmacPurpose = 'live_session' | 'team_preview' | 'internal_rpc';

export const CLASSROOM_LIMITS = {
  MAX_JSON_BODY_BYTES: 512 * 1024,
  MAX_TEST_CASES: 100,
  MAX_QUESTION_GRADES: 250,
  MAX_SELECTED_USER_IDS: 500,
  MAX_ATTACHMENTS: 20,
  MAX_BANK_IMPORT_OPTIONS: 25,
  MAX_RUBRIC_ITEMS: 50,
} as const;

interface SigningKeyCandidate {
  kid: string;
  secret: string;
}

function readEnvVar(name: string): string | undefined {
  const envObj = typeof globalThis !== 'undefined' ? (globalThis as any).env : undefined;
  const val = (typeof process !== 'undefined' ? process.env?.[name] : undefined) || envObj?.[name];
  return typeof val === 'string' && val.trim() ? val.trim() : undefined;
}

/**
 * Resolves the primary master signing secret without breaking strict production fail-closed checks.
 */
export function resolveMasterSigningSecret(): string {
  const secret = readEnvVar('CORTEX_SESSION_SECRET') || readEnvVar('CORTEX_INTERNAL_AUTH_SECRET');
  const appEnv = readEnvVar('APP_ENV');

  if (appEnv === 'production') {
    if (!secret || secret.length < 32) {
      throw new Error('[ClassroomSecurity] FATAL: Production environment requires CORTEX_SESSION_SECRET of at least 32 characters.');
    }
    return secret;
  }

  if (secret && secret.length >= 32) {
    return secret;
  }

  return 'cortex-staging-live-session-cryptographic-secret-2026-secure';
}

/**
 * Derives an isolated domain-separated HMAC subkey for a specific token purpose.
 * Ensures a signed team_preview token cannot be replayed as a live_session token.
 */
export function derivePurposeSigningSecret(purpose: HmacPurpose, masterSecret: string): string {
  return createHmac('sha256', masterSecret)
    .update(`cortex-domain-v1:${purpose}`)
    .digest('hex');
}

/**
 * Returns active + optional previous rotated signing keys for graceful zero-downtime key rotation.
 */
export function getPurposeSigningKeyCandidates(purpose: HmacPurpose): SigningKeyCandidate[] {
  const primaryMaster = resolveMasterSigningSecret();
  const candidates: SigningKeyCandidate[] = [
    {
      kid: 'v1-primary',
      secret: derivePurposeSigningSecret(purpose, primaryMaster),
    },
  ];

  const prevMaster =
    readEnvVar('CORTEX_SESSION_SECRET_PREVIOUS') ||
    readEnvVar('CORTEX_INTERNAL_AUTH_SECRET_PREVIOUS');

  if (prevMaster && prevMaster.length >= 32 && prevMaster !== primaryMaster) {
    candidates.push({
      kid: 'v1-previous',
      secret: derivePurposeSigningSecret(purpose, prevMaster),
    });
  }

  return candidates;
}

/**
 * Signs a JSON payload using a domain-separated HMAC-SHA256 subkey.
 */
export function signPurposePayload(
  purpose: HmacPurpose,
  payload: Record<string, any>
): string {
  const candidates = getPurposeSigningKeyCandidates(purpose);
  const active = candidates[0];
  const enriched = {
    ...payload,
    _purp: purpose,
    _kid: active.kid,
  };
  const encoded = Buffer.from(JSON.stringify(enriched)).toString('base64url');
  const signature = createHmac('sha256', active.secret).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

/**
 * Verifies a purpose-scoped HMAC token against active and rotated previous keys.
 */
export function verifyPurposePayload(
  purpose: HmacPurpose,
  token: string
): Record<string, any> | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedData, signature] = parts;
  if (!encodedData || !signature) return null;

  const candidates = getPurposeSigningKeyCandidates(purpose);
  const sigBuf = Buffer.from(signature, 'utf8');
  let verified = false;

  for (const cand of candidates) {
    const expectedSig = createHmac('sha256', cand.secret).update(encodedData).digest('base64url');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf)) {
      verified = true;
      break;
    }
  }

  if (!verified) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedData, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    if (parsed._purp && parsed._purp !== purpose) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Uniform same-origin CSRF validation for mutating requests.
 * Rejects mismatched browser Origin/Referer headers while permitting same-host and non-browser API clients.
 */
export function verifySameOriginRequest(req: NextRequest | any): { ok: boolean; error?: string } {
  if (!req || typeof req.headers?.get !== 'function') {
    return { ok: true };
  }

  const originHeader = req.headers.get('origin');
  const refererHeader = req.headers.get('referer');
  const sourceHeader = originHeader || refererHeader;

  if (!sourceHeader) {
    return { ok: true };
  }

  let sourceHost = '';
  try {
    sourceHost = new URL(sourceHeader).host.toLowerCase();
  } catch {
    return { ok: false, error: 'Malformed request Origin header' };
  }

  const forwardedHost = req.headers.get('x-forwarded-host');
  const hostHeader = (forwardedHost || req.headers.get('host') || '').split(',')[0].trim().toLowerCase();

  if (hostHeader && sourceHost === hostHeader) {
    return { ok: true };
  }

  // Fallback check against request URL host or explicitly allowed origins
  try {
    const reqUrlHost = req.url ? new URL(req.url).host.toLowerCase() : '';
    if (reqUrlHost && sourceHost === reqUrlHost) {
      return { ok: true };
    }
  } catch {}

  const allowedEnv = readEnvVar('CORTEX_ALLOWED_ORIGINS') || readEnvVar('NEXT_PUBLIC_APP_URL');
  if (allowedEnv) {
    const allowedHosts = allowedEnv
      .split(',')
      .map((entry) => {
        try {
          return new URL(entry.trim()).host.toLowerCase();
        } catch {
          return entry.trim().toLowerCase();
        }
      })
      .filter(Boolean);
    if (allowedHosts.includes(sourceHost)) {
      return { ok: true };
    }
  }

  return { ok: false, error: 'Cross-origin mutation rejected by CSRF policy' };
}

/**
 * Validates that an optional array stays within safe processing bounds.
 */
export function validateBoundedArray(
  value: unknown,
  maxItems: number,
  fieldName: string
): { valid: boolean; error?: string } {
  if (value === undefined || value === null) return { valid: true };
  if (!Array.isArray(value)) {
    return { valid: false, error: `${fieldName} must be an array` };
  }
  if (value.length > maxItems) {
    return { valid: false, error: `${fieldName} exceeds maximum allowed count of ${maxItems}` };
  }
  return { valid: true };
}
