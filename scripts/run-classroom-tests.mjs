import { spawnSync } from 'node:child_process';
import path from 'node:path';

const suites = [
  'tests/classroom-perf-and-mic.test.ts',
  'tests/wave2-classroom-hardening.test.ts',
  'tests/live-classroom-mesh.ts',
  'tests/m1-do-hibernation.test.ts',
  'tests/adversarial-m1-signaling.test.ts',
  'tests/adversarial-m1-stress.test.ts',
  'tests/teacher-account-preservation.test.ts',
  'tests/showcase-smoke-test.ts',
  'tests/classroom-security-audit.test.ts',
];

const tsxCli = path.resolve(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

for (const suite of suites) {
  console.log(`\n=== RUN ${suite} ===`);
  const res = spawnSync(process.execPath, [tsxCli, suite], {
    stdio: 'inherit',
    env: process.env,
  });
  if (res.error) {
    console.error(`[FAIL] Could not launch ${suite}:`, res.error.message);
    process.exit(1);
  }
  if (res.status !== 0) {
    console.error(`[FAIL] ${suite} exited with code ${res.status}`);
    process.exit(res.status ?? 1);
  }
  console.log(`=== PASS ${suite} ===`);
}

console.log(`\nAll ${suites.length} Classroom suites passed.`);
