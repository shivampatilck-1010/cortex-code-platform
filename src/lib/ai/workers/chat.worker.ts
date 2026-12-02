/// <reference lib="webworker" />

import {
  env,
  InterruptableStoppingCriteria,
  pipeline,
  TextStreamer,
} from '@huggingface/transformers';
import {
  configureHuggingFaceFetch,
  configureOnnxWasmCdn,
  createProgressTracker,
  detectInferenceBackend,
  isOomOrBadAllocError,
  type InferenceDevice,
  type InferenceDtype,
} from './hardware';

export const CHAT_MODEL_ID = 'onnx-community/Qwen2.5-Coder-1.5B-Instruct';
export const CHAT_FALLBACK_MODEL_ID = 'onnx-community/Qwen2.5-Coder-0.5B-Instruct';
export const IDLE_DISPOSE_MS = 10 * 60 * 1000;

export interface ChatWorkerMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type ChatWorkerRequest =
  | { type: 'init' }
  | { type: 'generate'; requestId: number; messages: ChatWorkerMessageInput[] }
  | { type: 'stop' };

export type ChatWorkerResponse =
  | { type: 'progress'; progress: number; status: string; modelId?: string }
  | { type: 'ready'; backend: InferenceDevice; modelId?: string }
  | { type: 'token'; requestId: number; token: string }
  | { type: 'done'; requestId: number }
  | { type: 'disposed' }
  | { type: 'error'; requestId?: number; error: string };

export interface ChatPipelineLike {
  (
    messages: ChatWorkerMessageInput[],
    options: {
      max_new_tokens: number;
      do_sample: boolean;
      streamer: unknown;
      stopping_criteria: StoppingCriteriaLike[];
    }
  ): Promise<unknown>;
  tokenizer: unknown;
  dispose: () => Promise<void> | void;
}

export interface StoppingCriteriaLike {
  interrupt: () => void;
  interrupted?: boolean;
}

export interface ChatWorkerControllerDeps {
  postMessage: (msg: ChatWorkerResponse) => void;
  createPipeline?: (
    task: 'text-generation',
    model: string,
    options: {
      device: InferenceDevice;
      dtype: InferenceDtype;
      progress_callback?: (info: Record<string, unknown>) => void;
    }
  ) => Promise<ChatPipelineLike>;
  createStreamer?: (
    tokenizer: unknown,
    options: {
      skip_prompt: boolean;
      skip_special_tokens: boolean;
      callback_function: (token: string) => void;
    }
  ) => unknown;
  createStoppingCriteria?: () => StoppingCriteriaLike;
  detectBackend?: typeof detectInferenceBackend;
  configureWasmCdn?: () => void;
  idleDisposeMs?: number;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
}

export function createChatWorkerController(deps: ChatWorkerControllerDeps) {
  let generatorInstance: ChatPipelineLike | null = null;
  let generatorPromise: Promise<ChatPipelineLike> | null = null;
  let activeBackend: InferenceDevice = 'wasm';
  let activeModelId: string = CHAT_MODEL_ID;
  let activeRequestId: number | null = null;
  let activeStoppingCriteria: StoppingCriteriaLike | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  const post = deps.postMessage;
  const detectBackend = deps.detectBackend ?? detectInferenceBackend;
  const configureWasmCdn =
    deps.configureWasmCdn ??
    (() => {
      configureOnnxWasmCdn(env);
      configureHuggingFaceFetch(env);
    });
  const idleDisposeMs = deps.idleDisposeMs ?? IDLE_DISPOSE_MS;
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((id) => clearTimeout(id));
  const createPipe =
    deps.createPipeline ??
    ((task, model, options) =>
      pipeline(task, model, options) as unknown as Promise<ChatPipelineLike>);
  const createStreamer =
    deps.createStreamer ??
    ((tokenizer, options) =>
      new TextStreamer(tokenizer as ConstructorParameters<typeof TextStreamer>[0], options));
  const createStoppingCriteria =
    deps.createStoppingCriteria ??
    (() => new InterruptableStoppingCriteria() as unknown as StoppingCriteriaLike);

  function clearIdleTimer() {
    if (idleTimer !== null) {
      clearTimer(idleTimer);
      idleTimer = null;
    }
  }

  function scheduleIdleDispose() {
    clearIdleTimer();
    idleTimer = setTimer(async () => {
      idleTimer = null;
      if (activeRequestId !== null) {
        scheduleIdleDispose();
        return;
      }
      if (generatorInstance) {
        const instanceToDispose = generatorInstance;
        generatorInstance = null;
        generatorPromise = null;
        try {
          await instanceToDispose.dispose();
        } catch {
          // Ignore disposal errors
        }
        post({ type: 'disposed' });
      }
    }, idleDisposeMs);
  }

  async function ensurePipeline(): Promise<ChatPipelineLike> {
    if (generatorInstance) {
      scheduleIdleDispose();
      return generatorInstance;
    }
    if (generatorPromise) return generatorPromise;

    const tracker = createProgressTracker();
    generatorPromise = (async () => {
      try {
        configureWasmCdn();
        const detected = await detectBackend();

        const loadAttempt = async (
          model: string,
          device: InferenceDevice,
          dtype: InferenceDtype
        ) => {
          tracker.reset();
          activeBackend = device;
          activeModelId = model;
          post({ type: 'progress', progress: 0, status: 'initializing', modelId: model });

          return createPipe('text-generation', model, {
            device,
            dtype,
            progress_callback: (info: Record<string, unknown>) => {
              const update = tracker.update(info);
              if (update) {
                post({ type: 'progress', progress: update.progress, status: update.status, modelId: model });
              }
            },
          });
        };

        let pipe: ChatPipelineLike | null = null;
        let lastErr: unknown = null;
        let tryFallbackOnWebGpu = false;

        try {
          pipe = await loadAttempt(CHAT_MODEL_ID, detected.device, detected.dtype);
        } catch (primaryErr) {
          lastErr = primaryErr;
          if (detected.device === 'webgpu') {
            if (isOomOrBadAllocError(primaryErr)) {
              // 1.5B OOM on WebGPU -> skip 1.5B WASM and try 0.5B on WebGPU first
              tryFallbackOnWebGpu = true;
            } else {
              // Non-OOM failure on WebGPU -> try 1.5B on WASM; if that fails, skip broken WebGPU
              try {
                pipe = await loadAttempt(CHAT_MODEL_ID, 'wasm', 'q4');
              } catch (wasm15bErr) {
                lastErr = wasm15bErr;
              }
            }
          }
        }

        if (!pipe) {
          // Fall back to 0.5B Instruct when 1.5B fails (e.g. Chrome std::bad_alloc / ERROR_CODE: 6)
          if (tryFallbackOnWebGpu) {
            try {
              pipe = await loadAttempt(CHAT_FALLBACK_MODEL_ID, 'webgpu', 'q4f16');
            } catch (fallbackGpuErr) {
              lastErr = fallbackGpuErr;
              pipe = await loadAttempt(CHAT_FALLBACK_MODEL_ID, 'wasm', 'q4');
            }
          } else {
            pipe = await loadAttempt(CHAT_FALLBACK_MODEL_ID, 'wasm', 'q4');
          }
        }

        if (!pipe) {
          throw lastErr instanceof Error ? lastErr : new Error('Failed to initialize assistant model');
        }

        generatorInstance = pipe;
        post({ type: 'progress', progress: 100, status: 'ready' });
        post({ type: 'ready', backend: activeBackend, modelId: activeModelId });
        scheduleIdleDispose();
        return pipe;
      } catch (err) {
        generatorPromise = null;
        generatorInstance = null;
        throw err;
      }
    })();

    return generatorPromise;
  }

  async function handleMessage(data: ChatWorkerRequest | null | undefined): Promise<void> {
    if (!data) return;

    if (data.type === 'init') {
      try {
        await ensurePipeline();
      } catch (err) {
        post({
          type: 'error',
          error: err instanceof Error ? err.message : 'Failed to initialize assistant model',
        });
      }
      return;
    }

    if (data.type === 'stop') {
      if (activeStoppingCriteria) {
        activeStoppingCriteria.interrupt();
      }
      return;
    }

    if (data.type === 'generate') {
      const { requestId, messages } = data;
      clearIdleTimer();
      if (activeStoppingCriteria) {
        activeStoppingCriteria.interrupt();
      }
      activeRequestId = requestId;
      const stopping = createStoppingCriteria();
      activeStoppingCriteria = stopping;

      try {
        const pipe = await ensurePipeline();
        clearIdleTimer();

        if (stopping.interrupted) {
          if (activeRequestId === requestId) {
            post({ type: 'done', requestId });
          }
          return;
        }

        const streamer = createStreamer(pipe.tokenizer, {
          skip_prompt: true,
          skip_special_tokens: true,
          callback_function: (token: string) => {
            if (activeRequestId === requestId && token) {
              post({ type: 'token', requestId, token });
            }
          },
        });

        await pipe(messages, {
          max_new_tokens: 512,
          do_sample: false,
          streamer,
          stopping_criteria: [stopping],
        });

        if (activeRequestId === requestId) {
          post({ type: 'done', requestId });
        }
      } catch (err) {
        post({
          type: 'error',
          requestId,
          error: err instanceof Error ? err.message : 'Generation failed',
        });
      } finally {
        if (activeRequestId === requestId) {
          activeRequestId = null;
        }
        if (activeStoppingCriteria === stopping) {
          activeStoppingCriteria = null;
        }
        scheduleIdleDispose();
      }
    }
  }

  return {
    handleMessage,
    getState: () => ({
      loaded: Boolean(generatorInstance),
      backend: activeBackend,
      modelId: activeModelId,
      activeRequestId,
      hasIdleTimer: idleTimer !== null,
    }),
  };
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  const controller = createChatWorkerController({
    postMessage: (msg) => self.postMessage(msg),
  });
  self.addEventListener('message', (event: MessageEvent<ChatWorkerRequest>) => {
    void controller.handleMessage(event.data);
  });
}
