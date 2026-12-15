---
title: 我为什么改用 OpenAPI 定义 HTTP 接口
description: 用 Thrift 统一前后端类型以后，我们还得自己维护一套 HTTP 注解。拿修改用户资料的接口做了几次实验，看看直接写 OpenAPI 能省掉哪些工作，哪些还得自己做。
tags:
  - OpenAPI
  - 契约
  - TypeScript
  - Go
  - Thrift
category: 技术
hero: ./openapi-contract-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/iar-afB0QQw?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-08-25 16:27:34
---

以前写过一篇[用 Thrift IDL 拉齐前后端类型](/2026/thrift-idl-type-safety)，介绍我们怎么用一份 Thrift 文件生成 Go 结构体、TypeScript 类型、接口调用代码和文档。后来再做类似的项目，我直接用了 OpenAPI。

前一篇里想解决的问题倒是解决得挺好。给接口加个字段，以前前后端各改一遍，还得记得更新文档。用了 Thrift 以后，改一次定义，重新生成就行了。

不过回头看，当时我们的服务端主要给自己的 Web、小程序和 App 提供 HTTP 接口，既没有微服务之间的 RPC 调用，也没打算把接口开放给第三方。前端发过来的是 HTTP 请求，后端返回的通常是 JSON。整个过程里，客户端和服务端都用到了 Thrift 生成的代码，却没有一次请求是用 Thrift 协议发的。

那我们当时为什么会选 Thrift？很简单，后端已经在用它生成 Go 的结构体了。既然字段都写在这里，顺便把前端的类型也生成出来，当然比再维护一份方便。

后来花工夫最多的，恰好是怎么把 HTTP 请求的细节也写进这份定义里。

## 一个字段要写几次

沿用前一篇里修改用户资料的例子。下面的请求只改昵称，保留原来的头像。

```http
PUT /user/42 HTTP/1.1
Content-Type: application/json

{"nickname":"A"}
```

用 Thrift 描述这个请求，删掉跟例子无关的字段，大致是这样。

```thrift
struct UpdateUserRequest {
  1: required string id (api.path="id")
  2: required string nickname (api.body="nickname")
  3: optional string avatar (api.body="avatar")
}

service UserService {
  void updateUser(1: UpdateUserRequest request) (
    api.put="/user/:id"
  )
}
```

先把括号里的注解遮住看一下。三个字段叫什么、是什么类型、能不能省略，都很清楚。可是拿到这个结构体，前端怎么知道要发一个 PUT 请求？又怎么知道 id 要拼到 URL 里，另外两个字段才放在 JSON 里？

所以我们约定了 `api.put`、`api.path`、`api.body` 这些注解。Thrift 允许写注解，至于读到这些名字以后要做什么，得由我们选用的框架和自己写的生成脚本来解释。

举个最小的例子，`api.path="id"` 这一句，至少有三个地方得认得它。

| 用在什么地方 | 需要做的事 |
| --- | --- |
| TypeScript 客户端 | 把 42 填到路径里的 `:id`，请求体里不再带 id |
| Go 服务端 | 注册对应的路由，从路径参数里取 id |
| OpenAPI 文档 | 把 `:id` 改写成 `{id}`，声明一个必填的 path 参数 |

当然可以只解析一次。我们也做过这件事，把服务、方法、请求类型、路径参数等整理成一份中间表示（IR），再交给下游脚本。这样，怎么从 Thrift 里读出一条 HTTP 路由，几个生成器就不用各写一遍了。

可是一旦想支持一种新的 HTTP 用法，还是得先决定在 Thrift 里怎么写，中间表示怎么存，再让需要它的生成器分别处理。写到最后，文档生成器还得把这一套约定翻译成 OpenAPI。

既然要描述的就是 HTTP 接口，我为什么不从 OpenAPI 开始写呢？

## 两份完全一样的文档

写这篇文章的时候，我拿上面的定义做了个实验。只改一个词，把头像从选填改成必填。

```diff
- 3: optional string avatar (api.body="avatar")
+ 3: required string avatar (api.body="avatar")
```

用 Apache Thrift 0.22.0 生成 Go 代码，`Avatar` 确实从 `*string` 变成了 `string`。可是拿这两份定义分别跑了一遍项目里通用的 OpenAPI 文档生成脚本，结果两个文件逐字节相同。

打开生成的文件，路径和请求方法都对，请求体也引用了 `UpdateUserRequest`。再顺着引用找到这个类型，只有这么两行。

```yaml
UpdateUserRequest:
  type: object
  description: "Thrift request struct: UpdateUserRequest (profile.thrift)"
```

这套脚本当初主要用来生成接口目录，普通 JSON 请求体只留了个占位。前一篇里演示过怎么遍历结构体，把字段和 `required` 补齐。这里跑的通用脚本没有做这一步。用 [oapi-codegen](https://github.com/oapi-codegen/oapi-codegen) 从这个结果再生成一次 Go 类型，只得到一个 map。

```go
type UpdateUserRequest = map[string]interface{}
```

这个问题修起来并不难，Thrift 文件里明明有这些信息。让我犹豫的是，以后每加一项约定，我还得检查它从源文件到最终产物，中间有没有哪一步漏掉了。要是两次都漏了，连比较两个版本的接口文档也发现不了。

## 直接用 OpenAPI 怎么写

如果重新设计这组接口，我会把 HTTP 请求和响应直接写进 OpenAPI，前后端各自从这里生成需要的代码。还是上面那一个接口，下面是可以直接交给生成器的完整定义。为了把注意力放在请求上，约定修改成功返回 204，不带正文。

```yaml
openapi: 3.0.3
info:
  title: User Profile API
  version: 1.0.0
paths:
  /user/{id}:
    put:
      operationId: updateUser
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/UpdateUserRequest'
      responses:
        '204':
          description: Updated
components:
  schemas:
    UpdateUserRequest:
      type: object
      required: [nickname]
      properties:
        nickname: { type: string }
        avatar: { type: string }
```

单看这三十来行，我还是觉得前面那几行 Thrift 好写。尤其是这里一共出现了三次 `required`，每一次管的还不是同一件事。第一次说路径里必须有 id，第二次说请求得有正文，第三次才说正文里必须有昵称。

好处是，这三件事在 [OpenAPI 里都有现成的定义](https://spec.openapis.org/oas/v3.0.3.html)。生成器可以直接读懂这三个约定。

我把这份定义存成了 [`profile.yaml`](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/profile.yaml)。后面几次改动各留了一份，和测试代码一起放在[博客的 GitHub 仓库](https://github.com/zhouhua/blog/tree/main/public/examples/profile-contract)里。

先用这份定义生成 Go 类型。

```bash
oapi-codegen -generate types -package api profile.yaml > optional.gen.go
```

用 v2.4.1 生成的请求体是这样的。

```go
type UpdateUserRequest struct {
    Avatar   *string `json:"avatar,omitempty"`
    Nickname string  `json:"nickname"`
}
```

跟前面的 Thrift 结构体比，这里少了一个 id。它已经放在路径参数里了。如果服务端原来就用 Gin 或者 Hertz，可以先沿用原来的路由，只把请求体换成这个类型。要不要连路由和 handler 的接口也一起生成，可以另外决定。

Web 和小程序可以共用一份 TypeScript 类型。用 [openapi-typescript](https://openapi-ts.dev/cli) 生成以后，可以从 `operationId` 取到同一个方法的路径参数和请求体。

```bash
npx --yes openapi-typescript@7.10.1 profile.yaml -o profile.d.ts
```

```ts
import type { operations } from './profile'

type Update = operations['updateUser']
type Path = Update['parameters']['path']              // { id: string }
type Body = Update['requestBody']['content']['application/json']

const path: Path = { id: '42' }
const body: Body = { nickname: 'A' }
```

昵称改成了别的字段名，重新生成以后，编译器就会提醒我这里还在传 `nickname`。这部分收益，之前用 Thrift 已经有了。换成 OpenAPI，省下来的是自己维护从注解到 HTTP 请求定义的那段代码。

## 同一个接口接受两种请求

再给这个例子加个条件。旧客户端先上传图片，修改资料时把头像地址放进 JSON。新客户端想把昵称和图片一次提交。

如果直接把 `avatar` 从字符串改成文件，旧客户端该怎么传？其实用的还是 `PUT /user/42`，只要看一下这次请求的 `Content-Type`，服务端就知道该怎么读了。

在 [`upload.yaml`](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/upload.yaml#L14-L26) 里我保留了原来的 JSON 定义，在 `content` 下多加了一种[表单格式](https://spec.openapis.org/oas/v3.0.3.html#special-considerations-for-multipart-content)。

```yaml
content:
  application/json:
    schema:
      $ref: '#/components/schemas/UpdateUserRequest'
  multipart/form-data:
    schema:
      type: object
      required: [nickname]
      properties:
        nickname: { type: string }
        avatar: { type: string, format: binary }
```

原来一个方法对应一个请求结构体，现在一个 HTTP 方法、一个路径，对应两种请求体。我们之前那版中间表示里，请求体的格式只有一个字段 `bodyKind`，取值可以是 `json`、`multipart` 或 `none`。即使给它加上文件注解，一个字段也只能填一种格式。要同时支持两种请求体，就得连中间表示和读取它的代码一起改。当然也可以单独开一个上传接口。不过我不太愿意因为生成器只能处理一种请求体，就让客户端多调一次接口。

这次我用同一份 `upload.yaml` 生成了 Go 和 TypeScript 两份代码，倒是碰到一个值得留意的差别。

| 请求格式 | oapi-codegen v2.4.1 | openapi-typescript 7.10.1 默认输出 |
| --- | --- | --- |
| JSON | `Avatar *string` | `avatar?: string` |
| multipart | `Avatar *openapi_types.File` | `avatar?: string`，上面多了一行 `Format: binary` 的注释 |

打开[生成的 TypeScript 类型](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/upload.d.ts#L49-L57)，两种请求里的 `avatar` 都是字符串。浏览器上传图片时，我希望传的是一个 `File`，所以在[组装请求](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/client.ts)的地方单独处理了这个字段。

```bash
npx --yes openapi-typescript@7.10.1 upload.yaml -o upload.d.ts
```

```ts
import type { operations } from './upload'

type Update = operations['updateUser']
type ByType = Update['requestBody']['content']
type FormBody = Omit<ByType['multipart/form-data'], 'avatar'> & {
  avatar?: File
}

function toFormData(data: FormBody) {
  const form = new FormData()
  form.set('nickname', data.nickname)
  if (data.avatar) form.set('avatar', data.avatar)
  return form
}
```

如果项目里有很多文件字段，逐个用 `Omit` 改类型也够麻烦的，我会把 `format: binary` 到 `File` 的映射放到生成步骤里。至于小程序里怎么选文件、从哪个临时路径上传、用户取消以后怎么处理，还是留给小程序自己的请求封装。

Go 那边也有个细节。生成器虽然给了我一个带文件字段的结构体，翻到生成的客户端接口，方便直接调用的 `UpdateUser` 接受的却是 JSON 请求体。要发 multipart，可以用 `UpdateUserWithBody`，自己传 `contentType` 和 `io.Reader`。这也是我选生成工具时会特意拿文件上传试一遍的原因。

## 老客户端还能不能用

原来的 App 已经发出去了，哪怕我今天把新客户端改得完全正确，明天来调用接口的仍然可能是半年前的版本。

我用 [oasdiff](https://github.com/oasdiff/oasdiff) v1.11.7 分别比较了三份新定义和最初的 `profile.yaml`。拿开头那条只改昵称的 JSON 请求来看，这三次改动的影响就很清楚了。

```bash
oasdiff breaking profile.yaml upload.yaml --fail-on ERR
oasdiff breaking profile.yaml required.yaml --fail-on ERR
oasdiff breaking profile.yaml only-form.yaml --fail-on ERR
```

| 接口改动 | 旧客户端只提交昵称 | oasdiff 退出码 |
| --- | --- | ---: |
| [保留 JSON，增加 multipart](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/upload.yaml#L14-L26) | 仍然有效 | 0 |
| [把头像改成必填](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/required.yaml#L25-L30) | 缺少 `avatar` | 1 |
| [只接受 multipart](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/only-form.yaml#L14-L23) | 不再接受 JSON | 1 |

第二行就是前面两份一模一样的文档查不出来的变化。OpenAPI 里只改了一行。

```diff
- required: [nickname]
+ required: [nickname, avatar]
```

这次 oasdiff 报了 `request-property-became-required`，第三次报的是 `request-body-media-type-removed`。把检查放进 CI，就能在合并代码之前发现这两处不兼容。

## 类型生成以后还要校验吗？

再看三份请求体，每行是一份独立的 JSON。

```text
{"nickname":"A"}
{"nickname":"A","avatar":""}
{"nickname":"A","avatar":null}
```

假设我们约定第一条保留头像，第二条删除头像，第三条应该怎么处理？

按上面的 OpenAPI 定义，`avatar` 可以省略，传了就得是字符串，`null` 不符合约定。我写了[一个 Go 测试](https://github.com/zhouhua/blog/blob/main/public/examples/profile-contract/fields_test.go)，把三份 JSON 分别解码到选填和必填两版结构体里。每次都从零值开始，直接调用 `encoding/json` 的 `Unmarshal`。

| 请求里的 avatar | 选填，`*string` | 必填，`string` |
| --- | --- | --- |
| 省略 | nil | 空字符串 |
| 空字符串 | 指向空字符串的指针 | 空字符串 |
| null | nil | 空字符串 |

六次解码都没有报错。尤其是右边这一列，假如后端先解码，再判断头像是不是空字符串，三个请求已经没法区分了。要按契约拒绝缺字段、类型不对的请求，就要在这些信息丢失之前校验原始请求。

还有一种改动，连 OpenAPI 的文件都不用改。原来不传头像表示保留，有一天有人重写了更新逻辑，不传的字段一律清空。字段名、类型、必填项都没动，兼容性检查自然也不会报警。

所以我会专门留一条旧请求做回归测试。先给 42 号用户设置一个头像，再只提交昵称。最后把资料查回来，除了昵称改了，还得确认头像仍然在。只断言返回 204，恰好漏掉了最值得测的一件事。
