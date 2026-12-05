/// <reference lib="webworker" />

import {
  env,
  InterruptableStoppingCriteria,
  pipeline,
  TextStreamer,
} from '@huggingface/transformers';
import { CHAT_DEFAULT_MODEL_ID, resolveQwen35ModelId } from '../model-registry';
import {
  classifyLocalAiError,
  configureHuggingFaceFetch,
  configureOnnxWasmCdn,
  createProgressTracker,
  detectInferenceBackend,
  isOomOrBadAllocError,
  type InferenceDevice,
  type InferenceDtype,
  type LocalAiErrorCategory,
} from './hardware';

export const CHAT_MODEL_ID = CHAT_DEFAULT_MODEL_ID;
export const IDLE_DISPOSE_MS = 10 * 60 * 1000;
export const DEFAULT_CHAT_MAX_NEW_TOKENS = 1024;
export const MAX_CHAT_MAX_NEW_TOKENS = 2048;

export interface ChatWorkerMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type ChatWorkerRequest =
  | { type: 'init'; modelId?: string }
  | { type: 'switch_model'; modelId: string }
  | {
      type: 'generate';
      requestId: number;
      messages: ChatWorkerMessageInput[];
      modelId?: string;
      maxNewTokens?: number;
    }
  | { type: 'stop' }
  | { type: 'unload' }
  | { type: 'cancel_download' };

export interface ChatGenerationMetrics {
  ttftMs: number;
  totalMs: number;
  tokensPerSec: number;
  generatedTokens: number;
}

export type ChatWorkerResponse =
  | { type: 'progress'; progress: number; status: string; modelId?: string }
  | { type: 'ready'; backend: InferenceDevice; modelId?: string; loadTimeMs?: number }
  | { type: 'token'; requestId: number; token: string }
  | { type: 'done'; requestId: number; metrics?: ChatGenerationMetrics }
  | { type: 'disposed' }
  | { type: 'unloaded' }
  | { type: 'download_cancelled'; modelId?: string }
  | { type: 'error'; requestId?: number; error: string; category?: LocalAiErrorCategory };

export interface ChatPipelineLike {
  (
    messages: ChatWorkerMessageInput[],
    options: {
      max_new_tokens: number;
      do_sample: boolean;
      use_cache?: boolean;
      streamer: unknown;
      stopping_criteria: StoppingCriteriaLike[];
      tokenizer_encode_kwargs?: Record<string, unknown>;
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
  now?: () => number;
}

const OPEN_THINK_TAG = '<think>';
const CLOSE_THINK_TAG = '</think>';

function createStreamThinkSuppressor(onVisibleToken: (token: string) => void) {
  let inThink = false;
  let justClosedThink = false;
  let pendingTagBuffer = '';

  function push(chunk: string) {
    if (!chunk) return;
    let visibleOut = '';

    for (let i = 0; i < chunk.length; i += 1) {
      const ch = chunk[i];

      if (inThink) {
        if (pendingTagBuffer.length > 0) {
          const candidate = pendingTagBuffer + ch;
          if (CLOSE_THINK_TAG.startsWith(candidate.toLowerCase())) {
            pendingTagBuffer = candidate;
            if (pendingTagBuffer.length === CLOSE_THINK_TAG.length) {
              pendingTagBuffer = '';
              inThink = false;
              justClosedThink = true;
            }
          } else {
            pendingTagBuffer = ch === '<' ? '<' : '';
          }
        } else if (ch === '<') {
          pendingTagBuffer = '<';
        }
        continue;
      }

      if (justClosedThink) {
        if (ch === '\n' || ch === '\r') {
          continue;
        }
        justClosedThink = false;
      }

      if (pendingTagBuffer.length > 0) {
        const candidate = pendingTagBuffer + ch;
        if (OPEN_THINK_TAG.startsWith(candidate.toLowerCase())) {
          pendingTagBuffer = candidate;
          if (pendingTagBuffer.length === OPEN_THINK_TAG.length) {
            pendingTagBuffer = '';
            inThink = true;
          }
        } else {
          visibleOut += pendingTagBuffer;
          if (ch === '<') {
            pendingTagBuffer = '<';
          } else {
            pendingTagBuffer = '';
            visibleOut += ch;
          }
        }
      } else if (ch === '<') {
        pendingTagBuffer = '<';
      } else {
        visibleOut += ch;
      }
    }

    if (visibleOut.length > 0) {
      onVisibleToken(visibleOut);
    }
  }

  function flush() {
    if (!inThink && pendingTagBuffer.length > 0) {
      const remainder = pendingTagBuffer;
      pendingTagBuffer = '';
      onVisibleToken(remainder);
    } else {
      pendingTagBuffer = '';
    }
  }

  return { push, flush };
}

export function createChatWorkerController(deps: ChatWorkerControllerDeps) {
  let generatorInstance: ChatPipelineLike | null = null;
  let generatorPromise: Promise<ChatPipelineLike> | null = null;
  let activeBackend: InferenceDevice = 'wasm';
  let activeModelId: string = CHAT_MODEL_ID;
  let loadingModelId: string | null = null;
  let activeRequestId: number | null = null;
  let activeStoppingCriteria: StoppingCriteriaLike | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  let loadEpoch = 0;
  let cancelSeq = 0;
  let cancelNotifiedSeq: number | null = null;
  let cancelledEpoch: number | null = null;
  let cancelNotifiedEpoch: number | null = null;
  let idleEpoch = 0;
  let pendingLoadCount = 0;
  let pendingLoadModelId: string | null = null;
  let disposingPromise: Promise<void> | null = null;
  let activeGeneratePromise: Promise<void> | null = null;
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

  function resolveTargetModel(requestedModelId?: string): string {
    return resolveQwen35ModelId(requestedModelId ?? activeModelId);
  }

  function clearIdleTimer() {
    if (idleTimer !== null) {
      clearTimer(idleTimer);
      idleTimer = null;
    }
  }

  async function disposeCurrentPipeline(): Promise<void> {
    if (disposingPromise) {
      await disposingPromise;
      return;
    }

    const p = (async () => {
      clearIdleTimer();
      if (activeStoppingCriteria) {
        activeStoppingCriteria.interrupt();
      }
      if (activeGeneratePromise) {
        try {
          await activeGeneratePromise;
        } catch {
          // Ignore generation error during disposal
        }
      }

      const instance = generatorInstance;
      generatorInstance = null;
      if (instance && typeof instance.dispose === 'function') {
        try {
          await instance.dispose();
        } catch {
          // Ignore disposal errors
        }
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

  function notifyCancelSeqOnce(seq: number, modelId: string) {
    if (cancelNotifiedSeq !== seq) {
      cancelNotifiedSeq = seq;
      post({ type: 'download_cancelled', modelId });
    }
  }

  function scheduleIdleDispose() {
    clearIdleTimer();
    const myIdleEpoch = idleEpoch;
    idleTimer = setTimer(async () => {
      idleTimer = null;
      if (idleEpoch !== myIdleEpoch) {
        return;
      }
      if (
        activeRequestId !== null ||
        activeGeneratePromise !== null ||
        disposingPromise !== null ||
        generatorPromise !== null ||
        pendingLoadCount > 0
      ) {
        scheduleIdleDispose();
        return;
      }
      if (generatorInstance) {
        const instanceToDispose = generatorInstance;
        generatorInstance = null;
        generatorPromise = null;
        const p = (async () => {
          try {
            await instanceToDispose.dispose();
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
        if (idleEpoch === myIdleEpoch && generatorInstance === null && generatorPromise === null) {
          post({ type: 'disposed' });
        }
      }
    }, idleDisposeMs);
  }

  async function ensurePipeline(
    requestedModelId?: string,
    entryCancelSeq = cancelSeq
  ): Promise<ChatPipelineLike> {
    const targetModelId = resolveTargetModel(requestedModelId);
    idleEpoch += 1;
    clearIdleTimer();

    if (cancelSeq !== entryCancelSeq) {
      notifyCancelSeqOnce(cancelSeq, targetModelId);
      throw new Error('download_cancelled');
    }

    pendingLoadCount += 1;
    pendingLoadModelId = targetModelId;
    try {
      if (disposingPromise) {
        await disposingPromise;
        if (cancelSeq !== entryCancelSeq) {
          notifyCancelSeqOnce(cancelSeq, targetModelId);
          throw new Error('download_cancelled');
        }
      }

      if (generatorInstance) {
        if (activeModelId === targetModelId) {
          scheduleIdleDispose();
          return generatorInstance;
        }
        await disposeCurrentPipeline();
        if (cancelSeq !== entryCancelSeq) {
          notifyCancelSeqOnce(cancelSeq, targetModelId);
          throw new Error('download_cancelled');
        }
      }

      if (generatorPromise) {
        if (loadingModelId === targetModelId) {
          return generatorPromise;
        }
        const prevEpoch = loadEpoch;
        cancelledEpoch = prevEpoch;
        cancelNotifiedEpoch = prevEpoch;
        loadEpoch += 1;
        activeAbortController?.abort();
        generatorPromise = null;
        if (disposingPromise) {
          await disposingPromise;
          if (cancelSeq !== entryCancelSeq) {
            notifyCancelSeqOnce(cancelSeq, targetModelId);
            throw new Error('download_cancelled');
          }
        }
      }
    } finally {
      pendingLoadCount = Math.max(0, pendingLoadCount - 1);
      if (pendingLoadCount === 0) {
        pendingLoadModelId = null;
      }
    }

    if (cancelSeq !== entryCancelSeq) {
      notifyCancelSeqOnce(cancelSeq, targetModelId);
      throw new Error('download_cancelled');
    }

    const myEpoch = loadEpoch;
    loadingModelId = targetModelId;
    activeModelId = targetModelId;
    const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    activeAbortController = abortController;
    const tracker = createProgressTracker();
    const loadStartMs = now();

    const isEpochCancelled = () =>
      loadEpoch !== myEpoch ||
      cancelledEpoch === myEpoch ||
      cancelSeq !== entryCancelSeq ||
      Boolean(abortController?.signal.aborted);

    const notifyCancelledOnce = () => {
      if (cancelSeq !== entryCancelSeq) {
        notifyCancelSeqOnce(cancelSeq, targetModelId);
        return;
      }
      if (cancelNotifiedEpoch !== myEpoch) {
        cancelNotifiedEpoch = myEpoch;
        post({ type: 'download_cancelled', modelId: targetModelId });
      }
    };

    let myPromise: Promise<ChatPipelineLike> | null = null;
    myPromise = (async () => {
      try {
        configureWasmCdn();
        const detected = await detectBackend();
        if (isEpochCancelled()) {
          notifyCancelledOnce();
          throw new Error('download_cancelled');
        }

        const loadAttempt = async (
          model: string,
          device: InferenceDevice,
          dtype: InferenceDtype
        ) => {
          if (isEpochCancelled()) {
            throw new Error('download_cancelled');
          }
          tracker.reset();
          activeBackend = device;
          activeModelId = model;
          post({ type: 'progress', progress: 0, status: 'initializing', modelId: model });

          return createPipe('text-generation', model, {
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
                  modelId: model,
                });
              }
            },
          });
        };

        let pipe: ChatPipelineLike;
        try {
          pipe = await loadAttempt(targetModelId, detected.device, detected.dtype);
        } catch (primaryErr) {
          if (isEpochCancelled()) {
            notifyCancelledOnce();
            throw primaryErr;
          }
          if (detected.device === 'webgpu') {
            if (isOomOrBadAllocError(primaryErr)) {
              throw primaryErr;
            }
            pipe = await loadAttempt(targetModelId, 'wasm', 'q4');
          } else {
            throw primaryErr;
          }
        }

        if (isEpochCancelled()) {
          try {
            await pipe.dispose();
          } catch {
            // Ignore disposal errors
          }
          notifyCancelledOnce();
          throw new Error('download_cancelled');
        }

        const loadTimeMs = Math.max(0, now() - loadStartMs);
        generatorInstance = pipe;
        activeModelId = targetModelId;
        post({
          type: 'progress',
          progress: 100,
          status: 'ready',
          modelId: activeModelId,
        });
        post({
          type: 'ready',
          backend: activeBackend,
          modelId: activeModelId,
          loadTimeMs,
        });
        scheduleIdleDispose();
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
        if (loadingModelId === targetModelId && generatorPromise === null) {
          loadingModelId = null;
        }
        if (activeAbortController === abortController) {
          activeAbortController = null;
        }
      }
    })();

    generatorPromise = myPromise;
    return myPromise;
  }

  async function handleMessage(data: ChatWorkerRequest | null | undefined): Promise<void> {
    if (!data) return;

    if (data.type === 'unload') {
      idleEpoch += 1;
      clearIdleTimer();
      if (activeStoppingCriteria) {
        activeStoppingCriteria.interrupt();
      }
      cancelSeq += 1;
      cancelNotifiedSeq = cancelSeq;
      const prevEpoch = loadEpoch;
      cancelledEpoch = prevEpoch;
      cancelNotifiedEpoch = prevEpoch;
      loadEpoch += 1;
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
      if (generatorPromise !== null || pendingLoadCount > 0) {
        cancelSeq += 1;
        const currentCancelSeq = cancelSeq;
        const targetId = pendingLoadModelId ?? loadingModelId ?? activeModelId;
        const prevEpoch = loadEpoch;
        cancelledEpoch = prevEpoch;
        loadEpoch += 1;
        activeAbortController?.abort();
        generatorPromise = null;
        if (cancelNotifiedEpoch !== prevEpoch) {
          cancelNotifiedEpoch = prevEpoch;
        }
        notifyCancelSeqOnce(currentCancelSeq, targetId);
      }
      return;
    }

    if (data.type === 'init') {
      const entryCancelSeq = cancelSeq;
      try {
        await ensurePipeline(data.modelId, entryCancelSeq);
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

    if (data.type === 'switch_model') {
      const entryCancelSeq = cancelSeq;
      const targetModelId = resolveTargetModel(data.modelId);
      pendingLoadCount += 1;
      pendingLoadModelId = targetModelId;
      try {
        if (activeStoppingCriteria) {
          activeStoppingCriteria.interrupt();
        }
        if (activeGeneratePromise) {
          try {
            await activeGeneratePromise;
          } catch {
            // Ignore generation error while switching
          }
        }
        if (cancelSeq !== entryCancelSeq) {
          notifyCancelSeqOnce(cancelSeq, targetModelId);
          return;
        }
        await ensurePipeline(targetModelId, entryCancelSeq);
      } catch (err) {
        const classified = classifyLocalAiError(err);
        if (classified.category !== 'cancelled') {
          post({
            type: 'error',
            error: classified.userMessage || classified.message,
            category: classified.category,
          });
        }
      } finally {
        pendingLoadCount = Math.max(0, pendingLoadCount - 1);
        if (pendingLoadCount === 0) {
          pendingLoadModelId = null;
        }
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
      const { requestId, messages, modelId } = data;
      const entryCancelSeq = cancelSeq;
      clearIdleTimer();
      if (activeStoppingCriteria) {
        activeStoppingCriteria.interrupt();
      }
      const prevGenerate = activeGeneratePromise;
      activeRequestId = requestId;
      const stopping = createStoppingCriteria();
      activeStoppingCriteria = stopping;

      const genRun = (async () => {
        try {
          if (prevGenerate) {
            try {
              await prevGenerate;
            } catch {
              // Ignore prior generation error before starting superseding request
            }
          }
          const pipe = await ensurePipeline(modelId, entryCancelSeq);
          clearIdleTimer();

          if (stopping.interrupted) {
            if (activeRequestId === requestId) {
              post({
                type: 'done',
                requestId,
                metrics: { ttftMs: 0, totalMs: 0, tokensPerSec: 0, generatedTokens: 0 },
              });
            }
            return;
          }

          const genStartMs = now();
          let firstTokenMs: number | null = null;
          let tokenCount = 0;

          const emitVisibleToken = (visible: string) => {
            if (!visible || activeRequestId !== requestId) return;
            if (firstTokenMs === null) {
              firstTokenMs = now();
            }
            tokenCount += 1;
            post({ type: 'token', requestId, token: visible });
          };

          const suppressor = createStreamThinkSuppressor(emitVisibleToken);

          const streamer = createStreamer(pipe.tokenizer, {
            skip_prompt: true,
            skip_special_tokens: true,
            callback_function: (token: string) => {
              if (activeRequestId === requestId && token) {
                suppressor.push(token);
              }
            },
          });

          const requestedMaxNewTokens =
            typeof data.maxNewTokens === 'number' &&
            Number.isFinite(data.maxNewTokens) &&
            data.maxNewTokens > 0
              ? Math.min(MAX_CHAT_MAX_NEW_TOKENS, Math.max(1, Math.floor(data.maxNewTokens)))
              : DEFAULT_CHAT_MAX_NEW_TOKENS;

          await pipe(messages, {
            max_new_tokens: requestedMaxNewTokens,
            do_sample: false,
            use_cache: true,
            streamer,
            stopping_criteria: [stopping],
            tokenizer_encode_kwargs: { enable_thinking: false },
          });

          suppressor.flush();

          const genEndMs = now();
          const totalMs = Math.max(0, genEndMs - genStartMs);
          const ttftMs = firstTokenMs !== null ? Math.max(0, firstTokenMs - genStartMs) : totalMs;
          const tokensPerSec =
            tokenCount > 0 && totalMs > 0 ? (tokenCount / totalMs) * 1000 : 0;

          if (activeRequestId === requestId) {
            post({
              type: 'done',
              requestId,
              metrics: {
                ttftMs,
                totalMs,
                tokensPerSec,
                generatedTokens: tokenCount,
              },
            });
          }
        } catch (err) {
          const classified = classifyLocalAiError(err);
          if (classified.category !== 'cancelled') {
            post({
              type: 'error',
              requestId,
              error: classified.userMessage || classified.message,
              category: classified.category,
            });
          }
        } finally {
          if (activeRequestId === requestId) {
            activeRequestId = null;
          }
          if (activeStoppingCriteria === stopping) {
            activeStoppingCriteria = null;
          }
          if (generatorInstance !== null) {
            scheduleIdleDispose();
          }
        }
      })();

      activeGeneratePromise = genRun;
      try {
        await genRun;
      } finally {
        if (activeGeneratePromise === genRun) {
          activeGeneratePromise = null;
        }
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
