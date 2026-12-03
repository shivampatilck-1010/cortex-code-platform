import assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { traceCppProgram } from '../src/lib/visualization/cpp-tracer';
import { traceSqlProgram, traceSqlProgramSync } from '../src/lib/visualization/sql-visualizer';
import { hasTracingSupport, getAdapter } from '../src/lib/visualization/registry';
import '../src/lib/visualization/adapters/index';
import { detectEmojisInText } from './test-utils';

function getHintsByCategory(session: ReturnType<typeof traceCppProgram>, category: string) {
  return session.events
    .map((e) => e.structureHint)
    .filter((h): h is NonNullable<typeof h> => !!h && h.category === category);
}

async function runVisualizerEngineTests() {
  console.log('[Test Suite] Running Visualizer Engines Unit & Contract Tests...');

  // 1. Registry & Adapter Support
  assert.strictEqual(hasTracingSupport('c'), true, 'C tracing support must be enabled');
  assert.strictEqual(hasTracingSupport('cpp'), true, 'C++ tracing support must be enabled');
  assert.strictEqual(hasTracingSupport('sql'), true, 'SQL tracing support must be enabled');
  assert.ok(getAdapter('c'), 'cAdapter must be registered');
  assert.ok(getAdapter('cpp'), 'cppAdapter must be registered');
  assert.ok(getAdapter('sql'), 'sqlAdapter must be registered');

  // 2b. Simple C++ Stack & Heap emission (int x = 5; int* p = new int(42);)
  const simplePtrCode = [
    'int main() {',
    '    int x = 5;',
    '    int* p = new int(42);',
    '    return 0;',
    '}',
  ].join('\n');
  const simplePtrSession = traceCppProgram(simplePtrCode, 'cpp');
  const simplePtrHints = getHintsByCategory(simplePtrSession, 'pointer_memory');
  assert.ok(simplePtrHints.length > 0, 'Simple C++ pointer program must emit pointer_memory hint');
  const simpleStackSlots = simplePtrHints.flatMap(
    (h) => ((h.data?.stackFrames as Array<{ slots: Array<{ name: string; address: string }> }>) || []).flatMap((f) => f.slots)
  );
  const simpleHeapBlocks = simplePtrHints.flatMap(
    (h) => (h.data?.heapBlocks as Array<{ address: string; value: unknown; freed: boolean }>) || []
  );
  const simpleEdges = simplePtrHints.flatMap(
    (h) => (h.data?.edges as Array<{ fromName: string; toAddress: string | null; kind: string }>) || []
  );
  assert.ok(simpleStackSlots.some((s) => s.name === 'x' && s.address.startsWith('0x')), 'Simple program should emit Stack slot for x');
  assert.ok(simpleStackSlots.some((s) => s.name === 'p' && s.address.startsWith('0x')), 'Simple program should emit Stack slot for p');
  assert.ok(simpleHeapBlocks.some((b) => b.value === 42 && b.freed === false), 'Simple program should emit live Heap block with value 42');
  assert.ok(simpleEdges.some((e) => e.fromName === 'p' && e.kind === 'pointer' && e.toAddress?.startsWith('0x')), 'Simple program should emit pointer edge from p to heap block');

  // 2c. C/C++ main() signature variants & pre-main declarations
  const mainVariants: Array<[string, string]> = [
    ['int main(void)', 'int main(void) { int a = 7; return 0; }'],
    ['int main(int argc, char* argv[])', 'int main(int argc, char* argv[]) { int a = 7; return 0; }'],
    ['signed main()', '#define int long long\nsigned main() { int a = 7; return 0; }'],
    ['Allman-style int main()\\n{', 'int main()\n{\n    int a = 7;\n    return 0;\n}'],
    ['auto main() -> int', 'auto main() -> int { int a = 7; return 0; }'],
    [
      'classes & templates before main()',
      [
        'template <typename T>',
        'class Box {',
        'public:',
        '    T val;',
        '};',
        'struct Pair { int x; int y; };',
        'int main() {',
        '    int a = 7;',
        '    return 0;',
        '}',
      ].join('\n'),
    ],
  ];
  for (const [label, variantCode] of mainVariants) {
    const s = traceCppProgram(variantCode, 'cpp');
    assert.strictEqual(s.status, 'success', `main() variant "${label}" should trace without LinkError (got: ${s.stderr})`);
    assert.ok(s.events.length > 0, `main() variant "${label}" should emit trace events`);
  }

  // 2. C/C++ Pointers, References, new/delete, Dereference, Null & Dangling Detection
  const pointerCode = [
    '#include <iostream>',
    'int main() {',
    '    int x = 10;',
    '    int& ref = x;',
    '    ref = 25;',
    '    int* p = new int(42);',
    '    *p = 99;',
    '    delete p;',
    '    int y = *p;',
    '    int* np = nullptr;',
    '    int z = *np;',
    '    return 0;',
    '}',
  ].join('\n');

  const pointerSession = traceCppProgram(pointerCode, 'cpp');
  assert.strictEqual(pointerSession.status, 'success', 'Pointer trace should succeed');
  assert.ok(pointerSession.events.length > 0, 'Pointer trace should emit events');

  const pointerHints = getHintsByCategory(pointerSession, 'pointer_memory');
  assert.ok(pointerHints.length > 0, 'Should emit pointer_memory structure hints');

  const allWarnings = pointerHints.flatMap((h) => (h.data?.warnings as Array<{ kind: string; variable: string }>) || []);
  assert.ok(
    allWarnings.some((w) => w.kind === 'dangling_deref' && w.variable === 'p'),
    'Should detect dangling pointer dereference after delete p'
  );
  assert.ok(
    allWarnings.some((w) => w.kind === 'null_deref' && w.variable === 'np'),
    'Should detect null pointer dereference on nullptr'
  );

  const allHeapBlocks = pointerHints.flatMap(
    (h) => (h.data?.heapBlocks as Array<{ address: string; value: unknown; freed: boolean }>) || []
  );
  assert.ok(allHeapBlocks.some((b) => b.freed === true), 'Heap block allocated by new should be marked freed after delete');

  const allEdges = pointerHints.flatMap(
    (h) => (h.data?.edges as Array<{ fromName: string; kind: string; state: string }>) || []
  );
  assert.ok(
    allEdges.some((e) => e.fromName === 'ref' && e.kind === 'reference'),
    'Should emit reference edge for int& ref = x'
  );

  // 3. C++ Virtual vtable / vptr vs Static Dispatch
  const vtableCode = [
    '#include <iostream>',
    'class Animal {',
    'public:',
    '    virtual void speak() { std::cout << "Animal" << std::endl; }',
    '    void info() { std::cout << "Info" << std::endl; }',
    '};',
    'class Dog : public Animal {',
    'public:',
    '    void speak() override { std::cout << "Woof" << std::endl; }',
    '    void info() { std::cout << "DogInfo" << std::endl; }',
    '};',
    'int main() {',
    '    Animal* a = new Dog();',
    '    a->speak();',
    '    a->info();',
    '    delete a;',
    '    return 0;',
    '}',
  ].join('\n');

  const vtableSession = traceCppProgram(vtableCode, 'cpp');
  const vtableHints = getHintsByCategory(vtableSession, 'vtable');
  assert.ok(vtableHints.length > 0, 'Should emit vtable structure hints');

  const dispatches = vtableHints
    .map((h) => h.data?.lastDispatch as { methodName: string; dispatchKind: string; resolvedTarget: string; dynamicType: string } | undefined)
    .filter((d): d is NonNullable<typeof d> => !!d);

  assert.ok(
    dispatches.some((d) => d.methodName === 'speak' && d.dispatchKind === 'virtual' && d.resolvedTarget.includes('Dog::speak')),
    'Virtual call a->speak() on Animal* -> Dog should resolve via virtual dispatch to Dog::speak'
  );
  assert.ok(
    dispatches.some((d) => d.methodName === 'info' && d.dispatchKind === 'static' && d.resolvedTarget.includes('Animal::info')),
    'Non-virtual call a->info() on Animal* should resolve via static dispatch to Animal::info'
  );

  const allVtableClasses = vtableHints.flatMap(
    (h) => (h.data?.classes as Array<{ name: string; vtableAddress: string }>) || []
  );
  const allVtableInstances = vtableHints.flatMap(
    (h) => (h.data?.instances as Array<{ label: string; staticType: string; dynamicType: string; vptr: string }>) || []
  );
  assert.ok(allVtableClasses.some((c) => c.name === 'Dog' && c.vtableAddress.startsWith('0x')), 'Dog vtable should have hex address');
  assert.ok(
    allVtableInstances.some((i) => i.staticType === 'Animal' && i.dynamicType === 'Dog' && i.vptr.startsWith('0x')),
    'Polymorphic instance should record staticType=Animal, dynamicType=Dog, and vptr'
  );

  // 4. Recursion Call Tree (C++)
  const recursionCode = [
    '#include <iostream>',
    'int fact(int n) {',
    '    if (n <= 1) return 1;',
    '    return n * fact(n - 1);',
    '}',
    'int main() {',
    '    int res = fact(4);',
    '    std::cout << res << std::endl;',
    '    return 0;',
    '}',
  ].join('\n');

  const recursionSession = traceCppProgram(recursionCode, 'cpp');
  const recursionHints = getHintsByCategory(recursionSession, 'recursion');
  assert.ok(recursionHints.length > 0, 'Should emit recursion structure hints');
  const lastRec = recursionHints[recursionHints.length - 1].data as {
    functionName: string;
    nodes: Array<{ functionName: string; depth: number; returnValue?: unknown; status: string }>;
  };
  assert.strictEqual(lastRec.functionName, 'fact');
  assert.ok(lastRec.nodes.length >= 4, 'fact(4) should create at least 4 call tree nodes');
  assert.ok(lastRec.nodes.some((n) => n.depth >= 3), 'fact(4) should reach recursion depth >= 3');
  assert.ok(
    recursionSession.stdout.includes('24'),
    `fact(4) stdout should include 24, got: ${recursionSession.stdout}`
  );

  // 5. Linked List, Tree, and Graph Extraction (C++)
  const linkedListCode = [
    'struct Node { int val; Node* next; };',
    'int main() {',
    '    Node* head = new Node();',
    '    head->val = 10;',
    '    Node* second = new Node();',
    '    second->val = 20;',
    '    head->next = second;',
    '    second->next = nullptr;',
    '    return 0;',
    '}',
  ].join('\n');
  const llSession = traceCppProgram(linkedListCode, 'cpp');
  const llHints = getHintsByCategory(llSession, 'linked_list');
  assert.ok(llHints.length > 0, 'Should extract linked_list structure hint from Node* next chain');
  const llLast = llHints[llHints.length - 1].data as { nodes: Array<{ value: unknown }>; hasCycle: boolean };
  assert.ok(llLast.nodes.length >= 2, 'Linked list should contain at least 2 nodes');
  assert.strictEqual(llLast.hasCycle, false, 'Acyclic linked list should report hasCycle=false');

  const treeCode = [
    'struct TreeNode { int val; TreeNode* left; TreeNode* right; };',
    'int main() {',
    '    TreeNode* root = new TreeNode();',
    '    root->val = 1;',
    '    TreeNode* l = new TreeNode();',
    '    l->val = 2;',
    '    TreeNode* r = new TreeNode();',
    '    r->val = 3;',
    '    root->left = l;',
    '    root->right = r;',
    '    return 0;',
    '}',
  ].join('\n');
  const treeSession = traceCppProgram(treeCode, 'cpp');
  const treeHints = getHintsByCategory(treeSession, 'tree');
  assert.ok(treeHints.length > 0, 'Should extract tree structure hint from TreeNode left/right pointers');
  const treeLast = treeHints[treeHints.length - 1].data as { nodes: Array<{ value: unknown }> };
  assert.ok(treeLast.nodes.length >= 3, 'Binary tree should contain 3 nodes');

  const graphCode = [
    'int main() {',
    '    int adj[3][3] = { {0, 1, 1}, {1, 0, 0}, {1, 0, 0} };',
    '    return 0;',
    '}',
  ].join('\n');
  const graphSession = traceCppProgram(graphCode, 'cpp');
  const graphHints = getHintsByCategory(graphSession, 'graph');
  assert.ok(graphHints.length > 0, 'Should extract graph structure hint from adjacency matrix');
  const graphLast = graphHints[graphHints.length - 1].data as { nodes: Array<unknown>; edges: Array<unknown> };
  assert.strictEqual(graphLast.nodes.length, 3, 'Adjacency matrix 3x3 should yield 3 graph nodes');
  assert.ok(graphLast.edges.length >= 2, 'Adjacency matrix should yield graph edges');

  // 6. SQL PK/FK ER Diagram + JOIN Row Matching (Async + Sync)
  const sqlCode = [
    'CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL);',
    'CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER, total REAL, FOREIGN KEY (user_id) REFERENCES users(id));',
    "INSERT INTO users (id, name) VALUES (1, 'Alice'), (2, 'Bob'), (3, 'Charlie');",
    'INSERT INTO orders (id, user_id, total) VALUES (101, 1, 49.5), (102, 1, 19.0), (103, 2, 75.0);',
    'SELECT users.name, orders.id, orders.total FROM users LEFT JOIN orders ON users.id = orders.user_id;',
  ].join('\n');

  const sqlSyncSession = traceSqlProgramSync(sqlCode);
  const sqlAsyncSession = await traceSqlProgram(sqlCode);

  for (const [label, sqlSession] of [
    ['sync', sqlSyncSession],
    ['async', sqlAsyncSession],
  ] as const) {
    assert.strictEqual(sqlSession.status, 'success', `SQL ${label} trace should succeed`);
    const erHints = sqlSession.events
      .map((e) => e.structureHint)
      .filter((h): h is NonNullable<typeof h> => !!h && h.category === 'er_diagram');
    assert.ok(erHints.length > 0, `SQL ${label} should emit er_diagram hints`);

    const lastEr = erHints[erHints.length - 1].data as {
      tables: Array<{ name: string; rowCount: number; columns: Array<{ name: string; isPrimaryKey: boolean; isForeignKey: boolean }> }>;
      relationships: Array<{ fromTable: string; fromColumn: string; toTable: string; toColumn: string; inferred: boolean }>;
    };
    assert.strictEqual(lastEr.tables.length, 2, `SQL ${label} ER diagram should have 2 tables`);
    assert.ok(
      lastEr.relationships.some(
        (r) => r.fromTable === 'orders' && r.fromColumn === 'user_id' && r.toTable === 'users' && r.toColumn === 'id' && r.inferred === false
      ),
      `SQL ${label} ER diagram should capture explicit FOREIGN KEY orders.user_id -> users.id`
    );

    const joinHints = sqlSession.events
      .map((e) => e.structureHint)
      .filter((h): h is NonNullable<typeof h> => !!h && h.category === 'sql_join');
    assert.ok(joinHints.length > 0, `SQL ${label} should emit sql_join hints`);
    const lastJoin = joinHints[joinHints.length - 1].data as {
      joinType: string;
      matchedCount: number;
      nullPaddedCount: number;
      resultRows: Array<Record<string, unknown>>;
    };
    assert.strictEqual(lastJoin.joinType, 'LEFT', `SQL ${label} should record LEFT JOIN`);
    assert.strictEqual(lastJoin.matchedCount, 3, `SQL ${label} LEFT JOIN should have 3 matched rows`);
    assert.strictEqual(lastJoin.nullPaddedCount, 1, `SQL ${label} LEFT JOIN should have 1 NULL-padded row (Charlie)`);
    assert.strictEqual(lastJoin.resultRows.length, 4, `SQL ${label} LEFT JOIN should return 4 total rows`);
  }

  // Inferred *_id FK test
  const inferredFkSql = [
    'CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);',
    'CREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER, title TEXT);',
    "INSERT INTO authors VALUES (1, 'Ada');",
    "INSERT INTO books VALUES (10, 1, 'Notes');",
    'SELECT authors.name, books.title FROM authors INNER JOIN books ON authors.id = books.author_id;',
  ].join('\n');
  const inferredSession = traceSqlProgramSync(inferredFkSql);
  const inferredEr = inferredSession.events
    .map((e) => e.structureHint)
    .filter((h): h is NonNullable<typeof h> => !!h && h.category === 'er_diagram')
    .pop();
  assert.ok(inferredEr, 'Should emit er_diagram for inferred FK schema');
  const inferredRels = (inferredEr!.data as { relationships: Array<{ fromTable: string; toTable: string; inferred: boolean }> }).relationships;
  assert.ok(
    inferredRels.some((r) => r.fromTable === 'books' && r.toTable === 'authors' && r.inferred === true),
    'Should infer books.author_id -> authors.id when explicit FOREIGN KEY is omitted'
  );

  // 7. Zero-emoji TC4.1 check across all visualization engine & UI files
  const root = process.cwd();
  const checkedFiles = [
    'src/lib/visualization/types.ts',
    'src/lib/visualization/cpp-tracer.ts',
    'src/lib/visualization/adapters/cpp-adapter.ts',
    'src/lib/visualization/sql-visualizer.ts',
    'src/lib/visualization/adapters/sql-adapter.ts',
    'src/lib/visualization/adapters/index.ts',
    'src/lib/visualization/registry.ts',
    'src/components/visualization/StructureRenderer.tsx',
    'src/components/visualization/CodeVisualizationWorkspace.tsx',
    'src/app/ide/page.tsx',
    'tests/visualizer-engines.test.ts',
  ];
  for (const rel of checkedFiles) {
    const violations = detectEmojisInText(fs.readFileSync(path.join(root, rel), 'utf8'), rel);
    assert.strictEqual(violations.length, 0, `${rel} must contain zero emojis (TC4.1)`);
  }

  console.log('All Visualizer Engines tests passed!');
}

runVisualizerEngineTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
