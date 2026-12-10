'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Code2, Cpu, ShieldCheck } from 'lucide-react';
import { useTheme } from './ThemeContext';

interface LandingStickyNavProps {
  activeSection?: string;
  onSelectSection?: (id: string) => void;
}

const SECTION_ITEMS = [
  { id: 'cortex-ide', label: '01 · Cloud IDE', icon: Code2 },
  { id: 'cortex-classroom', label: '02 · Classroom', icon: BookOpen },
  { id: 'cortex-browser', label: '03 · Lockdown', icon: ShieldCheck },
  { id: 'architecture', label: 'Architecture', icon: Cpu },
];

export const LandingStickyNav: React.FC<LandingStickyNavProps> = ({
  activeSection: externalActiveSection,
  onSelectSection,
}) => {
  const { isDark } = useTheme();
  const [internalActiveSection, setInternalActiveSection] = useState<string>('cortex-ide');

  const currentSection = externalActiveSection || internalActiveSection;

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return;
    }

    const elements = SECTION_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInternalActiveSection(entry.target.id);
            onSelectSection?.(entry.target.id);
          }
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: 0.1,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => {
      elements.forEach((el) => observer.unobserve(el));
      observer.disconnect();
    };
  }, [onSelectSection]);

  const handleSelect = (id: string) => {
    setInternalActiveSection(id);
    onSelectSection?.(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      className={`sticky top-16 z-30 hidden sm:block border-b backdrop-blur-md transition-colors ${
        isDark
          ? 'border-white/[0.08] bg-[#0B0C0E]/95'
          : 'border-zinc-200/80 bg-[#FAFAFA]/95'
      }`}
    >
      <div className="mx-auto flex max-w-6xl justify-center px-4 py-2 sm:px-6 lg:px-8">
        <nav
          aria-label="Section jump navigation"
          className={`inline-flex items-center gap-1 rounded-full border p-1 transition-colors ${
            isDark
              ? 'border-white/[0.1] bg-[#111216]'
              : 'border-zinc-200 bg-white shadow-sm'
          }`}
        >
          {SECTION_ITEMS.map((item) => {
            const isActive = currentSection === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? isDark
                      ? 'bg-white text-zinc-950 font-semibold'
                      : 'bg-zinc-950 text-white font-semibold'
                    : isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                      : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
