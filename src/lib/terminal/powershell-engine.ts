import { ProjectFile } from '@/lib/execution/types';
import {
  executeJavaScriptInWorker,
  executePythonInPyodide,
  executeTypeScriptInWorker,
  runPipCommandInPyodide,
} from '@/lib/execution/wasm-runner';

export interface TerminalSessionState {
  cwd: string;
  dirStack: string[];
  env: Record<string, string>;
}

export interface TerminalExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  clear?: boolean;
  nextState?: TerminalSessionState;
  updatedFiles?: ProjectFile[];
  handled: boolean;
}

export const POWERSHELL_COMMANDS = [
  'pip',
  'pip3',
  'python',
  'python3',
  'node',
  'run',
  'gcc',
  'g++',
  'Get-ChildItem',
  'dir',
  'ls',
  'gci',
  'Get-Location',
  'pwd',
  'Set-Location',
  'cd',
  'Push-Location',
  'Pop-Location',
  'Get-Content',
  'cat',
  'type',
  'New-Item',
  'mkdir',
  'touch',
  'Set-Content',
  'Add-Content',
  'Copy-Item',
  'cp',
  'Move-Item',
  'mv',
  'Rename-Item',
  'Remove-Item',
  'rm',
  'del',
  'Test-Path',
  'Select-String',
  'sls',
  'Measure-Object',
  'Sort-Object',
  'Select-Object',
  'Write-Output',
  'Write-Host',
  'echo',
  'Invoke-WebRequest',
  'Invoke-RestMethod',
  'iwr',
  'irm',
  'curl',
  'wget',
  'Get-Date',
  'Get-Random',
  'Get-Command',
  'Get-History',
  'Get-Help',
  'help',
  'Clear-Host',
  'cls',
  'clear',
  'whoami',
  'hostname',
];

export function createInitialSessionState(): TerminalSessionState {
  return {
    cwd: 'C:\\Users\\sandbox\\workspace',
    dirStack: [],
    env: {
      USER: 'sandbox',
      USERNAME: 'sandbox',
      COMPUTERNAME: 'CORTEX-PWSH',
      OS: 'Windows_NT (Browser WASM Sandbox)',
      HOME: 'C:\\Users\\sandbox',
      PWD: 'C:\\Users\\sandbox\\workspace',
      PYTHONUNBUFFERED: '1',
      TERM: 'xterm-256color',
    },
  };
}

function tokenizeArgs(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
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

function splitOutsideQuotes(input: string, separator: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (input.slice(i, i + separator.length) === separator) {
      parts.push(current.trim());
      current = '';
      i += separator.length - 1;
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0) {
    parts.push(current.trim());
  }
  return parts;
}

function splitChainStatements(input: string): Array<{ cmd: string; op: ';' | '&&' }> {
  const result: Array<{ cmd: string; op: ';' | '&&' }> = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let nextOp: ';' | '&&' = ';';

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (input[i] === '&' && input[i + 1] === '&') {
      if (current.trim()) result.push({ cmd: current.trim(), op: nextOp });
      current = '';
      nextOp = '&&';
      i += 1;
      continue;
    }
    if (ch === ';') {
      if (current.trim()) result.push({ cmd: current.trim(), op: nextOp });
      current = '';
      nextOp = ';';
      continue;
    }
    current += ch;
  }
  if (current.trim()) {
    result.push({ cmd: current.trim(), op: nextOp });
  }
  return result;
}

const WORKSPACE_ROOT = 'C:\\Users\\sandbox\\workspace';

function cwdToRelativePrefix(cwd: string): string {
  const norm = cwd.replace(/\//g, '\\').replace(/\\+$/, '');
  if (norm.toLowerCase() === WORKSPACE_ROOT.toLowerCase()) return '';
  if (norm.toLowerCase().startsWith(WORKSPACE_ROOT.toLowerCase() + '\\')) {
    return norm
      .slice(WORKSPACE_ROOT.length + 1)
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '');
  }
  return '';
}

function resolveWorkspacePath(rawPath: string, cwd: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').trim();
  const baseParts = cwdToRelativePrefix(cwd).split('/').filter(Boolean);
  const parts = cleaned.startsWith('/') ? [] : [...baseParts];

  for (const seg of cleaned.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.join('/');
}

function normalizeFileRelPath(file: ProjectFile): string {
  const p = (file.path || file.name || '').replace(/^\/+/, '');
  return p;
}

function findWorkspaceFile(files: ProjectFile[], relPath: string): ProjectFile | undefined {
  const norm = relPath.replace(/^\/+/, '');
  return (
    files.find((f) => normalizeFileRelPath(f) === norm) ||
    files.find((f) => !f.isFolder && f.name === norm)
  );
}

function upsertWorkspaceFile(
  files: ProjectFile[],
  relPath: string,
  content: string,
  isFolder = false
): ProjectFile[] {
  const norm = relPath.replace(/^\/+/, '');
  const parts = norm.split('/').filter(Boolean);
  const name = parts[parts.length - 1] || norm;
  const fullPath = `/${norm}`;
  const existingIdx = files.findIndex((f) => normalizeFileRelPath(f) === norm);

  if (existingIdx !== -1) {
    return files.map((f, i) => (i === existingIdx ? { ...f, content, isFolder } : f));
  }

  return [
    ...files,
    {
      id: `${isFolder ? 'dir' : 'file'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      path: fullPath,
      content,
      isFolder,
    },
  ];
}

function expandEnvVars(str: string, env: Record<string, string>, cwd: string): string {
  return str
    .replace(/\$env:([A-Za-z0-9_]+)/gi, (_, k) => env[k] ?? env[k.toUpperCase()] ?? '')
    .replace(/\$PWD/gi, cwd)
    .replace(/\$HOME/gi, env.HOME || 'C:\\Users\\sandbox');
}

function formatPowerShellHelp(): string {
  return [
    'Cortex PowerShell Workspace (Windows PowerShell Compatible + Real pip/WASM)',
    '',
    'Python & Package Management (Pyodide WebAssembly + PyPI):',
    '  pip install <pkg...>         Install Python packages (e.g. pip install numpy pandas sympy)',
    '  pip install -r <file>        Install packages listed in requirements.txt',
    '  pip list | pip freeze        List installed Python packages',
    '  pip show <pkg>               Inspect package metadata from PyPI',
    '  pip uninstall [-y] <pkg>     Remove an installed package',
    '  python [file] | python -c    Run Python scripts or inline code with installed packages',
    '',
    'PowerShell Filesystem & Workspace Cmdlets:',
    '  Get-ChildItem (ls, dir)      List workspace files and folders',
    '  Set-Location (cd)            Change current directory',
    '  Get-Location (pwd)           Print current directory',
    '  Get-Content (cat, type)      Print file contents (supports -Head / -Tail)',
    '  New-Item (mkdir, touch)      Create file or directory (-ItemType Directory)',
    '  Set-Content / Add-Content    Write or append content to a file',
    '  Copy-Item (cp) / Move-Item   Copy, move, or rename workspace files',
    '  Remove-Item (rm, del)        Delete workspace files or directories',
    '  Select-String (sls, grep)    Search text across files or piped output',
    '  Test-Path <path>             Check if a file or directory exists',
    '',
    'Web, Scripting & Utilities:',
    '  Invoke-WebRequest (curl, iwr) Fetch URL or download (-OutFile <name> saves to workspace)',
    '  Invoke-RestMethod (irm)       Fetch and pretty-print JSON/API responses',
    '  node [file] | node -e         Run JavaScript in isolated Web Worker',
    '  run [file]                    Run active program (Python, JS, C++, C, etc.)',
    '  Clear-Host (cls, clear)       Clear terminal output',
    '  Pipes (|), Chaining (; / &&), Redirection (> / >>), and $env:VAR are supported.',
    '',
  ].join('\n');
}

export async function executePowerShellCommand(
  rawInput: string,
  initialFiles: ProjectFile[],
  sessionState: TerminalSessionState,
  options: {
    stdin?: string;
    activeFilePath?: string;
    history?: string[];
  } = {}
): Promise<TerminalExecResult> {
  const statements = splitChainStatements(rawInput.trim());
  if (statements.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0, handled: true };
  }

  let currentFiles = [...initialFiles];
  let filesModified = false;
  let state: TerminalSessionState = {
    cwd: sessionState.cwd,
    dirStack: [...sessionState.dirStack],
    env: { ...sessionState.env },
  };
  let allStdout = '';
  let allStderr = '';
  let lastExitCode = 0;

  for (const stmt of statements) {
    if (stmt.op === '&&' && lastExitCode !== 0) {
      break;
    }

    const res = await executeSingleStatement(
      stmt.cmd,
      currentFiles,
      state,
      options.stdin || '',
      options.activeFilePath,
      options.history || []
    );

    if (!res.handled) {
      return {
        stdout: allStdout,
        stderr: allStderr,
        exitCode: lastExitCode,
        nextState: state,
        updatedFiles: filesModified ? currentFiles : undefined,
        handled: false,
      };
    }

    if (res.clear) {
      return {
        stdout: '',
        stderr: '',
        exitCode: 0,
        clear: true,
        nextState: res.nextState || state,
        updatedFiles: filesModified ? currentFiles : undefined,
        handled: true,
      };
    }

    if (res.nextState) state = res.nextState;
    if (res.updatedFiles) {
      currentFiles = res.updatedFiles;
      filesModified = true;
    }
    if (res.stdout) allStdout += res.stdout;
    if (res.stderr) allStderr += res.stderr;
    lastExitCode = res.exitCode;
  }

  return {
    stdout: allStdout,
    stderr: allStderr,
    exitCode: lastExitCode,
    nextState: state,
    updatedFiles: filesModified ? currentFiles : undefined,
    handled: true,
  };
}

async function executeSingleStatement(
  statement: string,
  files: ProjectFile[],
  state: TerminalSessionState,
  stdin: string,
  activeFilePath: string | undefined,
  history: string[]
): Promise<TerminalExecResult> {
  let workingCmd = statement.trim();
  let workingFiles = [...files];
  let filesChanged = false;

  // Handle variable assignment: $env:FOO = "bar" or export FOO=bar
  const envAssignMatch = workingCmd.match(/^\$env:([A-Za-z0-9_]+)\s*=\s*(.+)$/i);
  if (envAssignMatch) {
    const key = envAssignMatch[1];
    let val = envAssignMatch[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    const nextState: TerminalSessionState = {
      ...state,
      env: { ...state.env, [key]: expandEnvVars(val, state.env, state.cwd) },
    };
    return { stdout: '', stderr: '', exitCode: 0, nextState, handled: true };
  }

  // Handle output redirection (> or >>) outside quotes
  let redirectMode: 'overwrite' | 'append' | null = null;
  let redirectTarget = '';
  const appendParts = splitOutsideQuotes(workingCmd, '>>');
  if (appendParts.length === 2) {
    workingCmd = appendParts[0];
    redirectTarget = tokenizeArgs(appendParts[1])[0] || '';
    redirectMode = 'append';
  } else {
    const overwriteParts = splitOutsideQuotes(workingCmd, '>');
    if (overwriteParts.length === 2) {
      workingCmd = overwriteParts[0];
      redirectTarget = tokenizeArgs(overwriteParts[1])[0] || '';
      redirectMode = 'overwrite';
    }
  }

  // Handle pipelines (|)
  const pipeStages = splitOutsideQuotes(workingCmd, '|');
  let pipeData = stdin;
  let currentState = state;
  let stageStderr = '';
  let stageExit = 0;

  for (let idx = 0; idx < pipeStages.length; idx++) {
    const stageCmd = expandEnvVars(pipeStages[idx], currentState.env, currentState.cwd);
    const isLastStage = idx === pipeStages.length - 1;

    const stageRes = await executeStage(
      stageCmd,
      workingFiles,
      currentState,
      pipeData,
      activeFilePath,
      history
    );

    if (!stageRes.handled) {
      // If there's only 1 stage and no redirect, let server handle it (e.g. gcc, g++, java)
      if (pipeStages.length === 1 && !redirectMode) {
        return { stdout: '', stderr: '', exitCode: 0, handled: false };
      }
      return {
        stdout: '',
        stderr: `cortex: command not supported in pipeline: ${stageCmd}\n`,
        exitCode: 127,
        handled: true,
      };
    }

    if (stageRes.clear) {
      return stageRes;
    }
    if (stageRes.nextState) currentState = stageRes.nextState;
    if (stageRes.updatedFiles) {
      workingFiles = stageRes.updatedFiles;
      filesChanged = true;
    }
    if (stageRes.stderr) stageStderr += stageRes.stderr;
    stageExit = stageRes.exitCode;
    pipeData = stageRes.stdout;

    if (isLastStage && redirectMode && redirectTarget) {
      const rel = resolveWorkspacePath(redirectTarget, currentState.cwd);
      const existing = findWorkspaceFile(workingFiles, rel);
      const nextContent =
        redirectMode === 'append' && existing
          ? (existing.content || '') + pipeData
          : pipeData;
      workingFiles = upsertWorkspaceFile(workingFiles, rel, nextContent, false);
      filesChanged = true;
      pipeData = '';
    }
  }

  return {
    stdout: pipeData,
    stderr: stageStderr,
    exitCode: stageExit,
    nextState: currentState,
    updatedFiles: filesChanged ? workingFiles : undefined,
    handled: true,
  };
}

async function executeStage(
  stageCmd: string,
  files: ProjectFile[],
  state: TerminalSessionState,
  pipedInput: string,
  activeFilePath: string | undefined,
  history: string[]
): Promise<TerminalExecResult> {
  const tokens = tokenizeArgs(stageCmd);
  if (tokens.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0, handled: true };
  }

  const rawHead = tokens[0];
  const head = rawHead.toLowerCase();
  const args = tokens.slice(1);

  // Clear-Host / cls / clear
  if (head === 'clear' || head === 'cls' || head === 'clear-host') {
    return { stdout: '', stderr: '', exitCode: 0, clear: true, handled: true };
  }

  // Help / Get-Help
  if (head === 'help' || head === 'get-help' || head === 'man') {
    return { stdout: formatPowerShellHelp(), stderr: '', exitCode: 0, handled: true };
  }

  // $PSVersionTable
  if (head === '$psversiontable') {
    return {
      stdout: [
        'Name                           Value',
        '----                           -----',
        'PSVersion                      7.4.6 (Cortex Virtual PowerShell)',
        'PSEdition                      Core',
        'Platform                       Browser-WASM',
        'PythonRuntime                  3.12 (Pyodide)',
        '',
      ].join('\n'),
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // pwd / Get-Location
  if (head === 'pwd' || head === 'get-location' || head === 'gl') {
    return {
      stdout: `\nPath\n----\n${state.cwd}\n\n`,
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // cd / Set-Location
  if (head === 'cd' || head === 'set-location' || head === 'sl' || head === 'chdir') {
    const target = args[0] || WORKSPACE_ROOT;
    if (target === '~' || target === '\\' || target === '/') {
      const nextState: TerminalSessionState = {
        ...state,
        cwd: WORKSPACE_ROOT,
        env: { ...state.env, PWD: WORKSPACE_ROOT },
      };
      return { stdout: '', stderr: '', exitCode: 0, nextState, handled: true };
    }
    const rel = resolveWorkspacePath(target, state.cwd);
    const nextCwd = rel ? `${WORKSPACE_ROOT}\\${rel.replace(/\//g, '\\')}` : WORKSPACE_ROOT;
    const existsDir =
      rel === '' ||
      files.some(
        (f) =>
          (f.isFolder && normalizeFileRelPath(f) === rel) ||
          normalizeFileRelPath(f).startsWith(rel + '/')
      );
    if (!existsDir) {
      return {
        stdout: '',
        stderr: `Set-Location : Cannot find path '${nextCwd}' because it does not exist.\n`,
        exitCode: 1,
        handled: true,
      };
    }
    const nextState: TerminalSessionState = {
      ...state,
      cwd: nextCwd,
      env: { ...state.env, PWD: nextCwd },
    };
    return { stdout: '', stderr: '', exitCode: 0, nextState, handled: true };
  }

  // Push-Location / Pop-Location
  if (head === 'push-location' || head === 'pushd') {
    const target = args[0] || '.';
    const nextDirStack = [...state.dirStack, state.cwd];
    const cdRes = await executeStage(
      `Set-Location "${target}"`,
      files,
      { ...state, dirStack: nextDirStack },
      pipedInput,
      activeFilePath,
      history
    );
    return {
      ...cdRes,
      nextState: cdRes.nextState
        ? { ...cdRes.nextState, dirStack: nextDirStack }
        : { ...state, dirStack: nextDirStack },
    };
  }

  if (head === 'pop-location' || head === 'popd') {
    if (state.dirStack.length === 0) {
      return { stdout: '', stderr: '', exitCode: 0, handled: true };
    }
    const nextStack = [...state.dirStack];
    const popped = nextStack.pop()!;
    return {
      stdout: '',
      stderr: '',
      exitCode: 0,
      nextState: {
        ...state,
        cwd: popped,
        dirStack: nextStack,
        env: { ...state.env, PWD: popped },
      },
      handled: true,
    };
  }

  // ls / dir / Get-ChildItem
  if (head === 'ls' || head === 'dir' || head === 'get-childitem' || head === 'gci') {
    const targetArg = args.find((a) => !a.startsWith('-')) || '';
    if (targetArg.toLowerCase() === 'env:') {
      const rows = Object.entries(state.env)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k.padEnd(24)} ${v}`);
      return {
        stdout: ['Name                     Value', '----                     -----', ...rows, ''].join(
          '\n'
        ),
        stderr: '',
        exitCode: 0,
        handled: true,
      };
    }

    const relPrefix = targetArg ? resolveWorkspacePath(targetArg, state.cwd) : cwdToRelativePrefix(state.cwd);
    const seen = new Set<string>();
    const entries: Array<{ isDir: boolean; size: number; name: string }> = [];

    for (const f of files) {
      const rel = normalizeFileRelPath(f);
      if (relPrefix && !rel.startsWith(relPrefix + '/') && rel !== relPrefix) continue;
      const remainder = relPrefix ? rel.slice(relPrefix.length + 1) : rel;
      if (!remainder) continue;
      const slashIdx = remainder.indexOf('/');
      const childName = slashIdx === -1 ? remainder : remainder.slice(0, slashIdx);
      if (seen.has(childName)) continue;
      seen.add(childName);
      const isDir = slashIdx !== -1 || Boolean(f.isFolder);
      entries.push({
        isDir,
        size: isDir ? 0 : (f.content || '').length,
        name: childName,
      });
    }

    entries.sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1));
    const nowStr = new Date().toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    });
    const header = [
      '',
      `    Directory: ${state.cwd}`,
      '',
      'Mode                 LastWriteTime         Length Name',
      '----                 -------------         ------ ----',
    ];
    const rows = entries.map((e) => {
      const mode = e.isDir ? 'd-----' : '-a----';
      const len = e.isDir ? '' : String(e.size);
      return `${mode.padEnd(21)}${nowStr.padEnd(14)}${len.padStart(14)} ${e.name}`;
    });
    return {
      stdout: [...header, ...rows, ''].join('\n'),
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // Get-Content / cat / type / gc
  if (head === 'cat' || head === 'type' || head === 'get-content' || head === 'gc') {
    const fileArg = args.find((a) => !a.startsWith('-'));
    if (!fileArg) {
      return { stdout: pipedInput, stderr: '', exitCode: 0, handled: true };
    }
    const rel = resolveWorkspacePath(fileArg, state.cwd);
    const found = findWorkspaceFile(files, rel);
    if (!found || found.isFolder) {
      return {
        stdout: '',
        stderr: `Get-Content : Cannot find path '${fileArg}' because it does not exist.\n`,
        exitCode: 1,
        handled: true,
      };
    }
    let lines = (found.content || '').split('\n');
    const headIdx = args.findIndex((a) => a.toLowerCase() === '-head' || a.toLowerCase() === '-totalcount');
    const tailIdx = args.findIndex((a) => a.toLowerCase() === '-tail');
    if (headIdx !== -1 && args[headIdx + 1]) {
      const n = Math.max(0, parseInt(args[headIdx + 1], 10) || 10);
      lines = lines.slice(0, n);
    } else if (tailIdx !== -1 && args[tailIdx + 1]) {
      const n = Math.max(0, parseInt(args[tailIdx + 1], 10) || 10);
      lines = lines.slice(-n);
    }
    const out = lines.join('\n');
    return {
      stdout: out.endsWith('\n') ? out : out + '\n',
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // mkdir / md / New-Item / touch / ni
  if (head === 'mkdir' || head === 'md' || head === 'touch' || head === 'new-item' || head === 'ni') {
    const isDirFlag =
      head === 'mkdir' ||
      head === 'md' ||
      args.some((a) => a.toLowerCase() === 'directory');
    let valueContent = '';
    const valueIdx = args.findIndex((a) => a.toLowerCase() === '-value');
    if (valueIdx !== -1 && args[valueIdx + 1] !== undefined) {
      valueContent = args[valueIdx + 1];
    }

    const targets: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const tok = args[i];
      if (tok.toLowerCase() === '-itemtype' || tok.toLowerCase() === '-value' || tok.toLowerCase() === '-path') {
        i++;
        continue;
      }
      if (tok.startsWith('-')) continue;
      targets.push(tok);
    }

    if (targets.length === 0) {
      return {
        stdout: '',
        stderr: `${rawHead} : Missing path operand.\n`,
        exitCode: 1,
        handled: true,
      };
    }

    let nextFiles = [...files];
    for (const t of targets) {
      const rel = resolveWorkspacePath(t, state.cwd);
      nextFiles = upsertWorkspaceFile(nextFiles, rel, isDirFlag ? '' : valueContent, isDirFlag);
    }
    return {
      stdout: `Created ${targets.join(', ')}\n`,
      stderr: '',
      exitCode: 0,
      updatedFiles: nextFiles,
      handled: true,
    };
  }

  // Set-Content / Add-Content / Out-File
  if (head === 'set-content' || head === 'sc' || head === 'add-content' || head === 'ac' || head === 'out-file') {
    const isAppend = head === 'add-content' || head === 'ac' || args.some((a) => a.toLowerCase() === '-append');
    let fileArg = '';
    let valueArg = pipedInput;
    for (let i = 0; i < args.length; i++) {
      const tok = args[i];
      if (tok.toLowerCase() === '-path' && args[i + 1]) {
        fileArg = args[++i];
      } else if (tok.toLowerCase() === '-value' && args[i + 1] !== undefined) {
        valueArg = args[++i];
      } else if (!tok.startsWith('-')) {
        if (!fileArg) fileArg = tok;
        else valueArg = tok;
      }
    }
    if (!fileArg) {
      return { stdout: '', stderr: `${rawHead} : Target path is required.\n`, exitCode: 1, handled: true };
    }
    const rel = resolveWorkspacePath(fileArg, state.cwd);
    const existing = findWorkspaceFile(files, rel);
    const content = isAppend && existing ? (existing.content || '') + valueArg : valueArg;
    const nextFiles = upsertWorkspaceFile(files, rel, content, false);
    return { stdout: '', stderr: '', exitCode: 0, updatedFiles: nextFiles, handled: true };
  }

  // Copy-Item / cp / copy
  if (head === 'cp' || head === 'copy' || head === 'copy-item' || head === 'cpi') {
    const pos = args.filter((a) => !a.startsWith('-'));
    if (pos.length < 2) {
      return { stdout: '', stderr: 'Copy-Item : Source and destination paths are required.\n', exitCode: 1, handled: true };
    }
    const srcRel = resolveWorkspacePath(pos[0], state.cwd);
    const dstRel = resolveWorkspacePath(pos[1], state.cwd);
    const srcFile = findWorkspaceFile(files, srcRel);
    if (!srcFile) {
      return { stdout: '', stderr: `Copy-Item : Cannot find path '${pos[0]}'.\n`, exitCode: 1, handled: true };
    }
    const nextFiles = upsertWorkspaceFile(files, dstRel, srcFile.content || '', Boolean(srcFile.isFolder));
    return { stdout: '', stderr: '', exitCode: 0, updatedFiles: nextFiles, handled: true };
  }

  // Move-Item / mv / move / Rename-Item / ren
  if (head === 'mv' || head === 'move' || head === 'move-item' || head === 'mi' || head === 'ren' || head === 'rename-item' || head === 'rni') {
    const pos = args.filter((a) => !a.startsWith('-'));
    if (pos.length < 2) {
      return { stdout: '', stderr: `${rawHead} : Source and destination paths are required.\n`, exitCode: 1, handled: true };
    }
    const srcRel = resolveWorkspacePath(pos[0], state.cwd);
    const dstRel = resolveWorkspacePath(pos[1], state.cwd);
    const srcFile = findWorkspaceFile(files, srcRel);
    if (!srcFile) {
      return { stdout: '', stderr: `${rawHead} : Cannot find path '${pos[0]}'.\n`, exitCode: 1, handled: true };
    }
    const filtered = files.filter((f) => f.id !== srcFile.id);
    const nextFiles = upsertWorkspaceFile(filtered, dstRel, srcFile.content || '', Boolean(srcFile.isFolder));
    return { stdout: '', stderr: '', exitCode: 0, updatedFiles: nextFiles, handled: true };
  }

  // Remove-Item / rm / del / erase / rmdir / rd
  if (head === 'rm' || head === 'del' || head === 'erase' || head === 'rmdir' || head === 'rd' || head === 'remove-item' || head === 'ri') {
    const pos = args.filter((a) => !a.startsWith('-'));
    if (pos.length === 0) {
      return { stdout: '', stderr: `${rawHead} : Path is required.\n`, exitCode: 1, handled: true };
    }
    let nextFiles = [...files];
    for (const p of pos) {
      const rel = resolveWorkspacePath(p, state.cwd);
      const beforeLen = nextFiles.length;
      nextFiles = nextFiles.filter(
        (f) => normalizeFileRelPath(f) !== rel && !normalizeFileRelPath(f).startsWith(rel + '/')
      );
      if (nextFiles.length === beforeLen) {
        return {
          stdout: '',
          stderr: `Remove-Item : Cannot find path '${p}' because it does not exist.\n`,
          exitCode: 1,
          handled: true,
        };
      }
    }
    return { stdout: '', stderr: '', exitCode: 0, updatedFiles: nextFiles, handled: true };
  }

  // Test-Path
  if (head === 'test-path') {
    const target = args.find((a) => !a.startsWith('-'));
    if (!target) return { stdout: 'False\n', stderr: '', exitCode: 0, handled: true };
    const rel = resolveWorkspacePath(target, state.cwd);
    const exists =
      rel === '' ||
      files.some(
        (f) => normalizeFileRelPath(f) === rel || normalizeFileRelPath(f).startsWith(rel + '/')
      );
    return { stdout: `${exists ? 'True' : 'False'}\n`, stderr: '', exitCode: 0, handled: true };
  }

  // Write-Output / Write-Host / echo
  if (head === 'echo' || head === 'write-output' || head === 'write' || head === 'write-host') {
    return { stdout: args.join(' ') + '\n', stderr: '', exitCode: 0, handled: true };
  }

  // Select-String / grep / findstr
  if (head === 'select-string' || head === 'sls' || head === 'grep' || head === 'findstr') {
    const pos = args.filter((a) => !a.startsWith('-'));
    const pattern = pos[0] || '';
    if (!pattern) {
      return { stdout: '', stderr: `${rawHead} : Pattern is required.\n`, exitCode: 1, handled: true };
    }
    let regex: RegExp;
    try {
      regex = new RegExp(pattern, 'i');
    } catch {
      return { stdout: '', stderr: `${rawHead} : Invalid pattern '${pattern}'.\n`, exitCode: 1, handled: true };
    }

    if (pos.length === 1 && pipedInput) {
      const matched = pipedInput
        .split('\n')
        .filter((line) => regex.test(line))
        .join('\n');
      return {
        stdout: matched ? matched + '\n' : '',
        stderr: '',
        exitCode: matched ? 0 : 1,
        handled: true,
      };
    }

    const targets = pos.slice(1);
    const searchFiles =
      targets.length > 0
        ? files.filter((f) => targets.some((t) => normalizeFileRelPath(f) === resolveWorkspacePath(t, state.cwd)))
        : files.filter((f) => !f.isFolder);

    const hits: string[] = [];
    for (const f of searchFiles) {
      const lines = (f.content || '').split('\n');
      lines.forEach((line, idx) => {
        if (regex.test(line)) {
          hits.push(`${normalizeFileRelPath(f)}:${idx + 1}:${line}`);
        }
      });
    }
    return {
      stdout: hits.length > 0 ? hits.join('\n') + '\n' : '',
      stderr: '',
      exitCode: hits.length > 0 ? 0 : 1,
      handled: true,
    };
  }

  // Measure-Object / wc
  if (head === 'measure-object' || head === 'measure' || head === 'wc') {
    let text = pipedInput;
    const fileArg = args.find((a) => !a.startsWith('-'));
    if (fileArg) {
      const f = findWorkspaceFile(files, resolveWorkspacePath(fileArg, state.cwd));
      if (!f) {
        return { stdout: '', stderr: `${rawHead} : File not found '${fileArg}'.\n`, exitCode: 1, handled: true };
      }
      text = f.content || '';
    }
    const lines = text ? text.replace(/\n$/, '').split('\n').length : 0;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    return {
      stdout: `Lines: ${lines}  Words: ${words}  Characters: ${chars}\n`,
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // Sort-Object / sort
  if (head === 'sort-object' || head === 'sort') {
    const desc = args.some((a) => a.toLowerCase() === '-descending' || a === '-r');
    const lines = pipedInput.split('\n').filter((l) => l.length > 0);
    lines.sort((a, b) => (desc ? b.localeCompare(a) : a.localeCompare(b)));
    return {
      stdout: lines.length > 0 ? lines.join('\n') + '\n' : '',
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // Select-Object / select
  if (head === 'select-object' || head === 'select') {
    const lines = pipedInput.split('\n').filter((l) => l.length > 0);
    const firstIdx = args.findIndex((a) => a.toLowerCase() === '-first');
    const lastIdx = args.findIndex((a) => a.toLowerCase() === '-last');
    let out = lines;
    if (firstIdx !== -1 && args[firstIdx + 1]) {
      out = lines.slice(0, Math.max(0, parseInt(args[firstIdx + 1], 10) || 10));
    } else if (lastIdx !== -1 && args[lastIdx + 1]) {
      out = lines.slice(-(Math.max(0, parseInt(args[lastIdx + 1], 10) || 10)));
    }
    return {
      stdout: out.length > 0 ? out.join('\n') + '\n' : '',
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // Invoke-WebRequest / iwr / curl / wget / Invoke-RestMethod / irm
  if (
    head === 'invoke-webrequest' ||
    head === 'iwr' ||
    head === 'curl' ||
    head === 'wget' ||
    head === 'invoke-restmethod' ||
    head === 'irm'
  ) {
    let url = '';
    let outFile = '';
    for (let i = 0; i < args.length; i++) {
      const tok = args[i];
      if ((tok.toLowerCase() === '-outfile' || tok === '-o' || tok === '-O') && args[i + 1]) {
        outFile = args[++i];
      } else if (tok.toLowerCase() === '-uri' && args[i + 1]) {
        url = args[++i];
      } else if (!tok.startsWith('-') && !url) {
        url = tok;
      }
    }
    if (!url) {
      return { stdout: '', stderr: `${rawHead} : URL is required.\n`, exitCode: 1, handled: true };
    }
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }
    try {
      const res = await fetch(url);
      const text = await res.text();
      if (!res.ok) {
        return {
          stdout: '',
          stderr: `${rawHead} : HTTP ${res.status} ${res.statusText}\n${text.slice(0, 400)}\n`,
          exitCode: 1,
          handled: true,
        };
      }
      if (outFile) {
        const rel = resolveWorkspacePath(outFile, state.cwd);
        const nextFiles = upsertWorkspaceFile(files, rel, text, false);
        return {
          stdout: `Downloaded ${text.length} bytes to ${rel}\n`,
          stderr: '',
          exitCode: 0,
          updatedFiles: nextFiles,
          handled: true,
        };
      }
      if (head === 'invoke-restmethod' || head === 'irm') {
        try {
          const parsed = JSON.parse(text);
          return {
            stdout: JSON.stringify(parsed, null, 2) + '\n',
            stderr: '',
            exitCode: 0,
            handled: true,
          };
        } catch {
          // Return raw text if not JSON
        }
      }
      return {
        stdout: text.endsWith('\n') ? text : text + '\n',
        stderr: '',
        exitCode: 0,
        handled: true,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        stdout: '',
        stderr: `${rawHead} : Request failed (${msg}). Note: browser CORS rules apply to external origins.\n`,
        exitCode: 1,
        handled: true,
      };
    }
  }

  // System / Utility cmdlets
  if (head === 'get-date' || head === 'date') {
    return { stdout: new Date().toString() + '\n', stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'get-random') {
    const maxIdx = args.findIndex((a) => a.toLowerCase() === '-maximum');
    const max = maxIdx !== -1 && args[maxIdx + 1] ? parseInt(args[maxIdx + 1], 10) || 100 : 2147483647;
    return { stdout: `${Math.floor(Math.random() * max)}\n`, stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'whoami') {
    return { stdout: 'cortex-pwsh\\sandbox\n', stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'hostname') {
    return { stdout: 'CORTEX-PWSH\n', stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'ver' || head === 'uname') {
    return { stdout: 'Cortex PowerShell 7.4 (Browser WASM Sandbox)\n', stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'env' || head === 'set') {
    const rows = Object.entries(state.env).map(([k, v]) => `${k}=${v}`);
    return { stdout: rows.join('\n') + '\n', stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'export') {
    const nextEnv = { ...state.env };
    for (const arg of args) {
      const eq = arg.indexOf('=');
      if (eq > 0) {
        nextEnv[arg.slice(0, eq)] = arg.slice(eq + 1);
      }
    }
    return { stdout: '', stderr: '', exitCode: 0, nextState: { ...state, env: nextEnv }, handled: true };
  }
  if (head === 'get-history' || head === 'history' || head === 'h') {
    const rows = history.map((cmd, idx) => `${String(idx + 1).padStart(4)}  ${cmd}`);
    return { stdout: rows.join('\n') + (rows.length ? '\n' : ''), stderr: '', exitCode: 0, handled: true };
  }
  if (head === 'get-command' || head === 'gcm') {
    return {
      stdout: POWERSHELL_COMMANDS.join('  ') + '\n',
      stderr: '',
      exitCode: 0,
      handled: true,
    };
  }

  // pip / pip3 / python -m pip / python3 -m pip
  const isPythonModulePip =
    (head === 'python' || head === 'python3') &&
    args[0] === '-m' &&
    (args[1] === 'pip' || args[1] === 'pip3');
  if (head === 'pip' || head === 'pip3' || isPythonModulePip) {
    const pipArgs = isPythonModulePip ? args.slice(2) : args;
    // Support `pip install -r requirements.txt`
    if (pipArgs[0]?.toLowerCase() === 'install') {
      const rIdx = pipArgs.findIndex((a) => a === '-r' || a === '--requirement');
      if (rIdx !== -1 && pipArgs[rIdx + 1]) {
        const reqPath = resolveWorkspacePath(pipArgs[rIdx + 1], state.cwd);
        const reqFile = findWorkspaceFile(files, reqPath);
        if (!reqFile) {
          return {
            stdout: '',
            stderr: `ERROR: Could not open requirements file: [Errno 2] No such file or directory: '${pipArgs[rIdx + 1]}'\n`,
            exitCode: 1,
            handled: true,
          };
        }
        const pkgsFromFile = (reqFile.content || '')
          .split('\n')
          .map((l) => l.replace(/#.*$/, '').trim())
          .filter(Boolean);
        const res = await runPipCommandInPyodide(['install', ...pkgsFromFile]);
        return {
          stdout: res.stdout,
          stderr: res.stderr,
          exitCode: res.exitCode,
          handled: true,
        };
      }
    }
    const res = await runPipCommandInPyodide(pipArgs);
    return {
      stdout: res.stdout,
      stderr: res.stderr,
      exitCode: res.exitCode,
      handled: true,
    };
  }

  // python -c "code" / python3 -c "code" / python --version
  if (head === 'python' || head === 'python3') {
    if (args[0] === '--version' || args[0] === '-V') {
      return { stdout: 'Python 3.12 (Pyodide WebAssembly)\n', stderr: '', exitCode: 0, handled: true };
    }
    if (args[0] === '-c' && args[1] !== undefined) {
      const res = await executePythonInPyodide(args.slice(1).join(' '), pipedInput);
      return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
    }
    // Run Python file from workspace via browser Pyodide so pip-installed modules work!
    const fileArg = args.find((a) => !a.startsWith('-'));
    const targetRel = fileArg
      ? resolveWorkspacePath(fileArg, state.cwd)
      : activeFilePath && activeFilePath.endsWith('.py')
        ? activeFilePath.replace(/^\/+/, '')
        : normalizeFileRelPath(
            files.find((f) => !f.isFolder && f.name.endsWith('.py')) || {
              id: '',
              name: 'main.py',
              path: '/main.py',
              content: '',
            }
          );
    const pyFile = findWorkspaceFile(files, targetRel);
    if (!pyFile) {
      return {
        stdout: '',
        stderr: `python: can't open file '${targetRel}': [Errno 2] No such file or directory\n`,
        exitCode: 2,
        handled: true,
      };
    }
    const res = await executePythonInPyodide(pyFile.content || '', pipedInput);
    if (
      res.status !== 'success' &&
      (res.stderr.includes('Failed to load Pyodide WebAssembly runtime') ||
        res.stderr.includes('loadPyodide is not defined'))
    ) {
      return { stdout: '', stderr: '', exitCode: 0, handled: false };
    }
    return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
  }

  // node -e "code" / node [file] / node --version
  if (head === 'node') {
    if (args[0] === '--version' || args[0] === '-v') {
      return { stdout: 'v22.0.0 (Cortex Web Worker Runtime)\n', stderr: '', exitCode: 0, handled: true };
    }
    if ((args[0] === '-e' || args[0] === '--eval') && args[1] !== undefined) {
      const res = await executeJavaScriptInWorker(args.slice(1).join(' '), pipedInput);
      return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
    }
    const fileArg = args.find((a) => !a.startsWith('-'));
    const targetRel = fileArg
      ? resolveWorkspacePath(fileArg, state.cwd)
      : activeFilePath && (activeFilePath.endsWith('.js') || activeFilePath.endsWith('.ts'))
        ? activeFilePath.replace(/^\/+/, '')
        : 'index.js';
    const jsFile = findWorkspaceFile(files, targetRel);
    if (jsFile) {
      const res = targetRel.endsWith('.ts')
        ? await executeTypeScriptInWorker(jsFile.content || '', pipedInput)
        : await executeJavaScriptInWorker(jsFile.content || '', pipedInput);
      return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
    }
    return { stdout: '', stderr: '', exitCode: 0, handled: false };
  }

  // `run [file]` — handle Python/JS/TS in browser so pip packages & local worker work;
  // delegate compiled languages (C/C++/Java/Go/Rust/etc.) to `/api/v1/terminal`
  if (head === 'run') {
    const fileArg = args.find((a) => !a.startsWith('-'));
    const targetRel = fileArg
      ? resolveWorkspacePath(fileArg, state.cwd)
      : (activeFilePath || '').replace(/^\/+/, '');
    const targetFile =
      (targetRel ? findWorkspaceFile(files, targetRel) : undefined) ||
      files.find((f) => !f.isFolder && (f.name.startsWith('main.') || f.name.startsWith('index.'))) ||
      files.find((f) => !f.isFolder);

    if (targetFile) {
      const name = targetFile.name.toLowerCase();
      if (name.endsWith('.py')) {
        const res = await executePythonInPyodide(targetFile.content || '', pipedInput);
        if (
          res.status !== 'success' &&
          (res.stderr.includes('Failed to load Pyodide WebAssembly runtime') ||
            res.stderr.includes('loadPyodide is not defined'))
        ) {
          return { stdout: '', stderr: '', exitCode: 0, handled: false };
        }
        return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
      }
      if (name.endsWith('.js') || name.endsWith('.mjs')) {
        const res = await executeJavaScriptInWorker(targetFile.content || '', pipedInput);
        return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
      }
      if (name.endsWith('.ts')) {
        const res = await executeTypeScriptInWorker(targetFile.content || '', pipedInput);
        return { stdout: res.stdout, stderr: res.stderr, exitCode: res.exitCode, handled: true };
      }
    }
    return { stdout: '', stderr: '', exitCode: 0, handled: false };
  }

  return { stdout: '', stderr: '', exitCode: 0, handled: false };
}
