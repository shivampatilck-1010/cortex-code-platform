/**
 * Shared hardware detection & download progress normalization for Transformers.js Web Workers.
 */

import { isResumableWeightUrl, resumableHfFetch } from './resumable-hf-fetch';

export type InferenceDevice = 'webgpu' | 'wasm';
export type InferenceDtype = 'q4' | 'q4f16';

export interface InferenceBackendConfig {
  device: InferenceDevice;
  dtype: InferenceDtype;
}

export const DEFAULT_ORT_WEB_VERSION = '1.31.0-dev.20260914-8d85527a0';

export interface OnnxWasmEnvLike {
  fetch?: typeof fetch;
  allowLocalModels?: boolean;
  useBrowserCache?: boolean;
  backends?: {
    onnx?: {
      versions?: {
        web?: string;
      };
      wasm?: {
        wasmPaths?: unknown;
        proxy?: boolean;
        numThreads?: number;
        simd?: boolean | 'fixed' | 'relaxed';
      };
    };
  };
}

const HF_HOST_RE = /(?:^|\.)(?:huggingface\.co|hf\.co)$/i;
const WRAPPED_HF_FETCH = Symbol.for('cortex.hfNoReferrerFetch');
const HF_SIGNAL_SLOT = Symbol.for('cortex.hfAbortSignalSlot');

interface HfSignalSlot {
  getAbortSignal?: () => AbortSignal | undefined;
}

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

export function createNoReferrerHfFetch(
  baseFetch: typeof fetch,
  getAbortSignal?: () => AbortSignal | undefined
): typeof fetch {
  if ((baseFetch as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH]) {
    if (getAbortSignal !== undefined) {
      const existingSlot = (baseFetch as unknown as Record<symbol, HfSignalSlot | undefined>)[
        HF_SIGNAL_SLOT
      ];
      if (existingSlot) {
        existingSlot.getAbortSignal = getAbortSignal;
      }
    }
    return baseFetch;
  }

  const signalSlot: HfSignalSlot = { getAbortSignal };

  const wrapped: typeof fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (isHuggingFaceUrl(input)) {
      const externalSignal = signalSlot.getAbortSignal?.();
      const rawUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;

      if (isResumableWeightUrl(rawUrl, init)) {
        return resumableHfFetch(input, baseFetch, init, externalSignal);
      }

      if (typeof Request !== 'undefined' && input instanceof Request) {
        if (externalSignal && !init?.signal) {
          return baseFetch(
            new Request(input, { ...init, referrerPolicy: 'no-referrer', signal: externalSignal })
          );
        }
        return baseFetch(new Request(input, { ...init, referrerPolicy: 'no-referrer' }));
      }
      if (externalSignal && !init?.signal) {
        return baseFetch(input, { ...init, referrerPolicy: 'no-referrer', signal: externalSignal });
      }
      return baseFetch(input, { ...init, referrerPolicy: 'no-referrer' });
    }
    return baseFetch(input, init);
  };
  (wrapped as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH] = true;
  (wrapped as unknown as Record<symbol, HfSignalSlot>)[HF_SIGNAL_SLOT] = signalSlot;
  return wrapped;
}

/**
 * Strips the `Referer` header on HuggingFace Hub / LFS requests (`referrerPolicy: 'no-referrer'`).
 * HuggingFace's CloudFront WAF returns `404 Error from cloudfront` (without CORS headers) when
 * `Referer` is a `*.workers.dev` origin, causing `MissingAllowOriginHeader` / `Failed to fetch`.
 * Optionally attaches an AbortSignal for cancellable weight downloads.
 */
export function configureHuggingFaceFetch(
  targetEnv?: { fetch?: typeof fetch } | null,
  getAbortSignal?: () => AbortSignal | undefined
): void {
  const rawGlobalFetch =
    typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined;
  let wrappedGlobal: typeof fetch | undefined;
  if (rawGlobalFetch) {
    if ((rawGlobalFetch as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH]) {
      wrappedGlobal = rawGlobalFetch;
      if (getAbortSignal !== undefined) {
        const existingSlot = (wrappedGlobal as unknown as Record<symbol, HfSignalSlot | undefined>)[
          HF_SIGNAL_SLOT
        ];
        if (existingSlot) {
          existingSlot.getAbortSignal = getAbortSignal;
        }
      }
    } else {
      wrappedGlobal = createNoReferrerHfFetch(
        rawGlobalFetch.bind(globalThis) as typeof fetch,
        getAbortSignal
      );
      globalThis.fetch = wrappedGlobal;
    }
  }
  if (targetEnv && typeof targetEnv === 'object') {
    if (typeof targetEnv.fetch === 'function' && targetEnv.fetch !== rawGlobalFetch) {
      if ((targetEnv.fetch as unknown as Record<symbol, unknown>)[WRAPPED_HF_FETCH]) {
        if (getAbortSignal !== undefined) {
          const existingSlot = (
            targetEnv.fetch as unknown as Record<symbol, HfSignalSlot | undefined>
          )[HF_SIGNAL_SLOT];
          if (existingSlot) {
            existingSlot.getAbortSignal = getAbortSignal;
          }
        }
      } else {
        targetEnv.fetch = createNoReferrerHfFetch(
          targetEnv.fetch.bind(targetEnv) as typeof fetch,
          getAbortSignal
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
  // Avoid Safari/WebKit pthread stall when SharedArrayBuffer is unavailable
  if (typeof crossOriginIsolated === 'boolean' && !crossOriginIsolated) {
    targetEnv.backends.onnx.wasm.numThreads = 1;
    targetEnv.backends.onnx.wasm.simd = true;
  }
  // Skip local /models/... 404 probes on origin and ensure Cache API is enabled
  targetEnv.allowLocalModels = false;
  targetEnv.useBrowserCache = true;
  return cdnPrefix;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  if (err && typeof err === 'object') {
    const obj = err as { message?: unknown; error?: unknown };
    const parts: string[] = [];
    if (obj.message !== undefined && obj.message !== null) {
      parts.push(String(obj.message));
    }
    if (obj.error !== undefined && obj.error !== null) {
      parts.push(String(obj.error));
    }
    return parts.length > 0 ? parts.join(' ') : String(err);
  }
  return String(err ?? '');
}

/**
 * Detects ONNX Runtime / browser OOM errors (e.g. `std::bad_alloc` / `ERROR_CODE: 6`)
 * when loading large quantized models in constrained browser memory.
 */
export function isOomOrBadAllocError(err: unknown): boolean {
  const msg = extractErrorMessage(err);
  return /std::bad_alloc|bad_alloc|ERROR_CODE:\s*6|out of memory|\bOOM\b|Array buffer allocation failed|allocation failed|could not allocate memory|Cannot enlarge memory/i.test(
    msg
  );
}

export type LocalAiErrorCategory =
  | 'webgpu_unavailable'
  | 'oom'
  | 'cache'
  | 'network'
  | 'cancelled'
  | 'unknown';

export interface ClassifiedLocalAiError {
  category: LocalAiErrorCategory;
  message: string;
  userMessage: string;
  recoverable: boolean;
}

export function classifyLocalAiError(err: unknown): ClassifiedLocalAiError {
  const rawMessage = extractErrorMessage(err);
  const errName =
    err && typeof err === 'object' ? (err as { name?: unknown }).name : undefined;

  if (isOomOrBadAllocError(err)) {
    const userMessage =
      'Out of GPU/WASM memory loading model. Unload the inactive model or switch to Qwen3.5-0.8B.';
    return {
      category: 'oom',
      message: rawMessage || userMessage,
      userMessage,
      recoverable: true,
    };
  }

  if (
    errName === 'AbortError' ||
    /\babort(ed)?\b|\bcancel(led|ed)?\b|download_cancelled/i.test(rawMessage)
  ) {
    const userMessage = 'Model download or generation was cancelled.';
    return {
      category: 'cancelled',
      message: rawMessage || userMessage,
      userMessage,
      recoverable: true,
    };
  }

  if (
    errName === 'QuotaExceededError' ||
    /QuotaExceededError|CacheStorage|caches\.open|browser cache|storage quota|IDBDatabase|indexedDB/i.test(
      rawMessage
    )
  ) {
    const userMessage =
      'Browser Cache API storage error or quota exceeded. Free disk/site storage and retry.';
    return {
      category: 'cache',
      message: rawMessage || userMessage,
      userMessage,
      recoverable: true,
    };
  }

  if (
    /webgpu|requestAdapter|GPUAdapter|GPUDevice|adapter lost|device lost|shader|wgsl/i.test(
      rawMessage
    )
  ) {
    const userMessage =
      'WebGPU session failed or is unavailable; use CPU (WASM) fallback.';
    return {
      category: 'webgpu_unavailable',
      message: rawMessage || userMessage,
      userMessage,
      recoverable: true,
    };
  }

  if (
    /Failed to fetch|NetworkError|ECONN|ETIMEDOUT|timeout|HTTP\s*[45]\d\d|\b404\b|\b403\b|\b401\b|fetch/i.test(
      rawMessage
    )
  ) {
    const userMessage =
      'Network error fetching model weights from Hugging Face. Check your connection and click Retry.';
    return {
      category: 'network',
      message: rawMessage || userMessage,
      userMessage,
      recoverable: true,
    };
  }

  const fallbackMessage = rawMessage || 'Unexpected local AI error.';
  return {
    category: 'unknown',
    message: fallbackMessage,
    userMessage: fallbackMessage,
    recoverable: true,
  };
}

export const CO_HOST_MIN_MAX_BUFFER_SIZE = 2 * 1024 * 1024 * 1024; // 2 GiB
export const CO_HOST_MIN_STORAGE_BINDING_SIZE = 1024 * 1024 * 1024; // 1 GiB

export interface WebGpuAdapterLike {
  limits?: {
    maxBufferSize?: number;
    maxStorageBufferBindingSize?: number;
  };
}

export interface NavigatorWithGpu {
  gpu?: {
    requestAdapter: (options?: {
      powerPreference?: 'low-power' | 'high-performance';
    }) => Promise<WebGpuAdapterLike | unknown | null>;
  };
}

export interface WebGpuCapabilityReport {
  available: boolean;
  maxBufferSize: number | null;
  maxStorageBufferBindingSize: number | null;
  canCoHostBothModels: boolean;
  reason: string | null;
}

function resolveNavigator(navOverride?: NavigatorWithGpu | null): NavigatorWithGpu | undefined {
  if (navOverride !== undefined) {
    return navOverride ?? undefined;
  }
  if (typeof navigator !== 'undefined') {
    return navigator as unknown as NavigatorWithGpu;
  }
  if (typeof self !== 'undefined') {
    return (self as unknown as { navigator?: NavigatorWithGpu }).navigator;
  }
  return undefined;
}

export async function checkWebGpuCapability(
  navOverride?: NavigatorWithGpu | null
): Promise<WebGpuCapabilityReport> {
  const nav = resolveNavigator(navOverride);
  if (!nav?.gpu || typeof nav.gpu.requestAdapter !== 'function') {
    return {
      available: false,
      maxBufferSize: null,
      maxStorageBufferBindingSize: null,
      canCoHostBothModels: false,
      reason: 'WebGPU is unavailable in this browser; falling back to CPU (WASM).',
    };
  }

  let adapter: WebGpuAdapterLike | unknown | null;
  try {
    try {
      adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    } catch {
      adapter = await nav.gpu.requestAdapter();
    }
  } catch (err) {
    return {
      available: false,
      maxBufferSize: null,
      maxStorageBufferBindingSize: null,
      canCoHostBothModels: false,
      reason:
        err instanceof Error && err.message
          ? err.message
          : 'WebGPU adapter request failed; falling back to CPU (WASM).',
    };
  }

  if (!adapter) {
    return {
      available: false,
      maxBufferSize: null,
      maxStorageBufferBindingSize: null,
      canCoHostBothModels: false,
      reason: 'No WebGPU adapter found; falling back to CPU (WASM).',
    };
  }

  const limits = (adapter as WebGpuAdapterLike).limits;
  const rawMaxBuffer = limits?.maxBufferSize;
  const rawMaxStorage = limits?.maxStorageBufferBindingSize;

  const maxBufferSize =
    typeof rawMaxBuffer === 'number' && Number.isFinite(rawMaxBuffer) && rawMaxBuffer > 0
      ? rawMaxBuffer
      : null;
  const maxStorageBufferBindingSize =
    typeof rawMaxStorage === 'number' && Number.isFinite(rawMaxStorage) && rawMaxStorage > 0
      ? rawMaxStorage
      : null;

  const canCoHostBothModels =
    maxBufferSize !== null &&
    maxBufferSize >= CO_HOST_MIN_MAX_BUFFER_SIZE &&
    (maxStorageBufferBindingSize === null ||
      maxStorageBufferBindingSize >= CO_HOST_MIN_STORAGE_BINDING_SIZE);

  return {
    available: true,
    maxBufferSize,
    maxStorageBufferBindingSize,
    canCoHostBothModels,
    reason: canCoHostBothModels
      ? null
      : 'Adapter limits require mutual-exclusion loading between Qwen3.5-0.8B and Qwen3.5-2B.',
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
    const nav = resolveNavigator(navOverride);

    if (nav?.gpu && typeof nav.gpu.requestAdapter === 'function') {
      let adapter: WebGpuAdapterLike | unknown | null = null;
      try {
        adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
      } catch {
        adapter = await nav.gpu.requestAdapter();
      }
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
