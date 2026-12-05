'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  getCachedPrivateDataSnapshot,
  loadUserSessionAndPrivateData,
  patchUserPrivateData,
} from '@/lib/auth/user-private-store';

export type PracticeStatus = 'solved' | 'attempted';
export type PracticeProgressMap = Record<string, PracticeStatus | undefined>;

const STORAGE_KEY = 'cortex_practice_progress_v1';

export function usePracticeProgress() {
  const [progressMap, setProgressMap] = useState<PracticeProgressMap>({});

  // Hydrate from D1 for signed-in users, falling back to localStorage only for guests
  useEffect(() => {
    let active = true;

    const hydrate = async (forceRefresh = false) => {
      const snapshot = await loadUserSessionAndPrivateData(forceRefresh);
      if (!active) return;

      if (snapshot.authenticated && snapshot.data) {
        const nextMap: PracticeProgressMap = {
          ...(snapshot.data.practiceState?.progressMap || {}),
        };
        try {
          const dashRes = await fetch('/api/v1/auth/me/dashboard', { credentials: 'include' });
          if (dashRes.ok) {
            const dashData = await dashRes.json();
            const solvedIds: string[] = Array.isArray(dashData?.stats?.solvedChallengeIds)
              ? dashData.stats.solvedChallengeIds
              : [];
            for (const id of solvedIds) {
              nextMap[id] = 'solved';
            }
          }
        } catch {}
        if (active) setProgressMap(nextMap);
        return;
      }

      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              setProgressMap(parsed);
              return;
            }
          }
        } catch {}
      }
      setProgressMap({});
    };

    void hydrate();

    const onAuthChanged = () => {
      void hydrate(true);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('cortex-auth-changed', onAuthChanged);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('cortex-auth-changed', onAuthChanged);
      }
    };
  }, []);

  const persist = useCallback((next: PracticeProgressMap) => {
    if (getCachedPrivateDataSnapshot()?.authenticated) {
      const compact: Record<string, PracticeStatus> = {};
      for (const [k, v] of Object.entries(next)) {
        if (v === 'solved' || v === 'attempted') compact[k] = v;
      }
      void patchUserPrivateData({ practiceState: { progressMap: compact } });
      return;
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
    }
  }, []);

  const markAttempted = useCallback(
    (challengeId: string) => {
      setProgressMap((prev) => {
        if (prev[challengeId] === 'solved' || prev[challengeId] === 'attempted') {
          return prev;
        }
        const next: PracticeProgressMap = { ...prev, [challengeId]: 'attempted' };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const markSolved = useCallback(
    (challengeId: string) => {
      setProgressMap((prev) => {
        if (prev[challengeId] === 'solved') {
          return prev;
        }
        const next: PracticeProgressMap = { ...prev, [challengeId]: 'solved' };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const getStatus = useCallback(
    (challengeId: string): 'solved' | 'attempted' | 'unsolved' => {
      return progressMap[challengeId] || 'unsolved';
    },
    [progressMap]
  );

  return {
    progressMap,
    markAttempted,
    markSolved,
    getStatus,
  };
}
