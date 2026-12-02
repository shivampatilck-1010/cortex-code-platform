/// <reference lib="webworker" />

import { env, pipeline } from '@huggingface/transformers';
import { buildFimPrompt, sliceFimContext, stripControlTokens } from '../fim-helpers';
import {
  configureHuggingFaceFetch,
  configureOnnxWasmCdn,
  createProgressTracker,
  detectInferenceBackend,
  type InferenceDevice,
  type InferenceDtype,
} from './hardware';

export const INLINE_MODEL_ID = 'onnx-community/Qwen2.5-Coder-0.5B-Instruct';

export type InlineWorkerRequest =
  | { type: 'init' }
  | { type: 'complete'; prefix: string; suffix: string; requestId: number };

export type InlineWorkerResponse =
  | { type: 'progress'; progress: number; status: string }
  | { type: 'ready'; backend: InferenceDevice }
  | { type: 'result'; requestId: number; text: string }
  | { type: 'cancelled'; requestId: number }
  | { type: 'error'; requestId?: number; error: string };

export interface InlinePipelineLike {
  (
    prompt: string,
    options: {
      max_new_tokens: number;
      do_sample: boolean;
      return_full_text: boolean;
    }
  ): Promise<Array<{ generated_text?: unknown }> | { generated_text?: unknown }>;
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
}

export function createInlineWorkerController(deps: InlineWorkerControllerDeps) {
  let generatorInstance: InlinePipelineLike | null = null;
  let generatorPromise: Promise<InlinePipelineLike> | null = null;
  let activeBackend: InferenceDevice = 'wasm';
  let latestRequestId = 0;

  const post = deps.postMessage;
  const detectBackend = deps.detectBackend ?? detectInferenceBackend;
  const configureWasmCdn =
    deps.configureWasmCdn ??
    (() => {
      configureOnnxWasmCdn(env);
      configureHuggingFaceFetch(env);
    });
  const createPipe =
    deps.createPipeline ??
    ((task, model, options) =>
      pipeline(task, model, options) as unknown as Promise<InlinePipelineLike>);

  async function ensurePipeline(): Promise<InlinePipelineLike> {
    if (generatorInstance) return generatorInstance;
    if (generatorPromise) return generatorPromise;

    const tracker = createProgressTracker();
    generatorPromise = (async () => {
      try {
        configureWasmCdn();
        const detected = await detectBackend();

        const loadAttempt = async (device: InferenceDevice, dtype: InferenceDtype) => {
          tracker.reset();
          activeBackend = device;
          post({ type: 'progress', progress: 0, status: 'initializing' });

          return createPipe('text-generation', INLINE_MODEL_ID, {
            device,
            dtype,
            progress_callback: (info: Record<string, unknown>) => {
              const update = tracker.update(info);
              if (update) {
                post({ type: 'progress', progress: update.progress, status: update.status });
              }
            },
          });
        };

        let pipe: InlinePipelineLike;
        try {
          pipe = await loadAttempt(detected.device, detected.dtype);
        } catch (err) {
          if (detected.device === 'webgpu') {
            pipe = await loadAttempt('wasm', 'q4');
          } else {
            throw err;
          }
        }

        generatorInstance = pipe;
        post({ type: 'progress', progress: 100, status: 'ready' });
        post({ type: 'ready', backend: activeBackend });
        return pipe;
      } catch (err) {
        generatorPromise = null;
        generatorInstance = null;
        throw err;
      }
    })();

    return generatorPromise;
  }

  async function handleMessage(data: InlineWorkerRequest | null | undefined): Promise<void> {
    if (!data) return;

    if (data.type === 'init') {
      try {
        await ensurePipeline();
      } catch (err) {
        post({
          type: 'error',
          error: err instanceof Error ? err.message : 'Failed to initialize inline model',
        });
      }
      return;
    }

    if (data.type === 'complete') {
      const { prefix, suffix, requestId } = data;
      latestRequestId = Math.max(latestRequestId, requestId);

      try {
        const pipe = await ensurePipeline();

        if (requestId < latestRequestId) {
          post({ type: 'cancelled', requestId });
          return;
        }

        const sliced = sliceFimContext(prefix, suffix);
        const prompt = buildFimPrompt(sliced.prefix, sliced.suffix);

        const output = await pipe(prompt, {
          max_new_tokens: 48,
          do_sample: false,
          return_full_text: false,
        });

        if (requestId < latestRequestId) {
          post({ type: 'cancelled', requestId });
          return;
        }

        const rawText = Array.isArray(output)
          ? (output[0] as { generated_text?: unknown })?.generated_text
          : (output as { generated_text?: unknown })?.generated_text;

        const text = typeof rawText === 'string' ? stripControlTokens(rawText) : '';
        post({ type: 'result', requestId, text });
      } catch (err) {
        post({
          type: 'error',
          requestId,
          error: err instanceof Error ? err.message : 'Inline completion failed',
        });
      }
    }
  }

  return {
    handleMessage,
    getState: () => ({
      loaded: Boolean(generatorInstance),
      backend: activeBackend,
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
