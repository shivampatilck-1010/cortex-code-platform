'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Code2, Cpu, ShieldCheck } from 'lucide-react';

interface LandingStickyNavProps {
  activeSection?: string;
  onSelectSection?: (id: string) => void;
}

const SECTION_ITEMS = [
  { id: 'cortex-ide', label: '01 · Cloud IDE', icon: Code2 },
  { id: 'cortex-classroom', label: '02 · Classroom', icon: BookOpen },
  { id: 'cortex-browser', label: '03 · Lockdown', icon: ShieldCheck },
  { id: 'architecture', label: 'Workflow & Edge', icon: Cpu },
];

export const LandingStickyNav: React.FC<LandingStickyNavProps> = ({
  activeSection: externalActiveSection,
  onSelectSection,
}) => {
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
    <div className="sticky top-[88px] z-30 hidden sm:block border-b border-[#D9D6D0] bg-[#F2F1EE]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 py-2 sm:px-8 lg:px-12">
        <span className="text-[13px] font-medium text-[#6F6A64]">Suite Capabilities</span>

        <nav
          aria-label="Suite capability navigation"
          className="inline-flex items-center gap-1 rounded-full border border-[#D9D6D0] bg-white p-1"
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
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0B0B0B] text-white'
                    : 'text-[#45413C] hover:bg-[#F2F1EE] hover:text-[#0B0B0B]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <span className="hidden lg:inline text-[13px] text-[#6F6A64]">
          Pluck dividers or jump below
        </span>
      </div>
    </div>
  );
};
