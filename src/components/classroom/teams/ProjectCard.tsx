'use client';

import React from 'react';
import {
  Lock,
  ExternalLink,
  Palette,
  ChevronRight,
  UserPlus,
  UserMinus
} from 'lucide-react';
import { ThemePresetId, ProjectTeamMember, TeamThemePolicy } from '@/lib/classroom/models';
import { THEME_PRESETS } from './theme-presets';

export interface GalleryProjectCardData {
  id: string;
  name: string;
  project_title: string;
  description: string | null;
  theme_preset_id: string;
  status: string;
  max_size: number;
  repo_url: string | null;
  member_count: number;
  is_locked: boolean;
  created_at: number;
  updated_at: number;
  members: ProjectTeamMember[];
}

interface ProjectCardProps {
  card: GalleryProjectCardData;
  currentUserId: string;
  currentUserRole: string;
  themePolicy: TeamThemePolicy;
  onOpenDetails: (team: GalleryProjectCardData) => void;
  onOpenThemeStudio: (team: GalleryProjectCardData) => void;
  onJoinTeam?: (teamId: string) => void;
  onLeaveTeam?: (teamId: string) => void;
  canJoin?: boolean;
}

export function ProjectCard({
  card,
  currentUserId,
  currentUserRole,
  themePolicy,
  onOpenDetails,
  onOpenThemeStudio,
  onJoinTeam,
  onLeaveTeam,
  canJoin,
}: ProjectCardProps) {
  const presetId = (card.theme_preset_id as ThemePresetId) || 'cortex_signature';
  const theme = THEME_PRESETS[presetId] || THEME_PRESETS.cortex_signature;

  // Determine membership of current user
  const currentMember = card.members.find((m) => m.userId === currentUserId);
  const isMember = Boolean(currentMember);
  const isLeader = currentMember?.teamRole === 'leader';
  const isTeacherOrAdmin = currentUserRole === 'teacher' || currentUserRole === 'admin';

  // Determine theme customization permission
  let canCustomizeTheme = false;
  if (isTeacherOrAdmin) {
    canCustomizeTheme = true;
  } else if (themePolicy === 'approval_required' && isMember) {
    canCustomizeTheme = true;
  } else if (themePolicy === 'team_leader' && isLeader) {
    canCustomizeTheme = true;
  }

  // Format status label
  const formatStatus = (s: string) => {
    switch (s.toLowerCase()) {
      case 'forming':
        return { label: 'Forming', dot: 'bg-amber-400' };
      case 'in_progress':
      case 'active':
        return { label: 'Active', dot: 'bg-emerald-400' };
      case 'submitted':
        return { label: 'Submitted', dot: 'bg-blue-400' };
      case 'completed':
        return { label: 'Completed', dot: 'bg-emerald-500' };
      case 'archived':
        return { label: 'Archived', dot: 'bg-zinc-500' };
      default:
        return { label: s, dot: 'bg-zinc-400' };
    }
  };

  const statusStyle = formatStatus(card.status);
  const isFull = card.member_count >= card.max_size;

  const getInitials = (name?: string) => {
    if (!name) return '??';
    return name
      .split(' ')
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <div
      onClick={() => onOpenDetails(card)}
      className="group relative h-[304px] rounded-xl border border-white/[0.1] hover:border-white/[0.22] bg-[#0c0d11] overflow-hidden flex flex-col cursor-pointer transition-colors"
    >
      {/* Cover Image Canvas (~83% of card height) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#0a0b0e]">
        <img
          src={theme.imageUrl}
          alt={theme.name}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0c0d11] via-[#0c0d11]/75 to-transparent" />

        {/* Top Status & Capacity Overlay */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-zinc-100 font-medium bg-black/55 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/[0.12]">
            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
            <span>{statusStyle.label}</span>
          </div>

          <div className="text-[11px] text-zinc-200 tabular-nums bg-black/55 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/[0.12]">
            {card.is_locked ? (
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Locked
              </span>
            ) : (
              <span>
                {card.member_count} / {card.max_size}
              </span>
            )}
          </div>
        </div>

        {/* Bottom Title & Team Overlay */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-6">
          <h3 className="text-[15px] font-semibold text-white tracking-[-0.01em] leading-snug line-clamp-1">
            {card.project_title || 'Untitled Project'}
          </h3>
          <p className="text-xs text-zinc-300/90 mt-0.5 line-clamp-1 flex items-center gap-1.5">
            <span className="font-medium text-zinc-200 shrink-0">{card.name}</span>
            {isMember && (
              <span className="text-zinc-300/80 shrink-0">
                · {isLeader ? 'Leader' : 'Member'}
              </span>
            )}
            {card.description && card.description.trim() !== (card.project_title || '').trim() && (
              <span className="text-zinc-300/75 truncate">· {card.description}</span>
            )}
          </p>
        </div>
      </div>

      {/* Compact Single-Row Action Bar (~17% of card height) */}
      <div className="h-[52px] shrink-0 px-4 bg-[#0c0d11] border-t border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {(card.members?.length ?? 0) > 0 ? (
            <div className="flex -space-x-1.5 overflow-hidden shrink-0">
              {(card.members || []).slice(0, 4).map((member) => (
                <div
                  key={member.id}
                  title={`${member.userName || member.userId} (${member.teamRole})`}
                  className="w-6 h-6 rounded-full bg-[#1c1e26] border border-[#0c0d11] flex items-center justify-center text-[10px] font-medium text-zinc-200"
                >
                  {getInitials(member.userName)}
                </div>
              ))}
              {(card.members?.length ?? 0) > 4 && (
                <div className="w-6 h-6 rounded-full bg-[#181920] border border-[#0c0d11] flex items-center justify-center text-[10px] text-zinc-400 tabular-nums">
                  +{(card.members?.length ?? 0) - 4}
                </div>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-zinc-400 truncate">No members</span>
          )}

          <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
            · {new Date(card.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>

          {card.repo_url && /^https?:\/\//i.test(card.repo_url.trim()) && (
            <a
              href={card.repo_url.trim()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={card.repo_url.trim()}
              className="hidden sm:inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100 transition-colors shrink-0"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Repo</span>
            </a>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canCustomizeTheme && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenThemeStudio(card);
              }}
              title="Change cover image"
              className="h-7 px-2 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors inline-flex items-center gap-1 text-xs"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cover</span>
            </button>
          )}

          {isMember && onLeaveTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLeaveTeam(card.id);
              }}
              title="Leave this team"
              className="h-7 px-2 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/[0.06] transition-colors inline-flex items-center gap-1 text-xs"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>Leave</span>
            </button>
          )}

          {!isMember && canJoin && !card.is_locked && !isFull && onJoinTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onJoinTeam(card.id);
              }}
              className="h-7 px-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100 border border-white/[0.12] transition-colors inline-flex items-center gap-1 text-xs font-medium"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Join</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetails(card);
            }}
            className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 border border-white/[0.08] transition-colors inline-flex items-center gap-1 text-xs font-medium"
          >
            <span>Open</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        </div>
      </div>
    </div>
  );
}
