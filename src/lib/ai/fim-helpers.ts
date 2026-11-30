/**
 * Pure helper utilities for Fill-in-the-Middle (FIM) inline code completion.
 * Kept dependency-free so workers, clients, and Node/TSX unit tests can import directly.
 */

export const DEFAULT_FIM_LINES_BEFORE = 50;
export const DEFAULT_FIM_LINES_AFTER = 20;

/**
 * Slices text before and after the cursor to bounded line windows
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

/**
 * Formats a Qwen2.5-Coder Fill-in-the-Middle (FIM) prompt.
 */
export function buildFimPrompt(prefix: string, suffix: string): string {
  return `<|fim_prefix|>${prefix}<|fim_suffix|>${suffix}<|fim_middle|>`;
}

/**
 * Strips any trailing `<|...` control tokens (e.g. `<|endoftext|>`, `<|fim_pad|>`,
 * `<|im_end|>`, or partial `<|` fragments) from generated inline completions.
 */
export function stripControlTokens(text: string): string {
  if (!text) return '';
  return text
    .replace(/<\|[\s\S]*$/, '')
    .replace(/\r\n/g, '\n');
}
