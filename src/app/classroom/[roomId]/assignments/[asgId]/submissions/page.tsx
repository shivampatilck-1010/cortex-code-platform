'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Clock, CheckCircle2, MessageSquare, Copy, Check } from 'lucide-react';
import { Submission } from '@/lib/classroom/models';
import { getClassroomAuthHeaders } from '@/lib/classroom/client-auth';
import { copyTextSafely } from '@/lib/classroom/clipboard';

export default function StudentSubmissionsPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const asgId = params.asgId as string;
  const router = useRouter();

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        const res = await fetch(
          `/api/v1/classrooms/${encodeURIComponent(roomId)}/submissions?assignmentId=${encodeURIComponent(asgId)}`,
          { headers: getClassroomAuthHeaders() }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to fetch submissions');
        setSubmissions(data.submissions || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSubmissions();
  }, [roomId, asgId]);

  if (loading) return <div className="p-8 text-white">Loading your history...</div>;
  if (error) {
    return (
      <div className="p-8 max-w-xl mx-auto space-y-4">
        <div className="text-red-400 text-sm">Error: {error}</div>
        <button
          type="button"
          onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}&tab=assignments` : '/classroom')}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-[#13141a] border border-[#272a38] text-xs text-white hover:bg-[#1f212a] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Assignments</span>
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#E5E5E5] p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center space-x-4 mb-8">
          <button onClick={() => router.push(`/classroom/${encodeURIComponent(roomId)}/assignments/${encodeURIComponent(asgId)}/solve`)} className="p-2 bg-[#13141a] rounded hover:bg-[#1f212a] transition">
            <ArrowLeft className="w-5 h-5 text-[#737373]" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">Your Submissions</h1>
            <p className="text-sm text-[#737373]">History and teacher feedback</p>
          </div>
        </div>

        {submissions.length === 0 ? (
          <div className="bg-[#13141a] border border-[#272a38] rounded-xl p-8 text-center text-gray-500">
            You haven't submitted anything yet.
          </div>
        ) : (
          <div className="space-y-4">
            {submissions.map((sub, index) => {
              const isGraded = sub.grade?.releasedAt;
              return (
                <div key={sub.id} className="bg-[#13141a] border border-[#272a38] rounded-xl overflow-hidden">
                  <div className="p-4 bg-[#1a1c25] border-b border-[#272a38] flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <span className="text-sm font-bold text-white">Attempt {submissions.length - index} (V{sub.version})</span>
                      <span className="text-xs text-gray-500">{new Date(sub.submittedAt).toLocaleString()}</span>
                      {sub.isLate && <span className="text-[10px] uppercase font-bold bg-red-500/20 text-red-400 px-2 py-0.5 rounded">LATE</span>}
                    </div>
                    <div className="flex items-center space-x-4">
                      {isGraded ? (
                        <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold bg-emerald-400/10 px-3 py-1 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Final Grade: {sub.grade!.finalScore} / {sub.maxScore}</span>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold bg-amber-400/10 px-3 py-1 rounded-full">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending Review (Auto: {sub.score})</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {isGraded && sub.feedback && sub.feedback.content && (
                    <div className="p-4 bg-[#181922] border-b border-[#272a38]">
                      <h4 className="text-xs font-bold text-[#737373] uppercase mb-2 flex items-center space-x-2">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Teacher Feedback ({sub.feedback.authorName})</span>
                      </h4>
                      <p className="text-sm text-[#A3A3A3] whitespace-pre-wrap">{sub.feedback.content}</p>
                    </div>
                  )}

                  <div className="p-4">
                    <details>
                      <summary className="text-xs text-[#ff9100] cursor-pointer hover:underline outline-none">
                        View Submitted Code
                      </summary>
                      <div className="mt-3 relative">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyTextSafely(sub.code || '');
                            if (ok) {
                              setCopiedId(sub.id);
                              setTimeout(() => setCopiedId((prev) => (prev === sub.id ? null : prev)), 2000);
                            }
                          }}
                          className="absolute top-2 right-2 inline-flex items-center space-x-1 px-2 py-1 rounded bg-[#1a1c25] hover:bg-[#272a38] border border-[#272a38] text-[10px] text-zinc-300 cursor-pointer"
                        >
                          {copiedId === sub.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === sub.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <div className="p-3 pr-20 bg-[#0a0a0f] border border-[#272a38] rounded font-mono text-[11px] text-[#737373] whitespace-pre-wrap overflow-x-auto">
                          {sub.code}
                        </div>
                      </div>
                    </details>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
