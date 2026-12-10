import { describe, expect, it } from 'vitest';
import { markSummary } from './summary-marks';

describe('markSummary', () => {
  it('marks skill words and leaves the rest as text', () => {
    const html = markSummary('三年 AI Agent 全栈研发经验，组建 AI Vibe Coding 全栈协同团队。');
    expect(html).toBe('三年 <mark>AI Agent</mark> 全栈研发经验，组建 AI <mark>Vibe Coding</mark> 全栈协同团队。');
  });

  it('escapes the unmarked text', () => {
    expect(markSummary('适应性强，<script>')).toBe('<mark>适应性强</mark>，&lt;script&gt;');
  });
});
