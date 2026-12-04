'use client';

import React, { useRef, useState } from 'react';
import {
  Image as ImageIcon,
  FileText,
  Link2,
  Plus,
  X,
  ExternalLink,
  Download,
  Loader2,
  Paperclip,
} from 'lucide-react';
import { AnnouncementAttachment } from '@/lib/classroom/models';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/v1/classrooms/')) return trimmed;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Renders announcement text with http/https URLs turned into clickable links.
 */
export function LinkifiedText({ text }: { text: string }) {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const parts = text.split(urlRegex);
  return (
    <>
      {parts.map((part, idx) => {
        if (/^https?:\/\//i.test(part)) {
          return (
            <a
              key={idx}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 hover:text-sky-300 underline underline-offset-2 break-all"
            >
              {part}
            </a>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

interface EditorProps {
  classroomId: string;
  attachments: AnnouncementAttachment[];
  onChange: (next: AnnouncementAttachment[]) => void;
  onError?: (msg: string) => void;
}

/**
 * Shared toolbar + pending attachment chips for creating or editing announcements.
 */
export function AnnouncementAttachmentEditor({
  classroomId,
  attachments,
  onChange,
  onError,
}: EditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cortex_token') : null;
      const uploaded: AnnouncementAttachment[] = [];

      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`/api/v1/classrooms/${classroomId}/announcements/upload`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || !data.attachment) {
          onError?.(data.error || `Failed to upload ${file.name}`);
          continue;
        }
        uploaded.push(data.attachment);
      }

      if (uploaded.length > 0) {
        onChange([...attachments, ...uploaded]);
      }
    } catch {
      onError?.('Failed to upload attachment');
    } finally {
      setUploading(false);
    }
  };

  const handleAddLink = () => {
    const validUrl = normalizeUrl(linkUrl);
    if (!validUrl) {
      onError?.('Enter a valid http:// or https:// URL');
      return;
    }

    const lower = validUrl.toLowerCase();
    const isImageUrl = /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(lower);
    const isPdfUrl = /\.pdf(\?.*)?$/i.test(lower);
    const detectedType = isImageUrl ? 'image' : isPdfUrl ? 'pdf' : 'link';

    let fallbackName = validUrl;
    try {
      fallbackName = new URL(validUrl).hostname;
    } catch {}

    onChange([
      ...attachments,
      {
        id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: detectedType,
        name: linkTitle.trim() || fallbackName,
        url: validUrl,
      },
    ]);
    setLinkTitle('');
    setLinkUrl('');
    setShowLinkForm(false);
  };

  const removeAttachment = (id: string) => {
    onChange(attachments.filter((att) => att.id !== id));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
          multiple
          onChange={handleFilesSelected}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#212121] border border-[#525252] text-xs font-medium text-[#E5E5E5] transition disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Paperclip className="w-3.5 h-3.5" />
          )}
          <span>{uploading ? 'Uploading...' : 'Attach Image / PDF'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowLinkForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#212121] border border-[#525252] text-xs font-medium text-[#E5E5E5] transition"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Add Link</span>
        </button>
      </div>

      {showLinkForm && (
        <div className="p-3 rounded-lg bg-[#050505] border border-[#525252] space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Label (optional, e.g. Lecture Slides)"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              className="bg-[#0A0A0A] border border-[#525252] rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none"
            />
            <input
              type="text"
              placeholder="https://example.com/notes.pdf"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="bg-[#0A0A0A] border border-[#525252] rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLinkForm(false)}
              className="px-2.5 py-1 rounded text-xs text-[#E5E5E5] hover:bg-[#212121]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddLink}
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#212121] hover:bg-[#333333] text-xs font-semibold text-white"
            >
              <Plus className="w-3 h-3" />
              <span>Attach</span>
            </button>
          </div>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141414] border border-[#525252] text-xs text-[#E5E5E5] max-w-full"
            >
              {att.type === 'image' ? (
                <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              ) : att.type === 'pdf' ? (
                <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              )}
              <span className="truncate max-w-[180px]">{att.name}</span>
              {att.sizeBytes ? (
                <span className="text-[10px] text-neutral-400 shrink-0">
                  {formatBytes(att.sizeBytes)}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => removeAttachment(att.id)}
                className="text-neutral-400 hover:text-white shrink-0"
                aria-label={`Remove ${att.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Renders images (with lightbox preview), PDFs (open/download), and links inside an announcement card.
 */
export function AnnouncementAttachmentList({
  attachments,
}: {
  attachments?: AnnouncementAttachment[];
}) {
  const [previewImage, setPreviewImage] = useState<AnnouncementAttachment | null>(null);

  if (!attachments || attachments.length === 0) return null;

  const images = attachments.filter((a) => a.type === 'image');
  const filesAndLinks = attachments.filter((a) => a.type !== 'image');

  return (
    <div className="space-y-2.5 pt-1">
      {images.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            images.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setPreviewImage(img)}
              className="group relative overflow-hidden rounded-xl border border-[#525252] bg-[#050505] text-left focus:outline-none"
            >
              <img
                src={img.url}
                alt={img.name}
                loading="lazy"
                className="w-full max-h-64 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <div className="px-3 py-1.5 border-t border-[#525252]/60 flex items-center justify-between text-[11px] text-[#E5E5E5] bg-[#0A0A0A]/90">
                <span className="truncate">{img.name}</span>
                <span className="text-[10px] text-neutral-400 shrink-0 ml-2">Click to expand</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {filesAndLinks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filesAndLinks.map((att) => {
            const isPdf = att.type === 'pdf';
            const downloadHref = att.url.startsWith('/api/v1/classrooms/')
              ? `${att.url}&download=1`
              : att.url;

            return (
              <div
                key={att.id}
                className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-[#0A0A0A] border border-[#525252] min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#141414] border border-[#525252]/70 flex items-center justify-center shrink-0">
                    {isPdf ? (
                      <FileText className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Link2 className="w-4 h-4 text-emerald-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{att.name}</div>
                    <div className="text-[11px] text-neutral-400 truncate">
                      {isPdf
                        ? `PDF Document${att.sizeBytes ? ` · ${formatBytes(att.sizeBytes)}` : ''}`
                        : att.url}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-[#141414] hover:bg-[#212121] text-[#E5E5E5] hover:text-white border border-[#525252]/60 transition"
                    title={isPdf ? 'Open PDF' : 'Open link'}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {isPdf && (
                    <a
                      href={downloadHref}
                      download={att.name}
                      className="p-1.5 rounded-lg bg-[#141414] hover:bg-[#212121] text-[#E5E5E5] hover:text-white border border-[#525252]/60 transition"
                      title="Download PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#0A0A0A] border border-[#525252] rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#525252]">
              <span className="text-xs font-semibold text-white truncate">{previewImage.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={
                    previewImage.url.startsWith('/api/v1/classrooms/')
                      ? `${previewImage.url}&download=1`
                      : previewImage.url
                  }
                  download={previewImage.name}
                  className="p-1.5 rounded-lg bg-[#141414] hover:bg-[#212121] text-[#E5E5E5] hover:text-white"
                  title="Download image"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="p-1.5 rounded-lg bg-[#141414] hover:bg-[#212121] text-[#E5E5E5] hover:text-white"
                  aria-label="Close image preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-center bg-black max-h-[80vh]">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[72vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
