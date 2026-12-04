import { getRuntimeVar } from '@/lib/env';
import { analyzeAndFixErrorOffline } from '@/lib/ai/assistant';
import {
  AIPolicy,
  Assignment,
  ClassroomAnalytics,
  ExamQuestionType,
  QuestionBankDifficulty,
  Submission,
  SubmissionTestCaseResult,
} from './models';

export const CLASSROOM_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-2.0-flash',
] as const;

export function resolveGeminiApiKey(clientKey?: string | null): string {
  if (typeof clientKey === 'string' && clientKey.trim().length > 0) {
    return clientKey.trim();
  }
  return getRuntimeVar('GEMINI_API_KEY') || getRuntimeVar('GOOGLE_API_KEY') || '';
}

function stripMarkdownJsonFences(raw: string): string {
  return raw
    .replace(/\r?\n/g, '\n')
    .replace(/^\s*```(?:json)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();
}

export async function callGeminiText(
  prompt: string,
  options?: {
    apiKey?: string | null;
    temperature?: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
  }
): Promise<{ text: string; model: string } | null> {
  const key = resolveGeminiApiKey(options?.apiKey);
  if (!key) return null;

  const timeoutMs = options?.timeoutMs ?? 12000;

  for (const model of CLASSROOM_GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: options?.temperature ?? 0.35,
              maxOutputTokens: options?.maxOutputTokens ?? 1200,
            },
          }),
          signal: controller.signal,
        }
      );

      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { text, model };
      }

      if (res.status === 401 || res.status === 403) {
        break;
      }
    } catch {
      // Try next candidate model
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export async function callGeminiJson<T>(
  prompt: string,
  options?: {
    apiKey?: string | null;
    temperature?: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
  }
): Promise<{ data: T; model: string } | null> {
  const key = resolveGeminiApiKey(options?.apiKey);
  if (!key) return null;

  const timeoutMs = options?.timeoutMs ?? 14000;

  for (const model of CLASSROOM_GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: options?.temperature ?? 0.3,
              maxOutputTokens: options?.maxOutputTokens ?? 1800,
            },
          }),
          signal: controller.signal,
        }
      );

      if (res.ok) {
        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof rawText === 'string' && rawText.trim()) {
          const parsed = JSON.parse(stripMarkdownJsonFences(rawText)) as T;
          return { data: parsed, model };
        }
      }

      if (res.status === 401 || res.status === 403) {
        break;
      }
    } catch {
      // Try next candidate model
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

/**
 * Builds strict instructor-policy guardrails for student-facing AI assistance.
 */
export function buildStudentPolicyInstruction(policy: AIPolicy): string {
  switch (policy) {
    case 'explain_only':
      return [
        'STRICT INSTRUCTOR POLICY (EXPLAIN ERRORS ONLY):',
        '- Explain what compiler errors, runtime exceptions, or failed test outputs mean in plain English.',
        '- NEVER write code blocks, corrected lines, pseudocode implementations, or full algorithms.',
        '- Keep your reply under 4 concise sentences.',
      ].join('\n');
    case 'hints_only':
      return [
        'STRICT INSTRUCTOR POLICY (HINTS ONLY):',
        '- Give 1 or 2 short guiding hints pointing to the logic gap, boundary case, or data structure concept.',
        '- NEVER output corrected solution code, full functions, or copy-pasteable patches.',
        '- End with a question or concrete check the student should test next.',
      ].join('\n');
    case 'full':
    default:
      return [
        'You are a concise coding tutor for a classroom assignment.',
        '- Help the student understand the problem, debug issues, and improve complexity.',
      ].join('\n');
  }
}

/**
 * Provides an instant policy-respecting hint/explanation even without a Gemini API key.
 */
export function generateOfflineStudentHint(params: {
  policy: AIPolicy;
  code: string;
  language: string;
  userMessage?: string;
  stderr?: string;
  failedTestSummary?: string;
}): string {
  const { policy, code, language, stderr = '', failedTestSummary = '' } = params;

  if (stderr.trim()) {
    const repair = analyzeAndFixErrorOffline(code, stderr, language);
    if (policy === 'explain_only') {
      return `Error cause: ${repair.cause}. ${repair.explanation} Check around line ${repair.targetLine || 'indicated in the stderr message'} in your editor.`;
    }
    if (policy === 'hints_only') {
      return `Hint: Look near line ${repair.targetLine || 'the failing line'} (${repair.cause}). ${repair.explanation}`;
    }
    return `${repair.cause}: ${repair.explanation}`;
  }

  if (failedTestSummary.trim()) {
    if (policy === 'explain_only') {
      return `Your code compiled and ran, but produced a different output than expected (${failedTestSummary}). Compare your output spacing, types, and return handling with the Input/Output specification.`;
    }
    return `Hint based on your test run (${failedTestSummary}): Check boundary inputs (empty input, single item, duplicates, negative values) and verify whether your loop condition skips the first or last element.`;
  }

  if (!code.trim() || code.trim().split('\n').length <= 3) {
    return policy === 'explain_only'
      ? 'Start by breaking the prompt into input parsing, core logic, and output formatting, then run Test Visible to inspect any compiler messages.'
      : 'Hint: Start by reading the exact input format from stdin, write down a small example by hand, and verify edge cases before submitting.';
  }

  return policy === 'explain_only'
    ? 'Click Run or Test Visible first so there is output or an error message to explain, or describe which part of the prompt is unclear.'
    : 'Hint: Trace your code step by step on the smallest public test case and check whether every branch returns or prints in the exact expected format.';
}

export interface GeneratedQuestionDraft {
  promptText: string;
  subject: string;
  topic: string;
  difficulty: QuestionBankDifficulty;
  questionType: ExamQuestionType;
  options?: { id: string; text: string }[];
  correctAnswer?: any;
  language?: string;
  initialCode?: string;
  testCases?: {
    id: string;
    input: string;
    expectedOutput: string;
    isHidden: boolean;
    points: number;
  }[];
  tags?: string[];
}

export function buildOfflineQuestionDraft(params: {
  topic: string;
  subject: string;
  difficulty: QuestionBankDifficulty;
  questionType: ExamQuestionType;
  language?: string;
  promptHint?: string;
}): GeneratedQuestionDraft {
  const topic = params.topic.trim() || 'Algorithms';
  const subject = params.subject.trim() || 'Computer Science';
  const difficulty = params.difficulty || 'medium';
  const lang = params.language || 'python';
  const focus = params.promptHint?.trim() || topic;

  if (params.questionType === 'mcq_single' || params.questionType === 'mcq_multiple') {
    const isMulti = params.questionType === 'mcq_multiple';
    return {
      promptText: isMulti
        ? `Which of the following statements accurately describe ${focus} in ${subject}? (Select all that apply)`
        : `Which statement best characterizes ${focus} (${difficulty} level) in ${subject}?`,
      subject,
      topic,
      difficulty,
      questionType: params.questionType,
      options: [
        { id: 'opt_1', text: `Handles boundary conditions and maintains expected complexity for ${focus}` },
        { id: 'opt_2', text: `Always requires quadratic time regardless of data structure` },
        { id: 'opt_3', text: `Ignores input validation and order of operations` },
        { id: 'opt_4', text: isMulti ? `Benefits from decomposing edge cases before coding` : `Only compiles in interpreted languages` },
      ],
      correctAnswer: isMulti
        ? { correctOptionIds: ['opt_1', 'opt_4'], partialCredit: true }
        : { correctOptionId: 'opt_1' },
      tags: [topic.toLowerCase(), difficulty],
    };
  }

  if (params.questionType === 'true_false') {
    return {
      promptText: `True or False: When implementing ${focus}, validating empty or single-element boundary inputs prevents common runtime failures.`,
      subject,
      topic,
      difficulty,
      questionType: 'true_false',
      correctAnswer: { correctAnswer: true },
      tags: [topic.toLowerCase(), 'true-false'],
    };
  }

  if (params.questionType === 'short_answer') {
    return {
      promptText: `In 1-2 lines, explain the key edge case or time complexity trade-off for ${focus}.`,
      subject,
      topic,
      difficulty,
      questionType: 'short_answer',
      correctAnswer: { acceptedAnswers: ['O(n)', 'O(n log n)'], caseSensitive: false, manualGrading: true },
      tags: [topic.toLowerCase(), 'conceptual'],
    };
  }

  return {
    promptText: `Write a ${lang} program for "${focus}" that reads standard input and prints the expected result cleanly for all boundary cases.`,
    subject,
    topic,
    difficulty,
    questionType: 'programming',
    language: lang,
    initialCode:
      lang === 'python'
        ? `import sys\n\ndef solve(data: str) -> str:\n    # TODO: Implement ${focus}\n    return data.strip()\n\nif __name__ == '__main__':\n    print(solve(sys.stdin.read()))\n`
        : `// TODO: Implement ${focus}\n`,
    testCases: [
      { id: 'tc_sample', input: '5\n1 2 3 4 5', expectedOutput: '5', isHidden: false, points: 2 },
      { id: 'tc_hidden', input: '1\n0', expectedOutput: '1', isHidden: true, points: 3 },
    ],
    tags: [topic.toLowerCase(), lang],
  };
}

export function buildOfflineAssignmentDraft(params: {
  prompt: string;
  language: string;
  difficulty: string;
}) {
  const topic = params.prompt.trim() || 'Array Processing';
  const lang = params.language || 'python';
  const starterCode =
    lang === 'python'
      ? `import sys\n\ndef solve():\n    data = sys.stdin.read().strip().splitlines()\n    if not data:\n        return\n    # Implement logic for: ${topic}\n    print(data[0])\n\nif __name__ == "__main__":\n    solve()\n`
      : lang === 'cpp'
        ? `#include <iostream>\n#include <string>\n\nint main() {\n    std::string line;\n    if (std::getline(std::cin, line)) {\n        // Implement logic for: ${topic}\n        std::cout << line << "\\n";\n    }\n    return 0;\n}\n`
        : `const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim();\n// Implement logic for: ${topic}\nconsole.log(input);\n`;

  return {
    title: topic.length > 60 ? `${topic.slice(0, 57)}...` : topic,
    description: `Implement a ${lang} solution for ${topic} following the specified input and output format.`,
    instructions: `### Problem\nSolve **${topic}** cleanly and handle edge cases.\n\n### Input Format\nStandard input lines as shown in the visible test cases.\n\n### Output Format\nPrint the final answer to standard output.\n\n### Constraints\n- Handle empty and single-element inputs gracefully.`,
    starterCode,
    testCases: [
      { id: 'tc_1', input: '3\n1 2 3', expectedOutput: '3\n1 2 3', visibility: 'public', weight: 25, timeoutMs: 2000, memoryLimitMb: 128 },
      { id: 'tc_2', input: '1\n0', expectedOutput: '1\n0', visibility: 'public', weight: 25, timeoutMs: 2000, memoryLimitMb: 128 },
      { id: 'tc_3', input: '0', expectedOutput: '0', visibility: 'hidden', weight: 25, timeoutMs: 2000, memoryLimitMb: 128 },
      { id: 'tc_4', input: '5\n-1 -2 0 4 5', expectedOutput: '5\n-1 -2 0 4 5', visibility: 'hidden', weight: 25, timeoutMs: 2000, memoryLimitMb: 128 },
    ],
  };
}

export function buildOfflineEdgeTestCases(params: {
  language?: string;
  existingCount: number;
}) {
  const baseIdx = params.existingCount + 1;
  return [
    {
      id: `tc_${Date.now()}_edge1`,
      name: `Boundary Case ${baseIdx} (Empty / Zero)`,
      input: '0\n',
      expectedOutput: '0',
      visibility: 'hidden',
      weight: 20,
      timeoutMs: 2000,
      memoryLimitMb: 128,
    },
    {
      id: `tc_${Date.now()}_edge2`,
      name: `Boundary Case ${baseIdx + 1} (Negative / Duplicates)`,
      input: '4\n-5 -5 0 5',
      expectedOutput: '4',
      visibility: 'hidden',
      weight: 20,
      timeoutMs: 2000,
      memoryLimitMb: 128,
    },
  ];
}

export function buildOfflineFeedbackDraft(params: {
  maxScore: number;
  autoScore: number;
  testResults?: SubmissionTestCaseResult[];
  code?: string;
}): { suggestedScore: number; feedbackDraft: string } {
  const results = Array.isArray(params.testResults) ? params.testResults : [];
  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status !== 'passed');
  const total = results.length;

  let suggestedScore = Math.min(params.maxScore, Math.max(0, Math.round(params.autoScore)));
  if (total === 0 && params.code && params.code.trim().length > 20 && suggestedScore === 0) {
    suggestedScore = Math.round(params.maxScore * 0.5);
  }

  if (total > 0 && failed.length === 0) {
    return {
      suggestedScore,
      feedbackDraft: `All ${total} test cases passed cleanly. Good structure and edge-case handling.`,
    };
  }

  const issueTypes = new Set(failed.map((f) => f.status));
  const detailParts: string[] = [];
  if (issueTypes.has('timeout')) {
    detailParts.push('time-limit exceeded on larger inputs—review loop complexity');
  }
  if (issueTypes.has('error')) {
    detailParts.push('a runtime/compile error occurred—check bounds and input parsing');
  }
  if (issueTypes.has('failed')) {
    detailParts.push('output differed on some edge cases—double-check boundary conditions and formatting');
  }

  const reason = detailParts.length > 0 ? detailParts.join('; ') : 'review failing cases';
  const prefix = total > 0 ? `Passed ${passed} of ${total} tests.` : 'Reviewed submission.';
  return {
    suggestedScore,
    feedbackDraft: `${prefix} Partial credit reflects working core structure, though ${reason}.`,
  };
}

export function buildOfflineClassSummary(params: {
  analytics: ClassroomAnalytics;
  submissions: Submission[];
  assignments: Assignment[];
}): { headline: string; bullets: string[] } {
  const { analytics, submissions, assignments } = params;
  const bullets: string[] = [];

  if (analytics.commonFailureStates) {
    const entries = Object.entries(analytics.commonFailureStates).sort((a, b) => b[1] - a[1]);
    if (entries.length > 0) {
      const [topReason, topCount] = entries[0];
      bullets.push(`Most common failure mode across submissions: ${topReason} (${topCount} test-case failures).`);
    }
  }

  // Per-assignment weakest accuracy
  const byAsg = new Map<string, { title: string; sumPct: number; count: number }>();
  for (const s of submissions) {
    if (!s.maxScore) continue;
    const prev = byAsg.get(s.assignmentId) || {
      title: s.assignmentTitle || assignments.find((a) => a.id === s.assignmentId)?.title || s.assignmentId,
      sumPct: 0,
      count: 0,
    };
    prev.sumPct += (s.score / s.maxScore) * 100;
    prev.count += 1;
    byAsg.set(s.assignmentId, prev);
  }

  const lowestAsg = Array.from(byAsg.values())
    .map((x) => ({ title: x.title, avg: Math.round(x.sumPct / Math.max(1, x.count)), count: x.count }))
    .sort((a, b) => a.avg - b.avg)[0];

  if (lowestAsg) {
    bullets.push(`Lowest average assignment score: "${lowestAsg.title}" at ${lowestAsg.avg}% across ${lowestAsg.count} submissions.`);
  }

  if (analytics.atRiskCount > 0) {
    bullets.push(`${analytics.atRiskCount} student${analytics.atRiskCount === 1 ? '' : 's'} flagged at risk (missing work or average below 60%).`);
  } else if (analytics.totalStudents > 0) {
    bullets.push(`All ${analytics.totalStudents} active students are above the 60% threshold.`);
  }

  const pendingGrading = analytics.pendingGrading ?? 0;
  if (pendingGrading > 0) {
    bullets.push(`${pendingGrading} submission${pendingGrading === 1 ? '' : 's'} still waiting for teacher review/release.`);
  }

  if (bullets.length === 0) {
    bullets.push('Not enough student submissions yet to highlight class patterns.');
  }

  return {
    headline: `Class average ${analytics.averageScore}% with ${analytics.completionRate}% assignment completion across ${assignments.length} assignments.`,
    bullets,
  };
}
