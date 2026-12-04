'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Search, Filter, CheckCircle2, Clock, XCircle, Award, X } from 'lucide-react';
import { Submission } from '@/lib/classroom/models';
import { getClassroomAuthHeaders } from '@/lib/classroom/client-auth';
import { getClientGeminiKey } from '@/lib/classroom/ai-client';

interface SimilarityPairResult {
  assignmentId: string;
  assignmentTitle: string;
  submissionAId: string;
  submissionBId: string;
  studentAName: string;
  studentBName: string;
  codeA: string;
  codeB: string;
  language: string;
  similarityPercent: number;
  severity: 'high' | 'moderate';
  reason?: string;
}

export default function SubmissionsDashboard() {
  const params = useParams();
  const roomId = params.roomId as string;
  const router = useRouter();

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Similarity check state
  const [similarityPairs, setSimilarityPairs] = useState<SimilarityPairResult[] | null>(null);
  const [checkedCount, setCheckedCount] = useState<number>(0);
  const [isCheckingSimilarity, setIsCheckingSimilarity] = useState(false);
  const [activePair, setActivePair] = useState<SimilarityPairResult | null>(null);

  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        const res = await fetch(`/api/v1/classrooms/${roomId}/submissions`, { headers: getClassroomAuthHeaders() });
        if (res.status === 401) {
          router.replace(`/login?redirect=/classroom/${roomId}/submissions`);
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch submissions');
        setSubmissions(data.submissions || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSubmissions();
  }, [roomId, router]);

  const handleCheckSimilarity = async () => {
    if (isCheckingSimilarity) return;
    setIsCheckingSimilarity(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${roomId}/ai/insights`, {
        method: 'POST',
        headers: getClassroomAuthHeaders(),
        body: JSON.stringify({
          scope: 'similarity',
          apiKey: getClientGeminiKey() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.pairs)) {
        setSimilarityPairs(data.pairs);
        setCheckedCount(Number(data.totalChecked || 0));
      }
    } finally {
      setIsCheckingSimilarity(false);
    }
  };

  const filteredSubmissions = submissions.filter(sub => {
    const matchesSearch = sub.studentName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          sub.assignmentTitle.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || 
                          (statusFilter === 'pending' && (!sub.grade || !sub.grade.releasedAt)) ||
                          (statusFilter === 'graded' && sub.grade?.releasedAt);
    return matchesSearch && matchesStatus;
  });

  if (loading) return <div className="p-8 text-white">Loading submissions...</div>;
  if (error) return <div className="p-8 text-red-400">Error: {error}</div>;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#E5E5E5] p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => router.push(`/classroom`)} className="p-2 bg-[#13141a] rounded hover:bg-[#1f212a] transition">
              <ArrowLeft className="w-5 h-5 text-[#737373]" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-white">Submissions Dashboard</h1>
              <p className="text-sm text-[#737373]">Review and grade all student submissions for this classroom</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCheckSimilarity}
            disabled={isCheckingSimilarity || submissions.length < 2}
            className="px-3.5 py-2 rounded-lg bg-[#13141a] hover:bg-[#1b1d26] border border-[#272a38] text-xs font-medium text-zinc-200 transition disabled:opacity-40"
          >
            {isCheckingSimilarity ? 'Checking...' : 'Check for similar code'}
          </button>
        </div>

        {similarityPairs !== null && (
          <div className="bg-[#13141a] border border-[#272a38] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">Code Similarity Check</h2>
                <p className="text-xs text-[#737373]">
                  {similarityPairs.length === 0
                    ? `No pairs matched above 72% across ${checkedCount} submissions.`
                    : `Found ${similarityPairs.length} pair${similarityPairs.length === 1 ? '' : 's'} with high structural overlap (${checkedCount} submissions scanned).`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSimilarityPairs(null)}
                className="p-1 text-zinc-500 hover:text-white"
                aria-label="Close similarity panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {similarityPairs.length > 0 && (
              <div className="divide-y divide-[#1e202b] border border-[#222430] rounded-lg overflow-hidden">
                {similarityPairs.map((pair, idx) => (
                  <div key={`${pair.submissionAId}_${pair.submissionBId}_${idx}`} className="p-3 bg-[#0f1016] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-medium text-white">
                        {pair.studentAName} <span className="text-zinc-500">and</span> {pair.studentBName}
                        <span className="ml-2 text-zinc-400 font-mono">({pair.similarityPercent}% match)</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {pair.assignmentTitle}{pair.reason ? ` — ${pair.reason}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePair(pair)}
                      className="px-3 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 whitespace-nowrap transition"
                    >
                      Compare side-by-side
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="bg-[#13141a] p-4 rounded-xl border border-[#272a38] flex items-center space-x-4">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-gray-500" />
            <input 
              type="text" 
              placeholder="Search by student or assignment..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-[#0a0a0f] border border-[#272a38] rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100]"
            />
          </div>
          <select 
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="bg-[#0a0a0f] border border-[#272a38] rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100]"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Needs Review</option>
            <option value="graded">Graded</option>
          </select>
        </div>

        <div className="bg-[#13141a] border border-[#272a38] rounded-xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#1a1c25] border-b border-[#272a38] text-[#737373] uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Assignment</th>
                <th className="px-6 py-4">Submitted</th>
                <th className="px-6 py-4">Attempt</th>
                <th className="px-6 py-4">Auto Score</th>
                <th className="px-6 py-4">Final Grade</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e202b]">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">No submissions found.</td>
                </tr>
              ) : (
                filteredSubmissions.map((sub) => {
                  const isGraded = sub.grade?.releasedAt;
                  return (
                    <tr key={sub.id} className="hover:bg-[#181922] transition">
                      <td className="px-6 py-4 font-medium text-white">{sub.studentName}</td>
                      <td className="px-6 py-4 text-[#A3A3A3]">{sub.assignmentTitle}</td>
                      <td className="px-6 py-4 text-[#737373] text-xs">
                        {new Date(sub.submittedAt).toLocaleString()}
                        {sub.isLate && <span className="ml-2 text-red-400 bg-red-400/10 px-2 py-0.5 rounded text-[10px] uppercase font-bold">Late</span>}
                      </td>
                      <td className="px-6 py-4 text-[#737373]">V{sub.version}</td>
                      <td className="px-6 py-4 font-mono text-emerald-400 font-bold">{sub.score}</td>
                      <td className="px-6 py-4 font-mono font-bold text-white">
                        {sub.grade ? sub.grade.finalScore : '-'}
                      </td>
                      <td className="px-6 py-4">
                        {isGraded ? (
                          <span className="flex items-center space-x-1 text-emerald-400 text-xs font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Graded</span>
                          </span>
                        ) : (
                          <span className="flex items-center space-x-1 text-amber-400 text-xs font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Needs Review</span>
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => router.push(`/classroom/${roomId}/submissions/${sub.id}`)}
                          className="px-3 py-1.5 rounded-lg bg-[#ff9100]/10 hover:bg-[#ff9100] text-[#ff9100] hover:text-black font-semibold text-xs transition"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activePair && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePair(null);
          }}
        >
          <div className="bg-[#111216] border border-white/[0.1] rounded-xl w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {activePair.studentAName} vs {activePair.studentBName} ({activePair.similarityPercent}% structural match)
                </h3>
                <p className="text-xs text-zinc-400">{activePair.assignmentTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePair(null)}
                className="p-1 text-zinc-400 hover:text-white"
                aria-label="Close comparison"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/[0.08] flex-1 overflow-auto">
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">{activePair.studentAName}</span>
                  <button
                    type="button"
                    onClick={() => router.push(`/classroom/${roomId}/submissions/${activePair.submissionAId}`)}
                    className="text-[#ff9100] hover:underline"
                  >
                    Open submission
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-[#0a0b0e] border border-white/[0.06] text-xs font-mono text-zinc-300 overflow-x-auto whitespace-pre-wrap">
                  {activePair.codeA}
                </pre>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">{activePair.studentBName}</span>
                  <button
                    type="button"
                    onClick={() => router.push(`/classroom/${roomId}/submissions/${activePair.submissionBId}`)}
                    className="text-[#ff9100] hover:underline"
                  >
                    Open submission
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-[#0a0b0e] border border-white/[0.06] text-xs font-mono text-zinc-300 overflow-x-auto whitespace-pre-wrap">
                  {activePair.codeB}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
