import {
  CHAT_DEFAULT_MODEL_ID,
  isSupportedQwen35ModelId,
  resolveQwen35ModelId,
  type Qwen35ModelId,
  type Qwen35ModelKey,
} from './model-registry';
import {
  classifyLocalAiError,
  type InferenceDevice,
  type LocalAiErrorCategory,
} from './workers/hardware';
import type {
  ChatWorkerMessageInput,
  ChatWorkerRequest,
  ChatWorkerResponse,
} from './workers/chat.worker';

export type ChatModelStatus = 'idle' | 'loading' | 'ready' | 'disposed' | 'error';

export interface ChatClientSnapshot {
  status: ChatModelStatus;
  progress: number;
  backend: InferenceDevice | null;
  modelId: string | null;
  selectedModelId: Qwen35ModelId;
  isGenerating: boolean;
  loadTimeMs: number | null;
  ttftMs: number | null;
  tokensPerSec: number | null;
  error: string | null;
  errorCategory: LocalAiErrorCategory | null;
  downloadCancelled: boolean;
}

export interface ChatWorkerLike {
  postMessage: (msg: ChatWorkerRequest) => void;
  addEventListener: (
    type: 'message',
    listener: (ev: MessageEvent<ChatWorkerResponse>) => void
  ) => void;
  terminate?: () => void;
}

interface ActiveGeneration {
  requestId: number;
  startedAtMs: number;
  firstTokenAtMs: number | null;
  tokenCount: number;
  handlers: {
    onToken: (token: string) => void;
    resolve: () => void;
    reject: (err: Error) => void;
  };
}

const UNLOAD_ACK_TIMEOUT_MS = 2000;

export class LocalChatClient {
  private worker: ChatWorkerLike | null = null;
  private workerFactory?: () => ChatWorkerLike;

  private status: ChatModelStatus = 'idle';
  private progress = 0;
  private backend: InferenceDevice | null = null;
  private modelId: string | null = null;
  private selectedModelId: Qwen35ModelId = CHAT_DEFAULT_MODEL_ID;
  private isGenerating = false;
  private loadTimeMs: number | null = null;
  private ttftMs: number | null = null;
  private tokensPerSec: number | null = null;
  private error: string | null = null;
  private errorCategory: LocalAiErrorCategory | null = null;
  private downloadCancelled = false;

  private nextRequestId = 0;
  private operationEpoch = 0;
  private activeUnloadEpoch: number | null = null;
  private activeUnloadPromise: Promise<void> | null = null;
  private activeGeneration: ActiveGeneration | null = null;
  private pendingUnloadResolvers: Array<() => void> = [];
  private listeners = new Set<(snapshot: ChatClientSnapshot) => void>();

  constructor(options?: { workerFactory?: () => ChatWorkerLike }) {
    this.workerFactory = options?.workerFactory;
  }

  getSnapshot(): ChatClientSnapshot {
    return {
      status: this.status,
      progress: this.progress,
      backend: this.backend,
      modelId: this.modelId,
      selectedModelId: this.selectedModelId,
      isGenerating: this.isGenerating,
      loadTimeMs: this.loadTimeMs,
      ttftMs: this.ttftMs,
      tokensPerSec: this.tokensPerSec,
      error: this.error,
      errorCategory: this.errorCategory,
      downloadCancelled: this.downloadCancelled,
    };
  }

  subscribe(listener: (snapshot: ChatClientSnapshot) => void): () => void {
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

  private ensureWorker(): ChatWorkerLike | null {
    if (this.worker) return this.worker;
    if (this.workerFactory) {
      this.worker = this.workerFactory();
    } else {
      if (typeof window === 'undefined' || typeof Worker === 'undefined') {
        return null;
      }
      this.worker = new Worker(
        new URL('./workers/chat.worker.ts', import.meta.url),
        { type: 'module' }
      ) as unknown as ChatWorkerLike;
    }

    const worker = this.worker;

    worker.addEventListener('message', (event: MessageEvent<ChatWorkerResponse>) => {
      if (this.worker !== worker) return;
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'progress') {
        this.progress = msg.progress;
        if (msg.modelId) {
          this.modelId = msg.modelId;
          if (isSupportedQwen35ModelId(msg.modelId)) {
            this.selectedModelId = msg.modelId;
          }
        }
        if (this.status !== 'ready') {
          this.status = 'loading';
          this.downloadCancelled = false;
        }
        this.emit();
        return;
      }

      if (msg.type === 'ready') {
        this.status = 'ready';
        this.progress = 100;
        this.downloadCancelled = false;
        this.backend = msg.backend;
        this.modelId = msg.modelId ?? this.selectedModelId;
        if (isSupportedQwen35ModelId(this.modelId)) {
          this.selectedModelId = this.modelId;
        }
        if (typeof msg.loadTimeMs === 'number' && Number.isFinite(msg.loadTimeMs)) {
          this.loadTimeMs = msg.loadTimeMs;
        }
        this.error = null;
        this.errorCategory = null;
        this.emit();
        return;
      }

      if (msg.type === 'disposed') {
        this.status = 'disposed';
        this.progress = 0;
        this.modelId = null;
        this.isGenerating = false;
        this.emit();
        return;
      }

      if (msg.type === 'unloaded') {
        const isCurrentUnload =
          this.activeUnloadEpoch === null || this.activeUnloadEpoch === this.operationEpoch;
        this.resolvePendingUnloads();
        if (isCurrentUnload) {
          this.status = 'idle';
          this.progress = 0;
          this.modelId = null;
          this.backend = null;
          this.loadTimeMs = null;
          this.isGenerating = false;
          this.error = null;
          this.errorCategory = null;
          this.emit();
        }
        return;
      }

      if (msg.type === 'download_cancelled') {
        if (this.activeGeneration) {
          const handlers = this.activeGeneration.handlers;
          this.activeGeneration = null;
          this.isGenerating = false;
          handlers.reject(new Error('Model download or generation was cancelled.'));
        }
        if (this.status === 'loading') {
          this.status = 'idle';
          this.downloadCancelled = true;
          this.modelId = null;
          this.backend = null;
          this.isGenerating = false;
          this.error = null;
          this.errorCategory = null;
          this.emit();
        }
        return;
      }

      if (msg.type === 'token') {
        if (this.activeGeneration && this.activeGeneration.requestId === msg.requestId) {
          if (this.activeGeneration.firstTokenAtMs === null) {
            const nowMs = Date.now();
            this.activeGeneration.firstTokenAtMs = nowMs;
            this.ttftMs = Math.max(0, nowMs - this.activeGeneration.startedAtMs);
          }
          this.activeGeneration.tokenCount += 1;
          this.activeGeneration.handlers.onToken(msg.token);
        }
        return;
      }

      if (msg.type === 'done') {
        if (this.activeGeneration && this.activeGeneration.requestId === msg.requestId) {
          const active = this.activeGeneration;
          if (msg.metrics) {
            this.ttftMs = msg.metrics.ttftMs;
            this.tokensPerSec = msg.metrics.tokensPerSec;
          } else {
            const elapsedMs = Math.max(0, Date.now() - active.startedAtMs);
            if (active.firstTokenAtMs !== null) {
              this.ttftMs = Math.max(0, active.firstTokenAtMs - active.startedAtMs);
            } else {
              this.ttftMs = elapsedMs;
            }
            this.tokensPerSec =
              active.tokenCount > 0 && elapsedMs > 0
                ? (active.tokenCount / elapsedMs) * 1000
                : 0;
          }
          this.activeGeneration = null;
          this.isGenerating = false;
          this.emit();
          active.handlers.resolve();
        }
        return;
      }

      if (msg.type === 'error') {
        const category = msg.category ?? classifyLocalAiError(msg.error).category;
        if (typeof msg.requestId === 'number') {
          if (this.activeGeneration && this.activeGeneration.requestId === msg.requestId) {
            this.error = msg.error;
            this.errorCategory = category;
            const handlers = this.activeGeneration.handlers;
            this.activeGeneration = null;
            this.isGenerating = false;
            if (this.status === 'loading') {
              this.status = 'error';
              this.modelId = null;
              this.backend = null;
            }
            this.emit();
            handlers.reject(new Error(msg.error));
          }
          return;
        }
        if (!this.activeGeneration) {
          this.error = msg.error;
          this.errorCategory = category;
          this.isGenerating = false;
          if (this.status === 'loading') {
            this.status = 'error';
            this.modelId = null;
            this.backend = null;
          }
        }
        this.emit();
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

      const pendingHandlers = this.activeGeneration?.handlers ?? null;
      this.activeGeneration = null;
      this.isGenerating = false;
      this.status = 'error';
      this.error = errorMessage;
      this.errorCategory = classifyLocalAiError(errorMessage).category;
      this.modelId = null;
      this.backend = null;
      this.resolvePendingUnloads();
      worker.terminate?.();
      this.worker = null;
      this.emit();
      if (pendingHandlers) {
        pendingHandlers.reject(new Error(errorMessage));
      }
    };

    const workerEvents = worker as unknown as {
      addEventListener?: (type: string, listener: (ev: unknown) => void) => void;
    };
    if (typeof workerEvents.addEventListener === 'function') {
      workerEvents.addEventListener('error', (ev: unknown) =>
        handleWorkerFailure(ev, 'Assistant worker failed to load or execute.')
      );
      workerEvents.addEventListener('messageerror', (ev: unknown) =>
        handleWorkerFailure(ev, 'Assistant worker message deserialization error.')
      );
    }

    return this.worker;
  }

  /**
   * Lazily initializes the Qwen3.5 chat/codegen worker (defaults to Qwen3.5-2B)
   * or delegates to switchModel if already active on a different model.
   */
  init(modelOrKey?: string): void {
    const targetId = modelOrKey ? resolveQwen35ModelId(modelOrKey) : null;

    if (this.status === 'ready' || this.status === 'loading') {
      if (!targetId || targetId === (this.modelId ?? this.selectedModelId)) {
        return;
      }
      void this.switchModel(targetId);
      return;
    }

    if (targetId) {
      this.selectedModelId = targetId;
    }

    this.operationEpoch += 1;
    const w = this.ensureWorker();
    if (!w) {
      this.status = 'error';
      this.modelId = null;
      this.backend = null;
      this.error = 'Web Workers are unavailable in this environment.';
      this.errorCategory = 'unknown';
      this.emit();
      return;
    }

    this.error = null;
    this.errorCategory = null;
    this.status = 'loading';
    if (!this.downloadCancelled) {
      this.progress = 0;
    }
    this.downloadCancelled = false;
    this.modelId = null;
    this.backend = null;
    this.emit();
    w.postMessage({ type: 'init', modelId: this.selectedModelId });
  }

  async switchModel(modelOrKey: Qwen35ModelKey | Qwen35ModelId): Promise<void> {
    const targetId = resolveQwen35ModelId(modelOrKey);
    const currentTarget = this.modelId ?? this.selectedModelId;
    this.selectedModelId = targetId;

    if (this.status === 'ready' && this.modelId === targetId) {
      this.emit();
      return;
    }

    if (this.status === 'loading' && this.worker && currentTarget === targetId) {
      return;
    }

    if ((this.status === 'ready' || this.status === 'loading') && this.worker) {
      this.operationEpoch += 1;
      this.status = 'loading';
      this.progress = 0;
      this.modelId = null;
      this.backend = null;
      this.error = null;
      this.errorCategory = null;
      this.emit();
      this.worker.postMessage({ type: 'switch_model', modelId: targetId });
      return;
    }

    this.init(targetId);
  }

  generate(
    messages: ChatWorkerMessageInput[],
    onToken: (token: string) => void,
    modelOrKey?: string,
    options?: { maxNewTokens?: number }
  ): Promise<void> {
    if (modelOrKey !== undefined) {
      this.selectedModelId = resolveQwen35ModelId(modelOrKey);
    }

    this.operationEpoch += 1;
    const w = this.ensureWorker();
    if (!w) {
      return Promise.reject(new Error('Web Workers are unavailable in this environment.'));
    }

    if (
      this.status === 'idle' ||
      this.status === 'disposed' ||
      this.status === 'error' ||
      (this.modelId && this.modelId !== this.selectedModelId)
    ) {
      this.status = 'loading';
      if (!this.downloadCancelled) {
        this.progress = 0;
      }
      this.downloadCancelled = false;
      this.error = null;
      this.errorCategory = null;
      this.modelId = null;
      this.backend = null;
    }

    if (this.activeGeneration) {
      w.postMessage({ type: 'stop' });
      this.activeGeneration.handlers.resolve();
      this.activeGeneration = null;
    }

    const requestId = ++this.nextRequestId;
    this.isGenerating = true;
    this.emit();

    return new Promise<void>((resolve, reject) => {
      this.activeGeneration = {
        requestId,
        startedAtMs: Date.now(),
        firstTokenAtMs: null,
        tokenCount: 0,
        handlers: { onToken, resolve, reject },
      };
      w.postMessage({
        type: 'generate',
        requestId,
        messages,
        modelId: this.selectedModelId,
        ...(options?.maxNewTokens !== undefined ? { maxNewTokens: options.maxNewTokens } : {}),
      });
    });
  }

  stop(): void {
    if (!this.isGenerating && !this.activeGeneration) return;
    if (this.worker) {
      try {
        this.worker.postMessage({ type: 'stop' });
      } catch {
        // Ignore postMessage failure on stop
      }
    }
    const active = this.activeGeneration;
    this.activeGeneration = null;
    this.isGenerating = false;
    this.emit();
    if (active) {
      active.handlers.resolve();
    }
  }

  async unload(): Promise<void> {
    if (this.activeUnloadPromise && this.activeUnloadEpoch === this.operationEpoch) {
      return this.activeUnloadPromise;
    }

    const myEpoch = ++this.operationEpoch;
    this.activeUnloadEpoch = myEpoch;
    const wasLoading = this.status === 'loading';

    if (this.activeGeneration) {
      try {
        this.worker?.postMessage({ type: 'stop' });
      } catch {
        // Ignore postMessage failure on stop
      }
      const handlers = this.activeGeneration.handlers;
      this.activeGeneration = null;
      handlers.resolve();
    }

    this.status = 'idle';
    this.progress = 0;
    this.modelId = null;
    this.backend = null;
    this.loadTimeMs = null;
    this.isGenerating = false;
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
        this.status = 'idle';
        this.progress = 0;
        this.modelId = null;
        this.backend = null;
        this.loadTimeMs = null;
        this.isGenerating = false;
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
    if (this.status !== 'loading') {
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
      w.terminate?.();
      if (this.worker === w) {
        this.worker = null;
      }
      this.resolvePendingUnloads();
    }

    if (this.activeGeneration) {
      const handlers = this.activeGeneration.handlers;
      this.activeGeneration = null;
      handlers.reject(new Error('Model download or generation was cancelled.'));
    }

    this.status = 'idle';
    this.downloadCancelled = true;
    this.modelId = null;
    this.backend = null;
    this.isGenerating = false;
    this.error = null;
    this.errorCategory = null;
    this.emit();
  }

  retry(): void {
    this.error = null;
    this.errorCategory = null;
    this.init(this.selectedModelId);
  }
}

export const localChatClient = new LocalChatClient();
