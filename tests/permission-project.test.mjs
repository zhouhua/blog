import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { fetchPage, withAstroDevServer } from './helpers/astro-dev-server.mjs';

test('the permission library is discoverable by package name and links to its demo and source', async () => {
  await withAstroDevServer(async ({ baseUrl }) => {
    const name = 'mac-permission-guide';
    const selector = `a[href="/projects/${name}"]`;
    const home = load(await fetchPage(baseUrl, '/'));
    assert.equal(home(`.home-projects ${selector} h3`).text().trim(), name);
    const list = load(await fetchPage(baseUrl, '/projects'));
    const item = list(selector);
    assert.equal(item.length, 1);
    assert.equal(item.find('.proj-name').text().trim(), name);
    assert.equal(item.closest('section').find('.group-zh').text(), '开源库');
    assert.equal(item.siblings('a').attr('href'), `https://github.com/zhouhua/${name}`);
    const detail = load(await fetchPage(baseUrl, item.attr('href')));
    assert.equal(detail('main h1').text().trim(), name);
  });
});
