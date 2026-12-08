import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { useFocusTrap } from '@/lib/classroom/useFocusTrap';
import {
  Assignment,
  AssignmentSubmission,
  TestResult,
  AssignmentStatus,
} from '@/types/assignments';
import { DEFAULT_ASSIGNMENTS } from './assignmentDefaults';
import {
  loadAssignments,
  saveAssignments,
  loadSubmissions,
  saveSubmissions,
} from './assignmentPersistence';
import { evaluateAssignmentCodeWithSandbox } from './assignmentEvaluator';
import { AssignmentModal } from './AssignmentModal';
import { GradingDrawer } from './GradingDrawer';
import { MonacoCodeEditor } from '@/components/editor/MonacoCodeEditor';
import {
  PracticeBottomTab,
  PracticeWorkspace,
  PracticeWorkspaceResultSummary,
} from '@/components/practice/PracticeWorkspace';
import {
  PracticeSubmissionRecord,
  ProblemDetailsPanel,
} from '@/components/panels/ProblemDetailsPanel';
import { getLanguageConfig } from '@/config/languages';
import { getMonacoLanguage } from '@/lib/editor/language-detector';
import { Challenge } from '@/lib/challenges/challenges-data';
import { ProjectFile, TestCase as ExecTestCase } from '@/lib/execution/types';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  FileCode,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';

function normalizeServerDifficulty(raw: unknown): Assignment['difficulty'] {
  if (raw === 'Easy' || raw === 'Medium' || raw === 'Hard') return raw;
  if (raw === 'Beginner') return 'Easy';
  if (raw === 'Advanced') return 'Hard';
  return 'Medium';
}

function normalizeServerTestResults(rawResults: unknown): TestResult[] {
  if (!Array.isArray(rawResults)) return [];
  return rawResults.map((tr: any, idx: number) => {
    const numericId =
      typeof tr?.id === 'number' && Number.isFinite(tr.id)
        ? tr.id
        : Number.isFinite(Number(tr?.testCaseId))
        ? Number(tr.testCaseId)
        : idx + 1;
    const passed =
      typeof tr?.passed === 'boolean'
        ? tr.passed
        : tr?.status === 'passed';
    const rawTime = tr?.runtimeMs ?? tr?.executionTimeMs;
    const runtimeMs = typeof rawTime === 'number' && Number.isFinite(rawTime) ? rawTime : 0;
    const errorType: TestResult['errorType'] =
      tr?.errorType ||
      (tr?.status === 'timeout'
        ? 'timeout'
        : tr?.status === 'error'
        ? 'runtime_error'
        : undefined);
    return {
      id: numericId,
      passed,
      input: String(tr?.input ?? ''),
      expectedOutput: String(tr?.expectedOutput ?? ''),
      actualOutput: String(tr?.actualOutput ?? ''),
      runtimeMs,
      error: tr?.error,
      errorType,
    };
  });
}

function mapAssignmentLanguageId(rawLang?: string): string {
  const lower = (rawLang || '').toLowerCase();
  if (lower.includes('c++') || lower === 'cpp') return 'cpp';
  if (lower.includes('python') || lower === 'py') return 'python';
  if (lower.includes('typescript') || lower === 'ts') return 'typescript';
  if (lower.includes('rust') || lower === 'rs') return 'rust';
  if (lower.includes('sql')) return 'sql';
  if (lower.includes('java') && !lower.includes('javascript')) return 'java';
  return 'javascript';
}

function getAssignmentExtension(langId: string): string {
  const cfg = getLanguageConfig(langId);
  if (cfg?.fileExtension) return cfg.fileExtension.replace(/^\./, '');
  switch (langId) {
    case 'cpp':
      return 'cpp';
    case 'python':
      return 'py';
    case 'typescript':
      return 'ts';
    case 'rust':
      return 'rs';
    case 'sql':
      return 'sql';
    case 'java':
      return 'java';
    default:
      return 'js';
  }
}

function buildLabTopicTags(title: string, category?: string): string[] {
  const tags: string[] = [];
  if (category && category.trim()) tags.push(category.trim());
  const lower = (title || '').toLowerCase();
  if (lower.includes('tree') || lower.includes('avl') || lower.includes('red-black')) {
    tags.push('Trees');
  }
  if (lower.includes('hash')) tags.push('Hash Table');
  if (lower.includes('graph') || lower.includes('bfs') || lower.includes('dfs')) {
    tags.push('Graphs');
  }
  if (lower.includes('dp') || lower.includes('dynamic')) tags.push('Dynamic Programming');
  if (tags.length === 0) tags.push('Lab Task');
  return Array.from(new Set(tags)).slice(0, 4);
}

function buildDefaultPracticeCases(
  assignment: Assignment,
  includeHidden: boolean
): ExecTestCase[] {
  const allCases = assignment.testCases || [];
  const visible = includeHidden ? allCases : allCases.filter((tc) => !tc.isHidden);
  if (visible.length === 0) {
    return [
      {
        id: 'custom_1',
        name: 'Case 1',
        stdin: '',
        expectedStdout: '',
        isHidden: false,
      },
    ];
  }
  return visible.map((tc, idx) => ({
    id: String(tc.id ?? idx + 1),
    name: tc.name || `Case ${idx + 1}`,
    stdin: tc.input || '',
    expectedStdout: tc.expectedOutput || '',
    isHidden: Boolean(tc.isHidden),
    timeMs: tc.runtimeMs,
  }));
}

function formatLabConsoleOutput(
  results: TestResult[],
  summaryMessage: string,
  maskHidden: boolean,
  assignment: Assignment
): string {
  const hiddenIds = new Set(
    (assignment.testCases || [])
      .filter((tc) => Boolean(tc.isHidden))
      .map((tc) => String(tc.id))
  );
  const lines = results.map((r, idx) => {
    const isHidden = maskHidden && hiddenIds.has(String(r.id));
    const header = `Case ${idx + 1} (${r.passed ? 'Passed' : 'Failed'} · ${r.runtimeMs}ms)`;
    if (isHidden) {
      return `${header}: [Hidden test case]`;
    }
    if (r.error) {
      return `${header}:\n  Error: ${r.error}\n  Output: ${r.actualOutput || '(none)'}`;
    }
    return `${header}:\n  Input: ${r.input || '(none)'}\n  Output: ${r.actualOutput || '(empty)'}\n  Expected: ${r.expectedOutput}`;
  });
  return [summaryMessage, ...lines].filter(Boolean).join('\n\n');
}

const EMPTY_BREAKPOINTS: number[] = [];

export const AssignmentsModule: React.FC = () => {
  const { setActiveModule, showToast, userRole, session, currentUserId, currentUserName, currentUserEmail, liveSessionToken, signalingClient } = useClassroom();
  const classroomId = session?.id || '';
  const [isLoadingServerAssignments, setIsLoadingServerAssignments] = useState(false);

  // State: Assignments and Submissions with localStorage persistence
  const [assignments, setAssignments] = useState<Assignment[]>(() => {
    const loaded = loadAssignments(classroomId);
    return loaded && loaded.length > 0 ? loaded : DEFAULT_ASSIGNMENTS;
  });

  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>(() => {
    const loaded = loadSubmissions(classroomId);
    return loaded && loaded.length > 0 ? loaded : [];
  });

  // Selected assignment
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(() => {
    return assignments[0]?.id || 'lab-04';
  });

  // Load authoritative assignments from Cortex classroom API
  useEffect(() => {
    if (!classroomId || typeof window === 'undefined') return;
    let isMounted = true;
    setIsLoadingServerAssignments(true);

    const headers: Record<string, string> = {};
    if (liveSessionToken) {
      headers['Authorization'] = `Bearer ${liveSessionToken}`;
    }

    fetch(`/api/v1/classrooms/${encodeURIComponent(classroomId)}/assignments`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !data?.assignments || !Array.isArray(data.assignments) || data.assignments.length === 0) return;

        const serverMapped: Assignment[] = data.assignments.map((a: any) => ({
          id: a.id,
          title: a.title,
          description: a.description || a.instructions || '',
          instructions: a.instructions || '',
          points: typeof a.maxMarks === 'number' ? a.maxMarks : (typeof a.points === 'number' ? a.points : 100),
          status: a.status || 'published',
          starterCode: a.starterCode || a.startercode || '',
          starterLanguage: a.language || 'C++17',
          difficulty: normalizeServerDifficulty(a.difficulty),
          category: 'Core Curriculum',
          dueTime: a.dueAt ? new Date(a.dueAt).toLocaleDateString() : 'End of Lecture',
          deadlineTimestamp: a.dueAt || Date.now() + 86400000,
          testCases: Array.isArray(a.testCases) ? a.testCases.map((tc: any, idx: number) => ({
            id:
              typeof tc.id === 'number' && Number.isFinite(tc.id)
                ? tc.id
                : Number.isFinite(Number(tc.id))
                ? Number(tc.id)
                : idx + 1,
            name: tc.name || `Test Case ${idx + 1}`,
            input: tc.input || '',
            expectedOutput: tc.expectedOutput || '',
            isHidden: Boolean(tc.visibility === 'hidden' || tc.isHidden),
            weight: typeof tc.weight === 'number' ? tc.weight : 25,
          })) : [],
          rubricCriteria: Array.isArray(a.rubric)
            ? a.rubric.map((rc: any, idx: number) => ({
                id: rc.id || `crit-${idx + 1}`,
                title: rc.title || rc.name || `Criterion ${idx + 1}`,
                maxPoints: typeof rc.maxPoints === 'number' ? rc.maxPoints : 0,
                description: rc.description || '',
              }))
            : [],
          createdAt: a.createdAt || Date.now(),
          updatedAt: a.updatedAt || Date.now(),
        }));

        setAssignments(serverMapped);
        if (serverMapped[0]) {
          setSelectedAssignmentId((prev) =>
            serverMapped.some((item) => item.id === prev) ? prev : serverMapped[0].id
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoadingServerAssignments(false);
      });

    return () => { isMounted = false; };
  }, [classroomId, liveSessionToken]);

  // Load real classroom submissions from backend for grading & student status
  useEffect(() => {
    if (!classroomId || typeof window === 'undefined') return;
    let isMounted = true;
    const headers: Record<string, string> = {};
    if (liveSessionToken) {
      headers['Authorization'] = `Bearer ${liveSessionToken}`;
    }
    fetch(`/api/v1/classrooms/${encodeURIComponent(classroomId)}/submissions`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !Array.isArray(data?.submissions)) return;
        const mapped: AssignmentSubmission[] = data.submissions.map((s: any) => ({
          id: s.id,
          assignmentId: s.assignmentId,
          studentId: s.studentId,
          studentName: s.studentName || 'Student',
          studentEmail: s.studentEmail || '',
          attemptNumber: s.version || s.attemptNumber || 1,
          code: s.code || '',
          language: s.language || 'C++17',
          testResults: normalizeServerTestResults(s.testResults),
          status: s.grade?.releasedAt ? 'graded' : 'submitted',
          score: s.grade?.finalScore ?? s.score ?? 0,
          maxScore: s.maxScore || 100,
          teacherFeedback: s.feedback?.content || undefined,
          rubricScores: s.grade?.rubricScores || undefined,
          submittedAt: s.submittedAt || Date.now(),
          gradedAt: s.grade?.releasedAt || s.grade?.gradedAt || undefined,
        }));
        if (mapped.length > 0) {
          setSubmissions(mapped);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, [classroomId, liveSessionToken]);

  // Real-time assignment/submission/grade sync across classroom peers
  useEffect(() => {
    if (!signalingClient) return;
    const unsub = signalingClient.onMessage((envelope) => {
      if (envelope?.type !== 'CLASSROOM_EVENT') return;
      const evt = envelope.payload?.eventName;
      const d = envelope.payload?.data;
      if (!evt || !d) return;
      if (evt === 'ASSIGNMENT_CREATED' && d.assignment) {
        setAssignments((prev) => (prev.some((a) => a.id === d.assignment.id) ? prev : [d.assignment, ...prev]));
      } else if (evt === 'ASSIGNMENT_UPDATED' && d.assignment) {
        setAssignments((prev) => prev.map((a) => (a.id === d.assignment.id ? d.assignment : a)));
        setCustomCasesMap((prev) => {
          if (!(d.assignment.id in prev)) return prev;
          const next = { ...prev };
          delete next[d.assignment.id];
          return next;
        });
      } else if (evt === 'ASSIGNMENT_DELETED' && d.assignmentId) {
        setAssignments((prev) => prev.filter((a) => a.id !== d.assignmentId));
      } else if (evt === 'ASSIGNMENT_SUBMITTED' && d.submission) {
        setSubmissions((prev) => (prev.some((s) => s.id === d.submission.id) ? prev : [d.submission, ...prev]));
      } else if (evt === 'ASSIGNMENT_GRADED' && d.submissionId) {
        setSubmissions((prev) =>
          prev.map((s) =>
            s.id === d.submissionId
              ? { ...s, score: d.score, teacherFeedback: d.feedback, rubricScores: d.rubricScores, status: 'graded', gradedAt: Date.now() }
              : s
          )
        );
      }
    });
    return () => { unsub(); };
  }, [signalingClient]);

  // Filter state for teacher view & Practice workbench drawer
  const [statusFilter, setStatusFilter] = useState<'all' | AssignmentStatus>('all');
  const [drawerSearch, setDrawerSearch] = useState('');
  const [drawerDiffFilter, setDrawerDiffFilter] = useState<'all' | 'Easy' | 'Medium' | 'Hard'>('all');
  const [isQuestionDrawerOpen, setIsQuestionDrawerOpen] = useState(false);

  // Practice workbench layout & editor preferences
  const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
  const [leftMaximized, setLeftMaximized] = useState(false);
  const [bottomTab, setBottomTab] = useState<PracticeBottomTab>('testcase');
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);
  const [customCasesMap, setCustomCasesMap] = useState<Record<string, ExecTestCase[]>>({});
  const [lastResultMap, setLastResultMap] = useState<
    Record<string, PracticeWorkspaceResultSummary | null>
  >({});
  const [consoleOutputMap, setConsoleOutputMap] = useState<Record<string, string>>({});
  const [runningMode, setRunningMode] = useState<'run' | 'submit' | null>(null);
  const [fontSize, setFontSize] = useState(13);
  const [tabSize, setTabSize] = useState(4);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const formatFnRef = useRef<(() => void) | null>(null);

  // Modals and Drawers
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [assignmentToEdit, setAssignmentToEdit] = useState<Assignment | null>(null);
  const [isGradingDrawerOpen, setIsGradingDrawerOpen] = useState(false);
  const [assignmentToDelete, setAssignmentToDelete] = useState<Assignment | null>(null);
  const deleteModalRef = useRef<HTMLDivElement | null>(null);
  const questionDrawerRef = useRef<HTMLDivElement | null>(null);

  const handleCloseCreateModal = useCallback(() => {
    setIsCreateModalOpen(false);
    setAssignmentToEdit(null);
  }, []);

  const handleCloseGradingDrawer = useCallback(() => {
    setIsGradingDrawerOpen(false);
  }, []);

  const handleCloseDeleteModal = useCallback(() => {
    setAssignmentToDelete(null);
  }, []);

  const handleCloseQuestionDrawer = useCallback(() => {
    setIsQuestionDrawerOpen(false);
  }, []);

  useFocusTrap(deleteModalRef, Boolean(assignmentToDelete), handleCloseDeleteModal);
  useFocusTrap(questionDrawerRef, isQuestionDrawerOpen, handleCloseQuestionDrawer);

  // Filtered assignments list (must precede selectedAssignment so students never land on drafts)
  const filteredAssignments = useMemo(() => {
    let list = assignments;
    if (userRole !== 'teacher') {
      list = list.filter((a) => a.status === 'published');
    } else if (statusFilter !== 'all') {
      list = list.filter((a) => a.status === statusFilter);
    }
    return list;
  }, [assignments, statusFilter, userRole]);

  // Active assignment object
  const selectedAssignment = useMemo(() => {
    const pool = filteredAssignments.length > 0 ? filteredAssignments : assignments;
    return (
      pool.find((a) => a.id === selectedAssignmentId) ||
      assignments.find((a) => a.id === selectedAssignmentId) ||
      pool[0] ||
      DEFAULT_ASSIGNMENTS[0]
    );
  }, [filteredAssignments, assignments, selectedAssignmentId]);

  // Code editor state per assignment
  const [codeBuffers, setCodeBuffers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    DEFAULT_ASSIGNMENTS.forEach((a) => {
      initial[a.id] = a.starterCode;
    });
    return initial;
  });

  // Test execution state per assignment
  const [testResultsMap, setTestResultsMap] = useState<Record<string, TestResult[]>>({});
  const [hasRunTestsMap, setHasRunTestsMap] = useState<Record<string, boolean>>({});
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active student identity from authenticated classroom context
  const currentStudentId = currentUserId || '';
  const currentStudentName = currentUserName || 'Student';
  const currentStudentEmail = currentUserEmail || '';

  // Synchronize localStorage on assignments changes
  useEffect(() => {
    saveAssignments(assignments, classroomId);
  }, [assignments, classroomId]);

  // Synchronize localStorage on submissions changes
  useEffect(() => {
    saveSubmissions(submissions, classroomId);
  }, [submissions, classroomId]);

  // Initialize starter code when new assignment selected if not present
  useEffect(() => {
    if (selectedAssignment && !(selectedAssignment.id in codeBuffers)) {
      setCodeBuffers((prev) => ({
        ...prev,
        [selectedAssignment.id]: selectedAssignment.starterCode,
      }));
    }
  }, [selectedAssignment, codeBuffers]);

  useEffect(() => {
    setActiveCaseIdx(0);
  }, [selectedAssignment.id]);

  // Current code buffer
  const currentCode = codeBuffers[selectedAssignment.id] ?? selectedAssignment.starterCode;

  // Normalized language & Monaco file descriptors
  const activeLangId = useMemo(
    () => mapAssignmentLanguageId(selectedAssignment.starterLanguage),
    [selectedAssignment.starterLanguage]
  );
  const editorFileId = `lab-${selectedAssignment.id}`;
  const editorFileName = useMemo(
    () => `solution.${getAssignmentExtension(activeLangId)}`,
    [activeLangId]
  );
  const editorFiles = useMemo<ProjectFile[]>(
    () => [
      {
        id: editorFileId,
        name: editorFileName,
        path: `/${editorFileName}`,
        content: currentCode,
      },
    ],
    [editorFileId, editorFileName, currentCode]
  );

  // Current test run status
  const hasTestsRun = !!hasRunTestsMap[selectedAssignment.id];
  const currentTestResults = testResultsMap[selectedAssignment.id] || [];

  // Default visible test cases vs user-editable test cases in the bottom Testcase tab
  const defaultPracticeCases = useMemo(
    () => buildDefaultPracticeCases(selectedAssignment, userRole === 'teacher'),
    [selectedAssignment, userRole]
  );

  const activePracticeCases = useMemo<ExecTestCase[]>(() => {
    const baseCases = customCasesMap[selectedAssignment.id] || defaultPracticeCases;
    const resultById = new Map<string, TestResult>();
    currentTestResults.forEach((r) => resultById.set(String(r.id), r));
    return baseCases.map((tc, idx) => {
      const res =
        currentTestResults.length === baseCases.length
          ? currentTestResults[idx]
          : resultById.get(String(tc.id)) ?? currentTestResults[idx];
      if (!hasTestsRun || !res) {
        return { ...tc, passed: undefined, actualStdout: undefined, error: undefined };
      }
      const maskHidden = Boolean(tc.isHidden) && userRole !== 'teacher';
      return {
        ...tc,
        passed: res.passed,
        actualStdout: maskHidden ? '[Hidden]' : res.actualOutput,
        error: maskHidden && res.error ? 'Failed hidden test case' : res.error,
        timeMs: res.runtimeMs ?? tc.timeMs,
      };
    });
  }, [
    customCasesMap,
    selectedAssignment.id,
    defaultPracticeCases,
    currentTestResults,
    hasTestsRun,
    userRole,
  ]);

  // Current user's latest submission for this assignment
  const userSubmission = useMemo(() => {
    const studentAttempts = submissions.filter(
      (s) => s.assignmentId === selectedAssignment.id && s.studentId === currentStudentId
    );
    if (studentAttempts.length === 0) return undefined;
    return [...studentAttempts].sort((a, b) => b.attemptNumber - a.attemptNumber)[0];
  }, [submissions, selectedAssignment.id, currentStudentId]);

  // All submissions for selected assignment
  const assignmentSubmissions = useMemo(() => {
    return submissions.filter((s) => s.assignmentId === selectedAssignment.id);
  }, [submissions, selectedAssignment.id]);

  // Submission history adapted for ProblemDetailsPanel Submissions tab
  const panelSubmissionRecords = useMemo<PracticeSubmissionRecord[]>(() => {
    const relevant = submissions.filter(
      (s) =>
        s.assignmentId === selectedAssignment.id &&
        (userRole === 'teacher' || s.studentId === currentStudentId)
    );
    return relevant.map((sub) => {
      const passedCount = (sub.testResults || []).filter((r) => r.passed).length;
      const totalCount =
        (sub.testResults || []).length || selectedAssignment.testCases.length || 1;
      const totalRuntimeMs = (sub.testResults || []).reduce(
        (acc, r) => acc + (r.runtimeMs || 0),
        0
      );
      const hasRuntimeErr = (sub.testResults || []).some(
        (r) => !r.passed && (r.errorType === 'runtime_error' || r.errorType === 'syntax_error' || r.errorType === 'timeout')
      );
      const allPassed = passedCount === totalCount || sub.score >= sub.maxScore;
      return {
        id: sub.id,
        challengeId: sub.assignmentId,
        status: allPassed ? 'Accepted' : hasRuntimeErr ? 'Runtime Error' : 'Wrong Answer',
        runtime: `${totalRuntimeMs || 4} ms`,
        language:
          userRole === 'teacher' && sub.studentName
            ? `${sub.studentName} · ${sub.language}`
            : sub.language,
        passedCount,
        totalCount,
        timestamp: sub.submittedAt,
        code: sub.code,
      };
    });
  }, [submissions, selectedAssignment.id, selectedAssignment.testCases.length, userRole, currentStudentId]);

  const currentQuestionIdx = useMemo(
    () => filteredAssignments.findIndex((a) => a.id === selectedAssignment.id),
    [filteredAssignments, selectedAssignment.id]
  );

  const prevAssignment =
    currentQuestionIdx > 0 ? filteredAssignments[currentQuestionIdx - 1] : null;
  const nextAssignment =
    currentQuestionIdx >= 0 && currentQuestionIdx < filteredAssignments.length - 1
      ? filteredAssignments[currentQuestionIdx + 1]
      : null;

  const indexedDrawerAssignments = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    return filteredAssignments
      .map((item, idx) => ({ item, number: idx + 1 }))
      .filter(({ item }) => {
        if (drawerDiffFilter !== 'all' && item.difficulty !== drawerDiffFilter) return false;
        if (q) {
          const hit =
            item.title.toLowerCase().includes(q) ||
            (item.starterLanguage || '').toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
  }, [filteredAssignments, drawerDiffFilter, drawerSearch]);

  const mappedChallenge = useMemo<Challenge>(() => {
    const allCases = selectedAssignment.testCases || [];
    const publicCases = allCases.filter((tc) => !tc.isHidden);
    const hiddenCount = allCases.length - publicCases.length;
    const langCfg = getLanguageConfig(activeLangId);
    const langDisplay =
      selectedAssignment.starterLanguage ||
      (langCfg ? `${langCfg.name} (${langCfg.version})` : activeLangId.toUpperCase());
    const level: Challenge['level'] =
      selectedAssignment.difficulty === 'Easy'
        ? 'Beginner'
        : selectedAssignment.difficulty === 'Hard'
        ? 'Advanced'
        : 'Intermediate';
    const isSql = activeLangId === 'sql';

    return {
      id: selectedAssignment.id,
      slug: selectedAssignment.id,
      title: selectedAssignment.title,
      difficulty: selectedAssignment.difficulty,
      track: isSql ? 'SQL' : 'DSA',
      topicCategory: isSql ? 'Database' : 'Algorithms',
      level,
      category: selectedAssignment.category || 'Classroom Lab',
      tags: buildLabTopicTags(selectedAssignment.title, selectedAssignment.category),
      companyTags: [],
      acceptanceRate: `${selectedAssignment.points} pts · ${publicCases.length} Public${
        hiddenCount > 0 ? ` | ${hiddenCount} Hidden` : ''
      }`,
      description:
        selectedAssignment.description ||
        selectedAssignment.instructions ||
        'Complete the lab implementation.',
      examples: publicCases.map((tc) => ({
        input: tc.input || '(none)',
        output: tc.expectedOutput || '',
        explanation: tc.name,
      })),
      constraints: [
        `Language: ${langDisplay}`,
        `Max Points: ${selectedAssignment.points}`,
        `Due: ${selectedAssignment.dueTime || 'End of Lecture'}`,
        ...(hiddenCount > 0
          ? [`Hidden test cases: ${hiddenCount} (verified automatically on Submit)`]
          : []),
      ],
      starterTemplates: { [activeLangId]: selectedAssignment.starterCode },
      testCases: activePracticeCases,
      hints: [],
    };
  }, [selectedAssignment, activeLangId, activePracticeCases]);

  const problemStatus = useMemo<'solved' | 'attempted' | 'unsolved'>(() => {
    if (userSubmission) {
      if (userSubmission.status === 'graded' || userSubmission.score >= userSubmission.maxScore) {
        return 'solved';
      }
      return 'attempted';
    }
    if (hasTestsRun) {
      return currentTestResults.length > 0 && currentTestResults.every((r) => r.passed)
        ? 'solved'
        : 'attempted';
    }
    if (currentCode.trim() !== (selectedAssignment.starterCode || '').trim()) {
      return 'attempted';
    }
    return 'unsolved';
  }, [
    userSubmission,
    hasTestsRun,
    currentTestResults,
    currentCode,
    selectedAssignment.starterCode,
  ]);

  const summarizeResults = useCallback(
    (
      mode: 'run' | 'submit',
      results: TestResult[],
      summaryMessage: string,
      targetAssignment: Assignment,
      maskHidden: boolean
    ) => {
      const targetId = targetAssignment.id;
      const passedCount = results.filter((r) => r.passed).length;
      const totalCount = results.length;
      const allPassed = totalCount > 0 && passedCount === totalCount;
      const hasError = results.some(
        (r) =>
          !r.passed &&
          (r.errorType === 'runtime_error' ||
            r.errorType === 'syntax_error' ||
            r.errorType === 'timeout' ||
            r.errorType === 'worker_error')
      );
      const totalRuntimeMs = results.reduce((acc, r) => acc + (r.runtimeMs || 0), 0);

      setTestResultsMap((prev) => ({
        ...prev,
        [targetId]: results,
      }));
      setHasRunTestsMap((prev) => ({
        ...prev,
        [targetId]: true,
      }));
      setLastResultMap((prev) => ({
        ...prev,
        [targetId]: {
          mode,
          passed: allPassed,
          status: allPassed ? 'Accepted' : hasError ? 'Runtime Error' : 'Wrong Answer',
          passedCount,
          totalCount,
          runtimeMs: totalRuntimeMs,
        },
      }));
      setConsoleOutputMap((prev) => ({
        ...prev,
        [targetId]: formatLabConsoleOutput(results, summaryMessage, maskHidden, targetAssignment),
      }));

      return { passedCount, totalCount, allPassed };
    },
    []
  );

  // Run Test Suites against current editable test cases
  const handleRunTests = async () => {
    if (isRunningTests || isSubmitting) return;
    const targetAssignment = selectedAssignment;
    const targetId = targetAssignment.id;
    const targetTitle = targetAssignment.title;
    const casesToRun = activePracticeCases;
    const usedIds = new Set<number>();
    casesToRun.forEach((tc) => {
      const n = Number(tc.id);
      if (Number.isFinite(n)) usedIds.add(n);
    });
    let nextSynthId = 1;

    const runTargetAssignment: Assignment = {
      ...targetAssignment,
      testCases: casesToRun.map((tc) => {
        let numericId = Number(tc.id);
        if (!Number.isFinite(numericId)) {
          while (usedIds.has(nextSynthId)) nextSynthId++;
          numericId = nextSynthId;
          usedIds.add(numericId);
        }
        const officialMatch = targetAssignment.testCases.find(
          (orig) => String(orig.id) === String(tc.id)
        );
        return {
          id: numericId,
          name: tc.name,
          input: tc.isHidden && officialMatch ? officialMatch.input : tc.stdin,
          expectedOutput:
            tc.isHidden && officialMatch ? officialMatch.expectedOutput : tc.expectedStdout,
          runtimeMs: tc.timeMs,
          isHidden: tc.isHidden,
        };
      }),
    };

    setIsRunningTests(true);
    setRunningMode('run');
    setBottomTab('result');

    try {
      const outcome = await evaluateAssignmentCodeWithSandbox(runTargetAssignment, currentCode);
      const results = outcome.results;

      if (
        results.length === 0 &&
        !outcome.passedAll &&
        outcome.summaryMessage?.toLowerCase().includes('superseded')
      ) {
        return;
      }

      const { passedCount, totalCount, allPassed } = summarizeResults(
        'run',
        results,
        outcome.summaryMessage,
        runTargetAssignment,
        userRole !== 'teacher'
      );

      if (allPassed) {
        showToast(
          `Automated test suites passed for ${targetTitle} (${passedCount}/${totalCount})`
        );
      } else {
        showToast(`Test results for ${targetTitle}: ${passedCount}/${totalCount} passed`);
      }
    } catch (err) {
      setConsoleOutputMap((prev) => ({
        ...prev,
        [targetId]: `Execution error: ${String(err)}`,
      }));
      showToast('Error during test suite evaluation: ' + String(err));
    } finally {
      setIsRunningTests(false);
      setRunningMode(null);
    }
  };

  // Submit Assignment (always evaluates official test cases including hidden suites)
  const handleSubmit = async () => {
    if (isSubmitting || isRunningTests) return;

    if (selectedAssignment.status === 'closed') {
      showToast('This assignment is closed and is no longer accepting submissions.');
      return;
    }

    const targetAssignment = selectedAssignment;
    const targetId = targetAssignment.id;
    const codeSnapshot = currentCode;

    setIsSubmitting(true);
    setRunningMode('submit');
    setBottomTab('result');

    // Align bottom Testcase/Result pills with official suites on Submit
    setCustomCasesMap((prev) => {
      if (!(targetId in prev)) return prev;
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    setActiveCaseIdx(0);

    try {
      const outcome = await evaluateAssignmentCodeWithSandbox(targetAssignment, codeSnapshot);
      const results = outcome.results;

      if (
        results.length === 0 &&
        !outcome.passedAll &&
        outcome.summaryMessage?.toLowerCase().includes('superseded')
      ) {
        return;
      }

      const { passedCount, totalCount, allPassed } = summarizeResults(
        'submit',
        results,
        outcome.summaryMessage,
        targetAssignment,
        userRole !== 'teacher'
      );

      if (!allPassed) {
        showToast(
          `Verification failed (${passedCount}/${totalCount} passed). Fix failing test cases before submitting.`
        );
        return;
      }

      if (userRole === 'teacher') {
        showToast(`All ${totalCount} official test suites passed (Teacher preview mode)`);
        return;
      }

      const computedScore = Math.round(
        (passedCount / Math.max(1, totalCount)) * (targetAssignment.points || 100)
      );

      const existingAttempts = submissions.filter(
        (s) => s.assignmentId === targetId && s.studentId === currentStudentId
      );
      const attemptNumber =
        existingAttempts.length > 0
          ? Math.max(...existingAttempts.map((s) => s.attemptNumber)) + 1
          : 1;

      const newSub: AssignmentSubmission = {
        id: `sub_${currentStudentId}_${targetId}_att${attemptNumber}_${Date.now()}`,
        assignmentId: targetId,
        studentId: currentStudentId,
        studentName: currentStudentName,
        studentEmail: currentStudentEmail,
        attemptNumber,
        code: codeSnapshot,
        language: targetAssignment.starterLanguage,
        testResults: results,
        status: 'submitted',
        score: computedScore,
        maxScore: targetAssignment.points,
        submittedAt: Date.now(),
      };

      // Synchronize with server if in live classroom context
      let finalSubmission: AssignmentSubmission = newSub;
      if (classroomId) {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (liveSessionToken) {
          headers['Authorization'] = `Bearer ${liveSessionToken}`;
        }
        const res = await fetch(
          `/api/v1/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(targetId)}/submit`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              code: codeSnapshot,
              language: targetAssignment.starterLanguage,
            }),
          }
        );
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          if (res.status !== 404) {
            showToast(errData?.error || `Submission failed (${res.status})`);
            return;
          }
        } else {
          const resData = await res.json().catch(() => null);
          const serverSub = resData?.submission;
          if (serverSub?.id) {
            finalSubmission = {
              ...newSub,
              id: serverSub.id,
              attemptNumber: serverSub.version ?? attemptNumber,
              score: typeof serverSub.score === 'number' ? serverSub.score : computedScore,
              maxScore:
                typeof serverSub.maxScore === 'number'
                  ? serverSub.maxScore
                  : targetAssignment.points,
              testResults:
                Array.isArray(serverSub.testResults) && serverSub.testResults.length > 0
                  ? normalizeServerTestResults(serverSub.testResults)
                  : newSub.testResults,
            };
          }
        }
      }

      // Preserve attempt history locally once accepted (or in offline sandbox mode)
      setSubmissions((prev) => [finalSubmission, ...prev]);
      if (signalingClient) {
        signalingClient.emitClassroomEvent('ASSIGNMENT_SUBMITTED', {
          submission: finalSubmission,
        });
      }
      showToast(`Assignment submitted successfully (Attempt #${finalSubmission.attemptNumber})`);
    } catch (err: any) {
      showToast(err?.message || 'Network error while submitting assignment');
    } finally {
      setIsSubmitting(false);
      setRunningMode(null);
    }
  };

  // Reset code to starter code
  const handleResetCode = useCallback(() => {
    const targetId = selectedAssignment.id;
    setCodeBuffers((prev) => ({
      ...prev,
      [targetId]: selectedAssignment.starterCode,
    }));
    setHasRunTestsMap((prev) => ({
      ...prev,
      [targetId]: false,
    }));
    setTestResultsMap((prev) => {
      if (!(targetId in prev)) return prev;
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    setLastResultMap((prev) => ({
      ...prev,
      [targetId]: null,
    }));
    setConsoleOutputMap((prev) => ({
      ...prev,
      [targetId]: '',
    }));
    setCustomCasesMap((prev) => {
      if (!(targetId in prev)) return prev;
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    setActiveCaseIdx(0);
    showToast('Code reset to assignment starter template');
  }, [selectedAssignment.id, selectedAssignment.starterCode, showToast]);

  const handleAddPracticeTestCase = useCallback(() => {
    const targetId = selectedAssignment.id;
    setCustomCasesMap((prev) => {
      const current = prev[targetId] || defaultPracticeCases;
      const next = [
        ...current,
        {
          id: `custom_${Date.now()}`,
          name: `Case ${current.length + 1}`,
          stdin: '',
          expectedStdout: '',
          isHidden: false,
        },
      ];
      setActiveCaseIdx(next.length - 1);
      return { ...prev, [targetId]: next };
    });
  }, [selectedAssignment.id, defaultPracticeCases]);

  const handleDeletePracticeTestCase = useCallback(
    (id: string) => {
      const targetId = selectedAssignment.id;
      setCustomCasesMap((prev) => {
        const current = prev[targetId] || defaultPracticeCases;
        if (current.length <= 1) return prev;
        const filtered = current.filter((tc) => tc.id !== id);
        setActiveCaseIdx((idx) => Math.min(idx, filtered.length - 1));
        return { ...prev, [targetId]: filtered };
      });
    },
    [selectedAssignment.id, defaultPracticeCases]
  );

  const handleUpdatePracticeTestCase = useCallback(
    (idx: number, field: 'stdin' | 'expectedStdout', value: string) => {
      const targetId = selectedAssignment.id;
      setCustomCasesMap((prev) => {
        const current = prev[targetId] || defaultPracticeCases;
        const next = current.map((tc, i) => {
          if (i !== idx) return tc;
          if (tc.isHidden && userRole !== 'teacher') return tc;
          return { ...tc, [field]: value };
        });
        return { ...prev, [targetId]: next };
      });
    },
    [selectedAssignment.id, defaultPracticeCases, userRole]
  );

  const handleEditorContentChange = useCallback(
    (val: string) => {
      setCodeBuffers((prev) => ({
        ...prev,
        [selectedAssignment.id]: val,
      }));
    },
    [selectedAssignment.id]
  );

  const handleCursorChange = useCallback((line: number, col: number) => {
    setCursorPos({ line, col });
  }, []);

  const handleFormatReady = useCallback((fn: () => void) => {
    formatFnRef.current = fn;
  }, []);

  const noopEditorSelect = useCallback((_id: string) => {}, []);
  const noopBreakpoint = useCallback((_line: number) => {}, []);

  // Teacher Save Assignment (Create / Edit)
  const handleSaveAssignment = async (saved: Assignment) => {
    const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
    if (liveSessionToken) {
      authHeaders['Authorization'] = `Bearer ${liveSessionToken}`;
    }

    if (assignmentToEdit) {
      const prevAssignments = assignments;
      const nextEdited = { ...saved, updatedAt: Date.now() };
      setAssignments((prev) =>
        prev.map((a) => (a.id === saved.id ? nextEdited : a))
      );
      setCustomCasesMap((prev) => {
        if (!(saved.id in prev)) return prev;
        const next = { ...prev };
        delete next[saved.id];
        return next;
      });
      if (classroomId && userRole === 'teacher') {
        try {
          const res = await fetch(
            `/api/v1/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(saved.id)}`,
            {
              method: 'PATCH',
              headers: authHeaders,
              body: JSON.stringify({
                title: saved.title,
                description: saved.description,
                instructions: saved.instructions || saved.description,
                difficulty: saved.difficulty || 'Medium',
                language: saved.starterLanguage || 'cpp',
                starterCode: saved.starterCode,
                maxMarks: saved.points || 100,
                status: saved.status,
                testCases: saved.testCases,
                rubric: saved.rubricCriteria,
              }),
            }
          );
          if (!res.ok && res.status !== 404) {
            setAssignments(prevAssignments);
            const err = await res.json().catch(() => ({}));
            showToast(err?.error || `Failed to persist assignment edit (${res.status})`);
          } else {
            signalingClient?.emitClassroomEvent('ASSIGNMENT_UPDATED', { assignment: nextEdited }, { requiresTeacher: true });
            showToast(`Updated assignment: ${saved.title}`);
          }
        } catch {
          showToast('Saved locally; server unreachable');
        }
      } else {
        signalingClient?.emitClassroomEvent('ASSIGNMENT_UPDATED', { assignment: nextEdited }, { requiresTeacher: true });
        showToast(`Updated assignment: ${saved.title}`);
      }
    } else {
      const prevSelectedId = selectedAssignmentId;
      setAssignments((prev) => [saved, ...prev]);
      setSelectedAssignmentId(saved.id);

      // Create on platform backend
      if (classroomId && userRole === 'teacher') {
        try {
          const res = await fetch(`/api/v1/classrooms/${encodeURIComponent(classroomId)}/assignments`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
              title: saved.title,
              description: saved.description,
              instructions: saved.instructions || saved.description,
              type: 'code',
              difficulty: saved.difficulty || 'Medium',
              language: saved.starterLanguage || 'cpp',
              starterCode: saved.starterCode,
              dueAt: saved.deadlineTimestamp || Date.now() + 7 * 86400000,
              maxMarks: saved.points || 100,
              testCases: saved.testCases,
              rubric: saved.rubricCriteria,
            }),
          });
          if (res.ok) {
            const data = await res.json().catch(() => null);
            const serverId = data?.assignment?.id;
            const finalSaved = serverId && serverId !== saved.id ? { ...saved, id: serverId } : saved;
            if (serverId && serverId !== saved.id) {
              setAssignments((prev) => prev.map((a) => (a.id === saved.id ? finalSaved : a)));
              setSelectedAssignmentId(serverId);
            }
            signalingClient?.emitClassroomEvent('ASSIGNMENT_CREATED', { assignment: finalSaved }, { requiresTeacher: true });
            showToast(`Created new assignment: ${saved.title}`);
          } else {
            setAssignments((prev) => prev.filter((a) => a.id !== saved.id));
            setSelectedAssignmentId(prevSelectedId);
            const err = await res.json().catch(() => ({}));
            showToast(err?.error || `Failed to create assignment (${res.status})`);
          }
        } catch {
          showToast('Created locally; server unreachable');
        }
      } else {
        signalingClient?.emitClassroomEvent('ASSIGNMENT_CREATED', { assignment: saved }, { requiresTeacher: true });
        showToast(`Created new assignment: ${saved.title}`);
      }
    }
    setIsCreateModalOpen(false);
    setAssignmentToEdit(null);
  };

  // Teacher Delete Assignment
  const handleDeleteAssignment = async (id: string) => {
    if (assignments.length <= 1) {
      showToast('Cannot delete the last remaining assignment.');
      return;
    }
    const prevAssignments = assignments;
    const prevSelectedId = selectedAssignmentId;
    const toDelete = assignments.find((a) => a.id === id);
    const remaining = assignments.filter((a) => a.id !== id);
    setAssignments(remaining);
    if (selectedAssignmentId === id) {
      setSelectedAssignmentId(remaining[0]?.id || '');
    }
    setAssignmentToDelete(null);

    if (classroomId && userRole === 'teacher') {
      const headers: Record<string, string> = {};
      if (liveSessionToken) {
        headers['Authorization'] = `Bearer ${liveSessionToken}`;
      }
      try {
        const res = await fetch(
          `/api/v1/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(id)}`,
          {
            method: 'DELETE',
            headers,
          }
        );
        if (!res.ok && res.status !== 404) {
          setAssignments(prevAssignments);
          setSelectedAssignmentId(prevSelectedId);
          const err = await res.json().catch(() => ({}));
          showToast(err?.error || `Failed to delete assignment (${res.status})`);
          return;
        }
      } catch {
        setAssignments(prevAssignments);
        setSelectedAssignmentId(prevSelectedId);
        showToast('Network error while deleting assignment');
        return;
      }
    }
    signalingClient?.emitClassroomEvent('ASSIGNMENT_DELETED', { assignmentId: id }, { requiresTeacher: true });
    showToast(`Deleted assignment: ${toDelete?.title || id}`);
  };

  // Teacher Save Grade & Feedback
  const handleSaveGrade = useCallback(async (
    submissionId: string,
    score: number,
    feedback: string,
    rubricScores?: Record<string, number>
  ) => {
    const prevSubmissions = submissions;
    setSubmissions((prev) =>
      prev.map((s) => {
        if (s.id === submissionId) {
          return {
            ...s,
            score,
            teacherFeedback: feedback,
            rubricScores: rubricScores || s.rubricScores,
            status: 'graded',
            gradedAt: Date.now(),
          };
        }
        return s;
      })
    );

    if (classroomId && userRole === 'teacher') {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (liveSessionToken) {
        headers['Authorization'] = `Bearer ${liveSessionToken}`;
      }
      try {
        const res = await fetch(
          `/api/v1/classrooms/${encodeURIComponent(classroomId)}/submissions/${encodeURIComponent(submissionId)}/grade`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              finalScore: score,
              feedbackText: feedback,
              rubricScores,
              isDraft: false,
            }),
          }
        );
        if (!res.ok && res.status !== 404) {
          setSubmissions(prevSubmissions);
          const err = await res.json().catch(() => ({}));
          showToast(err?.error || `Failed to save grade (${res.status})`);
          return;
        }
      } catch {
        setSubmissions(prevSubmissions);
        showToast('Network error while saving grade');
        return;
      }
    }
    signalingClient?.emitClassroomEvent('ASSIGNMENT_GRADED', {
      submissionId,
      score,
      feedback,
      rubricScores,
    }, { requiresTeacher: true });
    showToast('Student grade and qualitative feedback saved');
  }, [classroomId, userRole, liveSessionToken, submissions, signalingClient, showToast]);

  const leftExtraContent = useMemo(() => {
    const isClosed = selectedAssignment.status === 'closed';
    const hasGrade = userSubmission && userSubmission.status === 'graded';
    const hasInstructions = Boolean(selectedAssignment.instructions?.trim());
    const hasRubric = (selectedAssignment.rubricCriteria?.length ?? 0) > 0;
    if (!isClosed && !hasGrade && !hasInstructions && !hasRubric && !userSubmission) return null;

    return (
      <div className="space-y-4 pt-3 border-t border-white/[0.06]">
        {isClosed && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[12px] text-rose-300">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>This lab is closed and no longer accepting credit submissions.</span>
          </div>
        )}

        {userSubmission && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[12px]">
            <span className="text-zinc-300">
              {userSubmission.status === 'graded'
                ? `Graded (Attempt #${userSubmission.attemptNumber})`
                : `Submitted for review (Attempt #${userSubmission.attemptNumber})`}
            </span>
            <span className="font-mono text-[11.5px] text-emerald-400">
              {userSubmission.score} / {userSubmission.maxScore} pts
            </span>
          </div>
        )}

        {hasGrade && userSubmission && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/[0.08] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[12.5px] font-semibold text-white">
                  Graded Assessment Report
                </span>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500 text-black text-[11px] font-bold font-mono">
                {userSubmission.score} / {userSubmission.maxScore} (
                {Math.round((userSubmission.score / Math.max(1, userSubmission.maxScore)) * 100)}%)
              </span>
            </div>
            {userSubmission.teacherFeedback && (
              <div className="p-2.5 rounded-md bg-black/30 border border-emerald-500/20">
                <span className="text-[10.5px] font-semibold text-emerald-400 block mb-0.5">
                  Instructor Feedback
                </span>
                <p className="text-[12px] text-zinc-200 leading-relaxed italic">
                  "{userSubmission.teacherFeedback}"
                </p>
              </div>
            )}
          </div>
        )}

        {hasInstructions && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
              Implementation Guidelines
            </span>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3 text-[12px] font-mono text-zinc-300 whitespace-pre-line leading-relaxed">
              {selectedAssignment.instructions}
            </div>
          </div>
        )}

        {hasRubric && (
          <div className="space-y-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
              Grading Rubric
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedAssignment.rubricCriteria.map((rc) => (
                <div
                  key={rc.id}
                  className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[12px] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-zinc-100 font-medium">
                    <span className="truncate">{rc.title}</span>
                    <span className="text-amber-400 font-mono text-[11px] shrink-0">
                      {rc.maxPoints} pts
                    </span>
                  </div>
                  {rc.description && (
                    <p className="text-[11px] text-zinc-400 line-clamp-2">{rc.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }, [
    selectedAssignment.status,
    selectedAssignment.instructions,
    selectedAssignment.rubricCriteria,
    userSubmission,
  ]);

  const headerMetaNode = useMemo(() => {
    return (
      <div className="hidden md:flex items-center gap-1.5 ml-1">
        {selectedAssignment.status !== 'published' && (
          <span
            className={`h-6 px-2 inline-flex items-center rounded-md text-[11px] font-semibold uppercase tracking-wide border ${
              selectedAssignment.status === 'closed'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-zinc-500/15 border-zinc-500/30 text-zinc-300'
            }`}
          >
            {selectedAssignment.status}
          </span>
        )}
        <span
          className="h-6 px-2 inline-flex items-center gap-1 rounded-md bg-white/[0.04] border border-white/[0.07] text-[11px] font-mono text-zinc-400"
          title={`Due: ${selectedAssignment.dueTime}`}
        >
          <Clock className="w-3 h-3 text-amber-400 shrink-0" />
          <span className="max-w-[160px] truncate">{selectedAssignment.dueTime}</span>
        </span>
      </div>
    );
  }, [selectedAssignment.status, selectedAssignment.dueTime]);

  const extraRightControlsNode = useMemo(() => {
    return (
      <div className="flex items-center gap-1.5 mr-1">
        {userRole === 'teacher' && (
          <>
            <button
              type="button"
              onClick={() => {
                setAssignmentToEdit(null);
                setIsCreateModalOpen(true);
              }}
              className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11.5px] font-medium transition-colors cursor-pointer"
              title="Create a new lab assignment"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">New Lab</span>
            </button>
            <button
              type="button"
              onClick={() => setIsGradingDrawerOpen(true)}
              className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-200 text-[11.5px] font-medium transition-colors cursor-pointer"
              title="Review student submissions and grading"
            >
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden xl:inline">Submissions</span>
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 text-[10px] font-mono font-semibold tabular-nums">
                {assignmentSubmissions.length}
              </span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setActiveModule('code')}
          className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[11.5px] font-medium transition-colors cursor-pointer"
          title="Open Code Studio workspace"
        >
          <FileCode className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Code Studio</span>
        </button>
      </div>
    );
  }, [userRole, assignmentSubmissions.length, setActiveModule]);

  const titleRightActionNode = useMemo(() => {
    if (userRole !== 'teacher') return null;
    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setAssignmentToEdit(selectedAssignment);
            setIsCreateModalOpen(true);
          }}
          className="h-6 px-2 inline-flex items-center gap-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-[11px] font-medium transition-colors cursor-pointer"
          title="Edit this lab assignment"
        >
          <Edit3 className="w-3 h-3 text-cyan-400" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => setAssignmentToDelete(selectedAssignment)}
          disabled={assignments.length <= 1}
          className="h-6 px-2 inline-flex items-center gap-1 rounded-md bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[11px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          title={
            assignments.length <= 1
              ? 'Cannot delete the only remaining lab'
              : 'Delete lab assignment'
          }
        >
          <Trash2 className="w-3 h-3" />
          <span>Delete</span>
        </button>
      </div>
    );
  }, [userRole, selectedAssignment, assignments.length]);

  const questionDrawerOverlay = isQuestionDrawerOpen ? (
    <div
      className="fixed inset-0 z-50 flex"
      onClick={() => setIsQuestionDrawerOpen(false)}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px]" />
      <aside
        ref={questionDrawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Classroom Lab Tasks"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[420px] h-full bg-[#1C1C1E] border-r border-white/[0.09] shadow-2xl flex flex-col text-zinc-100"
      >
        <div className="h-12 shrink-0 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13.5px] font-semibold text-white truncate">
              Classroom Labs
            </span>
            <span className="text-[11px] font-mono text-zinc-400 px-1.5 py-0.5 rounded bg-white/[0.06] tabular-nums">
              {filteredAssignments.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {userRole === 'teacher' && (
              <button
                type="button"
                onClick={() => {
                  setIsQuestionDrawerOpen(false);
                  setAssignmentToEdit(null);
                  setIsCreateModalOpen(true);
                }}
                className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11.5px] font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsQuestionDrawerOpen(false)}
              aria-label="Close lab list"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 border-b border-white/[0.06] space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={drawerSearch}
              onChange={(e) => setDrawerSearch(e.target.value)}
              placeholder="Filter labs by title or language..."
              aria-label="Search classroom labs"
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-[#262629] border border-white/[0.08] text-[12px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/50"
            />
            {drawerSearch && (
              <button
                type="button"
                onClick={() => setDrawerSearch('')}
                aria-label="Clear search"
                className="p-0.5 rounded text-zinc-400 hover:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(['all', 'Easy', 'Medium', 'Hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDrawerDiffFilter(diff)}
                  className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    drawerDiffFilter === diff
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]'
                  }`}
                >
                  {diff === 'all' ? 'All' : diff}
                </button>
              ))}
            </div>

            {userRole === 'teacher' && (
              <div className="flex items-center gap-1">
                {(['all', 'published', 'draft'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`h-6 px-2 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-white/[0.12] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {st === 'all' ? 'Any' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
          {indexedDrawerAssignments.length === 0 ? (
            <div className="p-8 text-center text-[12px] text-zinc-500">
              No matching lab tasks found.
            </div>
          ) : (
            indexedDrawerAssignments.map(({ item, number }) => {
              const isCurrent = item.id === selectedAssignment.id;
              const subCount = submissions.filter((s) => s.assignmentId === item.id).length;
              const mySub = submissions.find(
                (s) => s.assignmentId === item.id && s.studentId === currentStudentId
              );
              const itemPassed =
                mySub && (mySub.status === 'graded' || mySub.score >= mySub.maxScore);
              const diffColor =
                item.difficulty === 'Easy'
                  ? 'text-emerald-400'
                  : item.difficulty === 'Hard'
                  ? 'text-rose-400'
                  : 'text-amber-400';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedAssignmentId(item.id);
                    setIsQuestionDrawerOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-amber-500/[0.12] border-l-2 border-l-amber-500'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-4 h-4 shrink-0 inline-flex items-center justify-center">
                      {itemPassed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : mySub || hasRunTestsMap[item.id] ? (
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <span className="w-2 h-2 rounded-full border border-zinc-600" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                          {number}.
                        </span>
                        <span
                          className={`text-[12.5px] font-medium truncate ${
                            isCurrent ? 'text-white font-semibold' : 'text-zinc-200'
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.status !== 'published' && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-zinc-700/70 text-zinc-300 shrink-0">
                            {item.status}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10.5px] font-mono text-zinc-500">
                        <span>{item.starterLanguage}</span>
                        <span>·</span>
                        <span>{item.points} pts</span>
                        <span>·</span>
                        <span>
                          {userRole === 'teacher'
                            ? `${subCount} sub${subCount === 1 ? '' : 's'}`
                            : 'Auto-Graded'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-[11px] font-medium shrink-0 ${diffColor}`}>
                    {item.difficulty}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="h-11 shrink-0 px-3 border-t border-white/[0.07] bg-[#161618] flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={!prevAssignment}
            onClick={() => {
              if (!prevAssignment) return;
              setSelectedAssignmentId(prevAssignment.id);
              setIsQuestionDrawerOpen(false);
            }}
            className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[11.5px] font-medium text-zinc-200 hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>
          <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
            {filteredAssignments.length > 0 && currentQuestionIdx >= 0
              ? `${currentQuestionIdx + 1} / ${filteredAssignments.length}`
              : '0 / 0'}
          </span>
          <button
            type="button"
            disabled={!nextAssignment}
            onClick={() => {
              if (!nextAssignment) return;
              setSelectedAssignmentId(nextAssignment.id);
              setIsQuestionDrawerOpen(false);
            }}
            className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[11.5px] font-medium text-zinc-200 hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  ) : null;

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-[#0F0F10] overflow-hidden select-none">
      <PracticeWorkspace
        problem={mappedChallenge}
        language={activeLangId}
        languages={[activeLangId]}
        onLanguageChange={() => {}}
        onFormatCode={() => formatFnRef.current?.()}
        onResetCode={handleResetCode}
        onRun={handleRunTests}
        onSubmit={handleSubmit}
        isRunning={isRunningTests || isSubmitting}
        runningMode={runningMode}
        aiAssistEnabled={false}
        onToggleAiAssist={() => {}}
        hideAiToggle={true}
        backLabel="Stage"
        onBackToHub={() => setActiveModule('meeting')}
        hideProblemNav={filteredAssignments.length <= 1}
        hideShuffle={true}
        disablePrev={!prevAssignment}
        disableNext={!nextAssignment}
        onPrevProblem={() => prevAssignment && setSelectedAssignmentId(prevAssignment.id)}
        onNextProblem={() => nextAssignment && setSelectedAssignmentId(nextAssignment.id)}
        onShuffleProblem={() => {}}
        onOpenProblemList={() => setIsQuestionDrawerOpen(true)}
        problemListLabel={`Labs (${currentQuestionIdx >= 0 ? currentQuestionIdx + 1 : 1}/${filteredAssignments.length || 1})`}
        lockedLanguage={true}
        headerMeta={headerMetaNode}
        extraRightControls={extraRightControlsNode}
        hideThemeToggle={true}
        isDarkMode={true}
        onToggleDarkMode={() => {}}
        disableShortcuts={
          isCreateModalOpen ||
          isGradingDrawerOpen ||
          Boolean(assignmentToDelete) ||
          isQuestionDrawerOpen
        }
        overlaySlot={questionDrawerOverlay}
        isLeftCollapsed={isLeftCollapsed}
        onExpandLeftPanel={() => setIsLeftCollapsed(false)}
        leftMaximized={leftMaximized}
        onRequestRestoreLeft={() => setLeftMaximized(false)}
        leftPanel={
          <ProblemDetailsPanel
            challenge={mappedChallenge}
            problemNumber={currentQuestionIdx >= 0 ? currentQuestionIdx + 1 : 1}
            isDarkMode={true}
            status={problemStatus}
            submissions={panelSubmissionRecords}
            isChallengeFileActive={true}
            activeFileName={editorFileName}
            activeTestCasesCount={selectedAssignment.testCases.length}
            onLoadSubmissionCode={(code) => {
              setCodeBuffers((prev) => ({
                ...prev,
                [selectedAssignment.id]: code,
              }));
              setHasRunTestsMap((prev) => ({
                ...prev,
                [selectedAssignment.id]: false,
              }));
              showToast('Loaded previous submission into editor');
            }}
            isMaximized={leftMaximized}
            onToggleMaximize={() => setLeftMaximized((prev) => !prev)}
            onClosePanel={() => setIsLeftCollapsed(true)}
            titleRightAction={titleRightActionNode}
            extraDescriptionContent={leftExtraContent}
          />
        }
        editorSlot={
          <MonacoCodeEditor
            practiceMode={true}
            hideChrome={false}
            files={editorFiles}
            openFileIds={[editorFileId]}
            activeFileId={editorFileId}
            onSelectFile={noopEditorSelect}
            onCloseFile={noopEditorSelect}
            breakpoints={EMPTY_BREAKPOINTS}
            onToggleBreakpoint={noopBreakpoint}
            onContentChange={handleEditorContentChange}
            language={getMonacoLanguage(activeLangId)}
            fontSize={fontSize}
            tabSize={tabSize}
            wordWrap="on"
            isDarkMode={true}
            onCursorChange={handleCursorChange}
            onFormatReady={handleFormatReady}
          />
        }
        assistantSlot={null}
        testCases={activePracticeCases}
        activeCaseIdx={activeCaseIdx}
        onSelectCaseIdx={setActiveCaseIdx}
        onAddTestCase={handleAddPracticeTestCase}
        onDeleteTestCase={handleDeletePracticeTestCase}
        onUpdateTestCase={handleUpdatePracticeTestCase}
        lastResult={lastResultMap[selectedAssignment.id] || null}
        consoleOutput={consoleOutputMap[selectedAssignment.id] || ''}
        cursorPos={cursorPos}
        saveStatus="saved"
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        tabSize={tabSize}
        onChangeTabSize={setTabSize}
        bottomTab={bottomTab}
        onBottomTabChange={setBottomTab}
      />

      {/* Teacher Create / Edit Assignment Modal */}
      <AssignmentModal
        isOpen={isCreateModalOpen}
        onClose={handleCloseCreateModal}
        assignmentToEdit={assignmentToEdit}
        onSave={handleSaveAssignment}
      />

      {/* Teacher Delete Confirmation Dialog */}
      {assignmentToDelete && (
        <div
          role="dialog"
          aria-label="Confirm Assignment Deletion"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseDeleteModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div
            ref={deleteModalRef}
            className="w-full max-w-md bg-[#111216] border border-[#282A36] rounded-xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center space-x-3 text-[#EF4444]">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <h3 className="text-sm font-bold text-white">Delete Assignment</h3>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="text-white font-semibold">"{assignmentToDelete.title}"</span>? All
              student submissions for this assignment will remain archived.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={handleCloseDeleteModal}
                className="px-3 py-1.5 rounded-lg border border-[#282A36] bg-[#15161C] hover:bg-[#282A36] text-[#A1A1AA] hover:text-white text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteAssignment(assignmentToDelete.id)}
                className="px-3 py-1.5 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-semibold transition-colors"
              >
                Delete Assignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Submissions & Grading Drawer */}
      <GradingDrawer
        isOpen={isGradingDrawerOpen}
        onClose={handleCloseGradingDrawer}
        assignment={selectedAssignment}
        submissions={submissions}
        onSaveGrade={handleSaveGrade}
      />
    </div>
  );
};
