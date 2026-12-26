import { palettes as colors } from 'react-window-glow';

export const palettes = [
  { colors: colors.spectrum, id: 'spectrum', name: '光谱' },
  { colors: colors.aurora, id: 'aurora', name: '极光' },
  { colors: colors.sunset, id: 'sunset', name: '落日' },
] as const;

export const presetIds = ['phone', 'button', 'search', 'timer', 'gallery', 'capture'] as const;
export type Preset = typeof presetIds[number];

export const presets = {
  button: {
    content: '立即体验',
    defaults: { glow: 45, palette: palettes[2], speed: 1.2, width: 1 },
    hint: '包裹一个胶囊形主操作按钮，保留点击和键盘焦点。',
    maxWidth: 2,
    name: '流光按钮',
    radius: '999px',
    ratio: '3 / 1',
    size: '192px',
  },
  capture: {
    content: '选区内容',
    defaults: { glow: 50, palette: palettes[0], speed: 0.8, width: 1.5 },
    hint: '沿可拖动的矩形选区绘制流光。拖动四角时固定对角并限制在画布内，选区内显示原图对应区域，遮罩和光效只用于预览，不进入截图。',
    maxWidth: 4,
    name: '截图选区',
    radius: '0px',
    ratio: '9 / 5',
    size: '252px',
  },
  gallery: {
    content: '轮播照片',
    defaults: { glow: 50, palette: palettes[2], speed: 0.6, width: 2 },
    hint: '边框包围整个照片轮播区域。切换照片时保持旋转进度，暂停播放时暂停流光。',
    maxWidth: 5,
    name: '照片轮播',
    radius: '20px',
    ratio: '3 / 2',
    size: '420px',
  },
  phone: {
    content: '手机屏幕',
    defaults: { glow: 70, palette: palettes[0], speed: 1, width: 3 },
    hint: '让流光贴合手机外框，保持屏幕内的内容静止。',
    maxWidth: 8,
    name: '手机 Mockup',
    radius: '19% / 9%',
    ratio: '456 / 972',
    size: '240px',
  },
  search: {
    content: '搜索项目',
    defaults: { glow: 90, palette: palettes[1], speed: 0.7, width: 0 },
    hint: '搜索框聚焦时显示设定的光晕强度，失焦时降至设定值的 40%。',
    maxWidth: 2,
    name: '搜索框',
    radius: '18px',
    ratio: '6 / 1',
    size: '360px',
  },
  timer: {
    content: '25:00',
    defaults: { glow: 60, palette: palettes[0], speed: 1.6, width: 2 },
    hint: '沿圆形倒计时表盘绘制流光。仅在计时中按设定速度旋转，待机、暂停、重置和结束时平滑减速至静止。',
    maxWidth: 4,
    name: '专注计时',
    radius: '50%',
    ratio: '1 / 1',
    size: '220px',
  },
} as const;
