---
title: 登录凭证放哪更安全
description: 点了退出登录，别人之前复制走的 token 还能用吗？这个问题光在浏览器里解决不了。
tags:
  - 鉴权
  - JWT
  - 安全
  - Cookie
  - XSS
  - CSRF
  - Web
category: 技术
hero: ./auth-token-storage-hero.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@flyd2069?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">FlyD</a> on <a href="https://unsplash.com/photos/mT7lXZPjk7U?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-10-24 00:50:00
---

我在手机上点了一下「退出所有设备」，家里电脑上的浏览器还开着，怎么让它也退出呢？

我们可以在手机上把 Cookie 删掉，可是删不掉家里电脑上的 Cookie。换成 `localStorage` 也一样。其实连家里电脑上打开的那个页面都不一定需要马上发生什么变化，等它下一次来请求数据，服务器告诉它你得重新登录了，就可以了。（如果要求已经显示出来的内容也马上消失，那还得另外通知它。）

所以我觉得讨论登录凭证放在哪里，最好再多问一句，用户退出的时候打算把什么东西删掉？

## 删掉一条记录

如果网站的前后端都是自己做的，我比较喜欢一个很老的办法。用户登录成功，服务端生成一串足够长、随机的 session id，把它跟用户、登录设备和过期时间的对应关系存下来，浏览器里只放这个 id。

```
Set-Cookie: __Host-session=abc123; HttpOnly; Secure; SameSite=Lax; Path=/
```

同一个用户在手机和电脑上各登录一次，服务端就有两条记录。在手机上退出，删掉手机的那一条。退出所有设备，两条都删。甚至可以在手机上列出最近登录过的设备，让用户把家里那台电脑单独踢掉。

登录成功时要新生成一个 id，不能沿用登录前浏览器传过来的那个。权限发生变化，比如刚做完二次认证，也可以再换一次。前端反而不用专门去取这个 id 了，像下面这样发请求就行了。

```ts
async function login(email: string, password: string) {
  await fetch('/api/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

async function fetchProfile() {
  const res = await fetch('/api/me', { credentials: 'include' });
  return res.json();
}
```

## 如果用 JWT 呢

每个请求都要拿着 id 去查一下用户，似乎有点浪费。把用户 id 和过期时间直接写进 JWT，服务端签个名，下次请求的时候验一下签名和有效期，不就可以省掉这次查询了吗？

确实可以。比如家里的电脑刚拿到一个七天有效的 JWT。一分钟以后，我在手机上点了「退出所有设备」。再过一分钟，电脑来请求数据，签名还是对的，离过期还有六天二十三小时五十八分钟。服务器判断的条件跟两分钟前完全一样，有什么理由拒绝这次请求呢？

把有效期改成十五分钟，就只要再等十三分钟。这个时间能不能接受，取决于你当初跟用户说的「退出」是什么意思。

如果必须立即失效，可以给每个用户记一个版本号，签发 JWT 的时候带上当时的版本。退出所有设备时把版本号加一，下次请求发现版本对不上，就要求重新登录。这种做法要单独踢掉家里那台电脑就不大方便了。也可以只把要作废的 JWT 编号（`jti`）记下来，等它过期了再把这条记录删掉。

两种办法都能用，不过每个请求又得多查一次了。如果当初用 JWT 只是为了省掉这次查询，绕了一圈，我倒觉得直接存会话还简单一点。

## 一个人有几次登录

再把前面几个做法放在一起看一下。假设电脑和手机各有一次登录，每次登录又可能换过好几个 access token。

| 服务端保留什么 | 在手机上点退出 | 要让电脑也退出 |
| --- | --- | --- |
| 只验证 JWT 的签名和过期时间 | 手机丢掉自己保存的那份，已经发出去的副本仍然有效 | 等各自过期 |
| 一条登录对应一个 session | 删除手机这条记录 | 作废用户名下的所有会话 |
| 一个用户一个版本号 | 直接改版本号会把电脑也踢掉 | 版本号加一 |
| 已作废的 `jti` | 把要作废的编号记下来 | 得知道这个人还有哪些有效的编号，或者配合用户版本 |
| 只保存 refresh token 的状态 | 不再允许这次登录换新的 access token | 全部停止续期，已经发的 access token 还要另外处理 |

单看第四行，有个容易忽略的地方。手机退出的时候把手里这一张 JWT 的编号给我，我可以记下来。可是要让家里的电脑退出，我怎么知道电脑上那一张的编号呢？如果签发的时候从来没有记过，电脑又不在线，光有一张空的黑名单，没办法把它找出来。

再看最后一行。一个 access token 用十五分钟，一个 refresh token 可以用一个月。服务端每隔十五分钟才需要检查一次这个人还允不允许继续登录，确实省了不少查询。省下的代价也很具体，这十五分钟之内，权限已经变了，原来的 access token 上还是老的权限。普通的页面浏览能不能接受这个延迟，修改收款账号时还愿不愿意等这十五分钟，答案可能不一样。

所以有些操作即便前面刚刚验过 JWT，我也会回到业务数据里再看一下当前权限。反过来，服务之间传递一份有时效的身份声明，或者单点登录时核对上游签发的身份信息，验证完再建立自己网站的会话，用 JWT 还是很方便的。

## 浏览器里谁能读到

前面一直没提，JWT 也可以放进 Cookie，session id 也可以放在 `localStorage` 里。至于放在哪里，举个例子就比较容易看出差别。

```ts
async function login(email: string, password: string) {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const { token } = await res.json();
  localStorage.setItem('token', token);
}

async function fetchProfile() {
  const res = await fetch('/api/me', {
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token')}`,
    },
  });
  return res.json();
}
```

上面这段代码，刷新一下浏览器不用重新登录，开个新标签页也可以直接用。同一个源下的页面都可以读到这个 token。可是页面上引用的统计脚本、客服插件等等，在页面里执行的时候，也都有一样的权限。

万一有了 XSS，脚本能以我的身份去请求数据。即使换成开头那个设了 `HttpOnly` 的 Cookie，浏览器发请求的时候也会带上它。那费这么大劲让脚本读不到 Cookie 有什么用呢？

凭证一旦被复制走，即使我关了网页，网站也把漏洞修好了，别人手里的那份凭证仍然可以用到它失效为止。`HttpOnly` 至少限制了脚本直接把这份 Cookie 读走。[OWASP 的会话管理文档](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)里专门讲了这两种损失的区别。至于用户机器本身已经被控制了，那就超出这个设置能管的范围了。

## 只用内存行不行

把上面的登录代码稍微改一下，原来写进 `localStorage` 的地方，换成一个普通的变量。

```ts
let accessToken: string | null = null;

async function login(email: string, password: string) {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const { token } = await res.json();
  accessToken = token;
}
```

这样打开开发者工具，在本地存储里就看不到那一行了。放在模块内部的变量，其他脚本也不一定能直接按名字访问。不过调用接口时，自己的代码还得把这串字符取出来，交给请求库。页面上如果已经在运行不可信的代码，不能把一个模块里的变量当成浏览器替你隔离出来的保险箱。

只放在 JS 变量里，页面一刷新就没有了，倒是省了长期保存在本地的麻烦。可要想让用户刷新后还能接着用，就得另外有个办法恢复登录。要是最后把有效期更长的 refresh token 存进了 `localStorage`，那前面担心的事情一样也没少。

## 自动带上的 Cookie

回过头来看开头的 `Set-Cookie`。`Secure` 要求通过 HTTPS 发送，`__Host-` 前缀要求同时设置 `Secure` 和 `Path=/`，并且不能指定 `Domain`，这样 Cookie 就只属于当前主机。

还有个 `SameSite=Lax`。浏览器会自动带上 Cookie，这原本是为了方便。可是从别的网站点个链接过来，看起来也是我发起的请求。假如某个网站点一下链接就可以删除一篇文章，别人把这个网址发给我，我点开，文章就没了。`Lax` 仍然允许跨站的顶层 GET 导航带上 Cookie，所以光加上它解决不了这个问题。

GET 不应该改数据。修改数据的请求还要做 [CSRF 校验](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)，比如校验和当前会话绑定的 CSRF token，再结合 `Origin`、`Sec-Fetch-Site` 判断请求从哪里来。`SameSite` 里的「站」也比「源」宽，两个 HTTPS 的子域名可能同站却不同源。这部分在[另一篇文章](/2026/web-security-basics)里有更详细的例子。

比如从一个站外链接进来，我希望已经登录的用户仍然能看到自己的文章。把 Cookie 设成 `SameSite=Strict`，第一次从站外进来有可能看起来没有登录，等点了站内的另一个链接，又登录了。`Lax` 在这种场景下要方便一些。真要跨站带 Cookie，`SameSite=None` 还得配上 `Secure`，浏览器对第三方 Cookie 的限制也得单独考虑。

再看最开始那段 `Authorization` 的代码。浏览器帮我保管 Cookie，会根据请求的目标决定要不要发送，却不会替别人的表单去我的 `localStorage` 里找个 token，再拼成 `Authorization`。所以同样一个接口，从只认手工加的 Bearer 改成也认 Cookie，服务端的校验要跟着变。哪怕自己的前端仍然在发 Bearer，只要接口还接受 Cookie，就得把走 Cookie 的那条路也考虑进去。

## 还有上游服务

如果页面必须直接访问 OAuth 保护的 API，可以把有效期短的 access token 放在内存里，refresh token 由自己的服务通过 `HttpOnly` Cookie 管理。刷新页面以后再去换一次 access token，换不回来就重新登录。几个请求同时发现过期，要合并成一次刷新。否则第一个请求刚把 refresh token 换掉，第二个请求又拿着旧的来，服务端很难区分这是并发还是泄露后的重复使用。

比如同一页上的个人资料、未读消息、权限菜单三个接口同时返回了 401。可以让它们等同一个 Promise。下面只演示同一个页面里怎么合并刷新，省略了 CSRF 请求头和业务上的错误提示。

```ts
let refreshing: Promise<string> | undefined;

function refreshOnce() {
  if (!refreshing) {
    refreshing = refreshAccessToken().finally(() => {
      refreshing = undefined;
    });
  }
  return refreshing;
}
```

每次刷新时，服务端把旧的 refresh token 作废，发一份新的。已经用过的旧值又出现，可能是凭证被复制了，也可能是两个标签页各自发了一次刷新。上面这个变量只在当前页面里有效，跨标签页还要协调，服务端也得定义重复使用时怎么处理、要不要让这一整次登录失效。重试原来的请求要有次数限制，尤其是提交订单这种操作，还得弄清楚第一次到底有没有成功。

如果把 refresh token 单独放在 Cookie 里，可以根据刷新接口的路径缩小发送范围。这里别直接抄开头的名字，`__Host-` 要求 `Path=/`，不能同时又写个 `Path=/api/refresh`。而且路径只能影响浏览器什么时候带上 Cookie，不能拿它来代替同源之内的权限隔离。

还有一种选择，浏览器只跟自己的后端（BFF）打交道，上游的 access token 和 refresh token 都放在后端。多了一次转发，不过对浏览器来说，又回到了开头那个只有 session id 的例子。

BFF 也有代价。原来浏览器直接调用上游就可以了，现在多了一层需要部署、监控的服务，所有经过它的请求都得重新考虑超时、错误和权限。页面上发生 XSS，脚本依然可能借它发请求。它解决的一个很具体的问题是，调用上游的那两串凭证可以一直留在服务端，换码、刷新、撤销也由同一个地方管理。

这时候在手机上点「退出所有设备」，我会让服务端把相应的会话都作废。至于家里那台电脑上的 Cookie，等下次它开机了再删也不迟。
