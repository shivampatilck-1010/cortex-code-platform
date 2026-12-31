import crypto from 'crypto';
import env from '@/config/env';
import { getRuntimeVar } from '@/lib/env';
import { evaluatePasswordStrength } from '@/lib/auth/password-strength';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CORTEX_ID_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const EMAIL_OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
export const EMAIL_OTP_MAX_ATTEMPTS = 5;

const TEACHER_INVITE_CODES = [
  'cortex-prof-2026',
  'cortex-teacher-2026',
  'cortex2026',
  'prof2026',
  'teacher2026',
];

export interface ValidatedRegistrationInput {
  name: string;
  normalizedEmail: string;
  normalizedCortexId: string;
  password: string;
  userRole: 'student' | 'teacher';
}

export function validateRegistrationPayload(body: {
  name?: string;
  email?: string;
  cortexId?: string;
  password?: string;
  confirmPassword?: string;
  role?: string;
  inviteCode?: string;
}): { ok: true; data: ValidatedRegistrationInput } | { ok: false; error: string; status: number } {
  const { name, email, cortexId, password, confirmPassword, role, inviteCode } = body || {};
  if (!name || !email || !cortexId || !password || !confirmPassword) {
    return { ok: false, error: 'Missing required fields', status: 400 };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'Passwords do not match', status: 400 };
  }
  const strength = evaluatePasswordStrength(password);
  if (!strength.isValid) {
    return {
      ok: false,
      error: strength.firstError || 'Password does not meet complexity requirements',
      status: 400,
    };
  }
  const normalizedEmail = email.toLowerCase().trim();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return { ok: false, error: 'Invalid email format', status: 400 };
  }
  const trimmedCortexId = cortexId.trim();
  if (!CORTEX_ID_REGEX.test(trimmedCortexId)) {
    return {
      ok: false,
      error: 'Invalid Cortex ID format (alphanumeric and underscores only, 3-20 characters)',
      status: 400,
    };
  }

  let userRole: 'student' | 'teacher' = 'student';
  if (role === 'teacher') {
    const envCodes = (getRuntimeVar('TEACHER_INVITE_CODES') || '')
      .split(',')
      .map((c) => c.toLowerCase().trim())
      .filter(Boolean);
    const allowedCodes = envCodes.length > 0 ? envCodes : TEACHER_INVITE_CODES;
    const normalizedInvite = (inviteCode || '').toLowerCase().trim();
    if (!normalizedInvite || !allowedCodes.includes(normalizedInvite)) {
      return {
        ok: false,
        error: 'Invalid or missing teacher invite code.',
        status: 403,
      };
    }
    userRole = 'teacher';
  } else if (role === 'admin') {
    return {
      ok: false,
      error: 'Admin registration is not allowed via this endpoint',
      status: 403,
    };
  }

  return {
    ok: true,
    data: {
      name: name.trim(),
      normalizedEmail,
      normalizedCortexId: trimmedCortexId.toUpperCase(),
      password,
      userRole,
    },
  };
}

function getOtpSigningKey(): string {
  return getRuntimeVar('JWT_SECRET') || env.JWT_SECRET;
}

export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function generateOtpSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function computeEmailOtpHash(salt: string, normalizedEmail: string, otp: string): string {
  const canonical = `${salt}:${normalizedEmail.trim().toLowerCase()}:${otp.trim()}`;
  return crypto.createHmac('sha256', getOtpSigningKey()).update(canonical).digest('hex');
}

export function verifyEmailOtpHash(
  salt: string,
  normalizedEmail: string,
  otp: string,
  expectedHash: string
): boolean {
  const actualHash = computeEmailOtpHash(salt, normalizedEmail, otp);
  const actualBuf = Buffer.from(actualHash, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length === 0 || actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface DispatchVerificationEmailResult {
  sent: boolean;
  provider?: 'resend' | 'smtp' | 'dev_fallback';
  devOtp?: string;
  error?: string;
}

/**
 * Dispatches a 6-digit registration verification OTP email via Resend or SMTP.
 * Falls back to dev console/response payload only outside production when no provider is configured.
 */
export async function dispatchVerificationOtpEmail(params: {
  email: string;
  name: string;
  otp: string;
}): Promise<DispatchVerificationEmailResult> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const safeName = escapeHtml(params.name.trim() || 'Developer');
  const safeOtp = escapeHtml(params.otp);
  const subject = 'Cortex Code Platform - Email Verification OTP';
  const textBody = `Hello ${params.name.trim() || 'Developer'},\n\nYour Cortex email verification OTP is: ${params.otp}\n\nThis code expires in 10 minutes. If you did not request this account, you can safely ignore this email.`;
  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #141417; color: #f4f4f5; border: 1px solid #27272a; border-radius: 12px;">
      <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #ffffff;">Verify Your Email Address</h2>
      <p style="margin: 0 0 16px 0; font-size: 14px; color: #a1a1aa; line-height: 1.5;">
        Hello ${safeName}, enter the 6-digit verification code below to complete your Cortex Code Platform registration:
      </p>
      <div style="margin: 20px 0; padding: 16px; text-align: center; background: #1f1f23; border: 1px solid #3f3f46; border-radius: 8px; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #f59e0b;">
        ${safeOtp}
      </div>
      <p style="margin: 0; font-size: 12px; color: #71717a;">
        This code expires in 10 minutes. Do not share this code with anyone.
      </p>
    </div>
  `;

  const resendKey = getRuntimeVar('RESEND_API_KEY') || env.RESEND_API_KEY;
  const fromAddress = getRuntimeVar('EMAIL_FROM') || 'Cortex Code Platform <support@cortexcode.io>';

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: normalizedEmail,
          subject,
          html: htmlBody,
          text: textBody,
        }),
      });
      if (res.ok) {
        return { sent: true, provider: 'resend' };
      }
      const errText = await res.text().catch(() => '');
      console.error('[email-otp] Resend rejected email dispatch:', errText);
    } catch (err: any) {
      console.error('[email-otp] Resend dispatch error:', err?.message || err);
    }
  }

  const smtpHost = getRuntimeVar('SMTP_HOST');
  const smtpPortRaw = getRuntimeVar('SMTP_PORT');
  const smtpPort = smtpPortRaw ? parseInt(smtpPortRaw, 10) : 587;
  const smtpUser = getRuntimeVar('SMTP_USER');
  const smtpPass = getRuntimeVar('SMTP_PASS');

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const nodemailerMod = await import('nodemailer');
      const nodemailer = nodemailerMod.default || nodemailerMod;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: smtpUser,
        to: normalizedEmail,
        subject,
        text: textBody,
        html: htmlBody,
      });
      return { sent: true, provider: 'smtp' };
    } catch (err: any) {
      console.error('[email-otp] SMTP dispatch error:', err?.message || err);
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    console.info('[email-otp] Development verification OTP for', normalizedEmail, ':', params.otp);
    return { sent: true, provider: 'dev_fallback', devOtp: params.otp };
  }

  return {
    sent: false,
    error: 'Email verification service is not configured on the server (missing RESEND_API_KEY or SMTP settings).',
  };
}
