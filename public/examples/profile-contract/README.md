# OpenAPI 接口变更对照

[《我为什么改用 OpenAPI 定义 HTTP 接口》](https://zhouhua.site/2026/openapi-contract-center) 的配套代码。

旧客户端只想改昵称，发出下面这条请求。接口改了以后，它还能用吗？

```http
PUT /user/42 HTTP/1.1
Content-Type: application/json

{"nickname":"A"}
```

## 三次改动分别影响了什么

每一行都和[原始定义](./profile.yaml)单独比较。点击文件名可以直接查看修改的位置。

| 定义 | 请求格式 | 必填字段 | 上面的请求 |
| --- | --- | --- | --- |
| [profile.yaml](./profile.yaml#L14-L30) | JSON | nickname | 有效 |
| [upload.yaml](./upload.yaml#L14-L26) | JSON 或 multipart | nickname | 有效 |
| [required.yaml](./required.yaml#L25-L30) | JSON | nickname、avatar | 缺少头像 |
| [only-form.yaml](./only-form.yaml#L14-L23) | multipart | nickname | 不接受 JSON |

改成必填只动了一行，旧客户端发来的数据就不再符合约定。

```diff
- required: [nickname]
+ required: [nickname, avatar]
```

## 在本地运行

只需要这个目录的话，可以用 Git 的稀疏检出。

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/zhouhua/blog.git
cd blog
git sparse-checkout set public/examples/profile-contract
cd public/examples/profile-contract
```

下面几项实验可以单独运行，不用启动博客或 API 服务。测试使用 Node.js 24、Go 1.26.2、oapi-codegen v2.4.1、oasdiff v1.11.7 和 Apache Thrift 0.22.0。

### 1. 检查客户端发出的请求

从[生成的类型](./upload.d.ts#L49-L57)到[组装请求](./client.ts)，最后用[测试脚本](./check.mjs)验证路径、请求头、昵称和文件内容。目录里已有生成结果，只运行下面这一条就可以。

```sh
node check.mjs
```

如需重新生成并检查类型，首次执行 npx 需要下载工具。

```sh
npx --yes openapi-typescript@7.10.1 upload.yaml -o upload.d.ts
npx --yes --package=typescript@5.9.3 tsc --strict --noEmit --lib es2022,dom client.ts
```

测试只在本地构造和解析 Request，文件内容是用于断言的测试字节。

### 2. 比较接口兼容性

```sh
oasdiff breaking profile.yaml upload.yaml --fail-on ERR
oasdiff breaking profile.yaml required.yaml --fail-on ERR
oasdiff breaking profile.yaml only-form.yaml --fail-on ERR
```

依次执行。第一条预期退出码为 0。后两条故意引入不兼容变更，预期均返回 1，分别报告 request-property-became-required 和 request-body-media-type-removed。

### 3. 观察 Go 如何处理缺失值

[fields_test.go](./fields_test.go) 将省略字段、空字符串和 null 分别传给两版结构体。

```sh
oapi-codegen -generate types -package api profile.yaml > optional.gen.go
oapi-codegen -generate types -package api required.yaml > required.gen.go
go test -v optional.gen.go fields_test.go
go test -v required.gen.go fields_test.go
```

两份生成文件定义了同名类型，测试时一次只选其中一份。观察同一组 JSON 在解码后重新编码的结果。没有传 avatar 时，第一版不输出 avatar，第二版输出空字符串。这里有意只用 encoding/json，未接入请求校验器。

```sh
oapi-codegen -generate types -package api upload.yaml
oapi-codegen -generate client -package api upload.yaml
```

第一条查看两种请求体的字段类型。第二条查看 ClientInterface 中哪些方法直接接受结构体，哪些需要自己提供 io.Reader。

### 4. 查看 Thrift 生成的字段

[profile.thrift](./profile.thrift) 使用自定义的 `api.*` 注解。这里只比较 Apache Thrift 生成的 Go 类型，项目内部的文档转换脚本没有随附。

```sh
mkdir -p old new
thrift --gen go -out old profile.thrift
sed 's/optional string avatar/required string avatar/' profile.thrift > changed.thrift
thrift --gen go -out new changed.thrift
grep -A4 'type UpdateUserRequest struct' old/profile/profile.go new/profile/changed.go
```

两个版本中 Avatar 的类型分别是 *string 和 string。注意 Thrift 结构体含路径参数 ID，OpenAPI 的请求体结构没有这个字段。
