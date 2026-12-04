/**
 * Exclusive Qwen3.5 dual-model registry and deterministic IDE action router.
 * Kept dependency-free so workers, clients, coordinator, UI components, and Node/TSX tests can import directly.
 */

export type Qwen35ModelKey = 'qwen3.5-0.8b' | 'qwen3.5-2b';

export type Qwen35ModelId =
  | 'onnx-community/Qwen3.5-0.8B-ONNX'
  | 'onnx-community/Qwen3.5-2B-ONNX';

export type Qwen35ModelRole = 'inline' | 'assistant';

export type IdeAiAction =
  | 'inline_completion'
  | 'next_line'
  | 'quick_syntax_fix'
  | 'generate_code'
  | 'explain_code'
  | 'debug_code'
  | 'refactor_code'
  | 'generate_unit'
  | 'complex_chat';

export interface Qwen35ModelSpec {
  key: Qwen35ModelKey;
  id: Qwen35ModelId;
  role: Qwen35ModelRole;
  label: string;
  shortLabel: string;
  params: '0.8B' | '2B';
  description: string;
  downloadSizeMb: { q4f16: number; q4: number };
  downloadSizeLabel: { q4f16: string; q4: string };
  recommendedMinVramMb: number;
  recommendedMinRamMb: number;
}

export const INLINE_DEFAULT_MODEL_ID: Qwen35ModelId = 'onnx-community/Qwen3.5-0.8B-ONNX';
export const CHAT_DEFAULT_MODEL_ID: Qwen35ModelId = 'onnx-community/Qwen3.5-2B-ONNX';

export const QWEN35_MODELS: Record<Qwen35ModelKey, Qwen35ModelSpec> = {
  'qwen3.5-0.8b': {
    key: 'qwen3.5-0.8b',
    id: 'onnx-community/Qwen3.5-0.8B-ONNX',
    role: 'inline',
    label: 'Qwen3.5-0.8B – Inline Assistant',
    shortLabel: 'Qwen3.5-0.8B',
    params: '0.8B',
    description:
      'Lightweight model for low-latency inline completions, next-line suggestions, and quick syntax fixes.',
    downloadSizeMb: { q4f16: 558, q4: 619 },
    downloadSizeLabel: { q4f16: '~558 MB', q4: '~619 MB' },
    recommendedMinVramMb: 1024,
    recommendedMinRamMb: 4096,
  },
  'qwen3.5-2b': {
    key: 'qwen3.5-2b',
    id: 'onnx-community/Qwen3.5-2B-ONNX',
    role: 'assistant',
    label: 'Qwen3.5-2B – Full Code Assistant',
    shortLabel: 'Qwen3.5-2B',
    params: '2B',
    description:
      'Full code assistant for multi-turn chat, code generation, explanation, debugging, and refactoring.',
    downloadSizeMb: { q4f16: 1321, q4: 1465 },
    downloadSizeLabel: { q4f16: '~1.32 GB', q4: '~1.47 GB' },
    recommendedMinVramMb: 2048,
    recommendedMinRamMb: 8192,
  },
};

export const QWEN35_MODEL_LIST: readonly Qwen35ModelSpec[] = [
  QWEN35_MODELS['qwen3.5-0.8b'],
  QWEN35_MODELS['qwen3.5-2b'],
];

export function isSupportedQwen35ModelId(
  value: string | null | undefined
): value is Qwen35ModelId {
  return value === INLINE_DEFAULT_MODEL_ID || value === CHAT_DEFAULT_MODEL_ID;
}

export function getQwen35ModelSpec(
  modelOrKey: string | null | undefined
): Qwen35ModelSpec | null {
  if (!modelOrKey || typeof modelOrKey !== 'string') {
    return null;
  }
  const normalized = modelOrKey.trim();
  if (
    normalized === 'qwen3.5-0.8b' ||
    normalized === INLINE_DEFAULT_MODEL_ID
  ) {
    return QWEN35_MODELS['qwen3.5-0.8b'];
  }
  if (
    normalized === 'qwen3.5-2b' ||
    normalized === CHAT_DEFAULT_MODEL_ID
  ) {
    return QWEN35_MODELS['qwen3.5-2b'];
  }
  return null;
}

export function resolveQwen35ModelId(modelOrKey?: string | null): Qwen35ModelId {
  if (modelOrKey === null || modelOrKey === undefined) {
    return CHAT_DEFAULT_MODEL_ID;
  }
  if (typeof modelOrKey !== 'string') {
    throw new Error(
      `Unsupported Qwen3.5 model "${String(modelOrKey)}". Supported models: ${INLINE_DEFAULT_MODEL_ID}, ${CHAT_DEFAULT_MODEL_ID}.`
    );
  }
  if (modelOrKey.trim() === '') {
    return CHAT_DEFAULT_MODEL_ID;
  }
  const spec = getQwen35ModelSpec(modelOrKey);
  if (!spec) {
    throw new Error(
      `Unsupported Qwen3.5 model "${modelOrKey}". Supported models: ${INLINE_DEFAULT_MODEL_ID}, ${CHAT_DEFAULT_MODEL_ID}.`
    );
  }
  return spec.id;
}

export function routeActionToModel(
  action: IdeAiAction,
  manualOverride?: Qwen35ModelKey | Qwen35ModelId | null
): Qwen35ModelSpec {
  if (manualOverride !== null && manualOverride !== undefined) {
    const overrideSpec = getQwen35ModelSpec(manualOverride);
    if (overrideSpec) {
      return overrideSpec;
    }
  }

  switch (action) {
    case 'inline_completion':
    case 'next_line':
    case 'quick_syntax_fix':
      return QWEN35_MODELS['qwen3.5-0.8b'];
    case 'generate_code':
    case 'explain_code':
    case 'debug_code':
    case 'refactor_code':
    case 'generate_unit':
    case 'complex_chat':
    default:
      return QWEN35_MODELS['qwen3.5-2b'];
  }
}
