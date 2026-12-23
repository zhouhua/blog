import type { Components } from 'react-markdown';
import { memo } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import styles from './_ReplyMarkdown.module.css';

const WEB_URL = /^https?:\/\//i;
const plugins = [remarkGfm];
const components: Components = {
  a: ({ children, href }) => (href && WEB_URL.test(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    : <span>{children}</span>),
  // Never fetch a model-generated URL while rendering a local conversation.
  img: ({ alt }) => <span>{alt}</span>,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
};

// Only the live reply needs reparsing when a new chunk arrives.
const ReplyMarkdown = memo(({ text }: { text: string }) => {
  return (
    <div className={styles.reply}>
      <Markdown remarkPlugins={plugins} components={components}>{text}</Markdown>
    </div>
  );
});

ReplyMarkdown.displayName = 'ReplyMarkdown';

export default ReplyMarkdown;
