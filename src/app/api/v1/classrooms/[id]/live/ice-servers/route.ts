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
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized || !auth.context?.user) {
      const status = auth.error?.includes('Authentication required') ? 401 : auth.error?.includes('not found') ? 404 : 403;
      return NextResponse.json(
        { error: auth.error || 'Authentication and classroom membership required for ICE credentials.' },
        { status }
      );
    }

    const result = getAuthoritativeIceServers(auth.context.user.id);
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
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to resolve ICE servers' },
      { status: 500 }
    );
  }
}
