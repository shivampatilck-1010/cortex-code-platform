// Cortex Online Examination System — Objective Auto-Grading Engine
// Evaluates student responses server-side against marking keys with full support for negative marks,
// partial credit, numerical tolerance, and case sensitivity.

import { ExamQuestion } from './models';

export interface GradeResult {
  earnedPoints: number;
  maxPoints: number;
  isCorrect: boolean;
  status: 'auto_graded' | 'pending';
  feedback?: string;
}

/**
 * Grades a single question response server-side.
 * Client responses cannot forge earnedPoints for programming questions; only trusted server execution results are honored.
 */
export function gradeQuestionResponse(
  question: ExamQuestion,
  studentResponse: any,
  options?: { trustedExecution?: { passedTests: number; totalTests: number } }
): GradeResult {
  const rawPoints = typeof question.points === 'number'
    ? question.points
    : (question.points !== undefined && question.points !== null ? Number(question.points) : 1.0);
  const points = Number.isFinite(rawPoints) && rawPoints >= 0 ? rawPoints : 1.0;
  const rawNeg = Number(question.negativeMarks || 0.0);
  const negative = Number.isFinite(rawNeg) ? Math.abs(rawNeg) : 0.0;
  const penalty = negative > 0 ? -negative : 0;

  // If no response provided, award 0 points (no negative penalty unless answered)
  if (studentResponse === undefined || studentResponse === null || studentResponse === '') {
    return {
      earnedPoints: 0,
      maxPoints: points,
      isCorrect: false,
      status: 'auto_graded',
      feedback: 'Unanswered',
    };
  }

  const correctAnswer = question.correctAnswer || {};

  switch (question.questionType) {
    case 'mcq_single': {
      // Expected correctAnswer: { optionId: string } (also accepts selectedOptionId / legacy correctOptionId) or string ID
      const expectedId = typeof correctAnswer === 'string'
        ? correctAnswer
        : (correctAnswer.optionId || correctAnswer.selectedOptionId || correctAnswer.correctOptionId);
      const selectedId = typeof studentResponse === 'string'
        ? studentResponse.trim()
        : (typeof (studentResponse?.optionId ?? studentResponse?.selectedOptionId) === 'string'
            ? (studentResponse.optionId ?? studentResponse.selectedOptionId).trim()
            : '');

      if (!selectedId) {
        return { earnedPoints: 0, maxPoints: points, isCorrect: false, status: 'auto_graded', feedback: 'Unanswered' };
      }

      if (expectedId && selectedId === expectedId) {
        return { earnedPoints: points, maxPoints: points, isCorrect: true, status: 'auto_graded' };
      } else {
        return { earnedPoints: penalty, maxPoints: points, isCorrect: false, status: 'auto_graded' };
      }
    }

    case 'mcq_multiple': {
      // Expected correctAnswer: { optionIds: string[], partialCredit?: boolean } (also accepts selectedOptionIds / legacy correctOptionIds)
      const expectedIds: string[] = Array.isArray(correctAnswer)
        ? correctAnswer
        : (Array.isArray(correctAnswer.optionIds)
            ? correctAnswer.optionIds
            : (Array.isArray(correctAnswer.selectedOptionIds)
                ? correctAnswer.selectedOptionIds
                : (Array.isArray(correctAnswer.correctOptionIds) ? correctAnswer.correctOptionIds : [])));
      const selectedIds: string[] = Array.isArray(studentResponse)
        ? studentResponse
        : (Array.isArray(studentResponse?.optionIds) ? studentResponse.optionIds : (Array.isArray(studentResponse?.selectedOptionIds) ? studentResponse.selectedOptionIds : []));

      const expectedSet = new Set(expectedIds);
      const selectedSet = new Set(selectedIds);

      if (selectedSet.size === 0) {
        return { earnedPoints: 0, maxPoints: points, isCorrect: false, status: 'auto_graded', feedback: 'Unanswered' };
      }
      if (expectedSet.size === 0) {
        return { earnedPoints: 0, maxPoints: points, isCorrect: false, status: 'auto_graded' };
      }

      // Check if any selected option is incorrect
      let wrongSelected = 0;
      let correctSelected = 0;

      for (const id of selectedSet) {
        if (expectedSet.has(id)) {
          correctSelected++;
        } else {
          wrongSelected++;
        }
      }

      const allowPartial = correctAnswer.partialCredit !== false;

      if (wrongSelected === 0 && correctSelected === expectedSet.size) {
        return { earnedPoints: points, maxPoints: points, isCorrect: true, status: 'auto_graded' };
      }

      if (allowPartial) {
        // Partial score: correct selections minus wrong selections
        const fraction = Math.max(0, (correctSelected - wrongSelected) / expectedSet.size);
        const earned = Math.round(fraction * points * 100) / 100;
        return {
          earnedPoints: earned,
          maxPoints: points,
          isCorrect: earned === points,
          status: 'auto_graded',
        };
      }

      return { earnedPoints: penalty, maxPoints: points, isCorrect: false, status: 'auto_graded' };
    }

    case 'true_false': {
      // Expected correctAnswer: boolean or { value: boolean | 'true' | 'false' } (also accepts legacy { correctAnswer: boolean })
      const rawExpectedTf = typeof correctAnswer === 'boolean'
        ? correctAnswer
        : (correctAnswer.value !== undefined ? correctAnswer.value : correctAnswer.correctAnswer);
      const expectedVal = typeof rawExpectedTf === 'boolean'
        ? rawExpectedTf
        : String(rawExpectedTf ?? correctAnswer).trim().toLowerCase() === 'true';
      let studentVal: boolean | null = null;
      if (typeof studentResponse === 'boolean') {
        studentVal = studentResponse;
      } else if (typeof studentResponse?.value === 'boolean') {
        studentVal = studentResponse.value;
      } else {
        const rawStr = typeof studentResponse === 'string'
          ? studentResponse
          : (typeof studentResponse?.value === 'string' ? studentResponse.value : '');
        const norm = rawStr.trim().toLowerCase();
        if (norm === 'true') studentVal = true;
        else if (norm === 'false') studentVal = false;
      }

      if (studentVal === null) {
        return { earnedPoints: 0, maxPoints: points, isCorrect: false, status: 'auto_graded', feedback: 'Unanswered' };
      }

      if (studentVal === expectedVal) {
        return { earnedPoints: points, maxPoints: points, isCorrect: true, status: 'auto_graded' };
      } else {
        return { earnedPoints: penalty, maxPoints: points, isCorrect: false, status: 'auto_graded' };
      }
    }

    case 'numerical': {
      // Expected correctAnswer: { value: number, tolerance?: number }
      const expectedNum = typeof correctAnswer === 'number'
        ? correctAnswer
        : parseFloat(correctAnswer.value !== undefined ? correctAnswer.value : correctAnswer);
      const rawTol = question.numericalTolerance || correctAnswer.tolerance || 0.0;
      const tolerance = Number.isFinite(Number(rawTol)) ? Math.max(0, Number(rawTol)) : 0.0;
      const rawStudentVal = typeof studentResponse === 'object' && studentResponse !== null
        ? studentResponse.value
        : studentResponse;
      if (rawStudentVal === undefined || rawStudentVal === null || String(rawStudentVal).trim() === '') {
        return { earnedPoints: 0, maxPoints: points, isCorrect: false, status: 'auto_graded', feedback: 'Unanswered' };
      }
      const studentNum = typeof rawStudentVal === 'number'
        ? rawStudentVal
        : parseFloat(String(rawStudentVal));

      if (!Number.isFinite(studentNum) || !Number.isFinite(expectedNum)) {
        return { earnedPoints: penalty, maxPoints: points, isCorrect: false, status: 'auto_graded' };
      }

      const diff = Math.abs(studentNum - expectedNum);
      if (diff <= tolerance) {
        return { earnedPoints: points, maxPoints: points, isCorrect: true, status: 'auto_graded' };
      } else {
        return { earnedPoints: penalty, maxPoints: points, isCorrect: false, status: 'auto_graded' };
      }
    }

    case 'short_answer': {
      // If teacher configured manual grading:
      if (correctAnswer.manualGrading === true) {
        return {
          earnedPoints: 0,
          maxPoints: points,
          isCorrect: false,
          status: 'pending',
          feedback: 'Awaiting manual teacher evaluation',
        };
      }

      // Expected correctAnswer: { acceptedAnswers: string[], caseSensitive?: boolean }
      const accepted: string[] = Array.isArray(correctAnswer)
        ? correctAnswer
        : (Array.isArray(correctAnswer.acceptedAnswers) ? correctAnswer.acceptedAnswers : [String(correctAnswer.text || correctAnswer)]);

      const caseSensitive = !!correctAnswer.caseSensitive;
      const rawText = typeof studentResponse === 'string'
        ? studentResponse
        : (typeof studentResponse?.text === 'string' ? studentResponse.text : '');
      const studentText = rawText.trim();

      if (!studentText) {
        return { earnedPoints: 0, maxPoints: points, isCorrect: false, status: 'auto_graded', feedback: 'Unanswered' };
      }

      const isMatch = accepted.some((item) => {
        if (typeof item !== 'string') return false;
        const normItem = item.trim();
        return caseSensitive
          ? normItem === studentText
          : normItem.toLowerCase() === studentText.toLowerCase();
      });

      if (isMatch) {
        return { earnedPoints: points, maxPoints: points, isCorrect: true, status: 'auto_graded' };
      } else {
        return { earnedPoints: penalty, maxPoints: points, isCorrect: false, status: 'auto_graded' };
      }
    }

    case 'programming': {
      // Programming question scoring: client-supplied earnedPoints are strictly rejected to prevent score forgery.
      // Trusted execution results can only be passed via server-controlled options.trustedExecution.
      if (options?.trustedExecution && typeof options.trustedExecution.passedTests === 'number') {
        const total = Math.max(1, options.trustedExecution.totalTests || 1);
        const ratio = Math.min(1, Math.max(0, options.trustedExecution.passedTests / total));
        const earned = Math.round(ratio * points * 100) / 100;
        return {
          earnedPoints: earned,
          maxPoints: points,
          isCorrect: earned === points,
          status: 'auto_graded',
          feedback: `Passed ${options.trustedExecution.passedTests}/${total} automated tests`,
        };
      }
      return {
        earnedPoints: 0,
        maxPoints: points,
        isCorrect: false,
        status: 'pending',
        feedback: 'Awaiting server test execution or manual teacher evaluation',
      };
    }

    default:
      return {
        earnedPoints: 0,
        maxPoints: points,
        isCorrect: false,
        status: 'pending',
        feedback: 'Unsupported question type for auto-grading',
      };
  }
}
