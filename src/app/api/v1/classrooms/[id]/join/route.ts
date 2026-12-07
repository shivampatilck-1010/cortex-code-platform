import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required. Please log in to join a classroom.' }, { status: 401 });
    }
    const rawBody = await req.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {};
    const rawJoinCode = body.joincode ?? body.joinCode ?? body.code;
    const joincode = typeof rawJoinCode === 'string' ? rawJoinCode.trim() : '';

    let classroom = await classroomDb.getClassroom(id);
    if (!classroom && joincode) {
      classroom = await classroomDb.getClassroomByJoinCode(joincode);
    }

    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found. Please check the code and try again.' }, { status: 404 });
    }

    if (classroom.status === 'archived') {
      return NextResponse.json({ error: 'This classroom has been archived and is not accepting new members.' }, { status: 400 });
    }

    if (!classroom.joinEnabled) {
      return NextResponse.json({ error: 'Joining is currently disabled for this classroom by the instructor.' }, { status: 400 });
    }

    if (joincode && (classroom.joincode || '').toUpperCase() !== joincode.toUpperCase()) {
      return NextResponse.json({ error: 'Invalid class code. Please check with your instructor.' }, { status: 400 });
    }

    // Check if user is already an active member or currently suspended
    const existing = await classroomDb.getMember(classroom.id, user.id);
    if (existing && existing.status === 'suspended') {
      const isExpired = existing.suspensionExpiresAt && Date.now() >= existing.suspensionExpiresAt;
      if (!isExpired) {
        return NextResponse.json({ error: 'Your access to this classroom is currently suspended.' }, { status: 403 });
      }
    }
    if (existing && existing.status === 'active') {
      return NextResponse.json({
        error: 'You are already an active member of this classroom.',
        alreadyMember: true,
        classroomId: classroom.id,
      }, { status: 400 });
    }

    // Add or reactivate member
    const member = await classroomDb.addMember({
      id: existing ? existing.id : `mem_${classroom.id}_${user.id}`,
      classroomId: classroom.id,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      role: user.role === 'teacher' ? 'teacher' : 'student',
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
      classroom,
      member,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to join classroom' }, { status: 500 });
  }
}
