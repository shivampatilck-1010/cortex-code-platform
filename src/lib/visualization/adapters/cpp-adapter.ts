/**
 * Cortex Universal Live Code Visualization Engine
 * C and C++ Tracing Adapters
 *
 * Implements LanguageTracingAdapter for C and C++ using the deterministic
 * browser/Edge-safe traceCppProgram engine.
 */

import { LanguageTracingAdapter } from '../registry';
import { ProjectFile } from '../../execution/types';
import { TraceSession, TraceEvent } from '../types';
import { CPP_TRACER_CAPABILITIES, traceCppProgram } from '../cpp-tracer';

function createCppFamilyAdapter(language: 'c' | 'cpp'): LanguageTracingAdapter {
  const isC = language === 'c';
  const defaultEntry = isC ? 'main.c' : 'main.cpp';
  const extensions = isC ? ['.c'] : ['.cpp', '.cc', '.cxx', '.hpp', '.h'];

  return {
    languageId: language,
    name: isC ? 'C' : 'C++',
    runtimeVersion: isC ? 'C17 (GCC 14.1)' : 'C++20 (GCC 14.1)',
    capabilities: CPP_TRACER_CAPABILITIES,

    prepareTracedExecution: (
      files: ProjectFile[],
      entrypoint?: string,
      stdin?: string
    ) => {
      const nonFolderFiles = files.filter((f) => !f.isFolder);
      const mainFile =
        nonFolderFiles.find((f) => f.name === (entrypoint || defaultEntry)) ||
        nonFolderFiles.find((f) =>
          extensions.some((ext) => f.name.toLowerCase().endsWith(ext))
        ) ||
        nonFolderFiles[0];

      const targetFileName = mainFile ? mainFile.name : defaultEntry;
      return {
        tracedFiles: files,
        entrypoint: targetFileName,
        stdin,
      };
    },

    parseTraceOutput: (
      stdout: string,
      stderr: string,
      exitCode: number,
      executionTimeMs: number
    ): TraceSession => {
      const traceStartIdx = stdout.indexOf('__CORTEX_TRACE_START__');
      const traceEndIdx = stdout.indexOf('__CORTEX_TRACE_END__');

      if (traceStartIdx !== -1 && traceEndIdx !== -1 && traceEndIdx > traceStartIdx) {
        const jsonStr = stdout
          .substring(traceStartIdx + '__CORTEX_TRACE_START__'.length, traceEndIdx)
          .trim();
        const cleanStdout = (
          stdout.substring(0, traceStartIdx) +
          stdout.substring(traceEndIdx + '__CORTEX_TRACE_END__'.length)
        ).trim();

        try {
          const parsed = JSON.parse(jsonStr);
          const events: TraceEvent[] = parsed.events || [];
          const truncated = !!parsed.metadata?.truncated;
          return {
            sessionId: events[0]?.sessionId || `trace_${language}_session`,
            status: exitCode === 0 ? 'success' : 'runtime_error',
            events,
            metadata: {
              language,
              runtimeVersion: isC ? 'C17 (GCC 14.1)' : 'C++20 (GCC 14.1)',
              adapterName: isC
                ? 'C Deterministic Memory & Control-Flow Tracer'
                : 'C++ Deterministic Memory, VTable & OOP Tracer',
              totalEvents: events.length,
              truncated,
              maxEventsLimit: 1000,
              executionTimeMs,
              capabilities: CPP_TRACER_CAPABILITIES,
              completeness: truncated
                ? 'truncated'
                : events.length > 0
                ? 'full'
                : 'unavailable',
              warnings: parsed.metadata?.warnings || [],
            },
            exitCode,
            stdout: cleanStdout,
            stderr,
          };
        } catch {
          // Fall through to deterministic source trace or error fallback
        }
      }

      if (stdout && (stdout.includes('main(') || stdout.includes('int main'))) {
        const session = traceCppProgram(stdout, language);
        session.metadata.executionTimeMs = executionTimeMs;
        return session;
      }

      const errSessionId = `trace_${language}_err`;
      const errorMsg = stderr || 'No trace payload produced.';
      return {
        sessionId: errSessionId,
        status: exitCode === 0 ? 'success' : 'runtime_error',
        events: [
          {
            id: 'evt_1',
            seq: 1,
            sessionId: errSessionId,
            timestamp: Date.now(),
            type: 'program_start',
            file: defaultEntry,
            line: 1,
          },
          ...(stderr
            ? [
                {
                  id: 'evt_2',
                  seq: 2,
                  sessionId: errSessionId,
                  timestamp: Date.now(),
                  type: 'exception' as const,
                  file: defaultEntry,
                  line: 1,
                  exception: {
                    type: 'RuntimeError',
                    message: errorMsg,
                    line: 1,
                  },
                },
              ]
            : []),
          {
            id: 'evt_end',
            seq: stderr ? 3 : 2,
            sessionId: errSessionId,
            timestamp: Date.now(),
            type: 'program_end',
            file: defaultEntry,
            line: 1,
          },
        ],
        metadata: {
          language,
          runtimeVersion: isC ? 'C17 (GCC 14.1)' : 'C++20 (GCC 14.1)',
          adapterName: isC
            ? 'C Deterministic Memory & Control-Flow Tracer'
            : 'C++ Deterministic Memory, VTable & OOP Tracer',
          totalEvents: stderr ? 3 : 2,
          truncated: false,
          maxEventsLimit: 1000,
          executionTimeMs,
          capabilities: CPP_TRACER_CAPABILITIES,
          completeness: 'partial',
          warnings: stderr ? [errorMsg] : [],
        },
        exitCode,
        stdout,
        stderr,
      };
    },
  };
}

export const cAdapter: LanguageTracingAdapter = createCppFamilyAdapter('c');
export const cppAdapter: LanguageTracingAdapter = createCppFamilyAdapter('cpp');
