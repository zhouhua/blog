import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { load } from 'cheerio';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const fontCss = require.resolve('lxgw-wenkai-lite-webfont/lxgwwenkailite-regular.css');
const sourceDir = dirname(fontCss);
const sheetPattern = /\/_astro\/lxgwwenkailite-regular\.[\w-]+\.css/;
const facePattern = /url\('([^']+\.woff2)'\) format\('woff2'\);\s*unicode-range: ([^;]+)/g;
const rangePattern = /u\+([\da-f]+)(?:-([\da-f]+))?/gi;

// The upstream webfont is split by Unicode range. Keep its glyphs and metrics,
// but package only the text of this article in one separately cached stylesheet.
export async function createReadingFont(assets) {
  const source = await readFile(fontCss, 'utf8');
  const license = await readFile(join(sourceDir, 'OFL.txt'), 'utf8');
  const files = new Map();
  const buffers = new Map();
  for (const [, file, ranges] of source.matchAll(facePattern)) {
    for (const [, start, end] of ranges.matchAll(rangePattern)) {
      const last = Number.parseInt(end ?? start, 16);
      for (let code = Number.parseInt(start, 16); code <= last; code++)
        files.set(String.fromCodePoint(code), file);
    }
  }
  if (!files.has('中'))
    throw new Error('Unable to read LXGW WenKai Lite Unicode ranges');

  return async (html) => {
    const original = html.match(sheetPattern)?.[0];
    if (!original)
      return html;
    const $ = load(html);
    const article = $('main article').first();
    if (!article.length)
      return html;
    article.find('script, style, pre, code, svg, .katex').remove();
    const glyphs = [...new Set(article.text())].filter(c => files.has(c)).sort();
    if (!glyphs.length)
      return html;

    const groups = Map.groupBy(glyphs, c => files.get(c));
    let css = `/*! ${license} */\n`;
    for (const [file, chars] of groups) {
      if (!buffers.has(file))
        buffers.set(file, await readFile(join(sourceDir, file)));
      const subset = await subsetFont(buffers.get(file), chars.join(''), {
        preserveNameIds: [0, 13, 14],
        targetFormat: 'woff2',
      });
      const range = chars.map(c => `U+${c.codePointAt(0).toString(16)}`).join(',');
      css += `@font-face{font-family:"LXGW WenKai Lite";font-display:swap;unicode-range:${range};`
        + `src:url(data:font/woff2;base64,${subset.toString('base64')}) format("woff2")}\n`;
    }
    const hash = createHash('sha256').update(css).digest('hex').slice(0, 16);
    const name = `reading-${hash}.css`;
    await writeFile(join(assets, name), css);
    return html.replaceAll(original, `/_astro/${name}`);
  };
}
