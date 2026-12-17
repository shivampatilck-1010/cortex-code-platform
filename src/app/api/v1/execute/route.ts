import { NextRequest, NextResponse } from 'next/server';
import { env } from '@/config/env';
import { apiHandler } from '@/lib/api';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { projectDb } from '@/lib/project/db';
import { executeInCloudRunner } from '@/lib/execution/cloud-runner';
import { ExecutionRequest, ExecutionResult } from '@/lib/execution/types';
import { getLanguageConfig } from '@/config/languages';
import { ALLOWED_LANGUAGES, getExecutionMode, SAFE_SYSTEM_ERROR_MESSAGE } from '@/lib/execution/config';
import { validateProjectFiles, resolveMainFile } from '@/lib/execution/path-sanitizer';
import { executionRateLimiter } from '@/lib/execution/rate-limiter';
import { getAdapter, hasTracingSupport } from '@/lib/visualization/registry';
import '@/lib/visualization/adapters';
import { wrapPracticeSolutionForExecution } from '@/lib/challenges/solution-harness';

function getClientIdentifier(req: NextRequest): string {
  const sessionToken = req.cookies.get('cortex_session')?.value;
  if (sessionToken && sessionToken.trim()) {
    return `session_${sessionToken.trim().slice(0, 16)}`;
  }
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'anonymous_client';
}

export const POST = apiHandler(async (req: NextRequest) => {
  const clientKey = getClientIdentifier(req);

  // 1. Rate Limiting Check
  const rateLimit = executionRateLimiter.checkRateLimit(clientKey);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many code execution requests. Please wait a moment before trying again.',
        resetMs: rateLimit.resetMs,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil(rateLimit.resetMs / 1000)),
        },
      }
    );
  }

  // 2. Concurrency Limit Check
  if (!executionRateLimiter.acquireSlot(clientKey)) {
    return NextResponse.json(
      {
        error: 'CONCURRENCY_LIMIT_EXCEEDED',
        message: 'Maximum concurrent executions reached. Please wait for previous requests to complete.',
      },
      { status: 429 }
    );
  }

  try {
    
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Malformed JSON payload' }, { status: 400 });
    }

    const { projectId, challengeId, language, stdin, args, version, entrypoint, files: bodyFiles, trace: shouldTrace } = body || {};

    let rawFiles: any[] = [];

    if (bodyFiles && Array.isArray(bodyFiles) && bodyFiles.length > 0) {
      // Prefer direct active in-memory files (allows guest execution and unsaved active edits)
      rawFiles = bodyFiles;
    } else if (projectId) {
      // 2.5 Auth & Ownership Verification
      const user = await ClassroomAuth.authenticateRequest(req);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const project = await projectDb.getProject(projectId);
      if (!project) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 });
      }
      
      if (project.ownerId !== user.id) {
        return NextResponse.json({ error: 'Forbidden: You do not own this project' }, { status: 403 });
      }

      const dbFiles = await projectDb.listFilesForProject(projectId);
      rawFiles = dbFiles.map(f => ({
        id: f.id,
        name: f.name,
        path: f.path,
        content: f.content,
        isFolder: f.isFolder
      }));
    } else {
      return NextResponse.json({ error: 'Either projectId or files array is required for execution' }, { status: 400 });
    }

    if (!language || typeof language !== 'string') {
      return NextResponse.json({ error: 'Language is required and must be a string' }, { status: 400 });
    }

    const normalizedLang = language.toLowerCase().trim();
    const langConfig = getLanguageConfig(normalizedLang);
    if (langConfig.executable === false) {
      return NextResponse.json(
        { error: `Language "${langConfig.name}" is a documentation or data format and cannot be executed as a standalone program.` },
        { status: 400 }
      );
    }

    if (!ALLOWED_LANGUAGES.has(normalizedLang)) {
      return NextResponse.json(
        { error: `Language "${language}" is not supported or prohibited for execution.` },
        { status: 400 }
      );
    }
    
    if (rawFiles.length === 0) {
      return NextResponse.json({ error: 'Project has no files' }, { status: 400 });
    }

    // 3. Project Validation & Path Traversal Protection
    const validation = validateProjectFiles(rawFiles);
    if (!validation.valid) {
      return NextResponse.json(
        {
          error: 'VALIDATION_FAILED',
          message: validation.error || 'Project files failed security validation',
        },
        { status: 400 }
      );
    }

    const adapter = shouldTrace && hasTracingSupport(normalizedLang) ? getAdapter(normalizedLang) : undefined;
    let filesToExec = validation.sanitizedFiles!;
    const resolvedMain = resolveMainFile(validation.sanitizedFiles!, entrypoint, langConfig);
    let entryToExec = resolvedMain?.name || (entrypoint ? entrypoint.replace(/^\/+/, '').trim() : '') || langConfig.defaultFileName;

    if (typeof challengeId === 'string' && challengeId.trim() && resolvedMain && !shouldTrace) {
      const wrappedContent = wrapPracticeSolutionForExecution(
        challengeId.trim(),
        normalizedLang,
        resolvedMain.content
      );
      filesToExec = filesToExec.map((f) =>
        f.id === resolvedMain.id || f.name === resolvedMain.name
          ? { ...f, content: wrappedContent }
          : f
      );
    }

    if (adapter) {
      const tracedSetup = adapter.prepareTracedExecution(
        validation.sanitizedFiles!,
        entryToExec,
        stdin
      );
      filesToExec = tracedSetup.tracedFiles;
      entryToExec = tracedSetup.entrypoint;
    }

    const execReq: ExecutionRequest = {
      language: langConfig.id,
      version: version || langConfig.version,
      files: filesToExec,
      stdin: typeof stdin === 'string' ? stdin : '',
      args: Array.isArray(args) ? args.filter((a) => typeof a === 'string').slice(0, 10) : [],
      entrypoint: entryToExec,
    };

    // 4. Resolve Execution Mode
    const mode = getExecutionMode();
    let result: ExecutionResult;

    if (mode === 'docker') {
      const { executeInDockerSandbox } = await import('@/lib/execution/docker-sandbox');
      result = await executeInDockerSandbox(execReq);
    } else if (mode === 'development') {
      // Strictly gated to development only (guaranteed non-production)
      const { executeInLocalSandbox } = await import('@/lib/execution/local-sandbox');
      result = await executeInLocalSandbox(execReq);
    } else {
      // Production Mode: Hardened Cloud Sandbox (Judge0)
      result = await executeInCloudRunner(execReq);

      // FAIL CLOSED: Never fallback to host execution in production!
      if (result.status === 'system_error' && (env.isProduction || process.env.NODE_ENV === 'production')) {
        return NextResponse.json(
          {
            error: 'SYSTEM_ERROR',
            message: SAFE_SYSTEM_ERROR_MESSAGE,
          },
          { status: 503 }
        );
      }
    }

    const normalizedStdout = (result.stdout || '').replace(/\r\n/g, '\n');
    const normalizedStderr = (result.stderr || '').replace(/\r\n/g, '\n');

    let traceSession: any = undefined;
    if (adapter) {
      traceSession = adapter.parseTraceOutput(
        normalizedStdout,
        normalizedStderr,
        result.exitCode,
        result.executionTimeMs
      );
    }

    return NextResponse.json(
      {
        status: result.status,
        exitCode: result.exitCode,
        stdout: traceSession ? traceSession.stdout : normalizedStdout,
        stderr: traceSession ? traceSession.stderr : normalizedStderr,
        trace: traceSession,
        execution_time: result.executionTimeMs,
        memory: result.memoryUsageMb,
        diagnostics: result.diagnostics,
        provider: result.provider,
        timestamp: result.timestamp,
        securityViolation: result.securityViolation,
        stdin: result.stdin !== undefined ? result.stdin : (typeof stdin === 'string' ? stdin : ''),
      },
      {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
        },
      }
    );
  } catch (err: any) {
    console.error('[Execution Route Error]', err);
    return NextResponse.json(
      { error: SAFE_SYSTEM_ERROR_MESSAGE },
      { status: 500 }
    );
  } finally {
    executionRateLimiter.releaseSlot(clientKey);
  }
});

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
    },
  });
}
