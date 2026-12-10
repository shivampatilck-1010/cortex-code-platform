'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';

export type LandingSurfaceTone = 'sand' | 'espresso' | 'greige' | 'teal' | 'paper' | 'stone' | 'night';

interface LandingThemeContextValue {
  isDark: boolean;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  playChordNote: (index?: number) => void;
  toggleTheme: () => void;
}

const AMINOR_FREQUENCIES = [329.63, 261.63, 220.0, 164.81, 130.81];

const LandingThemeContext = createContext<LandingThemeContextValue>({
  isDark: false,
  soundEnabled: false,
  setSoundEnabled: () => {},
  toggleSound: () => {},
  playChordNote: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [soundEnabled, setSoundEnabled] = useState(false);

  const playTone = useCallback((freq: number, gainPeak = 0.045) => {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const win = window as unknown as { __cortexArcordAudioCtx?: AudioContext };
      if (!win.__cortexArcordAudioCtx) {
        win.__cortexArcordAudioCtx = new AudioCtx();
      }
      const ctx = win.__cortexArcordAudioCtx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.76);
    } catch {
      // Ignore browser audio autoplay restrictions cleanly
    }
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playTone(AMINOR_FREQUENCIES[0], 0.04);
      }
      return next;
    });
  }, [playTone]);

  const playChordNote = useCallback(
    (index = 0) => {
      if (!soundEnabled) return;
      const freq = AMINOR_FREQUENCIES[Math.abs(index) % AMINOR_FREQUENCIES.length];
      playTone(freq);
    },
    [soundEnabled, playTone]
  );

  // Kept for interface compatibility; Arcord `/` uses deterministic scroll choreography.
  const toggleTheme = useCallback(() => {}, []);

  return (
    <LandingThemeContext.Provider
      value={{
        isDark: false,
        soundEnabled,
        setSoundEnabled,
        toggleSound,
        playChordNote,
        toggleTheme,
      }}
    >
      {children}
    </LandingThemeContext.Provider>
  );
};

export const useTheme = () => useContext(LandingThemeContext);
