'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Layers,
  RotateCcw,
  Shuffle,
  Zap,
} from 'lucide-react';
import type { CourseAttribution, NotesCodeBlock, RevisionLesson } from '@/types/learn';

interface RevisionLessonViewProps {
  lesson: RevisionLesson;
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

function renderInlineCode(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[12.5px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/[0.08] text-course-ink dark:text-course-accent"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const RevisionLessonView: React.FC<RevisionLessonViewProps> = ({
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
  const [cardOrder, setCardOrder] = useState<number[]>(() =>
    lesson.flashcards.map((_, idx) => idx)
  );
  const [deckPos, setDeckPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedIds, setReviewedIds] = useState<Record<string, boolean>>({});
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  useEffect(() => {
    setCardOrder(lesson.flashcards.map((_, idx) => idx));
    setDeckPos(0);
    setFlipped(false);
    setReviewedIds({});
    setCopiedSnippet(false);
  }, [lesson.id, lesson.flashcards]);

  const totalCards = cardOrder.length;
  const currentCardIndex = cardOrder[deckPos] ?? 0;
  const activeCard = lesson.flashcards[currentCardIndex];
  const reviewedCount = Object.values(reviewedIds).filter(Boolean).length;

  const handleFlip = () => {
    setFlipped((f) => {
      const next = !f;
      if (next && activeCard) {
        setReviewedIds((prev) => ({ ...prev, [activeCard.id]: true }));
      }
      return next;
    });
  };

  const handleShuffle = () => {
    const shuffled = [...cardOrder];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    setCardOrder(shuffled);
    setDeckPos(0);
    setFlipped(false);
  };

  const handleCopy = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
    }
    setCopiedSnippet(true);
    window.setTimeout(() => setCopiedSnippet(false), 1500);
  };

  return (
    <article className="space-y-7" data-testid="revision-lesson-view">
      {/* Header */}
      <div className="space-y-2 border-b border-[#E2E8F0] dark:border-white/[0.07] pb-5">
        <div className="inline-flex items-center gap-2 text-[11.5px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
          <Zap className="w-3.5 h-3.5" />
          <span>
            Module {moduleIndex + 1} · {moduleTitle} · Quick Revision · ~{lesson.estimatedMins}m
          </span>
        </div>
        <h1 className="text-[26px] font-bold tracking-tight leading-tight text-[#0F172A] dark:text-white">
          {lesson.title}
        </h1>
      </div>

      {/* High-Yield Rapid Recap */}
      {lesson.summaryPoints.length > 0 && (
        <section className="rounded-xl bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.07] p-5 space-y-2.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-course-ink dark:text-course-accent font-semibold">
            High-Yield Summary Sheet
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-[14px] leading-relaxed text-slate-700 dark:text-zinc-300">
            {lesson.summaryPoints.map((pt, idx) => (
              <li key={idx}>{renderInlineCode(pt)}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Compact Reference / Formula / Complexity Tables */}
      {lesson.referenceTables.map((tbl) => (
        <section key={tbl.id} className="space-y-2.5">
          <h2 className="text-[16px] font-bold tracking-tight text-[#0F172A] dark:text-white">
            {tbl.title}
          </h2>
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-white/[0.07]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="bg-slate-100 dark:bg-[#21242B] border-b border-[#E2E8F0] dark:border-white/[0.07]">
                <tr>
                  {tbl.headers.map((header, hIdx) => (
                    <th
                      key={hIdx}
                      className="px-4 py-2.5 font-mono text-[11.5px] font-semibold text-[#64748B] dark:text-zinc-400"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/[0.06]">
                {tbl.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="bg-white dark:bg-[#1A1D24]">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-4 py-2.5 text-[#0F172A] dark:text-zinc-200 font-mono text-[12.5px] align-top"
                      >
                        {renderInlineCode(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {/* Mistake vs Fix Grid */}
      {lesson.commonMistakes.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-[16px] font-bold tracking-tight text-[#0F172A] dark:text-white">
            <AlertTriangle className="w-4 h-4 text-course-ink dark:text-course-accent" />
            <span>Common Exam & Coding Pitfalls</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {lesson.commonMistakes.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E2E8F0] dark:border-white/[0.07] bg-white dark:bg-[#22252C] p-4 space-y-2"
              >
                <div className="text-[12.5px] font-semibold text-rose-500">
                  Pitfall: {renderInlineCode(item.mistake)}
                </div>
                <p className="text-[12.5px] leading-relaxed text-[#64748B] dark:text-zinc-400">
                  {renderInlineCode(item.whyItFails)}
                </p>
                <div className="text-[12.5px] leading-relaxed text-emerald-600 dark:text-emerald-400 pt-1 border-t border-[#E2E8F0] dark:border-white/[0.06]">
                  <span className="font-semibold">Fix: </span>
                  {renderInlineCode(item.fix)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Template Code Snippet */}
      {lesson.quickSnippet && (
        <section className="space-y-2">
          <div className="text-[14px] font-bold tracking-tight text-[#0F172A] dark:text-white">
            Reference Pattern Template
          </div>
          <div className="rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-white/[0.08] bg-[#12141A] text-zinc-100">
            <div className="h-10 px-3.5 bg-[#1A1D25] border-b border-white/[0.07] flex items-center justify-between text-[12px] font-mono text-zinc-300">
              <span>{lesson.quickSnippet.filename}</span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy(lesson.quickSnippet!.code)}
                  className="h-7 px-2.5 rounded bg-white/[0.06] hover:bg-white/[0.12] inline-flex items-center gap-1.5 text-zinc-200 transition-colors"
                >
                  {copiedSnippet ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedSnippet ? 'Copied' : 'Copy'}</span>
                </button>
                {lesson.quickSnippet.runnableInIde && (
                  <button
                    type="button"
                    onClick={() => onTryInIde(lesson.quickSnippet!)}
                    className="h-7 px-2.5 rounded bg-course-accent/15 hover:bg-course-accent/25 border border-course-accent/40 text-course-ink dark:text-course-accent inline-flex items-center gap-1.5 transition-colors font-medium"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Try in IDE</span>
                  </button>
                )}
              </div>
            </div>
            <pre className="p-4 overflow-x-auto font-mono text-[13px] leading-[1.65] text-zinc-200">
              <code>{lesson.quickSnippet.code}</code>
            </pre>
          </div>
        </section>
      )}

      {/* Interactive Active-Recall Flashcard Deck */}
      {totalCards > 0 && activeCard && (
        <section className="space-y-3" data-testid="revision-flashcard-deck">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-course-ink dark:text-course-accent" />
              <h2 className="text-[16px] font-bold tracking-tight text-[#0F172A] dark:text-white">
                Active-Recall Flashcards
              </h2>
              <span className="text-[12px] font-mono text-[#64748B] dark:text-zinc-400">
                ({reviewedCount}/{totalCards} reviewed)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShuffle}
                className="h-8 px-3 rounded-lg text-[12px] font-medium bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.08] hover:border-course-accent inline-flex items-center gap-1.5 transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCardOrder(lesson.flashcards.map((_, idx) => idx));
                  setDeckPos(0);
                  setFlipped(false);
                }}
                className="h-8 px-3 rounded-lg text-[12px] font-medium bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.08] hover:border-course-accent inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFlip}
            data-testid="revision-flashcard-card"
            className="w-full min-h-[190px] rounded-2xl border border-[#E2E8F0] dark:border-white/[0.09] bg-white dark:bg-[#22252C] hover:border-course-accent/65 p-6 text-left flex flex-col justify-between transition-colors shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="px-2.5 py-0.5 rounded bg-course-accent/15 text-course-ink dark:text-course-accent font-mono text-[11px] font-semibold uppercase tracking-wider">
                {activeCard.topicTag || (flipped ? 'Answer' : 'Prompt')}
              </span>
              <span className="text-[11.5px] font-mono text-[#64748B] dark:text-zinc-400">
                Card {deckPos + 1} / {totalCards} · {flipped ? 'Answer shown' : 'Click to flip'}
              </span>
            </div>

            <div className="my-auto py-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#64748B] dark:text-zinc-400 mb-1.5">
                {flipped ? 'Key Explanation' : 'Concept Question'}
              </div>
              <p className="text-[15.5px] leading-relaxed font-medium text-[#0F172A] dark:text-white">
                {renderInlineCode(flipped ? activeCard.back : activeCard.front)}
              </p>
            </div>

            <div className="flex items-center justify-between text-[12px] text-[#64748B] dark:text-zinc-400">
              <span>{flipped ? 'Click again to hide answer' : 'Click card to reveal answer'}</span>
              {reviewedIds[activeCard.id] && (
                <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Reviewed</span>
                </span>
              )}
            </div>
          </button>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={deckPos === 0}
              onClick={() => {
                setDeckPos((p) => Math.max(0, p - 1));
                setFlipped(false);
              }}
              className="h-8 px-3.5 rounded-lg text-[12.5px] font-medium bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.08] disabled:opacity-40"
            >
              Previous Card
            </button>
            <button
              type="button"
              disabled={deckPos >= totalCards - 1}
              onClick={() => {
                setDeckPos((p) => Math.min(totalCards - 1, p + 1));
                setFlipped(false);
              }}
              className="h-8 px-3.5 rounded-lg text-[12.5px] font-medium bg-white dark:bg-[#22252C] border border-[#E2E8F0] dark:border-white/[0.08] disabled:opacity-40"
            >
              Next Card
            </button>
          </div>
        </section>
      )}

      {/* Footer Navigation */}
      <div className="pt-6 mt-6 border-t border-[#E2E8F0] dark:border-white/[0.07] flex items-center justify-between gap-3">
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
  );
};
