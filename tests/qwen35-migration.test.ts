import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CHAT_DEFAULT_MODEL_ID,
  INLINE_DEFAULT_MODEL_ID,
  QWEN35_MODEL_LIST,
  QWEN35_MODELS,
  getQwen35ModelSpec,
  isSupportedQwen35ModelId,
  resolveQwen35ModelId,
  routeActionToModel,
  type IdeAiAction,
} from '../src/lib/ai/model-registry';
import {
  buildPrefixSuffixMessages,
  buildPrefixSuffixPrompt,
  sliceFimContext,
  stripControlTokens,
} from '../src/lib/ai/fim-helpers';
import {
  CO_HOST_MIN_MAX_BUFFER_SIZE,
  CO_HOST_MIN_STORAGE_BINDING_SIZE,
  checkWebGpuCapability,
  classifyLocalAiError,
  configureHuggingFaceFetch,
  createNoReferrerHfFetch,
} from '../src/lib/ai/workers/hardware';
import {
  INLINE_MODEL_ID,
  createInlineWorkerController,
  type InlinePipelineLike,
  type InlineWorkerRequest,
  type InlineWorkerResponse,
} from '../src/lib/ai/workers/inline.worker';
import {
  CHAT_MODEL_ID,
  IDLE_DISPOSE_MS,
  createChatWorkerController,
  type ChatPipelineLike,
  type ChatWorkerRequest,
  type ChatWorkerResponse,
  type StoppingCriteriaLike,
} from '../src/lib/ai/workers/chat.worker';
import {
  LocalInlineClient,
  type WorkerLike,
} from '../src/lib/ai/local-inline-client';
import {
  LocalChatClient,
  type ChatWorkerLike,
} from '../src/lib/ai/local-chat-client';
import { INITIAL_CHAT_MESSAGES } from '../src/lib/ai/chat-store';
import { ModelCoordinator } from '../src/lib/ai/model-coordinator';
import {
  detectEmojisInText,
  findFilesRecursively,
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

  return { worker, posted, emit, isTerminated: () => terminated };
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

  return { worker, posted, emit, isTerminated: () => terminated };
}

export async function runQwen35MigrationSuite(
  projectRoot = process.cwd()
): Promise<TierExecutionResult> {
  const harness = new TestHarness('Tier 7 - Qwen3.5 Migration');

  // Q35.1: Model Registry & Deterministic Action Routing
  harness.startTest('Q35.1 - Model Registry Catalog & Deterministic Routing');
  try {
    const keys = Object.keys(QWEN35_MODELS).sort();
    harness.assertEquals(keys.length, 2, 'QWEN35_MODELS contains exactly 2 models');
    harness.assertEquals(keys[0], 'qwen3.5-0.8b', 'First sorted registry key is qwen3.5-0.8b');
    harness.assertEquals(keys[1], 'qwen3.5-2b', 'Second sorted registry key is qwen3.5-2b');

    harness.assertEquals(QWEN35_MODEL_LIST.length, 2, 'QWEN35_MODEL_LIST contains exactly 2 entries');
    harness.assertEquals(QWEN35_MODEL_LIST[0]?.key, 'qwen3.5-0.8b', 'QWEN35_MODEL_LIST[0] is 0.8B');
    harness.assertEquals(QWEN35_MODEL_LIST[1]?.key, 'qwen3.5-2b', 'QWEN35_MODEL_LIST[1] is 2B');

    harness.assertEquals(
      INLINE_DEFAULT_MODEL_ID,
      'onnx-community/Qwen3.5-0.8B-ONNX',
      'INLINE_DEFAULT_MODEL_ID targets Qwen3.5-0.8B-ONNX'
    );
    harness.assertEquals(
      CHAT_DEFAULT_MODEL_ID,
      'onnx-community/Qwen3.5-2B-ONNX',
      'CHAT_DEFAULT_MODEL_ID targets Qwen3.5-2B-ONNX'
    );

    const spec08 = QWEN35_MODELS['qwen3.5-0.8b'];
    harness.assertEquals(spec08.id, 'onnx-community/Qwen3.5-0.8B-ONNX', '0.8B HF repo ID matches spec');
    harness.assertEquals(spec08.role, 'inline', '0.8B role is inline');
    harness.assertEquals(spec08.params, '0.8B', '0.8B params label matches');
    harness.assertEquals(spec08.downloadSizeMb.q4f16, 558, '0.8B q4f16 size matches');
    harness.assertEquals(spec08.downloadSizeMb.q4, 619, '0.8B q4 size matches');
    harness.assertEquals(spec08.downloadSizeLabel.q4f16, '~558 MB', '0.8B q4f16 label matches');
    harness.assertEquals(spec08.downloadSizeLabel.q4, '~619 MB', '0.8B q4 label matches');
    harness.assertEquals(spec08.recommendedMinVramMb, 1024, '0.8B min VRAM is 1024 MB');
    harness.assertEquals(spec08.recommendedMinRamMb, 4096, '0.8B min RAM is 4096 MB');

    const spec2b = QWEN35_MODELS['qwen3.5-2b'];
    harness.assertEquals(spec2b.id, 'onnx-community/Qwen3.5-2B-ONNX', '2B HF repo ID matches spec');
    harness.assertEquals(spec2b.role, 'assistant', '2B role is assistant');
    harness.assertEquals(spec2b.params, '2B', '2B params label matches');
    harness.assertEquals(spec2b.downloadSizeMb.q4f16, 1321, '2B q4f16 size matches');
    harness.assertEquals(spec2b.downloadSizeMb.q4, 1465, '2B q4 size matches');
    harness.assertEquals(spec2b.downloadSizeLabel.q4f16, '~1.32 GB', '2B q4f16 label matches');
    harness.assertEquals(spec2b.downloadSizeLabel.q4, '~1.47 GB', '2B q4 label matches');
    harness.assertEquals(spec2b.recommendedMinVramMb, 2048, '2B min VRAM is 2048 MB');
    harness.assertEquals(spec2b.recommendedMinRamMb, 8192, '2B min RAM is 8192 MB');

    const unsupportedId = 'onnx-community/' + 'Legacy-Model-7B';
    harness.assertEquals(
      isSupportedQwen35ModelId('onnx-community/Qwen3.5-0.8B-ONNX'),
      true,
      'isSupportedQwen35ModelId accepts 0.8B ID'
    );
    harness.assertEquals(
      isSupportedQwen35ModelId('onnx-community/Qwen3.5-2B-ONNX'),
      true,
      'isSupportedQwen35ModelId accepts 2B ID'
    );
    harness.assertEquals(
      isSupportedQwen35ModelId('qwen3.5-0.8b'),
      false,
      'isSupportedQwen35ModelId rejects short key'
    );
    harness.assertEquals(
      isSupportedQwen35ModelId(unsupportedId),
      false,
      'isSupportedQwen35ModelId rejects unsupported ID'
    );
    harness.assertEquals(isSupportedQwen35ModelId(null), false, 'isSupportedQwen35ModelId rejects null');

    harness.assertEquals(
      getQwen35ModelSpec(' qwen3.5-0.8b ')?.id,
      'onnx-community/Qwen3.5-0.8B-ONNX',
      'getQwen35ModelSpec trims and resolves short key'
    );
    harness.assertEquals(
      getQwen35ModelSpec('onnx-community/Qwen3.5-2B-ONNX')?.key,
      'qwen3.5-2b',
      'getQwen35ModelSpec resolves full 2B ID'
    );
    harness.assertEquals(getQwen35ModelSpec(unsupportedId), null, 'getQwen35ModelSpec returns null for unknown');
    harness.assertEquals(getQwen35ModelSpec(''), null, 'getQwen35ModelSpec returns null for empty string');

    harness.assertEquals(
      resolveQwen35ModelId(),
      'onnx-community/Qwen3.5-2B-ONNX',
      'resolveQwen35ModelId defaults to 2B when omitted'
    );
    harness.assertEquals(
      resolveQwen35ModelId('   '),
      'onnx-community/Qwen3.5-2B-ONNX',
      'resolveQwen35ModelId defaults to 2B on whitespace'
    );
    harness.assertEquals(
      resolveQwen35ModelId('qwen3.5-0.8b'),
      'onnx-community/Qwen3.5-0.8B-ONNX',
      'resolveQwen35ModelId resolves 0.8B key to full ID'
    );

    let threwOnUnknown = false;
    try {
      resolveQwen35ModelId(unsupportedId);
    } catch {
      threwOnUnknown = true;
    }
    harness.assertEquals(threwOnUnknown, true, 'resolveQwen35ModelId throws on unsupported model');

    const inlineActions: IdeAiAction[] = ['inline_completion', 'next_line', 'quick_syntax_fix'];
    for (const action of inlineActions) {
      harness.assertEquals(
        routeActionToModel(action).key,
        'qwen3.5-0.8b',
        `Action "${action}" deterministically routes to 0.8B`
      );
    }

    const assistantActions: IdeAiAction[] = [
      'generate_code',
      'explain_code',
      'debug_code',
      'refactor_code',
      'generate_unit',
      'complex_chat',
    ];
    for (const action of assistantActions) {
      harness.assertEquals(
        routeActionToModel(action).key,
        'qwen3.5-2b',
        `Action "${action}" deterministically routes to 2B`
      );
    }

    harness.assertEquals(
      routeActionToModel('complex_chat', 'qwen3.5-0.8b').id,
      'onnx-community/Qwen3.5-0.8B-ONNX',
      'routeActionToModel respects manual override to 0.8B'
    );
    harness.assertEquals(
      routeActionToModel('inline_completion', 'onnx-community/Qwen3.5-2B-ONNX').id,
      'onnx-community/Qwen3.5-2B-ONNX',
      'routeActionToModel respects manual override to 2B'
    );
    harness.assertEquals(
      routeActionToModel('inline_completion', null).key,
      'qwen3.5-0.8b',
      'routeActionToModel ignores null manualOverride'
    );

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.2: Prefix/Suffix ChatML Prompting & <think>/Control Token Stripping
  harness.startTest('Q35.2 - Prefix/Suffix Prompting & <think>/Fence/Control Token Stripping');
  try {
    const legacyPrefixTok = '<|fim_' + 'prefix|>';
    const legacySuffixTok = '<|fim_' + 'suffix|>';
    const legacyMiddleTok = '<|fim_' + 'middle|>';

    const beforeLines = Array.from({ length: 75 }, (_, i) => `line_${i + 1}`).join('\n');
    const afterLines = Array.from({ length: 30 }, (_, i) => `after_${i + 1}`).join('\n');
    const sliced = sliceFimContext(beforeLines, afterLines);
    harness.assertEquals(sliced.prefix.split('\n').length, 50, 'sliceFimContext keeps 50 prefix lines');
    harness.assertEquals(sliced.suffix.split('\n').length, 20, 'sliceFimContext keeps 20 suffix lines');

    const msgs = buildPrefixSuffixMessages('function sum(a, b) {\n  return ', ';\n}', 'typescript');
    harness.assertEquals(msgs.length, 2, 'buildPrefixSuffixMessages emits system + user messages');
    harness.assertEquals(msgs[0]?.role, 'system', 'First message has role system');
    harness.assertEquals(msgs[1]?.role, 'user', 'Second message has role user');
    harness.assertIncludes(msgs[0]?.content ?? '', 'typescript', 'System message includes language');
    harness.assertIncludes(msgs[1]?.content ?? '', '<prefix>\nfunction sum(a, b) {\n  return \n</prefix>', 'User message wraps prefix');
    harness.assertIncludes(msgs[1]?.content ?? '', '<suffix>\n;\n}\n</suffix>', 'User message wraps suffix');
    harness.assertIncludes(msgs[1]?.content ?? '', '<CURSOR>', 'User message references <CURSOR>');

    const defaultLangMsgs = buildPrefixSuffixMessages('x = ', '', '   ');
    harness.assertIncludes(defaultLangMsgs[0]?.content ?? '', 'code', 'Whitespace language falls back to code');

    const prompt = buildPrefixSuffixPrompt('const x = ', ';', 'javascript');
    harness.assertIncludes(prompt, '<|im_start|>system\n', 'Prompt contains ChatML system turn');
    harness.assertIncludes(prompt, '<|im_start|>user\n', 'Prompt contains ChatML user turn');
    harness.assertIncludes(prompt, '<|im_end|>', 'Prompt contains ChatML im_end delimiter');
    harness.assertIncludes(
      prompt,
      '<|im_start|>assistant\n<think>\n\n</think>\n\n',
      'Prompt pre-closes empty <think> block to disable thinking'
    );
    harness.assert(!prompt.includes(legacyPrefixTok), 'Prompt excludes legacy prefix token');
    harness.assert(!prompt.includes(legacySuffixTok), 'Prompt excludes legacy suffix token');
    harness.assert(!prompt.includes(legacyMiddleTok), 'Prompt excludes legacy middle token');

    // Strip <think> blocks, unclosed <think>, markdown fences, and control tokens
    harness.assertEquals(
      stripControlTokens('<think>Let me analyze this</think>\nreturn a + b;'),
      'return a + b;',
      'Strips closed <think> block and immediate leading newline'
    );
    harness.assertEquals(
      stripControlTokens('<THINK>case insensitive</THINK>\n\nx + 1'),
      'x + 1',
      'Strips case-insensitive <THINK> block'
    );
    harness.assertEquals(
      stripControlTokens('<think>unclosed reasoning still running'),
      '',
      'Strips unclosed <think> block completely'
    );
    harness.assertEquals(
      stripControlTokens('return 42;<think>trailing thoughts'),
      'return 42;',
      'Preserves prefix before trailing unclosed <think>'
    );
    harness.assertEquals(
      stripControlTokens('```ts\nconst answer = 42;\n```'),
      'const answer = 42;',
      'Strips ts markdown code fence'
    );
    harness.assertEquals(
      stripControlTokens('```c++\nstd::vector<int> v;\n```'),
      'std::vector<int> v;',
      'Strips c++ markdown code fence'
    );
    harness.assertEquals(
      stripControlTokens('```f#\nlet add a b = a + b\n```'),
      'let add a b = a + b',
      'Strips f# markdown code fence'
    );
    harness.assertEquals(
      stripControlTokens('```objective-c\nNSLog(@"hi");\n```'),
      'NSLog(@"hi");',
      'Strips objective-c markdown code fence'
    );
    harness.assertEquals(
      stripControlTokens('a + b<|im_end|>extra'),
      'a + b',
      'Strips <|im_end|> and trailing tokens'
    );
    harness.assertEquals(
      stripControlTokens('a + b<|endoftext|>'),
      'a + b',
      'Strips <|endoftext|>'
    );
    harness.assertEquals(
      stripControlTokens('y = 2<|im_'),
      'y = 2',
      'Strips partial <| control fragment'
    );
    harness.assertEquals(
      stripControlTokens('    return x + 1;\r\n'),
      '    return x + 1;\n',
      'Preserves intentional leading indentation while normalizing CRLF'
    );
    harness.assertEquals(stripControlTokens(''), '', 'Handles empty string safely');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.3: WebGPU Capability Probe, Cancellable HF Fetch & Error Classification
  harness.startTest('Q35.3 - WebGPU Capability Probe, Cancellable HF Fetch & Error Classification');
  try {
    // 1. WebGPU capability scenarios
    const noGpu = await checkWebGpuCapability({});
    harness.assertEquals(noGpu.available, false, 'Missing navigator.gpu reports available: false');
    harness.assertEquals(noGpu.canCoHostBothModels, false, 'Missing navigator.gpu cannot co-host');
    harness.assertEquals(noGpu.maxBufferSize, null, 'Missing navigator.gpu has null maxBufferSize');
    harness.assert(Boolean(noGpu.reason), 'Missing navigator.gpu provides reason');

    const nullAdapter = await checkWebGpuCapability({
      gpu: { requestAdapter: async () => null },
    });
    harness.assertEquals(nullAdapter.available, false, 'Null adapter reports available: false');
    harness.assertEquals(nullAdapter.canCoHostBothModels, false, 'Null adapter cannot co-host');
    harness.assert(Boolean(nullAdapter.reason), 'Null adapter provides reason');

    const throwingAdapter = await checkWebGpuCapability({
      gpu: {
        requestAdapter: async () => {
          throw new Error('Adapter blocked by policy');
        },
      },
    });
    harness.assertEquals(throwingAdapter.available, false, 'Throwing adapter reports available: false');
    harness.assertEquals(throwingAdapter.canCoHostBothModels, false, 'Throwing adapter cannot co-host');
    harness.assertIncludes(
      throwingAdapter.reason ?? '',
      'Adapter blocked by policy',
      'Throwing adapter surfaces error reason'
    );

    const noLimitsAdapter = await checkWebGpuCapability({
      gpu: { requestAdapter: async () => ({}) },
    });
    harness.assertEquals(noLimitsAdapter.available, true, 'Adapter without limits reports available: true');
    harness.assertEquals(noLimitsAdapter.maxBufferSize, null, 'Missing limits yields null maxBufferSize');
    harness.assertEquals(noLimitsAdapter.canCoHostBothModels, false, 'Missing limits conservatively disables co-hosting');
    harness.assert(Boolean(noLimitsAdapter.reason), 'Conservative mutual-exclusion reports reason');

    const smallLimitsAdapter = await checkWebGpuCapability({
      gpu: {
        requestAdapter: async () => ({
          limits: {
            maxBufferSize: 1024 * 1024 * 1024,
            maxStorageBufferBindingSize: 512 * 1024 * 1024,
          },
        }),
      },
    });
    harness.assertEquals(smallLimitsAdapter.available, true, 'Small adapter reports available: true');
    harness.assertEquals(smallLimitsAdapter.canCoHostBothModels, false, '1 GiB adapter cannot co-host both models');

    const largeBufferSmallStorageAdapter = await checkWebGpuCapability({
      gpu: {
        requestAdapter: async () => ({
          limits: {
            maxBufferSize: CO_HOST_MIN_MAX_BUFFER_SIZE,
            maxStorageBufferBindingSize: CO_HOST_MIN_STORAGE_BINDING_SIZE - 1,
          },
        }),
      },
    });
    harness.assertEquals(
      largeBufferSmallStorageAdapter.canCoHostBothModels,
      false,
      'Insufficient maxStorageBufferBindingSize disables co-hosting'
    );

    const coHostAdapter = await checkWebGpuCapability({
      gpu: {
        requestAdapter: async () => ({
          limits: {
            maxBufferSize: CO_HOST_MIN_MAX_BUFFER_SIZE,
            maxStorageBufferBindingSize: CO_HOST_MIN_STORAGE_BINDING_SIZE,
          },
        }),
      },
    });
    harness.assertEquals(coHostAdapter.available, true, '2 GiB adapter reports available: true');
    harness.assertEquals(coHostAdapter.maxBufferSize, CO_HOST_MIN_MAX_BUFFER_SIZE, 'Records maxBufferSize');
    harness.assertEquals(
      coHostAdapter.maxStorageBufferBindingSize,
      CO_HOST_MIN_STORAGE_BINDING_SIZE,
      'Records maxStorageBufferBindingSize'
    );
    harness.assertEquals(coHostAdapter.canCoHostBothModels, true, '>=2 GiB adapter allows co-hosting');
    harness.assertEquals(coHostAdapter.reason, null, 'Co-host-capable adapter has null reason');

    // 2. Structured error classification
    const oomErr = classifyLocalAiError(new Error('ERROR_CODE: 6, std::bad_alloc'));
    harness.assertEquals(oomErr.category, 'oom', 'Classifies std::bad_alloc as oom');
    harness.assertEquals(oomErr.recoverable, true, 'oom error is recoverable');
    harness.assertIncludes(oomErr.userMessage, 'Qwen3.5-0.8B', 'oom guidance references Qwen3.5-0.8B');

    const abortErr = classifyLocalAiError({ name: 'AbortError', message: 'The operation was aborted' });
    harness.assertEquals(abortErr.category, 'cancelled', 'Classifies AbortError as cancelled');
    harness.assertEquals(abortErr.recoverable, true, 'cancelled error is recoverable');

    const cancelMsgErr = classifyLocalAiError('download_cancelled by user');
    harness.assertEquals(cancelMsgErr.category, 'cancelled', 'Classifies download_cancelled string as cancelled');

    const quotaErr = classifyLocalAiError({ name: 'QuotaExceededError', message: 'Quota exceeded' });
    harness.assertEquals(quotaErr.category, 'cache', 'Classifies QuotaExceededError as cache');
    harness.assertEquals(quotaErr.recoverable, true, 'cache error is recoverable');

    const cacheStorageErr = classifyLocalAiError(new Error('CacheStorage.open failed'));
    harness.assertEquals(cacheStorageErr.category, 'cache', 'Classifies CacheStorage error as cache');

    const webgpuErr = classifyLocalAiError(new Error('WebGPU GPUDevice lost during WGSL shader compile'));
    harness.assertEquals(webgpuErr.category, 'webgpu_unavailable', 'Classifies GPU/WGSL error as webgpu_unavailable');

    const networkErr = classifyLocalAiError(new Error('Failed to fetch model weights: HTTP 404'));
    harness.assertEquals(networkErr.category, 'network', 'Classifies Failed to fetch / 404 as network');

    const unknownErr = classifyLocalAiError(new Error('Something completely unexpected'));
    harness.assertEquals(unknownErr.category, 'unknown', 'Classifies unrecognized error as unknown');

    // 3. Cancellable HF fetch + idempotent signal slot update
    const recordedCalls: Array<{ url: string; referrerPolicy?: ReferrerPolicy; signal?: AbortSignal | null }> = [];
    const baseFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const referrerPolicy =
        init?.referrerPolicy ?? (typeof Request !== 'undefined' && input instanceof Request ? input.referrerPolicy : undefined);
      const signal =
        init?.signal ?? (typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined);
      recordedCalls.push({ url, referrerPolicy, signal });
      return new Response('ok', { status: 200 });
    }) as typeof fetch;

    const controller1 = new AbortController();
    const controller2 = new AbortController();
    let activeController = controller1;

    const wrappedFetch = createNoReferrerHfFetch(baseFetch, () => activeController.signal);
    await wrappedFetch('https://huggingface.co/onnx-community/Qwen3.5-0.8B-ONNX/resolve/main/config.json');
    await wrappedFetch('https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/ort.wasm');

    harness.assertEquals(recordedCalls[0]?.referrerPolicy, 'no-referrer', 'HF fetch enforces no-referrer');
    harness.assertEquals(recordedCalls[0]?.signal, controller1.signal, 'HF fetch attaches AbortSignal');
    harness.assertEquals(recordedCalls[1]?.referrerPolicy, undefined, 'Non-HF fetch leaves referrerPolicy alone');
    harness.assertEquals(recordedCalls[1]?.signal, undefined, 'Non-HF fetch leaves signal alone');

    const prevGlobalFetch = globalThis.fetch;
    try {
      const envFetchCalls: Array<{ signal?: AbortSignal | null }> = [];
      const mockGlobalBase = (async () => new Response('ok')) as typeof fetch;
      const mockEnvBase = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        envFetchCalls.push({ signal: init?.signal });
        return new Response('ok');
      }) as typeof fetch;

      globalThis.fetch = mockGlobalBase;
      const targetEnv: { fetch?: typeof fetch } = { fetch: mockEnvBase };
      configureHuggingFaceFetch(targetEnv, () => controller1.signal);
      const firstRef = targetEnv.fetch;
      await targetEnv.fetch!('https://huggingface.co/model.onnx');
      harness.assertEquals(envFetchCalls[0]?.signal, controller1.signal, 'configureHuggingFaceFetch wires initial signal');

      configureHuggingFaceFetch(targetEnv, () => controller2.signal);
      harness.assertEquals(
        targetEnv.fetch,
        firstRef,
        'Updating getAbortSignal via configureHuggingFaceFetch preserves wrapper idempotency'
      );
      await targetEnv.fetch!('https://huggingface.co/model2.onnx');
      harness.assertEquals(envFetchCalls[1]?.signal, controller2.signal, 'Updated signal slot is used on subsequent fetches');
    } finally {
      globalThis.fetch = prevGlobalFetch;
    }

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.4: Full Recursive Zero-Legacy-Reference & Zero-Emoji Audit across src/ and tests/
  harness.startTest('Q35.4 - Recursive Zero-Legacy-Reference & Zero-Emoji Audit');
  try {
    const legacyPattern = new RegExp(
      'qwen2' + '\\.?5' + '|' + '<\\|fim_' + 'prefix\\|>' + '|' + '<\\|fim_' + 'suffix\\|>' + '|' + '<\\|fim_' + 'middle\\|>' + '|' + 'CHAT_FALLBACK_' + 'MODEL_ID' + '|' + 'buildFim' + 'Prompt',
      'i'
    );

    const auditedFiles = [
      'src/lib/ai/model-registry.ts',
      'src/lib/ai/workers/hardware.ts',
      'src/lib/ai/fim-helpers.ts',
      'src/lib/ai/workers/inline.worker.ts',
      'src/lib/ai/workers/chat.worker.ts',
      'src/lib/ai/local-inline-client.ts',
      'src/lib/ai/local-chat-client.ts',
      'src/lib/ai/model-coordinator.ts',
      'src/lib/ai/chat-store.ts',
      'src/components/panels/AIAssistantPanel.tsx',
      'src/components/layout/CortexIdeShell.tsx',
      'src/components/editor/MonacoCodeEditor.tsx',
      'src/app/ide/page.tsx',
      'tests/qwen35-migration.test.ts',
      'tests/local-ai-assistant.test.ts',
      'tests/ide-ux-fixes.test.ts',
      'tests/run-e2e.ts',
    ];

    for (const rel of auditedFiles) {
      const content = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
      const emojis = detectEmojisInText(content, rel);
      harness.assertEquals(emojis.length, 0, `${rel} must contain zero Unicode emojis`);
    }

    const allSrcAndTestFiles = [
      ...findFilesRecursively(path.join(projectRoot, 'src'), (p) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(p)),
      ...findFilesRecursively(path.join(projectRoot, 'tests'), (p) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(p)),
    ];
    harness.assert(allSrcAndTestFiles.length > 0, 'Recursive scan discovers src/ and tests/ source files');

    const legacyHits: string[] = [];
    for (const absPath of allSrcAndTestFiles) {
      const content = fs.readFileSync(absPath, 'utf8');
      if (legacyPattern.test(content)) {
        legacyHits.push(path.relative(projectRoot, absPath));
      }
    }
    harness.assertEquals(
      legacyHits.length,
      0,
      `Zero files in src/ or tests/ may reference legacy model/FIM tokens (found: ${legacyHits.join(', ')})`
    );

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.5: inline.worker.ts Lifecycle, Fallback, Cancellation & Serialized Disposal
  harness.startTest('Q35.5 - inline.worker.ts Lifecycle, Fallback, Cancel & Serialized Disposal');
  try {
    harness.assertEquals(
      INLINE_MODEL_ID,
      'onnx-community/Qwen3.5-0.8B-ONNX',
      'INLINE_MODEL_ID is Qwen3.5-0.8B-ONNX'
    );

    // 1. Standard init + apply_chat_template (enable_thinking: false) + max_new_tokens: 48 + do_sample: false
    const emitted: InlineWorkerResponse[] = [];
    const callSeq: string[] = [];
    const pipelineCreations: Array<{ model: string; device: string; dtype: string }> = [];
    const templateCalls: Array<{
      messages: Array<{ role: string; content: string }>;
      options?: Record<string, unknown>;
    }> = [];
    const inferCalls: Array<{
      prompt: string;
      options: { max_new_tokens: number; do_sample: boolean; return_full_text: boolean };
    }> = [];
    let releaseFirstInfer!: () => void;
    let inferIdx = 0;
    let disposeFinished = false;
    let clockMs = 1000;

    const pipeWithTemplate: InlinePipelineLike = Object.assign(
      async (
        prompt: string,
        options: { max_new_tokens: number; do_sample: boolean; return_full_text: boolean }
      ) => {
        inferCalls.push({ prompt, options });
        inferIdx += 1;
        if (inferIdx === 1) {
          await new Promise<void>((r) => {
            releaseFirstInfer = r;
          });
        }
        clockMs += 50;
        return [{ generated_text: '<think>silent</think>\nreturn a + b;<|im_end|>' }];
      },
      {
        tokenizer: {
          apply_chat_template: (
            messages: Array<{ role: string; content: string }>,
            options?: Record<string, unknown>
          ) => {
            templateCalls.push({ messages, options });
            return '<|im_start|>templated<|im_end|>';
          },
        },
        dispose: async () => {
          await new Promise((r) => setTimeout(r, 25));
          disposeFinished = true;
          callSeq.push('disposeDone');
        },
      }
    );

    const controller = createInlineWorkerController({
      postMessage: (msg) => emitted.push(msg),
      now: () => clockMs,
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {
        callSeq.push('configureWasmCdn');
      },
      createPipeline: async (_task, model, options) => {
        callSeq.push('createPipeline');
        pipelineCreations.push({ model, device: options.device, dtype: options.dtype });
        clockMs += 120;
        return pipeWithTemplate;
      },
    });

    await controller.handleMessage({ type: 'init' });
    harness.assertEquals(callSeq[0], 'configureWasmCdn', 'configureWasmCdn runs before createPipeline');
    harness.assertEquals(callSeq[1], 'createPipeline', 'createPipeline runs after configureWasmCdn');
    harness.assertEquals(pipelineCreations[0]?.model, 'onnx-community/Qwen3.5-0.8B-ONNX', 'Loads 0.8B model');
    harness.assertEquals(pipelineCreations[0]?.device, 'webgpu', 'Uses webgpu when available');
    harness.assertEquals(pipelineCreations[0]?.dtype, 'q4f16', 'Uses q4f16 on webgpu');
    const readyEvt = emitted.find((m) => m.type === 'ready');
    harness.assert(Boolean(readyEvt && readyEvt.type === 'ready'), 'Emits ready event');
    if (readyEvt && readyEvt.type === 'ready') {
      harness.assertEquals(readyEvt.modelId, 'onnx-community/Qwen3.5-0.8B-ONNX', 'Ready includes 0.8B modelId');
      harness.assertEquals(readyEvt.loadTimeMs, 120, 'Ready includes measured loadTimeMs');
    }

    // Stale superseding complete + template verification
    const pReq1 = controller.handleMessage({
      type: 'complete',
      prefix: 'const x = ',
      suffix: ';',
      requestId: 1,
      language: 'typescript',
    });
    await new Promise((r) => setTimeout(r, 5));
    const pReq2 = controller.handleMessage({
      type: 'complete',
      prefix: 'function add(a, b) {\n  ',
      suffix: '\n}',
      requestId: 2,
      language: 'typescript',
    });
    releaseFirstInfer();
    await Promise.all([pReq1, pReq2]);

    harness.assert(
      emitted.some((m) => m.type === 'cancelled' && m.requestId === 1),
      'Superseding request cancels stale requestId 1'
    );
    const res2 = emitted.find((m) => m.type === 'result' && m.requestId === 2);
    harness.assert(Boolean(res2 && res2.type === 'result'), 'Emits result for latest requestId 2');
    if (res2 && res2.type === 'result') {
      harness.assertEquals(res2.text, 'return a + b;', 'Strips <think> and <|im_end|> from inline result');
      harness.assert((res2.metrics?.generatedTokens ?? 0) > 0, 'Result includes generatedTokens metric');
      harness.assertGreaterThanOrEqual(res2.metrics?.totalMs ?? 0, 50, 'Result includes measured totalMs metric');
    }
    harness.assertEquals(templateCalls[1]?.options?.enable_thinking, false, 'Passes enable_thinking: false to apply_chat_template');
    harness.assertEquals(templateCalls[1]?.options?.add_generation_prompt, true, 'Passes add_generation_prompt: true');
    harness.assertEquals(templateCalls[1]?.options?.tokenize, false, 'Passes tokenize: false');
    harness.assertEquals(inferCalls[1]?.prompt, '<|im_start|>templated<|im_end|>', 'Uses templated prompt from tokenizer');
    harness.assertEquals(inferCalls[1]?.options.max_new_tokens, 48, 'Inline worker passes max_new_tokens: 48');
    harness.assertEquals(inferCalls[1]?.options.do_sample, false, 'Inline worker passes do_sample: false');
    harness.assertEquals(inferCalls[1]?.options.return_full_text, false, 'Inline worker passes return_full_text: false');

    // Serialized disposal: unload -> immediate init must await dispose() before createPipeline
    callSeq.length = 0;
    const pUnload = controller.handleMessage({ type: 'unload' });
    const pReinit = controller.handleMessage({ type: 'init' });
    await Promise.all([pUnload, pReinit]);
    harness.assertEquals(disposeFinished, true, 'unload awaited async dispose()');
    const disposeIdx = callSeq.indexOf('disposeDone');
    const nextCreateIdx = callSeq.indexOf('createPipeline');
    harness.assert(
      disposeIdx !== -1 && nextCreateIdx !== -1 && disposeIdx < nextCreateIdx,
      'Subsequent init awaits disposingPromise before calling createPipeline'
    );
    harness.assert(emitted.some((m) => m.type === 'unloaded'), 'Emits unloaded event');

    // 2. Fallback buildPrefixSuffixPrompt when tokenizer.apply_chat_template is absent + WebGPU -> WASM q4 fallback
    const fallbackEmitted: InlineWorkerResponse[] = [];
    const fallbackPrompts: string[] = [];
    const fallbackAttempts: Array<{ device: string; dtype: string }> = [];
    const fallbackPipe: InlinePipelineLike = async (prompt) => {
      fallbackPrompts.push(prompt);
      return [{ generated_text: 'console.log(1);' }];
    };
    const fallbackCtrl = createInlineWorkerController({
      postMessage: (msg) => fallbackEmitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, _model, options) => {
        fallbackAttempts.push({ device: options.device, dtype: options.dtype });
        if (options.device === 'webgpu') {
          throw new Error('WebGPU session creation failed');
        }
        return fallbackPipe;
      },
    });
    await fallbackCtrl.handleMessage({
      type: 'complete',
      prefix: 'const log = () => ',
      suffix: '',
      requestId: 10,
      language: 'ts',
    });
    harness.assertEquals(fallbackAttempts.length, 2, 'Falls back from WebGPU to WASM on non-OOM failure');
    harness.assertEquals(fallbackAttempts[1]?.device, 'wasm', 'Fallback uses wasm');
    harness.assertEquals(fallbackAttempts[1]?.dtype, 'q4', 'Fallback uses q4 dtype');
    harness.assertIncludes(
      fallbackPrompts[0] ?? '',
      '<|im_start|>assistant\n<think>\n\n</think>\n\n',
      'Falls back to buildPrefixSuffixPrompt when tokenizer.apply_chat_template is absent'
    );

    // 3. cancel_download single-emission & epoch guard
    const cancelEmitted: InlineWorkerResponse[] = [];
    let releaseBlockedLoad!: () => void;
    let lateDisposed = false;
    const cancelCtrl = createInlineWorkerController({
      postMessage: (msg) => cancelEmitted.push(msg),
      detectBackend: async () => ({ device: 'wasm', dtype: 'q4' }),
      configureWasmCdn: () => {},
      createPipeline: async () => {
        await new Promise<void>((r) => {
          releaseBlockedLoad = r;
        });
        return {
          dispose: async () => {
            lateDisposed = true;
          },
        } as unknown as InlinePipelineLike;
      },
    });
    const pBlockedInit = cancelCtrl.handleMessage({ type: 'init' });
    await new Promise((r) => setTimeout(r, 5));
    await cancelCtrl.handleMessage({ type: 'cancel_download' });
    releaseBlockedLoad();
    await pBlockedInit;

    harness.assertEquals(
      cancelEmitted.filter((m) => m.type === 'download_cancelled').length,
      1,
      'cancel_download emits download_cancelled exactly once'
    );
    harness.assertEquals(
      cancelEmitted.some((m) => m.type === 'ready' || m.type === 'error'),
      false,
      'Cancelled load never emits ready or error'
    );
    harness.assertEquals(lateDisposed, true, 'Late-resolving pipeline from cancelled epoch is disposed');
    harness.assertEquals(cancelCtrl.getState().loaded, false, 'Cancelled load leaves loaded: false');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.6: chat.worker.ts Lifecycle, Switch, Stream <think> Suppression & OOM Guard
  harness.startTest('Q35.6 - chat.worker.ts Lifecycle, Switch, Stream <think> Suppression & OOM Guard');
  try {
    harness.assertEquals(CHAT_MODEL_ID, 'onnx-community/Qwen3.5-2B-ONNX', 'CHAT_MODEL_ID defaults to 2B');
    harness.assertEquals(IDLE_DISPOSE_MS, 10 * 60 * 1000, 'IDLE_DISPOSE_MS is 10 minutes');

    // 1. OOM on WebGPU must NOT fall back to WASM or 0.8B/legacy model
    const oomEmitted: ChatWorkerResponse[] = [];
    const oomAttempts: Array<{ model: string; device: string; dtype: string }> = [];
    const oomCtrl = createChatWorkerController({
      postMessage: (msg) => oomEmitted.push(msg),
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, model, options) => {
        oomAttempts.push({ model, device: options.device, dtype: options.dtype });
        throw new Error('ERROR_CODE: 6, std::bad_alloc');
      },
    });
    await oomCtrl.handleMessage({ type: 'init' });
    harness.assertEquals(oomAttempts.length, 1, 'OOM on 2B WebGPU does not attempt WASM or smaller-model fallback');
    const oomErrMsg = oomEmitted.find((m) => m.type === 'error');
    harness.assert(Boolean(oomErrMsg && oomErrMsg.type === 'error'), 'Emits error on OOM');
    if (oomErrMsg && oomErrMsg.type === 'error') {
      harness.assertEquals(oomErrMsg.category, 'oom', 'OOM error is classified with category oom');
    }

    // 2. Init 2B -> switch_model 0.8B -> switch_model back to 2B -> generate with cross-chunk <think> suppression -> stop -> idle dispose -> unload
    const emitted: ChatWorkerResponse[] = [];
    const loadedModels: string[] = [];
    const disposedModels: string[] = [];
    const generateConfigs: Array<{
      max_new_tokens: number;
      do_sample: boolean;
      use_cache?: boolean;
      enable_thinking: unknown;
    }> = [];
    let nextTimerId = 1;
    const timers = new Map<number, { fn: () => void; ms: number }>();
    let clockMs = 5000;

    const makeMockPipe = (modelId: string): ChatPipelineLike =>
      Object.assign(
        async (
          _messages: Array<{ role: string; content: string }>,
          options: {
            max_new_tokens: number;
            do_sample: boolean;
            use_cache?: boolean;
            streamer: unknown;
            stopping_criteria: StoppingCriteriaLike[];
            tokenizer_encode_kwargs?: Record<string, unknown>;
          }
        ) => {
          generateConfigs.push({
            max_new_tokens: options.max_new_tokens,
            do_sample: options.do_sample,
            use_cache: options.use_cache,
            enable_thinking: options.tokenizer_encode_kwargs?.enable_thinking,
          });
          const streamer = options.streamer as { emit: (tok: string) => void };
          const chunks = [
            '<th',
            'ink>hidden reasoning\nstep 2</thi',
            'nk>\n',
            'std::vec',
            'tor<int> v;\nif (a < b) {}',
            '<think>unclosed tail',
          ];
          for (const ch of chunks) {
            if (options.stopping_criteria[0]?.interrupted) {
              break;
            }
            clockMs += 15;
            streamer.emit(ch);
          }
          return [];
        },
        {
          tokenizer: { id: modelId },
          dispose: async () => {
            disposedModels.push(modelId);
          },
        }
      );

    const ctrl = createChatWorkerController({
      postMessage: (msg) => emitted.push(msg),
      now: () => clockMs,
      detectBackend: async () => ({ device: 'webgpu', dtype: 'q4f16' }),
      configureWasmCdn: () => {},
      createPipeline: async (_task, model) => {
        loadedModels.push(model);
        clockMs += 200;
        return makeMockPipe(model);
      },
      createStreamer: (_t, opts) => ({ emit: opts.callback_function }),
      createStoppingCriteria: () => {
        const sc = {
          interrupted: false,
          interrupt() {
            sc.interrupted = true;
          },
        };
        return sc;
      },
      setTimer: (fn, ms) => {
        const id = nextTimerId++;
        timers.set(id, { fn, ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (id) => {
        timers.delete(id as unknown as number);
      },
    });

    await ctrl.handleMessage({ type: 'init' });
    harness.assertEquals(loadedModels[0], 'onnx-community/Qwen3.5-2B-ONNX', 'Default chat init loads Qwen3.5-2B-ONNX');
    harness.assertEquals(ctrl.getState().modelId, 'onnx-community/Qwen3.5-2B-ONNX', 'State reflects 2B');

    await ctrl.handleMessage({ type: 'switch_model', modelId: 'qwen3.5-0.8b' });
    harness.assertEquals(disposedModels[0], 'onnx-community/Qwen3.5-2B-ONNX', 'Switching to 0.8B disposes 2B pipeline first');
    harness.assertEquals(loadedModels[1], 'onnx-community/Qwen3.5-0.8B-ONNX', 'Loads 0.8B after switch_model');

    await ctrl.handleMessage({ type: 'switch_model', modelId: 'qwen3.5-2b' });
    harness.assertEquals(disposedModels[1], 'onnx-community/Qwen3.5-0.8B-ONNX', 'Switching back to 2B disposes 0.8B first');
    harness.assertEquals(loadedModels[2], 'onnx-community/Qwen3.5-2B-ONNX', 'Reloads 2B');

    await ctrl.handleMessage({
      type: 'generate',
      requestId: 1,
      messages: [{ role: 'user', content: 'write vector' }],
    });

    const streamedText = emitted
      .filter((m) => m.type === 'token' && m.requestId === 1)
      .map((m) => (m.type === 'token' ? m.token : ''))
      .join('');
    harness.assertEquals(
      streamedText,
      'std::vector<int> v;\nif (a < b) {}',
      'Cross-chunk <think> suppressor strips closed & unclosed <think> while preserving vector<int> and a < b'
    );
    harness.assertEquals(generateConfigs[0]?.max_new_tokens, 1024, 'Passes default max_new_tokens: 1024');
    harness.assertEquals(generateConfigs[0]?.do_sample, false, 'Passes do_sample: false');
    harness.assertEquals(generateConfigs[0]?.use_cache, true, 'Passes use_cache: true');
    harness.assertEquals(generateConfigs[0]?.enable_thinking, false, 'Passes tokenizer_encode_kwargs.enable_thinking: false');
    const done1 = emitted.find((m) => m.type === 'done' && m.requestId === 1);
    harness.assert(Boolean(done1 && done1.type === 'done'), 'Emits done with metrics');
    if (done1 && done1.type === 'done') {
      harness.assert((done1.metrics?.ttftMs ?? 0) > 0, 'TTFT measured after suppressed <think> block');
      harness.assert((done1.metrics?.tokensPerSec ?? 0) > 0, 'tokensPerSec computed');
    }

    // Idle dispose & reload
    const timerVals = Array.from(timers.values());
    harness.assertEquals(timerVals.length, 1, 'Idle dispose timer scheduled after generate');
    harness.assertEquals(timerVals[0]?.ms, IDLE_DISPOSE_MS, 'Idle timer uses 10-minute IDLE_DISPOSE_MS');
    await Promise.resolve(timerVals[0].fn());
    timers.clear();
    harness.assert(emitted.some((m) => m.type === 'disposed'), 'Idle timeout posts disposed');
    harness.assertEquals(ctrl.getState().loaded, false, 'Idle dispose clears loaded flag');

    await ctrl.handleMessage({
      type: 'generate',
      requestId: 2,
      messages: [{ role: 'user', content: 'reload after idle' }],
    });
    harness.assertEquals(loadedModels.length, 4, 'Subsequent generate reloads model after idle dispose');

    // Unload clears idle timer and disposes pipeline
    await ctrl.handleMessage({ type: 'unload' });
    harness.assert(emitted.some((m) => m.type === 'unloaded'), 'unload posts unloaded');
    harness.assertEquals(ctrl.getState().loaded, false, 'unload clears loaded state');
    harness.assertEquals(ctrl.getState().hasIdleTimer, false, 'unload clears idle timer');

    // 3. Single-emission cancel_download + stop interrupt
    const cancelEmitted: ChatWorkerResponse[] = [];
    let releaseChatLoad!: () => void;
    let lateChatDisposed = false;
    const cancelCtrl = createChatWorkerController({
      postMessage: (msg) => cancelEmitted.push(msg),
      detectBackend: async () => ({ device: 'wasm', dtype: 'q4' }),
      configureWasmCdn: () => {},
      createPipeline: async () => {
        await new Promise<void>((r) => {
          releaseChatLoad = r;
        });
        return {
          tokenizer: {},
          dispose: async () => {
            lateChatDisposed = true;
          },
        } as unknown as ChatPipelineLike;
      },
    });
    const pChatInit = cancelCtrl.handleMessage({ type: 'init', modelId: 'qwen3.5-2b' });
    await new Promise((r) => setTimeout(r, 5));
    await cancelCtrl.handleMessage({ type: 'cancel_download' });
    releaseChatLoad();
    await pChatInit;
    harness.assertEquals(
      cancelEmitted.filter((m) => m.type === 'download_cancelled').length,
      1,
      'chat.worker cancel_download emits download_cancelled exactly once'
    );
    harness.assertEquals(
      cancelEmitted.some((m) => m.type === 'ready' || m.type === 'error'),
      false,
      'Cancelled chat load never emits ready or error'
    );
    harness.assertEquals(lateChatDisposed, true, 'Late chat pipeline from cancelled epoch is disposed');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.7: Clients & ModelCoordinator Mutual Exclusion, Non-Duplication & Telemetry
  harness.startTest('Q35.7 - Clients & ModelCoordinator Mutual Exclusion, 0.8B Non-Duplication & Telemetry');
  try {
    // Part A: Mutual-exclusion when !canCoHostBothModels
    const eventLog: string[] = [];
    let inlineMock = createMockInlineWorker();
    let chatMock = createMockChatWorker();

    const inlineClient = new LocalInlineClient({
      workerFactory: () => {
        inlineMock = createMockInlineWorker();
        const origPost = inlineMock.worker.postMessage.bind(inlineMock.worker);
        inlineMock.worker.postMessage = (msg) => {
          eventLog.push(`inline:${msg.type}`);
          origPost(msg);
          if (msg.type === 'unload') {
            queueMicrotask(() => inlineMock.emit({ type: 'unloaded' }));
          }
        };
        return inlineMock.worker;
      },
      debounceMs: 5,
    });

    const chatClient = new LocalChatClient({
      workerFactory: () => {
        chatMock = createMockChatWorker();
        const origPost = chatMock.worker.postMessage.bind(chatMock.worker);
        chatMock.worker.postMessage = (msg) => {
          eventLog.push(`chat:${msg.type}:${'modelId' in msg && msg.modelId ? msg.modelId : ''}`);
          origPost(msg);
          if (msg.type === 'unload') {
            queueMicrotask(() => chatMock.emit({ type: 'unloaded' }));
          }
        };
        return chatMock.worker;
      },
    });

    const coordinator = new ModelCoordinator({
      inlineClient,
      chatClient,
      checkCapability: async () => ({
        available: true,
        maxBufferSize: 1024 * 1024 * 1024,
        maxStorageBufferBindingSize: 512 * 1024 * 1024,
        canCoHostBothModels: false,
        reason: 'Mutual exclusion required',
      }),
    });

    await coordinator.activateInline();
    inlineMock.emit({ type: 'ready', backend: 'webgpu', modelId: 'onnx-community/Qwen3.5-0.8B-ONNX', loadTimeMs: 420 });
    harness.assertEquals(
      coordinator.getModelInfo('qwen3.5-0.8b').status,
      'ready',
      '0.8B inline reports ready via coordinator'
    );
    harness.assertEquals(
      coordinator.getModelInfo('qwen3.5-0.8b').metrics.loadTimeMs,
      420,
      'Coordinator tracks 0.8B loadTimeMs'
    );

    // Loading 2B when !canCoHostBothModels MUST await inlineClient.unload() BEFORE chatClient initializes 2B
    await coordinator.loadModel('qwen3.5-2b', 'chat');
    const inlineUnloadIdx = eventLog.indexOf('inline:unload');
    const chatInitIdx = eventLog.indexOf('chat:init:onnx-community/Qwen3.5-2B-ONNX');
    harness.assert(
      inlineUnloadIdx !== -1 && chatInitIdx !== -1 && inlineUnloadIdx < chatInitIdx,
      'Mutual-exclusion unloads 0.8B inline before loading 2B chat'
    );
    harness.assertEquals(
      coordinator.getModelInfo('qwen3.5-0.8b').status,
      'unloaded',
      '0.8B transitions to unloaded when displaced by 2B'
    );

    chatMock.emit({ type: 'ready', backend: 'webgpu', modelId: 'onnx-community/Qwen3.5-2B-ONNX', loadTimeMs: 980 });
    harness.assertEquals(coordinator.getModelInfo('qwen3.5-2b').status, 'ready', '2B reports ready');

    // Re-activating inline when !canCoHostBothModels MUST await chatClient.unload() BEFORE inlineClient.init()
    eventLog.length = 0;
    await coordinator.activateInline();
    const chatUnloadIdx = eventLog.indexOf('chat:unload:');
    const inlineReinitIdx = eventLog.indexOf('inline:init');
    harness.assert(
      chatUnloadIdx !== -1 && inlineReinitIdx !== -1 && chatUnloadIdx < inlineReinitIdx,
      'Mutual-exclusion unloads 2B chat before reloading 0.8B inline'
    );

    // Part B: Co-hosting when canCoHostBothModels === true + unconditional 0.8B non-duplication
    let coInlineMock = createMockInlineWorker();
    let coChatMock = createMockChatWorker();
    const coEvents: string[] = [];

    const coInlineClient = new LocalInlineClient({
      workerFactory: () => {
        coInlineMock = createMockInlineWorker();
        const origPost = coInlineMock.worker.postMessage.bind(coInlineMock.worker);
        coInlineMock.worker.postMessage = (msg) => {
          coEvents.push(`inline:${msg.type}`);
          origPost(msg);
          if (msg.type === 'unload') {
            queueMicrotask(() => coInlineMock.emit({ type: 'unloaded' }));
          }
        };
        return coInlineMock.worker;
      },
      debounceMs: 5,
    });

    const coChatClient = new LocalChatClient({
      workerFactory: () => {
        coChatMock = createMockChatWorker();
        const origPost = coChatMock.worker.postMessage.bind(coChatMock.worker);
        coChatMock.worker.postMessage = (msg) => {
          coEvents.push(`chat:${msg.type}:${'modelId' in msg && msg.modelId ? msg.modelId : ''}`);
          origPost(msg);
          if (msg.type === 'unload') {
            queueMicrotask(() => coChatMock.emit({ type: 'unloaded' }));
          }
        };
        return coChatMock.worker;
      },
    });

    const coCoord = new ModelCoordinator({
      inlineClient: coInlineClient,
      chatClient: coChatClient,
      checkCapability: async () => ({
        available: true,
        maxBufferSize: 4 * 1024 * 1024 * 1024,
        maxStorageBufferBindingSize: 2 * 1024 * 1024 * 1024,
        canCoHostBothModels: true,
        reason: null,
      }),
    });

    await coCoord.activateInline();
    coInlineMock.emit({ type: 'ready', backend: 'webgpu', modelId: 'onnx-community/Qwen3.5-0.8B-ONNX', loadTimeMs: 300 });
    await coCoord.loadModel('qwen3.5-2b', 'chat');
    coChatMock.emit({ type: 'ready', backend: 'webgpu', modelId: 'onnx-community/Qwen3.5-2B-ONNX', loadTimeMs: 800 });

    harness.assertEquals(coCoord.getModelInfo('qwen3.5-0.8b').status, 'ready', '0.8B stays ready when co-hosting 2B');
    harness.assertEquals(coCoord.getModelInfo('qwen3.5-2b').status, 'ready', '2B is ready alongside 0.8B when co-hosting');
    harness.assertEquals(coEvents.includes('inline:unload'), false, 'Co-hosting does NOT unload 0.8B when loading 2B');

    // Manual override scoped to Assistant: setting override to 2B does NOT redirect requestInlineCompletion
    coCoord.setManualOverride('qwen3.5-2b');
    const inlinePromise = coCoord.requestInlineCompletion('const a = ', ';', { language: 'ts' });
    await new Promise((r) => setTimeout(r, 20));
    const completeMsg = coInlineMock.posted.find((m) => m.type === 'complete');
    harness.assert(Boolean(completeMsg && completeMsg.type === 'complete'), 'Inline completion still dispatches to 0.8B inlineClient');
    if (completeMsg && completeMsg.type === 'complete') {
      coInlineMock.emit({
        type: 'result',
        requestId: completeMsg.requestId,
        text: '1',
        metrics: { ttftMs: 40, totalMs: 40, tokensPerSec: 25, generatedTokens: 1 },
      });
    }
    harness.assertEquals(await inlinePromise, '1', 'Resolves inline completion despite Assistant manualOverride');

    let inlineSwitchErr = false;
    try {
      await coInlineClient.switchModel('qwen3.5-2b');
    } catch {
      inlineSwitchErr = true;
    }
    harness.assertEquals(inlineSwitchErr, true, 'LocalInlineClient.switchModel rejects 2B');

    // Unconditional 0.8B non-duplication even when canCoHostBothModels === true:
    // Switching chatClient to 0.8B MUST unload inlineClient first
    coEvents.length = 0;
    coCoord.setManualOverride('qwen3.5-0.8b');
    const streamed: string[] = [];
    const streamPromise = coCoord.streamGenerate({
      action: 'complex_chat',
      messages: [{ role: 'user', content: 'hi' }],
      onToken: (t) => streamed.push(t),
    });
    await new Promise((r) => setTimeout(r, 15));
    const nonDupUnloadIdx = coEvents.indexOf('inline:unload');
    const chatSwitch08Idx = coEvents.indexOf('chat:switch_model:onnx-community/Qwen3.5-0.8B-ONNX');
    harness.assert(
      nonDupUnloadIdx !== -1 && chatSwitch08Idx !== -1 && nonDupUnloadIdx < chatSwitch08Idx,
      'Switching chat to 0.8B unconditionally unloads inline 0.8B even when canCoHostBothModels is true'
    );
    coChatMock.emit({ type: 'ready', backend: 'webgpu', modelId: 'onnx-community/Qwen3.5-0.8B-ONNX', loadTimeMs: 310 });
    const genMsg1 = coChatMock.posted.find((m) => m.type === 'generate');
    harness.assert(Boolean(genMsg1 && genMsg1.type === 'generate'), 'Dispatches generate for 0.8B in chat slot');
    if (genMsg1 && genMsg1.type === 'generate') {
      coChatMock.emit({ type: 'token', requestId: genMsg1.requestId, token: 'hello' });
      coChatMock.emit({
        type: 'done',
        requestId: genMsg1.requestId,
        metrics: { ttftMs: 20, totalMs: 100, tokensPerSec: 10, generatedTokens: 1 },
      });
    }
    harness.assertEquals(await streamPromise, 'hello', 'streamGenerate resolves accumulated text');

    // Conversely, activateInline() while chatClient holds 0.8B MUST unload chatClient even when canCoHostBothModels is true
    coEvents.length = 0;
    await coCoord.activateInline();
    const chat08UnloadIdx = coEvents.indexOf('chat:unload:');
    const inline08InitIdx = coEvents.indexOf('inline:init');
    harness.assert(
      chat08UnloadIdx !== -1 && inline08InitIdx !== -1 && chat08UnloadIdx < inline08InitIdx,
      'Activating inline 0.8B unconditionally unloads chat 0.8B even when canCoHostBothModels is true'
    );

    // Part C: Telemetry averaging & zero-division guard + cancelLoad worker termination
    const metrics08 = coCoord.getPerformanceMetrics('qwen3.5-0.8b');
    harness.assertEquals(metrics08.generationCount, 2, 'Counts both 0.8B generations');
    harness.assertEquals(metrics08.lastTtftMs, 20, 'Records lastTtftMs');
    harness.assertEquals(metrics08.avgTtftMs, 30, 'Computes avgTtftMs = (40 + 20) / 2');
    harness.assertEquals(metrics08.avgTokensPerSec, 17.5, 'Computes avgTokensPerSec = (25 + 10) / 2');

    // Zero-duration / 0 tokensPerSec sample must NOT corrupt avgTokensPerSec with NaN or Infinity
    coCoord.setManualOverride('qwen3.5-2b');
    const zeroTpsGen = coCoord.streamGenerate({
      action: 'debug_code',
      messages: [{ role: 'user', content: 'zero tps' }],
      onToken: () => {},
    });
    await new Promise((r) => setTimeout(r, 15));
    coChatMock.emit({ type: 'ready', backend: 'wasm', modelId: 'onnx-community/Qwen3.5-2B-ONNX', loadTimeMs: 500 });
    const genMsg2 = coChatMock.posted.filter((m) => m.type === 'generate').pop();
    if (genMsg2 && genMsg2.type === 'generate') {
      coChatMock.emit({
        type: 'done',
        requestId: genMsg2.requestId,
        metrics: { ttftMs: 0, totalMs: 0, tokensPerSec: 0, generatedTokens: 0 },
      });
    }
    await zeroTpsGen;
    const metrics2b = coCoord.getPerformanceMetrics('qwen3.5-2b');
    harness.assertEquals(metrics2b.avgTokensPerSec, null, 'Zero-tokensPerSec sample keeps avgTokensPerSec null (no NaN/Infinity)');
    harness.assertEquals(metrics2b.avgTtftMs, 0, '0ms TTFT sample is recorded cleanly');

    // cancelLoad() on loading chatClient terminates worker immediately and resets idle
    let cancelChatMock = createMockChatWorker();
    const cancelClient = new LocalChatClient({
      workerFactory: () => {
        cancelChatMock = createMockChatWorker();
        return cancelChatMock.worker;
      },
    });
    cancelClient.init('qwen3.5-2b');
    harness.assertEquals(cancelClient.getSnapshot().status, 'loading', 'cancelClient enters loading');
    cancelClient.cancelLoad();
    harness.assertEquals(
      cancelChatMock.posted.some((m) => m.type === 'cancel_download'),
      true,
      'cancelLoad posts cancel_download'
    );
    harness.assertEquals(cancelChatMock.isTerminated(), true, 'cancelLoad terminates unready worker');
    harness.assertEquals(cancelClient.getSnapshot().status, 'idle', 'cancelLoad resets status to idle');

    // cancelLoad() on loading inlineClient terminates worker immediately
    let cancelInlineMock = createMockInlineWorker();
    const cancelInline = new LocalInlineClient({
      workerFactory: () => {
        cancelInlineMock = createMockInlineWorker();
        return cancelInlineMock.worker;
      },
    });
    cancelInline.init();
    cancelInline.cancelLoad();
    harness.assertEquals(
      cancelInlineMock.posted.some((m) => m.type === 'cancel_download'),
      true,
      'LocalInlineClient.cancelLoad posts cancel_download'
    );
    harness.assertEquals(cancelInlineMock.isTerminated(), true, 'LocalInlineClient.cancelLoad terminates unready worker');
    harness.assertEquals(cancelInline.getSnapshot().status, 'off', 'LocalInlineClient.cancelLoad resets status to off');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.8: UI & IDE Integration Contracts (Chat Store, Assistant Panel, Shell, Monaco & IDE Page)
  harness.startTest('Q35.8 - UI & IDE Integration Contracts');
  try {
    // 1. chat-store.ts welcome message (locked to Qwen3.5-2B)
    harness.assertEquals(INITIAL_CHAT_MESSAGES.length, 1, 'INITIAL_CHAT_MESSAGES contains welcome entry');
    harness.assertEquals(
      INITIAL_CHAT_MESSAGES[0]?.text,
      'Cortex Local Assistant (Qwen3.5-2B) runs 100% in your browser. Ask to generate, explain, debug, optimize, or refactor code.',
      'Welcome message advertises Qwen3.5-2B only'
    );
    harness.assert(
      !(INITIAL_CHAT_MESSAGES[0]?.text ?? '').includes('0.8B'),
      'Welcome message does not advertise 0.8B in Assistant mode'
    );

    // 2. AIAssistantPanel.tsx contracts (Qwen3.5-2B lock + live Explain/Optimize/Refactor)
    const panelSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/panels/AIAssistantPanel.tsx'),
      'utf8'
    );
    harness.assert(!/\bdark:/.test(panelSrc), 'AIAssistantPanel uses zero dark: Tailwind utility classes');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-model-badge"', 'Renders static Qwen3.5-2B model badge');
    harness.assertIncludes(panelSrc, 'title={assistantSpec.label}', 'Model badge exposes full Qwen3.5-2B tooltip');
    harness.assertEquals(
      QWEN35_MODELS['qwen3.5-2b'].shortLabel,
      'Qwen3.5-2B',
      'Assistant badge shortLabel is Qwen3.5-2B'
    );
    harness.assertEquals(
      QWEN35_MODELS['qwen3.5-2b'].label,
      'Qwen3.5-2B \u2013 Full Code Assistant',
      'Assistant badge tooltip label is Qwen3.5-2B \u2013 Full Code Assistant'
    );
    harness.assert(
      !panelSrc.includes('assistant-model-selector'),
      'AIAssistantPanel does not render model selector dropdown'
    );
    harness.assert(
      !panelSrc.includes('assistant-routing-auto-btn'),
      'AIAssistantPanel does not render Auto routing button'
    );
    harness.assert(
      !panelSrc.includes('assistant-unload-btn'),
      'AIAssistantPanel does not render Unload button'
    );
    harness.assert(
      !panelSrc.includes('QWEN35_MODEL_LIST') && !panelSrc.includes('routeActionToModel'),
      'AIAssistantPanel removes unused QWEN35_MODEL_LIST and routeActionToModel imports'
    );
    harness.assert(
      !panelSrc.includes('0.8B') && !panelSrc.includes('0.8b'),
      'AIAssistantPanel does not expose 0.8B anywhere in Assistant mode'
    );
    harness.assertIncludes(panelSrc, 'data-testid="assistant-hardware-badge"', 'Renders WebGPU/WASM hardware badge');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-webgpu-warning"', 'Renders WebGPU unavailable warning');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-perf-metrics"', 'Renders live TTFT/tok/s/load metrics');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-model-progress"', 'Renders download progress bar');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-cancel-load-btn"', 'Renders Cancel load button');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-retry-btn"', 'Renders Retry button');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-stop-btn"', 'Renders Stop button');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-send-btn"', 'Renders Send button');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-explain-btn"', 'Renders Explain button');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-optimize-btn"', 'Renders Optimize button');
    harness.assertIncludes(panelSrc, 'data-testid="assistant-refactor-btn"', 'Renders Refactor button');
    harness.assertIncludes(
      panelSrc,
      "modelCoordinator.loadModel(CHAT_DEFAULT_MODEL_ID, 'chat')",
      'Locks loadModel calls to CHAT_DEFAULT_MODEL_ID (Qwen3.5-2B)'
    );
    harness.assertIncludes(
      panelSrc,
      'modelCoordinator.cancelDownload(CHAT_DEFAULT_MODEL_ID)',
      'Locks cancelDownload to CHAT_DEFAULT_MODEL_ID'
    );
    harness.assertIncludes(panelSrc, 'modelCoordinator.streamGenerate(', 'Routes generation through modelCoordinator.streamGenerate');
    harness.assertIncludes(
      panelSrc,
      'manualOverride: CHAT_DEFAULT_MODEL_ID',
      'Locks streamGenerate manualOverride to CHAT_DEFAULT_MODEL_ID'
    );
    harness.assertIncludes(panelSrc, "handleCodeAction('explain')", 'Explain button triggers live handleCodeAction');
    harness.assertIncludes(panelSrc, "handleCodeAction('optimize')", 'Optimize button triggers live handleCodeAction');
    harness.assertIncludes(panelSrc, "handleCodeAction('refactor')", 'Refactor button triggers live handleCodeAction');
    harness.assertIncludes(panelSrc, 'buildCodeActionPrompt(', 'Builds purpose-built prompts for Explain/Optimize/Refactor');
    harness.assertIncludes(panelSrc, 'EMPTY_EDITOR_ACTION_NOTICE', 'Handles empty active editor notice');
    harness.assertIncludes(
      panelSrc,
      'disabled={chatState.isGenerating || isAnalyzing || isPendingGeneration}',
      'Disables Explain/Optimize/Refactor while generating, pending, or analyzing'
    );
    harness.assert(
      !panelSrc.includes('{/* Analysis Result */}'),
      'Legacy static Analysis Result card is removed from AIAssistantPanel'
    );
    harness.assertIncludes(panelSrc, 'Ask Qwen3.5 about ${activeFileName', 'Input placeholder references Qwen3.5');

    const scrollIdx = panelSrc.indexOf('flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2.5');
    const warnIdx = panelSrc.indexOf('data-testid="assistant-webgpu-warning"');
    const metricsIdx = panelSrc.indexOf('data-testid="assistant-perf-metrics"');
    const progressIdx = panelSrc.indexOf('data-testid="assistant-model-progress"');
    const chatIdx = panelSrc.indexOf('chatMessages.map');
    const footerIdx = panelSrc.indexOf('{/* Prompt Input & Controls */}');
    harness.assert(
      scrollIdx > 0 &&
        warnIdx > scrollIdx &&
        metricsIdx > warnIdx &&
        progressIdx > metricsIdx &&
        chatIdx > progressIdx &&
        footerIdx > chatIdx,
      'AIAssistantPanel places warnings, metrics, progress, and live chatMessages inside scrollable container before shrink-0 footer'
    );

    // 3. CortexIdeShell.tsx tooltips & model-registry.ts retain Qwen3.5-0.8B for AI Complete
    harness.assertEquals(
      QWEN35_MODELS['qwen3.5-0.8b'].id,
      'onnx-community/Qwen3.5-0.8B-ONNX',
      'model-registry retains Qwen3.5-0.8B for inline AI Complete'
    );
    const shellSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/layout/CortexIdeShell.tsx'),
      'utf8'
    );
    harness.assertIncludes(shellSrc, 'AI Complete: Loading Qwen3.5-0.8B', 'Shell loading tooltip uses Qwen3.5-0.8B');
    harness.assertIncludes(shellSrc, 'AI Complete: Qwen3.5-0.8B Ready', 'Shell ready tooltip uses Qwen3.5-0.8B');
    harness.assertIncludes(shellSrc, 'AI Complete: Failed to load Qwen3.5-0.8B', 'Shell error tooltip uses Qwen3.5-0.8B');
    harness.assertIncludes(shellSrc, 'AI Complete: OFF (Click to enable Qwen3.5-0.8B', 'Shell off tooltip uses Qwen3.5-0.8B');

    // 4. MonacoCodeEditor.tsx inline routing
    const monacoSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/editor/MonacoCodeEditor.tsx'),
      'utf8'
    );
    harness.assertIncludes(monacoSrc, 'modelCoordinator.requestInlineCompletion(', 'Monaco routes inline completions via modelCoordinator');
    harness.assertIncludes(monacoSrc, "registerInlineCompletionsProvider('*',", 'Monaco registers single wildcard provider');
    harness.assertIncludes(monacoSrc, 'disposeInlineCompletions:', 'Monaco provides disposeInlineCompletions');

    // 5. src/app/ide/page.tsx startup non-init, coordinator routing, reactive sync & removal of legacy analyzeCode wiring
    const ideSrc = fs.readFileSync(path.join(projectRoot, 'src/app/ide/page.tsx'), 'utf8');
    harness.assertIncludes(
      ideSrc,
      'const [enableInlineSuggestions, setEnableInlineSuggestions] = useState(false);',
      'IDE page defaults enableInlineSuggestions to false on mount'
    );
    harness.assertIncludes(ideSrc, 'modelCoordinator.activateInline()', 'IDE page activates inline via modelCoordinator');
    harness.assertIncludes(ideSrc, 'modelCoordinator.pauseInline()', 'IDE page pauses inline via modelCoordinator');
    harness.assertMatch(
      ideSrc,
      /useEffect\(\(\)\s*=>\s*\{\s*if\s*\(!inlineAiState\.enabled\)\s*\{\s*setEnableInlineSuggestions\(false\);[\s\S]*?\},\s*\[inlineAiState\.enabled\]\)/,
      'IDE page synchronizes mutual-exclusion unload back to enableInlineSuggestions and aiSettings without stale closure'
    );
    harness.assert(!ideSrc.includes('analyzeCode'), 'ide/page.tsx no longer imports or calls analyzeCode');
    harness.assert(!ideSrc.includes('AIAnalysisResult'), 'ide/page.tsx no longer imports AIAnalysisResult');
    harness.assert(!ideSrc.includes('aiAnalysis'), 'ide/page.tsx no longer tracks aiAnalysis state');
    harness.assert(!ideSrc.includes('analysisMode'), 'ide/page.tsx no longer tracks analysisMode state');
    harness.assert(!ideSrc.includes('isAnalyzingAI'), 'ide/page.tsx no longer tracks isAnalyzingAI state');
    harness.assert(!ideSrc.includes('analysisResult'), 'ide/page.tsx no longer passes analysisResult to AIAssistantPanel');
    harness.assert(!ideSrc.includes('onTriggerExplain'), 'ide/page.tsx no longer passes onTriggerExplain to AIAssistantPanel');
    harness.assert(!ideSrc.includes('onTriggerOptimize'), 'ide/page.tsx no longer passes onTriggerOptimize to AIAssistantPanel');
    harness.assert(!ideSrc.includes('onTriggerRefactor'), 'ide/page.tsx no longer passes onTriggerRefactor to AIAssistantPanel');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // Q35.9: Gate 2 Concurrency, Unload/Cancel & Edge-Case Regressions
  harness.startTest('Q35.9 - Gate 2 Concurrency, Unload/Cancel & Edge-Case Regressions');
  try {
    // 1. stripControlTokens handles nested <think> blocks and trailing newline after closing fence
    const nestedThink = stripControlTokens('<think>outer <think>inner</think> outer</think>\nconst x = 1;');
    harness.assertEquals(nestedThink, 'const x = 1;', 'stripControlTokens strips nested <think> blocks cleanly');

    const fencedNewline = stripControlTokens('```ts\nconst y = 2;\n```\n');
    harness.assertEquals(fencedNewline, 'const y = 2;', 'stripControlTokens strips trailing newline after closing fence');

    // 2. resolveQwen35ModelId non-string throws Error instead of TypeError, and setManualOverride('') clears override
    let nonStringErr = '';
    try {
      resolveQwen35ModelId(123 as unknown as string);
    } catch (e) {
      nonStringErr = e instanceof Error ? e.message : String(e);
    }
    harness.assertIncludes(nonStringErr, 'Unsupported Qwen3.5 model', 'resolveQwen35ModelId throws explicit Error for non-string');

    const edgeCoordinator = new ModelCoordinator({
      checkCapability: async () => ({
        available: true,
        adapterName: 'MockGPU',
        maxBufferSize: 1 << 30,
        maxStorageBufferBindingSize: 1 << 29,
        canCoHostBothModels: false,
        reason: null,
      }),
    });
    edgeCoordinator.setManualOverride('qwen3.5-0.8b');
    harness.assertEquals(edgeCoordinator.getManualOverride(), 'qwen3.5-0.8b', 'setManualOverride sets 0.8B override');
    edgeCoordinator.setManualOverride('' as unknown as null);
    harness.assertEquals(edgeCoordinator.getManualOverride(), null, 'setManualOverride("") clears manualOverride to null');

    // 3. Paused 0.8B inline weights still expose modelLoaded and are unloaded by ModelCoordinator
    const pausedInlineWorker: {
      messages: InlineWorkerRequest[];
      listeners: Array<(ev: MessageEvent<InlineWorkerResponse>) => void>;
      postMessage: (msg: InlineWorkerRequest) => void;
      addEventListener: (_t: 'message', l: (ev: MessageEvent<InlineWorkerResponse>) => void) => void;
      emit: (msg: InlineWorkerResponse) => void;
    } = {
      messages: [],
      listeners: [],
      postMessage(msg) {
        this.messages.push(msg);
        if (msg.type === 'init') {
          setTimeout(() => this.emit({ type: 'ready', backend: 'webgpu', modelId: INLINE_DEFAULT_MODEL_ID, loadTimeMs: 12 }), 0);
        } else if (msg.type === 'unload') {
          setTimeout(() => this.emit({ type: 'unloaded' }), 0);
        }
      },
      addEventListener(_t, l) {
        this.listeners.push(l);
      },
      emit(msg) {
        for (const l of this.listeners) l({ data: msg } as MessageEvent<InlineWorkerResponse>);
      },
    };
    const pausedChatWorker: {
      messages: ChatWorkerRequest[];
      listeners: Array<(ev: MessageEvent<ChatWorkerResponse>) => void>;
      postMessage: (msg: ChatWorkerRequest) => void;
      addEventListener: (_t: 'message', l: (ev: MessageEvent<ChatWorkerResponse>) => void) => void;
      emit: (msg: ChatWorkerResponse) => void;
    } = {
      messages: [],
      listeners: [],
      postMessage(msg) {
        this.messages.push(msg);
        if (msg.type === 'init' || msg.type === 'switch_model') {
          setTimeout(() => this.emit({ type: 'ready', backend: 'webgpu', modelId: CHAT_DEFAULT_MODEL_ID, loadTimeMs: 20 }), 0);
        } else if (msg.type === 'unload') {
          setTimeout(() => this.emit({ type: 'unloaded' }), 0);
        }
      },
      addEventListener(_t, l) {
        this.listeners.push(l);
      },
      emit(msg) {
        for (const l of this.listeners) l({ data: msg } as MessageEvent<ChatWorkerResponse>);
      },
    };

    const pausedInlineClient = new LocalInlineClient({ workerFactory: () => pausedInlineWorker });
    const pausedChatClient = new LocalChatClient({ workerFactory: () => pausedChatWorker });
    const pausedCoord = new ModelCoordinator({
      inlineClient: pausedInlineClient,
      chatClient: pausedChatClient,
      checkCapability: async () => ({
        available: true,
        adapterName: 'MockGPU',
        maxBufferSize: 1 << 30,
        maxStorageBufferBindingSize: 1 << 29,
        canCoHostBothModels: false,
        reason: null,
      }),
    });

    await pausedCoord.activateInline();
    await new Promise((r) => setTimeout(r, 15));
    pausedCoord.pauseInline();
    harness.assertEquals(pausedInlineClient.getSnapshot().status, 'off', 'Paused inline client reports status off');
    harness.assertEquals(pausedInlineClient.getSnapshot().modelLoaded, true, 'Paused inline client retains modelLoaded=true');

    await pausedCoord.loadModel('qwen3.5-2b', 'chat');
    harness.assertEquals(pausedInlineClient.getSnapshot().modelLoaded, false, 'Loading 2B unloads paused 0.8B weights');
    harness.assert(
      pausedInlineWorker.messages.some((m) => m.type === 'unload'),
      'Paused 0.8B worker received unload before 2B load'
    );

    // 4. Stale requestId error in LocalChatClient does not overwrite active ready state
    pausedChatWorker.emit({ type: 'error', requestId: 999999, error: 'stale error' });
    harness.assertEquals(pausedChatClient.getSnapshot().error, null, 'Stale requestId error does not clobber LocalChatClient.error');

    harness.endTest();
  } catch (err: unknown) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  return harness.getSummary();
}

const isDirectExecution =
  process.argv[1] &&
  (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
    process.argv[1].replace(/\\/g, '/').endsWith('tests/qwen35-migration.test.ts'));

if (isDirectExecution) {
  runQwen35MigrationSuite().then((summary) => {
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
    console.log('All Qwen3.5 Migration tests passed!');
  });
}
