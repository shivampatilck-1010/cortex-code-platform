import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getRequestOrigin,
  getRuntimeVar,
  isConfiguredOAuthCredential,
  isSecureRequest,
  sanitizeRedirectPath,
} from '@/lib/env';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { classroomDb } from '@/lib/classroom/db';
import { User } from '@/lib/classroom/models';
import { projectDb } from '@/lib/project/db';
import { githubRateLimiter } from '@/lib/execution/rate-limiter';
import { sendFirstLoginGreetingIfNeeded } from '@/lib/auth/welcome-email';

function createErrorRedirect(origin: string, error: string, message: string): NextResponse {
  const redirectUrl = `${origin}/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(message)}`;
  const response = NextResponse.redirect(redirectUrl, 307);
  response.cookies.delete('github_oauth_state');
  response.cookies.delete('github_oauth_redirect');
  response.cookies.delete('github_oauth_mode');
  return response;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req) || req.nextUrl.origin;

  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const rateCheck = githubRateLimiter.checkRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const clientId = getRuntimeVar('GITHUB_CLIENT_ID');
    const clientSecret = getRuntimeVar('GITHUB_CLIENT_SECRET');
    if (!isConfiguredOAuthCredential(clientId) || !isConfiguredOAuthCredential(clientSecret)) {
      return createErrorRedirect(
        origin,
        'github_not_configured',
        'GitHub OAuth is not configured on this instance.'
      );
    }

    const { searchParams } = new URL(req.url);
    const oauthError = searchParams.get('error');
    if (oauthError) {
      return createErrorRedirect(
        origin,
        'github_auth_cancelled',
        searchParams.get('error_description') || 'GitHub authentication was cancelled or access denied.'
      );
    }

    const code = searchParams.get('code');
    const state = searchParams.get('state');
    if (!code || !state) {
      return createErrorRedirect(
        origin,
        'github_missing_parameters',
        'Missing authorization code or state parameter.'
      );
    }

    const expectedState = req.cookies.get('github_oauth_state')?.value;
    if (!expectedState) {
      return createErrorRedirect(origin, 'github_invalid_state', 'Invalid or expired OAuth state.');
    }

    const stateHash = crypto.createHash('sha256').update(state).digest();
    const expectedHash = crypto.createHash('sha256').update(expectedState).digest();
    if (!crypto.timingSafeEqual(stateHash, expectedHash)) {
      return createErrorRedirect(origin, 'github_invalid_state', 'Invalid or expired OAuth state.');
    }

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });
    if (!tokenRes.ok) {
      return createErrorRedirect(origin, 'github_auth_failed', 'Failed to exchange GitHub authorization code.');
    }
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (tokenData.error || !tokenData.access_token) {
      return createErrorRedirect(
        origin,
        'github_auth_failed',
        tokenData.error_description || tokenData.error || 'Missing GitHub access token.'
      );
    }
    const accessToken = tokenData.access_token;

    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'Cortex-App',
      },
    });
    if (!userRes.ok) {
      return createErrorRedirect(origin, 'github_auth_failed', 'Failed to fetch GitHub user profile.');
    }
    const userData = (await userRes.json()) as {
      id?: number | string;
      login?: string;
      name?: string;
      email?: string | null;
      avatar_url?: string;
    };
    if (!userData?.id || !userData?.login) {
      return createErrorRedirect(origin, 'github_auth_failed', 'Incomplete GitHub user profile response.');
    }

    const githubUserId = userData.id.toString();
    const githubUsername = userData.login;
    const oauthMode = req.cookies.get('github_oauth_mode')?.value;

    if (oauthMode === 'link') {
      const existingAuthUser = await ClassroomAuth.authenticateRequest(req);
      if (existingAuthUser) {
        await projectDb.saveGitHubConnection(
          existingAuthUser.id,
          githubUserId,
          githubUsername,
          accessToken
        );
        const response = NextResponse.redirect(`${origin}/dashboard?github_connected=true`, 307);
        response.cookies.delete('github_oauth_state');
        response.cookies.delete('github_oauth_redirect');
        response.cookies.delete('github_oauth_mode');
        return response;
      }
    }

    let resolvedEmail = (userData.email || '').trim().toLowerCase();
    if (!resolvedEmail) {
      try {
        const emailsRes = await fetch('https://api.github.com/user/emails', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'Cortex-App',
          },
        });
        if (emailsRes.ok) {
          const emails = (await emailsRes.json()) as Array<{
            email?: string;
            primary?: boolean;
            verified?: boolean;
          }>;
          const primaryVerified =
            emails.find((e) => e.primary && e.verified && e.email) ||
            emails.find((e) => e.verified && e.email) ||
            emails.find((e) => e.email);
          if (primaryVerified?.email) {
            resolvedEmail = primaryVerified.email.trim().toLowerCase();
          }
        }
      } catch {}
    }

    if (!resolvedEmail) {
      resolvedEmail = `${githubUsername.toLowerCase()}@users.noreply.github.com`;
    }

    let user: User | null =
      (await classroomDb.getUserByEmail(resolvedEmail)) ||
      (await classroomDb.getUserByProfessionalEmail(resolvedEmail));

    const displayName = (userData.name || githubUsername).trim();
    const avatarUrl = userData.avatar_url;

    if (user) {
      if (user.status === 'suspended') {
        return createErrorRedirect(origin, 'account_suspended', 'This account has been suspended.');
      }
      if ((!user.avatar || user.avatar !== avatarUrl) && avatarUrl) {
        user.avatar = avatarUrl;
        await classroomDb.updateUserProfile(user.id, { avatar: avatarUrl });
      }
    } else {
      const newUserId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const randomCortexId = `CX-GH${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

      user = await classroomDb.createUser({
        id: newUserId,
        cortexId: randomCortexId,
        name: displayName,
        email: resolvedEmail,
        role: 'student',
        avatar: avatarUrl,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }

    try {
      await projectDb.saveGitHubConnection(user.id, githubUserId, githubUsername, accessToken);
    } catch {}

    try {
      const existingPrivate = await classroomDb.getUserPrivateData(user.id);
      if (!existingPrivate.updatedAt) {
        await classroomDb.upsertUserPrivateData(user.id, {
          preferences: { theme: 'cortex-dark' },
        });
      }
    } catch {}

    const sessionId = ClassroomAuth.generateSecureToken(32);
    const redirectTarget = sanitizeRedirectPath(
      req.cookies.get('github_oauth_redirect')?.value,
      '/ide'
    );
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7;
    await classroomDb.createSession(sessionId, user.id, expiresAt);
    void sendFirstLoginGreetingIfNeeded({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    const isSecure = isSecureRequest(req);
    const response = NextResponse.redirect(`${origin}${redirectTarget}`, 307);
    response.cookies.set('cortex_session', sessionId, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      expires: new Date(expiresAt),
    });

    response.cookies.delete('github_oauth_state');
    response.cookies.delete('github_oauth_redirect');
    response.cookies.delete('github_oauth_mode');

    return response;
  } catch (err: any) {
    console.error('[GitHub OAuth] Callback error:', err);
    return createErrorRedirect(
      origin,
      'github_auth_failed',
      err?.message || 'GitHub authentication failed'
    );
  }
}
