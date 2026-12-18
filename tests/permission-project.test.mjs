import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { fetchPage, withAstroDevServer } from './helpers/astro-dev-server.mjs';

test('language groups link to each repository and preserve the permission demo', async () => {
  await withAstroDevServer(async ({ baseUrl }) => {
    const name = 'mac-permission-guide';
    const selector = `a[href="/projects/${name}"]`;
    const home = load(await fetchPage(baseUrl, '/'));
    assert.equal(home(`.home-projects ${selector} h3`).text().trim(), name);
    const list = load(await fetchPage(baseUrl, '/projects'));
    const item = list(selector);
    assert.equal(item.length, 1);
    assert.equal(item.find('.proj-name').text().trim(), name);
    const headings = list('.group-zh').toArray().map(el => list(el).text());
    assert.deepEqual(headings.slice(0, 2), ['Rust 项目', 'TypeScript 项目']);
    assert.ok(!headings.includes('开源库') && !headings.includes('其他项目'));
    assert.equal(item.closest('section').find('.group-zh').text(), 'Rust 项目');
    const expected = [
      ['Rust 项目', name, name],
      ['TypeScript 项目', 'Remark Media Card', 'remark-media-card'],
      ['TypeScript 项目', 'Remark Media Card For Gatsby', 'remark-media-card-gatsby'],
    ];
    for (const [group, title, slug] of expected) {
      const row = list('.proj-row').filter((_, el) => list(el).find('.proj-name').text().trim() === title);
      assert.equal(row.length, 1, title);
      assert.equal(row.closest('section').find('.group-zh').text(), group);
      const source = row.find('a.proj-repository');
      assert.equal(source.length, 1);
      assert.equal(source.attr('href'), `https://github.com/zhouhua/${slug}`);
      assert.match(source.text(), /GitHub/);
    }
    const detail = load(await fetchPage(baseUrl, item.attr('href')));
    assert.equal(detail('main h1').text().trim(), name);

    const guides = detail('#selected-usage [data-example]');
    assert.equal(guides.length, 4);
    assert.equal(guides.not('[hidden]').attr('data-example'), 'ScreenRecording');
    for (const guide of guides.toArray()) {
      const permission = detail(guide).attr('data-example');
      const blocks = detail(guide).find('mpg-snippet pre.astro-code');
      assert.equal(blocks.length, 7, permission);
      assert.match(blocks.first().text(), /^cargo add mac-permission-guide( --features [a-z-]+)?$/);
      assert.ok(blocks.text().includes(`Permission::${permission}.open_settings()`));
      assert.ok(blocks.text().includes(`MPGOpenSettings(MPG${permission})`));
      for (const block of blocks.toArray()) {
        const colors = detail(block).find('code span[style]').map((_, el) => detail(el).attr('style')).get();
        assert.ok(new Set(colors).size > 1, `Missing syntax highlighting for ${permission}`);
      }
    }
  });
});
