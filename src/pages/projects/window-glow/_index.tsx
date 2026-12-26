import type { ExportSettings } from './_export';
import type { ExportMode } from './_Panel';
import type { Preset } from './_presets';
import { Atom, CodeXml, Component, Images, MessageSquareText, MousePointerClick, RotateCcw, Scan, Search, Smartphone, Timer } from 'lucide-react';
import { useState } from 'react';
import { ExportPanel } from './_Panel';
import { palettes, presetIds, presets } from './_presets';
import { Preview } from './_Preview';
import styles from './glow.module.css';
import 'react-window-glow/style.css';

const presetIcons = {
  button: MousePointerClick,
  capture: Scan,
  gallery: Images,
  phone: Smartphone,
  search: Search,
  timer: Timer,
};
function defaults(preset: Preset): ExportSettings {
  return { ...presets[preset].defaults, enabled: true, preset };
}

export default function WindowGlowDemo({ photos }: { photos: string[] }) {
  const [mode, setMode] = useState<ExportMode | null>(null);
  const [preset, setPreset] = useState(() => {
    const selected = new URLSearchParams(window.location.search).get('preset');
    return presetIds.find(id => id === selected) ?? 'phone';
  });
  const [saved, setSaved] = useState<Partial<Record<Preset, ExportSettings>>>({});
  const settings = saved[preset] ?? defaults(preset);
  const { enabled, palette } = settings;
  const { maxWidth } = presets[preset];

  function setSettings(value: ExportSettings) {
    setSaved(previous => ({ ...previous, [preset]: value }));
  }

  function selectPreset(id: Preset) {
    const url = new URL(window.location.href);
    url.searchParams.set('preset', id);
    window.history.replaceState(window.history.state, '', url);
    setPreset(id);
  }

  function cyclePalette() {
    const next = palettes[(palettes.findIndex(item => item.id === palette.id) + 1) % palettes.length]!;
    setSettings({ ...settings, palette: next });
  }

  return (
    <main className={styles.demo}>
      <div className={styles.stage}>
        <Preview
          key={preset}
          settings={settings}
          onRectChange={rect => setSettings({ ...settings, rect })}
          photos={photos}
          onShuffle={cyclePalette}
        />
      </div>
      <section>
        <div className={styles.actions}>
          <h1>流光边框</h1>
          <button type="button" onClick={() => setSettings(defaults(preset))} aria-label="恢复默认" title="恢复默认">
            <RotateCcw size={16} />
          </button>
          <button
            type="button"
            className={styles.toggle}
            role="switch"
            aria-label="流光边框"
            aria-checked={enabled}
            onClick={() => setSettings({ ...settings, enabled: !enabled })}
          />
        </div>
        <fieldset className={styles.desktopPreset}>
          <legend>场景预设</legend>
          <div className={styles.presets}>
            {presetIds.map((id) => {
              const Icon = presetIcons[id];
              return (
                <button key={id} type="button" aria-pressed={preset === id} onClick={() => selectPreset(id)}>
                  <Icon size={15} />
                  {presets[id].name}
                </button>
              );
            })}
          </div>
        </fieldset>
        <label className={styles.mobilePreset}>
          场景预设
          <select value={preset} onChange={event => selectPreset(event.target.value as Preset)}>
            {presetIds.map(id => <option key={id} value={id}>{presets[id].name}</option>)}
          </select>
        </label>
        <div className={styles.row}>
          配色
          {palettes.map(item => (
            <button type="button" key={item.name} aria-pressed={palette === item} onClick={() => setSettings({ ...settings, palette: item })}>
              <i style={{ background: `conic-gradient(${item.colors})` }} />
              {item.name}
            </button>
          ))}
        </div>
        {([
          ['glow', preset === 'search' ? '聚焦光晕' : '光晕强度', 0, 100, 1, '%'],
          ['width', '边框宽度', 0, maxWidth, preset === 'button' ? 0.25 : 0.5, ' px'],
          ['speed', preset === 'timer' ? '计时中流速' : preset === 'gallery' ? '播放中流速' : '流动速度', 0, 3, 0.1, '×'],
        ] as const).map(([key, label, min, max, step, unit]) => (
          <label key={key}>
            {label}
            <output>
              {settings[key]}
              {unit}
            </output>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={settings[key]}
              onChange={event => setSettings({ ...settings, [key]: event.target.valueAsNumber })}
            />
          </label>
        ))}
        <div className={styles.outputs}>
          {([
            ['示例源码', CodeXml],
            ['Agent 提示词', MessageSquareText],
            ['shadcn/ui', Component],
            ['React', Atom],
          ] as const).map(([title, Icon]) => (
            <button
              key={title}
              type="button"
              aria-expanded={mode === title}
              aria-controls={mode === title ? 'glow-panel' : undefined}
              onClick={() => setMode(mode === title ? null : title)}
            >
              <Icon size={18} />
              {title}
            </button>
          ))}
        </div>
      </section>
      {mode && <ExportPanel settings={settings} mode={mode} onClose={() => setMode(null)} />}
    </main>
  );
}
