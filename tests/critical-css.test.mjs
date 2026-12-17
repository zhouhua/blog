import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import criticalCss from '../scripts/critical-css.mjs';

test('inlines reading styles, preserves fallbacks and preloads only the selected image', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'blog-styles-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  await mkdir(join(root, '_astro'));
  await mkdir(join(root, 'projects/tool'), { recursive: true });
  await mkdir(join(root, '2026/post'), { recursive: true });
  await writeFile(join(root, '_astro/shared.css'), '.title{color:red}.unused{color:blue}.dark{color:white}');
  const srcset = '/_vercel/image?url=cover.jpg&w=360&q=82 360w';
  const cover = `<picture><source srcset="${srcset}" sizes="100vw" type="image/webp">
    <img fetchpriority="high" srcset="/cover.jpg 360w"></picture>`;
  const html = `<!doctype html><html><head><title>Test</title><link rel="stylesheet" href="/_astro/shared.css">
    </head><body><h1 class="title">Test</h1>${cover}<img loading="lazy" src="/other.jpg"></body></html>`;
  const tool = join(root, 'projects/tool/index.html');
  const post = join(root, '2026/post/index.html');
  await writeFile(tool, html);
  await writeFile(post, html);
  await writeFile(join(root, 'index.html'), html.replace(cover, '<img fetchpriority="high" srcset="/card.jpg 400w">'));
  await criticalCss().hooks['astro:build:done']({ dir: pathToFileURL(root) });

  assert.equal(await readFile(tool, 'utf8'), html);
  const output = await readFile(post, 'utf8');
  const $ = load(output, { scriptingEnabled: false });
  assert.ok($('style').text().includes('.title'));
  assert.ok($('style').text().includes('.dark'));
  assert.ok(!$('style').text().includes('.unused'));
  assert.equal($('link[as="style"]').attr('href'), '/_astro/shared.css');
  assert.equal($('noscript link[rel="stylesheet"]').attr('href'), '/_astro/shared.css');
  const preload = $('link[as="image"]');
  assert.equal(preload.length, 1);
  assert.equal(preload.attr('imagesrcset'), srcset);
  assert.equal(preload.attr('imagesizes'), '100vw');
  assert.equal(preload.attr('type'), 'image/webp');
  const index = load(await readFile(join(root, 'index.html'), 'utf8'));
  assert.equal(index('link[as="image"]').attr('imagesrcset'), '/card.jpg 400w');
});
