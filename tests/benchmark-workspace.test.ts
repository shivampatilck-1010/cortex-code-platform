import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { NextRequest } from 'next/server';
import { TestHarness, TierExecutionResult, detectEmojisInText } from './test-utils';
import {
  MAX_BENCHMARK_PARTICIPANTS,
  BenchmarkRoomSnapshot,
  buildBenchmarkInviteUrl,
  getBenchmarkGridClass,
  extractOptimizedCodeFromStream,
} from '../src/lib/benchmark/benchmark-collab';
import {
  GET as collabGet,
  POST as collabPost,
} from '../src/app/api/v1/benchmark/collab/[roomId]/route';

export async function runBenchmarkWorkspaceSuite(
  projectRoot = process.cwd()
): Promise<TierExecutionResult> {
  const harness = new TestHarness('Tier 9 - Benchmark Split Workspace');

  // BW.1 - Helpers, Grid Layout & Stream Extraction
  harness.startTest('BW.1 - Benchmark Collab Helpers, Grid Layout & Stream Extraction');
  try {
    harness.assertEquals(MAX_BENCHMARK_PARTICIPANTS, 4, 'MAX_BENCHMARK_PARTICIPANTS must be 4');

    harness.assertEquals(
      buildBenchmarkInviteUrl('https://cortex.dev/', 'room alpha'),
      'https://cortex.dev/ide?tab=benchmark&benchRoom=room%20alpha',
      'buildBenchmarkInviteUrl strips trailing slash and encodes roomId'
    );

    harness.assertEquals(getBenchmarkGridClass(1), 'grid-cols-2', '1 pane uses grid-cols-2');
    harness.assertEquals(getBenchmarkGridClass(2), 'grid-cols-2', '2 panes use grid-cols-2');
    harness.assertEquals(getBenchmarkGridClass(3), 'grid-cols-3', '3 panes use grid-cols-3');
    harness.assertEquals(getBenchmarkGridClass(4), 'grid-cols-2 grid-rows-2', '4 panes use grid-cols-2 grid-rows-2');
    harness.assertEquals(getBenchmarkGridClass(5), 'grid-cols-2 grid-rows-2', '>=4 panes use grid-cols-2 grid-rows-2');

    harness.assertEquals(
      extractOptimizedCodeFromStream('```python\ndef fast(n):\n    return n * 2\n```'),
      'def fast(n):\n    return n * 2',
      'Extracts closed fenced code block'
    );
    harness.assertEquals(
      extractOptimizedCodeFromStream('Here is the optimized code:\n```cpp\nint main() {\n  return 0;\n}'),
      'int main() {\n  return 0;\n}',
      'Extracts streaming fenced code block before closing backticks'
    );
    harness.assertEquals(
      extractOptimizedCodeFromStream('  print(42)  '),
      'print(42)',
      'Trims plain text without fences'
    );
    harness.endTest('passed');
  } catch {
    harness.endTest('failed');
  }

  // BW.2 - Collab API Room Join (4/4 Cap + HTTP 409), Update & Leave
  harness.startTest('BW.2 - Collab API Room Join (4/4 Cap + HTTP 409), Update & Leave');
  try {
    const roomId = `bw_test_room_${Date.now()}`;
    const makeParams = () => ({ params: Promise.resolve({ roomId }) });
    const postJson = async (body: Record<string, unknown>) => {
      const req = new NextRequest(`http://localhost/api/v1/benchmark/collab/${roomId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return collabPost(req, makeParams());
    };

    for (let i = 1; i <= 4; i++) {
      const res = await postJson({
        action: 'join',
        clientId: `client-${i}`,
        name: `User ${i}`,
        color: '#ff9100',
        code: `print(${i})`,
        language: 'python',
        fileName: 'main.py',
      });
      harness.assertEquals(res.status, 200, `Participant ${i} join should return 200`);
      const snap = (await res.json()) as BenchmarkRoomSnapshot;
      harness.assertEquals(snap.participants.length, i, `Room should have ${i} participants`);
      harness.assertEquals(snap.maxParticipants, 4, 'maxParticipants should be 4');
    }

    const fullRes = await postJson({
      action: 'join',
      clientId: 'client-5',
      name: 'User 5',
      color: '#00bcd4',
      code: 'print(5)',
      language: 'python',
      fileName: 'main.py',
    });
    harness.assertEquals(fullRes.status, 409, '5th participant join must return HTTP 409');
    const fullBody = (await fullRes.json()) as { error?: string };
    harness.assert(
      String(fullBody.error || '').includes('4/4'),
      '409 error message should mention 4/4 participants'
    );

    const getBefore = await collabGet(
      new NextRequest(`http://localhost/api/v1/benchmark/collab/${roomId}`),
      makeParams()
    );
    const snapBefore = (await getBefore.json()) as BenchmarkRoomSnapshot;

    const updRes = await postJson({
      action: 'update',
      clientId: 'client-1',
      code: 'print(999)',
      language: 'python',
      fileName: 'opt.py',
      metrics: { executionTimeMs: 12, status: 'success', stdout: '999\n' },
    });
    harness.assertEquals(updRes.status, 200, 'Update should return 200');
    const snapAfter = (await updRes.json()) as BenchmarkRoomSnapshot;
    harness.assert(snapAfter.seq > snapBefore.seq, 'Update should increment seq');
    const p1 = snapAfter.participants.find((p) => p.clientId === 'client-1');
    harness.assertEquals(p1?.code, 'print(999)', 'Updated code should persist');
    harness.assertEquals(p1?.metrics?.executionTimeMs, 12, 'Updated metrics should persist');

    const leaveRes = await postJson({ action: 'leave', clientId: 'client-4' });
    harness.assertEquals(leaveRes.status, 200, 'Leave should return 200');
    const afterLeave = (await leaveRes.json()) as BenchmarkRoomSnapshot;
    harness.assertEquals(afterLeave.participants.length, 3, 'Room should have 3 participants after leave');

    const join5AfterLeave = await postJson({
      action: 'join',
      clientId: 'client-5',
      name: 'User 5',
      color: '#00bcd4',
      code: 'print(5)',
      language: 'python',
      fileName: 'main.py',
    });
    harness.assertEquals(join5AfterLeave.status, 200, '5th participant can join after another leaves');
    harness.endTest('passed');
  } catch {
    harness.endTest('failed');
  }

  // BW.3 - BenchmarkWorkspace & IDE Wiring Contracts + Zero-Emoji TC4.1
  harness.startTest('BW.3 - BenchmarkWorkspace & IDE Wiring Contracts + Zero-Emoji TC4.1');
  try {
    const workspaceSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/benchmark/BenchmarkWorkspace.tsx'),
      'utf8'
    );
    harness.assert(
      workspaceSrc.includes('data-testid="benchmark-ai-optimize-btn"'),
      'BenchmarkWorkspace exposes AI Optimize button testid'
    );
    harness.assert(
      workspaceSrc.includes('data-testid="benchmark-collab-open-btn"'),
      'BenchmarkWorkspace exposes Collaborate button testid'
    );
    harness.assert(
      workspaceSrc.includes('data-testid="benchmark-collab-modal"'),
      'BenchmarkWorkspace exposes Collaborate modal testid'
    );
    harness.assert(
      workspaceSrc.includes('data-testid="benchmark-run-compare-btn"'),
      'BenchmarkWorkspace exposes Run & Compare All button testid'
    );
    harness.assert(
      workspaceSrc.includes('modelCoordinator.streamGenerate') && workspaceSrc.includes('CHAT_DEFAULT_MODEL_ID'),
      'BenchmarkWorkspace uses modelCoordinator.streamGenerate with CHAT_DEFAULT_MODEL_ID'
    );
    harness.assert(
      workspaceSrc.includes("from '@/lib/execution/engine'") &&
        workspaceSrc.includes('executeInCloudSandbox('),
      'BenchmarkWorkspace imports and calls executeInCloudSandbox from @/lib/execution/engine'
    );
    harness.assert(
      !workspaceSrc.includes("fetch('/api/v1/execute'") &&
        !workspaceSrc.includes('fetch("/api/v1/execute"'),
      'BenchmarkWorkspace does not directly call fetch(/api/v1/execute)'
    );

    const ideSrc = fs.readFileSync(path.join(projectRoot, 'src/app/ide/page.tsx'), 'utf8');
    harness.assert(ideSrc.includes('benchRoom'), 'ide/page.tsx parses benchRoom query param');
    harness.assert(ideSrc.includes('<BenchmarkWorkspace'), 'ide/page.tsx renders BenchmarkWorkspace');
    harness.assert(
      ideSrc.includes('hideSidebarDrawer={isBenchmarkModeOpen}') &&
        ideSrc.includes('hideBottomWorkbench={isBenchmarkModeOpen}'),
      'ide/page.tsx hides sidebar drawer and bottom workbench when Benchmark mode is active'
    );

    const shellSrc = fs.readFileSync(path.join(projectRoot, 'src/components/layout/CortexIdeShell.tsx'), 'utf8');
    harness.assert(
      shellSrc.includes('hideSidebarDrawer') && shellSrc.includes('hideBottomWorkbench'),
      'CortexIdeShell supports hideSidebarDrawer and hideBottomWorkbench props'
    );

    const checkedFiles = [
      'src/lib/benchmark/benchmark-collab.ts',
      'src/app/api/v1/benchmark/collab/[roomId]/route.ts',
      'src/components/benchmark/BenchmarkWorkspace.tsx',
      'src/components/layout/CortexIdeShell.tsx',
      'src/app/ide/page.tsx',
      'tests/benchmark-workspace.test.ts',
    ];
    for (const rel of checkedFiles) {
      const violations = detectEmojisInText(fs.readFileSync(path.join(projectRoot, rel), 'utf8'), rel);
      harness.assertEquals(violations.length, 0, `${rel} must contain zero emojis (TC4.1)`);
    }
    harness.endTest('passed');
  } catch {
    harness.endTest('failed');
  }

  return harness.getSummary();
}

const isDirectExecution =
  process.argv[1] &&
  (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
    process.argv[1].replace(/\\/g, '/').endsWith('tests/benchmark-workspace.test.ts'));

if (isDirectExecution) {
  runBenchmarkWorkspaceSuite().then((summary) => {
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
    console.log('All Benchmark Workspace tests passed!');
  });
}
