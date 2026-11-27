import type { Course } from '@/types/learn';

export const pythonCoreCourse: Course = {
  id: 'python-programming-core',
  slug: 'python-programming-foundations',
  title: 'Clean Python Scripting & Control Flow',
  track: 'Python & DSA',
  category: 'Programming',
  level: 'Beginner',
  description:
    'Learn Python from scratch through idiomatic software engineering: expressions, slicing, loops, functions & LEGB scope, collections, error hygiene, file/stream parsing, generators, classes, and quick revision sheets.',
  estimatedHours: 14,
  instructor: 'Prof. David Malan',
  instructorInit: 'DM',
  featured: true,
  following: true,
  popularity: 95,
  publishedOrder: 8,
  poster: {
    gradient: 'from-[#0D1E19] via-[#122D25] to-[#091310]',
    accentHex: '#10B981',
    secondaryHex: '#059669',
    badge: 'PYTHON 3.14 · CORE',
    kicker: 'OBJECTS · STREAMS · OOP',
    headline: 'Idiomatic Python From Scratch',
    codeSnippet: 'yield from stream_tokens(text)',
    motif: 'python',
  },
  attribution: {
    sourceName: 'Adapted from OpenStax Python & Harvard CS50P Curricula',
    sourceUrl: 'https://openstax.org/details/books/introduction-python-programming',
    license: 'CC BY 4.0',
  },
  modules: [
    {
      id: 'pycore-m1',
      title: 'Python Basics, Control Flow & Functions',
      summary:
        'Start from variables, expressions, string slicing, branching, loops, and writing pure functions without mutable-default traps.',
      items: [
        {
          id: 'pycore-m1-basics-notes',
          type: 'notes',
          title: 'From Scratch: Objects, Slicing & Loop Control',
          readMins: 10,
          tldr: [
            'Python variables are names bound to typed runtime objects (`int`, `float`, `str`, `bool`), not typed memory boxes.',
            'Zero-indexed string/list slicing `seq[start:stop:step]` excludes `stop`, supports negative indexes, and never raises out-of-range slice errors.',
            'Write loop logic with clear accumulators and `enumerate()` / `range()` instead of manual counter bookkeeping.',
          ],
          sections: [
            {
              id: 'objects-and-slicing',
              heading: '1. Values, Name Binding & Slicing Semantics',
              paragraphs: [
                'When you write `count = 42`, Python creates an integer object `42` and binds the identifier `count` to it. Reassigning `count = "ready"` simply rebinds the name to a string object; every runtime value carries its own immutable type.',
                'For sequence data like `word = "CortexLearn"`, indexing starts at `0` from the left and `-1` from the right (`word[-1] == "n"`). Half-open slicing `word[0:6]` captures indices `0` through `5` (`"Cortex"`), keeping `len(word[a:b]) == b - a`.',
              ],
              table: {
                caption: 'Core Truthiness & Slicing Quick Guide',
                headers: ['Expression', 'Result / Behavior', 'Notes'],
                rows: [
                  ['`bool(0)`, `bool("")`, `bool([])`, `bool(None)`', '`False`', 'Zero numeric or empty container values are falsy'],
                  ['`"Cortex"[1:4]`', `'"ort"'`, 'Indices 1, 2, 3 (`stop = 4` excluded)'],
                  ['`"Cortex"[::-1]`', `'"xetroC"'`, 'Step `-1` iterates reverse cleanly'],
                  ['`7 // 2` vs `7 / 2`', '`3` vs `3.5`', 'Floor integer division vs true float division'],
                ],
              },
              codeBlock: {
                filename: 'python_basics.py',
                language: 'python',
                runnableInIde: true,
                code: `title = "  Cortex Learn Python  ".strip()
words = title.split()
for idx, word in enumerate(words, start=1):
    print(f"{idx}: {word.lower()} (len={len(word)})")`,
              },
            },
          ],
          keyTakeaways: [
            'Use `is None` / `is not None` rather than truthiness checks when distinguishing empty `0`/`""` from missing `None`.',
            'Prefer `for idx, item in enumerate(items)` over `for i in range(len(items))` when both position and element are needed.',
          ],
        },
        {
          id: 'pycore-m1-notes',
          type: 'notes',
          title: 'Pure Functions, Default Arguments & LEGB Scope',
          readMins: 9,
          tldr: [
            'Never use mutable objects (`[]`, `{}`) as Python default parameter values; default to `None` inside the signature.',
            'Name resolution follows LEGB order: Local -> Enclosing -> Global -> Built-in.',
            'Separate `sys.stdin` parsing from pure transformation logic so unit tests stay deterministic.',
          ],
          sections: [
            {
              id: 'mutable-default-trap',
              heading: 'Avoiding the Mutable Default Argument Trap',
              paragraphs: [
                'Python evaluates function default arguments once at `def` definition time, not on each function call. When a function declares `def add_tag(tag, bucket=[]):`, every call without a second argument mutates the exact same list instance.',
                'Use `bucket: list[str] | None = None` in the signature and initialize `if bucket is None: bucket = []` inside the function body. Combined with explicit type annotations, your functions stay predictable across repeated runs.',
              ],
              workedExample: {
                title: 'Mutable vs Safe Default State Trace',
                input: 'add_item("a"); add_item("b")',
                walkthroughSteps: [
                  'Broken `def add_item(x, buf=[]):` creates one single `[]` at module import time.',
                  'First call mutates that shared list -> `["a"]`.',
                  'Second call mutates the SAME list -> `["a", "b"]` instead of `["b"]`!',
                  'Safe `buf = [] if buf is None else buf` guarantees a fresh empty list on every omitted argument.',
                ],
                output: '["b"] (isolated call)',
              },
              codeBlock: {
                filename: 'frequency_counter.py',
                language: 'python',
                runnableInIde: true,
                code: `def count_words(line: str) -> dict[str, int]:
    counts: dict[str, int] = {}
    for token in line.lower().split():
        counts[token] = counts.get(token, 0) + 1
    return counts

sample = "cortex learn python cortex code"
print(sorted(count_words(sample).items()))`,
              },
            },
          ],
          keyTakeaways: [
            'Default mutable containers should always be initialized inside the function body from `None`.',
            'Small pure helper functions simplify input/output verification across stdin test suites.',
          ],
        },
        {
          id: 'pycore-m1-quiz',
          type: 'quiz',
          title: 'Python Semantics Concept Check',
          passScore: 75,
          questions: [
            {
              id: 'pycore-q1',
              prompt: 'When are Python function default parameter expressions evaluated?',
              options: [
                'Once when the def statement is executed',
                'Every time the function is invoked',
                'Only when an exception is raised',
                'At module teardown',
              ],
              correctIndex: 0,
              explanation:
                'Python evaluates default parameter expressions once when `def` executes, which is why mutable defaults leak across calls.',
            },
            {
              id: 'pycore-q2',
              prompt: 'What is the main memory advantage of a generator expression `(x * x for x in range(n))` over a list comprehension?',
              options: [
                'It allocates a contiguous C array first',
                'It yields values lazily on demand in O(1) extra memory',
                'It automatically runs on multiple OS threads',
                'It caches all values permanently on disk',
              ],
              correctIndex: 1,
              explanation:
                'Generators compute one element per `next()` step instead of materializing all `n` items in memory at once.',
            },
            {
              id: 'pycore-q3',
              prompt: 'What does `"python"[1:4]` evaluate to?',
              options: ['"pyth"', '"yth"', '"ytho"', '"thon"'],
              correctIndex: 1,
              explanation: 'Slice `[1:4]` includes indices `1` (`y`), `2` (`t`), `3` (`h`), stopping before index `4`.',
            },
          ],
        },
        {
          id: 'pycore-m1-lab',
          type: 'lab',
          title: 'Lab 1: Normalize & Slugify Stdin Tokens',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Read a whitespace-separated string from stdin, collapse extra spaces, and print words joined by single hyphens in lowercase.',
          steps: [
            'Read the input line with `sys.stdin.read().strip()`.',
            'Split tokens safely across arbitrary spaces or tabs using `.split()`.',
            'Lowercase all tokens and join them with `"-"`.',
          ],
          hints: [
            'Calling `.split()` with NO argument handles multiple spaces, newlines, and tabs automatically.',
            'Combine with `"-".join(raw.lower().split())`.',
          ],
          solutionTakeaway: 'Argument-free `.split()` cleanly handles uneven whitespace before `.join()`.',
          starterCode: `import sys

def slugify_line(raw: str) -> str:
    # TODO: split whitespace, lowercase words, join with "-"
    return ""

if __name__ == "__main__":
    text = sys.stdin.read().strip()
    print(slugify_line(text))`,
          testCases: [
            {
              id: 'pycore-tc-1',
              input: 'Cortex   Learn Python',
              expectedStdout: 'cortex-learn-python',
            },
            {
              id: 'pycore-tc-2',
              input: 'Clean   CONTROL   Flow',
              expectedStdout: 'clean-control-flow',
            },
          ],
        },
      ],
    },
    {
      id: 'pycore-m2',
      title: 'Collections, Aliasing & Mutability',
      summary:
        'Master Python `list`, `tuple`, `dict`, and `set` semantics, aliasing vs shallow copies, and grouping patterns.',
      items: [
        {
          id: 'pycore-m2-notes',
          type: 'notes',
          title: 'Mutability, Aliasing vs Copying & Hashability',
          readMins: 10,
          tldr: [
            '`b = a` binds a second name to the SAME mutable object (aliasing); mutate `a` safely via `a.copy()` or `list(a)` when independence is needed.',
            'Tuples `(x, y)` are immutable sequences; dictionaries and sets require hashable (typically immutable) keys.',
            'Use `dict.setdefault` or `collections.defaultdict` to group items cleanly without verbose membership checks.',
          ],
          sections: [
            {
              id: 'aliasing-trace',
              heading: 'Understanding Object Aliasing vs Copying',
              paragraphs: [
                'Because variables hold object references rather than raw structs, assigning `backup = active` creates two aliases pointing to one identical list object in memory (`backup is active` evaluates to `True`). Modifying `active.append(99)` also changes what `backup` reads.',
                'When copying flat sequences of primitives, `active.copy()` or `active[:]` creates a distinct top-level container in O(n). When nesting lists inside lists, `copy.deepcopy()` is needed to avoid shared inner rows.',
              ],
              table: {
                caption: 'Built-in Container Tradeoffs',
                headers: ['Type', 'Ordered?', 'Mutable?', 'Lookup / Search Cost'],
                rows: [
                  ['`list`', 'Yes (index)', 'Yes', 'Index O(1), `x in list` O(n)'],
                  ['`tuple`', 'Yes (index)', 'No (hashable if items immutable)', 'Index O(1), `x in tuple` O(n)'],
                  ['`dict`', 'Insertion order (3.7+)', 'Yes (keys must be hashable)', 'Key access/insert O(1) avg'],
                  ['`set`', 'Unordered unique keys', 'Yes (items must be hashable)', '`x in set` O(1) avg'],
                ],
              },
              codeBlock: {
                filename: 'grouping_dicts.py',
                language: 'python',
                runnableInIde: true,
                code: `from collections import defaultdict

records = [("math", "ada"), ("cs", "alan"), ("math", "euler")]
grouped: dict[str, list[str]] = defaultdict(list)
for dept, name in records:
    grouped[dept].append(name)

for dept in sorted(grouped):
    print(dept, "->", ", ".join(sorted(grouped[dept])))`,
              },
            },
          ],
          keyTakeaways: [
            'Build multi-row structures with list comprehensions `[ [0] * cols for _ in range(rows) ]`, never `[[0] * cols] * rows` (which aliases every row!).',
          ],
        },
        {
          id: 'pycore-m2-quiz',
          type: 'quiz',
          title: 'Collections & Aliasing Check',
          passScore: 75,
          questions: [
            {
              id: 'pycore-q4',
              prompt: 'What does `grid = [[0] * 2] * 3; grid[0][0] = 9; print(grid[1][0])` output?',
              options: ['0', '9', 'IndexError', 'None'],
              correctIndex: 1,
              explanation: '`* 3` replicates three references to the EXACT same inner list object; mutating row 0 mutates rows 1 and 2.',
            },
            {
              id: 'pycore-q5',
              prompt: 'Which object CANNOT safely be used as a `dict` key or inside a `set`?',
              options: ['str', 'int', 'tuple of strings', 'list of strings'],
              correctIndex: 3,
              explanation: 'Lists are mutable and raise `TypeError: unhashable type: list`.',
            },
          ],
        },
        {
          id: 'pycore-m2-lab',
          type: 'lab',
          title: 'Lab 2: Invert Department Enrollment Index',
          estimatedMins: 18,
          language: 'python',
          objective:
            'Read `student:course` pairs line by line from stdin, group unique students per course, and print lines formatted as `course:name1,name2` sorted alphabetically by course and student name.',
          steps: [
            'Parse each non-empty line via `.split(":", 1)` and store student names inside a `set` per course.',
            'Iterate keys in `sorted(by_course)` order.',
            'Join sorted student names with `","`.',
          ],
          hints: [
            'Use `collections.defaultdict(set)` so duplicates like two `ada:math` lines are naturally deduplicated.',
            'Output format: `f"{course}:{",".join(sorted(students))}"`.',
          ],
          solutionTakeaway:
            'Combining `defaultdict(set)` and sorted output transforms unordered logs into canonical index tables.',
          starterCode: `from collections import defaultdict
import sys

def build_course_roster(lines: list[str]) -> list[str]:
    # TODO: group unique students per course sorted alphabetically
    return []

if __name__ == "__main__":
    raw_lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    for out in build_course_roster(raw_lines):
        print(out)`,
          testCases: [
            {
              id: 'pycore-m2-tc1',
              input: 'ada:math\nalan:cs\neuler:math\nada:math',
              expectedStdout: 'cs:alan\nmath:ada,euler',
            },
            {
              id: 'pycore-m2-tc2',
              input: 'linus:systems\ngrace:compilers\nada:compilers',
              expectedStdout: 'compilers:ada,grace\nsystems:linus',
            },
          ],
        },
      ],
    },
    {
      id: 'pycore-m3',
      title: 'Exceptions, File/Stream Parsing & Defensive CLI',
      summary:
        'Apply EAFP exception handling, context managers, and deterministic malformed-input guards for real-world scripts.',
      items: [
        {
          id: 'pycore-m3-notes',
          type: 'notes',
          title: 'EAFP Exceptions, Context Managers & Stream Hygiene',
          readMins: 9,
          tldr: [
            'Python favors EAFP (Easier to Ask Forgiveness than Permission): catch specific exception classes (`ValueError`, `KeyError`) rather than bare `except:`.',
            '`try / except / else / finally` separates happy-path continuation (`else`) from guaranteed resource cleanup (`finally`).',
            'Always manage files and locks via `with open(...) as f:` so handles close cleanly even when exceptions occur.',
          ],
          sections: [
            {
              id: 'eafp-vs-bare-except',
              heading: 'Precision Error Handling Without Swallowing Bugs',
              paragraphs: [
                'Writing `except Exception:` or bare `except:` silently hides typos (`NameError`), interrupted execution (`KeyboardInterrupt`), and broken assumptions. Narrow `except ValueError:` targets only expected conversion failures when parsing external text streams.',
                'Place follow-up work that should ONLY run when parsing succeeds inside `else:`, preventing unrelated exceptions later in the block from being misattributed to parsing.',
              ],
              codeBlock: {
                filename: 'safe_parse.py',
                language: 'python',
                runnableInIde: true,
                code: `def parse_positive_int(raw: str) -> int | None:
    try:
        value = int(raw.strip())
    except ValueError:
        return None
    else:
        return value if value > 0 else None

for sample in ["42", "-5", "abc"]:
    print(sample, "->", parse_positive_int(sample))`,
              },
            },
          ],
          keyTakeaways: [
            'Narrow exception handlers avoid masking programming errors while handling noisy user input gracefully.',
          ],
        },
        {
          id: 'pycore-m3-quiz',
          type: 'quiz',
          title: 'Exceptions & I/O Check',
          passScore: 75,
          questions: [
            {
              id: 'pycore-q6',
              prompt: 'When does the `else:` block attached to a `try / except / else / finally` statement execute?',
              options: [
                'Only when `try` raises an exception',
                'Only when `try` finishes without raising an exception',
                'Always, even after `return`',
                'Only after an unhandled TypeError',
              ],
              correctIndex: 1,
              explanation: '`else:` runs strictly on exception-free `try` completion; `finally:` runs unconditionally.',
            },
            {
              id: 'pycore-q7',
              prompt: 'Why is `with open(path) as f:` safer than calling `f = open(path); ...; f.close()`?',
              options: [
                'Context managers automatically release the file descriptor when exiting the block, even if an error is raised mid-read',
                '`with` caches the entire file inside CPU registers',
                '`close()` raises SyntaxError in Python 3.14',
                'It grants root filesystem permissions',
              ],
              correctIndex: 0,
              explanation: 'Context managers implement `__exit__` so cleanup is guaranteed regardless of exceptions.',
            },
          ],
        },
        {
          id: 'pycore-m3-lab',
          type: 'lab',
          title: 'Lab 3: Resilient Numeric Stream Ledger',
          estimatedMins: 16,
          language: 'python',
          objective:
            'Read lines from stdin representing transaction integers. Sum valid integers, count skipped malformed non-integer lines, and print `total:<sum> skipped:<count>`.',
          steps: [
            'Initialize `total = 0` and `skipped = 0`.',
            'Loop through non-empty lines, converting with `int(line)` inside `try / except ValueError`.',
            'Format exact output `f"total:{total} skipped:{skipped}"`.',
          ],
          hints: [
            'Empty whitespace lines should not count as skipped records; ignore blank lines first (`if not ln.strip(): continue`).',
            'Use `try: total += int(ln)` and `except ValueError: skipped += 1`.',
          ],
          solutionTakeaway:
            'Targeted `except ValueError` isolates corrupt records safely while keeping valid ledger state accurate.',
          starterCode: `import sys

def summarize_ledger(raw: str) -> str:
    # TODO: return "total:<sum> skipped:<count>"
    return "total:0 skipped:0"

if __name__ == "__main__":
    print(summarize_ledger(sys.stdin.read()))`,
          testCases: [
            {
              id: 'pycore-m3-tc1',
              input: '120\nbad_entry\n-20\n45\nn/a',
              expectedStdout: 'total:145 skipped:2',
            },
            {
              id: 'pycore-m3-tc2',
              input: '10\n20\n30',
              expectedStdout: 'total:60 skipped:0',
            },
          ],
        },
      ],
    },
    {
      id: 'pycore-m4',
      title: 'Generators, Dataclasses & Object Design',
      summary:
        'Compose memory-efficient lazy `yield` pipelines, clean `@dataclass` models, and testable object boundaries.',
      items: [
        {
          id: 'pycore-m4-notes',
          type: 'notes',
          title: 'Lazy Generators (`yield`) & Dataclasses',
          readMins: 9,
          tldr: [
            'Generator functions pause at `yield`, preserving local state across `next()` pulls in O(1) memory.',
            '`@dataclass` eliminates boilerplate `__init__`, `__repr__`, and `__eq__` methods for structured records.',
          ],
          sections: [
            {
              id: 'yield-pipelines',
              heading: 'Chaining Streaming Transforms',
              paragraphs: [
                'Instead of reading a multi-gigabyte log file into a giant list and building three intermediate lists for cleaning, filtering, and scoring, chain lazy generators. Only a single row resides in memory at any moment.',
              ],
              codeBlock: {
                filename: 'generator_pipeline.py',
                language: 'python',
                runnableInIde: true,
                code: `from dataclasses import dataclass

@dataclass(frozen=True)
class Event:
    kind: str
    latency_ms: int

def slow_events(events, threshold: int):
    for ev in events:
        if ev.latency_ms >= threshold:
            yield ev

batch = [Event("api", 45), Event("db", 210), Event("api", 180)]
print(list(slow_events(batch, 150)))`,
              },
            },
          ],
          keyTakeaways: [
            'Remember generators are single-pass iterators; calling `list(gen)` a second time yields an empty list.',
          ],
        },
        {
          id: 'pycore-m4-quiz',
          type: 'quiz',
          title: 'Generators & OOP Check',
          passScore: 75,
          questions: [
            {
              id: 'pycore-q8',
              prompt: 'After consuming a generator `g = (i for i in range(3))` once with `list(g)`, what does `sum(g)` return?',
              options: ['3', '0', '6', 'StopIteration'],
              correctIndex: 1,
              explanation: 'Once exhausted, an iterator yields zero further items so `sum(g)` returns `0`.',
            },
            {
              id: 'pycore-q9',
              prompt: 'Which dunder methods does `@dataclass` synthesize automatically?',
              options: [
                '`__init__`, `__repr__`, and `__eq__`',
                '`__iter__` and `__next__`',
                '`__enter__` and `__exit__`',
                '`__call__` and `__hash__` only',
              ],
              correctIndex: 0,
              explanation: '`@dataclass` auto-generates initializer, human-readable repr, and field-by-field equality.',
            },
          ],
        },
        {
          id: 'pycore-m4-lab',
          type: 'lab',
          title: 'Lab 4: Filter & Sum Positive Telemetry Stream',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Given a threshold `T` on line 1 and `metric:value` pairs on line 2, filter entries where `value >= T` using a generator and print `count=<c> sum=<s>`.',
          steps: [
            'Parse `threshold = int(lines[0])`.',
            'Yield integer values from `name:num` tokens only when `num >= threshold`.',
            'Compute `count` and `total` cleanly in one pass without keeping a full filtered list.',
          ],
          hints: [
            'Watch out: counting and summing via two passes over a generator fails because pass 1 exhausts it! Accumulate `count += 1; total += v` in one `for v in filtered_stream:` loop.',
          ],
          solutionTakeaway:
            'Accumulating count and sum in one `for` iteration over a generator keeps memory O(1) and avoids iterator exhaustion bugs.',
          starterCode: `import sys

def stream_above(pairs: list[str], threshold: int):
    for item in pairs:
        if ":" not in item:
            continue
        _, raw_val = item.split(":", 1)
        val = int(raw_val)
        if val >= threshold:
            yield val

def evaluate_stream(threshold: int, pairs: list[str]) -> str:
    # TODO: iterate generator once and return "count=<c> sum=<s>"
    return "count=0 sum=0"

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if len(lines) >= 2:
        t = int(lines[0])
        items = lines[1].split()
        print(evaluate_stream(t, items))`,
          testCases: [
            {
              id: 'pycore-m4-tc1',
              input: '100\napi:45 db:210 auth:100 cache:30',
              expectedStdout: 'count=2 sum=310',
            },
            {
              id: 'pycore-m4-tc2',
              input: '50\nping:10 health:20',
              expectedStdout: 'count=0 sum=0',
            },
          ],
        },
      ],
    },
    {
      id: 'pycore-m5',
      title: 'Quick Python Revision & Final Exam',
      summary:
        'Rapid syntax & stdlib cheat sheets, mutable vs immutable trap sheet, flashcards, and timed Final Exam.',
      items: [
        {
          id: 'pycore-m5-rev',
          type: 'revision',
          title: 'Quick Revision: Python Idioms & Trap Sheet',
          estimatedMins: 10,
          summaryPoints: [
            'Initialize mutable default arguments (`list`/`dict`) inside the function from `None`.',
            'Use `.split()` with no argument to collapse arbitrary whitespace cleanly.',
            'Guard shared aliases via `.copy()` or list comprehensions (`[[0]*m for _ in range(n)]`).',
            'Generators are single-pass lazy iterators — iterate once or convert when needed multiple times.',
          ],
          referenceTables: [
            {
              id: 'pycore-idioms-table',
              title: 'Idiomatic Python Patterns Reference',
              headers: ['Anti-Pattern', 'Pythonic Idiom', 'Why Better'],
              rows: [
                ['`def f(x=[]):`', '`def f(x=None): x = [] if x is None else x`', 'Prevents cross-call state sharing'],
                ['`except:`', '`except ValueError as err:`', 'Never hides syntax/bug errors'],
                ['`f = open(p)`', '`with open(p) as f:`', 'Guarantees close on error'],
                ['`s += part` in large loop', '`"".join(parts)`', 'Avoids O(n^2) string reallocation'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Iterating the same generator object twice (`len(list(g))` then `sum(g)`)',
              whyItFails: 'The first iteration advances the generator until StopIteration.',
              fix: 'Consume generators in a single `for` loop accumulating all needed metrics together.',
            },
            {
              mistake: 'Using `==` to compare with `None` or mutable-default `[]`',
              whyItFails: 'Custom objects can override `__eq__`; mutable defaults mutate across calls.',
              fix: 'Use `is None` / `is not None` and initialize containers inside function scope.',
            },
          ],
          flashcards: [
            {
              id: 'pycore-fc-1',
              topicTag: 'Scope',
              front: 'What are the four levels of Python LEGB scope resolution?',
              back: 'Local -> Enclosing function scope -> Global module -> Built-in namespace.',
            },
            {
              id: 'pycore-fc-2',
              topicTag: 'Functions',
              front: 'When is a default parameter like `items=[]` evaluated in Python?',
              back: 'Once at `def` statement execution time when creating the function object.',
            },
            {
              id: 'pycore-fc-3',
              topicTag: 'Strings',
              front: 'What is the difference between `s.split(" ")` and `s.split()` on `"a   b"`?',
              back: '`s.split(" ")` keeps empty tokens `["a", "", "", "b"]`; `s.split()` collapses all whitespace runs to `["a", "b"]`.',
            },
            {
              id: 'pycore-fc-4',
              topicTag: 'Exceptions',
              front: 'When should code live in `try ... else:` rather than at the bottom of `try:`?',
              back: 'Place logic that depends on `try` succeeding in `else:` so errors inside follow-up logic are not caught accidentally by `except`.',
            },
            {
              id: 'pycore-fc-5',
              topicTag: 'Generators',
              front: 'How much peak RAM does `(x * 2 for x in range(10_000_000))` allocate before iteration?',
              back: 'O(1) constant memory — only the generator frame is stored until elements are requested.',
            },
          ],
        },
        {
          id: 'pycore-m5-exam',
          type: 'exam',
          title: 'Final Exam: Clean Python Engineering',
          durationMins: 20,
          passScore: 75,
          questions: [
            {
              id: 'pycore-e1',
              prompt: 'What does this function print when called twice without a second argument?',
              codeSnippet: {
                language: 'python',
                code: `def push(val, box=[]):
    box.append(val)
    return box
print(push(1), push(2))`,
              },
              options: ['`[1] [2]`', '`[1, 2] [1, 2]`', '`[1] [1, 2]`', '`TypeError`'],
              correctIndex: 1,
              explanation: 'Both calls return the same mutated list object `[1, 2]` printed at `print()` time!',
            },
            {
              id: 'pycore-e2',
              prompt: 'Which expression safely creates 4 independent copies of `[0, 0, 0]`?',
              options: ['`[[0] * 3] * 4`', '`[[0] * 3 for _ in range(4)]`', '`dict.fromkeys(range(4), [0]*3)`', '`tuple([0]*3) * 4`'],
              correctIndex: 1,
              explanation: 'List comprehension evaluates `[0] * 3` cleanly once per iteration.',
            },
            {
              id: 'pycore-e3',
              prompt: 'What does `"-".join("  hi   there  ".split())` return?',
              options: ['--hi---there--', 'hi-there', '["hi", "there"]', 'hi there'],
              correctIndex: 1,
              explanation: 'Calling `.split()` with no arguments strips leading/trailing spaces and splits on arbitrary runs -> `["hi", "there"]`, joined to `"hi-there"`.',
            },
            {
              id: 'pycore-e4',
              prompt: 'Why is `with open(path) as f:` recommended over manual `f.close()`?',
              options: [
                'Ensures automatic closure even on early returns or exceptions',
                'Disables UTF-8 decoding',
                'Reads files in binary automatically',
                'Preloads entire drive directory cache',
              ],
              correctIndex: 0,
              explanation: 'Context manager `__exit__` closes handles deterministically on any exit path.',
            },
            {
              id: 'pycore-e5',
              prompt: 'Which structure checks `x in container` in expected O(1) time?',
              options: ['list', 'tuple', 'set', 'range of strings'],
              correctIndex: 2,
              explanation: 'Sets hash items for expected O(1) membership lookups.',
            },
            {
              id: 'pycore-e6',
              prompt: 'What happens on the second iteration of a generator function?',
              options: ['Replays from start', 'Yields nothing (immediately exhausted)', 'Raises MemoryError', 'Doubles outputs'],
              correctIndex: 1,
              explanation: 'Generators are one-shot forward iterators once exhausted.',
            },
          ],
        },
      ],
    },
  ],
};
