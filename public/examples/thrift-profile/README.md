# 一份 Thrift IDL，两版 HTTP 接口

[《用 Thrift IDL 拉齐前后端类型》](https://zhouhua.site/2026/thrift-idl-type-safety) 的配套示例。把 [profile.thrift](./profile.thrift) 里请求的头像从选填改成必填，响应保持不变。

```diff
- 3: optional string avatar (api.body="avatar")
+ 3: required string avatar (api.body="avatar")
```

## 先看结果

| 旧客户端发送给 `PUT /user/42` 的 JSON | 选填 | 必填 |
| --- | ---: | ---: |
| `{"nickname":"A"}` | 200 | 400 |
| `{"nickname":"A","avatar":""}` | 200 | 200 |
| `{"nickname":"A","avatar":"a.png"}` | 200 | 200 |

[call.ts](./call.ts) 第一次调用没有传头像。改成必填以后，TypeScript 在这一行报 `TS2345`。已经发出去的客户端仍然会提交原来的请求，所以还要用原来的 JSON 再测一次。这里的 200 只表示通过了示例的参数校验，handler 没有保存数据。

## 复现

已有博客仓库的读者可以直接进入本目录。也可以用 Git 只检出这份示例。

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/zhouhua/blog.git
cd blog
git sparse-checkout set public/examples/thrift-profile
cd public/examples/thrift-profile
```

只想看前端生成的三个请求，安装 Node.js 24 即可。

```sh
node call.ts
```

完整测试需要 Node.js 和 npx、Go、Apache Thrift 编译器、hz 和 thriftgo。以下为测试使用的版本。安装后请确认这些命令在 PATH 中，首次运行时 npx 和 Go 需要下载依赖。

| 工具 | 版本 | 用途 |
| --- | --- | --- |
| Node.js / TypeScript | 24 / 5.9.3 | 运行生成脚本和类型检查 |
| Apache Thrift | 0.22.0 | `thrift --gen json` 输出接口的结构化描述 |
| hz / thriftgo | 0.9.7 / 0.4.3 | 生成 Go 模型、路由和 handler |
| Go / Hertz | 1.26.2 / 0.10.4 | 在进程内回放请求 |

```sh
sh verify.sh
```

[verify.sh](./verify.sh) 在临时目录生成两版代码，结束时清理。测试会检查必填版确实只出现预期的一个缺字段错误，并验证两版的 HTTP 状态码。最后打印 `OK: both versions checked against identical requests` 即通过。

## 源码导读

1. [profile.thrift](./profile.thrift) 定义请求、响应、路由和字段位置。实验只改第三个请求字段。
2. [generate.mjs](./generate.mjs) 读取 Apache Thrift 输出的 JSON，生成 [client.ts](./client.ts)。它只支持此例中的字符串字段、单个 PUT 方法和一个路径参数，遇到不支持的字段类型会报错。
3. [call.ts](./call.ts) 将选填版生成的路径、方法和请求体保存为三条测试输入。
4. [binding_test.go](./binding_test.go) 用同一份输入测试选填和必填两版接口，核对状态码、路径、最终绑定的 id 和昵称。不连接数据库，也不启动监听端口。

同一个接口的 [OpenAPI 示例](../profile-contract/) 演示了另一条生成路径。那里的 Go 测试只用 `encoding/json` 解码，这里还执行了 Hertz 的 `BindAndValidate`。可以对照两边漏传字段时的结果。
