import { getLanguageConfig } from '@/config/languages';
import { env } from '@/config/env';
import { ExecutionRequest, ExecutionResult, TestCase, BenchmarkMetrics } from './types';
import { parseDiagnostics } from './diagnostics-parser';
import { traceCppProgram } from '../visualization/cpp-tracer';
import { traceSqlProgramSync } from '../visualization/sql-visualizer';
import { formatSqlResultsToAsciiTable } from '../sql/formatter';
import { resolveMainFile } from './path-sanitizer';
import { wrapPracticeSolutionForExecution } from '../challenges/solution-harness';
import {
  executeJavaScriptInWorker,
  executeTypeScriptInWorker,
  executePythonInPyodide,
  WasmExecutionResult,
} from './wasm-runner';

export { parseDiagnostics };

function mapWasmResultToExecutionResult(
  res: WasmExecutionResult,
  langId: string,
  memoryUsageMb: number,
  stdin: string
): ExecutionResult {
  const normalizedStdout = (res.stdout || '').replace(/\r\n/g, '\n');
  const normalizedStderr = (res.stderr || '').replace(/\r\n/g, '\n');
  const status: ExecutionResult['status'] =
    res.status === 'success' ? 'success' : res.exitCode === 124 ? 'timeout' : 'runtime_error';

  return {
    status,
    exitCode: res.exitCode,
    stdout: normalizedStdout,
    stderr: normalizedStderr,
    executionTimeMs: res.executionTimeMs,
    memoryUsageMb,
    diagnostics: parseDiagnostics(normalizedStderr, langId),
    timestamp: new Date().toISOString(),
    provider: 'wasm_local',
    stdin,
  };
}

/**
 * Unified browser-local execution fallback/fast-path.
 * Covers JavaScript/TypeScript (Web Worker), Python (Pyodide WASM),
 * C/C++ (pure-JS deterministic tracer), and SQL (pure-JS SQLite-compatible tracer).
 * Returns null when the language cannot be executed locally in the current runtime.
 */
export async function executeLocallyInBrowser(
  req: ExecutionRequest
): Promise<ExecutionResult | null> {
  const langConfig = getLanguageConfig(req.language);
  const mainFile = resolveMainFile(req.files, req.entrypoint, langConfig);
  const rawSource = mainFile?.content ?? '';
  const source =
    req.challengeId && rawSource.trim().length > 0
      ? wrapPracticeSolutionForExecution(req.challengeId, langConfig.id, rawSource)
      : rawSource;
  const stdin = req.stdin || '';
  const startTime = Date.now();

  if (langConfig.executable === false || source.trim().length === 0) {
    return null;
  }

  switch (langConfig.id) {
    case 'javascript': {
      if (typeof window === 'undefined' || typeof Worker === 'undefined') {
        return null;
      }
      const res = await executeJavaScriptInWorker(source, stdin, req.runTimeoutMs || 8000);
      return mapWasmResultToExecutionResult(res, 'javascript', 2, stdin);
    }

    case 'typescript': {
      if (typeof window === 'undefined' || typeof Worker === 'undefined') {
        return null;
      }
      const res = await executeTypeScriptInWorker(source, stdin, req.runTimeoutMs || 8000);
      return mapWasmResultToExecutionResult(res, 'typescript', 2, stdin);
    }

    case 'python': {
      if (typeof window === 'undefined') {
        return null;
      }
      const res = await executePythonInPyodide(source, stdin, req.runTimeoutMs || 10000);
      const stderrText = res.stderr || '';
      if (
        res.status !== 'success' &&
        (stderrText.includes('Failed to load Pyodide WebAssembly runtime from CDN') ||
          stderrText.includes('loadPyodide is not defined'))
      ) {
        return null;
      }
      return mapWasmResultToExecutionResult(res, 'python', 8, stdin);
    }

    case 'c':
    case 'cpp': {
      try {
        const traceSession = traceCppProgram(
          source,
          langConfig.id as 'c' | 'cpp',
          stdin,
          mainFile?.name
        );
        if (traceSession.status === 'success') {
          return {
            status: 'success',
            exitCode: 0,
            stdout: (traceSession.stdout || '').replace(/\r\n/g, '\n'),
            stderr: (traceSession.stderr || '').replace(/\r\n/g, '\n'),
            executionTimeMs: Date.now() - startTime,
            memoryUsageMb: 1,
            diagnostics: [],
            timestamp: new Date().toISOString(),
            provider: 'wasm_local',
            stdin,
          };
        }
      } catch {
        return null;
      }
      return null;
    }

    case 'sql': {
      try {
        const traceSession = traceSqlProgramSync(source, {
          file: mainFile?.name || 'query.sql',
        });
        const executionTimeMs = Math.max(
          1,
          traceSession.metadata?.executionTimeMs ?? Date.now() - startTime
        );

        if (traceSession.status === 'success') {
          const tables: string[] = [];
          for (const evt of traceSession.events) {
            if (
              evt.type === 'output' &&
              evt.structureHint?.category === 'sql_join' &&
              Array.isArray(evt.structureHint.data?.resultColumns)
            ) {
              const cols = evt.structureHint.data.resultColumns as string[];
              const rows = Array.isArray(evt.structureHint.data.resultRows)
                ? (evt.structureHint.data.resultRows as Record<string, unknown>[])
                : [];
              tables.push(
                formatSqlResultsToAsciiTable(
                  cols,
                  rows.map((r) => cols.map((c) => (r[c] === undefined ? null : r[c])))
                )
              );
            }
          }

          let stdout: string;
          if (tables.length > 0) {
            stdout = tables.join('\n');
          } else if (traceSession.stdout && traceSession.stdout.trim().length > 0) {
            stdout = traceSession.stdout;
          } else {
            stdout = formatSqlResultsToAsciiTable([], []);
          }

          return {
            status: 'success',
            exitCode: 0,
            stdout: stdout.replace(/\r\n/g, '\n'),
            stderr: '',
            executionTimeMs,
            memoryUsageMb: 2,
            diagnostics: [],
            timestamp: new Date().toISOString(),
            provider: 'wasm_local',
            stdin,
          };
        }

        const stderr = (traceSession.stderr || 'SQL execution error').replace(/\r\n/g, '\n');
        return {
          status: 'runtime_error',
          exitCode: traceSession.exitCode || 1,
          stdout: (traceSession.stdout || '').replace(/\r\n/g, '\n'),
          stderr,
          executionTimeMs,
          memoryUsageMb: 1,
          diagnostics: parseDiagnostics(stderr, 'sql'),
          timestamp: new Date().toISOString(),
          provider: 'wasm_local',
          stdin,
        };
      } catch {
        return null;
      }
    }

    default:
      return null;
  }
}

/**
 * Universal Execution Client
 * Fast-paths JavaScript & TypeScript in browser Web Workers, otherwise calls /api/v1/execute
 * with a 7s timeout and falls back cleanly to browser-local execution on gateway failures.
 */
export async function executeInCloudSandbox(req: ExecutionRequest): Promise<ExecutionResult> {
  const langConfig = getLanguageConfig(req.language);
  const startTime = Date.now();

  if (
    !req.challengeId &&
    (langConfig.id === 'javascript' || langConfig.id === 'typescript') &&
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined'
  ) {
    const localRes = await executeLocallyInBrowser(req);
    if (localRes) {
      return localRes;
    }
  }

  try {
    const baseUrl =
      typeof window !== 'undefined' ? '' : env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    let response!: Response;

    for (let attempt = 0; attempt <= 3; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      try {
        response = await fetch(`${baseUrl}/api/v1/execute`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            projectId: req.projectId,
            challengeId: req.challengeId,
            language: req.language,
            version: req.version || langConfig.version,
            files: req.files,
            stdin: req.stdin || '',
            args: req.args || [],
            entrypoint: req.entrypoint,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.status !== 429 || attempt === 3) break;

      const retryAfterHeader = response.headers?.get('Retry-After');
      const parsedRetry = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 0;
      const retryAfterMs = Number.isFinite(parsedRetry) && parsedRetry > 0 ? parsedRetry * 1000 : 0;
      const waitMs = Math.min(2500, retryAfterMs > 0 ? retryAfterMs : 650 * (attempt + 1));
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    const executionTimeMs = Date.now() - startTime;

    if (!response.ok) {
      const errText = typeof response.text === 'function' ? await response.text() : '';
      if (response.status === 503 || response.status === 502 || response.status === 504) {
        const localRes = await executeLocallyInBrowser(req);
        if (localRes) {
          return localRes;
        }
      }

      return {
        status: 'runtime_error',
        exitCode: 1,
        stdout: '',
        stderr: `API Gateway response ${response.status}: ${errText}`,
        executionTimeMs,
        memoryUsageMb: 0,
        timestamp: new Date().toISOString(),
        provider: 'cloud_sandbox',
      };
    }

    const data = await response.json();
    if (data?.status === 'system_error') {
      const localRes = await executeLocallyInBrowser(req);
      if (localRes) {
        return localRes;
      }
    }

    const normalizedStdout = (data.stdout || '').replace(/\r\n/g, '\n');
    const normalizedStderr = (data.stderr || '').replace(/\r\n/g, '\n');
    return {
      status: data.status,
      exitCode: data.exitCode,
      stdout: normalizedStdout,
      stderr: normalizedStderr,
      executionTimeMs: data.execution_time ?? executionTimeMs,
      memoryUsageMb: data.memory ?? 16,
      diagnostics: data.diagnostics || parseDiagnostics(normalizedStderr, langConfig.id),
      timestamp: data.timestamp || new Date().toISOString(),
      provider: data.provider || 'cloud_sandbox',
      stdin: data.stdin !== undefined ? data.stdin : req.stdin || '',
    };
  } catch (err: unknown) {
    try {
      const localRes = await executeLocallyInBrowser(req);
      if (localRes) {
        return localRes;
      }
    } catch {
      // Fall through to gateway communication error
    }

    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      status: 'runtime_error',
      exitCode: 1,
      stdout: '',
      stderr: `Network gateway communication error: ${errMsg}`,
      executionTimeMs: Date.now() - startTime,
      memoryUsageMb: 0,
      timestamp: new Date().toISOString(),
      provider: 'cloud_sandbox',
    };
  }
}

/**
 * Batch test case evaluation engine
 */
export async function runTestCases(
  req: ExecutionRequest,
  testCases: TestCase[]
): Promise<{ testCases: TestCase[]; passedCount: number; totalCount: number }> {
  const evaluated: TestCase[] = [];
  let passedCount = 0;

  for (const tc of testCases) {
    if (evaluated.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    const singleReq: ExecutionRequest = {
      ...req,
      stdin: tc.stdin,
    };

    const res = await executeInCloudSandbox(singleReq);
    const actual = (res.stdout || '').replace(/\r\n/g, '\n').trim();
    const expected = (tc.expectedStdout || '').replace(/\r\n/g, '\n').trim();
    const passed = res.status === 'success' && actual === expected;

    if (passed) passedCount++;

    evaluated.push({
      ...tc,
      actualStdout: actual,
      passed,
      timeMs: res.executionTimeMs,
      memoryMb: res.memoryUsageMb,
      error: res.status !== 'success' ? (res.stderr || res.stdout) : undefined,
    });
  }

  return {
    testCases: evaluated,
    passedCount,
    totalCount: testCases.length,
  };
}

/**
 * Performance benchmarking and algorithmic complexity estimation
 */
export async function benchmarkExecution(
  req: ExecutionRequest,
  iterations: number = 3
): Promise<BenchmarkMetrics> {
  const times: number[] = [];
  let totalMemory = 0;

  for (let i = 0; i < iterations; i++) {
    const res = await executeInCloudSandbox(req);
    times.push(res.executionTimeMs);
    totalMemory += res.memoryUsageMb;
  }

  const minTimeMs = Math.min(...times);
  const maxTimeMs = Math.max(...times);
  const averageTimeMs = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  const memoryUsageMb = Math.round(totalMemory / iterations);

  // Algorithmic complexity estimation
  let approxComplexity = 'O(1) to O(n)';
  if (averageTimeMs > 400) {
    approxComplexity = 'O(n²) or higher (Compute Intensive)';
  } else if (averageTimeMs > 150) {
    approxComplexity = 'O(n log n) or O(n)';
  } else {
    approxComplexity = 'O(1) or O(log n)';
  }

  return {
    iterations,
    averageTimeMs,
    minTimeMs,
    maxTimeMs,
    memoryUsageMb,
    approxComplexity,
  };
}
