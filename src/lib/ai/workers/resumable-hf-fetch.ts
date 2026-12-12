/**
 * Resumable Hugging Face weight fetcher using IndexedDB chunk persistence
 * and HTTP Range requests (`206 Partial Content`) so cancelled or dropped
 * model downloads resume from the last saved byte instead of restarting at 0%.
 */

const RESUME_DB_NAME = 'cortex_hf_resume_v1';
const RESUME_STORE_NAME = 'chunks';
const FLUSH_INTERVAL_BYTES = 1024 * 1024; // Flush partial chunks every 1 MB
const WEIGHT_URL_RE = /\.(?:onnx|onnx_data|bin|safetensors)(?:\?|$)/i;

interface ResumeRecord {
  url: string;
  chunks: Uint8Array[];
  totalBytes: number | null;
  etag: string | null;
  contentType: string;
}

function openResumeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(RESUME_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RESUME_STORE_NAME)) {
        db.createObjectStore(RESUME_STORE_NAME, { keyPath: 'url' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open resume DB'));
  });
}

function getResumeRecord(db: IDBDatabase, url: string): Promise<ResumeRecord | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([RESUME_STORE_NAME], 'readonly');
    const store = tx.objectStore(RESUME_STORE_NAME);
    const req = store.get(url);
    req.onsuccess = () => resolve((req.result as ResumeRecord | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read resume record'));
  });
}

function putResumeRecord(db: IDBDatabase, record: ResumeRecord): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([RESUME_STORE_NAME], 'readwrite');
    const store = tx.objectStore(RESUME_STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to write resume record'));
  });
}

function deleteResumeRecord(db: IDBDatabase, url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([RESUME_STORE_NAME], 'readwrite');
    const store = tx.objectStore(RESUME_STORE_NAME);
    const req = store.delete(url);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete resume record'));
  });
}

export async function hasResumableModelCache(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  let db: IDBDatabase | null = null;
  try {
    db = await openResumeDb();
    return await new Promise<boolean>((resolve) => {
      if (!db) return resolve(false);
      const tx = db.transaction([RESUME_STORE_NAME], 'readonly');
      const store = tx.objectStore(RESUME_STORE_NAME);
      const req = store.count();
      req.onsuccess = () => resolve((req.result || 0) > 0);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

export function isResumableWeightUrl(url: string, init?: RequestInit): boolean {
  if (typeof indexedDB === 'undefined') return false;
  const method = (init?.method || 'GET').toUpperCase();
  if (method !== 'GET') return false;
  return WEIGHT_URL_RE.test(url);
}

export async function resumableHfFetch(
  input: RequestInfo | URL,
  baseFetch: typeof fetch,
  init?: RequestInit,
  signal?: AbortSignal
): Promise<Response> {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url;

  const mergedInit: RequestInit = {
    ...init,
    referrerPolicy: 'no-referrer',
    ...(signal && !init?.signal ? { signal } : {}),
  };

  if (!isResumableWeightUrl(url, mergedInit)) {
    return baseFetch(input, mergedInit);
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openResumeDb();
  } catch {
    return baseFetch(input, mergedInit);
  }

  let existing: ResumeRecord | null = null;
  try {
    existing = await getResumeRecord(db, url);
  } catch {
    existing = null;
  }

  let chunks: Uint8Array[] = existing?.chunks ? [...existing.chunks] : [];
  let downloadedBytes = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  let totalBytes: number | null = existing?.totalBytes ?? null;
  let etag: string | null = existing?.etag ?? null;
  let contentType = existing?.contentType || 'application/octet-stream';

  const headers = new Headers(mergedInit.headers);
  const usedRange = downloadedBytes > 0 && !headers.has('Range');
  if (usedRange) {
    headers.set('Range', `bytes=${downloadedBytes}-`);
  }

  let response: Response;
  try {
    response = await baseFetch(url, {
      ...mergedInit,
      headers,
    });
    if (usedRange && response.status >= 400 && response.status !== 416) {
      await deleteResumeRecord(db, url).catch(() => {});
      chunks = [];
      downloadedBytes = 0;
      response = await baseFetch(url, mergedInit);
    }
  } catch (err) {
    if (usedRange && !signal?.aborted) {
      await deleteResumeRecord(db, url).catch(() => {});
      chunks = [];
      downloadedBytes = 0;
      response = await baseFetch(url, mergedInit);
    } else {
      db.close();
      throw err;
    }
  }

  // If server already had full file or Range wasn't supported, reset chunks on 200
  if (response.status === 200) {
    chunks = [];
    downloadedBytes = 0;
    const lenHeader = response.headers.get('Content-Length');
    totalBytes = lenHeader ? parseInt(lenHeader, 10) || null : null;
    etag = response.headers.get('ETag');
    contentType = response.headers.get('Content-Type') || contentType;
  } else if (response.status === 206) {
    const cr = response.headers.get('Content-Range');
    if (cr) {
      const match = cr.match(/\/(\d+)\s*$/);
      if (match) totalBytes = parseInt(match[1], 10) || totalBytes;
    }
    etag = response.headers.get('ETag') || etag;
    contentType = response.headers.get('Content-Type') || contentType;
  } else if (response.status === 416 && totalBytes !== null && downloadedBytes >= totalBytes && chunks.length > 0) {
    // Already downloaded all bytes
    const outHeaders = new Headers(response.headers);
    outHeaders.set('Content-Type', contentType);
    outHeaders.set('Content-Length', String(downloadedBytes));
    await deleteResumeRecord(db, url).catch(() => {});
    db.close();
    const blobParts: BlobPart[] = chunks.map((c) => new Uint8Array(c).buffer);
    return new Response(new Blob(blobParts, { type: contentType }), {
      status: 200,
      headers: outHeaders,
    });
  } else {
    db.close();
    return response;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    db.close();
    return response;
  }

  let bytesSinceFlush = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        chunks.push(value);
        downloadedBytes += value.byteLength;
        bytesSinceFlush += value.byteLength;

        if (bytesSinceFlush >= FLUSH_INTERVAL_BYTES) {
          bytesSinceFlush = 0;
          await putResumeRecord(db, {
            url,
            chunks,
            totalBytes,
            etag,
            contentType,
          }).catch(() => {});
        }
      }
    }
  } catch (err) {
    // Preserve partial progress on abort or network interruption
    if (downloadedBytes > 0) {
      await putResumeRecord(db, {
        url,
        chunks,
        totalBytes,
        etag,
        contentType,
      }).catch(() => {});
    }
    db.close();
    throw err;
  }

  await deleteResumeRecord(db, url).catch(() => {});
  db.close();

  const outHeaders = new Headers(response.headers);
  outHeaders.delete('Content-Range');
  outHeaders.set('Content-Type', contentType);
  outHeaders.set('Content-Length', String(downloadedBytes));

  const blobParts: BlobPart[] = chunks.map((c) => new Uint8Array(c).buffer);
  return new Response(new Blob(blobParts, { type: contentType }), {
    status: 200,
    statusText: 'OK',
    headers: outHeaders,
  });
}
