/**
 * Cortex Universal Live Code Visualization Engine
 * SQL Schema, Foreign Key, and Join Execution Tracer
 *
 * Parses CREATE TABLE, PRIMARY KEY, FOREIGN KEY (explicit and inferred *_id),
 * INSERT/UPDATE/DELETE, and SELECT ... FROM ... JOIN ... ON ... statements.
 * Executes against SQLite when available in Node/API, with a deterministic
 * pure-JS SQLite-compatible evaluator for browser and Edge runtimes.
 */

import {
  TraceSession,
  TraceEvent,
  TracingCapabilities,
  StructureHint,
} from './types';

export const SQL_TRACING_CAPABILITIES: TracingCapabilities = {
  sourceLineTracing: true,
  variableInspection: true,
  callStackTracing: false,
  objectCollectionInspection: true,
  exceptionTracing: true,
  stepNavigation: true,
  reverseNavigation: true,
  asyncTaskTracing: false,
  concurrencyTracing: false,
  knownLimitations: [
    'Traces SQL statements step-by-step across Schema Setup, Table Population, Join/Filter Evaluation, and Result Output.',
    'Complex recursive CTEs and stored procedures are summarized at statement boundaries.',
  ],
  verificationStatus: 'verified',
};

export interface SqlColumnSchema {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isNotNull: boolean;
  isUnique: boolean;
  references?: {
    table: string;
    column: string;
    inferred: boolean;
  };
}

export interface SqlForeignKeyRelation {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  inferred: boolean;
  cardinality: 'many-to-one' | 'one-to-one';
}

export interface SqlTableState {
  name: string;
  columns: SqlColumnSchema[];
  rows: Record<string, any>[];
  rowCount: number;
}

export interface ErDiagramStructureData {
  name: string;
  tables: SqlTableState[];
  relationships: SqlForeignKeyRelation[];
  activeTable?: string;
}

export type SqlJoinType = 'INNER' | 'LEFT' | 'RIGHT' | 'FULL' | 'CROSS' | 'SCAN';

export interface SqlJoinRowMatch {
  leftRowIndex: number | null;
  rightRowIndex: number | null;
  leftRow: Record<string, any> | null;
  rightRow: Record<string, any> | null;
  matched: boolean;
  nullPaddedSide: 'left' | 'right' | null;
  passedFilter: boolean;
  outputRow: Record<string, any> | null;
}

export interface SqlJoinStructureData {
  name: string;
  joinType: SqlJoinType;
  leftTable: {
    name: string;
    alias?: string;
    columns: string[];
    rows: Record<string, any>[];
  };
  rightTable?: {
    name: string;
    alias?: string;
    columns: string[];
    rows: Record<string, any>[];
  };
  onCondition?: string;
  whereClause?: string;
  matches: SqlJoinRowMatch[];
  matchedCount: number;
  nullPaddedCount: number;
  filteredOutCount: number;
  resultColumns: string[];
  resultRows: Record<string, any>[];
}

export interface TraceSqlOptions {
  file?: string;
  projectId?: string;
  useSqlite?: boolean;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  executionTimeMs?: number;
}

interface ParsedStatement {
  raw: string;
  cleaned: string;
  startLine: number;
  endLine: number;
}

interface InternalTable {
  name: string;
  columns: SqlColumnSchema[];
  rows: Record<string, any>[];
  nextAutoId: number;
}

interface JoinStepSpec {
  joinType: 'INNER' | 'LEFT' | 'RIGHT' | 'FULL' | 'CROSS';
  tableName: string;
  alias: string;
  onCondition?: string;
  usingColumn?: string;
}

interface SelectProjection {
  expr: string;
  alias: string;
}

// ---------------------------------------------------------------------------
// Line-preserving SQL Lexer & Statement Splitter
// ---------------------------------------------------------------------------

function buildLineOffsets(text: string): number[] {
  const offsets = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') {
      offsets.push(i + 1);
    }
  }
  return offsets;
}

function offsetToLine(offsets: number[], offset: number): number {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid] <= offset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return hi + 1;
}

function stripSqlCommentsPreserveSpace(sql: string): string {
  let out = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inBracket = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = i + 1 < sql.length ? sql[i + 1] : '';

    if (inSingle) {
      out += ch;
      if (ch === "'" && next === "'") {
        out += next;
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '"' && next === '"') {
        out += next;
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (inBacktick) {
      out += ch;
      if (ch === '`' && next === '`') {
        out += next;
        i++;
      } else if (ch === '`') {
        inBacktick = false;
      }
      continue;
    }
    if (inBracket) {
      out += ch;
      if (ch === ']') inBracket = false;
      continue;
    }

    if (ch === '-' && next === '-') {
      out += '  ';
      i += 2;
      while (i < sql.length && sql[i] !== '\n') {
        out += ' ';
        i++;
      }
      if (i < sql.length && sql[i] === '\n') out += '\n';
      continue;
    }

    if (ch === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) {
        out += sql[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < sql.length) {
        out += '  ';
        i++;
      }
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inBacktick = true;
    else if (ch === '[') inBracket = true;

    out += ch;
  }

  return out;
}

function splitSqlStatementsWithLines(sql: string): ParsedStatement[] {
  const offsets = buildLineOffsets(sql);
  const statements: ParsedStatement[] = [];
  let startIdx = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inBracket = false;
  let inLineComment = false;
  let inBlockComment = false;

  const pushStatement = (rawSlice: string, sliceStart: number, sliceEnd: number) => {
    const cleaned = stripSqlCommentsPreserveSpace(rawSlice).trim();
    if (!cleaned) return;

    // Find first non-whitespace, non-comment character offset for accurate startLine
    let firstTokenOffset = sliceStart;
    const leadingDiff = rawSlice.length - rawSlice.trimStart().length;
    firstTokenOffset += leadingDiff;
    const cleanedLeading = stripSqlCommentsPreserveSpace(rawSlice);
    const firstMeaningful = cleanedLeading.search(/\S/);
    if (firstMeaningful >= 0) {
      firstTokenOffset = sliceStart + firstMeaningful;
    }

    statements.push({
      raw: rawSlice.trim(),
      cleaned,
      startLine: offsetToLine(offsets, firstTokenOffset),
      endLine: offsetToLine(offsets, Math.max(sliceStart, sliceEnd - 1)),
    });
  };

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = i + 1 < sql.length ? sql[i + 1] : '';

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === "'" && next === "'") i++;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && next === '"') i++;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      if (ch === '`' && next === '`') i++;
      else if (ch === '`') inBacktick = false;
      continue;
    }
    if (inBracket) {
      if (ch === ']') inBracket = false;
      continue;
    }

    if (ch === '-' && next === '-') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === '`') {
      inBacktick = true;
      continue;
    }
    if (ch === '[') {
      inBracket = true;
      continue;
    }

    if (ch === ';') {
      pushStatement(sql.slice(startIdx, i), startIdx, i);
      startIdx = i + 1;
    }
  }

  if (startIdx < sql.length) {
    pushStatement(sql.slice(startIdx), startIdx, sql.length);
  }

  return statements;
}

// ---------------------------------------------------------------------------
// Identifier, Comma-List, and Literal Helpers
// ---------------------------------------------------------------------------

function unquoteIdent(ident: string): string {
  const t = ident.trim();
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith('`') && t.endsWith('`')) ||
    (t.startsWith('[') && t.endsWith(']'))
  ) {
    return t.slice(1, -1);
  }
  return t;
}

function splitTopLevelCommas(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inBracket = false;
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inSingle) {
      if (ch === "'" && next === "'") i++;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && next === '"') i++;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      if (ch === '`' && next === '`') i++;
      else if (ch === '`') inBacktick = false;
      continue;
    }
    if (inBracket) {
      if (ch === ']') inBracket = false;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inBacktick = true;
    else if (ch === '[') inBracket = true;
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }

  const tail = text.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function parseSqlLiteral(token: string): any {
  const t = token.trim();
  if (/^NULL$/i.test(t)) return null;
  if (/^TRUE$/i.test(t)) return 1;
  if (/^FALSE$/i.test(t)) return 0;
  if (t.startsWith("'") && t.endsWith("'") && t.length >= 2) {
    return t.slice(1, -1).replace(/''/g, "'");
  }
  if (/^[+-]?\d+$/.test(t)) {
    return parseInt(t, 10);
  }
  if (/^[+-]?(?:\d+\.\d*|\.\d+)$/.test(t)) {
    return parseFloat(t);
  }
  return t;
}

function findMatchingParen(str: string, openIdx: number): number {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (inSingle) {
      if (ch === "'" && str[i + 1] === "'") i++;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && str[i + 1] === '"') i++;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// ---------------------------------------------------------------------------
// Schema Parsing & Inferred Foreign Keys
// ---------------------------------------------------------------------------

function parseCreateTable(stmt: string): InternalTable | null {
  const headerMatch = stmt.match(
    /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s*\(/i
  );
  if (!headerMatch) return null;

  const tableName = unquoteIdent(headerMatch[1]);
  const openIdx = stmt.indexOf('(', headerMatch[0].length - 1);
  const closeIdx = findMatchingParen(stmt, openIdx);
  if (openIdx === -1 || closeIdx === -1) return null;

  const body = stmt.slice(openIdx + 1, closeIdx);
  const items = splitTopLevelCommas(body);

  const columns: SqlColumnSchema[] = [];
  const tablePrimaryKeys = new Set<string>();
  const tableForeignKeys: Array<{
    column: string;
    refTable: string;
    refColumn: string;
  }> = [];

  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;

    // Strip optional CONSTRAINT <name> prefix
    const withoutConstraint = trimmed.replace(
      /^CONSTRAINT\s+(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s+/i,
      ''
    );

    // Table-level PRIMARY KEY (...)
    const pkTableMatch = withoutConstraint.match(/^PRIMARY\s+KEY\s*\(([^)]+)\)/i);
    if (pkTableMatch) {
      for (const col of splitTopLevelCommas(pkTableMatch[1])) {
        tablePrimaryKeys.add(unquoteIdent(col).toLowerCase());
      }
      continue;
    }

    // Table-level FOREIGN KEY (col) REFERENCES ref_table(ref_col)
    const fkTableMatch = withoutConstraint.match(
      /^FOREIGN\s+KEY\s*\(\s*([^)]+)\s*\)\s+REFERENCES\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s*(?:\(\s*([^)]+)\s*\))?/i
    );
    if (fkTableMatch) {
      const fromCols = splitTopLevelCommas(fkTableMatch[1]).map(unquoteIdent);
      const refTable = unquoteIdent(fkTableMatch[2]);
      const refCols = fkTableMatch[3]
        ? splitTopLevelCommas(fkTableMatch[3]).map(unquoteIdent)
        : ['id'];
      for (let i = 0; i < fromCols.length; i++) {
        tableForeignKeys.push({
          column: fromCols[i],
          refTable,
          refColumn: refCols[i] || refCols[0] || 'id',
        });
      }
      continue;
    }

    // Skip other table-level constraints (UNIQUE (...), CHECK (...), INDEX ...)
    if (/^(?:UNIQUE|CHECK|INDEX|KEY)\b/i.test(withoutConstraint)) {
      continue;
    }

    // Column definition: col_name [TYPE[(len)]] [constraints...]
    const colMatch = trimmed.match(
      /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s*([\s\S]*)$/
    );
    if (!colMatch) continue;

    const colName = unquoteIdent(colMatch[1]);
    const rest = colMatch[2].trim();

    // Extract type up to first constraint keyword
    const typeMatch = rest.match(
      /^([a-zA-Z_][\w]*(?:\s*\([^)]*\))?)(?:\s+(?:PRIMARY|NOT|NULL|UNIQUE|DEFAULT|REFERENCES|CHECK|AUTOINCREMENT|AUTO_INCREMENT|COLLATE|GENERATED|AS)\b|$)/i
    );
    const colType = typeMatch ? typeMatch[1].toUpperCase() : (rest.split(/\s+/)[0] || 'TEXT').toUpperCase();

    const isPrimaryKey = /\bPRIMARY\s+KEY\b/i.test(rest);
    const isNotNull = isPrimaryKey || /\bNOT\s+NULL\b/i.test(rest);
    const isUnique = isPrimaryKey || /\bUNIQUE\b/i.test(rest);

    let references: SqlColumnSchema['references'] | undefined;
    const inlineRefMatch = rest.match(
      /\bREFERENCES\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s*(?:\(\s*([^)]+)\s*\))?/i
    );
    if (inlineRefMatch) {
      references = {
        table: unquoteIdent(inlineRefMatch[1]),
        column: inlineRefMatch[2] ? unquoteIdent(inlineRefMatch[2]) : 'id',
        inferred: false,
      };
    }

    columns.push({
      name: colName,
      type: colType,
      isPrimaryKey,
      isForeignKey: Boolean(references),
      isNotNull,
      isUnique,
      references,
    });
  }

  // Apply table-level PKs and FKs
  for (const col of columns) {
    if (tablePrimaryKeys.has(col.name.toLowerCase())) {
      col.isPrimaryKey = true;
      col.isNotNull = true;
    }
    const fk = tableForeignKeys.find((f) => f.column.toLowerCase() === col.name.toLowerCase());
    if (fk) {
      col.isForeignKey = true;
      col.references = {
        table: fk.refTable,
        column: fk.refColumn,
        inferred: false,
      };
    }
  }

  return {
    name: tableName,
    columns,
    rows: [],
    nextAutoId: 1,
  };
}

function resolveInferredForeignKeys(tables: Map<string, InternalTable>): void {
  const tableList = Array.from(tables.values());
  const byLowerName = new Map<string, InternalTable>();
  for (const t of tableList) {
    byLowerName.set(t.name.toLowerCase(), t);
  }

  for (const table of tableList) {
    for (const col of table.columns) {
      if (col.isForeignKey && col.references) continue;

      const lowerCol = col.name.toLowerCase();
      if (!lowerCol.endsWith('_id') || lowerCol.length <= 3) continue;

      const stem = lowerCol.slice(0, -3);
      const candidates = [
        stem,
        `${stem}s`,
        `${stem}es`,
        stem.endsWith('y') ? `${stem.slice(0, -1)}ies` : '',
      ].filter(Boolean);

      let matchedTable: InternalTable | undefined;
      for (const candidate of candidates) {
        const found = byLowerName.get(candidate);
        if (found && found.name.toLowerCase() !== table.name.toLowerCase()) {
          matchedTable = found;
          break;
        }
      }

      if (matchedTable) {
        const targetPk =
          matchedTable.columns.find((c) => c.isPrimaryKey) ||
          matchedTable.columns.find((c) => c.name.toLowerCase() === 'id') ||
          matchedTable.columns[0];

        if (targetPk) {
          col.isForeignKey = true;
          col.references = {
            table: matchedTable.name,
            column: targetPk.name,
            inferred: true,
          };
        }
      }
    }
  }
}

function buildErDiagramData(
  tables: Map<string, InternalTable>,
  activeTable?: string
): ErDiagramStructureData {
  resolveInferredForeignKeys(tables);

  const tableStates: SqlTableState[] = [];
  const relationships: SqlForeignKeyRelation[] = [];

  for (const t of tables.values()) {
    tableStates.push({
      name: t.name,
      columns: t.columns.map((c) => ({ ...c, references: c.references ? { ...c.references } : undefined })),
      rows: t.rows.slice(0, 50).map((r) => ({ ...r })),
      rowCount: t.rows.length,
    });

    for (const col of t.columns) {
      if (col.isForeignKey && col.references) {
        relationships.push({
          fromTable: t.name,
          fromColumn: col.name,
          toTable: col.references.table,
          toColumn: col.references.column,
          inferred: col.references.inferred,
          cardinality: col.isUnique ? 'one-to-one' : 'many-to-one',
        });
      }
    }
  }

  return {
    name: 'Database Schema (ER Diagram)',
    tables: tableStates,
    relationships,
    activeTable,
  };
}

// ---------------------------------------------------------------------------
// DML Execution (INSERT / UPDATE / DELETE)
// ---------------------------------------------------------------------------

function executeInsert(
  stmt: string,
  tables: Map<string, InternalTable>
): { tableName: string; insertedCount: number } | null {
  const match = stmt.match(
    /^INSERT\s+(?:OR\s+(?:IGNORE|REPLACE)\s+)?INTO\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s*(?:\(([^)]+)\))?\s*VALUES\s*([\s\S]+)$/i
  );
  if (!match) return null;

  const rawTableName = unquoteIdent(match[1]);
  const table = Array.from(tables.values()).find(
    (t) => t.name.toLowerCase() === rawTableName.toLowerCase()
  );
  if (!table) {
    throw new Error(`no such table: ${rawTableName}`);
  }

  const targetCols = match[2]
    ? splitTopLevelCommas(match[2]).map(unquoteIdent)
    : table.columns.map((c) => c.name);

  // Parse multiple value tuples: (1, 'a'), (2, 'b')
  const valuesSection = match[3].trim();
  const tuples: string[] = [];
  let idx = 0;
  while (idx < valuesSection.length) {
    const open = valuesSection.indexOf('(', idx);
    if (open === -1) break;
    const close = findMatchingParen(valuesSection, open);
    if (close === -1) break;
    tuples.push(valuesSection.slice(open + 1, close));
    idx = close + 1;
  }

  let insertedCount = 0;
  for (const tupleBody of tuples) {
    const rawVals = splitTopLevelCommas(tupleBody);
    const row: Record<string, any> = {};

    for (const col of table.columns) {
      row[col.name] = null;
    }

    for (let i = 0; i < targetCols.length; i++) {
      const colName = targetCols[i];
      const schemaCol = table.columns.find((c) => c.name.toLowerCase() === colName.toLowerCase());
      const actualKey = schemaCol ? schemaCol.name : colName;
      row[actualKey] = i < rawVals.length ? parseSqlLiteral(rawVals[i]) : null;
    }

    // Auto-assign INTEGER PRIMARY KEY if null
    const pkCol = table.columns.find((c) => c.isPrimaryKey && /INT/i.test(c.type));
    if (pkCol) {
      if (row[pkCol.name] === null || row[pkCol.name] === undefined) {
        row[pkCol.name] = table.nextAutoId++;
      } else if (typeof row[pkCol.name] === 'number' && row[pkCol.name] >= table.nextAutoId) {
        table.nextAutoId = row[pkCol.name] + 1;
      }
    }

    table.rows.push(row);
    insertedCount++;
  }

  return { tableName: table.name, insertedCount };
}

// ---------------------------------------------------------------------------
// Expression & Predicate Evaluator for ON / WHERE
// ---------------------------------------------------------------------------

function resolveColumnValue(expr: string, rowScope: Record<string, any>): any {
  const trimmed = expr.trim();

  // Literal check
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    /^[+-]?\d+(?:\.\d+)?$/.test(trimmed) ||
    /^(?:NULL|TRUE|FALSE)$/i.test(trimmed)
  ) {
    return parseSqlLiteral(trimmed);
  }

  // Exact qualified match (e.g. "u.id" or "users.id")
  if (trimmed in rowScope) {
    return rowScope[trimmed];
  }

  const lower = trimmed.toLowerCase();
  for (const [k, v] of Object.entries(rowScope)) {
    if (k.toLowerCase() === lower) return v;
  }

  // Unqualified fallback if key is "alias.col"
  if (!trimmed.includes('.')) {
    for (const [k, v] of Object.entries(rowScope)) {
      const dotIdx = k.indexOf('.');
      if (dotIdx !== -1 && k.slice(dotIdx + 1).toLowerCase() === lower) {
        return v;
      }
    }
  }

  return undefined;
}

function splitTopLevelLogical(expr: string, keyword: 'AND' | 'OR'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let start = 0;
  const kwLen = keyword.length;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (inSingle) {
      if (ch === "'" && expr[i + 1] === "'") i++;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && expr[i + 1] === '"') i++;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === '(') {
      depth++;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      continue;
    }

    if (depth === 0) {
      const before = i === 0 || /\s|\)/.test(expr[i - 1]);
      const slice = expr.slice(i, i + kwLen);
      const after = i + kwLen >= expr.length || /\s|\(/.test(expr[i + kwLen]);
      if (before && after && slice.toUpperCase() === keyword) {
        parts.push(expr.slice(start, i).trim());
        start = i + kwLen;
        i += kwLen - 1;
      }
    }
  }

  const tail = expr.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function evaluateAggregateExpr(
  expr: string,
  groupScopes: Record<string, any>[]
): { matched: boolean; value: any } {
  const m = expr.trim().match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([\s\S]+?)\s*\)$/i);
  if (!m) {
    return { matched: false, value: undefined };
  }
  const fn = m[1].toUpperCase();
  const rawArg = m[2].trim();
  const distinctMatch = rawArg.match(/^DISTINCT\s+([\s\S]+)$/i);
  const arg = distinctMatch ? distinctMatch[1].trim() : rawArg;
  if (fn === 'COUNT' && arg === '*') {
    return { matched: true, value: groupScopes.length };
  }
  let vals = groupScopes
    .map((s) => resolveColumnValue(arg, s))
    .filter((v) => v !== null && v !== undefined);
  if (distinctMatch) {
    const seen = new Set<string>();
    vals = vals.filter((v) => {
      const k = `${typeof v}:${String(v)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  if (fn === 'COUNT') return { matched: true, value: vals.length };
  if (fn === 'SUM') {
    return {
      matched: true,
      value: vals.length ? vals.reduce((a, b) => Number(a) + Number(b), 0) : null,
    };
  }
  if (fn === 'AVG') {
    return {
      matched: true,
      value: vals.length ? vals.reduce((a, b) => Number(a) + Number(b), 0) / vals.length : null,
    };
  }
  if (fn === 'MIN') {
    if (!vals.length) return { matched: true, value: null };
    const nums = vals.map(Number);
    if (!nums.some((n) => Number.isNaN(n))) {
      return { matched: true, value: Math.min(...nums) };
    }
    return { matched: true, value: vals.reduce((a, b) => (String(a) <= String(b) ? a : b)) };
  }
  if (fn === 'MAX') {
    if (!vals.length) return { matched: true, value: null };
    const nums = vals.map(Number);
    if (!nums.some((n) => Number.isNaN(n))) {
      return { matched: true, value: Math.max(...nums) };
    }
    return { matched: true, value: vals.reduce((a, b) => (String(a) >= String(b) ? a : b)) };
  }
  return { matched: false, value: undefined };
}

function evaluatePredicate(
  expr: string,
  rowScope: Record<string, any>,
  groupScopes?: Record<string, any>[]
): boolean {
  let t = expr.trim();
  if (!t) return true;

  // Strip outer redundant parens
  while (t.startsWith('(') && findMatchingParen(t, 0) === t.length - 1) {
    t = t.slice(1, -1).trim();
  }

  const orParts = splitTopLevelLogical(t, 'OR');
  if (orParts.length > 1) {
    return orParts.some((p) => evaluatePredicate(p, rowScope, groupScopes));
  }

  const andParts = splitTopLevelLogical(t, 'AND');
  if (andParts.length > 1) {
    return andParts.every((p) => evaluatePredicate(p, rowScope, groupScopes));
  }

  if (/^NOT\s+/i.test(t)) {
    return !evaluatePredicate(t.replace(/^NOT\s+/i, ''), rowScope, groupScopes);
  }

  const resolveOperand = (operand: string): any => {
    if (groupScopes) {
      const agg = evaluateAggregateExpr(operand, groupScopes);
      if (agg.matched) return agg.value;
    }
    return resolveColumnValue(operand, rowScope);
  };

  // IS NOT NULL / IS NULL
  const isNullMatch = t.match(/^([\s\S]+?)\s+IS\s+(NOT\s+)?NULL$/i);
  if (isNullMatch) {
    const val = resolveOperand(isNullMatch[1]);
    const isNull = val === null || val === undefined;
    return isNullMatch[2] ? !isNull : isNull;
  }

  // IN (...)
  const inMatch = t.match(/^([\s\S]+?)\s+(NOT\s+)?IN\s*\(([\s\S]+)\)$/i);
  if (inMatch) {
    const lhs = resolveOperand(inMatch[1]);
    if (lhs === null || lhs === undefined) return false;
    const list = splitTopLevelCommas(inMatch[3]).map(parseSqlLiteral);
    const found = list.some((v) => v === lhs || String(v) === String(lhs));
    return inMatch[2] ? !found : found;
  }

  // LIKE
  const likeMatch = t.match(/^([\s\S]+?)\s+(NOT\s+)?LIKE\s+([\s\S]+)$/i);
  if (likeMatch) {
    const lhs = resolveOperand(likeMatch[1]);
    const rhs = resolveOperand(likeMatch[3]);
    if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) return false;
    const escaped = String(rhs)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/%/g, '.*')
      .replace(/_/g, '.');
    const regex = new RegExp(`^${escaped}$`, 'i');
    const matched = regex.test(String(lhs));
    return likeMatch[2] ? !matched : matched;
  }

  // Binary comparison
  const cmpMatch = t.match(/^([\s\S]+?)\s*(!=|<>|<=|>=|=|<|>)\s*([\s\S]+)$/);
  if (cmpMatch) {
    const lhs = resolveOperand(cmpMatch[1]);
    const op = cmpMatch[2];
    const rhs = resolveOperand(cmpMatch[3]);

    // SQLite NULL comparison is always false for =, !=, <, >
    if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) {
      return false;
    }

    switch (op) {
      case '=':
        return lhs === rhs || (typeof lhs === 'number' && typeof rhs === 'number' && lhs === rhs);
      case '!=':
      case '<>':
        return lhs !== rhs;
      case '<':
        return lhs < rhs;
      case '<=':
        return lhs <= rhs;
      case '>':
        return lhs > rhs;
      case '>=':
        return lhs >= rhs;
      default:
        return false;
    }
  }

  const val = resolveOperand(t);
  return Boolean(val);
}

// ---------------------------------------------------------------------------
// SELECT + JOIN Parser & Step-by-Step Evaluator
// ---------------------------------------------------------------------------

function parseSelectStatement(stmt: string): {
  distinct: boolean;
  projections: SelectProjection[];
  fromTable: string;
  fromAlias: string;
  joins: JoinStepSpec[];
  whereClause?: string;
  groupBy?: string;
  havingClause?: string;
  orderBy?: string;
  limit?: number;
} | null {
  const selectMatch = stmt.match(/^SELECT\s+(DISTINCT\s+)?([\s\S]+?)\s+FROM\s+([\s\S]+)$/i);
  if (!selectMatch) return null;

  const distinct = Boolean(selectMatch[1]);
  const selectListRaw = selectMatch[2].trim();
  let rest = selectMatch[3].trim();

  // Extract trailing LIMIT, ORDER BY, HAVING, GROUP BY, WHERE (from end to start)
  let limit: number | undefined;
  const limitMatch = rest.match(/\s+LIMIT\s+(\d+)(?:\s+OFFSET\s+\d+)?\s*$/i);
  if (limitMatch) {
    limit = parseInt(limitMatch[1], 10);
    rest = rest.slice(0, limitMatch.index).trim();
  }

  let orderBy: string | undefined;
  const orderMatch = rest.match(/\s+ORDER\s+BY\s+([\s\S]+)$/i);
  if (orderMatch) {
    orderBy = orderMatch[1].trim();
    rest = rest.slice(0, orderMatch.index).trim();
  }

  let havingClause: string | undefined;
  const havingMatch = rest.match(/\s+HAVING\s+([\s\S]+)$/i);
  if (havingMatch) {
    havingClause = havingMatch[1].trim();
    rest = rest.slice(0, havingMatch.index).trim();
  }

  let groupBy: string | undefined;
  const groupMatch = rest.match(/\s+GROUP\s+BY\s+([\s\S]+)$/i);
  if (groupMatch) {
    groupBy = groupMatch[1].trim();
    rest = rest.slice(0, groupMatch.index).trim();
  }

  let whereClause: string | undefined;
  const whereMatch = rest.match(/\s+WHERE\s+([\s\S]+)$/i);
  if (whereMatch) {
    whereClause = whereMatch[1].trim();
    rest = rest.slice(0, whereMatch.index).trim();
  }

  // Parse FROM table [AS alias] and subsequent JOIN clauses
  const joinRegex =
    /\b(INNER\s+JOIN|LEFT\s+(?:OUTER\s+)?JOIN|RIGHT\s+(?:OUTER\s+)?JOIN|FULL\s+(?:OUTER\s+)?JOIN|CROSS\s+JOIN|JOIN)\b/gi;

  const splitPoints: Array<{ index: number; keyword: string; endIndex: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = joinRegex.exec(rest)) !== null) {
    splitPoints.push({
      index: m.index,
      keyword: m[1].toUpperCase().replace(/\s+/g, ' '),
      endIndex: m.index + m[0].length,
    });
  }

  const fromSegment = (splitPoints.length > 0 ? rest.slice(0, splitPoints[0].index) : rest).trim();
  const fromParts = fromSegment.match(
    /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s+(?:AS\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*))?$/i
  );
  if (!fromParts) return null;

  const fromTable = unquoteIdent(fromParts[1]);
  const fromAlias = fromParts[2] ? unquoteIdent(fromParts[2]) : fromTable;

  const joins: JoinStepSpec[] = [];
  for (let i = 0; i < splitPoints.length; i++) {
    const sp = splitPoints[i];
    const nextStart = i + 1 < splitPoints.length ? splitPoints[i + 1].index : rest.length;
    const segment = rest.slice(sp.endIndex, nextStart).trim();

    let joinType: JoinStepSpec['joinType'] = 'INNER';
    if (sp.keyword.startsWith('LEFT')) joinType = 'LEFT';
    else if (sp.keyword.startsWith('RIGHT')) joinType = 'RIGHT';
    else if (sp.keyword.startsWith('FULL')) joinType = 'FULL';
    else if (sp.keyword.startsWith('CROSS')) joinType = 'CROSS';

    const joinSegMatch = segment.match(
      /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s+(?:AS\s+)?(?!ON\b|USING\b)([a-zA-Z_][\w$]*|"[^"]+"|`[^`]+`))?(?:\s+(?:ON\s+([\s\S]+)|USING\s*\(\s*([^)]+)\s*\)))?$/i
    );
    if (!joinSegMatch) continue;

    const tableName = unquoteIdent(joinSegMatch[1]);
    const alias = joinSegMatch[2] ? unquoteIdent(joinSegMatch[2]) : tableName;
    const onCondition = joinSegMatch[3]?.trim();
    const usingColumn = joinSegMatch[4] ? unquoteIdent(joinSegMatch[4]) : undefined;

    joins.push({
      joinType,
      tableName,
      alias,
      onCondition: onCondition || (usingColumn ? `${fromAlias}.${usingColumn} = ${alias}.${usingColumn}` : undefined),
      usingColumn,
    });
  }

  // Parse projections
  const projections: SelectProjection[] = splitTopLevelCommas(selectListRaw).map((rawProj) => {
    const asMatch = rawProj.match(/^([\s\S]+?)\s+AS\s+("[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*)$/i);
    if (asMatch) {
      return { expr: asMatch[1].trim(), alias: unquoteIdent(asMatch[2]) };
    }
    const dotIdx = rawProj.lastIndexOf('.');
    const defaultAlias =
      rawProj === '*'
        ? '*'
        : dotIdx !== -1 && !rawProj.includes('(')
          ? unquoteIdent(rawProj.slice(dotIdx + 1))
          : rawProj;
    return { expr: rawProj, alias: defaultAlias };
  });

  return {
    distinct,
    projections,
    fromTable,
    fromAlias,
    joins,
    whereClause,
    groupBy,
    havingClause,
    orderBy,
    limit,
  };
}

function projectRows(
  scopes: Record<string, any>[],
  orderedColumns: string[],
  projections: SelectProjection[],
  distinct: boolean,
  orderBy?: string,
  limit?: number,
  groupBy?: string,
  havingClause?: string
): { columns: string[]; rows: Record<string, any>[] } {
  const hasAggregate = projections.some((p) =>
    /^(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(p.expr)
  );
  const groupByCols = groupBy ? splitTopLevelCommas(groupBy).filter(Boolean) : [];
  const hasGroupBy = groupByCols.length > 0;

  let projected: Record<string, any>[] = [];
  let resultCols: string[] = [];

  if (hasGroupBy || hasAggregate) {
    resultCols = projections.map((p) => p.alias);

    const evaluateGroup = (groupScopes: Record<string, any>[]): Record<string, any> => {
      const aggRow: Record<string, any> = {};
      for (const p of projections) {
        const agg = evaluateAggregateExpr(p.expr, groupScopes);
        if (!agg.matched) {
          const val = groupScopes[0] ? resolveColumnValue(p.expr, groupScopes[0]) : null;
          aggRow[p.alias] = val === undefined ? null : val;
        } else {
          aggRow[p.alias] = agg.value;
        }
      }
      return aggRow;
    };

    let buckets: Record<string, any>[][];
    if (hasGroupBy) {
      const groups = new Map<string, Record<string, any>[]>();
      for (const scope of scopes) {
        const keyParts = groupByCols.map((col) => {
          const val = resolveColumnValue(col, scope);
          return val === null || val === undefined ? 'null:' : `${typeof val}:${String(val)}`;
        });
        const key = JSON.stringify(keyParts);
        let bucket = groups.get(key);
        if (!bucket) {
          bucket = [];
          groups.set(key, bucket);
        }
        bucket.push(scope);
      }
      buckets = Array.from(groups.values());
    } else {
      buckets = [scopes];
    }

    projected = [];
    for (const groupScopes of buckets) {
      const aggRow = evaluateGroup(groupScopes);
      if (havingClause) {
        const havingScope: Record<string, any> = {
          ...(groupScopes[0] || {}),
          ...aggRow,
        };
        if (!evaluatePredicate(havingClause, havingScope, groupScopes)) {
          continue;
        }
      }
      projected.push(aggRow);
    }
  } else {
    // Expand * projections
    const expanded: Array<{ expr: string; key: string }> = [];
    for (const p of projections) {
      if (p.expr === '*') {
        for (const col of orderedColumns) {
          const shortName = col.includes('.') ? col.split('.').slice(1).join('.') : col;
          const collision = expanded.some((e) => e.key === shortName);
          expanded.push({ expr: col, key: collision ? col : shortName });
        }
      } else if (p.expr.endsWith('.*')) {
        const prefix = p.expr.slice(0, -2).toLowerCase();
        for (const col of orderedColumns) {
          if (col.toLowerCase().startsWith(`${prefix}.`)) {
            const shortName = col.split('.').slice(1).join('.');
            const collision = expanded.some((e) => e.key === shortName);
            expanded.push({ expr: col, key: collision ? col : shortName });
          }
        }
      } else {
        const collision = expanded.some((e) => e.key === p.alias);
        expanded.push({ expr: p.expr, key: collision ? p.expr : p.alias });
      }
    }

    resultCols = expanded.map((e) => e.key);
    projected = scopes.map((scope) => {
      const row: Record<string, any> = {};
      for (const item of expanded) {
        const val = resolveColumnValue(item.expr, scope);
        row[item.key] = val === undefined ? null : val;
      }
      return row;
    });
  }

  if (distinct) {
    const seen = new Set<string>();
    projected = projected.filter((r) => {
      const sig = JSON.stringify(r);
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }

  if (orderBy) {
    const exprAliasMap = new Map(
      projections.map((p) => [p.expr.replace(/\s+/g, ' ').trim().toLowerCase(), p.alias])
    );
    const orderSpecs = splitTopLevelCommas(orderBy).map((part) => {
      const m = part.match(/^([\s\S]+?)(?:\s+(ASC|DESC))?$/i);
      return {
        col: m ? m[1].trim() : part.trim(),
        desc: m?.[2]?.toUpperCase() === 'DESC',
      };
    });
    projected.sort((a, b) => {
      for (const spec of orderSpecs) {
        const short = spec.col.includes('.') ? spec.col.split('.').pop()! : spec.col;
        const aliasCol = exprAliasMap.get(spec.col.replace(/\s+/g, ' ').trim().toLowerCase());
        const va = a[spec.col] ?? a[short] ?? (aliasCol ? a[aliasCol] : undefined);
        const vb = b[spec.col] ?? b[short] ?? (aliasCol ? b[aliasCol] : undefined);
        if (va === vb) continue;
        if (va === null || va === undefined) return spec.desc ? 1 : -1;
        if (vb === null || vb === undefined) return spec.desc ? -1 : 1;
        const cmp = va < vb ? -1 : 1;
        return spec.desc ? -cmp : cmp;
      }
      return 0;
    });
  }

  if (typeof limit === 'number' && limit >= 0) {
    projected = projected.slice(0, limit);
  }

  return { columns: resultCols, rows: projected };
}

// ---------------------------------------------------------------------------
// Optional Default Practice Seed (only if referenced without CREATE TABLE)
// ---------------------------------------------------------------------------

function maybeSeedPracticeTable(
  tableName: string,
  tables: Map<string, InternalTable>
): InternalTable | undefined {
  const lower = tableName.toLowerCase();
  const existing = Array.from(tables.values()).find((t) => t.name.toLowerCase() === lower);
  if (existing) return existing;

  if (lower === 'students') {
    const tbl: InternalTable = {
      name: 'students',
      columns: [
        { name: 'id', type: 'INTEGER', isPrimaryKey: true, isForeignKey: false, isNotNull: true, isUnique: true },
        { name: 'name', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: true, isUnique: false },
        { name: 'email', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: true },
        { name: 'major', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: false },
        { name: 'gpa', type: 'REAL', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: false },
      ],
      rows: [
        { id: 1, name: 'Alex Morgan', email: 'alex.morgan@cortex.edu', major: 'Computer Science', gpa: 3.85 },
        { id: 2, name: 'Jordan Lee', email: 'jordan.lee@cortex.edu', major: 'Data Science', gpa: 3.92 },
        { id: 3, name: 'Taylor Swift', email: 'taylor.s@cortex.edu', major: 'Software Engineering', gpa: 3.74 },
        { id: 4, name: 'Devon Patel', email: 'devon.p@cortex.edu', major: 'Computer Science', gpa: 3.65 },
        { id: 5, name: 'Casey Zhang', email: 'casey.z@cortex.edu', major: 'Information Systems', gpa: 3.5 },
      ],
      nextAutoId: 6,
    };
    tables.set('students', tbl);
    return tbl;
  }

  if (lower === 'courses') {
    const tbl: InternalTable = {
      name: 'courses',
      columns: [
        { name: 'id', type: 'INTEGER', isPrimaryKey: true, isForeignKey: false, isNotNull: true, isUnique: true },
        { name: 'course_code', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: true, isUnique: true },
        { name: 'title', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: true, isUnique: false },
        { name: 'credits', type: 'INTEGER', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: false },
        { name: 'department', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: false },
      ],
      rows: [
        { id: 101, course_code: 'CS101', title: 'Intro to Computer Science', credits: 4, department: 'Computer Science' },
        { id: 102, course_code: 'CS201', title: 'Data Structures & Algorithms', credits: 4, department: 'Computer Science' },
        { id: 103, course_code: 'DS105', title: 'Database Management Systems', credits: 3, department: 'Data Science' },
        { id: 104, course_code: 'SE301', title: 'Cloud Software Engineering', credits: 3, department: 'Software Engineering' },
        { id: 105, course_code: 'AI401', title: 'Machine Learning Foundations', credits: 4, department: 'Artificial Intelligence' },
      ],
      nextAutoId: 106,
    };
    tables.set('courses', tbl);
    return tbl;
  }

  if (lower === 'enrollments') {
    const tbl: InternalTable = {
      name: 'enrollments',
      columns: [
        { name: 'id', type: 'INTEGER', isPrimaryKey: true, isForeignKey: false, isNotNull: true, isUnique: true },
        {
          name: 'student_id',
          type: 'INTEGER',
          isPrimaryKey: false,
          isForeignKey: true,
          isNotNull: false,
          isUnique: false,
          references: { table: 'students', column: 'id', inferred: false },
        },
        {
          name: 'course_id',
          type: 'INTEGER',
          isPrimaryKey: false,
          isForeignKey: true,
          isNotNull: false,
          isUnique: false,
          references: { table: 'courses', column: 'id', inferred: false },
        },
        { name: 'grade', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: false },
        { name: 'semester', type: 'TEXT', isPrimaryKey: false, isForeignKey: false, isNotNull: false, isUnique: false },
      ],
      rows: [
        { id: 1, student_id: 1, course_id: 101, grade: 'A', semester: 'Fall 2024' },
        { id: 2, student_id: 1, course_id: 103, grade: 'A-', semester: 'Fall 2024' },
        { id: 3, student_id: 2, course_id: 102, grade: 'A', semester: 'Fall 2024' },
        { id: 4, student_id: 2, course_id: 103, grade: 'A+', semester: 'Fall 2024' },
        { id: 5, student_id: 3, course_id: 101, grade: 'B+', semester: 'Fall 2024' },
        { id: 6, student_id: 4, course_id: 104, grade: 'A', semester: 'Spring 2025' },
        { id: 7, student_id: 5, course_id: 103, grade: 'B', semester: 'Spring 2025' },
      ],
      nextAutoId: 8,
    };
    tables.set('enrollments', tbl);
    return tbl;
  }

  return undefined;
}

// ---------------------------------------------------------------------------
// Core Synchronous SQL Tracer
// ---------------------------------------------------------------------------

export function traceSqlProgramSync(
  code: string,
  options: TraceSqlOptions = {}
): TraceSession {
  const startTime = Date.now();
  const sessionId = `sql_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const targetFile = options.file || 'main.sql';
  const events: TraceEvent[] = [];
  let seq = 0;
  let stdoutAcc = options.stdout || '';
  let stderrAcc = options.stderr || '';
  let hasError = Boolean(options.exitCode && options.exitCode !== 0);

  const pushEvent = (
    partial: Omit<TraceEvent, 'id' | 'seq' | 'sessionId' | 'timestamp' | 'file'>
  ) => {
    seq += 1;
    events.push({
      id: `evt_${seq}`,
      seq,
      sessionId,
      timestamp: Date.now(),
      file: targetFile,
      ...partial,
    });
  };

  const statements = splitSqlStatementsWithLines(code || '');
  const tables = new Map<string, InternalTable>();

  pushEvent({
    type: 'program_start',
    line: statements[0]?.startLine || 1,
    rawDetails: 'SQL Execution Started',
  });

  if (statements.length === 0) {
    if (stderrAcc) {
      hasError = true;
      pushEvent({
        type: 'exception',
        line: 1,
        exception: {
          type: 'SqlError',
          message: stderrAcc,
          line: 1,
        },
      });
    }
    pushEvent({
      type: 'program_end',
      line: 1,
      rawDetails: 'SQL Execution Completed (no statements)',
    });

    return {
      sessionId,
      status: hasError ? 'runtime_error' : 'success',
      events,
      metadata: {
        language: 'sql',
        runtimeVersion: '3.27.2',
        adapterName: 'SQLite Query & Schema Execution Tracer',
        totalEvents: events.length,
        truncated: false,
        maxEventsLimit: 1000,
        executionTimeMs: options.executionTimeMs ?? Date.now() - startTime,
        capabilities: SQL_TRACING_CAPABILITIES,
        completeness: 'full',
        warnings: [],
      },
      exitCode: hasError ? (options.exitCode || 1) : 0,
      stdout: stdoutAcc,
      stderr: stderrAcc,
    };
  }

  for (const stmt of statements) {
    const cleaned = stmt.cleaned;

    try {
      // 1. CREATE TABLE -> Schema Setup
      if (/^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\b/i.test(cleaned)) {
        const parsedTable = parseCreateTable(cleaned);
        if (parsedTable) {
          tables.set(parsedTable.name, parsedTable);
          const erData = buildErDiagramData(tables, parsedTable.name);
          const explicitFks = parsedTable.columns.filter((c) => c.isForeignKey && !c.references?.inferred).length;
          const inferredFks = parsedTable.columns.filter((c) => c.isForeignKey && c.references?.inferred).length;

          pushEvent({
            type: 'line_executed',
            line: stmt.startLine,
            variable: {
              name: parsedTable.name,
              value: parsedTable.columns.map((c) => `${c.name}:${c.type}`),
              type: 'sql_schema',
            },
            structureHint: {
              category: 'er_diagram',
              label: `Schema Setup: ${parsedTable.name}`,
              data: erData,
            },
            rawDetails: `Schema Setup: Created table "${parsedTable.name}" (${parsedTable.columns.length} columns, ${explicitFks} explicit FK, ${inferredFks} inferred FK)`,
          });
          continue;
        }
      }

      // 2. DROP TABLE
      const dropMatch = cleaned.match(
        /^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)/i
      );
      if (dropMatch) {
        const name = unquoteIdent(dropMatch[1]);
        for (const k of Array.from(tables.keys())) {
          if (k.toLowerCase() === name.toLowerCase()) {
            tables.delete(k);
          }
        }
        pushEvent({
          type: 'line_executed',
          line: stmt.startLine,
          structureHint: {
            category: 'er_diagram',
            label: `Schema Update: Dropped ${name}`,
            data: buildErDiagramData(tables),
          },
          rawDetails: `Schema Setup: Dropped table "${name}"`,
        });
        continue;
      }

      // 3. INSERT INTO -> Table Population
      if (/^INSERT\s+/i.test(cleaned)) {
        const ins = executeInsert(cleaned, tables);
        if (ins) {
          const tbl = tables.get(ins.tableName)!;
          const erData = buildErDiagramData(tables, tbl.name);
          pushEvent({
            type: 'collection_changed',
            line: stmt.startLine,
            collection: {
              name: tbl.name,
              type: 'list',
              operation: 'insert',
              size: tbl.rows.length,
              elements: tbl.rows.map((r) => ({ ...r })),
            },
            variable: {
              name: tbl.name,
              value: tbl.rows.map((r) => ({ ...r })),
              type: 'sql_table',
            },
            structureHint: {
              category: 'er_diagram',
              label: `Table Population: ${tbl.name} (${tbl.rows.length} rows)`,
              data: erData,
            },
            rawDetails: `Table Population: Inserted ${ins.insertedCount} row(s) into "${tbl.name}" (total ${tbl.rows.length})`,
          });
          continue;
        }
      }

      // 4. UPDATE / DELETE -> Table Population Mutation
      const updateMatch = cleaned.match(
        /^UPDATE\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i
      );
      if (updateMatch) {
        const rawName = unquoteIdent(updateMatch[1]);
        const tbl = maybeSeedPracticeTable(rawName, tables);
        if (!tbl) throw new Error(`no such table: ${rawName}`);

        const assignments = splitTopLevelCommas(updateMatch[2]).map((a) => {
          const eqIdx = a.indexOf('=');
          return {
            col: unquoteIdent(a.slice(0, eqIdx)),
            val: parseSqlLiteral(a.slice(eqIdx + 1)),
          };
        });

        let updatedCount = 0;
        for (const row of tbl.rows) {
          if (!updateMatch[3] || evaluatePredicate(updateMatch[3], row)) {
            for (const assign of assignments) {
              const targetKey =
                tbl.columns.find((c) => c.name.toLowerCase() === assign.col.toLowerCase())?.name ||
                assign.col;
              row[targetKey] = assign.val;
            }
            updatedCount++;
          }
        }

        pushEvent({
          type: 'collection_changed',
          line: stmt.startLine,
          collection: {
            name: tbl.name,
            type: 'list',
            operation: 'update',
            size: tbl.rows.length,
            elements: tbl.rows.map((r) => ({ ...r })),
          },
          variable: {
            name: tbl.name,
            value: tbl.rows.map((r) => ({ ...r })),
            type: 'sql_table',
          },
          structureHint: {
            category: 'er_diagram',
            label: `Table Update: ${tbl.name} (${updatedCount} updated)`,
            data: buildErDiagramData(tables, tbl.name),
          },
          rawDetails: `Table Population: Updated ${updatedCount} row(s) in "${tbl.name}"`,
        });
        continue;
      }

      const deleteMatch = cleaned.match(
        /^DELETE\s+FROM\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s+WHERE\s+([\s\S]+))?$/i
      );
      if (deleteMatch) {
        const rawName = unquoteIdent(deleteMatch[1]);
        const tbl = maybeSeedPracticeTable(rawName, tables);
        if (!tbl) throw new Error(`no such table: ${rawName}`);

        const before = tbl.rows.length;
        tbl.rows = deleteMatch[2]
          ? tbl.rows.filter((row) => !evaluatePredicate(deleteMatch[2], row))
          : [];
        const deletedCount = before - tbl.rows.length;

        pushEvent({
          type: 'collection_changed',
          line: stmt.startLine,
          collection: {
            name: tbl.name,
            type: 'list',
            operation: 'remove',
            size: tbl.rows.length,
            elements: tbl.rows.map((r) => ({ ...r })),
          },
          variable: {
            name: tbl.name,
            value: tbl.rows.map((r) => ({ ...r })),
            type: 'sql_table',
          },
          structureHint: {
            category: 'er_diagram',
            label: `Table Delete: ${tbl.name} (${deletedCount} removed)`,
            data: buildErDiagramData(tables, tbl.name),
          },
          rawDetails: `Table Population: Deleted ${deletedCount} row(s) from "${tbl.name}"`,
        });
        continue;
      }

      // 5. SELECT ... FROM ... [JOIN ...] -> Join/Filter Evaluation -> Result Output
      if (/^SELECT\b/i.test(cleaned)) {
        const parsedSelect = parseSelectStatement(cleaned);
        if (parsedSelect) {
          const leftTbl = maybeSeedPracticeTable(parsedSelect.fromTable, tables);
          if (!leftTbl) {
            throw new Error(`no such table: ${parsedSelect.fromTable}`);
          }

          let currentCols = leftTbl.columns.map((c) => `${parsedSelect.fromAlias}.${c.name}`);
          let currentScopes: Record<string, any>[] = leftTbl.rows.map((r) => {
            const scope: Record<string, any> = {};
            for (const c of leftTbl.columns) {
              scope[`${parsedSelect.fromAlias}.${c.name}`] = r[c.name] ?? null;
            }
            return scope;
          });
          let currentLeftDisplayRows = leftTbl.rows.map((r) => ({ ...r }));
          let currentLeftCols = leftTbl.columns.map((c) => c.name);
          let currentLeftLabel = leftTbl.name;
          let currentLeftAlias = parsedSelect.fromAlias;

          let lastJoinHint: SqlJoinStructureData | undefined;

          if (parsedSelect.joins.length > 0) {
            for (const join of parsedSelect.joins) {
              const rightTbl = maybeSeedPracticeTable(join.tableName, tables);
              if (!rightTbl) {
                throw new Error(`no such table: ${join.tableName}`);
              }

              const rightColsQualified = rightTbl.columns.map((c) => `${join.alias}.${c.name}`);
              const matches: SqlJoinRowMatch[] = [];
              const nextScopes: Record<string, any>[] = [];
              const rightMatchedIndices = new Set<number>();

              for (let li = 0; li < currentScopes.length; li++) {
                const lScope = currentScopes[li];
                const lDisplay = currentLeftDisplayRows[li];
                let leftMatchedAny = false;

                for (let ri = 0; ri < rightTbl.rows.length; ri++) {
                  const rRow = rightTbl.rows[ri];
                  const combinedScope: Record<string, any> = { ...lScope };
                  for (const rc of rightTbl.columns) {
                    combinedScope[`${join.alias}.${rc.name}`] = rRow[rc.name] ?? null;
                  }

                  const isMatch =
                    join.joinType === 'CROSS' || !join.onCondition
                      ? true
                      : evaluatePredicate(join.onCondition, combinedScope);

                  if (isMatch) {
                    leftMatchedAny = true;
                    rightMatchedIndices.add(ri);
                    nextScopes.push(combinedScope);
                    matches.push({
                      leftRowIndex: li,
                      rightRowIndex: ri,
                      leftRow: lDisplay,
                      rightRow: { ...rRow },
                      matched: true,
                      nullPaddedSide: null,
                      passedFilter: true,
                      outputRow: combinedScope,
                    });
                  }
                }

                if (!leftMatchedAny && (join.joinType === 'LEFT' || join.joinType === 'FULL')) {
                  const paddedScope: Record<string, any> = { ...lScope };
                  const nullRight: Record<string, any> = {};
                  for (const rc of rightTbl.columns) {
                    paddedScope[`${join.alias}.${rc.name}`] = null;
                    nullRight[rc.name] = null;
                  }
                  nextScopes.push(paddedScope);
                  matches.push({
                    leftRowIndex: li,
                    rightRowIndex: null,
                    leftRow: lDisplay,
                    rightRow: nullRight,
                    matched: false,
                    nullPaddedSide: 'right',
                    passedFilter: true,
                    outputRow: paddedScope,
                  });
                }
              }

              if (join.joinType === 'RIGHT' || join.joinType === 'FULL') {
                for (let ri = 0; ri < rightTbl.rows.length; ri++) {
                  if (!rightMatchedIndices.has(ri)) {
                    const rRow = rightTbl.rows[ri];
                    const paddedScope: Record<string, any> = {};
                    const nullLeft: Record<string, any> = {};
                    for (const lc of currentCols) {
                      paddedScope[lc] = null;
                    }
                    for (const lcShort of currentLeftCols) {
                      nullLeft[lcShort] = null;
                    }
                    for (const rc of rightTbl.columns) {
                      paddedScope[`${join.alias}.${rc.name}`] = rRow[rc.name] ?? null;
                    }
                    nextScopes.push(paddedScope);
                    matches.push({
                      leftRowIndex: null,
                      rightRowIndex: ri,
                      leftRow: nullLeft,
                      rightRow: { ...rRow },
                      matched: false,
                      nullPaddedSide: 'left',
                      passedFilter: true,
                      outputRow: paddedScope,
                    });
                  }
                }
              }

              const joinedCols = [...currentCols, ...rightColsQualified];
              const isLastJoin = join === parsedSelect.joins[parsedSelect.joins.length - 1];

              // Apply WHERE filter on final join step
              let filteredScopes = nextScopes;
              let filteredOutCount = 0;
              if (isLastJoin && parsedSelect.whereClause) {
                filteredScopes = [];
                for (const m of matches) {
                  if (m.outputRow && evaluatePredicate(parsedSelect.whereClause, m.outputRow)) {
                    m.passedFilter = true;
                    filteredScopes.push(m.outputRow);
                  } else {
                    m.passedFilter = false;
                    filteredOutCount++;
                  }
                }
              }

              const projectedPreview = projectRows(
                filteredScopes,
                joinedCols,
                isLastJoin ? parsedSelect.projections : [{ expr: '*', alias: '*' }],
                isLastJoin ? parsedSelect.distinct : false,
                isLastJoin ? parsedSelect.orderBy : undefined,
                isLastJoin ? parsedSelect.limit : undefined,
                isLastJoin ? parsedSelect.groupBy : undefined,
                isLastJoin ? parsedSelect.havingClause : undefined
              );

              lastJoinHint = {
                name: `${join.joinType} JOIN: ${currentLeftLabel} + ${rightTbl.name}`,
                joinType: join.joinType,
                leftTable: {
                  name: currentLeftLabel,
                  alias: currentLeftAlias,
                  columns: currentLeftCols,
                  rows: currentLeftDisplayRows,
                },
                rightTable: {
                  name: rightTbl.name,
                  alias: join.alias,
                  columns: rightTbl.columns.map((c) => c.name),
                  rows: rightTbl.rows.map((r) => ({ ...r })),
                },
                onCondition: join.onCondition,
                whereClause: isLastJoin ? parsedSelect.whereClause : undefined,
                matches,
                matchedCount: matches.filter((m) => m.matched).length,
                nullPaddedCount: matches.filter((m) => m.nullPaddedSide !== null).length,
                filteredOutCount,
                resultColumns: projectedPreview.columns,
                resultRows: projectedPreview.rows,
              };

              pushEvent({
                type: 'line_executed',
                line: stmt.startLine,
                variable: {
                  name: 'join_evaluation',
                  value: `${lastJoinHint.matchedCount} matched, ${lastJoinHint.nullPaddedCount} NULL-padded`,
                  type: 'sql_join',
                },
                structureHint: {
                  category: 'sql_join',
                  label: lastJoinHint.name,
                  data: lastJoinHint,
                },
                rawDetails: `Join Evaluation: ${join.joinType} JOIN ${rightTbl.name}${join.onCondition ? ` ON ${join.onCondition}` : ''} -> ${lastJoinHint.matchedCount} matched, ${lastJoinHint.nullPaddedCount} NULL-padded`,
              });

              currentCols = joinedCols;
              currentScopes = filteredScopes;
              currentLeftLabel = `${currentLeftLabel}+${rightTbl.name}`;
              currentLeftAlias = join.alias;
              currentLeftCols = joinedCols;
              currentLeftDisplayRows = nextScopes;
            }

            // Final Result Output step
            const finalColumns = lastJoinHint!.resultColumns;
            const finalRows = lastJoinHint!.resultRows;
            const formatted = formatResultRows(finalColumns, finalRows);
            if (!options.stdout) stdoutAcc += (stdoutAcc ? '\n' : '') + formatted;

            pushEvent({
              type: 'output',
              line: stmt.startLine,
              output: {
                stream: 'stdout',
                text: formatted + '\n',
              },
              variable: {
                name: 'query_result',
                value: finalRows,
                type: 'sql_result',
              },
              structureHint: {
                category: 'sql_join',
                label: `Result Output (${finalRows.length} rows)`,
                data: lastJoinHint,
              },
              rawDetails: `Result Output: Returned ${finalRows.length} row(s) across ${finalColumns.length} column(s)`,
            });
            continue;
          }

          // Single-table SELECT (no JOIN)
          const matches: SqlJoinRowMatch[] = [];
          const filteredScopes: Record<string, any>[] = [];
          let filteredOutCount = 0;

          for (let li = 0; li < currentScopes.length; li++) {
            const scope = currentScopes[li];
            const passed = !parsedSelect.whereClause || evaluatePredicate(parsedSelect.whereClause, scope);
            if (passed) {
              filteredScopes.push(scope);
            } else {
              filteredOutCount++;
            }
            matches.push({
              leftRowIndex: li,
              rightRowIndex: null,
              leftRow: currentLeftDisplayRows[li],
              rightRow: null,
              matched: passed,
              nullPaddedSide: null,
              passedFilter: passed,
              outputRow: passed ? scope : null,
            });
          }

          if (parsedSelect.whereClause) {
            const filterHint: SqlJoinStructureData = {
              name: `Filter Evaluation: ${leftTbl.name}`,
              joinType: 'SCAN',
              leftTable: {
                name: leftTbl.name,
                alias: parsedSelect.fromAlias,
                columns: currentLeftCols,
                rows: currentLeftDisplayRows,
              },
              whereClause: parsedSelect.whereClause,
              matches,
              matchedCount: filteredScopes.length,
              nullPaddedCount: 0,
              filteredOutCount,
              resultColumns: currentLeftCols,
              resultRows: filteredScopes,
            };

            pushEvent({
              type: 'line_executed',
              line: stmt.startLine,
              structureHint: {
                category: 'sql_join',
                label: `Filter Evaluation: WHERE ${parsedSelect.whereClause}`,
                data: filterHint,
              },
              rawDetails: `Filter Evaluation: ${filteredScopes.length} row(s) passed WHERE ${parsedSelect.whereClause} (${filteredOutCount} filtered out)`,
            });
          }

          const finalRes = projectRows(
            filteredScopes,
            currentCols,
            parsedSelect.projections,
            parsedSelect.distinct,
            parsedSelect.orderBy,
            parsedSelect.limit,
            parsedSelect.groupBy,
            parsedSelect.havingClause
          );

          const scanResultHint: SqlJoinStructureData = {
            name: `Query Result: ${leftTbl.name}`,
            joinType: 'SCAN',
            leftTable: {
              name: leftTbl.name,
              alias: parsedSelect.fromAlias,
              columns: currentLeftCols,
              rows: currentLeftDisplayRows,
            },
            whereClause: parsedSelect.whereClause,
            matches,
            matchedCount: filteredScopes.length,
            nullPaddedCount: 0,
            filteredOutCount,
            resultColumns: finalRes.columns,
            resultRows: finalRes.rows,
          };

          const formatted = formatResultRows(finalRes.columns, finalRes.rows);
          if (!options.stdout) stdoutAcc += (stdoutAcc ? '\n' : '') + formatted;

          pushEvent({
            type: 'output',
            line: stmt.startLine,
            output: {
              stream: 'stdout',
              text: formatted + '\n',
            },
            variable: {
              name: 'query_result',
              value: finalRes.rows,
              type: 'sql_result',
            },
            structureHint: {
              category: 'sql_join',
              label: `Result Output (${finalRes.rows.length} rows)`,
              data: scanResultHint,
            },
            rawDetails: `Result Output: Returned ${finalRes.rows.length} row(s) from "${leftTbl.name}"`,
          });
          continue;
        }
      }

      // Fallback for other SQL statements (PRAGMA, CREATE INDEX, etc.)
      pushEvent({
        type: 'line_executed',
        line: stmt.startLine,
        rawDetails: `Executed SQL statement on line ${stmt.startLine}`,
      });
    } catch (err: any) {
      hasError = true;
      const msg = err?.message || 'SQL execution error';
      stderrAcc = stderrAcc ? `${stderrAcc}\n${msg}` : msg;
      pushEvent({
        type: 'exception',
        line: stmt.startLine,
        exception: {
          type: 'SqlExecutionError',
          message: msg,
          line: stmt.startLine,
        },
        rawDetails: `Error on line ${stmt.startLine}: ${msg}`,
      });
    }
  }

  pushEvent({
    type: 'program_end',
    line: statements[statements.length - 1]?.endLine || 1,
    rawDetails: hasError ? 'SQL Execution Finished with Errors' : 'SQL Execution Completed',
  });

  return {
    sessionId,
    status: hasError ? 'runtime_error' : 'success',
    events,
    metadata: {
      language: 'sql',
      runtimeVersion: '3.27.2',
      adapterName: 'SQLite Query & Schema Execution Tracer',
      totalEvents: events.length,
      truncated: false,
      maxEventsLimit: 1000,
      executionTimeMs: options.executionTimeMs ?? Date.now() - startTime,
      capabilities: SQL_TRACING_CAPABILITIES,
      completeness: 'full',
      warnings: [],
    },
    exitCode: hasError ? (options.exitCode || 1) : 0,
    stdout: stdoutAcc.trim(),
    stderr: stderrAcc.trim(),
  };
}

function formatResultRows(columns: string[], rows: Record<string, any>[]): string {
  if (columns.length === 0) return '';
  const header = columns.join(' | ');
  const body = rows.map((r) =>
    columns.map((c) => (r[c] === null || r[c] === undefined ? 'NULL' : String(r[c]))).join(' | ')
  );
  return [header, ...body].join('\n');
}

// ---------------------------------------------------------------------------
// Async SQL Tracer (Uses SQLite in Node/API when available + Pure-JS Trace)
// ---------------------------------------------------------------------------

export async function traceSqlProgram(
  code: string,
  options: TraceSqlOptions = {}
): Promise<TraceSession> {
  const startTime = Date.now();
  const isNode =
    typeof window === 'undefined' &&
    typeof process !== 'undefined' &&
    Boolean(process.versions?.node);

  let liveStdout = options.stdout;
  let liveStderr = options.stderr;
  let liveExitCode = options.exitCode;

  if (isNode && options.useSqlite !== false) {
    if (options.projectId) {
      try {
        const dbEnginePath = '../sql/' + 'database-engine';
        const dbEngine = await import(
          /* webpackIgnore: true */ /* @vite-ignore */ dbEnginePath
        );
        if (typeof dbEngine.executeSqlQuery === 'function') {
          const res = await dbEngine.executeSqlQuery(options.projectId, code, 'sqlite');
          if (res.error) {
            liveStderr = res.error;
            liveExitCode = 1;
          } else if (res.columns && res.rows) {
            const header = res.columns.join(' | ');
            const lines = res.rows.map((r: any[]) =>
              r.map((v) => (v === null || v === undefined ? 'NULL' : String(v))).join(' | ')
            );
            liveStdout = [header, ...lines].join('\n');
            liveExitCode = 0;
          }
        }
      } catch {
        // Fall back to in-memory or pure-JS evaluator
      }
    } else {
      // Isolated in-memory SQLite validation when running in Node 22+
      try {
        const sqliteSpec = 'node:' + 'sqlite';
        const sqliteMod = await import(
          /* webpackIgnore: true */ /* @vite-ignore */ sqliteSpec
        );
        if (sqliteMod?.DatabaseSync) {
          const memDb = new sqliteMod.DatabaseSync(':memory:');
          memDb.exec('PRAGMA foreign_keys = ON;');
          const stmts = splitSqlStatementsWithLines(code);
          const outputs: string[] = [];
          for (const s of stmts) {
            if (/^\s*(?:SELECT|PRAGMA|EXPLAIN|WITH)\b/i.test(s.cleaned)) {
              const rows = memDb.prepare(s.cleaned).all() as Record<string, any>[];
              if (rows.length > 0) {
                const cols = Object.keys(rows[0]);
                outputs.push(formatResultRows(cols, rows));
              }
            } else {
              memDb.exec(s.cleaned);
            }
          }
          if (outputs.length > 0) {
            liveStdout = outputs.join('\n');
          }
          liveExitCode = 0;
          memDb.close();
        }
      } catch (sqliteErr: any) {
        if (sqliteErr?.message && !/Cannot find module|ERR_UNKNOWN_BUILTIN_MODULE/i.test(sqliteErr.message)) {
          liveStderr = sqliteErr.message;
          liveExitCode = 1;
        }
      }
    }
  }

  return traceSqlProgramSync(code, {
    ...options,
    stdout: liveStdout,
    stderr: liveStderr,
    exitCode: liveExitCode,
    executionTimeMs: Date.now() - startTime,
  });
}
