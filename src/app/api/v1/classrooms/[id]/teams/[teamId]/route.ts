import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; teamId: string }> }
) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id, teamId } = await params;
    const cid = id.toUpperCase().trim();

    const membership = await ClassroomAuth.verifyClassroomMembership(user, cid);
    if (!membership.authorized) {
      return NextResponse.json({ error: 'Access denied: not an active member of this classroom' }, { status: 403 });
    }

    const team = await classroomDb.getTeam(teamId);
    if (!team || team.classroomId !== cid) {
      return NextResponse.json({ error: 'Team not found in this classroom' }, { status: 404 });
    }

    const activity = await classroomDb.listProjectActivity(cid, teamId, 20);
    return NextResponse.json({ success: true, team, activity });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get team' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; teamId: string }> }
) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id, teamId } = await params;
    const cid = id.toUpperCase().trim();

    const membership = await ClassroomAuth.verifyClassroomMembership(user, cid);
    if (!membership.authorized) {
      return NextResponse.json({ error: 'Access denied: not an active member of this classroom' }, { status: 403 });
    }

    const team = await classroomDb.getTeam(teamId);
    if (!team || team.classroomId !== cid) {
      return NextResponse.json({ error: 'Team not found in this classroom' }, { status: 404 });
    }

    const isTeacherOrAdmin = user.role === 'admin' || membership.role === 'teacher';
    const isLeader = team.members?.some((m) => m.userId === user.id && m.teamRole === 'leader');

    if (!isTeacherOrAdmin && !isLeader) {
      return NextResponse.json({ error: 'Forbidden: Only instructors or team leaders can edit team details.' }, { status: 403 });
    }

    if (team.isLocked && !isTeacherOrAdmin) {
      return NextResponse.json({ error: 'Forbidden: Team is locked by the instructor.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const updates: any = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return NextResponse.json({ error: 'Team name cannot be empty' }, { status: 400 });
      }
      updates.name = body.name.trim();
    }
    const rawProjectTitle = body.projectTitle ?? body.project_title;
    if (rawProjectTitle !== undefined && typeof rawProjectTitle === 'string') {
      updates.projectTitle = rawProjectTitle.trim();
    }
    if (body.description !== undefined && typeof body.description === 'string') {
      updates.description = body.description.trim();
    }

    // Teacher-only fields
    const rawIsLocked = body.isLocked ?? body.is_locked;
    if (isTeacherOrAdmin) {
      if (body.status !== undefined) {
        const VALID_STATUSES = ['forming', 'active', 'archived'];
        if (!VALID_STATUSES.includes(body.status)) {
          return NextResponse.json({ error: 'Invalid team status' }, { status: 400 });
        }
        updates.status = body.status;
      }
      if (rawIsLocked !== undefined) updates.isLocked = Boolean(rawIsLocked);
    }

    const updated = await classroomDb.updateTeam(teamId, updates);

    // Record activity
    if (updates.name && updates.name !== team.name) {
      await classroomDb.recordProjectActivity({
        classroomId: cid,
        teamId,
        actorUserId: user.id,
        actorName: user.name,
        eventType: 'team.renamed',
        details: { oldName: team.name, newName: updates.name },
      });
    }

    if (rawIsLocked !== undefined && Boolean(rawIsLocked) !== Boolean(team.isLocked)) {
      await classroomDb.recordProjectActivity({
        classroomId: cid,
        teamId,
        actorUserId: user.id,
        actorName: user.name,
        eventType: Boolean(rawIsLocked) ? 'membership.locked' : 'membership.unlocked',
        details: { isLocked: Boolean(rawIsLocked) },
      });
    }

    return NextResponse.json({
      success: true,
      team: updated ? { ...updated, is_locked: Boolean(updated.isLocked) } : updated,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update team' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; teamId: string }> }
) {
  return PATCH(req, ctx);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; teamId: string }> }
) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id, teamId } = await params;
    const cid = id.toUpperCase().trim();

    const membership = await ClassroomAuth.verifyClassroomMembership(user, cid);
    if (!membership.authorized || (user.role !== 'admin' && membership.role !== 'teacher')) {
      return NextResponse.json({ error: 'Forbidden: Only instructors can delete or archive teams.' }, { status: 403 });
    }

    const team = await classroomDb.getTeam(teamId);
    if (!team || team.classroomId !== cid) {
      return NextResponse.json({ error: 'Team not found in this classroom' }, { status: 404 });
    }

    // Safe deletion / archive
    await classroomDb.archiveTeam(teamId);

    await classroomDb.recordProjectActivity({
      classroomId: cid,
      teamId,
      actorUserId: user.id,
      actorName: user.name,
      eventType: 'status.changed',
      details: { status: 'archived', teamName: team.name },
    });

    return NextResponse.json({ success: true, message: `Team '${team.name}' archived successfully.` });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete team' }, { status: 500 });
  }
}
