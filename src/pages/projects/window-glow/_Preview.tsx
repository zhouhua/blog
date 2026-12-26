import type { KeyboardEvent, PointerEvent } from 'react';
import type { ExportSettings } from './_export';
import type { Action, SelectionRect } from './_selection';
import projects from '@content/projects/list';
import { Button } from '@react/ui/button';
import { Camera, ChevronLeft, ChevronRight, Flashlight, Pause, Play, RotateCcw, Search, Shuffle, Wifi } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { WindowGlow } from 'react-window-glow';
import { presets } from './_presets';
import { adjustRect, canvas, handles, initialRect } from './_selection';
import styles from './glow.module.css';

function LockScreen() {
  return (
    <div className={styles.screen} aria-hidden="true">
      <div className={styles.island} />
      <Wifi size={14} />
      <span>12月16日 星期三</span>
      <strong>22:47</strong>
      <svg viewBox="0 0 280 590" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ribbon" x2="1" y2=".2">
            <stop stopColor="#519dff" />
            <stop offset=".48" stopColor="#c5b4ff" />
            <stop offset="1" stopColor="#ff89bc" />
          </linearGradient>
        </defs>
        {Array.from({ length: 100 }, (_, i) => (
          <path
            key={i}
            fill="none"
            stroke="url(#ribbon)"
            strokeWidth=".65"
            opacity=".62"
            d={`M-5 ${245 + i * 2.6} C110 ${235 + i * 3.5} 130 ${570 - i * 3.9} 285 ${445 - i * 2.3}`}
          />
        ))}
      </svg>
      <Flashlight />
      <Camera />
    </div>
  );
}

interface PreviewProps {
  settings: ExportSettings;
  photos: string[];
  onShuffle: () => void;
  onRectChange: (rect: SelectionRect) => void;
}

interface FrameProps {
  palette: ExportSettings['palette']['id'];
  radius: string;
  width: number;
  speed: number;
  glow: number;
}

function ProjectSearch({ frame }: { frame: FrameProps }) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const term = query.trim().toLowerCase();
  const results = projects.filter(item =>
    !item.hidden && `${item.name} ${item.description}`.toLowerCase().includes(term)).slice(0, 4);

  return (
    <div className={styles.projectSearch}>
      <WindowGlow {...frame} glow={focused ? frame.glow : frame.glow * 0.4}>
        <div className={styles.searchBox}>
          <Search size={20} />
          <input
            type="search"
            aria-label="搜索博客项目"
            placeholder="搜索博客项目"
            value={query}
            onChange={event => setQuery(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
        </div>
      </WindowGlow>
      {term && (
        <div className={styles.results}>
          {results.length
            ? results.map(item => (
                <a key={item.link} href={item.link} target="_blank" rel="noreferrer">
                  {item.name}
                  {' '}
                  ↗
                </a>
              ))
            : <span>没有匹配的项目</span>}
        </div>
      )}
    </div>
  );
}

const duration = 25 * 60 * 1000;

function TimerPreview({ frame }: { frame: FrameProps }) {
  const [remaining, setRemaining] = useState(duration);
  const seconds = Math.ceil(remaining / 1000);
  const [end, setEnd] = useState<null | number>(null);
  useEffect(() => {
    if (!end)
      return;
    const tick = window.setInterval(() => {
      const left = Math.max(0, end - Date.now());
      setRemaining(left);
      if (!left)
        setEnd(null);
    }, 250);
    return () => window.clearInterval(tick);
  }, [end]);

  function reset() {
    setEnd(null);
    setRemaining(duration);
  }

  return (
    <WindowGlow {...frame} speed={end ? frame.speed : 0} className={styles.timer}>
      <div className={styles.clock}>
        <span>{end ? '专注中' : !seconds ? '已完成' : remaining === duration ? '专注时间' : '已暂停'}</span>
        <strong>
          {String(Math.floor(seconds / 60)).padStart(2, '0')}
          :
          {String(seconds % 60).padStart(2, '0')}
        </strong>
        <div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={end ? '暂停计时' : '开始计时'}
            onClick={() => {
              if (end) {
                setRemaining(Math.max(0, end - Date.now()));
                setEnd(null);
              }
              else {
                setRemaining(remaining || duration);
                setEnd(Date.now() + (remaining || duration));
              }
            }}
          >
            {end ? <Pause /> : <Play />}
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="重置计时" onClick={reset}><RotateCcw /></Button>
        </div>
      </div>
    </WindowGlow>
  );
}

const titles = ['海上日出', '茶卡盐湖', '逆光奔跑'];

function Gallery({ frame, photos }: { frame: FrameProps; photos: string[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!playing)
      return;
    const id = window.setTimeout(setIndex, 5000, (index + 1) % photos.length);
    return () => window.clearTimeout(id);
  }, [index, photos.length, playing]);

  return (
    <WindowGlow {...frame} speed={playing ? frame.speed : 0} className={styles.photoFrame}>
      <div className={styles.gallery}>
        {photos.map((src, i) => <img key={src} src={src} alt={titles[i]} aria-hidden={index !== i} />)}
        <div className={styles.transport}>
          <span>{titles[index]}</span>
          <Button type="button" variant="ghost" size="icon" aria-label="上一张" onClick={() => setIndex((index + photos.length - 1) % photos.length)}><ChevronLeft /></Button>
          <Button type="button" variant="ghost" size="icon" aria-label={playing ? '暂停轮播' : '开始轮播'} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="下一张" onClick={() => setIndex((index + 1) % photos.length)}><ChevronRight /></Button>
        </div>
      </div>
    </WindowGlow>
  );
}

interface SelectionProps {
  frame: FrameProps;
  src: string;
  rect: SelectionRect;
  onChange: (rect: SelectionRect) => void;
}

function Selection({ frame, onChange, rect, src }: SelectionProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; start: SelectionRect } | null>(null);
  const image = `url("${src}")`;
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;

  function controls(action: Action) {
    return {
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
        const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
        if (!dx && !dy)
          return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        onChange(adjustRect(rect, action, dx * step, dy * step));
      },
      onLostPointerCapture() {
        dragRef.current = null;
      },
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (!event.isPrimary || event.button !== 0)
          return;
        dragRef.current = { start: rect, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const drag = dragRef.current;
        if (!drag || !boxRef.current || !event.currentTarget.hasPointerCapture(event.pointerId))
          return;
        const bounds = boxRef.current.getBoundingClientRect();
        const dx = Math.round((event.clientX - drag.x) * canvas.width / bounds.width);
        const dy = Math.round((event.clientY - drag.y) * canvas.height / bounds.height);
        onChange(adjustRect(drag.start, action, dx, dy));
      },
    };
  }

  return (
    <div className={styles.canvas} style={{ backgroundImage: image }} ref={boxRef}>
      <WindowGlow
        {...frame}
        className={styles.selection}
        style={{
          left: `${rect.left / canvas.width * 100}%`,
          top: `${rect.top / canvas.height * 100}%`,
          width: `${width / canvas.width * 100}%`,
        }}
      >
        <button
          type="button"
          className={styles.move}
          aria-label="拖动选区，或按方向键移动"
          style={{
            aspectRatio: `${width} / ${height}`,
            backgroundImage: image,
            backgroundPosition: `${rect.left / (canvas.width - width || 1) * 100}% ${rect.top / (canvas.height - height || 1) * 100}%`,
            backgroundSize: `${canvas.width / width * 100}% ${canvas.height / height * 100}%`,
          }}
          {...controls('move')}
        />
        {(Object.keys(handles) as (keyof typeof handles)[]).map(corner => (
          <button
            key={corner}
            type="button"
            aria-label={`调整选区${handles[corner]}角`}
            className={styles.handle}
            data-corner={corner}
            {...controls(corner)}
          />
        ))}
      </WindowGlow>
      <span>拖动选区 · 拉动四角缩放</span>
    </div>
  );
}

export function Preview({ onRectChange, onShuffle, photos, settings }: PreviewProps) {
  const { enabled, glow, palette, preset, rect, speed, width } = settings;
  const frame = {
    glow: enabled ? glow : 0,
    palette: palette.id,
    radius: presets[preset].radius,
    speed: enabled ? speed : 0,
    width: enabled ? width : 0,
  };

  switch (preset) {
    case 'button':
      return (
        <WindowGlow {...frame} className={styles.cta}>
          <Button type="button" variant="ghost" onClick={onShuffle}>
            <Shuffle />
            切换配色
          </Button>
        </WindowGlow>
      );
    case 'capture':
      return <Selection frame={frame} src={photos[0]!} rect={rect ?? initialRect} onChange={onRectChange} />;
    case 'gallery':
      return <Gallery frame={frame} photos={photos} />;
    case 'phone':
      return <WindowGlow {...frame} className={styles.phone}><LockScreen /></WindowGlow>;
    case 'search':
      return <ProjectSearch frame={frame} />;
    case 'timer':
      return <TimerPreview frame={frame} />;
  }
}
