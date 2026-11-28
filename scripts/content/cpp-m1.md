## 1. RAII Principles, Stack Unwinding & Destructor Invariants

C programs fail constantly under error branches because manual resource cleanup pairs (`malloc`/`free`, `fopen`/`fclose`, `lock`/`unlock`) sit separated across complex control flow: a single early `return -1;` or thrown exception jumps past cleanup leaving sockets leaked or mutexes deadlocked!

**RAII (Resource Acquisition Is Initialization)** marries resource lifetimes seamlessly to stack scope lifetimes:
- Every **Constructor** establishes valid class invariants or throws cleanly.
- Every **Destructor (`~T()`)** frees owned handles deterministically upon scope exit (both normal return AND C++ stack unwinding!).
- **CRITICAL Rule on Destructors**: **Destructors MUST NEVER emit uncaught exceptions (`noexcept` implicitly)!** If an active exception is ALREADY unwinding call frames and `~T()` throws a second escaping exception, the C++ runtime immediately calls **`std::terminate()`** aborting the process! Catch/log internal teardown errors silently in `~T()`, exposing checked `.flush()` methods where callers handle I/O failures explicitly.

### Custom Zero-Overhead RAII Around C FFI Handles (`FILE*`, `sqlite3*`)
Never manage legacy C APIs using raw `close` calls when a 4-line stateless deleter makes `std::unique_ptr` manage C lifetimes at **exact `sizeof(void*)` byte overhead**:
```cpp
struct FileCloser {
    void operator()(FILE* fp) const noexcept {
        if (fp) std::fclose(fp);
    }
};
using UniqueFile = std::unique_ptr<FILE, FileCloser>;
```

## 2. Smart Pointer Taxonomy (`unique_ptr`, `shared_ptr`, `weak_ptr`) & Cycles

Modern C++ bans raw owning `new` and `delete` completely (`CppCoreGuidelines R.11`):

| Pointer Type | Ownership Semantics | Runtime Memory Overhead | Copyable? | Essential Rules & Traps |
| :--- | :--- | :--- | :--- | :--- |
| **`T&` / `T*` (Non-owning)** | Borrowed access only | **Zero** (single machine ptr) | Yes | Default for observers when caller owns lifetime (`R.smart`)! Never `delete` non-owning pointers! |
| **`std::unique_ptr<T>`** | **Exclusive sole owner** | **Zero** (`sizeof(T*)` default!) | **No** (`std::move` only) | Default owner! Construct with `std::make_unique<T>(args)`. Remember **`reset()` deletes; `.release()` leaks unless caller frees!** |
| **`std::shared_ptr<T>`** | **Shared reference-counted** | 2 pointers + atomic refcount control block! | Yes (atomic `inc/dec`) | Reserve ONLY for genuinely independent shared async/graph lifetimes (`std::make_shared<T>` merges object+block in 1 heap alloc!). |
| **`std::weak_ptr<T>`** | Non-owning weak observer | Shares control block (weak count) | Yes | Breaks **`shared_ptr` parent<->child cycles**! **ALWAYS upgrade atomically via `if (auto sp = wp.lock())` — NEVER check `!wp.expired()` first (TOCTOU race)!** |

### Array Deletion Bug & `make_unique` Exception Safety
- Pre-C++17 calls like `consume(std::unique_ptr<A>(new A), maybe_throws())` permitted compilers to evaluate `new A`, evaluate `maybe_throws()`, throw, and leak `A` permanently before `unique_ptr` constructed! Always prefer **`std::make_unique<T>(...)` / `std::make_shared<T>(...)`** — AND for dynamic C++ runtime arrays replace `new[]`/`delete[]` completely with `std::vector` (or `std::unique_ptr<T[]>` / `make_unique_for_overwrite<char[]>(N)` C++20!).

## 3. Rule of Zero, Rule of Five, Copy-and-Swap & `noexcept` Move Semantics

- **Rule of Zero (`C.20`)**: Compose domain classes strictly from standard RAII fields (`std::string`, `std::vector`, `std::unique_ptr`) and declare **ZERO custom destructors, copy operators, or move operators**. The compiler synthesizes bug-free, optimal `noexcept` operations automatically!
- **Rule of Five**: Whenever a low-level resource wrapper MUST manage a custom destructor `~Buffer()`, explicitly define or `=default`/`=delete` ALL 5 special members (`~T()`, Copy Ctor, Copy Assign, Move Ctor, Move Assign). Leaving compiler-generated shallow copy active alongside a custom destructor triggers immediate **Double-Free heap corruption**!
- **Why Moves MUST Null Pointers & Guarantee `noexcept`!**
  1. Inside custom move constructors managing raw handles, clear source pointers cleanly with **`std::exchange(other.ptr_, nullptr)`** so `~other()` frees `nullptr` safely instead of double-freeing!
  2. Mark move constructors/assignments **`noexcept`** (`static_assert(std::is_nothrow_move_constructible_v<Buffer>)`)! Whenever `std::vector` reallocates capacity, Strong Exception Safety guarantees prevent moving elements **unless moves promise `noexcept`** (`std::move_if_noexcept`) — silently falling back to **10x slower deep copies** if `noexcept` is missing!
- **Strong Exception Safety Via Copy-and-Swap (`operator=(Buffer other) noexcept`)**: Accepting `other` by value lets callers construct lvalue copies or steal rvalues *outside* before mutating `*this`; if copy construction throws, `*this` stays untouched cleanly; then `noexcept swap` commits state safely and `~other()` cleans old storage!

## 4. Value Categories, Perfect Forwarding, `vptr/vtable` & Polymorphism Hazards

Understand what `std::move` ACTUALLY does: **NOTHING executes at runtime!** `std::move(x)` simply casts `x` cleanly into an **xvalue (`T&&`)** ("expiring rvalue"), enabling move constructors to steal resources. *(Watch two classic C++ traps: moving a **`const` variable (`const std::string s; std::move(s)`) silently copies** instead of moving because stealing cannot mutate `const`; and remember **any named variable `T&& buf` IS an lvalue inside its function body** until passed forward with `std::move(buf)`!)*
- **Reference Collapsing (`T&&` Universal Forwarding)**: In generic `template<typename T> void call(T&& arg)`, lvalues deduce `T = U&` (`U& && -> U&`), whereas rvalues deduce `T = U` (`U&&`), letting **`std::forward<T>(arg)`** preserve caller value category losslessly without double moves or needless copies!
- **Polymorphic Base Class Rules**:
  1. **Declare `public: virtual ~Base() = default;`**: Deleting `Circle` via `std::unique_ptr<Shape>` without a `virtual` base destructor runs ONLY `~Shape()`, leaking `Circle` fields (`UB`)!
  2. **Avoid Object Slicing**: Passing `Circle` into `void render(Shape s)` by value slices derived fields off and overwrites `vptr` to `Shape`! Pass interfaces by **`const Base&`** or **`std::unique_ptr<Base>`**, add **`override`** onto every derived override, keep **`[[nodiscard]]`**, and **NEVER invoke `virtual` methods inside constructors or destructors** (`Base::ctor` binds to `Base`, NOT derived overrides!).
  3. **Pimpl Binary Firewall**: Declare destructor `~Owner();` in `.hpp` and define `~Owner() = default;` inside `.cpp` where forward-declared `struct Impl;` is complete!

```cpp
#include <cstdint>
#include <iostream>
#include <memory>
#include <type_traits>
#include <utility>

class OwnedByteBuffer {
    uint8_t* data_{nullptr};
    size_t len_{0};
public:
    explicit OwnedByteBuffer(size_t n) : data_(n ? new uint8_t[n]{} : nullptr), len_(n) {}
    ~OwnedByteBuffer() noexcept { delete[] data_; }

    OwnedByteBuffer(const OwnedByteBuffer&) = delete;
    OwnedByteBuffer& operator=(const OwnedByteBuffer&) = delete;

    OwnedByteBuffer(OwnedByteBuffer&& other) noexcept
        : data_(std::exchange(other.data_, nullptr)), len_(std::exchange(other.len_, 0)) {}

    OwnedByteBuffer& operator=(OwnedByteBuffer&& other) noexcept {
        if (this != &other) {
            delete[] data_;
            data_ = std::exchange(other.data_, nullptr);
            len_ = std::exchange(other.len_, 0);
        }
        return *this;
    }
    size_t size() const noexcept { return len_; }
};
static_assert(std::is_nothrow_move_constructible_v<OwnedByteBuffer>);

struct Frame {
    std::string tag;
    explicit Frame(std::string t) : tag(std::move(t)) {}
};

int main() {
    OwnedByteBuffer bufA(64);
    OwnedByteBuffer bufB = std::move(bufA);
    std::cout << "Moved buffer src_len=" << bufA.size() << " dst_len=" << bufB.size() << "\n";

    auto shared = std::make_shared<Frame>("net-tx");
    std::weak_ptr<Frame> observer = shared;
    if (auto sp = observer.lock()) {
        std::cout << "Atomic weak lock valid: " << sp->tag << " use_count=" << sp.use_count() << "\n";
    }
    shared.reset();
    std::cout << "After drop lock null? " << (observer.lock() == nullptr ? "true" : "false") << "\n";
    return 0;
}
```


### Member Initializer List Rules & Subtle Class Lifecycle Order (`C.46`)
Students writing Rule-of-Five or RAII resource constructors frequently stumble over member construction sequencing:
1. **Member Initializer List Always Beats Inside-Body Assignment**: Writing `: label_(std::move(lbl)), data_(n, 0)` directly constructs every member ONCE inside its final state; assigning inside `{ label_ = lbl; }` default-constructs members FIRST and then overwrites them wastefully (AND fails outright for `const` members, reference `&` members, and non-default-constructible RAII classes!).
2. **Declaration Order Governs Initialization Order (`-Wreorder`!)**: Regardless of the visual order written after `:`, C++ constructs members **strictly top-to-bottom in exact class member declaration order**, and tears them down in **reverse declaration order**! Writing `int b_; int a_; Foo() : a_(10), b_(a_ + 1) {}` initializes **`b_` FIRST reading garbage uninitialized `a_`** (**Undefined Behavior!**)! Always keep initializer lists aligned 1:1 with class declaration order!
3. **Single-Argument Constructors Must Default to `explicit`**: Prevent subtle silent conversions (`void log(Packet p); log(42);`) by marking single-argument constructors **`explicit Packet(int size)`**!


### Worked Exception-Unwind Trace: Stack Teardown Across Multiple RAII Owners
Trace execution when constructor `step2()` throws `std::runtime_error` inside this block:
```cpp
void pipeline() {
    auto conn = std::make_unique<Packet>("net", std::vector<int>{1});
    auto lock = std::make_unique<Packet>("mtx", std::vector<int>{2});
    throw std::runtime_error("timeout");
    auto unused = std::make_unique<Packet>("skipped", std::vector<int>{3});
}
```
Notice the exact deterministic unwind guarantee: **`"skipped"` was never constructed** (constructor never reached); **`"mtx"` drops FIRST** (`~Packet()`), then **`"net"` drops SECOND** cleanly BEFORE caller catch frame catches `std::runtime_error`! Zero leaks cleanly even with zero `try`/`finally` boilerplate!
