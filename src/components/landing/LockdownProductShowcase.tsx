'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  EyeOff,
  FileText,
  Lock,
  RotateCcw,
  Shield,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useTheme } from './ThemeContext';

interface TelemetryEvent {
  id: string;
  time: string;
  source: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL' | 'SUCCESS';
  message: string;
}

export const LockdownProductShowcase: React.FC = () => {
  const { isDark } = useTheme();
  const [activeSimulation, setActiveSimulation] = useState<
    'none' | 'obs' | 'keyboard' | 'watchdog' | 'network'
  >('none');
  const [offlineBufferCount, setOfflineBufferCount] = useState<number>(0);
  const [telemetryLogs, setTelemetryLogs] = useState<TelemetryEvent[]>([
    {
      id: 'init-1',
      time: '14:20:00',
      source: 'SecurityKernel',
      severity: 'INFO',
      message: 'Win32 Kiosk security daemon initialized in isolated thread.',
    },
    {
      id: 'init-2',
      time: '14:20:01',
      source: 'DisplayAffinity',
      severity: 'INFO',
      message: 'SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE) active.',
    },
    {
      id: 'init-3',
      time: '14:20:02',
      source: 'ProcessWatchdog',
      severity: 'SUCCESS',
      message: 'Process integrity scan clean. Polling cycle at 1,500ms.',
    },
  ]);

  const addLog = (
    source: string,
    severity: 'INFO' | 'WARN' | 'CRITICAL' | 'SUCCESS',
    message: string
  ) => {
    const timeStr = new Date().toTimeString().split(' ')[0];
    setTelemetryLogs((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: timeStr, source, severity, message },
      ...prev.slice(0, 6),
    ]);
  };

  useEffect(() => {
    if (activeSimulation === 'none') return;
    const timer = setTimeout(() => {
      if (activeSimulation === 'network') {
        addLog('StateBuffer', 'SUCCESS', 'Connection restored. Offline buffers synced cleanly.');
        setOfflineBufferCount(0);
      }
      setActiveSimulation('none');
    }, 4500);
    return () => clearTimeout(timer);
  }, [activeSimulation]);

  const handleReset = () => {
    setActiveSimulation('none');
    setOfflineBufferCount(0);
    addLog('SecurityKernel', 'SUCCESS', 'Simulation reset. Integrity status nominal.');
  };

  return (
    <section
      id="cortex-browser"
      className={`border-b py-20 sm:py-24 scroll-mt-32 transition-colors duration-200 ${
        isDark
          ? 'border-white/[0.08] bg-[#0B0C0E] text-zinc-100'
          : 'border-zinc-200/80 bg-[#FAFAFA] text-zinc-950'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 font-mono text-[11px] font-semibold text-emerald-700 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>03 · Cortex Lockdown Browser</span>
            </div>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
              Tamper-Resistant Coding Exams and Proctored Delivery
            </h2>
            <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Built for high-stakes university exams: enforces OS-level screen-capture exclusion,
              system shortcut interception, background process auditing, and 10-second answer
              checkpointing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/lockdown/download"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Installer &amp; Spec</span>
            </Link>
            <Link
              href="/lockdown"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
            >
              <span>Inspect Lockdown Portal</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Interactive Integrity Simulation Console */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-sm dark:border-white/[0.08] dark:bg-[#111216]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200">
                <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Integrity Simulation Console
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Trigger a security vector below to preview kiosk containment behavior
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setActiveSimulation('obs');
                addLog(
                  'DisplayAffinity',
                  'CRITICAL',
                  'External capture attempt detected. Display buffer blanked via WDA_EXCLUDEFROMCAPTURE.'
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                activeSimulation === 'obs'
                  ? 'border-rose-500 bg-rose-50 text-rose-950 dark:bg-rose-500/15 dark:text-rose-200'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/80 dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:bg-white/[0.05]'
              }`}
            >
              <EyeOff className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <div className="mt-2 text-xs font-semibold text-zinc-950 dark:text-white">
                Screen Capture
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                OBS / screen share exclusion
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSimulation('keyboard');
                addLog(
                  'KeyboardHook',
                  'WARN',
                  'WH_KEYBOARD_LL intercepted Alt+Tab and suppressed OS shell switch.'
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                activeSimulation === 'keyboard'
                  ? 'border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/80 dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:bg-white/[0.05]'
              }`}
            >
              <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <div className="mt-2 text-xs font-semibold text-zinc-950 dark:text-white">
                System Hotkey
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Alt+Tab / WinKey interception
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSimulation('watchdog');
                addLog(
                  'ProcessWatchdog',
                  'CRITICAL',
                  'Blocked tool detected on host scan. Audit beacon logged to proctor.'
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                activeSimulation === 'watchdog'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-950 dark:bg-indigo-500/15 dark:text-indigo-200'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/80 dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:bg-white/[0.05]'
              }`}
            >
              <AlertTriangle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <div className="mt-2 text-xs font-semibold text-zinc-950 dark:text-white">
                Process Watchdog
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                1,500ms background audit
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSimulation('network');
                setOfflineBufferCount(3);
                addLog(
                  'StateBuffer',
                  'WARN',
                  'Network dropped. Enqueued 3 exam responses in encrypted local buffer.'
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                activeSimulation === 'network'
                  ? 'border-sky-500 bg-sky-50 text-sky-950 dark:bg-sky-500/15 dark:text-sky-200'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/80 dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:bg-white/[0.05]'
              }`}
            >
              <WifiOff className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <div className="mt-2 text-xs font-semibold text-zinc-950 dark:text-white">
                Network Drop
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                10s ring-buffer checkpoint
              </div>
            </button>
          </div>

          {/* Screen State + Telemetry */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-5 flex min-h-[220px] flex-col justify-between rounded-xl border border-zinc-800 bg-[#0F1117] p-4 text-zinc-100">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 font-mono text-[11px] text-zinc-400">
                <span>Kiosk Integrity State</span>
                <span className="text-emerald-400">Active</span>
              </div>

              <div className="py-6 text-center space-y-2">
                {activeSimulation === 'obs' ? (
                  <>
                    <EyeOff className="mx-auto h-6 w-6 text-rose-400" />
                    <div className="font-mono text-xs font-semibold text-rose-300">
                      Capture Masked (WDA_EXCLUDEFROMCAPTURE)
                    </div>
                    <p className="text-[11.5px] text-zinc-400">
                      External capture receives a blank frame while candidate continues locally.
                    </p>
                  </>
                ) : activeSimulation === 'keyboard' ? (
                  <>
                    <Lock className="mx-auto h-6 w-6 text-amber-400" />
                    <div className="font-mono text-xs font-semibold text-amber-300">
                      OS Task Switch Suppressed
                    </div>
                    <p className="text-[11.5px] text-zinc-400">
                      Low-level hook dropped Alt+Tab and Windows shortcuts cleanly.
                    </p>
                  </>
                ) : activeSimulation === 'watchdog' ? (
                  <>
                    <AlertTriangle className="mx-auto h-6 w-6 text-indigo-400" />
                    <div className="font-mono text-xs font-semibold text-indigo-300">
                      Host Audit Alert Recorded
                    </div>
                    <p className="text-[11.5px] text-zinc-400">
                      Watchdog flagged prohibited process and appended an immutable audit event.
                    </p>
                  </>
                ) : activeSimulation === 'network' ? (
                  <>
                    <WifiOff className="mx-auto h-6 w-6 text-sky-400" />
                    <div className="font-mono text-xs font-semibold text-sky-300">
                      Offline Ring Buffer ({offlineBufferCount} queued)
                    </div>
                    <p className="text-[11.5px] text-zinc-400">
                      Answers remain saved locally and sync automatically once connectivity returns.
                    </p>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
                    <div className="font-mono text-xs font-semibold text-zinc-100">
                      Kiosk Monitor Nominal
                    </div>
                    <p className="text-[11.5px] text-zinc-400">
                      Select any trigger above to test integrity response and audit logging.
                    </p>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-white/[0.08] pt-2 font-mono text-[10.5px] text-zinc-500">
                <span>10s Auto-Save Active</span>
                <span>Zero PII Capture</span>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-7 flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#0B0C10] p-4 font-mono text-xs text-zinc-200">
              <div>
                <div className="mb-3 flex items-center justify-between border-b border-white/[0.08] pb-2 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Signed Audit Log</span>
                  </span>
                  <span>SHA-256 Chain</span>
                </div>

                <div className="space-y-1.5">
                  {telemetryLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-2 rounded border border-white/[0.05] bg-white/[0.02] p-2 text-[11px] leading-snug"
                    >
                      <span className="text-zinc-500 select-none shrink-0">{log.time}</span>
                      <span
                        className={`rounded px-1.5 py-0.2 text-[9.5px] font-semibold shrink-0 ${
                          log.severity === 'CRITICAL'
                            ? 'bg-rose-500/20 text-rose-300'
                            : log.severity === 'WARN'
                              ? 'bg-amber-500/20 text-amber-300'
                              : log.severity === 'SUCCESS'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {log.severity}
                      </span>
                      <span className="text-zinc-300">
                        <strong className="text-zinc-100">{log.source}:</strong> {log.message}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-[11px]">
                <div className="flex items-center gap-4">
                  <Link
                    href="/lockdown/download"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Client Download</span>
                  </Link>
                  <Link
                    href="/lockdown/workspace"
                    className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Candidate Workspace</span>
                  </Link>
                </div>
                <Link
                  href="/lockdown"
                  className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Full Architecture</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
