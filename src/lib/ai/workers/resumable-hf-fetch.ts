/**
 * Streaming O(N) resumable Hugging Face weight fetcher using IndexedDB append-only
 * chunk parts and HTTP Range requests (`206 Partial Content`).
 *
 * Returns a streaming `Response` immediately so `@huggingface/transformers` receives
 * real-time byte progress and avoids holding multi-hundred-MB weights twice in RAM.
 */

const RESUME_DB_NAME = 'cortex_hf_resume_v2';
const LEGACY_DB_NAME = 'cortex_hf_resume_v1';
const META_STORE = 'meta';
const PARTS_STORE = 'parts';
const FLUSH_INTERVAL_BYTES = 4 * 1024 * 1024; // Append a single 4 MB part per flush (O(N) total I/O)
const WEIGHT_URL_RE = /\.(?:onnx|onnx_data|bin|safetensors)(?:\?|$)/i;

interface ResumeMeta {
  url: string;
  downloadedBytes: number;
  totalBytes: number | null;
  etag: string | null;
  contentType: string;
  nextSeq: number;
}

interface ResumePart {
  key: string;
  url: string;
  seq: number;
  data: Uint8Array;
}

function openResumeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      // Best-effort cleanup of legacy v1 single-blob DB
      if (typeof indexedDB.deleteDatabase === 'function') {
        indexedDB.deleteDatabase(LEGACY_DB_NAME);
      }
    } catch {
      // Ignore cleanup errors
    }

    const request = indexedDB.open(RESUME_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'url' });
      }
      if (!db.objectStoreNames.contains(PARTS_STORE)) {
        const parts = db.createObjectStore(PARTS_STORE, { keyPath: 'key' });
        parts.createIndex('by_url', 'url', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open resume DB'));
  });
}

function getResumeMeta(db: IDBDatabase, url: string): Promise<ResumeMeta | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE], 'readonly');
    const req = tx.objectStore(META_STORE).get(url);
    req.onsuccess = () => resolve((req.result as ResumeMeta | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read resume meta'));
  });
}

function getPartsForUrl(db: IDBDatabase, url: string): Promise<ResumePart[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([PARTS_STORE], 'readonly');
    const index = tx.objectStore(PARTS_STORE).index('by_url');
    const req = index.getAll(IDBKeyRange.only(url));
    req.onsuccess = () => {
      const rows = (req.result as ResumePart[] | undefined) ?? [];
      rows.sort((a, b) => a.seq - b.seq);
      resolve(rows);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read resume parts'));
  });
}

function appendPartAndUpdateMeta(
  db: IDBDatabase,
  part: ResumePart,
  meta: ResumeMeta
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([PARTS_STORE, META_STORE], 'readwrite');
    tx.objectStore(PARTS_STORE).put(part);
    tx.objectStore(META_STORE).put(meta);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to persist resume part'));
  });
}

function deleteResumeForUrl(db: IDBDatabase, url: string): Promise<void> {
  return new Promise((resolve) => {
    const tx = db.transaction([PARTS_STORE, META_STORE], 'readwrite');
    tx.objectStore(META_STORE).delete(url);
    const index = tx.objectStore(PARTS_STORE).index('by_url');
    const cursorReq = index.openKeyCursor(IDBKeyRange.only(url));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        tx.objectStore(PARTS_STORE).delete(cursor.primaryKey);
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

function mergePendingChunks(chunks: Uint8Array[], totalLen: number): Uint8Array {
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}

export async function hasResumableModelCache(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  let db: IDBDatabase | null = null;
  try {
    db = await openResumeDb();
    return await new Promise<boolean>((resolve) => {
      if (!db) return resolve(false);
      const tx = db.transaction([META_STORE], 'readonly');
      const req = tx.objectStore(META_STORE).count();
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

  let meta: ResumeMeta | null = null;
  try {
    meta = await getResumeMeta(db, url);
  } catch {
    meta = null;
  }

  const headers = new Headers(mergedInit.headers);
  const usedRange = Boolean(meta && meta.downloadedBytes > 0 && !headers.has('Range'));
  if (usedRange && meta) {
    headers.set('Range', `bytes=${meta.downloadedBytes}-`);
  }

  let response: Response;
  try {
    response = await baseFetch(url, {
      ...mergedInit,
      headers,
    });
    if (usedRange && response.status >= 400 && response.status !== 416) {
      await deleteResumeForUrl(db, url);
      meta = null;
      response = await baseFetch(url, mergedInit);
    }
  } catch (err) {
    if (usedRange && !signal?.aborted) {
      await deleteResumeForUrl(db, url);
      meta = null;
      response = await baseFetch(url, mergedInit);
    } else {
      db.close();
      throw err;
    }
  }

  let totalBytes: number | null = meta?.totalBytes ?? null;
  let etag: string | null = meta?.etag ?? null;
  let contentType = meta?.contentType || 'application/octet-stream';
  let downloadedBytes = meta?.downloadedBytes ?? 0;
  let nextSeq = meta?.nextSeq ?? 0;

  if (response.status === 200) {
    if (meta) {
      await deleteResumeForUrl(db, url);
    }
    downloadedBytes = 0;
    nextSeq = 0;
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
  } else if (
    response.status === 416 &&
    meta &&
    meta.totalBytes !== null &&
    meta.downloadedBytes >= meta.totalBytes
  ) {
    const savedParts = await getPartsForUrl(db, url).catch(() => []);
    await deleteResumeForUrl(db, url);
    db.close();
    const outHeaders = new Headers(response.headers);
    outHeaders.set('Content-Type', contentType);
    outHeaders.set('Content-Length', String(meta.downloadedBytes));
    const blobParts: BlobPart[] = savedParts.map((p) => new Uint8Array(p.data).buffer);
    return new Response(new Blob(blobParts, { type: contentType }), {
      status: 200,
      statusText: 'OK',
      headers: outHeaders,
    });
  } else {
    db.close();
    return response;
  }

  if (!response.body) {
    db.close();
    return response;
  }

  const outHeaders = new Headers(response.headers);
  outHeaders.delete('Content-Range');
  outHeaders.set('Content-Type', contentType);
  if (totalBytes !== null) {
    outHeaders.set('Content-Length', String(totalBytes));
  }

  const isPartial = response.status === 206;
  const reader = response.body.getReader();
  const activeDb = db;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let pendingChunks: Uint8Array[] = [];
      let pendingBytes = 0;

      try {
        if (isPartial && nextSeq > 0) {
          const savedParts = await getPartsForUrl(activeDb, url);
          for (const part of savedParts) {
            controller.enqueue(part.data);
          }
        }

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            controller.enqueue(value);
            pendingChunks.push(value);
            pendingBytes += value.byteLength;
            downloadedBytes += value.byteLength;

            if (pendingBytes >= FLUSH_INTERVAL_BYTES) {
              const merged = mergePendingChunks(pendingChunks, pendingBytes);
              const seq = nextSeq++;
              pendingChunks = [];
              pendingBytes = 0;
              await appendPartAndUpdateMeta(
                activeDb,
                { key: `${url}#${seq}`, url, seq, data: merged },
                { url, downloadedBytes, totalBytes, etag, contentType, nextSeq }
              ).catch(() => {});
            }
          }
        }

        await deleteResumeForUrl(activeDb, url);
        activeDb.close();
        controller.close();
      } catch (err) {
        if (pendingBytes > 0) {
          const merged = mergePendingChunks(pendingChunks, pendingBytes);
          const seq = nextSeq++;
          await appendPartAndUpdateMeta(
            activeDb,
            { key: `${url}#${seq}`, url, seq, data: merged },
            { url, downloadedBytes, totalBytes, etag, contentType, nextSeq }
          ).catch(() => {});
        }
        activeDb.close();
        controller.error(err);
      }
    },
    async cancel() {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancel errors
      }
      activeDb.close();
    },
  });

  return new Response(stream, {
    status: 200,
    statusText: 'OK',
    headers: outHeaders,
  });
}
