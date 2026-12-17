'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, X } from 'lucide-react';

export interface TourStep {
  id: string;
  selector: string;
  title: string;
  description: string;
  placement?: 'right' | 'left' | 'top' | 'bottom';
}

export const IDE_TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    selector: '[data-testid="cortex-ide-shell"]',
    title: 'Welcome to Cortex Cloud IDE',
    description:
      'Take a quick 1-minute tour of the workspace. You can jump between your projects, code visualizer, practice challenges, and local AI assistant from right here.',
    placement: 'bottom',
  },
  {
    id: 'activity-rail',
    selector: '[data-testid="global-activity-rail"]',
    title: 'Navigation Rail',
    description:
      'Use the left rail to switch between File Explorer, Practice Hub, Benchmark Split Workspace, and Reference Docs.',
    placement: 'right',
  },
  {
    id: 'explorer',
    selector: '[data-testid="ide-new-file-tab-btn"]',
    title: 'Create Files & Projects',
    description:
      'Create new files or folders in your workspace. Signed-in users start with a clean Explorer ready for your first project.',
    placement: 'bottom',
  },
  {
    id: 'run',
    selector: '[data-testid="ide-run-btn"]',
    title: 'Run & Execute Code',
    description:
      'Compile and run your code across 16+ programming languages with stdin input and automated test cases.',
    placement: 'bottom',
  },
  {
    id: 'visualize',
    selector: '[data-testid="ide-visualize-btn"]',
    title: 'Step-by-Step Code Visualizer',
    description:
      'Trace execution line by line, inspect variables and call stacks, and visualize how your code runs.',
    placement: 'bottom',
  },
  {
    id: 'practice',
    selector: '[data-testid="rail-nav-practice"]',
    title: 'Practice Hub',
    description:
      'Solve 290+ DSA, Programming, and SQL challenges with class-only solution templates, notes, debugging, and question-scoped Local AI.',
    placement: 'right',
  },
  {
    id: 'workbench',
    selector: '[data-testid="ide-bottom-workbench"]',
    title: 'Workbench & Local AI',
    description:
      'Inspect Output, interactive Terminal, Automated Tests, Debugger, and chat with the in-browser Qwen3.5 Local AI Assistant.',
    placement: 'top',
  },
];

export interface IdeGuidedTourProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode?: boolean;
}

const TOOLTIP_WIDTH = 340;
const TOOLTIP_HEIGHT_EST = 220;
const VIEWPORT_PADDING = 16;

function computeTooltipPosition(
  rect: DOMRect | null,
  placement: TourStep['placement'] = 'bottom'
): React.CSSProperties {
  if (!rect || typeof window === 'undefined') {
    return {
      left: '50%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
    };
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(TOOLTIP_WIDTH, vw - VIEWPORT_PADDING * 2);
  let left = rect.left;
  let top = rect.bottom + 14;

  if (placement === 'right') {
    left = rect.right + 14;
    top = rect.top;
  } else if (placement === 'left') {
    left = rect.left - cardW - 14;
    top = rect.top;
  } else if (placement === 'top') {
    left = rect.left;
    top = rect.top - TOOLTIP_HEIGHT_EST - 14;
  } else {
    left = rect.left;
    top = rect.bottom + 14;
  }

  // Fallback if right/left overflows viewport horizontally
  if (left + cardW > vw - VIEWPORT_PADDING) {
    left = vw - cardW - VIEWPORT_PADDING;
  }
  if (left < VIEWPORT_PADDING) {
    left = VIEWPORT_PADDING;
  }

  // Fallback if top/bottom overflows viewport vertically
  if (top + TOOLTIP_HEIGHT_EST > vh - VIEWPORT_PADDING) {
    top = Math.max(VIEWPORT_PADDING, rect.top - TOOLTIP_HEIGHT_EST - 14);
  }
  if (top < VIEWPORT_PADDING) {
    top = Math.min(vh - TOOLTIP_HEIGHT_EST - VIEWPORT_PADDING, rect.bottom + 14);
    if (top < VIEWPORT_PADDING) top = VIEWPORT_PADDING;
  }

  return { left, top };
}

export const IdeGuidedTour: React.FC<IdeGuidedTourProps> = ({
  isOpen,
  onClose,
  isDarkMode = true,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(0);
    }
  }, [isOpen]);

  const measureTarget = useCallback(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const step = IDE_TOUR_STEPS[currentStep];
    if (!step || step.id === 'welcome') {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect(rect);
  }, [isOpen, currentStep]);

  useEffect(() => {
    if (!isOpen) return;
    measureTarget();
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, measureTarget]);

  const handleNext = useCallback(() => {
    if (currentStep >= IDE_TOUR_STEPS.length - 1) {
      onClose();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  }, [currentStep, onClose]);

  const handleBack = useCallback(() => {
    setCurrentStep((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight') {
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        handleBack();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleNext, handleBack]);

  if (!isOpen) return null;

  const step = IDE_TOUR_STEPS[currentStep];
  const isLastStep = currentStep === IDE_TOUR_STEPS.length - 1;
  const tooltipStyle = computeTooltipPosition(targetRect, step.placement);

  return (
    <>
      {targetRect ? (
        <>
          <div
            className="fixed inset-0 z-[109]"
            onClick={onClose}
            aria-hidden="true"
          />
          <div
            data-testid="ide-tour-spotlight"
            className="fixed z-[110] rounded-lg pointer-events-none transition-all duration-200"
            style={{
              left: targetRect.left - 6,
              top: targetRect.top - 6,
              width: targetRect.width + 12,
              height: targetRect.height + 12,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.72)',
              border: '2px solid rgba(255, 145, 0, 0.95)',
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 z-[110] bg-black/72 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-label={step.title}
        data-testid="ide-guided-tour"
        style={tooltipStyle}
        className={`fixed z-[111] w-[340px] max-w-[90vw] rounded-xl shadow-2xl border p-4 font-sans transition-all duration-200 ${
          isDarkMode
            ? 'bg-[#111216] text-[#F5F5F5] border-[#282A36]'
            : 'bg-white text-zinc-900 border-black/[0.1]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-heading font-semibold uppercase tracking-wider text-[#FF9100]">
            <Compass className="w-3.5 h-3.5" />
            <span>
              Step {currentStep + 1} of {IDE_TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close Tour"
            aria-label="Close Tour"
            className={`h-6 w-6 inline-flex items-center justify-center rounded-md transition-colors ${
              isDarkMode
                ? 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#181920]'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.06]'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <h3 className="text-[15px] font-heading font-semibold tracking-tight mb-1.5">
          {step.title}
        </h3>
        <p
          className={`text-[12.5px] font-sans leading-relaxed mb-4 ${
            isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
          }`}
        >
          {step.description}
        </p>

        <div className="flex items-center justify-center gap-1.5 mb-4">
          {IDE_TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setCurrentStep(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === currentStep
                  ? 'w-5 bg-[#FF9100]'
                  : isDarkMode
                    ? 'w-1.5 bg-[#282A36] hover:bg-[#22242D]'
                    : 'w-1.5 bg-zinc-300 hover:bg-zinc-400'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            data-testid="ide-tour-skip"
            className={`text-[12px] font-sans font-medium px-2 py-1 rounded-md transition-colors ${
              isDarkMode
                ? 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#181920]'
                : 'text-zinc-500 hover:text-zinc-800 hover:bg-black/[0.04]'
            }`}
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleBack}
              disabled={currentStep === 0}
              data-testid="ide-tour-back"
              className={`h-8 px-2.5 rounded-lg text-[12px] font-sans font-medium inline-flex items-center gap-1 border transition-colors disabled:opacity-40 disabled:pointer-events-none ${
                isDarkMode
                  ? 'bg-[#181920] hover:bg-[#22242D] border-[#282A36] text-[#F5F5F5]'
                  : 'border-black/[0.1] text-zinc-700 hover:bg-black/[0.04]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              data-testid="ide-tour-next"
              className="h-8 px-3 rounded-lg font-sans bg-[#FF9100] hover:bg-[#E68200] text-[#0B0C0E] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <span>{isLastStep ? 'Finish Tour' : 'Next'}</span>
              {!isLastStep && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default IdeGuidedTour;
