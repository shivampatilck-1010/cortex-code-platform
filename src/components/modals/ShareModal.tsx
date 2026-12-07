'use client';

import React, { useState, useEffect } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { CortexLogo } from '@/components/brand/CortexLogo';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName?: string;
  projectId?: string | null;
  activeFileName?: string;
  activeFileContent?: string;
  isDarkMode?: boolean;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  projectName = 'Cortex Cloud IDE Project',
  projectId = null,
  activeFileName,
  activeFileContent,
  isDarkMode = true,
}) => {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setCopyError(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://cortex-code-platform.cortexbuild1.workers.dev';
  const shareUrl = projectId
    ? `${origin}/ide?projectId=${encodeURIComponent(projectId)}`
    : `${origin}/ide`;

  const embedSnippet = `<iframe src="${shareUrl}" width="100%" height="500" frameborder="0" sandbox="allow-scripts allow-same-origin"></iframe>`;

  const handleCopy = async (text: string) => {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      setCopyError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError('Unable to copy to clipboard. Please copy the link manually.');
    }
  };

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
        className={`border rounded-lg shadow-2xl w-full max-w-md flex flex-col overflow-hidden text-xs ${
          isDarkMode
            ? 'bg-[#141518] border-[#282a34] text-gray-200'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`px-4 py-3 border-b flex items-center justify-between ${
            isDarkMode ? 'bg-[#18191e] border-[#252830]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            <CortexLogo variant="icon" size="sm" />
            <div className="flex flex-col">
              <span className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                Share Project
              </span>
              {projectName && (
                <span className={`text-[10px] truncate max-w-[260px] ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                  {projectName}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className={`p-1 rounded transition ${
              isDarkMode
                ? 'text-gray-400 hover:text-white hover:bg-[#252834]'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          {/* Share Link */}
          <div>
            <label
              className={`text-[11px] block mb-1 font-semibold ${
                isDarkMode ? 'text-gray-400' : 'text-slate-600'
              }`}
            >
              Shareable Link:
            </label>
            <div
              className={`flex items-center space-x-1 border rounded p-1.5 ${
                isDarkMode
                  ? 'bg-[#121316] border-[#2e313d]'
                  : 'bg-slate-50 border-slate-300'
              }`}
            >
              <input
                type="text"
                readOnly
                value={shareUrl}
                className={`flex-1 bg-transparent text-xs font-mono px-1 focus:outline-none ${
                  isDarkMode ? 'text-gray-200' : 'text-slate-800'
                }`}
              />
              <button
                type="button"
                onClick={() => handleCopy(shareUrl)}
                className="px-3 py-1 bg-[#ff9100] hover:bg-[#e08000] text-[#0b0c0e] font-heading font-bold text-xs rounded flex items-center space-x-1.5 transition shadow-sm"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {copyError && (
              <p className={`mt-1.5 text-[11px] ${isDarkMode ? 'text-rose-400' : 'text-rose-600'}`}>
                {copyError}
              </p>
            )}
          </div>

          {/* Embed Snippet */}
          <div>
            <label
              className={`text-[11px] block mb-1 font-semibold ${
                isDarkMode ? 'text-gray-400' : 'text-slate-600'
              }`}
            >
              Embed Code in Docs / Blog:
            </label>
            <textarea
              readOnly
              rows={3}
              value={embedSnippet}
              className={`w-full border rounded p-2 text-[10px] font-mono focus:outline-none ${
                isDarkMode
                  ? 'bg-[#121316] border-[#2e313d] text-gray-400'
                  : 'bg-slate-50 border-slate-300 text-slate-600'
              }`}
            />
          </div>
        </div>

        {/* Footer */}
        <div
          className={`px-4 py-2.5 border-t flex justify-end ${
            isDarkMode ? 'bg-[#1e2028] border-[#2a2c36]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-1 rounded transition ${
              isDarkMode
                ? 'bg-[#252830] text-gray-300 hover:text-white'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300 hover:text-slate-900'
            }`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
