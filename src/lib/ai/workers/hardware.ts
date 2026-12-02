/**
 * Shared hardware detection & download progress normalization for Transformers.js Web Workers.
 */

export type InferenceDevice = 'webgpu' | 'wasm';
export type InferenceDtype = 'q4' | 'q4f16';

export interface InferenceBackendConfig {
  device: InferenceDevice;
  dtype: InferenceDtype;
}

export const DEFAULT_ORT_WEB_VERSION = '1.31.0-dev.20260914-8d85527a0';

export interface OnnxWasmEnvLike {
  fetch?: typeof fetch;
  backends?: {
    onnx?: {
      versions?: {
        web?: string;
      };
      wasm?: {
        wasmPaths?: unknown;
        proxy?: boolean;
      };
    };
  };
}

const HF_HOST_RE = /(?:^|\.)(?:huggingface\.co|hf\.co)$/i;
const WRAPPED_HF_FETCH = Symbol.for('cortex.hfNoReferrerFetch');

export function isHuggingFaceUrl(input: RequestInfo | URL): boolean {
  try {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (!rawUrl || !/^https?:/i.test(rawUrl)) return false;
    const { hostname } = new URL(rawUrl);
    return HF_HOST_RE.test(hostname);
  } catch {
    return false;
  }
}

export function createNoReferrerHfFetch(baseFetch: typeof fetch): typeof fetch {
  if ((baseFetch as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH]) {
    return baseFetch;
  }
  const wrapped: typeof fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (isHuggingFaceUrl(input)) {
      if (typeof Request !== 'undefined' && input instanceof Request) {
        return baseFetch(new Request(input, { ...init, referrerPolicy: 'no-referrer' }));
      }
      return baseFetch(input, { ...init, referrerPolicy: 'no-referrer' });
    }
    return baseFetch(input, init);
  };
  (wrapped as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH] = true;
  return wrapped;
}

/**
 * Strips the `Referer` header on HuggingFace Hub / LFS requests (`referrerPolicy: 'no-referrer'`).
 * HuggingFace's CloudFront WAF returns `404 Error from cloudfront` (without CORS headers) when
 * `Referer` is a `*.workers.dev` origin, causing `MissingAllowOriginHeader` / `Failed to fetch`.
 */
export function configureHuggingFaceFetch(
  targetEnv?: { fetch?: typeof fetch } | null
): void {
  const rawGlobalFetch =
    typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined;
  let wrappedGlobal: typeof fetch | undefined;
  if (rawGlobalFetch) {
    if ((rawGlobalFetch as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH]) {
      wrappedGlobal = rawGlobalFetch;
    } else {
      wrappedGlobal = createNoReferrerHfFetch(
        rawGlobalFetch.bind(globalThis) as typeof fetch
      );
      globalThis.fetch = wrappedGlobal;
    }
  }
  if (targetEnv && typeof targetEnv === 'object') {
    if (typeof targetEnv.fetch === 'function' && targetEnv.fetch !== rawGlobalFetch) {
      if (!(targetEnv.fetch as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH]) {
        targetEnv.fetch = createNoReferrerHfFetch(
          targetEnv.fetch.bind(targetEnv) as typeof fetch
        );
      }
    } else if (wrappedGlobal) {
      targetEnv.fetch = wrappedGlobal;
    }
  }
}

/**
 * Forces ONNX Runtime Web WASM assets to load from jsdelivr CDN rather than
 * local `/_next/static/ort-wasm-*.wasm` paths, which are pruned in Cloudflare
 * Workers (`dist/client`) due to the 25 MiB static asset limit.
 */
export function configureOnnxWasmCdn(
  targetEnv: OnnxWasmEnvLike | null | undefined
): string | null {
  if (!targetEnv || typeof targetEnv !== 'object') {
    return null;
  }
  if (!targetEnv.backends) {
    targetEnv.backends = {};
  }
  if (!targetEnv.backends.onnx) {
    targetEnv.backends.onnx = {};
  }
  if (!targetEnv.backends.onnx.wasm) {
    targetEnv.backends.onnx.wasm = {};
  }

  const ortVersion = targetEnv.backends.onnx.versions?.web || DEFAULT_ORT_WEB_VERSION;
  const cdnPrefix = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/`;
  targetEnv.backends.onnx.wasm.wasmPaths = {
    mjs: `${cdnPrefix}ort-wasm-simd-threaded.asyncify.mjs`,
    wasm: `${cdnPrefix}ort-wasm-simd-threaded.asyncify.wasm`,
  };
  targetEnv.backends.onnx.wasm.proxy = false;
  return cdnPrefix;
}

/**
 * Detects ONNX Runtime / browser OOM errors (e.g. `std::bad_alloc` / `ERROR_CODE: 6`)
 * when loading large quantized models in constrained browser memory.
 */
export function isOomOrBadAllocError(err: unknown): boolean {
  let msg = '';
  if (err instanceof Error) {
    msg = err.message;
  } else if (err && typeof err === 'object') {
    const obj = err as { message?: unknown; error?: unknown };
    const parts: string[] = [];
    if (obj.message !== undefined && obj.message !== null) {
      parts.push(String(obj.message));
    }
    if (obj.error !== undefined && obj.error !== null) {
      parts.push(String(obj.error));
    }
    msg = parts.length > 0 ? parts.join(' ') : String(err);
  } else {
    msg = String(err ?? '');
  }
  return /std::bad_alloc|bad_alloc|ERROR_CODE:\s*6|out of memory|\bOOM\b|Array buffer allocation failed|allocation failed|could not allocate memory|Cannot enlarge memory/i.test(
    msg
  );
}

interface NavigatorWithGpu {
  gpu?: {
    requestAdapter: () => Promise<unknown>;
  };
}

/**
 * Checks WebGPU availability (`navigator.gpu && await navigator.gpu.requestAdapter()`).
 * Prefers `q4f16` on WebGPU and falls back cleanly to CPU WASM (`q4`).
 */
export async function detectInferenceBackend(
  navOverride?: NavigatorWithGpu | null
): Promise<InferenceBackendConfig> {
  try {
    const nav: NavigatorWithGpu | undefined =
      navOverride !== undefined
        ? navOverride ?? undefined
        : (typeof navigator !== 'undefined'
            ? (navigator as unknown as NavigatorWithGpu)
            : typeof self !== 'undefined'
              ? ((self as unknown as { navigator?: NavigatorWithGpu }).navigator)
              : undefined);

    if (nav?.gpu && typeof nav.gpu.requestAdapter === 'function') {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) {
        return { device: 'webgpu', dtype: 'q4f16' };
      }
    }
  } catch {
    // WebGPU unavailable or blocked; fall back to WASM
  }
  return { device: 'wasm', dtype: 'q4' };
}

export interface ProgressCallbackPayload {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
  files?: Record<string, { loaded: number; total: number }>;
}

/**
 * Tracks multi-file model download progress from Transformers.js `progress_callback`
 * and computes a monotonic overall percentage (0..100).
 */
export function createProgressTracker() {
  const fileBytes = new Map<string, { loaded: number; total: number }>();
  let maxReported = 0;
  let hasTotalProgress = false;

  return {
    update(info: ProgressCallbackPayload): { progress: number; status: string } | null {
      const status = info.status || 'loading';

      if (status === 'ready') {
        maxReported = 100;
        return { progress: 100, status: 'ready' };
      }

      if (status === 'progress_total') {
        if (typeof info.total === 'number' && Number.isFinite(info.total) && info.total > 0) {
          hasTotalProgress = true;
          const loaded =
            typeof info.loaded === 'number' && Number.isFinite(info.loaded)
              ? Math.max(0, Math.min(info.loaded, info.total))
              : 0;
          const pct = Math.min(99, Math.max(maxReported, Math.round((loaded / info.total) * 100)));
          maxReported = pct;
          return { progress: pct, status };
        }
        if (typeof info.progress === 'number' && Number.isFinite(info.progress)) {
          hasTotalProgress = true;
          const pct = Math.min(99, Math.max(maxReported, Math.max(0, Math.round(info.progress))));
          maxReported = pct;
          return { progress: pct, status };
        }
        return null;
      }

      if (hasTotalProgress) {
        return null;
      }

      if (info.file && typeof info.total === 'number' && Number.isFinite(info.total) && info.total > 0) {
        const loaded =
          typeof info.loaded === 'number' && Number.isFinite(info.loaded)
            ? Math.max(0, Math.min(info.loaded, info.total))
            : 0;
        fileBytes.set(info.file, { loaded, total: info.total });

        let totalLoaded = 0;
        let totalSize = 0;
        for (const entry of fileBytes.values()) {
          totalLoaded += entry.loaded;
          totalSize += entry.total;
        }
        if (totalSize > 0) {
          const pct = Math.min(99, Math.max(maxReported, Math.round((totalLoaded / totalSize) * 100)));
          maxReported = pct;
          return { progress: pct, status };
        }
      }

      if (typeof info.progress === 'number' && Number.isFinite(info.progress)) {
        const pct = Math.min(99, Math.max(maxReported, Math.max(0, Math.round(info.progress))));
        maxReported = pct;
        return { progress: pct, status };
      }

      return null;
    },
    reset() {
      fileBytes.clear();
      maxReported = 0;
      hasTotalProgress = false;
    },
  };
}
