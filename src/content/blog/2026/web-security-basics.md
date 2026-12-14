---
title: Web 防护：CORS、CSRF、XSS 和响应头
description: 浏览器报了跨域错误，后台却显示修改成功。一次改昵称的请求，能把 CORS、CSRF 和 XSS 区分开。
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

那刚才的请求到底是成功了还是失败了？

对后台来说，收到请求，把新昵称写进数据库，返回 200，事情已经做完了。对页面里的 JavaScript 来说，浏览器不允许它读取这个响应，`fetch` 确实失败了。这两件事情可以同时发生。

## 请求发出去了吗

假设页面在 `https://www.example.com`，接口在 `https://api.example.com`。这两个地址只有前面的几个字母不同，已经是两个源了。浏览器判断是否同源，要看协议、主机名和端口。

如果用普通表单能提交的那种 POST，没有额外的请求头，浏览器可以直接把请求发出去。等响应回来了，再看服务器有没有允许这个源的脚本读取。这就是开头那种情况。

换成 `application/json`，或者多带一个 `X-CSRF-Token`，情况又不一样了。浏览器通常会先发一个 OPTIONS 请求，问服务器允不允许这个源用这种方法、带这些请求头。预检没通过，后面真正修改昵称的请求就不会发出去。

所以看到同样的 CORS 报错，我会先打开 Network 看一下，失败的是 OPTIONS，还是已经有一条 POST 了。

前端用 Axios 跨源请求并且需要带 Cookie，可以设置 `withCredentials: true`。Cookie 本身的域名、SameSite 等条件还得满足。接口如果允许上面这个网站读取带凭证的响应，可以返回下面的头。

```http
Access-Control-Allow-Origin: https://www.example.com
Access-Control-Allow-Credentials: true
Vary: Origin
```

如果管理后台也要调这个接口，就把两个源放在允许名单里，核对请求的 `Origin` 以后返回对应的那一个。这里有个容易弄反的地方，带凭证的请求如果返回 `Access-Control-Allow-Origin: *`，浏览器反而不会把响应交给页面。真正把权限放得太宽的做法是，随便哪个源来，都把它原样填回去，还允许带凭证。[MDN 上有更完整的例子](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)。

前端和网关的代码放在一起看比较方便。这里的 `NewCORSMiddleware` 是项目里的封装，例子里只给两个页面开权限。本地联调时再按需加上带端口的 localhost 地址。

```go
corsMiddleware := NewCORSMiddleware(CORSConfig{
  AllowedOrigins: []string{
    "https://www.example.com",
    "https://admin.example.com",
  },
  AllowAll: false,
})
h.Use(corsMiddleware.Middleware())
```

```ts
const client = axios.create({
  baseURL: 'https://api.example.com',
  timeout: 10_000,
  withCredentials: true,
});
```

注意，这里的名单里没有 `api.example.com`。要填的是发起请求的页面所在的源。开发机上 `http://localhost:3000` 能访问，换成 `http://localhost:3005` 又不行了，往往就是第二个端口没有配进去。

比如页面准备发一个带 CSRF 请求头的 POST，预检时浏览器关心的是这几个值。

```http
OPTIONS /api/profile HTTP/1.1
Host: api.example.com
Origin: https://www.example.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: content-type,x-csrf-token
```

服务端同意这个组合，响应里就得有相应的说明。

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://www.example.com
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE
Access-Control-Allow-Headers: Content-Type, X-CSRF-Token
Access-Control-Max-Age: 600
Vary: Origin
```

这里的 600 是允许浏览器把这次预检的结果缓存一段时间。因此调试时，第一次能看到 OPTIONS，连续点几次保存又没有了，未必是前端换了种发请求的方式。真正的 POST 返回时仍然要带对应的跨源响应头。

## 读不到也有用

假如我只想让你的昵称发生变化，根本不关心接口返回了什么呢？开头那个例子已经说明，有些请求可以先发出去。只要浏览器按 Cookie 的规则带上了登录凭证，服务端又只凭这个判断是不是你本人操作的，修改就有可能成功。

这就涉及 CSRF 了。比如同一个网站的前端和接口，可以约定修改数据时，除了浏览器自动带上的会话 Cookie，还要有一个跟当前会话绑定的随机值，由页面主动放进请求头里。

有服务端会话的话，可以由服务端保存并校验这个值。我们用过的另一种做法叫 Double Submit Cookie，另外发一个页面能读的 CSRF Cookie，前端把它的值再带回来。下面是同源部署时的例子，`client` 只用来访问自己的接口。

```ts
function getCsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|; )csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

client.interceptors.request.use((config) => {
  const method = (config.method ?? 'get').toLowerCase();
  if (['get', 'head', 'options'].includes(method)) return config;
  const token = getCsrfToken();
  if (token) config.headers.set('X-CSRF-Token', token);
  return config;
});
```

这里能被 `document.cookie` 读出来的是 CSRF token，登录用的 Cookie 还是可以设成 `HttpOnly`。服务端得检查两个值都存在、内容一致。如果用无状态的双提交方案，[OWASP 建议](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)给 token 签名并绑定到当前会话，以免只比较两个相同的值。

再回到前面的两个子域名。如果 API 设置的 Cookie 只属于 `api.example.com`，`www.example.com` 上的脚本自然也读不到它。这时候可以在接口响应里把 CSRF token 交给允许访问的前端，没必要为了读它就把登录 Cookie 的作用范围扩大到所有子域。

另外，GET 不用来修改数据。`SameSite`、`Origin` 和 `Sec-Fetch-Site` 也能帮忙判断哪些请求应该拒绝。这里说的同站跟前面的同源还不一样，刚才那两个 HTTPS 地址就是同站、不同源。

## 第一个 token 从哪儿来

上面的请求拦截器会在提交时读 Cookie。如果用户是从收藏夹直接进了编辑页，还没调用过任何接口就点了保存，哪里去读这个 Cookie 呢？可以在第一次打开页面的时候就发，也可以约定一个专门的接口，请求以后才允许提交。下面是后一种方案里的一部分配置，签名和会话绑定在中间件内部完成。

```go
csrfMiddleware := NewCSRFMiddleware(CSRFConfig{
  ExcludePaths: []string{
    "/api/csrf-token", // 只负责获取 token 的 GET
    "/health",         // 只读探活
  },
  SecureCookie: true,
  SameSite:     "Lax",
})
h.Use(csrfMiddleware.Middleware())
```

登录之前还没有正式的用户会话，有些项目会把登录接口也加进这个数组里。可登录本身也会改变浏览器里的状态，不能因为没有登录，就推论一定不用防 CSRF。可以先建立一个临时会话，登录成功后更换会话标识，重新发跟新会话对应的 token。

还有一种情况，编辑页面开了一个下午，用户在另一个标签页里退出又登录了。下午写好的内容一提交，校验失败。这时候得区分登录失效、当前用户已经变了、仅仅是页面里那一份 token 过期。前面两种情况，未经确认就把刚才的表单用新账号再提交一次，显然不太合适。

## 昵称里有个小于号

有个人把自己的昵称改成了 `<strong>张三</strong>`，显示出来应该是什么样的？我认为就该原样显示这串字符。如果看到的是加粗的「张三」，说明页面已经把用户填写的内容当 HTML 解释了。

内容存进数据库，别人打开个人资料时才显示出来，可能产生存储型 XSS。搜索词从请求参数里取出来，直接拼回页面，是反射型 XSS 的常见来源。前端自己从地址里取一段内容塞进 `innerHTML`，甚至可以完全不经过服务器。

昵称当普通文本显示就可以了。文章简介如果真的要支持一部分富文本，就得先约定允许哪些标签和属性。用 React 写，两种情况放在一起看，区别很明显。

```tsx
// React 默认转义——这是日常该走的路
function Title({ title }: { title: string }) {
  return <h1>{title}</h1>;
}

// 富文本：消毒后再进 dangerouslySetInnerHTML
import DOMPurify from 'dompurify';

function SafeDescription({ html }: { html: string }) {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u'],
    ALLOWED_ATTR: ['class'],
  });
  return <div dangerouslySetInnerHTML={{ __html: clean }} />;
}
```

一旦不该执行的脚本已经在自己的页面里跑起来，前面那个 CSRF token，正常的 JS 读得到，它也读得到。`HttpOnly` 可以让脚本读不到登录 Cookie 的内容，浏览器发请求的时候却仍然会带上它。

这里有个很容易忽略的区别。业务上规定昵称最多二十个字，服务端当然得校验长度。可是一个小于号在文章里很可能就是正文的一部分，特别是我这个博客里还有这么多 HTML 和 JSX 的例子，在保存时把它们全删了，这篇文章就没法看了。

| 用户提交的内容 | 最后放在哪里 | 需要留意什么 |
| --- | --- | --- |
| 昵称、搜索词 | 普通文本节点 | 用框架的文本插值或 `textContent` |
| 一篇代码教程 | `pre`、`code` 里的文本 | 标签本身也要能原样显示 |
| 富文本简介 | HTML 片段 | 限定标签、属性和链接协议，清理完再渲染 |
| 个人主页地址 | 链接的 `href` | 除了属性转义，还要限制可以接受的 URL 协议 |
| 当前页面的查询参数 | 前端生成的 DOM | 跟从后端取到的字符串一样对待 |

还有个实际问题，同一份昵称，资料页可能是 React 渲染，管理后台的导出预览却是老代码拼出来的 HTML。只检查前面一个页面，即便这个页面从来没用过 `dangerouslySetInnerHTML`，也说明不了后面的页面会怎么处理。

## 哪些脚本可以执行

比如一个页面只用自己站点的脚本，接口都在 `api.example.com`，也不需要被别的页面嵌进去，可以从下面这份 [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP) 开始试。

```http
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self'; connect-src 'self' https://api.example.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

`Report-Only` 阶段先看浏览器控制台，哪些正常的功能也会被拦住。比如统计脚本从哪里加载，图片用的是哪个 CDN，开发环境有没有 WebSocket。内联脚本可以用每次响应随机生成的 nonce 或者固定内容的哈希。核对完再换成 `Content-Security-Policy`，才会真正执行限制。

`frame-ancestors 'none'` 限制了别人把整个页面嵌进 iframe。类似的老写法是 `X-Frame-Options: DENY`。自己的后台也需要嵌这个页面的话，可以分别改成 `'self'` 和 `SAMEORIGIN`。

把前面的示例放进网关里，大概会有这样一份配置。这里允许访问 HTTPS 接口和 WebSocket，`{random}` 表示每次响应重新生成的随机值，不能把这个占位符原样发出去。需要内联执行的 script 标签也得用上这一次对应的 nonce。

```go
SecurityHeadersConfig{
  CSPDirectives: map[string][]string{
    "default-src":     {"'self'"},
    "script-src":      {"'self'", "'nonce-{random}'"},
    "style-src":       {"'self'"},
    "img-src":         {"'self'", "data:", "https:"},
    "connect-src":     {"'self'", "https://api.example.com", "wss://api.example.com"},
    "frame-ancestors": {"'none'"},
    "base-uri":        {"'self'"},
    "form-action":     {"'self'"},
  },
  CSPReportOnly: cfg.Mode == "debug",
}
```

| 指令 | 页面上可以找一个什么例子来试 |
| --- | --- |
| `default-src` | 没有另外指定来源的那几类资源 |
| `script-src` | 自己打包的 JS、统计脚本、内联初始化代码 |
| `style-src` | 样式文件和运行时插进去的样式 |
| `img-src` | 头像、图片 CDN 和内嵌的小图片 |
| `connect-src` | 接口请求、埋点、WebSocket |
| `frame-ancestors` | 上级页面是否可以把本站嵌进去 |
| `base-uri` | 页面里的 base 能不能把相对路径指向别处 |
| `form-action` | 表单能往哪里提交 |

比如自己有一个文章预览页，要把它放到编辑器的 iframe 里，应该去看预览页的 `frame-ancestors`，也要看编辑器页面自己允不允许加载这个 frame。一个是「我能被谁嵌」，另一个是「我能嵌谁」。只改其中一个，另一边仍然可能拒绝。

## 顺便配的几个头

```http
X-Content-Type-Options: nosniff
```

比如 JS 文件被错误地当作纯文本返回，设置 `nosniff` 以后，浏览器会拒绝把它当脚本执行。所以文件服务也要把 `Content-Type` 配对，上传的文件还得单独校验。

```http
Referrer-Policy: strict-origin-when-cross-origin
```

比如从重置密码的页面点一个外链，用这个策略，跨源跳转到另一个 HTTPS 网站时，`Referer` 里只有源，没有后面的路径和参数。不过同源请求仍然可能带上完整地址，敏感信息还是尽量别放进 URL。

```http
Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=()
```

一个改昵称的页面用不着摄像头、麦克风和定位，关掉没什么问题。换成拍照上传头像，摄像头就可能要重新考虑了。至于要求浏览器以后只用 HTTPS 访问本站的 HSTS，放在[介绍 HTTPS 的文章](/2026/https-concepts)里一起讲。

比如先在 HTTPS 响应里给浏览器一个短期的要求。

```http
Strict-Transport-Security: max-age=604800
```

如果还要加 `includeSubDomains`，得看这行头是哪个域名发的。在 `www.example.com` 上设置，只能影响它自己和它下面的子域名，管不到旁边的 `api.example.com`。在 `example.com` 上设置，则连那些可能已经很久没人维护的老站点也一起管了。

## 顺序也有关系

比如一个需要登录才能改资料的页面，中间件大致可以这么放。具体顺序还要看框架怎样处理提前返回的响应，以及 CSRF 中间件在哪里取得会话。

```go
h.Use(securityHeadersMiddleware.Middleware())
h.Use(corsMiddleware.Middleware())
h.Use(rateLimiter.Middleware())
h.Use(sessionMiddleware.Middleware())
h.Use(csrfMiddleware.Middleware())
router.Register(h)
```

这里让设置响应头的代码在外层运行，业务出错时也有机会把头带上。CORS 处理完合法预检可以直接返回。如果限流放在它后面，预检本身就没有算在这次限流里，需要在网关外层另行考虑。假如限流放在最前面，也得想想 429 是由谁返回，前端到底能不能读到。

最后回到开头那个请求。在网关上，OPTIONS 预检得能先得到答复，不能要求它先带上登录凭证和 CSRF token。真正的修改请求，登录、权限和 CSRF 该检查的都得检查。还有个细节，有时正常响应都带了正确的 CORS 头，偏偏 401 和 403 没带，前端想告诉用户「请重新登录」，拿到的却又是一个跨域错误。

## 怎么检查

下面几次请求，拿自己的测试环境替换示例域名就可以了。第一组看允许访问的页面和其他页面拿到的响应头有什么区别，第二组看预检。最后一个请求直接访问网页，CSP 要配在这个页面的响应上，单给返回 JSON 的 API 加上它，管不到另外一个域名里的网页。

```bash
api=https://api.example.com
for origin in https://admin.example.com https://other.example; do
  curl -sS -D - -o /dev/null -H "Origin: $origin" "$api/health"
done

curl -sS -D - -o /dev/null -X OPTIONS \
  -H 'Origin: https://www.example.com' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,x-csrf-token' \
  "$api/api/profile"

curl -sS -D - -o /dev/null https://www.example.com/
```

`curl` 可以帮我们看服务器说了什么，可它不会像浏览器一样执行同源策略。至于 CSRF，我会在测试环境里用一个已经登录的测试账号，保留一条能成功的修改请求做对照，每次只改变一个条件。

| 改动 | 要看的结果 |
| --- | --- |
| 不提交 CSRF 请求头 | 需要保护的写操作没有生效 |
| 换成另一次会话的 token | 即使格式相同也不能通过 |
| 保持会话和 token 正确，账号没有编辑权限 | 仍然不能改别人的资料 |
| 正常提交包含尖括号的昵称 | 资料页和后台都把它当作普通文字显示 |
| 让登录失效 | 前端能区分 401 和网络错误 |

第一项测试如果连登录 Cookie 也一起去掉了，得到一个 401，只能说明没有登录不让改，CSRF 校验有没有生效仍然不知道。

其他响应头可以对照 [OWASP Secure Headers](https://owasp.org/www-project-secure-headers/) 查看。
