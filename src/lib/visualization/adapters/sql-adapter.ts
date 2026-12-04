/**
 * Cortex Universal Live Code Visualization Engine
 * SQL Tracing Adapter
 *
 * Implements LanguageTracingAdapter for SQL (SQLite) using sql-visualizer.ts
 * to produce Schema Setup, Table Population, Join/Filter Evaluation, and
 * Result Output TraceEvents with er_diagram and sql_join StructureHints.
 */

import { LanguageTracingAdapter } from '../registry';
import { ProjectFile } from '../../execution/types';
import { TraceSession, TracingCapabilities } from '../types';
import {
  SQL_TRACING_CAPABILITIES,
  traceSqlProgramSync,
} from '../sql-visualizer';

export const SQL_CAPABILITIES: TracingCapabilities = SQL_TRACING_CAPABILITIES;

let lastPreparedSql = '';
let lastPreparedFile = 'main.sql';

export const sqlAdapter: LanguageTracingAdapter = {
  languageId: 'sql',
  name: 'SQLite Query & Schema Execution Tracer',
  runtimeVersion: '3.27.2',
  capabilities: SQL_CAPABILITIES,

  prepareTracedExecution: (
    files: ProjectFile[],
    entrypoint?: string,
    stdin?: string
  ) => {
    const targetFile =
      files.find((f) => f.path === entrypoint || f.name === entrypoint) ||
      files.find((f) => f.name.endsWith('.sql')) ||
      files[0];

    const entryPath = targetFile?.path || entrypoint || 'main.sql';
    lastPreparedSql = targetFile?.content || '';
    lastPreparedFile = entryPath;

    return {
      tracedFiles: files,
      entrypoint: entryPath,
      stdin,
    };
  },

  parseTraceOutput: (
    stdout: string,
    stderr: string,
    exitCode: number,
    executionTimeMs: number
  ): TraceSession => {
    const startMarker = '__CORTEX_TRACE_START__';
    const endMarker = '__CORTEX_TRACE_END__';
    const startIdx = stdout.indexOf(startMarker);
    const endIdx = stdout.indexOf(endMarker);

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      const jsonStr = stdout
        .substring(startIdx + startMarker.length, endIdx)
        .trim();
      const cleanStdout = (
        stdout.substring(0, startIdx) +
        stdout.substring(endIdx + endMarker.length)
      ).trim();

      try {
        const parsed = JSON.parse(jsonStr);
        const events = parsed.events || [];
        return {
          sessionId: events[0]?.sessionId || 'sql_session',
          status: exitCode === 0 ? 'success' : 'runtime_error',
          events,
          metadata: {
            language: 'sql',
            runtimeVersion: '3.27.2',
            adapterName: 'SQLite Query & Schema Execution Tracer',
            totalEvents: events.length,
            truncated: Boolean(parsed.metadata?.truncated),
            maxEventsLimit: 1000,
            executionTimeMs,
            capabilities: SQL_CAPABILITIES,
            completeness: events.length > 0 ? 'full' : 'unavailable',
            warnings: parsed.metadata?.warnings || [],
          },
          exitCode,
          stdout: cleanStdout,
          stderr,
        };
      } catch {
        // Fall through to traceSqlProgramSync
      }
    }

    return traceSqlProgramSync(lastPreparedSql, {
      file: lastPreparedFile,
      stdout,
      stderr,
      exitCode,
      executionTimeMs,
    });
  },
};

export const sqlTracingAdapter = sqlAdapter;
