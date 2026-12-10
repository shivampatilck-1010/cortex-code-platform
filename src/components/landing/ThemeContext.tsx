'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

type ThemeMode = 'dark' | 'light';

const LANDING_THEME_STORAGE_KEY = 'cortex-landing-theme';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {},
});

function applyLandingDocumentTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', mode);
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    let initial: ThemeMode = 'light';
    try {
      const stored = window.localStorage.getItem(LANDING_THEME_STORAGE_KEY);
      if (stored === 'dark' || stored === 'light') {
        initial = stored;
      }
    } catch {
      initial = 'light';
    }
    setThemeState(initial);
    applyLandingDocumentTheme(initial);

    const onStorage = (e: StorageEvent) => {
      if (e.key !== LANDING_THEME_STORAGE_KEY) return;
      const next: ThemeMode = e.newValue === 'dark' ? 'dark' : 'light';
      setThemeState(next);
      applyLandingDocumentTheme(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    try {
      window.localStorage.setItem(LANDING_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
    applyLandingDocumentTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(LANDING_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
      applyLandingDocumentTheme(next);
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
