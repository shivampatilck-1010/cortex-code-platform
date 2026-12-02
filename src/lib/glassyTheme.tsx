'use client';

import React from 'react';
import { flushSync } from 'react-dom';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

let activeTransition: ViewTransitionLike | null = null;
let activeRevealAnim: Animation | null = null;
let snapCleanupTimer: number | null = null;

/**
 * Retained as a zero-overhead component for layout compatibility;
 * avoids mounting permanent full-viewport backdrop-filter compositor layers.
 */
export function ThemeGlassOverlay() {
  return null;
}

function clearSnapClassSoon(root: HTMLElement, delayMs: number) {
  if (snapCleanupTimer) {
    window.clearTimeout(snapCleanupTimer);
  }
  snapCleanupTimer = window.setTimeout(() => {
    root.classList.remove('cortex-theme-snap');
    snapCleanupTimer = null;
  }, delayMs);
}

export function toggleGlassyTheme(
  eventOrOrigin:
    | React.MouseEvent<HTMLElement>
    | { x: number; y: number }
    | null,
  onSyncThemeState?: (isDark: boolean) => void
) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  const toDark = !root.classList.contains('dark');
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let x = window.innerWidth - 36;
  let y = 31;

  if (eventOrOrigin && 'currentTarget' in eventOrOrigin && eventOrOrigin.currentTarget) {
    const btn = eventOrOrigin.currentTarget;
    if (typeof btn.getBoundingClientRect === 'function') {
      const rect = btn.getBoundingClientRect();
      x = Math.round(rect.left + rect.width / 2);
      y = Math.round(rect.top + rect.height / 2);
      btn.classList.remove('is-morphing');
      window.requestAnimationFrame(() => {
        btn.classList.add('is-morphing');
      });
      window.setTimeout(() => btn.classList.remove('is-morphing'), 300);
    }
  } else if (
    eventOrOrigin &&
    'x' in eventOrOrigin &&
    typeof eventOrOrigin.x === 'number' &&
    typeof eventOrOrigin.y === 'number'
  ) {
    x = Math.round(eventOrOrigin.x);
    y = Math.round(eventOrOrigin.y);
  }

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const persistThemeStorage = () => {
    const val = toDark ? 'dark' : 'light';
    try {
      window.localStorage.setItem('cortex_theme', val);
      window.localStorage.setItem('cortex_ide_theme', val);
    } catch {}
  };

  const applyFlip = () => {
    root.classList.toggle('dark', toDark);
    persistThemeStorage();
    if (onSyncThemeState) {
      flushSync(() => {
        onSyncThemeState(toDark);
      });
    }
  };

  // Cancel any in-flight reveal cleanly on rapid repeat clicks
  if (activeRevealAnim) {
    try {
      activeRevealAnim.cancel();
    } catch {}
    activeRevealAnim = null;
  }
  if (activeTransition?.skipTransition) {
    try {
      activeTransition.skipTransition();
    } catch {}
    activeTransition = null;
  }

  if (prefersReduced || document.visibilityState === 'hidden') {
    root.classList.add('cortex-theme-snap');
    applyFlip();
    root.classList.remove('cortex-theme-snap');
    return;
  }

  persistThemeStorage();

  const startVT = (
    document as unknown as {
      startViewTransition?: (cb: () => void) => ViewTransitionLike;
    }
  ).startViewTransition;

  if (typeof startVT === 'function') {
    try {
      // Suppress per-element CSS color transitions during snapshot capture to prevent mid-frame flicker
      root.classList.add('cortex-theme-snap');
      const transition = startVT.call(document, () => applyFlip());
      activeTransition = transition;
      clearSnapClassSoon(root, 400);

      transition.ready
        .then(() => {
          const anim = document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${Math.ceil(maxRadius)}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 280,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
              pseudoElement: '::view-transition-new(root)',
            }
          );
          activeRevealAnim = anim;
        })
        .catch(() => {
          root.classList.remove('cortex-theme-snap');
        });

      transition.finished
        .then(() => {
          if (activeTransition === transition) activeTransition = null;
          activeRevealAnim = null;
          root.classList.remove('cortex-theme-snap');
        })
        .catch(() => {
          if (activeTransition === transition) activeTransition = null;
          activeRevealAnim = null;
          root.classList.remove('cortex-theme-snap');
        });
      return;
    } catch {
      root.classList.remove('cortex-theme-snap');
    }
  }

  // Fallback for browsers without View Transitions: clean crisp snap without full-DOM transition stalls
  root.classList.add('cortex-theme-snap');
  applyFlip();
  window.requestAnimationFrame(() => {
    root.classList.remove('cortex-theme-snap');
  });
}
