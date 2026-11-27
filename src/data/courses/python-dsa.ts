import type { Course } from '@/types/learn';

export const pythonDsaCourse: Course = {
  id: 'python-dsa',
  slug: 'python-dsa-mastery',
  title: 'Python & Data Structures Mastery',
  track: 'Python & DSA',
  category: 'Data Structures',
  level: 'Beginner',
  description:
    'Learn data structures and algorithms from scratch: RAM and references, Big-O analysis, dynamic arrays, hash maps, stacks, queues, binary search, recursion, trees, graphs, quick revision cheat sheets, and timed exams.',
  estimatedHours: 16,
  instructor: 'OpenDSA Faculty',
  instructorInit: 'OF',
  featured: true,
  following: true,
  popularity: 99,
  publishedOrder: 5,
  poster: {
    gradient: 'from-[#1B140C] via-[#2B1F12] to-[#110D08]',
    accentHex: '#F59E0B',
    secondaryHex: '#EA580C',
    badge: 'PYTHON 3.14 · DSA',
    kicker: 'O(1) HASH · TREES · GRAPHS',
    headline: 'Data Structures From Scratch',
    codeSnippet: 'seen[target - n] = i  # O(1)',
    motif: 'dsa',
  },
  attribution: {
    sourceName: 'Adapted from OpenDSA Data Structures & MIT 6.006 Open Courseware',
    sourceUrl: 'https://opendsa-server.cs.vt.edu/',
    license: 'MIT License',
  },
  modules: [
    {
      id: 'py-m1',
      title: 'Memory, Big-O & Hash Maps',
      summary:
        'Start from how arrays sit in memory, measure work with Big-O notation, and eliminate O(n^2) loops with O(1) dictionary lookups.',
      items: [
        {
          id: 'py-m1-notes',
          type: 'notes',
          title: 'Memory Layout, Big-O & Hash Table Lookup',
          readMins: 12,
          tldr: [
            'Contiguous dynamic arrays (`list`) let Python compute any index address `base + i * pointer_size` in O(1) constant time.',
            'Big-O measures how operation count grows as input size `n` increases, ignoring machine constants.',
            'Trading O(n) extra hash table space (`dict` / `set`) turns nested O(n^2) pair scans into single-pass O(n) solutions.',
          ],
          sections: [
            {
              id: 'memory-and-arrays',
              heading: '1. From Scratch: Why Indexing an Array Takes O(1)',
              paragraphs: [
                'When you write `nums = [14, 27, 9, 41]`, Python stores contiguous slots of memory references in a resizable array buffer. Because every slot occupies the same fixed pointer width (`8` bytes on 64-bit CPUs), fetching `nums[3]` requires one arithmetic offset (`base_addr + 3 * slot_bytes`) rather than scanning elements `0`, `1`, and `2` first.',
                'Appending to the end (`nums.append(x)`) runs in amortized O(1) time because CPython overallocates spare capacity exponentially when resizing. Inserting or popping at index `0` (`nums.insert(0, x)`, `nums.pop(0)`), however, must shift all `n` references by one position, costing O(n) time.',
              ],
              table: {
                caption: 'Growth Rates: Operations at Input Scale n = 1,000 vs n = 1,000,000',
                headers: ['Big-O Class', 'n = 1,000', 'n = 1,000,000', 'Typical Pattern'],
                rows: [
                  ['O(1)', '1', '1', 'Array index access, dict/set lookup'],
                  ['O(log n)', '~10', '~20', 'Binary search halving sorted ranges'],
                  ['O(n)', '1,000', '1,000,000', 'Single loop scan, two pointers, hash pass'],
                  ['O(n log n)', '~10,000', '~20,000,000', 'Timsort (`sorted()`), merge sort'],
                  ['O(n^2)', '1,000,000', '1,000,000,000,000', 'Nested pair loops (`for i ... for j ...`)'],
                ],
              },
            },
            {
              id: 'complement-hashing',
              heading: '2. Replacing Nested Scans With Complement Hashing',
              paragraphs: [
                'Suppose an input asks for two distinct indices `i` and `j` such that `nums[i] + nums[j] == target`. A naive double loop tests every pair `(i, j)` in O(n^2) steps. On `n = 100,000` numbers, that performs roughly 5 billion pair checks and times out.',
                'Rewrite the equation algebraically before writing any loop: at index `i`, we are only looking for whether `needed = target - nums[i]` appeared earlier in the array. Storing `{value: index}` inside a Python `dict` converts that search from O(n) linear scan to O(1) expected hash lookup.',
              ],
              callout: {
                kind: 'pitfall',
                title: 'Never Match an Element With Itself',
                body: 'Always check `needed in seen` BEFORE storing `seen[val] = idx`. Inserting first breaks inputs like `nums = [3], target = 6` or duplicate values like `[3, 3], target = 6` cleanly when ordered lookup-then-insert.',
              },
              workedExample: {
                title: 'Two Sum Single-Pass Trace',
                input: 'nums = [2, 11, 7, 15], target = 9',
                walkthroughSteps: [
                  'i = 0, n = 2 -> needed = 9 - 2 = 7. Not in seen (`{}`). Store seen[2] = 0.',
                  'i = 1, n = 11 -> needed = 9 - 11 = -2. Not in seen (`{2: 0}`). Store seen[11] = 1.',
                  'i = 2, n = 7 -> needed = 9 - 7 = 2. Hit! `2` is in seen at index `0`. Return `[0, 2]`.',
                ],
                output: '[0, 2]',
              },
              codeBlock: {
                filename: 'two_sum_trace.py',
                language: 'python',
                runnableInIde: true,
                code: `def two_sum(nums: list[int], target: int) -> list[int]:
    seen: dict[int, int] = {}
    for idx, num in enumerate(nums):
        needed = target - num
        if needed in seen:
            return [seen[needed], idx]
        seen[num] = idx
    return []

print(two_sum([2, 11, 7, 15], 9))`,
              },
            },
          ],
          keyTakeaways: [
            'Inspect inner-loop linear work (`x in some_list` inside a `for` loop creates hidden O(n^2)).',
            'When scanning for pairs or counts, hash previously visited elements so lookup runs in O(1).',
            'Lookup before insertion guarantees distinct indices `(seen[needed], current_idx)`.',
          ],
        },
        {
          id: 'py-m1-quiz',
          type: 'quiz',
          title: 'Memory, Big-O & Hashing Check',
          passScore: 75,
          questions: [
            {
              id: 'py-q1',
              prompt: 'Why does `arr[k]` take O(1) time in a contiguous array regardless of array length?',
              options: [
                'Python binary-searches the index bits first',
                'Address is computed directly as `base + k * element_pointer_size`',
                'Arrays cache every element inside a hash bucket',
                'Indexes are stored as a balanced binary tree',
              ],
              correctIndex: 1,
              explanation:
                'Contiguous storage means index `k` sits at a single deterministic memory offset from the buffer base pointer.',
            },
            {
              id: 'py-q2',
              prompt: 'What is the time complexity of this function on a list `nums` of length `n`?',
              codeSnippet: {
                language: 'python',
                code: `def has_duplicate(nums: list[int]) -> bool:
    seen = []
    for x in nums:
        if x in seen:
            return True
        seen.append(x)
    return False`,
              },
              options: ['O(1)', 'O(n)', 'O(n log n)', 'O(n^2)'],
              correctIndex: 3,
              explanation:
                '`x in seen` performs an O(n) linear scan when `seen` is a `list`, producing `n * (n-1) / 2` worst-case comparisons = O(n^2). Using a `set()` reduces it to O(n).',
            },
            {
              id: 'py-q3',
              prompt: 'In single-pass Two Sum, why must `if needed in seen` come BEFORE `seen[val] = idx`?',
              options: [
                'Dictionaries throw KeyError on overwrite',
                'To prevent pairing an element at `idx` with itself when `2 * val == target`',
                'Python iterates backward if insertion runs first',
                'To keep values sorted ascending',
              ],
              correctIndex: 1,
              explanation:
                'Inserting first would immediately find the current index itself whenever `val * 2 == target`.',
            },
            {
              id: 'py-q4',
              prompt: 'What is the worst-case time cost of `my_list.pop(0)` on a Python list of length `n`?',
              options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
              correctIndex: 2,
              explanation:
                'Removing element `0` forces all remaining `n - 1` references in the underlying array to shift left by one slot.',
            },
          ],
        },
        {
          id: 'py-m1-lab',
          type: 'lab',
          title: 'Lab 1: Two Sum With O(1) Hash Map',
          estimatedMins: 20,
          language: 'python',
          ideProblemId: 'two-sum',
          objective:
            'Given an integer list `nums` and `target`, find the two indices `[i, j]` (`i < j`) whose values sum to `target` in O(n) time.',
          steps: [
            'Create an empty hash map (`dict[int, int]`) mapping previously visited value to its index.',
            'Iterate `(i, num)` over `nums`, compute `diff = target - num`, and check membership first.',
            'Return `[stored_idx, i]` when matched; otherwise record the current value and index.',
          ],
          hints: [
            'Maintain `index_by_val = {}` outside the loop.',
            'Check `if diff in index_by_val: return [index_by_val[diff], i]` before storing `index_by_val[num] = i`.',
          ],
          solutionTakeaway:
            'Complement hashing converts pairwise O(n^2) search into single-pass O(n) time and O(n) auxiliary space.',
          starterCode: `import sys

def two_sum(nums, target):
    # TODO: use a dict for O(n) complement lookup
    pass

if __name__ == "__main__":
    data = sys.stdin.read().strip().splitlines()
    if len(data) >= 2:
        nums = list(map(int, data[0].split()))
        target = int(data[1].strip())
        res = two_sum(nums, target)
        print(" ".join(map(str, res)))
`,
        },
        {
          id: 'py-m1-exam',
          type: 'exam',
          title: 'Module 1 Checkpoint Exam: Hashing & Complexity',
          durationMins: 15,
          passScore: 75,
          questions: [
            {
              id: 'py-e1',
              prompt: 'Which data structure enables expected O(1) lookup by key in Python?',
              options: ['Singly linked list', 'Hash map (`dict`)', 'Unsorted `tuple`', 'Min-heap (`heapq`)'],
              correctIndex: 1,
              explanation: 'Python `dict` uses open-address hash probing for expected O(1) membership and retrieval.',
            },
            {
              id: 'py-e2',
              prompt: 'What is the time complexity of iterating once over a list of `n` integers and checking a `set` on each element?',
              options: ['O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'],
              correctIndex: 1,
              explanation: '`n` iterations multiplied by O(1) expected set lookup produces O(n) total time.',
            },
            {
              id: 'py-e3',
              prompt: 'In `nums = [3, 2, 4]`, `target = 6`, what indices should a valid Two Sum return?',
              options: ['[0, 0]', '[0, 1]', '[1, 2]', '[0, 2]'],
              correctIndex: 2,
              explanation: '`nums[1] + nums[2] = 2 + 4 = 6`, returning `[1, 2]`.',
            },
            {
              id: 'py-e4',
              prompt: 'What happens if you use a mutable Python `list` as a dictionary key?',
              options: [
                'Python hashes its contents automatically',
                'Python raises TypeError: unhashable type',
                'It runs in O(n) instead of O(1)',
                'It silently drops duplicate keys',
              ],
              correctIndex: 1,
              explanation: 'Mutable objects do not guarantee invariant hashes across their lifetime, so lists are unhashable.',
            },
            {
              id: 'py-e5',
              prompt: 'Which expression best describes dominant Big-O growth for `3*n^2 + 400*n + 10_000`?',
              options: ['O(10_000)', 'O(n)', 'O(n^2)', 'O(n^3)'],
              correctIndex: 2,
              explanation: 'Asymptotic Big-O retains the fastest growing term (`n^2`) and drops constant coefficients.',
            },
            {
              id: 'py-e6',
              prompt: 'Why should algorithmic solutions separate pure logic from `sys.stdin` parsing?',
              options: [
                'Because `sys.stdin` cannot parse integers',
                'So unit tests and edge-case inputs execute quickly and deterministically without duplicating parsing code',
                'Because Python disables hash tables outside functions',
                'To increase stack memory usage',
              ],
              correctIndex: 1,
              explanation: 'Decoupled pure functions allow isolated testing across arbitrary inputs and edge cases.',
            },
          ],
        },
      ],
    },
    {
      id: 'py-m2',
      title: 'Stacks, Queues & Monotonic Patterns',
      summary:
        'Master LIFO stack discipline, FIFO `collections.deque` queues, and nested bracket validation without slow `list.pop(0)` shifts.',
      items: [
        {
          id: 'py-m2-notes',
          type: 'notes',
          title: 'LIFO Stacks, FIFO Deques & Expression Matching',
          readMins: 9,
          tldr: [
            'A Stack enforces LIFO (Last-In, First-Out): ideal for undo history, DFS, and matching nested brackets.',
            'Always append/pop from the right end of a Python `list`, or use `collections.deque` for O(1) `popleft()`.',
            'On every closing delimiter, the top of the stack must hold its exact opening partner.',
          ],
          sections: [
            {
              id: 'lifo-vs-fifo',
              heading: 'Stacks vs Queues in Memory',
              paragraphs: [
                'When matching nested delimiters such as `{[()]}`, the innermost pair `(` opens last and must close first before `[` or `{`. This strict nesting invariance maps cleanly onto a Stack: push opening brackets onto the top, and verify/pop the top whenever a closing bracket arrives.',
                'Conversely, a FIFO Queue (`collections.deque`) serves items in arrival order for Breadth-First Search (BFS) and job schedulers using O(1) `append()` and `popleft()`.',
              ],
              table: {
                caption: 'Stack vs Queue Core Operations',
                headers: ['Structure', 'Order Rule', 'Python Idiom', 'Push / Pop Cost'],
                rows: [
                  ['Stack', 'LIFO (Last-In First-Out)', '`list.append()` / `list.pop()`', 'O(1) / O(1)'],
                  ['Queue', 'FIFO (First-In First-Out)', '`deque.append()` / `deque.popleft()`', 'O(1) / O(1)'],
                  ['Naive List Queue', 'FIFO (avoid at scale)', '`list.append()` / `list.pop(0)`', 'O(1) / O(n) shift'],
                ],
              },
              workedExample: {
                title: 'Bracket Stack Execution Trace',
                input: 's = "({[]})"',
                walkthroughSteps: [
                  'Read `(` -> push -> stack: [`(`]',
                  'Read `{` -> push -> stack: [`(`, `{`]',
                  'Read `[` -> push -> stack: [`(`, `{`, `[`]',
                  'Read `]` -> top is `[` -> matches -> pop -> stack: [`(`, `{`]',
                  'Read `}` -> top is `{` -> matches -> pop -> stack: [`(`]',
                  'Read `)` -> top is `(` -> matches -> pop -> stack: `[]` (empty -> valid!)',
                ],
                output: 'true',
              },
              codeBlock: {
                filename: 'deque_vs_stack.py',
                language: 'python',
                runnableInIde: true,
                code: `from collections import deque

stack = []
stack.append("frame_main")
stack.append("frame_parse")
print("LIFO pop:", stack.pop())

queue = deque(["task_1", "task_2", "task_3"])
print("FIFO popleft:", queue.popleft())`,
              },
            },
          ],
          keyTakeaways: [
            'Check `not stack` before calling `stack.pop()` on a closing token to avoid IndexError on unmatched closers.',
            'Finish by verifying `len(stack) == 0` so trailing unclosed openers return `False`.',
          ],
        },
        {
          id: 'py-m2-quiz',
          type: 'quiz',
          title: 'Stacks & Deques Concept Check',
          passScore: 75,
          questions: [
            {
              id: 'py-q5',
              prompt: 'Given input `"([)]"`, why must a valid parentheses validator return `False` even though counts match?',
              options: [
                'Parentheses are ordered LIFO: `[` cannot close before `)` closes inside it',
                'Counts of `(` and `)` differ',
                'Brackets cannot sit inside parentheses',
                'Stacks ignore square brackets',
              ],
              correctIndex: 0,
              explanation: 'Stack top at `)` is `[`, violating LIFO nesting.',
            },
            {
              id: 'py-q6',
              prompt: 'Which Python container supports O(1) removal from BOTH ends?',
              options: ['list', 'tuple', 'collections.deque', 'set'],
              correctIndex: 2,
              explanation: '`collections.deque` implements a doubly linked block buffer supporting O(1) `pop()` and `popleft()`.',
            },
            {
              id: 'py-q7',
              prompt: 'If `stack` is non-empty when the bracket string finishes scanning, what does that prove?',
              options: [
                'Every bracket closed properly',
                'One or more opening brackets were never closed',
                'There were extra closing brackets',
                'The string contained whitespace',
              ],
              correctIndex: 1,
              explanation: 'Leftover items represent unclosed openers (`return len(stack) == 0`).',
            },
          ],
        },
        {
          id: 'py-m2-lab',
          type: 'lab',
          title: 'Lab 2: Valid Parentheses With Stack Validation',
          estimatedMins: 20,
          language: 'python',
          ideProblemId: 'valid-parentheses',
          objective:
            'Given a string containing `()[]{}`, determine whether every opening bracket is closed by the same type in proper LIFO order.',
          steps: [
            'Map each closing bracket to its matching opener (`pairs = {")": "(", "]": "[", "}": "{"}`).',
            'Push openers onto a stack and verify/pop whenever a closing delimiter appears.',
            'Return `True` only when the loop completes with an empty stack.',
          ],
          hints: [
            'Handle empty stack on closer immediately: `if not stack or stack.pop() != pairs[ch]: return False`.',
            'Return `not stack` at the very end so `"((("` returns `False`.',
          ],
          solutionTakeaway:
            'Explicit stack discipline solves nested parsing in O(n) single-pass time and catches both underflow and unclosed trailing tokens.',
          starterCode: `import sys

def is_valid(s: str) -> bool:
    # TODO: use a LIFO stack and closing-to-opening dictionary
    return False

if __name__ == "__main__":
    s = sys.stdin.read().strip()
    print("true" if is_valid(s) else "false")
`,
        },
      ],
    },
    {
      id: 'py-m3',
      title: 'Two Pointers, Sliding Window & Binary Search',
      summary:
        'Shrink linear O(n^2) subarray and pair checks to O(n) windows and search sorted sequences in O(log n) steps.',
      items: [
        {
          id: 'py-m3-notes',
          type: 'notes',
          title: 'Invariant Thinking: Two Pointers, Windows & Binary Search',
          readMins: 11,
          tldr: [
            'Opposite-direction Two Pointers exploit sorted monotonicity (`nums[left] + nums[right]`) to eliminate one element per step in O(n) time and O(1) space.',
            'Fixed-width Sliding Windows update rolling totals in O(1) per step by adding `nums[r]` and subtracting `nums[r - k]`.',
            'Binary Search maintains a closed search interval `[lo, hi]` and shrinks it by half every iteration (`mid = (lo + hi) // 2`).',
          ],
          sections: [
            {
              id: 'sliding-window-invariant',
              heading: '1. Sliding Window Over Contiguous Ranges',
              paragraphs: [
                'When finding the maximum sum of any `k` consecutive elements, slicing `sum(nums[i : i + k])` at every position costs O(n * k). Notice that adjacent windows share `k - 1` identical numbers.',
                'By adding the entering element `nums[i]` and subtracting the exiting element `nums[i - k]`, each step does constant O(1) work, reducing the entire algorithm to O(n) linear time.',
              ],
              codeBlock: {
                filename: 'max_window_sum.py',
                language: 'python',
                runnableInIde: true,
                code: `def max_window_sum(nums: list[int], k: int) -> int:
    window_sum = sum(nums[:k])
    best = window_sum
    for i in range(k, len(nums)):
        window_sum += nums[i] - nums[i - k]
        best = max(best, window_sum)
    return best

print(max_window_sum([2, 1, 5, 1, 3, 2], 3))`,
              },
            },
            {
              id: 'binary-search-bounds',
              heading: '2. Binary Search Loop Invariants Without Off-by-One Bugs',
              paragraphs: [
                'Every off-by-one bug in Binary Search stems from mixing closed `[lo, hi]` bounds with half-open `[lo, hi)` bounds. Choose closed bounds cleanly for exact search: start `lo = 0, hi = len(nums) - 1`, loop `while lo <= hi:`, and always exclude `mid` (`lo = mid + 1` or `hi = mid - 1`) so intervals strictly shrink and never infinite-loop.',
              ],
              workedExample: {
                title: 'Closed-Interval Binary Search Trace',
                input: 'nums = [-3, 1, 4, 8, 12, 19], target = 8',
                walkthroughSteps: [
                  'lo = 0, hi = 5 -> mid = 2 -> nums[2] = 4 < 8 -> lo = mid + 1 = 3.',
                  'lo = 3, hi = 5 -> mid = 4 -> nums[4] = 12 > 8 -> hi = mid - 1 = 3.',
                  'lo = 3, hi = 3 -> mid = 3 -> nums[3] = 8 == target -> return index 3.',
                ],
                output: '3',
              },
            },
          ],
          keyTakeaways: [
            'Reuse overlapping window state (`+ incoming - outgoing`) instead of re-summing subarrays.',
            'State clearly whether your binary search boundary is closed `[lo, hi]` or half-open `[lo, hi)` before writing the `while` condition.',
          ],
        },
        {
          id: 'py-m3-quiz',
          type: 'quiz',
          title: 'Two Pointers & Binary Search Quiz',
          passScore: 75,
          questions: [
            {
              id: 'py-q8',
              prompt: 'How many comparisons does Binary Search need at most to search 1,024 sorted elements?',
              options: ['At most 11', 'At most 128', 'At most 512', '1,024'],
              correctIndex: 0,
              explanation: '`log2(1024) = 10`, plus at most 1 boundary comparison (`11`).',
            },
            {
              id: 'py-q9',
              prompt: 'Why does `sum(nums[i:i+k])` inside a `for i in range(n - k + 1)` loop fail large test cases?',
              options: [
                'Python slices create a new copy and re-sum `k` items each step, taking O(n * k) time',
                'Slices only work on strings',
                'Slicing reverses list order',
                'Lists do not support negative numbers',
              ],
              correctIndex: 0,
              explanation: 'A rolling sum drops runtime from O(n * k) down to O(n).',
            },
            {
              id: 'py-q10',
              prompt: 'In closed-interval binary search `while lo <= hi:`, why must branches update `lo = mid + 1` or `hi = mid - 1`?',
              options: [
                'To skip even indexes',
                'Because `nums[mid]` was already checked; keeping `mid` in range causes an infinite loop when `lo == hi`',
                'To multiply the search space',
                'Python requires integer overflow checks',
              ],
              correctIndex: 1,
              explanation: 'If `lo == hi == mid` and neither moves past `mid`, the interval never shrinks.',
            },
          ],
        },
        {
          id: 'py-m3-lab',
          type: 'lab',
          title: 'Lab 3: Maximum Window Sum of Size K',
          estimatedMins: 18,
          language: 'python',
          objective:
            'Read `nums` on line 1 and integer `k` on line 2 from stdin, then compute and print the maximum sum across any contiguous subarray of length `k` in O(n) time.',
          steps: [
            'Parse `nums` (`list[int]`) and window size `k`.',
            'Compute the initial sum of the first `k` elements.',
            'Slide from index `k` to `len(nums) - 1`, adding `nums[i]` and subtracting `nums[i - k]` cleanly.',
          ],
          hints: [
            'Initialize `cur = sum(nums[:k])` and `best = cur`.',
            'Update `cur += nums[i] - nums[i - k]` and `if cur > best: best = cur`.',
          ],
          solutionTakeaway:
            'Incremental window transitions run in O(n) time and O(1) extra space regardless of window width `k`.',
          starterCode: `import sys

def max_subarray_k(nums: list[int], k: int) -> int:
    # TODO: compute max contiguous window sum of size k in O(n)
    return 0

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if len(lines) >= 2:
        nums = [int(x) for x in lines[0].split()]
        k = int(lines[1])
        print(max_subarray_k(nums, k))`,
          testCases: [
            {
              id: 'py-m3-tc1',
              input: '2 1 5 1 3 2\n3',
              expectedStdout: '9',
            },
            {
              id: 'py-m3-tc2',
              input: '-4 -1 8 3 -2 6\n2',
              expectedStdout: '11',
            },
          ],
        },
      ],
    },
    {
      id: 'py-m4',
      title: 'Recursion, Binary Trees & Graph Traversals',
      summary:
        'Understand call-stack unwinding, tree traversals, adjacency lists, and BFS shortest unweighted paths.',
      items: [
        {
          id: 'py-m4-notes',
          type: 'notes',
          title: 'Recursion Frames, Trees & BFS/DFS Graph Search',
          readMins: 12,
          tldr: [
            'Every recursive function requires a non-recursive base case and a smaller subproblem converging toward it.',
            'Tree DFS orders (`preorder`, `inorder`, `postorder`) decide whether node work runs before, between, or after child recursion; in a BST, `inorder` visits keys sorted ascending.',
            'Graph Breadth-First Search (`deque` + `visited` set) explores nodes in expanding rings of hop count, guaranteeing the shortest unweighted path first.',
          ],
          sections: [
            {
              id: 'recursion-stack',
              heading: '1. Visualizing Call Stack Frames & Tree Traversal',
              paragraphs: [
                'Computers do not execute recursion magically: each function call allocates a new Stack Frame holding local parameters and return address. When base cases return, frames pop back upward (`LIFO`). Forgetting the base case overflows the call stack (`RecursionError`).',
                'For hierarchical data like Binary Trees, recursive DFS visits children cleanly in O(n) time and O(h) stack space where `h` is tree height.',
              ],
              table: {
                caption: 'BFS vs DFS Comparison',
                headers: ['Algorithm', 'Backing Structure', 'Exploration Order', 'Best Used For'],
                rows: [
                  ['BFS', '`collections.deque` Queue', 'Level-by-level distance rings', 'Shortest path in unweighted graph'],
                  ['DFS', 'Call Stack / `list` Stack', 'Deep down one branch before backtracking', 'Cycle detection, connected components, tree paths'],
                ],
              },
              codeBlock: {
                filename: 'bfs_shortest.py',
                language: 'python',
                runnableInIde: true,
                code: `from collections import deque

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
                seen.add(nxt)
                q.append((nxt, dist + 1))
    return -1

graph = {0: [1, 2], 1: [0, 3], 2: [0, 3], 3: [1, 2, 4], 4: [3]}
print(shortest_hops(graph, 0, 4))`,
              },
            },
          ],
          keyTakeaways: [
            'Mark graph nodes `visited` at enqueue time (before popping) so duplicate paths never enqueue the same vertex repeatedly.',
            'Keep `visited` inside graph algorithms even if the input looks tree-like, protecting against cycles.',
          ],
        },
        {
          id: 'py-m4-quiz',
          type: 'quiz',
          title: 'Trees & Graph Traversal Check',
          passScore: 75,
          questions: [
            {
              id: 'py-q11',
              prompt: 'Which traversal visits nodes of a valid Binary Search Tree (BST) in sorted ascending order?',
              options: ['Pre-order (root, left, right)', 'In-order (left, root, right)', 'Post-order (left, right, root)', 'Reverse level-order'],
              correctIndex: 1,
              explanation: 'All left descendants are smaller than root, and all right descendants are larger, so left -> root -> right yields sorted keys.',
            },
            {
              id: 'py-q12',
              prompt: 'Why should BFS add `neighbor` to `visited` immediately when pushing onto the `deque` rather than after popping?',
              options: [
                'Otherwise multiple neighbors at depth `d` push the same vertex at depth `d+1` multiple times',
                'Sets throw ValueError when modified during iteration',
                'Python deques reject integers unless visited',
                'It sorts neighbors alphabetically',
              ],
              correctIndex: 0,
              explanation: 'Deferring `visited.add()` until pop allows duplicate vertices to enter the queue on dense graphs.',
            },
          ],
        },
        {
          id: 'py-m4-lab',
          type: 'lab',
          title: 'Lab 4: Graph Shortest Unweighted Path (BFS)',
          estimatedMins: 20,
          language: 'python',
          objective:
            'Given node count `n`, undirected edges `u v`, and query `start target` on the final line, print the minimum edge hops from `start` to `target` or `-1` if unreachable.',
          steps: [
            'Build an undirected adjacency dictionary or list of lists of size `n`.',
            'Handle trivial `start == target` -> `0`.',
            'Use a `deque` of `(node, hops)` pairs and mark nodes visited on enqueue.',
          ],
          hints: [
            'Line 1 has `n m`; the next `m` lines are undirected edges `u v`; the final line is `start target`.',
            'Use `visited = {start}` and `q = deque([(start, 0)])`.',
          ],
          solutionTakeaway:
            'BFS explores nodes strictly non-decreasing in edge distance, making its first discovery of `target` provably optimal.',
          starterCode: `from collections import deque
import sys

def bfs_distance(n: int, edges: list[tuple[int, int]], start: int, target: int) -> int:
    # TODO: build adjacency list and return shortest unweighted hop count or -1
    return -1

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if lines:
        n, m = map(int, lines[0].split())
        edges = [tuple(map(int, lines[1 + i].split())) for i in range(m)]
        s, t = map(int, lines[1 + m].split())
        print(bfs_distance(n, edges, s, t))`,
          testCases: [
            {
              id: 'py-m4-tc1',
              input: '5 5\n0 1\n0 2\n1 3\n2 3\n3 4\n0 4',
              expectedStdout: '3',
            },
            {
              id: 'py-m4-tc2',
              input: '4 1\n0 1\n0 3',
              expectedStdout: '-1',
            },
          ],
        },
      ],
    },
    {
      id: 'py-m5',
      title: 'Quick DSA Revision & Final Exam',
      summary:
        'Rapidly revise pattern selection heuristics, Big-O complexity traps, active-recall flashcards, and complete the comprehensive Final Exam.',
      items: [
        {
          id: 'py-m5-rev',
          type: 'revision',
          title: 'Quick Revision: DSA Pattern Matrix & Flashcards',
          estimatedMins: 10,
          summaryPoints: [
            'Need O(1) existence/frequency/pair-complement -> Hash Map (`dict`) or `set`.',
            'Need LIFO nesting/monotonic next-greater -> Stack (`list.append`/`pop`).',
            'Need FIFO order / minimum unweighted hops -> Queue (`collections.deque.popleft`).',
            'Contiguous optimal subarray over positive numbers or fixed window `k` -> Sliding Window.',
            'Sorted search space or monotonic yes/no predicate -> Binary Search `O(log n)`.',
          ],
          referenceTables: [
            {
              id: 'dsa-pattern-table',
              title: 'Algorithm Selection & Time/Space Cheat Sheet',
              headers: ['Problem Clue', 'Pattern', 'Time', 'Extra Space'],
              rows: [
                ['Pair sums to K / Duplicates / Frequency count', 'Hash Map / Set', 'O(n)', 'O(n)'],
                ['Balanced brackets / Backtracking state', 'Stack (LIFO)', 'O(n)', 'O(n)'],
                ['Fixed-size K or longest valid contiguous span', 'Sliding Window', 'O(n)', 'O(1) - O(k)'],
                ['Sorted array / monotonic decision boundary', 'Binary Search', 'O(log n)', 'O(1)'],
                ['Minimum edge hops in graph / grid', 'BFS (`deque`)', 'O(V + E)', 'O(V)'],
                ['Connected components / BST sorted order', 'DFS (Recursive/Stack)', 'O(V + E)', 'O(V)'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Using `x in list` or `list.pop(0)` inside a loop',
              whyItFails: 'Both incur hidden O(n) linear work per iteration, quietly blowing up loops to O(n^2).',
              fix: 'Replace membership checks with `set`/`dict` and queue pops with `collections.deque.popleft()`.',
            },
            {
              mistake: 'Forgetting `seen.add(nxt)` when enqueueing in BFS',
              whyItFails: 'Cyclic neighbors re-enter the queue many times before popping.',
              fix: 'Add every newly discovered node to `seen` at the exact line you append it to `deque`.',
            },
          ],
          flashcards: [
            {
              id: 'dsa-fc-1',
              topicTag: 'Arrays & Lists',
              front: 'Why is `arr.append(x)` O(1) amortized while `arr.insert(0, x)` is O(n)?',
              back: 'Appending fills spare tail capacity without shifting existing pointers; inserting at 0 shifts all `n` pointers right by 1 slot.',
            },
            {
              id: 'dsa-fc-2',
              topicTag: 'Hash Maps',
              front: 'In Two Sum, what subtle bug occurs if you insert `seen[num] = i` before checking `target - num in seen`?',
              back: 'If `num * 2 == target`, the lookup matches `num` with its own index instead of finding a distinct partner.',
            },
            {
              id: 'dsa-fc-3',
              topicTag: 'Stacks',
              front: 'What two boundary conditions must a bracket stack check besides mismatched bracket types?',
              back: '1) Calling pop on an empty stack (dangling closer), and 2) non-empty stack at EOF (unclosed opener).',
            },
            {
              id: 'dsa-fc-4',
              topicTag: 'Binary Search',
              front: 'What condition terminates `while lo <= hi:` in closed binary search?',
              back: 'When `lo > hi`, meaning the closed candidate interval `[lo, hi]` has become empty.',
            },
            {
              id: 'dsa-fc-5',
              topicTag: 'Trees',
              front: 'Which recursive traversal produces sorted keys from a valid Binary Search Tree?',
              back: 'In-order traversal: Left Subtree -> Current Node -> Right Subtree.',
            },
            {
              id: 'dsa-fc-6',
              topicTag: 'Graphs',
              front: 'Why does BFS find shortest unweighted paths whereas DFS does not guarantee shortest hops?',
              back: 'BFS visits all distance-1 nodes, then distance-2 nodes, etc. DFS plunges deep along the first branch encountered.',
            },
          ],
        },
        {
          id: 'py-m5-exam',
          type: 'exam',
          title: 'Final Certification Exam: Data Structures & Algorithms',
          durationMins: 25,
          passScore: 75,
          questions: [
            {
              id: 'py-fe-1',
              prompt: 'What is the overall time complexity of inserting `n` numbers into an initially empty Python `set` and then testing `m` queries?',
              options: ['O(n * m)', 'O(n + m) expected', 'O(n log m)', 'O(m^2)'],
              correctIndex: 1,
              explanation: 'Building takes O(n) expected time and each of the `m` membership checks takes O(1) expected time.',
            },
            {
              id: 'py-fe-2',
              prompt: 'Which approach calculates maximum sum across every length-k subarray in O(n) time and O(1) extra memory?',
              options: [
                'Nested loops summing `nums[i:i+k]`',
                'Sorting the input array first',
                'Sliding window adding incoming `nums[i]` and subtracting outgoing `nums[i-k]`',
                'Recursive memoized DFS over all subsets',
              ],
              correctIndex: 2,
              explanation: 'Sliding window updates preserve all `k - 1` overlapping elements in O(1) per index.',
            },
            {
              id: 'py-fe-3',
              prompt: 'What happens if `while lo < hi:` updates `hi = mid - 1` vs `hi = mid` on a half-open search range?',
              options: [
                'Using `hi = mid - 1` with `while lo < hi` can skip checking `mid - 1` or stop one step early if target sits at `lo == hi`',
                'They are strictly identical in every case',
                '`lo < hi` is faster by O(log n)',
                'None — Python adjusts loop invariants',
              ],
              correctIndex: 0,
              explanation: 'Closed (`lo <= hi`, `hi = mid - 1`) vs half-open (`lo < hi`, `hi = mid`) must match cleanly to avoid skipping boundary indices.',
            },
            {
              id: 'py-fe-4',
              prompt: 'In an unweighted graph with `V` vertices and `E` edges, what is the worst-case time complexity of BFS using an adjacency list and `deque`?',
              options: ['O(V)', 'O(V + E)', 'O(V * E)', 'O(E log V)'],
              correctIndex: 1,
              explanation: 'Each vertex enters the queue at most once and each adjacency edge is inspected O(1) times.',
            },
            {
              id: 'py-fe-5',
              prompt: 'For `[4, 2, 7, 1, 3]`, which stack states remain after validating `"{[()]}"` up to `)`?',
              options: ['`["{", "[", "("]`', '`["{", "["]`', '`["{"]`', '`[]`'],
              correctIndex: 1,
              explanation: 'Matching `)` pops `(`, leaving `["{", "["]` waiting for `]` and `}`.',
            },
            {
              id: 'py-fe-6',
              prompt: 'Which sorting guarantee does Python built-in `sorted()` (Timsort) uphold?',
              options: ['Worst-case O(n log n) and stable ordering of equal keys', 'Worst-case O(n^2) quicksort', 'O(1) extra memory always', 'Only works on integers'],
              correctIndex: 0,
              explanation: 'Timsort runs in worst-case O(n log n) time and preserves the relative order of equal keys.',
            },
            {
              id: 'py-fe-7',
              prompt: 'Why is Two Pointers from left=0 and right=n-1 invalid on an UNSORTED array for finding two numbers summing to `K`?',
              options: [
                'Incrementing `left` is no longer guaranteed to increase the sum, and decrementing `right` is not guaranteed to decrease it',
                'Python prohibits indexing from both ends simultaneously',
                'Hash maps take O(n^2) memory on unsorted arrays',
                'Two pointers only work on odd lengths',
              ],
              correctIndex: 0,
              explanation: 'Two-pointer step elimination depends strictly on monotonic sorted ordering.',
            },
            {
              id: 'py-fe-8',
              prompt: 'What is the auxiliary space complexity of recursive DFS on a completely skewed (linked-list-shaped) binary tree of `n` nodes?',
              options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
              correctIndex: 2,
              explanation: 'Skewed trees have height `n`, holding `n` live call frames on the recursion stack simultaneously.',
            },
          ],
        },
      ],
    },
  ],
};
