'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  MessageSquareCode,
  Check,
  X,
  AlertTriangle,
  ArrowRight,
  Code2,
  RefreshCw
} from 'lucide-react';
import { AIFixResult } from '@/lib/ai/assistant';
import { CortexLogo } from '@/components/brand/CortexLogo';

interface InlineQuickFixWidgetProps {
  isOpen: boolean;
  onClose: () => void;
  fixResult?: AIFixResult | null;
  onApplyExplanationComment: (comment: string, line: number, commentedCode?: string) => void;
  onApplyLiveFix: (fix: AIFixResult) => void;
  isDarkMode?: boolean;
  isAnalyzing?: boolean;
}

export const InlineQuickFixWidget: React.FC<InlineQuickFixWidgetProps> = ({
  isOpen,
  onClose,
  fixResult,
  onApplyExplanationComment,
  onApplyLiveFix,
  isDarkMode = true,
  isAnalyzing = false,
}) => {
  const [viewMode, setViewMode] = useState<'choice' | 'live_preview'>('choice');
  const [isApplying, setIsApplying] = useState(false);

  // Reset view mode on new fix result or open
  useEffect(() => {
    if (isOpen) {
      setViewMode('choice');
      setIsApplying(false);
    }
  }, [isOpen, fixResult]);

  // Keyboard navigation: 1 for Explain, 2 for Fix, Enter for Accept, Esc for Close
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept if focus is inside Monaco editor, an input, textarea, or contenteditable
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      const inMonaco =
        Boolean(target?.closest('.monaco-editor')) ||
        Boolean(activeEl?.closest('.monaco-editor'));
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable ||
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.isContentEditable;

      if (e.key === 'Escape') {
        if (inMonaco) return;
        e.preventDefault();
        onClose();
        return;
      }

      if (!fixResult || inMonaco || inInput) {
        return;
      }

      if (viewMode === 'choice') {
        if (e.key === '1') {
          e.preventDefault();
          handleExplain();
        } else if (e.key === '2') {
          e.preventDefault();
          setViewMode('live_preview');
        }
      } else if (viewMode === 'live_preview') {
        if (e.key === '1') {
          e.preventDefault();
          setViewMode('choice');
        } else if (e.key === 'Enter' && !isApplying) {
          e.preventDefault();
          handleAcceptFix();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, viewMode, fixResult, isApplying]);

  if (!isOpen) return null;

  const targetLine = fixResult?.targetLine || 1;

  const handleExplain = () => {
    if (!fixResult) return;
    onApplyExplanationComment(fixResult.inlineComment, targetLine, fixResult.commentedCode);
    onClose();
  };

  const handleAcceptFix = async () => {
    if (!fixResult || isApplying) return;
    setIsApplying(true);
    try {
      await onApplyLiveFix(fixResult);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="absolute top-8 left-1/2 -translate-x-1/2 z-40 w-full max-w-xl px-4 animate-in fade-in slide-in-from-top-2 duration-150 select-none">
      <div className={`rounded-lg shadow-2xl overflow-hidden font-sans text-xs border ${
        isDarkMode
          ? 'bg-[#121316] border-[#ff9100]/40 text-[#e6edf3]'
          : 'bg-white border-amber-500/40 text-zinc-900'
      }`}>
        {/* Top Header Bar */}
        <div className={`px-3.5 py-2 border-b flex items-center justify-between ${
          isDarkMode
            ? 'bg-[#18191e] border-[#252830]'
            : 'bg-zinc-50 border-zinc-200'
        }`}>
          <div className="flex items-center space-x-2.5">
            <CortexLogo variant="icon" size="sm" />
            <span className={`font-heading font-black text-sm tracking-tight flex items-center space-x-1.5 ${
              isDarkMode ? 'text-white' : 'text-zinc-900'
            }`}>
              <span>Quick Fix</span>
              <span className={isDarkMode ? 'text-gray-600 font-normal' : 'text-zinc-400 font-normal'}>|</span>
              <span className="text-[#ff9100] font-mono text-xs">Line {targetLine}</span>
            </span>

            {/* Provider Pill */}
            <span className={`flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-heading font-semibold border ${
              isDarkMode
                ? 'bg-[#1e2026] border-[#2b2d36] text-gray-300'
                : 'bg-zinc-100 border-zinc-200 text-zinc-600'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Local Engine</span>
            </span>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={onClose}
              className={`p-1 rounded transition ${
                isDarkMode
                  ? 'text-gray-400 hover:text-white hover:bg-[#20222a]'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70'
              }`}
              title="Close (Esc)"
              aria-label="Close Quick Fix"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Loading State during analysis */}
        {isAnalyzing ? (
          <div className="p-8 flex flex-col items-center justify-center space-y-2">
            <RefreshCw className="w-5 h-5 text-[#ff9100] animate-spin" />
            <span className={`text-xs ${isDarkMode ? 'text-gray-300' : 'text-zinc-600'}`}>Analyzing code and preparing fix...</span>
          </div>
        ) : (
          <>
            {/* Diagnosis / Error Summary */}
            <div className={`px-3.5 py-2.5 border-b flex items-start space-x-2 ${
              isDarkMode ? 'bg-[#15161b] border-[#22242c]' : 'bg-amber-50/50 border-zinc-200'
            }`}>
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className={`font-heading font-bold text-xs leading-tight flex items-center justify-between ${
                  isDarkMode ? 'text-amber-300' : 'text-amber-800'
                }`}>
                  <span>{fixResult?.cause || `Error on line ${targetLine}`}</span>
                  {(fixResult?.errors?.length || 0) > 1 && (
                    <span className={`px-2 py-0.5 rounded text-xs font-heading font-bold border ${
                      isDarkMode
                        ? 'bg-amber-950/60 border-amber-600/40 text-amber-300'
                        : 'bg-amber-100 border-amber-300 text-amber-800'
                    }`}>
                      {fixResult?.errors?.length} Errors
                    </span>
                  )}
                </div>
                <div className={`text-xs mt-1 leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-zinc-600'}`}>
                  {fixResult?.explanation || 'Select an option below to resolve this error.'}
                </div>

                {/* Multi-Error Breakdown List */}
                {(fixResult?.errors?.length || 0) > 1 && fixResult?.errors && (
                  <div className="mt-2 space-y-1.5 max-h-28 overflow-y-auto pr-1">
                    {fixResult.errors.map((err, idx) => (
                      <div key={idx} className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded border ${
                        isDarkMode ? 'bg-[#0c0d10] border-[#1e2028]' : 'bg-white border-zinc-200'
                      }`}>
                        <span className="text-[#ff9100] font-heading font-bold flex-shrink-0">Line {err.line}</span>
                        <span className={`truncate mx-2 flex-1 ${isDarkMode ? 'text-gray-200' : 'text-zinc-800'}`}>{err.cause}</span>
                        <span className={`font-mono text-xs truncate max-w-[170px] flex-shrink-0 ${isDarkMode ? 'text-gray-400' : 'text-zinc-500'}`}>{err.inlineComment}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Mode 1: The 2 Options Choice Screen */}
            {viewMode === 'choice' ? (
              <div className="p-3.5 space-y-2.5">
                <div className={`text-xs font-heading font-semibold ${isDarkMode ? 'text-gray-400' : 'text-zinc-500'}`}>
                  Select an action:
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Option 1: Explanation with Inline Comment */}
                  <button
                    onClick={handleExplain}
                    className={`group p-3.5 rounded-lg border transition text-left flex flex-col justify-between ${
                      isDarkMode
                        ? 'border-[#252832] hover:border-[#ff9100]/60 bg-[#16171d] hover:bg-[#1a1b22]'
                        : 'border-zinc-200 hover:border-amber-500/60 bg-zinc-50 hover:bg-amber-50/40'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className={`w-6 h-6 rounded flex items-center justify-center group-hover:text-[#ff9100] transition ${
                          isDarkMode ? 'bg-[#20222a] text-gray-300' : 'bg-zinc-200/80 text-zinc-700'
                        }`}>
                          <MessageSquareCode className="w-3.5 h-3.5" />
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded font-heading font-bold ${
                          isDarkMode ? 'bg-[#20222a] text-gray-300' : 'bg-zinc-200 text-zinc-700'
                        }`}>1</span>
                      </div>
                      <div>
                        <h4 className={`font-heading font-bold group-hover:text-[#ff9100] text-sm transition ${
                          isDarkMode ? 'text-white' : 'text-zinc-900'
                        }`}>
                          {(fixResult?.errors?.length || 0) > 1 ? `1. Explain All Errors (${fixResult?.errors?.length})` : '1. Explain with Comments'}
                        </h4>
                        <p className={`text-xs mt-1 leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-zinc-600'}`}>
                          {(fixResult?.errors?.length || 0) > 1
                            ? `Inserts inline explanation comments beside all ${fixResult?.errors?.length} error lines.`
                            : `Adds an inline comment beside line ${targetLine} explaining why the error occurred.`}
                        </p>
                      </div>
                    </div>

                    <div className={`mt-2.5 pt-2 border-t flex items-center group-hover:text-[#ff9100] text-xs font-heading font-bold transition ${
                      isDarkMode ? 'border-[#22242e] text-gray-200' : 'border-zinc-200 text-zinc-800'
                    }`}>
                      <span>Insert Comments</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </div>
                  </button>

                  {/* Option 2: Live Auto-Fix */}
                  <button
                    onClick={() => setViewMode('live_preview')}
                    className={`group p-3.5 rounded-lg border transition text-left flex flex-col justify-between ${
                      isDarkMode
                        ? 'border-[#252832] hover:border-[#ff9100]/80 bg-[#16171d] hover:bg-[#1a1b22]'
                        : 'border-zinc-200 hover:border-amber-500/80 bg-zinc-50 hover:bg-amber-50/40'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="w-6 h-6 rounded bg-[#ff9100]/10 flex items-center justify-center text-[#ff9100]">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded font-heading font-bold ${
                          isDarkMode ? 'bg-[#20222a] text-gray-300' : 'bg-zinc-200 text-zinc-700'
                        }`}>2</span>
                      </div>
                      <div>
                        <h4 className={`font-heading font-bold group-hover:text-[#ff9100] text-sm transition ${
                          isDarkMode ? 'text-white' : 'text-zinc-900'
                        }`}>
                          {(fixResult?.errors?.length || 0) > 1 ? `2. Auto-Fix All Errors (${fixResult?.errors?.length})` : '2. Auto-Fix Code'}
                        </h4>
                        <p className={`text-xs mt-1 leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-zinc-600'}`}>
                          {(fixResult?.errors?.length || 0) > 1
                            ? `Directly patches all ${fixResult?.errors?.length} errors with live diff preview.`
                            : `Directly patches the code with live diff preview and validation.`}
                        </p>
                      </div>
                    </div>

                    <div className={`mt-2.5 pt-2 border-t flex items-center text-[#ff9100] text-xs font-heading font-bold transition ${
                      isDarkMode ? 'border-[#22242e]' : 'border-zinc-200'
                    }`}>
                      <span>Preview & Fix</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              /* Mode 2: Live Fix Preview */
              <div className="p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-heading font-bold flex items-center space-x-1.5 ${
                    isDarkMode ? 'text-white' : 'text-zinc-900'
                  }`}>
                    <Code2 className="w-4 h-4 text-[#ff9100]" />
                    <span>
                      {(fixResult?.errors?.length || 0) > 1
                        ? `Fix Preview (${fixResult?.errors?.length} Errors Repaired):`
                        : `Fix Preview (Line ${targetLine}):`}
                    </span>
                  </span>
                  <button
                    onClick={() => setViewMode('choice')}
                    className={`text-xs font-heading font-semibold hover:underline ${
                      isDarkMode ? 'text-gray-400 hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    Back to options [1]
                  </button>
                </div>

                {/* Diff Box: Multi-Error Cards or Single Error Diff */}
                {(fixResult?.errors?.length || 0) > 1 ? (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {fixResult?.errors?.map((err, idx) => (
                      <div key={idx} className={`border rounded p-2.5 font-mono text-xs space-y-1.5 ${
                        isDarkMode ? 'bg-[#0b0c0e] border-[#22242e]' : 'bg-zinc-50 border-zinc-200'
                      }`}>
                        <div className={`flex items-center justify-between text-[11px] pb-1 border-b ${
                          isDarkMode ? 'border-[#1c1e24]' : 'border-zinc-200'
                        }`}>
                          <span className="text-[#ff9100] font-heading font-bold">Line {err.line}</span>
                          <span className={`font-sans truncate ml-2 text-[11px] ${isDarkMode ? 'text-gray-300' : 'text-zinc-600'}`}>{err.cause}</span>
                        </div>
                        {err.originalSnippet && (
                          <div className={`flex items-start space-x-2 px-2 py-1 rounded border-l-2 border-rose-500 text-[12px] ${
                            isDarkMode ? 'text-rose-400 bg-rose-950/20' : 'text-rose-700 bg-rose-50'
                          }`}>
                            <span className="select-none font-bold text-rose-500">-</span>
                            <span className="line-through flex-1">{err.originalSnippet}</span>
                          </div>
                        )}
                        {err.fixedSnippet && (
                          <div className={`flex items-start space-x-2 px-2 py-1 rounded border-l-2 border-emerald-500 text-[12px] ${
                            isDarkMode ? 'text-emerald-300 bg-emerald-950/30' : 'text-emerald-700 bg-emerald-50'
                          }`}>
                            <span className="select-none font-bold text-emerald-400">+</span>
                            <span className="flex-1 font-semibold">{err.fixedSnippet}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={`border rounded p-3 font-mono text-[13px] leading-relaxed space-y-1.5 overflow-x-auto ${
                    isDarkMode ? 'bg-[#0b0c0e] border-[#22242e]' : 'bg-zinc-50 border-zinc-200'
                  }`}>
                    {/* Original line */}
                    <div className={`flex items-start space-x-2 px-2.5 py-1.5 rounded border-l-2 border-rose-500 ${
                      isDarkMode ? 'text-rose-400 bg-rose-950/20' : 'text-rose-700 bg-rose-50'
                    }`}>
                      <span className="select-none font-bold text-rose-500">-</span>
                      <span className="line-through flex-1">{fixResult?.originalSnippet || '// original'}</span>
                    </div>

                    {/* Fixed line */}
                    <div className={`flex items-start space-x-2 px-2.5 py-1.5 rounded border-l-2 border-emerald-500 ${
                      isDarkMode ? 'text-emerald-300 bg-emerald-950/30' : 'text-emerald-700 bg-emerald-50'
                    }`}>
                      <span className="select-none font-bold text-emerald-400">+</span>
                      <span className="flex-1 font-semibold">{fixResult?.fixedSnippet || '// fixed'}</span>
                    </div>
                  </div>
                )}

                {/* Action Bar */}
                <div className={`pt-2 flex items-center justify-between border-t ${
                  isDarkMode ? 'border-[#22242c]' : 'border-zinc-200'
                }`}>
                  <button
                    onClick={() => setViewMode('choice')}
                    className={`px-3.5 py-1.5 rounded text-xs font-heading font-semibold transition ${
                      isDarkMode ? 'bg-[#18191e] hover:bg-[#20222a] text-gray-300 hover:text-white' : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                    }`}
                  >
                    Back
                  </button>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={onClose}
                      className={`px-3.5 py-1.5 rounded text-xs font-heading font-semibold transition ${
                        isDarkMode ? 'bg-[#18191e] hover:bg-[#20222a] text-gray-400 hover:text-white' : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600'
                      }`}
                    >
                      Discard (Esc)
                    </button>
                    <button
                      onClick={handleAcceptFix}
                      disabled={isApplying}
                      className="flex items-center space-x-1.5 px-4 py-1.5 rounded bg-[#ff9100] hover:bg-[#e08000] text-[#0b0c0e] font-heading font-bold text-xs shadow transition disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isApplying ? 'Applying...' : 'Accept Fix (Enter)'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
