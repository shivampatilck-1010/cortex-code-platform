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
} from 'lucide-react';
import {
  MAX_BENCHMARK_PARTICIPANTS,
  BenchmarkPaneMetrics,
  BenchmarkParticipant,
  BenchmarkRoomSnapshot,
  buildBenchmarkInviteUrl,
  getBenchmarkGridClass,
  extractOptimizedCodeFromStream,
  BenchmarkCollabClient,
} from '@/lib/benchmark/benchmark-collab';
import { modelCoordinator } from '@/lib/ai/model-coordinator';
import { CHAT_DEFAULT_MODEL_ID } from '@/lib/ai/model-registry';
import { getLanguageConfig } from '@/config/languages';

export interface BenchmarkWorkspaceProps {
  initialCode: string;
  initialLanguage: string;
  initialFileName: string;
  isDarkMode?: boolean;
  roomId?: string | null;
  onCodeChange?: (code: string) => void;
  onRoomChange?: (roomId: string | null) => void;
  onExitBenchmark?: () => void;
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

function toMonacoLang(langId: string): string {
  const cfg = getLanguageConfig(langId);
  return cfg?.monacoLang || langId || 'plaintext';
}

export const BenchmarkWorkspace: React.FC<BenchmarkWorkspaceProps> = ({
  initialCode,
  initialLanguage,
  initialFileName,
  isDarkMode = true,
  roomId: propRoomId = null,
  onCodeChange,
  onRoomChange,
  onExitBenchmark,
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

  // Sync leftPane when external initialCode/language changes in solo mode
  useEffect(() => {
    setLeftPane((prev) => ({
      ...prev,
      code: initialCode,
      language: initialLanguage,
      fileName: initialFileName,
    }));
    setRightPane((prev) => ({
      ...prev,
      language: initialLanguage,
      fileName: `optimized_${initialFileName}`,
    }));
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

  const clientIdRef = useRef<string>(generateClientId());
  const colorRef = useRef<string>(
    PARTICIPANT_COLORS[Math.floor(Math.random() * PARTICIPANT_COLORS.length)]
  );
  const collabClientRef = useRef<BenchmarkCollabClient | null>(null);

  useEffect(() => {
    if (propRoomId !== undefined && propRoomId !== activeRoomId) {
      setActiveRoomId(propRoomId);
      if (propRoomId) setJoinRoomInput(propRoomId);
    }
  }, [propRoomId]);

  // Join / leave collab room when activeRoomId changes
  useEffect(() => {
    if (!activeRoomId) {
      if (collabClientRef.current) {
        void collabClientRef.current.leave();
        collabClientRef.current = null;
      }
      setRoomSnapshot(null);
      setCollabError(null);
      return;
    }

    let cancelled = false;
    const client = new BenchmarkCollabClient(2000);
    collabClientRef.current = client;
    setIsJoiningRoom(true);
    setCollabError(null);

    const unsubscribe = client.subscribe((snap) => {
      if (!cancelled) {
        setRoomSnapshot(snap);
      }
    });

    client
      .join(activeRoomId, {
        clientId: clientIdRef.current,
        name: displayName.trim() || 'Developer',
        color: colorRef.current,
        code: leftPane.code,
        language: leftPane.language,
        fileName: leftPane.fileName,
        metrics: leftPane.metrics,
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
      void client.leave();
      if (collabClientRef.current === client) {
        collabClientRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId]);

  const handleLocalCodeChange = useCallback(
    (newCode: string) => {
      setLeftPane((prev) => ({ ...prev, code: newCode }));
      if (onCodeChange) {
        onCodeChange(newCode);
      }
      if (activeRoomId && collabClientRef.current) {
        void collabClientRef.current.updateLocalPane({
          code: newCode,
          language: leftPane.language,
          fileName: leftPane.fileName,
        });
      }
    },
    [onCodeChange, activeRoomId, leftPane.language, leftPane.fileName]
  );

  const handleOptimizeWithAi = async () => {
    if (isOptimizing || !leftPane.code.trim()) return;
    setIsOptimizing(true);
    setAiError(null);
    let accumulated = '';

    const safeLang = leftPane.language || 'plaintext';
    const prompt = [
      `Optimize the following ${safeLang} code for time and space complexity while preserving exact behavior and output.`,
      `Return ONLY the optimized ${safeLang} code inside a single fenced \`\`\`${safeLang} code block.`,
      `\`\`\`${safeLang}\n${leftPane.code}\n\`\`\``,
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
    try {
      const res = await fetch('/api/v1/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          files: [{ name: fileName, path: `/${fileName}`, content: code }],
          entrypoint: fileName,
          stdin: '',
        }),
      });
      const elapsedMs = Math.round(performance.now() - start);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status === 'compile_error' || data.status === 'runtime_error' || data.status === 'system_error') {
        return {
          executionTimeMs: typeof data.executionTimeMs === 'number' ? data.executionTimeMs : elapsedMs,
          status: 'error',
          stdout: data.stdout || '',
          stderr: data.stderr || data.error || `Execution failed (${res.status})`,
        };
      }
      return {
        executionTimeMs: typeof data.executionTimeMs === 'number' ? data.executionTimeMs : elapsedMs,
        status: 'success',
        stdout: data.stdout || '',
        stderr: data.stderr || '',
      };
    } catch (err) {
      return {
        executionTimeMs: Math.round(performance.now() - start),
        status: 'error',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Network error during execution',
      };
    }
  };

  const handleRunCompareAll = async () => {
    if (isRunningAll) return;
    setIsRunningAll(true);

    try {
      if (activeRoomId && roomSnapshot) {
        const updatedMetrics = new Map<string, BenchmarkPaneMetrics>();
        await Promise.all(
          roomSnapshot.participants.map(async (p) => {
            if (!p.code.trim()) return;
            const metrics = await executeSinglePane(p.code, p.language, p.fileName);
            updatedMetrics.set(p.clientId, metrics);
            if (p.clientId === clientIdRef.current && collabClientRef.current) {
              setLeftPane((prev) => ({ ...prev, metrics }));
              await collabClientRef.current.updateLocalPane({ metrics });
            }
          })
        );
        setRoomSnapshot((prev) =>
          prev
            ? {
                ...prev,
                participants: prev.participants.map((p) =>
                  updatedMetrics.has(p.clientId)
                    ? { ...p, metrics: updatedMetrics.get(p.clientId) }
                    : p
                ),
              }
            : prev
        );
      } else {
        const tasks: Array<Promise<void>> = [];
        if (leftPane.code.trim()) {
          setLeftPane((prev) => ({ ...prev, metrics: { ...prev.metrics, status: 'running' } }));
          tasks.push(
            executeSinglePane(leftPane.code, leftPane.language, leftPane.fileName).then((m) => {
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
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1800);
    });
  };

  // Compute panes to render
  const isCollabActive = Boolean(activeRoomId);
  const participants: BenchmarkParticipant[] = roomSnapshot?.participants || [];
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

  const gridClass = isCollabActive
    ? getBenchmarkGridClass(Math.max(2, participants.length))
    : getBenchmarkGridClass(2);

  const renderMetricsBar = (metrics: BenchmarkPaneMetrics | undefined, isFastest: boolean) => {
    if (!metrics) return null;
    return (
      <div className="border-t border-[#1F2028] bg-[#0B0C10] px-3 py-2 text-[11px] font-mono space-y-1 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                metrics.status === 'success'
                  ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                  : metrics.status === 'error'
                  ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                  : 'bg-[#181920] text-[#A1A1AA] border border-[#2B2D38]'
              }`}
            >
              {metrics.status || 'idle'}
            </span>
            {typeof metrics.executionTimeMs === 'number' && (
              <span className="flex items-center space-x-1 text-[#06B6D4] font-semibold">
                <Clock className="w-3 h-3" />
                <span>{metrics.executionTimeMs} ms</span>
              </span>
            )}
          </div>
          {isFastest && (
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold uppercase">
              <Trophy className="w-3 h-3" />
              <span>Fastest</span>
            </span>
          )}
        </div>
        {(metrics.stdout || metrics.stderr) && (
          <div className="max-h-20 overflow-y-auto rounded bg-[#07080A] border border-[#1E2028] p-2 text-[11px] whitespace-pre-wrap break-all">
            {metrics.stdout && <div className="text-zinc-200">{metrics.stdout}</div>}
            {metrics.stderr && <div className="text-rose-400">{metrics.stderr}</div>}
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
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#111216] border-b border-[#1F2028] shrink-0">
        <div className="flex items-center space-x-3 min-w-0">
          <span className="text-xs font-mono font-bold text-white tracking-wide">
            Benchmark Split Workspace
          </span>
          {isCollabActive ? (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded bg-[#06B6D4]/15 text-[#06B6D4] border border-[#06B6D4]/30 text-[10px] font-mono font-bold">
              <Users className="w-3 h-3" />
              <span>
                Room: {activeRoomId} ({connectedCount} / {MAX_BENCHMARK_PARTICIPANTS} Connected)
              </span>
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-[#181920] text-[#A1A1AA] border border-[#2B2D38] text-[10px] font-mono">
              Solo Split
            </span>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            data-testid="benchmark-collab-open-btn"
            onClick={() => setIsCollabModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded bg-[#181920] hover:bg-[#22242D] text-zinc-200 border border-[#2B2D38] text-xs font-mono font-semibold transition"
          >
            <Users className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>Collaborate</span>
          </button>

          <button
            data-testid="benchmark-run-compare-btn"
            onClick={handleRunCompareAll}
            disabled={isRunningAll}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded bg-[#FF9100] hover:bg-[#E08000] text-black text-xs font-mono font-bold transition disabled:opacity-50"
          >
            {isRunningAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>Run &amp; Compare All</span>
          </button>

          {onExitBenchmark && (
            <button
              onClick={onExitBenchmark}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded bg-[#181920] hover:bg-[#22242D] text-zinc-400 hover:text-white border border-[#2B2D38] text-xs font-mono transition"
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
        <div className="px-4 py-2 bg-rose-950/60 border-b border-rose-800/50 text-rose-300 text-xs font-mono flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{collabError}</span>
          </div>
          <button
            onClick={handleLeaveRoom}
            className="px-2 py-0.5 rounded bg-rose-900/50 hover:bg-rose-800/60 text-white text-[11px]"
          >
            Return to Solo
          </button>
        </div>
      )}

      {/* Main Split Grid */}
      <div className={`flex-1 min-h-0 grid ${gridClass} gap-px bg-[#1F2028] overflow-hidden`}>
        {isCollabActive ? (
          <>
            {(participants.length > 0
              ? participants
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
                  className="flex flex-col min-w-0 min-h-0 bg-[#0D0E12] overflow-hidden"
                >
                  <div className="flex items-center justify-between px-3 py-2 bg-[#13141A] border-b border-[#1F2028] text-xs font-mono shrink-0">
                    <div className="flex items-center space-x-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.color || '#06B6D4' }}
                      />
                      <span className="font-bold text-white truncate">
                        {p.name} {isLocal ? '(You)' : ''}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#181920] text-[#A1A1AA] border border-[#2B2D38] text-[10px]">
                        {paneLang}
                      </span>
                    </div>
                    {!isLocal && (
                      <span className="text-[10px] text-[#71717A]">Read-Only</span>
                    )}
                  </div>
                  <div className="flex-1 min-h-0">
                    <Editor
                      height="100%"
                      language={toMonacoLang(paneLang)}
                      theme={isDarkMode ? 'vs-dark' : 'light'}
                      value={paneCode}
                      onChange={
                        isLocal ? (val) => handleLocalCodeChange(val ?? '') : undefined
                      }
                      options={{
                        readOnly: !isLocal,
                        minimap: { enabled: false },
                        fontSize: 13,
                        wordWrap: 'on',
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                      }}
                    />
                  </div>
                  {renderMetricsBar(paneMetrics, fastestKey === p.clientId)}
                </div>
              );
            })}

            {/* If only 1 participant is connected, render waiting Pane 2 with Invite CTA */}
            {participants.length <= 1 && (
              <div className="flex flex-col min-w-0 min-h-0 bg-[#0D0E12] overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 bg-[#13141A] border-b border-[#1F2028] text-xs font-mono shrink-0">
                  <span className="font-semibold text-[#A1A1AA]">
                    Waiting for Participants (1 / {MAX_BENCHMARK_PARTICIPANTS})
                  </span>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <Users className="w-10 h-10 text-[#06B6D4]/50" />
                  <p className="text-xs font-mono text-[#A1A1AA] max-w-xs">
                    {isJoiningRoom
                      ? 'Connecting to collaboration room...'
                      : 'Share your room invite link so up to 4 developers can code and benchmark side by side.'}
                  </p>
                  <button
                    onClick={() => setIsCollabModalOpen(true)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded bg-[#06B6D4] hover:bg-[#0891B2] text-black text-xs font-mono font-bold transition"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Invite Collaborators</span>
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Solo Pane 1: Your Code */}
            <div className="flex flex-col min-w-0 min-h-0 bg-[#0D0E12] overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 bg-[#13141A] border-b border-[#1F2028] text-xs font-mono shrink-0">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="font-bold text-white truncate">Your Code</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#181920] text-[#06B6D4] border border-[#2B2D38] text-[10px]">
                    {leftPane.fileName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#181920] text-[#A1A1AA] border border-[#2B2D38] text-[10px]">
                    {leftPane.language}
                  </span>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <Editor
                  height="100%"
                  language={toMonacoLang(leftPane.language)}
                  theme={isDarkMode ? 'vs-dark' : 'light'}
                  value={leftPane.code}
                  onChange={(val) => handleLocalCodeChange(val ?? '')}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 13,
                    wordWrap: 'on',
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </div>
              {renderMetricsBar(leftPane.metrics, fastestKey === 'left')}
            </div>

            {/* Solo Pane 2: Empty / AI Optimized */}
            <div className="flex flex-col min-w-0 min-h-0 bg-[#0D0E12] overflow-hidden relative">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#13141A] border-b border-[#1F2028] text-xs font-mono shrink-0">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="font-bold text-white truncate">Comparison / AI Optimized</span>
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
                <div className="px-3 py-1.5 bg-rose-950/60 border-b border-rose-800/50 text-rose-300 text-[11px] font-mono">
                  {aiError}
                </div>
              )}

              <div className="flex-1 min-h-0 relative">
                {!rightPane.code && !isOptimizing ? (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center bg-[#0D0E12]">
                    <Terminal className="w-9 h-9 text-[#06B6D4]/40 mb-3" />
                    <h3 className="text-xs font-mono font-bold text-white mb-1">
                      Choose How to Populate Pane 2
                    </h3>
                    <p className="text-[11px] font-mono text-[#71717A] max-w-sm mb-4">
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
                        className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded bg-[#181920] hover:bg-[#22242D] text-white border border-[#2B2D38] text-xs font-mono font-semibold transition"
                      >
                        <Users className="w-3.5 h-3.5 text-[#06B6D4]" />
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
              {renderMetricsBar(rightPane.metrics, fastestKey === 'right')}
            </div>
          </>
        )}
      </div>

      {/* Collaborate Modal */}
      {isCollabModalOpen && (
        <div
          data-testid="benchmark-collab-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#2B2D38] bg-[#12131A] p-5 shadow-2xl space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[#1F2028] pb-3">
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4 text-[#06B6D4]" />
                <span className="text-sm font-bold text-white">
                  Benchmark Collaboration
                </span>
              </div>
              <button
                onClick={() => setIsCollabModalOpen(false)}
                className="p-1 text-[#71717A] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-[#A1A1AA] mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#0A0B0E] border border-[#2B2D38] text-white text-xs focus:outline-none focus:border-[#06B6D4]"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#A1A1AA] mb-1">
                  Room ID
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={joinRoomInput}
                    onChange={(e) => setJoinRoomInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded bg-[#0A0B0E] border border-[#2B2D38] text-white text-xs focus:outline-none focus:border-[#06B6D4]"
                    placeholder="e.g. bench-abc123"
                  />
                  <button
                    onClick={() => handleStartOrJoinRoom(generateRoomId())}
                    className="px-2.5 py-2 rounded bg-[#181920] hover:bg-[#22242D] text-[#06B6D4] border border-[#2B2D38] text-[11px] font-semibold whitespace-nowrap"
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
                  <label className="block text-[11px] text-[#A1A1AA] mb-1">
                    Invite Link
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={inviteUrl}
                      className="flex-1 px-3 py-2 rounded bg-[#0A0B0E] border border-[#2B2D38] text-[#A1A1AA] text-[11px]"
                    />
                    <button
                      onClick={handleCopyInvite}
                      className="inline-flex items-center space-x-1 px-3 py-2 rounded bg-[#181920] hover:bg-[#22242D] text-white border border-[#2B2D38] text-[11px]"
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
                <div className="rounded-lg border border-[#1F2028] bg-[#0A0B0E] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#A1A1AA] font-semibold">Participants</span>
                    <span className="text-[#06B6D4] font-bold">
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
                          <span className="text-white">
                            {p.name} {p.clientId === clientIdRef.current ? '(You)' : ''}
                          </span>
                        </div>
                        <span className="text-[#71717A]">{p.language}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[#1F2028]">
              {activeRoomId && (
                <button
                  onClick={handleLeaveRoom}
                  className="px-3 py-1.5 rounded bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-800/50 text-xs font-semibold"
                >
                  Leave Room
                </button>
              )}
              <button
                onClick={() => setIsCollabModalOpen(false)}
                className="px-3 py-1.5 rounded bg-[#181920] hover:bg-[#22242D] text-white border border-[#2B2D38] text-xs font-semibold"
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
