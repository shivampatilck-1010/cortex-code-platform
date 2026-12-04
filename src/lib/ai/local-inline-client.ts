import {
  INLINE_DEFAULT_MODEL_ID,
  resolveQwen35ModelId,
  type Qwen35ModelId,
} from './model-registry';
import {
  classifyLocalAiError,
  type InferenceDevice,
  type LocalAiErrorCategory,
} from './workers/hardware';
import type { InlineWorkerRequest, InlineWorkerResponse } from './workers/inline.worker';

export type InlineModelStatus = 'off' | 'loading' | 'ready' | 'error';

export interface InlineClientSnapshot {
  enabled: boolean;
  status: InlineModelStatus;
  modelLoaded: boolean;
  isInitializing: boolean;
  progress: number;
  backend: InferenceDevice | null;
  modelId: Qwen35ModelId;
  loadTimeMs: number | null;
  ttftMs: number | null;
  tokensPerSec: number | null;
  error: string | null;
  errorCategory: LocalAiErrorCategory | null;
}

export interface WorkerLike {
  postMessage: (msg: InlineWorkerRequest) => void;
  addEventListener: (
    type: 'message',
    listener: (ev: MessageEvent<InlineWorkerResponse>) => void
  ) => void;
  removeEventListener?: (
    type: 'message',
    listener: (ev: MessageEvent<InlineWorkerResponse>) => void
  ) => void;
  terminate?: () => void;
}

export const INLINE_DEBOUNCE_MS = 400;
const UNLOAD_ACK_TIMEOUT_MS = 2000;

export class LocalInlineClient {
  private worker: WorkerLike | null = null;
  private workerFactory?: () => WorkerLike;
  private debounceMs: number;

  private enabled = false;
  private modelLoaded = false;
  private isInitializing = false;
  private status: InlineModelStatus = 'off';
  private progress = 0;
  private backend: InferenceDevice | null = null;
  private modelId: Qwen35ModelId = INLINE_DEFAULT_MODEL_ID;
  private loadTimeMs: number | null = null;
  private ttftMs: number | null = null;
  private tokensPerSec: number | null = null;
  private error: string | null = null;
  private errorCategory: LocalAiErrorCategory | null = null;

  private latestRequestId = 0;
  private operationEpoch = 0;
  private activeUnloadEpoch: number | null = null;
  private activeUnloadPromise: Promise<void> | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingDebounceResolve: ((val: string | null) => void) | null = null;
  private pendingUnloadResolvers: Array<() => void> = [];
  private inflightResolvers = new Map<
    number,
    { resolve: (val: string | null) => void; isCancelled?: () => boolean }
  >();
  private listeners = new Set<(snapshot: InlineClientSnapshot) => void>();

  constructor(options?: { workerFactory?: () => WorkerLike; debounceMs?: number }) {
    this.workerFactory = options?.workerFactory;
    this.debounceMs = options?.debounceMs ?? INLINE_DEBOUNCE_MS;
  }

  getSnapshot(): InlineClientSnapshot {
    return {
      enabled: this.enabled,
      status: this.status,
      modelLoaded: this.modelLoaded,
      isInitializing: this.isInitializing,
      progress: this.progress,
      backend: this.backend,
      modelId: this.modelId,
      loadTimeMs: this.loadTimeMs,
      ttftMs: this.ttftMs,
      tokensPerSec: this.tokensPerSec,
      error: this.error,
      errorCategory: this.errorCategory,
    };
  }

  subscribe(listener: (snapshot: InlineClientSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private resolvePendingUnloads() {
    if (this.pendingUnloadResolvers.length === 0) return;
    const resolvers = this.pendingUnloadResolvers.splice(0);
    for (const resolve of resolvers) {
      resolve();
    }
  }

  private ensureWorker(): WorkerLike | null {
    if (this.worker) return this.worker;
    if (this.workerFactory) {
      this.worker = this.workerFactory();
    } else {
      if (typeof window === 'undefined' || typeof Worker === 'undefined') {
        return null;
      }
      this.worker = new Worker(
        new URL('./workers/inline.worker.ts', import.meta.url),
        { type: 'module' }
      ) as unknown as WorkerLike;
    }

    const worker = this.worker;

    worker.addEventListener('message', (event: MessageEvent<InlineWorkerResponse>) => {
      if (this.worker !== worker) return;
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'progress') {
        this.progress = msg.progress;
        if (this.enabled && !this.modelLoaded) {
          this.status = 'loading';
        }
        this.emit();
        return;
      }

      if (msg.type === 'ready') {
        this.modelLoaded = true;
        this.isInitializing = false;
        this.progress = 100;
        this.backend = msg.backend;
        if (typeof msg.loadTimeMs === 'number' && Number.isFinite(msg.loadTimeMs)) {
          this.loadTimeMs = msg.loadTimeMs;
        }
        this.error = null;
        this.errorCategory = null;
        this.status = this.enabled ? 'ready' : 'off';
        this.emit();
        return;
      }

      if (msg.type === 'result') {
        const entry = this.inflightResolvers.get(msg.requestId);
        this.inflightResolvers.delete(msg.requestId);
        if (entry) {
          if (msg.requestId === this.latestRequestId && this.enabled && !entry.isCancelled?.()) {
            if (msg.metrics) {
              this.ttftMs = msg.metrics.ttftMs;
              this.tokensPerSec = msg.metrics.tokensPerSec;
              this.emit();
            }
            entry.resolve(msg.text || null);
          } else {
            entry.resolve(null);
          }
        }
        return;
      }

      if (msg.type === 'cancelled') {
        const entry = this.inflightResolvers.get(msg.requestId);
        this.inflightResolvers.delete(msg.requestId);
        if (entry) entry.resolve(null);
        return;
      }

      if (msg.type === 'unloaded') {
        const isCurrentUnload =
          this.activeUnloadEpoch === null || this.activeUnloadEpoch === this.operationEpoch;
        this.resolvePendingUnloads();
        if (isCurrentUnload) {
          this.modelLoaded = false;
          this.isInitializing = false;
          this.enabled = false;
          this.status = 'off';
          this.progress = 0;
          this.backend = null;
          this.loadTimeMs = null;
          this.error = null;
          this.errorCategory = null;
          this.emit();
        }
        return;
      }

      if (msg.type === 'download_cancelled') {
        this.isInitializing = false;
        if (!this.modelLoaded) {
          this.enabled = false;
          this.status = 'off';
          this.progress = 0;
          this.error = null;
          this.errorCategory = null;
          this.emit();
        }
        return;
      }

      if (msg.type === 'error') {
        if (typeof msg.requestId === 'number') {
          const entry = this.inflightResolvers.get(msg.requestId);
          this.inflightResolvers.delete(msg.requestId);
          if (entry) entry.resolve(null);
        } else {
          this.isInitializing = false;
          this.error = msg.error;
          this.errorCategory = msg.category ?? classifyLocalAiError(msg.error).category;
          this.status = this.enabled ? 'error' : 'off';
          this.emit();
        }
      }
    });

    const handleWorkerFailure = (ev: unknown, defaultMessage: string) => {
      if (this.worker !== worker) return;
      const evObj = ev && typeof ev === 'object' ? (ev as Record<string, unknown>) : null;
      if (evObj) {
        if (evObj.type === 'message') return;
        const data = evObj.data;
        if (
          data &&
          typeof data === 'object' &&
          'type' in data &&
          typeof (data as { type?: unknown }).type === 'string' &&
          evObj.type !== 'error' &&
          evObj.type !== 'messageerror'
        ) {
          return;
        }
      }

      const errorMessage =
        evObj && typeof evObj.message === 'string' && evObj.message.trim()
          ? evObj.message
          : defaultMessage;

      this.isInitializing = false;
      this.error = errorMessage;
      this.errorCategory = classifyLocalAiError(errorMessage).category;
      this.status = this.enabled ? 'error' : 'off';
      this.latestRequestId += 1;
      this.clearPendingDebounce();
      this.resolveAllInflight(null);
      this.resolvePendingUnloads();
      if (!this.modelLoaded) {
        worker.terminate?.();
        this.worker = null;
      }
      this.emit();
    };

    const workerEvents = worker as unknown as {
      addEventListener?: (type: string, listener: (ev: unknown) => void) => void;
    };
    if (typeof workerEvents.addEventListener === 'function') {
      workerEvents.addEventListener('error', (ev: unknown) =>
        handleWorkerFailure(ev, 'Inline worker failed to load or execute.')
      );
      workerEvents.addEventListener('messageerror', (ev: unknown) =>
        handleWorkerFailure(ev, 'Inline worker message deserialization error.')
      );
    }

    return this.worker;
  }

  /**
   * Turns inline AI Complete ON and lazily spawns/initializes the Qwen3.5-0.8B worker.
   * If weights are already loaded in the worker, resumes immediately without re-downloading.
   */
  init(): void {
    this.operationEpoch += 1;
    this.enabled = true;
    this.error = null;
    this.errorCategory = null;

    if (this.modelLoaded) {
      this.status = 'ready';
      this.emit();
      return;
    }

    const w = this.ensureWorker();
    if (!w) {
      this.status = 'error';
      this.error = 'Web Workers are unavailable in this environment.';
      this.errorCategory = 'unknown';
      this.emit();
      return;
    }

    this.status = 'loading';
    this.emit();

    if (!this.isInitializing) {
      this.isInitializing = true;
      w.postMessage({ type: 'init' });
    }
  }

  /**
   * Pauses inline completion requests without destroying loaded weights in the worker.
   */
  pause(): void {
    this.enabled = false;
    this.latestRequestId += 1;
    this.clearPendingDebounce();
    this.resolveAllInflight(null);
    this.status = 'off';
    this.emit();
  }

  /**
   * Disposes in-memory WebGPU/WASM sessions while preserving Browser Cache API weights.
   */
  async unload(): Promise<void> {
    if (this.activeUnloadPromise && this.activeUnloadEpoch === this.operationEpoch) {
      return this.activeUnloadPromise;
    }

    const myEpoch = ++this.operationEpoch;
    this.activeUnloadEpoch = myEpoch;
    const wasLoading =
      this.status === 'loading' || (this.isInitializing && !this.modelLoaded);

    this.latestRequestId += 1;
    this.clearPendingDebounce();
    this.resolveAllInflight(null);

    this.enabled = false;
    this.modelLoaded = false;
    this.isInitializing = false;
    this.status = 'off';
    this.progress = 0;
    this.backend = null;
    this.loadTimeMs = null;
    this.error = null;
    this.errorCategory = null;
    this.emit();

    const run = (async () => {
      const w = this.worker;
      if (w) {
        if (wasLoading) {
          w.terminate?.();
          if (this.worker === w) {
            this.worker = null;
          }
          this.resolvePendingUnloads();
        } else {
          await new Promise<void>((resolve) => {
            let settled = false;
            let timer: ReturnType<typeof setTimeout> | null = null;
            const finish = () => {
              if (settled) return;
              settled = true;
              if (timer !== null) {
                clearTimeout(timer);
                timer = null;
              }
              resolve();
            };
            this.pendingUnloadResolvers.push(finish);
            timer = setTimeout(finish, UNLOAD_ACK_TIMEOUT_MS);
            try {
              w.postMessage({ type: 'unload' });
            } catch {
              finish();
            }
          });
        }
      }

      if (this.operationEpoch === myEpoch) {
        this.enabled = false;
        this.modelLoaded = false;
        this.isInitializing = false;
        this.status = 'off';
        this.progress = 0;
        this.backend = null;
        this.loadTimeMs = null;
        this.error = null;
        this.errorCategory = null;
        this.emit();
      }
      if (this.activeUnloadEpoch === myEpoch) {
        this.activeUnloadEpoch = null;
        this.activeUnloadPromise = null;
      }
    })();

    this.activeUnloadPromise = run;
    return run;
  }

  cancelLoad(): void {
    if (!this.isInitializing && this.status !== 'loading') {
      return;
    }

    this.operationEpoch += 1;
    const w = this.worker;
    if (w) {
      try {
        w.postMessage({ type: 'cancel_download' });
      } catch {
        // Ignore postMessage failure on cancel
      }
      if (!this.modelLoaded) {
        w.terminate?.();
        if (this.worker === w) {
          this.worker = null;
        }
        this.resolvePendingUnloads();
      }
    }

    this.enabled = false;
    this.isInitializing = false;
    this.status = 'off';
    this.progress = 0;
    this.error = null;
    this.errorCategory = null;
    this.emit();
  }

  retry(): void {
    this.error = null;
    this.errorCategory = null;
    this.init();
  }

  async switchModel(modelOrKey: string): Promise<void> {
    const resolved = resolveQwen35ModelId(modelOrKey);
    if (resolved !== INLINE_DEFAULT_MODEL_ID) {
      throw new Error(`LocalInlineClient only supports ${INLINE_DEFAULT_MODEL_ID}.`);
    }
    this.init();
  }

  private clearPendingDebounce() {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.pendingDebounceResolve) {
      this.pendingDebounceResolve(null);
      this.pendingDebounceResolve = null;
    }
  }

  private resolveAllInflight(value: string | null) {
    for (const entry of this.inflightResolvers.values()) {
      entry.resolve(value);
    }
    this.inflightResolvers.clear();
  }

  /**
   * Requests a prefix/suffix completion debounced by 400ms after typing stops.
   * Discards stale responses via monotonic `requestId`.
   */
  requestCompletion(
    prefix: string,
    suffix: string,
    isCancelled?: () => boolean,
    language?: string
  ): Promise<string | null> {
    if (!this.enabled) {
      return Promise.resolve(null);
    }

    this.clearPendingDebounce();
    const requestId = ++this.latestRequestId;

    return new Promise<string | null>((resolve) => {
      this.pendingDebounceResolve = resolve;

      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        this.pendingDebounceResolve = null;

        if (!this.enabled || requestId !== this.latestRequestId || isCancelled?.()) {
          resolve(null);
          return;
        }

        const w = this.ensureWorker();
        if (!w) {
          resolve(null);
          return;
        }

        this.inflightResolvers.set(requestId, { resolve, isCancelled });
        w.postMessage({
          type: 'complete',
          prefix,
          suffix,
          requestId,
          language,
        });
      }, this.debounceMs);
    });
  }
}

export const localInlineClient = new LocalInlineClient();
