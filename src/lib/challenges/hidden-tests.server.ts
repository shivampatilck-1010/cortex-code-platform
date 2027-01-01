import type { TestCase } from '../execution/types';

// Server-only hidden test cases extracted from challenge data files.
// Never import this module from client components or browser bundles.
export const HIDDEN_TEST_CASES: Record<string, TestCase[]> = {
  "two-sum": [
    {
      "id": "tc-3",
      "name": "Hidden Case: Duplicates",
      "stdin": "3 3\n6",
      "expectedStdout": "[0, 1]",
      "isHidden": true
    },
    {
      "id": "tc-4",
      "name": "Hidden Case: Negative Numbers",
      "stdin": "-1 -2 -3 -4 -5\n-8",
      "expectedStdout": "[2, 4]",
      "isHidden": true
    }
  ],
  "valid-palindrome": [
    {
      "id": "pal-3",
      "name": "Single Character",
      "stdin": "a",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "max-subarray": [
    {
      "id": "sub-2",
      "name": "All Negative",
      "stdin": "-5 -2 -8 -1",
      "expectedStdout": "-1",
      "isHidden": true
    }
  ],
  "best-time-to-buy-sell-stock": [
    {
      "id": "stock-3",
      "name": "Single Day",
      "stdin": "5",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "valid-parentheses": [
    {
      "id": "paren-3",
      "name": "Nested Valid",
      "stdin": "{[()]}",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "binary-search-target": [
    {
      "id": "bs-3",
      "name": "Single Element Found",
      "stdin": "7\n7",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "longest-substring-unique": [
    {
      "id": "lswrc-3",
      "name": "Mixed Window Shift",
      "stdin": "pwwkew",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "coin-change-min-coins": [
    {
      "id": "cc-3",
      "name": "Zero Amount",
      "stdin": "1 5\n0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "fizzbuzz-sequence": [
    {
      "id": "fb-2",
      "name": "Up to 15",
      "stdin": "15",
      "expectedStdout": "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz",
      "isHidden": true
    }
  ],
  "prime-sieve-count": [
    {
      "id": "cp-3",
      "name": "Primes Below 100",
      "stdin": "100",
      "expectedStdout": "25",
      "isHidden": true
    }
  ],
  "fibonacci-memoized": [
    {
      "id": "fib-3",
      "name": "F(0)",
      "stdin": "0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "run-length-encoding": [
    {
      "id": "rle-3",
      "name": "Double-Digit Run",
      "stdin": "aaaaaaaaaaaa",
      "expectedStdout": "a12",
      "isHidden": true
    }
  ],
  "matrix-spiral-traversal": [
    {
      "id": "sm-2",
      "name": "2x4 Matrix",
      "stdin": "2 4\n1 2 3 4\n5 6 7 8",
      "expectedStdout": "1 2 3 4 8 7 6 5",
      "isHidden": true
    }
  ],
  "prog-collatz-step-counter": [
    {
      "id": "px1-3",
      "name": "Twenty-Seven",
      "stdin": "27",
      "expectedStdout": "111",
      "isHidden": true
    }
  ],
  "prog-ascii-caesar-cipher": [
    {
      "id": "px2-3",
      "name": "Large Shift",
      "stdin": "55\nZebra 123!",
      "expectedStdout": "Cheud 123!",
      "isHidden": true
    }
  ],
  "prog-snake-to-camel-case": [
    {
      "id": "px3-3",
      "name": "Single Word",
      "stdin": "status",
      "expectedStdout": "status",
      "isHidden": true
    }
  ],
  "prog-vowel-consonant-tally": [
    {
      "id": "px4-3",
      "name": "All Vowels Upper",
      "stdin": "AEIOU aeiou",
      "expectedStdout": "10 0",
      "isHidden": true
    }
  ],
  "prog-armstrong-range-finder": [
    {
      "id": "px5-3",
      "name": "Large Range",
      "stdin": "0 10000",
      "expectedStdout": "0 1 2 3 4 5 6 7 8 9 153 370 371 407 1634 8208 9474",
      "isHidden": true
    }
  ],
  "prog-title-case-formatter": [
    {
      "id": "px6-3",
      "name": "Single Word",
      "stdin": "AN",
      "expectedStdout": "An",
      "isHidden": true
    }
  ],
  "prog-digit-root-reducer": [
    {
      "id": "px7-3",
      "name": "Huge Integer",
      "stdin": "999999999999999999999999999999",
      "expectedStdout": "9 2",
      "isHidden": true
    }
  ],
  "prog-ipv4-octet-validator": [
    {
      "id": "px8-3",
      "name": "Trailing Dot",
      "stdin": "10.0.0.1.",
      "expectedStdout": "INVALID",
      "isHidden": true
    }
  ],
  "prog-pascals-triangle-row": [
    {
      "id": "px9-3",
      "name": "Row 10",
      "stdin": "10",
      "expectedStdout": "1 10 45 120 210 252 210 120 45 10 1",
      "isHidden": true
    }
  ],
  "prog-balanced-tag-stripper": [
    {
      "id": "px10-3",
      "name": "No Tags",
      "stdin": "  Plain   text  only  ",
      "expectedStdout": "Plain text only",
      "isHidden": true
    }
  ],
  "prog-roman-numeral-converter": [
    {
      "id": "px11-3",
      "name": "Maximum Value",
      "stdin": "3999",
      "expectedStdout": "MMMCMXCIX",
      "isHidden": true
    }
  ],
  "prog-roman-to-decimal-parser": [
    {
      "id": "px12-3",
      "name": "Valid Subtractive",
      "stdin": "CDXLIV",
      "expectedStdout": "444",
      "isHidden": true
    }
  ],
  "prog-ini-config-parser": [
    {
      "id": "px13-3",
      "name": "Comments And Semicolon",
      "stdin": "4 2\n[auth]\n; secret disabled\nmode=jwt\nmode = oauth2\nauth.mode\nmissing.key",
      "expectedStdout": "oauth2\nNOT_FOUND",
      "isHidden": true
    }
  ],
  "prog-csv-quoted-field-splitter": [
    {
      "id": "px14-3",
      "name": "All Quoted",
      "stdin": "\"alpha,1\",\"beta \"\"2\"\"\",\"\"",
      "expectedStdout": "[alpha,1]\n[beta \"2\"]\n[]",
      "isHidden": true
    }
  ],
  "prog-semver-comparator": [
    {
      "id": "px15-3",
      "name": "Mixed Ordering",
      "stdin": "5\n1.2.3-rc.2\n1.2.3-rc.10\n1.2.3\n1.2.3-beta\n1.2.2",
      "expectedStdout": "1.2.2\n1.2.3-beta\n1.2.3-rc.2\n1.2.3-rc.10\n1.2.3",
      "isHidden": true
    }
  ],
  "prog-url-query-canonicalizer": [
    {
      "id": "px16-3",
      "name": "Empty Flag Param",
      "stdin": "debug&&page=3&flag",
      "expectedStdout": "debug=&flag=&page=3",
      "isHidden": true
    }
  ],
  "prog-glob-wildcard-checker": [
    {
      "id": "px17-3",
      "name": "Multi Star",
      "stdin": "a*b?c*\naXXbYcZZ",
      "expectedStdout": "MATCH",
      "isHidden": true
    }
  ],
  "prog-morse-code-translator": [
    {
      "id": "px18-3",
      "name": "Single Word SOS",
      "stdin": "... --- ...",
      "expectedStdout": "SOS",
      "isHidden": true
    }
  ],
  "prog-run-length-decoder": [
    {
      "id": "px19-3",
      "name": "No Counts",
      "stdin": "abcdef",
      "expectedStdout": "abcdef",
      "isHidden": true
    }
  ],
  "prog-arithmetic-expr-evaluator": [
    {
      "id": "px20-3",
      "name": "Nested Parens",
      "stdin": "((12 + 8) * (5 - 2)) / (3 + 3)",
      "expectedStdout": "10",
      "isHidden": true
    }
  ],
  "prog-nested-json-path-lookup": [
    {
      "id": "px21-3",
      "name": "Missing Index",
      "stdin": "{\"items\":[10,20]}\nitems.5",
      "expectedStdout": "MISSING",
      "isHidden": true
    }
  ],
  "prog-markdown-table-aligner": [
    {
      "id": "px22-3",
      "name": "No Outer Pipes",
      "stdin": "4\nKey|Value\n---|---\ntimeout_ms|5000\nid|7",
      "expectedStdout": "| Key        | Value |\n| ---------- | ----- |\n| timeout_ms | 5000  |\n| id         | 7     |",
      "isHidden": true
    }
  ],
  "prog-gcd-lcm-pair": [
    {
      "id": "px23-3",
      "name": "Five Values",
      "stdin": "15 25 35 45 75",
      "expectedStdout": "5 1575",
      "isHidden": true
    }
  ],
  "prog-base-converter-radix": [
    {
      "id": "px24-3",
      "name": "Zero Edge",
      "stdin": "0 8 16",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "prog-perfect-abundant-classifier": [
    {
      "id": "px25-3",
      "name": "Large Perfect",
      "stdin": "33550336",
      "expectedStdout": "PERFECT 33550336",
      "isHidden": true
    }
  ],
  "prog-prime-factor-exponent-list": [
    {
      "id": "px26-3",
      "name": "Large Semi-Prime",
      "stdin": "999999999989",
      "expectedStdout": "999999999989^1",
      "isHidden": true
    }
  ],
  "prog-pythagorean-triple-counter": [
    {
      "id": "px27-3",
      "name": "Up to 1000",
      "stdin": "1000",
      "expectedStdout": "158",
      "isHidden": true
    }
  ],
  "prog-trailing-factorial-zeros": [
    {
      "id": "px28-3",
      "name": "Trillion Factorial",
      "stdin": "1000000000000",
      "expectedStdout": "249999999997",
      "isHidden": true
    }
  ],
  "prog-kaprekar-routine-steps": [
    {
      "id": "px29-3",
      "name": "Already Constant",
      "stdin": "6174",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "prog-harmonic-fraction-sum": [
    {
      "id": "px30-3",
      "name": "H(15)",
      "stdin": "15",
      "expectedStdout": "1195757/360360",
      "isHidden": true
    }
  ],
  "prog-modular-exponentiation": [
    {
      "id": "px31-3",
      "name": "Large Exponent",
      "stdin": "123456789 987654321012345 1000000007",
      "expectedStdout": "728012239",
      "isHidden": true
    }
  ],
  "prog-extended-euclid-inverse": [
    {
      "id": "px32-3",
      "name": "Large Composite Mod",
      "stdin": "1234567 1000000009",
      "expectedStdout": "718538571",
      "isHidden": true
    }
  ],
  "prog-euler-totient-value": [
    {
      "id": "px33-3",
      "name": "Phi of Large Composite",
      "stdin": "9876543210",
      "expectedStdout": "2478812160",
      "isHidden": true
    }
  ],
  "prog-segmented-prime-range": [
    {
      "id": "px34-3",
      "name": "High Range",
      "stdin": "999900000 1000000000",
      "expectedStdout": "4831757464474",
      "isHidden": true
    }
  ],
  "prog-binomial-mod-prime": [
    {
      "id": "px35-3",
      "name": "Out of Bounds k",
      "stdin": "5 8 13",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "prog-matrix-fibonacci-mod": [
    {
      "id": "px36-3",
      "name": "F(10^15)",
      "stdin": "1000000000000000",
      "expectedStdout": "648325137",
      "isHidden": true
    }
  ],
  "prog-repeating-decimal-cycle": [
    {
      "id": "px37-3",
      "name": "Mixed Prefix And Cycle",
      "stdin": "4 333",
      "expectedStdout": "0.(012)",
      "isHidden": true
    }
  ],
  "prog-chinese-remainder-pair": [
    {
      "id": "px38-3",
      "name": "Consistent Non-Coprime",
      "stdin": "3\n3 6\n5 8\n1 10",
      "expectedStdout": "21 120",
      "isHidden": true
    }
  ],
  "prog-gaussian-linear-solver": [
    {
      "id": "px39-3",
      "name": "3x3 System",
      "stdin": "3\n2 1 -1 8\n-3 -1 2 -11\n-2 1 2 -3",
      "expectedStdout": "2.00 3.00 -1.00",
      "isHidden": true
    }
  ],
  "prog-polynomial-derivative-eval": [
    {
      "id": "px40-3",
      "name": "Combine And Cancel",
      "stdin": "x^2 + 3x^2 - 4x + 7\n-3",
      "expectedStdout": "8x-4\n-28",
      "isHidden": true
    }
  ],
  "prog-matrix-transpose-display": [
    {
      "id": "px41-3",
      "name": "3x3 Negative",
      "stdin": "3 3\n-1 0 5\n2 -3 4\n7 8 -9",
      "expectedStdout": "-1 2 7\n0 -3 8\n5 4 -9",
      "isHidden": true
    }
  ],
  "prog-matrix-diagonal-sums": [
    {
      "id": "px42-3",
      "name": "1x1 Matrix",
      "stdin": "1\n7",
      "expectedStdout": "7 7 7",
      "isHidden": true
    }
  ],
  "prog-toeplitz-grid-check": [
    {
      "id": "px43-3",
      "name": "Single Row",
      "stdin": "1 5\n7 8 9 10 11",
      "expectedStdout": "TRUE",
      "isHidden": true
    }
  ],
  "prog-row-col-saddle-point": [
    {
      "id": "px44-3",
      "name": "3x4 Matrix",
      "stdin": "3 4\n1 10 4 2\n9 3 8 7\n15 16 17 12",
      "expectedStdout": "12",
      "isHidden": true
    }
  ],
  "prog-magic-square-verifier": [
    {
      "id": "px45-3",
      "name": "4x4 Magic Square",
      "stdin": "4\n16 2 3 13\n5 11 10 8\n9 7 6 12\n4 14 15 1",
      "expectedStdout": "MAGIC",
      "isHidden": true
    }
  ],
  "prog-grid-boundary-perimeter": [
    {
      "id": "px46-3",
      "name": "4x2 Tall Matrix",
      "stdin": "4 2\n1 2\n3 4\n5 6\n7 8",
      "expectedStdout": "36",
      "isHidden": true
    }
  ],
  "prog-checkerboard-pattern-fill": [
    {
      "id": "px47-3",
      "name": "5x5 Binary",
      "stdin": "5 5 1 0",
      "expectedStdout": "10101\n01010\n10101\n01010\n10101",
      "isHidden": true
    }
  ],
  "prog-matrix-clockwise-rotate": [
    {
      "id": "px48-3",
      "name": "Five Turns",
      "stdin": "3 5\n10 20 30\n40 50 60\n70 80 90",
      "expectedStdout": "70 40 10\n80 50 20\n90 60 30",
      "isHidden": true
    }
  ],
  "prog-diagonal-zigzag-scan": [
    {
      "id": "px49-3",
      "name": "4x2 Tall Grid",
      "stdin": "4 2\n1 2\n3 4\n5 6\n7 8",
      "expectedStdout": "1 2 3 5 4 6 7 8",
      "isHidden": true
    }
  ],
  "prog-conway-life-step": [
    {
      "id": "px50-3",
      "name": "Still Block",
      "stdin": "4 4 10\n0000\n0110\n0110\n0000",
      "expectedStdout": "0000\n0110\n0110\n0000",
      "isHidden": true
    }
  ],
  "prog-minesweeper-clue-grid": [
    {
      "id": "px51-3",
      "name": "All Safe",
      "stdin": "2 3\n...\n...",
      "expectedStdout": "000\n000",
      "isHidden": true
    }
  ],
  "prog-robot-bounded-walk": [
    {
      "id": "px52-3",
      "name": "Boundary Clamp",
      "stdin": "2 2\n..\n..\nFFFFRFFFFFRFFFF",
      "expectedStdout": "1 1 S",
      "isHidden": true
    }
  ],
  "prog-sudoku-board-validator": [
    {
      "id": "px53-3",
      "name": "Empty Board",
      "stdin": ".........\n.........\n.........\n.........\n.........\n.........\n.........\n.........\n.........",
      "expectedStdout": "VALID",
      "isHidden": true
    }
  ],
  "prog-matrix-zero-cross-fill": [
    {
      "id": "px54-3",
      "name": "No Zeros",
      "stdin": "2 2\n5 6\n7 8",
      "expectedStdout": "5 6\n7 8",
      "isHidden": true
    }
  ],
  "prog-submatrix-box-blur": [
    {
      "id": "px55-3",
      "name": "3x4 Mixed",
      "stdin": "3 4\n0 10 20 30\n40 50 60 70\n80 90 100 110",
      "expectedStdout": "25 30 40 45\n45 50 60 65\n65 70 80 85",
      "isHidden": true
    }
  ],
  "prog-sandpile-topple-sim": [
    {
      "id": "px56-3",
      "name": "Cascade 5x5",
      "stdin": "5\n0 0 0 0 0\n0 4 4 4 0\n0 4 12 4 0\n0 4 4 4 0\n0 0 0 0 0",
      "expectedStdout": "0 2 3 2 0\n2 2 2 2 2\n3 2 0 2 3\n2 2 2 2 2\n0 2 3 2 0",
      "isHidden": true
    }
  ],
  "prog-laser-mirror-bounce": [
    {
      "id": "px57-3",
      "name": "Cycle Box",
      "stdin": "3 3\n\\\\./\n...\n/..\\\\",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "prog-falling-blocks-gravity": [
    {
      "id": "px58-3",
      "name": "Multi-Shelf Stack",
      "stdin": "6 4\n####\n*..*\n.#.#\n....\n.**.\n#..#",
      "expectedStdout": "#..#\n*..*\n.#..\n.##.\n.**#\n#..#",
      "isHidden": true
    }
  ],
  "prog-leap-year-calendar-days": [
    {
      "id": "px59-3",
      "name": "400-Year Leap",
      "stdin": "2000 2",
      "expectedStdout": "29",
      "isHidden": true
    }
  ],
  "prog-duration-hms-formatter": [
    {
      "id": "px60-3",
      "name": "Over 100 Hours",
      "stdin": "360059",
      "expectedStdout": "100:00:59",
      "isHidden": true
    }
  ],
  "prog-twelve-to-twentyfour-clock": [
    {
      "id": "px61-3",
      "name": "Noon Hour",
      "stdin": "12:00:01 PM",
      "expectedStdout": "12:00:01",
      "isHidden": true
    }
  ],
  "prog-ordinal-suffix-formatter": [
    {
      "id": "px62-3",
      "name": "Single Value",
      "stdin": "42",
      "expectedStdout": "42nd",
      "isHidden": true
    }
  ],
  "prog-human-byte-size-unit": [
    {
      "id": "px63-3",
      "name": "Terabytes",
      "stdin": "5497558138880",
      "expectedStdout": "5.00 TiB",
      "isHidden": true
    }
  ],
  "prog-recursive-digit-sum": [
    {
      "id": "px64-3",
      "name": "Huge Repetition",
      "stdin": "9875 100000000",
      "expectedStdout": "2",
      "isHidden": true
    }
  ],
  "prog-word-frequency-histogram": [
    {
      "id": "px65-3",
      "name": "Punctuation Noise",
      "stdin": "4\nAPI-v2; api... SDK! sdk? api, sdk, web.",
      "expectedStdout": "api: 3\nsdk: 3\nv: 1\nweb: 1",
      "isHidden": true
    }
  ],
  "prog-iso-date-day-offset": [
    {
      "id": "px66-3",
      "name": "Large Forward Jump",
      "stdin": "2000-01-01 10000",
      "expectedStdout": "2027-05-19",
      "isHidden": true
    }
  ],
  "prog-business-days-counter": [
    {
      "id": "px67-3",
      "name": "Multi-Year Span",
      "stdin": "2020-01-01 2026-12-31",
      "expectedStdout": "1827",
      "isHidden": true
    }
  ],
  "prog-timezone-meeting-overlap": [
    {
      "id": "px68-3",
      "name": "Three Global Hubs",
      "stdin": "3\n-5 0 2",
      "expectedStdout": "60",
      "isHidden": true
    }
  ],
  "prog-log-level-aggregator": [
    {
      "id": "px69-3",
      "name": "Three Services",
      "stdin": "5\n[WARN] worker: queue high\n[INFO] api: ready\n[ERROR] api: panic\n[INFO] db: connected\n[WARN] db: pool 80%",
      "expectedStdout": "api INFO=1 WARN=0 ERROR=1\ndb INFO=1 WARN=1 ERROR=0\nworker INFO=0 WARN=1 ERROR=0",
      "isHidden": true
    }
  ],
  "prog-text-line-word-wrapper": [
    {
      "id": "px70-3",
      "name": "Exact Boundary",
      "stdin": "10\nalpha beta gamma delt",
      "expectedStdout": "alpha beta\ngamma delt",
      "isHidden": true
    }
  ],
  "prog-hanoi-move-sequence": [
    {
      "id": "px71-3",
      "name": "Five Disks",
      "stdin": "5",
      "expectedStdout": "A->C\nA->B\nC->B\nA->C\nB->A\nB->C\nA->C\nA->B\nC->B\nC->A\nB->A\nC->B\nA->C\nA->B\nC->B\nA->C\nB->A\nB->C\nA->C\nB->A\nC->B\nC->A\nB->A\nB->C\nA->C\nA->B\nC->B\nA->C\nB->A\nB->C\nA->C\nTOTAL 31",
      "isHidden": true
    }
  ],
  "prog-nested-list-flattener": [
    {
      "id": "px72-3",
      "name": "Single Negatives",
      "stdin": "[[-10],20,[30,[-40]]]",
      "expectedStdout": "-10 20 30 -40",
      "isHidden": true
    }
  ],
  "prog-curried-pipeline-reducer": [
    {
      "id": "px73-3",
      "name": "Multi-Stage Max",
      "stdin": "10 -3 4 7 0\n4\nMAP_ADD 5\nFILTER_EVEN\nMAP_MUL 3\nREDUCE_MAX",
      "expectedStdout": "36",
      "isHidden": true
    }
  ],
  "prog-cron-next-minute-matcher": [
    {
      "id": "px74-3",
      "name": "Stepped Range",
      "stdin": "10-50/20 14,16\n14:30",
      "expectedStdout": "14:50",
      "isHidden": true
    }
  ],
  "prog-knights-tour-validator": [
    {
      "id": "px75-3",
      "name": "Wrong Start Cell",
      "stdin": "5\n1 11 16 5 20\n17 4 19 10 15\n12 0 8 21 6\n3 18 23 14 9\n24 13 2 7 22",
      "expectedStdout": "INVALID_TOUR",
      "isHidden": true
    }
  ],
  "prog-n-queens-placement-count": [
    {
      "id": "px76-3",
      "name": "10 Queens",
      "stdin": "10",
      "expectedStdout": "724",
      "isHidden": true
    }
  ],
  "prog-diff-line-patch-summarizer": [
    {
      "id": "px77-3",
      "name": "Reordered And Shared",
      "stdin": "5 4\nalpha\nbeta\ngamma\ndelta\nepsilon\nbeta\ndelta\nomega\nepsilon",
      "expectedStdout": "+1 -2 =3",
      "isHidden": true
    }
  ],
  "contains-duplicate-check": [
    {
      "id": "contains-duplicate-check-3",
      "name": "Negative Duplicate",
      "stdin": "-5 0 3 -5 9",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "valid-anagram-check": [
    {
      "id": "valid-anagram-check-3",
      "name": "Different Lengths",
      "stdin": "abc\nabcd",
      "expectedStdout": "false",
      "isHidden": true
    }
  ],
  "move-zeroes-end": [
    {
      "id": "move-zeroes-end-3",
      "name": "No Zeroes",
      "stdin": "4 -2 7 1",
      "expectedStdout": "4 -2 7 1",
      "isHidden": true
    }
  ],
  "remove-duplicates-sorted-array": [
    {
      "id": "remove-duplicates-sorted-array-3",
      "name": "Negative Values",
      "stdin": "-3 -3 -1 0 0 2",
      "expectedStdout": "-3 -1 0 2",
      "isHidden": true
    }
  ],
  "majority-element-vote": [
    {
      "id": "majority-element-vote-3",
      "name": "Negative Majority",
      "stdin": "4 -1 -1 2 -1",
      "expectedStdout": "-1",
      "isHidden": true
    }
  ],
  "missing-number-range": [
    {
      "id": "missing-number-range-3",
      "name": "Missing Zero",
      "stdin": "1 2 3",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "intersection-two-arrays-unique": [
    {
      "id": "intersection-two-arrays-unique-3",
      "name": "Disjoint",
      "stdin": "1 3 5\n2 4 6",
      "expectedStdout": "-1",
      "isHidden": true
    }
  ],
  "running-sum-prefix": [
    {
      "id": "running-sum-prefix-3",
      "name": "With Negatives",
      "stdin": "5 -2 4 -7 3",
      "expectedStdout": "5 3 7 0 3",
      "isHidden": true
    }
  ],
  "pivot-equilibrium-index": [
    {
      "id": "pivot-equilibrium-index-3",
      "name": "Zero Index Pivot",
      "stdin": "2 1 -1",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "squares-sorted-array": [
    {
      "id": "squares-sorted-array-3",
      "name": "Duplicate Abs",
      "stdin": "-3 0 3",
      "expectedStdout": "0 9 9",
      "isHidden": true
    }
  ],
  "max-consecutive-ones-run": [
    {
      "id": "max-consecutive-ones-run-3",
      "name": "All Zeroes",
      "stdin": "0 0 0 0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "is-subsequence-check": [
    {
      "id": "is-subsequence-check-3",
      "name": "Empty Pattern",
      "stdin": "\nabc",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "ransom-note-construct": [
    {
      "id": "ransom-note-construct-3",
      "name": "Exact Match",
      "stdin": "cortex\nxetroc",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "longest-common-prefix-words": [
    {
      "id": "longest-common-prefix-words-3",
      "name": "Single Word",
      "stdin": "algorithm",
      "expectedStdout": "algorithm",
      "isHidden": true
    }
  ],
  "merge-sorted-arrays-pair": [
    {
      "id": "merge-sorted-arrays-pair-3",
      "name": "Interleaved Negatives",
      "stdin": "-5 0 7\n-3 2 10",
      "expectedStdout": "-5 -3 0 2 7 10",
      "isHidden": true
    }
  ],
  "max-average-subarray-k": [
    {
      "id": "max-average-subarray-k-3",
      "name": "All Negative",
      "stdin": "-10 -3 -7 -2\n2",
      "expectedStdout": "-4.50",
      "isHidden": true
    }
  ],
  "group-anagrams-buckets": [
    {
      "id": "group-anagrams-buckets-3",
      "name": "Two Groups",
      "stdin": "cab tin pew duh may ill buy bar max doc",
      "expectedStdout": "bar\nbuy\ncab\ndoc\nduh\nill\nmax\nmay\npew\ntin",
      "isHidden": true
    }
  ],
  "top-k-frequent-nums": [
    {
      "id": "top-k-frequent-nums-3",
      "name": "Tie Break",
      "stdin": "4 4 1 1 2 2 2\n2",
      "expectedStdout": "1 2",
      "isHidden": true
    }
  ],
  "product-except-self": [
    {
      "id": "product-except-self-3",
      "name": "Two Zeroes",
      "stdin": "0 4 0 2",
      "expectedStdout": "0 0 0 0",
      "isHidden": true
    }
  ],
  "longest-consecutive-run": [
    {
      "id": "longest-consecutive-run-3",
      "name": "Negative Sequence",
      "stdin": "-2 -3 -1 10 11",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "container-with-most-water": [
    {
      "id": "container-with-most-water-3",
      "name": "Symmetric Peaks",
      "stdin": "4 3 2 1 4",
      "expectedStdout": "16",
      "isHidden": true
    }
  ],
  "three-sum-triplets": [
    {
      "id": "three-sum-triplets-3",
      "name": "All Zeroes",
      "stdin": "0 0 0 0",
      "expectedStdout": "0 0 0",
      "isHidden": true
    }
  ],
  "subarray-sum-equals-k": [
    {
      "id": "subarray-sum-equals-k-3",
      "name": "Negative Zero Sum",
      "stdin": "1 -1 0\n0",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "minimum-size-subarray-sum": [
    {
      "id": "minimum-size-subarray-sum-3",
      "name": "Single Exact",
      "stdin": "1 4 4\n4",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "longest-repeating-char-replace": [
    {
      "id": "longest-repeating-char-replace-3",
      "name": "Zero Budget",
      "stdin": "AAABBC\n0",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "permutation-in-string-window": [
    {
      "id": "permutation-in-string-window-3",
      "name": "Pattern Longer",
      "stdin": "abcd\nabc",
      "expectedStdout": "false",
      "isHidden": true
    }
  ],
  "sort-colors-dutch-flag": [
    {
      "id": "sort-colors-dutch-flag-3",
      "name": "Already Sorted",
      "stdin": "0 0 1 2 2",
      "expectedStdout": "0 0 1 2 2",
      "isHidden": true
    }
  ],
  "max-consecutive-ones-flips": [
    {
      "id": "max-consecutive-ones-flips-3",
      "name": "Zero Flips",
      "stdin": "0 1 1 0 1\n0",
      "expectedStdout": "2",
      "isHidden": true
    }
  ],
  "fruit-into-baskets-window": [
    {
      "id": "fruit-into-baskets-window-3",
      "name": "Single Type",
      "stdin": "5 5 5 5",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "range-sum-query-2d-matrix": [
    {
      "id": "range-sum-query-2d-matrix-3",
      "name": "Single Cell",
      "stdin": "1 1\n42\n1\n0 0 0 0",
      "expectedStdout": "42",
      "isHidden": true
    }
  ],
  "minimum-window-substring": [
    {
      "id": "minimum-window-substring-3",
      "name": "Exact Match",
      "stdin": "a\na",
      "expectedStdout": "a",
      "isHidden": true
    }
  ],
  "sliding-window-maximum": [
    {
      "id": "sliding-window-maximum-3",
      "name": "Decreasing Array",
      "stdin": "9 7 5 3 1\n3",
      "expectedStdout": "9 7 5",
      "isHidden": true
    }
  ],
  "first-missing-positive": [
    {
      "id": "first-missing-positive-3",
      "name": "Large Values",
      "stdin": "7 8 9 11 12",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "subarrays-k-distinct-ints": [
    {
      "id": "subarrays-k-distinct-ints-3",
      "name": "One Distinct",
      "stdin": "2 2 2\n1",
      "expectedStdout": "6",
      "isHidden": true
    }
  ],
  "count-subarrays-fixed-bounds": [
    {
      "id": "count-subarrays-fixed-bounds-3",
      "name": "No Valid",
      "stdin": "2 3 4\n1 5",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "search-insert-position": [
    {
      "id": "search-insert-position-3",
      "name": "Insert End",
      "stdin": "1 3 5 6\n7",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "first-bad-version-threshold": [
    {
      "id": "first-bad-version-threshold-3",
      "name": "Fails Immediately",
      "stdin": "1 1 1",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "sqrt-floor-integer": [
    {
      "id": "sqrt-floor-integer-3",
      "name": "Large Input",
      "stdin": "2147395599",
      "expectedStdout": "46339",
      "isHidden": true
    }
  ],
  "valid-perfect-square": [
    {
      "id": "valid-perfect-square-3",
      "name": "One",
      "stdin": "1",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "next-greatest-letter": [
    {
      "id": "next-greatest-letter-3",
      "name": "Wrap Around",
      "stdin": "c f j\nz",
      "expectedStdout": "c",
      "isHidden": true
    }
  ],
  "meeting-rooms-conflict": [
    {
      "id": "meeting-rooms-conflict-3",
      "name": "Touching",
      "stdin": "2\n1 5\n5 8",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "kth-missing-positive-num": [
    {
      "id": "kth-missing-positive-num-3",
      "name": "First Missing",
      "stdin": "5 6 7\n1",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "count-negative-sorted-matrix": [
    {
      "id": "count-negative-sorted-matrix-3",
      "name": "All Negatives",
      "stdin": "2 2\n-1 -2\n-3 -4",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "search-rotated-sorted-array": [
    {
      "id": "search-rotated-sorted-array-3",
      "name": "Single Element",
      "stdin": "1\n1",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "find-min-rotated-array": [
    {
      "id": "find-min-rotated-array-3",
      "name": "Unrotated",
      "stdin": "11 13 15 17",
      "expectedStdout": "11",
      "isHidden": true
    }
  ],
  "first-and-last-position": [
    {
      "id": "first-and-last-position-3",
      "name": "Single Match",
      "stdin": "1 2 3 4 5\n1",
      "expectedStdout": "0 0",
      "isHidden": true
    }
  ],
  "search-2d-sorted-matrix": [
    {
      "id": "search-2d-sorted-matrix-3",
      "name": "Last Element",
      "stdin": "2 2 9\n1 3\n5 9",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "koko-eating-bananas": [
    {
      "id": "koko-eating-bananas-3",
      "name": "Extra Hour",
      "stdin": "30 11 23 4 20\n6",
      "expectedStdout": "23",
      "isHidden": true
    }
  ],
  "capacity-ship-packages": [
    {
      "id": "capacity-ship-packages-3",
      "name": "Four Days",
      "stdin": "1 2 3 1 1\n4",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "find-peak-element-index": [
    {
      "id": "find-peak-element-index-3",
      "name": "Descending",
      "stdin": "9 5 2 1",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "insert-and-merge-interval": [
    {
      "id": "insert-and-merge-interval-3",
      "name": "Empty Base",
      "stdin": "0\n5 7",
      "expectedStdout": "5 7",
      "isHidden": true
    }
  ],
  "non-overlapping-intervals-min": [
    {
      "id": "non-overlapping-intervals-min-3",
      "name": "Already Disjoint",
      "stdin": "2\n1 2\n2 3",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "meeting-rooms-min-count": [
    {
      "id": "meeting-rooms-min-count-3",
      "name": "Three Concurrent",
      "stdin": "3\n1 10\n2 7\n3 19",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "kth-largest-array-element": [
    {
      "id": "kth-largest-array-element-3",
      "name": "K Equals One",
      "stdin": "-5 -2 -9 -1\n1",
      "expectedStdout": "-1",
      "isHidden": true
    }
  ],
  "largest-number-concat": [
    {
      "id": "largest-number-concat-3",
      "name": "All Zeroes",
      "stdin": "0 0 0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "median-two-sorted-arrays": [
    {
      "id": "median-two-sorted-arrays-3",
      "name": "One Empty",
      "stdin": "EMPTY\n5 10",
      "expectedStdout": "7.5",
      "isHidden": true
    }
  ],
  "split-array-largest-sum": [
    {
      "id": "split-array-largest-sum-3",
      "name": "Three Splits",
      "stdin": "1 4 4\n3",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "count-smaller-after-self": [
    {
      "id": "count-smaller-after-self-3",
      "name": "Descending",
      "stdin": "4 3 2 1",
      "expectedStdout": "3 2 1 0",
      "isHidden": true
    }
  ],
  "reverse-pairs-count": [
    {
      "id": "reverse-pairs-count-3",
      "name": "Negative Values",
      "stdin": "-5 -5",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "employee-free-time-gaps": [
    {
      "id": "employee-free-time-gaps-3",
      "name": "No Gaps",
      "stdin": "2\n1 1 5\n1 3 8",
      "expectedStdout": "NONE",
      "isHidden": true
    }
  ],
  "min-stack-operations": [
    {
      "id": "min-stack-operations-3",
      "name": "Pop Min",
      "stdin": "6\npush 1\npush 1\npop\ngetMin\npop\npush 7",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "queue-using-two-stacks": [
    {
      "id": "queue-using-two-stacks-3",
      "name": "Interleaved",
      "stdin": "7\npush 3\npush 4\npop\npush 5\npop\npop\nempty",
      "expectedStdout": "3\n4\n5\ntrue",
      "isHidden": true
    }
  ],
  "baseball-score-stack": [
    {
      "id": "baseball-score-stack-3",
      "name": "Single Cancel",
      "stdin": "1 C",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "remove-adjacent-duplicates": [
    {
      "id": "remove-adjacent-duplicates-3",
      "name": "Fully Cancelled",
      "stdin": "abba",
      "expectedStdout": "EMPTY",
      "isHidden": true
    }
  ],
  "backspace-string-compare": [
    {
      "id": "backspace-string-compare-3",
      "name": "Both Empty",
      "stdin": "ab##\nc#d#",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "next-greater-element-subset": [
    {
      "id": "next-greater-element-subset-3",
      "name": "Decreasing",
      "stdin": "5 3 1\n5 3 1",
      "expectedStdout": "-1 -1 -1",
      "isHidden": true
    }
  ],
  "evaluate-reverse-polish": [
    {
      "id": "evaluate-reverse-polish-3",
      "name": "Negative Truncate",
      "stdin": "10 6 9 3 + -11 * / * 17 + 5 +",
      "expectedStdout": "22",
      "isHidden": true
    }
  ],
  "daily-temperatures-wait": [
    {
      "id": "daily-temperatures-wait-3",
      "name": "Flat",
      "stdin": "70 70 70",
      "expectedStdout": "0 0 0",
      "isHidden": true
    }
  ],
  "asteroid-collision-sim": [
    {
      "id": "asteroid-collision-sim-3",
      "name": "Chain Reaction",
      "stdin": "10 2 -5",
      "expectedStdout": "10",
      "isHidden": true
    }
  ],
  "decode-nested-string": [
    {
      "id": "decode-nested-string-3",
      "name": "Trailing Suffix",
      "stdin": "2[abc]3[cd]ef",
      "expectedStdout": "abcabccdcdcdef",
      "isHidden": true
    }
  ],
  "min-remove-valid-parens": [
    {
      "id": "min-remove-valid-parens-3",
      "name": "Leading Close",
      "stdin": "a)b(c)d",
      "expectedStdout": "ab(c)d",
      "isHidden": true
    }
  ],
  "next-greater-circular": [
    {
      "id": "next-greater-circular-3",
      "name": "All Equal",
      "stdin": "5 5 5",
      "expectedStdout": "-1 -1 -1",
      "isHidden": true
    }
  ],
  "online-stock-span": [
    {
      "id": "online-stock-span-3",
      "name": "Strictly Decreasing",
      "stdin": "40 30 20 10",
      "expectedStdout": "1 1 1 1",
      "isHidden": true
    }
  ],
  "remove-k-digits-min": [
    {
      "id": "remove-k-digits-min-3",
      "name": "Remove All",
      "stdin": "10\n2",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "car-fleet-count": [
    {
      "id": "car-fleet-count-3",
      "name": "Single Fleet",
      "stdin": "100\n0 2 4\n4 2 1",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "simplify-unix-path": [
    {
      "id": "simplify-unix-path-3",
      "name": "Above Root",
      "stdin": "/../",
      "expectedStdout": "/",
      "isHidden": true
    }
  ],
  "largest-rectangle-histogram": [
    {
      "id": "largest-rectangle-histogram-3",
      "name": "Equal Heights",
      "stdin": "3 3 3 3",
      "expectedStdout": "12",
      "isHidden": true
    }
  ],
  "maximal-rectangle-matrix": [
    {
      "id": "maximal-rectangle-matrix-3",
      "name": "All Ones",
      "stdin": "2 3\n111\n111",
      "expectedStdout": "6",
      "isHidden": true
    }
  ],
  "basic-calculator-expr": [
    {
      "id": "basic-calculator-expr-3",
      "name": "Unary Minus",
      "stdin": "-(3+4)+10",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "shortest-subarray-sum-k": [
    {
      "id": "shortest-subarray-sum-k-3",
      "name": "Single Large",
      "stdin": "84 -37 32 40 95\n167",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "reverse-linked-list-vals": [
    {
      "id": "reverse-linked-list-vals-3",
      "name": "Two Nodes",
      "stdin": "10 20",
      "expectedStdout": "20 10",
      "isHidden": true
    }
  ],
  "merge-two-sorted-lists": [
    {
      "id": "merge-two-sorted-lists-3",
      "name": "Both Empty",
      "stdin": "EMPTY\nEMPTY",
      "expectedStdout": "EMPTY",
      "isHidden": true
    }
  ],
  "palindrome-linked-list-vals": [
    {
      "id": "palindrome-linked-list-vals-3",
      "name": "Odd Palindrome",
      "stdin": "1 3 5 3 1",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "max-depth-binary-tree": [
    {
      "id": "max-depth-binary-tree-3",
      "name": "Empty Tree",
      "stdin": "EMPTY",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "invert-binary-tree-level": [
    {
      "id": "invert-binary-tree-level-3",
      "name": "Asymmetric",
      "stdin": "1 2",
      "expectedStdout": "1 null 2",
      "isHidden": true
    }
  ],
  "same-binary-tree-check": [
    {
      "id": "same-binary-tree-check-3",
      "name": "Both Empty",
      "stdin": "EMPTY\nEMPTY",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "symmetric-binary-tree": [
    {
      "id": "symmetric-binary-tree-3",
      "name": "Single Node",
      "stdin": "7",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "diameter-binary-tree": [
    {
      "id": "diameter-binary-tree-3",
      "name": "Single Node",
      "stdin": "1",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "balanced-binary-tree-check": [
    {
      "id": "balanced-binary-tree-check-3",
      "name": "Empty",
      "stdin": "EMPTY",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "flood-fill-grid": [
    {
      "id": "flood-fill-grid-3",
      "name": "Isolated Cell",
      "stdin": "2 2 0 0 5\n1 2\n2 1",
      "expectedStdout": "5 2\n2 1",
      "isHidden": true
    }
  ],
  "remove-nth-from-end": [
    {
      "id": "remove-nth-from-end-3",
      "name": "Remove Head",
      "stdin": "10 20 30\n3",
      "expectedStdout": "20 30",
      "isHidden": true
    }
  ],
  "reorder-linked-list": [
    {
      "id": "reorder-linked-list-3",
      "name": "Single Node",
      "stdin": "7",
      "expectedStdout": "7",
      "isHidden": true
    }
  ],
  "binary-tree-level-order": [
    {
      "id": "binary-tree-level-order-3",
      "name": "Empty Tree",
      "stdin": "EMPTY",
      "expectedStdout": "EMPTY",
      "isHidden": true
    }
  ],
  "validate-bst-level-order": [
    {
      "id": "validate-bst-level-order-3",
      "name": "Invalid Grandchild",
      "stdin": "5 4 6 null null 3 7",
      "expectedStdout": "false",
      "isHidden": true
    }
  ],
  "kth-smallest-bst": [
    {
      "id": "kth-smallest-bst-3",
      "name": "Largest Element",
      "stdin": "4 2 6 1 3 5 7\n7",
      "expectedStdout": "7",
      "isHidden": true
    }
  ],
  "lowest-common-ancestor-bst": [
    {
      "id": "lowest-common-ancestor-bst-3",
      "name": "Deep Split",
      "stdin": "6 2 8 0 4 7 9 null null 3 5\n3 5",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "lowest-common-ancestor-bt": [
    {
      "id": "lowest-common-ancestor-bt-3",
      "name": "Leaves",
      "stdin": "3 5 1 6 2 0 8 null null 7 4\n6 4",
      "expectedStdout": "5",
      "isHidden": true
    }
  ],
  "right-side-view-tree": [
    {
      "id": "right-side-view-tree-3",
      "name": "Empty",
      "stdin": "EMPTY",
      "expectedStdout": "EMPTY",
      "isHidden": true
    }
  ],
  "number-of-islands-grid": [
    {
      "id": "number-of-islands-grid-3",
      "name": "No Land",
      "stdin": "2 2\n00\n00",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "max-area-of-island": [
    {
      "id": "max-area-of-island-3",
      "name": "Full Grid",
      "stdin": "2 3\n1 1 1\n1 1 1",
      "expectedStdout": "6",
      "isHidden": true
    }
  ],
  "rotting-oranges-bfs": [
    {
      "id": "rotting-oranges-bfs-3",
      "name": "Already Zero Fresh",
      "stdin": "1 2\n0 2",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "course-schedule-cycle": [
    {
      "id": "course-schedule-cycle-3",
      "name": "No Edges",
      "stdin": "4 0",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "course-schedule-order": [
    {
      "id": "course-schedule-order-3",
      "name": "Lex Tie Break",
      "stdin": "3 1\n2 1",
      "expectedStdout": "0 1 2",
      "isHidden": true
    }
  ],
  "pacific-atlantic-water-flow": [
    {
      "id": "pacific-atlantic-water-flow-3",
      "name": "Flat 2x2",
      "stdin": "2 2\n1 1\n1 1",
      "expectedStdout": "0 0\n0 1\n1 0\n1 1",
      "isHidden": true
    }
  ],
  "network-delay-time-dijkstra": [
    {
      "id": "network-delay-time-dijkstra-3",
      "name": "Multiple Paths",
      "stdin": "3 3 1\n1 2 5\n1 3 1\n3 2 2",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "connected-components-union-find": [
    {
      "id": "connected-components-union-find-3",
      "name": "Isolated Nodes",
      "stdin": "4 0",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "redundant-connection-edge": [
    {
      "id": "redundant-connection-edge-3",
      "name": "Four Cycle",
      "stdin": "4\n1 2\n2 3\n3 4\n1 4",
      "expectedStdout": "1 4",
      "isHidden": true
    }
  ],
  "binary-tree-max-path-sum": [
    {
      "id": "binary-tree-max-path-sum-3",
      "name": "All Negative",
      "stdin": "-3 -5 -2",
      "expectedStdout": "-2",
      "isHidden": true
    }
  ],
  "word-ladder-shortest": [
    {
      "id": "word-ladder-shortest-3",
      "name": "One Step",
      "stdin": "a c\na b c",
      "expectedStdout": "2",
      "isHidden": true
    }
  ],
  "alien-dictionary-order": [
    {
      "id": "alien-dictionary-order-3",
      "name": "Prefix Conflict",
      "stdin": "abc ab",
      "expectedStdout": "INVALID",
      "isHidden": true
    }
  ],
  "cheapest-flights-k-stops": [
    {
      "id": "cheapest-flights-k-stops-3",
      "name": "No Route",
      "stdin": "3 1 0 2 1\n0 1 100",
      "expectedStdout": "-1",
      "isHidden": true
    }
  ],
  "swim-in-rising-water": [
    {
      "id": "swim-in-rising-water-3",
      "name": "1x1 Grid",
      "stdin": "1\n0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "longest-increasing-path-matrix": [
    {
      "id": "longest-increasing-path-matrix-3",
      "name": "Snake Path",
      "stdin": "3 3\n3 4 5\n3 2 6\n2 2 1",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "critical-connections-bridges": [
    {
      "id": "critical-connections-bridges-3",
      "name": "Tree All Bridges",
      "stdin": "4 3\n0 1\n1 2\n2 3",
      "expectedStdout": "0 1\n1 2\n2 3",
      "isHidden": true
    }
  ],
  "merge-k-sorted-lists": [
    {
      "id": "merge-k-sorted-lists-3",
      "name": "Zero Lists",
      "stdin": "0",
      "expectedStdout": "EMPTY",
      "isHidden": true
    }
  ],
  "climbing-stairs-ways": [
    {
      "id": "climbing-stairs-ways-3",
      "name": "Ten Steps",
      "stdin": "10",
      "expectedStdout": "89",
      "isHidden": true
    }
  ],
  "min-cost-climbing-stairs": [
    {
      "id": "min-cost-climbing-stairs-3",
      "name": "Two Steps",
      "stdin": "5 3",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "pascals-triangle-row": [
    {
      "id": "pascals-triangle-row-3",
      "name": "Row Five",
      "stdin": "5",
      "expectedStdout": "1 5 10 10 5 1",
      "isHidden": true
    }
  ],
  "assign-cookies-greedy": [
    {
      "id": "assign-cookies-greedy-3",
      "name": "No Cookies",
      "stdin": "1 2\nEMPTY",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "lemonade-change-greedy": [
    {
      "id": "lemonade-change-greedy-3",
      "name": "Starts With Ten",
      "stdin": "10 5",
      "expectedStdout": "false",
      "isHidden": true
    }
  ],
  "last-stone-weight-heap": [
    {
      "id": "last-stone-weight-heap-3",
      "name": "Single Stone",
      "stdin": "9",
      "expectedStdout": "9",
      "isHidden": true
    }
  ],
  "hamming-weight-bits": [
    {
      "id": "hamming-weight-bits-3",
      "name": "Thirty Ones",
      "stdin": "2147483647",
      "expectedStdout": "31",
      "isHidden": true
    }
  ],
  "counting-bits-array": [
    {
      "id": "counting-bits-array-3",
      "name": "N Equals 0",
      "stdin": "0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "reverse-bits-32": [
    {
      "id": "reverse-bits-32-3",
      "name": "Zero",
      "stdin": "0",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "power-of-two-check": [
    {
      "id": "power-of-two-check-3",
      "name": "Zero And Negative",
      "stdin": "-8",
      "expectedStdout": "false",
      "isHidden": true
    }
  ],
  "house-robber-linear": [
    {
      "id": "house-robber-linear-3",
      "name": "Two Houses",
      "stdin": "5 1",
      "expectedStdout": "5",
      "isHidden": true
    }
  ],
  "house-robber-circular": [
    {
      "id": "house-robber-circular-3",
      "name": "Single House",
      "stdin": "9",
      "expectedStdout": "9",
      "isHidden": true
    }
  ],
  "decode-ways-count": [
    {
      "id": "decode-ways-count-3",
      "name": "Leading Zero",
      "stdin": "06",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "longest-increasing-subseq": [
    {
      "id": "longest-increasing-subseq-3",
      "name": "Mixed",
      "stdin": "0 1 0 3 2 3",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "partition-equal-subset-sum": [
    {
      "id": "partition-equal-subset-sum-3",
      "name": "Even Unsplittable",
      "stdin": "2 2 3 5",
      "expectedStdout": "false",
      "isHidden": true
    }
  ],
  "unique-grid-paths": [
    {
      "id": "unique-grid-paths-3",
      "name": "1x5 Grid",
      "stdin": "1 5",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "longest-common-subsequence": [
    {
      "id": "longest-common-subsequence-3",
      "name": "Identical",
      "stdin": "cortex\ncortex",
      "expectedStdout": "6",
      "isHidden": true
    }
  ],
  "coin-change-ways-count": [
    {
      "id": "coin-change-ways-count-3",
      "name": "Zero Amount",
      "stdin": "1 2\n0",
      "expectedStdout": "1",
      "isHidden": true
    }
  ],
  "word-break-segmentation": [
    {
      "id": "word-break-segmentation-3",
      "name": "Reused Word",
      "stdin": "abab\nab",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "jump-game-min-jumps": [
    {
      "id": "jump-game-min-jumps-3",
      "name": "Four Jumps",
      "stdin": "1 2 1 1 1",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "gas-station-circuit": [
    {
      "id": "gas-station-circuit-3",
      "name": "Start Four",
      "stdin": "5 1 2 3 4\n4 4 1 5 1",
      "expectedStdout": "4",
      "isHidden": true
    }
  ],
  "task-scheduler-cooldown": [
    {
      "id": "task-scheduler-cooldown-3",
      "name": "Extra Tasks",
      "stdin": "A A A B B B C D E F\n2",
      "expectedStdout": "10",
      "isHidden": true
    }
  ],
  "combination-sum-targets": [
    {
      "id": "combination-sum-targets-3",
      "name": "Impossible",
      "stdin": "2\n1",
      "expectedStdout": "NONE",
      "isHidden": true
    }
  ],
  "permutations-lex-order": [
    {
      "id": "permutations-lex-order-3",
      "name": "Single Element",
      "stdin": "7",
      "expectedStdout": "7",
      "isHidden": true
    }
  ],
  "n-queens-count": [
    {
      "id": "n-queens-count-3",
      "name": "Eight Queens",
      "stdin": "8",
      "expectedStdout": "92",
      "isHidden": true
    }
  ],
  "k-closest-points-origin": [
    {
      "id": "k-closest-points-origin-3",
      "name": "Tie Break",
      "stdin": "2 2\n1 1\n-1 -1",
      "expectedStdout": "-1 -1\n1 1",
      "isHidden": true
    }
  ],
  "trie-prefix-queries": [
    {
      "id": "trie-prefix-queries-3",
      "name": "Empty Search",
      "stdin": "2\nsearch a\nstartsWith a",
      "expectedStdout": "false\nfalse",
      "isHidden": true
    }
  ],
  "edit-distance-levenshtein": [
    {
      "id": "edit-distance-levenshtein-3",
      "name": "Empty Source",
      "stdin": "EMPTY\nabc",
      "expectedStdout": "3",
      "isHidden": true
    }
  ],
  "burst-balloons-dp": [
    {
      "id": "burst-balloons-dp-3",
      "name": "Single Balloon",
      "stdin": "7",
      "expectedStdout": "7",
      "isHidden": true
    }
  ],
  "distinct-subsequences-count": [
    {
      "id": "distinct-subsequences-count-3",
      "name": "No Match",
      "stdin": "abc\nd",
      "expectedStdout": "0",
      "isHidden": true
    }
  ],
  "regular-expression-match": [
    {
      "id": "regular-expression-match-3",
      "name": "Zero Prefix Star",
      "stdin": "aab\nc*a*b",
      "expectedStdout": "true",
      "isHidden": true
    }
  ],
  "longest-valid-parentheses": [
    {
      "id": "longest-valid-parentheses-3",
      "name": "Nested",
      "stdin": "()(())",
      "expectedStdout": "6",
      "isHidden": true
    }
  ],
  "word-search-ii-trie": [
    {
      "id": "word-search-ii-trie-3",
      "name": "Single Cell",
      "stdin": "1 1\na\na b",
      "expectedStdout": "a",
      "isHidden": true
    }
  ],
  "median-data-stream": [
    {
      "id": "median-data-stream-3",
      "name": "Duplicates",
      "stdin": "5\nadd 4\nadd 4\nadd 4\nadd 8\nmedian",
      "expectedStdout": "4.0",
      "isHidden": true
    }
  ],
  "wildcard-pattern-matching": [
    {
      "id": "wildcard-pattern-matching-3",
      "name": "Complex Star",
      "stdin": "adceb\n*a*b",
      "expectedStdout": "true",
      "isHidden": true
    }
  ]
};
