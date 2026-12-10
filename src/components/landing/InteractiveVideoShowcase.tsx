'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MonitorPlay, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { ArcordRevealBlock, ArcordSplitHeading } from './ArcordPrimitives';

export const InteractiveVideoShowcase: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            video
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          } else {
            video.pause();
            setIsPlaying(false);
          }
        });
      },
      { threshold: 0.35 }
    );

    observer.observe(container);
    return () => {
      observer.unobserve(container);
      observer.disconnect();
    };
  }, []);

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleToggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  return (
    <section
      id="demo-video"
      aria-label="Platform Walkthrough Video"
      className="text-[#0B0B0B] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#6F6A64]">
              <MonitorPlay className="h-4 w-4 text-[#0B0B0B]" aria-hidden="true" />
              <span>Walkthrough Recording</span>
            </span>
            <ArcordSplitHeading
              as="h2"
              lines={['One workflow from editor', 'to gradebook.']}
              className="arcord-display-m text-[#0B0B0B]"
            />
          </div>

          <ArcordRevealBlock delayMs={90}>
            <p className="arcord-body max-w-md text-[#45413C]">
              Watch multi-language compilation, synchronous classroom broadcasts, and exam proctoring
              operating cleanly inside a single browser tab.
            </p>
          </ArcordRevealBlock>
        </div>

        <div
          ref={containerRef}
          className="relative overflow-hidden rounded-[22px] border border-[#0B0B0B]/15 bg-[#121010] shadow-[0_32px_70px_-20px_rgba(11,11,11,0.22)]"
        >
          <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] bg-[#1C1916] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#6F6A64]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#6F6A64]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#8BC79A]" />
              <span className="ml-2 font-mono text-[11.5px] text-[#A49F98]">
                cortex.platform / walkthrough-session.mp4
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause walkthrough video' : 'Play walkthrough video'}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[rgba(244,242,238,0.2)] bg-[#121010] px-3 text-[12px] font-medium text-[#F4F2EE] hover:bg-[#2B2622] transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute walkthrough video' : 'Mute walkthrough video'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(244,242,238,0.2)] bg-[#121010] text-[#F4F2EE] hover:bg-[#2B2622] transition-colors cursor-pointer"
              >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="relative aspect-[16/9] w-full bg-[#0B0B0B]">
            <video
              ref={videoRef}
              src="/videos/finalcortex.mp4"
              poster="/screenshots/ide-workspace.png"
              muted={isMuted}
              loop
              playsInline
              preload="metadata"
              onClick={handleTogglePlay}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              className="h-full w-full cursor-pointer object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
