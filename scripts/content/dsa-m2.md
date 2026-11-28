## 1. Stacks From Scratch: LIFO Order & Bracket Matching Invariants

A **Stack** is a linear collection obeying **Last-In, First-Out (LIFO)** discipline: elements join and exit exclusively from the **top** in `O(1)` time. Real CPUs track nested function calls and local variables directly on a hardware call stack, and compilers evaluate arithmetic expressions or check bracket syntax using explicit LIFO stacks.

In Python, a built-in **`list`** serves as an ultra-fast dynamic array stack: `.append(val)` pushes onto the tail in amortized `O(1)` and `.pop()` pops off the tail in strict `O(1)` (**never** push/pop at index `0` of a `list`, which shifts `n` pointers in `O(n)`!).

### Valid Parentheses & Complete Edge-Case Guards
When verifying properly nested strings like `"({[]})"` vs invalid `"(])"`, `"((("`, or `""`:
1. Maintain dictionary **`pairs = {")": "(", "]": "[", "}": "{"}`** mapping every closing delimiter to its expected opening partner.
2. When seeing an opener (`"("`, `"["`, `"{"`), push it onto `stack`. Every stacked opener waits for inner nested expressions to match cleanly before resolving itself.
3. When seeing a closer (`ch in pairs`):
   - **Guard 1 (Underflow)**: Check **`if not stack:`** BEFORE popping! An unmatched leading closer like `"]"` crashes with `IndexError` otherwise.
   - **Guard 2 (Mismatch)**: Pop `top = stack.pop()`; if `top != pairs[ch]`, return `False` immediately.
4. **Guard 3 (Unclosed Tail Openers)**: After finishing the loop across every character, **check `return len(stack) == 0`**! Failing to check emptiness falsely accepts `"(("` or `"[("` as `True`!

## 2. Monotonic Stacks: Collapsing `O(n^2)` Scans Into Strict `O(n)`

Many exam problems ask: *"For every bar/day `i`, find the next strictly taller bar or warmer day to the right (or nearest shorter wall left & right)."* Naive nested loops scan rightward per element in `O(n^2)`. A **Monotonic Stack** computes exact answers for **all `n` indices simultaneously in strictly `O(n)` time and space**!

### Formal Amortized Proof Why `for + while` Equals `O(n)`
Instead of storing raw values alone, push **array indices** onto a stack whose referenced values remain strictly **ordered (decreasing or increasing)** from stack bottom to top:
- Consider **Daily Temperatures / Next Greater Element**: keep indices on `stack` with decreasing temperatures (`T[stack[0]] >= T[stack[1]] >= ...`).
- When day `i` arrives with temperature `T[i]`, any older day `prev` sitting at `stack[-1]` with `T[prev] < T[i]` just discovered its **exact first warmer day (`i`)**! Pop `prev`, record `ans[prev] = i - prev`, and repeat until `stack` is empty or `T[stack[-1]] >= T[i]`, then push `i`.
- **Why isn't `for` containing `while` quadratic?** Every index `0..n-1` enters `stack` **EXACTLY ONCE** (`n` pushes) and exits `stack` **AT MOST ONCE** (`<= n` pops). Across the entire loop combined, the `while` body runs strictly `<= 2n` elementary steps -> **strictly `O(n)`**!

### Step-by-Step Trace: Largest Rectangle in Histogram (`heights = [2, 1, 5, 6, 2, 3]`)
Maintaining a **Monotonic Increasing Stack** (popping whenever an incoming shorter bar breaks ascending height) solves Largest Rectangle in Histogram cleanly in one linear pass! Appending a dummy **`0` sentinel height** at the tail automatically flushes remaining bars without duplicating trailing cleanup loops:

| Step `i` | Bar `h[i]` | Action & Popped Bars (`pop -> height`) | Left Wall (`stack[-1]` or `-1`) | Width (`i - left - 1`) & Area | Stack After Step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0` | `2` | Push `0` | — | — | `[0]` |
| `1` | `1` | `1 < h[0]=2`: Pop `0 (h=2)`! | `-1` (empty) | `1 - (-1) - 1 = 1` -> Area **`2`** | `[1]` |
| `2, 3` | `5, 6` | Ascending -> Push `2`, Push `3` | — | — | `[1, 2, 3]` |
| `4` | `2` | `2 < h[3]=6`: Pop `3 (h=6)`! | `2` | `4 - 2 - 1 = 1` -> Area **`6`** | `[1, 2]` |
| `4` | `2` | `2 < h[2]=5`: Pop `2 (h=5)`! Push `4` | `1` | `4 - 1 - 1 = 2` -> Area **`10` (MAX)** | `[1, 4]` |
| `5` | `3` | `3 >= h[4]=2`: Push `5` | — | — | `[1, 4, 5]` |
| `6` | `0` (sentinel) | Pops `5 (h=3, w=1 -> 3)`, `4 (h=2, w=4 -> 8)`, `1 (h=1, w=6 -> 6)` | — | Flush all bars! | `[6]` |

Notice how cleanly popping bar `j` exposes BOTH horizontal boundaries simultaneously: the incoming bar `i` is its right first shorter wall, and the remaining `stack[-1]` right underneath it is its left first shorter wall!

## 3. FIFO Queues & Monotonic Deques (`collections.deque`)

A **Queue** enforces **First-In, First-Out (FIFO)** fairness for event buffers, printer spools, and Breadth-First Search (BFS) shortest-path frontiers.
- In Python, **ALWAYS import `from collections import deque`**, backed in C by doubly-linked fixed 64-pointer blocks achieving true **`O(1)`** worst-case operations at **BOTH** ends (`.append()`, `.appendleft()`, `.pop()`, `.popleft()`). Wait — remember accessing random middle indices `dq[50000]` still walks blocks in `O(n)`!

### Sliding Window Maximum in `O(n)` With a Monotonic Decreasing Deque
Given `nums` and window size `k`, find `max(nums[i - k + 1 .. i])` at every window position.
- Calling `max(nums[i:i+k])` per step takes `O(n * k)`. Using a heap takes `O(n log k)`.
- Storing **indices** inside a **Monotonic Decreasing `deque`** gives exact **`O(n)` total runtime**:
  1. **Expire stale front window index**: `if dq and dq[0] <= i - k: dq.popleft()`.
  2. **Pop dominated tails**: `while dq and nums[dq[-1]] <= nums[i]: dq.pop()`! Why? Any older value smaller than or equal to incoming `nums[i]` expires *earlier* than `i` AND can NEVER outrank `nums[i]` — it is permanently useless!
  3. **Append index `i`**: Once `i >= k - 1`, `nums[dq[0]]` is guaranteed to hold the active window's maximum in `O(1)`!

## 4. Singly & Doubly Linked Lists, Dummy Sentinels & Floyd Cycle Proofs

Linked Lists allocate separate heap nodes chained via references (`node.next`, plus `node.prev` in doubly linked lists), trading away contiguous cache locality and `O(1)` random indexing to gain **`O(1)` insertion and deletion at ANY already-referenced node position**.

### Eliminating Null-Pointer Edge Bugs With Dummy Sentinels
Merging two sorted lists, partitioning nodes, or removing target `head` elements creates brittle special cases (`if head is None:` vs updating `prev.next` vs reassigning `head`). Wrapping operations behind a throwaway **`dummy = ListNode(0, head)`** gives EVERY real node (including index `0`!) a non-null `prev` pointer cleanly, and returning `dummy.next` discards the sentinel unconditionally!

### Formal Modular Proof of Floyd's Tortoise & Hare Cycle Entrance
How can two pointers detect BOTH **if a cycle exists** AND locate **the exact cycle entrance node** in **`O(n)` time and strictly `O(1)` auxiliary space** (zero visited `set()`)?
1. Start `slow = fast = head`. Move `slow = slow.next` (speed 1) and `fast = fast.next.next` (speed 2).
2. If a loop of length `C` begins at distance `L` steps from `head`, once `slow` reaches the loop, `fast` is already looping inside it and shrinks its cyclic gap toward `slow` by **1 node per tick** (`2 - 1 = 1`), guaranteeing collision without overshooting!
3. Suppose collision occurs `k` steps past the cycle entrance. At that moment:
   - `slow` traveled total distance **`D_slow = L + k`**.
   - `fast` traveled twice as far: **`D_fast = 2(L + k)`**.
   - Their distance difference `(L + k)` MUST equal an integer number `m` of full cycle laps: **`L + k = m * C => L = m * C - k = (m - 1) * C + (C - k)`**!
4. **Magic Step**: Reset **`ptr1 = head`** and leave **`ptr2 = collision`**, advancing **BOTH 1 step at a time**! While `ptr1` walks `L` steps from `head` right up to the cycle entrance, `ptr2` walks `(m - 1)` full cycles plus `(C - k)` remaining steps around the loop — landing **simultaneously at the exact cycle entrance node!**

## 5. LRU Cache Design (`O(1)` Hash Map + Doubly Linked List)

An **LRU Cache (`get(key)`, `put(key, val)` in strict `O(1)`)** illustrates data-structure composition at its finest:
- Hash table `cache: dict[int, DNode]` provides **`O(1)` lookup by key** pointing straight to the doubly-linked node holding `(key, val)`.
- Sentinel doubly linked list (`head_dummy <-> LRU ... MRU <-> tail_dummy`) provides **`O(1)` arbitrary detachment (`_remove`) and MRU promotion (`_append_mru`)**.
- **Crucial Exam Detail**: Calling `get(key)` on a hit MUST ALSO promote the accessed node to the MRU end (and store `node.key` inside each node so when `len > capacity` evicts `head_dummy.next`, you also know which key to `del cache[evicted.key]`)!

```python
from collections import deque

class ListNode:
    def __init__(self, val: int = 0, next_node: "ListNode | None" = None):
        self.val = val
        self.next = next_node

def reverse_linked_list(head: ListNode | None) -> ListNode | None:
    prev, cur = None, head
    while cur is not None:
        nxt = cur.next
        cur.next = prev
        prev = cur
        cur = nxt
    return prev

def max_sliding_window(nums: list[int], k: int) -> list[int]:
    if not nums or k <= 0:
        return []
    dq: deque[int] = deque()
    res: list[int] = []
    for i, val in enumerate(nums):
        if dq and dq[0] <= i - k:
            dq.popleft()
        while dq and nums[dq[-1]] <= val:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            res.append(nums[dq[0]])
    return res

class _DNode:
    def __init__(self, key: int = 0, val: int = 0):
        self.key, self.val = key, val
        self.prev: _DNode | None = None
        self.next: _DNode | None = None

class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.map: dict[int, _DNode] = {}
        self.head, self.tail = _DNode(), _DNode()
        self.head.next, self.tail.prev = self.tail, self.head

    def _unlink(self, node: _DNode) -> None:
        assert node.prev and node.next
        node.prev.next = node.next
        node.next.prev = node.prev

    def _push_mru(self, node: _DNode) -> None:
        prev_tail = self.tail.prev
        assert prev_tail
        prev_tail.next = node
        node.prev = prev_tail
        node.next = self.tail
        self.tail.prev = node

    def get(self, key: int) -> int:
        if key not in self.map:
            return -1
        node = self.map[key]
        self._unlink(node)
        self._push_mru(node)
        return node.val

    def put(self, key: int, value: int) -> None:
        if key in self.map:
            node = self.map[key]
            node.val = value
            self._unlink(node)
            self._push_mru(node)
            return
        node = _DNode(key, value)
        self.map[key] = node
        self._push_mru(node)
        if len(self.map) > self.cap:
            lru = self.head.next
            assert lru and lru is not self.tail
            self._unlink(lru)
            del self.map[lru.key]

lru = LRUCache(2)
lru.put(1, 10); lru.put(2, 20); print("Get 1:", lru.get(1))
lru.put(3, 30)  # Evicts key 2 cleanly
print("Evicted 2 ->", lru.get(2), "| 3 ->", lru.get(3))
print("Sliding window max:", max_sliding_window([1, 3, -1, -3, 5, 3, 6], 3))
```
