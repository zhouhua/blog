import type { APIRoute } from 'astro';
import { SITE } from '@consts';
import { renderLlmsTxt } from '@lib/llms-txt';
import { getCollection } from 'astro:content';

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const posts = await getCollection('blog');
  const body = renderLlmsTxt(
    SITE.NAME,
    site?.origin ?? 'https://www.zhouhua.site',
    posts.map(post => ({
      date: post.data.date,
      description: post.data.description,
      id: post.id,
      title: post.data.title,
    })),
  );

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
