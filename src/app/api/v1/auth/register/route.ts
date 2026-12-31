import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { isSecureRequest } from '@/lib/env';
import {
  EMAIL_OTP_MAX_ATTEMPTS,
  validateRegistrationPayload,
  verifyEmailOtpHash,
} from '@/lib/auth/email-otp';
import { sendFirstLoginGreetingIfNeeded } from '@/lib/auth/welcome-email';
import { setCacheValue } from '@/lib/cache/redis';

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

    const { name, normalizedEmail, normalizedCortexId, password, userRole } = validation.data;
    const rawOtp = typeof body.otp === 'string' ? body.otp.trim() : '';
    if (!/^\d{6}$/.test(rawOtp)) {
      return NextResponse.json(
        { error: 'Please enter the 6-digit verification OTP sent to your email.' },
        { status: 400 }
      );
    }

    // Check existing account conflicts first
    const existingEmail = await classroomDb.getUserByEmail(normalizedEmail);
    if (existingEmail) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }

    const existingCortexId = await classroomDb.getUserByCortexId(normalizedCortexId);
    if (existingCortexId) {
      return NextResponse.json({ error: 'Cortex ID already in use' }, { status: 409 });
    }

    // Verify Email OTP
    const otpRecord = await classroomDb.getEmailVerificationOtp(normalizedEmail);
    if (!otpRecord) {
      return NextResponse.json(
        { error: 'Please request an email verification OTP before registering.' },
        { status: 400 }
      );
    }

    if (Date.now() > otpRecord.expires_at) {
      return NextResponse.json(
        { error: 'Verification OTP has expired. Please request a new code.' },
        { status: 400 }
      );
    }

    if (otpRecord.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: 'Too many invalid OTP attempts. Please request a new verification code.' },
        { status: 429 }
      );
    }

    const isOtpValid = verifyEmailOtpHash(
      otpRecord.salt,
      normalizedEmail,
      rawOtp,
      otpRecord.otp_hash
    );

    if (!isOtpValid) {
      await classroomDb.incrementEmailVerificationAttempts(normalizedEmail);
      const remaining = Math.max(0, EMAIL_OTP_MAX_ATTEMPTS - (otpRecord.attempts + 1));
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Invalid verification OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
              : 'Too many invalid OTP attempts. Please request a new verification code.',
        },
        { status: 400 }
      );
    }

    // Consume OTP so it cannot be replayed
    await classroomDb.deleteEmailVerificationOtp(normalizedEmail);

    const passwordHash = await ClassroomAuth.hashPassword(password);
    const userId = 'usr_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 7);

    const user = {
      id: userId,
      cortex_id: normalizedCortexId,
      password_hash: passwordHash,
      name,
      email: normalizedEmail,
      role: userRole,
      status: 'active' as const,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const createdUser = await classroomDb.createUser(user);
    await setCacheValue(`username:exists:${normalizedCortexId}`, '1', 600);

    // Create session securely
    const sessionId = ClassroomAuth.generateSecureToken(32);
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
    await classroomDb.createSession(sessionId, user.id, expiresAt);
    void sendFirstLoginGreetingIfNeeded({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        cortexId: user.cortex_id,
        professionalEmail:
          (createdUser as any)?.professional_email ||
          (createdUser as any)?.professionalEmail ||
          (user as any).professional_email,
      },
      sessionId,
    });

    const cookieFlags = isSecureRequest(req)
      ? '; HttpOnly; Secure; SameSite=Lax; Path=/; Expires='
      : '; HttpOnly; SameSite=Lax; Path=/; Expires=';
    response.headers.append(
      'Set-Cookie',
      'cortex_session=' + sessionId + cookieFlags + new Date(expiresAt).toUTCString()
    );

    return response;
  } catch (err: any) {
    console.error('Registration error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
