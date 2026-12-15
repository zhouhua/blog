---
title: 用 DNS-01 给内网站点申请 HTTPS 证书
description: 网站只有内网地址，证书机构怎么确认域名归谁管理？从一次 DNS-01 验证看 TXT、CNAME 和 NS 各自起什么作用。
tags:
  - HTTPS
  - SSL
  - DNS
  - ACME
  - 运维
category: 技术
hero: ./dns-acme-challenge-hero.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@nasa?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">NASA</a> on <a href="https://unsplash.com/photos/Q1p7bh3SHj8?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-05-09 10:12:00
---

公司有个站点 `intranet.example.com`，只能在内网访问，解析出来的地址是 `10.2.3.5`。我想给它申请一张浏览器信任的 HTTPS 证书，需要先把网站开放到公网上吗？

如果用 Let's Encrypt 的 DNS-01 验证，可以让网站继续留在内网。对外需要能查到的是下面这个名字的一条 TXT 记录。

```text
_acme-challenge.intranet.example.com.
```

这两个名字只差一个前缀，查的却是两件事。访问网站的人需要知道 `intranet.example.com` 在哪儿，签证书的机构需要确认我有没有能力给指定的名字加上一条记录。

## 哪些内网站点适合用公开证书

这里有个前提，公司的确控制着一个可以申请公开证书的域名。文中用保留域名 `example.com` 代指它。实际申请和查询时要换成自己的域名。

如果平时访问的是 `https://10.2.3.5`，给域名签了证书，浏览器用这个 IP 地址访问时仍然对不上。用只有公司内部才认识的主机名，也不能指望改用 DNS-01 就能申请到公开证书。

还有一件事我会先问清楚，能不能让外面的人知道这个主机名？Let's Encrypt 签发的证书会提交到[证书透明度日志](https://letsencrypt.org/docs/ct-logs/)。即使外面连不上这个网站，证书里列出的名字也可能被查到。如果连名字都不适合公开，就得考虑内部 CA，并解决客户端如何信任它的问题。

## ACME 验证的是什么

[ACME](https://www.rfc-editor.org/rfc/rfc8555.html) 是用来自动申请和管理证书的协议。Certbot、lego、Caddy 都可以充当客户端。申请证书时，证书机构给出一个临时的验证任务，客户端准备好应答，再通知对方检查。

| 验证方式 | 证书机构去哪里检查 | 适用条件 |
| --- | --- | --- |
| HTTP-01 | 从公网访问 80 端口下的指定路径 | 能在对应的 Web 服务上放验证文件 |
| TLS-ALPN-01 | 从公网连到 443 端口，进行专门的 TLS 握手 | TLS 入口支持这种验证 |
| DNS-01 | 从公网查询指定名字的 TXT 记录 | 能更新公网 DNS，或有人把验证记录委派给你 |

以 DNS-01 为例，申请人向 CA 提交一个订单，列出要申请证书的域名。CA 对需要验证的域名给出挑战，里面有一串临时生成的 token。

能不能提前在 DNS 里放一条「这个域名归我管」，以后每次申请都用它？要是这条记录始终不变，接手域名的人忘了删掉它，CA 怎么知道现在来申请的人还有没有修改记录的权限？

所以在 [DNS-01](https://www.rfc-editor.org/rfc/rfc8555.html#section-8.4) 里，应答跟这次挑战、发起申请的 ACME 账户都有关系。计算过程可以简写成下面两步。

```text
keyAuthorization = token + "." + base64url(账户公钥的 JWK 指纹原始字节)
TXT 值 = base64url(SHA256(keyAuthorization))
```

这里的 base64url 都省略末尾的填充符。账户密钥供 ACME 客户端跟 CA 通信使用，跟网站将来在 TLS 握手中用的那把私钥分开管理。验证的时候也用不着把任何一把私钥写进 DNS。

客户端把计算结果放到约定好的名字下面，再通知 CA 可以检查了。

```text
_acme-challenge.intranet.example.com.  IN TXT  "<本次应答>"
```

CA 已经知道这个 token 和申请账户的公钥，可以独立算出预期的值。公开的 DNS 里能查到这个值，才说明有人能为这次申请完成指定的修改。

公司内外的 DNS 可以给出不同的结果，公网甚至可以没有 `intranet.example.com` 的 A 记录。只要公网能查到正确的应答，就具备了做 DNS-01 验证的条件。反过来，只在内网 DNS 里加 TXT，自己查得到，证书机构却查不到。

## 自动续期需要多大的权限

手工加一次记录很容易。下次续期需要重新验证时，应答值变了，还得再加一次。让运维同事每次来帮忙，自动续期这件事就只自动了一半。

我要改的其实只有一条验证记录。如果 DNS 服务商能给 API 凭证限定记录名和记录类型，直接把权限限制在这条 TXT 上就行了。麻烦的是，有的服务商只能按整个域名授权。为了续一张证书，就把修改公司主域下所有记录的权限放到一台应用服务器上，我觉得不合适。

[Let's Encrypt 支持用 CNAME 或 NS 委派 DNS-01 验证](https://letsencrypt.org/docs/challenge-types/)。两种做法的区别，从查询过程里看最清楚。

### 用 CNAME 指向另一个名字

假定我能通过 API 管理 `example.net`。请主域管理员配一次别名记录。

```text
_acme-challenge.intranet.example.com. IN CNAME intranet.validation.example.net.
```

以后客户端每次申请或续期，在自己能管理的地方写 TXT。

```text
intranet.validation.example.net. IN TXT "<本次应答>"
```

验证方从第一个名字查起，沿着 CNAME 找到第二个名字。应用服务器的地址、主域的其他记录都不用动。这个办法参考了 Carl Winbäck 的 [Using DNS for responding to ACME challenges](https://hsm.tunnel53.net/article/dns-for-acme-challenges/)。

这里要确认两端的行为。验证方会顺着 CNAME 查，负责写记录的 ACME 客户端或 DNS 插件也得知道要往目标位置写。只配好别名，客户端仍然尝试去改原来的记录，自动续期还是跑不通。

### 用 NS 委派验证记录所在的区

如果没有另外一个域名，可以直接把验证用的名字作为一个独立的 DNS 区委派出去。下面的两台权威服务器也只是示意。

```text
; 主域管理员在 example.com 区配置
_acme-challenge.intranet.example.com. IN NS ns1.example.net.
_acme-challenge.intranet.example.com. IN NS ns2.example.net.

; 在新委派的区里写 TXT，@ 表示这个区的根
$ORIGIN _acme-challenge.intranet.example.com.
@ IN TXT "<本次应答>"
```

这里省略了子区自己的 SOA 和 NS。跟前面不同，验证方从头到尾查的是同一个名字，只是负责回答的权威服务器换了。

还有一种常见做法，把几个站点的验证记录集中放在 `validation.example.com` 这个子区里。只委派这一个子区够不够？把名字从右往左读一下就清楚了。

```text
_acme-challenge.intranet.example.com.
               intranet.validation.example.com.
```

第一个名字不属于 `validation.example.com`。所以还要用一条 CNAME，把第一个名字指向第二个。两种委派可以配合使用。把查询过程放在一起看，区别就在于要不要换名字。

```text
查 _acme-challenge.intranet.example.com 的 TXT
  │
  ├─ CNAME：改查 intranet.validation.example.net
  │         └─ 在 example.net 区取得 TXT
  │
  └─ NS：向被委派的子区权威服务器继续查询原名
            └─ 在子区根取得 TXT
```

| 做法 | 验证方查询 TXT 的最终位置 | 平时要维护什么 |
| --- | --- | --- |
| 只用 CNAME | 别名指向的目标 | 各主机名的别名记录 |
| 直接委派验证名称 | 原名所在子区的根 | 每个子区的权威 DNS |
| 统一验证子区加 CNAME | 统一子区里的对应记录 | 一套子区和各主机名的别名 |

委派出去的权限虽然不能改网站的 A 记录，却能用来完成对应域名的证书验证。哪个账号有这份权限，站点停用时谁来撤掉，值得跟证书一起记下来。

## 本地查到了 TXT，为什么验证还会失败？

DNS 控制台、权威服务器和我电脑上用的递归解析器，看到同一条记录的时间可能不一样。

控制台显示保存成功，说明服务商接收了修改。权威服务器负责回答这个区里有哪些记录。平时电脑查询域名，大多先问递归解析器，它可能直接拿以前缓存的答案来回答。

因此排查时我会把三个地方的结果放在一起看。用了 CNAME，就再看目标所在区的 TXT。用了 NS 委派，就接着问子区的权威服务器。

先从平时使用的解析器查一次，再从公网环境查一次。走 CNAME 的话，第二条命令可以单独确认别名的目标有没有本次应答。

```bash
dig +short TXT _acme-challenge.intranet.example.com
dig +short TXT intranet.validation.example.net
```

如果像前面那样直接委派了验证记录，可以先查子区的 NS 和 SOA，再向每一台权威服务器查同一条 TXT。

```bash
name=_acme-challenge.intranet.example.com.
dig NS "$name"
dig SOA "$name"
for ns in ns1.example.net ns2.example.net; do
  dig @"$ns" "$name" TXT +norecurse +noall +comments +answer +authority
done
```

这里的 `+norecurse` 要求对方只用自己已有的数据回答。看响应头的 `aa` 标志，能确认对方是否给出了权威回答。再核对 TXT 的值，看看两台返回的是不是同一次申请的应答。

| 查到的情况 | 接下来检查什么 |
| --- | --- |
| 只有内网能查到 | 是不是把记录加到了内网那份区域配置里 |
| 有的权威服务器有记录，有的没有 | 区域数据是否已经同步 |
| 权威服务器都有，递归解析器没有 | 旧记录或之前查询失败的结果是否还在缓存里 |
| 只看到 CNAME | 别名目标有没有正确的 TXT |
| 单独申请能成功，一起申请偶尔失败 | 两个任务是否在覆盖或清理同一个名字下的应答 |

最后一种情况容易被忽略。`example.com` 和 `*.example.com` 是两个不同的申请对象，做 DNS-01 验证时却都可能要查 `_acme-challenge.example.com`。DNS 允许同一个名字有多条 TXT。脚本要是每次都先删干净，再写自己那条，两个任务单独跑都对，放到一起就会互相影响。

所以自动续期时要追加本次应答，等公网能查到再通知证书机构，验证结束只清理自己加的值。还有个挺容易忽略的细节，如果第一次查询时这个名字还不存在，[查不到的结果也会被缓存](https://www.rfc-editor.org/rfc/rfc2308.html)。这也解释了为什么第一次配 DNS 验证，明明以前连这条记录都没有，仍然要等缓存过期。

证书签回来以后怎么确认客户端拿到了正确的证书，见[HTTPS 如何确认网站的身份](/2026/https-concepts)。至于续期和部署要不要交给托管平台，可以看[免费证书和收费证书怎么选](/2026/ssl-certs-compare)。
