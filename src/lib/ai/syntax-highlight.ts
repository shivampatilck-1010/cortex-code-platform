/**
 * Lightweight, zero-dependency tokenizer for syntax-highlighting generated code blocks
 * inside the local AI Assistant panel (supports Python, JS/TS, C/C++, Rust, Go, Java, SQL, etc.).
 */

export type SyntaxTokenType =
  | 'comment'
  | 'string'
  | 'keyword'
  | 'number'
  | 'plain';

export interface SyntaxToken {
  type: SyntaxTokenType;
  value: string;
}

const KEYWORDS = new Set([
  'abstract', 'and', 'as', 'async', 'await', 'bool', 'boolean', 'break', 'case',
  'catch', 'char', 'class', 'const', 'continue', 'def', 'default', 'defer', 'del',
  'delete', 'do', 'double', 'elif', 'else', 'enum', 'except', 'export', 'extends',
  'false', 'False', 'finally', 'float', 'fn', 'for', 'from', 'func', 'function',
  'go', 'if', 'impl', 'import', 'in', 'int', 'interface', 'is', 'lambda', 'let',
  'long', 'loop', 'match', 'mod', 'mut', 'new', 'nil', 'None', 'not', 'null',
  'or', 'package', 'pass', 'private', 'protected', 'pub', 'public', 'raise',
  'return', 'self', 'short', 'signed', 'sizeof', 'static', 'struct', 'super',
  'switch', 'template', 'this', 'throw', 'true', 'True', 'try', 'type', 'typedef',
  'typeof', 'undefined', 'union', 'unsigned', 'use', 'using', 'var', 'virtual',
  'void', 'volatile', 'while', 'with', 'yield',
  // SQL keywords
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'JOIN', 'LEFT', 'RIGHT',
  'INNER', 'ON', 'GROUP', 'BY', 'ORDER', 'LIMIT', 'AS', 'AND', 'OR', 'NOT',
]);

const TOKEN_REGEX =
  /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

export function tokenizeCode(code: string): SyntaxToken[] {
  if (!code) return [];
  const tokens: SyntaxToken[] = [];
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_REGEX.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', value: code.slice(lastIndex, match.index) });
    }
    const val = match[0];
    if (val.startsWith('//') || val.startsWith('#') || val.startsWith('/*')) {
      tokens.push({ type: 'comment', value: val });
    } else if (
      val.startsWith('"') ||
      val.startsWith("'") ||
      val.startsWith('`')
    ) {
      tokens.push({ type: 'string', value: val });
    } else if (/^\d/.test(val)) {
      tokens.push({ type: 'number', value: val });
    } else if (KEYWORDS.has(val)) {
      tokens.push({ type: 'keyword', value: val });
    } else {
      tokens.push({ type: 'plain', value: val });
    }
    lastIndex = match.index + val.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ type: 'plain', value: code.slice(lastIndex) });
  }

  return tokens;
}
