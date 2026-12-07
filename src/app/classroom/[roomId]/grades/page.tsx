'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Download, CheckCircle2, Clock, Search } from 'lucide-react';
import { getClassroomAuthHeaders } from '@/lib/classroom/client-auth';

export default function GradebookPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const router = useRouter();

  const [data, setData] = useState<{ assignments: any[]; rows: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => {
    const fetchGrades = async () => {
      try {
        const res = await fetch(`/api/v1/classrooms/${roomId}/grades`, { headers: getClassroomAuthHeaders() });
        if (res.status === 401) {
          router.replace(`/login?redirect=/classroom/${roomId}/grades`);
          return;
        }
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to fetch gradebook');
        setData(json);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchGrades();
  }, [roomId, router]);

  const csvCell = (val: unknown): string => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    return `"${s.replace(/"/g, '""')}"`;
  };

  const handleExportCSV = () => {
    if (!data) return;
    const headers = ['Student Name', 'Email', ...data.assignments.map(a => a.title)].map(csvCell);
    const csvRows: string[] = [];
    csvRows.push(headers.join(','));

    for (const row of data.rows) {
      const studentCols = [csvCell(row.student.name), csvCell(row.student.email)];
      const scores = data.assignments.map(a => {
        const cell = row.scores[a.id];
        if (!cell || !cell.submitted) return csvCell('Missing');
        return csvCell(cell.finalScore !== undefined ? cell.finalScore : cell.score);
      });
      csvRows.push([...studentCols, ...scores].join(','));
    }

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', objectUrl);
    link.setAttribute('download', `gradebook_${roomId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  };

  const summary = useMemo(() => {
    if (!data) return { students: 0, assignments: 0, submissionRate: 0, classAvgPct: 0, pendingReview: 0 };
    const totalExpected = data.rows.length * data.assignments.length;
    let submittedCount = 0;
    let pendingReview = 0;
    let totalEarned = 0;
    let totalPossible = 0;
    for (const row of data.rows) {
      for (const a of data.assignments) {
        const cell = row.scores?.[a.id];
        if (cell?.submitted) {
          submittedCount++;
          if (!cell.isGraded) pendingReview++;
          const scoreVal = Number(cell.finalScore !== undefined ? cell.finalScore : cell.score) || 0;
          const maxVal = Number(a.maxMarks) || 100;
          totalEarned += scoreVal;
          totalPossible += maxVal;
        }
      }
    }
    return {
      students: data.rows.length,
      assignments: data.assignments.length,
      submissionRate: totalExpected > 0 ? Math.round((submittedCount / totalExpected) * 100) : 0,
      classAvgPct: totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0,
      pendingReview,
    };
  }, [data]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return data.rows;
    return data.rows.filter(
      (r) =>
        r.student?.name?.toLowerCase().includes(q) ||
        r.student?.email?.toLowerCase().includes(q)
    );
  }, [data, studentSearch]);

  if (loading) return <div className="p-8 text-white">Loading gradebook...</div>;
  if (error || !data) return <div className="p-8 text-red-400">Error: {error}</div>;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#E5E5E5] p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')} className="p-2 bg-[#13141a] rounded hover:bg-[#1f212a] transition">
              <ArrowLeft className="w-5 h-5 text-[#737373]" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-white">Classroom Gradebook</h1>
              <p className="text-sm text-[#737373]">Overview of student performance</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student..."
                className="h-9 pl-9 pr-3 rounded bg-[#13141a] border border-[#272a38] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#ff9100]"
              />
            </div>
            <button 
              onClick={handleExportCSV}
              className="px-4 py-2 bg-[#1f212a] hover:bg-[#272a38] text-white text-sm font-medium rounded transition flex items-center space-x-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Summary Analytics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#13141a] border border-[#272a38] rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#737373]">Students</div>
            <div className="text-xl font-bold text-white mt-1 tabular-nums">{summary.students}</div>
          </div>
          <div className="bg-[#13141a] border border-[#272a38] rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#737373]">Submission Rate</div>
            <div className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">{summary.submissionRate}%</div>
          </div>
          <div className="bg-[#13141a] border border-[#272a38] rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#737373]">Class Average</div>
            <div className="text-xl font-bold text-white mt-1 tabular-nums">{summary.classAvgPct}%</div>
          </div>
          <div className="bg-[#13141a] border border-[#272a38] rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#737373]">Pending Review</div>
            <div className="text-xl font-bold text-amber-400 mt-1 tabular-nums">{summary.pendingReview}</div>
          </div>
        </div>

        <div className="bg-[#13141a] border border-[#272a38] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-[#1a1c25] border-b border-[#272a38] text-[#737373] uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-6 py-4 sticky left-0 bg-[#1a1c25] z-10 border-r border-[#272a38]">Student</th>
                {data.assignments.map(a => (
                  <th key={a.id} className="px-6 py-4">
                    <div className="font-bold text-[#A3A3A3]">{a.title}</div>
                    <div className="text-gray-500 font-normal">Max: {a.maxMarks}</div>
                  </th>
                ))}
                <th className="px-6 py-4 text-right">Overall</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e202b]">
              {filteredRows.map((row) => {
                let rowEarned = 0;
                let rowMax = 0;
                for (const a of data.assignments) {
                  const cell = row.scores?.[a.id];
                  if (cell?.submitted) {
                    rowEarned += Number(cell.finalScore !== undefined ? cell.finalScore : cell.score) || 0;
                    rowMax += Number(a.maxMarks) || 100;
                  }
                }
                const rowPct = rowMax > 0 ? Math.round((rowEarned / rowMax) * 100) : null;
                return (
                <tr key={row.student.userId} className="hover:bg-[#181922] transition">
                  <td className="px-6 py-4 sticky left-0 bg-[#13141a] border-r border-[#272a38] z-10 font-medium text-white">
                    <div>{row.student.name}</div>
                    {row.student.email && <div className="text-[11px] font-normal text-zinc-500">{row.student.email}</div>}
                  </td>
                  {data.assignments.map(a => {
                    const cell = row.scores[a.id];
                    if (!cell || !cell.submitted) {
                      return <td key={a.id} className="px-6 py-4 text-gray-600 text-xs italic">Missing</td>;
                    }
                    
                    return (
                      <td key={a.id} className="px-6 py-4">
                        <div className="flex items-center space-x-2">
                          <span className={`font-mono font-bold ${cell.isGraded ? 'text-white' : 'text-emerald-400'}`}>
                            {cell.finalScore !== undefined ? cell.finalScore : cell.score}
                          </span>
                          {!cell.isGraded && (
                            <Clock className="w-3.5 h-3.5 text-amber-500"  />
                          )}
                          {cell.isGraded && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500"  />
                          )}
                          {cell.isLate && (
                            <span className="text-[9px] bg-red-500/20 text-red-400 px-1 py-0.5 rounded font-bold uppercase">LATE</span>
                          )}
                        </div>
                        {cell.submissionId && (
                           <button
                             onClick={() => router.push(`/classroom/${roomId}/submissions/${cell.submissionId}`)}
                             className="text-[10px] text-[#ff9100] hover:underline mt-1 block"
                           >
                             Review
                           </button>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-6 py-4 text-right font-mono font-bold text-white">
                    {rowPct !== null ? `${rowPct}%` : '—'}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
