import React, { useState, useEffect, useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import { useClassroom } from '@/context/ClassroomContext';
import { useFollowTeacher } from '@/context/FollowTeacherContext';
import {
  CodeFile,
  CodeLanguage,
  ExecutionResult,
  BroadcastState,
  TeacherWorkspaceMode,
  StudentWorkspaceTab,
  CodeStudioSyncMessage,
} from '@/types/codestudio';
import {
  createLeadingTrailingThrottle,
  applyTeacherCodeUpdateFiles,
  type LeadingTrailingController,
} from '@/lib/classroom/sync-throttle';
import {
  LANGUAGE_CONFIGS,
  executeCode,
  cancelActiveExecution,
} from './codeExecutionEngine';
import { copyTextSafely } from '@/lib/classroom/clipboard';
import { useFocusTrap } from '@/lib/classroom/useFocusTrap';
import { CodeVisualizationWorkspace } from '@/components/visualization/CodeVisualizationWorkspace';
import { TraceSession } from '@/lib/visualization/types';
import {
  Play,
  Activity,
  Square,
  Columns,
  Maximize2,
  Minimize2,
  FileCode,
  Terminal,
  Clock,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Plus,
  HelpCircle,
  Trash2,
  X,
  Edit2,
  Radio,
  Pause,
  GripHorizontal,
  ChevronDown,
  ChevronUp,
  Users,
  Eye,
  ArrowLeft,
  Copy,
  Check,
  Share2,
  Sparkles,
  Wifi,
  WifiOff,
  Download,
} from 'lucide-react';

const initialTeachingFiles: CodeFile[] = [
  {
    id: 'f1',
    name: 'main.ts',
    language: 'typescript',
    content: LANGUAGE_CONFIGS.typescript.starterCode,
  },
  {
    id: 'f2',
    name: 'solution.py',
    language: 'python',
    content: LANGUAGE_CONFIGS.python.starterCode,
  },
  {
    id: 'f3',
    name: 'avl_tree.cpp',
    language: 'cpp',
    content: LANGUAGE_CONFIGS.cpp.starterCode,
  },
  {
    id: 'f4',
    name: 'main.rs',
    language: 'rust',
    content: LANGUAGE_CONFIGS.rust.starterCode,
  },
];

const initialStudentFiles: CodeFile[] = [
  {
    id: 'sf1',
    name: 'my_solution.ts',
    language: 'typescript',
    content: `// My Workspace - Personal Scratchpad\n// Write and test your algorithm implementation here.\n\nfunction solveProblem(): void {\n  console.log("Testing student algorithm implementation...");\n}\n\nsolveProblem();\n`,
  },
  {
    id: 'sf2',
    name: 'scratch.py',
    language: 'python',
    content: `# Student Python Workspace\ndef test_solution():\n    print("Running Python algorithmic tests")\n\ntest_solution()\n`,
  },
];

export const CodeStudioModule: React.FC = () => {
  const {
    userRole,
    session,
    classroomId,
    activeModule,
    currentUserId,
    currentUserName,
    participants,
    signalingClient,
    showToast,
  } = useClassroom();
  const { broadcastTeacherActivity } = useFollowTeacher();
  const scopeId = (session?.id || classroomId || 'live').toUpperCase().trim();
  const scopeIdRef = useRef(scopeId);
  scopeIdRef.current = scopeId;
  const copyModalRef = useRef<HTMLDivElement | null>(null);

  const isTeacher = userRole === 'teacher';
  const isStudent = userRole === 'student';

  // --- Teacher Workspace Navigation & Observation State ---
  const [teacherMode, setTeacherMode] = useState<TeacherWorkspaceMode>('broadcast');
  const [isSplitView, setIsSplitView] = useState<boolean>(false);
  const [observedStudentId, setObservedStudentId] = useState<string | null>(null);
  const [observedStudentFiles, setObservedStudentFiles] = useState<CodeFile[]>([]);
  const [observedActiveFileId, setObservedActiveFileId] = useState<string>('');
  const [observedSyncStatus, setObservedSyncStatus] = useState<'synced' | 'syncing' | 'offline'>('synced');

  // --- Authoritative Broadcast State ---
  const [broadcastState, setBroadcastState] = useState<BroadcastState>('stopped');
  const [shareOutputWithStudents, setShareOutputWithStudents] = useState<boolean>(false);

  // --- Student Workspace Tabs ---
  const [studentTab, setStudentTab] = useState<StudentWorkspaceTab>('my_workspace');
  const [broadcastTeachingFiles, setBroadcastTeachingFiles] = useState<CodeFile[]>([]);
  const [broadcastActiveFileId, setBroadcastActiveFileId] = useState<string>('');
  const [copyModalOpen, setCopyModalOpen] = useState<boolean>(false);
  const [isCompareWithMine, setIsCompareWithMine] = useState<boolean>(false);

  // --- Teacher Files (Teaching Workspace — Broadcast) ---
  const [teachingFiles, setTeachingFiles] = useState<CodeFile[]>(initialTeachingFiles);
  const [teachingActiveFileId, setTeachingActiveFileId] = useState<string>('f1');

  // --- Student Files (My Workspace) ---
  const [studentFiles, setStudentFiles] = useState<CodeFile[]>(initialStudentFiles);
  const [studentActiveFileId, setStudentActiveFileId] = useState<string>('sf1');

  // --- File Management (Create / Rename / Delete) ---
  const [isCreatingFile, setIsCreatingFile] = useState<boolean>(false);
  const [newFileNameInput, setNewFileNameInput] = useState<string>('');
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState<string>('');
  const [fileErrorMessage, setFileErrorMessage] = useState<string | null>(null);

  // --- Terminal & Execution State ---
  const [executionResult, setExecutionResult] = useState<ExecutionResult>({
    status: 'idle',
    stdout: 'Select a file and click "Run Code" to execute.\n',
    stderr: '',
  });
  const [activeTerminalTab, setActiveTerminalTab] = useState<'output' | 'compiler' | 'stdin' | 'visualize'>('output');
  const [traceSession, setTraceSession] = useState<TraceSession | null>(null);
  const [isTracing, setIsTracing] = useState<boolean>(false);
  const [stdinBuffer, setStdinBuffer] = useState<string>('');
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState<boolean>(false);

  // --- Fullscreen & Focus Mode ---
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);

  // --- Resizable Terminal State ---
  const [terminalHeight, setTerminalHeight] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const saved = sessionStorage.getItem('cortex_terminal_height');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 90 && parsed <= 600) return parsed;
      }
    }
    return 200;
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const monacoTeachingRef = useRef<any>(null);
  const monacoStudentRef = useRef<any>(null);
  const isDraggingDividerRef = useRef<boolean>(false);
  const startDragYRef = useRef<number>(0);
  const startHeightRef = useRef<number>(200);

  // Cross-tab sync fallback
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const teachingReportedValueRef = useRef<string>('');
  const studentReportedValueRef = useRef<string>('');
  const prevTeachingFileIdRef = useRef<string>('');
  const prevStudentFileIdRef = useRef<string>('');
  const [helpQueueIds, setHelpQueueIds] = useState<string[]>([]);
  const [helpRequested, setHelpRequested] = useState<boolean>(false);
  const debounceBroadcastTimerRef = useRef<any>(null);
  const debounceStudentUpdateTimerRef = useRef<any>(null);

  const broadcastStateRef = useRef(broadcastState);
  broadcastStateRef.current = broadcastState;
  const observedStudentIdRef = useRef(observedStudentId);
  observedStudentIdRef.current = observedStudentId;
  const teachingFilesRef = useRef(teachingFiles);
  teachingFilesRef.current = teachingFiles;
  const teachingActiveFileIdRef = useRef(teachingActiveFileId);
  teachingActiveFileIdRef.current = teachingActiveFileId;
  const studentFilesRef = useRef(studentFiles);
  studentFilesRef.current = studentFiles;
  const studentActiveFileIdRef = useRef(studentActiveFileId);
  studentActiveFileIdRef.current = studentActiveFileId;
  const signalingClientRef = useRef(signalingClient);
  signalingClientRef.current = signalingClient;
  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;
  const isBeingObservedRef = useRef<boolean>(false);
  const lastTeacherActivityEmitRef = useRef<number>(0);
  const lastTeacherActivityFileRef = useRef<string>('');
  const teacherSyncThrottleRef = useRef<LeadingTrailingController<{
    files: CodeFile[];
    activeFileId: string;
    changedFile?: CodeFile;
    includeAllFiles?: boolean;
  }> | null>(null);
  const studentSyncThrottleRef = useRef<LeadingTrailingController<{
    files: CodeFile[];
    activeFileId: string;
    changedFile?: CodeFile;
    includeAllFiles?: boolean;
  }> | null>(null);

  // Active files resolution
  const activeTeachingFile = teachingFiles.find((f) => f.id === teachingActiveFileId) || teachingFiles[0];
  const activeStudentFile = studentFiles.find((f) => f.id === studentActiveFileId) || studentFiles[0];
  const activeObservedFile = observedStudentFiles.find((f) => f.id === observedActiveFileId) || observedStudentFiles[0];
  const activeBroadcastDemoFile = broadcastTeachingFiles.find((f) => f.id === broadcastActiveFileId) || broadcastTeachingFiles[0];

  const currentEditorFile = isTeacher
    ? (teacherMode === 'observe' && !isSplitView ? activeObservedFile : activeTeachingFile)
    : (studentTab === 'instructor_demo' ? activeBroadcastDemoFile : activeStudentFile);

  const activeLangConfig = LANGUAGE_CONFIGS[currentEditorFile?.language || 'typescript'];

  // Helper to detect language from file extension
  const detectLanguageFromFileName = (name: string): CodeLanguage => {
    const dotIdx = name.lastIndexOf('.');
    const ext = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase() : '';
    switch (ext) {
      case '.ts':
      case '.tsx':
        return 'typescript';
      case '.js':
      case '.jsx':
        return 'javascript';
      case '.py':
        return 'python';
      case '.cpp':
      case '.cc':
      case '.h':
      case '.hpp':
        return 'cpp';
      case '.rs':
        return 'rust';
      default:
        return 'typescript';
    }
  };

  // --- Throttled Real-Time Sync Helpers (50ms leading+trailing; delta single-file payloads on keystrokes) ---
  const dispatchTeacherBroadcastNow = useCallback(
    (files: CodeFile[], activeFileId: string, changedFile?: CodeFile, includeAllFiles: boolean = true) => {
      if (broadcastStateRef.current !== 'broadcasting') return;
      const targetFile = changedFile || files.find((f) => f.id === activeFileId) || files[0];
      if (!targetFile) return;

      const payloadData = {
        fileId: targetFile.id,
        fileName: targetFile.name,
        language: targetFile.language,
        content: targetFile.content,
        activeFileId,
        ...(includeAllFiles ? { files } : {}),
      };

      if (signalingClientRef.current) {
        signalingClientRef.current.emitClassroomEvent('TEACHER_CODE_BROADCAST', payloadData);
      }
      if (syncChannelRef.current) {
        syncChannelRef.current.postMessage({
          type: 'TEACHER_CODE_UPDATE',
          sessionId: scopeIdRef.current,
          fileId: targetFile.id,
          fileName: targetFile.name,
          language: targetFile.language,
          content: targetFile.content,
          ...(includeAllFiles ? { files } : {}),
          activeFileId,
          timestamp: Date.now(),
        } as any);
      }
    },
    []
  );

  const dispatchStudentWorkspaceNow = useCallback(
    (files: CodeFile[], activeFileId: string, changedFile?: CodeFile, includeAllFiles: boolean = true) => {
      const targetFile = changedFile || files.find((f) => f.id === activeFileId) || files[0];
      const payloadData = includeAllFiles || !targetFile
        ? { files, activeFileId }
        : {
            fileId: targetFile.id,
            fileName: targetFile.name,
            language: targetFile.language,
            content: targetFile.content,
            activeFileId,
          };

      if (signalingClientRef.current) {
        signalingClientRef.current.emitClassroomEvent('STUDENT_WORKSPACE_UPDATE', payloadData);
      }
      if (syncChannelRef.current) {
        syncChannelRef.current.postMessage({
          type: 'STUDENT_WORKSPACE_STREAM',
          sessionId: scopeIdRef.current,
          studentId: currentUserIdRef.current,
          files,
          activeFileId,
          timestamp: Date.now(),
        } as CodeStudioSyncMessage);
      }
    },
    []
  );

  if (!teacherSyncThrottleRef.current) {
    teacherSyncThrottleRef.current = createLeadingTrailingThrottle(
      (payload) =>
        dispatchTeacherBroadcastNow(
          payload.files,
          payload.activeFileId,
          payload.changedFile,
          payload.includeAllFiles ?? false
        ),
      50
    );
  }
  if (!studentSyncThrottleRef.current) {
    studentSyncThrottleRef.current = createLeadingTrailingThrottle(
      (payload) =>
        dispatchStudentWorkspaceNow(
          payload.files,
          payload.activeFileId,
          payload.changedFile,
          payload.includeAllFiles ?? false
        ),
      50
    );
  }

  useEffect(() => {
    return () => {
      teacherSyncThrottleRef.current?.cancel();
      studentSyncThrottleRef.current?.cancel();
      if (debounceBroadcastTimerRef.current) clearTimeout(debounceBroadcastTimerRef.current);
      if (debounceStudentUpdateTimerRef.current) clearTimeout(debounceStudentUpdateTimerRef.current);
    };
  }, []);

  // --- Realtime WebSocket & Cross-Tab Event Handling ---
  useEffect(() => {
    // 1. Cross-Tab Channel
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('cortex_codestudio_sync');
      syncChannelRef.current = channel;

      channel.onmessage = (event: MessageEvent<CodeStudioSyncMessage>) => {
        const msg = event.data as any;
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
        if (msg.sessionId && String(msg.sessionId).toUpperCase().trim() !== scopeIdRef.current) return;

        if (msg.type === 'BROADCAST_STATE_CHANGED') {
          setBroadcastState(msg.state);
          if (msg.state === 'broadcasting' || msg.state === 'paused') {
            if (msg.files && Array.isArray(msg.files)) {
              setBroadcastTeachingFiles(msg.files);
              if (msg.activeFileId) setBroadcastActiveFileId(msg.activeFileId);
            }
          } else if (msg.state === 'stopped') {
            setBroadcastTeachingFiles([]);
          }
        } else if (msg.type === 'TEACHER_CODE_UPDATE' && isStudent) {
          if (broadcastStateRef.current === 'broadcasting') {
            setBroadcastTeachingFiles((prev) =>
              applyTeacherCodeUpdateFiles(prev, {
                files: msg.files,
                fileId: msg.fileId,
                fileName: msg.fileName,
                language: msg.language,
                content: msg.content,
              })
            );
            if (msg.activeFileId || msg.fileId) {
              setBroadcastActiveFileId(msg.activeFileId || msg.fileId);
            }
          }
        } else if (msg.type === 'STUDENT_WORKSPACE_STREAM' && isTeacher) {
          if (observedStudentIdRef.current === msg.studentId && msg.files) {
            setObservedStudentFiles(msg.files);
            if (msg.activeFileId) setObservedActiveFileId(msg.activeFileId);
            setObservedSyncStatus('synced');
          }
        }
      };
    } catch (_) {}

    // 2. Production WebSocket Signaling Client Integration
    let unbindWs: (() => void) | null = null;
    let unbindState: (() => void) | null = null;

    const syncOnConnected = () => {
      if (!signalingClient) return;
      if (isTeacher && broadcastStateRef.current === 'broadcasting') {
        signalingClient.emitClassroomEvent(
          'TEACHER_START_BROADCAST',
          {
            files: teachingFilesRef.current,
            activeFileId: teachingActiveFileIdRef.current,
          },
          true
        );
      } else {
        signalingClient.emitClassroomEvent('GET_BROADCAST_STATE', {});
      }

      if (isTeacher && observedStudentIdRef.current) {
        signalingClient.emitClassroomEvent(
          'OBSERVE_STUDENT_SUBSCRIBE',
          { studentId: observedStudentIdRef.current },
          true
        );
      }

      if (isStudent && isBeingObservedRef.current) {
        signalingClient.emitClassroomEvent('STUDENT_WORKSPACE_UPDATE', {
          files: studentFilesRef.current,
          activeFileId: studentActiveFileIdRef.current,
        });
      }
    };

    if (signalingClient) {
      unbindState = signalingClient.onStateChange((state) => {
        if (state === 'connected') {
          syncOnConnected();
        }
      });

      unbindWs = signalingClient.onMessage((envelope) => {
        if (!envelope) return;

        if (envelope.type === 'SESSION_HYDRATION_SNAPSHOT') {
          const codeSnap = (envelope.payload as any)?.code;
          if (codeSnap?.broadcastState) {
            setBroadcastState(codeSnap.broadcastState);
            if (codeSnap.broadcastState === 'broadcasting' || codeSnap.broadcastState === 'paused') {
              if (Array.isArray(codeSnap.files)) {
                setBroadcastTeachingFiles(codeSnap.files);
              }
              if (codeSnap.activeFileId) {
                setBroadcastActiveFileId(codeSnap.activeFileId);
              }
            } else if (codeSnap.broadcastState === 'stopped') {
              setBroadcastTeachingFiles([]);
            }
          }
          return;
        }

        if (envelope.type !== 'CLASSROOM_EVENT') return;
        const payload = envelope.payload;
        if (!payload || !payload.eventName) return;

        const eventName = payload.eventName;
        const data = payload.data;

        if (eventName === 'BROADCAST_STATE_CHANGED') {
          if (data?.state) {
            setBroadcastState(data.state);
            if (data.state === 'broadcasting' || data.state === 'paused') {
              if (Array.isArray(data.files)) {
                setBroadcastTeachingFiles(data.files);
                if (data.activeFileId) setBroadcastActiveFileId(data.activeFileId);
              }
            } else if (data.state === 'stopped') {
              setBroadcastTeachingFiles([]);
            }
          }
        } else if (eventName === 'TEACHER_CODE_UPDATE' && isStudent) {
          if (broadcastStateRef.current === 'stopped') {
            setBroadcastState('broadcasting');
          }
          setBroadcastTeachingFiles((prev) =>
            applyTeacherCodeUpdateFiles(prev, {
              files: Array.isArray(data?.files) ? data.files : undefined,
              fileId: data?.fileId,
              fileName: data?.fileName,
              language: data?.language,
              content: data?.content,
            })
          );
          if (data?.activeFileId || data?.fileId) {
            setBroadcastActiveFileId(data.activeFileId || data.fileId);
          }
        } else if (eventName === 'STUDENT_WORKSPACE_STREAM' && isTeacher) {
          if (data?.studentId === observedStudentIdRef.current) {
            setObservedStudentFiles((prev) =>
              applyTeacherCodeUpdateFiles(prev, {
                files: Array.isArray(data.files) ? data.files : undefined,
                fileId: data?.fileId,
                fileName: data?.fileName,
                language: data?.language,
                content: data?.content,
              })
            );
            if (data.activeFileId || data?.fileId) {
              setObservedActiveFileId(data.activeFileId || data.fileId);
            }
            setObservedSyncStatus('synced');
          }
        } else if (eventName === 'REQUEST_STUDENT_WORKSPACE' && isStudent) {
          if (!data?.studentId || data.studentId === currentUserIdRef.current) {
            isBeingObservedRef.current = true;
            dispatchStudentWorkspaceNow(studentFilesRef.current, studentActiveFileIdRef.current, undefined, true);
          }
        } else if (eventName === 'OBSERVE_STATUS_CHANGED' && isStudent) {
          if (!data?.studentId || data.studentId === currentUserIdRef.current) {
            isBeingObservedRef.current = Boolean(data?.isObserved);
            if (!isBeingObservedRef.current) {
              studentSyncThrottleRef.current?.cancel();
            }
          }
        } else if (eventName === 'OBSERVED_STUDENT_STATUS' && isTeacher) {
          if (data?.studentId === observedStudentIdRef.current && data.isOnline === false) {
            setObservedSyncStatus('offline');
          }
        } else if (eventName === 'TEACHER_OUTPUT_STREAM' && isStudent) {
          if (data?.result) {
            setExecutionResult(data.result);
            setIsConsoleOpen(true);
          }
        } else if (eventName === 'STUDENT_HELP_REQUEST' && isTeacher) {
          const sid = data?.studentId || envelope.payload?.senderId;
          if (sid) {
            if (data?.cleared) {
              setHelpQueueIds((prev) => prev.filter((id) => id !== sid));
            } else {
              setHelpQueueIds((prev) => (prev.includes(sid) ? prev : [...prev, sid]));
              showToast(`${data?.studentName || 'A student'} requested code review help (${data?.fileName || 'workspace'})`);
            }
          }
        }
      });

      if (signalingClient.getState?.() === 'connected') {
        syncOnConnected();
      } else {
        signalingClient.emitClassroomEvent('GET_BROADCAST_STATE', {});
      }
    }

    return () => {
      if (channel) channel.close();
      if (unbindWs) unbindWs();
      if (unbindState) unbindState();
    };
  }, [signalingClient, isTeacher, isStudent, currentUserId, dispatchStudentWorkspaceNow]);

  // Keyboard shortcut: Ctrl+` to toggle Execution Console, Ctrl+Enter to run active code
  const runCodeRef = useRef<() => void>(() => {});
  const closeCopyModal = useCallback(() => setCopyModalOpen(false), []);
  useFocusTrap(copyModalRef, copyModalOpen, closeCopyModal);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeModule !== 'code') return;
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      const inMonaco = Boolean(target?.closest('.monaco-editor')) || Boolean(activeEl?.closest('.monaco-editor'));
      const isPlainInput =
        !inMonaco &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          Boolean(target?.isContentEditable) ||
          activeEl instanceof HTMLInputElement ||
          activeEl instanceof HTMLTextAreaElement ||
          activeEl instanceof HTMLSelectElement ||
          Boolean(activeEl?.isContentEditable));
      if (isPlainInput) return;

      if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote')) {
        e.preventDefault();
        setIsConsoleOpen((prev) => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runCodeRef.current();
      }
      if (e.key === 'Escape' && isFullscreen) {
        handleExitFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, activeModule]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      setTimeout(() => {
        monacoTeachingRef.current?.layout();
        monacoStudentRef.current?.layout();
      }, 100);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Layout resize trigger when view modes toggle
  useEffect(() => {
    const timer = setTimeout(() => {
      monacoTeachingRef.current?.layout();
      monacoStudentRef.current?.layout();
    }, 120);
    return () => clearTimeout(timer);
  }, [teacherMode, isSplitView, studentTab, isFocusMode, isConsoleOpen, terminalHeight]);

  const applyMinimalMonacoEdit = (editor: any, nextContent: string) => {
    const model = editor?.getModel?.();
    if (!model) {
      editor?.setValue?.(nextContent);
      return;
    }
    const oldContent: string = model.getValue();
    if (oldContent === nextContent) return;

    let prefixLen = 0;
    const minLen = Math.min(oldContent.length, nextContent.length);
    while (prefixLen < minLen && oldContent.charCodeAt(prefixLen) === nextContent.charCodeAt(prefixLen)) {
      prefixLen++;
    }

    let oldEnd = oldContent.length;
    let newEnd = nextContent.length;
    while (
      oldEnd > prefixLen &&
      newEnd > prefixLen &&
      oldContent.charCodeAt(oldEnd - 1) === nextContent.charCodeAt(newEnd - 1)
    ) {
      oldEnd--;
      newEnd--;
    }

    const startPos = model.getPositionAt(prefixLen);
    const endPos = model.getPositionAt(oldEnd);
    const prevSelection = editor.getSelection?.();

    editor.executeEdits('external', [
      {
        range: {
          startLineNumber: startPos.lineNumber,
          startColumn: startPos.column,
          endLineNumber: endPos.lineNumber,
          endColumn: endPos.column,
        },
        text: nextContent.slice(prefixLen, newEnd),
        forceMoveMarkers: true,
      },
    ]);
    if (prevSelection) {
      editor.setSelection?.(prevSelection);
    }
  };

  // Synchronize teacher workspace editor on external updates / file switch
  useEffect(() => {
    if (!monacoTeachingRef.current || !isTeacher) return;
    const currentVal = monacoTeachingRef.current.getValue();

    if (prevTeachingFileIdRef.current !== teachingActiveFileId) {
      prevTeachingFileIdRef.current = teachingActiveFileId;
      teachingReportedValueRef.current = activeTeachingFile?.content || '';
      if (activeTeachingFile && currentVal !== activeTeachingFile.content) {
        monacoTeachingRef.current.setValue(activeTeachingFile.content || '');
      }
      return;
    }

    if (
      activeTeachingFile &&
      activeTeachingFile.content !== currentVal &&
      activeTeachingFile.content !== teachingReportedValueRef.current
    ) {
      teachingReportedValueRef.current = activeTeachingFile.content;
      applyMinimalMonacoEdit(monacoTeachingRef.current, activeTeachingFile.content);
    }
  }, [teachingActiveFileId, activeTeachingFile?.content, isTeacher]);

  // Synchronize student workspace editor on external updates / file switch
  useEffect(() => {
    if (!monacoStudentRef.current || !isStudent) return;
    const currentVal = monacoStudentRef.current.getValue();

    if (prevStudentFileIdRef.current !== studentActiveFileId) {
      prevStudentFileIdRef.current = studentActiveFileId;
      studentReportedValueRef.current = activeStudentFile?.content || '';
      if (activeStudentFile && currentVal !== activeStudentFile.content) {
        monacoStudentRef.current.setValue(activeStudentFile.content || '');
      }
      return;
    }

    if (
      activeStudentFile &&
      activeStudentFile.content !== currentVal &&
      activeStudentFile.content !== studentReportedValueRef.current
    ) {
      studentReportedValueRef.current = activeStudentFile.content;
      applyMinimalMonacoEdit(monacoStudentRef.current, activeStudentFile.content);
    }
  }, [studentActiveFileId, activeStudentFile?.content, isStudent]);

  // Export bridge for ClassroomHeader & MeetingBottomBar lecture bundle zip
  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const exportList = isTeacher ? teachingFiles : studentFiles;
    const keys = Array.from(
      new Set(
        [
          session?.id || 'live',
          classroomId || '',
          scopeId,
        ].filter(Boolean)
      )
    );
    try {
      const serialized = JSON.stringify(exportList);
      for (const k of keys) {
        window.localStorage.setItem(`cortex_codestudio_export_${k}`, serialized);
      }
    } catch {}
  }, [teachingFiles, studentFiles, isTeacher, session?.id, classroomId, scopeId]);

  // --- Teacher Code Change Handler ---
  const handleTeachingCodeChange = (value: string | undefined) => {
    if (value === undefined || !isTeacher) return;
    teachingReportedValueRef.current = value;
    const activeId = teachingActiveFileIdRef.current;
    const updated = teachingFilesRef.current.map((f) =>
      f.id === activeId ? { ...f, content: value } : f
    );
    teachingFilesRef.current = updated;
    setTeachingFiles(updated);

    const changedFile = updated.find((f) => f.id === activeId) || activeTeachingFile;
    const now = Date.now();
    if (
      changedFile.name !== lastTeacherActivityFileRef.current ||
      now - lastTeacherActivityEmitRef.current > 2000
    ) {
      lastTeacherActivityFileRef.current = changedFile.name;
      lastTeacherActivityEmitRef.current = now;
      broadcastTeacherActivity({
        module: 'code',
        subLocation: changedFile.name,
      });
    }

    if (broadcastStateRef.current === 'broadcasting') {
      teacherSyncThrottleRef.current?.schedule({
        files: updated,
        activeFileId: activeId,
        changedFile,
        includeAllFiles: false,
      });
    }
  };

  // --- Student Workspace Code Change Handler ---
  const handleStudentCodeChange = (value: string | undefined) => {
    if (value === undefined || !isStudent) return;
    studentReportedValueRef.current = value;
    const activeId = studentActiveFileIdRef.current;
    const updated = studentFilesRef.current.map((f) =>
      f.id === activeId ? { ...f, content: value } : f
    );
    studentFilesRef.current = updated;
    setStudentFiles(updated);

    if (isBeingObservedRef.current) {
      const changedFile = updated.find((f) => f.id === activeId);
      studentSyncThrottleRef.current?.schedule({
        files: updated,
        activeFileId: activeId,
        changedFile,
        includeAllFiles: false,
      });
    }
  };

  const handleSelectTeachingFile = (fileId: string) => {
    setTeachingActiveFileId(fileId);
    teachingActiveFileIdRef.current = fileId;
    if (broadcastStateRef.current === 'broadcasting') {
      teacherSyncThrottleRef.current?.cancel();
      dispatchTeacherBroadcastNow(teachingFilesRef.current, fileId, undefined, true);
    }
  };

  const handleSelectStudentFile = (fileId: string) => {
    setStudentActiveFileId(fileId);
    studentActiveFileIdRef.current = fileId;
    if (isBeingObservedRef.current) {
      studentSyncThrottleRef.current?.cancel();
      dispatchStudentWorkspaceNow(studentFilesRef.current, fileId, undefined, true);
    }
  };

  // --- Teacher Broadcasting Lifecycle Operations ---
  const handleStartBroadcast = () => {
    if (!isTeacher) return;
    setBroadcastState('broadcasting');
    if (signalingClient) {
      signalingClient.emitClassroomEvent('TEACHER_START_BROADCAST', {
        files: teachingFiles,
        activeFileId: teachingActiveFileId,
      }, true);
    }
    if (syncChannelRef.current) {
      syncChannelRef.current.postMessage({
        type: 'BROADCAST_STATE_CHANGED',
        state: 'broadcasting',
        files: teachingFiles,
        activeFileId: teachingActiveFileId,
        timestamp: Date.now(),
      } as CodeStudioSyncMessage);
    }
    showToast('Teaching Workspace is now broadcasting live to all students.');
  };

  const handlePauseBroadcast = () => {
    if (!isTeacher) return;
    setBroadcastState('paused');
    if (signalingClient) {
      signalingClient.emitClassroomEvent('TEACHER_PAUSE_BROADCAST', {}, true);
    }
    if (syncChannelRef.current) {
      syncChannelRef.current.postMessage({
        type: 'BROADCAST_STATE_CHANGED',
        state: 'paused',
        timestamp: Date.now(),
      } as CodeStudioSyncMessage);
    }
    showToast('Broadcast paused. Live updates are frozen on student screens.');
  };

  const handleResumeBroadcast = () => {
    if (!isTeacher) return;
    setBroadcastState('broadcasting');
    if (signalingClient) {
      signalingClient.emitClassroomEvent('TEACHER_RESUME_BROADCAST', {
        files: teachingFiles,
        activeFileId: teachingActiveFileId,
      }, true);
    }
    if (syncChannelRef.current) {
      syncChannelRef.current.postMessage({
        type: 'BROADCAST_STATE_CHANGED',
        state: 'broadcasting',
        files: teachingFiles,
        activeFileId: teachingActiveFileId,
        timestamp: Date.now(),
      } as CodeStudioSyncMessage);
    }
    showToast('Broadcast resumed. Students are receiving live code updates.');
  };

  const handleStopBroadcast = () => {
    if (!isTeacher) return;
    setBroadcastState('stopped');
    if (signalingClient) {
      signalingClient.emitClassroomEvent('TEACHER_STOP_BROADCAST', {}, true);
    }
    if (syncChannelRef.current) {
      syncChannelRef.current.postMessage({
        type: 'BROADCAST_STATE_CHANGED',
        state: 'stopped',
        files: [],
        timestamp: Date.now(),
      } as CodeStudioSyncMessage);
    }
    showToast('Broadcast stopped. Student access to unpublished code has been revoked.');
  };

  // --- Student Observation Operations (Teacher Only) ---
  const handleSelectStudentForObservation = (studentId: string) => {
    if (!isTeacher) return;
    setHelpQueueIds((prev) => prev.filter((id) => id !== studentId));
    if (observedStudentId === studentId) return;

    // Unsubscribe previous student if any
    if (observedStudentId && signalingClient) {
      signalingClient.emitClassroomEvent('OBSERVE_STUDENT_UNSUBSCRIBE', { studentId: observedStudentId }, true);
    }

    setObservedStudentFiles([]);
    setObservedActiveFileId('');
    setObservedStudentId(studentId);
    setObservedSyncStatus('syncing');

    // Subscribe to new student
    if (signalingClient) {
      signalingClient.emitClassroomEvent('OBSERVE_STUDENT_SUBSCRIBE', { studentId }, true);
    }

    const targetStudent = participants.find((p) => p.id === studentId);
    showToast(`Observing student: ${targetStudent?.name || studentId} (Read-Only Mode)`);
  };

  const handleReturnToTeachingWorkspace = () => {
    if (observedStudentId && signalingClient) {
      signalingClient.emitClassroomEvent('OBSERVE_STUDENT_UNSUBSCRIBE', { studentId: observedStudentId }, true);
    }
    setObservedStudentId(null);
    setObservedStudentFiles([]);
    setObservedActiveFileId('');
    setTeacherMode('broadcast');
    setIsSplitView(false);
  };

  // --- Student "Copy to My Workspace" Operation ---
  const handleConfirmCopyToOwnWorkspace = () => {
    if (!activeBroadcastDemoFile) return;

    let candidateName = `demo_${activeBroadcastDemoFile.name}`;
    let counter = 1;
    while (studentFiles.some((f) => f.name.toLowerCase() === candidateName.toLowerCase())) {
      candidateName = `demo_${counter}_${activeBroadcastDemoFile.name}`;
      counter++;
    }

    const copiedFile: CodeFile = {
      id: `cf_${Date.now()}`,
      name: candidateName,
      language: activeBroadcastDemoFile.language,
      content: activeBroadcastDemoFile.content,
      isReadOnly: false,
    };

    const nextStudentFiles = [...studentFilesRef.current, copiedFile];
    studentFilesRef.current = nextStudentFiles;
    studentActiveFileIdRef.current = copiedFile.id;
    setStudentFiles(nextStudentFiles);
    setStudentActiveFileId(copiedFile.id);
    dispatchStudentWorkspaceNow(nextStudentFiles, copiedFile.id, copiedFile, true);
    setStudentTab('my_workspace');
    setCopyModalOpen(false);
    showToast(`Copied demonstration code into My Workspace as "${candidateName}".`);
  };

  // --- Language Switching ---
  const handleSelectLanguage = (lang: CodeLanguage) => {
    if (isTeacher && teacherMode === 'observe' && !isSplitView) {
      showToast('Observation view is read-only. Switch to Teaching Workspace to change languages.');
      return;
    }
    const targetFiles = isTeacher ? teachingFiles : studentFiles;
    const activeFile = isTeacher ? activeTeachingFile : activeStudentFile;

    if (activeFile.language === lang) return;

    const existingFile = targetFiles.find((f) => f.language === lang);
    if (existingFile) {
      if (isTeacher) {
        setTeachingActiveFileId(existingFile.id);
        teachingActiveFileIdRef.current = existingFile.id;
        dispatchTeacherBroadcastNow(teachingFilesRef.current, existingFile.id, existingFile);
      } else {
        setStudentActiveFileId(existingFile.id);
        studentActiveFileIdRef.current = existingFile.id;
        dispatchStudentWorkspaceNow(studentFilesRef.current, existingFile.id);
      }
      showToast(`Switched to ${existingFile.name} (${LANGUAGE_CONFIGS[lang].label})`);
    } else {
      const config = LANGUAGE_CONFIGS[lang];
      let candidateName = config.defaultFileName;
      let counter = 1;
      while (targetFiles.some((f) => f.name === candidateName)) {
        candidateName = `${config.defaultFileName.replace(config.extension, '')}_${counter}${config.extension}`;
        counter++;
      }

      const newFile: CodeFile = {
        id: `f_${Date.now()}`,
        name: candidateName,
        language: lang,
        content: config.starterCode,
      };

      if (isTeacher) {
        const nextFiles = [...teachingFilesRef.current, newFile];
        teachingFilesRef.current = nextFiles;
        teachingActiveFileIdRef.current = newFile.id;
        setTeachingFiles(nextFiles);
        setTeachingActiveFileId(newFile.id);
        dispatchTeacherBroadcastNow(nextFiles, newFile.id, newFile);
      } else {
        const nextFiles = [...studentFilesRef.current, newFile];
        studentFilesRef.current = nextFiles;
        studentActiveFileIdRef.current = newFile.id;
        setStudentFiles(nextFiles);
        setStudentActiveFileId(newFile.id);
        dispatchStudentWorkspaceNow(nextFiles, newFile.id);
      }
      showToast(`Created ${candidateName} for ${config.label}`);
    }
  };

  // --- File Creation Operations ---
  const handleStartCreateFile = () => {
    setIsCreatingFile(true);
    setNewFileNameInput(`solution${activeLangConfig.extension}`);
    setFileErrorMessage(null);
  };

  const handleConfirmCreateFile = () => {
    const trimmed = newFileNameInput.trim();
    if (!trimmed) {
      setFileErrorMessage('File name cannot be empty.');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9]+)?$/.test(trimmed)) {
      setFileErrorMessage('Invalid characters in file name.');
      return;
    }

    let finalName = trimmed;
    if (!finalName.includes('.')) {
      finalName += activeLangConfig.extension;
    }

    const currentFileList = isTeacher ? teachingFiles : studentFiles;
    if (currentFileList.some((f) => f.name.toLowerCase() === finalName.toLowerCase())) {
      setFileErrorMessage(`A file named "${finalName}" already exists.`);
      return;
    }

    const detectedLang = detectLanguageFromFileName(finalName);
    const starter = LANGUAGE_CONFIGS[detectedLang]?.starterCode || '// New File\n';

    const newFile: CodeFile = {
      id: `f_${Date.now()}`,
      name: finalName,
      language: detectedLang,
      content: starter,
    };

    if (isTeacher) {
      const nextFiles = [...teachingFilesRef.current, newFile];
      teachingFilesRef.current = nextFiles;
      teachingActiveFileIdRef.current = newFile.id;
      setTeachingFiles(nextFiles);
      setTeachingActiveFileId(newFile.id);
      dispatchTeacherBroadcastNow(nextFiles, newFile.id, newFile);
    } else {
      const nextFiles = [...studentFilesRef.current, newFile];
      studentFilesRef.current = nextFiles;
      studentActiveFileIdRef.current = newFile.id;
      setStudentFiles(nextFiles);
      setStudentActiveFileId(newFile.id);
      dispatchStudentWorkspaceNow(nextFiles, newFile.id);
    }

    setIsCreatingFile(false);
    setNewFileNameInput('');
    setFileErrorMessage(null);
    showToast(`Created file: ${finalName}`);
  };

  // --- File Rename Operations ---
  const handleStartRenameFile = (file: CodeFile, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingFileId(file.id);
    setRenameInput(file.name);
    setFileErrorMessage(null);
  };

  const handleConfirmRenameFile = () => {
    if (!renamingFileId) return;
    const trimmed = renameInput.trim();
    if (!trimmed) {
      setFileErrorMessage('File name cannot be empty.');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9]+)?$/.test(trimmed)) {
      setFileErrorMessage('Invalid characters in file name.');
      return;
    }
    const currentFileList = isTeacher ? teachingFiles : studentFiles;
    const oldFile = currentFileList.find((f) => f.id === renamingFileId);
    let finalName = trimmed;
    if (!finalName.includes('.')) {
      const oldExtIdx = oldFile?.name.lastIndexOf('.') ?? -1;
      const fallbackExt =
        oldFile && oldExtIdx >= 0 ? oldFile.name.slice(oldExtIdx) : activeLangConfig.extension;
      finalName += fallbackExt;
    }

    if (currentFileList.some((f) => f.id !== renamingFileId && f.name.toLowerCase() === finalName.toLowerCase())) {
      setFileErrorMessage(`A file named "${finalName}" already exists.`);
      return;
    }

    const detectedLang = detectLanguageFromFileName(finalName);
    if (isTeacher) {
      const nextFiles = teachingFilesRef.current.map((f) =>
        f.id === renamingFileId ? { ...f, name: finalName, language: detectedLang } : f
      );
      teachingFilesRef.current = nextFiles;
      setTeachingFiles(nextFiles);
      dispatchTeacherBroadcastNow(nextFiles, teachingActiveFileIdRef.current);
    } else {
      const nextFiles = studentFilesRef.current.map((f) =>
        f.id === renamingFileId ? { ...f, name: finalName, language: detectedLang } : f
      );
      studentFilesRef.current = nextFiles;
      setStudentFiles(nextFiles);
      dispatchStudentWorkspaceNow(nextFiles, studentActiveFileIdRef.current);
    }

    setRenamingFileId(null);
    setRenameInput('');
    setFileErrorMessage(null);
    showToast(`Renamed file to: ${finalName}`);
  };

  // --- File Delete Operations ---
  const handleDeleteFile = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const currentFileList = isTeacher ? teachingFiles : studentFiles;
    if (currentFileList.length <= 1) {
      showToast('Cannot delete the only remaining file in the workspace.');
      return;
    }

    const nextFiles = currentFileList.filter((f) => f.id !== fileId);
    if (isTeacher) {
      const nextActiveId = teachingActiveFileIdRef.current === fileId ? nextFiles[0].id : teachingActiveFileIdRef.current;
      teachingFilesRef.current = nextFiles;
      teachingActiveFileIdRef.current = nextActiveId;
      setTeachingFiles(nextFiles);
      if (teachingActiveFileId === fileId) setTeachingActiveFileId(nextActiveId);
      dispatchTeacherBroadcastNow(nextFiles, nextActiveId);
    } else {
      const nextActiveId = studentActiveFileIdRef.current === fileId ? nextFiles[0].id : studentActiveFileIdRef.current;
      studentFilesRef.current = nextFiles;
      studentActiveFileIdRef.current = nextActiveId;
      setStudentFiles(nextFiles);
      if (studentActiveFileId === fileId) setStudentActiveFileId(nextActiveId);
      dispatchStudentWorkspaceNow(nextFiles, nextActiveId);
    }
    showToast('File deleted.');
  };

  // --- Real Live Trace Visualization Handler ---
  const handleRunVisualization = async () => {
    if (isTracing) return;
    setIsTracing(true);
    setIsConsoleOpen(true);
    setActiveTerminalTab('visualize');

    const isObservingOnly = isTeacher && teacherMode === 'observe' && !isSplitView;
    const targetFile = isObservingOnly
      ? (activeObservedFile || activeTeachingFile)
      : (isTeacher ? activeTeachingFile : activeStudentFile);
    const targetFiles = isObservingOnly
      ? (observedStudentFiles.length > 0 ? observedStudentFiles : teachingFiles)
      : (isTeacher ? teachingFiles : studentFiles);

    try {
      const res = await fetch('/api/v1/visualize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: targetFile.language || 'python',
          files: targetFiles.map((f) => ({
            id: f.id,
            name: f.name,
            path: `/${f.name}`,
            content: f.content,
          })),
          entrypoint: targetFile.name,
          stdin: stdinBuffer,
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.session) {
        setTraceSession(data.session);
      } else {
        showToast(data?.error || 'Trace visualization is unavailable for this code.');
      }
    } catch (err) {
      console.error('Visualization error:', err);
      showToast('Failed to generate trace visualization.');
    } finally {
      setIsTracing(false);
    }
  };

  // --- Real Code Execution Handler ---
  const handleRunCode = async () => {
    if (isExecuting) return;
    setIsConsoleOpen(true);
    setIsExecuting(true);

    const isObservingOnly = isTeacher && teacherMode === 'observe' && !isSplitView;
    const targetFile = isObservingOnly
      ? (activeObservedFile || activeTeachingFile)
      : (isTeacher ? activeTeachingFile : activeStudentFile);
    if (!targetFile) {
      setIsExecuting(false);
      showToast('No code file available to execute yet.');
      return;
    }

    setExecutionResult({
      status: 'running',
      stdout: `Compiling and executing ${targetFile.name} in authorized backend...\n`,
      stderr: '',
    });

    try {
      const result = await executeCode(targetFile, stdinBuffer, 8000);
      setExecutionResult(result);

      if (result.status === 'error' && result.stderr) {
        setActiveTerminalTab('compiler');
      } else {
        setActiveTerminalTab('output');
      }

      // If teacher has enabled output sharing, broadcast to students
      if (isTeacher && shareOutputWithStudents && signalingClient) {
        signalingClient.emitClassroomEvent('TEACHER_OUTPUT_STREAM', {
          result,
        }, { requiresTeacher: true });
      }

      if (result.exitCode === 0) {
        showToast(`Execution finished: Exit Code 0 (${result.executionTimeMs}ms)`);
      } else if (result.exitCode === 126) {
        showToast(`Notice: ${activeLangConfig.label} is in Editor-Only mode.`);
      } else {
        showToast(`Execution ended with status (Exit ${result.exitCode ?? 1})`);
      }
    } catch (err: any) {
      setExecutionResult({
        status: 'error',
        stdout: '',
        stderr: `Execution System Error: ${err.message || String(err)}\n`,
        executionTimeMs: 0,
        exitCode: 1,
      });
      setActiveTerminalTab('compiler');
    } finally {
      setIsExecuting(false);
    }
  };
  runCodeRef.current = handleRunCode;

  const handleStopExecution = () => {
    cancelActiveExecution();
    setIsExecuting(false);
    setExecutionResult((prev) => ({
      ...prev,
      status: 'error',
      stderr: `${prev.stderr}\n[Process manually terminated by user]\n`,
      exitCode: 130,
    }));
    showToast('Execution stopped.');
  };

  const handleClearTerminal = () => {
    setExecutionResult({
      status: 'idle',
      stdout: '',
      stderr: '',
    });
    showToast('Terminal cleared.');
  };

  // --- Fullscreen Toggle Operation ---
  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (containerRef.current?.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        } else if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      showToast('Fullscreen is blocked by the browser.');
    }
  };

  const handleExitFullscreen = async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {}
    setIsFullscreen(false);
  };

  // Resizable Divider Handlers
  const handleDividerPointerDown = (e: React.PointerEvent) => {
    isDraggingDividerRef.current = true;
    startDragYRef.current = e.clientY;
    startHeightRef.current = terminalHeight;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleDividerPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingDividerRef.current) return;
    const deltaY = startDragYRef.current - e.clientY;
    const containerHeight = containerRef.current?.clientHeight || 600;
    const maxHeight = Math.round(containerHeight * 0.7);
    const newHeight = Math.max(90, Math.min(maxHeight, startHeightRef.current + deltaY));
    setTerminalHeight(newHeight);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        sessionStorage.setItem('cortex_terminal_height', String(newHeight));
      } catch (_) {}
    }
  };

  const handleDividerPointerUp = (e: React.PointerEvent) => {
    if (isDraggingDividerRef.current) {
      isDraggingDividerRef.current = false;
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch (_) {}
    }
  };

  // Filter students for Observe Student roster
  const safeParticipants = Array.isArray(participants) ? participants : [];
  const studentParticipants = safeParticipants.filter((p) => p.role === 'student');
  const observedStudentObj = studentParticipants.find((p) => p.id === observedStudentId);

  return (
    <div
      ref={containerRef}
      className={`flex-1 flex flex-col h-full bg-[#0B0C0E] overflow-hidden select-none relative ${
        isFullscreen ? 'fixed inset-0 z-50 bg-[#0B0C0E] h-screen w-screen' : ''
      }`}
    >
      {/* Floating Exit Fullscreen Control when in Fullscreen */}
      {isFullscreen && (
        <button
          onClick={handleExitFullscreen}
          className="absolute top-2 right-4 z-50 flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#15161C]/90 hover:bg-[#1D1F27] border border-[#282A36] text-white text-xs font-medium shadow-2xl backdrop-blur transition"
          title="Exit Full Screen (Escape)"
        >
          <Minimize2 className="w-3.5 h-3.5 text-[#FF9100]" />
          <span>Exit Full Screen</span>
        </button>
      )}

      {/* Unified Compact Code Studio Action Bar */}
      <div className="h-11 border-b border-white/[0.08] bg-[#0B0C0E] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center space-x-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0">
          {isTeacher && (
            <div className="flex items-center space-x-1 bg-white/[0.04] border border-white/[0.08] rounded-full p-0.5 shrink-0">
              <button
                onClick={() => {
                  handleReturnToTeachingWorkspace();
                }}
                className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  teacherMode === 'broadcast' && !isSplitView
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${broadcastState === 'broadcasting' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
                <span>Teaching</span>
              </button>

              <button
                onClick={() => {
                  setTeacherMode('observe');
                  if (helpQueueIds.length > 0) {
                    handleSelectStudentForObservation(helpQueueIds[0]);
                  } else if (!observedStudentId && (studentParticipants?.length ?? 0) > 0) {
                    handleSelectStudentForObservation(studentParticipants[0].id);
                  }
                }}
                className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  teacherMode === 'observe' && !isSplitView
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-zinc-400" />
                <span>Observe</span>
                {helpQueueIds.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-black text-[10px] font-bold">
                    {helpQueueIds.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  const nextSplit = !isSplitView;
                  setIsSplitView(nextSplit);
                  if (nextSplit && !observedStudentId && (studentParticipants?.length ?? 0) > 0) {
                    handleSelectStudentForObservation(studentParticipants[0].id);
                  } else if (!nextSplit && teacherMode !== 'observe' && observedStudentId) {
                    signalingClient?.emitClassroomEvent('OBSERVE_STUDENT_UNSUBSCRIBE', { studentId: observedStudentId }, true);
                    setObservedStudentId(null);
                    setObservedStudentFiles([]);
                    setObservedActiveFileId('');
                  }
                }}
                className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  isSplitView
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Compare Teaching Workspace and Student"
              >
                <Columns className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden md:inline">Split</span>
              </button>
            </div>
          )}

          {isStudent && (
            <div className="flex items-center space-x-1 bg-white/[0.04] border border-white/[0.08] rounded-full p-0.5 shrink-0">
              <button
                onClick={() => setStudentTab('my_workspace')}
                className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  studentTab === 'my_workspace'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <FileCode className="w-3.5 h-3.5 text-zinc-300" />
                <span>My Workspace</span>
              </button>

              <button
                onClick={() => setStudentTab('instructor_demo')}
                className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  studentTab === 'instructor_demo'
                    ? 'bg-amber-400/15 text-amber-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${broadcastState === 'broadcasting' ? 'text-emerald-400 animate-pulse' : 'text-zinc-500'}`} />
                <span>Instructor Demo</span>
              </button>
            </div>
          )}

          <select
            value={currentEditorFile?.language || 'typescript'}
            onChange={(e) => handleSelectLanguage(e.target.value as CodeLanguage)}
            disabled={(isStudent && studentTab === 'instructor_demo') || (isTeacher && teacherMode === 'observe' && !isSplitView)}
            className="bg-[#141519] border border-white/[0.08] text-zinc-200 text-xs rounded-full px-3 py-1 focus:outline-none focus:border-amber-400/60 cursor-pointer disabled:opacity-50"
            aria-label="Select Code Language"
          >
            <option value="typescript">TypeScript 5.7</option>
            <option value="javascript">JavaScript ES2024</option>
            <option value="python">Python 3.11</option>
            <option value="cpp">C++17</option>
            <option value="rust">Rust 1.75</option>
          </select>

          {isTeacher && (
            <div className="flex items-center space-x-1.5 shrink-0">
              {broadcastState === 'stopped' ? (
                <button
                  onClick={handleStartBroadcast}
                  className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-xs font-medium transition cursor-pointer"
                  title="Stream teaching code to students"
                >
                  <Radio className="w-3.5 h-3.5 text-amber-400" />
                  <span>Broadcast Code</span>
                </button>
              ) : broadcastState === 'broadcasting' ? (
                <>
                  <button
                    onClick={handlePauseBroadcast}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-medium transition cursor-pointer"
                  >
                    <Pause className="w-3 h-3" />
                    <span>Pause</span>
                  </button>
                  <button
                    onClick={handleStopBroadcast}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-medium transition cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={handleResumeBroadcast}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium transition cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Resume</span>
                  </button>
                  <button
                    onClick={handleStopBroadcast}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-medium transition cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Console, Run & Visualize */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          <button
            onClick={() => setIsConsoleOpen((prev) => !prev)}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition cursor-pointer ${
              isConsoleOpen
                ? 'bg-white/[0.12] text-white border-white/20'
                : 'bg-white/[0.04] text-zinc-400 hover:text-white border-white/[0.08]'
            }`}
            title="Toggle Execution Console (Ctrl+`)"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Console</span>
            {executionResult.stderr && !isConsoleOpen && (
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
            )}
          </button>

          {(!isStudent || studentTab === 'my_workspace') && (
            isExecuting ? (
              <button
                onClick={handleStopExecution}
                className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition cursor-pointer"
              >
                <Square className="w-3 h-3 fill-white" />
                <span>Stop</span>
              </button>
            ) : (
              <>
                <button
                  onClick={handleRunCode}
                  className="flex items-center space-x-1.5 px-3.5 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-black" />
                  <span>Run</span>
                </button>
                <button
                  onClick={handleRunVisualization}
                  disabled={isTracing}
                  className="hidden sm:flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 font-medium text-xs transition disabled:opacity-50 cursor-pointer"
                >
                  <Activity className={`w-3.5 h-3.5 text-sky-400 ${isTracing ? 'animate-spin' : ''}`} />
                  <span>{isTracing ? 'Tracing...' : 'Trace'}</span>
                </button>
                {isStudent && (
                  <button
                    onClick={() => {
                      const next = !helpRequested;
                      setHelpRequested(next);
                      if (next) {
                        signalingClient?.emitClassroomEvent('STUDENT_HELP_REQUEST', {
                          studentId: currentUserId,
                          studentName: participants.find((p) => p.id === currentUserId)?.name || 'Student',
                          fileName: currentEditorFile?.name || 'main',
                        });
                        showToast('Instructor notified that you need help in Code Studio');
                      } else {
                        signalingClient?.emitClassroomEvent('STUDENT_HELP_REQUEST', {
                          studentId: currentUserId,
                          cleared: true,
                        });
                        showToast('Help request cleared');
                      }
                    }}
                    className={`hidden sm:flex items-center space-x-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition cursor-pointer ${
                      helpRequested
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                        : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-zinc-300'
                    }`}
                    title="Request instructor to inspect your Code Studio workspace"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>{helpRequested ? 'Help Sent' : 'Help'}</span>
                  </button>
                )}
              </>
            )
          )}
        </div>
      </div>

      {/* Contextual Student Observation Picker Bar (Only shown when observing) */}
      {isTeacher && (teacherMode === 'observe' || isSplitView) && (
        <div className="bg-[#0E0F13] border-b border-white/[0.08] px-4 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-medium text-zinc-400 flex items-center space-x-1">
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span>Observing:</span>
            </span>

            {(studentParticipants?.length ?? 0) === 0 ? (
              <span className="text-xs text-zinc-500">No students connected in call yet</span>
            ) : (
              <select
                value={observedStudentId || ''}
                onChange={(e) => handleSelectStudentForObservation(e.target.value)}
                className="bg-[#141519] border border-white/[0.08] text-white text-xs rounded-full px-3 py-1 focus:outline-none focus:border-sky-400 cursor-pointer"
                aria-label="Select student to observe"
              >
                <option value="" disabled>Select a student...</option>
                {studentParticipants.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {teacherMode === 'observe' && !isSplitView && (
            <button
              onClick={handleReturnToTeachingWorkspace}
              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition text-xs cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Teaching</span>
            </button>
          )}
        </div>
      )}

      {/* STUDENT SUB-TOOLBAR: DEMONSTRATION STATUS & SAFE COPY ACTION */}
      {isStudent && studentTab === 'instructor_demo' && (
        <div className="bg-[#0E0F13] border-b border-[#282A36] px-4 py-2 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-3">
            <span className="text-[10px] uppercase font-bold text-[#FF9100] tracking-wider flex items-center space-x-1">
              <Radio className="w-3.5 h-3.5" />
              <span>Instructor Demonstration:</span>
            </span>

            {broadcastState === 'broadcasting' ? (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                <span>Broadcasting Live</span>
              </span>
            ) : broadcastState === 'paused' ? (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-[#EAB308]/10 border border-[#EAB308]/40 text-[#EAB308] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EAB308]" />
                <span>Broadcast Paused (Frozen Snapshot)</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-[#282A36] text-[#A1A1AA] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#71717A]" />
                <span>Broadcast Inactive</span>
              </span>
            )}

            <span className="text-[11px] text-[#71717A] hidden sm:inline flex items-center space-x-1">
              <Lock className="w-3 h-3 text-[#A1A1AA]" />
              <span>Read-Only</span>
            </span>
          </div>

          {/* Copy to My Workspace & Download Actions */}
          {(broadcastTeachingFiles?.length ?? 0) > 0 && (
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  const file = activeBroadcastDemoFile || broadcastTeachingFiles[0];
                  if (!file) return;
                  const blob = new Blob([file.content || ''], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = file.name || 'code.txt';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  showToast(`Downloaded ${file.name}`);
                }}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 font-medium text-xs transition cursor-pointer"
                title="Download active instructor file"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Download</span>
              </button>
              <button
                onClick={() => setCopyModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-[#FF9100] hover:bg-[#E08000] text-black font-semibold text-xs shadow-sm transition cursor-pointer"
                title="Copy this code into your workspace without modifying instructor code"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy to My Workspace</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* MAIN WORKSPACE CANVAS STAGE */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* --- VIEW BRANCH 1: TEACHER SPLIT VIEW (TEACHING WORKSPACE + OBSERVED STUDENT) --- */}
        {isTeacher && isSplitView ? (
          <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden">
            {/* Left Pane: Teaching Workspace (Broadcast) */}
            <div className="flex-1 flex flex-col h-full border-b lg:border-b-0 lg:border-r border-[#282A36] bg-[#0E0F13] overflow-hidden">
              <div className="h-9 border-b border-[#282A36] bg-[#111216] px-2 flex items-center justify-between shrink-0 overflow-x-auto no-scrollbar">
                <div className="flex items-center space-x-1">
                  <span className="text-[11px] font-medium text-[#FF9100] px-2 py-0.5 rounded-md bg-[#FF9100]/10 mr-1.5 shrink-0 flex items-center space-x-1">
                    <Radio className="w-3 h-3 text-[#FF9100]" />
                    <span>Teaching Workspace (Broadcast)</span>
                  </span>

                  {teachingFiles.map((file) => (
                    <button
                      key={file.id}
                      onClick={() => handleSelectTeachingFile(file.id)}
                      className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs transition border shrink-0 ${
                        teachingActiveFileId === file.id
                          ? 'bg-[#1D1F27] text-white border-[#282A36] shadow-sm'
                          : 'bg-[#15161C]/50 text-[#71717A] border-transparent hover:text-[#A1A1AA]'
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5 text-[#FF9100]" />
                      <span>{file.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-hidden relative select-text" style={{ userSelect: 'text' }}>
                <Editor
                  key={`split-teach-${activeTeachingFile.id}`}
                  path={`teaching-${activeTeachingFile.id}`}
                  height="100%"
                  language={activeTeachingFile.language}
                  defaultValue={activeTeachingFile.content}
                  onChange={handleTeachingCodeChange}
                  onMount={(editor) => {
                    monacoTeachingRef.current = editor;
                    editor.onDidDispose?.(() => {
                      if (monacoTeachingRef.current === editor) {
                        monacoTeachingRef.current = null;
                      }
                    });
                  }}
                  theme="vs-dark"
                  options={{
                    fontSize: 13,
                    fontFamily: "'Fira Code', 'Courier New', monospace",
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    lineNumbers: 'on',
                    renderLineHighlight: 'all',
                    selectOnLineNumbers: true,
                    dragAndDrop: true,
                    contextmenu: true,
                    multiCursorModifier: 'alt',
                    copyWithSyntaxHighlighting: true,
                    emptySelectionClipboard: false,
                    selectionHighlight: true,
                    autoClosingBrackets: 'always',
                    autoClosingQuotes: 'always',
                    autoSurround: 'languageDefined',
                    bracketPairColorization: { enabled: true },
                    formatOnPaste: false,
                    formatOnType: false,
                  }}
                />
              </div>
            </div>

            {/* Right Pane: Observed Student Workspace (Read-Only) */}
            <div className="flex-1 flex flex-col h-full bg-[#0E0F13] overflow-hidden">
              <div className="h-9 border-b border-[#282A36] bg-[#111216] px-2 flex items-center justify-between shrink-0 overflow-x-auto no-scrollbar">
                <div className="flex items-center space-x-1">
                  <span className="text-[11px] font-medium text-sky-400 px-2 py-0.5 rounded-md bg-sky-500/10 mr-1.5 shrink-0 flex items-center space-x-1">
                    <Lock className="w-3 h-3 text-sky-400" />
                    <span>Student: {observedStudentObj?.name || 'Observing Student'} (Read-Only)</span>
                  </span>

                  {(observedStudentFiles?.length ?? 0) === 0 ? (
                    <span className="text-xs text-[#71717A] italic px-2">No files shared yet</span>
                  ) : (
                    observedStudentFiles.map((file) => (
                      <button
                        key={file.id}
                        onClick={() => setObservedActiveFileId(file.id)}
                        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs transition border shrink-0 ${
                          observedActiveFileId === file.id
                            ? 'bg-[#1D1F27] text-white border-[#282A36]'
                            : 'bg-[#15161C]/50 text-[#71717A] border-transparent hover:text-[#A1A1AA]'
                        }`}
                      >
                        <FileCode className="w-3.5 h-3.5 text-[#06B6D4]" />
                        <span>{file.name}</span>
                      </button>
                    ))
                  )}
                </div>

                <div className="flex items-center space-x-2 mr-2">
                  <span className="text-[10px] font-mono text-[#06B6D4] flex items-center space-x-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4]" />
                    <span>{observedSyncStatus === 'synced' ? 'Live Synced' : observedSyncStatus === 'syncing' ? 'Syncing...' : 'Disconnected'}</span>
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-hidden relative">
                {(observedStudentFiles?.length ?? 0) === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#71717A]">
                    <Eye className="w-10 h-10 mb-3 text-[#06B6D4]/40" />
                    <p className="text-sm font-semibold text-white">Awaiting Student Code Activity</p>
                    <p className="text-xs mt-1 max-w-sm">
                      When {observedStudentObj?.name || 'the student'} types or opens files in their workspace, live updates will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <Editor
                    height="100%"
                    language={activeObservedFile?.language || 'typescript'}
                    value={activeObservedFile?.content || ''}
                    theme="vs-dark"
                    options={{
                      readOnly: true,
                      fontSize: 13,
                      fontFamily: "'Fira Code', 'Courier New', monospace",
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      lineNumbers: 'on',
                      renderLineHighlight: 'none',
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        ) : isTeacher && teacherMode === 'observe' ? (
          /* --- VIEW BRANCH 2: TEACHER OBSERVE SINGLE PANE --- */
          <div className="flex-1 flex flex-col h-full bg-[#0E0F13] overflow-hidden">
            <div className="h-9 border-b border-[#282A36] bg-[#111216] px-2 flex items-center justify-between shrink-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-medium text-sky-400 px-2 py-0.5 rounded-md bg-sky-500/10 mr-1.5 shrink-0 flex items-center space-x-1">
                  <Lock className="w-3 h-3 text-sky-400" />
                  <span>Observing Student: {observedStudentObj?.name || 'Selected Student'} (Read-Only)</span>
                </span>

                {observedStudentFiles.map((file) => (
                  <button
                    key={file.id}
                    onClick={() => setObservedActiveFileId(file.id)}
                    className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs transition border shrink-0 ${
                      observedActiveFileId === file.id
                        ? 'bg-[#1D1F27] text-white border-[#282A36]'
                        : 'bg-[#15161C]/50 text-[#71717A] border-transparent hover:text-[#A1A1AA]'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>{file.name}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-3 mr-2">
                <span className="text-[10px] font-mono text-[#06B6D4] flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4]" />
                  <span>{observedSyncStatus === 'synced' ? 'Real-time Observation' : 'Syncing...'}</span>
                </span>
                <button
                  onClick={handleReturnToTeachingWorkspace}
                  className="px-2.5 py-1 rounded bg-[#15161C] hover:bg-[#1D1F27] border border-[#282A36] text-[#A1A1AA] hover:text-white text-xs font-medium transition"
                >
                  Return to Teaching Workspace
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
              {(observedStudentFiles?.length ?? 0) === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#71717A]">
                  <Eye className="w-12 h-12 mb-3 text-[#06B6D4]/40" />
                  <p className="text-sm font-semibold text-white">Awaiting Student Code Activity</p>
                  <p className="text-xs mt-1 max-w-sm">
                    No files received yet for {observedStudentObj?.name || 'this student'}. When the student works in My Workspace, updates stream here in real time.
                  </p>
                </div>
              ) : (
                <Editor
                  height="100%"
                  language={activeObservedFile?.language || 'typescript'}
                  value={activeObservedFile?.content || ''}
                  theme="vs-dark"
                  options={{
                    readOnly: true,
                    fontSize: 13,
                    fontFamily: "'Fira Code', 'Courier New', monospace",
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    lineNumbers: 'on',
                    renderLineHighlight: 'none',
                  }}
                />
              )}
            </div>
          </div>
        ) : isStudent && studentTab === 'instructor_demo' ? (
          /* --- VIEW BRANCH 3: STUDENT INSTRUCTOR DEMONSTRATION TAB --- */
          <div className="flex-1 flex flex-col h-full bg-[#0E0F13] overflow-hidden">
            <div className="h-9 border-b border-[#282A36] bg-[#111216] px-2 flex items-center justify-between shrink-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-medium text-[#FF9100] px-2 py-0.5 rounded-md bg-[#FF9100]/10 mr-1.5 shrink-0 flex items-center space-x-1">
                  <Radio className="w-3 h-3 text-[#FF9100]" />
                  <span>Instructor Demonstration (Read-Only)</span>
                </span>

                {broadcastTeachingFiles.map((file) => (
                  <button
                    key={file.id}
                    onClick={() => setBroadcastActiveFileId(file.id)}
                    className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs transition border shrink-0 ${
                      broadcastActiveFileId === file.id
                        ? 'bg-[#1D1F27] text-white border-[#282A36]'
                        : 'bg-[#15161C]/50 text-[#71717A] border-transparent hover:text-[#A1A1AA]'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5 text-[#FF9100]" />
                    <span>{file.name}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-2 mr-2">
                {(broadcastTeachingFiles?.length ?? 0) > 0 && broadcastState !== 'stopped' && (
                  <button
                    type="button"
                    onClick={() => setIsCompareWithMine((prev) => !prev)}
                    aria-pressed={isCompareWithMine}
                    className={`flex items-center space-x-1 px-2 py-1 rounded text-[11px] font-medium border transition ${
                      isCompareWithMine
                        ? 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40'
                        : 'bg-[#15161C] text-[#A1A1AA] border-[#282A36] hover:text-white'
                    }`}
                    title="Compare instructor demonstration side-by-side with your active workspace file"
                  >
                    <Columns className="w-3 h-3" />
                    <span>{isCompareWithMine ? 'Hide My File' : 'Compare with Mine'}</span>
                  </button>
                )}
                <span className="text-[10px] font-mono text-[#FF9100] flex items-center space-x-1">
                  <Lock className="w-3 h-3" />
                  <span>Protected Read-Only</span>
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
              {(broadcastTeachingFiles?.length ?? 0) === 0 || broadcastState === 'stopped' ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#71717A]">
                  <Radio className="w-12 h-12 mb-3 text-[#71717A]/40" />
                  <p className="text-sm font-semibold text-white">Broadcast Inactive</p>
                  <p className="text-xs mt-1 max-w-sm">
                    The instructor has not started broadcasting code yet. Please continue working on your implementation in My Workspace.
                  </p>
                  <button
                    onClick={() => setStudentTab('my_workspace')}
                    className="mt-4 px-4 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-black font-semibold text-xs transition"
                  >
                    Go to My Workspace
                  </button>
                </div>
              ) : isCompareWithMine ? (
                <div className="h-full grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#282A36]">
                  <div className="flex flex-col h-full min-h-0">
                    <div className="h-7 px-3 bg-[#15161C] border-b border-[#282A36] flex items-center justify-between text-[11px] shrink-0">
                      <span className="font-medium text-[#FF9100]">
                        Instructor: {activeBroadcastDemoFile?.name || 'demo'}
                      </span>
                      <span className="text-[#71717A] font-mono">
                        {(activeBroadcastDemoFile?.content || '').split('\n').length} lines · Read-only
                      </span>
                    </div>
                    <div className="flex-1 min-h-0">
                      <Editor
                        height="100%"
                        language={activeBroadcastDemoFile?.language || 'typescript'}
                        value={activeBroadcastDemoFile?.content || ''}
                        theme="vs-dark"
                        options={{
                          readOnly: true,
                          fontSize: 13,
                          fontFamily: "'Fira Code', 'Courier New', monospace",
                          minimap: { enabled: false },
                          scrollBeyondLastLine: false,
                          automaticLayout: true,
                          lineNumbers: 'on',
                          renderLineHighlight: 'none',
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col h-full min-h-0">
                    <div className="h-7 px-3 bg-[#15161C] border-b border-[#282A36] flex items-center justify-between text-[11px] shrink-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-[#06B6D4]">
                          My File: {activeStudentFile?.name || 'untitled'}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            (activeStudentFile?.content || '') === (activeBroadcastDemoFile?.content || '')
                              ? 'bg-[#10B981]/15 text-[#10B981]'
                              : 'bg-[#FF9100]/15 text-[#FF9100]'
                          }`}
                        >
                          {(activeStudentFile?.content || '') === (activeBroadcastDemoFile?.content || '')
                            ? 'Matches Demo'
                            : 'Differs'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStudentTab('my_workspace')}
                        className="text-[11px] font-medium text-[#06B6D4] hover:underline"
                      >
                        Edit My File
                      </button>
                    </div>
                    <div className="flex-1 min-h-0">
                      <Editor
                        height="100%"
                        language={activeStudentFile?.language || 'typescript'}
                        value={activeStudentFile?.content || ''}
                        theme="vs-dark"
                        options={{
                          readOnly: true,
                          fontSize: 13,
                          fontFamily: "'Fira Code', 'Courier New', monospace",
                          minimap: { enabled: false },
                          scrollBeyondLastLine: false,
                          automaticLayout: true,
                          lineNumbers: 'on',
                          renderLineHighlight: 'none',
                        }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <Editor
                  height="100%"
                  language={activeBroadcastDemoFile?.language || 'typescript'}
                  value={activeBroadcastDemoFile?.content || ''}
                  theme="vs-dark"
                  options={{
                    readOnly: true,
                    fontSize: 13,
                    fontFamily: "'Fira Code', 'Courier New', monospace",
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    lineNumbers: 'on',
                    renderLineHighlight: 'none',
                  }}
                />
              )}
            </div>
          </div>
        ) : (
          /* --- VIEW BRANCH 4: STANDARD EDITABLE WORKSPACE (TEACHING BROADCAST OR STUDENT MY WORKSPACE) --- */
          <div className="flex-1 flex flex-col h-full bg-[#0E0F13] overflow-hidden">
            {/* File Tabs Toolbar */}
            <div className="h-9 border-b border-[#282A36] bg-[#111216] px-2 flex items-center justify-between shrink-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center space-x-1">
                <span
                  className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded mr-1.5 shrink-0 flex items-center space-x-1 ${
                    isTeacher
                      ? 'text-[#FF9100] bg-[#FF9100]/10 border border-[#FF9100]/20'
                      : 'text-[#06B6D4] bg-[#06B6D4]/10 border border-[#06B6D4]/20'
                  }`}
                >
                  <FileCode className="w-3 h-3" />
                  <span>{isTeacher ? 'Teaching Workspace' : 'My Workspace'}</span>
                </span>

                {(isTeacher ? teachingFiles : studentFiles).map((file) => {
                  const isActive = isTeacher
                    ? file.id === teachingActiveFileId
                    : file.id === studentActiveFileId;
                  const isRenaming = file.id === renamingFileId;

                  return (
                    <div
                      key={file.id}
                      onClick={() => {
                        if (!isRenaming) {
                          if (isTeacher) handleSelectTeachingFile(file.id);
                          else handleSelectStudentFile(file.id);
                        }
                      }}
                      className={`group flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs transition cursor-pointer shrink-0 border ${
                        isActive
                          ? 'bg-[#1D1F27] text-white border-[#282A36] shadow-sm'
                          : 'bg-[#15161C]/50 text-[#71717A] border-transparent hover:text-[#A1A1AA] hover:bg-[#15161C]'
                      }`}
                    >
                      <FileCode className={`w-3.5 h-3.5 ${isTeacher ? 'text-[#FF9100]' : 'text-[#06B6D4]'}`} />
                      {isRenaming ? (
                        <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={renameInput}
                            onChange={(e) => {
                              setRenameInput(e.target.value);
                              if (fileErrorMessage) setFileErrorMessage(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleConfirmRenameFile();
                              if (e.key === 'Escape') {
                                setRenamingFileId(null);
                                setFileErrorMessage(null);
                              }
                            }}
                            autoFocus
                            className="w-24 bg-[#0B0C0E] border border-[#FF9100] text-white text-[11px] px-1 py-0.5 rounded focus:outline-none"
                          />
                          <button
                            onClick={handleConfirmRenameFile}
                            className="text-[#10B981] hover:text-white p-0.5"
                            title="Confirm Rename"
                            aria-label="Confirm Rename"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span onDoubleClick={(e) => handleStartRenameFile(file, e)} title="Double click to rename">
                          {file.name}
                        </span>
                      )}

                      {!isRenaming && isActive && (
                        <button
                          onClick={(e) => handleStartRenameFile(file, e)}
                          className="opacity-0 group-hover:opacity-100 hover:text-white p-0.5 transition"
                          title="Rename file"
                        >
                          <Edit2 className="w-2.5 h-2.5 text-[#71717A]" />
                        </button>
                      )}

                      {!isRenaming && ((isTeacher ? teachingFiles : studentFiles) || []).length > 1 && (
                        <button
                          onClick={(e) => handleDeleteFile(file.id, e)}
                          className="opacity-0 group-hover:opacity-100 hover:text-[#EF4444] p-0.5 transition"
                          title="Delete file"
                        >
                          <X className="w-2.5 h-2.5 text-[#71717A]" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Add New File Button */}
                <button
                  onClick={handleStartCreateFile}
                  className="p-1 rounded text-[#71717A] hover:text-white hover:bg-[#1D1F27] border border-dashed border-[#282A36] transition ml-1"
                  title="Add New Source File"
                  aria-label="Add New File"
                >
                  <Plus className={`w-3 h-3 ${isTeacher ? 'text-[#FF9100]' : 'text-[#06B6D4]'}`} />
                </button>
              </div>
            </div>

            {/* Inline New File Creator */}
            {isCreatingFile && (
              <div className="bg-[#15161C] border-b border-[#282A36] px-3 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                  <span className="text-[#A1A1AA]">New File:</span>
                  <input
                    type="text"
                    value={newFileNameInput}
                    onChange={(e) => setNewFileNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleConfirmCreateFile();
                      if (e.key === 'Escape') setIsCreatingFile(false);
                    }}
                    placeholder="e.g. solution.ts"
                    autoFocus
                    className="bg-[#0B0C0E] border border-[#282A36] focus:border-[#FF9100] text-white px-2 py-1 rounded text-xs focus:outline-none"
                  />
                  <button
                    onClick={handleConfirmCreateFile}
                    className="px-2.5 py-1 rounded bg-[#FF9100] text-black font-semibold hover:bg-[#E08000] transition"
                  >
                    Create
                  </button>
                  <button
                    onClick={() => setIsCreatingFile(false)}
                    className="px-2 py-1 rounded text-[#71717A] hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
                {fileErrorMessage && (
                  <span className="text-[#EF4444] text-[11px]">{fileErrorMessage}</span>
                )}
              </div>
            )}

            {/* Monaco Editor Instance */}
            <div className="flex-1 overflow-hidden relative select-text" style={{ userSelect: 'text' }}>
              <Editor
                key={isTeacher ? `teach-${activeTeachingFile.id}` : `stud-${activeStudentFile.id}`}
                path={isTeacher ? `teaching-${activeTeachingFile.id}` : `student-${activeStudentFile.id}`}
                height="100%"
                language={isTeacher ? activeTeachingFile.language : activeStudentFile.language}
                defaultValue={isTeacher ? activeTeachingFile.content : activeStudentFile.content}
                onChange={isTeacher ? handleTeachingCodeChange : handleStudentCodeChange}
                onMount={(editor) => {
                  if (isTeacher) {
                    monacoTeachingRef.current = editor;
                    editor.onDidDispose?.(() => {
                      if (monacoTeachingRef.current === editor) {
                        monacoTeachingRef.current = null;
                      }
                    });
                  } else {
                    monacoStudentRef.current = editor;
                    editor.onDidDispose?.(() => {
                      if (monacoStudentRef.current === editor) {
                        monacoStudentRef.current = null;
                      }
                    });
                  }
                }}
                theme="vs-dark"
                options={{
                  fontSize: 13,
                  fontFamily: "'Fira Code', 'Courier New', monospace",
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  lineNumbers: 'on',
                  cursorBlinking: 'smooth',
                  cursorSmoothCaretAnimation: 'on',
                  renderLineHighlight: 'all',
                  selectOnLineNumbers: true,
                  dragAndDrop: true,
                  contextmenu: true,
                  multiCursorModifier: 'alt',
                  copyWithSyntaxHighlighting: true,
                  emptySelectionClipboard: false,
                  selectionHighlight: true,
                  autoClosingBrackets: 'always',
                  autoClosingQuotes: 'always',
                  autoSurround: 'languageDefined',
                  bracketPairColorization: { enabled: true },
                  formatOnPaste: false,
                  formatOnType: false,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Execution Console Dock Bar / Collapsible Terminal */}
      {!isConsoleOpen ? (
        <div
          onClick={() => setIsConsoleOpen(true)}
          role="button"
          tabIndex={0}
          className="h-7 bg-[#111216] border-t border-[#282A36] px-4 flex items-center justify-between text-[11px] text-[#71717A] hover:text-[#A1A1AA] hover:bg-[#15161C] cursor-pointer transition shrink-0 select-none"
          title="Click or press Ctrl+` to expand Execution Console"
          aria-label="Open Execution Console"
        >
          <div className="flex items-center space-x-2">
            <Terminal className="w-3.5 h-3.5 text-[#FF9100]" />
            <span className="font-semibold text-[#A1A1AA]">Execution Console (Collapsed)</span>
            <span className="text-[10px] text-[#71717A] hidden sm:inline">
              • Click or press Ctrl+` to expand
            </span>
          </div>

          <div className="flex items-center space-x-3 text-[11px] font-mono">
            {executionResult.executionTimeMs !== undefined && (
              <span className="flex items-center space-x-1 text-[#10B981]">
                <Clock className="w-3 h-3" />
                <span>{executionResult.executionTimeMs}ms</span>
              </span>
            )}
            {executionResult.stderr ? (
              <span className="flex items-center space-x-1 text-[#EF4444]">
                <AlertTriangle className="w-3 h-3" />
                <span>Diagnostics Reported</span>
              </span>
            ) : executionResult.exitCode === 0 ? (
              <span className="flex items-center space-x-1 text-[#10B981]">
                <CheckCircle2 className="w-3 h-3" />
                <span>Ready • Exit 0</span>
              </span>
            ) : null}
            <ChevronUp className="w-3.5 h-3.5 text-[#71717A]" />
          </div>
        </div>
      ) : (
        <>
          {/* Draggable Vertical Split Resizer Divider */}
          <div
            tabIndex={0}
            role="separator"
            aria-orientation="horizontal"
            aria-valuenow={terminalHeight}
            aria-valuemin={90}
            aria-valuemax={Math.round((containerRef.current?.clientHeight || 600) * 0.7)}
            aria-label="Execution Console Resize Divider"
            onPointerDown={handleDividerPointerDown}
            onPointerMove={handleDividerPointerMove}
            onPointerUp={handleDividerPointerUp}
            className="h-2 bg-[#15161C] hover:bg-[#FF9100]/50 focus:bg-[#FF9100]/50 border-t border-b border-[#282A36] cursor-row-resize flex items-center justify-center transition group relative z-10 select-none outline-none"
            title="Drag vertically to resize terminal"
          >
            <GripHorizontal className="w-4 h-4 text-[#71717A] group-hover:text-white" />
          </div>

          {/* Expanded Execution Terminal Panel */}
          <div
            style={{ height: `${terminalHeight}px` }}
            className="border-t border-[#282A36] bg-[#0B0C0E] flex flex-col shrink-0 select-text"
          >
            <div className="h-8 border-b border-[#282A36] bg-[#111216] px-3 flex items-center justify-between">
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => setActiveTerminalTab('output')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition ${
                    activeTerminalTab === 'output'
                      ? 'bg-[#1D1F27] text-white border border-[#282A36]'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  Stdout
                </button>
                <button
                  onClick={() => setActiveTerminalTab('compiler')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition flex items-center space-x-1 ${
                    activeTerminalTab === 'compiler'
                      ? 'bg-[#1D1F27] text-white border border-[#282A36]'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  <span>Diagnostics</span>
                  {executionResult.stderr && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTerminalTab('stdin')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition ${
                    activeTerminalTab === 'stdin'
                      ? 'bg-[#1D1F27] text-white border border-[#282A36]'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  Stdin
                </button>
                <button
                  onClick={() => setActiveTerminalTab('visualize')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition flex items-center space-x-1 ${
                    activeTerminalTab === 'visualize'
                      ? 'bg-[#06B6D4]/20 text-[#06B6D4] border border-[#06B6D4]/40 font-bold'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  <Activity className="w-3 h-3 mr-1" />
                  <span>Visualize</span>
                </button>
              </div>

              <div className="flex items-center space-x-3 text-xs">
                {(executionResult.stdout || executionResult.stderr) && (
                  <button
                    type="button"
                    onClick={async () => {
                      const text = [executionResult.stdout, executionResult.stderr].filter(Boolean).join('\n');
                      const ok = await copyTextSafely(text);
                      if (ok) showToast('Output copied to clipboard');
                    }}
                    className="text-[#71717A] hover:text-white transition cursor-pointer"
                    title="Copy Terminal Output"
                  >
                    Copy
                  </button>
                )}
                <button
                  onClick={handleClearTerminal}
                  className="text-[#71717A] hover:text-white transition cursor-pointer"
                  title="Clear Terminal Output"
                >
                  Clear
                </button>
                <button
                  onClick={() => setIsConsoleOpen(false)}
                  className="text-[#71717A] hover:text-white transition"
                  title="Collapse Terminal"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Terminal Tab Content */}
            <div className="flex-1 p-3 overflow-y-auto font-mono text-xs text-[#D4D4D8] bg-[#090A0D]">
              {activeTerminalTab === 'output' && (
                <pre className="whitespace-pre-wrap leading-relaxed">
                  {executionResult.stdout || 'Program produced no stdout output.'}
                </pre>
              )}
              {activeTerminalTab === 'compiler' && (
                <pre className="whitespace-pre-wrap leading-relaxed text-[#EF4444]">
                  {executionResult.stderr || 'No diagnostic errors reported.'}
                </pre>
              )}
              {activeTerminalTab === 'visualize' && (
                <div className="h-full min-h-[300px] flex flex-col overflow-hidden">
                  <CodeVisualizationWorkspace
                    traceSession={traceSession}
                    isLoading={isTracing}
                    language={isTeacher ? activeTeachingFile.language : activeStudentFile.language}
                    sourceCode={isTeacher ? activeTeachingFile.content : activeStudentFile.content}
                    onRunTrace={handleRunVisualization}
                  />
                </div>
              )}
              {activeTerminalTab === 'stdin' && (
                <div className="flex flex-col h-full space-y-2">
                  <span className="text-[11px] text-[#71717A]">
                    Provide standard input lines for execution:
                  </span>
                  <textarea
                    value={stdinBuffer}
                    onChange={(e) => setStdinBuffer(e.target.value)}
                    placeholder="Enter input to pass to standard input..."
                    className="flex-1 bg-[#111216] border border-[#282A36] rounded p-2 text-white font-mono text-xs focus:outline-none focus:border-[#FF9100]"
                  />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* SAFE COPY CONFIRMATION MODAL (FOR STUDENTS) */}
      {copyModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeCopyModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div
            ref={copyModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="safe-copy-modal-title"
            className="bg-[#111216] border border-[#282A36] rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl"
          >
            <div className="w-12 h-12 rounded-xl bg-[#FF9100]/10 border border-[#FF9100]/30 text-[#FF9100] flex items-center justify-center">
              <Copy className="w-6 h-6" />
            </div>
            <div>
              <h3 id="safe-copy-modal-title" className="text-sm font-semibold text-white">
                Copy Demonstration to My Workspace?
              </h3>
              <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
                This will create a new personal file in your workspace containing the instructor's current code. Your existing files will remain safe and will not be overwritten.
              </p>
            </div>
            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={closeCopyModal}
                className="flex-1 py-2 px-3 rounded-lg bg-[#1D1F27] hover:bg-[#282A36] border border-[#282A36] text-white text-xs font-medium transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCopyToOwnWorkspace}
                className="flex-1 py-2 px-3 rounded-lg bg-[#FF9100] hover:bg-[#E08000] text-black text-xs font-semibold shadow-md transition"
              >
                Copy to Workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
