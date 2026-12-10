'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Code2,
  HardDrive,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { ArcordPillLink, ArcordStringRule, SoundTogglePill } from './ArcordPrimitives';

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
    }, 320);
  };

  const handleAiFix = () => {
    setAiAssistantFixed(true);
    setIsRunning(true);
    setTimeout(() => {
      setIsRunning(false);
      setHasExecuted(true);
    }, 400);
  };

  const handleReset = () => {
    setAiAssistantFixed(false);
    setHasExecuted(false);
  };

  return (
    <section
      id="servizi"
      aria-label="Platform Capabilities Matrix"
      className="bg-[#F2F1EE] text-[#0B0B0B] pt-20 sm:pt-28"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        {/* Matrix Section Header */}
        <div className="mb-10 flex items-center justify-between gap-4">
          <span className="arcord-label text-[#6F6A64]">What Cortex unifies</span>
          <SoundTogglePill tone="stone" />
        </div>

        <ArcordStringRule noteIndex={0} tone="stone" />

        {/* Row 01: Cloud IDE & Compiler */}
        <div id="cortex-ide" className="scroll-mt-40 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Editorial Copy Column */}
            <div className="min-w-0 lg:col-span-5 space-y-5">
              <div className="text-[13px] font-medium text-[#6F6A64]">01 · Developer Workspace</div>
              <h2 className="arcord-display-m text-[#0B0B0B]">
                Cloud IDE &amp; 16 Runtimes
              </h2>
              <p className="arcord-body text-[#45413C]">
                Write, compile, step-debug, and benchmark programs directly in the browser with
                Monaco IntelliSense, live terminal stdin, SQL schema views, and diagnostic error fixes.
              </p>

              {/* Supported Runtimes Hairline List */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {RUNTIMES.map((runtime) => (
                  <span
                    key={runtime}
                    className="rounded-full border border-[#D9D6D0] bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#45413C]"
                  >
                    {runtime}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <ArcordPillLink href="/ide" variant="ink">
                  Start coding
                </ArcordPillLink>
                <Link
                  href={activeSnippet.route}
                  className="arcord-u arcord-u-static text-[14.5px] font-medium text-[#0B0B0B]"
                >
                  Open {activeSnippet.language} Compiler
                </Link>
              </div>
            </div>

            {/* Interactive Obsidian IDE Frame */}
            <div className="min-w-0 lg:col-span-7 overflow-hidden rounded-[20px] border border-[#0B0B0B]/15 bg-[#121010] text-[#F4F2EE] shadow-[0_24px_54px_-18px_rgba(11,11,11,0.18)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(244,242,238,0.12)] bg-[#1C1916] px-4 py-3">
                <div
                  role="tablist"
                  aria-label="Code Snippet Languages"
                  className="flex flex-wrap items-center gap-1"
                >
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
                        className={`rounded-full px-3 py-1 font-mono text-[12px] transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#FFC58C] text-[#0B0B0B] font-semibold'
                            : 'text-[#A49F98] hover:bg-white/[0.06] hover:text-[#F4F2EE]'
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
                    className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#8BC79A] px-3 font-mono text-[11.5px] font-semibold text-[#0B0B0B] hover:bg-[#9FD4AB] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>{isRunning ? 'Running...' : 'Run Code'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAiFix}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[rgba(244,242,238,0.2)] bg-white/[0.04] px-2.5 font-mono text-[11.5px] font-medium text-[#F4F2EE] hover:bg-white/[0.1] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3 text-[#FFC58C]" />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Reset terminal output"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#A49F98] hover:bg-white/[0.08] hover:text-[#F4F2EE] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Code Pane */}
                <div className="min-w-0 md:col-span-7 border-b border-[rgba(244,242,238,0.1)] p-4 sm:p-5 font-mono text-xs md:border-b-0 md:border-r">
                  <div className="mb-3 flex items-center justify-between border-b border-[rgba(244,242,238,0.08)] pb-2 text-[11px] text-[#A49F98]">
                    <span className="inline-flex items-center gap-2">
                      <Code2 className="h-3.5 w-3.5 text-[#FFC58C]" />
                      <span>{activeSnippet.filename}</span>
                    </span>
                    <span>Monaco Engine</span>
                  </div>

                  <div className="overflow-x-auto pb-1">
                    <div className="space-y-1 min-w-max">
                      {activeSnippet.code.map((line, idx) => (
                        <div key={idx} className="flex gap-3">
                          <span className="w-5 shrink-0 select-none text-right text-[#6F6A64]">
                            {idx + 1}
                          </span>
                          <pre className="leading-relaxed text-[#F4F2EE]">{line}</pre>
                        </div>
                      ))}
                    </div>
                  </div>

                  {aiAssistantFixed && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FFC58C]/30 bg-[#FFC58C]/10 p-3 text-[11.5px] text-[#F4F2EE]">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFC58C]" />
                      <div>
                        <strong className="font-semibold text-white">Diagnostic Summary:</strong>{' '}
                        Syntax tree valid, deterministic memory bounds verified.
                      </div>
                    </div>
                  )}
                </div>

                {/* Output Pane */}
                <div className="min-w-0 md:col-span-5 flex flex-col justify-between bg-[#181513] p-4 sm:p-5 font-mono text-xs">
                  <div>
                    <div className="mb-3 flex items-center justify-between border-b border-[rgba(244,242,238,0.08)] pb-2 text-[11px] text-[#A49F98]">
                      <span className="inline-flex items-center gap-2">
                        <Terminal className="h-3.5 w-3.5 text-[#8BC79A]" />
                        <span>Output</span>
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-[#8BC79A]">
                          <Clock className="h-3 w-3" />
                          <span>{activeSnippet.latency}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#A49F98]">
                          <HardDrive className="h-3 w-3" />
                          <span>{activeSnippet.memory}</span>
                        </span>
                      </div>
                    </div>

                    {isRunning ? (
                      <div className="py-4 text-[#FFC58C]">Compiling in sandbox...</div>
                    ) : hasExecuted ? (
                      <div className="space-y-1.5 leading-relaxed">
                        {activeSnippet.output.map((line, i) => (
                          <div
                            key={i}
                            className={
                              line.startsWith('[')
                                ? 'text-[#A49F98] text-[11px]'
                                : line.includes('exit code 0')
                                  ? 'text-[#8BC79A]'
                                  : 'text-[#F4F2EE] font-medium'
                            }
                          >
                            {line || '\u00A0'}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-6 text-[#6F6A64]">
                        Click Run Code to execute cleanly in the sandbox.
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[rgba(244,242,238,0.08)] pt-3 text-[11px] text-[#A49F98]">
                    <span className="inline-flex items-center gap-1.5 text-[#8BC79A]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Isolated Container</span>
                    </span>
                    <span>Sub-50ms Cold Start</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ArcordStringRule noteIndex={1} tone="stone" />
      </div>
    </section>
  );
};
