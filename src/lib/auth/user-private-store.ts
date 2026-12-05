'use client';

import type {
  UserClassroomStateData,
  UserIdeStateData,
  UserLearnStateData,
  UserPracticeStateData,
  UserPreferencesData,
  UserPrivateDataPayload,
} from './private-data';

export interface AuthenticatedSessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  cortexId?: string;
  avatar?: string;
  professionalEmail?: string;
}

export interface SessionPrivateDataSnapshot {
  authenticated: boolean;
  user: AuthenticatedSessionUser | null;
  data: UserPrivateDataPayload | null;
}

const STATIC_LOCAL_PRIVATE_KEYS = [
  'cortex_user',
  'cortex_user_profile',
  'cortex_session_id',
  'cortex_token',
  'cortex_gemini_api_key',
  'cortex_practice_submissions_v1',
  'cortex_practice_progress_v1',
  'cortex_practice_font_size',
  'cortex_practice_tab_size',
  'cortex_file_language_overrides',
  'cortex_ide_minimap',
  'cortex_memory_limit',
  'cortex_process_timeout',
  'cortex_inline_suggestions',
];

const PREFIX_LOCAL_PRIVATE_KEYS = ['cortex_learn_lab_code_', 'cortex_chat_read_'];

export const PRIVATE_DATA_UPDATED_EVENT = 'cortex:private-data-updated';

let cachedSnapshot: SessionPrivateDataSnapshot | null = null;
let inFlightPromise: Promise<SessionPrivateDataSnapshot> | null = null;

/**
 * Purges auth tokens, profile caches, and user private data from localStorage
 * so sensitive account data is maintained purely in D1 and never stored locally.
 */
export function clearAllLocalUserStorage(): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    for (const key of STATIC_LOCAL_PRIVATE_KEYS) {
      window.localStorage.removeItem(key);
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && PREFIX_LOCAL_PRIVATE_KEYS.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage quota or disabled localStorage errors
  }
}

export function resetCachedPrivateData(): void {
  cachedSnapshot = null;
  inFlightPromise = null;
}

export function getCachedPrivateDataSnapshot(): SessionPrivateDataSnapshot | null {
  return cachedSnapshot;
}

/**
 * Fetches the authenticated user's session and cloud-stored private data from D1.
 */
export async function loadUserSessionAndPrivateData(
  forceRefresh = false
): Promise<SessionPrivateDataSnapshot> {
  if (!forceRefresh && cachedSnapshot) {
    return cachedSnapshot;
  }
  if (!forceRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async (): Promise<SessionPrivateDataSnapshot> => {
    try {
      const res = await fetch('/api/v1/auth/me/private-data', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        const guestSnapshot: SessionPrivateDataSnapshot = {
          authenticated: false,
          user: null,
          data: null,
        };
        cachedSnapshot = guestSnapshot;
        return guestSnapshot;
      }
      const payload = (await res.json()) as {
        user?: AuthenticatedSessionUser;
        data?: UserPrivateDataPayload;
      };
      if (!payload?.user?.id || !payload?.data) {
        const guestSnapshot: SessionPrivateDataSnapshot = {
          authenticated: false,
          user: null,
          data: null,
        };
        cachedSnapshot = guestSnapshot;
        return guestSnapshot;
      }

      // Logged-in user: keep private data purely in D1 and remove any stale local cache
      clearAllLocalUserStorage();

      const authSnapshot: SessionPrivateDataSnapshot = {
        authenticated: true,
        user: payload.user,
        data: payload.data,
      };
      cachedSnapshot = authSnapshot;
      return authSnapshot;
    } catch {
      const fallback: SessionPrivateDataSnapshot = {
        authenticated: false,
        user: null,
        data: null,
      };
      cachedSnapshot = fallback;
      return fallback;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

export interface PrivateDataPatchInput {
  preferences?: Partial<UserPreferencesData>;
  ideState?: Partial<UserIdeStateData>;
  practiceState?: Partial<UserPracticeStateData>;
  learnState?: Partial<UserLearnStateData>;
  classroomState?: Partial<UserClassroomStateData>;
  geminiApiKey?: string;
}

/**
 * Persists partial updates to the authenticated user's D1 private store.
 */
export async function patchUserPrivateData(
  patch: PrivateDataPatchInput
): Promise<UserPrivateDataPayload | null> {
  try {
    const res = await fetch('/api/v1/auth/me/private-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: UserPrivateDataPayload };
    if (json?.data && cachedSnapshot?.authenticated) {
      cachedSnapshot = {
        ...cachedSnapshot,
        data: json.data,
      };
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(PRIVATE_DATA_UPDATED_EVENT, { detail: json.data })
        );
      }
      return json.data;
    }
  } catch {
    // Ignore transient network failures
  }
  return null;
}
