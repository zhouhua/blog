import type { APIRoute } from 'astro';

const robotsTxt = `
User-agent: *
Allow: /
Content-Signal: search=yes, ai-input=yes, ai-train=no

Sitemap: ${new URL('sitemap-index.xml', import.meta.env.SITE).href}

# llms.txt: ${new URL('llms.txt', import.meta.env.SITE).href}
`.trim();

export const GET: APIRoute = () => {
  return new Response(robotsTxt, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
