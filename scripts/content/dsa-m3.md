## 1. Converging Opposite-End Two Pointers & Proof of Elimination

Suppose a sorted array holds candidate prices `[2, 5, 8, 12, 19, 25]` and you need any pair summing to `20`. Checking all `(i, j)` pairs inspects `O(n^2)` combinations. Placing `left = 0` at the smallest value and `right = len(nums) - 1` at the largest solves it in a single **`O(n)` pass and strictly `O(1)` space**:
- Evaluate `cur_sum = nums[left] + nums[right]`.
- **Why Moving `left += 1` When `cur_sum < target` Never Misses a Valid Pair**: Because `nums[right]` is already the **largest upper partner remaining active**! Pairing `nums[left]` with any index `k < right` yields `nums[left] + nums[k] <= nums[left] + nums[right] < target`. Therefore `nums[left]` can NEVER sum to `target` with any active element `[left + 1 .. right]`, proving `left += 1` safely eliminates an entire row/column in one step!
- Symmetrically, when `cur_sum > target`, `nums[right]` paired with the smallest remaining `nums[left]` already exceeds `target`, so `right -= 1` safely discards `right`!

### Two Extensions Every Exam Tests
1. **3-Sum & Duplicate Pruning**: Sort input `nums` (`O(n log n)`), fix anchor `i`, skip adjacent equal anchors (`if i > 0 and nums[i] == nums[i-1]: continue`), run converging `(left, right)` on `[i+1 .. n-1]`, and skip equal duplicates right after matches cleanly in `O(n^2)`.
2. **Container With Most Water**: Width `(right - left)` shrinks monotonically on every move; water trapped is `min(h[left], h[right]) * (right - left)`. Moving the *taller* wall inward can NEVER raise the bottleneck `min(...)` while shrinking width strictly reduces area — therefore **ALWAYS step inward from the shorter wall** (`if h[left] < h[right]: left += 1 else: right -= 1`)!
3. **Trapping Rain Water in `O(1)` Space**: Track running `left_max` and `right_max`. Whichever side has `left_max < right_max` immediately commits trapped column water `left_max - h[left]` because the guaranteed taller right wall prevents rightward spill!

## 2. Same-Direction Compaction & Sliding Window Invariants

When processing contiguous subarrays or substrings, **Sliding Windows** keep running state incremental instead of recomputing sums/maps from scratch per index.

| Window Variant | Size Constraint | Window Expansion (`right`) | Window Shrink (`left`) | Where Answer Updates + Watch-Out Bug! |
| :--- | :--- | :--- | :--- | :--- |
| **Fixed Window Size `k`** | Exactly `k` | Add `nums[r]` | Subtract outgoing `nums[r - k]` when `r >= k` | Initialize `best = cur_sum` on first `k` elements (NEVER `best = 0` when negatives exist!) |
| **Longest Valid Substring/Subarray** | Dynamic max valid | Include `nums[r]` into window state | **`while not is_valid():`** drop `nums[l]`, `l += 1` | Update **`best = max(best, r - l + 1)` AFTER** the shrink loop guarantees validity! |
| **Shortest Valid Covering Window** | Dynamic min valid | Expand `r` adding counts | **`while is_valid():`** capture **`min` BEFORE** shrinking `l += 1`! | Capture answer *inside* the `while valid` shrink loop before breaking validity! |

### Step-by-Step Trace: Why `l = max(l, last[ch] + 1)` Prevents Backward Left-Pointer Bugs
On `"abba"`, maintain `last: dict[str, int]` holding each char's most recent index:
- `r = 0 ('a')`: `last = {'a': 0}`, valid span `[0..0]` (`len = 1`).
- `r = 1 ('b')`: `last = {'a': 0, 'b': 1}`, valid span `[0..1]` (`len = 2`).
- `r = 2 ('b')`: `'b'` already sits at `1 >= l (0)` -> conflict! Advance `l = max(0, 1 + 1) = 2`. Update `last['b'] = 2`, span `[2..2]`.
- `r = 3 ('a')`: Lookup gives `last['a'] = 0`. Notice index `0` lies strictly **OUTSIDE** active window `[2..3]`! If you omitted `max(l, ...)` and blindly set `l = 0 + 1 = 1`, left wall would jump **BACKWARD** over duplicate `'b'`s at `[1, 2]` returning wrong length `3`!! **Guarding `l = max(l, last[ch] + 1)`** keeps left boundary strictly monotonic non-decreasing!

## 3. Bulletproof Binary Search & Boundary Elimination Proofs

Almost every binary search failure stems from subtle midpoint arithmetic, ambiguous inclusivity bounds `[lo, hi]` vs `[lo, hi)`, or `lo = mid` infinite loops:

### Three Rules For Zero-Bug Binary Search
1. **Overflow-Safe Midpoint Formula**: In typed 32-bit languages (`C++`, `Java`, `Rust`), writing `(lo + hi) / 2` overflows signed `int` (`> 2^31 - 1`) once array ranges surpass 1.1 billion elements! Always compute **`mid = lo + (hi - lo) // 2`**.
2. **Preventing Length-2 `[0, 1]` Infinite Loops**: Notice `mid = 0 + (1 - 0) // 2` rounds floor to **`0 == lo`**! Any branch executing `lo = mid` alongside floor `mid` freezes `[0, 1]` forever! Choose ONE of two rock-solid templates cleanly:
   - **Template 1 (Half-Open `[lo, hi)` `lower_bound` / `upper_bound`)**: Initialize `lo = 0, hi = len(nums)`. Condition `while lo < hi:`. Shrink ONLY via **`hi = mid`** or **`lo = mid + 1`**. Both branches shrink interval width (`mid < hi` always when `lo < hi`, and `mid + 1 > lo`!). At loop end, `lo == hi` sits precisely on the first element matching predicate (or `len(nums)` if none).
   - **Template 2 (`while lo <= hi` + Explicit `ans` Candidate)**: Record `ans = mid` inside the feasible branch and step strictly past `mid` via **`hi = mid - 1`** (when searching smallest valid) or **`lo = mid + 1`** (when searching largest valid). Because `mid` is strictly excluded on both updates, **termination in `<= ceil(log2 n)` steps is unconditionally guaranteed**!
3. **Floating-Point Binary Search Precision Bug**: When solving continuous values (`sqrt(x)` or maximum cable cut within `1e-9`), writing `while hi - lo > 1e-12:` can spin infinitely when IEEE-754 float granularity (`ULP`) exceeds `1e-12` at large magnitudes! Simply execute a **fixed loop `for _ in range(80):`** — 80 halvings shrink any physical scale by `2^-80 < 10^-24` deterministically with zero float-hang risk!

## 4. Searching Rotated Sorted Arrays & Binary Search on Answer Space

### Search in Rotated Sorted Array (`[4, 5, 6, 7, 0, 1, 2]`)
When an ascending array with distinct elements rotates at an arbitrary pivot, bisecting `[lo..hi]` at `mid` preserves a crucial invariant: **AT LEAST ONE HALF (`[lo..mid]` OR `[mid..hi]`) MUST BE STRICTLY SORTED!**
- Check `nums[lo] <= nums[mid]`:
  - **True -> left half `[lo..mid]` is purely sorted ascending**! Test strictly `if nums[lo] <= target < nums[mid]: hi = mid - 1` else `lo = mid + 1`.
  - **False -> right half `[mid..hi]` is guaranteed sorted ascending**! Test `if nums[mid] < target <= nums[hi]: lo = mid + 1` else `hi = mid - 1`.
- *(Warning: if duplicate values can exist `[1, 0, 1, 1, 1]` where `nums[lo] == nums[mid] == nums[hi]`, fall back `lo += 1; hi -= 1` yielding average `O(log n)` and worst `O(n)`.)*

### Parametric Binary Search ("Binary Search on Answer")
Suppose problem asks: *"Minimize truck capacity `cap` to deliver packages `weights` within `D` sequential days"* or *"Koko Eating Bananas speed `k`"*.
Notice **`can_finish(cap)` is Monotonic**: if capacity `cap` works, EVERY capacity `cap + 1, cap + 2, ...` ALSO finishes within `<= D` days (`False, False, ..., True, True`)! Searching sorted candidate space **`[max(weights) .. sum(weights)]`** requires only ~`30` calls to greedy `O(n)` feasibility -> solving seemingly complex allocation optimizations cleanly in **`O(n log Sum)`**!

```python
import bisect

def min_window_substring(s: str, target: str) -> str:
    if not s or not target:
        return ""
    need: dict[str, int] = {}
    for ch in target:
        need[ch] = need.get(ch, 0) + 1
    missing = len(need)
    win: dict[str, int] = {}
    left = 0
    best = (float("inf"), 0, 0)  # (len, start, end)

    for right, ch in enumerate(s):
        win[ch] = win.get(ch, 0) + 1
        if ch in need and win[ch] == need[ch]:
            missing -= 1
        while missing == 0:
            if right - left + 1 < best[0]:
                best = (right - left + 1, left, right + 1)
            out_ch = s[left]
            win[out_ch] -= 1
            if out_ch in need and win[out_ch] < need[out_ch]:
                missing += 1
            left += 1
    return "" if best[0] == float("inf") else s[best[1] : best[2]]

def binary_search_first_ge(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums)  # [lo, hi) invariant: matches bisect.bisect_left!
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] >= target:
            hi = mid
        else:
            lo = mid + 1
    return lo

def sqrt_80_iters(x: float) -> float:
    lo, hi = 0.0, max(1.0, x)
    for _ in range(80):  # Halves range by 2^-80 deterministically without ULP hangs!
        mid = (lo + hi) * 0.5
        if mid * mid <= x:
            lo = mid
        else:
            hi = mid
    return lo

print("Min window:", min_window_substring("ADOBECODEBANC", "ABC"))           # "BANC"
print("First >= 5:", binary_search_first_ge([1, 3, 5, 5, 8], 5), bisect.bisect_left([1, 3, 5, 5, 8], 5))
print("Sqrt(2) ~", f"{sqrt_80_iters(2.0):.9f}")
```
