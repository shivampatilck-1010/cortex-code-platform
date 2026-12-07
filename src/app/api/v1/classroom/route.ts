import { NextRequest, NextResponse } from 'next/server';
import { ClassroomRoomManager } from '@/lib/classroom/room-manager';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { classroomDb } from '@/lib/classroom/db';

function buildUniqueParticipantEmail(name: string, participantId: string, domain: string): string {
  const handle =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '') || 'participant';
  const suffix =
    participantId
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(-6) || Math.random().toString(36).slice(2, 8);
  return `${handle}.${suffix}@${domain}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
    const { action, name, roomId, settings, existingId } = body;
    const authUser = await ClassroomAuth.authenticateRequest(req).catch(() => null);

    const host = req.headers.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    if (action === 'create') {
      if (!name || typeof name !== 'string' || !name.trim()) {
        return NextResponse.json({ error: 'Admin name is required to create a classroom.' }, { status: 400 });
      }

      const { room, adminParticipant } = ClassroomRoomManager.createRoom(name.trim(), settings);
      const inviteUrl = `${baseUrl}/classroom/${room.roomId}`;

      const creatorId = adminParticipant.id;
      const existingUser = await classroomDb.getUser(creatorId);
      const resolvedEmail =
        existingUser?.email ||
        buildUniqueParticipantEmail(adminParticipant.name, creatorId, 'cortex.edu');

      if (!existingUser) {
        await classroomDb.createUser({
          id: creatorId,
          name: adminParticipant.name,
          email: resolvedEmail,
          role: 'teacher',
          status: 'active',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }

      await classroomDb.createClassroom({
        id: room.roomId,
        name: typeof body.classroomName === 'string' && body.classroomName.trim() ? body.classroomName.trim() : `${name.trim()}'s Interactive Classroom`,
        subject: typeof body.subject === 'string' && body.subject.trim() ? body.subject.trim() : 'Computer Science & Algorithms',
        description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : 'Interactive collaborative coding lab with automated testing and live dual-workspace monitor.',
        courseCode: typeof body.courseCode === 'string' && body.courseCode.trim() ? body.courseCode.trim() : (room.roomId.split('-')[1] || 'CS-LAB'),
        academicYear: '2026-2027',
        section: typeof body.section === 'string' && body.section.trim() ? body.section.trim() : 'Sec 01',
        teacherId: creatorId,
        teacherName: existingUser?.name || adminParticipant.name,
        joinCode: room.roomId,
        joinEnabled: true,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        settings: {
          allowStudentPosting: true,
          allowStudentMessaging: true,
          allowCodeSharing: true,
          leaderboardEnabled: true,
          defaultAIPolicy: 'hints_only',
        },
      });

      await classroomDb.addMember({
        id: `mem_${room.roomId}_${creatorId}`,
        classroomId: room.roomId,
        userId: creatorId,
        userName: existingUser?.name || adminParticipant.name,
        userEmail: resolvedEmail,
        role: 'teacher',
        status: 'active',
        joinedAt: Date.now(),
        lastActiveAt: Date.now(),
        isOnline: true,
      });

      return NextResponse.json({
        success: true,
        roomId: room.roomId,
        participantId: adminParticipant.id,
        participantName: adminParticipant.name,
        role: adminParticipant.role,
        inviteUrl,
        room,
      });
    }

    if (action === 'join') {
      if (!roomId || typeof roomId !== 'string' || !roomId.trim()) {
        return NextResponse.json({ error: 'Room ID is required.' }, { status: 400 });
      }
      if (!name || typeof name !== 'string' || !name.trim()) {
        return NextResponse.json({ error: 'Participant name is required.' }, { status: 400 });
      }

      const normRoomId = roomId.trim().toUpperCase();
      const candidateId =
        typeof existingId === 'string' && existingId.trim()
          ? existingId.trim()
          : authUser?.id;

      const [dbClassroom, existingUser, existingMember] = await Promise.all([
        classroomDb.getClassroom(normRoomId),
        candidateId ? classroomDb.getUser(candidateId) : Promise.resolve(null),
        candidateId ? classroomDb.getMember(normRoomId, candidateId) : Promise.resolve(null),
      ]);

      if (existingMember?.status === 'suspended') {
        const expiresAt = existingMember.suspensionExpiresAt;
        const isExpired = expiresAt && Date.now() >= expiresAt;
        if (!isExpired) {
          return NextResponse.json({ error: 'Your access to this classroom is currently suspended.' }, { status: 403 });
        }
      }

      const existingRoom = ClassroomRoomManager.getRoom(normRoomId, false);
      const hasActiveAdmin = Boolean(
        existingRoom &&
        existingRoom.admin.id &&
        existingRoom.admin.name !== 'Classroom Host' &&
        existingRoom.participants[existingRoom.admin.id] &&
        existingRoom.participants[existingRoom.admin.id].role === 'admin'
      );

      const isDbTeacherForRoom = Boolean(
        dbClassroom &&
        candidateId &&
        (dbClassroom.teacherId === candidateId || existingMember?.role === 'teacher')
      );

      const requestedRole = body.role === 'admin' ? 'admin' : 'user';
      const effectiveRole: 'admin' | 'user' = isDbTeacherForRoom
        ? 'admin'
        : dbClassroom
          ? 'user'
          : requestedRole === 'admin' && !hasActiveAdmin
            ? 'admin'
            : 'user';

      const { room, participant } = ClassroomRoomManager.joinRoom(
        normRoomId,
        name.trim(),
        effectiveRole,
        candidateId
      );
      const inviteUrl = `${baseUrl}/classroom/${room.roomId}`;

      const fallbackEmail = buildUniqueParticipantEmail(
        participant.name,
        participant.id,
        'student.cortex.edu'
      );

      // Never overwrite an authenticated/existing account on live room join
      if (!existingUser) {
        await classroomDb.createUser({
          id: participant.id,
          name: participant.name,
          email: fallbackEmail,
          role: participant.role === 'admin' ? 'teacher' : 'student',
          status: 'active',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }

      if (dbClassroom) {
        if (existingMember) {
          await classroomDb.updateMemberPresence(room.roomId, participant.id, true);
        } else {
          await classroomDb.addMember({
            id: `mem_${room.roomId}_${participant.id}`,
            classroomId: room.roomId,
            userId: participant.id,
            userName: existingUser?.name || participant.name,
            userEmail: existingUser?.email || fallbackEmail,
            role:
              dbClassroom.teacherId === participant.id || participant.role === 'admin'
                ? 'teacher'
                : 'student',
            status: 'active',
            joinedAt: Date.now(),
            lastActiveAt: Date.now(),
            isOnline: true,
          });
        }
      }

      return NextResponse.json({
        success: true,
        roomId: room.roomId,
        participantId: participant.id,
        participantName: participant.name,
        role: participant.role,
        inviteUrl,
        room,
      });
    }

    return NextResponse.json({ error: 'Invalid action. Expected "create" or "join".' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Classroom request failed' }, { status: 400 });
  }
}
