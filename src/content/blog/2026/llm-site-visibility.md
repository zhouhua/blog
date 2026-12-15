---
title: 让网站被 LLM 和 Agent 看见
description: 让编程助手读到完整的正文，和让搜索引擎发现并引用文章，需要做的事有什么不同？从本站的 HTML、Markdown 和 llms.txt 说起。
tags:
  - AI
  - LLM
  - Web
category: 技术
hero: ./llm-site-visibility-book.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@yanu?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Yannick Pulver</a> on <a href="https://unsplash.com/photos/open-book-on-brown-wooden-table-hopX_jpVtRM?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-11-13 09:10:00
---

我给这个网站的每篇文章都加了一份 Markdown。打开[这篇文章的 Markdown 版本](/2026/llm-site-visibility.md)，可以直接看到标题和正文，没有导航、目录和文末的推荐。

做这件事的起因很简单。我写文章用的就是 Markdown，发布时用 Astro 把它转成 HTML。等你把网址交给一个编程助手，有些工具又费一番工夫从 HTML 里找出正文，转回 Markdown。原稿就在我这里，何必让它再猜一遍哪些是我写的，哪些是网站加上去的？

不过，给 AI 一篇文章的地址，请它读一下，和我什么地址都不给，只问它「SWR 的缓存怎么做」，希望它能找到我写的[那篇文章](/2026/experiment-config-swr)，差得还挺远。

前一种情况，我可以跟它约定用什么格式返回正文。后一种情况，它得先知道有这篇文章，判断文章跟问题有没有关系。即使都做到了，最后回答的时候用不用这篇文章、给不给出处，也由不得我。

## 网站能做哪些事

我把这几个问题分开以后，才比较容易判断哪些东西值得做。

| 读者或工具手上有什么 | 想做什么 | 网站能提供什么 |
| --- | --- | --- |
| 一篇文章的网址 | 取到完整正文 | 可以直接阅读的 HTML、可选的 Markdown |
| 网站的域名 | 找到站内有哪些页面 | 站内链接、sitemap |
| 订阅地址 | 看最近的更新 | RSS |
| 一项任务和一堆文档 | 先挑几篇值得读的 | 有用途说明的目录，或 `llms.txt` |
| 一个需要查资料的问题 | 从回答中核对说法和出处 | 稳定的原文地址、条件说清楚的数据和引用 |

这里面最容易自己验证的一项，是给了网址以后，对方能不能读到正文。

## 不执行 JavaScript 能读到正文吗？

如果要给一个现有网站做这件事，我会先取一份 HTML，挑正文中间一句话搜一下，再看看最后一个小标题还在不在。

搜到了也要看一下前后文。那句话可能在一大段初始化数据里，真正放文章的地方只有一个空的 `div`。浏览器运行了 JavaScript 以后看起来一切正常，只取网页的工具却还得猜该从哪个字段里找正文。

另一个容易丢掉的是结构。一张表有两列数字，对应的列名叫「修改前」和「修改后」。如果提取出来只剩一串数字，哪怕一个字节都没少，读者也很难还原它们的关系。把列名放在表头里，代码用 `pre` 和 `code`，要继续访问的地址用带 `href` 的链接，这些做法在只提供 HTML 的站点上也有用。

比如下面两种写法，浏览器里都可以做成一个标题和一个能点击的按钮。只看第一份 HTML，你甚至不知道点了以后会去哪里。

```html
<div class="title">演示</div>
<div onclick="openDemo()">试一下</div>
```

```html
<h2>演示</h2>
<a href="/projects/es-toolkit-benchmark">试一下</a>
```

对于主要靠文字传递信息的网站，做到这里可能就够了。如果本来就是一篇能直接阅读的短文，标题、正文和出处都在 HTML 里，我不会为了凑齐一张清单，再去维护一个格式转换服务。

## 为什么还要提供 Markdown

对我来说，多生成一份 Markdown 的成本很低。文章的原稿在仓库里，Astro 读取内容集合时已经把文件头和正文分开了。原来有一个 `[...slug].astro` 渲染网页，再加一个 `[...slug].md.ts`，取的是同一篇文章。

这份路由里，`getStaticPaths` 负责列出构建时要生成的地址，`GET` 负责把一篇文章写成 Markdown。

```ts
import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';

export const prerender = import.meta.env.PROD;

export async function getStaticPaths() {
  const posts = await getCollection('blog');
  return posts.map(post => ({ params: { slug: post.id } }));
}

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug;
  const post = slug ? await getEntry({ collection: 'blog', id: slug }) : undefined;
  if (!post) return new Response('Not found', { status: 404 });

  const body = post.body?.trim() ?? '';
  const markdown = ['# ' + post.data.title, body].join('\n\n').trimEnd();
  return new Response(markdown + '\n', {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
```

原来的标题写在文件头里，所以这里要补回来。正式构建时两种文件一起生成。改一处原稿，下次发布时两份内容就一起更新了。

我拿本站的《SWR 的思路和实现》在本地对照了一下。HTML 正文和 Markdown 里都有 6 个二级标题、6 段代码，最后一个小标题都是「配置多久能生效」。直接取 `.md` 和通过内容协商拿到的 Markdown，逐字节比较也相同。

换一篇文章，光比字数和标题就不够了。[es-toolkit 那篇](/2026/es-toolkit)里嵌了一个能在浏览器里运行的性能测试。Markdown 里保留了一段 `iframe`，却没有读者点了运行以后在自己电脑上测出来的数字。原稿里的相对图片地址也有类似的问题，Astro 可能已经给网页上的图片换了文件名，直接复制 Markdown 时，旧地址却还留着。

所以我会在正文里交代实验条件，把可以直接引用的结果写在表格里，再给交互演示留一个能打开的地址。碰到主要靠图表和交互来说明问题的页面，还是得保留原网页。

## 同一个网址，两种格式

直接在网址后面加 `.md` 有个好处，哪怕客户端不会设置请求头，也能明确选中 Markdown。不过平时分享链接，我还是希望只给一个地址。

可以在终端里试一下。下面两次请求用的是同一个 URL。

```bash
url=https://zhouhua.site/2026/llm-site-visibility
curl -i -H 'Accept: text/html' "$url"
curl -i -H 'Accept: text/markdown' "$url"
```

客户端通过 `Accept` 说明自己能读哪些格式，服务器选一份返回，通过 `Content-Type` 告诉客户端最终选了什么。这就是 HTTP 的[内容协商](https://www.rfc-editor.org/rfc/rfc9110.html#section-12)。

这个站在本地开发时用 Astro 中间件选择格式。部署到 Vercel 时，两份文件已经生成好了，[边缘中间件](https://github.com/zhouhua/blog/blob/main/src/edge/markdown-negotiate.ts)在收到请求时决定是继续返回网页，还是把请求在内部改写到对应的 `.md` 文件。两个地方共用一个[选择函数](https://github.com/zhouhua/blog/blob/main/src/lib/negotiate-markdown.ts)。

同一个网址能返回两种内容，就得考虑中间的缓存。假如第一个请求要了 Markdown，CDN 只按 URL 缓存，第二个人用浏览器打开这个地址，可能也会收到 Markdown。为此，两种响应我都会带上 [`Vary: Accept`](https://www.rfc-editor.org/rfc/rfc9110.html#section-12.5.5)。

```http
Content-Type: text/html
Vary: Accept
Link: </2026/llm-site-visibility.md>; rel="alternate"; type="text/markdown"
```

`Link` 顺便告诉对方还有一份 Markdown。HTML 的 `head` 里也有一条对应的 `link`。直接取 Markdown 时，响应头里会给出原网页的地址。

```html
<link rel="alternate" type="text/markdown" href="/2026/llm-site-visibility.md">
```

加完 `Vary` 我还会把两次请求换个顺序再试一遍，看 CDN 返回的正文和 `Content-Type` 是否一致。如果没法控制中间缓存的行为，保留单独的 `.md` 地址，原网址只发 HTML，反倒省心。

<details>
<summary>用 curl 检查部署后的响应头</summary>

```bash
url=https://zhouhua.site/2026/llm-site-visibility
for accept in 'text/html' 'text/markdown' \
  'text/html, text/markdown;q=0.5' \
  'text/markdown, text/html;q=0.9' 'application/json'; do
  echo "$accept"
  curl -sS -D - -o /dev/null -H "Accept: $accept" "$url"
done
curl -sS -D - -o /dev/null "$url.md"
```

前四次依次应该拿到 HTML、Markdown、HTML 和 Markdown。第五次两种格式都没选，按本站的约定会收到 406。最后一次直接取 `.md`，可以对照它的 `Link` 是不是指回了网页。

</details>

## Accept 里的通配符和优先级

最初我给这个站定的规则是，没特别指定格式就给网页。明确要求 Markdown，而且优先级不低于 HTML，就给 Markdown。两种都不接受，返回 406。

客户端可以用 q 值表示偏好，省略时按 1 算，0 表示不接受。我在本地跑了九组请求，下面列出其中七组。最后两组的结果跟我预想的不一样。

| Accept | 本地站点实测 | 按下文算法选择 |
| --- | --- | --- |
| `*/*` | HTML | HTML |
| `text/html, text/markdown` | Markdown | Markdown |
| `text/markdown;q=0.5, text/html` | HTML | HTML |
| `application/json` | 406 | 406 |
| `text/html;q=0, text/markdown;q=0` | 406 | 406 |
| `text/html;q=0, */*;q=1` | HTML | Markdown |
| `text/*;q=0.9, text/markdown;q=0.1` | Markdown | HTML |

看倒数第二行。`*/*;q=1` 说一般的格式都能接受，前面又特意把 HTML 的权重设成了 0。原来的代码找出所有能匹配 HTML 的项，取最大的 q 值。这样算出来 HTML 的权重仍然是 1，客户端明确排除的格式又被选回来了。

最后一行也是同一个问题。Markdown 明明只有 0.1，却跟着 `text/*` 得了 0.9，和 HTML 打了个平手。根据本站的同分规则，又选中了 Markdown。

按 [RFC 9110 对 Accept 的说明](https://www.rfc-editor.org/rfc/rfc9110.html#section-12.5.1)，要先为每种格式找到最具体的匹配项，用它的 q 值，再比较两种格式的优先级。这里我把选择的部分单独写了一份，假定已经把请求头读成了一个 Map。

```js
function choose(ranges) {
  function quality(type) {
    return ranges.get(type) ?? ranges.get('text/*') ?? ranges.get('*/*') ?? 0
  }

  const html = quality('text/html')
  const md = quality('text/markdown')
  if (html === 0 && md === 0) return 406
  if (md > html || (md === html && ranges.has('text/markdown'))) {
    return 'text/markdown'
  }
  return 'text/html'
}
```

这里用 `??`，因为 0 是有意义的值。写成 `||`，碰到 0 又会继续往后找，同一个问题就回来了。

[完整示例和九组测试](https://github.com/zhouhua/blog/tree/main/public/examples/markdown-negotiation)把示例算法、写这篇文章时本地站点的结果和传入网址的实际响应分成三列。它只处理文中用到的媒体范围和 q 值。需要支持带引号的参数、更多媒体类型时，我会选完整的 HTTP 解析库。

<details>
<summary>从解析 Accept 到返回响应的 TypeScript 示例</summary>

把同一篇文章的 HTML 和 Markdown 传给 `handleRequest`，就能单独测试上面表格的第三列。这里约定带 `.md` 的地址直接返回 Markdown，只有普通文章地址才参与协商。

```typescript
type AcceptEntry = { type: string; q: number };

function parseAccept(accept: string): AcceptEntry[] {
  if (!accept.trim()) return [{ type: '*/*', q: 1 }];
  return accept
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const [type, ...params] = item.split(';').map((s) => s.trim());
      let q = 1;
      for (const p of params) {
        const eq = p.indexOf('=');
        if (eq < 0 || p.slice(0, eq).trim().toLowerCase() !== 'q') continue;
        const n = parseFloat(p.slice(eq + 1));
        if (Number.isFinite(n)) q = n;
      }
      return { type: type.toLowerCase(), q };
    });
}

function qualityFor(entries: AcceptEntry[], candidate: string): number {
  const [primary] = candidate.split('/');
  let bestSpec = -1;
  let bestQ = 0;
  for (const { type, q } of entries) {
    const spec =
      type === candidate ? 3 :
      type === `${primary}/*` ? 2 :
      type === '*/*' ? 1 : -1;
    if (spec < 0) continue;
    if (spec > bestSpec || (spec === bestSpec && q > bestQ)) {
      bestSpec = spec;
      bestQ = q;
    }
  }
  return bestQ;
}

function hasExplicitType(entries: AcceptEntry[], candidate: string): boolean {
  return entries.some((e) => e.type === candidate && e.q > 0);
}

// markdownContent 和 htmlContent 在别处生成：渲染器、CMS 或静态构建
export async function handleRequest(
  request: Request,
  htmlContent: string,
  markdownContent: string,
) {
  const url = new URL(request.url);
  const isMdUrl = url.pathname.endsWith('.md');
  const htmlPath = isMdUrl ? url.pathname.replace(/\.md$/, '') : url.pathname;
  const mdLink = `<${htmlPath}.md>; rel="alternate"; type="text/markdown"`;
  const htmlLink = `<${htmlPath}>; rel="alternate"; type="text/html"`;

  if (isMdUrl) {
    return new Response(markdownContent, {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Vary': 'Accept',
        'Link': htmlLink,
      },
    });
  }

  const accept = parseAccept(request.headers.get('accept') ?? '');
  const mdQ = qualityFor(accept, 'text/markdown');
  const htmlQ = qualityFor(accept, 'text/html');

  if (mdQ === 0 && htmlQ === 0) {
    return new Response('Not Acceptable', {
      status: 406,
      headers: {
        'Content-Type': 'text/plain',
        'Vary': 'Accept',
        'Link': `${htmlLink}, ${mdLink}`,
      },
    });
  }

  if (mdQ > htmlQ || (mdQ === htmlQ && hasExplicitType(accept, 'text/markdown'))) {
    return new Response(markdownContent, {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Vary': 'Accept',
        'Link': htmlLink,
      },
    });
  }

  return new Response(htmlContent, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Vary': 'Accept',
      'Link': mdLink,
    },
  });
}
```

拿倒数第二行的请求头试一下，先分别算出两种格式的权重，就知道问题出在匹配还是比较上。

```ts
const accept = parseAccept('text/html;q=0, */*;q=1');
console.assert(qualityFor(accept, 'text/html') === 0);
console.assert(qualityFor(accept, 'text/markdown') === 1);
```

</details>

## 哪些网站适合提供 llms.txt

前面几种办法都假定对方已经知道文章地址。要是我只记得「有一篇讲发版特别慢的」，手上连网址都没有呢？

本站有一份 [llms.txt](/llms.txt)，按年份列出文章标题、简介和 Markdown 地址。发布时用[同一个内容集合生成](https://github.com/zhouhua/blog/blob/main/src/lib/llms-txt.ts)。我可以先把这份目录交给助手，让它从标题和简介里选出要读的几篇。

对这个用途来说，我觉得每一行后面的简介比标题更值得花时间写。比如文档站里有三篇都叫「安装」，一篇给新项目，一篇讲从旧版本升级，还有一篇讲离线部署。加上后面这几个字，读目录的时候就可以少打开两个页面。

比如给一套工具写目录，我会把这三篇放在一起，另把不影响安装的更新记录放进 `Optional`。

```markdown
# 命令行工具

> 安装前先确认机器能否联网，以及是否已经装过旧版。

## 安装

- [首次安装](https://example.com/docs/start.md) 从包管理器安装
- [升级](https://example.com/docs/upgrade.md) 保留旧版配置
- [离线安装](https://example.com/docs/offline.md) 下载并校验离线包

## Optional

- [更新记录](https://example.com/changelog.md) 各版本的变化
```

如果是只有十来页的使用说明，合并成一份文件给人下载也很方便。换成十几年的文章，每次读一篇都得连其他几百篇也取回来，就有点浪费了。

[llms.txt](https://llmstxt.org/) 是一种提供目录的约定。把目录地址明确交给一个助手用，和等它访问域名时自己来找这个文件，效果要分开看。[Google 的说明](https://developers.google.com/search/docs/appearance/ai-features)也写得很清楚，在 Google 搜索及其生成式 AI 功能里出现，不要求站点另外提供 Markdown 或 llms.txt。

## 从访问日志能看出什么

读者把链接交给 AI 阅读、搜索引擎收录文章、模型提供方拿文章做训练，这三种用途可以分别考虑。[OpenAI 的抓取工具说明](https://developers.openai.com/api/docs/bots/)里，搜索、训练以及部分用户主动发起的访问，分别对应 `OAI-SearchBot`、`GPTBot` 和 `ChatGPT-User`。

本站的 [robots.txt](/robots.txt) 还用 [Content Signals](https://contentsignals.org/) 表达了对不同用途的偏好。具体的客户端是否识别这项约定，要看它自己的实现。对有访问限制的内容，还是得在服务端检查权限。

```text
User-agent: *
Allow: /
Content-Signal: search=yes, ai-input=yes, ai-train=no
```

要看 Markdown 有多少请求，光在页面里加统计脚本会漏掉不少。直接下载 Markdown 的工具不会执行页面脚本。只统计以 `.md` 结尾的 URL 也会漏，因为普通文章地址一样可以协商出 Markdown。

所以我在选择响应格式的地方记下路径、选择结果和 User-Agent。查日志时还得留意两点。第一，命中 CDN 缓存的请求未必会到源站。第二，选中了 Markdown，也可能在后面取文件时遇到 404。真要统计成功返回的次数，还得看最终的状态码和响应类型。

<details>
<summary>把直连和协商出来的 Markdown 记在一起</summary>

如果站点接了统计服务，可以在选好格式以后这样记。`representation` 是协商结果，`analytics.track` 换成自己的日志接口。这里只取路径，查询参数不写进日志。

```ts
const { pathname } = new URL(request.url);
const index = ['/llms.txt', '/llms-full.txt'].includes(pathname);
if (index || pathname.endsWith('.md') || representation === 'markdown') {
  analytics.track('document_fetch', {
    path: pathname,
    format: index ? 'index' : 'markdown',
    userAgent: request.headers.get('user-agent'),
  });
}
```

</details>

我能从请求记录里查到有人取过《SWR 的思路和实现》，也可以自己验证拿到的正文里有没有最后一节「配置多久能生效」。至于后来有人问了一个缓存问题，回答里有没有引用这篇文章，得去看那次回答。访问日志里没有这一项。

这篇文章参考了 Evil Martians 的 [Making your site visible to LLMs and AI agents](https://evilmartians.com/chronicles/how-to-make-your-website-visible-to-llms)。如果要让编程助手把说明和配套脚本一起安装，可以看[像发布软件包一样发布 Agent Skills](/2026/agent-skills-discovery)。
