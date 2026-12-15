'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Terminal as TermIcon, 
  CheckSquare, 
  Sparkles, 
  Bug, 
  Globe, 
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppShell } from '@/components/layout/AppShell';
import { GlobalSidebar } from '@/components/layout/GlobalSidebar';
import { CortexIdeShell, CommandPaletteItem } from '@/components/layout/CortexIdeShell';
import { Navbar } from '@/components/layout/Navbar';
import { MonacoCodeEditor } from '@/components/editor/MonacoCodeEditor';
import { CodeVisualizationWorkspace } from '@/components/visualization/CodeVisualizationWorkspace';
import { BenchmarkWorkspace } from '@/components/benchmark/BenchmarkWorkspace';
import { TraceSession } from '@/lib/visualization/types';
import {
  TraceExecutionController,
  resolveTraceTarget,
  type TraceTargetDescriptor,
} from '@/lib/visualization/trace-controller';
import { FileExplorer } from '@/components/sidebar/FileExplorer';
import { SearchSidebar } from '@/components/sidebar/SearchSidebar';
import { BenchmarkSidebar } from '@/components/sidebar/BenchmarkSidebar';
import {
  LearnSidebar,
  type ActiveLearnSnippetContext,
} from '@/components/sidebar/LearnSidebar';
import type { Course, LabLesson } from '@/types/learn';
import { loadCourseByIdOrSlug } from '@/data/courses/loader';
import { findLessonInCourse } from '@/data/courses/stats';
import { PracticeHub } from '@/components/practice/PracticeHub';
import {
  PracticeBottomTab,
  PracticeWorkspace,
  PracticeWorkspaceResultSummary,
} from '@/components/practice/PracticeWorkspace';
import {
  PracticeSubmissionRecord,
  ProblemDetailsPanel,
} from '@/components/panels/ProblemDetailsPanel';
import { usePracticeProgress } from '@/components/practice/usePracticeProgress';
import { Challenge, CHALLENGES } from '@/lib/challenges/challenges-data';
import { getChallengeLanguages, getChallengeStarterTemplate } from '@/lib/challenges/language-templates';
import { getPracticeSolutionStarter } from '@/lib/challenges/solution-harness';
import { PracticeAuthModal, type PracticeAuthUser } from '@/components/practice/PracticeAuthModal';
import { IdeGuidedTour } from '@/components/ide/IdeGuidedTour';
import { OutputPanel } from '@/components/panels/OutputPanel';
import { TerminalPanel } from '@/components/panels/TerminalPanel';
import { TestCasesPanel } from '@/components/panels/TestCasesPanel';
import {
  AIAssistantPanel,
  ASSISTANT_QUICK_FIX_EVENT,
  type AssistantQuickFixDetail,
} from '@/components/panels/AIAssistantPanel';
import { DebuggerPanel } from '@/components/panels/DebuggerPanel';
import { WebPreviewPanel } from '@/components/panels/WebPreviewPanel';
import { DiffModal } from '@/components/modals/DiffModal';
import { ShareModal } from '@/components/modals/ShareModal';
import { FeedbackModal } from '@/components/modals/FeedbackModal';
import { SUPPORTED_LANGUAGES, LanguageConfig, getLanguageConfig } from '@/config/languages';
import { ProjectFile, ExecutionResult, TestCase, BenchmarkMetrics } from '@/lib/execution/types';
import { executeInCloudSandbox, runTestCases, benchmarkExecution, parseDiagnostics } from '@/lib/execution/engine';
import { resolveLabTestCases } from '@/lib/execution/lab-runner';
import { 
  AISettings, 
  DEFAULT_AI_SETTINGS, 
  AIFixResult, 
  analyzeAndFixErrorOffline, 
  autoFixWithGeminiOrOffline,
  convertCode,
} from '@/lib/ai/assistant';
import { localInlineClient, type InlineClientSnapshot } from '@/lib/ai/local-inline-client';
import { modelCoordinator } from '@/lib/ai/model-coordinator';
import { CollaborationBroker, Collaborator } from '@/lib/collaboration/broker';
import { detectLanguage, detectLanguageFromFilename, getMonacoLanguage } from '@/lib/editor/language-detector';
import { zipSync, strToU8 } from 'fflate';
import { formatSqlResultsToAsciiTable } from '@/lib/sql/formatter';
import {
  useIdeLayout,
  useIdeDebugger,
  useCortexTheme,
  useLearnProgress,
} from '@/hooks';
import { getStarterContentForFile, isUntouchedStarterCode } from '@/hooks/useIdeFiles';
import { getGuestSqlProjectId } from '@/lib/sql/guest-session';
import {
  getCachedPrivateDataSnapshot,
  loadUserSessionAndPrivateData,
  patchUserPrivateData,
} from '@/lib/auth/user-private-store';
import { Badge } from '@/components/ui/Badge';
import { IdeWorkspaceSkeleton } from '@/components/ui/Skeleton';

const getMonacoLangForFile = (filename: string, defaultMonacoLang: string): string => {
  const detected = getMonacoLanguage(filename);
  return (detected && detected !== 'plaintext') ? detected : (getMonacoLanguage(defaultMonacoLang) || defaultMonacoLang);
};

class IdeErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[IdeErrorBoundary] Uncaught IDE error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0d0e11] p-6 text-center text-white font-mono">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#16181d] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-[#FF9100]">IDE Session Recovery</h2>
            <p className="mt-2 text-xs text-zinc-400">
              An unexpected client error occurred in the workspace. Your code in local cache is safe.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => this.setState({ hasError: false, error: null })}
                className="rounded-lg bg-[#FF9100] px-4 py-2 text-xs font-bold text-black hover:bg-[#ffaa33]"
              >
                Reset Workspace
              </button>
              <button
                onClick={() => window.location.reload()}
                className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                Reload Window
              </button>
              <a
                href="/"
                className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                Return to Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CloudIDEPageInner() {
  const router = useRouter();
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('cortex-workspace');
  const [isProjectLoading, setIsProjectLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const fetchProject = async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const id = urlParams.get('projectId');
        const PRESERVED_QUERY_KEYS = [
          'challenge',
          'tab',
          'benchRoom',
          'course',
          'lesson',
          'snippet',
          'lang',
          'filename',
        ] as const;
        const preservedQuerySuffix = PRESERVED_QUERY_KEYS.map((key) => {
          const value = urlParams.get(key);
          return value !== null && value !== ''
            ? `&${key}=${encodeURIComponent(value)}`
            : '';
        }).join('');

        const loadAndHydrateProject = async (targetId: string): Promise<'ok' | 'unauth' | 'missing'> => {
          const res = await fetch(`/api/v1/projects/${targetId}`, { credentials: 'include' });
          if (res.ok) {
            const data = await res.json();
            if (mounted && data?.project) {
              setProjectId(data.project.id);
              const cachedSnapshot = getCachedPrivateDataSnapshot();
              if (
                cachedSnapshot?.authenticated &&
                cachedSnapshot.data?.ideState?.activeProjectId !== data.project.id
              ) {
                void patchUserPrivateData({ ideState: { activeProjectId: data.project.id } });
              }
              if (data.project.name) {
                setProjectName(data.project.name);
              }
              if (Array.isArray(data.files) && data.files.length > 0) {
                setFiles(data.files);
                data.files.forEach((f: any) => {
                  if (f.updatedAt) lastFetchTimestampRef.current[f.id] = f.updatedAt;
                });
                const main = data.files.find((f: any) => !f.isFolder) || data.files[0];
                let languageConfigured = false;
                if (main) {
                  setActiveFileId(main.id);
                  setOpenFileIds([main.id]);
                  const detected = detectLanguage(main.name, main.content, undefined, data.project?.language);
                  const conf = getLanguageConfig(detected);
                  if (conf) {
                    setCurrentLang(conf);
                    languageConfigured = true;
                  }
                } else {
                  setActiveFileId('');
                  setOpenFileIds([]);
                }
                if (!languageConfigured) {
                  const targetLang = SUPPORTED_LANGUAGES.find(l => l.id === data.project.language);
                  if (targetLang) setCurrentLang(targetLang);
                }
              } else {
                if (Array.isArray(data.files)) {
                  setFiles([]);
                  setActiveFileId('');
                  setOpenFileIds([]);
                }
                const targetLang = SUPPORTED_LANGUAGES.find(l => l.id === data.project.language);
                if (targetLang) setCurrentLang(targetLang);
              }
            }
            return 'ok';
          }
          if (res.status === 401) {
            return 'unauth';
          }
          return 'missing';
        };

        const resolveOrCreateDefaultProject = async () => {
          const [res, snapshot] = await Promise.all([
            fetch('/api/v1/projects', { credentials: 'include' }),
            loadUserSessionAndPrivateData(),
          ]);
          if (!res.ok) return;
          const data = await res.json();
          let targetId: string | null = null;
          if (Array.isArray(data?.projects) && data.projects.length > 0) {
            const preferredId = snapshot.data?.ideState?.activeProjectId;
            const preferred = preferredId ? data.projects.find((p: any) => p.id === preferredId) : null;
            targetId = preferred ? preferred.id : data.projects[0].id;
          } else {
            const pRes = await fetch('/api/v1/projects', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ name: 'Default Project', language: 'python', empty: true })
            });
            if (pRes.ok) {
              const pData = await pRes.json();
              targetId = pData?.project?.id || null;
            }
          }
          if (targetId) {
            router.replace(`/ide?projectId=${targetId}${preservedQuerySuffix}`);
            await loadAndHydrateProject(targetId);
          }
        };

        if (id) {
          const status = await loadAndHydrateProject(id);
          if (status === 'unauth') {
            // Unauthenticated: preserve projectId and route to login
            const returnUrl = `/ide?projectId=${encodeURIComponent(id)}${preservedQuerySuffix}`;
            router.replace(`/login?redirect=${encodeURIComponent(returnUrl)}`);
            return;
          }
          if (status === 'missing') {
            // Bad ID or not found, strip it and hydrate default project
            const fallbackQuery = preservedQuerySuffix ? `?${preservedQuerySuffix.replace(/^&/, '')}` : '';
            router.replace(`/ide${fallbackQuery}`);
            await resolveOrCreateDefaultProject();
          }
        } else {
          await resolveOrCreateDefaultProject();
        }
      } finally {
        if (mounted) setIsProjectLoading(false);
      }
    };
    fetchProject();
    return () => { mounted = false; };
  }, [router]);

  // 1. Language & Files State
  const [currentLang, setCurrentLang] = useState<LanguageConfig>(SUPPORTED_LANGUAGES[0]); // Python default
  const [files, setFiles] = useState<ProjectFile[]>([
    {
      id: 'main',
      name: SUPPORTED_LANGUAGES[0].defaultFileName,
      path: `/${SUPPORTED_LANGUAGES[0].defaultFileName}`,
      content: SUPPORTED_LANGUAGES[0].starterCode,
    },
    {
      id: 'readme',
      name: 'README.md',
      path: '/README.md',
      content: `# Cortex — Code Beyond Limits\n**COMPILE | CREATE | COLLABORATE | DEPLOY**\n\nFast multi-language cloud development & sandbox environment across 16+ runtimes with autonomous AI Auto-Fix.\n\nPress **Ctrl+Enter** to compile & execute code.`,
    },
  ]);
  const [openFileIds, setOpenFileIds] = useState<string[]>(['main', 'readme']);
  const [activeFileId, setActiveFileId] = useState('main');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error' | 'conflict'>('saved');
  const [fileLanguageOverrides, setFileLanguageOverrides] = useState<Record<string, string>>({});
  const lastFetchTimestampRef = useRef<Record<string, number>>({});

  const syncTimestampFromPatch = useCallback(async (fileId: string, res: Response) => {
    if (!res.ok) return;
    try {
      const data = await res.json();
      if (data?.file?.updatedAt) {
        lastFetchTimestampRef.current[fileId] = data.file.updatedAt;
        setSaveStatus('saved');
      }
    } catch {}
  }, []);

  useEffect(() => {
    let active = true;
    loadUserSessionAndPrivateData()
      .then((snapshot) => {
        if (!active) return;
        if (snapshot.authenticated && snapshot.data?.ideState?.fileLanguageOverrides) {
          setFileLanguageOverrides(snapshot.data.ideState.fileLanguageOverrides);
          return;
        }
        if (typeof window !== 'undefined') {
          try {
            const stored = localStorage.getItem('cortex_file_language_overrides');
            if (stored) {
              setFileLanguageOverrides(JSON.parse(stored));
            }
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // 2. Execution & Diagnostics State
  const [isRunning, setIsRunning] = useState(false);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [customStdin, setCustomStdin] = useState('');
  const [testCases, setTestCases] = useState<TestCase[]>([
    {
      id: 'tc-sample-1',
      name: 'Sample Output Validation',
      stdin: '',
      expectedStdout: 'Squares: [1, 4, 9, 16, 25]',
      isHidden: false,
    },
  ]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkMetrics | null>(null);
  const {
    progressMap: practiceProgress,
    markAttempted: markProblemAttempted,
    markSolved: markProblemSolved,
  } = usePracticeProgress();
  const { markItemCompleted } = useLearnProgress();
  const [activeLabContext, setActiveLabContext] = useState<{
    course: Course;
    lesson: LabLesson;
    fileId?: string;
  } | null>(null);
  const [activeLearnSnippet, setActiveLearnSnippet] =
    useState<ActiveLearnSnippetContext | null>(null);
  const filesRef = useRef<ProjectFile[]>(files);
  useEffect(() => {
    filesRef.current = files;
  }, [files]);
  const [activePracticeChallenge, setActivePracticeChallenge] = useState<Challenge | null>(null);
  const [practiceFile, setPracticeFile] = useState<ProjectFile | null>(null);
  const practiceDraftsRef = useRef<Record<string, string>>({});
  const [isProblemPanelOpen, setIsProblemPanelOpen] = useState<boolean>(false);
  const [isPracticeLeftMaximized, setIsPracticeLeftMaximized] = useState<boolean>(false);
  const [practiceCursorPos, setPracticeCursorPos] = useState<{ line: number; col: number }>({
    line: 1,
    col: 1,
  });
  const [practiceFontSize, setPracticeFontSize] = useState<number>(13);
  const [practiceTabSize, setPracticeTabSize] = useState<number>(4);
  const [practiceBottomTab, setPracticeBottomTab] = useState<PracticeBottomTab>('testcase');
  const [practiceActiveCaseIdx, setPracticeActiveCaseIdx] = useState<number>(0);
  const [practiceLastResult, setPracticeLastResult] =
    useState<PracticeWorkspaceResultSummary | null>(null);
  const [practiceConsoleOutput, setPracticeConsoleOutput] = useState<string>('');
  const [practiceRunningMode, setPracticeRunningMode] = useState<'run' | 'submit' | null>(null);
  const [isPracticeNoteTabOpen, setIsPracticeNoteTabOpen] = useState(false);
  const [practiceNoteOpenNonce, setPracticeNoteOpenNonce] = useState(0);
  const [isPracticeDebugTabOpen, setIsPracticeDebugTabOpen] = useState(false);
  const [practiceAuthUser, setPracticeAuthUser] = useState<PracticeAuthUser | null>(null);
  const [isPracticeAuthModalOpen, setIsPracticeAuthModalOpen] = useState(false);
  const [practiceAuthReason, setPracticeAuthReason] = useState<string>(
    'Sign in to run and submit your solution.'
  );
  const [isIdeTourOpen, setIsIdeTourOpen] = useState(false);
  const hasCheckedIdeTourRef = useRef(false);
  const [practiceSubmissionsByChallenge, setPracticeSubmissionsByChallenge] = useState<
    Record<string, PracticeSubmissionRecord[]>
  >({});
  const practiceFormatFnRef = useRef<(() => void) | null>(null);
  const practiceEditorActionsRef = useRef<{
    insertAtCursor: (code: string) => void;
    applyCode: (code: string) => void;
  } | null>(null);

  useEffect(() => {
    let active = true;
    loadUserSessionAndPrivateData()
      .then((snapshot) => {
        if (!active) return;
        if (snapshot.authenticated && snapshot.data) {
          const subs = snapshot.data.practiceState?.submissionsByChallenge;
          if (subs && typeof subs === 'object') {
            setPracticeSubmissionsByChallenge(subs as Record<string, PracticeSubmissionRecord[]>);
          }
          const prefs = snapshot.data.preferences || {};
          if (typeof prefs.practiceFontSize === 'number' && [12, 13, 14].includes(prefs.practiceFontSize)) {
            setPracticeFontSize(prefs.practiceFontSize);
          }
          if (typeof prefs.practiceTabSize === 'number' && [2, 4].includes(prefs.practiceTabSize)) {
            setPracticeTabSize(prefs.practiceTabSize);
          }
          return;
        }

        if (typeof window === 'undefined') return;
        try {
          const savedSubRaw = localStorage.getItem('cortex_practice_submissions_v1');
          if (savedSubRaw) {
            const parsed = JSON.parse(savedSubRaw);
            if (parsed && typeof parsed === 'object') {
              setPracticeSubmissionsByChallenge(parsed);
            }
          }
          const savedFontRaw = localStorage.getItem('cortex_practice_font_size');
          if (savedFontRaw) {
            const parsedFont = parseInt(savedFontRaw, 10);
            if ([12, 13, 14].includes(parsedFont)) {
              setPracticeFontSize(parsedFont);
            }
          }
          const savedTabRaw = localStorage.getItem('cortex_practice_tab_size');
          if (savedTabRaw) {
            const parsedTab = parseInt(savedTabRaw, 10);
            if ([2, 4].includes(parsedTab)) {
              setPracticeTabSize(parsedTab);
            }
          }
        } catch {}
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // 3. Extracted Modular State Management Hooks
  const {
    sidebarWidth,
    setSidebarWidth,
    dockHeight,
    setDockHeight,
    isExplorerCollapsed,
    setIsExplorerCollapsed,
    isSidebarOpen,
    setIsSidebarOpen,
    activeSidebarTab,
    setActiveSidebarTab,
    isBottomCollapsed,
    setIsBottomCollapsed,
    editorLayoutMode,
    setEditorLayoutMode,
    activeBottomTab,
    setActiveBottomTab,
    isFullscreen,
    setIsFullscreen,
    fileExplorerRef,
    isResizingSidebar,
    isResizingDock,
    startResizingSidebar,
    startResizingDock,
    toggleFileExplorer,
    toggleSidebarTab,
  } = useIdeLayout();

  const [traceSession, setTraceSession] = useState<TraceSession | null>(null);
  const [tracedTargetKey, setTracedTargetKey] = useState<string | null>(null);
  const [isTracing, setIsTracing] = useState<boolean>(false);
  const [vizSplitPercent, setVizSplitPercent] = useState<number>(50);
  const [activeBenchRoomId, setActiveBenchRoomId] = useState<string | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const traceControllerRef = useRef<TraceExecutionController>(new TraceExecutionController());
  const lastOpenTraceKeyRef = useRef<string | null>(null);

  const activeDebugTargetFile = files.find((f) => f.id === activeFileId && !f.isFolder);
  const {
    isDebugging,
    setIsDebugging,
    breakpoints,
    setBreakpoints,
    activeDebugLine,
    setActiveDebugLine,
    toggleBreakpoint,
    startDebug,
    stopDebug,
    stepOver,
    stepInto,
    stepOut,
    resume,
    parsedDebugInfo,
  } = useIdeDebugger({
    code: activeDebugTargetFile?.content,
    activeFileName: activeDebugTargetFile?.name,
    language: currentLang?.id,
    traceEvents: traceSession?.events,
  });

  // 5. AI Assistant & Auto-Fix State
  const [aiSettings, setAiSettings] = useState<AISettings>(DEFAULT_AI_SETTINGS);
  const [fixResult, setFixResult] = useState<AIFixResult | null>(null);
  const [isDiffModalOpen, setIsDiffModalOpen] = useState(false);
  const [isQuickFixOpen, setIsQuickFixOpen] = useState(false);
  const [isAnalyzingFix, setIsAnalyzingFix] = useState(false);
  const [previousCodeSnapshot, setPreviousCodeSnapshot] = useState<string | null>(null);
  const [enableInlineSuggestions, setEnableInlineSuggestions] = useState(false);
  const [inlineAiState, setInlineAiState] = useState<InlineClientSnapshot>(() =>
    localInlineClient.getSnapshot()
  );

  useEffect(() => {
    return localInlineClient.subscribe((snap) => {
      setInlineAiState(snap);
    });
  }, []);

  // Synchronize mutual-exclusion unloading of Qwen3.5-0.8B back to UI toggles without stale closures
  useEffect(() => {
    if (!inlineAiState.enabled) {
      setEnableInlineSuggestions(false);
      setAiSettings((prev) =>
        prev.enableInlineSuggestions ? { ...prev, enableInlineSuggestions: false } : prev
      );
    }
  }, [inlineAiState.enabled]);

  // Load saved Gemini API Key & editor preferences from D1 when signed in (never auto-load local Qwen3.5-0.8B model on startup)
  useEffect(() => {
    let active = true;
    loadUserSessionAndPrivateData()
      .then((snapshot) => {
        if (!active) return;
        if (snapshot.authenticated && snapshot.data) {
          const prefs = snapshot.data.preferences || {};
          if (typeof prefs.fontSize === 'number') setFontSize(prefs.fontSize);
          if (typeof prefs.minimap === 'boolean') setShowMinimap(prefs.minimap);
          if (snapshot.data.geminiApiKey) {
            setAiSettings((prev) => ({
              ...prev,
              apiKey: snapshot.data!.geminiApiKey,
              provider: 'gemini',
            }));
          }
          return;
        }
        if (typeof window !== 'undefined') {
          const savedKey = localStorage.getItem('cortex_gemini_api_key');
          if (savedKey) {
            setAiSettings((prev) => ({ ...prev, apiKey: savedKey, provider: 'gemini' }));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleToggleInlineSuggestions = () => {
    if (enableInlineSuggestions && inlineAiState.status === 'error') {
      void modelCoordinator.activateInline();
      return;
    }
    const next = !enableInlineSuggestions;
    setEnableInlineSuggestions(next);
    setAiSettings((s) => ({ ...s, enableInlineSuggestions: next }));
    if (next) {
      void modelCoordinator.activateInline();
    } else {
      modelCoordinator.pauseInline();
    }
  };

  // 6. Share & Feedback Modals
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [fontSize, setFontSize] = useState(13);
  const [showMinimap, setShowMinimap] = useState(false);
  const [ideCursorPos, setIdeCursorPos] = useState<{ line: number; col: number }>({
    line: 1,
    col: 1,
  });
  const [searchJumpTarget, setSearchJumpTarget] = useState<{
    fileId: string;
    line: number;
    nonce: number;
  } | null>(null);
  const ideFormatFnRef = useRef<(() => void) | null>(null);
  const ideEditorActionsRef = useRef<{
    insertAtCursor: (code: string) => void;
    applyCode: (code: string) => void;
  } | null>(null);
  const [selectedSqlDialect, setSelectedSqlDialect] = useState<
    'sqlite' | 'postgresql' | 'mysql' | 'mssql' | 'oracle'
  >('sqlite');
  const {
    isDarkMode,
    theme: cortexTheme,
    setThemeMode,
    toggleTheme,
  } = useCortexTheme();
  const [useHcBlack, setUseHcBlack] = useState(false);
  const theme = useHcBlack && isDarkMode ? 'hc-black' : cortexTheme;

  useEffect(() => {
    if (getCachedPrivateDataSnapshot()?.authenticated) return;
    if (typeof window === 'undefined') return;
    try {
      const savedMinimap = localStorage.getItem('cortex_ide_minimap');
      if (savedMinimap === 'true') {
        setShowMinimap(true);
      }
    } catch {}
  }, []);

  const handleToggleMinimap = useCallback((enabled: boolean) => {
    setShowMinimap(enabled);
    if (getCachedPrivateDataSnapshot()?.authenticated) {
      void patchUserPrivateData({ preferences: { minimap: enabled } });
      return;
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cortex_ide_minimap', String(enabled));
      } catch {}
    }
  }, []);

  // Trigger Monaco layout recalculation on layout mode or dock/sidebar dimension change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [editorLayoutMode, sidebarWidth, isBottomCollapsed, isSidebarOpen, activeSidebarTab, isProblemPanelOpen]);

  // Keep Visualize and Bottom Workbench mutually exclusive
  const prevBottomCollapsedRef = useRef(isBottomCollapsed);
  useEffect(() => {
    const wasCollapsed = prevBottomCollapsedRef.current;
    prevBottomCollapsedRef.current = isBottomCollapsed;
    if (wasCollapsed && !isBottomCollapsed) {
      setEditorLayoutMode((prev) => (prev !== 'code' ? 'code' : prev));
    }
  }, [isBottomCollapsed]);

  // Fullscreen Keyboard Listeners (F11 / Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        setIsFullscreen((prev) => !prev);
      } else if (e.key === 'Escape' && isFullscreen) {
        e.preventDefault();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const handleThemeChange = (newTheme: string) => {
    const normalizedTheme =
      newTheme === 'light'
        ? 'cortex-light'
        : newTheme === 'vs-dark'
          ? 'cortex-dark'
          : newTheme;
    const nextDark = normalizedTheme !== 'cortex-light';
    setUseHcBlack(normalizedTheme === 'hc-black');
    setThemeMode(nextDark ? 'dark' : 'light');
  };

  const handleToggleDarkMode = (
    origin?: { x: number; y: number } | React.MouseEvent<HTMLElement>
  ) => {
    setUseHcBlack(false);
    if (origin) {
      toggleTheme(origin);
    } else if (typeof window !== 'undefined') {
      toggleTheme({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    } else {
      toggleTheme();
    }
  };

  // 8. Collaboration Broker
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const collabBrokerRef = useRef<CollaborationBroker | null>(null);

  // Initialize Real-time Collaboration using authenticated user identity from D1
  useEffect(() => {
    const broker = new CollaborationBroker({ name: 'Guest' });
    collabBrokerRef.current = broker;
    let isCancelled = false;
    loadUserSessionAndPrivateData()
      .then((snapshot) => {
        if (!isCancelled && snapshot.authenticated && snapshot.user) {
          setPracticeAuthUser({
            id: snapshot.user.id,
            name: snapshot.user.name,
            email: snapshot.user.email,
            avatar: snapshot.user.avatar,
          });
          broker.updateUser({
            id: snapshot.user.id,
            name: snapshot.user.name,
            avatar: snapshot.user.avatar,
          });
        } else if (!isCancelled) {
          setPracticeAuthUser(null);
        }
      })
      .catch(() => {});
    const unsub = broker.subscribe((list) => {
      setCollaborators(list);
    });
    return () => {
      isCancelled = true;
      unsub();
      broker.destroy();
    };
  }, []);

  const openFiles = useMemo(() => {
    return files.filter((f) => !f.isFolder && openFileIds.includes(f.id));
  }, [files, openFileIds]);

  const activeFile = useMemo(() => {
    return files.find((f) => f.id === activeFileId && !f.isFolder && openFileIds.includes(f.id))
      || openFiles[0]
      || null;
  }, [files, activeFileId, openFiles]);

  const activeChallengeFile = useMemo(() => {
    if (!activePracticeChallenge) return null;
    return practiceFile;
  }, [activePracticeChallenge, practiceFile]);

  const isChallengeFileActive = useMemo(() => {
    return Boolean(activePracticeChallenge && practiceFile);
  }, [activePracticeChallenge, practiceFile]);

  const activeTraceTarget = useMemo(() => {
    return resolveTraceTarget(activeFile, fileLanguageOverrides, currentLang.id);
  }, [activeFile, fileLanguageOverrides, currentLang.id]);

  const activeTraceTargetRef = useRef<TraceTargetDescriptor | null>(activeTraceTarget);
  useEffect(() => {
    activeTraceTargetRef.current = activeTraceTarget;
  }, [activeTraceTarget]);

  const customStdinRef = useRef<string>(customStdin);
  useEffect(() => {
    customStdinRef.current = customStdin;
  }, [customStdin]);

  const editorLayoutModeRef = useRef(editorLayoutMode);
  useEffect(() => {
    editorLayoutModeRef.current = editorLayoutMode;
  }, [editorLayoutMode]);

  const isDebuggingRef = useRef(isDebugging);
  useEffect(() => {
    isDebuggingRef.current = isDebugging;
  }, [isDebugging]);

  // Auto-Save / Content Update (per-file debounce map)
  const saveFileTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const clearSaveTimer = useCallback((fileId?: string) => {
    if (fileId) {
      const existing = saveFileTimeoutsRef.current.get(fileId);
      if (existing) {
        clearTimeout(existing);
        saveFileTimeoutsRef.current.delete(fileId);
      }
      return;
    }
    saveFileTimeoutsRef.current.forEach((timer) => clearTimeout(timer));
    saveFileTimeoutsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => clearSaveTimer();
  }, [clearSaveTimer]);

  const handleForceSave = useCallback(async () => {
    if (!projectId || !activeFileId) return;
    clearSaveTimer(activeFileId);
    setSaveStatus('saving');
    try {
      const curFile = files.find(f => f.id === activeFileId);
      const res = await fetch(`/api/v1/projects/${projectId}/files/${activeFileId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: curFile?.content || '',
          expectedUpdatedAt: lastFetchTimestampRef.current[activeFileId],
        }),
      });
      if (res.status === 409) {
        setSaveStatus('conflict');
      } else if (res.ok) {
        const data = await res.json();
        if (data.file?.updatedAt) {
          lastFetchTimestampRef.current[activeFileId] = data.file.updatedAt;
        }
        setSaveStatus('saved');
      } else {
        setSaveStatus('error');
      }
    } catch {
      setSaveStatus('error');
    }
  }, [projectId, activeFileId, files, clearSaveTimer]);

  useEffect(() => {
    const handleSaveShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleForceSave();
      }
    };
    window.addEventListener('keydown', handleSaveShortcut);
    return () => window.removeEventListener('keydown', handleSaveShortcut);
  }, [handleForceSave]);

  const handleSelectFile = (fileId: string) => {
    const selected = files.find(f => f.id === fileId);
    if (!selected || selected.isFolder) return;

    setOpenFileIds((prev) => {
      if (!prev.includes(fileId)) {
        return [...prev, fileId];
      }
      return prev;
    });
    setActiveFileId(fileId);

    const detected = detectLanguage(
      selected.name,
      selected.content,
      fileLanguageOverrides[selected.id],
      'plaintext'
    );
    const conf = getLanguageConfig(detected);
    if (conf) {
      setCurrentLang(conf);
    }
  };

  const handleCloseFileTab = (idToClose: string) => {
    const closedIndex = openFileIds.indexOf(idToClose);
    const nextOpen = openFileIds.filter((id) => id !== idToClose);
    setOpenFileIds(nextOpen);

    if (activeFileId === idToClose) {
      if (nextOpen.length > 0) {
        const nextActiveIndex = Math.min(closedIndex >= 0 ? closedIndex : 0, nextOpen.length - 1);
        const nextActiveId = nextOpen[nextActiveIndex];
        setActiveFileId(nextActiveId);
        const nextActiveFile = files.find((f) => f.id === nextActiveId);
        if (nextActiveFile && !nextActiveFile.isFolder) {
          const detected = detectLanguage(
            nextActiveFile.name,
            nextActiveFile.content,
            fileLanguageOverrides[nextActiveFile.id],
            'plaintext'
          );
          const conf = getLanguageConfig(detected);
          if (conf) setCurrentLang(conf);
        }
      } else {
        setActiveFileId('');
      }
    }
  };

  const handleCreateNewTabFile = async () => {
    let idx = files.filter((f) => !f.isFolder).length + 1;
    let fileName = `file_${idx}${currentLang.fileExtension}`;
    while (files.some((f) => f.name.toLowerCase() === fileName.toLowerCase())) {
      idx++;
      fileName = `file_${idx}${currentLang.fileExtension}`;
    }
    const initialContent = getStarterContentForFile(fileName, currentLang);
    const path = `/${fileName}`;

    if (projectId) {
      try {
        const res = await fetch(`/api/v1/projects/${projectId}/files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: fileName, path, content: initialContent, isFolder: false }),
        });
        if (res.ok) {
          const data = await res.json();
          const newF = data.file;
          setFiles((prev) => [...prev, newF]);
          if (newF.updatedAt) lastFetchTimestampRef.current[newF.id] = newF.updatedAt;
          setOpenFileIds((prev) => [...prev, newF.id]);
          setActiveFileId(newF.id);
          return;
        }
      } catch (e) {
        console.error(e);
      }
    }

    const newF: ProjectFile = {
      id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: fileName,
      path,
      content: initialContent,
    };
    setFiles((prev) => [...prev, newF]);
    setOpenFileIds((prev) => [...prev, newF.id]);
    setActiveFileId(newF.id);
  };

  const handleConvertActiveFile = async (toLang: string) => {
    if (!activeFile) return;

    const targetLangConfig = getLanguageConfig(toLang);
    if (!targetLangConfig) return;

    const dotIdx = activeFile.name.lastIndexOf('.');
    const baseName = dotIdx > 0 ? activeFile.name.slice(0, dotIdx) : activeFile.name;
    const newFileName = `${baseName}${targetLangConfig.fileExtension}`;
    const slashIdx = activeFile.path.lastIndexOf('/');
    const dir = slashIdx > 0 ? activeFile.path.slice(0, slashIdx) : '';
    const newFilePath = `${dir}/${newFileName}`;

    const conv = await convertCode(activeFile.content, currentLang.id, toLang);
    const normalizedTargetPath = newFilePath.replace(/^\/+/, '').toLowerCase();
    const existingFile = files.find(
      (f) => !f.isFolder && f.path.replace(/^\/+/, '').toLowerCase() === normalizedTargetPath
    );

    if (existingFile) {
      if (projectId) {
        try {
          await fetch(`/api/v1/projects/${projectId}/files/${existingFile.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: conv.convertedCode }),
          });
        } catch (e) {
          console.error(e);
        }
      }
      setFiles((prev) =>
        prev.map((f) => (f.id === existingFile.id ? { ...f, content: conv.convertedCode } : f))
      );
      setOpenFileIds((prev) =>
        prev.includes(existingFile.id) ? prev : [...prev, existingFile.id]
      );
      setActiveFileId(existingFile.id);
      setCurrentLang(targetLangConfig);
    } else {
      if (projectId) {
        try {
          const res = await fetch(`/api/v1/projects/${projectId}/files`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: newFileName,
              path: newFilePath,
              content: conv.convertedCode,
              isFolder: false,
            }),
          });
          if (res.ok) {
            const { file: created } = await res.json();
            if (created.updatedAt) {
              lastFetchTimestampRef.current[created.id] = created.updatedAt;
            }
            setFiles((prev) => [...prev, created]);
            setOpenFileIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
            setActiveFileId(created.id);
            setCurrentLang(targetLangConfig);
            return;
          }
        } catch (e) {
          console.error(e);
        }
      }
      const localFile: ProjectFile = {
        id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: newFileName,
        path: newFilePath,
        content: conv.convertedCode,
      };
      setFiles((prev) => [...prev, localFile]);
      setOpenFileIds((prev) => (prev.includes(localFile.id) ? prev : [...prev, localFile.id]));
      setActiveFileId(localFile.id);
      setCurrentLang(targetLangConfig);
    }
  };

  const handleContentChange = (newContent: string) => {
    const targetFileId = activeFileId;
    setFiles((prev) =>
      prev.map((f) => (f.id === targetFileId ? { ...f, content: newContent } : f))
    );
    if (activePracticeChallenge && isChallengeFileActive) {
      markProblemAttempted(activePracticeChallenge.id);
    }
    if (
      activeLabContext &&
      (!activeLabContext.fileId || activeLabContext.fileId === targetFileId)
    ) {
      if (getCachedPrivateDataSnapshot()?.authenticated) {
        void patchUserPrivateData({
          learnState: { labCodeByLesson: { [activeLabContext.lesson.id]: newContent } },
        });
      } else if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`cortex_learn_lab_code_${activeLabContext.lesson.id}`, newContent);
        } catch {}
      }
    }
    if (collabBrokerRef.current && targetFileId) {
      collabBrokerRef.current.broadcastFileChange(targetFileId, newContent);
    }
    
    // Auto-save (per-file debounce)
    if (projectId && targetFileId) {
       setSaveStatus('saving');
       clearSaveTimer(targetFileId);
       const timeoutId = setTimeout(async () => {
          saveFileTimeoutsRef.current.delete(targetFileId);
          try {
            const res = await fetch(`/api/v1/projects/${projectId}/files/${targetFileId}`, {
               method: 'PATCH',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                 content: newContent,
                 expectedUpdatedAt: lastFetchTimestampRef.current[targetFileId],
               })
            });
            if (res.status === 409) {
              setSaveStatus('conflict');
            } else if (res.ok) {
              const data = await res.json();
              if (data.file?.updatedAt) {
                lastFetchTimestampRef.current[targetFileId] = data.file.updatedAt;
              }
              setSaveStatus('saved');
            } else {
              setSaveStatus('error');
            }
          } catch {
            setSaveStatus('error');
          }
       }, 800);
       saveFileTimeoutsRef.current.set(targetFileId, timeoutId);
    }
  };

  // Language Change Handler: Replaces untouched starter code & extension cleanly, preserves custom user code
  const handleLanguageChange = (newLang: LanguageConfig) => {
    if (newLang.id === currentLang.id) return;

    const currentActive = files.find((f) => f.id === activeFileId && !f.isFolder);
    if (currentActive) {
      const currentExtLang = detectLanguageFromFilename(currentActive.name);
      const isStarter = isUntouchedStarterCode(currentActive.content, currentActive.name);

      if (isStarter && currentExtLang !== newLang.id) {
        const dotIdx = currentActive.name.lastIndexOf('.');
        const stem = dotIdx > 0 ? currentActive.name.substring(0, dotIdx) : currentActive.name;
        const baseName = `${stem}${newLang.fileExtension}`;
        let candidateName = baseName;
        let suffix = 2;
        while (
          files.some(
            (f) => f.id !== currentActive.id && f.name.toLowerCase() === candidateName.toLowerCase()
          )
        ) {
          candidateName = `${stem}_${suffix}${newLang.fileExtension}`;
          suffix++;
        }

        const parentPath = currentActive.path.substring(0, currentActive.path.lastIndexOf('/'));
        const nextPath = parentPath === '' ? `/${candidateName}` : `${parentPath}/${candidateName}`;
        const nextContent = getStarterContentForFile(candidateName, newLang);

        setFiles((prev) =>
          prev.map((f) =>
            f.id === currentActive.id
              ? { ...f, name: candidateName, path: nextPath, content: nextContent }
              : f
          )
        );
        setFileLanguageOverrides((prev) => {
          const next = { ...prev };
          delete next[currentActive.id];
          if (getCachedPrivateDataSnapshot()?.authenticated) {
            void patchUserPrivateData({ ideState: { fileLanguageOverrides: next } });
          } else {
            try {
              localStorage.setItem('cortex_file_language_overrides', JSON.stringify(next));
            } catch {}
          }
          return next;
        });

        if (projectId) {
          clearSaveTimer(currentActive.id);
          fetch(`/api/v1/projects/${projectId}/files/${currentActive.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: candidateName, path: nextPath, content: nextContent }),
          })
            .then((res) => syncTimestampFromPatch(currentActive.id, res))
            .catch(() => {});
        }
      } else {
        setFileLanguageOverrides((prev) => {
          const updated = { ...prev, [activeFileId]: newLang.id };
          if (getCachedPrivateDataSnapshot()?.authenticated) {
            void patchUserPrivateData({ ideState: { fileLanguageOverrides: updated } });
          } else {
            try {
              localStorage.setItem('cortex_file_language_overrides', JSON.stringify(updated));
            } catch {}
          }
          return updated;
        });
      }
    }

    setCurrentLang(newLang);
    setExecutionResult(null);
    setTraceSession(null);
    if (newLang.id === 'html' || newLang.id === 'css') {
      setActiveBottomTab('preview');
      setIsBottomCollapsed(false);
    }
  };

  // AI Auto-Fix Workflow: Instant Dual-Stage Engine (Instant 0ms Open + Non-blocking AI Refinement)
  const processAutoFix = useCallback(
    async (code: string, stderr: string, diagnostics: any[], forceKey?: string) => {
      // Stage 1: Instant Local AST Diagnostic Repair (Opens in 0ms - zero delay)
      const instantFix = analyzeAndFixErrorOffline(code, stderr, currentLang.id, diagnostics);
      setFixResult(instantFix);
      setIsQuickFixOpen(true);
      setIsAnalyzingFix(false);

      // Stage 2: Background AI Refinement (asynchronous, non-blocking)
      const keyToUse =
        forceKey ||
        aiSettings.apiKey ||
        getCachedPrivateDataSnapshot()?.data?.geminiApiKey ||
        (typeof window !== 'undefined' && !getCachedPrivateDataSnapshot()?.authenticated
          ? localStorage.getItem('cortex_gemini_api_key') || ''
          : '');

      if (keyToUse) {
        autoFixWithGeminiOrOffline(code, stderr, currentLang.id, diagnostics, keyToUse)
          .then(({ provider, fix }) => {
            if (provider === 'gemini' && fix && fix.fixedCode) {
              setFixResult(fix);
            }
          })
          .catch(() => {
            // Keep instant fix
          });
      }
    },
    [currentLang.id, aiSettings.apiKey]
  );

  const handleSaveApiKey = (newKey: string) => {
    if (getCachedPrivateDataSnapshot()?.authenticated) {
      void patchUserPrivateData({ geminiApiKey: newKey });
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('cortex_gemini_api_key', newKey);
    }
    setAiSettings((prev) => ({ ...prev, apiKey: newKey, provider: 'gemini' }));
  };

  const handleReanalyzeWithKey = async (newKey: string) => {
    if (!activeFile) return;
    handleSaveApiKey(newKey);
    setIsAnalyzingFix(true);
    try {
      const res = await autoFixWithGeminiOrOffline(
        activeFile.content,
        executionResult?.stderr || '',
        currentLang.id,
        executionResult?.diagnostics || [],
        newKey
      );
      if (res.fix) {
        setFixResult(res.fix);
      }
    } catch {
      // Keep existing fix
    } finally {
      setIsAnalyzingFix(false);
    }
  };

  // Option 1: Insert explanatory comments beside all error lines
  const handleApplyExplanationComment = (comment: string, targetLine: number, commentedCode?: string) => {
    if (!activeFile) return;
    setPreviousCodeSnapshot(activeFile.content);

    // If multi-error commentedCode is available, apply all comments across the entire file
    if (commentedCode && commentedCode.trim().length > 0) {
      handleContentChange(commentedCode);
      setIsQuickFixOpen(false);
      return;
    }

    const lines = activeFile.content.split('\n');
    const lineIdx = Math.max(0, targetLine - 1);

    if (lineIdx < lines.length) {
      const lineText = lines[lineIdx];
      // If line is reasonably short (< 55 chars) and doesn't already have a comment, place beside it
      if (lineText.trim().length > 0 && lineText.length < 55 && !lineText.includes('#') && !lineText.includes('//')) {
        lines[lineIdx] = `${lineText}  ${comment}`;
      } else {
        // Otherwise, place directly above the line with matching indentation
        const indent = lineText.match(/^\s*/)?.[0] || '';
        lines.splice(lineIdx, 0, `${indent}${comment}`);
      }
    } else {
      lines.push(comment);
    }

    const newContent = lines.join('\n');
    handleContentChange(newContent);
    setIsQuickFixOpen(false);
  };

  // Option 2: Live Auto-Fix directly in front of the user & re-verify
  const handleApplyLiveFix = async (fixToApply: AIFixResult) => {
    setIsQuickFixOpen(false);
    await applyFixAndReverify(fixToApply);
  };

  // Code Execution Handler
  const handleRun = async () => {
    if (files.length === 0 || !activeFile) {
      setActiveBottomTab('output');
      setIsBottomCollapsed(false);
      setExecutionResult({
        status: 'system_error',
        exitCode: 1,
        stdout: '',
        stderr: 'No files available to execute. Please create or open a file first.',
        executionTimeMs: 0,
        memoryUsageMb: 0,
        diagnostics: [],
        timestamp: new Date().toISOString(),
        provider: 'cloud_sandbox',
      });
      return;
    }

    // Resolve the active file to execute
    const currentActive = files.find((f) => f.id === activeFileId && !f.isFolder) || activeFile;
    if (!currentActive) return;

    // Detect accurate language from active file's name and buffer
    const activeFileLangId = detectLanguage(
      currentActive.name,
      currentActive.content,
      fileLanguageOverrides[currentActive.id],
      currentLang.id
    );
    const executionLang = getLanguageConfig(activeFileLangId) || currentLang;

    // Sync currentLang if different from active file language
    if (executionLang.id !== currentLang.id) {
      setCurrentLang(executionLang);
    }

    if (executionLang.executable === false) {
      setActiveBottomTab('output');
      setIsBottomCollapsed(false);
      setExecutionResult({
        status: 'system_error',
        exitCode: 0,
        stdout: `[Cortex IDE] File: ${currentActive.name}\nFormat: ${executionLang.name} (${executionLang.fileExtension})\n\nLanguage "${executionLang.name}" is a documentation or data format and cannot be executed as a standalone program.\nMonaco syntax highlighting and formatting are active.`,
        stderr: `Language "${executionLang.name}" is a documentation or data format and cannot be executed as a standalone program.`,
        executionTimeMs: 0,
        memoryUsageMb: 0,
        diagnostics: [],
        timestamp: new Date().toISOString(),
        provider: 'cloud_sandbox',
      });
      return;
    }

    if (executionLang.id === 'html' || executionLang.id === 'css') {
      setActiveBottomTab('preview');
      setIsBottomCollapsed(false);
      return;
    }

    if (executionLang.id === 'sql') {
      setIsRunning(true);
      setActiveBottomTab('output');
      setIsBottomCollapsed(false);
      try {
        await handleForceSave();
        const syncedFiles = files.map((f) =>
          f.id === currentActive.id ? { ...f, content: currentActive.content } : f
        );

        let data: any = null;
        if (!activeLabContext && !activeLearnSnippet) {
          try {
            const res = await fetch('/api/v1/sql/execute', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                projectId: projectId || getGuestSqlProjectId(),
                query: currentActive.content,
                dialect: selectedSqlDialect,
              }),
            });
            if (res.ok) {
              data = await res.json();
            }
          } catch {}
        }

        const isUnavailable =
          !data ||
          !data.result ||
          (typeof data.result?.error === 'string' &&
            data.result.error.toLowerCase().includes('not available in the current runtime environment')) ||
          (typeof data.error === 'string' &&
            data.error.toLowerCase().includes('not available in the current runtime environment'));

        if (isUnavailable) {
          // Cloudflare Workers / Edge fallback: run via Judge0 / Piston cloud sandbox
          const cloudRes = await executeInCloudSandbox({
            projectId: projectId || undefined,
            language: 'sql',
            files: syncedFiles,
            entrypoint: currentActive.name,
            stdin: customStdin,
          });
          setExecutionResult(cloudRes);
          return;
        }

        if (data.result) {
          const { columns, rows, executionTimeMs, error, warning } = data.result;
          if (error) {
            setExecutionResult({
              status: 'runtime_error',
              exitCode: 1,
              stdout: '',
              stderr: error,
              executionTimeMs: executionTimeMs || 0,
              memoryUsageMb: 1,
              diagnostics: parseDiagnostics(error, 'sql'),
              timestamp: new Date().toISOString(),
              provider: 'cloud_sandbox',
            });
          } else {
            let formatted = formatSqlResultsToAsciiTable(columns, rows);
            if (warning) {
              formatted = `[Dialect Info] ${warning}\n\n` + formatted;
            }
            setExecutionResult({
              status: 'success',
              exitCode: 0,
              stdout: formatted,
              stderr: '',
              executionTimeMs: executionTimeMs || 0,
              memoryUsageMb: 2,
              diagnostics: [],
              timestamp: new Date().toISOString(),
              provider: 'cloud_sandbox',
            });
          }
        }
      } catch (err: any) {
        // Fallback to cloud sandbox on unexpected error
        try {
          const syncedFiles = files.map((f) =>
            f.id === currentActive.id ? { ...f, content: currentActive.content } : f
          );
          const cloudRes = await executeInCloudSandbox({
            projectId: projectId || undefined,
            language: 'sql',
            files: syncedFiles,
            entrypoint: currentActive.name,
            stdin: customStdin,
          });
          setExecutionResult(cloudRes);
        } catch (innerErr: any) {
          setExecutionResult({
            status: 'runtime_error',
            exitCode: 1,
            stdout: '',
            stderr: innerErr.message || err.message || 'SQL execution failed',
            executionTimeMs: 0,
            memoryUsageMb: 0,
            diagnostics: [],
            timestamp: new Date().toISOString(),
            provider: 'cloud_sandbox',
          });
        }
      } finally {
        setIsRunning(false);
      }
      return;
    }

    setIsRunning(true);
    setActiveBottomTab('output');
    setIsBottomCollapsed(false);

    try {
      // Force save active file before run
      if (projectId && currentActive.id) {
        clearSaveTimer(currentActive.id);
        try {
          const saveRes = await fetch(`/api/v1/projects/${projectId}/files/${currentActive.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: currentActive.content })
          });
          await syncTimestampFromPatch(currentActive.id, saveRes);
        } catch (e) {}
      }

      const syncedFiles = files.map((f) =>
        f.id === currentActive.id ? { ...f, content: currentActive.content } : f
      );

      const res = await executeInCloudSandbox({
        projectId: projectId || undefined,
        language: executionLang.id,
        files: syncedFiles,
        entrypoint: currentActive.name,
        stdin: customStdin,
      });

      res.stdin = customStdin;
      setExecutionResult(res);
    } finally {
      setIsRunning(false);
    }
  };

  const loadProjectFiles = useCallback(async (targetProjectId: string) => {
    try {
      const projRes = await fetch(`/api/v1/projects/${targetProjectId}`);
      if (projRes.ok) {
        const projData = await projRes.json();
        if (Array.isArray(projData.files) && projData.files.length > 0) {
          setFiles(projData.files);
          projData.files.forEach((f: any) => {
            if (f.updatedAt) lastFetchTimestampRef.current[f.id] = f.updatedAt;
          });
          return projData.files;
        }
      }
    } catch (e) {
      console.error('Failed to reload project files:', e);
    }
    return null;
  }, []);

  const handleUploadFiles = async (uploadedFiles: FileList | File[]) => {
    if (!uploadedFiles || uploadedFiles.length === 0) return;

    if (!projectId) {
      const newFiles: ProjectFile[] = [];
      const fileList = Array.from(uploadedFiles);
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        try {
          const text = await file.text();
          const relativePath = (file as any).webkitRelativePath || file.name;
          const cleanPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
          const newF: ProjectFile = {
            id: `f_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`,
            name: file.name,
            path: cleanPath,
            content: text,
            isFolder: false,
          };
          newFiles.push(newF);
        } catch (e) {
          console.error('Failed to read uploaded file', e);
        }
      }
      if (newFiles.length > 0) {
        setFiles((prev) => [...prev, ...newFiles]);
        handleSelectFile(newFiles[0].id);
      }
      return;
    }

    try {
      const formData = new FormData();
      const fileList = Array.from(uploadedFiles);
      for (const file of fileList) {
        const relativePath = (file as any).webkitRelativePath || file.name;
        formData.append('files', file, relativePath);
      }
      const res = await fetch(`/api/v1/projects/${projectId}/files/upload`, {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const uploadResult = await res.json().catch(() => ({}));
        const reloadedFiles = await loadProjectFiles(projectId);
        if (reloadedFiles && reloadedFiles.length > 0) {
          const firstUploaded = Array.isArray(uploadResult?.uploadedFiles) && uploadResult.uploadedFiles[0];
          const target = firstUploaded
            ? reloadedFiles.find((f: any) => f.path === firstUploaded.path || (f.name === firstUploaded.name && !f.isFolder))
            : reloadedFiles.find((f: any) => !f.isFolder);
          if (target) {
            handleSelectFile(target.id);
          }
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'File upload failed');
      }
    } catch (e: any) {
      alert(`Upload error: ${e.message}`);
    }
  };

  const handleDownloadFile = (file: ProjectFile) => {
    if (!file || file.isFolder) return;
    const content = file.id === activeFileId ? (activeFile?.content || file.content || '') : (file.content || '');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Apply Fix & Re-Verify
  const applyFixAndReverify = async (fixToApply: AIFixResult) => {
    const targetFile = files.find((f) => f.id === activeFileId && !f.isFolder) || activeFile;
    if (!targetFile || files.length === 0) return;
    setPreviousCodeSnapshot(targetFile.content);
    // Step 6: Apply fix
    handleContentChange(fixToApply.fixedCode);

    // Step 7: Recompile & Re-run
    setIsRunning(true);
    try {
      const detectedLangId = detectLanguage(
        targetFile.name,
        fixToApply.fixedCode,
        fileLanguageOverrides[targetFile.id],
        currentLang.id
      );
      const executionLang = getLanguageConfig(detectedLangId) || currentLang;

      const updatedFiles = files.map((f) =>
        f.id === targetFile.id ? { ...f, content: fixToApply.fixedCode } : f
      );
      const retestRes = await executeInCloudSandbox({
        projectId: projectId || undefined,
        language: executionLang.id,
        files: updatedFiles,
        entrypoint: targetFile.name,
        stdin: customStdin,
      });

      setExecutionResult(retestRes);

      // Step 8 & 9: Verify result
      if (retestRes.status === 'success') {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
      }
    } finally {
      setIsRunning(false);
    }
  };

  // Undo Fix
  const handleUndoFix = () => {
    if (previousCodeSnapshot) {
      handleContentChange(previousCodeSnapshot);
      setPreviousCodeSnapshot(null);
    }
  };

  // Automated Test Cases Runner
  const handleRunAllTests = async (
    overrideFile?: ProjectFile,
    overrideTestCases?: TestCase[],
    mode: 'run' | 'submit' = 'run'
  ) => {
    const explicitFile =
      overrideFile &&
      typeof overrideFile === 'object' &&
      'id' in overrideFile &&
      'name' in overrideFile &&
      typeof overrideFile.content === 'string'
        ? overrideFile
        : undefined;
    const targetFile = explicitFile || files.find((f) => f.id === activeFileId && !f.isFolder) || activeFile;
    if (!targetFile) return;
    const activeTestCases = Array.isArray(overrideTestCases) ? overrideTestCases : testCases;
    setIsRunningTests(true);
    setPracticeRunningMode(mode);
    try {
      if (projectId && targetFile.id && !targetFile.id.startsWith('practice_')) {
        clearSaveTimer(targetFile.id);
        try {
          const currentContent = explicitFile
            ? explicitFile.content
            : (files.find((f) => f.id === targetFile.id)?.content ?? targetFile.content ?? '');
          const saveRes = await fetch(`/api/v1/projects/${projectId}/files/${targetFile.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: currentContent }),
          });
          await syncTimestampFromPatch(targetFile.id, saveRes);
        } catch (e) {}
      }

      const detectedLangId = detectLanguage(
        targetFile.name,
        targetFile.content,
        fileLanguageOverrides[targetFile.id],
        currentLang.id
      );
      const executionLang = getLanguageConfig(detectedLangId) || currentLang;

      if (executionLang.executable === false) {
        setTestCases((prev) =>
          (prev.length > 0 ? prev : activeTestCases).map((tc) => ({
            ...tc,
            passed: false,
            actualStdout: '',
            error: `Active file "${targetFile.name}" (${executionLang.name}) is not executable. Switch to a solution file to run tests.`,
          }))
        );
        return;
      }

      const hasTargetInFiles = files.some((f) => f.id === targetFile.id);
      const syncedFiles = hasTargetInFiles
        ? files.map((f) => (f.id === targetFile.id ? { ...f, content: targetFile.content } : f))
        : [...files, targetFile];

      let evaluated: TestCase[] = [];
      let passedCount = 0;
      const totalCount = activeTestCases.length;

      if (executionLang.id === 'sql') {
        for (const tc of activeTestCases) {
          let actualStdout = '';
          let execErr: string | undefined;
          let timeMs = 0;

          let sqlApiData: any = null;
          if (!activeLabContext && !activeLearnSnippet) {
            try {
              const res = await fetch('/api/v1/sql/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  projectId: projectId || 'demo_sql_project',
                  query: targetFile.content,
                  dialect: activePracticeChallenge ? 'sqlite' : selectedSqlDialect,
                }),
              });
              if (res.ok) {
                sqlApiData = await res.json();
              }
            } catch {}
          }

          const isSqlUnavailable =
            !sqlApiData ||
            !sqlApiData.result ||
            (typeof sqlApiData.result?.error === 'string' &&
              sqlApiData.result.error.toLowerCase().includes('not available in the current runtime environment'));

          if (!isSqlUnavailable && sqlApiData.result) {
            timeMs = sqlApiData.result.executionTimeMs || 0;
            if (sqlApiData.result.error) {
              execErr = sqlApiData.result.error;
            } else {
              const rows: any[][] = Array.isArray(sqlApiData.result.rows) ? sqlApiData.result.rows : [];
              actualStdout = rows
                .map((r) => r.map((v) => (v === null || v === undefined ? '' : String(v))).join('|'))
                .join('\n')
                .trim();
            }
          } else {
            const cloudRes = await executeInCloudSandbox({
              projectId: projectId || undefined,
              language: 'sql',
              files: syncedFiles,
              entrypoint: targetFile.name,
              stdin: tc.stdin,
            });
            timeMs = cloudRes.executionTimeMs;
            let rawSqlOut = (cloudRes.stdout || '').replace(/\r\n/g, '\n').trim();
            if (rawSqlOut.includes('+---')) {
              const lines = rawSqlOut.split('\n');
              const dataRows: string[] = [];
              let sawFirstDivider = false;
              let inBody = false;
              for (const line of lines) {
                const trimmedLine = line.trim();
                if (/^\+[-+]+\+$/.test(trimmedLine)) {
                  if (!sawFirstDivider) {
                    sawFirstDivider = true;
                  } else if (!inBody) {
                    inBody = true;
                  } else {
                    inBody = false;
                    sawFirstDivider = false;
                  }
                  continue;
                }
                if (inBody && trimmedLine.startsWith('|') && trimmedLine.endsWith('|')) {
                  const cols = trimmedLine
                    .slice(1, -1)
                    .split('|')
                    .map((cell) => {
                      const trimmedCell = cell.trim();
                      return trimmedCell === 'NULL' ? '' : trimmedCell;
                    });
                  dataRows.push(cols.join('|'));
                }
              }
              rawSqlOut = dataRows.join('\n').trim();
            }
            actualStdout = rawSqlOut;
            if (cloudRes.status !== 'success') {
              execErr = (cloudRes.stderr || cloudRes.stdout || '').replace(/\r\n/g, '\n');
            }
          }

          const expected = (tc.expectedStdout || '').replace(/\r\n/g, '\n').trim();
          const passed = !execErr && actualStdout === expected;
          if (passed) passedCount++;

          evaluated.push({
            ...tc,
            actualStdout,
            passed,
            timeMs,
            error: execErr,
          });
        }
      } else {
        const runRes = await runTestCases(
          {
            projectId: projectId || undefined,
            challengeId: activePracticeChallenge?.id,
            language: executionLang.id,
            files: syncedFiles,
            entrypoint: targetFile.name,
          },
          activeTestCases
        );
        evaluated = runRes.testCases;
        passedCount = runRes.passedCount;
      }

      const redactedEvaluated = evaluated.map((tc) =>
        tc.isHidden
          ? {
              ...tc,
              stdin: '[Hidden]',
              expectedStdout: '[Hidden]',
              actualStdout: '[Hidden]',
              error: tc.error ? 'Hidden test case failed' : undefined,
            }
          : tc
      );

      if (activePracticeChallenge && mode === 'submit') {
        setTestCases((prev) => {
          const customCases = prev.filter((tc) => tc.id.startsWith('tc_'));
          return [...redactedEvaluated, ...customCases];
        });
      } else {
        setTestCases(redactedEvaluated);
      }

      const hasError = evaluated.some((tc) => Boolean(tc.error));
      const totalRuntimeMs = evaluated.reduce((sum, tc) => sum + (tc.timeMs || 0), 0);
      const allPassed = passedCount === totalCount && totalCount > 0;
      const summaryStatus: 'Accepted' | 'Wrong Answer' | 'Runtime Error' = allPassed
        ? 'Accepted'
        : hasError
          ? 'Runtime Error'
          : 'Wrong Answer';

      setPracticeLastResult({
        mode,
        passed: allPassed,
        status: summaryStatus,
        passedCount,
        totalCount,
        runtimeMs: totalRuntimeMs,
      });

      const consoleLines = redactedEvaluated
        .map((tc, idx) => {
          if (tc.isHidden) {
            return `Case ${idx + 1} (Hidden - ${tc.passed ? 'Passed' : 'Failed'}):\n[Hidden]`;
          }
          const out = tc.error
            ? `[Error] ${tc.error}`
            : tc.actualStdout !== undefined
              ? tc.actualStdout || '(empty)'
              : '(no output)';
          return `Case ${idx + 1} (${tc.passed ? 'Passed' : 'Failed'}):\n${out}`;
        })
        .join('\n\n');
      setPracticeConsoleOutput(consoleLines);

      if (mode === 'submit' && activePracticeChallenge) {
        const record: PracticeSubmissionRecord = {
          id: `sub_${Date.now()}`,
          challengeId: activePracticeChallenge.id,
          status: summaryStatus,
          runtime: `${totalRuntimeMs} ms`,
          language: executionLang.name,
          passedCount,
          totalCount,
          timestamp: Date.now(),
          code: targetFile.content,
        };
        setPracticeSubmissionsByChallenge((prev) => {
          const existingList = prev[activePracticeChallenge.id] || [];
          const next = {
            ...prev,
            [activePracticeChallenge.id]: [record, ...existingList].slice(0, 25),
          };
          if (getCachedPrivateDataSnapshot()?.authenticated) {
            void patchUserPrivateData({
              practiceState: {
                submissionsByChallenge: { [activePracticeChallenge.id]: next[activePracticeChallenge.id] },
              },
            });
          } else if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('cortex_practice_submissions_v1', JSON.stringify(next));
            } catch {}
          }
          return next;
        });
      }

      if (activePracticeChallenge) {
        if (allPassed && mode === 'submit') {
          confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
          markProblemSolved(activePracticeChallenge.id);
        } else {
          markProblemAttempted(activePracticeChallenge.id);
        }
      } else if (allPassed) {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
        if (activeLabContext && targetFile.id === activeLabContext.fileId) {
          markItemCompleted(
            activeLabContext.course.id,
            activeLabContext.lesson.id,
            true
          );
        }
      }
    } finally {
      setIsRunningTests(false);
      setPracticeRunningMode(null);
    }
  };

  // Benchmark Runner
  const handleRunBenchmark = async () => {
    const targetFile = files.find((f) => f.id === activeFileId && !f.isFolder) || activeFile;
    if (!targetFile || files.length === 0) return;

    if (projectId && targetFile.id) {
      clearSaveTimer(targetFile.id);
      try {
        const currentContent = files.find((f) => f.id === targetFile.id)?.content || '';
        const saveRes = await fetch(`/api/v1/projects/${projectId}/files/${targetFile.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: currentContent }),
        });
        await syncTimestampFromPatch(targetFile.id, saveRes);
      } catch (e) {}
    }

    const detectedLangId = detectLanguage(
      targetFile.name,
      targetFile.content,
      fileLanguageOverrides[targetFile.id],
      currentLang.id
    );
    const executionLang = getLanguageConfig(detectedLangId) || currentLang;

    const syncedFiles = files.map((f) =>
      f.id === targetFile.id ? { ...f, content: targetFile.content } : f
    );

    const res = await benchmarkExecution({
      projectId: projectId || undefined,
      language: executionLang.id,
      files: syncedFiles,
      entrypoint: targetFile.name,
    });
    setBenchmarkResult(res);
  };

  const upsertWorkspaceFile = useCallback(
    async ({
      fileName,
      content,
      targetLang,
      forceOverwrite = false,
      idPrefix = 'learn',
    }: {
      fileName: string;
      content: string;
      targetLang: LanguageConfig;
      forceOverwrite?: boolean;
      idPrefix?: string;
    }): Promise<ProjectFile | null> => {
      const filePath = fileName.startsWith('/') ? fileName : `/${fileName}`;
      const cleanName = fileName.replace(/^\/+/, '');
      const existing = filesRef.current.find(
        (f) => !f.isFolder && f.name.toLowerCase() === cleanName.toLowerCase()
      );

      let resolvedFile: ProjectFile | null = null;
      let resolvedFileId = '';

      if (existing) {
        if (forceOverwrite || !existing.content.trim()) {
          resolvedFile = { ...existing, content };
          filesRef.current = filesRef.current.map((f) =>
            f.id === existing.id ? { ...f, content } : f
          );
          setFiles((prev) =>
            prev.map((f) => (f.id === existing.id ? { ...f, content } : f))
          );
          if (projectId) {
            clearSaveTimer(existing.id);
            try {
              const saveRes = await fetch(
                `/api/v1/projects/${projectId}/files/${existing.id}`,
                {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ content }),
                }
              );
              await syncTimestampFromPatch(existing.id, saveRes);
            } catch {}
          }
        } else {
          resolvedFile = existing;
        }
        resolvedFileId = existing.id;
        setOpenFileIds((prev) =>
          prev.includes(existing.id) ? prev : [...prev, existing.id]
        );
        setActiveFileId(existing.id);
      } else {
        let createdFile: ProjectFile | null = null;
        if (projectId) {
          try {
            const res = await fetch(`/api/v1/projects/${projectId}/files`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: cleanName,
                path: filePath,
                content,
                isFolder: false,
              }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data?.file) {
                createdFile = data.file;
                if (data.file.updatedAt) {
                  lastFetchTimestampRef.current[data.file.id] =
                    data.file.updatedAt;
                }
              }
            }
          } catch {}
        }

        if (!createdFile) {
          createdFile = {
            id: `${idPrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: cleanName,
            path: filePath,
            content,
            isFolder: false,
          };
        }

        resolvedFileId = createdFile.id;
        resolvedFile = createdFile;
        filesRef.current = [...filesRef.current, createdFile];
        setFiles((prev) => [...prev, createdFile!]);
        setOpenFileIds((prev) =>
          prev.includes(createdFile!.id) ? prev : [...prev, createdFile!.id]
        );
        setActiveFileId(createdFile.id);
      }

      if (resolvedFileId) {
        setFileLanguageOverrides((prev) => {
          const updated = { ...prev, [resolvedFileId]: targetLang.id };
          if (getCachedPrivateDataSnapshot()?.authenticated) {
            void patchUserPrivateData({ ideState: { fileLanguageOverrides: updated } });
          } else {
            try {
              localStorage.setItem(
                'cortex_file_language_overrides',
                JSON.stringify(updated)
              );
            } catch {}
          }
          return updated;
        });
      }

      setCurrentLang(targetLang);
      setExecutionResult(null);
      setTraceSession(null);

      return resolvedFile;
    },
    [projectId, syncTimestampFromPatch, clearSaveTimer]
  );

  const getLabFileName = useCallback(
    (lab: LabLesson, langCfg: LanguageConfig): string => {
      if (lab.language === 'sql' && lab.id === 'sql-m1-lab') return 'query.sql';
      const base = lab.ideProblemId || lab.id;
      return `${base}-lab${langCfg.fileExtension}`;
    },
    []
  );

  const hydrateLabLesson = useCallback(
    async (course: Course, lab: LabLesson, forceResetStarter = false) => {
      const targetLang = getLanguageConfig(lab.language || 'python');
      const fileName = getLabFileName(lab, targetLang);
      const labStorageKey = `cortex_learn_lab_code_${lab.id}`;
      let savedLabCode: string | null = null;
      const snapshot = getCachedPrivateDataSnapshot() || (await loadUserSessionAndPrivateData());
      if (snapshot.authenticated && snapshot.data) {
        if (forceResetStarter) {
          void patchUserPrivateData({ learnState: { labCodeByLesson: { [lab.id]: '' } } });
        } else {
          const stored = snapshot.data.learnState?.labCodeByLesson?.[lab.id];
          if (stored && stored.trim().length > 0) {
            savedLabCode = stored;
          }
        }
      } else if (typeof window !== 'undefined') {
        try {
          if (forceResetStarter) {
            window.localStorage.removeItem(labStorageKey);
          } else {
            const stored = window.localStorage.getItem(labStorageKey);
            if (stored && stored.trim().length > 0) {
              savedLabCode = stored;
            }
          }
        } catch {}
      }
      const existingLabFile = filesRef.current.find(
        (f) => !f.isFolder && f.name.toLowerCase() === fileName.toLowerCase()
      );
      const shouldApplySaved = Boolean(
        savedLabCode && (!existingLabFile || existingLabFile.content.trim() === lab.starterCode.trim())
      );
      const resolvedFile = await upsertWorkspaceFile({
        fileName,
        content: savedLabCode ?? lab.starterCode,
        targetLang,
        forceOverwrite: forceResetStarter || shouldApplySaved,
        idPrefix: `lab_${lab.id}`,
      });

      setActivePracticeChallenge(null);
      setIsProblemPanelOpen(false);
      setActiveLearnSnippet(null);
      setActiveSidebarTab('learn');
      setIsSidebarOpen(true);
      setActiveLabContext({
        course,
        lesson: lab,
        fileId: resolvedFile?.id,
      });

      const labTests = resolveLabTestCases(lab);
      setTestCases(labTests);
      if (labTests.length > 0) {
        setActiveBottomTab('tests');
        setIsBottomCollapsed(false);
      }
    },
    [
      getLabFileName,
      setActiveBottomTab,
      setActiveSidebarTab,
      setIsBottomCollapsed,
      setIsSidebarOpen,
      upsertWorkspaceFile,
    ]
  );

  const hydrateSnippetContext = useCallback(
    async (snippet: ActiveLearnSnippetContext) => {
      const targetLang = getLanguageConfig(snippet.language || 'python');
      const cleanName = snippet.filename?.trim() || `snippet${targetLang.fileExtension}`;
      await upsertWorkspaceFile({
        fileName: cleanName,
        content: snippet.code,
        targetLang,
        forceOverwrite: true,
        idPrefix: 'snippet',
      });

      setActivePracticeChallenge(null);
      setIsProblemPanelOpen(false);
      setActiveLabContext(null);
      setActiveLearnSnippet({
        ...snippet,
        language: targetLang.id,
        filename: cleanName,
      });
      setActiveSidebarTab('learn');
      setIsSidebarOpen(true);
    },
    [setActiveSidebarTab, setIsSidebarOpen, upsertWorkspaceFile]
  );

  const isPracticeHubOpen = activeSidebarTab === 'practice' && isSidebarOpen;

  const handlePracticeContentChange = useCallback(
    (newContent: string) => {
      setPracticeFile((prev) => (prev ? { ...prev, content: newContent } : prev));
      if (activePracticeChallenge) {
        const draftKey = `${activePracticeChallenge.id}:${currentLang.id}`;
        practiceDraftsRef.current[draftKey] = newContent;
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              'cortex_practice_drafts_v2',
              JSON.stringify(practiceDraftsRef.current)
            );
          } catch {}
        }
        markProblemAttempted(activePracticeChallenge.id);
      }
    },
    [activePracticeChallenge, currentLang.id, markProblemAttempted]
  );

  const handleLaunchChallenge = useCallback(
    async (challenge: Challenge, preferredLang?: string, forceResetCode = false): Promise<ProjectFile | null> => {
      const challengeLangs = getChallengeLanguages(challenge);
      const langKey =
        challenge.track === 'SQL'
          ? 'sql'
          : preferredLang && challengeLangs.includes(preferredLang)
            ? preferredLang
            : challengeLangs.includes('python')
              ? 'python'
              : challengeLangs[0] || 'python';

      const targetLang = getLanguageConfig(langKey);
      const starterCode = getPracticeSolutionStarter(challenge, langKey) || getChallengeStarterTemplate(challenge, langKey) || targetLang.starterCode || '';
      const fileName = `${challenge.slug}${targetLang.fileExtension}`;
      const filePath = `/${fileName}`;
      const draftKey = `${challenge.id}:${langKey}`;

      if (typeof window !== 'undefined' && Object.keys(practiceDraftsRef.current).length === 0) {
        try {
          const savedRaw = window.localStorage.getItem('cortex_practice_drafts_v2');
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            if (parsed && typeof parsed === 'object') {
              practiceDraftsRef.current = parsed as Record<string, string>;
            }
          }
        } catch {}
      }

      let resolvedCode = starterCode;
      if (forceResetCode) {
        practiceDraftsRef.current[draftKey] = starterCode;
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              'cortex_practice_drafts_v2',
              JSON.stringify(practiceDraftsRef.current)
            );
          } catch {}
        }
      } else if (typeof practiceDraftsRef.current[draftKey] === 'string' && practiceDraftsRef.current[draftKey].trim()) {
        resolvedCode = practiceDraftsRef.current[draftKey];
      }

      const nextPracticeFile: ProjectFile = {
        id: `practice_${challenge.id}_${langKey}`,
        name: fileName,
        path: filePath,
        content: resolvedCode,
        isFolder: false,
      };
      setPracticeFile(nextPracticeFile);

      setCurrentLang(targetLang);
      setExecutionResult(null);
      setTraceSession(null);

      const visibleOfficial = challenge.testCases.filter((tc) => !tc.isHidden);
      const baseOfficial = (visibleOfficial.length > 0 ? visibleOfficial : challenge.testCases).map(
        (tc) => ({ ...tc })
      );
      const isSameChallenge = activePracticeChallenge?.id === challenge.id;

      if (baseOfficial.length > 0) {
        setTestCases((prev) => {
          const customCases = isSameChallenge
            ? prev.filter((tc) => tc.id.startsWith('tc_'))
            : [];
          return [...baseOfficial, ...customCases];
        });
        setActiveBottomTab('tests');
        setIsBottomCollapsed(false);
      } else {
        setTestCases((prev) =>
          isSameChallenge ? prev.filter((tc) => tc.id.startsWith('tc_')) : []
        );
        setActiveBottomTab('output');
        setIsBottomCollapsed(false);
      }

      setActiveLabContext(null);
      setActiveLearnSnippet(null);
      setActivePracticeChallenge(challenge);
      setIsProblemPanelOpen(true);
      setIsPracticeLeftMaximized(false);
      setPracticeLastResult(null);
      setPracticeConsoleOutput('');
      setPracticeActiveCaseIdx(0);
      setPracticeBottomTab(baseOfficial.length > 0 ? 'testcase' : 'console');
      setActiveSidebarTab('files');
      setIsSidebarOpen(false);

      return nextPracticeFile;
    },
    [activePracticeChallenge?.id, setActiveBottomTab, setActiveSidebarTab, setIsBottomCollapsed, setIsSidebarOpen]
  );

  const handleNavigateChallenge = useCallback(
    (direction: 'prev' | 'next' | 'shuffle') => {
      if (!activePracticeChallenge || CHALLENGES.length === 0) return;
      const currentIdx = CHALLENGES.findIndex((c) => c.id === activePracticeChallenge.id);
      let targetIdx = 0;
      if (direction === 'prev') {
        targetIdx = currentIdx <= 0 ? CHALLENGES.length - 1 : currentIdx - 1;
      } else if (direction === 'next') {
        targetIdx = currentIdx >= CHALLENGES.length - 1 ? 0 : currentIdx + 1;
      } else if (CHALLENGES.length > 1) {
        do {
          targetIdx = Math.floor(Math.random() * CHALLENGES.length);
        } while (targetIdx === currentIdx);
      }
      const targetChallenge = CHALLENGES[targetIdx];
      if (targetChallenge) {
        void handleLaunchChallenge(targetChallenge, currentLang?.id, false);
      }
    },
    [activePracticeChallenge, currentLang?.id, handleLaunchChallenge]
  );

  const launchedQueryChallengeRef = useRef<string | null>(null);
  useEffect(() => {
    if (isProjectLoading || typeof window === 'undefined') return;
    const challengeParam = new URLSearchParams(window.location.search).get('challenge');
    if (!challengeParam || launchedQueryChallengeRef.current === challengeParam) return;
    const matched = CHALLENGES.find((c) => c.id === challengeParam || c.slug === challengeParam);
    if (matched) {
      launchedQueryChallengeRef.current = challengeParam;
      void handleLaunchChallenge(matched);
    }
  }, [isProjectLoading, handleLaunchChallenge]);

  const hydratedQueryLearnRef = useRef<string | null>(null);
  useEffect(() => {
    if (isProjectLoading || typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const snippetParam = urlParams.get('snippet');
    const courseParam = urlParams.get('course');
    const lessonParam = urlParams.get('lesson');
    const langParam = urlParams.get('lang');
    const filenameParam = urlParams.get('filename');

    const learnKey = `${snippetParam || ''}|${courseParam || ''}|${lessonParam || ''}|${langParam || ''}|${filenameParam || ''}`;
    if ((!snippetParam && !(courseParam && lessonParam)) || hydratedQueryLearnRef.current === learnKey) {
      return;
    }

    if (snippetParam === '1') {
      hydratedQueryLearnRef.current = learnKey;
      try {
        const raw = window.sessionStorage.getItem('cortex_ide_pending_snippet');
        if (raw) {
          window.sessionStorage.removeItem('cortex_ide_pending_snippet');
          const parsed = JSON.parse(raw) as Partial<ActiveLearnSnippetContext>;
          if (typeof parsed.code === 'string' && parsed.code.trim().length > 0) {
            void hydrateSnippetContext({
              code: parsed.code,
              language: parsed.language || langParam || 'python',
              filename: parsed.filename || filenameParam || 'snippet.py',
              courseId: parsed.courseId || courseParam || undefined,
              lessonId: parsed.lessonId || lessonParam || undefined,
            });
            return;
          }
        }
      } catch {
        // Fallback below if storage is unavailable
      }

      const fallbackLang = getLanguageConfig(langParam || 'python');
      const fallbackName = filenameParam?.trim() || `snippet${fallbackLang.fileExtension}`;
      void (async () => {
        let fallbackCode = fallbackLang.starterCode || '';
        if (courseParam && lessonParam && filenameParam) {
          const matchedCourse = await loadCourseByIdOrSlug(courseParam);
          const matchedLesson = matchedCourse
            ? findLessonInCourse(matchedCourse, lessonParam)
            : undefined;
          if (matchedLesson?.item.type === 'notes') {
            const targetName = filenameParam.trim().toLowerCase();
            const secWithCode = (matchedLesson.item.sections ?? []).find(
              (s) => s.codeBlock && s.codeBlock.filename.trim().toLowerCase() === targetName
            );
            if (secWithCode?.codeBlock) {
              fallbackCode = secWithCode.codeBlock.code;
            } else if (matchedLesson.item.markdown) {
              const mdMatch = matchedLesson.item.markdown.match(/```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/);
              if (mdMatch?.[1]) {
                fallbackCode = mdMatch[1].trim();
              }
            }
          }
        }
        await hydrateSnippetContext({
          code: fallbackCode,
          language: fallbackLang.id,
          filename: fallbackName,
          courseId: courseParam || undefined,
          lessonId: lessonParam || undefined,
        });
      })();
      return;
    }

    if (courseParam && lessonParam) {
      let active = true;
      void (async () => {
        const course = await loadCourseByIdOrSlug(courseParam);
        if (!active || !course) return;
        const found = findLessonInCourse(course, lessonParam);
        if (!found) return;
        hydratedQueryLearnRef.current = learnKey;
        if (found.item.type === 'lab') {
          void hydrateLabLesson(course, found.item, false);
        } else {
          setActiveLabContext(null);
          setActiveLearnSnippet({
            code: '',
            language: langParam || 'python',
            filename: filenameParam || '',
            courseId: course.id,
            lessonId: found.item.id,
          });
          setActiveSidebarTab('learn');
          setIsSidebarOpen(true);
        }
      })();
      return () => {
        active = false;
      };
    }
  }, [
    isProjectLoading,
    hydrateLabLesson,
    hydrateSnippetContext,
    setActiveSidebarTab,
    setIsSidebarOpen,
  ]);

  const appliedQueryTabRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const benchRoomParam = params.get('benchRoom');
    const hasLearnSession = Boolean(
      params.get('snippet') || (params.get('course') && params.get('lesson'))
    );
    if (tabParam === 'learn' && !hasLearnSession) {
      router.replace('/learn');
      return;
    }
    if (benchRoomParam && benchRoomParam.trim()) {
      setActiveBenchRoomId(benchRoomParam.trim());
      setActiveSidebarTab('benchmark');
      setIsSidebarOpen(true);
      appliedQueryTabRef.current = 'benchmark';
      return;
    }
    if (
      tabParam &&
      (tabParam === 'files' ||
        tabParam === 'search' ||
        tabParam === 'practice' ||
        tabParam === 'benchmark') &&
      appliedQueryTabRef.current !== tabParam
    ) {
      appliedQueryTabRef.current = tabParam;
      if (tabParam !== 'practice') {
        setActivePracticeChallenge(null);
      }
      setActiveSidebarTab(tabParam);
      setIsSidebarOpen(true);
    }
  }, [router, setActiveSidebarTab, setIsSidebarOpen]);

  const isPracticeProblemMode = Boolean(activePracticeChallenge) && !isPracticeHubOpen;
  const isBenchmarkModeOpen =
    activeSidebarTab === 'benchmark' && isSidebarOpen && !isPracticeHubOpen;

  // Keyboard Shortcuts Listener (Ctrl+Enter, Ctrl+S)
  const handleRunRef = useRef(handleRun);
  const isPracticeHubOpenRef = useRef(isPracticeHubOpen);
  const isPracticeProblemModeRef = useRef(isPracticeProblemMode);
  const isBenchmarkModeOpenRef = useRef(isBenchmarkModeOpen);
  useEffect(() => {
    handleRunRef.current = handleRun;
    isPracticeHubOpenRef.current = isPracticeHubOpen;
    isPracticeProblemModeRef.current = isPracticeProblemMode;
    isBenchmarkModeOpenRef.current = isBenchmarkModeOpen;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key === 'Enter' &&
        !isPracticeHubOpenRef.current &&
        !isPracticeProblemModeRef.current &&
        !isBenchmarkModeOpenRef.current
      ) {
        e.preventDefault();
        handleRunRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Exit Practice Problem Mode whenever user switches to Files, Benchmark, Learn, or clicks Logo in GlobalSidebar
  useEffect(() => {
    const handleSidebarSwitch = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab?: string }>;
      const targetTab = customEvent.detail?.tab;
      if (targetTab && targetTab !== 'practice') {
        setActivePracticeChallenge(null);
        setIsProblemPanelOpen(false);
      }
    };
    const handleExitPractice = () => {
      setActivePracticeChallenge(null);
      setIsProblemPanelOpen(false);
    };
    window.addEventListener('cortex:sidebar-tab-toggle', handleSidebarSwitch);
    window.addEventListener('cortex:exit-practice-mode', handleExitPractice);
    return () => {
      window.removeEventListener('cortex:sidebar-tab-toggle', handleSidebarSwitch);
      window.removeEventListener('cortex:exit-practice-mode', handleExitPractice);
    };
  }, []);

  // Live Code Visualization Handler
  const handleRunTrace = useCallback(async (explicitTarget?: TraceTargetDescriptor | null) => {
    const target =
      explicitTarget && typeof explicitTarget === 'object' && 'targetKey' in explicitTarget
        ? explicitTarget
        : activeTraceTargetRef.current;

    setTraceSession(null);
    setTracedTargetKey(null);
    if (!isDebuggingRef.current) {
      setActiveDebugLine(undefined);
    }

    if (!target) {
      traceControllerRef.current.invalidate();
      lastOpenTraceKeyRef.current = null;
      setIsTracing(false);
      return;
    }

    lastOpenTraceKeyRef.current = target.targetKey;
    if (editorLayoutModeRef.current === 'code') {
      setEditorLayoutMode('split');
    }

    const currentLangCfg = getLanguageConfig(target.languageId);
    if (
      currentLangCfg.id.toLowerCase() === target.languageId.toLowerCase() &&
      currentLangCfg.id !== currentLang.id
    ) {
      setCurrentLang(currentLangCfg);
    }

    if (!target.isSupported) {
      traceControllerRef.current.invalidate();
      setIsTracing(false);
      return;
    }

    setIsTracing(true);
    try {
      const outcome = await traceControllerRef.current.runTrace({
        target,
        files: filesRef.current,
        stdin: customStdinRef.current,
      });

      if (outcome.kind === 'aborted') {
        return;
      }
      if (outcome.kind === 'success') {
        setTraceSession(outcome.session);
        setTracedTargetKey(outcome.targetKey);
      }
      setIsTracing(false);
    } catch (err) {
      console.error('Visualization error:', err);
      setIsTracing(false);
    }
  }, [currentLang.id, setActiveDebugLine, setEditorLayoutMode]);

  // Automatically reset stale traces when closing Visualize, and auto-retrace on open or active file switch
  useEffect(() => {
    if (editorLayoutMode === 'code') {
      traceControllerRef.current.invalidate();
      setIsTracing(false);
      lastOpenTraceKeyRef.current = null;
      return;
    }

    if (!activeTraceTarget) {
      traceControllerRef.current.invalidate();
      setTraceSession(null);
      setTracedTargetKey(null);
      setIsTracing(false);
      lastOpenTraceKeyRef.current = null;
      return;
    }

    if (lastOpenTraceKeyRef.current !== activeTraceTarget.targetKey) {
      lastOpenTraceKeyRef.current = activeTraceTarget.targetKey;
      void handleRunTrace(activeTraceTarget);
    }
  }, [editorLayoutMode, activeTraceTarget, handleRunTrace]);

  // Visual Debugger Controls wired to useIdeDebugger hook
  const handleStartDebug = () => {
    startDebug(() => {
      setActiveBottomTab('debug');
      setIsBottomCollapsed(false);
    });
  };

  const handleStopDebug = stopDebug;
  const handleStepOver = stepOver;

  const availPracticeLangs = useMemo(
    () => (activePracticeChallenge ? getChallengeLanguages(activePracticeChallenge) : []),
    [activePracticeChallenge]
  );
  const resolvedPracticeLangId = activeChallengeFile
    ? detectLanguage(
        activeChallengeFile.name,
        activeChallengeFile.content,
        fileLanguageOverrides[activeChallengeFile.id],
        currentLang.id
      )
    : currentLang.id;
  const effectivePracticeLangId = availPracticeLangs.includes(resolvedPracticeLangId)
    ? resolvedPracticeLangId
    : availPracticeLangs[0] || currentLang.id;
  const effectivePracticeTestCount = activePracticeChallenge
    ? (isChallengeFileActive
        ? testCases.length
        : testCases.length > 0
          ? testCases.length
          : activePracticeChallenge.testCases.length)
    : 0;

  const executePracticeTests = async (mode: 'run' | 'submit') => {
    if (!activePracticeChallenge) return;
    if (!practiceAuthUser) {
      setPracticeAuthReason(
        mode === 'submit'
          ? 'Sign in to submit your solution.'
          : 'Sign in to run your solution.'
      );
      setIsPracticeAuthModalOpen(true);
      return;
    }
    const officialTests = activePracticeChallenge.testCases || [];
    const visibleTests = testCases.filter((tc) => !tc.isHidden);
    const fallbackVisibleOfficial = officialTests.filter((tc) => !tc.isHidden);
    const runSuite =
      visibleTests.length > 0
        ? visibleTests
        : (fallbackVisibleOfficial.length > 0 ? fallbackVisibleOfficial : officialTests).map((tc) => ({ ...tc }));
    const submitSuite =
      officialTests.length > 0
        ? officialTests.map((tc) => ({ ...tc }))
        : runSuite;
    const suite = mode === 'submit' ? submitSuite : runSuite;

    if (!isChallengeFileActive || !practiceFile) {
      const targetFile = await handleLaunchChallenge(activePracticeChallenge, undefined, false);
      if (!targetFile) return;
      await handleRunAllTests(targetFile, suite, mode);
      return;
    }

    await handleRunAllTests(practiceFile, suite, mode);
  };

  const practiceProblemIdx = activePracticeChallenge
    ? CHALLENGES.findIndex((c) => c.id === activePracticeChallenge.id) + 1
    : 0;

  const isFlagshipIdeMode = !isPracticeHubOpen && !isPracticeProblemMode && !isBenchmarkModeOpen;

  const handleCloseIdeTour = useCallback(() => {
    setIsIdeTourOpen(false);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('cortex_ide_tour_completed_v1', '1');
      } catch {}
    }
    const cached = getCachedPrivateDataSnapshot();
    if (cached?.authenticated) {
      void patchUserPrivateData({ preferences: { ideTourCompleted: true } });
    }
  }, []);

  useEffect(() => {
    if (hasCheckedIdeTourRef.current || isProjectLoading || !isFlagshipIdeMode) return;
    hasCheckedIdeTourRef.current = true;
    if (typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem('cortex_ide_tour_completed_v1') === '1') {
        return;
      }
    } catch {}

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    loadUserSessionAndPrivateData()
      .then((snapshot) => {
        if (cancelled) return;
        if (snapshot.authenticated && snapshot.data?.preferences?.ideTourCompleted) {
          try {
            window.localStorage.setItem('cortex_ide_tour_completed_v1', '1');
          } catch {}
          return;
        }
        timerId = setTimeout(() => {
          if (!cancelled) setIsIdeTourOpen(true);
        }, 450);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [isProjectLoading, isFlagshipIdeMode]);
  const openIdeTabs = useMemo(
    () => files.filter((f) => !f.isFolder && openFileIds.includes(f.id)),
    [files, openFileIds]
  );
  const activeIdeTab =
    openIdeTabs.find((f) => f.id === activeFileId) ||
    (openIdeTabs.length > 0 ? openIdeTabs[0] : null);
  const ideHasActiveError = Boolean(
    (executionResult && executionResult.status !== 'success') ||
      executionResult?.stderr?.trim()
  );

  const commandPaletteItems = useMemo<CommandPaletteItem[]>(() => {
    const fileItems: CommandPaletteItem[] = files
      .filter((f) => !f.isFolder)
      .map((f) => ({
        id: `file-${f.id}`,
        label: f.path.replace(/^\/+/, '') || f.name,
        category: 'File',
        keywords: f.name,
        action: () => {
          setActivePracticeChallenge(null);
          handleSelectFile(f.id);
        },
      }));

    const commandItems: CommandPaletteItem[] = [
      {
        id: 'cmd-run',
        label: 'Run Active File',
        category: 'Command',
        shortcut: 'Ctrl+Enter',
        action: () => {
          setActiveBottomTab('output');
          setIsBottomCollapsed(false);
          void handleRun();
        },
      },
      {
        id: 'cmd-run-stdin',
        label: 'Run with Stdin Input',
        category: 'Command',
        action: () => {
          setActiveBottomTab('output');
          setIsBottomCollapsed(false);
          setTimeout(() => {
            const box = document.querySelector<HTMLTextAreaElement>('[data-testid="ide-stdin-textarea"]');
            box?.focus();
          }, 50);
          if (customStdin.trim()) void handleRun();
        },
      },
      {
        id: 'cmd-run-tests',
        label: 'Run Automated Tests',
        category: 'Command',
        action: () => {
          setActiveBottomTab('tests');
          setIsBottomCollapsed(false);
          void handleRunAllTests();
        },
      },
      {
        id: 'cmd-debug',
        label: 'Start Visual Debugger',
        category: 'Command',
        action: () => handleStartDebug(),
      },
      {
        id: 'cmd-format',
        label: 'Format Active Document',
        category: 'Command',
        action: () => ideFormatFnRef.current?.(),
      },
      {
        id: 'cmd-toggle-sidebar',
        label: 'Toggle Left Sidebar',
        category: 'Navigation',
        shortcut: 'Ctrl+B',
        action: () => setIsSidebarOpen((v) => !v),
      },
      {
        id: 'cmd-toggle-workbench',
        label: 'Toggle Bottom Workbench',
        category: 'Navigation',
        shortcut: 'Ctrl+J',
        action: () => setIsBottomCollapsed((v) => !v),
      },
      {
        id: 'cmd-open-files',
        label: 'Show Explorer Sidebar',
        category: 'Navigation',
        action: () => {
          setActivePracticeChallenge(null);
          setActiveSidebarTab('files');
          setIsSidebarOpen(true);
        },
      },
      {
        id: 'cmd-open-search',
        label: 'Search Across Workspace Files',
        category: 'Navigation',
        action: () => {
          setActivePracticeChallenge(null);
          setActiveSidebarTab('search');
          setIsSidebarOpen(true);
        },
      },
      {
        id: 'cmd-open-practice',
        label: 'Open Practice Hub',
        category: 'Navigation',
        action: () => {
          setActiveSidebarTab('practice');
          setIsSidebarOpen(true);
        },
      },
      {
        id: 'cmd-open-benchmark',
        label: 'Show Telemetry & Benchmarks',
        category: 'Navigation',
        action: () => {
          setActivePracticeChallenge(null);
          setActiveSidebarTab('benchmark');
          setIsSidebarOpen(true);
        },
      },
      {
        id: 'cmd-open-learn',
        label: 'Open CortexLearn Courses',
        category: 'Navigation',
        action: () => {
          router.push('/learn');
        },
      },
      {
        id: 'cmd-theme',
        label: isDarkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        category: 'Command',
        action: () => handleToggleDarkMode(),
      },
      {
        id: 'cmd-ide-tour',
        label: 'Start IDE Guided Tour',
        category: 'Command',
        action: () => {
          setIsIdeTourOpen(true);
        },
      },
      {
        id: 'cmd-ai-complete',
        label: enableInlineSuggestions ? 'Disable AI Complete' : 'Enable AI Complete',
        category: 'Command',
        action: () => handleToggleInlineSuggestions(),
      },
      {
        id: 'cmd-minimap',
        label: showMinimap ? 'Hide Editor Minimap' : 'Show Editor Minimap',
        category: 'Command',
        action: () => handleToggleMinimap(!showMinimap),
      },
      {
        id: 'cmd-feedback',
        label: 'Send Feedback or Report Issue',
        category: 'Command',
        action: () => setIsFeedbackOpen(true),
      },
    ];

    const practiceItems: CommandPaletteItem[] = CHALLENGES.map((ch) => ({
      id: `practice-${ch.id}`,
      label: `Practice: ${ch.title} (${ch.difficulty})`,
      category: 'Practice',
      keywords: `${ch.track} ${ch.tags.join(' ')}`,
      action: () => void handleLaunchChallenge(ch, currentLang?.id),
    }));

    return [...fileItems, ...commandItems, ...practiceItems];
  }, [
    files,
    handleSelectFile,
    customStdin,
    isDarkMode,
    enableInlineSuggestions,
    showMinimap,
    handleToggleMinimap,
    currentLang?.id,
    handleLaunchChallenge,
    setActiveBottomTab,
    setActiveSidebarTab,
    setIsBottomCollapsed,
    setIsSidebarOpen,
  ]);

  if (isProjectLoading) {
    return <IdeWorkspaceSkeleton isDarkMode={isDarkMode} />;
  }

  const activeRailHighlightTab =
    isPracticeHubOpen || isPracticeProblemMode
      ? 'practice'
      : isBenchmarkModeOpen
        ? 'benchmark'
        : isSidebarOpen
          ? activeSidebarTab
          : undefined;

  return (
    <AppShell
      isDarkMode={isDarkMode}
      hideSidebar={isFlagshipIdeMode || isPracticeProblemMode}
      highlightTab={activeRailHighlightTab}
      hasPracticeSession={Boolean(activePracticeChallenge)}
    >
      <div className={`flex flex-col h-full w-full ${isDarkMode ? 'bg-[#0A0A0C] text-zinc-100' : 'bg-[#F4F4F6] text-zinc-900'} overflow-clip font-sans select-none`}>
        {isPracticeHubOpen ? (
          <PracticeHub
            isDarkMode={isDarkMode}
            onToggleDarkMode={handleToggleDarkMode}
            progressMap={practiceProgress}
            activeProblemId={activePracticeChallenge?.id || null}
            onLaunchProblem={(challenge, preferredLang) =>
              handleLaunchChallenge(challenge, preferredLang || currentLang?.id)
            }
            onReturnToEditor={() => {
              setActivePracticeChallenge(null);
              setIsProblemPanelOpen(false);
              setActiveSidebarTab('files');
              setIsSidebarOpen(true);
            }}
          />
        ) : isPracticeProblemMode && activePracticeChallenge ? (
          <PracticeWorkspace
            problem={activePracticeChallenge}
            problems={CHALLENGES}
            problemStatuses={practiceProgress}
            onSelectProblem={(c) => void handleLaunchChallenge(c, undefined, false)}
            language={effectivePracticeLangId}
            languages={availPracticeLangs}
            onLanguageChange={(langId) =>
              void handleLaunchChallenge(activePracticeChallenge, langId, false)
            }
            onFormatCode={() => practiceFormatFnRef.current?.()}
            onResetCode={() => {
              const targetLang = availPracticeLangs.includes(resolvedPracticeLangId)
                ? resolvedPracticeLangId
                : undefined;
              void handleLaunchChallenge(activePracticeChallenge, targetLang, true);
            }}
            onRun={() => executePracticeTests('run')}
            onSubmit={() => executePracticeTests('submit')}
            onDebug={() => {
              setIsPracticeDebugTabOpen(true);
              startDebug(() => {
                setPracticeBottomTab('debug');
              });
            }}
            isDebugging={isDebugging}
            debugActive={isPracticeDebugTabOpen}
            onCloseDebug={() => {
              setIsPracticeDebugTabOpen(false);
              stopDebug();
            }}
            debugSlot={
              <DebuggerPanel
                isDarkMode={isDarkMode}
                isDebugging={isDebugging}
                onStartDebug={() => startDebug(() => setPracticeBottomTab('debug'))}
                onStopDebug={stopDebug}
                onStepOver={stepOver}
                onStepInto={stepInto}
                onStepOut={stepOut}
                onResume={resume}
                breakpoints={breakpoints}
                onToggleBreakpoint={toggleBreakpoint}
                activeLine={activeDebugLine}
                variables={parsedDebugInfo.variables}
                callStack={parsedDebugInfo.callStack}
              />
            }
            onOpenNotes={() => {
              setIsProblemPanelOpen(true);
              setIsPracticeNoteTabOpen(true);
              setPracticeNoteOpenNonce((n) => n + 1);
            }}
            isNotesOpen={isPracticeNoteTabOpen}
            isRunning={isRunningTests}
            runningMode={practiceRunningMode}
            aiAssistEnabled={enableInlineSuggestions}
            onToggleAiAssist={handleToggleInlineSuggestions}
            onBackToHub={() => {
              setActivePracticeChallenge(null);
              setPracticeFile(null);
              setIsProblemPanelOpen(false);
              setActiveSidebarTab('practice');
              setIsSidebarOpen(true);
            }}
            onPrevProblem={() => handleNavigateChallenge('prev')}
            onNextProblem={() => handleNavigateChallenge('next')}
            onShuffleProblem={() => handleNavigateChallenge('shuffle')}
            isDarkMode={isDarkMode}
            onToggleDarkMode={handleToggleDarkMode}
            isLeftCollapsed={!isProblemPanelOpen}
            onExpandLeftPanel={() => setIsProblemPanelOpen(true)}
            leftMaximized={isPracticeLeftMaximized}
            onRequestRestoreLeft={() => setIsPracticeLeftMaximized(false)}
            leftPanel={
              <ProblemDetailsPanel
                key={activePracticeChallenge.id}
                challenge={activePracticeChallenge}
                problemNumber={practiceProblemIdx > 0 ? practiceProblemIdx : undefined}
                isDarkMode={isDarkMode}
                status={practiceProgress[activePracticeChallenge.id] ?? 'unsolved'}
                submissions={practiceSubmissionsByChallenge[activePracticeChallenge.id] || []}
                isChallengeFileActive={isChallengeFileActive}
                activeFileName={practiceFile?.name || null}
                activeTestCasesCount={effectivePracticeTestCount}
                onOpenChallengeFile={() => {
                  if (!practiceFile) {
                    void handleLaunchChallenge(activePracticeChallenge, undefined, false);
                  }
                }}
                onLoadSubmissionCode={async (code, langName) => {
                  const matchedKey = availPracticeLangs.find((k) => {
                    const cfg = getLanguageConfig(k);
                    return (
                      k === langName.toLowerCase() ||
                      cfg?.name.toLowerCase() === langName.toLowerCase()
                    );
                  });

                  if (matchedKey && matchedKey !== effectivePracticeLangId) {
                    await handleLaunchChallenge(activePracticeChallenge, matchedKey, false);
                  }

                  const resolvedLang = matchedKey || effectivePracticeLangId;
                  const draftKey = `${activePracticeChallenge.id}:${resolvedLang}`;
                  practiceDraftsRef.current[draftKey] = code;
                  if (typeof window !== 'undefined') {
                    try {
                      window.localStorage.setItem(
                        'cortex_practice_drafts_v2',
                        JSON.stringify(practiceDraftsRef.current)
                      );
                    } catch {}
                  }
                  setPracticeFile((prev) =>
                    prev
                      ? { ...prev, content: code }
                      : {
                          id: `practice_${activePracticeChallenge.id}_${resolvedLang}`,
                          name: `${activePracticeChallenge.slug}${getLanguageConfig(resolvedLang).fileExtension}`,
                          path: `/${activePracticeChallenge.slug}${getLanguageConfig(resolvedLang).fileExtension}`,
                          content: code,
                          isFolder: false,
                        }
                  );
                }}
                isMaximized={isPracticeLeftMaximized}
                onToggleMaximize={() => setIsPracticeLeftMaximized((prev) => !prev)}
                onClosePanel={() => {
                  setIsPracticeLeftMaximized(false);
                  setIsProblemPanelOpen(false);
                }}
                isNoteTabOpen={isPracticeNoteTabOpen}
                noteOpenNonce={practiceNoteOpenNonce}
                onCloseNoteTab={() => setIsPracticeNoteTabOpen(false)}
              />
            }
            editorSlot={
              <MonacoCodeEditor
                practiceMode
                files={practiceFile ? [practiceFile] : []}
                openFileIds={practiceFile ? [practiceFile.id] : []}
                activeFileId={practiceFile?.id || ''}
                onSelectFile={() => {}}
                saveStatus="saved"
                onForceSave={handleForceSave}
                onCloseFile={() => {}}
                onNewFile={() => {}}
                onContentChange={handlePracticeContentChange}
                language={getMonacoLanguage(currentLang.id || practiceFile?.name || '')}
                theme={theme}
                fontSize={practiceFontSize}
                tabSize={practiceTabSize}
                breakpoints={breakpoints}
                onToggleBreakpoint={toggleBreakpoint}
                activeLine={activeDebugLine}
                diagnostics={executionResult?.diagnostics}
                onCursorChange={(l, c) => {
                  setPracticeCursorPos({ line: l, col: c });
                  if (collabBrokerRef.current) {
                    collabBrokerRef.current.updateCursor(activeFileId, l, c);
                  }
                }}
                onFormatReady={(fn) => {
                  practiceFormatFnRef.current = fn;
                }}
                onEditorActionsReady={(actions) => {
                  practiceEditorActionsRef.current = actions;
                }}
                isDarkMode={isDarkMode}
                onToggleDarkMode={handleToggleDarkMode}
                quickFixResult={fixResult}
                isQuickFixOpen={isQuickFixOpen}
                onCloseQuickFix={() => setIsQuickFixOpen(false)}
                onApplyExplanationComment={handleApplyExplanationComment}
                onApplyLiveFix={handleApplyLiveFix}
                aiProvider={aiSettings.provider === 'gemini' || Boolean(aiSettings.apiKey) ? 'gemini' : 'offline'}
                apiKey={aiSettings.apiKey || ''}
                onSaveApiKey={handleSaveApiKey}
                isAnalyzingFix={isAnalyzingFix}
                onReanalyzeWithKey={handleReanalyzeWithKey}
                enableInlineSuggestions={enableInlineSuggestions}
                aiCompleteStatus={inlineAiState.status}
                onToggleInlineSuggestions={handleToggleInlineSuggestions}
                isExecutable={currentLang.executable !== false}
              />
            }
            assistantSlot={
              <AIAssistantPanel
                isDarkMode={isDarkMode}
                currentCode={practiceFile?.content || ''}
                language={currentLang.id}
                activeFileName={practiceFile?.name}
                isActiveTab={practiceBottomTab === 'assistant'}
                onInsertCode={
                  practiceFile
                    ? (code) => practiceEditorActionsRef.current?.insertAtCursor(code)
                    : undefined
                }
                onApplyCode={
                  practiceFile
                    ? (code) => {
                        if (practiceEditorActionsRef.current) {
                          practiceEditorActionsRef.current.applyCode(code);
                        } else {
                          handlePracticeContentChange(code);
                        }
                      }
                    : undefined
                }
                settings={aiSettings}
                onUpdateSettings={(s) => setAiSettings((prev) => ({ ...prev, ...s }))}
                onTriggerConvert={handleConvertActiveFile}
                questionContext={{
                  id: activePracticeChallenge.id,
                  title: activePracticeChallenge.title,
                  difficulty: activePracticeChallenge.difficulty,
                  description: activePracticeChallenge.description,
                  constraints: activePracticeChallenge.constraints,
                }}
                onTriggerAutoFix={() => {
                  if (!practiceFile) return;
                  processAutoFix(
                    practiceFile.content,
                    executionResult?.stderr || '',
                    executionResult?.diagnostics || []
                  );
                }}
              />
            }
            testCases={testCases}
            activeCaseIdx={practiceActiveCaseIdx}
            onSelectCaseIdx={setPracticeActiveCaseIdx}
            onAddTestCase={() => {
              const nextIdx = testCases.length;
              setTestCases((prev) => [
                ...prev,
                {
                  id: `tc_${Date.now()}`,
                  name: `Case ${prev.length + 1}`,
                  stdin: '',
                  expectedStdout: '',
                  isHidden: false,
                },
              ]);
              setPracticeActiveCaseIdx(nextIdx);
            }}
            onDeleteTestCase={(id) => {
              setTestCases((prev) => prev.filter((tc) => tc.id !== id));
              setPracticeActiveCaseIdx((idx) => Math.max(0, idx - 1));
            }}
            onUpdateTestCase={(idx, field, value) => {
              setTestCases((prev) =>
                prev.map((tc, i) => (i === idx ? { ...tc, [field]: value } : tc))
              );
            }}
            lastResult={practiceLastResult}
            consoleOutput={practiceConsoleOutput}
            cursorPos={practiceCursorPos}
            saveStatus={saveStatus}
            onForceSave={handleForceSave}
            fontSize={practiceFontSize}
            onChangeFontSize={(sz) => {
              setPracticeFontSize(sz);
              if (getCachedPrivateDataSnapshot()?.authenticated) {
                void patchUserPrivateData({ preferences: { practiceFontSize: sz } });
              } else if (typeof window !== 'undefined') {
                try {
                  localStorage.setItem('cortex_practice_font_size', String(sz));
                } catch {}
              }
            }}
            tabSize={practiceTabSize}
            onChangeTabSize={(ts) => {
              setPracticeTabSize(ts);
              if (getCachedPrivateDataSnapshot()?.authenticated) {
                void patchUserPrivateData({ preferences: { practiceTabSize: ts } });
              } else if (typeof window !== 'undefined') {
                try {
                  localStorage.setItem('cortex_practice_tab_size', String(ts));
                } catch {}
              }
            }}
            bottomTab={practiceBottomTab}
            onBottomTabChange={setPracticeBottomTab}
            authUser={practiceAuthUser}
            onOpenAuthModal={(reason) => {
              setPracticeAuthReason(reason || 'Sign in to your Cortex account.');
              setIsPracticeAuthModalOpen(true);
            }}
            onSignOut={async () => {
              try {
                await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
              } catch {}
              setPracticeAuthUser(null);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('cortex-auth-changed'));
              }
            }}
            collaboratorsCount={collaborators.length}
            onOpenCollab={() => {
              setActivePracticeChallenge(null);
              setPracticeFile(null);
              setIsProblemPanelOpen(false);
              setActiveSidebarTab('benchmark');
              setIsSidebarOpen(true);
            }}
            overlaySlot={
              <PracticeAuthModal
                isOpen={isPracticeAuthModalOpen}
                onClose={() => setIsPracticeAuthModalOpen(false)}
                onAuthSuccess={(user) => {
                  setPracticeAuthUser(user);
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new Event('cortex-auth-changed'));
                  }
                }}
                reason={practiceAuthReason}
              />
            }
          />
        ) : isBenchmarkModeOpen ? (
          <BenchmarkWorkspace
            initialCode={activeFile?.content || ''}
            initialLanguage={currentLang.id}
            initialFileName={activeFile?.name || 'main'}
            isDarkMode={isDarkMode}
            onToggleDarkMode={handleToggleDarkMode}
            roomId={activeBenchRoomId}
            onCodeChange={handleContentChange}
            onRoomChange={setActiveBenchRoomId}
            onExitBenchmark={() => setActiveSidebarTab('files')}
          />
        ) : (
          <>
            <Navbar
              hideVisibleBar
              isDarkMode={isDarkMode}
              currentLanguage={currentLang}
              onLanguageChange={handleLanguageChange}
              onRun={handleRun}
              isRunning={isRunning}
              onDebug={handleStartDebug}
              isDebugging={isDebugging}
              onVisualize={handleRunTrace}
              isVisualizing={isTracing}
              layoutMode={editorLayoutMode}
              onLayoutModeChange={setEditorLayoutMode}
              autoFixEnabled={aiSettings.autoFixErrors}
              onToggleAutoFix={() =>
                setAiSettings((s) => ({ ...s, autoFixErrors: !s.autoFixErrors }))
              }
              onOpenShare={() => setIsShareOpen(true)}
            />
            <CortexIdeShell
              workspaceName={projectName || 'cortex-workspace'}
              isDarkMode={isDarkMode}
              onToggleDarkMode={handleToggleDarkMode}
              currentLanguage={currentLang}
              onLanguageChange={handleLanguageChange}
              isExecutable={currentLang.executable !== false}
              selectedSqlDialect={selectedSqlDialect}
              onSqlDialectChange={setSelectedSqlDialect}
              openTabs={openIdeTabs}
              activeTab={activeIdeTab}
              onSelectTab={handleSelectFile}
              onCloseTab={handleCloseFileTab}
              onNewFile={handleCreateNewTabFile}
              aiCompleteEnabled={enableInlineSuggestions}
              aiCompleteStatus={inlineAiState.status}
              aiCompleteProgress={inlineAiState.progress}
              aiCompleteBackend={inlineAiState.backend}
              onToggleAiComplete={handleToggleInlineSuggestions}
              isRunning={isRunning}
              onRun={handleRun}
              onRunWithStdin={() => {
                setActiveBottomTab('output');
                setIsBottomCollapsed(false);
                setTimeout(() => {
                  const box = document.querySelector<HTMLTextAreaElement>(
                    '[data-testid="ide-stdin-textarea"]'
                  );
                  box?.focus();
                }, 60);
                if (customStdin.trim()) {
                  void handleRun();
                }
              }}
              onRunTests={() => {
                setActiveBottomTab('tests');
                setIsBottomCollapsed(false);
                void handleRunAllTests();
              }}
              onDebug={handleStartDebug}
              onFormatCode={() => ideFormatFnRef.current?.()}
              editorLayoutMode={editorLayoutMode}
              onChangeEditorLayoutMode={(mode) => {
                setEditorLayoutMode(mode);
                if (mode !== 'code') {
                  setIsBottomCollapsed(true);
                }
              }}
              onClearOutput={() => setExecutionResult(null)}
              executionResult={executionResult}
              saveStatus={saveStatus}
              cursorPos={ideCursorPos}
              tabSize={4}
              hasActiveError={ideHasActiveError}
              onOpenFeedback={() => setIsFeedbackOpen(true)}
              onShare={() => setIsShareOpen(true)}
              activeSidebarTab={activeSidebarTab}
              isSidebarOpen={isSidebarOpen}
              hideSidebarDrawer={isBenchmarkModeOpen}
              hideBottomWorkbench={isBenchmarkModeOpen}
              sidebarWidth={sidebarWidth}
              onResizeSidebar={setSidebarWidth}
              onToggleSidebarOpen={() => setIsSidebarOpen((prev) => !prev)}
              activeBottomTab={activeBottomTab}
              onChangeBottomTab={setActiveBottomTab}
              isBottomOpen={!isBottomCollapsed}
              onToggleBottomOpen={(open) => {
                const nextCollapsed = typeof open === 'boolean' ? !open : !isBottomCollapsed;
                setIsBottomCollapsed(nextCollapsed);
                if (!nextCollapsed) {
                  setEditorLayoutMode('code');
                }
              }}
              bottomHeight={dockHeight}
              onResizeBottom={setDockHeight}
              sidebarRef={fileExplorerRef}
              commandPaletteItems={commandPaletteItems}
              renderRail={() => (
                <GlobalSidebar
                  isDarkMode={isDarkMode}
                  highlightTab={activeRailHighlightTab}
                  hasPracticeSession={Boolean(activePracticeChallenge)}
                />
              )}
              renderLeftPanel={(panel) => (
                <>
                  {panel === 'files' && (
                    <FileExplorer
                      width={sidebarWidth}
                      files={files}
                      activeFileId={activeFileId}
                      onSelectFile={handleSelectFile}
                      currentLanguage={currentLang}
                      onOpenFeedback={() => setIsFeedbackOpen(true)}
                      hasActiveError={ideHasActiveError}
                      onUploadFiles={handleUploadFiles}
                      onDownloadFile={handleDownloadFile}
                      onCreateFile={async (name, isFolder, parentFolderId) => {
                        const parent = parentFolderId ? files.find((f) => f.id === parentFolderId) : null;
                        const parentPath = parent ? parent.path.replace(/\/$/, '') : '';
                        const extLangId = detectLanguageFromFilename(name);
                        const detectedLangId = extLangId || 'plaintext';
                        const detectedLang = getLanguageConfig(detectedLangId);
                        const starter = isFolder
                          ? ''
                          : extLangId
                            ? getStarterContentForFile(name, detectedLang)
                            : getStarterContentForFile(name);
                        const initialContent = starter;
                        const path = parent ? `${parentPath}/${name}` : `/${name}`;

                        if (projectId) {
                          try {
                            const res = await fetch(`/api/v1/projects/${projectId}/files`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                name,
                                path,
                                content: initialContent,
                                isFolder,
                                ...(parentFolderId ? { parentId: parentFolderId } : {}),
                              })
                            });
                            if (res.ok) {
                              const data = await res.json();
                              const newF: ProjectFile = {
                                ...data.file,
                                ...(parentFolderId && !data.file?.parentId ? { parentId: parentFolderId } : {}),
                              };
                              setFiles((prev) => [...prev, newF]);
                              if (data.file?.updatedAt) lastFetchTimestampRef.current[newF.id] = data.file.updatedAt;
                              if (!isFolder) {
                                setOpenFileIds((prev) => (prev.includes(newF.id) ? prev : [...prev, newF.id]));
                                setActiveFileId(newF.id);
                                if (extLangId) {
                                  setCurrentLang(detectedLang);
                                }
                              }
                            }
                          } catch (e) { console.error(e); }
                        } else {
                          const newF: ProjectFile = {
                            id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                            name,
                            path,
                            content: initialContent,
                            isFolder,
                            parentId: parentFolderId,
                          };
                          setFiles((prev) => [...prev, newF]);
                          if (!isFolder) {
                            setOpenFileIds((prev) => [...prev, newF.id]);
                            setActiveFileId(newF.id);
                            if (extLangId) {
                              setCurrentLang(detectedLang);
                            }
                          }
                        }
                      }}
                      onDeleteFile={async (id) => {
                        const targetFile = files.find((f) => f.id === id);
                        const targetPrefix =
                          targetFile?.isFolder && targetFile.path
                            ? `${targetFile.path.replace(/\/$/, '')}/`
                            : null;

                        const toDeleteSet = new Set<string>([id]);
                        let added = true;
                        while (added) {
                          added = false;
                          for (const f of files) {
                            if (toDeleteSet.has(f.id)) continue;
                            if (
                              (f.parentId && toDeleteSet.has(f.parentId)) ||
                              (targetPrefix && f.path && f.path.startsWith(targetPrefix))
                            ) {
                              toDeleteSet.add(f.id);
                              added = true;
                            }
                          }
                        }
                        const toDelete = Array.from(toDeleteSet);

                        for (const delId of toDeleteSet) {
                          clearSaveTimer(delId);
                          delete lastFetchTimestampRef.current[delId];
                        }

                        if (projectId) {
                          await Promise.allSettled(
                            toDelete.map((delId) =>
                              fetch(`/api/v1/projects/${projectId}/files/${delId}`, { method: 'DELETE' }).catch((e) => {
                                console.error(e);
                              })
                            )
                          );
                        }

                        setFiles((prev) => prev.filter((f) => !toDeleteSet.has(f.id)));
                        const remainingOpen = openFileIds.filter((openId) => !toDeleteSet.has(openId));
                        setOpenFileIds((prev) => prev.filter((openId) => !toDeleteSet.has(openId)));
                        if (toDeleteSet.has(activeFileId)) {
                          const remainingNonFolderOpen = remainingOpen.filter((openId) => {
                            const f = files.find((item) => item.id === openId);
                            return f && !f.isFolder;
                          });
                          if (remainingNonFolderOpen[0]) {
                            handleSelectFile(remainingNonFolderOpen[0]);
                          } else {
                            setActiveFileId('');
                          }
                        }
                      }}
                      onRenameFile={async (id, newName) => {
                        clearSaveTimer(id);
                        const f = files.find((x) => x.id === id);
                        const cleanPath = f ? f.path.replace(/\/+$/, '') : '';
                        const parentPath = cleanPath ? cleanPath.substring(0, cleanPath.lastIndexOf('/')) : '';
                        const newPath = parentPath === '' ? `/${newName}` : `${parentPath}/${newName}`;

                        const oldPrefix = f?.isFolder && f.path ? `${f.path.replace(/\/$/, '')}/` : null;
                        const newPrefix = f?.isFolder ? `${newPath.replace(/\/$/, '')}/` : null;

                        const updatedDescendants: Array<{ id: string; path: string }> = [];
                        if (oldPrefix && newPrefix) {
                          for (const file of files) {
                            if (file.id !== id && file.path && file.path.startsWith(oldPrefix)) {
                              updatedDescendants.push({
                                id: file.id,
                                path: `${newPrefix}${file.path.slice(oldPrefix.length)}`,
                              });
                            }
                          }
                        }

                        let updatedContent = f?.content ?? '';
                        const oldDetectedId = f ? detectLanguageFromFilename(f.name) : null;
                        const newDetectedId = detectLanguage(newName, '', undefined, 'plaintext');
                        const newConf = getLanguageConfig(newDetectedId);
                        const shouldReplaceStarter =
                          Boolean(f && !f.isFolder) &&
                          oldDetectedId !== newDetectedId &&
                          isUntouchedStarterCode(f?.content || '', f?.name);

                        if (shouldReplaceStarter) {
                          updatedContent = getStarterContentForFile(newName, newConf);
                        }

                        if (projectId) {
                          try {
                            const renameRes = await fetch(`/api/v1/projects/${projectId}/files/${id}`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                name: newName,
                                path: newPath,
                                ...(shouldReplaceStarter || (id === activeFileId && f && !f.isFolder)
                                  ? { content: updatedContent }
                                  : {}),
                              }),
                            });
                            await syncTimestampFromPatch(id, renameRes);
                            if (id === activeFileId && renameRes.ok) {
                              setSaveStatus('saved');
                            }
                            if (updatedDescendants.length > 0) {
                              await Promise.allSettled(
                                updatedDescendants.map((desc) =>
                                  fetch(`/api/v1/projects/${projectId}/files/${desc.id}`, {
                                    method: 'PATCH',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ path: desc.path }),
                                  }).then((res) => syncTimestampFromPatch(desc.id, res))
                                )
                              );
                            }
                          } catch (e) { console.error(e); }
                        }

                        if (f && !f.isFolder) {
                          setFileLanguageOverrides((prev) => {
                            if (!(id in prev)) return prev;
                            const next = { ...prev };
                            delete next[id];
                            if (getCachedPrivateDataSnapshot()?.authenticated) {
                              void patchUserPrivateData({ ideState: { fileLanguageOverrides: next } });
                            } else {
                              try {
                                localStorage.setItem('cortex_file_language_overrides', JSON.stringify(next));
                              } catch {}
                            }
                            return next;
                          });

                          if (id === activeFileId && newConf) {
                            setCurrentLang(newConf);
                          }
                        }

                        const descendantPathMap = new Map(updatedDescendants.map((d) => [d.id, d.path]));
                        setFiles((prev) =>
                          prev.map((file) => {
                            if (file.id === id) {
                              return {
                                ...file,
                                name: newName,
                                path: newPath,
                                content: updatedContent,
                              };
                            }
                            const nextDescPath = descendantPathMap.get(file.id);
                            if (nextDescPath) {
                              return { ...file, path: nextDescPath };
                            }
                            return file;
                          })
                        );
                      }}
                      onExportProject={() => {
                        const zipData: Record<string, Uint8Array> = {};
                        files.forEach((f) => {
                          if (!f.isFolder) {
                            const cleanPath = f.path.replace(/^\/+/, '') || f.name;
                            const content = f.id === activeFileId ? (activeFile?.content || f.content || '') : (f.content || '');
                            zipData[cleanPath] = strToU8(content);
                          }
                        });
                        const zipped = zipSync(zipData);
                        const blob = new Blob([zipped as any], { type: 'application/zip' });
                        const url = URL.createObjectURL(blob);
                        const dl = document.createElement('a');
                        dl.href = url;
                        dl.download = `${projectId || 'cortex-project'}.zip`;
                        document.body.appendChild(dl);
                        dl.click();
                        document.body.removeChild(dl);
                        URL.revokeObjectURL(url);
                      }}
                      onImportProject={async (file) => {
                        if (!projectId) return;
                        const formData = new FormData();
                        formData.append('file', file);

                        try {
                          const res = await fetch(`/api/v1/projects/${projectId}/import`, {
                            method: 'POST',
                            body: formData,
                          });
                          if (res.ok) {
                            const data = await res.json();
                            const importedFiles = data.files || [];
                            setFiles(importedFiles);
                            importedFiles.forEach((f: any) => {
                              if (f.updatedAt) lastFetchTimestampRef.current[f.id] = f.updatedAt;
                            });
                            if (importedFiles.length > 0) {
                              const firstFile = importedFiles.find((f: ProjectFile) => !f.isFolder);
                              if (firstFile) {
                                setActiveFileId(firstFile.id);
                                setOpenFileIds([firstFile.id]);
                              }
                            }
                          }
                        } catch (e) {
                          console.error('Import failed', e);
                        }
                      }}
                      isDarkMode={isDarkMode}
                    />
                  )}

                  {panel === 'search' && (
                    <SearchSidebar
                      width={sidebarWidth}
                      files={files}
                      isDarkMode={isDarkMode}
                      onSelectMatch={(fileId, lineNumber) => {
                        handleSelectFile(fileId);
                        if (lineNumber && lineNumber > 0) {
                          setSearchJumpTarget({
                            fileId,
                            line: lineNumber,
                            nonce: Date.now(),
                          });
                        }
                      }}
                    />
                  )}

                  {panel === 'benchmark' && (
                    <BenchmarkSidebar
                      width={sidebarWidth}
                      isDarkMode={isDarkMode}
                      onLoadCode={(code, lang) => {
                        const foundLang = SUPPORTED_LANGUAGES.find(
                          (l) => l.id === lang || l.monacoLang === lang
                        );
                        if (foundLang) handleLanguageChange(foundLang);
                        if (activeFile) {
                          setFiles((prev) =>
                            prev.map((f) => (f.id === activeFileId ? { ...f, content: code } : f))
                          );
                        }
                      }}
                    />
                  )}

                  {panel === 'learn' && (activeLabContext || activeLearnSnippet) && (
                    <LearnSidebar
                      width={sidebarWidth}
                      isDarkMode={isDarkMode}
                      currentLanguage={currentLang?.id}
                      activeCourseId={
                        activeLabContext?.course.id || activeLearnSnippet?.courseId || null
                      }
                      activeLessonId={
                        activeLabContext?.lesson.id || activeLearnSnippet?.lessonId || null
                      }
                      activeLabFileName={
                        (activeLabContext?.fileId
                          ? files.find((f) => f.id === activeLabContext.fileId)?.name
                          : undefined) ||
                        activeLearnSnippet?.filename ||
                        null
                      }
                      activeSnippet={activeLearnSnippet}
                      labTestCases={testCases}
                      isRunningTests={isRunningTests}
                      onRunLabTests={() => {
                        const labFile = activeLabContext?.fileId
                          ? files.find((f) => f.id === activeLabContext.fileId)
                          : undefined;
                        void handleRunAllTests(labFile, undefined, 'run');
                      }}
                      onLoadStarterCode={(lab, course) => {
                        void hydrateLabLesson(course, lab, true);
                      }}
                      onClearLearnContext={() => {
                        setActiveLabContext(null);
                        setActiveLearnSnippet(null);
                      }}
                      onLoadLesson={(code, lang, _title, filename) => {
                        const targetLang =
                          SUPPORTED_LANGUAGES.find(
                            (l) => l.id === lang || l.monacoLang === lang
                          ) || getLanguageConfig(lang);
                        if (filename) {
                          void upsertWorkspaceFile({
                            fileName: filename,
                            content: code,
                            targetLang,
                            forceOverwrite: true,
                            idPrefix: 'snippet',
                          });
                          return;
                        }
                        if (targetLang) handleLanguageChange(targetLang);
                        if (activeFile) {
                          setFiles((prev) =>
                            prev.map((f) =>
                              f.id === activeFileId ? { ...f, content: code } : f
                            )
                          );
                        }
                      }}
                    />
                  )}
                </>
              )}
              renderEditor={() => (
                <div ref={splitContainerRef} className="flex h-full w-full overflow-hidden relative">
                  <div
                    className={`${editorLayoutMode === 'visualize' ? 'hidden ' : ''}${
                      editorLayoutMode === 'split'
                        ? isDarkMode
                          ? 'min-w-0 border-r border-white/[0.07]'
                          : 'min-w-0 border-r border-black/[0.08]'
                        : 'w-full'
                    } h-full overflow-hidden relative select-text`}
                    style={
                      editorLayoutMode === 'split'
                        ? { width: `${100 - vizSplitPercent}%`, userSelect: 'text' }
                        : { userSelect: 'text' }
                    }
                  >
                    <MonacoCodeEditor
                      hideChrome
                      wordWrap="on"
                      showMinimap={showMinimap}
                      jumpToLine={searchJumpTarget}
                      onFormatReady={(fn) => {
                        ideFormatFnRef.current = fn;
                      }}
                      onEditorActionsReady={(actions) => {
                        ideEditorActionsRef.current = actions;
                      }}
                      files={files}
                      openFileIds={openFileIds}
                      activeFileId={activeFileId}
                      onSelectFile={handleSelectFile}
                      saveStatus={saveStatus}
                      onForceSave={handleForceSave}
                      onCloseFile={handleCloseFileTab}
                      onNewFile={handleCreateNewTabFile}
                      onContentChange={handleContentChange}
                      language={getMonacoLanguage(currentLang.id || activeFile?.name || '')}
                      theme={theme}
                      fontSize={fontSize}
                      breakpoints={breakpoints}
                      onToggleBreakpoint={toggleBreakpoint}
                      activeLine={activeDebugLine}
                      diagnostics={executionResult?.diagnostics}
                      onCursorChange={(l, c) => {
                        setIdeCursorPos({ line: l, col: c });
                        if (collabBrokerRef.current) {
                          collabBrokerRef.current.updateCursor(activeFileId, l, c);
                        }
                      }}
                      isDarkMode={isDarkMode}
                      onToggleDarkMode={handleToggleDarkMode}
                      isFullscreen={isFullscreen}
                      onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
                      quickFixResult={fixResult}
                      isQuickFixOpen={isQuickFixOpen}
                      onCloseQuickFix={() => setIsQuickFixOpen(false)}
                      onApplyExplanationComment={handleApplyExplanationComment}
                      onApplyLiveFix={handleApplyLiveFix}
                      aiProvider={aiSettings.provider === 'gemini' || Boolean(aiSettings.apiKey) ? 'gemini' : 'offline'}
                      apiKey={aiSettings.apiKey || ''}
                      onSaveApiKey={handleSaveApiKey}
                      isAnalyzingFix={isAnalyzingFix}
                      onReanalyzeWithKey={handleReanalyzeWithKey}
                      enableInlineSuggestions={enableInlineSuggestions}
                      aiCompleteStatus={inlineAiState.status}
                      onToggleInlineSuggestions={handleToggleInlineSuggestions}
                      onRun={handleRun}
                      isRunning={isRunning}
                      onDebug={handleStartDebug}
                      isDebugging={isDebugging}
                      isExecutable={currentLang.executable !== false}
                    />
                  </div>

                  {editorLayoutMode === 'split' && (
                    <div
                      data-testid="ide-viz-resizer"
                      role="separator"
                      aria-orientation="vertical"
                      aria-label="Resize code editor and visualization pane"
                      title="Drag to resize Visualization width (double-click to reset 50%)"
                      onDoubleClick={() => {
                        setVizSplitPercent(50);
                        window.dispatchEvent(new Event('resize'));
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const container = splitContainerRef.current;
                        if (!container) return;
                        const handleMove = (moveEv: MouseEvent) => {
                          const rect = container.getBoundingClientRect();
                          if (rect.width <= 0) return;
                          const rawVizPercent = ((rect.right - moveEv.clientX) / rect.width) * 100;
                          const clamped = Math.max(25, Math.min(75, Math.round(rawVizPercent * 10) / 10));
                          setVizSplitPercent(clamped);
                          window.dispatchEvent(new Event('resize'));
                        };
                        const handleUp = () => {
                          window.removeEventListener('mousemove', handleMove);
                          window.removeEventListener('mouseup', handleUp);
                          window.dispatchEvent(new Event('resize'));
                        };
                        window.addEventListener('mousemove', handleMove);
                        window.addEventListener('mouseup', handleUp);
                      }}
                      className={`w-1.5 flex-shrink-0 cursor-col-resize transition-colors flex items-center justify-center group ${
                        isDarkMode
                          ? 'bg-[#181920] hover:bg-[#06B6D4]/40 border-x border-white/[0.06]'
                          : 'bg-gray-200 hover:bg-cyan-500/40 border-x border-black/[0.08]'
                      }`}
                    >
                      <div className="w-0.5 h-8 rounded-full bg-[#52525B] group-hover:bg-[#06B6D4]" />
                    </div>
                  )}

                  {(editorLayoutMode === 'visualize' || editorLayoutMode === 'split') && (
                    <div
                      className={`${editorLayoutMode === 'split' ? '' : 'w-full'} min-w-0 min-h-0 h-full overflow-hidden relative`}
                      style={editorLayoutMode === 'split' ? { width: `${vizSplitPercent}%` } : undefined}
                    >
                      <CodeVisualizationWorkspace
                        traceSession={
                          activeTraceTarget && tracedTargetKey === activeTraceTarget.targetKey
                            ? traceSession
                            : null
                        }
                        isLoading={isTracing}
                        isDarkMode={isDarkMode}
                        language={activeTraceTarget?.languageId || currentLang.id}
                        sourceCode={activeFile?.content || ''}
                        onRunTrace={() => void handleRunTrace(activeTraceTarget)}
                        onStepChange={(line) => setActiveDebugLine(line)}
                        showSourcePane={editorLayoutMode === 'visualize'}
                        activeFileName={activeTraceTarget?.fileName || activeFile?.name}
                      />
                    </div>
                  )}
                </div>
              )}
              renderOutput={() => (
                <OutputPanel
                  result={executionResult}
                  isRunning={isRunning}
                  isDarkMode={isDarkMode}
                  stdin={customStdin}
                  customStdin={customStdin}
                  onStdinChange={setCustomStdin}
                  onChangeCustomStdin={setCustomStdin}
                  onRun={handleRun}
                  onTriggerAutoFix={() => {
                    if (!activeFile) return;
                    setEditorLayoutMode('code');
                    setIsBottomCollapsed(false);
                    setActiveBottomTab('ai');
                    const detail: AssistantQuickFixDetail = {
                      code: activeFile.content,
                      language: currentLang.id,
                      fileName: activeFile.name,
                      stderr: executionResult?.stderr || '',
                      diagnostics: executionResult?.diagnostics || [],
                    };
                    setTimeout(() => {
                      window.dispatchEvent(
                        new CustomEvent<AssistantQuickFixDetail>(ASSISTANT_QUICK_FIX_EVENT, {
                          detail,
                        })
                      );
                    }, 80);
                  }}
                />
              )}
              renderTerminal={() => (
                <TerminalPanel
                  files={files}
                  activeFileId={activeFileId}
                  onSyncFiles={setFiles}
                  isDarkMode={isDarkMode}
                  stdin={customStdin}
                  customStdin={customStdin}
                  onStdinChange={setCustomStdin}
                  onChangeCustomStdin={setCustomStdin}
                />
              )}
              renderTests={() => (
                <TestCasesPanel
                  testCases={testCases}
                  isDarkMode={isDarkMode}
                  onAddTestCase={(tc) =>
                    setTestCases((prev) => [...prev, { ...tc, id: `tc_${Date.now()}` }])
                  }
                  onDeleteTestCase={(id) =>
                    setTestCases((prev) => prev.filter((t) => t.id !== id))
                  }
                  onRunAllTests={() => handleRunAllTests()}
                  onRunBenchmark={handleRunBenchmark}
                  isRunningTests={isRunningTests}
                  benchmarkResult={benchmarkResult}
                  customStdin={customStdin}
                  onChangeCustomStdin={setCustomStdin}
                />
              )}
              renderAssistant={() => (
                <AIAssistantPanel
                  isDarkMode={isDarkMode}
                  currentCode={activeFile?.content || ''}
                  language={currentLang.id}
                  activeFileName={activeIdeTab?.name || activeFile?.name}
                  isActiveTab={activeBottomTab === 'ai' && !isBottomCollapsed}
                  onInsertCode={
                    activeFile
                      ? (code) => ideEditorActionsRef.current?.insertAtCursor(code)
                      : undefined
                  }
                  onApplyCode={
                    activeFile
                      ? (code) => {
                          if (ideEditorActionsRef.current) {
                            ideEditorActionsRef.current.applyCode(code);
                          } else {
                            handleContentChange(code);
                          }
                        }
                      : undefined
                  }
                  settings={aiSettings}
                  onUpdateSettings={(s) => setAiSettings((prev) => ({ ...prev, ...s }))}
                  onTriggerConvert={handleConvertActiveFile}
                  onTriggerAutoFix={() => {
                    if (!activeFile) return;
                    setEditorLayoutMode('code');
                    setIsBottomCollapsed(false);
                    setActiveBottomTab('ai');
                    const detail: AssistantQuickFixDetail = {
                      code: activeFile.content,
                      language: currentLang.id,
                      fileName: activeFile.name,
                      stderr: executionResult?.stderr || '',
                      diagnostics: executionResult?.diagnostics || [],
                    };
                    setTimeout(() => {
                      window.dispatchEvent(
                        new CustomEvent<AssistantQuickFixDetail>(ASSISTANT_QUICK_FIX_EVENT, {
                          detail,
                        })
                      );
                    }, 80);
                  }}
                />
              )}
              renderDebugger={() => (
                <DebuggerPanel
                  isDarkMode={isDarkMode}
                  isDebugging={isDebugging}
                  onStartDebug={handleStartDebug}
                  onStopDebug={handleStopDebug}
                  onStepOver={handleStepOver}
                  onStepInto={stepInto}
                  onStepOut={stepOut}
                  onResume={resume}
                  breakpoints={breakpoints}
                  onToggleBreakpoint={toggleBreakpoint}
                  activeLine={activeDebugLine}
                  variables={parsedDebugInfo.variables}
                  callStack={parsedDebugInfo.callStack}
                />
              )}
              renderPreview={() => (
                <WebPreviewPanel
                  files={files}
                  isDarkMode={isDarkMode}
                />
              )}
            />
          </>
        )}

        {/* 3. Global Modals */}
        <IdeGuidedTour
          isOpen={isIdeTourOpen}
          onClose={handleCloseIdeTour}
          isDarkMode={isDarkMode}
        />

        <DiffModal
          isOpen={isDiffModalOpen}
          onClose={() => setIsDiffModalOpen(false)}
          fixResult={fixResult}
          onApplyFix={() => fixResult && applyFixAndReverify(fixResult)}
          onUndo={handleUndoFix}
          canUndo={previousCodeSnapshot !== null}
          isDarkMode={isDarkMode}
        />

        <ShareModal
          isOpen={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          projectName={`${currentLang.name} Sandbox`}
          projectId={projectId}
          activeFileName={activeFile?.name}
          activeFileContent={activeFile?.content}
          isDarkMode={isDarkMode}
        />

        <FeedbackModal
          isOpen={isFeedbackOpen}
          onClose={() => setIsFeedbackOpen(false)}
          isDarkMode={isDarkMode}
          diagnostics={{
            language: currentLang.name,
            activeFile: activeFile?.name || 'none',
            executionStatus: executionResult?.status,
            exitCode: executionResult?.exitCode,
            stderr: executionResult?.stderr,
            diagnosticsList: executionResult?.diagnostics,
            codeSnippet: activeFile?.content ? activeFile.content.slice(0, 2000) : undefined,
            systemInfo: typeof window !== 'undefined' ? {
              userAgent: navigator.userAgent,
              platform: navigator.platform,
              url: window.location.href,
            } : undefined,
          }}
        />

        {/* Semantic Search Engine Crawler Content (Screen-reader & Search Engine Indexable) */}
        <section className="sr-only" aria-label="Cortex Platform Semantic SEO Overview">
          <h1>Free Online Compiler, Cloud IDE & AI Code Debugger — Cortex</h1>
          <p>
            Cortex is an advanced online code compiler, free online programming environment, and cloud IDE supporting 16+ programming languages. Execute code online, run Python online, compile C++ online, test Java online, and transpile TypeScript in your browser with zero installation.
          </p>

          <h2>Supported Online Compilers & Runtimes</h2>
          <ul>
            <li><a href="/python-online-compiler">Python Online Compiler & Cloud IDE (Python 3.12)</a> - run Python online, online Python debugger, free Python compiler.</li>
            <li><a href="/cpp-online-compiler">C++ Online Compiler (C++20/C++23 GCC)</a> - online C++ compiler, compile C++ online, free C++ IDE.</li>
            <li><a href="/c-online-compiler">C Online Compiler (GCC)</a> - run C online, online C compiler with stdin and memory inspection.</li>
            <li><a href="/java-online-compiler">Java Online Compiler (OpenJDK 21 LTS)</a> - online Java compiler, Java online IDE, run Java code online.</li>
            <li><a href="/javascript-online-compiler">JavaScript Online Compiler & Node.js IDE</a> - execute JavaScript online with live Web Preview and npm runner.</li>
            <li><a href="/typescript-online-compiler">TypeScript Online Compiler & Playground</a> - run TypeScript online with strict type checking.</li>
            <li><a href="/rust-online-compiler">Rust Online Compiler & Cargo Playground</a> - compile Rust online with borrow checker auto-fix.</li>
            <li><a href="/go-online-compiler">Go Online Compiler (Golang)</a> - online Go compiler with concurrency and goroutines.</li>
            <li><a href="/csharp-online-compiler">C# Online Compiler (.NET 8)</a> - run C# online with LINQ and async/await.</li>
            <li><a href="/php-online-compiler">PHP Online Compiler (PHP 8.3)</a> - online PHP script runner.</li>
            <li><a href="/ruby-online-compiler">Ruby Online Compiler (Ruby 3.3)</a> - run Ruby online with interactive terminal.</li>
            <li><a href="/kotlin-online-compiler">Kotlin Online Compiler & Playground</a> - compile Kotlin online for JVM.</li>
            <li><a href="/swift-online-compiler">Swift Online Compiler</a> - write Swift online without a Mac.</li>
            <li><a href="/dart-online-compiler">Dart Online Compiler</a> - compile Dart 3 with null safety.</li>
            <li><a href="/r-online-compiler">R Online Compiler & Statistics IDE</a> - run R online for statistical computing.</li>
            <li><a href="/sql-online-editor">SQL Online Editor & Database Compiler</a> - execute ANSI SQL queries online with table outputs.</li>
          </ul>

          <h2>AI Coding Assistant & Error Fixer</h2>
          <p>
            Fix coding errors with AI, explain compiler errors, automatic code fixing, AI code debugger, and algorithm performance analyzer powered by Google Gemini 2.5 Flash.
          </p>

          <h2>Cloud Development & Competitive Programming Practice</h2>
          <p>
            Practice competitive programming challenges, online coding tests, algorithm practice, and benchmark execution latency and memory consumption.
          </p>
          <nav aria-label="Core Navigation">
            <a href="/ide">Universal Online IDE & Cloud Compiler</a>
            <a href="/compare">Algorithm Benchmark & Dual Code Comparison</a>
          </nav>
        </section>
      </div>
    </AppShell>
  );
}

export default function CloudIDEPage() {
  return (
    <IdeErrorBoundary>
      <CloudIDEPageInner />
    </IdeErrorBoundary>
  );
}
