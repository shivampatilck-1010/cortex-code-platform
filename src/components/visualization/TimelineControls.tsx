'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  FastForward, 
  ChevronLeft, 
  ChevronRight,
  Gauge,
  CheckCircle2
} from 'lucide-react';
import { TraceEvent } from '@/lib/visualization/types';
import { getStepSummary } from '@/lib/visualization/state-engine';

interface TimelineControlsProps {
  currentStep: number;
  totalSteps: number;
  currentEvent: TraceEvent;
  onStepChange: (step: number) => void;
  disabled?: boolean;
  isPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  blockForward?: boolean;
  isDarkMode?: boolean;
}

export const TimelineControls: React.FC<TimelineControlsProps> = ({
  currentStep,
  totalSteps,
  currentEvent,
  onStepChange,
  disabled = false,
  isPlaying: controlledIsPlaying,
  onPlayingChange,
  blockForward = false,
  isDarkMode = true,
}) => {
  const [internalIsPlaying, setInternalIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1); // 0.5x, 1x, 2x, 4x
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const isPlaying = controlledIsPlaying !== undefined ? controlledIsPlaying : internalIsPlaying;
  const setIsPlaying = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === 'function' ? next(isPlaying) : next;
      if (resolved && blockForward) {
        if (onPlayingChange) onPlayingChange(false);
        else setInternalIsPlaying(false);
        return;
      }
      if (onPlayingChange) {
        onPlayingChange(resolved);
      } else {
        setInternalIsPlaying(resolved);
      }
    },
    [isPlaying, blockForward, onPlayingChange]
  );

  useEffect(() => {
    if (blockForward && isPlaying) {
      setIsPlaying(false);
    }
  }, [blockForward, isPlaying, setIsPlaying]);

  const stepForward = useCallback(() => {
    if (blockForward) {
      setIsPlaying(false);
      return;
    }
    if (currentStep < totalSteps - 1) {
      onStepChange(currentStep + 1);
    } else {
      setIsPlaying(false);
    }
  }, [blockForward, currentStep, totalSteps, onStepChange, setIsPlaying]);

  const stepBackward = useCallback(() => {
    if (currentStep > 0) {
      onStepChange(currentStep - 1);
    }
  }, [currentStep, onStepChange]);

  // Autoplay Loop
  useEffect(() => {
    if (isPlaying && totalSteps > 0) {
      const intervalMs = Math.max(100, Math.round(1000 / playbackSpeed));
      timerRef.current = setInterval(() => {
        stepForward();
      }, intervalMs);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, playbackSpeed, stepForward, totalSteps]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input, textarea, contenteditable, or inside Monaco Editor
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable ||
        Boolean(target?.closest('.monaco-editor')) ||
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.isContentEditable ||
        Boolean(activeEl?.closest('.monaco-editor'))
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBackward();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!blockForward) stepForward();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (!blockForward) setIsPlaying((p) => !p);
      } else if (e.key === 'Home') {
        e.preventDefault();
        onStepChange(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        if (!blockForward) onStepChange(totalSteps - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stepBackward, stepForward, onStepChange, totalSteps, blockForward, setIsPlaying]);

  if (totalSteps === 0) return null;

  const summary = getStepSummary(currentEvent);
  const progressPercent = Math.round(((currentStep + 1) / totalSteps) * 100);
  const isFinished = currentStep === totalSteps - 1;

  return (
    <div
      className={`border-t px-3 py-2.5 text-xs select-none shrink-0 ${
        isDarkMode ? 'bg-[#121318] border-[#1F2024]' : 'bg-zinc-50 border-zinc-200'
      }`}
    >
      {/* Top: Current Event Summary Banner & Step Counter */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <div className="flex items-center space-x-2 min-w-0 flex-1">
          <span className="px-2 py-0.5 rounded bg-[#06B6D4]/10 text-[#06B6D4] font-mono text-[10px] font-bold border border-[#06B6D4]/30 flex-shrink-0 whitespace-nowrap">
            Line {currentEvent.line}
          </span>
          <span
            className={`font-mono text-xs truncate ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}
            title={summary}
          >
            {summary}
          </span>
        </div>
        <div
          className={`flex items-center space-x-2 font-mono text-[11px] flex-shrink-0 whitespace-nowrap ${
            isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'
          }`}
        >
          <span>
            Step <strong className={isDarkMode ? 'text-white' : 'text-zinc-900'}>{currentStep + 1}</strong> of{' '}
            <strong className={isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-700'}>{totalSteps}</strong>
          </span>
          <span
            className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
              isDarkMode ? 'bg-[#1C1E26] text-[#A1A1AA]' : 'bg-zinc-200 text-zinc-700'
            }`}
          >
            {progressPercent}%
          </span>
          {isFinished && (
            <span
              className={`flex items-center space-x-1 px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                isDarkMode
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/40'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              <CheckCircle2 className={`w-3 h-3 ${isDarkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />
              <span>Finished</span>
            </span>
          )}
        </div>
      </div>

      {/* Middle: Timeline Scrubber Bar with Progress Fill */}
      <div className="relative mb-2.5 flex items-center">
        <div 
          className="absolute left-0 h-1.5 bg-[#FF9100] rounded-l-lg pointer-events-none"
          style={{ width: `${(currentStep / Math.max(1, totalSteps - 1)) * 100}%` }}
        />
        <input
          type="range"
          min={0}
          max={totalSteps - 1}
          value={currentStep}
          disabled={disabled}
          onChange={(e) => {
            const nextStep = parseInt(e.target.value, 10);
            if (blockForward && nextStep > currentStep) {
              return;
            }
            setIsPlaying(false);
            onStepChange(nextStep);
          }}
          className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[#FF9100] focus:outline-none relative z-10 opacity-70 hover:opacity-100 transition-opacity ${
            isDarkMode ? 'bg-[#1F212B]' : 'bg-zinc-300'
          }`}
        />
      </div>

      {/* Bottom: Playback & Step Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center flex-wrap gap-1.5">
          {/* Restart */}
          <button
            onClick={() => {
              setIsPlaying(false);
              onStepChange(0);
            }}
            disabled={disabled || currentStep === 0}
            className={`p-1.5 rounded border disabled:opacity-40 transition ${
              isDarkMode
                ? 'bg-[#181920] hover:bg-[#22242D] text-[#A1A1AA] hover:text-white border-[#2B2D38]'
                : 'bg-white hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900 border-zinc-300'
            }`}
            title="Start of Execution (Home)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Step Backward */}
          <button
            onClick={() => {
              setIsPlaying(false);
              stepBackward();
            }}
            disabled={disabled || currentStep === 0}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded border font-mono text-xs font-semibold disabled:opacity-40 transition ${
              isDarkMode
                ? 'bg-[#181920] hover:bg-[#22242D] text-[#E4E4E7] border-[#2B2D38]'
                : 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-300'
            }`}
            title="Step Backward (Left Arrow)"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back</span>
          </button>

          {/* Play / Pause */}
          <button
            onClick={() => {
              if (blockForward) return;
              setIsPlaying((p) => !p);
            }}
            disabled={disabled || blockForward || (currentStep >= totalSteps - 1 && !isPlaying)}
            className="flex items-center space-x-1.5 px-3 py-1 rounded bg-[#FF9100] hover:bg-[#E08000] text-black font-semibold font-mono text-xs shadow-sm disabled:opacity-40 transition whitespace-nowrap"
            title={blockForward ? 'Answer or reveal prediction challenge to continue' : 'Play / Pause (Space)'}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>

          {/* Step Forward */}
          <button
            onClick={() => {
              if (blockForward) return;
              setIsPlaying(false);
              stepForward();
            }}
            disabled={disabled || blockForward || currentStep === totalSteps - 1}
            className={`flex items-center space-x-1 px-2 py-1 rounded border font-mono text-xs font-semibold disabled:opacity-40 transition whitespace-nowrap ${
              isDarkMode
                ? 'bg-[#181920] hover:bg-[#22242D] text-[#E4E4E7] border-[#2B2D38]'
                : 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-300'
            }`}
            title={blockForward ? 'Answer or reveal prediction challenge to step forward' : 'Step Forward (Right Arrow)'}
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Jump to End */}
          <button
            onClick={() => {
              if (blockForward) return;
              setIsPlaying(false);
              onStepChange(totalSteps - 1);
            }}
            disabled={disabled || blockForward || currentStep === totalSteps - 1}
            className={`p-1.5 rounded border disabled:opacity-40 transition ${
              isDarkMode
                ? 'bg-[#181920] hover:bg-[#22242D] text-[#A1A1AA] hover:text-white border-[#2B2D38]'
                : 'bg-white hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900 border-zinc-300'
            }`}
            title={blockForward ? 'Answer or reveal prediction challenge to jump to end' : 'End of Execution (End)'}
          >
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Speed Selector */}
        <div className="flex items-center space-x-1 text-[11px] font-mono shrink-0">
          <Gauge className={`w-3.5 h-3.5 mr-1 hidden sm:inline ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`} />
          {[0.5, 1, 2, 4].map((speed) => (
            <button
              key={speed}
              onClick={() => setPlaybackSpeed(speed)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${
                playbackSpeed === speed
                  ? 'bg-[#06B6D4]/20 border-[#06B6D4] text-[#06B6D4]'
                  : isDarkMode
                  ? 'bg-[#181920] border-[#2B2D38] text-[#71717A] hover:text-white'
                  : 'bg-white border-zinc-300 text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
