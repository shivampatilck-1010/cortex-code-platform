/**
 * Pure helper utilities for prefix/suffix inline code completion with Qwen3.5.
 * Kept dependency-free so workers, clients, and Node/TSX unit tests can import directly.
 */

export const DEFAULT_FIM_LINES_BEFORE = 50;
export const DEFAULT_FIM_LINES_AFTER = 20;

/**
 * Slices text before and after the cursor to bounded prefix/suffix line windows
 * (~50 lines before, ~20 lines after by default).
 */
export function sliceFimContext(
  textBefore: string,
  textAfter: string,
  maxLinesBefore = DEFAULT_FIM_LINES_BEFORE,
  maxLinesAfter = DEFAULT_FIM_LINES_AFTER
): { prefix: string; suffix: string } {
  const beforeLines = textBefore.split(/\r?\n/);
  const slicedBefore =
    maxLinesBefore <= 0
      ? ''
      : beforeLines.length > maxLinesBefore
        ? beforeLines.slice(beforeLines.length - maxLinesBefore).join('\n')
        : beforeLines.join('\n');

  const afterLines = textAfter.split(/\r?\n/);
  const slicedAfter =
    maxLinesAfter <= 0
      ? ''
      : afterLines.length > maxLinesAfter
        ? afterLines.slice(0, maxLinesAfter).join('\n')
        : afterLines.join('\n');

  return {
    prefix: slicedBefore,
    suffix: slicedAfter,
  };
}

export interface PrefixSuffixChatMessage {
  role: 'system' | 'user';
  content: string;
}

/**
 * Builds structured system + user messages for Qwen3.5 prefix/suffix inline completion.
 */
export function buildPrefixSuffixMessages(
  prefix: string,
  suffix: string,
  language?: string
): PrefixSuffixChatMessage[] {
  const safeLang = (language || 'code').trim() || 'code';
  return [
    {
      role: 'system',
      content:
        `You are an inline code completion engine for ${safeLang}. ` +
        'Output ONLY the exact missing code that belongs at <CURSOR> between <prefix> and <suffix>. ' +
        'Do not repeat prefix or suffix text, do not use markdown code fences, and do not include <think> reasoning.',
    },
    {
      role: 'user',
      content:
        `Language: ${safeLang}\n` +
        'Insert only the code at <CURSOR> between <prefix> and <suffix>.\n\n' +
        `<prefix>\n${prefix}\n</prefix>\n` +
        `<suffix>\n${suffix}\n</suffix>`,
    },
  ];
}

/**
 * Formats prefix/suffix inline completion messages into a Qwen3.5 ChatML prompt
 * with thinking disabled (`enable_thinking: false`).
 */
export function buildPrefixSuffixPrompt(
  prefix: string,
  suffix: string,
  language?: string
): string {
  const [systemMsg, userMsg] = buildPrefixSuffixMessages(prefix, suffix, language);
  return (
    `<|im_start|>system\n${systemMsg.content}<|im_end|>\n` +
    `<|im_start|>user\n${userMsg.content}<|im_end|>\n` +
    `<|im_start|>assistant\n<think>\n\n</think>\n\n`
  );
}

function stripThinkBlocksLinear(input: string): string {
  const lower = input.toLowerCase();
  const openTag = '<think>';
  const closeTag = '</think>';
  let out = '';
  let depth = 0;
  let i = 0;

  while (i < input.length) {
    if (lower.startsWith(openTag, i)) {
      depth += 1;
      i += openTag.length;
      continue;
    }
    if (lower.startsWith(closeTag, i)) {
      if (depth > 0) {
        depth -= 1;
      }
      i += closeTag.length;
      continue;
    }
    if (depth === 0) {
      out += input[i];
    }
    i += 1;
  }

  return out;
}

/**
 * Strips `<think>...</think>` blocks (including nested or unclosed blocks), inline markdown
 * code fences, and `<|...` control tokens (e.g. `<|endoftext|>`, `<|im_end|>`, or partial `<|`
 * fragments) from generated inline completions while preserving intentional leading/internal spaces.
 */
export function stripControlTokens(text: string): string {
  if (!text) return '';

  const normalized = text.replace(/\r\n/g, '\n');
  const hadLeadingThink = /^\s*<think>/i.test(normalized);

  let cleaned = stripThinkBlocksLinear(normalized);

  if (hadLeadingThink) {
    cleaned = cleaned.replace(/^\n+/, '');
  }

  cleaned = cleaned.replace(/<\|[\s\S]*$/, '');

  if (/^```/.test(cleaned)) {
    cleaned = cleaned.replace(/^```[^\s`]*\r?\n?/, '');
    cleaned = cleaned.replace(/^\n+/, '');
  }

  cleaned = cleaned.replace(/\r?\n?```\s*$/, '');

  return cleaned;
}
