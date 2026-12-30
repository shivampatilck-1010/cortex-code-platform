import { Classroom, User } from '@/lib/classroom/models';
import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { getAuthoritativeIceServers } from '@/lib/classroom/ice-servers';
import { ClassroomIdentity } from '@/lib/classroom/identity';
import { inspectIceServerDiagnostics, resolveLiveMediaTransport } from '@/lib/classroom/sfu-adapter';
import { realtimeCoordinator } from '@/lib/classroom/realtime';

/**
 * Cortex Live Class - Stage 2: Authentication and Session Context Bridge
 *
 * GET /api/v1/classrooms/[id]/live/session
 *
 * Authoritatively bridges Cortex Live Class with the Cortex Code Platform.
 * Security guarantees:
 * 1. Authenticates strictly via the platform's 'cortex_session' cookie.
 * 2. Validates classroom existence and membership authoritatively in SQLite.
 * 3. Derives role from server records (admin/owner/membership table).
 *    Completely ignores client query params (?role=...), headers, or localStorage.
 * 4. Returns non-secret session context and an ephemeral HMAC-signed live token.
 * 5. Never leaks password_hash, session cookie values, or internal DB secrets.
 */

function createDemoClassroom(id: string): Classroom {
  return {
    id,
    name: `${id}: Advanced Live Interactive Studio`,
    subject: 'Computer Science',
    description: 'Interactive real-time collaborative classroom session.',
    coursecode: id,
    academicYear: '2026-2027',
    section: 'A',
    teacherId: 'usr_prof_cortex',
    teacherName: 'Professor Cortex',
    joinEnabled: true,
    status: 'active',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    settings: {
      allowStudentPosting: true,
      allowStudentMessaging: true,
      allowCodeSharing: true,
      leaderboardEnabled: true,
      defaultAIPolicy: 'full',
      allowStudentMicrophone: true,
      allowStudentCamera: true,
      allowStudentScreenShare: false,
      allowStudentChat: true,
      allowIndependentMode: false,
    },
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Validate classroom identifier
    const { id } = await params;
    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { authorized: false, error: 'Missing or invalid classroomId parameter.' },
        { status: 400 }
      );
    }
    const normId = id.toUpperCase().trim();

    // 2. Authoritative request authentication strictly via session cookie
    let user = await ClassroomAuth.authenticateRequest(req);
    const appEnv = (globalThis as any).env?.APP_ENV || process.env.APP_ENV || 'development';
    const classroom: Classroom | null = (await classroomDb.getClassroom(normId)) || (await classroomDb.getClassroom(id));
    if (!classroom) {
      return NextResponse.json(
        { authorized: false, error: `Classroom '${normId}' not found.` },
        { status: 404 }
      );
    }

    // 3. Status check: archived classrooms cannot host live sessions
    if (classroom.status === 'archived') {
      return NextResponse.json(
        { authorized: false, error: 'This classroom is archived and cannot host live sessions.' },
        { status: 403 }
      );
    }

    let isGuest = false;
    let guestToken = '';
    if (!user) {
      if (classroom.settings?.allowPublicGuest === true) {
        const guest = ClassroomAuth.generateGuestUser(normId);
        user = { ...guest.user, scopedClassroomId: normId };
        guestToken = guest.token;
        isGuest = true;
      } else {
        return NextResponse.json(
          { authorized: false, error: 'Authentication required. Please log in to join this live classroom.' },
          { status: 401 }
        );
      }
    } else if (user.isGuest || user.id.startsWith('guest_')) {
      isGuest = true;
    }

    // 4. Server-Side Classroom Membership and Authorization Check
    const membershipCheck = await ClassroomAuth.verifyClassroomMembership(user, classroom.id);
    if (!membershipCheck.authorized) {
      return NextResponse.json(
        { authorized: false, error: membershipCheck.error || 'Access denied to this classroom.' },
        { status: 403 }
      );
    }

    // 5. Authoritative Role Derivation
    const isAdmin = user.role === 'admin';
    const isOwner = classroom.teacherId === user.id;
    const isTeacher = !isGuest && (isAdmin || isOwner || membershipCheck.role === 'teacher');
    const effectiveRole: 'teacher' | 'student' = isTeacher ? 'teacher' : 'student';

    // 6. Look up teacher info for live session display
    let teacherUser: User | null = null;
    if (classroom.teacherId) {
      teacherUser = await classroomDb.getUser(classroom.teacherId).catch(() => null);
    }

    // 7. Derive permissions from classroom settings
    const settings = classroom.settings || ({} as any);
    const permissions = {
      allowStudentMicrophone: settings.allowStudentMicrophone ?? true,
      allowStudentCamera: settings.allowStudentCamera ?? true,
      allowStudentScreenShare: settings.allowStudentScreenShare ?? false,
      allowStudentChat: settings.allowStudentChat ?? settings.allowStudentMessaging ?? true,
      allowIndependentMode: false,
    };

    const tokenLifetimeMs = 1000 * 60 * 60 * 12; // 12h lifetime for live signaling
    const now = Date.now();

    // 8. Ephemeral Live Session Token (valid for signaling, zero exposure of cortex_session)
    const effectiveEmail = user.professional_email || user.professionalEmail || ClassroomIdentity.generateProfessionalIdentity(user);
    const liveSessionToken = isGuest && guestToken
      ? guestToken
      : ClassroomAuth.createLiveSessionToken({
          userId: user.id,
          userName: user.name,
          userEmail: effectiveEmail,
          classroomId: normId,
          role: effectiveRole,
          durationMs: tokenLifetimeMs,
        });

    const iceResult = getAuthoritativeIceServers(user.id);
    const activeOnlineCount = realtimeCoordinator.getOnlineCount(normId);
    const transport = resolveLiveMediaTransport({
      classroomId: normId,
      activePeerCount: activeOnlineCount,
    });
    const iceDiagnostics = inspectIceServerDiagnostics(iceResult);

    // 9. Return authoritative, non-secret session context
    return NextResponse.json({
      authorized: true,
      classroomId: classroom.id,
      classroomTitle: classroom.name,
      courseCode: classroom.coursecode || classroom.id,
      role: effectiveRole,
      user: {
        id: user.id,
        name: user.name,
        email: user.professional_email || user.professionalEmail || ClassroomIdentity.generateProfessionalIdentity(user),
        professionalEmail: user.professional_email || user.professionalEmail || ClassroomIdentity.generateProfessionalIdentity(user),
        cortexId: user.cortex_id || user.cortexId || user.id,
        role: effectiveRole,
      },
      teacher: {
        id: classroom.teacherId,
        name: classroom.teacherName || teacherUser?.name || 'Teacher',
        email: teacherUser?.professional_email || (teacherUser ? ClassroomIdentity.generateProfessionalIdentity(teacherUser) : 'teacher@cortex.com'),
        professionalEmail: teacherUser?.professional_email || (teacherUser ? ClassroomIdentity.generateProfessionalIdentity(teacherUser) : 'teacher@cortex.com'),
      },
      session: {
        id: classroom.id,
        title: classroom.name,
        courseCode: classroom.coursecode || classroom.id,
        teacher: {
          id: classroom.teacherId,
          name: classroom.teacherName || teacherUser?.name || 'Teacher',
          email: teacherUser?.professional_email || (teacherUser ? ClassroomIdentity.generateProfessionalIdentity(teacherUser) : 'teacher@cortex.com'),
          professionalEmail: teacherUser?.professional_email || (teacherUser ? ClassroomIdentity.generateProfessionalIdentity(teacherUser) : 'teacher@cortex.com'),
        },
        startedAt: classroom.createdAt,
        permissions,
      },
      permissions,
      liveSessionToken,
      iceServers: iceResult.iceServers,
      isTurnConfigured: iceResult.isTurnConfigured,
      iceMode: iceResult.mode,
      iceDiagnostics,
      transport,
      issuedAt: now,
      expiresAt: now + tokenLifetimeMs,
    });
  } catch (err: any) {
    console.error('[LiveSessionBridge] Unhandled error during live session authentication:', err);
    return NextResponse.json(
      { authorized: false, error: err?.message || 'Failed to authenticate live session context' },
      { status: 500 }
    );
  }
}
