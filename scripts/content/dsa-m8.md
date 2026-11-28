## 1. Systematic Dynamic Programming: Top-Down vs Bottom-Up & Loop Invariants

Dynamic Programming applies cleanly whenever a recursive search solves **Optimal Substructure** over **Overlapping Subproblems**. Follow four non-negotiable engineering steps before coding:
1. **Define exact state meaning cleanly in English** (e.g., `dp[i][c]` = max value choosing from first `i` items within weight `c`).
2. **Verify initialization identity carefully**: Count problems start `dp[0] = 1` with zero fill; Minimization problems MUST start unreachable slots at **`float("inf")`** (`dp[0] = 0`) rather than `0`!
3. **Top-Down Memoization (`@functools.lru_cache`) vs Bottom-Up Tabulation**:
   - Top-Down computes only reachable sparse states cleanly yet risks `RecursionError` above ~1,000 depth and allocates hash/dict overhead per tuple call.
   - Bottom-Up eliminates recursion frames completely, sweeps sequential contiguous memory (L1 cache wins!), and enables **1D Space Compression** cleanly!

### Proof of Loop Order in 1D Space-Optimized Knapsack
Consider compressing 2D `dp[i][cap]` into ONE single 1D array `dp[0..W]`:
- **0/1 Knapsack (Each item available AT MOST ONCE)**: MUST iterate capacity **`for cap in range(W, w - 1, -1)` (BACKWARD!)**. Why? Evaluating `dp[cap] = max(dp[cap], val + dp[cap - w])` backward reads `dp[cap - w]` **BEFORE** item `i` could touch smaller indices — guaranteeing `dp[cap - w]` strictly represents previous item row `i - 1`!
- **Unbounded Knapsack / Coin Change (Infinite Copies Allowed)**: Iterate capacity **`for cap in range(w, W + 1)` (FORWARD!)** so updated lower balances feed multiple copies cleanly inside the same outer pass!
- **Rolling 2D Edit Distance / LCS (`O(min(m, n))` Space)**: Save **`prev_diag = dp[j]`** before overwriting `dp[j]` in-place so diagonally substituted cell `(i-1, j-1)` isn't lost when advancing leftward across row `i`!

## 2. Advanced DP Taxonomies: LIS (`O(n log n)`), Interval DP, Tree DP & Matrix Power

| DP Family | State Shape | Transition Order Invariant | Asymptotic Complexity | Classic Representative Problems |
| :--- | :--- | :--- | :--- | :--- |
| **Linear / Circular Kadane** | Rolling `cur_max, cur_min` | Left-to-right; handle all-negative edge case! | **`O(n)`, `O(1)` space** | Max Subarray, House Robber, Max Circular Sum |
| **Patience Tails LIS** | `tails[L]` smallest tail | Binary search **`bisect_left(tails, x)`** | **`O(n log n)`** | Longest Increasing Subsequence |
| **Interval DP** | `dp[l][r]` subarray `[l..r]` | **Outer loop increasing span width `len = 2..n`!** | `O(n^3)` | Matrix Chain Multiplication, Burst Balloons |
| **Tree DP** | Post-order `(take, skip)` tuple | Children compute before parent combines | **`O(V)`** | House Robber III, Binary Tree Cameras, Tree Diameter |
| **Bitmask DP** | `dp[mask][last]` | Iterate `mask = 0 .. (1<<N)-1` | `O(N^2 * 2^N)` | Traveling Salesman (`N <= 18`), Subset Assignment |
| **Matrix Exponentiation** | Constant `k x k` transition | Binary squaring `M^N` | **`O(k^3 log N)`** | `N = 10^18` Fibonacci / linear recurrences |

### Why Patience `tails` Array Gives Exact `O(n log n)` LIS Length
In `tails`, position `L` records the **minimum possible ending element** among all increasing subsequences of length `L + 1` discovered so far. Smaller tail values are strictly *easier* for future numbers to extend (`greedy improvement`), keeping `tails` strictly increasing! Placing each `x` at `pos = bisect_left(tails, x)` takes `O(log n)` — remember `len(tails)` equals exact LIS length even if overwritten interior slots mean `tails` isn't a valid subsequence itself!

## 3. Linear String Matching: KMP Prefix Function, Z-Algorithm & Rabin-Karp

Testing substrings naively at every text offset repeats prefix matches quadratically (`O(m * n)` on `T = "aaaa...ab"`, `P = "aaaab"`). All three linear engines eliminate backward haystack rescans cleanly:

1. **Knuth-Morris-Pratt (`KMP`) — `O(n + m)`**:
   Precompute Longest Prefix-Suffix fallback array `pi` over pattern `P` (`pi[i]` = longest proper prefix of `P[:i+1]` matching a suffix). On mismatch at pattern cursor `j`, **fall back `j = pi[j - 1]` while NEVER decrementing text index `i`!**
2. **Z-Algorithm on `S = P + "$" + T` — `O(n + m)`**:
   Using delimiter `"$"` outside the alphabet guarantees no prefix overlap leaks past `|P|`. Maintaining the rightmost matching Z-box `[L, R]` skips re-comparing known interior characters, computing exact LCP lengths across every index `i` in `<= 2 * (|P| + |T|)` comparisons!
3. **Rabin-Karp Rolling Polynomial Hash**:
   Evaluate base-`B` modular polynomial hash modulo prime `P`: `H_next = (B * (H_prev - lead * B^(m-1)) + new_char) mod P` in **`O(1)` per shift** — unbeatable for simultaneous multi-pattern search and 2D sub-grid hashing (always verify slice equality explicitly upon hash hits to exclude rare modular collisions!).

## 4. Greedy Exchange Arguments & Pruned Backtracking Discipline

- **Never Trust Intuition Without Exchange Proof!** Why does Picking Largest Coin First FAIL `[1, 3, 4]` for `6` (`4+1+1=3` coins vs `3+3=2` DP coins), whereas **Interval Scheduling (sort ascending by END time)** always maximizes non-overlapping meetings? Because ending earliest dominates any competing optimal schedule ending later via **Greedy Exchange**: swapping out the optimal first meeting for the earliest-ending choice keeps all remaining downstream slots open!
- **Duplicate-Free Backtracking Without Slow Leaf Hashing**: In `Subsets II` / `Combination Sum II` with duplicates (`[1, 2, 2]`), sort upfront (`nums.sort()`) and skip adjacent identical siblings at the exact same recursion depth (`if i > start and nums[i] == nums[i - 1]: continue`), popping mutable `path` lists symmetrically after returning (`path.append(...); dfs(...); path.pop()`).
- **O(1) Constraint Pruning (`N-Queens`)**: Maintain three tiny integer sets: occupied columns `{c}`, main diagonals `{r - c}` (constant slope diff!), and anti-diagonals `{r + c}` (constant sum!), testing queen attacks in **`O(1)`** instead of scanning boards in `O(N)`.

```python
import bisect

def knapsack_01_1d(weights: list[int], values: list[int], capacity: int) -> int:
    dp = [0] * (capacity + 1)
    for w, val in zip(weights, values):
        for cap in range(capacity, w - 1, -1):  # Strictly backward -> at most 1 copy each!
            dp[cap] = max(dp[cap], val + dp[cap - w])
    return dp[capacity]

def circular_max_subarray(nums: list[int]) -> int:
    cur_max = cur_min = 0
    best_max, best_min = nums[0], nums[0]
    total = 0
    for x in nums:
        cur_max = max(x, cur_max + x)
        best_max = max(best_max, cur_max)
        cur_min = min(x, cur_min + x)
        best_min = min(best_min, cur_min)
        total += x
    return max(best_max, total - best_min) if best_max > 0 else best_max

def z_algorithm_search(text: str, pattern: str) -> list[int]:
    s = f"{pattern}${text}"
    n = len(s)
    z = [0] * n
    l = r = 0
    for i in range(1, n):
        if i <= r:
            z[i] = min(r - i + 1, z[i - l])
        while i + z[i] < n and s[z[i]] == s[i + z[i]]:
            z[i] += 1
        if i + z[i] - 1 > r:
            l, r = i, i + z[i] - 1
    m = len(pattern)
    return [i - m - 1 for i in range(m + 1, n) if z[i] == m]

def max_non_overlapping_intervals(intervals: list[tuple[int, int]]) -> int:
    count, last_end = 0, float("-inf")
    for s, e in sorted(intervals, key=lambda iv: iv[1]):  # Greedy sort by END time!
        if s >= last_end:
            count += 1
            last_end = e
    return count

print("0/1 Knapsack:", knapsack_01_1d([2, 3, 4], [4, 5, 7], 5))             # 9 (2+3)
print("Circular max [-3, -2, -3]:", circular_max_subarray([-3, -2, -3]))    # -2 (all-neg guard!)
print("Circular max [5, -3, 5]:", circular_max_subarray([5, -3, 5]))        # 10 (wrap!)
print("Z-algo matches:", z_algorithm_search("abababcab", "ab"))             # [0, 2, 7]
print("Max intervals:", max_non_overlapping_intervals([(1,4),(2,3),(3,5)])) # 2
```


## 5. Worked DP Walk-Throughs: Matrix Chain Order & Tree Camera / House Robber III

### Interval DP Trace: Why Span Length Ordering Prevents Missing Dependencies
Suppose multiplying four compatible matrices sized `(10x30)`, `(30x5)`, `(5x60)` takes `10*30*5 + 10*5*60 = 4,500` ops parenthesized `((A B) C)` vs `30*5*60 + 10*30*60 = 27,000` ops parenthesized `(A (B C))` — a **6x cost cliff** purely from grouping!
- State `dp[l][r]` represents minimum multiplications covering matrices `l..r`. Base `dp[i][i] = 0`.
- Transition picks split `k in [l .. r - 1]`: `dp[l][k] + dp[k + 1][r] + dims[l] * dims[k + 1] * dims[r + 1]`.
- Notice BOTH `dp[l][k]` and `dp[k+1][r]` strictly hold **smaller matrix counts** (`<= (r - l)` matrices vs `r - l + 1`)! Iterating outer span `width = 2 .. N`, left `l = 0 .. N - width`, right `r = l + width - 1` guarantees every sub-problem sits ready before any parent needs it!

### Tree DP Tuple Pattern (`House Robber III`)
Instead of re-evaluating overlapping subtrees recursively (exponential `O(2^N)`), every post-order recursive call returns a compact fixed-size pair **`(rob_this_node, skip_this_node)`**:
- `rob_here = node.val + left_skip + right_skip` (taking current node bans taking either direct child!).
- `skip_here = max(left_rob, left_skip) + max(right_rob, right_skip)` (skipping parent leaves both children independently free to pick their best choice!).
- Answer at root = `max(root_rob, root_skip)` computed in strictly **`O(V)` linear time & `O(h)` stack space**!

### Complete Problem-to-Technique Rapid Exam Router

| Signal in Problem Statement | First Data Structure / Pattern to Check | Complexity Target |
| :--- | :--- | :--- |
| "Optimal / count ways / min coins / subseq" | **Dynamic Programming** (1D rolled vs 2D vs Bitmask `N <= 18`) | `O(N*W)` / `O(M*N)` |
| "Subarray sum >= K (with negatives!)" | **Monotonic Deque over Prefix Sums** (`negative numbers break sliding window!`) | `O(n)` |
| "Match multi-pattern / substring linear" | **KMP (`pi`), Z-Algorithm (`P$T`), Trie / Aho-Corasick** | `O(n + m)` |
| "Max non-overlapping / intervals" | **Sort by END (or START) + Greedy / Min-Heap** | `O(n log n)` |
| "Smallest possible max capacity (`X`)" | **Monotonic Binary Search on Answer Space** | `O(n log Range)` |
