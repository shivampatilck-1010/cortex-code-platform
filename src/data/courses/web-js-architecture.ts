import type { Course } from '@/types/learn';

export const webJsCourse: Course = {
  id: 'web-js-architecture',
  slug: 'modern-js-web-architecture',
  title: 'Async JavaScript, Event Loop & Web APIs',
  track: 'Python & DSA',
  category: 'Web Development',
  level: 'Intermediate',
  description:
    'Master modern JavaScript from scratch through async architecture: lexical closures, immutability, URL/JSON serialization, DOM events, the microtask/macrotask Event Loop, Promise combinators, timeouts, debouncing, quick revision sheets, and final exam.',
  estimatedHours: 14,
  instructor: 'Nadia Al-Mansoor',
  instructorInit: 'NA',
  featured: false,
  following: true,
  popularity: 92,
  publishedOrder: 2,
  poster: {
    gradient: 'from-[#0E1729] via-[#152544] to-[#090F1A]',
    accentHex: '#38BDF8',
    secondaryHex: '#2563EB',
    badge: 'NODE.JS · ASYNC WEB',
    kicker: 'EVENT LOOP · PROMISES · DOM',
    headline: 'Async Web Architecture',
    codeSnippet: 'await Promise.allSettled(reqs)',
    motif: 'web',
  },
  attribution: {
    sourceName: 'Adapted from MDN Learn Web Development & JavaScript Guides',
    sourceUrl: 'https://developer.mozilla.org/',
    license: 'CC-BY-SA 2.5',
  },
  modules: [
    {
      id: 'web-m0',
      title: 'JavaScript Core Foundations (From Scratch)',
      summary:
        'Start from block scope (`let`/`const`), value vs reference copying, strict equality, closures, and immutable transforms.',
      items: [
        {
          id: 'web-m0-notes',
          type: 'notes',
          title: 'From Scratch: Scope, References, Closures & Immutability',
          readMins: 10,
          tldr: [
            'Default to `const`; use `let` only for reassigned counters, and avoid `var` due to function-scoping leaks.',
            'Primitives (`string`, `number`, `boolean`) copy by value; objects and arrays copy by reference.',
            'Always compare with strict equality `===` to prevent surprising type-coercion bugs like `0 == ""`.',
          ],
          sections: [
            {
              id: 'scope-and-references',
              heading: 'Block Scope, Strict Equality & Immutable Updates',
              paragraphs: [
                'When passing an array or object into a helper function, mutating properties (`obj.count++`, `arr.push(x)`) mutates the caller object too. Using spread copies (`{ ...state, count: state.count + 1 }` or `[...items, next]`) prevents invisible shared-state bugs across UI renders and async tasks.',
              ],
              table: {
                caption: 'Equality & Binding Reference',
                headers: ['Construct', 'Behavior', 'Guideline'],
                rows: [
                  ['`const` / `let`', 'Block-scoped inside `{ ... }`', 'Prefer `const`; `let` for rebinding'],
                  ['`===` vs `==`', 'No coercion vs implicit coercion', 'Always use `===` and `!==`'],
                  ['`{ ...a }`', 'Shallow object clone', 'Avoid mutating shared props in place'],
                ],
              },
              codeBlock: {
                filename: 'closures_and_spread.js',
                language: 'javascript',
                runnableInIde: true,
                code: `function createCounter(start = 0) {
  let count = start;
  return () => ++count;
}
const nextId = createCounter(10);
console.log(nextId(), nextId());`,
              },
            },
          ],
          keyTakeaways: [
            'Closures retain access to outer lexical bindings even after the outer creator function returns.',
          ],
        },
        {
          id: 'web-m0-quiz',
          type: 'quiz',
          title: 'JS Scope & Reference Semantics Quiz',
          passScore: 75,
          questions: [
            {
              id: 'web-q0',
              prompt: 'Why should `===` always be preferred over `==` in application logic?',
              options: [
                '`==` performs implicit type coercion (`0 == ""` evaluates true)',
                '`===` mutates strings before comparison',
                '`==` skips checking object types in arrays',
                '`===` disables closures',
              ],
              correctIndex: 0,
              explanation: '`===` compares value AND type without coercive surprises.',
            },
            {
              id: 'web-q0b',
              prompt: 'What happens if two variables reference the same array `const b = a; b.push(3)`?',
              options: [
                'Only `b` gains `3`',
                'Both `a` and `b` reflect `3` because variables store object references',
                'JavaScript throws TypeError because `b` is `const`',
                '`a` becomes `undefined`',
              ],
              correctIndex: 1,
              explanation: '`const` locks variable rebinding, NOT mutating properties/elements inside the referenced array.',
            },
          ],
        },
        {
          id: 'web-m0-lab',
          type: 'lab',
          title: 'Lab 1: Immutable Shopping Cart Aggregator',
          estimatedMins: 16,
          language: 'javascript',
          objective:
            'Read lines formatted as `item:price` on stdin, compute total rounded to 2 decimal places plus sorted unique item names, and print JSON `{"items":[...],"total":...}`.',
          steps: [
            'Parse non-empty stdin lines split on `:` into item name and numeric price.',
            'Accumulate total price cleanly and deduplicate names sorted alphabetically.',
            'Return pure JSON using `JSON.stringify` without trailing whitespace errors.',
          ],
          hints: [
            'Round total cleanly using `Number(sum.toFixed(2))` before printing JSON.',
          ],
          solutionTakeaway:
            'Pure reduction (`Set` + `Array.from(...).sort()`) keeps input aggregation side-effect free.',
          starterCode: `const fs = require("fs");

function summarizeCart(lines) {
  // TODO: return { items: sortedUniqueNames, total: roundedTwoDecimals }
  return { items: [], total: 0 };
}

const lines = fs.readFileSync(0, "utf8").split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
console.log(JSON.stringify(summarizeCart(lines)));`,
          testCases: [
            {
              id: 'web-m0-tc1',
              input: 'book:12.50\npen:2.25\nbook:12.50',
              expectedStdout: '{"items":["book","pen"],"total":27.25}',
            },
            {
              id: 'web-m0-tc2',
              input: 'tea:4.00\ncoffee:6.50',
              expectedStdout: '{"items":["coffee","tea"],"total":10.5}',
            },
          ],
        },
      ],
    },
    {
      id: 'web-m1',
      title: 'Microtasks, Promises & Deterministic Parsing',
      summary:
        'Master the Event Loop priority order (sync stack -> microtask queue -> macrotasks) and safe URL / JSON parsing.',
      items: [
        {
          id: 'web-m1-notes',
          type: 'notes',
          title: 'Call Stack, Microtasks & Promise Combinators',
          readMins: 9,
          tldr: [
            'Microtasks (`Promise.then`, `queueMicrotask`) always drain completely before the next macrotask timer (`setTimeout`) executes.',
            '`Promise.all` fails fast on the first rejection; `Promise.allSettled` collects every settled outcome.',
            'Decode untrusted URL query strings with `URLSearchParams` rather than brittle string slicing.',
          ],
          sections: [
            {
              id: 'microtask-priority',
              heading: 'Why Promises Run Before setTimeout(fn, 0)',
              paragraphs: [
                'JavaScript runs on a single thread per worker/tab, coordinating concurrency with two task queues. After synchronous Call Stack execution finishes, the Event Loop drains EVERY callback sitting in the Microtask Queue before touching timers or I/O callbacks in the Macrotask Queue.',
              ],
              workedExample: {
                title: 'Event Loop Priority Trace',
                input: 'console.log("sync1"); setTimeout(fn, 0); Promise.resolve().then(p); console.log("sync2")',
                walkthroughSteps: [
                  'Execute synchronous stack top-to-bottom -> outputs `"sync1"`, schedules macrotask `setTimeout`, queues microtask `Promise.then`, outputs `"sync2"`.',
                  'Call stack empties -> drain entire microtask queue -> outputs `"microtask"`.',
                  'Pick next macrotask -> executes `setTimeout` callback -> outputs `"timer"`.',
                ],
                output: 'sync1 -> sync2 -> microtask -> timer',
              },
              codeBlock: {
                filename: 'event_loop.js',
                language: 'javascript',
                runnableInIde: true,
                code: `console.log("sync 1");
Promise.resolve().then(() => console.log("microtask"));
setTimeout(() => console.log("macrotask"), 0);
console.log("sync 2");`,
              },
            },
          ],
          keyTakeaways: [
            'Use `Promise.allSettled` when partial failures should not abort independent requests.',
          ],
        },
        {
          id: 'web-m1-quiz',
          type: 'quiz',
          title: 'Event Loop Ordering Check',
          passScore: 75,
          questions: [
            {
              id: 'web-q1',
              prompt: 'In Node.js/browsers, what runs immediately after the current synchronous call stack finishes?',
              options: ['The entire microtask queue', 'The oldest setTimeout callback', 'requestAnimationFrame only', 'Garbage collection pause'],
              correctIndex: 0,
              explanation: 'The microtask queue drains completely at the end of every task before any timer macrotask runs.',
            },
            {
              id: 'web-q2',
              prompt: 'Which Promise combinator waits for every input promise without rejecting early?',
              options: ['Promise.race', 'Promise.all', 'Promise.allSettled', 'Promise.any'],
              correctIndex: 2,
              explanation: '`Promise.allSettled` always resolves once every promise is fulfilled or rejected.',
            },
          ],
        },
        {
          id: 'web-m1-lab',
          type: 'lab',
          title: 'Lab 2: Parse Query String Parameters Safely',
          estimatedMins: 15,
          language: 'javascript',
          objective:
            'Read a raw URL query string like `a=1&b=hello&a=2` from stdin, keep the last value per key sorted by key, and print JSON.',
          steps: [
            'Strip a leading `?` if present and handle empty input cleanly.',
            'Decode keys/values using `URLSearchParams`.',
            'Sort keys lexicographically and print `JSON.stringify(result)`.',
          ],
          hints: [
            'Iterate `for (const [k, v] of new URLSearchParams(cleaned))` into a map, then sort keys via `Object.keys(map).sort()`.',
          ],
          solutionTakeaway:
            '`URLSearchParams` percent-decodes parameters according to WHATWG standards without manual regex fragility.',
          starterCode: `const fs = require("fs");

function parseSortedQuery(raw) {
  // TODO: parse query params with URLSearchParams and return key-sorted object
  return {};
}

const input = fs.readFileSync(0, "utf8").trim();
console.log(JSON.stringify(parseSortedQuery(input)));`,
          testCases: [
            {
              id: 'web-tc-1',
              input: '?b=two&a=one',
              expectedStdout: '{"a":"one","b":"two"}',
            },
            {
              id: 'web-tc-2',
              input: 'course=learn&tab=notes',
              expectedStdout: '{"course":"learn","tab":"notes"}',
            },
          ],
        },
      ],
    },
    {
      id: 'web-m2',
      title: 'Async/Await Resilience, Timeouts & Rate Control',
      summary:
        'Prevent hung fetches with `AbortController`, isolate batch failures safely, and reason about debouncing and error boundaries.',
      items: [
        {
          id: 'web-m2-notes',
          type: 'notes',
          title: 'Async Error Boundaries, AbortController & Combinators',
          readMins: 9,
          tldr: [
            'Inside `async` functions, awaiting sequential operations needlessly (`await a(); await b()`) serializes independent I/O; launch concurrently with `Promise.all([a(), b()])`.',
            'Always wire `AbortController` + `clearTimeout` around external `fetch()` calls so hung endpoints free client sockets.',
          ],
          sections: [
            {
              id: 'concurrent-await',
              heading: 'Avoiding Sequential Async Waterfalls',
              paragraphs: [
                'Calling `const user = await fetchUser(); const courses = await fetchCourses();` doubles latency when the second request does not depend on the first. Launching both Promises upfront and awaiting `Promise.all` executes both network requests in parallel.',
              ],
              codeBlock: {
                filename: 'promise_combinators.js',
                language: 'javascript',
                runnableInIde: true,
                code: `async function inspectAll() {
  const outcomes = await Promise.allSettled([
    Promise.resolve("ok-user"),
    Promise.reject(new Error("timeout")),
  ]);
  console.log(outcomes.map((o) => o.status));
}
inspectAll();`,
              },
            },
          ],
          keyTakeaways: [
            'Clean up timers in `finally` blocks after `AbortController` requests finish so stale timeouts never leak.',
          ],
        },
        {
          id: 'web-m2-lab',
          type: 'lab',
          title: 'Lab 3: Event Log Debounce Filter Simulator',
          estimatedMins: 16,
          language: 'javascript',
          objective:
            'Given a cooldown window `W` on line 1 and timestamped events `ts:val` on line 2, simulate leading throttle: emit a value only when `(ts - lastAcceptedTs) >= W` (always accepting the first event), and print space-joined emitted values.',
          steps: [
            'Parse cooldown `W` and split event pairs `ts:val`.',
            'Track `lastTs = -Infinity`; accept an item whenever `ts - lastTs >= W` and update `lastTs = ts`.',
            'Join accepted values cleanly with a single space.',
          ],
          hints: [
            'Initialize `lastAccepted = -Infinity` so timestamp `0` or any positive first timestamp always qualifies.',
          ],
          solutionTakeaway:
            'Rate-limiting and debounce timestamp gates protect event handlers and backend APIs from burst storms.',
          starterCode: `const fs = require("fs");

function throttleEvents(cooldown, tokens) {
  // TODO: accept token "ts:val" iff Number(ts) - lastAccepted >= cooldown
  return [];
}

const lines = fs.readFileSync(0, "utf8").split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
if (lines.length >= 2) {
  const w = Number(lines[0]);
  const tokens = lines[1].split(/\\s+/);
  console.log(throttleEvents(w, tokens).join(" "));
}`,
          testCases: [
            {
              id: 'web-m2-tc1',
              input: '100\n0:a 40:b 100:c 150:d 210:e',
              expectedStdout: 'a c e',
            },
            {
              id: 'web-m2-tc2',
              input: '50\n10:x 20:y 65:z',
              expectedStdout: 'x z',
            },
          ],
        },
      ],
    },
    {
      id: 'web-m3',
      title: 'Quick Web & Async JS Revision & Final Exam',
      summary:
        'Rapid Event Loop priority sheets, Promise combinators table, flashcards, and timed Final Exam.',
      items: [
        {
          id: 'web-m3-rev',
          type: 'revision',
          title: 'Quick Revision: Event Loop & Promise Cheat Sheet',
          estimatedMins: 8,
          summaryPoints: [
            'Order of execution: Call Stack (sync) -> ENTIRE Microtask Queue (`Promise.then`, `queueMicrotask`) -> Next Macrotask (`setTimeout`).',
            '`Promise.all` fails fast; `Promise.allSettled` awaits all; `Promise.any` resolves on first success.',
            'Use `URLSearchParams` for safe query decoding and `===` for strict non-coercing checks.',
          ],
          referenceTables: [
            {
              id: 'web-promise-table',
              title: 'Promise Combinator Semantics',
              headers: ['Combinator', 'Resolves When...', 'Rejects When...'],
              rows: [
                ['`Promise.all(list)`', 'Every promise fulfills', 'First rejection occurs (fail-fast)'],
                ['`Promise.allSettled(list)`', 'All settle (fulfilled or rejected)', 'Never rejects directly'],
                ['`Promise.race(list)`', 'First settles as fulfilled', 'First settles as rejected'],
                ['`Promise.any(list)`', 'First fulfills cleanly', 'ALL reject (`AggregateError`)'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Awaiting independent `fetch()` calls sequentially inside a loop',
              whyItFails: 'Total wait time becomes the sum of every request round-trip instead of the max.',
              fix: 'Map inputs into an array of promises and await `Promise.all` / `Promise.allSettled`.',
            },
          ],
          flashcards: [
            {
              id: 'web-fc-1',
              topicTag: 'Event Loop',
              front: 'What drains between the synchronous stack finishing and a `setTimeout(fn, 0)` firing?',
              back: 'Every pending callback in the Microtask Queue (`Promise.then`, `queueMicrotask`, async continuations).',
            },
            {
              id: 'web-fc-2',
              topicTag: 'Scope',
              front: 'Does `const obj = { n: 1 }` prevent changing `obj.n = 2`?',
              back: 'No. `const` prevents rebinding `obj` to a different reference, not mutating its properties.',
            },
            {
              id: 'web-fc-3',
              topicTag: 'Promises',
              front: 'Why use `Promise.allSettled` for batch dashboard telemetry instead of `Promise.all`?',
              back: 'One failed widget API call will not discard results from all other healthy endpoints.',
            },
            {
              id: 'web-fc-4',
              topicTag: 'Parsing',
              front: 'How do you parse `?a=1&b=hello%20world` cleanly in Node & browsers?',
              back: 'Wrap the query string in `new URLSearchParams(query)`.',
            },
          ],
        },
        {
          id: 'web-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Modern Async JavaScript',
          durationMins: 18,
          passScore: 75,
          questions: [
            {
              id: 'web-fe-1',
              prompt: 'In what exact order are logs printed by this script?',
              codeSnippet: {
                language: 'javascript',
                code: `console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");`,
              },
              options: ['A, B, C, D', 'A, D, C, B', 'C, A, D, B', 'A, D, B, C'],
              correctIndex: 1,
              explanation: 'Sync stack runs A and D -> Microtask queue drains C -> Macrotask timer fires B.',
            },
            {
              id: 'web-fe-2',
              prompt: 'Which Promise helper resolves even if 1 out of 5 requests fails with an HTTP 500 error?',
              options: ['`Promise.all`', '`Promise.allSettled`', '`Promise.resolve`', '`Promise.reject`'],
              correctIndex: 1,
              explanation: '`Promise.allSettled` returns `{ status: "fulfilled" | "rejected" }` entries for every input.',
            },
            {
              id: 'web-fe-3',
              prompt: 'Which comparison evaluates to `false` in JavaScript?',
              options: ['`0 == ""`', '`null == undefined`', '`0 === "0"`', '`"5" == 5`'],
              correctIndex: 2,
              explanation: 'Strict equality `===` never coerces types, so number `0` !== string `"0"`.',
            },
            {
              id: 'web-fe-4',
              prompt: 'Why pair `AbortController` with `setTimeout` around external `fetch()` calls?',
              options: [
                'To automatically cache responses in IndexedDB',
                'To abort stalled network requests deterministically after a deadline',
                'To skip TLS certificate verification',
                'To execute code inside CSS animations',
              ],
              correctIndex: 1,
              explanation: 'Passing `controller.signal` to `fetch` cancels hung sockets on timeout.',
            },
          ],
        },
      ],
    },
  ],
};
