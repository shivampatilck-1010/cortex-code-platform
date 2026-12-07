'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Lock,
  Play,
  RefreshCw,
  Search,
  Shield,
  X,
} from 'lucide-react';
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
import { useCortexTheme } from '@/hooks/useCortexTheme';
import { loadUserSessionAndPrivateData } from '@/lib/auth/user-private-store';
import { Challenge } from '@/lib/challenges/challenges-data';
import {
  buildSebHeaders,
  getSebClientKeys,
  getSebProtocolUri,
} from '@/lib/classroom/seb-client';
import { getClassroomAuthHeaders } from '@/lib/classroom/client-auth';
import { Assignment, Submission } from '@/lib/classroom/models';
import { ProjectFile, TestCase } from '@/lib/execution/types';

function mapAssignmentDifficulty(difficulty?: string): Challenge['difficulty'] {
  const lower = (difficulty || '').toLowerCase();
  if (lower === 'easy' || lower === 'beginner') return 'Easy';
  if (lower === 'hard' || lower === 'advanced') return 'Hard';
  return 'Medium';
}

function getTopicPills(title: string): string[] {
  const lower = (title || '').toLowerCase();
  if (lower.includes('two sum') || lower.includes('hash')) {
    return ['Array', 'Hash Table', 'Linear Time O(n)'];
  }
  if (lower.includes('bst') || lower.includes('tree')) {
    return ['Tree', 'Binary Search Tree', 'DFS / Recursion'];
  }
  if (lower.includes('queue') || lower.includes('thread') || lower.includes('lock')) {
    return ['Concurrency', 'Synchronization', 'Data Structures'];
  }
  return ['Algorithms', 'Data Structures'];
}

function wrapAssignmentCodeForStdin(language: string, code: string): string {
  if (language !== 'python' && language !== 'py') return code;
  if (code.includes('def two_sum(') && !code.includes('sys.stdin.read')) {
    return `${code}\n\nif __name__ == '__main__':\n    import sys, json\n    _raw = sys.stdin.read().strip()\n    if _raw:\n        try:\n            if '],' in _raw:\n                _parts = _raw.split('],')\n                _nums = json.loads(_parts[0].strip() + ']')\n                _target = int(_parts[1].strip())\n                print(json.dumps(two_sum(_nums, _target)))\n            else:\n                _data = json.loads(_raw)\n                print(json.dumps(two_sum(_data[0], _data[1])))\n        except Exception:\n            pass\n`;
  }
  if (code.includes('def is_valid_bst(') && !code.includes('sys.stdin.read')) {
    return `${code}\n\nif __name__ == '__main__':\n    import sys, json\n    _raw = sys.stdin.read().strip()\n    if _raw:\n        try:\n            _vals = json.loads(_raw)\n            def _build_tree(nodes):\n                if not nodes or nodes[0] is None:\n                    return None\n                root = TreeNode(nodes[0])\n                queue = [root]\n                i = 1\n                while queue and i < len(nodes):\n                    curr = queue.pop(0)\n                    if i < len(nodes) and nodes[i] is not None:\n                        curr.left = TreeNode(nodes[i])\n                        queue.append(curr.left)\n                    i += 1\n                    if i < len(nodes) and nodes[i] is not None:\n                        curr.right = TreeNode(nodes[i])\n                        queue.append(curr.right)\n                    i += 1\n                return root\n            print(str(is_valid_bst(_build_tree(_vals))))\n        except Exception:\n            pass\n`;
  }
  return code;
}

export default function SolveAssignmentPage({
  params,
}: {
  params?: Promise<{ roomId: string; asgId: string }>;
}) {
  const router = useRouter();
  const routeParams = useParams();
  const [roomId, setRoomId] = useState<string>((routeParams?.roomId as string) || '');
  const [asgId, setAsgId] = useState<string>((routeParams?.asgId as string) || '');
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [starterCode, setStarterCode] = useState<string>('');

  const [files, setFiles] = useState<ProjectFile[]>([]);
  const codeRef = useRef<string>('');
  const [activeFileId, setActiveFileId] = useState('main');

  const { isDarkMode, theme, toggleTheme } = useCortexTheme();
  const [fontSize, setFontSize] = useState<number>(13);
  const [tabSize, setTabSize] = useState<number>(4);
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });
  const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
  const [isLeftMaximized, setIsLeftMaximized] = useState(false);

  const [bottomTab, setBottomTab] = useState<PracticeBottomTab>('testcase');
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);
  const [lastResult, setLastResult] = useState<PracticeWorkspaceResultSummary | null>(null);
  const [consoleOutput, setConsoleOutput] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [runningMode, setRunningMode] = useState<'run' | 'submit' | null>(null);

  const [submissions, setSubmissions] = useState<PracticeSubmissionRecord[]>([]);
  const formatFnRef = useRef<(() => void) | null>(null);

  const [classroomAssignments, setClassroomAssignments] = useState<Assignment[]>([]);
  const [assignmentStatusMap, setAssignmentStatusMap] = useState<
    Record<string, 'solved' | 'attempted' | 'unsolved'>
  >({});
  const [isQuestionDrawerOpen, setIsQuestionDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState('');
  const [drawerDiffFilter, setDrawerDiffFilter] = useState<'all' | 'Easy' | 'Medium' | 'Hard'>('all');

  const [launchToken, setLaunchToken] = useState<string | null>(null);
  const [sebRequiredInfo, setSebRequiredInfo] = useState<{
    downloadUrl: string;
    configUrl: string;
    protocolUri?: string;
    launchToken?: string;
    verificationReason?: string;
  } | null>(null);

  useEffect(() => {
    if (routeParams?.roomId) setRoomId(routeParams.roomId as string);
    if (routeParams?.asgId) setAsgId(routeParams.asgId as string);

    if (params) {
      if (typeof (params as any)?.then === 'function') {
        Promise.resolve(params as Promise<{ roomId: string; asgId: string }>)
          .then((p) => {
            if (p?.roomId) setRoomId(p.roomId);
            if (p?.asgId) setAsgId(p.asgId);
          })
          .catch(() => {});
      } else {
        const p = params as any;
        if (p?.roomId) setRoomId(p.roomId);
        if (p?.asgId) setAsgId(p.asgId);
      }
    }
  }, [params, routeParams]);

  const fetchAsg = useCallback(async () => {
    if (!roomId || !asgId) return;

    try {
      const searchToken =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('sebToken') ||
            new URLSearchParams(window.location.search).get('launchToken') ||
            new URLSearchParams(window.location.search).get('token')
          : null;
      const effectiveToken = launchToken || searchToken || undefined;
      if (searchToken && !launchToken) setLaunchToken(searchToken);

      const keys = await getSebClientKeys();
      const sebHeaders = {
        ...buildSebHeaders({
          configKey: keys.configKey,
          browserExamKey: keys.browserExamKey,
          launchToken: effectiveToken,
        }),
        ...(keys.configKey ? { 'x-seb-client-config-key': keys.configKey } : {}),
        ...(keys.browserExamKey ? { 'x-seb-client-browser-exam-key': keys.browserExamKey } : {}),
      };

      const queryParam = effectiveToken ? `?launchToken=${encodeURIComponent(effectiveToken)}` : '';
      const res = await fetch(`/api/v1/classrooms/${roomId}/assignments/${asgId}${queryParam}`, {
        credentials: 'include',
        headers: { ...sebHeaders },
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.sebRequired || res.status === 403) {
          const configUrl =
            data.configUrl || `/api/v1/classrooms/${roomId}/assignments/${asgId}/seb-config`;
          const protocolUri = data.protocolUri || getSebProtocolUri(configUrl);
          setSebRequiredInfo({
            downloadUrl: data.downloadUrl || 'https://safeexambrowser.org/download_en.html',
            configUrl,
            protocolUri,
            launchToken: data.launchToken || effectiveToken,
            verificationReason:
              data.verificationReason ||
              data.reason ||
              data.error ||
              'Safe Exam Browser is required to view this assignment.',
          });
          if (data.launchToken) setLaunchToken(data.launchToken);
          return;
        }
        throw new Error(data.error || 'Failed to load assignment');
      }

      if (data.assignment) {
        const asg = data.assignment as Assignment;
        setAssignment(asg);
        setSebRequiredInfo(null);

        const starter =
          asg.starterCode || (asg as any).startercode || (asg as any).starter_code || '';
        setStarterCode(starter);
        codeRef.current = starter;

        const langCfg = getLanguageConfig(asg.language || 'python');
        const ext = langCfg?.fileExtension?.replace(/^\./, '') || 'py';
        setFiles([
          {
            id: 'main',
            name: `main.${ext}`,
            path: `/main.${ext}`,
            content: starter,
          },
        ]);

        const publicCases: TestCase[] = (asg.testCases || [])
          .filter((tc) => tc.visibility !== 'hidden' && !(tc as any).isHidden)
          .map((tc, idx) => ({
            id: tc.id || `tc_${idx}`,
            name: `Case ${idx + 1}`,
            stdin: tc.input || '',
            expectedStdout: tc.expectedOutput || '',
            isHidden: false,
          }));
        setTestCases(
          publicCases.length > 0
            ? publicCases
            : [{ id: 'tc_custom_1', name: 'Case 1', stdin: '', expectedStdout: '', isHidden: false }]
        );

        // Fetch user's prior submissions for this assignment
        fetch(
          `/api/v1/classrooms/${encodeURIComponent(roomId)}/submissions?assignmentId=${encodeURIComponent(asgId)}`,
          { credentials: 'include' }
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((subData) => {
            if (!Array.isArray(subData?.submissions)) return;
            const mapped: PracticeSubmissionRecord[] = (subData.submissions as Submission[]).map(
              (sub) => {
                const passedCases = sub.testResults
                  ? sub.testResults.filter((tr) => tr.status === 'passed').length
                  : sub.score >= (sub.maxScore || 100) * 0.7
                    ? 1
                    : 0;
                const totalCases = sub.testResults?.length || asg.testCases?.length || 1;
                const status: PracticeSubmissionRecord['status'] =
                  passedCases === totalCases && totalCases > 0
                    ? 'Accepted'
                    : sub.testResults?.some((tr) => tr.status === 'error')
                      ? 'Runtime Error'
                      : 'Wrong Answer';
                const totalRuntimeMs = (sub.testResults || []).reduce(
                  (sum, tr) => sum + (Number(tr.executionTimeMs) || 0),
                  0
                );
                return {
                  id: sub.id,
                  challengeId: asg.id,
                  status,
                  runtime: `${totalRuntimeMs} ms`,
                  language: (sub.language || asg.language).toUpperCase(),
                  passedCount: passedCases,
                  totalCount: totalCases,
                  timestamp: sub.submittedAt || Date.now(),
                  code: sub.code,
                };
              }
            );
            setSubmissions(mapped);
          })
          .catch(() => {});
      }
    } catch (err) {
      console.error(err);
    }
  }, [roomId, asgId, launchToken]);

  useEffect(() => {
    void fetchAsg();
  }, [fetchAsg]);

  // Reset per-question transient UI state whenever active assignment ID changes
  useEffect(() => {
    setLastResult(null);
    setConsoleOutput('');
    setSubmissions([]);
    setActiveCaseIdx(0);
    setIsLeftMaximized(false);
    setSebRequiredInfo(null);
    setIsQuestionDrawerOpen(false);
  }, [asgId]);

  // Fetch ordered classroom question list & per-question progress for direct switching
  useEffect(() => {
    if (!roomId) return;
    let active = true;

    Promise.all([
      fetch(`/api/v1/classrooms/${encodeURIComponent(roomId)}/assignments`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(`/api/v1/classrooms/${encodeURIComponent(roomId)}/submissions`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      loadUserSessionAndPrivateData(false).catch(() => null),
    ]).then(([asgListData, subListData, authSnap]) => {
      if (!active) return;
      const list: Assignment[] = Array.isArray(asgListData?.assignments)
        ? asgListData.assignments
        : [];
      setClassroomAssignments(list);

      const currentUserId = authSnap?.authenticated ? authSnap.user?.id : undefined;
      const rawSubs: Submission[] = Array.isArray(subListData?.submissions)
        ? subListData.submissions
        : [];
      const userSubs = currentUserId
        ? rawSubs.filter((s) => s.studentId === currentUserId)
        : rawSubs;

      const statusByAsg: Record<string, 'solved' | 'attempted' | 'unsolved'> = {};
      for (const item of list) {
        const matching = userSubs.filter((s) => s.assignmentId === item.id);
        if (matching.length === 0) {
          statusByAsg[item.id] = 'unsolved';
          continue;
        }
        const maxScore = item.maxMarks || 100;
        const solved = matching.some(
          (s) =>
            (s.testResults &&
              s.testResults.length > 0 &&
              s.testResults.every((tr) => tr.status === 'passed')) ||
            s.score >= maxScore * 0.7 ||
            s.status === 'completed'
        );
        statusByAsg[item.id] = solved ? 'solved' : 'attempted';
      }
      setAssignmentStatusMap(statusByAsg);
    });

    return () => {
      active = false;
    };
  }, [roomId]);

  useEffect(() => {
    if (!isQuestionDrawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsQuestionDrawerOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isQuestionDrawerOpen]);

  const currentQuestionIdx = useMemo(
    () => classroomAssignments.findIndex((a) => a.id === asgId),
    [classroomAssignments, asgId]
  );

  const prevAssignment =
    currentQuestionIdx > 0 ? classroomAssignments[currentQuestionIdx - 1] : null;
  const nextAssignment =
    currentQuestionIdx >= 0 && currentQuestionIdx < classroomAssignments.length - 1
      ? classroomAssignments[currentQuestionIdx + 1]
      : null;

  const navigateToAssignment = useCallback(
    (targetAsgId: string) => {
      if (!roomId || !targetAsgId) return;
      setIsQuestionDrawerOpen(false);
      if (targetAsgId === asgId) return;
      const tokenQuery = launchToken ? `?launchToken=${encodeURIComponent(launchToken)}` : '';
      router.push(
        `/classroom/${encodeURIComponent(roomId)}/assignments/${encodeURIComponent(targetAsgId)}/solve${tokenQuery}`
      );
    },
    [asgId, launchToken, roomId, router]
  );

  const indexedDrawerAssignments = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    return classroomAssignments
      .map((item, idx) => ({ item, number: idx + 1 }))
      .filter(({ item }) => {
        if (drawerDiffFilter !== 'all') {
          if (mapAssignmentDifficulty(item.difficulty) !== drawerDiffFilter) return false;
        }
        if (q) {
          const titleHit = item.title.toLowerCase().includes(q);
          const langHit = (item.language || '').toLowerCase().includes(q);
          const descHit = (item.description || '').toLowerCase().includes(q);
          if (!titleHit && !langHit && !descHit) return false;
        }
        return true;
      });
  }, [classroomAssignments, drawerDiffFilter, drawerSearch]);

  const mappedChallenge = useMemo<Challenge | null>(() => {
    if (!assignment) return null;
    const allCases = assignment.testCases || [];
    const publicCases = allCases.filter(
      (tc) => tc.visibility !== 'hidden' && !(tc as any).isHidden
    );
    const hiddenCount = allCases.length - publicCases.length;
    const dueLabel = assignment.dueAt
      ? new Date(assignment.dueAt).toLocaleDateString()
      : undefined;

    const diff = mapAssignmentDifficulty(assignment.difficulty);
    const level: Challenge['level'] =
      diff === 'Easy' ? 'Beginner' : diff === 'Hard' ? 'Advanced' : 'Intermediate';
    const isSql = (assignment.language || '').toLowerCase() === 'sql';

    return {
      id: assignment.id,
      slug: assignment.id,
      title: assignment.title,
      difficulty: diff,
      track: isSql ? 'SQL' : 'DSA',
      topicCategory: isSql ? 'Database' : 'Algorithms',
      level,
      category: 'Classroom Assignment',
      tags: getTopicPills(assignment.title),
      companyTags: [],
      acceptanceRate: `${assignment.maxMarks || 100} pts · ${publicCases.length} Public | ${hiddenCount} Hidden${
        dueLabel ? ` · Due ${dueLabel}` : ''
      }`,
      description: assignment.instructions || assignment.description || 'Complete the implementation.',
      examples: publicCases.map((tc) => ({
        input: tc.input || '(none)',
        output: tc.expectedOutput || '',
      })),
      constraints: [
        `Language: ${(getLanguageConfig(assignment.language)?.name || assignment.language).toUpperCase()}`,
        `Max Score: ${assignment.maxMarks || 100} pts`,
        ...(hiddenCount > 0 ? [`Includes ${hiddenCount} hidden autograder test case(s)`] : []),
      ],
      hints: [
        'Use Run (Ctrl+Enter) to test against the visible test cases below before submitting.',
        'Check edge cases such as empty inputs and boundary values covered by hidden grading cases.',
      ],
      starterTemplates: { [assignment.language || 'python']: starterCode },
      testCases: publicCases.map((tc, i) => ({
        id: tc.id || `tc_${i}`,
        name: `Case ${i + 1}`,
        stdin: tc.input || '',
        expectedStdout: tc.expectedOutput || '',
        isHidden: false,
      })),
    };
  }, [assignment, starterCode]);

  const activeContent = files[0]?.content ?? codeRef.current;

  const handleContentChange = useCallback((nextCode: string) => {
    codeRef.current = nextCode;
    setFiles((prev) => prev.map((f) => (f.id === 'main' ? { ...f, content: nextCode } : f)));
  }, []);

  const handleResetCode = useCallback(() => {
    codeRef.current = starterCode;
    setFiles((prev) => prev.map((f) => (f.id === 'main' ? { ...f, content: starterCode } : f)));
    setLastResult(null);
    setConsoleOutput('');
  }, [starterCode]);

  const handleRunVisible = useCallback(async () => {
    if (!assignment) return;
    setIsRunning(true);
    setRunningMode('run');
    setBottomTab('result');

    try {
      const langCfg = getLanguageConfig(assignment.language || 'python');
      const ext = langCfg?.fileExtension?.replace(/^\./, '') || 'py';
      const rawCode = codeRef.current || files[0]?.content || '';
      const wrappedCode = wrapAssignmentCodeForStdin(assignment.language, rawCode);

      const evaluated: TestCase[] = [];
      let passedCount = 0;
      let totalRuntimeMs = 0;
      let hasError = false;

      for (const tc of testCases) {
        const res = await fetch('/api/v1/execute', {
          method: 'POST',
          credentials: 'include',
          headers: getClassroomAuthHeaders(),
          body: JSON.stringify({
            language: assignment.language,
            code: wrappedCode,
            stdin: tc.stdin,
            files: [{ id: 'main', name: `main.${ext}`, path: `/main.${ext}`, content: wrappedCode }],
          }),
        });
        const execData = await res.json().catch(() => ({}));
        const normActual = String(execData.stdout || '').trim().replace(/\r\n/g, '\n');
        const normExpected = String(tc.expectedStdout || '').trim().replace(/\r\n/g, '\n');
        const stderr = String(execData.stderr || '').trim();
        const timeMs = Number(execData.execution_time ?? execData.executionTimeMs ?? 0);
        const passed = normExpected ? normActual === normExpected && !stderr : !stderr;

        if (passed) passedCount++;
        if (stderr) hasError = true;
        totalRuntimeMs += timeMs;

        evaluated.push({
          ...tc,
          passed,
          actualStdout: execData.stdout || '',
          error: stderr || undefined,
          timeMs,
        });
      }

      setTestCases(evaluated);
      const totalCount = evaluated.length;
      const allPassed = totalCount > 0 && passedCount === totalCount;
      setLastResult({
        mode: 'run',
        passed: allPassed,
        status: allPassed ? 'Accepted' : hasError ? 'Runtime Error' : 'Wrong Answer',
        passedCount,
        totalCount,
        runtimeMs: totalRuntimeMs,
      });

      const consoleLines = evaluated
        .map((tc, i) => {
          const out = tc.error ? `[Error] ${tc.error}` : tc.actualStdout || '(empty)';
          return `Case ${i + 1} (${tc.passed ? 'Passed' : 'Failed'}):\n${out}`;
        })
        .join('\n\n');
      setConsoleOutput(consoleLines);
    } catch (err: any) {
      setConsoleOutput(err?.message || 'Execution failed');
    } finally {
      setIsRunning(false);
      setRunningMode(null);
    }
  }, [assignment, files, testCases]);

  const handleSubmitSolution = useCallback(async () => {
    if (!assignment) return;
    setIsRunning(true);
    setRunningMode('submit');
    setBottomTab('result');

    try {
      const keys = await getSebClientKeys();
      const sebHeaders = {
        ...buildSebHeaders({
          configKey: keys.configKey,
          browserExamKey: keys.browserExamKey,
          launchToken: launchToken || undefined,
        }),
        ...(keys.configKey ? { 'x-seb-client-config-key': keys.configKey } : {}),
        ...(keys.browserExamKey ? { 'x-seb-client-browser-exam-key': keys.browserExamKey } : {}),
      };

      const submitCode = codeRef.current || files[0]?.content || '';
      const res = await fetch(`/api/v1/classrooms/${roomId}/assignments/${asgId}/submit`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...sebHeaders,
        },
        body: JSON.stringify({
          code: submitCode,
          language: assignment.language,
          clientConfigKey: keys.configKey,
          clientBrowserExamKey: keys.browserExamKey,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.sebRequired || res.status === 403) {
          const configUrl =
            data.configUrl || `/api/v1/classrooms/${roomId}/assignments/${asgId}/seb-config`;
          const protocolUri = data.protocolUri || getSebProtocolUri(configUrl);
          setSebRequiredInfo({
            downloadUrl: data.downloadUrl || 'https://safeexambrowser.org/download_en.html',
            configUrl,
            protocolUri,
            launchToken: data.launchToken || launchToken || undefined,
            verificationReason:
              data.verificationReason ||
              data.reason ||
              data.error ||
              'Safe Exam Browser is required to submit this assignment.',
          });
          return;
        }
        throw new Error(data.error || 'Submission failed');
      }

      const rawResults: any[] = data?.testOutcome?.results || [];
      const mappedCases: TestCase[] = rawResults.map((r, idx) => ({
        id: r.testCaseId || `sub_tc_${idx}`,
        name: r.visibility === 'hidden' ? `Case ${idx + 1} (Hidden)` : `Case ${idx + 1}`,
        stdin: r.input || (r.visibility === 'hidden' ? '[HIDDEN TEST CASE]' : ''),
        expectedStdout:
          r.expectedOutput || (r.visibility === 'hidden' ? '[HIDDEN TEST CASE]' : ''),
        isHidden: r.visibility === 'hidden',
        passed: r.status === 'passed',
        actualStdout: r.actualOutput ?? '',
        error: r.error || undefined,
        timeMs: r.executionTimeMs || 0,
      }));
      if (mappedCases.length > 0) {
        setTestCases(mappedCases);
      }

      const passedCount = rawResults.filter((r) => r.status === 'passed').length;
      const totalCount = rawResults.length || 1;
      const totalRuntimeMs = rawResults.reduce(
        (sum, r) => sum + (Number(r.executionTimeMs) || 0),
        0
      );
      const hasError = rawResults.some((r) => r.status === 'error');
      const allPassed = passedCount === totalCount && totalCount > 0;
      const summaryStatus: PracticeWorkspaceResultSummary['status'] = allPassed
        ? 'Accepted'
        : hasError
          ? 'Runtime Error'
          : 'Wrong Answer';

      setLastResult({
        mode: 'submit',
        passed: allPassed,
        status: summaryStatus,
        passedCount,
        totalCount,
        runtimeMs: totalRuntimeMs,
      });

      const score = data?.submission?.score ?? 0;
      const maxScore = data?.submission?.maxScore ?? assignment.maxMarks ?? 100;
      const reportLines = [
        `Score: ${score} / ${maxScore} pts (${passedCount}/${totalCount} test cases passed)`,
        ...rawResults.map(
          (r, i) =>
            `Case ${i + 1}${r.visibility === 'hidden' ? ' [Hidden]' : ''}: ${String(r.status).toUpperCase()}${
              r.error ? ` - ${r.error}` : ''
            }`
        ),
      ].join('\n');
      setConsoleOutput(reportLines);

      const newRecord: PracticeSubmissionRecord = {
        id: data?.submission?.id || `sub_${Date.now()}`,
        challengeId: assignment.id,
        status: summaryStatus,
        runtime: `${totalRuntimeMs} ms`,
        language: (assignment.language || 'python').toUpperCase(),
        passedCount,
        totalCount,
        timestamp: Date.now(),
        code: submitCode,
      };
      setSubmissions((prev) => [newRecord, ...prev]);
      setAssignmentStatusMap((prev) => {
        if (prev[assignment.id] === 'solved') return prev;
        return { ...prev, [assignment.id]: allPassed ? 'solved' : 'attempted' };
      });

      if (allPassed) {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      setLastResult({
        mode: 'submit',
        passed: false,
        status: 'Runtime Error',
        passedCount: 0,
        totalCount: testCases.length || 1,
        runtimeMs: 0,
      });
      setConsoleOutput(err?.message || 'Submission failed');
    } finally {
      setIsRunning(false);
      setRunningMode(null);
    }
  }, [assignment, asgId, files, launchToken, roomId, testCases.length]);

  if (sebRequiredInfo) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="seb-assignment-gate-title"
        aria-describedby="seb-assignment-gate-desc"
        className="fixed inset-0 z-50 bg-[#08080a] flex items-center justify-center p-4 text-white font-sans"
      >
        <div className="bg-[#101116] border border-rose-900/50 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-center">
          <div className="w-12 h-12 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-400 flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6" />
          </div>

          <h2 id="seb-assignment-gate-title" className="text-base font-bold text-white">
            Safe Exam Browser (SEB) Required
          </h2>

          <p id="seb-assignment-gate-desc" className="text-xs text-gray-400 leading-relaxed">
            This assignment requires high-integrity kiosk lockdown. Standard web browsers cannot
            access this problem statement or starter code. You must solve this assignment using Safe
            Exam Browser.
          </p>

          {sebRequiredInfo.verificationReason && (
            <div className="p-2.5 bg-rose-950/30 border border-rose-900/40 rounded-lg text-left text-[11px] text-rose-300">
              <span className="font-semibold block text-rose-200">Security Gate Notice:</span>
              {sebRequiredInfo.verificationReason}
            </div>
          )}

          <div className="p-3 bg-[#161720] rounded-xl border border-[#242732] text-left text-xs space-y-2">
            <span className="font-semibold text-gray-300 block">Required Setup Steps:</span>
            <ol className="list-decimal pl-4 space-y-1.5 text-gray-400 text-[11px]">
              <li>
                Install Safe Exam Browser on your computer if you have not already{' '}
                <a
                  href={sebRequiredInfo.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#FF9100] hover:underline inline-flex items-center gap-0.5 ml-1 font-semibold"
                >
                  (Download Official Installer)
                </a>
                .
              </li>
              <li>
                Click <strong>&quot;Launch in Safe Exam Browser&quot;</strong> to start
                automatically, or download the configuration file.
              </li>
              <li>
                If downloaded, open or double-click the <strong>.seb</strong> file to begin your
                secure session.
              </li>
              <li>
                If already running inside Safe Exam Browser, click{' '}
                <strong>&quot;Retry Verification&quot;</strong> below.
              </li>
            </ol>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            {sebRequiredInfo.protocolUri && (
              <a
                href={sebRequiredInfo.protocolUri}
                className="w-full sm:w-auto px-4 py-2 bg-[#FF9100] hover:bg-[#e08000] text-black font-bold text-xs rounded-lg transition shadow-md flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Launch in Safe Exam Browser</span>
              </a>
            )}
            <a
              href={`${sebRequiredInfo.configUrl}${sebRequiredInfo.configUrl.includes('?') ? '&' : '?'}format=plist`}
              download
              className="w-full sm:w-auto px-4 py-2 bg-[#1b1c24] hover:bg-[#252732] text-gray-200 border border-[#2c2f3b] text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .seb Configuration</span>
            </a>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => fetchAsg()}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Verification</span>
            </button>
            <span className="text-gray-600">|</span>
            <button
              onClick={() =>
                router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')
              }
              className="text-xs text-gray-500 hover:text-gray-300 transition"
            >
              Return to Classroom
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!assignment || !mappedChallenge) {
    return (
      <div className="min-h-screen bg-[#0F0F10] flex flex-col items-center justify-center text-white space-y-3">
        <RefreshCw className="w-7 h-7 animate-spin text-zinc-500" />
        <span className="text-xs font-mono text-zinc-400">Loading assignment workspace...</span>
      </div>
    );
  }

  const assignmentStatus: 'solved' | 'attempted' | 'unsolved' = submissions.some(
    (s) => s.status === 'Accepted'
  )
    ? 'solved'
    : assignmentStatusMap[assignment.id] === 'solved'
      ? 'solved'
      : submissions.length > 0 || assignmentStatusMap[assignment.id] === 'attempted'
        ? 'attempted'
        : 'unsolved';

  const solvedDrawerCount = classroomAssignments.filter(
    (a) => assignmentStatusMap[a.id] === 'solved'
  ).length;

  const questionDrawerOverlay = isQuestionDrawerOpen ? (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="Classroom Question List"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={() => setIsQuestionDrawerOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-[390px] h-full bg-white dark:bg-[#1C1C1E] border-r border-black/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col">
        <div className="h-12 shrink-0 px-4 border-b border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              Question List
            </h2>
            {classroomAssignments.length > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-[#262629] text-zinc-600 dark:text-zinc-300 border border-black/[0.06] dark:border-white/[0.07] shrink-0">
                {solvedDrawerCount}/{classroomAssignments.length} solved
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsQuestionDrawerOpen(false)}
            aria-label="Close Question List"
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-black/[0.06] dark:border-white/[0.07] space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={drawerSearch}
              onChange={(e) => setDrawerSearch(e.target.value)}
              placeholder="Search questions or language..."
              className="w-full h-8 pl-8 pr-7 rounded-md bg-zinc-100 dark:bg-[#262629] border border-black/[0.06] dark:border-white/[0.08] text-[12px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
            />
            {drawerSearch && (
              <button
                type="button"
                onClick={() => setDrawerSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(['all', 'Easy', 'Medium', 'Hard'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDrawerDiffFilter(level)}
                className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors ${
                  drawerDiffFilter === level
                    ? 'bg-zinc-900 text-white dark:bg-[#323236] dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                {level === 'all' ? 'All' : level}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05] dark:divide-white/[0.05]">
          {indexedDrawerAssignments.length === 0 ? (
            <div className="py-12 px-4 text-center text-[12px] text-zinc-500">
              No matching classroom questions.
            </div>
          ) : (
            indexedDrawerAssignments.map(({ item, number }) => {
              const isCurrent = item.id === asgId;
              const diff = mapAssignmentDifficulty(item.difficulty);
              const itemStatus =
                isCurrent ? assignmentStatus : assignmentStatusMap[item.id] || 'unsolved';
              const isSeb =
                item.securityLevel === 'seb' || (item.securityLevel as string) === 'seb_required';
              const diffColor =
                diff === 'Easy'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : diff === 'Hard'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToAssignment(item.id)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    isCurrent
                      ? 'bg-amber-500/[0.09] dark:bg-amber-500/[0.12] border-l-2 border-l-amber-500'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-4 h-4 shrink-0 inline-flex items-center justify-center">
                      {itemStatus === 'solved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : itemStatus === 'attempted' ? (
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                      ) : (
                        <span className="w-2 h-2 rounded-full border border-zinc-400 dark:border-zinc-600" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                          {number}.
                        </span>
                        <span
                          className={`text-[12.5px] font-medium truncate ${
                            isCurrent
                              ? 'text-zinc-950 dark:text-white font-semibold'
                              : 'text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {item.title}
                        </span>
                        {isSeb && (
                          <Lock
                            className="w-3 h-3 text-rose-500 shrink-0"
                            aria-label="Safe Exam Browser required"
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10.5px] font-mono text-zinc-500">
                        <span>{(item.language || 'python').toUpperCase()}</span>
                        <span>·</span>
                        <span>{item.maxMarks || 100} pts</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-[11px] font-medium shrink-0 ${diffColor}`}>{diff}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="h-11 shrink-0 px-3 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-2 bg-zinc-50 dark:bg-[#161618]">
          <button
            type="button"
            disabled={!prevAssignment}
            onClick={() => prevAssignment && navigateToAssignment(prevAssignment.id)}
            className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[11.5px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>
          <span className="text-[11px] font-mono text-zinc-500">
            {classroomAssignments.length > 0 && currentQuestionIdx >= 0
              ? `${currentQuestionIdx + 1} / ${classroomAssignments.length}`
              : 'Questions'}
          </span>
          <button
            type="button"
            disabled={!nextAssignment}
            onClick={() => nextAssignment && navigateToAssignment(nextAssignment.id)}
            className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[11.5px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  ) : null;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col">
      <PracticeWorkspace
        problem={mappedChallenge}
        language={assignment.language || 'python'}
        languages={[assignment.language || 'python']}
        onLanguageChange={() => {}}
        onFormatCode={() => formatFnRef.current?.()}
        onResetCode={handleResetCode}
        onRun={handleRunVisible}
        onSubmit={handleSubmitSolution}
        isRunning={isRunning}
        runningMode={runningMode}
        aiAssistEnabled={false}
        onToggleAiAssist={() => {}}
        hideAiToggle
        backLabel="Classroom"
        hideShuffle
        disablePrev={!prevAssignment}
        disableNext={!nextAssignment}
        onOpenProblemList={() => setIsQuestionDrawerOpen(true)}
        problemListLabel={
          classroomAssignments.length > 0 && currentQuestionIdx >= 0
            ? `Questions ${currentQuestionIdx + 1}/${classroomAssignments.length}`
            : 'Questions'
        }
        lockedLanguage
        headerMeta={
          <span className="hidden lg:inline-flex items-center ml-2 px-2 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            {assignment.maxMarks || 100} pts
          </span>
        }
        overlaySlot={questionDrawerOverlay}
        onBackToHub={() =>
          router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')
        }
        onPrevProblem={() => prevAssignment && navigateToAssignment(prevAssignment.id)}
        onNextProblem={() => nextAssignment && navigateToAssignment(nextAssignment.id)}
        onShuffleProblem={() => {}}
        isDarkMode={isDarkMode}
        onToggleDarkMode={(coords) => toggleTheme(coords)}
        isLeftCollapsed={isLeftCollapsed}
        onExpandLeftPanel={() => setIsLeftCollapsed(false)}
        leftMaximized={isLeftMaximized}
        onRequestRestoreLeft={() => setIsLeftMaximized(false)}
        leftPanel={
          <ProblemDetailsPanel
            key={assignment.id}
            challenge={mappedChallenge}
            problemNumber={currentQuestionIdx >= 0 ? currentQuestionIdx + 1 : undefined}
            isDarkMode={isDarkMode}
            status={assignmentStatus}
            submissions={submissions}
            isChallengeFileActive
            activeFileName={files[0]?.name || 'main.py'}
            activeTestCasesCount={testCases.length}
            onLoadSubmissionCode={(code) => handleContentChange(code)}
            isMaximized={isLeftMaximized}
            onToggleMaximize={() => setIsLeftMaximized((prev) => !prev)}
            onClosePanel={() => {
              setIsLeftMaximized(false);
              setIsLeftCollapsed(true);
            }}
          />
        }
        editorSlot={
          <MonacoCodeEditor
            practiceMode
            files={files}
            openFileIds={[activeFileId]}
            activeFileId={activeFileId}
            onSelectFile={setActiveFileId}
            onCloseFile={() => {}}
            breakpoints={[]}
            onToggleBreakpoint={() => {}}
            saveStatus="saved"
            onContentChange={handleContentChange}
            language={getMonacoLanguage(assignment.language || files[0]?.name || 'python')}
            theme={theme}
            fontSize={fontSize}
            tabSize={tabSize}
            onCursorChange={(l, c) => setCursorPos({ line: l, col: c })}
            onFormatReady={(fn) => {
              formatFnRef.current = fn;
            }}
            isDarkMode={isDarkMode}
            onToggleDarkMode={(coords) => toggleTheme(coords)}
          />
        }
        assistantSlot={null}
        testCases={testCases}
        activeCaseIdx={activeCaseIdx}
        onSelectCaseIdx={setActiveCaseIdx}
        onAddTestCase={() => {
          setTestCases((prev) => {
            const next = [
              ...prev,
              {
                id: `custom_${Date.now()}`,
                name: `Case ${prev.length + 1}`,
                stdin: '',
                expectedStdout: '',
                isHidden: false,
              },
            ];
            setActiveCaseIdx(next.length - 1);
            return next;
          });
        }}
        onDeleteTestCase={(id) => {
          setTestCases((prev) => {
            if (prev.length <= 1) return prev;
            const filtered = prev.filter((tc) => tc.id !== id);
            setActiveCaseIdx((idx) => Math.min(idx, filtered.length - 1));
            return filtered;
          });
        }}
        onUpdateTestCase={(idx, field, value) => {
          setTestCases((prev) =>
            prev.map((tc, i) => (i === idx ? { ...tc, [field]: value } : tc))
          );
        }}
        lastResult={lastResult}
        consoleOutput={consoleOutput}
        cursorPos={cursorPos}
        saveStatus="saved"
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        tabSize={tabSize}
        onChangeTabSize={setTabSize}
        bottomTab={bottomTab}
        onBottomTabChange={setBottomTab}
      />
    </div>
  );
}
