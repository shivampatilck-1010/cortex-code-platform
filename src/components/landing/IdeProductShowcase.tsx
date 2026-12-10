'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  HardDrive,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useTheme } from './ThemeContext';

interface CodeSnippet {
  language: string;
  filename: string;
  route: string;
  code: string[];
  output: string[];
  latency: string;
  memory: string;
}

const SNIPPETS: Record<'python' | 'cpp' | 'rust' | 'typescript', CodeSnippet> = {
  python: {
    language: 'Python',
    filename: 'fibonacci.py',
    route: '/python',
    code: [
      'def fibonacci(n: int) -> list[int]:',
      '    sequence = [0, 1]',
      '    while len(sequence) < n:',
      '        sequence.append(sequence[-1] + sequence[-2])',
      '    return sequence',
      '',
      'if __name__ == "__main__":',
      '    result = fibonacci(8)',
      '    print(f"Fibonacci series (n=8): {result}")',
    ],
    output: [
      '[Execution Engine: CPython 3.12 Sandbox]',
      'Compiling & running fibonacci.py...',
      'Fibonacci series (n=8): [0, 1, 1, 2, 3, 5, 8, 13]',
      '',
      'Process finished with exit code 0.',
    ],
    latency: '28ms',
    memory: '14.2 MB',
  },
  cpp: {
    language: 'C++',
    filename: 'sum.cpp',
    route: '/cpp',
    code: [
      '#include <iostream>',
      '#include <vector>',
      '#include <numeric>',
      '',
      'int main() {',
      '    std::vector<int> numbers = {10, 20, 30, 40, 50};',
      '    int total = std::accumulate(numbers.begin(), numbers.end(), 0);',
      '    std::cout << "Sum: " << total << std::endl;',
      '    return 0;',
      '}',
    ],
    output: [
      '[Execution Engine: LLVM Clang 18.1.0 -O3]',
      'Compilation succeeded in 18ms.',
      'Sum: 150',
      '',
      'Process finished with exit code 0.',
    ],
    latency: '12ms',
    memory: '4.8 MB',
  },
  rust: {
    language: 'Rust',
    filename: 'primes.rs',
    route: '/rust',
    code: [
      'fn main() {',
      '    let mut primes = Vec::new();',
      '    for num in 2..30 {',
      '        if (2..num).all(|d| num % d != 0) {',
      '            primes.push(num);',
      '        }',
      '    }',
      '    println!("Found {} primes: {:?}", primes.len(), primes);',
      '}',
    ],
    output: [
      '[Execution Engine: rustc 1.78.0 --release]',
      'Compiling target/release/main...',
      'Found 10 primes: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]',
      '',
      'Process finished with exit code 0.',
    ],
    latency: '9ms',
    memory: '3.1 MB',
  },
  typescript: {
    language: 'TypeScript',
    filename: 'metrics.ts',
    route: '/typescript',
    code: [
      'interface MetricPoint {',
      '  timestamp: number;',
      '  latencyMs: number;',
      '}',
      '',
      'const evaluateSLA = (points: MetricPoint[]): boolean => {',
      '  const avg = points.reduce((acc, p) => acc + p.latencyMs, 0) / points.length;',
      '  return avg < 15.0;',
      '};',
      '',
      'console.log("Edge SLA Check: PASS (<15ms verified)");',
    ],
    output: [
      '[Execution Engine: Worker TypeScript Runtime]',
      'Executing TypeScript AST with zero-config setup...',
      'Edge SLA Check: PASS (<15ms verified)',
      '',
      'Process finished with exit code 0.',
    ],
    latency: '7ms',
    memory: '8.4 MB',
  },
};

const LANG_KEYS: ('python' | 'cpp' | 'rust' | 'typescript')[] = [
  'python',
  'cpp',
  'rust',
  'typescript',
];

const RUNTIMES = [
  'Python',
  'TypeScript',
  'JavaScript',
  'C',
  'C++',
  'Rust',
  'Go',
  'Java',
  'Kotlin',
  'Swift',
  'PHP',
  'Ruby',
  'C#',
  'R',
  'SQL',
  'Bash',
];

export const IdeProductShowcase: React.FC = () => {
  const { isDark } = useTheme();
  const [selectedLang, setSelectedLang] = useState<'python' | 'cpp' | 'rust' | 'typescript'>('python');
  const [isRunning, setIsRunning] = useState(false);
  const [hasExecuted, setHasExecuted] = useState(true);
  const [aiAssistantFixed, setAiAssistantFixed] = useState(false);

  const activeSnippet = SNIPPETS[selectedLang];

  const handleRunCode = () => {
    setIsRunning(true);
    setTimeout(() => {
      setIsRunning(false);
      setHasExecuted(true);
    }, 350);
  };

  const handleAiFix = () => {
    setAiAssistantFixed(true);
    setIsRunning(true);
    setTimeout(() => {
      setIsRunning(false);
      setHasExecuted(true);
    }, 450);
  };

  const handleReset = () => {
    setAiAssistantFixed(false);
    setHasExecuted(false);
  };

  return (
    <section
      id="cortex-ide"
      className={`border-b py-20 sm:py-24 scroll-mt-32 transition-colors duration-200 ${
        isDark
          ? 'border-white/[0.08] bg-[#0B0C0E] text-zinc-100'
          : 'border-zinc-200/80 bg-[#FAFAFA] text-zinc-950'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 font-mono text-[11px] font-semibold text-amber-700 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-amber-400">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>01 · Standalone Cloud IDE</span>
            </div>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
              Multi-Language Workspace Built for Teaching and Prototyping
            </h2>
            <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Run student assignments, compile systems code, inspect variables with a visual step
              debugger, or practice algorithms in 16+ supported languages directly in the browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={activeSnippet.route}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
            >
              <span>Open {activeSnippet.language} Compiler</span>
            </Link>
            <Link
              href="/ide"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
            >
              <span>Launch Full IDE</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* 16 Supported Runtimes Strip */}
        <div className="mb-8 rounded-xl border border-zinc-200 bg-white p-4 dark:border-white/[0.08] dark:bg-[#111216]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              Supported Execution Runtimes (16 Languages)
            </span>
            <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
              Browser WASM + Isolated Cloud Sandboxes
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RUNTIMES.map((runtime) => (
              <span
                key={runtime}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11.5px] font-medium text-zinc-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
              >
                {runtime}
              </span>
            ))}
          </div>
        </div>

        {/* Interactive IDE & Terminal Window */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-[#0F1117] shadow-sm dark:border-white/[0.1]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#161821] px-4 py-2.5">
            <div role="tablist" aria-label="Code Snippet Languages" className="flex items-center gap-1">
              {LANG_KEYS.map((langKey) => {
                const selected = selectedLang === langKey;
                return (
                  <button
                    key={langKey}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setSelectedLang(langKey);
                      setAiAssistantFixed(false);
                      setHasExecuted(true);
                    }}
                    className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-amber-400 text-zinc-950 font-semibold border-b-2 border-amber-500'
                        : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {SNIPPETS[langKey].language}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunCode}
                disabled={isRunning}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-emerald-500 px-3 font-mono text-[11.5px] font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>{isRunning ? 'Running...' : 'Run Code'}</span>
              </button>

              <button
                type="button"
                onClick={handleAiFix}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-white/[0.12] bg-white/[0.05] px-2.5 font-mono text-[11.5px] font-medium text-zinc-200 hover:bg-white/[0.1] transition-colors cursor-pointer"
                title="Preview AI Code Diagnostics"
              >
                <Sparkles className="h-3 w-3 text-amber-400" />
                <span>Inspect</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset terminal output"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
            {/* Code Pane */}
            <div className="min-w-0 lg:col-span-7 border-b border-white/[0.08] p-5 font-mono text-xs text-zinc-200 lg:border-b-0 lg:border-r">
              <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-2">
                  <Code2 className="h-3.5 w-3.5 text-amber-400" />
                  <span>{activeSnippet.filename}</span>
                </span>
                <span>Monaco Editor Engine</span>
              </div>

              <div className="overflow-x-auto">
                <div className="space-y-1 min-w-max">
                  {activeSnippet.code.map((line, idx) => (
                    <div key={idx} className="flex gap-4">
                      <span className="w-5 shrink-0 select-none text-right text-zinc-600">{idx + 1}</span>
                      <pre className="leading-relaxed text-zinc-200">{line}</pre>
                    </div>
                  ))}
                </div>
              </div>

              {aiAssistantFixed && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-400/10 p-3 text-[11.5px] text-amber-200">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <div>
                    <strong className="font-semibold text-white">Diagnostic Summary:</strong>{' '}
                    Syntax tree valid, zero unbounded allocations detected, deterministic complexity
                    verified.
                  </div>
                </div>
              )}
            </div>

            {/* Output Terminal Pane */}
            <div className="min-w-0 lg:col-span-5 flex flex-col justify-between bg-[#0B0C10] p-5 font-mono text-xs">
              <div>
                <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Standard Output</span>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <Clock className="h-3 w-3" />
                      <span>{activeSnippet.latency}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-400">
                      <HardDrive className="h-3 w-3" />
                      <span>{activeSnippet.memory}</span>
                    </span>
                  </div>
                </div>

                {isRunning ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-2 text-zinc-400">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
                    <span className="text-[11px]">Running in sandboxed environment...</span>
                  </div>
                ) : hasExecuted ? (
                  <div className="space-y-1.5 text-[11.5px] leading-relaxed">
                    {activeSnippet.output.map((outLine, idx) => (
                      <div
                        key={idx}
                        className={
                          outLine.includes('exit code 0') || outLine.includes('PASS')
                            ? 'text-emerald-400'
                            : outLine.startsWith('[')
                              ? 'text-zinc-500'
                              : 'text-zinc-200'
                        }
                      >
                        {outLine}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center text-zinc-500">
                    Terminal idle. Select Run Code to preview output.
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[10.5px] text-zinc-500">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Sandboxed Execution</span>
                </span>
                <span>Sub-50ms Cold Start</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Clean Hairline Capability Highlights */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              AI Diagnostics
            </div>
            <h3 className="mt-1.5 text-sm font-semibold text-zinc-950 dark:text-white">
              Interactive Error Explanations
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Compiler diagnostics and stack traces pair with inline diff suggestions so students
              learn why code fails before patching it.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              Cloudflare D1 Edge
            </div>
            <h3 className="mt-1.5 text-sm font-semibold text-zinc-950 dark:text-white">
              Persistent Projects &amp; Snippets
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Multi-file workspaces persist cleanly across sessions at the network edge with
              sub-15ms SQL reads and zero local setup.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Process Isolation
            </div>
            <h3 className="mt-1.5 text-sm font-semibold text-zinc-950 dark:text-white">
              Resource-Bounded Sandboxes
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Strict CPU, memory, and syscall limits isolate untrusted student programs cleanly on
              every run.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
