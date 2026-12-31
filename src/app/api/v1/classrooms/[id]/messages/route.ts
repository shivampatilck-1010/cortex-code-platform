import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { ClassroomMessage, ClassroomMemberRole } from '@/lib/classroom/models';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { getEnv } from '@/lib/env';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }

    const user = auth.context?.user || (await ClassroomAuth.getCurrentUser(req));
    const isTeacher = Boolean(auth.context?.isTeacher);
    const url = new URL(req.url);
    const parsedLimit = Number(url.searchParams.get('limit') || '100');
    const limit = Number.isFinite(parsedLimit) ? Math.min(500, Math.max(1, Math.floor(parsedLimit))) : 100;

    const messages = await classroomDb.listMessages(id, user.id, isTeacher, limit);
    return NextResponse.json({ messages });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get messages' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);

    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }

    const classroom = await classroomDb.getClassroom(id);
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (classroom.status === 'archived') {
      return NextResponse.json({ error: 'Archived classrooms are read-only.' }, { status: 409 });
    }

    const user = auth.context?.user || (await ClassroomAuth.getCurrentUser(req));
    const isTeacher = Boolean(auth.context?.isTeacher);

    // Enforce classroom settings
    if (!isTeacher && classroom.settings?.allowStudentPosting === false) {
      return NextResponse.json({ error: 'Student messaging is currently disabled by the instructor.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { id: clientMsgId, content, recipientType, recipientId } = body;

    if (typeof content !== 'string' || !content.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }
    if (content.length > 8000) {
      return NextResponse.json({ error: 'Message exceeds maximum 8000 character length' }, { status: 400 });
    }

    // Enforce announcement role restriction and verify DM recipient membership
    if (recipientType === 'announcement' && !isTeacher) {
      return NextResponse.json(
        { error: 'Only teachers or admins may send classroom announcements.' },
        { status: 403 }
      );
    }

    if (recipientType === 'direct') {
      if (!recipientId) {
        return NextResponse.json({ error: 'Direct message requires a recipientId.' }, { status: 400 });
      }
      const recipientMember = await classroomDb.getMember(id, recipientId);
      if (!recipientMember) {
        return NextResponse.json({ error: 'Recipient is not a member of this classroom.' }, { status: 404 });
      }
      if (!isTeacher && classroom.settings?.allowStudentMessaging === false && recipientMember.role === 'student') {
        return NextResponse.json({ error: 'Direct messaging between students is disabled.' }, { status: 403 });
      }
    }

    const member = await classroomDb.getMember(id, user.id);
    const role: ClassroomMemberRole =
      (member?.role as ClassroomMemberRole) || (isTeacher ? 'teacher' : 'student');

    const safeClientId =
      typeof clientMsgId === 'string' && /^msg_[a-zA-Z0-9_]{6,48}$/.test(clientMsgId)
        ? clientMsgId
        : null;

    const message: ClassroomMessage = {
      id: safeClientId || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      classroomId: id,
      senderId: user.id,
      senderName: user.name,
      senderRole: role,
      recipientType: recipientType === 'direct' ? 'direct' : (recipientType === 'teacher' ? 'teacher' : (recipientType === 'announcement' ? 'announcement' : 'class')),
      recipientId: recipientId || undefined,
      content: content.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await classroomDb.createMessage(message);

    // Broadcast message.created to Durable Object (Cloudflare Workers) and Node fallback
    const normClassroomId = id.toUpperCase().trim();
    const eventId = `evt_msg_${message.id}`;
    let broadcastedViaDo = false;

    try {
      const env = getEnv();
      if (env?.CLASSROOM_ROOM_DO) {
        const doId = env.CLASSROOM_ROOM_DO.idFromName(normClassroomId);
        const stub = env.CLASSROOM_ROOM_DO.get(doId);
        const internalAuth = ClassroomAuth.createInternalAuthToken({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          classroomId: normClassroomId,
        });
        const doRes = await stub.fetch('https://internal/broadcast', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cortex-internal-auth': internalAuth,
          },
          body: JSON.stringify({
            type: 'broadcast',
            id: eventId,
            classroomId: normClassroomId,
            eventType: 'message.created',
            actor: { id: user.id, name: user.name },
            payload: { message },
          }),
        });
        broadcastedViaDo = doRes.ok;
      }
    } catch {
      // Non-Cloudflare runtime falls through to local RealtimeCoordinator
    }

    if (!broadcastedViaDo) {
      realtimeCoordinator
        .broadcast(
          normClassroomId,
          'message.created',
          { message },
          { id: user.id, name: user.name },
          eventId
        )
        .catch(() => {});
    }

    return NextResponse.json({ success: true, message });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to send message' }, { status: 500 });
  }
}
