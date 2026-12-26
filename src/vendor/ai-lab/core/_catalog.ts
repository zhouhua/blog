import { basePath } from '../host/config';
/**
 * Curated model list for the browser AI lab.
 *
 * Mapping notes (PRD labels → Hub repos that actually ship browser ONNX / Diffusers.js artifacts):
 * - Tiny-SD: official `segmind/tiny-sd` has no ONNX. Browser layout is `danyalmalik/tiny-sd-ONNX-WebGPU`.
 * - SDXS: official `IDKiro/sdxs-512-0.9` has no ONNX. Browser layout is `lemonteaa/sdxs-onnx`.
 * - SD-Turbo: official `stabilityai/sd-turbo` has no ONNX. Browser layout is `schmuell/sd-turbo-ort-web`.
 * - DreamShaper LCM: `SimianLuo/LCM_Dreamshaper_v7` ships ONNX; Diffusers-style split files also exist at
 *   `TheyCallMeHex/LCM-Dreamshaper-V7-ONNX`. Runtime uses the split ONNX layout.
 * - DreamLite / Bonsai: official Diffusers.js `SUPPORTED_MODELS` entries, kept as-is.
 * - Qwen-Image 2.1 Turbo / Base: GGUF repos used by Diffusers.js (`unsloth/Qwen-Image-2.1-*-GGUF`).
 * - FLUX.3 Klein: `unsloth/flux-3-image-klein-GGUF` (ungated GGUF; BFL original is gated).
 * - Kandinsky ImageSR 2.0: `kandinskylab/Kandinsky-ImageSR-2.0-GGUF`.
 * - Wan CausVid LoRA: `Kijai/WanVideo_comfy`.
 * - Text / vector / speech / vision / image ops: official repos when they already contain `onnx/`,
 *   otherwise the onnx-community or Xenova conversion Transformers.js loads in the browser.
 * - MiniLM: `Xenova/all-MiniLM-L6-v2`. Nomic Embed: `nomic-ai/nomic-embed-text-v1.5`.
 * - DINOv3 ViT-S: `onnx-community/dinov3-vits16-pretrain-lvd1689m-ONNX`.
 * - Kokoro 82M v1.1 zh: `onnx-community/Kokoro-82M-v1.1-zh-ONNX`.
 * - Supertonic 3: official `Supertone/supertonic-3` ONNX package (Transformers.js older Supertonic
 *   graph is a different architecture, so this lab runs the official v3 files).
 * - FastVLM 0.5B: `onnx-community/FastVLM-0.5B-ONNX`. Florence-2 base: `onnx-community/Florence-2-base-ft`.
 * - ORMBG: `onnx-community/ormbg-ONNX`. Ideogram is omitted (R35).
 */

export const CAPABILITY_SLUGS = [
  'text-to-image',
  'image-edit',
  'image-upscale',
  'video',
  'music',
  'text-generation',
  'vector',
  'asr',
  'tts',
  'vision',
  'image-processing',
] as const;

export type CapabilitySlug = typeof CAPABILITY_SLUGS[number];

export const DEFAULT_CAPABILITY: CapabilitySlug = 'text-generation';

export const LAB_PREFIX = basePath.replace(/\/$/, '');
export const LAB_PATH = LAB_PREFIX || '/';

export type ModelTier = 'high' | 'standard';

export type ModelRuntime = 'diffusers-modular' | 'diffusers' | 't2i-onnx' | 'transformers';

export type ImageOpMode = 'background' | 'depth' | 'detect' | 'segment';

export interface CatalogModel {
  id: string;
  capability: CapabilitySlug;
  label: string;
  source: string;
  runtime: ModelRuntime;
  approxBytes: number;
  tier: ModelTier;
  localLayout: string;
  task?: string;
  imageOp?: ImageOpMode;
  detectMode?: 'fixed' | 'query';
  segmentMode?: 'click' | 'whole';
  supportsImageText?: boolean;
  supportsCustomPrompt?: boolean;
  modular?: boolean;
  loraSource?: string;
  dtype?: string;
  voices?: VoiceOption[];
}

export interface VoiceOption {
  id: string;
  label: string;
  file?: string;
}

export interface CapabilityInfo {
  slug: CapabilitySlug;
  label: string;
  example?: string;
}

export const CAPABILITIES: CapabilityInfo[] = [
  { example: '一只橘猫坐在窗台上，午后阳光，胶片摄影', label: '文生图', slug: 'text-to-image' },
  { example: 'Turn Picture 1 into a watercolor painting', label: '图像编辑', slug: 'image-edit' },
  { example: '把这张图放大并补全细节', label: '图像超分', slug: 'image-upscale' },
  {
    example: 'A red fox trots across fresh snow in a quiet birch forest, camera tracking at eye level.',
    label: '视频生成',
    slug: 'video',
  },
  {
    example: 'Intimate indie folk ballad, fingerpicked acoustic guitar, warm vocal, gentle waltz',
    label: '音乐生成',
    slug: 'music',
  },
  { label: '文本生成', slug: 'text-generation' },
  { label: '向量', slug: 'vector' },
  { label: '语音识别', slug: 'asr' },
  { label: '语音合成', slug: 'tts' },
  { label: '看图理解', slug: 'vision' },
  { label: '图像处理', slug: 'image-processing' },
];

export const TEXT_PRESETS = [
  {
    description: '解释为什么推荐这家咖啡馆',
    id: 'chat',
    label: '对话',
    prompt: '朋友想找个安静的地方读书。请根据下面的信息，用两句话向他推荐乙店，说明为什么值得多走几分钟。\n甲店就在家门口，店里经常有乐队演出。乙店步行五分钟，有安静的阅读区和靠窗的座位。',
  },
  {
    description: '把朋友间的客气话译成英文',
    id: 'translate',
    label: '翻译',
    prompt: '用自然的英文翻译下面这条短信，语气要轻松，只写译文。\n我已经到咖啡馆了，坐在窗边。你不用着急，路上注意安全。',
  },
  {
    description: '从通知里提炼参会要点',
    id: 'summarize',
    label: '摘要',
    prompt: '请用一句话概括下面的通知，保留时间、地点和要带的物品。\n本周的读书会定在周六下午三点，地点是社区图书馆。现场提供茶水和点心，请每位读者带一本喜欢的书来分享。',
  },
  {
    description: '把骑行通知改成发给朋友的消息',
    id: 'rewrite',
    label: '改写',
    prompt: '请用轻松的语气邀请朋友骑车，写成一条简短的微信消息，保留下面的安排。\n周六上午九点在公园北门见面，一起骑车。如果下雨，就去旁边的咖啡馆聊天。',
  },
  {
    description: '分别判断顾客对菜品和配送的态度',
    id: 'classify',
    label: '分类',
    prompt: '请按“菜品：好评或差评，理由”和“配送：好评或差评，理由”写两行，理由直接引用原文。\n披萨饼底酥脆，芝士也很香。可惜外卖比预计时间晚了四十分钟，等得我都饿过头了。',
  },
  {
    description: '整理两个人的任务和交付日期',
    id: 'extract',
    label: '抽取',
    prompt: '从记录中提取两项任务，每人一行，格式为“姓名｜任务｜日期”。只写原文提供的信息。\n小林负责设计海报，交稿日期是5月12日。小周负责把海报发到公众号，发布日期是5月14日。',
  },
] as const;

export const VISION_PRESETS = [
  { id: 'caption', label: '描述画面', prompt: '用中文描述这张图片里有什么。' },
  { id: 'ocr', label: '读出文字', prompt: '读出图片中出现的文字，按阅读顺序给出。' },
  { id: 'vqa', label: '回答问题', prompt: '图里最显眼的物体是什么？' },
] as const;

export const SUPERTONIC_LANGUAGES = [
  'en',
  'ja',
  'ko',
  'fr',
  'es',
  'de',
  'ar',
  'bg',
  'cs',
  'da',
  'el',
  'et',
  'fi',
  'hi',
  'hr',
  'hu',
  'id',
  'it',
  'lt',
  'lv',
  'nl',
  'pl',
  'pt',
  'ro',
  'ru',
  'sk',
  'sl',
  'sv',
  'tr',
  'uk',
  'vi',
] as const;
export type SupertonicLanguage = typeof SUPERTONIC_LANGUAGES[number];

export const SPEECH_SAMPLES = [
  {
    label: '中文 · 夜班电台',
    language: 'zh',
    text: '晚上好，这里是午夜电台。刚才有位听众问，失眠的时候该听什么？我的建议是，先把明天的闹钟关掉。',
  },
  {
    label: '中文 · 老街对话',
    language: 'zh',
    text: '“你还记得街角那家面馆吗？”“当然。老板总说最后一碗了，可咱俩每次去，都能吃上两碗。”',
  },
  {
    label: '中文 · 悬疑旁白',
    language: 'zh',
    text: '停电后的第三分钟，楼道里响起了脚步声。一步，两步，停在了我家门口。接着，我听见了自己的声音。',
  },
  {
    label: '英文 · 登机广播',
    language: 'en',
    text: 'Last call for flight forty-two to the Moon. Please have your boarding pass ready, and remember to leave your gravity boots at the gate.',
  },
  {
    label: '英文 · 侦探独白',
    language: 'en',
    text: 'The clock stopped at midnight. The dog never barked. And yet, by sunrise, someone had stolen the entire piano.',
  },
  {
    label: '英文 · 赛场解说',
    language: 'en',
    text: 'Ten seconds left. She looks to the left, spins to the right, takes the shot... and the crowd goes wild!',
  },
  {
    label: '日语 · 末班车',
    language: 'ja',
    text: 'まもなく、最終電車が到着します。お忘れ物はありませんか。特に、今日言えなかった「ありがとう」を、置いていかないでくださいね。',
  },
  {
    label: '韩语 · 雨夜来电',
    language: 'ko',
    text: '여보세요? 나 지금 네 집 앞이야. 비가 너무 많이 와서 그런데, 우산 하나만 빌려줄래? 아, 그리고 네가 좋아하는 빵도 사 왔어.',
  },
  {
    label: '法语 · 街角面包店',
    language: 'fr',
    text: 'Tous les matins, à sept heures, le quartier se réveille au parfum du pain chaud. Moi, je viens pour les croissants, mais je reste pour les histoires du boulanger.',
  },
  {
    label: '西班牙语 · 海边邀约',
    language: 'es',
    text: '¿Y si mañana nos escapamos a la playa? Tú traes la guitarra, yo llevo el café, y esta vez dejamos los teléfonos en casa.',
  },
  {
    label: '德语 · 森林童话',
    language: 'de',
    text: 'Tief im Wald stand ein winziges Haus mit einer blauen Tür. Wer dreimal klopfte, hörte eine Stimme fragen: Hast du mir eine Geschichte mitgebracht?',
  },
] as const;

const kokoroVoices: VoiceOption[] = [
  { file: 'voices/zf_001.bin', id: 'zf_001', label: '中文女声 zf_001' },
  { file: 'voices/zm_009.bin', id: 'zm_009', label: '中文男声 zm_009' },
  { file: 'voices/af_maple.bin', id: 'af_maple', label: '英文女声 af_maple' },
];

const supertonicVoices: VoiceOption[] = [
  { file: 'voice_styles/F1.json', id: 'F1', label: 'F1' },
  { file: 'voice_styles/M1.json', id: 'M1', label: 'M1' },
  { file: 'voice_styles/F2.json', id: 'F2', label: 'F2' },
  { file: 'voice_styles/M2.json', id: 'M2', label: 'M2' },
];

const speechT5Voices: VoiceOption[] = [
  {
    file: 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/speaker_embeddings.bin',
    id: 'default',
    label: '默认英文音色',
  },
];

function model(entry: CatalogModel): CatalogModel {
  return entry;
}

// Old downloads remain removable, but cannot be loaded or restored.
export const RETIRED_TEXT_MODELS: CatalogModel[] = [
  model({
    approxBytes: 270_000_000,
    capability: 'text-generation',
    dtype: 'fp16',
    id: 'smollm2-135m',
    label: 'SmolLM2 135M Instruct',
    localLayout: 'config.json、tokenizer.json、onnx/model_fp16.onnx',
    runtime: 'transformers',
    source: 'HuggingFaceTB/SmolLM2-135M-Instruct',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 280_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'smollm2-360m',
    label: 'SmolLM2 360M Instruct',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'HuggingFaceTB/SmolLM2-360M-Instruct',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_120_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'smollm2-1.7b',
    label: 'SmolLM2 1.7B Instruct',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'HuggingFaceTB/SmolLM2-1.7B-Instruct',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 280_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'gemma-3-270m',
    label: 'Gemma 3 270M',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/gemma-3-270m-it-ONNX',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 490_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'qwen25-0.5b',
    label: 'Qwen2.5 0.5B Instruct',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/Qwen2.5-0.5B-Instruct',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_230_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'qwen25-1.5b',
    label: 'Qwen2.5 1.5B Instruct',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/Qwen2.5-1.5B-Instruct',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_100_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'llama-3.2-1b',
    label: 'Llama 3.2 1B Instruct',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/Llama-3.2-1B-Instruct',
    task: 'text-generation',
    tier: 'standard',
  }),
];

export const CATALOG: CatalogModel[] = [
  model({
    approxBytes: 500_000_000,
    capability: 'text-to-image',
    id: 'tiny-sd',
    label: 'Tiny-SD',
    localLayout: 'model_index.json、unet/model.onnx、text_encoder/model.onnx、vae_decoder/model.onnx、tokenizer/',
    runtime: 't2i-onnx',
    source: 'danyalmalik/tiny-sd-ONNX-WebGPU',
    tier: 'standard',
  }),
  model({
    approxBytes: 700_000_000,
    capability: 'text-to-image',
    id: 'sdxs',
    label: 'SDXS',
    localLayout: 'model_index.json、unet/model.onnx、text_encoder/model.onnx、vae_decoder/model.onnx、tokenizer/',
    runtime: 't2i-onnx',
    source: 'lemonteaa/sdxs-onnx',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_200_000_000,
    capability: 'text-to-image',
    id: 'sd-turbo',
    label: 'SD-Turbo',
    localLayout: 'unet/model.onnx、text_encoder/model.onnx、vae_decoder/model.onnx、tokenizer/',
    runtime: 't2i-onnx',
    source: 'schmuell/sd-turbo-ort-web',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_800_000_000,
    capability: 'text-to-image',
    id: 'dreamshaper-lcm',
    label: 'DreamShaper LCM',
    localLayout: 'unet/model.onnx、text_encoder/model.onnx、vae_decoder/model.onnx、tokenizer/',
    runtime: 't2i-onnx',
    source: 'TheyCallMeHex/LCM-Dreamshaper-V7-ONNX',
    tier: 'standard',
  }),
  model({
    approxBytes: 3_600_000_000,
    capability: 'text-to-image',
    id: 'dreamlite',
    label: 'DreamLite',
    localLayout: 'Diffusers 官方目录：model_index.json 与各组件子目录',
    runtime: 'diffusers',
    source: 'carlofkl/DreamLite-mobile',
    tier: 'standard',
  }),
  model({
    approxBytes: 3_200_000_000,
    capability: 'text-to-image',
    id: 'bonsai-1bit',
    label: 'Bonsai 1-bit',
    localLayout: 'Diffusers.js 支持的 Bonsai 1-bit 快照目录',
    runtime: 'diffusers',
    source: 'prism-ml/bonsai-image-binary-4B-mlx-1bit',
    tier: 'standard',
  }),
  model({
    approxBytes: 3_900_000_000,
    capability: 'text-to-image',
    id: 'bonsai-2bit',
    label: 'Bonsai 2-bit',
    localLayout: 'Diffusers.js 支持的 Bonsai 2-bit 快照目录',
    runtime: 'diffusers',
    source: 'prism-ml/bonsai-image-ternary-4B-mlx-2bit',
    tier: 'standard',
  }),
  model({
    approxBytes: 9_300_000_000,
    capability: 'text-to-image',
    id: 'qwen-image-turbo',
    label: 'Qwen-Image 2.1 Turbo',
    localLayout: 'GGUF 与 Diffusers 组件：transformer、text_encoder、vae、processor',
    runtime: 'diffusers',
    source: 'unsloth/Qwen-Image-2.1-Turbo-GGUF',
    tier: 'high',
  }),
  model({
    approxBytes: 9_300_000_000,
    capability: 'text-to-image',
    id: 'qwen-image-base',
    label: 'Qwen-Image 2.1 Base',
    localLayout: 'GGUF 与 Diffusers 组件：transformer、text_encoder、vae、processor',
    runtime: 'diffusers',
    source: 'unsloth/Qwen-Image-2.1-GGUF',
    tier: 'high',
  }),
  model({
    approxBytes: 13_100_000_000,
    capability: 'text-to-image',
    id: 'flux3-klein',
    label: 'FLUX.3 Klein',
    localLayout: 'FLUX.3 Klein GGUF 与 modular pipeline 组件',
    modular: true,
    runtime: 'diffusers-modular',
    source: 'unsloth/flux-3-image-klein-GGUF',
    tier: 'high',
  }),
  model({
    approxBytes: 9_300_000_000,
    capability: 'image-edit',
    id: 'qwen-image-turbo-edit',
    label: 'Qwen-Image 2.1 Turbo',
    localLayout: 'GGUF 与 Diffusers 组件：transformer、text_encoder、vae、processor',
    runtime: 'diffusers',
    source: 'unsloth/Qwen-Image-2.1-Turbo-GGUF',
    tier: 'high',
  }),
  model({
    approxBytes: 9_300_000_000,
    capability: 'image-edit',
    id: 'qwen-image-base-edit',
    label: 'Qwen-Image 2.1 Base',
    localLayout: 'GGUF 与 Diffusers 组件：transformer、text_encoder、vae、processor',
    runtime: 'diffusers',
    source: 'unsloth/Qwen-Image-2.1-GGUF',
    tier: 'high',
  }),
  model({
    approxBytes: 50_000_000,
    capability: 'image-upscale',
    id: 'swin2sr-2x',
    label: 'Swin2SR 2×',
    localLayout: 'config.json、onnx/model.onnx、preprocessor_config.json',
    runtime: 'transformers',
    source: 'Xenova/swin2SR-classical-sr-x2-64',
    task: 'image-to-image',
    tier: 'standard',
  }),
  model({
    approxBytes: 50_000_000,
    capability: 'image-upscale',
    id: 'swin2sr-4x',
    label: 'Swin2SR 4×',
    localLayout: 'config.json、onnx/model.onnx、preprocessor_config.json',
    runtime: 'transformers',
    source: 'Xenova/swin2SR-classical-sr-x4-64',
    task: 'image-to-image',
    tier: 'standard',
  }),
  model({
    approxBytes: 4_400_000_000,
    capability: 'image-upscale',
    id: 'kandinsky-imagesr',
    label: 'Kandinsky ImageSR 2.0',
    localLayout: 'Kandinsky ImageSR GGUF 与 modular 组件',
    modular: true,
    runtime: 'diffusers-modular',
    source: 'kandinskylab/Kandinsky-ImageSR-2.0-GGUF',
    tier: 'standard',
  }),
  model({
    approxBytes: 6_700_000_000,
    capability: 'video',
    id: 'wan-2.1',
    label: 'Wan 2.1 1.3B',
    localLayout: 'Wan Diffusers 目录：transformer、text_encoder、vae、tokenizer',
    loraSource: 'Kijai/WanVideo_comfy',
    runtime: 'diffusers',
    source: 'Wan-AI/Wan2.1-T2V-1.3B-Diffusers',
    tier: 'high',
  }),
  model({
    approxBytes: 10_800_000_000,
    capability: 'music',
    id: 'ace-step-xl-turbo',
    label: 'ACE-Step 1.5 XL Turbo',
    localLayout: 'ACE-Step Diffusers 目录：transformer、condition_encoder、text_encoder、vae',
    runtime: 'diffusers',
    source: 'ACE-Music/acestep-v15-xl-turbo-diffusers',
    tier: 'high',
  }),
  model({
    approxBytes: 1_440_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'qwen3-1.7b',
    label: 'Qwen3 1.7B',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/Qwen3-1.7B-ONNX',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 2_170_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'qwen3-4b',
    label: 'Qwen3 4B',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/Qwen3-4B-ONNX',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 580_000_000,
    capability: 'text-generation',
    dtype: 'q4f16',
    id: 'qwen3-0.6b',
    label: 'Qwen3 0.6B',
    localLayout: 'config.json、tokenizer.json、onnx/model_q4f16.onnx',
    runtime: 'transformers',
    source: 'onnx-community/Qwen3-0.6B-ONNX',
    task: 'text-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 900_000_000,
    capability: 'text-generation',
    dtype: 'q8',
    id: 'nllb-600m',
    label: 'NLLB distilled 600M',
    localLayout: 'config.json、tokenizer.json、onnx/encoder_model_quantized.onnx、onnx/decoder_model_merged_quantized.onnx',
    runtime: 'transformers',
    source: 'Xenova/nllb-200-distilled-600M',
    task: 'translation',
    tier: 'standard',
  }),
  model({
    approxBytes: 120_000_000,
    capability: 'vector',
    id: 'e5-small',
    label: 'multilingual-e5-small',
    localLayout: 'config.json、tokenizer.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/multilingual-e5-small',
    task: 'feature-extraction',
    tier: 'standard',
  }),
  model({
    approxBytes: 90_000_000,
    capability: 'vector',
    id: 'minilm',
    label: 'MiniLM',
    localLayout: 'config.json、tokenizer.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/all-MiniLM-L6-v2',
    task: 'feature-extraction',
    tier: 'standard',
  }),
  model({
    approxBytes: 140_000_000,
    capability: 'vector',
    id: 'nomic-embed',
    label: 'Nomic Embed',
    localLayout: 'config.json、tokenizer.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'nomic-ai/nomic-embed-text-v1.5',
    task: 'feature-extraction',
    tier: 'standard',
  }),
  model({
    approxBytes: 90_000_000,
    capability: 'vector',
    id: 'dinov2-small',
    label: 'DINOv2 small',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/dinov2-small',
    task: 'image-feature-extraction',
    tier: 'standard',
  }),
  model({
    approxBytes: 350_000_000,
    capability: 'vector',
    id: 'dinov2-base',
    label: 'DINOv2 base',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/dinov2-base',
    task: 'image-feature-extraction',
    tier: 'standard',
  }),
  model({
    approxBytes: 90_000_000,
    capability: 'vector',
    id: 'dinov3-vits',
    label: 'DINOv3 ViT-S',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'onnx-community/dinov3-vits16-pretrain-lvd1689m-ONNX',
    task: 'image-feature-extraction',
    tier: 'standard',
  }),
  model({
    approxBytes: 150_000_000,
    capability: 'vector',
    id: 'clip-vit-b32',
    label: 'CLIP ViT-B/32',
    localLayout: 'config.json、tokenizer.json、preprocessor_config.json、onnx/',
    runtime: 'transformers',
    source: 'Xenova/clip-vit-base-patch32',
    supportsImageText: true,
    task: 'zero-shot-image-classification',
    tier: 'standard',
  }),
  model({
    approxBytes: 40_000_000,
    capability: 'asr',
    id: 'whisper-tiny',
    label: 'Whisper tiny',
    localLayout: 'config.json、tokenizer.json、onnx/',
    runtime: 'transformers',
    source: 'Xenova/whisper-tiny',
    task: 'automatic-speech-recognition',
    tier: 'standard',
  }),
  model({
    approxBytes: 80_000_000,
    capability: 'asr',
    id: 'whisper-base',
    label: 'Whisper base',
    localLayout: 'config.json、tokenizer.json、onnx/',
    runtime: 'transformers',
    source: 'Xenova/whisper-base',
    task: 'automatic-speech-recognition',
    tier: 'standard',
  }),
  model({
    approxBytes: 250_000_000,
    capability: 'asr',
    id: 'whisper-small',
    label: 'Whisper small',
    localLayout: 'config.json、tokenizer.json、onnx/',
    runtime: 'transformers',
    source: 'Xenova/whisper-small',
    task: 'automatic-speech-recognition',
    tier: 'standard',
  }),
  model({
    approxBytes: 50_000_000,
    capability: 'asr',
    id: 'moonshine-tiny',
    label: 'Moonshine tiny',
    localLayout: 'config.json、tokenizer.json、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/moonshine-tiny-ONNX',
    task: 'automatic-speech-recognition',
    tier: 'standard',
  }),
  model({
    approxBytes: 120_000_000,
    capability: 'asr',
    id: 'moonshine-base',
    label: 'Moonshine base',
    localLayout: 'config.json、tokenizer.json、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/moonshine-base-ONNX',
    task: 'automatic-speech-recognition',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_500_000_000,
    capability: 'asr',
    id: 'ultravox-1b',
    label: 'Ultravox 1B',
    localLayout: 'config.json、tokenizer.json、processor、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/ultravox-v0_5-llama-3_2-1b-ONNX',
    supportsCustomPrompt: true,
    task: 'audio-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 2_600_000_000,
    capability: 'asr',
    id: 'voxtral-mini-3b',
    label: 'Voxtral Mini 3B',
    localLayout: 'config.json、tokenizer.json、processor、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/Voxtral-Mini-3B-2507-ONNX',
    supportsCustomPrompt: true,
    task: 'audio-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 90_000_000,
    capability: 'tts',
    id: 'kokoro-zh',
    label: 'Kokoro 82M v1.1 中文',
    localLayout: 'config.json、tokenizer.json、onnx/model.onnx、voices/*.bin',
    runtime: 'transformers',
    source: 'onnx-community/Kokoro-82M-v1.1-zh-ONNX',
    task: 'kokoro',
    tier: 'standard',
    voices: kokoroVoices,
  }),
  model({
    approxBytes: 400_000_000,
    capability: 'tts',
    id: 'supertonic-3',
    label: 'Supertonic 3',
    localLayout: 'onnx/duration_predictor.onnx、text_encoder.onnx、vector_estimator.onnx、vocoder.onnx、tts.json、unicode_indexer.json、voice_styles/',
    runtime: 'transformers',
    source: 'Supertone/supertonic-3',
    task: 'supertonic-3',
    tier: 'standard',
    voices: supertonicVoices,
  }),
  model({
    approxBytes: 200_000_000,
    capability: 'tts',
    id: 'speecht5',
    label: 'SpeechT5',
    localLayout: 'config.json、tokenizer.json、onnx/',
    runtime: 'transformers',
    source: 'Xenova/speecht5_tts',
    task: 'text-to-speech',
    tier: 'standard',
    voices: speechT5Voices,
  }),
  model({
    approxBytes: 250_000_000,
    capability: 'vision',
    id: 'smolvlm-256m',
    label: 'SmolVLM 256M',
    localLayout: 'config.json、processor、onnx/',
    runtime: 'transformers',
    source: 'HuggingFaceTB/SmolVLM-256M-Instruct',
    task: 'image-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 400_000_000,
    capability: 'vision',
    id: 'smolvlm-500m',
    label: 'SmolVLM 500M',
    localLayout: 'config.json、processor、onnx/',
    runtime: 'transformers',
    source: 'HuggingFaceTB/SmolVLM-500M-Instruct',
    task: 'image-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 500_000_000,
    capability: 'vision',
    id: 'fastvlm-0.5b',
    label: 'FastVLM 0.5B',
    localLayout: 'config.json、processor、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/FastVLM-0.5B-ONNX',
    task: 'image-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 250_000_000,
    capability: 'vision',
    id: 'florence-2-base',
    label: 'Florence-2 base',
    localLayout: 'config.json、processor、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/Florence-2-base-ft',
    task: 'image-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 1_800_000_000,
    capability: 'vision',
    id: 'qwen3-vl-2b',
    label: 'Qwen3-VL 2B',
    localLayout: 'config.json、processor、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/Qwen3-VL-2B-Instruct-ONNX',
    task: 'image-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 2_400_000_000,
    capability: 'vision',
    id: 'qwen25-vl-3b',
    label: 'Qwen2.5-VL 3B',
    localLayout: 'config.json、processor、onnx/',
    runtime: 'transformers',
    source: 'onnx-community/Qwen2.5-VL-3B-Instruct-ONNX',
    task: 'image-text-to-text',
    tier: 'standard',
  }),
  model({
    approxBytes: 25_000_000,
    capability: 'image-processing',
    detectMode: 'fixed',
    id: 'yolos-tiny',
    imageOp: 'detect',
    label: 'YOLOS tiny',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/yolos-tiny',
    task: 'object-detection',
    tier: 'standard',
  }),
  model({
    approxBytes: 160_000_000,
    capability: 'image-processing',
    detectMode: 'fixed',
    id: 'detr',
    imageOp: 'detect',
    label: 'DETR',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/detr-resnet-50',
    task: 'object-detection',
    tier: 'standard',
  }),
  model({
    approxBytes: 150_000_000,
    capability: 'image-processing',
    detectMode: 'query',
    id: 'owlvit',
    imageOp: 'detect',
    label: 'OWL-ViT',
    localLayout: 'config.json、tokenizer.json、preprocessor_config.json、onnx/',
    runtime: 'transformers',
    source: 'Xenova/owlvit-base-patch32',
    task: 'zero-shot-object-detection',
    tier: 'standard',
  }),
  model({
    approxBytes: 15_000_000,
    capability: 'image-processing',
    id: 'segformer',
    imageOp: 'segment',
    label: 'SegFormer',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    segmentMode: 'whole',
    source: 'Xenova/segformer-b0-finetuned-ade-512-512',
    task: 'image-segmentation',
    tier: 'standard',
  }),
  model({
    approxBytes: 40_000_000,
    capability: 'image-processing',
    id: 'slimsam',
    imageOp: 'segment',
    label: 'SlimSAM',
    localLayout: 'config.json、preprocessor_config.json、onnx/',
    runtime: 'transformers',
    segmentMode: 'click',
    source: 'Xenova/slimsam-77-uniform',
    task: 'mask-generation',
    tier: 'standard',
  }),
  model({
    approxBytes: 25_000_000,
    capability: 'image-processing',
    id: 'modnet',
    imageOp: 'background',
    label: 'MODNet',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'Xenova/modnet',
    task: 'background-removal',
    tier: 'standard',
  }),
  model({
    approxBytes: 40_000_000,
    capability: 'image-processing',
    id: 'ormbg',
    imageOp: 'background',
    label: 'ORMBG',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'onnx-community/ormbg-ONNX',
    task: 'background-removal',
    tier: 'standard',
  }),
  model({
    approxBytes: 45_000_000,
    capability: 'image-processing',
    id: 'rmbg-1.4',
    imageOp: 'background',
    label: 'RMBG-1.4',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'briaai/RMBG-1.4',
    task: 'background-removal',
    tier: 'standard',
  }),
  model({
    approxBytes: 50_000_000,
    capability: 'image-processing',
    id: 'depth-anything-v2-small',
    imageOp: 'depth',
    label: 'Depth Anything V2 Small',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'onnx-community/depth-anything-v2-small',
    task: 'depth-estimation',
    tier: 'standard',
  }),
  model({
    approxBytes: 100_000_000,
    capability: 'image-processing',
    id: 'depth-anything-v2-base',
    imageOp: 'depth',
    label: 'Depth Anything V2 Base',
    localLayout: 'config.json、preprocessor_config.json、onnx/model.onnx',
    runtime: 'transformers',
    source: 'onnx-community/depth-anything-v2-base',
    task: 'depth-estimation',
    tier: 'standard',
  }),
];

export const HIGH_END_IDS = [
  'wan-2.1',
  'qwen-image-turbo',
  'qwen-image-base',
  'qwen-image-turbo-edit',
  'qwen-image-base-edit',
  'ace-step-xl-turbo',
  'flux3-klein',
] as const;

export const REQUIRED_LABELS: Record<CapabilitySlug, string[]> = {
  'asr': [
    'Whisper tiny',
    'Whisper base',
    'Whisper small',
    'Moonshine tiny',
    'Moonshine base',
    'Ultravox 1B',
    'Voxtral Mini 3B',
  ],
  'image-edit': ['Qwen-Image 2.1 Turbo', 'Qwen-Image 2.1 Base'],
  'image-processing': [
    'YOLOS tiny',
    'DETR',
    'OWL-ViT',
    'SegFormer',
    'SlimSAM',
    'MODNet',
    'ORMBG',
    'RMBG-1.4',
    'Depth Anything V2 Small',
    'Depth Anything V2 Base',
  ],
  'image-upscale': ['Swin2SR 2×', 'Swin2SR 4×', 'Kandinsky ImageSR 2.0'],
  'music': ['ACE-Step 1.5 XL Turbo'],
  'text-generation': [
    'Qwen3 0.6B',
    'Qwen3 1.7B',
    'Qwen3 4B',
    'NLLB distilled 600M',
  ],
  'text-to-image': [
    'Tiny-SD',
    'SDXS',
    'SD-Turbo',
    'DreamShaper LCM',
    'DreamLite',
    'Bonsai 1-bit',
    'Bonsai 2-bit',
    'Qwen-Image 2.1 Turbo',
    'Qwen-Image 2.1 Base',
    'FLUX.3 Klein',
  ],
  'tts': ['Kokoro 82M v1.1 中文', 'Supertonic 3', 'SpeechT5'],
  'vector': [
    'multilingual-e5-small',
    'MiniLM',
    'Nomic Embed',
    'DINOv2 small',
    'DINOv2 base',
    'DINOv3 ViT-S',
    'CLIP ViT-B/32',
  ],
  'video': ['Wan 2.1 1.3B'],
  'vision': [
    'SmolVLM 256M',
    'SmolVLM 500M',
    'FastVLM 0.5B',
    'Florence-2 base',
    'Qwen3-VL 2B',
    'Qwen2.5-VL 3B',
  ],
};

export function modelsForCapability(capability: CapabilitySlug): CatalogModel[] {
  return CATALOG.filter(item => item.capability === capability);
}

export function findModel(capability: CapabilitySlug, modelId: string): CatalogModel | undefined {
  return CATALOG.find(item => item.capability === capability && item.id === modelId);
}

export function capabilityHref(slug: CapabilitySlug, chatId?: string): string {
  const path = slug === DEFAULT_CAPABILITY ? LAB_PATH : `${LAB_PREFIX}/${slug}`;
  return chatId ? `${path}?chat=${encodeURIComponent(chatId)}` : path;
}
