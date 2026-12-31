'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { CortexLogo } from '@/components/brand/CortexLogo';
import { CloudflareTurnstile, CloudflareTurnstileRef } from '@/components/auth/CloudflareTurnstile';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { GitHubAuthButton } from '@/components/auth/GitHubAuthButton';
import { clearAllLocalUserStorage, resetCachedPrivateData } from '@/lib/auth/user-private-store';

export interface PracticeAuthUser {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface PracticeAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: PracticeAuthUser) => void;
  reason?: string;
}

export const PracticeAuthModal: React.FC<PracticeAuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
  reason = 'Sign in to run and submit your solution.',
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const turnstileRef = useRef<CloudflareTurnstileRef>(null);

  const handleTurnstileSuccess = useCallback((token: string) => setTurnstileToken(token), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);

  if (!isOpen) return null;

  const redirectTarget =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/ide';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please enter your username or email and password.');
      return;
    }
    setError('');
    setLoading(true);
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
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        user?: PracticeAuthUser;
      };

      if (!res.ok || !data.user) {
        setError(data.error || 'Invalid credentials. Please try again.');
        turnstileRef.current?.reset();
        setTurnstileToken('');
        return;
      }

      clearAllLocalUserStorage();
      resetCachedPrivateData();
      onAuthSuccess(data.user);
      onClose();
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="practice-auth-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Cortex"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[380px] rounded-2xl bg-[#111216] text-[#F5F5F5] border border-[#282A36] font-sans shadow-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          title="Close"
          aria-label="Close sign in modal"
          data-testid="practice-auth-modal-close"
          className="absolute top-4 right-4 h-7 w-7 inline-flex items-center justify-center rounded-md text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#181920] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center mb-5">
          <div className="mb-2">
            <CortexLogo size="md" />
          </div>
          <h2 className="text-[18px] font-heading font-semibold tracking-tight text-white">Cortex</h2>
          <p className="text-[12px] text-[#A1A1AA] mt-1">{reason}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Username or E-mail"
              autoComplete="username"
              data-testid="practice-auth-identifier"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0C0E] border border-[#282A36] text-[13px] text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FF9100]"
            />
          </div>

          <div className="relative flex items-center">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              data-testid="practice-auth-password"
              className="w-full h-10 pl-3 pr-9 rounded-lg bg-[#0B0C0E] border border-[#282A36] text-[13px] text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FF9100]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 text-[#71717A] hover:text-[#A1A1AA]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex justify-center">
            <CloudflareTurnstile
              ref={turnstileRef}
              onSuccess={handleTurnstileSuccess}
              onExpire={handleTurnstileExpire}
            />
          </div>

          {error && (
            <p className="text-[12px] text-[#F43F5E] text-center bg-rose-500/10 border border-rose-500/20 rounded-md px-2.5 py-1.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            data-testid="practice-auth-submit"
            className="w-full h-10 rounded-lg bg-[#FF9100] hover:bg-[#E68200] text-[#0B0C0E] font-heading font-semibold text-[13px] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Signing In...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="flex items-center justify-between text-[12px] text-[#A1A1AA] mt-4">
          <Link href={`/login?redirect=${encodeURIComponent(redirectTarget)}`} className="hover:text-[#F5F5F5]">
            Forgot Password?
          </Link>
          <Link href={`/register?redirect=${encodeURIComponent(redirectTarget)}`} className="hover:text-[#FF9100] font-medium text-[#F5F5F5]">
            Sign Up
          </Link>
        </div>

        <div className="mt-5 pt-4 border-t border-[#20222A] text-center">
          <p className="text-[11.5px] text-[#71717A] mb-3">or you can sign in with</p>
          <div className="flex flex-col gap-2">
            <GoogleAuthButton
              href={`/api/v1/auth/google/login?redirect=${encodeURIComponent(redirectTarget)}`}
              label="Continue with Google"
            />
            <GitHubAuthButton
              href={`/api/v1/auth/github/login?redirect=${encodeURIComponent(redirectTarget)}`}
              label="Continue with GitHub"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
