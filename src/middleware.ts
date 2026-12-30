import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { sanitizeRedirectPath } from '@/lib/env';

const PROTECTED_PREFIXES = ['/classroom', '/dashboard', '/admin'];

function withNoIndexHeader(response: NextResponse): NextResponse {
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return withNoIndexHeader(NextResponse.next());
  }

  // Allow token-based assessment launches or live guest sessions
  const hasToken =
    request.nextUrl.searchParams.has('token') ||
    request.nextUrl.searchParams.has('launchToken') ||
    request.nextUrl.searchParams.has('sebToken');
  const isLiveGuestRoom = pathname.includes('/live/');

  if (hasToken || isLiveGuestRoom) {
    return withNoIndexHeader(NextResponse.next());
  }

  // Validate session cookie presence
  const sessionCookie = request.cookies.get('cortex_session')?.value;
  if (!sessionCookie || !sessionCookie.trim()) {
    const redirectUrl = new URL('/login', request.url);
    redirectUrl.searchParams.set('redirect', sanitizeRedirectPath(pathname + search));
    return withNoIndexHeader(NextResponse.redirect(redirectUrl, 307));
  }

  return withNoIndexHeader(NextResponse.next());
}

export const config = {
  matcher: [
    '/classroom',
    '/classroom/:path*',
    '/dashboard',
    '/dashboard/:path*',
    '/admin',
    '/admin/:path*',
    '/files',
    '/files/:path*',
    '/lockdown/workspace',
    '/lockdown/workspace/:path*',
    '/room',
    '/room/:path*',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
  ],
};
