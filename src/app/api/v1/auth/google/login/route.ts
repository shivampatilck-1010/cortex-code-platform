import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import {
  getRequestOrigin,
  getRuntimeVar,
  isConfiguredOAuthCredential,
  isSecureRequest,
  sanitizeRedirectPath,
} from '@/lib/env';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req) || req.nextUrl.origin;
  const requestedRedirect = sanitizeRedirectPath(req.nextUrl.searchParams.get('redirect'), '/ide');

  try {
    const clientId = getRuntimeVar('GOOGLE_CLIENT_ID');
    const clientSecret = getRuntimeVar('GOOGLE_CLIENT_SECRET');

    if (!isConfiguredOAuthCredential(clientId) || !isConfiguredOAuthCredential(clientSecret)) {
      const redirectUrl = `${origin}/login?error=google_not_configured&redirect=${encodeURIComponent(requestedRedirect)}&message=${encodeURIComponent('Google OAuth is not configured on this instance.')}`;
      return NextResponse.redirect(redirectUrl, 307);
    }

    const state = ClassroomAuth.generateSecureToken(32);
    const redirectUri = `${origin}/api/v1/auth/google/callback`;

    const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    googleAuthUrl.searchParams.set('client_id', clientId);
    googleAuthUrl.searchParams.set('redirect_uri', redirectUri);
    googleAuthUrl.searchParams.set('response_type', 'code');
    googleAuthUrl.searchParams.set('scope', 'openid email profile');
    googleAuthUrl.searchParams.set('state', state);
    googleAuthUrl.searchParams.set('access_type', 'offline');
    googleAuthUrl.searchParams.set('prompt', 'select_account');

    const isSecure = isSecureRequest(req);
    const response = NextResponse.redirect(googleAuthUrl.toString(), 307);
    response.cookies.set('google_oauth_state', state, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 10, // 10 minutes
      path: '/',
    });
    response.cookies.set('google_oauth_redirect', requestedRedirect, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 10,
      path: '/',
    });
    return response;
  } catch (err: any) {
    console.error('[Google OAuth] Login initiation error:', err);
    const redirectUrl = `${origin}/login?error=google_auth_failed&redirect=${encodeURIComponent(requestedRedirect)}&message=${encodeURIComponent(err?.message || 'Authentication failed')}`;
    return NextResponse.redirect(redirectUrl, 307);
  }
}

