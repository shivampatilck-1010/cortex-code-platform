"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Manrope } from "next/font/google";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Folder,
  FolderKanban,
  MessageSquare,
  Users,
} from "lucide-react";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600"],
});

/** Descriptor for a top-level Classroom navigation section tab. */
export interface ClassroomTab {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

const DEFAULT_TABS: ClassroomTab[] = [
  { id: "stream", label: "Stream", icon: MessageSquare },
  { id: "people", label: "People", icon: Users },
  { id: "assignments", label: "Assignments", icon: FileText },
  { id: "examinations", label: "Examinations", icon: ClipboardCheck },
  { id: "teams", label: "Project Teams", icon: FolderKanban },
  { id: "grades", label: "Grades & Feedback", icon: Award },
  { id: "resources", label: "Resources", icon: Folder, count: 3 },
];

export interface ClassroomNavProps {
  tabs?: ClassroomTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  onLiveClassClick?: () => void;
}

/**
 * Top Classroom section navigation bar with glowing amber active indicator,
 * dynamic overflow edge fades, auto-hiding scroll chevrons, and Live Class CTA.
 */
export function ClassroomNav({
  tabs = DEFAULT_TABS,
  activeTab: controlledTab,
  onTabChange,
  onLiveClassClick,
}: ClassroomNavProps) {
  const [internalTab, setInternalTab] = useState(tabs[0]?.id ?? "stream");
  const activeTab = controlledTab ?? internalTab;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollRetryTimerRef = useRef<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const hasOverflow = el.scrollWidth - el.clientWidth > 2;
    setCanScrollLeft(hasOverflow && el.scrollLeft > 2);
    setCanScrollRight(
      hasOverflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 2
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let isMounted = true;
    updateScrollState();

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });
    resizeObserver.observe(el);

    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (isMounted) updateScrollState();
      });
    }

    return () => {
      isMounted = false;
      resizeObserver.disconnect();
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      if (scrollRetryTimerRef.current !== null) {
        window.clearTimeout(scrollRetryTimerRef.current);
        scrollRetryTimerRef.current = null;
      }
    };
  }, [updateScrollState, tabs]);

  const scrollTabs = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;

    const delta = direction === "left" ? -220 : 220;
    const startLeft = el.scrollLeft;
    const hasHeadroom =
      direction === "left"
        ? startLeft > 2
        : startLeft + el.clientWidth < el.scrollWidth - 2;

    el.scrollBy({
      left: delta,
      behavior: "smooth",
    });

    if (scrollRetryTimerRef.current !== null) {
      window.clearTimeout(scrollRetryTimerRef.current);
      scrollRetryTimerRef.current = null;
    }

    if (hasHeadroom) {
      scrollRetryTimerRef.current = window.setTimeout(() => {
        scrollRetryTimerRef.current = null;
        const currentEl = scrollRef.current;
        if (currentEl && currentEl.scrollLeft === startLeft) {
          currentEl.scrollBy({ left: delta, behavior: "smooth" });
        }
      }, 120);
    }
  };

  const handleTabSelect = (
    id: string,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    setInternalTab(id);
    onTabChange?.(id);
    e.currentTarget.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  };

  return (
    <nav
      aria-label="Classroom Navigation"
      className={`${manrope.className} flex items-center justify-between h-12 px-4 bg-[#070708] border-b border-white/[0.08] select-none shrink-0 relative z-10 w-full max-w-full`}
    >
      {/* Responsive Scrollable Tab Area */}
      <div className="relative flex-1 min-w-0 flex items-center h-full">
        {/* Left Edge Fade + Auto-Hide Chevron */}
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pr-6 bg-gradient-to-r from-[#070708] via-[#070708]/95 to-transparent transition-opacity duration-200 ${
            canScrollLeft ? "opacity-100" : "opacity-0"
          }`}
        >
          <button
            type="button"
            aria-label="Scroll tabs left"
            aria-hidden={!canScrollLeft}
            tabIndex={canScrollLeft ? 0 : -1}
            onClick={() => scrollTabs("left")}
            className={`flex items-center justify-center w-7 h-7 rounded-lg bg-[#121215]/90 hover:bg-white/[0.1] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer shrink-0 ${
              canScrollLeft ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <ChevronLeft className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Scrollable Tabs Track */}
        <div
          ref={scrollRef}
          role="tablist"
          aria-label="Classroom sections"
          className="flex items-center gap-1 w-full h-full overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map(({ id, label, icon: Icon, count }) => {
            const isActive = activeTab === id;

            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`classroom-tab-${id}`}
                onClick={(e) => handleTabSelect(id, e)}
                className={
                  isActive
                    ? "relative flex items-center gap-2 px-3 h-12 whitespace-nowrap shrink-0 text-[14.5px] font-semibold tracking-[-0.01em] text-amber-400 cursor-pointer"
                    : "group flex items-center gap-2 px-3 h-8 whitespace-nowrap shrink-0 rounded-lg text-[14.5px] font-medium tracking-[-0.01em] text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors cursor-pointer"
                }
              >
                <Icon
                  className={`w-4 h-4 shrink-0 stroke-[1.75] transition-colors ${
                    isActive
                      ? "text-amber-400"
                      : "text-zinc-500 group-hover:text-zinc-300"
                  }`}
                />
                <span>{label}</span>

                {typeof count === "number" && (
                  <span
                    className={
                      isActive
                        ? "px-1.5 py-0.5 text-[11px] font-semibold tabular-nums rounded-full bg-amber-400/15 text-amber-300"
                        : "px-1.5 py-0.5 text-[11px] font-medium tabular-nums rounded-full bg-white/[0.08] text-zinc-300"
                    }
                  >
                    {count}
                  </span>
                )}

                {isActive && (
                  <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.75)]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Edge Fade + Auto-Hide Chevron */}
        <div
          className={`pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center justify-end pl-6 bg-gradient-to-l from-[#070708] via-[#070708]/95 to-transparent transition-opacity duration-200 ${
            canScrollRight ? "opacity-100" : "opacity-0"
          }`}
        >
          <button
            type="button"
            aria-label="Scroll tabs right"
            aria-hidden={!canScrollRight}
            tabIndex={canScrollRight ? 0 : -1}
            onClick={() => scrollTabs("right")}
            className={`flex items-center justify-center w-7 h-7 rounded-lg bg-[#121215]/90 hover:bg-white/[0.1] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer shrink-0 ${
              canScrollRight ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <ChevronRight className="w-4 h-4 stroke-[2]" />
          </button>
        </div>
      </div>

      {/* Right-Aligned Live Class CTA */}
      <div className="shrink-0 pl-3 ml-2 border-l border-white/[0.08]">
        <button
          type="button"
          data-testid="live-class-cta"
          onClick={onLiveClassClick}
          title="Launch Live Class (Interactive Whiteboard, Slides & Media)"
          className="flex items-center gap-2 h-8 px-3.5 whitespace-nowrap shrink-0 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] text-zinc-100 text-[13px] font-semibold transition-colors cursor-pointer"
        >
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
          <span>Live Class</span>
        </button>
      </div>
    </nav>
  );
}
