export interface ComplexityAnalysis {
  timeComplexity: string;
  spaceComplexity: string;
  timeScore: number;
  spaceScore: number;
}

export interface ComplexityCandidate {
  key: string;
  label: string;
  timeComplexity?: string;
  spaceComplexity?: string;
  timeScore?: number;
  spaceScore?: number;
  executionTimeMs?: number;
  status?: string;
}

export interface ComplexityComparisonSummary {
  leastTimeKey: string | null;
  leastTimeLabel: string | null;
  leastTimeComplexity: string | null;
  leastSpaceKey: string | null;
  leastSpaceLabel: string | null;
  leastSpaceComplexity: string | null;
}

const TIME_LABELS: Record<number, string> = {
  1: 'O(1)',
  2: 'O(log n)',
  3: 'O(n)',
  4: 'O(n log n)',
  5: 'O(n^2)',
  6: 'O(n^3)',
  7: 'O(2^n)',
};

const SPACE_LABELS: Record<number, string> = {
  1: 'O(1)',
  2: 'O(log n)',
  3: 'O(n)',
  4: 'O(n^2)',
};

function stripCommentsAndStrings(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\r\n]*/g, ' ')
    .replace(/#[^\r\n]*/g, ' ')
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');
}

export function analyzeCodeComplexity(code: string, language: string): ComplexityAnalysis {
  if (!code || !code.trim()) {
    return { timeComplexity: 'O(1)', spaceComplexity: 'O(1)', timeScore: 1, spaceScore: 1 };
  }

  const lang = (language || '').toLowerCase();
  const cleaned = stripCommentsAndStrings(code);
  const lines = cleaned.split(/\r?\n/);

  let maxLoopDepth = 0;
  const indentStack: number[] = [];
  let braceDepth = 0;
  const loopBraceStack: number[] = [];

  const isIndentLang = lang === 'python' || lang === 'ruby' || lang === 'elixir';

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (isIndentLang) {
      const indent = rawLine.match(/^\s*/)?.[0].length ?? 0;
      while (indentStack.length > 0 && indent <= indentStack[indentStack.length - 1]) {
        indentStack.pop();
      }
      if (/^(?:for|while)\b/.test(trimmed) || /\.(?:each|map)\s*(?:do|\{)/.test(trimmed)) {
        indentStack.push(indent);
        maxLoopDepth = Math.max(maxLoopDepth, indentStack.length);
      }
    } else {
      const hasLoopKeyword =
        /\b(?:for|while)\s*\(/.test(trimmed) ||
        /\bfor\s+\w+\s*(?:,|:=)/.test(trimmed) ||
        /\.(?:forEach|map|filter|reduce)\s*\(/.test(trimmed);

      const opens = (trimmed.match(/\{/g) || []).length;
      const closes = (trimmed.match(/\}/g) || []).length;

      if (hasLoopKeyword) {
        loopBraceStack.push(braceDepth + 1);
        maxLoopDepth = Math.max(maxLoopDepth, loopBraceStack.length);
      }

      braceDepth = Math.max(0, braceDepth + opens - closes);
      while (loopBraceStack.length > 0 && braceDepth < loopBraceStack[loopBraceStack.length - 1]) {
        loopBraceStack.pop();
      }
    }
  }

  // Python/Ruby comprehensions act as a loop when no explicit loop was counted
  if (isIndentLang && /\[[^\]]*\bfor\b[^\]]*\bin\b[^\]]*\]/.test(cleaned)) {
    maxLoopDepth = Math.max(maxLoopDepth, 1);
  }

  const hasLogStep =
    /(\*=|\/=|>>=|<<=)\s*2\b|\bmid\s*=/.test(cleaned) && !/\bfor\b.*\bfor\b/s.test(cleaned);

  let loopScore = 1;
  if (maxLoopDepth === 1) {
    loopScore = hasLogStep ? 2 : 3;
  } else if (maxLoopDepth === 2) {
    loopScore = 5;
  } else if (maxLoopDepth >= 3) {
    loopScore = 6;
  }

  const sortScore =
    /\.(?:sort|sorted)\s*\(|\bsorted\s*\(|\b(?:Arrays|Collections)\.sort\b|\bsort\.Slice\b|\bstd::sort\b/.test(
      cleaned
    )
      ? 4
      : 0;

  let recursionScore = 0;
  const fnRegex = /\b(?:def|function|fn|func)\s+([A-Za-z_]\w*)\s*\(/g;
  let fnMatch: RegExpExecArray | null;
  while ((fnMatch = fnRegex.exec(cleaned)) !== null) {
    const fnName = fnMatch[1];
    if (!fnName || fnName === 'main') continue;
    const callMatches = cleaned.match(new RegExp(`\\b${fnName}\\s*\\(`, 'g'));
    const totalCount = callMatches ? callMatches.length : 0;
    if (totalCount >= 3) {
      recursionScore = Math.max(recursionScore, 7);
    } else if (totalCount === 2) {
      recursionScore = Math.max(recursionScore, hasLogStep ? 2 : 3);
    }
  }

  const timeScore = Math.max(loopScore, sortScore, recursionScore);

  let spaceScore = 1;
  if (
    /\bvector\s*<\s*vector\b|\bmake\s*\(\s*\[\]\[\]|\bnew\s+\w+\s*\[[^\]]*\]\s*\[|\[\s*\[[^\]]*\]/.test(
      cleaned
    )
  ) {
    spaceScore = 4;
  } else if (
    /\b(?:new\s+Array|ArrayList|HashMap|HashSet|dict|set|list)\b|\bvector\s*<|\bmap\[|\[[^\]]*\bfor\b[^\]]*\bin\b[^\]]*\]|\.(?:map|filter)\s*\(|\[\s*[^\]]+\s*\]/.test(
      cleaned
    ) ||
    recursionScore >= 3
  ) {
    spaceScore = 3;
  } else if (recursionScore === 2) {
    spaceScore = 2;
  }

  return {
    timeComplexity: TIME_LABELS[timeScore] || 'O(1)',
    spaceComplexity: SPACE_LABELS[spaceScore] || 'O(1)',
    timeScore,
    spaceScore,
  };
}

export function findLowestComplexityPanels(
  candidates: ComplexityCandidate[]
): ComplexityComparisonSummary {
  const valid = candidates.filter(
    (c) =>
      c.status !== 'error' &&
      typeof c.timeScore === 'number' &&
      typeof c.spaceScore === 'number'
  );

  if (valid.length < 2) {
    return {
      leastTimeKey: null,
      leastTimeLabel: null,
      leastTimeComplexity: null,
      leastSpaceKey: null,
      leastSpaceLabel: null,
      leastSpaceComplexity: null,
    };
  }

  let leastTime = valid[0];
  let leastSpace = valid[0];

  for (const candidate of valid) {
    const cTime = candidate.timeScore ?? 99;
    const cSpace = candidate.spaceScore ?? 99;
    const cMs = candidate.executionTimeMs ?? Number.MAX_SAFE_INTEGER;

    const bestT = leastTime.timeScore ?? 99;
    const bestTMs = leastTime.executionTimeMs ?? Number.MAX_SAFE_INTEGER;
    if (cTime < bestT || (cTime === bestT && cMs < bestTMs)) {
      leastTime = candidate;
    }

    const bestS = leastSpace.spaceScore ?? 99;
    const bestSTime = leastSpace.timeScore ?? 99;
    const bestSMs = leastSpace.executionTimeMs ?? Number.MAX_SAFE_INTEGER;
    if (
      cSpace < bestS ||
      (cSpace === bestS && cTime < bestSTime) ||
      (cSpace === bestS && cTime === bestSTime && cMs < bestSMs)
    ) {
      leastSpace = candidate;
    }
  }

  return {
    leastTimeKey: leastTime.key,
    leastTimeLabel: leastTime.label,
    leastTimeComplexity: leastTime.timeComplexity ?? null,
    leastSpaceKey: leastSpace.key,
    leastSpaceLabel: leastSpace.label,
    leastSpaceComplexity: leastSpace.spaceComplexity ?? null,
  };
}
