import { projectsHref } from '../host/config';
import type { LucideIcon } from 'lucide-react';
import type { CapabilitySlug } from './_catalog';
import { cn } from './utils';
import {
  ArrowLeft,
  AudioLines,
  Brush,
  ImagePlus,
  Maximize,
  MessagesSquare,
  Mic,
  Music2,
  ScanEye,
  ScanLine,
  Video,
  Waypoints,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { CAPABILITIES, capabilityHref } from './_catalog';
import { useLabLanguage } from './_language';
import { isUnmodifiedLeftClick } from './_logic';

const groups = [
  ['文本', ['text-generation', 'vector']],
  ['图像与视频', ['text-to-image', 'image-edit', 'image-upscale', 'vision', 'image-processing', 'video']],
  ['音频', ['music', 'asr', 'tts']],
] as const;

const icons = {
  'asr': Mic,
  'image-edit': Brush,
  'image-processing': ScanLine,
  'image-upscale': Maximize,
  'music': Music2,
  'text-generation': MessagesSquare,
  'text-to-image': ImagePlus,
  'tts': AudioLines,
  'vector': Waypoints,
  'video': Video,
  'vision': ScanEye,
} satisfies Record<CapabilitySlug, LucideIcon>;

function LabMark() {
  const id = useId();
  return (
    <svg viewBox="0 0 128 108" fill="none" className="pointer-events-none absolute right-1 top-1/2 h-[92%] -translate-y-1/2 text-primary" aria-hidden="true">
      <defs>
        <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".85" fill="currentColor" opacity=".38" />
        </pattern>
      </defs>
      <path d="M16 46 59 9h69v80L68 101 8 76Z" fill={`url(#${id})`} />
      <ellipse cx="66" cy="89" rx="32" ry="5" fill="currentColor" opacity=".15" />
      <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="64" cy="59" rx="52" ry="16" transform="rotate(-24 64 59)" strokeWidth="1" opacity=".65" />
        <g transform="rotate(10 65 55)">
          <path d="M56 24v20L36 75q-6 11 7 11h44q13 0 7-11L74 44V24Z" fill="var(--card)" />
          <path d="M50 57q7-5 15 0t15 0l11 19q4 7-5 7H44q-9 0-5-7Z" stroke="none" fill="currentColor" />
          <path d="M40 76q8-9 19-6t26-5l6 11q4 7-5 7H44q-9 0-4-7Z" stroke="none" fill="var(--foreground)" opacity=".22" />
          <path d="M60 28v17L45 71" strokeWidth="3.5" opacity=".22" />
          <rect x="52" y="20" width="26" height="6" rx="3" fill="var(--card)" />
          <path d="M73 47h3M74 52h5" />
          <g fill="var(--card)" stroke="none">
            <circle cx="54" cy="74" r="2.4" />
            <circle cx="63" cy="65" r="1.6" />
            <circle cx="79" cy="74" r="1.3" />
          </g>
          <circle cx="66" cy="48" r="2.5" />
        </g>
        <path d="M17 80q4 9 30 3t57-25" stroke="var(--sidebar)" strokeWidth="3.5" />
        <path d="M17 80q4 9 30 3t57-25" strokeWidth="1" />
        <circle cx="70" cy="81" r="3" fill="var(--chart-2)" stroke="var(--sidebar)" />
        <circle cx="80" cy="11" r="3.2" fill="var(--card)" />
        <circle cx="67" cy="14" r="1" fill="currentColor" />
      </g>
      <path d="M32 23q0 11 10 11-10 0-10 11 0-11-10-11 10 0 10-11M105 66q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7" fill="currentColor" />
    </svg>
  );
}

function ActiveMark({ group }: { group: typeof groups[number][0] }) {
  return (
    <svg className="ml-auto w-10 shrink-0 text-primary" viewBox="0 0 44 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
      {group === '音频' && (
        <path d="M2 10v4m4-6v8m4-10v12m4-9v6m4-11v16m4-18v20m4-14v8m4-12v16m4-13v10m4-7v4m4-6v8" strokeWidth="2" />
      )}
      {group === '图像与视频' && (
        <>
          <circle cx="28" cy="6" r="4" fill="currentColor" fillOpacity=".25" stroke="none" />
          <path d="m1 16 8-5 5 2 6-10 8 12 6-6 9 8m-42 2 8-5 5 2 6-9 8 11 6-6 9 8M3 21l6-4 5 2 6-8 8 10 6-6 7 6" />
        </>
      )}
      {group === '文本' && [0, 1, 2, 3, 4, 5].map(i => (
        <path key={i} d={`M1 14Q12 ${i * 4 - 8} 22 12T43 10`} opacity={1 - i * 0.11} />
      ))}
    </svg>
  );
}

export default function Sidebar({ capability, mobile = false, onNavigate }: {
  capability: CapabilitySlug;
  mobile?: boolean;
  onNavigate: (slug: CapabilitySlug) => void;
}) {
  const { tr } = useLabLanguage();
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav)
      return;
    // The drawer only gets a measurable height once the dialog opens.
    const observer = new ResizeObserver(() => {
      if (nav.clientHeight && nav.scrollHeight > nav.clientHeight)
        nav.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [capability]);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="relative flex h-28 shrink-0 items-center overflow-hidden bg-linear-to-br from-primary/10 to-sidebar px-6 [@media(max-height:800px)]:h-21">
        <h1 className="relative z-10 text-2xl font-semibold tracking-tight">
          <span className="mb-0.5 block text-sm font-medium tracking-wide text-muted-foreground">{tr('浏览器中的')}</span>
          {tr('AI 实验室')}
        </h1>
        <div className={cn('absolute inset-0', mobile && 'right-10')}>
          <LabMark />
        </div>
        {mobile && (
          <form method="dialog" className="absolute top-2 right-1">
            <button aria-label={tr('关闭')} type="submit" className="grid size-11 place-items-center rounded-full hover:bg-primary/10">
              <X size={18} />
            </button>
          </form>
        )}
      </div>
      <nav ref={navRef} aria-label={tr('能力')} className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain px-3.5 py-5 [@media(max-height:900px)]:gap-5 [@media(max-height:900px)]:py-3">
        {groups.map(([title, slugs]) => (
          <div key={title} className="flex shrink-0 flex-col gap-2 [@media(max-height:900px)]:gap-1.5">
            <h2 className="mx-3 mb-1 flex items-center gap-3 text-xs font-medium tracking-wider text-muted-foreground">
              {tr(title)}
              <span className="h-px flex-1 bg-sidebar-border/80" />
            </h2>
            {slugs.map((slug) => {
              const Icon = icons[slug];
              const active = slug === capability;
              return (
                <a
                  key={slug}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group flex min-h-11 scroll-my-2 items-center gap-3.5 rounded-xl px-3 text-[0.9375rem] transition-colors',
                    !mobile && '[@media(max-height:740px)]:min-h-10',
                    'focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2',
                    active
                      ? 'bg-card font-semibold shadow-xs ring-1 ring-sidebar-border dark:bg-primary/15 dark:ring-primary/25'
                      : 'hover:bg-primary/10',
                  )}
                  href={capabilityHref(slug)}
                  onClick={(event) => {
                    if (!isUnmodifiedLeftClick(event))
                      return;
                    event.preventDefault();
                    onNavigate(slug);
                  }}
                >
                  <Icon
                    aria-hidden="true"
                    className={active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}
                    size={19}
                    strokeWidth={active ? 2 : 1.7}
                  />
                  {tr(CAPABILITIES.find(item => item.slug === slug)?.label)}
                  {active && <ActiveMark group={title} />}
                </a>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="mx-5 border-t border-sidebar-border py-2">
        <p className="px-1.5 pb-1 text-xs leading-5 text-muted-foreground">
          {tr('所有模型都在这台电脑的浏览器里运行')}
        </p>
        {projectsHref && <a href={projectsHref} className="group flex min-h-11 items-center gap-3 px-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={18} className="motion-safe:transition-transform motion-safe:group-hover:-translate-x-1" />
          {tr('返回项目')}
        </a>}
      </div>
    </div>
  );
}
