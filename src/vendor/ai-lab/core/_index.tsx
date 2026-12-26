import './_motion.css';
import creditsUrl from './samples/credits.txt?url&no-inline';
import { repository } from '../host/config';
import type { LucideIcon } from 'lucide-react';
import type { ModelCacheInfo } from './_cache';
import type { CapabilitySlug, CatalogModel, ImageOpMode, SupertonicLanguage } from './_catalog';
import type { ReplyTiming } from './_logic';
import type { Example, SamplePhotos, VectorMode } from './_modes';
import type { LoadedSession, LoadProgress, RunInput } from './_runtime';
import { cn } from './utils';
import useColorMode from '../host/useColorMode';
import { Attachment, AttachmentAction, AttachmentTrigger } from './ui/attachment';
import { Button } from './ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from './ui/input-group';
import { Marker } from './ui/marker';
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from './ui/message-scroller';
import {
  AlignLeft,
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  AudioLines,
  Box,
  ChevronRight,
  CodeXml,
  Cpu,
  ImagePlus,
  Languages,
  LoaderCircle,
  LockKeyhole,
  Menu,
  MessageCircle,
  Moon,
  PenLine,
  Plus,
  ScanText,
  Square,
  Sun,
  Tags,
  Waypoints,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AsrInput, { AsrMonitor } from './_AsrInput';
import AudioPlayer from './_AudioPlayer';
import { deleteModelCache, inspectModelsCache } from './_cache';
import {
  CAPABILITIES,
  capabilityHref,
  findModel,
  LAB_PATH,
  modelsForCapability,
  RETIRED_TEXT_MODELS,
  SUPERTONIC_LANGUAGES,
} from './_catalog';
import ChatMenu from './_ChatMenu';
import { useLabLanguage } from './_language';
import { loadModel } from './_loadModel';
import {
  canRefineChatTitle,
  canRunInference,
  capabilityFromPath,
  draftChatTitle,
  matchLocalCatalogModel,
  modelLabel,
  needsHighEndConfirm,
  normalizeLabHref,
  parseLocalModelIdentity,
  sanitizeGeneratedTitle,
  supportsDirectoryPersistence,
  TITLE_GENERATION_MAX_NEW_TOKENS,
  titlePrompt,
  vectorModeSupport,
} from './_logic';
import ModelPicker from './_ModelPicker';
import { examplesFor, imageModes, modeQuestion, vectorInput, vectorModes } from './_modes';
import { detectWebGpu } from './_runtime';
import Sidebar from './_Sidebar';
import { isSpeechSample, languageSamples } from './_speech';
import SpeechSelect from './_SpeechSelect';
import {
  clearLastUsed,
  collectDirectoryFiles,
  ensureDirectoryPermission,
  filesFromWebkitList,
  readDirectoryHandle,
  readLastUsed,
  saveDirectoryHandle,
  writeLastUsed,
} from './_storage';
import Transcript from './_Transcript';
import { useChats } from './_useChats';
import { useMicrophone } from './_useMicrophone';

export interface AiLabProps {
  capability: CapabilitySlug;
  photos?: SamplePhotos | undefined;
}

const fieldClass = 'min-h-14 max-h-40 p-0 leading-7 text-foreground md:text-base';

const questions = {
  'asr': '把语音转成文字',
  'image-edit': '想怎么修改这张图？',
  'image-processing': '想怎样处理图片？',
  'image-upscale': '放大图片，补全细节',
  'music': '想听一首怎样的歌？',
  'text-generation': '今天想写点什么？',
  'text-to-image': '描绘你想象中的画面',
  'tts': '想朗读哪段文字？',
  'vector': '比较两份内容的相似度',
  'video': '描述一段动态画面',
  'vision': '想了解图片里的什么？',
} satisfies Record<CapabilitySlug, string>;

const presetIcons: Record<string, LucideIcon> = {
  caption: ImagePlus,
  chat: MessageCircle,
  classify: Tags,
  extract: ScanText,
  languages: Languages,
  meeting: Languages,
  ocr: ScanText,
  opposite: Waypoints,
  rewrite: PenLine,
  similar: AlignLeft,
  summarize: AlignLeft,
  translate: Languages,
  travel: Languages,
  vqa: MessageCircle,
};

interface LoadJob {
  controller: AbortController;
  kind: 'hub' | 'local';
  pending?: Promise<LoadedSession>;
}

type GpuState = { ok: boolean; reason: string } | null;

export default function AiLab({ capability: initialCapability, photos }: AiLabProps) {
  const menuRef = useRef<HTMLDialogElement>(null);
  const { tr } = useLabLanguage();
  const [capability, setCapability] = useState(() => capabilityFromPath(window.location.pathname) ?? initialCapability);
  const [chatId, setChatId] = useState(() => new URLSearchParams(window.location.search).get('chat'));
  const [gpu, setGpu] = useState<GpuState>(null);

  useEffect(() => {
    let cancelled = false;
    detectWebGpu().then((result) => {
      if (!cancelled)
        setGpu(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onPopState() {
      const next = capabilityFromPath(window.location.pathname);
      if (!next) {
        window.location.replace(LAB_PATH);
        return;
      }
      menuRef.current?.close();
      setCapability(next);
      setChatId(new URLSearchParams(window.location.search).get('chat'));
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(slug: CapabilitySlug, nextChat?: string) {
    const href = capabilityHref(slug, nextChat);
    menuRef.current?.close();
    if (normalizeLabHref(window.location.pathname, window.location.search) === href)
      return;
    history.pushState(null, '', href);
    setCapability(slug);
    setChatId(nextChat ?? null);
  }

  return (
    <div className="flex h-dvh bg-bg text-foreground">
      <dialog
        ref={menuRef}
        aria-label={tr('切换能力')}
        className="lab-drawer fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-80 max-w-[92vw] overflow-hidden text-foreground"
      >
        <Sidebar capability={capability} mobile onNavigate={navigate} />
      </dialog>
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border md:block">
        <Sidebar capability={capability} onNavigate={navigate} />
      </aside>
      <LabScreen
        key={`${capability}:${chatId ?? ''}`}
        capability={capability}
        gpu={gpu}
        onNavigate={navigate}
        onOpenMenu={() => menuRef.current?.showModal()}
        photos={photos}
      />
    </div>
  );
}

function LabScreen({ capability, gpu, onNavigate, onOpenMenu, photos }: {
  capability: CapabilitySlug;
  gpu: GpuState;
  photos?: SamplePhotos | undefined;
  onNavigate: (slug: CapabilitySlug, chatId?: string) => void;
  onOpenMenu: () => void;
}) {
  const [theme, changeTheme] = useColorMode();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { diagnostic, en, i18n, tr } = useLabLanguage();
  const chats = useChats(capability);
  const hasHistory = chats.turns.length > 0;
  const [showResult, setShowResult] = useState(false);
  const mic = useMicrophone();
  const { cancel: cancelMic, recording } = mic;
  const [recognitionLanguage, setRecognitionLanguage] = useState('auto');
  const [audioName, setAudioName] = useState('');
  const targetRef = useRef<number | undefined>(undefined);
  const attachmentRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const current = CAPABILITIES.find(item => item.slug === capability);

  const [session, setSession] = useState<LoadedSession | null>(null);
  const [status, setStatus] = useState('');
  const [progressById, setProgressById] = useState<Record<string, LoadProgress | null>>({});
  const [liveText, setLiveText] = useState('');
  const [liveTiming, setLiveTiming] = useState<ReplyTiming>();
  const [error, setError] = useState('');
  const [pendingHighEnd, setPendingHighEnd] = useState<CatalogModel | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingIds, setLoadingIds] = useState<string[]>([]);
  const [intendedLoadId, setIntendedLoadId] = useState<string>();
  const [cacheById, setCacheById] = useState<Record<string, ModelCacheInfo>>({});
  const [restoring, setRestoring] = useState(true);
  const textDraft = useState<string>();
  const translationDraft = useState<string>();
  const captionDraft = useState<string | undefined>('');
  const [prompt2, setPrompt2] = useState('');
  const [query, setQuery] = useState('cat');
  const [customLyrics, setCustomLyrics] = useState<string>();
  const lyrics = customLyrics ?? `[Verse]\n${tr('窗边有一点光')}`;
  const imageDraft = useState('');
  const captionImageDraft = useState('');
  const [imageUrl2, setImageUrl2] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [imageOp, setImageOp] = useState<ImageOpMode>('detect');
  const [vectorMode, setVectorMode] = useState<VectorMode>('text');
  const [speechLanguage, setSpeechLanguage] = useState<SupertonicLanguage>('en');
  const [voiceId, setVoiceId] = useState('');
  const [useLora, setUseLora] = useState(false);
  const [click, setClick] = useState<{ x: number; y: number } | undefined>();
  const sessionRef = useRef<LoadedSession | null>(null);
  const loadedLoraRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cacheScanRef = useRef(0);
  const loadJobsRef = useRef(new Map<string, LoadJob>());
  const [removingIds, setRemovingIds] = useState<string[]>([]);
  const intendedLoadRef = useRef<string | undefined>(undefined);
  const unmountedRef = useRef(false);

  const vector = capability === 'vector';
  const matching = vector && vectorMode === 'image-text';
  const translating = session?.model.task === 'translation';
  const [draft, setPrompt] = translating ? translationDraft : matching ? captionDraft : textDraft;
  const prompt = draft ?? tr(current?.example);
  const [imageUrl, setImageUrl] = matching ? captionImageDraft : imageDraft;
  useMediaUrls(imageDraft[0], imageUrl2, audioUrl, captionImageDraft[0]);

  useEffect(() => {
    const lang = document.documentElement.lang;
    const title = document.title;
    document.documentElement.lang = en ? 'en' : 'zh-Hans';
    document.title = en ? 'Browser AI Lab' : '浏览器中的 AI 实验室';
    return () => {
      document.documentElement.lang = lang;
      document.title = title;
    };
  }, [en]);

  function newChat() {
    cancelMic();
    chats.reset();
    setError('');
    setShowResult(false);
    textDraft[1](undefined);
    translationDraft[1]('');
    captionDraft[1]('');
    setPrompt2('');
    setCustomLyrics(undefined);
    setQuery('cat');
    setClick(undefined);
    imageDraft[1]('');
    captionImageDraft[1]('');
    setImageUrl2('');
    setAudioUrl('');
    setAudioName('');
    editorRef.current?.focus();
  }

  const models = useMemo(() => {
    const list = modelsForCapability(capability);
    if (capability === 'vector')
      return list.filter(item => vectorModeSupport(item, vectorMode));
    if (capability !== 'image-processing')
      return list;
    return list.filter(item => item.imageOp === imageOp);
  }, [capability, imageOp, vectorMode]);

  const persistDir = typeof navigator !== 'undefined'
    && supportsDirectoryPersistence(navigator.userAgent, 'showDirectoryPicker' in window);

  useEffect(() => {
    void refreshCache();
    // Cache inventory is capability-scoped; helper closes over the current catalog slice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capability, imageOp, vectorMode]);

  useEffect(() => {
    unmountedRef.current = false;
    const jobs = loadJobsRef.current;
    return () => {
      unmountedRef.current = true;
      for (const job of jobs.values())
        job.controller.abort();
      jobs.clear();
      void sessionRef.current?.dispose().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (!gpu?.ok || chats.opening)
      return;
    void restoreOrSelect().catch(caught => setError(caught instanceof Error ? caught.message : String(caught)));
    // Restore is capability-scoped; helper closes over latest persistDir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capability, gpu?.ok, chats.opening]);

  async function disposeCurrent() {
    if (sessionRef.current) {
      try {
        await sessionRef.current.dispose();
      }
      catch {
        // Ignore a second release so restore and capability switches can continue.
      }
      sessionRef.current = null;
    }
    setSession(null);
  }

  async function restoreOrSelect() {
    setRestoring(true);
    try {
      await restoreLastUsed();
    }
    finally {
      setRestoring(false);
    }
  }

  async function restoreLastUsed() {
    const mode = chats.turns.at(-1)?.mode;
    if (mode === 'text' || mode === 'image' || mode === 'image-text')
      setVectorMode(mode);
    else if (mode)
      setImageOp(mode);
    const last = readLastUsed(capability);
    if (!last) {
      await disposeCurrent();
      setStatus('');
      return;
    }
    const model = findModel(capability, last.modelId);
    if (!model) {
      await disposeCurrent();
      setStatus('上次使用的模型已不可用，请重新选择。');
      return;
    }
    if (mode && (mode === 'text' || mode === 'image' || mode === 'image-text')
      && !vectorModeSupport(model, mode)) {
      return;
    }
    if (mode && capability === 'image-processing' && model.imageOp !== mode)
      return;
    if (!mode && capability === 'vector' && model.task === 'image-feature-extraction')
      setVectorMode('image');
    if (capability === 'image-processing' && model.imageOp)
      setImageOp(model.imageOp);
    if (last.kind === 'local') {
      if (!persistDir) {
        setStatus('上次使用的是本地目录。当前浏览器需要重新选择目录，不会改去下载 Hub 模型。');
        return;
      }
      const handle = await readDirectoryHandle(capability);
      if (!handle) {
        setStatus('找不到上次的本地目录授权，请重新选择。');
        return;
      }
      const allowed = await ensureDirectoryPermission(handle);
      if (!allowed) {
        setStatus('本地目录权限未授予，请重新选择。');
        return;
      }
      const files = await collectDirectoryFiles(handle);
      await startLoad(model, files, 'local');
      return;
    }
    await startLoad(model, undefined, 'hub');
  }

  async function refreshCache(list = modelsForCapability(capability)) {
    const scan = ++cacheScanRef.current;
    try {
      const inventory = capability === 'text-generation' ? [...list, ...RETIRED_TEXT_MODELS] : list;
      const info = await inspectModelsCache(inventory);
      if (cacheScanRef.current === scan)
        setCacheById(info);
    }
    catch {
      if (cacheScanRef.current === scan)
        setCacheById({});
    }
  }

  function syncLoadingState() {
    setLoadingIds([...loadJobsRef.current.keys()]);
    const intended = intendedLoadRef.current;
    setIntendedLoadId(intended && loadJobsRef.current.has(intended) ? intended : undefined);
  }

  async function startLoad(model: CatalogModel, files: Map<string, File> | undefined, kind: 'hub' | 'local') {
    setPendingHighEnd(null);
    intendedLoadRef.current = model.id;
    setIntendedLoadId(model.id);
    if (kind === 'hub')
      setPickerOpen(true);
    if (kind === 'hub' && loadJobsRef.current.has(model.id)) {
      setError('');
      return;
    }
    loadJobsRef.current.get(model.id)?.controller.abort();
    const job: LoadJob = { controller: new AbortController(), kind };
    loadJobsRef.current.set(model.id, job);
    syncLoadingState();
    setProgressById(current => ({ ...current, [model.id]: null }));
    setError('');
    const name = modelLabel(tr(model.label), model.dtype);
    setStatus(en ? `Loading ${name}…` : kind === 'hub' ? `正在加载 ${name}…` : `正在读取本地目录中的 ${name}…`);
    try {
      job.pending = loadModel({
        capability,
        localFiles: files,
        modelId: model.id,
        onProgress: (event) => {
          if (loadJobsRef.current.get(model.id) === job)
            setProgressById(current => ({ ...current, [model.id]: event }));
        },
        signal: job.controller.signal,
        useLora,
      });
      const loaded = await job.pending;
      if (unmountedRef.current || loadJobsRef.current.get(model.id) !== job) {
        await loaded.dispose().catch(() => undefined);
        void refreshCache();
        return;
      }
      if (intendedLoadRef.current !== model.id) {
        await loaded.dispose().catch(() => undefined);
        void refreshCache();
        return;
      }
      const previous = sessionRef.current;
      sessionRef.current = loaded;
      loadedLoraRef.current = useLora;
      setSession(loaded);
      if (previous && previous !== loaded)
        void previous.dispose().catch(() => undefined);
      writeLastUsed(capability, { kind, modelId: model.id });
      setVoiceId(model.voices?.[0]?.id ?? '');
      setStatus('');
      setPickerOpen(false);
      void refreshCache();
    }
    catch (caught) {
      if (unmountedRef.current || loadJobsRef.current.get(model.id) !== job)
        return;
      if (intendedLoadRef.current === model.id) {
        setError(caught instanceof Error ? caught.message : String(caught));
        setStatus('加载失败，仍停留在当前能力。');
      }
      void refreshCache();
    }
    finally {
      if (loadJobsRef.current.get(model.id) === job)
        forgetJob(model.id);
    }
  }

  function forgetJob(id: string) {
    loadJobsRef.current.delete(id);
    if (intendedLoadRef.current === id)
      intendedLoadRef.current = undefined;
    setProgressById((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    syncLoadingState();
  }

  async function stopDownload(model: CatalogModel) {
    const job = loadJobsRef.current.get(model.id);
    if (!job)
      return;
    if (intendedLoadRef.current === model.id)
      setStatus('');
    forgetJob(model.id);
    job.controller.abort();
    // A stopped automatic restore must not start again on reload.
    const last = readLastUsed(capability);
    if (last?.kind === 'hub' && last.modelId === model.id)
      clearLastUsed(capability);
    await job.pending?.catch(() => undefined);
  }

  async function removeDownloaded(model: CatalogModel) {
    setError('');
    setRemovingIds(ids => [...ids, model.id]);
    try {
      await stopDownload(model);
      if (sessionRef.current?.model.id === model.id)
        await disposeCurrent();
      const last = readLastUsed(capability);
      if (last?.kind === 'hub' && last.modelId === model.id)
        clearLastUsed(capability);
      await deleteModelCache(model);
      await refreshCache();
    }
    catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
    finally {
      setRemovingIds(ids => ids.filter(id => id !== model.id));
    }
  }

  function keepCurrentModel() {
    // Background jobs can finish, but must not replace the chosen session.
    if (intendedLoadRef.current) {
      intendedLoadRef.current = undefined;
      syncLoadingState();
    }
    setPendingHighEnd(null);
    setPickerOpen(false);
  }

  function requestHub(model: CatalogModel, confirmed = false) {
    if (sessionRef.current?.model.id === model.id && (!model.loraSource || loadedLoraRef.current === useLora)) {
      keepCurrentModel();
      return;
    }
    if (!confirmed && needsHighEndConfirm(model)) {
      setPendingHighEnd(model);
      return;
    }
    void startLoad(model, undefined, 'hub');
  }

  async function pickDirectory() {
    setError('');
    try {
      if (persistDir && window.showDirectoryPicker) {
        const handle = await window.showDirectoryPicker({ mode: 'read' });
        const files = await collectDirectoryFiles(handle);
        const matched = await matchLocalModel(files);
        if (!matched) {
          setError('请选择与当前模式匹配的本地模型目录。');
          return;
        }
        await saveDirectoryHandle(capability, handle);
        await startLoad(matched, files, 'local');
        return;
      }
      fileInputRef.current?.click();
    }
    catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError')
        return;
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  async function matchLocalModel(files: Map<string, File>): Promise<CatalogModel | undefined> {
    const configFile = files.get('config.json') ?? [...files.entries()].find(([path]) => path.endsWith('/config.json'))?.[1];
    const identity = configFile ? parseLocalModelIdentity(await configFile.text()) : undefined;
    const model = matchLocalCatalogModel({
      capability,
      files: [...files.keys()],
      identity,
      imageOp: capability === 'image-processing' ? imageOp : undefined,
    });
    return models.find(item => item.id === model?.id);
  }

  async function onWebkitDirectory(list: FileList | null) {
    if (!list || list.length === 0)
      return;
    const files = filesFromWebkitList(list);
    const matched = await matchLocalModel(files);
    if (!matched) {
      setError('请选择与当前模式匹配的本地模型目录。');
      return;
    }
    await startLoad(matched, files, 'local');
  }

  const selectedModel = models.find(model => model.id === session?.model.id);
  const loraChanged = selectedModel?.loraSource && loadedLoraRef.current !== useLora;
  const ready = Boolean(selectedModel);
  const running = busy && ready;
  const loadingId = intendedLoadId;
  const loading = loadingIds.length > 0;
  const progress = loadingId ? progressById[loadingId] ?? null : null;
  const canLoad = Boolean(gpu?.ok && !busy && !recording);
  const needsModel = Boolean(gpu?.ok && !ready && !restoring && !chats.opening);
  const examples = examplesFor(capability, vectorMode, photos, selectedModel).map(example => ({
    ...example,
    input: {
      ...example.input,
      ...(example.input.prompt && { prompt: tr(example.input.prompt) }),
      ...(example.input.prompt2 && { prompt2: tr(example.input.prompt2) }),
    },
  }));
  const modes = vector ? vectorModes : capability === 'image-processing' ? imageModes : null;
  const activeMode = vector ? vectorMode : imageOp;
  const needsImage = capability === 'vision' || capability === 'image-edit' || capability === 'image-upscale'
    || capability === 'image-processing' || (capability === 'vector' && vectorMode !== 'text');
  const twoImages = capability === 'image-edit' || (capability === 'vector' && vectorMode === 'image');
  const audio = capability === 'asr';
  const whisper = selectedModel?.id.startsWith('whisper-');
  const srcLang = whisper && recognitionLanguage !== 'auto' ? recognitionLanguage : undefined;
  const hasPrompt = !['image-upscale', 'image-processing'].includes(capability)
    && (!audio || selectedModel?.supportsCustomPrompt) && !(capability === 'vector' && vectorMode === 'image');
  const missingFile = (needsImage && !imageUrl) || (audio && !audioUrl)
    || (capability === 'vector' && vectorMode === 'image' && !imageUrl2);
  const missingText = vector && ((hasPrompt && !prompt.trim()) || (vectorMode === 'text' && !prompt2.trim()));
  const speech = capability === 'tts';
  const multilingual = selectedModel?.id === 'supertonic-3';
  const languageNames = multilingual ? new Intl.DisplayNames([en ? 'en' : 'zh'], { type: 'language' }) : null;
  const customSpeech = multilingual && prompt.trim() && !isSpeechSample(prompt);
  const missingPrompt = (capability === 'text-generation' || speech) && !prompt.trim();
  const disabled = Boolean(recording) || chats.opening || busy || !canRunInference(ready)
    || missingFile || missingText || missingPrompt;
  const segment = capability === 'image-processing' && selectedModel?.segmentMode === 'click';
  const showPreview = !recording && !running && !showResult
    && ((needsImage && (imageUrl || (twoImages && imageUrl2))) || (audio && audioUrl));
  const images = twoImages ? [imageUrl, imageUrl2] : [imageUrl];

  async function run(example?: RunInput, transcript?: string) {
    if (chats.opening || !session || busy || !ready || (!example && disabled))
      return;
    setBusy(true);
    setError('');
    setLiveText('');
    setLiveTiming(undefined);
    setStatus('');
    try {
      const voice = session.model.voices?.find(item => item.id === voiceId) ?? session.model.voices?.[0];
      const input = example ?? {
        audioUrl: audio ? audioUrl : undefined,
        click: segment ? click : undefined,
        imageUrl: needsImage ? imageUrl : undefined,
        imageUrl2: twoImages ? imageUrl2 : undefined,
        lyrics: capability === 'music' ? lyrics : undefined,
        prompt: hasPrompt ? prompt : undefined,
        prompt2: vector ? prompt2 : undefined,
        query: capability === 'image-processing' && imageOp === 'detect' ? query : undefined,
        speechLanguage: multilingual ? speechLanguage : undefined,
        srcLang,
        useLora,
        voice,
      };
      const payload = vector ? vectorInput(vectorMode, input) : input;
      const started = await chats.begin({
        input: payload,
        mode: modes ? activeMode : undefined,
        model: modelLabel(session.model.label, session.model.dtype),
      }, {
        modeLabel: modes?.find(([id]) => id === activeMode)?.[1],
      });
      try {
        const result = transcript
          ? { text: transcript }
          : await session.run(payload, {
              directAnswer: capability === 'text-generation' && examples.some(item => item.input.prompt === payload.prompt),
              onText: text => setLiveText(text),
              onTiming: setLiveTiming,
            });
        await started.finish({ output: result });
        if (started.isNew) {
          let title = started.title;
          const fromContent = draftChatTitle({
            capabilityLabel: current?.label ?? capability,
            lyrics: payload.lyrics,
            modeLabel: modes?.find(([id]) => id === activeMode)?.[1],
            outputText: result.text,
            prompt: payload.prompt,
            prompt2: payload.prompt2,
            query: payload.query,
          });
          if (fromContent)
            title = fromContent;
          if (!result.stoppedForRepetition && canRefineChatTitle(session.model)) {
            try {
              const generated = await session.run({
                maxNewTokens: TITLE_GENERATION_MAX_NEW_TOKENS,
                prompt: titlePrompt(title, en),
              });
              title = sanitizeGeneratedTitle(generated.text ?? '', title);
            }
            catch {
              // Keep the local title if the loaded language model cannot name the chat.
            }
          }
          await chats.retitle(started.id, title);
        }
        if (audio) {
          setAudioUrl('');
          setAudioName('');
        }
        if (capability === 'text-generation')
          setPrompt(existing => (existing === input.prompt ? '' : existing));
      }
      catch (caught) {
        await started.finish({ error: caught instanceof Error ? caught.message : String(caught) });
      }
      setShowResult(!audio);
      setLiveText('');
      setLiveTiming(undefined);
      setStatus('');
    }
    catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
    finally {
      setBusy(false);
    }
  }

  function startRecording(live: boolean) {
    document.querySelectorAll<HTMLAudioElement>('main audio').forEach(player => player.pause());
    setError('');
    const transcribe = session?.transcribeSegment;
    void mic.start((blob, transcript) => {
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      setAudioName(`${tr('录音')}.wav`);
      setShowResult(false);
      if (transcript && sessionRef.current === session)
        void run({ audioUrl: url, srcLang }, transcript);
    }, live && transcribe ? samples => transcribe(samples, srcLang) : undefined);
  }

  function setImage(index: number, url: string) {
    (index ? setImageUrl2 : setImageUrl)(url);
    setClick(undefined);
    setShowResult(false);
  }

  function attach(files: FileList, index = twoImages && imageUrl && !imageUrl2 ? 1 : 0) {
    const accepted = Array.from(files).filter(file => file.type.startsWith(audio ? 'audio/' : 'image/'));
    const first = accepted[0];
    if (!first || running || recording)
      return;
    if (audio) {
      cancelMic();
      setRecognitionLanguage('auto');
      setAudioUrl(URL.createObjectURL(first));
      setAudioName(first.name);
      setShowResult(false);
      return;
    }
    if (twoImages && accepted.length > 1)
      index = 0;
    accepted.slice(0, twoImages ? 2 - index : 1).forEach((file, i) => setImage(index + i, URL.createObjectURL(file)));
  }

  function chooseFile(index?: number) {
    targetRef.current = index;
    attachmentRef.current?.click();
  }

  function selectMode(mode: ImageOpMode | VectorMode) {
    if (busy || mode === activeMode)
      return;
    if (mode === 'text' || mode === 'image' || mode === 'image-text') {
      setVectorMode(mode);
    }
    else {
      setImageOp(mode);
      void disposeCurrent();
    }
    setShowResult(false);
    setClick(undefined);
    setError('');
    setStatus('');
  }

  function tryExample({ input, label }: Example) {
    if (audio && input.audioUrl) {
      cancelMic();
      setRecognitionLanguage(input.srcLang ?? 'auto');
      setAudioUrl(input.audioUrl);
      setAudioName(`${tr(label)}.mp3`);
    }
    const userImage = capability === 'vision' && imageUrl.startsWith('blob:');
    const sample = userImage ? { ...input, imageUrl } : input;
    if (hasPrompt && !audio)
      setPrompt(sample.prompt ?? '');
    if (vector && vectorMode === 'text')
      setPrompt2(sample.prompt2 ?? '');
    if (needsImage)
      setImage(0, sample.imageUrl ?? '');
    if (twoImages)
      setImage(1, sample.imageUrl2 ?? '');
    if (sample.speechLanguage && sample.speechLanguage !== 'zh')
      setSpeechLanguage(sample.speechLanguage);
    if (sample.query)
      setQuery(sample.query);
    setError('');
    setShowResult(false);
    if (window.matchMedia('(pointer: fine)').matches)
      editorRef.current?.focus();
  }

  const suggestions = examples.length > 0 && (
    <PresetRow
      busy={busy || Boolean(recording)}
      compact={hasHistory || Boolean(showPreview)}
      items={examples}
      showPhotos={capability !== 'vision' || !imageUrl.startsWith('blob:')}
      onPick={tryExample}
    />
  );

  const modelPicker = (
    <ModelPicker
      busy={busy || Boolean(recording)}
      cacheById={cacheById}
      canLoad={canLoad}
      capabilityLabel={tr(current?.label)}
      error={error}
      fileInputRef={fileInputRef}
      gpuMessage={!gpu?.ok ? tr(gpu?.reason ?? '正在检查 WebGPU…') : ''}
      loadingId={loadingId}
      loadingIds={loadingIds}
      downloadIds={loadingIds.filter(id => loadJobsRef.current.get(id)?.kind === 'hub')}
      removingIds={removingIds}
      onStop={model => void stopDownload(model).then(() => refreshCache())}
      models={models}
      pendingHighEnd={pendingHighEnd}
      persistDir={persistDir}
      progress={progress}
      progressById={progressById}
      selectedId={loraChanged ? undefined : selectedModel?.id}
      onKeepCurrent={keepCurrentModel}
      selectedLabel={selectedModel ? modelLabel(tr(selectedModel.label), selectedModel.dtype) : tr('选择模型')}
      open={pickerOpen}
      onConfirmHub={model => requestHub(model, true)}
      onDelete={model => void removeDownloaded(model)}
      onOpenChange={(open) => {
        setPickerOpen(open);
        if (open)
          void refreshCache(models);
        if (!open)
          setPendingHighEnd(null);
      }}
      onPickDirectory={() => void pickDirectory()}
      onPickHub={requestHub}
      onWebkitDirectory={files => void onWebkitDirectory(files)}
      setPendingHighEnd={setPendingHighEnd}
    />
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="flex min-h-15 shrink-0 items-center gap-1 px-1 border-b border-border/60 md:min-h-16 md:px-7">
        <button type="button" aria-label={tr('切换能力')} className="grid size-10 shrink-0 place-items-center md:hidden" onClick={onOpenMenu}>
          <Menu size={21} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-xs text-muted-foreground md:hidden max-[359px]:hidden">{tr('浏览器中的 AI 实验室')}</h1>
          <h2 className="truncate font-semibold max-[359px]:text-sm md:text-lg">{tr(current?.label)}</h2>
        </div>
        <div className="ml-auto flex shrink-0 items-center md:gap-1">
          <ChatMenu
            activeId={chats.chat?.id}
            disabled={running || Boolean(recording) || chats.opening}
            onNew={newChat}
            onOpenChat={onNavigate}
          />
          <button
            type="button"
            aria-label={en ? '切换为中文' : 'Switch to English'}
            title={en ? '中文' : 'English'}
            className="grid size-10 place-items-center rounded-full text-sm font-medium hover:bg-primary/10"
            onClick={() => {
              const next = en ? 'zh' : 'en';
              void i18n.changeLanguage(next);
              try {
                localStorage.setItem('locale', next);
              }
              catch {
                // The language can still be changed for this page in private browsing.
              }
            }}
          >
            {en ? '中' : 'EN'}
          </button>
          {gpu?.ok && (
            <span className="mx-2 hidden items-center gap-2 text-xs text-muted-foreground xl:flex">
              <Cpu size={15} />
              WebGPU
            </span>
          )}
          <button type="button" aria-label={theme === 'dark' ? tr('切换浅色') : tr('切换深色')} className="grid size-11 place-items-center rounded-full hover:bg-primary/10" onClick={() => changeTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <a href={repository} target="_blank" rel="noopener noreferrer"
            className="grid size-10 place-items-center rounded-full hover:bg-primary/10 focus-visible:outline-2"
            aria-label={en ? 'View source on GitHub (opens in new tab)' : '在 GitHub 查看源码（新标签页）'}
            title={en ? 'View source on GitHub' : '在 GitHub 查看源码'}>
            <CodeXml aria-hidden="true" size={20} />
          </a>
        </div>
      </header>
      {modes && (
        <div role="group" aria-label={`${tr(current?.label)} ${tr('模式')}`} className="flex shrink-0 flex-wrap justify-evenly border-b border-border/60 px-1 md:justify-start md:gap-7 md:px-7">
          {modes.map(([id, label]) => (
            <button
              key={id}
              type="button"
              disabled={busy || loading}
              aria-pressed={activeMode === id}
              onClick={() => selectMode(id)}
              className="min-h-11 border-b-2 border-transparent px-1 text-sm text-muted-foreground hover:text-foreground aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-foreground"
            >
              {tr(label)}
            </button>
          ))}
        </div>
      )}
      <MessageScrollerProvider
        key={recording ? 'recording' : chats.chat?.id ?? 'empty'}
        autoScroll={hasHistory}
        defaultScrollPosition={hasHistory ? 'end' : 'start'}
      >
        <MessageScroller className="flex-1 [container-type:size]">
          <MessageScrollerViewport aria-label={tr('推理结果')} className="px-4 sm:px-6">
            <MessageScrollerContent className="mx-auto max-w-3xl">
              {chats.opening && <Marker className="m-auto w-fit">{tr('正在读取会话…')}</Marker>}
              {hasHistory && (
                <Transcript liveText={liveText} liveTiming={liveTiming} running={running} turns={chats.turns} />
              )}
              {!recording && !chats.opening && !hasHistory && !showPreview && (
                <div className="my-auto flex w-full shrink-0 flex-col gap-3 py-3 sm:gap-7 sm:py-6 [@container(height<24rem)]:gap-2 [@container(height<24rem)]:py-2">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
                      {translating ? tr('中文翻译成英文') : modes ? tr(modeQuestion(activeMode)) : tr(questions[capability])}
                    </h3>
                    <Signal capability={capability} running={running} />
                  </div>
                  {!running && suggestions}
                  {audio && (
                    <a className="w-fit text-xs text-muted-foreground underline" target="_blank" rel="noreferrer" href={creditsUrl}>
                      Google FLEURS · CC BY 4.0
                    </a>
                  )}
                </div>
              )}
              {showPreview && (
                <div className="m-auto flex w-full max-w-3xl flex-col items-center gap-3 py-4">
                  {audio
                    ? <AudioPlayer key={audioUrl} name={audioName} src={audioUrl} />
                    : (
                        <div className="flex w-full items-center justify-center gap-3">
                          {images.map((src, i) => src && (
                            <div key={src} className="relative min-w-0">
                              <img
                                alt={segment ? tr('点选分割') : `${tr('输入图片')} ${i + 1}`}
                                className={cn('max-h-[min(40dvh,60cqh)] w-auto rounded-xl', segment && 'cursor-crosshair')}
                                onClick={(event) => {
                                  if (!segment)
                                    return;
                                  const { naturalHeight, naturalWidth } = event.currentTarget;
                                  const rect = event.currentTarget.getBoundingClientRect();
                                  const x = Math.round((event.clientX - rect.left) * naturalWidth / rect.width);
                                  const y = Math.round((event.clientY - rect.top) * naturalHeight / rect.height);
                                  setClick({ x, y });
                                }}
                                src={src}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                  {suggestions}
                  {segment && <button type="button" className="text-sm" onClick={() => setClick(undefined)}>{click ? `${tr('已选中')} (${click.x}, ${click.y}) · ${tr('恢复中心点')}` : tr('点击图片选择分割点，默认使用中心点')}</button>}
                </div>
              )}
              {recording && <AsrMonitor recording={recording} />}
              {!recording && hasHistory && !showPreview && (
                <div className="mx-auto grid w-full max-w-3xl shrink-0 grid-cols-1 gap-5 pb-6">
                  {suggestions}
                  {segment && imageUrl && (
                    <button type="button" className="justify-self-start text-sm underline" onClick={() => setShowResult(false)}>
                      {tr('重新选择分割点')}
                    </button>
                  )}
                </div>
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          {hasHistory && (
            <MessageScrollerButton aria-label={tr('滚动到底部')} className="left-1/2 rounded-full border bg-card shadow-sm">
              <ArrowDown />
            </MessageScrollerButton>
          )}
        </MessageScroller>
      </MessageScrollerProvider>

      <div className="mx-auto flex max-h-[64dvh] w-full max-w-[52rem] shrink-0 flex-col px-4 pb-3 md:px-8 md:pb-5">
        {chats.warning && <p role="alert" className="mb-2 text-sm">{tr(chats.warning)}</p>}
        {!gpu?.ok && <p role="status" className="mb-3 text-center text-sm">{gpu ? tr(gpu.reason) + tr('请使用支持 WebGPU 的浏览器运行模型。') : tr('正在检查 WebGPU…')}</p>}
        {(error || (!loadingId && status)) && (
          <div
            role="status"
            className={cn('mb-3 grid max-h-24 gap-2 overflow-auto text-sm wrap-anywhere', pickerOpen && error && 'invisible')}
          >
            {diagnostic(error || status)}
          </div>
        )}
        <form
          aria-label={tr('输入')}
          className="flex min-h-0 flex-col rounded-2xl border border-border bg-card shadow-md shadow-foreground/5 transition-colors focus-within:border-primary/70"
          onSubmit={(event) => {
            event.preventDefault();
            if (!disabled)
              void run();
          }}
          onDragOver={(event) => {
            if (needsImage || audio)
              event.preventDefault();
          }}
          onDrop={(event) => {
            if (!needsImage && !audio)
              return;
            event.preventDefault();
            attach(event.dataTransfer.files);
          }}
          onPaste={(event) => {
            if ((needsImage || audio) && event.clipboardData.files.length) {
              event.preventDefault();
              attach(event.clipboardData.files);
            }
          }}
          onKeyDown={(event) => {
            if (event.target instanceof HTMLTextAreaElement && event.key === 'Enter'
              && !event.shiftKey && !event.nativeEvent.isComposing && !disabled
              && (capability !== 'music' || event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              event.currentTarget.requestSubmit();
            }
          }}
        >
          {needsModel && !recording && (
            <div role="alert" className="shrink-0 rounded-t-2xl border-b border-primary/10 bg-primary/7">
              <button
                type="button"
                className="group flex min-h-11 w-full items-center gap-2 px-4 text-sm font-medium hover:text-primary"
                onClick={() => setPickerOpen(true)}
              >
                <Box size={16} className="text-primary" />
                {loadingId ? tr('正在加载模型…') : tr('请先选择模型')}
                <ChevronRight size={16} className="ml-auto transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          )}
          {(needsImage || audio) && (
            <input
              ref={attachmentRef}
              type="file"
              className="hidden"
              accept={audio ? 'audio/*' : 'image/*'}
              multiple={twoImages}
              disabled={busy || Boolean(recording)}
              onChange={(event) => {
                if (event.target.files)
                  attach(event.target.files, targetRef.current);
                event.target.value = '';
              }}
            />
          )}
          {audio
            ? (
                <AsrInput
                  audioName={audioName}
                  busy={busy}
                  canStream={Boolean(session?.transcribeSegment && !loading && !chats.opening)}
                  canTranscribe={!disabled}
                  instruction={hasPrompt && (
                    <InputGroupTextarea
                      ref={editorRef}
                      className={fieldClass}
                      rows={2}
                      aria-label={tr('识别指令')}
                      placeholder={tr('可选：输入识别指令…')}
                      value={prompt}
                      onChange={event => setPrompt(event.target.value)}
                    />
                  )}
                  language={recognitionLanguage}
                  mic={mic}
                  modelPicker={modelPicker}
                  ready={ready}
                  supportsLive={Boolean(session?.transcribeSegment)}
                  whisper={Boolean(whisper)}
                  onChoose={() => chooseFile()}
                  onLanguage={setRecognitionLanguage}
                  onRecord={startRecording}
                  onRemove={() => {
                    setAudioUrl('');
                    cancelMic();
                    setAudioName('');
                    setRecognitionLanguage('auto');
                    setShowResult(false);
                  }}
                />
              )
            : (
                <InputGroup className="min-h-0 border-0">
                  <div className={cn('grid min-h-0 grid-cols-1 gap-3 overflow-auto px-5 pt-4', vector && vectorMode === 'text' && 'sm:grid-cols-2 sm:gap-5')}>
                    {needsImage && (
                      <div className="flex flex-wrap items-center gap-3 empty:hidden">
                        {vector && images.map((src, index) => !src && (
                          <button
                            key={index === 0 ? 'first' : 'second'}
                            type="button"
                            className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm hover:border-primary"
                            onClick={() => chooseFile(index)}
                          >
                            <ImagePlus size={17} />
                            {matching ? tr('添加图片') : index === 0 ? tr('添加图片 A') : tr('添加图片 B')}
                          </button>
                        ))}
                        {images.map((src, index) => src && (
                          <Attachment orientation="vertical" key={src} className={cn('mt-1 mr-1 w-fit border-border', vector && index === 0 && 'order-first')}>
                            <img alt={`${tr('输入图片')} ${index + 1}`} className="size-14 rounded-xl object-cover" src={src} />
                            <AttachmentTrigger aria-label={`${tr('更换文件')} ${index + 1}`} onClick={() => chooseFile(index)} />
                            <AttachmentAction
                              type="button"
                              aria-label={`${tr('移除图片')} ${index + 1}`}
                              className="absolute -top-2 -right-2 z-20 grid size-6 place-items-center rounded-full border border-border bg-card"
                              onClick={() => {
                                if (index === 0 && twoImages && imageUrl2)
                                  setImage(0, imageUrl2);
                                else
                                  setImage(index, '');
                                if (index === 0 && twoImages)
                                  setImage(1, '');
                              }}
                            >
                              <X size={14} />
                            </AttachmentAction>
                          </Attachment>
                        ))}
                        {!vector && !imageUrl && !hasPrompt && <button type="button" onClick={() => chooseFile()} className="py-1 text-left text-muted-foreground">{tr('添加图片，或将图片拖到这里')}</button>}
                        {(capability === 'image-edit' || capability === 'image-upscale') && !imageUrl && (
                          <button className="text-sm hover:underline" type="button" onClick={() => setImage(0, makeSampleImage(capability === 'image-edit' ? 'Picture 1' : tr('示例图')))}>{tr('填入示例图')}</button>
                        )}
                        {capability === 'image-edit' && imageUrl2 && <span className="text-xs text-muted-foreground">{tr('在提示词中用 Picture 1、Picture 2 指代图片')}</span>}
                        {!vector && twoImages && imageUrl && !imageUrl2 && <button className="text-sm hover:underline" type="button" onClick={() => chooseFile(1)}>{tr('添加第二张图')}</button>}
                      </div>
                    )}
                    {capability === 'image-processing' && imageOp === 'detect' && selectedModel?.detectMode !== 'fixed' && (
                      <label className="flex items-center gap-3 text-sm text-muted-foreground">
                        {tr('要查找的物体')}
                        <input className="min-w-0 flex-1 py-1 text-base text-foreground outline-none" value={query} onChange={event => setQuery(event.target.value)} />
                      </label>
                    )}
                    {speech && (
                      <div className={cn('grid gap-x-3 gap-y-1.5', multilingual && 'grid-cols-2')}>
                        <SpeechSelect
                          icon={AudioLines}
                          label={tr('音色')}
                          placeholder={tr('请先选择模型')}
                          options={selectedModel?.voices?.map(voice => ({
                            label: tr(voice.label),
                            value: voice.id,
                          })) ?? []}
                          value={voiceId}
                          onChange={setVoiceId}
                        />
                        {languageNames && (
                          <SpeechSelect
                            icon={Languages}
                            label={tr('朗读语言')}
                            options={SUPERTONIC_LANGUAGES.map(code => ({
                              label: languageNames.of(code) ?? code,
                              value: code,
                            }))}
                            value={speechLanguage}
                            onChange={(language) => {
                              setSpeechLanguage(language);
                              if (!customSpeech)
                                setPrompt(languageSamples[language]);
                            }}
                          />
                        )}
                        {selectedModel && (
                          <p className="col-span-full text-xs leading-5 text-muted-foreground">
                            {multilingual
                              ? tr('支持 31 种语言，不含中文。切换语言会更新示例，不会翻译自定义文本。')
                              : selectedModel.id === 'kokoro-zh'
                                ? tr('支持中文和英文，请选择对应语种的音色。')
                                : tr('仅支持英文。')}
                            {customSpeech && (
                              <button
                                type="button"
                                className="ms-1 text-primary underline underline-offset-2"
                                onClick={() => setPrompt(languageSamples[speechLanguage])}
                              >
                                {tr('填入当前语言示例')}
                              </button>
                            )}
                          </p>
                        )}
                      </div>
                    )}
                    {hasPrompt && (
                      <label className="grid gap-1">
                        <span className={speech || capability === 'music' || capability === 'vector' ? 'text-xs text-muted-foreground' : 'sr-only'}>
                          {speech ? tr('朗读文本') : capability === 'music' ? tr('音乐风格') : matching ? tr('图片描述') : vector ? tr('文本 A') : tr('提示词')}
                        </span>
                        <InputGroupTextarea
                          ref={editorRef}
                          dir={speech ? 'auto' : undefined}
                          className={fieldClass}
                          rows={2}
                          placeholder={speech ? tr('输入要朗读的文字…') : translating ? tr('输入要翻译成英文的中文原文…') : matching ? tr('输入图片描述…') : vector ? tr('输入第一段文字…') : capability === 'vision' ? tr('想了解这张图片的哪些细节？') : tr('输入你的问题或指令…')}
                          value={prompt}
                          onChange={event => setPrompt(event.target.value)}
                        />
                      </label>
                    )}
                    {capability === 'vector' && vectorMode === 'text' && (
                      <label className="grid gap-1 border-t border-border/60 pt-3 text-xs text-muted-foreground sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
                        {tr('文本 B')}
                        <InputGroupTextarea
                          rows={2}
                          className={fieldClass}
                          onChange={event => setPrompt2(event.target.value)}
                          placeholder={tr('输入第二段文字…')}
                          value={prompt2}
                        />
                      </label>
                    )}
                    {capability === 'music' && (
                      <label className="grid gap-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                        {tr('歌词')}
                        <InputGroupTextarea
                          className={fieldClass}
                          rows={2}
                          onChange={event => setCustomLyrics(event.target.value)}
                          value={lyrics}
                        />
                      </label>
                    )}
                    {capability === 'video' && (
                      <label className="flex items-center gap-2 text-sm">
                        <input checked={useLora} onChange={event => setUseLora(event.target.checked)} type="checkbox" />
                        {tr('使用 CausVid 少步 LoRA')}
                      </label>
                    )}

                  </div>
                  <InputGroupAddon align="block-end" className="shrink-0 gap-2 px-3 py-3 text-foreground">
                    {needsImage && (
                      <InputGroupButton size="icon-sm" aria-label={tr('添加图片')} onClick={() => chooseFile()} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-primary/10">
                        <Plus className="size-5!" />
                      </InputGroupButton>
                    )}
                    {modelPicker}
                    <InputGroupButton
                      type={running ? 'button' : 'submit'}
                      size="icon-sm"
                      variant="default"
                      aria-label={running ? tr('中断') : tr('开始推理')}
                      title={running ? tr('中断') : !ready ? tr('请先选择并加载模型') : missingFile ? tr('请先添加附件') : missingText ? tr('请填入比较内容') : missingPrompt ? tr(speech ? '请输入朗读文本' : '请输入提示词') : tr('开始推理')}
                      disabled={running ? false : disabled}
                      className="ml-auto grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-colors disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                      onClick={running ? () => session?.interrupt?.() : undefined}
                    >
                      {running
                        ? <Square size={16} fill="currentColor" />
                        : loading && !ready
                          ? <LoaderCircle size={20} className="motion-safe:animate-spin" />
                          : <ArrowUp size={22} />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              )}
        </form>
        <p className="mt-3 flex shrink-0 items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <LockKeyhole size={13} />
          {tr('模型在浏览器本地运行，输入内容不上传')}
        </p>
      </div>
    </main>
  );
}

// Each medium has its own contour silhouette.
function Signal({ capability, running }: { capability: CapabilitySlug; running: boolean }) {
  const sound = ['music', 'tts', 'asr'].includes(capability);
  const text = ['text-generation', 'vector'].includes(capability);
  return (
    <svg aria-hidden="true" viewBox="0 0 320 100" className={cn('w-1/4 max-w-72 shrink-0 text-primary sm:w-1/3', running && 'motion-safe:animate-pulse')}>
      <defs>
        <linearGradient id="ink">
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".28" stopColor="currentColor" />
          <stop offset=".72" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {sound
        ? Array.from({ length: 79 }, (_, i) => {
            const height = 3 + 39 * (1 - Math.abs(i - 39) / 40) * Math.abs(Math.cos(i * 0.36) * Math.sin(i * 1.7));
            return <path key={i} d={`M${4 + i * 4} ${50 - height}v${height * 2}`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity={0.1 + height / 46} />;
          })
        : (
            <g fill="none" stroke="url(#ink)" strokeWidth="1.3" strokeLinecap="round">
              {!text && <circle cx="186" cy="30" r="19" fill="currentColor" fillOpacity=".28" stroke="none" />}
              {Array.from({ length: 26 }, (_, i) => (
                <path
                  key={i}
                  strokeDasharray={i % 3 ? '1 3' : undefined}
                  opacity={0.35 + i / 44}
                  d={text
                    ? `M1 ${56 + i} C72 ${92 - i * 2.6} 84 ${-52 + i * 6} 160 ${49 + i} S246 ${12 + i * 4} 319 ${66 - i * 0.6}`
                    : `M1 ${68 + i} L68 ${50 + i} 92 ${61 + i} 136 ${16 + i * 2.6} 184 ${64 + i} 218 ${36 + i * 1.8} 319 ${78 + i * 0.5}`}
                />
              ))}
            </g>
          )}
    </svg>
  );
}

function useMediaUrls(first: string, second: string, audio: string, captionImage: string) {
  const previousRef = useRef<string[]>([]);
  useEffect(() => {
    // Removing the first image promotes the second one without invalidating its URL.
    const current = [first, second, audio, captionImage].filter(url => url.startsWith('blob:'));
    for (const url of previousRef.current) {
      if (!current.includes(url))
        URL.revokeObjectURL(url);
    }
    previousRef.current = current;
  }, [first, second, audio, captionImage]);

  useEffect(() => () => {
    previousRef.current.forEach(url => URL.revokeObjectURL(url));
  }, []);
}

function makeSampleImage(label: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx)
    return '';
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(128, 118, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 210);
  return canvas.toDataURL('image/png');
}

function PresetRow({ busy, compact, items, onPick, showPhotos }: {
  busy: boolean;
  compact: boolean;
  items: readonly Example[];
  onPick: (item: Example) => void;
  showPhotos: boolean;
}) {
  const { tr } = useLabLanguage();
  const gallery = !compact && showPhotos && Boolean(items[0]?.input.imageUrl);
  return (
    <div className="w-full">
      {!compact && <p className="mb-2 text-xs text-muted-foreground">{tr('点击示例填入内容')}</p>}
      <div className={cn(
        'grid',
        compact && 'flex flex-wrap justify-center gap-2',
        !compact && !gallery && 'grid-cols-1 gap-x-8 sm:grid-cols-2 [@container(height<21rem)]:grid-cols-2 [@container(height<21rem)]:gap-x-3',
        gallery && 'grid-cols-3 gap-2 sm:gap-4',
      )}
      >
        {items.map((item) => {
          const Icon = presetIcons[item.id] ?? AudioLines;
          const description = item.description;
          return (
            <Button
              variant="ghost"
              key={item.id}
              type="button"
              disabled={busy}
              className={cn(
                'group h-auto min-w-0 justify-start text-left transition-colors hover:bg-primary/5 hover:text-foreground',
                compact && 'min-h-10 gap-1 rounded-full border border-border px-2 text-xs sm:px-3',
                gallery && 'flex-col items-stretch gap-2 p-0 pb-2',
                !compact && !gallery && 'min-h-13 gap-3 rounded-none border-t border-border px-1 py-1 sm:min-h-19',
              )}
              onClick={() => onPick(item)}
            >
              {showPhotos && item.input.imageUrl
                ? (
                    <span className={cn('flex overflow-hidden', gallery ? 'aspect-[4/3] rounded-xl [@container(height<24rem)]:aspect-[2/1]' : 'size-6 rounded-full')}>
                      {[item.input.imageUrl, item.input.imageUrl2].map(src => src && (
                        <img key={src} src={src} alt="" className="min-w-0 flex-1 object-cover motion-safe:transition-transform group-hover:scale-105" />
                      ))}
                    </span>
                  )
                : <Icon className="shrink-0 text-primary" />}
              <span className={cn('min-w-0', gallery && 'text-center text-xs whitespace-normal sm:text-sm')}>
                <span className="block font-semibold">{tr(item.label)}</span>
                {!compact && !gallery && (
                  <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground sm:text-sm [@container(height<21rem)]:hidden">
                    {description ? tr(description) : item.input.prompt}
                  </span>
                )}
              </span>
              {!compact && !gallery && (
                <ArrowDownLeft className="ml-auto text-muted-foreground transition-colors group-hover:text-primary" />
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
