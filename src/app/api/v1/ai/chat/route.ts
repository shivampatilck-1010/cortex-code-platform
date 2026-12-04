import { ClassroomAuth } from "@/lib/classroom/auth";
import { classroomDb } from "@/lib/classroom/db";
import { AIPolicy } from "@/lib/classroom/models";
import {
  buildStudentPolicyInstruction,
  callGeminiText,
  generateOfflineStudentHint,
  resolveGeminiApiKey,
} from "@/lib/classroom/ai-helpers";
import { NextRequest, NextResponse } from 'next/server';
import { aiRateLimiter } from '@/lib/execution/rate-limiter';

async function readJsonBody(req: NextRequest, maxSize: number = 512 * 1024) {
  const text = await req.text();
  if (text.length > maxSize) throw new Error("Payload too large");
  return JSON.parse(text);
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json({ error: "Invalid Content-Type" }, { status: 415 });
    }

    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Authentication required for AI context." }, { status: 401 });
    }

    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const rateCheck = aiRateLimiter.checkRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "AI request rate limit exceeded." },
        { status: 429 }
      );
    }

    let body: any;
    try {
      body = await readJsonBody(req);
    } catch (err: any) {
      if (err.message === "Payload too large") return NextResponse.json({ error: "Payload too large" }, { status: 413 });
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const {
      userMessage = "",
      code = "",
      language = "javascript",
      classroomId,
      assignmentId,
      stderr = "",
      failedTestSummary = "",
      problemTitle = "",
    } = body;

    let effectivePolicy: AIPolicy = 'full';
    let assignmentTitle = problemTitle;
    let assignmentDescription = '';

    if (classroomId) {
      const membershipResult = await ClassroomAuth.verifyClassroomMembership(user, classroomId);
      if (!membershipResult.authorized) {
        return NextResponse.json({ error: "Not a member of this classroom." }, { status: 403 });
      }

      const classroom = await classroomDb.getClassroom(classroomId);
      if (assignmentId) {
        const assignment = await classroomDb.getAssignment(assignmentId);
        if (!assignment || assignment.classroomId !== classroomId) {
          return NextResponse.json({ error: "Assignment not found in this classroom." }, { status: 404 });
        }

        assignmentTitle = assignment.title || problemTitle;
        assignmentDescription = (assignment.description || assignment.instructions || '').slice(0, 1000);

        const isTeacher = membershipResult.role === "teacher" || membershipResult.role === "admin";
        const policy: AIPolicy = assignment.aiPolicy || classroom?.settings?.defaultAIPolicy || "hints_only";
        if (!isTeacher) {
          effectivePolicy = policy;
          if (policy === "disabled") {
            return NextResponse.json(
              { error: "AI assistance has been disabled by your instructor for this assignment." },
              { status: 403 }
            );
          }
        }
      }
    }

    const codeSnippet = (code || "").slice(0, 5000);
    const msg = (userMessage || "").slice(0, 1000);
    const stderrSnippet = typeof stderr === 'string' ? stderr.slice(0, 1500) : '';
    const testSnippet = typeof failedTestSummary === 'string' ? failedTestSummary.slice(0, 800) : '';

    const key = resolveGeminiApiKey(body.apiKey);
    if (!key) {
      const offlineReply = generateOfflineStudentHint({
        policy: effectivePolicy,
        code: codeSnippet,
        language,
        userMessage: msg,
        stderr: stderrSnippet,
        failedTestSummary: testSnippet,
      });
      return NextResponse.json(
        { reply: offlineReply, model: "cortex-offline-fallback", policy: effectivePolicy },
        { status: 200 }
      );
    }

    const policyInstruction = buildStudentPolicyInstruction(effectivePolicy);
    const contextLines = [
      assignmentTitle ? `Problem: ${assignmentTitle}` : '',
      assignmentDescription ? `Summary: ${assignmentDescription}` : '',
      stderrSnippet ? `Compiler/Runtime Error:\n${stderrSnippet}` : '',
      testSnippet ? `Test Run Summary: ${testSnippet}` : '',
    ].filter(Boolean).join('\n');

    const prompt = `${policyInstruction}

The user is working on ${language} code.
${contextLines ? `${contextLines}\n` : ''}
Current code:
\`\`\`${language}
${codeSnippet}
\`\`\`
Student/User question: ${msg}
Reply:`;

    const result = await callGeminiText(prompt, {
      apiKey: key,
      temperature: effectivePolicy === 'full' ? 0.4 : 0.25,
      maxOutputTokens: 800,
    });

    if (result) {
      return NextResponse.json({ reply: result.text, model: result.model, policy: effectivePolicy });
    }

    const fallback = generateOfflineStudentHint({
      policy: effectivePolicy,
      code: codeSnippet,
      language,
      userMessage: msg,
      stderr: stderrSnippet,
      failedTestSummary: testSnippet,
    });
    return NextResponse.json(
      { reply: fallback, model: "cortex-offline-fallback", policy: effectivePolicy },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ reply: "System error" }, { status: 200 });
  }
}
