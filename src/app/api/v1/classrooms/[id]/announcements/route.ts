import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { Announcement } from '@/lib/classroom/models';
import { sanitizeAnnouncementAttachments } from '@/lib/classroom/announcements';
import { verifySameOriginRequest } from '@/lib/classroom/security';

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

    const announcements = await classroomDb.listAnnouncements(id);
    return NextResponse.json({ announcements });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get announcements' }, { status: 500 });
  }
}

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
      return NextResponse.json({ error: auth.error || 'Only teachers can post announcements.' }, { status });
    }
    const user = auth.context!.user;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { title, content, isPinned, pinned, attachments } = body;

    if (typeof title !== 'string' || !title.trim() || typeof content !== 'string' || !content.trim()) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    const sanitizedAttachments = sanitizeAnnouncementAttachments(attachments);

    const announcement: Announcement = {
      id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      classroomId: id,
      authorId: user.id,
      authorName: user.name,
      authorRole: auth.context?.isTeacher || auth.context?.isAdmin ? 'teacher' : 'student',
      title: title.trim(),
      content: content.trim(),
      pinned: Boolean(isPinned ?? pinned ?? false),
      attachments: sanitizedAttachments,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await classroomDb.createAnnouncement(announcement);

    // Broadcast authoritative announcement.created event
    realtimeCoordinator.broadcast(
      id,
      'announcement.created',
      { announcement },
      { id: user.id, name: user.name }
    );

    return NextResponse.json({ success: true, announcement });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create announcement' }, { status: 500 });
  }
}
