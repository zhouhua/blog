import type { CapabilitySlug, CatalogModel, ImageOpMode } from './_catalog';
import type { RunInput } from './_runtime';
import tortoise from './samples/10149760684641961155.mp3?url';
import satellite from './samples/10010138729160973689.mp3?url';
import amazon from './samples/10291819997967779677.mp3?url';
import festival from './samples/10280794863324544626.mp3?url';
import { SPEECH_SAMPLES, TEXT_PRESETS, VISION_PRESETS } from './_catalog';

export const vectorModes = [
  ['text', '文本相似度', '两段话的意思有多近？'],
  ['image', '图片相似度', '两张图片有多像？'],
  ['image-text', '图文匹配', '描述和图片相符吗？'],
] as const;

export const imageModes = [
  ['detect', '检测', '图片里有哪些物体？'],
  ['segment', '分割', '分出画面中的主体'],
  ['background', '背景移除', '保留主体，移除背景'],
  ['depth', '深度估计', '看看画面中的远近层次'],
] as const;

export type VectorMode = typeof vectorModes[number][0];
export type SamplePhotos = Record<'horse' | 'meerkat' | 'street' | 'sunrise' | 'sunrise2' | 'train', string>;

export interface Example {
  description?: string;
  id: string;
  label: string;
  input: RunInput;
}

export function examplesFor(
  capability: CapabilitySlug,
  mode: VectorMode,
  photos?: SamplePhotos,
  model?: Pick<CatalogModel, 'id' | 'task'>,
): Example[] {
  if (capability === 'asr') {
    const clips = [
      [tortoise, 'zh', '中文 · 岛上的巨龟', '自然科普 · 7 秒'],
      [satellite, 'en', '英文 · 远距离通话', '科技短句 · 7 秒'],
      [amazon, 'zh', '中文 · 亚马逊河', '地理与数字 · 8 秒'],
      [festival, 'en', '英文 · 音乐节露营', '旅行短句 · 7 秒'],
    ] as const;
    return clips
      .filter(([, lang]) => !model?.id.startsWith('moonshine-') || lang === 'en')
      .map(([audioUrl, srcLang, label, description]) => ({
        description,
        id: audioUrl,
        input: { audioUrl, srcLang },
        label,
      }));
  }
  if (capability === 'tts') {
    return SPEECH_SAMPLES
      .filter(({ language }) => {
        if (model?.id === 'supertonic-3')
          return language !== 'zh';
        return language === 'en' || (language === 'zh' && (!model || model.id === 'kokoro-zh'));
      })
      .map(({ label, language, text }) => ({ id: label, input: { prompt: text, speechLanguage: language }, label }));
  }
  if (capability === 'text-generation' && model?.task === 'translation') {
    return [
      { id: 'meeting', input: { prompt: '明天上午九点在图书馆门口见。' }, label: '约见' },
      { id: 'travel', input: { prompt: '请问去火车站的公交车在哪里坐？' }, label: '问路' },
    ];
  }
  if (capability === 'text-generation')
    return TEXT_PRESETS.map(({ description, id, label, prompt }) => ({ description, id, input: { prompt }, label }));
  if (capability === 'vector' && mode === 'text') {
    return [
      { id: 'similar', input: { prompt: '雨停了，我们出去走走吧。', prompt2: '外面不下雨了，去散个步怎么样？' }, label: '同义表达' },
      { id: 'opposite', input: { prompt: '这家店的咖啡很好喝。', prompt2: '这家店的咖啡一点也不好喝。' }, label: '相反观点' },
      { id: 'languages', input: { prompt: '末班车已经开走了。', prompt2: 'The last train has already left.' }, label: '中英对照' },
    ];
  }
  if (capability === 'music') {
    return [
      { id: 'folk', input: { prompt: 'Acoustic folk, fingerpicked guitar, warm vocals, gentle waltz' }, label: '木吉他民谣' },
      { id: 'jazz', input: { prompt: 'Late-night jazz, brushed drums, double bass, soft piano' }, label: '午夜爵士' },
      { id: 'pop', input: { prompt: 'Dream pop, airy vocals, shimmering guitars, slow beat' }, label: '梦幻流行' },
      { id: 'synth', input: { prompt: 'Retro synthwave, analog bass, bright arpeggios, 110 BPM' }, label: '复古电子' },
    ];
  }
  if (!photos)
    return [];
  const { horse, meerkat, street, sunrise, sunrise2, train } = photos;
  if (capability === 'vector' && mode === 'image') {
    return [
      { id: 'lake', input: { imageUrl: sunrise, imageUrl2: sunrise2 }, label: '同一场日出' },
      { id: 'animal', input: { imageUrl: horse, imageUrl2: meerkat }, label: '不同动物' },
      { id: 'scenes', input: { imageUrl: street, imageUrl2: sunrise }, label: '城市与湖泊' },
    ];
  }
  if (capability === 'vector') {
    return [
      { id: 'match', input: { imageUrl: horse, prompt: 'Two horses grazing in a field.' }, label: '草地上的马' },
      { id: 'train', input: { imageUrl: train, prompt: 'A green train passing by.' }, label: '驶过的火车' },
      { id: 'mismatch', input: { imageUrl: sunrise, prompt: 'A busy street at night.' }, label: '不匹配的描述' },
    ];
  }
  if (capability === 'vision') {
    return VISION_PRESETS.map(({ id, label, prompt }) => ({
      id,
      input: { imageUrl: id === 'ocr' ? street : meerkat, prompt },
      label,
    }));
  }
  if (capability === 'image-processing') {
    return [
      { id: 'horse', input: { imageUrl: horse, query: 'horse' }, label: '草原上的马' },
      { id: 'train', input: { imageUrl: train, query: 'train' }, label: '街边列车' },
      { id: 'street', input: { imageUrl: street, query: 'person' }, label: '街头行人' },
    ];
  }
  return [];
}

// CLIP uses the supplied fields to decide which pair to compare.
export function vectorInput(mode: VectorMode, input: RunInput): RunInput {
  const { imageUrl, imageUrl2, prompt, prompt2 } = input;
  if (mode === 'text')
    return { prompt, prompt2 };
  if (mode === 'image')
    return { imageUrl, imageUrl2 };
  return { imageUrl, prompt };
}

export function modeQuestion(mode: ImageOpMode | VectorMode) {
  return [...vectorModes, ...imageModes].find(([id]) => id === mode)?.[2];
}
