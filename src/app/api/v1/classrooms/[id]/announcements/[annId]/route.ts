import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { sanitizeAnnouncementAttachments } from '@/lib/classroom/announcements';
import { deleteStorageObjectsByUrls } from '@/lib/classroom/storage';
import {
  CLASSROOM_LIMITS,
  validateBoundedArray,
  verifySameOriginRequest,
} from '@/lib/classroom/security';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; annId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, annId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Only teachers can edit announcements.' }, { status });
    }

    const existing = await classroomDb.getAnnouncement(annId);
    if (!existing || (existing.classroomId || '').toUpperCase().trim() !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const updates: any = {};
    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim()) {
        return NextResponse.json({ error: 'Announcement title cannot be empty' }, { status: 400 });
      }
      updates.title = body.title.trim();
    }
    if (body.content !== undefined) {
      if (typeof body.content !== 'string' || !body.content.trim()) {
        return NextResponse.json({ error: 'Announcement content cannot be empty' }, { status: 400 });
      }
      updates.content = body.content.trim();
    }
    if (body.pinned !== undefined) updates.pinned = Boolean(body.pinned);
    if (body.attachments !== undefined) {
      const attLimit = validateBoundedArray(body.attachments, CLASSROOM_LIMITS.MAX_ATTACHMENTS, 'attachments');
      if (!attLimit.valid) {
        return NextResponse.json({ error: attLimit.error }, { status: 400 });
      }
      updates.attachments = sanitizeAnnouncementAttachments(body.attachments);
    }

    const updated = await classroomDb.updateAnnouncement(annId, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Failed to update announcement' }, { status: 500 });
    }

    if (updates.attachments && Array.isArray(existing.attachments)) {
      const keptUrls = new Set(updates.attachments.map((a: any) => a.url));
      const removedUrls = existing.attachments
        .map((a) => a.url)
        .filter((u) => u && !keptUrls.has(u));
      if (removedUrls.length > 0) {
        await deleteStorageObjectsByUrls(removedUrls, id);
      }
    }

    const user = auth.context?.user;
    if (user) {
      realtimeCoordinator.broadcast(
        id,
        'announcement.updated',
        { announcement: updated },
        { id: user.id, name: user.name }
      );
    }

    return NextResponse.json({ success: true, announcement: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update announcement' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; annId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, annId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Only teachers can delete announcements.' }, { status });
    }

    const existing = await classroomDb.getAnnouncement(annId);
    if (!existing || (existing.classroomId || '').toUpperCase().trim() !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }

    await classroomDb.deleteAnnouncement(annId);
    if (Array.isArray(existing.attachments) && existing.attachments.length > 0) {
      await deleteStorageObjectsByUrls(
        existing.attachments.map((a) => a.url),
        id
      );
    }

    const user = auth.context?.user;
    if (user) {
      realtimeCoordinator.broadcast(
        id,
        'announcement.deleted',
        { announcementId: annId },
        { id: user.id, name: user.name }
      );
    }

    return NextResponse.json({ success: true, announcementId: annId });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete announcement' }, { status: 500 });
  }
}
