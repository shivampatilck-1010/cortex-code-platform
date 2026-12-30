import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { TeamFormationMode, TeamJoiningPolicy, TeamThemePolicy } from '@/lib/classroom/models';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id } = await params;
    const cid = id.toUpperCase().trim();

    const membership = await ClassroomAuth.verifyClassroomMembership(user, cid);
    if (!membership.authorized) {
      return NextResponse.json({ error: 'Access denied: not an active member of this classroom' }, { status: 403 });
    }

    const settings = await classroomDb.getTeamSettings(cid);
    return NextResponse.json({ success: true, settings });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get team settings' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id } = await params;
    const cid = id.toUpperCase().trim();

    const membership = await ClassroomAuth.verifyClassroomMembership(user, cid);
    if (!membership.authorized || (user.role !== 'admin' && membership.role !== 'teacher')) {
      return NextResponse.json({ error: 'Forbidden: Only instructors can configure team settings.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const currentSettings = await classroomDb.getTeamSettings(cid);
    const updates: any = {};

    const formationMode = body.formationMode ?? body.formation_mode;
    // Validate formationMode
    if (formationMode !== undefined) {
      const validModes: TeamFormationMode[] = ['teacher_controlled', 'teacher_created_student_selected', 'student_created'];
      if (!validModes.includes(formationMode)) {
        return NextResponse.json({ error: `Invalid formation mode: ${formationMode}` }, { status: 400 });
      }
      updates.formationMode = formationMode;
    }

    const joiningPolicy = body.joiningPolicy ?? body.joining_policy;
    // Validate joiningPolicy
    if (joiningPolicy !== undefined) {
      const validPolicies: TeamJoiningPolicy[] = ['direct', 'approval_required'];
      if (!validPolicies.includes(joiningPolicy)) {
        return NextResponse.json({ error: `Invalid joining policy: ${joiningPolicy}` }, { status: 400 });
      }
      updates.joiningPolicy = joiningPolicy;
    }

    // Validate minTeamSize & maxTeamSize against both request values and persisted settings
    const rawMin = body.minTeamSize ?? body.min_team_size;
    const rawMax = body.maxTeamSize ?? body.max_team_size;
    const minSize = rawMin !== undefined ? Number(rawMin) : undefined;
    const maxSize = rawMax !== undefined ? Number(rawMax) : undefined;

    if (minSize !== undefined) {
      if (!Number.isFinite(minSize) || minSize < 1 || minSize > 50) {
        return NextResponse.json({ error: 'Minimum team size must be between 1 and 50' }, { status: 400 });
      }
      updates.minTeamSize = Math.floor(minSize);
    }
    if (maxSize !== undefined) {
      if (!Number.isFinite(maxSize) || maxSize < 1 || maxSize > 50) {
        return NextResponse.json({ error: 'Maximum team size must be between 1 and 50' }, { status: 400 });
      }
      updates.maxTeamSize = Math.floor(maxSize);
    }

    const effectiveMin = updates.minTeamSize ?? currentSettings.minTeamSize ?? 1;
    const effectiveMax = updates.maxTeamSize ?? currentSettings.maxTeamSize ?? 6;
    if (effectiveMax < effectiveMin) {
      return NextResponse.json({ error: 'Maximum team size cannot be smaller than minimum team size' }, { status: 400 });
    }

    const themePolicy = body.themePolicy ?? body.theme_policy;
    // Validate themePolicy
    if (themePolicy !== undefined) {
      const validThemePolicies: TeamThemePolicy[] = ['teacher_controlled', 'team_leader', 'approval_required'];
      if (!validThemePolicies.includes(themePolicy)) {
        return NextResponse.json({ error: `Invalid theme policy: ${themePolicy}` }, { status: 400 });
      }
      updates.themePolicy = themePolicy;
    }

    const allowMultiple = body.allowMultipleTeams ?? body.allow_multiple_teams;
    const membershipLocked = body.membershipLocked ?? body.membership_locked;
    const creationDeadline = body.creationDeadline ?? body.creation_deadline;
    const joiningDeadline = body.joiningDeadline ?? body.joining_deadline;
    if (allowMultiple !== undefined) updates.allowMultipleTeams = Boolean(allowMultiple);
    if (membershipLocked !== undefined) updates.membershipLocked = Boolean(membershipLocked);
    if (creationDeadline !== undefined) updates.creationDeadline = creationDeadline;
    if (joiningDeadline !== undefined) updates.joiningDeadline = joiningDeadline;

    const saved = await classroomDb.updateTeamSettings(cid, updates);

    return NextResponse.json({ success: true, settings: saved });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update team settings' }, { status: 500 });
  }
}
