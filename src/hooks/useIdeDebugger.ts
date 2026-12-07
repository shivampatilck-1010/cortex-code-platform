'use client';

import { useState, useCallback, useMemo } from 'react';
import type { TraceEvent } from '@/lib/visualization/types';

export interface UseIdeDebuggerReturn {
  isDebugging: boolean;
  setIsDebugging: React.Dispatch<React.SetStateAction<boolean>>;
  breakpoints: number[];
  setBreakpoints: React.Dispatch<React.SetStateAction<number[]>>;
  activeDebugLine?: number;
  setActiveDebugLine: React.Dispatch<React.SetStateAction<number | undefined>>;
  toggleBreakpoint: (line: number) => void;
  startDebug: (onActivateDebugTab?: () => void) => void;
  stopDebug: () => void;
  stepOver: () => void;
  stepInto: () => void;
  stepOut: () => void;
  resume: () => void;
  parsedDebugInfo: {
    variables: Record<string, string>;
    callStack: { name: string; file: string; line: number }[];
  };
}

export interface UseIdeDebuggerOptions {
  code?: string;
  activeFileName?: string;
  language?: string;
  traceEvents?: TraceEvent[];
}

interface StaticStackFrame {
  name: string;
  file: string;
  line: number;
  returnLine: number;
  callLine?: number;
  callerName?: string;
}

const CALL_IGNORE_KEYWORDS = new Set([
  'if',
  'for',
  'while',
  'switch',
  'catch',
  'return',
  'sizeof',
  'typeof',
  'print',
  'printf',
  'println',
  'len',
  'range',
  'int',
  'str',
  'float',
  'bool',
  'list',
  'dict',
  'set',
  'def',
  'function',
  'fn',
  'func',
  'async',
  'await',
  'new',
  'throw',
  'main',
]);

const NON_FUNCTION_KEYWORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'switch',
  'catch',
  'try',
  'do',
  'return',
  'throw',
  'new',
  'typeof',
  'sizeof',
]);

function matchFunctionDeclaration(trimmed: string): string | null {
  const pyMatch = trimmed.match(/^(?:async\s+)?def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (pyMatch?.[1] && !NON_FUNCTION_KEYWORDS.has(pyMatch[1])) {
    return pyMatch[1];
  }
  const jsMatch = trimmed.match(/^(?:async\s+)?function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (jsMatch?.[1] && !NON_FUNCTION_KEYWORDS.has(jsMatch[1])) {
    return jsMatch[1];
  }
  const rsMatch = trimmed.match(/^fn\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (rsMatch?.[1] && !NON_FUNCTION_KEYWORDS.has(rsMatch[1])) {
    return rsMatch[1];
  }
  const goMatch = trimmed.match(/^func\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (goMatch?.[1] && !NON_FUNCTION_KEYWORDS.has(goMatch[1])) {
    return goMatch[1];
  }
  const cStyleMatch = trimmed.match(
    /^((?:public|private|protected|static|\w+)(?:\s+(?:public|private|protected|static|\w+))*)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\([^;]*\)\s*\{/
  );
  if (cStyleMatch?.[2] && !NON_FUNCTION_KEYWORDS.has(cStyleMatch[2])) {
    const prefixTokens = cStyleMatch[1].split(/\s+/);
    if (!prefixTokens.some((tok) => NON_FUNCTION_KEYWORDS.has(tok))) {
      return cStyleMatch[2];
    }
  }
  return null;
}

function getLineIndent(line: string): number {
  const m = line.match(/^[ \t]*/);
  if (!m) return 0;
  return m[0].replace(/\t/g, '    ').length;
}

function stripStringsAndCommentsForBraces(line: string): string {
  return line
    .replace(/\/\/.*$/, '')
    .replace(/#.*$/, '')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/`(?:\\.|[^`\\])*`/g, '``');
}

function findEnclosingFunction(lines: string[], targetLine: number): string {
  const startIdx = Math.min(targetLine - 1, lines.length - 1);
  if (startIdx < 0) return 'module';

  let braceDepth = 0;
  let minIndent = getLineIndent(lines[startIdx] ?? '');

  for (let i = startIdx; i >= 0; i--) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();
    const isDef = /^(?:async\s+)?def\s+/.test(trimmed);
    const fnName = matchFunctionDeclaration(trimmed);

    if (i === startIdx && fnName) {
      return `${fnName}()`;
    }

    if (isDef && fnName) {
      const declIndent = getLineIndent(rawLine);
      if (declIndent < minIndent) {
        return `${fnName}()`;
      }
    }

    if (i < startIdx) {
      const sanitized = stripStringsAndCommentsForBraces(rawLine);
      for (let c = sanitized.length - 1; c >= 0; c--) {
        if (sanitized[c] === '}') braceDepth += 1;
        else if (sanitized[c] === '{') braceDepth -= 1;
      }

      if (!isDef && fnName && braceDepth < 0) {
        return `${fnName}()`;
      }
    }

    if (trimmed && !isCommentOrBlank(trimmed)) {
      minIndent = Math.min(minIndent, getLineIndent(rawLine));
    }
  }

  return 'module';
}

function findFunctionDefinitions(lines: string[]): Map<string, number> {
  const defs = new Map<string, number>();
  for (let i = 0; i < lines.length; i++) {
    const fnName = matchFunctionDeclaration(lines[i].trim());
    if (fnName && !defs.has(fnName)) {
      defs.set(fnName, i + 1);
    }
  }
  return defs;
}

function isCommentOrBlank(trimmed: string): boolean {
  return (
    !trimmed ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith('--')
  );
}

function findNextExecutableLine(lines: string[], afterLine: number): number | undefined {
  for (let line = Math.max(1, afterLine + 1); line <= lines.length; line++) {
    const trimmed = lines[line - 1]?.trim() ?? '';
    if (!isCommentOrBlank(trimmed)) {
      return line;
    }
  }
  return undefined;
}

function findCalledFunctionOnLine(lineText: string, fnDefs: Map<string, number>): string | null {
  const trimmed = lineText.trim();
  if (isCommentOrBlank(trimmed) || matchFunctionDeclaration(trimmed)) {
    return null;
  }
  const regex = /\b([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(trimmed)) !== null) {
    const name = match[1];
    if (!CALL_IGNORE_KEYWORDS.has(name) && fnDefs.has(name)) {
      return name;
    }
  }
  return null;
}

function getEventDepth(ev: TraceEvent | undefined): number {
  if (!ev) return 1;
  if (ev.callStack && ev.callStack.length > 0) {
    return ev.callStack.length;
  }
  if (typeof ev.scope?.depth === 'number') {
    return ev.scope.depth;
  }
  return 1;
}

function extractVariablesUpToLine(lines: string[], targetLine: number): Record<string, string> {
  const vars: Record<string, string> = {};
  const limit = Math.min(targetLine, lines.length);
  for (let i = 0; i < limit; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) continue;
    const assignMatch = trimmed.match(
      /^(?:const|let|var|int|float|double|string|auto|mut)?\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*(?::[^=]+)?=\s*([^;]+);?$/
    );
    if (assignMatch && assignMatch[1] && !['if', 'for', 'while', 'return'].includes(assignMatch[1])) {
      vars[assignMatch[1]] = assignMatch[2].trim().slice(0, 60);
    }
  }
  return vars;
}

export function useIdeDebugger(options: UseIdeDebuggerOptions = {}): UseIdeDebuggerReturn {
  const { code = '', activeFileName = 'active', language = 'plaintext', traceEvents } = options;
  const codeLines = useMemo(() => (code ? code.split('\n') : ['']), [code]);
  const fnDefs = useMemo(() => findFunctionDefinitions(codeLines), [codeLines]);
  const steppableTraceEvents = useMemo(
    () => (traceEvents || []).filter((e) => typeof e.line === 'number' && e.line > 0),
    [traceEvents]
  );

  const [isDebugging, setIsDebugging] = useState<boolean>(false);
  const [breakpoints, setBreakpoints] = useState<number[]>([]);
  const [activeDebugLine, setActiveDebugLine] = useState<number | undefined>(undefined);
  const [traceIndex, setTraceIndex] = useState<number | undefined>(undefined);
  const [staticCallStack, setStaticCallStack] = useState<StaticStackFrame[]>([]);

  const resolveCurrentTraceIndex = useCallback((): number => {
    if (steppableTraceEvents.length === 0) return -1;
    if (
      traceIndex !== undefined &&
      traceIndex >= 0 &&
      traceIndex < steppableTraceEvents.length &&
      (activeDebugLine === undefined || steppableTraceEvents[traceIndex].line === activeDebugLine)
    ) {
      return traceIndex;
    }
    if (activeDebugLine !== undefined) {
      const matched = steppableTraceEvents.findIndex((e) => e.line === activeDebugLine);
      if (matched >= 0) return matched;
    }
    return 0;
  }, [steppableTraceEvents, traceIndex, activeDebugLine]);

  const toggleBreakpoint = useCallback((line: number) => {
    setBreakpoints((prev) =>
      prev.includes(line) ? prev.filter((l) => l !== line) : [...prev, line]
    );
  }, []);

  const stopDebug = useCallback(() => {
    setIsDebugging(false);
    setActiveDebugLine(undefined);
    setTraceIndex(undefined);
    setStaticCallStack([]);
  }, []);

  const startDebug = useCallback((onActivateDebugTab?: () => void) => {
    setIsDebugging(true);
    setStaticCallStack([]);

    if (steppableTraceEvents.length > 0) {
      const bpSet = new Set(breakpoints);
      const bpIdx = breakpoints.length > 0 ? steppableTraceEvents.findIndex((e) => bpSet.has(e.line)) : -1;
      const startIdx = bpIdx >= 0 ? bpIdx : 0;
      setTraceIndex(startIdx);
      setActiveDebugLine(steppableTraceEvents[startIdx].line);
    } else {
      setTraceIndex(undefined);
      const sortedValidBps = breakpoints
        .filter((l) => l >= 1 && l <= codeLines.length)
        .sort((a, b) => a - b);
      const firstLine = sortedValidBps[0] ?? findNextExecutableLine(codeLines, 0) ?? 1;
      setActiveDebugLine(firstLine);
    }

    if (onActivateDebugTab) {
      onActivateDebugTab();
    }
  }, [breakpoints, codeLines, steppableTraceEvents]);

  const stepOver = useCallback(() => {
    if (steppableTraceEvents.length > 0) {
      const idx = resolveCurrentTraceIndex();
      const currentEv = steppableTraceEvents[idx];
      const currentDepth = getEventDepth(currentEv);
      const bpSet = new Set(breakpoints);

      for (let i = idx + 1; i < steppableTraceEvents.length; i++) {
        const ev = steppableTraceEvents[i];
        if (ev.type === 'program_end') continue;
        const depth = getEventDepth(ev);
        const hitBreakpoint =
          bpSet.has(ev.line) && (ev.line !== currentEv.line || steppableTraceEvents[i - 1]?.line !== ev.line);
        const steppedAtOrAboveDepth = depth <= currentDepth && (ev.line !== currentEv.line || depth < currentDepth);
        if (hitBreakpoint || steppedAtOrAboveDepth) {
          setTraceIndex(i);
          setActiveDebugLine(ev.line);
          return;
        }
      }
      stopDebug();
      return;
    }

    const currentLine = activeDebugLine || 1;
    const nextLine = findNextExecutableLine(codeLines, currentLine);
    if (staticCallStack.length > 0) {
      const topFrame = staticCallStack[staticCallStack.length - 1];
      const nextEnclosing = nextLine !== undefined ? findEnclosingFunction(codeLines, nextLine) : 'module';
      if (nextLine === undefined || nextEnclosing !== topFrame.name) {
        setStaticCallStack((prev) => prev.slice(0, -1));
        if (topFrame.returnLine <= codeLines.length) {
          setActiveDebugLine(topFrame.returnLine);
        } else {
          stopDebug();
        }
        return;
      }
    }

    if (nextLine !== undefined) {
      setActiveDebugLine(nextLine);
    } else {
      stopDebug();
    }
  }, [steppableTraceEvents, resolveCurrentTraceIndex, breakpoints, stopDebug, activeDebugLine, codeLines, staticCallStack]);

  const stepInto = useCallback(() => {
    if (steppableTraceEvents.length > 0) {
      const idx = resolveCurrentTraceIndex();
      const currentEv = steppableTraceEvents[idx];
      const currentDepth = getEventDepth(currentEv);
      const bpSet = new Set(breakpoints);

      for (let i = idx + 1; i < steppableTraceEvents.length; i++) {
        const ev = steppableTraceEvents[i];
        if (ev.type === 'program_end') continue;
        const depth = getEventDepth(ev);
        const hitBreakpoint =
          bpSet.has(ev.line) && (ev.line !== currentEv.line || steppableTraceEvents[i - 1]?.line !== ev.line);
        if (
          ev.type === 'function_call' ||
          ev.type === 'scope_enter' ||
          depth > currentDepth ||
          ev.line !== currentEv.line ||
          hitBreakpoint
        ) {
          setTraceIndex(i);
          setActiveDebugLine(ev.line);
          return;
        }
      }
      stopDebug();
      return;
    }

    const currentLine = activeDebugLine || 1;
    const lineText = codeLines[currentLine - 1] ?? '';
    const calledFn = findCalledFunctionOnLine(lineText, fnDefs);
    if (calledFn) {
      const declLine = fnDefs.get(calledFn);
      if (declLine !== undefined) {
        const bodyLine = findNextExecutableLine(codeLines, declLine) ?? declLine;
        const returnLine = findNextExecutableLine(codeLines, currentLine) ?? codeLines.length + 1;
        setStaticCallStack((prev) => [
          ...prev,
          {
            name: `${calledFn}()`,
            file: activeFileName,
            line: bodyLine,
            returnLine,
            callLine: currentLine,
            callerName: findEnclosingFunction(codeLines, currentLine),
          },
        ]);
        setActiveDebugLine(bodyLine);
        return;
      }
    }

    stepOver();
  }, [steppableTraceEvents, resolveCurrentTraceIndex, breakpoints, stopDebug, activeDebugLine, codeLines, fnDefs, activeFileName, stepOver]);

  const stepOut = useCallback(() => {
    if (steppableTraceEvents.length > 0) {
      const idx = resolveCurrentTraceIndex();
      const currentEv = steppableTraceEvents[idx];
      const currentDepth = getEventDepth(currentEv);
      const bpSet = new Set(breakpoints);

      for (let i = idx + 1; i < steppableTraceEvents.length; i++) {
        const ev = steppableTraceEvents[i];
        if (ev.type === 'program_end') continue;
        const depth = getEventDepth(ev);
        const hitBreakpoint =
          bpSet.has(ev.line) && (ev.line !== currentEv.line || steppableTraceEvents[i - 1]?.line !== ev.line);
        if (hitBreakpoint || depth < currentDepth) {
          setTraceIndex(i);
          setActiveDebugLine(ev.line);
          return;
        }
      }
      stopDebug();
      return;
    }

    const currentLine = activeDebugLine || 1;
    if (staticCallStack.length > 0) {
      const topFrame = staticCallStack[staticCallStack.length - 1];
      setStaticCallStack((prev) => prev.slice(0, -1));
      if (topFrame.returnLine <= codeLines.length) {
        setActiveDebugLine(topFrame.returnLine);
      } else {
        stopDebug();
      }
      return;
    }

    const nextBp = breakpoints
      .filter((l) => l > currentLine && l <= codeLines.length)
      .sort((a, b) => a - b)[0];
    if (nextBp !== undefined) {
      setActiveDebugLine(nextBp);
    } else {
      stopDebug();
    }
  }, [steppableTraceEvents, resolveCurrentTraceIndex, breakpoints, stopDebug, activeDebugLine, staticCallStack, codeLines.length]);

  const resume = useCallback(() => {
    if (steppableTraceEvents.length > 0) {
      const idx = resolveCurrentTraceIndex();
      const currentEv = steppableTraceEvents[idx];
      const bpSet = new Set(breakpoints);

      for (let i = idx + 1; i < steppableTraceEvents.length; i++) {
        const ev = steppableTraceEvents[i];
        if (ev.type === 'program_end') continue;
        if (bpSet.has(ev.line) && (ev.line !== currentEv.line || steppableTraceEvents[i - 1]?.line !== ev.line)) {
          setTraceIndex(i);
          setActiveDebugLine(ev.line);
          return;
        }
      }
      stopDebug();
      return;
    }

    const currentLine = activeDebugLine || 1;
    const nextBp = breakpoints
      .filter((l) => l > currentLine && l <= codeLines.length)
      .sort((a, b) => a - b)[0];
    if (nextBp !== undefined) {
      setActiveDebugLine(nextBp);
    } else {
      stopDebug();
    }
  }, [steppableTraceEvents, resolveCurrentTraceIndex, breakpoints, stopDebug, activeDebugLine, codeLines.length]);

  const parsedDebugInfo = useMemo(() => {
    const currentLine = activeDebugLine || 1;
    if (traceEvents && traceEvents.length > 0) {
      const activeSteppable =
        traceIndex !== undefined &&
        traceIndex >= 0 &&
        traceIndex < steppableTraceEvents.length &&
        steppableTraceEvents[traceIndex]?.line === currentLine
          ? steppableTraceEvents[traceIndex]
          : undefined;
      const matchedIdx = activeSteppable
        ? traceEvents.findIndex((e) => e.id === activeSteppable.id && e.seq === activeSteppable.seq)
        : traceEvents.findIndex((e) => e.line === currentLine);
      const limitIdx = matchedIdx >= 0 ? matchedIdx : traceEvents.length - 1;
      const traceVars: Record<string, string> = {};
      for (let i = 0; i <= limitIdx; i++) {
        const ev = traceEvents[i];
        if (ev?.variable?.name) {
          traceVars[ev.variable.name] =
            typeof ev.variable.value === 'string'
              ? ev.variable.value
              : JSON.stringify(ev.variable.value);
        }
      }
      const matchedEvent = traceEvents[limitIdx];
      return {
        variables: {
          FILE: activeFileName,
          LANGUAGE: language,
          LINE: String(matchedEvent?.line || currentLine),
          ...traceVars,
        },
        callStack:
          matchedEvent?.callStack && matchedEvent.callStack.length > 0
            ? matchedEvent.callStack.map((frame) => ({
                name: frame.name || 'frame',
                file: frame.file || activeFileName,
                line: frame.line || matchedEvent.line || currentLine,
              }))
            : [
                {
                  name: findEnclosingFunction(codeLines, currentLine),
                  file: activeFileName,
                  line: currentLine,
                },
              ],
      };
    }

    const scannedVars = extractVariablesUpToLine(codeLines, currentLine);
    const currentFrame = {
      name: findEnclosingFunction(codeLines, currentLine),
      file: activeFileName,
      line: currentLine,
    };
    const callerFrames: { name: string; file: string; line: number }[] = [];
    for (let i = staticCallStack.length - 1; i >= 1; i--) {
      const caller = staticCallStack[i - 1];
      const callee = staticCallStack[i];
      callerFrames.push({
        name: caller.name,
        file: caller.file,
        line: callee.callLine ?? (Math.max(1, callee.returnLine - 1) || caller.line),
      });
    }
    const baseFrame =
      staticCallStack.length > 0
        ? [
            {
              name:
                staticCallStack[0].callerName ??
                findEnclosingFunction(
                  codeLines,
                  staticCallStack[0].callLine ?? (Math.max(1, staticCallStack[0].returnLine - 1) || 1)
                ),
              file: activeFileName,
              line: staticCallStack[0].callLine ?? (Math.max(1, staticCallStack[0].returnLine - 1) || 1),
            },
          ]
        : [];

    return {
      variables: {
        FILE: activeFileName,
        LANGUAGE: language,
        LINE: `${currentLine} / ${codeLines.length}`,
        ...scannedVars,
      },
      callStack: [currentFrame, ...callerFrames, ...baseFrame],
    };
  }, [activeDebugLine, activeFileName, language, codeLines, traceEvents, traceIndex, steppableTraceEvents, staticCallStack]);

  return {
    isDebugging,
    setIsDebugging,
    breakpoints,
    setBreakpoints,
    activeDebugLine,
    setActiveDebugLine,
    toggleBreakpoint,
    startDebug,
    stopDebug,
    stepOver,
    stepInto,
    stepOut,
    resume,
    parsedDebugInfo,
  };
}
