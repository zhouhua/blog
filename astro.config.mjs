// @ts-check
import process from 'node:process';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import node from '@astrojs/node';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';
import mediaCard from '@zhouhua-dev/remark-media-card';
import remarkDescription from 'astro-remark-description';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import rehypePrettyCode from 'rehype-pretty-code';
import remarkMath from 'remark-math';
import { visualizer } from 'rollup-plugin-visualizer';
import { getSingletonHighlighter } from 'shiki';
import criticalCss from './scripts/critical-css.mjs';

const isDev = process.argv.includes('dev');
const isVercelBuild = process.env.VERCEL === '1' || typeof process.env.VERCEL_ENV === 'string';
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;
const hasSentryAuthToken = typeof sentryAuthToken === 'string' && sentryAuthToken.length > 0;

const integrations = [mdx(), sitemap({
  filter: page => !page.includes('/resume/pdf') && !page.includes('/resume/json'),
}), react(), criticalCss()];

if (!isDev) {
  const { default: sentry } = await import('@sentry/astro');

  integrations.push(
    sentry({
      project: 'javascript-astro',
      sourcemaps: {
        injectDebugIds: hasSentryAuthToken,
        upload: hasSentryAuthToken,
      },
      telemetry: false,
    }),
  );
}

const adapter = isVercelBuild
  ? vercel({
      imagesConfig: {
        // Match the icon, card and hero widths instead of rounding every small image up to 640px.
        sizes: [48, 64, 88, 120, 160, 256, 360, 480, 640, 720, 800, 1000, 1080, 1280, 1560, 1920, 2048, 3840],
      },
      imageService: true,
    })
  : node({ mode: 'standalone' });

// https://astro.build/config
export default defineConfig({
  ...(adapter ? { adapter } : {}),
  base: '/',
  devToolbar: { enabled: false },
  integrations,
  markdown: {
    processor: unified({
      rehypePlugins: [
        rehypeKatex,
        [
          rehypePrettyCode,
          /** @type {import('rehype-pretty-code').Options} */
          ({
            defaultLang: 'plaintext',
            getHighlighter: options => getSingletonHighlighter(options),
            keepBackground: false,
            langs: [
              'html',
              'javascript',
              'js',
              'typescript',
              'tsx',
              'jsx',
              'css',
              'json',
              'bash',
              'sh',
              'cpp',
              'plaintext',
            ],
            theme: {
              dark: 'github-dark',
              light: 'github-light',
            },
          }),
        ],
      ],
      remarkPlugins: [mediaCard, remarkMath, [remarkDescription, { name: 'excerpt' }]],
    }),
    syntaxHighlight: false,
  },
  output: isDev ? 'server' : 'static',
  // Bind IPv4 explicitly — default "localhost" can be ::1-only, breaking 127.0.0.1 clients.
  server: {
    host: '127.0.0.1',
  },
  site: 'https://zhouhua.site/',
  trailingSlash: 'ignore',
  vite: {
    build: {
      // Inline small page-specific styles but keep shared CSS and fonts cacheable.
      assetsInlineLimit: (file, content) => (file.endsWith('.css') ? content.length < 6144 : undefined),
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        output: {
          manualChunks: (id) => {
            // Keep React runtime in one chunk to avoid hydration/runtime ordering issues.
            if (id.includes('node_modules')) {
              if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
                return 'vendor-react';
              }
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        '@giscus/react',
        'dayjs',
        'dayjs/locale/zh-cn',
        'dayjs/plugin/relativeTime',
        'medium-zoom',
        'rough-notation',
        'yet-another-react-lightbox',
        'yet-another-react-lightbox/plugins/captions',
        'yet-another-react-lightbox/plugins/counter',
        'yet-another-react-lightbox/plugins/fullscreen',
        'yet-another-react-lightbox/plugins/inline',
        'yet-another-react-lightbox/plugins/thumbnails',
        'yet-another-react-lightbox/plugins/zoom',
      ],
    },
    plugins: [
      tailwindcss(),
      // Bundle analyzer - only in production build with ANALYZE=true
      ...(process.env.ANALYZE === 'true' && !isDev
        ? /** @type {any} */ ([
            visualizer({
              emitFile: true,
              filename: 'stats.html',
              gzipSize: true,
              open: true,
            }),
          ])
        : []),
    ],
    resolve: {
      // Ensure all islands and prebundled deps share one React runtime.
      dedupe: ['react', 'react-dom'],
    },
    server: {
      watch: {
        ignored: ['**/.pnpm-store/**', '**/node_modules/**', '**/.git/**'],
      },
    },
    worker: {
      format: 'es',
    },
  },
});
