import type { CatalogModel, SupertonicLanguage, VoiceOption } from './_catalog';
import type { ReplyTiming } from './_logic';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import factoryUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import { cacheUrlBelongsToRepo, HUB_CACHE_NAME } from './_cache';
import {
  accumulateFileProgress,
  completeGeneratedText,
  cosineSimilarity,
  isModelWeightFile,
  isPerFileProgress,
  missingLocalFiles,
  repeatedTailCutoff,
  resolveCatalogLoad,
  selectKokoroStyle,
  TEXT_GENERATION_MAX_NEW_TOKENS,
} from './_logic';

const QUERY_SPLIT_RE = /[,，]/;
const SUPERTONIC_SPACE_RE = /\s+/g;
const SUPERTONIC_END_PUNCT_RE = /[!"'),.:;?\]}»…›。〉》」』】]$/;

export interface LoadProgress {
  file?: string | undefined;
  loaded?: number | undefined;
  ratio: null | number;
  status?: string | undefined;
  text: string;
  total?: number | undefined;
}

export interface RunControls {
  directAnswer?: boolean;
  onText?: ((text: string) => void) | undefined;
  onTiming?: ((timing: ReplyTiming) => void) | undefined;
}

export interface LoadedSession {
  interrupt?: (() => void) | undefined;
  transcribeSegment?: ((samples: Float32Array, language?: string) => Promise<string>) | undefined;
  model: CatalogModel;
  dispose: () => Promise<void>;
  run: (input: RunInput, controls?: RunControls) => Promise<RunOutput>;
}

export interface RunInput {
  prompt?: string | undefined;
  prompt2?: string | undefined;
  imageUrl?: string | undefined;
  imageUrl2?: string | undefined;
  images?: string[] | undefined;
  audioUrl?: string | undefined;
  voice?: undefined | VoiceOption;
  speechLanguage?: 'zh' | SupertonicLanguage | undefined;
  click?: { x: number; y: number } | undefined;
  query?: string | undefined;
  useLora?: boolean | undefined;
  lyrics?: string | undefined;
  maxNewTokens?: number | undefined;
  srcLang?: string | undefined;
  tgtLang?: string | undefined;
}

export interface RunOutput {
  text?: string | undefined;
  imageUrl?: string | undefined;
  imageUrls?: string[] | undefined;
  audioUrl?: string | undefined;
  videoUrl?: string | undefined;
  boxes?: { label: string; score: number; xmin: number; ymin: number; xmax: number; ymax: number }[] | undefined;
  score?: number | undefined;
  extra?: string | undefined;
  stoppedForRepetition?: boolean;
  timing?: ReplyTiming | undefined;
}

type ProgressFn = (progress: LoadProgress) => void;

interface HubProgressEvent {
  file?: string;
  loaded?: number;
  progress?: number;
  status?: string;
  total?: number;
}

function noop() {}

async function safeDispose(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  }
  catch {
    // Session may already be released after HMR, capability switch, or a previous dispose.
  }
}

interface LocalFiles {
  files: Map<string, File>;
}

// Transformers.js exposes one fetch hook per realm, shared by concurrent pipelines.
const downloads = new Map<string, AbortSignal>();
let transformersEnvReady = false;

async function loadTransformers() {
  const transformers = await import('@huggingface/transformers');
  if (!transformersEnvReady) {
    transformers.env.allowRemoteModels = true;
    transformers.env.allowLocalModels = false;
    transformers.env.useBrowserCache = true;
    // Keep runtime binaries on the host, independent of the model file provider.
    const wasm = transformers.env.backends.onnx.wasm;
    if (wasm && typeof location !== 'undefined') {
      transformers.env.useWasmCache = false;
      wasm.wasmPaths = {
        wasm: new URL(wasmUrl, location.href).href,
        mjs: new URL(factoryUrl, location.href).href,
      };
    }
    const fetchModel = transformers.env.fetch;
    transformers.env.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      for (const [repo, signal] of downloads) {
        if (cacheUrlBelongsToRepo(url, repo))
          return fetchModel(input, { ...init, signal });
      }
      return fetchModel(input, init);
    };
    transformersEnvReady = true;
  }
  return transformers;
}

function hubUrl(repo: string, path: string): string {
  return `https://huggingface.co/${repo}/resolve/main/${path}`;
}

async function readResponseWithProgress(
  response: Response,
  label: string,
  onProgress?: ProgressFn,
): Promise<Response> {
  if (!onProgress || !response.body)
    return response;
  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done)
      break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress({
      file: label,
      loaded,
      ratio: total ? loaded / total : null,
      text: '',
      total: total || undefined,
    });
  }
  const body = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Response(body, { headers: response.headers, status: response.status, statusText: response.statusText });
}

async function fetchHub(repo: string, path: string, onProgress?: ProgressFn, signal?: AbortSignal) {
  return fetchHubUrl(hubUrl(repo, path), path, onProgress, signal);
}

async function fetchHubUrl(url: string, label: string, onProgress?: ProgressFn, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const init = signal ? { signal } : {};
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(HUB_CACHE_NAME);
      const cached = await cache.match(url);
      signal?.throwIfAborted();
      if (cached) {
        onProgress?.({ file: label, ratio: 1, text: '' });
        return cached;
      }
      const response = await fetch(url, init);
      if (!response.ok)
        return response;
      const buffered = await readResponseWithProgress(response, label, onProgress);
      signal?.throwIfAborted();
      try {
        await cache.put(url, buffered.clone());
      }
      catch {
        // Quota or private mode can reject large ONNX files; keep the network body.
      }
      return buffered;
    }
  }
  catch {
    // Cache API may be unavailable; fall through to a normal Hub fetch.
  }
  signal?.throwIfAborted();
  return readResponseWithProgress(await fetch(url, init), label, onProgress);
}

function reportProgress(
  onProgress: ProgressFn | undefined,
  event: { status?: string; file?: string; progress?: number; loaded?: number; total?: number },
) {
  if (!onProgress)
    return;
  const total = event.total ?? 0;
  const loaded = event.loaded ?? (typeof event.progress === 'number' && total ? total * event.progress / 100 : 0);
  const ratio = total
    ? loaded / total
    : typeof event.progress === 'number'
      ? event.progress / 100
      : null;
  onProgress({
    file: event.file,
    loaded: loaded || undefined,
    ratio,
    status: event.status,
    text: '',
    total: total || undefined,
  });
}

function trackOverallProgress(onProgress?: ProgressFn): ProgressFn | undefined {
  if (!onProgress)
    return undefined;
  let files: Record<string, { loaded: number; total: number }> = {};
  return (event) => {
    if (!isPerFileProgress(event) || !isModelWeightFile(event.file ?? '') || (event.loaded == null && event.total == null))
      return;
    const next = accumulateFileProgress(files, event.file ?? '', event.loaded ?? 0, event.total ?? 0);
    files = next.files;
    onProgress({
      loaded: next.loaded || undefined,
      ratio: next.ratio,
      text: '',
      total: next.total || undefined,
    });
  };
}

async function withLocalTransformersCache<T>(
  files: Map<string, File>,
  repo: string,
  work: () => Promise<T>,
): Promise<T> {
  const transformers = await loadTransformers();
  const previous = {
    allowRemoteModels: transformers.env.allowRemoteModels,
    allowLocalModels: transformers.env.allowLocalModels,
    useBrowserCache: transformers.env.useBrowserCache,
    customCache: transformers.env.customCache,
    fetch: transformers.env.fetch,
    useCustomCache: transformers.env.useCustomCache,
  };
  const cache = {
    match: async (request: RequestInfo) => {
      const url = typeof request === 'string' ? request : request.url;
      const file = matchLocalFile(files, repo, url);
      if (!file)
        return undefined;
      return new Response(file, { headers: { 'Content-Length': String(file.size) } });
    },
    put: async () => undefined,
  };
  transformers.env.useCustomCache = true;
  transformers.env.customCache = cache;
  transformers.env.allowRemoteModels = false;
  transformers.env.allowLocalModels = true;
  transformers.env.useBrowserCache = false;
  transformers.env.fetch = async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const file = matchLocalFile(files, repo, url);
    if (!file)
      throw new Error(`本地目录缺少文件：${url}`);
    return new Response(file, { headers: { 'Content-Length': String(file.size) } });
  };
  try {
    return await work();
  }
  finally {
    transformers.env.allowRemoteModels = previous.allowRemoteModels;
    transformers.env.allowLocalModels = previous.allowLocalModels;
    transformers.env.useBrowserCache = previous.useBrowserCache;
    transformers.env.customCache = previous.customCache;
    transformers.env.fetch = previous.fetch;
    transformers.env.useCustomCache = previous.useCustomCache;
  }
}

function matchLocalFile(files: Map<string, File>, _repo: string, url: string): File | undefined {
  const decoded = decodeURIComponent(url);
  for (const [path, file] of files) {
    if (decoded.endsWith(`/${path}`) || decoded === path)
      return file;
  }
  const marker = `/resolve/`;
  const index = decoded.indexOf(marker);
  if (index >= 0) {
    const rest = decoded.slice(index + marker.length);
    const slash = rest.indexOf('/');
    const path = slash >= 0 ? rest.slice(slash + 1).split('?')[0] ?? '' : '';
    return files.get(path);
  }
  return undefined;
}

function localFetch(files: Map<string, File>, repo: string): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes('huggingface.co') && !url.includes(repo))
      return fetch(input);
    const file = matchLocalFile(files, repo, url);
    if (!file)
      return new Response(`missing ${url}`, { status: 404 });
    return new Response(file, { headers: { 'Content-Length': String(file.size) } });
  }) as typeof fetch;
}

async function imageFromRaw(image: { toBlob: () => Promise<Blob> }): Promise<string> {
  return URL.createObjectURL(await image.toBlob());
}

function tensorToVector(output: { data: ArrayLike<number>; dims?: number[] }): Float32Array {
  return Float32Array.from(output.data as ArrayLike<number>);
}

async function loadT2iOnnx(
  model: CatalogModel,
  local: LocalFiles | null,
  onProgress?: ProgressFn,
  signal?: AbortSignal,
): Promise<LoadedSession> {
  const ort = await import('onnxruntime-web');
  const transformers = await loadTransformers();
  ort.env.wasm.numThreads = 1;

  const readFile = async (path: string) => {
    if (local) {
      const file = local.files.get(path) ?? [...local.files.entries()].find(([key]) => key.endsWith(path))?.[1];
      if (!file)
        throw new Error(`本地目录缺少 ${path}`);
      return file.arrayBuffer();
    }
    const response = await fetchHub(model.source, path, onProgress, signal);
    if (!response.ok)
      throw new Error(`无法下载 ${path}`);
    return response.arrayBuffer();
  };

  const sessionOptions: { executionProviders: string[] } = { executionProviders: ['webgpu'] };
  const [textEncoder, unet, vae] = await Promise.all([
    ort.InferenceSession.create(await readFile('text_encoder/model.onnx'), sessionOptions),
    ort.InferenceSession.create(await readFile('unet/model.onnx'), sessionOptions),
    ort.InferenceSession.create(await readFile('vae_decoder/model.onnx'), sessionOptions),
  ]);

  const tokenizer = local
    ? await withLocalTransformersCache(local.files, model.source, () =>
        transformers.AutoTokenizer.from_pretrained(model.source))
    : await transformers.AutoTokenizer.from_pretrained(model.source, {
        progress_callback: (event: HubProgressEvent) => {
          reportProgress(onProgress, event);
        },
      });

  const steps = model.id === 'tiny-sd' ? 8 : model.id === 'sdxs' ? 1 : model.id === 'sd-turbo' ? 1 : 4;

  return {
    dispose: async () => {
      await safeDispose(async () => {
        await textEncoder.release();
        await unet.release();
        await vae.release();
      });
    },
    model,
    run: async (input) => {
      const prompt = input.prompt?.trim() || 'a photo';
      const tokens = tokenizer(prompt, { padding: 'max_length', truncation: true });
      const inputIds = tokens.input_ids;
      const ids = BigInt64Array.from(Array.from(inputIds.data as ArrayLike<bigint | number>, value => BigInt(value)));
      const textOut = await textEncoder.run({
        input_ids: new ort.Tensor('int64', ids, inputIds.dims),
      });
      const hidden = textOut.last_hidden_state ?? Object.values(textOut)[0];
      if (!hidden)
        throw new Error('文本编码器没有输出');

      const height = 512;
      const width = 512;
      let latents = new Float32Array(1 * 4 * (height / 8) * (width / 8));
      for (let i = 0; i < latents.length; i += 1)
        latents[i] = gaussian();

      const unetInputs = unet.inputNames;
      for (let step = 0; step < steps; step += 1) {
        const timestep = steps === 1 ? 999 : Math.round(999 * (1 - step / steps));
        const feeds: Record<string, InstanceType<typeof ort.Tensor>> = {};
        for (const name of unetInputs) {
          if (name.includes('sample') || name === 'latent')
            feeds[name] = new ort.Tensor('float32', latents, [1, 4, height / 8, width / 8]);
          else if (name.includes('timestep'))
            feeds[name] = new ort.Tensor('int64', BigInt64Array.from([BigInt(timestep)]), [1]);
          else
            feeds[name] = hidden;
        }
        const unetOut = await unet.run(feeds);
        const noise = unetOut.out_sample ?? unetOut.noise_pred ?? Object.values(unetOut)[0];
        if (!noise)
          throw new Error('UNet 没有输出');
        const noiseData = noise.data as Float32Array;
        const next = new Float32Array(latents.length);
        for (let i = 0; i < latents.length; i += 1)
          next[i] = latents[i]! - (noiseData[i] ?? 0) / steps;
        latents = next;
      }

      const scaled = new Float32Array(latents.length);
      for (let i = 0; i < latents.length; i += 1)
        scaled[i] = latents[i]! / 0.18215;
      const vaeName = vae.inputNames[0] ?? 'latent_sample';
      const decoded = await vae.run({
        [vaeName]: new ort.Tensor('float32', scaled, [1, 4, height / 8, width / 8]),
      });
      const image = decoded.sample ?? Object.values(decoded)[0];
      if (!image)
        throw new Error('VAE 没有输出');
      return { imageUrl: tensorImageToUrl(image.data as Float32Array, width, height) };
    },
  };
}

function gaussian(): number {
  let u = 0;
  let v = 0;
  while (u === 0)
    u = Math.random();
  while (v === 0)
    v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function tensorImageToUrl(data: Float32Array, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx)
    throw new Error('无法创建画布');
  const pixels = ctx.createImageData(width, height);
  const plane = width * height;
  for (let i = 0; i < plane; i += 1) {
    pixels.data[i * 4] = clampByte(((data[i] ?? 0) / 2 + 0.5) * 255);
    pixels.data[i * 4 + 1] = clampByte(((data[plane + i] ?? 0) / 2 + 0.5) * 255);
    pixels.data[i * 4 + 2] = clampByte(((data[plane * 2 + i] ?? 0) / 2 + 0.5) * 255);
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL('image/png');
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function maskCanvasUrl(
  mask: { data?: ArrayLike<number>; dims?: number[] },
  width: number,
  height: number,
): string | undefined {
  if (!mask.data)
    return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx)
    return undefined;
  const pixels = ctx.createImageData(width, height);
  const plane = Math.min(mask.data.length, width * height);
  for (let i = 0; i < plane; i += 1) {
    const on = (mask.data[i] ?? 0) > 0;
    pixels.data[i * 4] = on ? 245 : 0;
    pixels.data[i * 4 + 1] = on ? 158 : 0;
    pixels.data[i * 4 + 2] = on ? 11 : 0;
    pixels.data[i * 4 + 3] = on ? 180 : 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL('image/png');
}

async function loadDiffusers(
  model: CatalogModel,
  local: LocalFiles | null,
  onProgress?: ProgressFn,
  useLora?: boolean,
  signal?: AbortSignal,
): Promise<LoadedSession> {
  const diffusers = await import('@huggingface/diffusers');
  const availability = await (model.modular
    ? diffusers.ModularPipeline.checkAvailability(model.source)
    : diffusers.DiffusionPipeline.checkAvailability(model.source));
  if (!availability.ok)
    throw new Error(availability.reason ?? '当前设备无法加载该生成模型');

  const fetchImpl = local
    ? localFetch(local.files, model.source)
    : (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const label = url.split('/').pop() ?? url;
        return fetchHubUrl(url, label, onProgress, signal);
      };
  const loadOptions = {
    fetch: fetchImpl,
    progress_callback: (event: { component?: string; loaded?: number; total?: number }) => {
      onProgress?.({
        file: event.component,
        loaded: event.loaded,
        ratio: event.total ? (event.loaded ?? 0) / event.total : null,
        text: '',
        total: event.total,
      });
    },
  };

  const pipe = model.modular
    ? await diffusers.ModularPipeline.from_pretrained(model.source, loadOptions as never)
    : await diffusers.DiffusionPipeline.from_pretrained(model.source, loadOptions as never);

  if (useLora && model.loraSource && 'load_lora_weights' in pipe) {
    await (pipe as { load_lora_weights: (id: string) => Promise<void> }).load_lora_weights(model.loraSource);
  }

  return {
    dispose: async () => {
      await safeDispose(async () => {
        await (pipe as { dispose: () => Promise<void> }).dispose();
      });
    },
    model,
    run: async (input) => {
      if (model.capability === 'video') {
        type VideoPipe = (options: Record<string, unknown>) => Promise<{
          frames: { toBlob?: () => Promise<Blob> }[][];
        }>;
        const result = await (pipe as unknown as VideoPipe)({
          generator: new diffusers.Generator().manual_seed(0),
          guidance_scale: input.useLora ? 1 : 5,
          height: 256,
          num_frames: 17,
          num_inference_steps: input.useLora ? 4 : 20,
          prompt: input.prompt,
          width: 416,
        });
        const frames = result.frames[0] ?? [];
        const blob = await diffusers.export_to_video(frames as never, undefined, 16);
        return { videoUrl: URL.createObjectURL(blob) };
      }
      if (model.capability === 'music') {
        type MusicPipe = (options: Record<string, unknown>) => Promise<{ audios: { toBlob: () => Blob }[] }>;
        const result = await (pipe as unknown as MusicPipe)({
          audio_duration: 8,
          generator: new diffusers.Generator().manual_seed(0),
          lyrics: input.lyrics ?? '[Verse]\nSoft light on the window',
          prompt: input.prompt,
        });
        return { audioUrl: URL.createObjectURL(result.audios[0]!.toBlob()) };
      }
      if (model.capability === 'image-upscale') {
        const image = await fileImageData(input.imageUrl);
        type UpscalePipe = (options: Record<string, unknown>) => Promise<{ toBlob: () => Promise<Blob> }[]>;
        const result = await (pipe as unknown as UpscalePipe)({
          image,
          output: 'images',
          upscale_factor: 2,
        });
        const first = Array.isArray(result)
          ? result[0]
          : (result as { images?: { toBlob: () => Promise<Blob> }[] }).images?.[0];
        if (!first)
          throw new Error('超分没有返回图像');
        return { imageUrl: await imageFromRaw(first) };
      }
      if (model.capability === 'image-edit') {
        const pictures = [];
        if (input.imageUrl)
          pictures.push(await fileImageData(input.imageUrl));
        if (input.imageUrl2)
          pictures.push(await fileImageData(input.imageUrl2));
        for (const extra of input.images ?? [])
          pictures.push(await fileImageData(extra));
        type EditPipe = (options: Record<string, unknown>) => Promise<{
          images: { toBlob: () => Promise<Blob> }[];
        }>;
        const result = await (pipe as unknown as EditPipe)({
          generator: new diffusers.Generator().manual_seed(0),
          image: pictures.length === 1 ? pictures[0] : pictures,
          prompt: input.prompt,
        });
        return { imageUrl: await imageFromRaw(result.images[0]!) };
      }
      if (model.modular) {
        type ModularPipe = (options: Record<string, unknown>) => Promise<{ toBlob: () => Promise<Blob> }[]>;
        const images = await (pipe as unknown as ModularPipe)({
          generator: new diffusers.Generator().manual_seed(0),
          output: 'images',
          prompt: input.prompt,
        });
        return { imageUrl: await imageFromRaw(images[0]!) };
      }
      type ImagePipe = (options: Record<string, unknown>) => Promise<{
        images: { toBlob: () => Promise<Blob> }[];
      }>;
      const result = await (pipe as unknown as ImagePipe)({
        generator: new diffusers.Generator().manual_seed(0),
        prompt: input.prompt,
      });
      return { imageUrl: await imageFromRaw(result.images[0]!) };
    },
  };
}

async function fileImageData(url: string | undefined) {
  if (!url)
    throw new Error('请先选择图片');
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d');
  if (!context)
    throw new Error('无法读取图片');
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height);
}

async function loadTransformersModel(
  model: CatalogModel,
  local: LocalFiles | null,
  onProgress?: ProgressFn,
  signal?: AbortSignal,
): Promise<LoadedSession> {
  const runLoad = async () => {
    if (model.task === 'kokoro')
      return loadKokoro(model, local, onProgress);
    if (model.task === 'supertonic-3')
      return loadSupertonic3(model, local, onProgress, signal);
    if (model.task === 'image-text-to-text')
      return loadVision(model, onProgress);
    if (model.task === 'audio-text-to-text')
      return loadAudioLm(model, onProgress);
    if (model.task === 'mask-generation')
      return loadSlimSam(model, onProgress);
    if (model.supportsImageText)
      return loadClip(model, onProgress);

    const transformers = await loadTransformers();
    const pipe = await transformers.pipeline(model.task as never, model.source, {
      device: 'webgpu',
      // Even basic ORT graph optimization exhausts WASM memory on this single-file export.
      ...(model.id === 'qwen3-1.7b' && { session_options: { graphOptimizationLevel: 'disabled' as const } }),
      ...(model.dtype && { dtype: model.dtype as never }),
      progress_callback: (event: HubProgressEvent) => {
        reportProgress(onProgress, event);
      },
    }) as unknown as {
      dispose: () => Promise<void>;
      tokenizer: unknown;
      (input: unknown, options?: unknown): Promise<unknown>;
    };

    let interrupt = noop;
    return {
      dispose: async () => {
        interrupt();
        await safeDispose(() => pipe.dispose());
      },
      interrupt: () => interrupt(),
      model,
      run: (input: RunInput, controls?: RunControls) => runPipeline(model, pipe, input, local, controls, (stop) => {
        interrupt = stop;
      }),
      transcribeSegment: model.task === 'automatic-speech-recognition'
        ? async (samples: Float32Array, language?: string) => {
          const options = language && model.id.startsWith('whisper-') ? { language, task: 'transcribe' } : {};
          const output = await pipe(samples, options) as { text: string };
          return output.text;
        }
        : undefined,
    } satisfies LoadedSession;
  };

  if (local)
    return withLocalTransformersCache(local.files, model.source, runLoad);
  return runLoad();
}

async function runPipeline(
  model: CatalogModel,
  pipe: {
    (input: unknown, options?: unknown): Promise<unknown>;
    tokenizer?: unknown;
  },
  input: RunInput,
  local: LocalFiles | null,
  controls?: RunControls,
  setInterrupt?: (interrupt: () => void) => void,
): Promise<RunOutput> {
  if (model.capability === 'text-generation') {
    const transformers = await loadTransformers();
    const stopper = new transformers.InterruptableStoppingCriteria();
    setInterrupt?.(() => stopper.interrupt());
    const guardReply = model.task !== 'translation' && input.maxNewTokens === undefined;
    const generatedTokens: bigint[] = [];
    let cutoff: number | undefined;
    let streamed = '';
    let outputTokens = 0;
    const startedAt = performance.now();
    const reportTiming = () => {
      const elapsedSeconds = (performance.now() - startedAt) / 1000;
      if (outputTokens > 0 && elapsedSeconds > 0) {
        controls?.onTiming?.({
          elapsedSeconds,
          outputTokens,
          tokensPerSecond: outputTokens / elapsedSeconds,
        });
      }
    };
    const streamer = pipe.tokenizer
      ? new transformers.TextStreamer(pipe.tokenizer as never, {
          callback_function: (chunk: string) => {
            if (cutoff !== undefined)
              return;
            streamed += chunk;
            controls?.onText?.(streamed);
            reportTiming();
          },
          skip_prompt: true,
          skip_special_tokens: true,
          token_callback_function: (tokens: bigint[]) => {
            outputTokens += tokens.length;
            if (guardReply && cutoff === undefined) {
              generatedTokens.push(...tokens);
              cutoff = repeatedTailCutoff(generatedTokens);
              if (cutoff !== undefined)
                stopper.interrupt();
            }
            reportTiming();
          },
        })
      : undefined;
    const withSpeed = (output: RunOutput): RunOutput => {
      const elapsedSeconds = (performance.now() - startedAt) / 1000;
      return outputTokens > 0 && elapsedSeconds > 0
        ? {
            ...output,
            timing: {
              elapsedSeconds,
              outputTokens,
              tokensPerSecond: outputTokens / elapsedSeconds,
            },
          }
        : output;
    };
    const maxNewTokens = input.maxNewTokens ?? TEXT_GENERATION_MAX_NEW_TOKENS;
    if (model.task === 'translation') {
      const output = await pipe(input.prompt ?? '', {
        max_new_tokens: maxNewTokens,
        src_lang: input.srcLang ?? 'zho_Hans',
        stopping_criteria: stopper,
        tgt_lang: input.tgtLang ?? 'eng_Latn',
        ...(streamer && { streamer }),
      }) as { translation_text: string }[];
      return withSpeed({ text: completeGeneratedText(streamed, output[0]?.translation_text || '') });
    }
    const output = await pipe(
      [{ content: input.prompt ?? '', role: 'user' }],
      {
        max_new_tokens: maxNewTokens,
        ...(guardReply && { repetition_penalty: 1.1 }),
        ...(controls?.directAnswer && model.id.startsWith('qwen3-') && {
          do_sample: true,
          temperature: 0.7,
          tokenizer_encode_kwargs: { enable_thinking: false },
          top_k: 20,
          top_p: 0.8,
        }),
        return_full_text: false,
        stopping_criteria: stopper,
        ...(streamer && { streamer }),
      },
    ) as { generated_text: { content: string }[] | string }[];
    if (streamer && cutoff !== undefined) {
      const text = streamer.tokenizer.decode(generatedTokens.slice(0, cutoff), { skip_special_tokens: true });
      return withSpeed({ stoppedForRepetition: true, text });
    }
    const generated = output[0]?.generated_text;
    const decoded = Array.isArray(generated)
      ? generated.at(-1)?.content ?? ''
      : typeof generated === 'string'
        ? generated
        : '';
    return withSpeed({ text: completeGeneratedText(streamed, decoded) || JSON.stringify(output) });
  }

  if (model.capability === 'vector') {
    if (model.task === 'feature-extraction') {
      const left = tensorToVector(await pipe(input.prompt ?? '', { normalize: true, pooling: 'mean' }) as { data: ArrayLike<number> });
      const right = tensorToVector(await pipe(input.prompt2 ?? '', { normalize: true, pooling: 'mean' }) as { data: ArrayLike<number> });
      return { score: cosineSimilarity(left, right) };
    }
    const left = tensorToVector(await pipe(input.imageUrl ?? '') as { data: ArrayLike<number> });
    const right = tensorToVector(await pipe(input.imageUrl2 ?? '') as { data: ArrayLike<number> });
    return { score: cosineSimilarity(left, right) };
  }

  if (model.capability === 'asr') {
    const options = model.id.startsWith('whisper-')
      ? { chunk_length_s: 30, stride_length_s: 5, ...(input.srcLang && { language: input.srcLang, task: 'transcribe' }) }
      : {};
    const output = await pipe(input.audioUrl ?? '', options) as { text: string };
    return { text: output.text };
  }

  if (model.capability === 'tts') {
    const speaker = await resolveSpeakerEmbedding(input.voice?.file, local);
    const output = await pipe(input.prompt ?? '', {
      speaker_embeddings: speaker,
    }) as { toBlob: () => Blob; sampling_rate: number };
    return { audioUrl: URL.createObjectURL(output.toBlob()) };
  }

  if (model.capability === 'image-upscale') {
    const output = await pipe(input.imageUrl ?? '') as { toBlob: () => Promise<Blob> };
    return { imageUrl: await imageFromRaw(output) };
  }

  if (model.task === 'object-detection' || model.task === 'zero-shot-object-detection') {
    const queries = (input.query ?? 'object').split(QUERY_SPLIT_RE).map(item => item.trim()).filter(Boolean);
    const output = model.task === 'zero-shot-object-detection'
      ? await pipe(input.imageUrl ?? '', queries)
      : await pipe(input.imageUrl ?? '');
    const rows = output as {
      label: string;
      score: number;
      box: { xmin: number; ymin: number; xmax: number; ymax: number };
    }[];
    return {
      boxes: rows.map(row => ({ label: row.label, score: row.score, ...row.box })),
      text: rows.map(row => `${row.label} ${(row.score * 100).toFixed(1)}%`).join('\n'),
    };
  }

  if (model.task === 'image-segmentation') {
    const output = await pipe(input.imageUrl ?? '') as { label: string; score: number; mask: { toBlob: () => Promise<Blob> } }[];
    const first = output[0]?.mask;
    return {
      imageUrl: first ? await imageFromRaw(first) : undefined,
      text: output.map(item => item.label).join('、'),
    };
  }

  if (model.task === 'background-removal') {
    const output = await pipe(input.imageUrl ?? '') as { toBlob: () => Promise<Blob> } | { toBlob: () => Promise<Blob> }[];
    const image = Array.isArray(output) ? output[0] : output;
    return { imageUrl: image ? await imageFromRaw(image) : undefined };
  }

  if (model.task === 'depth-estimation') {
    const output = await pipe(input.imageUrl ?? '') as { depth: { toBlob: () => Promise<Blob> } };
    return { imageUrl: await imageFromRaw(output.depth) };
  }

  throw new Error('当前模型还没有接通推理');
}

async function loadVision(model: CatalogModel, onProgress?: ProgressFn): Promise<LoadedSession> {
  const transformers = await loadTransformers();
  const processor = await transformers.AutoProcessor.from_pretrained(model.source, {
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  const vision = await transformers.AutoModelForImageTextToText.from_pretrained(model.source, {
    device: 'webgpu',
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  return {
    dispose: async () => {
      await safeDispose(async () => {
        await vision.dispose();
      });
    },
    model,
    run: async (input) => {
      if (!input.imageUrl)
        throw new Error('请先选择图片');
      const image = await transformers.load_image(input.imageUrl);
      const prompt = input.prompt ?? 'Describe the image.';
      const conversation = [{
        content: [
          { type: 'image' },
          { text: prompt, type: 'text' },
        ],
        role: 'user',
      }];
      const text = processor.apply_chat_template
        ? processor.apply_chat_template(conversation, { add_generation_prompt: true })
        : prompt;
      const inputs = await processor(text, image);
      const generated = await vision.generate({ ...inputs, max_new_tokens: 128 });
      const decoded = processor.batch_decode
        ? processor.batch_decode(generated as never, { skip_special_tokens: true })
        : [String(generated)];
      return { text: decoded[0] ?? '' };
    },
  };
}

async function loadAudioLm(model: CatalogModel, onProgress?: ProgressFn): Promise<LoadedSession> {
  const transformers = await loadTransformers();
  const processor = await transformers.AutoProcessor.from_pretrained(model.source, {
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  const audioModel = await transformers.AutoModelForAudioTextToText.from_pretrained(model.source, {
    device: 'webgpu',
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  return {
    dispose: async () => {
      await safeDispose(async () => {
        await audioModel.dispose();
      });
    },
    model,
    run: async (input) => {
      if (!input.audioUrl)
        throw new Error('请先选择音频');
      const audio = await transformers.load_audio(input.audioUrl, 16000);
      const prompt = input.prompt?.trim() || 'Transcribe this audio.';
      const inputs = await processor(audio, prompt);
      const generated = await audioModel.generate({ ...inputs, max_new_tokens: 128 });
      const decoded = processor.batch_decode
        ? processor.batch_decode(generated as never, { skip_special_tokens: true })
        : [String(generated)];
      return { text: decoded[0] ?? '' };
    },
  };
}

async function loadClip(model: CatalogModel, onProgress?: ProgressFn): Promise<LoadedSession> {
  const transformers = await loadTransformers();
  const tokenizer = await transformers.AutoTokenizer.from_pretrained(model.source);
  const processor = await transformers.AutoProcessor.from_pretrained(model.source);
  const clip = await transformers.CLIPModel.from_pretrained(model.source, {
    device: 'webgpu',
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  return {
    dispose: async () => {
      await safeDispose(async () => {
        await clip.dispose();
      });
    },
    model,
    run: async (input) => {
      if (input.imageUrl && input.prompt) {
        const image = await transformers.load_image(input.imageUrl);
        const imageInputs = await processor(image);
        const textInputs = tokenizer(input.prompt, { padding: true, truncation: true });
        const output = await clip({ ...textInputs, ...imageInputs });
        const imageEmbeds = tensorToVector(output.image_embeds);
        const textEmbeds = tensorToVector(output.text_embeds);
        return { score: cosineSimilarity(imageEmbeds, textEmbeds) };
      }
      if (input.prompt && input.prompt2) {
        const left = tokenizer([input.prompt, input.prompt2], { padding: true, truncation: true });
        const dummy = await processor(await transformers.load_image(
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        ));
        const output = await clip({ ...left, ...dummy });
        const embeds = output.text_embeds;
        const dim = embeds.dims.at(-1) ?? 0;
        const data = Float32Array.from(embeds.data as ArrayLike<number>);
        return { score: cosineSimilarity(data.slice(0, dim), data.slice(dim, dim * 2)) };
      }
      if (input.imageUrl && input.imageUrl2) {
        const leftImg = await processor(await transformers.load_image(input.imageUrl));
        const rightImg = await processor(await transformers.load_image(input.imageUrl2));
        const leftOut = await clip(leftImg);
        const rightOut = await clip(rightImg);
        return { score: cosineSimilarity(tensorToVector(leftOut.image_embeds), tensorToVector(rightOut.image_embeds)) };
      }
      throw new Error('请提供要比对的文本或图片');
    },
  };
}

async function loadSlimSam(model: CatalogModel, onProgress?: ProgressFn): Promise<LoadedSession> {
  const transformers = await loadTransformers();
  const processor = await transformers.AutoProcessor.from_pretrained(model.source, {
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  const sam = await transformers.SamModel.from_pretrained(model.source, {
    device: 'webgpu',
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  return {
    dispose: async () => {
      await safeDispose(async () => {
        await sam.dispose();
      });
    },
    model,
    run: async (input) => {
      if (!input.imageUrl)
        throw new Error('请先选择图片');
      const image = await transformers.load_image(input.imageUrl);
      const point = input.click ?? { x: Math.round(image.width / 2), y: Math.round(image.height / 2) };
      const inputs = await processor(image, { input_points: [[[point.x, point.y]]] });
      const outputs = await sam(inputs);
      const masks = await (processor as unknown as {
        post_process_masks: (
          pred: unknown,
          original: unknown,
          reshaped: unknown,
        ) => Promise<unknown[]>;
      }).post_process_masks(
        outputs.pred_masks,
        inputs.original_sizes,
        inputs.reshaped_input_sizes,
      );
      const mask = masks[0] as { data?: ArrayLike<number>; dims?: number[]; toBlob?: () => Promise<Blob> } | undefined;
      if (!mask)
        throw new Error('没有得到分割结果');
      const imageUrl = mask.toBlob
        ? URL.createObjectURL(await mask.toBlob())
        : maskCanvasUrl(mask, image.width, image.height);
      return {
        extra: `iou ${Number(outputs.iou_scores.data[0] ?? 0).toFixed(3)}`,
        imageUrl,
        text: `已按点 (${point.x}, ${point.y}) 分割`,
      };
    },
  };
}

function findLocalFile(files: Map<string, File>, path: string): File | undefined {
  return files.get(path) ?? [...files.entries()].find(([key]) => key.endsWith(path) || key.endsWith(`/${path}`))?.[1];
}

async function resolveSpeakerEmbedding(
  voiceFile: string | undefined,
  local: LocalFiles | null,
): Promise<string | undefined> {
  if (!voiceFile)
    return undefined;
  if (!local)
    return voiceFile;
  const localName = voiceFile.split('/').pop() ?? voiceFile;
  const file = findLocalFile(local.files, voiceFile) ?? findLocalFile(local.files, localName);
  if (!file)
    throw new Error(`本地目录缺少音色文件：${localName}`);
  return URL.createObjectURL(file);
}

async function loadKokoro(
  model: CatalogModel,
  local: LocalFiles | null,
  onProgress?: ProgressFn,
): Promise<LoadedSession> {
  const transformers = await loadTransformers();
  const tokenizer = await transformers.AutoTokenizer.from_pretrained(model.source, {
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  const kokoro = await transformers.StyleTextToSpeech2Model.from_pretrained(model.source, {
    device: 'webgpu',
    progress_callback: (event: HubProgressEvent) => {
      reportProgress(onProgress, event);
    },
  });
  return {
    dispose: async () => {
      await safeDispose(async () => {
        await kokoro.dispose();
      });
    },
    model,
    run: async (input) => {
      const voiceFile = input.voice?.file ?? 'voices/zf_001.bin';
      let styleBuffer: ArrayBuffer;
      if (local) {
        const voice = findLocalFile(local.files, voiceFile);
        if (!voice)
          throw new Error(`本地目录缺少 ${voiceFile}`);
        styleBuffer = await voice.arrayBuffer();
      }
      else {
        styleBuffer = await (await fetchHub(model.source, voiceFile, onProgress)).arrayBuffer();
      }
      const packed = new Float32Array(styleBuffer);
      const tokens = tokenizer(input.prompt ?? '', { truncation: true });
      const tokenCount = tokens.input_ids.dims.at(-1) ?? 0;
      const style = selectKokoroStyle(packed, tokenCount);
      const output = await kokoro({
        input_ids: tokens.input_ids,
        speed: new transformers.Tensor('float32', [1], [1]),
        style: new transformers.Tensor('float32', style, [1, style.length]),
      }) as { waveform?: { data: Float32Array }; audio?: { data: Float32Array } };
      const wave = output.waveform?.data ?? output.audio?.data;
      if (!wave)
        throw new Error('Kokoro 没有返回音频');
      const audio = new transformers.RawAudio(wave, 24000);
      return { audioUrl: URL.createObjectURL(audio.toBlob()) };
    },
  };
}

async function loadSupertonic3(
  model: CatalogModel,
  local: LocalFiles | null,
  onProgress?: ProgressFn,
  signal?: AbortSignal,
): Promise<LoadedSession> {
  const ort = await import('onnxruntime-web');
  const read = async (path: string) => {
    if (local) {
      const file = local.files.get(path) ?? [...local.files.values()].find(item => item.name === path.split('/').pop());
      if (!file)
        throw new Error(`本地目录缺少 ${path}`);
      return file.arrayBuffer();
    }
    const response = await fetchHub(model.source, path, onProgress, signal);
    if (!response.ok)
      throw new Error(`无法下载 ${path}`);
    return response.arrayBuffer();
  };
  const options = { executionProviders: ['webgpu'] };
  const textEncoder = await ort.InferenceSession.create(await read('onnx/text_encoder.onnx'), options);
  const duration = await ort.InferenceSession.create(await read('onnx/duration_predictor.onnx'), options);
  const estimator = await ort.InferenceSession.create(await read('onnx/vector_estimator.onnx'), options);
  const vocoder = await ort.InferenceSession.create(await read('onnx/vocoder.onnx'), options);
  const readText = async (path: string) => {
    if (local) {
      const file = findLocalFile(local.files, path);
      if (!file)
        throw new Error(`本地目录缺少 ${path}`);
      return file.text();
    }
    const response = await fetchHub(model.source, path, onProgress, signal);
    if (!response.ok)
      throw new Error(`无法下载 ${path}`);
    return response.text();
  };
  const cfgs = JSON.parse(await readText('onnx/tts.json')) as {
    ae: { base_chunk_size: number; sample_rate: number };
    ttl: { chunk_compress_factor: number; latent_dim: number };
  };
  const indexer = JSON.parse(await readText('onnx/unicode_indexer.json')) as number[];

  return {
    dispose: async () => {
      await safeDispose(async () => {
        await textEncoder.release();
        await duration.release();
        await estimator.release();
        await vocoder.release();
      });
    },
    model,
    run: async (input) => {
      const lang = input.speechLanguage ?? 'en';
      const text = preprocessSupertonicText(input.prompt ?? '', lang);
      const ids = Array.from(text).map((char) => {
        const codePoint = char.codePointAt(0) ?? 0;
        return codePoint < indexer.length ? (indexer[codePoint] ?? -1) : -1;
      });
      const voicePath = input.voice?.file ?? 'voice_styles/F1.json';
      const styleJson = await readText(voicePath);
      const style = JSON.parse(styleJson) as {
        style_dp: { data: unknown; dims: number[] };
        style_ttl: { data: unknown; dims: number[] };
      };
      const textIds = new ort.Tensor('int64', BigInt64Array.from(ids.map(value => BigInt(value))), [1, ids.length]);
      const textMask = new ort.Tensor('float32', new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
      const styleDp = new ort.Tensor(
        'float32',
        Float32Array.from(flattenNumbers(style.style_dp.data)),
        style.style_dp.dims,
      );
      const styleTtl = new ort.Tensor(
        'float32',
        Float32Array.from(flattenNumbers(style.style_ttl.data)),
        style.style_ttl.dims,
      );

      const durationOut = await duration.run({
        style_dp: styleDp,
        text_ids: textIds,
        text_mask: textMask,
      });
      const durationSec = Number((durationOut.duration?.data as Float32Array | undefined)?.[0] ?? 1) / 1.05;
      const encoded = await textEncoder.run({
        style_ttl: styleTtl,
        text_ids: textIds,
        text_mask: textMask,
      });
      const textEmb = encoded.text_emb;
      if (!textEmb)
        throw new Error('Supertonic 文本编码器没有输出');

      const sampleRate = cfgs.ae.sample_rate;
      const chunkSize = cfgs.ae.base_chunk_size * cfgs.ttl.chunk_compress_factor;
      const latentDim = cfgs.ttl.latent_dim * cfgs.ttl.chunk_compress_factor;
      const wavLen = Math.max(1, Math.floor(durationSec * sampleRate));
      const latentLen = Math.max(1, Math.floor((wavLen + chunkSize - 1) / chunkSize));
      let latents = new Float32Array(latentDim * latentLen);
      for (let i = 0; i < latents.length; i += 1)
        latents[i] = gaussian();
      const latentMask = new ort.Tensor('float32', new Float32Array(latentLen).fill(1), [1, 1, latentLen]);
      const totalStep = 8;
      for (let step = 0; step < totalStep; step += 1) {
        const estimated = await estimator.run({
          current_step: new ort.Tensor('float32', Float32Array.from([step]), [1]),
          latent_mask: latentMask,
          noisy_latent: new ort.Tensor('float32', latents, [1, latentDim, latentLen]),
          style_ttl: styleTtl,
          text_emb: textEmb,
          text_mask: textMask,
          total_step: new ort.Tensor('float32', Float32Array.from([totalStep]), [1]),
        });
        const denoised = estimated.denoised_latent?.data;
        if (!denoised)
          throw new Error('Supertonic 没有返回 latent');
        latents = Float32Array.from(denoised as ArrayLike<number>);
      }
      const waveOut = await vocoder.run({
        latent: new ort.Tensor('float32', latents, [1, latentDim, latentLen]),
      });
      const wave = waveOut.wav_tts?.data;
      if (!wave)
        throw new Error('Supertonic 没有返回音频');
      const transformers = await loadTransformers();
      const audio = new transformers.RawAudio(Float32Array.from(wave as ArrayLike<number>), sampleRate);
      return { audioUrl: URL.createObjectURL(audio.toBlob()) };
    },
  };
}

function preprocessSupertonicText(text: string, lang: string): string {
  let next = text.normalize('NFKD').replace(SUPERTONIC_SPACE_RE, ' ').trim();
  if (!SUPERTONIC_END_PUNCT_RE.test(next))
    next += '.';
  return `<${lang}>${next}</${lang}>`;
}

function flattenNumbers(value: unknown): number[] {
  if (typeof value === 'number')
    return [value];
  if (Array.isArray(value))
    return value.flatMap(item => flattenNumbers(item));
  return [];
}

export async function detectWebGpu(): Promise<{ ok: boolean; reason: string }> {
  if (typeof navigator === 'undefined' || !navigator.gpu)
    return { ok: false, reason: '当前浏览器没有 WebGPU。' };
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter)
      return { ok: false, reason: '无法创建 WebGPU 适配器。' };
    return { ok: true, reason: '' };
  }
  catch {
    return { ok: false, reason: '请求 WebGPU 适配器失败。' };
  }
}

export async function loadCatalogModel(options: {
  capability: CatalogModel['capability'];
  modelId: string;
  localFiles?: Map<string, File> | undefined;
  onProgress?: ProgressFn | undefined;
  signal?: AbortSignal | undefined;
  useLora?: boolean | undefined;
}): Promise<LoadedSession> {
  const model = resolveCatalogLoad(options.capability, options.modelId);
  const local = options.localFiles ? { files: options.localFiles } : null;
  if (local) {
    const missing = missingLocalFiles(model, [...local.files.keys()]);
    if (missing.length > 0)
      throw new Error(`本地目录不完整，缺少：${missing.join('、')}`);
  }
  const { onProgress, signal, useLora } = options;
  signal?.throwIfAborted();
  const progress = trackOverallProgress(onProgress);
  if (model.runtime === 'diffusers' || model.runtime === 'diffusers-modular')
    return loadDiffusers(model, local, progress, useLora, signal);

  if (!local && signal)
    downloads.set(model.source, signal);
  try {
    return model.runtime === 't2i-onnx'
      ? await loadT2iOnnx(model, local, progress, signal)
      : await loadTransformersModel(model, local, progress, signal);
  }
  finally {
    if (downloads.get(model.source) === signal)
      downloads.delete(model.source);
  }
}
