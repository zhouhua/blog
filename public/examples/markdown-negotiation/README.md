# 同一个 URL 返回 HTML 或 Markdown

[正文](https://zhouhua.site/2026/llm-site-visibility) · [选择函数](./select.mjs) · [请求对照](./check.mjs)

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/zhouhua/blog.git
cd blog
git sparse-checkout set public/examples/markdown-negotiation
cd public/examples/markdown-negotiation
```

在 Node.js 24 下运行。第一条命令只检查九组固定输入，第二条还会向指定的文章地址发九次 GET 请求。

```bash
node check.mjs
node check.mjs https://zhouhua.site/2026/llm-site-visibility
```

| 列名 | 含义 |
| --- | --- |
| accept | 请求的 Accept 头 |
| example | 本目录示例函数的选择 |
| original | 改稿时本地 Astro 站点的实际返回值，保留作对照 |
| actual | 本次传入的网址实际返回的媒体类型，非 200 时记录状态码 |
| vary、link | Vary 响应头和是否有 Link 响应头 |

脚本只断言示例选择函数的结果。远端站点可能有自己的策略，输出差异便于人工核对。要验证缓存行为还需检查 CDN 的配置及响应正文。

示例只解析这组输入使用的媒体范围和 q 值。约定未指明时优先 HTML，两者同分且明确请求 Markdown 时优先 Markdown，都无法接受时返回 406。完整的 HTTP 语法、同类型重复条目和带引号的媒体参数不在示例范围内。
