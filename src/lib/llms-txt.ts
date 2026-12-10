export interface LlmsPost {
  date: Date;
  description?: string | undefined;
  id: string;
  title: string;
}

const WHITESPACE_RE = /\s+/g;
const LINK_BRACKET_RE = /[[\]]/g;

function oneLine(text: string) {
  return text.replaceAll(WHITESPACE_RE, ' ').trim();
}

function linkLabel(title: string) {
  return oneLine(title).replaceAll(LINK_BRACKET_RE, '');
}

export function renderLlmsTxt(siteName: string, origin: string, posts: LlmsPost[]) {
  const sorted = posts.toSorted((a, b) => b.date.valueOf() - a.date.valueOf() || a.id.localeCompare(b.id));
  const groups = new Map<string, LlmsPost[]>();

  for (const post of sorted) {
    const year = post.id.slice(0, 4);
    const entries = groups.get(year) ?? [];
    entries.push(post);
    groups.set(year, entries);
  }

  const lines = [
    `# ${siteName}`,
    '',
    '> 文章索引。链接指向 Markdown 版本。',
    '',
  ];

  for (const [year, entries] of groups) {
    lines.push(`## ${year}`, '');
    for (const post of entries) {
      const url = new URL(`/${post.id}.md`, origin).href;
      const label = linkLabel(post.title);
      const description = post.description ? oneLine(post.description) : '';
      lines.push(description
        ? `- [${label}](${url}): ${description}`
        : `- [${label}](${url})`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trim()}\n`;
}
