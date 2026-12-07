'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Bell,
  X,
  FileText,
  Award,
  CheckCircle2,
  Megaphone,
  UserPlus,
} from 'lucide-react';
import { Notification } from '@/lib/classroom/models';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
  onClearAll: () => void;
  onSelectNotification?: (notification: Notification) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications = [],
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  onClearAll,
  onSelectNotification,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const safeNotifications = useMemo(
    () => (Array.isArray(notifications) ? notifications : []),
    [notifications]
  );

  const unreadCount = useMemo(
    () => safeNotifications.filter((n) => !n?.readAt).length,
    [safeNotifications]
  );

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') {
      return safeNotifications.filter((n) => !n?.readAt);
    }
    return safeNotifications;
  }, [safeNotifications, filter]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formatRelativeTime = (timestamp: number) => {
    if (!timestamp) return '';
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays}d`;
    return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const getCategoryMeta = (type: Notification['type']) => {
    switch (type) {
      case 'assignment_new':
      case 'assignment_deadline':
        return { icon: FileText, label: 'Assignment' };
      case 'exam_published':
      case 'session_started':
        return { icon: Award, label: 'Exam' };
      case 'grade_released':
      case 'feedback_added':
        return { icon: CheckCircle2, label: 'Grading' };
      case 'announcement':
        return { icon: Megaphone, label: 'Announcement' };
      case 'enrollment':
      case 'system':
      default:
        return { icon: UserPlus, label: 'Classroom' };
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className="absolute right-0 top-10 w-[356px] sm:w-[392px] max-w-[calc(100vw-1.5rem)] bg-[#0C0D10] border border-white/[0.09] rounded-xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] z-50 flex flex-col overflow-hidden"
    >
      {/* Clean Header */}
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-zinc-100 tracking-tight">
          Notifications
        </h3>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-[11px] font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              Mark all read
            </button>
          )}
          {safeNotifications.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[11px] font-medium text-zinc-500 hover:text-rose-400 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Minimal Underline Tabs */}
      <div className="px-4 flex items-center gap-5 border-b border-white/[0.07] text-xs">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`pb-2 -mb-px font-medium transition-colors flex items-center gap-1.5 border-b-2 ${
            filter === 'all'
              ? 'border-[#FF9100] text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <span>All</span>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {safeNotifications.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`pb-2 -mb-px font-medium transition-colors flex items-center gap-1.5 border-b-2 ${
            filter === 'unread'
              ? 'border-[#FF9100] text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <span>Unread</span>
          {unreadCount > 0 && (
            <span className="text-[11px] text-zinc-400 tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Feed List */}
      <div className="max-h-[384px] overflow-y-auto divide-y divide-white/[0.05]">
        {filteredNotifications.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <Bell className="w-5 h-5 text-zinc-600 mx-auto mb-2.5 stroke-[1.5]" />
            <p className="text-[13px] font-medium text-zinc-300">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications'}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {filter === 'unread'
                ? 'Everything is caught up.'
                : 'Course announcements, assignments, and exams appear here.'}
            </p>
          </div>
        ) : (
          filteredNotifications.map((notif) => {
            const isUnread = !notif.readAt;
            const category = getCategoryMeta(notif.type);
            const CategoryIcon = category.icon;
            const hasTarget = Boolean(
              notif.data && (notif.data.assignmentId || notif.data.examId)
            );

            return (
              <div
                key={notif.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isUnread) onMarkRead(notif.id);
                  if (onSelectNotification) onSelectNotification(notif);
                }}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    if (isUnread) onMarkRead(notif.id);
                    if (onSelectNotification) onSelectNotification(notif);
                  }
                }}
                className={`px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer group ${
                  isUnread
                    ? 'bg-white/[0.025] hover:bg-white/[0.045]'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                {/* Quiet Monochrome Icon + Single Unread Indicator */}
                <div className="relative pt-0.5 shrink-0">
                  <div className="w-7 h-7 rounded-full border border-white/[0.08] bg-white/[0.03] flex items-center justify-center text-zinc-400">
                    <CategoryIcon className="w-3.5 h-3.5 stroke-[1.75]" />
                  </div>
                  {isUnread && (
                    <span
                      aria-label="Unread"
                      className="w-2 h-2 rounded-full bg-[#FF9100] ring-2 ring-[#0C0D10] absolute -top-0.5 -right-0.5"
                    />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4
                      className={`text-[13px] leading-snug truncate ${
                        isUnread ? 'font-medium text-zinc-100' : 'font-normal text-zinc-300'
                      }`}
                    >
                      {notif.title}
                    </h4>
                    <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                      {formatRelativeTime(notif.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2 leading-relaxed">
                    {notif.message}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
                    <span>{category.label}</span>
                    {hasTarget && (
                      <span className="text-zinc-500 group-hover:text-zinc-300 transition-colors">
                        Open &rarr;
                      </span>
                    )}
                  </div>
                </div>

                {/* Subtle Dismiss Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNotification(notif.id);
                  }}
                  className="p-1 -mr-1 rounded-md text-zinc-600 hover:text-zinc-200 hover:bg-white/[0.06] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                  title="Dismiss notification"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
