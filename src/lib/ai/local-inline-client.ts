import type { InferenceDevice } from './workers/hardware';
import type { InlineWorkerRequest, InlineWorkerResponse } from './workers/inline.worker';

export type InlineModelStatus = 'off' | 'loading' | 'ready' | 'error';

export interface InlineClientSnapshot {
  enabled: boolean;
  status: InlineModelStatus;
  progress: number;
  backend: InferenceDevice | null;
  error: string | null;
}

export interface WorkerLike {
  postMessage: (msg: InlineWorkerRequest) => void;
  addEventListener: (type: 'message', listener: (ev: MessageEvent<InlineWorkerResponse>) => void) => void;
  removeEventListener?: (type: 'message', listener: (ev: MessageEvent<InlineWorkerResponse>) => void) => void;
  terminate?: () => void;
}

export const INLINE_DEBOUNCE_MS = 400;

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
  private error: string | null = null;

  private latestRequestId = 0;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingDebounceResolve: ((val: string | null) => void) | null = null;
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
      progress: this.progress,
      backend: this.backend,
      error: this.error,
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
        this.error = null;
        this.status = this.enabled ? 'ready' : 'off';
        this.emit();
        return;
      }

      if (msg.type === 'result') {
        const entry = this.inflightResolvers.get(msg.requestId);
        this.inflightResolvers.delete(msg.requestId);
        if (entry) {
          if (msg.requestId === this.latestRequestId && this.enabled && !entry.isCancelled?.()) {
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

      if (msg.type === 'error') {
        if (typeof msg.requestId === 'number') {
          const entry = this.inflightResolvers.get(msg.requestId);
          this.inflightResolvers.delete(msg.requestId);
          if (entry) entry.resolve(null);
        } else {
          this.isInitializing = false;
          this.error = msg.error;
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
      this.status = this.enabled ? 'error' : 'off';
      this.latestRequestId += 1;
      this.clearPendingDebounce();
      this.resolveAllInflight(null);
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
   * Turns inline AI Complete ON and lazily spawns/initializes the 0.5B worker.
   * If weights are already loaded in the worker, resumes immediately without re-downloading.
   */
  init(): void {
    this.enabled = true;
    this.error = null;

    if (this.modelLoaded) {
      this.status = 'ready';
      this.emit();
      return;
    }

    const w = this.ensureWorker();
    if (!w) {
      this.status = 'error';
      this.error = 'Web Workers are unavailable in this environment.';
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
   * Pauses inline completion requests without destroying cached weights in the worker.
   */
  pause(): void {
    this.enabled = false;
    this.latestRequestId += 1;
    this.clearPendingDebounce();
    this.resolveAllInflight(null);
    this.status = 'off';
    this.emit();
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
   * Requests a FIM completion debounced by 400ms after typing stops.
   * Discards stale responses via monotonic `requestId`.
   */
  requestCompletion(
    prefix: string,
    suffix: string,
    isCancelled?: () => boolean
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
        });
      }, this.debounceMs);
    });
  }
}

export const localInlineClient = new LocalInlineClient();
