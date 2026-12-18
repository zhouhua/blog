import type { Scenario } from './_scenarios';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ui from './scenario.module.css';

const revision = '12821b15b9cbc5cf4c0cd0053c031da994f32f3f';
const repo = 'https://github.com/zhouhua/mac-permission-guide';

function Source({ code, title }: { title: string; code: string }) {
  const [message, setMessage] = useState('复制');
  useEffect(() => {
    if (message === '复制')
      return;
    const timer = setTimeout(setMessage, 2000, '复制');
    return () => clearTimeout(timer);
  }, [message]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('已复制');
    }
    catch {
      setMessage('请手动复制');
    }
  }

  return (
    <div className={ui.source}>
      <div>
        {title}
        <button onClick={copy} aria-live="polite">
          {message === '已复制' ? <Check size={14} /> : <Copy size={14} />}
          {message}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export default function Integration({ scenario }: { scenario: Scenario }) {
  const target = document.getElementById('selected-usage');
  if (!target)
    return null;

  const { action, feature, id, label, note, purpose } = scenario;
  const stable = id === 'ScreenRecording' || id === 'Accessibility';
  const cargo = stable
    ? 'cargo add mac-permission-guide@0.1.0'
    : `cargo add mac-permission-guide --git ${repo} --rev ${revision}`;
  const macro = feature ? `MPG_${feature.toUpperCase().replaceAll('-', '_')}=1` : '';
  const kind = id.charAt(0).toLowerCase() + id.slice(1);

  return createPortal(
    <article className={ui.integration} data-example={id}>
      <header>
        <h3>{label}</h3>
        <a href="#permission-demo">切换权限 ↑</a>
      </header>
      <p>
        {purpose}
        在用户点击「
        {action}
        」后打开系统设置。
      </p>
      <p>{note}</p>
      <p>
        {stable ? '此示例可使用已发布的 v0.1.0。' : '此功能仅在 GitHub 源码中提供，以下命令固定到包含该功能的提交。'}
      </p>
      <Source title="Rust · 安装" code={cargo + (feature ? ` --features ${feature}` : '')} />
      <Source
        title={`Rust · ${label}`}
        code={`use mac_permission_guide::{Error, Permission, Status};

// 在 AppKit 主线程响应用户点击
pub fn on_click() -> Result<Status, Error> {
    Permission::${id}.open_settings()
}

// 应用回到前台时复查
pub fn refresh() -> Result<Status, Error> {
    Permission::${id}.status()
}`}
      />
      <p>
        {id === 'FullDiskAccess'
          ? '关闭浮条后返回 manual。请在宿主中验证实际操作，不能把拖放成功视为已授权。'
          : '收到 guiding 后，用定时器在主线程复查。只有 granted 表示已授权。'}
      </p>
      <details>
        <summary>AppKit 与 React 用法</summary>
        <p>
          从
          {' '}
          <a href={`${repo}/tree/${stable ? 'v0.1.0' : revision}/native`}>native 目录</a>
          {' '}
          取用全部文件，按下方示例链接基础框架。
          {feature && `在宿主和组件中定义 ${macro}。`}
          {id === 'Accessibility' && '辅助功能还需链接 ApplicationServices。'}
        </p>
        <Source title="AppKit · 按钮回调" code={`MPGState state = MPGOpenSettings(MPG${id});`} />
        <p>
          {stable ? '使用 React 0.1.0 适配层，' : '在同一版仓库源码执行 npm ci && npm pack，再将生成的 .tgz 安装到前端工程。'}
          将适配器绑定到同一权限的原生 status 和 open_settings 方法。
        </p>
        <Source
          title="React · 在组件内渲染"
          code={`const guide = usePermissionGuide(adapter)
return <PermissionRow guide={guide} ${stable ? `label="${label}权限" locale="zh"` : `permission="${kind}"`} />`}
        />
      </details>
    </article>,
    target,
  );
}
