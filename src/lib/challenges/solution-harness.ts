import type { Challenge } from './challenges-data';
import { CHALLENGES } from './challenges-data';
import { getChallengeStarterTemplate } from './language-templates';

interface HarnessPair {
  starter: string;
  driver: string;
}

const OVERRIDE_HARNESS: Record<string, Record<string, HarnessPair>> = {
  'two-sum': {
    cpp: {
      starter: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        
    }
};`,
      driver: `#include <iostream>
#include <sstream>
#include <string>
#include <vector>
#include <unordered_map>
#include <algorithm>
using namespace std;

{{USER_CODE}}

int main() {
    string line1;
    if (!getline(cin, line1)) return 0;
    istringstream iss(line1);
    vector<int> nums;
    int val;
    while (iss >> val) nums.push_back(val);
    int target;
    if (!(cin >> target)) return 0;
    Solution sol;
    vector<int> res = sol.twoSum(nums, target);
    if (res.size() >= 2) {
        cout << "[" << res[0] << ", " << res[1] << "]" << endl;
    }
    return 0;
}`,
    },
    python: {
      starter: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        pass`,
      driver: `import sys
from typing import List, Optional

{{USER_CODE}}

if __name__ == '__main__':
    lines = sys.stdin.read().splitlines()
    if len(lines) >= 2:
        nums = list(map(int, lines[0].split()))
        target = int(lines[1])
        res = Solution().twoSum(nums, target)
        if res is not None and len(res) >= 2:
            print(f"[{res[0]}, {res[1]}]")`,
    },
    javascript: {
      starter: `class Solution {
  twoSum(nums, target) {
    
  }
}`,
      driver: `const fs = require('fs');

{{USER_CODE}}

const lines = fs.readFileSync(0, 'utf-8').trim().split('\\n');
if (lines.length >= 2) {
  const nums = lines[0].trim().split(/\\s+/).map(Number);
  const target = Number(lines[1].trim());
  const res = new Solution().twoSum(nums, target);
  if (Array.isArray(res) && res.length >= 2) {
    console.log(\`[\${res[0]}, \${res[1]}]\`);
  }
}`,
    },
  },
  'valid-palindrome': {
    cpp: {
      starter: `class Solution {
public:
    bool isPalindrome(string s) {
        
    }
};`,
      driver: `#include <iostream>
#include <string>
#include <cctype>
#include <algorithm>
using namespace std;

{{USER_CODE}}

int main() {
    string s;
    getline(cin, s);
    Solution sol;
    cout << (sol.isPalindrome(s) ? "true" : "false") << endl;
    return 0;
}`,
    },
    python: {
      starter: `class Solution:
    def isPalindrome(self, s: str) -> bool:
        pass`,
      driver: `import sys
import re

{{USER_CODE}}

if __name__ == '__main__':
    s = sys.stdin.read().strip()
    print("true" if Solution().isPalindrome(s) else "false")`,
    },
    javascript: {
      starter: `class Solution {
  isPalindrome(s) {
    
  }
}`,
      driver: `const fs = require('fs');

{{USER_CODE}}

const s = fs.readFileSync(0, 'utf-8').trim();
console.log(new Solution().isPalindrome(s) ? 'true' : 'false');`,
    },
  },
  'max-subarray': {
    cpp: {
      starter: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        
    }
};`,
      driver: `#include <iostream>
#include <vector>
#include <algorithm>
#include <climits>
using namespace std;

{{USER_CODE}}

int main() {
    vector<int> nums;
    int x;
    while (cin >> x) nums.push_back(x);
    if (nums.empty()) return 0;
    Solution sol;
    cout << sol.maxSubArray(nums) << endl;
    return 0;
}`,
    },
    python: {
      starter: `class Solution:
    def maxSubArray(self, nums: list[int]) -> int:
        pass`,
      driver: `import sys
from typing import List

{{USER_CODE}}

if __name__ == '__main__':
    line = sys.stdin.read().strip()
    if line:
        nums = list(map(int, line.split()))
        print(Solution().maxSubArray(nums))`,
    },
    javascript: {
      starter: `class Solution {
  maxSubArray(nums) {
    
  }
}`,
      driver: `const fs = require('fs');

{{USER_CODE}}

const raw = fs.readFileSync(0, 'utf-8').trim();
if (raw) {
  const nums = raw.split(/\\s+/).map(Number);
  console.log(new Solution().maxSubArray(nums));
}`,
    },
  },
};

const CPP_STANDARD_HEADERS = [
  '#include <iostream>',
  '#include <vector>',
  '#include <string>',
  '#include <algorithm>',
  '#include <unordered_map>',
  '#include <unordered_set>',
  '#include <map>',
  '#include <set>',
  '#include <queue>',
  '#include <stack>',
  '#include <sstream>',
  '#include <cmath>',
  '#include <climits>',
  '#include <numeric>',
  '#include <cctype>',
];

const PYTHON_STANDARD_IMPORTS = [
  'import sys',
  'import math',
  'import re',
  'import collections',
  'from collections import defaultdict, deque, Counter',
  'from typing import List, Optional, Dict, Set, Tuple',
];

function indentBlock(block: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return block
    .split('\n')
    .map((line) => (line.trim().length === 0 ? '' : `${pad}${line}`))
    .join('\n');
}

function splitCppTemplate(template: string): {
  headers: string[];
  body: string;
  mainBlock: string;
  fnName: string | null;
} | null {
  const mainIdx = template.search(/\bint\s+main\s*\(/);
  if (mainIdx === -1) return null;

  const beforeMain = template.slice(0, mainIdx);
  const mainBlock = template.slice(mainIdx).trim();

  const headers: string[] = [];
  const bodyLines: string[] = [];
  for (const line of beforeMain.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#include') || trimmed === 'using namespace std;') {
      headers.push(trimmed);
    } else {
      bodyLines.push(line);
    }
  }

  const body = bodyLines.join('\n').trim();
  if (!body) return null;

  // Match the last top-level function name before main()
  const fnMatches = [...body.matchAll(/^(?:[\w:<>,&*\s]+?)\s+(\w+)\s*\([^)]*\)\s*\{/gm)];
  const fnName = fnMatches.length > 0 ? fnMatches[fnMatches.length - 1][1] : null;
  if (!fnName) return null;

  return { headers, body, mainBlock, fnName };
}

function splitPythonTemplate(template: string): {
  imports: string[];
  body: string;
  mainBlock: string;
  fnName: string | null;
} | null {
  const mainIdx = template.search(/^if\s+__name__\s*==/m);
  if (mainIdx === -1) return null;

  const beforeMain = template.slice(0, mainIdx);
  const mainBlock = template.slice(mainIdx).trim();

  const imports: string[] = [];
  const bodyLines: string[] = [];
  let inBody = false;

  for (const line of beforeMain.split('\n')) {
    const trimmed = line.trim();
    if (!inBody && (trimmed.startsWith('#') || trimmed.startsWith('import ') || trimmed.startsWith('from ') || trimmed === '')) {
      if (trimmed.startsWith('import ') || trimmed.startsWith('from ')) {
        imports.push(trimmed);
      }
      continue;
    }
    inBody = true;
    bodyLines.push(line);
  }

  const body = bodyLines.join('\n').trim();
  const defMatch = body.match(/^def\s+(\w+)\s*\(([^)]*)\)\s*:/m);
  if (!defMatch) return null;

  return { imports, body, mainBlock, fnName: defMatch[1] };
}

function splitJsTemplate(template: string): {
  body: string;
  driverTail: string;
  fnName: string | null;
} | null {
  const fnMatch = template.match(/function\s+(\w+)\s*\([^)]*\)\s*\{/);
  if (!fnMatch || fnMatch.index === undefined) return null;

  const fnStart = fnMatch.index;
  const openBraceIdx = template.indexOf('{', fnStart);
  if (openBraceIdx === -1) return null;

  let depth = 0;
  let fnEnd = -1;
  for (let i = openBraceIdx; i < template.length; i++) {
    if (template[i] === '{') depth++;
    else if (template[i] === '}') {
      depth--;
      if (depth === 0) {
        fnEnd = i + 1;
        break;
      }
    }
  }
  if (fnEnd === -1) return null;

  const body = template.slice(fnStart, fnEnd).trim();
  const driverTail = template.slice(fnEnd).trim();
  if (!driverTail) return null;

  return { body, driverTail, fnName: fnMatch[1] };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function rewriteCallSite(code: string, fnName: string, replacementPrefix: string): string {
  const regex = new RegExp(`(?<!\\.)\\b${escapeRegExp(fnName)}\\s*\\(`, 'g');
  return code.replace(regex, `${replacementPrefix}${fnName}(`);
}

/**
 * Returns ONLY a clean `class Solution` starter template for the editor
 * (without headers, imports, or stdin/main boilerplate), keeping SQL intact.
 */
export function getPracticeSolutionStarter(challenge: Challenge, langId: string): string {
  if (challenge.track === 'SQL' || langId === 'sql') {
    return challenge.starterTemplates.sql || '';
  }

  const override = OVERRIDE_HARNESS[challenge.id]?.[langId];
  if (override) {
    return override.starter;
  }

  const rawTemplate = challenge.starterTemplates[langId];
  if (rawTemplate) {
    if (langId === 'cpp') {
      const parsed = splitCppTemplate(rawTemplate);
      if (parsed) {
        return `class Solution {\npublic:\n${indentBlock(parsed.body, 4)}\n};`;
      }
    } else if (langId === 'python') {
      const parsed = splitPythonTemplate(rawTemplate);
      if (parsed) {
        const methodBody = parsed.body.replace(
          /^def\s+(\w+)\s*\(([^)]*)\)\s*:/m,
          (_m, name: string, params: string) => {
            const trimmedParams = params.trim();
            return trimmedParams
              ? `def ${name}(self, ${trimmedParams}):`
              : `def ${name}(self):`;
          }
        );
        return `class Solution:\n${indentBlock(methodBody, 4)}`;
      }
    } else if (langId === 'javascript') {
      const parsed = splitJsTemplate(rawTemplate);
      if (parsed) {
        const methodBody = parsed.body.replace(
          /^function\s+(\w+)\s*\(/,
          '$1('
        );
        return `class Solution {\n${indentBlock(methodBody, 2)}\n}`;
      }
    }
  }

  if (langId === 'c') {
    return `int solve(const int* nums, int numsSize) {\n    \n}`;
  }
  if (langId === 'java') {
    return `class Solution {\n    public void solve() {\n        \n    }\n}`;
  }
  if (langId === 'typescript') {
    return `class Solution {\n  solve(...args: unknown[]): unknown {\n    return null;\n  }\n}`;
  }
  if (langId === 'csharp') {
    return `public class Solution {\n    public void Solve() {\n        \n    }\n}`;
  }
  if (langId === 'kotlin') {
    return `class Solution {\n    fun solve() {\n        \n    }\n}`;
  }
  if (langId === 'swift') {
    return `class Solution {\n    func solve() {\n        \n    }\n}`;
  }
  if (langId === 'php') {
    return `<?php\n\nclass Solution {\n    function solve() {\n        \n    }\n}`;
  }
  if (langId === 'ruby') {
    return `class Solution\n  def solve\n    \n  end\nend`;
  }
  if (langId === 'dart') {
    return `class Solution {\n  void solve() {\n    \n  }\n}`;
  }
  if (langId === 'scala') {
    return `object Solution {\n  def solve(): Unit = {\n    \n  }\n}`;
  }
  if (langId === 'go') {
    return `type Solution struct{}\n\nfunc (s *Solution) Solve() {\n    \n}`;
  }
  if (langId === 'rust') {
    return `impl Solution {\n    pub fn solve() {\n        \n    }\n}`;
  }

  return getChallengeStarterTemplate(challenge, langId);
}

/**
 * Wraps user-authored `class Solution` code with backend headers and stdin/stdout driver
 * boilerplate before execution. Returns `userCode` unchanged if the user already wrote
 * a full standalone program (`int main`, `if __name__ == '__main__'`, `fs.readFileSync`).
 */
export function wrapPracticeSolutionForExecution(
  challengeId: string,
  langId: string,
  userCode: string
): string {
  const challenge = CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge || challenge.track === 'SQL' || langId === 'sql') {
    return userCode;
  }

  const override = OVERRIDE_HARNESS[challenge.id]?.[langId];
  if (override) {
    if (
      (langId === 'cpp' && /\bint\s+main\s*\(/.test(userCode)) ||
      (langId === 'python' && /^if\s+__name__\s*==/m.test(userCode)) ||
      (langId === 'javascript' && userCode.includes('fs.readFileSync'))
    ) {
      return userCode;
    }
    return override.driver.replace('{{USER_CODE}}', userCode);
  }

  const rawTemplate = challenge.starterTemplates[langId];
  if (!rawTemplate) {
    return userCode;
  }

  if (langId === 'cpp') {
    if (/\bint\s+main\s*\(/.test(userCode)) {
      return userCode;
    }
    const parsed = splitCppTemplate(rawTemplate);
    if (!parsed || !parsed.fnName) return userCode;

    const mergedHeaders = Array.from(
      new Set([
        ...CPP_STANDARD_HEADERS,
        ...parsed.headers.filter((h) => h.startsWith('#include')),
      ])
    ).join('\n');

    const driverMain = rewriteCallSite(parsed.mainBlock, parsed.fnName, 'sol.').replace(
      /(\bint\s+main\s*\([^)]*\)\s*\{)/,
      '$1\n    Solution sol;'
    );

    return `${mergedHeaders}\nusing namespace std;\n\n${userCode}\n\n${driverMain}`;
  }

  if (langId === 'python') {
    if (/^if\s+__name__\s*==/m.test(userCode)) {
      return userCode;
    }
    const parsed = splitPythonTemplate(rawTemplate);
    if (!parsed || !parsed.fnName) return userCode;

    const mergedImports = Array.from(
      new Set([...PYTHON_STANDARD_IMPORTS, ...parsed.imports])
    ).join('\n');

    const driverMain = rewriteCallSite(parsed.mainBlock, parsed.fnName, 'Solution().');
    return `${mergedImports}\n\n${userCode}\n\n${driverMain}`;
  }

  if (langId === 'javascript') {
    if (userCode.includes('fs.readFileSync')) {
      return userCode;
    }
    const parsed = splitJsTemplate(rawTemplate);
    if (!parsed || !parsed.fnName) return userCode;

    const driverTail = rewriteCallSite(parsed.driverTail, parsed.fnName, 'new Solution().');
    return `const fs = require('fs');\n\n${userCode}\n\n${driverTail}`;
  }

  return userCode;
}
