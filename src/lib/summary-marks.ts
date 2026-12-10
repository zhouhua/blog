const summaryMarks = [
  'AI Agent',
  'Vibe Coding',
  'vibe coding',
  '前端研发',
  '知识扎实',
  '团队管理',
  '交付效率',
  '凝聚力',
  '前后台',
  '跨端',
  '基础架构',
  '开源',
  '产品思维',
  '用户体验',
  '数据表现',
  '适应性强',
];

const ESCAPE_REGEX_SPECIAL = /[$()*+.?[\\\]^{|}]/g;

const MARK_PATTERN = new RegExp(
  summaryMarks.map(phrase => phrase.replace(ESCAPE_REGEX_SPECIAL, '\\$&')).join('|'),
  'g',
);

const ESCAPE_PATTERN = /["&'<>]/g;
const ESCAPE_MAP: Record<string, string> = {
  '\'': '&#39;',
  '"': '&quot;',
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
};

export function markSummary(line: string) {
  let html = '';
  let cursor = 0;
  for (const match of line.matchAll(MARK_PATTERN)) {
    const index = match.index ?? 0;
    html += escapeText(line.slice(cursor, index));
    html += `<mark>${escapeText(match[0])}</mark>`;
    cursor = index + match[0].length;
  }
  return html + escapeText(line.slice(cursor));
}

function escapeText(text: string) {
  return text.replace(ESCAPE_PATTERN, char => ESCAPE_MAP[char] ?? char);
}
