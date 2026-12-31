import { NextRequest, NextResponse } from 'next/server';
import { ProjectFile, ExecutionRequest, ExecutionResult } from '@/lib/execution/types';
import { executeInCloudRunner } from '@/lib/execution/cloud-runner';
import { validateAndSanitizePath, validateProjectFiles } from '@/lib/execution/path-sanitizer';
import { executionRateLimiter } from '@/lib/execution/rate-limiter';
import { getExecutionMode } from '@/lib/execution/config';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { verifySameOriginRequest } from '@/lib/classroom/security';

const SAFE_COMPILER_FLAG_PATTERN = /^(-std=[a-zA-Z0-9+]+|-O[0-3s]|-Wall|-Wextra|-Werror|-pedantic|-lm|-pthread|-g|-w)$/;

function tokenizeCommand(cmd: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function getRelativeFilePath(file: ProjectFile | undefined): string {
  if (!file) return '';
  const relPath = typeof file.path === 'string' ? file.path.replace(/^\/+/, '').trim() : '';
  return relPath || file.name;
}

export async function POST(req: NextRequest) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }

    if (process.env.NODE_ENV === 'production') {
      const user = await ClassroomAuth.authenticateRequest(req);
      if (!user) {
        return NextResponse.json(
          { stdout: '', stderr: 'cortex: authentication required for server terminal execution.\n', exitCode: 1 },
          { status: 401 }
        );
      }
    }

    const body = await req.json();
    const { command, files = [], stdin = '', entrypoint } = body;

    if (!command || typeof command !== 'string') {
      return NextResponse.json({ error: 'Command is required' }, { status: 400 });
    }

    if (!Array.isArray(files)) {
      return NextResponse.json({ error: 'Files must be an array' }, { status: 400 });
    }

    let trimmedCmd = command.trim();
    let syncFiles: ProjectFile[] | undefined = undefined;
    let resolvedStdin: string = typeof stdin === 'string' ? stdin : '';

    // Handle 'clear' command
    if (trimmedCmd === 'clear') {
      return NextResponse.json({ stdout: '\x1b[2J\x1b[H', stderr: '', exitCode: 0, stdin: '' });
    }

    // Filter out folder entries while preserving raw paths for strict security validation
    const normalizedInputFiles: ProjectFile[] = (files as ProjectFile[])
      .filter((f) => f && !f.isFolder)
      .map((f) => ({
        ...f,
        path: typeof f.path === 'string' && f.path.length > 0 ? f.path : f.name,
      }));

    let currentFiles: ProjectFile[] = normalizedInputFiles;
    if (currentFiles.length > 0) {
      const filesValidation = validateProjectFiles(currentFiles);
      if (!filesValidation.valid) {
        return NextResponse.json(
          {
            stdout: '',
            stderr: `cortex: invalid workspace files: ${filesValidation.error}\n`,
            error: filesValidation.error || 'Invalid project files',
            exitCode: 1,
          },
          { status: 400 }
        );
      }
      currentFiles = filesValidation.sanitizedFiles || [];
    }

    // Support piped input: e.g. echo "hello" | python main.py or cat file.txt | run
    if (trimmedCmd.includes('|')) {
      const pipeParts = trimmedCmd.split('|');
      if (pipeParts.length >= 2) {
        const left = pipeParts[0].trim();
        const right = pipeParts.slice(1).join('|').trim();

        if (left.startsWith('echo ')) {
          let echoContent = left.replace(/^echo\s+/, '').trim();
          if (
            (echoContent.startsWith('"') && echoContent.endsWith('"')) ||
            (echoContent.startsWith("'") && echoContent.endsWith("'"))
          ) {
            echoContent = echoContent.slice(1, -1);
          }
          resolvedStdin = echoContent + '\n';
          trimmedCmd = right;
        } else if (left.startsWith('cat ')) {
          const catFile = left.replace(/^cat\s+/, '').trim();
          const catCheck = validateAndSanitizePath(catFile);
          if (!catCheck.valid) {
            return NextResponse.json(
              {
                stdout: '',
                stderr: `cortex: invalid file path "${catFile}": ${catCheck.error}\n`,
                error: catCheck.error || 'Invalid file path',
                exitCode: 1,
              },
              { status: 400 }
            );
          }
          const sanitizedCat = catCheck.sanitizedPath!;
          const found = currentFiles.find(
            (f) => !f.isFolder && (f.name === sanitizedCat || f.path.replace(/^\/+/, '') === sanitizedCat)
          );
          if (found) {
            resolvedStdin = found.content || '';
          }
          trimmedCmd = right;
        }
      }
    }

    // Support input redirection: e.g. run < input.txt or python main.py < data.in
    if (trimmedCmd.includes('<')) {
      const redirParts = trimmedCmd.split('<');
      if (redirParts.length === 2) {
        const cmdPart = redirParts[0].trim();
        const inFile = redirParts[1].trim();
        const inCheck = validateAndSanitizePath(inFile);
        if (!inCheck.valid) {
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: invalid input file "${inFile}": ${inCheck.error}\n`,
              error: inCheck.error || 'Invalid input file path',
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        const sanitizedIn = inCheck.sanitizedPath!;
        const found = currentFiles.find(
          (f) => !f.isFolder && (f.name === sanitizedIn || f.path.replace(/^\/+/, '') === sanitizedIn)
        );
        if (found) {
          resolvedStdin = found.content || '';
        }
        trimmedCmd = cmdPart;
      }
    }

    // Support input flag: e.g. run -i "42" or python main.py --stdin="data"
    const inputFlagMatch = trimmedCmd.match(/(?:^|\s)(?:-i|--stdin=)\s*(?:"([^"]*)"|'([^']*)'|(\S+))/);
    if (inputFlagMatch) {
      resolvedStdin = (inputFlagMatch[1] ?? inputFlagMatch[2] ?? inputFlagMatch[3] ?? '') + '\n';
      trimmedCmd = trimmedCmd.replace(/(?:^|\s)(?:-i|--stdin=)\s*(?:"[^"]*"|'[^']*'|\S+)/, ' ').trim();
    }

    // Validate optional body entrypoint if provided
    let sanitizedBodyEntrypoint = '';
    if (typeof entrypoint === 'string' && entrypoint.trim()) {
      const entryCheck = validateAndSanitizePath(entrypoint.trim());
      if (!entryCheck.valid) {
        return NextResponse.json(
          {
            stdout: '',
            stderr: `cortex: invalid entrypoint "${entrypoint}": ${entryCheck.error}\n`,
            error: entryCheck.error || 'Invalid entrypoint path',
            exitCode: 1,
          },
          { status: 400 }
        );
      }
      sanitizedBodyEntrypoint = entryCheck.sanitizedPath!;
    }

    // Parse Execution Commands ('run', 'python', 'python3', 'node', 'gcc', 'g++', './main', './a.out')
    const tokens = tokenizeCommand(trimmedCmd);
    const cmdHead = tokens[0] || '';
    const restTokens = tokens.slice(1);

    let runLang = 'python';
    let targetFile = '';
    let execArgs: string[] = [];

    if (cmdHead === 'run') {
      if (restTokens.length > 0) {
        const rawTarget = restTokens[0];
        const targetCheck = validateAndSanitizePath(rawTarget);
        if (!targetCheck.valid) {
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: invalid target file "${rawTarget}": ${targetCheck.error}\n`,
              error: targetCheck.error || 'Invalid target file path',
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        targetFile = targetCheck.sanitizedPath!;
        execArgs = restTokens.slice(1);
      } else {
        const fallbackFile =
          currentFiles.find((f) => !f.isFolder && (f.name.startsWith('main.') || f.name.startsWith('index.'))) ||
          currentFiles.find((f) => !f.isFolder);
        targetFile =
          sanitizedBodyEntrypoint ||
          getRelativeFilePath(fallbackFile) ||
          'main.py';
      }
    } else if (cmdHead === 'python' || cmdHead === 'python3') {
      runLang = 'python';
      const SAFE_PYTHON_FLAGS = new Set(['-u', '-B', '-O', '-OO', '-E', '-s', '-S', '-v', '-x']);
      let targetIdx = -1;
      for (let i = 0; i < restTokens.length; i++) {
        const tok = restTokens[i];
        if (tok.startsWith('-')) {
          if (SAFE_PYTHON_FLAGS.has(tok)) {
            continue;
          }
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: prohibited or unsupported Python flag "${tok}"\n`,
              error: `Prohibited or unsupported Python flag "${tok}"`,
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        targetIdx = i;
        break;
      }

      if (targetIdx !== -1) {
        const rawTarget = restTokens[targetIdx];
        const targetCheck = validateAndSanitizePath(rawTarget);
        if (!targetCheck.valid) {
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: invalid target file "${rawTarget}": ${targetCheck.error}\n`,
              error: targetCheck.error || 'Invalid target file path',
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        targetFile = targetCheck.sanitizedPath!;
        execArgs = restTokens.slice(targetIdx + 1);
      } else {
        const fallbackPy = currentFiles.find((f) => !f.isFolder && f.name.endsWith('.py'));
        targetFile =
          (sanitizedBodyEntrypoint && sanitizedBodyEntrypoint.endsWith('.py') ? sanitizedBodyEntrypoint : '') ||
          getRelativeFilePath(fallbackPy) ||
          'main.py';
      }
    } else if (cmdHead === 'node') {
      runLang = 'javascript';
      const SAFE_NODE_FLAGS = new Set(['--no-warnings', '--trace-warnings']);
      let targetIdx = -1;
      for (let i = 0; i < restTokens.length; i++) {
        const tok = restTokens[i];
        if (tok.startsWith('-')) {
          if (SAFE_NODE_FLAGS.has(tok)) {
            continue;
          }
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: prohibited or unsupported Node flag "${tok}"\n`,
              error: `Prohibited or unsupported Node flag "${tok}"`,
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        targetIdx = i;
        break;
      }

      if (targetIdx !== -1) {
        const rawTarget = restTokens[targetIdx];
        const targetCheck = validateAndSanitizePath(rawTarget);
        if (!targetCheck.valid) {
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: invalid target file "${rawTarget}": ${targetCheck.error}\n`,
              error: targetCheck.error || 'Invalid target file path',
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        targetFile = targetCheck.sanitizedPath!;
        execArgs = restTokens.slice(targetIdx + 1);
      } else {
        const fallbackNode = currentFiles.find(
          (f) => !f.isFolder && (f.name.endsWith('.js') || f.name.endsWith('.mjs') || f.name.endsWith('.ts'))
        );
        targetFile =
          (sanitizedBodyEntrypoint &&
          (sanitizedBodyEntrypoint.endsWith('.js') ||
            sanitizedBodyEntrypoint.endsWith('.mjs') ||
            sanitizedBodyEntrypoint.endsWith('.ts'))
            ? sanitizedBodyEntrypoint
            : '') ||
          getRelativeFilePath(fallbackNode) ||
          'index.js';
      }
    } else if (cmdHead === 'gcc' || cmdHead === 'g++') {
      const isCpp = cmdHead === 'g++';
      runLang = isCpp ? 'cpp' : 'c';
      let rawTarget = '';
      const trailingArgs: string[] = [];

      for (let i = 0; i < restTokens.length; i++) {
        const tok = restTokens[i];
        if (tok === '-o' && i + 1 < restTokens.length) {
          const outCheck = validateAndSanitizePath(restTokens[i + 1]);
          if (!outCheck.valid) {
            return NextResponse.json(
              {
                stdout: '',
                stderr: `cortex: invalid output path "${restTokens[i + 1]}": ${outCheck.error}\n`,
                error: outCheck.error || 'Invalid output path',
                exitCode: 1,
              },
              { status: 400 }
            );
          }
          i++;
          continue;
        }
        if (!rawTarget && !tok.startsWith('-')) {
          rawTarget = tok;
        } else if (tok.startsWith('-')) {
          if (!SAFE_COMPILER_FLAG_PATTERN.test(tok)) {
            return NextResponse.json(
              {
                stdout: '',
                stderr: `cortex: disallowed compiler flag "${tok}"\n`,
                error: 'Disallowed compiler flag',
                exitCode: 1,
              },
              { status: 400 }
            );
          }
          trailingArgs.push(tok);
        } else {
          trailingArgs.push(tok);
        }
      }

      if (rawTarget) {
        const targetCheck = validateAndSanitizePath(rawTarget);
        if (!targetCheck.valid) {
          return NextResponse.json(
            {
              stdout: '',
              stderr: `cortex: invalid target file "${rawTarget}": ${targetCheck.error}\n`,
              error: targetCheck.error || 'Invalid target file path',
              exitCode: 1,
            },
            { status: 400 }
          );
        }
        targetFile = targetCheck.sanitizedPath!;
      } else {
        const fallbackC = currentFiles.find(
          (f) => !f.isFolder && (isCpp ? f.name.endsWith('.cpp') : f.name.endsWith('.c'))
        );
        targetFile =
          sanitizedBodyEntrypoint ||
          getRelativeFilePath(fallbackC) ||
          (isCpp ? 'main.cpp' : 'main.c');
      }
      execArgs = trailingArgs;
    } else if (cmdHead === './main' || cmdHead === './a.out') {
      execArgs = restTokens;
      const fallbackCOrCpp = currentFiles.find(
        (f) =>
          !f.isFolder &&
          (f.name.endsWith('.cpp') || f.name.endsWith('.cc') || f.name.endsWith('.cxx') || f.name.endsWith('.c'))
      );
      const cOrCppFile =
        (sanitizedBodyEntrypoint &&
        (sanitizedBodyEntrypoint.endsWith('.cpp') ||
          sanitizedBodyEntrypoint.endsWith('.cc') ||
          sanitizedBodyEntrypoint.endsWith('.cxx') ||
          sanitizedBodyEntrypoint.endsWith('.c'))
          ? sanitizedBodyEntrypoint
          : '') ||
        getRelativeFilePath(fallbackCOrCpp) ||
        'main.cpp';
      targetFile = cOrCppFile;
      runLang = targetFile.endsWith('.c') ? 'c' : 'cpp';
    }

    if (targetFile) {
      const clientIp =
        req.headers.get('cf-connecting-ip')?.trim() ||
        req.headers.get('x-real-ip')?.trim() ||
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        '127.0.0.1';
      const rateLimit = executionRateLimiter.checkRateLimit(clientIp);
      if (!rateLimit.allowed) {
        return NextResponse.json(
          {
            stdout: '',
            stderr: 'cortex: execution rate limit exceeded. Please wait a moment before running again.\n',
            exitCode: 129,
          },
          { status: 429 }
        );
      }

      if (targetFile.endsWith('.py')) runLang = 'python';
      else if (targetFile.endsWith('.js') || targetFile.endsWith('.mjs')) runLang = 'javascript';
      else if (targetFile.endsWith('.ts')) runLang = 'typescript';
      else if (targetFile.endsWith('.cpp') || targetFile.endsWith('.cc') || targetFile.endsWith('.cxx')) runLang = 'cpp';
      else if (targetFile.endsWith('.c')) runLang = 'c';
      else if (targetFile.endsWith('.java')) runLang = 'java';
      else if (targetFile.endsWith('.go')) runLang = 'go';
      else if (targetFile.endsWith('.rs')) runLang = 'rust';
      else if (targetFile.endsWith('.sql')) runLang = 'sql';
      else if (targetFile.endsWith('.cs')) runLang = 'csharp';
      else if (targetFile.endsWith('.rb')) runLang = 'ruby';
      else if (targetFile.endsWith('.php')) runLang = 'php';

      const mode = getExecutionMode();
      let result: ExecutionResult;

      const execReq: ExecutionRequest = {
        language: runLang,
        version: '*',
        files: currentFiles,
        stdin: resolvedStdin,
        args: execArgs,
        entrypoint: targetFile,
      };

      const isNonProduction = process.env.NODE_ENV !== 'production';

      if (mode === 'docker') {
        const { executeInDockerSandbox } = await import('@/lib/execution/docker-sandbox');
        result = await executeInDockerSandbox(execReq);
      } else if (mode === 'development' || isNonProduction) {
        const { executeInLocalSandbox } = await import('@/lib/execution/local-sandbox');
        result = await executeInLocalSandbox(execReq);
      } else {
        result = await executeInCloudRunner(execReq);
      }

      return NextResponse.json({
        stdout: result.stdout || (result.compileOutput ? `${result.compileOutput}\n` : ''),
        stderr: result.stderr,
        exitCode: result.exitCode,
        stdin: resolvedStdin,
        files: syncFiles,
      });
    }

    // Default: Unrecognized command
    return NextResponse.json({
      stdout: '',
      stderr: `cortex: command not found: ${trimmedCmd}. Type 'help' for available commands or 'run' to execute code.\n`,
      exitCode: 127,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Terminal execution failed' }, { status: 500 });
  }
}
