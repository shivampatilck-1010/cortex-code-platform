import { NextRequest, NextResponse } from 'next/server';
import {
  getRequestOrigin,
  getRuntimeVar,
  isConfiguredOAuthCredential,
  isSecureRequest,
  sanitizeRedirectPath,
} from '@/lib/env';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { githubRateLimiter } from '@/lib/execution/rate-limiter';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req) || req.nextUrl.origin;
  const requestedRedirect = sanitizeRedirectPath(req.nextUrl.searchParams.get('redirect'), '/ide');

  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const rateCheck = githubRateLimiter.checkRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const clientId = getRuntimeVar('GITHUB_CLIENT_ID');
    const clientSecret = getRuntimeVar('GITHUB_CLIENT_SECRET');
    if (!isConfiguredOAuthCredential(clientId) || !isConfiguredOAuthCredential(clientSecret)) {
      const redirectUrl = `${origin}/login?error=github_not_configured&redirect=${encodeURIComponent(requestedRedirect)}&message=${encodeURIComponent('GitHub OAuth is not configured on this instance.')}`;
      return NextResponse.redirect(redirectUrl, 307);
    }

    const existingUser = await ClassroomAuth.authenticateRequest(req);
    const explicitMode = req.nextUrl.searchParams.get('mode');
    const oauthMode = existingUser && explicitMode === 'link' ? 'link' : 'signin';
    const scope = oauthMode === 'link' ? 'repo read:user user:email' : 'read:user user:email';

    const state = ClassroomAuth.generateSecureToken(32);
    const redirectUri = `${origin}/api/v1/auth/github/callback`;
    const githubUrl = new URL('https://github.com/login/oauth/authorize');
    githubUrl.searchParams.set('client_id', clientId);
    githubUrl.searchParams.set('redirect_uri', redirectUri);
    githubUrl.searchParams.set('scope', scope);
    githubUrl.searchParams.set('state', state);

    const isSecure = isSecureRequest(req);
    const response = NextResponse.redirect(githubUrl.toString(), 307);
    response.cookies.set('github_oauth_state', state, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 10,
      path: '/',
    });
    response.cookies.set('github_oauth_redirect', requestedRedirect, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 10,
      path: '/',
    });
    response.cookies.set('github_oauth_mode', oauthMode, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 10,
      path: '/',
    });

    return response;
  } catch (err: any) {
    console.error('[GitHub OAuth] Login initiation error:', err);
    const redirectUrl = `${origin}/login?error=github_auth_failed&redirect=${encodeURIComponent(requestedRedirect)}&message=${encodeURIComponent(err?.message || 'GitHub authentication failed')}`;
    return NextResponse.redirect(redirectUrl, 307);
  }
}
