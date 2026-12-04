/// <reference lib="webworker" />

import { env, pipeline } from '@huggingface/transformers';
import {
  buildPrefixSuffixMessages,
  buildPrefixSuffixPrompt,
  sliceFimContext,
  stripControlTokens,
} from '../fim-helpers';
import { INLINE_DEFAULT_MODEL_ID } from '../model-registry';
import {
  classifyLocalAiError,
  configureHuggingFaceFetch,
  configureOnnxWasmCdn,
  createProgressTracker,
  detectInferenceBackend,
  type InferenceDevice,
  type InferenceDtype,
  type LocalAiErrorCategory,
} from './hardware';

export const INLINE_MODEL_ID = INLINE_DEFAULT_MODEL_ID;

export type InlineWorkerRequest =
  | { type: 'init' }
  | { type: 'complete'; prefix: string; suffix: string; requestId: number; language?: string }
  | { type: 'unload' }
  | { type: 'cancel_download' };

export interface InlineCompletionMetrics {
  ttftMs: number;
  totalMs: number;
  tokensPerSec: number;
  generatedTokens: number;
}

export type InlineWorkerResponse =
  | { type: 'progress'; progress: number; status: string; modelId?: string }
  | { type: 'ready'; backend: InferenceDevice; modelId?: string; loadTimeMs?: number }
  | { type: 'result'; requestId: number; text: string; metrics?: InlineCompletionMetrics }
  | { type: 'cancelled'; requestId: number }
  | { type: 'unloaded' }
  | { type: 'download_cancelled' }
  | { type: 'error'; requestId?: number; error: string; category?: LocalAiErrorCategory };

export interface InlinePipelineLike {
  (
    prompt: string,
    options: {
      max_new_tokens: number;
      do_sample: boolean;
      return_full_text: boolean;
    }
  ): Promise<Array<{ generated_text?: unknown }> | { generated_text?: unknown }>;
  tokenizer?: {
    apply_chat_template?: (
      conversation: Array<{ role: string; content: string }>,
      options?: Record<string, unknown>
    ) => unknown;
  };
  dispose?: () => Promise<void> | void;
}

export interface InlineWorkerControllerDeps {
  postMessage: (msg: InlineWorkerResponse) => void;
  createPipeline?: (
    task: 'text-generation',
    model: string,
    options: {
      device: InferenceDevice;
      dtype: InferenceDtype;
      progress_callback?: (info: Record<string, unknown>) => void;
    }
  ) => Promise<InlinePipelineLike>;
  detectBackend?: typeof detectInferenceBackend;
  configureWasmCdn?: () => void;
  now?: () => number;
}

export function createInlineWorkerController(deps: InlineWorkerControllerDeps) {
  let generatorInstance: InlinePipelineLike | null = null;
  let generatorPromise: Promise<InlinePipelineLike> | null = null;
  let activeBackend: InferenceDevice = 'wasm';
  let latestRequestId = 0;

  let loadEpoch = 0;
  let cancelledEpoch: number | null = null;
  let cancelNotifiedEpoch: number | null = null;
  let disposingPromise: Promise<void> | null = null;
  let activeAbortController: AbortController | null = null;

  const post = deps.postMessage;
  const now = deps.now ?? (() => Date.now());
  const detectBackend = deps.detectBackend ?? detectInferenceBackend;
  const configureWasmCdn =
    deps.configureWasmCdn ??
    (() => {
      configureOnnxWasmCdn(env);
      configureHuggingFaceFetch(env, () => activeAbortController?.signal);
    });
  const createPipe =
    deps.createPipeline ??
    ((task, model, options) =>
      pipeline(task, model, options) as unknown as Promise<InlinePipelineLike>);

  async function disposeCurrentPipeline(): Promise<void> {
    if (disposingPromise) {
      await disposingPromise;
      return;
    }

    const instance = generatorInstance;
    generatorInstance = null;
    activeBackend = 'wasm';

    if (!instance || typeof instance.dispose !== 'function') {
      return;
    }

    const p = (async () => {
      try {
        await instance.dispose?.();
      } catch {
        // Ignore disposal errors
      }
    })();

    disposingPromise = p;
    try {
      await p;
    } finally {
      if (disposingPromise === p) {
        disposingPromise = null;
      }
    }
  }

  async function ensurePipeline(): Promise<InlinePipelineLike> {
    if (disposingPromise) {
      await disposingPromise;
    }
    if (generatorInstance) return generatorInstance;
    if (generatorPromise) return generatorPromise;

    const myEpoch = loadEpoch;
    const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    activeAbortController = abortController;
    const tracker = createProgressTracker();
    const loadStartMs = now();

    const isEpochCancelled = () =>
      loadEpoch !== myEpoch ||
      cancelledEpoch === myEpoch ||
      Boolean(abortController?.signal.aborted);

    const notifyCancelledOnce = () => {
      if (cancelNotifiedEpoch !== myEpoch) {
        cancelNotifiedEpoch = myEpoch;
        post({ type: 'download_cancelled' });
      }
    };

    let myPromise: Promise<InlinePipelineLike> | null = null;
    myPromise = (async () => {
      try {
        configureWasmCdn();
        const detected = await detectBackend();
        if (isEpochCancelled()) {
          notifyCancelledOnce();
          throw new Error('download_cancelled');
        }

        const loadAttempt = async (device: InferenceDevice, dtype: InferenceDtype) => {
          if (isEpochCancelled()) {
            throw new Error('download_cancelled');
          }
          tracker.reset();
          activeBackend = device;
          post({
            type: 'progress',
            progress: 0,
            status: 'initializing',
            modelId: INLINE_MODEL_ID,
          });

          return createPipe('text-generation', INLINE_MODEL_ID, {
            device,
            dtype,
            progress_callback: (info: Record<string, unknown>) => {
              if (isEpochCancelled()) return;
              const update = tracker.update(info);
              if (update) {
                post({
                  type: 'progress',
                  progress: update.progress,
                  status: update.status,
                  modelId: INLINE_MODEL_ID,
                });
              }
            },
          });
        };

        let pipe: InlinePipelineLike;
        try {
          pipe = await loadAttempt(detected.device, detected.dtype);
        } catch (err) {
          if (isEpochCancelled()) {
            notifyCancelledOnce();
            throw err;
          }
          if (detected.device === 'webgpu') {
            pipe = await loadAttempt('wasm', 'q4');
          } else {
            throw err;
          }
        }

        if (isEpochCancelled()) {
          try {
            await pipe.dispose?.();
          } catch {
            // Ignore disposal errors on cancelled load
          }
          notifyCancelledOnce();
          throw new Error('download_cancelled');
        }

        const loadTimeMs = Math.max(0, now() - loadStartMs);
        generatorInstance = pipe;
        post({
          type: 'progress',
          progress: 100,
          status: 'ready',
          modelId: INLINE_MODEL_ID,
        });
        post({
          type: 'ready',
          backend: activeBackend,
          modelId: INLINE_MODEL_ID,
          loadTimeMs,
        });
        return pipe;
      } catch (err) {
        if (isEpochCancelled()) {
          notifyCancelledOnce();
        }
        if (generatorPromise === myPromise) {
          generatorPromise = null;
          generatorInstance = null;
        }
        throw err;
      } finally {
        if (generatorPromise === myPromise) {
          generatorPromise = null;
        }
        if (activeAbortController === abortController) {
          activeAbortController = null;
        }
      }
    })();

    generatorPromise = myPromise;
    return myPromise;
  }

  async function handleMessage(data: InlineWorkerRequest | null | undefined): Promise<void> {
    if (!data) return;

    if (data.type === 'unload') {
      const prevEpoch = loadEpoch;
      cancelledEpoch = prevEpoch;
      cancelNotifiedEpoch = prevEpoch;
      loadEpoch += 1;
      latestRequestId += 1;
      activeAbortController?.abort();
      generatorPromise = null;
      await disposeCurrentPipeline();
      generatorInstance = null;
      generatorPromise = null;
      activeBackend = 'wasm';
      post({ type: 'unloaded' });
      return;
    }

    if (data.type === 'cancel_download') {
      if (generatorPromise !== null) {
        const prevEpoch = loadEpoch;
        cancelledEpoch = prevEpoch;
        loadEpoch += 1;
        activeAbortController?.abort();
        generatorPromise = null;
        if (cancelNotifiedEpoch !== prevEpoch) {
          cancelNotifiedEpoch = prevEpoch;
          post({ type: 'download_cancelled' });
        }
      }
      return;
    }

    if (data.type === 'init') {
      try {
        await ensurePipeline();
      } catch (err) {
        const classified = classifyLocalAiError(err);
        if (classified.category !== 'cancelled') {
          post({
            type: 'error',
            error: classified.userMessage || classified.message,
            category: classified.category,
          });
        }
      }
      return;
    }

    if (data.type === 'complete') {
      const { prefix, suffix, requestId, language } = data;
      latestRequestId = Math.max(latestRequestId, requestId);

      try {
        const pipe = await ensurePipeline();

        if (requestId < latestRequestId) {
          post({ type: 'cancelled', requestId });
          return;
        }

        const sliced = sliceFimContext(prefix, suffix);
        const messages = buildPrefixSuffixMessages(sliced.prefix, sliced.suffix, language);

        let prompt: string;
        if (typeof pipe.tokenizer?.apply_chat_template === 'function') {
          const templated = pipe.tokenizer.apply_chat_template(messages, {
            tokenize: false,
            add_generation_prompt: true,
            enable_thinking: false,
          });
          prompt =
            typeof templated === 'string'
              ? templated
              : buildPrefixSuffixPrompt(sliced.prefix, sliced.suffix, language);
        } else {
          prompt = buildPrefixSuffixPrompt(sliced.prefix, sliced.suffix, language);
        }

        const inferStartMs = now();
        const output = await pipe(prompt, {
          max_new_tokens: 48,
          do_sample: false,
          return_full_text: false,
        });
        const inferEndMs = now();

        if (requestId < latestRequestId) {
          post({ type: 'cancelled', requestId });
          return;
        }

        const rawText = Array.isArray(output)
          ? (output[0] as { generated_text?: unknown })?.generated_text
          : (output as { generated_text?: unknown })?.generated_text;

        const text = typeof rawText === 'string' ? stripControlTokens(rawText) : '';
        const totalMs = Math.max(0, inferEndMs - inferStartMs);
        const generatedTokens = text.length > 0 ? Math.max(1, Math.ceil(text.length / 4)) : 0;
        const tokensPerSec =
          generatedTokens > 0 && totalMs > 0 ? (generatedTokens / totalMs) * 1000 : 0;

        post({
          type: 'result',
          requestId,
          text,
          metrics: {
            ttftMs: totalMs,
            totalMs,
            tokensPerSec,
            generatedTokens,
          },
        });
      } catch (err) {
        const classified = classifyLocalAiError(err);
        if (classified.category === 'cancelled' || requestId < latestRequestId) {
          post({ type: 'cancelled', requestId });
        } else {
          post({
            type: 'error',
            requestId,
            error: classified.userMessage || classified.message,
            category: classified.category,
          });
        }
      }
    }
  }

  return {
    handleMessage,
    getState: () => ({
      loaded: Boolean(generatorInstance),
      backend: activeBackend,
      modelId: INLINE_MODEL_ID,
      latestRequestId,
    }),
  };
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  const controller = createInlineWorkerController({
    postMessage: (msg) => self.postMessage(msg),
  });
  self.addEventListener('message', (event: MessageEvent<InlineWorkerRequest>) => {
    void controller.handleMessage(event.data);
  });
}
