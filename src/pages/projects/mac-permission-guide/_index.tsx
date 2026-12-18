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
  Grip,
  Hand,
  MessageSquare,
  Minus,
  Monitor,
  Moon,
  MoveDiagonal,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sun,
  Video,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { AppIcon, OtherPane, Prompt } from './_Consent';
import { Dock, MenuBar, type View } from './_DesktopChrome';
import Integration from './_Integration';
import { type Decision, decisions, type Flow, flows, type Scenario, scenarios, shortcutOnly } from './_scenarios';
import styles from './demo.module.css';
import ui from './scenario.module.css';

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

function Sidebar({ active }: { active: string }) {
  return (
    <div className={styles.sidebar} aria-hidden="true">
      <div className={styles.search}>
        <Search size={14} />
        搜索
      </div>
      {settings.map(([Icon, label, color]) => (
        <div key={label} className={styles.category} data-current={label === active}>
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

const flowIcons = { drag: Grip, manual: Settings2, prompt: MessageSquare };

const paneText: Record<string, string> = {
  Accessibility: '允许下列应用程序使用辅助功能来控制你的电脑。',
  FullDiskAccess: '允许下列应用程序访问这台电脑上的受保护文件。请只为信任的应用开启。',
  InputMonitoring: '即使正在使用其他应用程序，也允许下列应用程序监控键盘和鼠标输入。',
};

function Desktop({ scenario, wallpaper }: { wallpaper: string; scenario: Scenario }) {
  const drag = scenario.flow === 'drag';
  const manual = scenario.flow === 'manual';
  const fileAccess = scenario.pane === '文件和文件夹';
  const disk = scenario.id === 'FullDiskAccess';
  const recording = scenario.id === 'ScreenRecording';
  const [view, setView] = useState<View>(drag ? 'settings' : 'app');
  const [prompt, setPrompt] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [operation, setOperation] = useState('');
  const [permission, setPermission] = useState<Permission>('missing');
  const [guiding, setGuiding] = useState(true);
  const [hidden, setHidden] = useState(!drag);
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
  const added = permission !== 'missing';
  const enabled = permission === 'granted';
  const granted = drag ? enabled && !disk : !manual && decision === 'granted';
  const needsCheck = (manual && !shortcutOnly(scenario) && reviewed) || (disk && added);
  const panel = drag && view === 'settings' && guiding && !granted;
  const status = manual || disk ? '需手动确认' : decision ? decisions[decision] : granted ? '已授权' : '待授权';
  const mode = scenario.id === 'Notifications'
    ? '通知'
    : scenario.id === 'LoginItems'
      ? '通用'
      : scenario.id === 'PersonalVoice' ? '辅助功能' : '隐私与安全性';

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
    if ((manual || disk) && next === 'settings') {
      setReviewed(true);
      setOperation('');
    }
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
    if (view === 'finder')
      return drag ? '从访达拖动星图到上方的应用列表。' : '点击程序坞中的星图，返回应用。';
    if (needsCheck && view === 'app')
      return operation || `点击「${scenario.action}」，在应用内验证操作结果。`;
    if (manual) {
      if (view === 'settings')
        return shortcutOnly(scenario) ? '这是设置入口，不会授予应用访问权限。' : '尝试切换开关，再返回星图验证操作结果。';
      if (fileAccess)
        return `点击「${scenario.action}」模拟首次访问，或打开设置查看已有选项。`;
      return '点击「打开设置」查看对应的系统选项。';
    }
    if (!drag) {
      if (!decision)
        return `在星图中点击「${scenario.action}」，体验首次申请。`;
      if (decision === 'denied')
        return '你拒绝了请求。可在系统设置中重新开启。';
      if (decision === 'limited')
        return '只允许了部分访问，应用需要按已获准的范围工作。';
      return `星图已获准使用${scenario.label}（模拟）。`;
    }
    if (view === 'choose')
      return '选择星图，返回权限列表。';
    if (disk && enabled)
      return panel ? '请手动关闭浮条，再返回星图验证备份操作。' : '请返回星图验证备份操作。';
    if (granted)
      return `已检测到${scenario.label}权限，浮条已关闭。`;
    if (view === 'app')
      return '点击「去授权」打开系统设置。';
    if (added)
      return '已添加星图，请打开右侧开关。';
    if (!guiding)
      return '引导已关闭，可点「＋」添加应用。';
    return missed ? `请拖到上方的「${scenario.label}」列表。` : '拖动浮条里的星图，或点按图标添加。';
  }

  function request() {
    if (scenario.flow === 'prompt' && !decision) {
      setPrompt(true);
      return;
    }
    setGuiding(drag && !enabled);
    selectView('settings');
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
              <Sidebar active={mode} />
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
                  {scenario.pane}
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
                {drag
                  ? (
                      <>
                        <strong>{recording ? '屏幕录制与系统音频' : scenario.label}</strong>
                        <p>{recording ? '即使正在使用其他应用程序，也允许下面的应用程序录制屏幕内容和音频。' : paneText[scenario.id]}</p>
                        <div className={styles.list} ref={listRef} data-over={over}>
                          <div className={styles.row}>
                            <img src={chrome.src} alt="" width="22" height="22" draggable={false} />
                            Google Chrome
                            <button
                              role="switch"
                              aria-label={`Google Chrome ${scenario.label}`}
                              aria-checked={chromeEnabled}
                              onClick={() => setChromeEnabled(!chromeEnabled)}
                            />
                          </div>
                          <div className={styles.row}>
                            <span className={styles.video}><Video size={15} fill="white" /></span>
                            视频会议
                            <button
                              role="switch"
                              aria-label={`视频会议 ${scenario.label}`}
                              aria-checked={meetingEnabled}
                              onClick={() => setMeetingEnabled(!meetingEnabled)}
                            />
                          </div>
                          {added && (
                            <div className={styles.row} data-new={!enabled}>
                              <AppIcon />
                              星图
                              <button
                                ref={toggleRef}
                                role="switch"
                                aria-label={recording ? '允许星图录制屏幕' : `允许星图使用${scenario.label}`}
                                aria-checked={enabled}
                                onClick={() => {
                                  setPermission(enabled ? 'added' : 'granted');
                                  if (!disk)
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
                        {recording && (
                          <>
                            <strong>仅系统音频录制</strong>
                            <p>允许下面的应用程序访问和录制系统音频。</p>
                            <div className={styles.empty} aria-hidden="true">
                              无项目
                              <div className={styles.tools}>
                                <Plus size={14} />
                                <Minus size={14} />
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    )
                  : <OtherPane scenario={scenario} decision={decision} decide={setDecision} back={backToApp} />}
                <CircleHelp className={styles.help} size={18} />
              </div>
            </div>
            {panel && (
              <div className={styles.panel}>
                {appTile}
                <div>
                  <strong>
                    开启
                    {scenario.label}
                    权限
                  </strong>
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
              {!drag && <p className={ui.purpose}>{scenario.purpose}</p>}
              {fileAccess && !reviewed && (
                <section className={ui.operation}>
                  <button onClick={() => setPrompt(true)}>{scenario.action}</button>
                </section>
              )}
              {needsCheck && (
                <section className={ui.operation}>
                  <button onClick={() => {
                    const success = disk ? enabled : decision === 'granted';
                    setOperation(success
                      ? `「${scenario.action}」模拟成功，仅代表本次操作可用。`
                      : `「${scenario.action}」模拟失败，请检查设置中的开关。`);
                  }}
                  >
                    {scenario.action}
                  </button>
                  {operation && <p>{operation}</p>}
                </section>
              )}
              <div>
                <span>{scenario.label}</span>
                <small>{status}</small>
                <button onClick={request}>
                  {drag ? (enabled ? '管理权限' : '去授权') : manual || decision ? '打开设置' : scenario.action}
                </button>
              </div>
            </div>

          </>
        )}
        {view === 'finder' && (
          <div className={styles.browser}>
            <TrafficLights close={() => selectView('settings')} />
            <strong>应用程序</strong>
            {drag
              ? appTile
              : (
                  <button className={styles.file} onClick={backToApp}>
                    <AppIcon />
                    星图.app
                  </button>
                )}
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
        {prompt && (
          <Prompt
            cancel={() => setPrompt(false)}
            scenario={scenario}
            decide={(result) => {
              setDecision(result);
              if (fileAccess) {
                setReviewed(true);
                setOperation(result === 'granted' ? '本次模拟访问已允许，请再试一次。' : '访问已被拒绝，可在设置中修改。');
              }
              setPrompt(false);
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

const flowOrder: Flow[] = ['drag', 'prompt', 'manual'];

function initialScenario() {
  const id = new URLSearchParams(window.location.search).get('permission');
  return scenarios.find(item => item.id === id) ?? scenarios[0];
}

export default function Demo({ wallpaper }: { wallpaper: string }) {
  const [round, setRound] = useState(0);
  const [scenario, setScenario] = useState(initialScenario);

  function choose(next: Scenario) {
    setScenario(next);
    const url = new URL(window.location.href);
    url.searchParams.set('permission', next.id);
    window.history.replaceState(window.history.state, '', url);
  }

  return (
    <section id="permission-demo" className={styles.demo} aria-label="macOS 权限申请模拟">
      <div className={ui.selector}>
        <div className={ui.flows} role="group" aria-label="引导方式">
          {flowOrder.map((flow) => {
            const Icon = flowIcons[flow];
            const options = scenarios.filter(item => item.flow === flow);
            return (
              <button
                key={flow}
                aria-pressed={flow === scenario.flow}
                onClick={() => {
                  if (scenario.flow !== flow)
                    choose(options[0]!);
                }}
              >
                <Icon size={16} />
                {flows[flow]}
                <small>{options.length}</small>
              </button>
            );
          })}
        </div>
        <label>
          选择权限
          <select
            value={scenario.id}
            onChange={e => choose(scenarios.find(item => item.id === e.currentTarget.value)!)}
          >
            {flowOrder.map(flow => (
              <optgroup key={flow} label={flows[flow]}>
                {scenarios.filter(item => item.flow === flow).map(item => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.caption}>
        <span>网页模拟 · 不会更改系统权限</span>
        <a href="#usage">接入指南 ↓</a>
        <button onClick={() => setRound(round + 1)}>
          <RotateCcw size={14} />
          重新演示
        </button>
      </div>
      <Desktop key={`${scenario.id}-${round}`} scenario={scenario} wallpaper={wallpaper} />
      <Integration key={scenario.id} scenario={scenario} />
    </section>
  );
}
