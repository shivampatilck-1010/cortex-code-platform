'use client';

import React, { useEffect } from 'react';
import { Sparkles, Check, X, Undo2, AlertTriangle } from 'lucide-react';
import { AIFixResult } from '@/lib/ai/assistant';

interface DiffModalProps {
  isOpen: boolean;
  onClose: () => void;
  fixResult: AIFixResult | null;
  onApplyFix: () => void;
  onUndo: () => void;
  canUndo: boolean;
  isDarkMode?: boolean;
}

export const DiffModal: React.FC<DiffModalProps> = ({
  isOpen,
  onClose,
  fixResult,
  onApplyFix,
  onUndo,
  canUndo,
  isDarkMode = true,
}) => {
  useEffect(() => {
    if (!isOpen || !fixResult) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, fixResult, onClose]);

  if (!isOpen || !fixResult) return null;

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 backdrop-blur-sm z-50 flex items-center justify-center p-4 ${
        isDarkMode ? 'bg-black/70' : 'bg-slate-900/40'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`border rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-xs font-mono ${
          isDarkMode
            ? 'bg-[#18191e] border-[#2f323e] text-gray-200'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`px-4 py-3 border-b flex items-center justify-between ${
            isDarkMode ? 'bg-[#14151a] border-[#252830]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2 text-[#ff9100]">
            <Sparkles className="w-4 h-4" />
            <span className={`font-heading font-black text-sm ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
              Review Code Changes
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close diff dialog"
            className={`p-1 rounded transition ${
              isDarkMode
                ? 'text-gray-400 hover:text-white hover:bg-[#20222a]'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Diagnosis Summary Banner */}
        <div
          className={`px-4 py-2.5 border-b space-y-1 ${
            isDarkMode ? 'bg-[#171820] border-[#252830]' : 'bg-amber-50/70 border-slate-200'
          }`}
        >
          <div
            className={`flex items-center space-x-2 font-heading font-bold text-xs ${
              isDarkMode ? 'text-amber-300' : 'text-amber-700'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Cause: {fixResult.cause}</span>
          </div>
          <p className={`text-xs leading-relaxed pl-5 ${isDarkMode ? 'text-gray-300' : 'text-slate-700'}`}>
            {fixResult.explanation}
          </p>
        </div>

        {/* Diff Content View */}
        <div className="flex-1 overflow-y-auto p-4">
          <div
            className={`border rounded p-3 text-[13px] leading-relaxed font-mono overflow-x-auto divide-y ${
              isDarkMode
                ? 'bg-[#0b0c0e] border-[#22242e] divide-[#1e2025]'
                : 'bg-slate-50 border-slate-200 divide-slate-200'
            }`}
          >
            {fixResult.diffChanges.map((part, index) => {
              const color = part.added
                ? isDarkMode
                  ? 'bg-emerald-950/40 text-emerald-300 border-l-4 border-emerald-500 pl-2'
                  : 'bg-emerald-50 text-emerald-800 border-l-4 border-emerald-500 pl-2'
                : part.removed
                ? isDarkMode
                  ? 'bg-rose-950/40 text-rose-300 border-l-4 border-rose-500 pl-2 line-through'
                  : 'bg-rose-50 text-rose-800 border-l-4 border-rose-500 pl-2 line-through'
                : isDarkMode
                ? 'text-gray-400 pl-2'
                : 'text-slate-600 pl-2';
              return (
                <div key={index} className={`py-1 whitespace-pre-wrap ${color}`}>
                  {part.value}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`px-4 py-3 border-t flex items-center justify-between ${
            isDarkMode ? 'bg-[#14151a] border-[#252830]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div>
            {canUndo && (
              <button
                type="button"
                onClick={() => {
                  onUndo();
                  onClose();
                }}
                className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded font-heading font-semibold text-xs transition ${
                  isDarkMode
                    ? 'bg-[#20222a] hover:bg-[#2a2c38] text-gray-300 hover:text-white'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-900'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo Previous Fix</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-1.5 rounded font-heading font-semibold text-xs transition ${
                isDarkMode
                  ? 'bg-[#1e2028] hover:bg-[#282a36] text-gray-400 hover:text-white'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-600 hover:text-slate-900'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyFix();
                onClose();
              }}
              className="flex items-center space-x-1.5 px-4 py-1.5 rounded bg-[#ff9100] hover:bg-[#e08000] text-[#0b0c0e] font-heading font-bold text-xs shadow transition"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply Fix</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
