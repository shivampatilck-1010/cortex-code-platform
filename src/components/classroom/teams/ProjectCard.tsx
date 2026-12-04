'use client';

import React from 'react';
import { 
  Users, 
  Lock, 
  ExternalLink, 
  Palette, 
  ChevronRight, 
  UserPlus, 
  UserMinus,
  Clock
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
      className="group relative rounded-xl border border-white/[0.08] hover:border-white/[0.16] bg-[#111216] overflow-hidden flex flex-col justify-between transition-colors"
    >
      {/* Cover Image Banner */}
      <div className="relative h-28 w-full bg-[#0b0c0e] overflow-hidden border-b border-white/[0.06]">
        <img
          src={theme.imageUrl}
          alt={theme.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111216]/85 via-transparent to-black/25" />
        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-zinc-100 font-medium bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-md border border-white/10">
            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
            <span>{statusStyle.label}</span>
          </div>

          <div className="text-[11px] text-zinc-200 tabular-nums bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-md border border-white/10">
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
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Title and Team Name */}
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-zinc-100 line-clamp-1">
              {card.project_title || 'Untitled Project'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
              <span>{card.name}</span>
              {isMember && (
                <span className="text-[11px] text-zinc-300">
                  · {isLeader ? 'Leader' : 'Member'}
                </span>
              )}
            </p>
          </div>

          {/* Description */}
          <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed mb-3 min-h-[32px]">
            {card.description || 'No project description provided yet.'}
          </p>

          {/* Repository Link (if present) */}
          {card.repo_url && (
            <div className="mb-3">
              <a
                href={card.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-zinc-100 transition font-mono bg-white/[0.03] px-2 py-1 rounded-md border border-white/[0.06]"
              >
                <ExternalLink className="w-3 h-3" />
                <span className="truncate max-w-[220px]">{card.repo_url.replace(/^https?:\/\//, '')}</span>
              </a>
            </div>
          )}

          {/* Members Roster Stack */}
          <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <div className="flex -space-x-1.5 overflow-hidden">
                {(card.members || []).slice(0, 4).map((member) => (
                  <div
                    key={member.id}
                    title={`${member.userName || member.userId} (${member.teamRole})`}
                    className="w-6 h-6 rounded-full bg-[#1c1e26] border border-[#2a2d38] flex items-center justify-center text-[10px] font-medium text-zinc-200"
                  >
                    {getInitials(member.userName)}
                  </div>
                ))}
                {(card.members?.length ?? 0) > 4 && (
                  <div className="w-6 h-6 rounded-full bg-[#181920] border border-[#2a2d38] flex items-center justify-center text-[10px] text-zinc-400 tabular-nums">
                    +{(card.members?.length ?? 0) - 4}
                  </div>
                )}
              </div>

              {(card.members?.length ?? 0) === 0 && (
                <span className="text-xs text-zinc-500 flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  No members yet
                </span>
              )}
            </div>

            <div className="text-[11px] text-zinc-500 flex items-center gap-1 tabular-nums">
              <Clock className="w-3 h-3" />
              {new Date(card.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="pt-2.5 flex items-center justify-between border-t border-white/[0.06] gap-2">
          <div className="flex items-center gap-1">
            {canCustomizeTheme && (
              <button
                type="button"
                onClick={() => onOpenThemeStudio(card)}
                title="Change cover image"
                className="px-2 py-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors flex items-center gap-1 text-xs"
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cover</span>
              </button>
            )}

            {isMember && onLeaveTeam && (
              <button
                type="button"
                onClick={() => onLeaveTeam(card.id)}
                title="Leave this team"
                className="px-2 py-1 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/[0.05] transition-colors flex items-center gap-1 text-xs"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>Leave</span>
              </button>
            )}

            {!isMember && canJoin && !card.is_locked && !isFull && onJoinTeam && (
              <button
                type="button"
                onClick={() => onJoinTeam(card.id)}
                className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.11] text-zinc-100 border border-white/[0.1] transition-colors flex items-center gap-1 text-xs font-medium"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Join</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenDetails(card)}
            className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 text-xs font-medium transition-colors flex items-center gap-1 border border-white/[0.08]"
          >
            <span>Open</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        </div>
      </div>
    </div>
  );
}
