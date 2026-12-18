import type { Scenario } from './_scenarios';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ui from './scenario.module.css';

const revision = 'b4699a02b59ce112fc912895be25ff2c9dc83e27';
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

  const { action, feature, flow, framework, id, label, note, purpose, usageKey } = scenario;
  const stable = id === 'ScreenRecording' || id === 'Accessibility';
  const cargo = stable
    ? 'cargo add mac-permission-guide@0.1.0'
    : `cargo add mac-permission-guide --git ${repo} --rev ${revision}`;
  const method = stable || flow === 'manual' ? 'open_settings' : 'request';
  const macro = feature ? `MPG_${feature.toUpperCase().replaceAll('-', '_')}=1` : '';
  const nativeMethod = method === 'request' ? 'MPGRequest' : 'MPGOpenSettings';
  const nativeFramework = framework ?? (feature === 'accessibility' ? 'ApplicationServices' : 'CoreServices');
  const instruction = flow === 'manual'
    ? '这里的代码只打开设置，不会触发首次访问。'
    : `用户点击「${action}」时再发起申请。`;
  const kind = id.charAt(0).toLowerCase() + id.slice(1);

  return createPortal(
    <article className={ui.integration} data-example={id}>
      <header>
        <h3>{label}</h3>
        <a href="#permission-demo">切换权限 ↑</a>
      </header>
      <p>
        {purpose}
        {instruction}
      </p>
      <p>{note}</p>
      {id === 'Documents' && (
        <p>如果应用本身放在「文稿」目录，拖动应用包也可能触发文件访问提示。可先安装到「应用程序」再测试，屏幕录制不要求先授予文稿访问权。</p>
      )}
      {usageKey && <Source title="Info.plist · 请按实际用途填写" code={`<key>${usageKey}</key>\n<string>${purpose}</string>`} />}
      <p>
        {stable ? '此示例可使用已发布的 v0.1.0。' : '此功能仅在 GitHub 源码中提供，以下命令固定到包含该功能的提交。'}
      </p>
      <Source title="Rust · 安装" code={cargo + (feature ? ` --features ${feature}` : '')} />
      <Source
        title={`Rust · ${label}`}
        code={`use mac_permission_guide::{Error, Permission, Status};

// 在 AppKit 主线程响应用户点击
pub fn on_click() -> Result<Status, Error> {
    Permission::${id}.${method}()
}

// 应用回到前台时复查
pub fn refresh() -> Result<Status, Error> {
    Permission::${id}.status()
}`}
      />
      <p>
        {flow === 'manual' || id === 'FullDiskAccess'
          ? '此入口无法判断最终权限。manual 表示需要宿主验证。打开设置或关闭浮条都不能视为成功。'
          : flow === 'drag'
            ? '收到 guiding 后，用定时器在主线程复查。只有 granted 表示已授权。'
            : '收到 requesting 后，用定时器在主线程复查。denied 表示用户拒绝，limited 表示仅有部分访问，granted 表示已获准。'}
      </p>
      <details>
        <summary>AppKit 与 React 用法</summary>
        <p>
          从
          {' '}
          <a href={`${repo}/tree/${stable ? 'v0.1.0' : revision}/native`}>native 目录</a>
          {' '}
          取用全部文件，按下方示例链接基础框架。
          {feature && `在宿主和组件中定义 ${macro}，并链接 ${nativeFramework}。`}
        </p>
        <Source title="AppKit · 按钮回调" code={`MPGState state = ${nativeMethod}(MPG${id});`} />
        <p>
          {stable ? '使用 React 0.1.0 适配层，' : '在同一版仓库源码执行 npm ci && npm pack，再将生成的 .tgz 安装到前端工程。'}
          将适配器绑定到同一权限的原生 status 和 open_settings 方法。
          {method === 'request' && '另将适配器的 request 绑定到原生 request 方法，以触发首次系统请求。'}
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
