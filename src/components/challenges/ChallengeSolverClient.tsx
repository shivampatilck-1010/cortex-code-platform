'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { 
  Trophy, 
  Play, 
  Send, 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  ArrowLeft,
  Clock,
  Cpu
} from 'lucide-react';
import confetti from 'canvas-confetti';
import Editor from '@monaco-editor/react';
import { TestCase } from '@/lib/execution/types';
import { Challenge, CHALLENGES, stripHiddenTests } from '@/lib/challenges/challenges-data';

export default function ChallengeSolverPage({ ssrChallenge }: { ssrChallenge?: Challenge }) {
  const params = useParams();
  const challengeId = (params?.id as string) || 'two-sum';

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [language, setLanguage] = useState<'python' | 'cpp' | 'javascript' | 'sql'>('python');
  const [code, setCode] = useState('');
  const [draftsByLang, setDraftsByLang] = useState<Partial<Record<'python' | 'cpp' | 'javascript' | 'sql', string>>>({});
  const [activeTab, setActiveTab] = useState<'desc' | 'hints'>('desc');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testResults, setTestResults] = useState<TestCase[]>([]);
  const [submissionVerdict, setSubmissionVerdict] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    async function loadWorkspace() {
      try {
        const res = await fetch('/api/v1/arena/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeId, language })
        });
        if (res.ok) {
          const data = await res.json();
          const safeChallenge = data.challenge ? stripHiddenTests(data.challenge) : null;
          setChallenge(safeChallenge);
          setIsGuest(Boolean(data.isGuest));
          
          // Find the main file and seed per-language drafts from saved workspace files
          const seededDrafts: Partial<Record<'python' | 'cpp' | 'javascript' | 'sql', string>> = {};
          if (Array.isArray(data.files)) {
            for (const f of data.files) {
              if (!f?.name?.startsWith('solution.')) continue;
              const fExt = f.name.split('.').pop();
              if (fExt === 'py') seededDrafts.python = f.content ?? '';
              else if (fExt === 'cpp' || fExt === 'c') seededDrafts.cpp = f.content ?? '';
              else if (fExt === 'sql') seededDrafts.sql = f.content ?? '';
              else if (fExt === 'js' || fExt === 'ts') seededDrafts.javascript = f.content ?? '';
            }
          }

          const mainFile = data.files?.find((f: any) => f.name.startsWith('solution.'));
          if (mainFile) {
            const initialCode = mainFile.content ?? '';
            setCode(initialCode);
            const ext = mainFile.name.split('.').pop();
            if (ext === 'py') setLanguage('python');
            else if (ext === 'cpp' || ext === 'c') setLanguage('cpp');
            else if (ext === 'sql') setLanguage('sql');
            else if (ext === 'js' || ext === 'ts') setLanguage('javascript');
            setDraftsByLang(seededDrafts);
          } else if (data.challenge) {
            const fallbackLang = (data.challenge.starterTemplates[language]
              ? language
              : Object.keys(data.challenge.starterTemplates)[0] || 'python') as 'python' | 'cpp' | 'javascript' | 'sql';
            const starter = data.challenge.starterTemplates[fallbackLang] || '';
            setLanguage(fallbackLang);
            setCode(starter);
            setDraftsByLang({ ...seededDrafts, [fallbackLang]: starter });
          }

          setTestResults(data.challenge?.testCases || []);
        } else {
          const clientChallenge = CHALLENGES.find(c => c.id === challengeId || c.slug === challengeId);
          if (clientChallenge) {
            const safeClient = stripHiddenTests(clientChallenge);
            const fallbackLang = (safeClient.starterTemplates[language]
              ? language
              : Object.keys(safeClient.starterTemplates)[0] || 'python') as 'python' | 'cpp' | 'javascript' | 'sql';
            const starter = safeClient.starterTemplates[fallbackLang] || safeClient.starterTemplates['python'] || '# Write your solution here\n';
            setChallenge(safeClient);
            setIsGuest(true);
            setLanguage(fallbackLang);
            setCode(starter);
            setDraftsByLang({ [fallbackLang]: starter });
            setTestResults(safeClient.testCases);
          } else {
            setError('Challenge Not Found');
          }
        }
        setLoading(false);
      } catch (e: any) {
        const clientChallenge = CHALLENGES.find(c => c.id === challengeId || c.slug === challengeId);
        if (clientChallenge) {
          const safeClient = stripHiddenTests(clientChallenge);
          const fallbackLang = (safeClient.starterTemplates[language]
            ? language
            : Object.keys(safeClient.starterTemplates)[0] || 'python') as 'python' | 'cpp' | 'javascript' | 'sql';
          const starter = safeClient.starterTemplates[fallbackLang] || safeClient.starterTemplates['python'] || '# Write your solution here\n';
          setChallenge(safeClient);
          setIsGuest(true);
          setLanguage(fallbackLang);
          setCode(starter);
          setDraftsByLang({ [fallbackLang]: starter });
          setTestResults(safeClient.testCases);
        } else {
          setError(e.message || 'Challenge Not Found');
        }
        setLoading(false);
      }
    }
    loadWorkspace();
  }, [challengeId]);

  const handleLanguageChange = (newLang: 'python' | 'cpp' | 'javascript' | 'sql') => {
    const updatedDrafts = { ...draftsByLang, [language]: code };
    setDraftsByLang(updatedDrafts);
    setLanguage(newLang);
    const nextCode =
      updatedDrafts[newLang] !== undefined
        ? updatedDrafts[newLang]!
        : challenge?.starterTemplates[newLang] || '';
    setCode(nextCode);
  };

  const getFileExtension = (lang: 'python' | 'cpp' | 'javascript' | 'sql') => {
    if (lang === 'python') return 'py';
    if (lang === 'cpp') return 'cpp';
    if (lang === 'sql') return 'sql';
    return 'js';
  };

  const handleRun = async () => {
    setIsSubmitting(true);
    setSubmissionVerdict(null);

    try {
      const ext = getFileExtension(language);
      const res = await fetch('/api/v1/arena/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          language,
          files: [{ id: `sol_${ext}`, name: `solution.${ext}`, path: `/solution.${ext}`, content: code }]
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Run failed');

      setTestResults(data.testResults);
      setSubmissionVerdict(data.allPassed ? 'Accepted (Visible)' : 'Failed (Visible)');
    } catch (e: any) {
      setSubmissionVerdict(`Error: ${e.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (isGuest) {
      setSubmissionVerdict('Sign in required to submit solutions to the official leaderboard.');
      return;
    }

    setIsSubmitting(true);
    setSubmissionVerdict(null);

    try {
      const ext = getFileExtension(language);
      const res = await fetch('/api/v1/arena/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          language,
          files: [{ id: `sol_${ext}`, name: `solution.${ext}`, path: `/solution.${ext}`, content: code }]
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submit failed');

      setTestResults(JSON.parse(data.submission.testSummary));
      
      if (data.submission.status === 'PASSED') {
         setSubmissionVerdict('Accepted (All Tests)');
         confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } else {
         setSubmissionVerdict(`Failed: ${data.submission.status}`);
      }
    } catch (e: any) {
      setSubmissionVerdict(`Error: ${e.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    if (ssrChallenge) {
      return (
        <main className="min-h-screen bg-[#121316] text-gray-100 px-6 py-10">
          <div className="max-w-4xl mx-auto space-y-6">
            <nav className="flex items-center gap-2 text-xs text-gray-400">
              <Link href="/" className="hover:text-white transition">
                Home
              </Link>
              <span>/</span>
              <Link href="/challenges" className="hover:text-white transition">
                Challenges
              </Link>
              <span>/</span>
              <span className="text-[#ff9100] font-semibold">{ssrChallenge.title}</span>
            </nav>
            <header className="space-y-3 border-b border-[#22242c] pb-6">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded bg-[#ff9100]/15 text-[#ff9100] font-semibold">
                  {ssrChallenge.difficulty}
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#1b1d24] text-gray-300">
                  {ssrChallenge.track} · {ssrChallenge.category}
                </span>
                <span className="text-gray-400 font-mono">
                  Acceptance: {ssrChallenge.acceptanceRate}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {ssrChallenge.title}
              </h1>
            </header>
            <section className="space-y-3 text-sm text-gray-300 leading-relaxed whitespace-pre-line">
              <p>{ssrChallenge.description}</p>
            </section>
            {ssrChallenge.examples?.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-sm font-semibold text-white">Examples</h2>
                {ssrChallenge.examples.slice(0, 2).map((ex, i) => (
                  <pre
                    key={i}
                    className="p-3 rounded-lg bg-[#18191e] border border-[#22242c] text-xs text-gray-300 font-mono whitespace-pre-wrap"
                  >
                    {`Input: ${ex.input}\nOutput: ${ex.output}`}
                  </pre>
                ))}
              </section>
            )}
            <p className="text-xs font-mono text-gray-500">LOADING</p>
          </div>
        </main>
      );
    }
    return <div className="min-h-screen bg-[#121316] text-gray-100 flex items-center justify-center font-mono">LOADING</div>;
  }
  
  if (error || !challenge) {
     return <div className="min-h-screen bg-[#121316] text-rose-400 flex items-center justify-center font-mono">{error || 'Challenge Not Found'}</div>;
  }

  return (
    <div className="min-h-screen bg-[#121316] text-gray-100 flex flex-col font-sans select-none">
      {isGuest && (
        <div className="bg-amber-950/40 border-b border-amber-800/50 px-6 py-2 flex items-center justify-between text-xs text-amber-200">
          <span>Browsing as guest. Sign in to save progress and submit to leaderboard.</span>
          <Link href={`/login?redirect=/challenges/${challengeId}`} className="font-semibold underline hover:text-white transition">
            Sign In
          </Link>
        </div>
      )}

      {/* Header */}
      <header className="h-14 bg-[#18191c] border-b border-[#2a2c33] px-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/challenges" className="flex items-center text-gray-400 hover:text-white transition space-x-1">
            <ArrowLeft className="w-4 h-4" />
            <span>Problem Set</span>
          </Link>
          <div className="h-4 w-[1px] bg-[#32353e]" />
          <span className="font-bold text-white text-sm">{challenge.title}</span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
              challenge.difficulty === 'Easy'
                ? 'text-emerald-400 bg-emerald-950/40'
                : 'text-yellow-400 bg-yellow-950/40'
            }`}
          >
            {challenge.difficulty}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-2">
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as any)}
            className="bg-[#22242a] text-gray-200 border border-[#373a45] rounded px-2.5 py-1 text-xs font-mono cursor-pointer focus:outline-none"
          >
            {challenge.track === 'SQL' || challenge.starterTemplates.sql ? (
              <option value="sql">SQL (SQLite)</option>
            ) : (
              <>
                <option value="python">Python 3.12</option>
                <option value="cpp">C++20 (G++ 13)</option>
                <option value="javascript">JavaScript (Node 20)</option>
              </>
            )}
          </select>

          <button
            onClick={handleRun}
            disabled={isSubmitting}
            className={`flex items-center space-x-1.5 px-4 py-1 rounded text-xs font-semibold shadow transition ${
              isSubmitting ? 'bg-[#252830] text-gray-400 cursor-not-allowed' : 'bg-[#252830] hover:bg-[#2d313c] text-gray-300'
            }`}
          >
            <Play className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-pulse' : ''}`} />
            <span>Run</span>
          </button>

          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={`flex items-center space-x-1.5 px-4 py-1 rounded text-xs font-semibold shadow transition ${
              isSubmitting ? 'bg-cyan-800 text-cyan-200 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
          >
            <Send className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
            <span>{isSubmitting ? 'Evaluating...' : 'Submit Solution'}</span>
          </button>
        </div>
      </header>

      {/* 2-Pane Split: Left Problem Description | Right Monaco Code Editor & Evaluation */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Problem Info */}
        <div className="w-1/2 bg-[#18191d] border-r border-[#2a2c33] flex flex-col overflow-hidden text-xs">
          <div className="flex border-b border-[#262832] bg-[#141518]">
            <button
              onClick={() => setActiveTab('desc')}
              className={`py-2 px-4 border-b-2 font-semibold ${
                activeTab === 'desc' ? 'border-cyan-500 text-cyan-400' : 'border-transparent text-gray-400'
              }`}
            >
              Description
            </button>
            <button
              onClick={() => setActiveTab('hints')}
              className={`py-2 px-4 border-b-2 font-semibold ${
                activeTab === 'hints' ? 'border-cyan-500 text-cyan-400' : 'border-transparent text-gray-400'
              }`}
            >
              Hints ({challenge.hints?.length ?? 0})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 leading-relaxed select-text">
            {activeTab === 'desc' && (
              <>
                <p className="text-gray-300 whitespace-pre-wrap">{challenge.description}</p>

                {/* Examples */}
                <div className="space-y-3">
                  <span className="font-bold text-gray-200 block">Examples:</span>
                  {(challenge.examples || []).map((ex, idx) => (
                    <div key={idx} className="p-3 bg-[#131417] rounded border border-[#252832] space-y-1 font-mono">
                      <div>
                        <span className="text-gray-500">Input: </span>
                        <span className="text-cyan-300">{ex.input}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Output: </span>
                        <span className="text-emerald-300">{ex.output}</span>
                      </div>
                      {ex.explanation && (
                        <div className="text-gray-400 text-[11px] font-sans pt-1">{ex.explanation}</div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Constraints */}
                <div className="space-y-1">
                  <span className="font-bold text-gray-200 block">Constraints:</span>
                  <ul className="list-disc list-inside text-gray-400 space-y-0.5 font-mono text-[11px]">
                    {(challenge.constraints || []).map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {activeTab === 'hints' && (
              <div className="space-y-3">
                {(challenge.hints || []).map((hint, i) => (
                  <div key={i} className="p-3 bg-[#131417] rounded border border-[#252832] space-y-1">
                    <span className="font-bold text-yellow-400 block">Hint {i + 1}:</span>
                    <p className="text-gray-300">{hint}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Code Editor & Test Case Evaluation */}
        <div className="w-1/2 flex flex-col overflow-hidden bg-[#1e1e1e]">
          {/* Editor Container */}
          <div className="flex-1 overflow-hidden relative select-text" style={{ userSelect: 'text' }}>
            <Editor
              key={language}
              height="100%"
              language={language === 'python' ? 'python' : language === 'cpp' ? 'cpp' : language === 'sql' ? 'sql' : 'javascript'}
              defaultValue={code}
              theme="vs-dark"
              onChange={(val) => {
                const nextVal = val ?? '';
                setCode(nextVal);
                setDraftsByLang((prev) => ({ ...prev, [language]: nextVal }));
              }}
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                lineNumbersMinChars: 3,
                automaticLayout: true,
                scrollBeyondLastLine: false,
                selectOnLineNumbers: true,
                dragAndDrop: true,
                contextmenu: true,
                multiCursorModifier: 'alt',
                copyWithSyntaxHighlighting: true,
                emptySelectionClipboard: false,
                selectionHighlight: true,
                autoClosingBrackets: 'always',
                autoClosingQuotes: 'always',
                autoSurround: 'languageDefined',
                formatOnPaste: false,
                formatOnType: false,
              }}
            />
          </div>

          {/* Test Case Evaluation Results Drawer */}
          <div className="h-56 bg-[#141518] border-t border-[#2a2c33] flex flex-col overflow-hidden text-xs font-mono">
            <div className="px-3 py-2 bg-[#18191d] border-b border-[#262832] flex items-center justify-between">
              <span className="font-semibold text-gray-300">Sandbox Test Runner</span>
              {submissionVerdict && (
                <span
                  className={`font-bold ${
                    submissionVerdict.startsWith('Accepted') ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {submissionVerdict}
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {testResults.map((tc) => (
                <div
                  key={tc.id}
                  className={`p-2 rounded border flex flex-col ${
                    tc.passed === true
                      ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      : tc.passed === false
                      ? 'bg-rose-950/20 border-rose-800/40 text-rose-300'
                      : 'bg-[#18191d] border-[#262832] text-gray-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        {tc.passed === true ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : tc.passed === false ? (
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <span className="w-3 h-3 rounded-full border border-gray-600 inline-block" />
                        )}
                        <span className="font-semibold">{tc.name}</span>
                        {tc.isHidden && <span className="text-[10px] text-gray-500">(Hidden Case)</span>}
                      </div>

                      {tc.timeMs !== undefined && <span>{tc.timeMs} ms</span>}
                  </div>
                  {tc.passed === false && tc.error && (
                      <div className="mt-2 text-rose-400 bg-rose-950/30 p-1.5 rounded font-mono text-[10px]">
                          Error: {tc.error}
                      </div>
                  )}
                  {tc.passed === false && !tc.isHidden && tc.actualStdout && (
                      <div className="mt-1 text-gray-400 bg-[#131417] p-1.5 rounded font-mono text-[10px]">
                          Output: {tc.actualStdout}
                      </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
