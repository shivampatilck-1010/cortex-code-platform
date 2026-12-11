'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  HardDrive,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  ArcordRevealBlock,
  ArcordSplitHeading,
  ArcordStringRule,
  ArcordWordReveal,
  SoundTogglePill,
} from './ArcordPrimitives';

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
      '    print(f"Fibonacci series: {fibonacci(8)}")',
    ],
    output: [
      '[CPython 3.12 Sandbox]',
      'Fibonacci series: [0, 1, 1, 2, 3, 5, 8, 13]',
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
      '    std::vector<int> nums = {10, 20, 30, 40, 50};',
      '    int total = std::accumulate(nums.begin(), nums.end(), 0);',
      '    std::cout << "Sum: " << total << std::endl;',
      '}',
    ],
    output: ['[LLVM Clang 18.1.0 -O3]', 'Sum: 150', 'Process finished with exit code 0.'],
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
      '    for n in 2..30 {',
      '        if (2..n).all(|d| n % d != 0) { primes.push(n); }',
      '    }',
      '    println!("Found {} primes", primes.len());',
      '}',
    ],
    output: ['[rustc 1.78.0 --release]', 'Found 10 primes', 'Process finished with exit code 0.'],
    latency: '9ms',
    memory: '3.1 MB',
  },
  typescript: {
    language: 'TypeScript',
    filename: 'metrics.ts',
    route: '/typescript',
    code: [
      'interface Metric { latencyMs: number; }',
      'const avg = (items: Metric[]) =>',
      '  items.reduce((s, x) => s + x.latencyMs, 0) / items.length;',
      'console.log("Edge SLA Check: PASS (<15ms)");',
    ],
    output: [
      '[Worker TypeScript Runtime]',
      'Edge SLA Check: PASS (<15ms)',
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

export const IdeProductShowcase: React.FC = () => {
  const [selectedLang, setSelectedLang] = useState<'python' | 'cpp' | 'rust' | 'typescript'>('python');
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [hasExecuted, setHasExecuted] = useState(true);
  const [aiAssistantFixed, setAiAssistantFixed] = useState(false);

  const activeSnippet = SNIPPETS[selectedLang];

  const handleRunCode = () => {
    setIsRunning(true);
    setTimeout(() => {
      setIsRunning(false);
      setHasExecuted(true);
    }, 300);
  };

  return (
    <section id="servizi" aria-label="What Cortex unifies" className="pt-20 sm:pt-28 text-[#0B0B0B]">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <ArcordRevealBlock className="mb-10 flex items-center justify-between gap-4">
          <span className="arcord-label text-[#6F6A64]">What Cortex does</span>
          <SoundTogglePill tone="stone" />
        </ArcordRevealBlock>

        <ArcordStringRule noteIndex={0} baseFreq={329.63} tone="stone" />

        <div id="cortex-ide" className="group scroll-mt-40 py-10 sm:py-14">
          <ArcordRevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
            <div className="min-w-0 lg:col-span-6 space-y-5">
              <div className="text-[13px] font-medium text-[#6F6A64]">
                For individual learners &amp; teams
              </div>
              <ArcordSplitHeading
                as="h2"
                lines={['Cloud IDE from', 'zero setup']}
                className="arcord-display-m text-[#0B0B0B] transition-transform duration-300 group-hover:translate-x-2"
              />
              <Link
                href="/suites/ide"
                className="block max-w-[360px] overflow-hidden rounded-[12px] border border-[#D9D6D0] bg-[#121010] shadow-sm"
              >
                <img
                  src="/screenshots/ide-workspace.png"
                  alt="Cortex Cloud IDE screen capture"
                  className="aspect-[16/10] w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </Link>
            </div>

            <div className="min-w-0 lg:col-span-6 space-y-5 lg:pt-6">
              <ArcordWordReveal
                as="p"
                text="Write, compile, step-debug, and benchmark programs directly in the browser across 16 languages—Python, C++, Rust, TypeScript, Go, Java, and SQL—without touching local PATH configuration."
                className="arcord-body text-[#45413C] max-w-xl"
              />

              <div className="flex flex-wrap items-center gap-6 text-[15px] font-medium">
                <Link href="/suites/ide" className="arcord-u arcord-u-static text-[#0B0B0B]">
                  Explore IDE features
                </Link>
                <Link href="/ide" className="arcord-u arcord-u-static text-[#45413C]">
                  Open Cloud IDE
                </Link>
                <Link href={activeSnippet.route} className="arcord-u arcord-u-static text-[#45413C]">
                  Launch {activeSnippet.language} Compiler
                </Link>
                <button
                  type="button"
                  onClick={() => setSandboxOpen((p) => !p)}
                  aria-expanded={sandboxOpen}
                  className="inline-flex items-center gap-1.5 text-[14px] text-[#0B0B0B] arcord-u cursor-pointer bg-transparent"
                >
                  <span>{sandboxOpen ? 'Hide live sandbox' : 'Try inline compiler'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${sandboxOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {sandboxOpen && (
                <div className="overflow-hidden rounded-[16px] border border-[#0B0B0B]/15 bg-[#121010] text-[#F4F2EE] shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.12)] bg-[#1C1916] px-4 py-2.5">
                    <div role="tablist" aria-label="Code Snippet Languages" className="flex flex-wrap gap-1">
                      {LANG_KEYS.map((langKey) => (
                        <button
                          key={langKey}
                          type="button"
                          role="tab"
                          aria-selected={selectedLang === langKey}
                          onClick={() => {
                            setSelectedLang(langKey);
                            setAiAssistantFixed(false);
                            setHasExecuted(true);
                          }}
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[11.5px] cursor-pointer ${
                            selectedLang === langKey
                              ? 'bg-[#FFC58C] text-[#0B0B0B] font-semibold'
                              : 'text-[#A49F98] hover:text-white'
                          }`}
                        >
                          {SNIPPETS[langKey].language}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRunCode}
                        className="inline-flex h-6 items-center gap-1 rounded-full bg-[#8BC79A] px-2.5 font-mono text-[11px] font-semibold text-[#0B0B0B] cursor-pointer"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>{isRunning ? 'Running' : 'Run'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiAssistantFixed(true)}
                        className="inline-flex h-6 items-center gap-1 rounded-full border border-[rgba(244,242,238,0.2)] px-2 font-mono text-[11px] text-[#F4F2EE] cursor-pointer"
                      >
                        <Sparkles className="h-2.5 w-2.5 text-[#FFC58C]" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiAssistantFixed(false);
                          setHasExecuted(false);
                        }}
                        aria-label="Reset output"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#A49F98] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12">
                    <div className="min-w-0 sm:col-span-7 border-b sm:border-b-0 sm:border-r border-[rgba(244,242,238,0.1)] p-4 font-mono text-[11.5px]">
                      <div className="mb-2 flex items-center justify-between text-[#A49F98] text-[10.5px]">
                        <span className="inline-flex items-center gap-1.5">
                          <Code2 className="h-3 w-3 text-[#FFC58C]" />
                          <span>{activeSnippet.filename}</span>
                        </span>
                        <span>Monaco</span>
                      </div>
                      <div className="overflow-x-auto">
                        <div className="space-y-0.5 min-w-max">
                          {activeSnippet.code.map((line, i) => (
                            <div key={i} className="flex gap-3">
                              <span className="w-4 shrink-0 text-right text-[#6F6A64]">{i + 1}</span>
                              <pre className="text-[#F4F2EE]">{line}</pre>
                            </div>
                          ))}
                        </div>
                      </div>
                      {aiAssistantFixed && (
                        <div className="mt-3 rounded-lg border border-[#FFC58C]/30 bg-[#FFC58C]/10 p-2 text-[11px] text-[#F4F2EE]">
                          Diagnostic valid: zero unbounded allocations detected.
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 sm:col-span-5 bg-[#181513] p-4 font-mono text-[11.5px] flex flex-col justify-between">
                      <div>
                        <div className="mb-2 flex items-center justify-between text-[10.5px] text-[#A49F98]">
                          <span className="inline-flex items-center gap-1">
                            <Terminal className="h-3 w-3 text-[#8BC79A]" />
                            <span>stdout</span>
                          </span>
                          <span className="inline-flex items-center gap-2 text-[#8BC79A]">
                            <Clock className="h-3 w-3" />
                            <span>{activeSnippet.latency}</span>
                          </span>
                        </div>
                        {hasExecuted ? (
                          <div className="space-y-1 text-[#E2D4BE]">
                            {activeSnippet.output.map((l, idx) => (
                              <div key={idx}>{l}</div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[#6F6A64]">Ready to execute.</div>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[rgba(244,242,238,0.08)] pt-2 text-[10px] text-[#A49F98]">
                        <span className="inline-flex items-center gap-1 text-[#8BC79A]">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Sandboxed</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <HardDrive className="h-3 w-3" />
                          <span>{activeSnippet.memory}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ArcordRevealBlock>
        </div>

        <ArcordStringRule noteIndex={1} baseFreq={261.63} tone="stone" />
      </div>
    </section>
  );
};
