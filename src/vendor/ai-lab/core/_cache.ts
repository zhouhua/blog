import type { CatalogModel } from './_catalog';

export const HUB_CACHE_NAME = 'ai-lab-hub';
export const TRANSFORMERS_CACHE_NAME = 'transformers-cache';

const WEIGHT_FILE_RE = /\.(?:bin|gguf|onnx|ort|safetensors)(?:$|\?)/i;
const MIN_WEIGHT_BYTES = 1_000_000;
const DTYPE_FILE_SUFFIXES = [
  '_q4f16',
  '_q2f16',
  '_q1f16',
  '_fp16',
  '_quantized',
  '_uint8',
  '_int8',
  '_bnb4',
  '_q4',
  '_q2',
  '_q1',
] as const;
const DTYPE_SUFFIX: Record<string, string> = {
  bnb4: '_bnb4',
  fp16: '_fp16',
  fp32: '',
  int8: '_int8',
  q1: '_q1',
  q1f16: '_q1f16',
  q2: '_q2',
  q2f16: '_q2f16',
  q4: '_q4',
  q4f16: '_q4f16',
  q8: '_quantized',
  uint8: '_uint8',
};

export type CacheState = 'cached' | 'none' | 'partial';

export interface ModelCacheInfo {
  bytes: number;
  files: number;
  state: CacheState;
}

export function cacheUrlBelongsToRepo(url: string, repo: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname === 'huggingface.co' && parsed.pathname.startsWith(`/${repo}/`);
  }
  catch {
    return false;
  }
}

function cacheFileName(url: string): string {
  try {
    return new URL(url).pathname.split('/').pop() ?? url;
  }
  catch {
    return url.split('/').pop() ?? url;
  }
}

function weightFileSuffix(url: string): string {
  const name = cacheFileName(url);
  return DTYPE_FILE_SUFFIXES.find(suffix => name.includes(suffix)) ?? '';
}

export function cacheFilesForDtype(
  files: { bytes: number; url: string }[],
  dtype?: string,
): { bytes: number; url: string }[] {
  if (!dtype || !(dtype in DTYPE_SUFFIX))
    return files;
  const expected = DTYPE_SUFFIX[dtype];
  return files.filter((file) => {
    if (!WEIGHT_FILE_RE.test(file.url))
      return true;
    return weightFileSuffix(file.url) === expected;
  });
}

export function classifyCache(files: { bytes: number; url: string }[], approxBytes: number): ModelCacheInfo {
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
  if (files.length === 0)
    return { bytes: 0, files: 0, state: 'none' };
  const hasWeights = files.some(file => WEIGHT_FILE_RE.test(file.url) && file.bytes >= MIN_WEIGHT_BYTES);
  const enough = approxBytes > 0 && bytes >= approxBytes * 0.4;
  return {
    bytes,
    files: files.length,
    state: hasWeights || enough ? 'cached' : 'partial',
  };
}

async function responseBytes(response: Response, url: string): Promise<number> {
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > 0)
    return length;
  // Avoid reading multi-hundred-megabyte weights just to measure the cache.
  if (WEIGHT_FILE_RE.test(url))
    return MIN_WEIGHT_BYTES;
  return (await response.blob()).size;
}

async function collectRepoFiles(repo: string): Promise<{ bytes: number; url: string }[]> {
  if (typeof caches === 'undefined')
    return [];
  const files: { bytes: number; url: string }[] = [];
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      if (!cacheUrlBelongsToRepo(request.url, repo))
        continue;
      const response = await cache.match(request);
      if (!response)
        continue;
      files.push({ bytes: await responseBytes(response, request.url), url: request.url });
    }
  }
  return files;
}

export async function inspectModelCache(model: CatalogModel): Promise<ModelCacheInfo> {
  const repos = model.loraSource ? [model.source, model.loraSource] : [model.source];
  const files = cacheFilesForDtype((await Promise.all(repos.map(collectRepoFiles))).flat(), model.dtype);
  return classifyCache(files, model.approxBytes);
}

export async function inspectModelsCache(models: CatalogModel[]): Promise<Record<string, ModelCacheInfo>> {
  const entries = await Promise.all(models.map(async model => [model.id, await inspectModelCache(model)] as const));
  return Object.fromEntries(entries);
}

export async function deleteModelCache(model: CatalogModel): Promise<number> {
  if (typeof caches === 'undefined')
    return 0;
  const repos = model.loraSource ? [model.source, model.loraSource] : [model.source];
  let deleted = 0;
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      if (!repos.some(repo => cacheUrlBelongsToRepo(request.url, repo)))
        continue;
      if (await cache.delete(request))
        deleted += 1;
    }
  }
  return deleted;
}
