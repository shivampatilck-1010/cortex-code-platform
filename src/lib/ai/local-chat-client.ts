import type { InferenceDevice } from './workers/hardware';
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
  isGenerating: boolean;
  error: string | null;
}

export interface ChatWorkerLike {
  postMessage: (msg: ChatWorkerRequest) => void;
  addEventListener: (type: 'message', listener: (ev: MessageEvent<ChatWorkerResponse>) => void) => void;
  terminate?: () => void;
}

interface ActiveGeneration {
  onToken: (token: string) => void;
  resolve: () => void;
  reject: (err: Error) => void;
}

export class LocalChatClient {
  private worker: ChatWorkerLike | null = null;
  private workerFactory?: () => ChatWorkerLike;

  private status: ChatModelStatus = 'idle';
  private progress = 0;
  private backend: InferenceDevice | null = null;
  private modelId: string | null = null;
  private isGenerating = false;
  private error: string | null = null;

  private nextRequestId = 0;
  private activeGeneration: { requestId: number; handlers: ActiveGeneration } | null = null;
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
      isGenerating: this.isGenerating,
      error: this.error,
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
        }
        if (this.status !== 'ready') {
          this.status = 'loading';
        }
        this.emit();
        return;
      }

      if (msg.type === 'ready') {
        this.status = 'ready';
        this.progress = 100;
        this.backend = msg.backend;
        this.modelId = msg.modelId ?? null;
        this.error = null;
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

      if (msg.type === 'token') {
        if (this.activeGeneration && this.activeGeneration.requestId === msg.requestId) {
          this.activeGeneration.handlers.onToken(msg.token);
        }
        return;
      }

      if (msg.type === 'done') {
        if (this.activeGeneration && this.activeGeneration.requestId === msg.requestId) {
          const handlers = this.activeGeneration.handlers;
          this.activeGeneration = null;
          this.isGenerating = false;
          this.emit();
          handlers.resolve();
        }
        return;
      }

      if (msg.type === 'error') {
        if (
          typeof msg.requestId === 'number' &&
          this.activeGeneration &&
          this.activeGeneration.requestId === msg.requestId
        ) {
          this.error = msg.error;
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
        } else {
          if (!this.activeGeneration) {
            this.error = msg.error;
            this.isGenerating = false;
            if (this.status === 'loading') {
              this.status = 'error';
              this.modelId = null;
              this.backend = null;
            }
          }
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

      const pendingHandlers = this.activeGeneration?.handlers ?? null;
      this.activeGeneration = null;
      this.isGenerating = false;
      this.status = 'error';
      this.error = errorMessage;
      this.modelId = null;
      this.backend = null;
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
   * Lazily initializes the 1.5B chat/codegen worker when the Assistant tab is opened
   * or when a prompt is submitted after idle disposal.
   */
  init(): void {
    if (this.status === 'ready' || this.status === 'loading') return;

    const w = this.ensureWorker();
    if (!w) {
      this.status = 'error';
      this.modelId = null;
      this.backend = null;
      this.error = 'Web Workers are unavailable in this environment.';
      this.emit();
      return;
    }

    this.error = null;
    this.status = 'loading';
    this.progress = 0;
    this.modelId = null;
    this.backend = null;
    this.emit();
    w.postMessage({ type: 'init' });
  }

  generate(
    messages: ChatWorkerMessageInput[],
    onToken: (token: string) => void
  ): Promise<void> {
    const w = this.ensureWorker();
    if (!w) {
      return Promise.reject(new Error('Web Workers are unavailable in this environment.'));
    }

    if (this.status === 'idle' || this.status === 'disposed' || this.status === 'error') {
      this.status = 'loading';
      this.progress = 0;
      this.error = null;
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
        handlers: { onToken, resolve, reject },
      };
      w.postMessage({
        type: 'generate',
        requestId,
        messages,
      });
    });
  }

  stop(): void {
    if (!this.worker || !this.isGenerating) return;
    this.worker.postMessage({ type: 'stop' });
  }
}

export const localChatClient = new LocalChatClient();
