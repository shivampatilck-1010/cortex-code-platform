const BRACE_LANGUAGES = new Set([
  'c',
  'cpp',
  'c++',
  'java',
  'csharp',
  'cs',
  'javascript',
  'js',
  'typescript',
  'ts',
  'go',
  'rust',
  'rs',
  'kotlin',
  'kt',
  'swift',
  'php',
  'dart',
  'scala',
  'css',
  'scss',
]);

const C_CHAR_LANGUAGES = new Set([
  'c',
  'cpp',
  'c++',
  'java',
  'csharp',
  'cs',
  'go',
  'rust',
  'rs',
  'kotlin',
  'kt',
  'swift',
  'scala',
]);

const C_PREPROCESSOR_LANGUAGES = new Set(['c', 'cpp', 'c++']);

const TEMPLATE_LITERAL_LANGUAGES = new Set(['javascript', 'js', 'typescript', 'ts']);

const PYTHON_LANGUAGES = new Set(['python', 'py']);

export function formatCodeForLanguage(
  code: string,
  language: string,
  tabSize?: number
): string {
  if (code === '') return '';

  const lang = (language || '').trim().toLowerCase();
  const unitSize =
    Number.isFinite(tabSize) && (tabSize as number) > 0
      ? Math.min(8, Math.floor(tabSize as number))
      : 4;
  const indentUnit = ' '.repeat(unitSize);

  if (lang === 'json') {
    return formatJsonCode(code, unitSize, indentUnit);
  }
  if (BRACE_LANGUAGES.has(lang)) {
    return formatBraceCode(code, lang, indentUnit);
  }
  if (PYTHON_LANGUAGES.has(lang)) {
    return formatPythonCode(code, unitSize, indentUnit);
  }
  if (lang === 'sql') {
    return formatSqlCode(code, indentUnit);
  }

  return code;
}

function normalizeLineEndings(code: string): {
  lines: string[];
  hasTrailingNewline: boolean;
} {
  const normalized = code.replace(/\r\n?/g, '\n');
  const hasTrailingNewline = normalized.endsWith('\n');
  const body = hasTrailingNewline ? normalized.slice(0, -1) : normalized;
  return {
    lines: body.split('\n'),
    hasTrailingNewline,
  };
}

function finalizeLines(lines: string[], hasTrailingNewline: boolean): string {
  return lines.join('\n') + (hasTrailingNewline ? '\n' : '');
}

function formatJsonCode(
  code: string,
  unitSize: number,
  indentUnit: string
): string {
  const normalized = code.replace(/\r\n?/g, '\n');
  const hasTrailingNewline = normalized.endsWith('\n');
  try {
    const parsed = JSON.parse(normalized);
    const formatted = JSON.stringify(parsed, null, unitSize);
    return formatted + (hasTrailingNewline ? '\n' : '');
  } catch {
    return formatBraceCode(code, 'json', indentUnit);
  }
}

function matchCCharLiteralLength(line: string, index: number): number {
  const slice = line.slice(index);
  const match =
    /^'(?:[^'\\]|\\(?:[\\'"abfnrtv0?]|x[0-9a-fA-F]{1,4}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|u\{[0-9a-fA-F]+\}|[0-7]{1,3}))'/.exec(
      slice
    );
  return match ? match[0].length : 0;
}

function isRegexStartContext(prevNonSpaceChar: string, prevWord: string): boolean {
  if (!prevNonSpaceChar) return true;
  if ('([\{,;:=!?&|^~+-*%<>'.includes(prevNonSpaceChar)) {
    return true;
  }
  if (
    prevWord === 'return' ||
    prevWord === 'case' ||
    prevWord === 'throw' ||
    prevWord === 'else' ||
    prevWord === 'typeof' ||
    prevWord === 'void' ||
    prevWord === 'delete' ||
    prevWord === 'in' ||
    prevWord === 'of' ||
    prevWord === 'await' ||
    prevWord === 'yield'
  ) {
    return true;
  }
  return false;
}

function countLeadingCloses(trimmed: string): number {
  let count = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '}' || ch === ')' || ch === ']') {
      count += 1;
    } else if (ch === ' ' || ch === '\t') {
      continue;
    } else {
      break;
    }
  }
  return count;
}

function formatBraceCode(
  code: string,
  lang: string,
  indentUnit: string
): string {
  const { lines, hasTrailingNewline } = normalizeLineEndings(code);
  const output: string[] = [];

  const allowCCharLiterals = C_CHAR_LANGUAGES.has(lang);
  const allowPreprocessor = C_PREPROCESSOR_LANGUAGES.has(lang);
  const allowTemplateLiterals = TEMPLATE_LITERAL_LANGUAGES.has(lang);

  let blockDepth = 0;
  let parenDepth = 0;
  let inBlockComment = false;
  let inTemplateLiteral = false;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const rawLine = lines[lineIdx];
    const trimmedRight = rawLine.replace(/[ \t]+$/g, '');
    const trimmed = trimmedRight.trim();

    if (inTemplateLiteral) {
      output.push(rawLine);
      scanBraceLine(trimmedRight, 0);
      continue;
    }

    if (inBlockComment) {
      if (trimmed === '') {
        output.push('');
      } else {
        const commentDepth = Math.max(0, blockDepth + parenDepth);
        const prefix = indentUnit.repeat(commentDepth);
        output.push(
          trimmed.startsWith('*') ? `${prefix} ${trimmed}` : `${prefix}${trimmed}`
        );
      }
      scanBraceLine(trimmed, 0);
      continue;
    }

    if (trimmed === '') {
      output.push('');
      continue;
    }

    if (allowPreprocessor && trimmed.startsWith('#')) {
      output.push(trimmed);
      continue;
    }

    if (
      allowPreprocessor &&
      blockDepth >= 1 &&
      /^(public|private|protected)\s*:/.test(trimmed)
    ) {
      const accessDepth = Math.max(0, blockDepth - 1);
      output.push(`${indentUnit.repeat(accessDepth)}${trimmed}`);
      scanBraceLine(trimmed, 0);
      continue;
    }

    const leadingCloses = countLeadingCloses(trimmed);
    const printDepth = Math.max(0, blockDepth + parenDepth - leadingCloses);
    output.push(`${indentUnit.repeat(printDepth)}${trimmed}`);
    scanBraceLine(trimmed, 0);
  }

  return finalizeLines(output, hasTrailingNewline);

  function scanBraceLine(text: string, startIndex: number): void {
    let i = startIndex;
    let prevNonSpaceChar = '';
    let prevWord = '';

    while (i < text.length) {
      if (inTemplateLiteral) {
        const ch = text[i];
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === '`') {
          inTemplateLiteral = false;
          prevNonSpaceChar = '`';
          prevWord = '';
          i += 1;
          continue;
        }
        i += 1;
        continue;
      }

      if (inBlockComment) {
        if (text[i] === '*' && text[i + 1] === '/') {
          inBlockComment = false;
          i += 2;
          continue;
        }
        i += 1;
        continue;
      }

      const ch = text[i];

      if (ch === ' ' || ch === '\t') {
        i += 1;
        continue;
      }

      if (ch === '/' && text[i + 1] === '/') {
        break;
      }

      if (ch === '/' && text[i + 1] === '*') {
        inBlockComment = true;
        i += 2;
        continue;
      }

      if (
        allowTemplateLiterals &&
        ch === '/' &&
        text[i + 1] !== '/' &&
        text[i + 1] !== '*' &&
        isRegexStartContext(prevNonSpaceChar, prevWord)
      ) {
        i += 1;
        let inCharClass = false;
        while (i < text.length) {
          const rc = text[i];
          if (rc === '\\') {
            i += 2;
            continue;
          }
          if (rc === '[') {
            inCharClass = true;
          } else if (rc === ']' && inCharClass) {
            inCharClass = false;
          } else if (rc === '/' && !inCharClass) {
            i += 1;
            break;
          }
          i += 1;
        }
        prevNonSpaceChar = '/';
        prevWord = '';
        continue;
      }

      if (ch === '"') {
        i += 1;
        while (i < text.length) {
          if (text[i] === '\\') {
            i += 2;
            continue;
          }
          if (text[i] === '"') {
            i += 1;
            break;
          }
          i += 1;
        }
        prevNonSpaceChar = '"';
        prevWord = '';
        continue;
      }

      if (ch === "'") {
        if (allowCCharLiterals) {
          const charLen = matchCCharLiteralLength(text, i);
          if (charLen > 0) {
            i += charLen;
            prevNonSpaceChar = "'";
            prevWord = '';
            continue;
          }
          prevNonSpaceChar = "'";
          prevWord = '';
          i += 1;
          continue;
        } else {
          i += 1;
          while (i < text.length) {
            if (text[i] === '\\') {
              i += 2;
              continue;
            }
            if (text[i] === "'") {
              i += 1;
              break;
            }
            i += 1;
          }
          prevNonSpaceChar = "'";
          prevWord = '';
          continue;
        }
      }

      if (allowTemplateLiterals && ch === '`') {
        inTemplateLiteral = true;
        i += 1;
        continue;
      }

      if (ch === '{') {
        blockDepth += 1;
      } else if (ch === '}') {
        blockDepth = Math.max(0, blockDepth - 1);
      } else if (ch === '(' || ch === '[') {
        parenDepth += 1;
      } else if (ch === ')' || ch === ']') {
        parenDepth = Math.max(0, parenDepth - 1);
      }

      if (/[A-Za-z_$]/.test(ch)) {
        let end = i + 1;
        while (end < text.length && /[A-Za-z0-9_$]/.test(text[end])) {
          end += 1;
        }
        prevWord = text.slice(i, end);
        prevNonSpaceChar = text[end - 1];
        i = end;
        continue;
      }

      prevNonSpaceChar = ch;
      prevWord = '';
      i += 1;
    }
  }
}

interface PythonBlock {
  kind: string;
  rawIndent: number;
  bodyRawIndent: number | null;
  endedByExit: boolean;
}

interface PendingPythonHeader {
  kind: string;
  rawIndent: number;
}

function measureRawIndent(line: string, unitSize: number): number {
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === ' ') {
      count += 1;
    } else if (ch === '\t') {
      count += unitSize;
    } else {
      break;
    }
  }
  return count;
}

function matchingOpenersForPythonContinuation(keyword: string): Set<string> | null {
  switch (keyword) {
    case 'elif':
      return new Set(['if', 'elif']);
    case 'else':
      return new Set(['if', 'elif', 'for', 'async for', 'while', 'try', 'except']);
    case 'except':
      return new Set(['try', 'except']);
    case 'finally':
      return new Set(['try', 'except', 'else']);
    default:
      return null;
  }
}

function findMatchingPythonBlockIndex(
  blocks: PythonBlock[],
  openers: Set<string>,
  rawIndent: number
): number {
  let fallbackIdx = -1;
  for (let i = blocks.length - 1; i >= 0; i--) {
    if (openers.has(blocks[i].kind)) {
      if (fallbackIdx === -1) {
        fallbackIdx = i;
      }
      if (blocks[i].rawIndent <= rawIndent) {
        return i;
      }
    }
  }
  return fallbackIdx;
}

function formatPythonCode(
  code: string,
  unitSize: number,
  indentUnit: string
): string {
  const { lines, hasTrailingNewline } = normalizeLineEndings(code);
  const output: string[] = [];

  const blocks: PythonBlock[] = [];
  let bracketDepth = 0;
  let tripleQuote: '"""' | "'''" | null = null;
  let pendingHeader: PendingPythonHeader | null = null;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const rawLine = lines[lineIdx];
    const trimmedRight = rawLine.replace(/[ \t]+$/g, '');
    const trimmed = trimmedRight.trim();

    if (tripleQuote !== null) {
      output.push(trimmed === '' ? '' : trimmedRight);
      const scan = scanPythonLine(trimmedRight, tripleQuote, bracketDepth);
      tripleQuote = scan.tripleQuote;
      bracketDepth = scan.bracketDepth;
      continue;
    }

    if (trimmed === '') {
      output.push('');
      continue;
    }

    const rawIndent = measureRawIndent(rawLine, unitSize);
    const scan = scanPythonLine(trimmed, null, bracketDepth);
    const codePart = scan.codePart;
    const prevBracketDepth = bracketDepth;
    tripleQuote = scan.tripleQuote;
    bracketDepth = scan.bracketDepth;

    if (prevBracketDepth > 0) {
      const startsWithClosing =
        trimmed.startsWith(')') || trimmed.startsWith(']') || trimmed.startsWith('}');
      const printDepth = startsWithClosing ? blocks.length : blocks.length + 1;
      output.push(`${indentUnit.repeat(printDepth)}${trimmed}`);

      if (bracketDepth === 0 && pendingHeader && codePart.endsWith(':')) {
        blocks.push({
          kind: pendingHeader.kind,
          rawIndent: pendingHeader.rawIndent,
          bodyRawIndent: null,
          endedByExit: false,
        });
        pendingHeader = null;
      } else if (bracketDepth === 0) {
        pendingHeader = null;
      }
      continue;
    }

    const contMatch = /^(elif|else|except|finally)\b/.exec(codePart);
    const isContinuationHeader =
      Boolean(contMatch) && (codePart.endsWith(':') || bracketDepth > 0);

    if (isContinuationHeader && contMatch) {
      const contKeyword = contMatch[1];
      const openers = matchingOpenersForPythonContinuation(contKeyword);
      if (openers) {
        const matchIdx = findMatchingPythonBlockIndex(blocks, openers, rawIndent);
        if (matchIdx >= 0) {
          blocks.length = matchIdx;
        }
      }

      const printDepth = blocks.length;
      output.push(`${indentUnit.repeat(printDepth)}${trimmed}`);

      if (bracketDepth > 0) {
        pendingHeader = { kind: contKeyword, rawIndent };
      } else if (codePart.endsWith(':')) {
        blocks.push({
          kind: contKeyword,
          rawIndent,
          bodyRawIndent: null,
          endedByExit: false,
        });
        pendingHeader = null;
      }
      continue;
    }

    const isMainGuard = /^if\s+__name__\s*==\s*(['"])__main__\1\s*:/.test(codePart);

    while (blocks.length > 0) {
      const top = blocks[blocks.length - 1];
      if (isMainGuard && rawIndent === 0) {
        blocks.pop();
        continue;
      }
      if (top.bodyRawIndent !== null && rawIndent <= top.rawIndent) {
        blocks.pop();
        continue;
      }
      if (top.endedByExit && rawIndent <= (top.bodyRawIndent ?? top.rawIndent)) {
        blocks.pop();
        continue;
      }
      break;
    }

    if (
      blocks.length > 0 &&
      blocks[blocks.length - 1].bodyRawIndent === null &&
      rawIndent > blocks[blocks.length - 1].rawIndent
    ) {
      blocks[blocks.length - 1].bodyRawIndent = rawIndent;
    }

    const printDepth = blocks.length;
    output.push(`${indentUnit.repeat(printDepth)}${trimmed}`);

    if (trimmed.startsWith('@')) {
      continue;
    }

    const openerMatch =
      /^(async\s+(?:def|for|with)|def|class|if|for|while|try|with|match|case)\b/.exec(
        codePart
      );
    const openerKind = openerMatch
      ? openerMatch[1].replace(/\s+/g, ' ')
      : null;

    if (openerKind && bracketDepth > 0) {
      pendingHeader = { kind: openerKind, rawIndent };
      continue;
    }

    if (openerKind && bracketDepth === 0 && codePart.endsWith(':')) {
      blocks.push({
        kind: openerKind,
        rawIndent,
        bodyRawIndent: null,
        endedByExit: false,
      });
      pendingHeader = null;
      continue;
    }

    if (
      bracketDepth === 0 &&
      !codePart.endsWith(':') &&
      /^(return|break|continue|pass|raise)\b/.test(codePart) &&
      blocks.length > 0
    ) {
      blocks[blocks.length - 1].endedByExit = true;
    }
  }

  return finalizeLines(output, hasTrailingNewline);
}

function scanPythonLine(
  text: string,
  initialTripleQuote: '"""' | "'''" | null,
  initialBracketDepth: number
): {
  codePart: string;
  tripleQuote: '"""' | "'''" | null;
  bracketDepth: number;
} {
  let tripleQuote = initialTripleQuote;
  let bracketDepth = initialBracketDepth;
  let commentIndex = -1;
  let i = 0;

  while (i < text.length) {
    if (tripleQuote !== null) {
      if (text[i] === '\\') {
        i += 2;
        continue;
      }
      if (text.startsWith(tripleQuote, i)) {
        i += 3;
        tripleQuote = null;
        continue;
      }
      i += 1;
      continue;
    }

    const ch = text[i];

    if (ch === '#') {
      commentIndex = i;
      break;
    }

    if (text.startsWith('"""', i)) {
      tripleQuote = '"""';
      i += 3;
      continue;
    }

    if (text.startsWith("'''", i)) {
      tripleQuote = "'''";
      i += 3;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < text.length) {
        if (text[i] === '\\') {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    if (ch === '(' || ch === '[' || ch === '{') {
      bracketDepth += 1;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      bracketDepth = Math.max(0, bracketDepth - 1);
    }

    i += 1;
  }

  const codePart = (commentIndex >= 0 ? text.slice(0, commentIndex) : text).trim();
  return {
    codePart,
    tripleQuote,
    bracketDepth,
  };
}

type SqlTokenType =
  | 'word'
  | 'number'
  | 'string'
  | 'ident'
  | 'line_comment'
  | 'block_comment'
  | 'punct'
  | 'op';

interface SqlToken {
  type: SqlTokenType;
  value: string;
}

const SQL_KEYWORDS = new Set([
  'SELECT',
  'DISTINCT',
  'ALL',
  'FROM',
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'IN',
  'IS',
  'NULL',
  'TRUE',
  'FALSE',
  'AS',
  'ON',
  'USING',
  'JOIN',
  'INNER',
  'LEFT',
  'RIGHT',
  'FULL',
  'OUTER',
  'CROSS',
  'NATURAL',
  'GROUP',
  'BY',
  'HAVING',
  'ORDER',
  'ASC',
  'DESC',
  'LIMIT',
  'OFFSET',
  'UNION',
  'INTERSECT',
  'EXCEPT',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'ALTER',
  'DROP',
  'TABLE',
  'INDEX',
  'VIEW',
  'DATABASE',
  'SCHEMA',
  'IF',
  'EXISTS',
  'WITH',
  'RECURSIVE',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'LIKE',
  'ILIKE',
  'BETWEEN',
  'PRIMARY',
  'KEY',
  'FOREIGN',
  'REFERENCES',
  'UNIQUE',
  'CHECK',
  'DEFAULT',
  'CONSTRAINT',
  'CASCADE',
  'RESTRICT',
  'RETURNING',
  'INT',
  'INTEGER',
  'BIGINT',
  'SMALLINT',
  'VARCHAR',
  'CHAR',
  'TEXT',
  'BOOLEAN',
  'BOOL',
  'FLOAT',
  'DOUBLE',
  'DECIMAL',
  'NUMERIC',
  'DATE',
  'TIMESTAMP',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'COALESCE',
  'AUTOINCREMENT',
  'AUTO_INCREMENT',
  'ADD',
  'COLUMN',
]);

const SQL_BASE_CLAUSES_3: string[] = [];
const SQL_BASE_CLAUSES_2 = new Set([
  'GROUP BY',
  'ORDER BY',
  'UNION ALL',
  'INSERT INTO',
  'DELETE FROM',
  'CREATE TABLE',
  'ALTER TABLE',
  'DROP TABLE',
]);
const SQL_BASE_CLAUSES_1 = new Set([
  'SELECT',
  'FROM',
  'WHERE',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'UNION',
  'VALUES',
  'UPDATE',
  'SET',
  'WITH',
]);

const SQL_INDENT_CLAUSES_3 = new Set([
  'LEFT OUTER JOIN',
  'RIGHT OUTER JOIN',
  'FULL OUTER JOIN',
]);
const SQL_INDENT_CLAUSES_2 = new Set([
  'INNER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'FULL JOIN',
  'CROSS JOIN',
]);
const SQL_INDENT_CLAUSES_1 = new Set(['AND', 'OR', 'ON', 'JOIN']);

function tokenizeSql(code: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  let i = 0;

  while (i < code.length) {
    const ch = code[i];

    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i += 1;
      continue;
    }

    if (ch === '-' && code[i + 1] === '-') {
      const start = i;
      i += 2;
      while (i < code.length && code[i] !== '\n' && code[i] !== '\r') {
        i += 1;
      }
      tokens.push({ type: 'line_comment', value: code.slice(start, i) });
      continue;
    }

    if (ch === '/' && code[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < code.length) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2;
          break;
        }
        i += 1;
      }
      tokens.push({ type: 'block_comment', value: code.slice(start, i) });
      continue;
    }

    if (ch === "'") {
      const start = i;
      i += 1;
      while (i < code.length) {
        if (code[i] === "'") {
          if (code[i + 1] === "'") {
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({ type: 'string', value: code.slice(start, i) });
      continue;
    }

    if (ch === '"' || ch === '`') {
      const quote = ch;
      const start = i;
      i += 1;
      while (i < code.length) {
        if (code[i] === quote) {
          if (code[i + 1] === quote) {
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({ type: 'ident', value: code.slice(start, i) });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < code.length && /[A-Za-z0-9_$]/.test(code[i])) {
        i += 1;
      }
      const raw = code.slice(start, i);
      const upper = raw.toUpperCase();
      tokens.push({
        type: 'word',
        value: SQL_KEYWORDS.has(upper) ? upper : raw,
      });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < code.length && /[0-9.]/.test(code[i])) {
        i += 1;
      }
      tokens.push({ type: 'number', value: code.slice(start, i) });
      continue;
    }

    if ('(),;.'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i += 1;
      continue;
    }

    const two = code.slice(i, i + 2);
    if (
      two === '!=' ||
      two === '<>' ||
      two === '<=' ||
      two === '>=' ||
      two === '||'
    ) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    tokens.push({ type: 'op', value: ch });
    i += 1;
  }

  return tokens;
}

function isSqlPunct(tok: SqlToken | undefined, ch: string): boolean {
  return Boolean(tok && tok.type === 'punct' && tok.value === ch);
}

function shouldSpaceBeforeOpenParen(prev: SqlToken | null): boolean {
  if (!prev) return false;
  if (prev.type === 'op') return true;
  if (isSqlPunct(prev, ',')) return true;
  if (prev.type === 'word') {
    const u = prev.value.toUpperCase();
    if (
      u === 'VALUES' ||
      u === 'IN' ||
      u === 'AND' ||
      u === 'OR' ||
      u === 'ON' ||
      u === 'WHERE' ||
      u === 'AS' ||
      u === 'SET' ||
      u === 'EXISTS'
    ) {
      return true;
    }
    return false;
  }
  return false;
}

function formatSqlCode(code: string, indentUnit: string): string {
  const hasTrailingNewline = code.replace(/\r\n?/g, '\n').endsWith('\n');
  const tokens = tokenizeSql(code);
  if (tokens.length === 0) {
    return hasTrailingNewline ? '\n' : '';
  }

  const statements: { tokens: SqlToken[]; hasSemicolon: boolean }[] = [];
  let current: SqlToken[] = [];
  for (const tok of tokens) {
    if (isSqlPunct(tok, ';')) {
      statements.push({ tokens: current, hasSemicolon: true });
      current = [];
    } else {
      current.push(tok);
    }
  }
  if (current.length > 0) {
    statements.push({ tokens: current, hasSemicolon: false });
  }

  const formattedStatements: string[] = [];

  for (const stmt of statements) {
    const formatted = formatSingleSqlStatement(
      stmt.tokens,
      stmt.hasSemicolon,
      indentUnit
    );
    if (formatted) {
      formattedStatements.push(formatted);
    }
  }

  const joined = formattedStatements.join('\n\n');
  return joined + (hasTrailingNewline && joined ? '\n' : '');
}

function formatSingleSqlStatement(
  tokens: SqlToken[],
  hasSemicolon: boolean,
  indentUnit: string
): string {
  if (tokens.length === 0) {
    return hasSemicolon ? ';' : '';
  }

  const lines: string[] = [];
  let currentLine = '';
  let currentIndent = 0;
  let lastToken: SqlToken | null = null;
  let parenDepth = 0;
  const expandedParenStack: boolean[] = [];
  let inCreateTableHeader = false;
  let inInsertHeader = false;
  let justSawValues = false;

  const flushLine = () => {
    const trimmed = currentLine.trimEnd();
    if (trimmed !== '') {
      lines.push(trimmed);
    }
    currentLine = '';
  };

  const startLine = (indent: number, text = '') => {
    flushLine();
    currentIndent = Math.max(0, indent);
    currentLine = `${indentUnit.repeat(currentIndent)}${text}`;
  };

  const appendToken = (tok: SqlToken, forceSpaceBefore?: boolean) => {
    if (currentLine === '') {
      currentLine = `${indentUnit.repeat(currentIndent)}${tok.value}`;
      lastToken = tok;
      return;
    }

    const noSpace =
      isSqlPunct(tok, ',') ||
      isSqlPunct(tok, ')') ||
      isSqlPunct(tok, '.') ||
      isSqlPunct(lastToken ?? undefined, '(') ||
      isSqlPunct(lastToken ?? undefined, '.') ||
      (isSqlPunct(tok, '(') && !shouldSpaceBeforeOpenParen(lastToken));

    const needsSpace = forceSpaceBefore === true || (!noSpace && forceSpaceBefore !== false);
    currentLine += (needsSpace ? ' ' : '') + tok.value;
    lastToken = tok;
  };

  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];

    if (tok.type === 'line_comment' || tok.type === 'block_comment') {
      if (currentLine.trim() === '') {
        startLine(currentIndent, tok.value);
        flushLine();
        lastToken = null;
      } else {
        appendToken(tok, true);
        if (tok.type === 'line_comment') {
          flushLine();
          lastToken = null;
        }
      }
      i += 1;
      continue;
    }

    if (parenDepth === 0 && tok.type === 'word') {
      const w1 = tok.value;
      const t2 = tokens[i + 1];
      const t3 = tokens[i + 2];
      const w2 = t2?.type === 'word' ? `${w1} ${t2.value}` : '';
      const w3 =
        t2?.type === 'word' && t3?.type === 'word'
          ? `${w1} ${t2.value} ${t3.value}`
          : '';

      if (w3 && (SQL_BASE_CLAUSES_3.includes(w3) || SQL_INDENT_CLAUSES_3.has(w3))) {
        const isBase = SQL_BASE_CLAUSES_3.includes(w3);
        const clauseIndent = isBase ? 0 : 1;
        if (currentLine.trim() !== '') {
          startLine(clauseIndent, w3);
        } else {
          currentIndent = clauseIndent;
          currentLine = `${indentUnit.repeat(clauseIndent)}${w3}`;
        }
        lastToken = t3;
        i += 3;
        continue;
      }

      if (w2 && (SQL_BASE_CLAUSES_2.has(w2) || SQL_INDENT_CLAUSES_2.has(w2))) {
        const isBase = SQL_BASE_CLAUSES_2.has(w2);
        const clauseIndent = isBase ? 0 : 1;
        if (w2 === 'CREATE TABLE') {
          inCreateTableHeader = true;
          inInsertHeader = false;
          justSawValues = false;
        } else if (w2 === 'INSERT INTO') {
          inInsertHeader = true;
          inCreateTableHeader = false;
          justSawValues = false;
        } else {
          inCreateTableHeader = false;
          inInsertHeader = false;
          justSawValues = false;
        }

        if (currentLine.trim() !== '') {
          startLine(clauseIndent, w2);
        } else {
          currentIndent = clauseIndent;
          currentLine = `${indentUnit.repeat(clauseIndent)}${w2}`;
        }
        lastToken = t2;
        i += 2;
        continue;
      }

      if (SQL_BASE_CLAUSES_1.has(w1) || SQL_INDENT_CLAUSES_1.has(w1)) {
        const isBase = SQL_BASE_CLAUSES_1.has(w1);
        const clauseIndent = isBase ? 0 : 1;
        inCreateTableHeader = false;
        inInsertHeader = false;
        justSawValues = w1 === 'VALUES';

        if (currentLine.trim() !== '') {
          startLine(clauseIndent, w1);
        } else {
          currentIndent = clauseIndent;
          currentLine = `${indentUnit.repeat(clauseIndent)}${w1}`;
        }
        lastToken = tok;
        i += 1;
        continue;
      }
    }

    if (isSqlPunct(tok, '(')) {
      const shouldExpand =
        parenDepth === 0 && (inCreateTableHeader || inInsertHeader || justSawValues);
      if (shouldExpand) {
        const forceSpace =
          inCreateTableHeader || inInsertHeader || justSawValues ? true : undefined;
        appendToken(tok, forceSpace);
        parenDepth += 1;
        expandedParenStack.push(true);
        inCreateTableHeader = false;
        inInsertHeader = false;
        justSawValues = false;
        startLine(parenDepth);
        lastToken = null;
      } else {
        appendToken(tok);
        parenDepth += 1;
        expandedParenStack.push(false);
      }
      i += 1;
      continue;
    }

    if (isSqlPunct(tok, ')')) {
      const wasExpanded = expandedParenStack.pop() ?? false;
      parenDepth = Math.max(0, parenDepth - 1);
      if (wasExpanded) {
        startLine(parenDepth, ')');
        lastToken = tok;
      } else {
        appendToken(tok);
      }
      i += 1;
      continue;
    }

    if (
      isSqlPunct(tok, ',') &&
      expandedParenStack.length > 0 &&
      expandedParenStack[expandedParenStack.length - 1]
    ) {
      appendToken(tok);
      startLine(parenDepth);
      lastToken = null;
      i += 1;
      continue;
    }

    appendToken(tok);
    i += 1;
  }

  if (hasSemicolon) {
    if (currentLine.trim() === '') {
      lines.push(';');
    } else {
      currentLine += ';';
      flushLine();
    }
  } else {
    flushLine();
  }

  return lines.join('\n');
}
