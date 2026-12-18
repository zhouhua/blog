import chrome from '@assets/image/chrome-logo.png';
import {
  Accessibility,
  BatteryFull,
  Bell,
  Bluetooth,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Cog,
  Fingerprint,
  Globe,
  Hand,
  Minus,
  Monitor,
  Moon,
  MoveDiagonal,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Video,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { Dock, MenuBar, type View } from './_DesktopChrome';
import styles from './demo.module.css';

const settings = [
  [Wifi, 'Wi-Fi', '#008aff'],
  [Bluetooth, '蓝牙', '#008aff'],
  [Globe, '网络', '#008aff'],
  [BatteryFull, '电池', '#30c759'],
  [Bell, '通知', '#ff3b43'],
  [Volume2, '声音', '#fc335b'],
  [Moon, '专注模式', '#6357cf'],
  [Cog, '通用', '#88898f'],
  [Sun, '外观', '#303136'],
  [Accessibility, '辅助功能', '#177efd'],
  [SlidersHorizontal, '控制中心', '#7c7e83'],
  [Hand, '隐私与安全性', '#217dff'],
  [Monitor, '桌面与程序坞', '#27292d'],
  [Fingerprint, '触控 ID 与密码', '#ed625b'],
] as const;

function AppIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#sky)" />
      <path fill="#72dafa" d="M2 29 16 18 40 44H13Q2 44 2 34Z" />
      <path fill="#4d56bc" d="M2 34 20 24 46 36Q45 46 35 46H13Q2 46 2 34Z" />
      <path fill="white" d="M29 6Q30 15 39 16Q30 17 29 26Q28 17 19 16Q28 15 29 6M13 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
      <path d="M6 41 29 28 46 19V35Q46 46 35 46H13Q8 46 6 41Z" fill="#131857" opacity=".8" />
    </svg>
  );
}

function Sidebar() {
  return (
    <div className={styles.sidebar} aria-hidden="true">
      <div className={styles.search}>
        <Search size={14} />
        搜索
      </div>
      {settings.map(([Icon, label, color]) => (
        <div key={label} className={styles.category} data-current={label === '隐私与安全性'}>
          <span style={{ backgroundColor: color }}><Icon size={14} strokeWidth={2.2} /></span>
          {label}
        </div>
      ))}
    </div>
  );
}

interface WindowControls {
  close: () => void;
  minimize?: () => void;
  zoom?: () => void;
}

function TrafficLights({ close, minimize, zoom }: WindowControls) {
  return (
    <div className={styles.lights}>
      <button aria-label="关闭窗口" onClick={close}><X size={9} /></button>
      <button aria-label="最小化" disabled={!minimize} onClick={minimize}><Minus size={9} /></button>
      <button aria-label="切换窗口大小" disabled={!zoom} onClick={zoom}><MoveDiagonal size={8} /></button>
    </div>
  );
}

interface Point { x: number; y: number }
type Permission = 'added' | 'granted' | 'missing';

function Desktop({ wallpaper }: { wallpaper: string }) {
  const [view, setView] = useState<View>('settings');
  const [permission, setPermission] = useState<Permission>('missing');
  const [guiding, setGuiding] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [cursor, setCursor] = useState<null | Point>(null);
  const [over, setOver] = useState(false);
  const [missed, setMissed] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [chromeEnabled, setChromeEnabled] = useState(true);
  const [meetingEnabled, setMeetingEnabled] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<null | Point>(null);
  const movedRef = useRef(false);
  const granted = permission === 'granted';
  const added = permission !== 'missing';
  const panel = view === 'settings' && guiding && !granted;

  useEffect(() => {
    const observer = new ResizeObserver(() => setOffset({ x: 0, y: 0 }));
    observer.observe(desktopRef.current!);
    return () => observer.disconnect();
  }, []);

  function add() {
    setMissed(false);
    selectView('settings');
    if (!added)
      setPermission('added');
    requestAnimationFrame(() => toggleRef.current?.focus({ preventScroll: true }));
  }

  function inside(x: number, y: number) {
    const box = listRef.current!.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }

  function moveIcon(e: PointerEvent<HTMLButtonElement>) {
    if (!startRef.current || !e.currentTarget.hasPointerCapture(e.pointerId))
      return;
    const { clientX: x, clientY: y } = e;
    if (!movedRef.current && Math.hypot(startRef.current.x - x, startRef.current.y - y) < 4)
      return;
    movedRef.current = true;
    const box = desktopRef.current!.getBoundingClientRect();
    setCursor({ x: x - box.left, y: y - box.top });
    setOver(inside(x, y));
  }

  function cancelDrag() {
    setCursor(null);
    setOver(false);
    startRef.current = null;
  }

  function moveWindow(e: PointerEvent<HTMLDivElement>) {
    if (!startRef.current || !e.currentTarget.hasPointerCapture(e.pointerId))
      return;
    const area = desktopRef.current!.getBoundingClientRect();
    const win = frameRef.current!.getBoundingClientRect();
    const x = e.clientX - startRef.current.x - offset.x;
    const y = e.clientY - startRef.current.y - offset.y;
    const dx = Math.min(area.right - win.right - 6, Math.max(area.left + 6 - win.left, x));
    const dy = Math.min(area.bottom - win.bottom - 76, Math.max(area.top + 32 - win.top, y));
    setOffset({ x: offset.x + dx, y: offset.y + dy });
  }

  function selectView(next: View) {
    if (next !== 'app')
      setHidden(false);
    setView(next);
  }

  function backToApp() {
    selectView('app');
    setMissed(false);
    cancelDrag();
  }

  function resizeWindow() {
    setOffset({ x: 0, y: 0 });
    setZoomed(!zoomed);
  }

  function hint() {
    if (view === 'choose')
      return '选择星图，返回权限列表。';
    if (view === 'finder')
      return '从访达拖动星图到上方的屏幕录制列表。';
    if (granted)
      return '已检测到屏幕录制权限，浮条已关闭。';
    if (view === 'app')
      return '点击「去授权」打开系统设置。';
    if (added)
      return '已添加星图，请打开右侧开关。';
    if (!guiding)
      return '引导已关闭，可点「＋」添加应用。';
    return missed ? '请拖到上方的「屏幕录制与系统音频」列表。' : '拖动浮条里的星图，或点按图标添加。';
  }

  const appTile = (
    <button
      className={view === 'finder' ? styles.file : styles.tile}
      title="星图"
      aria-label="拖动或点击添加星图"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary)
          return;
        movedRef.current = false;
        startRef.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={moveIcon}
      onPointerUp={(e) => {
        if (!startRef.current || !movedRef.current)
          return;
        if (inside(e.clientX, e.clientY))
          add();
        else setMissed(true);
        cancelDrag();
      }}
      onLostPointerCapture={cancelDrag}
      onClick={(e) => {
        if (!movedRef.current || e.detail === 0)
          add();
      }}
    >
      <AppIcon />
      <span>
        星图
        {view === 'finder' ? '.app' : <small>拖到列表</small>}
      </span>
    </button>
  );

  return (
    <>
      <div ref={desktopRef} className={styles.desktop} data-host={view === 'app'} style={{ backgroundImage: `url(${wallpaper})` }}>
        <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
          <linearGradient id="sky" x2=".4" y2="1">
            <stop stopColor="#25195b" />
            <stop offset=".52" stopColor="#6952d9" />
            <stop offset="1" stopColor="#ffadd8" />
          </linearGradient>
        </svg>
        <MenuBar view={view} />
        {!(view === 'app' && hidden) && (
          <div ref={frameRef} className={styles.frame} data-zoomed={zoomed} style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}>
            <div
              className={styles.settings}
              ref={(el) => {
                if (el)
                  el.inert = view === 'choose' || view === 'app';
              }}
            >
              <Sidebar />
              <div className={styles.main}>
                <div
                  className={styles.heading}
                  onDoubleClick={resizeWindow}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || !e.isPrimary)
                      return;
                    startRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={moveWindow}
                  onLostPointerCapture={cancelDrag}
                >
                  <span>
                    <ChevronLeft size={17} />
                    <ChevronRight size={17} />
                  </span>
                  屏幕与系统音频录制
                </div>
                <TrafficLights
                  close={() => {
                    setGuiding(false);
                    setHidden(true);
                    backToApp();
                  }}
                  minimize={() => {
                    setHidden(true);
                    backToApp();
                  }}
                  zoom={resizeWindow}
                />
                <strong>屏幕录制与系统音频</strong>
                <p>即使正在使用其他应用程序，也允许下面的应用程序录制屏幕内容和音频。</p>
                <div className={styles.list} ref={listRef} data-over={over}>
                  <div className={styles.row}>
                    <img src={chrome.src} alt="" width="22" height="22" draggable={false} />
                    Google Chrome
                    <button
                      role="switch"
                      aria-label="Google Chrome 屏幕录制"
                      aria-checked={chromeEnabled}
                      onClick={() => setChromeEnabled(!chromeEnabled)}
                    />
                  </div>
                  <div className={styles.row}>
                    <span className={styles.video}><Video size={15} fill="white" /></span>
                    视频会议
                    <button
                      role="switch"
                      aria-label="视频会议屏幕录制"
                      aria-checked={meetingEnabled}
                      onClick={() => setMeetingEnabled(!meetingEnabled)}
                    />
                  </div>
                  {added && (
                    <div className={styles.row} data-new={!granted}>
                      <AppIcon />
                      星图
                      <button
                        ref={toggleRef}
                        role="switch"
                        aria-label="允许星图录制屏幕"
                        aria-checked={granted}
                        onClick={() => {
                          setPermission(granted ? 'added' : 'granted');
                          setGuiding(false);
                        }}
                      />
                    </div>
                  )}
                  <div className={styles.tools}>
                    <button aria-label="添加应用" onClick={() => selectView('choose')}><Plus size={15} /></button>
                    <button aria-label="移除星图" disabled={!added} onClick={() => setPermission('missing')}><Minus size={15} /></button>
                  </div>
                </div>
                <strong>仅系统音频录制</strong>
                <p>允许下面的应用程序访问和录制系统音频。</p>
                <div className={styles.empty} aria-hidden="true">
                  无项目
                  <div className={styles.tools}>
                    <Plus size={14} />
                    <Minus size={14} />
                  </div>
                </div>
                <CircleHelp className={styles.help} size={18} />
              </div>
            </div>
            {panel && (
              <div className={styles.panel}>
                {appTile}
                <div>
                  <strong>开启屏幕录制权限</strong>
                  <p>将左侧图标拖入列表，打开对应开关。</p>
                  <button onClick={() => selectView('finder')}>在访达中显示应用</button>
                </div>
                <button className={styles.close} aria-label="关闭引导" onClick={() => setGuiding(false)}><X size={11} /></button>
              </div>
            )}
          </div>
        )}
        {view === 'app' && (
          <>
            {!hidden && <button className={styles.switchBack} aria-label="返回系统设置" onClick={() => selectView('settings')} />}
            <div className={styles.host}>
              <AppIcon />
              <strong>星图</strong>
              <div>
                屏幕录制权限
                <small>{granted ? '已授权' : '待授权'}</small>
                <button onClick={() => {
                  setGuiding(!granted);
                  selectView('settings');
                }}
                >
                  {granted ? '管理权限' : '去授权'}
                </button>
              </div>
            </div>

          </>
        )}
        {view === 'finder' && (
          <div className={styles.browser}>
            <TrafficLights close={() => selectView('settings')} />
            <strong>应用程序</strong>
            {appTile}
          </div>
        )}
        {view === 'choose' && (
          <div className={styles.scrim}>
            <div className={styles.finder}>
              <TrafficLights close={() => selectView('settings')} />
              <strong>应用程序</strong>
              <button onClick={add}>
                <AppIcon />
                <span>星图.app</span>
              </button>
              <div>
                <button onClick={() => selectView('settings')}>取消</button>
                <button onClick={add}>打开</button>
              </div>
            </div>
          </div>
        )}
        {view !== 'choose' && (
          <Dock
            view={view}
            icon={<AppIcon />}
            select={(target) => {
              if (target === 'app')
                backToApp();
              else selectView(target);
            }}
          />
        )}
        {cursor && (
          <div className={styles.drag} style={{ left: cursor.x, top: cursor.y }}>
            <AppIcon />
            {over && <Plus size={15} />}
          </div>
        )}
        {granted && view === 'settings' && (
          <button className={styles.notice} onClick={backToApp}>
            <Check size={16} />
            星图已获授权 · 返回应用
          </button>
        )}
      </div>
      <div className={styles.caption}>
        <span role="status">{hint()}</span>
        {view !== 'app' && <button onClick={backToApp}>返回应用</button>}
      </div>
    </>
  );
}

export default function Demo({ wallpaper }: { wallpaper: string }) {
  const [round, setRound] = useState(0);
  return (
    <section className={styles.demo} aria-label="macOS 屏幕录制授权模拟">
      <div className={styles.caption}>
        <span>网页模拟 · 不会更改系统权限</span>
        <a href="#usage">接入指南 ↓</a>
        <button onClick={() => setRound(round + 1)}>
          <RotateCcw size={14} />
          重新演示
        </button>
      </div>
      <Desktop key={round} wallpaper={wallpaper} />
    </section>
  );
}
