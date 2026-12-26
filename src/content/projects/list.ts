import inkaraLogo from '../../assets/image/inkara-logo.png';
import { basePath, repository } from '../../vendor/ai-lab/host/config';

export type Type = 'gatsby' | 'github' | 'obsidian' | 'tool' | 'web';
export interface Project {
  name: string;
  description: string;
  link: string;
  type: Type;
  /** 项目专属 logo；有则优先于 type 图标 */
  logo?: string;
  repository?: string;
  hidden?: boolean;
  group?: string;
}

export const aiLab: Project = {
  description: '按能力试用浏览器本地模型，提示词和文件留在自己的电脑上',
  group: 'AI 应用',
  link: basePath,
  name: '浏览器中的 AI 实验室',
  repository,
  type: 'web',
};

const list: Project[] = [
  {
    description: '实时预览彩色流光边框，调整配色、光晕、宽度与速度',
    group: 'demo/工具',
    link: '/projects/window-glow',
    name: '流光边框',
    type: 'web',
  },
  {
    description: '在纸上书写，墨迹渗入后页面以手写笔迹浮现回答',
    group: 'AI 应用',
    link: 'https://inkara.zhouhua.site',
    logo: inkaraLogo.src,
    name: '墨语 · inkara',
    type: 'web',
  },
  aiLab,
  {
    description: '切换 Fira Code、Cascadia Code 和 Maple Mono，预览连字与字符变体并复制对应的 CSS',
    group: 'demo/工具',
    link: '/projects/font',
    name: 'CSS 字体连字特性演示',
    type: 'web',
  },
  {
    description: '生成背景图片噪点',
    group: '设计工具',
    link: '/projects/gradient',
    name: 'SVG Noise Generator',
    type: 'tool',
  },
  {
    description: '生成优雅的模糊色彩背景图片',
    group: '设计工具',
    link: '/projects/blurry',
    name: 'Blurry Generator',
    type: 'tool',
  },
  {
    description: '收集一些 SVG 和 CSS 的 Pattern',
    group: '设计工具',
    link: '/projects/collection/pattern',
    name: 'Pattern Collection',
    type: 'tool',
  },
  {
    description: '收集一些渐变色彩',
    group: '设计工具',
    link: '/projects/collection/gradient',
    name: 'Gradient Collection',
    type: 'tool',
  },
  {
    description: '收集一些撞色配色',
    group: '设计工具',
    link: '/projects/collection/contrast',
    name: 'Clashing Colors Collection',
    type: 'tool',
  },
  {
    description: 'Obsidian 插件，支持快速把文章导出成图片',
    group: 'Obsidian 插件',
    link: 'https://github.com/zhouhua/obsidian-export-image',
    name: 'Obsidian Export Image Plugin',
    type: 'obsidian',
  },
  {
    description: '把有趣的 Power Mode 引入到 obsidian 世界，包含屏幕抖动、combo 计数和许多文字爆炸特效',
    group: 'Obsidian 插件',
    link: 'https://github.com/zhouhua/obsidian-power-mode',
    name: 'Obsidian Power Mode',
    type: 'obsidian',
  },
  {
    description: '在 Obsidian 中集成 vConsole，方便开发人员调试',
    group: 'Obsidian 插件',
    link: 'https://github.com/zhouhua/obsidian-vconsole',
    name: 'Obsidian vConsole',
    type: 'obsidian',
  },
  {
    description: '在编辑和预览时在顶部固定显示标题树以指示当前位置',
    group: 'Obsidian 插件',
    link: 'https://github.com/zhouhua/obsidian-sticky-headings',
    name: 'Obsidian Another Sticky Headings',
    type: 'obsidian',
  },
  {
    description: '选中文字后即弹出快捷工具栏',
    group: 'Obsidian 插件',
    link: 'https://github.com/zhouhua/obsidian-popkit',
    name: 'Obsidian PopKit',
    type: 'obsidian',
  },
  {
    description: 'Remark 插件，支持在 Markdown 中插入媒体（音乐、书籍、电影等）信息卡片',
    group: 'TypeScript 项目',
    link: 'https://github.com/zhouhua/remark-media-card',
    name: 'Remark Media Card',
    type: 'github',
  },
  {
    description: 'Gatsby Remark 插件，是对 Remark Media Card 插件的包装，以支持在 Gatsby 中使用',
    group: 'TypeScript 项目',
    link: 'https://github.com/zhouhua/remark-media-card-gatsby',
    name: 'Remark Media Card For Gatsby',
    type: 'gatsby',
  },
  {
    description: '日期图片/图标生成器',
    group: '设计工具',
    link: 'https://github.com/zhouhua/image-generator',
    name: 'Date Image Generator',
    type: 'github',
  },
  {
    description: 'SVG FE Turbulence 滤镜效果演示',
    group: 'demo/工具',
    link: 'https://noise-examples.vercel.app/',
    name: 'SVG FETurbulence Demo',
    type: 'web',
  },
  {
    description: '短链工具',
    group: 'demo/工具',
    link: '/projects/link',
    name: 'short link',
    type: 'web',
  },
  {
    description: 'es-toolkit 与 lodash-es 的 bundle size 和运行性能对比',
    group: 'demo/工具',
    link: '/projects/es-toolkit-benchmark',
    name: 'es-toolkit vs lodash-es Benchmark',
    type: 'web',
  },
  {
    description: 'Excel 累加计算器，计算指定列累加值首次超过阈值的行',
    group: 'demo/工具',
    link: '/projects/calc-excel',
    name: 'Excel 累加计算器',
    type: 'web',
  },
  {
    description: '尝试实现 WPS 付费会员的表格拆分功能，支持快速按行或按列拆分多表，灵活性非常强',
    hidden: true,
    link: '/projects/splitTable',
    name: 'Excel 快速拆分表格',
    type: 'web',
  },
  {
    description: '通过浏览器的 Battery Status API 显示设备剩余电量和充电状态',
    hidden: true,
    link: '/projects/battery',
    name: '电池状态演示',
    type: 'web',
  },
  {
    description: '生成动态模糊色彩背景，支持实时预览',
    hidden: true,
    link: '/projects/animate-blurry',
    name: 'Animated Blurry',
    type: 'tool',
  },
  {
    description: '把应用图标拖入 macOS 系统设置，手动开启屏幕录制、辅助功能、输入监控或完全磁盘访问权限。',
    group: 'Rust 项目',
    link: '/projects/mac-permission-guide',
    name: 'mac-permission-guide',
    repository: 'https://github.com/zhouhua/mac-permission-guide',
    type: 'github',
  },
];

export function getProjectByPath(pathname: string): Project {
  const path = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const project = list.find(item => item.link === path)
    ?? (path.startsWith(`${aiLab.link}/`) ? aiLab : undefined);
  if (!project)
    throw new Error(`找不到项目配置：${path}`);
  return project;
}

export default list;
