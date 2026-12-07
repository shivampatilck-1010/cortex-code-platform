'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Save, Send, AlertTriangle, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Submission } from '@/lib/classroom/models';
import { MonacoCodeEditor } from '@/components/editor/MonacoCodeEditor';
import { getClassroomAuthHeaders } from '@/lib/classroom/client-auth';

export default function SubmissionReviewPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const submissionId = params.submissionId as string;
  const router = useRouter();

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [siblingIds, setSiblingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [finalScore, setFinalScore] = useState<number>(0);
  const [feedback, setFeedback] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const encodedRoom = encodeURIComponent(roomId);
    const encodedSub = encodeURIComponent(submissionId);
    const fetchSubmission = async () => {
      try {
        const res = await fetch(`/api/v1/classrooms/${encodedRoom}/submissions/${encodedSub}`, { headers: getClassroomAuthHeaders() });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to fetch submission');
        const sub = data.submission;
        setSubmission(sub);
        setFinalScore(sub.grade?.finalScore ?? sub.score);
        setFeedback(sub.feedback?.content || '');
        setPrivateNotes(sub.feedback?.privateNotes || '');
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSubmission();
    // Fetch sibling submissions for Prev/Next grading navigation
    fetch(`/api/v1/classrooms/${encodedRoom}/submissions`, { headers: getClassroomAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.submissions)) {
          setSiblingIds(d.submissions.map((s: any) => s.id).filter(Boolean));
        }
      })
      .catch(() => {});
  }, [roomId, submissionId]);

  const saveGrade = useCallback(async (isDraft: boolean) => {
    if (!submission) return;
    const clampedScore = Math.max(0, Math.min(submission.maxScore, Number.isFinite(finalScore) ? finalScore : 0));
    setFinalScore(clampedScore);
    setSaving(true);
    try {
      const manualAdjustment = clampedScore - submission.score;
      const res = await fetch(
        `/api/v1/classrooms/${encodeURIComponent(roomId)}/submissions/${encodeURIComponent(submissionId)}/grade`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getClassroomAuthHeaders() },
          body: JSON.stringify({
            finalScore: clampedScore,
            manualAdjustment,
            feedbackText: feedback,
            privateNotes,
            isDraft
          })
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save grade');
      
      setSubmission(prev => prev ? { 
        ...prev, 
        grade: data.grade, 
        feedback: data.feedback 
      } : null);

      if (!isDraft) {
        showToast('Grade released to student.', 'success');
      } else {
        showToast('Draft saved successfully.', 'success');
      }
    } catch (err: any) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  }, [submission, finalScore, roomId, submissionId, feedback, privateNotes]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!saving && submission) {
          saveGrade(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveGrade, saving, submission]);

  if (loading) return <div className="p-8 text-white">Loading submission...</div>;
  if (error || !submission) return <div className="p-8 text-red-400">Error: {error}</div>;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#E5E5E5] flex flex-col">
      <header className="h-14 border-b border-[#272a38] bg-[#13141a] px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-4">
          <button onClick={() => router.push(`/classroom/${encodeURIComponent(roomId)}/submissions`)} className="p-1.5 hover:bg-[#1f212a] rounded" aria-label="Back to Submissions">
            <ArrowLeft className="w-4 h-4 text-[#737373]" />
          </button>
          <div>
            <h1 className="text-sm font-bold text-white">{submission.studentName}'s Submission</h1>
            <p className="text-xs text-gray-500">{submission.assignmentTitle} (V{submission.version})</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {siblingIds.length > 1 && (() => {
            const idx = siblingIds.indexOf(submissionId);
            const prevId = idx > 0 ? siblingIds[idx - 1] : null;
            const nextId = idx >= 0 && idx < siblingIds.length - 1 ? siblingIds[idx + 1] : null;
            return (
              <div className="flex items-center space-x-1 mr-2 bg-[#0a0a0f] border border-[#272a38] rounded px-1.5 py-0.5">
                <button
                  type="button"
                  disabled={!prevId}
                  onClick={() => prevId && router.push(`/classroom/${roomId}/submissions/${prevId}`)}
                  className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Previous submission"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono text-zinc-400 px-1">
                  {idx >= 0 ? `${idx + 1}/${siblingIds.length}` : siblingIds.length}
                </span>
                <button
                  type="button"
                  disabled={!nextId}
                  onClick={() => nextId && router.push(`/classroom/${roomId}/submissions/${nextId}`)}
                  className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Next submission"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })()}
          {submission.grade?.releasedAt ? (
            <span className="flex items-center space-x-1 text-emerald-400 text-xs font-medium mr-4">
              <CheckCircle2 className="w-4 h-4" />
              <span>Released</span>
            </span>
          ) : (
            <span className="text-amber-400 text-xs font-medium mr-4">Draft</span>
          )}
          <button 
            onClick={() => saveGrade(true)}
            disabled={saving}
            className="px-3 py-1.5 bg-[#1f212a] hover:bg-[#272a38] text-white text-xs font-medium rounded transition flex items-center space-x-2 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button 
            onClick={() => saveGrade(false)}
            disabled={saving}
            className="px-3 py-1.5 bg-[#ff9100] hover:bg-[#e08000] text-black text-xs font-bold rounded transition flex items-center space-x-2 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Release Grade</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left pane: Source code */}
        <div className="w-2/3 border-r border-[#272a38] flex flex-col bg-[#0e0e11]">
          <div className="h-10 border-b border-[#272a38] bg-[#13141a] flex items-center px-4 shrink-0">
            <span className="text-xs font-mono text-cyan-400">main.{submission.language}</span>
          </div>
          <div className="flex-1 relative">
            <MonacoCodeEditor
              files={[{
                id: 'main',
                name: `main.${submission.language}`,
                path: `/main.${submission.language}`,
                content: submission.code || ''
              }]}
              activeFileId="main"
              onSelectFile={() => {}}
              onCloseFile={() => {}}
              onNewFile={() => {}}
              onContentChange={() => {}}
              language={submission.language}
              breakpoints={[]}
              onToggleBreakpoint={() => {}}
            />
          </div>
        </div>

        {/* Right pane: Grading & Feedback */}
        <div className="w-1/3 flex flex-col bg-[#13141a] overflow-y-auto">
          <div className="p-6 space-y-6">
            
            <div>
              <h2 className="text-sm font-bold text-white mb-3 flex items-center justify-between">
                <span>Final Score</span>
                <span className="text-xs text-gray-500">Max: {submission.maxScore}</span>
              </h2>
              <div className="flex items-center space-x-4 p-4 bg-[#0a0a0f] border border-[#272a38] rounded-lg">
                <div className="flex-1">
                  <div className="text-xs text-[#737373] mb-1 flex items-center gap-2">
                    <span>Auto-grader Score</span>
                    {finalScore !== submission.score && (
                      <button
                        type="button"
                        onClick={() => setFinalScore(submission.score)}
                        className="inline-flex items-center gap-1 text-[10px] text-amber-400 hover:text-amber-300 cursor-pointer"
                        title="Reset to auto-grader score"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                  <div className="font-mono text-emerald-400 font-bold">{submission.score}</div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xl text-gray-600">→</span>
                  <input 
                    type="number"
                    min={0}
                    max={submission.maxScore}
                    value={finalScore}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      if (Number.isNaN(raw)) {
                        setFinalScore(0);
                      } else {
                        setFinalScore(Math.max(0, Math.min(submission.maxScore, raw)));
                      }
                    }}
                    className="w-20 bg-[#1f212a] border border-[#272a38] text-white text-center font-mono font-bold py-1.5 rounded focus:outline-none focus:border-[#ff9100]"
                  />
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-bold text-white mb-3">Student Feedback</h2>
              <textarea 
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Visible to the student..."
                className="w-full h-32 bg-[#0a0a0f] border border-[#272a38] rounded-lg p-3 text-sm text-[#A3A3A3] focus:outline-none focus:border-[#ff9100] resize-y"
              />
            </div>

            <div>
              <h2 className="text-sm font-bold text-white mb-3 flex items-center space-x-2">
                <span>Private Notes</span>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              </h2>
              <textarea 
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Only visible to teachers..."
                className="w-full h-24 bg-[#0a0a0f] border border-amber-900/30 rounded-lg p-3 text-sm text-amber-200 focus:outline-none focus:border-amber-500 resize-y placeholder:text-amber-900/50"
              />
            </div>

            {submission.testResults && (
              <div>
                <h2 className="text-sm font-bold text-white mb-3">Test Case Results</h2>
                <div className="space-y-2">
                  {submission.testResults.map((tr, i) => (
                    <div key={tr.testCaseId} className="p-3 bg-[#0a0a0f] border border-[#272a38] rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-[#A3A3A3]">
                          Test Case {i + 1}
                          {tr.visibility === 'hidden' && <span className="ml-2 text-[10px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded">HIDDEN</span>}
                        </span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          tr.status === 'passed' ? 'bg-emerald-500/20 text-emerald-400' : 
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {tr.status}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-gray-500">{tr.score} / {tr.maxScore} pts</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
          </div>
        </div>
      </div>

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center space-x-2 px-4 py-2.5 rounded-lg border text-xs font-mono shadow-xl transition-all ${
          toast.type === 'error' 
            ? 'bg-red-950/90 border-red-800 text-red-200' 
            : 'bg-emerald-950/90 border-emerald-800 text-emerald-200'
        }`}>
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
