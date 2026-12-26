import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { withAstroDevServer } from './helpers/astro-dev-server.mjs';

test('journals page responds successfully', async () => {
  await withAstroDevServer(async ({ baseUrl }) => {
    const response = await fetch(new URL('/journals', baseUrl));
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.ok(!html.includes('<title>TypeError</title>'));
    assert.ok(!html.includes('toSorted is not a function'));
    assert.ok(html.includes('<title>随笔 | 周骅的博客</title>'));
  });
}, 30000);

test('journals page groups dated links and excerpts by year', async () => {
  await withAstroDevServer(async ({ baseUrl }) => {
    const response = await fetch(new URL('/journals', baseUrl));
    const html = await response.text();

    assert.equal(response.status, 200);
    const $ = load(html);
    const sections = $('section').has('a[href^="/journal2"]');
    const years = sections.map((_, section) => Number($(section).find('h2').text())).get();
    assert.ok(years.includes(2023));
    assert.deepEqual(years, [...new Set(years)].sort((a, b) => b - a));
    sections.each((index, section) => {
      $(section).find('li').each((_, row) => {
        const links = $(row).find('a');
        const date = links.first().text().trim();
        assert.match(date, /^\d{2}-\d{2}$/);
        const path = `/journal${years[index]}-${date}`;
        assert.equal(links.first().attr('href'), path);
        assert.match($(row).find('p').text(), /字 · \d+ 分钟/);
        if (path === '/journal2023-06-07') {
          assert.equal(links.eq(1).attr('href'), path);
          assert.ok(links.eq(1).text().trim().length > 0);
        }
      });
    });
    assert.equal($('a[href="/journal2023-06-07"]').length, 2);
  });
}, 30000);
