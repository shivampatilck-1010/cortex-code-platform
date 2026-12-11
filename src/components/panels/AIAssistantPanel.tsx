'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Wand2,
  Zap,
  HelpCircle,
  Send,
  ArrowRightLeft,
  Copy,
  Check,
  Loader2,
  Square,
  Cpu,
  FileCode2,
  CornerDownLeft,
  FileCheck2,
  AlertTriangle,
} from 'lucide-react';
import { AISettings, AIAnalysisResult } from '@/lib/ai/assistant';
import { localChatClient, type ChatClientSnapshot } from '@/lib/ai/local-chat-client';
import { modelCoordinator, type ModelCoordinatorSnapshot } from '@/lib/ai/model-coordinator';
import {
  CHAT_DEFAULT_MODEL_ID,
  QWEN35_MODELS,
  type IdeAiAction,
} from '@/lib/ai/model-registry';
import { classifyLocalAiError } from '@/lib/ai/workers/hardware';
import {
  getChatStoreMessages,
  resetChatStoreForTesting,
  subscribeChatStore,
  updateChatStore,
  type ChatMessage,
} from '@/lib/ai/chat-store';
import { tokenizeCode, type SyntaxTokenType } from '@/lib/ai/syntax-highlight';
import type { ChatWorkerMessageInput } from '@/lib/ai/workers/chat.worker';
import { SUPPORTED_LANGUAGES } from '@/config/languages';
import { LanguageIcon } from '@/components/common/LanguageIcon';

export {
  getChatStoreMessages,
  resetChatStoreForTesting,
  subscribeChatStore,
  updateChatStore,
  type ChatMessage,
};

export const ASSISTANT_QUICK_FIX_EVENT = 'cortex:assistant-quick-fix';

export interface AssistantQuickFixDetail {
  code: string;
  language: string;
  fileName?: string;
  stderr?: string;
  diagnostics?: Array<{ line?: number; message: string }>;
}

export type AssistantCodeAction = 'explain' | 'optimize' | 'refactor';

export interface CodeActionPromptPayload {
  displayText: string;
  userPrompt: string;
  ideAction: IdeAiAction;
}

export const EMPTY_EDITOR_ACTION_NOTICE =
  'Open or write code in the editor first before running Explain, Optimize, or Refactor.';

export const MAX_ASSISTANT_FILE_CONTEXT_CHARS = 3500;

export function boundCodeContext(
  code: string,
  maxChars = MAX_ASSISTANT_FILE_CONTEXT_CHARS,
  focusLine?: number
): string {
  if (!code || code.length <= maxChars) {
    return code;
  }
  if (maxChars <= 0) {
    return '';
  }

  const lineMarker = '... (truncated)';
  const suffixMarker = '\n... (truncated)';

  if (typeof focusLine === 'number' && Number.isFinite(focusLine) && focusLine >= 1) {
    const lines = code.split('\n');
    const centerIdx = Math.min(lines.length - 1, Math.max(0, Math.floor(focusLine) - 1));
    let start = centerIdx;
    let end = centerIdx;
    let contentLen = lines[centerIdx].length;

    const totalLen = (s: number, e: number, len: number) => {
      const topLen = s > 0 ? lineMarker.length + 1 : 0;
      const botLen = e < lines.length - 1 ? 1 + lineMarker.length : 0;
      return topLen + len + botLen;
    };

    if (totalLen(start, end, contentLen) <= maxChars) {
      let expanded = true;
      while (expanded) {
        expanded = false;
        if (start > 0) {
          const nextLen = contentLen + 1 + lines[start - 1].length;
          if (totalLen(start - 1, end, nextLen) <= maxChars) {
            start -= 1;
            contentLen = nextLen;
            expanded = true;
          }
        }
        if (end < lines.length - 1) {
          const nextLen = contentLen + 1 + lines[end + 1].length;
          if (totalLen(start, end + 1, nextLen) <= maxChars) {
            end += 1;
            contentLen = nextLen;
            expanded = true;
          }
        }
      }
      const parts: string[] = [];
      if (start > 0) parts.push(lineMarker);
      parts.push(...lines.slice(start, end + 1));
      if (end < lines.length - 1) parts.push(lineMarker);
      return parts.join('\n');
    }

    if (maxChars <= suffixMarker.length) {
      return lines[centerIdx].slice(0, maxChars);
    }
    return `${lines[centerIdx].slice(0, maxChars - suffixMarker.length)}${suffixMarker}`;
  }

  if (maxChars <= suffixMarker.length) {
    return code.slice(0, maxChars);
  }
  const budget = maxChars - suffixMarker.length;
  let slice = code.slice(0, budget);
  const lastNewline = slice.lastIndexOf('\n');
  if (lastNewline > Math.floor(budget * 0.5)) {
    slice = slice.slice(0, lastNewline);
  }
  return `${slice}${suffixMarker}`;
}

export function buildCodeActionPrompt(
  action: AssistantCodeAction,
  code: string,
  fileLabel: string,
  language: string
): CodeActionPromptPayload {
  const safeLang = (language || 'plaintext').trim() || 'plaintext';
  const safeFile = (fileLabel || '').trim() || `code.${safeLang}`;
  const boundedCode = boundCodeContext(code, MAX_ASSISTANT_FILE_CONTEXT_CHARS);
  const codeFence = `\`\`\`${safeLang}\n${boundedCode}\n\`\`\``;

  if (action === 'explain') {
    return {
      ideAction: 'explain_code',
      displayText: `Explain ${safeFile}`,
      userPrompt: [
        `Explain the ${safeLang} file "${safeFile}" clearly and thoroughly. Cover:`,
        '1. Overall purpose of the file/code',
        '2. Key functions, classes, and responsibilities',
        '3. Step-by-step execution flow',
        '4. Time and space complexity',
        '5. Potential edge cases, pitfalls, or bugs',
        '',
        codeFence,
      ].join('\n'),
    };
  }

  if (action === 'optimize') {
    return {
      ideAction: 'refactor_code',
      displayText: `Optimize ${safeFile}`,
      userPrompt: [
        `Optimize the ${safeLang} file "${safeFile}" for performance, memory usage, and algorithmic efficiency while preserving exact behavior:`,
        '1. Identify performance, memory, or algorithmic bottlenecks',
        '2. Summarize the concrete improvements made',
        `3. Output the complete optimized ${safeLang} code inside a single fenced \`\`\`${safeLang} markdown code block`,
        '',
        codeFence,
      ].join('\n'),
    };
  }

  return {
    ideAction: 'refactor_code',
    displayText: `Refactor ${safeFile}`,
    userPrompt: [
      `Refactor the ${safeLang} file "${safeFile}" to improve structure, modularity, naming, and readability while preserving exact behavior:`,
      '1. Summarize the refactoring changes made',
      `2. Output the complete refactored ${safeLang} code inside a single fenced \`\`\`${safeLang} markdown code block`,
      '',
      codeFence,
    ].join('\n'),
  };
}

export function buildAssistantSystemPrompt(fileLabel: string, language: string): string {
  const safeLang = (language || 'plaintext').trim() || 'plaintext';
  return `You are Cortex AI. Active file: "${fileLabel}" (${safeLang}). Write ${safeLang} code in \`\`\`${safeLang} blocks unless asked otherwise. Be concise.`;
}

export function buildAssistantConversationMessages(
  history: ChatMessage[],
  currentUserPrompt: string,
  fileLabel: string,
  language: string,
  maxHistoryChars = 2400
): ChatWorkerMessageInput[] {
  const collected: ChatWorkerMessageInput[] = [];
  let charBudget = maxHistoryChars;

  for (let i = history.length - 1; i >= 0; i--) {
    const msg = history[i];
    if (!msg || msg.isStreaming) continue;
    const text = (msg.text || '').trim();
    if (!text) continue;
    if (
      msg.sender === 'ai' &&
      (text.startsWith('Error:') ||
        text === 'Generation stopped.' ||
        text === EMPTY_EDITOR_ACTION_NOTICE ||
        text.startsWith('Cortex Local Assistant ('))
    ) {
      continue;
    }
    if (charBudget - text.length < 0 && collected.length > 0) {
      break;
    }
    charBudget -= text.length;
    collected.unshift({
      role: msg.sender === 'user' ? 'user' : 'assistant',
      content: text,
    });
  }

  return [
    {
      role: 'system',
      content: buildAssistantSystemPrompt(fileLabel, language),
    },
    ...collected,
    {
      role: 'user',
      content: currentUserPrompt,
    },
  ];
}

const TOKEN_COLOR_CLASSES: Record<SyntaxTokenType, string> = {
  comment: 'text-zinc-500 italic',
  string: 'text-emerald-300',
  keyword: 'text-purple-300 font-medium',
  number: 'text-amber-300',
  plain: 'text-zinc-100',
};

interface AIAssistantPanelProps {
  currentCode: string;
  language: string;
  activeFileName?: string;
  isActiveTab?: boolean;
  onInsertCode?: (code: string) => void;
  onApplyCode?: (code: string) => void;
  settings: AISettings;
  onUpdateSettings: (newSettings: Partial<AISettings>) => void;
  onTriggerExplain?: () => void;
  onTriggerOptimize?: () => void;
  onTriggerRefactor?: () => void;
  onTriggerConvert: (toLang: string) => Promise<void> | void;
  onTriggerAutoFix: () => void;
  analysisResult?: AIAnalysisResult | null;
  isAnalyzing?: boolean;
  analysisMode?: 'explain' | 'optimize' | 'refactor' | null;
  isDarkMode?: boolean;
}

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({
  currentCode,
  language,
  activeFileName,
  isActiveTab = false,
  onInsertCode,
  onApplyCode,
  settings,
  onUpdateSettings,
  onTriggerExplain,
  onTriggerOptimize,
  onTriggerRefactor,
  onTriggerConvert,
  isAnalyzing = false,
  isDarkMode = true,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'assistant' | 'convert' | 'settings'>('assistant');
  const [targetLang, setTargetLang] = useState('cpp');
  const [isConverting, setIsConverting] = useState(false);

  useEffect(() => {
    if (targetLang === language || !SUPPORTED_LANGUAGES.some((l) => l.id === targetLang)) {
      const fallback = SUPPORTED_LANGUAGES.find((l) => l.id !== language)?.id;
      if (fallback && fallback !== language) {
        setTargetLang(fallback);
      }
    }
  }, [language, targetLang]);

  const handleConvertClick = async () => {
    if (isConverting) return;
    setIsConverting(true);
    try {
      await onTriggerConvert(targetLang);
    } finally {
      setIsConverting(false);
    }
  };
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => getChatStoreMessages());

  useEffect(() => {
    return subscribeChatStore(setChatMessages);
  }, []);
  const [chatInput, setChatInput] = useState('');
  const [includeFileContext, setIncludeFileContext] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isPendingGeneration, setIsPendingGeneration] = useState(false);
  const [chatState, setChatState] = useState<ChatClientSnapshot>(() => localChatClient.getSnapshot());
  const [coordinatorState, setCoordinatorState] = useState<ModelCoordinatorSnapshot>(() =>
    modelCoordinator.getSnapshot()
  );
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const hasTriggeredLazyInitRef = useRef(false);
  const isPendingGenerationRef = useRef(false);
  const activePromptRunIdRef = useRef(0);
  const isCancelledRef = useRef(false);

  // Subscribe to local chat client and unified Qwen3.5 model coordinator
  useEffect(() => {
    return localChatClient.subscribe((snap) => {
      setChatState(snap);
    });
  }, []);

  useEffect(() => {
    return modelCoordinator.subscribe((snap) => {
      setCoordinatorState(snap);
    });
  }, []);

  // Lazy-load Qwen3.5-2B model ONLY when user opens the Assistant tab for the first time
  useEffect(() => {
    if (isActiveTab && !hasTriggeredLazyInitRef.current) {
      hasTriggeredLazyInitRef.current = true;
      void modelCoordinator.loadModel(CHAT_DEFAULT_MODEL_ID, 'chat');
    }
  }, [isActiveTab]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom <= 48;
  };

  useEffect(() => {
    if (!shouldAutoScrollRef.current) return;
    chatEndRef.current?.scrollIntoView({
      behavior: chatState.isGenerating ? 'auto' : 'smooth',
    });
  }, [chatMessages, chatState.isGenerating]);

  const handleStopGeneration = () => {
    isCancelledRef.current = true;
    activePromptRunIdRef.current += 1;
    modelCoordinator.cancelGeneration('chat');
    isPendingGenerationRef.current = false;
    setIsPendingGeneration(false);
    updateChatStore((prev) =>
      prev.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              text: m.text.trim() ? m.text : 'Generation stopped.',
            }
          : m
      )
    );
  };

  const sendPromptToLocalAssistant = async (
    displayText: string,
    userPrompt: string,
    targetLanguage: string,
    targetFileLabel: string,
    action: IdeAiAction = 'complex_chat'
  ) => {
    if (
      !displayText.trim() ||
      isPendingGenerationRef.current ||
      localChatClient.getSnapshot().isGenerating
    ) {
      return;
    }

    const runId = ++activePromptRunIdRef.current;
    isCancelledRef.current = false;
    const isRunCancelled = () => isCancelledRef.current || activePromptRunIdRef.current !== runId;

    isPendingGenerationRef.current = true;
    setIsPendingGeneration(true);
    hasTriggeredLazyInitRef.current = true;
    shouldAutoScrollRef.current = true;

    const priorHistory = getChatStoreMessages();
    const userMsgId = `user-${Date.now()}`;
    const aiMsgId = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    updateChatStore((prev) => [
      ...prev,
      { id: userMsgId, sender: 'user', text: displayText },
      { id: aiMsgId, sender: 'ai', text: '', isStreaming: true },
    ]);

    const messages = buildAssistantConversationMessages(
      priorHistory,
      userPrompt,
      targetFileLabel,
      targetLanguage
    );

    try {
      await modelCoordinator.streamGenerate({
        action,
        messages,
        manualOverride: CHAT_DEFAULT_MODEL_ID,
        isCancelled: isRunCancelled,
        onToken: (token) => {
          if (isRunCancelled()) return;
          updateChatStore((prev) =>
            prev.map((m) =>
              m.id === aiMsgId ? { ...m, text: m.text + token } : m
            )
          );
        },
      });
      if (isRunCancelled()) {
        updateChatStore((prev) =>
          prev.map((m) =>
            m.id === aiMsgId && m.isStreaming
              ? {
                  ...m,
                  isStreaming: false,
                  text: m.text.trim() ? m.text : 'Generation stopped.',
                }
              : m
          )
        );
        return;
      }
      updateChatStore((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? {
                ...m,
                isStreaming: false,
                text: m.text.trim() ? m.text : 'Generation stopped.',
              }
            : m
        )
      );
    } catch (err) {
      if (isRunCancelled()) {
        updateChatStore((prev) =>
          prev.map((m) =>
            m.id === aiMsgId && m.isStreaming
              ? {
                  ...m,
                  isStreaming: false,
                  text: m.text.trim() ? m.text : 'Generation stopped.',
                }
              : m
          )
        );
        return;
      }
      const errMsg = err instanceof Error ? err.message : 'Local model generation failed.';
      updateChatStore((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? { ...m, isStreaming: false, text: `Error: ${errMsg}` }
            : m
        )
      );
    } finally {
      if (activePromptRunIdRef.current === runId) {
        isPendingGenerationRef.current = false;
        setIsPendingGeneration(false);
      }
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleQuickFixEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<AssistantQuickFixDetail>).detail;
      if (!detail) return;
      setActiveSubTab('assistant');
      const targetLang = detail.language || language;
      const targetFile = detail.fileName || activeFileName || `code.${targetLang}`;
      const diagLines = (detail.diagnostics || [])
        .map((d) => (d.line ? `Line ${d.line}: ${d.message}` : d.message))
        .filter(Boolean);
      const rawErrorSummary = [
        diagLines.length > 0 ? `Diagnostics:\n${diagLines.join('\n')}` : '',
        detail.stderr?.trim() ? `Error output:\n${detail.stderr.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      const maxErrorChars = 1200;
      const truncatedMarker = '\n... (truncated)';
      const errorSummary =
        rawErrorSummary.length > maxErrorChars
          ? `${rawErrorSummary.slice(0, maxErrorChars - truncatedMarker.length)}${truncatedMarker}`
          : rawErrorSummary;

      const diagFocusLine = detail.diagnostics?.find(
        (d) => typeof d.line === 'number' && Number.isFinite(d.line) && d.line > 0
      )?.line;
      let focusLine = diagFocusLine ? Math.floor(diagFocusLine) : undefined;
      if (!focusLine && detail.stderr) {
        const lineMatch = detail.stderr.match(/:(\d+):|\bline\s+(\d+)\b/i);
        const rawLine = lineMatch?.[1] ?? lineMatch?.[2];
        if (rawLine) {
          const parsed = Number.parseInt(rawLine, 10);
          if (Number.isFinite(parsed) && parsed > 0) {
            focusLine = parsed;
          }
        }
      }

      const boundedCode = boundCodeContext(
        detail.code,
        MAX_ASSISTANT_FILE_CONTEXT_CHARS,
        focusLine
      );

      const displayText = `Quick Fix for ${targetFile}${diagLines[0] ? `: ${diagLines[0]}` : ''}`;
      const prompt = [
        `Fix the error in ${targetFile} (${targetLang}). Provide the corrected ${targetLang} code inside a \`\`\`${targetLang} block and briefly explain the fix.`,
        errorSummary,
        `Current code:\n\`\`\`${targetLang}\n${boundedCode}\n\`\`\``,
      ]
        .filter(Boolean)
        .join('\n\n');

      void sendPromptToLocalAssistant(displayText, prompt, targetLang, targetFile, 'debug_code');
    };

    window.addEventListener(ASSISTANT_QUICK_FIX_EVENT, handleQuickFixEvent);
    return () => window.removeEventListener(ASSISTANT_QUICK_FIX_EVENT, handleQuickFixEvent);
  }, [language, activeFileName]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatState.isGenerating || isPendingGenerationRef.current) return;

    setChatInput('');

    const fileLabel = activeFileName || `code.${language}`;
    const boundedCode =
      includeFileContext && currentCode.trim()
        ? boundCodeContext(currentCode, MAX_ASSISTANT_FILE_CONTEXT_CHARS)
        : '';
    const userPrompt =
      boundedCode
        ? `Active file: ${fileLabel} (${language})\n\`\`\`${language}\n${boundedCode}\n\`\`\`\n\nRequest: ${trimmed}`
        : `Active file: ${fileLabel} (${language})\n\nRequest: ${trimmed}`;

    await sendPromptToLocalAssistant(trimmed, userPrompt, language, fileLabel, 'complex_chat');
  };

  const handleCodeAction = async (mode: AssistantCodeAction) => {
    if (isPendingGenerationRef.current || chatState.isGenerating || isAnalyzing) return;
    setActiveSubTab('assistant');
    shouldAutoScrollRef.current = true;

    if (!currentCode || !currentCode.trim()) {
      updateChatStore((prev) => [
        ...prev,
        {
          id: `ai-notice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender: 'ai',
          text: EMPTY_EDITOR_ACTION_NOTICE,
        },
      ]);
      return;
    }

    const fileLabel = activeFileName?.trim() || `code.${language}`;
    const { displayText, userPrompt, ideAction } = buildCodeActionPrompt(
      mode,
      currentCode,
      fileLabel,
      language
    );

    if (mode === 'explain') onTriggerExplain?.();
    else if (mode === 'optimize') onTriggerOptimize?.();
    else onTriggerRefactor?.();

    await sendPromptToLocalAssistant(displayText, userPrompt, language, fileLabel, ideAction);
  };

  const handleCopyCode = (text: string, key: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1500);
      })
      .catch(() => {});
  };

  const canEditActiveFile = Boolean(activeFileName && activeFileName.trim().length > 0);

  const renderMessage = (msg: ChatMessage) => {
    const isUser = msg.sender === 'user';

    // Split text on fenced ```...``` blocks (also handles unclosed trailing block while streaming)
    const parts: { type: 'text' | 'code'; content: string; lang?: string }[] = [];
    const codeBlockRegex = /```([^\s`\r\n]*)[^\r\n]*\r?\n([\s\S]*?)(?:```|$)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = codeBlockRegex.exec(msg.text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', content: msg.text.slice(lastIndex, match.index) });
      }
      parts.push({
        type: 'code',
        content: match[2].replace(/^(?:\r?\n)+|(?:\r?\n)+$/g, ''),
        lang: match[1] || language || 'code',
      });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < msg.text.length) {
      parts.push({ type: 'text', content: msg.text.slice(lastIndex) });
    }

    if (parts.length === 0 && msg.isStreaming) {
      parts.push({ type: 'text', content: '' });
    }

    return (
      <div
        key={msg.id}
        className={`flex flex-col max-w-[94%] leading-relaxed text-xs gap-1.5 ${
          isUser ? 'ml-auto items-end' : 'mr-auto items-start'
        }`}
      >
        {parts.map((part, pi) => {
          const blockKey = `${msg.id}-${pi}`;
          if (part.type === 'code') {
            return (
              <div
                key={blockKey}
                className={`w-full rounded-md border overflow-hidden ${
                  isDarkMode ? 'border-[#303340] bg-[#0e1014]' : 'border-slate-200 bg-slate-900'
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border-b ${
                    isDarkMode ? 'bg-[#181a22] border-[#303340]' : 'bg-slate-800 border-slate-700'
                  }`}
                >
                  <span className="text-[10px] text-zinc-400 font-heading font-semibold uppercase tracking-wider">
                    {part.lang}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(part.content, blockKey)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-zinc-300 hover:text-[#ff9100] hover:bg-white/5 transition"
                      title="Copy code"
                    >
                      {copiedKey === blockKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === blockKey ? 'Copied' : 'Copy'}</span>
                    </button>
                    {canEditActiveFile && onInsertCode && (
                      <button
                        type="button"
                        onClick={() => onInsertCode(part.content)}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-zinc-300 hover:text-[#ff9100] hover:bg-white/5 transition"
                        title={`Insert at cursor in ${activeFileName || 'editor'}`}
                      >
                        <CornerDownLeft className="w-3 h-3" />
                        <span>Insert</span>
                      </button>
                    )}
                    {canEditActiveFile && onApplyCode && (
                      <button
                        type="button"
                        onClick={() => onApplyCode(part.content)}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-[#ff9100]/15 text-[#ff9100] hover:bg-[#ff9100]/25 transition font-semibold"
                        title={`Apply to ${activeFileName || 'active file'}`}
                      >
                        <FileCheck2 className="w-3 h-3" />
                        <span>Apply to Editor</span>
                      </button>
                    )}
                  </div>
                </div>
                <pre className="p-2.5 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
                  {tokenizeCode(part.content).map((tok, ti) => (
                    <span key={ti} className={TOKEN_COLOR_CLASSES[tok.type]}>
                      {tok.value}
                    </span>
                  ))}
                </pre>
              </div>
            );
          }

          return (
            <div
              key={blockKey}
              className={`px-3 py-2 rounded-xl whitespace-pre-wrap ${
                isUser
                  ? isDarkMode
                    ? 'bg-[#ff9100]/20 border border-[#ff9100]/40 text-amber-100'
                    : 'bg-amber-100 border border-amber-300 text-amber-950 shadow-sm'
                  : isDarkMode
                    ? 'bg-[#18191e] border border-[#252830] text-gray-200'
                    : 'bg-slate-100 border border-slate-200 text-slate-800 shadow-sm'
              }`}
            >
              {part.content.trim() || (msg.isStreaming ? 'Generating...' : '')}
            </div>
          );
        })}
      </div>
    );
  };

  const assistantSpec = QWEN35_MODELS['qwen3.5-2b'];
  const modelBadgeLabel = assistantSpec.shortLabel;
  const activeModelInfo = coordinatorState.models['qwen3.5-2b'];
  const ttftMs = activeModelInfo?.metrics.lastTtftMs ?? chatState.ttftMs;
  const tokensPerSec = activeModelInfo?.metrics.lastTokensPerSec ?? chatState.tokensPerSec;
  const loadTimeMs = activeModelInfo?.metrics.loadTimeMs ?? chatState.loadTimeMs;

  const hardwareBadgeLabel =
    chatState.backend === 'webgpu'
      ? 'WebGPU'
      : chatState.backend === 'wasm'
        ? 'CPU (WASM)'
        : chatState.status === 'loading'
          ? 'Detecting...'
          : coordinatorState.capability && !coordinatorState.capability.available
            ? 'CPU (WASM)'
            : 'Local';

  const statusDotClass =
    chatState.status === 'ready'
      ? 'bg-emerald-500'
      : chatState.status === 'loading'
        ? 'bg-amber-400 animate-pulse'
        : chatState.status === 'error'
          ? 'bg-rose-500'
          : isDarkMode
            ? 'bg-zinc-600'
            : 'bg-zinc-400';

  return (
    <div
      className={`h-full min-h-0 flex flex-col text-xs font-mono select-text overflow-hidden transition-colors duration-200 ${
        isDarkMode ? 'bg-[#141518] text-gray-200' : 'bg-white text-slate-800'
      }`}
    >
      {/* Sub Tabs + Local Model Hardware Status */}
      <div
        className={`shrink-0 px-3 border-b flex items-center justify-between gap-2 transition-colors duration-200 ${
          isDarkMode ? 'bg-[#18191d] border-[#252830]' : 'bg-slate-100 border-slate-200'
        }`}
      >
        <div className="flex space-x-1 shrink-0">
          {[
            { id: 'assistant', label: 'Assistant', Icon: Sparkles },
            { id: 'convert', label: 'Convert', Icon: ArrowRightLeft },
            { id: 'settings', label: 'Settings', Icon: null },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSubTab(id as typeof activeSubTab)}
              className={`py-2 px-3.5 border-b-2 font-heading font-semibold text-xs tracking-wide transition ${
                activeSubTab === id
                  ? 'border-[#ff9100] text-[#ff9100]'
                  : isDarkMode
                    ? 'border-transparent text-gray-400 hover:text-gray-200'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center space-x-1.5">
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{label}</span>
              </span>
            </button>
          ))}
        </div>

        {/* Locked Model Badge & Hardware Badge */}
        <div className="flex items-center gap-1.5 text-[11px] shrink-0 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass}`} />
          <span
            data-testid="assistant-model-badge"
            title={assistantSpec.label}
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${
              isDarkMode
                ? 'bg-[#1f2129] border-[#303340] text-zinc-200'
                : 'bg-white border-slate-300 text-slate-800'
            }`}
          >
            {modelBadgeLabel}
          </span>
          <span
            data-testid="assistant-hardware-badge"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${
              chatState.backend === 'webgpu'
                ? isDarkMode
                  ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-400'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : isDarkMode
                  ? 'bg-[#1f2129] border-[#303340] text-zinc-300'
                  : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            {chatState.backend === 'webgpu' ? (
              <Zap className="w-2.5 h-2.5" />
            ) : (
              <Cpu className="w-2.5 h-2.5" />
            )}
            <span>{hardwareBadgeLabel}</span>
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {/* SUBTAB 1: Assistant */}
        {activeSubTab === 'assistant' && (
          <div className="flex flex-col h-full min-h-0 overflow-hidden">
            {/* Action Buttons */}
            <div
              className={`shrink-0 grid grid-cols-3 gap-2 p-2.5 border-b transition-colors duration-200 ${
                isDarkMode ? 'border-[#1f2129]' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <button
                type="button"
                data-testid="assistant-explain-btn"
                onClick={() => void handleCodeAction('explain')}
                disabled={chatState.isGenerating || isAnalyzing || isPendingGeneration}
                className={`flex items-center justify-center space-x-1.5 py-1.5 px-2.5 rounded font-heading font-semibold text-xs transition disabled:opacity-50 border ${
                  isDarkMode
                    ? 'bg-[#1f2129] hover:bg-[#282b36] border-[#303340] text-gray-200'
                    : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800 shadow-sm'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#ff9100]" />
                <span>Explain</span>
              </button>
              <button
                type="button"
                data-testid="assistant-optimize-btn"
                onClick={() => void handleCodeAction('optimize')}
                disabled={chatState.isGenerating || isAnalyzing || isPendingGeneration}
                className={`flex items-center justify-center space-x-1.5 py-1.5 px-2.5 rounded font-heading font-semibold text-xs transition disabled:opacity-50 border ${
                  isDarkMode
                    ? 'bg-[#1f2129] hover:bg-[#282b36] border-[#303340] text-gray-200'
                    : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800 shadow-sm'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-[#ff9100]" />
                <span>Optimize</span>
              </button>
              <button
                type="button"
                data-testid="assistant-refactor-btn"
                onClick={() => void handleCodeAction('refactor')}
                disabled={chatState.isGenerating || isAnalyzing || isPendingGeneration}
                className={`flex items-center justify-center space-x-1.5 py-1.5 px-2.5 rounded font-heading font-semibold text-xs transition disabled:opacity-50 border ${
                  isDarkMode
                    ? 'bg-[#1f2129] hover:bg-[#282b36] border-[#303340] text-gray-200'
                    : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800 shadow-sm'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5 text-[#ff9100]" />
                <span>Refactor</span>
              </button>
            </div>

            {/* Scrollable Status, Analysis & Chat Messages */}
            <div
              ref={chatScrollRef}
              onScroll={handleChatScroll}
              className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2.5"
            >
              {/* WebGPU Capability Warning */}
              {coordinatorState.capability && !coordinatorState.capability.available && (
                <div
                  data-testid="assistant-webgpu-warning"
                  className={`px-3 py-1.5 rounded border text-[11px] flex items-center gap-2 ${
                    isDarkMode
                      ? 'border-amber-800/50 bg-amber-950/30 text-amber-300'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {coordinatorState.capability.reason ||
                      'WebGPU is unavailable in this browser; falling back to CPU (WASM).'}
                  </span>
                </div>
              )}

              {/* Live Performance Metrics */}
              {(chatState.status === 'ready' ||
                ttftMs !== null ||
                tokensPerSec !== null ||
                loadTimeMs !== null) && (
                <div
                  data-testid="assistant-perf-metrics"
                  className={`px-2.5 py-1 rounded border text-[10.5px] flex flex-wrap items-center justify-between gap-2 ${
                    isDarkMode
                      ? 'border-[#252830] bg-[#18191e] text-zinc-400'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span className="font-semibold text-[#ff9100]">{modelBadgeLabel}</span>
                  <div className="flex items-center gap-3 font-mono">
                    <span>
                      TTFT: {ttftMs !== null ? `${Math.round(ttftMs)} ms` : '--'}
                    </span>
                    <span>
                      {tokensPerSec !== null && tokensPerSec > 0
                        ? `${tokensPerSec.toFixed(1)} tok/s`
                        : '-- tok/s'}
                    </span>
                    <span>
                      Load: {loadTimeMs !== null ? `${Math.round(loadTimeMs)} ms` : '--'}
                    </span>
                  </div>
                </div>
              )}

              {/* Download / Loading Progress Bar */}
              {chatState.status === 'loading' && (
                <div
                  data-testid="assistant-model-progress"
                  className={`p-2.5 rounded border ${
                    isDarkMode
                      ? 'border-[#252830] bg-[#18191e]'
                      : 'border-slate-200 bg-slate-50 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                    <span className="flex items-center gap-1.5 font-semibold text-[#ff9100]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading {modelBadgeLabel} ({chatState.progress}%)</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-zinc-500 text-[10px] hidden sm:inline">
                        Cached in browser after first fetch
                      </span>
                      <button
                        type="button"
                        data-testid="assistant-cancel-load-btn"
                        onClick={() =>
                          modelCoordinator.cancelDownload(CHAT_DEFAULT_MODEL_ID)
                        }
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold transition ${
                          isDarkMode
                            ? 'border-[#303340] bg-[#1f2129] text-zinc-300 hover:text-rose-300'
                            : 'border-slate-300 bg-white text-slate-700 hover:text-rose-600'
                        }`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                  <div
                    className={`w-full h-1.5 rounded-full overflow-hidden ${
                      isDarkMode ? 'bg-[#0b0c0e]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className="h-full bg-[#ff9100] transition-all duration-200"
                      style={{ width: `${Math.max(4, chatState.progress)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Idle Disposal Notice */}
              {chatState.status === 'disposed' && (
                <div
                  className={`px-3 py-1.5 rounded border text-[11px] flex items-center justify-between ${
                    isDarkMode
                      ? 'border-[#252830] bg-[#18191e] text-zinc-400'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span>Model unloaded after 10m idle to free RAM. Send a prompt to reload.</span>
                  <button
                    type="button"
                    onClick={() => void modelCoordinator.loadModel(CHAT_DEFAULT_MODEL_ID, 'chat')}
                    className="text-[#ff9100] hover:underline font-semibold ml-2 shrink-0"
                  >
                    Reload Now
                  </button>
                </div>
              )}

              {/* Error Notice */}
              {chatState.status === 'error' && chatState.error && (
                <div
                  className={`px-3 py-2 rounded border text-[11px] flex items-center justify-between gap-2 ${
                    isDarkMode
                      ? 'border-rose-900/50 bg-rose-950/30 text-rose-300'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  <span className="flex items-center gap-1.5" title={chatState.error}>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {(() => {
                        const classified = classifyLocalAiError(chatState.error);
                        return chatState.errorCategory &&
                          chatState.errorCategory !== 'unknown' &&
                          classified.category === chatState.errorCategory &&
                          classified.userMessage !== chatState.error
                          ? `${classified.userMessage} (${chatState.error})`
                          : chatState.error;
                      })()}
                    </span>
                  </span>
                  <button
                    type="button"
                    data-testid="assistant-retry-btn"
                    onClick={() => void modelCoordinator.loadModel(CHAT_DEFAULT_MODEL_ID, 'chat')}
                    className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 font-semibold shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {chatMessages.map((msg) => renderMessage(msg))}
              {chatState.isGenerating && (
                <div
                  className={`mr-auto flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-[11px] border ${
                    isDarkMode
                      ? 'bg-[#18191e] border-[#252830] text-zinc-400'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <Loader2 className="w-3 h-3 animate-spin text-[#ff9100]" />
                  <span>Streaming response...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Prompt Input & Controls */}
            <div
              className={`shrink-0 border-t transition-colors duration-200 ${
                isDarkMode ? 'border-[#262832]' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="px-3 pt-2 flex items-center justify-between text-[11px]">
                <label
                  className={`inline-flex items-center gap-1.5 min-w-0 max-w-full cursor-pointer select-none ${
                    isDarkMode ? 'text-zinc-400' : 'text-zinc-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={includeFileContext}
                    onChange={(e) => setIncludeFileContext(e.target.checked)}
                    className="rounded accent-[#ff9100] w-3.5 h-3.5 cursor-pointer shrink-0"
                  />
                  <FileCode2 className="w-3 h-3 text-[#ff9100] shrink-0" />
                  <span className="truncate">
                    Include {activeFileName || 'active file'} ({language})
                  </span>
                </label>
              </div>
              <form onSubmit={handleSendChat} className="flex items-center space-x-2 p-2.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={`Ask Qwen3.5 about ${activeFileName || 'your code'}...`}
                  disabled={chatState.isGenerating || isPendingGeneration}
                  className={`flex-1 min-w-0 px-3 py-2 rounded border focus:outline-none focus:ring-1 focus:ring-[#ff9100] text-xs disabled:opacity-60 ${
                    isDarkMode
                      ? 'bg-[#141518] text-gray-200 border-[#252830] placeholder:text-gray-500'
                      : 'bg-white text-slate-900 border-slate-300 placeholder:text-slate-400 shadow-inner'
                  }`}
                />
                {chatState.isGenerating || isPendingGeneration ? (
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    data-testid="assistant-stop-btn"
                    className="shrink-0 px-2.5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-heading font-bold rounded transition shadow-sm inline-flex items-center gap-1"
                    title="Stop generation"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isPendingGeneration}
                    data-testid="assistant-send-btn"
                    className="shrink-0 p-2 bg-[#ff9100] hover:bg-[#e08000] text-[#0b0c0e] font-heading font-bold rounded transition shadow-sm disabled:opacity-50"
                    title="Send prompt"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            </div>
          </div>
        )}

        {/* SUBTAB 2: Code Conversion */}
        {activeSubTab === 'convert' && (
          <div className="flex-1 min-h-0 p-3.5 space-y-4 overflow-y-auto">
            <div>
              <h4 className={`font-heading font-bold text-sm mb-1 ${isDarkMode ? 'text-gray-200' : 'text-slate-900'}`}>
                Convert Language
              </h4>
              <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
                Translate your code from {language} to another language.
              </p>
            </div>

            <div
              className={`flex items-center space-x-3 p-3 rounded-lg border ${
                isDarkMode ? 'bg-[#141518] border-[#23252d]' : 'bg-slate-50 border-slate-200 shadow-sm'
              }`}
            >
              <div className="flex items-center space-x-2">
                <LanguageIcon languageId={language} size={20} />
                <span className={`text-xs font-heading font-bold capitalize ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  {language}
                </span>
              </div>
              <span className={`text-xs ${isDarkMode ? 'text-gray-500' : 'text-slate-400'}`}>-&gt;</span>
              <div className="flex items-center space-x-2">
                <LanguageIcon languageId={targetLang} size={20} />
                <span className="text-xs font-heading font-bold text-[#ff9100] capitalize">{targetLang}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className={`text-xs font-heading font-semibold block ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
                Target Language:
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3 pointer-events-none">
                  <LanguageIcon languageId={targetLang} size={16} />
                </div>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2.5 rounded border text-xs font-heading font-semibold focus:outline-none focus:border-[#ff9100] cursor-pointer ${
                    isDarkMode ? 'bg-[#1c1e24] text-gray-200 border-[#2d303b]' : 'bg-white text-slate-900 border-slate-300 shadow-sm'
                  }`}
                >
                  {SUPPORTED_LANGUAGES.filter((l) => l.id !== language).map((l) => (
                    <option key={l.id} value={l.id} className={isDarkMode ? 'bg-[#1c1e24] text-gray-200' : 'bg-white text-slate-900'}>
                      {l.name} ({l.version})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={isConverting}
              onClick={() => void handleConvertClick()}
              className="w-full py-2.5 bg-[#ff9100] hover:bg-[#e08000] disabled:opacity-60 disabled:cursor-not-allowed text-[#0b0c0e] font-heading font-bold rounded shadow-sm transition text-xs flex items-center justify-center space-x-2"
            >
              <LanguageIcon languageId={targetLang} size={16} />
              <span>{isConverting ? 'Converting...' : `Convert to ${targetLang.toUpperCase()}`}</span>
            </button>
          </div>
        )}

        {/* SUBTAB 3: Settings */}
        {activeSubTab === 'settings' && (
          <div className="flex-1 min-h-0 p-3.5 space-y-4 overflow-y-auto">
            <h4 className={`font-heading font-bold text-sm ${isDarkMode ? 'text-gray-200' : 'text-slate-900'}`}>
              Assistant Settings
            </h4>

            <div className="space-y-2">
              <span className={`text-xs block font-heading font-semibold ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
                Operational Mode:
              </span>
              <div className="space-y-2">
                {[
                  { id: 'manual', label: 'Manual', desc: 'Only analyze and suggest; do not generate automatic diffs.' },
                  { id: 'confirm', label: 'Confirm Before Applying', desc: 'Show side-by-side diff modal; apply upon approval.' },
                  { id: 'automatic', label: 'Automatic', desc: 'Apply fix directly and recompile.' },
                ].map((mode) => (
                  <label
                    key={mode.id}
                    className={`flex items-start space-x-2.5 p-2.5 rounded border cursor-pointer transition ${
                      settings.operationalMode === mode.id
                        ? 'bg-[#ff9100]/10 border-[#ff9100]'
                        : isDarkMode
                          ? 'bg-[#18191d] border-[#282a33] hover:border-[#ff9100]/40'
                          : 'bg-slate-50 border-slate-200 hover:border-[#ff9100]/40 shadow-sm'
                    }`}
                  >
                    <input
                      type="radio"
                      name="operationalMode"
                      checked={settings.operationalMode === mode.id}
                      onChange={() => onUpdateSettings({ operationalMode: mode.id as 'manual' | 'confirm' | 'automatic' })}
                      className="mt-0.5 accent-[#ff9100]"
                    />
                    <div>
                      <span className={`font-heading font-bold block text-xs ${isDarkMode ? 'text-gray-200' : 'text-slate-900'}`}>
                        {mode.label}
                      </span>
                      <span className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>{mode.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className={`space-y-2 pt-2 border-t ${isDarkMode ? 'border-[#262832]' : 'border-slate-200'}`}>
              {[
                { key: 'autoFixErrors', label: 'Auto Fix Errors' },
                { key: 'explainErrors', label: 'Explain Errors with Comments' },
                { key: 'suggestImprovements', label: 'Suggest Optimizations' },
                { key: 'generateTestCases', label: 'Generate Test Cases' },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between py-1.5">
                  <span className={`text-xs font-heading font-semibold ${isDarkMode ? 'text-gray-200' : 'text-slate-800'}`}>
                    {item.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={(settings as unknown as Record<string, boolean>)[item.key]}
                    onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                    className="rounded border-gray-700 accent-[#ff9100] w-4 h-4 cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
