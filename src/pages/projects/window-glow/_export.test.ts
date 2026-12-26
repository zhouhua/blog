import type { ExportSettings } from './_export';
import { palettes } from 'react-window-glow';
import { describe, expect, it } from 'vitest';
import { makeExports } from './_export';
import { presetIds, presets } from './_presets';
import { componentSource } from './_registry';

const url = 'https://raw.githubusercontent.com/zhouhua/react-window-glow/main/registry/window-glow.json';
const settings: ExportSettings = {
  enabled: true,
  glow: 42,
  palette: { colors: palettes.sunset, id: 'sunset', name: '落日' },
  preset: 'phone',
  speed: 2,
  width: 1.5,
};

describe('流光边框示例', () => {
  it.each(presetIds)('同步 %s 的形状、尺寸和提示词', (preset) => {
    const result = makeExports({ ...settings, preset });
    const { name, radius, ratio, size } = presets[preset];
    expect(result.示例源码).toContain(`--wg-radius: ${radius};`);
    expect(result.示例源码).toContain(`--wg-ratio: ${ratio};`);
    expect(result.React.example).toContain(`radius="${radius}"`);
    expect(result['shadcn/ui'].example).toContain(`borderRadius: '${radius}'`);
    expect(result['Agent 提示词']).toContain(name);
    for (const code of [result.示例源码, result.React.example, result['shadcn/ui'].example])
      expect(code).toContain(size);
  });

  it('将选区调整后的尺寸与比例带入示例', () => {
    const result = makeExports({ ...settings, preset: 'capture', rect: { bottom: 180, left: 20, right: 300, top: 50 } });
    expect(result.示例源码).toContain('--wg-size: 280px;');
    expect(result.React.example).toContain('aspectRatio: \'280 / 130\'');
    expect(result['shadcn/ui'].example).toContain('aspect-[280/130]');
  });

  it('为搜索和计时场景导出与状态关联的光效', () => {
    const search = makeExports({ ...settings, preset: 'search', ...presets.search.defaults });
    expect(search.示例源码).toContain('--wg-width: 0px;');
    expect(search.示例源码).toContain(':focus-within');
    expect(search.React.example).toContain('onFocus={() => setFocused(true)}');
    const timer = makeExports({ ...settings, preset: 'timer', ...presets.timer.defaults });
    expect(timer.示例源码).toContain('animation-play-state: paused');
    expect(timer['shadcn/ui'].example).toContain('running ? 1.6 : 0');
  });

  it('将可视化参数转换为独立的 CSS 变量', () => {
    const html = makeExports(settings).示例源码;
    expect(html).toContain('--wg-enabled: 1;');
    expect(html).toContain('--wg-width: 1.5px;');
    expect(html).toContain('--wg-glow: 42%;');
    expect(html).toContain('--wg-duration: 3s;');
    expect(html.replaceAll(/\s/g, '')).toContain(palettes.sunset);
  });

  it('区分零宽度、暂停和关闭效果', () => {
    const result = makeExports({ ...settings, speed: 0, width: 0 });
    expect(result.示例源码).toContain('--wg-width: 0px;');
    expect(result.示例源码).toContain('--wg-duration: 0s;');
    expect(result.示例源码).toContain('--wg-glow: 42%;');
    expect(result.示例源码).not.toContain('Infinity');
    const disabled = makeExports({ ...settings, enabled: false });
    expect(disabled.示例源码).toContain('--wg-enabled: 0;');
    expect(disabled['shadcn/ui'].example).toContain('enabled={false}');
    expect(disabled.React.example).toContain('const enabled = false');
  });

  it('提供独立的 shadcn 源码和 npm 用法，并同步配色', () => {
    const result = makeExports(settings);
    const { example: shadcn, install } = result['shadcn/ui'];
    const { example: react } = result.React;
    expect(result.React.install).toBe('npm install react-window-glow');
    expect(install).toBe(`npx shadcn@latest add ${url}`);
    expect(shadcn).toContain('palette="sunset"');
    expect(react).toContain('palette="sunset"');
    expect(react).toContain('react-window-glow/style.css');
    expect(react).not.toMatch(/["']\.\.?\//);
    expect(componentSource).toContain('@/lib/utils');
    expect(componentSource).not.toContain('react-window-glow');
    for (const colors of Object.values(palettes))
      expect(componentSource).toContain(colors);
  });

  it('提示词先描述画面，再要求检查技术栈并按优先级选择方案', () => {
    const prompt = makeExports(settings)['Agent 提示词'];
    expect(prompt).toMatch(/目标画面[\S\s]+components\.json[\S\s]+shadcn\/ui[\S\s]+React[\S\s]+自行实现/);
    expect(prompt).toContain(`npx shadcn@latest add ${url}`);
    expect(prompt).toContain('speed=2');
  });
});
