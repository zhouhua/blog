import { describe, expect, it } from 'vitest';
import { renderLlmsTxt } from './llms-txt';

describe('renderLlmsTxt', () => {
  it('lists posts by year, newest first, with markdown links', () => {
    const text = renderLlmsTxt('周骅的博客', 'https://zhouhua.site', [
      {
        date: new Date('2024-01-01T00:00:00Z'),
        description: '旧文章',
        id: '2024/old',
        title: '旧标题',
      },
      {
        date: new Date('2026-03-01T00:00:00Z'),
        description: '第一行\n第二行',
        id: '2026/new',
        title: '新[标题]',
      },
      {
        date: new Date('2026-01-01T00:00:00Z'),
        id: '2026/plain',
        title: '没有简介',
      },
    ]);

    expect(text).toBe(`# 周骅的博客

> 文章索引。链接指向 Markdown 版本。

## 2026

- [新标题](https://zhouhua.site/2026/new.md): 第一行 第二行
- [没有简介](https://zhouhua.site/2026/plain.md)

## 2024

- [旧标题](https://zhouhua.site/2024/old.md): 旧文章
`);
  });
});
