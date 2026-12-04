import { AnnouncementAttachment, AnnouncementAttachmentType } from './models';

const ALLOWED_TYPES = new Set<AnnouncementAttachmentType>(['image', 'pdf', 'link']);

/**
 * Validates and normalizes announcement attachments (images, PDFs, and links),
 * rejecting unsafe URL schemes such as javascript: or data:.
 */
export function sanitizeAnnouncementAttachments(input: unknown): AnnouncementAttachment[] {
  if (!Array.isArray(input)) return [];

  const result: AnnouncementAttachment[] = [];
  for (const item of input.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const type = String(raw.type || '') as AnnouncementAttachmentType;
    if (!ALLOWED_TYPES.has(type)) continue;

    const rawUrl = String(raw.url || '').trim();
    if (!rawUrl) continue;

    const isSafeRelative = rawUrl.startsWith('/api/v1/classrooms/');
    let isSafeHttp = false;
    if (!isSafeRelative) {
      try {
        const parsed = new URL(rawUrl);
        isSafeHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        isSafeHttp = false;
      }
    }
    if (!isSafeRelative && !isSafeHttp) continue;

    const name = String(raw.name || rawUrl).trim().slice(0, 200) || 'Attachment';
    const id =
      String(raw.id || '').trim().slice(0, 80) ||
      `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const attachment: AnnouncementAttachment = { id, type, name, url: rawUrl };
    if (typeof raw.mimeType === 'string' && raw.mimeType.trim()) {
      attachment.mimeType = raw.mimeType.trim().slice(0, 100);
    }
    if (typeof raw.sizeBytes === 'number' && Number.isFinite(raw.sizeBytes) && raw.sizeBytes >= 0) {
      attachment.sizeBytes = raw.sizeBytes;
    }
    result.push(attachment);
  }

  return result;
}
