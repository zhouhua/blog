---
title: 开放平台的接口鉴权怎么设计
description: 调用方用 client_id 换一小时令牌再拉数据。平台推送变更时，用另一把密钥对原始正文做 HMAC。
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

最近设计了一个开放平台。调用方要能主动把数据拉走，平台也要在数据变更时推给对方。拉是对方来请求，推是我们把请求送出去。方向一反，鉴权就不是同一件事。这篇写这两段怎么设计。

拉数据走 OAuth 的 client credentials。调用方用 `client_id` 和 `client_secret` 换一张一小时的访问令牌，之后的请求只带这张票。推送另发一把回调密钥，对原始正文做 HMAC。对方先验签，再决定收不收。

控制台里的登录不进这两段。那张票可以用同一把服务端密钥签名，受众写成开发者，有效期一天，用来创建凭证，也能轮换和吊销。它拿到数据接口上，签名对得上，受众对不上，照样 401。

## 票要能收回

授权类型只留 `client_credentials`。`grant_type` 空着，按这一种处理。写成别的，直接 400。不发刷新令牌。票快过期了，调用方再拿 secret 来换，没有一张可以无限续期的票。

`client_id` 可以反复看。`client_secret` 只在创建成功时以明文出现一次，轮换成功时再出现一次。列表不返回它。库里是 argon2id：内存 16 MiB，迭代 1 次，并行度 1。换票不是热路径，我还是让它比 SHA 慢一截，撞库没那么便宜。比对用常数时间。

换票的请求就是这样：

```http
POST /oauth/token
Content-Type: application/json

{"client_id":"ck_example","client_secret":"cs_example","grant_type":"client_credentials"}
```

服务端先限流。谁要是每个 GET 都来换一次票，慢哈希会被打满，secret 也会再进重试队列。过了限流，对上哈希，确认这把凭证还有效，才签发 JWT。`expires_in` 写 3600。

```json
{"access_token":"<jwt>","token_type":"Bearer","expires_in":3600}
```

票里我会放受众，放 `client_id`，放这张票自己的编号 `jti`，放过期时间，再放凭证编号。受众固定成接入方。签发的时候，把 `jti` 和它的过期时间记下来。

后面拉数据就不再带 secret 了。

```http
GET /resources?cursor=1700000000
Authorization: Bearer <jwt>
```

验签通过还不够。过期了要拒。受众不对也要拒。然后看这个 `jti` 有没有被拉黑，再看凭证还开着没有，接入停了没有。少看后面这两眼，你在后台点的吊销要等票自己死掉才生效。

![调用方先换一小时令牌，再带令牌拉一页数据](./open-api-two-keys-oauth.png)

为啥不干脆做成纯无状态？验完签名就放行，服务端什么都不用记，听上去更干净。其实干净的代价是收不回来。轮换了密钥，删了凭证，停了接入，已经发出去的票还要再活满剩下的时间。一小时看着短。机器上的进程会把这张票复制很多份，这一小时就是你喊停也停不住的窗口。

收回的办法就是那笔 `jti`。按凭证把还没到期的编号拉黑，黑名单活到原来的 `exp`，到期自己作废，不用永久存。我认为这一笔存储值得付。存储要是挂了，窗口才退回这一小时。那是故障时的最坏情况，不是设计目标。

SDK 把票放在进程内存里，到期前 60 秒再换一张。不要为每一次拉取都去碰 secret。游标也由调用方自己记。平台不负责「你同步到哪了」。一个长任务里，票会被反复带上，secret 更不该出现在这个位置。

密钥输错，和 `client_id` 根本不存在，我给的文案并不相同。排障会省事。别人也能顺着文案试出这个 id 在不在。这个代价我知道，还是把两句分开了。你要是更在意枚举，收成同一句「凭证无效」就行。

## 密钥要取得出来

推送的时候方向反了。我们往对方登记的 URL 上 POST。地址一旦写进对接文档，知道的人都能发。URL 证明不了请求是我们发出的。

有人会问，拿 `client_secret` 再签一次不就行了。能签上。不过那把密钥的归宿是哈希，库里已经解不回明文。回调要在投递的那一刻把密钥拿出来用，只能加密着放。我用进程密钥做 SHA-256，拿结果当 AES-GCM 的钥匙，把明文封起来。外面没有再套一层保管服务。进程密钥漏了，回调密钥一起漏。这是现在的做法，我没把它当成最终做法。

签的也不是「解析后再序列化」的那份 JSON。空格一变，字段顺序一变，摘要就变。接收方要是先解析再验，真请求也会被拒。签的是线上那一串原始字节：

```text
HMAC-SHA256(webhook_secret, timestamp + "." + rawBody)
```

时间戳用 unix 秒，放在 `X-Timestamp`。签名的十六进制放在 `X-Signature`。接收方先把原始 body 读进来，再算 HMAC。一样就回 2xx。不一样就回 401。两条摘要长度不同，直接拒绝。比较走常数时间。

```go
func verify(secret, timestamp, signature string, raw []byte) bool {
    mac := hmac.New(sha256.New, []byte(secret))
    mac.Write([]byte(timestamp))
    mac.Write([]byte("."))
    mac.Write(raw)
    got := hex.EncodeToString(mac.Sum(nil))
    if len(got) != len(signature) {
        return false
    }
    return hmac.Equal([]byte(got), []byte(signature))
}
```

![平台推原文和签名，接收方先验签，再决定回 2xx 还是 401](./open-api-two-keys-webhook.png)

改时间戳过不了这一关，因为时间戳就在被签名的字节里。把同一份请求原样再发一次，签名却仍然成立。我没有在发送侧卡「必须落在五分钟以内」。时钟差在接收方那边，重试要隔多久也是它的事，由它自己卡窗口，并用 `event_id` 去掉已经处理过的事件。签名只回答是不是我们发的。处理过没有，是另一件事。

对方没有回 2xx，或者网络断了，我们就再送。间隔按尝试次数翻倍，最多等到 15 分钟。接入停了，还堆在队列里的就不再送。

浏览器里跑的 SDK 不碰这两把密钥。它只接收别人已经换好的 `access_token`，也不验回调。轮换访问密钥的时候，回调密钥不要跟着废。反过来也一样。
