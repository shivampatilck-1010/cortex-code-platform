import assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vm from 'node:vm';
import { formatCodeForLanguage } from '../src/lib/editor/code-formatter';
import { buildFileTree } from '../src/components/sidebar/FileExplorer';
import {
  boundCodeContext,
  buildAssistantConversationMessages,
  buildAssistantSystemPrompt,
  buildCodeActionPrompt,
  EMPTY_EDITOR_ACTION_NOTICE,
  MAX_ASSISTANT_FILE_CONTEXT_CHARS,
} from '../src/components/panels/AIAssistantPanel';
import { executeInCloudSandbox } from '../src/lib/execution/engine';
import { executeInCloudRunner, WANDBOX_COMPILER_MAP } from '../src/lib/execution/cloud-runner';
import { SAFE_SYSTEM_ERROR_MESSAGE } from '../src/lib/execution/config';
import {
  executeJavaScriptInWorker,
  executePythonInPyodide,
  PyodideInstance,
  stripTypeScriptTypes,
} from '../src/lib/execution/wasm-runner';
import { INITIAL_CHAT_MESSAGES } from '../src/lib/ai/chat-store';
import {
  CHAT_DEFAULT_MODEL_ID,
  INLINE_DEFAULT_MODEL_ID,
  QWEN35_MODELS,
} from '../src/lib/ai/model-registry';
import { detectEmojisInText } from './test-utils';

async function runIdeUxFixesTests() {
  console.log('[Test Suite] Running IDE UX Fixes Unit & Contract Tests...');

  // 1. formatCodeForLanguage: Python
  const brokenPy = [
    'def fibonacci(n):',
    '  if n <= 0:',
    '   return []',
    '  elif n == 1:',
    '     return [0]',
    '  fib = [0, 1]',
    '  while len(fib) < n:',
    '      fib.append(fib[-1] + fib[-2])',
    '  return fib',
  ].join('\n');
  const formattedPy = formatCodeForLanguage(brokenPy, 'python', 4);
  assert.strictEqual(
    formattedPy,
    [
      'def fibonacci(n):',
      '    if n <= 0:',
      '        return []',
      '    elif n == 1:',
      '        return [0]',
      '    fib = [0, 1]',
      '    while len(fib) < n:',
      '        fib.append(fib[-1] + fib[-2])',
      '    return fib',
    ].join('\n'),
    'Python indentation formatter fixes nested blocks'
  );

  // 2. formatCodeForLanguage: C++
  const brokenCpp = [
    '#include <iostream>',
    'int main() {',
    'int x = 5;',
    'if (x > 0) {',
    'std::cout << "{hello}" << std::endl;',
    '}',
    'return 0;',
    '}',
  ].join('\n');
  const formattedCpp = formatCodeForLanguage(brokenCpp, 'cpp', 4);
  assert.strictEqual(
    formattedCpp,
    [
      '#include <iostream>',
      'int main() {',
      '    int x = 5;',
      '    if (x > 0) {',
      '        std::cout << "{hello}" << std::endl;',
      '    }',
      '    return 0;',
      '}',
    ].join('\n'),
    'C++ brace formatter indents blocks and ignores braces inside strings'
  );

  // 3. formatCodeForLanguage: JavaScript, JSON, SQL
  const formattedJs = formatCodeForLanguage('function add(a,b){\nreturn a+b;\n}', 'javascript', 2);
  assert.ok(formattedJs.includes('  return a+b;'), 'JavaScript formatter uses tabSize=2');

  const formattedJson = formatCodeForLanguage('{"a":1,"b":[2,3]}', 'json', 2);
  assert.strictEqual(formattedJson, '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}', 'JSON formatter pretty-prints');

  const formattedSql = formatCodeForLanguage('select id, name from users where active = 1;', 'sql', 4);
  assert.ok(formattedSql.toUpperCase().includes('SELECT'), 'SQL formatter handles SQL queries');

  // 4. FileExplorer buildFileTree: derives parentId from path when missing
  const tree = buildFileTree([
    {
      id: 'dir-1',
      name: 'utils',
      path: '/utils',
      content: '',
      isFolder: true,
    },
    {
      id: 'file-1',
      name: 'helper.py',
      path: '/utils/helper.py',
      content: 'print(1)',
      isFolder: false,
    },
  ]);
  assert.strictEqual(tree.rootFiles.length, 1, 'Root should only contain folder');
  assert.strictEqual(tree.childrenByParent['dir-1']?.length, 1, 'Nested file must appear under parent folder via path');
  assert.strictEqual(tree.childrenByParent['dir-1']?.[0]?.id, 'file-1');

  // 5. buildAssistantSystemPrompt, multi-turn buildAssistantConversationMessages (2400 char budget) & boundCodeContext
  const cppSysPrompt = buildAssistantSystemPrompt('main.cpp', 'cpp');
  assert.ok(cppSysPrompt.includes('main.cpp'), 'System prompt includes active filename');
  assert.ok(cppSysPrompt.includes('cpp') && cppSysPrompt.includes('```cpp'), 'System prompt enforces active language fenced block');
  assert.ok(cppSysPrompt.length < 220, `System prompt must remain concise (< 220 chars, got ${cppSysPrompt.length})`);

  const convMessages = buildAssistantConversationMessages(
    [
      {
        id: 'w1',
        sender: 'ai',
        text: 'Cortex Local Assistant (Qwen3.5-2B) runs 100% in your browser. Ask to generate, explain, debug, optimize, or refactor code.',
      },
      { id: 'n1', sender: 'ai', text: EMPTY_EDITOR_ACTION_NOTICE },
      { id: 'u1', sender: 'user', text: 'Create hotel reservation tables' },
      { id: 'a1', sender: 'ai', text: '```sql\nCREATE TABLE customers (id INT);\n```' },
      { id: 'e1', sender: 'ai', text: 'Error: failed' },
      { id: 's1', sender: 'ai', text: '', isStreaming: true },
    ],
    'Also add 150 dummy rows',
    '1.sql',
    'sql'
  );
  assert.strictEqual(convMessages.length, 4, 'Conversation includes system + 2 prior turns + current user (skipping welcome, errors, and empty-editor notices)');
  assert.strictEqual(convMessages[1]?.role, 'user');
  assert.strictEqual(convMessages[2]?.role, 'assistant');
  assert.strictEqual(convMessages[3]?.content, 'Also add 150 dummy rows');

  // Verify default maxHistoryChars = 2400 truncates older turns beyond 2400 chars
  const turnA = 'A'.repeat(1000);
  const turnB = 'B'.repeat(1000);
  const turnC = 'C'.repeat(1000);
  const budgetedMsgs = buildAssistantConversationMessages(
    [
      { id: 'h1', sender: 'user', text: turnA },
      { id: 'h2', sender: 'ai', text: turnB },
      { id: 'h3', sender: 'user', text: turnC },
    ],
    'Follow-up question',
    'main.cpp',
    'cpp'
  );
  // Only turnB (1000) + turnC (1000) = 2000 fit within 2400; turnA would push to 3000 > 2400
  assert.strictEqual(budgetedMsgs.length, 4, 'Default maxHistoryChars=2400 keeps system + 2 newest turns (2000 chars) + current user');
  assert.strictEqual(budgetedMsgs[1]?.content, turnB, 'Older turnA truncated once 2400-char budget is exceeded');
  assert.strictEqual(budgetedMsgs[2]?.content, turnC, 'Newest history turnC preserved');
  assert.strictEqual(budgetedMsgs[3]?.content, 'Follow-up question', 'Current user prompt preserved');

  // When single newest turn exceeds 2400 chars, at least that one turn is preserved
  const oversizedTurn = 'X'.repeat(2800);
  const minOneTurnMsgs = buildAssistantConversationMessages(
    [
      { id: 'o1', sender: 'user', text: 'Old turn' },
      { id: 'o2', sender: 'ai', text: oversizedTurn },
    ],
    'Next prompt',
    'main.cpp',
    'cpp'
  );
  assert.strictEqual(minOneTurnMsgs.length, 3, 'Preserves at least one newest history turn even if it exceeds 2400 chars');
  assert.strictEqual(minOneTurnMsgs[1]?.content, oversizedTurn, 'Single oversized newest turn is kept');

  // Verify boundCodeContext keeps short files untouched and bounds oversized files to <= 3500 chars
  assert.strictEqual(MAX_ASSISTANT_FILE_CONTEXT_CHARS, 3500, 'MAX_ASSISTANT_FILE_CONTEXT_CHARS is 3500');
  const shortCode = 'int main() { return 0; }';
  assert.strictEqual(boundCodeContext(shortCode), shortCode, 'boundCodeContext leaves short code untouched');
  assert.strictEqual(boundCodeContext(shortCode, 3500, 1), shortCode, 'boundCodeContext leaves short code untouched with focusLine');

  const bigCodeNoFocus = Array.from({ length: 300 }, (_, idx) => `int var_${idx + 1} = ${idx + 1}; // padding line`).join('\n');
  assert.ok(bigCodeNoFocus.length > 3500, 'Test fixture exceeds 3500 chars');
  const boundedNoFocus = boundCodeContext(bigCodeNoFocus);
  assert.ok(boundedNoFocus.length <= 3500, `boundCodeContext without focusLine bounds output to <= 3500 (got ${boundedNoFocus.length})`);
  assert.ok(boundedNoFocus.includes('int var_1 = 1;'), 'boundCodeContext without focusLine preserves start of file');

  const bigCodeLines = Array.from({ length: 240 }, (_, idx) =>
    idx + 1 === 180
      ? 'int target_bug_line = 180; // focus line marker'
      : `int filler_line_${idx + 1} = ${idx + 1}; // filler padding text`
  ).join('\n');
  assert.ok(bigCodeLines.length > 3500, 'Focus-line fixture exceeds 3500 chars');
  const boundedWithFocus = boundCodeContext(bigCodeLines, 3500, 180);
  assert.ok(boundedWithFocus.length <= 3500, `boundCodeContext with focusLine bounds output to <= 3500 (got ${boundedWithFocus.length})`);
  assert.ok(boundedWithFocus.includes('int target_bug_line = 180;'), 'boundCodeContext with focusLine centers around target line');

  // 5b. INITIAL_CHAT_MESSAGES & buildCodeActionPrompt unit tests (Explain, Optimize, Refactor)
  assert.strictEqual(
    INITIAL_CHAT_MESSAGES[0]?.text,
    'Cortex Local Assistant (Qwen3.5-2B) runs 100% in your browser. Ask to generate, explain, debug, optimize, or refactor code.',
    'INITIAL_CHAT_MESSAGES welcome text is locked to Qwen3.5-2B'
  );
  assert.ok(
    EMPTY_EDITOR_ACTION_NOTICE.toLowerCase().includes('open or write code in the editor first'),
    'EMPTY_EDITOR_ACTION_NOTICE guides user to open or write code'
  );

  const samplePy = 'def fib(n):\n    return n if n <= 1 else fib(n - 1) + fib(n - 2)';
  const explainPayload = buildCodeActionPrompt('explain', samplePy, 'main.py', 'python');
  assert.strictEqual(explainPayload.ideAction, 'explain_code', 'explain maps to explain_code ideAction');
  assert.strictEqual(explainPayload.displayText, 'Explain main.py', 'explain displayText includes filename');
  assert.ok(explainPayload.userPrompt.includes('main.py') && explainPayload.userPrompt.includes('python'), 'explain prompt includes file and language');
  assert.ok(explainPayload.userPrompt.includes('```python\n' + samplePy + '\n```'), 'explain prompt embeds live active file code in fenced block');
  assert.ok(
    /purpose/i.test(explainPayload.userPrompt) &&
      /functions|classes/i.test(explainPayload.userPrompt) &&
      /execution flow/i.test(explainPayload.userPrompt) &&
      /complexity/i.test(explainPayload.userPrompt) &&
      /edge cases|bugs/i.test(explainPayload.userPrompt),
    'explain prompt requests purpose, key functions/classes, execution flow, complexity, and edge cases/bugs'
  );

  const optimizePayload = buildCodeActionPrompt('optimize', samplePy, 'main.py', 'python');
  assert.strictEqual(optimizePayload.ideAction, 'refactor_code', 'optimize maps to refactor_code ideAction');
  assert.strictEqual(optimizePayload.displayText, 'Optimize main.py', 'optimize displayText includes filename');
  assert.ok(optimizePayload.userPrompt.includes('```python\n' + samplePy + '\n```'), 'optimize prompt embeds live active file code');
  assert.ok(
    /bottlenecks/i.test(optimizePayload.userPrompt) &&
      /improv/i.test(optimizePayload.userPrompt) &&
      optimizePayload.userPrompt.includes('```python'),
    'optimize prompt asks for bottlenecks, summary of improvements, and complete fenced code block'
  );

  const refactorPayload = buildCodeActionPrompt('refactor', samplePy, 'main.py', 'python');
  assert.strictEqual(refactorPayload.ideAction, 'refactor_code', 'refactor maps to refactor_code ideAction');
  assert.strictEqual(refactorPayload.displayText, 'Refactor main.py', 'refactor displayText includes filename');
  assert.ok(refactorPayload.userPrompt.includes('```python\n' + samplePy + '\n```'), 'refactor prompt embeds live active file code');
  assert.ok(
    /structure|modularity|naming|readability/i.test(refactorPayload.userPrompt) &&
      /preserv/i.test(refactorPayload.userPrompt) &&
      refactorPayload.userPrompt.includes('```python'),
    'refactor prompt asks for structure/modularity/naming/readability, preserving behavior, and complete fenced code block'
  );

  const fallbackPayload = buildCodeActionPrompt('explain', 'x = 1', '', '   ');
  assert.strictEqual(fallbackPayload.displayText, 'Explain code.plaintext', 'Empty fileLabel and whitespace language fall back to code.plaintext');
  assert.ok(fallbackPayload.userPrompt.includes('```plaintext\nx = 1\n```'), 'Fallback prompt wraps code in plaintext fence');

  const root = process.cwd();
  const chatWorkerSrc = fs.readFileSync(path.join(root, 'src/lib/ai/workers/chat.worker.ts'), 'utf8');
  assert.ok(chatWorkerSrc.includes('DEFAULT_CHAT_MAX_NEW_TOKENS = 1024'), 'chat.worker.ts sets DEFAULT_CHAT_MAX_NEW_TOKENS = 1024');
  assert.ok(chatWorkerSrc.includes('MAX_CHAT_MAX_NEW_TOKENS = 2048'), 'chat.worker.ts sets MAX_CHAT_MAX_NEW_TOKENS = 2048');
  assert.ok(chatWorkerSrc.includes('use_cache: true'), 'chat.worker.ts passes use_cache: true');

  const assistantSrc = fs.readFileSync(path.join(root, 'src/components/panels/AIAssistantPanel.tsx'), 'utf8');
  assert.ok(assistantSrc.includes('shouldAutoScrollRef'), 'AIAssistantPanel respects user scroll-up during streaming');
  assert.ok(assistantSrc.includes('data-testid="assistant-model-badge"'), 'AIAssistantPanel renders static Qwen3.5-2B badge');
  assert.ok(assistantSrc.includes('title={assistantSpec.label}'), 'AIAssistantPanel sets Qwen3.5-2B tooltip');
  assert.strictEqual(QWEN35_MODELS['qwen3.5-2b'].shortLabel, 'Qwen3.5-2B', '2B shortLabel is Qwen3.5-2B');
  assert.strictEqual(QWEN35_MODELS['qwen3.5-2b'].label, 'Qwen3.5-2B \u2013 Full Code Assistant', '2B tooltip label matches spec');
  assert.ok(!assistantSrc.includes('assistant-model-selector'), 'AIAssistantPanel does not render assistant-model-selector');
  assert.ok(!assistantSrc.includes('assistant-routing-auto-btn'), 'AIAssistantPanel does not render assistant-routing-auto-btn');
  assert.ok(!assistantSrc.includes('assistant-unload-btn'), 'AIAssistantPanel does not render assistant-unload-btn');
  assert.ok(!assistantSrc.includes('0.8B') && !assistantSrc.includes('0.8b'), 'AIAssistantPanel does not expose 0.8B in Assistant mode');
  assert.ok(assistantSrc.includes("handleCodeAction('explain')"), 'Explain wires live handleCodeAction');
  assert.ok(assistantSrc.includes("handleCodeAction('optimize')"), 'Optimize wires live handleCodeAction');
  assert.ok(assistantSrc.includes("handleCodeAction('refactor')"), 'Refactor wires live handleCodeAction');
  assert.ok(
    assistantSrc.includes('disabled={chatState.isGenerating || isAnalyzing || isPendingGeneration}'),
    'Explain/Optimize/Refactor disable while generating/pending/analyzing'
  );
  assert.ok(assistantSrc.includes('Ask Qwen3.5 about'), 'AIAssistantPanel uses Qwen3.5 prompt placeholder');

  // 6. Contract checks across modified files + zero-emoji TC4.1
  const explorerSrc = fs.readFileSync(path.join(root, 'src/components/sidebar/FileExplorer.tsx'), 'utf8');
  assert.ok(explorerSrc.includes("setCreateInput('')"), 'FileExplorer starts new file input empty');
  assert.ok(explorerSrc.includes("'filename.ext'"), 'FileExplorer has filename.ext placeholder');

  assert.strictEqual(
    INLINE_DEFAULT_MODEL_ID,
    'onnx-community/Qwen3.5-0.8B-ONNX',
    'model-registry retains Qwen3.5-0.8B for AI Complete'
  );
  assert.strictEqual(
    CHAT_DEFAULT_MODEL_ID,
    'onnx-community/Qwen3.5-2B-ONNX',
    'model-registry keeps Qwen3.5-2B for Assistant chat'
  );
  assert.strictEqual(QWEN35_MODELS['qwen3.5-0.8b'].shortLabel, 'Qwen3.5-0.8B', 'model-registry retains 0.8B spec');

  const shellSrc = fs.readFileSync(path.join(root, 'src/components/layout/CortexIdeShell.tsx'), 'utf8');
  assert.ok(shellSrc.includes('AI Complete: Loading Qwen3.5-0.8B'), 'CortexIdeShell tooltip displays Qwen3.5-0.8B');

  const monacoSrc = fs.readFileSync(path.join(root, 'src/components/editor/MonacoCodeEditor.tsx'), 'utf8');
  assert.ok(monacoSrc.includes('modelCoordinator.requestInlineCompletion'), 'MonacoCodeEditor routes inline completions through modelCoordinator');

  const ideSrc = fs.readFileSync(path.join(root, 'src/app/ide/page.tsx'), 'utf8');
  assert.ok(ideSrc.includes('ASSISTANT_QUICK_FIX_EVENT'), 'ide/page.tsx dispatches Quick Fix to Local AI Assistant');
  assert.ok(ideSrc.includes('modelCoordinator.activateInline()'), 'ide/page.tsx routes inline toggle through modelCoordinator');
  assert.ok(
    /if \(mode !== 'code'\)\s*\{\s*setIsBottomCollapsed\(true\);/.test(ideSrc),
    'ide/page.tsx closes Workbench when Visualize opens'
  );
  assert.ok(!ideSrc.includes('analyzeCode'), 'ide/page.tsx no longer wires analyzeCode');
  assert.ok(!ideSrc.includes('AIAnalysisResult'), 'ide/page.tsx no longer imports AIAnalysisResult');
  assert.ok(!ideSrc.includes('aiAnalysis'), 'ide/page.tsx no longer tracks aiAnalysis');
  assert.ok(!ideSrc.includes('analysisMode'), 'ide/page.tsx no longer tracks analysisMode');
  assert.ok(!ideSrc.includes('isAnalyzingAI'), 'ide/page.tsx no longer tracks isAnalyzingAI');
  assert.ok(!ideSrc.includes('analysisResult'), 'ide/page.tsx no longer passes analysisResult');
  assert.ok(!ideSrc.includes('onTriggerExplain'), 'ide/page.tsx no longer passes onTriggerExplain');
  assert.ok(!ideSrc.includes('onTriggerOptimize'), 'ide/page.tsx no longer passes onTriggerOptimize');
  assert.ok(!ideSrc.includes('onTriggerRefactor'), 'ide/page.tsx no longer passes onTriggerRefactor');

  // 7. Resilient C++ execution: executeInCloudSandbox 503 browser-local fallback & executeInCloudRunner Wandbox fallback
  const originalFetch = globalThis.fetch;
  try {
    // 7a. executeInCloudSandbox HTTP 503 for cpp with valid traceable code -> wasm_local fallback
    globalThis.fetch = (async () =>
      new Response('All cloud execution sandboxes are unavailable', { status: 503 })) as typeof fetch;

    const cpp503Res = await executeInCloudSandbox({
      language: 'cpp',
      files: [
        {
          id: 'cpp-1',
          name: 'main.cpp',
          path: '/main.cpp',
          content: '#include <iostream>\nint main() {\n  int x = 21 * 2;\n  std::cout << x << std::endl;\n  return 0;\n}\n',
        },
      ],
      entrypoint: 'main.cpp',
    });
    assert.strictEqual(cpp503Res.status, 'success', 'HTTP 503 on traceable C++ falls back to success');
    assert.strictEqual(cpp503Res.exitCode, 0, 'HTTP 503 C++ local fallback returns exitCode 0');
    assert.strictEqual(cpp503Res.provider, 'wasm_local', 'HTTP 503 C++ local fallback uses provider wasm_local');
    assert.ok(cpp503Res.stdout.includes('42'), 'HTTP 503 C++ local fallback returns traceCppProgram stdout');

    // 7b. executeInCloudSandbox HTTP 503 for c with valid traceable code -> wasm_local fallback
    const c503Res = await executeInCloudSandbox({
      language: 'c',
      files: [
        {
          id: 'c-1',
          name: 'main.c',
          path: '/main.c',
          content: '#include <stdio.h>\nint main() {\n  printf("hello-c\\n");\n  return 0;\n}\n',
        },
      ],
      entrypoint: 'main.c',
    });
    assert.strictEqual(c503Res.status, 'success', 'HTTP 503 on traceable C falls back to success');
    assert.strictEqual(c503Res.exitCode, 0, 'HTTP 503 C local fallback returns exitCode 0');
    assert.strictEqual(c503Res.provider, 'wasm_local', 'HTTP 503 C local fallback uses provider wasm_local');
    assert.ok(c503Res.stdout.includes('hello-c'), 'HTTP 503 C local fallback returns traceCppProgram stdout');

    // 7c. executeInCloudSandbox HTTP 503 for cpp when traceCppProgram fails -> preserves 503 runtime_error
    const invalidCpp503Res = await executeInCloudSandbox({
      language: 'cpp',
      files: [
        {
          id: 'cpp-bad',
          name: 'main.cpp',
          path: '/main.cpp',
          content: 'int main( { broken syntax',
        },
      ],
      entrypoint: 'main.cpp',
    });
    assert.strictEqual(invalidCpp503Res.status, 'runtime_error', 'HTTP 503 with untraceable C++ preserves runtime_error');
    assert.strictEqual(invalidCpp503Res.exitCode, 1, 'HTTP 503 with untraceable C++ preserves exitCode 1');
    assert.strictEqual(invalidCpp503Res.provider, 'cloud_sandbox', 'HTTP 503 with untraceable C++ preserves provider cloud_sandbox');
    assert.ok(
      invalidCpp503Res.stderr.includes('API Gateway response 503'),
      'HTTP 503 with untraceable C++ preserves API Gateway response 503 stderr'
    );

    // 7d. executeInCloudSandbox HTTP 503 for non-C/C++ language -> preserves 503 runtime_error
    const py503Res = await executeInCloudSandbox({
      language: 'python',
      files: [{ id: 'py-1', name: 'main.py', path: '/main.py', content: 'print(42)' }],
      entrypoint: 'main.py',
    });
    assert.strictEqual(py503Res.status, 'runtime_error', 'HTTP 503 for Python does not trigger C++ local fallback');
    assert.strictEqual(py503Res.provider, 'cloud_sandbox', 'HTTP 503 for Python keeps provider cloud_sandbox');
    assert.ok(py503Res.stderr.includes('API Gateway response 503'), 'HTTP 503 for Python preserves API Gateway response 503');

    // 7e. executeInCloudSandbox HTTP 500 for cpp -> preserves 500 runtime_error
    globalThis.fetch = (async () => new Response('Internal server error', { status: 500 })) as typeof fetch;
    const cpp500Res = await executeInCloudSandbox({
      language: 'cpp',
      files: [
        {
          id: 'cpp-500',
          name: 'main.cpp',
          path: '/main.cpp',
          content: '#include <iostream>\nint main() { std::cout << 1; return 0; }',
        },
      ],
      entrypoint: 'main.cpp',
    });
    assert.strictEqual(cpp500Res.status, 'runtime_error', 'HTTP 500 for C++ preserves runtime_error');
    assert.strictEqual(cpp500Res.provider, 'cloud_sandbox', 'HTTP 500 for C++ keeps provider cloud_sandbox');
    assert.ok(cpp500Res.stderr.includes('API Gateway response 500'), 'HTTP 500 for C++ preserves API Gateway response 500');

    // 7f. executeInCloudRunner: PISTON_URL gating (skip emkc.org when unset, use configured PISTON_URL when set)
    const originalPistonUrl = process.env.PISTON_URL;
    try {
      delete process.env.PISTON_URL;
      const requestedUrlsNoPiston: string[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requestedUrlsNoPiston.push(url);
        if (url.includes('wandbox.org/api/compile.json')) {
          return new Response(
            JSON.stringify({
              status: '0',
              program_output: 'wandbox-cpp-ok\n',
              program_error: '',
              compiler_error: '',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response('Service Unavailable', { status: 503 });
      }) as typeof fetch;

      const runnerResNoPiston = await executeInCloudRunner({
        language: 'cpp',
        files: [
          {
            id: 'wb-1',
            name: 'main.cpp',
            path: '/main.cpp',
            content: '#include <iostream>\nint main() { std::cout << "wandbox-cpp-ok\\n"; return 0; }',
          },
        ],
        entrypoint: 'main.cpp',
      });
      assert.strictEqual(
        runnerResNoPiston.status,
        'success',
        'executeInCloudRunner succeeds via Wandbox when Judge0 returns 503 and PISTON_URL is unset'
      );
      assert.strictEqual(runnerResNoPiston.exitCode, 0, 'Wandbox fallback returns exitCode 0');
      assert.strictEqual(
        runnerResNoPiston.stdout,
        'wandbox-cpp-ok\n',
        'Wandbox fallback normalizes program_output to stdout'
      );
      assert.strictEqual(
        runnerResNoPiston.provider,
        'cloud_sandbox',
        'Wandbox fallback returns provider cloud_sandbox'
      );
      assert.ok(
        !requestedUrlsNoPiston.some((u) => u.includes('emkc.org')),
        'executeInCloudRunner skips emkc.org when PISTON_URL is unset'
      );
      assert.ok(
        !requestedUrlsNoPiston.some((u) => u.includes('/execute')),
        'executeInCloudRunner makes zero Piston /execute calls when PISTON_URL is unset'
      );
      assert.ok(
        requestedUrlsNoPiston.some((u) => u.includes('/submissions?wait=true')) &&
          requestedUrlsNoPiston.some((u) => u.includes('https://wandbox.org/api/compile.json')),
        'executeInCloudRunner attempts Judge0 -> Wandbox fallback chain when PISTON_URL is unset'
      );

      // With explicit PISTON_URL set -> attempts Judge0 -> configured PISTON_URL/execute -> Wandbox
      process.env.PISTON_URL = 'https://piston.internal.test/api/v2/';
      const requestedUrlsWithPiston: string[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        requestedUrlsWithPiston.push(url);
        if (url.includes('wandbox.org/api/compile.json')) {
          return new Response(
            JSON.stringify({
              status: '0',
              program_output: 'wandbox-after-piston-ok\n',
              program_error: '',
              compiler_error: '',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response('Service Unavailable', { status: 503 });
      }) as typeof fetch;

      const runnerResWithPiston = await executeInCloudRunner({
        language: 'cpp',
        files: [
          {
            id: 'wb-2',
            name: 'main.cpp',
            path: '/main.cpp',
            content: '#include <iostream>\nint main() { std::cout << "ok\\n"; return 0; }',
          },
        ],
        entrypoint: 'main.cpp',
      });
      assert.strictEqual(runnerResWithPiston.status, 'success');
      assert.strictEqual(runnerResWithPiston.stdout, 'wandbox-after-piston-ok\n');
      assert.ok(
        requestedUrlsWithPiston.some((u) => u.includes('/submissions?wait=true')) &&
          requestedUrlsWithPiston.some((u) => u === 'https://piston.internal.test/api/v2/execute') &&
          requestedUrlsWithPiston.some((u) => u.includes('https://wandbox.org/api/compile.json')),
        'executeInCloudRunner attempts Judge0 -> configured PISTON_URL/execute -> Wandbox when PISTON_URL is set'
      );
    } finally {
      if (originalPistonUrl === undefined) {
        delete process.env.PISTON_URL;
      } else {
        process.env.PISTON_URL = originalPistonUrl;
      }
    }

    // 7g. executeInCloudSandbox HTTP 503 for sql -> local SQL tracer fallback
    globalThis.fetch = (async () =>
      new Response('All cloud execution sandboxes are unavailable', { status: 503 })) as typeof fetch;

    const sqlValid503Res = await executeInCloudSandbox({
      language: 'sql',
      files: [
        {
          id: 'sql-1',
          name: 'query.sql',
          path: '/query.sql',
          content: [
            'CREATE TABLE users (id INT PRIMARY KEY, name TEXT);',
            "INSERT INTO users (id, name) VALUES (1, 'Alice');",
            "INSERT INTO users (id, name) VALUES (2, 'Bob');",
            'SELECT id, name FROM users ORDER BY id;',
          ].join('\n'),
        },
      ],
      entrypoint: 'query.sql',
    });
    assert.strictEqual(sqlValid503Res.status, 'success', 'HTTP 503 on valid SQL falls back to success');
    assert.strictEqual(sqlValid503Res.exitCode, 0, 'HTTP 503 SQL local fallback returns exitCode 0');
    assert.strictEqual(sqlValid503Res.provider, 'wasm_local', 'HTTP 503 SQL local fallback uses provider wasm_local');
    assert.ok(
      sqlValid503Res.stdout.includes('id') &&
        sqlValid503Res.stdout.includes('name') &&
        sqlValid503Res.stdout.includes('Alice') &&
        sqlValid503Res.stdout.includes('Bob'),
      'HTTP 503 SQL local fallback formats table columns and rows into stdout'
    );

    const sqlInvalid503Res = await executeInCloudSandbox({
      language: 'sql',
      files: [
        {
          id: 'sql-bad',
          name: 'bad.sql',
          path: '/bad.sql',
          content: 'SELECT * FROM missing_table;',
        },
      ],
      entrypoint: 'bad.sql',
    });
    assert.strictEqual(
      sqlInvalid503Res.status,
      'runtime_error',
      'HTTP 503 on invalid SQL returns runtime_error from local SQL tracer'
    );
    assert.strictEqual(
      sqlInvalid503Res.provider,
      'wasm_local',
      'HTTP 503 on invalid SQL returns provider wasm_local'
    );
    assert.ok(
      /no such table/i.test(sqlInvalid503Res.stderr),
      'HTTP 503 on missing SQL table surfaces no such table diagnostic in stderr'
    );

    // 7h. stripTypeScriptTypes unit tests (interfaces, types, enums, generics, generic arrow, assertions, non-null, preserved strings/comments/ternaries)
    const tsSample = [
      '/* comment with : number and as string */',
      "import type { Foo } from './foo';",
      'interface User<T> {',
      '  id: number;',
      '  meta: T;',
      '}',
      'type Pair<A, B> = { first: A; second: B };',
      'enum Role {',
      '  Guest,',
      '  Member = 5,',
      '  Admin,',
      '}',
      'const id = <T,>(x: T): T => x;',
      'function greet(name: string, count: number = 2): string {',
      '  const msg: string = `${name}:${count}`; // keep : inside template and comment',
      '  const check = count > 1 ? "many" : "one";',
      '  const m = new Map<string, number>();',
      '  m.set(name, count);',
      '  const label = (msg as string) satisfies string;',
      '  const len = m.get(name)!;',
      '  return `${label}|${check}|${len}|${Role.Admin}|${id<number>(9)}`;',
      '}',
      'const u: User<Pair<number, string>> = { id: 1, meta: { first: 10, second: "ok" } };',
      'return `${greet("Ada")}|${u.meta.second}`;',
    ].join('\n');

    const strippedJs = stripTypeScriptTypes(tsSample);
    assert.ok(!strippedJs.includes('interface User'), 'stripTypeScriptTypes removes interface declarations');
    assert.ok(!strippedJs.includes('type Pair'), 'stripTypeScriptTypes removes type aliases');
    assert.ok(!strippedJs.includes('import type'), 'stripTypeScriptTypes removes import type statements');
    assert.ok(strippedJs.includes('Object.freeze('), 'stripTypeScriptTypes compiles enum to Object.freeze object');
    assert.ok(
      strippedJs.includes('/* comment with : number and as string */') &&
        strippedJs.includes('// keep : inside template and comment'),
      'stripTypeScriptTypes preserves comments verbatim'
    );
    assert.ok(
      strippedJs.includes('count > 1 ? "many" : "one"'),
      'stripTypeScriptTypes preserves ternary expressions'
    );
    assert.ok(
      strippedJs.includes('`${name}:${count}`'),
      'stripTypeScriptTypes preserves template literals'
    );
    const tsExecOutput = new Function(strippedJs)();
    assert.strictEqual(
      tsExecOutput,
      'Ada:2|many|2|6|9|ok',
      'Stripped TypeScript code compiles and executes cleanly as JavaScript'
    );

    // Regression assertions for stripTypeScriptTypes edge cases:
    // (1) Ternary and object literal comparisons before '(' must not be stripped as generics
    const ternaryCompareJs = stripTypeScriptTypes(
      'const a = 1, b = 2, c = 5, d = 3; return a < b ? 1 : c > (d);'
    );
    assert.strictEqual(
      new Function(ternaryCompareJs)(),
      1,
      'stripTypeScriptTypes preserves ternary comparisons before parenthesized expressions'
    );

    const objCompareJs = stripTypeScriptTypes(
      "const a = 1, b = 2, c = 5, d = 3; const o = { x: a < b, y: c > (d) }; return o.x + ':' + o.y;"
    );
    assert.strictEqual(
      new Function(objCompareJs)(),
      'true:true',
      'stripTypeScriptTypes preserves object literal comparisons before parenthesized expressions'
    );

    // (2) Class index signatures alongside computed fields and computed methods
    const classIndexJs = stripTypeScriptTypes(
      "const sym = Symbol('k'); class Dict { readonly [key: string]: unknown; name: string = 'dict'; [sym]: number = 42; [Symbol.toStringTag]() { return 'DictTag'; } } const d = new Dict(); return `${d.name}:${d[sym]}:${d[Symbol.toStringTag]()}`;"
    );
    assert.strictEqual(
      new Function(classIndexJs)(),
      'dict:42:DictTag',
      'stripTypeScriptTypes removes class index signatures while preserving computed fields and methods'
    );

    // (3) Enum members referencing earlier enum members
    const enumRefJs = stripTypeScriptTypes(
      "enum Ref { A = 1, B = A, C = A + 2, D } return [Ref.A, Ref.B, Ref.C, Ref.D].join(':');"
    );
    assert.strictEqual(
      new Function(enumRefJs)(),
      '1:1:3:4',
      'stripTypeScriptTypes compiles enum members referencing earlier members'
    );

    // 7i. Browser-mocked JS & TS fast-path in executeInCloudSandbox + executeJavaScriptInWorker stdin/readline helpers
    const g = globalThis as Record<string, any>;
    const hadWindow = 'window' in g;
    const origWindow = g.window;
    const hadWorker = 'Worker' in g;
    const origWorker = g.Worker;
    const hadBlob = 'Blob' in g;
    const origBlob = g.Blob;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;

    try {
      const blobStore = new Map<string, string>();
      let blobCounter = 0;

      class MockBlob {
        parts: string[];
        constructor(parts: unknown[]) {
          this.parts = parts.map((p) => String(p));
        }
      }

      class MockWorker {
        private script: string;
        onmessage: ((event: { data: unknown }) => void) | null = null;
        onerror: ((err: { message?: string }) => void) | null = null;

        constructor(blobUrl: string) {
          this.script = blobStore.get(blobUrl) || '';
        }

        postMessage(payload: unknown) {
          const sandbox: Record<string, any> = {
            console: {
              log: () => undefined,
              info: () => undefined,
              warn: () => undefined,
              error: () => undefined,
            },
            postMessage: (data: unknown) => {
              queueMicrotask(() => {
                this.onmessage?.({ data });
              });
            },
          };
          sandbox.self = sandbox;
          const context = vm.createContext(sandbox);
          vm.runInContext(this.script, context);
          queueMicrotask(() => {
            try {
              sandbox.onmessage({ data: payload });
            } catch (err: any) {
              this.onerror?.({ message: err?.message || String(err) });
            }
          });
        }

        terminate() {
          // no-op
        }
      }

      g.window = {};
      g.Blob = MockBlob;
      g.Worker = MockWorker;
      URL.createObjectURL = ((blob: any) => {
        const url = `blob:mock-${++blobCounter}`;
        blobStore.set(url, Array.isArray(blob?.parts) ? blob.parts.join('') : '');
        return url;
      }) as typeof URL.createObjectURL;
      URL.revokeObjectURL = ((url: string) => {
        blobStore.delete(url);
      }) as typeof URL.revokeObjectURL;

      // Test executeJavaScriptInWorker readline/input/prompt/readAllStdin/stdin helpers
      const workerStdinRes = await executeJavaScriptInWorker(
        [
          'const a = readline();',
          'const b = input();',
          'const eof = readline();',
          'console.log(a, b, JSON.stringify(eof), JSON.stringify(readAllStdin()), JSON.stringify(stdin));',
        ].join('\n'),
        'alpha\nbeta\n'
      );
      assert.strictEqual(workerStdinRes.status, 'success', 'executeJavaScriptInWorker succeeds with mocked Worker');
      assert.strictEqual(
        workerStdinRes.stdout.trim(),
        'alpha beta "" "alpha\\nbeta\\n" "alpha\\nbeta\\n"',
        'executeJavaScriptInWorker exposes readline, input, readAllStdin, and stdin parameter cleanly'
      );

      // Test executeInCloudSandbox fast-path for JS & TS (fetch must NOT be called)
      let fetchCallsInFastPath = 0;
      globalThis.fetch = (async () => {
        fetchCallsInFastPath++;
        return new Response('Should not be called', { status: 500 });
      }) as typeof fetch;

      const jsFastRes = await executeInCloudSandbox({
        language: 'javascript',
        files: [
          {
            id: 'js-fast',
            name: 'main.js',
            path: '/main.js',
            content: 'console.log(readline().toUpperCase());',
          },
        ],
        entrypoint: 'main.js',
        stdin: 'cortex\n',
      });
      assert.strictEqual(jsFastRes.status, 'success', 'JS fast-path succeeds locally');
      assert.strictEqual(jsFastRes.provider, 'wasm_local', 'JS fast-path uses provider wasm_local');
      assert.strictEqual(jsFastRes.stdout.trim(), 'CORTEX', 'JS fast-path executes with stdin');

      const tsFastRes = await executeInCloudSandbox({
        language: 'typescript',
        files: [
          {
            id: 'ts-fast',
            name: 'main.ts',
            path: '/main.ts',
            content: 'const add = <T extends number>(a: T, b: T): number => a + b;\nconsole.log(add<number>(20, 22));',
          },
        ],
        entrypoint: 'main.ts',
      });
      assert.strictEqual(tsFastRes.status, 'success', 'TS fast-path succeeds locally');
      assert.strictEqual(tsFastRes.provider, 'wasm_local', 'TS fast-path uses provider wasm_local');
      assert.strictEqual(tsFastRes.stdout.trim(), '42', 'TS fast-path strips types and executes');
      assert.strictEqual(fetchCallsInFastPath, 0, 'JS and TS fast-paths make zero fetch calls');
    } finally {
      if (hadWindow) g.window = origWindow;
      else delete g.window;
      if (hadWorker) g.Worker = origWorker;
      else delete g.Worker;
      if (hadBlob) g.Blob = origBlob;
      else delete g.Blob;
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }

    // 7j. Python contract (browser-mocked Pyodide): one-shot stdin EOF + reset + 503 & 200-system_error fallbacks
    const hadWinPy = 'window' in g;
    const origWinPy = g.window;
    try {
      let stdoutCb: ((text: string) => void) | null = null;
      let stderrCb: ((text: string) => void) | null = null;
      let stdinCb: (() => string) | null = null;
      const seenStdinReads: string[][] = [];

      const mockPyodide: PyodideInstance = {
        setStdout(opts) {
          stdoutCb = opts.batched;
        },
        setStderr(opts) {
          stderrCb = opts.batched;
        },
        setStdin(opts) {
          stdinCb = opts.stdin;
        },
        async runPythonAsync(code: string) {
          const r1 = stdinCb ? stdinCb() : '';
          const r2 = stdinCb ? stdinCb() : '';
          const r3 = stdinCb ? stdinCb() : '';
          seenStdinReads.push([r1, r2, r3]);
          if (code.includes('raise_err')) {
            stderrCb?.('Traceback: boom');
            return undefined;
          }
          stdoutCb?.(`reads=${JSON.stringify([r1, r2, r3])}`);
          return undefined;
        },
      };

      g.window = {
        loadPyodide: async () => mockPyodide,
      };

      // Verify executePythonInPyodide consumes stdin once and returns '' on subsequent EOF reads
      const pyFirst = await executePythonInPyodide('print("first")', 'line1\nline2\n');
      assert.strictEqual(pyFirst.status, 'success');
      assert.deepStrictEqual(
        seenStdinReads[0],
        ['line1\nline2\n', '', ''],
        'executePythonInPyodide returns stdin once and empty string on subsequent EOF reads'
      );

      // Verify unconditional reset when next run passes stdin = ''
      const pyEmpty = await executePythonInPyodide('print("second")', '');
      assert.strictEqual(pyEmpty.status, 'success');
      assert.deepStrictEqual(
        seenStdinReads[1],
        ['', '', ''],
        'executePythonInPyodide resets stdin cleanly when stdin is empty string'
      );

      // Verify executeInCloudSandbox Python fallback on HTTP 503
      globalThis.fetch = (async () =>
        new Response('Gateway 503', { status: 503 })) as typeof fetch;

      const pySandbox503 = await executeInCloudSandbox({
        language: 'python',
        files: [{ id: 'py-503', name: 'main.py', path: '/main.py', content: 'print(123)' }],
        entrypoint: 'main.py',
        stdin: 'hello-py\n',
      });
      assert.strictEqual(pySandbox503.status, 'success', 'Browser Python falls back to Pyodide on HTTP 503');
      assert.strictEqual(pySandbox503.provider, 'wasm_local', 'Browser Python 503 fallback sets provider wasm_local');
      assert.ok(pySandbox503.stdout.includes('hello-py'), 'Browser Python 503 fallback passes stdin to Pyodide');

      // Verify executeInCloudSandbox Python fallback on HTTP 200 with status: 'system_error'
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            status: 'system_error',
            exitCode: 1,
            stdout: '',
            stderr: SAFE_SYSTEM_ERROR_MESSAGE,
            provider: 'cloud_sandbox',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )) as typeof fetch;

      const pySandboxSysErr = await executeInCloudSandbox({
        language: 'python',
        files: [{ id: 'py-200-sys', name: 'main.py', path: '/main.py', content: 'print(456)' }],
        entrypoint: 'main.py',
        stdin: 'sys-fallback\n',
      });
      assert.strictEqual(
        pySandboxSysErr.status,
        'success',
        'Browser Python falls back to Pyodide on HTTP 200 with status=system_error'
      );
      assert.strictEqual(
        pySandboxSysErr.provider,
        'wasm_local',
        'Browser Python system_error fallback sets provider wasm_local'
      );
      assert.ok(
        pySandboxSysErr.stdout.includes('sys-fallback'),
        'Browser Python system_error fallback executes locally'
      );
    } finally {
      if (hadWinPy) g.window = origWinPy;
      else delete g.window;
    }

    // 7k. Wandbox OCI runtime error: crun (status '126') rejection & WANDBOX_COMPILER_MAP verification
    assert.deepStrictEqual(
      {
        cpp: WANDBOX_COMPILER_MAP.cpp,
        c: WANDBOX_COMPILER_MAP.c,
        python: WANDBOX_COMPILER_MAP.python,
        javascript: WANDBOX_COMPILER_MAP.javascript,
        typescript: WANDBOX_COMPILER_MAP.typescript,
        java: WANDBOX_COMPILER_MAP.java,
        go: WANDBOX_COMPILER_MAP.go,
        rust: WANDBOX_COMPILER_MAP.rust,
        bash: WANDBOX_COMPILER_MAP.bash,
      },
      {
        cpp: 'gcc-head',
        c: 'gcc-head-c',
        python: 'cpython-head',
        javascript: 'nodejs-20.17.0',
        typescript: 'typescript-5.6.2',
        java: 'openjdk-jdk-22+36',
        go: 'go-1.27.4',
        rust: 'rust-1.100.0',
        bash: 'bash',
      },
      'WANDBOX_COMPILER_MAP contains exact verified Wandbox compiler IDs'
    );

    const origPistonForCrun = process.env.PISTON_URL;
    try {
      delete process.env.PISTON_URL;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url.includes('wandbox.org/api/compile.json')) {
          return new Response(
            JSON.stringify({
              status: '126',
              program_error:
                'OCI runtime error: crun: create process failed: clone: Resource temporarily unavailable',
              program_output: '',
              compiler_error: '',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response('Service Unavailable', { status: 503 });
      }) as typeof fetch;

      const crunRes = await executeInCloudRunner({
        language: 'python',
        files: [{ id: 'crun-1', name: 'main.py', path: '/main.py', content: 'print(1)' }],
        entrypoint: 'main.py',
      });
      assert.strictEqual(
        crunRes.status,
        'system_error',
        'Wandbox OCI runtime error: crun (status 126) is rejected as system_error, not user runtime_error'
      );
      assert.strictEqual(crunRes.provider, 'cloud_sandbox', 'Wandbox crun rejection preserves provider cloud_sandbox');
      assert.strictEqual(
        crunRes.stderr,
        SAFE_SYSTEM_ERROR_MESSAGE,
        'Wandbox crun rejection returns sanitized SAFE_SYSTEM_ERROR_MESSAGE'
      );
    } finally {
      if (origPistonForCrun === undefined) {
        delete process.env.PISTON_URL;
      } else {
        process.env.PISTON_URL = origPistonForCrun;
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
  }

  const checkedFiles = [
    'src/lib/editor/code-formatter.ts',
    'src/components/sidebar/FileExplorer.tsx',
    'src/components/panels/AIAssistantPanel.tsx',
    'src/components/editor/MonacoCodeEditor.tsx',
    'src/app/api/v1/projects/[id]/files/route.ts',
    'src/lib/project/db/index.ts',
    'src/lib/execution/types.ts',
    'src/lib/execution/cloud-runner.ts',
    'src/lib/execution/wasm-runner.ts',
    'src/lib/execution/engine.ts',
    'src/components/benchmark/BenchmarkWorkspace.tsx',
    'src/lib/ai/local-chat-client.ts',
    'src/lib/ai/model-coordinator.ts',
    'src/lib/ai/workers/chat.worker.ts',
    'tests/ide-ux-fixes.test.ts',
  ];
  for (const rel of checkedFiles) {
    const violations = detectEmojisInText(fs.readFileSync(path.join(root, rel), 'utf8'), rel);
    assert.strictEqual(violations.length, 0, `${rel} must contain zero emojis (TC4.1)`);
  }

  console.log('All IDE UX Fixes tests passed!');
}

runIdeUxFixesTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
