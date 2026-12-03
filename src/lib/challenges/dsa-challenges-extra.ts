import type { Challenge } from './challenges-data';

export const DSA_CHALLENGES_EXTRA: Challenge[] = [
  {
    "id": "contains-duplicate-check",
    "title": "Contains Duplicate Check",
    "slug": "contains-duplicate-check",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given an integer array `nums`, print `true` if any value appears at least twice in the array, and `false` if every element is distinct.\n\nInput is a single line of space-separated integers `nums`.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "-10^9 <= nums[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "1 2 3 1",
        "output": "true",
        "explanation": "Value 1 appears twice."
      },
      {
        "input": "1 2 3 4",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Contains Duplicate Check - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef contains_duplicate(nums):\n    # TODO: Return True if any value appears at least twice\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print('true' if contains_duplicate(nums) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <unordered_set>\nusing namespace std;\n\nbool containsDuplicate(const vector<int>& nums) {\n    // TODO: Return true if any value appears at least twice\n    return false;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) {\n        cout << (containsDuplicate(nums) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction containsDuplicate(nums) {\n  // TODO: Return true if any value appears at least twice\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(containsDuplicate(nums) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "contains-duplicate-check-1",
        "name": "Duplicate Present",
        "stdin": "1 2 3 1",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "contains-duplicate-check-2",
        "name": "All Distinct",
        "stdin": "1 2 3 4",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "contains-duplicate-check-3",
        "name": "Negative Duplicate",
        "stdin": "-5 0 3 -5 9",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Track seen numbers in a hash set as you iterate through the array."
    ],
    "acceptanceRate": "61.4%"
  },
  {
    "id": "valid-anagram-check",
    "title": "Valid Anagram Check",
    "slug": "valid-anagram-check",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "String",
      "Hash Table",
      "Sorting"
    ],
    "companyTags": [
      "ByteWorks",
      "NexaTech"
    ],
    "description": "Given two lowercase strings `s` and `t`, print `true` if `t` is an anagram of `s`, and `false` otherwise.\n\nInput line 1 contains `s`; line 2 contains `t`.",
    "constraints": [
      "1 <= s.length, t.length <= 5 * 10^4",
      "s and t consist of lowercase English letters."
    ],
    "examples": [
      {
        "input": "anagram\nnagaram",
        "output": "true"
      },
      {
        "input": "rat\ncar",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Valid Anagram Check - Read input from stdin\n# Format: line 1 = string s, line 2 = string t\nimport sys\n\ndef is_anagram(s, t):\n    # TODO: Return True if t is an anagram of s\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print('true' if is_anagram(lines[0].strip(), lines[1].strip()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <array>\nusing namespace std;\n\nbool isAnagram(const string& s, const string& t) {\n    // TODO: Return true if t is an anagram of s\n    return false;\n}\n\nint main() {\n    string s, t;\n    if (getline(cin, s) && getline(cin, t)) {\n        cout << (isAnagram(s, t) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isAnagram(s, t) {\n  // TODO: Return true if t is an anagram of s\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(isAnagram(lines[0].trim(), lines[1].trim()) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "valid-anagram-check-1",
        "name": "Valid Anagram",
        "stdin": "anagram\nnagaram",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "valid-anagram-check-2",
        "name": "Mismatch",
        "stdin": "rat\ncar",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "valid-anagram-check-3",
        "name": "Different Lengths",
        "stdin": "abc\nabcd",
        "expectedStdout": "false",
        "isHidden": true
      }
    ],
    "hints": [
      "Compare character frequency counts across both strings."
    ],
    "acceptanceRate": "64.2%"
  },
  {
    "id": "move-zeroes-end",
    "title": "Move Zeroes to End",
    "slug": "move-zeroes-end",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid",
      "ApexSystems"
    ],
    "description": "Given an integer array `nums`, move all `0`s to the end while maintaining the relative order of the non-zero elements.\n\nPrint the resulting array as space-separated integers.",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "-2^31 <= nums[i] <= 2^31 - 1"
    ],
    "examples": [
      {
        "input": "0 1 0 3 12",
        "output": "1 3 12 0 0"
      },
      {
        "input": "0",
        "output": "0"
      }
    ],
    "starterTemplates": {
      "python": "# Move Zeroes to End - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef move_zeroes(nums):\n    # TODO: Move all 0s to the end in-place while preserving relative order\n    return nums\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, move_zeroes(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvoid moveZeroes(vector<int>& nums) {\n    // TODO: Move all 0s to the end while preserving relative order\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    moveZeroes(nums);\n    for (size_t i = 0; i < nums.size(); i++) {\n        if (i) cout << \" \";\n        cout << nums[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction moveZeroes(nums) {\n  // TODO: Move all 0s to the end while preserving relative order\n  return nums;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(moveZeroes(nums).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "move-zeroes-end-1",
        "name": "Mixed Zeroes",
        "stdin": "0 1 0 3 12",
        "expectedStdout": "1 3 12 0 0",
        "isHidden": false
      },
      {
        "id": "move-zeroes-end-2",
        "name": "Single Zero",
        "stdin": "0",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "move-zeroes-end-3",
        "name": "No Zeroes",
        "stdin": "4 -2 7 1",
        "expectedStdout": "4 -2 7 1",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a slow write pointer to compact non-zero values in place, then fill the rest with zeroes."
    ],
    "acceptanceRate": "62.1%"
  },
  {
    "id": "remove-duplicates-sorted-array",
    "title": "Remove Duplicates from Sorted Array",
    "slug": "remove-duplicates-sorted-array",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers"
    ],
    "companyTags": [
      "FinScale",
      "NexaTech"
    ],
    "description": "Given an integer array `nums` sorted in non-decreasing order, remove duplicates so each unique element appears only once.\n\nPrint the unique elements in order as space-separated integers.",
    "constraints": [
      "1 <= nums.length <= 3 * 10^4",
      "-100 <= nums[i] <= 100",
      "nums is sorted in non-decreasing order."
    ],
    "examples": [
      {
        "input": "1 1 2",
        "output": "1 2"
      },
      {
        "input": "0 0 1 1 1 2 2 3 3 4",
        "output": "0 1 2 3 4"
      }
    ],
    "starterTemplates": {
      "python": "# Remove Duplicates from Sorted Array - Read input from stdin\n# Format: single line of space-separated sorted integers nums\nimport sys\n\ndef deduplicate_sorted(nums):\n    # TODO: Return the unique elements in sorted order\n    return nums\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, deduplicate_sorted(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> deduplicateSorted(const vector<int>& nums) {\n    // TODO: Return unique elements in sorted order\n    return nums;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = deduplicateSorted(nums);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction deduplicateSorted(nums) {\n  // TODO: Return unique elements in sorted order\n  return nums;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(deduplicateSorted(nums).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "remove-duplicates-sorted-array-1",
        "name": "Short Array",
        "stdin": "1 1 2",
        "expectedStdout": "1 2",
        "isHidden": false
      },
      {
        "id": "remove-duplicates-sorted-array-2",
        "name": "Longer Array",
        "stdin": "0 0 1 1 1 2 2 3 3 4",
        "expectedStdout": "0 1 2 3 4",
        "isHidden": false
      },
      {
        "id": "remove-duplicates-sorted-array-3",
        "name": "Negative Values",
        "stdin": "-3 -3 -1 0 0 2",
        "expectedStdout": "-3 -1 0 2",
        "isHidden": true
      }
    ],
    "hints": [
      "Since the array is sorted, compare each element with the last written unique element."
    ],
    "acceptanceRate": "56.8%"
  },
  {
    "id": "majority-element-vote",
    "title": "Majority Element",
    "slug": "majority-element-vote",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table"
    ],
    "companyTags": [
      "QuantLabs",
      "ApexSystems"
    ],
    "description": "Given an array `nums` of size `n`, return the majority element — the element that appears strictly more than `floor(n / 2)` times.\n\nYou may assume that the majority element always exists in the array.",
    "constraints": [
      "1 <= nums.length <= 5 * 10^4",
      "-10^9 <= nums[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "2 3 3",
        "output": "3"
      },
      {
        "input": "1 2 2 1 2",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Majority Element - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef majority_element(nums):\n    # TODO: Use Boyer-Moore voting to find the majority element\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(majority_element(nums))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint majorityElement(const vector<int>& nums) {\n    // TODO: Use Boyer-Moore voting to find the majority element\n    return 0;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << majorityElement(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction majorityElement(nums) {\n  // TODO: Use Boyer-Moore voting to find the majority element\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(majorityElement(nums));\n}\n"
    },
    "testCases": [
      {
        "id": "majority-element-vote-1",
        "name": "Size Three",
        "stdin": "2 3 3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "majority-element-vote-2",
        "name": "Size Five",
        "stdin": "1 2 2 1 2",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "majority-element-vote-3",
        "name": "Negative Majority",
        "stdin": "4 -1 -1 2 -1",
        "expectedStdout": "-1",
        "isHidden": true
      }
    ],
    "hints": [
      "Boyer-Moore Voting Algorithm solves this in O(n) time and O(1) extra space."
    ],
    "acceptanceRate": "65.0%"
  },
  {
    "id": "missing-number-range",
    "title": "Missing Number in Range",
    "slug": "missing-number-range",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Math",
      "Bit Manipulation"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid"
    ],
    "description": "Given an array `nums` containing `n` distinct numbers in the range `[0, n]`, return the only number in the range that is missing from the array.",
    "constraints": [
      "1 <= n <= 10^4",
      "0 <= nums[i] <= n",
      "All numbers in nums are unique."
    ],
    "examples": [
      {
        "input": "3 0 1",
        "output": "2"
      },
      {
        "input": "9 6 4 2 3 5 7 0 1",
        "output": "8"
      }
    ],
    "starterTemplates": {
      "python": "# Missing Number in Range - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef missing_number(nums):\n    # TODO: Find the missing integer in [0, len(nums)]\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(missing_number(nums))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint missingNumber(const vector<int>& nums) {\n    // TODO: Find the missing integer in [0, nums.size()]\n    return 0;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << missingNumber(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction missingNumber(nums) {\n  // TODO: Find the missing integer in [0, nums.length]\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(missingNumber(nums));\n}\n"
    },
    "testCases": [
      {
        "id": "missing-number-range-1",
        "name": "Missing Two",
        "stdin": "3 0 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "missing-number-range-2",
        "name": "Missing Eight",
        "stdin": "9 6 4 2 3 5 7 0 1",
        "expectedStdout": "8",
        "isHidden": false
      },
      {
        "id": "missing-number-range-3",
        "name": "Missing Zero",
        "stdin": "1 2 3",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Compare the expected arithmetic sum `n * (n + 1) // 2` with the actual sum of `nums`, or XOR all indices and values."
    ],
    "acceptanceRate": "67.3%"
  },
  {
    "id": "intersection-two-arrays-unique",
    "title": "Intersection of Two Arrays",
    "slug": "intersection-two-arrays-unique",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table",
      "Sorting"
    ],
    "companyTags": [
      "ByteWorks",
      "FinScale"
    ],
    "description": "Given two integer arrays `nums1` and `nums2`, print their unique intersection elements sorted in ascending order.\n\nInput line 1 contains `nums1`; line 2 contains `nums2`. Print `-1` if the intersection is empty.",
    "constraints": [
      "1 <= nums1.length, nums2.length <= 10^3",
      "0 <= nums1[i], nums2[i] <= 10^5"
    ],
    "examples": [
      {
        "input": "1 2 2 1\n2 2",
        "output": "2"
      },
      {
        "input": "4 9 5\n9 4 9 8 4",
        "output": "4 9"
      }
    ],
    "starterTemplates": {
      "python": "# Intersection of Two Arrays - Read input from stdin\n# Format: line 1 = space-separated nums1, line 2 = space-separated nums2\nimport sys\n\ndef array_intersection(nums1, nums2):\n    # TODO: Return sorted unique elements present in both arrays\n    return []\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        a = list(map(int, lines[0].split()))\n        b = list(map(int, lines[1].split()))\n        res = array_intersection(a, b)\n        print(' '.join(map(str, res)) if res else '-1')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <set>\nusing namespace std;\n\nvector<int> arrayIntersection(const vector<int>& a, const vector<int>& b) {\n    // TODO: Return sorted unique elements present in both arrays\n    return {};\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    vector<int> a, b;\n    int x;\n    istringstream i1(l1), i2(l2);\n    while (i1 >> x) a.push_back(x);\n    while (i2 >> x) b.push_back(x);\n    auto res = arrayIntersection(a, b);\n    if (res.empty()) cout << -1 << endl;\n    else {\n        for (size_t i = 0; i < res.size(); i++) {\n            if (i) cout << \" \";\n            cout << res[i];\n        }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction arrayIntersection(nums1, nums2) {\n  // TODO: Return sorted unique elements present in both arrays\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const a = lines[0].trim().split(/\\s+/).map(Number);\n  const b = lines[1].trim().split(/\\s+/).map(Number);\n  const res = arrayIntersection(a, b);\n  console.log(res.length ? res.join(' ') : '-1');\n}\n"
    },
    "testCases": [
      {
        "id": "intersection-two-arrays-unique-1",
        "name": "Single Common",
        "stdin": "1 2 2 1\n2 2",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "intersection-two-arrays-unique-2",
        "name": "Multiple Common",
        "stdin": "4 9 5\n9 4 9 8 4",
        "expectedStdout": "4 9",
        "isHidden": false
      },
      {
        "id": "intersection-two-arrays-unique-3",
        "name": "Disjoint",
        "stdin": "1 3 5\n2 4 6",
        "expectedStdout": "-1",
        "isHidden": true
      }
    ],
    "hints": [
      "Convert both arrays to sets, take their intersection, and sort the result."
    ],
    "acceptanceRate": "72.8%"
  },
  {
    "id": "running-sum-prefix",
    "title": "Running Sum of Array",
    "slug": "running-sum-prefix",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Prefix Sums",
    "tags": [
      "Array",
      "Prefix Sum"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore"
    ],
    "description": "Given an integer array `nums`, compute its running sum where `runningSum[i] = sum(nums[0] ... nums[i])`.\n\nPrint the running sum array as space-separated integers.",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "-10^5 <= nums[i] <= 10^5"
    ],
    "examples": [
      {
        "input": "1 2 3 4",
        "output": "1 3 6 10"
      },
      {
        "input": "3 1 2 10 1",
        "output": "3 4 6 16 17"
      }
    ],
    "starterTemplates": {
      "python": "# Running Sum of Array - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef running_sum(nums):\n    # TODO: Compute prefix running sums\n    return nums\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, running_sum(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> runningSum(vector<int> nums) {\n    // TODO: Compute prefix running sums\n    return nums;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = runningSum(nums);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction runningSum(nums) {\n  // TODO: Compute prefix running sums\n  return nums;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(runningSum(nums).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "running-sum-prefix-1",
        "name": "Increasing",
        "stdin": "1 2 3 4",
        "expectedStdout": "1 3 6 10",
        "isHidden": false
      },
      {
        "id": "running-sum-prefix-2",
        "name": "Mixed",
        "stdin": "3 1 2 10 1",
        "expectedStdout": "3 4 6 16 17",
        "isHidden": false
      },
      {
        "id": "running-sum-prefix-3",
        "name": "With Negatives",
        "stdin": "5 -2 4 -7 3",
        "expectedStdout": "5 3 7 0 3",
        "isHidden": true
      }
    ],
    "hints": [
      "Accumulate a prefix sum variable as you scan left to right."
    ],
    "acceptanceRate": "86.4%"
  },
  {
    "id": "pivot-equilibrium-index",
    "title": "Find Pivot Equilibrium Index",
    "slug": "pivot-equilibrium-index",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Prefix Sums",
    "tags": [
      "Array",
      "Prefix Sum"
    ],
    "companyTags": [
      "ApexSystems",
      "DataGrid"
    ],
    "description": "Given an array of integers `nums`, find the leftmost pivot index where the sum of all numbers strictly to the left equals the sum of all numbers strictly to the right.\n\nIf no such index exists, print `-1`.",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "-1000 <= nums[i] <= 1000"
    ],
    "examples": [
      {
        "input": "1 7 3 6 5 6",
        "output": "3",
        "explanation": "Left sum = 1+7+3 = 11, right sum = 5+6 = 11."
      },
      {
        "input": "1 2 3",
        "output": "-1"
      }
    ],
    "starterTemplates": {
      "python": "# Find Pivot Equilibrium Index - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef pivot_index(nums):\n    # TODO: Return leftmost index where left sum == right sum, else -1\n    return -1\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(pivot_index(nums))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <numeric>\nusing namespace std;\n\nint pivotIndex(const vector<int>& nums) {\n    // TODO: Return leftmost index where left sum == right sum, else -1\n    return -1;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << pivotIndex(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction pivotIndex(nums) {\n  // TODO: Return leftmost index where left sum == right sum, else -1\n  return -1;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(pivotIndex(nums));\n}\n"
    },
    "testCases": [
      {
        "id": "pivot-equilibrium-index-1",
        "name": "Middle Pivot",
        "stdin": "1 7 3 6 5 6",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "pivot-equilibrium-index-2",
        "name": "No Pivot",
        "stdin": "1 2 3",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "pivot-equilibrium-index-3",
        "name": "Zero Index Pivot",
        "stdin": "2 1 -1",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "At index i, right_sum equals total_sum - left_sum - nums[i]."
    ],
    "acceptanceRate": "58.1%"
  },
  {
    "id": "squares-sorted-array",
    "title": "Squares of a Sorted Array",
    "slug": "squares-sorted-array",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers",
      "Sorting"
    ],
    "companyTags": [
      "ByteWorks",
      "NexaTech"
    ],
    "description": "Given an integer array `nums` sorted in non-decreasing order, return an array of the squares of each number sorted in non-decreasing order.\n\nPrint the sorted squares as space-separated integers.",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "-10^4 <= nums[i] <= 10^4",
      "nums is sorted in non-decreasing order."
    ],
    "examples": [
      {
        "input": "-4 -1 0 3 10",
        "output": "0 1 9 16 100"
      },
      {
        "input": "-7 -3 2 3 11",
        "output": "4 9 9 49 121"
      }
    ],
    "starterTemplates": {
      "python": "# Squares of a Sorted Array - Read input from stdin\n# Format: single line of space-separated sorted integers nums\nimport sys\n\ndef sorted_squares(nums):\n    # TODO: Return squares in sorted non-decreasing order in O(n)\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, sorted_squares(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> sortedSquares(const vector<int>& nums) {\n    // TODO: Return squares in sorted non-decreasing order\n    return {};\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = sortedSquares(nums);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction sortedSquares(nums) {\n  // TODO: Return squares in sorted non-decreasing order\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(sortedSquares(nums).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "squares-sorted-array-1",
        "name": "Mixed Signs",
        "stdin": "-4 -1 0 3 10",
        "expectedStdout": "0 1 9 16 100",
        "isHidden": false
      },
      {
        "id": "squares-sorted-array-2",
        "name": "All Negative",
        "stdin": "-5 -3 -2 -1",
        "expectedStdout": "1 4 9 25",
        "isHidden": false
      },
      {
        "id": "squares-sorted-array-3",
        "name": "Duplicate Abs",
        "stdin": "-3 0 3",
        "expectedStdout": "0 9 9",
        "isHidden": true
      }
    ],
    "hints": [
      "Use two pointers at the left and right ends, placing the larger square at the back of the result array."
    ],
    "acceptanceRate": "72.9%"
  },
  {
    "id": "max-consecutive-ones-run",
    "title": "Max Consecutive Ones",
    "slug": "max-consecutive-ones-run",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech"
    ],
    "description": "Given a binary array `nums` containing only `0` and `1`, return the maximum number of consecutive `1`s in the array.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "nums[i] is either 0 or 1."
    ],
    "examples": [
      {
        "input": "1 1 0 1 1 1",
        "output": "3"
      },
      {
        "input": "1 0 1 1 0 1",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Max Consecutive Ones - Read input from stdin\n# Format: single line of space-separated binary digits 0 and 1\nimport sys\n\ndef max_consecutive_ones(nums):\n    # TODO: Return the longest streak of consecutive 1s\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(max_consecutive_ones(nums))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint maxConsecutiveOnes(const vector<int>& nums) {\n    // TODO: Return the longest streak of consecutive 1s\n    return 0;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << maxConsecutiveOnes(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction maxConsecutiveOnes(nums) {\n  // TODO: Return the longest streak of consecutive 1s\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(maxConsecutiveOnes(nums));\n}\n"
    },
    "testCases": [
      {
        "id": "max-consecutive-ones-run-1",
        "name": "Streak Three",
        "stdin": "1 1 0 1 1 1",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "max-consecutive-ones-run-2",
        "name": "Streak Two",
        "stdin": "1 0 1 1 0 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "max-consecutive-ones-run-3",
        "name": "All Zeroes",
        "stdin": "0 0 0 0",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a running counter of consecutive 1s and reset it whenever a 0 appears."
    ],
    "acceptanceRate": "59.7%"
  },
  {
    "id": "is-subsequence-check",
    "title": "Is Subsequence",
    "slug": "is-subsequence-check",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Two Pointers",
    "tags": [
      "String",
      "Two Pointers"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks"
    ],
    "description": "Given two strings `s` and `t`, print `true` if `s` is a subsequence of `t`, or `false` otherwise.\n\nInput line 1 contains `s`; line 2 contains `t`.",
    "constraints": [
      "0 <= s.length <= 100",
      "0 <= t.length <= 10^4",
      "s and t consist only of lowercase English letters."
    ],
    "examples": [
      {
        "input": "abc\nahbgdc",
        "output": "true"
      },
      {
        "input": "axc\nahbgdc",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Is Subsequence - Read input from stdin\n# Format: line 1 = string s, line 2 = string t\nimport sys\n\ndef is_subsequence(s, t):\n    # TODO: Return True if s is a subsequence of t\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print('true' if is_subsequence(lines[0].strip(), lines[1].strip()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\nusing namespace std;\n\nbool isSubsequence(const string& s, const string& t) {\n    // TODO: Return true if s is a subsequence of t\n    return false;\n}\n\nint main() {\n    string s, t;\n    if (getline(cin, s) && getline(cin, t)) {\n        cout << (isSubsequence(s, t) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isSubsequence(s, t) {\n  // TODO: Return true if s is a subsequence of t\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').split(/\\r?\\n/);\nif (lines.length >= 2) {\n  console.log(isSubsequence(lines[0].trim(), lines[1].trim()) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "is-subsequence-check-1",
        "name": "Valid Subsequence",
        "stdin": "abc\nahbgdc",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "is-subsequence-check-2",
        "name": "Invalid Subsequence",
        "stdin": "axc\nahbgdc",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "is-subsequence-check-3",
        "name": "Empty Pattern",
        "stdin": "\nabc",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Advance a pointer in `s` whenever its character matches the current character in `t`."
    ],
    "acceptanceRate": "48.1%"
  },
  {
    "id": "ransom-note-construct",
    "title": "Ransom Note Construction",
    "slug": "ransom-note-construct",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "String",
      "Hash Table"
    ],
    "companyTags": [
      "DataGrid",
      "CloudCore"
    ],
    "description": "Given two strings `ransomNote` and `magazine`, print `true` if `ransomNote` can be constructed using letters from `magazine` (each letter used at most once), and `false` otherwise.\n\nInput line 1 contains `ransomNote`; line 2 contains `magazine`.",
    "constraints": [
      "1 <= ransomNote.length, magazine.length <= 10^5",
      "Both consist of lowercase English letters."
    ],
    "examples": [
      {
        "input": "aa\naab",
        "output": "true"
      },
      {
        "input": "aa\nab",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Ransom Note Construction - Read input from stdin\n# Format: line 1 = ransomNote, line 2 = magazine\nimport sys\n\ndef can_construct(ransom_note, magazine):\n    # TODO: Check whether magazine has enough letters for ransom_note\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print('true' if can_construct(lines[0].strip(), lines[1].strip()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <array>\nusing namespace std;\n\nbool canConstruct(const string& ransomNote, const string& magazine) {\n    // TODO: Check whether magazine has enough letters for ransomNote\n    return false;\n}\n\nint main() {\n    string r, m;\n    if (getline(cin, r) && getline(cin, m)) {\n        cout << (canConstruct(r, m) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction canConstruct(ransomNote, magazine) {\n  // TODO: Check whether magazine has enough letters for ransomNote\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(canConstruct(lines[0].trim(), lines[1].trim()) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "ransom-note-construct-1",
        "name": "Enough Letters",
        "stdin": "aa\naab",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "ransom-note-construct-2",
        "name": "Insufficient Letters",
        "stdin": "aa\nab",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "ransom-note-construct-3",
        "name": "Exact Match",
        "stdin": "cortex\nxetroc",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Count character frequencies in `magazine` and ensure every character in `ransomNote` has sufficient count."
    ],
    "acceptanceRate": "62.5%"
  },
  {
    "id": "longest-common-prefix-words",
    "title": "Longest Common Prefix",
    "slug": "longest-common-prefix-words",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Arrays & Hashing",
    "tags": [
      "String",
      "Array"
    ],
    "companyTags": [
      "NexaTech",
      "ApexSystems"
    ],
    "description": "Given space-separated words on a single line, find the longest common prefix string shared by all words.\n\nIf there is no common prefix, print `NONE`.",
    "constraints": [
      "1 <= words.length <= 200",
      "1 <= words[i].length <= 200",
      "Words consist of lowercase English letters."
    ],
    "examples": [
      {
        "input": "flower flow flight",
        "output": "fl"
      },
      {
        "input": "dog racecar car",
        "output": "NONE"
      }
    ],
    "starterTemplates": {
      "python": "# Longest Common Prefix - Read input from stdin\n# Format: single line of space-separated words\nimport sys\n\ndef longest_common_prefix(words):\n    # TODO: Return longest common prefix or 'NONE' if empty\n    return 'NONE'\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        words = raw.split()\n        res = longest_common_prefix(words)\n        print(res if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nstring longestCommonPrefix(const vector<string>& words) {\n    // TODO: Return longest common prefix or empty string if none\n    return \"\";\n}\n\nint main() {\n    vector<string> words;\n    string w;\n    while (cin >> w) words.push_back(w);\n    if (!words.empty()) {\n        string res = longestCommonPrefix(words);\n        cout << (res.empty() ? \"NONE\" : res) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction longestCommonPrefix(words) {\n  // TODO: Return longest common prefix or '' if none\n  return '';\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const words = raw.split(/\\s+/);\n  const res = longestCommonPrefix(words);\n  console.log(res || 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "longest-common-prefix-words-1",
        "name": "Shared Prefix",
        "stdin": "flower flow flight",
        "expectedStdout": "fl",
        "isHidden": false
      },
      {
        "id": "longest-common-prefix-words-2",
        "name": "No Prefix",
        "stdin": "dog racecar car",
        "expectedStdout": "NONE",
        "isHidden": false
      },
      {
        "id": "longest-common-prefix-words-3",
        "name": "Single Word",
        "stdin": "algorithm",
        "expectedStdout": "algorithm",
        "isHidden": true
      }
    ],
    "hints": [
      "Compare characters column by column across the lexicographically smallest and largest words after sorting."
    ],
    "acceptanceRate": "43.7%"
  },
  {
    "id": "merge-sorted-arrays-pair",
    "title": "Merge Two Sorted Arrays",
    "slug": "merge-sorted-arrays-pair",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers",
      "Sorting"
    ],
    "companyTags": [
      "FinScale",
      "ByteWorks"
    ],
    "description": "Given two non-decreasing integer arrays `nums1` and `nums2`, merge them into a single sorted array and print the space-separated result.\n\nInput line 1 contains `nums1` (`EMPTY` if empty); line 2 contains `nums2` (`EMPTY` if empty).",
    "constraints": [
      "0 <= nums1.length, nums2.length <= 10^4",
      "-10^9 <= nums[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "1 2 3\n2 5 6",
        "output": "1 2 2 3 5 6"
      },
      {
        "input": "EMPTY\n1 4",
        "output": "1 4"
      }
    ],
    "starterTemplates": {
      "python": "# Merge Two Sorted Arrays - Read input from stdin\n# Format: line 1 = nums1 (or EMPTY), line 2 = nums2 (or EMPTY)\nimport sys\n\ndef merge_sorted(a, b):\n    # TODO: Merge two sorted arrays into one sorted array\n    return []\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        a = [] if lines[0].strip() == 'EMPTY' else list(map(int, lines[0].split()))\n        b = [] if lines[1].strip() == 'EMPTY' else list(map(int, lines[1].split()))\n        print(' '.join(map(str, merge_sorted(a, b))))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nvector<int> mergeSorted(const vector<int>& a, const vector<int>& b) {\n    // TODO: Merge two sorted arrays into one sorted array\n    return {};\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    auto parse = [](const string& l) {\n        vector<int> v;\n        if (l == \"EMPTY\") return v;\n        istringstream iss(l);\n        int x;\n        while (iss >> x) v.push_back(x);\n        return v;\n    };\n    auto res = mergeSorted(parse(l1), parse(l2));\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction mergeSorted(a, b) {\n  // TODO: Merge two sorted arrays into one sorted array\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const parseLine = (l) => (l.trim() === 'EMPTY' || !l.trim() ? [] : l.trim().split(/\\s+/).map(Number));\n  console.log(mergeSorted(parseLine(lines[0]), parseLine(lines[1])).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "merge-sorted-arrays-pair-1",
        "name": "Two Non-Empty",
        "stdin": "1 2 3\n2 5 6",
        "expectedStdout": "1 2 2 3 5 6",
        "isHidden": false
      },
      {
        "id": "merge-sorted-arrays-pair-2",
        "name": "First Empty",
        "stdin": "EMPTY\n1 4",
        "expectedStdout": "1 4",
        "isHidden": false
      },
      {
        "id": "merge-sorted-arrays-pair-3",
        "name": "Interleaved Negatives",
        "stdin": "-5 0 7\n-3 2 10",
        "expectedStdout": "-5 -3 0 2 7 10",
        "isHidden": true
      }
    ],
    "hints": [
      "Use two pointers advancing through `nums1` and `nums2`, picking the smaller element at each step."
    ],
    "acceptanceRate": "51.0%"
  },
  {
    "id": "max-average-subarray-k",
    "title": "Maximum Average Subarray of Size K",
    "slug": "max-average-subarray-k",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window"
    ],
    "companyTags": [
      "QuantLabs",
      "DataGrid"
    ],
    "description": "Given an integer array `nums` and an integer `k`, find a contiguous subarray of length `k` that has the maximum average value, and print that maximum average formatted to 2 decimal places.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= k <= nums.length <= 10^5",
      "-10^4 <= nums[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "1 12 -5 -6 50 3\n4",
        "output": "12.75",
        "explanation": "Subarray [12, -5, -6, 50] has sum 51 and average 12.75."
      }
    ],
    "starterTemplates": {
      "python": "# Maximum Average Subarray of Size K - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = integer k\nimport sys\n\ndef find_max_average(nums, k):\n    # TODO: Return maximum average over any contiguous subarray of length k\n    return 0.0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        k = int(lines[1])\n        print(f\"{find_max_average(nums, k):.2f}\")\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <iomanip>\nusing namespace std;\n\ndouble findMaxAverage(const vector<int>& nums, int k) {\n    // TODO: Return maximum average over any contiguous subarray of length k\n    return 0.0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) {\n        cout << fixed << setprecision(2) << findMaxAverage(nums, k) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findMaxAverage(nums, k) {\n  // TODO: Return maximum average over any contiguous subarray of length k\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const nums = lines[0].trim().split(/\\s+/).map(Number);\n  const k = Number(lines[1].trim());\n  console.log(findMaxAverage(nums, k).toFixed(2));\n}\n"
    },
    "testCases": [
      {
        "id": "max-average-subarray-k-1",
        "name": "Standard Window",
        "stdin": "1 12 -5 -6 50 3\n4",
        "expectedStdout": "12.75",
        "isHidden": false
      },
      {
        "id": "max-average-subarray-k-2",
        "name": "Single Element",
        "stdin": "5\n1",
        "expectedStdout": "5.00",
        "isHidden": false
      },
      {
        "id": "max-average-subarray-k-3",
        "name": "All Negative",
        "stdin": "-10 -3 -7 -2\n2",
        "expectedStdout": "-4.50",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a fixed-size sliding window of width `k` to track the maximum window sum in O(n) time."
    ],
    "acceptanceRate": "44.2%"
  },
  {
    "id": "group-anagrams-buckets",
    "title": "Group Anagrams",
    "slug": "group-anagrams-buckets",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table",
      "String",
      "Sorting"
    ],
    "companyTags": [
      "CloudCore",
      "ByteWorks",
      "ApexSystems"
    ],
    "description": "Given space-separated lowercase strings `strs`, group all anagrams together.\n\nTo ensure deterministic output, sort words alphabetically within each group, and sort the groups by `(group.length, group[0])` ascending, printing one group per line.",
    "constraints": [
      "1 <= strs.length <= 10^4",
      "1 <= strs[i].length <= 100"
    ],
    "examples": [
      {
        "input": "eat tea tan ate nat bat",
        "output": "bat\nnat tan\nate eat tea"
      }
    ],
    "starterTemplates": {
      "python": "# Group Anagrams - Read input from stdin\n# Format: single line of space-separated lowercase strings\nimport sys\n\ndef group_anagrams(words):\n    # TODO: Group anagrams, sort within groups, sort groups by (len, first)\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        for grp in group_anagrams(raw.split()):\n            print(' '.join(grp))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\n#include <unordered_map>\n#include <algorithm>\nusing namespace std;\n\nvector<vector<string>> groupAnagrams(const vector<string>& words) {\n    // TODO: Group anagrams, sort within groups, sort groups by (size, first)\n    return {};\n}\n\nint main() {\n    vector<string> words;\n    string w;\n    while (cin >> w) words.push_back(w);\n    for (const auto& grp : groupAnagrams(words)) {\n        for (size_t i = 0; i < grp.size(); i++) {\n            if (i) cout << \" \";\n            cout << grp[i];\n        }\n        cout << \"\\n\";\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction groupAnagrams(words) {\n  // TODO: Group anagrams, sort within groups, sort groups by length then first word\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  for (const grp of groupAnagrams(raw.split(/\\s+/))) {\n    console.log(grp.join(' '));\n  }\n}\n"
    },
    "testCases": [
      {
        "id": "group-anagrams-buckets-1",
        "name": "Six Words",
        "stdin": "eat tea tan ate nat bat",
        "expectedStdout": "bat\nnat tan\nate eat tea",
        "isHidden": false
      },
      {
        "id": "group-anagrams-buckets-2",
        "name": "Single Word",
        "stdin": "a",
        "expectedStdout": "a",
        "isHidden": false
      },
      {
        "id": "group-anagrams-buckets-3",
        "name": "Two Groups",
        "stdin": "cab tin pew duh may ill buy bar max doc",
        "expectedStdout": "bar\nbuy\ncab\ndoc\nduh\nill\nmax\nmay\npew\ntin",
        "isHidden": true
      }
    ],
    "hints": [
      "Use the sorted character tuple (or 26-letter frequency tuple) as the hash map key."
    ],
    "acceptanceRate": "68.9%"
  },
  {
    "id": "top-k-frequent-nums",
    "title": "Top K Frequent Elements",
    "slug": "top-k-frequent-nums",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table",
      "Heap",
      "Sorting"
    ],
    "companyTags": [
      "DataGrid",
      "FinScale",
      "QuantLabs"
    ],
    "description": "Given an integer array `nums` and an integer `k`, return the `k` most frequent elements.\n\nBreak frequency ties by smaller numeric value first, and print the final `k` selected numbers sorted in ascending order as space-separated integers.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "1 <= k <= number of unique elements"
    ],
    "examples": [
      {
        "input": "1 1 1 2 2 3\n2",
        "output": "1 2"
      },
      {
        "input": "1\n1",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Top K Frequent Elements - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = integer k\nimport sys\n\ndef top_k_frequent(nums, k):\n    # TODO: Find k most frequent elements (tie-break smaller value), return sorted ascending\n    return []\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        k = int(lines[1])\n        print(' '.join(map(str, top_k_frequent(nums, k))))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <unordered_map>\n#include <algorithm>\nusing namespace std;\n\nvector<int> topKFrequent(const vector<int>& nums, int k) {\n    // TODO: Find k most frequent elements, return sorted ascending\n    return {};\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) {\n        auto res = topKFrequent(nums, k);\n        for (size_t i = 0; i < res.size(); i++) {\n            if (i) cout << \" \";\n            cout << res[i];\n        }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction topKFrequent(nums, k) {\n  // TODO: Find k most frequent elements (tie-break smaller value), return sorted ascending\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const nums = lines[0].trim().split(/\\s+/).map(Number);\n  const k = Number(lines[1].trim());\n  console.log(topKFrequent(nums, k).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "top-k-frequent-nums-1",
        "name": "Top Two",
        "stdin": "1 1 1 2 2 3\n2",
        "expectedStdout": "1 2",
        "isHidden": false
      },
      {
        "id": "top-k-frequent-nums-2",
        "name": "Single Element",
        "stdin": "1\n1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "top-k-frequent-nums-3",
        "name": "Tie Break",
        "stdin": "4 4 1 1 2 2 2\n2",
        "expectedStdout": "1 2",
        "isHidden": true
      }
    ],
    "hints": [
      "Count frequencies with a hash map, then use bucket sort or a min-heap of size k."
    ],
    "acceptanceRate": "63.1%"
  },
  {
    "id": "product-except-self",
    "title": "Product of Array Except Self",
    "slug": "product-except-self",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Prefix Sums",
    "tags": [
      "Array",
      "Prefix Sum"
    ],
    "companyTags": [
      "ApexSystems",
      "CloudCore",
      "QuantLabs"
    ],
    "description": "Given an integer array `nums`, return an array `answer` such that `answer[i]` equals the product of all elements of `nums` except `nums[i]`.\n\nSolve in `O(n)` time without using the division operation.",
    "constraints": [
      "2 <= nums.length <= 10^5",
      "-30 <= nums[i] <= 30",
      "Products fit within a 32-bit signed integer."
    ],
    "examples": [
      {
        "input": "1 2 3 4",
        "output": "24 12 8 6"
      },
      {
        "input": "-1 1 0 -3 3",
        "output": "0 0 9 0 0"
      }
    ],
    "starterTemplates": {
      "python": "# Product of Array Except Self - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef product_except_self(nums):\n    # TODO: Compute product except self without division in O(n)\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, product_except_self(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> productExceptSelf(const vector<int>& nums) {\n    // TODO: Compute product except self without division in O(n)\n    return {};\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = productExceptSelf(nums);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction productExceptSelf(nums) {\n  // TODO: Compute product except self without division in O(n)\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const nums = raw.split(/\\s+/).map(Number);\n  console.log(productExceptSelf(nums).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "product-except-self-1",
        "name": "Positive Values",
        "stdin": "1 2 3 4",
        "expectedStdout": "24 12 8 6",
        "isHidden": false
      },
      {
        "id": "product-except-self-2",
        "name": "Contains Zero",
        "stdin": "-1 1 0 -3 3",
        "expectedStdout": "0 0 9 0 0",
        "isHidden": false
      },
      {
        "id": "product-except-self-3",
        "name": "Two Zeroes",
        "stdin": "0 4 0 2",
        "expectedStdout": "0 0 0 0",
        "isHidden": true
      }
    ],
    "hints": [
      "Compute prefix products from left to right, then multiply by suffix products from right to left."
    ],
    "acceptanceRate": "66.3%"
  },
  {
    "id": "longest-consecutive-run",
    "title": "Longest Consecutive Sequence",
    "slug": "longest-consecutive-run",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table"
    ],
    "companyTags": [
      "ByteWorks",
      "NexaTech",
      "FinScale"
    ],
    "description": "Given an unsorted array of integers `nums`, return the length of the longest consecutive elements sequence.\n\nYour algorithm must run in `O(n)` average time.",
    "constraints": [
      "0 <= nums.length <= 10^5",
      "-10^9 <= nums[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "100 4 200 1 3 2",
        "output": "4",
        "explanation": "Longest consecutive sequence is [1, 2, 3, 4]."
      },
      {
        "input": "0 3 7 2 5 8 4 6 0 1",
        "output": "9"
      }
    ],
    "starterTemplates": {
      "python": "# Longest Consecutive Sequence - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef longest_consecutive(nums):\n    # TODO: Return length of longest consecutive sequence in O(n)\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    nums = list(map(int, raw.split())) if raw else []\n    print(longest_consecutive(nums))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <unordered_set>\nusing namespace std;\n\nint longestConsecutive(const vector<int>& nums) {\n    // TODO: Return length of longest consecutive sequence in O(n)\n    return 0;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    cout << longestConsecutive(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction longestConsecutive(nums) {\n  // TODO: Return length of longest consecutive sequence in O(n)\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconst nums = raw ? raw.split(/\\s+/).map(Number) : [];\nconsole.log(longestConsecutive(nums));\n"
    },
    "testCases": [
      {
        "id": "longest-consecutive-run-1",
        "name": "Sequence Four",
        "stdin": "100 4 200 1 3 2",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "longest-consecutive-run-2",
        "name": "Sequence Nine",
        "stdin": "0 3 7 2 5 8 4 6 0 1",
        "expectedStdout": "9",
        "isHidden": false
      },
      {
        "id": "longest-consecutive-run-3",
        "name": "Negative Sequence",
        "stdin": "-2 -3 -1 10 11",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Store all values in a hash set and only start counting upward when `num - 1` is not in the set."
    ],
    "acceptanceRate": "47.3%"
  },
  {
    "id": "container-with-most-water",
    "title": "Container With Most Water",
    "slug": "container-with-most-water",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers",
      "Greedy"
    ],
    "companyTags": [
      "CloudCore",
      "ApexSystems",
      "QuantLabs"
    ],
    "description": "Given an integer array `height` of length `n` representing vertical lines at positions `0..n-1`, find two lines that together with the x-axis form a container holding the maximum amount of water.",
    "constraints": [
      "2 <= height.length <= 10^5",
      "0 <= height[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "1 8 6 2 5 4 8 3 7",
        "output": "49"
      },
      {
        "input": "1 1",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Container With Most Water - Read input from stdin\n# Format: single line of space-separated integers height\nimport sys\n\ndef max_area(height):\n    # TODO: Use two pointers to compute the maximum water area\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(max_area(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint maxArea(const vector<int>& height) {\n    // TODO: Use two pointers to compute the maximum water area\n    return 0;\n}\n\nint main() {\n    vector<int> h;\n    int x;\n    while (cin >> x) h.push_back(x);\n    if (!h.empty()) cout << maxArea(h) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction maxArea(height) {\n  // TODO: Use two pointers to compute the maximum water area\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(maxArea(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "container-with-most-water-1",
        "name": "Standard Basin",
        "stdin": "1 8 6 2 5 4 8 3 7",
        "expectedStdout": "49",
        "isHidden": false
      },
      {
        "id": "container-with-most-water-2",
        "name": "Two Ones",
        "stdin": "1 1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "container-with-most-water-3",
        "name": "Symmetric Peaks",
        "stdin": "4 3 2 1 4",
        "expectedStdout": "16",
        "isHidden": true
      }
    ],
    "hints": [
      "Start pointers at both ends and always move the pointer pointing to the shorter line inward."
    ],
    "acceptanceRate": "55.9%"
  },
  {
    "id": "three-sum-triplets",
    "title": "Three Sum to Zero",
    "slug": "three-sum-triplets",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers",
      "Sorting"
    ],
    "companyTags": [
      "FinScale",
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given an integer array `nums`, find all unique triplets `[a, b, c]` such that `a + b + c == 0`.\n\nPrint each triplet in non-decreasing order (`a b c`), sorted lexicographically, one per line. Print `NONE` if no valid triplet exists.",
    "constraints": [
      "3 <= nums.length <= 3000",
      "-10^5 <= nums[i] <= 10^5"
    ],
    "examples": [
      {
        "input": "-1 0 1 2 -1 -4",
        "output": "-1 -1 2\n-1 0 1"
      },
      {
        "input": "0 1 1",
        "output": "NONE"
      }
    ],
    "starterTemplates": {
      "python": "# Three Sum to Zero - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef three_sum(nums):\n    # TODO: Return sorted unique triplets [a, b, c] summing to 0\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        res = three_sum(list(map(int, raw.split())))\n        print('\\n'.join(' '.join(map(str, t)) for t in res) if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<vector<int>> threeSum(vector<int>& nums) {\n    // TODO: Return sorted unique triplets [a, b, c] summing to 0\n    return {};\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = threeSum(nums);\n    if (res.empty()) cout << \"NONE\\n\";\n    else {\n        for (const auto& t : res) cout << t[0] << \" \" << t[1] << \" \" << t[2] << \"\\n\";\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction threeSum(nums) {\n  // TODO: Return sorted unique triplets [a, b, c] summing to 0\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const res = threeSum(raw.split(/\\s+/).map(Number));\n  console.log(res.length ? res.map((t) => t.join(' ')).join('\\n') : 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "three-sum-triplets-1",
        "name": "Two Triplets",
        "stdin": "-1 0 1 2 -1 -4",
        "expectedStdout": "-1 -1 2\n-1 0 1",
        "isHidden": false
      },
      {
        "id": "three-sum-triplets-2",
        "name": "No Triplets",
        "stdin": "0 1 1",
        "expectedStdout": "NONE",
        "isHidden": false
      },
      {
        "id": "three-sum-triplets-3",
        "name": "All Zeroes",
        "stdin": "0 0 0 0",
        "expectedStdout": "0 0 0",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort `nums`, fix the first element while skipping duplicates, and use two pointers on the remaining suffix."
    ],
    "acceptanceRate": "35.1%"
  },
  {
    "id": "subarray-sum-equals-k",
    "title": "Subarray Sum Equals K",
    "slug": "subarray-sum-equals-k",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Prefix Sums",
    "tags": [
      "Array",
      "Hash Table",
      "Prefix Sum"
    ],
    "companyTags": [
      "QuantLabs",
      "DataGrid",
      "FinScale"
    ],
    "description": "Given an integer array `nums` and an integer `k`, return the total number of contiguous subarrays whose sum equals `k`.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= nums.length <= 2 * 10^4",
      "-1000 <= nums[i] <= 1000",
      "-10^7 <= k <= 10^7"
    ],
    "examples": [
      {
        "input": "1 1 1\n2",
        "output": "2"
      },
      {
        "input": "1 2 3\n3",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Subarray Sum Equals K - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = integer k\nimport sys\n\ndef subarray_sum(nums, k):\n    # TODO: Count subarrays summing to k using prefix sum counts\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        k = int(lines[1])\n        print(subarray_sum(nums, k))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nint subarraySum(const vector<int>& nums, int k) {\n    // TODO: Count subarrays summing to k using prefix sum counts\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) cout << subarraySum(nums, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction subarraySum(nums, k) {\n  // TODO: Count subarrays summing to k using prefix sum counts\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(subarraySum(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "subarray-sum-equals-k-1",
        "name": "Ones",
        "stdin": "1 1 1\n2",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "subarray-sum-equals-k-2",
        "name": "One Two Three",
        "stdin": "1 2 3\n3",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "subarray-sum-equals-k-3",
        "name": "Negative Zero Sum",
        "stdin": "1 -1 0\n0",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Store prefix sum frequencies in a map initialized with `{0: 1}` and add `freq[curr_sum - k]` at each step."
    ],
    "acceptanceRate": "43.9%"
  },
  {
    "id": "minimum-size-subarray-sum",
    "title": "Minimum Size Subarray Sum",
    "slug": "minimum-size-subarray-sum",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window",
      "Binary Search"
    ],
    "companyTags": [
      "ApexSystems",
      "NexaTech"
    ],
    "description": "Given an array of positive integers `nums` and a positive integer `target`, return the minimal length of a contiguous subarray whose sum is greater than or equal to `target`. If no such subarray exists, print `0`.\n\nInput line 1 contains `nums`; line 2 contains `target`.",
    "constraints": [
      "1 <= target <= 10^9",
      "1 <= nums.length <= 10^5",
      "1 <= nums[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "2 3 1 2 4 3\n7",
        "output": "2",
        "explanation": "Subarray [4, 3] has minimal length 2."
      },
      {
        "input": "1 1 1 1 1\n11",
        "output": "0"
      }
    ],
    "starterTemplates": {
      "python": "# Minimum Size Subarray Sum - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = integer target\nimport sys\n\ndef min_subarray_len(target, nums):\n    # TODO: Return minimal subarray length with sum >= target, or 0\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        target = int(lines[1])\n        print(min_subarray_len(target, nums))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint minSubArrayLen(int target, const vector<int>& nums) {\n    // TODO: Return minimal subarray length with sum >= target, or 0\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int target;\n    if (cin >> target) cout << minSubArrayLen(target, nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minSubArrayLen(target, nums) {\n  // TODO: Return minimal subarray length with sum >= target, or 0\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const nums = lines[0].trim().split(/\\s+/).map(Number);\n  const target = Number(lines[1].trim());\n  console.log(minSubArrayLen(target, nums));\n}\n"
    },
    "testCases": [
      {
        "id": "minimum-size-subarray-sum-1",
        "name": "Minimal Two",
        "stdin": "2 3 1 2 4 3\n7",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "minimum-size-subarray-sum-2",
        "name": "Impossible",
        "stdin": "1 1 1 1 1\n11",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "minimum-size-subarray-sum-3",
        "name": "Single Exact",
        "stdin": "1 4 4\n4",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Expand right to grow the sum; while window sum >= target, record min length and shrink from left."
    ],
    "acceptanceRate": "47.4%"
  },
  {
    "id": "longest-repeating-char-replace",
    "title": "Longest Repeating Character Replacement",
    "slug": "longest-repeating-char-replace",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sliding Window",
    "tags": [
      "String",
      "Sliding Window",
      "Hash Table"
    ],
    "companyTags": [
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given an uppercase English string `s` and an integer `k`, you can replace at most `k` characters with any uppercase letter.\n\nReturn the length of the longest substring containing the same letter after performing at most `k` operations.\n\nInput line 1 contains `s`; line 2 contains `k`.",
    "constraints": [
      "1 <= s.length <= 10^5",
      "0 <= k <= s.length"
    ],
    "examples": [
      {
        "input": "ABAB\n2",
        "output": "4"
      },
      {
        "input": "AABABBA\n1",
        "output": "4"
      }
    ],
    "starterTemplates": {
      "python": "# Longest Repeating Character Replacement - Read input from stdin\n# Format: line 1 = uppercase string s, line 2 = integer k\nimport sys\n\ndef character_replacement(s, k):\n    # TODO: Sliding window tracking max frequency in current window\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(character_replacement(lines[0].strip(), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <array>\n#include <algorithm>\nusing namespace std;\n\nint characterReplacement(const string& s, int k) {\n    // TODO: Sliding window tracking max frequency in current window\n    return 0;\n}\n\nint main() {\n    string s;\n    int k;\n    if (getline(cin, s) && (cin >> k)) {\n        cout << characterReplacement(s, k) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction characterReplacement(s, k) {\n  // TODO: Sliding window tracking max frequency in current window\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(characterReplacement(lines[0].trim(), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "longest-repeating-char-replace-1",
        "name": "All Replaceable",
        "stdin": "ABAB\n2",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "longest-repeating-char-replace-2",
        "name": "One Replacement",
        "stdin": "AABABBA\n1",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "longest-repeating-char-replace-3",
        "name": "Zero Budget",
        "stdin": "AAABBC\n0",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "A window [l..r] is valid when `(r - l + 1) - max_freq <= k`."
    ],
    "acceptanceRate": "54.3%"
  },
  {
    "id": "permutation-in-string-window",
    "title": "Permutation in String",
    "slug": "permutation-in-string-window",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sliding Window",
    "tags": [
      "String",
      "Sliding Window",
      "Hash Table"
    ],
    "companyTags": [
      "NexaTech",
      "FinScale"
    ],
    "description": "Given two lowercase strings `s1` and `s2`, print `true` if `s2` contains any permutation of `s1` as a contiguous substring, or `false` otherwise.\n\nInput line 1 contains `s1`; line 2 contains `s2`.",
    "constraints": [
      "1 <= s1.length, s2.length <= 10^4",
      "s1 and s2 consist of lowercase English letters."
    ],
    "examples": [
      {
        "input": "ab\neidbaooo",
        "output": "true",
        "explanation": "s2 contains 'ba', a permutation of 'ab'."
      },
      {
        "input": "ab\neidboaoo",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Permutation in String - Read input from stdin\n# Format: line 1 = string s1, line 2 = string s2\nimport sys\n\ndef check_inclusion(s1, s2):\n    # TODO: Return True if s2 contains a permutation of s1\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print('true' if check_inclusion(lines[0].strip(), lines[1].strip()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <array>\nusing namespace std;\n\nbool checkInclusion(const string& s1, const string& s2) {\n    // TODO: Return true if s2 contains a permutation of s1\n    return false;\n}\n\nint main() {\n    string s1, s2;\n    if (getline(cin, s1) && getline(cin, s2)) {\n        cout << (checkInclusion(s1, s2) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction checkInclusion(s1, s2) {\n  // TODO: Return true if s2 contains a permutation of s1\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(checkInclusion(lines[0].trim(), lines[1].trim()) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "permutation-in-string-window-1",
        "name": "Contains Permutation",
        "stdin": "ab\neidbaooo",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "permutation-in-string-window-2",
        "name": "Missing Permutation",
        "stdin": "ab\neidboaoo",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "permutation-in-string-window-3",
        "name": "Pattern Longer",
        "stdin": "abcd\nabc",
        "expectedStdout": "false",
        "isHidden": true
      }
    ],
    "hints": [
      "Slide a fixed window of size `len(s1)` over `s2` and compare 26-element character frequency arrays."
    ],
    "acceptanceRate": "44.6%"
  },
  {
    "id": "sort-colors-dutch-flag",
    "title": "Sort Colors (Dutch National Flag)",
    "slug": "sort-colors-dutch-flag",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Two Pointers",
    "tags": [
      "Array",
      "Two Pointers",
      "Sorting"
    ],
    "companyTags": [
      "ApexSystems",
      "DataGrid"
    ],
    "description": "Given an array `nums` with `n` objects colored `0`, `1`, or `2`, sort them in-place so objects of the same value are adjacent in the order `0`, `1`, `2`.\n\nSolve in a single one-pass `O(n)` scan with `O(1)` extra space.",
    "constraints": [
      "1 <= nums.length <= 300",
      "nums[i] is 0, 1, or 2."
    ],
    "examples": [
      {
        "input": "2 0 2 1 1 0",
        "output": "0 0 1 1 2 2"
      },
      {
        "input": "2 0 1",
        "output": "0 1 2"
      }
    ],
    "starterTemplates": {
      "python": "# Sort Colors (Dutch National Flag) - Read input from stdin\n# Format: single line of space-separated values in {0, 1, 2}\nimport sys\n\ndef sort_colors(nums):\n    # TODO: Three-way partition in-place in a single pass\n    return nums\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, sort_colors(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvoid sortColors(vector<int>& nums) {\n    // TODO: Three-way partition in-place in a single pass\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    sortColors(nums);\n    for (size_t i = 0; i < nums.size(); i++) {\n        if (i) cout << \" \";\n        cout << nums[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction sortColors(nums) {\n  // TODO: Three-way partition in-place in a single pass\n  return nums;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(sortColors(raw.split(/\\s+/).map(Number)).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "sort-colors-dutch-flag-1",
        "name": "Six Elements",
        "stdin": "2 0 2 1 1 0",
        "expectedStdout": "0 0 1 1 2 2",
        "isHidden": false
      },
      {
        "id": "sort-colors-dutch-flag-2",
        "name": "Three Elements",
        "stdin": "2 0 1",
        "expectedStdout": "0 1 2",
        "isHidden": false
      },
      {
        "id": "sort-colors-dutch-flag-3",
        "name": "Already Sorted",
        "stdin": "0 0 1 2 2",
        "expectedStdout": "0 0 1 2 2",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain three pointers `low`, `mid`, `high`: swap `0`s to `low` and `2`s to `high`."
    ],
    "acceptanceRate": "64.2%"
  },
  {
    "id": "max-consecutive-ones-flips",
    "title": "Max Consecutive Ones With K Flips",
    "slug": "max-consecutive-ones-flips",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window"
    ],
    "companyTags": [
      "CloudCore",
      "QuantLabs"
    ],
    "description": "Given a binary array `nums` and an integer `k`, return the maximum number of consecutive `1`s in the array if you can flip at most `k` `0`s.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "nums[i] is 0 or 1",
      "0 <= k <= nums.length"
    ],
    "examples": [
      {
        "input": "1 1 1 0 0 0 1 1 1 1 0\n2",
        "output": "6"
      }
    ],
    "starterTemplates": {
      "python": "# Max Consecutive Ones With K Flips - Read input from stdin\n# Format: line 1 = binary array nums, line 2 = integer k\nimport sys\n\ndef longest_ones(nums, k):\n    # TODO: Sliding window with at most k zeroes\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        k = int(lines[1])\n        print(longest_ones(nums, k))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint longestOnes(const vector<int>& nums, int k) {\n    // TODO: Sliding window with at most k zeroes\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) cout << longestOnes(nums, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction longestOnes(nums, k) {\n  // TODO: Sliding window with at most k zeroes\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(longestOnes(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "max-consecutive-ones-flips-1",
        "name": "Two Flips",
        "stdin": "1 1 1 0 0 0 1 1 1 1 0\n2",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "max-consecutive-ones-flips-2",
        "name": "Three Flips",
        "stdin": "0 0 1 1 0 0 1 1 1 0 1 1 0 0 0 1 1 1 1\n3",
        "expectedStdout": "10",
        "isHidden": false
      },
      {
        "id": "max-consecutive-ones-flips-3",
        "name": "Zero Flips",
        "stdin": "0 1 1 0 1\n0",
        "expectedStdout": "2",
        "isHidden": true
      }
    ],
    "hints": [
      "Keep a sliding window containing at most `k` zeroes; shrink from the left whenever zero count exceeds `k`."
    ],
    "acceptanceRate": "63.8%"
  },
  {
    "id": "fruit-into-baskets-window",
    "title": "Fruit Into Baskets",
    "slug": "fruit-into-baskets-window",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window",
      "Hash Table"
    ],
    "companyTags": [
      "ByteWorks",
      "DataGrid"
    ],
    "description": "Given an integer array `fruits` where `fruits[i]` is the type of fruit on tree `i`, find the maximum number of fruits you can pick in a single contiguous subarray containing at most 2 distinct fruit types.",
    "constraints": [
      "1 <= fruits.length <= 10^5",
      "0 <= fruits[i] < fruits.length"
    ],
    "examples": [
      {
        "input": "1 2 1",
        "output": "3"
      },
      {
        "input": "1 2 3 2 2",
        "output": "4",
        "explanation": "Subarray [2, 3, 2, 2] has length 4."
      }
    ],
    "starterTemplates": {
      "python": "# Fruit Into Baskets - Read input from stdin\n# Format: single line of space-separated integers fruits\nimport sys\n\ndef total_fruit(fruits):\n    # TODO: Longest subarray with at most 2 distinct values\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(total_fruit(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <unordered_map>\n#include <algorithm>\nusing namespace std;\n\nint totalFruit(const vector<int>& fruits) {\n    // TODO: Longest subarray with at most 2 distinct values\n    return 0;\n}\n\nint main() {\n    vector<int> f;\n    int x;\n    while (cin >> x) f.push_back(x);\n    if (!f.empty()) cout << totalFruit(f) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction totalFruit(fruits) {\n  // TODO: Longest subarray with at most 2 distinct values\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(totalFruit(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "fruit-into-baskets-window-1",
        "name": "Two Types",
        "stdin": "1 2 1",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "fruit-into-baskets-window-2",
        "name": "Switch Type",
        "stdin": "1 2 3 2 2",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "fruit-into-baskets-window-3",
        "name": "Single Type",
        "stdin": "5 5 5 5",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a sliding window with a frequency map of fruit types, shrinking while distinct count > 2."
    ],
    "acceptanceRate": "44.5%"
  },
  {
    "id": "range-sum-query-2d-matrix",
    "title": "2D Matrix Range Sum Query",
    "slug": "range-sum-query-2d-matrix",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Prefix Sums",
    "tags": [
      "Array",
      "Matrix",
      "Prefix Sum"
    ],
    "companyTags": [
      "FinScale",
      "QuantLabs"
    ],
    "description": "Given an `R x C` integer matrix and `Q` submatrix sum queries `(r1, c1, r2, c2)` (0-indexed inclusive), answer each query in `O(1)` time using a 2D prefix sum table.\n\nInput starts with `R C`, followed by `R` rows of `C` integers, then `Q`, followed by `Q` lines of `r1 c1 r2 c2`. Print each query sum on its own line.",
    "constraints": [
      "1 <= R, C <= 200",
      "1 <= Q <= 10^4",
      "-10^5 <= matrix[i][j] <= 10^5"
    ],
    "examples": [
      {
        "input": "3 3\n1 2 3\n4 5 6\n7 8 9\n2\n0 0 1 1\n1 1 2 2",
        "output": "12\n28"
      }
    ],
    "starterTemplates": {
      "python": "# 2D Matrix Range Sum Query - Read input from stdin\n# Format: R C, R rows, Q, Q lines of r1 c1 r2 c2\nimport sys\n\ndef solve_2d_queries(mat, queries):\n    # TODO: Build 2D prefix sum table and answer queries\n    return [0] * len(queries)\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        idx = 0\n        r, c = data[idx], data[idx + 1]; idx += 2\n        mat = []\n        for _ in range(r):\n            mat.append(data[idx:idx + c]); idx += c\n        q = data[idx]; idx += 1\n        queries = []\n        for _ in range(q):\n            queries.append(tuple(data[idx:idx + 4])); idx += 4\n        for ans in solve_2d_queries(mat, queries):\n            print(ans)\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <array>\nusing namespace std;\n\nvector<long long> solve2dQueries(const vector<vector<int>>& mat, const vector<array<int, 4>>& queries) {\n    // TODO: Build 2D prefix sum table and answer queries\n    return vector<long long>(queries.size(), 0);\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<vector<int>> mat(r, vector<int>(c));\n    for (int i = 0; i < r; i++)\n        for (int j = 0; j < c; j++) cin >> mat[i][j];\n    int q;\n    cin >> q;\n    vector<array<int, 4>> queries(q);\n    for (int i = 0; i < q; i++)\n        cin >> queries[i][0] >> queries[i][1] >> queries[i][2] >> queries[i][3];\n    for (long long ans : solve2dQueries(mat, queries)) cout << ans << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction solve2dQueries(mat, queries) {\n  // TODO: Build 2D prefix sum table and answer queries\n  return queries.map(() => 0);\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  let idx = 0;\n  const r = data[idx++], c = data[idx++];\n  const mat = [];\n  for (let i = 0; i < r; i++) {\n    mat.push(data.slice(idx, idx + c));\n    idx += c;\n  }\n  const q = data[idx++];\n  const queries = [];\n  for (let i = 0; i < q; i++) {\n    queries.push([data[idx++], data[idx++], data[idx++], data[idx++]]);\n  }\n  for (const ans of solve2dQueries(mat, queries)) console.log(ans);\n}\n"
    },
    "testCases": [
      {
        "id": "range-sum-query-2d-matrix-1",
        "name": "3x3 Grid",
        "stdin": "3 3\n1 2 3\n4 5 6\n7 8 9\n2\n0 0 1 1\n1 1 2 2",
        "expectedStdout": "12\n28",
        "isHidden": false
      },
      {
        "id": "range-sum-query-2d-matrix-2",
        "name": "With Negatives",
        "stdin": "2 3\n-1 4 2\n3 -5 6\n2\n0 0 1 2\n0 1 1 1",
        "expectedStdout": "9\n-1",
        "isHidden": false
      },
      {
        "id": "range-sum-query-2d-matrix-3",
        "name": "Single Cell",
        "stdin": "1 1\n42\n1\n0 0 0 0",
        "expectedStdout": "42",
        "isHidden": true
      }
    ],
    "hints": [
      "Build `pref[r+1][c+1]` so `sum(r1..r2, c1..c2) = pref[r2+1][c2+1] - pref[r1][c2+1] - pref[r2+1][c1] + pref[r1][c1]`."
    ],
    "acceptanceRate": "54.9%"
  },
  {
    "id": "minimum-window-substring",
    "title": "Minimum Window Substring",
    "slug": "minimum-window-substring",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sliding Window",
    "tags": [
      "String",
      "Sliding Window",
      "Hash Table"
    ],
    "companyTags": [
      "CloudCore",
      "QuantLabs",
      "ByteWorks"
    ],
    "description": "Given two strings `s` and `t`, return the minimum contiguous substring of `s` such that every character in `t` (including duplicates) is included in the window.\n\nIf no such substring exists, print `NONE`.\n\nInput line 1 contains `s`; line 2 contains `t`.",
    "constraints": [
      "1 <= s.length, t.length <= 10^5",
      "s and t consist of uppercase and lowercase English letters."
    ],
    "examples": [
      {
        "input": "ADOBECODEBANC\nABC",
        "output": "BANC"
      },
      {
        "input": "a\naa",
        "output": "NONE"
      }
    ],
    "starterTemplates": {
      "python": "# Minimum Window Substring - Read input from stdin\n# Format: line 1 = string s, line 2 = string t\nimport sys\n\ndef min_window(s, t):\n    # TODO: Return minimum window substring of s containing all chars of t, or 'NONE'\n    return 'NONE'\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        res = min_window(lines[0].strip(), lines[1].strip())\n        print(res if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <unordered_map>\nusing namespace std;\n\nstring minWindow(const string& s, const string& t) {\n    // TODO: Return minimum window substring of s containing all chars of t\n    return \"\";\n}\n\nint main() {\n    string s, t;\n    if (getline(cin, s) && getline(cin, t)) {\n        string res = minWindow(s, t);\n        cout << (res.empty() ? \"NONE\" : res) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minWindow(s, t) {\n  // TODO: Return minimum window substring of s containing all chars of t, or ''\n  return '';\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const res = minWindow(lines[0].trim(), lines[1].trim());\n  console.log(res || 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "minimum-window-substring-1",
        "name": "Classic BANC",
        "stdin": "ADOBECODEBANC\nABC",
        "expectedStdout": "BANC",
        "isHidden": false
      },
      {
        "id": "minimum-window-substring-2",
        "name": "Impossible Duplicate",
        "stdin": "a\naa",
        "expectedStdout": "NONE",
        "isHidden": false
      },
      {
        "id": "minimum-window-substring-3",
        "name": "Exact Match",
        "stdin": "a\na",
        "expectedStdout": "a",
        "isHidden": true
      }
    ],
    "hints": [
      "Expand right until all required character counts from `t` are satisfied, then contract left as tightly as possible."
    ],
    "acceptanceRate": "43.5%"
  },
  {
    "id": "sliding-window-maximum",
    "title": "Sliding Window Maximum",
    "slug": "sliding-window-maximum",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window",
      "Monotonic Queue"
    ],
    "companyTags": [
      "FinScale",
      "QuantLabs",
      "ApexSystems"
    ],
    "description": "Given an integer array `nums` and a sliding window size `k`, move the window from left to right by 1 position at a time and print the maximum value in each window as space-separated integers.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= k <= nums.length <= 10^5",
      "-10^4 <= nums[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "1 3 -1 -3 5 3 6 7\n3",
        "output": "3 3 5 5 6 7"
      }
    ],
    "starterTemplates": {
      "python": "# Sliding Window Maximum - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = integer k\nimport sys\n\ndef max_sliding_window(nums, k):\n    # TODO: Use a monotonic deque for O(n) sliding window maximums\n    return []\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        k = int(lines[1])\n        print(' '.join(map(str, max_sliding_window(nums, k))))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <deque>\nusing namespace std;\n\nvector<int> maxSlidingWindow(const vector<int>& nums, int k) {\n    // TODO: Use a monotonic deque for O(n) sliding window maximums\n    return {};\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) {\n        auto res = maxSlidingWindow(nums, k);\n        for (size_t i = 0; i < res.size(); i++) {\n            if (i) cout << \" \";\n            cout << res[i];\n        }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction maxSlidingWindow(nums, k) {\n  // TODO: Use a monotonic deque for O(n) sliding window maximums\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(maxSlidingWindow(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "sliding-window-maximum-1",
        "name": "Window Three",
        "stdin": "1 3 -1 -3 5 3 6 7\n3",
        "expectedStdout": "3 3 5 5 6 7",
        "isHidden": false
      },
      {
        "id": "sliding-window-maximum-2",
        "name": "Window One",
        "stdin": "4 -2 9\n1",
        "expectedStdout": "4 -2 9",
        "isHidden": false
      },
      {
        "id": "sliding-window-maximum-3",
        "name": "Decreasing Array",
        "stdin": "9 7 5 3 1\n3",
        "expectedStdout": "9 7 5",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a monotonic decreasing deque storing indices; pop out-of-window front indices and smaller back elements."
    ],
    "acceptanceRate": "46.8%"
  },
  {
    "id": "first-missing-positive",
    "title": "First Missing Positive",
    "slug": "first-missing-positive",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Arrays & Hashing",
    "tags": [
      "Array",
      "Hash Table"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech",
      "ByteWorks"
    ],
    "description": "Given an unsorted integer array `nums`, return the smallest positive integer (`>= 1`) that is not present in `nums`.\n\nSolve in `O(n)` time and `O(1)` auxiliary space using cyclic index placement.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "-2^31 <= nums[i] <= 2^31 - 1"
    ],
    "examples": [
      {
        "input": "1 2 0",
        "output": "3"
      },
      {
        "input": "3 4 -1 1",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# First Missing Positive - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef first_missing_positive(nums):\n    # TODO: Find smallest missing positive integer in O(n) time, O(1) space\n    return 1\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(first_missing_positive(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint firstMissingPositive(vector<int>& nums) {\n    // TODO: Find smallest missing positive integer in O(n) time, O(1) space\n    return 1;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << firstMissingPositive(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction firstMissingPositive(nums) {\n  // TODO: Find smallest missing positive integer in O(n) time, O(1) space\n  return 1;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(firstMissingPositive(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "first-missing-positive-1",
        "name": "Gap Three",
        "stdin": "1 2 0",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "first-missing-positive-2",
        "name": "Gap Two",
        "stdin": "3 4 -1 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "first-missing-positive-3",
        "name": "Large Values",
        "stdin": "7 8 9 11 12",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Place each value `v` in `[1..n]` at index `v - 1` by swapping, then find the first index where `nums[i] != i + 1`."
    ],
    "acceptanceRate": "39.8%"
  },
  {
    "id": "subarrays-k-distinct-ints",
    "title": "Subarrays with K Different Integers",
    "slug": "subarrays-k-distinct-ints",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window",
      "Hash Table"
    ],
    "companyTags": [
      "DataGrid",
      "QuantLabs"
    ],
    "description": "Given an integer array `nums` and an integer `k`, return the number of contiguous subarrays of `nums` that contain **exactly** `k` distinct integers.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= nums.length <= 2 * 10^4",
      "1 <= nums[i], k <= nums.length"
    ],
    "examples": [
      {
        "input": "1 2 1 2 3\n2",
        "output": "7"
      },
      {
        "input": "1 2 1 3 4\n3",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Subarrays with K Different Integers - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = integer k\nimport sys\n\ndef subarrays_with_k_distinct(nums, k):\n    # TODO: Compute atMost(k) - atMost(k - 1)\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(subarrays_with_k_distinct(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nint subarraysWithKDistinct(const vector<int>& nums, int k) {\n    // TODO: Compute atMost(k) - atMost(k - 1)\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) cout << subarraysWithKDistinct(nums, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction subarraysWithKDistinct(nums, k) {\n  // TODO: Compute atMost(k) - atMost(k - 1)\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(subarraysWithKDistinct(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "subarrays-k-distinct-ints-1",
        "name": "Two Distinct",
        "stdin": "1 2 1 2 3\n2",
        "expectedStdout": "7",
        "isHidden": false
      },
      {
        "id": "subarrays-k-distinct-ints-2",
        "name": "Three Distinct",
        "stdin": "1 2 1 3 4\n3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "subarrays-k-distinct-ints-3",
        "name": "One Distinct",
        "stdin": "2 2 2\n1",
        "expectedStdout": "6",
        "isHidden": true
      }
    ],
    "hints": [
      "Use the identity `exact(k) = atMost(k) - atMost(k - 1)` with a standard sliding window."
    ],
    "acceptanceRate": "63.4%"
  },
  {
    "id": "count-subarrays-fixed-bounds",
    "title": "Count Subarrays With Fixed Bounds",
    "slug": "count-subarrays-fixed-bounds",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sliding Window",
    "tags": [
      "Array",
      "Sliding Window"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore"
    ],
    "description": "Given an integer array `nums` and two integers `minK` and `maxK`, return the number of fixed-bound subarrays — contiguous subarrays whose minimum value equals `minK` and maximum value equals `maxK`.\n\nInput line 1 contains `nums`; line 2 contains `minK maxK`.",
    "constraints": [
      "2 <= nums.length <= 10^5",
      "1 <= nums[i], minK, maxK <= 10^6"
    ],
    "examples": [
      {
        "input": "1 3 5 2 7 5\n1 5",
        "output": "2",
        "explanation": "Valid subarrays are [1,3,5] and [1,3,5,2]."
      }
    ],
    "starterTemplates": {
      "python": "# Count Subarrays With Fixed Bounds - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = minK maxK\nimport sys\n\ndef count_subarrays(nums, min_k, max_k):\n    # TODO: Track last out-of-bounds index, last min_k, and last max_k\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        min_k, max_k = map(int, lines[1].split())\n        print(count_subarrays(nums, min_k, max_k))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nlong long countSubarrays(const vector<int>& nums, int minK, int maxK) {\n    // TODO: Track last out-of-bounds index, last minK, and last maxK\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int minK, maxK;\n    if (cin >> minK >> maxK) cout << countSubarrays(nums, minK, maxK) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction countSubarrays(nums, minK, maxK) {\n  // TODO: Track last out-of-bounds index, last minK, and last maxK\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const nums = lines[0].trim().split(/\\s+/).map(Number);\n  const [minK, maxK] = lines[1].trim().split(/\\s+/).map(Number);\n  console.log(countSubarrays(nums, minK, maxK));\n}\n"
    },
    "testCases": [
      {
        "id": "count-subarrays-fixed-bounds-1",
        "name": "Two Subarrays",
        "stdin": "1 3 5 2 7 5\n1 5",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "count-subarrays-fixed-bounds-2",
        "name": "All Equal",
        "stdin": "1 1 1 1\n1 1",
        "expectedStdout": "10",
        "isHidden": false
      },
      {
        "id": "count-subarrays-fixed-bounds-3",
        "name": "No Valid",
        "stdin": "2 3 4\n1 5",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Track the latest indices of `bad` (out of `[minK, maxK]`), `lastMin`, and `lastMax`; at index `i`, add `max(0, min(lastMin, lastMax) - bad)`."
    ],
    "acceptanceRate": "67.8%"
  },
  {
    "id": "search-insert-position",
    "title": "Search Insert Position",
    "slug": "search-insert-position",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks"
    ],
    "description": "Given a sorted array of distinct integers `nums` and a `target` value, return the index if the target is found. If not, return the index where it would be if it were inserted in order.\n\nInput line 1 contains `nums`; line 2 contains `target`.",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "nums contains distinct integers sorted ascending.",
      "Must run in O(log n) time."
    ],
    "examples": [
      {
        "input": "1 3 5 6\n5",
        "output": "2"
      },
      {
        "input": "1 3 5 6\n2",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Search Insert Position - Read input from stdin\n# Format: line 1 = sorted nums, line 2 = target\nimport sys\n\ndef search_insert(nums, target):\n    # TODO: Implement O(log n) lower-bound binary search\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(search_insert(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nint searchInsert(const vector<int>& nums, int target) {\n    // TODO: Implement O(log n) lower-bound binary search\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int target;\n    if (cin >> target) cout << searchInsert(nums, target) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction searchInsert(nums, target) {\n  // TODO: Implement O(log n) lower-bound binary search\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(searchInsert(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "search-insert-position-1",
        "name": "Target Exists",
        "stdin": "1 3 5 6\n5",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "search-insert-position-2",
        "name": "Insert Middle",
        "stdin": "1 3 5 6\n2",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "search-insert-position-3",
        "name": "Insert End",
        "stdin": "1 3 5 6\n7",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Find the smallest index `i` such that `nums[i] >= target` (lower_bound)."
    ],
    "acceptanceRate": "46.8%"
  },
  {
    "id": "first-bad-version-threshold",
    "title": "First Failing Build Version",
    "slug": "first-bad-version-threshold",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Binary Search"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech"
    ],
    "description": "You are given an array `statuses` of length `n` representing build versions `1..n`, where `0` means passing and `1` means failing. Once a version fails, every subsequent version also fails.\n\nFind the 1-based version number of the first failing build using binary search, or `-1` if all builds pass.",
    "constraints": [
      "1 <= statuses.length <= 10^5",
      "statuses consists of 0s followed by 1s."
    ],
    "examples": [
      {
        "input": "0 0 0 1 1",
        "output": "4"
      },
      {
        "input": "0 0 0",
        "output": "-1"
      }
    ],
    "starterTemplates": {
      "python": "# First Failing Build Version - Read input from stdin\n# Format: single line of space-separated 0s and 1s\nimport sys\n\ndef first_bad_version(statuses):\n    # TODO: Binary search for the 1-based index of the first 1, else -1\n    return -1\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(first_bad_version(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint firstBadVersion(const vector<int>& statuses) {\n    // TODO: Binary search for the 1-based index of the first 1, else -1\n    return -1;\n}\n\nint main() {\n    vector<int> s;\n    int x;\n    while (cin >> x) s.push_back(x);\n    if (!s.empty()) cout << firstBadVersion(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction firstBadVersion(statuses) {\n  // TODO: Binary search for the 1-based index of the first 1, else -1\n  return -1;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(firstBadVersion(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "first-bad-version-threshold-1",
        "name": "Fails At Four",
        "stdin": "0 0 0 1 1",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "first-bad-version-threshold-2",
        "name": "All Passing",
        "stdin": "0 0 0",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "first-bad-version-threshold-3",
        "name": "Fails Immediately",
        "stdin": "1 1 1",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search for the leftmost `1` and add `1` for 1-based numbering."
    ],
    "acceptanceRate": "44.9%"
  },
  {
    "id": "sqrt-floor-integer",
    "title": "Integer Square Root Floor",
    "slug": "sqrt-floor-integer",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Math",
      "Binary Search"
    ],
    "companyTags": [
      "DataGrid",
      "FinScale"
    ],
    "description": "Given a non-negative integer `x`, compute and print the square root of `x` rounded down to the nearest integer without using built-in exponent or sqrt functions.",
    "constraints": [
      "0 <= x <= 2^31 - 1",
      "Do not use built-in sqrt or exponentiation functions."
    ],
    "examples": [
      {
        "input": "4",
        "output": "2"
      },
      {
        "input": "8",
        "output": "2",
        "explanation": "sqrt(8) is 2.828..., floored to 2."
      }
    ],
    "starterTemplates": {
      "python": "# Integer Square Root Floor - Read input from stdin\n# Format: single integer x\nimport sys\n\ndef my_sqrt(x):\n    # TODO: Return floor(sqrt(x)) using binary search\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(my_sqrt(int(raw)))\n",
      "cpp": "#include <iostream>\nusing namespace std;\n\nint mySqrt(int x) {\n    // TODO: Return floor(sqrt(x)) using binary search (use long long for mid*mid)\n    return 0;\n}\n\nint main() {\n    int x;\n    if (cin >> x) cout << mySqrt(x) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction mySqrt(x) {\n  // TODO: Return floor(sqrt(x)) using binary search\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(mySqrt(Number(raw)));\n}\n"
    },
    "testCases": [
      {
        "id": "sqrt-floor-integer-1",
        "name": "Exact Square",
        "stdin": "4",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "sqrt-floor-integer-2",
        "name": "Non Square",
        "stdin": "8",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "sqrt-floor-integer-3",
        "name": "Large Input",
        "stdin": "2147395599",
        "expectedStdout": "46339",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search the integer range `[0, x]` for the largest `mid` where `mid * mid <= x`."
    ],
    "acceptanceRate": "39.4%"
  },
  {
    "id": "valid-perfect-square",
    "title": "Valid Perfect Square",
    "slug": "valid-perfect-square",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Math",
      "Binary Search"
    ],
    "companyTags": [
      "QuantLabs",
      "ApexSystems"
    ],
    "description": "Given a positive integer `num`, print `true` if `num` is a perfect square, or `false` otherwise, without using built-in `sqrt`.",
    "constraints": [
      "1 <= num <= 2^31 - 1",
      "Do not use built-in sqrt library functions."
    ],
    "examples": [
      {
        "input": "16",
        "output": "true"
      },
      {
        "input": "14",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Valid Perfect Square - Read input from stdin\n# Format: single positive integer num\nimport sys\n\ndef is_perfect_square(num):\n    # TODO: Check if num is a perfect square using binary search\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print('true' if is_perfect_square(int(raw)) else 'false')\n",
      "cpp": "#include <iostream>\nusing namespace std;\n\nbool isPerfectSquare(int num) {\n    // TODO: Check if num is a perfect square using binary search\n    return false;\n}\n\nint main() {\n    int n;\n    if (cin >> n) cout << (isPerfectSquare(n) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isPerfectSquare(num) {\n  // TODO: Check if num is a perfect square using binary search\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(isPerfectSquare(Number(raw)) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "valid-perfect-square-1",
        "name": "Sixteen",
        "stdin": "16",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "valid-perfect-square-2",
        "name": "Fourteen",
        "stdin": "14",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "valid-perfect-square-3",
        "name": "One",
        "stdin": "1",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Use binary search over `[1, num]` checking whether `mid * mid == num`."
    ],
    "acceptanceRate": "43.9%"
  },
  {
    "id": "next-greatest-letter",
    "title": "Smallest Letter Greater Than Target",
    "slug": "next-greatest-letter",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given a sorted line of space-separated lowercase letters `letters` and a `target` character, return the smallest character in `letters` strictly greater than `target`. If no such character exists, wrap around and return `letters[0]`.\n\nInput line 1 contains space-separated `letters`; line 2 contains `target`.",
    "constraints": [
      "2 <= letters.length <= 10^4",
      "letters is sorted in non-decreasing order."
    ],
    "examples": [
      {
        "input": "c f j\na",
        "output": "c"
      },
      {
        "input": "c f j\nz",
        "output": "c"
      }
    ],
    "starterTemplates": {
      "python": "# Smallest Letter Greater Than Target - Read input from stdin\n# Format: line 1 = space-separated letters, line 2 = target char\nimport sys\n\ndef next_greatest_letter(letters, target):\n    # TODO: Return smallest letter strictly greater than target (wrap around)\n    return '?'\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(next_greatest_letter(lines[0].split(), lines[1].strip()))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nchar nextGreatestLetter(const vector<char>& letters, char target) {\n    // TODO: Return smallest letter strictly greater than target (wrap around)\n    return '?';\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<char> letters;\n    char c;\n    while (iss >> c) letters.push_back(c);\n    char target;\n    if (cin >> target && !letters.empty()) {\n        cout << nextGreatestLetter(letters, target) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction nextGreatestLetter(letters, target) {\n  // TODO: Return smallest letter strictly greater than target (wrap around)\n  return '?';\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(nextGreatestLetter(lines[0].trim().split(/\\s+/), lines[1].trim()));\n}\n"
    },
    "testCases": [
      {
        "id": "next-greatest-letter-1",
        "name": "Before First",
        "stdin": "c f j\na",
        "expectedStdout": "c",
        "isHidden": false
      },
      {
        "id": "next-greatest-letter-2",
        "name": "Middle Match",
        "stdin": "c f j\nc",
        "expectedStdout": "f",
        "isHidden": false
      },
      {
        "id": "next-greatest-letter-3",
        "name": "Wrap Around",
        "stdin": "c f j\nz",
        "expectedStdout": "c",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search for the first element strictly greater than `target`; if index == n, return `letters[0]`."
    ],
    "acceptanceRate": "52.7%"
  },
  {
    "id": "meeting-rooms-conflict",
    "title": "Meeting Rooms Conflict Check",
    "slug": "meeting-rooms-conflict",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Sorting",
      "Intervals"
    ],
    "companyTags": [
      "NexaTech",
      "FinScale"
    ],
    "description": "Given `n` meeting time intervals `[start, end]`, determine if a single person could attend all meetings without overlap (touching endpoints like `[1, 5]` and `[5, 8]` do not conflict).\n\nInput starts with `n` followed by `n` lines of `start end`. Print `true` or `false`.",
    "constraints": [
      "0 <= n <= 10^4",
      "0 <= start < end <= 10^6"
    ],
    "examples": [
      {
        "input": "3\n0 30\n5 10\n15 20",
        "output": "false"
      },
      {
        "input": "2\n7 10\n2 4",
        "output": "true"
      }
    ],
    "starterTemplates": {
      "python": "# Meeting Rooms Conflict Check - Read input from stdin\n# Format: n followed by n lines of start end\nimport sys\n\ndef can_attend_all(intervals):\n    # TODO: Sort intervals and check for overlaps\n    return True\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        n = data[0]\n        intervals = [[data[1 + 2 * i], data[2 + 2 * i]] for i in range(n)]\n        print('true' if can_attend_all(intervals) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nbool canAttendAll(vector<pair<int, int>>& intervals) {\n    // TODO: Sort intervals and check for overlaps\n    return true;\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    vector<pair<int, int>> ivs(n);\n    for (int i = 0; i < n; i++) cin >> ivs[i].first >> ivs[i].second;\n    cout << (canAttendAll(ivs) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction canAttendAll(intervals) {\n  // TODO: Sort intervals and check for overlaps\n  return true;\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  const n = data[0];\n  const ivs = [];\n  for (let i = 0; i < n; i++) ivs.push([data[1 + 2 * i], data[2 + 2 * i]]);\n  console.log(canAttendAll(ivs) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "meeting-rooms-conflict-1",
        "name": "Conflict",
        "stdin": "3\n0 30\n5 10\n15 20",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "meeting-rooms-conflict-2",
        "name": "No Conflict",
        "stdin": "2\n7 10\n2 4",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "meeting-rooms-conflict-3",
        "name": "Touching",
        "stdin": "2\n1 5\n5 8",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort meetings by start time and check if any `next.start < prev.end`."
    ],
    "acceptanceRate": "58.2%"
  },
  {
    "id": "kth-missing-positive-num",
    "title": "Kth Missing Positive Number",
    "slug": "kth-missing-positive-num",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid"
    ],
    "description": "Given a strictly increasing array of positive integers `arr` and a positive integer `k`, return the `k`-th positive integer that is missing from this array.\n\nInput line 1 contains `arr`; line 2 contains `k`.",
    "constraints": [
      "1 <= arr.length <= 1000",
      "1 <= arr[i] <= 1000",
      "1 <= k <= 1000"
    ],
    "examples": [
      {
        "input": "2 3 4 7 11\n5",
        "output": "9",
        "explanation": "Missing positives are 1, 5, 6, 8, 9, ..."
      }
    ],
    "starterTemplates": {
      "python": "# Kth Missing Positive Number - Read input from stdin\n# Format: line 1 = strictly increasing positive ints, line 2 = k\nimport sys\n\ndef find_kth_positive(arr, k):\n    # TODO: Return kth missing positive integer in O(log n)\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(find_kth_positive(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nint findKthPositive(const vector<int>& arr, int k) {\n    // TODO: Return kth missing positive integer in O(log n)\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> arr;\n    int x;\n    while (iss >> x) arr.push_back(x);\n    int k;\n    if (cin >> k) cout << findKthPositive(arr, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findKthPositive(arr, k) {\n  // TODO: Return kth missing positive integer in O(log n)\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(findKthPositive(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "kth-missing-positive-num-1",
        "name": "Fifth Missing",
        "stdin": "2 3 4 7 11\n5",
        "expectedStdout": "9",
        "isHidden": false
      },
      {
        "id": "kth-missing-positive-num-2",
        "name": "After End",
        "stdin": "1 2 3 4\n2",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "kth-missing-positive-num-3",
        "name": "First Missing",
        "stdin": "5 6 7\n1",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "At index `i`, exactly `arr[i] - (i + 1)` positive integers are missing before `arr[i]`. Use binary search."
    ],
    "acceptanceRate": "60.4%"
  },
  {
    "id": "count-negative-sorted-matrix",
    "title": "Count Negatives in Sorted Matrix",
    "slug": "count-negative-sorted-matrix",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Matrix",
      "Binary Search"
    ],
    "companyTags": [
      "ApexSystems",
      "QuantLabs"
    ],
    "description": "Given an `m x n` matrix `grid` sorted in non-increasing order both row-wise and column-wise, count and return the number of negative numbers in `grid`.\n\nInput starts with `m n`, followed by `m` rows of `n` integers.",
    "constraints": [
      "1 <= m, n <= 100",
      "-100 <= grid[i][j] <= 100"
    ],
    "examples": [
      {
        "input": "4 4\n4 3 2 -1\n3 2 1 -1\n1 1 -1 -2\n-1 -1 -2 -3",
        "output": "8"
      }
    ],
    "starterTemplates": {
      "python": "# Count Negatives in Sorted Matrix - Read input from stdin\n# Format: m n followed by m rows of n integers\nimport sys\n\ndef count_negatives(grid):\n    # TODO: Count negative numbers in O(m + n) or O(m log n)\n    return 0\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        m, n = data[0], data[1]\n        grid = [data[2 + i * n : 2 + (i + 1) * n] for i in range(m)]\n        print(count_negatives(grid))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint countNegatives(const vector<vector<int>>& grid) {\n    // TODO: Count negative numbers in O(m + n)\n    return 0;\n}\n\nint main() {\n    int m, n;\n    if (!(cin >> m >> n)) return 0;\n    vector<vector<int>> grid(m, vector<int>(n));\n    for (int i = 0; i < m; i++)\n        for (int j = 0; j < n; j++) cin >> grid[i][j];\n    cout << countNegatives(grid) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction countNegatives(grid) {\n  // TODO: Count negative numbers in O(m + n)\n  return 0;\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  const m = data[0], n = data[1];\n  const grid = [];\n  for (let i = 0; i < m; i++) grid.push(data.slice(2 + i * n, 2 + (i + 1) * n));\n  console.log(countNegatives(grid));\n}\n"
    },
    "testCases": [
      {
        "id": "count-negative-sorted-matrix-1",
        "name": "Eight Negatives",
        "stdin": "4 4\n4 3 2 -1\n3 2 1 -1\n1 1 -1 -2\n-1 -1 -2 -3",
        "expectedStdout": "8",
        "isHidden": false
      },
      {
        "id": "count-negative-sorted-matrix-2",
        "name": "No Negatives",
        "stdin": "2 2\n3 2\n1 0",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "count-negative-sorted-matrix-3",
        "name": "All Negatives",
        "stdin": "2 2\n-1 -2\n-3 -4",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Start at the top-right (or bottom-left) corner to count negatives in `O(m + n)` time."
    ],
    "acceptanceRate": "77.1%"
  },
  {
    "id": "search-rotated-sorted-array",
    "title": "Search in Rotated Sorted Array",
    "slug": "search-rotated-sorted-array",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "CloudCore",
      "FinScale",
      "ByteWorks"
    ],
    "description": "Given an integer array `nums` of distinct values originally sorted in ascending order and rotated at some pivot, and an integer `target`, return the 0-based index of `target` if it exists, or `-1` otherwise.\n\nInput line 1 contains `nums`; line 2 contains `target`.",
    "constraints": [
      "1 <= nums.length <= 5000",
      "All values of nums are unique.",
      "Algorithm must run in O(log n) time."
    ],
    "examples": [
      {
        "input": "4 5 6 7 0 1 2\n0",
        "output": "4"
      },
      {
        "input": "4 5 6 7 0 1 2\n3",
        "output": "-1"
      }
    ],
    "starterTemplates": {
      "python": "# Search in Rotated Sorted Array - Read input from stdin\n# Format: line 1 = rotated sorted nums, line 2 = target\nimport sys\n\ndef search_rotated(nums, target):\n    # TODO: Implement O(log n) binary search in rotated sorted array\n    return -1\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(search_rotated(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nint searchRotated(const vector<int>& nums, int target) {\n    // TODO: Implement O(log n) binary search in rotated sorted array\n    return -1;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int target;\n    if (cin >> target) cout << searchRotated(nums, target) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction searchRotated(nums, target) {\n  // TODO: Implement O(log n) binary search in rotated sorted array\n  return -1;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(searchRotated(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "search-rotated-sorted-array-1",
        "name": "Found After Pivot",
        "stdin": "4 5 6 7 0 1 2\n0",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "search-rotated-sorted-array-2",
        "name": "Missing Target",
        "stdin": "4 5 6 7 0 1 2\n3",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "search-rotated-sorted-array-3",
        "name": "Single Element",
        "stdin": "1\n1",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "At each step, at least one of `[left..mid]` or `[mid..right]` is cleanly sorted; check whether `target` lies inside the sorted half."
    ],
    "acceptanceRate": "41.2%"
  },
  {
    "id": "find-min-rotated-array",
    "title": "Find Minimum in Rotated Sorted Array",
    "slug": "find-min-rotated-array",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "QuantLabs",
      "ApexSystems"
    ],
    "description": "Given a rotated sorted array `nums` of unique elements, find and print the minimum element in `O(log n)` time.",
    "constraints": [
      "1 <= nums.length <= 5000",
      "All integers in nums are unique."
    ],
    "examples": [
      {
        "input": "3 4 5 1 2",
        "output": "1"
      },
      {
        "input": "4 5 6 7 0 1 2",
        "output": "0"
      }
    ],
    "starterTemplates": {
      "python": "# Find Minimum in Rotated Sorted Array - Read input from stdin\n# Format: single line of rotated sorted unique integers\nimport sys\n\ndef find_min(nums):\n    # TODO: Find minimum in O(log n) using binary search\n    return nums[0] if nums else 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(find_min(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint findMin(const vector<int>& nums) {\n    // TODO: Find minimum in O(log n) using binary search\n    return nums.empty() ? 0 : nums[0];\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << findMin(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findMin(nums) {\n  // TODO: Find minimum in O(log n) using binary search\n  return nums[0] || 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(findMin(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "find-min-rotated-array-1",
        "name": "Five Elements",
        "stdin": "3 4 5 1 2",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "find-min-rotated-array-2",
        "name": "Seven Elements",
        "stdin": "4 5 6 7 0 1 2",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "find-min-rotated-array-3",
        "name": "Unrotated",
        "stdin": "11 13 15 17",
        "expectedStdout": "11",
        "isHidden": true
      }
    ],
    "hints": [
      "Compare `nums[mid]` with `nums[right]` to decide which side contains the pivot minimum."
    ],
    "acceptanceRate": "50.8%"
  },
  {
    "id": "first-and-last-position",
    "title": "Find First and Last Position of Element",
    "slug": "first-and-last-position",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "DataGrid",
      "NexaTech"
    ],
    "description": "Given an array of integers `nums` sorted in non-decreasing order, find the starting and ending 0-based index of a given `target` value.\n\nIf `target` is not found in the array, print `-1 -1`.\n\nInput line 1 contains `nums`; line 2 contains `target`.",
    "constraints": [
      "0 <= nums.length <= 10^5",
      "Algorithm must run in O(log n) time."
    ],
    "examples": [
      {
        "input": "5 7 7 8 8 10\n8",
        "output": "3 4"
      },
      {
        "input": "5 7 7 8 8 10\n6",
        "output": "-1 -1"
      }
    ],
    "starterTemplates": {
      "python": "# Find First and Last Position of Element - Read input from stdin\n# Format: line 1 = sorted nums, line 2 = target\nimport sys\n\ndef search_range(nums, target):\n    # TODO: Return [first_idx, last_idx] or [-1, -1]\n    return [-1, -1]\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        nums = list(map(int, lines[0].split()))\n        target = int(lines[1])\n        a, b = search_range(nums, target)\n        print(f\"{a} {b}\")\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\npair<int, int> searchRange(const vector<int>& nums, int target) {\n    // TODO: Return {firstIdx, lastIdx} or {-1, -1}\n    return {-1, -1};\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int target;\n    if (cin >> target) {\n        auto [a, b] = searchRange(nums, target);\n        cout << a << \" \" << b << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction searchRange(nums, target) {\n  // TODO: Return [firstIdx, lastIdx] or [-1, -1]\n  return [-1, -1];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const nums = lines[0].trim() ? lines[0].trim().split(/\\s+/).map(Number) : [];\n  const target = Number(lines[1].trim());\n  console.log(searchRange(nums, target).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "first-and-last-position-1",
        "name": "Double Match",
        "stdin": "5 7 7 8 8 10\n8",
        "expectedStdout": "3 4",
        "isHidden": false
      },
      {
        "id": "first-and-last-position-2",
        "name": "Missing Target",
        "stdin": "5 7 7 8 8 10\n6",
        "expectedStdout": "-1 -1",
        "isHidden": false
      },
      {
        "id": "first-and-last-position-3",
        "name": "Single Match",
        "stdin": "1 2 3 4 5\n1",
        "expectedStdout": "0 0",
        "isHidden": true
      }
    ],
    "hints": [
      "Run two binary searches: lower bound for the leftmost occurrence and upper bound - 1 for the rightmost occurrence."
    ],
    "acceptanceRate": "45.1%"
  },
  {
    "id": "search-2d-sorted-matrix",
    "title": "Search a 2D Sorted Matrix",
    "slug": "search-2d-sorted-matrix",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Matrix",
      "Binary Search"
    ],
    "companyTags": [
      "CloudCore",
      "ByteWorks"
    ],
    "description": "You are given an `m x n` integer matrix where each row is sorted ascending and the first integer of each row is greater than the last integer of the previous row.\n\nGiven `target`, print `true` if `target` is in the matrix, or `false` otherwise.\n\nInput starts with `m n target`, followed by `m` rows of `n` integers.",
    "constraints": [
      "1 <= m, n <= 100",
      "Algorithm must run in O(log(m * n)) time."
    ],
    "examples": [
      {
        "input": "3 4 3\n1 3 5 7\n10 11 16 20\n23 30 34 60",
        "output": "true"
      },
      {
        "input": "3 4 13\n1 3 5 7\n10 11 16 20\n23 30 34 60",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Search a 2D Sorted Matrix - Read input from stdin\n# Format: m n target followed by m rows of n integers\nimport sys\n\ndef search_matrix(matrix, target):\n    # TODO: Binary search flattened m x n matrix\n    return False\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        m, n, target = data[0], data[1], data[2]\n        mat = [data[3 + i * n : 3 + (i + 1) * n] for i in range(m)]\n        print('true' if search_matrix(mat, target) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nbool searchMatrix(const vector<vector<int>>& mat, int target) {\n    // TODO: Binary search flattened m x n matrix\n    return false;\n}\n\nint main() {\n    int m, n, target;\n    if (!(cin >> m >> n >> target)) return 0;\n    vector<vector<int>> mat(m, vector<int>(n));\n    for (int i = 0; i < m; i++)\n        for (int j = 0; j < n; j++) cin >> mat[i][j];\n    cout << (searchMatrix(mat, target) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction searchMatrix(matrix, target) {\n  // TODO: Binary search flattened m x n matrix\n  return false;\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length >= 3) {\n  const m = data[0], n = data[1], target = data[2];\n  const mat = [];\n  for (let i = 0; i < m; i++) mat.push(data.slice(3 + i * n, 3 + (i + 1) * n));\n  console.log(searchMatrix(mat, target) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "search-2d-sorted-matrix-1",
        "name": "Found",
        "stdin": "3 4 3\n1 3 5 7\n10 11 16 20\n23 30 34 60",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "search-2d-sorted-matrix-2",
        "name": "Not Found",
        "stdin": "3 4 13\n1 3 5 7\n10 11 16 20\n23 30 34 60",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "search-2d-sorted-matrix-3",
        "name": "Last Element",
        "stdin": "2 2 9\n1 3\n5 9",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Treat the `m x n` matrix as a flattened sorted array of length `m * n` and map index `mid` to `[mid // n][mid % n]`."
    ],
    "acceptanceRate": "50.6%"
  },
  {
    "id": "koko-eating-bananas",
    "title": "Minimum Eating Speed",
    "slug": "koko-eating-bananas",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "FinScale",
      "NexaTech"
    ],
    "description": "There are `n` piles of items where pile `i` has `piles[i]` items. You have `h` hours to finish all piles, eating up to `k` items per hour from a single pile (each pile takes `ceil(piles[i] / k)` hours).\n\nFind the minimum integer speed `k` so all piles are finished within `h` hours.\n\nInput line 1 contains `piles`; line 2 contains `h`.",
    "constraints": [
      "1 <= piles.length <= 10^4",
      "piles.length <= h <= 10^9",
      "1 <= piles[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "3 6 7 11\n8",
        "output": "4"
      },
      {
        "input": "30 11 23 4 20\n5",
        "output": "30"
      }
    ],
    "starterTemplates": {
      "python": "# Minimum Eating Speed - Read input from stdin\n# Format: line 1 = space-separated piles, line 2 = hours h\nimport sys\n\ndef min_eating_speed(piles, h):\n    # TODO: Binary search minimum speed k\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(min_eating_speed(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint minEatingSpeed(const vector<int>& piles, long long h) {\n    // TODO: Binary search minimum speed k\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> piles;\n    int x;\n    while (iss >> x) piles.push_back(x);\n    long long h;\n    if (cin >> h) cout << minEatingSpeed(piles, h) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minEatingSpeed(piles, h) {\n  // TODO: Binary search minimum speed k\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(minEatingSpeed(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "koko-eating-bananas-1",
        "name": "Speed Four",
        "stdin": "3 6 7 11\n8",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "koko-eating-bananas-2",
        "name": "Exact Piles Hours",
        "stdin": "30 11 23 4 20\n5",
        "expectedStdout": "30",
        "isHidden": false
      },
      {
        "id": "koko-eating-bananas-3",
        "name": "Extra Hour",
        "stdin": "30 11 23 4 20\n6",
        "expectedStdout": "23",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search `k` over `[1, max(piles)]` using a feasibility helper checking `sum(ceil(p / k)) <= h`."
    ],
    "acceptanceRate": "49.1%"
  },
  {
    "id": "capacity-ship-packages",
    "title": "Capacity to Ship Packages Within D Days",
    "slug": "capacity-ship-packages",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "ApexSystems",
      "DataGrid",
      "CloudCore"
    ],
    "description": "A conveyor belt has packages with given `weights` that must be shipped in order within `days` days. Each day, you load consecutive packages up to the ship's weight capacity.\n\nReturn the least weight capacity of the ship that will result in all packages being shipped within `days` days.\n\nInput line 1 contains `weights`; line 2 contains `days`.",
    "constraints": [
      "1 <= days <= weights.length <= 5 * 10^4",
      "1 <= weights[i] <= 500"
    ],
    "examples": [
      {
        "input": "1 2 3 4 5 6 7 8 9 10\n5",
        "output": "15"
      },
      {
        "input": "3 2 2 4 1 4\n3",
        "output": "6"
      }
    ],
    "starterTemplates": {
      "python": "# Capacity to Ship Packages Within D Days - Read input from stdin\n# Format: line 1 = space-separated weights, line 2 = days\nimport sys\n\ndef ship_within_days(weights, days):\n    # TODO: Binary search minimum ship capacity\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(ship_within_days(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <numeric>\n#include <algorithm>\nusing namespace std;\n\nint shipWithinDays(const vector<int>& weights, int days) {\n    // TODO: Binary search minimum ship capacity\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> w;\n    int x;\n    while (iss >> x) w.push_back(x);\n    int d;\n    if (cin >> d) cout << shipWithinDays(w, d) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction shipWithinDays(weights, days) {\n  // TODO: Binary search minimum ship capacity\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(shipWithinDays(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "capacity-ship-packages-1",
        "name": "Ten Packages",
        "stdin": "1 2 3 4 5 6 7 8 9 10\n5",
        "expectedStdout": "15",
        "isHidden": false
      },
      {
        "id": "capacity-ship-packages-2",
        "name": "Six Packages",
        "stdin": "3 2 2 4 1 4\n3",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "capacity-ship-packages-3",
        "name": "Four Days",
        "stdin": "1 2 3 1 1\n4",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search capacity in `[max(weights), sum(weights)]` and greedily simulate how many days a candidate capacity needs."
    ],
    "acceptanceRate": "70.3%"
  },
  {
    "id": "find-peak-element-index",
    "title": "Find Peak Element",
    "slug": "find-peak-element-index",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search"
    ],
    "companyTags": [
      "ByteWorks",
      "QuantLabs"
    ],
    "description": "A peak element is strictly greater than its neighbors (assuming out-of-bounds neighbors are `-infinity`).\n\nGiven an integer array `nums` where adjacent elements are distinct, return the 0-based index of the **leftmost** peak element in `O(log n)` or `O(n)` time (all test cases have a unique peak or ask for the first peak).",
    "constraints": [
      "1 <= nums.length <= 1000",
      "nums[i] != nums[i + 1] for all valid i."
    ],
    "examples": [
      {
        "input": "1 2 3 1",
        "output": "2"
      },
      {
        "input": "1 2 4 3 1",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Find Peak Element - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef find_peak_element(nums):\n    # TODO: Binary search for a peak element index\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(find_peak_element(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint findPeakElement(const vector<int>& nums) {\n    // TODO: Binary search for a peak element index\n    return 0;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << findPeakElement(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findPeakElement(nums) {\n  // TODO: Binary search for a peak element index\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(findPeakElement(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "find-peak-element-index-1",
        "name": "Single Peak",
        "stdin": "1 2 3 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "find-peak-element-index-2",
        "name": "Five Elements",
        "stdin": "1 2 4 3 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "find-peak-element-index-3",
        "name": "Descending",
        "stdin": "9 5 2 1",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "If `nums[mid] < nums[mid + 1]`, a peak must exist on the right half; otherwise a peak exists at or left of `mid`."
    ],
    "acceptanceRate": "46.1%"
  },
  {
    "id": "insert-and-merge-interval",
    "title": "Insert Interval",
    "slug": "insert-and-merge-interval",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Intervals"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore"
    ],
    "description": "You are given a list of non-overlapping intervals sorted by start time, and a `newInterval = [newStart, newEnd]`. Insert `newInterval` and merge any overlapping intervals.\n\nInput starts with `n`, followed by `n` lines of `start end`, and a final line `newStart newEnd`. Print the resulting intervals one `start end` pair per line.",
    "constraints": [
      "0 <= n <= 10^4",
      "Intervals are sorted and non-overlapping."
    ],
    "examples": [
      {
        "input": "2\n1 3\n6 9\n2 5",
        "output": "1 5\n6 9"
      }
    ],
    "starterTemplates": {
      "python": "# Insert Interval - Read input from stdin\n# Format: n, n lines of start end, final line newStart newEnd\nimport sys\n\ndef insert_interval(intervals, new_iv):\n    # TODO: Insert new_iv and merge overlapping intervals\n    return intervals\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        n = data[0]\n        ivs = [[data[1 + 2 * i], data[2 + 2 * i]] for i in range(n)]\n        new_iv = [data[1 + 2 * n], data[2 + 2 * n]]\n        for s, e in insert_interval(ivs, new_iv):\n            print(f\"{s} {e}\")\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<pair<int, int>> insertInterval(const vector<pair<int, int>>& ivs, pair<int, int> newIv) {\n    // TODO: Insert newIv and merge overlapping intervals\n    return ivs;\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    vector<pair<int, int>> ivs(n);\n    for (int i = 0; i < n; i++) cin >> ivs[i].first >> ivs[i].second;\n    pair<int, int> newIv;\n    cin >> newIv.first >> newIv.second;\n    for (const auto& p : insertInterval(ivs, newIv)) cout << p.first << \" \" << p.second << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction insertInterval(intervals, newIv) {\n  // TODO: Insert newIv and merge overlapping intervals\n  return intervals;\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  const n = data[0];\n  const ivs = [];\n  for (let i = 0; i < n; i++) ivs.push([data[1 + 2 * i], data[2 + 2 * i]]);\n  const newIv = [data[1 + 2 * n], data[2 + 2 * n]];\n  for (const [s, e] of insertInterval(ivs, newIv)) console.log(`${s} ${e}`);\n}\n"
    },
    "testCases": [
      {
        "id": "insert-and-merge-interval-1",
        "name": "Merge First",
        "stdin": "2\n1 3\n6 9\n2 5",
        "expectedStdout": "1 5\n6 9",
        "isHidden": false
      },
      {
        "id": "insert-and-merge-interval-2",
        "name": "Merge Multiple",
        "stdin": "5\n1 2\n3 5\n6 7\n8 10\n12 16\n4 8",
        "expectedStdout": "1 2\n3 10\n12 16",
        "isHidden": false
      },
      {
        "id": "insert-and-merge-interval-3",
        "name": "Empty Base",
        "stdin": "0\n5 7",
        "expectedStdout": "5 7",
        "isHidden": true
      }
    ],
    "hints": [
      "Add intervals ending before `newInterval.start`, merge all overlapping intervals into `newInterval`, then append the remaining intervals."
    ],
    "acceptanceRate": "42.3%"
  },
  {
    "id": "non-overlapping-intervals-min",
    "title": "Non-overlapping Intervals Removal",
    "slug": "non-overlapping-intervals-min",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Greedy",
      "Sorting",
      "Intervals"
    ],
    "companyTags": [
      "ApexSystems",
      "NexaTech"
    ],
    "description": "Given `n` intervals `[start, end]`, return the minimum number of intervals you need to remove to make the rest of the intervals non-overlapping (touching at endpoints is allowed).\n\nInput starts with `n`, followed by `n` lines of `start end`.",
    "constraints": [
      "1 <= n <= 10^5",
      "-5 * 10^4 <= start < end <= 5 * 10^4"
    ],
    "examples": [
      {
        "input": "4\n1 2\n2 3\n3 4\n1 3",
        "output": "1"
      },
      {
        "input": "3\n1 2\n1 2\n1 2",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Non-overlapping Intervals Removal - Read input from stdin\n# Format: n followed by n lines of start end\nimport sys\n\ndef erase_overlap_intervals(intervals):\n    # TODO: Return minimum removals to make intervals non-overlapping\n    return 0\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        n = data[0]\n        ivs = [[data[1 + 2 * i], data[2 + 2 * i]] for i in range(n)]\n        print(erase_overlap_intervals(ivs))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint eraseOverlapIntervals(vector<pair<int, int>>& ivs) {\n    // TODO: Return minimum removals to make intervals non-overlapping\n    return 0;\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    vector<pair<int, int>> ivs(n);\n    for (int i = 0; i < n; i++) cin >> ivs[i].first >> ivs[i].second;\n    cout << eraseOverlapIntervals(ivs) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction eraseOverlapIntervals(intervals) {\n  // TODO: Return minimum removals to make intervals non-overlapping\n  return 0;\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  const n = data[0];\n  const ivs = [];\n  for (let i = 0; i < n; i++) ivs.push([data[1 + 2 * i], data[2 + 2 * i]]);\n  console.log(eraseOverlapIntervals(ivs));\n}\n"
    },
    "testCases": [
      {
        "id": "non-overlapping-intervals-min-1",
        "name": "Remove One",
        "stdin": "4\n1 2\n2 3\n3 4\n1 3",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "non-overlapping-intervals-min-2",
        "name": "Duplicates",
        "stdin": "3\n1 2\n1 2\n1 2",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "non-overlapping-intervals-min-3",
        "name": "Already Disjoint",
        "stdin": "2\n1 2\n2 3",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort by end time ascending and greedily keep intervals whose start is `>= last_end`."
    ],
    "acceptanceRate": "53.7%"
  },
  {
    "id": "meeting-rooms-min-count",
    "title": "Minimum Meeting Rooms Required",
    "slug": "meeting-rooms-min-count",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Sorting",
      "Heap",
      "Intervals"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid",
      "FinScale"
    ],
    "description": "Given `n` meeting time intervals `[start, end]`, find the minimum number of conference rooms required so all meetings can run simultaneously.\n\nInput starts with `n`, followed by `n` lines of `start end`.",
    "constraints": [
      "1 <= n <= 10^4",
      "0 <= start < end <= 10^6"
    ],
    "examples": [
      {
        "input": "3\n0 30\n5 10\n15 20",
        "output": "2"
      },
      {
        "input": "2\n7 10\n2 4",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Minimum Meeting Rooms Required - Read input from stdin\n# Format: n followed by n lines of start end\nimport sys\n\ndef min_meeting_rooms(intervals):\n    # TODO: Return minimum number of rooms needed\n    return 0\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        n = data[0]\n        ivs = [[data[1 + 2 * i], data[2 + 2 * i]] for i in range(n)]\n        print(min_meeting_rooms(ivs))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\n#include <queue>\nusing namespace std;\n\nint minMeetingRooms(vector<pair<int, int>>& ivs) {\n    // TODO: Return minimum number of rooms needed\n    return 0;\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    vector<pair<int, int>> ivs(n);\n    for (int i = 0; i < n; i++) cin >> ivs[i].first >> ivs[i].second;\n    cout << minMeetingRooms(ivs) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minMeetingRooms(intervals) {\n  // TODO: Return minimum number of rooms needed\n  return 0;\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  const n = data[0];\n  const ivs = [];\n  for (let i = 0; i < n; i++) ivs.push([data[1 + 2 * i], data[2 + 2 * i]]);\n  console.log(minMeetingRooms(ivs));\n}\n"
    },
    "testCases": [
      {
        "id": "meeting-rooms-min-count-1",
        "name": "Two Rooms",
        "stdin": "3\n0 30\n5 10\n15 20",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "meeting-rooms-min-count-2",
        "name": "One Room",
        "stdin": "2\n7 10\n2 4",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "meeting-rooms-min-count-3",
        "name": "Three Concurrent",
        "stdin": "3\n1 10\n2 7\n3 19",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Use sweep-line events (`+1` at start, `-1` at end, processing `-1` before `+1` at equal timestamps) or a min-heap of end times."
    ],
    "acceptanceRate": "51.5%"
  },
  {
    "id": "kth-largest-array-element",
    "title": "Kth Largest Element in Array",
    "slug": "kth-largest-array-element",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Heap",
      "Sorting"
    ],
    "companyTags": [
      "ByteWorks",
      "QuantLabs"
    ],
    "description": "Given an integer array `nums` and an integer `k`, return the `k`-th largest element in the array (in sorted descending order, not the `k`-th distinct element).\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= k <= nums.length <= 10^5",
      "-10^4 <= nums[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "3 2 1 5 6 4\n2",
        "output": "5"
      },
      {
        "input": "3 2 3 1 2 4 5 5 6\n4",
        "output": "4"
      }
    ],
    "starterTemplates": {
      "python": "# Kth Largest Element in Array - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = k\nimport sys\n\ndef find_kth_largest(nums, k):\n    # TODO: Return kth largest element in nums\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(find_kth_largest(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nint findKthLargest(const vector<int>& nums, int k) {\n    // TODO: Return kth largest element in nums\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) cout << findKthLargest(nums, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findKthLargest(nums, k) {\n  // TODO: Return kth largest element in nums\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(findKthLargest(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "kth-largest-array-element-1",
        "name": "Second Largest",
        "stdin": "3 2 1 5 6 4\n2",
        "expectedStdout": "5",
        "isHidden": false
      },
      {
        "id": "kth-largest-array-element-2",
        "name": "With Duplicates",
        "stdin": "3 2 3 1 2 4 5 5 6\n4",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "kth-largest-array-element-3",
        "name": "K Equals One",
        "stdin": "-5 -2 -9 -1\n1",
        "expectedStdout": "-1",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a min-heap of size `k` or apply Quickselect."
    ],
    "acceptanceRate": "67.1%"
  },
  {
    "id": "largest-number-concat",
    "title": "Largest Number From Array",
    "slug": "largest-number-concat",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "String",
      "Sorting",
      "Greedy"
    ],
    "companyTags": [
      "ApexSystems",
      "NexaTech"
    ],
    "description": "Given a list of non-negative integers `nums`, arrange them such that they form the largest possible concatenated number and print it as a string.",
    "constraints": [
      "1 <= nums.length <= 100",
      "0 <= nums[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "10 2",
        "output": "210"
      },
      {
        "input": "3 30 34 5 9",
        "output": "9534330"
      }
    ],
    "starterTemplates": {
      "python": "# Largest Number From Array - Read input from stdin\n# Format: single line of space-separated non-negative integers\nimport sys\n\ndef largest_number(nums):\n    # TODO: Sort strings by concatenation order a + b vs b + a\n    return '0'\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(largest_number(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <algorithm>\nusing namespace std;\n\nstring largestNumber(const vector<int>& nums) {\n    // TODO: Sort strings by concatenation order a + b > b + a\n    return \"0\";\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << largestNumber(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction largestNumber(nums) {\n  // TODO: Sort strings by concatenation order (b + a) vs (a + b)\n  return '0';\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(largestNumber(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "largest-number-concat-1",
        "name": "Two Digits",
        "stdin": "10 2",
        "expectedStdout": "210",
        "isHidden": false
      },
      {
        "id": "largest-number-concat-2",
        "name": "Five Numbers",
        "stdin": "3 30 34 5 9",
        "expectedStdout": "9534330",
        "isHidden": false
      },
      {
        "id": "largest-number-concat-3",
        "name": "All Zeroes",
        "stdin": "0 0 0",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort string forms `a` and `b` using custom comparator `a + b > b + a`, and handle all-zeroes edge case `'0'`."
    ],
    "acceptanceRate": "39.8%"
  },
  {
    "id": "median-two-sorted-arrays",
    "title": "Median of Two Sorted Arrays",
    "slug": "median-two-sorted-arrays",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search",
      "Divide and Conquer"
    ],
    "companyTags": [
      "QuantLabs",
      "FinScale",
      "CloudCore"
    ],
    "description": "Given two sorted arrays `nums1` and `nums2`, find and print the median of the combined sorted array formatted to 1 decimal place (`X.Y`) in `O(log(min(m, n)))` time.\n\nInput line 1 contains `nums1` (`EMPTY` if empty); line 2 contains `nums2` (`EMPTY` if empty).",
    "constraints": [
      "0 <= nums1.length, nums2.length <= 1000",
      "1 <= nums1.length + nums2.length <= 2000"
    ],
    "examples": [
      {
        "input": "1 3\n2",
        "output": "2.0"
      },
      {
        "input": "1 2\n3 4",
        "output": "2.5"
      }
    ],
    "starterTemplates": {
      "python": "# Median of Two Sorted Arrays - Read input from stdin\n# Format: line 1 = nums1 (or EMPTY), line 2 = nums2 (or EMPTY)\nimport sys\n\ndef find_median_sorted_arrays(a, b):\n    # TODO: Binary search partition in O(log(min(m, n)))\n    return 0.0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        a = [] if lines[0].strip() == 'EMPTY' else list(map(int, lines[0].split()))\n        b = [] if lines[1].strip() == 'EMPTY' else list(map(int, lines[1].split()))\n        print(f\"{find_median_sorted_arrays(a, b):.1f}\")\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <iomanip>\nusing namespace std;\n\ndouble findMedianSortedArrays(const vector<int>& a, const vector<int>& b) {\n    // TODO: Binary search partition in O(log(min(m, n)))\n    return 0.0;\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    auto parse = [](const string& l) {\n        vector<int> v;\n        if (l == \"EMPTY\") return v;\n        istringstream iss(l);\n        int x;\n        while (iss >> x) v.push_back(x);\n        return v;\n    };\n    cout << fixed << setprecision(1) << findMedianSortedArrays(parse(l1), parse(l2)) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findMedianSortedArrays(a, b) {\n  // TODO: Binary search partition in O(log(min(m, n)))\n  return 0.0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const parse = (l) => (l.trim() === 'EMPTY' || !l.trim() ? [] : l.trim().split(/\\s+/).map(Number));\n  console.log(findMedianSortedArrays(parse(lines[0]), parse(lines[1])).toFixed(1));\n}\n"
    },
    "testCases": [
      {
        "id": "median-two-sorted-arrays-1",
        "name": "Odd Total",
        "stdin": "1 3\n2",
        "expectedStdout": "2.0",
        "isHidden": false
      },
      {
        "id": "median-two-sorted-arrays-2",
        "name": "Even Total",
        "stdin": "1 2\n3 4",
        "expectedStdout": "2.5",
        "isHidden": false
      },
      {
        "id": "median-two-sorted-arrays-3",
        "name": "One Empty",
        "stdin": "EMPTY\n5 10",
        "expectedStdout": "7.5",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search the partition index in the smaller array so left-half elements are all <= right-half elements."
    ],
    "acceptanceRate": "41.4%"
  },
  {
    "id": "split-array-largest-sum",
    "title": "Split Array Largest Sum",
    "slug": "split-array-largest-sum",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Binary Search",
    "tags": [
      "Array",
      "Binary Search",
      "Dynamic Programming",
      "Greedy"
    ],
    "companyTags": [
      "DataGrid",
      "ApexSystems"
    ],
    "description": "Given an integer array `nums` and an integer `k`, split `nums` into `k` non-empty contiguous subarrays such that the largest sum among these subarrays is minimized.\n\nReturn that minimized largest sum.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= nums.length <= 1000",
      "0 <= nums[i] <= 10^6",
      "1 <= k <= min(50, nums.length)"
    ],
    "examples": [
      {
        "input": "7 2 5 10 8\n2",
        "output": "18",
        "explanation": "Split into [7, 2, 5] and [10, 8], max sum = 18."
      }
    ],
    "starterTemplates": {
      "python": "# Split Array Largest Sum - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = k\nimport sys\n\ndef split_array(nums, k):\n    # TODO: Binary search minimized largest subarray sum\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(split_array(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <numeric>\n#include <algorithm>\nusing namespace std;\n\nint splitArray(const vector<int>& nums, int k) {\n    // TODO: Binary search minimized largest subarray sum\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    int k;\n    if (cin >> k) cout << splitArray(nums, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction splitArray(nums, k) {\n  // TODO: Binary search minimized largest subarray sum\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(splitArray(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "split-array-largest-sum-1",
        "name": "Two Splits",
        "stdin": "7 2 5 10 8\n2",
        "expectedStdout": "18",
        "isHidden": false
      },
      {
        "id": "split-array-largest-sum-2",
        "name": "Two Splits Equal",
        "stdin": "1 2 3 4 5\n2",
        "expectedStdout": "9",
        "isHidden": false
      },
      {
        "id": "split-array-largest-sum-3",
        "name": "Three Splits",
        "stdin": "1 4 4\n3",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Binary search the maximum subarray sum in `[max(nums), sum(nums)]`, checking if greedy partitioning needs <= `k` subarrays."
    ],
    "acceptanceRate": "56.3%"
  },
  {
    "id": "count-smaller-after-self",
    "title": "Count of Smaller Numbers After Self",
    "slug": "count-smaller-after-self",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Binary Search",
      "Divide and Conquer",
      "Sorting"
    ],
    "companyTags": [
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given an integer array `nums`, return an integer array `counts` where `counts[i]` is the number of smaller elements strictly to the right of `nums[i]`.\n\nPrint `counts` as space-separated integers.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "-10^4 <= nums[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "5 2 6 1",
        "output": "2 1 1 0"
      },
      {
        "input": "-1 -1",
        "output": "0 0"
      }
    ],
    "starterTemplates": {
      "python": "# Count of Smaller Numbers After Self - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef count_smaller(nums):\n    # TODO: Return counts of smaller elements to the right using Merge Sort or BIT\n    return [0] * len(nums)\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = list(map(int, raw.split()))\n        print(' '.join(map(str, count_smaller(nums))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> countSmaller(const vector<int>& nums) {\n    // TODO: Return counts of smaller elements to the right\n    return vector<int>(nums.size(), 0);\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = countSmaller(nums);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction countSmaller(nums) {\n  // TODO: Return counts of smaller elements to the right\n  return nums.map(() => 0);\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(countSmaller(raw.split(/\\s+/).map(Number)).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "count-smaller-after-self-1",
        "name": "Four Elements",
        "stdin": "5 2 6 1",
        "expectedStdout": "2 1 1 0",
        "isHidden": false
      },
      {
        "id": "count-smaller-after-self-2",
        "name": "Equal Negatives",
        "stdin": "-1 -1",
        "expectedStdout": "0 0",
        "isHidden": false
      },
      {
        "id": "count-smaller-after-self-3",
        "name": "Descending",
        "stdin": "4 3 2 1",
        "expectedStdout": "3 2 1 0",
        "isHidden": true
      }
    ],
    "hints": [
      "Track original indices during Merge Sort and count how many right-half elements jump ahead of each left-half element (or use a Fenwick Tree)."
    ],
    "acceptanceRate": "42.7%"
  },
  {
    "id": "reverse-pairs-count",
    "title": "Reverse Pairs Count",
    "slug": "reverse-pairs-count",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Binary Search",
      "Divide and Conquer",
      "Sorting"
    ],
    "companyTags": [
      "QuantLabs",
      "FinScale"
    ],
    "description": "Given an integer array `nums`, return the number of important reverse pairs `(i, j)` such that `0 <= i < j < nums.length` and `nums[i] > 2 * nums[j]`.",
    "constraints": [
      "1 <= nums.length <= 5 * 10^4",
      "-2^31 <= nums[i] <= 2^31 - 1"
    ],
    "examples": [
      {
        "input": "1 3 2 3 1",
        "output": "2"
      },
      {
        "input": "2 4 3 5 1",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Reverse Pairs Count - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef reverse_pairs(nums):\n    # TODO: Count pairs (i < j) with nums[i] > 2 * nums[j] via Merge Sort\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(reverse_pairs(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint reversePairs(vector<int>& nums) {\n    // TODO: Count pairs (i < j) with nums[i] > 2LL * nums[j] via Merge Sort\n    return 0;\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    if (!nums.empty()) cout << reversePairs(nums) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction reversePairs(nums) {\n  // TODO: Count pairs (i < j) with nums[i] > 2 * nums[j] via Merge Sort\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(reversePairs(raw.split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "reverse-pairs-count-1",
        "name": "Two Pairs",
        "stdin": "1 3 2 3 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "reverse-pairs-count-2",
        "name": "Three Pairs",
        "stdin": "2 4 3 5 1",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "reverse-pairs-count-3",
        "name": "Negative Values",
        "stdin": "-5 -5",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "During Merge Sort, before merging two sorted halves, count pairs `(i, j)` with `nums[i] > 2 * nums[j]` in `O(n)` using a two-pointer scan."
    ],
    "acceptanceRate": "31.0%"
  },
  {
    "id": "employee-free-time-gaps",
    "title": "Common Employee Free Time Intervals",
    "slug": "employee-free-time-gaps",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Sorting & Intervals",
    "tags": [
      "Array",
      "Sorting",
      "Intervals",
      "Heap"
    ],
    "companyTags": [
      "ApexSystems",
      "CloudCore"
    ],
    "description": "Given schedules for `E` employees where each employee has `k_i` busy intervals `[start, end]`, find all finite positive-length intervals when **every** employee is free, sorted ascending.\n\nInput starts with `E`, followed by `E` lines each starting with `k_i` and `k_i` pairs `start end`. Print each free interval `start end` on its own line, or `NONE` if none exist.",
    "constraints": [
      "1 <= E <= 50",
      "1 <= total intervals <= 10^4",
      "0 <= start < end <= 10^8"
    ],
    "examples": [
      {
        "input": "3\n2 1 2 5 6\n1 1 3\n1 4 10",
        "output": "3 4"
      }
    ],
    "starterTemplates": {
      "python": "# Common Employee Free Time Intervals - Read input from stdin\n# Format: E, followed by E lines of k_i and k_i pairs start end\nimport sys\n\ndef employee_free_time(all_intervals):\n    # TODO: Merge all busy intervals and output finite gaps between merged blocks\n    return []\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if data:\n        idx = 0\n        e = data[idx]; idx += 1\n        all_ivs = []\n        for _ in range(e):\n            k = data[idx]; idx += 1\n            for _ in range(k):\n                all_ivs.append([data[idx], data[idx + 1]])\n                idx += 2\n        res = employee_free_time(all_ivs)\n        print('\\n'.join(f\"{s} {t}\" for s, t in res) if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<pair<int, int>> employeeFreeTime(vector<pair<int, int>>& ivs) {\n    // TODO: Merge all busy intervals and output finite gaps between merged blocks\n    return {};\n}\n\nint main() {\n    int e;\n    if (!(cin >> e)) return 0;\n    vector<pair<int, int>> ivs;\n    for (int i = 0; i < e; i++) {\n        int k;\n        cin >> k;\n        for (int j = 0; j < k; j++) {\n            int s, t;\n            cin >> s >> t;\n            ivs.push_back({s, t});\n        }\n    }\n    auto res = employeeFreeTime(ivs);\n    if (res.empty()) cout << \"NONE\\n\";\n    else for (const auto& g : res) cout << g.first << \" \" << g.second << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction employeeFreeTime(allIntervals) {\n  // TODO: Merge all busy intervals and output finite gaps between merged blocks\n  return [];\n}\n\nconst data = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (data.length > 0) {\n  let idx = 0;\n  const e = data[idx++];\n  const ivs = [];\n  for (let i = 0; i < e; i++) {\n    const k = data[idx++];\n    for (let j = 0; j < k; j++) {\n      ivs.push([data[idx++], data[idx++]]);\n    }\n  }\n  const res = employeeFreeTime(ivs);\n  console.log(res.length ? res.map(([s, t]) => `${s} ${t}`).join('\\n') : 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "employee-free-time-gaps-1",
        "name": "Single Gap",
        "stdin": "3\n2 1 2 5 6\n1 1 3\n1 4 10",
        "expectedStdout": "3 4",
        "isHidden": false
      },
      {
        "id": "employee-free-time-gaps-2",
        "name": "Two Gaps",
        "stdin": "3\n2 1 3 6 7\n1 2 4\n2 2 5 9 12",
        "expectedStdout": "5 6\n7 9",
        "isHidden": false
      },
      {
        "id": "employee-free-time-gaps-3",
        "name": "No Gaps",
        "stdin": "2\n1 1 5\n1 3 8",
        "expectedStdout": "NONE",
        "isHidden": true
      }
    ],
    "hints": [
      "Flatten all intervals across employees, sort and merge overlapping intervals, then emit gaps between consecutive merged intervals."
    ],
    "acceptanceRate": "72.4%"
  },
  {
    "id": "min-stack-operations",
    "title": "Min Stack Operations",
    "slug": "min-stack-operations",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Stack & Queue",
    "tags": [
      "Stack",
      "Design"
    ],
    "companyTags": [
      "ApexSystems",
      "CloudCore"
    ],
    "description": "Design a stack supporting `push x`, `pop`, `top`, and `getMin` in `O(1)` time per operation.\n\nInput starts with `n`, followed by `n` operation lines (`push x`, `pop`, `top`, `getMin`). Print the integer output for each `top` and `getMin` query on its own line.",
    "constraints": [
      "1 <= n <= 3 * 10^4",
      "-2^31 <= x <= 2^31 - 1",
      "pop, top, getMin are only called on non-empty stacks."
    ],
    "examples": [
      {
        "input": "7\npush -2\npush 0\npush -3\ngetMin\npop\ntop\ngetMin",
        "output": "-3\n0\n-2"
      }
    ],
    "starterTemplates": {
      "python": "# Min Stack Operations - Read input from stdin\n# Format: n followed by n operations (push x | pop | top | getMin)\nimport sys\n\ndef process_min_stack(ops):\n    # TODO: Simulate O(1) MinStack and return outputs for top/getMin\n    return []\n\nif __name__ == '__main__':\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if lines:\n        n = int(lines[0])\n        for ans in process_min_stack(lines[1:1 + n]):\n            print(ans)\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nvector<int> processMinStack(const vector<string>& ops) {\n    // TODO: Simulate O(1) MinStack and return outputs for top/getMin\n    return {};\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    string dummy;\n    getline(cin, dummy);\n    vector<string> ops(n);\n    for (int i = 0; i < n; i++) getline(cin, ops[i]);\n    for (int ans : processMinStack(ops)) cout << ans << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction processMinStack(ops) {\n  // TODO: Simulate O(1) MinStack and return outputs for top/getMin\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split(/\\r?\\n/).filter(Boolean);\nif (lines.length > 0) {\n  const n = Number(lines[0]);\n  for (const ans of processMinStack(lines.slice(1, 1 + n))) console.log(ans);\n}\n"
    },
    "testCases": [
      {
        "id": "min-stack-operations-1",
        "name": "Standard Ops",
        "stdin": "7\npush -2\npush 0\npush -3\ngetMin\npop\ntop\ngetMin",
        "expectedStdout": "-3\n0\n-2",
        "isHidden": false
      },
      {
        "id": "min-stack-operations-2",
        "name": "Increasing Push",
        "stdin": "5\npush 5\npush 10\ngetMin\npush 2\ngetMin",
        "expectedStdout": "5\n2",
        "isHidden": false
      },
      {
        "id": "min-stack-operations-3",
        "name": "Pop Min",
        "stdin": "6\npush 1\npush 1\npop\ngetMin\npop\npush 7",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Store `(value, current_min)` pairs on the stack or maintain a parallel auxiliary min-stack."
    ],
    "acceptanceRate": "55.2%"
  },
  {
    "id": "queue-using-two-stacks",
    "title": "Implement Queue Using Two Stacks",
    "slug": "queue-using-two-stacks",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Stack & Queue",
    "tags": [
      "Stack",
      "Queue",
      "Design"
    ],
    "companyTags": [
      "ByteWorks",
      "DataGrid"
    ],
    "description": "Implement a FIFO queue using only stack operations supporting `push x`, `pop`, `peek`, and `empty`.\n\nInput starts with `n`, followed by `n` operations. Print the result of every `pop`, `peek`, and `empty` (`true`/`false`) operation on its own line.",
    "constraints": [
      "1 <= n <= 10^4",
      "1 <= x <= 10^9"
    ],
    "examples": [
      {
        "input": "6\npush 1\npush 2\npeek\npop\nempty\npop",
        "output": "1\n1\nfalse\n2"
      }
    ],
    "starterTemplates": {
      "python": "# Implement Queue Using Two Stacks - Read input from stdin\n# Format: n followed by n operations (push x | pop | peek | empty)\nimport sys\n\ndef process_queue(ops):\n    # TODO: Implement FIFO queue using two stacks\n    return []\n\nif __name__ == '__main__':\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if lines:\n        n = int(lines[0])\n        for ans in process_queue(lines[1:1 + n]):\n            print(ans)\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <stack>\nusing namespace std;\n\nvector<string> processQueue(const vector<string>& ops) {\n    // TODO: Implement FIFO queue using two stacks\n    return {};\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    string dummy;\n    getline(cin, dummy);\n    vector<string> ops(n);\n    for (int i = 0; i < n; i++) getline(cin, ops[i]);\n    for (const auto& ans : processQueue(ops)) cout << ans << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction processQueue(ops) {\n  // TODO: Implement FIFO queue using two stacks\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split(/\\r?\\n/).filter(Boolean);\nif (lines.length > 0) {\n  const n = Number(lines[0]);\n  for (const ans of processQueue(lines.slice(1, 1 + n))) console.log(ans);\n}\n"
    },
    "testCases": [
      {
        "id": "queue-using-two-stacks-1",
        "name": "Basic Queue",
        "stdin": "6\npush 1\npush 2\npeek\npop\nempty\npop",
        "expectedStdout": "1\n1\nfalse\n2",
        "isHidden": false
      },
      {
        "id": "queue-using-two-stacks-2",
        "name": "Empty Check",
        "stdin": "3\nempty\npush 9\npeek",
        "expectedStdout": "true\n9",
        "isHidden": false
      },
      {
        "id": "queue-using-two-stacks-3",
        "name": "Interleaved",
        "stdin": "7\npush 3\npush 4\npop\npush 5\npop\npop\nempty",
        "expectedStdout": "3\n4\n5\ntrue",
        "isHidden": true
      }
    ],
    "hints": [
      "Use an `in_stack` for pushes and transfer elements to `out_stack` only when `out_stack` is empty."
    ],
    "acceptanceRate": "66.7%"
  },
  {
    "id": "baseball-score-stack",
    "title": "Baseball Game Score Stack",
    "slug": "baseball-score-stack",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Stack & Queue",
    "tags": [
      "Array",
      "Stack"
    ],
    "companyTags": [
      "NexaTech",
      "FinScale"
    ],
    "description": "You are given space-separated score tokens: an integer `x` records a new score `x`; `+` records the sum of the previous two scores; `D` records double the previous score; `C` invalidates and removes the previous score.\n\nReturn the sum of all valid scores on the record.",
    "constraints": [
      "1 <= tokens.length <= 1000",
      "Operations are always valid on the current stack."
    ],
    "examples": [
      {
        "input": "5 2 C D +",
        "output": "30"
      }
    ],
    "starterTemplates": {
      "python": "# Baseball Game Score Stack - Read input from stdin\n# Format: single line of space-separated score tokens\nimport sys\n\ndef cal_points(ops):\n    # TODO: Simulate score stack and return total sum\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(cal_points(raw.split()))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nint calPoints(const vector<string>& ops) {\n    // TODO: Simulate score stack and return total sum\n    return 0;\n}\n\nint main() {\n    vector<string> ops;\n    string t;\n    while (cin >> t) ops.push_back(t);\n    if (!ops.empty()) cout << calPoints(ops) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction calPoints(ops) {\n  // TODO: Simulate score stack and return total sum\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(calPoints(raw.split(/\\s+/)));\n}\n"
    },
    "testCases": [
      {
        "id": "baseball-score-stack-1",
        "name": "Five Ops",
        "stdin": "5 2 C D +",
        "expectedStdout": "30",
        "isHidden": false
      },
      {
        "id": "baseball-score-stack-2",
        "name": "Eight Ops",
        "stdin": "5 -2 4 C D 9 + +",
        "expectedStdout": "27",
        "isHidden": false
      },
      {
        "id": "baseball-score-stack-3",
        "name": "Single Cancel",
        "stdin": "1 C",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a stack of integer scores and apply each token directly."
    ],
    "acceptanceRate": "76.8%"
  },
  {
    "id": "remove-adjacent-duplicates",
    "title": "Remove All Adjacent Duplicates",
    "slug": "remove-adjacent-duplicates",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Stack & Queue",
    "tags": [
      "String",
      "Stack"
    ],
    "companyTags": [
      "CloudCore",
      "ByteWorks"
    ],
    "description": "Given a lowercase string `s`, repeatedly remove adjacent pairs of identical letters until no such pairs remain.\n\nPrint the final string, or `EMPTY` if all characters are removed.",
    "constraints": [
      "1 <= s.length <= 10^5",
      "s consists of lowercase English letters."
    ],
    "examples": [
      {
        "input": "abbaca",
        "output": "ca"
      },
      {
        "input": "azxxzy",
        "output": "ay"
      }
    ],
    "starterTemplates": {
      "python": "# Remove All Adjacent Duplicates - Read input from stdin\n# Format: single lowercase string s\nimport sys\n\ndef remove_duplicates(s):\n    # TODO: Repeatedly remove adjacent duplicate characters using a stack\n    return s\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    if s:\n        res = remove_duplicates(s)\n        print(res if res else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <string>\nusing namespace std;\n\nstring removeDuplicates(const string& s) {\n    // TODO: Repeatedly remove adjacent duplicate characters using a stack\n    return s;\n}\n\nint main() {\n    string s;\n    if (cin >> s) {\n        string res = removeDuplicates(s);\n        cout << (res.empty() ? \"EMPTY\" : res) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction removeDuplicates(s) {\n  // TODO: Repeatedly remove adjacent duplicate characters using a stack\n  return s;\n}\n\nconst s = fs.readFileSync(0, 'utf-8').trim();\nif (s) {\n  console.log(removeDuplicates(s) || 'EMPTY');\n}\n"
    },
    "testCases": [
      {
        "id": "remove-adjacent-duplicates-1",
        "name": "Abbaca",
        "stdin": "abbaca",
        "expectedStdout": "ca",
        "isHidden": false
      },
      {
        "id": "remove-adjacent-duplicates-2",
        "name": "Azxxzy",
        "stdin": "azxxzy",
        "expectedStdout": "ay",
        "isHidden": false
      },
      {
        "id": "remove-adjacent-duplicates-3",
        "name": "Fully Cancelled",
        "stdin": "abba",
        "expectedStdout": "EMPTY",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a character stack: if top equals current char, pop; otherwise push."
    ],
    "acceptanceRate": "70.1%"
  },
  {
    "id": "backspace-string-compare",
    "title": "Backspace String Compare",
    "slug": "backspace-string-compare",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Stack & Queue",
    "tags": [
      "String",
      "Stack",
      "Two Pointers"
    ],
    "companyTags": [
      "ApexSystems",
      "QuantLabs"
    ],
    "description": "Given two strings `s` and `t`, where `#` represents a backspace character, print `true` if both strings produce the same text when typed into empty editors, or `false` otherwise.\n\nInput line 1 contains `s`; line 2 contains `t`.",
    "constraints": [
      "1 <= s.length, t.length <= 200",
      "Characters are lowercase letters or '#'."
    ],
    "examples": [
      {
        "input": "ab#c\nad#c",
        "output": "true"
      },
      {
        "input": "a#c\nb",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Backspace String Compare - Read input from stdin\n# Format: line 1 = string s, line 2 = string t\nimport sys\n\ndef backspace_compare(s, t):\n    # TODO: Return True if s and t are equal after applying '#' backspaces\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print('true' if backspace_compare(lines[0].strip(), lines[1].strip()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\nusing namespace std;\n\nbool backspaceCompare(const string& s, const string& t) {\n    // TODO: Return true if s and t are equal after applying '#' backspaces\n    return false;\n}\n\nint main() {\n    string s, t;\n    if (getline(cin, s) && getline(cin, t)) {\n        cout << (backspaceCompare(s, t) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction backspaceCompare(s, t) {\n  // TODO: Return true if s and t are equal after applying '#' backspaces\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(backspaceCompare(lines[0].trim(), lines[1].trim()) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "backspace-string-compare-1",
        "name": "Both Equal",
        "stdin": "ab#c\nad#c",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "backspace-string-compare-2",
        "name": "Mismatch",
        "stdin": "a#c\nb",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "backspace-string-compare-3",
        "name": "Both Empty",
        "stdin": "ab##\nc#d#",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Simulate typing with a stack (or scan backward skipping characters for each `#`)."
    ],
    "acceptanceRate": "49.3%"
  },
  {
    "id": "next-greater-element-subset",
    "title": "Next Greater Element I",
    "slug": "next-greater-element-subset",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Hash Table",
      "Monotonic Stack"
    ],
    "companyTags": [
      "FinScale",
      "ByteWorks"
    ],
    "description": "You are given two distinct-element integer arrays `nums1` and `nums2` where `nums1` is a subset of `nums2`.\n\nFor each `x` in `nums1`, find the first greater element strictly to the right of `x` in `nums2` (or `-1` if none exists). Print the results as space-separated integers.\n\nInput line 1 contains `nums1`; line 2 contains `nums2`.",
    "constraints": [
      "1 <= nums1.length <= nums2.length <= 1000",
      "All values in nums1 and nums2 are unique."
    ],
    "examples": [
      {
        "input": "4 1 2\n1 3 4 2",
        "output": "-1 3 -1"
      }
    ],
    "starterTemplates": {
      "python": "# Next Greater Element I - Read input from stdin\n# Format: line 1 = nums1, line 2 = nums2\nimport sys\n\ndef next_greater_element(nums1, nums2):\n    # TODO: Precompute next greater map for nums2 using a monotonic stack\n    return [-1] * len(nums1)\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        a = list(map(int, lines[0].split()))\n        b = list(map(int, lines[1].split()))\n        print(' '.join(map(str, next_greater_element(a, b))))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <unordered_map>\n#include <stack>\nusing namespace std;\n\nvector<int> nextGreaterElement(const vector<int>& a, const vector<int>& b) {\n    // TODO: Precompute next greater map for b using a monotonic stack\n    return vector<int>(a.size(), -1);\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    vector<int> a, b;\n    int x;\n    istringstream i1(l1), i2(l2);\n    while (i1 >> x) a.push_back(x);\n    while (i2 >> x) b.push_back(x);\n    auto res = nextGreaterElement(a, b);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction nextGreaterElement(nums1, nums2) {\n  // TODO: Precompute next greater map for nums2 using a monotonic stack\n  return nums1.map(() => -1);\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const a = lines[0].trim().split(/\\s+/).map(Number);\n  const b = lines[1].trim().split(/\\s+/).map(Number);\n  console.log(nextGreaterElement(a, b).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "next-greater-element-subset-1",
        "name": "Mixed Subset",
        "stdin": "4 1 2\n1 3 4 2",
        "expectedStdout": "-1 3 -1",
        "isHidden": false
      },
      {
        "id": "next-greater-element-subset-2",
        "name": "Increasing",
        "stdin": "2 4\n1 2 3 4",
        "expectedStdout": "3 -1",
        "isHidden": false
      },
      {
        "id": "next-greater-element-subset-3",
        "name": "Decreasing",
        "stdin": "5 3 1\n5 3 1",
        "expectedStdout": "-1 -1 -1",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a monotonic decreasing stack on `nums2` to precompute `next_greater[val]` in a hash map."
    ],
    "acceptanceRate": "73.2%"
  },
  {
    "id": "evaluate-reverse-polish",
    "title": "Evaluate Reverse Polish Notation",
    "slug": "evaluate-reverse-polish",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Stack & Queue",
    "tags": [
      "Array",
      "Math",
      "Stack"
    ],
    "companyTags": [
      "CloudCore",
      "QuantLabs"
    ],
    "description": "Evaluate the value of an arithmetic expression in Reverse Polish Notation (space-separated tokens with `+`, `-`, `*`, `/`).\n\nDivision between two integers truncates toward zero.",
    "constraints": [
      "1 <= tokens.length <= 10^4",
      "The expression is always valid."
    ],
    "examples": [
      {
        "input": "2 1 + 3 *",
        "output": "9"
      },
      {
        "input": "4 13 5 / +",
        "output": "6"
      }
    ],
    "starterTemplates": {
      "python": "# Evaluate Reverse Polish Notation - Read input from stdin\n# Format: single line of space-separated RPN tokens\nimport sys\n\ndef eval_rpn(tokens):\n    # TODO: Evaluate RPN expression using a stack (division truncates toward zero)\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(eval_rpn(raw.split()))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <stack>\nusing namespace std;\n\nint evalRPN(const vector<string>& tokens) {\n    // TODO: Evaluate RPN expression using a stack\n    return 0;\n}\n\nint main() {\n    vector<string> tokens;\n    string t;\n    while (cin >> t) tokens.push_back(t);\n    if (!tokens.empty()) cout << evalRPN(tokens) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction evalRPN(tokens) {\n  // TODO: Evaluate RPN expression using a stack (use Math.trunc for /)\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(evalRPN(raw.split(/\\s+/)));\n}\n"
    },
    "testCases": [
      {
        "id": "evaluate-reverse-polish-1",
        "name": "Multiply",
        "stdin": "2 1 + 3 *",
        "expectedStdout": "9",
        "isHidden": false
      },
      {
        "id": "evaluate-reverse-polish-2",
        "name": "Divide",
        "stdin": "4 13 5 / +",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "evaluate-reverse-polish-3",
        "name": "Negative Truncate",
        "stdin": "10 6 9 3 + -11 * / * 17 + 5 +",
        "expectedStdout": "22",
        "isHidden": true
      }
    ],
    "hints": [
      "Push numbers onto a stack; on an operator, pop `b` then `a` and push `a op b` (using truncation toward zero for `/`)."
    ],
    "acceptanceRate": "52.5%"
  },
  {
    "id": "daily-temperatures-wait",
    "title": "Daily Temperatures",
    "slug": "daily-temperatures-wait",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Monotonic Stack"
    ],
    "companyTags": [
      "ApexSystems",
      "NexaTech"
    ],
    "description": "Given an array of integers `temperatures`, print an array `answer` where `answer[i]` is the number of days you have to wait after day `i` to get a warmer temperature (or `0` if no warmer day follows).",
    "constraints": [
      "1 <= temperatures.length <= 10^5",
      "30 <= temperatures[i] <= 100"
    ],
    "examples": [
      {
        "input": "73 74 75 71 69 72 76 73",
        "output": "1 1 4 2 1 1 0 0"
      }
    ],
    "starterTemplates": {
      "python": "# Daily Temperatures - Read input from stdin\n# Format: single line of space-separated daily temperatures\nimport sys\n\ndef daily_temperatures(temps):\n    # TODO: Return days to wait for a warmer temperature for each index\n    return [0] * len(temps)\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(' '.join(map(str, daily_temperatures(list(map(int, raw.split()))))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <stack>\nusing namespace std;\n\nvector<int> dailyTemperatures(const vector<int>& temps) {\n    // TODO: Return days to wait for a warmer temperature for each index\n    return vector<int>(temps.size(), 0);\n}\n\nint main() {\n    vector<int> t;\n    int x;\n    while (cin >> x) t.push_back(x);\n    auto res = dailyTemperatures(t);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction dailyTemperatures(temps) {\n  // TODO: Return days to wait for a warmer temperature for each index\n  return temps.map(() => 0);\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(dailyTemperatures(raw.split(/\\s+/).map(Number)).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "daily-temperatures-wait-1",
        "name": "Eight Days",
        "stdin": "73 74 75 71 69 72 76 73",
        "expectedStdout": "1 1 4 2 1 1 0 0",
        "isHidden": false
      },
      {
        "id": "daily-temperatures-wait-2",
        "name": "Increasing",
        "stdin": "30 40 50 60",
        "expectedStdout": "1 1 1 0",
        "isHidden": false
      },
      {
        "id": "daily-temperatures-wait-3",
        "name": "Flat",
        "stdin": "70 70 70",
        "expectedStdout": "0 0 0",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a monotonic decreasing stack of day indices; whenever a warmer temperature arrives, pop and record `i - idx`."
    ],
    "acceptanceRate": "66.3%"
  },
  {
    "id": "asteroid-collision-sim",
    "title": "Asteroid Collision",
    "slug": "asteroid-collision-sim",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Stack & Queue",
    "tags": [
      "Array",
      "Stack"
    ],
    "companyTags": [
      "ByteWorks",
      "FinScale"
    ],
    "description": "Given an integer array `asteroids` representing asteroids in a row (positive = moving right, negative = moving left, absolute value = size), simulate all collisions where the smaller asteroid explodes (equal sizes both explode).\n\nPrint the surviving asteroids as space-separated integers, or `EMPTY` if none survive.",
    "constraints": [
      "2 <= asteroids.length <= 10^4",
      "-1000 <= asteroids[i] <= 1000",
      "asteroids[i] != 0"
    ],
    "examples": [
      {
        "input": "5 10 -5",
        "output": "5 10"
      },
      {
        "input": "8 -8",
        "output": "EMPTY"
      }
    ],
    "starterTemplates": {
      "python": "# Asteroid Collision - Read input from stdin\n# Format: single line of space-separated non-zero integers\nimport sys\n\ndef asteroid_collision(asteroids):\n    # TODO: Simulate collisions using a stack\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        res = asteroid_collision(list(map(int, raw.split())))\n        print(' '.join(map(str, res)) if res else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> asteroidCollision(const vector<int>& asteroids) {\n    // TODO: Simulate collisions using a stack\n    return {};\n}\n\nint main() {\n    vector<int> a;\n    int x;\n    while (cin >> x) a.push_back(x);\n    auto res = asteroidCollision(a);\n    if (res.empty()) cout << \"EMPTY\\n\";\n    else {\n        for (size_t i = 0; i < res.size(); i++) {\n            if (i) cout << \" \";\n            cout << res[i];\n        }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction asteroidCollision(asteroids) {\n  // TODO: Simulate collisions using a stack\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  const res = asteroidCollision(raw.split(/\\s+/).map(Number));\n  console.log(res.length ? res.join(' ') : 'EMPTY');\n}\n"
    },
    "testCases": [
      {
        "id": "asteroid-collision-sim-1",
        "name": "Ten Survives",
        "stdin": "5 10 -5",
        "expectedStdout": "5 10",
        "isHidden": false
      },
      {
        "id": "asteroid-collision-sim-2",
        "name": "Mutual Destruction",
        "stdin": "8 -8",
        "expectedStdout": "EMPTY",
        "isHidden": false
      },
      {
        "id": "asteroid-collision-sim-3",
        "name": "Chain Reaction",
        "stdin": "10 2 -5",
        "expectedStdout": "10",
        "isHidden": true
      }
    ],
    "hints": [
      "Only a right-moving asteroid on top of the stack and an incoming left-moving asteroid can collide."
    ],
    "acceptanceRate": "44.6%"
  },
  {
    "id": "decode-nested-string",
    "title": "Decode String",
    "slug": "decode-nested-string",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Stack & Queue",
    "tags": [
      "String",
      "Stack"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid"
    ],
    "description": "Given an encoded string `s` where `k[encoded_string]` means `encoded_string` inside brackets is repeated `k` times (with arbitrary nesting), return the decoded string.",
    "constraints": [
      "1 <= s.length <= 30",
      "1 <= k <= 300",
      "Input is guaranteed valid."
    ],
    "examples": [
      {
        "input": "3[a]2[bc]",
        "output": "aaabcbc"
      },
      {
        "input": "3[a2[c]]",
        "output": "accaccacc"
      }
    ],
    "starterTemplates": {
      "python": "# Decode String - Read input from stdin\n# Format: single encoded string s\nimport sys\n\ndef decode_string(s):\n    # TODO: Decode nested k[...] expressions using a stack\n    return s\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    if s:\n        print(decode_string(s))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <stack>\nusing namespace std;\n\nstring decodeString(const string& s) {\n    // TODO: Decode nested k[...] expressions using a stack\n    return s;\n}\n\nint main() {\n    string s;\n    if (cin >> s) cout << decodeString(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction decodeString(s) {\n  // TODO: Decode nested k[...] expressions using a stack\n  return s;\n}\n\nconst s = fs.readFileSync(0, 'utf-8').trim();\nif (s) console.log(decodeString(s));\n"
    },
    "testCases": [
      {
        "id": "decode-nested-string-1",
        "name": "Sequential",
        "stdin": "3[a]2[bc]",
        "expectedStdout": "aaabcbc",
        "isHidden": false
      },
      {
        "id": "decode-nested-string-2",
        "name": "Nested",
        "stdin": "3[a2[c]]",
        "expectedStdout": "accaccacc",
        "isHidden": false
      },
      {
        "id": "decode-nested-string-3",
        "name": "Trailing Suffix",
        "stdin": "2[abc]3[cd]ef",
        "expectedStdout": "abcabccdcdcdef",
        "isHidden": true
      }
    ],
    "hints": [
      "Push `(previous_string, repeat_count)` onto a stack at `[`, and pop + concatenate at `]`."
    ],
    "acceptanceRate": "60.2%"
  },
  {
    "id": "min-remove-valid-parens",
    "title": "Minimum Remove to Make Valid Parentheses",
    "slug": "min-remove-valid-parens",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Stack & Queue",
    "tags": [
      "String",
      "Stack"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks"
    ],
    "description": "Given a string `s` of lowercase letters and `(` / `)`, remove the minimum number of parentheses so the resulting string is valid.\n\nIf multiple valid results exist, remove unmatched closing parentheses as encountered and leftover unmatched opening parentheses from the stack. Print `EMPTY` if the result is empty.",
    "constraints": [
      "1 <= s.length <= 10^5",
      "s[i] is '(', ')' or lowercase English letter."
    ],
    "examples": [
      {
        "input": "lee(t(c)o)de)",
        "output": "lee(t(c)o)de"
      },
      {
        "input": "))((",
        "output": "EMPTY"
      }
    ],
    "starterTemplates": {
      "python": "# Minimum Remove to Make Valid Parentheses - Read input from stdin\n# Format: single string s\nimport sys\n\ndef min_remove_to_make_valid(s):\n    # TODO: Remove minimum invalid parentheses and return valid string (or 'EMPTY')\n    return s\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    if s:\n        res = min_remove_to_make_valid(s)\n        print(res if res else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nstring minRemoveToMakeValid(const string& s) {\n    // TODO: Remove minimum invalid parentheses\n    return s;\n}\n\nint main() {\n    string s;\n    if (cin >> s) {\n        string res = minRemoveToMakeValid(s);\n        cout << (res.empty() ? \"EMPTY\" : res) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minRemoveToMakeValid(s) {\n  // TODO: Remove minimum invalid parentheses\n  return s;\n}\n\nconst s = fs.readFileSync(0, 'utf-8').trim();\nif (s) console.log(minRemoveToMakeValid(s) || 'EMPTY');\n"
    },
    "testCases": [
      {
        "id": "min-remove-valid-parens-1",
        "name": "Extra Close",
        "stdin": "lee(t(c)o)de)",
        "expectedStdout": "lee(t(c)o)de",
        "isHidden": false
      },
      {
        "id": "min-remove-valid-parens-2",
        "name": "All Invalid",
        "stdin": "))((",
        "expectedStdout": "EMPTY",
        "isHidden": false
      },
      {
        "id": "min-remove-valid-parens-3",
        "name": "Leading Close",
        "stdin": "a)b(c)d",
        "expectedStdout": "ab(c)d",
        "isHidden": true
      }
    ],
    "hints": [
      "Track unmatched `(` indices in a stack; mark unmatched `)` and remaining stack indices for removal."
    ],
    "acceptanceRate": "69.5%"
  },
  {
    "id": "next-greater-circular",
    "title": "Next Greater Element II (Circular)",
    "slug": "next-greater-circular",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Monotonic Stack"
    ],
    "companyTags": [
      "QuantLabs",
      "NexaTech"
    ],
    "description": "Given a circular integer array `nums`, find the next greater number for every element by searching circularly to the right (wrapping from the end back to the start). Print `-1` for elements with no greater value.",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "-10^9 <= nums[i] <= 10^9"
    ],
    "examples": [
      {
        "input": "1 2 1",
        "output": "2 -1 2"
      },
      {
        "input": "1 2 3 4 3",
        "output": "2 3 4 -1 4"
      }
    ],
    "starterTemplates": {
      "python": "# Next Greater Element II (Circular) - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef next_greater_elements(nums):\n    # TODO: Circular next greater element via 2*n monotonic stack pass\n    return [-1] * len(nums)\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(' '.join(map(str, next_greater_elements(list(map(int, raw.split()))))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <stack>\nusing namespace std;\n\nvector<int> nextGreaterElements(const vector<int>& nums) {\n    // TODO: Circular next greater element via 2*n monotonic stack pass\n    return vector<int>(nums.size(), -1);\n}\n\nint main() {\n    vector<int> nums;\n    int x;\n    while (cin >> x) nums.push_back(x);\n    auto res = nextGreaterElements(nums);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction nextGreaterElements(nums) {\n  // TODO: Circular next greater element via 2*n monotonic stack pass\n  return nums.map(() => -1);\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(nextGreaterElements(raw.split(/\\s+/).map(Number)).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "next-greater-circular-1",
        "name": "Three Elements",
        "stdin": "1 2 1",
        "expectedStdout": "2 -1 2",
        "isHidden": false
      },
      {
        "id": "next-greater-circular-2",
        "name": "Five Elements",
        "stdin": "1 2 3 4 3",
        "expectedStdout": "2 3 4 -1 4",
        "isHidden": false
      },
      {
        "id": "next-greater-circular-3",
        "name": "All Equal",
        "stdin": "5 5 5",
        "expectedStdout": "-1 -1 -1",
        "isHidden": true
      }
    ],
    "hints": [
      "Simulate circular traversal by iterating `i` from `0` to `2 * n - 1` using `i % n` with a monotonic decreasing stack."
    ],
    "acceptanceRate": "64.9%"
  },
  {
    "id": "online-stock-span",
    "title": "Online Stock Span",
    "slug": "online-stock-span",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Monotonic Stack",
      "Design"
    ],
    "companyTags": [
      "FinScale",
      "QuantLabs"
    ],
    "description": "Given daily stock `prices`, the span of today's price is the maximum number of consecutive days (starting from today and going backward) for which the stock price was less than or equal to today's price.\n\nPrint the span for each day as space-separated integers.",
    "constraints": [
      "1 <= prices.length <= 10^4",
      "1 <= prices[i] <= 10^5"
    ],
    "examples": [
      {
        "input": "100 80 60 70 60 75 85",
        "output": "1 1 1 2 1 4 6"
      }
    ],
    "starterTemplates": {
      "python": "# Online Stock Span - Read input from stdin\n# Format: single line of space-separated stock prices\nimport sys\n\ndef stock_span(prices):\n    # TODO: Compute online stock spans using a monotonic stack\n    return [1] * len(prices)\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(' '.join(map(str, stock_span(list(map(int, raw.split()))))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <stack>\nusing namespace std;\n\nvector<int> stockSpan(const vector<int>& prices) {\n    // TODO: Compute online stock spans using a monotonic stack\n    return vector<int>(prices.size(), 1);\n}\n\nint main() {\n    vector<int> p;\n    int x;\n    while (cin >> x) p.push_back(x);\n    auto res = stockSpan(p);\n    for (size_t i = 0; i < res.size(); i++) {\n        if (i) cout << \" \";\n        cout << res[i];\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction stockSpan(prices) {\n  // TODO: Compute online stock spans using a monotonic stack\n  return prices.map(() => 1);\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  console.log(stockSpan(raw.split(/\\s+/).map(Number)).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "online-stock-span-1",
        "name": "Seven Days",
        "stdin": "100 80 60 70 60 75 85",
        "expectedStdout": "1 1 1 2 1 4 6",
        "isHidden": false
      },
      {
        "id": "online-stock-span-2",
        "name": "Strictly Increasing",
        "stdin": "10 20 30 40",
        "expectedStdout": "1 2 3 4",
        "isHidden": false
      },
      {
        "id": "online-stock-span-3",
        "name": "Strictly Decreasing",
        "stdin": "40 30 20 10",
        "expectedStdout": "1 1 1 1",
        "isHidden": true
      }
    ],
    "hints": [
      "Store `(price, span)` pairs on a monotonic decreasing stack and accumulate popped spans while `stack.top().price <= price`."
    ],
    "acceptanceRate": "66.5%"
  },
  {
    "id": "remove-k-digits-min",
    "title": "Remove K Digits",
    "slug": "remove-k-digits-min",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Monotonic Stack",
    "tags": [
      "String",
      "Greedy",
      "Monotonic Stack"
    ],
    "companyTags": [
      "CloudCore",
      "FinScale"
    ],
    "description": "Given a string `num` representing a non-negative integer and an integer `k`, remove `k` digits from `num` so that the new number is the smallest possible.\n\nStrip leading zeroes (print `0` if empty).\n\nInput line 1 contains `num`; line 2 contains `k`.",
    "constraints": [
      "1 <= k <= num.length <= 10^5",
      "num consists of digits only."
    ],
    "examples": [
      {
        "input": "1432219\n3",
        "output": "1219"
      },
      {
        "input": "10200\n1",
        "output": "200"
      }
    ],
    "starterTemplates": {
      "python": "# Remove K Digits - Read input from stdin\n# Format: line 1 = digit string num, line 2 = integer k\nimport sys\n\ndef remove_k_digits(num, k):\n    # TODO: Remove k digits greedily using a monotonic stack\n    return '0'\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(remove_k_digits(lines[0].strip(), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <string>\nusing namespace std;\n\nstring removeKDigits(const string& num, int k) {\n    // TODO: Remove k digits greedily using a monotonic stack\n    return \"0\";\n}\n\nint main() {\n    string num;\n    int k;\n    if (getline(cin, num) && (cin >> k)) {\n        cout << removeKDigits(num, k) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction removeKDigits(num, k) {\n  // TODO: Remove k digits greedily using a monotonic stack\n  return '0';\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(removeKDigits(lines[0].trim(), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "remove-k-digits-min-1",
        "name": "Remove Three",
        "stdin": "1432219\n3",
        "expectedStdout": "1219",
        "isHidden": false
      },
      {
        "id": "remove-k-digits-min-2",
        "name": "Leading Zeroes",
        "stdin": "10200\n1",
        "expectedStdout": "200",
        "isHidden": false
      },
      {
        "id": "remove-k-digits-min-3",
        "name": "Remove All",
        "stdin": "10\n2",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a monotonic non-decreasing stack of digits; pop larger digits while `k > 0`, then trim remaining `k` from the tail."
    ],
    "acceptanceRate": "33.7%"
  },
  {
    "id": "car-fleet-count",
    "title": "Car Fleet Count",
    "slug": "car-fleet-count",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Sorting",
      "Monotonic Stack"
    ],
    "companyTags": [
      "DataGrid",
      "ApexSystems"
    ],
    "description": "Cars travel along a single-lane road toward a `target` milepost. A faster car catches up to a slower car ahead and forms a fleet traveling at the slower car's speed.\n\nReturn the number of car fleets that arrive at `target`.\n\nInput line 1 contains `target`; line 2 contains space-separated `position`; line 3 contains space-separated `speed`.",
    "constraints": [
      "1 <= n <= 10^5",
      "0 <= position[i] < target <= 10^6",
      "All positions are unique."
    ],
    "examples": [
      {
        "input": "12\n10 8 0 5 3\n2 4 1 1 3",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Car Fleet Count - Read input from stdin\n# Format: line 1 = target, line 2 = positions, line 3 = speeds\nimport sys\n\ndef car_fleet(target, position, speed):\n    # TODO: Count car fleets arriving at target\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 3:\n        target = int(lines[0])\n        pos = list(map(int, lines[1].split()))\n        spd = list(map(int, lines[2].split()))\n        print(car_fleet(target, pos, spd))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint carFleet(int target, const vector<int>& pos, const vector<int>& spd) {\n    // TODO: Count car fleets arriving at target\n    return 0;\n}\n\nint main() {\n    string l1, l2, l3;\n    if (!getline(cin, l1) || !getline(cin, l2) || !getline(cin, l3)) return 0;\n    int target = stoi(l1);\n    vector<int> pos, spd;\n    int x;\n    istringstream i2(l2), i3(l3);\n    while (i2 >> x) pos.push_back(x);\n    while (i3 >> x) spd.push_back(x);\n    cout << carFleet(target, pos, spd) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction carFleet(target, position, speed) {\n  // TODO: Count car fleets arriving at target\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 3) {\n  console.log(carFleet(\n    Number(lines[0].trim()),\n    lines[1].trim().split(/\\s+/).map(Number),\n    lines[2].trim().split(/\\s+/).map(Number)\n  ));\n}\n"
    },
    "testCases": [
      {
        "id": "car-fleet-count-1",
        "name": "Three Fleets",
        "stdin": "12\n10 8 0 5 3\n2 4 1 1 3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "car-fleet-count-2",
        "name": "One Car",
        "stdin": "10\n3\n3",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "car-fleet-count-3",
        "name": "Single Fleet",
        "stdin": "100\n0 2 4\n4 2 1",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort cars by position descending and compute arrival times `(target - pos) / speed`; a car forms a new fleet iff its arrival time exceeds the current slowest ahead."
    ],
    "acceptanceRate": "52.4%"
  },
  {
    "id": "simplify-unix-path",
    "title": "Simplify Unix File Path",
    "slug": "simplify-unix-path",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Stack & Queue",
    "tags": [
      "String",
      "Stack"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech"
    ],
    "description": "Given an absolute Unix-style file `path`, simplify it to its canonical path (resolving `.` and `..`, collapsing multiple slashes, and removing any trailing slash unless it is the root `/`).",
    "constraints": [
      "1 <= path.length <= 3000",
      "path starts with '/'."
    ],
    "examples": [
      {
        "input": "/home//foo/",
        "output": "/home/foo"
      },
      {
        "input": "/a/./b/../../c/",
        "output": "/c"
      }
    ],
    "starterTemplates": {
      "python": "# Simplify Unix File Path - Read input from stdin\n# Format: single Unix path string\nimport sys\n\ndef simplify_path(path):\n    # TODO: Return canonical Unix path using a directory stack\n    return '/'\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    if s:\n        print(simplify_path(s))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\n#include <sstream>\nusing namespace std;\n\nstring simplifyPath(const string& path) {\n    // TODO: Return canonical Unix path using a directory stack\n    return \"/\";\n}\n\nint main() {\n    string s;\n    if (cin >> s) cout << simplifyPath(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction simplifyPath(path) {\n  // TODO: Return canonical Unix path using a directory stack\n  return '/';\n}\n\nconst s = fs.readFileSync(0, 'utf-8').trim();\nif (s) console.log(simplifyPath(s));\n"
    },
    "testCases": [
      {
        "id": "simplify-unix-path-1",
        "name": "Double Slash",
        "stdin": "/home//foo/",
        "expectedStdout": "/home/foo",
        "isHidden": false
      },
      {
        "id": "simplify-unix-path-2",
        "name": "Parent Refs",
        "stdin": "/a/./b/../../c/",
        "expectedStdout": "/c",
        "isHidden": false
      },
      {
        "id": "simplify-unix-path-3",
        "name": "Above Root",
        "stdin": "/../",
        "expectedStdout": "/",
        "isHidden": true
      }
    ],
    "hints": [
      "Split by `/` and use a stack of directory names, popping on `..`."
    ],
    "acceptanceRate": "44.5%"
  },
  {
    "id": "largest-rectangle-histogram",
    "title": "Largest Rectangle in Histogram",
    "slug": "largest-rectangle-histogram",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Monotonic Stack"
    ],
    "companyTags": [
      "QuantLabs",
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given an array of integers `heights` representing the histogram's bar heights where each bar has width `1`, find the area of the largest rectangle inside the histogram.",
    "constraints": [
      "1 <= heights.length <= 10^5",
      "0 <= heights[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "2 1 5 6 2 3",
        "output": "10"
      },
      {
        "input": "2 4",
        "output": "4"
      }
    ],
    "starterTemplates": {
      "python": "# Largest Rectangle in Histogram - Read input from stdin\n# Format: single line of space-separated non-negative bar heights\nimport sys\n\ndef largest_rectangle_area(heights):\n    # TODO: Compute largest histogram rectangle in O(n) using a monotonic stack\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(largest_rectangle_area(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <stack>\n#include <algorithm>\nusing namespace std;\n\nint largestRectangleArea(const vector<int>& heights) {\n    // TODO: Compute largest histogram rectangle in O(n) using a monotonic stack\n    return 0;\n}\n\nint main() {\n    vector<int> h;\n    int x;\n    while (cin >> x) h.push_back(x);\n    if (!h.empty()) cout << largestRectangleArea(h) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction largestRectangleArea(heights) {\n  // TODO: Compute largest histogram rectangle in O(n) using a monotonic stack\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(largestRectangleArea(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "largest-rectangle-histogram-1",
        "name": "Standard Histogram",
        "stdin": "2 1 5 6 2 3",
        "expectedStdout": "10",
        "isHidden": false
      },
      {
        "id": "largest-rectangle-histogram-2",
        "name": "Two Bars",
        "stdin": "2 4",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "largest-rectangle-histogram-3",
        "name": "Equal Heights",
        "stdin": "3 3 3 3",
        "expectedStdout": "12",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a monotonic increasing stack of indices; when a shorter bar arrives, compute maximal rectangle areas with popped bar heights."
    ],
    "acceptanceRate": "45.8%"
  },
  {
    "id": "maximal-rectangle-matrix",
    "title": "Maximal Rectangle in Binary Matrix",
    "slug": "maximal-rectangle-matrix",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Monotonic Stack",
    "tags": [
      "Array",
      "Matrix",
      "Monotonic Stack",
      "Dynamic Programming"
    ],
    "companyTags": [
      "FinScale",
      "ApexSystems"
    ],
    "description": "Given an `R x C` binary matrix filled with `0` and `1` characters, find the largest rectangle containing only `1`s and return its area.\n\nInput starts with `R C`, followed by `R` lines each containing a binary string of length `C`.",
    "constraints": [
      "1 <= R, C <= 200",
      "Each row string consists of '0' and '1'."
    ],
    "examples": [
      {
        "input": "4 5\n10100\n10111\n11111\n10010",
        "output": "6"
      }
    ],
    "starterTemplates": {
      "python": "# Maximal Rectangle in Binary Matrix - Read input from stdin\n# Format: R C followed by R binary strings of length C\nimport sys\n\ndef maximal_rectangle(rows):\n    # TODO: Reduce each row to a histogram and find maximal rectangle of 1s\n    return 0\n\nif __name__ == '__main__':\n    tokens = sys.stdin.read().split()\n    if len(tokens) >= 2:\n        r = int(tokens[0])\n        print(maximal_rectangle(tokens[2:2 + r]))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <stack>\n#include <algorithm>\nusing namespace std;\n\nint maximalRectangle(const vector<string>& rows) {\n    // TODO: Reduce each row to a histogram and find maximal rectangle of 1s\n    return 0;\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<string> rows(r);\n    for (int i = 0; i < r; i++) cin >> rows[i];\n    cout << maximalRectangle(rows) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction maximalRectangle(rows) {\n  // TODO: Reduce each row to a histogram and find maximal rectangle of 1s\n  return 0;\n}\n\nconst tokens = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean);\nif (tokens.length >= 2) {\n  const r = Number(tokens[0]);\n  console.log(maximalRectangle(tokens.slice(2, 2 + r)));\n}\n"
    },
    "testCases": [
      {
        "id": "maximal-rectangle-matrix-1",
        "name": "Area Six",
        "stdin": "4 5\n10100\n10111\n11111\n10010",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "maximal-rectangle-matrix-2",
        "name": "Single Zero",
        "stdin": "1 1\n0",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "maximal-rectangle-matrix-3",
        "name": "All Ones",
        "stdin": "2 3\n111\n111",
        "expectedStdout": "6",
        "isHidden": true
      }
    ],
    "hints": [
      "Accumulate consecutive `1`-column heights row by row and solve Largest Rectangle in Histogram on each row."
    ],
    "acceptanceRate": "51.6%"
  },
  {
    "id": "basic-calculator-expr",
    "title": "Basic Calculator With Parentheses",
    "slug": "basic-calculator-expr",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Stack & Queue",
    "tags": [
      "String",
      "Stack",
      "Math"
    ],
    "companyTags": [
      "CloudCore",
      "QuantLabs"
    ],
    "description": "Given a valid mathematical expression string `s` containing non-negative integers, `+`, `-`, `(`, `)`, and spaces, evaluate and print its integer result.",
    "constraints": [
      "1 <= s.length <= 3 * 10^5",
      "Expression is guaranteed valid; unary minus may appear."
    ],
    "examples": [
      {
        "input": "(1+(4+5+2)-3)+(6+8)",
        "output": "23"
      },
      {
        "input": " 2-1 + 2 ",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Basic Calculator With Parentheses - Read input from stdin\n# Format: single line arithmetic expression string\nimport sys\n\ndef calculate(s):\n    # TODO: Evaluate expression with +, -, and nested parentheses\n    return 0\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    if s:\n        print(calculate(s))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <stack>\nusing namespace std;\n\nint calculate(const string& s) {\n    // TODO: Evaluate expression with +, -, and nested parentheses\n    return 0;\n}\n\nint main() {\n    string s;\n    if (getline(cin, s)) cout << calculate(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction calculate(s) {\n  // TODO: Evaluate expression with +, -, and nested parentheses\n  return 0;\n}\n\nconst s = fs.readFileSync(0, 'utf-8').trim();\nif (s) console.log(calculate(s));\n"
    },
    "testCases": [
      {
        "id": "basic-calculator-expr-1",
        "name": "Nested Parens",
        "stdin": "(1+(4+5+2)-3)+(6+8)",
        "expectedStdout": "23",
        "isHidden": false
      },
      {
        "id": "basic-calculator-expr-2",
        "name": "With Spaces",
        "stdin": " 2-1 + 2 ",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "basic-calculator-expr-3",
        "name": "Unary Minus",
        "stdin": "-(3+4)+10",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Track running `result` and `sign`; push `(result, sign)` onto a stack upon `(`, and restore/combine upon `)`."
    ],
    "acceptanceRate": "44.0%"
  },
  {
    "id": "shortest-subarray-sum-k",
    "title": "Shortest Subarray with Sum at Least K",
    "slug": "shortest-subarray-sum-k",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Monotonic Queue",
    "tags": [
      "Array",
      "Prefix Sum",
      "Monotonic Queue"
    ],
    "companyTags": [
      "DataGrid",
      "FinScale"
    ],
    "description": "Given an integer array `nums` (which may include negative values) and an integer `k`, return the length of the shortest non-empty contiguous subarray with sum at least `k`. If none exists, print `-1`.\n\nInput line 1 contains `nums`; line 2 contains `k`.",
    "constraints": [
      "1 <= nums.length <= 10^5",
      "-10^5 <= nums[i] <= 10^5",
      "1 <= k <= 10^9"
    ],
    "examples": [
      {
        "input": "2 -1 2\n3",
        "output": "3"
      },
      {
        "input": "1 2\n4",
        "output": "-1"
      }
    ],
    "starterTemplates": {
      "python": "# Shortest Subarray with Sum at Least K - Read input from stdin\n# Format: line 1 = space-separated nums, line 2 = k\nimport sys\n\ndef shortest_subarray(nums, k):\n    # TODO: Use prefix sums + monotonic increasing deque\n    return -1\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(shortest_subarray(list(map(int, lines[0].split())), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <deque>\nusing namespace std;\n\nint shortestSubarray(const vector<int>& nums, long long k) {\n    // TODO: Use prefix sums + monotonic increasing deque\n    return -1;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> nums;\n    int x;\n    while (iss >> x) nums.push_back(x);\n    long long k;\n    if (cin >> k) cout << shortestSubarray(nums, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction shortestSubarray(nums, k) {\n  // TODO: Use prefix sums + monotonic increasing deque\n  return -1;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(shortestSubarray(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "shortest-subarray-sum-k-1",
        "name": "Negative Middle",
        "stdin": "2 -1 2\n3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "shortest-subarray-sum-k-2",
        "name": "Impossible",
        "stdin": "1 2\n4",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "shortest-subarray-sum-k-3",
        "name": "Single Large",
        "stdin": "84 -37 32 40 95\n167",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Compute prefix sums and maintain a monotonic increasing deque of prefix indices."
    ],
    "acceptanceRate": "26.6%"
  },
  {
    "id": "reverse-linked-list-vals",
    "title": "Reverse Linked List",
    "slug": "reverse-linked-list-vals",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Linked List",
    "tags": [
      "Linked List",
      "Recursion"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks"
    ],
    "description": "Given the node values of a singly linked list as space-separated integers (`EMPTY` if empty), reverse the linked list and print its values as space-separated integers.",
    "constraints": [
      "0 <= list length <= 5000",
      "-5000 <= node.val <= 5000"
    ],
    "examples": [
      {
        "input": "1 2 3 4 5",
        "output": "5 4 3 2 1"
      },
      {
        "input": "EMPTY",
        "output": "EMPTY"
      }
    ],
    "starterTemplates": {
      "python": "# Reverse Linked List - Read input from stdin\n# Format: space-separated linked list node values (or EMPTY)\nimport sys\n\nclass ListNode:\n    def __init__(self, val=0, nxt=None):\n        self.val = val\n        self.next = nxt\n\ndef reverse_list(head):\n    # TODO: Reverse singly linked list and return new head\n    return head\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw == 'EMPTY' or not raw:\n        print('EMPTY')\n    else:\n        vals = list(map(int, raw.split()))\n        dummy = ListNode()\n        cur = dummy\n        for v in vals:\n            cur.next = ListNode(v)\n            cur = cur.next\n        nh = reverse_list(dummy.next)\n        out = []\n        while nh:\n            out.append(str(nh.val))\n            nh = nh.next\n        print(' '.join(out) if out else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <sstream>\nusing namespace std;\n\nstruct ListNode {\n    int val;\n    ListNode* next;\n    ListNode(int v = 0, ListNode* n = nullptr) : val(v), next(n) {}\n};\n\nListNode* reverseList(ListNode* head) {\n    // TODO: Reverse singly linked list and return new head\n    return head;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line) || line == \"EMPTY\") {\n        cout << \"EMPTY\\n\";\n        return 0;\n    }\n    istringstream iss(line);\n    ListNode dummy;\n    ListNode* cur = &dummy;\n    int x;\n    while (iss >> x) {\n        cur->next = new ListNode(x);\n        cur = cur->next;\n    }\n    ListNode* nh = reverseList(dummy.next);\n    if (!nh) cout << \"EMPTY\";\n    bool first = true;\n    while (nh) {\n        if (!first) cout << \" \";\n        cout << nh->val;\n        first = false;\n        nh = nh->next;\n    }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nclass ListNode {\n  constructor(val = 0, next = null) {\n    this.val = val;\n    this.next = next;\n  }\n}\n\nfunction reverseList(head) {\n  // TODO: Reverse singly linked list and return new head\n  return head;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (!raw || raw === 'EMPTY') {\n  console.log('EMPTY');\n} else {\n  const dummy = new ListNode();\n  let cur = dummy;\n  for (const v of raw.split(/\\s+/).map(Number)) {\n    cur.next = new ListNode(v);\n    cur = cur.next;\n  }\n  let nh = reverseList(dummy.next);\n  const out = [];\n  while (nh) { out.push(nh.val); nh = nh.next; }\n  console.log(out.length ? out.join(' ') : 'EMPTY');\n}\n"
    },
    "testCases": [
      {
        "id": "reverse-linked-list-vals-1",
        "name": "Five Nodes",
        "stdin": "1 2 3 4 5",
        "expectedStdout": "5 4 3 2 1",
        "isHidden": false
      },
      {
        "id": "reverse-linked-list-vals-2",
        "name": "Empty List",
        "stdin": "EMPTY",
        "expectedStdout": "EMPTY",
        "isHidden": false
      },
      {
        "id": "reverse-linked-list-vals-3",
        "name": "Two Nodes",
        "stdin": "10 20",
        "expectedStdout": "20 10",
        "isHidden": true
      }
    ],
    "hints": [
      "Iterate with `prev` and `curr` pointers, redirecting `curr.next = prev`."
    ],
    "acceptanceRate": "76.8%"
  },
  {
    "id": "merge-two-sorted-lists",
    "title": "Merge Two Sorted Lists",
    "slug": "merge-two-sorted-lists",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Linked List",
    "tags": [
      "Linked List",
      "Recursion"
    ],
    "companyTags": [
      "CloudCore",
      "FinScale"
    ],
    "description": "Given two sorted singly linked lists `list1` and `list2`, merge them into one sorted linked list.\n\nInput line 1 contains space-separated values of `list1` (`EMPTY` if empty); line 2 contains `list2` (`EMPTY` if empty). Print the merged list values or `EMPTY`.",
    "constraints": [
      "0 <= list1.length, list2.length <= 50",
      "-100 <= val <= 100"
    ],
    "examples": [
      {
        "input": "1 2 4\n1 3 4",
        "output": "1 1 2 3 4 4"
      },
      {
        "input": "EMPTY\n0",
        "output": "0"
      }
    ],
    "starterTemplates": {
      "python": "# Merge Two Sorted Lists - Read input from stdin\n# Format: line 1 = list1 (or EMPTY), line 2 = list2 (or EMPTY)\nimport sys\n\nclass ListNode:\n    def __init__(self, val=0, nxt=None):\n        self.val = val\n        self.next = nxt\n\ndef merge_two_lists(l1, l2):\n    # TODO: Merge two sorted linked lists and return merged head\n    return l1\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        def build(line):\n            if line.strip() == 'EMPTY' or not line.strip(): return None\n            d = ListNode(); c = d\n            for v in map(int, line.split()): c.next = ListNode(v); c = c.next\n            return d.next\n        h = merge_two_lists(build(lines[0]), build(lines[1]))\n        out = []\n        while h: out.append(str(h.val)); h = h.next\n        print(' '.join(out) if out else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <sstream>\nusing namespace std;\n\nstruct ListNode {\n    int val;\n    ListNode* next;\n    ListNode(int v = 0, ListNode* n = nullptr) : val(v), next(n) {}\n};\n\nListNode* mergeTwoLists(ListNode* l1, ListNode* l2) {\n    // TODO: Merge two sorted linked lists and return merged head\n    return l1;\n}\n\nint main() {\n    string s1, s2;\n    if (!getline(cin, s1) || !getline(cin, s2)) return 0;\n    auto build = [](const string& l) -> ListNode* {\n        if (l.empty() || l == \"EMPTY\") return nullptr;\n        istringstream iss(l);\n        ListNode d; ListNode* c = &d; int x;\n        while (iss >> x) { c->next = new ListNode(x); c = c->next; }\n        return d.next;\n    };\n    ListNode* h = mergeTwoLists(build(s1), build(s2));\n    if (!h) cout << \"EMPTY\";\n    bool first = true;\n    while (h) { if (!first) cout << \" \"; cout << h->val; first = false; h = h->next; }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nclass ListNode {\n  constructor(val = 0, next = null) { this.val = val; this.next = next; }\n}\n\nfunction mergeTwoLists(l1, l2) {\n  // TODO: Merge two sorted linked lists and return merged head\n  return l1;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const build = (l) => {\n    if (!l.trim() || l.trim() === 'EMPTY') return null;\n    const d = new ListNode(); let c = d;\n    for (const v of l.trim().split(/\\s+/).map(Number)) { c.next = new ListNode(v); c = c.next; }\n    return d.next;\n  };\n  let h = mergeTwoLists(build(lines[0]), build(lines[1]));\n  const out = [];\n  while (h) { out.push(h.val); h = h.next; }\n  console.log(out.length ? out.join(' ') : 'EMPTY');\n}\n"
    },
    "testCases": [
      {
        "id": "merge-two-sorted-lists-1",
        "name": "Two Lists",
        "stdin": "1 2 4\n1 3 4",
        "expectedStdout": "1 1 2 3 4 4",
        "isHidden": false
      },
      {
        "id": "merge-two-sorted-lists-2",
        "name": "One Empty",
        "stdin": "EMPTY\n0",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "merge-two-sorted-lists-3",
        "name": "Both Empty",
        "stdin": "EMPTY\nEMPTY",
        "expectedStdout": "EMPTY",
        "isHidden": true
      }
    ],
    "hints": [
      "Attach a dummy head node and repeatedly link the smaller of the two list heads."
    ],
    "acceptanceRate": "64.9%"
  },
  {
    "id": "palindrome-linked-list-vals",
    "title": "Palindrome Linked List",
    "slug": "palindrome-linked-list-vals",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Linked List",
    "tags": [
      "Linked List",
      "Two Pointers"
    ],
    "companyTags": [
      "DataGrid",
      "NexaTech"
    ],
    "description": "Given the node values of a singly linked list as space-separated integers, print `true` if the linked list is a palindrome, or `false` otherwise.",
    "constraints": [
      "1 <= list length <= 10^5",
      "0 <= node.val <= 9"
    ],
    "examples": [
      {
        "input": "1 2 2 1",
        "output": "true"
      },
      {
        "input": "1 2",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Palindrome Linked List - Read input from stdin\n# Format: single line of space-separated node values\nimport sys\n\ndef is_palindrome_list(vals):\n    # TODO: Check if linked list sequence is a palindrome\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print('true' if is_palindrome_list(list(map(int, raw.split()))) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nbool isPalindromeList(const vector<int>& vals) {\n    // TODO: Check if linked list sequence is a palindrome\n    return false;\n}\n\nint main() {\n    vector<int> v;\n    int x;\n    while (cin >> x) v.push_back(x);\n    if (!v.empty()) cout << (isPalindromeList(v) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isPalindromeList(vals) {\n  // TODO: Check if linked list sequence is a palindrome\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(isPalindromeList(raw.split(/\\s+/).map(Number)) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "palindrome-linked-list-vals-1",
        "name": "Even Palindrome",
        "stdin": "1 2 2 1",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "palindrome-linked-list-vals-2",
        "name": "Not Palindrome",
        "stdin": "1 2",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "palindrome-linked-list-vals-3",
        "name": "Odd Palindrome",
        "stdin": "1 3 5 3 1",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Find the midpoint with fast/slow pointers, reverse the second half, and compare both halves."
    ],
    "acceptanceRate": "53.7%"
  },
  {
    "id": "max-depth-binary-tree",
    "title": "Maximum Depth of Binary Tree",
    "slug": "max-depth-binary-tree",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS",
      "BFS"
    ],
    "companyTags": [
      "ApexSystems",
      "CloudCore"
    ],
    "description": "Given a binary tree in level-order format (space-separated node values with `null` for missing children, or `EMPTY` for an empty tree), return its maximum depth (number of nodes along the longest root-to-leaf path).",
    "constraints": [
      "0 <= number of nodes <= 10^4",
      "-100 <= Node.val <= 100"
    ],
    "examples": [
      {
        "input": "3 9 20 null null 15 7",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Maximum Depth of Binary Tree - Read input from stdin\n# Format: level-order tree tokens (integers or null, or EMPTY)\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef max_depth(root):\n    # TODO: Return maximum depth of binary tree\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip() if 'sys' in globals() else __import__('sys').stdin.read().strip()\n    root = build_tree(raw.split())\n    print(max_depth(root))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\n#include <algorithm>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nint maxDepth(TreeNode* root) {\n    // TODO: Return maximum depth of binary tree\n    return 0;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    cout << maxDepth(buildTree(toks)) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction maxDepth(root) {\n  // TODO: Return maximum depth of binary tree\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconst root = buildTree(raw ? raw.split(/\\s+/) : []);\nconsole.log(maxDepth(root));\n"
    },
    "testCases": [
      {
        "id": "max-depth-binary-tree-1",
        "name": "Depth Three",
        "stdin": "3 9 20 null null 15 7",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "max-depth-binary-tree-2",
        "name": "Depth Two",
        "stdin": "1 null 2",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "max-depth-binary-tree-3",
        "name": "Empty Tree",
        "stdin": "EMPTY",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Recursively return `1 + max(depth(left), depth(right))` with base case `0` for `None`."
    ],
    "acceptanceRate": "75.8%"
  },
  {
    "id": "invert-binary-tree-level",
    "title": "Invert Binary Tree",
    "slug": "invert-binary-tree-level",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS",
      "BFS"
    ],
    "companyTags": [
      "ByteWorks",
      "QuantLabs"
    ],
    "description": "Given a binary tree in level-order format (`null` for missing nodes, `EMPTY` if empty), invert (mirror) the tree and print its level-order representation trimmed of trailing `null`s.",
    "constraints": [
      "0 <= number of nodes <= 100",
      "-100 <= Node.val <= 100"
    ],
    "examples": [
      {
        "input": "4 2 7 1 3 6 9",
        "output": "4 7 2 9 6 3 1"
      }
    ],
    "starterTemplates": {
      "python": "# Invert Binary Tree - Read input from stdin\n# Format: level-order tree tokens (integers or null, or EMPTY)\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef invert_tree(root):\n    # TODO: Mirror left and right subtrees recursively and return root\n    return root\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    root = invert_tree(build_tree(raw.split()))\n    if not root:\n        print('EMPTY')\n    else:\n        out, q = [], deque([root])\n        while q:\n            c = q.popleft()\n            if c is None: out.append('null')\n            else:\n                out.append(str(c.val))\n                q.append(c.left); q.append(c.right)\n        while out and out[-1] == 'null': out.pop()\n        print(' '.join(out))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nTreeNode* invertTree(TreeNode* root) {\n    // TODO: Mirror left and right subtrees recursively and return root\n    return root;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    TreeNode* root = invertTree(buildTree(toks));\n    if (!root) { cout << \"EMPTY\\n\"; return 0; }\n    vector<string> out; queue<TreeNode*> q; q.push(root);\n    while (!q.empty()) {\n        TreeNode* c = q.front(); q.pop();\n        if (!c) out.push_back(\"null\");\n        else { out.push_back(to_string(c->val)); q.push(c->left); q.push(c->right); }\n    }\n    while (!out.empty() && out.back() == \"null\") out.pop_back();\n    for (size_t i = 0; i < out.size(); i++) { if (i) cout << \" \"; cout << out[i]; }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction invertTree(root) {\n  // TODO: Mirror left and right subtrees recursively and return root\n  return root;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconst root = invertTree(buildTree(raw ? raw.split(/\\s+/) : []));\nif (!root) console.log('EMPTY');\nelse {\n  const out = [], q = [root];\n  for (let i = 0; i < q.length; i++) {\n    const c = q[i];\n    if (!c) out.push('null');\n    else { out.push(String(c.val)); q.push(c.left, c.right); }\n  }\n  while (out.length && out[out.length - 1] === 'null') out.pop();\n  console.log(out.join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "invert-binary-tree-level-1",
        "name": "Full Tree",
        "stdin": "4 2 7 1 3 6 9",
        "expectedStdout": "4 7 2 9 6 3 1",
        "isHidden": false
      },
      {
        "id": "invert-binary-tree-level-2",
        "name": "Three Nodes",
        "stdin": "2 1 3",
        "expectedStdout": "2 3 1",
        "isHidden": false
      },
      {
        "id": "invert-binary-tree-level-3",
        "name": "Asymmetric",
        "stdin": "1 2",
        "expectedStdout": "1 null 2",
        "isHidden": true
      }
    ],
    "hints": [
      "Swap each node's `left` and `right` children recursively (or via BFS)."
    ],
    "acceptanceRate": "77.4%"
  },
  {
    "id": "same-binary-tree-check",
    "title": "Same Binary Tree",
    "slug": "same-binary-tree-check",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS"
    ],
    "companyTags": [
      "NexaTech",
      "FinScale"
    ],
    "description": "Given two binary trees `p` and `q` in level-order format (`EMPTY` if empty), print `true` if they are structurally identical with matching node values, or `false` otherwise.\n\nInput line 1 describes `p`; line 2 describes `q`.",
    "constraints": [
      "0 <= number of nodes <= 100",
      "-10^4 <= Node.val <= 10^4"
    ],
    "examples": [
      {
        "input": "1 2 3\n1 2 3",
        "output": "true"
      },
      {
        "input": "1 2\n1 null 2",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Same Binary Tree - Read input from stdin\n# Format: line 1 = level-order tree p, line 2 = level-order tree q\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef is_same_tree(p, q):\n    # TODO: Return True if trees p and q are identical\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        p = build_tree(lines[0].split())\n        q = build_tree(lines[1].split())\n        print('true' if is_same_tree(p, q) else 'false')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nbool isSameTree(TreeNode* p, TreeNode* q) {\n    // TODO: Return true if trees p and q are identical\n    return false;\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    auto splitToks = [](const string& l) {\n        vector<string> v; istringstream iss(l); string t;\n        while (iss >> t) v.push_back(t);\n        return v;\n    };\n    cout << (isSameTree(buildTree(splitToks(l1)), buildTree(splitToks(l2))) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction isSameTree(p, q) {\n  // TODO: Return true if trees p and q are identical\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(isSameTree(buildTree(lines[0].trim().split(/\\s+/)), buildTree(lines[1].trim().split(/\\s+/))) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "same-binary-tree-check-1",
        "name": "Identical",
        "stdin": "1 2 3\n1 2 3",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "same-binary-tree-check-2",
        "name": "Mirrored",
        "stdin": "1 2\n1 null 2",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "same-binary-tree-check-3",
        "name": "Both Empty",
        "stdin": "EMPTY\nEMPTY",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Compare root values and recursively check `(p.left, q.left)` and `(p.right, q.right)`."
    ],
    "acceptanceRate": "62.8%"
  },
  {
    "id": "symmetric-binary-tree",
    "title": "Symmetric Binary Tree",
    "slug": "symmetric-binary-tree",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS",
      "BFS"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid"
    ],
    "description": "Given a binary tree in level-order format, check whether it is a mirror of itself around its center.\n\nPrint `true` or `false`.",
    "constraints": [
      "1 <= number of nodes <= 1000",
      "-100 <= Node.val <= 100"
    ],
    "examples": [
      {
        "input": "1 2 2 3 4 4 3",
        "output": "true"
      },
      {
        "input": "1 2 2 null 3 null 3",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Symmetric Binary Tree - Read input from stdin\n# Format: level-order tree tokens\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef is_symmetric(root):\n    # TODO: Return True if tree is symmetric around its center\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    print('true' if is_symmetric(build_tree(raw.split())) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nbool isSymmetric(TreeNode* root) {\n    // TODO: Return true if tree is symmetric around its center\n    return false;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    cout << (isSymmetric(buildTree(toks)) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction isSymmetric(root) {\n  // TODO: Return true if tree is symmetric around its center\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconsole.log(isSymmetric(buildTree(raw ? raw.split(/\\s+/) : [])) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "symmetric-binary-tree-1",
        "name": "Symmetric",
        "stdin": "1 2 2 3 4 4 3",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "symmetric-binary-tree-2",
        "name": "Asymmetric",
        "stdin": "1 2 2 null 3 null 3",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "symmetric-binary-tree-3",
        "name": "Single Node",
        "stdin": "7",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Check whether `left` and `right` subtrees are mirror images of each other (`isMirror(a.left, b.right)` and `isMirror(a.right, b.left)`)."
    ],
    "acceptanceRate": "57.2%"
  },
  {
    "id": "diameter-binary-tree",
    "title": "Diameter of Binary Tree",
    "slug": "diameter-binary-tree",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks"
    ],
    "description": "Given a binary tree in level-order format, return the length of its diameter — the number of edges on the longest path between any two nodes in the tree.",
    "constraints": [
      "1 <= number of nodes <= 10^4",
      "-100 <= Node.val <= 100"
    ],
    "examples": [
      {
        "input": "1 2 3 4 5",
        "output": "3",
        "explanation": "Longest path [4,2,1,3] or [5,2,1,3] has 3 edges."
      }
    ],
    "starterTemplates": {
      "python": "# Diameter of Binary Tree - Read input from stdin\n# Format: level-order tree tokens\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef diameter_of_binary_tree(root):\n    # TODO: Compute longest path in edges between any two nodes\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    print(diameter_of_binary_tree(build_tree(raw.split())))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\n#include <algorithm>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nint diameterOfBinaryTree(TreeNode* root) {\n    // TODO: Compute longest path in edges between any two nodes\n    return 0;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    cout << diameterOfBinaryTree(buildTree(toks)) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction diameterOfBinaryTree(root) {\n  // TODO: Compute longest path in edges between any two nodes\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconsole.log(diameterOfBinaryTree(buildTree(raw ? raw.split(/\\s+/) : [])));\n"
    },
    "testCases": [
      {
        "id": "diameter-binary-tree-1",
        "name": "Five Nodes",
        "stdin": "1 2 3 4 5",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "diameter-binary-tree-2",
        "name": "Two Nodes",
        "stdin": "1 2",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "diameter-binary-tree-3",
        "name": "Single Node",
        "stdin": "1",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "At each node, compute `left_height + right_height` as a candidate diameter while returning `1 + max(left_height, right_height)`."
    ],
    "acceptanceRate": "61.0%"
  },
  {
    "id": "balanced-binary-tree-check",
    "title": "Balanced Binary Tree",
    "slug": "balanced-binary-tree-check",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore"
    ],
    "description": "Given a binary tree in level-order format (`EMPTY` if empty), determine if it is height-balanced — the left and right subtrees of every node differ in height by no more than `1`.\n\nPrint `true` or `false`.",
    "constraints": [
      "0 <= number of nodes <= 5000",
      "-10^4 <= Node.val <= 10^4"
    ],
    "examples": [
      {
        "input": "3 9 20 null null 15 7",
        "output": "true"
      },
      {
        "input": "1 2 2 3 3 null null 4 4",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Balanced Binary Tree - Read input from stdin\n# Format: level-order tree tokens (or EMPTY)\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef is_balanced(root):\n    # TODO: Return True if tree is height-balanced\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    print('true' if is_balanced(build_tree(raw.split())) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\n#include <algorithm>\n#include <cmath>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nbool isBalanced(TreeNode* root) {\n    // TODO: Return true if tree is height-balanced\n    return false;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    cout << (isBalanced(buildTree(toks)) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction isBalanced(root) {\n  // TODO: Return true if tree is height-balanced\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconsole.log(isBalanced(buildTree(raw ? raw.split(/\\s+/) : [])) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "balanced-binary-tree-check-1",
        "name": "Balanced",
        "stdin": "3 9 20 null null 15 7",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "balanced-binary-tree-check-2",
        "name": "Unbalanced",
        "stdin": "1 2 2 3 3 null null 4 4",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "balanced-binary-tree-check-3",
        "name": "Empty",
        "stdin": "EMPTY",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Return `-1` from a bottom-up DFS height function as soon as any subtree is unbalanced."
    ],
    "acceptanceRate": "52.9%"
  },
  {
    "id": "flood-fill-grid",
    "title": "Flood Fill Image",
    "slug": "flood-fill-grid",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Graphs",
    "tags": [
      "Array",
      "Matrix",
      "BFS",
      "DFS"
    ],
    "companyTags": [
      "DataGrid",
      "NexaTech"
    ],
    "description": "Given an `R x C` integer `image` grid, a starting pixel `(sr, sc)`, and a `newColor`, perform a 4-directional flood fill starting from `(sr, sc)` replacing all connected pixels matching the initial color with `newColor`.\n\nInput starts with `R C sr sc newColor`, followed by `R` rows of `C` integers. Print the modified matrix row by row.",
    "constraints": [
      "1 <= R, C <= 50",
      "0 <= image[i][j], newColor < 65536"
    ],
    "examples": [
      {
        "input": "3 3 1 1 2\n1 1 1\n1 1 0\n1 0 1",
        "output": "2 2 2\n2 2 0\n2 0 1"
      }
    ],
    "starterTemplates": {
      "python": "# Flood Fill Image - Read input from stdin\n# Format: R C sr sc newColor followed by R rows of C integers\nimport sys\n\ndef flood_fill(image, sr, sc, color):\n    # TODO: 4-directional flood fill from (sr, sc)\n    return image\n\nif __name__ == '__main__':\n    data = list(map(int, sys.stdin.read().split()))\n    if len(data) >= 5:\n        r, c, sr, sc, col = data[:5]\n        img = [data[5 + i * c : 5 + (i + 1) * c] for i in range(r)]\n        for row in flood_fill(img, sr, sc, col):\n            print(' '.join(map(str, row)))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<vector<int>> floodFill(vector<vector<int>> img, int sr, int sc, int color) {\n    // TODO: 4-directional flood fill from (sr, sc)\n    return img;\n}\n\nint main() {\n    int r, c, sr, sc, col;\n    if (!(cin >> r >> c >> sr >> sc >> col)) return 0;\n    vector<vector<int>> img(r, vector<int>(c));\n    for (int i = 0; i < r; i++)\n        for (int j = 0; j < c; j++) cin >> img[i][j];\n    for (const auto& row : floodFill(img, sr, sc, col)) {\n        for (int j = 0; j < c; j++) { if (j) cout << \" \"; cout << row[j]; }\n        cout << \"\\n\";\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction floodFill(image, sr, sc, color) {\n  // TODO: 4-directional flood fill from (sr, sc)\n  return image;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 5) {\n  const [r, c, sr, sc, col] = d;\n  const img = [];\n  for (let i = 0; i < r; i++) img.push(d.slice(5 + i * c, 5 + (i + 1) * c));\n  for (const row of floodFill(img, sr, sc, col)) console.log(row.join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "flood-fill-grid-1",
        "name": "Center Fill",
        "stdin": "3 3 1 1 2\n1 1 1\n1 1 0\n1 0 1",
        "expectedStdout": "2 2 2\n2 2 0\n2 0 1",
        "isHidden": false
      },
      {
        "id": "flood-fill-grid-2",
        "name": "Same Color",
        "stdin": "2 3 0 0 0\n0 0 0\n0 0 0",
        "expectedStdout": "0 0 0\n0 0 0",
        "isHidden": false
      },
      {
        "id": "flood-fill-grid-3",
        "name": "Isolated Cell",
        "stdin": "2 2 0 0 5\n1 2\n2 1",
        "expectedStdout": "5 2\n2 1",
        "isHidden": true
      }
    ],
    "hints": [
      "If `image[sr][sc] == newColor`, return immediately to avoid infinite loops; otherwise run BFS or DFS."
    ],
    "acceptanceRate": "64.8%"
  },
  {
    "id": "remove-nth-from-end",
    "title": "Remove Nth Node From End of List",
    "slug": "remove-nth-from-end",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Linked List",
    "tags": [
      "Linked List",
      "Two Pointers"
    ],
    "companyTags": [
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given a singly linked list's node values and an integer `n`, remove the `n`-th node from the end of the list in a single pass and print the resulting list (or `EMPTY` if the list becomes empty).\n\nInput line 1 contains space-separated values; line 2 contains `n`.",
    "constraints": [
      "1 <= list length <= 30",
      "1 <= n <= list length"
    ],
    "examples": [
      {
        "input": "1 2 3 4 5\n2",
        "output": "1 2 3 5"
      },
      {
        "input": "1\n1",
        "output": "EMPTY"
      }
    ],
    "starterTemplates": {
      "python": "# Remove Nth Node From End of List - Read input from stdin\n# Format: line 1 = node values, line 2 = integer n\nimport sys\n\nclass ListNode:\n    def __init__(self, val=0, nxt=None):\n        self.val = val\n        self.next = nxt\n\ndef remove_nth_from_end(head, n):\n    # TODO: Remove nth node from end in one pass\n    return head\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        d = ListNode(); c = d\n        for v in map(int, lines[0].split()): c.next = ListNode(v); c = c.next\n        h = remove_nth_from_end(d.next, int(lines[1]))\n        out = []\n        while h: out.append(str(h.val)); h = h.next\n        print(' '.join(out) if out else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\nusing namespace std;\n\nstruct ListNode { int val; ListNode* next; ListNode(int v=0, ListNode* n=nullptr): val(v), next(n) {} };\n\nListNode* removeNthFromEnd(ListNode* head, int n) {\n    // TODO: Remove nth node from end in one pass\n    return head;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    ListNode d; ListNode* c = &d; int x;\n    while (iss >> x) { c->next = new ListNode(x); c = c->next; }\n    int n;\n    if (cin >> n) {\n        ListNode* h = removeNthFromEnd(d.next, n);\n        if (!h) cout << \"EMPTY\";\n        bool first = true;\n        while (h) { if (!first) cout << \" \"; cout << h->val; first = false; h = h->next; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nclass ListNode { constructor(val = 0, next = null) { this.val = val; this.next = next; } }\n\nfunction removeNthFromEnd(head, n) {\n  // TODO: Remove nth node from end in one pass\n  return head;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const d = new ListNode(); let c = d;\n  for (const v of lines[0].trim().split(/\\s+/).map(Number)) { c.next = new ListNode(v); c = c.next; }\n  let h = removeNthFromEnd(d.next, Number(lines[1].trim()));\n  const out = [];\n  while (h) { out.push(h.val); h = h.next; }\n  console.log(out.length ? out.join(' ') : 'EMPTY');\n}\n"
    },
    "testCases": [
      {
        "id": "remove-nth-from-end-1",
        "name": "Remove Second Last",
        "stdin": "1 2 3 4 5\n2",
        "expectedStdout": "1 2 3 5",
        "isHidden": false
      },
      {
        "id": "remove-nth-from-end-2",
        "name": "Single Node",
        "stdin": "1\n1",
        "expectedStdout": "EMPTY",
        "isHidden": false
      },
      {
        "id": "remove-nth-from-end-3",
        "name": "Remove Head",
        "stdin": "10 20 30\n3",
        "expectedStdout": "20 30",
        "isHidden": true
      }
    ],
    "hints": [
      "Advance `fast` pointer `n` steps ahead of `slow` starting from a dummy node, then advance both until `fast.next` is null."
    ],
    "acceptanceRate": "46.4%"
  },
  {
    "id": "reorder-linked-list",
    "title": "Reorder Linked List",
    "slug": "reorder-linked-list",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Linked List",
    "tags": [
      "Linked List",
      "Two Pointers",
      "Stack"
    ],
    "companyTags": [
      "ApexSystems",
      "QuantLabs"
    ],
    "description": "Given a singly linked list `L0 -> L1 -> ... -> Ln`, reorder it in-place to `L0 -> Ln -> L1 -> Ln-1 -> L2 -> Ln-2 -> ...` and print the resulting space-separated node values.",
    "constraints": [
      "1 <= list length <= 5 * 10^4",
      "1 <= node.val <= 1000"
    ],
    "examples": [
      {
        "input": "1 2 3 4",
        "output": "1 4 2 3"
      },
      {
        "input": "1 2 3 4 5",
        "output": "1 5 2 4 3"
      }
    ],
    "starterTemplates": {
      "python": "# Reorder Linked List - Read input from stdin\n# Format: single line of space-separated node values\nimport sys\n\ndef reorder_list(vals):\n    # TODO: Reorder list as L0, Ln, L1, Ln-1, ...\n    return vals\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(' '.join(map(str, reorder_list(list(map(int, raw.split()))))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> reorderList(const vector<int>& vals) {\n    // TODO: Reorder list as L0, Ln, L1, Ln-1, ...\n    return vals;\n}\n\nint main() {\n    vector<int> v; int x;\n    while (cin >> x) v.push_back(x);\n    auto res = reorderList(v);\n    for (size_t i = 0; i < res.size(); i++) { if (i) cout << \" \"; cout << res[i]; }\n    cout << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction reorderList(vals) {\n  // TODO: Reorder list as L0, Ln, L1, Ln-1, ...\n  return vals;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(reorderList(raw.split(/\\s+/).map(Number)).join(' '));\n"
    },
    "testCases": [
      {
        "id": "reorder-linked-list-1",
        "name": "Even Length",
        "stdin": "1 2 3 4",
        "expectedStdout": "1 4 2 3",
        "isHidden": false
      },
      {
        "id": "reorder-linked-list-2",
        "name": "Odd Length",
        "stdin": "1 2 3 4 5",
        "expectedStdout": "1 5 2 4 3",
        "isHidden": false
      },
      {
        "id": "reorder-linked-list-3",
        "name": "Single Node",
        "stdin": "7",
        "expectedStdout": "7",
        "isHidden": true
      }
    ],
    "hints": [
      "Find the middle node, reverse the second half, and merge the two halves alternately."
    ],
    "acceptanceRate": "59.8%"
  },
  {
    "id": "binary-tree-level-order",
    "title": "Binary Tree Level Order Traversal",
    "slug": "binary-tree-level-order",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "BFS"
    ],
    "companyTags": [
      "CloudCore",
      "FinScale",
      "ByteWorks"
    ],
    "description": "Given a binary tree in level-order format (`EMPTY` if empty), return its level-order traversal by printing each depth level on its own line as space-separated node values (or `EMPTY` if empty).",
    "constraints": [
      "0 <= number of nodes <= 2000",
      "-1000 <= Node.val <= 1000"
    ],
    "examples": [
      {
        "input": "3 9 20 null null 15 7",
        "output": "3\n9 20\n15 7"
      }
    ],
    "starterTemplates": {
      "python": "# Binary Tree Level Order Traversal - Read input from stdin\n# Format: level-order tree tokens (or EMPTY)\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef level_order(root):\n    # TODO: Return list of levels (each level is a list of ints)\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    lvls = level_order(build_tree(raw.split()))\n    print('\\n'.join(' '.join(map(str, l)) for l in lvls) if lvls else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nvector<vector<int>> levelOrder(TreeNode* root) {\n    // TODO: Return levels of node values\n    return {};\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    auto lvls = levelOrder(buildTree(toks));\n    if (lvls.empty()) cout << \"EMPTY\\n\";\n    else for (const auto& l : lvls) {\n        for (size_t i = 0; i < l.size(); i++) { if (i) cout << \" \"; cout << l[i]; }\n        cout << \"\\n\";\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction levelOrder(root) {\n  // TODO: Return array of levels\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconst lvls = levelOrder(buildTree(raw ? raw.split(/\\s+/) : []));\nconsole.log(lvls.length ? lvls.map((l) => l.join(' ')).join('\\n') : 'EMPTY');\n"
    },
    "testCases": [
      {
        "id": "binary-tree-level-order-1",
        "name": "Three Levels",
        "stdin": "3 9 20 null null 15 7",
        "expectedStdout": "3\n9 20\n15 7",
        "isHidden": false
      },
      {
        "id": "binary-tree-level-order-2",
        "name": "Single Node",
        "stdin": "1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "binary-tree-level-order-3",
        "name": "Empty Tree",
        "stdin": "EMPTY",
        "expectedStdout": "EMPTY",
        "isHidden": true
      }
    ],
    "hints": [
      "Run BFS using a queue, processing `len(queue)` nodes per level."
    ],
    "acceptanceRate": "68.2%"
  },
  {
    "id": "validate-bst-level-order",
    "title": "Validate Binary Search Tree",
    "slug": "validate-bst-level-order",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trees",
    "tags": [
      "Tree",
      "BST",
      "DFS"
    ],
    "companyTags": [
      "DataGrid",
      "QuantLabs"
    ],
    "description": "Given a binary tree in level-order format, determine if it is a valid Binary Search Tree (BST): every left descendant is strictly smaller than the node, and every right descendant is strictly greater.\n\nPrint `true` or `false`.",
    "constraints": [
      "1 <= number of nodes <= 10^4",
      "-2^31 <= Node.val <= 2^31 - 1"
    ],
    "examples": [
      {
        "input": "2 1 3",
        "output": "true"
      },
      {
        "input": "5 1 4 null null 3 6",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Validate Binary Search Tree - Read input from stdin\n# Format: level-order tree tokens\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef is_valid_bst(root):\n    # TODO: Validate BST bounds recursively\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    print('true' if is_valid_bst(build_tree(raw.split())) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\n#include <climits>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nbool isValidBST(TreeNode* root) {\n    // TODO: Validate BST bounds recursively (use long long bounds)\n    return false;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    cout << (isValidBST(buildTree(toks)) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction isValidBST(root) {\n  // TODO: Validate BST bounds recursively\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconsole.log(isValidBST(buildTree(raw ? raw.split(/\\s+/) : [])) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "validate-bst-level-order-1",
        "name": "Valid BST",
        "stdin": "2 1 3",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "validate-bst-level-order-2",
        "name": "Invalid Right Child",
        "stdin": "5 1 4 null null 3 6",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "validate-bst-level-order-3",
        "name": "Invalid Grandchild",
        "stdin": "5 4 6 null null 3 7",
        "expectedStdout": "false",
        "isHidden": true
      }
    ],
    "hints": [
      "Pass valid `(min_bound, max_bound)` intervals down during DFS."
    ],
    "acceptanceRate": "33.5%"
  },
  {
    "id": "kth-smallest-bst",
    "title": "Kth Smallest Element in a BST",
    "slug": "kth-smallest-bst",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trees",
    "tags": [
      "Tree",
      "BST",
      "DFS"
    ],
    "companyTags": [
      "NexaTech",
      "ApexSystems"
    ],
    "description": "Given a Binary Search Tree in level-order format and an integer `k` (1-indexed), return the `k`-th smallest value in the BST.\n\nInput line 1 contains the level-order tree tokens; line 2 contains `k`.",
    "constraints": [
      "1 <= k <= number of nodes <= 10^4",
      "0 <= Node.val <= 10^4"
    ],
    "examples": [
      {
        "input": "3 1 4 null 2\n1",
        "output": "1"
      },
      {
        "input": "5 3 6 2 4 null null 1\n3",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Kth Smallest Element in a BST - Read input from stdin\n# Format: line 1 = level-order BST, line 2 = integer k\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef kth_smallest(root, k):\n    # TODO: Return kth smallest value via inorder traversal\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(kth_smallest(build_tree(lines[0].split()), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nint kthSmallest(TreeNode* root, int k) {\n    // TODO: Return kth smallest value via inorder traversal\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<string> toks; string t;\n    while (iss >> t) toks.push_back(t);\n    int k;\n    if (cin >> k) cout << kthSmallest(buildTree(toks), k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction kthSmallest(root, k) {\n  // TODO: Return kth smallest value via inorder traversal\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(kthSmallest(buildTree(lines[0].trim().split(/\\s+/)), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "kth-smallest-bst-1",
        "name": "First Smallest",
        "stdin": "3 1 4 null 2\n1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "kth-smallest-bst-2",
        "name": "Third Smallest",
        "stdin": "5 3 6 2 4 null null 1\n3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "kth-smallest-bst-3",
        "name": "Largest Element",
        "stdin": "4 2 6 1 3 5 7\n7",
        "expectedStdout": "7",
        "isHidden": true
      }
    ],
    "hints": [
      "Inorder traversal of a BST visits nodes in strictly ascending order."
    ],
    "acceptanceRate": "73.4%"
  },
  {
    "id": "lowest-common-ancestor-bst",
    "title": "Lowest Common Ancestor of a BST",
    "slug": "lowest-common-ancestor-bst",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trees",
    "tags": [
      "Tree",
      "BST",
      "DFS"
    ],
    "companyTags": [
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given a Binary Search Tree in level-order format and two distinct node values `p` and `q` present in the tree, return the value of their lowest common ancestor (LCA).\n\nInput line 1 contains the level-order tree tokens; line 2 contains `p q`.",
    "constraints": [
      "2 <= number of nodes <= 10^5",
      "All node values are unique."
    ],
    "examples": [
      {
        "input": "6 2 8 0 4 7 9 null null 3 5\n2 8",
        "output": "6"
      }
    ],
    "starterTemplates": {
      "python": "# Lowest Common Ancestor of a BST - Read input from stdin\n# Format: line 1 = level-order BST, line 2 = p q\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef lowest_common_ancestor(root, p, q):\n    # TODO: Find LCA value in BST\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        p, q = map(int, lines[1].split())\n        print(lowest_common_ancestor(build_tree(lines[0].split()), p, q))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nint lowestCommonAncestor(TreeNode* root, int p, int q) {\n    // TODO: Find LCA value in BST\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<string> toks; string t;\n    while (iss >> t) toks.push_back(t);\n    int p, q;\n    if (cin >> p >> q) cout << lowestCommonAncestor(buildTree(toks), p, q) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction lowestCommonAncestor(root, p, q) {\n  // TODO: Find LCA value in BST\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const [p, q] = lines[1].trim().split(/\\s+/).map(Number);\n  console.log(lowestCommonAncestor(buildTree(lines[0].trim().split(/\\s+/)), p, q));\n}\n"
    },
    "testCases": [
      {
        "id": "lowest-common-ancestor-bst-1",
        "name": "Root Split",
        "stdin": "6 2 8 0 4 7 9 null null 3 5\n2 8",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "lowest-common-ancestor-bst-2",
        "name": "Ancestor Is P",
        "stdin": "6 2 8 0 4 7 9 null null 3 5\n2 4",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "lowest-common-ancestor-bst-3",
        "name": "Deep Split",
        "stdin": "6 2 8 0 4 7 9 null null 3 5\n3 5",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Walk from root: if both `p, q < node.val` go left; if both `> node.val` go right; otherwise `node` is the split point (LCA)."
    ],
    "acceptanceRate": "66.0%"
  },
  {
    "id": "lowest-common-ancestor-bt",
    "title": "Lowest Common Ancestor of a Binary Tree",
    "slug": "lowest-common-ancestor-bt",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS"
    ],
    "companyTags": [
      "FinScale",
      "ApexSystems"
    ],
    "description": "Given a general binary tree (not necessarily a BST) in level-order format and two distinct node values `p` and `q` present in the tree, find the value of their lowest common ancestor (LCA).\n\nInput line 1 contains the level-order tree tokens; line 2 contains `p q`.",
    "constraints": [
      "2 <= number of nodes <= 10^5",
      "All node values are unique."
    ],
    "examples": [
      {
        "input": "3 5 1 6 2 0 8 null null 7 4\n5 1",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Lowest Common Ancestor of a Binary Tree - Read input from stdin\n# Format: line 1 = level-order binary tree, line 2 = p q\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef lowest_common_ancestor_bt(root, p, q):\n    # TODO: Find LCA value in general binary tree\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        p, q = map(int, lines[1].split())\n        print(lowest_common_ancestor_bt(build_tree(lines[0].split()), p, q))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nint lowestCommonAncestorBT(TreeNode* root, int p, int q) {\n    // TODO: Find LCA value in general binary tree\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<string> toks; string t;\n    while (iss >> t) toks.push_back(t);\n    int p, q;\n    if (cin >> p >> q) cout << lowestCommonAncestorBT(buildTree(toks), p, q) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction lowestCommonAncestorBT(root, p, q) {\n  // TODO: Find LCA value in general binary tree\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const [p, q] = lines[1].trim().split(/\\s+/).map(Number);\n  console.log(lowestCommonAncestorBT(buildTree(lines[0].trim().split(/\\s+/)), p, q));\n}\n"
    },
    "testCases": [
      {
        "id": "lowest-common-ancestor-bt-1",
        "name": "Root LCA",
        "stdin": "3 5 1 6 2 0 8 null null 7 4\n5 1",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "lowest-common-ancestor-bt-2",
        "name": "Direct Ancestor",
        "stdin": "3 5 1 6 2 0 8 null null 7 4\n5 4",
        "expectedStdout": "5",
        "isHidden": false
      },
      {
        "id": "lowest-common-ancestor-bt-3",
        "name": "Leaves",
        "stdin": "3 5 1 6 2 0 8 null null 7 4\n6 4",
        "expectedStdout": "5",
        "isHidden": true
      }
    ],
    "hints": [
      "Recurse left and right: if a node equals `p` or `q`, or both subtrees return non-null, that node is the LCA."
    ],
    "acceptanceRate": "63.9%"
  },
  {
    "id": "right-side-view-tree",
    "title": "Binary Tree Right Side View",
    "slug": "right-side-view-tree",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "BFS",
      "DFS"
    ],
    "companyTags": [
      "DataGrid",
      "CloudCore"
    ],
    "description": "Given a binary tree in level-order format (`EMPTY` if empty), imagine standing on its right side and print the values of the nodes visible from top to bottom as space-separated integers (or `EMPTY`).",
    "constraints": [
      "0 <= number of nodes <= 100",
      "-100 <= Node.val <= 100"
    ],
    "examples": [
      {
        "input": "1 2 3 null 5 null 4",
        "output": "1 3 4"
      }
    ],
    "starterTemplates": {
      "python": "# Binary Tree Right Side View - Read input from stdin\n# Format: level-order tree tokens (or EMPTY)\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef right_side_view(root):\n    # TODO: Return list of rightmost values at each depth\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    res = right_side_view(build_tree(raw.split()))\n    print(' '.join(map(str, res)) if res else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nvector<int> rightSideView(TreeNode* root) {\n    // TODO: Return rightmost values at each depth\n    return {};\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    auto res = rightSideView(buildTree(toks));\n    if (res.empty()) cout << \"EMPTY\\n\";\n    else {\n        for (size_t i = 0; i < res.size(); i++) { if (i) cout << \" \"; cout << res[i]; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction rightSideView(root) {\n  // TODO: Return array of rightmost values at each depth\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconst res = rightSideView(buildTree(raw ? raw.split(/\\s+/) : []));\nconsole.log(res.length ? res.join(' ') : 'EMPTY');\n"
    },
    "testCases": [
      {
        "id": "right-side-view-tree-1",
        "name": "Right View",
        "stdin": "1 2 3 null 5 null 4",
        "expectedStdout": "1 3 4",
        "isHidden": false
      },
      {
        "id": "right-side-view-tree-2",
        "name": "Left Deep",
        "stdin": "1 2 null 4",
        "expectedStdout": "1 2 4",
        "isHidden": false
      },
      {
        "id": "right-side-view-tree-3",
        "name": "Empty",
        "stdin": "EMPTY",
        "expectedStdout": "EMPTY",
        "isHidden": true
      }
    ],
    "hints": [
      "Take the last node of each BFS depth level."
    ],
    "acceptanceRate": "64.1%"
  },
  {
    "id": "number-of-islands-grid",
    "title": "Number of Islands",
    "slug": "number-of-islands-grid",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Array",
      "Matrix",
      "BFS",
      "DFS"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given an `R x C` grid map of `'1'`s (land) and `'0'`s (water), count the number of islands (connected horizontally or vertically).\n\nInput starts with `R C`, followed by `R` lines each containing a binary string of length `C`.",
    "constraints": [
      "1 <= R, C <= 300",
      "Each character is '0' or '1'."
    ],
    "examples": [
      {
        "input": "4 5\n11110\n11010\n11000\n00000",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Number of Islands - Read input from stdin\n# Format: R C followed by R binary strings\nimport sys\n\ndef num_islands(grid):\n    # TODO: Count connected components of '1's\n    return 0\n\nif __name__ == '__main__':\n    tokens = sys.stdin.read().split()\n    if len(tokens) >= 2:\n        r = int(tokens[0])\n        grid = [list(row) for row in tokens[2:2 + r]]\n        print(num_islands(grid))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nint numIslands(vector<string>& grid) {\n    // TODO: Count connected components of '1's\n    return 0;\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<string> grid(r);\n    for (int i = 0; i < r; i++) cin >> grid[i];\n    cout << numIslands(grid) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction numIslands(grid) {\n  // TODO: Count connected components of '1's\n  return 0;\n}\n\nconst toks = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean);\nif (toks.length >= 2) {\n  const r = Number(toks[0]);\n  const grid = toks.slice(2, 2 + r).map((s) => s.split(''));\n  console.log(numIslands(grid));\n}\n"
    },
    "testCases": [
      {
        "id": "number-of-islands-grid-1",
        "name": "One Island",
        "stdin": "4 5\n11110\n11010\n11000\n00000",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "number-of-islands-grid-2",
        "name": "Three Islands",
        "stdin": "4 5\n11000\n11000\n00100\n00011",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "number-of-islands-grid-3",
        "name": "No Land",
        "stdin": "2 2\n00\n00",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Whenever you encounter a `'1'`, increment the count and flood-fill its entire connected component to `'0'`."
    ],
    "acceptanceRate": "60.5%"
  },
  {
    "id": "max-area-of-island",
    "title": "Max Area of Island",
    "slug": "max-area-of-island",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Array",
      "Matrix",
      "BFS",
      "DFS"
    ],
    "companyTags": [
      "QuantLabs",
      "NexaTech"
    ],
    "description": "Given an `R x C` binary matrix `grid` of `0`s and `1`s, return the maximum area of an island (4-directionally connected `1`s), or `0` if there is no island.\n\nInput starts with `R C`, followed by `R` rows of `C` space-separated `0`/`1` integers.",
    "constraints": [
      "1 <= R, C <= 50",
      "grid[i][j] is 0 or 1."
    ],
    "examples": [
      {
        "input": "3 4\n0 1 1 0\n0 1 0 0\n1 0 1 1",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Max Area of Island - Read input from stdin\n# Format: R C followed by R rows of C integers (0 or 1)\nimport sys\n\ndef max_area_of_island(grid):\n    # TODO: Return maximum connected component size of 1s\n    return 0\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        r, c = d[0], d[1]\n        grid = [d[2 + i * c : 2 + (i + 1) * c] for i in range(r)]\n        print(max_area_of_island(grid))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint maxAreaOfIsland(vector<vector<int>>& grid) {\n    // TODO: Return maximum connected component size of 1s\n    return 0;\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<vector<int>> grid(r, vector<int>(c));\n    for (int i = 0; i < r; i++)\n        for (int j = 0; j < c; j++) cin >> grid[i][j];\n    cout << maxAreaOfIsland(grid) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction maxAreaOfIsland(grid) {\n  // TODO: Return maximum connected component size of 1s\n  return 0;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [r, c] = d;\n  const grid = [];\n  for (let i = 0; i < r; i++) grid.push(d.slice(2 + i * c, 2 + (i + 1) * c));\n  console.log(maxAreaOfIsland(grid));\n}\n"
    },
    "testCases": [
      {
        "id": "max-area-of-island-1",
        "name": "Area Three",
        "stdin": "3 4\n0 1 1 0\n0 1 0 0\n1 0 1 1",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "max-area-of-island-2",
        "name": "No Island",
        "stdin": "2 2\n0 0\n0 0",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "max-area-of-island-3",
        "name": "Full Grid",
        "stdin": "2 3\n1 1 1\n1 1 1",
        "expectedStdout": "6",
        "isHidden": true
      }
    ],
    "hints": [
      "Run BFS/DFS on each unvisited `1` cell to compute component size and track the maximum."
    ],
    "acceptanceRate": "72.6%"
  },
  {
    "id": "rotting-oranges-bfs",
    "title": "Rotting Oranges",
    "slug": "rotting-oranges-bfs",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Array",
      "Matrix",
      "BFS"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore"
    ],
    "description": "In an `R x C` grid, `0` = empty cell, `1` = fresh orange, `2` = rotten orange. Every minute, any fresh orange adjacent (4-directionally) to a rotten orange becomes rotten.\n\nReturn the minimum number of minutes until no fresh orange remains, or `-1` if impossible.\n\nInput starts with `R C`, followed by `R` rows of `C` integers.",
    "constraints": [
      "1 <= R, C <= 10",
      "grid[i][j] is 0, 1, or 2."
    ],
    "examples": [
      {
        "input": "3 3\n2 1 1\n1 1 0\n0 1 1",
        "output": "4"
      }
    ],
    "starterTemplates": {
      "python": "# Rotting Oranges - Read input from stdin\n# Format: R C followed by R rows of C integers in {0,1,2}\nimport sys\n\ndef oranges_rotting(grid):\n    # TODO: Multi-source BFS to compute minutes until all fresh oranges rot\n    return -1\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        r, c = d[0], d[1]\n        grid = [d[2 + i * c : 2 + (i + 1) * c] for i in range(r)]\n        print(oranges_rotting(grid))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nint orangesRotting(vector<vector<int>>& grid) {\n    // TODO: Multi-source BFS to compute minutes until all fresh oranges rot\n    return -1;\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<vector<int>> grid(r, vector<int>(c));\n    for (int i = 0; i < r; i++)\n        for (int j = 0; j < c; j++) cin >> grid[i][j];\n    cout << orangesRotting(grid) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction orangesRotting(grid) {\n  // TODO: Multi-source BFS to compute minutes until all fresh oranges rot\n  return -1;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [r, c] = d;\n  const grid = [];\n  for (let i = 0; i < r; i++) grid.push(d.slice(2 + i * c, 2 + (i + 1) * c));\n  console.log(orangesRotting(grid));\n}\n"
    },
    "testCases": [
      {
        "id": "rotting-oranges-bfs-1",
        "name": "Four Minutes",
        "stdin": "3 3\n2 1 1\n1 1 0\n0 1 1",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "rotting-oranges-bfs-2",
        "name": "Unreachable Fresh",
        "stdin": "3 3\n2 1 1\n0 1 1\n1 0 1",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "rotting-oranges-bfs-3",
        "name": "Already Zero Fresh",
        "stdin": "1 2\n0 2",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Enqueue all initially rotten oranges at time `0` and run a multi-source BFS."
    ],
    "acceptanceRate": "55.3%"
  },
  {
    "id": "course-schedule-cycle",
    "title": "Course Schedule Feasibility",
    "slug": "course-schedule-cycle",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Graph",
      "BFS",
      "DFS",
      "Topological Sort"
    ],
    "companyTags": [
      "ApexSystems",
      "DataGrid",
      "CloudCore"
    ],
    "description": "There are `numCourses` courses labeled `0..numCourses-1` and `m` prerequisite pairs `a b` meaning you must take `b` before `a`.\n\nPrint `true` if it is possible to finish all courses (no directed cycle), or `false` otherwise.\n\nInput starts with `numCourses m`, followed by `m` lines of `a b`.",
    "constraints": [
      "1 <= numCourses <= 2000",
      "0 <= m <= 5000"
    ],
    "examples": [
      {
        "input": "2 1\n1 0",
        "output": "true"
      },
      {
        "input": "2 2\n1 0\n0 1",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Course Schedule Feasibility - Read input from stdin\n# Format: numCourses m followed by m lines of a b\nimport sys\n\ndef can_finish(num_courses, prerequisites):\n    # TODO: Return True if directed prerequisite graph is a DAG\n    return False\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        n, m = d[0], d[1]\n        prereqs = [[d[2 + 2 * i], d[3 + 2 * i]] for i in range(m)]\n        print('true' if can_finish(n, prereqs) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nbool canFinish(int n, const vector<pair<int, int>>& prereqs) {\n    // TODO: Return true if directed prerequisite graph is a DAG\n    return false;\n}\n\nint main() {\n    int n, m;\n    if (!(cin >> n >> m)) return 0;\n    vector<pair<int, int>> p(m);\n    for (int i = 0; i < m; i++) cin >> p[i].first >> p[i].second;\n    cout << (canFinish(n, p) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction canFinish(numCourses, prerequisites) {\n  // TODO: Return true if directed prerequisite graph is a DAG\n  return false;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [n, m] = d;\n  const prereqs = [];\n  for (let i = 0; i < m; i++) prereqs.push([d[2 + 2 * i], d[3 + 2 * i]]);\n  console.log(canFinish(n, prereqs) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "course-schedule-cycle-1",
        "name": "Valid DAG",
        "stdin": "2 1\n1 0",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "course-schedule-cycle-2",
        "name": "Two Cycle",
        "stdin": "2 2\n1 0\n0 1",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "course-schedule-cycle-3",
        "name": "No Edges",
        "stdin": "4 0",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Run Kahn's topological sort using in-degrees and check if all `numCourses` nodes are visited."
    ],
    "acceptanceRate": "47.7%"
  },
  {
    "id": "course-schedule-order",
    "title": "Course Schedule Topological Order",
    "slug": "course-schedule-order",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Graph",
      "Topological Sort",
      "Heap"
    ],
    "companyTags": [
      "ByteWorks",
      "NexaTech"
    ],
    "description": "Given `numCourses` courses `0..numCourses-1` and `m` prerequisite pairs `a b` (must take `b` before `a`), find the **lexicographically smallest** valid topological ordering of courses.\n\nPrint the ordering as space-separated integers, or `IMPOSSIBLE` if a cycle prevents completion.\n\nInput starts with `numCourses m`, followed by `m` lines of `a b`.",
    "constraints": [
      "1 <= numCourses <= 2000",
      "0 <= m <= 5000"
    ],
    "examples": [
      {
        "input": "4 4\n1 0\n2 0\n3 1\n3 2",
        "output": "0 1 2 3"
      }
    ],
    "starterTemplates": {
      "python": "# Course Schedule Topological Order - Read input from stdin\n# Format: numCourses m followed by m lines of a b\nimport sys\n\ndef find_order(num_courses, prerequisites):\n    # TODO: Return lexicographically smallest topological order, or [] if cycle\n    return []\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        n, m = d[0], d[1]\n        prereqs = [[d[2 + 2 * i], d[3 + 2 * i]] for i in range(m)]\n        res = find_order(n, prereqs)\n        print(' '.join(map(str, res)) if len(res) == n else 'IMPOSSIBLE')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nvector<int> findOrder(int n, const vector<pair<int, int>>& prereqs) {\n    // TODO: Return lexicographically smallest topological order, or {} if cycle\n    return {};\n}\n\nint main() {\n    int n, m;\n    if (!(cin >> n >> m)) return 0;\n    vector<pair<int, int>> p(m);\n    for (int i = 0; i < m; i++) cin >> p[i].first >> p[i].second;\n    auto res = findOrder(n, p);\n    if ((int)res.size() != n) cout << \"IMPOSSIBLE\\n\";\n    else {\n        for (int i = 0; i < n; i++) { if (i) cout << \" \"; cout << res[i]; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findOrder(numCourses, prerequisites) {\n  // TODO: Return lexicographically smallest topological order, or [] if cycle\n  return [];\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [n, m] = d;\n  const prereqs = [];\n  for (let i = 0; i < m; i++) prereqs.push([d[2 + 2 * i], d[3 + 2 * i]]);\n  const res = findOrder(n, prereqs);\n  console.log(res.length === n ? res.join(' ') : 'IMPOSSIBLE');\n}\n"
    },
    "testCases": [
      {
        "id": "course-schedule-order-1",
        "name": "Four Courses",
        "stdin": "4 4\n1 0\n2 0\n3 1\n3 2",
        "expectedStdout": "0 1 2 3",
        "isHidden": false
      },
      {
        "id": "course-schedule-order-2",
        "name": "Cycle",
        "stdin": "2 2\n1 0\n0 1",
        "expectedStdout": "IMPOSSIBLE",
        "isHidden": false
      },
      {
        "id": "course-schedule-order-3",
        "name": "Lex Tie Break",
        "stdin": "3 1\n2 1",
        "expectedStdout": "0 1 2",
        "isHidden": true
      }
    ],
    "hints": [
      "Use Kahn's algorithm with a min-heap (priority queue) over all currently zero-indegree nodes."
    ],
    "acceptanceRate": "51.6%"
  },
  {
    "id": "pacific-atlantic-water-flow",
    "title": "Pacific Atlantic Water Flow",
    "slug": "pacific-atlantic-water-flow",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Array",
      "Matrix",
      "BFS",
      "DFS"
    ],
    "companyTags": [
      "CloudCore",
      "QuantLabs"
    ],
    "description": "Given an `R x C` matrix of non-negative cell elevations `heights`, Pacific borders top/left edges and Atlantic borders bottom/right edges. Rain water flows from a cell to an adjacent 4-neighbor of equal or lower elevation.\n\nFind all coordinates `(r, c)` from which water can flow to **both** oceans. Print sorted by `(r, c)` ascending, one `r c` per line.\n\nInput starts with `R C`, followed by `R` rows of `C` integers.",
    "constraints": [
      "1 <= R, C <= 200",
      "0 <= heights[r][c] <= 10^5"
    ],
    "examples": [
      {
        "input": "3 3\n1 2 2\n3 2 3\n2 4 1",
        "output": "0 1\n0 2\n1 0\n1 1\n1 2\n2 0\n2 1"
      }
    ],
    "starterTemplates": {
      "python": "# Pacific Atlantic Water Flow - Read input from stdin\n# Format: R C followed by R rows of C integers\nimport sys\n\ndef pacific_atlantic(heights):\n    # TODO: Reverse BFS/DFS from both ocean borders and return sorted intersection\n    return []\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        r, c = d[0], d[1]\n        h = [d[2 + i * c : 2 + (i + 1) * c] for i in range(r)]\n        for x, y in pacific_atlantic(h):\n            print(f\"{x} {y}\")\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<pair<int, int>> pacificAtlantic(const vector<vector<int>>& h) {\n    // TODO: Reverse BFS/DFS from both ocean borders and return sorted intersection\n    return {};\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<vector<int>> h(r, vector<int>(c));\n    for (int i = 0; i < r; i++)\n        for (int j = 0; j < c; j++) cin >> h[i][j];\n    for (const auto& p : pacificAtlantic(h)) cout << p.first << \" \" << p.second << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction pacificAtlantic(heights) {\n  // TODO: Reverse BFS/DFS from both ocean borders and return sorted intersection\n  return [];\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [r, c] = d;\n  const h = [];\n  for (let i = 0; i < r; i++) h.push(d.slice(2 + i * c, 2 + (i + 1) * c));\n  for (const [x, y] of pacificAtlantic(h)) console.log(`${x} ${y}`);\n}\n"
    },
    "testCases": [
      {
        "id": "pacific-atlantic-water-flow-1",
        "name": "3x3 Grid",
        "stdin": "3 3\n1 2 2\n3 2 3\n2 4 1",
        "expectedStdout": "0 1\n0 2\n1 0\n1 1\n1 2\n2 0\n2 1",
        "isHidden": false
      },
      {
        "id": "pacific-atlantic-water-flow-2",
        "name": "Single Cell",
        "stdin": "1 1\n5",
        "expectedStdout": "0 0",
        "isHidden": false
      },
      {
        "id": "pacific-atlantic-water-flow-3",
        "name": "Flat 2x2",
        "stdin": "2 2\n1 1\n1 1",
        "expectedStdout": "0 0\n0 1\n1 0\n1 1",
        "isHidden": true
      }
    ],
    "hints": [
      "Run reverse BFS/DFS uphill from all Pacific border cells and separately from all Atlantic border cells, then take the intersection."
    ],
    "acceptanceRate": "56.1%"
  },
  {
    "id": "network-delay-time-dijkstra",
    "title": "Network Delay Time",
    "slug": "network-delay-time-dijkstra",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Graphs",
    "tags": [
      "Graph",
      "Shortest Path",
      "Heap"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore",
      "ApexSystems"
    ],
    "description": "You are given a directed weighted network of `n` nodes labeled `1..n`, `m` directed edges `(u, v, w)`, and a source node `k`. Return the minimum time it takes for all `n` nodes to receive a signal sent from `k`, or `-1` if any node is unreachable.\n\nInput starts with `n m k`, followed by `m` lines of `u v w`.",
    "constraints": [
      "1 <= k <= n <= 100",
      "0 <= w <= 100"
    ],
    "examples": [
      {
        "input": "4 3 2\n2 1 1\n2 3 1\n3 4 1",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Network Delay Time - Read input from stdin\n# Format: n m k followed by m lines of u v w\nimport sys\n\ndef network_delay_time(n, edges, k):\n    # TODO: Run Dijkstra from node k and return max shortest distance or -1\n    return -1\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 3:\n        n, m, k = d[0], d[1], d[2]\n        edges = [(d[3 + 3 * i], d[4 + 3 * i], d[5 + 3 * i]) for i in range(m)]\n        print(network_delay_time(n, edges, k))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <queue>\n#include <tuple>\nusing namespace std;\n\nint networkDelayTime(int n, const vector<tuple<int, int, int>>& edges, int k) {\n    // TODO: Run Dijkstra from node k and return max shortest distance or -1\n    return -1;\n}\n\nint main() {\n    int n, m, k;\n    if (!(cin >> n >> m >> k)) return 0;\n    vector<tuple<int, int, int>> edges(m);\n    for (int i = 0; i < m; i++) {\n        int u, v, w; cin >> u >> v >> w;\n        edges[i] = {u, v, w};\n    }\n    cout << networkDelayTime(n, edges, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction networkDelayTime(n, edges, k) {\n  // TODO: Run Dijkstra from node k and return max shortest distance or -1\n  return -1;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 3) {\n  const [n, m, k] = d;\n  const edges = [];\n  for (let i = 0; i < m; i++) edges.push([d[3 + 3 * i], d[4 + 3 * i], d[5 + 3 * i]]);\n  console.log(networkDelayTime(n, edges, k));\n}\n"
    },
    "testCases": [
      {
        "id": "network-delay-time-dijkstra-1",
        "name": "Reachable All",
        "stdin": "4 3 2\n2 1 1\n2 3 1\n3 4 1",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "network-delay-time-dijkstra-2",
        "name": "Unreachable",
        "stdin": "2 1 2\n1 2 1",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "network-delay-time-dijkstra-3",
        "name": "Multiple Paths",
        "stdin": "3 3 1\n1 2 5\n1 3 1\n3 2 2",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Run Dijkstra's algorithm from source `k` and return `max(dist[1..n])` if all nodes are reached."
    ],
    "acceptanceRate": "55.0%"
  },
  {
    "id": "connected-components-union-find",
    "title": "Number of Connected Components",
    "slug": "connected-components-union-find",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Union-Find",
    "tags": [
      "Graph",
      "Union-Find",
      "DFS"
    ],
    "companyTags": [
      "DataGrid",
      "ByteWorks"
    ],
    "description": "Given an undirected graph with `n` nodes labeled `0..n-1` and `m` edges, return the number of connected components.\n\nInput starts with `n m`, followed by `m` lines of `u v`.",
    "constraints": [
      "1 <= n <= 2000",
      "0 <= m <= 5000"
    ],
    "examples": [
      {
        "input": "5 3\n0 1\n1 2\n3 4",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Number of Connected Components - Read input from stdin\n# Format: n m followed by m lines of u v\nimport sys\n\ndef count_components(n, edges):\n    # TODO: Count connected components using Union-Find or DFS\n    return n\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        n, m = d[0], d[1]\n        edges = [(d[2 + 2 * i], d[3 + 2 * i]) for i in range(m)]\n        print(count_components(n, edges))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint countComponents(int n, const vector<pair<int, int>>& edges) {\n    // TODO: Count connected components using Union-Find or DFS\n    return n;\n}\n\nint main() {\n    int n, m;\n    if (!(cin >> n >> m)) return 0;\n    vector<pair<int, int>> edges(m);\n    for (int i = 0; i < m; i++) cin >> edges[i].first >> edges[i].second;\n    cout << countComponents(n, edges) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction countComponents(n, edges) {\n  // TODO: Count connected components using Union-Find or DFS\n  return n;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [n, m] = d;\n  const edges = [];\n  for (let i = 0; i < m; i++) edges.push([d[2 + 2 * i], d[3 + 2 * i]]);\n  console.log(countComponents(n, edges));\n}\n"
    },
    "testCases": [
      {
        "id": "connected-components-union-find-1",
        "name": "Two Components",
        "stdin": "5 3\n0 1\n1 2\n3 4",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "connected-components-union-find-2",
        "name": "One Component",
        "stdin": "5 4\n0 1\n1 2\n2 3\n3 4",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "connected-components-union-find-3",
        "name": "Isolated Nodes",
        "stdin": "4 0",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Initialize Disjoint Set Union (Union-Find) with `n` components and decrement on each successful union."
    ],
    "acceptanceRate": "63.4%"
  },
  {
    "id": "redundant-connection-edge",
    "title": "Redundant Connection",
    "slug": "redundant-connection-edge",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Union-Find",
    "tags": [
      "Graph",
      "Union-Find",
      "Tree"
    ],
    "companyTags": [
      "NexaTech",
      "CloudCore"
    ],
    "description": "A tree of `n` nodes (`1..n`) had one extra undirected edge added, creating exactly one cycle. Given the `n` edges in order, return the edge `u v` that can be removed so the graph becomes a tree again (if multiple exist, return the one occurring last in the input).\n\nInput starts with `n`, followed by `n` lines of `u v`.",
    "constraints": [
      "3 <= n <= 1000",
      "1 <= u < v <= n"
    ],
    "examples": [
      {
        "input": "3\n1 2\n1 3\n2 3",
        "output": "2 3"
      }
    ],
    "starterTemplates": {
      "python": "# Redundant Connection - Read input from stdin\n# Format: n followed by n lines of u v\nimport sys\n\ndef find_redundant_connection(n, edges):\n    # TODO: Return the edge [u, v] that creates a cycle using Union-Find\n    return edges[-1] if edges else [0, 0]\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if d:\n        n = d[0]\n        edges = [[d[1 + 2 * i], d[2 + 2 * i]] for i in range(n)]\n        u, v = find_redundant_connection(n, edges)\n        print(f\"{u} {v}\")\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\npair<int, int> findRedundantConnection(int n, const vector<pair<int, int>>& edges) {\n    // TODO: Return the edge {u, v} that creates a cycle using Union-Find\n    return edges.empty() ? make_pair(0, 0) : edges.back();\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    vector<pair<int, int>> edges(n);\n    for (int i = 0; i < n; i++) cin >> edges[i].first >> edges[i].second;\n    auto [u, v] = findRedundantConnection(n, edges);\n    cout << u << \" \" << v << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findRedundantConnection(n, edges) {\n  // TODO: Return the edge [u, v] that creates a cycle using Union-Find\n  return edges[edges.length - 1] || [0, 0];\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length > 0) {\n  const n = d[0];\n  const edges = [];\n  for (let i = 0; i < n; i++) edges.push([d[1 + 2 * i], d[2 + 2 * i]]);\n  console.log(findRedundantConnection(n, edges).join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "redundant-connection-edge-1",
        "name": "Triangle",
        "stdin": "3\n1 2\n1 3\n2 3",
        "expectedStdout": "2 3",
        "isHidden": false
      },
      {
        "id": "redundant-connection-edge-2",
        "name": "Five Nodes",
        "stdin": "5\n1 2\n2 3\n3 4\n1 4\n1 5",
        "expectedStdout": "1 4",
        "isHidden": false
      },
      {
        "id": "redundant-connection-edge-3",
        "name": "Four Cycle",
        "stdin": "4\n1 2\n2 3\n3 4\n1 4",
        "expectedStdout": "1 4",
        "isHidden": true
      }
    ],
    "hints": [
      "Process edges sequentially with Union-Find; the first edge whose endpoints already share a root closes the cycle."
    ],
    "acceptanceRate": "63.5%"
  },
  {
    "id": "binary-tree-max-path-sum",
    "title": "Binary Tree Maximum Path Sum",
    "slug": "binary-tree-max-path-sum",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Trees",
    "tags": [
      "Tree",
      "Binary Tree",
      "DFS",
      "Dynamic Programming"
    ],
    "companyTags": [
      "QuantLabs",
      "ApexSystems",
      "FinScale"
    ],
    "description": "Given a non-empty binary tree in level-order format, find the maximum sum of any non-empty simple path between any two nodes in the tree (not necessarily passing through the root).",
    "constraints": [
      "1 <= number of nodes <= 3 * 10^4",
      "-1000 <= Node.val <= 1000"
    ],
    "examples": [
      {
        "input": "-10 9 20 null null 15 7",
        "output": "42",
        "explanation": "Optimal path is 15 -> 20 -> 7 with sum 42."
      }
    ],
    "starterTemplates": {
      "python": "# Binary Tree Maximum Path Sum - Read input from stdin\n# Format: level-order tree tokens\nimport sys\nfrom collections import deque\n\nclass TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build_tree(tokens):\n    if not tokens or tokens[0] in ('EMPTY', 'null'):\n        return None\n    root = TreeNode(int(tokens[0]))\n    q = deque([root])\n    i = 1\n    while q and i < len(tokens):\n        cur = q.popleft()\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.left = TreeNode(int(tokens[i]))\n            q.append(cur.left)\n        i += 1\n        if i < len(tokens) and tokens[i] != 'null':\n            cur.right = TreeNode(int(tokens[i]))\n            q.append(cur.right)\n        i += 1\n    return root\n\ndef max_path_sum(root):\n    # TODO: Compute maximum path sum in binary tree\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    print(max_path_sum(build_tree(raw.split())))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\n#include <algorithm>\nusing namespace std;\nstruct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}\n};\n\nTreeNode* buildTree(const vector<string>& toks) {\n    if (toks.empty() || toks[0] == \"EMPTY\" || toks[0] == \"null\") return nullptr;\n    TreeNode* root = new TreeNode(stoi(toks[0]));\n    queue<TreeNode*> q;\n    q.push(root);\n    size_t i = 1;\n    while (!q.empty() && i < toks.size()) {\n        TreeNode* cur = q.front(); q.pop();\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->left = new TreeNode(stoi(toks[i]));\n            q.push(cur->left);\n        }\n        i++;\n        if (i < toks.size() && toks[i] != \"null\") {\n            cur->right = new TreeNode(stoi(toks[i]));\n            q.push(cur->right);\n        }\n        i++;\n    }\n    return root;\n}\n\nint maxPathSum(TreeNode* root) {\n    // TODO: Compute maximum path sum in binary tree\n    return 0;\n}\n\nint main() {\n    vector<string> toks; string t;\n    while (cin >> t) toks.push_back(t);\n    cout << maxPathSum(buildTree(toks)) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\nclass TreeNode {\n  constructor(val) {\n    this.val = val;\n    this.left = null;\n    this.right = null;\n  }\n}\n\nfunction buildTree(tokens) {\n  if (!tokens.length || tokens[0] === 'EMPTY' || tokens[0] === 'null') return null;\n  const root = new TreeNode(Number(tokens[0]));\n  const q = [root];\n  let idx = 0, i = 1;\n  while (idx < q.length && i < tokens.length) {\n    const cur = q[idx++];\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.left = new TreeNode(Number(tokens[i]));\n      q.push(cur.left);\n    }\n    i++;\n    if (i < tokens.length && tokens[i] !== 'null') {\n      cur.right = new TreeNode(Number(tokens[i]));\n      q.push(cur.right);\n    }\n    i++;\n  }\n  return root;\n}\n\nfunction maxPathSum(root) {\n  // TODO: Compute maximum path sum in binary tree\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconsole.log(maxPathSum(buildTree(raw ? raw.split(/\\s+/) : [])));\n"
    },
    "testCases": [
      {
        "id": "binary-tree-max-path-sum-1",
        "name": "Root Negative",
        "stdin": "-10 9 20 null null 15 7",
        "expectedStdout": "42",
        "isHidden": false
      },
      {
        "id": "binary-tree-max-path-sum-2",
        "name": "All Positive",
        "stdin": "1 2 3",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "binary-tree-max-path-sum-3",
        "name": "All Negative",
        "stdin": "-3 -5 -2",
        "expectedStdout": "-2",
        "isHidden": true
      }
    ],
    "hints": [
      "At each node, update global answer with `node.val + max(0, left_gain) + max(0, right_gain)` and return `node.val + max(0, left_gain, right_gain)`."
    ],
    "acceptanceRate": "40.4%"
  },
  {
    "id": "word-ladder-shortest",
    "title": "Word Ladder Shortest Transformation",
    "slug": "word-ladder-shortest",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Graphs",
    "tags": [
      "String",
      "Hash Table",
      "BFS"
    ],
    "companyTags": [
      "CloudCore",
      "ByteWorks"
    ],
    "description": "Given `beginWord`, `endWord`, and a space-separated dictionary `wordList`, return the number of words in the shortest transformation sequence from `beginWord` to `endWord` changing one letter at a time (each intermediate word must exist in `wordList`), or `0` if impossible.\n\nInput line 1 contains `beginWord endWord`; line 2 contains space-separated `wordList`.",
    "constraints": [
      "1 <= beginWord.length <= 10",
      "1 <= wordList.length <= 5000"
    ],
    "examples": [
      {
        "input": "hit cog\nhot dot dog lot log cog",
        "output": "5",
        "explanation": "hit -> hot -> dot -> dog -> cog uses 5 words."
      }
    ],
    "starterTemplates": {
      "python": "# Word Ladder Shortest Transformation - Read input from stdin\n# Format: line 1 = beginWord endWord, line 2 = space-separated wordList\nimport sys\n\ndef ladder_length(begin_word, end_word, word_list):\n    # TODO: BFS shortest transformation length (number of words), or 0\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        b, e = lines[0].split()\n        print(ladder_length(b, e, lines[1].split()))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <unordered_set>\n#include <queue>\nusing namespace std;\n\nint ladderLength(const string& beginWord, const string& endWord, const vector<string>& wordList) {\n    // TODO: BFS shortest transformation length (number of words), or 0\n    return 0;\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    istringstream i1(l1), i2(l2);\n    string b, e, w; i1 >> b >> e;\n    vector<string> wl;\n    while (i2 >> w) wl.push_back(w);\n    cout << ladderLength(b, e, wl) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction ladderLength(beginWord, endWord, wordList) {\n  // TODO: BFS shortest transformation length (number of words), or 0\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const [b, e] = lines[0].trim().split(/\\s+/);\n  console.log(ladderLength(b, e, lines[1].trim().split(/\\s+/)));\n}\n"
    },
    "testCases": [
      {
        "id": "word-ladder-shortest-1",
        "name": "Length Five",
        "stdin": "hit cog\nhot dot dog lot log cog",
        "expectedStdout": "5",
        "isHidden": false
      },
      {
        "id": "word-ladder-shortest-2",
        "name": "Missing End",
        "stdin": "hit cog\nhot dot dog lot log",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "word-ladder-shortest-3",
        "name": "One Step",
        "stdin": "a c\na b c",
        "expectedStdout": "2",
        "isHidden": true
      }
    ],
    "hints": [
      "Run BFS from `beginWord` generating all single-character mutations that exist in the unvisited word set."
    ],
    "acceptanceRate": "40.7%"
  },
  {
    "id": "alien-dictionary-order",
    "title": "Alien Dictionary Character Order",
    "slug": "alien-dictionary-order",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Graphs",
    "tags": [
      "String",
      "Graph",
      "Topological Sort"
    ],
    "companyTags": [
      "FinScale",
      "DataGrid"
    ],
    "description": "Given a list of words sorted lexicographically in an alien language, derive a valid character ordering of all unique letters appearing in the words.\n\nBreak ties in topological order by standard alphabetical order (`a` before `b`). If the ordering is invalid (cycle or prefix conflict like `abc` before `ab`), print `INVALID`.",
    "constraints": [
      "1 <= words.length <= 100",
      "1 <= words[i].length <= 100",
      "Words contain lowercase English letters."
    ],
    "examples": [
      {
        "input": "wrt wrf er ett rftt",
        "output": "wertf"
      },
      {
        "input": "z x z",
        "output": "INVALID"
      }
    ],
    "starterTemplates": {
      "python": "# Alien Dictionary Character Order - Read input from stdin\n# Format: single line of space-separated alien words\nimport sys\n\ndef alien_order(words):\n    # TODO: Build precedence graph and run lexicographical topological sort\n    return 'INVALID'\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        print(alien_order(raw.split()))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nstring alienOrder(const vector<string>& words) {\n    // TODO: Build precedence graph and run lexicographical topological sort\n    return \"INVALID\";\n}\n\nint main() {\n    vector<string> words; string w;\n    while (cin >> w) words.push_back(w);\n    if (!words.empty()) cout << alienOrder(words) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction alienOrder(words) {\n  // TODO: Build precedence graph and run lexicographical topological sort\n  return 'INVALID';\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(alienOrder(raw.split(/\\s+/)));\n"
    },
    "testCases": [
      {
        "id": "alien-dictionary-order-1",
        "name": "Five Words",
        "stdin": "wrt wrf er ett rftt",
        "expectedStdout": "wertf",
        "isHidden": false
      },
      {
        "id": "alien-dictionary-order-2",
        "name": "Cycle Invalid",
        "stdin": "z x z",
        "expectedStdout": "INVALID",
        "isHidden": false
      },
      {
        "id": "alien-dictionary-order-3",
        "name": "Prefix Conflict",
        "stdin": "abc ab",
        "expectedStdout": "INVALID",
        "isHidden": true
      }
    ],
    "hints": [
      "Extract directed edges from the first differing character of each adjacent word pair, then run Kahn's topological sort with a min-heap."
    ],
    "acceptanceRate": "36.1%"
  },
  {
    "id": "cheapest-flights-k-stops",
    "title": "Cheapest Flights Within K Stops",
    "slug": "cheapest-flights-k-stops",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Graphs",
    "tags": [
      "Graph",
      "Shortest Path",
      "Dynamic Programming",
      "BFS"
    ],
    "companyTags": [
      "ApexSystems",
      "CloudCore"
    ],
    "description": "There are `n` cities (`0..n-1`) connected by `m` directed flights `(u, v, price)`. Find the cheapest price from `src` to `dst` with at most `k` intermediate stops (meaning at most `k + 1` edges), or `-1` if no such route exists.\n\nInput starts with `n m src dst k`, followed by `m` lines of `u v price`.",
    "constraints": [
      "1 <= n <= 100",
      "0 <= k < n",
      "1 <= price <= 10^4"
    ],
    "examples": [
      {
        "input": "4 5 0 3 1\n0 1 100\n1 2 100\n2 0 100\n1 3 600\n2 3 200",
        "output": "700"
      }
    ],
    "starterTemplates": {
      "python": "# Cheapest Flights Within K Stops - Read input from stdin\n# Format: n m src dst k followed by m lines of u v price\nimport sys\n\ndef find_cheapest_price(n, flights, src, dst, k):\n    # TODO: Bellman-Ford for k + 1 rounds\n    return -1\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 5:\n        n, m, src, dst, k = d[:5]\n        flights = [(d[5 + 3 * i], d[6 + 3 * i], d[7 + 3 * i]) for i in range(m)]\n        print(find_cheapest_price(n, flights, src, dst, k))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <tuple>\nusing namespace std;\n\nint findCheapestPrice(int n, const vector<tuple<int, int, int>>& flights, int src, int dst, int k) {\n    // TODO: Bellman-Ford for k + 1 rounds\n    return -1;\n}\n\nint main() {\n    int n, m, src, dst, k;\n    if (!(cin >> n >> m >> src >> dst >> k)) return 0;\n    vector<tuple<int, int, int>> f(m);\n    for (int i = 0; i < m; i++) {\n        int u, v, w; cin >> u >> v >> w;\n        f[i] = {u, v, w};\n    }\n    cout << findCheapestPrice(n, f, src, dst, k) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findCheapestPrice(n, flights, src, dst, k) {\n  // TODO: Bellman-Ford for k + 1 rounds\n  return -1;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 5) {\n  const [n, m, src, dst, k] = d;\n  const flights = [];\n  for (let i = 0; i < m; i++) flights.push([d[5 + 3 * i], d[6 + 3 * i], d[7 + 3 * i]]);\n  console.log(findCheapestPrice(n, flights, src, dst, k));\n}\n"
    },
    "testCases": [
      {
        "id": "cheapest-flights-k-stops-1",
        "name": "One Stop",
        "stdin": "4 5 0 3 1\n0 1 100\n1 2 100\n2 0 100\n1 3 600\n2 3 200",
        "expectedStdout": "700",
        "isHidden": false
      },
      {
        "id": "cheapest-flights-k-stops-2",
        "name": "Zero Stops",
        "stdin": "3 3 0 2 0\n0 1 100\n1 2 100\n0 2 500",
        "expectedStdout": "500",
        "isHidden": false
      },
      {
        "id": "cheapest-flights-k-stops-3",
        "name": "No Route",
        "stdin": "3 1 0 2 1\n0 1 100",
        "expectedStdout": "-1",
        "isHidden": true
      }
    ],
    "hints": [
      "Run Bellman-Ford for `k + 1` iterations, relaxing using a snapshot of the previous iteration's distance array."
    ],
    "acceptanceRate": "39.7%"
  },
  {
    "id": "swim-in-rising-water",
    "title": "Swim in Rising Water",
    "slug": "swim-in-rising-water",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Graphs",
    "tags": [
      "Array",
      "Matrix",
      "Shortest Path",
      "Heap",
      "Binary Search"
    ],
    "companyTags": [
      "QuantLabs",
      "ByteWorks"
    ],
    "description": "Given an `n x n` elevation grid, at time `t` the water depth is `t` and you can swim between 4-neighboring squares whose elevations are both `<= t`.\n\nReturn the minimum time `t` required to swim from `(0, 0)` to `(n - 1, n - 1)`.\n\nInput starts with `n`, followed by `n` rows of `n` integers.",
    "constraints": [
      "1 <= n <= 50",
      "grid[i][j] is a permutation of [0, n^2 - 1]."
    ],
    "examples": [
      {
        "input": "2\n0 2\n1 3",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Swim in Rising Water - Read input from stdin\n# Format: n followed by n rows of n integers\nimport sys\n\ndef swim_in_water(grid):\n    # TODO: Minimize max elevation along path from (0,0) to (n-1,n-1)\n    return 0\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if d:\n        n = d[0]\n        grid = [d[1 + i * n : 1 + (i + 1) * n] for i in range(n)]\n        print(swim_in_water(grid))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nint swimInWater(const vector<vector<int>>& grid) {\n    // TODO: Minimize max elevation along path from (0,0) to (n-1,n-1)\n    return 0;\n}\n\nint main() {\n    int n;\n    if (!(cin >> n)) return 0;\n    vector<vector<int>> g(n, vector<int>(n));\n    for (int i = 0; i < n; i++)\n        for (int j = 0; j < n; j++) cin >> g[i][j];\n    cout << swimInWater(g) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction swimInWater(grid) {\n  // TODO: Minimize max elevation along path from (0,0) to (n-1,n-1)\n  return 0;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length > 0) {\n  const n = d[0];\n  const grid = [];\n  for (let i = 0; i < n; i++) grid.push(d.slice(1 + i * n, 1 + (i + 1) * n));\n  console.log(swimInWater(grid));\n}\n"
    },
    "testCases": [
      {
        "id": "swim-in-rising-water-1",
        "name": "2x2 Grid",
        "stdin": "2\n0 2\n1 3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "swim-in-rising-water-2",
        "name": "5x5 Spiral",
        "stdin": "5\n0 1 2 3 4\n24 23 22 21 5\n12 13 14 15 16\n11 17 18 19 20\n10 9 8 7 6",
        "expectedStdout": "16",
        "isHidden": false
      },
      {
        "id": "swim-in-rising-water-3",
        "name": "1x1 Grid",
        "stdin": "1\n0",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Use Dijkstra minimizing the bottleneck max elevation along the path (or binary search `t` with BFS)."
    ],
    "acceptanceRate": "61.8%"
  },
  {
    "id": "longest-increasing-path-matrix",
    "title": "Longest Increasing Path in a Matrix",
    "slug": "longest-increasing-path-matrix",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Graphs",
    "tags": [
      "Matrix",
      "DFS",
      "Dynamic Programming",
      "Topological Sort"
    ],
    "companyTags": [
      "FinScale",
      "NexaTech"
    ],
    "description": "Given an `R x C` integer matrix, find the length (number of cells) of the longest strictly increasing 4-directional path.\n\nInput starts with `R C`, followed by `R` rows of `C` integers.",
    "constraints": [
      "1 <= R, C <= 200",
      "0 <= matrix[i][j] <= 2^31 - 1"
    ],
    "examples": [
      {
        "input": "3 3\n9 9 4\n6 6 8\n2 1 1",
        "output": "4",
        "explanation": "Path 1 -> 2 -> 6 -> 9 has length 4."
      }
    ],
    "starterTemplates": {
      "python": "# Longest Increasing Path in a Matrix - Read input from stdin\n# Format: R C followed by R rows of C integers\nimport sys\n\ndef longest_increasing_path(matrix):\n    # TODO: DFS + memoization on strictly increasing DAG\n    return 0\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        r, c = d[0], d[1]\n        mat = [d[2 + i * c : 2 + (i + 1) * c] for i in range(r)]\n        print(longest_increasing_path(mat))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint longestIncreasingPath(const vector<vector<int>>& mat) {\n    // TODO: DFS + memoization on strictly increasing DAG\n    return 0;\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<vector<int>> mat(r, vector<int>(c));\n    for (int i = 0; i < r; i++)\n        for (int j = 0; j < c; j++) cin >> mat[i][j];\n    cout << longestIncreasingPath(mat) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction longestIncreasingPath(matrix) {\n  // TODO: DFS + memoization on strictly increasing DAG\n  return 0;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [r, c] = d;\n  const mat = [];\n  for (let i = 0; i < r; i++) mat.push(d.slice(2 + i * c, 2 + (i + 1) * c));\n  console.log(longestIncreasingPath(mat));\n}\n"
    },
    "testCases": [
      {
        "id": "longest-increasing-path-matrix-1",
        "name": "Length Four",
        "stdin": "3 3\n9 9 4\n6 6 8\n2 1 1",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "longest-increasing-path-matrix-2",
        "name": "Flat Grid",
        "stdin": "2 2\n5 5\n5 5",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "longest-increasing-path-matrix-3",
        "name": "Snake Path",
        "stdin": "3 3\n3 4 5\n3 2 6\n2 2 1",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Use DFS with memoization `dp[r][c]` because strictly increasing paths form a DAG."
    ],
    "acceptanceRate": "54.2%"
  },
  {
    "id": "critical-connections-bridges",
    "title": "Critical Connections in a Network",
    "slug": "critical-connections-bridges",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Graphs",
    "tags": [
      "Graph",
      "DFS"
    ],
    "companyTags": [
      "CloudCore",
      "DataGrid"
    ],
    "description": "Given an undirected graph of `n` servers (`0..n-1`) and `m` bidirectional links, find all critical connections (bridges) — edges whose removal disconnects the network.\n\nPrint each bridge normalized with `u < v` and sorted lexicographically by `(u, v)`, one per line, or `NONE` if no bridges exist.\n\nInput starts with `n m`, followed by `m` lines of `u v`.",
    "constraints": [
      "2 <= n <= 10^5",
      "n - 1 <= m <= 10^5"
    ],
    "examples": [
      {
        "input": "4 4\n0 1\n1 2\n2 0\n1 3",
        "output": "1 3"
      }
    ],
    "starterTemplates": {
      "python": "# Critical Connections in a Network - Read input from stdin\n# Format: n m followed by m lines of u v\nimport sys\n\ndef critical_connections(n, edges):\n    # TODO: Find all bridges via Tarjan's algorithm, normalize u < v, sort ascending\n    return []\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        n, m = d[0], d[1]\n        edges = [(d[2 + 2 * i], d[3 + 2 * i]) for i in range(m)]\n        res = critical_connections(n, edges)\n        print('\\n'.join(f\"{u} {v}\" for u, v in res) if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<pair<int, int>> criticalConnections(int n, const vector<pair<int, int>>& edges) {\n    // TODO: Find all bridges via Tarjan's algorithm\n    return {};\n}\n\nint main() {\n    int n, m;\n    if (!(cin >> n >> m)) return 0;\n    vector<pair<int, int>> edges(m);\n    for (int i = 0; i < m; i++) cin >> edges[i].first >> edges[i].second;\n    auto res = criticalConnections(n, edges);\n    if (res.empty()) cout << \"NONE\\n\";\n    else for (const auto& b : res) cout << b.first << \" \" << b.second << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction criticalConnections(n, edges) {\n  // TODO: Find all bridges via Tarjan's algorithm, normalize u < v, sort ascending\n  return [];\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [n, m] = d;\n  const edges = [];\n  for (let i = 0; i < m; i++) edges.push([d[2 + 2 * i], d[3 + 2 * i]]);\n  const res = criticalConnections(n, edges);\n  console.log(res.length ? res.map(([u, v]) => `${u} ${v}`).join('\\n') : 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "critical-connections-bridges-1",
        "name": "Single Bridge",
        "stdin": "4 4\n0 1\n1 2\n2 0\n1 3",
        "expectedStdout": "1 3",
        "isHidden": false
      },
      {
        "id": "critical-connections-bridges-2",
        "name": "Cycle No Bridge",
        "stdin": "3 3\n0 1\n1 2\n2 0",
        "expectedStdout": "NONE",
        "isHidden": false
      },
      {
        "id": "critical-connections-bridges-3",
        "name": "Tree All Bridges",
        "stdin": "4 3\n0 1\n1 2\n2 3",
        "expectedStdout": "0 1\n1 2\n2 3",
        "isHidden": true
      }
    ],
    "hints": [
      "Use Tarjan's bridge-finding algorithm tracking discovery time `disc[u]` and lowest reachable ancestor `low[u]`."
    ],
    "acceptanceRate": "56.9%"
  },
  {
    "id": "merge-k-sorted-lists",
    "title": "Merge K Sorted Lists",
    "slug": "merge-k-sorted-lists",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Linked List",
    "tags": [
      "Linked List",
      "Heap",
      "Divide and Conquer"
    ],
    "companyTags": [
      "ByteWorks",
      "FinScale",
      "QuantLabs"
    ],
    "description": "You are given `k` sorted linked lists. Merge all `k` lists into one sorted list and print its values as space-separated integers (or `EMPTY` if all lists are empty).\n\nInput starts with `k`, followed by `k` lines each containing space-separated sorted integers or `EMPTY`.",
    "constraints": [
      "0 <= k <= 10^4",
      "0 <= total elements <= 10^4"
    ],
    "examples": [
      {
        "input": "3\n1 4 5\n1 3 4\n2 6",
        "output": "1 1 2 3 4 4 5 6"
      }
    ],
    "starterTemplates": {
      "python": "# Merge K Sorted Lists - Read input from stdin\n# Format: k followed by k lines of sorted ints (or EMPTY)\nimport sys\n\ndef merge_k_lists(lists):\n    # TODO: Merge k sorted lists using a min-heap or divide & conquer\n    return []\n\nif __name__ == '__main__':\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if lines:\n        k = int(lines[0])\n        lists = [[] if l == 'EMPTY' else list(map(int, l.split())) for l in lines[1:1 + k]]\n        res = merge_k_lists(lists)\n        print(' '.join(map(str, res)) if res else 'EMPTY')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nvector<int> mergeKLists(const vector<vector<int>>& lists) {\n    // TODO: Merge k sorted lists using a min-heap or divide & conquer\n    return {};\n}\n\nint main() {\n    int k;\n    if (!(cin >> k)) return 0;\n    string line; getline(cin, line);\n    vector<vector<int>> lists(k);\n    for (int i = 0; i < k; i++) {\n        getline(cin, line);\n        if (line != \"EMPTY\") {\n            istringstream iss(line); int x;\n            while (iss >> x) lists[i].push_back(x);\n        }\n    }\n    auto res = mergeKLists(lists);\n    if (res.empty()) cout << \"EMPTY\\n\";\n    else {\n        for (size_t i = 0; i < res.size(); i++) { if (i) cout << \" \"; cout << res[i]; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction mergeKLists(lists) {\n  // TODO: Merge k sorted lists using a min-heap or divide & conquer\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split(/\\r?\\n/).filter(Boolean);\nif (lines.length > 0) {\n  const k = Number(lines[0]);\n  const lists = lines.slice(1, 1 + k).map((l) => (l.trim() === 'EMPTY' ? [] : l.trim().split(/\\s+/).map(Number)));\n  const res = mergeKLists(lists);\n  console.log(res.length ? res.join(' ') : 'EMPTY');\n}\n"
    },
    "testCases": [
      {
        "id": "merge-k-sorted-lists-1",
        "name": "Three Lists",
        "stdin": "3\n1 4 5\n1 3 4\n2 6",
        "expectedStdout": "1 1 2 3 4 4 5 6",
        "isHidden": false
      },
      {
        "id": "merge-k-sorted-lists-2",
        "name": "All Empty",
        "stdin": "2\nEMPTY\nEMPTY",
        "expectedStdout": "EMPTY",
        "isHidden": false
      },
      {
        "id": "merge-k-sorted-lists-3",
        "name": "Zero Lists",
        "stdin": "0",
        "expectedStdout": "EMPTY",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a min-heap of the current head nodes across the `k` lists, or merge pairs recursively via divide-and-conquer."
    ],
    "acceptanceRate": "54.0%"
  },
  {
    "id": "climbing-stairs-ways",
    "title": "Climbing Stairs",
    "slug": "climbing-stairs-ways",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Dynamic Programming",
    "tags": [
      "Dynamic Programming",
      "Math"
    ],
    "companyTags": [
      "ApexSystems",
      "ByteWorks"
    ],
    "description": "You are climbing a staircase with `n` steps. Each time you can climb either `1` or `2` steps.\n\nReturn the number of distinct ways you can climb to the top.",
    "constraints": [
      "1 <= n <= 45",
      "Answer fits in a 32-bit signed integer."
    ],
    "examples": [
      {
        "input": "2",
        "output": "2"
      },
      {
        "input": "3",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Climbing Stairs - Read input from stdin\n# Format: single integer n\nimport sys\n\ndef climb_stairs(n):\n    # TODO: Return number of distinct ways to climb n stairs\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(climb_stairs(int(raw)))\n",
      "cpp": "#include <iostream>\nusing namespace std;\n\nlong long climbStairs(int n) {\n    // TODO: Return number of distinct ways to climb n stairs\n    return 0;\n}\n\nint main() {\n    int n;\n    if (cin >> n) cout << climbStairs(n) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction climbStairs(n) {\n  // TODO: Return number of distinct ways to climb n stairs\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(climbStairs(Number(raw)));\n"
    },
    "testCases": [
      {
        "id": "climbing-stairs-ways-1",
        "name": "Two Steps",
        "stdin": "2",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "climbing-stairs-ways-2",
        "name": "Three Steps",
        "stdin": "3",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "climbing-stairs-ways-3",
        "name": "Ten Steps",
        "stdin": "10",
        "expectedStdout": "89",
        "isHidden": true
      }
    ],
    "hints": [
      "The recurrence is `ways[i] = ways[i - 1] + ways[i - 2]` with `ways[1] = 1, ways[2] = 2`."
    ],
    "acceptanceRate": "53.1%"
  },
  {
    "id": "min-cost-climbing-stairs",
    "title": "Min Cost Climbing Stairs",
    "slug": "min-cost-climbing-stairs",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech"
    ],
    "description": "Given an integer array `cost` where `cost[i]` is the cost of step `i`, you can start from step `0` or step `1` and climb `1` or `2` steps at a time after paying `cost[i]`.\n\nReturn the minimum cost to reach past the last step.",
    "constraints": [
      "2 <= cost.length <= 1000",
      "0 <= cost[i] <= 999"
    ],
    "examples": [
      {
        "input": "10 15 20",
        "output": "15"
      },
      {
        "input": "1 100 1 1 1 100 1 1 100 1",
        "output": "6"
      }
    ],
    "starterTemplates": {
      "python": "# Min Cost Climbing Stairs - Read input from stdin\n# Format: single line of space-separated step costs\nimport sys\n\ndef min_cost_climbing_stairs(cost):\n    # TODO: Return minimum cost to reach the top\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(min_cost_climbing_stairs(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint minCostClimbingStairs(const vector<int>& cost) {\n    // TODO: Return minimum cost to reach the top\n    return 0;\n}\n\nint main() {\n    vector<int> c; int x;\n    while (cin >> x) c.push_back(x);\n    if (!c.empty()) cout << minCostClimbingStairs(c) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minCostClimbingStairs(cost) {\n  // TODO: Return minimum cost to reach the top\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(minCostClimbingStairs(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "min-cost-climbing-stairs-1",
        "name": "Three Steps",
        "stdin": "10 15 20",
        "expectedStdout": "15",
        "isHidden": false
      },
      {
        "id": "min-cost-climbing-stairs-2",
        "name": "Ten Steps",
        "stdin": "1 100 1 1 1 100 1 1 100 1",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "min-cost-climbing-stairs-3",
        "name": "Two Steps",
        "stdin": "5 3",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Track `dp[i] = cost[i] + min(dp[i - 1], dp[i - 2])` and answer `min(dp[n - 1], dp[n - 2])`."
    ],
    "acceptanceRate": "66.0%"
  },
  {
    "id": "pascals-triangle-row",
    "title": "Pascal's Triangle Row",
    "slug": "pascals-triangle-row",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "DataGrid",
      "FinScale"
    ],
    "description": "Given a non-negative integer `rowIndex`, return the `rowIndex`-th (0-indexed) row of Pascal's triangle as space-separated integers.",
    "constraints": [
      "0 <= rowIndex <= 33",
      "Use O(rowIndex) auxiliary space."
    ],
    "examples": [
      {
        "input": "3",
        "output": "1 3 3 1"
      },
      {
        "input": "0",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Pascal's Triangle Row - Read input from stdin\n# Format: single integer rowIndex\nimport sys\n\ndef get_row(row_index):\n    # TODO: Return rowIndex-th row of Pascal's triangle\n    return [1]\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(' '.join(map(str, get_row(int(raw)))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<long long> getRow(int rowIndex) {\n    // TODO: Return rowIndex-th row of Pascal's triangle\n    return {1};\n}\n\nint main() {\n    int idx;\n    if (cin >> idx) {\n        auto r = getRow(idx);\n        for (size_t i = 0; i < r.size(); i++) { if (i) cout << \" \"; cout << r[i]; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction getRow(rowIndex) {\n  // TODO: Return rowIndex-th row of Pascal's triangle\n  return [1];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(getRow(Number(raw)).join(' '));\n"
    },
    "testCases": [
      {
        "id": "pascals-triangle-row-1",
        "name": "Row Three",
        "stdin": "3",
        "expectedStdout": "1 3 3 1",
        "isHidden": false
      },
      {
        "id": "pascals-triangle-row-2",
        "name": "Row Zero",
        "stdin": "0",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "pascals-triangle-row-3",
        "name": "Row Five",
        "stdin": "5",
        "expectedStdout": "1 5 10 10 5 1",
        "isHidden": true
      }
    ],
    "hints": [
      "Update a single row array from right to left: `row[j] += row[j - 1]`."
    ],
    "acceptanceRate": "64.4%"
  },
  {
    "id": "assign-cookies-greedy",
    "title": "Assign Cookies",
    "slug": "assign-cookies-greedy",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Greedy",
    "tags": [
      "Array",
      "Greedy",
      "Sorting"
    ],
    "companyTags": [
      "ByteWorks",
      "ApexSystems"
    ],
    "description": "Each child `i` has greed factor `g[i]` and each cookie `j` has size `s[j]`. Child `i` is content if assigned at most one cookie `j` with `s[j] >= g[i]`.\n\nMaximize the number of content children.\n\nInput line 1 contains space-separated `g`; line 2 contains space-separated `s` (`EMPTY` if no cookies).",
    "constraints": [
      "1 <= g.length <= 3 * 10^4",
      "0 <= s.length <= 3 * 10^4"
    ],
    "examples": [
      {
        "input": "1 2 3\n1 1",
        "output": "1"
      },
      {
        "input": "1 2\n1 2 3",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Assign Cookies - Read input from stdin\n# Format: line 1 = greed factors g, line 2 = cookie sizes s (or EMPTY)\nimport sys\n\ndef find_content_children(g, s):\n    # TODO: Maximize content children greedily\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        g = list(map(int, lines[0].split()))\n        s = [] if lines[1].strip() == 'EMPTY' else list(map(int, lines[1].split()))\n        print(find_content_children(g, s))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint findContentChildren(vector<int>& g, vector<int>& s) {\n    // TODO: Maximize content children greedily\n    return 0;\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    vector<int> g, s; int x;\n    istringstream i1(l1); while (i1 >> x) g.push_back(x);\n    if (l2 != \"EMPTY\") { istringstream i2(l2); while (i2 >> x) s.push_back(x); }\n    cout << findContentChildren(g, s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findContentChildren(g, s) {\n  // TODO: Maximize content children greedily\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const g = lines[0].trim().split(/\\s+/).map(Number);\n  const s = lines[1].trim() === 'EMPTY' ? [] : lines[1].trim().split(/\\s+/).map(Number);\n  console.log(findContentChildren(g, s));\n}\n"
    },
    "testCases": [
      {
        "id": "assign-cookies-greedy-1",
        "name": "One Satisfied",
        "stdin": "1 2 3\n1 1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "assign-cookies-greedy-2",
        "name": "Two Satisfied",
        "stdin": "1 2\n1 2 3",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "assign-cookies-greedy-3",
        "name": "No Cookies",
        "stdin": "1 2\nEMPTY",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort both arrays and match the smallest cookie that satisfies the least greedy remaining child."
    ],
    "acceptanceRate": "52.9%"
  },
  {
    "id": "lemonade-change-greedy",
    "title": "Lemonade Change",
    "slug": "lemonade-change-greedy",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Greedy",
    "tags": [
      "Array",
      "Greedy"
    ],
    "companyTags": [
      "FinScale",
      "CloudCore"
    ],
    "description": "At a lemonade stand where each drink costs `$5`, customers pay sequentially with `$5`, `$10`, or `$20` bills. Starting with no change, print `true` if you can provide correct change to every customer in order, or `false` otherwise.",
    "constraints": [
      "1 <= bills.length <= 10^5",
      "bills[i] is 5, 10, or 20."
    ],
    "examples": [
      {
        "input": "5 5 5 10 20",
        "output": "true"
      },
      {
        "input": "5 5 10 10 20",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Lemonade Change - Read input from stdin\n# Format: single line of space-separated bills in {5, 10, 20}\nimport sys\n\ndef lemonade_change(bills):\n    # TODO: Track $5 and $10 bill counts greedily\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print('true' if lemonade_change(list(map(int, raw.split()))) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nbool lemonadeChange(const vector<int>& bills) {\n    // TODO: Track $5 and $10 bill counts greedily\n    return false;\n}\n\nint main() {\n    vector<int> b; int x;\n    while (cin >> x) b.push_back(x);\n    if (!b.empty()) cout << (lemonadeChange(b) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction lemonadeChange(bills) {\n  // TODO: Track $5 and $10 bill counts greedily\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(lemonadeChange(raw.split(/\\s+/).map(Number)) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "lemonade-change-greedy-1",
        "name": "Valid Change",
        "stdin": "5 5 5 10 20",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "lemonade-change-greedy-2",
        "name": "Short on Five",
        "stdin": "5 5 10 10 20",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "lemonade-change-greedy-3",
        "name": "Starts With Ten",
        "stdin": "10 5",
        "expectedStdout": "false",
        "isHidden": true
      }
    ],
    "hints": [
      "When making `$15` change for a `$20` bill, greedily prefer giving one `$10` + one `$5` over three `$5`s."
    ],
    "acceptanceRate": "58.1%"
  },
  {
    "id": "last-stone-weight-heap",
    "title": "Last Stone Weight",
    "slug": "last-stone-weight-heap",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Heap",
    "tags": [
      "Array",
      "Heap"
    ],
    "companyTags": [
      "QuantLabs",
      "DataGrid"
    ],
    "description": "Given an array of positive integer `stones`, each turn smash the two heaviest stones `x <= y`: if `x == y`, both are destroyed; if `x != y`, a stone of weight `y - x` remains.\n\nReturn the weight of the last remaining stone, or `0` if none remain.",
    "constraints": [
      "1 <= stones.length <= 30",
      "1 <= stones[i] <= 1000"
    ],
    "examples": [
      {
        "input": "2 7 4 1 8 1",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# Last Stone Weight - Read input from stdin\n# Format: single line of space-separated positive integers stones\nimport sys\n\ndef last_stone_weight(stones):\n    # TODO: Simulate smashing two heaviest stones using a max-heap\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(last_stone_weight(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <queue>\nusing namespace std;\n\nint lastStoneWeight(const vector<int>& stones) {\n    // TODO: Simulate smashing two heaviest stones using priority_queue\n    return 0;\n}\n\nint main() {\n    vector<int> s; int x;\n    while (cin >> x) s.push_back(x);\n    if (!s.empty()) cout << lastStoneWeight(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction lastStoneWeight(stones) {\n  // TODO: Simulate smashing two heaviest stones\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(lastStoneWeight(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "last-stone-weight-heap-1",
        "name": "One Remains",
        "stdin": "2 7 4 1 8 1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "last-stone-weight-heap-2",
        "name": "Equal Pair",
        "stdin": "5 5",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "last-stone-weight-heap-3",
        "name": "Single Stone",
        "stdin": "9",
        "expectedStdout": "9",
        "isHidden": true
      }
    ],
    "hints": [
      "Use a max-heap to repeatedly extract the two largest weights in `O(log n)` time."
    ],
    "acceptanceRate": "65.5%"
  },
  {
    "id": "hamming-weight-bits",
    "title": "Number of 1 Bits",
    "slug": "hamming-weight-bits",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Bit Manipulation",
    "tags": [
      "Bit Manipulation"
    ],
    "companyTags": [
      "NexaTech",
      "ApexSystems"
    ],
    "description": "Given a non-negative 32-bit unsigned integer `n`, return the number of `1` bits in its binary representation (Hamming weight).",
    "constraints": [
      "0 <= n <= 2^32 - 1",
      "Algorithm should run in O(number of set bits) or O(32) time."
    ],
    "examples": [
      {
        "input": "11",
        "output": "3",
        "explanation": "11 in binary is 1011, which has 3 set bits."
      }
    ],
    "starterTemplates": {
      "python": "# Number of 1 Bits - Read input from stdin\n# Format: single unsigned integer n\nimport sys\n\ndef hamming_weight(n):\n    # TODO: Count set bits in n\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(hamming_weight(int(raw)))\n",
      "cpp": "#include <iostream>\n#include <cstdint>\nusing namespace std;\n\nint hammingWeight(uint32_t n) {\n    // TODO: Count set bits in n\n    return 0;\n}\n\nint main() {\n    uint32_t n;\n    if (cin >> n) cout << hammingWeight(n) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction hammingWeight(n) {\n  // TODO: Count set bits in unsigned 32-bit integer n (use >>> 0)\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(hammingWeight(Number(raw)));\n"
    },
    "testCases": [
      {
        "id": "hamming-weight-bits-1",
        "name": "Eleven",
        "stdin": "11",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "hamming-weight-bits-2",
        "name": "Power Of Two",
        "stdin": "128",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "hamming-weight-bits-3",
        "name": "Thirty Ones",
        "stdin": "2147483647",
        "expectedStdout": "31",
        "isHidden": true
      }
    ],
    "hints": [
      "Repeatedly apply Brian Kernighan's trick `n &= n - 1` until `n == 0`."
    ],
    "acceptanceRate": "72.0%"
  },
  {
    "id": "counting-bits-array",
    "title": "Counting Bits",
    "slug": "counting-bits-array",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Bit Manipulation",
    "tags": [
      "Bit Manipulation",
      "Dynamic Programming"
    ],
    "companyTags": [
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given a non-negative integer `n`, return an array `ans` of length `n + 1` where `ans[i]` is the number of `1` bits in the binary representation of `i`.\n\nPrint the values as space-separated integers.",
    "constraints": [
      "0 <= n <= 10^5",
      "Solve in O(n) linear time without per-element popcount loops."
    ],
    "examples": [
      {
        "input": "2",
        "output": "0 1 1"
      },
      {
        "input": "5",
        "output": "0 1 1 2 1 2"
      }
    ],
    "starterTemplates": {
      "python": "# Counting Bits - Read input from stdin\n# Format: single non-negative integer n\nimport sys\n\ndef count_bits(n):\n    # TODO: Compute bit counts for 0..n in O(n)\n    return [0] * (n + 1)\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(' '.join(map(str, count_bits(int(raw)))))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nvector<int> countBits(int n) {\n    // TODO: Compute bit counts for 0..n in O(n)\n    return vector<int>(n + 1, 0);\n}\n\nint main() {\n    int n;\n    if (cin >> n) {\n        auto r = countBits(n);\n        for (size_t i = 0; i < r.size(); i++) { if (i) cout << \" \"; cout << r[i]; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction countBits(n) {\n  // TODO: Compute bit counts for 0..n in O(n)\n  return new Array(n + 1).fill(0);\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(countBits(Number(raw)).join(' '));\n"
    },
    "testCases": [
      {
        "id": "counting-bits-array-1",
        "name": "N Equals 2",
        "stdin": "2",
        "expectedStdout": "0 1 1",
        "isHidden": false
      },
      {
        "id": "counting-bits-array-2",
        "name": "N Equals 5",
        "stdin": "5",
        "expectedStdout": "0 1 1 2 1 2",
        "isHidden": false
      },
      {
        "id": "counting-bits-array-3",
        "name": "N Equals 0",
        "stdin": "0",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Use DP recurrence `dp[i] = dp[i >> 1] + (i & 1)` in `O(n)` time."
    ],
    "acceptanceRate": "78.7%"
  },
  {
    "id": "reverse-bits-32",
    "title": "Reverse 32-Bit Unsigned Integer",
    "slug": "reverse-bits-32",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Bit Manipulation",
    "tags": [
      "Bit Manipulation"
    ],
    "companyTags": [
      "FinScale",
      "QuantLabs"
    ],
    "description": "Given a 32-bit unsigned integer `n`, reverse all 32 of its bits and print the resulting unsigned 32-bit integer.",
    "constraints": [
      "0 <= n <= 2^32 - 1",
      "Input and output are 32-bit unsigned integers."
    ],
    "examples": [
      {
        "input": "43261596",
        "output": "964176192"
      }
    ],
    "starterTemplates": {
      "python": "# Reverse 32-Bit Unsigned Integer - Read input from stdin\n# Format: single 32-bit unsigned integer n\nimport sys\n\ndef reverse_bits(n):\n    # TODO: Reverse the 32 bits of unsigned integer n\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(reverse_bits(int(raw)))\n",
      "cpp": "#include <iostream>\n#include <cstdint>\nusing namespace std;\n\nuint32_t reverseBits(uint32_t n) {\n    // TODO: Reverse the 32 bits of unsigned integer n\n    return 0;\n}\n\nint main() {\n    uint32_t n;\n    if (cin >> n) cout << reverseBits(n) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction reverseBits(n) {\n  // TODO: Reverse the 32 bits of unsigned integer n (return >>> 0)\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(reverseBits(Number(raw)));\n"
    },
    "testCases": [
      {
        "id": "reverse-bits-32-1",
        "name": "Standard",
        "stdin": "43261596",
        "expectedStdout": "964176192",
        "isHidden": false
      },
      {
        "id": "reverse-bits-32-2",
        "name": "One",
        "stdin": "1",
        "expectedStdout": "2147483648",
        "isHidden": false
      },
      {
        "id": "reverse-bits-32-3",
        "name": "Zero",
        "stdin": "0",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Loop 32 times: shift `res` left by 1, OR in `n & 1`, and shift `n` right by 1."
    ],
    "acceptanceRate": "60.4%"
  },
  {
    "id": "power-of-two-check",
    "title": "Power of Two Check",
    "slug": "power-of-two-check",
    "difficulty": "Easy",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Beginner",
    "category": "Bit Manipulation",
    "tags": [
      "Math",
      "Bit Manipulation"
    ],
    "companyTags": [
      "DataGrid",
      "ApexSystems"
    ],
    "description": "Given an integer `n`, print `true` if `n` is a power of two (`2^x` for some integer `x >= 0`), or `false` otherwise, using `O(1)` bit manipulation.",
    "constraints": [
      "-2^31 <= n <= 2^31 - 1",
      "Solve in O(1) time without loops or recursion."
    ],
    "examples": [
      {
        "input": "16",
        "output": "true"
      },
      {
        "input": "3",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Power of Two Check - Read input from stdin\n# Format: single integer n\nimport sys\n\ndef is_power_of_two(n):\n    # TODO: Check power of two in O(1) bit manipulation\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print('true' if is_power_of_two(int(raw)) else 'false')\n",
      "cpp": "#include <iostream>\nusing namespace std;\n\nbool isPowerOfTwo(int n) {\n    // TODO: Check power of two in O(1) bit manipulation\n    return false;\n}\n\nint main() {\n    int n;\n    if (cin >> n) cout << (isPowerOfTwo(n) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isPowerOfTwo(n) {\n  // TODO: Check power of two in O(1) bit manipulation\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(isPowerOfTwo(Number(raw)) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "power-of-two-check-1",
        "name": "Sixteen",
        "stdin": "16",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "power-of-two-check-2",
        "name": "Three",
        "stdin": "3",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "power-of-two-check-3",
        "name": "Zero And Negative",
        "stdin": "-8",
        "expectedStdout": "false",
        "isHidden": true
      }
    ],
    "hints": [
      "A positive integer `n` is a power of two iff `(n & (n - 1)) == 0`."
    ],
    "acceptanceRate": "47.9%"
  },
  {
    "id": "house-robber-linear",
    "title": "House Robber",
    "slug": "house-robber-linear",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "CloudCore",
      "FinScale",
      "ByteWorks"
    ],
    "description": "Given an integer array `nums` representing money in each house along a street, return the maximum amount you can collect without taking from two adjacent houses.",
    "constraints": [
      "1 <= nums.length <= 100",
      "0 <= nums[i] <= 400"
    ],
    "examples": [
      {
        "input": "1 2 3 1",
        "output": "4"
      },
      {
        "input": "2 7 9 3 1",
        "output": "12"
      }
    ],
    "starterTemplates": {
      "python": "# House Robber - Read input from stdin\n# Format: single line of space-separated non-negative integers\nimport sys\n\ndef rob(nums):\n    # TODO: Compute max non-adjacent sum in O(n) time, O(1) space\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(rob(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint rob(const vector<int>& nums) {\n    // TODO: Compute max non-adjacent sum in O(n) time, O(1) space\n    return 0;\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    if (!a.empty()) cout << rob(a) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction rob(nums) {\n  // TODO: Compute max non-adjacent sum in O(n) time, O(1) space\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(rob(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "house-robber-linear-1",
        "name": "Four Houses",
        "stdin": "1 2 3 1",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "house-robber-linear-2",
        "name": "Five Houses",
        "stdin": "2 7 9 3 1",
        "expectedStdout": "12",
        "isHidden": false
      },
      {
        "id": "house-robber-linear-3",
        "name": "Two Houses",
        "stdin": "5 1",
        "expectedStdout": "5",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain `prev2` and `prev1`: `curr = max(prev1, prev2 + nums[i])`."
    ],
    "acceptanceRate": "51.5%"
  },
  {
    "id": "house-robber-circular",
    "title": "House Robber II (Circular)",
    "slug": "house-robber-circular",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "ApexSystems",
      "QuantLabs"
    ],
    "description": "Houses are arranged in a circle so the first and last houses are adjacent. Given `nums`, return the maximum amount you can collect without taking from two adjacent houses.",
    "constraints": [
      "1 <= nums.length <= 100",
      "0 <= nums[i] <= 1000"
    ],
    "examples": [
      {
        "input": "2 3 2",
        "output": "3"
      },
      {
        "input": "1 2 3 1",
        "output": "4"
      }
    ],
    "starterTemplates": {
      "python": "# House Robber II (Circular) - Read input from stdin\n# Format: single line of space-separated non-negative integers\nimport sys\n\ndef rob_circular(nums):\n    # TODO: Solve circular house robber by splitting into two linear subproblems\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(rob_circular(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint robCircular(const vector<int>& nums) {\n    // TODO: Solve circular house robber by splitting into two linear subproblems\n    return 0;\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    if (!a.empty()) cout << robCircular(a) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction robCircular(nums) {\n  // TODO: Solve circular house robber by splitting into two linear subproblems\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(robCircular(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "house-robber-circular-1",
        "name": "Three Circular",
        "stdin": "2 3 2",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "house-robber-circular-2",
        "name": "Four Circular",
        "stdin": "1 2 3 1",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "house-robber-circular-3",
        "name": "Single House",
        "stdin": "9",
        "expectedStdout": "9",
        "isHidden": true
      }
    ],
    "hints": [
      "Take the maximum of linear House Robber on `nums[:-1]` and `nums[1:]` (handling `n == 1` directly)."
    ],
    "acceptanceRate": "42.3%"
  },
  {
    "id": "decode-ways-count",
    "title": "Decode Ways",
    "slug": "decode-ways-count",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming"
    ],
    "companyTags": [
      "NexaTech",
      "CloudCore"
    ],
    "description": "A message of letters `A-Z` is encoded as `'1'` through `'26'`. Given a digit string `s`, return the total number of ways to decode it.",
    "constraints": [
      "1 <= s.length <= 100",
      "s contains only digits."
    ],
    "examples": [
      {
        "input": "12",
        "output": "2"
      },
      {
        "input": "226",
        "output": "3"
      },
      {
        "input": "06",
        "output": "0"
      }
    ],
    "starterTemplates": {
      "python": "# Decode Ways - Read input from stdin\n# Format: single digit string s\nimport sys\n\ndef num_decodings(s):\n    # TODO: Count valid decodings via 1D DP\n    return 0\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    if s: print(num_decodings(s))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nint numDecodings(const string& s) {\n    // TODO: Count valid decodings via 1D DP\n    return 0;\n}\n\nint main() {\n    string s;\n    if (cin >> s) cout << numDecodings(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction numDecodings(s) {\n  // TODO: Count valid decodings via 1D DP\n  return 0;\n}\n\nconst s = fs.readFileSync(0, 'utf-8').trim();\nif (s) console.log(numDecodings(s));\n"
    },
    "testCases": [
      {
        "id": "decode-ways-count-1",
        "name": "Two Ways",
        "stdin": "12",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "decode-ways-count-2",
        "name": "Three Ways",
        "stdin": "226",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "decode-ways-count-3",
        "name": "Leading Zero",
        "stdin": "06",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "`dp[i]` sums `dp[i - 1]` (if `s[i - 1] != '0'`) and `dp[i - 2]` (if `10 <= int(s[i-2:i]) <= 26`)."
    ],
    "acceptanceRate": "35.4%"
  },
  {
    "id": "longest-increasing-subseq",
    "title": "Longest Increasing Subsequence",
    "slug": "longest-increasing-subseq",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming",
      "Binary Search"
    ],
    "companyTags": [
      "DataGrid",
      "QuantLabs",
      "FinScale"
    ],
    "description": "Given an integer array `nums`, return the length of the longest strictly increasing subsequence.",
    "constraints": [
      "1 <= nums.length <= 2500",
      "-10^4 <= nums[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "10 9 2 5 3 7 101 18",
        "output": "4",
        "explanation": "[2, 3, 7, 101] has length 4."
      }
    ],
    "starterTemplates": {
      "python": "# Longest Increasing Subsequence - Read input from stdin\n# Format: single line of space-separated integers nums\nimport sys\n\ndef length_of_lis(nums):\n    # TODO: Return length of longest strictly increasing subsequence\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(length_of_lis(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint lengthOfLIS(const vector<int>& nums) {\n    // TODO: Return length of longest strictly increasing subsequence\n    return 0;\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    if (!a.empty()) cout << lengthOfLIS(a) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction lengthOfLIS(nums) {\n  // TODO: Return length of longest strictly increasing subsequence\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(lengthOfLIS(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "longest-increasing-subseq-1",
        "name": "Length Four",
        "stdin": "10 9 2 5 3 7 101 18",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "longest-increasing-subseq-2",
        "name": "All Equal",
        "stdin": "7 7 7 7",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "longest-increasing-subseq-3",
        "name": "Mixed",
        "stdin": "0 1 0 3 2 3",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "Maintain a `tails` array and binary search insertion index in `O(n log n)`, or use `O(n^2)` DP."
    ],
    "acceptanceRate": "55.9%"
  },
  {
    "id": "partition-equal-subset-sum",
    "title": "Partition Equal Subset Sum",
    "slug": "partition-equal-subset-sum",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "ByteWorks",
      "ApexSystems"
    ],
    "description": "Given an integer array `nums` of positive integers, print `true` if you can partition `nums` into two subsets with equal sum, or `false` otherwise.",
    "constraints": [
      "1 <= nums.length <= 200",
      "1 <= nums[i] <= 100"
    ],
    "examples": [
      {
        "input": "1 5 11 5",
        "output": "true"
      },
      {
        "input": "1 2 3 5",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Partition Equal Subset Sum - Read input from stdin\n# Format: single line of space-separated positive integers\nimport sys\n\ndef can_partition(nums):\n    # TODO: 0/1 knapsack subset sum for total // 2\n    return False\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print('true' if can_partition(list(map(int, raw.split()))) else 'false')\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <numeric>\nusing namespace std;\n\nbool canPartition(const vector<int>& nums) {\n    // TODO: 0/1 knapsack subset sum for total / 2\n    return false;\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    if (!a.empty()) cout << (canPartition(a) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction canPartition(nums) {\n  // TODO: 0/1 knapsack subset sum for total / 2\n  return false;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(canPartition(raw.split(/\\s+/).map(Number)) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "partition-equal-subset-sum-1",
        "name": "Equal Split",
        "stdin": "1 5 11 5",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "partition-equal-subset-sum-2",
        "name": "Odd Sum",
        "stdin": "1 2 3 5",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "partition-equal-subset-sum-3",
        "name": "Even Unsplittable",
        "stdin": "2 2 3 5",
        "expectedStdout": "false",
        "isHidden": true
      }
    ],
    "hints": [
      "If total sum is odd return false; otherwise solve 0/1 knapsack subset sum for `target = total // 2`."
    ],
    "acceptanceRate": "46.7%"
  },
  {
    "id": "unique-grid-paths",
    "title": "Unique Paths in Grid",
    "slug": "unique-grid-paths",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "Math",
      "Dynamic Programming",
      "Matrix"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech"
    ],
    "description": "A robot starts at `(0, 0)` on an `m x n` grid and can only move either down or right. Return the number of unique paths to reach `(m - 1, n - 1)`.\n\nInput is a single line `m n`.",
    "constraints": [
      "1 <= m, n <= 100",
      "Answer fits in a 64-bit integer for provided constraints."
    ],
    "examples": [
      {
        "input": "3 7",
        "output": "28"
      },
      {
        "input": "3 2",
        "output": "3"
      }
    ],
    "starterTemplates": {
      "python": "# Unique Paths in Grid - Read input from stdin\n# Format: two integers m n\nimport sys\n\ndef unique_paths(m, n):\n    # TODO: Count unique down/right paths in m x n grid\n    return 0\n\nif __name__ == '__main__':\n    d = sys.stdin.read().split()\n    if len(d) >= 2: print(unique_paths(int(d[0]), int(d[1])))\n",
      "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nlong long uniquePaths(int m, int n) {\n    // TODO: Count unique down/right paths in m x n grid\n    return 0;\n}\n\nint main() {\n    int m, n;\n    if (cin >> m >> n) cout << uniquePaths(m, n) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction uniquePaths(m, n) {\n  // TODO: Count unique down/right paths in m x n grid\n  return 0;\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) console.log(uniquePaths(d[0], d[1]));\n"
    },
    "testCases": [
      {
        "id": "unique-grid-paths-1",
        "name": "3x7 Grid",
        "stdin": "3 7",
        "expectedStdout": "28",
        "isHidden": false
      },
      {
        "id": "unique-grid-paths-2",
        "name": "3x2 Grid",
        "stdin": "3 2",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "unique-grid-paths-3",
        "name": "1x5 Grid",
        "stdin": "1 5",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Use 2D/1D DP `dp[j] += dp[j - 1]` or combinatorics `C(m + n - 2, m - 1)`."
    ],
    "acceptanceRate": "64.8%"
  },
  {
    "id": "longest-common-subsequence",
    "title": "Longest Common Subsequence",
    "slug": "longest-common-subsequence",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming"
    ],
    "companyTags": [
      "FinScale",
      "ByteWorks"
    ],
    "description": "Given two strings `text1` and `text2`, return the length of their longest common subsequence.\n\nInput line 1 contains `text1`; line 2 contains `text2`.",
    "constraints": [
      "1 <= text1.length, text2.length <= 1000",
      "Both strings contain lowercase English letters."
    ],
    "examples": [
      {
        "input": "abcde\nace",
        "output": "3"
      },
      {
        "input": "abc\ndef",
        "output": "0"
      }
    ],
    "starterTemplates": {
      "python": "# Longest Common Subsequence - Read input from stdin\n# Format: line 1 = text1, line 2 = text2\nimport sys\n\ndef longest_common_subsequence(text1, text2):\n    # TODO: Compute LCS length using DP\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2: print(longest_common_subsequence(lines[0].strip(), lines[1].strip()))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint longestCommonSubsequence(const string& a, const string& b) {\n    // TODO: Compute LCS length using DP\n    return 0;\n}\n\nint main() {\n    string a, b;\n    if (getline(cin, a) && getline(cin, b)) cout << longestCommonSubsequence(a, b) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction longestCommonSubsequence(text1, text2) {\n  // TODO: Compute LCS length using DP\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) console.log(longestCommonSubsequence(lines[0].trim(), lines[1].trim()));\n"
    },
    "testCases": [
      {
        "id": "longest-common-subsequence-1",
        "name": "Length Three",
        "stdin": "abcde\nace",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "longest-common-subsequence-2",
        "name": "Disjoint",
        "stdin": "abc\ndef",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "longest-common-subsequence-3",
        "name": "Identical",
        "stdin": "cortex\ncortex",
        "expectedStdout": "6",
        "isHidden": true
      }
    ],
    "hints": [
      "Use 2D DP: if `text1[i] == text2[j]`, `dp[i][j] = 1 + dp[i-1][j-1]`, else `max(dp[i-1][j], dp[i][j-1])`."
    ],
    "acceptanceRate": "57.8%"
  },
  {
    "id": "coin-change-ways-count",
    "title": "Coin Change Combinations",
    "slug": "coin-change-ways-count",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "QuantLabs",
      "FinScale"
    ],
    "description": "Given distinct coin denominations `coins` and a target `amount`, return the number of combinations (order-independent) that make up `amount`.\n\nInput line 1 contains space-separated `coins`; line 2 contains `amount`.",
    "constraints": [
      "1 <= coins.length <= 300",
      "0 <= amount <= 5000"
    ],
    "examples": [
      {
        "input": "1 2 5\n5",
        "output": "4",
        "explanation": "5, 2+2+1, 2+1+1+1, 1+1+1+1+1"
      }
    ],
    "starterTemplates": {
      "python": "# Coin Change Combinations - Read input from stdin\n# Format: line 1 = coin denominations, line 2 = amount\nimport sys\n\ndef change_ways(amount, coins):\n    # TODO: Count distinct coin combinations summing to amount\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(change_ways(int(lines[1]), list(map(int, lines[0].split()))))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nlong long changeWays(int amount, const vector<int>& coins) {\n    // TODO: Count distinct coin combinations summing to amount\n    return 0;\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> coins; int c;\n    while (iss >> c) coins.push_back(c);\n    int amt;\n    if (cin >> amt) cout << changeWays(amt, coins) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction changeWays(amount, coins) {\n  // TODO: Count distinct coin combinations summing to amount\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(changeWays(Number(lines[1].trim()), lines[0].trim().split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "coin-change-ways-count-1",
        "name": "Four Ways",
        "stdin": "1 2 5\n5",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "coin-change-ways-count-2",
        "name": "Impossible",
        "stdin": "2\n3",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "coin-change-ways-count-3",
        "name": "Zero Amount",
        "stdin": "1 2\n0",
        "expectedStdout": "1",
        "isHidden": true
      }
    ],
    "hints": [
      "Loop over each coin in the outer loop and `a` from `coin..amount` in the inner loop to count combinations without order duplicates."
    ],
    "acceptanceRate": "64.4%"
  },
  {
    "id": "word-break-segmentation",
    "title": "Word Break",
    "slug": "word-break-segmentation",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming",
      "Hash Table"
    ],
    "companyTags": [
      "CloudCore",
      "ApexSystems"
    ],
    "description": "Given a string `s` and a dictionary of space-separated words `wordDict`, print `true` if `s` can be segmented into a sequence of one or more dictionary words, or `false` otherwise.\n\nInput line 1 contains `s`; line 2 contains `wordDict`.",
    "constraints": [
      "1 <= s.length <= 300",
      "1 <= wordDict.length <= 1000"
    ],
    "examples": [
      {
        "input": "applepenapple\napple pen",
        "output": "true"
      },
      {
        "input": "catsandog\ncats dog sand and cat",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Word Break - Read input from stdin\n# Format: line 1 = string s, line 2 = space-separated wordDict\nimport sys\n\ndef word_break(s, word_dict):\n    # TODO: Return True if s can be segmented into word_dict words\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print('true' if word_break(lines[0].strip(), lines[1].split()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <unordered_set>\nusing namespace std;\n\nbool wordBreak(const string& s, const vector<string>& wordDict) {\n    // TODO: Return true if s can be segmented into wordDict words\n    return false;\n}\n\nint main() {\n    string s, l2;\n    if (!getline(cin, s) || !getline(cin, l2)) return 0;\n    istringstream iss(l2);\n    vector<string> dict; string w;\n    while (iss >> w) dict.push_back(w);\n    cout << (wordBreak(s, dict) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction wordBreak(s, wordDict) {\n  // TODO: Return true if s can be segmented into wordDict words\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(wordBreak(lines[0].trim(), lines[1].trim().split(/\\s+/)) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "word-break-segmentation-1",
        "name": "Two Words",
        "stdin": "applepenapple\napple pen",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "word-break-segmentation-2",
        "name": "Unsplittable",
        "stdin": "catsandog\ncats dog sand and cat",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "word-break-segmentation-3",
        "name": "Reused Word",
        "stdin": "abab\nab",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "`dp[i]` is true if there exists `j < i` with `dp[j]` true and `s[j:i]` in `wordDict`."
    ],
    "acceptanceRate": "47.2%"
  },
  {
    "id": "jump-game-min-jumps",
    "title": "Jump Game II (Minimum Jumps)",
    "slug": "jump-game-min-jumps",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Greedy",
    "tags": [
      "Array",
      "Greedy",
      "Dynamic Programming"
    ],
    "companyTags": [
      "ByteWorks",
      "DataGrid"
    ],
    "description": "Given an array of non-negative integers `nums` where `nums[i]` is the maximum jump length from index `i`, return the minimum number of jumps needed to reach the last index (guaranteed reachable).",
    "constraints": [
      "1 <= nums.length <= 10^4",
      "0 <= nums[i] <= 1000"
    ],
    "examples": [
      {
        "input": "2 3 1 1 4",
        "output": "2"
      }
    ],
    "starterTemplates": {
      "python": "# Jump Game II (Minimum Jumps) - Read input from stdin\n# Format: single line of space-separated non-negative integers\nimport sys\n\ndef jump(nums):\n    # TODO: Return minimum jumps to reach last index\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(jump(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint jump(const vector<int>& nums) {\n    // TODO: Return minimum jumps to reach last index\n    return 0;\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    if (!a.empty()) cout << jump(a) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction jump(nums) {\n  // TODO: Return minimum jumps to reach last index\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(jump(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "jump-game-min-jumps-1",
        "name": "Two Jumps",
        "stdin": "2 3 1 1 4",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "jump-game-min-jumps-2",
        "name": "Single Element",
        "stdin": "0",
        "expectedStdout": "0",
        "isHidden": false
      },
      {
        "id": "jump-game-min-jumps-3",
        "name": "Four Jumps",
        "stdin": "1 2 1 1 1",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Greedily track current jump boundary `cur_end` and `farthest` reachable index; increment jumps whenever `i == cur_end`."
    ],
    "acceptanceRate": "40.7%"
  },
  {
    "id": "gas-station-circuit",
    "title": "Gas Station Circuit",
    "slug": "gas-station-circuit",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Greedy",
    "tags": [
      "Array",
      "Greedy"
    ],
    "companyTags": [
      "FinScale",
      "NexaTech"
    ],
    "description": "There are `n` gas stations along a circular route. Station `i` provides `gas[i]` fuel, and it costs `cost[i]` fuel to travel to `(i + 1) % n`.\n\nReturn the unique starting station index if you can travel around the circuit once clockwise, or `-1` if impossible.\n\nInput line 1 contains space-separated `gas`; line 2 contains space-separated `cost`.",
    "constraints": [
      "1 <= n <= 10^5",
      "0 <= gas[i], cost[i] <= 10^4"
    ],
    "examples": [
      {
        "input": "1 2 3 4 5\n3 4 5 1 2",
        "output": "3"
      },
      {
        "input": "2 3 4\n3 4 3",
        "output": "-1"
      }
    ],
    "starterTemplates": {
      "python": "# Gas Station Circuit - Read input from stdin\n# Format: line 1 = gas array, line 2 = cost array\nimport sys\n\ndef can_complete_circuit(gas, cost):\n    # TODO: Return starting index or -1 in O(n)\n    return -1\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(can_complete_circuit(list(map(int, lines[0].split())), list(map(int, lines[1].split()))))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nint canCompleteCircuit(const vector<int>& gas, const vector<int>& cost) {\n    // TODO: Return starting index or -1 in O(n)\n    return -1;\n}\n\nint main() {\n    string l1, l2;\n    if (!getline(cin, l1) || !getline(cin, l2)) return 0;\n    vector<int> g, c; int x;\n    istringstream i1(l1), i2(l2);\n    while (i1 >> x) g.push_back(x);\n    while (i2 >> x) c.push_back(x);\n    cout << canCompleteCircuit(g, c) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction canCompleteCircuit(gas, cost) {\n  // TODO: Return starting index or -1 in O(n)\n  return -1;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(canCompleteCircuit(lines[0].trim().split(/\\s+/).map(Number), lines[1].trim().split(/\\s+/).map(Number)));\n}\n"
    },
    "testCases": [
      {
        "id": "gas-station-circuit-1",
        "name": "Start Three",
        "stdin": "1 2 3 4 5\n3 4 5 1 2",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "gas-station-circuit-2",
        "name": "Impossible",
        "stdin": "2 3 4\n3 4 3",
        "expectedStdout": "-1",
        "isHidden": false
      },
      {
        "id": "gas-station-circuit-3",
        "name": "Start Four",
        "stdin": "5 1 2 3 4\n4 4 1 5 1",
        "expectedStdout": "4",
        "isHidden": true
      }
    ],
    "hints": [
      "If `sum(gas) < sum(cost)` return `-1`; otherwise reset candidate start whenever running tank drops below `0`."
    ],
    "acceptanceRate": "45.8%"
  },
  {
    "id": "task-scheduler-cooldown",
    "title": "Task Scheduler With Cooldown",
    "slug": "task-scheduler-cooldown",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Greedy",
    "tags": [
      "Array",
      "Greedy",
      "Heap",
      "Hash Table"
    ],
    "companyTags": [
      "CloudCore",
      "ApexSystems"
    ],
    "description": "Given a list of CPU tasks (uppercase letters) and a cooldown `n` between two identical tasks, return the minimum number of intervals needed to finish all tasks (one task or idle per interval).\n\nInput line 1 contains space-separated task characters; line 2 contains `n`.",
    "constraints": [
      "1 <= tasks.length <= 10^4",
      "0 <= n <= 100"
    ],
    "examples": [
      {
        "input": "A A A B B B\n2",
        "output": "8"
      }
    ],
    "starterTemplates": {
      "python": "# Task Scheduler With Cooldown - Read input from stdin\n# Format: line 1 = space-separated task chars, line 2 = cooldown n\nimport sys\n\ndef least_interval(tasks, n):\n    # TODO: Return minimum CPU intervals required\n    return len(tasks)\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        print(least_interval(lines[0].split(), int(lines[1])))\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint leastInterval(const vector<char>& tasks, int n) {\n    // TODO: Return minimum CPU intervals required\n    return (int)tasks.size();\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<char> tasks; char c;\n    while (iss >> c) tasks.push_back(c);\n    int n;\n    if (cin >> n) cout << leastInterval(tasks, n) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction leastInterval(tasks, n) {\n  // TODO: Return minimum CPU intervals required\n  return tasks.length;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  console.log(leastInterval(lines[0].trim().split(/\\s+/), Number(lines[1].trim())));\n}\n"
    },
    "testCases": [
      {
        "id": "task-scheduler-cooldown-1",
        "name": "Cooldown Two",
        "stdin": "A A A B B B\n2",
        "expectedStdout": "8",
        "isHidden": false
      },
      {
        "id": "task-scheduler-cooldown-2",
        "name": "Zero Cooldown",
        "stdin": "A A A B B B\n0",
        "expectedStdout": "6",
        "isHidden": false
      },
      {
        "id": "task-scheduler-cooldown-3",
        "name": "Extra Tasks",
        "stdin": "A A A B B B C D E F\n2",
        "expectedStdout": "10",
        "isHidden": true
      }
    ],
    "hints": [
      "The bottleneck is the most frequent task(s): `max(len(tasks), (maxFreq - 1) * (n + 1) + countOfMaxFreq)`."
    ],
    "acceptanceRate": "60.5%"
  },
  {
    "id": "combination-sum-targets",
    "title": "Combination Sum",
    "slug": "combination-sum-targets",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Backtracking",
    "tags": [
      "Array",
      "Backtracking"
    ],
    "companyTags": [
      "ByteWorks",
      "QuantLabs"
    ],
    "description": "Given an array of distinct positive integers `candidates` and a `target`, find all unique combinations where chosen numbers sum to `target` (each candidate may be chosen unlimited times).\n\nPrint each combination sorted non-decreasing, and print all combinations in lexicographical order one per line, or `NONE` if none exist.\n\nInput line 1 contains `candidates`; line 2 contains `target`.",
    "constraints": [
      "1 <= candidates.length <= 30",
      "2 <= candidates[i] <= 40",
      "1 <= target <= 40"
    ],
    "examples": [
      {
        "input": "2 3 6 7\n7",
        "output": "2 2 3\n7"
      }
    ],
    "starterTemplates": {
      "python": "# Combination Sum - Read input from stdin\n# Format: line 1 = distinct positive candidates, line 2 = target\nimport sys\n\ndef combination_sum(candidates, target):\n    # TODO: Return sorted combinations summing to target\n    return []\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        res = combination_sum(list(map(int, lines[0].split())), int(lines[1]))\n        print('\\n'.join(' '.join(map(str, c)) for c in res) if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<vector<int>> combinationSum(vector<int>& cands, int target) {\n    // TODO: Return sorted combinations summing to target\n    return {};\n}\n\nint main() {\n    string line;\n    if (!getline(cin, line)) return 0;\n    istringstream iss(line);\n    vector<int> cands; int x;\n    while (iss >> x) cands.push_back(x);\n    int target;\n    if (cin >> target) {\n        auto res = combinationSum(cands, target);\n        if (res.empty()) cout << \"NONE\\n\";\n        else for (const auto& c : res) {\n            for (size_t i = 0; i < c.size(); i++) { if (i) cout << \" \"; cout << c[i]; }\n            cout << \"\\n\";\n        }\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction combinationSum(candidates, target) {\n  // TODO: Return sorted combinations summing to target\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const res = combinationSum(lines[0].trim().split(/\\s+/).map(Number), Number(lines[1].trim()));\n  console.log(res.length ? res.map((c) => c.join(' ')).join('\\n') : 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "combination-sum-targets-1",
        "name": "Target Seven",
        "stdin": "2 3 6 7\n7",
        "expectedStdout": "2 2 3\n7",
        "isHidden": false
      },
      {
        "id": "combination-sum-targets-2",
        "name": "Target Eight",
        "stdin": "2 3 5\n8",
        "expectedStdout": "2 2 2 2\n2 3 3\n3 5",
        "isHidden": false
      },
      {
        "id": "combination-sum-targets-3",
        "name": "Impossible",
        "stdin": "2\n1",
        "expectedStdout": "NONE",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort `candidates` and backtrack with index `i` (allowing reuse of `i`) while pruning when remaining < `candidates[j]`."
    ],
    "acceptanceRate": "72.7%"
  },
  {
    "id": "permutations-lex-order",
    "title": "All Permutations in Lexicographical Order",
    "slug": "permutations-lex-order",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Backtracking",
    "tags": [
      "Array",
      "Backtracking"
    ],
    "companyTags": [
      "ApexSystems",
      "NexaTech"
    ],
    "description": "Given an array `nums` of distinct integers, generate all possible permutations and print them in lexicographical order, one space-separated permutation per line.",
    "constraints": [
      "1 <= nums.length <= 6",
      "-10 <= nums[i] <= 10"
    ],
    "examples": [
      {
        "input": "1 2 3",
        "output": "1 2 3\n1 3 2\n2 1 3\n2 3 1\n3 1 2\n3 2 1"
      }
    ],
    "starterTemplates": {
      "python": "# All Permutations in Lexicographical Order - Read input from stdin\n# Format: single line of distinct space-separated integers\nimport sys\n\ndef permute(nums):\n    # TODO: Generate all permutations in lexicographical order\n    return []\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw:\n        for p in permute(list(map(int, raw.split()))):\n            print(' '.join(map(str, p)))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<vector<int>> permute(vector<int>& nums) {\n    // TODO: Generate all permutations in lexicographical order\n    return {};\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    for (const auto& p : permute(a)) {\n        for (size_t i = 0; i < p.size(); i++) { if (i) cout << \" \"; cout << p[i]; }\n        cout << \"\\n\";\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction permute(nums) {\n  // TODO: Generate all permutations in lexicographical order\n  return [];\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) {\n  for (const p of permute(raw.split(/\\s+/).map(Number))) console.log(p.join(' '));\n}\n"
    },
    "testCases": [
      {
        "id": "permutations-lex-order-1",
        "name": "Three Elements",
        "stdin": "1 2 3",
        "expectedStdout": "1 2 3\n1 3 2\n2 1 3\n2 3 1\n3 1 2\n3 2 1",
        "isHidden": false
      },
      {
        "id": "permutations-lex-order-2",
        "name": "Unsorted Input",
        "stdin": "2 1",
        "expectedStdout": "1 2\n2 1",
        "isHidden": false
      },
      {
        "id": "permutations-lex-order-3",
        "name": "Single Element",
        "stdin": "7",
        "expectedStdout": "7",
        "isHidden": true
      }
    ],
    "hints": [
      "Sort `nums` first, then backtrack with a `used` boolean array picking unused elements in order."
    ],
    "acceptanceRate": "79.3%"
  },
  {
    "id": "n-queens-count",
    "title": "N-Queens Solutions Count",
    "slug": "n-queens-count",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Backtracking",
    "tags": [
      "Backtracking"
    ],
    "companyTags": [
      "DataGrid",
      "CloudCore"
    ],
    "description": "Given an integer `n`, return the total number of distinct ways to place `n` queens on an `n x n` chessboard such that no two queens attack each other (same row, column, or diagonal).",
    "constraints": [
      "1 <= n <= 10",
      "Each row and column contains exactly one queen."
    ],
    "examples": [
      {
        "input": "4",
        "output": "2"
      },
      {
        "input": "1",
        "output": "1"
      }
    ],
    "starterTemplates": {
      "python": "# N-Queens Solutions Count - Read input from stdin\n# Format: single integer n\nimport sys\n\ndef total_n_queens(n):\n    # TODO: Count distinct valid N-Queens placements\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(total_n_queens(int(raw)))\n",
      "cpp": "#include <iostream>\nusing namespace std;\n\nint totalNQueens(int n) {\n    // TODO: Count distinct valid N-Queens placements\n    return 0;\n}\n\nint main() {\n    int n;\n    if (cin >> n) cout << totalNQueens(n) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction totalNQueens(n) {\n  // TODO: Count distinct valid N-Queens placements\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(totalNQueens(Number(raw)));\n"
    },
    "testCases": [
      {
        "id": "n-queens-count-1",
        "name": "Four Queens",
        "stdin": "4",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "n-queens-count-2",
        "name": "One Queen",
        "stdin": "1",
        "expectedStdout": "1",
        "isHidden": false
      },
      {
        "id": "n-queens-count-3",
        "name": "Eight Queens",
        "stdin": "8",
        "expectedStdout": "92",
        "isHidden": true
      }
    ],
    "hints": [
      "Place one queen per row while tracking occupied columns, `(row - col)` diagonals, and `(row + col)` anti-diagonals."
    ],
    "acceptanceRate": "74.9%"
  },
  {
    "id": "k-closest-points-origin",
    "title": "K Closest Points to Origin",
    "slug": "k-closest-points-origin",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Heap",
    "tags": [
      "Array",
      "Heap",
      "Sorting"
    ],
    "companyTags": [
      "FinScale",
      "ByteWorks"
    ],
    "description": "Given `n` 2D points `(x, y)` and an integer `k`, find the `k` points closest to the origin `(0, 0)` by Euclidean distance.\n\nPrint the `k` closest points sorted by `(x^2 + y^2, x, y)` ascending, one `x y` pair per line.\n\nInput starts with `n k`, followed by `n` lines of `x y`.",
    "constraints": [
      "1 <= k <= n <= 10^4",
      "-10^4 <= x, y <= 10^4"
    ],
    "examples": [
      {
        "input": "2 1\n1 3\n-2 2",
        "output": "-2 2"
      }
    ],
    "starterTemplates": {
      "python": "# K Closest Points to Origin - Read input from stdin\n# Format: n k followed by n lines of x y\nimport sys\n\ndef k_closest(points, k):\n    # TODO: Return k closest points sorted by (x^2 + y^2, x, y)\n    return points[:k]\n\nif __name__ == '__main__':\n    d = list(map(int, sys.stdin.read().split()))\n    if len(d) >= 2:\n        n, k = d[0], d[1]\n        pts = [[d[2 + 2 * i], d[3 + 2 * i]] for i in range(n)]\n        for x, y in k_closest(pts, k):\n            print(f\"{x} {y}\")\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<pair<int, int>> kClosest(vector<pair<int, int>>& pts, int k) {\n    // TODO: Return k closest points sorted by (x^2 + y^2, x, y)\n    if ((int)pts.size() > k) pts.resize(k);\n    return pts;\n}\n\nint main() {\n    int n, k;\n    if (!(cin >> n >> k)) return 0;\n    vector<pair<int, int>> pts(n);\n    for (int i = 0; i < n; i++) cin >> pts[i].first >> pts[i].second;\n    for (const auto& p : kClosest(pts, k)) cout << p.first << \" \" << p.second << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction kClosest(points, k) {\n  // TODO: Return k closest points sorted by (x^2 + y^2, x, y)\n  return points.slice(0, k);\n}\n\nconst d = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/).filter(Boolean).map(Number);\nif (d.length >= 2) {\n  const [n, k] = d;\n  const pts = [];\n  for (let i = 0; i < n; i++) pts.push([d[2 + 2 * i], d[3 + 2 * i]]);\n  for (const [x, y] of kClosest(pts, k)) console.log(`${x} ${y}`);\n}\n"
    },
    "testCases": [
      {
        "id": "k-closest-points-origin-1",
        "name": "Closest One",
        "stdin": "2 1\n1 3\n-2 2",
        "expectedStdout": "-2 2",
        "isHidden": false
      },
      {
        "id": "k-closest-points-origin-2",
        "name": "Closest Two",
        "stdin": "3 2\n3 3\n5 -1\n-2 4",
        "expectedStdout": "3 3\n-2 4",
        "isHidden": false
      },
      {
        "id": "k-closest-points-origin-3",
        "name": "Tie Break",
        "stdin": "2 2\n1 1\n-1 -1",
        "expectedStdout": "-1 -1\n1 1",
        "isHidden": true
      }
    ],
    "hints": [
      "Use squared Euclidean distance `x*x + y*y` with a max-heap of size `k` or partial sort."
    ],
    "acceptanceRate": "67.2%"
  },
  {
    "id": "trie-prefix-queries",
    "title": "Implement Trie Prefix Queries",
    "slug": "trie-prefix-queries",
    "difficulty": "Medium",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Intermediate",
    "category": "Trie",
    "tags": [
      "Trie",
      "String",
      "Design"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech",
      "ApexSystems"
    ],
    "description": "Implement a Trie supporting `insert word`, `search word`, and `startsWith prefix`.\n\nInput starts with `q`, followed by `q` operation lines. Print `true` or `false` on its own line for every `search` and `startsWith` query.",
    "constraints": [
      "1 <= q <= 3 * 10^4",
      "1 <= word.length <= 2000",
      "Words contain lowercase English letters."
    ],
    "examples": [
      {
        "input": "6\ninsert apple\nsearch apple\nsearch app\nstartsWith app\ninsert app\nsearch app",
        "output": "true\nfalse\ntrue\ntrue"
      }
    ],
    "starterTemplates": {
      "python": "# Implement Trie Prefix Queries - Read input from stdin\n# Format: q followed by q operations (insert w | search w | startsWith p)\nimport sys\n\ndef process_trie(ops):\n    # TODO: Implement Trie and return list of 'true'/'false' answers\n    return []\n\nif __name__ == '__main__':\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if lines:\n        q = int(lines[0])\n        for ans in process_trie(lines[1:1 + q]):\n            print(ans)\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nvector<string> processTrie(const vector<pair<string, string>>& ops) {\n    // TODO: Implement Trie and return 'true'/'false' answers\n    return {};\n}\n\nint main() {\n    int q;\n    if (!(cin >> q)) return 0;\n    vector<pair<string, string>> ops(q);\n    for (int i = 0; i < q; i++) cin >> ops[i].first >> ops[i].second;\n    for (const auto& ans : processTrie(ops)) cout << ans << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction processTrie(ops) {\n  // TODO: Implement Trie and return array of 'true'/'false' answers\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split(/\\r?\\n/).filter(Boolean);\nif (lines.length > 0) {\n  const q = Number(lines[0]);\n  for (const ans of processTrie(lines.slice(1, 1 + q))) console.log(ans);\n}\n"
    },
    "testCases": [
      {
        "id": "trie-prefix-queries-1",
        "name": "Apple Prefix",
        "stdin": "6\ninsert apple\nsearch apple\nsearch app\nstartsWith app\ninsert app\nsearch app",
        "expectedStdout": "true\nfalse\ntrue\ntrue",
        "isHidden": false
      },
      {
        "id": "trie-prefix-queries-2",
        "name": "Missing Prefix",
        "stdin": "3\ninsert cortex\nstartsWith cor\nstartsWith code",
        "expectedStdout": "true\nfalse",
        "isHidden": false
      },
      {
        "id": "trie-prefix-queries-3",
        "name": "Empty Search",
        "stdin": "2\nsearch a\nstartsWith a",
        "expectedStdout": "false\nfalse",
        "isHidden": true
      }
    ],
    "hints": [
      "Represent each Trie node with a 26-entry child array/map and an `is_end` boolean flag."
    ],
    "acceptanceRate": "66.5%"
  },
  {
    "id": "edit-distance-levenshtein",
    "title": "Edit Distance",
    "slug": "edit-distance-levenshtein",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming"
    ],
    "companyTags": [
      "QuantLabs",
      "ByteWorks",
      "CloudCore"
    ],
    "description": "Given two strings `word1` and `word2` (`EMPTY` denotes an empty string), return the minimum number of single-character operations (insert, delete, or replace) required to convert `word1` into `word2`.\n\nInput line 1 contains `word1`; line 2 contains `word2`.",
    "constraints": [
      "0 <= word1.length, word2.length <= 500",
      "Strings consist of lowercase English letters."
    ],
    "examples": [
      {
        "input": "horse\nros",
        "output": "3"
      },
      {
        "input": "intention\nexecution",
        "output": "5"
      }
    ],
    "starterTemplates": {
      "python": "# Edit Distance - Read input from stdin\n# Format: line 1 = word1 (or EMPTY), line 2 = word2 (or EMPTY)\nimport sys\n\ndef min_distance(w1, w2):\n    # TODO: Compute Levenshtein edit distance via DP\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        w1 = '' if lines[0].strip() == 'EMPTY' else lines[0].strip()\n        w2 = '' if lines[1].strip() == 'EMPTY' else lines[1].strip()\n        print(min_distance(w1, w2))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint minDistance(const string& w1, const string& w2) {\n    // TODO: Compute Levenshtein edit distance via DP\n    return 0;\n}\n\nint main() {\n    string a, b;\n    if (getline(cin, a) && getline(cin, b)) {\n        if (a == \"EMPTY\") a = \"\";\n        if (b == \"EMPTY\") b = \"\";\n        cout << minDistance(a, b) << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction minDistance(w1, w2) {\n  // TODO: Compute Levenshtein edit distance via DP\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const p = (l) => (l.trim() === 'EMPTY' ? '' : l.trim());\n  console.log(minDistance(p(lines[0]), p(lines[1])));\n}\n"
    },
    "testCases": [
      {
        "id": "edit-distance-levenshtein-1",
        "name": "Horse Ros",
        "stdin": "horse\nros",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "edit-distance-levenshtein-2",
        "name": "Intention Execution",
        "stdin": "intention\nexecution",
        "expectedStdout": "5",
        "isHidden": false
      },
      {
        "id": "edit-distance-levenshtein-3",
        "name": "Empty Source",
        "stdin": "EMPTY\nabc",
        "expectedStdout": "3",
        "isHidden": true
      }
    ],
    "hints": [
      "Classic 2D DP where `dp[i][j]` is the edit distance between `word1[:i]` and `word2[:j]`."
    ],
    "acceptanceRate": "57.3%"
  },
  {
    "id": "burst-balloons-dp",
    "title": "Burst Balloons",
    "slug": "burst-balloons-dp",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Dynamic Programming",
    "tags": [
      "Array",
      "Dynamic Programming"
    ],
    "companyTags": [
      "FinScale",
      "QuantLabs"
    ],
    "description": "You are given `n` balloons indexed `0..n-1`, each painted with a number `nums[i]`. Bursting balloon `i` earns `nums[i - 1] * nums[i] * nums[i + 1]` coins (out-of-bounds neighbors act as `1`).\n\nReturn the maximum coins you can collect by bursting all balloons wisely.",
    "constraints": [
      "1 <= nums.length <= 300",
      "0 <= nums[i] <= 100"
    ],
    "examples": [
      {
        "input": "3 1 5 8",
        "output": "167"
      }
    ],
    "starterTemplates": {
      "python": "# Burst Balloons - Read input from stdin\n# Format: single line of space-separated balloon values\nimport sys\n\ndef max_coins(nums):\n    # TODO: Interval DP choosing last balloon k in (l, r)\n    return 0\n\nif __name__ == '__main__':\n    raw = sys.stdin.read().strip()\n    if raw: print(max_coins(list(map(int, raw.split()))))\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint maxCoins(const vector<int>& nums) {\n    // TODO: Interval DP choosing last balloon k in (l, r)\n    return 0;\n}\n\nint main() {\n    vector<int> a; int x;\n    while (cin >> x) a.push_back(x);\n    if (!a.empty()) cout << maxCoins(a) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction maxCoins(nums) {\n  // TODO: Interval DP choosing last balloon k in (l, r)\n  return 0;\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nif (raw) console.log(maxCoins(raw.split(/\\s+/).map(Number)));\n"
    },
    "testCases": [
      {
        "id": "burst-balloons-dp-1",
        "name": "Four Balloons",
        "stdin": "3 1 5 8",
        "expectedStdout": "167",
        "isHidden": false
      },
      {
        "id": "burst-balloons-dp-2",
        "name": "Two Balloons",
        "stdin": "1 5",
        "expectedStdout": "10",
        "isHidden": false
      },
      {
        "id": "burst-balloons-dp-3",
        "name": "Single Balloon",
        "stdin": "7",
        "expectedStdout": "7",
        "isHidden": true
      }
    ],
    "hints": [
      "Pad `nums` with `1` at both ends and use interval DP `dp[l][r]` choosing which balloon `k` bursts **last** inside `(l, r)`."
    ],
    "acceptanceRate": "59.8%"
  },
  {
    "id": "distinct-subsequences-count",
    "title": "Distinct Subsequences",
    "slug": "distinct-subsequences-count",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming"
    ],
    "companyTags": [
      "DataGrid",
      "ApexSystems"
    ],
    "description": "Given two strings `s` and `t`, return the number of distinct subsequences of `s` which equal `t`.\n\nInput line 1 contains `s`; line 2 contains `t`.",
    "constraints": [
      "1 <= s.length, t.length <= 1000",
      "Answer fits in a 64-bit signed integer."
    ],
    "examples": [
      {
        "input": "rabbbit\nrabbit",
        "output": "3"
      },
      {
        "input": "babgbag\nbag",
        "output": "5"
      }
    ],
    "starterTemplates": {
      "python": "# Distinct Subsequences - Read input from stdin\n# Format: line 1 = string s, line 2 = string t\nimport sys\n\ndef num_distinct(s, t):\n    # TODO: Count distinct subsequences of s equal to t\n    return 0\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2: print(num_distinct(lines[0].strip(), lines[1].strip()))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nunsigned long long numDistinct(const string& s, const string& t) {\n    // TODO: Count distinct subsequences of s equal to t\n    return 0;\n}\n\nint main() {\n    string s, t;\n    if (getline(cin, s) && getline(cin, t)) cout << numDistinct(s, t) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction numDistinct(s, t) {\n  // TODO: Count distinct subsequences of s equal to t\n  return 0;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) console.log(numDistinct(lines[0].trim(), lines[1].trim()));\n"
    },
    "testCases": [
      {
        "id": "distinct-subsequences-count-1",
        "name": "Rabbit",
        "stdin": "rabbbit\nrabbit",
        "expectedStdout": "3",
        "isHidden": false
      },
      {
        "id": "distinct-subsequences-count-2",
        "name": "Bag",
        "stdin": "babgbag\nbag",
        "expectedStdout": "5",
        "isHidden": false
      },
      {
        "id": "distinct-subsequences-count-3",
        "name": "No Match",
        "stdin": "abc\nd",
        "expectedStdout": "0",
        "isHidden": true
      }
    ],
    "hints": [
      "Update 1D DP `dp[j] += dp[j - 1]` backward when `s[i - 1] == t[j - 1]`."
    ],
    "acceptanceRate": "47.7%"
  },
  {
    "id": "regular-expression-match",
    "title": "Regular Expression Matching",
    "slug": "regular-expression-match",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming"
    ],
    "companyTags": [
      "CloudCore",
      "NexaTech"
    ],
    "description": "Given an input string `s` and a pattern `p` supporting `.` (matches any single character) and `*` (matches zero or more of the preceding element), print `true` if `p` matches the entire string `s`, or `false` otherwise.\n\nInput line 1 contains `s`; line 2 contains `p`.",
    "constraints": [
      "1 <= s.length <= 20",
      "1 <= p.length <= 20"
    ],
    "examples": [
      {
        "input": "aa\na*",
        "output": "true"
      },
      {
        "input": "ab\n.*",
        "output": "true"
      },
      {
        "input": "aa\na",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Regular Expression Matching - Read input from stdin\n# Format: line 1 = string s, line 2 = pattern p\nimport sys\n\ndef is_match_regex(s, p):\n    # TODO: Implement '.' and '*' regex DP matcher\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2: print('true' if is_match_regex(lines[0].strip(), lines[1].strip()) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nbool isMatchRegex(const string& s, const string& p) {\n    // TODO: Implement '.' and '*' regex DP matcher\n    return false;\n}\n\nint main() {\n    string s, p;\n    if (getline(cin, s) && getline(cin, p)) cout << (isMatchRegex(s, p) ? \"true\" : \"false\") << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isMatchRegex(s, p) {\n  // TODO: Implement '.' and '*' regex DP matcher\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) console.log(isMatchRegex(lines[0].trim(), lines[1].trim()) ? 'true' : 'false');\n"
    },
    "testCases": [
      {
        "id": "regular-expression-match-1",
        "name": "Star Match",
        "stdin": "aa\na*",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "regular-expression-match-2",
        "name": "Dot Star",
        "stdin": "ab\n.*",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "regular-expression-match-3",
        "name": "Zero Prefix Star",
        "stdin": "aab\nc*a*b",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "Use 2D DP `dp[i][j]`: when `p[j - 1] == '*'`, either match 0 occurrences (`dp[i][j - 2]`) or match 1+ if `p[j - 2]` matches `s[i - 1]` (`dp[i - 1][j]`)."
    ],
    "acceptanceRate": "28.4%"
  },
  {
    "id": "longest-valid-parentheses",
    "title": "Longest Valid Parentheses",
    "slug": "longest-valid-parentheses",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming",
      "Stack"
    ],
    "companyTags": [
      "ByteWorks",
      "FinScale"
    ],
    "description": "Given a string containing just the characters `(` and `)`, return the length of the longest valid (well-formed) parentheses substring.",
    "constraints": [
      "0 <= s.length <= 3 * 10^4",
      "s[i] is '(' or ')'."
    ],
    "examples": [
      {
        "input": "(()",
        "output": "2"
      },
      {
        "input": ")()())",
        "output": "4"
      }
    ],
    "starterTemplates": {
      "python": "# Longest Valid Parentheses - Read input from stdin\n# Format: single parentheses string s\nimport sys\n\ndef longest_valid_parentheses(s):\n    # TODO: Return length of longest valid parentheses substring\n    return 0\n\nif __name__ == '__main__':\n    s = sys.stdin.read().strip()\n    print(longest_valid_parentheses(s))\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <stack>\n#include <algorithm>\nusing namespace std;\n\nint longestValidParentheses(const string& s) {\n    // TODO: Return length of longest valid parentheses substring\n    return 0;\n}\n\nint main() {\n    string s;\n    getline(cin, s);\n    cout << longestValidParentheses(s) << endl;\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction longestValidParentheses(s) {\n  // TODO: Return length of longest valid parentheses substring\n  return 0;\n}\n\nconsole.log(longestValidParentheses(fs.readFileSync(0, 'utf-8').trim()));\n"
    },
    "testCases": [
      {
        "id": "longest-valid-parentheses-1",
        "name": "Length Two",
        "stdin": "(()",
        "expectedStdout": "2",
        "isHidden": false
      },
      {
        "id": "longest-valid-parentheses-2",
        "name": "Length Four",
        "stdin": ")()())",
        "expectedStdout": "4",
        "isHidden": false
      },
      {
        "id": "longest-valid-parentheses-3",
        "name": "Nested",
        "stdin": "()(())",
        "expectedStdout": "6",
        "isHidden": true
      }
    ],
    "hints": [
      "Keep a stack of indices initialized with `[-1]` as the base boundary for valid substrings."
    ],
    "acceptanceRate": "34.8%"
  },
  {
    "id": "word-search-ii-trie",
    "title": "Word Search II",
    "slug": "word-search-ii-trie",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Trie",
    "tags": [
      "Array",
      "Matrix",
      "Trie",
      "Backtracking"
    ],
    "companyTags": [
      "QuantLabs",
      "CloudCore"
    ],
    "description": "Given an `R x C` board of lowercase letters and a list of dictionary words, find all words on the board formed from sequentially 4-adjacent cells (reusing a cell within the same word is forbidden).\n\nInput starts with `R C`, followed by `R` strings of length `C`, and a final line of space-separated `words`. Print all found words sorted alphabetically on one line separated by spaces, or `NONE` if none are found.",
    "constraints": [
      "1 <= R, C <= 12",
      "1 <= words.length <= 3 * 10^4",
      "1 <= words[i].length <= 10"
    ],
    "examples": [
      {
        "input": "4 4\noaan\netae\nihkr\niflv\noath pea eat rain",
        "output": "eat oath"
      }
    ],
    "starterTemplates": {
      "python": "# Word Search II - Read input from stdin\n# Format: R C, R row strings, final line space-separated words\nimport sys\n\ndef find_words(board, words):\n    # TODO: Build Trie of words and backtrack across board, return sorted found words\n    return []\n\nif __name__ == '__main__':\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if lines:\n        r, c = map(int, lines[0].split())\n        board = [list(lines[1 + i]) for i in range(r)]\n        words = lines[1 + r].split()\n        res = find_words(board, words)\n        print(' '.join(res) if res else 'NONE')\n",
      "cpp": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<string> findWords(vector<string>& board, const vector<string>& words) {\n    // TODO: Build Trie of words and backtrack across board, return sorted found words\n    return {};\n}\n\nint main() {\n    int r, c;\n    if (!(cin >> r >> c)) return 0;\n    vector<string> board(r);\n    for (int i = 0; i < r; i++) cin >> board[i];\n    string dummy; getline(cin, dummy);\n    string wline; getline(cin, wline);\n    istringstream iss(wline);\n    vector<string> words; string w;\n    while (iss >> w) words.push_back(w);\n    auto res = findWords(board, words);\n    if (res.empty()) cout << \"NONE\\n\";\n    else {\n        for (size_t i = 0; i < res.size(); i++) { if (i) cout << \" \"; cout << res[i]; }\n        cout << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction findWords(board, words) {\n  // TODO: Build Trie of words and backtrack across board, return sorted found words\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split(/\\r?\\n/).filter(Boolean);\nif (lines.length > 0) {\n  const [r] = lines[0].split(/\\s+/).map(Number);\n  const board = lines.slice(1, 1 + r).map((l) => l.split(''));\n  const words = lines[1 + r].split(/\\s+/);\n  const res = findWords(board, words);\n  console.log(res.length ? res.join(' ') : 'NONE');\n}\n"
    },
    "testCases": [
      {
        "id": "word-search-ii-trie-1",
        "name": "Two Found",
        "stdin": "4 4\noaan\netae\nihkr\niflv\noath pea eat rain",
        "expectedStdout": "eat oath",
        "isHidden": false
      },
      {
        "id": "word-search-ii-trie-2",
        "name": "None Found",
        "stdin": "2 2\nab\ncd\nabcd",
        "expectedStdout": "NONE",
        "isHidden": false
      },
      {
        "id": "word-search-ii-trie-3",
        "name": "Single Cell",
        "stdin": "1 1\na\na b",
        "expectedStdout": "a",
        "isHidden": true
      }
    ],
    "hints": [
      "Insert all words into a Trie and run DFS backtracking from each board cell guided by Trie transitions."
    ],
    "acceptanceRate": "36.6%"
  },
  {
    "id": "median-data-stream",
    "title": "Find Median From Data Stream",
    "slug": "median-data-stream",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Heap",
    "tags": [
      "Heap",
      "Design",
      "Sorting"
    ],
    "companyTags": [
      "FinScale",
      "QuantLabs",
      "DataGrid"
    ],
    "description": "Support streaming `add num` and `median` operations. For each `median` query, print the median of all added numbers so far formatted to 1 decimal place (`X.Y`).\n\nInput starts with `q`, followed by `q` operation lines (`add x` or `median`).",
    "constraints": [
      "1 <= q <= 5 * 10^4",
      "-10^5 <= x <= 10^5",
      "median is only queried when at least one number has been added."
    ],
    "examples": [
      {
        "input": "5\nadd 1\nadd 2\nmedian\nadd 3\nmedian",
        "output": "1.5\n2.0"
      }
    ],
    "starterTemplates": {
      "python": "# Find Median From Data Stream - Read input from stdin\n# Format: q followed by q operations (add x | median)\nimport sys\n\ndef process_median_stream(ops):\n    # TODO: Maintain two heaps and return formatted medians for 'median' queries\n    return []\n\nif __name__ == '__main__':\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if lines:\n        q = int(lines[0])\n        for ans in process_median_stream(lines[1:1 + q]):\n            print(ans)\n",
      "cpp": "#include <iostream>\n#include <vector>\n#include <string>\n#include <queue>\n#include <iomanip>\nusing namespace std;\n\nvector<double> processMedianStream(const vector<string>& ops) {\n    // TODO: Maintain two heaps and return medians for 'median' queries\n    return {};\n}\n\nint main() {\n    int q;\n    if (!(cin >> q)) return 0;\n    string dummy; getline(cin, dummy);\n    vector<string> ops(q);\n    for (int i = 0; i < q; i++) getline(cin, ops[i]);\n    cout << fixed << setprecision(1);\n    for (double m : processMedianStream(ops)) cout << m << \"\\n\";\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction processMedianStream(ops) {\n  // TODO: Maintain two heaps and return formatted medians ('X.Y')\n  return [];\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split(/\\r?\\n/).filter(Boolean);\nif (lines.length > 0) {\n  const q = Number(lines[0]);\n  for (const ans of processMedianStream(lines.slice(1, 1 + q))) console.log(ans);\n}\n"
    },
    "testCases": [
      {
        "id": "median-data-stream-1",
        "name": "Two Queries",
        "stdin": "5\nadd 1\nadd 2\nmedian\nadd 3\nmedian",
        "expectedStdout": "1.5\n2.0",
        "isHidden": false
      },
      {
        "id": "median-data-stream-2",
        "name": "Negatives",
        "stdin": "4\nadd -5\nmedian\nadd -1\nmedian",
        "expectedStdout": "-5.0\n-3.0",
        "isHidden": false
      },
      {
        "id": "median-data-stream-3",
        "name": "Duplicates",
        "stdin": "5\nadd 4\nadd 4\nadd 4\nadd 8\nmedian",
        "expectedStdout": "4.0",
        "isHidden": true
      }
    ],
    "hints": [
      "Balance a max-heap for the lower half and a min-heap for the upper half so their sizes differ by at most `1`."
    ],
    "acceptanceRate": "52.4%"
  },
  {
    "id": "wildcard-pattern-matching",
    "title": "Wildcard Pattern Matching",
    "slug": "wildcard-pattern-matching",
    "difficulty": "Hard",
    "track": "DSA",
    "topicCategory": "Algorithms",
    "level": "Advanced",
    "category": "Dynamic Programming",
    "tags": [
      "String",
      "Dynamic Programming",
      "Greedy"
    ],
    "companyTags": [
      "ApexSystems",
      "NexaTech"
    ],
    "description": "Given an input string `s` and a wildcard pattern `p` (`?` matches any single character, `*` matches any sequence of characters including empty), print `true` if `p` matches all of `s`, or `false` otherwise (`EMPTY` represents an empty string).\n\nInput line 1 contains `s`; line 2 contains `p`.",
    "constraints": [
      "0 <= s.length, p.length <= 2000",
      "s contains lowercase letters; p contains lowercase letters, '?', and '*'."
    ],
    "examples": [
      {
        "input": "aa\n*",
        "output": "true"
      },
      {
        "input": "cb\n?a",
        "output": "false"
      }
    ],
    "starterTemplates": {
      "python": "# Wildcard Pattern Matching - Read input from stdin\n# Format: line 1 = s (or EMPTY), line 2 = p (or EMPTY)\nimport sys\n\ndef is_match_wildcard(s, p):\n    # TODO: Implement '?' and '*' wildcard matching\n    return False\n\nif __name__ == '__main__':\n    lines = sys.stdin.read().splitlines()\n    if len(lines) >= 2:\n        s = '' if lines[0].strip() == 'EMPTY' else lines[0].strip()\n        p = '' if lines[1].strip() == 'EMPTY' else lines[1].strip()\n        print('true' if is_match_wildcard(s, p) else 'false')\n",
      "cpp": "#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nbool isMatchWildcard(const string& s, const string& p) {\n    // TODO: Implement '?' and '*' wildcard matching\n    return false;\n}\n\nint main() {\n    string s, p;\n    if (getline(cin, s) && getline(cin, p)) {\n        if (s == \"EMPTY\") s = \"\";\n        if (p == \"EMPTY\") p = \"\";\n        cout << (isMatchWildcard(s, p) ? \"true\" : \"false\") << endl;\n    }\n    return 0;\n}\n",
      "javascript": "const fs = require('fs');\n\nfunction isMatchWildcard(s, p) {\n  // TODO: Implement '?' and '*' wildcard matching\n  return false;\n}\n\nconst lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');\nif (lines.length >= 2) {\n  const parse = (l) => (l.trim() === 'EMPTY' ? '' : l.trim());\n  console.log(isMatchWildcard(parse(lines[0]), parse(lines[1])) ? 'true' : 'false');\n}\n"
    },
    "testCases": [
      {
        "id": "wildcard-pattern-matching-1",
        "name": "Star All",
        "stdin": "aa\n*",
        "expectedStdout": "true",
        "isHidden": false
      },
      {
        "id": "wildcard-pattern-matching-2",
        "name": "Mismatch",
        "stdin": "cb\n?a",
        "expectedStdout": "false",
        "isHidden": false
      },
      {
        "id": "wildcard-pattern-matching-3",
        "name": "Complex Star",
        "stdin": "adceb\n*a*b",
        "expectedStdout": "true",
        "isHidden": true
      }
    ],
    "hints": [
      "`dp[i][j]` is true for `*` if `dp[i - 1][j]` or `dp[i][j - 1]`, or use greedy backtracking on the most recent `*`."
    ],
    "acceptanceRate": "28.4%"
  }
];
