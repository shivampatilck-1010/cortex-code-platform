'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  Settings, 
  Lock, 
  Unlock, 
  Check, 
  CheckCircle2, 
  X, 
  ChevronDown,
  ChevronUp,
  Search,
  UserMinus,
  Download,
} from 'lucide-react';
import { downloadCsvFile } from '@/lib/classroom/csv';
import { 
  ClassroomTeamSettings, 
  ProjectTeam, 
  ProjectTeamMember, 
  ThemePresetId,
  TeamFormationMode,
  TeamThemePolicy,
  TeamMemberRole 
} from '@/lib/classroom/models';
import { THEME_PRESETS } from './theme-presets';

interface StudioStudent {
  userId: string;
  name: string;
  email: string;
  role: string;
}

interface TeamWithMembers extends ProjectTeam {
  members: ProjectTeamMember[];
  max_size?: number;
}

interface TeamFormationStudioViewProps {
  classroomId: string;
  stats: {
    totalStudents: number;
    assignedStudents: number;
    unassignedStudents: number;
    totalTeams: number;
    avgTeamSize: number;
  };
  settings: ClassroomTeamSettings;
  teams: TeamWithMembers[];
  unassignedStudents: StudioStudent[];
  getAuthHeaders: () => Record<string, string>;
  showToast: (msg: string) => void;
  onRefresh: () => void;
}

export function TeamFormationStudioView({
  classroomId,
  stats,
  settings,
  teams,
  unassignedStudents,
  getAuthHeaders,
  showToast,
  onRefresh,
}: TeamFormationStudioViewProps) {
  // UI Tabs / Collapsibles
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAutoAssignModalOpen, setIsAutoAssignModalOpen] = useState(false);
  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);

  // Settings State Form
  const [settingsForm, setSettingsForm] = useState({
    formationMode: (settings.formationMode || 'teacher_controlled') as TeamFormationMode,
    minTeamSize: settings.minTeamSize || 2,
    maxTeamSize: settings.maxTeamSize || 6,
    joiningPolicy: settings.joiningPolicy || 'direct',
    themePolicy: (settings.themePolicy || 'approval_required') as TeamThemePolicy,
    allowMultipleTeams: settings.allowMultipleTeams || false,
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Auto-Assign Preview & Publish State
  const [autoAssignType, setAutoAssignType] = useState<'teams_count' | 'team_size'>('teams_count');
  const [autoAssignValue, setAutoAssignValue] = useState<number>(4);
  const [isPreviewingAutoAssign, setIsPreviewingAutoAssign] = useState(false);
  const [autoAssignPreview, setAutoAssignPreview] = useState<{
    previewToken: string;
    distribution: {
      totalStudents: number;
      teamCount: number;
      teams: {
        teamIndex: number;
        name: string;
        studentCount: number;
        studentIds: string[];
        students: { id: string; name: string; email: string }[];
      }[];
    };
  } | null>(null);
  const [isPublishingAutoAssign, setIsPublishingAutoAssign] = useState(false);

  // Manual Assignment State
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [targetTeamId, setTargetTeamId] = useState<string>('');
  const [unassignedSearch, setUnassignedSearch] = useState('');
  const [isAssigningManual, setIsAssigningManual] = useState(false);

  // Create Team Form State
  const [createTeamForm, setCreateTeamForm] = useState({
    name: '',
    project_title: '',
    description: '',
    max_size: 5,
    repo_url: '',
    theme_preset_id: 'cortex_signature' as ThemePresetId,
  });
  const [isCreatingTeam, setIsCreatingTeam] = useState(false);

  useEffect(() => {
    if (!isAutoAssignModalOpen && !isCreateTeamModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isCreateTeamModalOpen && !isCreatingTeam) {
        setIsCreateTeamModalOpen(false);
      } else if (isAutoAssignModalOpen && !isPublishingAutoAssign) {
        setIsAutoAssignModalOpen(false);
        setAutoAssignPreview(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isAutoAssignModalOpen, isCreateTeamModalOpen, isCreatingTeam, isPublishingAutoAssign]);

  // Filter unassigned students
  const filteredUnassigned = useMemo(() => {
    if (!unassignedSearch.trim()) return unassignedStudents;
    const q = unassignedSearch.toLowerCase().trim();
    return unassignedStudents.filter(
      (s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
    );
  }, [unassignedStudents, unassignedSearch]);

  // Handle Save Settings
  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/settings`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          formationMode: settingsForm.formationMode,
          minTeamSize: settingsForm.minTeamSize,
          maxTeamSize: settingsForm.maxTeamSize,
          joiningPolicy: settingsForm.joiningPolicy,
          themePolicy: settingsForm.themePolicy,
          allowMultipleTeams: settingsForm.allowMultipleTeams,
        }),
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        showToast('Formation settings updated successfully');
        setIsSettingsOpen(false);
        onRefresh();
      } else {
        showToast(data.error || 'Failed to update formation settings');
      }
    } catch {
      showToast('Error updating formation settings');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Handle Generate Auto-Assign Preview
  const handleGeneratePreview = async () => {
    setIsPreviewingAutoAssign(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/auto-assign/preview`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          strategy: 'unassigned_only',
          target_type: autoAssignType,
          target_value: Number(autoAssignValue),
        }),
      });
      const data = await res.json();
      if (res.ok && data.previewToken) {
        setAutoAssignPreview(data);
      } else {
        showToast(data.error || 'Failed to generate auto-assignment preview');
      }
    } catch {
      showToast('Error generating auto-assignment preview');
    } finally {
      setIsPreviewingAutoAssign(false);
    }
  };

  // Handle Publish Auto-Assign
  const handlePublishAutoAssign = async () => {
    if (!autoAssignPreview) return;
    setIsPublishingAutoAssign(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/auto-assign/publish`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          previewToken: autoAssignPreview.previewToken,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const createdCount = data.createdTeamsCount ?? data.teamsCreated ?? 0;
        const assignedCount = data.assignedStudentsCount ?? data.membersAssigned ?? 0;
        showToast(`Formed ${createdCount} teams and assigned ${assignedCount} students!`);
        setIsAutoAssignModalOpen(false);
        setAutoAssignPreview(null);
        onRefresh();
      } else {
        showToast(data.error || 'Failed to publish teams');
      }
    } catch {
      showToast('Error publishing auto-assigned teams');
    } finally {
      setIsPublishingAutoAssign(false);
    }
  };

  // Handle Manual Assign
  const handleManualAssign = async () => {
    if ((selectedStudentIds?.length ?? 0) === 0 || !targetTeamId) {
      showToast('Select at least one student and a destination team');
      return;
    }
    setIsAssigningManual(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${targetTeamId}/members`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          userIds: selectedStudentIds,
          teamRole: 'member',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const count = data.added_count ?? (Array.isArray(data.added) ? data.added.length : selectedStudentIds.length);
        showToast(`Assigned ${count} student(s) to team`);
        setSelectedStudentIds([]);
        onRefresh();
      } else {
        showToast(data.error || 'Failed to assign students');
      }
    } catch {
      showToast('Error assigning students');
    } finally {
      setIsAssigningManual(false);
    }
  };

  // Toggle student selection
  const toggleStudentSelection = (userId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(userId) ? prev.filter((item) => item !== userId) : [...prev, userId]
    );
  };

  // Select all visible unassigned
  const toggleSelectAll = () => {
    if ((selectedStudentIds?.length ?? 0) === (filteredUnassigned?.length ?? 0)) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds((filteredUnassigned || []).map((s) => s.userId));
    }
  };

  // Handle Role Change
  const handleUpdateMemberRole = async (teamId: string, userId: string, newRole: TeamMemberRole) => {
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${teamId}/members/${userId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Updated role to ${newRole}`);
        onRefresh();
      } else {
        showToast(data.error || 'Failed to update member role');
      }
    } catch {
      showToast('Error updating member role');
    }
  };

  // Handle Remove Member
  const handleRemoveMember = async (teamId: string, userId: string) => {
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${teamId}/members/${userId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Member removed from team');
        onRefresh();
      } else {
        showToast(data.error || 'Failed to remove member');
      }
    } catch {
      showToast('Error removing member');
    }
  };

  // Handle Lock / Unlock Team
  const handleToggleLock = async (team: ProjectTeam) => {
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${team.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isLocked: !team.isLocked }),
      });
      const data = await res.json();
      if (res.ok && data.team) {
        const lockedNow = Boolean(data.team.isLocked ?? data.team.is_locked);
        showToast(`Team roster ${lockedNow ? 'locked' : 'unlocked'}`);
        onRefresh();
      } else {
        showToast(data.error || 'Failed to update team lock status');
      }
    } catch {
      showToast('Error toggling team lock');
    }
  };

  // Handle Create Team
  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createTeamForm.name.trim() || !createTeamForm.project_title.trim()) {
      showToast('Team name and project title are required');
      return;
    }
    setIsCreatingTeam(true);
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
        onRefresh();
      } else {
        showToast(data.error || 'Failed to create team');
      }
    } catch {
      showToast('Error creating team');
    } finally {
      setIsCreatingTeam(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Header Metrics & Action Bar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#111216] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">Students</span>
            <span className="font-semibold text-zinc-100 tabular-nums">{stats.totalStudents}</span>
          </div>
          <div className="h-3.5 w-px bg-white/[0.08] hidden sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">Teams</span>
            <span className="font-semibold text-zinc-100 tabular-nums">{stats.totalTeams}</span>
          </div>
          <div className="h-3.5 w-px bg-white/[0.08] hidden sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">Assigned</span>
            <span className="font-semibold text-zinc-100 tabular-nums">
              {stats.assignedStudents}
              <span className="text-zinc-500 font-normal ml-1">
                ({stats.totalStudents > 0 ? Math.round((stats.assignedStudents / stats.totalStudents) * 100) : 0}%)
              </span>
            </span>
          </div>
          <div className="h-3.5 w-px bg-white/[0.08] hidden sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">Unassigned</span>
            <span className={`font-semibold tabular-nums ${stats.unassignedStudents > 0 ? 'text-[#FF9100]' : 'text-zinc-100'}`}>
              {stats.unassignedStudents}
            </span>
          </div>
          <div className="h-3.5 w-px bg-white/[0.08] hidden sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">Avg size</span>
            <span className="font-semibold text-zinc-100 tabular-nums">{stats.avgTeamSize}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsAutoAssignModalOpen(true)}
            className="h-8 px-3 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-black text-xs font-medium transition-colors inline-flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Auto-Assign</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const headers = ['Team Name', 'Project Title', 'Status', 'Member Name', 'Member Email', 'Team Role', 'Repository URL'];
              const rows: unknown[][] = [];
              teams.forEach((team) => {
                const repo = (team as any).repoUrl || (team as any).repo_url || '';
                if (!team.members || team.members.length === 0) {
                  rows.push([team.name, team.projectTitle, team.status, '(Unassigned)', '', '', repo]);
                } else {
                  team.members.forEach((m) => {
                    rows.push([
                      team.name,
                      team.projectTitle,
                      team.status,
                      m.userName || 'Student',
                      m.userEmail || '',
                      m.teamRole || 'member',
                      repo,
                    ]);
                  });
                }
              });
              downloadCsvFile(`teams_${classroomId}.csv`, headers, rows);
              showToast(`Exported ${teams.length} project teams`);
            }}
            disabled={teams.length === 0}
            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-zinc-100 text-xs font-medium border border-white/[0.08] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            title="Export project teams roster CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateTeamModalOpen(true)}
            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-zinc-100 text-xs font-medium border border-white/[0.08] transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Team</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
              isSettingsOpen
                ? 'bg-white/[0.08] text-zinc-100 border-white/[0.16]'
                : 'bg-transparent text-zinc-400 border-white/[0.08] hover:text-zinc-100 hover:bg-white/[0.04]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
            {isSettingsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Expandable Formation Settings Panel */}
      {isSettingsOpen && (
        <div className="bg-[#111216] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="border-b border-white/[0.08] pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">Formation settings</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Configure how teams are formed, sized, and customized.
              </p>
            </div>
            <span className="text-[11px] text-zinc-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded-md">
              {settingsForm.formationMode.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Formation Mode */}
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Formation mode</label>
              <select
                value={settingsForm.formationMode}
                onChange={(e) => setSettingsForm({ ...settingsForm, formationMode: e.target.value as any })}
                className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              >
                <option value="teacher_controlled">Teacher-Controlled (Default)</option>
                <option value="teacher_created_student_selected">Teacher-Created, Student-Selected</option>
                <option value="student_created">Student-Created & Open</option>
              </select>
              <p className="text-[11px] text-zinc-500 mt-1">
                {settingsForm.formationMode === 'teacher_controlled' && 'Only teachers can form teams and assign members.'}
                {settingsForm.formationMode === 'teacher_created_student_selected' && 'Teacher sets up team slots; students choose which to join.'}
                {settingsForm.formationMode === 'student_created' && 'Students can create their own teams and invite peers.'}
              </p>
            </div>

            {/* Min & Max Size */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Min size</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={settingsForm.minTeamSize}
                  onChange={(e) => setSettingsForm({ ...settingsForm, minTeamSize: parseInt(e.target.value) || 1 })}
                  className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Max size</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={settingsForm.maxTeamSize}
                  onChange={(e) => setSettingsForm({ ...settingsForm, maxTeamSize: parseInt(e.target.value) || 6 })}
                  className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                />
              </div>
            </div>

            {/* Theme Policy */}
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Cover editing</label>
              <select
                value={settingsForm.themePolicy}
                onChange={(e) => setSettingsForm({ ...settingsForm, themePolicy: e.target.value as any })}
                className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              >
                <option value="approval_required">All team members</option>
                <option value="team_leader">Team leader only</option>
                <option value="teacher_controlled">Teacher & admin only</option>
              </select>
              <p className="text-[11px] text-zinc-500 mt-1">Controls who can change project cover images.</p>
            </div>

            {/* Multiple Teams */}
            <label htmlFor="allow_mult" className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                id="allow_mult"
                checked={settingsForm.allowMultipleTeams}
                onChange={(e) => setSettingsForm({ ...settingsForm, allowMultipleTeams: e.target.checked })}
                className="rounded border-white/[0.15] bg-[#141519] text-[#FF9100] focus:ring-0"
              />
              <span className="text-xs text-zinc-300">Allow multiple teams per student</span>
            </label>
          </div>

          <div className="flex justify-end pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={isSavingSettings}
              className="h-8 px-4 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-black text-xs font-medium transition-colors disabled:opacity-50"
            >
              {isSavingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      )}

      {/* Manual Assignment Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Unassigned Students (5 cols) */}
        <div className="lg:col-span-5 bg-[#111216] border border-white/[0.08] rounded-xl flex flex-col h-[580px] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-zinc-100">Unassigned students</h3>
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  {unassignedStudents?.length ?? 0}
                </span>
              </div>
              {(filteredUnassigned?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors"
                >
                  {(selectedStudentIds?.length ?? 0) === (filteredUnassigned?.length ?? 0) ? 'Clear' : 'Select all'}
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
              <input
                type="text"
                placeholder="Search students..."
                value={unassignedSearch}
                onChange={(e) => setUnassignedSearch(e.target.value)}
                className="w-full h-8 bg-[#141519] border border-white/[0.08] rounded-lg pl-8 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
          </div>

          {/* Student Roster List */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {(filteredUnassigned?.length ?? 0) === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-zinc-500">
                <CheckCircle2 className="w-6 h-6 text-emerald-400/60 mb-2" />
                <p className="text-xs text-zinc-300">All students assigned</p>
              </div>
            ) : (
              (filteredUnassigned || []).map((student) => {
                const isSelected = selectedStudentIds.includes(student.userId);
                return (
                  <div
                    key={student.userId}
                    onClick={() => toggleStudentSelection(student.userId)}
                    className={`px-4 py-2.5 transition-colors cursor-pointer flex items-center gap-3 ${
                      isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'bg-[#FF9100] border-[#FF9100] text-black' : 'border-white/[0.2]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-zinc-100 truncate">{student.name}</div>
                      <div className="text-[11px] text-zinc-500 truncate">{student.email}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick-Assign Bar */}
          <div className="px-4 py-3 border-t border-white/[0.08] bg-[#0e0f12] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{selectedStudentIds?.length ?? 0} selected</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={targetTeamId}
                onChange={(e) => setTargetTeamId(e.target.value)}
                className="flex-1 h-8 bg-[#141519] border border-white/[0.08] rounded-lg px-2.5 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              >
                <option value="">Choose team...</option>
                {(teams || [])
                  .filter((t) => !t.isLocked)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({(t.members?.length ?? 0)}/{t.max_size || settingsForm.maxTeamSize})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={handleManualAssign}
                disabled={isAssigningManual || (selectedStudentIds?.length ?? 0) === 0 || !targetTeamId}
                className="h-8 px-3 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-black text-xs font-medium transition-colors disabled:opacity-40"
              >
                Assign
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Formed Teams Roster (7 cols) */}
        <div className="lg:col-span-7 bg-[#111216] border border-white/[0.08] rounded-xl flex flex-col h-[580px] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-zinc-100">Teams & rosters</h3>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {teams?.length ?? 0}
              </span>
            </div>
          </div>

          {/* Teams list */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {(teams?.length ?? 0) === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-zinc-500">
                <Users className="w-7 h-7 text-zinc-600 mb-2" />
                <p className="text-xs font-medium text-zinc-300">No teams created yet</p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Use Auto-Assign or Create Team above to get started.
                </p>
              </div>
            ) : (
              (teams || []).map((team) => {
                const maxSize = team.max_size || settingsForm.maxTeamSize;
                const theme = THEME_PRESETS[(team.themePreset as ThemePresetId) || 'cortex_signature'] || THEME_PRESETS.cortex_signature;
                const showTeamSub = Boolean(team.name && team.name.trim() !== (team.projectTitle || '').trim());
                return (
                  <div
                    key={team.id}
                    className="bg-[#141519] border border-white/[0.08] rounded-lg overflow-hidden"
                  >
                    {/* Team Header */}
                    <div className="px-3 py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={theme.imageUrl}
                          alt={theme.name}
                          className="w-8 h-8 rounded-md object-cover border border-white/[0.08] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-zinc-100 truncate">
                              {team.projectTitle || team.name}
                            </span>
                            {showTeamSub && (
                              <span className="text-[11px] text-zinc-400 truncate shrink-0">
                                · {team.name}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 tabular-nums">
                            {(team.members?.length ?? 0)} / {maxSize} members
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleLock(team)}
                        title={team.isLocked ? 'Unlock team roster' : 'Lock team roster'}
                        className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                          team.isLocked
                            ? 'text-[#FF9100] bg-[#FF9100]/10 hover:bg-[#FF9100]/20'
                            : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05]'
                        }`}
                      >
                        {team.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {/* Member List */}
                    {(team.members?.length ?? 0) > 0 ? (
                      <div className="border-t border-white/[0.06] divide-y divide-white/[0.05]">
                        {(team.members || []).map((member) => (
                          <div
                            key={member.id}
                            className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-white/[0.02]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-medium shrink-0 ${
                                  member.teamRole === 'leader'
                                    ? 'bg-[#FF9100]/15 text-[#FF9100]'
                                    : 'bg-[#1c1e26] text-zinc-300'
                                }`}
                              >
                                {(member.userName || member.userId).slice(0, 2).toUpperCase()}
                              </div>
                              <span className="text-zinc-200 font-medium truncate">{member.userName || member.userId}</span>
                              {member.userEmail && (
                                <span className="text-[11px] text-zinc-500 truncate hidden sm:inline">
                                  {member.userEmail}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <select
                                value={member.teamRole}
                                onChange={(e) => handleUpdateMemberRole(team.id, member.userId, e.target.value as any)}
                                className="h-6 bg-[#111216] border border-white/[0.08] rounded px-1.5 text-[11px] text-zinc-300 focus:outline-none"
                              >
                                <option value="leader">Leader</option>
                                <option value="member">Member</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => handleRemoveMember(team.id, member.userId)}
                                title="Remove from team"
                                className="p-1 rounded text-zinc-500 hover:text-rose-400 hover:bg-white/[0.05] transition-colors"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="px-3 py-2 border-t border-white/[0.05] text-[11px] text-zinc-500">
                        No members assigned yet
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Auto-Assign Modal */}
      {isAutoAssignModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isPublishingAutoAssign) {
              setIsAutoAssignModalOpen(false);
              setAutoAssignPreview(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="bg-[#0e0f12] border border-white/[0.1] rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Auto-assign students</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Split unassigned students evenly across project teams.
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAutoAssignModalOpen(false);
                  setAutoAssignPreview(null);
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {/* Configuration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#111216] p-4 rounded-lg border border-white/[0.08]">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Split by</label>
                  <select
                    value={autoAssignType}
                    onChange={(e) => {
                      setAutoAssignType(e.target.value as any);
                      setAutoAssignPreview(null);
                    }}
                    className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  >
                    <option value="teams_count">Number of teams</option>
                    <option value="team_size">Students per team</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    {autoAssignType === 'teams_count' ? 'Number of teams' : 'Students per team'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={autoAssignValue}
                    onChange={(e) => {
                      setAutoAssignValue(parseInt(e.target.value) || 1);
                      setAutoAssignPreview(null);
                    }}
                    className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  />
                </div>
              </div>

              {/* Generate Preview Action */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 tabular-nums">
                  {unassignedStudents?.length ?? 0} unassigned student(s)
                </span>
                <button
                  type="button"
                  onClick={handleGeneratePreview}
                  disabled={isPreviewingAutoAssign || (unassignedStudents?.length ?? 0) === 0}
                  className="h-8 px-3.5 rounded-lg bg-[#FF9100] text-black text-xs font-medium hover:bg-[#FF9100]/90 transition-colors inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{isPreviewingAutoAssign ? 'Calculating...' : 'Preview Split'}</span>
                </button>
              </div>

              {/* Preview Distribution Breakdown */}
              {autoAssignPreview && (
                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <div className="bg-[#111216] border border-white/[0.08] rounded-lg p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-zinc-100">Ready to publish</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {autoAssignPreview.distribution.totalStudents} students across {autoAssignPreview.distribution.teamCount} teams.
                      </div>
                    </div>
                    <span className="text-[11px] text-zinc-300 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded-md tabular-nums">
                      Balanced
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto">
                    {autoAssignPreview.distribution.teams.map((t) => (
                      <div
                        key={t.teamIndex}
                        className="bg-[#111216] border border-white/[0.08] rounded-lg p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-100">{t.name}</span>
                          <span className="text-[11px] text-zinc-400 tabular-nums">
                            {t.studentCount} students
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 line-clamp-2">
                          {t.students.map((s) => s.name).join(', ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <div className="text-[11px] text-zinc-500">
                Nothing is saved until you click Publish Teams.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAutoAssignModalOpen(false);
                    setAutoAssignPreview(null);
                  }}
                  className="h-8 px-3 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePublishAutoAssign}
                  disabled={!autoAssignPreview || isPublishingAutoAssign}
                  className="h-8 px-4 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-black text-xs font-medium transition-colors disabled:opacity-40"
                >
                  {isPublishingAutoAssign ? 'Publishing...' : 'Publish Teams'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Team Modal */}
      {isCreateTeamModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isCreatingTeam) {
              setIsCreateTeamModalOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="bg-[#0e0f12] border border-white/[0.1] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">Create project team</h3>
              <button
                onClick={() => setIsCreateTeamModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Team name</label>
                <input
                  type="text"
                  placeholder="e.g. Team Alpha"
                  value={createTeamForm.name}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, name: e.target.value })}
                  required
                  className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Project title</label>
                <input
                  type="text"
                  placeholder="e.g. Distributed Task Scheduler"
                  value={createTeamForm.project_title}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, project_title: e.target.value })}
                  required
                  className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Description</label>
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
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Max size</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={createTeamForm.max_size}
                    onChange={(e) => setCreateTeamForm({ ...createTeamForm, max_size: parseInt(e.target.value) || 5 })}
                    className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Cover image</label>
                  <select
                    value={createTeamForm.theme_preset_id}
                    onChange={(e) => setCreateTeamForm({ ...createTeamForm, theme_preset_id: e.target.value as any })}
                    className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  >
                    {Object.values(THEME_PRESETS).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Repository URL (optional)</label>
                <input
                  type="url"
                  placeholder="https://github.com/org/repo"
                  value={createTeamForm.repo_url}
                  onChange={(e) => setCreateTeamForm({ ...createTeamForm, repo_url: e.target.value })}
                  className="w-full h-9 bg-[#141519] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateTeamModalOpen(false)}
                  className="h-8 px-3 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingTeam}
                  className="h-8 px-4 rounded-lg bg-[#FF9100] text-black text-xs font-medium hover:bg-[#FF9100]/90 transition-colors disabled:opacity-40"
                >
                  {isCreatingTeam ? 'Creating...' : 'Create Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
