import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { Project, SyntaxKind } from 'ts-morph';
import { TestHarness, TierExecutionResult } from './test-utils';
import {
  TraceExecutionController,
  prepareVisualizePayloadFiles,
  resolveTraceTarget,
} from '../src/lib/visualization/trace-controller';
import { traceCppProgram } from '../src/lib/visualization/cpp-tracer';
import { CodeVisualizationWorkspace } from '../src/components/visualization/CodeVisualizationWorkspace';
import { POST as visualizePost } from '../src/app/api/v1/visualize/route';
import type { ProjectFile } from '../src/lib/execution/types';
import type { TraceSession } from '../src/lib/visualization/types';

export async function runVisualizerActiveFileSyncSuite(
  projectRoot = process.cwd()
): Promise<TierExecutionResult> {
  const harness = new TestHarness('Tier 8 - Visualizer Active-File Sync');

  const sqlFile: ProjectFile = {
    id: 'f-sql',
    name: '1.sql',
    path: '/1.sql',
    content: 'CREATE TABLE users (id INT, name TEXT);\nINSERT INTO users VALUES (1, "Ada");\nSELECT * FROM users;',
    isFolder: false,
  };
  const pyFile: ProjectFile = {
    id: 'f-py',
    name: 'two-sum.py',
    path: '/nested/two-sum.py',
    content: 'def two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\nprint(two_sum([2, 7, 11, 15], 9))',
    isFolder: false,
  };
  const cppFile: ProjectFile = {
    id: 'f-cpp',
    name: 'two-sum.cpp',
    path: '/two-sum.cpp',
    content: '#include <iostream>\nint main() { int x = 42; std::cout << x << std::endl; return 0; }',
    isFolder: false,
  };
  const javaFile: ProjectFile = {
    id: 'f-java',
    name: 'Main.java',
    path: '/Main.java',
    content: 'public class Main { public static void main(String[] args) { System.out.println("hi"); } }',
    isFolder: false,
  };
  const readmeFile: ProjectFile = {
    id: 'f-md',
    name: 'README.md',
    path: '/README.md',
    content: '# Project Docs\nHello world.',
    isFolder: false,
  };
  const emptyPyFile: ProjectFile = {
    id: 'f-empty',
    name: 'empty.py',
    path: '/empty.py',
    content: '   \n# comment only\n',
    isFolder: false,
  };
  const folderEntry: ProjectFile = {
    id: 'folder-1',
    name: 'nested',
    path: '/nested',
    content: '',
    isFolder: true,
  };

  // VAFS.1: resolveTraceTarget & prepareVisualizePayloadFiles
  harness.startTest('VAFS.1 - resolveTraceTarget & Nested-Path Payload Normalization');
  try {
    const sqlTarget = resolveTraceTarget(sqlFile, {}, 'python');
    const pyTarget = resolveTraceTarget(pyFile, {}, 'sql');
    const javaTarget = resolveTraceTarget(javaFile, {}, 'python');
    const mdTarget = resolveTraceTarget(readmeFile, {}, 'python');

    harness.assertEquals(sqlTarget?.languageId, 'sql', 'SQL target preserves sql languageId');
    harness.assertEquals(sqlTarget?.isSupported, true, 'SQL target is trace-supported');
    harness.assertEquals(pyTarget?.languageId, 'python', 'Python target preserves python languageId');
    harness.assertEquals(pyTarget?.isSupported, true, 'Python target is trace-supported');
    harness.assertEquals(javaTarget?.languageId, 'java', 'Java target preserves java instead of falling back to python');
    harness.assertEquals(javaTarget?.isSupported, false, 'Java target reports unsupported tracing');
    harness.assertEquals(mdTarget?.isSupported, false, 'Markdown target reports unsupported tracing');
    harness.assertEquals(resolveTraceTarget(folderEntry, {}, 'python'), null, 'Folder returns null target');
    harness.assertEquals(resolveTraceTarget(null, {}, 'python'), null, 'Null file returns null target');

    const payloadFiles = prepareVisualizePayloadFiles(
      [folderEntry, sqlFile, pyFile],
      pyTarget!
    );
    harness.assertEquals(payloadFiles.length, 2, 'Folders excluded from payloadFiles');
    harness.assertEquals(payloadFiles[0]?.name, 'two-sum.py', 'Active target placed first in payload');
    harness.assertEquals(payloadFiles[0]?.path, '/two-sum.py', 'Active target placed at root path');
    harness.assert(
      payloadFiles.slice(1).every((f) => !f.path.startsWith('/')),
      'Sibling paths strip leading slash to avoid path-sanitizer 400'
    );

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // VAFS.2: R1 File Switch 1.sql -> two-sum.py -> two-sum.cpp -> Main.java & C++ fileName propagation
  harness.startTest('VAFS.2 - Cross-Language File Switch (SQL -> Python -> C++ -> Unsupported)');
  try {
    const controller = new TraceExecutionController();
    const sqlTarget = resolveTraceTarget(sqlFile, {}, 'python')!;
    const pyTarget = resolveTraceTarget(pyFile, {}, 'sql')!;
    const cppTarget = resolveTraceTarget(cppFile, {}, 'python')!;
    const javaTarget = resolveTraceTarget(javaFile, {}, 'python')!;

    // Step 1: Visualize 1.sql
    const sqlOutcome = await controller.runTrace({
      target: sqlTarget,
      files: [sqlFile, pyFile],
      stdin: '',
    });
    harness.assertEquals(sqlOutcome.kind, 'success', 'SQL trace succeeds');
    if (sqlOutcome.kind === 'success') {
      harness.assertEquals(sqlOutcome.session.metadata.language, 'sql', 'SQL session has sql metadata');
      harness.assert(
        sqlOutcome.session.events.every((ev) => ev.file === '1.sql'),
        'SQL events tag 1.sql'
      );
    }

    // Step 2: Switch to two-sum.py and automatically re-trace (mocked /api/v1/visualize returning Python events)
    const pyOutcome = await controller.runTrace({
      target: pyTarget,
      files: [sqlFile, pyFile],
      stdin: '',
      fetchImpl: (async (_url, init) => {
        const body = JSON.parse(String(init?.body || '{}')) as { entrypoint?: string; language?: string };
        return new Response(
          JSON.stringify({
            session: {
              sessionId: 'trace_py_mock',
              status: 'success',
              events: [
                {
                  id: 'p1',
                  seq: 1,
                  sessionId: 'trace_py_mock',
                  timestamp: Date.now(),
                  type: 'program_start',
                  file: body.entrypoint,
                  line: 1,
                },
                {
                  id: 'p2',
                  seq: 2,
                  sessionId: 'trace_py_mock',
                  timestamp: Date.now(),
                  type: 'program_end',
                  file: body.entrypoint,
                  line: 7,
                },
              ],
              metadata: {
                language: body.language,
                runtimeVersion: '3.11',
                adapterName: 'Python Tracer',
                totalEvents: 2,
                truncated: false,
                maxEventsLimit: 1000,
                executionTimeMs: 12,
                capabilities: {},
                completeness: 'full',
                warnings: [],
              },
              exitCode: 0,
              stdout: '[0, 1]',
              stderr: '',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch,
    });
    harness.assertEquals(pyOutcome.kind, 'success', 'Python trace succeeds after SQL');
    if (pyOutcome.kind === 'success') {
      harness.assertEquals(pyOutcome.session.metadata.language, 'python', 'Python session replaces SQL metadata');
      harness.assertEquals(pyOutcome.session.events[0]?.file, 'two-sum.py', 'Python events reference two-sum.py, never 1.sql');
    }

    // Step 3: Switch to two-sum.cpp and verify custom fileName propagates in C++ tracer
    const cppOutcome = await controller.runTrace({
      target: cppTarget,
      files: [sqlFile, pyFile, cppFile],
      stdin: '',
    });
    harness.assertEquals(cppOutcome.kind, 'success', 'C++ trace succeeds');
    if (cppOutcome.kind === 'success') {
      harness.assert(
        cppOutcome.session.events.length > 0 &&
          cppOutcome.session.events.every((ev) => ev.file === 'two-sum.cpp'),
        'C++ events tag two-sum.cpp instead of hardcoded main.cpp'
      );
    }

    const cppParseErr = traceCppProgram('int broken( {', 'cpp', '', 'two-sum.cpp');
    harness.assertEquals(cppParseErr.events[0]?.file, 'two-sum.cpp', 'C++ parse error events also tag two-sum.cpp');

    // Step 4: Switch to unsupported Main.java -> returns unsupported without fake trace
    const javaOutcome = await controller.runTrace({
      target: javaTarget,
      files: [sqlFile, pyFile, javaFile],
      stdin: '',
    });
    harness.assertEquals(javaOutcome.kind, 'unsupported', 'Unsupported language returns unsupported outcome');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // VAFS.3: Async Abort & Stale Response Suppression on Rapid File Switch
  harness.startTest('VAFS.3 - Async Abort & Stale Response Suppression');
  try {
    const controller = new TraceExecutionController();
    const pyTarget = resolveTraceTarget(pyFile, {}, 'python')!;
    const sqlTarget = resolveTraceTarget(sqlFile, {}, 'python')!;

    let abortedSignal = false;
    let resolveSlowFetch: ((r: Response) => void) | undefined;

    const slowPyPromise = controller.runTrace({
      target: pyTarget,
      files: [pyFile, sqlFile],
      stdin: '',
      fetchImpl: ((_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          resolveSlowFetch = resolve;
          init?.signal?.addEventListener('abort', () => {
            abortedSignal = true;
            reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
          });
        })) as typeof fetch,
    });

    // Immediately switch to 1.sql while two-sum.py fetch is still in-flight
    const sqlOutcome = await controller.runTrace({
      target: sqlTarget,
      files: [pyFile, sqlFile],
      stdin: '',
    });
    harness.assertEquals(abortedSignal, true, 'Switching files aborts previous in-flight fetch');
    harness.assertEquals(sqlOutcome.kind, 'success', 'New active file trace completes immediately without waiting');

    // Even if slow fetch somehow resolves later, its outcome must be aborted
    if (resolveSlowFetch) {
      (resolveSlowFetch as (r: Response) => void)(new Response('{}', { status: 200 }));
    }
    const slowOutcome = await slowPyPromise;
    harness.assertEquals(slowOutcome.kind, 'aborted', 'Superseded in-flight trace resolves as aborted');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // VAFS.4: CodeVisualizationWorkspace SSR Rendering & Guards
  harness.startTest('VAFS.4 - CodeVisualizationWorkspace SSR Rendering & Guards');
  try {
    const staleSqlSession: TraceSession = {
      sessionId: 'stale_sql',
      status: 'success',
      events: [
        {
          id: 's1',
          seq: 1,
          sessionId: 'stale_sql',
          timestamp: Date.now(),
          type: 'program_start',
          file: '1.sql',
          line: 1,
        },
      ],
      metadata: {
        language: 'sql',
        runtimeVersion: 'SQLite',
        adapterName: 'SQL Visualizer',
        totalEvents: 1,
        truncated: false,
        maxEventsLimit: 100,
        executionTimeMs: 1,
        capabilities: {
          sourceLineTracing: true,
          variableInspection: false,
          callStackTracing: false,
          objectCollectionInspection: false,
          exceptionTracing: false,
          stepNavigation: true,
          reverseNavigation: true,
          asyncTaskTracing: false,
          concurrencyTracing: false,
          knownLimitations: [],
          verificationStatus: 'verified',
        },
        completeness: 'full',
        warnings: [],
      },
      exitCode: 0,
      stdout: '',
      stderr: '',
    };

    const unsupportedHtml = renderToStaticMarkup(
      React.createElement(CodeVisualizationWorkspace, {
        traceSession: staleSqlSession,
        isLoading: false,
        language: 'java',
        sourceCode: javaFile.content,
        onRunTrace: () => {},
        activeFileName: 'Main.java',
      })
    );
    harness.assertIncludes(
      unsupportedHtml,
      'Internal Tracing Unavailable',
      '!isTraceSupported hides stale traceSession and shows unavailable notice'
    );
    harness.assertIncludes(unsupportedHtml, 'Main.java', 'Unsupported view displays activeFileName');

    const nullHtml = renderToStaticMarkup(
      React.createElement(CodeVisualizationWorkspace, {
        traceSession: null,
        isLoading: false,
        language: 'python',
        sourceCode: pyFile.content,
        onRunTrace: () => {},
        activeFileName: 'two-sum.py',
      })
    );
    harness.assertIncludes(nullHtml, 'Live Code Execution Visualizer', 'Null traceSession shows empty visualizer prompt');
    harness.assertIncludes(nullHtml, 'two-sum.py', 'Null traceSession shows activeFileName');

    const emptyEventsSession: TraceSession = {
      ...staleSqlSession,
      sessionId: 'empty_py',
      events: [],
      metadata: { ...staleSqlSession.metadata, language: 'python', totalEvents: 0 },
    };
    const emptyEventsHtml = renderToStaticMarkup(
      React.createElement(CodeVisualizationWorkspace, {
        traceSession: emptyEventsSession,
        isLoading: false,
        language: 'python',
        sourceCode: emptyPyFile.content,
        onRunTrace: () => {},
        activeFileName: 'empty.py',
      })
    );
    harness.assertIncludes(emptyEventsHtml, 'No Executable Trace Steps', 'Empty events shows empty-trace notice');
    harness.assert(
      !emptyEventsHtml.includes('Trace Active'),
      'Empty events does not render Trace Active badge'
    );

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // VAFS.5: Direct POST /api/v1/visualize Multi-File Nested-Path Routing
  harness.startTest('VAFS.5 - Direct POST /api/v1/visualize Nested-Path Entrypoint Routing');
  try {
    const pyTarget = resolveTraceTarget(pyFile, {}, 'python')!;
    const payloadFiles = prepareVisualizePayloadFiles([folderEntry, sqlFile, pyFile], pyTarget);

    const req = new NextRequest('http://localhost/api/v1/visualize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'python',
        files: payloadFiles,
        entrypoint: pyTarget.fileName,
        stdin: '',
      }),
    });

    const res = await visualizePost(req);
    harness.assert(
      res.status !== 400,
      `Normalized nested payload must not trigger 400 path-sanitizer failure (got ${res.status})`
    );
    const body = (await res.json()) as { session?: TraceSession; error?: string };
    if (res.status === 200 && body.session) {
      harness.assertEquals(
        body.session.metadata.language,
        'python',
        '/api/v1/visualize returns python session for two-sum.py'
      );
    }

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // VAFS.6: ts-morph AST Contracts on ide/page.tsx & CodeVisualizationWorkspace.tsx
  harness.startTest('VAFS.6 - ts-morph AST Contracts for Active-File Sync');
  try {
    const project = new Project({ skipAddingFilesFromTsConfig: true });
    const ideFile = project.addSourceFileAtPath(path.join(projectRoot, 'src/app/ide/page.tsx'));
    const wsFile = project.addSourceFileAtPath(
      path.join(projectRoot, 'src/components/visualization/CodeVisualizationWorkspace.tsx')
    );

    const ideText = ideFile.getFullText();
    harness.assert(
      ideFile.getImportDeclarations().some((imp) => imp.getModuleSpecifierValue() === '@/lib/visualization/trace-controller'),
      'ide/page.tsx imports @/lib/visualization/trace-controller'
    );
    harness.assertIncludes(ideText, 'tracedTargetKey', 'ide/page.tsx tracks tracedTargetKey');
    harness.assertIncludes(ideText, 'activeTraceTarget', 'ide/page.tsx derives activeTraceTarget');
    harness.assertMatch(
      ideText,
      /if \(mode !== 'code'\)\s*\{\s*setIsBottomCollapsed\(true\);/,
      'ide/page.tsx preserves Workbench close check for ide-ux-fixes.test.ts'
    );

    const wsIdentifiers = wsFile
      .getDescendantsOfKind(SyntaxKind.Identifier)
      .map((id) => id.getText());
    harness.assert(wsIdentifiers.includes('EMPTY_EVENTS'), 'CodeVisualizationWorkspace defines EMPTY_EVENTS');
    harness.assert(wsIdentifiers.includes('activeFileName'), 'CodeVisualizationWorkspace accepts activeFileName');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  return harness.getSummary();
}

const isDirectExecution =
  process.argv[1] &&
  (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
    process.argv[1].replace(/\\/g, '/').endsWith('tests/visualizer-active-file-sync.test.ts'));

if (isDirectExecution) {
  runVisualizerActiveFileSyncSuite().then((summary) => {
    for (const tc of summary.results) {
      const badge = tc.status === 'passed' ? '[PASS]' : '[FAIL]';
      console.log(`  ${badge} ${tc.name} (${tc.durationMs}ms, ${tc.assertionCount} assertions)`);
      if (tc.status === 'failed' && tc.error) {
        console.error(`         ERROR: ${tc.error}`);
      }
    }
    if (!summary.passed) {
      process.exit(1);
    }
    console.log('All Visualizer Active-File Sync tests passed!');
  });
}
