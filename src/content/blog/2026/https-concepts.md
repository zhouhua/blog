---
title: HTTPS 如何确认网站的身份
description: 网站证书谁都能下载。浏览器怎么知道，跟它建立连接的服务器有权使用这张证书？从两次签名说起，看看证书、密钥协商和对称加密分别解决了什么问题。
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

打开一个 HTTPS 网站，在浏览器里能看到它的证书，还可以原样下载一份。

介绍 HTTPS 时，常有人把证书比作网站的身份证。这个比方有个地方容易让人误会。我下载的证书跟网站发给你的那份一模一样，域名没错，没过期，签发机构也没问题。浏览器怎么知道我拿来的是别人的证书？

看一次用证书认证的 TLS 1.3 完整握手，里面有两处签名很容易混淆。

| 谁签名 | 签的是什么 | 浏览器拿什么验证 |
| --- | --- | --- |
| 签发机构（CA） | 证书里待签名的部分，包括域名和网站的公钥 | 签发机构的公钥 |
| 服务器 | 这一次握手到目前为止的消息摘要和规定的上下文 | 网站证书里的公钥 |

第一份签名在颁发证书的时候就做好了，跟着证书一起下载回来。第二份得等浏览器发起这次连接以后，用网站的私钥现算。只复制证书，过得了第一关，过不了第二关。

## 分别验证域名和签名

我用 OpenSSL 建了一个临时的 CA，让它给 `www.example.test` 签一张证书。验证时只信任这个测试 CA。同一张证书，拿 `www.example.test` 去验可以通过，换成 `api.example.test` 就会报 `hostname mismatch`。

做这个检查只用到了 CA 的证书和网站的证书。两个文件都是公开的，任何人拿到它们，验证结果都一样。

再做一次实验，我从网站证书里取出公钥，用对应的私钥给一段文字签名。然后把公钥、文字和签名放在一起验证。

| 保持不变 | 改动 | 本地结果 |
| --- | --- | --- |
| 公钥和消息 | 用对应的私钥签名 | `Verified OK` |
| 公钥和消息 | 换另一把私钥签名 | `Verification failure` |
| 公钥和原来的签名 | 把消息末尾的 A 改成 B | `Verification failure` |

[完整的实验脚本](https://github.com/zhouhua/blog/blob/main/public/examples/web-lab/tls.sh)会生成临时密钥，跑完这几项检查再清理文件。这里用两段文字演示签名和消息之间的关系。TLS 握手时，服务器签名的内容要复杂一些。

## TLS 握手时签了什么？

```text
浏览器                                      服务器
  | ---- ClientHello，支持的算法、密钥份额 ----> |
  | <--- ServerHello，选定的算法、密钥份额 ---- |
  | <--- EncryptedExtensions、Certificate ---- |
  | <--- CertificateVerify、Finished -------- |
  | ---- Finished --------------------------> |
  | <========== HTTP 请求和响应 =============> |
```

上面省掉了可选消息，假设双方在第一次交换时就选好了合适的密钥交换参数，服务器也不要求客户端提供证书。

服务器发来的 `Certificate` 里有网站证书和建立信任链所需的中间证书。紧接着的 [`CertificateVerify`](https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4.3) 才是前面第二次验签用的消息。

这次签名的输入里包含截至 `Certificate` 的握手消息摘要。换一次连接，浏览器发来的随机数、双方交换的临时密钥材料都可能变。即使把以前收到的证书连同当时的签名一起拿过来，也对不上这一次的握手记录。

后面的 `Finished` 还要用从握手密钥派生出来的密钥校验握手记录，双方据此确认前面的协商结果。光看网站证书上的签名，这几件事一件也做不了。

## 信任链从哪里开始

第一项实验里，我事先告诉了 OpenSSL 要信任哪个 CA。平时打开网站，没人问过我这个问题，浏览器从哪里知道该信任谁？

先看一张网站证书。`Subject Alternative Name`（SAN）列出证书适用的名字，`Validity` 规定有效期，`Issuer` 说明是谁签发的。证书里还有网站的公钥。

把网站证书存成 `cert.pem`，用 OpenSSL 可以看完整内容。只想核对域名和有效期的话，第二条命令就够了。

```bash
openssl x509 -in cert.pem -text -noout
openssl x509 -in cert.pem -noout -subject -issuer -dates -ext subjectAltName
```

按[域名匹配规则](https://www.rfc-editor.org/rfc/rfc9525.html#section-6.3)，证书里只有 `*.example.com`，访问 `www.example.com` 没问题，访问 `example.com` 或者 `a.b.example.com` 就不行了。所以经常会看到一张证书里既有 `*.example.com`，又单独写了一次 `example.com`。

证书里的网站公钥用来验证握手签名。那用来验证这张证书的公钥从哪里来？通常在签发它的那张中间证书里。

```text
根 CA（系统 / 浏览器预装）
  ↓
中间 CA（服务器应下发）
  ↓
叶证书（你的站点）
```

浏览器可以用中间 CA 的公钥验证网站证书上的签名，再往上验证中间证书。沿着这条链往上找，最终得找到一个操作系统或浏览器事先信任的根。

根证书通常是自己给自己签名的。我在前面做实验时，自己也签了一张。要是签名能验过就值得信任，谁都可以给任意网站发证书了。我的实验能通过，关键就在于验证时我明确指定了这个根。把它随网站证书一起发给别人的浏览器，对方并不会因此信任它。

这也能解释一个挺麻烦的现象。同一个站点，在自己电脑上打开好好的，换一台设备却提示证书有问题。有可能服务器少发了一张中间证书，自己的浏览器以前见过，正好还能找到，另一台设备却没找到。

证书签发之前，CA 还得确认谁有权申请这个域名的证书。怎么证明域名归自己管理，单独写在了[内网站点的 DNS 验证](/2026/dns-acme-challenge)里。至于要不要核验组织身份，可以看[免费证书和收费证书怎么选](/2026/ssl-certs-compare)。

## 网页内容用什么加密

既然已经有了一对公私钥，是不是浏览器用公钥加密请求，服务器用私钥解开，再反过来把网页发给浏览器呢？

在上面这次 TLS 1.3 握手里，网站用证书对应的私钥签名，协商通信密钥用的是另外一套临时密钥。以 ECDHE 为例，可以把其中的计算简化成下面几行。大写的 G 是双方约定好的椭圆曲线上的基点。

```text
浏览器临时选一个数 a，发出 A = aG
服务器临时选一个数 b，发出 B = bG

浏览器计算 aB = a(bG)
服务器计算 bA = b(aG)
```

双方得到了同一个点。旁观者能看到 A、B 和 G，在选用合适的曲线和参数时，却很难据此算出这个共同的结果。随后双方从共享秘密和握手记录中派生密钥，两个传输方向各用各的密钥。真正传送网页时，用的是 AES-GCM 或 ChaCha20-Poly1305 这样的对称加密算法，接收方也能检查数据有没有被改过。

这里还有个问题。假如有人在中间分别跟两边做一次密钥交换，浏览器和他算出一份秘密，他再跟网站算出另外一份，两边看起来都能正常加密。前面那次握手签名恰好就用在这里。交换过的临时公钥也在签名覆盖的握手记录里，换掉它们，原来网站的签名就通不过了。

使用临时密钥还有个好处。假如有人把今天的通信都录了下来，明年拿到了网站证书对应的私钥，只凭这把长期私钥，也没办法倒推出今天那次连接用的临时密钥。这就是常说的前向保密。

有时候会在 TLS 1.2 的配置里看到这么长一串名字，`TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256`。拆开看，ECDHE 用来协商密钥，RSA 用来认证，AES-128-GCM 保护传输的数据，SHA-256 用在这套协议的密钥派生等计算里。TLS 1.3 把密钥交换和签名算法分开协商，套件名就短了很多，比如 `TLS_AES_128_GCM_SHA256`。

TLS 1.2 一次常规的完整握手通常需要两个往返，TLS 1.3 在第一次发消息时就把密钥份额带上了，顺利的话一个往返就可以开始发请求。恢复以前的会话还可能用到 0-RTT。不过提前发出去的请求有被重复处理的风险，我不会拿下单这样的操作去省这一次往返。

浏览器和服务端完成协商以后，应用服务器读到的 HTTP 请求仍然可以是这样。

```http
GET /articles?page=2 HTTP/1.1
Host: example.com
Accept: text/html
```

如果 TLS 在 CDN 上终止，CDN 就能读到这里的 `page=2`。CDN 回源用什么协议、有没有验证源站的证书，是另一条连接上的事。遇到这种部署，我会把浏览器到 CDN、CDN 到源站分开检查。

## SSL 和 TLS 的关系

外面卖的还叫 SSL 证书，Nginx 的配置也叫 `ssl_certificate`，怎么说到握手就都改口叫 TLS 了？SSL 是早先那几版协议的名字，TLS 从 1.0 开始重新编号。名字沿用下来了，配置里允许协商的版本却得单独看。

| 协议 | 发布年份 | 现在给普通网站配的时候 |
| --- | --- | --- |
| SSL 2.0 / 3.0 | 1995 / 1996 | 关掉 |
| TLS 1.0 / 1.1 | 1999 / 2006 | 停用 |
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

如果担心多一次握手太慢，也得看这个页面实际上建了几次新连接。一个页面里有二十张同域名的图片，浏览器可以复用连接，HTTP/2 还可以在一个连接上同时发多个请求。把一次完整握手的耗时乘以二十，多半把这笔开销算大了。

## 已经有了 301，为什么还要 HSTS？

假如浏览器还没有这个域名的 HSTS 记录，也没主动升级到 HTTPS，访问 `http://example.com` 时，得先发出一次明文请求，收到 301 以后才知道应该跳转。前面讲了半天的证书和握手签名，在这一次请求里都还没用上。

[HSTS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security) 的办法是，在一次成功的 HTTPS 响应里告诉浏览器，以后再访问这个域名，直接用 HTTPS。比如下面的响应头让浏览器记住一周。

```http
Strict-Transport-Security: max-age=604800
```

下一次就算点到一个 HTTP 链接，浏览器也可以在发送请求之前先把它改成 HTTPS。301 发生在发出第一次请求之后，HSTS 在浏览器发请求之前就起作用了。

每次收到有效的 HSTS 响应头，浏览器都会重新计算到期时间。今天把这行头删掉，以前来过的浏览器仍然可能记得上一次的要求。要主动撤销这条动态记录，得通过正常的 HTTPS 响应发 `max-age=0`。

假如现在连 HTTPS 都打不开了，想先用 HTTP 告诉浏览器「刚才那条不算了」，它又怎么知道这句话是我说的呢？

第一次访问时，浏览器可能还没有这条记录。[HSTS 预加载](https://hstspreload.org/)把一批域名的策略提前放进浏览器。主域如果声明 `includeSubDomains`，还会影响子域，得先确认它们都支持 HTTPS。网页能加载哪些脚本、能不能被嵌进别人的页面，则由[另外一些响应头](/2026/web-security-basics)决定。

<details>
<summary>在 Nginx 里分别配置 301 和 HSTS</summary>

下面这个静态站点把跳转写在 80 端口，把 HSTS 写在 443 端口。`fullchain.pem` 里第一张是网站证书，后面依次放中间证书。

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

如果还要限制 TLS 1.2 的套件，可以把上面的 `ssl_protocols` 一行换成下面三行。这里的 [`ssl_ciphers`](https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_ciphers) 不负责设置 TLS 1.3 的套件。

```nginx
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305';
ssl_prefer_server_ciphers off;
```

一周后确认没有问题，可以逐步延长时间。下面每次只选一行，替换原来的 `add_header`。最后一行里的 `preload` 表示愿意加入预加载列表，还得另行提交申请。

```nginx
# 1. 先观察一周
add_header Strict-Transport-Security "max-age=604800" always;

# 2. 延长到 30 天
add_header Strict-Transport-Security "max-age=2592000" always;

# 3. 再延长到一年
add_header Strict-Transport-Security "max-age=31536000" always;

# 4. 所有子域都 HTTPS 后才加 includeSubDomains
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

# 5. 最后才考虑 preload（可选，谨慎）
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
```

</details>

## 证书没过期也可能要换

如果私钥泄露，得生成新的密钥对、重新签发证书，并[吊销原来的证书](https://letsencrypt.org/docs/revoking/)。只换一份证书文件，继续用原来的私钥，别人仍然能拿那把私钥给新的握手签名。

CA 可以通过证书吊销列表（CRL）、在线证书状态协议（OCSP）等方式发布吊销信息。支持 OCSP Stapling 时，服务器还能把 CA 签过名的状态响应随握手一起发给客户端。至于客户端什么时候知道一张证书已经被吊销，还跟它采用的检查方式和缓存有关。

比如 [Let's Encrypt 已经关闭了 OCSP 服务](https://letsencrypt.org/2025/08/06/ocsp-service-has-reached-end-of-life/)。看不到 OCSP 响应，不能直接推断证书有没有被吊销。

<details>
<summary>使用支持 OCSP 的证书时，怎样检查 Stapling？</summary>

先看证书有没有提供 OCSP 地址。如果 CA 已停用这项服务，就不用照着下面配了。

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
openssl s_client -connect example.com:443 -servername example.com -status < /dev/null
```

</details>

<details>
<summary>用 OpenSSL 检查服务器实际发出的证书</summary>

配置改完，我会从外面看一下这个域名到底发出了哪几张证书。尤其前面还有 CDN 或者负载均衡的时候，刚换的那张证书，可能根本就没发到浏览器手里。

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

</details>

我觉得 HTTPS 最容易让人高估的地方，也跟开头的「身份证」有关。假如我把网址里的一个字母看错了，打开的是另一个域名，那个站点完全可能有一张自己的有效证书。浏览器可以确认它连到的是地址栏里的域名，却无从知道我原来打算去的是哪一家。
