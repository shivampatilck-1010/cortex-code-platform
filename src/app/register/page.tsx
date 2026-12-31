'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sanitizeRedirectPath } from '@/lib/env';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { GitHubAuthButton } from '@/components/auth/GitHubAuthButton';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { clearAllLocalUserStorage, resetCachedPrivateData } from '@/lib/auth/user-private-store';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [cortexId, setCortexId] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'error'
  >('idle');
  const [usernameMessage, setUsernameMessage] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [inviteCode, setInviteCode] = useState('');
  const [redirectParam, setRedirectParam] = useState('');
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState('');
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

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  useEffect(() => {
    const trimmed = cortexId.trim();
    if (!trimmed) {
      setUsernameStatus('idle');
      setUsernameMessage('');
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(trimmed)) {
      setUsernameStatus('invalid');
      setUsernameMessage('3-20 characters, alphanumeric and underscores only.');
      return;
    }

    setUsernameStatus('checking');
    setUsernameMessage('Checking availability...');

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/auth/check-username?username=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error('Availability check failed');
        }
        const data = (await res.json()) as {
          available?: boolean;
          valid?: boolean;
          reason?: string;
        };
        if (data.valid === false) {
          setUsernameStatus('invalid');
          setUsernameMessage(data.reason || '3-20 characters, alphanumeric and underscores only.');
        } else if (data.available) {
          setUsernameStatus('available');
          setUsernameMessage(data.reason || 'Username is available');
        } else {
          setUsernameStatus('taken');
          setUsernameMessage(data.reason || 'Username is already taken');
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setUsernameStatus('error');
        setUsernameMessage('Could not verify availability right now.');
      }
    }, 350);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [cortexId]);

  const requestVerificationOtp = async () => {
    setLoading(true);
    setError('');
    setInfoMessage('');

    try {
      const res = await fetch('/api/v1/auth/send-verification-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, cortexId, password, confirmPassword, role, inviteCode }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (typeof data.retryAfterSeconds === 'number') {
          setResendCooldown(data.retryAfterSeconds);
        }
        throw new Error(data.error || 'Failed to send verification email');
      }

      setDevOtpHint(typeof data.devOtp === 'string' ? data.devOtp : null);
      setResendCooldown(typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 45);
      setInfoMessage(`Verification OTP sent to ${email.trim().toLowerCase()}. Please check your inbox.`);
      setStep('otp');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestVerificationOtp();
  };

  const handleVerifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          cortexId,
          password,
          confirmPassword,
          role,
          inviteCode,
          otp: otp.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to verify OTP and register');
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

        {infoMessage && (
          <div className="p-3 rounded-lg bg-emerald-900/30 border border-emerald-800/50 text-emerald-300 text-xs">
            {infoMessage}
          </div>
        )}

        {step === 'details' ? (
          <>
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

            <form onSubmit={handleSendOtpSubmit} className="space-y-4">
          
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
            <div className="relative">
              <input
                type="text"
                required
                value={cortexId}
                onChange={(e) => setCortexId(e.target.value)}
                className={`w-full bg-[#1a1c26] border rounded-lg pl-4 pr-9 py-2 text-sm text-white focus:outline-none transition ${
                  usernameStatus === 'available'
                    ? 'border-[#10B981] focus:border-[#10B981]'
                    : usernameStatus === 'taken' || usernameStatus === 'invalid'
                      ? 'border-[#F43F5E] focus:border-[#F43F5E]'
                      : 'border-[#2d3142] focus:border-[#ff9100]'
                }`}
                placeholder="Unique identifier (e.g. JOHN001)"
              />
              <div className="pointer-events-none absolute inset-y-0 right-0 pr-3 flex items-center">
                {usernameStatus === 'checking' && (
                  <Loader2 className="w-4 h-4 text-[#A1A1AA] animate-spin" />
                )}
                {usernameStatus === 'available' && (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                )}
                {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                  <XCircle className="w-4 h-4 text-[#F43F5E]" />
                )}
              </div>
            </div>
            {usernameStatus !== 'idle' ? (
              <p
                data-testid="username-availability-status"
                className={`text-[11px] font-medium ${
                  usernameStatus === 'available'
                    ? 'text-[#10B981]'
                    : usernameStatus === 'taken' || usernameStatus === 'invalid'
                      ? 'text-[#F43F5E]'
                      : 'text-[#A1A1AA]'
                }`}
              >
                {usernameMessage}
              </p>
            ) : (
              <p className="text-[10px] text-gray-500">
                3-20 characters, alphanumeric and underscores only. Cannot be changed later.
              </p>
            )}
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
          <PasswordStrengthMeter password={password} />
          <p className="text-[10px] text-[#71717A]">
            Minimum 10 characters with uppercase, lowercase, and a number or special character.
          </p>

          <button
            type="submit"
            disabled={
              loading ||
              usernameStatus === 'taken' ||
              usernameStatus === 'invalid' ||
              usernameStatus === 'checking'
            }
            className="w-full py-2.5 bg-[#ff9100] hover:bg-[#e08000] text-black font-bold rounded-lg transition disabled:opacity-50 mt-4"
          >
            {loading ? 'Sending Verification Code...' : 'Continue & Verify Email'}
          </button>
        </form>
          </>
        ) : (
          <form onSubmit={handleVerifyAndRegister} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                6-Digit Verification OTP
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full bg-[#1a1c26] border border-[#2d3142] rounded-lg px-4 py-3 text-center font-mono text-xl tracking-[0.5em] text-white focus:outline-none focus:border-[#ff9100] transition"
              />
              <p className="text-[11px] text-gray-400">
                Enter the code sent to <span className="text-white font-medium">{email.trim().toLowerCase()}</span>. Valid for 10 minutes.
              </p>
              {devOtpHint && (
                <p className="text-[11px] text-amber-400 bg-amber-950/30 border border-amber-800/40 rounded px-2.5 py-1.5 font-mono">
                  Dev fallback OTP (no email provider configured): {devOtpHint}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || otp.trim().length !== 6}
              className="w-full py-2.5 bg-[#ff9100] hover:bg-[#e08000] text-black font-bold rounded-lg transition disabled:opacity-50"
            >
              {loading ? 'Verifying & Creating Account...' : 'Verify & Create Account'}
            </button>

            <div className="flex items-center justify-between text-xs text-gray-400 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('details');
                  setOtp('');
                  setError('');
                  setInfoMessage('');
                }}
                className="hover:text-white underline underline-offset-2"
              >
                Edit Email / Details
              </button>
              <button
                type="button"
                disabled={loading || resendCooldown > 0}
                onClick={() => void requestVerificationOtp()}
                className="text-[#ff9100] hover:underline disabled:text-gray-500 disabled:no-underline"
              >
                {resendCooldown > 0 ? `Resend OTP (${resendCooldown}s)` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
        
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
