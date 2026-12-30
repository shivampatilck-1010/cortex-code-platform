import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { ensureNodeWsServer } from '@/lib/classroom/node-ws-server';
import { LiveClassSession } from '@/lib/classroom/models';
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
    const session = await classroomDb.getActiveLiveSession(id);
    return NextResponse.json({ session });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get live session' }, { status: 500 });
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
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const classroom = await classroomDb.getClassroom(id);
    if (classroom?.status === 'archived') {
      return NextResponse.json({ error: 'Archived classrooms cannot run live coding sessions.' }, { status: 409 });
    }
    const isTeacher = Boolean(
      auth.context?.isAdmin ||
      auth.context?.isTeacher ||
      classroom?.teacherId === user.id ||
      auth.context?.membership?.role === 'teacher'
    );
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { action, title, topic, language, startercode, sharedcode, isBroadcastingCode } = body;

    // 1. Teacher starts live coding session
    if (action === 'start') {
      if (!isTeacher) {
        return NextResponse.json({ error: 'Only teachers can start a live coding session.' }, { status: 403 });
      }

      const resolvedStarter = typeof startercode === 'string' ? startercode : '// Write code together\n';
      const newSession: LiveClassSession = {
        id: `sess_${Date.now()}`,
        classroomId: id,
        teacherId: user.id,
        teacherName: user.name,
        title: typeof title === 'string' && title.trim() ? title.trim() : 'Interactive Code Lab',
        topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'Algorithm Exploration',
        language: typeof language === 'string' && language.trim() ? language.trim() : 'cpp',
        startercode: resolvedStarter,
        sharedcode: resolvedStarter,
        isBroadcastingCode: true,
        startedAt: Date.now(),
        durationMinutes: 90,
        status: 'active',
        activeStudentCount: realtimeCoordinator.getOnlineCount(id),
      };

      await classroomDb.createLiveSession(newSession);

      realtimeCoordinator.broadcast(
        id,
        'session.started',
        { session: newSession },
        { id: user.id, name: user.name }
      );

      return NextResponse.json({ success: true, session: newSession });
    }

    // 2. Broadcast live code updates
    if (action === 'update_code') {
      const activeSession = await classroomDb.getActiveLiveSession(id);
      if (!activeSession) {
        return NextResponse.json({ error: 'No active live session found' }, { status: 400 });
      }

      if (!isTeacher && !classroom?.settings?.allowCodeSharing) {
        return NextResponse.json({ error: 'Code sharing is not enabled for students.' }, { status: 403 });
      }
      if (sharedcode !== undefined && typeof sharedcode !== 'string') {
        return NextResponse.json({ error: 'sharedcode must be a string' }, { status: 400 });
      }

      await classroomDb.updateLiveSessionCode(
        activeSession.id,
        sharedcode ?? activeSession.sharedcode,
        isBroadcastingCode !== undefined ? Boolean(isBroadcastingCode) : activeSession.isBroadcastingCode
      );

      realtimeCoordinator.broadcast(
        id,
        'code.updated',
        {
          sharedcode,
          isBroadcastingCode,
          senderId: user.id,
          senderName: user.name,
          timestamp: Date.now(),
        },
        { id: user.id, name: user.name }
      );

      return NextResponse.json({ success: true });
    }

    // 3. End session
    if (action === 'end') {
      if (!isTeacher) {
        return NextResponse.json({ error: 'Only teachers can end the live session.' }, { status: 403 });
      }

      const activeSession = await classroomDb.getActiveLiveSession(id);
      if (activeSession) {
        await classroomDb.endLiveSession(activeSession.id);
        realtimeCoordinator.broadcast(
          id,
          'session.ended',
          { sessionId: activeSession.id },
          { id: user.id, name: user.name }
        );
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid session action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Live session action failed' }, { status: 500 });
  }
}
