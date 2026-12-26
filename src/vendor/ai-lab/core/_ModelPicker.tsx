import type { Ref } from 'react';
import type { ModelCacheInfo } from './_cache';
import type { CatalogModel } from './_catalog';
import type { LoadProgress } from './_runtime';
import { cn } from './utils';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Box, Check, ChevronDown, Download, FolderOpen, HardDrive, X } from 'lucide-react';
import { RETIRED_TEXT_MODELS } from './_catalog';
import DeletePopover from './_DeletePopover';
import { useLabLanguage } from './_language';
import { canStartHubDownload, formatBytes, modelLabel } from './_logic';

export default function ModelPicker({
  busy,
  cacheById,
  canLoad,
  capabilityLabel,
  downloadIds,
  error,
  fileInputRef,
  gpuMessage,
  loadingId,
  loadingIds,
  models,
  onConfirmHub,
  onDelete,
  onKeepCurrent,
  onOpenChange,
  onPickDirectory,
  onPickHub,
  onStop,
  onWebkitDirectory,
  open,
  pendingHighEnd,
  persistDir,
  progress,
  progressById,
  removingIds,
  selectedId,
  selectedLabel,
  setPendingHighEnd,
}: {
  busy: boolean;
  cacheById: Record<string, ModelCacheInfo>;
  canLoad: boolean;
  capabilityLabel: string;
  downloadIds: string[];
  error: string;
  fileInputRef: Ref<HTMLInputElement>;
  gpuMessage: string;
  loadingId: string | undefined;
  loadingIds: string[];
  models: CatalogModel[];
  onConfirmHub: (model: CatalogModel) => void;
  onDelete: (model: CatalogModel) => void;
  onKeepCurrent: () => void;
  onOpenChange: (open: boolean) => void;
  onPickDirectory: () => void;
  onPickHub: (model: CatalogModel) => void;
  onWebkitDirectory: (files: FileList | null) => void;
  onStop: (model: CatalogModel) => void;
  open: boolean;
  removingIds: string[];
  pendingHighEnd: CatalogModel | null;
  persistDir: boolean;
  progress: LoadProgress | null;
  progressById: Record<string, LoadProgress | null>;
  selectedId: string | undefined;
  selectedLabel: string;
  setPendingHighEnd: (model: CatalogModel | null) => void;
}) {
  const { diagnostic, tr } = useLabLanguage();
  const reducedMotion = useReducedMotion();
  const retired = RETIRED_TEXT_MODELS.filter(model => cacheById[model.id] && cacheById[model.id]?.state !== 'none');
  const loading = models.find(model => model.id === loadingId);
  const downloadDone = progress?.ratio != null && progress.ratio >= 1;
  const loadingHint = downloadDone
    ? tr('正在加载模型…')
    : progress?.ratio != null
      ? `${Math.round(progress.ratio * 100)}%`
      : '';
  const trigger = loading
    ? `${modelLabel(tr(loading.label), loading.dtype)}${loadingHint ? ` · ${loadingHint}` : ''}`
    : selectedLabel;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button type="button" className="flex h-10 min-w-0 items-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-medium hover:bg-primary/10 data-[state=open]:bg-primary/10">
          <Box size={17} className="shrink-0" />
          <span className="truncate">{trigger}</span>
          <ChevronDown size={15} className="shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={tr('选择模型')}
        align="start"
        side="top"
        sideOffset={8}
        collisionPadding={12}
        onClick={event => event.stopPropagation()}
        className="flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[min(24rem,92vw)] flex-col overflow-hidden rounded-2xl border-border p-0 text-foreground shadow-lg"
      >
        <div className="flex shrink-0 items-center justify-between pr-2 pl-5 pt-1">
          <h3 className="text-sm font-semibold">
            {capabilityLabel}
            {' '}
            ·
            {' '}
            {models.length}
            {' '}
            {tr('个模型')}
          </h3>
          <button
            aria-label={tr('关闭')}
            type="button"
            className="grid size-11 place-items-center"
            onClick={() => {
              onOpenChange(false);
              setPendingHighEnd(null);
            }}
          >
            <X size={17} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto">
          <div className="grid gap-3 px-4 py-2 text-sm">
            <Button disabled={!canLoad} className="min-h-11" type="button" variant="outline" onClick={onPickDirectory}>
              <FolderOpen />
              {tr('选择本地模型目录')}
            </Button>
            <input
              ref={fileInputRef}
              className="hidden"
              multiple
              onChange={event => onWebkitDirectory(event.target.files)}
              type="file"
              // @ts-expect-error webkitdirectory is the Safari/Firefox directory picker
              webkitdirectory=""
            />
            <p className="text-xs leading-5 text-muted-foreground">
              {tr('只读取目录授权，不把权重复制进浏览器缓存。')}
              {persistDir ? ` ${tr('Chrome / Edge 会记住该目录。')}` : ` ${tr('当前浏览器每次都要重新选择。')}`}
            </p>
            {error && <p className="wrap-anywhere">{diagnostic(error)}</p>}
            {gpuMessage && <p>{gpuMessage}</p>}
            <p className="border-t border-border pt-3 font-medium">{tr('在线模型 · 选择后下载并加载')}</p>
          </div>
          <div className="px-2 pb-4">
            {models.map((model) => {
              const cache = cacheById[model.id];
              const active = model.id === selectedId;
              const downloading = loadingIds.includes(model.id);
              const stoppingAvailable = downloadIds.includes(model.id);
              const removing = removingIds.includes(model.id);
              const currentLoad = downloading && model.id === loadingId;
              const rowProgress = progressById[model.id] ?? (downloading && model.id === loadingId ? progress : null);
              const rowDone = rowProgress?.ratio != null && rowProgress.ratio >= 1;
              return (
                <div
                  key={model.id}
                  className={cn(
                    'rounded-md',
                    active || downloading ? 'bg-primary/10' : 'hover:bg-primary/10',
                  )}
                >
                  <div className="flex items-center gap-1">
                    <button
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left"
                      aria-pressed={active || currentLoad}
                      disabled={removing || (!canLoad && !active && !currentLoad)}
                      onClick={() => {
                        if (active)
                          onKeepCurrent();
                        else if (currentLoad)
                          onOpenChange(false);
                        else
                          onPickHub(model);
                      }}
                      type="button"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {modelLabel(tr(model.label), model.dtype)}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {active && `${tr('已加载')} · `}
                          {model.task === 'translation' && `${tr('中文翻译成英文')} · `}
                          {downloading
                            ? (
                                <>
                                  {rowDone
                                    ? tr('正在加载模型…')
                                    : rowProgress?.ratio != null
                                      ? `${Math.round(rowProgress.ratio * 100)}%`
                                      : tr('正在准备下载…')}
                                  {rowProgress?.loaded != null && (rowProgress.total || model.approxBytes)
                                    ? ` · ${formatBytes(rowProgress.loaded)} / ${formatBytes(rowProgress.total || model.approxBytes)}`
                                    : ''}
                                </>
                              )
                            : (
                                <>
                                  {tr('约')}
                                  {' '}
                                  {formatBytes(model.approxBytes)}
                                  {model.tier === 'high' ? ` · ${tr('对电脑性能要求较高')}` : ''}
                                  {cache?.state === 'cached' ? ` · ${tr('已下载')} ${formatBytes(cache.bytes)}` : ''}
                                  {cache?.state === 'partial' ? ` · ${tr('未下完')} ${formatBytes(cache.bytes)}` : ''}
                                </>
                              )}
                        </span>
                      </span>
                      {downloading
                        ? <DownloadRing ratio={rowProgress?.ratio ?? null} />
                        : active
                          ? <Check size={17} />
                          : cache?.state === 'cached'
                            ? <HardDrive size={17} className="shrink-0 text-muted-foreground" />
                            : <Download size={17} className="shrink-0" />}
                    </button>
                    {stoppingAvailable && (
                      <button
                        type="button"
                        className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-foreground"
                        aria-label={`${tr('停止下载')} ${model.label}`}
                        title={tr('停止下载，保留已下载的文件')}
                        onClick={() => onStop(model)}
                      >
                        <X size={17} />
                      </button>
                    )}
                    <AnimatePresence initial={false}>
                      {(stoppingAvailable || (cache && cache.state !== 'none')) && (
                        <motion.div
                          key="delete"
                          className="shrink-0 overflow-hidden"
                          exit={{ opacity: 0, pointerEvents: 'none', width: 0 }}
                          transition={{ duration: reducedMotion ? 0 : 0.19, ease: 'easeOut' }}
                        >
                          <DeletePopover
                            label={tr(stoppingAvailable ? '停止并删除下载' : '删除已下载的模型')}
                            name={modelLabel(tr(model.label), model.dtype)}
                            description={tr(stoppingAvailable ? '停止下载并删除此模型已下载的文件？' : '删除后，下次使用需要重新下载。')}
                            disabled={removing || (busy && active)}
                            onDelete={() => onDelete(model)}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
            {retired.length > 0 && (
              <details className="mt-2 border-t border-border px-3 pt-3 text-sm">
                <summary className="cursor-pointer text-muted-foreground">{tr('清理已下架模型的缓存')}</summary>
                {retired.map(model => (
                  <div key={model.id} className="flex items-center justify-between">
                    <span>{model.label}</span>
                    <DeletePopover
                      label={tr('删除已下载的模型')}
                      name={model.label}
                      description={tr('仅删除本地模型文件，保留历史会话。')}
                      disabled={busy}
                      onDelete={() => onDelete(model)}
                    />
                  </div>
                ))}
              </details>
            )}
          </div>
        </div>
        {pendingHighEnd && (
          <div role="alert" className="max-h-full shrink-0 overflow-y-auto border-t border-border bg-card p-4">
            <p className="text-sm">
              {modelLabel(tr(pendingHighEnd.label), pendingHighEnd.dtype)}
              {' '}
              {tr('约')}
              {' '}
              {formatBytes(pendingHighEnd.approxBytes)}
              {tr('，对电脑性能要求较高。确认后仍可能因内存不足失败。')}
            </p>
            <div className="mt-2 flex gap-2">
              <Button
                className="h-11 bg-foreground text-bg hover:bg-foreground/90"
                type="button"
                onClick={() => {
                  const model = pendingHighEnd;
                  setPendingHighEnd(null);
                  if (canStartHubDownload({ confirmedHighEnd: true, model }))
                    onConfirmHub(model);
                }}
              >
                {tr('确认下载')}
              </Button>
              <Button className="h-11" type="button" variant="outline" onClick={() => setPendingHighEnd(null)}>
                {tr('取消')}
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function DownloadRing({ ratio }: { ratio: null | number }) {
  const size = 17;
  const stroke = 2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = ratio == null ? 0.22 : Math.min(1, Math.max(0, ratio));
  return (
    <svg
      aria-hidden="true"
      className={cn('shrink-0 text-foreground', ratio == null && 'motion-safe:animate-spin')}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      width={size}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        fill="none"
        r={radius}
        stroke="currentColor"
        strokeOpacity={0.2}
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        fill="none"
        r={radius}
        stroke="currentColor"
        strokeDasharray={`${circumference * filled} ${circumference}`}
        strokeLinecap="round"
        strokeWidth={stroke}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}
