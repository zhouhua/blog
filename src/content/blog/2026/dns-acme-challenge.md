---
title: ACME 该搞清楚的几件事
description: 一台只有内网 IP 的服务器，怎么向公网的证书机构证明这个域名归你管？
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

比如公司有个内网站点 `intranet.contoso.com`，只有连上公司的网络才能访问，解析出来的地址是 `10.2.3.5`。我想给这个站点申请一张 Let's Encrypt 的证书，需要先把它开放到公网上吗？

用过 Certbot 的话，可能见过这么一个步骤。它在网站的 `/.well-known/acme-challenge/` 下面临时放一个文件，等 Let's Encrypt 来访问，验证完再删掉。公司内网连我在家都访问不了，Let's Encrypt 自然也访问不了。

可是我要申请的是 `intranet.contoso.com` 的证书。要证明我能管理这个域名，似乎没有必要让人家看到我公司的网站。

## 验证域名

Certbot、lego、Caddy 都可以作为 [ACME](https://datatracker.ietf.org/doc/html/rfc8555) 的客户端。申请证书的时候，证书机构给出一个临时的题目（challenge），客户端根据题目和自己的账户密钥算出应答，放到双方约定好的位置，等对方来核对。

前面提到的办法叫 HTTP-01，验证从公网的 80 端口开始。还有一种 TLS-ALPN-01，在 443 端口的 TLS 握手里应答。这两种办法都要求验证方能连到相应的服务。

换成 DNS-01，Let's Encrypt 要找的就是这么一条 DNS 记录。

```text
_acme-challenge.intranet.contoso.com.  TXT  <应答值>
```

客户端根据挑战里的 token 和账户公钥指纹生成 key authorization，做 SHA-256，再用 base64url 编码，得到的就是要填进 TXT 记录的内容。具体计算交给客户端，自己倒是可以用下面的命令看看记录生效了没有。

```bash
dig +short TXT _acme-challenge.intranet.contoso.com
```

这里有个挺有意思的地方。公司内外对 `intranet.contoso.com` 的解析结果可以不一样，甚至公网根本就查不到它的 A 记录。只要公网能查到这条正确的 TXT 记录，域名验证就可以完成。反过来，只在公司内部的 DNS 上加这条记录，自己查得到，也没有用。

[Let's Encrypt 的说明](https://letsencrypt.org/docs/challenge-types/)里还提到，申请 `*.contoso.com` 这样的通配符证书也要用 DNS-01。

如果有好几台机器同时在为不同的名字签证书，还有个小细节。`contoso.com` 和 `*.contoso.com` 做 DNS 验证时，要查的名字可能恰好都是 `_acme-challenge.contoso.com`。两份应答值却不同。DNS 允许同一个名字有多条 TXT，脚本要是每次先清空原来的值再写自己这一条，两边单独跑都对，放到一起就可能互相影响。

还有 DNS 缓存的问题。控制台里已经看到了刚刚保存的记录，外面的解析服务器未必也已经看到了。可以先查负责这个区的权威服务器，再从平时用的递归解析器查一遍。尤其是刚才查过一次还没有这个名字的情况，查不到这件事本身也可能被缓存。

## DNS 在别人手里

手工填一条 TXT 倒是很方便。可是证书要自动续期，下次需要重新验证时，填的值又不一样。让运维同事每次帮忙改一下，自动续期这件事就只自动了一半。让他把整个 `contoso.com` 的管理权限给我，显然也不合适。

Carl Winbäck 在 [Using DNS for responding to ACME challenges](https://hsm.tunnel53.net/article/dns-for-acme-challenges/) 里介绍了一个办法。假如我自己有个可以通过 API 管理的域名，叫 `contoso-acme-responses.com`，只要请管主域的同事加一次 CNAME。

```text
_acme-challenge.intranet.contoso.com.
  CNAME  intranet.contoso.com.contoso-acme-responses.com.
```

以后每次验证，我的客户端都在自己能管理的地方增删 TXT。

```text
intranet.contoso.com.contoso-acme-responses.com.  TXT  <应答值>
```

Let's Encrypt 查询原来的名字，顺着 CNAME 就查到了这条记录。要注意自己用的 ACME 客户端或 DNS 插件也得知道往哪儿写。验证结束清理掉这一次加的值，别把同时进行的其他验证记录也删了。

## 少买一个域名

其实还可以直接从 `contoso.com` 下分一块出来，比如 `acme-challenges.contoso.com`，用 NS 记录把这一块交给另外一组 DNS 服务器管理。

```text
acme-challenges.contoso.com.  NS  ns-cloud-a1.googledomains.com.
acme-challenges.contoso.com.  NS  ns-cloud-a2.googledomains.com.
```

可以查一下谁在回答这个子区的请求。

```bash
dig NS acme-challenges.contoso.com
dig SOA acme-challenges.contoso.com
```

这时候，前面那条 CNAME 的目标也得跟着换，改成 `intranet.contoso.com.acme-challenges.contoso.com.`，然后在刚才委派的子区里写入应答。

```text
intranet.contoso.com.acme-challenges.contoso.com.  TXT  <应答值>
```

为什么还要改 CNAME 呢？仔细看一下名字，`_acme-challenge.intranet.contoso.com` 根本不在 `acme-challenges.contoso.com` 下面。光委派了后者，Let's Encrypt 并不知道该到那里去找。

换个委派位置也可以。直接把 `_acme-challenge.intranet.contoso.com` 这个名字作为一个小区委派出去，客户端就往这个区的根上写 TXT，不必再绕一次 CNAME。跟前一种办法一样，这份权限虽然不能改业务的 A 记录，却能用来通过对应域名的证书验证，交给哪个账号、什么时候撤销，仍然需要管好。

如果一年也加不了几个主机名，每多一个名字请同事配一次 CNAME，我觉得可以接受。如果经常要开新的站点，可以考虑通配符证书。不过一个通配符也就意味着同一把私钥能用在好几个站点上，哪些服务适合共用，还得另外考虑。

关于证书本身，另写过[免费证书和收费证书怎么选](/2026/ssl-certs-compare)和 [HTTPS 该搞清楚的几件事](/2026/https-concepts)。
