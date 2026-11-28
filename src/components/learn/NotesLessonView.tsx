'use client';

import React, { useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import { ArrowLeft, ArrowRight, Check, Code2, Copy } from 'lucide-react';
import { renderGfmTextChildren, renderInlineMarkdown } from './inlineMarkdown';
import type { CourseAttribution, NotesCodeBlock, NotesLesson } from '@/types/learn';

interface NotesLessonViewProps {
  lesson: NotesLesson;
  moduleIndex: number;
  moduleTitle: string;
  isCompleted: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  attribution?: CourseAttribution;
  onPrev: () => void;
  onCompleteAndContinue: () => void;
  onTryInIde: (codeBlock: NotesCodeBlock) => void;
}

interface MarkdownHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

type MarkdownSegment =
  | { kind: 'md'; content: string }
  | { kind: 'table'; headers: string[]; rows: string[][] };

function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/`[^`]*`/g, (m) => m.slice(1, -1))
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function normalizeIdeLanguage(langRaw: string): { lang: string; filename: string; runnable: boolean } {
  const lower = (langRaw || '').toLowerCase().trim();
  switch (lower) {
    case 'py':
    case 'python':
    case 'python3':
      return { lang: 'python', filename: 'example.py', runnable: true };
    case 'js':
    case 'javascript':
    case 'node':
      return { lang: 'javascript', filename: 'example.js', runnable: true };
    case 'ts':
    case 'typescript':
      return { lang: 'typescript', filename: 'example.ts', runnable: true };
    case 'cpp':
    case 'c++':
      return { lang: 'cpp', filename: 'example.cpp', runnable: true };
    case 'c':
      return { lang: 'c', filename: 'example.c', runnable: true };
    case 'sql':
    case 'sqlite':
    case 'postgresql':
      return { lang: 'sql', filename: 'query.sql', runnable: true };
    case 'java':
      return { lang: 'java', filename: 'Main.java', runnable: true };
    default:
      return {
        lang: lower || 'text',
        filename: lower ? `snippet.${lower}` : 'snippet.txt',
        runnable: false,
      };
  }
}

function extractMarkdownHeadings(markdown: string): MarkdownHeading[] {
  const lines = markdown.split(/\r?\n/);
  const headings: MarkdownHeading[] = [];
  const seenIds = new Map<string, number>();
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^(#{2,3})\s+(.+?)\s*#*$/);
    if (!match) continue;
    const level = match[1].length as 2 | 3;
    const cleanText = match[2]
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .trim();
    if (!cleanText) continue;
    const base = slugifyHeading(cleanText);
    const count = seenIds.get(base) ?? 0;
    seenIds.set(base, count + 1);
    headings.push({
      id: count === 0 ? base : `${base}-${count}`,
      level,
      text: cleanText,
    });
  }
  return headings;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let buf = '';
  let inBacktick = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && i + 1 < trimmed.length) {
      const next = trimmed[i + 1];
      if (next === '|') {
        buf += '|';
        i++;
        continue;
      }
      buf += ch;
      continue;
    }
    if (ch === '`') {
      inBacktick = !inBacktick;
      buf += ch;
      continue;
    }
    if (ch === '|' && !inBacktick) {
      cells.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  cells.push(buf.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && /^\|?(?:\s*:?-+:?\s*\|)*\s*:?-+:?\s*\|?$/.test(trimmed);
}

function hashSnippet(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function splitMarkdownSegments(markdown: string): MarkdownSegment[] {
  const lines = markdown.split(/\r?\n/);
  const segments: MarkdownSegment[] = [];
  let mdBuf: string[] = [];
  let inFence = false;

  const flushMd = () => {
    if (mdBuf.length > 0) {
      const joined = mdBuf.join('\n').trim();
      if (joined) segments.push({ kind: 'md', content: joined });
      mdBuf = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      mdBuf.push(line);
      i++;
      continue;
    }

    if (
      !inFence &&
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableCells(line);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().includes('|') && !/^\s*```/.test(lines[j])) {
        const rowCells = splitTableCells(lines[j]);
        while (rowCells.length < headers.length) rowCells.push('');
        rows.push(rowCells.slice(0, headers.length));
        j++;
      }
      flushMd();
      segments.push({ kind: 'table', headers, rows });
      i = j;
      continue;
    }

    mdBuf.push(line);
    i++;
  }

  flushMd();
  return segments;
}

function getNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getNodeText(node.props.children);
  }
  return '';
}

export const NotesLessonView: React.FC<NotesLessonViewProps> = ({
  lesson,
  moduleIndex,
  moduleTitle,
  isCompleted,
  hasPrev,
  hasNext,
  attribution,
  onPrev,
  onCompleteAndContinue,
  onTryInIde,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const rawTldr = lesson.tldr ?? [];
  const sections = lesson.sections ?? [];
  const keyTakeaways = lesson.keyTakeaways ?? [];
  const hasMarkdown = Boolean(lesson.markdown && lesson.markdown.trim().length > 0);

  const outlineHeadings = useMemo<MarkdownHeading[]>(() => {
    if (hasMarkdown && lesson.markdown) {
      return extractMarkdownHeadings(lesson.markdown);
    }
    return sections.map((sec) => ({
      id: sec.id,
      level: 2 as const,
      text: sec.heading,
    }));
  }, [hasMarkdown, lesson.markdown, sections]);

  const tldr = useMemo(() => {
    if (rawTldr.length > 0) return rawTldr;
    const topHeadings = outlineHeadings
      .filter((h) => h.level === 2)
      .slice(0, 4)
      .map((h) => h.text);
    return topHeadings;
  }, [rawTldr, outlineHeadings]);

  const markdownSegments = useMemo(() => {
    if (!hasMarkdown || !lesson.markdown) return [];
    // Skip redundant duplicate top-level H1 matching lesson.title
    const stripped = lesson.markdown.replace(/^#\s+[^\r\n]+\r?\n?/, '').trim();
    return splitMarkdownSegments(stripped);
  }, [hasMarkdown, lesson.markdown]);

  // Deterministic heading slug counter matching extractMarkdownHeadings
  const headingRenderTracker = new Map<string, number>();
  const resolveHeadingId = (children: React.ReactNode): string => {
    const cleanText = getNodeText(children)
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .trim();
    const base = slugifyHeading(cleanText);
    const idx = headingRenderTracker.get(base) ?? 0;
    headingRenderTracker.set(base, idx + 1);
    return idx === 0 ? base : `${base}-${idx}`;
  };

  return (
    <div className="flex items-start gap-8 justify-center">
      <article className="flex-1 min-w-0 max-w-[780px] space-y-6">
        <div className="space-y-2 border-b border-[#E2E8F0] dark:border-white/[0.07] pb-5">
          <div className="text-[11.5px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
            Module {moduleIndex + 1} · {moduleTitle} · Reading · {lesson.readMins} min read
          </div>
          <h1 className="text-[26px] font-bold tracking-tight leading-tight text-[#0F172A] dark:text-white">
            {lesson.title}
          </h1>
        </div>

        {tldr.length > 0 && (
          <div className="rounded-xl bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.07] p-5 space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
              TL;DR Key Concepts
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-[14.5px] leading-relaxed text-slate-700 dark:text-zinc-300">
              {tldr.map((pt, idx) => (
                <li key={idx}>{renderInlineMarkdown(pt)}</li>
              ))}
            </ul>
          </div>
        )}

        {hasMarkdown && (
          <div className="space-y-4">
            {markdownSegments.map((seg, sIdx) => {
              if (seg.kind === 'table') {
                return (
                  <div
                    key={`tbl-${sIdx}`}
                    className="my-5 overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-white/[0.08]"
                  >
                    <table className="w-full text-left border-collapse text-[13.5px]">
                      <thead className="bg-slate-100 dark:bg-[#21242B] border-b border-[#E2E8F0] dark:border-white/[0.08]">
                        <tr>
                          {seg.headers.map((header, hIdx) => (
                            <th
                              key={hIdx}
                              className="px-4 py-2.5 font-mono text-[12px] font-semibold text-[#64748B] dark:text-zinc-300 whitespace-nowrap"
                            >
                              {renderInlineMarkdown(header)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/[0.06]">
                        {seg.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="bg-white dark:bg-[#1A1D24]">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-4 py-2.5 text-[#0F172A] dark:text-zinc-200 text-[13px] align-top"
                              >
                                {renderInlineMarkdown(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              return (
                <Markdown
                  key={`md-${sIdx}`}
                  components={{
                    h1: ({ children }) => (
                      <h2 className="text-[21px] font-bold tracking-tight mt-7 mb-2.5 text-[#0F172A] dark:text-white border-b border-[#E2E8F0] dark:border-white/[0.07] pb-2">
                        {children}
                      </h2>
                    ),
                    h2: ({ children }) => {
                      const id = resolveHeadingId(children);
                      return (
                        <h2
                          id={id}
                          className="text-[20px] font-bold tracking-tight mt-8 mb-2.5 text-[#0F172A] dark:text-white scroll-mt-6"
                        >
                          {children}
                        </h2>
                      );
                    },
                    h3: ({ children }) => {
                      const id = resolveHeadingId(children);
                      return (
                        <h3
                          id={id}
                          className="text-[17px] font-semibold tracking-tight mt-6 mb-2 text-[#0F172A] dark:text-zinc-100 scroll-mt-6"
                        >
                          {children}
                        </h3>
                      );
                    },
                    p: ({ children }) => (
                      <p className="text-[15.5px] leading-[1.75] text-slate-700 dark:text-zinc-300 my-3">
                        {renderGfmTextChildren(children)}
                      </p>
                    ),
                    ul: ({ children }) => (
                      <ul className="list-disc pl-6 space-y-1.5 text-[15px] leading-[1.75] text-slate-700 dark:text-zinc-300 my-3">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="list-decimal pl-6 space-y-1.5 text-[15px] leading-[1.75] text-slate-700 dark:text-zinc-300 my-3">
                        {children}
                      </ol>
                    ),
                    li: ({ children }) => {
                      const arr = React.Children.toArray(children);
                      const first = arr[0];
                      if (typeof first === 'string') {
                        const taskMatch = first.match(/^\[([ xX])\]\s+([\s\S]*)$/);
                        if (taskMatch) {
                          const checked = taskMatch[1].toLowerCase() === 'x';
                          const rest = [taskMatch[2], ...arr.slice(1)];
                          return (
                            <li className="list-none -ml-5 flex items-start gap-2">
                              <input
                                type="checkbox"
                                readOnly
                                checked={checked}
                                aria-label={checked ? 'Completed task' : 'Task item'}
                                className="mt-1.5 h-3.5 w-3.5 shrink-0 rounded accent-course-accent"
                              />
                              <span>{renderGfmTextChildren(rest)}</span>
                            </li>
                          );
                        }
                      }
                      return <li>{renderGfmTextChildren(children)}</li>;
                    },
                    blockquote: ({ children }) => (
                      <blockquote className="my-4 rounded-xl border-l-4 border-l-course-accent border border-[#E2E8F0] dark:border-white/[0.07] bg-white dark:bg-[#22252C] px-4 py-3 text-[14.5px] leading-relaxed text-slate-700 dark:text-zinc-300">
                        {renderGfmTextChildren(children)}
                      </blockquote>
                    ),
                    a: ({ href, children }) => (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-course-ink dark:text-course-accent hover:underline font-medium"
                      >
                        {children}
                      </a>
                    ),
                    img: ({ src, alt }) => (
                      <img
                        src={src}
                        alt={alt || 'Lesson diagram'}
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                        className="my-5 max-w-full h-auto rounded-xl border border-[#E2E8F0] dark:border-white/[0.12] bg-white dark:bg-zinc-100 p-2"
                      />
                    ),
                    code: ({ className, children, ...props }) => {
                      const rawCode = String(children ?? '').replace(/\n$/, '');
                      const langMatch = /language-([a-zA-Z0-9_+#-]+)/.exec(className || '');
                      const isBlock = Boolean(className) || rawCode.includes('\n');
                      if (!isBlock) {
                        return (
                          <code
                            className="font-mono text-[13px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/[0.08] text-course-ink dark:text-course-accent"
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      }

                      const resolved = normalizeIdeLanguage(langMatch?.[1] || '');
                      const blockKey = `md-code-${sIdx}-${hashSnippet(rawCode)}-${rawCode.length}`;
                      return (
                        <div className="my-4 rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-white/[0.08] bg-[#12141A] text-zinc-100">
                          <div className="h-10 px-3.5 bg-[#1A1D25] border-b border-white/[0.07] flex items-center justify-between text-[12px] font-mono text-zinc-300">
                            <span>{resolved.filename}</span>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleCopy(blockKey, rawCode)}
                                className="h-7 px-2.5 rounded bg-white/[0.06] hover:bg-white/[0.12] inline-flex items-center gap-1.5 text-zinc-200 transition-colors"
                              >
                                {copiedId === blockKey ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedId === blockKey ? 'Copied' : 'Copy'}</span>
                              </button>
                              {resolved.runnable && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onTryInIde({
                                      filename: resolved.filename,
                                      language: resolved.lang,
                                      code: rawCode,
                                      runnableInIde: true,
                                    })
                                  }
                                  className="h-7 px-2.5 rounded bg-course-accent/15 hover:bg-course-accent/25 border border-course-accent/40 text-course-ink dark:text-course-accent inline-flex items-center gap-1.5 transition-colors font-medium"
                                >
                                  <Code2 className="w-3.5 h-3.5" />
                                  <span>Try in IDE</span>
                                </button>
                              )}
                            </div>
                          </div>
                          <pre className="p-4 overflow-x-auto font-mono text-[13px] leading-[1.65] text-zinc-200">
                            <code>{rawCode}</code>
                          </pre>
                        </div>
                      );
                    },
                    pre: ({ children }) => <>{children}</>,
                  }}
                >
                  {seg.content}
                </Markdown>
              );
            })}
          </div>
        )}

        {sections.map((sec) => (
          <section key={sec.id} id={sec.id} className="space-y-3.5 pt-2 scroll-mt-6">
            <h2 className="text-[19px] font-bold tracking-tight mt-6 mb-2 text-[#0F172A] dark:text-white">
              {sec.heading}
            </h2>

            {sec.paragraphs.map((p, idx) => (
              <p
                key={idx}
                className="text-[15.5px] leading-[1.75] text-slate-700 dark:text-zinc-300"
              >
                {renderInlineMarkdown(p)}
              </p>
            ))}

            {sec.callout && (
              <div
                className={`rounded-xl border-l-4 border border-[#E2E8F0] dark:border-white/[0.07] bg-white dark:bg-[#22252C] px-4 py-3.5 space-y-1 ${
                  sec.callout.kind === 'pitfall'
                    ? 'border-l-rose-500'
                    : sec.callout.kind === 'complexity'
                      ? 'border-l-emerald-500'
                      : 'border-l-course-accent'
                }`}
              >
                <div className="text-[11.5px] font-mono uppercase tracking-wider text-[#64748B] dark:text-zinc-400 font-semibold">
                  {sec.callout.kind} · {sec.callout.title}
                </div>
                <p className="text-[14px] leading-relaxed text-slate-700 dark:text-zinc-300">
                  {renderInlineMarkdown(sec.callout.body)}
                </p>
              </div>
            )}

            {sec.workedExample && (
              <div className="rounded-xl border border-course-accent/35 bg-course-accent/[0.05] dark:bg-course-accent/[0.08] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
                    Worked Example · {sec.workedExample.title}
                  </span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/80 dark:bg-[#1A1D24] border border-[#E2E8F0] dark:border-white/[0.08] text-[#0F172A] dark:text-zinc-200">
                    Input: {sec.workedExample.input}
                  </span>
                </div>
                <ol className="list-decimal pl-5 space-y-1 text-[14px] leading-relaxed text-slate-700 dark:text-zinc-300">
                  {sec.workedExample.walkthroughSteps.map((step, sIdx) => (
                    <li key={sIdx}>{renderInlineMarkdown(step)}</li>
                  ))}
                </ol>
                <div className="font-mono text-[12px] pt-1.5 border-t border-course-accent/20 text-emerald-600 dark:text-emerald-400">
                  Result: {sec.workedExample.output}
                </div>
              </div>
            )}

            {sec.table && (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-white/[0.07]">
                {sec.table.caption && (
                  <div className="px-4 py-2 bg-slate-50 dark:bg-[#1E2128] border-b border-[#E2E8F0] dark:border-white/[0.07] text-[12px] font-semibold text-[#64748B] dark:text-zinc-300">
                    {sec.table.caption}
                  </div>
                )}
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="bg-slate-100 dark:bg-[#21242B] border-b border-[#E2E8F0] dark:border-white/[0.07]">
                    <tr>
                      {sec.table.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-4 py-2.5 font-mono text-[11.5px] font-semibold text-[#64748B] dark:text-zinc-400"
                        >
                          {renderInlineMarkdown(header)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/[0.06]">
                    {sec.table.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="bg-white dark:bg-[#1A1D24]">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-2.5 text-[#0F172A] dark:text-zinc-200 font-mono text-[12.5px]"
                          >
                            {renderInlineMarkdown(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {sec.codeBlock && (
              <div className="rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-white/[0.08] bg-[#12141A] text-zinc-100">
                <div className="h-10 px-3.5 bg-[#1A1D25] border-b border-white/[0.07] flex items-center justify-between text-[12px] font-mono text-zinc-300">
                  <span>{sec.codeBlock.filename}</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(sec.id, sec.codeBlock!.code)}
                      className="h-7 px-2.5 rounded bg-white/[0.06] hover:bg-white/[0.12] inline-flex items-center gap-1.5 text-zinc-200 transition-colors"
                    >
                      {copiedId === sec.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === sec.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    {sec.codeBlock.runnableInIde && (
                      <button
                        type="button"
                        onClick={() => onTryInIde(sec.codeBlock!)}
                        className="h-7 px-2.5 rounded bg-course-accent/15 hover:bg-course-accent/25 border border-course-accent/40 text-course-ink dark:text-course-accent inline-flex items-center gap-1.5 transition-colors font-medium"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>Try in IDE</span>
                      </button>
                    )}
                  </div>
                </div>
                <pre className="p-4 overflow-x-auto font-mono text-[13px] leading-[1.65] text-zinc-200">
                  <code>{sec.codeBlock.code}</code>
                </pre>
              </div>
            )}
          </section>
        ))}

        {keyTakeaways.length > 0 && (
          <div className="rounded-xl bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.07] p-5 space-y-2.5 mt-6">
            <div className="text-[11px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
              Key Takeaways
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-[14.5px] leading-relaxed text-slate-700 dark:text-zinc-300">
              {keyTakeaways.map((item, idx) => (
                <li key={idx}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="pt-8 mt-8 border-t border-[#E2E8F0] dark:border-white/[0.07] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onPrev}
            disabled={!hasPrev}
            className="h-9 px-4 rounded-lg text-[13px] font-medium inline-flex items-center gap-1.5 bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.08] text-[#0F172A] dark:text-zinc-200 hover:border-course-accent disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={onCompleteAndContinue}
            data-testid="notes-complete-continue"
            className="h-9 px-5 rounded-lg text-[13px] font-semibold bg-course-accent hover:bg-course-strong text-course-fg inline-flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <span>
              {isCompleted
                ? hasNext
                  ? 'Continue'
                  : 'Completed'
                : hasNext
                  ? 'Mark Complete & Continue'
                  : 'Mark Complete'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {attribution && (
          <footer className="pt-2 text-[12px] text-[#64748B] dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              {attribution.sourceName} · {attribution.license}
            </span>
            {attribution.sourceUrl && (
              <a
                href={attribution.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-course-ink dark:text-course-accent hover:underline"
              >
                Source Reference
              </a>
            )}
          </footer>
        )}
      </article>

      {/* Sticky On This Page Outline */}
      {outlineHeadings.length >= 2 && (
        <aside
          aria-label="On This Page"
          data-testid="notes-toc-outline"
          className="hidden xl:block w-[220px] shrink-0 sticky top-6 self-start rounded-xl border border-[#E2E8F0] dark:border-white/[0.07] bg-white/80 dark:bg-[#22252C]/80 backdrop-blur p-4 space-y-2.5 max-h-[calc(100vh-120px)] overflow-y-auto"
        >
          <div className="text-[11px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
            On This Page
          </div>
          <nav className="space-y-1.5">
            {outlineHeadings.map((h) => (
              <a
                key={h.id}
                href={`#${h.id}`}
                className={`block text-[12.5px] leading-snug text-[#64748B] dark:text-zinc-400 hover:text-course-ink dark:hover:text-course-accent transition-colors ${
                  h.level === 3 ? 'pl-3 text-[12px]' : 'font-medium'
                }`}
              >
                {h.text}
              </a>
            ))}
          </nav>
        </aside>
      )}
    </div>
  );
};
