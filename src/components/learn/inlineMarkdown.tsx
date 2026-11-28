'use client';

import React from 'react';

const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\[[^\]]+\]\([^)\n]+\)|\*\*[^*\n]+?\*\*|~~[^~\n]+?~~|(?<![a-zA-Z0-9])_[^_\n]+?_(?![a-zA-Z0-9])|\*[^*\n]+?\*)/g;

/**
 * Lightweight deterministic inline-Markdown renderer supporting `code`, **bold**,
 * *italic* or _italic_, ~~strikethrough~~, and safe [links](https://...) without
 * raw HTML injection or mangling snake_case identifiers.
 */
export function renderInlineMarkdown(
  text: string,
  options?: { codeClassName?: string }
): React.ReactNode {
  const input = String(text ?? '');
  if (!input) return null;

  const codeCls =
    options?.codeClassName ||
    'font-mono text-[12.5px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/[0.08] text-course-ink dark:text-course-accent';

  const parts = input.split(INLINE_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className={codeCls}>
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const m = part.match(/^\[([^\]]+)\]\(([^)\n]+)\)$/);
      if (m) {
        const label = m[1];
        const rawHref = m[2].trim().split(/\s+/)[0];
        const isSafe = /^(?:https?:\/\/|#|\/)/i.test(rawHref);
        if (isSafe) {
          const isExternal = /^https?:\/\//i.test(rawHref);
          return (
            <a
              key={idx}
              href={rawHref}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="text-course-ink dark:text-course-accent hover:underline font-medium"
            >
              {label}
            </a>
          );
        }
        return <React.Fragment key={idx}>{label}</React.Fragment>;
      }
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A] dark:text-white">
          {renderInlineMarkdown(part.slice(2, -2), options)}
        </strong>
      );
    }

    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={idx} className="line-through opacity-75">
          {renderInlineMarkdown(part.slice(2, -2), options)}
        </del>
      );
    }

    if (
      ((part.startsWith('*') && part.endsWith('*')) ||
        (part.startsWith('_') && part.endsWith('_'))) &&
      part.length > 2
    ) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Splits `~~strikethrough~~` occurrences inside ReactMarkdown text nodes when remark-gfm is absent.
 */
export function renderGfmTextChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === 'string' && child.includes('~~')) {
      const chunks = child.split(/(~~[^~\n]+~~)/g);
      return chunks.map((chunk, idx) =>
        chunk.startsWith('~~') && chunk.endsWith('~~') && chunk.length > 4 ? (
          <del key={idx} className="line-through opacity-75">
            {chunk.slice(2, -2)}
          </del>
        ) : (
          <React.Fragment key={idx}>{chunk}</React.Fragment>
        )
      );
    }
    return child;
  });
}
