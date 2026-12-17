'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import {
  Play,
  Sparkles,
  Users,
  Copy,
  Check,
  X,
  Square,
  Trophy,
  Clock,
  Terminal,
  AlertCircle,
  LogOut,
  Loader2,
  Link2,
  Sun,
  Moon,
  FilePlus,
} from 'lucide-react';
import {
  MAX_BENCHMARK_PARTICIPANTS,
  BenchmarkCursor,
  BenchmarkPaneMetrics,
  BenchmarkParticipant,
  BenchmarkRoomSnapshot,
  BenchmarkTextDelta,
  buildBenchmarkInviteUrl,
  computeMinimalTextDelta,
  getBenchmarkGridClass,
  extractOptimizedCodeFromStream,
  BenchmarkCollabClient,
} from '@/lib/benchmark/benchmark-collab';
import { modelCoordinator } from '@/lib/ai/model-coordinator';
import { CHAT_DEFAULT_MODEL_ID } from '@/lib/ai/model-registry';
import { getLanguageConfig } from '@/config/languages';
import { executeInCloudSandbox } from '@/lib/execution/engine';
import { EditorSkeleton } from '@/components/ui/Skeleton';
import {
  analyzeCodeComplexity,
  findLowestComplexityPanels,
  ComplexityCandidate,
} from '@/lib/benchmark/complexity-analyzer';

export interface BenchmarkWorkspaceProps {
  initialCode: string;
  initialLanguage: string;
  initialFileName: string;
  isDarkMode?: boolean;
  onToggleDarkMode?: (e?: React.MouseEvent<HTMLElement>) => void;
  roomId?: string | null;
  onCodeChange?: (code: string) => void;
  onRoomChange?: (roomId: string | null) => void;
  onExitBenchmark?: () => void;
  hasWorkspaceFiles?: boolean;
  onCreateFirstFile?: () => void;
}

interface SoloPaneState {
  code: string;
  language: string;
  fileName: string;
  metrics?: BenchmarkPaneMetrics;
}

const PARTICIPANT_COLORS = ['#06B6D4', '#F59E0B', '#10B981', '#A855F7'];

function generateRoomId(): string {
  return `bench-${Math.random().toString(36).slice(2, 8)}`;
}

function generateClientId(): string {
  return `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function getOrCreateTabClientId(): string {
  if (typeof window === 'undefined') return generateClientId();
  try {
    const existing = window.sessionStorage.getItem('cortex_benchmark_client_id');
    if (existing) return existing;
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  const created = generateClientId();
  try {
    window.sessionStorage.setItem('cortex_benchmark_client_id', created);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
  return created;
}

function toMonacoLang(langId: string): string {
  const cfg = getLanguageConfig(langId);
  return cfg?.monacoLang || langId || 'plaintext';
}

const COLOR_CLASS_BY_HEX: Record<string, string> = {
  '#06B6D4': 'bench-caret-cyan',
  '#F59E0B': 'bench-caret-amber',
  '#10B981': 'bench-caret-emerald',
  '#A855F7': 'bench-caret-purple',
  '#38bdf8': 'bench-caret-sky',
};

function applyMinimalModelEdit(model: any, nextValue: string): BenchmarkTextDelta | null {
  const current = model.getValue?.() ?? '';
  if (current === nextValue) return null;
  const delta = computeMinimalTextDelta(current, nextValue);
  if (!delta) return null;
  const startPos = model.getPositionAt(delta.rangeOffset);
  const endPos = model.getPositionAt(delta.rangeOffset + delta.rangeLength);
  model.applyEdits([
    {
      range: {
        startLineNumber: startPos.lineNumber,
        startColumn: startPos.column,
        endLineNumber: endPos.lineNumber,
        endColumn: endPos.column,
      },
      text: delta.text,
      forceMoveMarkers: true,
    },
  ]);
  return delta;
}

const RemoteTypingIndicator = React.memo<{
  collabClient: BenchmarkCollabClient | null;
  participantId: string;
  color: string;
}>(({ collabClient, participantId, color }) => {
  const [isTyping, setIsTyping] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!collabClient) return;
    const unsub = collabClient.subscribeRemotePatch((ev) => {
      if (ev.clientId !== participantId || ev.typing === false) return;
      setIsTyping(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setIsTyping(false);
      }, 900);
    });
    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [collabClient, participantId]);

  if (!isTyping) return null;
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-mono animate-pulse"
      style={{ backgroundColor: `${color}22`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span>typing</span>
    </span>
  );
});
RemoteTypingIndicator.displayName = 'RemoteTypingIndicator';

interface BenchmarkPaneEditorProps {
  value: string;
  language: string;
  theme: 'vs-dark' | 'light';
  readOnly: boolean;
  participantId?: string;
  participantColor?: string;
  collabClient?: BenchmarkCollabClient | null;
  onChange?: (val: string, delta?: BenchmarkTextDelta, cursor?: BenchmarkCursor) => void;
  onCursorChange?: (cursor: BenchmarkCursor) => void;
}

const BenchmarkPaneEditor = React.memo<BenchmarkPaneEditorProps>(
  ({
    value,
    language,
    theme,
    readOnly,
    participantId,
    participantColor = '#06B6D4',
    collabClient,
    onChange,
    onCursorChange,
  }) => {
    const editorRef = useRef<any>(null);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const onCursorRef = useRef(onCursorChange);
    onCursorRef.current = onCursorChange;
    const isApplyingRemoteRef = useRef(false);
    const pendingLocalValuesRef = useRef<Set<string>>(new Set());
    const decorationsRef = useRef<string[]>([]);

    const renderRemoteCaret = useCallback(
      (editor: any, cursor: BenchmarkCursor | undefined) => {
        if (!editor || !cursor) return;
        const caretClass = COLOR_CLASS_BY_HEX[participantColor] || 'bench-caret-sky';
        try {
          decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
            {
              range: {
                startLineNumber: cursor.lineNumber,
                startColumn: cursor.column,
                endLineNumber: cursor.lineNumber,
                endColumn: cursor.column,
              },
              options: {
                stickiness: 1,
                beforeContentClassName: `bench-remote-caret ${caretClass}`,
              },
            },
          ]);
        } catch {
          // Ignore decoration errors on disposed editors
        }
      },
      [participantColor]
    );

    // Synchronize external value updates incrementally (never rolling back newer local keystrokes)
    useEffect(() => {
      if (!readOnly && pendingLocalValuesRef.current.has(value)) {
        pendingLocalValuesRef.current.delete(value);
        return;
      }
      const editor = editorRef.current;
      if (!editor) return;
      const model = editor.getModel?.();
      if (!model) return;
      const current = model.getValue();
      if (current === value) return;

      pendingLocalValuesRef.current.clear();
      isApplyingRemoteRef.current = true;
      try {
        const applied = applyMinimalModelEdit(model, value);
        if (readOnly && applied) {
          const endPos = model.getPositionAt(applied.rangeOffset + applied.text.length);
          renderRemoteCaret(editor, endPos);
        }
      } finally {
        isApplyingRemoteRef.current = false;
      }
    }, [value, readOnly, renderRemoteCaret]);

    // Imperative zero-React-lag remote patch listener for peer panes
    useEffect(() => {
      if (!readOnly || !collabClient || !participantId) return;
      const unsub = collabClient.subscribeRemotePatch((ev) => {
        if (ev.clientId !== participantId) return;
        const editor = editorRef.current;
        if (!editor) return;
        const model = editor.getModel?.();
        if (!model) return;

        let caretPos = ev.cursor;
        if (ev.code !== undefined) {
          isApplyingRemoteRef.current = true;
          try {
            const applied = applyMinimalModelEdit(model, ev.code);
            if (!caretPos && applied) {
              caretPos = model.getPositionAt(applied.rangeOffset + applied.text.length);
            }
          } finally {
            isApplyingRemoteRef.current = false;
          }
        }
        if (caretPos) {
          renderRemoteCaret(editor, caretPos);
          editor.revealPositionInCenterIfOutsideViewport?.(caretPos, 0);
        }
      });
      return unsub;
    }, [readOnly, collabClient, participantId, renderRemoteCaret]);

    return (
      <Editor
        height="100%"
        language={language}
        theme={theme}
        defaultValue={value}
        loading={<EditorSkeleton isDarkMode={theme === 'vs-dark'} />}
        onMount={(editor) => {
          editorRef.current = editor;
          if (!readOnly) {
            editor.onDidChangeModelContent?.((ev: any) => {
              if (isApplyingRemoteRef.current) return;
              const model = editor.getModel?.();
              if (!model) return;
              const nextVal = model.getValue();
              pendingLocalValuesRef.current.add(nextVal);
              if (pendingLocalValuesRef.current.size > 200) {
                const oldest = pendingLocalValuesRef.current.values().next().value;
                if (oldest !== undefined) pendingLocalValuesRef.current.delete(oldest);
              }
              const pos = editor.getPosition?.();
              const firstChange =
                Array.isArray(ev?.changes) && ev.changes.length === 1 ? ev.changes[0] : null;
              const delta: BenchmarkTextDelta | undefined = firstChange
                ? {
                    rangeOffset: firstChange.rangeOffset,
                    rangeLength: firstChange.rangeLength,
                    text: firstChange.text,
                  }
                : undefined;
              onChangeRef.current?.(
                nextVal,
                delta,
                pos ? { lineNumber: pos.lineNumber, column: pos.column } : undefined
              );
            });

            editor.onDidChangeCursorPosition?.((ev: any) => {
              if (isApplyingRemoteRef.current || !ev?.position) return;
              onCursorRef.current?.({
                lineNumber: ev.position.lineNumber,
                column: ev.position.column,
              });
            });
          }
        }}
        options={{
          readOnly,
          domReadOnly: readOnly,
          minimap: { enabled: false },
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
          fontLigatures: true,
          fontSize: 13,
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          cursorSmoothCaretAnimation: 'on',
          cursorBlinking: 'smooth',
          fastScrollSensitivity: 7,
          renderLineHighlight: readOnly ? 'none' : 'line',
          renderValidationDecorations: readOnly ? 'off' : 'editable',
          automaticLayout: true,
        }}
      />
    );
  },
  (prev, next) =>
    prev.value === next.value &&
    prev.language === next.language &&
    prev.theme === next.theme &&
    prev.readOnly === next.readOnly &&
    prev.participantId === next.participantId &&
    prev.participantColor === next.participantColor &&
    prev.collabClient === next.collabClient
);
BenchmarkPaneEditor.displayName = 'BenchmarkPaneEditor';

export const BenchmarkWorkspace: React.FC<BenchmarkWorkspaceProps> = ({
  initialCode,
  initialLanguage,
  initialFileName,
  isDarkMode = true,
  onToggleDarkMode,
  roomId: propRoomId = null,
  onCodeChange,
  onRoomChange,
  onExitBenchmark,
  hasWorkspaceFiles = true,
  onCreateFirstFile,
}) => {
  // Solo mode state
  const [leftPane, setLeftPane] = useState<SoloPaneState>({
    code: initialCode,
    language: initialLanguage,
    fileName: initialFileName,
  });
  const [rightPane, setRightPane] = useState<SoloPaneState>({
    code: '',
    language: initialLanguage,
    fileName: `optimized_${initialFileName}`,
  });

  // Sync leftPane/rightPane only when external props genuinely change
  const lastEmittedCodeRef = useRef<string | null>(null);
  const prevInitialPropsRef = useRef({
    code: initialCode,
    language: initialLanguage,
    fileName: initialFileName,
  });

  useEffect(() => {
    const prev = prevInitialPropsRef.current;
    const codeChanged = initialCode !== prev.code;
    const languageChanged = initialLanguage !== prev.language;
    const fileNameChanged = initialFileName !== prev.fileName;

    if (!codeChanged && !languageChanged && !fileNameChanged) {
      return;
    }

    prevInitialPropsRef.current = {
      code: initialCode,
      language: initialLanguage,
      fileName: initialFileName,
    };

    const isExternalCodeChange = codeChanged && initialCode !== lastEmittedCodeRef.current;
    if (!isExternalCodeChange && !languageChanged && !fileNameChanged) {
      return;
    }

    if (isExternalCodeChange) {
      localCodeRef.current = initialCode;
    }

    setLeftPane((prevPane) => ({
      ...prevPane,
      ...(isExternalCodeChange || languageChanged || fileNameChanged ? { code: initialCode } : {}),
      ...(languageChanged ? { language: initialLanguage } : {}),
      ...(fileNameChanged ? { fileName: initialFileName } : {}),
    }));

    if (languageChanged || fileNameChanged) {
      setRightPane((prevPane) => ({
        ...prevPane,
        ...(languageChanged ? { language: initialLanguage } : {}),
        ...(fileNameChanged ? { fileName: `optimized_${initialFileName}` } : {}),
      }));
    }

    if (
      activeRoomId &&
      collabClientRef.current &&
      lastEmittedCodeRef.current === null &&
      isExternalCodeChange
    ) {
      void collabClientRef.current.updateLocalPane({
        code: initialCode,
        ...(languageChanged ? { language: initialLanguage } : {}),
        ...(fileNameChanged ? { fileName: initialFileName } : {}),
      });
    }
  }, [initialCode, initialLanguage, initialFileName]);

  // AI Optimize state
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Run & Compare state
  const [isRunningAll, setIsRunningAll] = useState(false);

  // Collab state
  const [activeRoomId, setActiveRoomId] = useState<string | null>(propRoomId || null);
  const [isCollabModalOpen, setIsCollabModalOpen] = useState(false);
  const [displayName, setDisplayName] = useState('Developer');
  const [joinRoomInput, setJoinRoomInput] = useState(propRoomId || '');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [roomSnapshot, setRoomSnapshot] = useState<BenchmarkRoomSnapshot | null>(null);
  const [collabError, setCollabError] = useState<string | null>(null);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [activeCollabClient, setActiveCollabClient] = useState<BenchmarkCollabClient | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const clientIdRef = useRef<string>(getOrCreateTabClientId());
  const colorRef = useRef<string>(
    PARTICIPANT_COLORS[Math.floor(Math.random() * PARTICIPANT_COLORS.length)]
  );
  const collabClientRef = useRef<BenchmarkCollabClient | null>(null);
  const localCodeRef = useRef<string>(leftPane.code);
  const leftLangRef = useRef<string>(leftPane.language);
  const leftFileNameRef = useRef<string>(leftPane.fileName);
  const onCodeChangeRef = useRef(onCodeChange);
  onCodeChangeRef.current = onCodeChange;
  const uiMirrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  leftLangRef.current = leftPane.language;
  leftFileNameRef.current = leftPane.fileName;

  const flushLocalMirror = useCallback(() => {
    if (uiMirrorTimerRef.current) {
      clearTimeout(uiMirrorTimerRef.current);
      uiMirrorTimerRef.current = null;
    }
    const latest = localCodeRef.current;
    setLeftPane((prev) => (prev.code === latest ? prev : { ...prev, code: latest }));
    if (onCodeChangeRef.current && lastEmittedCodeRef.current === latest) {
      onCodeChangeRef.current(latest);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (uiMirrorTimerRef.current) {
        clearTimeout(uiMirrorTimerRef.current);
        uiMirrorTimerRef.current = null;
        if (onCodeChangeRef.current) {
          onCodeChangeRef.current(localCodeRef.current);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (propRoomId !== undefined && propRoomId !== activeRoomId) {
      setActiveRoomId(propRoomId);
      if (propRoomId) setJoinRoomInput(propRoomId);
    }
  }, [propRoomId]);

  useEffect(() => {
    const handleUnload = () => {
      collabClientRef.current?.leaveBeacon();
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  // Join / leave collab room when activeRoomId changes
  useEffect(() => {
    if (!activeRoomId) {
      if (collabClientRef.current) {
        void collabClientRef.current.leave();
        collabClientRef.current = null;
      }
      setActiveCollabClient(null);
      setIsRealtimeConnected(false);
      setRoomSnapshot(null);
      setCollabError(null);
      return;
    }

    let cancelled = false;
    const client = new BenchmarkCollabClient();
    collabClientRef.current = client;
    setActiveCollabClient(client);
    setIsJoiningRoom(true);
    setCollabError(null);

    const unsubscribe = client.subscribe((snap) => {
      if (!cancelled) {
        setRoomSnapshot(snap);
      }
    });
    const unsubscribeTransport = client.subscribeTransport((connected) => {
      if (!cancelled) {
        setIsRealtimeConnected(connected);
      }
    });

    const joinEpoch = Date.now();
    client
      .join(activeRoomId, {
        clientId: clientIdRef.current,
        name: displayName.trim() || 'Developer',
        color: colorRef.current,
        code: localCodeRef.current,
        language: leftPane.language,
        fileName: leftPane.fileName,
        metrics: leftPane.metrics,
        joinedAt: joinEpoch,
      })
      .then((snap) => {
        if (!cancelled) {
          setRoomSnapshot(snap);
          setIsJoiningRoom(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to join benchmark room.';
          setCollabError(msg);
          setIsJoiningRoom(false);
        }
      });

    return () => {
      cancelled = true;
      unsubscribe();
      unsubscribeTransport();
      void client.leave();
      if (collabClientRef.current === client) {
        collabClientRef.current = null;
      }
      setActiveCollabClient((prev) => (prev === client ? null : prev));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId]);

  const handleLocalCodeChange = useCallback(
    (newCode: string, delta?: BenchmarkTextDelta, cursor?: BenchmarkCursor) => {
      localCodeRef.current = newCode;
      lastEmittedCodeRef.current = newCode;

      if (collabClientRef.current) {
        void collabClientRef.current.updateLocalPane({
          code: newCode,
          delta,
          cursor,
          language: leftLangRef.current,
          fileName: leftFileNameRef.current,
        });
      }

      if (!uiMirrorTimerRef.current) {
        uiMirrorTimerRef.current = setTimeout(() => {
          uiMirrorTimerRef.current = null;
          const latest = localCodeRef.current;
          setLeftPane((prev) => (prev.code === latest ? prev : { ...prev, code: latest }));
          if (onCodeChangeRef.current) {
            onCodeChangeRef.current(latest);
          }
        }, 90);
      }
    },
    []
  );

  const handleLocalCursorChange = useCallback((cursor: BenchmarkCursor) => {
    if (collabClientRef.current) {
      collabClientRef.current.sendCursorPosition(cursor, false);
    }
  }, []);

  const handleOptimizeWithAi = async () => {
    flushLocalMirror();
    const currentCode = localCodeRef.current;
    if (isOptimizing || !currentCode.trim()) return;
    setIsOptimizing(true);
    setAiError(null);
    let accumulated = '';

    const safeLang = leftPane.language || 'plaintext';
    const prompt = [
      `Optimize the following ${safeLang} code for time and space complexity while preserving exact behavior and output.`,
      `Return ONLY the optimized ${safeLang} code inside a single fenced \`\`\`${safeLang} code block.`,
      `\`\`\`${safeLang}\n${currentCode}\n\`\`\``,
    ].join('\n\n');

    try {
      await modelCoordinator.streamGenerate({
        action: 'refactor_code',
        manualOverride: CHAT_DEFAULT_MODEL_ID,
        messages: [
          {
            role: 'system',
            content: `You are Cortex AI, an expert performance engineer. Output only optimized ${safeLang} code inside a fenced \`\`\`${safeLang} block.`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        onToken: (token) => {
          accumulated += token;
          const extracted = extractOptimizedCodeFromStream(accumulated);
          setRightPane((prev) => ({
            ...prev,
            code: extracted,
            language: safeLang,
          }));
        },
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI optimization failed.');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleStopOptimize = () => {
    modelCoordinator.cancelGeneration('chat');
    setIsOptimizing(false);
  };

  const executeSinglePane = async (
    code: string,
    language: string,
    fileName: string
  ): Promise<BenchmarkPaneMetrics> => {
    const start = performance.now();
    const complexity = analyzeCodeComplexity(code, language);
    try {
      const res = await executeInCloudSandbox({
        language,
        files: [
          {
            id: `bench-${fileName}`,
            name: fileName,
            path: `/${fileName}`,
            content: code,
            isFolder: false,
          },
        ],
        entrypoint: fileName,
        stdin: '',
      });
      const elapsedMs = Math.round(performance.now() - start);
      const isSuccess = res.status === 'success';
      return {
        executionTimeMs: typeof res.executionTimeMs === 'number' ? res.executionTimeMs : elapsedMs,
        timeComplexity: complexity.timeComplexity,
        spaceComplexity: complexity.spaceComplexity,
        timeScore: complexity.timeScore,
        spaceScore: complexity.spaceScore,
        status: isSuccess ? 'success' : 'error',
        stdout: res.stdout || '',
        stderr: isSuccess ? res.stderr || '' : res.stderr || res.compileOutput || 'Execution failed',
      };
    } catch (err) {
      return {
        executionTimeMs: Math.round(performance.now() - start),
        timeComplexity: complexity.timeComplexity,
        spaceComplexity: complexity.spaceComplexity,
        timeScore: complexity.timeScore,
        spaceScore: complexity.spaceScore,
        status: 'error',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Execution error',
      };
    }
  };

  const handleRunCompareAll = async () => {
    if (isRunningAll) return;
    flushLocalMirror();
    const latestLocalCode = localCodeRef.current;
    setIsRunningAll(true);

    try {
      if (activeRoomId && roomSnapshot) {
        const updatedMetrics = new Map<string, BenchmarkPaneMetrics>();
        await Promise.all(
          roomSnapshot.participants.map(async (p) => {
            const isLocal = p.clientId === clientIdRef.current;
            const codeToRun = isLocal ? latestLocalCode : p.code;
            const langToRun = isLocal ? leftPane.language : p.language;
            const fileNameToRun = isLocal ? leftPane.fileName : p.fileName;
            if (!codeToRun.trim()) return;
            if (isLocal) {
              setLeftPane((prev) => ({ ...prev, metrics: { ...prev.metrics, status: 'running' } }));
            }
            const metrics = await executeSinglePane(codeToRun, langToRun, fileNameToRun);
            updatedMetrics.set(p.clientId, metrics);
            if (isLocal) {
              setLeftPane((prev) => ({ ...prev, metrics }));
              if (collabClientRef.current) {
                await collabClientRef.current.updateLocalPane({
                  code: latestLocalCode,
                  language: leftPane.language,
                  fileName: leftPane.fileName,
                  metrics,
                });
              }
            }
          })
        );
        setRoomSnapshot((prev) =>
          prev
            ? {
                ...prev,
                participants: prev.participants.map((p) => {
                  const isLocal = p.clientId === clientIdRef.current;
                  return updatedMetrics.has(p.clientId)
                    ? {
                        ...p,
                        ...(isLocal
                          ? {
                              code: latestLocalCode,
                              language: leftPane.language,
                              fileName: leftPane.fileName,
                            }
                          : {}),
                        metrics: updatedMetrics.get(p.clientId),
                      }
                    : p;
                }),
              }
            : prev
        );
      } else {
        const tasks: Array<Promise<void>> = [];
        if (latestLocalCode.trim()) {
          setLeftPane((prev) => ({ ...prev, metrics: { ...prev.metrics, status: 'running' } }));
          tasks.push(
            executeSinglePane(latestLocalCode, leftPane.language, leftPane.fileName).then((m) => {
              setLeftPane((prev) => ({ ...prev, metrics: m }));
            })
          );
        }
        if (rightPane.code.trim()) {
          setRightPane((prev) => ({ ...prev, metrics: { ...prev.metrics, status: 'running' } }));
          tasks.push(
            executeSinglePane(rightPane.code, rightPane.language, rightPane.fileName).then((m) => {
              setRightPane((prev) => ({ ...prev, metrics: m }));
            })
          );
        }
        await Promise.all(tasks);
      }
    } finally {
      setIsRunningAll(false);
    }
  };

  const handleStartOrJoinRoom = (targetId?: string) => {
    const chosen = (targetId || joinRoomInput).trim() || generateRoomId();
    setJoinRoomInput(chosen);
    setActiveRoomId(chosen);
    if (onRoomChange) onRoomChange(chosen);
  };

  const handleLeaveRoom = () => {
    setActiveRoomId(null);
    if (onRoomChange) onRoomChange(null);
    setIsCollabModalOpen(false);
  };

  const inviteUrl = useMemo(() => {
    const id = activeRoomId || joinRoomInput.trim();
    if (!id || typeof window === 'undefined') return '';
    return buildBenchmarkInviteUrl(window.location.origin, id);
  }, [activeRoomId, joinRoomInput]);

  const handleCopyInvite = () => {
    if (!inviteUrl || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(inviteUrl)
      .then(() => {
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 1800);
      })
      .catch(() => {});
  };

  // Compute panes to render
  const isCollabActive = Boolean(activeRoomId);
  const participants: BenchmarkParticipant[] = roomSnapshot?.participants || [];
  const orderedParticipants = useMemo(() => {
    const localParticipant = participants.find((p) => p.clientId === clientIdRef.current);
    const remoteParticipants = participants.filter((p) => p.clientId !== clientIdRef.current);
    return localParticipant ? [localParticipant, ...remoteParticipants] : participants;
  }, [participants]);
  const connectedCount = participants.length;

  // Determine fastest successful pane key
  const fastestKey = useMemo(() => {
    const candidates: Array<{ key: string; ms: number }> = [];
    if (isCollabActive) {
      for (const p of participants) {
        if (p.metrics?.status === 'success' && typeof p.metrics.executionTimeMs === 'number') {
          candidates.push({ key: p.clientId, ms: p.metrics.executionTimeMs });
        }
      }
    } else {
      if (leftPane.metrics?.status === 'success' && typeof leftPane.metrics.executionTimeMs === 'number') {
        candidates.push({ key: 'left', ms: leftPane.metrics.executionTimeMs });
      }
      if (rightPane.metrics?.status === 'success' && typeof rightPane.metrics.executionTimeMs === 'number') {
        candidates.push({ key: 'right', ms: rightPane.metrics.executionTimeMs });
      }
    }
    if (candidates.length < 2) return null;
    candidates.sort((a, b) => a.ms - b.ms);
    return candidates[0].key;
  }, [isCollabActive, participants, leftPane.metrics, rightPane.metrics]);

  const complexitySummary = useMemo(() => {
    const candidates: ComplexityCandidate[] = [];
    if (isCollabActive) {
      for (const p of participants) {
        const isLocal = p.clientId === clientIdRef.current;
        const m = isLocal ? leftPane.metrics || p.metrics : p.metrics;
        candidates.push({
          key: p.clientId,
          label: isLocal ? `${p.name} (You)` : p.name,
          timeComplexity: m?.timeComplexity,
          spaceComplexity: m?.spaceComplexity,
          timeScore: m?.timeScore,
          spaceScore: m?.spaceScore,
          executionTimeMs: m?.executionTimeMs,
          status: m?.status,
        });
      }
    } else {
      if (leftPane.metrics) {
        candidates.push({
          key: 'left',
          label: 'Your Code',
          timeComplexity: leftPane.metrics.timeComplexity,
          spaceComplexity: leftPane.metrics.spaceComplexity,
          timeScore: leftPane.metrics.timeScore,
          spaceScore: leftPane.metrics.spaceScore,
          executionTimeMs: leftPane.metrics.executionTimeMs,
          status: leftPane.metrics.status,
        });
      }
      if (rightPane.metrics) {
        candidates.push({
          key: 'right',
          label: 'Comparison / AI Optimized',
          timeComplexity: rightPane.metrics.timeComplexity,
          spaceComplexity: rightPane.metrics.spaceComplexity,
          timeScore: rightPane.metrics.timeScore,
          spaceScore: rightPane.metrics.spaceScore,
          executionTimeMs: rightPane.metrics.executionTimeMs,
          status: rightPane.metrics.status,
        });
      }
    }
    return findLowestComplexityPanels(candidates);
  }, [isCollabActive, participants, leftPane.metrics, rightPane.metrics]);

  const gridClass = isCollabActive
    ? getBenchmarkGridClass(Math.max(2, participants.length))
    : getBenchmarkGridClass(2);

  const renderMetricsBar = (
    metrics: BenchmarkPaneMetrics | undefined,
    isFastest: boolean,
    isLeastTime = false,
    isLeastSpace = false
  ) => {
    if (!metrics) return null;
    return (
      <div
        className={`border-t px-3 py-2 text-[11px] font-mono space-y-1 shrink-0 ${
          isDarkMode ? 'border-[#1F2028] bg-[#0B0C10]' : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                metrics.status === 'success'
                  ? isDarkMode
                    ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : metrics.status === 'error'
                  ? isDarkMode
                    ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                  : isDarkMode
                  ? 'bg-[#181920] text-[#A1A1AA] border border-[#2B2D38]'
                  : 'bg-zinc-100 text-zinc-600 border border-zinc-300'
              }`}
            >
              {metrics.status || 'idle'}
            </span>
            {typeof metrics.executionTimeMs === 'number' && (
              <span
                className={`flex items-center space-x-1 font-semibold ${
                  isDarkMode ? 'text-[#06B6D4]' : 'text-cyan-700'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>{metrics.executionTimeMs} ms</span>
              </span>
            )}
            {metrics.timeComplexity && (
              <span
                className={`px-1.5 py-0.5 rounded border text-[10px] ${
                  isDarkMode
                    ? 'bg-[#14161D] text-violet-300 border-violet-500/30'
                    : 'bg-violet-50 text-violet-700 border-violet-200'
                }`}
              >
                Time: {metrics.timeComplexity}
              </span>
            )}
            {metrics.spaceComplexity && (
              <span
                className={`px-1.5 py-0.5 rounded border text-[10px] ${
                  isDarkMode
                    ? 'bg-[#14161D] text-sky-300 border-sky-500/30'
                    : 'bg-sky-50 text-sky-700 border-sky-200'
                }`}
              >
                Space: {metrics.spaceComplexity}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isFastest && (
              <span
                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                  isDarkMode
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-amber-50 text-amber-700 border-amber-300'
                }`}
              >
                <Trophy className="w-3 h-3" />
                <span>Fastest</span>
              </span>
            )}
            {isLeastTime && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                  isDarkMode
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                }`}
              >
                Least Time
              </span>
            )}
            {isLeastSpace && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                  isDarkMode
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'bg-cyan-50 text-cyan-700 border-cyan-300'
                }`}
              >
                Least Space
              </span>
            )}
          </div>
        </div>
        {(metrics.stdout || metrics.stderr) && (
          <div
            className={`max-h-20 overflow-y-auto rounded border p-2 text-[11px] whitespace-pre-wrap break-all ${
              isDarkMode ? 'bg-[#07080A] border-[#1E2028]' : 'bg-white border-zinc-200'
            }`}
          >
            {metrics.stdout && (
              <div className={isDarkMode ? 'text-zinc-200' : 'text-zinc-800'}>{metrics.stdout}</div>
            )}
            {metrics.stderr && (
              <div className={isDarkMode ? 'text-rose-400' : 'text-rose-600'}>{metrics.stderr}</div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-testid="benchmark-workspace"
      className={`h-full w-full flex flex-col overflow-hidden ${
        isDarkMode ? 'bg-[#0A0A0C] text-zinc-100' : 'bg-[#F4F4F6] text-zinc-900'
      }`}
    >
      <style>{`
        @keyframes benchCaretPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.45; }
        }
        .bench-remote-caret {
          display: inline-block;
          width: 2px;
          height: 1.25em;
          margin-left: -1px;
          margin-right: -1px;
          vertical-align: text-bottom;
          pointer-events: none;
          animation: benchCaretPulse 1s ease-in-out infinite;
        }
        .bench-caret-cyan { background-color: #06B6D4; box-shadow: 0 0 6px rgba(6, 182, 212, 0.7); }
        .bench-caret-amber { background-color: #F59E0B; box-shadow: 0 0 6px rgba(245, 158, 11, 0.7); }
        .bench-caret-emerald { background-color: #10B981; box-shadow: 0 0 6px rgba(16, 185, 129, 0.7); }
        .bench-caret-purple { background-color: #A855F7; box-shadow: 0 0 6px rgba(168, 85, 247, 0.7); }
        .bench-caret-sky { background-color: #38bdf8; box-shadow: 0 0 6px rgba(56, 189, 248, 0.7); }
      `}</style>
      {/* Top Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b shrink-0 ${
          isDarkMode ? 'bg-[#111216] border-[#1F2028]' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0">
          <span
            className={`text-xs font-mono font-bold tracking-wide ${
              isDarkMode ? 'text-white' : 'text-zinc-900'
            }`}
          >
            Benchmark Split Workspace
          </span>
          {isCollabActive ? (
            <span
              className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${
                isDarkMode
                  ? 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/30'
                  : 'bg-cyan-50 text-cyan-700 border-cyan-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isRealtimeConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
                title={isRealtimeConnected ? 'Live Edge WebSocket connected' : 'Sync active'}
              />
              <Users className="w-3 h-3" />
              <span>
                Room: {activeRoomId} ({connectedCount} / {MAX_BENCHMARK_PARTICIPANTS} Connected)
              </span>
            </span>
          ) : (
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                isDarkMode
                  ? 'bg-[#181920] text-[#A1A1AA] border-[#2B2D38]'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-300'
              }`}
            >
              Solo Split
            </span>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            data-testid="benchmark-collab-open-btn"
            onClick={() => setIsCollabModalOpen(true)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded border text-xs font-mono font-semibold transition ${
              isDarkMode
                ? 'bg-[#181920] hover:bg-[#22242D] text-zinc-200 border-[#2B2D38]'
                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
            }`}
          >
            <Users className={`w-3.5 h-3.5 ${isDarkMode ? 'text-[#06B6D4]' : 'text-cyan-700'}`} />
            <span>Collaborate</span>
          </button>

          <button
            data-testid="benchmark-run-compare-btn"
            onClick={handleRunCompareAll}
            disabled={isRunningAll || !hasWorkspaceFiles}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded bg-[#FF9100] hover:bg-[#E08000] text-black text-xs font-mono font-bold transition disabled:opacity-50"
          >
            {isRunningAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>Run &amp; Compare All</span>
          </button>

          {onToggleDarkMode && (
            <button
              type="button"
              data-testid="benchmark-theme-toggle"
              onClick={(e) => onToggleDarkMode(e)}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`h-7 w-7 inline-flex items-center justify-center rounded border transition ${
                isDarkMode
                  ? 'bg-[#181920] hover:bg-[#22242D] text-amber-400 border-[#2B2D38]'
                  : 'bg-zinc-100 hover:bg-zinc-200 text-amber-600 border-zinc-300'
              }`}
            >
              {isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          )}

          {onExitBenchmark && (
            <button
              onClick={onExitBenchmark}
              className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded border text-xs font-mono transition ${
                isDarkMode
                  ? 'bg-[#181920] hover:bg-[#22242D] text-zinc-400 hover:text-white border-[#2B2D38]'
                  : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 border-zinc-300'
              }`}
              title="Exit Benchmark Workspace"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
          )}
        </div>
      </div>

      {/* Collab Error / Room Full Banner */}
      {collabError && (
        <div
          className={`px-4 py-2 border-b text-xs font-mono flex items-center justify-between ${
            isDarkMode
              ? 'bg-rose-950/60 border-rose-800/50 text-rose-300'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <div className="flex items-center space-x-2">
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${isDarkMode ? 'text-rose-400' : 'text-rose-600'}`}
            />
            <span>{collabError}</span>
          </div>
          <button
            onClick={handleLeaveRoom}
            className={`px-2 py-0.5 rounded text-[11px] ${
              isDarkMode
                ? 'bg-rose-900/50 hover:bg-rose-800/60 text-white'
                : 'bg-rose-100 hover:bg-rose-200 text-rose-800'
            }`}
          >
            Return to Solo
          </button>
        </div>
      )}

      {/* Complexity Winner Summary Banner */}
      {(complexitySummary.leastTimeKey || complexitySummary.leastSpaceKey) && (
        <div
          data-testid="benchmark-complexity-summary"
          className={`px-4 py-1.5 border-b flex flex-wrap items-center gap-x-6 gap-y-1 text-[11px] font-mono shrink-0 ${
            isDarkMode
              ? 'bg-[#101218] border-[#1F2028] text-zinc-300'
              : 'bg-zinc-50 border-zinc-200 text-zinc-700'
          }`}
        >
          {complexitySummary.leastTimeKey && (
            <div className="flex items-center space-x-1.5">
              <Trophy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className={isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-500'}>
                Least Time Complexity:
              </span>
              <span className="font-bold text-emerald-400">
                {complexitySummary.leastTimeLabel} ({complexitySummary.leastTimeComplexity})
              </span>
            </div>
          )}
          {complexitySummary.leastSpaceKey && (
            <div className="flex items-center space-x-1.5">
              <Trophy className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className={isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-500'}>
                Least Space Complexity:
              </span>
              <span className="font-bold text-cyan-400">
                {complexitySummary.leastSpaceLabel} ({complexitySummary.leastSpaceComplexity})
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main Split Grid */}
      <div
        className={`flex-1 min-h-0 grid ${gridClass} gap-px overflow-hidden ${
          isDarkMode ? 'bg-[#1F2028]' : 'bg-zinc-200'
        }`}
      >
        {isCollabActive ? (
          <>
            {(orderedParticipants.length > 0
              ? orderedParticipants
              : [
                  {
                    clientId: clientIdRef.current,
                    name: displayName,
                    color: colorRef.current,
                    code: leftPane.code,
                    language: leftPane.language,
                    fileName: leftPane.fileName,
                    metrics: leftPane.metrics,
                    joinedAt: Date.now(),
                    updatedAt: Date.now(),
                  },
                ]
            ).map((p) => {
              const isLocal = p.clientId === clientIdRef.current;
              const paneCode = isLocal ? leftPane.code : p.code;
              const paneLang = isLocal ? leftPane.language : p.language;
              const paneMetrics = isLocal ? leftPane.metrics || p.metrics : p.metrics;

              return (
                <div
                  key={p.clientId}
                  className={`flex flex-col min-w-0 min-h-0 overflow-hidden ${
                    isDarkMode ? 'bg-[#0D0E12]' : 'bg-white'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between px-3 py-2 border-b text-xs font-mono shrink-0 ${
                      isDarkMode
                        ? 'bg-[#13141A] border-[#1F2028]'
                        : 'bg-zinc-50 border-zinc-200'
                    }`}
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.color || '#06B6D4' }}
                      />
                      <span
                        className={`font-bold truncate ${
                          isDarkMode ? 'text-white' : 'text-zinc-900'
                        }`}
                      >
                        {p.name} {isLocal ? '(You)' : ''}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] ${
                          isDarkMode
                            ? 'bg-[#181920] text-[#A1A1AA] border-[#2B2D38]'
                            : 'bg-zinc-100 text-zinc-600 border-zinc-300'
                        }`}
                      >
                        {paneLang}
                      </span>
                    </div>
                    {!isLocal && (
                      <div className="flex items-center gap-2 shrink-0">
                        <RemoteTypingIndicator
                          collabClient={activeCollabClient}
                          participantId={p.clientId}
                          color={p.color || '#06B6D4'}
                        />
                        <span
                          className={`text-[10px] ${
                            isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'
                          }`}
                        >
                          Read-Only
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-h-0">
                    <BenchmarkPaneEditor
                      language={toMonacoLang(paneLang)}
                      theme={isDarkMode ? 'vs-dark' : 'light'}
                      value={paneCode}
                      readOnly={!isLocal}
                      participantId={p.clientId}
                      participantColor={p.color || '#06B6D4'}
                      collabClient={activeCollabClient}
                      onChange={isLocal ? handleLocalCodeChange : undefined}
                      onCursorChange={isLocal ? handleLocalCursorChange : undefined}
                    />
                  </div>
                  {renderMetricsBar(
                    paneMetrics,
                    fastestKey === p.clientId,
                    complexitySummary.leastTimeKey === p.clientId,
                    complexitySummary.leastSpaceKey === p.clientId
                  )}
                </div>
              );
            })}

            {/* If only 1 participant is connected, render waiting Pane 2 with Invite CTA */}
            {participants.length <= 1 && (
              <div
                className={`flex flex-col min-w-0 min-h-0 overflow-hidden ${
                  isDarkMode ? 'bg-[#0D0E12]' : 'bg-white'
                }`}
              >
                <div
                  className={`flex items-center justify-between px-3 py-2 border-b text-xs font-mono shrink-0 ${
                    isDarkMode
                      ? 'bg-[#13141A] border-[#1F2028]'
                      : 'bg-zinc-50 border-zinc-200'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
                    }`}
                  >
                    Waiting for Participants (1 / {MAX_BENCHMARK_PARTICIPANTS})
                  </span>
                </div>
                {isJoiningRoom ? (
                  <div className="flex-1 min-h-0">
                    <EditorSkeleton isDarkMode={isDarkMode} />
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                    <Users
                      className={`w-10 h-10 ${
                        isDarkMode ? 'text-[#06B6D4]/50' : 'text-cyan-600/50'
                      }`}
                    />
                    <p
                      className={`text-xs font-mono max-w-xs ${
                        isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
                      }`}
                    >
                      Share your room invite link so up to 4 developers can code and benchmark side by side.
                    </p>
                    <button
                      onClick={() => setIsCollabModalOpen(true)}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded bg-[#06B6D4] hover:bg-[#0891B2] text-black text-xs font-mono font-bold transition"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Invite Collaborators</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Solo Pane 1: Your Code */}
            <div
              className={`flex flex-col min-w-0 min-h-0 overflow-hidden ${
                isDarkMode ? 'bg-[#0D0E12]' : 'bg-white'
              }`}
            >
              <div
                className={`flex items-center justify-between px-3 py-2 border-b text-xs font-mono shrink-0 ${
                  isDarkMode
                    ? 'bg-[#13141A] border-[#1F2028]'
                    : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <span
                    className={`font-bold truncate ${
                      isDarkMode ? 'text-white' : 'text-zinc-900'
                    }`}
                  >
                    Your Code
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] ${
                      isDarkMode
                        ? 'bg-[#181920] text-[#06B6D4] border-[#2B2D38]'
                        : 'bg-cyan-50 text-cyan-700 border-cyan-200'
                    }`}
                  >
                    {leftPane.fileName}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] ${
                      isDarkMode
                        ? 'bg-[#181920] text-[#A1A1AA] border-[#2B2D38]'
                        : 'bg-zinc-100 text-zinc-600 border-zinc-300'
                    }`}
                  >
                    {leftPane.language}
                  </span>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                {hasWorkspaceFiles ? (
                  <BenchmarkPaneEditor
                    language={toMonacoLang(leftPane.language)}
                    theme={isDarkMode ? 'vs-dark' : 'light'}
                    value={leftPane.code}
                    readOnly={false}
                    onChange={handleLocalCodeChange}
                  />
                ) : (
                  <div
                    data-testid="benchmark-empty-file-state"
                    className={`h-full flex flex-col items-center justify-center p-6 text-center gap-3 ${
                      isDarkMode ? 'bg-[#0C0C0E]' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                        isDarkMode
                          ? 'bg-[#181920] border-[#20222A] text-[#FF9100]'
                          : 'bg-amber-50 border-amber-200 text-amber-600'
                      }`}
                    >
                      <FilePlus className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 max-w-xs">
                      <h2
                        className={`text-[14px] font-heading font-semibold ${
                          isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'
                        }`}
                      >
                        Create your first file
                      </h2>
                      <p
                        className={`text-[12px] font-sans leading-relaxed ${
                          isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-500'
                        }`}
                      >
                        Create a file in your workspace to start coding and benchmarking.
                      </p>
                    </div>
                    {onCreateFirstFile && (
                      <button
                        type="button"
                        data-testid="benchmark-create-first-file-btn"
                        onClick={onCreateFirstFile}
                        className="h-8 px-3.5 rounded-md bg-[#FF9100] hover:bg-[#E68200] text-[#0B0C0E] text-[12px] font-sans font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <FilePlus className="w-3.5 h-3.5" />
                        <span>Create First File</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              {renderMetricsBar(
                leftPane.metrics,
                fastestKey === 'left',
                complexitySummary.leastTimeKey === 'left',
                complexitySummary.leastSpaceKey === 'left'
              )}
            </div>

            {/* Solo Pane 2: Empty / AI Optimized */}
            <div
              className={`flex flex-col min-w-0 min-h-0 overflow-hidden relative ${
                isDarkMode ? 'bg-[#0D0E12]' : 'bg-white'
              }`}
            >
              <div
                className={`flex items-center justify-between gap-2 px-3 py-2 border-b text-xs font-mono shrink-0 ${
                  isDarkMode
                    ? 'bg-[#13141A] border-[#1F2028]'
                    : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <span
                    className={`font-bold truncate ${
                      isDarkMode ? 'text-white' : 'text-zinc-900'
                    }`}
                  >
                    Comparison / AI Optimized
                  </span>
                </div>
                <div className="flex items-center space-x-1.5 shrink-0">
                  {isOptimizing ? (
                    <button
                      data-testid="benchmark-ai-stop-btn"
                      onClick={handleStopOptimize}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-mono font-semibold transition"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <button
                      data-testid="benchmark-ai-optimize-btn"
                      onClick={handleOptimizeWithAi}
                      disabled={!leftPane.code.trim()}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-[#06B6D4] hover:bg-[#0891B2] text-black text-[11px] font-mono font-bold transition disabled:opacity-40"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Optimize with AI (Qwen3.5-2B)</span>
                    </button>
                  )}
                </div>
              </div>

              {aiError && (
                <div
                  className={`px-3 py-1.5 border-b text-[11px] font-mono ${
                    isDarkMode
                      ? 'bg-rose-950/60 border-rose-800/50 text-rose-300'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {aiError}
                </div>
              )}

              <div className="flex-1 min-h-0 relative">
                {!rightPane.code && !isOptimizing ? (
                  <div
                    className={`absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center ${
                      isDarkMode ? 'bg-[#0D0E12]' : 'bg-white'
                    }`}
                  >
                    <Terminal
                      className={`w-9 h-9 mb-3 ${
                        isDarkMode ? 'text-[#06B6D4]/40' : 'text-cyan-600/40'
                      }`}
                    />
                    <h3
                      className={`text-xs font-mono font-bold mb-1 ${
                        isDarkMode ? 'text-white' : 'text-zinc-900'
                      }`}
                    >
                      Choose How to Populate Pane 2
                    </h3>
                    <p
                      className={`text-[11px] font-mono max-w-sm mb-4 ${
                        isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'
                      }`}
                    >
                      Generate an AI-optimized implementation with Qwen3.5-2B or invite up to 3 teammates to benchmark side by side.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        onClick={handleOptimizeWithAi}
                        disabled={!leftPane.code.trim()}
                        className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded bg-[#06B6D4] hover:bg-[#0891B2] text-black text-xs font-mono font-bold transition disabled:opacity-40"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Optimize with AI</span>
                      </button>
                      <button
                        onClick={() => setIsCollabModalOpen(true)}
                        className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded border text-xs font-mono font-semibold transition ${
                          isDarkMode
                            ? 'bg-[#181920] hover:bg-[#22242D] text-white border-[#2B2D38]'
                            : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
                        }`}
                      >
                        <Users
                          className={`w-3.5 h-3.5 ${
                            isDarkMode ? 'text-[#06B6D4]' : 'text-cyan-700'
                          }`}
                        />
                        <span>Collaborate</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <Editor
                    height="100%"
                    language={toMonacoLang(rightPane.language)}
                    theme={isDarkMode ? 'vs-dark' : 'light'}
                    value={rightPane.code}
                    onChange={(val) =>
                      setRightPane((prev) => ({ ...prev, code: val ?? '' }))
                    }
                    options={{
                      minimap: { enabled: false },
                      fontSize: 13,
                      wordWrap: 'on',
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                    }}
                  />
                )}
              </div>
              {renderMetricsBar(
                rightPane.metrics,
                fastestKey === 'right',
                complexitySummary.leastTimeKey === 'right',
                complexitySummary.leastSpaceKey === 'right'
              )}
            </div>
          </>
        )}
      </div>

      {/* Collaborate Modal */}
      {isCollabModalOpen && (
        <div
          data-testid="benchmark-collab-modal"
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
            isDarkMode ? 'bg-black/70' : 'bg-black/40'
          }`}
        >
          <div
            className={`w-full max-w-md rounded-xl border p-5 shadow-2xl space-y-4 font-mono text-xs ${
              isDarkMode
                ? 'border-[#2B2D38] bg-[#12131A] text-zinc-100'
                : 'border-zinc-200 bg-white text-zinc-900'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b pb-3 ${
                isDarkMode ? 'border-[#1F2028]' : 'border-zinc-200'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Users
                  className={`w-4 h-4 ${isDarkMode ? 'text-[#06B6D4]' : 'text-cyan-700'}`}
                />
                <span
                  className={`text-sm font-bold ${
                    isDarkMode ? 'text-white' : 'text-zinc-900'
                  }`}
                >
                  Benchmark Collaboration
                </span>
              </div>
              <button
                onClick={() => setIsCollabModalOpen(false)}
                className={`p-1 ${
                  isDarkMode
                    ? 'text-[#71717A] hover:text-white'
                    : 'text-zinc-400 hover:text-zinc-900'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  className={`block text-[11px] mb-1 ${
                    isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
                  }`}
                >
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={`w-full px-3 py-2 rounded border text-xs focus:outline-none ${
                    isDarkMode
                      ? 'bg-[#0A0B0E] border-[#2B2D38] text-white focus:border-[#06B6D4]'
                      : 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-cyan-600'
                  }`}
                  placeholder="Your name"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] mb-1 ${
                    isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
                  }`}
                >
                  Room ID
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={joinRoomInput}
                    onChange={(e) => setJoinRoomInput(e.target.value)}
                    className={`flex-1 px-3 py-2 rounded border text-xs focus:outline-none ${
                      isDarkMode
                        ? 'bg-[#0A0B0E] border-[#2B2D38] text-white focus:border-[#06B6D4]'
                        : 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-cyan-600'
                    }`}
                    placeholder="e.g. bench-abc123"
                  />
                  <button
                    onClick={() => handleStartOrJoinRoom(generateRoomId())}
                    className={`px-2.5 py-2 rounded border text-[11px] font-semibold whitespace-nowrap ${
                      isDarkMode
                        ? 'bg-[#181920] hover:bg-[#22242D] text-[#06B6D4] border-[#2B2D38]'
                        : 'bg-zinc-100 hover:bg-zinc-200 text-cyan-700 border-zinc-300'
                    }`}
                  >
                    New Room
                  </button>
                  <button
                    onClick={() => handleStartOrJoinRoom(joinRoomInput)}
                    className="px-3 py-2 rounded bg-[#06B6D4] hover:bg-[#0891B2] text-black font-bold text-[11px] whitespace-nowrap"
                  >
                    Join
                  </button>
                </div>
              </div>

              {inviteUrl && (
                <div>
                  <label
                    className={`block text-[11px] mb-1 ${
                      isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
                    }`}
                  >
                    Invite Link
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={inviteUrl}
                      className={`flex-1 px-3 py-2 rounded border text-[11px] ${
                        isDarkMode
                          ? 'bg-[#0A0B0E] border-[#2B2D38] text-[#A1A1AA]'
                          : 'bg-zinc-50 border-zinc-300 text-zinc-600'
                      }`}
                    />
                    <button
                      onClick={handleCopyInvite}
                      className={`inline-flex items-center space-x-1 px-3 py-2 rounded border text-[11px] ${
                        isDarkMode
                          ? 'bg-[#181920] hover:bg-[#22242D] text-white border-[#2B2D38]'
                          : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
                      }`}
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {activeRoomId && (
                <div
                  className={`rounded-lg border p-3 space-y-2 ${
                    isDarkMode
                      ? 'border-[#1F2028] bg-[#0A0B0E]'
                      : 'border-zinc-200 bg-zinc-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className={`font-semibold ${
                        isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
                      }`}
                    >
                      Participants
                    </span>
                    <span
                      className={`font-bold ${
                        isDarkMode ? 'text-[#06B6D4]' : 'text-cyan-700'
                      }`}
                    >
                      {connectedCount} / {MAX_BENCHMARK_PARTICIPANTS} Connected
                    </span>
                  </div>
                  <div className="space-y-1">
                    {participants.map((p) => (
                      <div
                        key={p.clientId}
                        className="flex items-center justify-between text-[11px] py-1"
                      >
                        <div className="flex items-center space-x-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className={isDarkMode ? 'text-white' : 'text-zinc-900'}>
                            {p.name} {p.clientId === clientIdRef.current ? '(You)' : ''}
                          </span>
                        </div>
                        <span className={isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}>
                          {p.language}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div
              className={`flex items-center justify-end space-x-2 pt-2 border-t ${
                isDarkMode ? 'border-[#1F2028]' : 'border-zinc-200'
              }`}
            >
              {activeRoomId && (
                <button
                  onClick={handleLeaveRoom}
                  className={`px-3 py-1.5 rounded border text-xs font-semibold ${
                    isDarkMode
                      ? 'bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border-rose-800/50'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                  }`}
                >
                  Leave Room
                </button>
              )}
              <button
                onClick={() => setIsCollabModalOpen(false)}
                className={`px-3 py-1.5 rounded border text-xs font-semibold ${
                  isDarkMode
                    ? 'bg-[#181920] hover:bg-[#22242D] text-white border-[#2B2D38]'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
