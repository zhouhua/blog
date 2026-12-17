import { load } from 'cheerio';

interface NegotiationRoute {
  continue: true;
  middlewarePath: '_markdown';
  middlewareRawSrc: string[];
  src: string;
}

interface VercelOutputConfig {
  routes?: unknown[];
  [key: string]: unknown;
}

export const negotiationRoute: NegotiationRoute = {
  continue: true,
  middlewarePath: '_markdown',
  middlewareRawSrc: ['/:year/:slug', '/:year/:slug.md'],
  src: '^/\\d{4}/[^/.]+(?:\\.md)?$',
};

// Match the public indexes, tag and journal pages. Extensionless articles negotiate
// their own Link header in the edge function so Markdown never preloads CSS.
export const readingPages = '^/(?:(?:articles|journals|projects|uses|about|tag/[^/]+|journal[0-9-]+)/?)?$';
const sharedStyle = /^\/_astro\/Head\.[\w-]+\.css$/;

export function getStylePreload(html: string) {
  // Use the final hashed asset; a stale URL would waste a request on every visit.
  const $ = load(html);
  const href = $('head link[rel="preload"][as="style"], head link[rel="stylesheet"]')
    .toArray()
    .map(link => $(link).attr('href'))
    .find(url => url && sharedStyle.test(url));

  return href ? `<${href}>; rel=preload; as=style` : '';
}

export function withNegotiationRoute<T extends VercelOutputConfig>(config: T, stylePreload = '') {
  const { routes: existing, ...rest } = config;
  const routes = Array.isArray(existing) ? existing : [];
  const withoutExisting = routes.filter((route) => {
    if (!route || typeof route !== 'object')
      return true;
    if ('middlewarePath' in route && route.middlewarePath === '_markdown')
      return false;
    return !('src' in route && route.src === readingPages && 'headers' in route
      && route.headers && typeof route.headers === 'object' && 'link' in route.headers);
  });

  const hints = stylePreload
    ? [{ continue: true, headers: { link: stylePreload }, src: readingPages }]
    : [];

  return {
    ...rest,
    routes: [negotiationRoute, ...hints, ...withoutExisting],
  };
}
