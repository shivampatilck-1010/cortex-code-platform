import { Assignment, Submission } from './models';

export interface SimilarityPair {
  assignmentId: string;
  assignmentTitle: string;
  submissionAId: string;
  submissionBId: string;
  studentAId: string;
  studentAName: string;
  studentBId: string;
  studentBName: string;
  codeA: string;
  codeB: string;
  language: string;
  similarityPercent: number;
  severity: 'high' | 'moderate';
  sharedTokenCount: number;
  reason?: string;
}

const KEYWORDS = new Set([
  'if', 'else', 'elif', 'for', 'while', 'do', 'switch', 'case', 'default', 'break',
  'continue', 'return', 'def', 'fn', 'func', 'function', 'class', 'struct', 'interface',
  'import', 'from', 'include', 'using', 'namespace', 'public', 'private', 'static',
  'void', 'int', 'long', 'double', 'float', 'bool', 'boolean', 'char', 'string', 'str',
  'let', 'const', 'var', 'auto', 'new', 'try', 'catch', 'except', 'finally', 'throw',
  'true', 'false', 'null', 'none', 'nullptr', 'true', 'print', 'println', 'cout', 'cin',
  'vector', 'list', 'dict', 'map', 'set', 'in', 'of', 'and', 'or', 'not',
]);

/**
 * Extracts raw source text from either `submission.code` or serialized multi-file `snapshotJson`.
 */
export function extractSubmissionCode(sub: Pick<Submission, 'code' | 'snapshotJson'>): string {
  if (typeof sub.code === 'string' && sub.code.trim().length > 0) {
    return sub.code;
  }
  if (typeof sub.snapshotJson === 'string' && sub.snapshotJson.trim().length > 0) {
    try {
      const parsed = JSON.parse(sub.snapshotJson);
      if (Array.isArray(parsed)) {
        return parsed
          .map((f: any) => (typeof f?.content === 'string' ? f.content : ''))
          .filter(Boolean)
          .join('\n');
      }
    } catch {
      return '';
    }
  }
  return '';
}

/**
 * Strips comments and normalizes variable/function identifiers to positional tokens (`ID_0`, `ID_1`, ...)
 * so renamed-variable copies match the original algorithm structure.
 */
export function normalizeCodeTokens(code: string): string[] {
  if (!code || !code.trim()) return [];

  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/#[^\n]*/g, ' ')
    .replace(/(["'`])(?:\\.|(?!\1).)*\1/g, ' STR ')
    .replace(/\b\d+(?:\.\d+)?\b/g, ' NUM ');

  const rawTokens = stripped.match(/[A-Za-z_][A-Za-z0-9_]*|==|!=|<=|>=|&&|\|\||<<|>>|->|[+\-*/%=<>!&|^~]+|[{}()[\];,.:]/g) || [];

  const idMap = new Map<string, string>();
  let nextId = 0;

  return rawTokens.map((tok) => {
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(tok)) {
      const lower = tok.toLowerCase();
      if (KEYWORDS.has(lower)) return lower;
      let normalized = idMap.get(tok);
      if (!normalized) {
        normalized = `ID_${nextId++}`;
        idMap.set(tok, normalized);
      }
      return normalized;
    }
    return tok;
  });
}

function buildTokenShingles(tokens: string[], k = 4): Set<string> {
  const shingles = new Set<string>();
  if (tokens.length === 0) return shingles;
  if (tokens.length < k) {
    shingles.add(tokens.join(' '));
    return shingles;
  }
  for (let i = 0; i <= tokens.length - k; i++) {
    shingles.add(tokens.slice(i, i + k).join(' '));
  }
  return shingles;
}

/**
 * Removes starter boilerplate tokens so shared templates do not trigger false positives.
 */
function filterTemplateOverlap(tokens: string[], starterTokens: string[]): string[] {
  if (starterTokens.length < 6) return tokens;
  const starterShingles = buildTokenShingles(starterTokens, 4);
  const kept: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const window = i + 4 <= tokens.length ? tokens.slice(i, i + 4).join(' ') : '';
    if (window && starterShingles.has(window)) {
      continue;
    }
    kept.push(tokens[i]);
  }
  return kept.length >= 6 ? kept : tokens;
}

/**
 * Computes structural code similarity between two submissions using normalized k-gram Dice + overlap.
 */
export function computeSubmissionSimilarity(
  codeA: string,
  codeB: string,
  starterCode = ''
): { similarityPercent: number; sharedTokenCount: number } {
  const starterTokens = normalizeCodeTokens(starterCode);
  const tokensA = filterTemplateOverlap(normalizeCodeTokens(codeA), starterTokens);
  const tokensB = filterTemplateOverlap(normalizeCodeTokens(codeB), starterTokens);

  if (tokensA.length < 10 || tokensB.length < 10) {
    return { similarityPercent: 0, sharedTokenCount: 0 };
  }

  const shinglesA = buildTokenShingles(tokensA, 4);
  const shinglesB = buildTokenShingles(tokensB, 4);
  if (shinglesA.size === 0 || shinglesB.size === 0) {
    return { similarityPercent: 0, sharedTokenCount: 0 };
  }

  let intersection = 0;
  for (const s of shinglesA) {
    if (shinglesB.has(s)) intersection++;
  }

  const dice = (2 * intersection) / (shinglesA.size + shinglesB.size);
  const overlap = intersection / Math.min(shinglesA.size, shinglesB.size);
  const score = Math.round((0.7 * dice + 0.3 * overlap) * 100);

  return {
    similarityPercent: Math.min(100, Math.max(0, score)),
    sharedTokenCount: intersection,
  };
}

/**
 * Compares the latest submission per student within each assignment (respecting `plagiarismPolicy`)
 * and returns flagged pairs sorted from highest similarity downward.
 */
export function findSimilarSubmissions(
  submissions: Submission[],
  assignmentsById: Map<string, Assignment>,
  options?: { minPercent?: number; maxPairs?: number }
): SimilarityPair[] {
  const minPercent = options?.minPercent ?? 72;
  const maxPairs = options?.maxPairs ?? 20;

  const groupedByAssignment = new Map<string, Map<string, Submission>>();
  for (const sub of submissions) {
    const asg = assignmentsById.get(sub.assignmentId);
    if (asg?.plagiarismPolicy === 'disabled') continue;

    let byStudent = groupedByAssignment.get(sub.assignmentId);
    if (!byStudent) {
      byStudent = new Map<string, Submission>();
      groupedByAssignment.set(sub.assignmentId, byStudent);
    }
    const existing = byStudent.get(sub.studentId);
    if (!existing || sub.submittedAt >= existing.submittedAt) {
      byStudent.set(sub.studentId, sub);
    }
  }

  const pairs: SimilarityPair[] = [];

  for (const [assignmentId, byStudent] of groupedByAssignment.entries()) {
    const latestList = Array.from(byStudent.values());
    const assignment = assignmentsById.get(assignmentId);
    const starter = assignment?.starterCode || assignment?.startercode || '';

    for (let i = 0; i < latestList.length; i++) {
      const a = latestList[i];
      const codeA = extractSubmissionCode(a);
      if (!codeA.trim()) continue;

      for (let j = i + 1; j < latestList.length; j++) {
        const b = latestList[j];
        const codeB = extractSubmissionCode(b);
        if (!codeB.trim()) continue;

        const { similarityPercent, sharedTokenCount } = computeSubmissionSimilarity(
          codeA,
          codeB,
          starter
        );

        if (similarityPercent >= minPercent) {
          pairs.push({
            assignmentId,
            assignmentTitle: assignment?.title || a.assignmentTitle || assignmentId,
            submissionAId: a.id,
            submissionBId: b.id,
            studentAId: a.studentId,
            studentAName: a.studentName,
            studentBId: b.studentId,
            studentBName: b.studentName,
            codeA,
            codeB,
            language: a.language || b.language || assignment?.language || 'text',
            similarityPercent,
            severity: similarityPercent >= 88 ? 'high' : 'moderate',
            sharedTokenCount,
            reason:
              similarityPercent >= 90
                ? 'Nearly identical control flow and token structure (only identifier names or spacing differ).'
                : 'Strong structural overlap across logic blocks beyond starter template.',
          });
        }
      }
    }
  }

  return pairs
    .sort((x, y) => y.similarityPercent - x.similarityPercent)
    .slice(0, maxPairs);
}
