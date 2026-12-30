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

  const hostHeader = (req.headers.get('host') || '').split(',')[0].trim().toLowerCase();
  let reqUrlHost = '';
  try {
    reqUrlHost = req.url ? new URL(req.url).host.toLowerCase() : '';
  } catch {}

  const trustedHost = hostHeader || reqUrlHost;
  if (trustedHost && sourceHost === trustedHost) {
    return { ok: true };
  }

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

const VALID_AI_POLICIES = new Set(['full', 'hints_only', 'explain_only', 'disabled']);
const VALID_MEMBER_VISIBILITY = new Set<unknown>(['all', 'teachers_only', true, false]);

/**
 * Picks and coerces only recognized ClassroomSettingsConfig fields to prevent arbitrary JSON bloat/injection.
 */
export function sanitizeClassroomSettings(rawSettings: unknown, existingSettings?: Record<string, any>): Record<string, any> {
  const base: Record<string, any> = {
    allowStudentPosting: true,
    allowStudentMessaging: true,
    allowCodeSharing: true,
    leaderboardEnabled: true,
    defaultAIPolicy: 'hints_only',
    ...(existingSettings && typeof existingSettings === 'object' ? existingSettings : {}),
  };

  if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
    return base;
  }

  const input = rawSettings as Record<string, unknown>;
  const booleanKeys = [
    'allowStudentPosting',
    'allowStudentMessaging',
    'allowCodeSharing',
    'leaderboardEnabled',
    'allowStudentMicrophone',
    'allowStudentCamera',
    'allowStudentScreenShare',
    'allowMultipleScreenShares',
    'allowStudentWhiteboard',
    'allowStudentChat',
    'allowIndependentMode',
    'allowPublicGuest',
  ] as const;

  for (const key of booleanKeys) {
    if (input[key] !== undefined) {
      base[key] = Boolean(input[key]);
    }
  }

  if (typeof input.defaultAIPolicy === 'string' && VALID_AI_POLICIES.has(input.defaultAIPolicy)) {
    base.defaultAIPolicy = input.defaultAIPolicy;
  }

  if (input.memberVisibility !== undefined && VALID_MEMBER_VISIBILITY.has(input.memberVisibility)) {
    base.memberVisibility = input.memberVisibility;
  }

  return base;
}

/**
 * Resolves the request's origin without reflecting untrusted X-Forwarded-Host overrides.
 */
export function resolveSafeRequestOrigin(req: NextRequest | any): string {
  const configuredOrigin = readEnvVar('NEXT_PUBLIC_APP_URL');
  const nextHost = typeof req?.nextUrl?.host === 'string' ? req.nextUrl.host.trim() : '';
  const hostHeader = typeof req?.headers?.get === 'function' ? (req.headers.get('host') || '').split(',')[0].trim() : '';
  const rawProto =
    typeof req?.headers?.get === 'function' && (req.headers.get('x-forwarded-proto') || '').toLowerCase() === 'https'
      ? 'https'
      : (typeof req?.nextUrl?.protocol === 'string' ? req.nextUrl.protocol.replace(':', '') : '') || 'http';

  const hostPattern = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;
  const candidateHost = hostPattern.test(hostHeader) ? hostHeader : hostPattern.test(nextHost) ? nextHost : '';
  if (candidateHost) {
    return `${rawProto}://${candidateHost}`;
  }

  if (configuredOrigin) {
    try {
      return new URL(configuredOrigin).origin;
    } catch {}
  }

  return 'http://localhost:3000';
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIG = [0xff, 0xd8, 0xff];
const PDF_SIG = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

function startsWithBytes(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

/**
 * Validates file magic bytes against declared MIME type to block spoofed HTML/executable uploads.
 */
export function validateUploadedFileSignature(
  headBytes: Uint8Array,
  declaredMime: string
): { valid: boolean; error?: string } {
  const mime = (declaredMime || '').toLowerCase().trim();
  if (!headBytes || headBytes.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }

  if (mime === 'image/png') {
    return startsWithBytes(headBytes, PNG_SIG)
      ? { valid: true }
      : { valid: false, error: 'Invalid PNG signature.' };
  }
  if (mime === 'image/jpeg') {
    return startsWithBytes(headBytes, JPEG_SIG)
      ? { valid: true }
      : { valid: false, error: 'Invalid JPEG signature.' };
  }
  if (mime === 'image/gif') {
    const ascii = Buffer.from(headBytes.subarray(0, 6)).toString('ascii');
    return ascii === 'GIF87a' || ascii === 'GIF89a'
      ? { valid: true }
      : { valid: false, error: 'Invalid GIF signature.' };
  }
  if (mime === 'image/webp') {
    const riff = Buffer.from(headBytes.subarray(0, 4)).toString('ascii');
    const webp = Buffer.from(headBytes.subarray(8, 12)).toString('ascii');
    return headBytes.length >= 12 && riff === 'RIFF' && webp === 'WEBP'
      ? { valid: true }
      : { valid: false, error: 'Invalid WebP signature.' };
  }
  if (mime === 'application/pdf') {
    return startsWithBytes(headBytes, PDF_SIG)
      ? { valid: true }
      : { valid: false, error: 'Invalid PDF signature.' };
  }
  if (mime === 'application/zip') {
    const isPk =
      headBytes.length >= 4 &&
      headBytes[0] === 0x50 &&
      headBytes[1] === 0x4b &&
      (headBytes[2] === 0x03 || headBytes[2] === 0x05 || headBytes[2] === 0x07);
    return isPk ? { valid: true } : { valid: false, error: 'Invalid ZIP archive signature.' };
  }
  if (mime === 'text/plain') {
    for (let i = 0; i < Math.min(headBytes.length, 512); i++) {
      if (headBytes[i] === 0x00) {
        return { valid: false, error: 'Binary content rejected for text/plain upload.' };
      }
    }
    const snippet = Buffer.from(headBytes.subarray(0, 256)).toString('utf8').trimStart().toLowerCase();
    if (
      snippet.startsWith('<!doctype html') ||
      snippet.startsWith('<html') ||
      snippet.startsWith('<script') ||
      snippet.startsWith('<svg')
    ) {
      return { valid: false, error: 'Active HTML/SVG content rejected for text/plain upload.' };
    }
    return { valid: true };
  }

  return { valid: false, error: 'Unsupported MIME type.' };
}

/**
 * Validates Yjs document identifiers against length caps and path traversal characters.
 */
export function isSafeYjsDocId(docId: unknown): docId is string {
  if (typeof docId !== 'string' || !docId || docId.length > 128) return false;
  if (docId.includes('..') || docId.includes('\\')) return false;
  return /^[a-zA-Z0-9._:/-]+$/.test(docId);
}
