import { NextRequest, NextResponse } from 'next/server';
import { ensureNodeWsServer, getNodeWsPort } from '@/lib/classroom/node-ws-server';
import { ClassroomAuth, AuthenticatedClassroomUser } from '@/lib/classroom/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const upgrade = req.headers.get('Upgrade');

  // 1. Authenticate request via session cookie OR signed liveSessionToken (for live links)
  let user = await ClassroomAuth.authenticateRequest(req);
  if (!user) {
    const token = req.nextUrl.searchParams.get('token') || req.nextUrl.searchParams.get('joinToken');
    if (token) {
      const verified = ClassroomAuth.verifyLiveSessionToken(token, { expectedClassroomId: id });
      if (verified) {
        const isGuestToken =
          verified.userId.startsWith('guest_') ||
          (verified.userEmail || '').endsWith('@guest.cortex.edu');
        if (!isGuestToken) {
          const { classroomDb } = await import('@/lib/classroom/db');
          const dbUser = await classroomDb.getUser(verified.userId);
          if (dbUser && dbUser.status === 'active') {
            user = { ...dbUser, scopedClassroomId: verified.classroomId };
          }
        } else {
          user = {
            id: verified.userId,
            name: verified.userName || 'Guest Student',
            email: verified.userEmail || `${verified.userId}@guest.cortex.edu`,
            isGuest: true,
            scopedClassroomId: verified.classroomId,
            role: 'student',
            status: 'active',
            createdAt: verified.issuedAt,
            updatedAt: verified.issuedAt,
          };
        }
      }
    }
  }
  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized', code: 'AUTH_REQUIRED', message: 'Authentication required. Please log in.' },
      { status: 401 }
    );
  }

  // 2. Always enforce server-side Classroom Membership, suspension, and guest opt-in status
  const membership = await ClassroomAuth.verifyClassroomMembership(user, id);
  if (!membership.authorized) {
    const isNotFound = membership.error?.toLowerCase().includes('not found');
    return NextResponse.json(
      {
        error: isNotFound ? 'Not Found' : 'Forbidden',
        code: isNotFound ? 'CLASSROOM_NOT_FOUND' : 'FORBIDDEN_NOT_MEMBER',
        message: membership.error || 'Access denied: not enrolled in classroom.',
      },
      { status: isNotFound ? 404 : 403 }
    );
  }

  // Cloudflare Workers Native WebSocket forwarding to Durable Object
  const runtimeEnv = (globalThis as unknown as { env?: { CLASSROOM_ROOM_DO?: DurableObjectNamespace } }).env;
  const classroomDo =
    runtimeEnv?.CLASSROOM_ROOM_DO ||
    (process.env as unknown as { CLASSROOM_ROOM_DO?: DurableObjectNamespace }).CLASSROOM_ROOM_DO;
  if (upgrade === 'websocket' && typeof classroomDo !== 'undefined') {
    const normalizedRoomId = id.toUpperCase().trim();
    const authContext: AuthenticatedClassroomUser = {
      userId: user.id,
      classroomId: normalizedRoomId,
      role: membership.role!,
      displayName: user.name,
      email: user.email,
      authenticatedAt: Date.now(),
    };
    const internalToken = ClassroomAuth.createInternalAuthToken(authContext);
    const cleanHeaders = new Headers(req.headers);
    cleanHeaders.set('x-cortex-internal-auth', internalToken);
    const internalReq = new Request(req.url, {
      method: req.method,
      headers: cleanHeaders,
    });

    const doId = classroomDo.idFromName(normalizedRoomId);
    const stub = classroomDo.get(doId);
    return stub.fetch(internalReq);
  }

  // Node.js Development & Production Environment
  if (typeof window === 'undefined') {
    await ensureNodeWsServer(3002);
  }

  const wsPort = getNodeWsPort() || 3002;

  return NextResponse.json({
    status: 'ws_ready',
    classroomId: id,
    port: wsPort,
    upgradeSupported: true,
    protocol: 'cortex-classroom-ws-v1',
    endpoint: `/api/v1/classrooms/${id}/ws`,
    user: {
      id: user.id,
      name: user.name,
      role: membership.role,
    },
  });
}
