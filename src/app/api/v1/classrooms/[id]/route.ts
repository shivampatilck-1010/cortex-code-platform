import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { sanitizeClassroomSettings, verifySameOriginRequest } from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : auth.error?.includes('not found') ? 404 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }

    const classroom = await classroomDb.getClassroom(id);
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    const members = await classroomDb.listMembers(id);
    const announcements = await classroomDb.listAnnouncements(id);
    const canSeeJoinCode = Boolean(auth.context?.isTeacher || auth.context?.isAdmin);
    const safeClassroom = canSeeJoinCode ? classroom : { ...classroom, joincode: undefined };

    return NextResponse.json({
      classroom: safeClassroom,
      memberCount: members.length,
      announcementCount: announcements.length,
      currentRole: auth.context?.isTeacher ? 'teacher' : (auth.context?.membership?.role || 'student'),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to fetch classroom' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Only teachers can modify classroom settings.' }, { status });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const existing = await classroomDb.getClassroom(id);
    if (!existing) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    if (body.action === 'restore') {
      const restored = await classroomDb.restoreClassroom(id);
      if (!restored) {
        return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
      }
      const user = auth.context?.user;
      realtimeCoordinator.broadcast(
        id,
        'classroom.restored',
        { classroomId: id, classroom: restored },
        { id: user?.id || 'unknown', name: user?.name || 'User' }
      );
      return NextResponse.json({ success: true, classroom: restored });
    }

    const updates: any = {};
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return NextResponse.json({ error: 'Classroom name cannot be empty' }, { status: 400 });
      }
      updates.name = body.name.trim();
    }
    if (body.subject !== undefined && typeof body.subject === 'string') updates.subject = body.subject.trim();
    if (body.description !== undefined && typeof body.description === 'string') updates.description = body.description.trim();
    if (body.courseCode !== undefined && typeof body.courseCode === 'string') updates.courseCode = body.courseCode.trim();
    if (body.academicYear !== undefined && typeof body.academicYear === 'string') updates.academicYear = body.academicYear.trim();
    if (body.section !== undefined && typeof body.section === 'string') updates.section = body.section.trim();
    if (body.joinEnabled !== undefined) updates.joinEnabled = Boolean(body.joinEnabled);

    if (body.settings !== undefined && body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
      updates.settings = sanitizeClassroomSettings(body.settings, existing.settings);
    }

    const updated = await classroomDb.updateClassroom(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Failed to update classroom' }, { status: 500 });
    }

    const user = auth.context?.user;
    realtimeCoordinator.broadcast(
      id,
      'classroom.updated',
      { classroom: updated },
      { id: user?.id || 'unknown', name: user?.name || 'User' }
    );

    return NextResponse.json({ success: true, classroom: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update classroom' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Only instructors can modify a classroom.' }, { status });
    }

    const isPermanent = req.nextUrl.searchParams.get('permanent') === 'true';
    const user = auth.context?.user;

    if (isPermanent) {
      const deleted = await classroomDb.deleteClassroom(id);
      if (!deleted) {
        return NextResponse.json({ error: 'Classroom not found or could not be deleted' }, { status: 404 });
      }
      
      realtimeCoordinator.broadcast(
        id,
        'classroom.deleted',
        { classroomId: id },
        { id: user?.id || 'unknown', name: user?.name || 'Teacher' }
      );
      
      return NextResponse.json({ success: true, deleted: true });
    } else {
      const archived = await classroomDb.archiveClassroom(id);
      if (!archived) {
        return NextResponse.json({ error: 'Classroom not found or already archived' }, { status: 404 });
      }

      realtimeCoordinator.broadcast(
        id,
        'classroom.archived',
        { classroomId: id, archivedAt: archived.archivedAt },
        { id: user?.id || 'unknown', name: user?.name || 'Teacher' }
      );

      return NextResponse.json({ success: true, classroom: archived });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to archive/delete classroom' }, { status: 500 });
  }
}
