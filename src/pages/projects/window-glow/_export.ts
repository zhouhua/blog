import type { WindowGlowProps } from 'react-window-glow';
import type { Preset } from './_presets';
import type { SelectionRect } from './_selection';
import { presets } from './_presets';
import { registryUrl } from './_registry';

export interface ExportSettings {
  preset: Preset;
  rect?: SelectionRect;
  enabled: boolean;
  palette: { id: NonNullable<WindowGlowProps['palette']>; name: string; colors: string };
  width: number;
  speed: number;
  glow: number;
}

export function makeExports({ enabled, glow, palette, preset, rect, speed, width }: ExportSettings) {
  const { content, hint, name, radius } = presets[preset];
  const selection = preset === 'capture' ? rect : undefined;
  const size = selection ? `${selection.right - selection.left}px` : presets[preset].size;
  const ratio = selection ? `${selection.right - selection.left} / ${selection.bottom - selection.top}` : presets[preset].ratio;
  const control = preset === 'search' || preset === 'button';
  const inner = (style = '') => {
    if (preset === 'search')
      return `<input type="search" placeholder="${content}" aria-label="${content}"${style} />`;
    if (preset === 'button')
      return `<button type="button"${style}>${content}</button>`;
    return content;
  };
  const focus = preset === 'search';
  const timed = preset === 'timer' || preset === 'gallery';
  const reactHeader = focus
    ? `'use client';

import { useState } from 'react';
`
    : '';
  const componentStart = timed
    ? `// 将 running 绑定到${preset === 'timer' ? '计时器' : '轮播'}的运行状态。
export default function GlowCard({ running = ${preset === 'gallery'} }) {`
    : `export default function GlowCard() {${focus ? '\n  const [focused, setFocused] = useState(false);' : ''}`;
  const power = focus ? `(focused ? ${glow} : ${glow} * 0.4)` : glow;
  const rate = timed ? `(running ? ${speed} : 0)` : speed;
  const inputEvents = focus ? ' onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}' : '';
  const jsx = inner(`${inputEvents} style={{
          width: '100%', height: '100%',
          background: 'transparent', color: 'inherit',
          borderRadius: 'inherit', border: 0, textAlign: 'center',
        }}`);
  const period = speed ? Number((6 / speed).toFixed(4)) : 0;
  const edge = width ? `沿元素外缘画一条 ${width}px 宽的彩色细线，直边和圆角处的粗细保持一致。` : '不显示清晰的描边。';
  const halo = glow ? '让同色的柔光从边缘向外扩散，紧靠轮廓处最亮，向外逐渐淡入背景。' : '不要添加外侧光晕。';
  const motion = speed ? `颜色沿轮廓顺时针匀速流动，每 ${period} 秒一圈。经过四角时色带要连续，首尾衔接时不能闪烁。` : '让渐变停在初始位置，颜色不旋转。';
  const appearance = width || glow
    ? edge + halo + (timed && speed ? '运行时，' : '') + motion
    : '当前线宽和光晕强度均为 0，边框不可见。';
  const install = `npx shadcn@latest add ${registryUrl}`;
  return {
    'Agent 提示词': `请为「${name}」实现一圈贴合轮廓的彩色流光边框。${hint}流光动画只改变边缘的颜色，保留内容本身的交互与底色。

目标画面
参考宽度 ${size}，宽高比 ${ratio}，圆角 ${radius}。已有目标时按实际尺寸适配。
${appearance}

使用「${palette.name}」配色。从顶部开始，沿顺时针方向均匀排布以下色标，相邻颜色平滑过渡。
${palette.colors.split(',').join(' → ')}

初始状态为${enabled ? '开启' : '关闭，先只显示原来的内容，开启后再展示上述效果'}。配色过渡结束后只显示所选配色。关闭时隐藏所有渐变层，暂停动画并保留参数，确保圆角不留残色。
当前参数为 enabled=${enabled}、palette="${palette.id}"、width=${width}（px）、glow=${glow}（0 到 100）、speed=${speed}（倍速）。

先检查项目，再选实现
从目标页面所在的应用开始，查看 package.json、锁文件、components.json、已有 UI 组件及其导入路径。多包仓库以目标应用为准。按以下顺序只选第一种匹配的方案，命令按项目的包管理器调整。

1. 已使用 shadcn/ui
优先复用本地 WindowGlow。若尚未添加，执行 ${install}。按 components.json 的 UI 别名导入 WindowGlow，传入上面的五个参数，把目标内容放进组件。用 className 设置外层圆角，contentClassName 对齐原有底色。不要覆盖已有的自定义组件，也无需安装 react-window-glow。

2. 使用 React 且没有 shadcn/ui
使用 react-window-glow 0.1.1 或更新版本，从该包具名导入 WindowGlow，并在允许导入全局样式的入口引入 react-window-glow/style.css。将目标内容放进组件，传入 palette、width、glow、speed，用 radius 和 surface 匹配现有圆角和底色。该版本不接收 enabled，关闭时将 width、glow 和 speed 同时传 0，开启时恢复原值。

3. 以上均不适用
沿用现有技术栈自行实现。用 CSS 变量管理开关、色标、线宽、光晕强度和周期。用两个伪元素在不透明内容层背后绘制同一组 conic-gradient，继承圆角，向外扩展 ${width}px，忽略指针事件。底层画清晰彩边，上层使用 blur(22px) 和 ${glow}% 不透明度。用 @property 注册可继承的角度，${speed ? `每 ${period} 秒从 0deg 匀速转到 360deg，无限循环` : '初始角度为 0deg，保持暂停'}。线宽为 0 时仍可独立调节光晕。

完成后检查宽屏和窄屏，确保光晕不被裁切、内部控件可点击。调速时保留当前角度，系统偏好减少动态效果时停止旋转。`,
    'React': {
      example: `${reactHeader}import { WindowGlow } from 'react-window-glow';
import 'react-window-glow/style.css';

${componentStart}
  const enabled = ${enabled};

  return (
    <WindowGlow
      palette="${palette.id}"
      glow={enabled ? ${power} : 0}
      width={enabled ? ${width} : 0}
      speed={enabled ? ${rate} : 0}
      radius="${radius}"
      style={{ width: 'min(100%, ${size})' }}
      surface="#141521"
    >
      <div style={{ display: 'grid', placeItems: 'center', aspectRatio: '${ratio}', borderRadius: 'inherit', color: 'white' }}>
        ${jsx}
      </div>
    </WindowGlow>
  );
}`,
      install: 'npm install react-window-glow',
    },
    'shadcn/ui': {
      example: `${reactHeader}import { WindowGlow } from "@/components/ui/window-glow";

${componentStart}
  return (
    <WindowGlow
      enabled={${enabled}}
      palette="${palette.id}"
      width={${width}}
      glow={${power}}
      speed={${rate}}
      style={{ width: 'min(100%, ${size})', borderRadius: '${radius}' }}
      contentClassName="grid place-items-center aspect-[${ratio.replaceAll(' ', '')}]"
    >
      ${jsx}
    </WindowGlow>
  );
}`,
      install,
    },
    '示例源码': `<style>
.window-glow {
  /* 对应预览面板的五项设置 */
  --wg-enabled: ${Number(enabled)}; /* 1 开启，0 关闭 */
  --wg-colors: /* ${palette.name} */
    ${palette.colors.split(',').join(',\n    ')};
  --wg-glow: ${glow}%;
  --wg-width: ${width}px;
  --wg-duration: ${period}s; /* ${speed}×，6s 为原速，0s 静止 */

  /* ${name} */
  --wg-size: ${size};
  --wg-ratio: ${ratio};
  --wg-radius: ${radius};
  --wg-blur: 22px;
  --wg-surface: #141521;
}

@property --wg-angle {
  syntax: "<angle>";
  inherits: true;
  initial-value: 0deg;
}
@keyframes wg-spin {
  to { --wg-angle: 360deg; }
}

.window-glow {
  width: min(100%, var(--wg-size));
  position: relative;
  isolation: isolate;
  border-radius: var(--wg-radius);
  animation: wg-spin linear infinite;
  animation-duration: calc(var(--wg-duration) * var(--wg-enabled));
}
.window-glow::before,
.window-glow::after {
  content: "";
  position: absolute;
  inset: calc(-1 * var(--wg-width));
  border-radius: inherit;
  pointer-events: none;
  z-index: -1;
  opacity: var(--wg-enabled);
  background: conic-gradient(
    from var(--wg-angle),
    var(--wg-colors)
  );
  transition: opacity 300ms, inset 250ms;
}
.window-glow::after {
  filter: blur(var(--wg-blur));
  opacity: calc(var(--wg-glow) * var(--wg-enabled));
}${focus
  ? `
.window-glow:not(:focus-within)::after {
  opacity: calc(var(--wg-glow) * var(--wg-enabled) * 0.4);
}`
  : ''}${timed
  ? `
/* 通过 data-running 控制流光的播放与暂停 */
.window-glow:not([data-running]) {
  animation-play-state: paused;
}`
  : ''}
.window-glow__content {
  border-radius: inherit;
  background: var(--wg-surface);
  color: white;
  display: grid;
  place-items: center;
  aspect-ratio: var(--wg-ratio);
}${control
  ? `
.window-glow__content > ${preset === 'button' ? 'button' : 'input'} {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  text-align: center;
}`
  : ''}
@media (prefers-reduced-motion: reduce) {
  .window-glow { animation: none; }
}
</style>

<div class="window-glow"${preset === 'gallery' ? ' data-running' : ''}>
  <div class="window-glow__content">
    ${inner()}
  </div>
</div>`,
  };
}
