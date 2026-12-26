import type { ExportSettings } from './_export';
import { Check, Copy, X } from 'lucide-react';
import { memo, useEffect, useId, useRef, useState } from 'react';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup';
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx';
import Prism from 'react-syntax-highlighter/dist/esm/prism-light';
import oneDark from 'react-syntax-highlighter/dist/esm/styles/prism/one-dark';
import { makeExports } from './_export';
import { componentSource } from './_registry';
import styles from './glow.module.css';

Prism.registerLanguage('markup', markup);
Prism.registerLanguage('css', css);
Prism.registerLanguage('tsx', tsx);
Prism.registerLanguage('bash', bash);

export type ExportMode = keyof ReturnType<typeof makeExports>;

interface PanelProps {
  settings: ExportSettings;
  mode: ExportMode;
  onClose: () => void;
}

interface SnippetProps {
  collapsible?: boolean;
  label: string;
  language?: string;
  text: string;
}

const Snippet = memo(({ collapsible = false, label, language, text }: SnippetProps) => {
  const contentId = useId();
  const [expanded, setExpanded] = useState(!collapsible);
  const contentRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!status)
      return;
    if (status === '请手动复制' && contentRef.current)
      window.getSelection()?.selectAllChildren(contentRef.current);
    const timer = window.setTimeout(setStatus, 2000, '');
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('已复制');
    }
    catch {
      setExpanded(true);
      setStatus('请手动复制');
    }
  }

  return (
    <div className={styles.snippet}>
      <div className={styles.actions}>
        <span>{label}</span>
        <button type="button" aria-label={`复制${label}`} onClick={copy}>
          {status === '已复制' ? <Check size={15} /> : <Copy size={15} />}
          <span role="status">{status || '复制'}</span>
        </button>
      </div>
      <div id={contentId} ref={contentRef} className={expanded ? undefined : styles.preview}>
        {language
          ? (
              <Prism
                language={language}
                style={oneDark}
                wrapLongLines
                codeTagProps={{ style: { fontFamily: 'inherit' } }}
                customStyle={{ background: 'transparent', fontSize: '13px', margin: 0, padding: '16px' }}
              >
                {text}
              </Prism>
            )
          : <p className={styles.prompt}>{text}</p>}
      </div>
      {collapsible && (
        <button
          type="button"
          className="code-collapse-btn"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
        >
          <span className="code-collapse-chevron" aria-hidden="true" />
          {expanded ? '收起' : '展开全部'}
        </button>
      )}
    </div>
  );
});

Snippet.displayName = 'Snippet';

export function ExportPanel({ mode, onClose, settings }: PanelProps) {
  const panelRef = useRef<HTMLDialogElement>(null);
  const examples = makeExports(settings);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel)
      return;
    const narrow = window.matchMedia('(max-width: 1151px)');
    function showPanel() {
      panel?.close();
      if (narrow.matches)
        panel?.showModal();
      else
        panel?.show();
    }
    showPanel();
    narrow.addEventListener('change', showPanel);
    return () => {
      narrow.removeEventListener('change', showPanel);
      panel.close();
    };
  }, []);

  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape')
        onClose();
    }
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [onClose]);

  return (
    <dialog
      ref={panelRef}
      id="glow-panel"
      className={styles.panel}
      aria-label={mode}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left)
          onClose();
      }}
    >
      <div className={styles.actions}>
        <h2>{mode}</h2>
        <button type="button" aria-label="关闭" onClick={onClose}><X size={20} /></button>
      </div>
      <div className={styles.body} key={mode}>
        {mode === '示例源码' && <Snippet label="HTML + CSS" language="markup" text={examples['示例源码']} />}
        {mode === 'Agent 提示词' && <Snippet label="提示词" text={examples['Agent 提示词']} />}
        {mode === 'shadcn/ui' && (
          <>
            <Snippet label="shadcn 安装命令" language="bash" text={examples[mode].install} />
            <Snippet label="shadcn 示例" language="tsx" text={examples[mode].example} />
            <p className={styles.note}>
              也可以直接将下面的源码保存为 UI 目录中的 window-glow.tsx。按 components.json 调整组件和 cn 的导入路径。
            </p>
            <Snippet collapsible label="window-glow.tsx" language="tsx" text={componentSource} />
          </>
        )}
        {mode === 'React' && (
          <>
            <Snippet label="安装命令" language="bash" text={examples[mode].install} />
            <Snippet label="React 示例" language="tsx" text={examples[mode].example} />
            <div className={styles.actions}>
              <a href="https://www.npmjs.com/package/react-window-glow" target="_blank" rel="noreferrer">npm ↗</a>
              <a href="https://github.com/zhouhua/react-window-glow" target="_blank" rel="noreferrer">GitHub ↗</a>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
