'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  X, 
  Palette, 
  ArrowUpDown,
  BookOpen,
  ExternalLink,
  Copy,
} from 'lucide-react';
import { copyTextSafely } from '@/lib/classroom/clipboard';
import { ProjectCard, GalleryProjectCardData } from './ProjectCard';
import { ThemeStudioModal } from './ThemeStudioModal';
import { THEME_PRESETS } from './theme-presets';
import { ThemePresetId, ClassroomTeamSettings, TeamThemePolicy } from '@/lib/classroom/models';

interface ProjectGalleryViewProps {
  classroomId: string;
  cards: GalleryProjectCardData[];
  settings: ClassroomTeamSettings | null;
  currentUserId: string;
  currentUserRole: string;
  isLoading: boolean;
  onRefresh: () => void;
  getAuthHeaders: () => Record<string, string>;
  showToast: (msg: string) => void;
  onOpenCreateTeamModal: () => void;
  onJoinTeam: (teamId: string) => void;
  onLeaveTeam: (teamId: string) => void;
}

export function ProjectGalleryView({
  classroomId,
  cards,
  settings,
  currentUserId,
  currentUserRole,
  isLoading,
  onRefresh,
  getAuthHeaders,
  showToast,
  onOpenCreateTeamModal,
  onJoinTeam,
  onLeaveTeam,
}: ProjectGalleryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'members'>('updated');

  // Selected card for Details Drawer
  const [selectedCardForDetails, setSelectedCardForDetails] = useState<GalleryProjectCardData | null>(null);

  // Theme Studio Modal State
  const [themeModalCard, setThemeModalCard] = useState<GalleryProjectCardData | null>(null);

  useEffect(() => {
    if (!selectedCardForDetails) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCardForDetails(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [selectedCardForDetails]);

  const isTeacherOrAdmin = currentUserRole === 'teacher' || currentUserRole === 'admin';
  const formationMode = settings?.formationMode || 'teacher_controlled';
  const themePolicy: TeamThemePolicy = settings?.themePolicy || 'approval_required';

  // Can current user create a team?
  // Teacher/Admin can always create. Students can create only in student_created mode.
  const canCreateTeam = isTeacherOrAdmin || formationMode === 'student_created';

  // Can current user join teams?
  // In teacher_created_student_selected or student_created, if user is not already in a team (or if multiple teams allowed).
  const userTeamIds = useMemo(() => {
    return cards
      .filter((c) => c.members.some((m) => m.userId === currentUserId))
      .map((c) => c.id);
  }, [cards, currentUserId]);

  const canJoinAny = useMemo(() => {
    if (isTeacherOrAdmin) return false;
    if (formationMode === 'teacher_controlled') return false; // Teacher assigns strictly
    if (!settings?.allowMultipleTeams && (userTeamIds?.length ?? 0) > 0) return false;
    return true;
  }, [isTeacherOrAdmin, formationMode, settings?.allowMultipleTeams, userTeamIds?.length]);

  // Filter & Sort Cards
  const filteredCards = useMemo(() => {
    let result = [...cards];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (c) =>
          c.project_title.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.description && c.description.toLowerCase().includes(q)) ||
          c.members.some((m) => m.userName && m.userName.toLowerCase().includes(q))
      );
    }

    if (statusFilter !== 'all') {
      result = result.filter((c) => c.status.toLowerCase() === statusFilter.toLowerCase());
    }

    result.sort((a, b) => {
      if (sortBy === 'updated') {
        return b.updated_at - a.updated_at;
      }
      if (sortBy === 'name') {
        return a.project_title.localeCompare(b.project_title);
      }
      if (sortBy === 'members') {
        return b.member_count - a.member_count;
      }
      return 0;
    });

    return result;
  }, [cards, searchQuery, statusFilter, sortBy]);

  const statusOptions = [
    { id: 'all', label: 'All Projects' },
    { id: 'forming', label: 'Forming' },
    { id: 'active', label: 'Active' },
    { id: 'submitted', label: 'Submitted' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
          <input
            type="text"
            placeholder="Search projects, teams, or members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 bg-[#111216] border border-white/[0.08] rounded-lg pl-8 pr-8 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills & Sort Dropdown & Action */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Filter */}
          <div className="flex items-center bg-[#111216] p-0.5 rounded-lg border border-white/[0.08] gap-0.5">
            {statusOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-white/[0.1] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Sort Dropdown */}
          <div className="relative flex items-center h-8 bg-[#111216] border border-white/[0.08] rounded-lg px-2.5 gap-1.5 text-xs text-zinc-400">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-zinc-200 text-xs focus:outline-none cursor-pointer"
            >
              <option value="updated" className="bg-[#141519] text-zinc-100">Most Active</option>
              <option value="name" className="bg-[#141519] text-zinc-100">Title (A-Z)</option>
              <option value="members" className="bg-[#141519] text-zinc-100">Member Count</option>
            </select>
          </div>

          {/* Create Team Button */}
          {canCreateTeam && (
            <button
              type="button"
              onClick={onOpenCreateTeamModal}
              className="h-8 px-3 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-black text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New team</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid of Project Cards */}
      {isLoading ? (
        <div className="py-20 text-center text-[#8A8F98]">
          <div className="w-8 h-8 border-2 border-[#FF9100] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm">Loading Project Teams...</p>
        </div>
      ) : (filteredCards?.length ?? 0) === 0 ? (
        <div className="bg-[#111216] border border-[#282A36] rounded-xl py-16 px-6 text-center">
          <BookOpen className="w-10 h-10 mx-auto text-[#444] mb-3" />
          <h4 className="text-base font-bold text-white">No Project Teams Found</h4>
          <p className="text-xs text-[#8A8F98] max-w-md mx-auto mt-1">
            {searchQuery || statusFilter !== 'all'
              ? 'No project teams match your active search or filter parameters. Try clearing your filters.'
              : 'There are currently no formed project teams in this classroom.'}
          </p>
          {canCreateTeam && !searchQuery && statusFilter === 'all' && (
            <button
              type="button"
              onClick={onOpenCreateTeamModal}
              className="mt-4 h-8 px-3.5 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-black text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create first team</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCards.map((card) => (
            <ProjectCard
              key={card.id}
              card={card}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              themePolicy={themePolicy}
              onOpenDetails={(c) => setSelectedCardForDetails(c)}
              onOpenThemeStudio={(c) => setThemeModalCard(c)}
              onJoinTeam={onJoinTeam}
              onLeaveTeam={onLeaveTeam}
              canJoin={canJoinAny}
            />
          ))}
        </div>
      )}

      {/* Team Details Modal / Drawer */}
      {selectedCardForDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCardForDetails(null);
          }}
        >
          <div className="bg-[#0e0f12] border border-white/[0.1] rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <span className="text-xs text-zinc-400">{selectedCardForDetails.name}</span>
                <h3 className="text-base font-semibold text-zinc-100 mt-0.5">{selectedCardForDetails.project_title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCardForDetails(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {/* Description */}
              <div>
                <h4 className="text-xs font-medium text-zinc-400 mb-1.5">
                  Description
                </h4>
                <p className="text-xs text-zinc-300 leading-relaxed bg-[#141519] border border-white/[0.08] p-3 rounded-lg">
                  {selectedCardForDetails.description || 'No description provided.'}
                </p>
              </div>

              {/* Theme & Repository info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-[#141519] border border-white/[0.08] p-2.5 rounded-lg flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={(THEME_PRESETS[selectedCardForDetails.theme_preset_id as ThemePresetId] || THEME_PRESETS.cortex_signature).imageUrl}
                      alt="Cover"
                      className="w-12 h-8 rounded object-cover border border-white/[0.08] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] text-zinc-400">Cover image</div>
                      <div className="text-xs font-medium text-zinc-100 truncate">
                        {(THEME_PRESETS[selectedCardForDetails.theme_preset_id as ThemePresetId] || THEME_PRESETS.cortex_signature).name}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const c = selectedCardForDetails;
                      setSelectedCardForDetails(null);
                      setThemeModalCard(c);
                    }}
                    className="px-2.5 py-1 rounded-md text-zinc-300 hover:text-zinc-100 hover:bg-white/[0.06] border border-white/[0.08] transition-colors flex items-center gap-1.5 text-xs shrink-0"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>Change</span>
                  </button>
                </div>

                <div className="bg-[#141519] border border-white/[0.08] p-3 rounded-lg flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-400">Repository</div>
                    <div className="text-xs font-mono text-zinc-300 mt-0.5 truncate max-w-[160px]">
                      {selectedCardForDetails.repo_url || 'None linked'}
                    </div>
                  </div>
                  {selectedCardForDetails.repo_url && (
                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyTextSafely(selectedCardForDetails.repo_url || '');
                          showToast(ok ? 'Repository URL copied' : 'Failed to copy URL');
                        }}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
                        title="Copy repository URL"
                        aria-label="Copy repository URL"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {/^https?:\/\//i.test(selectedCardForDetails.repo_url.trim()) && (
                        <a
                          href={selectedCardForDetails.repo_url.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                          title="Open repository"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Members List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-medium text-zinc-400">
                    Members ({(selectedCardForDetails.members?.length ?? 0)} / {selectedCardForDetails.max_size})
                  </h4>
                  {selectedCardForDetails.is_locked && (
                    <span className="text-[11px] text-zinc-400">Locked</span>
                  )}
                </div>

                <div className="space-y-2">
                  {(selectedCardForDetails.members || []).map((member) => (
                    <div
                      key={member.id}
                      className="bg-[#141519] border border-white/[0.08] rounded-lg p-3 flex items-center justify-between"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-7 h-7 rounded-full bg-[#1c1e26] border border-white/[0.08] flex items-center justify-center text-[11px] font-medium text-zinc-200">
                          {(member.userName || member.userId).slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-xs font-medium text-zinc-100 flex items-center gap-1.5">
                            <span>{member.userName || member.userId}</span>
                            {member.userId === currentUserId && (
                              <span className="text-[11px] text-zinc-400">(You)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {member.userEmail || 'No email listed'}
                          </div>
                        </div>
                      </div>

                      <span className="text-xs text-zinc-400 capitalize">
                        {member.teamRole}
                      </span>
                    </div>
                  ))}

                  {(selectedCardForDetails.members?.length ?? 0) === 0 && (
                    <p className="text-xs text-zinc-500 text-center py-4 bg-[#141519] rounded-lg border border-white/[0.08]">
                      No students assigned to this team yet.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedCardForDetails(null)}
                className="h-8 px-3.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Theme Studio Modal */}
      {themeModalCard && (
        <ThemeStudioModal
          isOpen={Boolean(themeModalCard)}
          onClose={() => setThemeModalCard(null)}
          classroomId={classroomId}
          teamId={themeModalCard.id}
          teamName={themeModalCard.name}
          projectTitle={themeModalCard.project_title}
          currentPresetId={themeModalCard.theme_preset_id as ThemePresetId}
          onPresetApplied={() => {
            onRefresh();
            setThemeModalCard(null);
          }}
          getAuthHeaders={getAuthHeaders}
          showToast={showToast}
        />
      )}
    </div>
  );
}
