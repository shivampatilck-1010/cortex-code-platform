import fs from 'node:fs';
import path from 'node:path';
import { cleanMarkdown } from './ingest-courses.mjs';

const OUT_DIR = path.resolve('public/courses');
const TMP_DIR = path.resolve('.tmp-curricula');
fs.mkdirSync(OUT_DIR, { recursive: true });

function extractJsAlgoOverview() {
  const p = path.join(TMP_DIR, 'js-algorithms', 'src', 'data-structures', 'hash-table', 'README.md');
  if (!fs.existsSync(p)) return '';
  const cleaned = fs
    .readFileSync(p, 'utf8')
    .replace(/_Read this in other languages:[\s\S]*?\n\n/g, '')
    .trim();
  return cleanMarkdown(
    cleaned,
    'https://github.com/trekhleb/javascript-algorithms.git',
    'src/data-structures/hash-table',
    'master'
  );
}

const PY_M1_MD = `
## 1. Intuition: From Raw Hardware Memory to Big-O

Every program executes over arrays of bytes inside Random Access Memory (RAM). Think of RAM as an enormous row of numbered lockers, where the locker number is a **memory address**. When your Python code declares \`nums = [14, 27, 9, 41, 88]\`, CPython does not hunt sequentially from index \`0\` through index \`4\` every time you ask for \`nums[4]\`. Instead, Python stores a contiguous buffer of object pointers in memory: because every slot consumes the exact same pointer width (8 bytes on a 64-bit interpreter), reading arbitrary index \`k\` takes one single calculation:

\`\`\`text
slot_address = base_pointer + k * sizeof(PyObject*)
\`\`\`

That arithmetic lookup executes identically fast whether the list holds 5 elements or 50,000,000 elements. We classify that runtime guarantee as **O(1) Constant Time**. Contrast that directly with searching an unsorted list for a value \`target\`, or inserting at index \`0\` with \`nums.insert(0, x)\`:

- **Appending at the tail (\`nums.append(x)\`)**: Amortized **O(1)**. CPython over-allocates spare growth capacity geometrically (roughly 12.5% plus a small constant) whenever the underlying array fills up, so occasional resize copies amortize cleanly to constant average time per append.
- **Prepending or popping index 0 (\`nums.insert(0, x)\`, \`nums.pop(0)\`)**: Linear **O(n)**! Removing slot \`0\` forces CPython to copy every remaining reference one position leftward across \`n - 1\` elements.
- **Scanning unsorted membership (\`if x in some_list:\`)**: Worst-case **O(n)** because without ordering or hashing, Python must inspect slots sequentially until matching \`x\` or reaching the end.

### Growth Scale Comparison Table

| Big-O Class | n = 100 | n = 10,000 | n = 1,000,000 | Typical Algorithm / Operation |
| :--- | :--- | :--- | :--- | :--- |
| O(1) | 1 op | 1 op | 1 op | Array indexing \`arr[i]\`, \`dict[k]\`, \`set\` lookup |
| O(log n) | ~7 ops | ~14 ops | ~20 ops | Binary search halving sorted arrays |
| O(n) | 100 ops | 10,000 ops | 1,000,000 ops | Single loop, Two Pointers, Hash single-pass |
| O(n log n) | ~664 ops | ~133k ops | ~20M ops | Python \`sorted()\` (Timsort), Merge Sort |
| O(n^2) | 10,000 ops | 100M ops | 10^12 ops (Timeout!) | Double nested loops scanning all pairs |

## 2. How Hash Tables Achieve O(1) Expected Lookup

A **Hash Table** (Python \`dict\` or \`set\`) maps arbitrary immutable keys directly into array bucket indexes using a deterministic **hash function** \`hash(key) % table_capacity\`. Instead of scanning keys linearly, a lookup jumps straight to the target slot. When two different keys hash into the same bucket (**hash collision**), Python uses open-address perturbation probing to locate an alternate free slot cleanly while automatically resizing around 66% load factor so probe chains remain short (O(1) expected cost).

\`\`\`python
def two_sum_bruteforce_vs_hash(nums: list[int], target: int) -> list[int]:
    # O(n) single-pass hash map complement lookup
    seen: dict[int, int] = {}
    for idx, num in enumerate(nums):
        needed = target - num
        if needed in seen:
            return [seen[needed], idx]
        seen[num] = idx
    return []

print("Indices:", two_sum_bruteforce_vs_hash([2, 11, 7, 15], 9))
\`\`\`

### Algebraic Transformation Before Writing Code

Notice why naive beginners hit O(n^2) timeouts on pair problems: the specification \`nums[i] + nums[j] == target\` has two unknowns (\`i\` and \`j\`), prompting an outer \`for i\` loop and inner \`for j\` scan. By rearranging algebraically around the element currently visited at \`i\`:

\`needed = target - nums[i]\`

there is only ONE unknown left! We ask the hash table in O(1): *"Have I already seen \`needed\` earlier?"*

### Dry-Run Execution Trace

Given \`nums = [2, 11, 7, 15]\`, \`target = 9\`:

| Step | \`idx\` | \`num\` | \`needed = target - num\` | \`needed in seen?\` | \`seen\` After Step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | 0 | 2 | \`9 - 2 = 7\` | No (\`{}\`) | \`{2: 0}\` |
| 2 | 1 | 11 | \`9 - 11 = -2\` | No (\`{2: 0}\`) | \`{2: 0, 11: 1}\` |
| 3 | 2 | 7 | \`9 - 7 = 2\` | **Yes! At index 0** | Return \`[0, 2]\` |

## 3. Common Pitfalls & Defensive Habits

1. **Inserting into \`seen\` before checking \`needed\`**: If \`nums = [3, 4]\` and \`target = 6\`, inserting \`seen[3] = 0\` before testing \`6 - 3 in seen\` tricks the loop into pairing index \`0\` with itself (\`[0, 0]\`). Check membership **first**, then record \`seen[num] = idx\`.
2. **Using mutable objects as dictionary keys**: Lists cannot sit inside sets or dictionaries because modifying a list shifts its hash value, corrupting bucket placement. Use \`tuple\` whenever grouping composite keys like coordinates \`(row, col)\`.
3. **Hidden O(n^2) loops**: Writing \`if x in result_list:\` or string \`res += char\` inside an \`n\`-iteration loop looks like one loop visually but runs O(n^2) underneath. Track seen elements in a \`set()\` and join text slices via \`"".join(parts)\`.

\`\`\`python
from collections import Counter

def group_anagrams(words: list[str]) -> list[list[str]]:
    buckets: dict[tuple[int, ...], list[str]] = {}
    for word in words:
        freq = [0] * 26
        for ch in word:
            freq[ord(ch) - ord("a")] += 1
        key = tuple(freq)  # Immutable frequency signature works as dict key in O(1)
        buckets.setdefault(key, []).append(word)
    return list(buckets.values())

print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))
\`\`\`

### Quick Self-Check Summary
- Verify every nested scan or \`x in list\` call inside loops before scaling past small inputs.
- Rearrange two-variable equations around the active loop index so hash lookup answers the partner in O(1).
- Check \`needed in seen\` prior to updating \`seen[num] = idx\`.
`;

const PY_M2_MD = `
## 1. Intuition: Ordered Access Restrictions Create Guarantees

General arrays let you read or mutate any index randomly. **Stacks** and **Queues** deliberately **restrict** where elements enter and leave, and those strict discipline rules unlock crystal-clear invariants for parsing, undo/redo history, CPU call frames, and shortest-path breadth-first exploration.

- **Stack (LIFO — Last-In, First-Out)**: Think of stacked dinner plates or nested HTML/bracket tags \`{[()]}\`. The innermost tag opened most recently MUST be the very first tag closed. Push and pop operate strictly at the top end in **O(1)**.
- **Queue (FIFO — First-In, First-Out)**: Think of an operating system print buffer or HTTP request queue. Jobs finish strictly in arrival order: new arrivals enqueue at the back, and workers dequeue from the front in **O(1)**.

## 2. Backing Storage Performance: \`list\` vs \`collections.deque\`

| Structure | Order Rule | Optimal Python Container | Tail Push | Remove Active End | Hazard If Misused |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Stack | LIFO | \`list\` | \`append()\` O(1) | \`pop()\` O(1) | Calling \`pop()\` on empty \`list\` raises \`IndexError\` |
| Queue | FIFO | \`collections.deque\` | \`append()\` O(1) | \`popleft()\` O(1) | Calling \`list.pop(0)\` incurs **O(n)** shift |
| Monotonic Stack | Conditional LIFO | \`list\` | While-pop violators | amortized O(1) | Each element enters and exits stack at most once |

\`\`\`python
from collections import deque

def is_balanced(expr: str) -> bool:
    pairs = {")": "(", "]": "[", "}": "{"}
    stack: list[str] = []
    for ch in expr:
        if ch in "([{":
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return len(stack) == 0

for sample in ["({[]})", "([)]", "((("]:
    print(sample, "->", is_balanced(sample))
\`\`\`

## 3. Step-by-Step Stack Trace & Monotonic Stacks

Tracing nested delimiters on \`s = "({[]})"\`:

1. Read \`(\` -> opener -> push -> \`["("]\`
2. Read \`{\` -> opener -> push -> \`["(", "{"]\`
3. Read \`[\` -> opener -> push -> \`["(", "{", "["]\`
4. Read \`]\` -> closer expecting \`[\` -> stack top matches -> pop -> \`["(", "{"]\`
5. Read \`}\` -> closer expecting \`{\` -> stack top matches -> pop -> \`["("]\`
6. Read \`)\` -> closer expecting \`(\` -> stack top matches -> pop -> \`[]\`
7. Loop ends with empty stack -> **valid**! Notice how \`"((("\` exits step 7 with non-empty \`stack\`, cleanly caught by \`return len(stack) == 0\`.

### Beyond Matching: Monotonic Next Greater Element

Stacks also solve "next warmer day" or "next greater value" queries in O(n) total time! Instead of scanning forward O(n^2) for every bar, maintain indices in decreasing order inside the stack; whenever a larger incoming element arrives, pop all smaller waiting bars and record the incoming element as their answer.

\`\`\`python
def next_greater_elements(nums: list[int]) -> list[int]:
    ans = [-1] * len(nums)
    stack: list[int] = []  # holds unresolved indices with decreasing values
    for i, val in enumerate(nums):
        while stack and nums[stack[-1]] < val:
            prev_idx = stack.pop()
            ans[prev_idx] = val
        stack.append(i)
    return ans

print(next_greater_elements([2, 1, 2, 4, 3]))  # [4, 2, 4, -1, -1]
\`\`\`

### Common Pitfalls Checklist
- Guard \`if not stack:\` **before** calling \`stack.pop()\` when encountering closing delimiters.
- Never use Python \`list.pop(0)\` to simulate a BFS queue on graphs larger than a few hundred items; import \`from collections import deque\` for O(1) \`popleft()\`.
`;

const PY_M3_MD = `
## 1. Intuition: Exploiting Contiguous Overlap & Sorted Monotonicity

Many brute-force loops re-examine identical ranges repeatedly or check pairs without utilizing order guarantees. Two Pointers, Sliding Window, and Binary Search eliminate redundant comparisons systematically:

- **Sliding Window**: Whenever a problem asks about contiguous subarrays/substrings of length \`k\` or meeting a monotonic constraint, moving the window right by 1 slot only adds \`nums[right]\` and removes \`nums[left]\`. Re-summing everything inside wastes O(k) work at every step.
- **Two Pointers**: On a **sorted** sequence, testing extremes \`left = 0, right = n - 1\` tells you cleanly whether to discard the entire column/row paired with \`left\` (if sum is too small) or \`right\` (if sum is too large).
- **Binary Search**: On any sorted or monotonic yes/no boundary, evaluating the midpoint \`mid\` cuts remaining uncertainty strictly by half every iteration (**O(log n)**).

## 2. Sliding Window Trace & Complexity Reduction

Compare slicing vs incremental updates across \`n = 100,000\`, \`k = 20,000\`:

| Technique | Work Per Step | Total Operations | Extra Memory |
| :--- | :--- | :--- | :--- |
| Brute-force \`sum(nums[i:i+k])\` | O(k) copy + sum | ~1.6 billion ops | O(k) temp slices |
| Fixed Sliding Window | O(1) add/subtract | ~100,000 ops | **O(1)** scalars |

\`\`\`python
def max_window_sum(nums: list[int], k: int) -> int:
    if k <= 0 or k > len(nums):
        return 0
    window_sum = sum(nums[:k])
    best = window_sum
    for i in range(k, len(nums)):
        window_sum += nums[i] - nums[i - k]
        if window_sum > best:
            best = window_sum
    return best

print(max_window_sum([2, 1, 5, 1, 3, 2], 3))  # 9
\`\`\`

## 3. Loop Invariants in Binary Search (Zero Off-by-One Errors)

Binary Search bugs happen almost exclusively when mixing **closed** boundaries \`[lo, hi]\` with **half-open** updates. Lock down one exact convention before coding exact search:

- **Initialization**: \`lo = 0, hi = len(nums) - 1\` (both ends inclusive).
- **Termination Condition**: \`while lo <= hi:\` (interval still holds at least 1 candidate when \`lo == hi\`).
- **Midpoint Overflow Safe Formula**: \`mid = lo + (hi - lo) // 2\`.
- **Shrinking Branches**: Exclude \`mid\` on both misses (\`lo = mid + 1\` or \`hi = mid - 1\`) so the search window shrinks by at least 1 every single turn and never stalls in an infinite loop when \`lo == hi\`.

\`\`\`python
def lower_bound(nums: list[int], target: int) -> int:
    # Smallest index i where nums[i] >= target (half-open invariant [lo, hi))
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] >= target:
            hi = mid  # mid itself remains a valid candidate
        else:
            lo = mid + 1
    return lo

print("First idx >= 6:", lower_bound([1, 3, 6, 6, 9], 6))  # 2
\`\`\`

### Pitfalls to Double-Check
- Variable-size sliding windows shrink \`while window_invalid:\` using \`nums[left]\` removal and \`left += 1\`. Negative values can break monotonicity unless handled with prefix sums + hash map!
- Never apply opposite-end Two Pointers on unsorted lists expecting sorted elimination.
`;

const PY_M4_MD = `
## 1. Intuition: Call Stack Frames, Trees & Graph Layers

Unlike flat arrays, trees and graphs represent hierarchical branching and general networks of connections. Understanding how execution stacks unwind during **Recursion (DFS)** versus how queues ripple outward in **Breadth-First Search (BFS)** unlocks nearly every pathfinding and structural traversal challenge.

### Every Recursive Algorithm Needs Two Contracts
1. **Base Case**: A trivial input solved directly without recursing (e.g., \`if node is None: return\`).
2. **Strict Progress**: Each recursive call passes a strictly smaller subproblem converging toward that base case.

Remember that every active call occupies a stack frame in RAM containing parameters and local variables. On a deeply skewed linked-list tree of 5,000 nodes, recursion reaches Python's default recursion frame cap (~1,000 frames) and raises \`RecursionError\` unless rewritten iteratively with an explicit \`list\` stack!

## 2. Tree Traversals vs Graph Search Comparison

| Traversal | Order / Backing Structure | Typical Application | Space Complexity |
| :--- | :--- | :--- | :--- |
| Pre-order DFS | Node -> Left -> Right | Cloning trees, prefix serialization | O(h) height |
| In-order DFS | Left -> Node -> Right | Visiting **Binary Search Tree keys sorted ascending** | O(h) height |
| Post-order DFS | Left -> Right -> Node | Deleting nodes safely, subtree size / height bottom-up | O(h) height |
| Level-order BFS | \`collections.deque\` FIFO | Shortest edge count in **unweighted graphs**, layer processing | O(V) width |

\`\`\`python
from collections import deque

def shortest_hops(adj: dict[int, list[int]], start: int, target: int) -> int:
    if start == target:
        return 0
    seen = {start}
    q = deque([(start, 0)])
    while q:
        node, dist = q.popleft()
        for nxt in adj.get(node, []):
            if nxt == target:
                return dist + 1
            if nxt not in seen:
                seen.add(nxt)  # CRITICAL: mark visited AT enqueue time!
                q.append((nxt, dist + 1))
    return -1

graph = {0: [1, 2], 1: [0, 3], 2: [0, 3], 3: [1, 2, 4], 4: [3]}
print("Min hops 0->4:", shortest_hops(graph, 0, 4))  # 3
\`\`\`

## 3. Why Visited Marking Happens at Enqueue Time in BFS

Imagine vertex \`3\` connects to BOTH \`1\` and \`2\` at hop distance \`1\`. When BFS pops \`1\`, it discovers neighbor \`3\`. If we postpone \`seen.add(3)\` until \`3\` is later popped off the queue, then popping \`2\` also sees \`3\` unvisited and enqueues a duplicate copy of \`3\`! On dense grid graphs, missing enqueue-time marking explodes queue size exponentially into memory overflow. Always execute \`seen.add(nxt)\` on the exact same line you push \`nxt\` onto \`deque\`.

\`\`\`python
class TreeNode:
    def __init__(self, val: int, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def inorder(root: TreeNode | None) -> list[int]:
    if root is None:
        return []
    return inorder(root.left) + [root.val] + inorder(root.right)

bst = TreeNode(5, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(8))
print("Sorted BST keys:", inorder(bst))  # [1, 2, 3, 5, 8]
\`\`\`

## 4. Call-Stack Depth Limits, Cycle Detection & Directed Graph Traversal

Recursive tree traversals remain completely safe when trees are roughly balanced because height $h \approx \log_2 n$ (under 30 frames even for one billion nodes!). However, inserting strictly ascending values \`1, 2, 3, ..., 5000\` into an unbalanced Binary Search Tree degenerates into a linked list of height $n$. Because CPython enforces a default recursion limit of \`1000\` frames (\`sys.getrecursionlimit()\`), deep recursive DFS triggers \`RecursionError\`.

In production graph algorithms, switch deep traversals to an **explicit iterative stack** (\`stack = [start]\`) so heap memory scales smoothly across millions of vertices without exhausting OS stack frames:

- **Undirected Cycle Check**: Track \`seen\` at enqueue/push time and reject neighbors other than \`parent\`. If you encounter an already visited node that is not the immediate parent edge, a cycle exists.
- **Directed Cycle Detection (3-Color DFS)**: Track states \`0 = unvisited\`, \`1 = visiting (on active path)\`, \`2 = visited (settled)\`. A back-edge hitting any state-\`1\` ancestor confirms a directed dependency cycle, whereas hitting state-\`2\` is merely a harmless cross/forward edge in a DAG!
- **Adjacency List vs Adjacency Matrix**: Real-world social graphs and road networks are sparse ($|E| \ll |V|^2$). Representing them as \`dict[int, list[int]]\` uses \`O(V + E)\` space rather than blowing up to \`O(V^2)\` memory.

### Quick Module 4 Checklist
1. Can you explain why BST In-order traversal produces ascending order? Because every left subtree stores strictly smaller keys and every right subtree stores strictly larger keys recursively.
2. When choosing between BFS and DFS, pick BFS for shortest unweighted paths or level-by-level grouping, and DFS for backtracking, topological ordering, or full component exploration.
3. Never mutate \`seen\` lazily at queue pop time—always mark visited immediately when pushing into \`deque\`.
`;

const PYCORE_M1_B_MD = `
## 1. Objects, References & Memory Binding in Python

In static languages like C++, declaring \`int x = 5;\` allocates an integer container cell labeled \`x\`. In Python, variables work completely differently: **values live as typed runtime objects on the heap, and variable names act strictly as reference tags pointing to objects**.

- When \`a = [1, 2]\` runs, Python creates a \`list\` object in memory and attaches tag \`a\`.
- When \`b = a\` executes next, Python does **not** copy \`[1, 2]\`! It attaches a second tag \`b\` to the exact same object (\`a is b\` evaluates \`True\`).
- Reassigning \`b = [9]\` rebinds tag \`b\` to a brand new list, leaving \`a\` untouched. Mutating \`b.append(3)\`, however, alters the shared object visible through \`a\`!

## 2. Slicing Mechanics & Step Indexing

Zero-indexed sequences (\`str\`, \`list\`, \`tuple\`) support negative indexing from the end (\`-1\` = last item) and half-open slicing \`seq[start:stop:step]\` (including \`start\`, excluding \`stop\`):

| Expression | Meaning | Result on \`"CortexLearn"\` | Safe Out-of-Bounds? |
| :--- | :--- | :--- | :--- |
| \`s[0:6]\` | Slice indices 0..5 | \`"Cortex"\` | Yes (slices clamp cleanly) |
| \`s[-5:]\` | Last 5 characters | \`"Learn"\` | Yes |
| \`s[::2]\` | Every 2nd character | \`"CreLan"\` | Yes |
| \`s[::-1]\` | Reversed copy | \`"nraeLxetroC"\` | Yes |
| \`s[99]\` | Direct single index | Raises \`IndexError\` | No — check length first |

\`\`\`python
title = "   Cortex   Learn   Python   "
tokens = title.strip().lower().split()
for idx, word in enumerate(tokens, start=1):
    print(f"word {idx}: {word} (slug='{ '-'.join(tokens[:idx]) }')")
\`\`\`

## 3. Clean Loop Idioms, Truthiness & Comparisons

Avoid C-style manual index loops (\`i = 0; while i < len(arr):\`) when iterating Python sequences:
- Use \`for item in items:\` when only elements matter.
- Use \`for idx, item in enumerate(items):\` when both index and item are needed.
- Use \`for a, b in zip(xs, ys):\` when walking paired arrays simultaneously.

Also guard **truthiness traps**: numeric \`0\`, empty strings \`""\`, and \`[]\` evaluate \`False\` in boolean \`if val:\` checks! Whenever \`0\` or \`""\` are valid inputs distinct from absent data, always check \`if val is not None:\`.

## 4. Immutability (\`str\` vs \`list\`) & String Join Efficiency

Strings in Python are strictly **immutable**. Writing \`s[0] = "X"\` raises \`TypeError\`, and repeated loop concatenation \`out = out + token\` allocates a brand-new string object on every step, copying all previous characters again in **O(n^2)** cumulative time! Whenever assembling text dynamically across loops:
1. Collect fragments inside a Python \`list[str]\` using \`parts.append(token)\` (amortized **O(1)** per append).
2. Join the final buffer in a single **O(n)** linear pass with \`separator.join(parts)\`.

## 5. Equality (\`==\`) vs Object Identity (\`is\`)

Never compare integers or strings using \`a is b\`. The \`==\` operator invokes \`__eq__\` to test **value equality** (do these two strings contain identical characters?), whereas \`is\` compares **raw memory addresses** (\`id(a) == id(b)\`). CPython caches tiny integers \`[-5, 256]\` internally, creating deceptive illusion bugs where \`256 is 256\` passes locally while \`300 is 300\` returns \`False\` depending on bytecode constant folding! Reserve \`is\` and \`is not\` exclusively for singletons: \`None\`, \`True\`, and \`False\`.

### Module 1 Foundations Recap
- Variables bind labels to heap objects; assignment copies pointers, never deep data structures.
- Half-open slices \`seq[start:stop:step]\` clamp safely past sequence bounds instead of raising \`IndexError\`.
- Prefer \`enumerate\`, \`zip\`, and \`"".join(parts)\` for linear, idiomatic Python.
`;

const PYCORE_M1_NOTES_MD = `
## 1. Pure Functions, Signatures & LEGB Scope Resolution

Writing reliable scripts starts with splitting messy I/O (\`sys.stdin\`, file paths, HTTP calls) from deterministic, side-effect-free pure functions. Pure helpers accept inputs directly via parameters and compute return values without mutating global variables, making unit verification instantaneous.

Python resolves every bare identifier dynamically following strict **LEGB precedence**:
1. **Local (L)**: Parameters and variables assigned inside the current \`def\` block.
2. **Enclosing (E)**: Variables bound in outer nested closures (\`nonlocal\`).
3. **Global (G)**: Module-level definitions (\`global\`).
4. **Built-in (B)**: Names preloaded by Python (\`len\`, \`sorted\`, \`sum\`, \`int\`).

Never shadow built-in names like \`list = ...\`, \`str = ...\`, or \`dict = ...\` inside local scope, as doing so overwrites constructor calls later in the function!

## 2. Avoiding the Classic Mutable Default Argument Bug

One of Python's most notorious beginner traps arises when placing a mutable literal (\`[]\`, \`{}\`, \`set()\`) directly in a \`def\` signature. Python evaluates parameter default expressions **exactly ONCE when the \`def\` block executes at module load**, NOT every time the function is called.

\`\`\`python
# BROKEN: bucket=[] is allocated ONCE and shared across ALL calls!
def bad_append(tag: str, bucket: list[str] = []) -> list[str]:
    bucket.append(tag)
    return bucket

# SAFE: initialize a fresh container inside the body when None
def safe_append(tag: str, bucket: list[str] | None = None) -> list[str]:
    if bucket is None:
        bucket = []
    bucket.append(tag)
    return bucket

print("bad:", bad_append("a"), bad_append("b"))     # ['a', 'b'] ['a', 'b']!
print("safe:", safe_append("a"), safe_append("b"))  # ['a'] ['b']
\`\`\`

### Parameter Design Guidelines

| Pattern | Signature Example | Behavior |
| :--- | :--- | :--- |
| Safe optional container | \`items: list[str] \| None = None\` | Creates isolated fresh list per omitted invocation |
| Keyword-only boolean flags | \`def parse(text: str, *, strict: bool = True)\` | Prevents confusing positional \`parse(s, True, False)\` calls |
| Exact whitespace splitting | \`raw.split()\` | Handles tabs, newlines, and runs of spaces cleanly vs \`split(" ")\` |

## 3. Return Contracts, Early Guards & Single-Responsibility Helpers

Notice how flat functions beat deeply nested \`if/else\` pyramids. Placing **early guard clauses** at the top of a helper (\`if not tokens: return ""\`) eliminates excessive indentation and documents invalid boundary cases immediately before core transformation logic begins.

\`\`\`python
def normalize_slug(raw_title: str, *, max_words: int = 6) -> str:
    tokens = [part.strip("-_") for part in raw_title.lower().split() if part.strip("-_")]
    if not tokens:
        return "untitled"
    return "-".join(tokens[:max_words])

print(normalize_slug("  Clean   Python_Core 101  "))  # clean-python_core-101
\`\`\`

## 4. Variadic \`*args\`, \`**kwargs\`, and Clean Type Annotations

When designing flexible adapters or decorators, \`*args\` packs arbitrary extra positional inputs into a \`tuple\`, while \`**kwargs\` packs keyword arguments into a \`dict\`. Add explicit parameter and return annotations (\`-> list[str]\`, \`-> int | None\`) so IDEs catch type mismatches before runtime! Remember that annotations are documentation and static analysis metadata—CPython itself does not coerce runtime arguments based on type hints unless validated explicitly via Pydantic or runtime checks.

### Module 2 Key Takeaways
- Keep I/O isolated at application edges so core transformation helpers stay pure and trivially unit-testable.
- Never leak mutable container defaults across calls; always use \`None\` sentinel initialization inside the body.
- Enforce keyword-only boolean options with \`*\` so call sites read clearly without guessing positional meaning.
`;

const PYCORE_M2_MD = `
## 1. Collections & Structural Mutability in Depth

Choosing the right Python built-in container shapes both runtime performance and correctness guarantees:

| Type | Ordered? | Mutable? | Hashable? | Avg Lookup | Ideal Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| \`list\` | Yes | Yes | No | O(1) index / O(n) value | Dynamic stacks, ordered streams |
| \`tuple\` | Yes | No | If elements hashable | O(1) index / O(n) value | Fixed records, composite \`dict\` keys |
| \`set\` | Unordered | Yes | Elements hashable | **O(1)** membership | Fast deduplication, set intersection |
| \`dict\` | Insertion order | Yes | Keys hashable | **O(1)** lookup/update | Hash maps, indexes, frequency counters |

## 2. Aliasing Pitfall: Nested Matrix Initialization

Because \`[item] * n\` replicates references to the exact same object \`n\` times, initializing a 2D grid as \`grid = [[0] * 3] * 4\` creates **four aliases to one identical row list**! Updating \`grid[0][1] = 9\` mutates all four rows silently. Always initialize multi-row buffers using independent list comprehensions:

\`\`\`python
wrong = [[0] * 3] * 3
wrong[0][0] = 99
print("Aliased matrix:", wrong)  # [[99, 0, 0], [99, 0, 0], [99, 0, 0]]!

right = [[0] * 3 for _ in range(3)]
right[0][0] = 99
print("Independent rows:", right)  # [[99, 0, 0], [0, 0, 0], [0, 0, 0]]
\`\`\`

## 3. Grouping Patterns & Sorting Keys Deterministically

When turning unsorted event logs like \`student:course\` into clean indexed dictionaries, \`collections.defaultdict(set)\` creates missing buckets automatically on first access and removes duplicate enrollments in O(1). Notice that iterating \`sorted(by_course)\` guarantees canonical lexicographic output regardless of input ordering.

\`\`\`python
from collections import Counter, defaultdict

events = [
    ("cs101", "ada"),
    ("math204", "linus"),
    ("cs101", "grace"),
    ("cs101", "ada"),  # duplicate enrollment
]

rosters: dict[str, set[str]] = defaultdict(set)
for course_id, student in events:
    rosters[course_id].add(student)

counts = Counter({cid: len(members) for cid, members in rosters.items()})
for cid in sorted(rosters):
    print(f"{cid}: {sorted(rosters[cid])} (total={counts[cid]})")
\`\`\`

## 4. Shallow vs Deep Copying & Dictionary Merging

Calling \`clone = original.copy()\` produces a **shallow copy**: outer keys belong to \`clone\`, yet nested list values inside \`original["tags"]\` still share the same heap references! Mutating \`clone["tags"].append("new")\` mutates \`original["tags"]\` too. Whenever cloning nested state dictionaries safely, call \`copy.deepcopy(original)\` or construct fresh sub-collections explicitly.

Also remember Python 3.9+ dict merge syntax \`merged = defaults | overrides\`: right-hand keys cleanly overwrite matching left-hand keys in one readable expression without mutating \`defaults\` in place!

### Module 3 Key Takeaways
1. Reach for \`set\` whenever checking membership repeatedly inside loops (\`O(1)\` vs list's \`O(n)\`).
2. Initialize 2D grids via list comprehensions (\`[[0] * cols for _ in range(rows)]\`), never \`* rows\`.
3. Use \`defaultdict(set)\` and \`Counter\` from \`collections\` to collapse grouping boilerplate cleanly.

## 5. Safe Lookup Patterns: \`.get()\` vs Direct Subscript & Set Algebra

Accessing \`config["timeout"]\` raises an unhandled \`KeyError\` whenever a key is optional or omitted from parsed configuration JSON. Instead, call \`timeout = config.get("timeout", 30)\` to supply a clean fallback without inserting anything into \`config\`. When comparing two cohorts—such as enrolled users \`a = {"ada", "linus"}\` versus active users \`b = {"linus", "grace"}\`—express mathematical set relations concisely in linear time:
- \`a & b\` (**Intersection**): elements present in both sets (\`{"linus"}\`).
- \`a - b\` (**Difference**): enrolled users who have not yet activated (\`{"ada"}\`).
- \`a | b\` (**Union**): distinct combined membership across both cohorts.
`;

const PYCORE_M3_MD = `
## 1. Error Philosophy: EAFP vs LBYL

Software systems face noisy files, malformed user inputs, and unexpected network drops. Two error-handling philosophies compete across languages:
- **LBYL (Look Before You Leap)**: Explicitly check preconditions beforehand (\`if raw.isdigit(): ...\`). Notice simple checks often miss negative numbers (\`"-42".isdigit()\` is \`False\`!) or race conditions on files (Time-of-Check to Time-of-Use TOCTOU).
- **EAFP (Easier to Ask Forgiveness than Permission)**: Attempt the operation directly inside a narrow \`try:\` block and catch the exact failure type (\`except ValueError:\`).

## 2. Full Anatomy of \`try / except / else / finally\`

Each branch plays a sharply separated role:
1. **\`try:\`**: Minimal lines that might fail for the specific reason you intend to handle.
2. **\`except SpecificError:\`**: Recovery branch. **Never write bare \`except:\`** or overly broad \`except Exception:\` unless re-raising or logging at an outer server boundary — otherwise typo bugs like \`NameError\` vanish silently!
3. **\`else:\`**: Follow-up logic running **only when \`try:\` raised no exception**. Keeping post-parse code in \`else:\` ensures bugs inside processing code are not misclassified as parse errors.
4. **\`finally:\`**: Cleanup guaranteed even on early returns or unexpected crashes.

\`\`\`python
def safe_parse_ledger(lines: list[str]) -> tuple[int, int]:
    total = 0
    skipped = 0
    for ln in lines:
        s = ln.strip()
        if not s:
            continue
        try:
            amount = int(s)
        except ValueError:
            skipped += 1
        else:
            total += amount
    return total, skipped

print(safe_parse_ledger(["100", "bad", "-25", "", "abc"]))  # (75, 2)
\`\`\`

### Context Managers (\`with ...\`)
Always open files, locks, and temporary resources using \`with open(path, encoding="utf-8") as handle:\`. Even if an exception aborts mid-loop, Python invokes \`handle.__exit__()\` automatically to close OS descriptors without handle leaks.

## 3. Custom Exceptions, \`raise ... from err\`, and Structured Parsing

Notice why production APIs preserve error causality instead of erasing root stack traces:

\`\`\`python
class ConfigParseError(Exception):
    pass

def parse_port(raw_value: str) -> int:
    cleaned = raw_value.strip()
    try:
        port = int(cleaned)
    except ValueError as exc:
        raise ConfigParseError(f"Invalid port integer: {cleaned!r}") from exc
    if not (1 <= port <= 65535):
        raise ConfigParseError(f"Port out of range [1, 65535]: {port}")
    return port

for sample in ("8080", "0", "abc"):
    try:
        print("Bound port:", parse_port(sample))
    except ConfigParseError as err:
        print("Config error:", err)
\`\`\`

### Debugging Checklist for Exception Handling
| Mistake | Symptom | Clean Fix |
| :--- | :--- | :--- |
| Bare \`except:\` | Catches \`KeyboardInterrupt\` and typos (\`NameError\`) | Catch narrow exception tuples \`except (ValueError, KeyError):\` |
| Giant \`try:\` block | Hides which line failed or swallows post-parse bugs | Keep \`try:\` minimal; put follow-up code inside \`else:\` |
| Missing encoding | Windows CP1252 fails reading UTF-8 transcripts | Always pass \`encoding="utf-8"\` in \`open(...)\` |

### Module 4 Key Takeaways
1. Embrace EAFP with specific exception types instead of brittle multi-branch string pre-checks.
2. Put happy-path follow-up logic inside \`else:\` and resource cleanup inside \`with\` or \`finally:\`.
3. Chain domain errors using \`raise CustomError(...) from exc\` so debugging diagnostics keep full tracebacks.

## 4. Cross-Platform Paths With \`pathlib\` & Strict JSON Decoding

Never concatenate file system paths manually using \`folder + "/" + filename\`, which silently breaks Windows UNC/backslash separators or trailing slashes. Use standard-library \`from pathlib import Path\` (\`data_dir / "metrics.json"\`) so paths resolve cleanly across Windows, macOS, and Linux containers. When ingesting external JSON configs, wrap \`json.loads(raw_text)\` inside \`try ... except json.JSONDecodeError:\` and inspect \`data.get("field")\` defensively so corrupted payloads produce actionable diagnostics rather than raw stack traces.
`;

const PYCORE_M4_MD = `
## 1. Lazy Stream Processing With \`yield\` Generators

Imagine scanning a 5 GB application access log filtering error statuses and computing total latency. Building an intermediate list via list comprehension (\`[parse(line) for line in f]\`) buffers every row in memory at once. Replacing \`def\` \`return [...]\` with **\`yield\`** pauses execution between elements and resumes right where it left off on the next pull, running in **O(1) peak auxiliary memory**:

\`\`\`python
from dataclasses import dataclass

@dataclass(frozen=True)
class MetricSample:
    service: str
    latency_ms: int

def high_latency_values(samples: list[MetricSample], threshold: int):
    for item in samples:
        if item.latency_ms >= threshold:
            yield item.latency_ms

batch = [MetricSample("api", 40), MetricSample("db", 210), MetricSample("auth", 155)]
count = 0
total = 0
for val in high_latency_values(batch, 150):
    count += 1
    total += val
print(f"count={count} sum={total}")
\`\`\`

## 2. Watch Out for Single-Pass Iterator Exhaustion!

A Python generator object is a **single-use forward iterator** — NOT a reusable list container. Running \`count = len(list(gen))\` consumes every yielded element to completion; calling \`total = sum(gen)\` on the same \`gen\` immediately returns \`0\`! Whenever two metrics (like count AND sum) depend on a stream, accumulate both together inside a single \`for val in gen:\` loop.

## 3. Clean Value Models With \`@dataclass\`

Traditional boilerplate classes repeat \`self.a = a\` manually across \`__init__\`, \`__repr__\`, and \`__eq__\`. Applying \`@dataclass\` (or \`@dataclass(frozen=True)\` when records should behave as hashable immutable values) generates clean constructors, equality comparisons, and readable string formats automatically while preserving static type hints cleanly.

### Generator Pipeline Composition Example

Multiple generator stages chain cleanly into streaming UNIX-style data pipelines without allocating a single intermediate array:

\`\`\`python
def non_empty_lines(raw_rows):
    for row in raw_rows:
        cleaned = row.strip()
        if cleaned and not cleaned.startswith("#"):
            yield cleaned

def parse_scores(lines):
    for line in lines:
        name, pts = line.split(":")
        yield name.strip(), int(pts.strip())

raw = ["# header comment", "ada: 98", "   ", "linus: 95", "grace: 100"]
best_name, best_score = max(parse_scores(non_empty_lines(raw)), key=lambda pair: pair[1])
print(f"Top scorer: {best_name} ({best_score})")  # Top scorer: grace (100)
\`\`\`

### Mutable vs Frozen \`@dataclass\` Decisions
- **Use \`@dataclass(frozen=True)\`** for events, DTOs, coordinates, and cache keys: instances become immutable AND safely hashable inside \`set\` / \`dict\` keys!
- **Use standard \`@dataclass\` with \`field(default_factory=list)\`** when entities accumulate mutable per-instance children without sharing list defaults across instances.
- **Keep generator pipelines single-pass**: accumulate count, min, max, and sum inside one \`for\` iteration whenever reading lazy streams.

## 4. Generator Expressions & Safe Dataclass Defaults in Practice

Just as list comprehensions \`[x * 2 for x in nums]\` build lists eagerly, swapping square brackets for parentheses creates a lazy **generator expression** \`sum(x * 2 for x in nums)\` using O(1) extra RAM! Notice in functions returning large sums or \`any(...)\` / \`all(...)\` short-circuit predicates, Python evaluates generator items strictly until finding the first witness, avoiding scanning remaining elements unnecessarily.

\`\`\`python
from dataclasses import dataclass, field

@dataclass
class TaskQueue:
    name: str
    items: list[str] = field(default_factory=list)

q1 = TaskQueue("alpha")
q2 = TaskQueue("beta")
q1.items.append("job-1")
print(q1.items, q2.items)  # ['job-1'] [] — completely isolated per instance!
\`\`\`

Notice how combining \`yield\` pipelines with typed \`@dataclass\` domain models transforms fragile ad-hoc script glue into self-documenting, memory-bounded stream processors ready for testing and production monitoring.
`;

function buildPythonDsaCourse() {
  const jsAlgoHash = extractJsAlgoOverview();
  return {
    id: 'python-dsa',
    slug: 'python-dsa-mastery',
    title: 'Python & Data Structures Mastery',
    track: 'Python & DSA',
    category: 'Data Structures',
    level: 'Beginner',
    description:
      'Complete university-grade DSA curriculum from scratch: RAM & Big-O foundations, hash tables, stacks & monotonic queues, two pointers & sliding windows, binary search, recursion, BSTs & graph BFS, coding labs, quick revision flashcards, and timed exams.',
    estimatedHours: 18,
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
      badge: 'DSA · PYTHON',
      kicker: 'ARRAYS · STACKS · GRAPHS',
      headline: 'DSA With Python',
      codeSnippet: 'OpenDSA + MIT',
      motif: 'dsa',
    },
    attribution: {
      sourceName: 'Adapted from OpenDSA & trekhleb/javascript-algorithms Curricula',
      sourceUrl: 'https://github.com/trekhleb/javascript-algorithms',
      license: 'MIT License',
    },
    modules: [
      {
        id: 'py-m1',
        title: 'Arrays, Hashing & Complexity Foundations',
        summary: 'RAM indexing, Big-O growth curves, hash collisions, and single-pass O(1) complement maps.',
        items: [
          {
            id: 'py-m1-notes',
            type: 'notes',
            title: 'Memory Layout, Big-O & Hash Table Lookup',
            readMins: 14,
            markdown: `${PY_M1_MD}\n\n---\n### Open-Source Hash Table Context\n${jsAlgoHash}`.trim(),
          },
          {
            id: 'py-m1-quiz',
            type: 'quiz',
            title: 'Memory, Big-O & Hashing Check',
            passScore: 75,
            questions: [
              { id: 'py-q1', prompt: 'Why does `arr[k]` take O(1) time in a contiguous array regardless of length?', options: ['Python binary searches indexes', 'Address computes directly as `base + k * pointer_bytes`', 'Arrays hash integers automatically', 'Trees balance pointers'], correctIndex: 1, explanation: 'Contiguous memory calculates direct byte offsets in one step.' },
              { id: 'py-q2', prompt: 'What is the worst-case time complexity of scanning `if x in some_list:` inside an `n`-element loop?', options: ['O(1)', 'O(n)', 'O(n log n)', 'O(n^2)'], correctIndex: 3, explanation: 'Linear `in` scan on a `list` repeated `n` times produces O(n^2).' },
              { id: 'py-q3', prompt: 'In Two Sum, why check `target - num in seen` BEFORE inserting `seen[num] = i`?', options: ['Dictionaries disallow updates', 'Prevents matching an element with itself when `2 * num == target`', 'Python reverses order otherwise', 'To sort duplicates'], correctIndex: 1, explanation: 'Inserting first matches the same index against itself on half-target elements.' },
              { id: 'py-q4', prompt: 'What is the time cost of `arr.pop(0)` on a Python list of length `n`?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correctIndex: 2, explanation: 'Popping index 0 forces all remaining `n - 1` references to shift left by one slot.' },
              { id: 'py-q-extra5', prompt: 'Which container CANNOT safely serve as a Python `dict` key or `set` item?', options: ['`int`', '`str`', '`tuple` of ints', '`list` of ints'], correctIndex: 3, explanation: 'Mutable lists lack invariant hashes and raise `TypeError: unhashable type`.' },
            ],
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
            starterCode: `import sys\n\ndef two_sum(nums, target):\n    # TODO: use a dict for O(n) complement lookup\n    pass\n\nif __name__ == "__main__":\n    data = sys.stdin.read().strip().splitlines()\n    if len(data) >= 2:\n        nums = list(map(int, data[0].split()))\n        target = int(data[1].strip())\n        res = two_sum(nums, target)\n        print(" ".join(map(str, res)))\n`,
          },
          {
            id: 'py-m1-exam',
            type: 'exam',
            title: 'Module 1 Checkpoint Exam: Hashing & Complexity',
            durationMins: 18,
            passScore: 75,
            questions: [
              { id: 'py-e1', prompt: 'Which structure enables expected O(1) lookup by key in Python?', options: ['Linked list', 'Hash map (`dict`)', 'Unsorted tuple', 'Min-heap'], correctIndex: 1, explanation: 'Open-address hash tables map keys directly into array buckets.' },
              { id: 'py-e2', prompt: 'Cost of scanning `n` items while checking membership in a `set`?', options: ['O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'], correctIndex: 1, explanation: 'Each O(1) set lookup across `n` steps totals O(n).' },
              { id: 'py-e3', prompt: 'For `nums = [3, 2, 4], target = 6`, what indices solve Two Sum?', options: ['[0, 0]', '[0, 1]', '[1, 2]', '[0, 2]'], correctIndex: 2, explanation: '`2 + 4 = 6` at indices 1 and 2.' },
              { id: 'py-e4', prompt: 'Why are lists disallowed as dictionary keys?', options: ['Strings are slower', 'Lists are mutable so their hash could change after insertion', 'Python ints are unsigned', 'Lists exceed 8 bytes'], correctIndex: 1, explanation: 'Keys must keep constant hashes across their lifetime in the table.' },
              { id: 'py-e5', prompt: 'Big-O simplification for `5*n^2 + 80*n + 4000`?', options: ['O(4000)', 'O(n)', 'O(n^2)', 'O(n^3)'], correctIndex: 2, explanation: 'Dominant asymptotic term wins (`n^2`).' },
              { id: 'py-e6', prompt: 'Why separate pure logic functions from `sys.stdin` I/O?', options: ['`stdin` disables dicts', 'Enables isolated deterministic testing of edge cases', 'Strings fail in `main`', 'Uses fewer RAM slots'], correctIndex: 1, explanation: 'Pure functions decouple core logic cleanly from input parsing.' },
              { id: 'py-e7', prompt: 'What happens if hash table load factor grows near 100%?', options: ['Probing chains lengthen until rehashing restores O(1) expected buckets', 'Arrays convert to graphs', 'Python sorts keys automatically', 'Collisions raise ZeroDivisionError'], correctIndex: 0, explanation: 'CPython resizes hash arrays proactively to keep collision chains short.' },
              { id: 'py-e8', prompt: 'Which Python call executes in O(1) amortized time?', options: ['`nums.insert(0, 9)`', '`nums.append(9)`', '`9 in nums` (unsorted list)', '`nums.pop(0)`'], correctIndex: 1, explanation: 'Appending fills over-allocated tail capacity without shifting elements.' },
              { id: 'py-e9', prompt: 'Cost of sorting `n` integers with Python built-in `sorted()` (Timsort)?', options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(n^2)'], correctIndex: 2, explanation: 'Timsort runs worst-case O(n log n) and preserves equal-key stability.' },
              { id: 'py-e10', prompt: 'What extra memory does single-pass complement hashing consume at most?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], correctIndex: 2, explanation: 'Up to `n - 1` entries sit inside `seen` in worst case.' },
            ],
          },
        ],
      },
      {
        id: 'py-m2',
        title: 'Stacks, Queues & Monotonic Patterns',
        summary: 'LIFO/FIFO discipline, collections.deque efficiency, balanced delimiters, and monotonic next-greater patterns.',
        items: [
          {
            id: 'py-m2-notes',
            type: 'notes',
            title: 'LIFO Stacks, FIFO Deques & Monotonic Stacks',
            readMins: 12,
            markdown: PY_M2_MD.trim(),
          },
          {
            id: 'py-m2-quiz',
            type: 'quiz',
            title: 'Stacks & Deques Concept Check',
            passScore: 75,
            questions: [
              { id: 'py-q5', prompt: 'Why does `"([)]"` return `False` even when open/close counts match?', options: ['Violates LIFO nesting: `[` sits above `(` when `)` arrives', 'Counts mismatch', 'Brackets forbid nesting', 'Deques fail'], correctIndex: 0, explanation: 'Inner `[` must close before outer `(` can close.' },
              { id: 'py-q6', prompt: 'Which container provides O(1) pop from BOTH ends?', options: ['list', 'tuple', 'collections.deque', 'set'], correctIndex: 2, explanation: 'Double-ended queue (`deque`) supports O(1) `pop()` and `popleft()`.' },
              { id: 'py-q7', prompt: 'What does a non-empty stack at the end of valid-parentheses mean?', options: ['Balanced', 'Unclosed opening bracket remains', 'Extra closer existed', 'Whitespace bug'], correctIndex: 1, explanation: 'Remaining items were opened without matching closers.' },
              { id: 'py-q-m2-4', prompt: 'Why does monotonic stack next-greater element run in O(n) despite having an inner `while` loop?', options: ['Every element index enters AND pops the stack at most ONCE across the full run', 'Because `while` executes at most twice', 'It skips negative values', 'Sorting runs first'], correctIndex: 0, explanation: 'Amortized push/pop count never exceeds `2n`.' },
              { id: 'py-q-m2-5', prompt: 'What exception fires if you invoke `stack.pop()` when `stack == []`?', options: ['KeyError', 'ValueError', 'IndexError', 'TypeError'], correctIndex: 2, explanation: 'Check `if not stack:` before calling `pop()` on closing brackets.' },
            ],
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
        title: 'Two Pointers, Sliding Window & Binary Search',
        summary: 'Eliminate redundant slice work cleanly and master loop invariants in binary search.',
        items: [
          {
            id: 'py-m3-notes',
            type: 'notes',
            title: 'Invariant Thinking: Windows, Two Pointers & Binary Search',
            readMins: 13,
            markdown: PY_M3_MD.trim(),
          },
          {
            id: 'py-m3-quiz',
            type: 'quiz',
            title: 'Two Pointers & Binary Search Quiz',
            passScore: 75,
            questions: [
              { id: 'py-q8', prompt: 'Max comparisons needed by Binary Search on 1,024 sorted items?', options: ['11', '128', '512', '1024'], correctIndex: 0, explanation: '`log2(1024) = 10` halvings plus final equality step.' },
              { id: 'py-q9', prompt: 'Why replace `sum(nums[i:i+k])` with a sliding accumulator?', options: ['Avoids O(k) slice/re-sum per index -> drops O(n*k) to O(n)', 'Lists reject slices', 'Reverses sign', 'Requires tuple'], correctIndex: 0, explanation: 'Incrementally adding incoming and subtracting outgoing takes O(1) per shift.' },
              { id: 'py-q10', prompt: 'Why update `lo = mid + 1` or `hi = mid - 1` inside closed `while lo <= hi:` search?', options: ['Skips even numbers', 'Prevents infinite loops when `lo == hi` after checking `mid`', 'Doubles range', 'Prevents overflow in floats'], correctIndex: 1, explanation: 'Leaving checked `mid` inside `[lo, hi]` stalls termination at single elements.' },
              { id: 'py-q-m3-4', prompt: 'When is opposite-end Two Pointers (`left=0, right=n-1`) INVALID for Two Sum?', options: ['Array is unsorted', 'Array contains duplicate integers', 'Target is odd', 'Length exceeds 100'], correctIndex: 0, explanation: 'Two-pointer step elimination depends strictly on monotonic sorted values.' },
              { id: 'py-q-m3-5', prompt: 'In `[1, 3, 5, 7, 9]`, what does `lower_bound(nums, 6)` return?', options: ['1', '2', '3', '4'], correctIndex: 2, explanation: 'Index `3` (`nums[3] = 7`) is the first element `>= 6`.' },
            ],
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
        id: 'py-m4',
        title: 'Recursion, Binary Trees & Graph Traversals',
        summary: 'Recursion call stack unwinding, BST in-order traversal, and enqueue-visited BFS shortest paths.',
        items: [
          {
            id: 'py-m4-notes',
            type: 'notes',
            title: 'Call Stack Frames, BST Traversals & BFS/DFS Search',
            readMins: 13,
            markdown: PY_M4_MD.trim(),
          },
          {
            id: 'py-m4-quiz',
            type: 'quiz',
            title: 'Trees & Graph Traversal Check',
            passScore: 75,
            questions: [
              { id: 'py-q11', prompt: 'Which traversal visits Binary Search Tree keys in ascending sorted order?', options: ['Pre-order', 'In-order (Left -> Root -> Right)', 'Post-order', 'Level-order'], correctIndex: 1, explanation: 'BST property places smaller keys left and larger keys right.' },
              { id: 'py-q12', prompt: 'Why must BFS mark `seen.add(nxt)` right when enqueueing rather than after popping?', options: ['Prevents duplicate vertices entering the queue multiple times across dense neighbors', 'Sets reject popping', 'Python sorts queues', 'Graphs ban cycles automatically'], correctIndex: 0, explanation: 'Deferring marking allows neighboring depth-d nodes to enqueue duplicates repeatedly.' },
              { id: 'py-q-m4-3', prompt: 'Which graph algorithm finds minimum edge hops in an UNWEIGHTED graph?', options: ['Depth-First Search', 'Breadth-First Search (`deque`)', 'Random Walk', 'In-order traversal'], correctIndex: 1, explanation: 'BFS visits nodes level by increasing hop distance.' },
              { id: 'py-q-m4-4', prompt: 'Recursion stack space on a completely skewed `n`-node tree?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], correctIndex: 2, explanation: 'Skewed linear height `n` stacks `n` concurrent activation frames.' },
              { id: 'py-q-m4-5', prompt: 'What happens when a recursive helper misses its base case?', options: ['Returns `None` safely', 'Terminates after 2 steps', 'Exhausts call stack raising `RecursionError`', 'Optimizes into a loop'], correctIndex: 2, explanation: 'Infinite frame nesting exhausts stack limit.' },
            ],
          },
          {
            id: 'py-m4-lab',
            type: 'lab',
            title: 'Lab 4: Graph Shortest Unweighted Path (BFS)',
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
        id: 'py-m5',
        title: 'Quick DSA Revision & Final Certification Exam',
        summary: 'DSA pattern-selection matrix, traps checklist, active-recall flashcards, and Final Exam.',
        items: [
          {
            id: 'py-m5-rev',
            type: 'revision',
            title: 'Quick Revision: DSA Pattern Matrix & Flashcards',
            estimatedMins: 10,
            summaryPoints: [
              'Pair sums / frequencies -> Hash Map O(n).',
              'Nested scopes / next greater -> Stack O(n).',
              'Shortest unweighted hops -> BFS (`deque`) O(V + E).',
              'Sorted bounds -> Binary Search O(log n).',
            ],
            referenceTables: [
              {
                id: 'dsa-matrix',
                title: 'Algorithm Pattern Matrix',
                headers: ['Pattern', 'Time', 'Space', 'Clue'],
                rows: [
                  ['Hash Map', 'O(n)', 'O(n)', 'Exact complement or counts'],
                  ['Sliding Window', 'O(n)', 'O(1)', 'Contiguous span'],
                  ['Binary Search', 'O(log n)', 'O(1)', 'Sorted or monotonic check'],
                  ['BFS', 'O(V + E)', 'O(V)', 'Minimum edge steps'],
                ],
              },
            ],
            commonMistakes: [
              { mistake: '`x in list` or `list.pop(0)` inside loop', whyItFails: 'Turns linear passes quadratic O(n^2).', fix: 'Use `set`/`dict` and `collections.deque`.' },
              { mistake: 'Marking `seen.add` after `popleft` in BFS', whyItFails: 'Enqueues duplicate vertices on cycles.', fix: 'Add to `seen` at enqueue time.' },
            ],
            flashcards: [
              { id: 'dsa-fc-1', topicTag: 'Arrays', front: 'Why is `arr[i]` O(1)?', back: 'Address computes directly as `base + i * pointer_bytes`.' },
              { id: 'dsa-fc-2', topicTag: 'Hash Maps', front: 'Lookup vs insert order in Two Sum?', back: 'Check `target - num in seen` BEFORE assigning `seen[num] = i`.' },
              { id: 'dsa-fc-3', topicTag: 'Binary Search', front: 'Closed `[lo, hi]` termination rule?', back: 'Loop `while lo <= hi` and exclude `mid` (`mid + 1` / `mid - 1`).' },
              { id: 'dsa-fc-4', topicTag: 'BST', front: 'Traversal yielding sorted keys?', back: 'In-order: Left -> Node -> Right.' },
            ],
          },
          {
            id: 'py-m5-exam',
            type: 'exam',
            title: 'Final Certification Exam: Data Structures & Algorithms',
            durationMins: 25,
            passScore: 75,
            questions: [
              { id: 'py-fe-1', prompt: 'Cost of building a `set` of `n` ints and querying `m` lookups?', options: ['O(n*m)', 'O(n+m) expected', 'O(n log m)', 'O(m^2)'], correctIndex: 1, explanation: 'O(n) inserts plus `m` expected O(1) lookups.' },
              { id: 'py-fe-2', prompt: 'Optimal time for maximum contiguous sum of length `k`?', options: ['O(n*k)', 'O(n log n)', 'O(n)', 'O(n^2)'], correctIndex: 2, explanation: 'Sliding window updates incrementally in O(1) per shift.' },
              { id: 'py-fe-3', prompt: 'Why must `hi = mid - 1` match `while lo <= hi:` rather than mixing half-open updates?', options: ['Mixing loses boundary candidates or stalls infinitely at `lo == hi`', 'No difference', 'Faster by 2x', 'Python requirement'], correctIndex: 0, explanation: 'Consistent loop invariants keep boundary positions covered.' },
              { id: 'py-fe-4', prompt: 'Worst-case BFS runtime on adjacency-list graph?', options: ['O(V)', 'O(V + E)', 'O(V * E)', 'O(E log V)'], correctIndex: 1, explanation: 'Each node queued once, edges inspected O(1) times.' },
              { id: 'py-fe-5', prompt: 'Stack contents matching `"{[()]}"` right after `)` pops?', options: ['`["{", "["]`', '`["{"]`', '`[]`', '`["(", "["]`'], correctIndex: 0, explanation: '`)` pops `(`, leaving `{` and `[`.' },
              { id: 'py-fe-6', prompt: 'Timsort worst-case complexity in Python `sorted()`?', options: ['O(n)', 'O(n log n) stable', 'O(n^2)', 'O(log n)'], correctIndex: 1, explanation: 'Hybrid merge-insertion sort guarantees O(n log n).' },
              { id: 'py-fe-7', prompt: 'Why Two Pointers from ends fail on unsorted arrays for Two Sum?', options: ['No monotonic sum direction guarantee when incrementing left / decrementing right', 'Python forbids dual pointers', 'Slower memory', 'Duplicates fail'], correctIndex: 0, explanation: 'Monotonic ordering justifies discarding pairings cleanly.' },
              { id: 'py-fe-8', prompt: 'Recursion space on a degenerate skewed binary tree of `n` nodes?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correctIndex: 2, explanation: 'Depth equals `n` stack frames simultaneously.' },
              { id: 'py-fe-9', prompt: 'Which operation shifts all `n` list references rightward?', options: ['`nums.append(5)`', '`nums.insert(0, 5)`', '`nums[-1] = 5`', '`nums.pop()`'], correctIndex: 1, explanation: 'Inserting at index 0 shifts every downstream pointer.' },
              { id: 'py-fe-10', prompt: 'If a monotonic stack pops items whenever `nums[top] < current`, what does it compute?', options: ['Minimum queue size', 'Next strictly greater element to the right', 'Connected components', 'Balanced BST'], correctIndex: 1, explanation: 'Incoming larger elements resolve all waiting smaller peaks on the stack.' },
            ],
          },
        ],
      },
    ],
  };
}

function buildPythonCoreCourse() {
  return {
    id: 'python-programming-core',
    slug: 'python-programming-foundations',
    title: 'Clean Python Scripting & Control Flow',
    track: 'Python & DSA',
    category: 'Programming',
    level: 'Beginner',
    description:
      'Master clean Python engineering from scratch (PSF Documentation + MIT TheAlgorithms patterns): object references & slicing, LEGB scope & safe defaults, aliasing vs copying, EAFP exceptions & `with` resource hygiene, lazy `yield` pipelines, flashcards, and exam.',
    estimatedHours: 16,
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
      kicker: 'OBJECTS · STREAMS · OOP',
      headline: 'Clean Python Scripting',
      codeSnippet: 'PSF + MIT Curricula',
      motif: 'python',
    },
    attribution: {
      sourceName: 'Adapted from Python PSF Docs & TheAlgorithms/Python Patterns',
      sourceUrl: 'https://docs.python.org/3/tutorial/',
      license: 'PSF License / MIT License',
    },
    modules: [
      {
        id: 'pycore-m1',
        title: 'Python Basics, Control Flow & Functions',
        summary: 'Object name bindings, slicing, LEGB scope, and eliminating mutable default arguments.',
        items: [
          {
            id: 'pycore-m1-basics-notes',
            type: 'notes',
            title: 'From Scratch: Objects, References, Slicing & Loop Control',
            readMins: 11,
            markdown: PYCORE_M1_B_MD.trim(),
          },
          {
            id: 'pycore-m1-notes',
            type: 'notes',
            title: 'Pure Functions, Default Arguments & LEGB Scope',
            readMins: 10,
            markdown: PYCORE_M1_NOTES_MD.trim(),
          },
          {
            id: 'pycore-m1-quiz',
            type: 'quiz',
            title: 'Python Semantics Concept Check',
            passScore: 75,
            questions: [
              { id: 'pycore-q1', prompt: 'When does Python evaluate default argument expressions like `def f(x=[]):`?', options: ['Once when `def` executes', 'Every function call', 'On exception only', 'At module exit'], correctIndex: 0, explanation: 'Default expressions bind once at function definition time.' },
              { id: 'pycore-q2', prompt: 'Main memory advantage of generator expression `(x*x for x in range(n))` over `[x*x for ...]`?', options: ['Allocates C vector upfront', 'Yields lazily on demand using O(1) extra memory', 'Runs parallel GPU threads', 'Caches disk files'], correctIndex: 1, explanation: 'Generators hold single frame state rather than `n` computed values.' },
              { id: 'pycore-q3', prompt: 'Result of `"python"[1:4]`?', options: ['"pyth"', '"yth"', '"ytho"', '"thon"'], correctIndex: 1, explanation: 'Slice includes 1, 2, 3 and stops before index 4.' },
              { id: 'pycore-q4-m1', prompt: 'Why prefer `if x is not None:` over `if x:` for optional integer `count`?', options: ['Valid `count = 0` evaluates falsy in `if count:`', '`is not None` raises error cleanly', '`if count:` fails syntax', 'Integers exceed 64 bits'], correctIndex: 0, explanation: '`0` and `""` are valid falsy inputs distinct from `None`.' },
              { id: 'pycore-q5-m1', prompt: 'Order of LEGB scope lookup?', options: ['Local -> Enclosing -> Global -> Built-in', 'Global -> Local -> Built-in', 'Loop -> External -> Global', 'Built-in -> Local'], correctIndex: 0, explanation: 'Innermost local scope overrides enclosing, module global, and built-in symbols.' },
            ],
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
        title: 'Collections, Aliasing & Mutability',
        summary: 'Lists, tuples, sets, dicts, nested matrix aliasing bugs, and grouping idioms.',
        items: [
          { id: 'pycore-m2-notes', type: 'notes', title: 'Mutability, Aliasing vs Copying & Hashability', readMins: 11, markdown: PYCORE_M2_MD.trim() },
          {
            id: 'pycore-m2-quiz',
            type: 'quiz',
            title: 'Collections & Aliasing Check',
            passScore: 75,
            questions: [
              { id: 'pycore-q4', prompt: 'What does `g = [[0]*2]*3; g[0][0] = 9; print(g[1][0])` print?', options: ['0', '9', 'IndexError', 'None'], correctIndex: 1, explanation: 'All 3 rows alias one shared inner list object.' },
              { id: 'pycore-q5', prompt: 'Which cannot serve as a `dict` key?', options: ['`str`', '`int`', '`tuple`', '`list`'], correctIndex: 3, explanation: 'Mutable `list` objects are unhashable.' },
              { id: 'pycore-q-m2-3', prompt: 'Safest way to copy a flat list `src` before sorting in-place?', options: ['`dst = src`', '`dst = src.copy()` or `list(src)`', '`dst = None`', '`src == dst`'], correctIndex: 1, explanation: 'Creates a fresh container referencing items without aliasing outer container.' },
              { id: 'pycore-q-m2-4', prompt: 'Average lookup complexity of `k in my_set`?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], correctIndex: 0, explanation: 'Sets hash items into O(1) expected buckets.' },
              { id: 'pycore-q-m2-5', prompt: 'Why choose `collections.defaultdict(set)` when grouping logs?', options: ['Auto-creates buckets and deduplicates members per key in O(1)', 'Preserves mutable defaults', 'Compresses integers', 'Bypasses sorting'], correctIndex: 0, explanation: 'Eliminates manual empty-bucket initialization boilerplate.' },
            ],
          },
          {
            id: 'pycore-m2-lab',
            type: 'lab',
            title: 'Lab 2: Invert Department Enrollment Index',
            estimatedMins: 18,
            language: 'python',
            objective: 'Read `student:course` pairs, deduplicate, and print `course:student1,student2` sorted alphabetically.',
            steps: ['Split on `:` into student and course.', 'Collect names inside `defaultdict(set)`.', 'Output sorted courses with sorted comma-joined names.'],
            hints: ['Sort keys via `sorted(by_course)` and values via `sorted(by_course[c])`.'],
            solutionTakeaway: '`defaultdict(set)` + sorting produces canonical lookup tables.',
            starterCode: `from collections import defaultdict\nimport sys\n\ndef build_course_roster(lines: list[str]) -> list[str]:\n    # TODO: group unique students per course sorted alphabetically\n    return []\n\nif __name__ == "__main__":\n    raw_lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    for out in build_course_roster(raw_lines):\n        print(out)`,
            testCases: [
              { id: 'pycore-m2-tc1', input: 'ada:math\nalan:cs\neuler:math\nada:math', expectedStdout: 'cs:alan\nmath:ada,euler' },
              { id: 'pycore-m2-tc2', input: 'linus:systems\ngrace:compilers\nada:compilers', expectedStdout: 'compilers:ada,grace\nsystems:linus' },
            ],
          },
        ],
      },
      {
        id: 'pycore-m3',
        title: 'Exceptions, Streams & Context Hygiene',
        summary: 'EAFP handling, narrow exception classes, `else` vs `finally`, and `with` contexts.',
        items: [
          { id: 'pycore-m3-notes', type: 'notes', title: 'EAFP Exceptions, Context Managers & Stream Hygiene', readMins: 10, markdown: PYCORE_M3_MD.trim() },
          {
            id: 'pycore-m3-quiz',
            type: 'quiz',
            title: 'Exceptions & I/O Check',
            passScore: 75,
            questions: [
              { id: 'pycore-q6', prompt: 'When does `try ... except ... else:` run its `else:` branch?', options: ['Only on errors', 'Only when `try` raises zero exceptions', 'Always like `finally`', 'Never'], correctIndex: 1, explanation: '`else` keeps non-failing follow-up logic out of `try`.' },
              { id: 'pycore-q7', prompt: 'Why always wrap file I/O in `with open(p) as f:`?', options: ['Closes descriptor cleanly even on exceptions', 'Compresses bytes', 'Bypasses disk permissions', 'Skips newlines'], correctIndex: 0, explanation: 'Context manager `__exit__` guarantees deterministic resource release.' },
              { id: 'pycore-q-m3-3', prompt: 'Why avoid bare `except:` blocks in parsing helpers?', options: ['Masks real coding bugs (`NameError`) and catches system signals like `KeyboardInterrupt`', 'Doubles file reads', 'Forces recursion', 'Strings turn immutable'], correctIndex: 0, explanation: 'Catch exact expected exceptions (`ValueError`, `KeyError`) only.' },
              { id: 'pycore-q-m3-4', prompt: 'When does `finally:` execute?', options: ['On success only', 'Unconditionally whether `try` succeeded, raised, or returned early', 'Only if `else:` is absent', 'Never inside generators'], correctIndex: 1, explanation: '`finally` is guaranteed cleanup on exit.' },
              { id: 'pycore-q-m3-5', prompt: 'What does `"-42".isdigit()` evaluate to in Python?', options: ['`True`', '`False` because `-` is not a digit', '`TypeError`', '`42`'], correctIndex: 1, explanation: 'EAFP `int("-42")` handles signs safely instead of naive `.isdigit()` checks.' },
            ],
          },
          {
            id: 'pycore-m3-lab',
            type: 'lab',
            title: 'Lab 3: Resilient Numeric Stream Ledger',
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
        id: 'pycore-m4',
        title: 'Generators, Dataclasses & Object Design',
        summary: 'Memory-efficient `yield` streaming, single-pass exhaustion safety, and `@dataclass` value types.',
        items: [
          { id: 'pycore-m4-notes', type: 'notes', title: 'Lazy Generators (`yield`) & Dataclasses', readMins: 10, markdown: PYCORE_M4_MD.trim() },
          {
            id: 'pycore-m4-quiz',
            type: 'quiz',
            title: 'Generators & OOP Check',
            passScore: 75,
            questions: [
              { id: 'pycore-q8', prompt: 'What does `sum(g)` return after calling `list(g)` once on a generator?', options: ['Original sum', '0 (generator already exhausted)', 'StopIteration', 'MemoryError'], correctIndex: 1, explanation: 'Generators yield elements forward once.' },
              { id: 'pycore-q9', prompt: 'Which methods does `@dataclass` synthesize automatically?', options: ['`__init__`, `__repr__`, `__eq__`', '`__iter__` only', '`__enter__`/`__exit__`', '`__len__` only'], correctIndex: 0, explanation: 'Auto-generates initialization, representation, and field equality.' },
              { id: 'pycore-q-m4-3', prompt: 'Benefit of `yield item` over building an intermediate list?', options: ['O(1) peak memory while streaming arbitrarily huge files', 'Automatic multiprocessing', 'Caches to disk', 'Disables GC'], correctIndex: 0, explanation: 'Items process lazily one at a time.' },
              { id: 'pycore-q-m4-4', prompt: 'What does `@dataclass(frozen=True)` add?', options: ['Read-only immutability (plus hashability if all fields hashable)', 'Locks GIL', 'Serializes JSON automatically', 'Speeds float division'], correctIndex: 0, explanation: 'Frozen dataclasses reject attribute reassignment and act safely as dict keys.' },
              { id: 'pycore-q-m4-5', prompt: 'How compute BOTH count and total from one generator safely?', options: ['Loop twice over `gen`', 'Accumulate `count += 1; total += x` inside one single `for x in gen:` pass', 'Use `len(gen)` then `sum(gen)`', 'Call `gen.reset()`'], correctIndex: 1, explanation: 'Generators have no `len()` or `.reset()`; accumulate needed metrics in one pass.' },
            ],
          },
          {
            id: 'pycore-m4-lab',
            type: 'lab',
            title: 'Lab 4: Filter & Sum Positive Telemetry Stream',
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
        id: 'pycore-m5',
        title: 'Quick Python Revision & Final Exam',
        summary: 'Idiomatic patterns cheat sheet, trap cards, flashcards, and timed Final Exam.',
        items: [
          {
            id: 'pycore-m5-rev',
            type: 'revision',
            title: 'Quick Revision: Python Idioms & Trap Sheet',
            estimatedMins: 9,
            summaryPoints: [
              'Initialize mutable default params inside body from `None`.',
              'Use `with open(...)` and narrow `except ValueError:` handlers.',
              'Accumulate metrics in one pass when consuming lazy generators.',
            ],
            referenceTables: [
              {
                id: 'pycore-table',
                title: 'Python Idioms Reference',
                headers: ['Trap', 'Clean Fix', 'Reason'],
                rows: [
                  ['`def f(x=[]):`', '`x = [] if x is None else x`', 'Isolated call state'],
                  ['`[[0]*3]*4`', '`[[0]*3 for _ in range(4)]`', 'No aliased rows'],
                  ['`except:`', '`except ValueError:`', 'Never hides bugs'],
                ],
              },
            ],
            commonMistakes: [
              { mistake: 'Calling `list(g)` then `sum(g)` on one generator', whyItFails: 'Second pass receives exhausted stream.', fix: 'Accumulate inside one `for` loop.' },
            ],
            flashcards: [
              { id: 'pycore-fc-1', topicTag: 'Scope', front: 'LEGB scope hierarchy?', back: 'Local -> Enclosing -> Global -> Built-in.' },
              { id: 'pycore-fc-2', topicTag: 'Defaults', front: 'When are function default args evaluated?', back: 'Once when `def` runs.' },
              { id: 'pycore-fc-3', topicTag: 'Strings', front: 'Difference between `.split(" ")` and `.split()`?', back: '`.split()` trims whitespace and collapses multiple spaces/tabs.' },
              { id: 'pycore-fc-4', topicTag: 'Exceptions', front: 'Role of `else:` after `except:`?', back: 'Runs strictly when `try` completes error-free.' },
            ],
          },
          {
            id: 'pycore-m5-exam',
            type: 'exam',
            title: 'Final Certification Exam: Clean Python Scripting',
            durationMins: 20,
            passScore: 75,
            questions: [
              { id: 'pycore-e1', prompt: 'What happens across two calls to `def push(v, box=[]): box.append(v); return box`?', options: ['Returns `[1]` then `[2]`', 'Shares same default list `[1, 2]`', 'Raises TypeError', 'Drops `[1]`'], correctIndex: 1, explanation: 'Mutable default evaluates once at `def` time.' },
              { id: 'pycore-e2', prompt: 'Safest 2D zero matrix initialization without row aliasing?', options: ['`[[0]*3]*4`', '`[[0]*3 for _ in range(4)]`', '`tuple([0]*3)*4`', '`dict.fromkeys(range(4), [])`'], correctIndex: 1, explanation: 'List comprehension builds distinct inner lists per row.' },
              { id: 'pycore-e3', prompt: 'Result of `"-".join("  hi   there  ".split())`?', options: ['"--hi---there--"', '"hi-there"', '"["hi", "there"]"', '"hi there"'], correctIndex: 1, explanation: 'Argument-free `.split()` yields `["hi", "there"]`.' },
              { id: 'pycore-e4', prompt: 'Why prefer `with open(...)` over manual `.close()`?', options: ['Releases handle even if an exception exits early', 'Disables UTF-8', 'Binary only', 'Skips buffer flush'], correctIndex: 0, explanation: 'Context manager exit runs deterministically.' },
              { id: 'pycore-e5', prompt: 'Container with expected O(1) `x in c` membership?', options: ['list', 'tuple', 'set', 'str'], correctIndex: 2, explanation: '`set` hashes elements into buckets.' },
              { id: 'pycore-e6', prompt: 'Second iteration over an exhausted generator?', options: ['Restarts automatically', 'Yields nothing', 'Raises MemoryError', 'Doubles'], correctIndex: 1, explanation: 'Generators are single-pass iterators.' },
              { id: 'pycore-e7', prompt: 'What does `"-5".isdigit()` evaluate to?', options: ['`True`', '`False`', '`Error`', `'-5'`], correctIndex: 1, explanation: 'Minus sign makes `.isdigit()` False; parse via `int()` + EAFP.' },
              { id: 'pycore-e8', prompt: 'Which block runs EVEN when `return` executes inside `try:`?', options: ['`else:`', '`finally:`', '`except:`', 'None'], correctIndex: 1, explanation: '`finally:` executes unconditionally before stack frame unwinds.' },
              { id: 'pycore-e9', prompt: 'Why use `if x is not None:` rather than `if x:` for numeric flags?', options: ['Zero `0` evaluates falsy in `if x:`', 'Faster CPU math', 'Forces float conversion', 'Syntax rule'], correctIndex: 0, explanation: '`is not None` differentiates missing values from `0` cleanly.' },
              { id: 'pycore-e10', prompt: 'Effect of `@dataclass(frozen=True)`?', options: ['Makes attributes read-only after construction', 'Compiles C extensions', 'Turns dicts into lists', 'Runs on GPU'], correctIndex: 0, explanation: 'Blocks field mutation cleanly.' },
            ],
          },
        ],
      },
    ],
  };
}

for (const [fn, data] of [
  ['python-dsa-mastery.json', buildPythonDsaCourse()],
  ['python-programming-foundations.json', buildPythonCoreCourse()],
]) {
  const out = path.join(OUT_DIR, fn);
  fs.writeFileSync(out, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Built public/courses/${fn}: ${data.modules.length} modules, ${data.modules.flatMap((m) => m.items).length} items`);
}
