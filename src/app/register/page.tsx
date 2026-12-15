'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sanitizeRedirectPath } from '@/lib/env';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { GitHubAuthButton } from '@/components/auth/GitHubAuthButton';
import { clearAllLocalUserStorage, resetCachedPrivateData } from '@/lib/auth/user-private-store';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [cortexId, setCortexId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [inviteCode, setInviteCode] = useState('');
  const [redirectParam, setRedirectParam] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const rawRedirect = new URLSearchParams(window.location.search).get('redirect');
      if (rawRedirect) {
        setRedirectParam(sanitizeRedirectPath(rawRedirect, ''));
      }
    }
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, cortexId, password, confirmPassword, role, inviteCode }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register');
      }

      if (typeof window !== 'undefined' && data?.user) {
        clearAllLocalUserStorage();
        resetCachedPrivateData();
        window.dispatchEvent(new Event('cortex-auth-changed'));
      }
      const rawRedirect =
        redirectParam ||
        (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('redirect') : null);
      window.location.href = sanitizeRedirectPath(rawRedirect, '/ide');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-y-auto bg-[#0b0c10] text-gray-200 flex flex-col items-center justify-center p-4 py-10">
      <div className="max-w-md w-full bg-[#14151d] border border-[#272a39] rounded-2xl p-8 space-y-6 shadow-2xl">
        <Link
          href="/"
          onClick={(e) => {
            e.preventDefault();
            window.location.href = '/';
          }}
          className="group block text-center space-y-2 focus:outline-none transition-transform hover:scale-[1.02] cursor-pointer"
          aria-label="Cortex Platform Home"
          title="Return to Cortex Platform Home"
        >
          <h1 className="text-2xl font-bold text-white tracking-tight group-hover:text-[#FF9100] transition-colors">
            Create Cortex Account
          </h1>
          <p className="text-sm text-gray-400">Join the coding platform</p>
        </Link>

        {error && (
          <div className="p-3 rounded-lg bg-red-900/30 border border-red-900/50 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-2.5">
          <GoogleAuthButton
            href={
              redirectParam
                ? `/api/v1/auth/google/login?redirect=${encodeURIComponent(redirectParam)}`
                : '/api/v1/auth/google/login'
            }
            label="Continue with Google"
          />
          <GitHubAuthButton
            href={
              redirectParam
                ? `/api/v1/auth/github/login?redirect=${encodeURIComponent(redirectParam)}`
                : '/api/v1/auth/github/login'
            }
            label="Continue with GitHub"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#2d3142]" />
          <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">or</span>
          <div className="h-px flex-1 bg-[#2d3142]" />
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          
          <div className="flex bg-[#1a1c26] p-1 rounded-lg border border-[#2d3142]">
            <button
              type="button"
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition ${role === 'student' ? 'bg-[#ff9100] text-black' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setRole('student')}
            >
              Student
            </button>
            <button
              type="button"
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition ${role === 'teacher' ? 'bg-[#ff9100] text-black' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setRole('teacher')}
            >
              Professor
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#1a1c26] border border-[#2d3142] rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100] transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#1a1c26] border border-[#2d3142] rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100] transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Cortex ID (Username)</label>
            <input
              type="text"
              required
              value={cortexId}
              onChange={(e) => setCortexId(e.target.value)}
              className="w-full bg-[#1a1c26] border border-[#2d3142] rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100] transition"
              placeholder="Unique identifier (e.g. JOHN001)"
            />
            <p className="text-[10px] text-gray-500">3-20 characters, alphanumeric and underscores only. Cannot be changed later.</p>
          </div>

          {role === 'teacher' && (
             <div className="space-y-1">
               <div className="flex items-center justify-between">
                 <label className="text-xs font-semibold text-[#ff9100] uppercase tracking-wider">Professor Invite Code</label>
                 <span className="text-[10px] text-gray-400">Code: <span className="text-[#ff9100] font-mono select-all">cortex-prof-2026</span></span>
               </div>
               <input
                 type="text"
                 required
                 value={inviteCode}
                 onChange={(e) => setInviteCode(e.target.value)}
                 className="w-full bg-[#1a1c26] border border-[#ff9100]/50 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100] transition placeholder:text-gray-600"
                 placeholder="cortex-prof-2026"
               />
               <p className="text-[10px] text-gray-500">Enter <span className="font-mono text-[#ff9100]">cortex-prof-2026</span> to register as Professor/Teacher.</p>
             </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#1a1c26] border border-[#2d3142] rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100] transition"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Confirm</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-[#1a1c26] border border-[#2d3142] rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-[#ff9100] transition"
              />
            </div>
          </div>
          <p className="text-[10px] text-gray-500">Password must be at least 10 characters long.</p>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#ff9100] hover:bg-[#e08000] text-black font-bold rounded-lg transition disabled:opacity-50 mt-4"
          >
            {loading ? 'Creating Account...' : 'Register'}
          </button>
        </form>
        
        <div className="text-center text-sm text-gray-400">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => router.push(redirectParam ? `/login?redirect=${encodeURIComponent(redirectParam)}` : '/login')}
            className="text-[#ff9100] hover:underline"
          >
            Login
          </button>
        </div>
      </div>
    </div>
  );
}
