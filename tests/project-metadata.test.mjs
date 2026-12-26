import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { withAstroDevServer } from './helpers/astro-dev-server.mjs';

test('project pages match their own list entry and sharing metadata', async () => {
  await withAstroDevServer(async ({ baseUrl }) => {
    async function page(path) {
      const response = await fetch(new URL(path, baseUrl));
      assert.equal(response.status, 200, path);
      return load(await response.text());
    }

    const index = await page('/projects');
    const links = index('a.proj-item[href^="/projects/"]').toArray();
    assert.ok(links.length > 0);
    for (const link of links) {
      const path = index(link).attr('href');
      const name = index(link).find('.proj-name').text().trim();
      const description = index(link).find('.proj-desc').text().trim();
      const detail = await page(path);
      assert.equal(detail('meta[property="og:title"]').attr('content'), name, path);
      assert.equal(detail('meta[property="og:description"]').attr('content'), description, path);
      assert.equal(detail('meta[name="description"]').attr('content'), description, path);
      assert.ok(detail('title').first().text().startsWith(name), path);
      const heading = detail('main h1');
      if (heading.length) {
        assert.equal(heading.text().trim(), name, path);
        assert.equal(heading.next().text().trim(), description, path);
      }
    }

    assert.equal(index('meta[property="og:title"]').attr('content'), '项目');
    assert.equal(index('meta[name="description"]').attr('content'), '自娱自乐的空间');
    const animated = await page('/projects/animate-blurry');
    assert.equal(animated('meta[property="og:title"]').attr('content'), 'Animated Blurry');
    assert.match(animated('meta[name="description"]').attr('content'), /动态模糊/);
    const benchmark = index('a[href="/projects/es-toolkit-benchmark"]');
    const embedded = await page('/projects/es-toolkit-benchmark?embed');
    assert.equal(embedded('meta[property="og:title"]').attr('content'), benchmark.find('.proj-name').text());
    assert.equal(embedded('meta[name="description"]').attr('content'), benchmark.find('.proj-desc').text());
    const battery = await page('/projects/battery/');
    assert.match(battery('main h1').text(), /电池/);
    assert.match(battery('meta[name="description"]').attr('content'), /电量/);
  });
});
