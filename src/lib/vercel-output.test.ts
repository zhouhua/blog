import { describe, expect, it } from 'vitest';
import { getStylePreload, readingPages, withNegotiationRoute } from './vercel-output';

describe('withNegotiationRoute', () => {
  it('puts the markdown negotiation route ahead of existing routes', () => {
    const config = withNegotiationRoute({
      routes: [{ handle: 'filesystem' }],
      version: 3,
    });

    expect(config.version).toBe(3);
    expect(config.routes[0]).toMatchObject({
      continue: true,
      middlewarePath: '_markdown',
    });
    expect(config.routes[1]).toEqual({ handle: 'filesystem' });
  });

  it('replaces an existing negotiation route instead of stacking it', () => {
    const config = withNegotiationRoute({
      routes: [{ middlewarePath: '_markdown' }, { handle: 'filesystem' }],
    });

    const attached = config.routes.filter((route) => {
      return typeof route === 'object' && route !== null && 'middlewarePath' in route && route.middlewarePath === '_markdown';
    });
    expect(attached).toHaveLength(1);
  });
});

describe('style preload headers', () => {
  it('preloads only the local shared stylesheet in the rendered head', () => {
    const html = `<head>
      <link rel="stylesheet" href="https://other.example/Head.stale.css">
      <link rel="preload" as="style" href="/_astro/article.style.css">
      <link rel="preload" as="style" href="/_astro/Head.A_bc-123.css">
    </head>`;
    expect(getStylePreload(html)).toBe('</_astro/Head.A_bc-123.css>; rel=preload; as=style');
    expect(getStylePreload('<head></head>')).toBe('');
  });

  it('replaces stale hints and skips negotiated articles, APIs and project tools', () => {
    const once = withNegotiationRoute({ routes: [{ handle: 'filesystem' }] }, 'old');
    const twice = withNegotiationRoute(once, 'new');
    expect(twice.routes).toHaveLength(3);
    expect(twice.routes[1]).toMatchObject({ continue: true, headers: { link: 'new' }, src: readingPages });
    const pattern = new RegExp(readingPages);
    for (const url of ['/', '/articles', '/uses/', '/tag/css', '/journal2023-01-01'])
      expect(pattern.test(url)).toBe(true);
    for (const url of ['/projects/link', '/api/links', '/i/abc', '/2026/test', '/2026/test.md', '/resume'])
      expect(pattern.test(url)).toBe(false);
  });
});
