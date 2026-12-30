import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { getAssetsBucket } from '@/lib/classroom/storage';

/**
 * Streams an announcement image or PDF attachment from R2 for authorized classroom members.
 */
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

    const searchParams = req.nextUrl.searchParams;
    const key = searchParams.get('key');
    if (
      !key ||
      key.includes('..') ||
      key.includes('\\') ||
      (!key.startsWith(`classrooms/${id}/announcements/`) &&
        !key.startsWith(`classrooms/${id.toUpperCase()}/announcements/`))
    ) {
      return NextResponse.json({ error: 'Invalid or unauthorized attachment key' }, { status: 400 });
    }

    const bucket = getAssetsBucket();
    const object = await bucket.get(key);
    if (!object) {
      return NextResponse.json({ error: 'Attachment not found' }, { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('x-content-type-options', 'nosniff');
    headers.set('content-security-policy', "sandbox; default-src 'none'; img-src 'self'; style-src 'none'; script-src 'none'; object-src 'none'");
    headers.set('cache-control', 'private, max-age=3600');

    const storedType = (headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const safeInlineTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf']);
    const allowInline = safeInlineTypes.has(storedType);

    const filename = (key.split('/').pop() || 'attachment').replace(/["\\\r\n;/]/g, '_');
    const disposition = !allowInline || searchParams.get('download') === '1' ? 'attachment' : 'inline';
    headers.set('content-disposition', `${disposition}; filename="${filename}"`);

    return new NextResponse(object.body, { headers });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to fetch announcement attachment' },
      { status: 500 }
    );
  }
}
