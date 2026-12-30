import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function POST(req: NextRequest) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }

    // CSRF: Validate Content-Type to reject cross-origin form posts
    const ct = req.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return NextResponse.json({ error: 'Invalid Content-Type. Expected application/json.' }, { status: 415 });
    }

    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required. Please log in to join a classroom.' }, { status: 401 });
    }
    if (user.isGuest || user.id.startsWith('guest_')) {
      return NextResponse.json({ error: 'Guest users cannot enroll in classrooms. Please sign in.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
    const rawCode = body.joinCode ?? body.code ?? body.joincode;

    if (!rawCode || typeof rawCode !== 'string' || !rawCode.trim()) {
      return NextResponse.json({ error: 'Please enter a valid class join code.' }, { status: 400 });
    }

    const normalizedJoinCode = rawCode.trim().toUpperCase();
    const classroom = await classroomDb.getClassroomByJoinCode(normalizedJoinCode);

    if (!classroom || (classroom.joincode || '').trim().toUpperCase() !== normalizedJoinCode) {
      return NextResponse.json({ error: 'Classroom not found or invalid join code.' }, { status: 404 });
    }

    if (classroom.status === 'archived') {
      return NextResponse.json({ error: 'This classroom has been archived and is no longer accepting new members.' }, { status: 400 });
    }

    if (!classroom.joinEnabled) {
      return NextResponse.json({ error: 'Joining is currently disabled for this classroom by the instructor.' }, { status: 400 });
    }

    // Check if user is already an active member or currently suspended
    const existing = await classroomDb.getMember(classroom.id, user.id);
    if (existing && existing.status === 'suspended') {
      const isExpired = existing.suspensionExpiresAt && Date.now() >= existing.suspensionExpiresAt;
      if (!isExpired) {
        return NextResponse.json({ error: 'Your access to this classroom is currently suspended.' }, { status: 403 });
      }
    }
    const enrolledRole = classroom.teacherId === user.id ? 'teacher' : 'student';
    const isOwnerOrAdmin = enrolledRole === 'teacher' || user.role === 'admin';
    const safeClassroom = isOwnerOrAdmin ? classroom : { ...classroom, joincode: undefined };

    if (existing && existing.status === 'active') {
      return NextResponse.json({
        success: true,
        message: 'You are already an active member of this classroom.',
        alreadyMember: true,
        classroomId: classroom.id,
        classroom: safeClassroom,
      }, { status: 200 });
    }

    // Add or reactivate member (never elevate self-joiners to teacher unless they own the classroom)
    const member = await classroomDb.addMember({
      id: existing ? existing.id : `mem_${classroom.id}_${user.id}`,
      classroomId: classroom.id,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      role: enrolledRole,
      status: 'active',
      isOnline: true,
      joinedAt: existing ? existing.joinedAt : Date.now(),
      lastActiveAt: Date.now(),
    });

    // Notify instructor
    await classroomDb.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId: classroom.teacherId,
      classroomId: classroom.id,
      type: 'enrollment',
      title: 'New Student Joined',
      message: `${user.name} joined ${classroom.name}.`,
      createdAt: Date.now(),
    });

    // Broadcast student.joined
    realtimeCoordinator.broadcast(
      classroom.id,
      'student.joined',
      {
        userId: user.id,
        userName: user.name,
        role: member.role,
        onlineCount: realtimeCoordinator.getOnlineCount(classroom.id),
      },
      { id: user.id, name: user.name }
    );

    return NextResponse.json({
      success: true,
      classroom: safeClassroom,
      member,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to join classroom' }, { status: 500 });
  }
}
