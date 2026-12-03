import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildFimPrompt,
  sliceFimContext,
  stripControlTokens,
} from '../src/lib/ai/fim-helpers';
import { tokenizeCode } from '../src/lib/ai/syntax-highlight';
import {
  configureHuggingFaceFetch,
  configureOnnxWasmCdn,
  createNoReferrerHfFetch,
  createProgressTracker,
  DEFAULT_ORT_WEB_VERSION,
  detectInferenceBackend,
  isHuggingFaceUrl,
  isOomOrBadAllocError,
} from '../src/lib/ai/workers/hardware';
import {
  INLINE_DEBOUNCE_MS,
  LocalInlineClient,
  type WorkerLike,
} from '../src/lib/ai/local-inline-client';
import {
  createInlineWorkerController,
  INLINE_MODEL_ID,
  type InlinePipelineLike,
  type InlineWorkerRequest,
  type InlineWorkerResponse,
} from '../src/lib/ai/workers/inline.worker';
import {
  LocalChatClient,
  type ChatWorkerLike,
} from '../src/lib/ai/local-chat-client';
import {
  CHAT_FALLBACK_MODEL_ID,
  CHAT_MODEL_ID,
  createChatWorkerController,
  IDLE_DISPOSE_MS,
  type ChatPipelineLike,
  type ChatWorkerRequest,
  type ChatWorkerResponse,
  type StoppingCriteriaLike,
} from '../src/lib/ai/workers/chat.worker';
import {
  getChatStoreMessages,
  resetChatStoreForTesting,
  subscribeChatStore,
  updateChatStore,
  type ChatMessage,
} from '../src/lib/ai/chat-store';
import { isPreviewableWebFile } from '../src/components/layout/CortexIdeShell';
import {
  detectEmojisInText,
  TestHarness,
  type TierExecutionResult,
} from './test-utils';

function createMockInlineWorker() {
  const listenersByType = new Map<string, Array<(ev: unknown) => void>>();
  const posted: InlineWorkerRequest[] = [];
  let terminated = false;

  const worker: WorkerLike = {
    postMessage: (msg) => {
      posted.push(msg);
    },
    addEventListener: (type, listener) => {
      const list = listenersByType.get(type) ?? [];
      list.push(listener as (ev: unknown) => void);
      listenersByType.set(type, list);
    },
    terminate: () => {
      terminated = true;
    },
  };

  const emit = (data: InlineWorkerResponse) => {
    for (const l of listenersByType.get('message') ?? []) {
      l({ data } as MessageEvent<InlineWorkerResponse>);
    }
  };

  const emitError = (message: string, type: 'error' | 'messageerror' = 'error') => {
    for (const l of listenersByType.get(type) ?? []) {
      l({ type, message });
    }
  };

  return { worker, posted, emit, emitError, isTerminated: () => terminated };
}

function createMockChatWorker() {
  const listenersByType = new Map<string, Array<(ev: unknown) => void>>();
  const posted: ChatWorkerRequest[] = [];
  let terminated = false;

  const worker: ChatWorkerLike = {
    postMessage: (msg) => {
      posted.push(msg);
    },
    addEventListener: (type, listener) => {
      const list = listenersByType.get(type) ?? [];
      list.push(listener as (ev: unknown) => void);
      listenersByType.set(type, list);
    },
    terminate: () => {
      terminated = true;
    },
  };

  const emit = (data: ChatWorkerResponse) => {
    for (const l of listenersByType.get('message') ?? []) {
      l({ data } as MessageEvent<ChatWorkerResponse>);
    }
  };

  const emitError = (message: string, type: 'error' | 'messageerror' = 'error') => {
    for (const l of listenersByType.get(type) ?? []) {
      l({ type, message });
    }
  };

  return { worker, posted, emit, emitError, isTerminated: () => terminated };
}

export async function runLocalAiAssistantSuite(
  projectRoot = process.cwd()
): Promise<TierExecutionResult> {
  const harness = new TestHarness('Tier 6 - Local AI Assistant');

  // LAI.1: Startup Non-Init & SSR Safety
  harness.startTest('LAI.1 - Startup Non-Init & SSR Worker Guards');
  try {
    const ssrInline = new LocalInlineClient();
    const ssrChat = new LocalChatClient();
    harness.assertEquals(ssrInline.getSnapshot().status, 'off', 'LocalInlineClient starts off without spawning worker');
    harness.assertEquals(ssrChat.getSnapshot().status, 'idle', 'LocalChatClient starts idle without spawning worker');
    harness.assertEquals(
      await ssrInline.requestCompletion('const a = ', ';'),
      null,
      'requestCompletion while off returns null'
    );

    // SSR init guard (when Worker is undefined in Node)
    ssrInline.init();
    harness.assertEquals(ssrInline.getSnapshot().status, 'error', 'SSR inline init reports error cleanly without throwing');
    ssrChat.init();
    harness.assertEquals(ssrChat.getSnapshot().status, 'error', 'SSR chat init reports error cleanly without throwing');

    const idePageSrc = fs.readFileSync(path.join(projectRoot, 'src/app/ide/page.tsx'), 'utf8');
    harness.assertIncludes(
      idePageSrc,
      'const [enableInlineSuggestions, setEnableInlineSuggestions] = useState(false);',
      'IDE page must default enableInlineSuggestions to false on startup'
    );
    harness.assert(
      !idePageSrc.includes("localStorage.getItem('cortex_inline_suggestions')"),
      'IDE page must not auto-load 0.5B inline suggestions from localStorage on startup'
    );

    const ideLayoutSrc = fs.readFileSync(path.join(projectRoot, 'src/hooks/useIdeLayout.ts'), 'utf8');
    harness.assertIncludes(
      ideLayoutSrc,
      "useState<BottomPanelTab>('output')",
      'Bottom workbench must default to output tab so Assistant 1.5B model does not load on startup'
    );
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.2: Hardware Detection & Progress Tracker
  harness.startTest('LAI.2 - Hardware Detection (WebGPU vs WASM) & Progress Tracker');
  try {
    const gpuBackend = await detectInferenceBackend({
      gpu: { requestAdapter: async () => ({ name: 'MockGPU' }) },
    });
    harness.assertEquals(gpuBackend.device, 'webgpu', 'WebGPU adapter selects webgpu device');
    harness.assertEquals(gpuBackend.dtype, 'q4f16', 'WebGPU backend prefers q4f16 quantization');

    const mockEnvWithVer: {
      backends: {
        onnx: {
          versions: { web: string };
          wasm: { wasmPaths?: { mjs?: string; wasm?: string }; proxy?: boolean };
        };
      };
    } = { backends: { onnx: { versions: { web: '1.31.0-test' }, wasm: {} } } };
    const cdnPrefix = configureOnnxWasmCdn(mockEnvWithVer);
    harness.assertEquals(
      cdnPrefix,
      'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-test/dist/',
      'configureOnnxWasmCdn uses ONNX versions.web when present'
    );
    harness.assertEquals(
      mockEnvWithVer.backends.onnx.wasm.wasmPaths?.mjs,
      'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-test/dist/ort-wasm-simd-threaded.asyncify.mjs',
      'configureOnnxWasmCdn sets wasmPaths.mjs to jsdelivr CDN'
    );
    harness.assertEquals(
      mockEnvWithVer.backends.onnx.wasm.wasmPaths?.wasm,
      'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-test/dist/ort-wasm-simd-threaded.asyncify.wasm',
      'configureOnnxWasmCdn sets wasmPaths.wasm to jsdelivr CDN'
    );
    harness.assertEquals(
      mockEnvWithVer.backends.onnx.wasm.proxy,
      false,
      'configureOnnxWasmCdn sets onnx.wasm.proxy to false'
    );

    const emptyEnv: {
      backends?: { onnx?: { wasm?: { wasmPaths?: { mjs?: string; wasm?: string }; proxy?: boolean } } };
    } = {};
    const defaultPrefix = configureOnnxWasmCdn(emptyEnv);
    harness.assertEquals(
      defaultPrefix,
      `https://cdn.jsdelivr.net/npm/onnxruntime-web@${DEFAULT_ORT_WEB_VERSION}/dist/`,
      'configureOnnxWasmCdn falls back to DEFAULT_ORT_WEB_VERSION'
    );
    harness.assertEquals(
      emptyEnv.backends?.onnx?.wasm?.proxy,
      false,
      'configureOnnxWasmCdn sets proxy=false on empty env'
    );
    harness.assertEquals(configureOnnxWasmCdn(null), null, 'configureOnnxWasmCdn handles null safely');

    harness.assertEquals(
      isOomOrBadAllocError(new Error("Can't create a session. ERROR_CODE: 6, ERROR_MESSAGE: std::bad_alloc")),
      true,
      'isOomOrBadAllocError detects std::bad_alloc / ERROR_CODE: 6 Error'
    );
    harness.assertEquals(
      isOomOrBadAllocError({ message: 'std::bad_alloc' }),
      true,
      'isOomOrBadAllocError detects plain object { message }'
    );
    harness.assertEquals(
      isOomOrBadAllocError({ error: 'could not allocate memory for tensor' }),
      true,
      'isOomOrBadAllocError detects plain object { error }'
    );
    harness.assertEquals(
      isOomOrBadAllocError('Array buffer allocation failed'),
      true,
      'isOomOrBadAllocError detects Array buffer allocation failed string'
    );
    harness.assertEquals(
      isOomOrBadAllocError('Cannot enlarge memory arrays to size 2147483648 bytes'),
      true,
      'isOomOrBadAllocError detects Cannot enlarge memory'
    );
    harness.assertEquals(
      isOomOrBadAllocError('Out of memory (OOM)'),
      true,
      'isOomOrBadAllocError detects OOM'
    );
    harness.assertEquals(
      isOomOrBadAllocError(new Error('Network timeout while fetching tokenizer.json')),
      false,
      'isOomOrBadAllocError returns false for non-OOM errors'
    );
    harness.assertEquals(
      isOomOrBadAllocError('bloom filter mismatch'),
      false,
      'isOomOrBadAllocError word boundary avoids false positive on bloom'
    );

    const nullAdapterBackend = await detectInferenceBackend({
      gpu: { requestAdapter: async () => null },
    });
    harness.assertEquals(nullAdapterBackend.device, 'wasm', 'Null WebGPU adapter falls back to wasm');
    harness.assertEquals(nullAdapterBackend.dtype, 'q4', 'Fallback backend uses q4 quantization');

    const noGpuBackend = await detectInferenceBackend({});
    harness.assertEquals(noGpuBackend.device, 'wasm', 'Missing navigator.gpu falls back to wasm');

    const throwingGpuBackend = await detectInferenceBackend({
      gpu: {
        requestAdapter: async () => {
          throw new Error('GPU blocked');
        },
      },
    });
    harness.assertEquals(throwingGpuBackend.device, 'wasm', 'Throwing requestAdapter falls back to wasm');

    const tracker = createProgressTracker();
    const u1 = tracker.update({ status: 'progress', file: 'model.onnx', loaded: 50, total: 100 });
    harness.assertEquals(u1?.progress, 50, 'Initial progress is 50%');
    const u2 = tracker.update({ status: 'progress', file: 'tokenizer.json', loaded: 10, total: 100 });
    harness.assertEquals(u2?.progress, 50, 'Multi-file progress tracker remains monotonic');
    const u2b = tracker.update({ status: 'progress', file: 'tokenizer.json', loaded: 100, total: 100 });
    harness.assertEquals(u2b?.progress, 75, 'Legacy multi-file per-file fallback aggregates fileBytes to 75%');
    const u3 = tracker.update({ status: 'ready' });
    harness.assertEquals(u3?.progress, 100, 'Ready status reports 100%');

    // Challenger Probe 5: DefaultProgressCallback sequence (progress_total + per-file progress)
    const totalTracker = createProgressTracker();
    const p1 = totalTracker.update({
      status: 'progress_total',
      progress: 0.00028,
      loaded: 1000,
      total: 350001000,
    });
    harness.assertEquals(p1?.progress, 0, 'progress_total at 1KB/350MB reports 0%');
    const p2 = totalTracker.update({
      status: 'progress',
      file: 'config.json',
      progress: 100,
      loaded: 1000,
      total: 1000,
    });
    harness.assertEquals(p2, null, 'Per-file completion after progress_total must not jump to 99%');
    const p3 = totalTracker.update({
      status: 'progress_total',
      progress: 1.00028,
      loaded: 3501000,
      total: 350001000,
    });
    harness.assertEquals(p3?.progress, 1, 'progress_total at 3.5MB/350MB reports 1%');
    const p4 = totalTracker.update({
      status: 'progress',
      file: 'onnx/model_q4.onnx',
      progress: 1,
      loaded: 3500000,
      total: 350000000,
    });
    harness.assertEquals(p4, null, 'Per-file progress after progress_total does not override total progress');
    const p5 = totalTracker.update({ status: 'ready' });
    harness.assertEquals(p5?.progress, 100, 'Ready after progress_total reports 100%');

    totalTracker.reset();
    const pReset = totalTracker.update({ status: 'progress', file: 'weights.bin', loaded: 25, total: 100 });
    harness.assertEquals(pReset?.progress, 25, 'reset() restores legacy per-file fallback tracking');
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.3: FIM Context Slicing, Prompt Building & Control Token Stripping
  harness.startTest('LAI.3 - FIM 50/20 Slicing, Prompt Formatting & Token Stripping');
  try {
    const beforeLines = Array.from({ length: 80 }, (_, i) => `before_${i + 1}`).join('\n');
    const afterLines = Array.from({ length: 40 }, (_, i) => `after_${i + 1}`).join('\n');
    const sliced = sliceFimContext(beforeLines, afterLines);
    const prefixArr = sliced.prefix.split('\n');
    const suffixArr = sliced.suffix.split('\n');

    harness.assertEquals(prefixArr.length, 50, 'Prefix must be sliced to 50 lines');
    harness.assertEquals(prefixArr[0], 'before_31', 'Prefix keeps last 50 lines');
    harness.assertEquals(prefixArr[49], 'before_80', 'Prefix ends at cursor line');
    harness.assertEquals(suffixArr.length, 20, 'Suffix must be sliced to 20 lines');
    harness.assertEquals(suffixArr[0], 'after_1', 'Suffix starts after cursor');
    harness.assertEquals(suffixArr[19], 'after_20', 'Suffix keeps first 20 lines');

    const empty = sliceFimContext('', '');
    harness.assertEquals(empty.prefix, '', 'Empty prefix stays empty');
    harness.assertEquals(empty.suffix, '', 'Empty suffix stays empty');

    const prompt = buildFimPrompt('def add(a, b):\n    return ', '\nprint(add(1, 2))');
    harness.assertEquals(
      prompt,
      '<|fim_prefix|>def add(a, b):\n    return <|fim_suffix|>\nprint(add(1, 2))<|fim_middle|>',
      'FIM prompt uses Qwen2.5-Coder special tokens'
    );

    harness.assertEquals(stripControlTokens('a + b<|endoftext|>'), 'a + b', 'Strips <|endoftext|>');
    harness.assertEquals(stripControlTokens('return x<|fim_pad|>extra'), 'return x', 'Strips <|fim_pad|>');
    harness.assertEquals(stripControlTokens('x = 1<|im_end|>'), 'x = 1', 'Strips <|im_end|>');
    harness.assertEquals(stripControlTokens('y = 2<|'), 'y = 2', 'Strips partial <| token');
    harness.assertEquals(stripControlTokens('a\r\nb'), 'a\nb', 'Normalizes CRLF');
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.4: Real Inline 0.5B Worker Controller
  harness.startTest('LAI.4 - Inline 0.5B Worker Controller (Model ID, Params & Cancellation)');
  try {
    const emitted: InlineWorkerResponse[] = [];
    const pipelineCalls: Array<{
      task: string;
      model: string;
      options: { device: string; dtype: string };
    }> = [];
    const inferCalls: Array<{
      prompt: string;
      options: { max_new_tokens: number; do_sample: boolean; return_full_text: boolean };
    }> = [];

    let releaseFirstInfer!: () => void;
    let inferCount = 0;

    const fakePipeline: InlinePipelineLike = async (prompt, options) => {
      inferCalls.push({ prompt, options });
      inferCount += 1;
      if (inferCount === 1) {
        await new Promise<void>((resolve) => {
          releaseFirstInfer = resolve;
        });
      }
      return [{ generated_text: 'a + b<|endoftext|>' }];
    };

    const inlineCallOrder: string[] = [];
    const controller = createInlineWorkerController({
      postMessage: (msg) => emitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {
        inlineCallOrder.push('configureWasmCdn');
      },
      createPipeline: async (task, model, options) => {
        inlineCallOrder.push('createPipeline');
        pipelineCalls.push({
          task,
          model,
          options: { device: options.device, dtype: options.dtype },
        });
        options.progress_callback?.({ status: 'progress', file: 'model.onnx', loaded: 50, total: 100 });
        return fakePipeline;
      },
    });

    harness.assertEquals(pipelineCalls.length, 0, 'Worker controller must not load model before init/complete');

    await controller.handleMessage({ type: 'init' });
    harness.assertEquals(
      inlineCallOrder[0],
      'configureWasmCdn',
      'Inline worker configures ONNX WASM CDN before createPipeline()'
    );
    harness.assertEquals(
      inlineCallOrder[1],
      'createPipeline',
      'Inline worker invokes createPipeline after configureWasmCdn()'
    );
    harness.assertEquals(pipelineCalls.length, 1, 'init loads 0.5B pipeline once');
    harness.assertEquals(pipelineCalls[0].model, INLINE_MODEL_ID, 'Inline worker uses Qwen2.5-Coder-0.5B-Instruct');
    harness.assertEquals(INLINE_MODEL_ID, 'onnx-community/Qwen2.5-Coder-0.5B-Instruct', 'INLINE_MODEL_ID constant matches');
    harness.assertEquals(pipelineCalls[0].options.device, 'webgpu', 'Passes detected backend device');
    harness.assertEquals(pipelineCalls[0].options.dtype, 'q4f16', 'Passes q4f16 dtype for webgpu');
    harness.assert(
      emitted.some((m) => m.type === 'ready' && m.backend === 'webgpu'),
      'Worker posts ready with detected backend'
    );

    // Trigger request 1 (enters pipe and blocks), then supersede with request 2
    const p1 = controller.handleMessage({
      type: 'complete',
      prefix: 'def add(a, b):\n    return ',
      suffix: '',
      requestId: 1,
    });
    await new Promise((r) => setTimeout(r, 5));
    const p2 = controller.handleMessage({
      type: 'complete',
      prefix: 'def mul(a, b):\n    return ',
      suffix: '',
      requestId: 2,
    });
    releaseFirstInfer?.();
    await Promise.all([p1, p2]);

    harness.assert(
      emitted.some((m) => m.type === 'cancelled' && m.requestId === 1),
      'Worker cancels stale requestId 1 when requestId 2 supersedes it'
    );
    const result2 = emitted.find((m) => m.type === 'result' && m.requestId === 2);
    harness.assert(Boolean(result2 && result2.type === 'result' && result2.text === 'a + b'), 'Worker emits stripped completion for latest requestId 2');
    harness.assertEquals(inferCalls[1].options.max_new_tokens, 48, 'Inline worker sets max_new_tokens: 48');
    harness.assertEquals(inferCalls[1].options.do_sample, false, 'Inline worker sets do_sample: false');
    harness.assertEquals(inferCalls[1].options.return_full_text, false, 'Inline worker sets return_full_text: false');
    harness.assertIncludes(inferCalls[1].prompt, '<|fim_prefix|>def mul(a, b):', 'Worker formats FIM prompt');

    // Inline worker WebGPU -> WASM fallback on session creation error
    const fallbackEmitted: InlineWorkerResponse[] = [];
    const fallbackCalls: Array<{ device: string; dtype: string }> = [];
    const fallbackController = createInlineWorkerController({
      postMessage: (msg) => fallbackEmitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, _model, options) => {
        fallbackCalls.push({ device: options.device, dtype: options.dtype });
        if (options.device === 'webgpu') {
          throw new Error('WebGPU session creation failed');
        }
        return fakePipeline;
      },
    });
    await fallbackController.handleMessage({ type: 'init' });
    harness.assertEquals(fallbackCalls.length, 2, 'Inline worker retries with wasm after webgpu failure');
    harness.assertEquals(fallbackCalls[0].device, 'webgpu', 'First attempt uses webgpu');
    harness.assertEquals(fallbackCalls[1].device, 'wasm', 'Fallback attempt uses wasm');
    harness.assertEquals(fallbackCalls[1].dtype, 'q4', 'WASM fallback uses q4 dtype');
    harness.assert(
      fallbackEmitted.some((m) => m.type === 'ready' && m.backend === 'wasm'),
      'Inline worker emits ready with wasm backend after fallback'
    );
    harness.assertEquals(
      fallbackController.getState().backend,
      'wasm',
      'Inline worker getState().backend updates to wasm after fallback'
    );
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.5: LocalInlineClient Pause/Resume, 400ms Default Debounce, Stale requestId & Error Recovery
  harness.startTest('LAI.5 - LocalInlineClient Pause/Resume, 400ms Debounce & Worker Error Handling');
  try {
    harness.assertEquals(INLINE_DEBOUNCE_MS, 400, 'Default inline debounce must be 400ms');

    let workerCreatedCount = 0;
    let mock = createMockInlineWorker();
    const client = new LocalInlineClient({
      workerFactory: () => {
        workerCreatedCount += 1;
        return mock.worker;
      },
    });

    harness.assertEquals(workerCreatedCount, 0, 'Worker must not be created before init()');
    client.init();
    harness.assertEquals(workerCreatedCount, 1, 'init() spawns worker lazily');
    harness.assertEquals(client.getSnapshot().status, 'loading', 'Status transitions to loading');
    harness.assertEquals(mock.posted[0]?.type, 'init', 'Posts init message');

    mock.emit({ type: 'progress', progress: 42, status: 'progress' });
    harness.assertEquals(client.getSnapshot().progress, 42, 'Progress updates snapshot');

    mock.emit({ type: 'ready', backend: 'wasm' });
    harness.assertEquals(client.getSnapshot().status, 'ready', 'Ready sets status to ready');
    harness.assertEquals(client.getSnapshot().backend, 'wasm', 'Ready records backend');

    // Pause without destroying cached weights
    client.pause();
    harness.assertEquals(client.getSnapshot().status, 'off', 'pause() sets status to off');
    harness.assertEquals(mock.isTerminated(), false, 'pause() must not terminate cached worker');

    const postedBeforeResume = mock.posted.length;
    client.init();
    harness.assertEquals(client.getSnapshot().status, 'ready', 'Resuming restores ready immediately');
    harness.assertEquals(mock.posted.length, postedBeforeResume, 'Resuming does not re-post init');

    // Real 400ms debounce check
    const p1 = client.requestCompletion('first_', '');
    const p2 = client.requestCompletion('second_', '');
    harness.assertEquals(await p1, null, 'Superseded request resolves null immediately');

    await new Promise((r) => setTimeout(r, 200));
    harness.assertEquals(
      mock.posted.filter((m) => m.type === 'complete').length,
      0,
      'Must NOT dispatch complete before 400ms debounce elapses'
    );

    await new Promise((r) => setTimeout(r, 260));
    const completeMsg = mock.posted.find((m) => m.type === 'complete');
    harness.assert(Boolean(completeMsg && completeMsg.type === 'complete'), 'Dispatches complete after 400ms');
    if (completeMsg && completeMsg.type === 'complete') {
      harness.assertEquals(completeMsg.prefix, 'second_', 'Dispatches latest prefix only');
      mock.emit({ type: 'result', requestId: completeMsg.requestId - 1, text: 'stale' });
      mock.emit({ type: 'result', requestId: completeMsg.requestId, text: 'valid_completion()' });
      harness.assertEquals(await p2, 'valid_completion()', 'Resolves matching requestId and ignores stale');
    }

    // Worker error event handling + recovery
    const failingMock = createMockInlineWorker();
    const errClient = new LocalInlineClient({
      workerFactory: () => failingMock.worker,
      debounceMs: 10,
    });
    errClient.init();
    harness.assertEquals(errClient.getSnapshot().status, 'loading', 'Starts loading before worker error');
    failingMock.emitError('Failed to fetch worker script');
    harness.assertEquals(errClient.getSnapshot().status, 'error', 'Worker error transitions status to error');
    harness.assertEquals(errClient.getSnapshot().error, 'Failed to fetch worker script', 'Records worker error message');
    harness.assertEquals(failingMock.isTerminated(), true, 'Terminates broken unready worker on load error');

    // Retry spawns new worker cleanly
    mock = createMockInlineWorker();
    const retryClient = new LocalInlineClient({ workerFactory: () => mock.worker, debounceMs: 10 });
    retryClient.init();
    mock.emit({ type: 'ready', backend: 'wasm' });
    const inflightPromise = retryClient.requestCompletion('x = ', '');
    await new Promise((r) => setTimeout(r, 25));
    mock.emitError('Unexpected runtime crash', 'messageerror');
    harness.assertEquals(await inflightPromise, null, 'Worker messageerror resolves inflight completion to null');
    harness.assertEquals(retryClient.getSnapshot().status, 'error', 'Worker messageerror transitions status to error');

    // Post-postMessage isCancelled() must resolve inflight completion to null
    const cancelMock = createMockInlineWorker();
    const cancelClient = new LocalInlineClient({ workerFactory: () => cancelMock.worker, debounceMs: 10 });
    cancelClient.init();
    cancelMock.emit({ type: 'ready', backend: 'wasm' });
    let cancelledAfterDispatch = false;
    const cancelPromise = cancelClient.requestCompletion('z = ', '', () => cancelledAfterDispatch);
    await new Promise((r) => setTimeout(r, 25));
    const cancelCompleteMsg = cancelMock.posted.find((m) => m.type === 'complete');
    harness.assert(Boolean(cancelCompleteMsg && cancelCompleteMsg.type === 'complete'), 'Dispatches complete before cancellation flips');
    cancelledAfterDispatch = true;
    if (cancelCompleteMsg && cancelCompleteMsg.type === 'complete') {
      cancelMock.emit({ type: 'result', requestId: cancelCompleteMsg.requestId, text: 'AFTER_CANCEL' });
    }
    harness.assertEquals(
      await cancelPromise,
      null,
      'requestCompletion resolves to null when isCancelled() flips true after postMessage'
    );
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.6: Real Chat 1.5B Worker Controller (TextStreamer, Stop, Overlap & 10-Min Idle Dispose/Reload)
  harness.startTest('LAI.6 - Chat 1.5B Worker Controller (Stream, Stop, Overlap & 10-Min Idle Dispose/Reload)');
  try {
    harness.assertEquals(IDLE_DISPOSE_MS, 10 * 60 * 1000, 'Idle disposal timeout must be 10 minutes');
    harness.assertEquals(CHAT_MODEL_ID, 'onnx-community/Qwen2.5-Coder-1.5B-Instruct', 'CHAT_MODEL_ID matches');

    const emitted: ChatWorkerResponse[] = [];
    let createPipelineCalls = 0;
    let disposeCalls = 0;
    const criteriaList: Array<StoppingCriteriaLike & { interrupted: boolean }> = [];
    const streamerConfigs: Array<{ skip_prompt: boolean; skip_special_tokens: boolean }> = [];
    const generateCalls: Array<{
      messages: Array<{ role: string; content: string }>;
      max_new_tokens: number;
      do_sample: boolean;
    }> = [];

    let nextTimerId = 1;
    const scheduledTimers = new Map<number, { fn: () => void; ms: number }>();

    const fakePipeline: ChatPipelineLike = Object.assign(
      async (
        messages: Array<{ role: string; content: string }>,
        options: {
          max_new_tokens: number;
          do_sample: boolean;
          streamer: unknown;
          stopping_criteria: StoppingCriteriaLike[];
        }
      ) => {
        generateCalls.push({
          messages,
          max_new_tokens: options.max_new_tokens,
          do_sample: options.do_sample,
        });
        const streamer = options.streamer as { emit: (tok: string) => void };
        streamer.emit('def ');
        if (options.stopping_criteria[0]?.interrupted) {
          return [];
        }
        streamer.emit('hi(): pass');
        return [];
      },
      {
        tokenizer: { name: 'mock-tokenizer' },
        dispose: async () => {
          disposeCalls += 1;
        },
      }
    );

    const controller = createChatWorkerController({
      postMessage: (msg) => emitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, model, _options) => {
        createPipelineCalls += 1;
        harness.assertEquals(model, CHAT_MODEL_ID, 'Chat worker loads 1.5B model');
        return fakePipeline;
      },
      createStreamer: (_tokenizer, options) => {
        streamerConfigs.push({
          skip_prompt: options.skip_prompt,
          skip_special_tokens: options.skip_special_tokens,
        });
        return { emit: options.callback_function };
      },
      createStoppingCriteria: () => {
        const sc = {
          interrupted: false,
          interrupt() {
            sc.interrupted = true;
          },
        };
        criteriaList.push(sc);
        return sc;
      },
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        scheduledTimers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => {
        scheduledTimers.delete(id as unknown as number);
      },
    });

    await controller.handleMessage({
      type: 'generate',
      requestId: 1,
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'write hi' },
      ],
    });

    harness.assertEquals(createPipelineCalls, 1, 'First generate lazily loads pipeline');
    harness.assertEquals(streamerConfigs[0]?.skip_prompt, true, 'TextStreamer uses skip_prompt: true');
    harness.assertEquals(generateCalls[0]?.max_new_tokens, 512, 'Chat generate uses max_new_tokens: 512');
    harness.assertEquals(generateCalls[0]?.do_sample, false, 'Chat generate uses do_sample: false');
    harness.assertEquals(
      emitted.filter((m) => m.type === 'token').map((m) => (m.type === 'token' ? m.token : '')).join(''),
      'def hi(): pass',
      'Streams tokens in order'
    );
    harness.assert(emitted.some((m) => m.type === 'done' && m.requestId === 1), 'Posts done after generation');

    // Verify 10-minute idle timer scheduled and triggers pipeline.dispose()
    const timerEntries = Array.from(scheduledTimers.values());
    harness.assertEquals(timerEntries.length, 1, 'One idle disposal timer active after generate');
    harness.assertEquals(timerEntries[0].ms, IDLE_DISPOSE_MS, 'Idle timer uses exact 10-minute delay');

    await Promise.resolve(timerEntries[0].fn());
    scheduledTimers.clear();
    harness.assertEquals(disposeCalls, 1, 'Idle timeout invokes pipeline.dispose()');
    harness.assert(emitted.some((m) => m.type === 'disposed'), 'Worker posts disposed event');
    harness.assertEquals(controller.getState().loaded, false, 'Controller clears loaded flag after dispose');

    // Subsequent generate seamlessly reloads pipeline
    await controller.handleMessage({
      type: 'generate',
      requestId: 2,
      messages: [{ role: 'user', content: 'reload' }],
    });
    harness.assertEquals(createPipelineCalls, 2, 'Next generate after idle disposal seamlessly reloads pipeline');

    // Overlapping generate interrupts previous activeStoppingCriteria & stop message interrupts active
    let releaseBlockedGen!: () => void;
    const blockingPipeline: ChatPipelineLike = Object.assign(
      async (
        _messages: Array<{ role: string; content: string }>,
        options: { stopping_criteria: StoppingCriteriaLike[] }
      ) => {
        if (!options.stopping_criteria[0]?.interrupted) {
          await new Promise<void>((r) => {
            releaseBlockedGen = r;
          });
        }
        return [];
      },
      { tokenizer: {}, dispose: async () => {} }
    );
    const overlapCriteria: Array<StoppingCriteriaLike & { interrupted: boolean }> = [];
    const overlapController = createChatWorkerController({
      postMessage: () => {},
      detectBackend: async () => ({ device: 'wasm', dtype: 'q4' }),
      createPipeline: async () => blockingPipeline,
      createStreamer: (_t, opts) => ({ emit: opts.callback_function }),
      createStoppingCriteria: () => {
        const sc = { interrupted: false, interrupt() { sc.interrupted = true; } };
        overlapCriteria.push(sc);
        return sc;
      },
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        scheduledTimers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => scheduledTimers.delete(id as unknown as number),
    });

    const pBlock = overlapController.handleMessage({
      type: 'generate',
      requestId: 10,
      messages: [{ role: 'user', content: 'block' }],
    });
    await new Promise((r) => setTimeout(r, 10));
    await overlapController.handleMessage({ type: 'stop' });
    harness.assertEquals(overlapCriteria[0]?.interrupted, true, 'stop message interrupts active stopping criteria');
    releaseBlockedGen();
    await pBlock;

    // Overlapping second generate before first finishes
    const pOverlap1 = overlapController.handleMessage({
      type: 'generate',
      requestId: 11,
      messages: [{ role: 'user', content: 'first' }],
    });
    await new Promise((r) => setTimeout(r, 10));
    const pOverlap2 = overlapController.handleMessage({
      type: 'generate',
      requestId: 12,
      messages: [{ role: 'user', content: 'second' }],
    });
    harness.assertEquals(overlapCriteria[1]?.interrupted, true, 'Overlapping generate interrupts prior stopping criteria');
    releaseBlockedGen();
    await pOverlap1;
    releaseBlockedGen?.();
    await pOverlap2;

    // OOM (std::bad_alloc / ERROR_CODE: 6) fallback from 1.5B -> 0.5B
    const oomEmitted: ChatWorkerResponse[] = [];
    const oomAttempts: Array<{ model: string; device: string; dtype: string }> = [];
    const chatCallOrder: string[] = [];
    const oomController = createChatWorkerController({
      postMessage: (msg) => oomEmitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {
        chatCallOrder.push('configureWasmCdn');
      },
      createPipeline: async (_task, model, options) => {
        chatCallOrder.push(`createPipeline:${model}:${options.device}`);
        oomAttempts.push({ model, device: options.device, dtype: options.dtype });
        if (model === CHAT_MODEL_ID) {
          throw new Error("Can't create a session. ERROR_CODE: 6, ERROR_MESSAGE: std::bad_alloc");
        }
        return fakePipeline;
      },
      createStreamer: (_t, opts) => ({ emit: opts.callback_function }),
      createStoppingCriteria: () => ({ interrupted: false, interrupt() {} }),
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        scheduledTimers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => scheduledTimers.delete(id as unknown as number),
    });

    await oomController.handleMessage({ type: 'init' });
    harness.assertEquals(
      chatCallOrder[0],
      'configureWasmCdn',
      'Chat worker configures ONNX WASM CDN before createPipeline()'
    );
    harness.assertEquals(oomAttempts.length, 2, 'OOM on 1.5B skips 1.5B WASM and falls back directly to 0.5B');
    harness.assertEquals(oomAttempts[0].model, CHAT_MODEL_ID, 'First attempt tries 1.5B');
    harness.assertEquals(oomAttempts[1].model, CHAT_FALLBACK_MODEL_ID, 'Fallback uses 0.5B Instruct');
    harness.assertEquals(oomAttempts[1].device, 'webgpu', 'OOM on 1.5B WebGPU tries 0.5B on WebGPU first');
    harness.assertEquals(
      CHAT_FALLBACK_MODEL_ID,
      'onnx-community/Qwen2.5-Coder-0.5B-Instruct',
      'CHAT_FALLBACK_MODEL_ID matches 0.5B Instruct'
    );
    const oomReady = oomEmitted.find((m) => m.type === 'ready');
    harness.assert(
      Boolean(oomReady && oomReady.type === 'ready' && oomReady.modelId === CHAT_FALLBACK_MODEL_ID && oomReady.backend === 'webgpu'),
      'Chat worker emits ready with fallback 0.5B modelId and webgpu backend'
    );
    harness.assertEquals(
      oomController.getState().modelId,
      CHAT_FALLBACK_MODEL_ID,
      'Chat worker getState().modelId reports fallback 0.5B model'
    );

    // WebGPU 1.5B OOM + 0.5B WebGPU failure -> 0.5B WASM fallback
    const doubleGpuFailEmitted: ChatWorkerResponse[] = [];
    const doubleGpuAttempts: Array<{ model: string; device: string; dtype: string }> = [];
    const doubleGpuController = createChatWorkerController({
      postMessage: (msg) => doubleGpuFailEmitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, model, options) => {
        doubleGpuAttempts.push({ model, device: options.device, dtype: options.dtype });
        if (options.device === 'webgpu') {
          throw new Error('std::bad_alloc during WebGPU session creation');
        }
        return fakePipeline;
      },
      createStreamer: (_t, opts) => ({ emit: opts.callback_function }),
      createStoppingCriteria: () => ({ interrupted: false, interrupt() {} }),
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        scheduledTimers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => scheduledTimers.delete(id as unknown as number),
    });
    await doubleGpuController.handleMessage({ type: 'init' });
    harness.assertEquals(doubleGpuAttempts.length, 3, 'Tries 1.5B WebGPU -> 0.5B WebGPU -> 0.5B WASM');
    harness.assertEquals(doubleGpuAttempts[2].model, CHAT_FALLBACK_MODEL_ID, 'Final fallback uses 0.5B');
    harness.assertEquals(doubleGpuAttempts[2].device, 'wasm', 'Final fallback uses wasm');
    harness.assertEquals(doubleGpuAttempts[2].dtype, 'q4', 'WASM fallback uses q4');
    harness.assertEquals(doubleGpuController.getState().backend, 'wasm', 'getState().backend is wasm');
    harness.assertEquals(doubleGpuController.getState().modelId, CHAT_FALLBACK_MODEL_ID, 'getState().modelId is 0.5B');

    // Non-OOM WebGPU error -> tries 1.5B WASM -> if OOM, falls straight to 0.5B WASM (skips broken WebGPU)
    const nonOomEmitted: ChatWorkerResponse[] = [];
    const nonOomAttempts: Array<{ model: string; device: string; dtype: string }> = [];
    const nonOomController = createChatWorkerController({
      postMessage: (msg) => nonOomEmitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, model, options) => {
        nonOomAttempts.push({ model, device: options.device, dtype: options.dtype });
        if (options.device === 'webgpu') {
          throw new Error('WebGPU adapter lost');
        }
        if (model === CHAT_MODEL_ID) {
          throw new Error('ERROR_CODE: 6, ERROR_MESSAGE: std::bad_alloc');
        }
        return fakePipeline;
      },
      createStreamer: (_t, opts) => ({ emit: opts.callback_function }),
      createStoppingCriteria: () => ({ interrupted: false, interrupt() {} }),
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        scheduledTimers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => scheduledTimers.delete(id as unknown as number),
    });
    await nonOomController.handleMessage({ type: 'init' });
    harness.assertEquals(nonOomAttempts.length, 3, 'Non-OOM WebGPU error tries 1.5B WebGPU -> 1.5B WASM -> 0.5B WASM');
    harness.assertEquals(nonOomAttempts[1].model, CHAT_MODEL_ID, 'Second attempt tries 1.5B on WASM');
    harness.assertEquals(nonOomAttempts[1].device, 'wasm', 'Second attempt uses WASM');
    harness.assertEquals(nonOomAttempts[2].model, CHAT_FALLBACK_MODEL_ID, 'Third attempt uses 0.5B');
    harness.assertEquals(nonOomAttempts[2].device, 'wasm', 'Skips retrying broken WebGPU for 0.5B');
    harness.assertEquals(nonOomController.getState().modelId, CHAT_FALLBACK_MODEL_ID, 'getState().modelId is 0.5B');

    // WASM 1.5B OOM -> direct 0.5B WASM fallback
    const wasmOomAttempts: Array<{ model: string; device: string; dtype: string }> = [];
    const wasmOomEmitted: ChatWorkerResponse[] = [];
    const wasmOomController = createChatWorkerController({
      postMessage: (msg) => wasmOomEmitted.push(msg),
      detectBackend: async () => ({ device: 'wasm', dtype: 'q4' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, model, options) => {
        wasmOomAttempts.push({ model, device: options.device, dtype: options.dtype });
        if (model === CHAT_MODEL_ID) {
          throw new Error('std::bad_alloc');
        }
        return fakePipeline;
      },
      createStreamer: (_t, opts) => ({ emit: opts.callback_function }),
      createStoppingCriteria: () => ({ interrupted: false, interrupt() {} }),
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        scheduledTimers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => scheduledTimers.delete(id as unknown as number),
    });
    await wasmOomController.handleMessage({ type: 'init' });
    harness.assertEquals(wasmOomAttempts.length, 2, 'WASM 1.5B OOM falls back directly to 0.5B WASM');
    harness.assertEquals(wasmOomAttempts[1].model, CHAT_FALLBACK_MODEL_ID, 'WASM fallback uses 0.5B');
    harness.assertEquals(wasmOomAttempts[1].device, 'wasm', 'WASM fallback uses wasm');
    harness.assert(
      wasmOomEmitted.some((m) => m.type === 'ready' && m.backend === 'wasm' && m.modelId === CHAT_FALLBACK_MODEL_ID),
      'WASM fallback emits ready with 0.5B modelId and wasm backend'
    );
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.7: LocalChatClient Stop, Worker Error Recovery & Mid-Stream Chat Store
  harness.startTest('LAI.7 - LocalChatClient Stop, Worker Error & Mid-Stream Chat Store');
  try {
    let workerCreatedCount = 0;
    const mock = createMockChatWorker();
    const client = new LocalChatClient({
      workerFactory: () => {
        workerCreatedCount += 1;
        return mock.worker;
      },
    });

    harness.assertEquals(workerCreatedCount, 0, 'Chat worker must not spawn on construction');
    client.init();
    harness.assertEquals(workerCreatedCount, 1, 'init() spawns chat worker');
    mock.emit({
      type: 'progress',
      progress: 42,
      status: 'progress',
      modelId: 'onnx-community/Qwen2.5-Coder-0.5B-Instruct',
    });
    harness.assertEquals(
      client.getSnapshot().modelId,
      'onnx-community/Qwen2.5-Coder-0.5B-Instruct',
      'LocalChatClient tracks fallback modelId from progress events'
    );
    mock.emit({ type: 'ready', backend: 'webgpu', modelId: 'onnx-community/Qwen2.5-Coder-0.5B-Instruct' });
    harness.assertEquals(client.getSnapshot().status, 'ready', 'Status becomes ready');
    harness.assertEquals(client.getSnapshot().backend, 'webgpu', 'Backend stored as webgpu');
    harness.assertEquals(
      client.getSnapshot().modelId,
      'onnx-community/Qwen2.5-Coder-0.5B-Instruct',
      'LocalChatClient tracks active modelId from ready event'
    );

    // Stop flow
    const stopTokens: string[] = [];
    const genStopPromise = client.generate(
      [{ role: 'user', content: 'Long generation' }],
      (t) => stopTokens.push(t)
    );
    const genMsg = mock.posted.find((m) => m.type === 'generate');
    harness.assert(Boolean(genMsg && genMsg.type === 'generate'), 'Posts generate request');
    harness.assertEquals(client.getSnapshot().isGenerating, true, 'isGenerating is true during stream');

    if (genMsg && genMsg.type === 'generate') {
      mock.emit({ type: 'token', requestId: genMsg.requestId, token: 'part1 ' });
      client.stop();
      harness.assert(mock.posted.some((m) => m.type === 'stop'), 'LocalChatClient.stop() posts stop to worker');
      mock.emit({ type: 'done', requestId: genMsg.requestId });
      await genStopPromise;
    }
    harness.assertEquals(stopTokens.join(''), 'part1 ', 'Preserves tokens emitted before stop');
    harness.assertEquals(client.getSnapshot().isGenerating, false, 'isGenerating resets to false on done');

    // Worker error event rejects active generation & allows retry
    const errChatMock = createMockChatWorker();
    const errClient = new LocalChatClient({ workerFactory: () => errChatMock.worker });
    errClient.init();
    let caughtMsg = '';
    const errGenPromise = errClient.generate([{ role: 'user', content: 'hi' }], () => {});
    errChatMock.emitError('Worker script 404');
    try {
      await errGenPromise;
    } catch (e) {
      caughtMsg = e instanceof Error ? e.message : String(e);
    }
    harness.assertEquals(caughtMsg, 'Worker script 404', 'Worker error rejects inflight generate promise');
    harness.assertEquals(errClient.getSnapshot().status, 'error', 'Worker error sets chat status to error');
    harness.assertEquals(errClient.getSnapshot().isGenerating, false, 'Worker error clears isGenerating');

    // Lazy init / reload failure during generate() ({ type: 'error', requestId, error }) must transition status from loading -> error
    const lazyFailMock = createMockChatWorker();
    const lazyFailClient = new LocalChatClient({ workerFactory: () => lazyFailMock.worker });
    const lazyFailPromise = lazyFailClient.generate([{ role: 'user', content: 'first prompt' }], () => {});
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'loading', 'Lazy generate sets status to loading');
    const lazyGenMsg = lazyFailMock.posted.find((m) => m.type === 'generate');
    harness.assert(Boolean(lazyGenMsg && lazyGenMsg.type === 'generate'), 'Posts generate for lazy init');
    let lazyErrMsg = '';
    if (lazyGenMsg && lazyGenMsg.type === 'generate') {
      lazyFailMock.emit({ type: 'error', requestId: lazyGenMsg.requestId, error: 'Failed to fetch model weights' });
    }
    try {
      await lazyFailPromise;
    } catch (e) {
      lazyErrMsg = e instanceof Error ? e.message : String(e);
    }
    harness.assertEquals(lazyErrMsg, 'Failed to fetch model weights', 'Lazy init failure rejects generate promise');
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'error', 'Lazy init failure transitions status from loading to error');
    harness.assertEquals(lazyFailClient.getSnapshot().error, 'Failed to fetch model weights', 'Lazy init failure records error message');
    harness.assertEquals(lazyFailClient.getSnapshot().isGenerating, false, 'Lazy init failure clears isGenerating');

    // Verify ready -> inference error keeps status ready, while disposed -> reload failure transitions to error
    lazyFailMock.emit({ type: 'ready', backend: 'wasm', modelId: CHAT_MODEL_ID });
    harness.assertEquals(lazyFailClient.getSnapshot().modelId, CHAT_MODEL_ID, 'Ready stores active 1.5B modelId');
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'ready', 'Retry/ready restores ready status');
    const readyErrPromise = lazyFailClient.generate([{ role: 'user', content: 'second prompt' }], () => {});
    const readyGenMsg = lazyFailMock.posted.filter((m) => m.type === 'generate').at(-1);
    if (readyGenMsg && readyGenMsg.type === 'generate') {
      lazyFailMock.emit({ type: 'error', requestId: readyGenMsg.requestId, error: 'Inference aborted' });
    }
    try {
      await readyErrPromise;
    } catch {}
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'ready', 'Ready model inference error preserves ready status');

    lazyFailMock.emit({ type: 'disposed' });
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'disposed', 'Disposed event sets status to disposed');
    harness.assertEquals(lazyFailClient.getSnapshot().modelId, null, 'Disposed event resets modelId to null');
    const reloadErrPromise = lazyFailClient.generate([{ role: 'user', content: 'reload prompt' }], () => {});
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'loading', 'Post-disposed generate enters loading');
    const reloadGenMsg = lazyFailMock.posted.filter((m) => m.type === 'generate').at(-1);
    if (reloadGenMsg && reloadGenMsg.type === 'generate') {
      lazyFailMock.emit({ type: 'error', requestId: reloadGenMsg.requestId, error: 'Reload network error' });
    }
    try {
      await reloadErrPromise;
    } catch {}
    harness.assertEquals(lazyFailClient.getSnapshot().status, 'error', 'Post-disposed reload failure transitions status to error');
    harness.assertEquals(lazyFailClient.getSnapshot().error, 'Reload network error', 'Post-disposed reload failure records error');

    // Superseded requestId error must NOT prematurely clear isGenerating while active request is running
    const overlapMock = createMockChatWorker();
    const overlapClient = new LocalChatClient({ workerFactory: () => overlapMock.worker });
    const req1Promise = overlapClient.generate([{ role: 'user', content: 'req1' }], () => {});
    const req2Promise = overlapClient.generate([{ role: 'user', content: 'req2' }], () => {});
    await req1Promise;
    const genMsgs = overlapMock.posted.filter(
      (m): m is Extract<ChatWorkerRequest, { type: 'generate' }> => m.type === 'generate'
    );
    harness.assertEquals(genMsgs.length, 2, 'Posted two overlapping generate requests');
    overlapMock.emit({ type: 'error', requestId: genMsgs[0].requestId, error: 'load fail' });
    harness.assertEquals(
      overlapClient.getSnapshot().isGenerating,
      true,
      'Superseded requestId error keeps isGenerating true for active request'
    );
    harness.assertEquals(
      overlapClient.getSnapshot().status,
      'loading',
      'Superseded requestId error keeps loading status until active request settles'
    );
    overlapMock.emit({ type: 'error', requestId: genMsgs[1].requestId, error: 'load fail' });
    let activeErrMsg = '';
    try {
      await req2Promise;
    } catch (e) {
      activeErrMsg = e instanceof Error ? e.message : String(e);
    }
    harness.assertEquals(activeErrMsg, 'load fail', 'Active request rejects when its own error arrives');
    harness.assertEquals(overlapClient.getSnapshot().isGenerating, false, 'Active request error clears isGenerating');
    harness.assertEquals(overlapClient.getSnapshot().status, 'error', 'Active request loading error transitions to error');

    // Superseded requestId error on ready model does not clear isGenerating or break active request
    overlapMock.emit({ type: 'ready', backend: 'wasm' });
    harness.assertEquals(overlapClient.getSnapshot().modelId, null, 'ready without modelId resets modelId to null');
    const r1 = overlapClient.generate([{ role: 'user', content: 'old' }], () => {});
    const r2 = overlapClient.generate([{ role: 'user', content: 'new' }], () => {});
    await r1;
    const readyGens = overlapMock.posted.filter(
      (m): m is Extract<ChatWorkerRequest, { type: 'generate' }> => m.type === 'generate'
    );
    const oldReq = readyGens[readyGens.length - 2];
    const newReq = readyGens[readyGens.length - 1];
    overlapMock.emit({ type: 'error', requestId: oldReq.requestId, error: 'old aborted' });
    harness.assertEquals(overlapClient.getSnapshot().isGenerating, true, 'Ready superseded error leaves isGenerating true');
    harness.assertEquals(overlapClient.getSnapshot().status, 'ready', 'Ready superseded error preserves ready status');
    overlapMock.emit({ type: 'done', requestId: newReq.requestId });
    await r2;
    harness.assertEquals(overlapClient.getSnapshot().isGenerating, false, 'Active request done clears isGenerating');

    // Init error after progress(modelId) resets modelId & backend to null, and retry starts clean
    const initErrMock = createMockChatWorker();
    const initErrClient = new LocalChatClient({ workerFactory: () => initErrMock.worker });
    initErrClient.init();
    initErrMock.emit({
      type: 'progress',
      progress: 15,
      status: 'downloading',
      modelId: CHAT_FALLBACK_MODEL_ID,
    });
    harness.assertEquals(
      initErrClient.getSnapshot().modelId,
      CHAT_FALLBACK_MODEL_ID,
      'Progress event populates fallback modelId during init'
    );
    initErrMock.emit({ type: 'error', error: 'Init failed' });
    harness.assertEquals(initErrClient.getSnapshot().status, 'error', 'Init error sets status to error');
    harness.assertEquals(initErrClient.getSnapshot().modelId, null, 'Init error resets modelId to null');
    harness.assertEquals(initErrClient.getSnapshot().backend, null, 'Init error resets backend to null');
    initErrClient.init();
    harness.assertEquals(initErrClient.getSnapshot().status, 'loading', 'Fresh init retry sets loading');
    harness.assertEquals(initErrClient.getSnapshot().modelId, null, 'Fresh init retry keeps modelId null');
    harness.assertEquals(initErrClient.getSnapshot().backend, null, 'Fresh init retry keeps backend null');

    // Lazy generate() init error after progress(modelId) resets modelId & backend to null
    const lazyProgressMock = createMockChatWorker();
    const lazyProgressClient = new LocalChatClient({ workerFactory: () => lazyProgressMock.worker });
    const lazyProgressPromise = lazyProgressClient.generate([{ role: 'user', content: 'hi' }], () => {});
    const lazyProgressGen = lazyProgressMock.posted.find(
      (m): m is Extract<ChatWorkerRequest, { type: 'generate' }> => m.type === 'generate'
    );
    lazyProgressMock.emit({
      type: 'progress',
      progress: 25,
      status: 'progress',
      modelId: CHAT_FALLBACK_MODEL_ID,
    });
    harness.assertEquals(
      lazyProgressClient.getSnapshot().modelId,
      CHAT_FALLBACK_MODEL_ID,
      'Lazy generate progress populates modelId'
    );
    if (lazyProgressGen) {
      lazyProgressMock.emit({ type: 'error', requestId: lazyProgressGen.requestId, error: 'Lazy init failed' });
    }
    try {
      await lazyProgressPromise;
    } catch {}
    harness.assertEquals(lazyProgressClient.getSnapshot().status, 'error', 'Lazy generate init error sets error status');
    harness.assertEquals(lazyProgressClient.getSnapshot().modelId, null, 'Lazy generate init error resets modelId to null');
    harness.assertEquals(lazyProgressClient.getSnapshot().backend, null, 'Lazy generate init error resets backend to null');

    // handleWorkerFailure (emitError) after ready resets modelId & backend to null
    const crashMock = createMockChatWorker();
    const crashClient = new LocalChatClient({ workerFactory: () => crashMock.worker });
    crashClient.init();
    crashMock.emit({ type: 'ready', backend: 'webgpu', modelId: CHAT_FALLBACK_MODEL_ID });
    harness.assertEquals(crashClient.getSnapshot().modelId, CHAT_FALLBACK_MODEL_ID, 'Ready records modelId before crash');
    harness.assertEquals(crashClient.getSnapshot().backend, 'webgpu', 'Ready records backend before crash');
    crashMock.emitError('Worker crashed');
    harness.assertEquals(crashClient.getSnapshot().status, 'error', 'Worker failure sets status to error');
    harness.assertEquals(crashClient.getSnapshot().modelId, null, 'Worker failure resets modelId to null');
    harness.assertEquals(crashClient.getSnapshot().backend, null, 'Worker failure resets backend to null');
    harness.assertEquals(crashMock.isTerminated(), true, 'Worker failure terminates broken worker');

    // Mid-stream unmount persistence via chat-store
    resetChatStoreForTesting();
    let mountedView: ChatMessage[] = [];
    const unsub1 = subscribeChatStore((msgs) => {
      mountedView = msgs;
    });
    updateChatStore((prev) => [
      ...prev,
      { id: 'u1', sender: 'user', text: 'Write sum' },
      { id: 'a1', sender: 'ai', text: '', isStreaming: true },
    ]);
    // Simulate switching away from Assistant tab (component unmounts)
    unsub1();
    // Tokens & done arrive while unmounted
    updateChatStore((prev) =>
      prev.map((m) => (m.id === 'a1' ? { ...m, text: m.text + 'def sum(a, b): return a + b' } : m))
    );
    updateChatStore((prev) =>
      prev.map((m) => (m.id === 'a1' ? { ...m, isStreaming: false } : m))
    );
    // Simulate switching back to Assistant tab (component remounts)
    let remountedView: ChatMessage[] = [];
    const unsub2 = subscribeChatStore((msgs) => {
      remountedView = msgs;
    });
    unsub2();
    const aiMsg = remountedView.find((m) => m.id === 'a1');
    harness.assertEquals(aiMsg?.isStreaming, false, 'Remounted panel sees completed isStreaming: false');
    harness.assertIncludes(aiMsg?.text || '', 'def sum(a, b): return a + b', 'Remounted panel retains mid-stream tokens');
    harness.assertEquals(getChatStoreMessages().length, remountedView.length, 'Shared chat store matches');
    harness.assert(mountedView.length >= 1, 'Initial mount received welcome message');
    resetChatStoreForTesting();
    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // LAI.8: UI/Wiring Contracts, Syntax Tokenizer & Zero-Emoji TC4.1 Check
  harness.startTest('LAI.8 - UI Wiring Contracts, Tokenizer & Zero-Emoji TC4.1 Compliance');
  try {
    const tokens = tokenizeCode('def add(x):\n  # sum\n  return x + 42\nprint("ok")');
    harness.assert(tokens.some((t) => t.type === 'keyword' && t.value === 'def'), 'Tokenizes keyword');
    harness.assert(tokens.some((t) => t.type === 'comment' && t.value === '# sum'), 'Tokenizes comment');
    harness.assert(tokens.some((t) => t.type === 'number' && t.value === '42'), 'Tokenizes number');
    harness.assert(tokens.some((t) => t.type === 'string' && t.value === '"ok"'), 'Tokenizes string');
    harness.assertEquals(tokenizeCode('').length, 0, 'Empty code yields 0 tokens');

    const monacoSrc = fs.readFileSync(path.join(projectRoot, 'src/components/editor/MonacoCodeEditor.tsx'), 'utf8');
    const regMatches = monacoSrc.match(/registerInlineCompletionsProvider\(/g) || [];
    harness.assertEquals(regMatches.length, 1, 'MonacoCodeEditor calls registerInlineCompletionsProvider once');
    harness.assertIncludes(
      monacoSrc,
      "registerInlineCompletionsProvider('*',",
      'Registers single wildcard inline completion provider (no duplicate per-language loop)'
    );
    harness.assertIncludes(monacoSrc, 'inlineSuggest:', 'Configures Monaco inlineSuggest for Tab accept');
    harness.assertIncludes(monacoSrc, 'disposeInlineCompletions:', 'Provides disposeInlineCompletions for monaco-editor 0.55+ compatibility');
    harness.assertIncludes(monacoSrc, 'editor.action.inlineSuggest.trigger', 'Auto-triggers inlineSuggest when 0.5B becomes ready');
    harness.assertIncludes(monacoSrc, 'effectiveInlineStatusRef.current === \'ready\'', 'MonacoCodeEditor handles mount-time ready auto-trigger');
    harness.assertIncludes(monacoSrc, 'onEditorActionsReadyRef.current?.(null)', 'Clears editor actions on dispose/unmount');
    // R1: Editor auto-adjusts when Output/Workbench resizes
    harness.assertIncludes(monacoSrc, 'editorContainerRef', 'MonacoCodeEditor attaches editorContainerRef');
    harness.assertIncludes(monacoSrc, 'min-h-0 relative overflow-hidden', 'MonacoCodeEditor body wrapper sets min-h-0 and overflow-hidden');
    harness.assertIncludes(monacoSrc, 'ResizeObserver', 'MonacoCodeEditor observes container size with ResizeObserver');
    harness.assertIncludes(monacoSrc, 'editorRef.current?.layout()', 'MonacoCodeEditor calls layout() on container resize');
    harness.assertIncludes(monacoSrc, 'revealPositionInCenterIfOutsideViewport', 'MonacoCodeEditor reveals cursor if viewport shrinks');
    harness.assert(
      !monacoSrc.includes('revealPositionIfOutsideViewport'),
      'MonacoCodeEditor must not call non-existent revealPositionIfOutsideViewport method'
    );

    const chatWorkerSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/ai/workers/chat.worker.ts'), 'utf8');
    harness.assertIncludes(chatWorkerSrc, 'configureOnnxWasmCdn', 'chat.worker.ts imports/uses configureOnnxWasmCdn');
    harness.assertIncludes(chatWorkerSrc, 'configureWasmCdn()', 'chat.worker.ts invokes configureWasmCdn() before pipeline()');

    const inlineWorkerSrc = fs.readFileSync(path.join(projectRoot, 'src/lib/ai/workers/inline.worker.ts'), 'utf8');
    harness.assertIncludes(inlineWorkerSrc, 'configureOnnxWasmCdn', 'inline.worker.ts imports/uses configureOnnxWasmCdn');
    harness.assertIncludes(inlineWorkerSrc, 'configureWasmCdn()', 'inline.worker.ts invokes configureWasmCdn() before pipeline()');

    const shellSrc = fs.readFileSync(path.join(projectRoot, 'src/components/layout/CortexIdeShell.tsx'), 'utf8');
    harness.assertIncludes(shellSrc, 'data-testid="ide-ai-complete-toggle"', 'Shell renders AI Complete toggle');
    harness.assertIncludes(shellSrc, 'data-testid="ide-ai-complete-dot"', 'Shell renders AI Complete status dot');
    harness.assertIncludes(shellSrc, 'AI Complete (${roundedProgress}%)', 'Shell renders loading percentage');
    harness.assertIncludes(shellSrc, 'bg-amber-400 animate-pulse', 'Shell renders pulsing amber dot when loading');
    harness.assertIncludes(shellSrc, 'bg-emerald-500', 'Shell renders green dot when ready');
    for (const tabId of ["'output'", "'terminal'", "'ai'", "'debug'", "'preview'"]) {
      harness.assertIncludes(shellSrc, tabId, `Shell preserves workbench tab ${tabId}`);
    }
    harness.assert(
      !shellSrc.includes("{ id: 'tests'"),
      'CortexIdeShell must not define Tests tab in workbenchTabs (R4)'
    );
    harness.assert(
      !shellSrc.includes("'Run Tests'"),
      'CortexIdeShell must not render Run Tests in Run split-button menu (R4)'
    );

    // R1, R2, R3, R4 contracts in CortexIdeShell.tsx
    harness.assertIncludes(
      shellSrc,
      '{!(bottomMaximized && isBottomOpen) && (',
      'Editor column guards against bottomMaximized when bottom workbench is closed (R3)'
    );
    harness.assertMatch(
      shellSrc,
      /if\s*\(!isBottomOpen\s*&&\s*bottomMaximized\)\s*\{\s*setBottomMaximized\(false\);/,
      'Shell resets bottomMaximized when bottom workbench closes externally (R3)'
    );
    harness.assertIncludes(
      shellSrc,
      '<section className="flex-1 min-h-0 flex flex-col overflow-hidden">',
      'Editor column section sets min-h-0 and overflow-hidden (R1)'
    );
    harness.assertIncludes(
      shellSrc,
      'Math.round(window.innerHeight - e.clientY)',
      'Bottom workbench drag resize rounds height to integer pixels (R2)'
    );
    harness.assertIncludes(
      shellSrc,
      "activeBottomTab === 'ai' ? 210 : 180",
      'Bottom workbench enforces 210px min height for Assistant and 180px otherwise (R2)'
    );
    harness.assertIncludes(
      shellSrc,
      'clampBottomHeight',
      'Bottom workbench clamps stored bottomHeight on tab switch and window resize (R2)'
    );
    harness.assertIncludes(
      shellSrc,
      "window.addEventListener('resize', clampBottomHeight)",
      'Bottom workbench listens to window resize for height clamping (R2)'
    );
    harness.assertIncludes(
      shellSrc,
      'data-testid="ide-toggle-workbench-btn"',
      'Breadcrumb strip renders Workbench toggle button (R3)'
    );
    harness.assertIncludes(shellSrc, 'PanelBottom', 'Workbench toggle uses PanelBottom icon (R3)');
    harness.assertIncludes(shellSrc, 'PanelBottomOpen', 'Workbench toggle uses PanelBottomOpen icon (R3)');
    harness.assertMatch(
      shellSrc,
      /data-testid="ide-toggle-workbench-btn"[\s\S]*?setBottomMaximized\(false\);\s*onToggleBottomOpen\(\);/,
      'Workbench toggle resets bottomMaximized and toggles bottom workbench (R3)'
    );
    harness.assertIncludes(
      shellSrc,
      'export function isPreviewableWebFile',
      'CortexIdeShell exports isPreviewableWebFile helper (R4)'
    );
    harness.assertIncludes(
      shellSrc,
      'canPreviewWeb ? [{ id:',
      'Preview tab is conditionally included based on canPreviewWeb (R4)'
    );
    harness.assertIncludes(
      shellSrc,
      "activeBottomTab === 'preview' && !canPreviewWeb",
      'Auto-switches away from preview tab when active file is non-previewable (R4)'
    );
    harness.assertIncludes(
      shellSrc,
      "onChangeBottomTab('output')",
      'Auto-switches from preview/tests to output tab (R4)'
    );

    // R4 unit tests for isPreviewableWebFile
    const previewableCases = [
      'index.html',
      'page.htm',
      'styles.css',
      'theme.scss',
      'legacy.sass',
      'vars.less',
      'main.js',
      'App.jsx',
      'utils.ts',
      'src/App.tsx',
      'config.mjs',
      'postcss.cjs',
      'logo.svg',
      'Widget.vue',
      'Counter.svelte',
      'Layout.astro',
      'INDEX.HTML',
      '  src/styles/app.CSS  ',
    ];
    for (const fileName of previewableCases) {
      harness.assertEquals(
        isPreviewableWebFile(fileName),
        true,
        `isPreviewableWebFile('${fileName}') must return true`
      );
    }
    const nonPreviewableCases: Array<string | undefined> = [
      'main.py',
      'solution.cpp',
      'query.sql',
      'Main.java',
      'README.md',
      'Makefile',
      'README',
      'file.',
      '.',
      '',
      '   ',
      undefined,
    ];
    for (const fileName of nonPreviewableCases) {
      harness.assertEquals(
        isPreviewableWebFile(fileName),
        false,
        `isPreviewableWebFile(${String(fileName)}) must return false`
      );
    }

    const panelSrc = fs.readFileSync(path.join(projectRoot, 'src/components/panels/AIAssistantPanel.tsx'), 'utf8');
    harness.assertIncludes(panelSrc, 'if (isActiveTab && !hasTriggeredLazyInitRef.current)', 'Assistant panel lazily initializes only when active tab');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-hardware-badge"', 'Assistant panel renders hardware badge');
    harness.assertIncludes(panelSrc, "'WebGPU'", 'Hardware badge supports WebGPU label');
    harness.assertIncludes(panelSrc, "'CPU (WASM)'", 'Hardware badge supports CPU (WASM) label');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-stop-btn"', 'Assistant panel renders Stop button');
    harness.assertIncludes(panelSrc, 'canEditActiveFile && onInsertCode', 'Insert button guarded by activeFileName');
    harness.assertIncludes(panelSrc, 'canEditActiveFile && onApplyCode', 'Apply button guarded by activeFileName');
    harness.assertIncludes(panelSrc, "id: 'convert'", 'Convert sub-tab preserved');
    harness.assertIncludes(panelSrc, "id: 'settings'", 'Settings sub-tab preserved');
    harness.assertIncludes(panelSrc, 'Qwen2.5-Coder-0.5B (Fallback)', 'Assistant panel reflects 0.5B fallback model badge');
    harness.assert(!/\bdark:/.test(panelSrc), 'AIAssistantPanel uses explicit isDarkMode conditionals without dark: utility classes');
    // R2 contracts in AIAssistantPanel.tsx
    harness.assertIncludes(panelSrc, 'h-full min-h-0 flex flex-col', 'AIAssistantPanel root wrapper sets min-h-0 (R2)');
    harness.assertIncludes(panelSrc, 'shrink-0 px-3 border-b', 'AIAssistantPanel sub-tab bar sets shrink-0 (R2)');
    harness.assertIncludes(panelSrc, 'flex-1 min-h-0 overflow-hidden flex flex-col', 'AIAssistantPanel main content wrapper sets min-h-0 (R2)');
    harness.assertIncludes(panelSrc, 'flex flex-col h-full min-h-0 overflow-hidden', 'AIAssistantPanel assistant sub-tab wrapper sets min-h-0 (R2)');
    harness.assertIncludes(panelSrc, 'shrink-0 grid grid-cols-3 gap-2', 'AIAssistantPanel quick-action bar sets shrink-0 (R2)');
    harness.assertIncludes(panelSrc, 'Explain', 'AIAssistantPanel preserves Explain quick action');
    harness.assertIncludes(panelSrc, 'Optimize', 'AIAssistantPanel preserves Optimize quick action');
    harness.assertIncludes(panelSrc, 'Refactor', 'AIAssistantPanel preserves Refactor quick action');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-model-progress"', 'AIAssistantPanel preserves assistant-model-progress');
    harness.assertIncludes(panelSrc, 'flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2.5', 'AIAssistantPanel middle scroll region uses flex-1 min-h-0 overflow-y-auto (R2)');
    harness.assertIncludes(panelSrc, 'shrink-0 border-t transition-colors duration-200', 'AIAssistantPanel prompt input footer sets shrink-0 (R2)');
    harness.assertIncludes(panelSrc, 'min-w-0 max-w-full cursor-pointer', 'AIAssistantPanel file context label prevents multi-line wrap overflow (R2)');
    harness.assertIncludes(panelSrc, '<span className="truncate">', 'AIAssistantPanel file context label truncates long filenames (R2)');
    harness.assertIncludes(panelSrc, 'flex-1 min-w-0 px-3 py-2 rounded border', 'AIAssistantPanel prompt input sets min-w-0 to prevent horizontal overflow (R2)');
    harness.assertMatch(
      panelSrc,
      /data-testid="assistant-send-btn"[\s\S]{0,120}shrink-0/,
      'AIAssistantPanel send button sets shrink-0 so it never clips or shrinks (R2)'
    );
    const scrollIdx = panelSrc.indexOf('flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2.5');
    const progressIdx = panelSrc.indexOf('data-testid="assistant-model-progress"');
    const analysisIdx = panelSrc.indexOf('{/* Analysis Result */}');
    const footerIdx = panelSrc.indexOf('{/* Prompt Input & Controls */}');
    harness.assert(
      scrollIdx > 0 && progressIdx > scrollIdx && analysisIdx > scrollIdx && footerIdx > analysisIdx,
      'AIAssistantPanel renders progress/notices/analysis inside the scrollable container before the shrink-0 prompt footer (R2)'
    );

    // R5 contracts in GlobalSidebar.tsx & FileExplorer.tsx
    const globalSidebarSrc = fs.readFileSync(path.join(projectRoot, 'src/components/layout/GlobalSidebar.tsx'), 'utf8');
    const navItemsMatch = globalSidebarSrc.match(/const\s+navItems\s*:[^=]+=\s*\[([\s\S]*?)\];/);
    harness.assert(Boolean(navItemsMatch), 'GlobalSidebar defines navItems array');
    const navItemsBlock = navItemsMatch ? navItemsMatch[1] : '';
    harness.assert(
      !navItemsBlock.includes("id: 'search'") && !globalSidebarSrc.includes('/ide?tab=search'),
      'GlobalSidebar navItems must not contain Search rail item (R5)'
    );
    harness.assert(
      !globalSidebarSrc.includes('rail-nav-search'),
      'GlobalSidebar must not render rail-nav-search (R5)'
    );
    const fileExplorerSrc = fs.readFileSync(path.join(projectRoot, 'src/components/sidebar/FileExplorer.tsx'), 'utf8');
    harness.assertIncludes(
      fileExplorerSrc,
      'placeholder="Filter files..."',
      'FileExplorer retains Filter files... search input (R5)'
    );

    const idePageSrc = fs.readFileSync(path.join(projectRoot, 'src/app/ide/page.tsx'), 'utf8');
    const aiCompleteStatusMatches = idePageSrc.match(/aiCompleteStatus=\{inlineAiState\.status\}/g) || [];
    harness.assert(
      aiCompleteStatusMatches.length >= 3,
      'IDE page passes aiCompleteStatus={inlineAiState.status} to CortexIdeShell and both MonacoCodeEditor instances'
    );
    harness.assertMatch(
      idePageSrc,
      /activeFile\s*\?\s*\(code\)\s*=>\s*practiceEditorActionsRef/,
      'Practice AIAssistantPanel guards onInsertCode on activeFile'
    );
    harness.assertMatch(
      idePageSrc,
      /activeFile\s*\?\s*\(code\)\s*=>\s*ideEditorActionsRef/,
      'IDE AIAssistantPanel guards onInsertCode on activeFile'
    );

    const viteConfigSrc = fs.readFileSync(path.join(projectRoot, 'vite.config.ts'), 'utf8');
    harness.assertIncludes(viteConfigSrc, 'worker:', 'vite.config.ts configures worker options');
    harness.assertIncludes(viteConfigSrc, 'plugins:', 'vite.config.ts configures worker plugins');
    harness.assertIncludes(
      viteConfigSrc,
      'opts.transform.define["typeof window"]',
      'vite.config.ts worker plugin removes typeof window from opts.transform.define'
    );
    harness.assertMatch(
      viteConfigSrc,
      /delete\s+opts\.transform\.define\["typeof window"\]/,
      'vite.config.ts worker plugin deletes typeof window define'
    );

    const distWorkersDir = path.join(projectRoot, 'dist/client/_next/static/workers');
    if (fs.existsSync(distWorkersDir)) {
      const workerFiles = fs.readdirSync(distWorkersDir);
      const inlineBundles = workerFiles.filter((f) => /^inline\.worker-.*\.js$/.test(f));
      const chatBundles = workerFiles.filter((f) => /^chat\.worker-.*\.js$/.test(f));
      harness.assert(inlineBundles.length > 0, 'dist/client/_next/static/workers contains built inline.worker-*.js');
      harness.assert(chatBundles.length > 0, 'dist/client/_next/static/workers contains built chat.worker-*.js');
      for (const bundleName of [...inlineBundles, ...chatBundles]) {
        const bundleSrc = fs.readFileSync(path.join(distWorkersDir, bundleName), 'utf8');
        harness.assert(
          !/IS_BROWSER_ENV\s*=\s*typeof window\.document/.test(bundleSrc),
          `${bundleName} must not fold typeof window in IS_BROWSER_ENV`
        );
        harness.assertIncludes(
          bundleSrc,
          'typeof window !== "undefined" && typeof window.document !== "undefined"',
          `${bundleName} must retain typeof window !== "undefined" guard for IS_BROWSER_ENV`
        );
      }
    }

    // HuggingFace no-referrer fetch wrapper (CloudFront *.workers.dev 404/CORS fix)
    harness.assertEquals(
      isHuggingFaceUrl('https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct/resolve/main/config.json'),
      true,
      'isHuggingFaceUrl matches huggingface.co'
    );
    harness.assertEquals(
      isHuggingFaceUrl('https://cas-bridge.xethub.hf.co/xet-bridge-us/model.onnx'),
      true,
      'isHuggingFaceUrl matches *.hf.co'
    );
    harness.assertEquals(
      isHuggingFaceUrl('https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/ort-wasm.wasm'),
      false,
      'isHuggingFaceUrl ignores non-HF CDN URLs'
    );
    const seenFetches: Array<{ url: string; referrerPolicy?: ReferrerPolicy }> = [];
    const mockBaseFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const rp = init?.referrerPolicy ?? (typeof Request !== 'undefined' && input instanceof Request ? input.referrerPolicy : undefined);
      seenFetches.push({ url, referrerPolicy: rp });
      return new Response('ok', { status: 200 });
    }) as typeof fetch;
    const wrappedFetch = createNoReferrerHfFetch(mockBaseFetch);
    await wrappedFetch('https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct/resolve/main/config.json');
    await wrappedFetch('https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/ort-wasm.wasm');
    harness.assertEquals(seenFetches[0]?.referrerPolicy, 'no-referrer', 'HuggingFace fetch sets referrerPolicy: no-referrer');
    harness.assertEquals(seenFetches[1]?.referrerPolicy, undefined, 'Non-HuggingFace fetch leaves referrerPolicy untouched');
    const mockEnvWithFetch: { fetch?: typeof fetch } = { fetch: mockBaseFetch };
    const prevGlobalFetch = globalThis.fetch;
    try {
      configureHuggingFaceFetch(mockEnvWithFetch);
      harness.assert(typeof mockEnvWithFetch.fetch === 'function', 'configureHuggingFaceFetch sets env.fetch');

      // Receiver binding (Illegal invocation guard) & idempotency
      const globalCalls: Array<{ url: string; referrerPolicy?: ReferrerPolicy }> = [];
      const envCalls: Array<{ url: string; referrerPolicy?: ReferrerPolicy }> = [];

      globalThis.fetch = (async function (
        this: unknown,
        input: RequestInfo | URL,
        init?: RequestInit
      ) {
        if (this !== globalThis) {
          throw new TypeError("Failed to execute 'fetch': Illegal invocation");
        }
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const rp =
          init?.referrerPolicy ??
          (typeof Request !== 'undefined' && input instanceof Request ? input.referrerPolicy : undefined);
        globalCalls.push({ url, referrerPolicy: rp });
        return new Response('ok', { status: 200 });
      }) as typeof fetch;

      const strictEnv: { fetch?: typeof fetch } = {
        fetch: (async function (
          this: unknown,
          input: RequestInfo | URL,
          init?: RequestInit
        ) {
          if (this !== strictEnv) {
            throw new TypeError("Failed to execute 'fetch' on 'Env': Illegal invocation");
          }
          const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
          const rp =
            init?.referrerPolicy ??
            (typeof Request !== 'undefined' && input instanceof Request ? input.referrerPolicy : undefined);
          envCalls.push({ url, referrerPolicy: rp });
          return new Response('ok', { status: 200 });
        }) as typeof fetch,
      };

      configureHuggingFaceFetch(strictEnv);
      const wrappedGlobalRef = globalThis.fetch;
      const wrappedEnvRef = strictEnv.fetch;

      await globalThis.fetch('https://huggingface.co/test');
      await globalThis.fetch('https://cdn.jsdelivr.net/test');
      await strictEnv.fetch!('https://huggingface.co/test');
      await strictEnv.fetch!('https://cdn.jsdelivr.net/test');

      harness.assertEquals(globalCalls.length, 2, 'Bound globalThis.fetch handled HF and non-HF calls without Illegal invocation');
      harness.assertEquals(globalCalls[0]?.referrerPolicy, 'no-referrer', 'Bound globalThis.fetch sets no-referrer on HF URL');
      harness.assertEquals(globalCalls[1]?.referrerPolicy, undefined, 'Bound globalThis.fetch preserves referrerPolicy on non-HF URL');

      harness.assertEquals(envCalls.length, 2, 'Bound strictEnv.fetch handled HF and non-HF calls without Illegal invocation');
      harness.assertEquals(envCalls[0]?.referrerPolicy, 'no-referrer', 'Bound strictEnv.fetch sets no-referrer on HF URL');
      harness.assertEquals(envCalls[1]?.referrerPolicy, undefined, 'Bound strictEnv.fetch preserves referrerPolicy on non-HF URL');

      // Idempotency: second call does not double-wrap either reference
      configureHuggingFaceFetch(strictEnv);
      harness.assertEquals(globalThis.fetch, wrappedGlobalRef, 'configureHuggingFaceFetch is idempotent on globalThis.fetch');
      harness.assertEquals(strictEnv.fetch, wrappedEnvRef, 'configureHuggingFaceFetch is idempotent on env.fetch');
    } finally {
      globalThis.fetch = prevGlobalFetch;
    }

    // Zero-emoji TC4.1 check across all Local AI Assistant files
    const aiFiles = [
      'src/lib/ai/fim-helpers.ts',
      'src/lib/ai/syntax-highlight.ts',
      'src/lib/ai/chat-store.ts',
      'src/lib/ai/local-inline-client.ts',
      'src/lib/ai/local-chat-client.ts',
      'src/lib/ai/workers/hardware.ts',
      'src/lib/ai/workers/inline.worker.ts',
      'src/lib/ai/workers/chat.worker.ts',
      'src/components/panels/AIAssistantPanel.tsx',
      'src/components/layout/CortexIdeShell.tsx',
      'src/components/editor/MonacoCodeEditor.tsx',
      'src/app/ide/page.tsx',
      'vite.config.ts',
      'tests/local-ai-assistant.test.ts',
    ];
    for (const rel of aiFiles) {
      const text = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
      const violations = detectEmojisInText(text, rel);
      harness.assertEquals(violations.length, 0, `${rel} must contain zero emojis (TC4.1)`);
    }

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  return harness.getSummary();
}

const isDirectExecution =
  process.argv[1] &&
  (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
    process.argv[1].replace(/\\/g, '/').endsWith('tests/local-ai-assistant.test.ts'));

if (isDirectExecution) {
  runLocalAiAssistantSuite().then((summary) => {
    for (const tc of summary.results) {
      const badge = tc.status === 'passed' ? '[PASS]' : '[FAIL]';
      console.log(`  ${badge} ${tc.name} (${tc.durationMs}ms, ${tc.assertionCount} assertions)`);
      if (tc.status === 'failed' && tc.error) {
        console.error(`         ERROR: ${tc.error}`);
      }
    }
    if (!summary.passed) {
      process.exit(1);
    }
    console.log('All Local AI Assistant tests passed!');
  });
}
