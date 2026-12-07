'use client';

import React, { useState, useEffect } from 'react';
import { X, Users, Award, Shield, AlertTriangle, Clock, CheckCircle, RefreshCw, Edit3, Save, ArrowLeft, Download, Search } from 'lucide-react';
import { ExamSession, ExamIntegrityEvent } from '@/lib/classroom/models';
import { downloadCsvFile } from '@/lib/classroom/csv';

interface ExamSubmissionsModalProps {
  classroomId: string;
  examId: string;
  onClose: () => void;
}

export function ExamSubmissionsModal({ classroomId, examId, onClose }: ExamSubmissionsModalProps) {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedIntegrityEvents, setSelectedIntegrityEvents] = useState<ExamIntegrityEvent[] | null>(null);
  const [studentNameForEvents, setStudentNameForEvents] = useState('');

  // Manual Grading State
  const [activeGradingSession, setActiveGradingSession] = useState<any | null>(null);
  const [gradingDetails, setGradingDetails] = useState<{
    session: any;
    exam: any;
    questions: any[];
    responses: any[];
  } | null>(null);
  const [isGradingLoading, setIsGradingLoading] = useState(false);
  const [gradingSaveSuccess, setGradingSaveSuccess] = useState(false);
  const [itemizedMarks, setItemizedMarks] = useState<Record<string, { points: number; notes: string }>>({});
  const [teacherFeedback, setTeacherFeedback] = useState('');

  const fetchSubmissions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch(`/api/v1/classrooms/${classroomId}/exams/${examId}/submissions`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to load submissions');
      }
      const data = await res.json();
      setSubmissions(data.submissions || []);
    } catch (err: any) {
      setError(err.message || 'Error loading submissions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [classroomId, examId]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedIntegrityEvents) {
        setSelectedIntegrityEvents(null);
      } else if (activeGradingSession) {
        setActiveGradingSession(null);
        setGradingDetails(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [selectedIntegrityEvents, activeGradingSession, onClose]);

  const openGradingView = async (session: any) => {
    setActiveGradingSession(session);
    setIsGradingLoading(true);
    setGradingSaveSuccess(false);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/exams/${examId}/submissions/${session.id}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to load submission details');
      }
      const data = await res.json();
      setGradingDetails(data);
      setTeacherFeedback(data.session.teacherFeedback || '');

      const initialMarks: Record<string, { points: number; notes: string }> = {};
      (data.responses || []).forEach((r: any) => {
        initialMarks[r.questionId] = {
          points: r.earnedPoints || 0,
          notes: r.graderNotes || '',
        };
      });
      setItemizedMarks(initialMarks);
    } catch (err: any) {
      setError(err.message || 'Failed to open grading view');
    } finally {
      setIsGradingLoading(false);
    }
  };

  const handleSaveGrades = async () => {
    if (!activeGradingSession || !gradingDetails) return;
    setIsGradingLoading(true);
    setGradingSaveSuccess(false);
    try {
      const questionGrades = gradingDetails.questions.map((q) => {
        const mark = itemizedMarks[q.id] || { points: 0, notes: '' };
        return {
          questionId: q.id,
          earnedPoints: Number(mark.points),
          graderNotes: mark.notes,
          gradingStatus: 'manually_graded',
        };
      });

      const res = await fetch(`/api/v1/classrooms/${classroomId}/exams/${examId}/submissions/${activeGradingSession.id}/grade`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionGrades,
          teacherFeedback,
          isPublished: true,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save grades');
      }

      const saved = await res.json().catch(() => null);
      if (saved?.session) {
        setGradingDetails((prev) =>
          prev
            ? {
                ...prev,
                session: saved.session,
                responses: saved.responses || prev.responses,
              }
            : prev
        );
      }
      setGradingSaveSuccess(true);
      await fetchSubmissions();
      setTimeout(() => setGradingSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Error saving grading');
    } finally {
      setIsGradingLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 cortex-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#0b0c0e] border border-white/[0.1] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden cortex-modal-surface">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            {activeGradingSession && (
              <button
                type="button"
                onClick={() => { setActiveGradingSession(null); setGradingDetails(null); }}
                className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 hover:text-zinc-100 transition-colors flex items-center gap-1.5 text-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-100">
                {activeGradingSession ? `${activeGradingSession.userName || 'Student'} · Attempt #${activeGradingSession.attemptNumber}` : 'Submissions'}
              </h2>
              <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
                {activeGradingSession ? `Status: ${activeGradingSession.status}` : `${(submissions?.length ?? 0)} ${(submissions?.length ?? 0) === 1 ? 'attempt' : 'attempts'} recorded`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!activeGradingSession && submissions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const header = ['Student Name', 'Email', 'Attempt', 'Status', 'Earned Points', 'Integrity Flags', 'Submitted At'];
                  const rows = submissions.map((s) => [
                    s.userName || 'Student',
                    s.userEmail || '',
                    s.attemptNumber ?? 1,
                    s.status || '',
                    s.finalScore ?? s.autoScore ?? s.totalScore ?? s.earnedPoints ?? 0,
                    Array.isArray(s.integrityEvents) ? s.integrityEvents.length : 0,
                    s.submittedAt ? new Date(s.submittedAt).toISOString() : '',
                  ]);
                  downloadCsvFile(`exam_results_${examId}.csv`, header, rows);
                }}
                className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 flex items-center gap-1.5 text-xs transition-colors cursor-pointer"
                title="Export exam results CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            )}
            {!activeGradingSession && (
              <button
                type="button"
                onClick={fetchSubmissions}
                className="h-8 w-8 rounded-lg hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition-colors"
                title="Refresh submissions"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-950/40 border border-red-800 text-red-200 text-xs rounded-lg">
              {error}
            </div>
          )}

          {/* ACTIVE GRADING VIEW */}
          {activeGradingSession && gradingDetails && (
            <div className="space-y-6">
              {gradingSaveSuccess && (
                <div className="p-3 bg-emerald-950/50 border border-emerald-800 text-emerald-200 text-xs rounded-lg flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Grades and feedback saved successfully!</span>
                </div>
              )}

              {/* Top summary cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#121318] border border-[#22242c] p-3 rounded-xl">
                  <span className="text-[10px] text-gray-400 font-medium">Attempt Status</span>
                  <p className="text-sm font-bold text-white capitalize">{gradingDetails.session.status}</p>
                </div>
                <div className="bg-[#121318] border border-[#22242c] p-3 rounded-xl">
                  <span className="text-[10px] text-gray-400 font-medium">Auto-Graded Score</span>
                  <p className="text-sm font-bold text-white">{gradingDetails.session.autoScore ?? 0} pts</p>
                </div>
                <div className="bg-[#121318] border border-[#22242c] p-3 rounded-xl">
                  <span className="text-[10px] text-gray-400 font-medium">Current Final Score</span>
                  <p className="text-sm font-bold text-cyan-400">
                    {gradingDetails.session.finalScore !== null ? `${gradingDetails.session.finalScore} pts` : 'Pending'}
                  </p>
                </div>
                <div className="bg-[#121318] border border-[#22242c] p-3 rounded-xl">
                  <span className="text-[10px] text-gray-400 font-medium">Sum of Inputs</span>
                  <p className="text-sm font-bold text-emerald-400">
                    {Object.values(itemizedMarks).reduce((s, m) => s + (Number(m.points) || 0), 0)} pts
                  </p>
                </div>
              </div>

              {/* Questions review and grading */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Itemized Questions & Responses</h3>
                {gradingDetails.questions.map((q, idx) => {
                  const resp = gradingDetails.responses.find((r) => r.questionId === q.id);
                  const mark = itemizedMarks[q.id] || { points: 0, notes: '' };

                  return (
                    <div key={q.id} className="p-4 bg-[#121318] border border-[#22242c] rounded-xl space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <span className="text-[11px] font-bold text-[#FF9100] uppercase tracking-wider mr-2">Q{idx + 1} ({q.questionType})</span>
                          <span className="text-xs font-medium text-white">{q.promptText}</span>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="text-xs font-semibold text-gray-400">Max: {q.points} pts</span>
                        </div>
                      </div>

                      {/* Student Submitted Response */}
                      <div className="bg-[#0b0c0e] border border-[#1e2028] p-3 rounded-lg text-xs space-y-1">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Student Submission:</span>
                        {resp && resp.response ? (
                          q.questionType === 'programming' ? (
                            <pre className="text-[11px] font-mono text-cyan-300 bg-black/60 p-2.5 rounded overflow-x-auto">
                              {typeof resp.response === 'string' ? resp.response : (resp.response.code || JSON.stringify(resp.response, null, 2))}
                            </pre>
                          ) : q.questionType === 'short_answer' || q.questionType === 'fill_in_blank' ? (
                            <p className="text-white font-mono bg-black/40 p-2 rounded">
                              {typeof resp.response === 'string' ? resp.response : (resp.response.text || JSON.stringify(resp.response))}
                            </p>
                          ) : (
                            <pre className="text-[11px] text-gray-300 bg-black/40 p-2 rounded overflow-x-auto">
                              {JSON.stringify(resp.response, null, 2)}
                            </pre>
                          )
                        ) : (
                          <p className="text-gray-500 italic">No answer submitted</p>
                        )}
                      </div>

                      {/* Teacher Grading Inputs */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <div>
                          <label className="text-[10px] text-gray-400 block mb-1 font-medium">Awarded Marks</label>
                          <input
                            type="number"
                            min="0"
                            max={q.points * 2}
                            step="0.5"
                            value={mark.points}
                            onChange={(e) => {
                              const raw = parseFloat(e.target.value);
                              const maxAllowed = Math.max(0, (Number(q.points) || 0) * 2);
                              const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(maxAllowed, raw)) : 0;
                              setItemizedMarks((prev) => ({
                                ...prev,
                                [q.id]: { ...mark, points: clamped },
                              }));
                            }}
                            className="w-full bg-[#181a20] border border-[#2c2f3a] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9100]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[10px] text-gray-400 block mb-1 font-medium">Question Grader Notes</label>
                          <input
                            type="text"
                            placeholder="Optional notes or feedback for this question..."
                            value={mark.notes}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItemizedMarks((prev) => ({
                                ...prev,
                                [q.id]: { ...mark, notes: val },
                              }));
                            }}
                            className="w-full bg-[#181a20] border border-[#2c2f3a] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9100]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Overall Feedback & Save */}
              <div className="p-4 bg-[#121318] border border-[#22242c] rounded-xl space-y-3">
                <label className="text-xs font-bold text-gray-300 block">Overall Teacher Feedback</label>
                <textarea
                  rows={3}
                  placeholder="Provide constructive feedback for the student on this attempt..."
                  value={teacherFeedback}
                  onChange={(e) => setTeacherFeedback(e.target.value)}
                  className="w-full bg-[#181a20] border border-[#2c2f3a] rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-[#FF9100] resize-none"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => { setActiveGradingSession(null); setGradingDetails(null); }}
                    className="px-4 py-2 rounded-lg bg-[#181a20] text-gray-300 hover:text-white text-xs font-semibold transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveGrades}
                    disabled={isGradingLoading}
                    className="px-5 py-2 rounded-lg bg-[#FF9100] hover:bg-[#e07f00] text-black font-heading font-bold text-xs flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isGradingLoading ? 'Saving...' : 'Save & Publish Grades'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUBMISSIONS LIST TABLE */}
          {!activeGradingSession && (
            <>
              {isLoading && (submissions?.length ?? 0) === 0 && (
                <div className="text-center py-12 text-xs text-gray-500">Loading submissions...</div>
              )}

              {!isLoading && (submissions?.length ?? 0) === 0 && (
                <div className="text-center py-12 text-xs text-gray-500">
                  No students have started or submitted this examination yet.
                </div>
              )}

              {!isLoading && (submissions?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  {submissions.length >= 3 && (
                    <div className="relative max-w-sm">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter by student name or email..."
                        className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#121318] border border-[#22242c] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF9100]"
                      />
                    </div>
                  )}
                  <div className="border border-[#22242c] rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#121318] border-b border-[#22242c] text-gray-400 font-semibold">
                        <tr>
                          <th className="p-3">Student</th>
                          <th className="p-3">Attempt</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Started At</th>
                          <th className="p-3">Submitted At</th>
                          <th className="p-3">Score</th>
                          <th className="p-3">Integrity Events</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1c1d24]">
                        {submissions
                          .filter((s) => {
                            const q = searchQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              (s.userName || '').toLowerCase().includes(q) ||
                              (s.userEmail || '').toLowerCase().includes(q)
                            );
                          })
                          .map((s) => (
                        <tr key={s.id} className="hover:bg-[#14151b] transition">
                          <td className="p-3">
                            <div className="font-semibold text-white">{s.userName || 'Student'}</div>
                            <div className="text-[11px] text-gray-500">{s.userEmail || s.userId}</div>
                          </td>
                          <td className="p-3 text-gray-300">Attempt #{s.attemptNumber}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                s.status === 'submitted'
                                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800'
                                  : s.status === 'in_progress'
                                  ? 'bg-amber-950/60 text-amber-300 border border-amber-800'
                                  : 'bg-rose-950/60 text-rose-300 border border-rose-800'
                              }`}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="p-3 text-gray-400">
                            {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </td>
                          <td className="p-3 text-gray-400">
                            {s.submittedAt
                              ? new Date(s.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                              : '-'}
                          </td>
                          <td className="p-3 font-semibold text-white">
                            {s.finalScore !== null && s.finalScore !== undefined ? (
                              <span className="text-cyan-400">{s.finalScore} pts</span>
                            ) : s.autoScore !== null ? (
                              <span>{s.autoScore} pts (Auto)</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="p-3">
                            {s.integrityEventCount > 0 ? (
                              <button
                                onClick={() => {
                                  setSelectedIntegrityEvents(s.integrityEvents || []);
                                  setStudentNameForEvents(s.userName || 'Student');
                                }}
                                className="flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded border border-amber-800/60 hover:bg-amber-950 transition"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                {s.integrityEventCount} Event{s.integrityEventCount !== 1 ? 's' : ''}
                              </button>
                            ) : (
                              <span className="text-gray-600 text-[11px]">Clean</span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => openGradingView(s)}
                              className="px-2.5 py-1 rounded-lg bg-[#FF9100]/20 text-[#FF9100] border border-[#FF9100]/40 hover:bg-[#FF9100] hover:text-black text-xs font-semibold transition flex items-center gap-1 ml-auto"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Grade</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Integrity Events Inspector Modal */}
          {selectedIntegrityEvents && (
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelectedIntegrityEvents(null);
              }}
              className="fixed inset-0 z-60 bg-black/75 flex items-center justify-center p-4"
            >
              <div className="bg-[#121318] border border-[#2b2e38] rounded-xl max-w-lg w-full p-4 space-y-3 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#252832] pb-2">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-amber-400" />
                    Integrity Audit Log: {studentNameForEvents}
                  </h4>
                  <button
                    onClick={() => setSelectedIntegrityEvents(null)}
                    className="text-gray-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2">
                  {selectedIntegrityEvents.map((evt, idx) => (
                    <div
                      key={evt.id || idx}
                      className="p-2.5 bg-[#181920] border border-[#272a34] rounded-lg text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-gray-300 font-medium">
                        <span className="capitalize">{evt.eventType.replace('_', ' ')}</span>
                        <span className="text-[10px] text-gray-500">
                          {new Date(evt.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      {evt.details && Object.keys(evt.details).length > 0 && (
                        <pre className="text-[10px] text-gray-400 bg-black/40 p-1.5 rounded overflow-x-auto">
                          {JSON.stringify(evt.details, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
