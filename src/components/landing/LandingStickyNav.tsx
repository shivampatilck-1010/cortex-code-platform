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
  { id: 'metodo', label: 'Process', icon: Cpu },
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('cortex-active-section', { detail: currentSection }));
  }, [currentSection]);

  return (
    <div
      id="landing-section-observer"
      data-active-section={currentSection}
      className="sr-only"
      aria-hidden="true"
    />
  );
};
