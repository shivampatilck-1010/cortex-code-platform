'use client';

import React from 'react';

interface GoogleAuthButtonProps {
  href: string;
  label?: string;
}

/**
 * Reusable Google OAuth sign-in / sign-up button preserving optional post-auth redirect.
 */
export function GoogleAuthButton({
  href,
  label = 'Continue with Google',
}: GoogleAuthButtonProps) {
  return (
    <a
      href={href}
      className="w-full flex items-center justify-center gap-2.5 h-10 px-4 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] rounded-xl text-[13px] font-medium text-zinc-100 transition-colors cursor-pointer"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
      <span>{label}</span>
    </a>
  );
}
