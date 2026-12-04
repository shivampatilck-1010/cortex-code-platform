import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { aiRateLimiter } from '@/lib/execution/rate-limiter';
import {
  buildOfflineAssignmentDraft,
  buildOfflineEdgeTestCases,
  buildOfflineQuestionDraft,
  callGeminiJson,
  GeneratedQuestionDraft,
} from '@/lib/classroom/ai-helpers';
import { ExamQuestionType, QuestionBankDifficulty } from '@/lib/classroom/models';

export async function POST(req: NextRequest) {
  try {
    const user = await ClassroomAuth.getCurrentUser(req);
    if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
      return NextResponse.json(
        { error: 'Teacher authorization required.' },
        { status: 403 }
      );
    }

    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    if (!aiRateLimiter.checkRateLimit(ip).allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const { mode, classroomId, apiKey } = body as any;

    if (classroomId) {
      const auth = await ClassroomAuth.verifyAccess(req, classroomId, 'teacher');
      if (!auth.authorized) {
        return NextResponse.json({ error: auth.error || 'Teacher access denied.' }, { status: 403 });
      }
    }

    if (mode === 'question_bank') {
      const topic = String(body.topic || 'Algorithms').slice(0, 120);
      const subject = String(body.subject || 'Computer Science').slice(0, 120);
      const difficulty = (body.difficulty || 'medium') as QuestionBankDifficulty;
      const questionType = (body.questionType || 'mcq_single') as ExamQuestionType;
      const language = String(body.language || 'python').slice(0, 30);
      const promptHint = String(body.promptHint || '').slice(0, 500);

      const prompt = `Create one ${difficulty} ${subject} question on topic "${topic}" of type "${questionType}".
${promptHint ? `Teacher focus: ${promptHint}\n` : ''}
${questionType === 'programming' ? `Target language: ${language}.` : ''}
Return ONLY valid JSON matching:
{
  "promptText": "Clear question text",
  "options": [{"id":"opt_1","text":"..."},{"id":"opt_2","text":"..."},{"id":"opt_3","text":"..."},{"id":"opt_4","text":"..."}],
  "correctOptionId": "opt_1",
  "correctOptionIds": ["opt_1"],
  "correctBoolean": true,
  "acceptedAnswers": ["..."],
  "initialCode": "starter code if programming",
  "sampleInput": "stdin for sample test",
  "sampleOutput": "expected stdout for sample test",
  "hiddenInput": "edge case stdin",
  "hiddenOutput": "expected stdout for hidden test",
  "tags": ["tag1", "tag2"]
}`;

      const gemini = await callGeminiJson<any>(prompt, { apiKey });
      if (gemini?.data?.promptText) {
        const d = gemini.data;
        const draft: GeneratedQuestionDraft = {
          promptText: String(d.promptText),
          subject,
          topic,
          difficulty,
          questionType,
          tags: Array.isArray(d.tags) ? d.tags.map(String).slice(0, 6) : [topic.toLowerCase()],
        };
        if (questionType.startsWith('mcq_')) {
          draft.options = Array.isArray(d.options) && d.options.length >= 2
            ? d.options.slice(0, 5).map((o: any, idx: number) => ({
                id: String(o.id || `opt_${idx + 1}`),
                text: String(o.text || `Option ${idx + 1}`),
              }))
            : undefined;
          draft.correctAnswer =
            questionType === 'mcq_multiple'
              ? { correctOptionIds: Array.isArray(d.correctOptionIds) ? d.correctOptionIds : ['opt_1'], partialCredit: true }
              : { correctOptionId: String(d.correctOptionId || 'opt_1') };
        } else if (questionType === 'true_false') {
          draft.correctAnswer = { correctAnswer: Boolean(d.correctBoolean ?? true) };
        } else if (questionType === 'short_answer') {
          draft.correctAnswer = {
            acceptedAnswers: Array.isArray(d.acceptedAnswers) ? d.acceptedAnswers.map(String) : [''],
            caseSensitive: false,
            manualGrading: false,
          };
        } else if (questionType === 'programming') {
          draft.language = language;
          draft.initialCode = typeof d.initialCode === 'string' ? d.initialCode : '';
          draft.testCases = [
            { id: 'tc_sample', input: String(d.sampleInput ?? ''), expectedOutput: String(d.sampleOutput ?? ''), isHidden: false, points: 2 },
            { id: 'tc_hidden', input: String(d.hiddenInput ?? ''), expectedOutput: String(d.hiddenOutput ?? ''), isHidden: true, points: 3 },
          ];
        }
        return NextResponse.json({ draft, source: 'gemini', model: gemini.model });
      }

      const offline = buildOfflineQuestionDraft({ topic, subject, difficulty, questionType, language, promptHint });
      return NextResponse.json({ draft: offline, source: 'offline' });
    }

    if (mode === 'question_variant') {
      const source = body.question || {};
      const basePrompt = String(source.promptText || '').slice(0, 1200);
      if (!basePrompt) {
        return NextResponse.json({ error: 'Source question prompt is required' }, { status: 400 });
      }

      const prompt = `Create an isomorphic variant of this exam question (same concept and difficulty, different numbers/example/wording so copying answers will not work).
Original question (${source.questionType}):
${basePrompt}
${Array.isArray(source.options) && source.options.length > 0 ? `Options: ${JSON.stringify(source.options)}` : ''}
Return ONLY JSON with { "promptText": string, "options": [{"id","text"}]?, "correctOptionId": string?, "sampleInput": string?, "sampleOutput": string?, "hiddenInput": string?, "hiddenOutput": string? }.`;

      const gemini = await callGeminiJson<any>(prompt, { apiKey });
      if (gemini?.data?.promptText) {
        return NextResponse.json({ variant: gemini.data, source: 'gemini', model: gemini.model });
      }

      return NextResponse.json({
        variant: {
          promptText: `[Variant] ${basePrompt}`,
          options: source.options,
          correctOptionId: source.correctAnswer?.correctOptionId,
        },
        source: 'offline',
      });
    }

    if (mode === 'assignment_draft') {
      const rawPrompt = String(body.prompt || '').slice(0, 600);
      const language = String(body.language || 'python').slice(0, 30);
      const difficulty = String(body.difficulty || 'Intermediate').slice(0, 30);

      if (!rawPrompt.trim()) {
        return NextResponse.json({ error: 'Please describe what the assignment should test.' }, { status: 400 });
      }

      const prompt = `Create a ${difficulty} ${language} coding assignment for students based on this teacher description:
"${rawPrompt}"
Return ONLY valid JSON:
{
  "title": "concise assignment title",
  "description": "1-sentence summary",
  "instructions": "clear markdown instructions with Input Format, Output Format, Example, Constraints",
  "starterCode": "clean stdin-reading ${language} starter template",
  "testCases": [
    {"input": "...", "expectedOutput": "...", "visibility": "public", "weight": 25},
    {"input": "...", "expectedOutput": "...", "visibility": "public", "weight": 25},
    {"input": "...", "expectedOutput": "...", "visibility": "hidden", "weight": 25},
    {"input": "...", "expectedOutput": "...", "visibility": "hidden", "weight": 25}
  ]
}`;

      const gemini = await callGeminiJson<any>(prompt, { apiKey });
      if (gemini?.data?.title && Array.isArray(gemini.data.testCases)) {
        const testCases = gemini.data.testCases.slice(0, 8).map((tc: any, i: number) => ({
          id: `tc_${Date.now()}_${i}`,
          input: String(tc.input ?? ''),
          expectedOutput: String(tc.expectedOutput ?? ''),
          visibility: tc.visibility === 'public' ? 'public' : 'hidden',
          weight: typeof tc.weight === 'number' ? tc.weight : 25,
          timeoutMs: 2000,
          memoryLimitMb: 128,
        }));
        return NextResponse.json({
          draft: {
            title: String(gemini.data.title),
            description: String(gemini.data.description || ''),
            instructions: String(gemini.data.instructions || ''),
            starterCode: String(gemini.data.starterCode || ''),
            testCases,
          },
          source: 'gemini',
          model: gemini.model,
        });
      }

      return NextResponse.json({
        draft: buildOfflineAssignmentDraft({ prompt: rawPrompt, language, difficulty }),
        source: 'offline',
      });
    }

    if (mode === 'edge_tests') {
      const title = String(body.title || '').slice(0, 200);
      const instructions = String(body.instructions || '').slice(0, 1500);
      const existing = Array.isArray(body.existingTestCases) ? body.existingTestCases : [];
      const language = String(body.language || 'python').slice(0, 30);

      const prompt = `Suggest 3 hidden edge-case test cases for this ${language} assignment that are not yet covered.
Title: ${title}
Instructions: ${instructions}
Existing test inputs: ${JSON.stringify(existing.slice(0, 6).map((t: any) => t.input))}
Return ONLY valid JSON: { "testCases": [{"name": "...", "input": "...", "expectedOutput": "...", "visibility": "hidden", "weight": 20}] }`;

      const gemini = await callGeminiJson<{ testCases?: any[] }>(prompt, { apiKey });
      if (gemini?.data?.testCases && Array.isArray(gemini.data.testCases) && gemini.data.testCases.length > 0) {
        const generated = gemini.data.testCases.slice(0, 4).map((tc: any, i: number) => ({
          id: `tc_${Date.now()}_${i}`,
          name: String(tc.name || `Edge Case ${existing.length + i + 1}`),
          input: String(tc.input ?? ''),
          expectedOutput: String(tc.expectedOutput ?? ''),
          visibility: tc.visibility === 'public' ? 'public' : 'hidden',
          weight: typeof tc.weight === 'number' ? tc.weight : 20,
          timeoutMs: 2000,
          memoryLimitMb: 128,
        }));
        return NextResponse.json({ testCases: generated, source: 'gemini', model: gemini.model });
      }

      return NextResponse.json({
        testCases: buildOfflineEdgeTestCases({ language, existingCount: existing.length }),
        source: 'offline',
      });
    }

    return NextResponse.json({ error: 'Unsupported generation mode.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to generate content.' },
      { status: 500 }
    );
  }
}
