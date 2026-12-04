'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Manrope } from 'next/font/google';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sanitizeRedirectPath } from '@/lib/env';
import { CortexLogo } from '@/components/brand/CortexLogo';
import { CloudflareTurnstile, CloudflareTurnstileRef } from '@/components/auth/CloudflareTurnstile';
import { Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

function MovingDotsBackground() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none bg-black">
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .moving-dots-bg {
          position: absolute;
          inset: -50%;
          width: 200%;
          height: 200%;
          background-image: radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px);
          background-size: 28px 28px;
          animation: panDots 4s linear infinite;
        }
        @keyframes panDots {
          0% { transform: translate(0, 0); }
          100% { transform: translate(-28px, -28px); }
        }
      `,
        }}
      />
      <div className="moving-dots-bg" />
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'signin' | 'classroom'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [classroomCode, setClassroomCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [redirectParam, setRedirectParam] = useState<string>('');
  const handleTurnstileSuccess = useCallback((token: string) => setTurnstileToken(token), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);
  const turnstileRef = useRef<CloudflareTurnstileRef>(null);

  // Check if a code or auth error was passed via query params
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const rawRedirect = params.get('redirect');
      if (rawRedirect) {
        setRedirectParam(sanitizeRedirectPath(rawRedirect, ''));
      }
      const codeParam = params.get('code');
      if (codeParam) {
        setClassroomCode(codeParam.toUpperCase().trim());
        setActiveTab('classroom');
      }

      const errorParam = params.get('error');
      const messageParam = params.get('message');
      if (errorParam) {
        let displayMessage = messageParam;
        if (messageParam) {
          try {
            displayMessage = decodeURIComponent(messageParam);
          } catch {
            displayMessage = messageParam;
          }
        }

        const errorMap: Record<string, string> = {
          google_not_configured: 'Google OAuth is not configured on this instance.',
          google_auth_cancelled: 'Google authentication was cancelled or access denied.',
          google_missing_parameters: 'Missing authorization code or state parameter.',
          google_invalid_state: 'Invalid or expired OAuth state.',
          google_csrf_invalid: 'Invalid or expired OAuth state.',
          email_not_verified: 'Google account email is not verified.',
          account_suspended: 'This account has been suspended.',
          google_auth_failed: 'Authentication failed. Please try again.',
        };

        setError(displayMessage || errorMap[errorParam] || errorParam);
      }
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          cfTurnstileToken: turnstileToken || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        turnstileRef.current?.reset();
        setTurnstileToken('');
        throw new Error(data.error || 'Failed to sign in. Please verify your credentials.');
      }

      if (data.user) {
        try {
          localStorage.setItem('cortex_user', JSON.stringify(data.user));
          localStorage.setItem('cortex_user_profile', JSON.stringify(data.user));
          if (data.sessionId) {
            localStorage.setItem('cortex_session_id', data.sessionId);
          }
        } catch {}
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('cortex-auth-changed'));
      }
      const rawRedirect =
        redirectParam ||
        (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('redirect') : null);
      const targetUrl = sanitizeRedirectPath(rawRedirect, '/classroom');
      router.push(targetUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClassroomJoin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = classroomCode.toUpperCase().trim();
    if (!cleanCode) return;

    if (typeof window !== 'undefined') {
      sessionStorage.setItem('pendingJoinCode', cleanCode);
      const user = localStorage.getItem('cortex_user');
      if (user) {
        router.push(`/classroom?joinCode=${encodeURIComponent(cleanCode)}`);
      } else {
        router.push(`/register?code=${encodeURIComponent(cleanCode)}`);
      }
    }
  };

  const registerHref = redirectParam
    ? `/register?redirect=${encodeURIComponent(redirectParam)}`
    : '/register';

  const googleHref = redirectParam
    ? `/api/v1/auth/google/login?redirect=${encodeURIComponent(redirectParam)}`
    : '/api/v1/auth/google/login';

  return (
    <div
      className={`${manrope.className} min-h-screen w-full relative bg-black text-zinc-100 flex flex-col justify-between p-4 sm:p-6 lg:px-10 lg:py-7 overflow-x-hidden antialiased`}
    >
      <MovingDotsBackground />

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between h-10 shrink-0">
        <Link
          href="/"
          onClick={(e) => {
            e.preventDefault();
            window.location.href = '/';
          }}
          className="inline-flex items-center opacity-95 hover:opacity-100 transition-opacity"
          aria-label="Cortex Home"
        >
          <CortexLogo variant="header" size="sm" />
        </Link>

        <div className="flex items-center space-x-3 text-xs">
          <span className="hidden sm:inline text-zinc-500">New to Cortex?</span>
          <Link
            href={registerHref}
            className="inline-flex items-center h-8 px-3.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 font-medium transition-colors"
          >
            Create account
          </Link>
        </div>
      </header>

      {/* Main Centered Split Auth Container */}
      <main className="relative z-10 w-full max-w-[840px] mx-auto my-auto py-4">
        <div className="grid grid-cols-1 md:grid-cols-12 rounded-2xl border border-white/[0.09] bg-[#08080A]/90 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden">
          {/* Left Context Column */}
          <div className="md:col-span-5 p-6 sm:p-8 border-b md:border-b-0 md:border-r border-white/[0.07] bg-white/[0.015] flex flex-col justify-between gap-6">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-amber-400">
                Cortex Studio
              </span>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-white leading-tight mt-2.5">
                Pick up right where you left off.
              </h1>
              <p className="text-[13px] text-zinc-400 leading-relaxed mt-3">
                Sign in to access your multi-language workspaces, live classes, shared whiteboards, and examinations.
              </p>
            </div>

            <div className="hidden md:block pt-5 border-t border-white/[0.07] space-y-2.5 text-xs text-zinc-400">
              <div className="flex items-center space-x-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                <span>16+ compiled &amp; interpreted runtimes</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 shrink-0" />
                <span>Synced live classrooms &amp; code broadcast</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 shrink-0" />
                <span>Isolated examination &amp; lab sandboxes</span>
              </div>
            </div>
          </div>

          {/* Right Auth Form Column */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            {/* Minimal Underline Switcher */}
            <div className="flex items-center space-x-6 border-b border-white/[0.08] mb-5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('signin');
                  setError('');
                }}
                className={`relative pb-2.5 text-[13.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer ${
                  activeTab === 'signin'
                    ? 'text-white'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <span>Sign In</span>
                {activeTab === 'signin' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-amber-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('classroom');
                  setError('');
                }}
                className={`relative pb-2.5 text-[13.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer ${
                  activeTab === 'classroom'
                    ? 'text-white'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <span>Classroom Code</span>
                {activeTab === 'classroom' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-amber-400" />
                )}
              </button>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0 mt-1" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {activeTab === 'signin' ? (
              <div className="space-y-3.5">
                <a
                  href={googleHref}
                  className="w-full flex items-center justify-center gap-2.5 h-10 px-4 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] rounded-xl text-[13px] font-medium text-zinc-100 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.02h3.87c2.26-2.09 3.675-5.17 3.675-9.12z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.02c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.26v3.12C3.31 21.43 7.37 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.61H1.26C.46 8.24 0 10.06 0 12s.46 3.76 1.26 5.39l4.01-3.12z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.31 2.57 1.26 6.61l4.01 3.12c.95-2.85 3.6-4.98 6.73-4.98z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </a>

                <div className="flex items-center gap-3 py-0.5">
                  <div className="h-px flex-1 bg-white/[0.08]" />
                  <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider shrink-0">
                    or
                  </span>
                  <div className="h-px flex-1 bg-white/[0.08]" />
                </div>

                <form onSubmit={handleLogin} className="space-y-3">
                  <div>
                    <label htmlFor="login-identifier" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Email or User ID
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full h-10 bg-[#0D0E12] border border-white/[0.1] focus:border-amber-400/80 focus:outline-none rounded-xl px-3.5 text-[13.5px] text-white placeholder-zinc-500 transition-colors"
                      placeholder="name@institution.edu"
                      autoComplete="username"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="login-password" className="text-xs font-medium text-zinc-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            redirectParam
                              ? `/forgot-password?redirect=${encodeURIComponent(redirectParam)}`
                              : '/forgot-password'
                          )
                        }
                        className="text-[11px] font-medium text-zinc-400 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full h-10 bg-[#0D0E12] border border-white/[0.1] focus:border-amber-400/80 focus:outline-none rounded-xl pl-3.5 pr-10 text-[13.5px] text-white placeholder-zinc-500 transition-colors font-mono"
                        placeholder="Enter your password"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 transition-colors p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <CloudflareTurnstile
                    ref={turnstileRef}
                    variant="minimal"
                    onSuccess={handleTurnstileSuccess}
                    onExpire={handleTurnstileExpire}
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 px-4 bg-amber-400 hover:bg-amber-300 text-black font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-[13.5px] cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-black" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign in</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <form onSubmit={handleClassroomJoin} className="space-y-4 py-1">
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Enter the classroom or exam invite code provided by your instructor.
                </p>

                <div>
                  <label htmlFor="classroom-join-code" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Classroom Code
                  </label>
                  <input
                    id="classroom-join-code"
                    type="text"
                    required
                    value={classroomCode}
                    onChange={(e) => setClassroomCode(e.target.value.toUpperCase())}
                    placeholder="E.G. CSE-276"
                    className="w-full h-11 bg-[#0D0E12] border border-white/[0.1] focus:border-amber-400/80 focus:outline-none rounded-xl px-4 text-base text-white tracking-[0.18em] text-center uppercase font-mono font-semibold placeholder-zinc-600 transition-colors"
                    maxLength={16}
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  disabled={!classroomCode.trim()}
                  className="w-full h-10 px-4 bg-amber-400 hover:bg-amber-300 text-black font-semibold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-[13.5px] cursor-pointer"
                >
                  <span>Enter Classroom</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Subtle Bottom Links */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 h-8 text-[11px] text-zinc-500 shrink-0">
        <span>Cortex Cloud Platform</span>
        <div className="flex items-center space-x-5">
          <Link href="/privacy" className="hover:text-zinc-300 transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-zinc-300 transition-colors">
            Terms
          </Link>
          <Link href="/security" className="hover:text-zinc-300 transition-colors">
            Security
          </Link>
        </div>
      </footer>
    </div>
  );
}
