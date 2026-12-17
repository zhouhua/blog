import { glob, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileSheet } from 'beasties/compiler';
import { createProcessor } from 'beasties/runtime';
import { load } from 'cheerio';
import { createReadingFont } from './reading-font.mjs';

// Only static reading pages. Interactive demos need styles for elements absent from their HTML.
const pages = [
  'index.html',
  '{about,articles,journals,projects,uses}/index.html',
  'tag/*/index.html',
  'journal*/index.html',
  '[0-9][0-9][0-9][0-9]/*/index.html',
];

// The theme and client-only header controls are mounted after the initial HTML is parsed.
const allowRules = [
  /\.dark\b/,
  /^(?:button|input|kbd|label|svg|select|textarea)\b/,
  /^\.(?:daisy-swap|md\\:)/,
  /^\.(?:[hpw]|size|px|py|opacity|border|gap|text|rounded|inline|flex|items|justify|mx)-/,
];

// Reuse the built picture candidates, including the adapter's width and quality parameters.
// Parsing is only for reading attributes. Leave island props and the rest of the HTML untouched.
function preloadCover(html) {
  if (!html.includes('fetchpriority="high"'))
    return html;

  const $ = load(html);
  const image = $('img[fetchpriority="high"]').first();
  const source = image.parent('picture').find('source').first();
  const candidate = source.length ? source : image;
  const srcset = candidate.attr('srcset');
  if (!srcset)
    return html;

  const preload = $('<link rel="preload" as="image" fetchpriority="high">');
  preload.attr('imagesrcset', srcset);
  const sizes = candidate.attr('sizes');
  const type = candidate.attr('type');
  if (sizes)
    preload.attr('imagesizes', sizes);
  if (type)
    preload.attr('type', type);
  return html.replace('</title>', () => `</title>${$.html(preload)}`);
}

function createPageProcessor(stylesheets) {
  const sheets = stylesheets.map(({ css, href }) => compileSheet(css, {
    allowRules,
    exact: false,
    href,
  }));
  // Keep the full, hashed CSS for later interactions and for browsers without JS.
  return createProcessor(sheets, { noscriptFallback: true, preload: 'swap' });
}

/** @returns {import('astro').AstroIntegration} Static page optimization before the adapter copies files. */
export default function criticalCss() {
  return {
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const root = fileURLToPath(dir);
        const assets = join(root, '_astro');
        const files = (await readdir(assets)).filter(name => name.endsWith('.css'));
        const processor = createPageProcessor(await Promise.all(files.map(async name => ({
          css: await readFile(join(assets, name), 'utf8'),
          href: `/_astro/${name}`,
        }))));

        const readingFont = await createReadingFont(assets);
        for await (const file of glob(pages, { cwd: root })) {
          const path = join(root, file);
          const html = await readFile(path, 'utf8');
          const optimized = processor.process(preloadCover(html));
          await writeFile(path, await readingFont(optimized));
        }
      },
    },
    name: 'critical-css',
  };
}
