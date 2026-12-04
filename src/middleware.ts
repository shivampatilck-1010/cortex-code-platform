import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/classroom', '/dashboard', '/admin'];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  // Allow token-based assessment launches or live guest sessions
  const hasToken =
    request.nextUrl.searchParams.has('token') ||
    request.nextUrl.searchParams.has('launchToken') ||
    request.nextUrl.searchParams.has('sebToken');
  const isLiveGuestRoom = pathname.includes('/live/');

  if (hasToken || isLiveGuestRoom) {
    return NextResponse.next();
  }

  // Validate session cookie presence
  const sessionCookie = request.cookies.get('cortex_session')?.value;
  if (!sessionCookie || !sessionCookie.trim()) {
    const redirectUrl = new URL('/login', request.url);
    const cleanParams = new URLSearchParams(search);
    cleanParams.delete('_rsc');

    let targetPath = pathname;
    const legacyMatch = pathname.match(/^\/classroom\/([^/]+)\/?$/i);
    if (legacyMatch && legacyMatch[1]) {
      const seg = decodeURIComponent(legacyMatch[1]);
      if (seg.toLowerCase() === 'teams') {
        targetPath = '/classroom';
        if (!cleanParams.has('tab')) cleanParams.set('tab', 'teams');
      } else if (!cleanParams.has('assignmentId') && !cleanParams.has('asgId')) {
        targetPath = '/classroom';
        if (!cleanParams.has('classroomId') && !cleanParams.has('roomId')) {
          cleanParams.set('classroomId', seg);
        }
      }
    }

    const cleanQs = cleanParams.toString();
    redirectUrl.searchParams.set('redirect', cleanQs ? `${targetPath}?${cleanQs}` : targetPath);
    return NextResponse.redirect(redirectUrl, 307);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/classroom',
    '/classroom/:path*',
    '/dashboard',
    '/dashboard/:path*',
    '/admin',
    '/admin/:path*',
  ],
};
