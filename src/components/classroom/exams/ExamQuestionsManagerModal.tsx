'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Edit3,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { Exam, ExamQuestion, ExamQuestionType, ExamOption, ExamQuestionTestCase } from '@/lib/classroom/models';
import { QuestionBankModal } from './QuestionBankModal';

interface ExamQuestionsManagerModalProps {
  classroomId: string;
  exam: Exam;
  onClose: () => void;
}

function formatQuestionType(type: ExamQuestionType): string {
  switch (type) {
    case 'mcq_single':
      return 'Single choice';
    case 'mcq_multiple':
      return 'Multiple select';
    case 'true_false':
      return 'True / False';
    case 'numerical':
      return 'Numerical';
    case 'short_answer':
      return 'Short answer';
    case 'programming':
      return 'Coding';
    default:
      return String(type).replace('_', ' ');
  }
}

export function ExamQuestionsManagerModal({ classroomId, exam, onClose }: ExamQuestionsManagerModalProps) {
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isBankPickerOpen, setIsBankPickerOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [questionType, setQuestionType] = useState<ExamQuestionType>('mcq_single');
  const [promptText, setPromptText] = useState('');
  const [points, setPoints] = useState(1.0);
  const [negativeMarks, setNegativeMarks] = useState(0.0);
  const [numericalTolerance, setNumericalTolerance] = useState(0.0);

  const [mcqOptions, setMcqOptions] = useState<ExamOption[]>([
    { id: 'opt_1', text: 'Option A' },
    { id: 'opt_2', text: 'Option B' },
    { id: 'opt_3', text: 'Option C' },
    { id: 'opt_4', text: 'Option D' },
  ]);
  const [singleCorrectOptionId, setSingleCorrectOptionId] = useState<string>('opt_1');
  const [multipleCorrectOptionIds, setMultipleCorrectOptionIds] = useState<string[]>(['opt_1']);
  const [partialCredit, setPartialCredit] = useState(true);

  const [trueFalseAnswer, setTrueFalseAnswer] = useState(true);
  const [numericalAnswer, setNumericalAnswer] = useState(0);

  const [acceptedAnswersStr, setAcceptedAnswersStr] = useState('');
  const [isCaseSensitive, setIsCaseSensitive] = useState(false);
  const [manualGrading, setManualGrading] = useState(false);

  const [language, setLanguage] = useState('python');
  const [initialCode, setInitialCode] = useState('def solution():\n    # Write your solution here\n    pass\n');
  const [sampleInput, setSampleInput] = useState('5\n');
  const [sampleOutput, setSampleOutput] = useState('10\n');
  const [hiddenInput, setHiddenInput] = useState('100\n');
  const [hiddenOutput, setHiddenOutput] = useState('200\n');

  const fetchQuestions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch(
        `/api/v1/classrooms/${encodeURIComponent(classroomId)}/exams/${encodeURIComponent(exam.id)}/questions`
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to load questions');
      }
      const data = await res.json();
      setQuestions(data.questions || []);
    } catch (err: any) {
      setError(err?.message || 'Error fetching questions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, [classroomId, exam.id]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBankPickerOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isBankPickerOpen, onClose]);

  const resetForm = () => {
    setEditingQuestionId(null);
    setQuestionType('mcq_single');
    setPromptText('');
    setPoints(1.0);
    setNegativeMarks(0.0);
    setNumericalTolerance(0.0);
    setMcqOptions([
      { id: 'opt_1', text: 'Option A' },
      { id: 'opt_2', text: 'Option B' },
      { id: 'opt_3', text: 'Option C' },
      { id: 'opt_4', text: 'Option D' },
    ]);
    setSingleCorrectOptionId('opt_1');
    setMultipleCorrectOptionIds(['opt_1']);
    setTrueFalseAnswer(true);
    setNumericalAnswer(0);
    setAcceptedAnswersStr('');
    setIsCaseSensitive(false);
    setManualGrading(false);
    setLanguage('python');
    setInitialCode('def solution():\n    # Write your solution here\n    pass\n');
    setSampleInput('');
    setSampleOutput('');
    setHiddenInput('');
    setHiddenOutput('');
    setIsFormOpen(false);
  };

  const startEditQuestion = (q: ExamQuestion) => {
    setEditingQuestionId(q.id);
    setQuestionType(q.questionType);
    setPromptText(q.promptText);
    setPoints(q.points);
    setNegativeMarks(q.negativeMarks || 0);
    setNumericalTolerance(q.numericalTolerance || 0);

    if (q.questionType === 'mcq_single' || q.questionType === 'mcq_multiple') {
      if (q.options && q.options.length > 0) {
        setMcqOptions(q.options);
      }
      if (q.questionType === 'mcq_single') {
        const correctId = typeof q.correctAnswer === 'string' ? q.correctAnswer : q.correctAnswer?.optionId;
        if (correctId) setSingleCorrectOptionId(correctId);
      } else {
        const correctIds = Array.isArray(q.correctAnswer) ? q.correctAnswer : q.correctAnswer?.optionIds || [];
        setMultipleCorrectOptionIds(correctIds);
        setPartialCredit(q.correctAnswer?.partialCredit !== false);
      }
    } else if (q.questionType === 'true_false') {
      setTrueFalseAnswer(
        typeof q.correctAnswer === 'boolean'
          ? q.correctAnswer
          : q.correctAnswer?.value === true || String(q.correctAnswer).toLowerCase() === 'true'
      );
    } else if (q.questionType === 'numerical') {
      const val = typeof q.correctAnswer === 'number' ? q.correctAnswer : parseFloat(q.correctAnswer?.value || 0);
      setNumericalAnswer(val);
      setNumericalTolerance(q.numericalTolerance || q.correctAnswer?.tolerance || 0);
    } else if (q.questionType === 'short_answer') {
      const accepted: string[] = Array.isArray(q.correctAnswer?.acceptedAnswers)
        ? q.correctAnswer.acceptedAnswers
        : Array.isArray(q.correctAnswer)
          ? q.correctAnswer
          : [String(q.correctAnswer?.text || '')];
      setAcceptedAnswersStr(accepted.join('\n'));
      setIsCaseSensitive(!!q.correctAnswer?.caseSensitive);
      setManualGrading(!!q.correctAnswer?.manualGrading);
    } else if (q.questionType === 'programming') {
      setLanguage(q.language || 'python');
      setInitialCode(q.initialCode || '');
      const sample = q.testCases?.find((tc) => !tc.isHidden);
      const hidden = q.testCases?.find((tc) => tc.isHidden);
      if (sample) {
        setSampleInput(sample.input || '');
        setSampleOutput(sample.expectedOutput || '');
      }
      if (hidden) {
        setHiddenInput(hidden.input || '');
        setHiddenOutput(hidden.expectedOutput || '');
      }
    }

    setIsFormOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) {
      setError('Question prompt is required');
      return;
    }

    const parsedPoints = parseFloat(String(points));
    const parsedNegative = parseFloat(String(negativeMarks));
    const parsedTolerance = parseFloat(String(numericalTolerance));

    if (!Number.isFinite(parsedPoints) || parsedPoints <= 0) {
      setError('Points must be greater than zero');
      return;
    }
    if (!Number.isFinite(parsedNegative) || parsedNegative < 0) {
      setError('Negative penalty cannot be negative');
      return;
    }
    if (questionType === 'numerical' && (!Number.isFinite(parsedTolerance) || parsedTolerance < 0)) {
      setError('Numerical tolerance cannot be negative');
      return;
    }
    if (questionType === 'mcq_multiple' && multipleCorrectOptionIds.length === 0) {
      setError('Select at least one correct choice for multiple-select questions');
      return;
    }

    let correctAnswerPayload: any = {};
    let testCasesPayload: ExamQuestionTestCase[] = [];

    if (questionType === 'mcq_single') {
      correctAnswerPayload = { optionId: singleCorrectOptionId };
    } else if (questionType === 'mcq_multiple') {
      correctAnswerPayload = { optionIds: multipleCorrectOptionIds, partialCredit };
    } else if (questionType === 'true_false') {
      correctAnswerPayload = { value: trueFalseAnswer };
    } else if (questionType === 'numerical') {
      correctAnswerPayload = { value: numericalAnswer, tolerance: numericalTolerance };
    } else if (questionType === 'short_answer') {
      const accepted = acceptedAnswersStr
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      correctAnswerPayload = {
        acceptedAnswers: accepted,
        caseSensitive: isCaseSensitive,
        manualGrading,
      };
    } else if (questionType === 'programming') {
      testCasesPayload = [
        {
          id: 'tc_sample_1',
          input: sampleInput,
          expectedOutput: sampleOutput,
          isHidden: false,
          points: Math.round(points * 0.4 * 10) / 10,
        },
        {
          id: 'tc_hidden_1',
          input: hiddenInput,
          expectedOutput: hiddenOutput,
          isHidden: true,
          points: Math.round(points * 0.6 * 10) / 10,
        },
      ];
    }

    const payload = {
      questionType,
      promptText: promptText.trim(),
      options: mcqOptions,
      correctAnswer: correctAnswerPayload,
      testCases: testCasesPayload,
      initialCode: questionType === 'programming' ? initialCode : null,
      language: questionType === 'programming' ? language : null,
      points: parsedPoints,
      negativeMarks: parsedNegative,
      numericalTolerance: Number.isFinite(parsedTolerance) ? parsedTolerance : 0,
    };

    try {
      const encodedRoom = encodeURIComponent(classroomId);
      const encodedExam = encodeURIComponent(exam.id);
      const url = editingQuestionId
        ? `/api/v1/classrooms/${encodedRoom}/exams/${encodedExam}/questions/${encodeURIComponent(editingQuestionId)}`
        : `/api/v1/classrooms/${encodedRoom}/exams/${encodedExam}/questions`;

      const method = editingQuestionId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save question');
      }

      resetForm();
      fetchQuestions();
    } catch (err: any) {
      setError(err.message || 'Error saving question');
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    try {
      setConfirmDeleteId(null);
      const res = await fetch(
        `/api/v1/classrooms/${encodeURIComponent(classroomId)}/exams/${encodeURIComponent(exam.id)}/questions/${encodeURIComponent(qId)}`,
        {
          method: 'DELETE',
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete question');
      }
      fetchQuestions();
    } catch (err: any) {
      setError(err.message || 'Failed to delete question');
    }
  };

  const handleImportFromBank = async (bankItem: any, pointsOverride?: number) => {
    const res = await fetch(`/api/v1/classrooms/${classroomId}/exams/${exam.id}/questions/import-from-bank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bankQuestionId: bankItem.id,
        pointsOverride,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to import question from bank');
    }
    await fetchQuestions();
  };

  const handleMoveQuestion = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= questions.length) return;

    const newOrder = [...questions];
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    setQuestions(newOrder);

    try {
      await fetch(`/api/v1/classrooms/${classroomId}/exams/${exam.id}/questions/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedQuestionIds: newOrder.map((q) => q.id) }),
      });
    } catch {
      fetchQuestions();
    }
  };

  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 cortex-modal-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isBankPickerOpen) onClose();
        }}
      >
        <div className="bg-[#0b0c0e] border border-white/[0.1] rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden cortex-modal-surface">
        {/* Clean Header with Inline Toolbar */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-zinc-100 truncate">{exam.title}</h2>
            <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
              {questions.length} {questions.length === 1 ? 'question' : 'questions'} · {totalPoints} total marks
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isFormOpen && (
              <>
                <button
                  type="button"
                  onClick={() => setIsBankPickerOpen(true)}
                  className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Import from Bank</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setIsFormOpen(true);
                  }}
                  className="h-8 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                  <span>Add Question</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 rounded-lg hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="px-3.5 py-2.5 bg-rose-950/30 border border-rose-500/30 text-rose-200 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Authoring Form */}
          {isFormOpen && (
            <form
              onSubmit={handleSaveQuestion}
              className="bg-[#111216] border border-white/[0.1] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h3 className="text-sm font-semibold text-zinc-100">
                  {editingQuestionId ? 'Edit Question' : 'New Question'}
                </h3>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Type</label>
                  <select
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value as ExamQuestionType)}
                    className="w-full px-3 py-2 bg-[#16181e] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  >
                    <option value="mcq_single">Single choice MCQ</option>
                    <option value="mcq_multiple">Multiple select MCQ</option>
                    <option value="true_false">True / False</option>
                    <option value="numerical">Numerical</option>
                    <option value="short_answer">Short answer</option>
                    <option value="programming">Coding problem</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Marks</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={points}
                    onChange={(e) => setPoints(parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-[#16181e] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Negative Penalty</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={negativeMarks}
                    onChange={(e) => setNegativeMarks(parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-[#16181e] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Question Prompt <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Write the question clear and unambiguous..."
                  className="w-full px-3 py-2 bg-[#16181e] border border-white/[0.08] rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
              </div>

              {questionType === 'mcq_single' && (
                <div className="space-y-2 border border-white/[0.08] rounded-lg p-3.5 bg-[#0c0d10]">
                  <span className="block text-xs font-medium text-zinc-300">
                    Choices (select the correct answer)
                  </span>
                  {mcqOptions.map((opt, i) => (
                    <div key={opt.id} className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="correct_mcq_single"
                        checked={singleCorrectOptionId === opt.id}
                        onChange={() => setSingleCorrectOptionId(opt.id)}
                        className="accent-amber-400 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const updated = [...mcqOptions];
                          updated[i].text = e.target.value;
                          setMcqOptions(updated);
                        }}
                        placeholder={`Option ${i + 1}`}
                        className="flex-1 px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                      />
                      {mcqOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setMcqOptions(mcqOptions.filter((o) => o.id !== opt.id))}
                          className="p-1 text-zinc-500 hover:text-rose-400 transition-colors"
                          aria-label="Remove option"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {mcqOptions.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        setMcqOptions([
                          ...mcqOptions,
                          { id: `opt_${Date.now()}`, text: `Option ${mcqOptions.length + 1}` },
                        ])
                      }
                      className="text-xs text-amber-300 hover:text-amber-200 pt-1 block font-medium"
                    >
                      + Add option
                    </button>
                  )}
                </div>
              )}

              {questionType === 'mcq_multiple' && (
                <div className="space-y-2 border border-white/[0.08] rounded-lg p-3.5 bg-[#0c0d10]">
                  <span className="block text-xs font-medium text-zinc-300">
                    Choices (check all correct answers)
                  </span>
                  {mcqOptions.map((opt, i) => {
                    const isChecked = multipleCorrectOptionIds.includes(opt.id);
                    return (
                      <div key={opt.id} className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setMultipleCorrectOptionIds([...multipleCorrectOptionIds, opt.id]);
                            } else {
                              setMultipleCorrectOptionIds(multipleCorrectOptionIds.filter((id) => id !== opt.id));
                            }
                          }}
                          className="accent-amber-400 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            const updated = [...mcqOptions];
                            updated[i].text = e.target.value;
                            setMcqOptions(updated);
                          }}
                          className="flex-1 px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                        />
                      </div>
                    );
                  })}
                  <label className="flex items-center gap-2 text-xs text-zinc-400 pt-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={partialCredit}
                      onChange={(e) => setPartialCredit(e.target.checked)}
                      className="accent-amber-400"
                    />
                    <span>Award partial credit for partially correct selections</span>
                  </label>
                </div>
              )}

              {questionType === 'true_false' && (
                <div className="border border-white/[0.08] rounded-lg p-3.5 bg-[#0c0d10] flex items-center gap-5">
                  <span className="text-xs font-medium text-zinc-300">Correct answer</span>
                  <label className="flex items-center gap-2 text-xs text-zinc-100 cursor-pointer">
                    <input
                      type="radio"
                      name="tf_correct"
                      checked={trueFalseAnswer === true}
                      onChange={() => setTrueFalseAnswer(true)}
                      className="accent-amber-400"
                    />
                    <span>True</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-zinc-100 cursor-pointer">
                    <input
                      type="radio"
                      name="tf_correct"
                      checked={trueFalseAnswer === false}
                      onChange={() => setTrueFalseAnswer(false)}
                      className="accent-amber-400"
                    />
                    <span>False</span>
                  </label>
                </div>
              )}

              {questionType === 'numerical' && (
                <div className="border border-white/[0.08] rounded-lg p-3.5 bg-[#0c0d10] grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Exact Value</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={numericalAnswer}
                      onChange={(e) => setNumericalAnswer(parseFloat(e.target.value))}
                      className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Tolerance (+/-)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={numericalTolerance}
                      onChange={(e) => setNumericalTolerance(parseFloat(e.target.value))}
                      placeholder="0.05"
                      className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100"
                    />
                  </div>
                </div>
              )}

              {questionType === 'short_answer' && (
                <div className="border border-white/[0.08] rounded-lg p-3.5 bg-[#0c0d10] space-y-2.5">
                  <span className="block text-xs font-medium text-zinc-300">Accepted Answers (one per line)</span>
                  <textarea
                    rows={2}
                    value={acceptedAnswersStr}
                    onChange={(e) => setAcceptedAnswersStr(e.target.value)}
                    placeholder="O(n log n)"
                    className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 resize-none"
                  />
                  <div className="flex gap-5">
                    <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isCaseSensitive}
                        onChange={(e) => setIsCaseSensitive(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Case sensitive</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={manualGrading}
                        onChange={(e) => setManualGrading(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Grade manually</span>
                    </label>
                  </div>
                </div>
              )}

              {questionType === 'programming' && (
                <div className="border border-white/[0.08] rounded-lg p-3.5 bg-[#0c0d10] space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Language</label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full sm:w-48 px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100"
                    >
                      <option value="python">Python 3.12</option>
                      <option value="javascript">JavaScript (Node 22)</option>
                      <option value="typescript">TypeScript 5.6</option>
                      <option value="cpp">C++ (GCC 14)</option>
                      <option value="java">Java 17</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Starter Code</label>
                    <textarea
                      rows={4}
                      value={initialCode}
                      onChange={(e) => setInitialCode(e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-zinc-300">Sample Test Case</span>
                      <textarea
                        rows={2}
                        value={sampleInput}
                        onChange={(e) => setSampleInput(e.target.value)}
                        placeholder="Sample stdin"
                        className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 font-mono"
                      />
                      <textarea
                        rows={2}
                        value={sampleOutput}
                        onChange={(e) => setSampleOutput(e.target.value)}
                        placeholder="Expected stdout"
                        className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-zinc-300">Hidden Grading Test</span>
                      <textarea
                        rows={2}
                        value={hiddenInput}
                        onChange={(e) => setHiddenInput(e.target.value)}
                        placeholder="Hidden stdin"
                        className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 font-mono"
                      />
                      <textarea
                        rows={2}
                        value={hiddenOutput}
                        onChange={(e) => setHiddenOutput(e.target.value)}
                        placeholder="Expected stdout"
                        className="w-full px-2.5 py-1.5 bg-[#16181e] border border-white/[0.08] rounded-md text-xs text-zinc-100 font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="h-8 px-3.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs transition-colors"
                >
                  {editingQuestionId ? 'Save Changes' : 'Add to Exam'}
                </button>
              </div>
            </form>
          )}

          {/* Empty State */}
          {!isLoading && questions.length === 0 && !isFormOpen && (
            <div className="py-12 border border-dashed border-white/[0.1] rounded-xl text-center space-y-2.5">
              <p className="text-sm font-medium text-zinc-300">No questions yet</p>
              <p className="text-xs text-zinc-500">Add a custom question or import items from your Question Bank.</p>
            </div>
          )}

          {/* Clean Hairlined Question List */}
          {questions.length > 0 && (
            <div className="bg-[#101114] border border-white/[0.08] rounded-xl divide-y divide-white/[0.06] overflow-hidden">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors group"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* Order & subtle reorder controls */}
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <span className="font-mono text-xs text-zinc-500 tabular-nums w-5 text-right">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex flex-col opacity-40 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleMoveQuestion(idx, 'up')}
                          disabled={idx === 0}
                          aria-label="Move question up"
                          className="p-0.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-20 transition-colors"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveQuestion(idx, 'down')}
                          disabled={idx === questions.length - 1}
                          aria-label="Move question down"
                          className="p-0.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-20 transition-colors"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Question Content */}
                    <div className="space-y-1 min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium text-zinc-100 leading-snug line-clamp-2">
                        {q.promptText}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
                        <span>{formatQuestionType(q.questionType)}</span>
                        <span className="text-zinc-600">·</span>
                        <span>
                          {q.points} {q.points === 1 ? 'pt' : 'pts'}
                        </span>
                        {q.negativeMarks > 0 && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-rose-400">-{q.negativeMarks} penalty</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-1 shrink-0 opacity-65 group-hover:opacity-100 transition-opacity">
                    {confirmDeleteId === q.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold transition-colors"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded bg-white/[0.08] hover:bg-white/[0.14] text-zinc-300 text-[11px] transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditQuestion(q)}
                          aria-label="Edit question"
                          className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(q.id)}
                          aria-label="Delete question"
                          className="p-1.5 rounded-lg hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>

    {isBankPickerOpen && (
      <QuestionBankModal
        pickerMode={true}
        onImportToExam={handleImportFromBank}
        onClose={() => setIsBankPickerOpen(false)}
      />
    )}
    </>
  );
}
