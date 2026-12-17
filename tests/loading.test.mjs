import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { fetchPage, withAstroDevServer } from './helpers/astro-dev-server.mjs';

test('article listing prioritizes just its lead cover and links to the final host', async () => {
  await withAstroDevServer(async ({ baseUrl }) => {
    const $ = load(await fetchPage(baseUrl, '/articles'));
    const covers = $('a.ArticleLink img');
    assert.ok(covers.length > 1);
    assert.equal(covers.first().attr('loading'), 'eager');
    assert.equal(covers.first().attr('fetchpriority'), 'high');
    assert.equal(covers.slice(1).filter('[loading="lazy"]').length, covers.length - 1);
    assert.equal(covers.filter('[fetchpriority="high"]').length, 1);
    const canonical = $('link[rel="canonical"]').attr('href');
    assert.equal(new URL(canonical).origin, 'https://zhouhua.site');
    assert.equal($('meta[property="og:url"]').attr('content'), canonical);
    assert.equal($('meta[property="twitter:url"]').attr('content'), canonical);

    const detail = load(await fetchPage(baseUrl, covers.first().closest('a').attr('href')));
    assert.equal(new URL(detail('link[type="text/markdown"]').attr('href')).origin, 'https://zhouhua.site');
    assert.equal(new URL(detail('meta[property="og:image"]').attr('content')).origin, 'https://zhouhua.site');
    assert.equal(detail('img.hero').attr('fetchpriority'), 'high');
    assert.equal(detail('a.ArticleLink img[fetchpriority="high"]').length, 0);
  });
});
