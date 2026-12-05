import {
  CHAT_DEFAULT_MODEL_ID,
  INLINE_DEFAULT_MODEL_ID,
  QWEN35_MODELS,
  getQwen35ModelSpec,
  resolveQwen35ModelId,
  routeActionToModel,
  type IdeAiAction,
  type Qwen35ModelId,
  type Qwen35ModelKey,
  type Qwen35ModelSpec,
} from './model-registry';
import {
  LocalInlineClient,
  localInlineClient,
  type InlineClientSnapshot,
} from './local-inline-client';
import {
  LocalChatClient,
  localChatClient,
  type ChatClientSnapshot,
} from './local-chat-client';
import {
  checkWebGpuCapability,
  type InferenceDevice,
  type LocalAiErrorCategory,
  type WebGpuCapabilityReport,
} from './workers/hardware';
import type { ChatWorkerMessageInput } from './workers/chat.worker';

export interface ModelPerformanceMetrics {
  modelId: Qwen35ModelId;
  activeBackend: InferenceDevice | null;
  loadTimeMs: number | null;
  lastTtftMs: number | null;
  avgTtftMs: number | null;
  lastTokensPerSec: number | null;
  avgTokensPerSec: number | null;
  generationCount: number;
  lastGeneratedTokens: number | null;
}

export interface CoordinatorModelInfo {
  spec: Qwen35ModelSpec;
  status: 'unloaded' | 'loading' | 'ready' | 'disposed' | 'error';
  progress: number;
  backend: InferenceDevice | null;
  isGenerating: boolean;
  error: string | null;
  errorCategory: LocalAiErrorCategory | null;
  metrics: ModelPerformanceMetrics;
}

export interface ModelCoordinatorSnapshot {
  initialized: boolean;
  capability: WebGpuCapabilityReport | null;
  activeModelId: Qwen35ModelId | null;
  manualOverride: Qwen35ModelKey | null;
  models: Record<Qwen35ModelKey, CoordinatorModelInfo>;
}

interface MetricAccumulator {
  ttftSumMs: number;
  ttftCount: number;
  tpsSum: number;
  tpsCount: number;
}

function createEmptyMetrics(modelId: Qwen35ModelId): ModelPerformanceMetrics {
  return {
    modelId,
    activeBackend: null,
    loadTimeMs: null,
    lastTtftMs: null,
    avgTtftMs: null,
    lastTokensPerSec: null,
    avgTokensPerSec: null,
    generationCount: 0,
    lastGeneratedTokens: null,
  };
}

function cloneMetrics(m: ModelPerformanceMetrics): ModelPerformanceMetrics {
  return { ...m };
}

function cloneModelInfo(info: CoordinatorModelInfo): CoordinatorModelInfo {
  return {
    ...info,
    metrics: cloneMetrics(info.metrics),
  };
}

export class ModelCoordinator {
  private inlineClient: LocalInlineClient;
  private chatClient: LocalChatClient;
  private checkCapabilityFn: () => Promise<WebGpuCapabilityReport>;

  private initialized = false;
  private capability: WebGpuCapabilityReport | null = null;
  private initPromise: Promise<WebGpuCapabilityReport> | null = null;
  private manualOverride: Qwen35ModelKey | null = null;

  private last2bDisposed = false;
  private lastChatTarget: Qwen35ModelId = CHAT_DEFAULT_MODEL_ID;
  private activeInlineRequests = 0;
  private transitionQueue: Promise<void> = Promise.resolve();

  private runSerializedTransition<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.transitionQueue.then(fn, fn);
    this.transitionQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  private isInlineOccupyingMemory(inlineSnap: InlineClientSnapshot): boolean {
    return (
      inlineSnap.status === 'loading' ||
      inlineSnap.status === 'ready' ||
      inlineSnap.modelLoaded ||
      inlineSnap.isInitializing
    );
  }

  private metrics: Record<Qwen35ModelKey, ModelPerformanceMetrics> = {
    'qwen3.5-0.8b': createEmptyMetrics(INLINE_DEFAULT_MODEL_ID),
    'qwen3.5-2b': createEmptyMetrics(CHAT_DEFAULT_MODEL_ID),
  };

  private accumulators: Record<Qwen35ModelKey, MetricAccumulator> = {
    'qwen3.5-0.8b': { ttftSumMs: 0, ttftCount: 0, tpsSum: 0, tpsCount: 0 },
    'qwen3.5-2b': { ttftSumMs: 0, ttftCount: 0, tpsSum: 0, tpsCount: 0 },
  };

  private snapshot: ModelCoordinatorSnapshot;
  private listeners = new Set<(snapshot: ModelCoordinatorSnapshot) => void>();

  constructor(deps?: {
    inlineClient?: LocalInlineClient;
    chatClient?: LocalChatClient;
    checkCapability?: () => Promise<WebGpuCapabilityReport>;
  }) {
    this.inlineClient = deps?.inlineClient ?? localInlineClient;
    this.chatClient = deps?.chatClient ?? localChatClient;
    this.checkCapabilityFn = deps?.checkCapability ?? (() => checkWebGpuCapability());

    this.snapshot = this.buildSnapshot(
      this.inlineClient.getSnapshot(),
      this.chatClient.getSnapshot()
    );

    this.inlineClient.subscribe((inlineSnap) => {
      this.reconcileAndEmit(inlineSnap, this.chatClient.getSnapshot());
    });
    this.chatClient.subscribe((chatSnap) => {
      this.reconcileAndEmit(this.inlineClient.getSnapshot(), chatSnap);
    });
  }

  private buildSnapshot(
    inlineSnap: InlineClientSnapshot,
    chatSnap: ChatClientSnapshot
  ): ModelCoordinatorSnapshot {
    const chatTargetRaw = chatSnap.modelId ?? chatSnap.selectedModelId;
    const chatTargetSpec = getQwen35ModelSpec(chatTargetRaw);
    const chatTargetId: Qwen35ModelId = chatTargetSpec?.id ?? CHAT_DEFAULT_MODEL_ID;

    if (chatSnap.status === 'disposed') {
      if (this.lastChatTarget === CHAT_DEFAULT_MODEL_ID || chatTargetId === CHAT_DEFAULT_MODEL_ID) {
        this.last2bDisposed = true;
      }
    } else if (
      chatTargetId === CHAT_DEFAULT_MODEL_ID &&
      (chatSnap.status === 'loading' || chatSnap.status === 'ready' || chatSnap.status === 'idle')
    ) {
      if (chatSnap.status === 'loading' || chatSnap.status === 'ready') {
        this.last2bDisposed = false;
      }
    }
    this.lastChatTarget = chatTargetId;

    // Sync loadTimeMs and activeBackend into metrics from live snapshots
    if (inlineSnap.status === 'ready') {
      this.metrics['qwen3.5-0.8b'].activeBackend = inlineSnap.backend;
      if (inlineSnap.loadTimeMs !== null) {
        this.metrics['qwen3.5-0.8b'].loadTimeMs = inlineSnap.loadTimeMs;
      }
    }
    if (chatSnap.status === 'ready' && chatTargetSpec) {
      this.metrics[chatTargetSpec.key].activeBackend = chatSnap.backend;
      if (chatSnap.loadTimeMs !== null) {
        this.metrics[chatTargetSpec.key].loadTimeMs = chatSnap.loadTimeMs;
      }
    }

    const chatTargets08b =
      chatTargetId === INLINE_DEFAULT_MODEL_ID &&
      (chatSnap.status === 'loading' || chatSnap.status === 'ready' || chatSnap.status === 'error');

    const info08b: CoordinatorModelInfo = chatTargets08b
      ? {
          spec: QWEN35_MODELS['qwen3.5-0.8b'],
          status: chatSnap.status === 'loading' || chatSnap.status === 'ready' || chatSnap.status === 'error'
            ? chatSnap.status
            : 'unloaded',
          progress: chatSnap.progress,
          backend: chatSnap.backend,
          isGenerating: chatSnap.isGenerating,
          error: chatSnap.error,
          errorCategory: chatSnap.errorCategory,
          metrics: cloneMetrics(this.metrics['qwen3.5-0.8b']),
        }
      : {
          spec: QWEN35_MODELS['qwen3.5-0.8b'],
          status: inlineSnap.status === 'off' ? 'unloaded' : inlineSnap.status,
          progress: inlineSnap.progress,
          backend: inlineSnap.backend,
          isGenerating: this.activeInlineRequests > 0,
          error: inlineSnap.error,
          errorCategory: inlineSnap.errorCategory,
          metrics: cloneMetrics(this.metrics['qwen3.5-0.8b']),
        };

    const chatTargets2b = chatTargetId === CHAT_DEFAULT_MODEL_ID;
    const status2b: CoordinatorModelInfo['status'] = chatTargets2b
      ? chatSnap.status === 'idle'
        ? this.last2bDisposed
          ? 'disposed'
          : 'unloaded'
        : chatSnap.status
      : this.last2bDisposed
        ? 'disposed'
        : 'unloaded';

    const info2b: CoordinatorModelInfo = chatTargets2b
      ? {
          spec: QWEN35_MODELS['qwen3.5-2b'],
          status: status2b,
          progress: chatSnap.progress,
          backend: chatSnap.backend,
          isGenerating: chatSnap.isGenerating,
          error: chatSnap.error,
          errorCategory: chatSnap.errorCategory,
          metrics: cloneMetrics(this.metrics['qwen3.5-2b']),
        }
      : {
          spec: QWEN35_MODELS['qwen3.5-2b'],
          status: status2b,
          progress: 0,
          backend: null,
          isGenerating: false,
          error: null,
          errorCategory: null,
          metrics: cloneMetrics(this.metrics['qwen3.5-2b']),
        };

    let activeModelId: Qwen35ModelId | null = null;
    if (chatSnap.status === 'ready' || chatSnap.status === 'loading') {
      activeModelId = chatTargetId;
    } else if (inlineSnap.status === 'ready' || inlineSnap.status === 'loading') {
      activeModelId = INLINE_DEFAULT_MODEL_ID;
    }

    return {
      initialized: this.initialized,
      capability: this.capability,
      activeModelId,
      manualOverride: this.manualOverride,
      models: {
        'qwen3.5-0.8b': info08b,
        'qwen3.5-2b': info2b,
      },
    };
  }

  private reconcileAndEmit(
    inlineSnap = this.inlineClient.getSnapshot(),
    chatSnap = this.chatClient.getSnapshot()
  ) {
    this.snapshot = this.buildSnapshot(inlineSnap, chatSnap);
    const snapCopy = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapCopy);
    }
  }

  private recordGenerationMetrics(
    key: Qwen35ModelKey,
    data: {
      backend: InferenceDevice | null;
      loadTimeMs: number | null;
      ttftMs: number | null;
      tokensPerSec: number | null;
      generatedTokens: number | null;
    }
  ) {
    const target = this.metrics[key];
    const acc = this.accumulators[key];

    if (data.backend !== null) {
      target.activeBackend = data.backend;
    }
    if (typeof data.loadTimeMs === 'number' && Number.isFinite(data.loadTimeMs)) {
      target.loadTimeMs = data.loadTimeMs;
    }
    target.generationCount += 1;
    target.lastGeneratedTokens = data.generatedTokens;

    if (typeof data.ttftMs === 'number' && Number.isFinite(data.ttftMs) && data.ttftMs >= 0) {
      target.lastTtftMs = data.ttftMs;
      acc.ttftSumMs += data.ttftMs;
      acc.ttftCount += 1;
      target.avgTtftMs = acc.ttftCount > 0 ? acc.ttftSumMs / acc.ttftCount : null;
    }

    if (
      typeof data.tokensPerSec === 'number' &&
      Number.isFinite(data.tokensPerSec) &&
      data.tokensPerSec > 0
    ) {
      target.lastTokensPerSec = data.tokensPerSec;
      acc.tpsSum += data.tokensPerSec;
      acc.tpsCount += 1;
      target.avgTokensPerSec = acc.tpsCount > 0 ? acc.tpsSum / acc.tpsCount : null;
    }
  }

  async initialize(forceRefresh = false): Promise<WebGpuCapabilityReport> {
    if (this.capability !== null && !forceRefresh) {
      if (!this.initialized) {
        this.initialized = true;
        this.reconcileAndEmit();
      }
      return this.capability;
    }

    if (this.initPromise && !forceRefresh) {
      return this.initPromise;
    }

    const op = (async () => {
      let report: WebGpuCapabilityReport;
      try {
        report = await this.checkCapabilityFn();
      } catch (err) {
        report = {
          available: false,
          maxBufferSize: null,
          maxStorageBufferBindingSize: null,
          canCoHostBothModels: false,
          reason:
            err instanceof Error && err.message
              ? err.message
              : 'WebGPU capability check failed; falling back to CPU (WASM).',
        };
      }
      this.capability = report;
      this.initialized = true;
      this.reconcileAndEmit();
      return report;
    })();

    this.initPromise = op;
    try {
      return await op;
    } finally {
      if (this.initPromise === op) {
        this.initPromise = null;
      }
    }
  }

  getCapability(): WebGpuCapabilityReport | null {
    return this.capability;
  }

  setManualOverride(override: Qwen35ModelKey | Qwen35ModelId | null): void {
    if (
      override === null ||
      override === undefined ||
      (typeof override === 'string' && override.trim() === '')
    ) {
      this.manualOverride = null;
    } else {
      const spec = getQwen35ModelSpec(resolveQwen35ModelId(override));
      this.manualOverride = spec ? spec.key : null;
    }
    this.reconcileAndEmit();
  }

  getManualOverride(): Qwen35ModelKey | null {
    return this.manualOverride;
  }

  async loadModel(
    modelOrKey: Qwen35ModelKey | Qwen35ModelId,
    targetSlot?: 'inline' | 'chat'
  ): Promise<void> {
    return this.runSerializedTransition(async () => {
      if (this.capability === null) {
        await this.initialize();
      }

      const resolvedId = resolveQwen35ModelId(modelOrKey);
      const spec = getQwen35ModelSpec(resolvedId)!;
      const slot: 'inline' | 'chat' = spec.key === 'qwen3.5-2b' ? 'chat' : (targetSlot ?? 'inline');

      const canCoHost = Boolean(this.capability?.canCoHostBothModels);
      const inlineSnap = this.inlineClient.getSnapshot();
      const chatSnap = this.chatClient.getSnapshot();
      const inlineActive = this.isInlineOccupyingMemory(inlineSnap);
      const chatActive = chatSnap.status === 'loading' || chatSnap.status === 'ready';
      const chatModel = chatSnap.modelId ?? chatSnap.selectedModelId;

      if (slot === 'chat') {
        if (spec.key === 'qwen3.5-0.8b') {
          // Unconditional 0.8B non-duplication guard even when canCoHostBothModels is true
          if (inlineActive) {
            await this.inlineClient.unload();
          }
        } else {
          this.last2bDisposed = false;
          if (!canCoHost && inlineActive) {
            await this.inlineClient.unload();
          }
        }
        await this.chatClient.switchModel(spec.id);
        return;
      }

      // slot === 'inline' (always Qwen3.5-0.8B)
      if (chatActive && (!canCoHost || chatModel === INLINE_DEFAULT_MODEL_ID)) {
        await this.chatClient.unload();
      }
      this.inlineClient.init();
    });
  }

  async unloadModel(modelOrKey?: Qwen35ModelKey | Qwen35ModelId): Promise<void> {
    return this.runSerializedTransition(async () => {
      if (modelOrKey === undefined) {
        this.last2bDisposed = false;
        const inlineSnap = this.inlineClient.getSnapshot();
        const chatSnap = this.chatClient.getSnapshot();
        const tasks: Array<Promise<void>> = [];
        if (inlineSnap.status !== 'off' || inlineSnap.modelLoaded || inlineSnap.isInitializing) {
          tasks.push(this.inlineClient.unload());
        }
        if (chatSnap.status !== 'idle') {
          tasks.push(this.chatClient.unload());
        }
        await Promise.all(tasks);
        this.reconcileAndEmit();
        return;
      }

      const resolvedId = resolveQwen35ModelId(modelOrKey);
      const spec = getQwen35ModelSpec(resolvedId)!;
      const inlineSnap = this.inlineClient.getSnapshot();
      const chatSnap = this.chatClient.getSnapshot();
      const chatModel = chatSnap.modelId ?? chatSnap.selectedModelId;

      if (spec.key === 'qwen3.5-0.8b') {
        const tasks: Array<Promise<void>> = [];
        if (inlineSnap.status !== 'off' || inlineSnap.modelLoaded || inlineSnap.isInitializing) {
          tasks.push(this.inlineClient.unload());
        }
        if (chatSnap.status !== 'idle' && chatModel === INLINE_DEFAULT_MODEL_ID) {
          tasks.push(this.chatClient.unload());
        }
        await Promise.all(tasks);
        this.reconcileAndEmit();
        return;
      }

      this.last2bDisposed = false;
      if (chatSnap.status !== 'idle' && chatModel === CHAT_DEFAULT_MODEL_ID) {
        await this.chatClient.unload();
      }
      this.reconcileAndEmit();
    });
  }

  async activateInline(): Promise<void> {
    await this.loadModel('qwen3.5-0.8b', 'inline');
  }

  pauseInline(): void {
    this.inlineClient.pause();
  }

  async requestInlineCompletion(
    prefix: string,
    suffix: string,
    options?: {
      language?: string;
      isCancelled?: () => boolean;
      action?: 'inline_completion' | 'next_line' | 'quick_syntax_fix';
      manualOverride?: Qwen35ModelKey | Qwen35ModelId | null;
    }
  ): Promise<string | null> {
    const routed = routeActionToModel(
      options?.action ?? 'inline_completion',
      options?.manualOverride
    );
    if (routed.key !== 'qwen3.5-0.8b') {
      throw new Error('Inline completions only support Qwen3.5-0.8B.');
    }

    this.activeInlineRequests += 1;
    this.reconcileAndEmit();

    const startMs = Date.now();
    try {
      const result = await this.inlineClient.requestCompletion(
        prefix,
        suffix,
        options?.isCancelled,
        options?.language
      );

      if (result !== null) {
        const endMs = Date.now();
        const elapsedMs = Math.max(0, endMs - startMs);
        const snap = this.inlineClient.getSnapshot();
        const estimatedTokens = result.length > 0 ? Math.max(1, Math.ceil(result.length / 4)) : 0;
        const ttftMs = snap.ttftMs ?? elapsedMs;
        const tokensPerSec =
          snap.tokensPerSec ??
          (estimatedTokens > 0 && elapsedMs > 0 ? (estimatedTokens / elapsedMs) * 1000 : 0);

        this.recordGenerationMetrics('qwen3.5-0.8b', {
          backend: snap.backend,
          loadTimeMs: snap.loadTimeMs,
          ttftMs,
          tokensPerSec,
          generatedTokens: estimatedTokens,
        });
      }

      return result;
    } finally {
      this.activeInlineRequests = Math.max(0, this.activeInlineRequests - 1);
      this.reconcileAndEmit();
    }
  }

  async generate(options: {
    action?: IdeAiAction;
    messages: ChatWorkerMessageInput[];
    manualOverride?: Qwen35ModelKey | Qwen35ModelId | null;
  }): Promise<string> {
    return this.streamGenerate({
      ...options,
      onToken: () => {},
    });
  }

  async streamGenerate(options: {
    action?: IdeAiAction;
    messages: ChatWorkerMessageInput[];
    onToken: (token: string) => void;
    manualOverride?: Qwen35ModelKey | Qwen35ModelId | null;
    maxNewTokens?: number;
    isCancelled?: () => boolean;
  }): Promise<string> {
    const startMs = Date.now();
    let firstTokenAtMs: number | null = null;
    let emittedTokens = 0;
    let accumulated = '';

    const wrappedOnToken = (token: string) => {
      if (options.isCancelled?.()) return;
      if (firstTokenAtMs === null) {
        firstTokenAtMs = Date.now();
      }
      if (token) {
        emittedTokens += 1;
      }
      accumulated += token;
      options.onToken(token);
    };

    const { spec, genPromise, cancelled } = await this.runSerializedTransition(async () => {
      if (this.capability === null) {
        await this.initialize();
      }

      const routedSpec = routeActionToModel(
        options.action ?? 'complex_chat',
        options.manualOverride ?? this.manualOverride
      );

      const canCoHost = Boolean(this.capability?.canCoHostBothModels);
      const inlineSnap = this.inlineClient.getSnapshot();
      const inlineActive = this.isInlineOccupyingMemory(inlineSnap);

      if (inlineActive && (routedSpec.key === 'qwen3.5-0.8b' || !canCoHost)) {
        await this.inlineClient.unload();
      }

      if (routedSpec.key === 'qwen3.5-2b') {
        this.last2bDisposed = false;
      }

      const chatSnap = this.chatClient.getSnapshot();
      if (
        chatSnap.selectedModelId !== routedSpec.id ||
        (chatSnap.modelId !== null && chatSnap.modelId !== routedSpec.id)
      ) {
        await this.chatClient.switchModel(routedSpec.id);
      }

      if (options.isCancelled?.()) {
        return { spec: routedSpec, genPromise: Promise.resolve(), cancelled: true };
      }

      const promise = this.chatClient.generate(
        options.messages,
        wrappedOnToken,
        routedSpec.id,
        options.maxNewTokens !== undefined ? { maxNewTokens: options.maxNewTokens } : undefined
      );
      return { spec: routedSpec, genPromise: promise, cancelled: false };
    });

    await genPromise;

    if (cancelled || options.isCancelled?.()) {
      this.reconcileAndEmit();
      return accumulated;
    }

    const endMs = Date.now();
    const elapsedMs = Math.max(0, endMs - startMs);
    const afterSnap = this.chatClient.getSnapshot();
    const ttftMs =
      afterSnap.ttftMs ??
      (firstTokenAtMs !== null ? Math.max(0, firstTokenAtMs - startMs) : elapsedMs);
    const tokensPerSec =
      afterSnap.tokensPerSec ??
      (emittedTokens > 0 && elapsedMs > 0 ? (emittedTokens / elapsedMs) * 1000 : 0);

    this.recordGenerationMetrics(spec.key, {
      backend: afterSnap.backend,
      loadTimeMs: afterSnap.loadTimeMs,
      ttftMs,
      tokensPerSec,
      generatedTokens: emittedTokens,
    });
    this.reconcileAndEmit();

    return accumulated;
  }

  cancelGeneration(target: 'inline' | 'chat' | 'all' = 'all'): void {
    if (target === 'chat' || target === 'all') {
      this.chatClient.stop();
    }
    if (target === 'inline' || target === 'all') {
      this.inlineClient.pause();
    }
  }

  cancelDownload(modelOrKey?: Qwen35ModelKey | Qwen35ModelId): void {
    if (modelOrKey === undefined) {
      this.inlineClient.cancelLoad();
      this.chatClient.cancelLoad();
      return;
    }

    const resolvedId = resolveQwen35ModelId(modelOrKey);
    const spec = getQwen35ModelSpec(resolvedId)!;
    const chatSnap = this.chatClient.getSnapshot();
    const chatTarget = chatSnap.modelId ?? chatSnap.selectedModelId;

    if (spec.key === 'qwen3.5-0.8b') {
      this.inlineClient.cancelLoad();
      if (chatTarget === INLINE_DEFAULT_MODEL_ID && chatSnap.status === 'loading') {
        this.chatClient.cancelLoad();
      }
      return;
    }

    if (chatTarget === CHAT_DEFAULT_MODEL_ID && chatSnap.status === 'loading') {
      this.chatClient.cancelLoad();
    }
  }

  getModelInfo(): Record<Qwen35ModelKey, CoordinatorModelInfo>;
  getModelInfo(modelOrKey: Qwen35ModelKey | Qwen35ModelId): CoordinatorModelInfo;
  getModelInfo(
    modelOrKey?: Qwen35ModelKey | Qwen35ModelId
  ): Record<Qwen35ModelKey, CoordinatorModelInfo> | CoordinatorModelInfo {
    if (modelOrKey !== undefined) {
      const spec = getQwen35ModelSpec(resolveQwen35ModelId(modelOrKey))!;
      return cloneModelInfo(this.snapshot.models[spec.key]);
    }
    return {
      'qwen3.5-0.8b': cloneModelInfo(this.snapshot.models['qwen3.5-0.8b']),
      'qwen3.5-2b': cloneModelInfo(this.snapshot.models['qwen3.5-2b']),
    };
  }

  getPerformanceMetrics(): Record<Qwen35ModelKey, ModelPerformanceMetrics>;
  getPerformanceMetrics(modelOrKey: Qwen35ModelKey | Qwen35ModelId): ModelPerformanceMetrics;
  getPerformanceMetrics(
    modelOrKey?: Qwen35ModelKey | Qwen35ModelId
  ): Record<Qwen35ModelKey, ModelPerformanceMetrics> | ModelPerformanceMetrics {
    if (modelOrKey !== undefined) {
      const spec = getQwen35ModelSpec(resolveQwen35ModelId(modelOrKey))!;
      return cloneMetrics(this.metrics[spec.key]);
    }
    return {
      'qwen3.5-0.8b': cloneMetrics(this.metrics['qwen3.5-0.8b']),
      'qwen3.5-2b': cloneMetrics(this.metrics['qwen3.5-2b']),
    };
  }

  getSnapshot(): ModelCoordinatorSnapshot {
    return {
      initialized: this.snapshot.initialized,
      capability: this.snapshot.capability ? { ...this.snapshot.capability } : null,
      activeModelId: this.snapshot.activeModelId,
      manualOverride: this.snapshot.manualOverride,
      models: {
        'qwen3.5-0.8b': cloneModelInfo(this.snapshot.models['qwen3.5-0.8b']),
        'qwen3.5-2b': cloneModelInfo(this.snapshot.models['qwen3.5-2b']),
      },
    };
  }

  subscribe(listener: (snapshot: ModelCoordinatorSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const modelCoordinator = new ModelCoordinator();
