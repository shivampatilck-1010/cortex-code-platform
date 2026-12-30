import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { getAssetsBucket } from '@/lib/classroom/storage';
import { AnnouncementAttachment } from '@/lib/classroom/models';
import { validateUploadedFileSignature, verifySameOriginRequest } from '@/lib/classroom/security';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_MIMES = new Set([
  ...ALLOWED_IMAGE_MIMES,
  'application/pdf',
]);

/**
 * Uploads an image or PDF attachment for a classroom announcement to R2.
 */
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
      return NextResponse.json(
        { error: auth.error || 'Teacher privileges required to upload attachments.' },
        { status }
      );
    }

    const bucket = getAssetsBucket();
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    if (file.size > 25 * 1024 * 1024) {
      return NextResponse.json({ error: 'File size exceeds 25MB limit.' }, { status: 413 });
    }

    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json(
        { error: 'Only PNG, JPG, WebP, GIF images and PDF files are supported.' },
        { status: 415 }
      );
    }

    const headBuf = new Uint8Array(await file.slice(0, 512).arrayBuffer());
    const sigCheck = validateUploadedFileSignature(headBuf, file.type);
    if (!sigCheck.valid) {
      return NextResponse.json(
        { error: sigCheck.error || 'Uploaded file contents do not match declared file type.' },
        { status: 415 }
      );
    }

    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!sanitizedName || sanitizedName.includes('..') || sanitizedName.startsWith('/')) {
      return NextResponse.json({ error: 'Invalid filename.' }, { status: 400 });
    }

    const attId = `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const objectKey = `classrooms/${id}/announcements/${attId}/${sanitizedName}`;

    await bucket.put(objectKey, file.stream(), {
      httpMetadata: { contentType: file.type },
    });

    const attachment: AnnouncementAttachment = {
      id: attId,
      type: ALLOWED_IMAGE_MIMES.has(file.type) ? 'image' : 'pdf',
      name: file.name || sanitizedName,
      url: `/api/v1/classrooms/${encodeURIComponent(id)}/announcements/attachment?key=${encodeURIComponent(objectKey)}`,
      mimeType: file.type,
      sizeBytes: file.size,
    };

    return NextResponse.json({ success: true, attachment }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to upload announcement attachment' },
      { status: 500 }
    );
  }
}
