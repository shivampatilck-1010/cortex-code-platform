## 1. Storage Durations, Deterministic Lifetimes & No-Overhead Borrowing

C++ manages hardware memory deterministically with zero background Garbage Collector pauses. Every value resides in one of three core storage durations — mastering ownership lifetime boundaries prevents almost every segfault or memory corruption vulnerability:

1. **Automatic (Stack) Storage Duration**: Local objects advance the CPU stack pointer in constant `O(1)` time. Upon leaving the enclosing block `}` (via normal return OR thrown stack-unwinding exception), destructors fire deterministically in **strict reverse declaration order (LIFO)**. Returning `const T&`, `T*`, or `std::string_view` pointing into an automatic local triggers **Use-After-Return Undefined Behavior**! Return objects like `std::vector` or `std::string` **by value**, relying on guaranteed C++17 Copy Elision (PRVO/NRVO) or `noexcept` moves!
2. **Dynamic (Heap / Free Store) Duration**: Variable-sized runtime objects (`std::vector`, `std::string`, `std::make_unique<T>`) live on heap arenas yet MUST stay wrapped inside stack-scoped **RAII owners** rather than naked `new`/`delete` calls.
3. **Static Storage Duration**: Globals and `static` locals persist until program termination. **Cross-TU Static Initialization Order Fiasco**: Dynamic globals living in separate `.cpp` files initialize in **unspecified order** across files — accessing another TU's dynamic global during startup reads zeroed/uninitialized memory! Fix permanently via **C++20 `constinit`** OR **function-local `static` (Myers Singleton)** (`Config& get() { static Config c; return c; }`, guaranteed thread-safe initialization since C++11!).

### Clean Parameter Passing Taxonomy (`CppCoreGuidelines F.call`)

| Type Passing Pattern | Runtime Cost | Null Possible? | Ownership & Intent |
| :--- | :--- | :--- | :--- |
| `int`, `double`, `std::string_view`, `std::span<const T>` | Enters straight in **CPU registers** (<= 16B) | Use `std::optional` if absent | Pass cheap primitives and non-owning views **by value**! |
| **`const std::vector<T>&`** / **`const Obj&`** | **0 copies** (8B address ref) | No (`references non-null`) | Borrow large read-only containers/structs safely |
| `std::vector<T>&` / **Prefer Multiple Return Struct!** | Zero copy | No | Mutating caller buffer in place; prefer returning a small struct `[lo, hi]` cleanly (`F.20`)! |
| **`std::unique_ptr<T>` (by value)** | Pointer transfer only | Nullable | **Ownership sink**: caller transfers ownership explicitly via `std::move` |

### Dangling Non-Owning Views: `std::string_view` & `const char*` Traps
`std::string_view` stores purely `(const char* ptr, size_t len)` (16 bytes on 64-bit). Because it allocates **ZERO heap memory** on C string literals (`parse("ok")`), it beats `const std::string&` cleanly — **YET watch two sharp edges**:
1. Assigning `std::string_view sv = make_temp_string();` destroys the temporary `std::string` right at the semicolon -> `sv` now dangles into freed stack/heap!
2. Slicing `sv.substr(0, 3)` does **NOT** guarantee `sv.data()[3] == '\0'`! Passing `sv.data()` into legacy C functions (`printf("%s")`, `fopen`) causes **Buffer Over-Read UB**! Convert back to `std::string` whenever null-terminated `const char*` C APIs are called.

## 2. Undefined Behavior, Signed Overflow & C++ Integer Promotion Traps

Notice carefully: **Undefined Behavior (UB)** does NOT mean *"returns random garbage"*. In optimizing C++ compilers (`GCC`, `Clang`, `MSVC`), compilers **legally assume UB never happens cleanly** — deleting entire null-pointer guards, removing overflow boundary checks (`if (x + 1 < x)` deleted cleanly!), or optimizing infinite UB loops out completely!

### Five Silent Arithmetic & Systems Bugs on Exams and Code Reviews
1. **Signed Overflow Is Strictly UB (`INT_MAX + 1`)**: Summing large arrays in 32-bit `int` overflows `2,147,483,647` silently into UB! Promote early operands cleanly to **`int64_t`** (`std::accumulate(xs.begin(), xs.end(), 0LL)` — note **`0LL`**, because literal `0` deduces 32-bit signed `int`!).
2. **Unsigned `size_t` Empty-Container Wraparound**: In `for (size_t i = 0; i < vec.size() - 1; ++i)`, an empty `vec` computes `0ULL - 1ULL = SIZE_MAX (~1.84 * 10^19)` iterating right out of heap bounds! Always write `i + 1 < vec.size()`, guard `if (vec.size() < 2)`, OR use C++20 signed length **`std::ssize(vec)`**!
3. **Mixed Signed-Unsigned Comparisons (`-1 < vec.size()`)**: Usual arithmetic conversions silently cast signed `-1` into huge unsigned `SIZE_MAX`, evaluating `-1 < 5u` as **`FALSE`**!! Use C++20 **`std::cmp_less(signed_x, unsigned_y)`** (`<utility>`)!
4. **Narrow Integer Promotion (`uint8_t` -> signed `int`)**: Sub-`int` unsigned bytes (`uint8_t`, `uint16_t`) promote automatically to **signed `int`** before bitwise/arithmetic operators evaluate (`uint8_t(1) << 31` triggers UB; `~uint8_t(0)` becomes `-1`!).
5. **Seeding Maximum Trackers to `0` & Uninitialized Locals**: Initializing `long long best = 0;` miscomputes all-negative arrays `[-10, -4, -9]`, while `int uninit;` leaves indeterminate stack garbage (triggers UB on read!). Always initialize scalars via uniform brace syntax **`int count{0};`**, catching narrowing conversions (`int x{3.14};` rejected!) at compile time!

## 3. Struct Memory Alignment, Type Punning (`std::bit_cast`), Headers & ODR

C++ guarantees members inside a struct initialize/pack in exact source declaration order without compiler reordering:
- Ordering `struct Bad { char flag; double ts; char code; };` forces padding bytes placing `double ts` at 8-byte alignment: **`sizeof(Bad) == 24` bytes!**
- Packing largest-alignment fields first (`double ts; char flag; char code;`) collapses padding cleanly down to **`16` bytes — cutting memory footprints 33% effortlessly across arrays of millions!**
- **Strict Aliasing & `std::bit_cast<uint32_t>(float_val)` (C++20)**: Reinterpreting raw bytes through `*reinterpret_cast<uint32_t*>(&f)` triggers **Strict Aliasing UB**! Always use zero-cost standard **`std::bit_cast`** (or `std::memcpy`)!
- **Headers & The One Definition Rule (`ODR`)**: Placing non-inline functions (`int add(int a, int b) { ... }`) directly inside `.hpp` included by two `.cpp` files fails linking (`multiple definition of add`)! Define implementations inside `.cpp`, mark header utilities **`inline`** / **`inline constexpr`**, **NEVER write `using namespace std;` inside headers**, and hide file-private helpers in `.cpp` using **anonymous `namespace { ... }`**!
- **Mandatory Local Hygiene Flags**: Compile EVERY project and exam exercise with **`-std=c++20 -Wall -Wextra -Wpedantic -Werror -fsanitize=address,undefined`**, catching leaks, dangling stack refs, bounds slips, and signed UB instantaneously!

```cpp
#include <algorithm>
#include <bit>
#include <cstdint>
#include <iostream>
#include <span>
#include <utility>
#include <vector>

struct CompactTelemetry {
    int64_t timestamp_ns{};  // 8-byte aligned FIRST -> eliminates internal padding gaps!
    uint32_t device_id{};
    uint8_t status{};
    bool ok{true};
};
static_assert(sizeof(CompactTelemetry) == 16, "Keep compact cache-aligned layout!");

std::vector<int64_t> running_prefix_max(std::span<const int64_t> xs) {
    if (xs.empty()) return {};
    std::vector<int64_t> out;
    out.reserve(xs.size());
    int64_t cur = xs[0];  // Never seed to 0 when negatives exist!
    for (int64_t v : xs) {
        cur = std::max(cur, v);
        out.push_back(cur);
    }
    return out;
}

int main() {
    std::vector<int64_t> readings{-9000000000LL, -4000000000LL, -7500000000LL};
    for (auto v : running_prefix_max(readings)) {
        std::cout << v << " ";
    }
    int neg = -1;
    std::cout << "\nsafe_cmp(-1 < size=3): " << std::cmp_less(neg, readings.size());
    std::cout << " | IEEE bits(1.0f)=0x" << std::hex << std::bit_cast<uint32_t>(1.0f) << "\n";
    return 0;
}
```


### Complete Memory & Compile Diagnostics Matrix for Systems Engineers

| Diagnostic Tool / Compiler Flag | Compile Flag | Classes of Silent UB / Bugs Caught Immediately |
| :--- | :--- | :--- |
| **Strict Warning Discipline** | `-Wall -Wextra -Wpedantic -Wconversion -Werror` | Uninitialized vars, `-Wreorder` initializer mismatches, signed/unsigned compares, missing returns, narrowing |
| **AddressSanitizer (`ASan`)** | `-fsanitize=address` | Heap buffer overflows, Stack/Heap **Use-After-Free**, Double-Free, Dangling stack return refs, Leaks (`LSan`) |
| **UndefinedBehaviorSanitizer (`UBSan`)** | `-fsanitize=undefined` | **Signed integer overflow**, misaligned dereferences, shift overflows (`<< 32`), null-pointer dereferences, bool invalid bits |
| **ThreadSanitizer (`TSan`)** | `-fsanitize=thread` | Cross-thread unsynchronized **Data Races** (distinct from single-process ASan!), lock-order inversions! |

*(Reminder: Never ship debug sanitizer instrumentation in latency-critical release artifacts, and never combine `-fsanitize=address` with `-fsanitize=thread` in the same link target — run separate CI presets!)*


### Worked Alignment Trace: Padding Waste Inside Hot Telemetry Arrays
Compute memory saved when shrinking `struct RawEvent` from `24` bytes (`char ok; int64_t ts; char tier;`) to **`16` bytes** (`int64_t ts; char ok; char tier;`) across a `10,000,000`-element contiguous `std::vector<RawEvent>`:
- Unpacked layout allocates **`240 MB`**, cramming `2.67` objects per 64-byte CPU cache line (and frequently **straddling events across cache-line splits**!).
- Sorted-by-alignment layout allocates strictly **`160 MB`** (`80 MB` DRAM saved cleanly for zero logic change!) and packs **exact `4` events per 64-byte L1 cache line** cleanly with zero split-line penalties! Remember C++ explicitly guarantees struct fields stay ordered strictly by declaration (`cannot reorder behind your back`) — always verify hot structs with `static_assert(sizeof(T) == expected)`!
