import fs from 'node:fs';
import path from 'node:path';
import { balanceCodeFences } from './ingest-courses.mjs';
import {
  balanceQuestionOptions,
  cleanCourseTitles,
  parseRstToMarkdown,
  sanitizeEducationalProse,
  takeUniqueCourseQuestions,
} from './parsers.mjs';
import { DSA_EXAM_QUESTIONS, PYCORE_EXAM_QUESTIONS } from './question-banks-cs.mjs';

const OUT_DIR = path.resolve('public/courses');
const TMP_DIR = path.resolve('.tmp-curricula');
const CONTENT_DIR = path.resolve('scripts/content');

function selectByIndices(bank, indices) {
  return indices.map((i) => balanceQuestionOptions(bank[i], i + 11)).filter(Boolean);
}

function remainingByIndices(bank, usedSets) {
  const used = new Set(usedSets.flat());
  return bank
    .map((q, idx) => ({ q, idx }))
    .filter(({ idx }) => !used.has(idx))
    .map(({ q, idx }) => balanceQuestionOptions(q, idx + 29));
}

function readAuthorMd(filename) {
  const raw = fs.readFileSync(path.join(CONTENT_DIR, filename), 'utf8');
  return balanceCodeFences(sanitizeEducationalProse(raw.trim())).trim();
}

function readJsAlgoDoc(relPath) {
  const rawPath = path.join(TMP_DIR, 'js-algorithms', relPath, 'README.md');
  let raw = fs.readFileSync(rawPath, 'utf8').replace(/\r\n/g, '\n');
  const firstHeading = raw.search(/^#\s+/m);
  if (firstHeading > 0) {
    raw = raw.slice(firstHeading);
  }
  // Clean relative image/file badges, translation banners, HTML sub/sup/entity tags, angle-bracket URLs & sibling repo links
  raw = raw
    .replace(/\n?[ \t]*[_*]*Read this in other languages:?[_*]*[ \t]*\n(?:[ \t]*[^\n]+\n)*/gi, '\n')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\(<(https?:\/\/[^)>]+)>\)/gi, '[$1]($2)')
    .replace(/\[([^\]]+)\]\((?!https?:\/\/|#|mailto:)[^)]+\)/gi, '**$1**')
    .replace(/<sub>([\s\S]*?)<\/sub>/gi, '_($1)')
    .replace(/<sup>([\s\S]*?)<\/sup>/gi, '^($1)')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&times;/gi, 'x');
  return balanceCodeFences(sanitizeEducationalProse(raw)).trim();
}

function combineJsAlgoDocs(titlePrefix, specs, deepAppendix = '') {
  const chunks = [`# ${titlePrefix}`];
  for (const [subTitle, relPath] of specs) {
    const body = readJsAlgoDoc(relPath).replace(/^#\s+[^\r\n]+\r?\n?/, '').trim();
    chunks.push(`## ${subTitle}\n\n${body}`);
  }
  if (deepAppendix.trim()) {
    chunks.push(deepAppendix.trim());
  }
  return balanceCodeFences(sanitizeEducationalProse(chunks.join('\n\n'))).trim();
}

function readCpythonDoc(relPath) {
  const full = path.join(TMP_DIR, 'cpython-docs', relPath);
  const raw = fs.readFileSync(full, 'utf8');
  return balanceCodeFences(parseRstToMarkdown(raw)).trim();
}

/**
 * Splits a parsed Markdown document cleanly at the first heading matching `headingRegex`
 * OUTSIDE fenced code blocks, returning `[part1, part2]`.
 */
function splitMarkdownOutsideFences(md, headingRegex, part2Prefix = '') {
  const lines = md.split('\n');
  let inFence = false;
  let splitIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && /^#{1,3}\s+/.test(lines[i]) && headingRegex.test(lines[i])) {
      splitIdx = i;
      break;
    }
  }
  if (splitIdx <= 0) {
    throw new Error(`Could not find split heading ${headingRegex} in CPython document`);
  }
  const part1 = balanceCodeFences(lines.slice(0, splitIdx).join('\n').trim());
  const rawPart2 = lines.slice(splitIdx).join('\n').trim();
  const part2 = balanceCodeFences(part2Prefix ? `${part2Prefix}\n\n${rawPart2}` : rawPart2);
  return [part1, part2];
}

// =========================================================================
// BUILD COURSE 1: PYTHON DATA STRUCTURES & ALGORITHMS (9 MODULES, 18 NOTES)
// =========================================================================
function buildPythonDsaCourse() {
  const seenPrompts = new Set();

  // 8 Module Quizzes * 12Q = 96Q; Midterm = 20Q; Final = 30Q -> 146 unique Qs out of 175 pool!
  const dsaQuizMap = {
    m1: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 92, 120],
    m2: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 129, 130],
    m3: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 137, 138],
    m4sort: [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 99, 118],
    m5tree: [40, 41, 42, 47, 49, 102, 103, 121, 131, 136, 140, 141],
    m6heap: [43, 44, 45, 46, 48, 55, 93, 95, 96, 108, 122, 124],
    m7graph: [50, 51, 52, 53, 54, 56, 57, 58, 59, 100, 101, 122],
    m8dp: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 104, 105],
  };
  // Deduplicate indices cleanly if any accidental repeat appeared in arrays above:
  const usedOnce = new Set();
  for (const key of Object.keys(dsaQuizMap)) {
    const clean = [];
    for (const idx of dsaQuizMap[key]) {
      if (!usedOnce.has(idx)) {
        usedOnce.add(idx);
        clean.push(idx);
      }
    }
    while (clean.length < 12) {
      let next = 0;
      while (usedOnce.has(next)) next++;
      usedOnce.add(next);
      clean.push(next);
    }
    dsaQuizMap[key] = clean;
  }

  const dsaExamPool = remainingByIndices(DSA_EXAM_QUESTIONS, Object.values(dsaQuizMap));
  const examCursor = { idx: 0 };

  const pyM1HashExt = combineJsAlgoDocs(
    'Hash Tables, Polynomial Rolling Hashes & Bloom Probabilistic Sets',
    [
      ['Hash Tables & Load-Factor Bucketing', 'src/data-structures/hash-table'],
      ['Polynomial Rolling Fingerprints', 'src/algorithms/cryptography/polynomial-hash'],
      ['Bloom Filter Space-Time Tradeoffs', 'src/data-structures/bloom-filter'],
    ],
    `## Collision Resolution & CPython Open Addressing Deep Reference

When \`h(key) % capacity\` collides, open-addressed probes MUST leave **\`TOMBSTONE\` sentinels** upon deletion so lookups probing forward past deleted slots do NOT falsely terminate on empty slots!

\`\`\`python
class OpenAddressMap:
    _EMPTY = object()
    _TOMB = object()

    def __init__(self, cap: int = 8):
        self.keys = [self._EMPTY] * cap
        self.vals: list[int] = [0] * cap
        self.count = 0

    def _rehash(self) -> None:
        old_k, old_v = self.keys, self.vals
        cap = len(old_k) * 2
        self.keys = [self._EMPTY] * cap
        self.vals = [0] * cap
        self.count = 0
        for k, v in zip(old_k, old_v):
            if k is not self._EMPTY and k is not self._TOMB:
                self.put(k, v)

    def put(self, key: str, val: int) -> None:
        if (self.count + 1) * 3 >= len(self.keys) * 2:  # CPython <= 2/3 load threshold!
            self._rehash()
        idx = hash(key) % len(self.keys)
        tomb = -1
        while self.keys[idx] is not self._EMPTY:
            if self.keys[idx] == key:
                self.vals[idx] = val
                return
            if self.keys[idx] is self._TOMB and tomb == -1:
                tomb = idx
            idx = (idx + 1) % len(self.keys)
        slot = tomb if tomb != -1 else idx
        self.keys[slot] = key
        self.vals[slot] = val
        self.count += 1

    def get(self, key: str) -> int | None:
        idx = hash(key) % len(self.keys)
        steps = 0
        while self.keys[idx] is not self._EMPTY and steps < len(self.keys):
            if self.keys[idx] is not self._TOMB and self.keys[idx] == key:
                return self.vals[idx]
            idx = (idx + 1) % len(self.keys)
            steps += 1
        return None
\`\`\``
  );

  const m2LinkedQueue = combineJsAlgoDocs(
    'Linked Lists, Stacks, Deques & LRU Eviction Reference',
    [
      ['Singly Linked Lists', 'src/data-structures/linked-list'],
      ['Doubly Linked Lists', 'src/data-structures/doubly-linked-list'],
      ['LIFO Stacks & Valid Parentheses', 'src/algorithms/stack/valid-parentheses'],
      ['FIFO Queues & Deques', 'src/data-structures/queue'],
      ['LRU Cache Architecture (Hash Map + Doubly Linked List)', 'src/data-structures/lru-cache'],
    ],
    `## Linked List Cycle Detection & Pointer Reversal Patterns

Always guard pointer manipulations with explicit dummy sentinel nodes (\`dummy = ListNode(0, head)\`) and remember Floyd Tortoise-and-Hare locates cycle entry nodes strictly in \`O(1)\` auxiliary RAM by resetting one walker to \`head\` after inside-loop collision.`
  );

  const m3BitsSearch = combineJsAlgoDocs(
    'Sublinear Search, Bitwise Operations, Binary Floating Point & Trapping Rain Water',
    [
      ['Binary Search Bounds', 'src/algorithms/search/binary-search'],
      ['Jump Search & Sqrt Block Proofs', 'src/algorithms/search/jump-search'],
      ['Interpolation Search on Uniform Arrays', 'src/algorithms/search/interpolation-search'],
      ['Trapping Rain Water Two-Pointer Bounds', 'src/algorithms/uncategorized/rain-terraces'],
      ['Bitwise Manipulation Identities', 'src/algorithms/math/bits'],
    ],
    `## Bitwise Identities Every Systems & DSA Exam Tests

| Bit Trick | Meaning | Algorithmic Use Case |
| :--- | :--- | :--- |
| \`x & (x - 1)\` | Clears lowest set \`1\` bit | Power-of-two test \`x > 0 and (x & (x - 1)) == 0\`, Kernighan popcount loop |
| \`x & (-x)\` | Isolates ONLY lowest set \`1\` bit (LSB) | **Fenwick Tree (BIT)** jump offsets \`idx += idx & -idx\` |
| \`x ^ x == 0\` | Self-inverse XOR cancellation | Finding sole non-paired integer / missing \`[0..n]\` element in \`O(1)\` space! |
| \`mask \| (1 << k)\` | Sets bit \`k\` cleanly inside DP states | **Bitmask DP** visited subsets up to \`N <= 20\` |`
  );

  const m4SortingMath = combineJsAlgoDocs(
    'Comparison/Linear Sorts & Mathematical Algorithms (Euclid, Primes, Fast Powering)',
    [
      ['Merge Sort (Stable Divide & Conquer)', 'src/algorithms/sorting/merge-sort'],
      ['Quicksort (In-Place Partitioning)', 'src/algorithms/sorting/quick-sort'],
      ['Heap Sort (O(1) Space Comparison Sort)', 'src/algorithms/sorting/heap-sort'],
      ['Counting Sort & Radix Sort (Linear Digits)', 'src/algorithms/sorting/radix-sort'],
      ['Euclidean GCD & Extended Algorithm', 'src/algorithms/math/euclidean-algorithm'],
      ['Sieve of Eratosthenes & Primes', 'src/algorithms/math/sieve-of-eratosthenes'],
      ['Fast Modular Exponentiation (Binary Squaring)', 'src/algorithms/math/fast-powering'],
    ],
    `## Complexity Verification Across Sorting & Number Theory Modules

- Starting inner composite marking strictly at \`p * p\` keeps Sieve of Eratosthenes at \`O(n log log n)\` via harmonic prime reciprocal convergence.
- Computing \`(base ** exp) % mod\` iteratively by binary halving computes modular inverses (\`pow(a, P - 2, P)\` via Fermat Little Theorem for prime \`P\`) in ~60 multiplications even at \`exp = 10^18\`!`
  );

  const m4MathFloat = combineJsAlgoDocs(
    'Numerical & Algebraic Algorithms: IEEE-754 Floats, Matrices, Horner & Complex Arithmetic',
    [
      ['IEEE-754 Binary Floating-Point Encoding', 'src/algorithms/math/binary-floating-point'],
      ['Horner Polynomial Evaluation & Combinatorial Pascals', 'src/algorithms/math/horner-method'],
      ['Matrix Operations & Linear Algebra Transformations', 'src/algorithms/math/matrix'],
      ['Complex Arithmetic & Roots', 'src/algorithms/math/complex-number'],
    ]
  );

  const m5TreesBalanced = combineJsAlgoDocs(
    'Balanced Trees (BST, AVL, Red-Black), Segment Trees & Tree Combinatorics',
    [
      ['Binary Search Tree (BST)', 'src/data-structures/tree/binary-search-tree'],
      ['AVL Tree Balance Factors & Rotations', 'src/data-structures/tree/avl-tree'],
      ['Red-Black Tree Black-Height Invariants', 'src/data-structures/tree/red-black-tree'],
      ['Segment Tree Range Queries & Point Updates', 'src/data-structures/tree/segment-tree'],
    ],
    `## Rotations Reference: Single (LL/RR) vs Double (LR/RL) Rebalancing

Whenever inserting into an AVL subtree stretches \`balance_factor = height(left) - height(right)\` to \`+2\` or \`-2\`:
1. **Left-Left (\`BF = +2\`, \`left.BF >= 0\`)**: Perform single **Right Rotation** lifting left child cleanly.
2. **Right-Right (\`BF = -2\`, \`right.BF <= 0\`)**: Perform single **Left Rotation** lifting right child cleanly.
3. **Left-Right Zig-Zag (\`BF = +2\`, \`left.BF < 0\`)**: Rotate **left subtree Left**, then rotate **root Right**!
4. **Right-Left Zig-Zag (\`BF = -2\`, \`right.BF > 0\`)**: Rotate **right subtree Right**, then rotate **root Left**!`
  );

  const m6HeapsMathRand = combineJsAlgoDocs(
    'Heaps, Tries, Disjoint Sets, Weighted Sampling & Signal Transforms',
    [
      ['Binary Heaps & Priority Queues', 'src/data-structures/heap'],
      ['Tries (Prefix Trees)', 'src/data-structures/trie'],
      ['Disjoint Set Union (Union-Find)', 'src/data-structures/disjoint-set'],
      ['Weighted Random Sampling (Prefix Search)', 'src/algorithms/statistics/weighted-random'],
      ['Fast Fourier Transform (Polynomial Convolution)', 'src/algorithms/math/fourier-transform'],
    ],
    `## Bitwise XOR Trie & Prefix Sum + Binary Search Weighted Sampling

Remember how **Weighted Random Choice** executes cleanly in \`O(log n)\` per sample after \`O(n)\` prefix accumulation: precompute ascending prefix totals \`prefs\`, generate \`u = random.uniform(0, prefs[-1])\`, and run \`bisect.bisect_left(prefs, u)\` cleanly without rebuilding giant frequency arrays!`
  );

  const m7GraphsAll = combineJsAlgoDocs(
    'Shortest Paths, MST, Cycles, Topological Sort, SCCs & Bridges Reference',
    [
      ['Dijkstra Shortest Path', 'src/algorithms/graph/dijkstra'],
      ['Bellman-Ford & Negative Cycle Check', 'src/algorithms/graph/bellman-ford'],
      ['Floyd-Warshall All-Pairs Shortest Path', 'src/algorithms/graph/floyd-warshall'],
      ['Topological Sorting', 'src/algorithms/graph/topological-sorting'],
      ['Kruskal Minimum Spanning Tree', 'src/algorithms/graph/kruskal'],
      ['Prim Minimum Spanning Tree', 'src/algorithms/graph/prim'],
      ['Directed Cycle Detection & Eulerian Trails', 'src/algorithms/graph/detect-cycle'],
      ['Strongly Connected Components & Bridges', 'src/algorithms/graph/strongly-connected-components'],
      ['Graph Bridges & Cut Vertices', 'src/algorithms/graph/bridges'],
    ],
    `## Reference Python Implementations: Kruskal MST & Floyd-Warshall APSP

\`\`\`python
def kruskal_mst(n: int, edges: list[tuple[int, int, int]]) -> int:
    parent = list(range(n))
    rank = [0] * n
    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    total = used = 0
    for w, u, v in sorted(edges):
        ru, rv = find(u), find(v)
        if ru != rv:
            if rank[ru] < rank[rv]:
                ru, rv = rv, ru
            parent[rv] = ru
            if rank[ru] == rank[rv]:
                rank[ru] += 1
            total += w
            used += 1
            if used == n - 1:
                break
    return total

def floyd_warshall(n: int, edges: list[tuple[int, int, int]]) -> list[list[float]]:
    INF = float("inf")
    dist = [[0.0 if i == j else INF for j in range(n)] for i in range(n)]
    for u, v, w in edges:
        dist[u][v] = min(dist[u][v], float(w))
    for k in range(n):
        for i in range(n):
            if dist[i][k] == INF:
                continue
            for j in range(n):
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]
    return dist
\`\`\``
  );

  const m8DpStringsRef = combineJsAlgoDocs(
    'Knapsack, LCS, LIS, Edit Distance, KMP, Z-Algo, Rabin-Karp & Backtracking',
    [
      ['0/1 & Unbounded Knapsack Problem', 'src/algorithms/sets/knapsack-problem'],
      ['Longest Common Subsequence (LCS)', 'src/algorithms/sets/longest-common-subsequence'],
      ['Longest Increasing Subsequence (LIS)', 'src/algorithms/sets/longest-increasing-subsequence'],
      ['Levenshtein Edit Distance', 'src/algorithms/string/levenshtein-distance'],
      ['Knuth-Morris-Pratt (KMP) Pattern Search', 'src/algorithms/string/knuth-morris-pratt'],
      ['Z-Algorithm Linear Substring Search', 'src/algorithms/string/z-algorithm'],
      ['Rabin-Karp Rolling Hash Matching', 'src/algorithms/string/rabin-karp'],
      ['Backtracking State Search (N-Queens)', 'src/algorithms/uncategorized/n-queens'],
    ]
  );

  const m8SeamCarving = combineJsAlgoDocs(
    '2D Dynamic Programming Deep Case Study: Content-Aware Seam Carving',
    [['Seam Carving Energy Matrix & Minimum-Cost DP Seam Discovery', 'src/algorithms/image-processing/seam-carving']],
    `## Why Seam Carving Synthesizes Graphs, Greedy Failure & 2D DP Cleanly

Resizing photos naively crops edges or squishes foreground subjects uniformly. **Content-aware Seam Carving** models pixel gradients as edge weights, runs **2D DAG Dynamic Programming** downward \`dp[r][c] = energy[r][c] + min(dp[r-1][c-1], dp[r-1][c], dp[r-1][c+1])\`, backtracks parent links upward to carve the least noticeable connected seam, and proves why locally greedy row choices miss globally optimal zigzag paths!`
  );

  const modules = [
    {
      id: 'py-m1',
      title: 'Asymptotics, RAM Model & Hash Tables',
      summary: 'Hardware cache lines, formal Big-O/Omega/Theta proofs, silent O(n^2) traps, and open-addressed hash mechanics.',
      items: [
        { id: 'py-m1-notes', type: 'notes', title: 'RAM Model, Asymptotic Proofs & CPython Hash Lookup', readMins: 22, markdown: readAuthorMd('dsa-m1.md') },
        { id: 'py-m1b-notes', type: 'notes', title: 'Hash Collisions, Rolling Hashes & Bloom Filters', readMins: 20, markdown: pyM1HashExt },
        {
          id: 'py-m1-quiz',
          type: 'quiz',
          title: 'Asymptotics, Cache & Hash Internals Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m1), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m1-lab',
          type: 'lab',
          title: 'Lab 1: Two Sum With O(1) Hash Map',
          estimatedMins: 20,
          language: 'python',
          ideProblemId: 'two-sum',
          objective: 'Given integer list `nums` and `target`, find indices `[i, j]` (`i < j`) summing to `target` in O(n) time.',
          steps: ['Create `seen = {}` mapping value -> index.', 'Compute `diff = target - num` per element and check membership first.', 'Return `[seen[diff], i]` when found; otherwise store `seen[num] = i`.'],
          hints: ['Check `if diff in seen:` strictly BEFORE storing `seen[num] = i`.'],
          solutionTakeaway: 'Complement hashing collapses O(n^2) nested loops into O(n) single-pass lookup.',
          starterCode: `import sys\n\ndef two_sum(nums, target):\n    # TODO: use a dict for O(n) complement lookup\n    pass\n\nif __name__ == "__main__":\n    data = sys.stdin.read().strip().splitlines()\n    if len(data) >= 2:\n        nums = list(map(int, data[0].split()))\n        target = int(data[1].strip())\n        res = two_sum(nums, target)\n        print(f"[{res[0]}, {res[1]}]" if res else "[]")\n`,
        },
      ],
    },
    {
      id: 'py-m2',
      title: 'Linked Lists, Stacks, Deques & Monotonic Structures',
      summary: 'LIFO/FIFO mechanics, monotonic stack histogram proofs, Floyd cycle entrance derivation, and O(1) LRU design.',
      items: [
        { id: 'py-m2-notes', type: 'notes', title: 'Monotonic Stacks, Sliding Deques, Floyd Proofs & LRU', readMins: 20, markdown: readAuthorMd('dsa-m2.md') },
        { id: 'py-m2b-notes', type: 'notes', title: 'Linked Lists, Queues & LRU Cache Reference', readMins: 22, markdown: m2LinkedQueue },
        {
          id: 'py-m2-quiz',
          type: 'quiz',
          title: 'Linked Lists, Monotonic Stacks & Deques Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m2-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m2), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m2-lab',
          type: 'lab',
          title: 'Lab 2: Valid Parentheses With Stack Validation',
          estimatedMins: 20,
          language: 'python',
          ideProblemId: 'valid-parentheses',
          objective: 'Validate nested `()[]{}` strings using LIFO stack matching.',
          steps: ['Map closers to openers.', 'Verify non-empty matching top when popping on closers.', 'Confirm `len(stack) == 0` at end.'],
          hints: ['Use `if not stack or stack.pop() != pairs[ch]: return False`.'],
          solutionTakeaway: 'Explicit stack invariant handles arbitrary nesting depth cleanly in O(n).',
          starterCode: `import sys\n\ndef is_valid(s: str) -> bool:\n    # TODO: use a LIFO stack and closing-to-opening dictionary\n    return False\n\nif __name__ == "__main__":\n    s = sys.stdin.read().strip()\n    print("true" if is_valid(s) else "false")\n`,
        },
      ],
    },
    {
      id: 'py-m3',
      title: 'Two Pointers, Sliding Window, Bits & Binary Search',
      summary: 'Converging elimination proofs, sliding window invariants, half-open binary search & bitwise tricks.',
      items: [
        { id: 'py-m3-notes', type: 'notes', title: 'Windows, Two Pointers & Parametric Binary Search', readMins: 18, markdown: readAuthorMd('dsa-m3.md') },
        { id: 'py-m3b-notes', type: 'notes', title: 'Sublinear Search, Bitwise Masks & Two-Pointer Water', readMins: 25, markdown: m3BitsSearch },
        {
          id: 'py-m3-quiz',
          type: 'quiz',
          title: 'Windows, Two Pointers & Binary Search Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m3-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m3), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m3-lab',
          type: 'lab',
          title: 'Lab 3: Maximum Window Sum of Size K',
          estimatedMins: 18,
          language: 'python',
          objective: 'Compute maximum contiguous sum of length `k` in O(n) time.',
          steps: ['Sum first `k` elements.', 'Slide `i` from `k` to `len(nums) - 1`, adding `nums[i]` and subtracting `nums[i - k]`.', 'Track global maximum cleanly.'],
          hints: ['Start `cur = sum(nums[:k]); best = cur`.'],
          solutionTakeaway: 'Sliding accumulators run in O(n) independent of `k`.',
          starterCode: `import sys\n\ndef max_subarray_k(nums: list[int], k: int) -> int:\n    # TODO: compute max contiguous window sum of size k in O(n)\n    return 0\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        nums = [int(x) for x in lines[0].split()]\n        k = int(lines[1])\n        print(max_subarray_k(nums, k))`,
          testCases: [
            { id: 'py-m3-tc1', input: '2 1 5 1 3 2\n3', expectedStdout: '9' },
            { id: 'py-m3-tc2', input: '-4 -1 8 3 -2 6\n2', expectedStdout: '11' },
          ],
        },
      ],
    },
    {
      id: 'py-m4-sorting',
      title: 'Divide & Conquer, Master Theorem, Sorting & Number Theory',
      summary: 'Master Theorem cases, potential amortized analysis, decision-tree lower bounds, Timsort & linear digit sorts.',
      items: [
        { id: 'py-m4-sort-a', type: 'notes', title: 'Master Theorem, Amortized Proofs & Comparison Bounds', readMins: 20, markdown: readAuthorMd('dsa-m4.md') },
        { id: 'py-m4-sort-b', type: 'notes', title: 'Sorting Implementations, Euclid GCD, Sieve & Fast Powering', readMins: 26, markdown: m4SortingMath },
        { id: 'py-m4-sort-c', type: 'notes', title: 'Numerical & Matrix Algorithms: IEEE-754 Floats, Horner & Linear Transforms', readMins: 24, markdown: m4MathFloat },
        {
          id: 'py-m4-sort-quiz',
          type: 'quiz',
          title: 'Recurrences, Stability & Sorting Lower Bounds Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m4s-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m4sort), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m4-sort-lab',
          type: 'lab',
          title: 'Lab 4: Merge Overlapping Intervals in O(n log n)',
          estimatedMins: 18,
          language: 'python',
          objective: 'Read `n` followed by `n` lines of `[start end]` pairs; sort ascending by start coordinate and merge all touching/overlapping intervals, printing `start end` one per line.',
          steps: ['Sort parsed `(start, end)` tuples ascending.', 'Seed `merged = [intervals[0]]` and compare `s <= merged[-1][1]`.', 'Extend end via `max(merged[-1][1], e)` or append disjoint interval cleanly.'],
          hints: ['Touching endpoints like `[1, 4]` and `[4, 6]` overlap (`s <= prev_end`), merging into `[1, 6]`.'],
          solutionTakeaway: 'Sorting interval starts guarantees single-pass linear sweep merging without pairwise scans.',
          starterCode: `import sys\n\ndef merge_intervals(intervals: list[tuple[int, int]]) -> list[tuple[int, int]]:\n    # TODO: sort by start and merge overlapping/touching intervals\n    return []\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if lines:\n        n = int(lines[0])\n        ivs = [tuple(map(int, lines[1 + i].split())) for i in range(n)]\n        for s, e in merge_intervals(ivs):\n            print(f"{s} {e}")`,
          testCases: [
            { id: 'py-m4s-tc1', input: '4\n1 3\n2 6\n8 10\n15 18', expectedStdout: '1 6\n8 10\n15 18' },
            { id: 'py-m4s-tc2', input: '3\n6 8\n1 4\n4 5', expectedStdout: '1 5\n6 8' },
          ],
        },
      ],
    },
    {
      id: 'py-m4',
      title: 'Trees, Self-Balancing BSTs (AVL/Red-Black) & Midterm',
      summary: 'Tree traversals, global BST bounds, two-child deletion, AVL/RB rotations, Segment Trees & Midterm Checkpoint.',
      items: [
        { id: 'py-m4-notes', type: 'notes', title: 'Tree Traversals, Global BST Proofs, LCA & Morris O(1)', readMins: 22, markdown: readAuthorMd('dsa-m5.md') },
        { id: 'py-m5b-notes', type: 'notes', title: 'Balanced Trees: BST, AVL, Red-Black & Segment Trees', readMins: 22, markdown: m5TreesBalanced },
        {
          id: 'py-m4-quiz',
          type: 'quiz',
          title: 'Trees, BST Validation & AVL/Red-Black Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m4t-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m5tree), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m1-exam',
          type: 'exam',
          title: 'Midterm Checkpoint Exam: Foundations, Sorting & Balanced Trees',
          durationMins: 30,
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-mid', [], examCursor, 20, dsaExamPool, seenPrompts),
        },
      ],
    },
    {
      id: 'py-m6-heaps',
      title: 'Heaps, Fenwick/Segment Trees, Tries & Union-Find',
      summary: 'Floyd O(n) heapify convergence proof, Fenwick LSB bits, lazy Segment Trees, path-compressed DSU & FFT/Tries.',
      items: [
        { id: 'py-m6a-notes', type: 'notes', title: 'Heaps, Fenwick BIT, Lazy Segment Trees & Union-Find', readMins: 22, markdown: readAuthorMd('dsa-m6.md') },
        { id: 'py-m6b-notes', type: 'notes', title: 'Heaps, Tries, DSU, Weighted Sampling & FFT Reference', readMins: 28, markdown: m6HeapsMathRand },
        {
          id: 'py-m6-quiz',
          type: 'quiz',
          title: 'Heaps, Range Trees, Tries & Union-Find Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m6-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m6heap), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m6-lab',
          type: 'lab',
          title: 'Lab 5: Top-K Largest Elements Using Bounded Min-Heap',
          estimatedMins: 18,
          language: 'python',
          objective: 'Read integers on line 1 and `k` on line 2; use a `k`-sized `heapq` min-heap (`O(n log k)`) and print the `k` largest numbers descending separated by space.',
          steps: ['Push each integer onto `min_heap` using `heapq.heappush`.', 'Whenever `len(min_heap) > k`, evict `heapq.heappop(min_heap)`.', 'Sort remaining `k` items descending (`sorted(min_heap, reverse=True)`) and print space-joined strings.'],
          hints: ['Evicting the minimum whenever heap exceeds size `k` leaves strictly the largest `k` integers!'],
          solutionTakeaway: 'Min-heap eviction solves streaming Top-K cleanly in O(n log k) time and O(k) memory.',
          starterCode: `import heapq\nimport sys\n\ndef top_k(nums: list[int], k: int) -> list[int]:\n    # TODO: maintain a size-k min-heap and return descending top k values\n    return []\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        nums = [int(x) for x in lines[0].split()]\n        k = int(lines[1])\n        print(" ".join(map(str, top_k(nums, k))))`,
          testCases: [
            { id: 'py-m6-tc1', input: '14 3 99 27 45 8\n3', expectedStdout: '99 45 27' },
            { id: 'py-m6-tc2', input: '-5 -1 -10 2\n2', expectedStdout: '2 -1' },
          ],
        },
      ],
    },
    {
      id: 'py-m7-graphs',
      title: 'Graphs, Topological Sort, Shortest Paths & MST',
      summary: 'Enqueue-time BFS invariants, 3-color cycle detection, Tarjan SCC/Bridges, Dijkstra/Bellman-Ford/Johnson & MSTs.',
      items: [
        { id: 'py-m7a-notes', type: 'notes', title: 'Graph Discovery, Tarjan SCC/Bridges, Shortest Paths & MST', readMins: 22, markdown: readAuthorMd('dsa-m7.md') },
        { id: 'py-m7b-notes', type: 'notes', title: 'Complete Graph Reference: Shortest Paths, MST & Cycles', readMins: 32, markdown: m7GraphsAll },
        {
          id: 'py-m7-quiz',
          type: 'quiz',
          title: 'Graphs, DAGs, Shortest Paths & MST Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m7-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m7graph), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m4-lab',
          type: 'lab',
          title: 'Lab 6: Graph Shortest Unweighted Path (BFS)',
          estimatedMins: 20,
          language: 'python',
          objective: 'Read `n m`, undirected edges, and query `start target`; print shortest edge hops or `-1`.',
          steps: ['Handle `start == target` -> `0`.', 'Build adjacency lists of length `n`.', 'Explore via `deque([(start, 0)])` marking `seen` on enqueue.'],
          hints: ['Check `if nxt == target: return dist + 1` as soon as discovered.'],
          solutionTakeaway: 'BFS discovers shortest unweighted paths in O(V + E).',
          starterCode: `from collections import deque\nimport sys\n\ndef bfs_distance(n: int, edges: list[tuple[int, int]], start: int, target: int) -> int:\n    # TODO: build adjacency list and return shortest unweighted hop count or -1\n    return -1\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if lines:\n        n, m = map(int, lines[0].split())\n        edges = [tuple(map(int, lines[1 + i].split())) for i in range(m)]\n        s, t = map(int, lines[1 + m].split())\n        print(bfs_distance(n, edges, s, t))`,
          testCases: [
            { id: 'py-m4-tc1', input: '5 5\n0 1\n0 2\n1 3\n2 3\n3 4\n0 4', expectedStdout: '3' },
            { id: 'py-m4-tc2', input: '4 1\n0 1\n0 3', expectedStdout: '-1' },
          ],
        },
      ],
    },
    {
      id: 'py-m8-dp',
      title: 'Dynamic Programming, Linear Strings, Greedy & Backtracking',
      summary: 'Knapsack loop invariants, LIS O(n log n), KMP/Z-Algo/Rabin-Karp, 2D Seam Carving DP & greedy proofs.',
      items: [
        { id: 'py-m8a-notes', type: 'notes', title: 'DP State Design, Interval/Tree DP, KMP & Greedy Proofs', readMins: 22, markdown: readAuthorMd('dsa-m8.md') },
        { id: 'py-m8b-notes', type: 'notes', title: 'Classical DP, String Matching & Backtracking Reference', readMins: 28, markdown: m8DpStringsRef },
        { id: 'py-m8c-notes', type: 'notes', title: 'Case Study: 2D Energy Minimization & Seam Carving DP', readMins: 32, markdown: m8SeamCarving },
        {
          id: 'py-m8-quiz',
          type: 'quiz',
          title: 'Dynamic Programming, Strings & Backtracking Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m8-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m8dp), { idx: 0 }, 12, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m8-lab',
          type: 'lab',
          title: 'Lab 7: Coin Change Minimum Coins (Bottom-Up DP)',
          estimatedMins: 20,
          language: 'python',
          objective: 'Read coin denominations on line 1 and target `amount` on line 2; print minimum coins needed to form `amount` or `-1` if impossible (note greedy fails cases like `[1, 3, 4], 6`!).',
          steps: ['Allocate `dp = [amount + 1] * (amount + 1)` with `dp[0] = 0`.', 'Compute `dp[a] = min(dp[a], dp[a - c] + 1)` cleanly.', 'Return `-1 if dp[amount] > amount else dp[amount]`.'],
          hints: ['Check `if a >= c:` before subtracting `a - c`.'],
          solutionTakeaway: 'Bottom-up tabulation solves non-canonical coin denominations where greedy heuristics fail.',
          starterCode: `import sys\n\ndef min_coins(coins: list[int], amount: int) -> int:\n    # TODO: bottom-up DP returning fewest coins or -1\n    return -1\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        coins = [int(x) for x in lines[0].split()]\n        amount = int(lines[1])\n        print(min_coins(coins, amount))`,
          testCases: [
            { id: 'py-m8-tc1', input: '1 3 4\n6', expectedStdout: '2' },
            { id: 'py-m8-tc2', input: '2 5\n3', expectedStdout: '-1' },
          ],
        },
      ],
    },
    {
      id: 'py-m5',
      title: 'Synthesis Revision & Final Certification Exam',
      summary: 'High-yield complexity reference, common exam traps, 14 active-recall flashcards, and 30-question Certification Exam.',
      items: [
        {
          id: 'py-m5-rev',
          type: 'revision',
          title: 'Quick Revision: DSA Pattern Matrix & Flashcards',
          estimatedMins: 16,
          summaryPoints: [
            'RAM contiguous arrays maximize L1/L2 CPU spatial locality; avoid `list.pop(0)`, repeated `+=` strings, and `x in list` scans.',
            'Big-Theta establishes simultaneous O upper and Omega lower bounds; Master Theorem compares leaf work `n^(log_b a)` vs root combine `f(n)`.',
            'Complement hash checks (`diff in seen` BEFORE `seen[num] = idx`) enforce distinct index pairing in Two Sum.',
            'Monotonic Stacks solve Next Greater & Histogram area in `O(n)`; Monotonic Deques track Sliding Window Maxima in `O(n)`.',
            'Maintain explicit binary search invariants (`lo + (hi - lo) // 2`, `[lo, hi)` vs explicit `ans`, 80-iter float loop); use Parametric Search when feasibility is monotonic.',
            'Always propagate `(low, high)` bounds down recursive BST validators; replace two-child deletions via In-Order Successor.',
            'Bottom-up `heapq.heapify` takes linear `O(n)`; keep bounded Min-Heaps for Top-K Largest and lazy deletion for sliding medians.',
            'BIT/Fenwick `idx & -idx` and Lazy Segment Trees handle dynamic updates + range sums in `O(log n)`.',
            'Mark BFS `seen` at enqueue time; separate Dijkstra (`w >= 0`), Kahn DAG shortest path (`O(V+E)`, allows negative weights), and Bellman-Ford (pass `V` neg cycle check).',
            '0/1 Knapsack loops capacity backward; Unbounded Knapsack loops forward; KMP `pi` and Z-Algorithm match patterns in linear `O(n + m)`.',
          ],
          referenceTables: [
            {
              id: 'dsa-ref-complexity',
              title: 'Algorithm & Data Structure Asymptotic Reference Matrix',
              headers: ['Structure / Algorithm', 'Average Time', 'Worst-Case Time', 'Extra Space', 'Key Constraint / Invariant'],
              rows: [
                ['Hash Table Lookup / Insert', 'O(1)', 'O(n)', 'O(n)', 'Keys must be immutable/hashable; worst case under hash collisions'],
                ['Binary Search / Lower Bound', 'O(log n)', 'O(log n)', 'O(1)', 'Monotonic predicate over sorted array or integer answer space'],
                ['Heap Push / Heapify', 'O(log n) / O(n)', 'O(log n) / O(n)', 'O(n)', 'Floyd bottom-up build converges in linear O(n) total swaps'],
                ['Fenwick (BIT) / SegTree', 'O(log n)', 'O(log n)', 'O(n)', 'Associative range op; Fenwick uses LSB `i & -i` for O(1) bit hops'],
                ['Dijkstra / Bellman-Ford', 'O((V+E) log V)', 'O(V*E) BF', 'O(V)', 'Dijkstra requires non-negative edge weights (`w >= 0`)'],
                ['0/1 vs Unbounded Knapsack', 'O(n*W)', 'O(n*W)', 'O(W)', '1D DP iterates capacity backward for 0/1, forward for Unbounded'],
              ],
            },
            {
              id: 'dsa-ref-patterns',
              title: 'Interview & Exam Pattern Selection Guide',
              headers: ['Problem Signal', 'Optimal Technique', 'Sentinel Trap to Avoid'],
              rows: [
                ['Contiguous subarray sum/length', 'Sliding Window or Prefix Sum + Hash Map', 'Negative numbers break monotonicity of shrinkable windows'],
                ['Next Greater / Histogram rectangle', 'Monotonic Stack (store array indices)', 'Never store values alone when distances/widths depend on index'],
                ['Connected components / Kruskal MST', 'Disjoint Set Union (path compression + rank)', 'Forgetting `find(u) == find(v)` cycle guard before uniting'],
                ['Top-K smallest / largest in stream', 'Bounded size-K heap (negate for max-heap)', 'Sorting entire N elements in O(N log N) instead of O(N log K)'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Pre-populating `{val: idx}` upfront before scanning Two Sum.',
              whyItFails: 'An element at index `i` can pair with itself when `2 * nums[i] == target`, returning invalid duplicate indices `[i, i]`.',
              fix: 'Check `if (target - num) in seen` first, and insert `seen[num] = i` only afterward.',
            },
            {
              mistake: 'Writing `lo = mid` with floor midpoint `mid = (lo + hi) // 2` in `while lo < hi`.',
              whyItFails: 'On a 2-element range `[0, 1]`, floor `mid` evaluates to `0 == lo`, freezing execution in an infinite loop.',
              fix: 'Always track `ans` explicitly and update `lo = mid + 1` or `hi = mid - 1` cleanly inside `while lo <= hi`.',
            },
            {
              mistake: 'Advancing `mid += 1` after swapping `nums[mid]` with `nums[hi]` in Dutch National Flag.',
              whyItFails: 'The element swapped back from `hi` is unexamined and could be `0`, corrupting the sorted 3-way invariant.',
              fix: 'Decrement `hi -= 1` while keeping `mid` stationary when handling pivot-high swaps; advance `mid` only for low/equal values.',
            },
            {
              mistake: 'Validating a BST by checking only `node.left.val < node.val < node.right.val`.',
              whyItFails: 'Allows deeper descendants (e.g., a right child inside the left subtree) to violate an ancestor inequality constraint.',
              fix: 'Propagate `(low, high)` bounds down recursive calls (`validate(left, low, val)` and `validate(right, val, high)`).',
            },
            {
              mistake: 'Marking BFS vertices visited after `queue.popleft()` instead of on enqueue.',
              whyItFails: 'Multiple neighbors enqueue the same node before it pops, causing exponential queue blowup on dense grids and graphs.',
              fix: 'Mark `seen.add(nxt)` right alongside `queue.append(nxt)` on discovery.',
            },
            {
              mistake: 'Iterating 1D 0/1 Knapsack capacity forward (`for c in range(w, W + 1)`).',
              whyItFails: 'Updated entries from the current row are read multiple times, silently solving Unbounded Knapsack instead.',
              fix: 'Iterate capacity backward (`range(W, w - 1, -1)`) for 0/1 selection; initialize min-coin DP to `float("inf")` with `dp[0] = 0`.',
            },
          ],
          flashcards: [
            { id: 'dsa-fc-1', topicTag: 'Hash Maps', front: 'Why does Two Sum check `target - x in seen` BEFORE `seen[x] = i`?', back: 'Guarantees strictly `j < i`, preventing an element like `[3, 4]` target `6` from illegally pairing index `0` with itself.' },
            { id: 'dsa-fc-2', topicTag: 'Asymptotics', front: 'Formal Master Theorem solution to `T(n) = 2T(n/2) + n log n`?', back: 'Extended Case 2: `f(n) = Theta(n^(log_2 2) * log^1 n)` -> `Theta(n log^2 n)`.' },
            { id: 'dsa-fc-3', topicTag: 'Sorting Proofs', front: 'How many comparisons worst-case does ANY comparison sort require?', back: 'Omega(n log n), proven by binary decision trees needing `>= n!` leaves (`height >= log2(n!)`).' },
            { id: 'dsa-fc-4', topicTag: 'Dynamic Arrays', front: 'What happens if you shrink dynamic array capacity at 50% right after doubling at 100%?', back: 'Alternating push/pop at the threshold triggers `O(n)` reallocations per op (`O(n^2)` ping-pong); shrink only at `<= 25%`!' },
            { id: 'dsa-fc-5', topicTag: 'Linked Lists', front: 'How does Floyd Tortoise & Hare find exact Cycle Entrance in `O(1)` space?', back: 'After collision inside loop, reset one pointer to `head` and step BOTH 1 node at a time — modular distance makes them meet at entry!' },
            { id: 'dsa-fc-6', topicTag: 'Monotonic Stack', front: 'Why does Monotonic Stack Histogram / Next Greater still run in `O(n)` despite inner `while`?', back: 'Every array index is pushed ONCE and popped AT MOST ONCE across the entire loop (`<= 2n` ops total).' },
            { id: 'dsa-fc-7', topicTag: 'Sliding Window', front: 'When do you capture answers in Minimum vs Maximum Variable Sliding Window?', back: 'Maximum window: shrink `while invalid`, capture `max` AFTER loop. Minimum window: capture `min` INSIDE `while valid` right BEFORE shrinking!' },
            { id: 'dsa-fc-8', topicTag: 'Binary Search', front: 'Why do floats fail `while lo < hi:` binary search and how fix cleanly?', back: 'Precision ULP floor freezes `mid == lo`; iterate fixed `80` halvings instead (`2^-80 < 10^-24`).' },
            { id: 'dsa-fc-9', topicTag: 'Balanced BSTs', front: 'Compare AVL vs Red-Black Trees in height and writes:', back: 'AVL enforces `<= 1.44 log n` height (faster reads, more rotations); Red-Black caps `<= 2 log(n+1)` with `O(1)` bounded rotations.' },
            { id: 'dsa-fc-10', topicTag: 'Trees', front: 'How does Deleting a BST Node with TWO Children stay `O(h)` cleanly?', back: 'Copy its In-Order Successor (leftmost node of `right` subtree, having 0 left children) into target, then recursively delete successor.' },
            { id: 'dsa-fc-11', topicTag: 'Heaps', front: 'How fast is `heapq.heapify(arr)` vs pushing `n` items one-by-one?', back: 'Bottom-up `heapify` runs strictly in `O(n)` geometric swaps vs `O(n log n)` for repeated top-down inserts.' },
            { id: 'dsa-fc-12', topicTag: 'Dynamic Programming', front: 'In 1D space-optimized Knapsack, why MUST 0/1 Knapsack loop capacity backward?', back: 'Backward `W -> w` ensures reading `dp[cap - w]` fetches previous item row; forward reuses current item infinitely (Unbounded Knapsack!).' },
            { id: 'dsa-fc-13', topicTag: 'Graph Algorithms', front: 'Why does Dijkstra fail on negative edges while Kahn + DAG DP handles them in `O(V + E)`?', back: 'Dijkstra settles minima greedily ignoring future negative shortcuts; DAG topological sort ensures all predecessors finalize before relaxing.' },
            { id: 'dsa-fc-14', topicTag: 'Cycle Detection', front: 'What confirms a directed cycle in 3-Color DFS vs Kahn Topological Sort?', back: 'Hitting active State-1 ("Visiting on recursion stack") node in DFS, OR finishing Kahn queue with `< V` processed nodes.' },
          ],
        },
        {
          id: 'py-m5-exam',
          type: 'exam',
          title: 'Final Certification Exam: Data Structures & Algorithms',
          durationMins: 45,
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-fin', [], examCursor, 30, dsaExamPool, seenPrompts),
        },
      ],
    },
  ];

  return {
    id: 'python-dsa',
    slug: 'python-dsa-mastery',
    title: 'Python & Data Structures Mastery',
    track: 'Python & DSA',
    category: 'Data Structures',
    level: 'Beginner',
    description: 'University-grade DSA curriculum spanning RAM/cache layouts, Big-Theta proofs, hash maps, monotonic stacks, AVL/Red-Black trees, heaps, Fenwick/Segment trees, Tarjan/Dijkstra graphs, and 2D DP across 9 modules, 18 deep chapters, and 7 live Python IDE labs.',
    estimatedHours: 42,
    instructor: 'OpenDSA Faculty',
    instructorInit: 'OF',
    featured: true,
    following: true,
    popularity: 99,
    publishedOrder: 5,
    poster: {
      gradient: 'from-[#111318] via-[#1B140C] to-[#111318]',
      accentHex: '#F59E0B',
      secondaryHex: '#EA580C',
      badge: 'PYTHON 3.14 · DSA',
      kicker: 'GRAPHS · DP · TREES · O(N)',
      headline: 'Data Structures From Scratch',
      codeSnippet: 'seen[target - n] = i  # O(1)',
      motif: 'dsa',
    },
    attribution: {
      sourceName: 'Adapted from OpenDSA & trekhleb/javascript-algorithms Curricula',
      sourceUrl: 'https://github.com/trekhleb/javascript-algorithms',
      license: 'MIT License',
    },
    modules,
  };
}

// =========================================================================
// BUILD COURSE 2: PYTHON PROGRAMMING FOUNDATIONS (9 MODULES, 23 NOTES)
// =========================================================================
function buildPythonCoreCourse() {
  const seenPrompts = new Set();

  // 8 Quizzes * 12Q = 96Q; Midterm = 20Q; Final = 30Q -> 146 unique Qs out of 150 pool!
  const pyQuizMap = {
    m0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 57, 67],
    m1: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 65, 81],
    m2: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 75, 84],
    m4io: [30, 31, 32, 35, 36, 37, 47, 50, 79, 80, 108, 132],
    m3: [33, 34, 42, 60, 61, 69, 71, 74, 83, 87, 99, 106],
    m6regex: [52, 53, 55, 62, 72, 73, 102, 103, 104, 105, 130, 131],
    m4: [44, 45, 46, 48, 49, 51, 56, 58, 59, 89, 90, 91],
    m7async: [66, 68, 70, 77, 88, 110, 111, 112, 113, 114, 125, 140],
  };
  const usedOnce = new Set();
  for (const key of Object.keys(pyQuizMap)) {
    const clean = [];
    for (const idx of pyQuizMap[key]) {
      if (!usedOnce.has(idx)) {
        usedOnce.add(idx);
        clean.push(idx);
      }
    }
    while (clean.length < 12) {
      let next = 0;
      while (usedOnce.has(next)) next++;
      usedOnce.add(next);
      clean.push(next);
    }
    pyQuizMap[key] = clean;
  }

  const pyExamPool = remainingByIndices(PYCORE_EXAM_QUESTIONS, Object.values(pyQuizMap));
  const examCursor = { idx: 0 };

  const pyIntro = readCpythonDoc('Doc/tutorial/introduction.rst');
  const pyFloat = readCpythonDoc('Doc/tutorial/floatingpoint.rst');
  const pyCtrl = readCpythonDoc('Doc/tutorial/controlflow.rst');
  const pyFuncHowto = readCpythonDoc('Doc/howto/functional.rst');
  const [pyFuncPartA, pyFuncPartB] = splitMarkdownOutsideFences(pyFuncHowto, /^## Built-in functions/);
  const pyData = readCpythonDoc('Doc/tutorial/datastructures.rst');
  const pyCollections = readCpythonDoc('Doc/library/collections.rst');
  const pyModules = `${readCpythonDoc('Doc/tutorial/modules.rst')}\n\n---\n\n${readCpythonDoc('Doc/tutorial/venv.rst')}`;
  const pyIo = readCpythonDoc('Doc/tutorial/inputoutput.rst');
  const pyArgparse = readCpythonDoc('Doc/howto/argparse.rst');
  const pyErr = readCpythonDoc('Doc/tutorial/errors.rst');
  const pyStdlib = `${readCpythonDoc('Doc/tutorial/stdlib.rst')}\n\n---\n\n${readCpythonDoc('Doc/tutorial/stdlib2.rst')}`;
  const pyLogging = readCpythonDoc('Doc/howto/logging.rst');
  const pyRegexRaw = readCpythonDoc('Doc/howto/regex.rst');
  const [pyRegexA, pyRegexB] = splitMarkdownOutsideFences(pyRegexRaw, /^## More pattern power/);
  const pyFunctools = readCpythonDoc('Doc/library/functools.rst');
  const pyItertoolsRaw = readCpythonDoc('Doc/library/itertools.rst');
  const [pyIterA, pyIterB] = splitMarkdownOutsideFences(pyItertoolsRaw, /^### Itertools Recipes/);
  const pyClasses = readCpythonDoc('Doc/tutorial/classes.rst');
  const pyDataclasses = readCpythonDoc('Doc/library/dataclasses.rst');
  const pyUnittestRaw = readCpythonDoc('Doc/library/unittest.rst');
  const [pyUnitA, pyUnitB] = splitMarkdownOutsideFences(pyUnittestRaw, /^### Grouping tests/);
  const pyAsyncio = readCpythonDoc('Doc/library/asyncio-task.rst');

  const [pyUnitIntro, pyUnitCases] = splitMarkdownOutsideFences(pyUnitA, /^### Test cases/);

  const modules = [
    {
      id: 'pycore-m0',
      title: 'Python Objects, Heap References, Strings & IEEE-754 Precision',
      summary: 'PyObject references, += vs + aliasing, `is` vs `==`, UTF-8 decoding, slicing & Decimal precision.',
      items: [
        { id: 'pycore-m1-basics-notes', type: 'notes', title: 'Objects, Heap References, Aliasing & Numeric Precision', readMins: 22, markdown: readAuthorMd('pycore-m0.md') },
        { id: 'pycore-m0-intro', type: 'notes', title: 'CPython Official Guide: Strings, Numbers, Slicing & Lists', readMins: 18, markdown: pyIntro },
        { id: 'pycore-m0-float', type: 'notes', title: 'CPython Official Guide: Floating-Point Arithmetic Limits', readMins: 14, markdown: pyFloat },
        {
          id: 'pycore-m0-quiz',
          type: 'quiz',
          title: 'Objects, References, Slicing & Float Precision Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q0', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m0), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'pycore-m1',
      title: 'Control Flow, LEGB Closures, Decorators & Functional Design',
      summary: 'No-break loop else, match/case, mutable default bug, LEGB closures, / and * parameters & functional HOWTO.',
      items: [
        { id: 'pycore-m1-notes', type: 'notes', title: 'LEGB Closures, Mutable Defaults, Dispatch & Decorators', readMins: 20, markdown: readAuthorMd('pycore-m1.md') },
        { id: 'pycore-m1-ctrl', type: 'notes', title: 'CPython Official Guide: Control Flow, Match & Functions', readMins: 26, markdown: pyCtrl },
        { id: 'pycore-m1-func', type: 'notes', title: 'CPython Functional HOWTO: Iterators, Generators & Comprehensions', readMins: 20, markdown: pyFuncPartA },
        {
          id: 'pycore-m1-quiz',
          type: 'quiz',
          title: 'Control Flow, Scopes, Closures & Decorators Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q1', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m1), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-m1-lab',
          type: 'lab',
          title: 'Lab 1: Normalize & Slugify Stdin Tokens',
          estimatedMins: 15,
          language: 'python',
          objective: 'Read whitespace text from stdin, collapse spaces, lowercase, and join with hyphens `-`.',
          steps: ['Read via `sys.stdin.read().strip()`.', 'Split cleanly across arbitrary whitespace with `.split()`.', 'Join lowercase words using `"-".join(...)`.'],
          hints: ['Calling `.split()` with no separator splits arbitrary tabs/spaces cleanly.'],
          solutionTakeaway: 'Argument-free `.split()` removes uneven whitespace hazards cleanly.',
          starterCode: `import sys\n\ndef slugify_line(raw: str) -> str:\n    # TODO: split whitespace, lowercase words, join with "-"\n    return ""\n\nif __name__ == "__main__":\n    text = sys.stdin.read().strip()\n    print(slugify_line(text))`,
          testCases: [
            { id: 'pycore-tc-1', input: 'Cortex   Learn Python', expectedStdout: 'cortex-learn-python' },
            { id: 'pycore-tc-2', input: 'Clean   CONTROL   Flow', expectedStdout: 'clean-control-flow' },
          ],
        },
      ],
    },
    {
      id: 'pycore-m2',
      title: 'Data Structures, `collections`, Aliasing & Hash Contracts',
      summary: 'Container asymptotics, shallow vs deep copy, defaultdict/Counter/ChainMap/deque & set algebra.',
      items: [
        { id: 'pycore-m2-notes', type: 'notes', title: 'Container Asymptotics, Copying Traps & Multi-Key Sorting', readMins: 20, markdown: readAuthorMd('pycore-m2.md') },
        { id: 'pycore-m2-ds', type: 'notes', title: 'CPython Official Guide: Lists, Comprehensions, Sets & Dicts', readMins: 22, markdown: pyData },
        { id: 'pycore-m2-collections', type: 'notes', title: 'CPython Library: collections (Counter, deque, defaultdict, ChainMap)', readMins: 28, markdown: pyCollections },
        {
          id: 'pycore-m2-quiz',
          type: 'quiz',
          title: 'Collections, Comprehensions & Aliasing Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q2', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m2), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-m2-lab',
          type: 'lab',
          title: 'Lab 2: Invert Department Enrollment Index',
          estimatedMins: 18,
          language: 'python',
          objective: 'Read `student:course` pairs, deduplicate, and print `course:student1,student2` sorted alphabetically.',
          steps: ['Split on `:` into student and course.', 'Collect names inside `defaultdict(set)`.', 'Output sorted courses with sorted comma-joined names.'],
          hints: ['Use `sorted(by_course)` and `",".join(sorted(students))`.'],
          solutionTakeaway: '`defaultdict(set)` deduplicates cleanly without key checks.',
          starterCode: `from collections import defaultdict\nimport sys\n\ndef build_course_roster(lines: list[str]) -> list[str]:\n    # TODO: invert student:course lines -> sorted course:s1,s2 strings\n    return []\n\nif __name__ == "__main__":\n    raw_lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    for out in build_course_roster(raw_lines):\n        print(out)`,
          testCases: [
            { id: 'pycore-m2-tc1', input: 'ada:math\nalan:cs\neuler:math\nada:math', expectedStdout: 'cs:alan\nmath:ada,euler' },
            { id: 'pycore-m2-tc2', input: 'linus:systems\ngrace:compilers\nada:compilers', expectedStdout: 'compilers:ada,grace\nsystems:linus' },
          ],
        },
      ],
    },
    {
      id: 'pycore-m4-io',
      title: 'Modules, Virtual Environments, File I/O, JSON & CLI `argparse`',
      summary: 'Package `-m` imports, venv isolation, UTF-8 I/O, JSON validation & CLI flag design with `argparse`.',
      items: [
        { id: 'pycore-m4-mods', type: 'notes', title: 'CPython Official Guide: Modules, Packages & Virtual Environments', readMins: 22, markdown: pyModules },
        { id: 'pycore-m4-io-notes', type: 'notes', title: 'CPython Official Guide: Formatting, File I/O & JSON', readMins: 18, markdown: pyIo },
        { id: 'pycore-m4-cli', type: 'notes', title: 'CPython CLI HOWTO: Building Robust Commands With argparse', readMins: 18, markdown: pyArgparse },
        {
          id: 'pycore-m4-io-quiz',
          type: 'quiz',
          title: 'Modules, CLI Args, Paths & JSON Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q4io', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m4io), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-m4-json-lab',
          type: 'lab',
          title: 'Lab 3: Structured JSON Grade Aggregator',
          estimatedMins: 16,
          language: 'python',
          objective: 'Parse a JSON array of `{"student": str, "score": int}` objects from stdin, skip any entries missing integer scores or < 0, and print `pass=<n> top=<name>` where `score >= 60` passes (break top-score ties alphabetically ascending!).',
          steps: ['Decode stdin via `json.loads(...)` safely inside `try / except json.JSONDecodeError`.', 'Track pass count (`score >= 60`) and best student using `(-score, student)` tie-breaking.', 'Output `pass=<count> top=<student>`.'],
          hints: ['Sort valid entries by `(-r["score"], r["student"])` so lowest negative score + smallest alphabetical name wins first!'],
          solutionTakeaway: 'Key-tuple ordering + safe `json.loads` validation parses untrusted structured payloads deterministically.',
          starterCode: `import json\nimport sys\n\ndef summarize_grades(raw: str) -> str:\n    # TODO: return "pass=<count> top=<name>" (passing >= 60; top tie-broken alphabetically)\n    return "pass=0 top=NONE"\n\nif __name__ == "__main__":\n    print(summarize_grades(sys.stdin.read()))`,
          testCases: [
            { id: 'pycore-json-tc1', input: '[{"student":"linus","score":95},{"student":"ada","score":95},{"student":"bob","score":40}]', expectedStdout: 'pass=2 top=ada' },
            { id: 'pycore-json-tc2', input: '[{"student":"eva","score":55}]', expectedStdout: 'pass=0 top=eva' },
          ],
        },
      ],
    },
    {
      id: 'pycore-m3',
      title: 'Exceptions, Context Managers, Logging & Midterm Exam',
      summary: 'EAFP hygiene, ExitStack, pathlib/CSV/secrets safety, CPython logging architecture & Midterm Exam.',
      items: [
        { id: 'pycore-m3-notes', type: 'notes', title: 'EAFP, ExitStack, Pathlib, CSV, Security & Logging Hygiene', readMins: 22, markdown: readAuthorMd('pycore-m3.md') },
        { id: 'pycore-m3-errors', type: 'notes', title: 'CPython Official Guide: Errors, Exceptions & Cleanup Clutches', readMins: 18, markdown: pyErr },
        { id: 'pycore-m3-stdlib', type: 'notes', title: 'CPython Official Guide: Standard Library Tour I & II', readMins: 18, markdown: pyStdlib },
        { id: 'pycore-m3-logging', type: 'notes', title: 'CPython Logging HOWTO: Levels, Propagation & Handlers', readMins: 26, markdown: pyLogging },
        {
          id: 'pycore-m3-quiz',
          type: 'quiz',
          title: 'Exceptions, Logging, Context Managers & Security Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q3', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m3), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-mid-exam',
          type: 'exam',
          title: 'Midterm Checkpoint Exam: Objects, Collections, Files & Error Hygiene',
          durationMins: 30,
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-mid', [], examCursor, 20, pyExamPool, seenPrompts),
        },
        {
          id: 'pycore-m3-lab',
          type: 'lab',
          title: 'Lab 4: Resilient Numeric Stream Ledger',
          estimatedMins: 16,
          language: 'python',
          objective: 'Sum valid integer lines, count skipped malformed lines, and print `total:<sum> skipped:<count>`.',
          steps: ['Ignore blank lines.', 'Convert via `int(s)` inside `try / except ValueError`.', 'Print formatted total and skipped count.'],
          hints: ['Check `if not ln.strip(): continue` before `int()` parsing.'],
          solutionTakeaway: 'Narrow `except ValueError` isolates bad lines without hiding bugs.',
          starterCode: `import sys\n\ndef summarize_ledger(raw: str) -> str:\n    # TODO: return "total:<sum> skipped:<count>"\n    return "total:0 skipped:0"\n\nif __name__ == "__main__":\n    print(summarize_ledger(sys.stdin.read()))`,
          testCases: [
            { id: 'pycore-m3-tc1', input: '120\nbad_entry\n-20\n45\nn/a', expectedStdout: 'total:145 skipped:2' },
            { id: 'pycore-m3-tc2', input: '10\n20\n30', expectedStdout: 'total:60 skipped:0' },
          ],
        },
      ],
    },
    {
      id: 'pycore-m6-regex',
      title: 'Regular Expressions, Functional Combinators & itertools Recipes',
      summary: 'Raw pattern syntax, named groups & lookaheads, ReDoS prevention, functools & itertools streams.',
      items: [
        { id: 'pycore-m6-regex-a', type: 'notes', title: 'CPython Regex HOWTO Part 1: Matching, Raw Strings & Flags', readMins: 20, markdown: pyRegexA },
        { id: 'pycore-m6-regex-b', type: 'notes', title: 'CPython Regex HOWTO Part 2: Groups, Lookaheads & Non-Greedy Patterns', readMins: 20, markdown: pyRegexB },
        { id: 'pycore-m6-func-b', type: 'notes', title: 'CPython Functional HOWTO Part 2: Built-ins, Itertools & Lambdas', readMins: 16, markdown: pyFuncPartB },
        { id: 'pycore-m6-functools', type: 'notes', title: 'CPython Library: functools (lru_cache, partial, wraps, singledispatch)', readMins: 18, markdown: pyFunctools },
        { id: 'pycore-m6-iter-a', type: 'notes', title: 'CPython Library: itertools Combinatoric & Streaming Generators', readMins: 18, markdown: pyIterA },
        { id: 'pycore-m6-iter-b', type: 'notes', title: 'CPython Library: Production itertools Recipes Reference', readMins: 22, markdown: pyIterB },
        {
          id: 'pycore-m6-quiz',
          type: 'quiz',
          title: 'Regex, itertools, functools & Lazy Combinators Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q6r', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m6regex), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'pycore-m4',
      title: 'OOP Data Model, Descriptors, MRO, Generators & Dataclasses',
      summary: 'Dunder protocols, descriptors, C3 MRO diamond dispatch, @property, single-pass generators & frozen/slotted dataclasses.',
      items: [
        { id: 'pycore-m4-notes', type: 'notes', title: 'Python Data Model, Descriptors, MRO, Generators & Dataclasses', readMins: 22, markdown: readAuthorMd('pycore-m4.md') },
        { id: 'pycore-m6-classes', type: 'notes', title: 'CPython Official Guide: Classes, Scopes, Inheritance & Iterators', readMins: 24, markdown: pyClasses },
        { id: 'pycore-m4-dataclasses', type: 'notes', title: 'CPython Library: dataclasses Reference & Field Contracts', readMins: 22, markdown: pyDataclasses },
        {
          id: 'pycore-m4-quiz',
          type: 'quiz',
          title: 'OOP, Descriptors, MRO, Generators & Dataclasses Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q4', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m4), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-m4-lab',
          type: 'lab',
          title: 'Lab 5: Filter & Sum Positive Telemetry Stream',
          estimatedMins: 15,
          language: 'python',
          objective: 'Filter `metric:value` pairs `>= T` with a generator and print `count=<c> sum=<s>`.',
          steps: ['Iterate `stream_above(items, t)` exactly ONCE.', 'Accumulate count and sum together.', 'Format `count=<c> sum=<s>`.'],
          hints: ['Do not iterate `stream_above(...)` twice — combine counters in one `for` loop!'],
          solutionTakeaway: 'Single-pass accumulation keeps peak stream memory O(1).',
          starterCode: `import sys\n\ndef stream_above(pairs: list[str], threshold: int):\n    for item in pairs:\n        if ":" not in item:\n            continue\n        _, raw_val = item.split(":", 1)\n        val = int(raw_val)\n        if val >= threshold:\n            yield val\n\ndef evaluate_stream(threshold: int, pairs: list[str]) -> str:\n    # TODO: iterate generator once and return "count=<c> sum=<s>"\n    return "count=0 sum=0"\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        t = int(lines[0])\n        items = lines[1].split()\n        print(evaluate_stream(t, items))`,
          testCases: [
            { id: 'pycore-m4-tc1', input: '100\napi:45 db:210 auth:100 cache:30', expectedStdout: 'count=2 sum=310' },
            { id: 'pycore-m4-tc2', input: '50\nping:10 health:20', expectedStdout: 'count=0 sum=0' },
          ],
        },
      ],
    },
    {
      id: 'pycore-m7-async',
      title: 'Automated Testing (`unittest`), Asyncio Concurrency & Profiling',
      summary: 'Functional core testing, lookup-site mock.patch, asyncio TaskGroup structured concurrency, GIL & tracemalloc.',
      items: [
        { id: 'pycore-m7-notes', type: 'notes', title: 'Unit Testing Architecture, Asyncio, GIL, Typing & Profiling', readMins: 22, markdown: readAuthorMd('pycore-m7.md') },
        { id: 'pycore-m7-unittest-a', type: 'notes', title: 'CPython unittest Part 1: Discovery, SubTests & Skipping Tests', readMins: 16, markdown: pyUnitIntro },
        { id: 'pycore-m7-unittest-cases', type: 'notes', title: 'CPython unittest Part 2: TestCase Assertions & Mocks', readMins: 22, markdown: pyUnitCases },
        { id: 'pycore-m7-unittest-b', type: 'notes', title: 'CPython unittest Part 3: Suites, Fixtures & CLI Runners', readMins: 22, markdown: pyUnitB },
        { id: 'pycore-m7-asyncio', type: 'notes', title: 'CPython asyncio: Coroutines, TaskGroups & Synchronization', readMins: 28, markdown: pyAsyncio },
        {
          id: 'pycore-m7-quiz',
          type: 'quiz',
          title: 'Testing, Mocking, Asyncio & GIL Concurrency Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q7', selectByIndices(PYCORE_EXAM_QUESTIONS, pyQuizMap.m7async), { idx: 0 }, 12, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-m7-lab',
          type: 'lab',
          title: 'Lab 6: Word Frequency & Alphabetical Tie-Break Ranker',
          estimatedMins: 18,
          language: 'python',
          objective: 'Read `k` on line 1 and case-mixed whitespace words on remaining lines; compute `Counter` frequencies casefolded, sort highest count first breaking ties alphabetically (`word ASC`), and print top `k` lines as `word:count`.',
          steps: ['Normalize tokens cleanly via `.casefold()`.', 'Tally counts in `collections.Counter`.', 'Sort `(word, cnt)` pairs using `key=lambda kv: (-kv[1], kv[0])` and print top `k`.'],
          hints: ['Remember `list.sort()` returns `None` — use `sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:k]`.'],
          solutionTakeaway: '`Counter` paired with tuple negate-count sorting handles clean tie-broken leaderboards.',
          starterCode: `from collections import Counter\nimport sys\n\ndef top_k_words(k: int, words: list[str]) -> list[str]:\n    # TODO: count casefolded words via Counter and sort (-count, word) top k -> ["word:cnt", ...]\n    return []\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if lines:\n        k = int(lines[0])\n        tokens = " ".join(lines[1:]).split()\n        for line in top_k_words(k, tokens):\n            print(line)`,
          testCases: [
            { id: 'pycore-m7-tc1', input: '3\nPython code python RUST code go', expectedStdout: 'code:2\npython:2\ngo:1' },
            { id: 'pycore-m7-tc2', input: '2\nAlpha beta alpha BETA gamma', expectedStdout: 'alpha:2\nbeta:2' },
          ],
        },
      ],
    },
    {
      id: 'pycore-m5',
      title: 'Synthesis Revision & Final Certification Exam',
      summary: 'High-yield Python object model traps, 14 active-recall flashcards, and 30-question Final Certification Exam.',
      items: [
        {
          id: 'pycore-m5-rev',
          type: 'revision',
          title: 'Quick Revision: Python Idioms & Trap Sheet',
          estimatedMins: 16,
          summaryPoints: [
            'Use `is` strictly for singletons (`None`, `True`, `False`) and `==` for value equality (`int`, `str`, `list`).',
            'List `a += [3]` mutates shared aliases in place (`__iadd__`); `a = a + [3]` allocates a brand-new list.',
            'Guard valid `0`/`""` inputs with `if x is not None:` and distinguish bools via `not isinstance(x, bool)`.',
            'Never use mutable defaults (`def f(x=[]):`) — default to `None`; never initialize matrices with `[[0]*n]*m`.',
            'Prefer `s.removesuffix(".py")`, `s.casefold()`, `encoding="utf-8"`, and `newline=""` for `csv` streams.',
            'Default dicts insert keys silently upon `dd[missing]`; check `if k in dd:` or `.get()` for read-only probes.',
            'Follow LEGB closure rules, declare `nonlocal` on nested counts, bind loop values via `i=i`, and preserve metadata via `@functools.wraps`.',
            'Single-pass generators exhaust after `list(gen)`; write `@dataclass(frozen=True, slots=True)` with `field(default_factory=...)`.',
            'Use `try / except NarrowError / else / finally` without `return` in `finally`, plus `with ExitStack()` for dynamic resources.',
            'Match concurrency cleanly: `asyncio` (+ `TaskGroup`, never `time.sleep`!) for network waits; `ProcessPoolExecutor` for pure-Python CPU cores.',
          ],
          referenceTables: [
            {
              id: 'pycore-ref-types',
              title: 'Python Built-In Containers & Mutability Reference',
              headers: ['Container', 'Ordered?', 'Mutable?', 'Hashable?', 'Average Lookup / Membership'],
              rows: [
                ['list', 'Yes', 'Yes', 'No', 'O(1) by index, O(n) membership (`x in list`)'],
                ['tuple', 'Yes', 'No (container)', 'If elements hashable', 'O(1) by index, O(n) membership'],
                ['dict', 'Insertion order', 'Yes', 'No', 'O(1) expected key lookup / assignment'],
                ['set', 'No', 'Yes', 'No (use frozenset)', 'O(1) expected membership (`x in set`)'],
                ['collections.deque', 'Yes', 'Yes', 'No', 'O(1) both ends (`appendleft`/`popleft`), O(n) middle'],
              ],
            },
            {
              id: 'pycore-ref-concurrency',
              title: 'Concurrency & Scope Resolution Quick Guide',
              headers: ['Workload / Rule', 'Recommended Mechanism', 'Primary Failure Mode'],
              rows: [
                ['Many slow HTTP/DB waits', '`asyncio` + `TaskGroup` / async clients', 'Blocking the event loop with synchronous `time.sleep`'],
                ['Many CPU-heavy Python loops', '`ProcessPoolExecutor` across processes', 'Holding the CPython GIL across OS `threading.Thread` workers'],
                ['Nested closure variable capture', 'LEGB + default `x=x` binding or `nonlocal`', 'Late-binding lambdas in `for` loops reading the final loop value'],
                ['Resource cleanup across N files', '`with contextlib.ExitStack()` + `utf-8`', 'Leaking file descriptors or hitting Windows CP1252 encoding errors'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Using mutable default parameters (`def append_tag(tag, items=[]):`) or `grid = [[0] * 3] * 2`.',
              whyItFails: '`def` evaluates default objects once at function creation and `* 2` aliases the exact same inner list object.',
              fix: 'Default mutable arguments to `None` (`items = [] if items is None else items`) and allocate nested lists with `[[0] * 3 for _ in range(2)]`.',
            },
            {
              mistake: 'Writing `x is 300`, `items = items.sort()`, or `if count:` on optional numeric fields.',
              whyItFails: '`is` tests pointer identity (failing beyond small-int caching), `.sort()` returns `None`, and falsy `0` or `""` skips valid inputs.',
              fix: 'Compare values with `==`, reserve `is` strictly for `None`, write `sorted(items)` to return a new list, and test `if count is not None:`.',
            },
            {
              mistake: 'Writing `s.strip(".py")` expecting suffix removal, or omitting `encoding="utf-8"` / `newline=""`.',
              whyItFails: '`.strip(".py")` treats the argument as an unordered set of characters `{".", "p", "y"}`, chewing trailing letters in `app.py` (`a`).',
              fix: 'Use Python 3.9+ `s.removesuffix(".py")` / `s.removeprefix(...)`, specify `encoding="utf-8"`, and use `newline=""` for `csv` streams.',
            },
            {
              mistake: 'Late-binding loop variables inside lambdas `[lambda: i for i in range(4)]` without binding.',
              whyItFails: 'All four closures look up the single mutable loop variable `i` at call time, returning `[3, 3, 3, 3]`.',
              fix: 'Bind the iteration value eagerly as a default parameter: `lambda i=i: i` or via `functools.partial`.',
            },
            {
              mistake: 'Patching `unittest.mock.patch` at source definition (`db.fetch`) instead of caller namespace (`svc.fetch`).',
              whyItFails: '`from db import fetch` binds the original function directly into `svc`, leaving the caller oblivious to patches on `db.fetch`.',
              fix: 'Always target `@mock.patch("svc.fetch")` where the symbol is looked up during execution.',
            },
            {
              mistake: 'Using `time.sleep()` inside `async def` handlers or `random` for security tokens.',
              whyItFails: 'Blocking `time.sleep` freezes all sibling coroutines on the event loop; Mersenne Twister `random` outputs can be recovered after 624 samples.',
              fix: 'Await `asyncio.sleep()` for non-blocking delays and generate session tokens / salts strictly with `secrets.token_urlsafe()`.',
            },
          ],
          flashcards: [
            { id: 'pycore-fc-1', topicTag: 'References', front: 'Why avoid `x = x + [3]` confusion vs `x += [3]` when `y = x` exists?', back: '`+` creates a new heap list leaving alias `y` unchanged; `+=` calls `__iadd__` mutating the shared object in-place visible via `y`!' },
            { id: 'pycore-fc-2', topicTag: 'Numerics', front: 'Why does `0.1 + 0.2 == 0.3` evaluate `False` and how compare properly?', back: 'Base-10 `0.1` repeats infinitely in binary IEEE-754 floats; compare with `math.isclose()`, sum with `math.fsum()`, or represent currency with string `Decimal`/`int` cents.' },
            { id: 'pycore-fc-3', topicTag: 'Functions', front: 'Why does `def add(x, box=[]):` retain old elements across separate calls?', back: '`def` evaluates default expressions ONLY ONCE at function definition time (`__defaults__`); default to `None` instead.' },
            { id: 'pycore-fc-4', topicTag: 'Closures', front: 'How fix late-binding `[lambda: i for i in range(3)]` outputting `[2, 2, 2]`?', back: 'Capture loop value eagerly as default argument: `lambda i=i: i` (or `functools.partial`).' },
            { id: 'pycore-fc-5', topicTag: 'Decorators', front: 'Why wrap decorator inner wrappers with `@functools.wraps(fn)`?', back: 'Copies `__name__`, `__doc__`, `__annotations__`, and `__wrapped__` onto `wrapper` for tests, routers & docs.' },
            { id: 'pycore-fc-6', topicTag: 'Data Model', front: 'What bug creates `g = [[0]*3]*2` and how create 2D lists safely?', back: 'Replicates references to ONE inner list; use list comprehension `[[0]*3 for _ in range(2)]` instead.' },
            { id: 'pycore-fc-7', topicTag: 'Dicts', front: 'Difference between `.get(k, [])`, `.setdefault(k, [])`, and `defaultdict(list)`?', back: '`.get` never mutates dict; `.setdefault` constructs arg eagerly even on hit; `defaultdict` allocates lazily ONLY on missing access (watch out during read checks!).' },
            { id: 'pycore-fc-8', topicTag: 'Exceptions', front: 'What happens writing `return 42` inside a `finally:` block?', back: 'Overrides any prior `return` value AND silently suppresses active raising exceptions from `try`/`except`!' },
            { id: 'pycore-fc-9', topicTag: 'Regex', front: 'Why prefer `re.search` + `r"raw"` + `re.compile` over `re.match`?', back: '`re.match` anchors ONLY at index `0`; `r"..."` stops Python string escape corruption; watch `(a+)+` catastrophic ReDoS backtracking!' },
            { id: 'pycore-fc-10', topicTag: 'OOP Model', front: 'Data Descriptor vs Non-Data Descriptor precedence order in `obj.attr` lookup?', back: 'Data descriptors (`__get__` + `__set__`) win BEFORE `obj.__dict__`, whereas `obj.__dict__` overrides Non-Data descriptors (`__get__` only).' },
            { id: 'pycore-fc-11', topicTag: 'Dataclasses', front: 'Why add `field(default_factory=list)` inside `@dataclass` instead of `= []`?', back: 'Prevents all class instances from sharing one mutable list; `@dataclass` explicitly forbids mutable defaults raising `ValueError`.' },
            { id: 'pycore-fc-12', topicTag: 'Testing', front: 'Where MUST `unittest.mock.patch` target when `svc.py` ran `from db import query`?', back: 'Target `"svc.query"` (where it is looked up/imported), NEVER `"db.query"` where it was defined!' },
            { id: 'pycore-fc-13', topicTag: 'Concurrency', front: 'Why never run `time.sleep(2)` or `random` secrets inside async production web handlers?', back: '`time.sleep` freezes ALL concurrent tasks on the single-threaded event loop; `random` MT19937 PRNG is predictable — use `await asyncio.sleep()` + `secrets`!' },
            { id: 'pycore-fc-14', topicTag: 'Packaging', front: 'How launch Python package modules reliably without relative-import errors?', back: 'Execute `python -m pkg.module` from project root instead of direct script paths `python pkg/module.py`.' },
          ],
        },
        {
          id: 'pycore-m5-exam',
          type: 'exam',
          title: 'Final Certification Exam: Python Programming Mastery',
          durationMins: 45,
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-fin', [], examCursor, 30, pyExamPool, seenPrompts),
        },
      ],
    },
  ];

  return {
    id: 'python-programming-core',
    slug: 'python-programming-foundations',
    title: 'Clean Python Scripting & Control Flow',
    track: 'Python & DSA',
    category: 'Programming',
    level: 'Beginner',
    description: 'Comprehensive Python 3.12+ mastery pairing CPython official Tutorial, HOWTOs, and stdlib internals (`collections`, `itertools`, `functools`, `dataclasses`, `unittest`, `asyncio`) with deep memory-model, LEGB/descriptor, regex ReDoS, and concurrency chapters across 9 modules and 7 IDE labs.',
    estimatedHours: 48,
    instructor: 'Prof. Arjun Mehta',
    instructorInit: 'AM',
    featured: true,
    following: true,
    popularity: 95,
    publishedOrder: 8,
    poster: {
      gradient: 'from-[#0D1412] via-[#122D25] to-[#0D1412]',
      accentHex: '#10B981',
      secondaryHex: '#059669',
      badge: 'PYTHON 3.14 · CORE',
      kicker: 'CPYTHON · OOP · GENERATORS',
      headline: 'Clean Python Scripting',
      codeSnippet: 'PSF Tutorial + Core CS',
      motif: 'python',
    },
    attribution: {
      sourceName: 'Adapted from Official Python (CPython) PSF Tutorial & CS Patterns',
      sourceUrl: 'https://docs.python.org/3/tutorial/',
      license: 'PSF License / MIT License',
    },
    modules,
  };
}

const targets = [
  ['python-dsa-mastery.json', buildPythonDsaCourse()],
  ['python-programming-foundations.json', buildPythonCoreCourse()],
];

for (const [file, course] of targets) {
  const cleanedCourse = cleanCourseTitles(course);
  const outPath = path.join(OUT_DIR, file);
  fs.writeFileSync(outPath, `${JSON.stringify(cleanedCourse, null, 2)}\n`, 'utf8');
  console.log(`Generated ${outPath}`);
}
