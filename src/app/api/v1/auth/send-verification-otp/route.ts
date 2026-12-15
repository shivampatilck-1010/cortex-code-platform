import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import {
  EMAIL_OTP_RESEND_COOLDOWN_MS,
  EMAIL_OTP_TTL_MS,
  computeEmailOtpHash,
  dispatchVerificationOtpEmail,
  generateNumericOtp,
  generateOtpSalt,
  validateRegistrationPayload,
} from '@/lib/auth/email-otp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const validation = validateRegistrationPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: validation.status });
    }

    const { name, normalizedEmail, normalizedCortexId } = validation.data;

    const existingEmail = await classroomDb.getUserByEmail(normalizedEmail);
    if (existingEmail) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }

    const existingCortexId = await classroomDb.getUserByCortexId(normalizedCortexId);
    if (existingCortexId) {
      return NextResponse.json({ error: 'Cortex ID already in use' }, { status: 409 });
    }

    const now = Date.now();
    const existingOtp = await classroomDb.getEmailVerificationOtp(normalizedEmail);
    if (existingOtp && now - existingOtp.created_at < EMAIL_OTP_RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil(
        (EMAIL_OTP_RESEND_COOLDOWN_MS - (now - existingOtp.created_at)) / 1000
      );
      return NextResponse.json(
        {
          error: `Please wait ${waitSeconds}s before requesting a new verification OTP.`,
          retryAfterSeconds: waitSeconds,
        },
        { status: 429 }
      );
    }

    const otp = generateNumericOtp();
    const salt = generateOtpSalt();
    const otpHash = computeEmailOtpHash(salt, normalizedEmail, otp);

    await classroomDb.upsertEmailVerificationOtp({
      email: normalizedEmail,
      otpHash,
      salt,
      expiresAt: now + EMAIL_OTP_TTL_MS,
      createdAt: now,
    });

    const dispatch = await dispatchVerificationOtpEmail({
      email: normalizedEmail,
      name,
      otp,
    });

    if (!dispatch.sent) {
      return NextResponse.json(
        { error: dispatch.error || 'Failed to send verification email.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Verification OTP sent to ${normalizedEmail}.`,
      expiresInSeconds: Math.floor(EMAIL_OTP_TTL_MS / 1000),
      cooldownSeconds: Math.floor(EMAIL_OTP_RESEND_COOLDOWN_MS / 1000),
      ...(dispatch.devOtp ? { devOtp: dispatch.devOtp } : {}),
    });
  } catch (err: any) {
    console.error('[send-verification-otp] Error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
