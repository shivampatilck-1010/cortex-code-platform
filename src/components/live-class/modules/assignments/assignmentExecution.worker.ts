/**
 * Dedicated Web Worker for Assignment Code Execution
 * Evaluates JavaScript/TypeScript assignment solutions in an isolated background thread.
 */

export interface AssignmentWorkerRequest {
  id: number;
  code: string;
  input: string;
  expectedOutput: string;
}

export interface AssignmentWorkerResponse {
  id: number;
  passed: boolean;
  output: string;
  runtimeMs: number;
  error?: string;
  errorType?: 'syntax_error' | 'runtime_error' | 'worker_error';
}

interface WorkerExecutionContext {
  onmessage: ((event: MessageEvent<any>) => void) | null;
  postMessage: (message: any) => void;
  onerror: ((event: any) => void) | null;
}

const workerScope: WorkerExecutionContext = self as any;

/**
 * Sanitizes TypeScript types and decorators for execution in modern JavaScript runtimes.
 */
function stripTypeScriptSyntaxSafe(src: string): string {
  // Scan character-by-character so strings, template literals, object literals,
  // and ternary expressions are preserved intact while stripping parameter/return types.
  let out = '';
  const n = src.length;
  let i = 0;

  const isIdentChar = (c: string) => /[A-Za-z0-9_$]/.test(c);
  const skipWs = (idx: number) => {
    while (idx < n && /\s/.test(src[idx])) idx++;
    return idx;
  };
  const copyQuoted = (quote: string) => {
    out += quote;
    i++;
    while (i < n) {
      const ch = src[i];
      out += ch;
      if (ch === '\\' && i + 1 < n) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) {
        i++;
        break;
      }
      i++;
    }
  };
  const skipTypeUntil = (stopSet: Set<string>, startIdx: number): number => {
    let idx = startIdx;
    let pDepth = 0;
    let bDepth = 0;
    let cDepth = 0;
    let aDepth = 0;
    while (idx < n) {
      const ch = src[idx];
      if (ch === '"' || ch === "'" || ch === '`') {
        idx++;
        while (idx < n) {
          if (src[idx] === '\\') { idx += 2; continue; }
          if (src[idx] === ch) { idx++; break; }
          idx++;
        }
        continue;
      }
      if (pDepth === 0 && bDepth === 0 && cDepth === 0 && aDepth === 0) {
        if (stopSet.has(ch)) return idx;
        if (ch === '=' && src[idx + 1] === '>' && stopSet.has('=>')) return idx;
      }
      if (ch === '(') pDepth++;
      else if (ch === ')' && pDepth > 0) pDepth--;
      else if (ch === '[') bDepth++;
      else if (ch === ']' && bDepth > 0) bDepth--;
      else if (ch === '{') cDepth++;
      else if (ch === '}' && cDepth > 0) cDepth--;
      else if (ch === '<' && src[idx + 1] !== '=') aDepth++;
      else if (ch === '>' && src[idx - 1] !== '=' && aDepth > 0) aDepth--;
      idx++;
    }
    return idx;
  };

  const skipReturnTypeEnd = (startIdx: number): { endIdx: number; kind: 'brace' | 'arrow' | 'other' } => {
    let idx = startIdx;
    let pDepth = 0;
    let bDepth = 0;
    let aDepth = 0;
    while (idx < n) {
      const ch = src[idx];
      if (ch === '"' || ch === "'" || ch === '`') {
        idx++;
        while (idx < n) {
          if (src[idx] === '\\') { idx += 2; continue; }
          if (src[idx] === ch) { idx++; break; }
          idx++;
        }
        continue;
      }
      if (pDepth === 0 && bDepth === 0 && aDepth === 0) {
        if (ch === '=' && src[idx + 1] === '>') {
          return { endIdx: idx, kind: 'arrow' };
        }
        if (ch === ';') {
          return { endIdx: idx, kind: 'other' };
        }
        if (ch === '{') {
          // Find matching '}' for this '{' block
          let cDepth = 1;
          let scan = idx + 1;
          while (scan < n && cDepth > 0) {
            const c = src[scan];
            if (c === '"' || c === "'" || c === '`') {
              scan++;
              while (scan < n) {
                if (src[scan] === '\\') { scan += 2; continue; }
                if (src[scan] === c) { scan++; break; }
                scan++;
              }
              continue;
            }
            if (c === '{') cDepth++;
            else if (c === '}') cDepth--;
            scan++;
          }
          const nextTok = skipWs(scan);
          const nextCh = src[nextTok];
          if (
            nextCh === '{' ||
            src.slice(nextTok, nextTok + 2) === '=>' ||
            nextCh === '|' ||
            nextCh === '&' ||
            nextCh === '['
          ) {
            idx = nextTok;
            continue;
          }
          return { endIdx: idx, kind: 'brace' };
        }
      }
      if (ch === '(') pDepth++;
      else if (ch === ')' && pDepth > 0) pDepth--;
      else if (ch === '[') bDepth++;
      else if (ch === ']' && bDepth > 0) bDepth--;
      else if (ch === '<' && src[idx + 1] !== '=') aDepth++;
      else if (ch === '>' && src[idx - 1] !== '=' && aDepth > 0) aDepth--;
      idx++;
    }
    return { endIdx: idx, kind: 'other' };
  };
  // Track '(' stack: whether each paren belongs to a parameter list or call/grouping
  const parenIsParamStack: Array<{ isParam: boolean; baseBrace: number }> = [];
  let braceDepth = 0;
  let lastWord = '';
  let lastNonWs = '';

  while (i < n) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      copyQuoted(ch);
      lastNonWs = ch;
      lastWord = '';
      continue;
    }

    if (ch === '{') {
      braceDepth++;
      out += ch;
      lastNonWs = '{';
      lastWord = '';
      i++;
      continue;
    }
    if (ch === '}') {
      if (braceDepth > 0) braceDepth--;
      out += ch;
      lastNonWs = '}';
      lastWord = '';
      i++;
      continue;
    }

    if (ch === '(') {
      // Heuristic: param list after `function`, `function name`, `=>`, `constructor`, or method;
      // or arrow function `(a: T)` whose matching `)` is followed by `=>` or `: RetType =>` / `: RetType {`.
      let isParam = lastWord === 'function' || /^(function|constructor)$/.test(lastWord);
      if (!isParam) {
        // Scan forward inside this (...) to see what follows matching ')'
        let pD = 1;
        let scan = i + 1;
        while (scan < n && pD > 0) {
          const c = src[scan];
          if (c === '"' || c === "'" || c === '`') {
            scan++;
            while (scan < n) {
              if (src[scan] === '\\') { scan += 2; continue; }
              if (src[scan] === c) { scan++; break; }
              scan++;
            }
            continue;
          }
          if (c === '(') pD++;
          else if (c === ')') pD--;
          scan++;
        }
        const afterParen = skipWs(scan);
        if (src.slice(afterParen, afterParen + 2) === '=>') {
          isParam = true;
        } else if (src[afterParen] === ':') {
          const retInfo = skipReturnTypeEnd(afterParen + 1);
          if (retInfo.kind === 'brace' || retInfo.kind === 'arrow') {
            isParam = true;
          }
        } else if (lastWord && !/^(if|for|while|switch|catch|return|typeof|await)$/.test(lastWord) && src[afterParen] === '{') {
          isParam = true;
        }
      }
      parenIsParamStack.push({ isParam, baseBrace: braceDepth });
      out += ch;
      lastNonWs = '(';
      lastWord = '';
      i++;
      continue;
    }

    if (ch === ')') {
      const top = parenIsParamStack.pop();
      out += ch;
      i++;
      if (top?.isParam) {
        const wsEnd = skipWs(i);
        if (src[wsEnd] === ':') {
          const retInfo = skipReturnTypeEnd(wsEnd + 1);
          if (retInfo.kind === 'brace' || retInfo.kind === 'arrow') {
            i = retInfo.endIdx;
            out += ' ';
          }
        }
      }
      lastNonWs = ')';
      lastWord = '';
      continue;
    }

    const topParen = parenIsParamStack[parenIsParamStack.length - 1];
    if (
      topParen &&
      topParen.isParam &&
      topParen.baseBrace === braceDepth &&
      ch === '?' &&
      src[skipWs(i + 1)] === ':'
    ) {
      // Optional param marker `x?: Type` -> skip `?` before `:`
      i++;
      continue;
    }

    if (
      topParen &&
      topParen.isParam &&
      topParen.baseBrace === braceDepth &&
      ch === ':' &&
      (isIdentChar(lastNonWs) || lastNonWs === '}' || lastNonWs === ']' || lastNonWs === '?')
    ) {
      i = skipTypeUntil(new Set([',', ')', '=']), i + 1);
      lastNonWs = '';
      lastWord = '';
      continue;
    }

    // Track words
    if (/[A-Za-z_$]/.test(ch)) {
      let end = i + 1;
      while (end < n && isIdentChar(src[end])) end++;
      const word = src.slice(i, end);
      out += word;
      lastWord = word;
      lastNonWs = word[word.length - 1];
      i = end;
      continue;
    }

    if (!/\s/.test(ch)) {
      lastNonWs = ch;
      lastWord = '';
    }
    out += ch;
    i++;
  }
  return out;
}

export function sanitizeTypeScript(src: string): string {
  const withoutDecls = src
    .replace(/\bexport\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b|interface\b|type\b|default\b)/g, '')
    // Remove interface declarations (supports single-level fields like RBNode)
    .replace(/\binterface\s+\w+(?:<[^>]+>)?(?:\s+extends\s+[^{]+)?\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '')
    // Remove type aliases
    .replace(/\btype\s+\w+(?:<[^>]+>)?\s*=\s*[\s\S]*?;/g, '')
    // Remove variable type annotations: const x: Type =
    .replace(/\b(const|let|var)\s+([a-zA-Z0-9_$]+)\s*:\s*[^=;\n]+(?=\s*=|\s*;)/g, '$1 $2')
    // Remove generic instantiation calls: fn<Type>(...) -> fn(...)
    .replace(/\b([a-zA-Z0-9_$]+)\s*<[A-Za-z0-9_<>[\]|&,\s]+>\s*\(/g, '$1(')
    // Remove 'as Type' assertions
    .replace(/\s+as\s+(?:const|[A-Za-z0-9_<>[\]|&]+(?:\s*\|\s*[A-Za-z0-9_<>[\]|&]+)*)/g, '');
  return stripTypeScriptSyntaxSafe(withoutDecls);
}

/**
 * Normalizes output strings for consistent comparison across platforms.
 */
function normalizeOutput(val: unknown): string {
  return String(val ?? '').trim().replace(/\s+/g, '').replace(/["']/g, '');
}

workerScope.onmessage = (event: MessageEvent<unknown>) => {
  const startTime = performance.now();
  const data = event.data as Partial<AssignmentWorkerRequest> | null | undefined;

  // Validate message structure
  if (
    !data ||
    typeof data !== 'object' ||
    (typeof data.id !== 'number' && typeof data.id !== 'string') ||
    typeof data.code !== 'string'
  ) {
    const errorResponse: AssignmentWorkerResponse = {
      id: typeof data?.id === 'number' || typeof data?.id === 'string' ? (data.id as number) : -1,
      passed: false,
      output: 'Malformed message received by execution worker',
      runtimeMs: 0,
      error: 'Worker protocol error: Invalid message payload received.',
      errorType: 'worker_error',
    };
    workerScope.postMessage(errorResponse);
    return;
  }

  const { id, code, input, expectedOutput } = data as AssignmentWorkerRequest;

  try {
    const sanitizedCode = sanitizeTypeScript(code);

    // Evaluate in isolated scope with shadowed globals to prevent unauthorized
    // access to network APIs, storage, or worker communication primitives
    const runner = new Function(
      'input',
      'globalThis',
      'self',
      'postMessage',
      'importScripts',
      'addEventListener',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'indexedDB',
      'BroadcastChannel',
      'Worker',
      'SharedWorker',
      'caches',
      `"use strict";
      ${sanitizedCode}
      try {
        var __trimmedExpr = typeof input === 'string' ? input.trim() : '';
        if (__trimmedExpr && (/^[A-Za-z_$][A-Za-z0-9_$]*\s*\(/.test(__trimmedExpr) || /^[{[]/.test(__trimmedExpr))) {
          try {
            var __evalRes = eval(__trimmedExpr);
            return typeof __evalRes === 'string' ? __evalRes : JSON.stringify(__evalRes);
          } catch (__exprErr) {
            if (typeof solve !== 'function' && typeof validateRedBlack !== 'function') {
              throw __exprErr;
            }
          }
        }
        if (typeof solve === 'function') return JSON.stringify(solve(input));
        if (typeof validateRedBlack === 'function') return JSON.stringify(validateRedBlack(input));
        return String(eval(input));
      } catch(e) {
        throw e;
      }`
    );

    let inputArg: unknown = input;
    try {
      if (typeof input === 'string' && (input.startsWith('[') || input.startsWith('{'))) {
        inputArg = JSON.parse(input);
      }
    } catch {
      // Retain raw input string if JSON parse does not apply
    }

    // Call runner with shadowed identifiers (13 shadowed globals)
    const rawOutput = runner(
      inputArg,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );

    const elapsed = Math.max(1, Math.round(performance.now() - startTime));
    const normOut = normalizeOutput(rawOutput);
    const normExp = normalizeOutput(expectedOutput);

    // Strict normalized match with guarded partial match for multi-field summaries (never empty/numeric/array prefix)
    const passed =
      normExp.length === 0
        ? normOut.length === 0
        : normOut === normExp ||
          (normOut.length > 5 &&
            normExp.length > 0 &&
            !/^[\[{]/.test(normExp) &&
            !/^-?\d+(\.\d+)?$/.test(normExp) &&
            normOut.includes(normExp));

    const response: AssignmentWorkerResponse = {
      id,
      passed,
      output: String(rawOutput ?? ''),
      runtimeMs: elapsed,
    };
    workerScope.postMessage(response);
  } catch (err: unknown) {
    const elapsed = Math.max(1, Math.round(performance.now() - startTime));
    const errorObj = err instanceof Error ? err : new Error(String(err));
    const isSyntax =
      errorObj instanceof SyntaxError ||
      errorObj.name === 'SyntaxError' ||
      errorObj.message.includes('Unexpected token') ||
      errorObj.message.includes('Unexpected identifier');

    const response: AssignmentWorkerResponse = {
      id,
      passed: false,
      output: isSyntax ? `Syntax Error: ${errorObj.message}` : `Runtime Error: ${errorObj.message}`,
      runtimeMs: elapsed,
      error: errorObj.message,
      errorType: isSyntax ? 'syntax_error' : 'runtime_error',
    };
    workerScope.postMessage(response);
  }
};

// Handle unhandled errors inside worker context
workerScope.onerror = (event: ErrorEvent | string) => {
  const errMsg = typeof event === 'string' ? event : event?.message || 'Unknown worker runtime error';
  const response: AssignmentWorkerResponse = {
    id: -1,
    passed: false,
    output: `Worker Fatal Error: ${errMsg}`,
    runtimeMs: 0,
    error: errMsg,
    errorType: 'worker_error',
  };
  workerScope.postMessage(response);
};
