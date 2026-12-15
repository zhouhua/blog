---
title: 用 Thrift IDL 拉齐前后端类型
description: 前后端共用一份 Thrift 接口定义。把头像从选填改成必填，重新生成 TypeScript 和 Go 代码，再把旧客户端的请求交给 Hertz，看看哪里会报错。
tags:
  - Thrift
  - TypeScript
  - Go
category: 技术
hero: ./thrift-idl-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/Im7lZjxeLhg?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-04-20 11:32:27
---

我们在一个 Go 和 TypeScript 的项目里，用 Thrift 定义了前后端之间的 HTTP 接口。后端用 Hertz 提供服务，前端发的是普通的 HTTP 请求，传输的数据也是 JSON。

选 Thrift 多半是出于习惯。后端已经在用它生成 Go 结构体了，前端要用到的字段和类型，这份文件里都有。我想做的是让前后端共用同一份接口定义。

拿修改用户资料的接口来说，前端写了 `avatar?: string`，后端写了 `Avatar *string`，文档上再注明头像选填。三处写得一模一样，今天当然没问题。明天把头像改成必填，后端改了，前端漏了，两边各自编译一遍，都能通过。

我希望的是，改完接口定义，重新生成代码，前端那个只传了昵称的地方就能报错，而且能告诉我是哪一个文件的哪一行。

## 一处改动，两端的结果

为了看看这个过程，我写了个[可以单独运行的例子](https://github.com/zhouhua/blog/tree/main/public/examples/thrift-profile)。先用头像选填的版本生成客户端，保留它发出的请求。然后只改请求结构体里的一个词。

```diff
- 3: optional string avatar (api.body="avatar")
+ 3: required string avatar (api.body="avatar")
```

重新生成代码，再编译原来的调用。

```ts
updateUser({ id: '42', nickname: 'A' })
```

TypeScript 报错的位置正好是这行代码。

```text
call.ts(4,14): error TS2345: Argument of type '{ id: string; nickname: string; }'
is not assignable to parameter of type 'UpdateUserRequest'.
Property 'avatar' is missing in type '{ id: string; nickname: string; }'
but required in type 'UpdateUserRequest'.
```

可是已经装在用户手机上的旧客户端，没机会跟着我再编译一次。所以我又把刚才保留的三份请求，原样交给两版服务端处理。

| `PUT /user/42` 的请求体 | 头像选填 | 头像必填 |
| --- | ---: | ---: |
| `{"nickname":"A"}` | 200 | 400 |
| `{"nickname":"A","avatar":""}` | 200 | 200 |
| `{"nickname":"A","avatar":"a.png"}` | 200 | 200 |

这是用 Hertz 生成的路由和默认 handler 跑出来的结果。返回 200 只说明参数绑定和校验通过了，示例里还没有写数据库的逻辑。第二行也很有意思，头像已经必填了，传个空字符串却能通过。后面再看它是怎么校验的。

## 接口定义里写什么

下面是例子里完整的 [profile.thrift](https://github.com/zhouhua/blog/blob/main/public/examples/thrift-profile/profile.thrift)。IDL 是 Interface Definition Language 的缩写，在这份文件里可以定义结构体、枚举、服务和方法。

```thrift
namespace go profile

struct UpdateUserRequest {
  1: required string id (api.path="id")
  2: required string nickname (api.body="nickname")
  3: optional string avatar (api.body="avatar")
}

struct UpdateUserResponse {
  1: required string nickname
  2: optional string avatar
}

service UserService {
  UpdateUserResponse updateUser(1: UpdateUserRequest request) (
    api.put="/user/:id"
  )
}
```

`UpdateUserRequest` 里有三个字段，实际发出去的请求体里最多只有两个。因为 `id` 已经在 URL 里了。

```http
PUT /user/42 HTTP/1.1
Content-Type: application/json

{"nickname":"A"}
```

只看 [Thrift 的字段定义](https://thrift.apache.org/docs/idl)，能知道 `id` 是个必填的字符串。至于它应该放在 URL 里，还是放在 JSON 里，得看括号里的注解。上面几项沿用了 [Hertz 的 IDL 注解](https://www.cloudwego.io/zh/docs/hertz/tutorials/toolkit/annotation/)。

| 注解 | 客户端 | 服务端 |
| --- | --- | --- |
| `api.put="/user/:id"` | 发起 PUT 请求 | 注册匹配这条路径的路由 |
| `api.path="id"` | 用 id 的值替换 `:id` | 从路径里取 id |
| `api.body="nickname"` | 在 JSON 里写入 nickname | 从请求体里读 nickname |

前端和后端正好要做一对相反的操作。前端把一个对象拆成路径和请求体，后端再把这两部分拼回一个结构体。同一份定义要管的，除了字段类型，还有这一拆一合的规则。

还有一点，`avatar` 在请求和响应里各写了一次。修改资料时允不允许省略头像，跟查回来的资料里有没有头像，是两个独立的约定。刚才的实验只改了 `UpdateUserRequest`。如果为了少写几个字段，让请求和响应都用同一个 `User`，改了一个，另一个就跟着变了。

## 生成 TypeScript

项目里有自己的脚本解析 Thrift。为了让例子能脱离项目运行，这里把解析的工作交给 Apache Thrift 编译器，先让它输出 JSON，再用一个小脚本生成 TypeScript。

```bash
thrift --gen json -out . profile.thrift
node generate.mjs
```

第一步生成的 `profile.json` 描述的是接口本身。比如头像这个字段，可以从里面读到这些信息。

```json
{
  "key": 3,
  "name": "avatar",
  "typeId": "string",
  "annotations": { "api.body": "avatar" },
  "required": "optional"
}
```

有了这个结构，生成接口类型就很简单了。下面这段[示例代码](https://github.com/zhouhua/blog/blob/main/public/examples/thrift-profile/generate.mjs)只处理这次用到的字符串字段。碰到没实现的类型就报错，免得悄悄生成一个 `any`，后面连类型检查也一起省了。

```js
function emitType(struct) {
  const fields = struct.fields.map(f => {
    assert.equal(f.typeId, 'string');
    assert.ok(['optional', 'required'].includes(f.required));
    const mark = f.required === 'optional' ? '?' : '';
    return '  ' + f.name + mark + ': string;';
  });
  return ['export interface ' + struct.name + ' {', ...fields, '}'].join('\n');
}
```

生成请求方法时，先从 `service` 里找到 `updateUser` 的参数类型，取出对应结构体的所有字段。标了 `api.path` 的拿去拼路径，标了 `api.body` 的用来生成请求体。下面是[生成的 client.ts](https://github.com/zhouhua/blog/blob/main/public/examples/thrift-profile/client.ts)，省略了响应类型。

```ts
export interface UpdateUserRequest {
  id: string;
  nickname: string;
  avatar?: string;
}

export function updateUser(input: UpdateUserRequest) {
  return {
    method: "PUT",
    path: "/user/" + encodeURIComponent(input.id),
    body: {
      "nickname": input.nickname,
      "avatar": input.avatar,
    },
  };
}
```

头像没传，`input.avatar` 就是 `undefined`。把 `body` 交给 `JSON.stringify`，这个字段会被省略。传的是空字符串，序列化以后还会有 `"avatar":""`。表格里前两条请求的区别就在这儿。

为了能把请求保存下来反复测试，示例函数到这里就返回了。项目里生成的方法还会调用各端共用的 `HttpClient`，登录凭证、超时和错误处理都在请求封装里做。这些事情跟头像选填还是必填没什么关系，用不着每个接口都生成一遍。

### 返回值的类型从哪儿来

假如所有接口都返回 `code`、`message` 和 `data`，很容易想到给它们共用一个 `Result`。不过，假如 IDL 里只写了 `Result updateUser(...)`，生成器怎么知道这个方法的 `data` 里装的是什么？

可以给每个方法定义具体的返回结构。比如保留公共的状态码和提示，再把 `data` 的类型写清楚。

```thrift
struct UpdateUserResult {
  1: required i32 code
  2: required string message
  3: optional UpdateUserResponse data
}
```

这样前端判断过 `data` 存在以后，就可以直接访问 `data.nickname`。如果还要在每个调用处补一句 `as UpdateUserResponse`，接口定义里少掉的那份信息，最后又得由写页面的人自己填回去。

有些类型即使写得很明确，两端也不一定能直接对应。比如 Thrift 的 `i64`，Go 可以用 `int64`，JavaScript 的 `number` 却没法精确表示所有 64 位整数。示例里的 id 直接约定为字符串。如果先把一个大整数当 JSON 数字解析，等前端拿到了再转成字符串，精度可能早就丢了。

## 生成 Go 代码

后端用 Hertz 的命令行工具 `hz`。在一个空目录里放好 `profile.thrift`，执行下面这条命令。

```bash
hz new -idl profile.thrift -module example.com/profile
```

这次主要看它生成的三个文件。

| 文件 | 内容 |
| --- | --- |
| `biz/model/profile/profile.go` | 请求和响应的结构体、字段标签 |
| `biz/router/profile/profile.go` | 路由和对应的处理函数 |
| `biz/handler/profile/user_service.go` | 参数绑定、错误处理和留给开发者填写的业务逻辑 |

先看选填版本生成的请求结构体。为了方便对照，下面只保留路径和 JSON 相关的标签。

```go
type UpdateUserRequest struct {
    ID       string  `json:"id,required" path:"id,required"`
    Nickname string  `json:"nickname,required"`
    Avatar   *string `json:"avatar,omitempty"`
}
```

改成必填以后，头像字段有两处变化。

```diff
- Avatar *string `json:"avatar,omitempty"`
+ Avatar string  `json:"avatar,required"`
```

看第一处，指针变成了字符串。原来不传头像，`Avatar` 是 `nil`。明确传了空字符串，`Avatar` 指向一个空字符串。改成 `string` 以后，单看这个字段的零值，已经分不清这两种情况了。

那么开头那两条请求，怎么还会一条返回 400，另一条返回 200 呢？这就得看第二处，标签里多了个 `required`。

生成的路由把 `PUT /user/:id` 交给 `UpdateUser` 处理。下面是 handler 开头的几行。

```go
var req profile.UpdateUserRequest
err := c.BindAndValidate(&req)
if err != nil {
    c.String(consts.StatusBadRequest, err.Error())
    return
}
```

在这次测试用的 Hertz 版本里，`BindAndValidate` 会根据标签检查 JSON 里有没有这个字段。第一条请求缺了 `avatar`，返回了下面这条错误。

```text
'avatar' field is a 'required' parameter, but the request body does not have this parameter 'avatar'
```

第二条请求里有这个字段，值是空字符串，类型也对，所以能通过。要是产品约定传空字符串表示删除头像，这样处理可能正合适。要是要求必须提供一个有效的图片地址，那还得另外校验。

这里很容易把两件事弄混。给 Go 结构体加上 `json:"avatar,required"`，直接交给标准库的 `encoding/json` 去解码，漏传字段也不会因此报错。上面的 400 是 Hertz [绑定和校验](https://www.cloudwego.io/zh/docs/hertz/tutorials/basic-feature/binding-and-validate/)这一步返回的。

## 把两端接起来测一次

如果前端测试里手写一份期望的 JSON，后端测试里再手写一份请求，很可能又回到开头的情况，两边各测各的，都能通过。

这次我让 [call.ts](https://github.com/zhouhua/blog/blob/main/public/examples/thrift-profile/call.ts) 调用选填版本的客户端，把三次调用产生的路径、HTTP 方法和请求体序列化到同一个文件里。两版 Go 测试读取的都是这个文件，再用 Hertz 的 `ut.PerformRequest` 把请求交给生成的路由，不需要启动一个监听端口的服务。

```go
resp := ut.PerformRequest(h.Engine, r.Method, r.Path,
    &ut.Body{Body: strings.NewReader(string(r.Body)), Len: len(r.Body)},
    ut.Header{Key: "Content-Type", Value: "application/json"})
```

[测试代码](https://github.com/zhouhua/blog/blob/main/public/examples/thrift-profile/binding_test.go)里还单独检查了几个值。请求的路径应该是 `/user/42`，JSON 里不应该再有 `id`，绑定以后 `req.ID` 应该等于 `"42"`。只断言返回 200，哪怕 id 是从请求体里多传的那一份读出来的，也有可能发现不了。

可以在[示例目录](https://github.com/zhouhua/blog/tree/main/public/examples/thrift-profile)里运行 `sh verify.sh`。脚本会在临时目录分别生成两版代码，检查原来的前端调用能否通过编译，再用旧请求测试两版服务端。看到一次 `TS2345` 和一次 400，恰好是这个测试期望的结果。

## 哪些文件可以重新生成

项目里我们把生成的类型、请求方法和路由跟接口定义一起提交。这样评审时改动很直观。这次只改了头像的必填属性，前端少了一个问号，Go 少了一个星号，字段标签也变了。路由没变，响应类型没变，跟这个接口无关的文件就更不应该变了。

handler 得另外处理。第一次可以让工具生成一个空实现，补上业务逻辑以后，下次改字段就不能再拿空实现去覆盖它。项目里还有一部分脚本负责生成 OpenAPI 文档，文档能写到多细，取决于脚本把哪些注解和字段翻译了过去。文档里的参数有误，得回头查 IDL 和生成器，直接改生成的文件，下次又会被覆盖。

既然生成结果进了 Git，CI 就可以在干净的工作目录里再生成一遍，检查有没有漏交的改动。下面的 `generate` 代表项目里统一的生成命令。

```bash
set -e
pnpm run generate
if [ -n "$(git status --porcelain)" ]; then
  git status --short
  git diff
  exit 1
fi
```

这里我会多看一眼 `git status`。新加了一个接口，生成器可能新建一个文件，忘了提交，光看 `git diff` 反倒什么都看不出来。要让这项检查好用，还得固定工具版本、稳定输出顺序，文件头里也别每次都写一个新的生成时间。

回到头像这个例子，`avatar` 是不是必填，只应该在一处决定。TypeScript 里的问号、Go 里的指针和字段标签，都是从这个决定推出来的。至于把选填改成必填以后，已经发出去的客户端还能不能用，开头那条只改昵称的请求，比两边重新编译一次更能说明问题。

后来在其他项目里，我[改用 OpenAPI 定义 HTTP 接口](/2026/openapi-contract-center)。换了接口定义的写法，前后端共用同一份定义这件事一直没变。
