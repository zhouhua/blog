import type { ReactNode } from 'react';
import type { useMicrophone } from './_useMicrophone';
import { cn } from './utils';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { AudioLines, FileAudio2, FileText, Languages, LoaderCircle, Mic, RefreshCw, Square, Upload, X } from 'lucide-react';
import { useLabLanguage } from './_language';
import { audioTime, envelopePath } from './_waveform';

interface AsrInputProps {
  audioName: string;
  busy: boolean;
  canTranscribe: boolean;
  canStream: boolean;
  instruction: ReactNode;
  language: string;
  mic: ReturnType<typeof useMicrophone>;
  modelPicker: ReactNode;
  onChoose: () => void;
  onLanguage: (language: string) => void;
  onRecord: (live: boolean) => void;
  onRemove: () => void;
  ready: boolean;
  supportsLive: boolean;
  whisper: boolean;
}

export default function AsrInput({
  audioName,
  busy,
  canStream,
  canTranscribe,
  instruction,
  language,
  mic,
  modelPicker,
  onChoose,
  onLanguage,
  onRecord,
  onRemove,
  ready,
  supportsLive,
  whisper,
}: AsrInputProps) {
  const { tr } = useLabLanguage();
  const { cancel, error, recording, stop } = mic;
  const finishing = recording?.phase === 'finishing';
  const liveHint = supportsLive
    ? tr('约每 3 秒更新')
    : ready ? tr('此模型支持录完后识别。') : tr('加载 Whisper 或 Moonshine 后可边录边转。');

  return (
    <div className="@container min-h-0 overflow-y-auto">
      {recording
        ? (
            <div className="flex items-center gap-2 p-3 @lg:gap-4 @lg:p-4">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
                <span className="inline-flex items-center gap-2">
                  <span className="size-2 rounded-full bg-destructive motion-safe:animate-pulse" />
                  {recording.live ? tr('边录边转') : tr('正在录音')}
                </span>
                <span className="font-mono text-base tabular-nums">{audioTime(recording.seconds)}</span>
              </span>
              <Button type="button" variant="ghost" className="h-11 rounded-xl px-3" onClick={cancel}>
                {tr('取消')}
              </Button>
              {recording.phase !== 'requesting' && (
                <Button
                  type="button"
                  className="h-11 rounded-xl bg-foreground px-4 text-bg hover:bg-foreground/90"
                  disabled={finishing}
                  onClick={stop}
                >
                  {finishing ? <LoaderCircle className="motion-safe:animate-spin" /> : <Square fill="currentColor" />}
                  {recording.live ? tr('停止并保存') : tr('停止录音')}
                </Button>
              )}
            </div>
          )
        : (
            <>
              {audioName
                ? (
                    <div className="flex items-center gap-2 px-3 py-3 @lg:px-5">
                      <FileAudio2 className="size-5 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={audioName}>{audioName}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label={tr('更换文件')}
                        title={tr('更换文件')}
                        disabled={busy}
                        onClick={onChoose}
                        className="h-10 rounded-lg px-3 text-muted-foreground"
                      >
                        <RefreshCw />
                        <span className="hidden @lg:inline">{tr('更换文件')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={tr('移除音频')}
                        title={tr('移除音频')}
                        disabled={busy}
                        onClick={onRemove}
                        className="rounded-lg text-muted-foreground"
                      >
                        <X />
                      </Button>
                    </div>
                  )
                : (
                    <div className="grid grid-cols-3 gap-1.5 p-2.5 @lg:gap-3 @lg:p-4">
                      {[
                        {
                          action: () => onRecord(false),
                          hint: tr('录完先试听'),
                          icon: Mic,
                          label: tr('录音'),
                        },
                        {
                          action: () => onRecord(true),
                          disabled: !canStream,
                          hint: liveHint,
                          icon: AudioLines,
                          label: tr('边录边转'),
                        },
                        {
                          action: onChoose,
                          hint: tr('或拖放到这里'),
                          icon: Upload,
                          label: tr('上传音频'),
                        },
                      ].map(({ action, disabled, hint, icon: Icon, label }) => (
                        <Button
                          key={label}
                          type="button"
                          variant="ghost"
                          className={cn(
                            'h-auto min-h-20 min-w-0 flex-col gap-2 rounded-xl px-1 py-3 text-xs whitespace-normal transition-colors @lg:flex-row @lg:justify-start @lg:gap-3 @lg:px-4 @lg:text-left @lg:text-sm',
                            Icon === Upload
                              ? 'border border-dashed border-primary/45 hover:border-primary hover:bg-primary/5'
                              : 'bg-primary/7 hover:bg-primary/14',
                          )}
                          aria-label={label}
                          title={hint}
                          disabled={busy || disabled}
                          onClick={action}
                        >
                          <Icon className="size-6! text-primary" strokeWidth={1.7} />
                          <span className="grid gap-1">
                            <span className="font-semibold">{label}</span>
                            <span className="hidden text-xs font-normal text-muted-foreground @lg:block">
                              {disabled ? tr('暂不可用') : hint}
                            </span>
                          </span>
                        </Button>
                      ))}
                    </div>
                  )}
              {!audioName && !supportsLive && (
                <p className="px-4 pb-3 text-xs text-muted-foreground">{liveHint}</p>
              )}
              {instruction && <div className="px-4 pb-3">{instruction}</div>}
              <div className="flex flex-wrap items-center gap-2 border-t border-border/70 p-3 @lg:px-4">
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2 @lg:justify-start">
                  {modelPicker}
                  {whisper && (
                    <Select value={language} onValueChange={onLanguage} disabled={busy}>
                      <SelectTrigger
                        aria-label={tr('识别语言')}
                        className="w-auto shrink-0 gap-2 rounded-xl border-border bg-bg px-3"
                      >
                        <Languages className="size-4 text-muted-foreground" />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-border">
                        <SelectItem value="auto">{tr('自动检测')}</SelectItem>
                        <SelectItem value="zh">{tr('中文')}</SelectItem>
                        <SelectItem value="en">{tr('英语')}</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
                {audioName && (
                  <Button
                    type="submit"
                    className="h-11 w-full rounded-xl bg-foreground text-bg hover:bg-foreground/90 @lg:w-auto"
                    disabled={!canTranscribe}
                  >
                    {busy ? <LoaderCircle className="motion-safe:animate-spin" /> : <FileText />}
                    {busy ? tr('正在转写…') : tr('开始转写')}
                  </Button>
                )}
              </div>
            </>
          )}
      {error && <p role="alert" className="px-4 pb-3 text-sm">{tr(error)}</p>}
    </div>
  );
}

export function AsrMonitor({ recording }: { recording: NonNullable<AsrInputProps['mic']['recording']> }) {
  const { tr } = useLabLanguage();
  const { levels, live, phase, text } = recording;
  const peak = Math.max(0.12, ...levels);
  return (
    <div className="my-auto grid w-full gap-5 py-6">
      <svg
        aria-hidden="true"
        className="h-20 w-full text-primary"
        viewBox={`0 0 ${levels.length} 64`}
        preserveAspectRatio="none"
      >
        <path d={`M0 32H${levels.length}`} stroke="currentColor" vectorEffect="non-scaling-stroke" opacity=".5" />
        <path d={envelopePath(levels, levels, peak)} fill="currentColor" />
      </svg>
      {live && text && <p role="log" className="leading-7 wrap-anywhere whitespace-pre-wrap">{text}</p>}
      <p role="status" className="text-center text-sm text-muted-foreground">
        {phase === 'requesting'
          ? tr('等待麦克风授权…')
          : phase === 'finishing'
            ? tr('正在整理转写…')
            : live ? tr('边录边转约每 3 秒更新，停止后保存录音和文字。') : tr('停止后可以试听，再决定是否转写。')}
      </p>
    </div>
  );
}
