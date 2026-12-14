---
title: HTTPS 该搞清楚的几件事
description: 网站证书是公开的，谁都可以下载一份。那浏览器凭什么相信，跟它通信的就是这家网站？
tags:
  - HTTPS
  - 安全
  - 网络
category: 技术
hero: ./https-concepts-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/m_HRfLhgABo?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-05-07 22:36:16
---

打开一个 HTTPS 的网站，在浏览器里可以看到它的证书，还可以把证书下载下来。

以前介绍 HTTPS 的时候，经常会打个比方，说证书相当于网站的身份证。这个比方有个地方我觉得挺容易让人误会。既然我也能拿到你网站的证书，假如我把它装到自己的服务器上，浏览器怎么知道我这张身份证是借来的呢？

## 先看一个请求

比如在网页上打开下面这个地址。

```text
https://example.com/articles?page=2
```

先只看 HTTP/1.1，把浏览器发的内容简化一下，应用服务器最后收到的东西大致是这样的。

```http
GET /articles?page=2 HTTP/1.1
Host: example.com
Accept: text/html
```

把地址开头的 `https` 改成 `http`，服务器仍然可以收到同样几行字。区别是用 HTTP 直接传输的时候，中途经过的网络设备有机会看到 `page=2`，还可能在返回的文章里加上一段我原来没写过的内容。用了 HTTPS，浏览器和终止 TLS 的那台服务器之间传输的请求和响应，旁边的人很难读出原文，内容被改过也能被发现。

不过我要是自己搭一台服务器，跟浏览器商量好怎么加密，再把一份我编的文章加密了发过去，前面这两件事我一样能做到。所以还得加一条，浏览器得确认刚才跟它商量的到底是不是 `example.com` 对应的服务器。

| 拿哪一段来比较 | 普通 HTTP | HTTPS |
| --- | --- | --- |
| 默认端口 | 80 | 443 |
| 建好连接以后 | 可以直接发 HTTP 请求 | 先协商安全连接，连接可以复用 |
| 请求路径、查询参数和正文 | 直接传输 | 在 TLS 保护的连接中传输 |
| 中途修改响应 | HTTP 本身不提供完整性保护 | 接收方能发现认证校验失败 |
| 对方是不是目标主机 | HTTP 本身不核实 | 浏览器验证证书和握手签名等信息 |

这里说的保护也有范围。走 CDN 的网站，浏览器到 CDN、CDN 到源站是两段连接。第一段用 HTTPS，不等于第二段也已经配好了。浏览器地址栏里也看不出来 CDN 拿什么办法跟源站通信。至于有没有人访问了某个 IP、传了多少数据，这些信息也不能指望靠 HTTPS 全藏起来。

## 证书里有什么

拿一份网站证书，用 OpenSSL 看一下。

```bash
openssl x509 -in cert.pem -text -noout
```

`Issuer` 是谁签发的，`Validity` 是哪段时间有效，`Subject Alternative Name`（SAN）里列的是这张证书能用在哪些名字上。还有一大段看起来没什么规律的数字，是公钥。

比如证书里只有 `*.example.com`，访问 `www.example.com` 没问题，访问 `example.com` 或者 `a.b.example.com` 就不行了。所以经常会看到一张证书里既有 `*.example.com`，又单独写了一次 `example.com`。

这几个名字我也可以自己填，浏览器凭什么相信呢？因为证书上有签发机构（CA）的数字签名。我自己改一个字，原来的签名就对不上了。可是用来验证这个签名的公钥又是谁给的呢？通常在另一本证书里。

```text
根 CA（系统 / 浏览器预装）
  ↓
中间 CA（服务器应下发）
  ↓
叶证书（你的站点）
```

这么一层层往上找，最后找到操作系统或者浏览器本来就信任的根证书。平时给 Nginx 配的 `fullchain.pem`，通常是把网站自己的证书放在前面，后面跟着需要的中间证书。根证书就算跟着发过去，对方原来不信任，也不会因为你发给他一份就信任了。

这也能解释一个挺麻烦的现象。同一个站点，在自己电脑上打开好好的，换一台设备却提示证书有问题。有可能服务器少发了一张中间证书，自己的浏览器以前见过，正好还能找到，另一台设备却没找到。

如果只想看几个最常用的字段，可以省掉前面那一大段公钥和扩展信息。

```bash
openssl x509 -in cert.pem -noout -subject -issuer -dates -ext subjectAltName
```

| 看到的字段 | 我一般会拿它跟什么比较 |
| --- | --- |
| Subject Alternative Name | 浏览器实际访问的主机名，尤其是有无 www 的两个地址 |
| Not Before 和 Not After | 客户端的时钟以及下一次自动续期的时间 |
| Subject 和 Issuer | 这张证书签给了谁，下一张中间证书应该找谁 |
| Extended Key Usage | 如果有这项限制，是否包含 TLS 服务器认证 |
| Public Key Algorithm | 这张证书用的是 RSA 还是椭圆曲线公钥，老客户端是否支持 |

还有一类经常被放在一起讲的叫 DV、OV、EV。它们区分的是签发之前核验了哪些东西。DV 要确认域名控制权，OV 要核实组织信息，EV 对组织和申请授权的核实还有额外要求。这个区别跟网页用什么算法加密是两件事，费用放在[另一篇](/2026/ssl-certs-compare)里细说。

## 还缺一把私钥

到现在为止，只能说明眼前这份证书确实是 CA 给这个域名签发的。开头我下载下来的那一份，一样能通过前面的检查。

以一次用证书认证的 TLS 1.3 完整握手为例，省略掉一些细节，大致是这么个过程。

```text
浏览器                                      服务器
  | ---- ClientHello，支持的算法、密钥份额 ----> |
  | <--- ServerHello，选定的算法、密钥份额 ---- |
  | <--- EncryptedExtensions、Certificate ---- |
  | <--- CertificateVerify、Finished -------- |
  | ---- Finished --------------------------> |
  | <========== HTTP 请求和响应 =============> |
```

注意 `CertificateVerify`。服务器要用自己保存的私钥，对这一次握手到目前为止的内容做签名。浏览器拿证书里的公钥就可以验证。每次握手的内容都不一样，连上一次的签名一起拿过来，也没用。

所以配置 HTTPS 的时候有两个看起来很像的文件。一个是可以发给任何人的证书，另一个 `privkey.pem`，才是无论如何不能跟着发出去的东西。

## 网页用什么加密

既然已经有了一对公私钥，是不是浏览器用公钥加密请求，服务器用私钥解开，再反过来把网页发给浏览器呢？

刚才那次握手里，双方一开始就各自给了对方一份临时的密钥交换材料。以 ECDHE 为例，双方结合自己保留的临时私有信息，各自算出相同的共享秘密，再从中派生出不同方向用的密钥。后面传网页用的是 AES-GCM 或者 ChaCha20-Poly1305 这样的对称加密算法，数据在路上被改过也能发现。

这还有个好处。假如有人把今天的通信都录了下来，明年拿到了网站证书对应的私钥，只凭这把长期私钥，也没办法倒推出今天那次连接用的临时密钥。这就是常说的前向保密。

有时候会在 TLS 1.2 的配置里看到这么长一串名字，`TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256`。拆开看，ECDHE 用来协商密钥，RSA 用来认证，AES-128-GCM 保护传输的数据，SHA-256 用在这套协议的密钥派生等计算里。TLS 1.3 把密钥交换和签名算法分开协商，套件名就短了很多，比如 `TLS_AES_128_GCM_SHA256`。

TLS 1.2 一次常规的完整握手通常需要两个往返，TLS 1.3 在第一次打招呼的时候就把密钥份额带上了，顺利的话一个往返就可以开始发请求。恢复以前的会话还可能用到 0-RTT。不过提前发出去的请求有被重复处理的风险，我不会拿下单这样的操作去省这一次往返。

## SSL 和 TLS

外面卖的还叫 SSL 证书，Nginx 的配置也叫 `ssl_certificate`，怎么说到握手就都改口叫 TLS 了？SSL 是早先那几版协议的名字，TLS 从 1.0 开始重新编号。名字沿用下来了，配置里允许协商的版本却得单独看。

| 协议 | 发布年份 | 现在给普通网站配的时候 |
| --- | --- | --- |
| SSL 2.0 / 3.0 | 1995 / 1996 | 关掉 |
| TLS 1.0 / 1.1 | 1999 / 2006 | 不再给新站点启用 |
| TLS 1.2 | 2008 | 为仍在使用的客户端保留合适的套件 |
| TLS 1.3 | 2018 | 双方都支持时优先用 |

同样是 TLS 1.2，网上还能看到两种看起来不大一样的握手图。一种是客户端产生预主密钥，用证书里的 RSA 公钥加密后发过去。另一种却在服务器返回证书以后，又多了一步交换临时参数。前一种讲的是以前的 RSA 密钥交换，不能拿来解释前面那个 ECDHE 套件。

把后一种也画一下，跟上面的 TLS 1.3 比较。

```text
浏览器                                         服务器
  | ---- ClientHello --------------------------> |
  | <--- ServerHello、Certificate --------------- |
  | <--- ServerKeyExchange、ServerHelloDone ---- |
  | ---- ClientKeyExchange --------------------> |
  | ---- ChangeCipherSpec、Finished ------------> |
  | <--- ChangeCipherSpec、Finished ------------- |
  | ================ HTTP 数据 ================= |
```

上面几行是消息的先后次序，有些可以一起发出去，不能数一下箭头就说一共往返了几次。RSA 证书也可以拿来给临时交换的参数签名，所以看到证书是 RSA，同样推不出这次用的一定是老式的 RSA 密钥交换。

给 TLS 1.2 选套件时，Nginx 里可以看到这样的配置。这里只是几种常见组合，没列全。

```nginx
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305';
ssl_prefer_server_ciphers off;
```

`ssl_ciphers` 里的名字没有开头的 TLS，写法也跟前面那一长串不完全一样。它主要管到 TLS 1.2，别把 TLS 1.3 的套件名加在这里，以为已经对新协议也做了限制。最后协商出什么还跟 Nginx 链接的 TLS 库、证书和客户端有关。

如果担心多一次握手太慢，也得看这个页面实际上建了几次新连接。一个页面里有二十张同域名的图片，浏览器可以复用连接，HTTP/2 还可以在一个连接上同时发多个请求。把一次完整握手的耗时乘以二十，多半把这笔开销算大了。

## 已经跳转了，为什么还要 HSTS

把 HTTP 请求全部 301 到 HTTPS，看起来已经够了。可是浏览器第一次访问 `http://example.com`，得先把这个明文请求发出去，收到了服务器的答复，才知道应该跳转。我们前面说的那些检查，在收到这条 301 的时候一个也还没做。

[HSTS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security) 的办法是，在一次成功的 HTTPS 响应里告诉浏览器，以后再访问这个域名，直接用 HTTPS。比如下面的配置让它先记一周。

```nginx
server {
    listen 80;
    server_name example.com;
    return 301 https://example.com$request_uri;
}

server {
    listen 443 ssl;
    server_name example.com;

    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    add_header Strict-Transport-Security "max-age=604800" always;

    root /var/www/example.com;
    location / {
        try_files $uri $uri/ =404;
    }
}
```

配置项里还有不少 `ssl`，实际用的协议已经是 TLS 了。协议和套件的选择可以对照 [OWASP 的建议](https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html)。

浏览器第一次来，还没有这条记录怎么办？可以考虑申请进[预加载列表](https://hstspreload.org/)。不过我会先把证书自动续期跑通，逐步延长 `max-age`，确认所有子域也都能用 HTTPS，再考虑 `includeSubDomains` 和预加载。公司里只要还有一个很久没人管的 HTTP 子站，用主域名替它做了这个决定，它就可能打不开了。

下面几行是不同阶段的配置，实际只留其中一行。

```nginx
# 1. 先短窗观察（约 1 周）
add_header Strict-Transport-Security "max-age=604800" always;

# 2. 稳定后拉到约 1 个月
add_header Strict-Transport-Security "max-age=2592000" always;

# 3. 确认无误再拉到 1 年
add_header Strict-Transport-Security "max-age=31536000" always;

# 4. 所有子域都 HTTPS 后才加 includeSubDomains
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

# 5. 最后才考虑 preload（可选，谨慎）
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
```

每次浏览器收到有效的 HSTS 响应头，都会重新计算过期时间。所以先设一周，过两天去掉这个头，原来来过的用户仍然可能记得上次的要求。要主动撤销，得在正常的 HTTPS 响应里发 `max-age=0`。如果站点已经连 HTTPS 都打不开了，想临时用 HTTP 告诉浏览器「刚才那条不算了」，它又怎么知道这句话是我说的呢？

申请预加载还要经过另外一道手续。只写上 `preload` 不会自动进浏览器的列表，从列表里移除也得等相应的版本更新。所以我会把它当成单独的一次决定。

## 一起配置的几个响应头

有些 Nginx 配置会紧挨着 HSTS 写上这几行。

```nginx
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
```

一行管网页能否被嵌到别的页面里，一行影响浏览器怎么处理文件类型，后两行分别管跳转时会带上多少来源信息，以及页面可以用哪些设备能力。跟前面协商的 AES、RSA 都没有关系。比如我的一个页面本来就要嵌到别的站点里演示，照搬 `SAMEORIGIN`，对方看到的很可能只剩下一个空框。CSP 和这几项的关系在[这篇文章](/2026/web-security-basics)里举了例子。

## 证书还没到期

证书明年才过期，今天发现私钥泄露了，总不能等到明年再作废。所以除了到期时间，还有吊销这件事。CA 可以发布吊销列表（CRL），也可以提供在线查询（OCSP）。支持 OCSP Stapling 时，服务器能把 CA 签过名的状态响应一起发给客户端，省掉另外一次查询。

以前不少 Nginx 的配置例子都会顺手打开 `ssl_stapling`。不过 [Let's Encrypt 已经停止提供 OCSP 服务](https://letsencrypt.org/2024/12/05/ending-ocsp/)，用它的证书就不用照抄这几行了。

如果 CA 仍然提供 OCSP，可以先看看网站证书里给的响应地址。

```bash
openssl x509 -in cert.pem -noout -ocsp_uri
```

在 [Nginx 的 SSL 模块](https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_stapling)里，这几行分别控制要不要附带响应、验证响应时信任哪些证书，以及怎么解析响应服务的地址。路径和 DNS 要按实际环境填，信任文件要包含验证所需的签发机构、中间和根证书。

```nginx
ssl_stapling on;
ssl_stapling_verify on;
ssl_trusted_certificate /etc/nginx/ca/issuer-and-roots.pem;
resolver 192.0.2.53 valid=300s;  # 示例地址，换成自己的 DNS
resolver_timeout 5s;
```

服务端配完以后，可以这样看它有没有把响应发出来。

```bash
openssl s_client -connect example.com:443 -servername example.com -status < /dev/null 2>&1 \
  | grep -A2 "OCSP Response Status"
```

这里没有输出，有可能是服务器还没取到响应，也有可能证书里根本没有对应的服务。得先弄明白用的 CA 怎么发布吊销信息，不能拿这个命令有没有匹配到一行字，作为所有站点的验收条件。

## 哪一层出了问题

配置改完，我会从外面看一下这个域名到底发出了哪几张证书。尤其前面还有 CDN 或者负载均衡的时候，我刚才换的那张证书，可能根本就没发到浏览器手里。

```bash
openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null
```

`-servername` 指定握手里带的主机名。同一台机器上放了好几个网站，连到 IP 却没告诉它要看哪个网站，拿到的可能是默认站点的证书。`-showcerts` 只是把对方发过来的链列出来。还要验证名字和证书链的话，可以在有相应根证书的环境里这样试。

```bash
openssl s_client -connect example.com:443 -servername example.com \
  -verify_hostname example.com -verify_return_error </dev/null
```

我会把看起来很像的几个故障分开处理。

| 现象 | 先看什么 |
| --- | --- |
| 只有去掉 www 才能打开 | 两个名字是不是都在 SAN 里，重定向之前的站点也要有证书 |
| 自己能打开，另外一台机器不行 | 中间证书有没有漏，根证书、系统时间和协议支持有什么不同 |
| 磁盘上的证书已经更新，外面看到的还是旧日期 | Nginx 有没有加载成功，域名是否指向另一台负载均衡或 CDN |
| 主站正常，一个子站突然打不开了 | 父域名最近有没有加上 includeSubDomains |
| 老客户端升级服务端后连不上 | 核对协议、签名算法和套件交集，再判断还要不要兼容这个客户端 |

以前经常把 Heartbleed、POODLE、BEAST 列在一起。放到维护上区别很大，前一个涉及有问题的 OpenSSL 实现，需要更新软件，评估密钥是否泄露，必要时换密钥和证书。后两个涉及旧版协议和加密方式，继续保留 SSL 3.0、TLS 1.0 等老配置才是要先解决的事情。改一次 `ssl_ciphers` 并不能替代更新系统里的库。

公网站点也可以用 [SSL Labs](https://www.ssllabs.com/ssltest/) 检查证书链和协议。至于 CA 是怎么确认一个域名归谁管理的，另写在了 [ACME 这篇文章](/2026/dns-acme-challenge)里。
