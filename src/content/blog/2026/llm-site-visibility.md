---
title: 让网站被 LLM 和 Agent 看见
description: 在这篇文章的网址后面加上 .md 就能拿到正文。可把原来的网址发给 AI，它怎么知道还有一份 Markdown？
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

在这篇文章的网址后面加上 `.md`，可以看到[这篇文章的 Markdown 版本](/2026/llm-site-visibility.md)。

其实我写博客用的就是 Markdown，发布的时候 Astro 把它转成 HTML，加上导航、文章目录、上一篇、下一篇等等。等你把网址发给一个编程助手看，有的工具又会把 HTML 转回 Markdown，把刚才加上去的东西尽量去掉。来回折腾了一遍，如果它能直接拿到我写的那份 Markdown，岂不省事？

给每篇文章多生成一个文件倒是很容易。麻烦的是，我在别的地方贴这篇文章的链接时，总不会每次都贴两个地址，再交代一句，哪个给人看，哪个给 AI 看。

另外，「看见」这个词也有点含糊。我把网址贴到对话框里，请它帮我读一下这篇文章，跟我只问一句「怎么给网站加 Markdown」，希望它在回答里提到这篇文章，差别挺大。前者连地址都有了，直接去取就好了。后者得先知道世上有这么一篇文章，再从很多篇讨论同一件事的文章里选中它。

还有人问，既然我已经把博客生成了 RSS，再提供 sitemap、Markdown 和 llms.txt，这几份东西有什么区别？

| 我手里已经有什么 | 还想知道什么 | 可以去看哪里 |
| --- | --- | --- |
| 博客地址 | 最近更新了哪些内容 | RSS |
| 网站域名 | 有哪些网页可以抓取 | sitemap |
| 一篇文章的地址 | 能不能只拿到正文 | 内容协商或者 `.md` |
| 一个很模糊的问题 | 网站上哪几篇文章可能跟这个问题有关 | 有介绍的目录，比如 `llms.txt` |
| 一套准备安装的做法 | 怎么把说明和依赖都拿到 | Agent Skills 的发现索引 |

拿到一篇文章的地址，是这里面最好验证的一种情况，就先从它说起。

## 同一个地址

可以在终端里试一下，下面两个请求的地址完全一样。

```bash
curl -i https://zhouhua.site/2026/llm-site-visibility
curl -i -H 'Accept: text/markdown' https://zhouhua.site/2026/llm-site-visibility
```

第一个请求拿到的是网页，第二个请求多带了一个 `Accept`，告诉服务器希望拿到 Markdown。服务器看了一下，正好有这么一份文件，就把它返回了。

HTTP 本来就有[内容协商](https://www.rfc-editor.org/rfc/rfc9110#section-12)的机制。客户端还可以把几种能接受的格式都列出来，排个优先级。

```text
Accept: text/markdown, text/html;q=0.9
```

这里 Markdown 的权重默认是 1，HTML 是 0.9。如果把这两个值调过来，服务器就应该优先返回 HTML。所以判断的时候光看看 `Accept` 里有没有 `text/markdown` 是不够的。

我给这个博客定的规则是，没特别说要 Markdown 的（包括只写了 `*/*` 的），照常给网页。明确要了 Markdown，而且[优先级](https://www.rfc-editor.org/rfc/rfc9110#section-12.4.2)不低于 HTML，就给 Markdown。比如只接受 `application/json`，这两种格式都不合适，就回 [406](https://www.rfc-editor.org/rfc/rfc9110#section-15.5.7)。

还有个容易漏掉的地方。前面特意让两个请求用了同一个网址，CDN 要是只按网址缓存，刚好第一个访问的是个编程助手，接下来的人用浏览器打开，看到的可能就是 Markdown 源码了。所以两种响应都带上 `Vary: Accept`，还要确认用的 CDN 实际上会把它们分开缓存。

这个站的[格式选择](https://github.com/zhouhua/blog/blob/main/src/lib/negotiate-markdown.ts)和[请求处理](https://github.com/zhouhua/blog/blob/main/src/edge/markdown-negotiate.ts)是分开的。文章在构建时就[生成了 Markdown](https://github.com/zhouhua/blog/blob/main/src/pages/%5B...slug%5D.md.ts)，取出标题和正文就可以了，连文件头里那一堆配置也不用给。如果文章存在 CMS 里，可以参考 [Vercel 的做法](https://vercel.com/blog/making-agent-friendly-pages-with-content-negotiation)，在请求时转换。

## 我自己提供的 Markdown

拿本站的例子来说，Astro 的内容集合已经把文章的文件头和正文拆开了。所以 `[...slug].md.ts` 和原来的文章路由几乎可以共用同一段取数据的代码。下面是其中生成响应的部分。

```ts
import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';

export async function getStaticPaths() {
  const posts = await getCollection('blog');
  return posts.map(post => ({ params: { slug: post.id } }));
}

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug;
  const post = slug ? await getEntry('blog', slug) : undefined;
  if (!post) return new Response('Not found', { status: 404 });

  const body = post.body?.trim() ?? '';
  const markdown = ['# ' + post.data.title, body].join('\n\n').trimEnd();
  return new Response(markdown + '\n', {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
```

标题原来写在文件头里，去掉文件头时得把标题加回来。图片又是另外一回事。比如源文件里写着 `![](./foo.png)`，构建 HTML 时，Astro 可以把图片压缩一下，换个名字，再把最终地址写到网页上。直接返回 Markdown 原文可没有这一步。站点如果只发布了处理过的图片，这个链接就找不到文件了。本站这段代码直接取正文，所以要看文章里的图，还是网页那一份更可靠。

类似的还有嵌进去的演示。比如我写一个性能比较的小工具放在文章里，网页上点一下就能看到自己的测试结果。源码里只有一个 iframe，把这行代码交给模型，并没有把我在浏览器里看到的数字也交给它。所以我更愿意在正文里把这个实验是怎么做的、哪些数据是举例、还有哪些得自己跑一遍说清楚。

## 怎么选一份返回

如果用普通的请求处理函数来写，可以把上面的逻辑和网页放到一起。下面假定只处理文章路由，两种内容都已经生成。为了看清楚几个容易出错的分支，我把 `Accept` 的处理也放进来了。这个例子按匹配范围从具体到宽泛选权重，比本站目前用的简化版多处理了一种情况。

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

  if (htmlQ === 0 || (hasExplicitType(accept, 'text/markdown') && mdQ >= htmlQ)) {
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

例如 `Accept: text/html;q=0, */*;q=1`，后面的星号看起来什么都能接受，可前面又专门排除了 HTML。对于 HTML 应该先取更具体的那一项。这也就是上面为什么单独判断了一次 `htmlQ === 0`。两种格式都不能接受时前面已经返回了 406，走到这里，剩下能给的只有 Markdown 了。

如果请求头的参数里还有带引号的字符串，或者要支持很多种媒体类型，就不必继续往这段简化的代码里加分支了，找一个能处理完整 HTTP 语法的库更省事。

自己测试时我会把预期结果跟请求头放在一起。除了通常用浏览器打开网页、明确要求 Markdown 这两种情况，剩下几行倒更容易发现问题。

| Accept | 这个例子的结果 |
| --- | --- |
| `*/*` | HTML |
| `text/html, text/markdown` | Markdown，两边同分时本站优先给明确指定的 Markdown |
| `text/markdown;q=0.5, text/html` | HTML |
| `text/html;q=0, */*;q=1` | Markdown |
| `text/markdown;q=0, text/html;q=0` | 406 |
| `application/json` | 406 |

这张表只适用于没有后缀的文章地址。直接去取 `.md` 文件，我会把它当作已经选定了格式，沿用原来的静态文件地址就可以了。举个例子，前面的 `qualityFor` 可以单独测，不用真的起一个网站。

```ts
const accept = parseAccept('text/html;q=0, */*;q=1');
console.assert(qualityFor(accept, 'text/html') === 0);
console.assert(qualityFor(accept, 'text/markdown') === 1);
```

还有一个选择是直接把 HTML 转成 Markdown。[Cloudflare 介绍过他们的转换办法](https://blog.cloudflare.com/markdown-for-agents/)。假如网站上所有的内容都是富文本，我觉得这样做挺自然。像这个博客，明明已经有一份写好的源文件，再把生成的网页逆向转换一遍，表格、代码缩进和脚注反倒还得重新检查一次。

## 谁会来要

既然只要加一个请求头就行了，所有的 AI 都会加吗？[Checkly 在 2026 年 2 月做过一次测试](https://www.checklyhq.com/blog/state-of-ai-agent-content-negotation/)，当时 Claude Code、Cursor、OpenCode 会，Codex、GitHub Copilot、Gemini CLI、Windsurf 不会。工具更新得这么快，我觉得记住这份名单没多大用，反正每次请求里都已经告诉我了。

所以我还是给 HTML 留了两个提示。一个放在网页的 `head` 里，跟以前告诉浏览器这个网站有 RSS 的方式一样，另一个放在 HTTP 响应头里，连网页都不用解析就可以看到。

```html
<link rel="alternate" type="text/markdown" href="/2026/llm-site-visibility.md">
```

```http
Link: </2026/llm-site-visibility.md>; rel="alternate"; type="text/markdown"
Vary: Accept
```

当然客户端也可以一个提示都不看，直接读 HTML。假如我把正文放到一个接口里，等浏览器执行完 JS 再去请求，那些只读 HTML 的工具，拿到的很可能就是一个空的 `<div id="root">`。所以即使做了前面这些事情，打开网页源代码，还是应该能直接读到文章，看到标题、表格、代码和能继续访问的链接。

## 只拿到 HTML 呢

我喜欢拿一篇有目录、有示例、有好几个外链的长文章做这个试验。不开浏览器，直接把返回的 HTML 存下来，搜一个只出现在正文中间的词。找不到的话，先看看它是不是在另一个接口的响应里。搜到了也得看一眼前后文，有时候搜到的是塞在脚本里的初始化数据，真正放文章的地方还是空的。

对写 HTML 的人来说，下面两段在浏览器里可以做得一模一样。

```html
<div class="title">演示</div>
<div onclick="openDemo()">在新窗口试一下</div>
```

```html
<h2>演示</h2>
<a href="/projects/es-toolkit-benchmark">在新窗口试一下</a>
```

不执行 JS，第二段仍然读得出来这里是个小标题，下面有个地址可以接着访问。再比如导航用 `nav`，正文放到 `main` 里的 `article`，代码用 `pre` 和 `code`，表格保留表头和单元格。要是全部抽成纯文本，原来一行里的「4,767,360」到底是哪个库、哪个函数跑出来的，恐怕就得靠猜了。

还有些页面，打开挺快，查看源代码，第一个标题之前却有很长一段样式、脚本和重复的导航。不同的抓取工具做清理、转换和截断的顺序不一定一样。能在浏览器里瞬间跳过的内容，换成有字数限制的工具就有可能占去大半篇幅。直接看看转换结果里还有没有最后一个小标题，比只比较 HTML 和 Markdown 各有多少 KB 有用。

这里用的 [`rel="alternate"`](https://html.spec.whatwg.org/multipage/links.html#link-type-alternate) 和 [`text/markdown`](https://datatracker.ietf.org/doc/html/rfc7763) 都是已有的约定。读者自己表示想要哪种格式，正文应该是同一篇。我不会专门判断来的是不是机器人，再给它另写一套内容。[Google 对 cloaking 的说明](https://developers.google.com/search/docs/essentials/spam-policies#cloaking)里也讲了按访问者身份提供不同内容的问题。

## 我愿意让谁看

说到这里，还有个容易混淆的地方。我愿意让你把文章发给 ChatGPT 帮你读一下，也希望有人搜索相关问题时能找到这篇文章，是不是意味着我也同意把文章拿去训练模型？

看一下 [OpenAI 对几个抓取工具的说明](https://developers.openai.com/api/docs/bots)，这几件事连用的 User-Agent 都不一样。`OAI-SearchBot` 用于搜索，`GPTBot` 用于训练，`ChatGPT-User` 可能是某个人在对话里要求它打开这个网址。最后这一类用户主动发起的访问，未必适用 `robots.txt` 里的规则。

我在本站的 [robots.txt](/robots.txt) 里写了这么几行。

```text
User-agent: *
Allow: /
Content-Signal: search=yes, ai-input=yes, ai-train=no
```

最后一行用的是 [Content Signals](https://contentsignals.org/) 的约定。它表达了我的意愿，至于对方是否照做，我控制不了。这一行也不在 [robots.txt 的标准](https://www.rfc-editor.org/rfc/rfc9309.html)里，有的检查工具看到会报一条警告。反过来，如果本来希望别人能读到，结果请求连网站都没到，还得看看 CDN 上有没有另外开了拦截爬虫的规则。

## llms.txt 有用吗

这个博客也有一份 [llms.txt](/llms.txt)。跟 [Jeremy Howard 最初的提议](https://www.answer.ai/posts/2024-09-03-llmstxt.html)稍有不同，我没有精选几篇文章，直接把博客按年份排了个目录。每篇文章一行，带一小段介绍，链接指向 Markdown 版本。发新文章的时候顺便[生成一下](https://github.com/zhouhua/blog/blob/main/src/lib/llms-txt.ts)，倒也不费事。

假如想让 AI 帮我找一篇以前写过的文章，又记不得标题了，我可以直接把这份目录发给它。至于我只给它一个域名，它会不会自己来找这份文件，就很难说了。[Google 的说明](https://developers.google.com/search/docs/appearance/ai-features)里也没有把提供这份文件作为出现在 AI 搜索结果里的条件。

要是做一个文档站，我反而会把这个目录做得短一些。比如一个库有几十个版本，每个版本都有一份很长的 API 文档。从使用者的角度看，首页最好先告诉我现在应该从哪儿开始，老版本在哪里。按 [llmstxt.org](https://llmstxt.org/) 的写法可以很简单。

```markdown
# My Project

> A tool for doing X. Built for developers who care about Y.

## Documentation

- [Quick Start](https://example.com/docs/start.md): Get up and running in 5 minutes
- [API Reference](https://example.com/docs/api.md): Full endpoint documentation

## Optional

- [Changelog](https://example.com/changelog.md): Recent updates
```

把不一定需要读的链接放到 Optional 里，工具在上下文不够的时候可以少读一些。目录里每一行的说明其实比标题难写。比如「安装」「使用」在每个版本里都一样，哪一份适合新项目，哪一份只讲从旧版迁移，补上这十几个字，才有办法少打开几个页面。

有的文档站还会提供 `/llms-full.txt`，把上面链接到的文档合在一起。一个只有十来页说明的小工具，整份下载下来，问几个问题倒是挺方便。这个博客十几年前的文章跟最近写的东西可能连题目都没什么关系，我不觉得每次读其中一篇，还有必要把其他几百篇也带上。这个配套文件也不是提供 `llms.txt` 的必要条件。

[一些检查工具](https://github.com/GoogleChrome/lighthouse/releases/tag/v13.3.0)能告诉你文件写得合不合格式。即便一项都没报错，也不能据此推断某个聊天助手已经来读过了。这个问题得拿访问记录回答。

## 值得再加几个标签吗

看到好几种类似的建议，给网页加个 `<meta name="ai-content-url">`，或者放一条专门写给 AI 的 HTML 注释。看到这种建议，我会先找一下，有哪个工具的代码在读它？比如给 HTML 增加 llms 元数据的[这个提议](https://github.com/whatwg/html/issues/11548)，提出过和已经被客户端采用显然是两回事。`/ai.txt` 和 `/.well-known/ai.txt` 也得看各自针对的是哪个提议、哪个客户端。

在网页上做一个「复制 Markdown」按钮给人用倒是有用的。读者自己挑一段文字贴进对话框，是他在点这个按钮。一个只下载了 HTML 的工具并不会因为页面上有这么个按钮就知道应该去哪里取正文。单独做一页只给 AI 看的公司介绍、在注释里藏一段希望模型引用的话，也有同样的问题。想让人引用的数据和出处，放在文章里，至少我自己还可以核对一下。

JSON-LD 要单独说一下。比如一个商品页显示的价格已经改成了 99 元，结构化数据里还是 129 元。即使某个聊天助手只读了可见的文字，[Merchant Center](https://support.google.com/merchants/answer/6069143) 等使用商品数据的服务也可能读到另一个价格。已经在用的结构化数据还是得跟页面一起更新。至于 [IndexNow](https://blogs.bing.com/webmaster/2025/5/IndexNow-Enables-Faster-and-More-Reliable-Updates-for-Shopping-and-Ads/)、[商品数据文件](https://developers.openai.com/commerce/specs/file-upload/products)或者 [UCP](https://ucp.dev/)，分别有自己的接收方和用途。给商品同步库存跟让一个工具读懂我写的博客，没必要挤在一张必做清单上。

## 从哪儿看效果

把任务拆开以后，检查起来倒很具体。先拿一个已经发布的地址，分别要求 HTML、Markdown、优先级不同的两种格式，以及两种都没要的情况。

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

按这个站点的约定，前四个应该依次返回 HTML、Markdown、HTML、Markdown，第五个返回 406。最后一个直接访问 `.md`，还可以看一下 `Link` 有没有指回网页。把这几次请求换个次序再来一遍，尤其留意经过 CDN 和没经过 CDN 时是不是一样。

要验证前面做的事情，倒是可以看看服务器的访问日志。只统计 `.md` 结尾的请求会漏掉开头第二条 curl 命令，所以我在决定返回 Markdown 的时候就记了一笔，把路径和 User-Agent 一起记下来。想检查内容协商也可以用 [acceptmarkdown.com](https://acceptmarkdown.com)。

不过，即使日志里明明白白记着有人要了这篇文章的 Markdown，也只能说明服务器把文章给了它。它有没有读，读懂了没有，最后回答问题的时候有没有用到这篇文章，光看访问量是看不出来的。

如果只能看到页面里的统计脚本，漏掉的就更多了。下面是一个可以放到服务端的例子，`representation` 是前面协商出来的结果。要是 CDN 直接返回缓存里的文件，源站就没有这条记录，得去看边缘的日志。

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

我会先把自己测试的请求、普通浏览器、搜索引擎和扫描器分开，再看剩下的请求来自哪里。User-Agent 是对方自己填的，看到一个陌生的名字，不能直接把它算作某个 AI 工具。反过来，只统计自己认识的那几个名字，新工具又会被漏掉。

如果关心的是从搜索结果来了多少访问，还可以看 Search Console 和 Bing 的 [AI Performance 报告](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/)。至于 [isitagentready.com](https://isitagentready.com) 检查的其他项目，比如 [Web Bot Auth](https://datatracker.ietf.org/doc/draft-meunier-web-bot-auth-architecture/)、MCP 和 [x402](https://www.x402.org/)，已经涉及怎么确认访问者的身份、能调用什么服务、怎么付费了。只是写几篇文章给人看，我就不打算为了多得几分把这些也做一遍了。

所以要是从一个空站开始，我会先确保不运行 JS 也可以读文章，再拿一篇做 `.md` 和内容协商，把前面几种请求都试一遍。等这个办法用到所有文章上了，`llms.txt` 才有现成的链接可填。

本文参考了 Evil Martians 的 [Making your site visible to LLMs and AI agents](https://evilmartians.com/chronicles/how-to-make-your-website-visible-to-llms)。如果想让别人把一套做法装进自己的 Agent，可以看[上一篇](/2026/agent-skills-discovery)。
