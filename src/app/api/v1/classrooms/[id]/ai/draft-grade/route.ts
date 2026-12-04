import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { aiRateLimiter } from '@/lib/execution/rate-limiter';
import {
  buildOfflineFeedbackDraft,
  callGeminiJson,
} from '@/lib/classroom/ai-helpers';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      return NextResponse.json(
        { error: auth.error || 'Teacher authorization required.' },
        { status: 403 }
      );
    }

    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    if (!aiRateLimiter.checkRateLimit(ip).allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const {
      target = 'assignment_submission',
      promptText = '',
      studentCode = '',
      studentAnswer = '',
      language = 'python',
      maxScore = 100,
      autoScore = 0,
      testResults = [],
      rubric = [],
      apiKey,
    } = body as any;

    const maxNumeric = Math.max(1, Number(maxScore) || 100);
    const autoNumeric = Math.max(0, Number(autoScore) || 0);

    if (target === 'exam_response') {
      const prompt = `Draft a fair teacher grading suggestion for a student's exam answer. Never exaggerate or add filler.
Question (max ${maxNumeric} pts): ${String(promptText).slice(0, 1200)}
Student Answer: ${String(studentAnswer || studentCode).slice(0, 3000)}
Current auto-score: ${autoNumeric}
Return ONLY valid JSON: { "suggestedPoints": number, "notesDraft": "1-2 concise sentences explaining marks earned/deducted" }`;

      const gemini = await callGeminiJson<{ suggestedPoints?: number; notesDraft?: string }>(prompt, { apiKey });
      if (gemini?.data?.notesDraft) {
        const pts = Math.min(maxNumeric, Math.max(0, Number(gemini.data.suggestedPoints ?? autoNumeric)));
        return NextResponse.json({
          suggestedScore: pts,
          feedbackDraft: String(gemini.data.notesDraft),
          source: 'gemini',
          model: gemini.model,
        });
      }

      const offlinePoints = autoNumeric > 0
        ? Math.min(maxNumeric, autoNumeric)
        : String(studentAnswer || studentCode).trim().length > 10
          ? Math.round(maxNumeric * 0.5)
          : 0;
      return NextResponse.json({
        suggestedScore: offlinePoints,
        feedbackDraft: String(studentAnswer || studentCode).trim().length > 0
          ? 'Reviewed response structure. Verify key requirements before finalizing marks.'
          : 'No response submitted for this question.',
        source: 'offline',
      });
    }

    const trimmedResults = Array.isArray(testResults)
      ? testResults.slice(0, 12).map((tr: any) => ({
          status: tr.status || (tr.passed ? 'passed' : 'failed'),
          score: tr.score ?? 0,
          maxScore: tr.maxScore ?? 0,
          error: typeof tr.error === 'string' ? tr.error.slice(0, 200) : undefined,
        }))
      : [];

    const rubricLines = Array.isArray(rubric) && rubric.length > 0
      ? `Rubric criteria: ${JSON.stringify(rubric.map((r: any) => ({ id: r.id, title: r.title, maxPoints: r.maxPoints })))}`
      : '';

    const prompt = `You are helping a teacher draft grading feedback for a ${language} coding submission.
Problem: ${String(promptText).slice(0, 1000)}
Max score: ${maxNumeric}, Auto-grader score: ${autoNumeric}
Test results: ${JSON.stringify(trimmedResults)}
${rubricLines}
Student code:
\`\`\`${language}
${String(studentCode).slice(0, 4500)}
\`\`\`
Return ONLY valid JSON:
{
  "suggestedScore": number between 0 and ${maxNumeric},
  "feedbackDraft": "2 concise, constructive sentences referencing specific strengths or bugs in the code",
  "rubricScores": { "<criterionId>": number }
}`;

    const gemini = await callGeminiJson<{
      suggestedScore?: number;
      feedbackDraft?: string;
      rubricScores?: Record<string, number>;
    }>(prompt, { apiKey });

    if (gemini?.data?.feedbackDraft) {
      const clampedScore = Math.min(
        maxNumeric,
        Math.max(0, Math.round(Number(gemini.data.suggestedScore ?? autoNumeric)))
      );
      return NextResponse.json({
        suggestedScore: clampedScore,
        feedbackDraft: String(gemini.data.feedbackDraft),
        rubricScores: gemini.data.rubricScores,
        source: 'gemini',
        model: gemini.model,
      });
    }

    const offline = buildOfflineFeedbackDraft({
      maxScore: maxNumeric,
      autoScore: autoNumeric,
      testResults: trimmedResults as any,
      code: String(studentCode),
    });

    const rubricScores: Record<string, number> | undefined =
      Array.isArray(rubric) && rubric.length > 0
        ? Object.fromEntries(
            rubric.map((r: any) => {
              const ratio = maxNumeric > 0 ? offline.suggestedScore / maxNumeric : 0;
              const maxPts = Number(r.maxPoints ?? r.maxScore ?? 10);
              return [String(r.id), Math.round(maxPts * ratio)];
            })
          )
        : undefined;

    return NextResponse.json({
      suggestedScore: offline.suggestedScore,
      feedbackDraft: offline.feedbackDraft,
      rubricScores,
      source: 'offline',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to draft grade.' },
      { status: 500 }
    );
  }
}
