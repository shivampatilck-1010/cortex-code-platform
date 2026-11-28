## 1. Solving Recurrences: Recursion Trees & the Master Theorem

Divide-and-Conquer algorithms split a problem of size `n` into `a >= 1` smaller recursive subproblems of size `n / b` (`b > 1`), plus local partitioning/merging work `f(n)`:
**`T(n) = a * T(n / b) + f(n)`**

Drawing the recursion tree reveals total cost intuitively across every depth `d = 0 .. log_b(n)`:
- At level `d`, there are **`a^d`** subproblems each of size **`n / b^d`**, doing total work **`a^d * f(n / b^d)`**.
- At the leaves (`d = log_b n`), there are **`a^(log_b n) = n^(log_b a)`** unit subproblems (`Theta(n^(log_b a))`).

Comparing whether work concentrates at the **leaves** (`n^(log_b a)`), spreads evenly across **all levels**, or concentrates at the **root** (`f(n)`) produces the **Three Cases of the Master Theorem**:

| Case | Mathematical Condition | Closed Form | Classic Example |
| :--- | :--- | :--- | :--- |
| **Case 1 (Leaves Dominate)** | `f(n) = O(n^(log_b a - eps))` for some `eps > 0` | **`Theta(n^(log_b a))`** | `T(n) = 4T(n/2) + n`: `n^(log_2 4) = n^2` beats `n` -> **`Theta(n^2)`** |
| **Case 2 (Equal Work / Tier)** | `f(n) = Theta(n^(log_b a) * log^k n)` (`k >= 0`) | **`Theta(n^(log_b a) * log^(k+1) n)`** | Merge Sort: `2T(n/2) + n` -> **`Theta(n log n)`**; `2T(n/2) + n log n` -> **`Theta(n log^2 n)`** |
| **Case 3 (Root Dominates)** | `f(n) = Omega(n^(log_b a + eps))` & `a*f(n/b) <= c*f(n)` | **`Theta(f(n))`** | `T(n) = 2T(n/2) + n^2` -> **`Theta(n^2)`** |

### Two Non-Master Recurrences Frequent on University Exams
1. **Linear Subtractive Recurrence**: `T(n) = T(n - 1) + n` sums `n + (n-1) + ... + 1 = Theta(n^2)` (lopsided worst-case Quicksort pivot splits!).
2. **Double Subtractive Branching**: `T(n) = T(n-1) + T(n-2) + 1` expands an exponential tree of height `n` -> **`Theta(phi^n)`** (`phi = 1.618...`) unless memoized or tabulated down to `O(n)`!
3. **Sub-Polynomial Gap (`T(n) = 2T(n/2) + n / log n`)**: Neither polynomially smaller nor `log^k n` larger -> summing tree tiers `n * sum(1 / (log n - i)) = Theta(n log log n)`!

## 2. Amortized Analysis: Potential & Aggregate Proofs

An expensive resize happening rarely does NOT make operations expensive per call on average **over ALL worst-case inputs**! Unlike average-case probabilistic runtime (which assumes random input distributions), **Amortized Complexity guarantees strict average cost over ANY adversarial sequence of operations**.

### Case Study: Dynamic Array Doubling (`list.append`) & Hysteresis Shrinking
Suppose an empty array starts at `capacity = 1` and doubles (`cap *= 2`) whenever `size == cap`:
- **Aggregate Proof Across `n` Consecutive Appends**: Doubling allocations occur at inserts `1, 2, 4, 8, ..., 2^k < n`. Total elements copied across ALL resizes combined equal `1 + 2 + 4 + ... + 2^k < 2n`, plus `n` direct element writes = **`< 3n` operations for `n` pushes -> strictly `O(1)` amortized**!
- **Potential Method (`Phi`)**: Define potential bank `Phi(D) = 2 * size - cap`. Every cheap append raises `Phi` by `+2`, saving credit in the bank; right when `size == cap`, `Phi = cap`, paying 100% of the `cap`-element copy cost cleanly!
- **Why Shrinking at `50%` Causes Ping-Pong Failure**: If you shrink `cap //= 2` as soon as `size == cap // 2`, alternating `append()` and `pop()` right at boundary `cap/2` causes `O(n)` copying on *every single operation* (`O(n^2)`!). Therefore dynamic vectors shrink **ONLY when occupancy hits `<= 25%` (`size <= cap // 4`)**, keeping a `cap / 4` buffer!

## 3. Information-Theoretic `Omega(n log n)` Lower Bound & Stability

Every general sorting algorithm comparing ONLY pairwise key order (`a <= b`) forms a **Binary Decision Tree**:
1. Internal nodes correspond to binary comparisons `a_i <= a_j`; leaves represent distinct output permutations.
2. Since `n` distinct numbers form **`n!` distinct valid permutations**, any correct comparison sort MUST hold **`>= n!` leaves**!
3. A binary tree of height `h` has at most `2^h` leaves -> **`2^h >= n!`**!
4. Taking base-2 logarithms and Stirling's bound (`n! > (n/e)^n`): **`h >= log2(n!) = Omega(n log n)`**!
No comparison sort can ever drop below `n log n` worst-case comparisons!

### Stability & Real-World CPython Timsort
An algorithm is **Stable** iff duplicate keys keep their relative input arrival order (`(90, "Ada")` before `(90, "Grace")` stays before `(90, "Grace")`).
- **Why Python Uses Timsort (`O(n)` best, `O(n log n)` worst, Strictly Stable)**: Real-world datasets contain pre-sorted ascending/descending runs! Timsort detects natural runs, sorts short chunks (`minrun` ~ 32–64) with cache-blistering **Binary Insertion Sort**, and stably merges runs with **galloping binary search** when one run repeatedly wins consecutive merges.
- Because `sorted()` is stable, chaining **multiple sort keys** (`records.sort(key=lambda r: r.name); records.sort(key=lambda r: r.score, reverse=True)`) works seamlessly without complex tuple hacks!

## 4. Merge Sort, Quicksort (Lomuto vs Hoare), Quickselect & Linear Sorts

| Sort Method | Best | Average | Worst | Aux Space | Stable? | Core Strength & Exam Trap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Merge Sort** | `O(n log n)` | `O(n log n)` | **`O(n log n)`** | `O(n)` | **Yes** | Linked lists (`O(1)` space!), inversion counting, external disk sort |
| **Quicksort** | `O(n log n)` | **`O(n log n)`** | `O(n^2)` sorted | `O(log n)` stack | **No** | Random/median-of-3 pivot stops sorted `O(n^2)`! **Hoare** > Lomuto on ties! |
| **Heapsort** | `O(n log n)` | `O(n log n)` | **`O(n log n)`** | **`O(1)`** | **No** | Zero extra heap array; poor cache locality vs Quicksort |
| **Counting Sort** | `O(n + k)` | `O(n + k)` | `O(n + k)` | `O(n + k)` | **Yes** (right-to-left!) | Linear when key range `k = O(n)` |
| **Radix Sort (LSD)** | `O(d(n+b))` | `O(d(n+b))` | `O(d(n+b))` | `O(n + b)` | **Yes** | Requires stable inner digit sort; sorts bounded 32-bit ints cleanly in 4 byte passes! |

### Subtle Quicksort Exam Bugs & Linear Quickselect
- **Lomuto vs Hoare on All-Equal Keys (`[5, 5, ..., 5]`)**: Naive Lomuto partition (`pivot = a[hi]`) returns `pivot_idx = hi`, degrading to **`O(n^2)`** even on constant identical arrays! **Hoare Partition** (`i` and `j` walk inward stopping on `>=` / `<=`) meets near `n / 2` cleanly on duplicates, OR use **3-Way Dutch National Flag Partition (`< pivot | == pivot | > pivot`)**! Notice inside Dutch Flag partitioning (`lo, mid, hi`): when swapping `nums[mid]` with `nums[hi]` (for `2`), **DO NOT increment `mid`** because the value arriving from `hi` hasn't been inspected yet!
- **Randomized Quickselect (`O(n)` Expected kth Smallest)**: Unlike Quicksort recursing into *both* halves, Quickselect recurses into **ONLY ONE half** containing target rank `k` (`n + n/2 + n/4 + ... < 2n = O(n)` expected ops)!

```python
import random

def quickselect(nums: list[int], k: int) -> int:
    """Returns k-th smallest element (0-indexed) in O(n) expected time via 3-way partition."""
    arr = nums[:]
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        pivot = arr[random.randint(lo, hi)]
        lt, i, gt = lo, lo, hi
        while i <= gt:
            if arr[i] < pivot:
                arr[lt], arr[i] = arr[i], arr[lt]
                lt += 1
                i += 1
            elif arr[i] > pivot:
                arr[i], arr[gt] = arr[gt], arr[i]
                gt -= 1  # Inspect element swapped down from gt before advancing i!
            else:
                i += 1
        if k < lt:
            hi = lt - 1
        elif k > gt:
            lo = gt + 1
        else:
            return arr[k]
    raise ValueError("k out of bounds")

def merge_intervals(intervals: list[tuple[int, int]]) -> list[tuple[int, int]]:
    if not intervals:
        return []
    pts = sorted(intervals)  # Stable Timsort ascending by (start, end)
    merged = [pts[0]]
    for s, e in pts[1:]:
        if s <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append((s, e))
    return merged

print("Quickselect 3rd smallest (idx 2):", quickselect([9, 3, 2, 7, 5, 3, 8], 2))  # 3
print("Merged intervals:", merge_intervals([(1, 4), (0, 2), (3, 5), (7, 9)]))      # [(0,5), (7,9)]
```


## 5. Worked Exam Walkthroughs: External Merge Sort & Counting Sort Stability Proof

### How Stable Counting Sort Preserves Ties via Backward Pass
Students frequently ask *why* textbook Counting Sort iterates backward over `nums` from `n - 1` down to `0` instead of forward:
Suppose records carry `(score, student_name)`: `[("Ada", 2), ("Grace", 2), ("Linus", 1)]`:
1. Frequency count gives `count = [0, 1, 2]`.
2. Prefix cumulative sum transforms `count` into **ending indices** (`count[key]` = total elements `<= key`): `count = [0, 1, 3]`.
   - Items with key `1` occupy slots `0..0` (ending index `1 - 1 = 0`).
   - Items with key `2` occupy slots `1..2` (ending index `3 - 1 = 2`, then decrements to `1`!).
3. Scanning **backward** hits `("Grace", 2)` *first*, placing `"Grace"` cleanly into the **last** key-`2` slot (`idx = 2`), decrementing `count[2]` to `2`. Next scanning `("Ada", 2)` lands at `idx = 1` **strictly BEFORE `"Grace"`**! Scanning forward would have inverted tie order!

### External Merge Sort (Sorting 100 GB Logs With 2 GB RAM)
When datasets exceed main RAM cleanly, comparison speed takes a back seat to **Sequential vs Random Disk I/O**:
1. **Run Generation Phase**: Stream `2 GB` chunks into RAM, sort with cache-fast Quicksort/Timsort, and write 50 sorted temporary run files to SSD.
2. **K-Way Heap Merge Phase**: Allocate a tiny buffer per run file (~32 MB each) and pull heads across all 50 streams using an in-memory **Min-Heap of size `K = 50`**, streaming outputs cleanly into the final sorted 100 GB file in strictly **`O(N log K)`** comparisons and one sequential read + write disk pass!
