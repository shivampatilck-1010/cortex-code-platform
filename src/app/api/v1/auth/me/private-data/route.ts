import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { classroomDb } from '@/lib/classroom/db';
import { arenaDb } from '@/lib/arena/db';
import { learningDb } from '@/lib/learning/db';
import { sanitizePlainObject } from '@/lib/auth/private-data';
import { readJsonBody, RequestBodyError } from '@/lib/http/safe-json';

export const runtime = 'nodejs';

/**
 * GET /api/v1/auth/me/private-data
 * Loads the authenticated user's cloud-persisted private settings, IDE state,
 * practice state, learn progress/lab code, classroom state, and decrypted secrets from D1.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
    }

    const [privateData, arenaSubs, learnRows] = await Promise.all([
      classroomDb.getUserPrivateData(user.id),
      arenaDb.listSubmissionsForUser(user.id).catch(() => []),
      learningDb.getProgress(user.id).catch(() => []),
    ]);

    const mergedProgressMap: Record<string, 'solved' | 'attempted'> = {
      ...(privateData.practiceState.progressMap || {}),
    };
    for (const sub of arenaSubs) {
      if (!sub?.challengeId) continue;
      if (sub.status === 'PASSED' && sub.score >= 70) {
        mergedProgressMap[sub.challengeId] = 'solved';
      } else if (!mergedProgressMap[sub.challengeId]) {
        mergedProgressMap[sub.challengeId] = 'attempted';
      }
    }

    const completedSet = new Set<string>(
      Array.isArray(privateData.learnState.completedItemIds)
        ? privateData.learnState.completedItemIds
        : []
    );
    const labCodeByLesson: Record<string, string> = {
      ...(privateData.learnState.labCodeByLesson || {}),
    };
    for (const row of learnRows as any[]) {
      if (row?.status === 'completed' && typeof row.lesson_id === 'string' && row.lesson_id.trim()) {
        completedSet.add(row.lesson_id.trim());
      }
      if (
        typeof row?.lesson_id === 'string' &&
        typeof row?.last_code === 'string' &&
        row.last_code.trim().length > 0 &&
        !labCodeByLesson[row.lesson_id]
      ) {
        labCodeByLesson[row.lesson_id] = row.last_code;
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        cortexId: user.cortexId || (user as any).cortex_id,
        avatar: (user as any).avatar || undefined,
      },
      data: {
        ...privateData,
        practiceState: {
          ...privateData.practiceState,
          progressMap: mergedProgressMap,
        },
        learnState: {
          ...privateData.learnState,
          completedItemIds: Array.from(completedSet),
          labCodeByLesson,
        },
      },
    });
  } catch (err: any) {
    console.error('[API] GET /api/v1/auth/me/private-data error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * PATCH /api/v1/auth/me/private-data
 * Merges and persists the authenticated user's private state directly in D1.
 */
export async function PATCH(req: NextRequest) {
  try {
    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
    }

    const body = await readJsonBody<any>(req, 512 * 1024);

    const preferences = sanitizePlainObject(body?.preferences, 32 * 1024);
    const ideState = sanitizePlainObject(body?.ideState, 64 * 1024);
    const practiceState = sanitizePlainObject(body?.practiceState, 256 * 1024);
    const learnState = sanitizePlainObject(body?.learnState, 256 * 1024);
    const classroomState = sanitizePlainObject(body?.classroomState, 64 * 1024);
    const geminiApiKey =
      typeof body?.geminiApiKey === 'string' ? body.geminiApiKey.trim().slice(0, 512) : undefined;

    if (
      !preferences &&
      !ideState &&
      !practiceState &&
      !learnState &&
      !classroomState &&
      geminiApiKey === undefined
    ) {
      return NextResponse.json({ error: 'No valid private data fields provided' }, { status: 400 });
    }

    const updated = await classroomDb.upsertUserPrivateData(user.id, {
      preferences,
      ideState,
      practiceState,
      learnState,
      classroomState,
      geminiApiKey,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (err: any) {
    if (err instanceof RequestBodyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err?.message?.includes('exceeds maximum allowed size')) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    console.error('[API] PATCH /api/v1/auth/me/private-data error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
