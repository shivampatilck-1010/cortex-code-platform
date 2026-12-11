'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { ArcordPillLink, CortexArcMark } from './ArcordPrimitives';

const NAV_LINKS = [
  { id: 'top', label: 'Suites' },
  { id: 'servizi', label: 'Modules' },
  { id: 'metodo', label: 'Workflow' },
  { id: 'contatti', label: 'Launcher' },
];

type HeaderTone = 'sand' | 'dark' | 'light' | 'stone';

export const LandingHeaderNav: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('top');
  const [tone, setTone] = useState<HeaderTone>('sand');
  const [heroTone, setHeroTone] = useState<HeaderTone>('sand');
  const [heroBandColor, setHeroBandColor] = useState<string>('');
  const [heroOpening, setHeroOpening] = useState<boolean>(true);
  const [navInverted, setNavInverted] = useState(false);
  const ctaWrapRef = useRef<HTMLDivElement>(null);
  const [ctaOffsetPx, setCtaOffsetPx] = useState<number>(172);

  useEffect(() => {
    const el = ctaWrapRef.current;
    if (!el || typeof window === 'undefined') return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 40) {
        setCtaOffsetPx(Math.round(w + 20));
      }
    };
    measure();
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let lastScrollY = window.scrollY;
    let rafId: number | null = null;

    const evaluateHeader = () => {
      rafId = null;
      const y = window.scrollY;
      const topEl = document.getElementById('top');
      const serviziEl = document.getElementById('servizi');
      const metodoEl = document.getElementById('metodo');
      const nightEl = document.getElementById('contatti');
      const footerEl = document.getElementById('landing-footer');

      const topRect = topEl?.getBoundingClientRect();
      const headerMid = 44;

      if (nightEl && nightEl.getBoundingClientRect().top <= headerMid && nightEl.getBoundingClientRect().bottom > headerMid) {
        setTone('dark');
      } else if (footerEl && footerEl.getBoundingClientRect().top <= headerMid) {
        setTone('stone');
      } else if (serviziEl && serviziEl.getBoundingClientRect().top <= headerMid && serviziEl.getBoundingClientRect().bottom > headerMid) {
        setTone('stone');
      } else if (topRect && topRect.bottom > 110) {
        setTone(heroTone);
      } else {
        setTone('light');
      }

      if (nightEl && nightEl.getBoundingClientRect().top <= 180) {
        setActiveNav('contatti');
      } else if (metodoEl && metodoEl.getBoundingClientRect().top <= 180) {
        setActiveNav('metodo');
      } else if (serviziEl && serviziEl.getBoundingClientRect().top <= 180) {
        setActiveNav('servizi');
      } else {
        setActiveNav('top');
      }

      const heroDone = !topRect || topRect.bottom <= 180;
      setScrolledPastHero(!heroOpening || (y > 520 && heroDone));

      const desk = window.innerWidth > 960;
      const goingDown = y > lastScrollY + 3;
      const inHeroStage = y > 320 && !!topRect && topRect.bottom > 220;
      if (desk && goingDown && inHeroStage && !mobileMenuOpen) {
        setHeaderHidden(true);
      } else if (!desk || y < lastScrollY - 3 || y <= 320 || !inHeroStage) {
        setHeaderHidden(false);
      }
      lastScrollY = y;
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(evaluateHeader);
    };

    const onHeroChange = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          tone?: HeaderTone;
          navLight?: boolean;
          bandColor?: string;
          inOpening?: boolean;
        }>
      ).detail;
      if (detail?.tone) setHeroTone(detail.tone);
      if (typeof detail?.bandColor === 'string') setHeroBandColor(detail.bandColor);
      if (typeof detail?.inOpening === 'boolean') setHeroOpening(detail.inOpening);
      if (typeof detail?.navLight === 'boolean') setNavInverted(detail.navLight);
      if (rafId === null) rafId = requestAnimationFrame(evaluateHeader);
    };

    evaluateHeader();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('cortex-hero-beat-change', onHeroChange);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('cortex-hero-beat-change', onHeroChange);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [heroOpening, heroTone, mobileMenuOpen]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isDarkSurface = tone === 'dark';
  const surfaceClasses =
    tone === 'dark'
      ? 'bg-[#121010]/85 text-[#F4F2EE] border-[rgba(244,242,238,0.12)] backdrop-blur-md'
      : tone === 'stone'
        ? 'bg-[#F2F1EE]/90 text-[#0B0B0B] border-[#D9D6D0] backdrop-blur-md'
        : tone === 'sand'
          ? 'bg-transparent text-[#0B0B0B] border-transparent'
          : 'bg-white/95 text-[#0B0B0B] border-[#E3E1DD] backdrop-blur-md';

  const mutedText = isDarkSurface ? 'text-[#A49F98]' : 'text-[#6F6A64]';
  const activeMobileTitle = NAV_LINKS.find((n) => n.id === activeNav)?.label ?? 'Suites';

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 isolate h-14 md:h-[88px] border-b transition-[transform,background-color,color,border-color] duration-300 ${surfaceClasses} ${
          headerHidden ? '-translate-y-full focus-within:translate-y-0' : 'translate-y-0'
        }`}
        style={
          !heroOpening && activeNav === 'top' && heroBandColor
            ? { backgroundColor: heroBandColor }
            : undefined
        }
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-full focus:bg-[#0B0B0B] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
        >
          Skip to content
        </a>

        <div className="relative mx-auto flex h-full max-w-[1440px] items-center justify-between px-6 sm:px-8 lg:px-12">
          <Link
            href="/"
            onClick={(e) => {
              if (e.detail > 0) e.currentTarget.blur();
            }}
            className="arcord-hd-logo inline-flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current rounded-sm shrink-0"
            aria-label="Cortex Home"
          >
            <CortexArcMark className="h-6 w-8 md:h-7 md:w-9 shrink-0" />
            <span className="font-medium text-[26px] md:text-[32px] tracking-[-0.045em] leading-none">
              cortex
            </span>
            <span className={`hidden lg:inline-block ml-1.5 text-[14.5px] font-normal ${mutedText}`}>
              Code Platform
            </span>
            <span
              className={`md:hidden inline-grid items-center ml-1 text-[13.5px] font-normal ${mutedText}`}
              aria-hidden="true"
            >
              <span
                className={`col-start-1 row-start-1 transition-opacity duration-300 ${
                  scrolledPastHero ? 'opacity-0' : 'opacity-100'
                }`}
              >
                Platform
              </span>
              <span
                className={`col-start-1 row-start-1 transition-opacity duration-300 ${
                  scrolledPastHero ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {activeMobileTitle}
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary sections"
            className={`hidden md:flex md:static md:translate-x-0 lg:absolute lg:left-1/2 lg:-translate-x-1/2 items-center gap-6 lg:gap-9 text-[15px] font-normal transition-colors duration-200 ${
              tone === 'sand' && navInverted ? 'text-[#F4F2EE]' : ''
            }`}
          >
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={activeNav === item.id ? 'true' : undefined}
                onClick={() => scrollToSection(item.id)}
                className="arcord-u whitespace-nowrap cursor-pointer bg-transparent"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-5 shrink-0">
            <div
              className="arcord-hd-lang hidden lg:inline-flex items-center gap-2 text-[14.5px]"
              style={{
                transform: scrolledPastHero
                  ? 'translate3d(0, 0, 0)'
                  : `translate3d(${ctaOffsetPx}px, 0, 0)`,
              }}
            >
              <Link href="/ide" className="arcord-u font-medium">
                IDE
              </Link>
              <span className={mutedText} aria-hidden="true">
                /
              </span>
              <Link href="/classroom" prefetch={false} className={`arcord-u ${mutedText}`}>
                Labs
              </Link>
              <span className={mutedText} aria-hidden="true">
                /
              </span>
              <Link href="/lockdown" className={`arcord-u ${mutedText}`}>
                Exam
              </Link>
            </div>

            <div
              ref={ctaWrapRef}
              aria-hidden={!scrolledPastHero}
              className={`arcord-hd-cta ${
                scrolledPastHero
                  ? 'opacity-100 scale-100 translate-x-0 pointer-events-auto'
                  : 'opacity-0 scale-95 translate-x-2 pointer-events-none'
              }`}
            >
              <ArcordPillLink
                href="/ide"
                variant={isDarkSurface ? 'inverted' : 'ink'}
                tabIndex={scrolledPastHero ? undefined : -1}
                className="!px-4 !py-2.5 !text-[13.5px]"
              >
                Launch Studio
              </ArcordPillLink>
            </div>
          </div>

          <div className="flex md:hidden items-center gap-2.5">
            <Link
              href="/ide"
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                isDarkSurface ? 'bg-[#F4F2EE] text-[#0B0B0B]' : 'bg-[#0B0B0B] text-white'
              }`}
            >
              Open IDE
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                isDarkSurface
                  ? 'border-[rgba(244,242,238,0.22)] text-[#F4F2EE]'
                  : 'border-[#0B0B0B]/15 text-[#0B0B0B]'
              }`}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-between bg-[#0B0B0B] px-6 pb-10 pt-24 text-[#F4F2EE] md:hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="space-y-4">
            <div className="text-[13px] font-medium text-[#A49F98]">Platform Navigation</div>
            <div className="flex flex-col space-y-2">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="text-left arcord-display-m py-2 text-[#F4F2EE] hover:text-[#E2D4BE] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-5 border-t border-[rgba(244,242,238,0.14)] pt-6">
            <div className="flex flex-wrap gap-4 text-[15px] text-[#A49F98]">
              <Link href="/ide" onClick={() => setMobileMenuOpen(false)} className="text-[#F4F2EE] underline">
                Cloud IDE
              </Link>
              <Link href="/classroom" prefetch={false} onClick={() => setMobileMenuOpen(false)}>
                Virtual Classroom
              </Link>
              <Link href="/lockdown" onClick={() => setMobileMenuOpen(false)}>
                Exam Lockdown
              </Link>
              <Link href="/challenges" onClick={() => setMobileMenuOpen(false)}>
                Practice
              </Link>
              <Link href="/learn" onClick={() => setMobileMenuOpen(false)}>
                Courses
              </Link>
            </div>

            <ArcordPillLink
              href="/ide"
              variant="inverted"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full"
            >
              Launch Cloud IDE
            </ArcordPillLink>
          </div>
        </div>
      )}
    </>
  );
};
