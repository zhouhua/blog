import { describe, expect, it } from 'vitest';
import { markSummary } from './summary-marks';

describe('markSummary', () => {
  it('marks skill words and leaves the rest as text', () => {
    const html = markSummary('三年 AI Agent 研发和 vibe coding 经验，落地多款 AI 产品。');
    expect(html).toBe('三年 <mark>AI Agent 研发</mark>和 <mark>vibe coding</mark> 经验，落地多款 AI 产品。');
  });

  it('escapes the unmarked text', () => {
    expect(markSummary('适应性强，<script>')).toBe('<mark>适应性强</mark>，&lt;script&gt;');
  });
});
