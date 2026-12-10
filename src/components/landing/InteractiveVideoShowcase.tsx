'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from './ThemeContext';

export const InteractiveVideoShowcase: React.FC<{ isDark?: boolean }> = ({ isDark: isDarkProp }) => {
  const { isDark: themeIsDark } = useTheme();
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : themeIsDark;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          const p = video.play();
          if (p !== undefined) {
            p.then(() => setIsPaused(false)).catch(() => setIsPaused(true));
          }
        } else {
          video.pause();
          setIsPaused(true);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(video);

    const handleUnlock = () => {
      if (videoRef.current && videoRef.current.paused) {
        videoRef.current
          .play()
          .then(() => setIsPaused(false))
          .catch(() => {});
      }
      window.removeEventListener('scroll', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
    };

    window.addEventListener('scroll', handleUnlock, { once: true, passive: true });
    window.addEventListener('click', handleUnlock, { once: true, passive: true });
    window.addEventListener('touchstart', handleUnlock, { once: true, passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
    };
  }, []);

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video
        .play()
        .then(() => setIsPaused(false))
        .catch(() => {});
    } else {
      video.pause();
      setIsPaused(true);
    }
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  return (
    <section
      id="interactive-showcase"
      className={`border-b py-16 sm:py-20 transition-colors duration-200 ${
        isDark
          ? 'border-white/[0.08] bg-[#0B0C0E]'
          : 'border-zinc-200/80 bg-white'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Platform Walkthrough
            </div>
            <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
              Inside Cortex Cloud IDE, Classroom &amp; Kiosk Mode
            </h2>
          </div>
          <p className="max-w-md text-[13px] text-zinc-600 dark:text-zinc-400">
            Watch live multi-language execution, collaborative lab instruction, and automated
            grading in one continuous workflow.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-[#0F1117] shadow-lg shadow-zinc-900/[0.05] dark:border-white/[0.1] dark:shadow-black/50">
          {/* Clean Browser Window Bar */}
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#16181F] px-4 py-2.5">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
            </div>
            <span className="font-mono text-[11px] text-zinc-400">
              cortex-platform-walkthrough.mp4
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPaused ? 'Play walkthrough video' : 'Pause walkthrough video'}
                className="inline-flex h-6 items-center gap-1 rounded border border-white/[0.1] bg-white/[0.05] px-2 font-mono text-[10.5px] text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                {isPaused ? (
                  <>
                    <Play className="h-3 w-3" />
                    <span>Play</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" />
                    <span>Pause</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/[0.1] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="relative aspect-video w-full bg-black">
            <video
              ref={videoRef}
              src="/videos/finalcortex.mp4"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onClick={handleTogglePlay}
              className="h-full w-full object-cover cursor-pointer"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
