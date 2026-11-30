/**
 * Shared hardware detection & download progress normalization for Transformers.js Web Workers.
 */

export type InferenceDevice = 'webgpu' | 'wasm';

export interface InferenceBackendConfig {
  device: InferenceDevice;
  dtype: 'q4';
}

interface NavigatorWithGpu {
  gpu?: {
    requestAdapter: () => Promise<unknown>;
  };
}

/**
 * Checks WebGPU availability (`navigator.gpu && await navigator.gpu.requestAdapter()`).
 * Falls back cleanly to CPU WASM (`q4`) on laptops without WebGPU support.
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
        return { device: 'webgpu', dtype: 'q4' };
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
