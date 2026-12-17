import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createReadingFont } from '../scripts/reading-font.mjs';

test('packages only reading text, with a stable URL and a fallback for unrelated pages', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'blog-font-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  const optimize = await createReadingFont(root);
  const sheet = '/_astro/lxgwwenkailite-regular.A_bc-123.css';
  const link = `<link rel="preload" as="style" href="${sheet}">`;
  const render = text => `${link}<noscript>${link}</noscript><main><article>${text}</article></main>`;
  const page = await optimize(render('中文<code>甲</code><pre>乙</pre>'));
  const url = page.match(/reading-[\da-f]+\.css/)?.[0];
  assert.ok(url);
  assert.equal(page.split(url).length - 1, 2);
  const css = await readFile(join(root, url), 'utf8');
  assert.ok(css.includes('SIL OPEN FONT LICENSE'));
  assert.ok(css.includes('data:font/woff2;base64,d09GMg'));
  assert.match(css, /U\+4e2d/);
  assert.match(css, /U\+6587/);
  assert.doesNotMatch(css, /U\+(?:7532|4e59)/);
  assert.ok((await optimize(render('文中中'))).includes(url));
  assert.ok(!(await optimize(render('中文甲'))).includes(url));
  assert.equal(await optimize(link), link);
  assert.equal(await optimize(render('')), render(''));
});
