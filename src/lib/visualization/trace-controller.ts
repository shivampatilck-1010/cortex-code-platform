import { getLanguageConfig } from '@/config/languages';
import { detectLanguage } from '@/lib/editor/language-detector';
import type { ProjectFile } from '@/lib/execution/types';
import { traceCppProgram } from './cpp-tracer';
import { getAdapter, hasTracingSupport } from './registry';
import { traceSqlProgramSync } from './sql-visualizer';
import type { TraceEvent, TraceSession } from './types';

export interface TraceTargetDescriptor {
  fileId: string;
  fileName: string;
  content: string;
  languageId: string;
  isSupported: boolean;
  targetKey: string;
}

export interface RunTraceInput {
  target: TraceTargetDescriptor;
  files: ProjectFile[];
  stdin: string;
  fetchImpl?: typeof fetch;
}

export type RunTraceOutcome =
  | { kind: 'success'; session: TraceSession; targetKey: string; fileId: string }
  | { kind: 'unsupported'; targetKey: string; fileId: string }
  | { kind: 'aborted'; targetKey: string; fileId: string }
  | { kind: 'error'; error: unknown; targetKey: string; fileId: string };

export function buildTraceTargetKey(fileId: string, fileName: string, languageId: string): string {
  return `${fileId}::${fileName}::${languageId}`;
}

export function resolveTraceTarget(
  file: ProjectFile | null | undefined,
  fileLanguageOverrides: Record<string, string>,
  fallbackLangId: string
): TraceTargetDescriptor | null {
  if (!file || file.isFolder) {
    return null;
  }
  const content = file.content ?? '';
  const detectedId = detectLanguage(
    file.name,
    content,
    fileLanguageOverrides[file.id],
    fallbackLangId
  );
  const languageId = (detectedId || fallbackLangId || 'text').toLowerCase();
  const isSupported = hasTracingSupport(languageId);
  return {
    fileId: file.id,
    fileName: file.name,
    content,
    languageId,
    isSupported,
    targetKey: buildTraceTargetKey(file.id, file.name, languageId),
  };
}

/**
 * Strips folder entries, normalizes nested relative paths (removing leading `/` so
 * `path-sanitizer.ts` never rejects nested files as absolute Unix paths), and places the
 * active target file at root (`/${target.fileName}`) ahead of siblings so adapters execute
 * the active file deterministically.
 */
export function prepareVisualizePayloadFiles(
  files: ProjectFile[],
  target: TraceTargetDescriptor
): ProjectFile[] {
  const activeEntry: ProjectFile = {
    id: target.fileId,
    name: target.fileName,
    path: `/${target.fileName}`,
    content: target.content,
    isFolder: false,
  };

  const siblings: ProjectFile[] = [];
  for (const file of files) {
    if (!file || file.isFolder || file.id === target.fileId) {
      continue;
    }
    const rawPath = (file.path || file.name || '').replace(/^\/+/, '');
    if (!rawPath) continue;
    // Avoid colliding at root with the active target file name
    if (rawPath === target.fileName) {
      continue;
    }
    siblings.push({
      ...file,
      path: rawPath,
      isFolder: false,
    });
  }

  return [activeEntry, ...siblings];
}

export function buildClientFallbackTraceSession(target: TraceTargetDescriptor): TraceSession {
  const adapter = getAdapter(target.languageId);
  const langConfig = getLanguageConfig(target.languageId);
  const isKnownLang = langConfig.id.toLowerCase() === target.languageId.toLowerCase();
  const lines = target.content.split('\n');
  const now = Date.now();
  const sessionId = `client_fallback_${now}`;
  const fileName = target.fileName || (isKnownLang ? langConfig.defaultFileName : 'main');

  const fallbackEvents: TraceEvent[] = lines
    .map((lineText, idx) => ({ lineText: lineText.trim(), line: idx + 1 }))
    .filter(
      (item) =>
        item.lineText.length > 0 &&
        !item.lineText.startsWith('#') &&
        !item.lineText.startsWith('//')
    )
    .slice(0, 80)
    .map((item, seqIdx) => ({
      id: `fb_${seqIdx}`,
      seq: seqIdx,
      sessionId,
      timestamp: now + seqIdx,
      type: seqIdx === 0 ? 'program_start' : 'line_executed',
      file: fileName,
      line: item.line,
      rawDetails: item.lineText,
    }));

  if (fallbackEvents.length > 0) {
    fallbackEvents.push({
      id: 'fb_end',
      seq: fallbackEvents.length,
      sessionId,
      timestamp: now + fallbackEvents.length,
      type: 'program_end',
      file: fileName,
      line: fallbackEvents[fallbackEvents.length - 1].line,
      rawDetails: 'Fallback trace complete',
    });
  }

  return {
    sessionId,
    status: 'success',
    events: fallbackEvents,
    metadata: {
      language: target.languageId,
      runtimeVersion: isKnownLang ? langConfig.version || 'client' : 'client',
      adapterName: adapter?.name
        ? `${adapter.name} (Client Fallback)`
        : `${isKnownLang ? langConfig.name : target.languageId} (Client Fallback)`,
      totalEvents: fallbackEvents.length,
      truncated: false,
      maxEventsLimit: 80,
      executionTimeMs: 0,
      capabilities: adapter?.capabilities || {
        sourceLineTracing: true,
        variableInspection: false,
        callStackTracing: false,
        objectCollectionInspection: false,
        exceptionTracing: false,
        stepNavigation: true,
        reverseNavigation: true,
        asyncTaskTracing: false,
        concurrencyTracing: false,
        knownLimitations: ['Cloud sandbox unavailable; showing client-side line trace fallback.'],
        verificationStatus: 'preview',
      },
      completeness: 'partial',
      warnings: ['Cloud tracing unavailable; using client-side line-by-line fallback.'],
    },
    exitCode: 0,
    stdout: '',
    stderr: '',
  };
}

function normalizeSessionEventFiles(session: TraceSession, targetFileName: string): TraceSession {
  if (!session || !Array.isArray(session.events)) {
    return session;
  }
  const hasPlaceholderFile = session.events.some(
    (ev) => ev.file === 'main.py' || ev.sessionId === 'err_session'
  );
  if (!hasPlaceholderFile || targetFileName === 'main.py') {
    return session;
  }
  return {
    ...session,
    events: session.events.map((ev) =>
      ev.file === 'main.py' ? { ...ev, file: targetFileName } : ev
    ),
  };
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  return name === 'AbortError';
}

export class TraceExecutionController {
  private seq = 0;
  private activeAbortController: AbortController | null = null;

  getCurrentSeq(): number {
    return this.seq;
  }

  isCurrentSeq(seq: number): boolean {
    return this.seq === seq;
  }

  invalidate(): number {
    this.seq += 1;
    if (this.activeAbortController) {
      try {
        this.activeAbortController.abort();
      } catch {
        // Ignore abort errors
      }
      this.activeAbortController = null;
    }
    return this.seq;
  }

  async runTrace(input: RunTraceInput): Promise<RunTraceOutcome> {
    const mySeq = this.invalidate();
    const { target, files, stdin } = input;

    if (!target.isSupported) {
      return {
        kind: 'unsupported',
        targetKey: target.targetKey,
        fileId: target.fileId,
      };
    }

    const lang = target.languageId;
    if (lang === 'c' || lang === 'cpp') {
      const session = traceCppProgram(target.content, lang, stdin, target.fileName);
      if (!this.isCurrentSeq(mySeq)) {
        return { kind: 'aborted', targetKey: target.targetKey, fileId: target.fileId };
      }
      return { kind: 'success', session, targetKey: target.targetKey, fileId: target.fileId };
    }

    if (lang === 'sql') {
      const session = traceSqlProgramSync(target.content, { file: target.fileName || 'query.sql' });
      if (!this.isCurrentSeq(mySeq)) {
        return { kind: 'aborted', targetKey: target.targetKey, fileId: target.fileId };
      }
      return { kind: 'success', session, targetKey: target.targetKey, fileId: target.fileId };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeAbortController = controller;
    const fetchFn = input.fetchImpl ?? fetch;

    try {
      const payloadFiles = prepareVisualizePayloadFiles(files, target);
      const res = await fetchFn('/api/v1/visualize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller?.signal,
        body: JSON.stringify({
          language: lang,
          files: payloadFiles,
          entrypoint: target.fileName,
          stdin,
        }),
      });

      if (!this.isCurrentSeq(mySeq)) {
        return { kind: 'aborted', targetKey: target.targetKey, fileId: target.fileId };
      }

      if (res.ok) {
        const data = await res.json();
        if (!this.isCurrentSeq(mySeq)) {
          return { kind: 'aborted', targetKey: target.targetKey, fileId: target.fileId };
        }
        if (data?.error === 'VISUALIZATION_UNAVAILABLE') {
          return { kind: 'unsupported', targetKey: target.targetKey, fileId: target.fileId };
        }
        if (data?.session && Array.isArray(data.session.events) && data.session.events.length > 0) {
          return {
            kind: 'success',
            session: normalizeSessionEventFiles(data.session, target.fileName),
            targetKey: target.targetKey,
            fileId: target.fileId,
          };
        }
      }

      if (!this.isCurrentSeq(mySeq)) {
        return { kind: 'aborted', targetKey: target.targetKey, fileId: target.fileId };
      }

      return {
        kind: 'success',
        session: buildClientFallbackTraceSession(target),
        targetKey: target.targetKey,
        fileId: target.fileId,
      };
    } catch (err) {
      if (!this.isCurrentSeq(mySeq) || isAbortError(err) || controller?.signal.aborted) {
        return { kind: 'aborted', targetKey: target.targetKey, fileId: target.fileId };
      }
      return {
        kind: 'success',
        session: buildClientFallbackTraceSession(target),
        targetKey: target.targetKey,
        fileId: target.fileId,
      };
    } finally {
      if (this.activeAbortController === controller) {
        this.activeAbortController = null;
      }
    }
  }
}
