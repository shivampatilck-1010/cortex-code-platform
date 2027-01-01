/**
 * Cortex Client-Side WebAssembly & Web Worker Execution Engine
 *
 * Enables zero-cost, sub-10ms in-browser code execution for:
 * 1. JavaScript & TypeScript via isolated Web Worker sandbox
 * 2. Python 3 via on-demand Pyodide WebAssembly runtime
 *
 * Eliminates server queue delays and cloud compute costs for client runs.
 */

export interface WasmExecutionResult {
  status: 'success' | 'error';
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  exitCode: number;
  engine: 'client-wasm' | 'client-worker';
}

/**
 * Executes JavaScript code inside an isolated Web Worker sandbox with standard stream capture.
 */
export async function executeJavaScriptInWorker(
  code: string,
  stdin: string = '',
  timeoutMs: number = 8000
): Promise<WasmExecutionResult> {
  const startTime = performance.now();

  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return {
      status: 'error',
      stdout: '',
      stderr: 'Web Worker execution is only available in a browser environment.\n',
      executionTimeMs: 0,
      exitCode: 1,
      engine: 'client-worker',
    };
  }

  const normalizedStdin = (stdin || '').replace(/\r\n/g, '\n');
  const stdinLines = normalizedStdin === '' ? [] : normalizedStdin.split('\n');
  if (stdinLines.length > 0 && normalizedStdin.endsWith('\n')) {
    stdinLines.pop();
  }

  return new Promise((resolve) => {
    let resolved = false;

    // Worker bootstrap script with console hijacking, stdin helpers, and error boundary
    const workerScript = `
      self.onmessage = function(e) {
        var userCode = e.data.code;
        var stdin = typeof e.data.stdin === 'string' ? e.data.stdin : '';
        var stdinLines = Array.isArray(e.data.stdinLines) ? e.data.stdinLines : [];
        var stdinCursor = 0;
        var logs = [];
        var errors = [];

        function formatArg(a) {
          if (a === null) return 'null';
          if (a === undefined) return 'undefined';
          if (typeof a === 'object') {
            try {
              return JSON.stringify(a, null, 2);
            } catch (err) {
              return String(a);
            }
          }
          return String(a);
        }

        console.log = function() {
          var args = Array.prototype.slice.call(arguments);
          logs.push(args.map(formatArg).join(' '));
        };

        console.info = console.log;

        console.warn = function() {
          var args = Array.prototype.slice.call(arguments);
          logs.push('[WARN] ' + args.map(formatArg).join(' '));
        };

        console.error = function() {
          var args = Array.prototype.slice.call(arguments);
          errors.push(args.map(formatArg).join(' '));
        };

        self.readline = function() {
          if (stdinCursor < stdinLines.length) {
            return stdinLines[stdinCursor++];
          }
          return '';
        };
        self.input = self.readline;
        self.prompt = function(msg) {
          if (msg !== undefined && msg !== null && String(msg).length > 0) {
            logs.push(String(msg));
          }
          return self.readline();
        };
        self.readAllStdin = function() {
          return stdin;
        };

        try {
          var runFn = new Function('stdin', userCode);
          var result = runFn(stdin);
          if (result !== undefined && logs.length === 0) {
            logs.push(formatArg(result));
          }
          self.postMessage({ success: true, logs: logs, errors: errors });
        } catch (err) {
          errors.push(err && err.stack ? err.stack : String(err));
          self.postMessage({ success: false, logs: logs, errors: errors });
        }
      };
    `;

    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);

    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        const duration = Math.round(performance.now() - startTime);
        resolve({
          status: 'error',
          stdout: '',
          stderr: `Execution Timeout: Process exceeded maximum time limit of ${timeoutMs}ms.\n`,
          executionTimeMs: duration,
          exitCode: 124,
          engine: 'client-worker',
        });
      }
    }, timeoutMs);

    worker.onmessage = (event) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        const duration = Math.round(performance.now() - startTime);
        const data = event.data || {};
        const success = Boolean(data.success);
        const logs: string[] = Array.isArray(data.logs) ? data.logs : [];
        const errors: string[] = Array.isArray(data.errors) ? data.errors : [];

        resolve({
          status: success && errors.length === 0 ? 'success' : 'error',
          stdout: logs.length > 0 ? logs.join('\n') + '\n' : '',
          stderr: errors.length > 0 ? errors.join('\n') + '\n' : '',
          executionTimeMs: duration,
          exitCode: success && errors.length === 0 ? 0 : 1,
          engine: 'client-worker',
        });
      }
    };

    worker.onerror = (err) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        const duration = Math.round(performance.now() - startTime);
        resolve({
          status: 'error',
          stdout: '',
          stderr: `Runtime Error: ${err.message || 'Worker thread execution failed'}\n`,
          executionTimeMs: duration,
          exitCode: 1,
          engine: 'client-worker',
        });
      }
    };

    worker.postMessage({ code, stdin: normalizedStdin, stdinLines });
  });
}

// ============================================================================
// Pure-JS TypeScript Type Stripper (Client Bundle Safe, Zero Node Dependencies)
// ============================================================================

type TsTokenType =
  | 'ident'
  | 'number'
  | 'string'
  | 'template_full'
  | 'template_head'
  | 'template_middle'
  | 'template_tail'
  | 'regex'
  | 'punct';

interface TsToken {
  type: TsTokenType;
  value: string;
  start: number;
  end: number;
  hasNewlineBefore: boolean;
}

interface TextEdit {
  start: number;
  end: number;
  text: string;
}

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'default',
  'delete',
  'void',
  'typeof',
  'in',
  'instanceof',
  'new',
  'await',
  'yield',
  'else',
  'do',
  'of',
  'as',
  'satisfies',
]);

const REGEX_PRECEDING_PUNCT = new Set([
  '(',
  '[',
  '{',
  ',',
  ';',
  ':',
  '?',
  '=',
  '!',
  '&',
  '|',
  '^',
  '~',
  '+',
  '-',
  '*',
  '/',
  '%',
  '<',
  '>',
  '=>',
  '&&',
  '||',
  '??',
  '!=',
  '!==',
  '==',
  '===',
  '<=',
  '>=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '<<',
  '>>',
  '>>>',
  '<<=',
  '>>=',
  '>>>=',
  '**',
  '**=',
  '&&=',
  '||=',
  '??=',
  '...',
]);

const THREE_CHAR_PUNCT = new Set(['!==', '===', '>>>', '<<=', '>>=', '&&=', '||=', '??=', '**=', '...']);
const FOUR_CHAR_PUNCT = new Set(['>>>=']);
const TWO_CHAR_PUNCT = new Set([
  '!=',
  '==',
  '<=',
  '>=',
  '=>',
  '++',
  '--',
  '&&',
  '||',
  '??',
  '?.',
  '**',
  '<<',
  '>>',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
]);

function isIdentStart(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 ||
    code === 36
  ) {
    return true;
  }
  return code > 127 && /[\p{L}\p{Nl}]/u.test(ch);
}

function isIdentPart(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95 ||
    code === 36
  ) {
    return true;
  }
  return code > 127 && /[\p{L}\p{Nl}\p{Nd}\p{Mn}\p{Mc}\p{Pc}]/u.test(ch);
}

function tokenizeTS(code: string): TsToken[] {
  const tokens: TsToken[] = [];
  const len = code.length;
  let i = 0;
  let sawNewline = false;
  const templateBraceStack: number[] = [];
  const parenKindStack: Array<'ctrl' | 'expr'> = [];

  const prevToken = (): TsToken | null => (tokens.length > 0 ? tokens[tokens.length - 1] : null);

  const canStartRegex = (closedCtrlParen: boolean): boolean => {
    if (closedCtrlParen) return true;
    const prev = prevToken();
    if (!prev) return true;
    if (prev.type === 'punct') {
      return REGEX_PRECEDING_PUNCT.has(prev.value);
    }
    if (prev.type === 'ident') {
      return REGEX_PRECEDING_KEYWORDS.has(prev.value);
    }
    return prev.type === 'template_head' || prev.type === 'template_middle';
  };

  let justClosedCtrlParen = false;

  const scanTemplateChunk = (startOffset: number, isHead: boolean): void => {
    let j = startOffset;
    while (j < len) {
      const ch = code[j];
      if (ch === '\\') {
        j += 2;
        continue;
      }
      if (ch === '`') {
        tokens.push({
          type: isHead ? 'template_full' : 'template_tail',
          value: code.slice(startOffset - (isHead ? 1 : 1), j + 1),
          start: startOffset - 1,
          end: j + 1,
          hasNewlineBefore: isHead ? sawNewline : false,
        });
        if (isHead) sawNewline = false;
        i = j + 1;
        justClosedCtrlParen = false;
        return;
      }
      if (ch === '$' && j + 1 < len && code[j + 1] === '{') {
        tokens.push({
          type: isHead ? 'template_head' : 'template_middle',
          value: code.slice(startOffset - 1, j + 2),
          start: startOffset - 1,
          end: j + 2,
          hasNewlineBefore: isHead ? sawNewline : false,
        });
        if (isHead) sawNewline = false;
        templateBraceStack.push(0);
        i = j + 2;
        justClosedCtrlParen = false;
        return;
      }
      j++;
    }
    // Unterminated template literal
    tokens.push({
      type: isHead ? 'template_full' : 'template_tail',
      value: code.slice(startOffset - 1),
      start: startOffset - 1,
      end: len,
      hasNewlineBefore: isHead ? sawNewline : false,
    });
    if (isHead) sawNewline = false;
    i = len;
  };

  while (i < len) {
    const ch = code[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\v' || ch === '\f' || ch === '\r' || ch === '\n') {
      if (ch === '\n' || ch === '\r') {
        sawNewline = true;
      }
      i++;
      continue;
    }

    // Comments
    if (ch === '/' && i + 1 < len) {
      const next = code[i + 1];
      if (next === '/') {
        i += 2;
        while (i < len && code[i] !== '\n' && code[i] !== '\r') {
          i++;
        }
        continue;
      }
      if (next === '*') {
        i += 2;
        while (i < len) {
          if (code[i] === '\n' || code[i] === '\r') {
            sawNewline = true;
          }
          if (code[i] === '*' && i + 1 < len && code[i + 1] === '/') {
            i += 2;
            break;
          }
          i++;
        }
        continue;
      }
    }

    // Template literal start
    if (ch === '`') {
      scanTemplateChunk(i + 1, true);
      continue;
    }

    // Template interpolation closing brace
    if (ch === '}' && templateBraceStack.length > 0) {
      const topDepth = templateBraceStack[templateBraceStack.length - 1];
      if (topDepth === 0) {
        templateBraceStack.pop();
        scanTemplateChunk(i + 1, false);
        continue;
      }
      templateBraceStack[templateBraceStack.length - 1] = topDepth - 1;
    } else if (ch === '{' && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1]++;
    }

    // String literals
    if (ch === "'" || ch === '"') {
      const start = i;
      const quote = ch;
      i++;
      while (i < len) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i++;
          break;
        }
        if (code[i] === '\n' || code[i] === '\r') {
          break;
        }
        i++;
      }
      tokens.push({
        type: 'string',
        value: code.slice(start, i),
        start,
        end: i,
        hasNewlineBefore: sawNewline,
      });
      sawNewline = false;
      justClosedCtrlParen = false;
      continue;
    }

    // Regex literal vs division
    if (ch === '/' && canStartRegex(justClosedCtrlParen)) {
      const start = i;
      let j = i + 1;
      let inClass = false;
      let validRegex = false;
      while (j < len) {
        const rc = code[j];
        if (rc === '\\') {
          j += 2;
          continue;
        }
        if (rc === '\n' || rc === '\r') {
          break;
        }
        if (rc === '[') {
          inClass = true;
        } else if (rc === ']') {
          inClass = false;
        } else if (rc === '/' && !inClass) {
          j++;
          while (j < len && /[a-zA-Z]/.test(code[j])) {
            j++;
          }
          validRegex = true;
          break;
        }
        j++;
      }
      if (validRegex) {
        tokens.push({
          type: 'regex',
          value: code.slice(start, j),
          start,
          end: j,
          hasNewlineBefore: sawNewline,
        });
        i = j;
        sawNewline = false;
        justClosedCtrlParen = false;
        continue;
      }
    }

    // Numbers (including .5)
    if (
      (ch >= '0' && ch <= '9') ||
      (ch === '.' && i + 1 < len && code[i + 1] >= '0' && code[i + 1] <= '9')
    ) {
      const start = i;
      if (ch === '0' && i + 1 < len && (code[i + 1] === 'x' || code[i + 1] === 'X' || code[i + 1] === 'b' || code[i + 1] === 'B' || code[i + 1] === 'o' || code[i + 1] === 'O')) {
        i += 2;
        while (i < len && /[0-9a-fA-F_]/.test(code[i])) i++;
      } else {
        while (i < len && ((code[i] >= '0' && code[i] <= '9') || code[i] === '_')) i++;
        if (i < len && code[i] === '.' && !(i + 1 < len && code[i + 1] === '.')) {
          i++;
          while (i < len && ((code[i] >= '0' && code[i] <= '9') || code[i] === '_')) i++;
        }
        if (i < len && (code[i] === 'e' || code[i] === 'E')) {
          i++;
          if (i < len && (code[i] === '+' || code[i] === '-')) i++;
          while (i < len && ((code[i] >= '0' && code[i] <= '9') || code[i] === '_')) i++;
        }
      }
      if (i < len && code[i] === 'n') i++;
      tokens.push({
        type: 'number',
        value: code.slice(start, i),
        start,
        end: i,
        hasNewlineBefore: sawNewline,
      });
      sawNewline = false;
      justClosedCtrlParen = false;
      continue;
    }

    // Private identifiers (#foo)
    if (ch === '#' && i + 1 < len && isIdentStart(code[i + 1])) {
      const start = i;
      i += 2;
      while (i < len && isIdentPart(code[i])) i++;
      tokens.push({
        type: 'ident',
        value: code.slice(start, i),
        start,
        end: i,
        hasNewlineBefore: sawNewline,
      });
      sawNewline = false;
      justClosedCtrlParen = false;
      continue;
    }

    // Identifiers & keywords
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(code[i])) i++;
      tokens.push({
        type: 'ident',
        value: code.slice(start, i),
        start,
        end: i,
        hasNewlineBefore: sawNewline,
      });
      sawNewline = false;
      justClosedCtrlParen = false;
      continue;
    }

    // Punctuation
    const start = i;
    let punct = ch;
    if (i + 4 <= len && FOUR_CHAR_PUNCT.has(code.slice(i, i + 4))) {
      punct = code.slice(i, i + 4);
      i += 4;
    } else if (i + 3 <= len && THREE_CHAR_PUNCT.has(code.slice(i, i + 3))) {
      punct = code.slice(i, i + 3);
      i += 3;
    } else if (i + 2 <= len && TWO_CHAR_PUNCT.has(code.slice(i, i + 2))) {
      if (code.slice(i, i + 2) === '?.' && i + 2 < len && code[i + 2] >= '0' && code[i + 2] <= '9') {
        punct = '?';
        i += 1;
      } else {
        punct = code.slice(i, i + 2);
        i += 2;
      }
    } else {
      i += 1;
    }

    if (punct === '(') {
      const prev = prevToken();
      const isCtrl =
        prev !== null &&
        prev.type === 'ident' &&
        (prev.value === 'if' || prev.value === 'while' || prev.value === 'for' || prev.value === 'with');
      parenKindStack.push(isCtrl ? 'ctrl' : 'expr');
      justClosedCtrlParen = false;
    } else if (punct === ')') {
      const kind = parenKindStack.pop();
      justClosedCtrlParen = kind === 'ctrl';
    } else {
      justClosedCtrlParen = false;
    }

    tokens.push({
      type: 'punct',
      value: punct,
      start,
      end: i,
      hasNewlineBefore: sawNewline,
    });
    sawNewline = false;
  }

  return tokens;
}

const TS_PARAM_MODIFIERS = new Set(['public', 'private', 'protected', 'readonly', 'override']);
const TS_CLASS_MODIFIERS = new Set(['public', 'private', 'protected', 'readonly', 'override', 'abstract', 'declare']);
const TS_TYPE_UNARY_KEYWORDS = new Set(['keyof', 'typeof', 'readonly', 'unique', 'infer']);
const JS_KEYWORDS_NO_POSTFIX_BANG = new Set([
  'return',
  'throw',
  'typeof',
  'void',
  'delete',
  'await',
  'yield',
  'else',
  'case',
  'in',
  'instanceof',
  'new',
  'of',
  'if',
  'while',
  'for',
  'with',
  'switch',
  'try',
  'catch',
  'finally',
  'do',
]);

const GENERIC_INVALID_PUNCT = new Set([
  ';',
  '&&',
  '||',
  '??',
  '==',
  '===',
  '!=',
  '!==',
  '<=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '**=',
  '<<=',
  '>>=',
  '>>>=',
  '&&=',
  '||=',
  '??=',
  '++',
  '--',
  '+',
  '*',
  '/',
  '%',
  '^',
  '~',
  '!',
]);

const GENERIC_INVALID_WORDS = new Set([
  'return',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'break',
  'continue',
  'throw',
  'try',
  'catch',
  'finally',
  'var',
  'let',
  'function',
  'class',
  'await',
  'yield',
  'delete',
  'instanceof',
]);

/**
 * Strips TypeScript type annotations, interfaces, type aliases, ambient declarations,
 * generics, class modifiers, assertions, and compiles enums into frozen JS objects
 * while preserving strings, comments, template literals, and valid JS syntax.
 */
export function stripTypeScriptTypes(code: string): string {
  if (!code || typeof code !== 'string') {
    return code || '';
  }

  const tokens = tokenizeTS(code);
  const edits: TextEdit[] = [];

  const tokAt = (idx: number): TsToken | null => (idx >= 0 && idx < tokens.length ? tokens[idx] : null);

  const removeRange = (start: number, end: number): void => {
    if (start < end) {
      edits.push({ start, end, text: '' });
    }
  };

  const replaceRange = (start: number, end: number, text: string): void => {
    edits.push({ start, end, text });
  };

  // Split >>, >>>, >=, >>= inside angle-bracket type contexts so nested generics like
  // Array<Array<number>> or Array<number>=[] terminate cleanly at exact char offsets.
  const splitAngleTokenIfNeeded = (idx: number): void => {
    const t = tokens[idx];
    if (!t || t.type !== 'punct') return;
    if (t.value === '>>') {
      tokens.splice(
        idx,
        1,
        { type: 'punct', value: '>', start: t.start, end: t.start + 1, hasNewlineBefore: t.hasNewlineBefore },
        { type: 'punct', value: '>', start: t.start + 1, end: t.end, hasNewlineBefore: false }
      );
    } else if (t.value === '>>>') {
      tokens.splice(
        idx,
        1,
        { type: 'punct', value: '>', start: t.start, end: t.start + 1, hasNewlineBefore: t.hasNewlineBefore },
        { type: 'punct', value: '>', start: t.start + 1, end: t.start + 2, hasNewlineBefore: false },
        { type: 'punct', value: '>', start: t.start + 2, end: t.end, hasNewlineBefore: false }
      );
    } else if (t.value === '>=') {
      tokens.splice(
        idx,
        1,
        { type: 'punct', value: '>', start: t.start, end: t.start + 1, hasNewlineBefore: t.hasNewlineBefore },
        { type: 'punct', value: '=', start: t.start + 1, end: t.end, hasNewlineBefore: false }
      );
    } else if (t.value === '>>=') {
      tokens.splice(
        idx,
        1,
        { type: 'punct', value: '>', start: t.start, end: t.start + 1, hasNewlineBefore: t.hasNewlineBefore },
        { type: 'punct', value: '>', start: t.start + 1, end: t.start + 2, hasNewlineBefore: false },
        { type: 'punct', value: '=', start: t.start + 2, end: t.end, hasNewlineBefore: false }
      );
    }
  };

  const skipBalanced = (startIdx: number, openChar: string, closeChar: string): number => {
    let depth = 0;
    let i = startIdx;
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.type === 'punct') {
        if (t.value === openChar) depth++;
        else if (t.value === closeChar) {
          depth--;
          if (depth === 0) return i + 1;
        }
      }
      i++;
    }
    return tokens.length;
  };

  const skipAngleTypeArgs = (startIdx: number): number => {
    let depth = 0;
    let i = startIdx;
    while (i < tokens.length) {
      if (depth > 0) {
        splitAngleTokenIfNeeded(i);
      }
      const t = tokens[i];
      if (t.type === 'punct') {
        if (t.value === '<') {
          depth++;
        } else if (t.value === '>') {
          depth--;
          if (depth === 0) return i + 1;
        } else if (t.value === '(') {
          i = skipBalanced(i, '(', ')');
          continue;
        } else if (t.value === '{') {
          i = skipBalanced(i, '{', '}');
          continue;
        } else if (t.value === '[') {
          i = skipBalanced(i, '[', ']');
          continue;
        }
      }
      i++;
    }
    return tokens.length;
  };

  const tryParseGenericAngleList = (
    ltIdx: number,
    requireFollow?: 'call_or_template' | 'arrow_paren' | 'new_target'
  ): number | null => {
    const first = tokAt(ltIdx);
    if (!first || first.type !== 'punct' || first.value !== '<') return null;

    let depth = 0;
    let i = ltIdx;
    let parenDepth = 0;
    let braceDepth = 0;
    let bracketDepth = 0;
    const sawExtendsAtDepth: boolean[] = [];

    while (i < tokens.length) {
      if (depth > 0 && parenDepth === 0 && braceDepth === 0 && bracketDepth === 0) {
        splitAngleTokenIfNeeded(i);
      }
      const t = tokens[i];
      if (t.type === 'punct') {
        if (t.value === '(') parenDepth++;
        else if (t.value === ')') {
          if (parenDepth === 0) return null;
          parenDepth--;
        } else if (t.value === '{') braceDepth++;
        else if (t.value === '}') {
          if (braceDepth === 0) return null;
          braceDepth--;
        } else if (t.value === '[') bracketDepth++;
        else if (t.value === ']') {
          if (bracketDepth === 0) return null;
          bracketDepth--;
        } else if (parenDepth === 0 && braceDepth === 0 && bracketDepth === 0) {
          if (t.value === '<') {
            depth++;
            sawExtendsAtDepth.push(false);
          } else if (t.value === '>') {
            depth--;
            sawExtendsAtDepth.pop();
            if (depth === 0) {
              const afterIdx = i + 1;
              const next = tokAt(afterIdx);
              if (requireFollow === 'arrow_paren') {
                return next && next.type === 'punct' && next.value === '(' ? afterIdx : null;
              }
              if (requireFollow === 'call_or_template') {
                if (
                  next &&
                  ((next.type === 'punct' && next.value === '(') ||
                    next.type === 'template_full' ||
                    next.type === 'template_head')
                ) {
                  return afterIdx;
                }
                return null;
              }
              if (requireFollow === 'new_target') {
                if (
                  !next ||
                  next.hasNewlineBefore ||
                  (next.type === 'punct' &&
                    (next.value === '(' ||
                      next.value === ';' ||
                      next.value === ',' ||
                      next.value === ')' ||
                      next.value === ']' ||
                      next.value === '}' ||
                      next.value === '.' ||
                      next.value === '?.'))
                ) {
                  return afterIdx;
                }
                return null;
              }
              return afterIdx;
            }
          } else if (t.value === ',') {
            if (sawExtendsAtDepth.length > 0) {
              sawExtendsAtDepth[sawExtendsAtDepth.length - 1] = false;
            }
          } else if (t.value === '?' || t.value === ':') {
            if (sawExtendsAtDepth.length === 0 || !sawExtendsAtDepth[sawExtendsAtDepth.length - 1]) {
              return null;
            }
          } else if (GENERIC_INVALID_PUNCT.has(t.value)) {
            return null;
          }
        }
      } else if (
        parenDepth === 0 &&
        braceDepth === 0 &&
        bracketDepth === 0 &&
        t.type === 'ident'
      ) {
        if (t.value === 'extends') {
          if (sawExtendsAtDepth.length > 0) {
            sawExtendsAtDepth[sawExtendsAtDepth.length - 1] = true;
          }
        } else if (GENERIC_INVALID_WORDS.has(t.value)) {
          return null;
        }
      }
      i++;
    }
    return null;
  };

  // Parse a TypeScript type expression starting at idx, returning the index right after the type.
  const parseTypeExpr = (idx: number): number => {
    let i = idx;
    const t0 = tokAt(i);
    if (t0 && t0.type === 'punct' && (t0.value === '|' || t0.value === '&')) {
      i++;
    }
    i = parseTypeTerm(i);
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.type === 'punct' && (t.value === '|' || t.value === '&')) {
        i = parseTypeTerm(i + 1);
        continue;
      }
      if (t.type === 'ident' && t.value === 'extends') {
        i = parseTypeExpr(i + 1);
        const q = tokAt(i);
        if (q && q.type === 'punct' && q.value === '?') {
          i = parseTypeExpr(i + 1);
          const col = tokAt(i);
          if (col && col.type === 'punct' && col.value === ':') {
            i = parseTypeExpr(i + 1);
          }
        }
        continue;
      }
      if (t.type === 'ident' && t.value === 'is') {
        i = parseTypeExpr(i + 1);
        continue;
      }
      break;
    }
    return i;
  };

  const parseTypeTerm = (idx: number): number => {
    let i = idx;
    const t = tokAt(i);
    if (!t) return i;

    // `asserts x is Foo` or `asserts this is Foo`
    if (t.type === 'ident' && t.value === 'asserts') {
      const next = tokAt(i + 1);
      if (next && next.type === 'ident') {
        i += 2;
        const maybeIs = tokAt(i);
        if (maybeIs && maybeIs.type === 'ident' && maybeIs.value === 'is') {
          return parseTypeExpr(i + 1);
        }
        return i;
      }
    }

    // Prefix unary type operators (`keyof`, `typeof`, `readonly`, `unique`, `infer`)
    if (t.type === 'ident' && TS_TYPE_UNARY_KEYWORDS.has(t.value)) {
      if (t.value === 'typeof') {
        const next = tokAt(i + 1);
        if (next && next.type === 'ident' && next.value === 'import') {
          i += 2;
          if (tokAt(i)?.value === '(') {
            i = skipBalanced(i, '(', ')');
          }
          while (tokAt(i)?.value === '.' && tokAt(i + 1)?.type === 'ident') {
            i += 2;
          }
          if (tokAt(i)?.value === '<') {
            i = skipAngleTypeArgs(i);
          }
        } else {
          i = parseTypeTerm(i + 1);
        }
      } else {
        i = parseTypeTerm(i + 1);
      }
      while (tokAt(i)?.value === '[') {
        i = skipBalanced(i, '[', ']');
      }
      return i;
    }

    // Constructor function type: `abstract new <T>(...) => R` or `new <T>(...) => R`
    if (
      t.type === 'ident' &&
      ((t.value === 'abstract' && tokAt(i + 1)?.value === 'new') || t.value === 'new')
    ) {
      let j = t.value === 'abstract' ? i + 2 : i + 1;
      if (tokAt(j)?.value === '<') {
        j = skipAngleTypeArgs(j);
      }
      if (tokAt(j)?.value === '(') {
        j = skipBalanced(j, '(', ')');
        if (tokAt(j)?.value === '=>') {
          return parseTypeExpr(j + 1);
        }
      }
    }

    // Generic function type: `<T>(...) => R`
    if (t.type === 'punct' && t.value === '<') {
      let j = skipAngleTypeArgs(i);
      if (tokAt(j)?.value === '(') {
        j = skipBalanced(j, '(', ')');
        if (tokAt(j)?.value === '=>') {
          return parseTypeExpr(j + 1);
        }
      }
      return j;
    }

    // Parenthesized type or function type `(...) => R`
    if (t.type === 'punct' && t.value === '(') {
      const openIdx = i;
      i = skipBalanced(i, '(', ')');
      if (tokAt(i)?.value === '=>' && isValidParamList(openIdx, i - 1)) {
        return parseTypeExpr(i + 1);
      }
      while (tokAt(i)?.value === '[') {
        i = skipBalanced(i, '[', ']');
      }
      return i;
    }

    // Object type `{ ... }` or tuple `[ ... ]`
    if (t.type === 'punct' && t.value === '{') {
      i = skipBalanced(i, '{', '}');
      while (tokAt(i)?.value === '[') {
        i = skipBalanced(i, '[', ']');
      }
      return i;
    }
    if (t.type === 'punct' && t.value === '[') {
      i = skipBalanced(i, '[', ']');
      while (tokAt(i)?.value === '[') {
        i = skipBalanced(i, '[', ']');
      }
      return i;
    }

    // Negative numeric literal type `-1`
    if (t.type === 'punct' && t.value === '-' && tokAt(i + 1)?.type === 'number') {
      return i + 2;
    }

    // Literal / identifier type
    if (
      t.type === 'ident' ||
      t.type === 'string' ||
      t.type === 'number' ||
      t.type === 'template_full'
    ) {
      i++;
      if (t.type === 'ident') {
        // `import('pkg').Foo<T>`
        if (t.value === 'import' && tokAt(i)?.value === '(') {
          i = skipBalanced(i, '(', ')');
        }
        while (tokAt(i)?.value === '.' && tokAt(i + 1)?.type === 'ident') {
          i += 2;
        }
        if (tokAt(i)?.value === '<') {
          i = skipAngleTypeArgs(i);
        }
      }
      while (tokAt(i)?.value === '[') {
        i = skipBalanced(i, '[', ']');
      }
      return i;
    }

    return i + 1;
  };

  // Validate whether `tokens[openIdx .. closeIdx]` looks like a parameter list
  const isValidParamList = (openIdx: number, closeIdx: number): boolean => {
    if (openIdx + 1 === closeIdx) return true; // ()
    let i = openIdx + 1;
    while (i < closeIdx) {
      // Optional TS param modifiers
      while (
        i < closeIdx &&
        tokens[i].type === 'ident' &&
        TS_PARAM_MODIFIERS.has(tokens[i].value) &&
        i + 1 < closeIdx &&
        (tokens[i + 1].type === 'ident' || tokens[i + 1].value === '{' || tokens[i + 1].value === '[' || tokens[i + 1].value === '...')
      ) {
        i++;
      }
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '...') {
        i++;
      }
      if (i >= closeIdx) return false;
      const pat = tokens[i];
      if (pat.type === 'ident') {
        i++;
      } else if (pat.type === 'punct' && pat.value === '{') {
        i = skipBalanced(i, '{', '}');
      } else if (pat.type === 'punct' && pat.value === '[') {
        i = skipBalanced(i, '[', ']');
      } else {
        return false;
      }
      if (i > closeIdx) return false;
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '?') {
        i++;
      }
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === ':') {
        i = parseTypeExpr(i + 1);
      }
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '=') {
        i++;
        let pDepth = 0;
        let bDepth = 0;
        let kDepth = 0;
        while (i < closeIdx) {
          const tk = tokens[i];
          if (tk.type === 'punct') {
            if (tk.value === '(') pDepth++;
            else if (tk.value === ')') pDepth--;
            else if (tk.value === '{') bDepth++;
            else if (tk.value === '}') bDepth--;
            else if (tk.value === '[') kDepth++;
            else if (tk.value === ']') kDepth--;
            else if (tk.value === ',' && pDepth === 0 && bDepth === 0 && kDepth === 0) break;
          }
          i++;
        }
      }
      if (i < closeIdx) {
        if (tokens[i].type === 'punct' && tokens[i].value === ',') {
          i++;
        } else {
          return false;
        }
      }
    }
    return true;
  };

  // Parse a parameter list starting at `(`, returning index after `)`.
  // Also returns names of constructor parameter properties (if any).
  const parseParamList = (
    openIdx: number,
    collectParamProps: boolean = false
  ): { nextIdx: number; paramProps: string[] } => {
    const closeIdx = skipBalanced(openIdx, '(', ')') - 1;
    const paramProps: string[] = [];
    let i = openIdx + 1;
    let isFirst = true;

    while (i < closeIdx) {
      // Optional TS param modifiers (public, private, protected, readonly, override)
      const modStartIdx = i;
      let hasAccessOrReadonlyMod = false;
      while (
        i < closeIdx &&
        tokens[i].type === 'ident' &&
        TS_PARAM_MODIFIERS.has(tokens[i].value) &&
        i + 1 < closeIdx &&
        (tokens[i + 1].type === 'ident' ||
          tokens[i + 1].value === '{' ||
          tokens[i + 1].value === '[' ||
          tokens[i + 1].value === '...')
      ) {
        if (tokens[i].value !== 'override') {
          hasAccessOrReadonlyMod = true;
        }
        i++;
      }
      if (i > modStartIdx) {
        removeRange(tokens[modStartIdx].start, tokens[i].start);
      }

      // `this: SomeType` virtual first parameter
      if (isFirst && i < closeIdx && tokens[i].type === 'ident' && tokens[i].value === 'this') {
        const afterThis = tokAt(i + 1);
        if (afterThis && afterThis.type === 'punct' && afterThis.value === ':') {
          const endType = parseTypeExpr(i + 2);
          let removeEndIdx = endType;
          if (removeEndIdx < closeIdx && tokens[removeEndIdx].type === 'punct' && tokens[removeEndIdx].value === ',') {
            removeEndIdx++;
          }
          const endOffset = removeEndIdx < closeIdx ? tokens[removeEndIdx].start : tokens[closeIdx].start;
          removeRange(tokens[i].start, endOffset);
          i = removeEndIdx;
          isFirst = false;
          continue;
        }
      }
      isFirst = false;

      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '...') {
        i++;
      }
      if (i >= closeIdx) break;

      const pat = tokens[i];
      if (pat.type === 'ident') {
        if (collectParamProps && hasAccessOrReadonlyMod) {
          paramProps.push(pat.value);
        }
        i++;
      } else if (pat.type === 'punct' && pat.value === '{') {
        i = parseDestructuringPattern(i);
      } else if (pat.type === 'punct' && pat.value === '[') {
        i = parseDestructuringPattern(i);
      } else {
        i++;
        continue;
      }

      // Optional `?`
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '?') {
        removeRange(tokens[i].start, tokens[i].end);
        i++;
      }

      // Optional `: Type`
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === ':') {
        const colonTok = tokens[i];
        const afterType = parseTypeExpr(i + 1);
        const endOffset = tokens[afterType - 1].end;
        removeRange(colonTok.start, endOffset);
        i = afterType;
      }

      // Optional `= DefaultExpr`
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '=') {
        i = parseExpression(i + 1, 0, true);
      }

      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === ',') {
        i++;
      } else {
        break;
      }
    }

    return { nextIdx: closeIdx + 1, paramProps };
  };

  const parseDestructuringPattern = (startIdx: number): number => {
    const open = tokens[startIdx].value;
    const close = open === '{' ? '}' : ']';
    const endIdx = skipBalanced(startIdx, open, close);
    let i = startIdx + 1;
    while (i < endIdx - 1) {
      const t = tokens[i];
      if (t.type === 'punct' && t.value === '=') {
        i = parseExpression(i + 1, 0, true);
        continue;
      }
      if (t.type === 'punct' && t.value === '[') {
        // Computed property `[expr]` or nested array pattern
        const before = tokAt(i - 1);
        if (before && (before.value === '{' || before.value === ',' || before.value === ':')) {
          if (open === '{') {
            i = parseExpression(i + 1, 0, true);
            if (tokAt(i)?.value === ']') i++;
            continue;
          }
        }
        i = parseDestructuringPattern(i);
        continue;
      }
      if (t.type === 'punct' && t.value === '{') {
        i = parseDestructuringPattern(i);
        continue;
      }
      i++;
    }
    return endIdx;
  };

  // Strip optional `: ReturnType` after `)` when followed by `{`, `=>`, or `;`
  const maybeStripReturnType = (afterParenIdx: number, allowSemicolon: boolean): number => {
    const col = tokAt(afterParenIdx);
    if (!col || col.type !== 'punct' || col.value !== ':') return afterParenIdx;
    const afterType = parseTypeExpr(afterParenIdx + 1);
    const next = tokAt(afterType);
    if (
      !next ||
      next.hasNewlineBefore ||
      (next.type === 'punct' &&
        (next.value === '{' || next.value === '=>' || (allowSemicolon && next.value === ';')))
    ) {
      removeRange(col.start, tokens[afterType - 1].end);
      return afterType;
    }
    return afterParenIdx;
  };

  // Lookahead from `(` at `openIdx` to determine if it starts an arrow function
  const isArrowFunctionFromParen = (openIdx: number, inTernaryConsequent: boolean): boolean => {
    const afterParenIdx = skipBalanced(openIdx, '(', ')');
    const closeIdx = afterParenIdx - 1;
    if (closeIdx <= openIdx) return false;
    const next = tokAt(afterParenIdx);
    if (!next) return false;
    if (next.type === 'punct' && next.value === '=>') {
      return true;
    }
    if (next.type === 'punct' && next.value === ':') {
      if (!isValidParamList(openIdx, closeIdx)) {
        return false;
      }
      const afterType = parseTypeExpr(afterParenIdx + 1);
      const afterTypeTok = tokAt(afterType);
      if (afterTypeTok && afterTypeTok.type === 'punct' && afterTypeTok.value === '=>') {
        if (inTernaryConsequent) {
          // Only treat as arrow if the parens actually look like params or empty `()`
          return openIdx + 1 === closeIdx || hasTsParamMarkers(openIdx, closeIdx);
        }
        return true;
      }
    }
    return false;
  };

  const hasTsParamMarkers = (openIdx: number, closeIdx: number): boolean => {
    let depth = 0;
    for (let k = openIdx + 1; k < closeIdx; k++) {
      const tk = tokens[k];
      if (tk.type === 'punct') {
        if (tk.value === '(' || tk.value === '{' || tk.value === '[') depth++;
        else if (tk.value === ')' || tk.value === '}' || tk.value === ']') depth--;
        else if (depth === 0 && (tk.value === ':' || tk.value === '?' || tk.value === '...')) {
          return true;
        }
      }
    }
    return false;
  };

  const parseArrowBody = (arrowIdx: number): number => {
    const next = tokAt(arrowIdx + 1);
    if (next && next.type === 'punct' && next.value === '{') {
      return parseBlock(arrowIdx + 1);
    }
    return parseExpression(arrowIdx + 1, 0, false);
  };

  const parseObjectLiteral = (openIdx: number): number => {
    const closeIdx = skipBalanced(openIdx, '{', '}') - 1;
    let i = openIdx + 1;
    while (i < closeIdx) {
      const t = tokens[i];
      if (t.type === 'punct' && t.value === '...') {
        i = parseExpression(i + 1, 0, true);
        if (i < closeIdx && tokens[i].value === ',') i++;
        continue;
      }

      // Optional `async`, `get`, `set`, `*`
      let m = i;
      if (
        tokens[m].type === 'ident' &&
        (tokens[m].value === 'async' || tokens[m].value === 'get' || tokens[m].value === 'set') &&
        m + 1 < closeIdx &&
        tokens[m + 1].value !== ':' &&
        tokens[m + 1].value !== ',' &&
        tokens[m + 1].value !== '(' &&
        tokens[m + 1].value !== '<' &&
        tokens[m + 1].value !== '}'
      ) {
        m++;
      }
      if (m < closeIdx && tokens[m].type === 'punct' && tokens[m].value === '*') {
        m++;
      }

      // Property key
      if (m < closeIdx && tokens[m].type === 'punct' && tokens[m].value === '[') {
        m = parseExpression(m + 1, 0, true);
        if (m < closeIdx && tokens[m].value === ']') m++;
      } else if (
        m < closeIdx &&
        (tokens[m].type === 'ident' || tokens[m].type === 'string' || tokens[m].type === 'number')
      ) {
        m++;
      } else {
        i++;
        continue;
      }

      // Check method: `<T>(...)` or `(...)`
      if (m < closeIdx && tokens[m].type === 'punct' && tokens[m].value === '<') {
        const afterGen = tryParseGenericAngleList(m, 'arrow_paren');
        if (afterGen !== null) {
          removeRange(tokens[m].start, tokens[afterGen - 1].end);
          m = afterGen;
        }
      }
      if (m < closeIdx && tokens[m].type === 'punct' && tokens[m].value === '(') {
        const { nextIdx } = parseParamList(m, false);
        m = maybeStripReturnType(nextIdx, false);
        if (m < closeIdx && tokens[m].type === 'punct' && tokens[m].value === '{') {
          i = parseBlock(m);
        } else {
          i = m;
        }
      } else if (m < closeIdx && tokens[m].type === 'punct' && tokens[m].value === ':') {
        i = parseExpression(m + 1, 0, true);
      } else {
        i = m;
      }

      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === ',') {
        i++;
      }
    }
    return closeIdx + 1;
  };

  const parseArrayLiteral = (openIdx: number): number => {
    const closeIdx = skipBalanced(openIdx, '[', ']') - 1;
    let i = openIdx + 1;
    while (i < closeIdx) {
      if (tokens[i].type === 'punct' && tokens[i].value === ',') {
        i++;
        continue;
      }
      if (tokens[i].type === 'punct' && tokens[i].value === '...') {
        i++;
      }
      const next = parseExpression(i, 0, true);
      i = next > i ? next : i + 1;
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === ',') {
        i++;
      }
    }
    return closeIdx + 1;
  };

  const parseTemplateParts = (headIdx: number): number => {
    let i = headIdx + 1;
    while (i < tokens.length) {
      i = parseExpression(i, 0, false);
      const t = tokAt(i);
      if (!t) return tokens.length;
      if (t.type === 'template_middle') {
        i++;
        continue;
      }
      if (t.type === 'template_tail') {
        return i + 1;
      }
      i++;
    }
    return tokens.length;
  };

  const getPrecedence = (tok: TsToken): number => {
    if (tok.type === 'ident') {
      if (tok.value === 'in' || tok.value === 'instanceof') return 10;
      if (tok.value === 'as' || tok.value === 'satisfies') return 10;
      return 0;
    }
    if (tok.type !== 'punct') return 0;
    switch (tok.value) {
      case '=':
      case '+=':
      case '-=':
      case '*=':
      case '/=':
      case '%=':
      case '**=':
      case '<<=':
      case '>>=':
      case '>>>=':
      case '&=':
      case '|=':
      case '^=':
      case '&&=':
      case '||=':
      case '??=':
        return 2;
      case '?':
        return 3;
      case '??':
        return 4;
      case '||':
        return 5;
      case '&&':
        return 6;
      case '|':
        return 7;
      case '^':
        return 8;
      case '&':
        return 9;
      case '==':
      case '!=':
      case '===':
      case '!==':
        return 10;
      case '<':
      case '>':
      case '<=':
      case '>=':
        return 11;
      case '<<':
      case '>>':
      case '>>>':
        return 12;
      case '+':
      case '-':
        return 13;
      case '*':
      case '/':
      case '%':
        return 14;
      case '**':
        return 15;
      default:
        return 0;
    }
  };

  const isRightAssociative = (val: string): boolean =>
    val === '**' ||
    val === '=' ||
    val.endsWith('=') && val !== '==' && val !== '===' && val !== '!=' && val !== '!==' && val !== '<=' && val !== '>=';

  const isAsOrSatisfiesAtExpr = (idx: number): boolean => {
    const t = tokAt(idx);
    if (!t || t.type !== 'ident' || (t.value !== 'as' && t.value !== 'satisfies')) return false;
    const next = tokAt(idx + 1);
    if (!next) return false;
    if (
      next.type === 'ident' ||
      next.type === 'string' ||
      next.type === 'number' ||
      next.type === 'template_full' ||
      (next.type === 'punct' && (next.value === '{' || next.value === '['))
    ) {
      if (t.hasNewlineBefore && next.type === 'ident' && next.value === 'as') return false;
      return true;
    }
    if (next.type === 'punct' && next.value === '(') {
      return !t.hasNewlineBefore;
    }
    return false;
  };

  const parsePrimary = (idx: number, inTernaryConsequent: boolean): number => {
    const t = tokAt(idx);
    if (!t) return idx;

    // `async` arrow or function expression
    if (t.type === 'ident' && t.value === 'async') {
      const next = tokAt(idx + 1);
      if (next && !next.hasNewlineBefore) {
        if (next.type === 'ident' && next.value === 'function') {
          return parseFunctionDeclOrExpr(idx + 1, true);
        }
        if (next.type === 'punct' && next.value === '<') {
          const afterGen = tryParseGenericAngleList(idx + 1, 'arrow_paren');
          if (afterGen !== null) {
            removeRange(next.start, tokens[afterGen - 1].end);
            const { nextIdx } = parseParamList(afterGen, false);
            const afterRet = maybeStripReturnType(nextIdx, false);
            if (tokAt(afterRet)?.value === '=>') {
              return parseArrowBody(afterRet);
            }
            return afterRet;
          }
        }
        if (next.type === 'punct' && next.value === '(' && isArrowFunctionFromParen(idx + 1, inTernaryConsequent)) {
          const { nextIdx } = parseParamList(idx + 1, false);
          const afterRet = maybeStripReturnType(nextIdx, false);
          if (tokAt(afterRet)?.value === '=>') {
            return parseArrowBody(afterRet);
          }
          return afterRet;
        }
        if (next.type === 'ident' && tokAt(idx + 2)?.value === '=>') {
          return parseArrowBody(idx + 2);
        }
      }
    }

    // `function` expression
    if (t.type === 'ident' && t.value === 'function') {
      return parseFunctionDeclOrExpr(idx, true);
    }

    // `class` expression
    if (t.type === 'ident' && t.value === 'class') {
      return parseClass(idx);
    }

    // `new` expression
    if (t.type === 'ident' && t.value === 'new') {
      if (tokAt(idx + 1)?.value === '.' && tokAt(idx + 2)?.value === 'target') {
        return idx + 3;
      }
      let i = parsePrimary(idx + 1, false);
      while (i < tokens.length) {
        const tk = tokens[i];
        if (tk.type === 'punct' && (tk.value === '.' || tk.value === '?.')) {
          i += 2;
          continue;
        }
        if (tk.type === 'punct' && tk.value === '[') {
          i = parseExpression(i + 1, 0, false);
          if (tokAt(i)?.value === ']') i++;
          continue;
        }
        if (tk.type === 'punct' && tk.value === '<') {
          const afterGen = tryParseGenericAngleList(i, 'new_target');
          if (afterGen !== null) {
            removeRange(tk.start, tokens[afterGen - 1].end);
            i = afterGen;
            continue;
          }
        }
        break;
      }
      if (tokAt(i)?.value === '(') {
        i = parseArgList(i);
      }
      return i;
    }

    // Generic arrow `<T>(...) => ...` or legacy `<Type>expr`
    if (t.type === 'punct' && t.value === '<') {
      const afterArrowGen = tryParseGenericAngleList(idx, 'arrow_paren');
      if (afterArrowGen !== null && isArrowFunctionFromParen(afterArrowGen, inTernaryConsequent)) {
        removeRange(t.start, tokens[afterArrowGen - 1].end);
        const { nextIdx } = parseParamList(afterArrowGen, false);
        const afterRet = maybeStripReturnType(nextIdx, false);
        if (tokAt(afterRet)?.value === '=>') {
          return parseArrowBody(afterRet);
        }
        return afterRet;
      }
      // Legacy angle-bracket type assertion `<Type>expr`
      const afterAngle = tryParseGenericAngleList(idx);
      if (afterAngle !== null) {
        removeRange(t.start, tokens[afterAngle - 1].end);
        return parseUnary(afterAngle, inTernaryConsequent);
      }
    }

    // Parenthesized expr or arrow `( ... )`
    if (t.type === 'punct' && t.value === '(') {
      if (isArrowFunctionFromParen(idx, inTernaryConsequent)) {
        const { nextIdx } = parseParamList(idx, false);
        const afterRet = maybeStripReturnType(nextIdx, false);
        if (tokAt(afterRet)?.value === '=>') {
          return parseArrowBody(afterRet);
        }
        return afterRet;
      }
      const closeIdx = skipBalanced(idx, '(', ')') - 1;
      let i = idx + 1;
      while (i < closeIdx) {
        const next = parseExpression(i, 0, true);
        i = next > i ? next : i + 1;
        if (i < closeIdx && tokens[i].value === ',') i++;
      }
      return closeIdx + 1;
    }

    // Object literal
    if (t.type === 'punct' && t.value === '{') {
      return parseObjectLiteral(idx);
    }

    // Array literal
    if (t.type === 'punct' && t.value === '[') {
      return parseArrayLiteral(idx);
    }

    // Template literal with `${...}`
    if (t.type === 'template_head') {
      return parseTemplateParts(idx);
    }

    // Single-param arrow `x => ...`
    if (t.type === 'ident' && tokAt(idx + 1)?.value === '=>' && !tokAt(idx + 1)?.hasNewlineBefore) {
      return parseArrowBody(idx + 1);
    }

    // Simple literal / identifier / regex
    return idx + 1;
  };

  const parseArgList = (openIdx: number): number => {
    const closeIdx = skipBalanced(openIdx, '(', ')') - 1;
    let i = openIdx + 1;
    while (i < closeIdx) {
      if (tokens[i].type === 'punct' && tokens[i].value === '...') {
        i++;
      }
      const next = parseExpression(i, 0, true);
      i = next > i ? next : i + 1;
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === ',') {
        i++;
      }
    }
    return closeIdx + 1;
  };

  const parsePostfix = (idx: number, inTernaryConsequent: boolean): number => {
    let i = parsePrimary(idx, inTernaryConsequent);
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.type === 'punct') {
        if (t.value === '.' || t.value === '?.') {
          if (tokAt(i + 1)?.type === 'ident') {
            i += 2;
            continue;
          }
          if (t.value === '?.' && (tokAt(i + 1)?.value === '(' || tokAt(i + 1)?.value === '[' || tokAt(i + 1)?.value === '<')) {
            i++;
            continue;
          }
          break;
        }
        if (t.value === '[') {
          if (t.hasNewlineBefore) break;
          i = parseExpression(i + 1, 0, false);
          if (tokAt(i)?.value === ']') i++;
          continue;
        }
        if (t.value === '(') {
          if (t.hasNewlineBefore) break;
          i = parseArgList(i);
          continue;
        }
        if (t.value === '<' && !t.hasNewlineBefore) {
          const afterGen = tryParseGenericAngleList(i, 'call_or_template');
          if (afterGen !== null) {
            removeRange(t.start, tokens[afterGen - 1].end);
            i = afterGen;
            continue;
          }
          break;
        }
        if (t.value === '!' && !t.hasNewlineBefore) {
          const prev = tokAt(i - 1);
          const isKeywordPrev = prev !== null && prev.type === 'ident' && JS_KEYWORDS_NO_POSTFIX_BANG.has(prev.value);
          if (!isKeywordPrev) {
            removeRange(t.start, t.end);
            i++;
            continue;
          }
          break;
        }
        if ((t.value === '++' || t.value === '--') && !t.hasNewlineBefore) {
          i++;
          continue;
        }
      }
      if ((t.type === 'template_full' || t.type === 'template_head') && !t.hasNewlineBefore) {
        i = t.type === 'template_head' ? parseTemplateParts(i) : i + 1;
        continue;
      }
      break;
    }
    return i;
  };

  const parseUnary = (idx: number, inTernaryConsequent: boolean): number => {
    const t = tokAt(idx);
    if (!t) return idx;
    if (
      (t.type === 'punct' && (t.value === '!' || t.value === '~' || t.value === '+' || t.value === '-' || t.value === '++' || t.value === '--')) ||
      (t.type === 'ident' && (t.value === 'typeof' || t.value === 'void' || t.value === 'delete' || t.value === 'await'))
    ) {
      return parseUnary(idx + 1, inTernaryConsequent);
    }
    return parsePostfix(idx, inTernaryConsequent);
  };

  const parseExpression = (idx: number, minPrec: number, inTernaryConsequent: boolean): number => {
    let i = parseUnary(idx, inTernaryConsequent);
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.hasNewlineBefore) {
        // ASI check: only continue across newline if it's an infix operator (not ident like `as` unless safe, and not ++/--)
        if (t.type === 'punct' && (t.value === '(' || t.value === '[')) break;
        if (t.type === 'ident' && t.value !== 'in' && t.value !== 'instanceof') break;
      }

      if (t.type === 'ident' && (t.value === 'as' || t.value === 'satisfies')) {
        if (!isAsOrSatisfiesAtExpr(i)) break;
        const prec = 10;
        if (prec < minPrec) break;
        const afterType = parseTypeExpr(i + 1);
        const startRemove = i > 0 ? tokens[i - 1].end : t.start;
        removeRange(startRemove, tokens[afterType - 1].end);
        i = afterType;
        continue;
      }

      const prec = getPrecedence(t);
      if (prec === 0 || prec < minPrec) break;

      if (t.type === 'punct' && t.value === '?') {
        i = parseExpression(i + 1, 0, true);
        if (tokAt(i)?.value === ':') {
          i = parseExpression(i + 1, 3, inTernaryConsequent);
        }
        continue;
      }

      const nextMinPrec = isRightAssociative(t.value) ? prec : prec + 1;
      i = parseExpression(i + 1, nextMinPrec, inTernaryConsequent);
    }
    return i;
  };

  const skipStatementEnd = (idx: number): number => {
    if (tokAt(idx)?.value === ';') return idx + 1;
    return idx;
  };

  const parseBlock = (openIdx: number): number => {
    const closeIdx = skipBalanced(openIdx, '{', '}') - 1;
    let i = openIdx + 1;
    while (i < closeIdx) {
      const next = parseStatement(i, closeIdx);
      i = next > i ? next : i + 1;
    }
    return closeIdx + 1;
  };

  // Parse `function` declaration or expression; handles overloads (`;` instead of `{`)
  const parseFunctionDeclOrExpr = (fnIdx: number, isExpr: boolean): number => {
    let i = fnIdx + 1;
    if (tokAt(i)?.value === '*') i++;
    if (tokAt(i)?.type === 'ident') i++;
    if (tokAt(i)?.value === '<') {
      const afterGen = tryParseGenericAngleList(i, 'arrow_paren');
      if (afterGen !== null) {
        removeRange(tokens[i].start, tokens[afterGen - 1].end);
        i = afterGen;
      }
    }
    if (tokAt(i)?.value === '(') {
      const { nextIdx } = parseParamList(i, false);
      i = maybeStripReturnType(nextIdx, !isExpr);
    }
    if (tokAt(i)?.value === '{') {
      return parseBlock(i);
    }
    // Function overload signature without body (e.g. `function add(a: number, b: number): number;`)
    if (!isExpr) {
      const endIdx = skipStatementEnd(i);
      const startOff = tokAt(fnIdx - 1)?.value === 'async' ? tokens[fnIdx - 1].start : tokens[fnIdx].start;
      removeRange(startOff, tokens[endIdx - 1].end);
      return endIdx;
    }
    return i;
  };

  const parseClass = (classIdx: number): number => {
    let i = classIdx + 1;
    if (tokAt(i)?.type === 'ident') i++;
    // Generic params `<T>`
    if (tokAt(i)?.value === '<') {
      const afterGen = skipAngleTypeArgs(i);
      removeRange(tokens[i].start, tokens[afterGen - 1].end);
      i = afterGen;
    }
    // `extends Base<T>`
    if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'extends') {
      i++;
      while (i < tokens.length) {
        const tk = tokens[i];
        if (tk.type === 'punct' && tk.value === '{') break;
        if (tk.type === 'ident' && tk.value === 'implements') break;
        if (tk.type === 'punct' && tk.value === '<') {
          const afterGen = skipAngleTypeArgs(i);
          removeRange(tk.start, tokens[afterGen - 1].end);
          i = afterGen;
          continue;
        }
        if (tk.type === 'punct' && tk.value === '(') {
          i = parseArgList(i);
          continue;
        }
        i++;
      }
    }
    // `implements Foo, Bar<T>`
    if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'implements') {
      const implStart = tokens[i].start;
      i++;
      while (i < tokens.length && tokens[i].value !== '{') {
        i++;
      }
      if (i < tokens.length) {
        removeRange(implStart, tokens[i].start);
      }
    }

    if (tokAt(i)?.value !== '{') return i;
    const closeIdx = skipBalanced(i, '{', '}') - 1;
    i++;

    while (i < closeIdx) {
      if (tokens[i].value === ';') {
        i++;
        continue;
      }
      // Static initialization block `static { ... }`
      if (tokens[i].type === 'ident' && tokens[i].value === 'static' && tokAt(i + 1)?.value === '{') {
        i = parseBlock(i + 1);
        continue;
      }

      const memberStartIdx = i;
      let isAbstractMember = false;
      let isDeclareMember = false;
      const modifierRanges: Array<{ start: number; end: number }> = [];

      // Collect modifiers (`public`, `private`, `protected`, `readonly`, `override`, `abstract`, `declare`, `static`, `async`, `accessor`)
      while (i < closeIdx && tokens[i].type === 'ident') {
        const val = tokens[i].value;
        const next = tokAt(i + 1);
        const nextIsMemberContinuation =
          next !== null &&
          i + 1 < closeIdx &&
          (next.type === 'ident' ||
            next.type === 'string' ||
            next.type === 'number' ||
            (next.type === 'punct' && (next.value === '[' || next.value === '*')));

        if (!nextIsMemberContinuation) break;

        if (TS_CLASS_MODIFIERS.has(val)) {
          if (val === 'abstract') isAbstractMember = true;
          if (val === 'declare') isDeclareMember = true;
          modifierRanges.push({ start: tokens[i].start, end: tokens[i + 1].start });
          i++;
          continue;
        }
        if (val === 'static' || val === 'async' || val === 'accessor') {
          i++;
          continue;
        }
        break;
      }

      const flushModifierRemovals = () => {
        for (const r of modifierRanges) {
          removeRange(r.start, r.end);
        }
      };

      // Optional `get` / `set` / `*`
      if (
        i < closeIdx &&
        tokens[i].type === 'ident' &&
        (tokens[i].value === 'get' || tokens[i].value === 'set') &&
        i + 1 < closeIdx &&
        (tokens[i + 1].type === 'ident' ||
          tokens[i + 1].type === 'string' ||
          tokens[i + 1].type === 'number' ||
          tokens[i + 1].value === '[')
      ) {
        i++;
      }
      if (i < closeIdx && tokens[i].type === 'punct' && tokens[i].value === '*') {
        i++;
      }

      let isConstructor = false;
      if (i < closeIdx && tokens[i].value === '[') {
        // Detect TypeScript class index signature: `[key: string]: ValueType;`
        if (
          i + 2 < closeIdx &&
          tokens[i + 1].type === 'ident' &&
          tokens[i + 2].type === 'punct' &&
          tokens[i + 2].value === ':'
        ) {
          i = skipBalanced(i, '[', ']');
          if (i < closeIdx && tokens[i].value === ':') {
            i = parseTypeExpr(i + 1);
          }
          if (i < closeIdx && tokens[i].value === ';') {
            i++;
          }
          removeRange(tokens[memberStartIdx].start, tokens[i - 1].end);
          continue;
        }
        i = parseExpression(i + 1, 0, false);
        if (i < closeIdx && tokens[i].value === ']') i++;
      } else if (i < closeIdx && (tokens[i].type === 'ident' || tokens[i].type === 'string' || tokens[i].type === 'number')) {
        if (tokens[i].type === 'ident' && tokens[i].value === 'constructor') {
          isConstructor = true;
        }
        i++;
      } else {
        i++;
        continue;
      }

      // Method generic `<T>`
      if (i < closeIdx && tokens[i].value === '<') {
        const afterGen = tryParseGenericAngleList(i, 'arrow_paren');
        if (afterGen !== null) {
          removeRange(tokens[i].start, tokens[afterGen - 1].end);
          i = afterGen;
        }
      }

      // Method or constructor
      if (i < closeIdx && tokens[i].value === '(') {
        const { nextIdx, paramProps } = parseParamList(i, isConstructor);
        i = maybeStripReturnType(nextIdx, true);
        if (i < closeIdx && tokens[i].value === '{') {
          flushModifierRemovals();
          const bodyOpenIdx = i;
          const bodyEndIdx = parseBlock(bodyOpenIdx);
          if (isConstructor && paramProps.length > 0) {
            // Insert `this.x = x;` after `super(...);` if present, otherwise right after `{`
            let insertOffset = tokens[bodyOpenIdx].end;
            let needsLeadingSemi = false;
            let braceDepth = 0;
            for (let k = bodyOpenIdx + 1; k < bodyEndIdx - 1; k++) {
              const tk = tokens[k];
              if (tk.type === 'punct') {
                if (tk.value === '{') braceDepth++;
                else if (tk.value === '}') braceDepth--;
              }
              if (braceDepth === 0 && tk.type === 'ident' && tk.value === 'super' && tokAt(k + 1)?.value === '(') {
                const afterSuperArgs = skipBalanced(k + 1, '(', ')');
                if (tokAt(afterSuperArgs)?.value === ';') {
                  insertOffset = tokens[afterSuperArgs].end;
                } else {
                  insertOffset = tokens[afterSuperArgs - 1].end;
                  needsLeadingSemi = true;
                }
                break;
              }
            }
            const assignStmt =
              (needsLeadingSemi ? '; ' : ' ') + paramProps.map((p) => `this.${p} = ${p};`).join(' ');
            replaceRange(insertOffset, insertOffset, assignStmt);
          }
          i = bodyEndIdx;
        } else {
          // Abstract method or method overload signature (no `{ ... }` body)
          if (i < closeIdx && tokens[i].value === ';') i++;
          removeRange(tokens[memberStartIdx].start, tokens[i - 1].end);
        }
        continue;
      }

      // Class field / property
      if (i < closeIdx && (tokens[i].value === '!' || tokens[i].value === '?')) {
        removeRange(tokens[i].start, tokens[i].end);
        i++;
      }
      if (i < closeIdx && tokens[i].value === ':') {
        const colonStart = tokens[i].start;
        const afterType = parseTypeExpr(i + 1);
        removeRange(colonStart, tokens[afterType - 1].end);
        i = afterType;
      }
      if (i < closeIdx && tokens[i].value === '=') {
        i = parseExpression(i + 1, 0, false);
      }
      if (i < closeIdx && tokens[i].value === ';') {
        i++;
      }
      if (isAbstractMember || isDeclareMember) {
        removeRange(tokens[memberStartIdx].start, tokens[i - 1].end);
      } else {
        flushModifierRemovals();
      }
    }

    return closeIdx + 1;
  };

  const handleEnum = (enumStartIdx: number, isAmbient: boolean): number => {
    let i = enumStartIdx;
    if (tokens[i].value === 'const') i++;
    if (tokAt(i)?.value !== 'enum') return enumStartIdx + 1;
    i++;
    const nameTok = tokAt(i);
    if (!nameTok || nameTok.type !== 'ident') return i;
    i++;
    if (tokAt(i)?.value !== '{') return i;
    const closeIdx = skipBalanced(i, '{', '}') - 1;

    if (isAmbient) {
      let endIdx = closeIdx + 1;
      if (tokAt(endIdx)?.value === ';') endIdx++;
      removeRange(tokens[enumStartIdx].start, tokens[endIdx - 1].end);
      return endIdx;
    }

    // Parse enum members and synthesize `key: value` entries
    const entries: string[] = [];
    let nextNumericVal: number | null = 0;
    const resolvedMembers = new Map<string, number | string>();

    const safeEvalNumericEnumExpr = (expr: string): number | null => {
      if (!/^[0-9a-fA-FxXbBoO_+\-*/%<>^&|~()\s.]+$/.test(expr)) {
        return null;
      }
      try {
        const cleaned = expr.replace(/(\d)_(\d)/g, '$1$2');
        const val = new Function(`"use strict"; return (${cleaned});`)();
        return typeof val === 'number' && Number.isFinite(val) ? val : null;
      } catch {
        return null;
      }
    };

    const parseStringLiteralValue = (rawTok: string): string | null => {
      try {
        return new Function(`"use strict"; return (${rawTok});`)() as string;
      } catch {
        return null;
      }
    };

    let k = i + 1;
    while (k < closeIdx) {
      const keyTok = tokens[k];
      if (!keyTok || (keyTok.type !== 'ident' && keyTok.type !== 'string')) {
        k++;
        continue;
      }
      const keyStr = keyTok.value;
      const cleanKey = keyTok.type === 'string' ? keyStr.slice(1, -1) : keyStr;
      k++;

      if (k < closeIdx && tokens[k].value === '=') {
        k++;
        const exprStartIdx = k;
        let pDepth = 0;
        let bDepth = 0;
        let kDepth = 0;
        while (k < closeIdx) {
          const tk = tokens[k];
          if (tk.type === 'punct') {
            if (tk.value === '(') pDepth++;
            else if (tk.value === ')') pDepth--;
            else if (tk.value === '{') bDepth++;
            else if (tk.value === '}') bDepth--;
            else if (tk.value === '[') kDepth++;
            else if (tk.value === ']') kDepth--;
            else if (tk.value === ',' && pDepth === 0 && bDepth === 0 && kDepth === 0) break;
          }
          k++;
        }
        const exprEndIdx = k;

        // Substitute earlier resolved enum member identifiers (and `EnumName.Member`)
        let substitutedExpr = '';
        if (exprEndIdx > exprStartIdx) {
          let segPos = tokens[exprStartIdx].start;
          for (let m = exprStartIdx; m < exprEndIdx; m++) {
            const mt = tokens[m];
            // Check `EnumName.Member`
            if (
              mt.type === 'ident' &&
              mt.value === nameTok.value &&
              m + 2 < exprEndIdx &&
              tokens[m + 1].value === '.' &&
              tokens[m + 2].type === 'ident' &&
              resolvedMembers.has(tokens[m + 2].value)
            ) {
              const resolved = resolvedMembers.get(tokens[m + 2].value)!;
              const lit = typeof resolved === 'number' ? String(resolved) : JSON.stringify(resolved);
              substitutedExpr += code.slice(segPos, mt.start) + lit;
              segPos = tokens[m + 2].end;
              m += 2;
              continue;
            }
            const prevIsDot = m > exprStartIdx && tokens[m - 1].value === '.';
            if (mt.type === 'ident' && !prevIsDot && resolvedMembers.has(mt.value)) {
              const resolved = resolvedMembers.get(mt.value)!;
              const lit = typeof resolved === 'number' ? String(resolved) : JSON.stringify(resolved);
              substitutedExpr += code.slice(segPos, mt.start) + lit;
              segPos = mt.end;
            }
          }
          substitutedExpr += code.slice(segPos, tokens[exprEndIdx - 1].end);
          substitutedExpr = substitutedExpr.trim();
        } else {
          substitutedExpr = '0';
        }

        // Try to resolve constant numeric or string value for subsequent auto-increment & chaining
        const evalNum = safeEvalNumericEnumExpr(substitutedExpr);
        if (evalNum !== null) {
          resolvedMembers.set(cleanKey, evalNum);
          nextNumericVal = evalNum + 1;
          entries.push(`${keyStr}: ${evalNum}`);
        } else {
          if (exprEndIdx === exprStartIdx + 1 && tokens[exprStartIdx].type === 'string') {
            const strVal = parseStringLiteralValue(tokens[exprStartIdx].value);
            if (strVal !== null) {
              resolvedMembers.set(cleanKey, strVal);
            }
          } else if (
            exprEndIdx === exprStartIdx + 1 &&
            tokens[exprStartIdx].type === 'ident' &&
            resolvedMembers.has(tokens[exprStartIdx].value)
          ) {
            resolvedMembers.set(cleanKey, resolvedMembers.get(tokens[exprStartIdx].value)!);
          }
          nextNumericVal = null;
          entries.push(`${keyStr}: ${substitutedExpr}`);
        }
      } else {
        const val = nextNumericVal !== null ? nextNumericVal : 0;
        resolvedMembers.set(cleanKey, val);
        nextNumericVal = val + 1;
        entries.push(`${keyStr}: ${val}`);
      }

      if (k < closeIdx && tokens[k].value === ',') {
        k++;
      }
    }

    let endIdx = closeIdx + 1;
    if (tokAt(endIdx)?.value === ';') {
      endIdx++;
    }
    const synthesized = `const ${nameTok.value} = Object.freeze({ ${entries.join(', ')} });`;
    replaceRange(tokens[enumStartIdx].start, tokens[endIdx - 1].end, synthesized);
    return endIdx;
  };

  const handleInterface = (startIdx: number): number => {
    let i = startIdx + 1;
    if (tokAt(i)?.type !== 'ident') return startIdx + 1;
    i++;
    if (tokAt(i)?.value === '<') {
      i = skipAngleTypeArgs(i);
    }
    if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'extends') {
      i++;
      while (i < tokens.length && tokens[i].value !== '{') {
        i++;
      }
    }
    if (tokAt(i)?.value === '{') {
      i = skipBalanced(i, '{', '}');
    }
    if (tokAt(i)?.value === ';') i++;
    removeRange(tokens[startIdx].start, tokens[i - 1].end);
    return i;
  };

  const isTypeAliasStart = (idx: number): boolean => {
    const t = tokAt(idx);
    if (!t || t.type !== 'ident' || t.value !== 'type') return false;
    const nameTok = tokAt(idx + 1);
    if (!nameTok || nameTok.type !== 'ident' || nameTok.hasNewlineBefore) return false;
    let j = idx + 2;
    if (tokAt(j)?.value === '<') {
      const afterGen = tryParseGenericAngleList(j);
      if (afterGen === null) return false;
      j = afterGen;
    }
    return tokAt(j)?.type === 'punct' && tokAt(j)?.value === '=';
  };

  const handleTypeAlias = (startIdx: number): number => {
    let i = startIdx + 2;
    if (tokAt(i)?.value === '<') {
      i = skipAngleTypeArgs(i);
    }
    if (tokAt(i)?.value === '=') {
      i = parseTypeExpr(i + 1);
    }
    if (tokAt(i)?.value === ';') i++;
    removeRange(tokens[startIdx].start, tokens[i - 1].end);
    return i;
  };

  const handleImport = (startIdx: number): number => {
    let i = startIdx + 1;
    const t1 = tokAt(i);
    // `import type ...`
    if (t1 && t1.type === 'ident' && t1.value === 'type' && tokAt(i + 1)?.value !== 'from' && tokAt(i + 1)?.value !== ',') {
      while (i < tokens.length) {
        if (tokens[i].value === ';') {
          i++;
          break;
        }
        if (i > startIdx + 1 && tokens[i].hasNewlineBefore) {
          const prev = tokens[i - 1];
          if (prev.type === 'string' || prev.value === ';') break;
        }
        i++;
      }
      removeRange(tokens[startIdx].start, tokens[i - 1].end);
      return i;
    }

    // `import { type Foo, bar } from '...'` or `import Def, { type Foo } from '...'`
    let hasDefaultImport = false;
    if (t1 && t1.type === 'ident') {
      hasDefaultImport = true;
      i++;
      if (tokAt(i)?.value === ',') i++;
    }

    if (tokAt(i)?.value === '{') {
      const braceStart = i;
      const braceEnd = skipBalanced(braceStart, '{', '}');
      const closeBraceIdx = braceEnd - 1;
      const keptSpecs: string[] = [];
      let hasTypeSpec = false;

      let k = braceStart + 1;
      while (k < closeBraceIdx) {
        if (tokens[k].value === ',') {
          k++;
          continue;
        }
        const specStart = k;
        let isTypeSpec = false;
        if (
          tokens[k].type === 'ident' &&
          tokens[k].value === 'type' &&
          k + 1 < closeBraceIdx &&
          tokens[k + 1].type === 'ident' &&
          tokens[k + 1].value !== 'as'
        ) {
          isTypeSpec = true;
          hasTypeSpec = true;
        }
        while (k < closeBraceIdx && tokens[k].value !== ',') {
          k++;
        }
        if (!isTypeSpec) {
          keptSpecs.push(code.slice(tokens[specStart].start, tokens[k - 1].end));
        }
      }

      if (hasTypeSpec) {
        if (keptSpecs.length === 0 && !hasDefaultImport) {
          let endIdx = braceEnd;
          if (tokAt(endIdx)?.type === 'ident' && tokAt(endIdx)?.value === 'from') {
            endIdx += 2;
          }
          if (tokAt(endIdx)?.value === ';') endIdx++;
          removeRange(tokens[startIdx].start, tokens[endIdx - 1].end);
          return endIdx;
        } else if (keptSpecs.length === 0 && hasDefaultImport) {
          // Remove `, { type ... }`
          const commaBeforeBrace = tokAt(braceStart - 1)?.value === ',' ? tokens[braceStart - 1] : tokens[braceStart];
          removeRange(commaBeforeBrace.start, tokens[closeBraceIdx].end);
        } else {
          replaceRange(tokens[braceStart].start, tokens[closeBraceIdx].end, `{ ${keptSpecs.join(', ')} }`);
        }
      }
      i = braceEnd;
    }

    while (i < tokens.length) {
      if (tokens[i].value === ';') {
        i++;
        break;
      }
      if (tokens[i].hasNewlineBefore) break;
      i++;
    }
    return i;
  };

  const handleExport = (startIdx: number): number => {
    const next = tokAt(startIdx + 1);
    if (!next) return startIdx + 1;

    // `export type { ... };` or `export type Foo = ...;`
    if (next.type === 'ident' && next.value === 'type') {
      if (tokAt(startIdx + 2)?.value === '{') {
        let i = skipBalanced(startIdx + 2, '{', '}');
        if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'from') {
          i += 2;
        }
        if (tokAt(i)?.value === ';') i++;
        removeRange(tokens[startIdx].start, tokens[i - 1].end);
        return i;
      }
      if (isTypeAliasStart(startIdx + 1)) {
        const afterAlias = handleTypeAlias(startIdx + 1);
        removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
        return afterAlias;
      }
    }

    // `export interface ...`
    if (next.type === 'ident' && next.value === 'interface' && tokAt(startIdx + 2)?.type === 'ident') {
      const afterIface = handleInterface(startIdx + 1);
      removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
      return afterIface;
    }

    // `export declare ...`
    if (next.type === 'ident' && next.value === 'declare') {
      const afterDecl = handleDeclare(startIdx + 1);
      removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
      return afterDecl;
    }

    // `export { ... }` or `export * ...`
    if (next.type === 'punct' && (next.value === '{' || next.value === '*')) {
      let i = startIdx + 2;
      if (next.value === '{') {
        i = skipBalanced(startIdx + 1, '{', '}');
      } else {
        if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'as') {
          i += 2;
        }
      }
      if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'from') {
        i += 2;
      }
      if (tokAt(i)?.value === ';') i++;
      removeRange(tokens[startIdx].start, tokens[i - 1].end);
      return i;
    }

    // `export default ...` -> strip `export default ` prefix (invalid inside `new Function`)
    if (next.type === 'ident' && next.value === 'default') {
      const afterDef = tokAt(startIdx + 2);
      if (afterDef) {
        removeRange(tokens[startIdx].start, afterDef.start);
        return parseStatement(startIdx + 2, tokens.length);
      }
      removeRange(tokens[startIdx].start, next.end);
      return startIdx + 2;
    }

    // `export const/let/var/function/class/enum/...` -> strip `export ` prefix
    removeRange(tokens[startIdx].start, next.start);
    return parseStatement(startIdx + 1, tokens.length);
  };

  const handleDeclare = (startIdx: number): number => {
    const next = tokAt(startIdx + 1);
    if (!next) return startIdx + 1;

    if (next.type === 'ident' && next.value === 'const' && tokAt(startIdx + 2)?.value === 'enum') {
      const afterEnum = handleEnum(startIdx + 1, true);
      removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
      return afterEnum;
    }
    if (next.type === 'ident' && next.value === 'enum') {
      const afterEnum = handleEnum(startIdx + 1, true);
      removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
      return afterEnum;
    }
    if (next.type === 'ident' && next.value === 'interface') {
      const afterIface = handleInterface(startIdx + 1);
      removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
      return afterIface;
    }
    if (next.type === 'ident' && next.value === 'type' && isTypeAliasStart(startIdx + 1)) {
      const afterAlias = handleTypeAlias(startIdx + 1);
      removeRange(tokens[startIdx].start, tokens[startIdx + 1].start);
      return afterAlias;
    }

    // `declare namespace/module/global/class/function/const/let/var`
    let i = startIdx + 1;
    let sawBlock = false;
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.type === 'punct' && t.value === '{') {
        i = skipBalanced(i, '{', '}');
        sawBlock = true;
        break;
      }
      if (t.type === 'punct' && t.value === ';') {
        i++;
        break;
      }
      if (t.type === 'punct' && t.value === '(') {
        i = skipBalanced(i, '(', ')');
        if (tokAt(i)?.value === ':') {
          i = parseTypeExpr(i + 1);
        }
        continue;
      }
      if (i > startIdx + 2 && t.hasNewlineBefore && tokens[i - 1].value !== '=' && tokens[i - 1].value !== ':') {
        break;
      }
      i++;
    }
    if (sawBlock && tokAt(i)?.value === ';') i++;
    removeRange(tokens[startIdx].start, tokens[i - 1].end);
    return i;
  };

  const handleVarDecl = (startIdx: number, inForHeader: boolean): number => {
    let i = startIdx + 1;
    while (i < tokens.length) {
      const pat = tokAt(i);
      if (!pat) break;
      if (pat.type === 'ident') {
        i++;
      } else if (pat.type === 'punct' && (pat.value === '{' || pat.value === '[')) {
        i = parseDestructuringPattern(i);
      } else {
        break;
      }

      // Definite assignment `!`
      if (tokAt(i)?.value === '!') {
        removeRange(tokens[i].start, tokens[i].end);
        i++;
      }

      // `: Type`
      if (tokAt(i)?.value === ':') {
        const colonStart = tokens[i].start;
        const afterType = parseTypeExpr(i + 1);
        removeRange(colonStart, tokens[afterType - 1].end);
        i = afterType;
      }

      // `= InitExpr`
      if (tokAt(i)?.value === '=') {
        i = parseExpression(i + 1, 0, true);
      }

      if (tokAt(i)?.value === ',') {
        i++;
        continue;
      }
      if (inForHeader && tokAt(i)?.type === 'ident' && (tokAt(i)?.value === 'in' || tokAt(i)?.value === 'of')) {
        return i;
      }
      break;
    }
    return inForHeader ? i : skipStatementEnd(i);
  };

  const parseStatement = (idx: number, limitIdx: number): number => {
    if (idx >= limitIdx) return idx;
    const t = tokens[idx];

    if (t.type === 'punct') {
      if (t.value === ';') return idx + 1;
      if (t.value === '{') return parseBlock(idx);
    }

    if (t.type === 'ident') {
      if (t.value === 'import') {
        const next = tokAt(idx + 1);
        if (next && next.value !== '(' && next.value !== '.') {
          return handleImport(idx);
        }
      }
      if (t.value === 'export') {
        return handleExport(idx);
      }
      if (t.value === 'declare' && !tokAt(idx + 1)?.hasNewlineBefore && tokAt(idx + 1)?.value !== '=' && tokAt(idx + 1)?.value !== '(' && tokAt(idx + 1)?.value !== ':') {
        return handleDeclare(idx);
      }
      if (t.value === 'interface' && tokAt(idx + 1)?.type === 'ident' && !tokAt(idx + 1)?.hasNewlineBefore) {
        return handleInterface(idx);
      }
      if (isTypeAliasStart(idx)) {
        return handleTypeAlias(idx);
      }
      if (t.value === 'enum' && tokAt(idx + 1)?.type === 'ident') {
        return handleEnum(idx, false);
      }
      if (t.value === 'const' && tokAt(idx + 1)?.type === 'ident' && tokAt(idx + 1)?.value === 'enum' && tokAt(idx + 2)?.type === 'ident') {
        return handleEnum(idx, false);
      }
      if (t.value === 'abstract' && tokAt(idx + 1)?.type === 'ident' && tokAt(idx + 1)?.value === 'class') {
        removeRange(t.start, tokens[idx + 1].start);
        return parseClass(idx + 1);
      }
      if (t.value === 'class') {
        return parseClass(idx);
      }
      if (t.value === 'async' && tokAt(idx + 1)?.type === 'ident' && tokAt(idx + 1)?.value === 'function' && !tokAt(idx + 1)?.hasNewlineBefore) {
        return parseFunctionDeclOrExpr(idx + 1, false);
      }
      if (t.value === 'function') {
        return parseFunctionDeclOrExpr(idx, false);
      }
      if (t.value === 'const' || t.value === 'let' || t.value === 'var') {
        return handleVarDecl(idx, false);
      }
      if (t.value === 'if' || t.value === 'while' || t.value === 'with') {
        let i = idx + 1;
        if (tokAt(i)?.value === '(') {
          i = parseArgList(i);
        }
        i = parseStatement(i, limitIdx);
        if (t.value === 'if' && tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'else') {
          i = parseStatement(i + 1, limitIdx);
        }
        return i;
      }
      if (t.value === 'for') {
        let i = idx + 1;
        if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'await') i++;
        if (tokAt(i)?.value === '(') {
          const closeParenIdx = skipBalanced(i, '(', ')') - 1;
          let k = i + 1;
          if (k < closeParenIdx && tokens[k].type === 'ident' && (tokens[k].value === 'const' || tokens[k].value === 'let' || tokens[k].value === 'var')) {
            k = handleVarDecl(k, true);
          }
          while (k < closeParenIdx) {
            if (tokens[k].value === ';' || (tokens[k].type === 'ident' && (tokens[k].value === 'in' || tokens[k].value === 'of'))) {
              k++;
              continue;
            }
            const nextK = parseExpression(k, 0, false);
            k = nextK > k ? nextK : k + 1;
          }
          i = closeParenIdx + 1;
        }
        return parseStatement(i, limitIdx);
      }
      if (t.value === 'switch') {
        let i = idx + 1;
        if (tokAt(i)?.value === '(') i = parseArgList(i);
        if (tokAt(i)?.value === '{') {
          const closeIdx = skipBalanced(i, '{', '}') - 1;
          let k = i + 1;
          while (k < closeIdx) {
            if (tokens[k].type === 'ident' && (tokens[k].value === 'case' || tokens[k].value === 'default')) {
              k++;
              if (tokens[k - 1].value === 'case') {
                k = parseExpression(k, 0, false);
              }
              if (tokAt(k)?.value === ':') k++;
              continue;
            }
            const nextK = parseStatement(k, closeIdx);
            k = nextK > k ? nextK : k + 1;
          }
          return closeIdx + 1;
        }
        return i;
      }
      if (t.value === 'try') {
        let i = idx + 1;
        if (tokAt(i)?.value === '{') i = parseBlock(i);
        if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'catch') {
          i++;
          if (tokAt(i)?.value === '(') {
            const { nextIdx } = parseParamList(i, false);
            i = nextIdx;
          }
          if (tokAt(i)?.value === '{') i = parseBlock(i);
        }
        if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'finally') {
          i++;
          if (tokAt(i)?.value === '{') i = parseBlock(i);
        }
        return i;
      }
      if (t.value === 'do') {
        let i = parseStatement(idx + 1, limitIdx);
        if (tokAt(i)?.type === 'ident' && tokAt(i)?.value === 'while') {
          i++;
          if (tokAt(i)?.value === '(') i = parseArgList(i);
          i = skipStatementEnd(i);
        }
        return i;
      }
      if (t.value === 'return' || t.value === 'throw') {
        const next = tokAt(idx + 1);
        if (!next || next.hasNewlineBefore || next.value === ';' || next.value === '}') {
          return skipStatementEnd(idx + 1);
        }
        return skipStatementEnd(parseExpression(idx + 1, 0, false));
      }
      if (t.value === 'break' || t.value === 'continue' || t.value === 'debugger') {
        let i = idx + 1;
        if (t.value !== 'debugger' && tokAt(i)?.type === 'ident' && !tokAt(i)?.hasNewlineBefore) {
          i++;
        }
        return skipStatementEnd(i);
      }
      // Labeled statement `label: ...`
      if (tokAt(idx + 1)?.value === ':' && !tokAt(idx + 1)?.hasNewlineBefore) {
        return parseStatement(idx + 2, limitIdx);
      }
    }

    const next = parseExpression(idx, 0, false);
    return skipStatementEnd(next > idx ? next : idx + 1);
  };

  let cursor = 0;
  while (cursor < tokens.length) {
    const next = parseStatement(cursor, tokens.length);
    cursor = next > cursor ? next : cursor + 1;
  }

  if (edits.length === 0) {
    return code;
  }

  // Sort edits by start offset ascending, longest removal span first when starts tie
  edits.sort((a, b) => (a.start !== b.start ? a.start - b.start : b.end - a.end));

  let out = '';
  let pos = 0;
  for (const edit of edits) {
    if (edit.start < pos) {
      if (edit.end > pos && edit.text === '') {
        // Outer removal extends beyond an earlier inner edit: advance pos to end of removal
        pos = edit.end;
      }
      continue;
    }
    out += code.slice(pos, edit.start) + edit.text;
    pos = edit.end;
  }
  out += code.slice(pos);
  return out;
}

/**
 * Strips TypeScript syntax and executes the resulting JavaScript inside an isolated Web Worker.
 */
export async function executeTypeScriptInWorker(
  code: string,
  stdin: string = '',
  timeoutMs: number = 8000
): Promise<WasmExecutionResult> {
  const startTime = performance.now();
  let strippedJs: string;
  try {
    strippedJs = stripTypeScriptTypes(code);
  } catch (err: unknown) {
    const duration = Math.round(performance.now() - startTime);
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'error',
      stdout: '',
      stderr: msg + '\n',
      executionTimeMs: duration,
      exitCode: 1,
      engine: 'client-worker',
    };
  }
  return executeJavaScriptInWorker(strippedJs, stdin, timeoutMs);
}

// ============================================================================
// Pyodide WebAssembly Python Runner
// ============================================================================

export interface PyodideInstance {
  setStdout(opts: { batched: (text: string) => void }): void;
  setStderr(opts: { batched: (text: string) => void }): void;
  setStdin(opts: { stdin: () => string }): void;
  runPythonAsync(code: string): Promise<unknown>;
  loadPackage?(names: string | string[]): Promise<unknown>;
  FS?: {
    writeFile(path: string, data: string | Uint8Array): void;
    mkdirTree?(path: string): void;
  };
}

// Global Pyodide singleton promise to prevent parallel download/initialization
let pyodideInstancePromise: Promise<PyodideInstance> | null = null;
let pyodideWindowRef: unknown = null;
// Mutex queue serializing Pyodide singleton I/O setup and execution
let pyodideRunQueue: Promise<void> = Promise.resolve();

async function loadPyodideInstance(): Promise<PyodideInstance> {
  if (typeof window === 'undefined') {
    throw new Error('Pyodide can only run in a browser environment');
  }

  const win = window as Window & {
    loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideInstance>;
    pyodideInstance?: PyodideInstance;
  };

  if (pyodideWindowRef !== win) {
    pyodideWindowRef = win;
    pyodideInstancePromise = null;
  }

  if (win.pyodideInstance) {
    return win.pyodideInstance;
  }

  if (pyodideInstancePromise) {
    return pyodideInstancePromise;
  }

  pyodideInstancePromise = (async () => {
    try {
      // 1. Check if pyodide script is already present on the page
      if (!win.loadPyodide) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.0/full/pyodide.js';
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Failed to load Pyodide WebAssembly runtime from CDN'));
          document.head.appendChild(script);
        });
      }

      if (typeof win.loadPyodide !== 'function') {
        throw new Error('loadPyodide is not defined after script injection');
      }

      const pyodide = await win.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.0/full/',
      });

      win.pyodideInstance = pyodide;
      return pyodide;
    } catch (err) {
      pyodideInstancePromise = null;
      throw err;
    }
  })();

  return pyodideInstancePromise;
}

/**
 * Executes Python 3 code inside an isolated Blob Web Worker running Pyodide (WebAssembly).
 * Isolates untrusted code from the main-thread DOM/storage and allows hard termination on timeout.
 */
async function executePythonInPyodideWorker(
  code: string,
  stdin: string = '',
  timeoutMs: number = 10000
): Promise<WasmExecutionResult> {
  const startTime = performance.now();
  const normalizedStdin = (stdin || '').replace(/\r\n/g, '\n');

  return new Promise((resolve) => {
    let resolved = false;
    const workerScript = `
      self.onmessage = async function(e) {
        var userCode = e.data.code;
        var stdinText = typeof e.data.stdin === 'string' ? e.data.stdin : '';
        var stdoutBuffer = [];
        var stderrBuffer = [];
        var stdinConsumed = false;
        try {
          if (typeof self.loadPyodide !== 'function') {
            importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.0/full/pyodide.js');
          }
          if (!self.__cortexPyodide) {
            self.__cortexPyodide = await self.loadPyodide({
              indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.0/full/',
            });
          }
          var py = self.__cortexPyodide;
          py.setStdout({ batched: function(t) { stdoutBuffer.push(t); } });
          py.setStderr({ batched: function(t) { stderrBuffer.push(t); } });
          py.setStdin({
            stdin: function() {
              if (!stdinConsumed && stdinText.length > 0) {
                stdinConsumed = true;
                return stdinText;
              }
              return '';
            }
          });
          var result = await py.runPythonAsync(userCode);
          var stdout = stdoutBuffer.join('\\n');
          if (stdout.length > 0 && !stdout.endsWith('\\n')) stdout += '\\n';
          if (result !== undefined && stdoutBuffer.length === 0) stdout = String(result) + '\\n';
          var stderr = stderrBuffer.join('\\n');
          if (stderr.length > 0 && !stderr.endsWith('\\n')) stderr += '\\n';
          self.postMessage({
            status: stderrBuffer.length > 0 ? 'error' : 'success',
            stdout: stdout,
            stderr: stderr,
            exitCode: stderrBuffer.length > 0 ? 1 : 0,
          });
        } catch (err) {
          var msg = err && err.message ? err.message : String(err);
          self.postMessage({
            status: 'error',
            stdout: stdoutBuffer.join('\\n'),
            stderr: msg.endsWith('\\n') ? msg : msg + '\\n',
            exitCode: 1,
          });
        }
      };
    `;

    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    let worker: Worker;

    try {
      worker = new Worker(workerUrl);
    } catch (err) {
      URL.revokeObjectURL(workerUrl);
      resolve({
        status: 'error',
        stdout: '',
        stderr: `Failed to initialize isolated Python worker: ${err instanceof Error ? err.message : String(err)}\n`,
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 1,
        engine: 'client-wasm',
      });
      return;
    }

    const cleanup = () => {
      try { worker.terminate(); } catch {}
      try { URL.revokeObjectURL(workerUrl); } catch {}
    };

    const timer = setTimeout(() => {
      if (resolved) return;
      resolved = true;
      cleanup();
      resolve({
        status: 'error',
        stdout: '',
        stderr: `Execution timed out after ${timeoutMs}ms (isolated worker terminated).\n`,
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 124,
        engine: 'client-wasm',
      });
    }, timeoutMs);

    worker.onmessage = (ev: MessageEvent) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      cleanup();
      const data = ev.data || {};
      resolve({
        status: data.status === 'success' ? 'success' : 'error',
        stdout: String(data.stdout || ''),
        stderr: String(data.stderr || ''),
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: typeof data.exitCode === 'number' ? data.exitCode : (data.status === 'success' ? 0 : 1),
        engine: 'client-wasm',
      });
    };

    worker.onerror = (ev: ErrorEvent) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      cleanup();
      resolve({
        status: 'error',
        stdout: '',
        stderr: `${ev.message || 'Pyodide worker execution error'}\n`,
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 1,
        engine: 'client-wasm',
      });
    };

    worker.postMessage({ code, stdin: normalizedStdin });
  });
}

/**
 * Executes Python 3 code directly in the browser via Pyodide (WebAssembly).
 * Prefers an isolated Web Worker when available so untrusted code cannot access DOM/storage or freeze the tab.
 */
export async function executePythonInPyodide(
  code: string,
  stdin: string = '',
  timeoutMs: number = 10000
): Promise<WasmExecutionResult> {
  const startTime = performance.now();

  if (typeof window === 'undefined') {
    return {
      status: 'error',
      stdout: '',
      stderr: 'Pyodide execution is only available in a browser environment.\n',
      executionTimeMs: 0,
      exitCode: 1,
      engine: 'client-wasm',
    };
  }

  const hasMockPyodide = Boolean((window as Window & { pyodideInstance?: PyodideInstance }).pyodideInstance);
  if (!hasMockPyodide && typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return executePythonInPyodideWorker(code, stdin, timeoutMs);
  }

  const runTask = async (): Promise<WasmExecutionResult> => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let isTimedOut = false;
    let pyodideLoaded = false;

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          isTimedOut = true;
          if (!pyodideLoaded) {
            pyodideInstancePromise = null;
          }
          reject(new Error('__PYODIDE_TIMEOUT__'));
        }, timeoutMs);
      });

      const execPromise = (async (): Promise<WasmExecutionResult> => {
        const pyodide = await loadPyodideInstance();
        pyodideLoaded = true;
        if (isTimedOut) {
          throw new Error('__PYODIDE_TIMEOUT__');
        }

        const stdoutBuffer: string[] = [];
        const stderrBuffer: string[] = [];

        // Capture stdout and stderr guarded by per-run timeout flag
        pyodide.setStdout({
          batched: (text: string) => {
            if (!isTimedOut) {
              stdoutBuffer.push(text);
            }
          },
        });

        pyodide.setStderr({
          batched: (text: string) => {
            if (!isTimedOut) {
              stderrBuffer.push(text);
            }
          },
        });

        // Unconditional one-shot stdin setup so subsequent EOF reads return ''
        const normalizedStdin = (stdin || '').replace(/\r\n/g, '\n');
        let stdinConsumed = false;
        pyodide.setStdin({
          stdin: () => {
            if (!stdinConsumed && normalizedStdin.length > 0) {
              stdinConsumed = true;
              return normalizedStdin;
            }
            return '';
          },
        });

        // Run user code
        const result = await pyodide.runPythonAsync(code);
        if (isTimedOut) {
          throw new Error('__PYODIDE_TIMEOUT__');
        }

        const duration = Math.round(performance.now() - startTime);

        let stdout = stdoutBuffer.join('\n');
        if (stdout.length > 0 && !stdout.endsWith('\n')) {
          stdout += '\n';
        }

        // If result was returned directly and nothing was printed
        if (result !== undefined && stdoutBuffer.length === 0) {
          stdout = String(result) + '\n';
        }

        const stderr = stderrBuffer.join('\n');

        return {
          status: stderrBuffer.length > 0 ? 'error' : 'success',
          stdout,
          stderr: stderr ? (stderr.endsWith('\n') ? stderr : stderr + '\n') : '',
          executionTimeMs: duration,
          exitCode: stderrBuffer.length > 0 ? 1 : 0,
          engine: 'client-wasm',
        };
      })();

      return await Promise.race([execPromise, timeoutPromise]);
    } catch (err: unknown) {
      const duration = Math.round(performance.now() - startTime);
      const errMsg = err instanceof Error ? err.message : String(err);
      if (isTimedOut || errMsg === '__PYODIDE_TIMEOUT__') {
        return {
          status: 'error',
          stdout: '',
          stderr: `Execution Timeout: Process exceeded maximum time limit of ${timeoutMs}ms.\n`,
          executionTimeMs: duration,
          exitCode: 124,
          engine: 'client-wasm',
        };
      }
      return {
        status: 'error',
        stdout: '',
        stderr: errMsg + '\n',
        executionTimeMs: duration,
        exitCode: 1,
        engine: 'client-wasm',
      };
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
  };

  const queuedRun = pyodideRunQueue.then(runTask, runTask);
  pyodideRunQueue = queuedRun.then(
    () => undefined,
    () => undefined
  );
  return queuedRun;
}

/**
 * Executes `pip` / `pip3` / `python -m pip` commands inside the browser Pyodide runtime
 * using `micropip` and PyPI metadata lookup.
 */
export async function runPipCommandInPyodide(
  args: string[],
  timeoutMs: number = 45000
): Promise<WasmExecutionResult> {
  const startTime = performance.now();

  if (typeof window === 'undefined') {
    return {
      status: 'error',
      stdout: '',
      stderr: 'pip requires a browser environment with Pyodide WebAssembly.\n',
      executionTimeMs: 0,
      exitCode: 1,
      engine: 'client-wasm',
    };
  }

  const subcommand = (args[0] || '').toLowerCase();
  const restArgs = args.slice(1);

  if (!subcommand || subcommand === 'help' || subcommand === '--help' || subcommand === '-h') {
    return {
      status: 'success',
      stdout: [
        'Usage:',
        '  pip <command> [options]',
        '',
        'Commands:',
        '  install <pkg...>       Install Python packages from PyPI / Pyodide (e.g. pip install numpy)',
        '  uninstall [-y] <pkg>   Uninstall a Python package',
        '  list                   List installed packages',
        '  freeze                 Output installed packages in requirements format',
        '  show <pkg>             Show information about a package (installed or on PyPI)',
        '  --version              Show pip and Python runtime version',
        '',
      ].join('\n'),
      stderr: '',
      executionTimeMs: Math.round(performance.now() - startTime),
      exitCode: 0,
      engine: 'client-wasm',
    };
  }

  if (subcommand === '--version' || subcommand === '-V') {
    return {
      status: 'success',
      stdout: 'pip 24.3.1 from /lib/python3.12/site-packages/pip (python 3.12 - Pyodide WASM)\n',
      stderr: '',
      executionTimeMs: Math.round(performance.now() - startTime),
      exitCode: 0,
      engine: 'client-wasm',
    };
  }

  // `pip show <pkg>` can check PyPI JSON directly if needed, or local Pyodide metadata
  if (subcommand === 'show') {
    const pkgName = restArgs.find((a) => !a.startsWith('-'));
    if (!pkgName) {
      return {
        status: 'error',
        stdout: '',
        stderr: 'ERROR: Please provide a package name for pip show.\n',
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 1,
        engine: 'client-wasm',
      };
    }

    try {
      const res = await fetch(`https://pypi.org/pypi/${encodeURIComponent(pkgName)}/json`);
      if (!res.ok) {
        return {
          status: 'error',
          stdout: '',
          stderr: `WARNING: Package(s) not found: ${pkgName}\n`,
          executionTimeMs: Math.round(performance.now() - startTime),
          exitCode: 1,
          engine: 'client-wasm',
        };
      }
      const data = await res.json();
      const info = data?.info || {};
      const lines = [
        `Name: ${info.name || pkgName}`,
        `Version: ${info.version || 'unknown'}`,
        `Summary: ${info.summary || ''}`,
        `Home-page: ${info.home_page || info.project_url || ''}`,
        `Author: ${info.author || ''}`,
        `License: ${info.license || ''}`,
        `Requires: ${Array.isArray(info.requires_dist) ? info.requires_dist.slice(0, 8).join(', ') : ''}`,
      ];
      return {
        status: 'success',
        stdout: lines.join('\n') + '\n',
        stderr: '',
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 0,
        engine: 'client-wasm',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        status: 'error',
        stdout: '',
        stderr: `ERROR: Failed to query PyPI for ${pkgName}: ${msg}\n`,
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 1,
        engine: 'client-wasm',
      };
    }
  }

  const runPipTask = async (): Promise<WasmExecutionResult> => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('__PIP_TIMEOUT__')), timeoutMs);
      });

      const execPromise = (async (): Promise<WasmExecutionResult> => {
        const pyodide = await loadPyodideInstance();
        if (pyodide.loadPackage) {
          await pyodide.loadPackage('micropip');
        }

        if (subcommand === 'list' || subcommand === 'freeze') {
          const pyCode = `
import json
import micropip
pkgs = micropip.list()
items = []
for name, meta in sorted(pkgs.items(), key=lambda x: x[0].lower()):
    ver = getattr(meta, 'version', str(meta))
    items.append({"name": name, "version": ver})
json.dumps(items)
`;
          const raw = await pyodide.runPythonAsync(pyCode);
          const parsed: Array<{ name: string; version: string }> = JSON.parse(String(raw || '[]'));
          if (subcommand === 'freeze') {
            const out = parsed.map((p) => `${p.name}==${p.version}`).join('\n');
            return {
              status: 'success',
              stdout: out ? out + '\n' : '',
              stderr: '',
              executionTimeMs: Math.round(performance.now() - startTime),
              exitCode: 0,
              engine: 'client-wasm',
            };
          }
          const nameWidth = Math.max(16, ...parsed.map((p) => p.name.length + 2));
          const header = `${'Package'.padEnd(nameWidth)}Version\n${'-'.repeat(nameWidth - 1)} ${'-'.repeat(12)}`;
          const rows = parsed.map((p) => `${p.name.padEnd(nameWidth)}${p.version}`).join('\n');
          return {
            status: 'success',
            stdout: `${header}\n${rows}\n`,
            stderr: '',
            executionTimeMs: Math.round(performance.now() - startTime),
            exitCode: 0,
            engine: 'client-wasm',
          };
        }

        if (subcommand === 'install') {
          const targets = restArgs.filter((a) => !a.startsWith('-'));
          if (targets.length === 0) {
            return {
              status: 'error',
              stdout: '',
              stderr: 'ERROR: You must give at least one requirement to install (e.g. pip install numpy)\n',
              executionTimeMs: Math.round(performance.now() - startTime),
              exitCode: 1,
              engine: 'client-wasm',
            };
          }

          const stdoutLines: string[] = [];
          const stderrLines: string[] = [];
          for (const pkg of targets) {
            stdoutLines.push(`Collecting ${pkg}`);
          }

          const pyInstall = `
import json
import micropip
targets = ${JSON.stringify(targets)}
installed = []
errors = []
for pkg in targets:
    try:
        await micropip.install(pkg)
        pkgs = micropip.list()
        base = pkg.split('==')[0].split('>=')[0].split('<=')[0].split('[')[0].strip()
        ver = None
        for k, v in pkgs.items():
            if k.lower() == base.lower():
                ver = getattr(v, 'version', str(v))
                break
        installed.append(f"{base}-{ver}" if ver else pkg)
    except Exception as e:
        errors.append(f"ERROR: Could not install '{pkg}': {e}")
json.dumps({"installed": installed, "errors": errors})
`;
          const raw = await pyodide.runPythonAsync(pyInstall);
          const result: { installed: string[]; errors: string[] } = JSON.parse(String(raw || '{}'));
          if (result.installed && result.installed.length > 0) {
            stdoutLines.push(`Installing collected packages: ${result.installed.join(', ')}`);
            stdoutLines.push(`Successfully installed ${result.installed.join(' ')}`);
          }
          if (result.errors && result.errors.length > 0) {
            stderrLines.push(...result.errors);
          }

          const hasErrors = stderrLines.length > 0;
          return {
            status: hasErrors ? 'error' : 'success',
            stdout: stdoutLines.length > 0 ? stdoutLines.join('\n') + '\n' : '',
            stderr: stderrLines.length > 0 ? stderrLines.join('\n') + '\n' : '',
            executionTimeMs: Math.round(performance.now() - startTime),
            exitCode: hasErrors ? 1 : 0,
            engine: 'client-wasm',
          };
        }

        if (subcommand === 'uninstall') {
          const targets = restArgs.filter((a) => !a.startsWith('-'));
          if (targets.length === 0) {
            return {
              status: 'error',
              stdout: '',
              stderr: 'ERROR: You must give at least one requirement to uninstall.\n',
              executionTimeMs: Math.round(performance.now() - startTime),
              exitCode: 1,
              engine: 'client-wasm',
            };
          }

          const pyUninstall = `
import json
import micropip
targets = ${JSON.stringify(targets)}
removed = []
errors = []
for pkg in targets:
    try:
        micropip.uninstall(pkg)
        removed.append(pkg)
    except Exception as e:
        errors.append(f"WARNING: Skipping {pkg} as it is not installed ({e}).")
json.dumps({"removed": removed, "errors": errors})
`;
          const raw = await pyodide.runPythonAsync(pyUninstall);
          const result: { removed: string[]; errors: string[] } = JSON.parse(String(raw || '{}'));
          const out =
            result.removed && result.removed.length > 0
              ? `Successfully uninstalled ${result.removed.join(' ')}\n`
              : '';
          const err =
            result.errors && result.errors.length > 0 ? result.errors.join('\n') + '\n' : '';
          return {
            status: result.removed && result.removed.length > 0 ? 'success' : 'error',
            stdout: out,
            stderr: err,
            executionTimeMs: Math.round(performance.now() - startTime),
            exitCode: result.removed && result.removed.length > 0 ? 0 : 1,
            engine: 'client-wasm',
          };
        }

        return {
          status: 'error',
          stdout: '',
          stderr: `ERROR: unknown pip command "${subcommand}". Run "pip help" for usage.\n`,
          executionTimeMs: Math.round(performance.now() - startTime),
          exitCode: 1,
          engine: 'client-wasm',
        };
      })();

      return await Promise.race([execPromise, timeoutPromise]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === '__PIP_TIMEOUT__') {
        return {
          status: 'error',
          stdout: '',
          stderr: `ERROR: pip operation timed out after ${timeoutMs}ms.\n`,
          executionTimeMs: Math.round(performance.now() - startTime),
          exitCode: 124,
          engine: 'client-wasm',
        };
      }
      return {
        status: 'error',
        stdout: '',
        stderr: `ERROR: ${msg}\n`,
        executionTimeMs: Math.round(performance.now() - startTime),
        exitCode: 1,
        engine: 'client-wasm',
      };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  };

  const queuedRun = pyodideRunQueue.then(runPipTask, runPipTask);
  pyodideRunQueue = queuedRun.then(
    () => undefined,
    () => undefined
  );
  return queuedRun;
}
