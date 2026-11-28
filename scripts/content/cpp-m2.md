## 1. Cache-Aware Container Taxonomy, Memory Layouts & Invalidation Hazards

Algorithmic Big-O ignores CPU memory hierarchy realities: walking scattered heap nodes in `std::list` stalls hardware cache lines 20x slower than linearly streaming contiguous **`std::vector`** memory even when sizes are moderate (`< 100,000` elements)!

| STL Container | Internal Structure | Search / Insert | Pointer & Ref Validity on Insert | Iterator Validity on Realloc/Insert | Essential Rules & Traps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`std::vector<T>`** | Contiguous slab `(begin, end, cap_end)` (24B) | Index `O(1)`; middle shift `O(n)` | **ALL pointers/refs invalidate on capacity grow!** | **ALL iterators invalidate on grow!** | Default choice! Call **`.reserve(n)`** upfront (**note `.resize(n)` constructs elements changing `size()`!**). Use Swap-and-Pop for `O(1)` unordered delete! |
| **`std::array<T, N>`** | Fixed inline array (zero heap alloc!) | Index `O(1)` | Fixed | Fixed | Replaces decaying C arrays `T buf[N]`; preserves `.size()` cleanly across functions! |
| **`std::deque<T>`** | Array of segmented heap chunks | Ends `O(1)`; index `O(1)` | **Survives `push_back` / `push_front`!** | **Iterators invalidate on ends growth!** | Use when reference stability matters on FIFO growth |
| **`std::map` / `std::set`** | Red-Black balanced tree nodes | Guaranteed `O(log n)` | **Pointers & Iterators STAY VALID!** | **Zero invalidation on insert!** | Slow node allocation; enable **transparent comparator `std::less<>`** so `.find(string_view)` makes zero temp `std::string` allocations! |
| **`std::unordered_map`** | Open/chained hash buckets | Expected `O(1)` / worst `O(n)` | **Pointers & Refs STAY VALID across rehash!** | Iterators invalidate on rehash | **Read with `.find()` / C++20 `.contains()` — NEVER `map[k]`!** Prefer `.try_emplace()` over `.emplace()`! |

### Four Classic STL Bugs That Crash Production C++ Binaries
1. **Dangling References Into Reallocated `vector`**: `const auto& x = v[0]; v.push_back(99); use(x);` hits immediate Use-After-Free if capacity grows! Calling `v.reserve(...)` upfront or keeping index integers eliminates invalidation.
2. **Legacy `std::vector<bool>` Bit-Proxy Trap**: `std::vector<bool>` packs bits into bytes returning temporary proxy objects rather than true `bool&` references! `&flags[0]` fails compilation and adjacent bits inside the same byte suffer multi-threaded data races! Use `std::vector<uint8_t>` instead.
3. **Modifying `std::map` on Read (`if (counts[k] > 0)`)**: `operator[]` inserts a zero entry whenever `k` is absent! Probe cleanly with `.find()`, `.contains()` (C++20), or `.try_emplace()` (avoiding redundant temporary moves on collision!).
4. **Loop Erasing & `std::unique` Precondition Traps**:
   - Calling `v.erase(it)` inside `for (auto it = v.begin(); it != v.end(); ++it)` corrupts skipped/invalidated iterators; write C++20 **`std::erase(v, val)` / `std::erase_if(v, pred)`** (`O(n)` single pass)!
   - Calling `std::unique` removes ONLY **adjacent** duplicates and leaves trailing garbage elements until paired with `std::sort` + `.erase(new_end, v.end())`!

## 2. STL Algorithms, Strict Weak Ordering & ADL Two-Step Swap

- **Strict Weak Ordering Invariant (`comp(x, x) == false`)**: Passing **`<=` or `>=`** (`return a <= b;`) into `std::sort` or `std::map` violates irreflexivity, sending IntroSort partition scans straight out of heap bounds into segfaults! Comparators MUST behave like strict `<`: return `false` unconditionally whenever equal!
- **Sorted Range Math (`lower_bound` / `upper_bound` / `equal_range`)**: On sorted arrays, `lower_bound` yields first `>= x`, `upper_bound` yields first `> x` (`O(log n)`!). Always check **`it != v.end()`** before dereferencing `*it`!
- **ADL Idiom (`using std::swap; swap(a, b);`)**: Writing unqualified `using std::swap; swap(a, b);` inside generic algorithms allows optimized Argument-Dependent Lookup `swap` overloads inside custom types' namespaces to run before `std::swap`.

## 3. Templates, C++17 `if constexpr`, Concepts & C++20 Ranges Borrowing Safety

Templates expand strictly **at compile time per deduced type** (so definitions usually belong directly in `.hpp` headers unless explicitly instantiated!). Modern C++ eliminates unreadable multi-page template error walls:

1. **C++17 `if constexpr` & Fold Expressions**: Evaluates compile-time conditions (`if constexpr (std::is_integral_v<T>)`) **discarding the untaken branch completely from type-checking**, while `(args + ...)` folds arbitrary parameter packs without verbose head/tail recursion!
2. **C++20 Concepts (`template<std::integral T>` / `requires`)**: Check type requirements cleanly *before* instantiating bodies, producing readable compiler diagnostics and concise concept overloading!
3. **`constexpr` vs `consteval` (C++20)**: `constexpr` functions can run at compile-time OR runtime; `consteval` functions *guarantee* pure compile-time constant evaluation!
4. **C++20 Ranges (`std::ranges::sort`, `views::filter`, Borrowing Safety!)**:
   - **Member Projections**: Write **`std::ranges::sort(users, {}, &User::score)`** eliminating verbose lambda comparators cleanly while keeping strict weak ordering!
   - **Dangling Guard**: Passing an expiring temporary vector `std::ranges::find(build_vec(), 42)` returns compile-safe **`std::ranges::dangling`** preventing classic STL dead-iterator dereferences at compile time!
   - **Zero-Allocation Lazy Pipelines (`views::filter | views::transform | views::take`)**: Evaluate items lazily element-by-element without allocating intermediate `std::vector` copies, while remembering pre-C++23 temporary range-for lifetime rules!
5. **Vocabulary Types & Template Callables on Hot Paths**: Replace magic `-1` sentinels cleanly via **`std::optional<T>`** and `std::variant` + **`std::visit(overloaded{...}, v)`**; pass **`std::span<const T>`** cleanly over containers; and pass template `Fn&&` (`std::invocable`) instead of type-erased `std::function` inside tight inner numeric loops so compilers inline seamlessly!

```cpp
#include <algorithm>
#include <concepts>
#include <iostream>
#include <ranges>
#include <span>
#include <string>
#include <vector>

struct TaskMetric {
    std::string name;
    int ms{};
};

template <std::integral T>
constexpr T safe_abs_diff(T a, T b) noexcept {
    return a > b ? (a - b) : (b - a);
}

int count_closed_range(std::span<const int> sorted_xs, int lo, int hi) {
    auto it_lo = std::lower_bound(sorted_xs.begin(), sorted_xs.end(), lo);
    auto it_hi = std::upper_bound(sorted_xs.begin(), sorted_xs.end(), hi);
    return static_cast<int>(it_hi - it_lo);
}

int main() {
    std::vector<TaskMetric> tasks{{"link", 42}, {"parse", 12}, {"emit", 28}};
    // Projection eliminates boilerplate comparator lambda safely cleanly!
    std::ranges::sort(tasks, {}, &TaskMetric::ms);
    for (const auto& [name, ms] : tasks | std::views::take(2)) {
        std::cout << name << "=" << ms << "ms ";
    }
    std::vector<int> scores{10, 20, 20, 35, 50};
    std::cout << "\nCount [20..35]: " << count_closed_range(scores, 20, 35)
              << " | diff=" << safe_abs_diff(12, 30) << "\n";
    return 0;
}
```


### Associative Lookup Mastery: Choosing Containers & Zero-Alloc String Searches
When benchmarking real C++ maps across 1M requests, choosing between ordered RB-Tree `std::map` (`O(log n)` per hop + scattered cache misses) vs hashed `std::unordered_map` (`O(1)` expected, yet separate node chaining allocates per entry!) vs **sorted `std::vector<std::pair<K, V>>` + `std::lower_bound`** reveals clean hardware intuition:
1. **Read-Mostly Static Lookup Tables (`< 100k` entries)**: A sorted flat `std::vector<Entry>` binary searched with `lower_bound` packs entries cleanly into sequential CPU cache lines, frequently beating node-based `std::map` and `std::unordered_map` in latency AND slashing memory overhead 3x!
2. **Custom Struct Keys Inside `std::unordered_map`**: Always guarantee invariant **`if KeyEqual(a, b) == true => Hash(a) == Hash(b)`**, combining hashes safely rather than naive symmetric XOR `h(a) ^ h(b)` (which collides all swapped coordinates `(1, 2)` and `(2, 1)` into bucket collisions!).
3. **Zero-Alloc `string_view` Map Probing**: Enable transparent lookup via **`std::unordered_map<std::string, int, StringHash, std::equal_to<>>`** (C++20!) or `std::map<std::string, int, std::less<>>` so `.find("literal")` / `.contains(sv)` NEVER allocates heap `std::string` keys cleanly!
4. **Prevent Unnecessary Construction With `.try_emplace()`**: Use `map.try_emplace(key, args...)` rather than `map.emplace(...)` when moving expensive value handles like `std::unique_ptr` so duplicate keys leave arguments completely untouched!


### Worked Ranges & Iterators Checklist: Avoiding Pre-C++23 View Dangling Traps
When composing C++20 range adaptors (`std::views::filter` | `std::views::transform`), keep two safety rules sharp:
1. Never store intermediate range objects caching lazy begin iterators (`views::filter` caches `begin()` lazily in constant amortized time — avoid mutating filtered values *during* lazy iteration or copying `const` range views recklessly!).
2. In C++20, passing temporary chained containers straight into range-based for (`for (int x : make_vec() | std::views::reverse)`) **dangles the temporary `std::vector`** cleanly unless captured in a named local `auto v = make_vec();` first (fixed cleanly only in C++23 lifetime-extension changes!). Keep temporary containers alive in named `const auto` locals cleanly across range loops!
