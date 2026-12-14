---
title: 为什么 API 契约中心该是 OpenAPI，而不是 Thrift
description: 原来我们从 Thrift 生成 OpenAPI。等到要给 Web、小程序和 iOS 共用一套 HTTP 接口，我想把这个顺序倒过来。
tags:
  - OpenAPI
  - AsyncAPI
  - 契约
  - TypeScript
  - Go
  - Swift
category: 技术
hero: ./openapi-contract-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/iar-afB0QQw?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-08-25 16:27:34
---

[前面有一篇文章](/2026/thrift-idl-type-safety)，举了一个修改用户资料的例子。用户 id 在 URL 里，昵称和头像在请求体里。我们在 Thrift 的字段上加了 `api.path` 和 `api.body`，再在方法上加个 `api.put`，据此生成前后端代码和 OpenAPI 文档。

现在稍微改一下需求，头像允许直接上传图片。

原来的 `avatar` 是一个字符串，表示上传完以后图片的地址。现在要收一个文件，其他字段还照常提交，我们可以用 `multipart/form-data`。那在 Thrift 里怎么写呢？当然可以再约定一个注解，告诉生成器这个字段是个文件。然后改前端生成脚本，生成组装 FormData 的代码，改后端参数绑定，再改生成文档的脚本，把它翻译成 OpenAPI 里的 `multipart/form-data`。

写到最后一步我就在想，既然 OpenAPI 本来就能描述这件事，为什么我要先想办法在 Thrift 里描述一遍，再想办法把它翻译回来呢？

## 多维护了一种语言

当时选 Thrift 有个很现实的原因，Go 的结构体已经是这么生成的。多写几个注解，顺便把前端的 TypeScript 类型和接口文档也生成了，省了好几份重复劳动。

可是后来接入的有 Web、小程序、iOS，除了普通的 JSON 接口，还有上传、流式响应和 WebSocket。对于写客户端的人来说，服务端把一个方法叫作什么其实没多大关系。他得知道文件放在哪个字段里，返回 200 和 400 时分别能读到什么，什么时候应该按 `text/event-stream` 去读。

以刚才的上传为例，在 OpenAPI 里，请求体这一段就可以直接写成这样。

```yaml
requestBody:
  required: true
  content:
    multipart/form-data:
      schema:
        type: object
        required: [nickname]
        properties:
          nickname: { type: string }
          avatar: { type: string, format: binary }
```

要兼容以前传图片地址的客户端，可以在 `content` 里保留 `application/json` 及其原来的定义。服务端当然也得继续接受这种请求。评审的时候，光看这段改动就知道旧的调用方式还在不在。

原来为了少维护几份接口定义，用了一份 IDL。结果每加一种 HTTP 用法，就得维护一套注解的定义、检查和翻译规则。既然文档、Mock 和客户端生成工具最后都能用 OpenAPI，我认为对外的 HTTP 接口直接用它来写更合适。

这里说的是对外提供的接口。假如服务之间原本就在用 Thrift，调用方也直接拿 Thrift 生成的代码发 RPC 请求，根本就没有从 `api.put` 翻译成 HTTP 方法的这一步，也就没有上面这些麻烦。

| 要改的东西 | 以前从 Thrift 开始 | 直接改 OpenAPI 以后 |
| --- | --- | --- |
| 给查询接口加分页 | 增加字段和查询参数注解 | 在 parameters 里声明位置、类型和默认值 |
| 接受文件上传 | 给生成器补充文件和表单的约定 | 在 requestBody 里描述不同媒体类型 |
| 区分几种错误 | 从统一返回值和注解里提取 | 按状态码分别引用响应结构 |
| 给客户端试调 | 先把 IDL 转成文档 | 同一份定义交给 Mock 服务和文档站 |
| 检查删字段的影响 | 先确认转换结果没漏东西，再比较两次生成结果 | 对照两个版本直接看发生了什么变化 |

最后一点我觉得挺重要。一个生成器把 `required` 漏掉了，前后两次都漏，拿生成出来的两份 OpenAPI 去比较，当然看不出这个字段从选填变成了必填。这个时候就算检查都通过了，老客户端发来的请求仍然可能失败。

## 哪些可以共用

![业务类型、对外接口和内部调用的关系](./openapi-contract-layers.png)

查询用户资料的接口返回一份 User，资料修改以后，WebSocket 又推过来一份 User。头像字段加在哪儿？两个地方各写一遍，岂不又回到了最早的问题？所以我会把两处含义确实相同的数据结构提出来，写成 JSON Schema，让 HTTP 和消息的定义分别去引用。

```text
packages/contracts/
├── schemas/              # 语义：User、ApiResponse、ErrorCode…
├── external/             # 客户端可见
│   ├── openapi.yaml
│   ├── openapi.paths/
│   └── asyncapi.yaml
└── internal/             # 微服务阶段再启用
    ├── proto/
    └── events/
```

`external/openapi.yaml` 负责把分散在各个业务目录下的 path 组装起来。公共的错误码、响应结构和请求头可以复用，鉴权方式单独用 `securitySchemes` 描述。路径前缀、字段名、时间戳的单位都先照现有客户端实际用的写。比如时间戳原来是秒，不能因为生成器用毫秒比较方便就顺手换掉。

WebSocket 用 AsyncAPI。连接地址、怎么认证、可能收到哪些消息，都写在里面。比如一条消息有 `version`、`message_id`、`timestamp`、`type` 和 `payload`，就可以按 `type` 区分几种消息，用 `oneOf` 描述各自的数据。SSE 仍然是个 HTTP 响应，在 OpenAPI 里写明 `text/event-stream`。至于生成的客户端能不能逐条消费事件，还得看具体的工具。

这里共享的是含义相同的字段。管理后台能查到用户的手机号，公开的用户资料里可能根本就不应该有这个字段，不能因为两边都叫 User 就合成一份。

## 把消息也放进来

比如用户在手机上换了头像，电脑上同时开着个人资料页。手机发的是 PUT，电脑收到的可能只是一条「用户资料有变化」的消息。它有必要把整个 User 再传一次吗？要是消息里只有一个 id，客户端得再查一次接口，不过查出来的就是当前的数据。要是直接把头像地址带过来，少查一次，客户端却要多考虑先后两次修改的消息顺序。

这两种约定都说得通，但不能只在文档里写一句「更新成功后推送用户信息」，然后让三个客户端分别猜。比如决定用第二种办法，消息体这一部分可以这样描述。

```yaml
type: object
required: [version, message_id, timestamp, type, payload]
properties:
  version: { type: integer }
  message_id: { type: string }
  timestamp:
    type: integer
    description: 消息产生的时间，Unix 秒
  type: { type: string, enum: [user.avatar.updated] }
  payload:
    type: object
    required: [id, avatar]
    properties:
      id: { type: string }
      avatar: { type: string }
```

这里特意给 `type` 只留了一个取值。另一种消息再写一份，外面用 `oneOf` 把完整的几种消息放在一起。这样判断了 `type`，也就知道后面应该按哪种结构读 `payload`。如果生成工具只生成了一个宽泛的 object，还得补上相应的解析代码。消息重复、乱序和断线以后漏收的问题，描述清楚字段也不会自动解决。

放到项目里，目录再展开一点就是下面这样。

```text
packages/contracts/
├── spectral.yaml
├── schemas/
│   ├── ApiResponse.yaml
│   ├── ErrorCode.yaml
│   └── User.yaml
├── external/
│   ├── openapi.yaml
│   ├── openapi.paths/
│   └── asyncapi.yaml
└── scripts/
    ├── codegen.sh
    └── validate.sh

packages/clients/          # 若选择提交生成物
├── go/
├── ts/
└── swift/
```

不同工具对 JSON Schema 的支持范围不完全一样。OpenAPI 3.0.3 里的 `nullable: true` 和 3.1 里允许 `null` 的联合类型，表达的意思相近，写法却不同。共享的几份文件最好先拿一个有可空字段、有枚举、有嵌套对象的例子，在用到它的生成器里各跑一遍。

## 从哪里开始换

![同一份接口定义生成服务端和各客户端的代码](./openapi-contract-phase1.png)

原来已经能生成 OpenAPI，倒是省了不少事。我会先拿生成的文件当初稿，挑一组正在改的接口，对照实际请求和响应校一遍。从这一组开始直接改 OpenAPI，原来的生成脚本就不能再覆盖它了。

Go 这一侧用 oapi-codegen，先只生成类型就可以了。

```bash
# 示意：oapi-codegen 生成 models（或 ServerInterface）
oapi-codegen -generate types,skip-prune \
  -package api \
  -o internal/api/gen/types.gen.go \
  packages/contracts/external/openapi.yaml
```

原来用 Gin、Hertz 还是 Echo，路由都可以继续用。等几组接口试下来，再决定要不要生成 `ServerInterface`。工具对 3.1 支持不齐的时候，可以先用 3.0.3，特别要留意字段能否为 null 和字段能否省略是两回事。

Web 和小程序可以共用生成的 TypeScript 类型和请求方法。

```bash
npx openapi-ts \
  -i packages/contracts/external/openapi.yaml \
  -o packages/clients/ts/src
```

不过小程序发请求可能用的是 `uni.request`。这部分和 token 过期以后怎么刷新一样，留给各端自己的请求封装就好。iOS 可以用 Swift OpenAPI Generator 配合 `URLSession`，按模块替换原来手写的模型。已有的 App 发出去以后，用户什么时候升级我们管不了，服务端还得照顾老版本。

管理后台也可能用 TypeScript，不过如果它跟面向用户的接口分开发版，能查到的字段又不一样，我宁愿再有一个 `contracts/admin/`，生成命令可以共用，输入的 spec 分开。

把常用的几种工具跟要生成的东西放在一起，大致就是这张表。具体选哪个版本，要拿自己的接口试，尤其是文件上传和流式响应。

| 接口 | 修改的文件 | 生成以后还要自己做的事情 |
| --- | --- | --- |
| HTTP / JSON | OpenAPI | Go 用 oapi-codegen 接 handler，TypeScript 用 @hey-api/openapi-ts 接请求封装，Swift 用 Swift OpenAPI Generator 接 URLSession |
| multipart | OpenAPI 的请求体 | 在各端选文件、处理取消和上传进度 |
| SSE | OpenAPI 的 `text/event-stream` | 按事件读取，处理重连和中断 |
| WebSocket | AsyncAPI | 解析消息，处理连接、重试和未知的消息类型 |
| 服务之间的 RPC | Protobuf | 用 buf 和 connect-go 生成接口，再实现业务和错误映射 |
| 服务之间的事件 | AsyncAPI 或 Protobuf | 按消息队列的约定处理重复投递和消费进度 |

举个很小的例子，接口里有个 `appVersion` 请求头。这个头叫什么、是不是必传，应该写进公共的 parameters。iOS 从包里取版本，小程序从自己的配置里取版本，就不必各写一份 OpenAPI。类似的，URL 是 `/api/v1/users`，`info.version` 是这次发布的接口定义版本，改了文档里的错别字，不用给线上所有请求换一个地址。

## 换到哪儿算换完了

拿一个以前已经上线的接口做试验，我会挑一个有路径参数、会返回业务错误，页面上又真在用的接口。只拿一个永远返回 200 的健康检查去试，很容易以为一切都挺顺利。

| 顺序 | 先做什么 | 做完以后看什么 |
| --- | --- | --- |
| 1 | 固定工具版本，提取公共响应和错误码 | 本地跟 CI 生成的结果一致 |
| 2 | 选一个查询接口 | 至少一个客户端可以删掉原来的手写类型 |
| 3 | 接登录和上传 | 请求拦截、凭证刷新、表单和错误提示仍然正常 |
| 4 | 换一类 WebSocket 消息 | 三端能识别同一条消息，对未知类型也有处理办法 |
| 5 | 按业务模块继续换 | 没有第二份还得手工同步的 DTO，旧版本的请求仍能通过 |

新接口直接按新的办法写，老接口可以等到下次改它的时候顺便换。只要规定清楚每个接口现在归谁生成，两套生成脚本并存一段时间倒也无妨。最怕的是同一个接口，Go 这边还在改注解，iOS 那边已经开始改 YAML，两边都觉得另一份文件是生成的。

拿删除头像这个需求来说，旧版 App 不传 `avatar`，表示只改昵称。新版要是用「不传」表示把头像删掉，类型前后完全一样，oasdiff 也未必看得出来。评审时我会把以前的请求留一份，拿新服务再跑一下。真要改掉旧语义，就另外定义清楚怎么清空头像，或者开一个新版本。

每次改接口，把定义、生成的代码和两端的改动放在一起看。下面是我会放进 CI 的几项检查，前三个是项目自己封装的命令。工具版本也跟项目一起固定下来。

```bash
contract-lint    # Spectral
contract-diff    # oasdiff vs main
codegen
git diff --exit-code   # 若选择提交生成物

# 阶段二追加
buf lint && buf breaking --against '.git#branch=main'
```

Spectral 可以检查约定的写法，oasdiff 拿这次改动跟主分支比较，Prism 可以在服务端还没写好时提供 Mock。要是删掉了旧字段，光看新生成的客户端能编译通过，显然不足以说明老版本还能用。

## 以后拆服务呢

![拆分服务后，客户端仍然访问原来的接口](./openapi-contract-phase2.png)

假如以后用户资料和图片各自拆成了一个服务，修改资料时，后端可能先调图片服务拿到地址，再去调用户服务。对手机上那个已经发出去的版本来说，它还是往原来的 URL 发一次请求。

这时候我会在 `internal/` 里给内部调用单独写 Protobuf，用 Connect 调用，兼容性用 `buf breaking` 检查。原来对外提供接口的那层服务（BFF）负责把内部的结果组装成原来的响应。内部服务用到了 v2，对外仍然可以是 v1。已经用 Thrift 做内部 RPC 的项目，也没有必要因为对外改用了 OpenAPI 跟着换一遍。

具体做的时候，可以先把用户资料这一块拆出去。原来 handler 直接调本地函数，改成通过 Connect 调用户服务，其他接口不动。对外的请求和响应各留几组样本，同样的请求分别走老实现和新实现，看看业务上应该一致的字段是不是真的一样。下一步才轮到图片服务。

这一步也不用等到所有服务都拆完再发版。只要外面那份请求和响应没变，App 甚至可以不知道用户资料现在是从两个服务里查出来的。

内部定义按 `package user.v1` 这样的方式区分版本。某个内部字段已经移到另外一个结构里，BFF 仍然可以把它放回老客户端认识的地方。服务内部产生的事件可以用 Protobuf，也可以用 AsyncAPI 描述，发到手机上的 WebSocket 消息只挑客户端需要的部分。共享字段含义并不意味着可以把 JSON Schema 文件直接拿给 protoc 编译。

我会把几项容易混淆的检查分开看。Spectral 看的是文件写得是否符合约定，oasdiff 和 `buf breaking` 各自比较一对版本，生成后看 Git 的变化是为了防止少提交文件。真正遇到不兼容的改动，还得把哪些旧版本会受影响、过渡期间由哪一层兼容、什么时候可以移除旧接口写在这次改动里。

这么看，前一篇里我最想保留的做法，还是同一个约定只写一遍。至于用户上传一张头像，跟图片服务收到了一个什么样的 RPC 请求，本来就是两个约定。
