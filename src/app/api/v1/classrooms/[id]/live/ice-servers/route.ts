import { NextRequest, NextResponse } from 'next/server';
import { getAuthoritativeIceServers } from '@/lib/classroom/ice-servers';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { inspectIceServerDiagnostics } from '@/lib/classroom/sfu-adapter';

/**
 * GET /api/v1/classrooms/[id]/live/ice-servers
 * Authoritatively provides STUN and dynamically signed ephemeral TURN relay credentials.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await ClassroomAuth.authenticateRequest(req);
    const probe = getAuthoritativeIceServers('probe');

    if (probe.isTurnConfigured && !user) {
      return NextResponse.json(
        { error: 'Authentication required to obtain ephemeral TURN relay credentials.' },
        { status: 401 }
      );
    }

    const userId = user?.id || 'cortex-participant';
    const result = user ? getAuthoritativeIceServers(userId) : probe;
    const diagnostics = inspectIceServerDiagnostics(result);

    return NextResponse.json(
      {
        ...result,
        classroomId: id,
        diagnostics,
      },
      {
        headers: {
          'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch {
    const fallback = getAuthoritativeIceServers('fallback-user');
    return NextResponse.json(fallback);
  }
}
