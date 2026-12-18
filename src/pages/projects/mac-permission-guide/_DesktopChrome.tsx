import chrome from '@assets/image/chrome-logo.png';
import { BatteryFull, Mail, Music2, Search, Trash2, Wifi } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import css from './chrome.module.css';

export type View = 'app' | 'choose' | 'finder' | 'settings';

const date = new Intl.DateTimeFormat('zh-CN', { day: 'numeric', month: 'long', weekday: 'short' });
const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', hour12: false, minute: '2-digit' });

export function MenuBar({ view }: { view: View }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(clock);
  }, []);

  return (
    <div aria-hidden="true" className={css.menu}>
      <svg width="15" height="18" viewBox="0 0 20 24" fill="currentColor">
        <path d="M10 6Q10 1.5 15 .5Q15 5 10 6M10 7.5C6 6 4 6 2 9C-1 13 3 23 6 23Q10 21.5 14 23Q17 23 19 17Q13 14 18 9Q15 5 10 7.5" />
      </svg>
      <strong>{view === 'app' ? '星图' : view === 'finder' ? '访达' : '系统设置'}</strong>
      <span>文件</span>
      <span>编辑</span>
      <span>显示</span>
      <span>窗口</span>
      <span>帮助</span>
      <BatteryFull size={22} />
      <Wifi size={16} strokeWidth={2.6} />
      <Search size={15} strokeWidth={2.6} />
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path fillRule="evenodd" d="M4 1h8a3 3 0 0 1 0 6H4a3 3 0 0 1 0-6M4 2a2 2 0 1 0 .01 0M4 9h8a3 3 0 0 1 0 6H4a3 3 0 0 1 0-6M12 10a2 2 0 1 0 .01 0" />
      </svg>
      <time>
        <span>
          {date.format(now)}
          {' '}
        </span>
        {time.format(now)}
      </time>
    </div>
  );
}

interface DockProps {
  view: View;
  icon: ReactNode;
  select: (target: View) => void;
}

export function Dock({ icon, select, view }: DockProps) {
  return (
    <div className={css.dock} aria-label="程序坞" role="group">
      <button aria-label="访达" aria-pressed={view === 'finder'} onClick={() => select('finder')}>
        <svg viewBox="0 0 40 40" className={css.face} aria-hidden="true">
          <path d="M24 0Q17 9 16 22H22Q21 32 24 40H40V0" fill="#edf7ff" />
          <path d="M10 10v4M30 10v4M6 25Q19 36 34 25" stroke="#172039" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        </svg>
      </button>
      <span className={css.compass} aria-hidden="true" />
      <span className={css.mail} aria-hidden="true"><Mail size="80%" strokeWidth={1.6} /></span>
      <span className={css.photos} aria-hidden="true">
        {['#ffb400', '#fb6437', '#ed166c', '#8e4cd6', '#0084ef', '#00bba5', '#74cb30', '#ffd427'].map((color, i) => (
          <i key={color} style={{ background: color, transform: `rotate(${45 * i}deg)` }} />
        ))}
      </span>
      <span className={css.calendar} aria-hidden="true">
        <small>
          周
          {'日一二三四五六'[new Date().getDay()]}
        </small>
        {new Date().getDate()}
      </span>
      <span className={css.notes} aria-hidden="true" />
      <span className={css.music} aria-hidden="true"><Music2 size="68%" fill="white" /></span>
      <span className={css.chrome} aria-hidden="true"><img src={chrome.src} alt="" draggable={false} /></span>
      <button aria-label="系统设置" aria-pressed={view === 'settings'} onClick={() => select('settings')}>
        <span className={css.gear} aria-hidden="true" />
      </button>
      <button aria-label="星图" aria-pressed={view === 'app'} onClick={() => select('app')}>{icon}</button>
      <i aria-hidden="true" />
      <Trash2 aria-hidden="true" color="#fff" fill="#ffffff85" strokeWidth={1.2} />
    </div>
  );
}
