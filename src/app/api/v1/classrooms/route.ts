import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { Classroom } from '@/lib/classroom/models';
import { sanitizeClassroomSettings, verifySameOriginRequest } from '@/lib/classroom/security';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    if (user.isGuest || user.id.startsWith('guest_')) {
      return NextResponse.json({ error: 'Guest users cannot list enrolled classrooms' }, { status: 403 });
    }
    const rawClassrooms = await classroomDb.listClassroomsForUser(user.id);
    const classrooms = rawClassrooms.map((c) =>
      user.role === 'admin' || c.teacherId === user.id ? c : { ...c, joincode: undefined }
    );
    return NextResponse.json({ classrooms });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list classrooms' }, { status: 500 });
  }
}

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
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    if (user.role !== 'teacher' && user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Only teachers or administrators can create classrooms.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
    const { name, subject, description, settings } = body;

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Classroom name is required' }, { status: 400 });
    }

    const classroomId = `CLS_${crypto.randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`;
    const joinCode = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

    const newClassroom: Classroom = {
      id: classroomId,
      name: name.trim(),
      coursecode: typeof body.coursecode === 'string' && body.coursecode.trim()
        ? body.coursecode.trim()
        : typeof body.code === 'string' && body.code.trim()
          ? body.code.trim()
          : 'CS-NEW',
      academicYear: typeof body.academicYear === 'string' && body.academicYear.trim() ? body.academicYear.trim() : '2024-2025',
      section: typeof body.section === 'string' && body.section.trim() ? body.section.trim() : 'Sec 01',
      subject: typeof subject === 'string' && subject.trim() ? subject.trim() : 'Computer Science',
      description: typeof description === 'string' ? description.trim() : '',
      teacherId: user.id,
      teacherName: user.name,
      joincode: joinCode,
      joinEnabled: true,
      status: 'active',
      settings: sanitizeClassroomSettings(settings) as any,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await classroomDb.createClassroom(newClassroom);

    // Register teacher as member
    await classroomDb.addMember({
      id: `mem_${classroomId}_${user.id}`,
      classroomId,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      role: 'teacher',
      status: 'active',
      isOnline: true,
      joinedAt: Date.now(),
      lastActiveAt: Date.now(),
    });

    realtimeCoordinator.broadcast(
      classroomId,
      'classroom.updated',
      { classroom: newClassroom },
      { id: user.id, name: user.name }
    );

    return NextResponse.json({ success: true, classroom: newClassroom });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create classroom' }, { status: 500 });
  }
}

