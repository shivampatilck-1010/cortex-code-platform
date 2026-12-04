import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { aiRateLimiter } from '@/lib/execution/rate-limiter';
import { Assignment } from '@/lib/classroom/models';
import { findSimilarSubmissions } from '@/lib/classroom/similarity';
import { buildOfflineClassSummary, callGeminiJson } from '@/lib/classroom/ai-helpers';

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
    const { scope = 'class_summary', assignmentId, minSimilarity = 72, integrityEvents, studentName, apiKey } = body as any;

    if (scope === 'similarity') {
      const assignments = await classroomDb.listAssignments(id);
      const assignmentsById = new Map<string, Assignment>(assignments.map((a) => [a.id, a]));
      const submissions = assignmentId
        ? await classroomDb.listSubmissions(assignmentId)
        : await classroomDb.listSubmissionsForClassroom(id);

      const pairs = findSimilarSubmissions(submissions, assignmentsById, {
        minPercent: Number(minSimilarity) || 72,
        maxPairs: 15,
      });

      if (pairs.length > 0 && body.includeExplanation !== false) {
        const top = pairs.slice(0, 3);
        const prompt = `Summarize in one short factual sentence per pair why these two student submissions look structurally similar (do not accuse, describe shared patterns).
Pairs: ${JSON.stringify(
          top.map((p, idx) => ({
            idx,
            assignment: p.assignmentTitle,
            similarityPercent: p.similarityPercent,
            snippetA: p.codeA.slice(0, 700),
            snippetB: p.codeB.slice(0, 700),
          }))
        )}
Return ONLY valid JSON: { "reasons": ["reason for pair 0", ...] }`;

        const gemini = await callGeminiJson<{ reasons?: string[] }>(prompt, { apiKey });
        if (gemini?.data?.reasons && Array.isArray(gemini.data.reasons)) {
          gemini.data.reasons.forEach((reason, idx) => {
            if (typeof reason === 'string' && reason.trim() && top[idx]) {
              top[idx].reason = reason.trim();
            }
          });
        }
      }

      return NextResponse.json({ pairs, totalChecked: submissions.length });
    }

    if (scope === 'integrity_digest') {
      const events = Array.isArray(integrityEvents) ? integrityEvents : [];
      const counts = new Map<string, number>();
      for (const ev of events) {
        const type = String(ev?.eventType || 'event');
        counts.set(type, (counts.get(type) || 0) + 1);
      }
      const breakdown = Array.from(counts.entries())
        .map(([k, v]) => `${k.replace(/_/g, ' ')} (${v}x)`)
        .join(', ');
      const highCount = events.filter((e: any) => e?.severity === 'high' || e?.severity === 'critical').length;
      const summary =
        events.length === 0
          ? 'No integrity events recorded.'
          : `${studentName || 'Candidate'} logged ${events.length} integrity event${events.length === 1 ? '' : 's'}${highCount > 0 ? ` (${highCount} high-severity)` : ''}: ${breakdown}.`;
      return NextResponse.json({ summary });
    }

    // Default: class_summary
    const [analytics, assignments, submissions] = await Promise.all([
      classroomDb.getClassroomAnalytics(id),
      classroomDb.listAssignments(id),
      classroomDb.listSubmissionsForClassroom(id),
    ]);

    const offline = buildOfflineClassSummary({ analytics, submissions, assignments });

    const prompt = `Summarize where this coding class is struggling based on these factual numbers. Keep it direct and plain English (no buzzwords).
Data:
- Students: ${analytics.totalStudents}, Average Score: ${analytics.averageScore}%, Completion: ${analytics.completionRate}%
- At Risk: ${analytics.atRiskCount}, Pending Grading: ${analytics.pendingGrading}
- Failure Breakdown: ${JSON.stringify(analytics.commonFailureStates || {})}
- Quantitative Highlights: ${JSON.stringify(offline.bullets)}
Return ONLY valid JSON: { "headline": "1 concise sentence", "bullets": ["bullet 1", "bullet 2", "bullet 3"] }`;

    const gemini = await callGeminiJson<{ headline?: string; bullets?: string[] }>(prompt, { apiKey });
    if (gemini?.data?.headline && Array.isArray(gemini.data.bullets) && gemini.data.bullets.length > 0) {
      return NextResponse.json({
        headline: String(gemini.data.headline),
        bullets: gemini.data.bullets.map(String).slice(0, 4),
        source: 'gemini',
        model: gemini.model,
      });
    }

    return NextResponse.json({
      headline: offline.headline,
      bullets: offline.bullets,
      source: 'offline',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to generate classroom insights.' },
      { status: 500 }
    );
  }
}
