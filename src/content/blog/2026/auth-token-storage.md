---
title: 登录凭证放在哪里更安全
description: Cookie、内存和 localStorage 决定浏览器怎样保管凭证。点击「退出所有设备」以后，旧凭证还能不能用，还得看服务端怎样管理会话。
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

讨论登录凭证的时候，经常把 Cookie、localStorage 和 JWT 放在一起选。其实 JWT 可以放进 Cookie，session id 也可以写进 localStorage。要决定用哪一种，我会把问题分开问。

1. 登录以后，浏览器里的 JavaScript 需不需要读到这串凭证？
2. 用户点了退出以后，服务端要多久才能拒绝已经发出去的凭证？

如果前端和后端都由自己维护，浏览器只需要访问自己的服务，我一般会用服务端会话，浏览器里放一份带 `HttpOnly` 的 Cookie。下面说说我为什么这么选，哪些情况又得换个做法。

## 浏览器里谁能读到凭证

| 放在哪里 | 页面脚本能直接读取吗 | 怎么随请求发出去 | 刷新页面以后 |
| --- | --- | --- | --- |
| 带 `HttpOnly` 的 Cookie | 不能通过 `document.cookie` 读取 | 浏览器按目标地址和 Cookie 策略自动携带 | 未失效时仍可用 |
| JS 模块里的变量 | 持有变量的代码可以读取 | 请求代码主动加到请求头里 | 原页面里的变量丢失 |
| `localStorage` | 同源页面里的脚本可以读取 | 请求代码主动加到请求头里 | 一般仍然保留 |

从写前端代码的角度看，[`localStorage`](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html#storage-apis) 挺方便的。登录成功后存进去，刷新页面、开个新标签页，都可以继续用。不过页面里引入的统计脚本、客服插件，只要在这个页面的上下文里执行，也有机会读到同一份数据。

<details>
<summary>用 localStorage 时，哪一步需要读出 token？</summary>

下面是拿来对照的写法。假设登录接口直接在 JSON 里返回 token，资料接口只认 Bearer 凭证。

```ts
async function login(email: string, password: string) {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error('登录失败');
  const { token } = await res.json();
  localStorage.setItem('token', token);
}

async function fetchProfile() {
  const token = localStorage.getItem('token');
  if (!token) throw new Error('尚未登录');
  const res = await fetch('/api/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) throw new Error('读取资料失败');
  return res.json();
}
```

`fetchProfile` 刷新以后还能读到这份 token，其他在同一个源里执行的脚本也可以调用同一行 `getItem`。这就是我不愿意把长期登录凭证放在这里的原因。

</details>

换成 `HttpOnly` Cookie，有个问题经常被问到。万一页面已经有了 XSS，脚本仍然可以用我的身份调接口，那不让它读 Cookie 还有什么用？

我觉得可以想一下，我把这个页面关了以后呢？

凭证一旦被复制走，即使我关了网页，网站也把漏洞修好了，别人手里的那份凭证仍然可以用到它失效为止。`HttpOnly` 至少限制了脚本直接把这份 Cookie 读走。[OWASP 的会话管理文档](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)里专门讲了这两种损失的区别。至于用户机器本身已经被控制了，那就超出这个设置能管的范围了。

放在内存里的 access token，至少不会因为我们主动把它存到本地，关掉页面以后还一直留在那里。可如果刷新以后还想保持登录，就得有个恢复登录的办法。最后要是把有效期更长的 refresh token 存进了 `localStorage`，上面担心的问题又回来了。

## 浏览器只保存会话编号

如果网站的前后端都是自己做的，我比较喜欢一个很老的办法。用户登录成功，服务端生成一串足够长、随机的 session id，把它跟用户、登录设备和过期时间的对应关系存下来，浏览器里只放这个 id。

```http
Set-Cookie: __Host-session=<随机会话编号>; HttpOnly; Secure; SameSite=Lax; Path=/
```

这里的编号是示意，实际由服务端用密码学安全的随机数生成器产生。登录成功时要换一个新的，不能沿用登录前浏览器传过来的编号。权限发生变化，比如刚做完二次认证，也可以再换一次。

浏览器收到这条响应头以后，后续访问本站时，只要请求满足 Cookie 的发送条件，就会把编号带回来。服务端拿编号去查会话，知道这次登录属于谁、有没有过期。页面里的 JavaScript 从头到尾都不需要知道这个编号。

换成会话 Cookie，前端的两个函数就可以这样写。这里假定页面和接口同源，`csrfToken` 由登录页提前取得。

```ts
async function login(email: string, password: string, csrfToken: string) {
  const res = await fetch('/api/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error('登录失败');
}

async function fetchProfile() {
  const res = await fetch('/api/me', { credentials: 'same-origin' });
  if (!res.ok) throw new Error('读取资料失败');
  return res.json();
}
```

`same-origin` 本来就是 `fetch` 的默认值。两次请求之间没有保存凭证的代码，登录响应里的 `Set-Cookie` 已经交给浏览器处理了。

同一个用户在手机和电脑上各登录一次，服务端就有两条记录。在手机上退出，删掉手机的那一条。退出所有设备，两条都删。甚至可以在手机上列出最近登录过的设备，让用户把家里那台电脑单独踢掉。

这个办法有个前提，所有要验证本次登录的服务都能查到会话的最新状态。假如为了省查询，在每台机器上又缓存了五分钟，删掉数据库里的记录以后，旧缓存还认不认这个 id，也得一起考虑。

## 自动携带 Cookie 的代价

`Secure` 限制 Cookie 通过安全连接发送。[`__Host-` 前缀](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#cookie_prefixes)要求同时设置 `Secure` 和 `Path=/`，不能指定 `Domain`。`HttpOnly` 还要单独加上，这个前缀没有替我们做这件事。

还有个 `SameSite=Lax`。浏览器会自动带上 Cookie，这原本是为了方便。可是从别的网站点个链接过来，看起来也是我发起的请求。假如某个网站点一下链接就可以删除一条记录，别人把这个网址发给我，我点开，记录就没了。`Lax` 仍然允许跨站的顶层 GET 导航带上 Cookie，所以光加上它解决不了这个问题。

GET 不应该改数据。修改数据的请求还要做 [CSRF 校验](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)，比如校验和当前会话绑定的 CSRF token，再结合 `Origin`、`Sec-Fetch-Site` 判断请求从哪里来。`SameSite` 里的「站」也比「源」宽，两个 HTTPS 的子域名可能同站却不同源。这部分在[另一篇文章](/2026/web-security-basics)里有更详细的例子。

比如从一个站外链接进来，我希望已经登录的用户仍然能看到自己的资料。把 Cookie 设成 `SameSite=Strict`，第一次从站外进来有可能看起来没有登录，等点了站内的另一个链接，又登录了。`Lax` 在这种场景下要方便一些。真要跨站带 Cookie，`SameSite=None` 还得配上 `Secure`，浏览器对第三方 Cookie 的限制也得单独考虑。

如果前端一直用 `Authorization: Bearer …`，浏览器不会替别人的表单从我的本地存储里读出 token，再拼成这个请求头。后来为了兼容其他客户端，同一个接口也开始接受 Cookie，即使原来的前端一行代码都没改，后端也得重新看一下走 Cookie 的那条路径有没有相应的防护。

## 只在本地验证 JWT，退出要等多久？

有了会话编号，服务端还得查一次记录。很多人想到用 JWT，想省下的就是这次查询。把用户 id 和过期时间直接写进 JWT，服务端签个名，下次请求的时候验证签名、签发者、受众和有效期，不就可以省掉这次查询了吗？

签名能让服务端发现 token 里的内容有没有被改过。签发以后发生的事，比如用户刚刚退出了登录，没办法补进已经交给浏览器的那串字符里。假设家里的电脑刚拿到一个七天有效的 JWT。一分钟以后，我在手机上点了「退出所有设备」。再过一分钟，电脑来请求数据，签名还是对的，离过期还有六天二十三小时五十八分钟。服务器判断的条件跟两分钟前完全一样，有什么理由拒绝这次请求呢？

把有效期改成十五分钟，到电脑再次发起请求时，就只剩十三分钟了。从点击退出到它真正失效，前后要等十四分钟。这段时间能不能接受，取决于产品里「退出所有设备」是怎么跟用户解释的。

如果要求下一次请求就失效，可以给每个用户记一个版本号，签发 JWT 的时候带上当时的版本。退出所有设备时把版本号加一，下次请求发现版本对不上，就要求重新登录。这种做法要单独踢掉家里那台电脑就不大方便了。也可以只把要作废的 [JWT 编号（`jti`）](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.7)记下来，等它过期了再把这条记录删掉。

两种办法都能用，不过每个请求又得多查一次了。如果当初用 JWT 只是为了省掉这次查询，绕了一圈，我倒觉得直接存会话还简单一点。

## 要退出的是哪一次登录

再把前面几个做法放在一起看一下。假设电脑和手机各有一次登录，每次登录又可能换过好几个 access token。

| 服务端保留什么 | 在手机上点退出 | 要让电脑也退出 |
| --- | --- | --- |
| 仅在本地验证 JWT，不查撤销状态 | 手机丢掉自己保存的那份，已经发出去的副本仍然有效 | 等各自过期 |
| 一条登录对应一个 session | 删除手机这条记录 | 作废用户名下的所有会话 |
| 一个用户一个版本号 | 直接改版本号会把电脑也踢掉 | 版本号加一 |
| 已作废的 `jti` | 把要作废的编号记下来 | 得知道这个人还有哪些有效的编号，或者配合用户版本 |
| 只保存 refresh token 的状态 | 不再允许这次登录换新的 access token | 全部停止续期，已经发的 access token 还要另外处理 |

看 `jti` 这一行，有个容易忽略的地方。手机退出的时候把手里这一张 JWT 的编号给我，我可以记下来。可是要让家里的电脑退出，我怎么知道电脑上那一张的编号呢？如果签发的时候从来没有记过，电脑又不在线，光有一张空的黑名单，没办法把它找出来。

一个账号有两次登录，每次登录又可能换过好几个 access token。要单独让某台设备退出，给这次登录留一个稳定的会话编号，往往比事后去找它曾经拿到的每一张 token 方便。

如果只记录 refresh token 的状态，退出时停止续期，已经签发的 access token 仍然可能用到过期。这个时间差跟把 token 放在 Cookie 还是内存里没关系。对有些操作，即便已经验证过登录凭证，我也会在执行之前检查当前的权限。

## 页面需要直接调用上游接口时

只访问自己的后端，登录凭证可以一直留在 Cookie 里。可是有些页面要直接调用另外一个服务，对方要求在 `Authorization` 头里带上 access token。这个时候，请求代码就得拿到 token。

一种做法是让自己的后端保管 refresh token，浏览器用会话 Cookie 向后端换一份短期 access token，保存在内存里。页面刷新以后重新换取。另一种做法是把调用上游的请求也交给自己的后端，这一层通常叫 BFF（Backend for Frontend）。

| 处理方式 | 浏览器接触到什么 | 需要自己处理什么 |
| --- | --- | --- |
| 页面直接调上游 | 短期 access token 和本站的会话 Cookie | 上游的跨源访问、前端刷新和重试 |
| 由 BFF 转发 | 本站的会话 Cookie | 后端的转发、权限、超时和错误处理 |

用 BFF 的好处是上游的 access token 和 refresh token 都可以留在服务端。代价是所有请求都多经过一层服务。这一层同样要校验用户有没有权限执行操作，页面里出现 XSS，也仍然可能有人借当前会话发请求。

<details>
<summary>把短期 access token 留在页面内存里</summary>

假设本站的 `/api/refresh` 根据会话换取短期凭证，上游只接受 Bearer 请求头。把下面两个函数放在同一个模块里。

```ts
let accessToken: string | null = null;

async function refreshAccessToken(csrfToken: string) {
  const res = await fetch('/api/refresh', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken },
  });
  if (!res.ok) throw new Error('刷新失败');
  const { token } = await res.json();
  if (typeof token !== 'string' || !token) throw new Error('缺少凭证');
  accessToken = token;
  return token;
}

async function fetchProfile() {
  if (!accessToken) throw new Error('需要先取得凭证');
  const res = await fetch('https://api.example.com/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'omit',
  });
  if (!res.ok) throw new Error('读取资料失败');
  return res.json();
}
```

页面刷新后，`accessToken` 又变回了 `null`，要重新换取。退出登录时也要主动清空它，并让服务端作废会话。

</details>

### 多个请求同时发现凭证过期

假设页面直接访问上游，个人资料、未读消息和权限菜单三个请求同时发现 access token 过期。三个请求各自去刷新，明明只要一份新凭证，却发了三次请求。

如果服务端还用了 [refresh token 轮换](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2)，第一次刷新就可能把旧值作废，后两次再拿旧值来，跟一份已经用过的凭证被人重复提交很难区分。

同一页面里，我会让几个请求等同一个 Promise。下面只处理合并刷新，`refreshAccessToken` 负责具体的请求和校验。

```ts
let refreshing: Promise<string> | undefined;

function refreshOnce(csrfToken: string) {
  if (!refreshing) {
    refreshing = refreshAccessToken(csrfToken).finally(() => {
      refreshing = undefined;
    });
  }
  return refreshing;
}
```

这里的 `finally` 很重要。即使刷新失败，也得把 `refreshing` 清掉，否则下一次得到的还是上次失败的 Promise。这个办法在[给分流配置做缓存](/2026/experiment-config-swr)时也用过。

它只能合并同一个 JS 运行环境里的请求。两个标签页同时打开，或者两个后端实例同时替用户刷新，还得在共享会话的地方协调。也别把所有的 401 都当成过期，已经退出或被撤销的会话就不该继续刷新。重试原来的写请求之前，还要确认第一次到底有没有生效。

如果把 refresh token 单独放在 Cookie 里，可以根据刷新接口的路径缩小发送范围。这里别直接抄开头的名字，`__Host-` 要求 `Path=/`，不能同时又写个 `Path=/api/refresh`。而且路径只能影响浏览器什么时候带上 Cookie，不能拿它来代替同源之内的权限隔离。

## 退出以后再试一次

我会在测试时让同一个账号分别登录手机和电脑，再明确每一步的预期。

| 操作 | 接下来观察什么 |
| --- | --- |
| 只退出手机 | 电脑原有的登录是否还能继续用 |
| 退出所有设备 | 电脑带着原来的会话编号请求个人资料，还能不能拿到数据 |
| 退出前刚刷新过凭证 | 新签的 access token 还能用多久，旧会话还能不能续期 |
| 电脑断网时在手机上退出 | 电脑恢复网络以后，第一次请求会发生什么 |

如果承诺的是「退出所有设备以后，下一个请求就会被拒绝」，最后一项尤其值得测。电脑断网的时候，手机没办法替它删除任何东西。只要服务端已经不再承认那次登录，浏览器里那份 Cookie，等电脑下次开机了再删也不迟。
