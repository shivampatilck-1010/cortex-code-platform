'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Users, 
  Palette, 
  Activity, 
  BookOpen, 
  RefreshCw,
  UserCheck
} from 'lucide-react';
import { ProjectGalleryView } from './ProjectGalleryView';
import { TeamFormationStudioView } from './TeamFormationStudioView';
import { ProjectActivityTimeline } from './ProjectActivityTimeline';
import { GalleryProjectCardData } from './ProjectCard';
import { 
  ClassroomTeamSettings, 
  ProjectTeam, 
  ProjectTeamMember, 
  ProjectActivityRecord,
  ThemePresetId 
} from '@/lib/classroom/models';
import { THEME_PRESETS } from './theme-presets';

interface TeamsTabProps {
  classroomId: string;
  currentUserId: string;
  currentUserRole: string;
  currentUserName: string;
  currentUserEmail: string;
  getAuthHeaders: () => Record<string, string>;
  showToast: (msg: string) => void;
}

export function TeamsTab({
  classroomId,
  currentUserId,
  currentUserRole,
  currentUserName,
  currentUserEmail,
  getAuthHeaders,
  showToast,
}: TeamsTabProps) {
  const isTeacherOrAdmin = currentUserRole === 'teacher' || currentUserRole === 'admin';

  // Sub-navigation state
  const [subTab, setSubTab] = useState<'gallery' | 'studio' | 'activity'>('gallery');

  // Core Data States
  const [isLoading, setIsLoading] = useState(true);
  const [cards, setCards] = useState<GalleryProjectCardData[]>([]);
  const [settings, setSettings] = useState<ClassroomTeamSettings | null>(null);
  const [activity, setActivity] = useState<ProjectActivityRecord[]>([]);
  const [studioStats, setStudioStats] = useState({
    totalStudents: 0,
    assignedStudents: 0,
    unassignedStudents: 0,
    totalTeams: 0,
    avgTeamSize: 0,
  });
  const [studioTeams, setStudioTeams] = useState<(ProjectTeam & { members: ProjectTeamMember[] })[]>([]);
  const [unassignedStudents, setUnassignedStudents] = useState<{ userId: string; name: string; email: string; role: string }[]>([]);

  // Create Team Modal State (Shared)
  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);
  const [createTeamForm, setCreateTeamForm] = useState({
    name: '',
    project_title: '',
    description: '',
    max_size: 5,
    repo_url: '',
    theme_preset_id: 'cortex_signature' as ThemePresetId,
  });
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  useEffect(() => {
    if (!isCreateTeamModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingCreate) {
        setIsCreateTeamModalOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isCreateTeamModalOpen, isSubmittingCreate]);

  // Fetch full data bundle
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Gallery Cards
      const galleryRes = await fetch(`/api/v1/classrooms/${classroomId}/teams/gallery`, {
        headers: getAuthHeaders(),
      });
      const galleryData = await galleryRes.json();
      if (galleryRes.ok && galleryData.cards) {
        setCards(galleryData.cards);
      }

      // 2. Fetch Activity
      const activityRes = await fetch(`/api/v1/classrooms/${classroomId}/teams/activity`, {
        headers: getAuthHeaders(),
      });
      const activityData = await activityRes.json();
      if (activityRes.ok && activityData.activity) {
        setActivity(activityData.activity);
      }

      // 3. If Teacher, fetch Studio payload; else fetch Settings
      if (isTeacherOrAdmin) {
        const studioRes = await fetch(`/api/v1/classrooms/${classroomId}/teams/studio`, {
          headers: getAuthHeaders(),
        });
        const studioData = await studioRes.json();
        if (studioRes.ok && studioData.stats) {
          setStudioStats({
            totalStudents: studioData.stats.totalStudents || 0,
            assignedStudents: studioData.stats.assignedStudents ?? studioData.stats.assignedCount ?? 0,
            unassignedStudents: studioData.stats.unassignedStudents ?? studioData.stats.unassignedCount ?? 0,
            totalTeams: studioData.stats.totalTeams || 0,
            avgTeamSize: studioData.stats.avgTeamSize ?? studioData.stats.averageTeamSize ?? 0,
          });
          setSettings(studioData.settings);
          setStudioTeams(studioData.teams || []);
          setUnassignedStudents(studioData.unassignedStudents || []);
        }
      } else {
        const settingsRes = await fetch(`/api/v1/classrooms/${classroomId}/teams/settings`, {
          headers: getAuthHeaders(),
        });
        const settingsData = await settingsRes.json();
        if (settingsRes.ok && settingsData.settings) {
          setSettings(settingsData.settings);
        }
      }
    } catch {
      showToast('Error loading project teams data');
    } finally {
      setIsLoading(false);
    }
  }, [classroomId, getAuthHeaders, isTeacherOrAdmin, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Find user's current team (if student)
  const myTeam = useMemo(() => {
    return cards.find((c) => (c.members || []).some((m) => m.userId === currentUserId));
  }, [cards, currentUserId]);

  const myTeamRole = useMemo(() => {
    if (!myTeam) return null;
    return myTeam.members.find((m) => m.userId === currentUserId)?.teamRole || 'member';
  }, [myTeam, currentUserId]);

  // Join Team Handler
  const handleJoinTeam = async (teamId: string) => {
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${teamId}/members`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          userIds: [currentUserId],
          teamRole: 'member',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Successfully joined team');
        loadData();
      } else {
        showToast(data.error || 'Failed to join team');
      }
    } catch {
      showToast('Error joining team');
    }
  };

  // Leave Team Handler
  const handleLeaveTeam = async (teamId: string) => {
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${teamId}/members/${currentUserId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('You have left the team');
        loadData();
      } else {
        showToast(data.error || 'Failed to leave team');
      }
    } catch {
      showToast('Error leaving team');
    }
  };

  // Create Team Submit (Mode C or Quick Modal)
  const handleCreateTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createTeamForm.name.trim() || !createTeamForm.project_title.trim()) {
      showToast('Team name and project title are required');
      return;
    }
    setIsSubmittingCreate(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(createTeamForm),
      });
      const data = await res.json();
      if (res.ok && data.team) {
        showToast(`Team '${data.team.name}' created`);
        setIsCreateTeamModalOpen(false);
        setCreateTeamForm({
          name: '',
          project_title: '',
          description: '',
          max_size: 5,
          repo_url: '',
          theme_preset_id: 'cortex_signature',
        });
        loadData();
      } else {
        showToast(data.error || 'Failed to create team');
      }
    } catch {
      showToast('Error creating team');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Student Assigned Team Banner */}
      {!isTeacherOrAdmin && myTeam && (
        <div className="rounded-xl border border-white/[0.08] bg-[#111216] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <img
                src={(THEME_PRESETS[(myTeam.theme_preset_id as ThemePresetId) || 'cortex_signature'] || THEME_PRESETS.cortex_signature).imageUrl}
                alt={myTeam.project_title}
                className="w-12 h-9 rounded-lg object-cover border border-white/[0.08] shrink-0"
              />
              <div>
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span>Your team</span>
                  {myTeamRole && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="capitalize text-zinc-300">{myTeamRole}</span>
                    </>
                  )}
                </div>
                <h4 className="text-sm font-semibold text-zinc-100 mt-0.5">
                  {myTeam.project_title} <span className="text-xs text-zinc-400 font-normal">({myTeam.name})</span>
                </h4>
              </div>
            </div>

            <div className="text-xs text-zinc-400 tabular-nums">
              {myTeam.members?.length ?? 0} / {myTeam.max_size} members
            </div>
          </div>
        </div>
      )}

      {/* Sub-Navigation Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSubTab('gallery')}
            className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 ${
              subTab === 'gallery'
                ? 'border-[#FF9100] text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Projects</span>
            <span className="text-[11px] text-zinc-500 tabular-nums">
              {cards?.length ?? 0}
            </span>
          </button>

          {isTeacherOrAdmin && (
            <button
              type="button"
              onClick={() => setSubTab('studio')}
              className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 ${
                subTab === 'studio'
                  ? 'border-[#FF9100] text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Team Setup</span>
              {studioStats.unassignedStudents > 0 && (
                <span className="text-[11px] text-amber-400 tabular-nums">
                  {studioStats.unassignedStudents} unassigned
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubTab('activity')}
            className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 ${
              subTab === 'activity'
                ? 'border-[#FF9100] text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Activity</span>
            <span className="text-[11px] text-zinc-500 tabular-nums">
              {activity?.length ?? 0}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={isLoading}
          className="h-7 w-7 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] flex items-center justify-center transition-colors disabled:opacity-50 mb-1"
          title="Refresh"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Sub-View Content */}
      {subTab === 'gallery' && (
        <ProjectGalleryView
          classroomId={classroomId}
          cards={cards}
          settings={settings}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          isLoading={isLoading}
          onRefresh={loadData}
          getAuthHeaders={getAuthHeaders}
          showToast={showToast}
          onOpenCreateTeamModal={() => setIsCreateTeamModalOpen(true)}
          onJoinTeam={handleJoinTeam}
          onLeaveTeam={handleLeaveTeam}
        />
      )}

      {subTab === 'studio' && isTeacherOrAdmin && (
        <TeamFormationStudioView
          classroomId={classroomId}
          stats={studioStats}
          settings={settings || {
            classroomId,
            formationMode: 'teacher_controlled',
            minTeamSize: 2,
            maxTeamSize: 6,
            joiningPolicy: 'direct',
            themePolicy: 'approval_required',
            allowMultipleTeams: false,
            membershipLocked: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          }}
          teams={studioTeams}
          unassignedStudents={unassignedStudents}
          getAuthHeaders={getAuthHeaders}
          showToast={showToast}
          onRefresh={loadData}
        />
      )}

      {subTab === 'activity' && (
        <ProjectActivityTimeline
          activity={activity}
          isLoading={isLoading}
          onRefresh={loadData}
        />
      )}

      {/* Create Team Modal */}
      {isCreateTeamModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreateTeamModalOpen(false);
          }}
        >
          <div className="bg-[#0e0f12] border border-white/[0.1] rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">New project team</h3>
              <button
                type="button"
                onClick={() => setIsCreateTeamModalOpen(false)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors text-base leading-none"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateTeamSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Team name</label>
                <input
                  type="text"
                  placeholder="e.g. Team Alpha"
                  value={createTeamForm.name}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, name: e.target.value })}
                  required
                  className="w-full bg-[#141519] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Project title</label>
                <input
                  type="text"
                  placeholder="e.g. Distributed Task Scheduler"
                  value={createTeamForm.project_title}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, project_title: e.target.value })}
                  required
                  className="w-full bg-[#141519] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="Short summary of project goals..."
                  value={createTeamForm.description}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, description: e.target.value })}
                  className="w-full bg-[#141519] border border-white/[0.08] rounded-lg p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Max members</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={createTeamForm.max_size}
                    onChange={(e) => setCreateTeamForm({ ...createTeamForm, max_size: parseInt(e.target.value) || 5 })}
                    className="w-full bg-[#141519] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Cover image</label>
                  <div className="flex items-center gap-2">
                    <img
                      src={(THEME_PRESETS[createTeamForm.theme_preset_id] || THEME_PRESETS.cortex_signature).imageUrl}
                      alt="Cover preview"
                      className="w-11 h-8 rounded object-cover border border-white/[0.08] shrink-0"
                    />
                    <select
                      value={createTeamForm.theme_preset_id}
                      onChange={(e) => setCreateTeamForm({ ...createTeamForm, theme_preset_id: e.target.value as any })}
                      className="flex-1 bg-[#141519] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                    >
                      {Object.values(THEME_PRESETS).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Repository URL (optional)</label>
                <input
                  type="url"
                  placeholder="https://github.com/org/repo"
                  value={createTeamForm.repo_url}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, repo_url: e.target.value })}
                  className="w-full bg-[#141519] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateTeamModalOpen(false)}
                  className="h-8 px-3.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCreate}
                  className="h-8 px-4 rounded-lg bg-[#FF9100] text-black text-xs font-medium hover:bg-[#FF9100]/90 transition-colors disabled:opacity-50"
                >
                  {isSubmittingCreate ? 'Creating...' : 'Create team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
