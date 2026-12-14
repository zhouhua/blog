---
title: 开放平台的鉴权设计
description: 接入方用 access token 拉取数据，平台用 HMAC-SHA256 给变更通知签名。用一次数据同步的例子说说两边怎么校验请求。
tags:
  - 鉴权
  - 开放接口
  - OAuth
  - Webhook
  - 安全
category: 技术
hero: ./open-api-two-keys-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/s/photos/bank-vault?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-12-02 17:30:00
---

最近做了一个开放平台，接入方要同步我们的数据，可以每隔几分钟来查一次。这样做有点麻烦，数据没变，白查了好多次。真有变化了，又要等几分钟才知道。

所以我也提供了 Webhook。比如 42 号记录有了更新，我们就往对方登记的地址发一个通知，对方收到通知，再来调我们的接口查一下详情。

查数据的时候，我得知道是哪个应用来查，它还有没有访问权限。发通知的时候，轮到对方来判断，这条通知是不是我们发的，里面的 42 有没有被人改成 43。

## 接口鉴权

比如第一次同步要翻一百页，没必要每翻一页都把长期有效的 `client_secret` 传过来，服务端也跟着校验一百次。

我用的是 OAuth 2.0 里的 [Client Credentials](https://www.rfc-editor.org/rfc/rfc6749#section-4.4) 模式。接入方以应用的身份换一个临时的 access token，后面这一百次请求都可以用它。

![接入方用应用凭证换取 access token，再带着 token 分页拉取数据](./open-api-two-keys-oauth.png)

### 获取 access token

开发者在控制台创建凭证，拿到 `client_id` 和 `client_secret`，就可以在自己的服务端发起下面这个请求。

```http
POST /oauth/token
Content-Type: application/json

{"client_id":"ck_example","client_secret":"cs_example","grant_type":"client_credentials"}
```

这里跟协议稍有不同，我们用 JSON 代替了表单。因为只支持 `client_credentials`，`grant_type` 可以省略，填了别的值就返回 400。

平台先限流，根据 `client_id` 找到对应的凭证，确认凭证有效、密钥匹配，就返回一个有效期为一小时的 JWT。

```json
{"access_token":"<jwt>","token_type":"Bearer","expires_in":3600}
```

`client_secret` 只在创建和重置时显示一次，库里存的是 Argon2id 哈希（内存 16 MiB，迭代一次，并行度 1）。这个校验有意做得慢一些，所以限流要放在校验之前。

我们把「client_id 不存在」和「密钥不对」分开提示，方便排查，代价是别人也能据此判断某个 id 是否存在。

### 数据接口怎么鉴权

再来查数据，请求里只要多带一个 `Authorization` 头。

```http
GET /resources?cursor=1700000000
Authorization: Bearer <jwt>
```

服务端 SDK 把 token 缓存在内存里，提前一分钟用应用凭证换一个新的，所以平台没再发 refresh token。游标由接入方保存，哪怕翻到第五十页换了 token，也可以接着往下查。

收到这个请求，我先校验 JWT 的签名、过期时间（`exp`）和[受众](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.3)（`aud`）。

为什么还要看受众？开发者登录控制台也会拿到一个 JWT，有效期一天，可以用来管理凭证。即使用同一把密钥签发，拿它来查数据，签名能验过，受众却是开发者，数据接口只接受发给接入方的 token，所以还是会返回 401。

可是，如果刚拿到 token，开发者就在控制台里把凭证吊销了呢？签名仍然是对的，受众也对，离过期还差不多有一个小时。

我希望吊销以后下一次请求就能被拒绝。所以 JWT 里除了 `client_id`，我还放了凭证编号和 token 自己的编号 `jti`。签发时按凭证记下 `jti` 和过期时间，重置密钥或吊销凭证时，把还没过期的编号加入黑名单，保留到各自过期为止。每次请求还要查一下 `jti` 有没有被拉黑、凭证是否有效、接入有没有停用。这几项都通过了，才去查业务数据。

## Webhook 签名

通知接入方的时候，我们往他登记的地址发一个 POST 请求。这个地址可能就写在对接文档里，知道地址的人都能发。

我给接入方另发了一份 `webhook_secret`。双方各存一份，发送时我们用它签名，接收时对方用它验签。

```text
HMAC-SHA256(webhook_secret, timestamp + "." + rawBody)
```

拿 42 号记录的通知试一下。假设回调密钥是 `wh_example`，把 Unix 时间戳（秒）、一个英文句号和原始请求体拼起来，得到下面这行字符串，末尾没有换行。

```text
1700000000.{"event_id":"evt_123","id":42}
```

用 Go 写，签名的函数就是下面这几行。

```go
func sign(secret, timestamp string, raw []byte) string {
    mac := hmac.New(sha256.New, []byte(secret))
    mac.Write([]byte(timestamp))
    mac.Write([]byte("."))
    mac.Write(raw)
    return hex.EncodeToString(mac.Sum(nil))
}
```

把算出来的签名转成十六进制，和时间戳一起放在请求头里。下面这组数据可以用来核对验签的代码。

```http
POST /webhook HTTP/1.1
Content-Type: application/json
X-Timestamp: 1700000000
X-Signature: 9fcc7b6f97911030b080675067a4d5dc03683725928a4fefaa070fa77c18c409

{"event_id":"evt_123","id":42}
```

前面的 `client_secret` 只存了哈希，发通知时却得取出密钥计算 HMAC。所以我用 AES-GCM 加密保存回调密钥，key 取进程密钥的 SHA-256。进程密钥和数据库一起泄露的话，这一层加密也就失效了。

两份密钥可以分别重置。接入方把它们留在服务端，浏览器里的 SDK 只接收已经换好的 access token。

## Webhook 验签

接收方从请求头里取出时间戳和签名，读出原始请求体，用同一个 `sign` 函数再算一遍。

```go
func verify(secret, timestamp, signature string, raw []byte) bool {
    expected := sign(secret, timestamp, raw)
    return hmac.Equal([]byte(expected), []byte(signature))
}
```

用 [`hmac.Equal`](https://pkg.go.dev/crypto/hmac#Equal) 比较签名，不一致就返回 401。这里有个容易忽略的地方。如果框架已经把 JSON 解析成了对象，能不能再把它转成 JSON 去验签？

```json
{"event_id":"evt_123","id": 42}
```

我只在 42 前面多加了一个空格，解析出来的数据完全一样，验签却通不过了。字段顺序变了，或者末尾多了个换行，也一样。所以发送时只序列化一次，拿哪份字节签名就发哪份，接收时也得在解析前保留原文。

![接收方用原始请求体和时间戳重算签名，验签失败返回 401，成功接收后返回 2xx](./open-api-two-keys-webhook.png)

时间戳也得参与签名。不然把昨天的通知拿来，把请求头里的时间改成今天，签名还是对的。上面的 `verify` 只比对签名，接收方还得根据时钟误差和重试间隔，判断这个时间能不能接受。

不过，签名和时间都对，同一个通知仍然有可能收到两次。比如对方已经收下了通知，回给我们的 200 却在半路丢了。我们没收到 2xx 就会重试，每次等待的时间翻倍，最长间隔 15 分钟。停用接入后，队列里的通知也就不再发了。

回到开头的例子，对方第二次收到 `evt_123`，查到这个事件已经处理过，直接回个 2xx 就可以了。过了一会儿，42 号记录又改了，收到的是 `evt_124`，这次就得再查一下。用来去重的是 `event_id`，调数据接口时用的才是记录的 id。
