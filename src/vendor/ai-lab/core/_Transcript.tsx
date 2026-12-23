import type { Turn } from './_chats';
import type { ReplyTiming } from './_logic';
import type { RunOutput } from './_runtime';
import { Attachment } from './ui/attachment';
import { Bubble, BubbleContent } from './ui/bubble';
import { Marker, MarkerContent } from './ui/marker';
import { Message, MessageContent, MessageFooter, MessageGroup, MessageHeader } from './ui/message';
import { MessageScrollerItem } from './ui/message-scroller';
import { Cpu } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLabLanguage } from './_language';
import { formatReplyTiming } from './_logic';
import { imageModes, vectorModes } from './_modes';
import ReplyMarkdown from './_ReplyMarkdown';

export default function Transcript({ liveText, liveTiming, running, turns }: {
  liveText?: string | undefined;
  liveTiming?: ReplyTiming | undefined;
  running?: boolean | undefined;
  turns: Turn[];
}) {
  const { diagnostic, en, tr } = useLabLanguage();
  const date = new Intl.DateTimeFormat(en ? 'en' : 'zh', { dateStyle: 'short', timeStyle: 'short' });
  return (
    <>
      {turns.map(({ created, error, id, input, mode, model, output }, index) => {
        const label = [...imageModes, ...vectorModes].find(([key]) => key === mode)?.[1];
        const text = [input.prompt, input.prompt2, input.lyrics, input.query].filter(Boolean).join('\n');
        const pending = !output && !error;
        const live = pending && Boolean(running) && index === turns.length - 1;
        const timing = live ? liveTiming : output?.timing;
        const streamed = live ? liveText : undefined;
        const reply = streamed || (mode === 'segment' ? diagnostic(output?.text ?? '') : output?.text);
        return (
          <MessageScrollerItem key={id} messageId={id} className="pt-5">
            <MessageGroup className="gap-6">
              <Message align="end">
                <Bubble variant="muted" className="max-w-[90%] sm:max-w-[80%]">
                  <BubbleContent className="grid min-w-0 grid-cols-1 gap-2 rounded-2xl rounded-br-sm bg-primary/10! px-5 py-3 text-base">
                    {(input.imageUrl || input.imageUrl2) && (
                      <div className="flex gap-2">
                        {[input.imageUrl, input.imageUrl2].map((src, i) => src && (
                          <Attachment key={i === 0 ? 'first' : 'second'} className="min-w-0 shrink overflow-hidden border-border">
                            <img alt={`${tr('输入图片')} ${i + 1}`} className="max-h-40 object-contain" src={src} />
                          </Attachment>
                        ))}
                      </div>
                    )}
                    {input.audioUrl && (
                      <Attachment className="max-w-full rounded-full border-0">
                        <audio controls preload="none" className="max-w-full" src={input.audioUrl} />
                      </Attachment>
                    )}
                    {text && <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>}
                  </BubbleContent>
                </Bubble>
              </Message>
              <Message>
                <MessageContent>
                  <MessageHeader className="flex-wrap gap-x-3">
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Cpu className="size-4 text-primary" />
                      {tr(model)}
                    </span>
                    {label && <span>{tr(label)}</span>}
                    <time dateTime={new Date(created).toISOString()}>{date.format(created)}</time>
                  </MessageHeader>
                  {live && (
                    <Marker role="status">
                      <MarkerContent className="lab-shimmer">{tr('正在生成')}</MarkerContent>
                    </Marker>
                  )}
                  {error && <Marker className="wrap-anywhere">{diagnostic(error)}</Marker>}
                  {pending && !live && <Marker>{diagnostic('上次运行中断')}</Marker>}
                  {(streamed || output) && (
                    <Bubble variant="ghost" className="w-full">
                      <BubbleContent className="grid w-full grid-cols-1 gap-3 text-base leading-7">
                        {reply && <ReplyMarkdown text={reply} />}
                        {typeof output?.score === 'number' && (
                          <p className="text-lg font-medium tabular-nums">
                            {tr('相似度')}
                            {' '}
                            {output.score.toFixed(4)}
                          </p>
                        )}
                        {output?.boxes && input.imageUrl && (
                          <DetectionPreview boxes={output.boxes} src={input.imageUrl} />
                        )}
                        {output?.imageUrl && (
                          <Attachment className="min-w-0 justify-self-center overflow-hidden border-border">
                            <img alt={tr('结果')} className="max-h-[60dvh] object-contain" src={output.imageUrl} />
                          </Attachment>
                        )}
                        {output?.audioUrl && (
                          <Attachment className="w-full rounded-full border-0">
                            <audio className="w-full" preload="none" controls src={output.audioUrl} />
                          </Attachment>
                        )}
                        {output?.videoUrl && (
                          <Attachment className="w-full overflow-hidden border-border">
                            <video className="max-h-[480px] w-full" preload="metadata" controls src={output.videoUrl} />
                          </Attachment>
                        )}
                        {output?.extra && <p className="text-sm text-muted-foreground">{output.extra}</p>}
                      </BubbleContent>
                    </Bubble>
                  )}
                  {output?.stoppedForRepetition && (
                    <Marker role="status">{tr('检测到重复内容，已自动停止生成。')}</Marker>
                  )}
                  {timing && <MessageFooter className="mt-1 w-fit border-t border-border pt-2 tabular-nums">{formatReplyTiming(timing, en)}</MessageFooter>}
                </MessageContent>
              </Message>
            </MessageGroup>
          </MessageScrollerItem>
        );
      })}
    </>
  );
}

function DetectionPreview({
  boxes,
  src,
}: {
  boxes: NonNullable<RunOutput['boxes']>;
  src: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas)
      return;
    const image = new Image();
    image.onload = () => {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx)
        return;
      ctx.drawImage(image, 0, 0);
      ctx.lineWidth = Math.max(2, Math.round(image.naturalWidth / 240));
      ctx.font = `${Math.max(14, Math.round(image.naturalWidth / 40))}px sans-serif`;
      for (const box of boxes) {
        ctx.strokeStyle = '#f59e0b';
        ctx.strokeRect(box.xmin, box.ymin, box.xmax - box.xmin, box.ymax - box.ymin);
        ctx.fillStyle = '#f59e0b';
        ctx.fillText(`${box.label} ${(box.score * 100).toFixed(0)}%`, box.xmin, Math.max(16, box.ymin - 4));
      }
    };
    image.src = src;
  }, [boxes, src]);

  return <canvas ref={canvasRef} className="max-h-[60dvh] max-w-full justify-self-center rounded-md object-contain" />;
}
