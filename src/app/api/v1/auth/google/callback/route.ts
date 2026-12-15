import { NextRequest, NextResponse } from 'next/server';
import {
  getRequestOrigin,
  getRuntimeVar,
  isConfiguredOAuthCredential,
  isSecureRequest,
  sanitizeRedirectPath,
} from '@/lib/env';
import crypto from 'crypto';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { classroomDb } from '@/lib/classroom/db';
import { User } from '@/lib/classroom/models';
import { sendFirstLoginGreetingIfNeeded } from '@/lib/auth/welcome-email';

function createErrorRedirect(origin: string, error: string, message: string): NextResponse {
  const redirectUrl = `${origin}/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(message)}`;
  const response = NextResponse.redirect(redirectUrl, 307);
  response.cookies.delete('google_oauth_state');
  response.cookies.set('google_oauth_state', '', {
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });
  return response;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req) || req.nextUrl.origin;

  try {
    const clientId = getRuntimeVar('GOOGLE_CLIENT_ID');
    const clientSecret = getRuntimeVar('GOOGLE_CLIENT_SECRET');

    if (!isConfiguredOAuthCredential(clientId) || !isConfiguredOAuthCredential(clientSecret)) {
      return createErrorRedirect(
        origin,
        'google_not_configured',
        'Google OAuth is not configured on this instance.'
      );
    }

    const { searchParams } = new URL(req.url);

    // Priority 2: Check query params for error (e.g. user cancelled on consent screen)
    const oauthError = searchParams.get('error');
    if (oauthError) {
      const errorDescription =
        searchParams.get('error_description') || 'Google authentication was cancelled or access denied.';
      return createErrorRedirect(
        origin,
        'google_auth_cancelled',
        errorDescription
      );
    }

    // Priority 3: Check for missing code or state
    const code = searchParams.get('code');
    const state = searchParams.get('state');

    if (!code || !state) {
      return createErrorRedirect(
        origin,
        'google_missing_parameters',
        'Missing authorization code or state parameter.'
      );
    }

    // Priority 4: Timing-safe CSRF state validation
    const expectedState = req.cookies.get('google_oauth_state')?.value;
    if (!expectedState) {
      return createErrorRedirect(
        origin,
        'google_invalid_state',
        'Invalid or expired OAuth state.'
      );
    }

    const stateHash = crypto.createHash('sha256').update(state).digest();
    const expectedHash = crypto.createHash('sha256').update(expectedState).digest();
    const isStateValid = crypto.timingSafeEqual(stateHash, expectedHash);

    if (!isStateValid) {
      return createErrorRedirect(
        origin,
        'google_invalid_state',
        'Invalid or expired OAuth state.'
      );
    }

    const redirectUri = `${origin}/api/v1/auth/google/callback`;

    // 1. Exchange authorization code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = (await tokenRes.json()) as any;
    if (!tokenRes.ok || tokenData.error) {
      return createErrorRedirect(
        origin,
        'google_auth_failed',
        tokenData.error_description || tokenData.error || 'Google token exchange failed'
      );
    }

    // 2. Fetch user profile from Google UserInfo endpoint
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/json',
      },
    });

    const userData = (await userRes.json()) as any;
    if (!userRes.ok || !userData.email) {
      return createErrorRedirect(
        origin,
        'google_auth_failed',
        'Failed to retrieve Google user profile.'
      );
    }

    // Priority 6: Safe account linking & status check
    if (userData.email_verified !== true && userData.email_verified !== 'true') {
      return createErrorRedirect(
        origin,
        'email_not_verified',
        'Google account email is not verified.'
      );
    }

    const googleProfile = {
      id: userData.sub,
      email: userData.email.toLowerCase(),
      name: userData.name || userData.email.split('@')[0],
      picture: userData.picture,
    };

    // 3. User lookup (primary or professional email) or safe account provisioning in D1
    let user: User | null =
      (await classroomDb.getUserByEmail(googleProfile.email)) ||
      (await classroomDb.getUserByProfessionalEmail(googleProfile.email));

    if (user) {
      if (user.status === 'suspended') {
        return createErrorRedirect(
          origin,
          'account_suspended',
          'This account has been suspended.'
        );
      }

      // Safely link existing user account: preserve password hash and role
      if ((!user.avatar || user.avatar !== googleProfile.picture) && googleProfile.picture) {
        user.avatar = googleProfile.picture;
        await classroomDb.updateUserProfile(user.id, { avatar: googleProfile.picture });
      }
    } else {
      // Auto-provision new student account
      const newUserId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const randomCortexId = `CX-G${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      user = await classroomDb.createUser({
        id: newUserId,
        cortexId: randomCortexId,
        name: googleProfile.name,
        email: googleProfile.email,
        role: 'student',
        avatar: googleProfile.picture,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }

    // Ensure private cloud data row exists for this user in D1
    try {
      const existingPrivate = await classroomDb.getUserPrivateData(user.id);
      if (!existingPrivate.updatedAt) {
        await classroomDb.upsertUserPrivateData(user.id, {
          preferences: { theme: 'cortex-dark' },
        });
      }
    } catch {}

    // 4. Create authenticated D1 session & issue direct HttpOnly cookie redirect (zero localStorage secrets)
    const sessionId = ClassroomAuth.generateSecureToken(32);
    const redirectTarget = sanitizeRedirectPath(
      req.cookies.get('google_oauth_redirect')?.value,
      '/ide'
    );
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
    await classroomDb.createSession(sessionId, user.id, expiresAt);
    void sendFirstLoginGreetingIfNeeded({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    const response = NextResponse.redirect(`${origin}${redirectTarget}`, 307);

    response.cookies.set('cortex_session', sessionId, {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      expires: new Date(expiresAt),
    });

    // Priority 5: Deterministic cookie cleanup on success
    response.cookies.delete('google_oauth_state');
    response.cookies.delete('google_oauth_redirect');
    response.cookies.set('google_oauth_redirect', '', {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    response.cookies.set('google_oauth_state', '', {
      path: '/',
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (err: any) {
    // Priority 7: Robust error handling - NEVER raw 500 or 503 JSON
    console.error('[Google OAuth] Callback error:', err);
    return createErrorRedirect(
      origin,
      'google_auth_failed',
      err?.message || 'Authentication failed'
    );
  }
}

