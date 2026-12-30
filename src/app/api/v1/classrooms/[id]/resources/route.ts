import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { ClassroomResource } from '@/lib/classroom/models';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Access denied' }, { status });
    }

    const resources = await classroomDb.listResources(id);
    return NextResponse.json({ resources });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list resources' }, { status: 500 });
  }
}

import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');

    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher privileges required to upload resources.' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
    const { name, type, url, description, unit } = body;

    if (typeof name !== 'string' || !name.trim() || typeof url !== 'string' || !url.trim()) {
      return NextResponse.json({ error: 'Name and URL are required for resources.' }, { status: 400 });
    }

    const trimmedUrl = url.trim();
    const lowerUrl = trimmedUrl.toLowerCase();
    if (
      lowerUrl.startsWith('javascript:') ||
      lowerUrl.startsWith('data:') ||
      lowerUrl.startsWith('vbscript:') ||
      trimmedUrl.startsWith('//')
    ) {
      return NextResponse.json({ error: 'Disallowed URL scheme for resources.' }, { status: 400 });
    }

    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://') && !trimmedUrl.startsWith('/')) {
      return NextResponse.json({ error: 'Resource URL must begin with http://, https://, or /' }, { status: 400 });
    }

    const resource: ClassroomResource = {
      id: `res_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      classroomId: id,
      uploadedBy: user.id,
      uploadedByName: user.name,
      name: name.trim(),
      type: type || 'pdf',
      url: trimmedUrl,
      description: typeof description === 'string' ? description.trim() : '',
      unit: typeof unit === 'string' && unit.trim() ? unit.trim() : 'General Resources',
      createdAt: Date.now(),
    };

    await classroomDb.createResource(resource);

    return NextResponse.json({ success: true, resource }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create resource' }, { status: 500 });
  }
}
