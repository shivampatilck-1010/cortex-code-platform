'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Plus,
  Play,
  Lock,
  Check,
  AlertCircle,
  Edit3,
  Eye,
  ListOrdered,
  Users,
  Search,
  RefreshCw,
  BookOpen,
  GitBranch,
  Activity,
  Shield,
  Trash2,
  MoreHorizontal,
  Copy,
} from 'lucide-react';
import { Exam, ExamStatus } from '@/lib/classroom/models';
import { getSebProtocolUri } from '@/lib/classroom/seb-client';
import { copyTextSafely } from '@/lib/classroom/clipboard';
import { ExamBuilderModal } from './ExamBuilderModal';
import { ExamQuestionsManagerModal } from './ExamQuestionsManagerModal';
import { ExamPreviewModal } from './ExamPreviewModal';
import { ExamSubmissionsModal } from './ExamSubmissionsModal';
import { ExamRunnerModal } from './ExamRunnerModal';
import { QuestionBankModal } from './QuestionBankModal';
import { ExamSectionsBranchingModal } from './ExamSectionsBranchingModal';
import { ExamLiveDashboardModal } from './ExamLiveDashboardModal';
import { CortexLockdownTeacherInfoModal } from './CortexLockdownTeacherInfoModal';

interface ExaminationsTabProps {
  classroomId: string;
  isTeacher: boolean;
  currentUser: { id: string; name: string; email: string };
  initialLaunchToken?: string;
  initialExamId?: string;
}

function formatExamWindow(startTs: number, endTs: number): string {
  const start = new Date(startTs);
  const end = new Date(endTs);
  const sameDay = start.toDateString() === end.toDateString();
  const dateOpts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const timeOpts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

  if (sameDay) {
    return `${start.toLocaleDateString([], dateOpts)}, ${start.toLocaleTimeString([], timeOpts)} - ${end.toLocaleTimeString([], timeOpts)}`;
  }
  return `${start.toLocaleDateString([], dateOpts)} ${start.toLocaleTimeString([], timeOpts)} - ${end.toLocaleDateString([], dateOpts)} ${end.toLocaleTimeString([], timeOpts)}`;
}

function getStatusDisplay(status: ExamStatus): { label: string; dot: string; text: string } {
  switch (status) {
    case 'draft':
      return { label: 'Draft', dot: 'bg-zinc-500', text: 'text-zinc-400' };
    case 'scheduled':
      return { label: 'Scheduled', dot: 'bg-sky-400', text: 'text-sky-300' };
    case 'published':
      return { label: 'Open', dot: 'bg-emerald-400', text: 'text-emerald-300' };
    case 'active':
      return { label: 'Live', dot: 'bg-emerald-400', text: 'text-emerald-300' };
    case 'ended':
      return { label: 'Closed', dot: 'bg-zinc-500', text: 'text-zinc-400' };
    case 'results_published':
      return { label: 'Graded', dot: 'bg-amber-400', text: 'text-amber-300' };
    default:
      return { label: String(status), dot: 'bg-zinc-500', text: 'text-zinc-400' };
  }
}

export function ExaminationsTab({
  classroomId,
  isTeacher,
  currentUser,
  initialLaunchToken,
  initialExamId,
}: ExaminationsTabProps) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'draft' | 'active' | 'ended'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuExamId, setOpenMenuExamId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Modals state
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);

  const [isQuestionsOpen, setIsQuestionsOpen] = useState(false);
  const [selectedExamForQuestions, setSelectedExamForQuestions] = useState<Exam | null>(null);

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewExamId, setPreviewExamId] = useState<string | null>(null);

  const [isSubmissionsOpen, setIsSubmissionsOpen] = useState(false);
  const [submissionsExamId, setSubmissionsExamId] = useState<string | null>(null);

  const [isQuestionBankOpen, setIsQuestionBankOpen] = useState(false);
  const [activeRunningExamId, setActiveRunningExamId] = useState<string | null>(initialExamId || null);

  const [isSectionsOpen, setIsSectionsOpen] = useState(false);
  const [selectedExamForSections, setSelectedExamForSections] = useState<Exam | null>(null);

  const [isLiveDashboardOpen, setIsLiveDashboardOpen] = useState(false);
  const [selectedLiveDashboardExamId, setSelectedLiveDashboardExamId] = useState<string | null>(null);

  const [isLockdownInfoOpen, setIsLockdownInfoOpen] = useState(false);
  const [copiedExamId, setCopiedExamId] = useState<string | null>(null);
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);

  const fetchExams = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch(`/api/v1/classrooms/${encodeURIComponent(classroomId)}/exams`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to load examinations');
      }
      const data = await res.json();
      setExams(data.exams || []);
    } catch (err: any) {
      setError(err?.message || 'Error fetching examinations');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (classroomId) {
      fetchExams();
    }
  }, [classroomId]);

  useEffect(() => {
    if (!openMenuExamId) return;

    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuExamId(null);
        setConfirmDeleteExamId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuExamId(null);
        setConfirmDeleteExamId(null);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenuExamId]);

  const handleDeleteExam = async (examId: string) => {
    try {
      setConfirmDeleteExamId(null);
      setOpenMenuExamId(null);
      const res = await fetch(
        `/api/v1/classrooms/${encodeURIComponent(classroomId)}/exams/${encodeURIComponent(examId)}`,
        {
          method: 'DELETE',
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete examination');
      }
      setExams((prev) => prev.filter((e) => e.id !== examId));
    } catch (err: any) {
      setError(err.message || 'Failed to delete examination');
    }
  };

  const handleTogglePublish = async (exam: Exam) => {
    const targetStatus = exam.status === 'draft' ? 'published' : 'draft';
    try {
      const res = await fetch(
        `/api/v1/classrooms/${encodeURIComponent(classroomId)}/exams/${encodeURIComponent(exam.id)}/publish`,
        {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: targetStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update publication status');
      }
      const data = await res.json();
      setExams((prev) => prev.map((e) => (e.id === exam.id ? { ...e, status: data.status } : e)));
    } catch (err: any) {
      setError(err.message || 'Failed to update publication status');
    }
  };

  const filteredExams = (exams || []).filter((exam) => {
    if (filter === 'draft' && exam.status !== 'draft') return false;
    if (
      filter === 'active' &&
      exam.status !== 'active' &&
      exam.status !== 'published' &&
      exam.status !== 'scheduled'
    ) {
      return false;
    }
    if (filter === 'ended' && exam.status !== 'ended' && exam.status !== 'results_published') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (exam.title || '').toLowerCase().includes(q) || (exam.description || '').toLowerCase().includes(q);
    }
    return true;
  });

  const filterTabs: Array<{ id: 'all' | 'draft' | 'active' | 'ended'; label: string }> = [
    { id: 'all', label: `All (${exams?.length ?? 0})` },
    ...(isTeacher ? [{ id: 'draft' as const, label: `Drafts (${(exams ?? []).filter((e) => e.status === 'draft').length})` }] : []),
    { id: 'active', label: 'Open & Scheduled' },
    { id: 'ended', label: 'Past' },
  ];

  return (
    <div className="flex-1 flex flex-col p-5 sm:p-8 max-w-5xl w-full mx-auto space-y-6 overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100 tracking-tight">Examinations</h2>
          <p className="text-[13px] text-zinc-400 mt-0.5">
            {isTeacher
              ? 'Create exams, manage questions, and review student submissions.'
              : 'Take scheduled course exams and review your grades.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={fetchExams}
            disabled={isLoading}
            className="h-8 w-8 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-100 border border-white/[0.08] flex items-center justify-center transition-colors"
            title="Refresh"
            aria-label="Refresh examinations"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {isTeacher && (
            <>
              <button
                type="button"
                onClick={() => setIsLockdownInfoOpen(true)}
                className="h-8 px-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 hover:text-zinc-100 border border-white/[0.08] font-medium text-xs transition-colors flex items-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5 text-zinc-400" />
                <span>Lockdown</span>
              </button>
              <button
                type="button"
                onClick={() => setIsQuestionBankOpen(true)}
                className="h-8 px-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 hover:text-zinc-100 border border-white/[0.08] font-medium text-xs transition-colors flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                <span>Question Bank</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingExam(null);
                  setIsBuilderOpen(true);
                }}
                className="h-8 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                <span>New Exam</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-1 flex-wrap">
          {filterTabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white/[0.08] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="absolute left-3 top-2 w-3.5 h-3.5 text-zinc-500" />
          <input
            type="text"
            placeholder="Search exams..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 bg-[#0c0d0f] border border-white/[0.08] rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="px-3.5 py-2.5 bg-rose-950/30 border border-rose-500/30 text-rose-200 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {isLoading && (exams?.length ?? 0) === 0 && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-[#0b0c0e] border border-white/[0.06] rounded-xl animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && (filteredExams?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-14 border border-dashed border-white/[0.1] rounded-xl text-center space-y-2.5">
          <FileText className="w-8 h-8 text-zinc-600" />
          <h3 className="text-sm font-medium text-zinc-300">No examinations found</h3>
          <p className="text-xs text-zinc-500 max-w-sm">
            {isTeacher
              ? 'Create an exam to add multiple-choice, numerical, or coding problems.'
              : 'No exams are scheduled for you in this class right now.'}
          </p>
          {isTeacher && (
            <button
              type="button"
              onClick={() => {
                setEditingExam(null);
                setIsBuilderOpen(true);
              }}
              className="mt-2 h-8 px-3.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Exam</span>
            </button>
          )}
        </div>
      )}

      {/* Examinations List */}
      <div className="space-y-3">
        {filteredExams.map((exam) => {
          const now = Date.now();
          const isBeforeStart = now < exam.startTime;
          const isAfterEnd = now > exam.endTime;
          const studentState = (exam as any).studentState;
          const statusMeta = getStatusDisplay(exam.status);

          if (!isTeacher) {
            const noAttempts =
              studentState?.attemptsRemaining !== undefined && studentState?.attemptsRemaining <= 0;
            const cannotStart = isBeforeStart || isAfterEnd || noAttempts;

            return (
              <div
                key={exam.id}
                className="bg-[#0b0c0e] border border-white/[0.08] hover:border-white/[0.16] rounded-xl p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-[15px] font-semibold text-zinc-100">{exam.title}</h3>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.text}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                      {statusMeta.label}
                    </span>
                    {exam.securityLevel !== 'standard' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded-md">
                        <Lock className="w-3 h-3" />
                        {exam.securityLevel === 'seb' ? 'SEB Required' : 'Lockdown'}
                      </span>
                    )}
                  </div>

                  {exam.description && (
                    <p className="text-[13px] text-zinc-400 line-clamp-2 max-w-2xl leading-relaxed">
                      {exam.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 tabular-nums pt-0.5">
                    <span>{exam.durationMinutes} min</span>
                    <span className="text-zinc-600">·</span>
                    <span>{exam.questionCount || 0} questions</span>
                    <span className="text-zinc-600">·</span>
                    <span>
                      {exam.totalMarks} marks (pass {exam.passingMarks})
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span>
                      {studentState?.attemptsRemaining !== undefined
                        ? `${studentState.attemptsRemaining} of ${exam.attemptsAllowed} attempts left`
                        : `${exam.attemptsAllowed} ${exam.attemptsAllowed === 1 ? 'attempt' : 'attempts'}`}
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-500">{formatExamWindow(exam.startTime, exam.endTime)}</span>
                  </div>
                </div>

                {/* Student Action */}
                <div className="flex items-center gap-2.5 shrink-0">
                  {studentState?.isSubmitted ? (
                    <div className="flex items-center gap-3">
                      {studentState?.latestScore !== null && (
                        <span className="text-sm font-semibold text-zinc-100 tabular-nums">
                          {studentState.latestScore} / {exam.totalMarks}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                        <Check className="w-3.5 h-3.5" />
                        Submitted
                      </span>
                    </div>
                  ) : studentState?.hasActiveSession ? (
                    <>
                      {exam.securityLevel === 'seb' && (
                        <a
                          href={getSebProtocolUri(`/api/v1/classrooms/${classroomId}/exams/${exam.id}/seb-config`)}
                          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-100 text-xs font-medium transition-colors flex items-center gap-1.5"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Launch SEB</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveRunningExamId(exam.id)}
                        className="h-8 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition-colors flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Resume Exam</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {exam.securityLevel === 'seb' && !isBeforeStart && !isAfterEnd && (
                        <a
                          href={getSebProtocolUri(`/api/v1/classrooms/${classroomId}/exams/${exam.id}/seb-config`)}
                          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-100 text-xs font-medium transition-colors flex items-center gap-1.5"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Launch SEB</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveRunningExamId(exam.id)}
                        disabled={cannotStart}
                        className={`h-8 px-4 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                          cannotStart
                            ? 'bg-white/[0.04] text-zinc-500 border border-white/[0.08] cursor-not-allowed'
                            : 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                        }`}
                      >
                        {!cannotStart && <Play className="w-3.5 h-3.5 fill-current" />}
                        <span>
                          {isBeforeStart
                            ? 'Not Open Yet'
                            : isAfterEnd
                              ? 'Window Closed'
                              : noAttempts
                                ? 'No Attempts Left'
                                : exam.securityLevel === 'restricted'
                                  ? 'Open in Lockdown'
                                  : exam.securityLevel === 'seb'
                                    ? 'Open Exam'
                                    : 'Start Exam'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          }

          /* Teacher Exam Row */
          const menuOpen = openMenuExamId === exam.id;

          return (
            <div
              key={exam.id}
              className="bg-[#0b0c0e] border border-white/[0.08] hover:border-white/[0.16] rounded-xl px-5 py-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-[15px] font-semibold text-zinc-100">{exam.title}</h3>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.text}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                    {statusMeta.label}
                  </span>
                  {exam.securityLevel !== 'standard' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded-md">
                      <Lock className="w-3 h-3" />
                      {exam.securityLevel === 'seb' ? 'SEB' : 'Lockdown'}
                    </span>
                  )}
                </div>

                {exam.description && (
                  <p className="text-[13px] text-zinc-400 line-clamp-1 max-w-2xl">{exam.description}</p>
                )}

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 tabular-nums">
                  <span>{exam.durationMinutes} min</span>
                  <span className="text-zinc-600">·</span>
                  <span>
                    {exam.totalMarks} marks (pass {exam.passingMarks})
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span>
                    {exam.attemptsAllowed} {exam.attemptsAllowed === 1 ? 'attempt' : 'attempts'}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="text-zinc-500">{formatExamWindow(exam.startTime, exam.endTime)}</span>
                </div>
              </div>

              {/* Streamlined Actions: 2 primary + optional Publish + overflow menu */}
              <div
                className="flex items-center gap-2 shrink-0"
                ref={menuOpen ? menuContainerRef : undefined}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExamForQuestions(exam);
                    setIsQuestionsOpen(true);
                  }}
                  className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors flex items-center gap-1.5"
                >
                  <ListOrdered className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Questions ({exam.questionCount || 0})</span>
                </button>

                {exam.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLiveDashboardExamId(exam.id);
                      setIsLiveDashboardOpen(true);
                    }}
                    className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-100 transition-colors flex items-center gap-1.5"
                  >
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Monitor</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSubmissionsExamId(exam.id);
                      setIsSubmissionsOpen(true);
                    }}
                    className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors flex items-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Submissions</span>
                  </button>
                )}

                {exam.status === 'draft' && (
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(exam)}
                    className="h-8 px-3 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-semibold transition-colors"
                  >
                    Publish
                  </button>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenuExamId(menuOpen ? null : exam.id)}
                    aria-label="More exam actions"
                    aria-expanded={menuOpen}
                    className="h-8 w-8 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition-colors"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 top-10 w-48 bg-[#121317] border border-white/[0.1] rounded-xl shadow-2xl py-1.5 z-30 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuExamId(null);
                          if (exam.status === 'active') {
                            setSubmissionsExamId(exam.id);
                            setIsSubmissionsOpen(true);
                          } else {
                            setSelectedLiveDashboardExamId(exam.id);
                            setIsLiveDashboardOpen(true);
                          }
                        }}
                        className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                      >
                        {exam.status === 'active' ? (
                          <>
                            <Users className="w-3.5 h-3.5 text-zinc-400" />
                            <span>Submissions</span>
                          </>
                        ) : (
                          <>
                            <Activity className="w-3.5 h-3.5 text-zinc-400" />
                            <span>Live Monitor</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuExamId(null);
                          setSelectedExamForSections(exam);
                          setIsSectionsOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                      >
                        <GitBranch className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Sections &amp; Branching</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuExamId(null);
                          setPreviewExamId(exam.id);
                          setIsPreviewOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuExamId(null);
                          setEditingExam(exam);
                          setIsBuilderOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Edit Settings</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (typeof window === 'undefined') return;
                          const url = `${window.location.origin}/classroom/${encodeURIComponent(classroomId)}/exam/${encodeURIComponent(exam.id)}`;
                          const ok = await copyTextSafely(url);
                          if (ok) {
                            setCopiedExamId(exam.id);
                            setTimeout(() => {
                              setCopiedExamId((prev) => (prev === exam.id ? null : prev));
                              setOpenMenuExamId((prev) => (prev === exam.id ? null : prev));
                            }, 650);
                          }
                        }}
                        className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                      >
                        {copiedExamId === exam.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-400" />
                        )}
                        <span className={copiedExamId === exam.id ? 'text-emerald-300' : ''}>
                          {copiedExamId === exam.id ? 'Link Copied' : 'Copy Exam Link'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuExamId(null);
                          handleTogglePublish(exam);
                        }}
                        className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{exam.status === 'draft' ? 'Publish' : 'Unpublish'}</span>
                      </button>

                      <div className="my-1 border-t border-white/[0.08]" />

                      {confirmDeleteExamId === exam.id ? (
                        <div className="px-3 py-2 space-y-1.5 bg-rose-950/30 border-t border-rose-500/20">
                          <p className="text-[11px] text-rose-200 leading-snug">
                            Delete exam and all attempts permanently?
                          </p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteExam(exam.id)}
                              className="flex-1 px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold transition-colors"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteExamId(null)}
                              className="flex-1 px-2 py-1 rounded bg-white/[0.08] hover:bg-white/[0.14] text-zinc-200 text-[11px] transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteExamId(exam.id)}
                          className="w-full px-3 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Exam</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modals */}
      {isBuilderOpen && (
        <ExamBuilderModal
          classroomId={classroomId}
          existingExam={editingExam}
          onClose={() => {
            setIsBuilderOpen(false);
            setEditingExam(null);
          }}
          onSaved={() => {
            setIsBuilderOpen(false);
            setEditingExam(null);
            fetchExams();
          }}
        />
      )}

      {isQuestionsOpen && selectedExamForQuestions && (
        <ExamQuestionsManagerModal
          classroomId={classroomId}
          exam={selectedExamForQuestions}
          onClose={() => {
            setIsQuestionsOpen(false);
            setSelectedExamForQuestions(null);
            fetchExams();
          }}
        />
      )}

      {isPreviewOpen && previewExamId && (
        <ExamPreviewModal
          classroomId={classroomId}
          examId={previewExamId}
          onClose={() => {
            setIsPreviewOpen(false);
            setPreviewExamId(null);
          }}
        />
      )}

      {isSubmissionsOpen && submissionsExamId && (
        <ExamSubmissionsModal
          classroomId={classroomId}
          examId={submissionsExamId}
          onClose={() => {
            setIsSubmissionsOpen(false);
            setSubmissionsExamId(null);
          }}
        />
      )}

      {activeRunningExamId && (
        <ExamRunnerModal
          classroomId={classroomId}
          examId={activeRunningExamId}
          currentUser={currentUser}
          initialLaunchToken={initialLaunchToken}
          onClose={() => {
            setActiveRunningExamId(null);
            fetchExams();
          }}
        />
      )}

      {isQuestionBankOpen && <QuestionBankModal onClose={() => setIsQuestionBankOpen(false)} />}

      {isSectionsOpen && selectedExamForSections && (
        <ExamSectionsBranchingModal
          classroomId={classroomId}
          exam={selectedExamForSections}
          onClose={() => {
            setIsSectionsOpen(false);
            setSelectedExamForSections(null);
            fetchExams();
          }}
          onUpdated={fetchExams}
        />
      )}

      {isLiveDashboardOpen && selectedLiveDashboardExamId && (
        <ExamLiveDashboardModal
          classroomId={classroomId}
          examId={selectedLiveDashboardExamId}
          onClose={() => {
            setIsLiveDashboardOpen(false);
            setSelectedLiveDashboardExamId(null);
            fetchExams();
          }}
        />
      )}

      {isLockdownInfoOpen && <CortexLockdownTeacherInfoModal onClose={() => setIsLockdownInfoOpen(false)} />}
    </div>
  );
}
