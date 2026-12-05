import { ExecutionRequest, ExecutionResult, DiagnosticError, ProjectFile } from './types';
import { getLanguageConfig, LanguageConfig } from '@/config/languages';
import { parseDiagnostics } from './diagnostics-parser';
import { EXECUTION_LIMITS, getJudge0Config, SAFE_SYSTEM_ERROR_MESSAGE } from './config';
import { zipSync, strToU8 } from 'fflate';
import { resolveMainFile } from './path-sanitizer';

export const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  python: 113,      // Python 3.14.0
  javascript: 102,  // Node.js 22.08.0
  typescript: 101,  // TypeScript 5.6.2
  cpp: 105,         // C++ (GCC 14.1.0)
  c: 103,           // C (GCC 14.1.0)
  java: 91,         // Java (JDK 17.0.6)
  csharp: 51,       // C# (Mono 6.6.0.161)
  go: 107,          // Go (1.23.5)
  rust: 108,        // Rust (1.85.0)
  php: 98,          // PHP (8.3.11)
  ruby: 72,         // Ruby (2.7.0)
  kotlin: 111,      // Kotlin (2.1.10)
  swift: 83,        // Swift (5.2.3)
  r: 99,            // R (4.4.1)
  dart: 90,         // Dart (2.19.2)
  scala: 112,       // Scala (3.4.2)
  haskell: 61,      // Haskell (GHC 8.8.1)
  elixir: 57,       // Elixir (1.9.4)
  fsharp: 87,       // F# (.NET Core SDK 3.1)
  sql: 82,          // SQL (SQLite 3.27.2)
  bash: 46,         // Bash 5.0.0
  lua: 64,          // Lua 5.3.5
  perl: 85,         // Perl 5.28.1
};

interface MultiFilePayload {
  source_code: string;
  additional_files?: string;
  mainFile?: ProjectFile;
}

/**
 * Prepares the unified source code from a multi-file project for single-payload execution.
 * Correctly prioritizes active entrypoint file buffer, stripping path slashes and preventing
 * stale boilerplate contamination from secondary project files.
 */
function getMultiFilePayload(req: ExecutionRequest): MultiFilePayload {
  const nonFolderFiles = req.files.filter((f) => !f.isFolder);
  if (nonFolderFiles.length === 0) return { source_code: '' };

  const langConfig = getLanguageConfig(req.language);
  const mainFile = resolveMainFile(nonFolderFiles, req.entrypoint, langConfig);

  if (!mainFile) return { source_code: '' };

  const additionalFiles = nonFolderFiles.filter((f) => f.id !== mainFile.id);

  if (additionalFiles.length === 0) {
    return {
      source_code: mainFile.content,
      mainFile,
    };
  }

  // Create zip for Judge0 additional_files
  const zipData: Record<string, Uint8Array> = {};
  for (const f of additionalFiles) {
    let filePath = f.path || f.name;
    filePath = filePath.replace(/^\/+/, '');
    if (!filePath) continue;

    zipData[filePath] = strToU8(f.content || '');
  }

  const zipped = zipSync(zipData);

  // Convert Uint8Array to base64
  let binary = '';
  const bytes = new Uint8Array(zipped);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const additionalFilesBase64 = btoa(binary);

  return {
    source_code: mainFile.content,
    additional_files: additionalFilesBase64,
    mainFile,
  };
}

function truncateExecutionOutput(output: string): string {
  if (output.length > EXECUTION_LIMITS.maxOutputSizeBytes) {
    return (
      output.slice(0, EXECUTION_LIMITS.maxOutputSizeBytes) +
      '\n[Output truncated: exceeded maximum output limit]'
    );
  }
  return output;
}

function buildSystemErrorResult(startTime: number, stdin = ''): ExecutionResult {
  return {
    status: 'system_error',
    exitCode: 1,
    stdout: '',
    stderr: SAFE_SYSTEM_ERROR_MESSAGE,
    executionTimeMs: Date.now() - startTime,
    memoryUsageMb: 0,
    diagnostics: [],
    timestamp: new Date().toISOString(),
    provider: 'cloud_sandbox',
    stdin,
  };
}

export const WANDBOX_COMPILER_MAP: Record<string, string> = {
  cpp: 'gcc-head',
  c: 'gcc-head-c',
  python: 'cpython-head',
  javascript: 'nodejs-20.17.0',
  typescript: 'typescript-5.6.2',
  java: 'openjdk-jdk-22+36',
  go: 'go-1.27.4',
  rust: 'rust-1.100.0',
  bash: 'bash',
};

/**
 * Executes code using high-availability Piston sandbox as a resilient fallback
 * when Judge0 is rate-limited, queued, or experiencing infrastructure latency.
 */
async function executeInPistonRunner(
  req: ExecutionRequest,
  langConfig: LanguageConfig,
  mainFile: ProjectFile,
  startTime: number
): Promise<ExecutionResult | null> {
  const configuredPistonUrl = (process.env.PISTON_URL || '').trim();
  if (!configuredPistonUrl) {
    return null;
  }
  const pistonBase = configuredPistonUrl.replace(/\/+$/, '');

  const nonFolderFiles = req.files.filter((f) => !f.isFolder);
  let pistonLang = langConfig.pistonRuntime?.language || langConfig.id;
  if (pistonLang === 'cpp') pistonLang = 'c++';
  if (pistonLang === 'sql') pistonLang = 'sqlite3';
  if (pistonLang === 'csharp') pistonLang = 'csharp.net';
  const pistonVersion = '*';

  const filesForPiston = [
    {
      name: mainFile.name.replace(/^\/+/, ''),
      content: mainFile.content,
    },
    ...nonFolderFiles
      .filter((f) => f.id !== mainFile.id)
      .map((f) => ({
        name: (f.path || f.name).replace(/^\/+/, ''),
        content: f.content,
      })),
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${pistonBase}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: pistonLang,
        version: pistonVersion,
        files: filesForPiston,
        stdin: req.stdin || '',
        args: req.args || [],
        run_timeout: Math.min(10000, req.runTimeoutMs || langConfig.timeoutSec * 1000),
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const data = await response.json();
    const elapsedMs = Date.now() - startTime;

    if (!data.run && !data.compile) return null;

    const compileErr = data.compile?.stderr || data.compile?.output || '';
    const compileCode = data.compile?.code ?? 0;

    if (compileCode !== 0 && compileErr) {
      const stdout = truncateExecutionOutput(String(data.compile?.stdout || ''));
      const stderr = truncateExecutionOutput(String(compileErr));
      return {
        status: 'compilation_error',
        exitCode: compileCode,
        stdout,
        stderr,
        compileOutput: stderr,
        executionTimeMs: elapsedMs,
        memoryUsageMb: 16,
        diagnostics: parseDiagnostics(stderr, langConfig.id),
        timestamp: new Date().toISOString(),
        provider: 'cloud_sandbox',
        stdin: req.stdin || '',
      };
    }

    const rawStdout =
      data.run?.stdout || (data.run?.code === 0 && !data.run?.stderr ? data.run?.output : '') || '';
    const rawStderr = data.run?.stderr || '';
    const runStdout = truncateExecutionOutput(String(rawStdout));
    const runStderr = truncateExecutionOutput(String(rawStderr));
    const runCode = data.run?.code ?? 0;
    const isTimeout = data.run?.signal === 'SIGKILL' || data.run?.signal === 'SIGTERM';

    return {
      status: isTimeout ? 'timeout' : runCode === 0 ? 'success' : 'runtime_error',
      exitCode: isTimeout ? 124 : runCode,
      stdout: runStdout,
      stderr: runStderr,
      executionTimeMs: elapsedMs,
      memoryUsageMb: 16,
      diagnostics: parseDiagnostics(runStderr || compileErr, langConfig.id),
      timestamp: new Date().toISOString(),
      provider: 'cloud_sandbox',
      stdin: req.stdin || '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Executes code using Wandbox compile API as a secondary resilient fallback
 * when both Judge0 and Piston fail or return rate-limit/5xx errors.
 */
async function executeInWandboxRunner(
  req: ExecutionRequest,
  langConfig: LanguageConfig,
  mainFile: ProjectFile,
  startTime: number
): Promise<ExecutionResult | null> {
  const compiler = WANDBOX_COMPILER_MAP[langConfig.id];
  if (!compiler) return null;

  const nonFolderFiles = req.files.filter((f) => !f.isFolder);
  const additionalFiles = nonFolderFiles.filter((f) => f.id !== mainFile.id);
  const wandboxUrl =
    (process.env.WANDBOX_URL || '').trim() || 'https://wandbox.org/api/compile.json';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(wandboxUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        compiler,
        code: mainFile.content,
        stdin: req.stdin || '',
        ...(additionalFiles.length > 0
          ? {
              codes: additionalFiles.map((f) => ({
                file: (f.path || f.name).replace(/^\/+/, ''),
                code: f.content || '',
              })),
            }
          : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const data = await response.json();
    const hasKnownField =
      data &&
      typeof data === 'object' &&
      (data.status != null ||
        data.program_output != null ||
        data.program_error != null ||
        data.program_message != null ||
        data.compiler_error != null ||
        data.compiler_message != null);

    if (!hasKnownField) return null;

    const combinedSandboxText = [
      data.program_error,
      data.program_message,
      data.compiler_error,
      data.compiler_message,
      data.program_output,
    ]
      .filter((v): v is string => typeof v === 'string' && v.length > 0)
      .join('\n');

    const statusStr = String(data.status ?? '').trim();
    const isCrunSandboxFailure =
      /OCI runtime error/i.test(combinedSandboxText) ||
      (statusStr === '126' &&
        /crun|Resource temporarily unavailable|clone:|permission denied|cannot execute/i.test(
          combinedSandboxText
        ));

    if (isCrunSandboxFailure) {
      return null;
    }

    const elapsedMs = Date.now() - startTime;
    const compileErr = String(data.compiler_error || data.compiler_message || '');
    const hasProgramIo = Boolean(
      data.program_output || data.program_error || data.program_message
    );
    const rawExit =
      data.status !== undefined && data.status !== null && data.status !== ''
        ? Number(data.status)
        : compileErr && !hasProgramIo
          ? 1
          : 0;
    const exitCode = Number.isFinite(rawExit) ? rawExit : 1;

    if (exitCode !== 0 && compileErr && !hasProgramIo) {
      const stdout = truncateExecutionOutput(String(data.compiler_output || ''));
      const stderr = truncateExecutionOutput(compileErr);
      return {
        status: 'compilation_error',
        exitCode,
        stdout,
        stderr,
        compileOutput: stderr,
        executionTimeMs: elapsedMs,
        memoryUsageMb: 16,
        diagnostics: parseDiagnostics(stderr, langConfig.id),
        timestamp: new Date().toISOString(),
        provider: 'cloud_sandbox',
        stdin: req.stdin || '',
      };
    }

    const stdout = truncateExecutionOutput(String(data.program_output ?? ''));
    const stderr = truncateExecutionOutput(String(data.program_error ?? ''));
    const signal = String(data.signal || '').toUpperCase();
    const isTimeout = signal.includes('KILL') || signal.includes('TERM');
    const status: ExecutionResult['status'] = isTimeout
      ? 'timeout'
      : exitCode === 0
        ? 'success'
        : 'runtime_error';
    const finalExitCode = isTimeout ? 124 : exitCode;

    return {
      status,
      exitCode: finalExitCode,
      stdout,
      stderr,
      executionTimeMs: elapsedMs,
      memoryUsageMb: 16,
      diagnostics: parseDiagnostics(stderr || compileErr, langConfig.id),
      timestamp: new Date().toISOString(),
      provider: 'cloud_sandbox',
      stdin: req.stdin || '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function executeWithFallbackRunners(
  req: ExecutionRequest,
  langConfig: LanguageConfig,
  payload: MultiFilePayload,
  startTime: number
): Promise<ExecutionResult | null> {
  const mainFile: ProjectFile | undefined =
    payload.mainFile ||
    (payload.source_code
      ? {
          id: 'virtual-main',
          name: langConfig.defaultFileName || `main${langConfig.fileExtension || '.txt'}`,
          path: `/${langConfig.defaultFileName || `main${langConfig.fileExtension || '.txt'}`}`,
          content: payload.source_code,
        }
      : undefined);

  if (!mainFile) return null;

  const pistonRes = await executeInPistonRunner(req, langConfig, mainFile, startTime);
  if (pistonRes) return pistonRes;

  const wandboxRes = await executeInWandboxRunner(req, langConfig, mainFile, startTime);
  if (wandboxRes) return wandboxRes;

  return null;
}

/**
 * Executes code using Cloudflare-compatible HTTP execution runner (Judge0 CE)
 * with automatic asynchronous queue polling and resilient multi-runtime fallback.
 */
export async function executeInCloudRunner(req: ExecutionRequest): Promise<ExecutionResult> {
  const startTime = Date.now();
  const langConfig = getLanguageConfig(req.language);

  if (langConfig.executable === false) {
    return {
      status: 'system_error',
      exitCode: 0,
      stdout: '',
      stderr: `This file format (${langConfig.name}) is for data/documentation and cannot be executed as a standalone program.`,
      executionTimeMs: 0,
      memoryUsageMb: 0,
      diagnostics: [],
      timestamp: new Date().toISOString(),
      provider: 'cloud_sandbox',
    };
  }

  const languageId = JUDGE0_LANGUAGE_IDS[langConfig.id] || JUDGE0_LANGUAGE_IDS['python'];
  const payload = getMultiFilePayload(req);

  const requestedTimeoutSec = Math.ceil((req.runTimeoutMs || langConfig.timeoutSec * 1000) / 1000);
  const cpuTimeLimit = Math.min(EXECUTION_LIMITS.maxCpuTimeSec, Math.max(1, requestedTimeoutSec));
  const wallTimeLimit = Math.min(EXECUTION_LIMITS.maxWallTimeSec, Math.max(2, cpuTimeLimit * 2));

  const { apiUrl, headers } = getJudge0Config();

  const judge0Deadline = Date.now() + 5000;

  try {
    const controller = new AbortController();
    const abortTimeout = setTimeout(
      () => controller.abort(),
      Math.max(1, judge0Deadline - Date.now())
    );

    const submissionBody: Record<string, any> = {
      source_code: payload.source_code,
      language_id: languageId,
      stdin: req.stdin || '',
      cpu_time_limit: cpuTimeLimit,
      wall_time_limit: wallTimeLimit,
      memory_limit:
        Math.min(EXECUTION_LIMITS.maxMemoryMb, req.memoryLimitMb || EXECUTION_LIMITS.maxMemoryMb) *
        1024,
      max_processes_and_or_threads: EXECUTION_LIMITS.maxProcesses,
    };

    if (payload.additional_files) {
      submissionBody.additional_files = payload.additional_files;
    }

    let response: Response;
    try {
      response = await fetch(`${apiUrl}/submissions?wait=true`, {
        method: 'POST',
        headers,
        body: JSON.stringify(submissionBody),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(abortTimeout);
    }

    if (!response.ok) {
      const errText = await response.text();
      console.warn(
        `[Judge0 Cloud Runner Notice] HTTP ${response.status}: ${errText}. Attempting fallback sandbox.`
      );
      const fallbackRes = await executeWithFallbackRunners(req, langConfig, payload, startTime);
      if (fallbackRes) return fallbackRes;
      return buildSystemErrorResult(startTime, req.stdin || '');
    }

    let data = await response.json();

    // If Judge0 submission is queued (status 1) or processing (status 2), poll within remaining 5s deadline
    if ((data.status?.id === 1 || data.status?.id === 2) && data.token) {
      while (
        (data.status?.id === 1 || data.status?.id === 2) &&
        Date.now() < judge0Deadline
      ) {
        const remainingBeforeWait = judge0Deadline - Date.now();
        if (remainingBeforeWait <= 0) break;
        await new Promise((r) => setTimeout(r, Math.min(400, remainingBeforeWait)));

        const remainingForPoll = judge0Deadline - Date.now();
        if (remainingForPoll <= 0) break;

        const pollController = new AbortController();
        const pollTimeout = setTimeout(
          () => pollController.abort(),
          Math.max(1, remainingForPoll)
        );
        try {
          const pollRes = await fetch(`${apiUrl}/submissions/${data.token}?base64_encoded=false`, {
            headers,
            signal: pollController.signal,
          });
          if (pollRes.ok) {
            data = await pollRes.json();
          }
        } catch {
          break;
        } finally {
          clearTimeout(pollTimeout);
        }
      }
    }

    // If still queued or experiencing internal error, attempt resilient fallback
    if (data.status?.id === 1 || data.status?.id === 2 || data.status?.id === 13) {
      const fallbackRes = await executeWithFallbackRunners(req, langConfig, payload, startTime);
      if (fallbackRes) return fallbackRes;
      return buildSystemErrorResult(startTime, req.stdin || '');
    }

    const elapsedMs = Date.now() - startTime;
    const statusId = data.status?.id ?? 3;
    let status: ExecutionResult['status'] = 'success';
    let exitCode = 0;

    if (statusId === 3) {
      status = 'success';
      exitCode = 0;
    } else if (statusId === 6) {
      status = 'compilation_error';
      exitCode = 1;
    } else if (statusId === 5) {
      status = 'timeout';
      exitCode = 124;
    } else if (statusId >= 7 && statusId <= 12) {
      status = 'runtime_error';
      exitCode = 1;
    } else {
      status = 'runtime_error';
      exitCode = 1;
    }

    const stdout = truncateExecutionOutput(String(data.stdout || ''));
    const stderr = truncateExecutionOutput(
      String(data.stderr || (status === 'compilation_error' ? data.compile_output || '' : ''))
    );
    const compileOutput = data.compile_output || '';
    const executionTimeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : elapsedMs;
    const memoryUsageMb = data.memory ? Math.max(1, Math.round(data.memory / 1024)) : 16;

    const diagnostics = parseDiagnostics(stderr || compileOutput, langConfig.id);

    return {
      status,
      exitCode,
      stdout,
      stderr,
      executionTimeMs,
      memoryUsageMb,
      compileOutput,
      diagnostics,
      timestamp: new Date().toISOString(),
      provider: 'cloud_sandbox',
      stdin: req.stdin || '',
    };
  } catch (err: any) {
    // If Judge0 failed, attempt resilient fallback
    const fallbackRes = await executeWithFallbackRunners(req, langConfig, payload, startTime);
    if (fallbackRes) return fallbackRes;

    console.error('[Cloud Runner Exception]', err?.message || err);
    return buildSystemErrorResult(startTime, req.stdin || '');
  }
}
