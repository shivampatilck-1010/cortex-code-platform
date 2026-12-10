'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from './ThemeContext';

const NAV_ANCHORS = [
  { id: 'cortex-ide', label: 'Cloud IDE' },
  { id: 'cortex-classroom', label: 'Classroom' },
  { id: 'cortex-browser', label: 'Lockdown' },
  { id: 'architecture', label: 'Architecture' },
];

export const LandingHeaderNav: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b transition-colors duration-200 backdrop-blur-md ${
        scrolled
          ? isDark
            ? 'border-white/[0.08] bg-[#0B0C0E]/95'
            : 'border-zinc-200 bg-white/95 shadow-sm'
          : isDark
            ? 'border-white/[0.06] bg-[#0B0C0E]/95'
            : 'border-zinc-200/80 bg-[#FAFAFA]/95'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-1.5 focus:rounded-md focus:bg-zinc-950 focus:text-white focus:text-xs focus:font-medium"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Clean Brand Wordmark */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 rounded-md py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          aria-label="Cortex Home"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900">
            {logoError ? (
              <span className="font-mono text-xs font-bold text-amber-600">CX</span>
            ) : (
              <img
                src="/brand/cortex-emblem.png"
                alt=""
                className="h-5 w-5 object-contain"
                onError={() => setLogoError(true)}
              />
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-zinc-950 dark:text-white">
              Cortex
            </span>
            <span className="hidden sm:inline font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Platform
            </span>
          </div>
        </Link>

        {/* Primary In-Page & Platform Navigation */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {NAV_ANCHORS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="rounded-md px-3 py-1.5 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="mx-1.5 h-4 w-px bg-zinc-200 dark:bg-white/10" aria-hidden="true" />
          <Link
            href="/challenges"
            className="rounded-md px-3 py-1.5 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors"
          >
            Practice
          </Link>
          <Link
            href="/learn"
            className="rounded-md px-3 py-1.5 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors"
          >
            Courses
          </Link>
        </nav>

        {/* Actions + Theme Toggle */}
        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to light appearance' : 'Switch to dark appearance'}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-zinc-600" />
                <span>Dark</span>
              </>
            )}
          </button>

          <Link
            href="/classroom"
            prefetch={false}
            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-3 text-[12.5px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          >
            Classroom
          </Link>

          <Link
            href="/ide"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 text-[12.5px] font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
          >
            <span>Open IDE</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to light appearance' : 'Switch to dark appearance'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/ide"
            className="inline-flex h-8 items-center rounded-lg bg-zinc-950 px-3 text-xs font-medium text-white dark:bg-white dark:text-zinc-950"
          >
            Open IDE
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-1.5 dark:border-white/[0.08] dark:bg-[#0B0C0E]">
          <button
            type="button"
            onClick={() => scrollToSection('cortex-ide')}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
          >
            <Code2 className="h-4 w-4 text-amber-600" />
            <span>Cloud IDE</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('cortex-classroom')}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
          >
            <BookOpen className="h-4 w-4 text-sky-600" />
            <span>Virtual Classroom</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('cortex-browser')}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Lockdown Browser</span>
          </button>
          <div className="my-2 border-t border-zinc-200 pt-2 dark:border-white/[0.08]">
            <Link
              href="/classroom"
              prefetch={false}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
            >
              Classroom Portal
            </Link>
            <Link
              href="/challenges"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
            >
              Coding Practice
            </Link>
            <Link
              href="/lockdown"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
            >
              Lockdown Documentation
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
