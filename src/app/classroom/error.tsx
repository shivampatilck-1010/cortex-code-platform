'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, ArrowLeft } from 'lucide-react';

export default function ClassroomError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[ClassroomErrorBoundary]', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#070709] text-zinc-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-[#111216] border border-white/[0.08] p-6 sm:p-8 text-center space-y-5 shadow-2xl">
        <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/25 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-red-400" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-white">Something went wrong in Classroom</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {error?.message || 'An unexpected error interrupted this classroom view.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={reset}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Try again</span>
          </button>
          <Link
            href="/classroom"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Classroom</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
