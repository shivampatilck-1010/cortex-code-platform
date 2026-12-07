import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { classroomDb } from '@/lib/classroom/db';
import { deleteStorageObjectsByUrls } from '@/lib/classroom/storage';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string, resourceId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }

    const { id, resourceId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Only teachers can delete resources' }, { status });
    }
    if (!auth.context?.isTeacher && !auth.context?.isAdmin) {
      return NextResponse.json({ error: 'Only teachers can delete resources' }, { status: 403 });
    }

    const resources = await classroomDb.listResources(id);
    const targetResource = resources.find((r) => r.id === resourceId);
    if (!targetResource) {
      return NextResponse.json({ error: 'Resource not found in this classroom' }, { status: 404 });
    }

    await classroomDb.deleteResource(resourceId);
    await deleteStorageObjectsByUrls([targetResource.url], id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete resource' }, { status: 500 });
  }
}
