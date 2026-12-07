/**
 * Cortex Universal Live Code Visualization Engine
 * Deterministic Browser/Edge-Safe C and C++ Runtime Tracer
 *
 * Simulates C/C++ execution line-by-line with:
 * - Stack (0x1000+) and Heap (0x2000+) memory addresses
 * - Pointers, C++ references, new/delete, malloc/free, dereference mutations
 * - Null, dangling, uninitialized pointer, double-free, and leak warnings
 * - Struct/class definitions, single inheritance, virtual/override/= 0, vtables, vptr
 * - Live virtual vs static dispatch tracing
 * - Control flow (main, if/else, for, while, do-while, recursion, cin/scanf, cout/printf)
 * - Live StructureHint extraction (pointer_memory, vtable, recursion, linked_list, tree, graph)
 */

import {
  TraceSession,
  TraceEvent,
  TracingCapabilities,
  CallStackFrame,
  StructureHint,
  VisualizationEventType,
} from './types';

const MAX_EVENTS = 1000;
const MAX_CALL_DEPTH = 64;

export const CPP_TRACER_CAPABILITIES: TracingCapabilities = {
  sourceLineTracing: true,
  variableInspection: true,
  callStackTracing: true,
  objectCollectionInspection: true,
  exceptionTracing: true,
  stepNavigation: true,
  reverseNavigation: true,
  asyncTaskTracing: false,
  concurrencyTracing: false,
  knownLimitations: [
    'Runs a deterministic browser/Edge-safe C/C++ subset interpreter; external system headers and templates beyond standard I/O and basic containers are simulated.',
    'Execution is capped at 1000 trace events and call depth 64 to guarantee responsiveness.',
  ],
  verificationStatus: 'verified',
};

// ============================================================================
// Lexer
// ============================================================================

type TokenType =
  | 'ident'
  | 'number'
  | 'string'
  | 'char'
  | 'op'
  | 'punct'
  | 'eof';

interface Token {
  type: TokenType;
  value: string;
  line: number;
}

const MULTI_CHAR_OPS = [
  '<<=', '>>=', '->', '::', '<<', '>>', '++', '--',
  '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=',
];

function tokenize(source: string): { tokens: Token[]; macros: Record<string, string> } {
  const macros: Record<string, string> = {};
  const lines = source.split(/\r?\n/);
  const cleanedLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('#define ')) {
      const rest = trimmed.slice(8).trim();
      const spaceIdx = rest.search(/\s/);
      if (spaceIdx !== -1) {
        const name = rest.slice(0, spaceIdx).trim();
        const val = rest.slice(spaceIdx).trim();
        if (!name.includes('(')) {
          macros[name] = val;
        }
      }
      cleanedLines.push('');
    } else if (trimmed.startsWith('#')) {
      cleanedLines.push('');
    } else {
      cleanedLines.push(lines[i]);
    }
  }

  const code = cleanedLines.join('\n');
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;

  while (i < code.length) {
    const ch = code[i];

    if (ch === '\n') {
      line++;
      i++;
      continue;
    }

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Line comment
    if (ch === '/' && code[i + 1] === '/') {
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }

    // Block comment
    if (ch === '/' && code[i + 1] === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') line++;
        i++;
      }
      i += 2;
      continue;
    }

    // String literal
    if (ch === '"') {
      let str = '';
      const startLine = line;
      i++;
      while (i < code.length && code[i] !== '"') {
        if (code[i] === '\\' && i + 1 < code.length) {
          const esc = code[i + 1];
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else if (esc === 'r') str += '\r';
          else if (esc === '0') str += '\0';
          else str += esc;
          i += 2;
        } else {
          if (code[i] === '\n') line++;
          str += code[i];
          i++;
        }
      }
      i++; // closing quote
      tokens.push({ type: 'string', value: str, line: startLine });
      continue;
    }

    // Char literal
    if (ch === "'") {
      let c = '';
      const startLine = line;
      i++;
      if (code[i] === '\\' && i + 1 < code.length) {
        const esc = code[i + 1];
        c = esc === 'n' ? '\n' : esc === 't' ? '\t' : esc === '0' ? '\0' : esc;
        i += 2;
      } else if (i < code.length) {
        c = code[i];
        i++;
      }
      if (code[i] === "'") i++;
      tokens.push({ type: 'char', value: c, line: startLine });
      continue;
    }

    // Number (hex or decimal/float)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(code[i + 1] || ''))) {
      let num = '';
      const startLine = line;
      if (ch === '0' && (code[i + 1] === 'x' || code[i + 1] === 'X')) {
        num = code.slice(i, i + 2);
        i += 2;
        while (i < code.length && /[0-9a-fA-F]/.test(code[i])) {
          num += code[i++];
        }
      } else {
        while (i < code.length && /[0-9.]/.test(code[i])) {
          num += code[i++];
        }
        if (code[i] === 'f' || code[i] === 'F' || code[i] === 'l' || code[i] === 'L') {
          i++;
        }
      }
      tokens.push({ type: 'number', value: num, line: startLine });
      continue;
    }

    // Identifier
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      const startLine = line;
      while (i < code.length && /[a-zA-Z0-9_]/.test(code[i])) {
        ident += code[i++];
      }
      if (macros[ident] !== undefined) {
        const macroParts = macros[ident].split(/\s+/).filter(Boolean);
        for (const part of macroParts) {
          if (/^-?[0-9]+(\.[0-9]+)?$/.test(part)) {
            tokens.push({ type: 'number', value: part, line: startLine });
          } else if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part)) {
            tokens.push({ type: 'ident', value: part, line: startLine });
          }
        }
      } else {
        tokens.push({ type: 'ident', value: ident, line: startLine });
      }
      continue;
    }

    // Multi-char operators
    const three = code.slice(i, i + 3);
    if (MULTI_CHAR_OPS.includes(three)) {
      tokens.push({ type: 'op', value: three, line });
      i += 3;
      continue;
    }
    const two = code.slice(i, i + 2);
    if (MULTI_CHAR_OPS.includes(two)) {
      tokens.push({ type: 'op', value: two, line });
      i += 2;
      continue;
    }

    // Punctuation & single-char operators
    if ('(){}[];,:?'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch, line });
      i++;
      continue;
    }

    if ('+-*/%=<>!&|.~'.includes(ch)) {
      tokens.push({ type: 'op', value: ch, line });
      i++;
      continue;
    }

    i++;
  }

  tokens.push({ type: 'eof', value: '', line });
  return { tokens, macros };
}

// ============================================================================
// AST Definitions
// ============================================================================

interface TypeSpec {
  base: string;
  pointerDepth: number;
  isReference: boolean;
  isConst: boolean;
  arraySize?: number;
}

interface ParamDef {
  type: TypeSpec;
  name: string;
}

interface FieldDef {
  type: TypeSpec;
  name: string;
  defaultValue?: Expr;
  line: number;
}

interface MethodDef {
  name: string;
  returnType: TypeSpec;
  params: ParamDef[];
  isVirtual: boolean;
  isOverride: boolean;
  isPureVirtual: boolean;
  isConstructor: boolean;
  isDestructor: boolean;
  body: BlockStmt | null;
  initList?: Array<{ field: string; args: Expr[] }>;
  line: number;
}

interface ClassDef {
  name: string;
  baseClass?: string;
  fields: FieldDef[];
  methods: MethodDef[];
  line: number;
}

interface FunctionDef {
  name: string;
  returnType: TypeSpec;
  params: ParamDef[];
  body: BlockStmt;
  line: number;
}

type Stmt =
  | BlockStmt
  | VarDeclStmt
  | ExprStmt
  | IfStmt
  | WhileStmt
  | DoWhileStmt
  | ForStmt
  | ReturnStmt
  | BreakStmt
  | ContinueStmt
  | DeleteStmt;

interface BlockStmt {
  kind: 'block';
  stmts: Stmt[];
  line: number;
}

interface VarDeclItem {
  name: string;
  type: TypeSpec;
  init?: Expr;
  initList?: Expr[];
  ctorArgs?: Expr[];
}

interface VarDeclStmt {
  kind: 'var_decl';
  items: VarDeclItem[];
  line: number;
}

interface ExprStmt {
  kind: 'expr';
  expr: Expr;
  line: number;
}

interface IfStmt {
  kind: 'if';
  cond: Expr;
  thenBranch: Stmt;
  elseBranch?: Stmt;
  line: number;
}

interface WhileStmt {
  kind: 'while';
  cond: Expr;
  body: Stmt;
  line: number;
}

interface DoWhileStmt {
  kind: 'do_while';
  body: Stmt;
  cond: Expr;
  line: number;
}

interface ForStmt {
  kind: 'for';
  init?: Stmt;
  cond?: Expr;
  update?: Expr;
  body: Stmt;
  line: number;
}

interface ReturnStmt {
  kind: 'return';
  value?: Expr;
  line: number;
}

interface BreakStmt {
  kind: 'break';
  line: number;
}

interface ContinueStmt {
  kind: 'continue';
  line: number;
}

interface DeleteStmt {
  kind: 'delete';
  target: Expr;
  isArray: boolean;
  line: number;
}

type Expr =
  | { kind: 'literal'; value: number | string | boolean | null; litType: 'int' | 'double' | 'string' | 'char' | 'bool' | 'null'; line: number }
  | { kind: 'ident'; name: string; line: number }
  | { kind: 'this'; line: number }
  | { kind: 'unary'; op: string; expr: Expr; isPostfix?: boolean; line: number }
  | { kind: 'binary'; op: string; left: Expr; right: Expr; line: number }
  | { kind: 'ternary'; cond: Expr; thenExpr: Expr; elseExpr: Expr; line: number }
  | { kind: 'call'; callee: Expr; args: Expr[]; line: number }
  | { kind: 'member'; object: Expr; property: string; isArrow: boolean; line: number }
  | { kind: 'index'; object: Expr; index: Expr; line: number }
  | { kind: 'new'; type: TypeSpec; args: Expr[]; isArray: boolean; arraySize?: Expr; line: number }
  | { kind: 'cast'; type: TypeSpec; expr: Expr; line: number }
  | { kind: 'sizeof'; typeName: string; line: number }
  | { kind: 'init_list'; elements: Expr[]; line: number };

interface ProgramAST {
  classes: Record<string, ClassDef>;
  functions: Record<string, FunctionDef>;
  globals: VarDeclStmt[];
}

// ============================================================================
// Parser
// ============================================================================

const BASE_TYPE_KEYWORDS = new Set([
  'void', 'int', 'long', 'short', 'char', 'float', 'double', 'bool',
  'size_t', 'auto', 'unsigned', 'signed', 'string', 'vector',
]);

class Parser {
  private pos = 0;
  private tokens: Token[];
  private knownTypes = new Set<string>(BASE_TYPE_KEYWORDS);

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private advance(): Token {
    const t = this.peek();
    if (t.type !== 'eof') this.pos++;
    return t;
  }

  private match(value: string): boolean {
    if (this.peek().value === value) {
      this.advance();
      return true;
    }
    return false;
  }

  private expect(value: string): Token {
    if (this.peek().value === value) {
      return this.advance();
    }
    throw new Error(`Expected '${value}' near '${this.peek().value}' on line ${this.peek().line}`);
  }

  private skipAttributes(): void {
    while (this.peek().value === '[' && this.peek(1).value === '[') {
      this.advance();
      this.advance();
      let depth = 2;
      while (this.peek().type !== 'eof' && depth > 0) {
        const tok = this.advance();
        if (tok.value === '[') depth++;
        else if (tok.value === ']') depth--;
      }
    }
  }

  private skipAngleClause(): void {
    if (this.peek().value !== '<') return;
    this.advance();
    let depth = 1;
    while (this.peek().type !== 'eof' && depth > 0) {
      const tok = this.advance();
      if (tok.value === '<') depth++;
      else if (tok.value === '>>') depth -= 2;
      else if (tok.value === '>') depth--;
    }
  }

  private skipBalancedBraces(): void {
    if (this.peek().value !== '{') return;
    this.advance();
    let depth = 1;
    while (this.peek().type !== 'eof' && depth > 0) {
      const tok = this.advance();
      if (tok.value === '{') depth++;
      else if (tok.value === '}') depth--;
    }
  }

  private isTypeStart(offset = 0): boolean {
    const t = this.peek(offset);
    if (t.type !== 'ident') return false;
    if (
      t.value === 'const' ||
      t.value === 'struct' ||
      t.value === 'class' ||
      t.value === 'virtual' ||
      t.value === 'inline' ||
      t.value === 'static' ||
      t.value === 'constexpr'
    ) {
      return true;
    }
    if (t.value === 'std' && this.peek(offset + 1).value === '::') {
      return this.knownTypes.has(this.peek(offset + 2).value) || this.peek(offset + 2).value === 'vector';
    }
    if (this.knownTypes.has(t.value)) return true;
    return false;
  }

  private parseType(): TypeSpec {
    this.skipAttributes();
    let isConst = false;
    while (true) {
      const v = this.peek().value;
      if (v === 'const' || v === 'inline' || v === 'static' || v === 'constexpr') {
        if (v === 'const') isConst = true;
        this.advance();
      } else if (v === 'unsigned' || v === 'signed') {
        const nextVal = this.peek(1).value;
        if (['int', 'long', 'short', 'char', 'unsigned', 'signed', 'const'].includes(nextVal)) {
          this.advance();
        } else {
          break;
        }
      } else {
        break;
      }
    }
    if (this.peek().value === 'struct' || this.peek().value === 'class') {
      this.advance();
    }
    if (this.peek().value === 'std' && this.peek(1).value === '::') {
      this.advance();
      this.advance();
    }
    let base = this.advance().value;
    if (base === 'long' && this.peek().value === 'long') {
      this.advance();
      base = 'long long';
    }
    // Skip template args like vector<int> or vector<vector<int>>
    if (this.peek().value === '<') {
      let depth = 1;
      this.advance();
      let inner = '';
      while (this.peek().type !== 'eof' && depth > 0) {
        const tok = this.advance();
        if (tok.value === '<') {
          depth++;
          inner += '<';
        } else if (tok.value === '>>') {
          depth -= 2;
          if (depth > 0) inner += '>>';
          else if (depth === 0) inner += '>';
        } else if (tok.value === '>') {
          depth--;
          if (depth > 0) inner += '>';
        } else {
          inner += tok.value;
        }
      }
      base = `${base}<${inner}>`;
    }

    let pointerDepth = 0;
    let isReference = false;
    while (this.peek().value === '*' || this.peek().value === '&' || this.peek().value === 'const') {
      const v = this.advance().value;
      if (v === '*') pointerDepth++;
      else if (v === '&') isReference = true;
    }

    return { base, pointerDepth, isReference, isConst };
  }

  parseProgram(): ProgramAST {
    const ast: ProgramAST = { classes: {}, functions: {}, globals: [] };

    while (this.peek().type !== 'eof') {
      this.skipAttributes();
      const tokVal = this.peek().value;

      if (tokVal === ';' || tokVal === '}') {
        this.advance();
        continue;
      }

      if (tokVal === 'using') {
        if (this.peek(1).type === 'ident' && this.peek(2).value === '=') {
          this.knownTypes.add(this.peek(1).value);
        }
        while (this.peek().type !== 'eof' && this.peek().value !== ';') this.advance();
        this.match(';');
        continue;
      }

      if (tokVal === 'typedef') {
        this.advance();
        let lastIdent = '';
        while (this.peek().type !== 'eof' && this.peek().value !== ';') {
          if (this.peek().value === '{') {
            this.skipBalancedBraces();
          } else {
            const t = this.advance();
            if (t.type === 'ident') lastIdent = t.value;
          }
        }
        if (lastIdent) this.knownTypes.add(lastIdent);
        this.match(';');
        continue;
      }

      if (tokVal === 'template') {
        this.advance();
        this.skipAngleClause();
        continue;
      }

      if (tokVal === 'extern') {
        this.advance();
        if (this.peek().type === 'string') this.advance();
        if (this.peek().value === '{') this.advance();
        continue;
      }

      if (tokVal === 'namespace') {
        this.advance();
        if (this.peek().type === 'ident') this.advance();
        if (this.peek().value === '{') this.advance();
        continue;
      }

      if (tokVal === 'enum') {
        this.advance();
        if (this.peek().value === 'class' || this.peek().value === 'struct') this.advance();
        if (this.peek().type === 'ident') this.knownTypes.add(this.advance().value);
        this.skipBalancedBraces();
        this.match(';');
        continue;
      }

      if ((tokVal === 'struct' || tokVal === 'class') &&
          this.peek(1).type === 'ident' &&
          (this.peek(2).value === '{' || this.peek(2).value === ':')) {
        const cls = this.parseClassDef();
        ast.classes[cls.name] = cls;
        continue;
      }

      if (this.isTypeStart()) {
        const savedPos = this.pos;
        try {
          let type = this.parseType();
          if (this.peek().type === 'ident') {
            const name = this.advance().value;
            if (this.peek().value === '(') {
              const params = this.parseParamList();
              while (['const', 'noexcept', 'override', 'final'].includes(this.peek().value)) {
                const qual = this.advance().value;
                if (qual === 'noexcept' && this.peek().value === '(') {
                  this.advance();
                  while (this.peek().type !== 'eof' && this.peek().value !== ')') this.advance();
                  this.match(')');
                }
              }
              if (this.match('->')) {
                type = this.parseType();
              }
              this.skipAttributes();
              if (this.peek().value === ';') {
                // Forward declaration
                this.advance();
                continue;
              }
              const body = this.parseBlock();
              ast.functions[name] = {
                name,
                returnType: type,
                params,
                body,
                line: body.line,
              };
              continue;
            }
          }
          this.pos = savedPos;
          const decl = this.parseVarDecl();
          ast.globals.push(decl);
          continue;
        } catch {
          this.pos = savedPos + 1;
          while (this.peek().type !== 'eof' && this.peek().value !== ';' && this.peek().value !== '}') {
            if (this.peek().value === '{') this.skipBalancedBraces();
            else this.advance();
          }
          this.match(';');
          continue;
        }
      }

      // Skip unrecognized top-level token or balanced block safely
      if (this.peek().value === '{') {
        this.skipBalancedBraces();
      } else {
        this.advance();
      }
    }

    return ast;
  }

  private parseClassDef(): ClassDef {
    const startLine = this.peek().line;
    this.advance(); // struct | class
    const name = this.advance().value;
    this.knownTypes.add(name);

    let baseClass: string | undefined;
    if (this.match(':')) {
      if (this.peek().value === 'public' || this.peek().value === 'private' || this.peek().value === 'protected') {
        this.advance();
      }
      baseClass = this.advance().value;
    }

    this.expect('{');
    const fields: FieldDef[] = [];
    const methods: MethodDef[] = [];

    while (this.peek().type !== 'eof' && this.peek().value !== '}') {
      if (this.peek().value === 'public' || this.peek().value === 'private' || this.peek().value === 'protected') {
        this.advance();
        this.match(':');
        continue;
      }
      if (this.peek().value === ';') {
        this.advance();
        continue;
      }

      const memberLine = this.peek().line;
      let isVirtual = false;
      if (this.match('virtual')) isVirtual = true;

      // Destructor ~Name()
      if (this.peek().value === '~' && this.peek(1).value === name) {
        this.advance();
        this.advance();
        const params = this.parseParamList();
        let body: BlockStmt | null = null;
        if (this.match(';')) {
          body = null;
        } else {
          body = this.parseBlock();
        }
        methods.push({
          name: `~${name}`,
          returnType: { base: 'void', pointerDepth: 0, isReference: false, isConst: false },
          params,
          isVirtual,
          isOverride: false,
          isPureVirtual: false,
          isConstructor: false,
          isDestructor: true,
          body,
          line: memberLine,
        });
        continue;
      }

      // Constructor Name(...)
      if (this.peek().value === name && this.peek(1).value === '(') {
        this.advance();
        const params = this.parseParamList();
        const initList: Array<{ field: string; args: Expr[] }> = [];
        if (this.match(':')) {
          while (this.peek().type !== 'eof' && this.peek().value !== '{') {
            const fieldName = this.advance().value;
            this.expect('(');
            const args: Expr[] = [];
            while (this.peek().type !== 'eof' && this.peek().value !== ')') {
              args.push(this.parseExpr());
              if (!this.match(',')) break;
            }
            this.expect(')');
            initList.push({ field: fieldName, args });
            if (!this.match(',')) break;
          }
        }
        const body = this.match(';') ? null : this.parseBlock();
        methods.push({
          name,
          returnType: { base: 'void', pointerDepth: 0, isReference: false, isConst: false },
          params,
          isVirtual: false,
          isOverride: false,
          isPureVirtual: false,
          isConstructor: true,
          isDestructor: false,
          body,
          initList,
          line: memberLine,
        });
        continue;
      }

      const memberType = this.parseType();
      const memberName = this.advance().value;

      if (this.peek().value === '(') {
        const params = this.parseParamList();
        let isOverride = false;
        let isPureVirtual = false;
        if (this.match('const')) {
          // ignore const qualifier
        }
        if (this.match('override')) {
          isOverride = true;
        }
        if (this.match('=')) {
          if (this.peek().value === '0') {
            this.advance();
            isPureVirtual = true;
          }
        }
        let body: BlockStmt | null = null;
        if (this.match(';')) {
          body = null;
        } else {
          body = this.parseBlock();
        }
        methods.push({
          name: memberName,
          returnType: memberType,
          params,
          isVirtual,
          isOverride,
          isPureVirtual,
          isConstructor: false,
          isDestructor: false,
          body,
          line: memberLine,
        });
      } else {
        // Field(s)
        let defaultValue: Expr | undefined;
        if (this.match('=')) {
          defaultValue = this.parseExpr();
        }
        fields.push({ type: memberType, name: memberName, defaultValue, line: memberLine });
        while (this.match(',')) {
          let ptrs = 0;
          while (this.match('*')) ptrs++;
          const extraName = this.advance().value;
          let extraDefault: Expr | undefined;
          if (this.match('=')) extraDefault = this.parseExpr();
          fields.push({
            type: { ...memberType, pointerDepth: ptrs },
            name: extraName,
            defaultValue: extraDefault,
            line: memberLine,
          });
        }
        this.match(';');
      }
    }

    this.expect('}');
    this.match(';');

    return { name, baseClass, fields, methods, line: startLine };
  }

  private parseParamList(): ParamDef[] {
    this.expect('(');
    const params: ParamDef[] = [];
    while (this.peek().type !== 'eof' && this.peek().value !== ')') {
      if (this.peek().value === 'void' && this.peek(1).value === ')') {
        this.advance();
        break;
      }
      const type = this.parseType();
      let name = '';
      if (this.peek().type === 'ident') {
        name = this.advance().value;
      }
      if (this.match('[')) {
        while (this.peek().type !== 'eof' && this.peek().value !== ']') this.advance();
        this.match(']');
        type.pointerDepth++;
      }
      if (this.match('=')) {
        this.parseExpr(); // skip default value
      }
      params.push({ type, name });
      if (!this.match(',')) break;
    }
    this.expect(')');
    return params;
  }

  private parseBlock(): BlockStmt {
    const startLine = this.peek().line;
    this.expect('{');
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'eof' && this.peek().value !== '}') {
      const s = this.parseStmt();
      if (s) stmts.push(s);
    }
    this.expect('}');
    return { kind: 'block', stmts, line: startLine };
  }

  private parseStmt(): Stmt | null {
    const t = this.peek();
    if (t.value === ';') {
      this.advance();
      return null;
    }
    if (t.value === '{') return this.parseBlock();

    if (t.value === 'if') {
      const line = this.advance().line;
      this.expect('(');
      const cond = this.parseExpr();
      this.expect(')');
      const thenBranch = this.parseStmt() || { kind: 'block', stmts: [], line };
      let elseBranch: Stmt | undefined;
      if (this.match('else')) {
        elseBranch = this.parseStmt() || undefined;
      }
      return { kind: 'if', cond, thenBranch, elseBranch, line };
    }

    if (t.value === 'while') {
      const line = this.advance().line;
      this.expect('(');
      const cond = this.parseExpr();
      this.expect(')');
      const body = this.parseStmt() || { kind: 'block', stmts: [], line };
      return { kind: 'while', cond, body, line };
    }

    if (t.value === 'do') {
      const line = this.advance().line;
      const body = this.parseStmt() || { kind: 'block', stmts: [], line };
      this.expect('while');
      this.expect('(');
      const cond = this.parseExpr();
      this.expect(')');
      this.match(';');
      return { kind: 'do_while', body, cond, line };
    }

    if (t.value === 'for') {
      const line = this.advance().line;
      this.expect('(');
      let init: Stmt | undefined;
      if (this.peek().value !== ';') {
        if (this.isTypeStart()) {
          init = this.parseVarDecl();
        } else {
          init = { kind: 'expr', expr: this.parseExpr(), line: this.peek().line };
          this.expect(';');
        }
      } else {
        this.advance();
      }
      let cond: Expr | undefined;
      if (this.peek().value !== ';') {
        cond = this.parseExpr();
      }
      this.expect(';');
      let update: Expr | undefined;
      if (this.peek().value !== ')') {
        update = this.parseExpr();
      }
      this.expect(')');
      const body = this.parseStmt() || { kind: 'block', stmts: [], line };
      return { kind: 'for', init, cond, update, body, line };
    }

    if (t.value === 'return') {
      const line = this.advance().line;
      let value: Expr | undefined;
      if (this.peek().value !== ';') {
        value = this.parseExpr();
      }
      this.match(';');
      return { kind: 'return', value, line };
    }

    if (t.value === 'break') {
      const line = this.advance().line;
      this.match(';');
      return { kind: 'break', line };
    }

    if (t.value === 'continue') {
      const line = this.advance().line;
      this.match(';');
      return { kind: 'continue', line };
    }

    if (t.value === 'delete') {
      const line = this.advance().line;
      let isArray = false;
      if (this.match('[')) {
        this.expect(']');
        isArray = true;
      }
      const target = this.parseExpr();
      this.match(';');
      return { kind: 'delete', target, isArray, line };
    }

    if (this.isTypeStart()) {
      return this.parseVarDecl();
    }

    const line = t.line;
    const expr = this.parseExpr();
    this.match(';');
    return { kind: 'expr', expr, line };
  }

  private parseVarDecl(): VarDeclStmt {
    const line = this.peek().line;
    const baseType = this.parseType();
    const items: VarDeclItem[] = [];

    let first = true;
    while (first || this.match(',')) {
      let itemType: TypeSpec = { ...baseType };
      if (!first) {
        let ptrs = 0;
        let isRef = false;
        while (this.peek().value === '*' || this.peek().value === '&') {
          if (this.advance().value === '*') ptrs++;
          else isRef = true;
        }
        itemType = { ...baseType, pointerDepth: ptrs, isReference: isRef };
      }
      first = false;

      const name = this.advance().value;
      while (this.match('[')) {
        let arrSize: number | undefined;
        if (this.peek().type === 'number') {
          arrSize = parseInt(this.advance().value, 10);
        }
        this.expect(']');
        if (itemType.arraySize === undefined) {
          itemType.arraySize = arrSize ?? 0;
        }
      }

      let init: Expr | undefined;
      let initList: Expr[] | undefined;
      let ctorArgs: Expr[] | undefined;

      if (this.match('=')) {
        if (this.peek().value === '{') {
          this.advance();
          initList = [];
          while (this.peek().type !== 'eof' && this.peek().value !== '}') {
            initList.push(this.parseExpr());
            if (!this.match(',')) break;
          }
          this.expect('}');
          if (itemType.arraySize === 0) itemType.arraySize = initList.length;
        } else {
          init = this.parseExpr();
        }
      } else if (this.peek().value === '(') {
        this.advance();
        ctorArgs = [];
        while (this.peek().type !== 'eof' && this.peek().value !== ')') {
          ctorArgs.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect(')');
      } else if (this.peek().value === '{') {
        this.advance();
        initList = [];
        while (this.peek().type !== 'eof' && this.peek().value !== '}') {
          initList.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect('}');
      }

      items.push({ name, type: itemType, init, initList, ctorArgs });
    }

    this.match(';');
    return { kind: 'var_decl', items, line };
  }

  private parseExpr(): Expr {
    return this.parseAssignment();
  }

  private parseAssignment(): Expr {
    const left = this.parseTernary();
    const op = this.peek().value;
    if (['=', '+=', '-=', '*=', '/=', '%='].includes(op)) {
      const line = this.advance().line;
      const right = this.parseAssignment();
      return { kind: 'binary', op, left, right, line };
    }
    return left;
  }

  private parseTernary(): Expr {
    const cond = this.parseLogicalOr();
    if (this.match('?')) {
      const line = cond.line;
      const thenExpr = this.parseExpr();
      this.expect(':');
      const elseExpr = this.parseTernary();
      return { kind: 'ternary', cond, thenExpr, elseExpr, line };
    }
    return cond;
  }

  private parseLogicalOr(): Expr {
    let left = this.parseLogicalAnd();
    while (this.peek().value === '||') {
      const line = this.advance().line;
      const right = this.parseLogicalAnd();
      left = { kind: 'binary', op: '||', left, right, line };
    }
    return left;
  }

  private parseLogicalAnd(): Expr {
    let left = this.parseEquality();
    while (this.peek().value === '&&') {
      const line = this.advance().line;
      const right = this.parseEquality();
      left = { kind: 'binary', op: '&&', left, right, line };
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseRelational();
    while (this.peek().value === '==' || this.peek().value === '!=') {
      const tok = this.advance();
      const right = this.parseRelational();
      left = { kind: 'binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseRelational(): Expr {
    let left = this.parseShift();
    while (['<', '>', '<=', '>='].includes(this.peek().value)) {
      const tok = this.advance();
      const right = this.parseShift();
      left = { kind: 'binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseShift(): Expr {
    let left = this.parseAdditive();
    while (this.peek().value === '<<' || this.peek().value === '>>') {
      const tok = this.advance();
      const right = this.parseAdditive();
      left = { kind: 'binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.peek().value === '+' || this.peek().value === '-') {
      const tok = this.advance();
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (['*', '/', '%'].includes(this.peek().value)) {
      const tok = this.advance();
      const right = this.parseUnary();
      left = { kind: 'binary', op: tok.value, left, right, line: tok.line };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();

    // C-style cast: (int*)malloc(...) or (double)x
    if (t.value === '(' && this.isTypeStart(1)) {
      const saved = this.pos;
      try {
        this.advance(); // (
        const castType = this.parseType();
        if (this.peek().value === ')') {
          this.advance();
          const expr = this.parseUnary();
          return { kind: 'cast', type: castType, expr, line: t.line };
        }
      } catch {
        // fallback
      }
      this.pos = saved;
    }

    if (t.value === 'new') {
      const line = this.advance().line;
      const type = this.parseType();
      let isArray = false;
      let arraySize: Expr | undefined;
      const args: Expr[] = [];
      if (this.match('[')) {
        isArray = true;
        arraySize = this.parseExpr();
        this.expect(']');
      } else if (this.match('(')) {
        while (this.peek().type !== 'eof' && this.peek().value !== ')') {
          args.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect(')');
      } else if (this.match('{')) {
        while (this.peek().type !== 'eof' && this.peek().value !== '}') {
          args.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect('}');
      }
      return { kind: 'new', type, args, isArray, arraySize, line };
    }

    if (t.value === 'sizeof') {
      const line = this.advance().line;
      this.expect('(');
      let typeName = '';
      while (this.peek().type !== 'eof' && this.peek().value !== ')') {
        typeName += this.advance().value;
      }
      this.expect(')');
      return { kind: 'sizeof', typeName, line };
    }

    if (['!', '-', '+', '*', '&', '++', '--'].includes(t.value)) {
      const op = this.advance().value;
      const expr = this.parseUnary();
      return { kind: 'unary', op, expr, isPostfix: false, line: t.line };
    }

    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      const t = this.peek();
      if (t.value === '(') {
        this.advance();
        const args: Expr[] = [];
        while (this.peek().type !== 'eof' && this.peek().value !== ')') {
          args.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect(')');
        expr = { kind: 'call', callee: expr, args, line: t.line };
      } else if (t.value === '.' || t.value === '->') {
        const isArrow = t.value === '->';
        this.advance();
        const property = this.advance().value;
        expr = { kind: 'member', object: expr, property, isArrow, line: t.line };
      } else if (t.value === '[') {
        this.advance();
        const index = this.parseExpr();
        this.expect(']');
        expr = { kind: 'index', object: expr, index, line: t.line };
      } else if (t.value === '++' || t.value === '--') {
        this.advance();
        expr = { kind: 'unary', op: t.value, expr, isPostfix: true, line: t.line };
      } else {
        break;
      }
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();

    if (t.type === 'number') {
      this.advance();
      if (t.value.startsWith('0x') || t.value.startsWith('0X')) {
        return { kind: 'literal', value: parseInt(t.value, 16), litType: 'int', line: t.line };
      }
      if (t.value.includes('.')) {
        return { kind: 'literal', value: parseFloat(t.value), litType: 'double', line: t.line };
      }
      return { kind: 'literal', value: parseInt(t.value, 10), litType: 'int', line: t.line };
    }

    if (t.type === 'string') {
      this.advance();
      return { kind: 'literal', value: t.value, litType: 'string', line: t.line };
    }

    if (t.type === 'char') {
      this.advance();
      return { kind: 'literal', value: t.value, litType: 'char', line: t.line };
    }

    if (t.value === 'true' || t.value === 'false') {
      this.advance();
      return { kind: 'literal', value: t.value === 'true', litType: 'bool', line: t.line };
    }

    if (t.value === 'nullptr' || t.value === 'NULL') {
      this.advance();
      return { kind: 'literal', value: null, litType: 'null', line: t.line };
    }

    if (t.value === 'this') {
      this.advance();
      return { kind: 'this', line: t.line };
    }

    if (t.type === 'ident') {
      this.advance();
      let name = t.value;
      while (this.peek().value === '::') {
        this.advance();
        name += '::' + this.advance().value;
      }
      return { kind: 'ident', name, line: t.line };
    }

    if (t.value === '(') {
      this.advance();
      const expr = this.parseExpr();
      this.expect(')');
      return expr;
    }

    if (t.value === '{') {
      this.advance();
      const elements: Expr[] = [];
      while (this.peek().type !== 'eof' && this.peek().value !== '}') {
        elements.push(this.parseExpr());
        if (!this.match(',')) break;
      }
      this.expect('}');
      return { kind: 'init_list', elements, line: t.line };
    }

    this.advance();
    return { kind: 'literal', value: 0, litType: 'int', line: t.line };
  }
}

// ============================================================================
// Runtime Memory & Execution Engine
// ============================================================================

type PointerState = 'valid' | 'null' | 'uninitialized' | 'dangling';

interface PointerValue {
  kind: 'pointer';
  address: string | null;
  pointeeType: string;
  state: PointerState;
}

interface ObjectValue {
  kind: 'object';
  className: string;
  vptr?: string;
  fields: Record<string, RuntimeSlot>;
}

interface ArrayValue {
  kind: 'array';
  elementType: string;
  elements: RuntimeValue[];
}

type RuntimeValue = number | string | boolean | null | PointerValue | ObjectValue | ArrayValue;

interface RuntimeSlot {
  name: string;
  type: string;
  typeSpec: TypeSpec;
  address: string;
  value: RuntimeValue;
  isReference: boolean;
  refTargetAddress?: string;
  scopeId: string;
}

interface HeapBlock {
  address: string;
  type: string;
  typeSpec: TypeSpec;
  size: number;
  value: RuntimeValue;
  freed: boolean;
  allocatedAtLine: number;
  freedAtLine?: number;
}

interface StackFrame {
  frameName: string;
  scopeId: string;
  line: number;
  slots: RuntimeSlot[];
  thisAddress?: string;
}

interface VTableSlot {
  methodName: string;
  definedIn: string;
  isPureVirtual: boolean;
  isOverride: boolean;
}

interface VTableInfo {
  className: string;
  baseClass?: string;
  isAbstract: boolean;
  vtableAddress: string;
  slots: VTableSlot[];
}

interface PointerWarning {
  line: number;
  kind: 'null_deref' | 'dangling_deref' | 'uninitialized_use' | 'double_free' | 'memory_leak';
  variable: string;
  message: string;
}

interface RecursionNode {
  id: string;
  label: string;
  functionName: string;
  args: Record<string, any>;
  returnValue?: any;
  depth: number;
  parentId?: string;
  status: 'active' | 'returned';
  line: number;
}

interface DispatchRecord {
  line: number;
  receiver: string;
  methodName: string;
  staticType: string;
  dynamicType: string;
  resolvedTarget: string;
  dispatchKind: 'virtual' | 'static';
}

class ReturnSignal {
  constructor(public value: RuntimeValue) {}
}
class BreakSignal {}
class ContinueSignal {}

function formatTypeSpec(t: TypeSpec): string {
  return `${t.base}${'*'.repeat(t.pointerDepth)}${t.isReference ? '&' : ''}${t.arraySize !== undefined ? `[${t.arraySize}]` : ''}`;
}

function isPointerType(t: TypeSpec): boolean {
  return t.pointerDepth > 0;
}

function formatRuntimeValue(val: RuntimeValue): any {
  if (val === null) return 'nullptr';
  if (typeof val === 'object') {
    if (val.kind === 'pointer') {
      if (val.state === 'null') return 'nullptr (0x0000)';
      if (val.state === 'uninitialized') return '<uninitialized>';
      if (val.state === 'dangling') return `${val.address} (dangling)`;
      return val.address;
    }
    if (val.kind === 'array') {
      return val.elements.map(formatRuntimeValue);
    }
    if (val.kind === 'object') {
      const out: Record<string, any> = { _class: val.className };
      if (val.vptr) out._vptr = val.vptr;
      for (const [k, slot] of Object.entries(val.fields)) {
        out[k] = formatRuntimeValue(slot.value);
      }
      return out;
    }
  }
  return val;
}

class CppInterpreter {
  private ast: ProgramAST;
  private language: 'c' | 'cpp';
  private fileName: string;
  private sessionId: string;
  private stdinTokens: string[];
  private stdinPos = 0;

  private events: TraceEvent[] = [];
  private seq = 0;
  private truncated = false;
  private stdout = '';
  private stderr = '';
  private warnings: string[] = [];
  private pointerWarnings: PointerWarning[] = [];

  private nextStackAddr = 0x1000;
  private nextHeapAddr = 0x2000;
  private nextVTableAddr = 0x3000;
  private scopeCounter = 0;

  private frames: StackFrame[] = [];
  private globalSlots: RuntimeSlot[] = [];
  private addressMap: Map<string, RuntimeSlot> = new Map();
  private heap: Map<string, HeapBlock> = new Map();
  private vtables: Map<string, VTableInfo> = new Map();
  private lastDispatch?: DispatchRecord;

  private recursionNodes: RecursionNode[] = [];
  private recursionStack: string[] = [];
  private recursionCounter = 0;

  constructor(ast: ProgramAST, language: 'c' | 'cpp', stdin: string, sessionId: string, fileName?: string) {
    this.ast = ast;
    this.language = language;
    this.fileName = fileName || (language === 'c' ? 'main.c' : 'main.cpp');
    this.sessionId = sessionId;
    this.stdinTokens = stdin.trim() ? stdin.trim().split(/\s+/) : [];
    this.buildVTables();
  }

  private allocStackAddr(): string {
    const addr = `0x${this.nextStackAddr.toString(16)}`;
    this.nextStackAddr += 4;
    return addr;
  }

  private allocHeapAddr(): string {
    const addr = `0x${this.nextHeapAddr.toString(16)}`;
    this.nextHeapAddr += 16;
    return addr;
  }

  private isPolymorphicClass(className: string): boolean {
    const vt = this.vtables.get(className);
    return !!vt && vt.slots.length > 0;
  }

  private getInheritanceChain(className: string): ClassDef[] {
    const chain: ClassDef[] = [];
    let curr: string | undefined = className;
    const seen = new Set<string>();
    while (curr && !seen.has(curr)) {
      seen.add(curr);
      const cls = this.ast.classes[curr];
      if (!cls) break;
      chain.unshift(cls);
      curr = cls.baseClass;
    }
    return chain;
  }

  private buildVTables(): void {
    for (const className of Object.keys(this.ast.classes)) {
      const chain = this.getInheritanceChain(className);
      const slots: VTableSlot[] = [];
      let isAbstract = false;

      for (const cls of chain) {
        for (const m of cls.methods) {
          if (m.isConstructor) continue;
          const existingIdx = slots.findIndex((s) => s.methodName === m.name);
          if (existingIdx !== -1) {
            slots[existingIdx] = {
              methodName: m.name,
              definedIn: cls.name,
              isPureVirtual: m.isPureVirtual,
              isOverride: true,
            };
          } else if (m.isVirtual || m.isPureVirtual) {
            slots.push({
              methodName: m.name,
              definedIn: cls.name,
              isPureVirtual: m.isPureVirtual,
              isOverride: m.isOverride,
            });
          }
        }
      }

      isAbstract = slots.some((s) => s.isPureVirtual);
      if (slots.length > 0) {
        const clsDef = this.ast.classes[className];
        this.vtables.set(className, {
          className,
          baseClass: clsDef.baseClass,
          isAbstract,
          vtableAddress: `0x${this.nextVTableAddr.toString(16)}`,
          slots,
        });
        this.nextVTableAddr += 16;
      }
    }
  }

  private getCallStack(): CallStackFrame[] {
    return this.frames.map((f) => ({
      name: f.frameName,
      file: this.fileName,
      line: f.line,
      scopeId: f.scopeId,
    }));
  }

  private emit(
    type: VisualizationEventType,
    line: number,
    extra: Partial<TraceEvent> = {}
  ): void {
    if (this.seq >= MAX_EVENTS) {
      this.truncated = true;
      return;
    }
    this.seq++;
    this.events.push({
      id: `evt_${this.seq}`,
      seq: this.seq,
      sessionId: this.sessionId,
      timestamp: Date.now(),
      type,
      file: this.fileName,
      line,
      callStack: this.getCallStack(),
      ...extra,
    });
  }

  private buildPointerMemoryHint(): StructureHint {
    const stackFrames = this.frames.map((f) => ({
      frameName: f.frameName,
      scopeId: f.scopeId,
      slots: f.slots.map((s) => ({
        name: s.name,
        type: s.type,
        address: s.address,
        value: formatRuntimeValue(s.value),
        isPointer: isPointerType(s.typeSpec),
        isReference: s.isReference,
        pointsTo:
          s.isReference && s.refTargetAddress
            ? s.refTargetAddress
            : typeof s.value === 'object' && s.value !== null && s.value.kind === 'pointer'
            ? s.value.address
            : undefined,
        pointerState:
          typeof s.value === 'object' && s.value !== null && s.value.kind === 'pointer'
            ? s.value.state
            : undefined,
      })),
    }));

    const heapBlocks = Array.from(this.heap.values()).map((b) => ({
      address: b.address,
      type: b.type,
      size: b.size,
      value: formatRuntimeValue(b.value),
      freed: b.freed,
      allocatedAtLine: b.allocatedAtLine,
      freedAtLine: b.freedAtLine,
    }));

    const edges: Array<{
      fromName: string;
      fromAddress: string;
      toAddress: string | null;
      kind: 'pointer' | 'reference' | 'field_pointer';
      state: PointerState;
    }> = [];

    for (const f of this.frames) {
      for (const s of f.slots) {
        if (s.isReference && s.refTargetAddress) {
          edges.push({
            fromName: s.name,
            fromAddress: s.address,
            toAddress: s.refTargetAddress,
            kind: 'reference',
            state: this.isAddressValid(s.refTargetAddress) ? 'valid' : 'dangling',
          });
        } else if (typeof s.value === 'object' && s.value !== null && s.value.kind === 'pointer') {
          edges.push({
            fromName: s.name,
            fromAddress: s.address,
            toAddress: s.value.address,
            kind: 'pointer',
            state: s.value.state,
          });
        }
      }
    }

    for (const b of Array.from(this.heap.values())) {
      if (!b.freed && typeof b.value === 'object' && b.value !== null && b.value.kind === 'object') {
        for (const [fname, fslot] of Object.entries(b.value.fields)) {
          if (typeof fslot.value === 'object' && fslot.value !== null && fslot.value.kind === 'pointer') {
            edges.push({
              fromName: `${b.address}.${fname}`,
              fromAddress: fslot.address,
              toAddress: fslot.value.address,
              kind: 'field_pointer',
              state: fslot.value.state,
            });
          }
        }
      }
    }

    return {
      category: 'pointer_memory',
      label: 'Stack & Heap Memory',
      data: {
        stackFrames,
        heapBlocks,
        edges,
        warnings: [...this.pointerWarnings],
      },
    };
  }

  private buildVTableHint(): StructureHint | undefined {
    if (this.vtables.size === 0) return undefined;

    const classes = Array.from(this.vtables.values()).map((vt) => ({
      name: vt.className,
      baseClass: vt.baseClass,
      isAbstract: vt.isAbstract,
      vtableAddress: vt.vtableAddress,
      slots: vt.slots,
    }));

    const instances: Array<{
      label: string;
      address: string;
      staticType: string;
      dynamicType: string;
      vptr: string;
    }> = [];

    for (const f of this.frames) {
      for (const s of f.slots) {
        if (typeof s.value === 'object' && s.value !== null && s.value.kind === 'object' && s.value.vptr) {
          instances.push({
            label: s.name,
            address: s.address,
            staticType: s.typeSpec.base,
            dynamicType: s.value.className,
            vptr: s.value.vptr,
          });
        } else if (typeof s.value === 'object' && s.value !== null && s.value.kind === 'pointer' && s.value.address) {
          const target = this.readAddress(s.value.address);
          if (target && typeof target === 'object' && target.kind === 'object' && target.vptr) {
            instances.push({
              label: `${s.name} -> *(${s.value.address})`,
              address: s.value.address,
              staticType: s.typeSpec.base,
              dynamicType: target.className,
              vptr: target.vptr,
            });
          }
        }
      }
    }

    return {
      category: 'vtable',
      label: 'Polymorphic VTable & VPtr',
      data: {
        classes,
        instances,
        lastDispatch: this.lastDispatch,
      },
    };
  }

  private extractDynamicDataStructureHint(): StructureHint | undefined {
    // 1. Check for recursive call tree
    const hasRecursion = this.recursionNodes.some(
      (n) => this.recursionNodes.filter((m) => m.functionName === n.functionName).length > 1
    );
    if (hasRecursion) {
      const top = this.recursionNodes[this.recursionNodes.length - 1];
      return {
        category: 'recursion',
        label: `Recursion Tree: ${top?.functionName || 'call'}`,
        data: {
          functionName: top?.functionName || '',
          nodes: this.recursionNodes.map((n) => ({ ...n })),
          activeNodeId: this.recursionStack[this.recursionStack.length - 1],
        },
      };
    }

    // 2. Check heap objects for linked list or binary tree
    const activeObjects = Array.from(this.heap.values()).filter(
      (b) => !b.freed && typeof b.value === 'object' && b.value !== null && b.value.kind === 'object'
    );

    if (activeObjects.length > 0) {
      const sample = activeObjects[0].value as ObjectValue;
      const fieldNames = Object.keys(sample.fields);
      const hasLeftRight = fieldNames.includes('left') && fieldNames.includes('right');
      const nextField = fieldNames.find((f) => f === 'next');
      const valField = fieldNames.find((f) => ['val', 'data', 'value', 'key'].includes(f)) || fieldNames[0];

      if (hasLeftRight) {
        const nodes = activeObjects.map((b) => {
          const obj = b.value as ObjectValue;
          const l = obj.fields['left']?.value;
          const r = obj.fields['right']?.value;
          return {
            address: b.address,
            value: valField ? formatRuntimeValue(obj.fields[valField]?.value) : b.address,
            leftAddress: typeof l === 'object' && l !== null && l.kind === 'pointer' ? l.address : null,
            rightAddress: typeof r === 'object' && r !== null && r.kind === 'pointer' ? r.address : null,
          };
        });
        return {
          category: 'tree',
          label: `Binary Tree (${sample.className})`,
          data: {
            name: sample.className,
            rootAddress: nodes[0]?.address || null,
            nodes,
          },
        };
      }

      if (nextField) {
        const nodes = activeObjects.map((b) => {
          const obj = b.value as ObjectValue;
          const nxt = obj.fields[nextField]?.value;
          return {
            address: b.address,
            label: valField ? String(formatRuntimeValue(obj.fields[valField]?.value)) : b.address,
            value: valField ? formatRuntimeValue(obj.fields[valField]?.value) : null,
            nextAddress: typeof nxt === 'object' && nxt !== null && nxt.kind === 'pointer' ? nxt.address : null,
          };
        });
        const visited = new Set<string>();
        let hasCycle = false;
        let curr: string | null = nodes[0]?.address || null;
        while (curr) {
          if (visited.has(curr)) {
            hasCycle = true;
            break;
          }
          visited.add(curr);
          const found = nodes.find((n) => n.address === curr);
          curr = found ? found.nextAddress : null;
        }
        return {
          category: 'linked_list',
          label: `Linked List (${sample.className})`,
          data: {
            name: sample.className,
            nodes,
            hasCycle,
          },
        };
      }
    }

    // 3. Check for 2D adjacency matrix graph in stack variables
    for (const f of this.frames) {
      for (const s of f.slots) {
        if (typeof s.value === 'object' && s.value !== null && s.value.kind === 'array') {
          const rows = s.value.elements;
          if (
            rows.length >= 2 &&
            rows.every((r) => typeof r === 'object' && r !== null && r.kind === 'array' && r.elements.length === rows.length)
          ) {
            const nodes = rows.map((_, idx) => ({ id: String(idx), label: String(idx) }));
            const edges: Array<{ from: string; to: string; weight?: number }> = [];
            rows.forEach((r, i) => {
              const rowArr = r as ArrayValue;
              rowArr.elements.forEach((cell, j) => {
                if (typeof cell === 'number' && cell !== 0) {
                  edges.push({ from: String(i), to: String(j), weight: cell });
                }
              });
            });
            return {
              category: 'graph',
              label: `Graph (${s.name})`,
              data: {
                name: s.name,
                nodes,
                edges,
                directed: true,
              },
            };
          }
        }
      }
    }

    return undefined;
  }

  private pickBestStructureHint(): StructureHint | undefined {
    const vtableHint = this.buildVTableHint();
    if (vtableHint && this.lastDispatch) return vtableHint;

    const dsHint = this.extractDynamicDataStructureHint();
    if (dsHint) return dsHint;

    if (vtableHint) return vtableHint;

    const hasStackOrHeap =
      this.heap.size > 0 ||
      this.pointerWarnings.length > 0 ||
      this.frames.some((f) => f.slots.length > 0);

    if (hasStackOrHeap) {
      return this.buildPointerMemoryHint();
    }

    return undefined;
  }

  private isAddressValid(addr: string): boolean {
    if (this.addressMap.has(addr)) return true;
    const hb = this.heap.get(addr);
    return !!hb && !hb.freed;
  }

  private readAddress(addr: string): RuntimeValue | undefined {
    const slot = this.addressMap.get(addr);
    if (slot) return slot.value;
    const hb = this.heap.get(addr);
    if (hb && !hb.freed) return hb.value;
    return undefined;
  }

  private writeAddress(addr: string, val: RuntimeValue): boolean {
    const slot = this.addressMap.get(addr);
    if (slot) {
      slot.value = val;
      return true;
    }
    const hb = this.heap.get(addr);
    if (hb && !hb.freed) {
      hb.value = val;
      return true;
    }
    return false;
  }

  private findSlot(name: string): RuntimeSlot | undefined {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const slots = this.frames[i].slots;
      for (let j = slots.length - 1; j >= 0; j--) {
        if (slots[j].name === name) return slots[j];
      }
    }
    for (let j = this.globalSlots.length - 1; j >= 0; j--) {
      if (this.globalSlots[j].name === name) return this.globalSlots[j];
    }
    return undefined;
  }

  private enterBlockScope(): number {
    const currentFrame = this.frames[this.frames.length - 1];
    return currentFrame ? currentFrame.slots.length : 0;
  }

  private exitBlockScope(mark: number): void {
    const currentFrame = this.frames[this.frames.length - 1];
    if (!currentFrame || mark >= currentFrame.slots.length) return;
    const removed = currentFrame.slots.splice(mark);
    for (const slot of removed) {
      this.addressMap.delete(slot.address);
      this.invalidateDanglingPointersTo(slot.address);
    }
  }

  private createObjectInstance(className: string, baseAddr: string): ObjectValue {
    const chain = this.getInheritanceChain(className);
    const fields: Record<string, RuntimeSlot> = {};
    for (const cls of chain) {
      for (const f of cls.fields) {
        const fieldAddr = this.allocStackAddr();
        let initialVal: RuntimeValue = 0;
        if (f.defaultValue) {
          initialVal = this.evalExpr(f.defaultValue);
        } else if (isPointerType(f.type)) {
          initialVal = {
            kind: 'pointer',
            address: null,
            pointeeType: f.type.base,
            state: 'uninitialized',
          };
        }
        const slot: RuntimeSlot = {
          name: f.name,
          type: formatTypeSpec(f.type),
          typeSpec: f.type,
          address: fieldAddr,
          value: initialVal,
          isReference: false,
          scopeId: `obj_${baseAddr}`,
        };
        fields[f.name] = slot;
        this.addressMap.set(fieldAddr, slot);
      }
    }
    const vt = this.vtables.get(className);
    return {
      kind: 'object',
      className,
      vptr: vt ? vt.vtableAddress : undefined,
      fields,
    };
  }

  private recordPointerWarning(
    line: number,
    kind: PointerWarning['kind'],
    variable: string,
    message: string
  ): void {
    this.pointerWarnings.push({ line, kind, variable, message });
    this.warnings.push(`Line ${line}: ${message}`);
    this.emit('exception', line, {
      exception: {
        type: kind === 'null_deref'
          ? 'NullPointerDereference'
          : kind === 'dangling_deref'
          ? 'DanglingPointerDereference'
          : kind === 'double_free'
          ? 'DoubleFreeError'
          : 'UninitializedPointerUse',
        message,
        line,
      },
      structureHint: this.buildPointerMemoryHint(),
    });
  }

  private invalidateDanglingPointersTo(freedAddr: string): void {
    for (const f of this.frames) {
      for (const s of f.slots) {
        if (typeof s.value === 'object' && s.value !== null && s.value.kind === 'pointer') {
          if (s.value.address === freedAddr) {
            s.value = { ...s.value, state: 'dangling' };
          }
        }
      }
    }
  }

  run(): TraceSession {
    this.emit('program_start', 1);

    // Initialize globals
    for (const g of this.ast.globals) {
      this.execVarDecl(g, 'global');
    }

    const mainFn = this.ast.functions['main'];
    let exitCode = 0;

    if (!mainFn) {
      this.stderr = 'Error: main() function not found.';
      this.emit('exception', 1, {
        exception: { type: 'LinkError', message: this.stderr, line: 1 },
      });
      exitCode = 1;
    } else {
      try {
        const ret = this.callFunction('main', mainFn, [], mainFn.line);
        if (typeof ret === 'number') exitCode = ret;
      } catch (err: any) {
        this.stderr = err?.message || 'Runtime error';
        this.emit('exception', this.frames[this.frames.length - 1]?.line || 1, {
          exception: { type: 'RuntimeError', message: this.stderr },
        });
        exitCode = 1;
      }
    }

    // Memory leak check
    for (const block of Array.from(this.heap.values())) {
      if (!block.freed) {
        const msg = `Memory leak: heap block ${block.address} (${block.type}) allocated at line ${block.allocatedAtLine} was not freed.`;
        this.pointerWarnings.push({
          line: block.allocatedAtLine,
          kind: 'memory_leak',
          variable: block.address,
          message: msg,
        });
        this.warnings.push(msg);
      }
    }

    const lastLine = this.events[this.events.length - 1]?.line || 1;
    this.emit('program_end', lastLine, {
      structureHint: this.pickBestStructureHint(),
    });

    return {
      sessionId: this.sessionId,
      status: exitCode === 0 ? 'success' : 'runtime_error',
      events: this.events,
      metadata: {
        language: this.language,
        runtimeVersion: this.language === 'c' ? 'C17 (GCC 14.1)' : 'C++20 (GCC 14.1)',
        adapterName:
          this.language === 'c'
            ? 'C Deterministic Memory & Control-Flow Tracer'
            : 'C++ Deterministic Memory, VTable & OOP Tracer',
        totalEvents: this.events.length,
        truncated: this.truncated,
        maxEventsLimit: MAX_EVENTS,
        executionTimeMs: 1,
        capabilities: CPP_TRACER_CAPABILITIES,
        completeness: this.truncated ? 'truncated' : 'full',
        warnings: this.warnings,
      },
      exitCode,
      stdout: this.stdout,
      stderr: this.stderr,
    };
  }

  private callFunction(
    name: string,
    fn: FunctionDef,
    args: RuntimeValue[],
    callLine: number
  ): RuntimeValue {
    if (this.frames.length >= MAX_CALL_DEPTH) {
      throw new Error(`Maximum call stack depth (${MAX_CALL_DEPTH}) exceeded in ${name}()`);
    }

    const scopeId = `scope_${++this.scopeCounter}`;
    const frame: StackFrame = {
      frameName: name,
      scopeId,
      line: fn.line,
      slots: [],
    };

    const argMap: Record<string, any> = {};
    fn.params.forEach((p, idx) => {
      const val = args[idx] ?? 0;
      const addr = this.allocStackAddr();
      const slot: RuntimeSlot = {
        name: p.name || `arg${idx}`,
        type: formatTypeSpec(p.type),
        typeSpec: p.type,
        address: addr,
        value: val,
        isReference: p.type.isReference,
        scopeId,
      };
      frame.slots.push(slot);
      this.addressMap.set(addr, slot);
      argMap[slot.name] = formatRuntimeValue(val);
    });

    this.frames.push(frame);

    const recId = `rec_${++this.recursionCounter}`;
    const parentId = this.recursionStack[this.recursionStack.length - 1];
    this.recursionNodes.push({
      id: recId,
      label: `${name}(${Object.values(argMap).join(', ')})`,
      functionName: name,
      args: argMap,
      depth: this.frames.length - 1,
      parentId,
      status: 'active',
      line: callLine,
    });
    this.recursionStack.push(recId);

    this.emit('function_call', callLine, {
      scope: { id: scopeId, name, depth: this.frames.length },
      call: {
        functionName: name,
        arguments: argMap,
        file: this.fileName,
        line: callLine,
      },
      structureHint: this.extractDynamicDataStructureHint(),
    });

    for (const s of frame.slots) {
      this.emit('variable_created', fn.line, {
        scope: { id: scopeId, name, depth: this.frames.length },
        variable: {
          name: s.name,
          value: formatRuntimeValue(s.value),
          type: s.type,
          scopeId,
          isParameter: true,
        },
      });
    }

    let retVal: RuntimeValue = 0;
    try {
      this.execBlock(fn.body);
    } catch (sig) {
      if (sig instanceof ReturnSignal) {
        retVal = sig.value;
      } else {
        throw sig;
      }
    }

    const recNode = this.recursionNodes.find((n) => n.id === recId);
    if (recNode) {
      recNode.status = 'returned';
      recNode.returnValue = formatRuntimeValue(retVal);
    }
    this.recursionStack.pop();

    this.emit('function_return', frame.line, {
      scope: { id: scopeId, name, depth: this.frames.length },
      return: {
        functionName: name,
        returnValue: formatRuntimeValue(retVal),
        type: formatTypeSpec(fn.returnType),
      },
      structureHint: this.extractDynamicDataStructureHint(),
    });

    // Pop stack slots and mark any pointers to popped stack addresses as dangling
    this.frames.pop();
    for (const slot of frame.slots) {
      this.addressMap.delete(slot.address);
      this.invalidateDanglingPointersTo(slot.address);
    }

    this.emit('scope_exit', frame.line, {
      scope: { id: scopeId, name, depth: this.frames.length + 1 },
    });

    return retVal;
  }

  private callMethod(
    clsName: string,
    method: MethodDef,
    objAddr: string,
    obj: ObjectValue,
    args: RuntimeValue[],
    callLine: number
  ): RuntimeValue {
    if (this.frames.length >= MAX_CALL_DEPTH) {
      throw new Error(`Maximum call stack depth (${MAX_CALL_DEPTH}) exceeded in ${clsName}::${method.name}()`);
    }

    const scopeId = `scope_${++this.scopeCounter}`;
    const fullName = `${clsName}::${method.name}`;
    const frame: StackFrame = {
      frameName: fullName,
      scopeId,
      line: method.line,
      slots: [],
      thisAddress: objAddr,
    };

    const argMap: Record<string, any> = {};
    method.params.forEach((p, idx) => {
      const val = args[idx] ?? 0;
      const addr = this.allocStackAddr();
      const slot: RuntimeSlot = {
        name: p.name || `arg${idx}`,
        type: formatTypeSpec(p.type),
        typeSpec: p.type,
        address: addr,
        value: val,
        isReference: p.type.isReference,
        scopeId,
      };
      frame.slots.push(slot);
      this.addressMap.set(addr, slot);
      argMap[slot.name] = formatRuntimeValue(val);
    });

    this.frames.push(frame);

    // Apply constructor initializer list
    if (method.isConstructor && method.initList) {
      for (const initItem of method.initList) {
        if (obj.fields[initItem.field] && initItem.args.length > 0) {
          obj.fields[initItem.field].value = this.evalExpr(initItem.args[0]);
        }
      }
    }

    this.emit('function_call', callLine, {
      scope: { id: scopeId, name: fullName, depth: this.frames.length },
      call: {
        functionName: fullName,
        arguments: argMap,
        file: this.fileName,
        line: callLine,
      },
      structureHint: this.buildVTableHint(),
    });

    let retVal: RuntimeValue = 0;
    if (method.body) {
      try {
        this.execBlock(method.body);
      } catch (sig) {
        if (sig instanceof ReturnSignal) {
          retVal = sig.value;
        } else {
          throw sig;
        }
      }
    }

    this.emit('function_return', frame.line, {
      scope: { id: scopeId, name: fullName, depth: this.frames.length },
      return: {
        functionName: fullName,
        returnValue: formatRuntimeValue(retVal),
        type: formatTypeSpec(method.returnType),
      },
      structureHint: this.buildVTableHint(),
    });

    this.frames.pop();
    for (const slot of frame.slots) {
      this.addressMap.delete(slot.address);
      this.invalidateDanglingPointersTo(slot.address);
    }

    return retVal;
  }

  private resolveMethodInClass(className: string, methodName: string): { owner: string; method: MethodDef } | undefined {
    const chain = this.getInheritanceChain(className);
    for (let i = chain.length - 1; i >= 0; i--) {
      const m = chain[i].methods.find((mm) => mm.name === methodName);
      if (m) return { owner: chain[i].name, method: m };
    }
    return undefined;
  }

  private execBlock(block: BlockStmt): void {
    for (const stmt of block.stmts) {
      if (this.truncated) return;
      this.execStmt(stmt);
    }
  }

  private execStmt(stmt: Stmt): void {
    if (this.truncated) return;
    const currentFrame = this.frames[this.frames.length - 1];
    if (currentFrame && stmt.line) currentFrame.line = stmt.line;

    switch (stmt.kind) {
      case 'block': {
        const mark = this.enterBlockScope();
        try {
          this.execBlock(stmt);
        } finally {
          this.exitBlockScope(mark);
        }
        return;
      }

      case 'var_decl':
        this.execVarDecl(stmt, currentFrame?.scopeId || 'global');
        return;

      case 'expr':
        this.emit('line_executed', stmt.line, {
          structureHint: this.pickBestStructureHint(),
        });
        this.evalExpr(stmt.expr);
        return;

      case 'if': {
        this.emit('line_executed', stmt.line);
        const cond = this.evalExpr(stmt.cond);
        if (this.isTruthy(cond)) {
          this.execStmt(stmt.thenBranch);
        } else if (stmt.elseBranch) {
          this.execStmt(stmt.elseBranch);
        }
        return;
      }

      case 'while': {
        while (!this.truncated) {
          this.emit('line_executed', stmt.line);
          const cond = this.evalExpr(stmt.cond);
          if (!this.isTruthy(cond)) break;
          try {
            this.execStmt(stmt.body);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }

      case 'do_while': {
        do {
          if (this.truncated) break;
          try {
            this.execStmt(stmt.body);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) {
              // fall through to condition
            } else {
              throw sig;
            }
          }
          this.emit('line_executed', stmt.line);
        } while (!this.truncated && this.isTruthy(this.evalExpr(stmt.cond)));
        return;
      }

      case 'for': {
        const mark = this.enterBlockScope();
        try {
          if (stmt.init) this.execStmt(stmt.init);
          while (!this.truncated) {
            this.emit('line_executed', stmt.line);
            if (stmt.cond && !this.isTruthy(this.evalExpr(stmt.cond))) break;
            try {
              this.execStmt(stmt.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (!(sig instanceof ContinueSignal)) throw sig;
            }
            if (stmt.update) this.evalExpr(stmt.update);
          }
        } finally {
          this.exitBlockScope(mark);
        }
        return;
      }

      case 'return': {
        this.emit('line_executed', stmt.line);
        const val = stmt.value ? this.evalExpr(stmt.value) : 0;
        throw new ReturnSignal(val);
      }

      case 'break':
        this.emit('line_executed', stmt.line);
        throw new BreakSignal();

      case 'continue':
        this.emit('line_executed', stmt.line);
        throw new ContinueSignal();

      case 'delete': {
        this.emit('line_executed', stmt.line);
        const ptrVal = this.evalExpr(stmt.target);
        const targetName = stmt.target.kind === 'ident' ? stmt.target.name : 'ptr';
        this.freePointerValue(ptrVal, targetName, stmt.line);
        return;
      }
    }
  }

  private freePointerValue(ptrVal: RuntimeValue, varName: string, line: number): void {
    if (typeof ptrVal !== 'object' || ptrVal === null || ptrVal.kind !== 'pointer') {
      return;
    }
    if (ptrVal.state === 'null' || !ptrVal.address) {
      return; // delete nullptr is a no-op in C++
    }
    if (ptrVal.state === 'uninitialized') {
      this.recordPointerWarning(line, 'uninitialized_use', varName, `Attempted to free uninitialized pointer '${varName}'.`);
      return;
    }
    const block = this.heap.get(ptrVal.address);
    if (!block) {
      this.recordPointerWarning(line, 'dangling_deref', varName, `Attempted to free non-heap or unknown address ${ptrVal.address} via '${varName}'.`);
      return;
    }
    if (block.freed) {
      this.recordPointerWarning(line, 'double_free', varName, `Double free detected on ${ptrVal.address} via '${varName}' (already freed at line ${block.freedAtLine}).`);
      return;
    }
    block.freed = true;
    block.freedAtLine = line;
    this.invalidateDanglingPointersTo(ptrVal.address);
    this.emit('variable_changed', line, {
      variable: {
        name: varName,
        value: `${ptrVal.address} (dangling)`,
        type: block.type,
      },
      structureHint: this.buildPointerMemoryHint(),
    });
  }

  private execVarDecl(stmt: VarDeclStmt, scopeId: string): void {
    const currentFrame = this.frames[this.frames.length - 1];
    this.emit('line_executed', stmt.line);

    for (const item of stmt.items) {
      const addr = this.allocStackAddr();
      let val: RuntimeValue = 0;
      let refTargetAddr: string | undefined;

      if (item.type.isReference && item.init) {
        const targetSlot = item.init.kind === 'ident' ? this.findSlot(item.init.name) : undefined;
        if (targetSlot) {
          refTargetAddr = targetSlot.refTargetAddress || targetSlot.address;
          val = targetSlot.value;
        } else {
          val = this.evalExpr(item.init);
        }
      } else if (item.type.arraySize !== undefined) {
        const elements: RuntimeValue[] = [];
        if (item.initList) {
          for (const e of item.initList) elements.push(this.evalExpr(e));
        }
        while (elements.length < item.type.arraySize) elements.push(0);
        val = { kind: 'array', elementType: item.type.base, elements };
      } else if (this.ast.classes[item.type.base] && item.type.pointerDepth === 0) {
        const obj = this.createObjectInstance(item.type.base, addr);
        val = obj;
        if (item.initList) {
          const cls = this.ast.classes[item.type.base];
          item.initList.forEach((e, idx) => {
            if (cls.fields[idx] && obj.fields[cls.fields[idx].name]) {
              obj.fields[cls.fields[idx].name].value = this.evalExpr(e);
            }
          });
        } else if (item.ctorArgs) {
          const ctor = this.resolveMethodInClass(item.type.base, item.type.base);
          if (ctor) {
            const evalArgs = item.ctorArgs.map((a) => this.evalExpr(a));
            this.callMethod(item.type.base, ctor.method, addr, obj, evalArgs, stmt.line);
          }
        }
      } else if (isPointerType(item.type)) {
        if (item.init) {
          const evaluated = this.evalExpr(item.init);
          if (evaluated === null || evaluated === 0) {
            val = { kind: 'pointer', address: null, pointeeType: item.type.base, state: 'null' };
          } else if (typeof evaluated === 'object' && evaluated.kind === 'pointer') {
            val = evaluated;
          } else {
            val = { kind: 'pointer', address: null, pointeeType: item.type.base, state: 'null' };
          }
        } else {
          val = { kind: 'pointer', address: null, pointeeType: item.type.base, state: 'uninitialized' };
          this.warnings.push(`Line ${stmt.line}: Pointer '${item.name}' declared without initialization.`);
        }
      } else if (item.initList) {
        val = {
          kind: 'array',
          elementType: item.type.base,
          elements: item.initList.map((e) => this.evalExpr(e)),
        };
      } else if (item.type.base.startsWith('vector<') && item.ctorArgs) {
        const count = item.ctorArgs[0] ? Math.max(0, Number(this.evalExpr(item.ctorArgs[0]))) : 0;
        const fillVal = item.ctorArgs[1] ? this.evalExpr(item.ctorArgs[1]) : 0;
        val = {
          kind: 'array',
          elementType: item.type.base,
          elements: new Array(count).fill(fillVal),
        };
      } else if (item.init) {
        val = this.evalExpr(item.init);
      }

      const slot: RuntimeSlot = {
        name: item.name,
        type: formatTypeSpec(item.type),
        typeSpec: item.type,
        address: addr,
        value: val,
        isReference: item.type.isReference,
        refTargetAddress: refTargetAddr,
        scopeId,
      };

      if (currentFrame) {
        currentFrame.slots.push(slot);
      } else {
        this.globalSlots.push(slot);
      }
      this.addressMap.set(addr, slot);

      this.emit('variable_created', stmt.line, {
        scope: currentFrame
          ? { id: currentFrame.scopeId, name: currentFrame.frameName, depth: this.frames.length }
          : undefined,
        variable: {
          name: item.name,
          value: formatRuntimeValue(val),
          type: slot.type,
          scopeId,
        },
        structureHint: this.pickBestStructureHint(),
      });
    }
  }

  private evalExpr(expr: Expr): RuntimeValue {
    switch (expr.kind) {
      case 'literal':
        return expr.value;

      case 'ident': {
        const slot = this.findSlot(expr.name);
        if (!slot) {
          // Could be an object field inside a method via implicit `this`
          const frame = this.frames[this.frames.length - 1];
          if (frame?.thisAddress) {
            const obj = this.readAddress(frame.thisAddress);
            if (obj && typeof obj === 'object' && obj.kind === 'object' && obj.fields[expr.name]) {
              return obj.fields[expr.name].value;
            }
          }
          return 0;
        }
        if (slot.isReference && slot.refTargetAddress) {
          const targetVal = this.readAddress(slot.refTargetAddress);
          return targetVal !== undefined ? targetVal : slot.value;
        }
        return slot.value;
      }

      case 'this': {
        const frame = this.frames[this.frames.length - 1];
        if (frame?.thisAddress) {
          return {
            kind: 'pointer',
            address: frame.thisAddress,
            pointeeType: frame.frameName.split('::')[0],
            state: 'valid',
          };
        }
        return { kind: 'pointer', address: null, pointeeType: 'void', state: 'null' };
      }

      case 'unary': {
        if (expr.op === '&') {
          if (expr.expr.kind === 'ident') {
            const slot = this.findSlot(expr.expr.name);
            if (slot) {
              const targetAddr = slot.isReference && slot.refTargetAddress ? slot.refTargetAddress : slot.address;
              return {
                kind: 'pointer',
                address: targetAddr,
                pointeeType: slot.typeSpec.base,
                state: 'valid',
              };
            }
          }
          return { kind: 'pointer', address: null, pointeeType: 'void', state: 'null' };
        }

        if (expr.op === '*') {
          const ptr = this.evalExpr(expr.expr);
          const varName = expr.expr.kind === 'ident' ? expr.expr.name : 'ptr';
          if (typeof ptr === 'object' && ptr !== null && ptr.kind === 'pointer') {
            if (ptr.state === 'null' || !ptr.address) {
              this.recordPointerWarning(expr.line, 'null_deref', varName, `Null pointer dereference on '*${varName}'.`);
              return 0;
            }
            if (ptr.state === 'uninitialized') {
              this.recordPointerWarning(expr.line, 'uninitialized_use', varName, `Uninitialized pointer dereference on '*${varName}'.`);
              return 0;
            }
            if (ptr.state === 'dangling' || !this.isAddressValid(ptr.address)) {
              this.recordPointerWarning(expr.line, 'dangling_deref', varName, `Dangling pointer dereference on '*${varName}' (${ptr.address}).`);
              return 0;
            }
            return this.readAddress(ptr.address) ?? 0;
          }
          return 0;
        }

        if (expr.op === '++' || expr.op === '--') {
          const delta = expr.op === '++' ? 1 : -1;
          if (expr.expr.kind === 'ident') {
            const slot = this.findSlot(expr.expr.name);
            if (slot) {
              const oldVal = Number(this.evalExpr(expr.expr));
              const newVal = oldVal + delta;
              this.assignSlot(slot, newVal, expr.line);
              return expr.isPostfix ? oldVal : newVal;
            }
          }
        }

        const inner = this.evalExpr(expr.expr);
        if (expr.op === '-') return -Number(inner);
        if (expr.op === '+') return Number(inner);
        if (expr.op === '!') return !this.isTruthy(inner);
        return inner;
      }

      case 'binary': {
        // std::cout << ...
        if (expr.op === '<<' && this.isCoutChain(expr.left)) {
          this.evalCoutChain(expr);
          return 0;
        }

        // std::cin >> ...
        if (expr.op === '>>' && this.isCinChain(expr.left)) {
          this.evalCinChain(expr);
          return 0;
        }

        // Assignment
        if (['=', '+=', '-=', '*=', '/=', '%='].includes(expr.op)) {
          const rhs = this.evalExpr(expr.right);
          return this.evalAssignment(expr.left, expr.op, rhs, expr.line);
        }

        const l = this.evalExpr(expr.left);
        const r = this.evalExpr(expr.right);

        switch (expr.op) {
          case '+': return (typeof l === 'string' || typeof r === 'string') ? String(l) + String(r) : Number(l) + Number(r);
          case '-': return Number(l) - Number(r);
          case '*': return Number(l) * Number(r);
          case '/': return Number(r) === 0 ? 0 : (Number.isInteger(Number(l)) && Number.isInteger(Number(r)) ? Math.trunc(Number(l) / Number(r)) : Number(l) / Number(r));
          case '%': return Number(r) === 0 ? 0 : Number(l) % Number(r);
          case '==': return this.valuesEqual(l, r);
          case '!=': return !this.valuesEqual(l, r);
          case '<': return Number(l) < Number(r);
          case '>': return Number(l) > Number(r);
          case '<=': return Number(l) <= Number(r);
          case '>=': return Number(l) >= Number(r);
          case '&&': return this.isTruthy(l) && this.isTruthy(r);
          case '||': return this.isTruthy(l) || this.isTruthy(r);
          default: return 0;
        }
      }

      case 'ternary': {
        const cond = this.evalExpr(expr.cond);
        return this.isTruthy(cond) ? this.evalExpr(expr.thenExpr) : this.evalExpr(expr.elseExpr);
      }

      case 'new': {
        const heapAddr = this.allocHeapAddr();
        let val: RuntimeValue = 0;
        let size = 4;

        if (expr.isArray && expr.arraySize) {
          const count = Math.max(0, Number(this.evalExpr(expr.arraySize)));
          size = count * 4;
          val = {
            kind: 'array',
            elementType: expr.type.base,
            elements: new Array(count).fill(0),
          };
        } else if (this.ast.classes[expr.type.base]) {
          const obj = this.createObjectInstance(expr.type.base, heapAddr);
          val = obj;
          size = Math.max(8, Object.keys(obj.fields).length * 4 + (obj.vptr ? 8 : 0));
          this.heap.set(heapAddr, {
            address: heapAddr,
            type: expr.type.base,
            typeSpec: expr.type,
            size,
            value: val,
            freed: false,
            allocatedAtLine: expr.line,
          });
          if (expr.args.length > 0) {
            const ctor = this.resolveMethodInClass(expr.type.base, expr.type.base);
            if (ctor) {
              const evalArgs = expr.args.map((a) => this.evalExpr(a));
              this.callMethod(expr.type.base, ctor.method, heapAddr, obj, evalArgs, expr.line);
            } else {
              const cls = this.ast.classes[expr.type.base];
              expr.args.forEach((a, idx) => {
                if (cls.fields[idx] && obj.fields[cls.fields[idx].name]) {
                  obj.fields[cls.fields[idx].name].value = this.evalExpr(a);
                }
              });
            }
          }
          return {
            kind: 'pointer',
            address: heapAddr,
            pointeeType: expr.type.base,
            state: 'valid',
          };
        } else {
          val = expr.args.length > 0 ? this.evalExpr(expr.args[0]) : 0;
        }

        this.heap.set(heapAddr, {
          address: heapAddr,
          type: formatTypeSpec(expr.type),
          typeSpec: expr.type,
          size,
          value: val,
          freed: false,
          allocatedAtLine: expr.line,
        });

        return {
          kind: 'pointer',
          address: heapAddr,
          pointeeType: expr.type.base,
          state: 'valid',
        };
      }

      case 'cast': {
        const innerVal = this.evalExpr(expr.expr);
        if (
          expr.type.pointerDepth > 0 &&
          this.ast.classes[expr.type.base] &&
          typeof innerVal === 'object' &&
          innerVal !== null &&
          innerVal.kind === 'pointer' &&
          innerVal.address
        ) {
          const hb = this.heap.get(innerVal.address);
          if (hb && !hb.freed && hb.type === 'void*' && hb.value === 0) {
            hb.type = expr.type.base;
            hb.typeSpec = { ...expr.type, pointerDepth: 0 };
            hb.value = this.createObjectInstance(expr.type.base, hb.address);
          }
          return { ...innerVal, pointeeType: expr.type.base };
        }
        return innerVal;
      }

      case 'sizeof':
        return expr.typeName.includes('double') || expr.typeName.includes('*') ? 8 : 4;

      case 'member': {
        const objVal = this.evalMemberBase(expr.object, expr.isArrow, expr.line);
        if (objVal && objVal.kind === 'object' && objVal.fields[expr.property]) {
          return objVal.fields[expr.property].value;
        }
        return 0;
      }

      case 'index': {
        const arrVal = this.evalExpr(expr.object);
        const idx = Number(this.evalExpr(expr.index));
        if (typeof arrVal === 'object' && arrVal !== null && arrVal.kind === 'array') {
          return arrVal.elements[idx] ?? 0;
        }
        if (typeof arrVal === 'object' && arrVal !== null && arrVal.kind === 'pointer' && arrVal.address) {
          const target = this.readAddress(arrVal.address);
          if (typeof target === 'object' && target !== null && target.kind === 'array') {
            return target.elements[idx] ?? 0;
          }
        }
        return 0;
      }

      case 'call':
        return this.evalCall(expr.callee, expr.args, expr.line);

      case 'init_list':
        return {
          kind: 'array',
          elementType: 'auto',
          elements: expr.elements.map((e) => this.evalExpr(e)),
        };
    }
  }

  private evalMemberBase(objectExpr: Expr, isArrow: boolean, line: number): ObjectValue | undefined {
    const val = this.evalExpr(objectExpr);
    const varName = objectExpr.kind === 'ident' ? objectExpr.name : 'obj';
    if (isArrow) {
      if (typeof val === 'object' && val !== null && val.kind === 'pointer') {
        if (val.state === 'null' || !val.address) {
          this.recordPointerWarning(line, 'null_deref', varName, `Null pointer dereference on '${varName}->...'.`);
          return undefined;
        }
        if (val.state === 'uninitialized') {
          this.recordPointerWarning(line, 'uninitialized_use', varName, `Uninitialized pointer dereference on '${varName}->...'.`);
          return undefined;
        }
        if (val.state === 'dangling' || !this.isAddressValid(val.address)) {
          this.recordPointerWarning(line, 'dangling_deref', varName, `Dangling pointer dereference on '${varName}->...' (${val.address}).`);
          return undefined;
        }
        const target = this.readAddress(val.address);
        return typeof target === 'object' && target !== null && target.kind === 'object' ? target : undefined;
      }
      return undefined;
    }
    return typeof val === 'object' && val !== null && val.kind === 'object' ? val : undefined;
  }

  private evalCall(callee: Expr, args: Expr[], line: number): RuntimeValue {
    // Member method call: obj.method() or ptr->method()
    if (callee.kind === 'member') {
      const receiverName = callee.object.kind === 'ident' ? callee.object.name : 'obj';
      const evalArgs = args.map((a) => this.evalExpr(a));

      let objAddr = '';
      let staticType = '';
      let obj: ObjectValue | undefined;

      if (callee.isArrow) {
        const ptr = this.evalExpr(callee.object);
        const slot = callee.object.kind === 'ident' ? this.findSlot(callee.object.name) : undefined;
        staticType = slot?.typeSpec.base || '';
        if (typeof ptr === 'object' && ptr !== null && ptr.kind === 'pointer') {
          if (ptr.state === 'null' || !ptr.address) {
            this.recordPointerWarning(line, 'null_deref', receiverName, `Null pointer dereference on '${receiverName}->${callee.property}()'.`);
            return 0;
          }
          if (ptr.state === 'uninitialized') {
            this.recordPointerWarning(line, 'uninitialized_use', receiverName, `Uninitialized pointer dereference on '${receiverName}->${callee.property}()'.`);
            return 0;
          }
          if (ptr.state === 'dangling' || !this.isAddressValid(ptr.address)) {
            this.recordPointerWarning(line, 'dangling_deref', receiverName, `Dangling pointer dereference on '${receiverName}->${callee.property}()'.`);
            return 0;
          }
          objAddr = ptr.address;
          const target = this.readAddress(ptr.address);
          if (typeof target === 'object' && target !== null && target.kind === 'object') {
            obj = target;
          }
        }
      } else {
        const slot = callee.object.kind === 'ident' ? this.findSlot(callee.object.name) : undefined;
        staticType = slot?.typeSpec.base || '';
        objAddr = slot?.refTargetAddress || slot?.address || '';
        const val = this.evalExpr(callee.object);
        if (typeof val === 'object' && val !== null && val.kind === 'array') {
          if (callee.property === 'push_back' && evalArgs.length > 0) {
            val.elements.push(evalArgs[0]);
            this.emit('variable_changed', line, {
              variable: {
                name: receiverName,
                value: formatRuntimeValue(val),
                type: val.elementType,
              },
              structureHint: this.pickBestStructureHint(),
            });
            return 0;
          }
          if (callee.property === 'size') {
            return val.elements.length;
          }
        }
        if (typeof val === 'object' && val !== null && val.kind === 'object') {
          obj = val;
        }
      }

      if (obj) {
        const dynamicType = obj.className;
        const vt = this.vtables.get(dynamicType);
        const vtSlot = vt?.slots.find((s) => s.methodName === callee.property);
        const isVirtual = !!vtSlot && (callee.isArrow || (callee.object.kind === 'ident' && this.findSlot(callee.object.name)?.typeSpec.isReference));

        let resolvedClass = isVirtual ? dynamicType : (staticType || dynamicType);
        let resolved = this.resolveMethodInClass(resolvedClass, callee.property);
        if (!resolved) {
          resolved = this.resolveMethodInClass(dynamicType, callee.property);
          resolvedClass = dynamicType;
        }

        if (resolved) {
          this.lastDispatch = {
            line,
            receiver: receiverName,
            methodName: callee.property,
            staticType: staticType || dynamicType,
            dynamicType,
            resolvedTarget: `${resolved.owner}::${callee.property}`,
            dispatchKind: isVirtual ? 'virtual' : 'static',
          };
          return this.callMethod(resolved.owner, resolved.method, objAddr, obj, evalArgs, line);
        }
      }
      return 0;
    }

    if (callee.kind === 'ident') {
      const fnName = callee.name;

      // Built-in C malloc/calloc/free
      if (fnName === 'malloc' || fnName === 'calloc') {
        const sizeVal = args.length > 0 ? Number(this.evalExpr(args[0])) : 4;
        const heapAddr = this.allocHeapAddr();
        this.heap.set(heapAddr, {
          address: heapAddr,
          type: 'void*',
          typeSpec: { base: 'void', pointerDepth: 1, isReference: false, isConst: false },
          size: sizeVal,
          value: 0,
          freed: false,
          allocatedAtLine: line,
        });
        return {
          kind: 'pointer',
          address: heapAddr,
          pointeeType: 'void',
          state: 'valid',
        };
      }

      if (fnName === 'free') {
        if (args.length > 0) {
          const targetName = args[0].kind === 'ident' ? args[0].name : 'ptr';
          const ptrVal = this.evalExpr(args[0]);
          this.freePointerValue(ptrVal, targetName, line);
        }
        return 0;
      }

      if (fnName === 'printf') {
        const evalArgs = args.map((a) => this.evalExpr(a));
        const fmt = String(evalArgs[0] ?? '');
        let argIdx = 1;
        const formatted = fmt.replace(/%[sdifcxp]/g, (spec) => {
          const val = evalArgs[argIdx++];
          if (spec === '%p' || (typeof val === 'object' && val !== null && val.kind === 'pointer')) {
            return String(formatRuntimeValue(val));
          }
          return val !== undefined ? String(val) : '';
        });
        this.stdout += formatted;
        this.emit('output', line, { output: { stream: 'stdout', text: formatted } });
        return formatted.length;
      }

      if (fnName === 'scanf') {
        for (let i = 1; i < args.length; i++) {
          const arg = args[i];
          const tok = this.stdinTokens[this.stdinPos++] ?? '0';
          const numVal = /^-?\d+(\.\d+)?$/.test(tok) ? Number(tok) : tok;
          if (arg.kind === 'unary' && arg.op === '&' && arg.expr.kind === 'ident') {
            const slot = this.findSlot(arg.expr.name);
            if (slot) this.assignSlot(slot, numVal, line);
          }
        }
        return args.length - 1;
      }

      const userFn = this.ast.functions[fnName];
      if (userFn) {
        const evalArgs = args.map((a) => this.evalExpr(a));
        return this.callFunction(fnName, userFn, evalArgs, line);
      }
    }

    return 0;
  }

  private evalAssignment(left: Expr, op: string, rhs: RuntimeValue, line: number): RuntimeValue {
    const compute = (oldVal: RuntimeValue): RuntimeValue => {
      if (op === '=') return rhs;
      const nOld = Number(oldVal);
      const nRhs = Number(rhs);
      if (op === '+=') return nOld + nRhs;
      if (op === '-=') return nOld - nRhs;
      if (op === '*=') return nOld * nRhs;
      if (op === '/=') return nRhs === 0 ? 0 : nOld / nRhs;
      if (op === '%=') return nRhs === 0 ? 0 : nOld % nRhs;
      return rhs;
    };

    if (left.kind === 'ident') {
      const slot = this.findSlot(left.name);
      if (slot) {
        const nextVal = compute(slot.value);
        this.assignSlot(slot, nextVal, line);
        return nextVal;
      }
      // Implicit this->field
      const frame = this.frames[this.frames.length - 1];
      if (frame?.thisAddress) {
        const obj = this.readAddress(frame.thisAddress);
        if (obj && typeof obj === 'object' && obj.kind === 'object' && obj.fields[left.name]) {
          const fslot = obj.fields[left.name];
          const nextVal = compute(fslot.value);
          fslot.value = nextVal;
          this.emit('variable_changed', line, {
            variable: { name: `this->${left.name}`, value: formatRuntimeValue(nextVal), type: fslot.type },
            structureHint: this.pickBestStructureHint(),
          });
          return nextVal;
        }
      }
    }

    if (left.kind === 'unary' && left.op === '*') {
      const ptr = this.evalExpr(left.expr);
      const varName = left.expr.kind === 'ident' ? left.expr.name : 'ptr';
      if (typeof ptr === 'object' && ptr !== null && ptr.kind === 'pointer') {
        if (ptr.state === 'null' || !ptr.address) {
          this.recordPointerWarning(line, 'null_deref', varName, `Null pointer dereference write '*${varName} = ...'.`);
          return rhs;
        }
        if (ptr.state === 'uninitialized') {
          this.recordPointerWarning(line, 'uninitialized_use', varName, `Uninitialized pointer dereference write '*${varName} = ...'.`);
          return rhs;
        }
        if (ptr.state === 'dangling' || !this.isAddressValid(ptr.address)) {
          this.recordPointerWarning(line, 'dangling_deref', varName, `Dangling pointer dereference write '*${varName} = ...' (${ptr.address}).`);
          return rhs;
        }
        const prev = this.readAddress(ptr.address) ?? 0;
        const nextVal = compute(prev);
        this.writeAddress(ptr.address, nextVal);
        this.emit('variable_changed', line, {
          variable: {
            name: `*${varName}`,
            value: formatRuntimeValue(nextVal),
            previousValue: formatRuntimeValue(prev),
            type: ptr.pointeeType,
          },
          structureHint: this.buildPointerMemoryHint(),
        });
        return nextVal;
      }
    }

    if (left.kind === 'member') {
      const obj = this.evalMemberBase(left.object, left.isArrow, line);
      if (obj && obj.fields[left.property]) {
        const fslot = obj.fields[left.property];
        const prev = fslot.value;
        const nextVal = compute(prev);
        fslot.value = nextVal;
        this.emit('variable_changed', line, {
          variable: {
            name: `${left.object.kind === 'ident' ? left.object.name : 'obj'}${left.isArrow ? '->' : '.'}${left.property}`,
            value: formatRuntimeValue(nextVal),
            previousValue: formatRuntimeValue(prev),
            type: fslot.type,
          },
          structureHint: this.pickBestStructureHint(),
        });
        return nextVal;
      }
    }

    if (left.kind === 'index') {
      const arrVal = this.evalExpr(left.object);
      const idx = Number(this.evalExpr(left.index));
      const arrName = left.object.kind === 'ident' ? left.object.name : 'arr';
      if (typeof arrVal === 'object' && arrVal !== null && arrVal.kind === 'array') {
        const prev = arrVal.elements[idx] ?? 0;
        const nextVal = compute(prev);
        arrVal.elements[idx] = nextVal;
        this.emit('variable_changed', line, {
          variable: {
            name: arrName,
            value: formatRuntimeValue(arrVal),
            type: `${arrVal.elementType}[]`,
          },
        });
        return nextVal;
      }
      if (typeof arrVal === 'object' && arrVal !== null && arrVal.kind === 'pointer') {
        if (arrVal.state === 'null' || !arrVal.address) {
          this.recordPointerWarning(line, 'null_deref', arrName, `Null pointer index write '${arrName}[${idx}] = ...'.`);
          return rhs;
        }
        if (arrVal.state === 'uninitialized') {
          this.recordPointerWarning(line, 'uninitialized_use', arrName, `Uninitialized pointer index write '${arrName}[${idx}] = ...'.`);
          return rhs;
        }
        if (arrVal.state === 'dangling' || !this.isAddressValid(arrVal.address)) {
          this.recordPointerWarning(line, 'dangling_deref', arrName, `Dangling pointer index write '${arrName}[${idx}] = ...' (${arrVal.address}).`);
          return rhs;
        }
        const target = this.readAddress(arrVal.address);
        if (typeof target === 'object' && target !== null && target.kind === 'array') {
          const prev = target.elements[idx] ?? 0;
          const nextVal = compute(prev);
          target.elements[idx] = nextVal;
          this.emit('variable_changed', line, {
            variable: {
              name: arrName,
              value: formatRuntimeValue(target),
              type: `${target.elementType}[]`,
            },
            structureHint: this.pickBestStructureHint(),
          });
          return nextVal;
        }
      }
    }

    return rhs;
  }

  private assignSlot(slot: RuntimeSlot, newVal: RuntimeValue, line: number): void {
    const prev = slot.value;
    let storedVal = newVal;
    if (isPointerType(slot.typeSpec) && (newVal === null || newVal === 0)) {
      storedVal = { kind: 'pointer', address: null, pointeeType: slot.typeSpec.base, state: 'null' };
    }
    if (slot.isReference && slot.refTargetAddress) {
      this.writeAddress(slot.refTargetAddress, storedVal);
    }
    slot.value = storedVal;
    this.emit('variable_changed', line, {
      variable: {
        name: slot.name,
        value: formatRuntimeValue(storedVal),
        previousValue: formatRuntimeValue(prev),
        type: slot.type,
        scopeId: slot.scopeId,
      },
      structureHint: this.pickBestStructureHint(),
    });
  }

  private isCoutChain(expr: Expr): boolean {
    if (expr.kind === 'ident' && (expr.name === 'cout' || expr.name === 'std::cout')) return true;
    if (expr.kind === 'binary' && expr.op === '<<') return this.isCoutChain(expr.left);
    return false;
  }

  private evalCoutChain(expr: Expr): void {
    const parts: string[] = [];
    const collect = (e: Expr) => {
      if (e.kind === 'ident' && (e.name === 'cout' || e.name === 'std::cout')) return;
      if (e.kind === 'binary' && e.op === '<<') {
        collect(e.left);
        if (e.right.kind === 'ident' && (e.right.name === 'endl' || e.right.name === 'std::endl')) {
          parts.push('\n');
        } else {
          parts.push(String(formatRuntimeValue(this.evalExpr(e.right))));
        }
      }
    };
    collect(expr);
    const text = parts.join('');
    this.stdout += text;
    this.emit('output', expr.line, { output: { stream: 'stdout', text } });
  }

  private isCinChain(expr: Expr): boolean {
    if (expr.kind === 'ident' && (expr.name === 'cin' || expr.name === 'std::cin')) return true;
    if (expr.kind === 'binary' && expr.op === '>>') return this.isCinChain(expr.left);
    return false;
  }

  private evalCinChain(expr: Expr): void {
    const targets: string[] = [];
    const collect = (e: Expr) => {
      if (e.kind === 'ident' && (e.name === 'cin' || e.name === 'std::cin')) return;
      if (e.kind === 'binary' && e.op === '>>') {
        collect(e.left);
        if (e.right.kind === 'ident') targets.push(e.right.name);
      }
    };
    collect(expr);
    for (const name of targets) {
      const slot = this.findSlot(name);
      const tok = this.stdinTokens[this.stdinPos++] ?? '0';
      const val = /^-?\d+(\.\d+)?$/.test(tok) ? Number(tok) : tok;
      if (slot) this.assignSlot(slot, val, expr.line);
    }
  }

  private isTruthy(val: RuntimeValue): boolean {
    if (val === null || val === false || val === 0 || val === '') return false;
    if (typeof val === 'object' && val.kind === 'pointer') {
      return val.state !== 'null' && val.address !== null;
    }
    return true;
  }

  private valuesEqual(a: RuntimeValue, b: RuntimeValue): boolean {
    if (typeof a === 'object' && a !== null && a.kind === 'pointer') {
      if (b === null || b === 0) return a.state === 'null' || a.address === null;
      if (typeof b === 'object' && b !== null && b.kind === 'pointer') return a.address === b.address;
    }
    if (typeof b === 'object' && b !== null && b.kind === 'pointer') {
      if (a === null || a === 0) return b.state === 'null' || b.address === null;
    }
    return a === b;
  }
}

// ============================================================================
// Public Entry Point
// ============================================================================

export function traceCppProgram(
  code: string,
  language: 'c' | 'cpp',
  stdin = '',
  fileName?: string
): TraceSession {
  const sessionId = `trace_${language}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const resolvedFileName = fileName || (language === 'c' ? 'main.c' : 'main.cpp');
  try {
    const { tokens } = tokenize(code);
    const parser = new Parser(tokens);
    const ast = parser.parseProgram();
    const interpreter = new CppInterpreter(ast, language, stdin, sessionId, resolvedFileName);
    return interpreter.run();
  } catch (err: any) {
    const msg = err?.message || 'Failed to parse C/C++ source';
    return {
      sessionId,
      status: 'error',
      events: [
        {
          id: 'evt_1',
          seq: 1,
          sessionId,
          timestamp: Date.now(),
          type: 'program_start',
          file: resolvedFileName,
          line: 1,
        },
        {
          id: 'evt_2',
          seq: 2,
          sessionId,
          timestamp: Date.now(),
          type: 'exception',
          file: resolvedFileName,
          line: 1,
          exception: { type: 'ParseError', message: msg, line: 1 },
        },
        {
          id: 'evt_3',
          seq: 3,
          sessionId,
          timestamp: Date.now(),
          type: 'program_end',
          file: resolvedFileName,
          line: 1,
        },
      ],
      metadata: {
        language,
        runtimeVersion: language === 'c' ? 'C17 (GCC 14.1)' : 'C++20 (GCC 14.1)',
        adapterName:
          language === 'c'
            ? 'C Deterministic Memory & Control-Flow Tracer'
            : 'C++ Deterministic Memory, VTable & OOP Tracer',
        totalEvents: 3,
        truncated: false,
        maxEventsLimit: MAX_EVENTS,
        executionTimeMs: 0,
        capabilities: CPP_TRACER_CAPABILITIES,
        completeness: 'partial',
        warnings: [msg],
      },
      exitCode: 1,
      stdout: '',
      stderr: msg,
    };
  }
}
