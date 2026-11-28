## 1. Binary Heaps, Index Math & Proof of Linear `O(n)` Heapify

Whenever tasks stream continuously and your system needs instant access strictly to the **minimum (or maximum)** priority item rather than total sorted order, a **Binary Heap** crushes repeated array sorting (`O(n log n)` per update -> `O(log n)` push/pop!).

A **0-Indexed Complete Binary Tree** packs cleanly inside a flat contiguous array (`list`) using zero child pointers:
- **Left child of index `i`**: **`2 * i + 1`**
- **Right child of index `i`**: **`2 * i + 2`**
- **Parent of index `i` (`i > 0`)**: **`(i - 1) // 2`**
- **Heap Property**: In a Min-Heap, every node satisfies **`heap[parent] <= heap[child]`**. Sibling nodes at identical depth follow NO left-to-right inequality — searching a heap for an arbitrary unindexed value still takes `O(n)`!

### Formal Proof Why `heapq.heapify(arr)` Runs in Linear `O(n)` Instead of `O(n log n)`
Why does calling `heapq.heapify(list_of_n)` take `O(n)` total swaps whereas pushing `n` items sequentially into an initially empty heap takes `O(n log n)`?
Floyd's bottom-up `heapify` walks **backwards** from the last internal parent `n // 2 - 1` down to `0`, executing **`sift_down`**:
- Leaves (`n / 2` nodes at height `0`) do **0 work**!
- Height `1` internal nodes (`n / 4` nodes) sift down at most `1` level!
- Height `h` nodes (`n / 2^(h+1)` nodes) perform at most `h` swaps!
Summing total swaps across the entire tree yields the convergent geometric-arithmetic series:
**`Total Swaps <= sum_{h=1}^{infinity} h * (n / 2^(h + 1)) = (n / 2) * sum(h / 2^h) = (n / 2) * 2 = n = O(n)`**!

### Three Classic Heap Templates (Python `heapq` Has Min-Heap Only!)
- **Simulating Max-Heaps**: Negate scalar keys `(-val, item)` (or push tuples where first entry negates priority!). Watch tie-breaking cleanly: if two tuples have equal negative score and the second field is an unorderable object (like `ListNode`), insert a monotonic counter `(-score, tie_idx, obj)` so tuple comparison stops before reaching `obj`!
- **Top-K Largest Elements in `O(n log k)` & `O(k)` Space**: Keep a **Min-Heap bounded to size `k`** (`heappush(h, x); if len(h) > k: heappop(h)`). Notice the counterintuitive twist: **use a MIN-Heap for Top-K LARGEST** because popping the minimum keeps the `k` biggest survivors intact inside `O(k)` RAM!
- **Dual Balanced Heaps With Lazy Deletion (`Sliding Window Median`)**: Keep smaller half in negated Max-Heap `lo` and larger half in Min-Heap `hi` (`0 <= len(lo) - len(hi) <= 1`). When older elements slide out of a window, increment `delayed[out_val] += 1` without scanning heaps! Prune stale deleted values lazily *ONLY* when they surface at the heap root (`while heap and delayed[root] > 0: ...`) — preserving **`O(n log k)`** in stdlib Python!

## 2. Dynamic Range Queries: Segment Trees (+ Lazy Propagation) & Fenwick BIT

Static prefix sums answer `sum(l..r)` in `O(1)`, yet crumble to `O(n)` on every element update `arr[i] += delta`. Both **Fenwick Trees (Binary Indexed Trees)** and **Segment Trees** execute point updates AND range queries cleanly in **`O(log n)`**!

| Range Data Structure | Build Cost | Point Update | Range Query | Arbitrary Interval Update | Associative Ops | Memory |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Static Prefix Sums** | `O(n)` | `O(n)` rebuild | **`O(1)`** | Offline diff array only | Invertible (`+`, XOR) | `O(n)` |
| **Sparse Table** | `O(n log n)` | Static immutable! | **`O(1)` RMQ!** | None | Idempotent (`min, max, gcd`) | `O(n log n)` |
| **Fenwick Tree (BIT)** | `O(n)` | **`O(log n)`** | **`O(log n)`** | Point-diff trick (sums) | Invertible (`+`, XOR) | **Strict `n + 1` ints!** |
| **Segment Tree (+ Lazy)** | `O(n)` | **`O(log n)`** | **`O(log n)`** | **YES — `O(log n)` lazy!** | **ANY monoid (`min/max/sum/gcd/matrix`)** | `~2n - 4n` |

### Understanding Fenwick BIT's Binary Magic (`idx & -idx`)
In two's complement signed binary, **`-idx = (~idx) + 1` flips every bit BEFORE and AT the right boundary while leaving strictly the LOWEST SET BIT (LSB) intact** (e.g., `12 = 1100_2`, `-12 = ...0100_2 -> 12 & -12 = 4`)!
- Each `bit[i]` stores the sum over `[i - (i & -i) + 1 .. i]`.
- Querying `prefix(13)` (`1101_2`) sums disjoint blocks: `bit[13]` (13..13) + `bit[12]` (9..12) + `bit[8]` (1..8) stepping `i -= i & -i` in `<= log2(n)` jumps!
- Updating `add(i, delta)` walks responsible covering ancestors upward via `i += i & -i`!

### Lazy Propagation Inside Segment Trees (`[l, r] += add_val`)
When an interval update completely covers a Segment Tree node's span `[node_l, node_r]`, update `tree[node] += add_val * len`, cache pending delta inside `lazy[node] += add_val`, and **STOP recursing downward immediately**! Push `lazy[node]` one level down to children ONLY when a later query or partial update must inspect inside `[node_l, node_r]`. Result: BOTH range updates and range queries finish in deterministic **`O(log n)`**!

## 3. Union-Find (DSU) in `O(alpha(n))` & Offline Query Sorting

**Disjoint Set Union** maintains partition families with near-constant amortized **`O(alpha(n))`** (< 5 ops per call across physical reality!) when combining TWO clean rules:
1. **Path Compression in `find(x)`**: Rewire every intermediate ancestor along the path directly to root! Notice recursive `find` risks Python stack depth on adversarial degenerate inputs before compression if not sized-unioned; an iterative two-loop `find` eliminates recursion depth permanently cleanly!
2. **Union by Size / Rank**: Attach the smaller component tree underneath the larger component root. **Crucial Exam Invariant**: when combining Union by Rank with Path Compression, treat `rank` strictly as a lightweight upper-bound estimate — NEVER scan subtrees trying to recalculate exact physical depth!

### Power Technique: Offline Edge + Query Sorting With DSU
Suppose `Q = 100,000` queries each ask: *"Are nodes `u` and `v` connected using ONLY edges of weight `<= limit_i`?"* Running BFS per query times out (`O(Q * E)`). Instead sort edges ascending by weight AND sort queries ascending by `(limit_i, u, v, orig_idx)`, monotonically unioning qualifying edges BEFORE answering each query inside **ONE unified `O((E + Q) log E)` sweep**!

## 4. Tries (Prefix & Bitwise XOR), Skip Lists & Bloom Filters

- **Prefix Trie (`starts_with` / Autocomplete in `O(|prefix|)`):** Hash sets cannot find words matching prefix `"app"` without scanning ALL `N` words. Tries walk character children one edge per symbol in `O(|prefix|)` independent of total dictionary size `N`! **Crucial bug fix**: Always store boolean `is_end` on every node (`"app"` terminates on an internal node whose child `'l'` leads to `"apple"`!).
- **Bitwise XOR Trie (Maximum XOR Pair in `O(32 * N)`)**: Insert numbers MSB-to-LSB (bit `30 -> 0`). For query integer `x`, greedily descend toward opposite bit **`1 ^ bit`** whenever present so XOR contribution `1` wins at the highest possible bit significance!
- **Probabilistic Skip Lists & Bloom Filters**:
  - **Skip List**: Random coin-flip express forward pointer layers above a sorted linked list give balanced-tree-level **`O(log n)`** expected search without subtle Red-Black rotation code (powers Redis Sorted Sets!).
  - **Bloom Filter**: Hashes items using `k` independent hash offsets into a dense `m`-bit vector. Guarantees **ZERO false negatives** (`if any bit == 0, key is 100% NOT present!`) at minuscule RAM overhead, accepting a tunable low false-positive chance cleanly (does NOT store actual keys or support naive deletes without counting Bloom extensions!).

```python
import heapq

class LazySegmentTreeSum:
    def __init__(self, nums: list[int]):
        self.n = len(nums)
        self.tree = [0] * (4 * max(1, self.n))
        self.lazy = [0] * (4 * max(1, self.n))
        if self.n > 0:
            self._build(nums, 1, 0, self.n - 1)

    def _build(self, nums: list[int], node: int, l: int, r: int) -> None:
        if l == r:
            self.tree[node] = nums[l]
            return
        mid = (l + r) // 2
        self._build(nums, node * 2, l, mid)
        self._build(nums, node * 2 + 1, mid + 1, r)
        self.tree[node] = self.tree[node * 2] + self.tree[node * 2 + 1]

    def _push(self, node: int, l: int, r: int) -> None:
        if self.lazy[node] != 0:
            val = self.lazy[node]
            mid = (l + r) // 2
            self.tree[node * 2] += val * (mid - l + 1)
            self.lazy[node * 2] += val
            self.tree[node * 2 + 1] += val * (r - mid)
            self.lazy[node * 2 + 1] += val
            self.lazy[node] = 0

    def range_add(self, ql: int, qr: int, delta: int, node: int = 1, l: int = 0, r: int = -1) -> None:
        if r == -1:
            r = self.n - 1
        if qr < l or r < ql:
            return
        if ql <= l and r <= qr:
            self.tree[node] += delta * (r - l + 1)
            self.lazy[node] += delta
            return
        self._push(node, l, r)
        mid = (l + r) // 2
        self.range_add(ql, qr, delta, node * 2, l, mid)
        self.range_add(ql, qr, delta, node * 2 + 1, mid + 1, r)
        self.tree[node] = self.tree[node * 2] + self.tree[node * 2 + 1]

    def range_sum(self, ql: int, qr: int, node: int = 1, l: int = 0, r: int = -1) -> int:
        if r == -1:
            r = self.n - 1
        if qr < l or r < ql:
            return 0
        if ql <= l and r <= qr:
            return self.tree[node]
        self._push(node, l, r)
        mid = (l + r) // 2
        return self.range_sum(ql, qr, node * 2, l, mid) + self.range_sum(ql, qr, node * 2 + 1, mid + 1, r)

class TrieNode:
    def __init__(self):
        self.children: dict[str, TrieNode] = {}
        self.is_end = False

seg = LazySegmentTreeSum([1, 2, 3, 4, 5])
seg.range_add(1, 3, 10)  # [1, 12, 13, 14, 5]
print("Lazy seg sum [0..4]:", seg.range_sum(0, 4), "| [2..3]:", seg.range_sum(2, 3))  # 45, 27
```
