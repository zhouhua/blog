import type { CapabilitySlug, CatalogModel, ImageOpMode } from './_catalog';
import {
  CAPABILITY_SLUGS,
  CATALOG,
  DEFAULT_CAPABILITY,
  findModel,
  HIGH_END_IDS,
  LAB_PATH,
  LAB_PREFIX,
  modelsForCapability,
  REQUIRED_LABELS,
} from './_catalog';

export const STORAGE_PREFIX = 'ai-lab:';

const FREEFORM_REPO_RE = /^[\w.-]+\/[\w./-]+$/;
const IDEOGRAM_RE = /ideogram/i;
const RELATIVE_PREFIX_RE = /^\.\//;

export type LastUsedKind = 'hub' | 'local';

export interface LastUsedRecord {
  kind: LastUsedKind;
  modelId: string;
}

export type RestoreAction = 'load-hub' | 'load-local' | 'select';

export interface RestoreInput {
  last: LastUsedRecord | null;
  capability: CapabilitySlug;
  canPersistDirectory: boolean;
  hasDirectoryHandle: boolean;
}

export function isCapabilitySlug(value: string): value is CapabilitySlug {
  return (CAPABILITY_SLUGS as readonly string[]).includes(value);
}

export function capabilityFromPath(pathname: string): CapabilitySlug | null {
  const path = pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : pathname;
  if (path === LAB_PATH)
    return DEFAULT_CAPABILITY;
  if (!path.startsWith(`${LAB_PREFIX}/`))
    return null;
  const slug = path.slice(LAB_PREFIX.length + 1);
  if (!slug || slug.includes('/'))
    return null;
  return isCapabilitySlug(slug) ? slug : null;
}

export function redirectForPath(pathname: string): null | string {
  const path = pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : pathname;
  if (path === LAB_PATH)
    return null;
  if (!path.startsWith(`${LAB_PREFIX}/`))
    return null;
  return capabilityFromPath(path) ? null : LAB_PATH;
}

export function normalizeLabHref(pathname: string, search = ''): string {
  const path = pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : pathname;
  return `${path}${search}`;
}

export function isUnmodifiedLeftClick(
  event: Pick<MouseEvent, 'altKey' | 'button' | 'ctrlKey' | 'metaKey' | 'shiftKey'>,
): boolean {
  return event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export function lastUsedKey(capability: CapabilitySlug): string {
  return `${STORAGE_PREFIX}last:${capability}`;
}

export function parseLastUsed(raw: null | string): LastUsedRecord | null {
  if (!raw)
    return null;
  try {
    const value = JSON.parse(raw) as Partial<LastUsedRecord>;
    if ((value.kind === 'hub' || value.kind === 'local') && typeof value.modelId === 'string' && value.modelId)
      return { kind: value.kind, modelId: value.modelId };
  }
  catch {
    return null;
  }
  return null;
}

export function resolveRestore(input: RestoreInput): RestoreAction {
  const { canPersistDirectory, capability, hasDirectoryHandle, last } = input;
  if (!last)
    return 'select';
  const model = findModel(capability, last.modelId);
  if (!model)
    return 'select';
  if (last.kind === 'hub')
    return 'load-hub';
  if (!canPersistDirectory)
    return 'select';
  return hasDirectoryHandle ? 'load-local' : 'select';
}

export function isCatalogModelId(capability: CapabilitySlug, modelId: string): boolean {
  return Boolean(findModel(capability, modelId));
}

export function resolveCatalogLoad(capability: CapabilitySlug, requested: string): CatalogModel {
  const byId = findModel(capability, requested);
  if (byId)
    return byId;
  throw new Error('只能加载精选名单中的模型');
}

export function looksLikeFreeformRepo(value: string): boolean {
  return FREEFORM_REPO_RE.test(value.trim());
}

export function needsHighEndConfirm(model: CatalogModel): boolean {
  return model.tier === 'high' || (HIGH_END_IDS as readonly string[]).includes(model.id);
}

export function canStartHubDownload(options: {
  model: CatalogModel;
  confirmedHighEnd: boolean;
}): boolean {
  if (!needsHighEndConfirm(options.model))
    return true;
  return options.confirmedHighEnd;
}

export function modelLabel(label: string, dtype?: string): string {
  return dtype ? `${label} · ${dtype}` : label;
}

export function formatTokensPerSecond(tokensPerSecond: number): string {
  const rounded = tokensPerSecond >= 100 ? Math.round(tokensPerSecond) : Math.round(tokensPerSecond * 10) / 10;
  return `${rounded} tokens/s`;
}

export interface ReplyTiming {
  elapsedSeconds: number;
  outputTokens: number;
  tokensPerSecond: number;
}

export function formatDuration(seconds: number, english = false): string {
  const unit = english ? 's' : '秒';
  if (seconds < 1)
    return `${(Math.round(seconds * 100) / 100).toFixed(2)} ${unit}`;
  if (seconds < 10)
    return `${(Math.round(seconds * 10) / 10).toFixed(1)} ${unit}`;
  if (seconds < 60)
    return `${Math.round(seconds)} ${unit}`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return english ? `${minutes} min ${rest} s` : `${minutes} 分 ${rest} 秒`;
}

export function formatReplyTiming(timing: ReplyTiming, english = false): string {
  const duration = formatDuration(timing.elapsedSeconds, english);
  const speed = formatTokensPerSecond(timing.tokensPerSecond);
  return english
    ? `${timing.outputTokens} tokens, ${duration}, ${speed} average`
    : `共 ${timing.outputTokens} tokens，用时 ${duration}，平均 ${speed}`;
}

export const TEXT_GENERATION_MAX_NEW_TOKENS = 2048;
export const TITLE_GENERATION_MAX_NEW_TOKENS = 32;

// Require at least three consecutive copies and 36 generated tokens.
// Short periods need more copies, so ordinary repeated words are left alone.
export function repeatedTailCutoff(tokens: readonly bigint[]): number | undefined {
  const end = tokens.length;
  if (end < 36)
    return undefined;
  for (let period = 1; period * 3 <= end; period++) {
    const copies = Math.max(3, Math.ceil(36 / period));
    const start = end - period * copies;
    if (start < 0)
      continue;
    // Permit a changing list number in otherwise identical long passages.
    let differences = period >= 32 ? 2 : 0;
    for (let i = end - 1; i >= start + period; i--) {
      if (tokens[i] !== tokens[i - period] && --differences < 0)
        break;
    }
    if (differences >= 0)
      return start + period;
  }
  return undefined;
}

export function completeGeneratedText(streamed: string, decoded: string): string {
  if (!decoded)
    return streamed;
  if (!streamed)
    return decoded;
  return decoded.length >= streamed.length ? decoded : streamed;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000_000)
    return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
  if (bytes >= 1_000_000)
    return `${Math.round(bytes / 1_000_000)} MB`;
  return `${Math.round(bytes / 1000)} KB`;
}

export interface FileProgress {
  loaded: number;
  total: number;
}

const PROGRESS_QUERY_RE = /\?.*$/;
const PROGRESS_DOT_SLASH_RE = /^\.?\//;
const MODEL_WEIGHT_FILE_RE = /\.(?:bin|gguf|onnx(?:_data(?:_\d+)?)?|ort|safetensors)(?:$|\?)/i;

export function isPerFileProgress(event: { file?: string | undefined; status?: string | undefined }): boolean {
  return Boolean(event.file) && event.status !== 'progress_total';
}

export function isModelWeightFile(file: string): boolean {
  return MODEL_WEIGHT_FILE_RE.test(progressFileKey(file));
}

export function progressFileKey(file: string): string {
  const withoutQuery = file.replace(PROGRESS_QUERY_RE, '');
  const marker = '/resolve/main/';
  const index = withoutQuery.indexOf(marker);
  const path = index >= 0 ? withoutQuery.slice(index + marker.length) : withoutQuery;
  return path.replace(PROGRESS_DOT_SLASH_RE, '');
}

export function accumulateFileProgress(
  files: Record<string, FileProgress>,
  file: string,
  loaded: number,
  total: number,
): { files: Record<string, FileProgress>; loaded: number; ratio: null | number; total: number } {
  const key = progressFileKey(file);
  const previous = files[key];
  const next = {
    ...files,
    [key]: {
      loaded: Math.max(loaded, previous?.loaded ?? 0),
      total: total || previous?.total || 0,
    },
  };
  let loadedSum = 0;
  let totalSum = 0;
  for (const item of Object.values(next)) {
    loadedSum += item.loaded;
    totalSum += item.total;
  }
  return {
    files: next,
    loaded: loadedSum,
    ratio: totalSum > 0 ? Math.min(1, loadedSum / totalSum) : null,
    total: totalSum,
  };
}

export function cosineSimilarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < length; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  if (na === 0 || nb === 0)
    return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function catalogCompletenessErrors(): string[] {
  const errors: string[] = [];
  for (const slug of CAPABILITY_SLUGS) {
    const labels = modelsForCapability(slug).map(item => item.label);
    for (const required of REQUIRED_LABELS[slug]) {
      if (!labels.includes(required))
        errors.push(`${slug} 缺少 ${required}`);
    }
  }
  const ideogram = CATALOG.some(item => IDEOGRAM_RE.test(item.label) || IDEOGRAM_RE.test(item.source));
  if (ideogram)
    errors.push('第一版不应包含 Ideogram');
  return errors;
}

export interface LocalModelIdentity {
  architectures: string[];
  modelType?: string | undefined;
  name?: string | undefined;
}

export function requiredLocalFiles(model: CatalogModel): string[] {
  if (model.runtime === 't2i-onnx')
    return ['unet/model.onnx', 'text_encoder/model.onnx', 'vae_decoder/model.onnx'];
  if (model.task === 'supertonic-3') {
    return [
      'onnx/duration_predictor.onnx',
      'onnx/text_encoder.onnx',
      'onnx/vector_estimator.onnx',
      'onnx/vocoder.onnx',
      'onnx/tts.json',
      'onnx/unicode_indexer.json',
      'voice_styles',
    ];
  }
  if (model.task === 'kokoro')
    return ['config.json', 'onnx', 'voices'];
  if (model.runtime === 'diffusers' || model.runtime === 'diffusers-modular')
    return ['model_index.json'];
  return ['config.json', 'onnx'];
}

export function missingLocalFiles(model: CatalogModel, files: string[]): string[] {
  const normalized = files.map(file => file.replace(RELATIVE_PREFIX_RE, ''));
  return requiredLocalFiles(model).filter((needed) => {
    if (needed === 'model_index.json') {
      return !normalized.some(file => file.endsWith('model_index.json') || file.endsWith('modular_model_index.json'));
    }
    if (needed === 'config.json')
      return !normalized.some(file => file === 'config.json' || file.endsWith('/config.json'));
    if (needed === 'onnx')
      return !normalized.some(file => file.includes('onnx/') && file.endsWith('.onnx'));
    if (needed === 'voices')
      return !normalized.some(file => file.includes('voices/') && file.endsWith('.bin'));
    if (needed === 'voice_styles')
      return !normalized.some(file => file.includes('voice_styles/') && file.endsWith('.json'));
    return !normalized.some(file => file.endsWith(needed) || file.includes(needed));
  });
}

export function parseLocalModelIdentity(configText: string): LocalModelIdentity {
  try {
    const value = JSON.parse(configText) as {
      _name_or_path?: string;
      architectures?: string[];
      model_type?: string;
      name_or_path?: string;
    };
    return {
      architectures: Array.isArray(value.architectures) ? value.architectures : [],
      modelType: value.model_type,
      name: value._name_or_path ?? value.name_or_path,
    };
  }
  catch {
    return { architectures: [] };
  }
}

function localMatchTokens(model: CatalogModel): string[] {
  const source = model.source.toLowerCase();
  const tail = source.split('/').pop() ?? source;
  return [model.id.toLowerCase(), model.label.toLowerCase(), source, tail].filter(token => token.length >= 3);
}

function identityMatchesModel(model: CatalogModel, identity: LocalModelIdentity | undefined): boolean {
  const name = identity?.name?.toLowerCase() ?? '';
  if (!name)
    return false;
  return localMatchTokens(model).some(token => name.includes(token) || token.includes(name));
}

export function matchLocalCatalogModel(options: {
  capability: CapabilitySlug;
  files: string[];
  identity?: LocalModelIdentity | undefined;
  imageOp?: ImageOpMode | undefined;
}): CatalogModel | undefined {
  const candidates = modelsForCapability(options.capability)
    .filter(model => !options.imageOp || model.imageOp === options.imageOp)
    .filter(model => missingLocalFiles(model, options.files).length === 0);
  if (candidates.length === 0)
    return undefined;
  if (candidates.length === 1)
    return candidates[0];

  const named = candidates.filter(model => identityMatchesModel(model, options.identity));
  if (named.length === 1)
    return named[0];

  const fileBlob = options.files.join('\n').toLowerCase();
  const byPath = candidates.filter((model) => {
    const tail = model.source.split('/').pop()?.toLowerCase() ?? '';
    return tail.length >= 4 && fileBlob.includes(tail);
  });
  if (byPath.length === 1)
    return byPath[0];

  return undefined;
}

export function vectorModeSupport(
  model: CatalogModel,
  mode: 'image-text' | 'image' | 'text',
): boolean {
  if (mode === 'image-text')
    return Boolean(model.supportsImageText);
  if (model.supportsImageText)
    return true;
  if (mode === 'text')
    return model.task === 'feature-extraction';
  return model.task === 'image-feature-extraction';
}

export const KOKORO_STYLE_DIM = 256;
export const KOKORO_STYLE_ROWS = 510;

export function selectKokoroStyle(voice: Float32Array, tokenCount: number): Float32Array {
  if (voice.length === KOKORO_STYLE_DIM)
    return voice;
  const row = Math.min(Math.max(tokenCount - 2, 0), KOKORO_STYLE_ROWS - 1);
  const offset = row * KOKORO_STYLE_DIM;
  if (voice.length < offset + KOKORO_STYLE_DIM)
    throw new Error('Kokoro 音色文件不完整');
  return voice.slice(offset, offset + KOKORO_STYLE_DIM);
}

export function canRunInference(modelReady: boolean): boolean {
  return modelReady;
}

export function supportsDirectoryPersistence(userAgent: string, hasShowDirectoryPicker: boolean): boolean {
  if (!hasShowDirectoryPicker)
    return false;
  const ua = userAgent.toLowerCase();
  if (ua.includes('firefox'))
    return false;
  if (ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium') && !ua.includes('edg'))
    return false;
  return true;
}

const TITLE_MAX = 32;
const TITLE_PREFIX_RE = /^(?:标题|title)\s*[:：-]\s*/i;
const TITLE_WRAP_RE = /^["'“「『]+|["'”」』]+$/g;
const TITLE_SPACE_RE = /\s+/g;
const TITLE_INSTRUCTION_RE = /只输出|标题|reply with the title|\btitle\b/i;
const TITLE_SENTENCE_RE = /[!?。！？]/;
const TITLE_LEAD_RE = /^(?:[在我用请这]|以下|下面)|^(?:here|this|the chat)\b/i;

export function compactTitle(text: string, max = TITLE_MAX): string {
  const line = text.replace(TITLE_SPACE_RE, ' ').trim().replace(TITLE_PREFIX_RE, '').replace(TITLE_WRAP_RE, '').trim();
  if (!line)
    return '';
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export function draftChatTitle(input: {
  capabilityLabel: string;
  lyrics?: string | undefined;
  modeLabel?: string | undefined;
  outputText?: string | undefined;
  prompt?: string | undefined;
  prompt2?: string | undefined;
  query?: string | undefined;
}): string {
  const source = [input.prompt, input.lyrics, input.query, input.prompt2, input.outputText]
    .map(value => compactTitle(value ?? ''))
    .find(Boolean);
  if (source)
    return source;
  if (input.modeLabel)
    return compactTitle(`${input.capabilityLabel} · ${input.modeLabel}`);
  return input.capabilityLabel;
}

export function canRefineChatTitle(model: { capability: string; task?: string | undefined }): boolean {
  return model.capability === 'text-generation' && model.task !== 'translation';
}

export function titlePrompt(seed: string, english: boolean): string {
  return english
    ? `Write a short title of at most 8 words for this chat. Reply with the title only.\n${seed}`
    : `用不超过12个字给这段内容起一个标题，只输出标题。\n${seed}`;
}

export function sanitizeGeneratedTitle(text: string, fallback: string): string {
  const first = (text.split('\n')[0] ?? '').replace(TITLE_SENTENCE_RE, ' ').trim();
  const cleaned = compactTitle(first, 20);
  if (!cleaned || cleaned === fallback)
    return fallback;
  if (TITLE_INSTRUCTION_RE.test(cleaned) || TITLE_LEAD_RE.test(cleaned))
    return fallback;
  if (cleaned.length > 16 || cleaned.split(' ').length > 8)
    return fallback;
  if (fallback && cleaned.includes(fallback.slice(0, Math.min(8, fallback.length))))
    return fallback;
  return cleaned;
}
