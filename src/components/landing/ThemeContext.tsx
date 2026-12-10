'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { arcordAudio } from './ArcordAudioEngine';

export type LandingSurfaceTone =
  | 'sand'
  | 'espresso'
  | 'greige'
  | 'teal'
  | 'paper'
  | 'stone'
  | 'night';

const DEFAULT_CHORD_NOTES = [329.63, 261.63, 220.0, 164.81, 130.81];

interface LandingThemeContextValue {
  isDark: boolean;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  playChordNote: (index?: number, velocity?: number, pluckRatio?: number, pan?: number) => void;
  playChordStrum: (direction?: 1 | -1, velocity?: number, spread?: number) => void;
  toggleTheme: () => void;
}

const LandingThemeContext = createContext<LandingThemeContextValue>({
  isDark: false,
  soundEnabled: false,
  setSoundEnabled: () => {},
  toggleSound: () => {},
  playChordNote: () => {},
  playChordStrum: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [soundEnabled, setSoundEnabled] = useState(false);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        arcordAudio.warmup();
        arcordAudio.playChordStrum(1, 0.58, 1);
      }
      return next;
    });
  }, []);

  const playChordNote = useCallback(
    (index = 0, velocity = 0.58, pluckRatio = 0.5, pan = 0) => {
      if (!soundEnabled) return;
      const baseFreq = DEFAULT_CHORD_NOTES[Math.abs(index) % DEFAULT_CHORD_NOTES.length];
      const pitchedFreq = arcordAudio.snapToScale(baseFreq, pluckRatio);
      arcordAudio.playPluck(pitchedFreq, velocity, 0, pan, pluckRatio);
    },
    [soundEnabled]
  );

  const playChordStrum = useCallback(
    (direction: 1 | -1 = 1, velocity = 0.5, spread = 1) => {
      if (!soundEnabled) return;
      arcordAudio.playChordStrum(direction, velocity, spread);
    },
    [soundEnabled]
  );

  const toggleTheme = useCallback(() => {}, []);

  return (
    <LandingThemeContext.Provider
      value={{
        isDark: false,
        soundEnabled,
        setSoundEnabled,
        toggleSound,
        playChordNote,
        playChordStrum,
        toggleTheme,
      }}
    >
      {children}
    </LandingThemeContext.Provider>
  );
};

export const useTheme = () => useContext(LandingThemeContext);
