import { afterEach, expect, it, vi } from 'vitest';
import middleware from './markdown-negotiate';

afterEach(() => vi.unstubAllEnvs());

it('retains the alternate link and limits style hints to the HTML response', () => {
  const hint = '</_astro/Head.abc.css>; rel=preload; as=style';
  vi.stubEnv('BLOG_STYLE_PRELOAD', hint);
  const url = 'https://zhouhua.site/2026/post';
  const html = middleware(new Request(url, { headers: { accept: 'text/html' } }));
  expect(html.headers.get('link')).toBe(`</2026/post.md>; rel="alternate"; type="text/markdown", ${hint}`);
  expect(html.headers.get('vary')).toBe('Accept');

  for (const accept of ['text/markdown', 'application/json']) {
    const response = middleware(new Request(url, { headers: { accept } }));
    expect(response.headers.get('link')).not.toContain('preload');
  }
});
