import { getRuntimeVar } from '@/lib/env';

const MAX_ENTRIES = 5000;
const REQUEST_TIMEOUT_MS = 2500;

interface CacheEntry {
  value: string;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry>();

function getRedisCredentials(): { url: string; token: string } | null {
  const rawUrl = (getRuntimeVar('UPSTASH_REDIS_REST_URL') || '').trim();
  const token = (getRuntimeVar('UPSTASH_REDIS_REST_TOKEN') || '').trim();
  if (!rawUrl || !token) return null;
  return { url: rawUrl.replace(/\/+$/, ''), token };
}

function evictIfNeeded(): void {
  if (memoryCache.size <= MAX_ENTRIES) return;
  const now = Date.now();
  memoryCache.forEach((entry, key) => {
    if (entry.expiresAt <= now) {
      memoryCache.delete(key);
    }
  });
  if (memoryCache.size <= MAX_ENTRIES) return;
  let oldestKey: string | null = null;
  let oldestExpiresAt = Infinity;
  memoryCache.forEach((entry, key) => {
    if (entry.expiresAt < oldestExpiresAt) {
      oldestKey = key;
      oldestExpiresAt = entry.expiresAt;
    }
  });
  if (oldestKey) {
    memoryCache.delete(oldestKey);
  }
}

export function isRedisConfigured(): boolean {
  return getRedisCredentials() !== null;
}

export async function getCacheValue(key: string): Promise<string | null> {
  const creds = getRedisCredentials();
  if (creds) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${creds.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${creds.token}` },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { result?: string | null };
        if (typeof data.result === 'string') {
          return data.result;
        }
        return null;
      }
    } catch (err: unknown) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        console.warn('[Redis] GET failed, falling back to memory cache:', err);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  const entry = memoryCache.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value;
  }
  if (entry) {
    memoryCache.delete(key);
  }
  return null;
}

export async function setCacheValue(
  key: string,
  value: string,
  ttlSeconds: number
): Promise<void> {
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  memoryCache.set(key, { value, expiresAt: Date.now() + safeTtl * 1000 });
  evictIfNeeded();

  const creds = getRedisCredentials();
  if (!creds) return;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    await fetch(
      `${creds.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(value)}/EX/${safeTtl}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${creds.token}` },
        signal: controller.signal,
      }
    );
  } catch (err: unknown) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      console.warn('[Redis] SET failed:', err);
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function deleteCacheValue(key: string): Promise<void> {
  memoryCache.delete(key);

  const creds = getRedisCredentials();
  if (!creds) return;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    await fetch(`${creds.url}/del/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.token}` },
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      console.warn('[Redis] DEL failed:', err);
    }
  } finally {
    clearTimeout(timeoutId);
  }
}
