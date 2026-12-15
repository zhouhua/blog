---
title: 从一次改昵称的请求看 CORS、CSRF 和 XSS
description: 浏览器报跨域错误，昵称却已经改了。用四次本地请求观察浏览器和服务端各自看到了什么，再看会话校验、页面渲染和响应头分别管哪一步。
tags:
  - 安全
  - Web
  - 前端
category: 技术
hero: ./web-security-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/w7ZyuGYNpRQ?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-05-08 10:53:21
---

改个昵称，点保存，浏览器报了跨域错误。刷新一下页面，昵称居然已经改过来了。

碰到这种情况，我会先看一下浏览器的 Network 面板，里面有没有一条真正修改昵称的 POST。要是不看这一眼，页面上那个「保存失败，请重试」很可能会让人把已经做成的事再做一遍。

## 三次报错，哪几次写入了数据？

我用 Node.js 在本机起了两个 HTTP 服务。一个返回网页，一个接收表单，地址都是 `127.0.0.1`，端口不同，所以浏览器把它们当作两个源。为了只看跨源请求的行为，测试不带 Cookie。服务端每收到一次 POST，就给这组实验的写入次数加一。

下面是我用 Chrome 实际跑出来的结果。

| 请求和响应条件 | 接口收到的请求 | 模拟写入次数 | 页面里的 fetch |
| --- | --- | ---: | --- |
| 普通表单，响应没允许跨源读取 | POST | 1 | TypeError |
| JSON，预检没获许可 | OPTIONS | 0 | TypeError |
| JSON，预检通过，POST 响应没允许跨源读取 | OPTIONS、POST | 1 | TypeError |
| JSON，预检和 POST 响应都允许 | OPTIONS、POST | 1 | 200 |

[完整示例](https://github.com/zhouhua/blog/blob/main/public/examples/web-lab/cors.mjs)只用 Node.js 内置模块，运行 `node cors.mjs`，打开终端里打印出来的本地地址就可以试。表格第二列来自接口服务的请求记录。前三次页面都没拿到保存结果，其中第二次连 POST 都没发。

第一行和第三行的接口都返回了 200，页面里的 JavaScript 却读不到这个 200。还好改两次昵称，结果大概也一样。要是点的是「新增一条记录」，第二次点保存之前，我就得先确认上一次的结果了。

## 同源和同站有什么区别？

浏览器判断两个地址是否[同源](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy)，看协议、主机名和端口。判断是否[同站](https://web.dev/articles/same-site-same-origin)，在下面这些例子里只看协议和可注册域名。

假设页面地址是 `https://www.example.com/settings`，拿几种地址对照一下。

| 请求目标 | 同源 | 同站 |
| --- | --- | --- |
| `https://www.example.com/api` | 是 | 是 |
| `https://www.example.com:8443/api` | 否 | 是 |
| `https://api.example.com/profile` | 否 | 是 |
| `http://www.example.com/api` | 否 | 否 |
| `https://example.net/api` | 否 | 否 |

同源策略限制一个源的脚本读取另一个源的数据。这里为什么要特别强调「读」？表单本来就可以提交给另一个网站，链接也能指向别的网站。浏览器允许页面发起这些操作，跟要不要把对方返回的内容交给当前页面里的脚本，是两个决定。

## CORS 允许谁读取响应

[CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) 允许服务器告诉浏览器，哪些来源的脚本可以读取这个响应。一部分请求在发出去之前，浏览器还会先问一下服务器，这个源能不能用这种方法、带这些请求头。

比如页面在 `https://www.example.com`，接口在 `https://api.example.com`。前面第一行用 `URLSearchParams` 提交普通表单，没有额外的自定义请求头，浏览器可以直接发出 POST。换成 `Content-Type: application/json`，或者加一个 `X-CSRF-Token` 请求头，通常就需要先发一次 OPTIONS 预检。

```http
OPTIONS /api/profile HTTP/1.1
Host: api.example.com
Origin: https://www.example.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: content-type,x-csrf-token
```

这份请求里没有新昵称。浏览器只告诉服务端，哪个源想发 POST，还要带上哪些请求头。如果服务器不允许，真正的修改请求就不发了，这就是实验的第二行。

如果允许这个页面带凭证提交，服务端可以这样答复预检。

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://www.example.com
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: POST
Access-Control-Allow-Headers: Content-Type, X-CSRF-Token
Access-Control-Max-Age: 600
Vary: Origin
```

如果预检通过，浏览器就可以发 POST。预检结果还能暂时缓存，所以连续点几次保存，有可能只看到一次 OPTIONS。可是每一次 POST 返回时，浏览器仍然要判断能不能把这次的响应交给页面脚本，这也就是第三行为什么还能报错。

假如允许上面的页面带 Cookie 读取结果，实际响应里要有下面几行。

```http
Access-Control-Allow-Origin: https://www.example.com
Access-Control-Allow-Credentials: true
Vary: Origin
```

这里填的是发起请求的页面所在的源。带凭证时不能用 `*`。如果有几个前端都可以访问，服务端核对过允许名单，再返回对应的那个源。响应会随 `Origin` 变化，所以缓存也要区分这个请求头。

这里还要留意 401 和 403。假如只有成功的响应带了跨源响应头，用户登录一过期，前端想提示他重新登录，拿到的却还是一个跨域错误。

<details>
<summary>跨源请求带 Cookie 时，前后端分别配什么？</summary>

前端用 Axios 时，`withCredentials` 要配在发给这个 API 的客户端上。

```ts
import axios from 'axios';

const client = axios.create({
  baseURL: 'https://api.example.com',
  timeout: 10_000,
  withCredentials: true,
});
```

服务端可以把允许访问的源集中列出来。这里和下文的 Go 代码用自定义中间件示意，配置类型和构造函数都由项目提供。

```go
corsMiddleware := NewCORSMiddleware(CORSConfig{
  AllowedOrigins: []string{
    "https://www.example.com",
    "https://admin.example.com",
  },
  AllowAll: false,
})
```

这个列表只决定允许哪些源读取响应。中间件还得按上面的预检响应放行 POST 和两个请求头，并在预检和实际响应里都返回 `Access-Control-Allow-Credentials: true`。

</details>

## 请求确实是用户想发的吗？

回到第一行。假如有人只希望我的昵称发生变化，他根本不需要读到响应。只要浏览器按 Cookie 的规则带上了登录凭证，服务端又只凭这份凭证决定要不要执行修改，这个请求就可能生效。

这就是做 CSRF 防护时要解决的问题。对于自己维护会话的站点，我倾向于让服务端生成一个跟当前会话绑定的随机值。页面从服务端拿到这个值，提交修改时通过请求头带回来。服务端在写数据之前校验，缺少或者对不上就拒绝。

这个随机值解决的正是 Cookie 自动发送带来的问题。别的网站即使能让浏览器带上会话 Cookie，也不应该有办法读到当前会话的随机值。前提是提供这个值的接口只允许可信页面读取，服务端也确实会拒绝缺少它的写请求。

这里有三个容易混淆的地方。

第一，`credentials: 'include'` 表示这次跨源请求希望携带凭证，具体 Cookie 还要满足域名、路径、SameSite 等条件。上面两个地址同站、不同源，CORS 和 Cookie 判断的范围不一样。

第二，第一个 CSRF token 从哪儿来？可以在首次输出页面时给，也可以让前端先向 API 请求一次。假如 Cookie 只属于 `api.example.com`，`www.example.com` 上的脚本读不到它。可以把 CSRF token 通过允许该前端读取的接口响应交给它，登录 Cookie 仍然设为 `HttpOnly`。

第三，有些系统用另一份可读 Cookie 保存 CSRF token，由前端再放到请求头里。这种双提交方式还得看服务端怎么校验。[OWASP 的建议](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#signed-double-submit-cookie-recommended)是给 token 签名并绑定到当前会话。仅比较请求头和 Cookie 里的两个值是否相等，少了对来源的验证。

<details>
<summary>同源接口怎样用 Axios 提交 CSRF token？</summary>

换成页面和 API 同源的情形。登录 Cookie 仍然设成 `HttpOnly`，另外一份 `csrf_token` 允许页面读取。这个客户端只用来请求本站接口。

```ts
import axios from 'axios';

const client = axios.create({ baseURL: '/api' });

function getCsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|; )csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

client.interceptors.request.use((config) => {
  const method = (config.method ?? 'get').toLowerCase();
  if (['get', 'head', 'options'].includes(method)) return config;
  const target = new URL(client.getUri(config), location.href);
  if (target.origin !== location.origin) throw new Error('接口必须同源');
  const token = getCsrfToken();
  if (!token) throw new Error('缺少 CSRF token');
  config.headers.set('X-CSRF-Token', token);
  return config;
});
```

拦截器负责把值带过去。验证签名、检查它属于哪次登录、拒绝无效请求，这三件事都在服务端做。

</details>

登录、退出和切换账号都可能让之前打开的页面拿着旧 token。假如我在一个标签页里写好了资料，在另一个标签页里切换了账号，这时原页面保存失败，我可不希望它刷新一下 token，就把资料提交到新账号上。

## 昵称应该怎样显示

有个人把自己的昵称改成了 `<strong>张三</strong>`，显示出来应该是什么样的？我认为就该原样显示这串字符。如果看到的是加粗的「张三」，说明页面已经把用户填写的内容当 HTML 解释了。

内容存进数据库，别人打开个人资料时才显示出来，可能产生存储型 XSS。搜索词从请求参数里取出来，直接拼回页面，是反射型 XSS 的常见来源。前端自己从地址里取一段内容塞进 `innerHTML`，甚至可以完全不经过服务器。

昵称当普通文本显示就可以了。文章简介如果真的要支持一部分富文本，就得先约定允许哪些标签和属性。用 React 写，两种情况放在一起看，区别很明显。

```tsx
import DOMPurify from 'dompurify'

function Title({ title }: { title: string }) {
  return <h1>{title}</h1>
}

function Description({ html }: { html: string }) {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u'],
    ALLOWED_ATTR: [],
  })
  return <div dangerouslySetInnerHTML={{ __html: clean }} />
}
```

昵称里出现了加粗的字，只能说明普通文本被当成了 HTML。能不能执行脚本，还要看输入经过了什么处理，最后插到了页面的哪个位置。[防止 XSS](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) 时，同一份输入可能需要检查好几个地方。

| 用户提交的内容 | 最后放在哪里 | 需要留意什么 |
| --- | --- | --- |
| 昵称、搜索词 | 普通文本节点 | 用框架的文本插值或 `textContent` |
| 一篇代码教程 | `pre`、`code` 里的文本 | 标签本身也要能原样显示 |
| 富文本简介 | HTML 片段 | 限定标签、属性和链接协议，清理完再渲染 |
| 个人主页地址 | 链接的 `href` | 除了属性转义，还要限制可以接受的 URL 协议 |
| 当前页面的查询参数 | 前端生成的 DOM | 跟从后端取到的字符串一样对待 |

还有个实际问题，同一份昵称，资料页可能是 React 渲染，管理后台的导出预览却是老代码拼出来的 HTML。只检查前面一个页面，即便这个页面从来没用过 `dangerouslySetInnerHTML`，也说明不了后面的页面会怎么处理。

一旦不可信的脚本在自己的页面里执行，正常 JavaScript 能读到的 CSRF token，它往往也能读到。`HttpOnly` 可以限制脚本直接读取登录 Cookie 的值，浏览器发请求时却仍然会带上它。关于这两种风险的区别，在[登录凭证放哪里更安全](/2026/auth-token-storage)里单独展开了。

## CSP 能限制什么

前面的 CORS 响应头由接口返回，说明哪些页面可以读取这个响应。[内容安全策略（CSP）](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) 则由返回网页的服务器告诉浏览器，这张页面可以从哪些地方加载脚本、向哪些地址发起连接。

假如资料页只需要自己的脚本，数据来自另一个源，可以先看其中两条指令。

```http
Content-Security-Policy: script-src 'self'; connect-src 'self' https://api.example.com
```

第一条限制脚本来源，第二条限制 `fetch` 等连接的目标。现在资料页想读取 API 的响应，需要两边都同意。页面的 CSP 得允许连接这个 API，API 的 CORS 响应头也得允许页面读取结果。

还有个容易弄反的地方。编辑页想用 iframe 嵌一个预览页，编辑页的 `frame-src` 管「我能嵌谁」，预览页的 `frame-ancestors` 管「谁能嵌我」。两条规则分别放在两个页面上。

这些限制能减少出错以后的影响，没法替代对输入的正确处理。哪怕脚本被拦住了，把用户填的昵称显示成了一段加粗文字，页面依然做错了。

<details>
<summary>先观察 CSP 会拦下哪些资源</summary>

把策略放进 `Content-Security-Policy-Report-Only`，可以在浏览器控制台看哪些资源违反了这份策略。它本身不会拦截，原本已经生效的策略仍然生效。

```http
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self'; connect-src 'self' https://api.example.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

如果页面还要运行一段内联脚本，可以给这段脚本加 nonce。下面的 `nonce` 要在每次返回 HTML 时用安全随机数生成，模板里对应的 `<script nonce="…">` 用同一个值。

```go
headers := SecurityHeadersConfig{
  CSPDirectives: map[string][]string{
    "default-src":     {"'self'"},
    "script-src":      {"'self'", "'nonce-" + nonce + "'"},
    "style-src":       {"'self'"},
    "img-src":         {"'self'", "data:", "https:"},
    "connect-src":     {"'self'", "https://api.example.com", "wss://api.example.com"},
    "frame-ancestors": {"'self'"},
    "base-uri":        {"'self'"},
    "form-action":     {"'self'"},
  },
  CSPReportOnly: cfg.Mode == "debug",
}
```

下面几项也可以直接交给 Nginx。这里假定网页不需要定位、麦克风和摄像头，也不允许其他源嵌入。

```nginx
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
```

比如 JS 文件被错误地当作纯文本返回，设置 `nosniff` 以后，浏览器会拒绝把它当脚本执行。所以文件服务也要把 `Content-Type` 配对，上传的文件还得单独校验。

`Referrer-Policy` 管的是浏览器访问下一个地址时会带上多少来源信息。按上面的设置，从重置密码的页面点一个外链，跨源跳转到另一个 HTTPS 网站时，`Referer` 里只有源，没有后面的路径和参数。不过同源请求仍然可能带上完整地址，敏感信息还是尽量别放进 URL。

</details>

## 这次请求该怎么检查

实际接入时，CORS、登录校验和 CSRF 校验经常分散在网关和业务服务里。预检要能先得到答复，不能指望 OPTIONS 已经带了登录 Cookie 和 CSRF token。到了真正修改数据的 POST，这些检查又都不能省。

<details>
<summary>Go 服务里怎样安排中间件的顺序？</summary>

假设框架按注册顺序处理请求，CSRF 校验依赖当前会话。这里排除的两个路径只提供 GET 接口，不要在同一路径上再注册写操作。

```go
csrfMiddleware := NewCSRFMiddleware(CSRFConfig{
  ExcludePaths: []string{
    "/api/csrf-token", // 只负责获取 token 的 GET
    "/health",         // 只读探活
  },
  SecureCookie: true,
  SameSite:     "Lax",
})
```

```go
h.Use(securityHeadersMiddleware.Middleware())
h.Use(corsMiddleware.Middleware())
h.Use(rateLimiter.Middleware())
h.Use(sessionMiddleware.Middleware())
h.Use(csrfMiddleware.Middleware())
router.Register(h)
```

CORS 中间件先处理预检，真正的 POST 才会继续走到会话和 CSRF 校验。这样即使登录已经失效，允许访问的页面也有机会读到 401。

</details>

我会把一条已经登录、确实能修改成功的请求留作对照，在测试环境里每次只改一个条件。

| 改动 | 要看的结果 |
| --- | --- |
| 不提交 CSRF 请求头 | 需要保护的写操作没有生效 |
| 换成另一次会话的 token | 即使格式相同也不能通过 |
| 保持会话和 token 正确，账号没有编辑权限 | 仍然不能改别人的资料 |
| 正常提交包含尖括号的昵称 | 资料页和后台都把它当作普通文字显示 |
| 让登录失效 | 前端能区分 401 和网络错误 |

第一项测试如果连登录 Cookie 也一起去掉了，得到一个 401，只能说明没有登录不让改，CSRF 校验有没有生效仍然不知道。

<details>
<summary>用 curl 对照两个来源，再单独发一次预检</summary>

把域名换成自己的测试环境。前两次查同一个接口，只有允许名单里的来源应该拿到对应的 `Access-Control-Allow-Origin`。接着模拟预检，最后查网页上的 CSP。

```bash
api=https://api.example.com
for origin in https://admin.example.com https://other.example; do
  curl -sS -D - -o /dev/null -H "Origin: $origin" "$api/api/profile"
done

curl -sS -D - -o /dev/null -X OPTIONS \
  -H 'Origin: https://www.example.com' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,x-csrf-token' \
  "$api/api/profile"

curl -sS -D - -o /dev/null https://www.example.com/
```

</details>

再把这几条请求放回浏览器里试一次。`curl` 能看清服务端返回了哪些响应头，至于 JavaScript 最后能不能读到这个响应，还得让浏览器做一次判断。

开头那个保存按钮，我最后会检查两件事。服务端有没有把昵称改掉，页面有没有把这次操作的结果正确告诉用户。如果只根据前端报错判断保存失败，第一张表里就有两行会判断错。
