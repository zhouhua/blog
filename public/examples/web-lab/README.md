# 两个本地实验

### [HTTPS 如何确认网站的身份](https://zhouhua.site/2026/https-concepts)

用 [tls.sh](./tls.sh) 分别检查主机名和数字签名。只用临时生成的证书和密钥，不修改设备的信任设置。示例用两段文本演示验签，不建立 TLS 连接。

```sh
sh tls.sh
```

测试环境使用 OpenSSL 4.1.0。预期看到一次主机名不匹配和两次验签失败，脚本会检查失败原因。最后一行以 OK 开头表示测试符合预期。

### [从一次改昵称的请求看 CORS、CSRF 和 XSS](https://zhouhua.site/2026/web-security-basics)

[cors.mjs](./cors.mjs) 使用 Node.js 内置模块启动两个本地 HTTP 服务。运行后打开终端输出的地址，查看浏览器里的表格和 Network 面板。实验只记录请求的次数和顺序，不读取登录凭证，不写入数据库。

```sh
node cors.mjs
```

测试环境使用 Node.js 24 和 Chrome。四行模拟写入次数应为 1、0、1、1。前三次浏览器报告的 CORS 错误是实验的一部分。一次只打开一个标签页，刷新会清空计数，结束时在终端按 Ctrl+C。
