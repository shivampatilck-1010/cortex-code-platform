import fs from 'node:fs';
import path from 'node:path';
import { balanceCodeFences, cleanMarkdown } from './ingest-courses.mjs';
import { parseRstToMarkdown, sanitizeEducationalProse, takeUniqueCourseQuestions } from './parsers.mjs';
import { DSA_EXAM_QUESTIONS, PYCORE_EXAM_QUESTIONS } from './question-banks-cs.mjs';

const OUT_DIR = path.resolve('public/courses');
const TMP_DIR = path.resolve('.tmp-curricula');
fs.mkdirSync(OUT_DIR, { recursive: true });

function selectByIndices(bank, indices) {
  return [{ questions: indices.map((i) => bank[i]).filter(Boolean) }];
}

function remainingByIndices(bank, usedSets) {
  const used = new Set(usedSets.flat());
  return [{ questions: bank.filter((_, idx) => !used.has(idx)) }];
}

function readJsAlgoDoc(relPath) {
  const full = path.join(TMP_DIR, 'js-algorithms', relPath, 'README.md');
  if (!fs.existsSync(full)) return '';
  const raw = fs
    .readFileSync(full, 'utf8')
    .replace(/_Read this in other languages:[\s\S]*?(?=\n#|\n\n)/gi, '')
    .trim();
  return balanceCodeFences(
    sanitizeEducationalProse(
      cleanMarkdown(raw, 'https://github.com/trekhleb/javascript-algorithms.git', relPath, 'master')
    )
  );
}

function combineJsAlgoDocs(titlePrefix, specs) {
  const chunks = [];
  for (const [label, relPath] of specs) {
    const doc = readJsAlgoDoc(relPath);
    if (!doc) continue;
    // Strip top duplicate H1 cleanly so subsections sit neatly under clear H2 headings
    const body = doc.replace(/^#\s+[^\r\n]+\r?\n?/, '').trim();
    chunks.push(`## ${label}\n\n${body}`);
  }
  return balanceCodeFences(sanitizeEducationalProse(`# ${titlePrefix}\n\n${chunks.join('\n\n---\n\n')}`));
}

function readCpythonTutorial(filename) {
  const full = path.join(TMP_DIR, 'cpython-docs', 'Doc', 'tutorial', filename);
  if (!fs.existsSync(full)) return '';
  return balanceCodeFences(sanitizeEducationalProse(parseRstToMarkdown(fs.readFileSync(full, 'utf8'))));
}

// =========================================================================
// PYTHON & DATA STRUCTURES MASTERY DEEP NOTES (UNIVERSITY-GRADE >= 700w EACH)
// =========================================================================

const PY_M1_MD = `
## 1. Intuition: From Raw Hardware Memory to Big-O

Every program executes over arrays of bytes inside Random Access Memory (RAM). Think of RAM as an enormous row of numbered lockers, where the locker number is a **memory address**. When your Python code declares \`nums = [14, 27, 9, 41, 88]\`, CPython does not hunt sequentially from index \`0\` through index \`4\` every time you ask for \`nums[4]\`. Instead, Python stores a contiguous buffer of object pointers in memory: because every slot consumes the exact same pointer width (8 bytes on a 64-bit interpreter), reading arbitrary index \`k\` takes one arithmetic offset:

\`\`\`text
slot_address = base_pointer + k * sizeof(PyObject*)
\`\`\`

That calculation executes in constant time whether the list holds 5 elements or 50,000,000 elements (**O(1) Constant Time**). Contrast that with operations shifting elements or scanning sequentially:

- **Appending at tail (\`nums.append(x)\`)**: Amortized **O(1)**. CPython geometrically over-allocates spare growth capacity (~12.5% + constant) so occasional array resize copies amortize smoothly to constant average time per append.
- **Inserting or popping index 0 (\`nums.insert(0, x)\`, \`nums.pop(0)\`)**: Linear **O(n)** because CPython shifts all remaining \`n - 1\` object references leftward or rightward!
- **Unsorted list membership (\`if x in arr:\`)**: Worst-case **O(n)** sequential scan. Placing that inside an \`n\`-step loop creates hidden **O(n^2)** quadratic blowups.

### Growth Scale Comparison Table

| Big-O Class | Tight Notation | n = 100 | n = 10,000 | n = 1,000,000 | Typical Operation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| \`O(1)\` | \`Theta(1)\` | 1 op | 1 op | 1 op | Array index \`arr[i]\`, \`dict[k]\`, \`set\` probe |
| \`O(log n)\` | \`Theta(log n)\` | ~7 ops | ~14 ops | ~20 ops | Binary Search on sorted range |
| \`O(n)\` | \`Theta(n)\` | 100 ops | 10k ops | 1M ops | Single loop, Two Pointers, Sliding Window |
| \`O(n log n)\` | \`Theta(n log n)\` | ~664 ops | ~133k ops | ~20M ops | Python \`sorted()\` (Timsort), Merge Sort |
| \`O(n^2)\` | \`Theta(n^2)\` | 10k ops | 100M ops | 10^12 ops (TLE!) | All-pairs nested loop scan |

### Formal Asymptotic Bounds: \`O\`, \`Omega\`, \`Theta\` & Amortized Analysis
University and international algorithm exams distinguish three asymptotic bounds carefully:
- **Big-O (\`f(n) = O(g(n))\`)**: Asymptotic **upper bound** — \`f(n) <= c * g(n)\` for all \`n >= n_0\`. Note that \`5n + 3\` is both \`O(n)\` AND technically \`O(n^2)\`, though we state the tightest upper bound.
- **Big-Omega (\`f(n) = Omega(g(n))\`)**: Asymptotic **lower bound** — \`f(n) >= c * g(n)\` for large \`n\`. For example, comparison sorting requires \`Omega(n log n)\` comparisons in the worst case.
- **Big-Theta (\`f(n) = Theta(g(n))\`)**: **Tight bound** holding BOTH above and below simultaneously.
- **Amortized Time**: Average cost per operation over any worst-case sequence of \`n\` operations. Resizing a dynamic array by doubling capacity at powers of 2 (\`1, 2, 4, 8, ..., n\`) copies \`1 + 2 + 4 + ... + n < 2n\` elements across \`n\` appends, proving \`O(2n / n) = O(1)\` amortized cost per append!

## 2. Algebraic Transformation & Single-Pass Complement Hashing

Given \`nums = [2, 11, 7, 15]\` and \`target = 9\`, scanning every pair \`(i, j)\` costs O(n^2). Rearranging \`nums[i] + nums[j] == target\` around the currently inspected element isolates one single unknown: \`needed = target - nums[i]\`. Storing visited values in a Hash Map (\`seen[num] = idx\`) answers *"Did we already visit \`needed\`?"* in **O(1) expected time**:

\`\`\`python
def two_sum(nums: list[int], target: int) -> list[int]:
    seen: dict[int, int] = {}
    for idx, num in enumerate(nums):
        needed = target - num
        if needed in seen:  # Check BEFORE recording nums[idx]!
            return [seen[needed], idx]
        seen[num] = idx
    return []

print("Indices:", two_sum([2, 11, 7, 15], 9))  # [0, 2]
\`\`\`

### Dry-Run Trace Table

| Step | \`idx\` | \`num\` | \`needed = 9 - num\` | \`needed in seen?\` | \`seen\` State |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | 0 | 2 | 7 | No | \`{2: 0}\` |
| 2 | 1 | 11 | -2 | No | \`{2: 0, 11: 1}\` |
| 3 | 2 | 7 | 2 | **Yes (idx 0)** | Returns \`[0, 2]\` |

## 3. Frequency Maps, Anagram Grouping & Common Pitfalls

1. **Recording before checking complement**: On \`nums = [3, 4], target = 6\`, inserting \`seen[3] = 0\` BEFORE checking \`6 - 3 in seen\` causes self-pairing \`[0, 0]\`.
2. **Mutable dictionary keys**: Lists raise \`TypeError: unhashable type: 'list'\`. Always cast fixed signature lists to \`tuple\`.
3. **Hidden quadratic string building**: Replacing \`out += token\` inside loops with \`tokens.append(...); "".join(tokens)\` protects linear O(n) execution cleanly.

\`\`\`python
def group_anagrams(words: list[str]) -> list[list[str]]:
    buckets: dict[tuple[int, ...], list[str]] = {}
    for w in words:
        freq = [0] * 26
        for ch in w:
            freq[ord(ch) - ord("a")] += 1
        buckets.setdefault(tuple(freq), []).append(w)
    return list(buckets.values())

print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))
\`\`\`
`;

const PY_M2_MD = `
## 1. Stacks (LIFO), Deques (FIFO) & Bracket Matching Invariants

A **Stack** enforces **Last-In, First-Out (LIFO)** discipline: \`push\` and \`pop\` touch ONLY the active top element in **O(1)**. Every function call inside CPython, C++, or Java runs on a hardware **Call Stack** pushing return addresses and local frames on invocation and popping them on return. A **Queue** enforces **First-In, First-Out (FIFO)** discipline (task schedulers, network buffers, BFS level exploration). In Python NEVER simulate a queue with \`list.pop(0)\` (O(n) left shift across every remaining slot!) — ALWAYS import \`collections.deque\` for true **O(1)** \`append()\` and \`popleft()\`.

### Why Simple Counter Arithmetic Fails on \`"([)]"\`
Many beginners try tracking \`open_count += 1\` / \`-= 1\`. That passes single-bracket strings like \`"(()())"\`, yet fails miserably on \`"([)]"\` because **nesting recency order** matters: \`[\` opened MOST RECENTLY on top of \`(\`, so \`]\` MUST close before \`)\`! A stack naturally remembers the exact most recently unclosed delimiter at \`stack[-1]\`. Also remember to check \`len(stack) == 0\` at EOF so unclosed leftovers like \`"(((" \` return \`False\`.

\`\`\`python
def is_valid_brackets(s: str) -> bool:
    pairs = {")": "(", "]": "[", "}": "{"}
    stack: list[str] = []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return len(stack) == 0

print(is_valid_brackets("({[]})"), is_valid_brackets("([)]"), is_valid_brackets("((("))
\`\`\`

### Dry-Run Stack Trace on \`"([{}])"\`

| Step | Char \`ch\` | Action | Stack State (Bottom -> Top) |
| :--- | :--- | :--- | :--- |
| 1 | \`(\` | Opener -> push | \`['(']\` |
| 2 | \`[\` | Opener -> push | \`['(', '[']\` |
| 3 | \`{\` | Opener -> push | \`['(', '[', '{']\` |
| 4 | \`}\` | Closer matches top \`{\` -> pop | \`['(', '[']\` |
| 5 | \`]\` | Closer matches top \`[\` -> pop | \`['(']\` |
| 6 | \`)\` | Closer matches top \`(\` -> pop | \`[]\` -> empty -> **True** |

## 2. Monotonic Stacks & Deques (Amortized O(n) Next-Greater & Sliding Max)

A **Monotonic Stack** maintains elements in strictly decreasing (or increasing) sorted order by eagerly popping contradicted waiting items when a new value arrives. Beginners often misread the nested \`while stack and t > temps[stack[-1]]:\` loop as \`O(n^2)\`. In reality, **each array index is pushed onto the stack ONCE and popped AT MOST ONCE** across the entire run! By aggregate amortized accounting, total pushes + pops <= \`2n\`, proving strict **O(n)** runtime and **O(n)** space!

Similarly, **Monotonic Decreasing Deque** solves **Sliding Window Maximum** (maximum value inside every contiguous window of width \`k\`) in **O(n)** instead of \`O(n * k)\` or \`O(n log k)\`:
1. Evict front indices that fell outside window boundary \`[i - k + 1, i]\`: \`if dq and dq[0] <= i - k: dq.popleft()\`.
2. Evict back indices whose values are \`<= nums[i]\`: they expire BEFORE \`i\` and are strictly smaller, so they can never win any current or future window!
3. Push \`i\`; once \`i >= k - 1\`, \`nums[dq[0]]\` is guaranteed to hold the exact window maximum in **O(1)**!

\`\`\`python
from collections import deque

def daily_warmer_wait(temps: list[int]) -> list[int]:
    ans = [0] * len(temps)
    wait_stack: list[int] = []  # Monotonic decreasing temperature indices
    for i, t in enumerate(temps):
        while wait_stack and t > temps[wait_stack[-1]]:
            prev = wait_stack.pop()
            ans[prev] = i - prev
        wait_stack.append(i)
    return ans

def sliding_window_max(nums: list[int], k: int) -> list[int]:
    dq: deque[int] = deque()
    out: list[int] = []
    for i, val in enumerate(nums):
        if dq and dq[0] <= i - k:
            dq.popleft()
        while dq and nums[dq[-1]] <= val:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out

print("Warmer wait:", daily_warmer_wait([73, 74, 75, 71, 69, 72, 76, 73]))
print("Sliding max:", sliding_window_max([1, 3, -1, -3, 5, 3, 6, 7], 3))
\`\`\`

## 3. Common Pitfalls & Exam Checklist
1. **Storing values instead of indices on Monotonic Stacks/Deques**: Always store **array indices** so you can compute distances (\`i - prev\`) and expire stale window fronts (\`dq[0] <= i - k\`).
2. **Popping from empty stack**: Guard \`if not stack:\` before calling \`stack.pop()\` or peaking \`stack[-1]\`.
3. **Min-Stack \`O(1)\` \`getMin()\`**: Track an auxiliary stack storing \`(value, running_min_so_far)\` pairs so popping a minimum automatically restores the previous minimum in O(1)!
`;

const PY_M3_MD = `
## 1. Invariant Thinking: Sliding Windows & Converging Two Pointers

Naive subarray or pair-sum searches check all \`O(n^2)\` index pairs \`(i, j)\`. **Two Pointers** and **Sliding Windows** collapse redundant inner scans to **O(n)** whenever problem constraints create **monotonicity** as boundaries advance:

| Variant | Pointer Motion | Precondition / Invariant | Complexity | Canonical Problems |
| :--- | :--- | :--- | :--- | :--- |
| **Fixed Window** | Both \`l, r\` step \`+1\` (\`r - l + 1 == k\`) | Incremental add/subtract updates sum in \`O(1)\` | \`O(n)\` time, \`O(1)\` space | Max sum subarray of size \`k\`, rolling averages |
| **Variable Window** | \`r\` expands; \`l\` shrinks while invalid | Non-negative values or set/freq constraint restores monotonicity | \`O(n)\` time, \`O(k)\` space | Longest unique substring, min window >= target |
| **Opposite Converging** | \`lo = 0, hi = n - 1\` move inward | **Sorted** input so \`lo += 1\` raises sum and \`hi -= 1\` lowers sum | \`O(n)\` time, \`O(1)\` space | Sorted Two-Sum, Container With Most Water, 3Sum |
| **Fast / Slow Linked** | \`slow += 1, fast += 2\` | Relative speed difference \`1\` forces collision inside cycle | \`O(n)\` time, \`O(1)\` space | Cycle detection, Cycle entry, Middle of list |

### Why Negative Numbers Break Naive Variable Sliding Windows
Suppose an array contains negative integers like \`[2, -5, 8]\` and you seek the shortest subarray summing \`>= 7\`. Shrinking \`left\` when sum is \`< 7\` can miss future positive spikes after a negative dip! When negative values exist, switch from naive sliding windows to **Prefix Sums + Monotonic Deque** or **Hash Map** (\`prefix[j] - target in seen\`).

\`\`\`python
def max_subarray_k(nums: list[int], k: int) -> int:
    if k <= 0 or k > len(nums):
        raise ValueError("Invalid window size")
    cur = sum(nums[:k])
    best = cur
    for i in range(k, len(nums)):
        cur += nums[i] - nums[i - k]
        best = max(best, cur)
    return best

def longest_unique_substring(s: str) -> int:
    last_seen: dict[str, int] = {}
    left = 0
    best = 0
    for right, ch in enumerate(s):
        if ch in last_seen and last_seen[ch] >= left:
            left = last_seen[ch] + 1
        last_seen[ch] = right
        best = max(best, right - left + 1)
    return best

print("Max k=3:", max_subarray_k([2, 1, 5, 1, 3, 2], 3))        # 9
print("Longest unique:", longest_unique_substring("abcabcbb"))  # 3 ("abc")
\`\`\`

### Dry-Run Trace on \`longest_unique_substring("abcb")\`

| \`right\` | \`ch\` | Prior \`last_seen[ch] >= left?\` | Updated \`left\` | Window | \`best\` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0 | \`'a'\` | No | 0 | \`"a"\` | 1 |
| 1 | \`'b'\` | No | 0 | \`"ab"\` | 2 |
| 2 | \`'c'\` | No | 0 | \`"abc"\` | 3 |
| 3 | \`'b'\` | Yes (\`1 >= 0\`) -> jump \`left = 2\` | 2 | \`"cb"\` | 3 |

## 2. Binary Search, Loop Invariants & Search on Monotonic Answer

Binary search halves a sorted space OR any monotonic boolean predicate \`[False, False, ..., True, True]\` in **O(log n)** steps. Most Binary Search bugs on exams happen on **off-by-one boundary convergence** when \`hi - lo == 1\`:
1. **Half-open \`[lo, hi)\` for leftmost true (\`lower_bound\`)**: Initialize \`lo = 0, hi = len(nums)\`. Use \`mid = lo + (hi - lo) // 2\` (floor). When \`predicate(mid)\` is true, keep \`mid\` in candidate space via \`hi = mid\`; otherwise discard \`mid\` via \`lo = mid + 1\`. Because \`mid < hi\` always when \`lo < hi\`, the interval shrinks strictly on EVERY iteration!
2. **Rightmost true (\`upper_bound - 1\`)**: If assigning \`lo = mid\`, you MUST compute ceiling midpoint \`mid = lo + (hi - lo + 1) // 2\`, otherwise \`lo = 0, hi = 1 => mid = 0 => lo = 0\` hangs in an infinite loop!

### Binary Search on Answer (\`O(n log M)\`)
Whenever an optimization asks *"Minimize capacity/speed \`X\` such that task finishes within \`H\` hours"*, check if \`can_finish(X)\` is monotonic: if speed \`X\` succeeds, any faster speed \`> X\` also succeeds! Binary search directly over \`[1, max(piles)]\`:

\`\`\`python
def lower_bound(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] >= target:
            hi = mid  # keep mid feasible while looking farther left
        else:
            lo = mid + 1
    return lo

def min_eating_speed(piles: list[int], h: int) -> int:
    lo, hi = 1, max(piles)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        hours = sum((p + mid - 1) // mid for p in piles)  # integer ceil(p / mid)
        if hours <= h:
            hi = mid
        else:
            lo = mid + 1
    return lo

print("Lower bound of 6:", lower_bound([1, 3, 5, 7, 9], 6))  # 3
print("Min speed:", min_eating_speed([3, 6, 7, 11], 8))       # 4
\`\`\`
`;

const PY_M4_SORT_MD = `
## 1. Divide and Conquer, Recurrence Relations & Master Theorem

Divide-and-Conquer solves problems in three clean phases: **Divide** an instance of size \`n\` into \`a\` smaller subproblems of size \`n / b\`, **Conquer** subproblems recursively down to constant base cases, and **Combine** subproblem answers in \`f(n)\` work:

\`\`\`text
T(n) = a * T(n / b) + f(n)     where a >= 1, b > 1
\`\`\`

Compare the leaf-level subproblem explosion \`n^(log_b a)\` (critical exponent) against combine work \`f(n)\` via the **Master Theorem**:
- **Case 1 (Leaf-Dominated)**: If \`f(n) = O(n^(log_b a - eps))\` -> \`T(n) = Theta(n^(log_b a))\`. Example: \`T(n) = 4T(n/2) + n\` has \`n^(log_2 4) = n^2\`, dominating \`n\`, so \`Theta(n^2)\`.
- **Case 2 (Balanced Across Every Level)**: If \`f(n) = Theta(n^(log_b a) * log^k n)\` -> \`T(n) = Theta(n^(log_b a) * log^(k+1) n)\`. Example: Merge Sort \`2T(n/2) + O(n)\` gives equal \`O(n)\` work at each of \`log2 n\` levels -> \`Theta(n log n)\`!
- **Case 3 (Root-Combine-Dominated)**: If \`f(n) = Omega(n^(log_b a + eps))\` (with regularity) -> \`T(n) = Theta(f(n))\`.

| Algorithm / Recurrence | Split \`(a, b)\` | Combine Work \`f(n)\` | Closed-Form Asymptotic Runtime |
| :--- | :--- | :--- | :--- |
| Binary Search | \`T(n/2) + O(1)\` | \`O(1)\` | **O(log n)** (Case 2) |
| Merge Sort | \`2T(n/2) + O(n)\` | \`O(n)\` merge | **O(n log n)** worst-case (Stable!) |
| Quickselect (avg) | \`T(n/2) + O(n)\` | \`O(n)\` partition | **O(n)** expected linear time |
| Unbalanced Pivot Quicksort | \`T(n-1) + O(n)\` | \`O(n)\` partition | **O(n^2)** worst-case on sorted lists! |

## 2. Comparison Lower Bound \`Omega(n log n)\` vs Linear Bucket Sorts

Can ANY comparison-only sorting algorithm ever sort \`n\` arbitrary numbers faster than \`O(n log n)\` in the worst case? **No!** Model every deterministic comparison sort as a binary decision tree where each internal node executes a binary test \`a_i <= a_j\` and each leaf outputs one valid ordering of the \`n\` elements. Because all \`n!\` permutations must be distinguishable as separate leaves, a binary tree of height \`h\` has at most \`2^h\` leaves:

\`\`\`text
2^h >= n!   =>   h >= log2(n!) = Omega(n log n)   (by Stirling's approximation)
\`\`\`

Non-comparison sorts (**Counting Sort**, **Radix Sort**, **Bucket Sort**) bypass this barrier ONLY by inspecting key structure directly rather than comparing pairs — sorting bounded integers in \`[0..k]\` in **O(n + k)** or fixed-digit integers in **O(d * (n + b))**!

### Inversion Counting via Merge Sort (Exam Classic)
An **inversion** is a pair \`(i < j)\` where \`arr[i] > arr[j]\` (measuring sortedness). During Merge Sort, whenever \`right[j] < left[i]\`, because \`left\` is ALREADY sorted ascending, **every remaining element \`left[i], left[i+1], ..., left[len(left)-1]\`** exceeds \`right[j]\` — adding \`len(left) - i\` inversions in **O(1)** per step for **O(n log n)** total runtime!

\`\`\`python
def merge_sort_count_inversions(arr: list[int]) -> tuple[list[int], int]:
    if len(arr) <= 1:
        return arr, 0
    mid = len(arr) // 2
    left, inv_l = merge_sort_count_inversions(arr[:mid])
    right, inv_r = merge_sort_count_inversions(arr[mid:])
    merged: list[int] = []
    i = j = 0
    inversions = inv_l + inv_r
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            inversions += len(left) - i
            j += 1
    merged.extend(left[i:])
    merged.extend(right[j:])
    return merged, inversions

print(merge_sort_count_inversions([2, 4, 1, 3, 5]))  # ([1, 2, 3, 4, 5], 3)
\`\`\`

### Timsort Stability & Multi-Key Sorting in Python
Python \`sorted()\` and \`list.sort()\` execute **Timsort** — merging naturally ascending/descending runs with Insertion Sort on small blocks while guaranteeing **O(n log n)** worst case, **O(n)** on nearly sorted data, and strict **stability** (tied keys retain original relative order).

### Partitioning Pitfalls: Lomuto vs Hoare & Randomized Pivots
1. **Sorted Input Worst-Case Trap**: Always picking the rightmost or leftmost element as pivot makes Quicksort spend \`(n - 1) + (n - 2) + ... = O(n^2)\` comparisons on already-sorted or reverse-sorted arrays! Randomizing the pivot index (\`random.randint(lo, hi)\`) or choosing median-of-three pushes worst-case probability negligibly low (\`O(n log n)\` expected).
2. **In-Place Space Overhead**: Quicksort allocates zero extra array memory for elements, yet recursive partition frames still occupy **\`O(log n)\` expected stack depth** (and **\`O(n)\`** if the smaller half is NOT recursed first or tail-call eliminated!).
3. **Stability Criterion**: When sorting employee records first by \`department\` then breaking ties by \`salary\`, sort by secondary key \`salary\` FIRST (or return tuple \`(dept, salary)\`), relying on Merge Sort / Timsort stability to retain tie ordering!
`;

const PY_M4_TREE_MD = `
## 1. Binary Trees, Traversal Semantics & Range-Bound BST Validation

A **Binary Tree** connects nodes with at most two children (\`left\`, \`right\`). A tree of \`n\` nodes contains exactly \`n - 1\` edges, and a complete binary tree of height \`h\` holds between \`2^h\` and \`2^(h+1) - 1\` nodes (meaning balanced operations stay **O(log n)**). Selecting the exact traversal order matches how subproblems combine:

| Traversal Order | Visit Pattern | Canonical Exam Applications | Extra Stack / Queue Space |
| :--- | :--- | :--- | :--- |
| Pre-order DFS | \`Root -> Left -> Right\` | Prefix cloning, Top-down bound passing, Serialize/Deserialize | \`O(h)\` height |
| In-order DFS | \`Left -> Root -> Right\` | Produces strictly ascending sorted keys on a valid BST | \`O(h)\` height |
| Post-order DFS | \`Left -> Right -> Root\` | Tree Diameter, Subtree Height/Balance, Safe bottom-up deletion | \`O(h)\` height |
| Level-order BFS | \`collections.deque\` FIFO | Shortest unweighted hops, Right-side view, Zigzag layers | \`O(W)\` max width |

### Classic BST Validation Trap & Ancestor Interval Proof
A **Binary Search Tree (BST)** invariant requires EVERY key in \`node.left\`'s **entire subtree** to be \`< node.val\` and EVERY key in \`node.right\`'s **entire subtree** to be \`> node.val\`. Checking ONLY \`node.left.val < node.val < node.right.val\` fails trees like \`Root=5 -> Left=2 -> Right=7\`: node \`7\` exceeds its direct parent \`2\`, yet violates global ancestor root \`5\`! Always pass inherited interval bounds \`(low, high)\` top-down recursively:

\`\`\`python
class TreeNode:
    def __init__(self, val: int, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def is_valid_bst(node: TreeNode | None, low=float("-inf"), high=float("inf")) -> bool:
    if node is None:
        return True
    if not (low < node.val < high):
        return False
    return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)

def tree_diameter(root: TreeNode | None) -> int:
    best = 0
    def height(node: TreeNode | None) -> int:
        nonlocal best
        if node is None:
            return 0
        lh = height(node.left)
        rh = height(node.right)
        best = max(best, lh + rh)  # longest path passing through node
        return 1 + max(lh, rh)
    height(root)
    return best

good = TreeNode(5, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(8))
bad = TreeNode(5, TreeNode(2, TreeNode(1), TreeNode(7)), TreeNode(8))
print("Valid:", is_valid_bst(good), "Bad:", is_valid_bst(bad), "Dia:", tree_diameter(good))
\`\`\`

## 2. Iterative Stack Traversal, Lowest Common Ancestor & Recursion Limits
1. **Iterative In-Order Traversal**: Walk left pushing nodes onto an explicit heap stack until hitting \`None\`, pop, record value, then step \`cur = cur.right\`. Because CPython defaults to ~1,000 recursion frames, skewed trees of \`5,000\` nodes raise \`RecursionError\` recursively whereas iterative stack DFS handles millions of nodes on heap RAM cleanly!
2. **Lowest Common Ancestor (LCA)**: In a **BST**, walk downward in **O(h)** checking if both \`p, q < cur.val\` (go left) or both \`> cur.val\` (go right) — the split node IS the LCA! In an arbitrary **Binary Tree**, use Post-order DFS returning \`node\` when \`node in (p, q)\` or when BOTH left and right calls return non-null (**O(n)**).
3. **Why Self-Balancing Matters**: Inserting sorted keys \`1..n\` sequentially into a plain BST creates a linked chain of height \`n\`, degrading lookup to **O(n)**; **AVL** and **Red-Black Trees** apply local O(1) rotations preserving strict **O(log n)** height bounds.

## 3. Reconstructing Trees & Amortized Serialization Guarantees
- **Unique Reconstruction Rule**: Can Pre-order + Post-order alone rebuild any binary tree uniquely? **No** — when a parent has only ONE child, both placements satisfy the exact same pre/post sequences! Pairing **In-order** with EITHER **Pre-order** or **Post-order** (on distinct keys) determines root position and exact left/right subtree sizes uniquely in **O(n)** using a value-to-inorder-index map!
- **BFS / Pre-order Null Markers**: Storing \`#\` sentinel markers for empty children encodes even duplicate-key trees uniquely in one linear pass without requiring two separate traversal arrays.
`;

const PY_M6_HEAP_TRIE_MD = `
## 1. Binary Heaps, Priority Queues & Top-K Streaming (\`heapq\`)

An array-packed **Binary Min-Heap** maps tree parents and children using simple arithmetic indices with zero object pointer overhead:
- Parent of \`i\`: \`(i - 1) // 2\`
- Left child of \`i\`: \`2 * i + 1\` ; Right child of \`i\`: \`2 * i + 2\`
- Heap invariant: \`heap[parent] <= heap[child]\` for every edge (siblings need no ordering!).

Key complexities:
- **Peek minimum (\`heap[0]\`)**: **O(1)**
- **\`heappush\` / \`heappop\`**: **O(log n)** via sift-up / sift-down along tree height
- **Bottom-up Floyd \`heapq.heapify(arr)\`**: **O(n)** linear time! Why not \`O(n log n)\`? Half the nodes sit at leaf height \`0\` (zero swaps!), a quarter sit at height \`1\` (\`<= 1\` swap), summing geometrically \`sum(k * n / 2^(k+1)) < 2n = O(n)\`!

### Streaming Top-K Largest Pattern (\`O(n log k)\` Time, \`O(k)\` RAM)
Beginners frequently attempt Top-K Largest using a Max-Heap of all \`n\` elements (\`O(n)\` memory, \`O(n + k log n)\`). When streaming 100 million events in bounded RAM, maintain a **Min-Heap of size \`k\`**: every time \`len(min_heap) > k\`, \`heappop\` evicts the **smallest** candidate so strictly the \`k\` largest survivors remain!

\`\`\`python
import heapq

def top_k_largest(nums: list[int], k: int) -> list[int]:
    min_heap: list[int] = []
    for x in nums:
        heapq.heappush(min_heap, x)
        if len(min_heap) > k:
            heapq.heappop(min_heap)
    return sorted(min_heap, reverse=True)

print("Top 3:", top_k_largest([14, 3, 99, 27, 45, 8], 3))  # [99, 45, 27]
\`\`\`

## 2. Two-Heap Running Median, Tuple Ties & Lazy Deletion

Python \`heapq\` implements a Min-Heap only. Simulate a **Max-Heap** cleanly by negating numeric keys \`-x\` on push and negating again on pop! Pairing \`lo\` (Max-Heap storing the lower half) and \`hi\` (Min-Heap storing the upper half, maintained strictly balanced such that \`len(lo) == len(hi)\` or \`len(lo) == len(hi) + 1\`) answers streaming medians in **O(1)** peek and **O(log n)** insert:
- **Rebalancing Rule**: Always push new \`x\` into \`lo\` (via \`-x\`), immediately pop \`lo\`'s max into \`hi\`, and whenever \`len(hi) > len(lo)\`, move \`hi\`'s min back to \`lo\`.
- **Unordered Tie-Breaker Trap**: When pushing tuples \`(priority, payload)\` onto a heap where \`payload\` is an unorderable custom object, tied priorities raise \`TypeError: '<' not supported between instances\`! Include a strictly monotonic sequence counter \`(priority, seq_id, payload)\` to break ties deterministically in O(1).
- **Lazy Deletion Pattern**: Standard binary heaps lack O(log n) arbitrary mid-heap removal; mark removed IDs inside a \`deleted: set[int]\` (or counter map) and discard stale top entries strictly when peeking or popping (\`O(1)\` amortized!).

## 3. Tries (Prefix Trees) & Union-Find (Disjoint Set Union)

- **Trie (Prefix Tree)**: Branches one edge per character (\`O(L)\` lookup & \`starts_with(prefix)\` independent of dictionary word count \`N\`!). **Critical invariant**: store an explicit \`is_end: bool\` marker on nodes — never test \`len(children) == 0\`, because \`"app"\` ends on an internal node that ALSO extends to \`"apple"\`! Prefer Tries over Hash Maps whenever prefix autocomplete, wildcard matching, or lexicographic prefix enumeration is required.
- **Union-Find (Disjoint Set)**: Tracks connected components under dynamic \`union(u, v)\` merges and \`find(x)\` queries. Combining **Path Compression** (\`parent[x] = find(parent[x])\`) with **Union by Rank/Size** achieves amortized **\`O(alpha(n))\`** (inverse Ackermann, effectively constant \`< 5\` steps across the known universe!) — powering Kruskal's MST, bipartite conflict checking, and undirected cycle detection without running full DFS per edge!

\`\`\`python
class UnionFind:
    def __init__(self, n: int):
        self.parent = list(range(n))
        self.size = [1] * n
        self.components = n

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]  # path halving
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> bool:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        self.components -= 1
        return True

uf = UnionFind(4)
print(uf.union(0, 1), uf.union(1, 2), uf.union(0, 2), uf.components)  # True True False 2
\`\`\`

## 4. Common Priority Queue & DSU Pitfalls
1. **Top-K Smallest vs Top-K Largest Heap Polarity**: Keep a **Min-Heap** of size \`k\` to filter Top-K **Largest** (evicting smallest), and a **Max-Heap** (negated keys) of size \`k\` to filter Top-K **Smallest** (evicting largest!). Reversing heap polarity is the single most common exam mistake.
2. **Neglecting Both Optimizations Together in Union-Find**: Implementing Path Compression *without* Union by Rank degrades worst-case chains to \`Theta(log n)\` instead of \`O(alpha(n))\`, and querying \`uf.parent[x]\` directly instead of calling \`uf.find(x)\` reads stale unflattened roots after prior unions!
`;

const PY_M7_GRAPH_MD = `
## 1. Graph Representation, BFS Invariants & 3-Color Cycle Detection

A graph \`G = (V, E)\` models pairwise relationships (networks, dependencies, grids). For sparse real-world graphs (\`V = 100,000, E = 200,000\`), an **Adjacency Matrix** allocates \`O(V^2)\` (~10 billion entries -> Out-of-Memory!), whereas **Adjacency Lists** consume strictly **O(V + E)** memory!

Always verify graph properties carefully before selecting traversal strategy:
1. **Unweighted Shortest Path (BFS)**: Always mark \`seen.add(nxt)\` **AT ENQUEUE TIME** (never wait until \`popleft()\`!). Deferring visited marking lets shared vertices get enqueued repeatedly from multiple frontier parents, blowing up queue size exponentially on dense graphs.
2. **Multi-Source BFS**: Seed ALL initial sources simultaneously at \`dist = 0\` inside the starting \`deque\` to solve grid propagation ("nearest zero", "rotting oranges") in one single **O(V + E)** sweep.
3. **Directed Cycle Detection (3-Color DFS)**: Track \`0 = unvisited\`, \`1 = visiting (on active recursion stack)\`, \`2 = fully settled\`. Re-encountering State-1 proves a **Back-Edge (Directed Cycle)**; hitting State-2 is simply a harmless cross/forward edge in a valid DAG!
4. **Topological Sort (Kahn Algorithm)**: Count \`in_degree\`, push \`0\`-degree vertices onto \`deque\`, pop and decrement outgoing neighbors' in-degrees. If fewer than \`V\` nodes pop, a directed cycle blocked remaining dependencies!

\`\`\`python
from collections import deque
import heapq

def topological_order(n: int, edges: list[tuple[int, int]]) -> list[int]:
    adj: list[list[int]] = [[] for _ in range(n)]
    indeg = [0] * n
    for u, v in edges:
        adj[u].append(v)
        indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order: list[int] = []
    while q:
        node = q.popleft()
        order.append(node)
        for nxt in adj[node]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                q.append(nxt)
    return order if len(order) == n else []

def dijkstra(n: int, adj: list[list[tuple[int, int]]], src: int) -> list[float]:
    dist = [float("inf")] * n
    dist[src] = 0
    pq: list[tuple[float, int]] = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:  # Skip stale priority queue entries!
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (dist[v], v))
    return dist

print("Topo:", topological_order(4, [(0, 1), (0, 2), (1, 3), (2, 3)]))
\`\`\`

## 2. Why Dijkstra Fails on Negative Edges, Cycle Intuition & MST Cut Property

Dijkstra greedily locks the smallest unsettled distance \`u\` under the invariant that non-negative future hops cannot shrink cumulative distance (\`dist[u] + w >= dist[u]\` when \`w >= 0\`). When even one negative edge weight exists, a longer-hop path traversing that negative edge CAN lower an already-popped vertex! Whenever negative weights appear:
- **DAGs (Directed Acyclic Graphs)**: Sort topologically and relax edges once along topological order in strict linear **\`O(V + E)\`** — handles arbitrary negative weights effortlessly!
- **General Directed Graphs With Negative Weights**: Run **Bellman-Ford** (\`V - 1\` full passes relaxing all \`E\` edges). Since any simple shortest path traverses at most \`V - 1\` edges, any edge that STILL relaxes on pass \`V\` proves a **Negative-Weight Cycle** reachable from source!
- **0/1 BFS (Binary Edge Weights)**: Push zero-weight neighbors to the **front** (\`dq.appendleft\`) and unit-weight neighbors to the **back** (\`dq.append\`), avoiding binary heap logarithmic overhead completely (\`O(V + E)\`).

### Minimum Spanning Trees: Kruskal vs Prim & The Cut Property
Every MST algorithm relies on the **Cut Property**: across any partition \`(S, V - S)\` of graph vertices, the strictly minimum-weight edge crossing that cut safely belongs to an MST!
- **Kruskal's Algorithm**: Sorts all \`E\` edges ascending (\`O(E log E)\`) and merges disjoint endpoints using **Union-Find** — ideal for **sparse** graphs (\`E ~ V\`).
- **Prim's Algorithm**: Grows one tree outward using a binary heap keyed by edge weight — faster on **dense** graphs (\`E ~ V^2\`) cleanly without full edge sorting!

| Algorithm | Edge Weights Allowed | Complexity | Primary Graph Use Case |
| :--- | :--- | :--- | :--- |
| BFS | Unweighted (\`w = 1\`) | \`O(V + E)\` | Minimum edge count hops, multi-source grids |
| 0/1 BFS (\`deque\`) | Strictly \`0\` or \`1\` | \`O(V + E)\` | Zero/one cost grids without heap overhead |
| Dijkstra (PQ) | Non-negative (\`w >= 0\`) | \`O((V + E) log V)\` | Road networks, routing latency |
| Bellman-Ford | Arbitrary (detects neg cycles!) | \`O(V * E)\` | Negative edges or arbitrage cycle detection |
| Floyd-Warshall | Arbitrary (no neg cycles) | \`O(V^3)\` | Compact all-pairs shortest distances (\`V <= 400\`) |
| Kruskal / Prim | Undirected weighted | \`O(E log E)\` | Minimum Spanning Tree connecting all vertices |

## 3. Common Graph & Priority-Queue Pitfalls
1. **Stale Heap Entries in Dijkstra**: Lazy duplicate pushes into \`heapq\` MUST begin every pop iteration with \`if d > dist[u]: continue\` — omitting that guard degrades multi-edge graphs into redundant \`O(E^2)\` traversals!
2. **Checking Directed Cycles Without 3 Colors**: Undirected graphs detect cycles with a 2-state \`visited\` set (ignoring parent edge), whereas directed graphs require **3 states** (\`unvisited\`, \`visiting\` on stack, \`done\`) because hitting a settled diamond node (\`done\`) is NOT a cycle!
`;

const PY_M8_DP_MD = `
## 1. Dynamic Programming Foundations: Overlapping Subproblems + Optimal Substructure

Brute-force recursion solves Fibonacci, Coin Change, or Edit Distance in exponential **O(2^n)** by recomputing identical subproblems millions of times. **Dynamic Programming (DP)** applies whenever two properties hold:
1. **Optimal Substructure**: An optimal global answer composes cleanly from optimal subproblem answers.
2. **Overlapping Subproblems**: Recursive subtrees repeatedly request the same sub-states.

Compare the two implementation styles:
- **Top-Down Memoization**: Recursive DFS + cache (\`@lru_cache\` or \`memo = {}\`). Evaluates ONLY reachable states lazily, yet hits Python recursion limits on deep chains.
- **Bottom-Up Tabulation**: Iterative table ordering from base states upward. Zero stack-overflow risk, great CPU cache locality, and easy rolling-row memory compression!

### Unbounded Coin Change vs 0/1 Knapsack Loop Ordering (Critical Exam Trap!)
- **Coin Change / Unbounded** (coins reusable indefinitely): loop amount **forward** \`for a in range(c, amount + 1): dp[a] = min(dp[a], dp[a - c] + 1)\`.
- **0/1 Knapsack** (each item usable at most ONCE in 1D table): loop capacity **backward** \`for cap in range(W, w - 1, -1): dp[cap] = max(dp[cap], dp[cap - w] + val)\` so updating \`dp[cap]\` reads strictly from the untouched previous-item row \`dp[cap - w]\`!

### Why Greedy Fails on Non-Canonical Coin Denominations
Suppose \`coins = [1, 3, 4]\` and \`amount = 6\`. A greedy strategy picks largest \`4\`, leaving \`2 -> 1 + 1\` (**3 coins**), whereas optimal DP finds \`3 + 3\` (**2 coins**)!

\`\`\`python
def coin_change_min(coins: list[int], amount: int) -> int:
    INF = amount + 1
    dp = [INF] * (amount + 1)
    dp[0] = 0
    for a in range(1, amount + 1):
        for c in coins:
            if a >= c and dp[a - c] + 1 < dp[a]:
                dp[a] = dp[a - c] + 1
    return -1 if dp[amount] > amount else dp[amount]

def longest_common_subsequence(a: str, b: str) -> int:
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[m][n]

print("Min coins [1,3,4] -> 6:", coin_change_min([1, 3, 4], 6))  # 2
print("LCS abcde / ace:", longest_common_subsequence("abcde", "ace"))  # 3
\`\`\`

## 2. LCS Trace, Space Compression, Backtracking & Greedy Exchange Arguments

When grading university dynamic programming exams, graders look for four concrete skills beyond raw code memorization:
1. **Explicit State & Recurrence Definition**: Define \`dp[i][j]\` cleanly in plain English (*"length of longest common subsequence between prefixes \`a[:i]\` and \`b[:j]\`"*), list base boundaries (\`dp[0][*] = 0\`, \`dp[*][0] = 0\`), write the exact transition, and state iteration direction!
2. **Rolling 1D Space Compression**: Because row \`i\` of LCS, Edit Distance, or 0/1 Knapsack depends strictly on row \`i - 1\` (plus left neighbor \`dp[i][j - 1]\`), keeping only two rows — or a single row updated with \`prev_diag\` — shrinks **O(m * n)** matrix space down to **O(min(m, n))**!
3. **Greedy Choice Proof vs DP**: Greedy succeeds ONLY when a local choice strictly preserves optimal completion (**Greedy Exchange Argument**). On Interval Scheduling, choosing the task ending earliest (\`min end\`) is always exchangeable onto an optimal schedule; on **Weighted** Interval Scheduling or \`coins = [1, 3, 4]\` -> \`6\`, values invalidate exchangeability, forcing full DP!
4. **Backtracking State Restoration**: Always undo path mutations (\`path.pop()\`) immediately upon returning so sibling branches never inherit stale elements. For duplicate-containing inputs (\`[1, 2, 2]\`), sort first and skip same-depth duplicates (\`if i > start and nums[i] == nums[i - 1]: continue\`).

| DP Family | Canonical State | Time / Space | Critical Transition Trap |
| :--- | :--- | :--- | :--- |
| Linear 1D (\`House Robber\`, \`Climb\`) | \`dp[i]\` best using prefix \`..i\` | \`O(n)\` / \`O(1)\` rolling | Confusing inclusive vs exclusive end state |
| 0/1 Knapsack | \`dp[cap]\` max value at capacity \`cap\` | \`O(n * W)\` / \`O(W)\` | Loop capacity **backward** \`W -> w\` to prevent multi-use! |
| Unbounded Coin Change | \`dp[amt]\` min coins summing to \`amt\` | \`O(c * amt)\` / \`O(amt)\` | Loop amount **forward** \`c -> amt\`; seed \`amount + 1\` INF |
| 2D String (\`LCS\`, \`Edit Dist\`) | \`dp[i][j]\` over prefixes \`a[:i], b[:j]\` | \`O(m * n)\` / \`O(n)\` | Forgetting \`i - 1\` / \`j - 1\` string 0-index offset |
| Longest Increasing Subseq (LIS) | Patience tails array + \`bisect_left\` | \`O(n log n)\` / \`O(n)\` | Use \`bisect_left\` for strictly increasing, \`bisect_right\` for \`<=\` |
`;

// =========================================================================
// PYTHON PROGRAMMING FOUNDATIONS DEEP ESSAYS (PAIRED WITH CPYTHON DOCS, >= 700w EACH)
// =========================================================================

const PYCORE_M1_B_MD = `
## 1. Objects, References & Memory Binding in Python

In static languages like C++, declaring \`int x = 5;\` allocates a fixed stack slot holding raw 32-bit bytes directly. In Python, **EVERY value lives as a typed runtime heap object (\`PyObject\`), and variable names act strictly as reference labels bound to object pointers**:
- \`a = [1, 2]\`: allocates a \`list\` heap object and binds name \`a\` inside the active scope frame.
- \`b = a\`: binds a second label \`b\` pointing to the **exact same heap object** (\`a is b == True\`). Calling \`b.append(3)\` mutates the shared object in-place, so \`print(a)\` outputs \`[1, 2, 3]\`!
- \`b = [9]\`: rebinds label \`b\` onto a brand-new heap list, leaving \`a\` completely untouched!

### \`a = a + [3]\` vs \`a += [3]\` (Classic Exam Trap!)
Look closely at the subtle difference between \`+\` and \`+=\` on Python lists:
- \`a = a + [3]\` creates a **NEW list** and rebinds \`a\` only; any existing alias \`b = a\` stays unchanged (\`b == [1, 2]\`).
- \`a += [3]\` invokes \`list.__iadd__\` (**in-place extend**), mutating the existing heap object directly so alias \`b\` ALSO changes to \`[1, 2, 3]\`!

## 2. Equality (\`==\`) vs Identity (\`is\`) & Truthiness Traps

- **\`==\` tests semantic value equality** (\`__eq__\`), whereas **\`is\` tests pointer address identity** (\`id(x) == id(y)\`).
- CPython caches small integers \`[-5, 256]\` and short compile-time strings as an optimization, so \`a = 10; b = 10; a is b\` happens to be \`True\` — while dynamically computed \`x = 300; y = int("300"); x is y\` evaluates \`False\`! Reserve \`is\` and \`is not\` exclusively for singletons (\`None\`, \`True\`, \`False\`).
- **Truthiness Hazard**: \`0\`, \`0.0\`, \`""\`, \`[]\`, \`{}\`, and \`None\` ALL evaluate Falsy inside \`if val:\`! Whenever \`0\` or \`""\` are legitimate domain values (e.g., index \`0\`, score \`0\`), ALWAYS write explicit \`if val is not None:\`!

## 3. Slicing Mechanics, Half-Open Bounds & O(n) String Joining

| Expression | Meaning | Result on \`"CortexLearn"\` | Out-of-Bounds Safe? |
| :--- | :--- | :--- | :--- |
| \`s[0:6]\` | Slice indices \`0..5\` | \`"Cortex"\` | Yes (clamps cleanly) |
| \`s[-5:]\` | Last 5 characters | \`"Learn"\` | Yes |
| \`s[::2]\` | Every 2nd character | \`"CreLan"\` | Yes |
| \`s[::-1]\` | Reversed copy | \`"nraeLxetroC"\` | Yes |
| \`s[99]\` | Direct subscript | Raises \`IndexError\` | No — check length first |

### \`str\` vs \`bytes\`, \`removesuffix\` & \`split()\` Without Args
1. **Zero-arg \`.split()\` vs \`.split(" ")\`**: \`.split()\` strips outer whitespace and splits across arbitrary runs of spaces, tabs, and newlines (\`"  a\\t b  ".split() -> ["a", "b"]\`), whereas \`.split(" ")\` leaks empty \`""\` tokens!
2. **Never use \`.strip(".py")\` to trim suffixes**: \`.strip(chars)\` removes a **character set**, stripping \`"app_py.py"\` down to \`"app_"\`! Use Python 3.9+ \`s.removesuffix(".py")\` / \`s.removeprefix(...)\`.
3. **Linear String Assembly**: Because \`str\` is immutable, \`out += token\` inside loops risks \`O(n^2)\` copying; collect parts into a \`list\` and finish with \`"".join(parts)\` in single-pass \`O(n)\`.

\`\`\`python
tokens = "   Cortex   Learn   Python   ".strip().lower().split()
slug = "-".join(tokens)
print("Slug:", slug)  # cortex-learn-python
print("Suffix fix:", "app_py.py".removesuffix(".py"))  # app_py
\`\`\`

## 4. Reference Counting, Cycle GC & Exam Pitfalls Checklist
1. **CPython Deterministic Reference Counting**: Every \`PyObject\` carries an \`ob_refcnt\` counter incremented on alias assignment and decremented immediately when names go out of scope or \`del x\` runs. Once \`ob_refcnt == 0\`, memory frees instantly — yet cyclic references (\`a.next = b; b.next = a\`) keep \`ob_refcnt >= 1\`, requiring CPython's periodic generational garbage collector to sweep unreachable cycles.
2. **Floating-Point Representation Hazard**: Binary IEEE-754 floats cannot represent base-10 fractions like \`0.1\` or \`0.2\` cleanly (\`0.1 + 0.2 == 0.30000000000000004\`)! Never assert exact \`==\` on floats — compare tolerances via \`math.isclose(a, b, rel_tol=1e-9)\`, or perform financial ledger calculations using exact \`decimal.Decimal("0.1")\` / integer cents.
3. **Boolean Precedence Trap**: \`x == 1 or 2\` parses as \`(x == 1) or (2)\`, ALWAYS evaluating truthy! Always compare explicitly (\`x in (1, 2)\`) and chain range inequalities directly (\`0 <= idx < len(arr)\`).
`;

const PYCORE_M1_NOTES_MD = `
## 1. Pure Functions, Signatures & LEGB Scope Resolution

Clean Python separates messy external I/O (\`sys.stdin\`, files, network sockets) from **pure deterministic functions** taking explicit parameters and returning structured values. Pure functions make unit testing effortless because \`assert compute_score(args) == expected\` requires zero stdout mocking!

Whenever code reads an unqualified variable name \`x\`, Python traverses four nested namespaces in strict **LEGB** order:
1. **L (Local)**: Names bound inside the current \`def\` or \`lambda\` frame.
2. **E (Enclosing)**: Names bound inside any enclosing outer function scopes (closures).
3. **G (Global)**: Module-level top names inside the current \`.py\` file.
4. **B (Built-in)**: Standard names (\`len\`, \`int\`, \`list\`, \`sum\`, \`ValueError\`).

### \`UnboundLocalError\` & Shadowing Built-ins
Assigning ANY variable anywhere inside a function body (\`count += 1\`) marks \`count\` as **Local** for the entire function at compile time! If the inner function attempts to read \`count\` before assigning it without declaring \`nonlocal count\` (for enclosing) or \`global count\`, Python raises \`UnboundLocalError\`! Equally important: NEVER shadow built-ins like \`list = [1, 2]\` or \`str = "abc"\`, or later calls like \`list("xyz")\` crash with \`TypeError: 'list' object is not callable\`.

## 2. Avoiding the Classic Mutable Default Argument Trap

Python evaluates default expressions in \`def f(x=[]):\` **strictly ONCE when the \`def\` statement executes at module load**, NOT on each function call! Every invocation omitting \`bucket\` appends into the exact same shared list instance!

\`\`\`python
def buggy_append(tag: str, bucket: list[str] = []) -> list[str]:
    bucket.append(tag)
    return bucket

def safe_append(tag: str, bucket: list[str] | None = None) -> list[str]:
    if bucket is None:
        bucket = []
    bucket.append(tag)
    return bucket

print("Buggy:", buggy_append("a"), buggy_append("b"))  # ['a', 'b'] ['a', 'b'] !!
print("Safe:", safe_append("a"), safe_append("b"))     # ['a'] ['b']
\`\`\`

### Parameter Design, \`*args\`/\`**kwargs\` & Closure Capture Rules
1. **Keyword-Only Guard \`*\`**: Declare configuration flags after \`*\` (\`def connect(host: str, *, timeout: float = 5.0, tls: bool = True)\`) so callers cannot confuse positional booleans like \`connect("db", True, False)\`. Similarly, \`/\` marks **positional-only** parameters (\`def pow(x, y, /)\`) matching C builtins cleanly.
2. **Argument Unpacking (\`*\` vs \`**\`)**: Passing \`fn(*pair)\` unpacks sequence positionals while \`fn(**opts)\` unpacks dictionary keyword arguments; inside signatures, \`*args\` collects extra positionals as a \`tuple\` and \`**kwargs\` collects remaining named options as a \`dict\`.
3. **Late-Binding Loop Closures**: Writing \`[lambda: i for i in range(3)]\` creates 3 lambdas capturing the SAME variable cell \`i\` whose final value after the loop ends is \`2\` — so ALL three return \`2\`! Capture the current loop snapshot eagerly via a default value binding: \`[lambda i=i: i for i in range(3)]\` (yielding \`[0, 1, 2]\`).
4. **Multi-Key Sorting & Decorators**: Pair tuple keys with negation for mixed direction: \`sorted(rows, key=lambda r: (-r["score"], r["name"]))\` sorts scores descending and breaks ties alphabetically ascending! And remember Python decorators \`@functools.wraps(fn)\` preserve the wrapped function's \`__name__\` and \`__doc__\` metadata cleanly across higher-order wrappers.

| Signature Feature | Syntax Example | Runtime Trap Avoided |
| :--- | :--- | :--- |
| Mutable Default Fix | \`def f(xs: list[int] \\| None = None):\` | Prevents shared list state surviving across unrelated calls |
| Keyword-Only Divider | \`def save(data, *, atomic: bool = True):\` | Eliminates swapped boolean arguments at call sites |
| Eager Loop Binding | \`lambda x, idx=i: x + idx\` | Prevents all callbacks from reading the final loop index |
| Lexical Rebinding | \`nonlocal count\` | Avoids \`UnboundLocalError\` when incrementing outer closure counters |

### Positional-Only \`/\`, Docstrings & Modular Testing Habits
- Use **\`def divide(num, denom, /):\`** when parameter names are arbitrary implementation details so callers passing positional arguments won't break if internal variable names rename later.
- Remember Python passes **object references by value (call-by-object-reference)**: mutating a passed \`list\` inside a helper (\`items.append(x)\`) mutates the caller's list too, whereas rebinding the parameter name (\`items = []\`) only updates the function's local frame binding!
`;

const PYCORE_M2_MD = `
## 1. Collections, Mutability, Aliasing & Hashability

Choosing the right built-in container controls both correctness and asymptotic runtime:

| Type | Ordered? | Mutable? | Hashable? | Avg Lookup | Ideal Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| \`list\` | Yes | Yes | No | O(1) idx / O(n) scan | Dynamic stacks, ordered arrays |
| \`tuple\` | Yes | No | If elems hashable | O(1) idx / O(n) scan | Fixed records, composite dict keys |
| \`set\` | Unordered | Yes | Elements hashable | **O(1)** membership | Fast deduplication, set algebra (\`&\`, \`-\`, \`\|\`, \`^\`) |
| \`dict\` | Insertion order | Yes | Keys hashable | **O(1)** lookup | Hash maps, indexes, \`Counter\`, \`defaultdict\` |
| \`frozenset\` | Unordered | No | Yes (if elements ok) | **O(1)** membership | Immutable config constant sets & dict keys |

### The Hashability Contract (\`__hash__\` & \`__eq__\`)
Dictionaries and sets store items in hash buckets. Two equal objects (\`a == b\`) **MUST produce identical hashes** (\`hash(a) == hash(b)\`), and a key's hash must NEVER mutate while sitting inside a hash table. That is why mutable \`list\` and \`set\` raise \`TypeError: unhashable type\`, and why \`{}\` constructs an empty **dictionary** while \`set()\` constructs an empty **set**!

## 2. 2D Matrix Aliasing Bug, Shallow vs Deep Copy & Safe Dict Iteration

Initializing \`grid = [[0] * 3] * 4\` creates **4 aliases pointing to ONE single row list**! Mutating \`grid[0][1] = 9\` corrupts every row simultaneously (\`[[0, 9, 0], [0, 9, 0], ...]\`). Always allocate independent rows via list comprehension: \`[[0] * 3 for _ in range(4)]\`.

Similarly:
- **Shallow Copy (\`.copy()\`, \`list(xs)\`, \`xs[:]\`)**: Clones ONLY the outer container pointers — nested mutable lists/dicts inside remain shared with the original! Use \`copy.deepcopy(obj)\` whenever cloning nested mutable objects.
- **Mutating While Iterating**: Deleting keys inside \`for k in d: del d[k]\` raises \`RuntimeError: dictionary changed size during iteration\`. Snapshot keys first (\`for k in list(d):\`) or build a filtered comprehension \`{k: v for k, v in d.items() if ...}\`.
- **Non-mutating Merge (\`|\`)**: Python 3.9+ \`merged = defaults | overrides\` combines configs cleanly without mutating \`defaults\`, and \`.get(k, fallback)\` inspects without inserting keys unlike \`.setdefault()\`.

\`\`\`python
from collections import Counter, defaultdict

rosters: dict[str, set[str]] = defaultdict(set)
for stu, course in [("ada", "cs101"), ("linus", "cs101"), ("ada", "cs101")]:
    rosters[course].add(stu)
print("Roster:", sorted(rosters["cs101"]))  # ['ada', 'linus']
print("Top counts:", Counter(["py", "sql", "py", "cpp"]).most_common(2))
\`\`\`

## 3. Comprehension Scoping, \`defaultdict\` vs \`dict.get\`, and Sorting Stability
1. **\`dict.setdefault(k, default)\` vs \`dict.get(k, default)\` Read Trap**: \`d.get(k, [])\` evaluates without mutating \`d\`, whereas \`d.setdefault(k, [])\` permanently **inserts** the key even on misses! On large read-heavy maps, prefer \`d.get()\` or \`defaultdict(set)\` depending on whether missing reads should mutate state.
2. **Dictionary View Objects (\`.keys()\`, \`.values()\`, \`.items()\`)**: Views stay dynamically linked to the dictionary with **O(1)** extra RAM (never allocate temporary lists in hot paths) and even support set-like intersections (\`d1.keys() & d2.keys()\`) directly!
3. **List vs Generator Comprehensions**: List comprehensions (\`[x*2 for x in seq if x > 0]\`) materialize eager lists and keep loop variables strictly inside their own comprehension scope (Python 3 never leaks \`x\` into enclosing locals!); replacing \`[]\` with \`()\` creates a zero-memory lazy generator!
4. **Common Exam Trap — Unpacking & Slice Assignment**: \`head, *middle, tail = records\` unpacks variable-length sequences cleanly without off-by-one slicing errors, while \`xs.sort()\` returns \`None\` in place whereas \`sorted(xs)\` returns a brand-new sorted \`list\` leaving \`xs\` intact!
5. **FIFO Queue Performance (\`collections.deque\` vs \`list.pop(0)\`)**: Calling \`list.pop(0)\` shifts every remaining element leftward in **\`O(n)\`** time per pop (\`O(n^2)\` over \`n\` messages!); use \`collections.deque\` for **\`O(1)\`** \`append()\` and \`popleft()\` on queues, BFS frontiers, and bounded ring buffers (\`deque(maxlen=k)\`).
`;

const PYCORE_M3_MD = `
## 1. EAFP Exceptions, \`try / except / else / finally\` & \`with\` Context Hygiene

Python favors **EAFP (Easier to Ask Forgiveness than Permission)** over **LBYL (Look Before You Leap)**:
- **LBYL Hazard**: Checking \`if os.path.exists(p): open(p)\` introduces a TOCTOU (Time-of-Check to Time-of-Use) race if another process deletes or replaces \`p\` between checks, and double-checks paths redundantly.
- **EAFP Pattern**: Attempt parsing/opening directly inside a minimal \`try:\` block and catch the exact expected exception type (\`except ValueError:\` or \`except FileNotFoundError:\`).

### Anatomy of \`try / except / else / finally\`
1. **\`try:\`**: Keep ONLY the narrow line(s) expected to raise (e.g., \`val = int(raw)\`).
2. **\`except ValueError as exc:\`**: Handle expected domain failures or wrap cleanly with \`raise ConfigError("invalid integer") from exc\` preserving \`__cause__\` traceback. NEVER write bare \`except:\` or \`except Exception: pass\`, which silently swallow \`NameError\`, \`KeyboardInterrupt\`, and logic bugs!
3. **\`else:\`**: Executes ONLY when \`try\` succeeded exception-free — preventing downstream happy-path errors from accidentally getting caught by \`except ValueError\`!
4. **\`finally:\`**: Always runs on normal exit, early \`return\`, OR uncaught exceptions for deterministic cleanup (never put \`return\` inside \`finally\`, as it silently overrides exceptions and prior returns!).

## 2. Deterministic Context Managers (\`with\`), \`pathlib\`, \`csv\` & UTF-8 Hygiene

Always open files via \`with open(path, encoding="utf-8") as f:\` so OS file descriptors close deterministically even on early return or exceptions. Specifying \`encoding="utf-8"\` avoids cross-platform Windows \`cp1252\` decoding crashes! For CSV files, pass \`newline=""\` so the \`csv\` module manages RFC-4180 CRLF endings without extra blank rows on Windows. And prefer \`pathlib.Path\` (\`base / "logs" / "events.json"\`) over brittle string path concatenation.

\`\`\`python
import json

def safe_parse_ledger(lines: list[str]) -> tuple[int, int]:
    total = skipped = 0
    for ln in lines:
        s = ln.strip()
        if not s:
            continue
        try:
            amt = int(s)
        except ValueError:
            skipped += 1
        else:
            total += amt
    return total, skipped

print("Ledger:", safe_parse_ledger(["100", "bad", "-25", ""]))  # (75, 1)
print("JSON:", json.loads('{"status": "ok", "count": 2}'))
\`\`\`

## 3. Standard Library Essentials: \`json\`, \`re\`, \`logging\` & Exception Groups

| Stdlib Tool | Primary Function | Exam / Production Pitfall to Avoid |
| :--- | :--- | :--- |
| \`pathlib.Path\` | Object-oriented cross-platform paths (\`p / "sub" / "f.json"\`) | Don't use \`open(str)\` string joins like \`dir + "/" + file\` across Windows/Linux |
| \`json.loads\` / \`dumps\` | Strict RFC 8259 JSON parsing (\`JSONDecodeError\`) | Never pass untrusted input to \`eval()\`; specify \`sort_keys=True\` for canonical hashes |
| \`re.compile\` | Pre-compiled regex finite automata | Use raw strings \`r"\\d+"\`; guard catastrophic backtracking on nested quantifiers |
| \`logging\` | Level-filtered structured diagnostics | Avoid bare \`print()\` debugging in libraries; configure handlers cleanly once at entry |
| \`traceback\` / \`raise ... from\` | Explicit exception cause chaining | Never write \`raise MyErr()\` inside \`except:\` without \`from err\` or \`from None\` |

### Custom Exceptions & Python 3.11+ Exception Hygiene
Subclass \`class ValidationError(ValueError):\` rather than \`BaseException\` directly so callers catching \`Exception\` can handle domain errors cleanly while signals like \`KeyboardInterrupt\` and \`SystemExit\` (which inherit from \`BaseException\`, NOT \`Exception\`) still interrupt processes reliably!

### Structured Data Safety: \`json\` vs \`pickle\` & Context Cleanup Order
- **Never deserialize untrusted bytes with \`pickle\`**: Unpickling untrusted payloads executes arbitrary bytecode constructors (\`__reduce__\`), yielding instant Remote Code Execution (RCE); stick to \`json.loads\` and schema validation!
- **Atomic Multiple Context Managers**: Python supports single \`with\` cleanup spanning multiple files/locks cleanly (\`with open(src, encoding="utf-8") as fin, open(dst, "w", encoding="utf-8") as fout:\`) — unwinding in strict reverse order even when write exceptions occur mid-stream!
`;

const PYCORE_M4_MD = `
## 1. Lazy Generators (\`yield\`), Single-Pass Safety & \`itertools\`

Returning a giant list \`[transform(x) for x in stream]\` from 10 million rows buffers hundreds of megabytes in RAM upfront before the caller processes row 1. Replacing \`return [...]\` with **\`yield\`** suspends frame state and streams items lazily in **O(1) peak auxiliary RAM**!

### Critical Generator Trap: Single-Pass Exhaustion
Unlike lists, generators are **single-pass iterators**. Writing:
\`\`\`python
count = len(list(gen))
total = sum(gen)  # BUG: gen is ALREADY exhausted -> returns 0!
\`\`\`
destroys all elements in \`list(gen)\`! Always accumulate multiple aggregates together inside a single \`for val in gen:\` loop, or use \`itertools.islice(gen, k)\` to bound infinite/large streams safely without full materialization. Also pair generator expressions \`any(pred(x) for x in xs)\` / \`all(...)\` for O(1)-space short-circuiting.

## 2. OOP Classes, C3 MRO & \`@dataclass\` Value Models

1. **\`self\`, \`@classmethod\`, \`@staticmethod\` & \`@property\`**: Instance methods receive receiver \`self\`; \`@classmethod\` receives \`cls\` for inheritance-safe alternate constructors (\`Event.from_json(...)\`); \`@property\` adds transparent validation behind attribute syntax.
2. **Class vs Instance Attributes**: Define mutable collections strictly on \`self\` inside \`__init__\` (or via \`field(default_factory=list)\` in \`@dataclass\`), NEVER on the class body where every instance would share one mutated list!
3. **\`@dataclass(frozen=True)\`**: Auto-generates \`__init__\`, \`__repr__\`, \`__eq__\`, immutability, AND \`__hash__\` so value objects work directly as \`dict\` keys or \`set\` members! Add \`slots=True\` on massive collections to omit per-instance \`__dict__\`.
4. **C3 MRO & \`super()\`**: Multiple inheritance resolves attribute lookups along a deterministic linearized C3 \`__mro__\`, ensuring cooperative \`super().__init__()\` initializes diamond bases exactly once.

\`\`\`python
from dataclasses import dataclass, field

@dataclass(frozen=True)
class Event:
    service: str
    latency_ms: int

@dataclass
class BatchQueue:
    items: list[Event] = field(default_factory=list)

def high_latency(events: list[Event], cutoff: int):
    for ev in events:
        if ev.latency_ms >= cutoff:
            yield ev.latency_ms

count = total = 0
for val in high_latency([Event("api", 40), Event("db", 210), Event("auth", 160)], 150):
    count += 1
    total += val
print(f"count={count} sum={total}")  # count=2 sum=370
\`\`\`

## 3. Iterator Protocol, \`yield from\`, Mixins & Structural Typing (\`Protocol\`)

| Concept | Mechanism | Key Exam Invariant |
| :--- | :--- | :--- |
| Iterator vs Iterable | Iterable implements \`__iter__() -> Iterator\`; Iterator implements BOTH \`__iter__()\` (returning \`self\`) & \`__next__()\` | Every iterator IS an iterable, yet NOT every iterable (like \`list\`) is exhausted after one pass! |
| Generator Delegation | \`yield from sub_gen()\` | Streams values directly from sub-generators and forwards exceptions/values cleanly |
| \`itertools.islice\` / \`groupby\` | Lazy slice & contiguous run grouping | \`itertools.groupby\` groups **adjacent** equal keys ONLY — sort by key first if unordered! |
| \`__slots__\` | Replaces per-instance \`__dict__\` with fixed tuple descriptors | Cuts RAM footprint 40-60% across millions of small records |
| \`typing.Protocol\` | Structural subtyping (static duck typing!) | Any class implementing matching methods satisfies a \`Protocol\` without explicit inheritance! |

### Classic OOP Exam Trap: Calling \`Parent.__init__(self)\` Manually
In diamond inheritance (\`class D(B, C):\` where both \`B\` and \`C\` inherit \`A\`), calling \`A.__init__(self)\` directly initializes \`A\` **TWICE**, clobbering state! Always use cooperative \`super().__init__(**kwargs)\` so CPython's **C3 MRO linearization** visits shared ancestor \`A\` strictly **once**!
`;

// =========================================================================
// BUILD COURSE 1: PYTHON & DSA MASTERY (8 MODULES, 18 NOTES, 6 LABS, 120 Qs)
// =========================================================================
function buildPythonDsaCourse() {
  const seenPrompts = new Set();

  const dsaQuizMap = {
    m1: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    m2: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    m3: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
    m4sort: [30, 31, 32, 33, 34, 35, 36, 37, 38, 39],
    m4tree: [40, 41, 42, 47, 49, 80, 81, 91, 98, 109],
    m6heap: [43, 44, 45, 46, 48, 55, 72, 73, 74, 86],
    m7graph: [50, 51, 52, 53, 54, 56, 57, 58, 59, 78],
  };
  const dsaExamPool = remainingByIndices(DSA_EXAM_QUESTIONS, Object.values(dsaQuizMap));
  const examCursor = { idx: 0 };

  const hashDoc = readJsAlgoDoc('src/data-structures/hash-table')
    .replace(/^#\s+[^\r\n]+\r?\n?/, '')
    .trim();
  const pyM1HashDeep = balanceCodeFences(
    sanitizeEducationalProse(`# Hash Collisions, Open Addressing & Load Factor Internals

${hashDoc}

## 1. Collision Resolution Tradeoffs: Separate Chaining vs Open Addressing

When a hash function \`h(key) % capacity\` maps two distinct keys onto the same slot, **collision resolution** preserves correctness without losing entries:

| Strategy | Collision Handling | Deletion Safety | Cache Locality | Worst Case (\`bad hash\`) |
| :--- | :--- | :--- | :--- | :--- |
| **Separate Chaining** | Linked bucket list per slot | Direct node unlink | Pointer chasing | \`O(n)\` |
| **Linear Probing** | Next slot \`(h + i) % M\` | Needs \`TOMBSTONE\` sentinel! | Excellent L1 spatial locality | \`O(n)\` (Primary Clustering) |
| **Quadratic Probing** | \`(h + c1*i + c2*i^2) % M\` | Needs \`TOMBSTONE\` sentinel | Good locality; avoids primary clustering | \`O(n)\` |
| **Double Hashing** | \`(h1(k) + i * h2(k)) % M\` | Needs \`TOMBSTONE\` sentinel | Moderate; minimizes secondary clustering | \`O(n)\` |

### Why Open Addressing Requires \`TOMBSTONE\` Sentinels on Delete
Suppose keys \`A\` and \`B\` both hashed to slot \`3\`: \`A\` sits at \`3\`, and \`B\` probed forward to \`4\`. If you later delete \`A\` and set slot \`3\` back to \`EMPTY\`, searching for \`B\` starts at \`3\`, sees \`EMPTY\`, and **falsely stops early reporting \`B\` absent**! Marking deleted slots with a \`TOMBSTONE\` sentinel instructs lookups to keep probing past \`3\` while letting future inserts reuse deleted slots cleanly.

## 2. Python Open Addressing Mechanics & Rehash Thresholds

Unlike linked chaining, CPython \`dict\` uses a compact open-addressing hash table splitting an \`indices\` sparse probe array (8 bytes -> 1–8 byte index width depending on capacity) from a dense insertion-ordered \`entries\` table storing \`(hash, key, value)\` records. This design yields two major wins:
1. **Guaranteed Insertion Order**: Iterating \`.items()\` simply loops sequentially over dense \`entries\` without scanning empty slots!
2. **Load Factor \`alpha <= 2/3\`**: Whenever active entries exceed **2/3 capacity (~66.7%)**, CPython allocates a larger power-of-2 bucket array and rehashes live entries so average probe chains stay ~1–2 cache hits (**expected O(1)**).

### Cryptographic Hash Randomization (HashDoS Defense)
If an attacker knows the exact hash multiplier, they can craft 50,000 distinct strings colliding onto slot \`0\`, degrading \`O(n)\` server parsing into \`O(n^2)\` CPU Denial-of-Service! CPython salts \`hash(str)\` using a per-process CSPRNG seed (\`PYTHONHASHSEED\`) at startup to prevent predictable collision floods.

\`\`\`python
class OpenAddressMap:
    _EMPTY = object()
    _TOMBSTONE = object()

    def __init__(self, cap: int = 8):
        self.keys = [self._EMPTY] * cap
        self.vals: list[int | None] = [None] * cap
        self.size = 0

    def put(self, key: str, val: int) -> None:
        idx = hash(key) % len(self.keys)
        first_tomb = -1
        while self.keys[idx] is not self._EMPTY:
            if self.keys[idx] == key:
                self.vals[idx] = val
                return
            if self.keys[idx] is self._TOMBSTONE and first_tomb == -1:
                first_tomb = idx
            idx = (idx + 1) % len(self.keys)
        target = first_tomb if first_tomb != -1 else idx
        self.keys[target] = key
        self.vals[target] = val
        self.size += 1

    def get(self, key: str) -> int | None:
        idx = hash(key) % len(self.keys)
        steps = 0
        while self.keys[idx] is not self._EMPTY and steps < len(self.keys):
            if self.keys[idx] is not self._TOMBSTONE and self.keys[idx] == key:
                return self.vals[idx]
            idx = (idx + 1) % len(self.keys)
            steps += 1
        return None

m = OpenAddressMap()
m.put("alpha", 10)
m.put("beta", 20)
print("Lookup beta:", m.get("beta"), "Missing:", m.get("omega"))
\`\`\`

### Choosing Rehash Factors & Avoiding Mutual Recursive Growth
1. **Why Prime Capacity or Coprime Step Sizes Matter**: Under Double Hashing \`(h1(k) + i * h2(k)) % M\`, ensuring \`gcd(h2(k), M) == 1\` guarantees the probe cycle visits **all \`M\` slots** instead of getting trapped inside a small periodic subset! Making \`M\` prime (or \`M = 2^r\` while forcing odd \`h2(k)\`) enforces full-table coverage cleanly.
2. **Load Factor Sweet Spot**: Linear probing remains cache-blistering below \`alpha = 0.7\`, yet probe sequence length escalates sharply as \`alpha -> 1\`; doubling capacity once \`size * 3 >= cap * 2\` keeps amortized insertion \`O(1)\`.
3. **Never Implement \`__eq__\` Without Preserving Hashability**: Defining custom \`__eq__\` on a Python class without \`__hash__\` automatically sets \`__hash__ = None\` so un-synchronized mutable instances fail fast instead of corrupting dictionary buckets silently!`)
  );

  const m2LinkedAndQueue = combineJsAlgoDocs('Linked Lists, Queues & LRU Cache Mechanics', [
    ['Singly Linked Lists', 'src/data-structures/linked-list'],
    ['Doubly Linked Lists', 'src/data-structures/doubly-linked-list'],
    ['Queues & Deques', 'src/data-structures/queue'],
    ['LRU Cache Architecture (Hash Map + Doubly Linked List)', 'src/data-structures/lru-cache'],
  ]);

  const m3BinarySearchExtRaw = combineJsAlgoDocs('Binary Search, Interpolation & Search Tradeoffs', [
    ['Binary Search Mechanics', 'src/algorithms/search/binary-search'],
    ['Linear vs Jump vs Interpolation Search', 'src/algorithms/search/jump-search'],
  ]);
  const m3BinarySearchExt = balanceCodeFences(
    sanitizeEducationalProse(`${m3BinarySearchExtRaw}

---

## Rotated Sorted Arrays, Peak Finding & Search Algorithm Complexity

| Search Method | Precondition | Average Time | Worst Case | Key Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **Linear Scan** | None | \`O(n)\` | \`O(n)\` | Sequential element check |
| **Jump Search** | Sorted array | \`O(sqrt(n))\` | \`O(sqrt(n))\` | Hop block size \`floor(sqrt(n))\`, then linear back-scan |
| **Binary Search** | Sorted / monotonic | \`O(log n)\` | \`O(log n)\` | Exact midpoint halving |
| **Interpolation Search** | Sorted + **uniform** keys | \`O(log log n)\` | \`O(n)\` | Linear value-proportion probe position |

### Proof of Optimal Jump Block Size \`B = sqrt(n)\`
With block size \`B\`, Jump Search performs at most \`n / B\` block hops plus \`B - 1\` linear steps inside the winning block: total worst-case checks \`f(B) = n / B + B\`. Taking derivative \`d/dB (n/B + B) = -n/B^2 + 1 = 0\` gives \`B = sqrt(n)\`, minimizing worst-case checks to \`2 * sqrt(n) = O(sqrt(n))\`.

### Searching a Rotated Sorted Array in \`O(log n)\`
When a strictly increasing array is rotated (e.g., \`[4, 5, 6, 7, 0, 1, 2]\`), bisecting at \`mid\` guarantees **at least ONE half (\`[lo..mid]\` OR \`[mid..hi]\`) remains strictly sorted**! Test \`nums[lo] <= nums[mid]\`: if true and \`nums[lo] <= target < nums[mid]\`, go left; otherwise discard that half and search the other side cleanly in \`O(log n)\`.

\`\`\`python
def search_rotated(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:  # Left half sorted
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:  # Right half sorted
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1

print("Rotated index of 0:", search_rotated([4, 5, 6, 7, 0, 1, 2], 0))  # 4
\`\`\``)
  );

  const m4SortingRaw = combineJsAlgoDocs('Comparison Sorting: Merge Sort, Quicksort & Heap Sort', [
    ['Merge Sort (Stable Divide & Conquer)', 'src/algorithms/sorting/merge-sort'],
    ['Quicksort (Partitioning & Pivot Selection)', 'src/algorithms/sorting/quick-sort'],
    ['Heap Sort (In-Place Binary Heap Extraction)', 'src/algorithms/sorting/heap-sort'],
    ['Counting Sort & Radix Sort (Linear Time Non-Comparison)', 'src/algorithms/sorting/radix-sort'],
  ]);
  const m4Sorting = balanceCodeFences(
    sanitizeEducationalProse(`${m4SortingRaw}

---

## Complete Comparison & Non-Comparison Sorting Matrix

| Algorithm | Best | Average | Worst | Extra Space | Stable? | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Insertion Sort** | \`O(n)\` | \`O(n^2)\` | \`O(n^2)\` | \`O(1)\` | **Yes** | Fast on \`n <= 32\` or nearly sorted slices (used inside Timsort) |
| **Merge Sort** | \`O(n log n)\` | \`O(n log n)\` | \`O(n log n)\` | \`O(n)\` | **Yes** | Guaranteed worst-case; ideal for linked lists & external disk sort |
| **Quicksort (Randomized)** | \`O(n log n)\` | \`O(n log n)\` | \`O(n^2)\` | \`O(log n)\` | No | Cache-friendly in-place partitioning; C++ \`std::sort\` uses Introsort fallback! |
| **Heapsort** | \`O(n log n)\` | \`O(n log n)\` | \`O(n log n)\` | **\`O(1)\`** | No | Strict \`O(n log n)\` worst-case with zero auxiliary heap array |
| **Counting / Radix Sort** | \`O(n + k)\` | \`O(d(n + b))\` | \`O(d(n + b))\` | \`O(n + b)\` | **Yes** | Beats \`Omega(n log n)\` for bounded integers via stable digit buckets |

### Quickselect (\`O(n)\` Expected kth Smallest) & 3-Way Partitioning
- **Quickselect** runs Quicksort partitioning yet recurses into **ONLY the single half** containing index \`k\`. By geometric series \`n + n/2 + n/4 + ... < 2n\`, randomized Quickselect finds the kth order statistic in **O(n) expected time**!
- **3-Way Dutch National Flag Partition** splits keys into \`< pivot\`, \`== pivot\`, and \`> pivot\` regions so arrays packed with duplicate keys collapse cleanly without quadratic pivot splits.

\`\`\`python
def counting_sort_nonneg(nums: list[int]) -> list[int]:
    if not nums:
        return []
    hi = max(nums)
    counts = [0] * (hi + 1)
    for x in nums:
        counts[x] += 1
    out: list[int] = []
    for val, freq in enumerate(counts):
        out.extend([val] * freq)
    return out

def dutch_flag_sort(nums: list[int]) -> list[int]:
    lo = mid = 0
    hi = len(nums) - 1
    while mid <= hi:
        if nums[mid] == 0:
            nums[lo], nums[mid] = nums[mid], nums[lo]
            lo += 1
            mid += 1
        elif nums[mid] == 1:
            mid += 1
        else:
            nums[mid], nums[hi] = nums[hi], nums[mid]
            hi -= 1  # Inspect swapped element before advancing mid!
    return nums

print("Counting:", counting_sort_nonneg([4, 2, 2, 8, 3, 3, 1]))
print("3-Way:", dutch_flag_sort([2, 0, 2, 1, 1, 0]))
\`\`\``)
  );

  const m5TreesExt = combineJsAlgoDocs('Balanced Trees: BST, AVL, Red-Black & Segment Trees', [
    ['Binary Search Tree (BST)', 'src/data-structures/tree/binary-search-tree'],
    ['AVL Self-Balancing Rotations', 'src/data-structures/tree/avl-tree'],
    ['Red-Black Tree Color Invariants', 'src/data-structures/tree/red-black-tree'],
    ['Segment Tree Range Queries', 'src/data-structures/tree/segment-tree'],
  ]);

  const m6HeapsTries = combineJsAlgoDocs('Tries, Priority Queues, Bloom Filters & Disjoint Sets', [
    ['Binary Heaps & Priority Queues', 'src/data-structures/heap'],
    ['Tries (Prefix Trees)', 'src/data-structures/trie'],
    ['Disjoint Set Union (Union-Find)', 'src/data-structures/disjoint-set'],
    ['Probabilistic Membership: Bloom Filters', 'src/data-structures/bloom-filter'],
  ]);

  const m7ShortestMst = combineJsAlgoDocs('Weighted Graphs: Dijkstra, Bellman-Ford, Floyd-Warshall & MST', [
    ['Dijkstra Shortest Path (Non-Negative Weights)', 'src/algorithms/graph/dijkstra'],
    ['Bellman-Ford (Negative Edge Weights & Cycle Checks)', 'src/algorithms/graph/bellman-ford'],
    ['Topological Sorting', 'src/algorithms/graph/topological-sorting'],
    ['Kruskal & Prim Minimum Spanning Trees', 'src/algorithms/graph/kruskal'],
  ]);

  const m8DpBacktrack = combineJsAlgoDocs('Classic Dynamic Programming, Strings & Backtracking Reference', [
    ['0/1 & Unbounded Knapsack Problem', 'src/algorithms/sets/knapsack-problem'],
    ['Longest Common Subsequence (LCS)', 'src/algorithms/sets/longest-common-subsequence'],
    ['Longest Increasing Subsequence (LIS)', 'src/algorithms/sets/longest-increasing-subsequence'],
    ['Knuth-Morris-Pratt (KMP) Linear Pattern Matching', 'src/algorithms/string/knuth-morris-pratt'],
    ['Backtracking State Search (N-Queens)', 'src/algorithms/uncategorized/n-queens'],
  ]);

  const modules = [
    {
      id: 'py-m1',
      title: 'Asymptotics, RAM Model & Hash Tables',
      summary: 'RAM addressing, Big-O/Theta/Omega bounds, hash collisions, load factors, and single-pass O(1) complement maps.',
      items: [
        { id: 'py-m1-notes', type: 'notes', title: 'Memory Layout, Big-O & Hash Table Lookup', readMins: 16, markdown: PY_M1_MD.trim() },
        { id: 'py-m1b-notes', type: 'notes', title: 'Hash Collisions, Open Addressing & Rehash Mechanics', readMins: 18, markdown: pyM1HashDeep },
        {
          id: 'py-m1-quiz',
          type: 'quiz',
          title: 'Memory, Big-O & Hashing Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m1), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Linked Lists, Stacks, Queues & Monotonic Patterns',
      summary: 'LIFO/FIFO discipline, singly/doubly linked pointers, LRU cache O(1) invariants, and monotonic stacks.',
      items: [
        { id: 'py-m2-notes', type: 'notes', title: 'LIFO Stacks, FIFO Deques & Monotonic Stacks', readMins: 15, markdown: PY_M2_MD.trim() },
        { id: 'py-m2b-notes', type: 'notes', title: 'Linked Lists, Queues & LRU Cache Architecture', readMins: 22, markdown: m2LinkedAndQueue },
        {
          id: 'py-m2-quiz',
          type: 'quiz',
          title: 'Linked Lists, Stacks & Deques Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m2-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m2), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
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
      summary: 'Fixed and variable windows, sorted two-pointer elimination, and monotonic lower-bound bisection.',
      items: [
        { id: 'py-m3-notes', type: 'notes', title: 'Invariant Thinking: Windows, Two Pointers & Binary Search', readMins: 16, markdown: PY_M3_MD.trim() },
        { id: 'py-m3b-notes', type: 'notes', title: 'Binary Search vs Jump & Interpolation Search', readMins: 18, markdown: m3BinarySearchExt },
        {
          id: 'py-m3-quiz',
          type: 'quiz',
          title: 'Two Pointers & Binary Search Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m3-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m3), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Divide-and-Conquer, Recurrences & Sorting Algorithms',
      summary: 'Master Theorem, Merge Sort stability & inversion counting, Quicksort partitioning, and Radix linear sorting.',
      items: [
        { id: 'py-m4-sort-a', type: 'notes', title: 'Master Theorem, Stability & Comparison Lower Bounds', readMins: 15, markdown: PY_M4_SORT_MD.trim() },
        { id: 'py-m4-sort-b', type: 'notes', title: 'Merge Sort, Quicksort, Heapsort & Radix Sort Mechanics', readMins: 24, markdown: m4Sorting },
        {
          id: 'py-m4-sort-quiz',
          type: 'quiz',
          title: 'Sorting, Recurrences & Stability Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-msort-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m4sort), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'py-m4',
      title: 'Trees, BSTs, AVL, Red-Black & Segment Trees',
      summary: 'Recursive/iterative tree traversals, BST range invariants, AVL/RB self-balancing rotations, and Segment Trees.',
      items: [
        { id: 'py-m4-notes', type: 'notes', title: 'Tree Traversals, BST Validation & Call Stack Frames', readMins: 15, markdown: PY_M4_TREE_MD.trim() },
        { id: 'py-m5b-notes', type: 'notes', title: 'Balanced BSTs: AVL, Red-Black & Segment Trees', readMins: 26, markdown: m5TreesExt },
        {
          id: 'py-m4-quiz',
          type: 'quiz',
          title: 'Trees & Self-Balancing BST Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m4-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m4tree), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m1-exam',
          type: 'exam',
          title: 'Midterm Checkpoint Exam: Foundations, Trees & Algorithmic Thinking',
          durationMins: 24,
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-e', dsaExamPool, examCursor, 15, DSA_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'py-m6-heaps',
      title: 'Heaps, Priority Queues, Tries & Union-Find',
      summary: 'Heapify O(n), Top-K streaming with min-heaps, prefix Tries, Bloom Filters, and Disjoint Sets.',
      items: [
        { id: 'py-m6a-notes', type: 'notes', title: 'Binary Heaps, Top-K Streams, Tries & Disjoint Sets', readMins: 15, markdown: PY_M6_HEAP_TRIE_MD.trim() },
        { id: 'py-m6b-notes', type: 'notes', title: 'Heap, Trie, Union-Find & Bloom Filter Internals', readMins: 22, markdown: m6HeapsTries },
        {
          id: 'py-m6-quiz',
          type: 'quiz',
          title: 'Heaps, Tries & Union-Find Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m6-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m6heap), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m6-lab',
          type: 'lab',
          title: 'Lab 4: Top-K Largest Elements Using Bounded Min-Heap',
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
      title: 'Graph Algorithms, Shortest Paths & MST',
      summary: 'Enqueue-time BFS hops, 3-color cycle DFS, Kahn topological sorting, Dijkstra, Bellman-Ford, and Kruskal MST.',
      items: [
        { id: 'py-m7a-notes', type: 'notes', title: 'BFS, 3-Color Cycle Detection, Topological Sort & Dijkstra', readMins: 16, markdown: PY_M7_GRAPH_MD.trim() },
        { id: 'py-m7b-notes', type: 'notes', title: 'Dijkstra, Bellman-Ford, Topological Sort & MST Reference', readMins: 24, markdown: m7ShortestMst },
        {
          id: 'py-m7-quiz',
          type: 'quiz',
          title: 'Graphs, Shortest Paths & MST Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-m7-q', selectByIndices(DSA_EXAM_QUESTIONS, dsaQuizMap.m7graph), { idx: 0 }, 10, DSA_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'py-m4-lab',
          type: 'lab',
          title: 'Lab 5: Graph Shortest Unweighted Path (BFS)',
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
      title: 'Dynamic Programming, Greedy, Revision & Final Exam',
      summary: 'Knapsack/LCS/Coin Change DP, greedy intervals, backtracking, cheat sheets, and 30-question Comprehensive Final Exam.',
      items: [
        { id: 'py-m8a-notes', type: 'notes', title: 'Dynamic Programming: Coin Change, Knapsack & LCS', readMins: 18, markdown: PY_M8_DP_MD.trim() },
        { id: 'py-m8b-notes', type: 'notes', title: 'Knapsack, LCS, LIS, KMP & Backtracking Patterns', readMins: 24, markdown: m8DpBacktrack },
        {
          id: 'py-m8-lab',
          type: 'lab',
          title: 'Lab 6: Coin Change Minimum Coins (Bottom-Up DP)',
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
        {
          id: 'py-m5-rev',
          type: 'revision',
          title: 'Quick Revision: DSA Pattern Matrix & Flashcards',
          estimatedMins: 16,
          summaryPoints: [
            'Pair sums / frequencies -> Hash Map O(n).',
            'Nested scopes / next greater -> Monotonic Stack O(n).',
            'Shortest unweighted hops -> BFS (`deque`) marking `seen` at enqueue time O(V + E).',
            'Monotonic feasibility / bounds -> Binary Search O(log n).',
            'Overlapping subproblems -> Bottom-up DP (`reversed` capacity loop for 1D 0/1 Knapsack!).',
          ],
          referenceTables: [
            {
              id: 'py-pattern-tbl',
              title: 'Algorithm Pattern Matrix',
              headers: ['Pattern', 'Time', 'Space', 'Clue'],
              rows: [
                ['Hash Map', 'O(n)', 'O(n)', 'Exact complement or counts'],
                ['Sliding Window', 'O(n)', 'O(1)', 'Contiguous span'],
                ['Binary Search', 'O(log n)', 'O(1)', 'Sorted or monotonic predicate'],
                ['Dijkstra / Heap Top-K', 'O((V+E)log V) / O(n log k)', 'O(V) / O(k)', 'Non-negative weighted shortest path / K best'],
                ['Bottom-up DP', 'O(States * Trans)', 'O(States)', 'Optimal substructure + overlapping subproblems'],
              ],
            },
          ],
          commonMistakes: [
            { mistake: '`x in list` or `list.pop(0)` inside loop', whyItFails: 'Turns linear passes quadratic O(n^2).', fix: 'Use `set`/`dict` and `collections.deque`.' },
            { mistake: 'Forward capacity loop on 1D 0/1 Knapsack', whyItFails: 'Reuses the same item multiple times accidentally.', fix: 'Iterate capacity backward `range(W, w - 1, -1)`.' },
            { mistake: 'Checking only `left.val < node.val < right.val` in BST validation', whyItFails: 'Misses deep descendants violating global ancestor bounds.', fix: 'Pass inherited `(low, high)` interval bounds down recursively.' },
          ],
          flashcards: [
            { id: 'py-fc-1', topicTag: 'Arrays', front: 'Why is `nums[i]` O(1) for any size `n`?', back: 'Address computes directly as `base + i * pointer_bytes`.' },
            { id: 'py-fc-2', topicTag: 'BFS', front: 'When MUST `seen.add(nxt)` execute in BFS?', back: 'Immediately when enqueueing into `deque` — never delayed until `popleft()`!' },
            { id: 'py-fc-3', topicTag: 'Heaps', front: 'How maintain streaming Top-K largest elements in O(n log k)?', back: 'Use a size-K Min-Heap and `heappop` whenever length exceeds K.' },
            { id: 'py-fc-4', topicTag: 'Sorting', front: 'Why cannot comparison sorting beat Omega(n log n)?', back: 'Any binary decision tree distinguishing `n!` permutations requires height >= log2(n!).' },
            { id: 'py-fc-5', topicTag: 'Graphs', front: 'Why does Dijkstra fail on negative edge weights?', back: 'Greedy vertex settlement assumes later negative detours cannot undercut already settled shortest distances.' },
            { id: 'py-fc-6', topicTag: 'Trees', front: 'Which DFS traversal outputs valid BST keys sorted ascending?', back: 'In-order (`Left -> Root -> Right`).' },
            { id: 'py-fc-7', topicTag: 'DP', front: 'Why loop capacity backward in 1D 0/1 Knapsack?', back: 'Reads untouched previous-item `dp[cap - w]` rather than reusing the current item multiple times.' },
            { id: 'py-fc-8', topicTag: 'Hashing', front: 'Why do open-addressing tables use `TOMBSTONE` markers on delete?', back: 'Setting deleted slots to `EMPTY` would prematurely halt linear/quadratic probe chains for later colliding keys.' },
          ],
        },
        {
          id: 'py-m5-exam',
          type: 'exam',
          title: 'Final Certification Exam: Data Structures & Algorithms',
          durationMins: 40,
          passScore: 75,
          questions: takeUniqueCourseQuestions('py-fe', dsaExamPool, examCursor, 30, DSA_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
  ];

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 15), 0), 0);
  return {
    id: 'python-dsa',
    slug: 'python-dsa-mastery',
    title: 'Python & Data Structures Mastery',
    track: 'Python & DSA',
    category: 'Data Structures',
    level: 'Beginner',
    description:
      'Complete 8-module university DSA curriculum from scratch (OpenDSA & MIT javascript-algorithms): RAM & Big-O, hashing, linked lists, stacks/deques, binary search, sorting & recurrences, balanced BST/AVL/heaps/tries, BFS/Dijkstra/MST, DP, 6 IDE coding labs, 115+ exam Qs, and 40-min Final Exam.',
    estimatedHours: Math.max(22, Math.round(totalMins / 30)),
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
// BUILD COURSE 2: PYTHON PROGRAMMING FOUNDATIONS (7 MODULES, 14 NOTES, 5 LABS, 85 Qs)
// =========================================================================
function buildPythonCoreCourse() {
  const seenPrompts = new Set();
  const pycoreQuizMap = {
    m0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    m1: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    m2: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
    m4io: [30, 31, 32, 36, 37, 56, 68, 77, 83, 84],
    m3: [33, 34, 35, 47, 48, 55, 61, 65, 76, 82],
    m4: [38, 39, 40, 41, 42, 43, 44, 45, 46, 49],
  };

  const cpIntro = readCpythonTutorial('introduction.rst');
  const cpFloat = readCpythonTutorial('floatingpoint.rst');
  const cpCtrl = readCpythonTutorial('controlflow.rst');
  const cpDs = readCpythonTutorial('datastructures.rst');
  const cpMods = `${readCpythonTutorial('modules.rst')}\n\n---\n\n${readCpythonTutorial('venv.rst')}`;
  const cpIo = readCpythonTutorial('inputoutput.rst');
  const cpErr = readCpythonTutorial('errors.rst');
  const cpStd = `${readCpythonTutorial('stdlib.rst')}\n\n---\n\n${readCpythonTutorial('stdlib2.rst')}`;
  const cpCls = readCpythonTutorial('classes.rst');

  const modules = [
    {
      id: 'pycore-m0',
      title: 'Python Objects, Strings, Numbers & IEEE-754 Floating Point',
      summary: 'Heap reference bindings, slice semantics, identity vs equality, and IEEE-754 floating-point mechanics.',
      items: [
        { id: 'pycore-m1-basics-notes', type: 'notes', title: 'From Scratch: Objects, References, Slicing & Loop Control', readMins: 14, markdown: PYCORE_M1_B_MD.trim() },
        { id: 'pycore-m0-intro', type: 'notes', title: 'CPython Official Guide: Informal Introduction (Strings, Numbers & Lists)', readMins: 18, markdown: cpIntro },
        { id: 'pycore-m0-float', type: 'notes', title: 'CPython Official Guide: Floating-Point Arithmetic & Precision Limits', readMins: 14, markdown: cpFloat },
        {
          id: 'pycore-m0-quiz',
          type: 'quiz',
          title: 'Objects, Strings & Precision Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-m0-q', selectByIndices(PYCORE_EXAM_QUESTIONS, pycoreQuizMap.m0), { idx: 0 }, 10, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'pycore-m1',
      title: 'Control Flow, Functions, LEGB Scopes & Parameter Passing',
      summary: 'Conditionals, match statements, pure functions, LEGB scope, keyword-only options, and mutable default prevention.',
      items: [
        { id: 'pycore-m1-notes', type: 'notes', title: 'Pure Functions, Default Arguments & LEGB Scope', readMins: 12, markdown: PYCORE_M1_NOTES_MD.trim() },
        { id: 'pycore-m1-ctrl', type: 'notes', title: 'CPython Official Guide: Control Flow, Match & Function Definitions', readMins: 26, markdown: cpCtrl },
        {
          id: 'pycore-m1-quiz',
          type: 'quiz',
          title: 'Python Control Flow & Function Semantics Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-q', selectByIndices(PYCORE_EXAM_QUESTIONS, pycoreQuizMap.m1), { idx: 0 }, 10, PYCORE_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Built-in Data Structures, Comprehensions & Aliasing',
      summary: 'Lists, deques, tuples, sets, dicts, nested comprehensions, shallow vs deep copy, and hashability.',
      items: [
        { id: 'pycore-m2-notes', type: 'notes', title: 'Mutability, Aliasing vs Copying & Set Algebra', readMins: 14, markdown: PYCORE_M2_MD.trim() },
        { id: 'pycore-m2-ds', type: 'notes', title: 'CPython Official Guide: Lists, Comprehensions, Sets & Dictionaries', readMins: 22, markdown: cpDs },
        {
          id: 'pycore-m2-quiz',
          type: 'quiz',
          title: 'Collections, Comprehensions & Aliasing Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-m2-q', selectByIndices(PYCORE_EXAM_QUESTIONS, pycoreQuizMap.m2), { idx: 0 }, 10, PYCORE_EXAM_QUESTIONS, seenPrompts),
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
      id: 'pycore-m4-io',
      title: 'Modules, Virtual Environments, File I/O & JSON',
      summary: 'Package discovery, `__name__ == "__main__"`, virtual environments, formatted literals, and structured JSON parsing.',
      items: [
        { id: 'pycore-m4-mods', type: 'notes', title: 'CPython Official Guide: Modules, Packages & Virtual Environments', readMins: 22, markdown: cpMods },
        { id: 'pycore-m4-io-notes', type: 'notes', title: 'CPython Official Guide: Formatting, File Handling & JSON', readMins: 18, markdown: cpIo },
        {
          id: 'pycore-m4-io-quiz',
          type: 'quiz',
          title: 'Modules, Paths & JSON Serialization Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-m4io-q', selectByIndices(PYCORE_EXAM_QUESTIONS, pycoreQuizMap.m4io), { idx: 0 }, 10, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'pycore-m4-json-lab',
          type: 'lab',
          title: 'Lab 3: Structured JSON Grade Aggregator',
          estimatedMins: 16,
          language: 'python',
          objective: 'Parse a JSON array of `{"student": str, "score": int}` objects from stdin, skip any entries missing integer scores or < 0, and print `pass=<n> top=<name>` where `score >= 60` passes (break top-score ties alphabetically ascending!).',
          steps: ['Decode stdin via `json.loads(...)` safely inside `try / except json.JSONDecodeError`.', 'Track pass count (`score >= 60`) and best student using `max(..., key=lambda r: (r["score"], r["student"]))` or custom tie-breaker `(-score, student)`.', 'Output `pass=<count> top=<student>`.'],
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
      title: 'Exceptions, EAFP Hygiene & Standard Library Tour',
      summary: 'Narrow exception handling, chaining (`raise ... from`), `pathlib`, `re`, `collections`, and `logging`.',
      items: [
        { id: 'pycore-m3-notes', type: 'notes', title: 'EAFP Exceptions, Context Managers & Pathlib Hygiene', readMins: 14, markdown: PYCORE_M3_MD.trim() },
        { id: 'pycore-m3-errors', type: 'notes', title: 'CPython Official Guide: Errors, Exceptions & Cleanup Clutches', readMins: 18, markdown: cpErr },
        { id: 'pycore-m3-stdlib', type: 'notes', title: 'CPython Official Guide: Standard Library Tour (OS, RegEx, Collections, Logging)', readMins: 18, markdown: cpStd },
        {
          id: 'pycore-m3-quiz',
          type: 'quiz',
          title: 'Exceptions & Standard Library Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-m3-q', selectByIndices(PYCORE_EXAM_QUESTIONS, pycoreQuizMap.m3), { idx: 0 }, 10, PYCORE_EXAM_QUESTIONS, seenPrompts),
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
      id: 'pycore-m4',
      title: 'OOP Classes, Inheritance, Generators & Dataclasses',
      summary: 'Class namespaces, inheritance & C3 MRO, lazy `yield` pipelines, single-pass safety, and `@dataclass` value types.',
      items: [
        { id: 'pycore-m4-notes', type: 'notes', title: 'Lazy Generators (`yield`) & Dataclass Value Models', readMins: 14, markdown: PYCORE_M4_MD.trim() },
        { id: 'pycore-m6-classes', type: 'notes', title: 'CPython Official Guide: Classes, Inheritance, Iterators & Generators', readMins: 26, markdown: cpCls },
        {
          id: 'pycore-m4-quiz',
          type: 'quiz',
          title: 'OOP, MRO, Generators & Dataclasses Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-m4-q', selectByIndices(PYCORE_EXAM_QUESTIONS, pycoreQuizMap.m4), { idx: 0 }, 10, PYCORE_EXAM_QUESTIONS, seenPrompts),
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
      id: 'pycore-m5',
      title: 'Quick Python Revision & Final Certification Exam',
      summary: 'Idiomatic patterns cheat sheet, trap cards, flashcards, and 25-question Comprehensive Final Exam.',
      items: [
        {
          id: 'pycore-m5-rev',
          type: 'revision',
          title: 'Quick Revision: Python Idioms & Trap Sheet',
          estimatedMins: 12,
          summaryPoints: [
            'Initialize mutable default params inside body from `None` and use `field(default_factory=...)` on dataclasses.',
            'Use `with open(..., encoding="utf-8")` and narrow `except ValueError:` + `else:` handlers.',
            'Accumulate metrics in one single pass when consuming lazy generators.',
            'Guard executable scripts with `if __name__ == "__main__":` so imports stay side-effect free.',
            'Prefer `math.isclose()` or `Decimal` strings for financial precision instead of float `==`.',
          ],
          referenceTables: [
            {
              id: 'pycore-table',
              title: 'Python Idioms Reference',
              headers: ['Trap', 'Clean Fix', 'Reason'],
              rows: [
                ['`def f(a=[])`', '`a=None` + `if a is None: a=[]`', 'Default binds once at `def` time'],
                ['`[[0]*3]*4`', '`[[0]*3 for _ in range(4)]`', 'Avoids shared aliased row object'],
                ['`s.strip(".py")`', '`s.removesuffix(".py")`', '`.strip()` strips a character set, not substring!'],
                ['`0.1 + 0.2 == 0.3`', '`math.isclose` / `Decimal("0.1")`', 'IEEE-754 binary base representation drift'],
                ['`d["missing"]`', '`d.get("missing", default)`', 'Avoids `KeyError` on optional keys'],
                ['`except:`', '`except ValueError as err:`', 'Preserves Ctrl+C / SystemExit signals'],
              ],
            },
          ],
          commonMistakes: [
            { mistake: 'Comparing ints with `is`', whyItFails: 'Identity differs across allocations beyond `[-5, 256]`.', fix: 'Use `==` for value equality; `is` for `None`.' },
            { mistake: 'Using `s.strip(".json")` to strip suffix', whyItFails: 'Strips trailing `j`, `s`, `o`, `n`, `.` chars arbitrarily.', fix: 'Use `s.removesuffix(".json")`.' },
            { mistake: 'Evaluating `len(list(gen))` before iterating `gen`', whyItFails: 'Exhausts the single-pass generator so the second loop receives 0 items.', fix: 'Accumulate count and aggregate values inside one single pass.' },
          ],
          flashcards: [
            { id: 'pycore-fc-1', topicTag: 'Scope', front: 'LEGB scope hierarchy?', back: 'Local -> Enclosing -> Global -> Built-in.' },
            { id: 'pycore-fc-2', topicTag: 'Defaults', front: 'When are function default args evaluated?', back: 'Once when `def` runs, not on each function call.' },
            { id: 'pycore-fc-3', topicTag: 'Strings', front: 'Difference between `.split(" ")` and `.split()`?', back: '`.split()` trims outer whitespace and collapses runs of spaces, tabs, and newlines.' },
            { id: 'pycore-fc-4', topicTag: 'Exceptions', front: 'Role of `else:` after `except:`?', back: 'Runs strictly when `try` completes error-free, preventing accidental catching of downstream code.' },
            { id: 'pycore-fc-5', topicTag: 'JSON', front: 'Why pass `"r"`/`"w"` with `encoding="utf-8"` to `open()`?', back: 'Prevents platform-dependent Windows cp1252 `UnicodeDecodeError` crashes on UTF-8 files.' },
            { id: 'pycore-fc-6', topicTag: 'OOP & MRO', front: 'How does CPython resolve `super()` in diamond inheritance?', back: 'Using C3 Linearization (`Class.__mro__`), which preserves local precedence and monotonicity.' },
            { id: 'pycore-fc-7', topicTag: 'Generators', front: 'Why are generator expressions `(x*x for x in seq)` memory efficient?', back: 'They yield one element lazily on `next()` in O(1) auxiliary space instead of materializing a list.' },
            { id: 'pycore-fc-8', topicTag: 'Dataclasses', front: 'Why declare mutable fields with `field(default_factory=list)`?', back: 'Creates a fresh independent list instance per constructed object instead of sharing one class-level list.' },
          ],
        },
        {
          id: 'pycore-m5-exam',
          type: 'exam',
          title: 'Final Certification Exam: Python Programming Mastery',
          durationMins: 35,
          passScore: 75,
          questions: takeUniqueCourseQuestions('pycore-fe', remainingByIndices(PYCORE_EXAM_QUESTIONS, Object.values(pycoreQuizMap)), { idx: 0 }, 25, PYCORE_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
  ];

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 15), 0), 0);
  return {
    id: 'python-programming-core',
    slug: 'python-programming-foundations',
    title: 'Clean Python Scripting & Control Flow',
    track: 'Python & DSA',
    category: 'Programming',
    level: 'Beginner',
    description:
      'Complete 7-module Python mastery track adapted from Official CPython PSF Documentation Tutorial & TheAlgorithms patterns: IEEE-754 numbers, LEGB scopes, collections & comprehensions, modules & JSON I/O, EAFP exceptions, OOP MRO, lazy generators, 5 coding labs, and 85-question exam suite.',
    estimatedHours: Math.max(20, Math.round(totalMins / 30)),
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

for (const [fn, data] of targets) {
  const outPath = path.join(OUT_DIR, fn);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf8');
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Built public/courses/${fn}: ${data.modules.length} modules, ${data.modules.flatMap((m) => m.items).length} items, ${kb} KB`);
}
