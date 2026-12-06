'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Minus,
  Palette,
  Plus,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { AISettings } from '@/lib/ai/assistant';
import { CortexLogo } from '@/components/brand/CortexLogo';
import {
  getCachedPrivateDataSnapshot,
  patchUserPrivateData,
} from '@/lib/auth/user-private-store';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  aiSettings: AISettings;
  onUpdateAISettings: (newSettings: Partial<AISettings>) => void;
  fontSize: number;
  onChangeFontSize: (size: number) => void;
  theme: string;
  onChangeTheme: (theme: string) => void;
  isDarkMode?: boolean;
  showMinimap?: boolean;
  onToggleMinimap?: (enabled: boolean) => void;
}

type SettingsTabId = 'appearance' | 'editor' | 'ai';

const THEME_OPTIONS = [
  {
    id: 'cortex-dark',
    name: 'Cortex Dark',
    description: 'Balanced zinc dark',
    bg: '#0C0C0E',
    sidebar: '#141418',
    accent: '#F59E0B',
    line1: '#E4E4E7',
    line2: '#71717A',
    border: 'rgba(255,255,255,0.1)',
  },
  {
    id: 'hc-black',
    name: 'High Contrast',
    description: 'Maximum contrast',
    bg: '#000000',
    sidebar: '#09090B',
    accent: '#F59E0B',
    line1: '#FFFFFF',
    line2: '#A1A1AA',
    border: '#52525B',
  },
  {
    id: 'cortex-light',
    name: 'Cortex Light',
    description: 'Clean daylight',
    bg: '#FFFFFF',
    sidebar: '#F4F4F5',
    accent: '#D97706',
    line1: '#18181B',
    line2: '#71717A',
    border: '#E4E4E7',
  },
] as const;

const FONT_SIZE_PRESETS = [12, 14, 16, 18] as const;
const MIN_FONT_SIZE = 10;
const MAX_FONT_SIZE = 28;

const clampFontSize = (value: number): number =>
  Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(value)));

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  aiSettings,
  onUpdateAISettings,
  fontSize,
  onChangeFontSize,
  theme,
  onChangeTheme,
  isDarkMode: propDarkMode,
  showMinimap = false,
  onToggleMinimap,
}) => {
  const isDarkMode =
    propDarkMode ?? (theme !== 'light' && theme !== 'cortex-light');
  const [activeSection, setActiveSection] =
    useState<SettingsTabId>('appearance');

  const [fontInput, setFontInput] = useState<string>(String(fontSize));

  const [keyInput, setKeyInput] = useState<string>(aiSettings.apiKey || '');
  const [showGeminiKey, setShowGeminiKey] = useState<boolean>(false);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [validationState, setValidationState] = useState<
    'idle' | 'valid' | 'invalid'
  >(aiSettings.apiKey ? 'valid' : 'idle');
  const [validationMsg, setValidationMsg] = useState<string>(
    aiSettings.apiKey ? 'Your auto fix is connected and good to go!' : ''
  );

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const onCloseRef = useRef<() => void>(onClose);
  const isOpenRef = useRef<boolean>(isOpen);
  const verifyRequestIdRef = useRef<number>(0);
  const verifyAbortControllerRef = useRef<AbortController | null>(null);

  onCloseRef.current = onClose;
  isOpenRef.current = isOpen;

  // Synchronize font size draft when modal opens or fontSize prop changes
  useEffect(() => {
    if (!isOpen) return;
    setFontInput(String(fontSize));
  }, [isOpen, fontSize]);

  // Re-sync Gemini key state on modal open or persisted apiKey update
  useEffect(() => {
    if (!isOpen) return;
    const incoming = aiSettings.apiKey || '';
    setKeyInput(incoming);
    setShowGeminiKey(false);
    setValidationState(incoming ? 'valid' : 'idle');
    setValidationMsg(
      incoming ? 'Your auto fix is connected and good to go!' : ''
    );
  }, [isOpen, aiSettings.apiKey]);

  // Abort any in-flight verification request when modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      verifyRequestIdRef.current += 1;
      verifyAbortControllerRef.current?.abort();
      verifyAbortControllerRef.current = null;
      setIsValidating(false);
    }
    return () => {
      verifyRequestIdRef.current += 1;
      verifyAbortControllerRef.current?.abort();
      verifyAbortControllerRef.current = null;
    };
  }, [isOpen]);

  // Manage focus capture on open and restoration on close/unmount
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      previousFocusRef.current =
        typeof document !== 'undefined'
          ? (document.activeElement as HTMLElement | null)
          : null;
      dialogRef.current?.focus();
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const prev = previousFocusRef.current;
        previousFocusRef.current = null;
        if (prev && prev.isConnected) {
          prev.focus();
        }
      }
    };
  }, []);

  // Capture-phase Escape key handler so IDE fullscreen handlers do not fire underneath
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen]);

  const commitFontSize = (rawValue: string) => {
    const trimmed = rawValue.trim();
    const parsed = trimmed ? Number(trimmed) : NaN;
    const nextSize = Number.isFinite(parsed)
      ? clampFontSize(parsed)
      : clampFontSize(fontSize);
    setFontInput(String(nextSize));
    onChangeFontSize(nextSize);
  };

  const clearKey = () => {
    verifyRequestIdRef.current += 1;
    verifyAbortControllerRef.current?.abort();
    verifyAbortControllerRef.current = null;
    setIsValidating(false);
    setKeyInput('');
    setShowGeminiKey(false);
    setValidationState('idle');
    setValidationMsg('');
    onUpdateAISettings({ apiKey: '', provider: 'offline_ast' });
    const isAuthenticated = Boolean(
      getCachedPrivateDataSnapshot()?.authenticated
    );
    if (isAuthenticated) {
      void patchUserPrivateData({ geminiApiKey: '' });
    } else if (typeof window !== 'undefined') {
      localStorage.removeItem('cortex_gemini_api_key');
    }
  };

  const validateKey = async (rawKey: string) => {
    const trimmed = rawKey.trim();
    if (!trimmed) {
      clearKey();
      return;
    }

    verifyAbortControllerRef.current?.abort();
    const controller = new AbortController();
    verifyAbortControllerRef.current = controller;
    const reqId = ++verifyRequestIdRef.current;

    setIsValidating(true);
    setValidationState('idle');
    setValidationMsg('');

    try {
      const res = await fetch('/api/v1/ai/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: trimmed }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (
        reqId !== verifyRequestIdRef.current ||
        !isOpenRef.current ||
        controller.signal.aborted
      ) {
        return;
      }

      if (res.ok && data.valid) {
        setValidationState('valid');
        setValidationMsg(
          data.message || 'Your auto fix is connected and good to go!'
        );
        onUpdateAISettings({ apiKey: trimmed, provider: 'gemini' });
        const isAuthenticated = Boolean(
          getCachedPrivateDataSnapshot()?.authenticated
        );
        if (isAuthenticated) {
          void patchUserPrivateData({ geminiApiKey: trimmed });
        } else if (typeof window !== 'undefined') {
          localStorage.setItem('cortex_gemini_api_key', trimmed);
        }
      } else {
        setValidationState('invalid');
        setValidationMsg(
          data.error || 'Invalid API key. Please check your key and try again.'
        );
      }
    } catch {
      if (
        reqId === verifyRequestIdRef.current &&
        isOpenRef.current &&
        !controller.signal.aborted
      ) {
        setValidationState('invalid');
        setValidationMsg('Network error validating API key. Please try again.');
      }
    } finally {
      if (reqId === verifyRequestIdRef.current) {
        verifyAbortControllerRef.current = null;
        setIsValidating(false);
      }
    }
  };

  if (!isOpen) return null;

  const chromeClass = isDarkMode
    ? 'bg-[#141418] border-white/[0.08]'
    : 'bg-zinc-50 border-zinc-200';
  const surfaceClass = isDarkMode
    ? 'bg-[#141418] border-white/[0.08]'
    : 'bg-zinc-50 border-zinc-200';
  const headingClass = isDarkMode ? 'text-zinc-100' : 'text-zinc-900';
  const secondaryLabelClass = isDarkMode ? 'text-zinc-300' : 'text-zinc-700';
  const mutedClass = isDarkMode ? 'text-zinc-400' : 'text-zinc-500';
  const dividerClass = isDarkMode ? 'border-white/[0.08]' : 'border-zinc-200';

  const tabs: Array<{
    id: SettingsTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'editor', label: 'Editor', icon: Sliders },
    { id: 'ai', label: 'AI Assistant', icon: Sparkles },
  ];

  const inlineEnabled = Boolean(aiSettings.enableInlineSuggestions);
  const minimapEnabled = Boolean(showMinimap);
  const showClearButton = Boolean(
    keyInput.trim() || aiSettings.apiKey || validationState !== 'idle'
  );

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className={`max-w-2xl w-full max-h-[85vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border outline-none text-xs ${
          isDarkMode
            ? 'bg-[#0F0F12] border-white/[0.08] text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-3.5 border-b flex items-center justify-between ${chromeClass}`}
        >
          <div className="flex items-center gap-2.5">
            <CortexLogo variant="icon" size="sm" />
            <h2
              id="settings-modal-title"
              className={`font-heading font-semibold text-sm ${headingClass}`}
            >
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            title="Close (Esc)"
            className={`p-1.5 rounded-md transition ${
              isDarkMode
                ? 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          {/* Sidebar Navigation */}
          <nav
            role="tablist"
            aria-label="Settings sections"
            className={`sm:w-44 shrink-0 border-b sm:border-b-0 sm:border-r p-2 flex sm:flex-col gap-1 ${chromeClass}`}
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`settings-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`settings-panel-${tab.id}`}
                  onClick={() => setActiveSection(tab.id)}
                  className={`flex-1 sm:flex-none sm:w-full flex items-center justify-center sm:justify-start gap-2.5 px-3 py-2 rounded-lg text-left transition border ${
                    isActive
                      ? isDarkMode
                        ? 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25 font-semibold'
                        : 'bg-[#F59E0B]/10 text-amber-700 border-[#F59E0B]/25 font-semibold'
                      : isDarkMode
                        ? 'text-zinc-400 border-transparent hover:bg-white/[0.04] hover:text-zinc-200'
                        : 'text-zinc-600 border-transparent hover:bg-zinc-200/60 hover:text-zinc-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Panel */}
          <div
            role="tabpanel"
            id={`settings-panel-${activeSection}`}
            aria-labelledby={`settings-tab-${activeSection}`}
            className={`flex-1 p-5 overflow-y-auto space-y-5 ${
              isDarkMode ? 'bg-[#0F0F12]' : 'bg-white'
            }`}
          >
            {activeSection === 'appearance' && (
              <div className="space-y-4">
                <div>
                  <h3 className={`text-sm font-heading font-semibold ${headingClass}`}>
                    Appearance
                  </h3>
                  <p className={`${mutedClass} text-xs mt-0.5`}>
                    Choose the color palette for the editor and workspace chrome.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {THEME_OPTIONS.map((t) => {
                    const isSelected =
                      theme === t.id ||
                      (t.id === 'cortex-dark' && theme === 'vs-dark') ||
                      (t.id === 'cortex-light' && theme === 'light');
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onChangeTheme(t.id)}
                        className={`p-3 rounded-lg border text-left flex flex-col gap-2.5 transition ${
                          isSelected
                            ? 'border-[#F59E0B] bg-[#F59E0B]/10'
                            : isDarkMode
                              ? 'border-white/[0.08] bg-[#141418] hover:border-white/20'
                              : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300'
                        }`}
                      >
                        <div
                          className="w-full h-14 rounded-md border overflow-hidden flex"
                          style={{
                            backgroundColor: t.bg,
                            borderColor: t.border,
                          }}
                        >
                          <div
                            className="w-4 h-full shrink-0"
                            style={{ backgroundColor: t.sidebar }}
                          />
                          <div className="flex-1 p-2 space-y-1.5">
                            <div
                              className="h-1.5 w-8 rounded-full"
                              style={{ backgroundColor: t.accent }}
                            />
                            <div
                              className="h-1.5 w-14 rounded-full"
                              style={{ backgroundColor: t.line1, opacity: 0.8 }}
                            />
                            <div
                              className="h-1.5 w-10 rounded-full"
                              style={{ backgroundColor: t.line2, opacity: 0.65 }}
                            />
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className={`font-heading font-semibold text-xs block ${headingClass}`}
                            >
                              {t.name}
                            </span>
                            <span
                              className={`text-[11px] leading-snug block mt-0.5 ${mutedClass}`}
                            >
                              {t.description}
                            </span>
                          </div>
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className="w-4 h-4 rounded-full bg-[#F59E0B] text-zinc-950 flex items-center justify-center shrink-0 mt-0.5"
                            >
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSection === 'editor' && (
              <div className="space-y-4">
                <div>
                  <h3 className={`text-sm font-heading font-semibold ${headingClass}`}>
                    Editor
                  </h3>
                  <p className={`${mutedClass} text-xs mt-0.5`}>
                    Adjust font size and editor canvas options.
                  </p>
                </div>

                <div className={`p-4 rounded-lg border space-y-4 ${surfaceClass}`}>
                  {/* Font Size */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span
                          className={`font-heading font-semibold block text-xs ${headingClass}`}
                        >
                          Font Size
                        </span>
                        <span className={`${mutedClass} text-[11px]`}>
                          {MIN_FONT_SIZE}px to {MAX_FONT_SIZE}px
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Decrease font size"
                          disabled={fontSize <= MIN_FONT_SIZE}
                          onClick={() =>
                            onChangeFontSize(
                              Math.max(MIN_FONT_SIZE, fontSize - 1)
                            )
                          }
                          className={`w-7 h-7 rounded-md border flex items-center justify-center transition disabled:opacity-35 ${
                            isDarkMode
                              ? 'bg-[#0F0F12] border-white/[0.08] text-zinc-300 hover:border-white/20'
                              : 'bg-white border-zinc-300 text-zinc-700 hover:border-zinc-400'
                          }`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={MIN_FONT_SIZE}
                          max={MAX_FONT_SIZE}
                          aria-label="Editor font size"
                          value={fontInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setFontInput(raw);
                            const trimmed = raw.trim();
                            if (/^\d+$/.test(trimmed)) {
                              const n = Number(trimmed);
                              if (
                                Number.isInteger(n) &&
                                n >= MIN_FONT_SIZE &&
                                n <= MAX_FONT_SIZE
                              ) {
                                onChangeFontSize(n);
                              }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitFontSize(fontInput);
                            }
                          }}
                          onBlur={() => commitFontSize(fontInput)}
                          className={`w-14 h-7 rounded-md border text-center text-xs font-mono focus:outline-none focus:border-[#F59E0B] ${
                            isDarkMode
                              ? 'bg-[#0F0F12] text-zinc-100 border-white/[0.08]'
                              : 'bg-white text-zinc-900 border-zinc-300'
                          }`}
                        />
                        <button
                          type="button"
                          aria-label="Increase font size"
                          disabled={fontSize >= MAX_FONT_SIZE}
                          onClick={() =>
                            onChangeFontSize(
                              Math.min(MAX_FONT_SIZE, fontSize + 1)
                            )
                          }
                          className={`w-7 h-7 rounded-md border flex items-center justify-center transition disabled:opacity-35 ${
                            isDarkMode
                              ? 'bg-[#0F0F12] border-white/[0.08] text-zinc-300 hover:border-white/20'
                              : 'bg-white border-zinc-300 text-zinc-700 hover:border-zinc-400'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Quick Presets */}
                    <div className="flex items-center gap-1.5">
                      <span className={`${secondaryLabelClass} text-[11px] mr-1`}>
                        Presets:
                      </span>
                      {FONT_SIZE_PRESETS.map((preset) => {
                        const isActivePreset = fontSize === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => onChangeFontSize(preset)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition ${
                              isActivePreset
                                ? 'bg-[#F59E0B] text-zinc-950 border-[#F59E0B] font-semibold'
                                : isDarkMode
                                  ? 'bg-[#0F0F12] text-zinc-300 border-white/[0.08] hover:border-white/20'
                                  : 'bg-white text-zinc-700 border-zinc-300 hover:border-zinc-400'
                            }`}
                          >
                            {preset}px
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Show Editor Minimap */}
                  <div
                    className={`flex items-center justify-between gap-4 pt-3.5 border-t ${dividerClass}`}
                  >
                    <div>
                      <span
                        className={`font-heading font-semibold block text-xs ${headingClass}`}
                      >
                        Show Editor Minimap
                      </span>
                      <span className={`${mutedClass} text-[11px]`}>
                        Display a miniature code overview on the right edge of the editor.
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={minimapEnabled}
                      aria-label="Show Editor Minimap"
                      onClick={() => onToggleMinimap?.(!minimapEnabled)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                        minimapEnabled
                          ? 'bg-[#F59E0B] border-[#F59E0B]'
                          : isDarkMode
                            ? 'bg-zinc-700 border-zinc-600'
                            : 'bg-zinc-300 border-zinc-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                          minimapEnabled ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'ai' && (
              <div className="space-y-4">
                <div>
                  <h3 className={`text-sm font-heading font-semibold ${headingClass}`}>
                    AI Assistant
                  </h3>
                  <p className={`${mutedClass} text-xs mt-0.5`}>
                    Configure local inline completions and optional Gemini cloud fallback.
                  </p>
                </div>

                {/* Inline Code Suggestions (Qwen3.5-0.8B) */}
                <div className={`p-4 rounded-lg border ${surfaceClass}`}>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <span
                        className={`font-heading font-semibold block text-xs ${headingClass}`}
                      >
                        Inline Code Suggestions (Qwen3.5-0.8B)
                      </span>
                      <span className={`${mutedClass} text-[11px] block mt-0.5`}>
                        Local ghost-text completions as you type. Press Tab to accept, Esc to dismiss.
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={inlineEnabled}
                      aria-label="Inline Code Suggestions"
                      onClick={() => {
                        const enabled = !inlineEnabled;
                        onUpdateAISettings({
                          enableInlineSuggestions: enabled,
                        });
                        if (getCachedPrivateDataSnapshot()?.authenticated) {
                          void patchUserPrivateData({
                            preferences: { inlineSuggestions: enabled },
                          });
                        } else if (typeof window !== 'undefined') {
                          localStorage.setItem(
                            'cortex_inline_suggestions',
                            String(enabled)
                          );
                        }
                      }}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                        inlineEnabled
                          ? 'bg-[#F59E0B] border-[#F59E0B]'
                          : isDarkMode
                            ? 'bg-zinc-700 border-zinc-600'
                            : 'bg-zinc-300 border-zinc-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                          inlineEnabled ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Cloud Fallback Key (Optional Gemini API Key) */}
                <div className={`p-4 rounded-lg border space-y-3 ${surfaceClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span
                        className={`font-heading font-semibold block text-xs ${headingClass}`}
                      >
                        Cloud Fallback Key (Optional Gemini API Key)
                      </span>
                      <span className={`${mutedClass} text-[11px] block mt-0.5`}>
                        Optional personal Gemini key stored privately for cloud fallback.
                      </span>
                    </div>
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F59E0B] hover:underline text-[11px] flex items-center gap-1 shrink-0"
                    >
                      <span>Get API Key</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showGeminiKey ? 'text' : 'password'}
                        aria-label="Gemini API Key"
                        placeholder="AIzaSy..."
                        value={keyInput}
                        onChange={(e) => {
                          setKeyInput(e.target.value);
                          setValidationState('idle');
                          setValidationMsg('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            void validateKey(keyInput);
                          }
                        }}
                        className={`w-full px-3 py-2 rounded-md border focus:border-[#F59E0B] focus:outline-none font-mono text-xs pr-9 ${
                          isDarkMode
                            ? 'bg-[#0F0F12] text-zinc-100 border-white/[0.08]'
                            : 'bg-white text-zinc-900 border-zinc-300'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowGeminiKey(!showGeminiKey)}
                        aria-label={
                          showGeminiKey ? 'Hide API key' : 'Show API key'
                        }
                        title={showGeminiKey ? 'Hide API key' : 'Show API key'}
                        className={`absolute right-2.5 top-2 p-0.5 transition ${
                          isDarkMode
                            ? 'text-zinc-400 hover:text-zinc-200'
                            : 'text-zinc-400 hover:text-zinc-700'
                        }`}
                      >
                        {showGeminiKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void validateKey(keyInput)}
                      disabled={!keyInput.trim() || isValidating}
                      className="px-3.5 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-zinc-950 font-semibold text-xs rounded-md transition flex items-center gap-1.5 disabled:opacity-40 shrink-0"
                    >
                      {isValidating ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Validating</span>
                        </>
                      ) : (
                        <span>Connect</span>
                      )}
                    </button>

                    {showClearButton && (
                      <button
                        type="button"
                        onClick={clearKey}
                        disabled={isValidating}
                        className={`px-3 py-2 rounded-md border text-xs font-medium transition shrink-0 disabled:opacity-40 ${
                          isDarkMode
                            ? 'bg-[#0F0F12] border-white/[0.08] text-zinc-300 hover:border-white/20'
                            : 'bg-white border-zinc-300 text-zinc-700 hover:border-zinc-400'
                        }`}
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div
                    role={validationState === 'invalid' ? 'alert' : 'status'}
                    aria-live="polite"
                  >
                    {validationState === 'valid' && (
                      <div
                        className={`text-[11px] flex items-center gap-1.5 border px-2.5 py-1.5 rounded-md ${
                          isDarkMode
                            ? 'text-emerald-300 bg-emerald-950/40 border-emerald-600/40'
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                        <span className="font-medium">
                          {validationMsg ||
                            'Your auto fix is connected and good to go!'}
                        </span>
                      </div>
                    )}

                    {validationState === 'invalid' && (
                      <div
                        className={`text-[11px] flex items-center gap-1.5 border px-2.5 py-1.5 rounded-md ${
                          isDarkMode
                            ? 'text-rose-400 bg-rose-950/40 border-rose-800/40'
                            : 'text-rose-700 bg-rose-50 border-rose-200'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                        <span>{validationMsg}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className={`px-5 py-3 border-t flex justify-end ${chromeClass}`}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-zinc-950 font-heading font-semibold text-xs transition shadow-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
