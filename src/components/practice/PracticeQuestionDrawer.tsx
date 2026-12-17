'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Circle, Clock, Search, X } from 'lucide-react';
import type { Challenge } from '@/lib/challenges/challenges-data';

export interface PracticeQuestionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onBackToHub: () => void;
  problems: Challenge[];
  activeProblemId: string;
  problemStatuses?: Record<string, 'unsolved' | 'attempted' | 'solved' | undefined>;
  onSelectProblem: (challenge: Challenge) => void;
}

const DIFFICULTY_OPTIONS: Array<'All' | 'Easy' | 'Medium' | 'Hard'> = [
  'All',
  'Easy',
  'Medium',
  'Hard',
];

export const PracticeQuestionDrawer: React.FC<PracticeQuestionDrawerProps> = ({
  isOpen,
  onClose,
  onBackToHub,
  problems,
  activeProblemId,
  problemStatuses = {},
  onSelectProblem,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All');

  const filteredProblems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return problems.filter((c) => {
      const matchesDifficulty = difficultyFilter === 'All' || c.difficulty === difficultyFilter;
      if (!matchesDifficulty) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.track.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [problems, searchTerm, difficultyFilter]);

  const handleSelect = (challenge: Challenge) => {
    onSelectProblem(challenge);
    onClose();
  };

  const getDifficultyBadgeClass = (diff: Challenge['difficulty']) => {
    switch (diff) {
      case 'Easy':
        return 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10';
      case 'Medium':
        return 'text-amber-600 dark:text-amber-400 bg-amber-500/10';
      case 'Hard':
        return 'text-rose-600 dark:text-rose-400 bg-rose-500/10';
    }
  };

  return (
    <>
      <div
        aria-hidden={!isOpen}
        onClick={onClose}
        className={`absolute inset-0 z-40 bg-black/40 backdrop-blur-[1px] transition-opacity duration-200 ease-out ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />
      <aside
        data-testid="practice-question-drawer"
        aria-label="Practice Hub Questions"
        className={`absolute inset-y-0 left-0 z-50 w-[360px] max-w-[88vw] flex flex-col font-sans bg-white dark:bg-[#0F0F12] border-r border-black/[0.08] dark:border-[#20222A] shadow-2xl transform transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0 visible' : '-translate-x-full invisible pointer-events-none'
        }`}
      >
        <div className="h-11 px-3.5 border-b border-black/[0.07] dark:border-[#20222A] flex items-center justify-between gap-2 shrink-0 bg-[#F7F7F8] dark:bg-[#111216]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-heading font-semibold text-zinc-900 dark:text-[#F5F5F5] truncate">
              Practice Hub
            </span>
            <span className="px-1.5 py-0.5 rounded text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-black/[0.05] dark:bg-white/[0.07]">
              {filteredProblems.length}/{problems.length}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onBackToHub();
              }}
              title="Back to Practice Hub Overview"
              data-testid="practice-drawer-hub-overview"
              className="h-7 px-2 inline-flex items-center gap-1 rounded-md text-[11.5px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Hub Overview</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close Question List"
              aria-label="Close Question List"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 border-b border-black/[0.07] dark:border-white/[0.07] space-y-2 shrink-0">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search problems, topics, tracks..."
              data-testid="practice-drawer-search"
              className="w-full h-8 pl-8 pr-2.5 rounded-md text-[12px] bg-zinc-100 dark:bg-[#0B0C0E] text-zinc-900 dark:text-[#F5F5F5] placeholder:text-[#71717A] border border-black/[0.06] dark:border-[#282A36] focus:outline-none focus:border-[#FF9100]"
            />
          </div>
          <div className="flex items-center gap-1">
            {DIFFICULTY_OPTIONS.map((diff) => {
              const active = difficultyFilter === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[#FF9100]/15 text-[#E68200] dark:text-[#FF9100]'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-[#F5F5F5] hover:bg-black/[0.04] dark:hover:bg-[#181920]'
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05] dark:divide-white/[0.05]">
          {filteredProblems.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-zinc-500">
              No matching questions found.
            </div>
          ) : (
            filteredProblems.map((c, idx) => {
              const status = problemStatuses[c.id] ?? 'unsolved';
              const isActive = c.id === activeProblemId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelect(c)}
                  data-testid={`practice-drawer-item-${c.id}`}
                  className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 transition-colors ${
                    isActive
                      ? 'bg-amber-500/10 border-l-2 border-amber-500'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04] border-l-2 border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">
                      {status === 'solved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : status === 'attempted' ? (
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-600" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {idx + 1}. {c.title}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {c.track} &middot; {c.category}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded text-[10.5px] font-medium ${getDifficultyBadgeClass(
                      c.difficulty
                    )}`}
                  >
                    {c.difficulty}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
};
