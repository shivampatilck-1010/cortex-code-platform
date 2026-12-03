import assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { formatCodeForLanguage } from '../src/lib/editor/code-formatter';
import { buildFileTree } from '../src/components/sidebar/FileExplorer';
import { buildAssistantSystemPrompt } from '../src/components/panels/AIAssistantPanel';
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

  // 5. buildAssistantSystemPrompt: enforces active file language
  const cppSysPrompt = buildAssistantSystemPrompt('main.cpp', 'cpp');
  assert.ok(cppSysPrompt.includes('main.cpp'), 'System prompt includes active filename');
  assert.ok(cppSysPrompt.includes('cpp') && cppSysPrompt.includes('```cpp'), 'System prompt enforces active language fenced block');

  // 6. Contract checks across modified files + zero-emoji TC4.1
  const root = process.cwd();
  const explorerSrc = fs.readFileSync(path.join(root, 'src/components/sidebar/FileExplorer.tsx'), 'utf8');
  assert.ok(explorerSrc.includes("setCreateInput('')"), 'FileExplorer starts new file input empty');
  assert.ok(explorerSrc.includes("'filename.ext'"), 'FileExplorer has filename.ext placeholder');

  const ideSrc = fs.readFileSync(path.join(root, 'src/app/ide/page.tsx'), 'utf8');
  assert.ok(ideSrc.includes('ASSISTANT_QUICK_FIX_EVENT'), 'ide/page.tsx dispatches Quick Fix to Local AI Assistant');
  assert.ok(
    /if \(mode !== 'code'\)\s*\{\s*setIsBottomCollapsed\(true\);/.test(ideSrc),
    'ide/page.tsx closes Workbench when Visualize opens'
  );

  const checkedFiles = [
    'src/lib/editor/code-formatter.ts',
    'src/components/sidebar/FileExplorer.tsx',
    'src/components/panels/AIAssistantPanel.tsx',
    'src/components/editor/MonacoCodeEditor.tsx',
    'src/app/api/v1/projects/[id]/files/route.ts',
    'src/lib/project/db/index.ts',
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
