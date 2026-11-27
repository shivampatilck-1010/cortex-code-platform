import type { Course } from '@/types/learn';

export const cppSystemsCourse: Course = {
  id: 'cpp-systems',
  slug: 'modern-cpp-systems',
  title: 'Modern C++ Systems & Memory Safety',
  track: 'Systems & C++',
  category: 'Systems & C++',
  level: 'Intermediate',
  description:
    'Master modern C++20 systems programming from scratch: stack vs heap layout, value semantics, const references, STL containers, RAII smart pointers, move semantics, `<algorithm>`, undefined behavior traps, quick revision sheets, and final exam.',
  estimatedHours: 16,
  instructor: 'Dr. Elena Rostova',
  instructorInit: 'ER',
  featured: true,
  following: false,
  popularity: 91,
  publishedOrder: 3,
  poster: {
    gradient: 'from-[#0F172A] via-[#182848] to-[#0A101E]',
    accentHex: '#60A5FA',
    secondaryHex: '#1D4ED8',
    badge: 'C++20 · MEMORY',
    kicker: 'RAII · POINTERS · MOVE SEMANTICS',
    headline: 'Systems Memory Safety',
    codeSnippet: 'auto node = std::make_unique<Node>();',
    motif: 'cpp',
  },
  attribution: {
    sourceName: 'Adapted from LearnCpp.com & C++ Core Guidelines',
    sourceUrl: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines',
    license: 'MIT License',
  },
  modules: [
    {
      id: 'cpp-m0',
      title: 'Value Semantics, Stack vs Heap & Span Safety (From Scratch)',
      summary:
        'Start from how C++ objects live on the stack vs heap, why fixed-width types and bounds safety matter, and how `const&` borrows without copies.',
      items: [
        {
          id: 'cpp-m0-notes',
          type: 'notes',
          title: 'From Scratch: Stack Frames, Value Semantics & STL Vectors',
          readMins: 10,
          tldr: [
            'Stack objects destruct automatically and deterministically in reverse construction order (LIFO) at the closing `}` of their scope.',
            'Unlike Python or JS where assignments alias references, `auto copy = vec;` in C++ deep-copies every element on the heap unless you borrow with `&` or move with `std::move`.',
            'Use fixed-width integers (`int64_t`) for large counts or products that overflow 32-bit `int` (`> 2.14e9`).',
          ],
          sections: [
            {
              id: 'stack-vs-heap',
              heading: 'Stack Allocation vs Heap Ownership',
              paragraphs: [
                'When a function declares `int x = 5;`, `x` occupies a slot directly inside the CPU stack frame — zero allocator overhead and guaranteed cleanup when returning. Heap allocations (`std::vector`, `std::make_unique`) place dynamically sized buffers in free store memory managed by deterministic RAII owners.',
              ],
              table: {
                caption: 'Parameter Passing Decision Table (C++ Core Guidelines)',
                headers: ['Signature', 'Use Case', 'Copy / Ownership Cost'],
                rows: [
                  ['`void f(int x)`', 'Cheap small primitives (`<= 16 bytes`)', 'Direct register copy, safe'],
                  ['`void f(const std::vector<int>& v)`', 'Read-only access to container/string', 'Zero copies, no mutation allowed'],
                  ['`void f(std::vector<int>& v)`', 'Caller buffer mutated in place', 'Zero copies, mutates caller'],
                  ['`void f(std::unique_ptr<T> p)`', 'Explicit sink transfer of ownership', 'Caller loses ownership (`std::move`)'],
                ],
              },
              codeBlock: {
                filename: 'span_and_bounds.cpp',
                language: 'cpp',
                runnableInIde: true,
                code: `#include <cstdint>
#include <iostream>
#include <vector>

int64_t sum_safe(const std::vector<int64_t>& nums) {
    int64_t total = 0;
    for (int64_t x : nums) total += x;
    return total;
}

int main() {
    std::vector<int64_t> xs{1000000000LL, 2000000000LL};
    std::cout << sum_safe(xs) << "\\n";
}`,
              },
            },
          ],
          keyTakeaways: [
            'Avoid raw C arrays (`int arr[N]`) and prefer `std::vector` or `std::array` so `.size()` and iterators stay type-safe.',
          ],
        },
        {
          id: 'cpp-m0-lab',
          type: 'lab',
          title: 'Lab 1: Overflow-Safe Prefix Maximums (C++20)',
          estimatedMins: 16,
          language: 'cpp',
          objective:
            'Read `n` followed by `n` signed 64-bit integers from `std::cin`, compute running prefix maximums using `const std::vector<long long>&` pass-by-reference, and print space-separated prefix maximums.',
          steps: [
            'Pass input vector as `const std::vector<long long>& nums` with zero copies.',
            'Initialize `long long cur_max = nums[0]` (do NOT initialize to `0` so negative inputs work!).',
            'Output each element cleanly space-separated without trailing garbage.',
          ],
          hints: [
            'Starting `cur_max = nums[0]` prevents wrong `0` answers when every input number is negative (like `-9 -3 -1`).',
          ],
          solutionTakeaway:
            'Always seed running extremes from `nums[0]` (or `std::numeric_limits<long long>::lowest()`), never `0`.',
          starterCode: `#include <algorithm>
#include <iostream>
#include <vector>

std::vector<long long> running_max(const std::vector<long long>& nums) {
    // TODO: compute running prefix maximums safely handling negative numbers
    return {};
}

int main() {
    int n;
    if (!(std::cin >> n) || n <= 0) return 0;
    std::vector<long long> nums(n);
    for (int i = 0; i < n; ++i) std::cin >> nums[i];

    auto out = running_max(nums);
    for (size_t i = 0; i < out.size(); ++i) {
        if (i > 0) std::cout << " ";
        std::cout << out[i];
    }
    std::cout << "\\n";
    return 0;
}`,
          testCases: [
            {
              id: 'cpp-m0-tc1',
              input: '5\n3 1 7 2 9',
              expectedStdout: '3 3 7 7 9',
            },
            {
              id: 'cpp-m0-tc2',
              input: '4\n-10 -5 -12 -1',
              expectedStdout: '-10 -5 -5 -1',
            },
          ],
        },
      ],
    },
    {
      id: 'cpp-m1',
      title: 'RAII, Smart Pointers & Memory Safety',
      summary:
        'Eliminate memory leaks and dangling pointers cleanly using RAII destructors, `std::unique_ptr`, `std::shared_ptr`, and `std::move`.',
      items: [
        {
          id: 'cpp-m1-notes',
          type: 'notes',
          title: 'RAII, Smart Pointers & Deterministic Destructor Order',
          readMins: 12,
          tldr: [
            'RAII ties every heap buffer, file descriptor, or mutex lock to a stack-scoped object whose destructor (`~Class()`) runs deterministically on scope exit.',
            '`std::unique_ptr<T>` guarantees exclusive single-owner lifetime with zero runtime memory overhead over raw `T*`.',
            'Never return references or pointers to local stack variables — once the stack frame returns, the memory becomes dangling UB.',
          ],
          sections: [
            {
              id: 'raii-fundamentals',
              heading: '1. RAII: Scoping Resource Lifetimes Deterministically',
              paragraphs: [
                'Manual `new` / `delete` pairs break silently on early returns and thrown exceptions. Wrapping ownership inside RAII handles guarantees cleanup in strict LIFO reverse declaration order.',
                'Always prefer `std::make_unique<T>(args...)` and `std::make_shared<T>(args...)` instead of naked `new`.',
              ],
              callout: {
                kind: 'pitfall',
                title: 'Never Return References to Local Variables',
                body: 'Returning `std::string&` bound to a stack-local `std::string s;` causes undefined behavior (dangling reference) immediately upon function exit.',
              },
              table: {
                headers: ['Pointer Kind', 'Ownership Model', 'Copyable?', 'Overhead vs Raw T*'],
                rows: [
                  ['std::unique_ptr<T>', 'Exclusive single owner', 'No (std::move only)', 'Zero bytes & zero cycles'],
                  ['std::shared_ptr<T>', 'Reference-counted shared owner', 'Yes (atomic refcount)', 'Control block + atomic inc/dec'],
                  ['std::weak_ptr<T>', 'Non-owning observer handle', 'Yes (.lock() -> shared_ptr)', 'Safe cycle breaking in graphs'],
                  ['const T& / T*', 'Borrowed non-owning view', 'Yes (must outlive view)', 'Zero allocation'],
                ],
              },
              codeBlock: {
                filename: 'raii_smart_pointers.cpp',
                language: 'cpp',
                runnableInIde: true,
                code: `#include <iostream>
#include <memory>
#include <string>

struct Resource {
    std::string label;
    explicit Resource(std::string l) : label(std::move(l)) {
        std::cout << "acquire:" << label << "\\n";
    }
    ~Resource() {
        std::cout << "release:" << label << "\\n";
    }
};

int main() {
    auto owner = std::make_unique<Resource>("db-conn");
    auto nextOwner = std::move(owner);
    std::cout << "owner is null? " << (owner == nullptr) << "\\n";
    return 0;
}`,
              },
            },
          ],
          keyTakeaways: [
            'Default to stack allocation first, `std::unique_ptr` second, and `std::shared_ptr` only when shared ownership cannot be modeled cleanly.',
            'Use `const T&` to pass heavy containers into functions with zero copies.',
          ],
        },
        {
          id: 'cpp-m1-quiz',
          type: 'quiz',
          title: 'Concept Check: References, Ownership & Lifetimes',
          passScore: 75,
          questions: [
            {
              id: 'cpp-q1',
              prompt: 'What happens if you try to compile `std::unique_ptr<int> b = a;` when `a` is a `std::unique_ptr<int>`?',
              options: [
                'Both `a` and `b` increment a shared reference counter.',
                'Compilation fails because `std::unique_ptr` deletes copy construction and assignment.',
                'It silently transfers ownership and sets `a` to nullptr.',
                'It allocates a deep copy of the underlying `int`.',
              ],
              correctIndex: 1,
              explanation:
                '`std::unique_ptr` enforces exclusive ownership by deleting copy construction and copy assignment; you must use `std::move(a)` explicitly.',
            },
            {
              id: 'cpp-q2',
              prompt: 'After `auto p2 = std::move(p1);` executes on two `std::unique_ptr<Node>` objects, what is the state of `p1`?',
              codeSnippet: {
                language: 'cpp',
                code: `auto p1 = std::make_unique<int>(42);
auto p2 = std::move(p1);`,
              },
              options: [
                '`p1` becomes `nullptr`, and `p2` owns the integer `42`.',
                '`p1` still points to `42` until scope exit.',
                'The integer `42` is destroyed during `std::move`.',
                'Accessing `*p2` is undefined behavior.',
              ],
              correctIndex: 0,
              explanation:
                'Moving a `std::unique_ptr` transfers the underlying pointer into `p2` and resets `p1` to `nullptr`.',
            },
            {
              id: 'cpp-q3',
              prompt: 'Why is `std::weak_ptr` paired with `std::shared_ptr` in parent-child object graphs?',
              options: [
                'To allow pointer arithmetic on heap arrays',
                'To break strong reference cycles so objects are destroyed when external owners drop',
                'To avoid atomic operations during `std::shared_ptr` destruction',
                'To bypass `const` correctness',
              ],
              correctIndex: 1,
              explanation:
                'A `std::weak_ptr` increments only the weak count, so a cyclic back-reference does not keep the strong count above zero.',
            },
            {
              id: 'cpp-q4',
              prompt: 'Which parameter signature best inspects a `std::vector<int>` without copying elements or taking ownership?',
              options: [
                'void inspect(std::vector<int> nums)',
                'void inspect(const std::vector<int>& nums)',
                'void inspect(std::unique_ptr<std::vector<int>> nums)',
                'void inspect(std::vector<int>*&& nums)',
              ],
              correctIndex: 1,
              explanation:
                '`const std::vector<int>&` borrows the vector read-only with zero heap allocation or ownership transfer.',
            },
          ],
        },
        {
          id: 'cpp-m1-lab',
          type: 'lab',
          title: 'Lab 2: RAII Buffer & Unique Pointer Transfer',
          estimatedMins: 25,
          language: 'cpp',
          objective:
            'Implement a const-reference sum helper and deterministic `std::unique_ptr` ownership transfer in C++20 so resources are acquired, moved, inspected, and released in exact order.',
          steps: [
            'Implement `sum_buffer(const std::vector<int>& data)` using `std::accumulate` or a range-based `for` loop over `const&` without copying the vector.',
            'In `main()`, create `auto first = std::make_unique<Packet>("frame-1", std::vector<int>{5, 10, 15});`.',
            'Transfer ownership to `auto second = std::move(first);`, print whether `first == nullptr` (`1` or `true` as formatted), and print `sum_buffer(second->payload)`.',
            'Call `second.reset();` before printing `"after reset"` so the destructor message `"drop:frame-1"` appears deterministically before `"after reset"`.',
            'Run your C++20 program in Cortex IDE and verify exact stdout matching the test case.',
          ],
          hints: [
            'Print `"moved_empty:" << (first == nullptr ? "true" : "false") << "\\n"` and call `second.reset();` cleanly before `after_reset`.',
          ],
          solutionTakeaway:
            'Explicit `std::move` + `.reset()` makes resource lifetimes visible down to the exact line of destruction.',
          starterCode: `#include <iostream>
#include <memory>
#include <numeric>
#include <string>
#include <vector>

struct Packet {
    std::string id;
    std::vector<int> payload;

    Packet(std::string packet_id, std::vector<int> data)
        : id(std::move(packet_id)), payload(std::move(data)) {
        std::cout << "init:" << id << "\\n";
    }

    ~Packet() {
        std::cout << "drop:" << id << "\\n";
    }
};

int sum_buffer(const std::vector<int>& data) {
    // TODO: Return the sum of all integers in data without copying data
    return 0;
}

int main() {
    // TODO:
    // 1. Allocate first using std::make_unique<Packet>("frame-1", std::vector<int>{5, 10, 15})
    // 2. Move ownership to second via std::move(first)
    // 3. Print "moved_empty:" followed by (first == nullptr ? "true" : "false")
    // 4. Print "sum:" followed by sum_buffer(second->payload)
    // 5. Call second.reset() so "drop:frame-1" prints before "after_reset"
    std::cout << "after_reset\\n";
    return 0;
}
`,
          testCases: [
            {
              id: 'cpp-m1-lab-tc1',
              input: '',
              expectedStdout: 'init:frame-1\nmoved_empty:true\nsum:30\ndrop:frame-1\nafter_reset',
              isHidden: false,
            },
          ],
        },
      ],
    },
    {
      id: 'cpp-m2',
      title: 'STL Algorithms, Lambdas & Interval Processing',
      summary:
        'Replace hand-rolled loops with `<algorithm>` (`std::sort`, `std::lower_bound`), custom comparator lambdas, and iterator-invalidation awareness.',
      items: [
        {
          id: 'cpp-m2-notes',
          type: 'notes',
          title: 'STL Sorting, Binary Search (`lower_bound`) & Strict Weak Ordering',
          readMins: 9,
          tldr: [
            'Comparator lambdas inside `std::sort` MUST satisfy strict weak ordering (`a < b`, NEVER `a <= b`) — returning `true` for equal items triggers undefined crashes!',
            'Wait on `std::vector::push_back`: reallocating vector capacity invalidates ALL pointers, references, and iterators pointing into its elements.',
          ],
          sections: [
            {
              id: 'strict-weak-ordering',
              heading: 'Comparators Without Comparator Undefined Behavior',
              paragraphs: [
                'Always express ordering predicates as `a < b` (never `a <= b`). Calling `std::sort` on `[5, 5]` with `<=` violates irreflexivity (`comp(x, x) == false`) and can walk past array bounds in release builds.',
              ],
              codeBlock: {
                filename: 'sort_intervals.cpp',
                language: 'cpp',
                runnableInIde: true,
                code: `#include <algorithm>
#include <iostream>
#include <utility>
#include <vector>

int main() {
    std::vector<std::pair<int, int>> ivs{{5, 8}, {1, 3}, {2, 6}};
    std::sort(ivs.begin(), ivs.end(), [](const auto& a, const auto& b) {
        return a.first != b.first ? a.first < b.first : a.second < b.second;
    });
    for (const auto& p : ivs) std::cout << p.first << ":" << p.second << "\\n";
}`,
              },
            },
          ],
          keyTakeaways: [
            'Call `vec.reserve(n)` upfront when pushing `n` known elements to skip repeated heap reallocations.',
          ],
        },
        {
          id: 'cpp-m2-lab',
          type: 'lab',
          title: 'Lab 3: Sort & Merge Overlapping Intervals',
          estimatedMins: 18,
          language: 'cpp',
          objective:
            'Given interval count `n` followed by `n` pairs `start end`, sort by start and merge all overlapping intervals (`next.start <= cur.end`), printing each merged pair on its own line.',
          steps: [
            'Sort intervals with strict `<` on `first` (tie-breaking `<` on `second`).',
            'Initialize `merged` with `ivs[0]`; for subsequent intervals, extend `merged.back().second = std::max(merged.back().second, cur.second)` if `cur.first <= merged.back().second`.',
            'Otherwise push back the disjoint interval cleanly.',
          ],
          hints: [
            'Check overlap using `<=`: `[1, 3]` and `[3, 5]` touch at `3` and merge into `[1, 5]`.',
          ],
          solutionTakeaway:
            'Sorting intervals once turns arbitrary overlap resolution into a single O(n log n) sort + O(n) linear scan.',
          starterCode: `#include <algorithm>
#include <iostream>
#include <utility>
#include <vector>

std::vector<std::pair<int, int>> merge_intervals(std::vector<std::pair<int, int>> ivs) {
    // TODO: sort and merge overlapping [start, end] pairs
    return {};
}

int main() {
    int n;
    if (!(std::cin >> n) || n <= 0) return 0;
    std::vector<std::pair<int, int>> ivs(n);
    for (int i = 0; i < n; ++i) std::cin >> ivs[i].first >> ivs[i].second;

    for (const auto& [s, e] : merge_intervals(std::move(ivs))) {
        std::cout << s << " " << e << "\\n";
    }
    return 0;
}`,
          testCases: [
            {
              id: 'cpp-m2-tc1',
              input: '4\n1 3\n8 10\n2 6\n15 18',
              expectedStdout: '1 6\n8 10\n15 18',
            },
            {
              id: 'cpp-m2-tc2',
              input: '2\n1 4\n4 5',
              expectedStdout: '1 5',
            },
          ],
        },
      ],
    },
    {
      id: 'cpp-m3',
      title: 'Quick C++ Systems Revision & Final Exam',
      summary:
        'Memory safety rules, pointer/reference matrix, UB pitfalls, flashcards, and timed Final Exam.',
      items: [
        {
          id: 'cpp-m3-rev',
          type: 'revision',
          title: 'Quick Revision: Modern C++ Safety & STL Sheet',
          estimatedMins: 9,
          summaryPoints: [
            'Never return references or pointers to local stack variables (dangling UB).',
            'Pass heavy objects read-only as `const T&`, sink ownership with `std::unique_ptr<T>` + `std::move`.',
            'Use `std::weak_ptr` to break cyclic `std::shared_ptr` ownership graphs.',
            'Comparators in `std::sort` must use strict `<`, never `<=`.',
          ],
          referenceTables: [
            {
              id: 'cpp-ub-table',
              title: 'Common Undefined Behavior Traps & Safe Modern Replacements',
              headers: ['Trap', 'Resulting Hazard', 'C++20 Replacement'],
              rows: [
                ['`new` / `delete` manually', 'Leaks on exception/early return', '`std::make_unique` / `std::vector`'],
                ['Dangling `const string&` to stack var', 'Reads overwritten stack garbage', 'Return by value (`std::string`, NRVO/move)'],
                ['Using `push_back` while holding iterators', 'Reallocation invalidates pointers', '`vec.reserve(n)` first or store indices'],
                ['Comparator `<=` in `std::sort`', 'Infinite / out-of-bounds crash', 'Strict weak ordering `<`'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Writing `std::unique_ptr<T> b = a;` instead of `std::move(a)`',
              whyItFails: '`unique_ptr` explicitly deletes copy constructors to preserve unique ownership.',
              fix: 'Transfer ownership explicitly with `auto b = std::move(a);` leaving `a == nullptr`.',
            },
          ],
          flashcards: [
            {
              id: 'cpp-fc-1',
              topicTag: 'Ownership',
              front: 'What runtime overhead does `std::unique_ptr<T>` add over a raw `T*` with a custom deleter-free default?',
              back: 'Zero extra bytes and zero extra CPU instructions compared to manual `T*` management.',
            },
            {
              id: 'cpp-fc-2',
              topicTag: 'Lifetimes',
              front: 'In what order do stack objects destruct at scope exit?',
              back: 'Exact reverse order of construction (LIFO).',
            },
            {
              id: 'cpp-fc-3',
              topicTag: 'Algorithms',
              front: 'What happens if a `std::sort` comparator returns `true` for equal elements (`a.x <= b.x`)?',
              back: 'Violates strict weak ordering and causes undefined behavior (potentially reading out-of-bounds memory).',
            },
            {
              id: 'cpp-fc-4',
              topicTag: 'Memory',
              front: 'Why use `std::weak_ptr` on child -> parent links?',
              back: 'So cyclic strong `shared_ptr` reference counts do not permanently leak both objects at `1`.',
            },
          ],
        },
        {
          id: 'cpp-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Modern C++20 Systems',
          durationMins: 20,
          passScore: 75,
          questions: [
            {
              id: 'cpp-fe-1',
              prompt: 'Which parameter signature inspects a large `std::vector<int>` read-only with zero heap copy?',
              options: [
                '`void inspect(std::vector<int> v)`',
                '`void inspect(const std::vector<int>& v)`',
                '`void inspect(std::unique_ptr<std::vector<int>> v)`',
                '`void inspect(std::vector<int>&& v)`',
              ],
              correctIndex: 1,
              explanation: 'Const reference borrows read-only without copying buffers or moving ownership.',
            },
            {
              id: 'cpp-fe-2',
              prompt: 'After `auto q = std::move(p);` on `std::unique_ptr<Packet> p`, what holds true?',
              options: [
                '`p == nullptr` and `q` solely owns the `Packet`',
                'Both `p` and `q` share ownership via atomic reference count',
                '`Packet` destructor already ran',
                'Compilation fails because `unique_ptr` cannot move',
              ],
              correctIndex: 0,
              explanation: 'Moving transfers ownership into `q` and nulls `p`.',
            },
            {
              id: 'cpp-fe-3',
              prompt: 'Why is initializing `long long best = 0;` unsafe before taking prefix maximums across `nums`?',
              options: [
                '0 is 32-bit in C++20',
                'If every input integer is negative, `0` wrongly beats all array elements',
                '`std::max` requires unsigned integers',
                '`vector` skips index 0 automatically',
              ],
              correctIndex: 1,
              explanation: 'Seed running maximums with `nums[0]` rather than an arbitrary sentinel like `0`.',
            },
            {
              id: 'cpp-fe-4',
              prompt: 'What happens if `vec.push_back(x)` triggers buffer reallocation while you hold `&vec[0]`?',
              options: [
                'C++ updates existing references automatically',
                '`&vec[0]` becomes a dangling reference to freed heap memory (Undefined Behavior)',
                '`push_back` throws `std::length_error` always',
                'The vector switches into linked-list mode',
              ],
              correctIndex: 1,
              explanation: 'Reallocation allocates a new heap block and frees the old storage, invalidating prior element references/iterators.',
            },
          ],
        },
      ],
    },
  ],
};
