'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Edit3,
  Copy,
  Archive,
  RefreshCw,
  Search,
  BookOpen,
  Code2,
  HelpCircle,
  CheckCircle,
  AlertCircle,
  Tag,
  Save,
  Check,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { QuestionBankItem, QuestionBankDifficulty, ExamQuestionType, ExamOption, ExamQuestionTestCase } from '@/lib/classroom/models';
import { getClientGeminiKey } from '@/lib/classroom/ai-client';

interface QuestionBankModalProps {
  onClose: () => void;
  pickerMode?: boolean;
  onImportToExam?: (bankItem: QuestionBankItem, pointsOverride?: number) => Promise<void>;
}

export function QuestionBankModal({ onClose, pickerMode = false, onImportToExam }: QuestionBankModalProps) {
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [includeArchived, setIncludeArchived] = useState(false);

  // Authoring Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSubject, setFormSubject] = useState('Computer Science');
  const [formTopic, setFormTopic] = useState('Algorithms');
  const [formDifficulty, setFormDifficulty] = useState<QuestionBankDifficulty>('medium');
  const [formType, setFormType] = useState<ExamQuestionType>('mcq_single');
  const [formPrompt, setFormPrompt] = useState('');
  const [formPoints, setFormPoints] = useState(1.0);
  const [formNegativeMarks, setFormNegativeMarks] = useState(0.0);
  const [formTolerance, setFormTolerance] = useState(0.0);
  const [formTags, setFormTags] = useState('dsa, general');

  // Question specific fields
  const [mcqOptions, setMcqOptions] = useState<ExamOption[]>([
    { id: 'opt_1', text: 'Option A' },
    { id: 'opt_2', text: 'Option B' },
    { id: 'opt_3', text: 'Option C' },
    { id: 'opt_4', text: 'Option D' },
  ]);
  const [singleCorrect, setSingleCorrect] = useState('opt_1');
  const [multipleCorrect, setMultipleCorrect] = useState<string[]>(['opt_1']);
  const [tfAnswer, setTfAnswer] = useState(true);
  const [shortAnswerStr, setShortAnswerStr] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [manualGrading, setManualGrading] = useState(false);
  const [codeLanguage, setCodeLanguage] = useState('python');
  const [starterCode, setStarterCode] = useState('def solution():\n    # Implement solution\n    pass\n');
  const [sampleInput, setSampleInput] = useState('5\n');
  const [sampleOutput, setSampleOutput] = useState('10\n');
  const [hiddenInput, setHiddenInput] = useState('100\n');
  const [hiddenOutput, setHiddenOutput] = useState('200\n');

  // Importing state for picker mode
  const [importingId, setImportingId] = useState<string | null>(null);
  const [pointsOverrides, setPointsOverrides] = useState<Record<string, number>>({});
  const [draftPrompt, setDraftPrompt] = useState('');
  const [isDraftingQuestion, setIsDraftingQuestion] = useState(false);

  const fetchQuestions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (selectedSubject !== 'all') params.set('subject', selectedSubject);
      if (selectedTopic !== 'all') params.set('topic', selectedTopic);
      if (selectedDifficulty !== 'all') params.set('difficulty', selectedDifficulty);
      if (selectedType !== 'all') params.set('questionType', selectedType);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (includeArchived) params.set('includeArchived', 'true');

      const res = await fetch(`/api/v1/question-bank?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to load question bank');
      }
      const data = await res.json();
      setQuestions(data.questions || []);
    } catch (err: any) {
      setError(err?.message || 'Error fetching question bank');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, [selectedSubject, selectedTopic, selectedDifficulty, selectedType, includeArchived]);

  // Handle Search Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchQuestions();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const uniqueSubjects = Array.from(new Set(questions.map((q) => q.subject).filter(Boolean)));
  const uniqueTopics = Array.from(new Set(questions.map((q) => q.topic).filter(Boolean)));

  const resetForm = () => {
    setEditingId(null);
    setFormSubject('Computer Science');
    setFormTopic('Algorithms');
    setFormDifficulty('medium');
    setFormType('mcq_single');
    setFormPrompt('');
    setFormPoints(1.0);
    setFormNegativeMarks(0.0);
    setFormTolerance(0.0);
    setFormTags('dsa, algorithms');
    setMcqOptions([
      { id: 'opt_1', text: 'Option A' },
      { id: 'opt_2', text: 'Option B' },
      { id: 'opt_3', text: 'Option C' },
      { id: 'opt_4', text: 'Option D' },
    ]);
    setSingleCorrect('opt_1');
    setMultipleCorrect(['opt_1']);
    setTfAnswer(true);
    setShortAnswerStr('');
    setCaseSensitive(false);
    setManualGrading(false);
    setCodeLanguage('python');
    setStarterCode('def solution():\n    # Implement solution\n    pass\n');
    setSampleInput('5\n');
    setSampleOutput('10\n');
    setHiddenInput('100\n');
    setHiddenOutput('200\n');
  };

  const openEditForm = (item: QuestionBankItem) => {
    setEditingId(item.id);
    setFormSubject(item.subject);
    setFormTopic(item.topic);
    setFormDifficulty(item.difficulty);
    setFormType(item.questionType);
    setFormPrompt(item.promptText);
    setFormPoints(item.defaultPoints);
    setFormNegativeMarks(item.negativeMarks || 0.0);
    setFormTolerance(item.numericalTolerance || 0.0);
    setFormTags((item.tags || []).join(', '));

    if (item.options && item.options.length > 0) {
      setMcqOptions(item.options);
    }
    if (item.correctAnswer) {
      if (item.questionType === 'mcq_single' && item.correctAnswer.correctOptionId) {
        setSingleCorrect(item.correctAnswer.correctOptionId);
      } else if (item.questionType === 'mcq_multiple' && Array.isArray(item.correctAnswer.correctOptionIds)) {
        setMultipleCorrect(item.correctAnswer.correctOptionIds);
      } else if (item.questionType === 'true_false' && typeof item.correctAnswer.correctAnswer === 'boolean') {
        setTfAnswer(item.correctAnswer.correctAnswer);
      } else if (item.questionType === 'short_answer') {
        const acc = item.correctAnswer.acceptedAnswers || [];
        setShortAnswerStr(acc.join(', '));
        setCaseSensitive(!!item.correctAnswer.caseSensitive);
        setManualGrading(!!item.correctAnswer.manualGrading);
      }
    }
    if (item.questionType === 'programming') {
      setCodeLanguage(item.language || 'python');
      setStarterCode(item.initialCode || '');
      const testCases = item.testCases || [];
      const sample = testCases.find((tc) => !tc.isHidden);
      const hidden = testCases.find((tc) => tc.isHidden);
      if (sample) {
        setSampleInput(sample.input);
        setSampleOutput(sample.expectedOutput);
      }
      if (hidden) {
        setHiddenInput(hidden.input);
        setHiddenOutput(hidden.expectedOutput);
      }
    }

    setIsFormOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPrompt.trim()) {
      setError('Please provide question prompt text');
      return;
    }

    let correctAnswer: any = {};
    let testCases: ExamQuestionTestCase[] = [];

    if (formType === 'mcq_single') {
      correctAnswer = { correctOptionId: singleCorrect };
    } else if (formType === 'mcq_multiple') {
      correctAnswer = { correctOptionIds: multipleCorrect, partialCredit: true };
    } else if (formType === 'true_false') {
      correctAnswer = { correctAnswer: tfAnswer };
    } else if (formType === 'short_answer') {
      const accepted = shortAnswerStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      correctAnswer = {
        acceptedAnswers: accepted.length > 0 ? accepted : [formPrompt.trim()],
        caseSensitive,
        manualGrading,
      };
    } else if (formType === 'programming') {
      testCases = [
        { id: 'tc_sample', input: sampleInput, expectedOutput: sampleOutput, isHidden: false, points: formPoints * 0.4 },
        { id: 'tc_hidden', input: hiddenInput, expectedOutput: hiddenOutput, isHidden: true, points: formPoints * 0.6 },
      ];
    }

    const tags = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      subject: formSubject.trim() || 'General',
      topic: formTopic.trim() || 'General',
      difficulty: formDifficulty,
      questionType: formType,
      promptText: formPrompt.trim(),
      options: formType.startsWith('mcq_') ? mcqOptions : [],
      correctAnswer,
      testCases: formType === 'programming' ? testCases : [],
      initialCode: formType === 'programming' ? starterCode : null,
      language: formType === 'programming' ? codeLanguage : null,
      defaultPoints: Number(formPoints),
      negativeMarks: Number(formNegativeMarks),
      numericalTolerance: Number(formTolerance),
      tags,
    };

    try {
      setError(null);
      let res;
      if (editingId) {
        res = await fetch(`/api/v1/question-bank/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch('/api/v1/question-bank', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save question');
      }

      setSuccessMessage(editingId ? 'Question updated successfully' : 'Question added to Question Bank');
      setTimeout(() => setSuccessMessage(null), 3000);
      setIsFormOpen(false);
      resetForm();
      await fetchQuestions();
    } catch (err: any) {
      setError(err?.message || 'Error saving question');
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      setError(null);
      const res = await fetch(`/api/v1/question-bank/${id}/duplicate`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to duplicate question');
      }
      setSuccessMessage('Question duplicated successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchQuestions();
    } catch (err: any) {
      setError(err?.message || 'Error duplicating question');
    }
  };

  const handleGenerateDraft = async () => {
    if (isDraftingQuestion) return;
    try {
      setIsDraftingQuestion(true);
      setError(null);
      const res = await fetch('/api/v1/classrooms/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'question_bank',
          subject: formSubject,
          topic: formTopic,
          difficulty: formDifficulty,
          questionType: formType,
          language: codeLanguage,
          promptHint: draftPrompt,
          apiKey: getClientGeminiKey() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.draft) {
        throw new Error(data.error || 'Could not generate draft');
      }
      const d = data.draft;
      if (d.promptText) setFormPrompt(d.promptText);
      if (Array.isArray(d.tags) && d.tags.length > 0) setFormTags(d.tags.join(', '));
      if (Array.isArray(d.options) && d.options.length > 0) setMcqOptions(d.options);
      if (d.correctAnswer?.correctOptionId) setSingleCorrect(d.correctAnswer.correctOptionId);
      if (Array.isArray(d.correctAnswer?.correctOptionIds)) setMultipleCorrect(d.correctAnswer.correctOptionIds);
      if (typeof d.correctAnswer?.correctAnswer === 'boolean') setTfAnswer(d.correctAnswer.correctAnswer);
      if (Array.isArray(d.correctAnswer?.acceptedAnswers)) setShortAnswerStr(d.correctAnswer.acceptedAnswers.join(', '));
      if (d.initialCode) setStarterCode(d.initialCode);
      if (Array.isArray(d.testCases)) {
        const pub = d.testCases.find((t: any) => !t.isHidden);
        const hid = d.testCases.find((t: any) => t.isHidden);
        if (pub) {
          setSampleInput(pub.input || '');
          setSampleOutput(pub.expectedOutput || '');
        }
        if (hid) {
          setHiddenInput(hid.input || '');
          setHiddenOutput(hid.expectedOutput || '');
        }
      }
      setSuccessMessage('Draft filled in—review and adjust before saving.');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Error generating question draft');
    } finally {
      setIsDraftingQuestion(false);
    }
  };

  const handleCreateVariant = async (item: QuestionBankItem) => {
    try {
      setError(null);
      setIsDraftingQuestion(true);
      const res = await fetch('/api/v1/classrooms/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'question_variant',
          question: item,
          apiKey: getClientGeminiKey() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.variant) {
        throw new Error(data.error || 'Could not create variant');
      }
      openEditForm(item);
      setEditingId(null);
      if (data.variant.promptText) setFormPrompt(data.variant.promptText);
      if (Array.isArray(data.variant.options)) setMcqOptions(data.variant.options);
      if (data.variant.correctOptionId) setSingleCorrect(data.variant.correctOptionId);
      if (data.variant.sampleInput !== undefined) setSampleInput(String(data.variant.sampleInput));
      if (data.variant.sampleOutput !== undefined) setSampleOutput(String(data.variant.sampleOutput));
      if (data.variant.hiddenInput !== undefined) setHiddenInput(String(data.variant.hiddenInput));
      if (data.variant.hiddenOutput !== undefined) setHiddenOutput(String(data.variant.hiddenOutput));
      setSuccessMessage('Variant draft loaded—review and save as a new question.');
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err: any) {
      setError(err?.message || 'Error creating variant');
    } finally {
      setIsDraftingQuestion(false);
    }
  };

  const handleArchive = async (id: string) => {
    try {
      setError(null);
      const res = await fetch(`/api/v1/question-bank/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to archive question');
      }
      setSuccessMessage('Question archived');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchQuestions();
    } catch (err: any) {
      setError(err?.message || 'Error archiving question');
    }
  };

  const handleHardDelete = async (id: string) => {
    if (!confirm('Permanently delete this question from the Question Bank?')) return;
    try {
      setError(null);
      const res = await fetch(`/api/v1/question-bank/${id}?hard=true`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete question');
      }
      setSuccessMessage('Question permanently deleted');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchQuestions();
    } catch (err: any) {
      setError(err?.message || 'Error deleting question');
    }
  };

  const handleImport = async (item: QuestionBankItem) => {
    if (!onImportToExam) return;
    try {
      setImportingId(item.id);
      const override = pointsOverrides[item.id];
      await onImportToExam(item, override);
      setSuccessMessage(`Imported "${item.promptText.substring(0, 30)}..." into examination`);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to import question');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 cortex-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#0b0c0e] border border-white/[0.1] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden cortex-modal-surface">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-100">
              {pickerMode ? 'Import from Question Bank' : 'Question Bank'}
              <span className="text-xs font-normal text-zinc-500 ml-2 tabular-nums">
                {(questions?.length ?? 0)} items
              </span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {pickerMode
                ? 'Imported questions are copied into this exam independently.'
                : 'Reusable question library across examinations.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchQuestions}
              disabled={isLoading}
              className="h-8 w-8 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-100 border border-white/[0.08] flex items-center justify-center transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            {!isFormOpen && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsFormOpen(true);
                }}
                className="h-8 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                <span>New Question</span>
              </button>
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

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 bg-rose-950/30 border border-rose-500/30 text-rose-200 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="px-3.5 py-2.5 bg-emerald-950/30 border border-emerald-500/30 text-emerald-200 text-xs rounded-lg flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Authoring Form */}
          {isFormOpen && (
            <form onSubmit={handleSaveQuestion} className="bg-[#14151a] border border-[#2b2e38] rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#252832] pb-3">
                <h3 className="text-xs sm:text-sm font-bold text-white">
                  {editingId ? 'Edit Bank Question' : 'Author New Reusable Question'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="text-xs text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>

              {/* Draft from description bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-lg bg-[#0f1014] border border-white/[0.08]">
                <input
                  type="text"
                  value={draftPrompt}
                  onChange={(e) => setDraftPrompt(e.target.value)}
                  placeholder="Optional: describe what to test (e.g. find duplicate numbers in an array)..."
                  className="flex-1 bg-[#18191f] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
                />
                <button
                  type="button"
                  onClick={handleGenerateDraft}
                  disabled={isDraftingQuestion}
                  className="h-7 px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-zinc-200 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  {isDraftingQuestion ? 'Drafting...' : 'Generate draft'}
                </button>
              </div>

              {/* Subject, Topic, Difficulty, Type */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1 font-medium">Subject</label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="e.g. Computer Science"
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9100]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1 font-medium">Topic</label>
                  <input
                    type="text"
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    placeholder="e.g. Data Structures"
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9100]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1 font-medium">Difficulty</label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => setFormDifficulty(e.target.value as QuestionBankDifficulty)}
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9100]"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1 font-medium">Question Type</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as ExamQuestionType)}
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9100]"
                  >
                    <option value="mcq_single">Single Choice (MCQ)</option>
                    <option value="mcq_multiple">Multiple Response (Checkbox)</option>
                    <option value="true_false">True / False</option>
                    <option value="short_answer">Short Answer / Text</option>
                    <option value="programming">Coding / Programming</option>
                  </select>
                </div>
              </div>

              {/* Prompt Text */}
              <div>
                <label className="text-[10px] text-gray-400 block mb-1 font-medium">Question Prompt (Markdown Supported)</label>
                <textarea
                  rows={3}
                  value={formPrompt}
                  onChange={(e) => setFormPrompt(e.target.value)}
                  placeholder="Enter the question statement or problem description..."
                  className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-[#FF9100] resize-none"
                />
              </div>

              {/* MCQ Options */}
              {formType.startsWith('mcq_') && (
                <div className="space-y-2 border border-[#22242c] p-3 rounded-xl bg-[#0f1014]">
                  <span className="text-[11px] font-bold text-gray-300 block">Answer Choices & Correct Key</span>
                  {mcqOptions.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      {formType === 'mcq_single' ? (
                        <input
                          type="radio"
                          name="singleCorrectKey"
                          checked={singleCorrect === opt.id}
                          onChange={() => setSingleCorrect(opt.id)}
                          className="accent-[#FF9100] cursor-pointer"
                        />
                      ) : (
                        <input
                          type="checkbox"
                          checked={multipleCorrect.includes(opt.id)}
                          onChange={(e) => {
                            if (e.target.checked) setMultipleCorrect([...multipleCorrect, opt.id]);
                            else setMultipleCorrect(multipleCorrect.filter((id) => id !== opt.id));
                          }}
                          className="accent-[#FF9100] cursor-pointer"
                        />
                      )}
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const next = [...mcqOptions];
                          next[idx] = { ...opt, text: e.target.value };
                          setMcqOptions(next);
                        }}
                        className="flex-1 bg-[#1a1c22] border border-[#2c2f3b] rounded-lg px-2.5 py-1 text-xs text-white"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* True/False */}
              {formType === 'true_false' && (
                <div className="border border-[#22242c] p-3 rounded-xl bg-[#0f1014] flex items-center gap-4">
                  <span className="text-xs font-semibold text-gray-300">Correct Answer:</span>
                  <label className="flex items-center gap-1.5 text-xs text-white cursor-pointer">
                    <input
                      type="radio"
                      name="tfRadio"
                      checked={tfAnswer === true}
                      onChange={() => setTfAnswer(true)}
                      className="accent-[#FF9100]"
                    />
                    <span>True</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-white cursor-pointer">
                    <input
                      type="radio"
                      name="tfRadio"
                      checked={tfAnswer === false}
                      onChange={() => setTfAnswer(false)}
                      className="accent-[#FF9100]"
                    />
                    <span>False</span>
                  </label>
                </div>
              )}

              {/* Short Answer */}
              {formType === 'short_answer' && (
                <div className="space-y-3 border border-[#22242c] p-3 rounded-xl bg-[#0f1014]">
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Accepted Answers (Comma Separated)</label>
                    <input
                      type="text"
                      value={shortAnswerStr}
                      onChange={(e) => setShortAnswerStr(e.target.value)}
                      placeholder="e.g. O(n log n), nlogn, O(N log N)"
                      className="w-full bg-[#1a1c22] border border-[#2c2f3b] rounded-lg px-2.5 py-1 text-xs text-white"
                    />
                  </div>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={caseSensitive}
                        onChange={(e) => setCaseSensitive(e.target.checked)}
                        className="accent-[#FF9100]"
                      />
                      <span>Case Sensitive</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={manualGrading}
                        onChange={(e) => setManualGrading(e.target.checked)}
                        className="accent-[#FF9100]"
                      />
                      <span>Require Manual Teacher Grading</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Programming */}
              {formType === 'programming' && (
                <div className="space-y-3 border border-[#22242c] p-3 rounded-xl bg-[#0f1014]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-400 flex items-center gap-1">
                      <Code2 className="w-3.5 h-3.5" />
                      Programming Environment
                    </span>
                    <select
                      value={codeLanguage}
                      onChange={(e) => setCodeLanguage(e.target.value)}
                      className="bg-[#1a1c22] border border-[#2c2f3b] rounded-lg px-2 py-1 text-xs text-white"
                    >
                      <option value="python">Python 3</option>
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="cpp">C++</option>
                      <option value="java">Java</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Starter Code Template</label>
                    <textarea
                      rows={3}
                      value={starterCode}
                      onChange={(e) => setStarterCode(e.target.value)}
                      className="w-full bg-black/60 font-mono text-[11px] border border-[#2c2f3b] rounded-lg p-2 text-cyan-300 resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-2.5 bg-black/40 rounded-lg border border-[#22242c] space-y-1">
                      <span className="text-[10px] font-bold text-emerald-400">Sample Test Case (Public)</span>
                      <input
                        type="text"
                        placeholder="Input"
                        value={sampleInput}
                        onChange={(e) => setSampleInput(e.target.value)}
                        className="w-full bg-[#181a20] border border-[#2c2f3a] rounded px-2 py-1 text-[11px] text-white font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Expected Output"
                        value={sampleOutput}
                        onChange={(e) => setSampleOutput(e.target.value)}
                        className="w-full bg-[#181a20] border border-[#2c2f3a] rounded px-2 py-1 text-[11px] text-white font-mono"
                      />
                    </div>
                    <div className="p-2.5 bg-black/40 rounded-lg border border-[#22242c] space-y-1">
                      <span className="text-[10px] font-bold text-amber-400">Hidden Test Case (Evaluated Securely)</span>
                      <input
                        type="text"
                        placeholder="Input"
                        value={hiddenInput}
                        onChange={(e) => setHiddenInput(e.target.value)}
                        className="w-full bg-[#181a20] border border-[#2c2f3a] rounded px-2 py-1 text-[11px] text-white font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Expected Output"
                        value={hiddenOutput}
                        onChange={(e) => setHiddenOutput(e.target.value)}
                        className="w-full bg-[#181a20] border border-[#2c2f3a] rounded px-2 py-1 text-[11px] text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Points, Negative Marks, Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">Default Points</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={formPoints}
                    onChange={(e) => setFormPoints(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">Negative Penalty</label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={formNegativeMarks}
                    onChange={(e) => setFormNegativeMarks(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">Categorical Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    placeholder="e.g. array, sorting, tree"
                    className="w-full bg-[#1c1d24] border border-[#2e313c] rounded-lg px-2.5 py-1 text-xs text-white"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-[#1a1c22] text-gray-300 text-xs font-semibold hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 rounded-lg bg-[#FF9100] hover:bg-[#e07f00] text-black text-xs font-bold font-heading flex items-center gap-1.5 transition active:scale-95"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Update Bank Item' : 'Save to Bank'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Filters Bar */}
          <div className="flex flex-wrap items-center gap-2 bg-[#101114] p-2.5 rounded-xl border border-white/[0.08]">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search question, subject, or topic..."
                className="w-full h-8 bg-[#16181e] border border-white/[0.08] rounded-lg pl-8 pr-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="h-8 bg-[#16181e] border border-white/[0.08] rounded-lg px-2.5 text-xs text-zinc-200 focus:outline-none focus:border-white/[0.2]"
            >
              <option value="all">All Subjects</option>
              {uniqueSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="h-8 bg-[#16181e] border border-white/[0.08] rounded-lg px-2.5 text-xs text-zinc-200 focus:outline-none focus:border-white/[0.2]"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="h-8 bg-[#16181e] border border-white/[0.08] rounded-lg px-2.5 text-xs text-zinc-200 focus:outline-none focus:border-white/[0.2]"
            >
              <option value="all">All Types</option>
              <option value="mcq_single">Single choice</option>
              <option value="mcq_multiple">Multiple select</option>
              <option value="true_false">True / False</option>
              <option value="short_answer">Short answer</option>
              <option value="programming">Coding</option>
            </select>
            <label className="flex items-center gap-1.5 px-2 text-xs text-zinc-400 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="accent-amber-400"
              />
              <span>Archived</span>
            </label>
          </div>

          {/* Question List */}
          {isLoading && (questions?.length ?? 0) === 0 && (
            <div className="text-center py-12 text-xs text-gray-500">Loading question bank...</div>
          )}

          {!isLoading && (questions?.length ?? 0) === 0 && (
            <div className="text-center py-12 text-xs text-gray-500 border border-dashed border-[#22242c] rounded-xl p-8 space-y-2">
              <BookOpen className="w-8 h-8 text-gray-600 mx-auto" />
              <p>No questions found matching your filter criteria.</p>
              <button
                onClick={() => {
                  resetForm();
                  setIsFormOpen(true);
                }}
                className="text-[#FF9100] font-semibold hover:underline text-xs"
              >
                Create your first question bank item
              </button>
            </div>
          )}

          {/* Clean Question Bank List */}
          {questions.length > 0 && (
            <div className="bg-[#101114] border border-white/[0.08] rounded-xl divide-y divide-white/[0.06] overflow-hidden">
              {questions.map((item) => (
                <div
                  key={item.id}
                  className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors group ${
                    item.isArchived ? 'opacity-55' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium text-zinc-100 leading-snug line-clamp-2">
                      {item.promptText}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 tabular-nums">
                      <span>{item.questionType.replace('_', ' ')}</span>
                      <span className="text-zinc-600">·</span>
                      <span>
                        {item.subject} / {item.topic}
                      </span>
                      <span className="text-zinc-600">·</span>
                      <span
                        className={
                          item.difficulty === 'easy'
                            ? 'text-emerald-400'
                            : item.difficulty === 'medium'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }
                      >
                        {item.difficulty}
                      </span>
                      <span className="text-zinc-600">·</span>
                      <span>{item.defaultPoints} pts</span>
                      {item.isArchived && (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="text-rose-400">Archived</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pickerMode ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          aria-label="Points override"
                          defaultValue={item.defaultPoints}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || item.defaultPoints;
                            setPointsOverrides((prev) => ({ ...prev, [item.id]: val }));
                          }}
                          className="w-14 h-8 bg-[#16181e] border border-white/[0.08] rounded-lg px-2 text-xs text-zinc-100 text-center tabular-nums focus:outline-none focus:border-white/[0.2]"
                        />
                        <button
                          type="button"
                          onClick={() => handleImport(item)}
                          disabled={importingId === item.id}
                          className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold flex items-center gap-1 transition-colors disabled:opacity-50"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          <span>{importingId === item.id ? 'Adding...' : 'Import'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 opacity-65 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(item.id)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateVariant(item)}
                          disabled={isDraftingQuestion}
                          className="px-2 py-1 rounded-lg hover:bg-white/[0.08] text-[11px] font-medium text-zinc-400 hover:text-zinc-100 transition-colors disabled:opacity-50"
                          title="Create an alternative exam variant"
                        >
                          Variant
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(item.id)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors"
                          title="Archive"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHardDelete(item.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 transition-colors"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
