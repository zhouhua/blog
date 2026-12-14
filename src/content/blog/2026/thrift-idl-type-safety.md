---
title: 用 Thrift IDL 拉齐前后端类型
description: 更新用户信息时，id 在路径里，昵称在请求体里。我们把这些约定写进 Thrift，再生成两端代码和文档。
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

给修改个人资料的接口加一个头像字段，有几处要改？

后端接收请求的结构体里要加一个字段，前端也要在 TypeScript 里加一个字段。还得在接口文档里写清楚，是传图片的地址还是图片本身，改昵称的时候要不要把以前的头像一起传过来。

商量的结果很简单，传图片地址，选填。把这件事用 Go 写一遍，用 TypeScript 再写一遍，最后用中文写一遍，似乎也费不了几分钟。不过三处有一处漏了，前端的代码能编译，后端的代码也能编译，往往要等到两个人开始联调才知道漏了哪一处。

后来我们就只写一遍。后端本来就在用 [Thrift](https://thrift.apache.org/) 生成 Go 的结构体，所以顺便给这份 IDL 加了点东西，让它也能生成前端的类型、调用接口的代码、后端的路由，以及接口文档。

## 加了点什么

下面把业务简化成查询和修改用户信息两个接口。分页、时间戳和通用的返回值等放在公共文件里，用户相关的定义单独放在一起。

```text
packages/thrift/src/main/thrift/
├── common.thrift          # Result、PageRequest、枚举
├── common_go.thrift       # Go 侧通用类型包装
├── user.thrift            # 用户域
├── catalog.thrift         # 目录 / 资源域
├── payment.thrift         # 支付域
├── auth.thrift            # 认证域
└── ...
```

```thrift
namespace go user

include "common_go.thrift"

struct User {
  1: required i64 id (api.description="用户 ID，唯一标识符")
  2: required string phone (api.description="手机号")
  3: required string nickname (api.description="昵称")
  4: optional string avatar (api.description="头像 URL")
  5: required common_go.UserRole role (api.description="用户角色")
  6: required common_go.UserStatus status (api.description="用户状态")
  7: required common_go.Timestamp createTime (api.description="创建时间")
  8: optional common_go.Timestamp updateTime (api.description="更新时间")
}

struct GetUserRequest {
  1: required i64 id (api.path="id", api.description="用户 ID")
}

struct UpdateUserRequest {
  1: required i64 id (api.path="id", api.description="用户 ID")
  2: required string nickname (api.body="nickname", api.description="昵称")
  3: optional string avatar (api.body="avatar", api.description="头像 URL")
}

service UserService {
  common_go.Result getById(1: GetUserRequest request) (
    api.get="/user/:id"
    api.summary="获取用户信息"
    api.description="根据用户 ID 查询用户详细信息"
  )

  common_go.Result updateUser(1: UpdateUserRequest request) (
    api.put="/user/:id"
    api.summary="更新用户信息"
    api.description="修改用户的昵称、头像等信息"
  )
}
```

单看 `UpdateUserRequest`，很容易知道调用的时候要传 id、昵称，头像可以不传。可是拿着这三个参数，怎么发一个 HTTP 请求呢？

看一下 `updateUser` 上的 `api.put`，才知道应该往 `/user/:id` 发一个 PUT 请求。再看字段上的注解，`api.path` 说明 id 用来替换路径里的 `:id`，`api.body` 说明昵称和头像要放在 JSON 里。如果是搜索接口，写上 `api.query`，参数就拼进查询字符串里。`api.summary` 和 `api.description` 留给文档用。

这些 `api.*` 都是项目里的约定。只在方法上写了 `/user/:id`，却没说哪个字段是路径参数，最好在生成的时候就报错。等到写 handler 的时候手工取一下 id，后端倒是好了，前端生成的请求还是错的。

把这几个约定列在一起看更清楚。

| 注解 | 作用域 | 含义 | 示例 |
|------|--------|------|------|
| `api.description` | 字段 / 方法 | 说明，进文档 | `api.description="用户 ID"` |
| `api.path` | 字段 | 路径参数 | `api.path="id"` → `/user/:id` |
| `api.query` | 字段 | 查询串 | `api.query="keyword"` → `?keyword=` |
| `api.body` | 字段 | JSON body | `api.body="nickname"` → `{"nickname":"..."}` |
| `api.get` / `post` / `put` / `delete` | 方法 | HTTP 方法 + 路径 | `api.post="/user/create"` |
| `api.summary` | 方法 | 短标题 | `api.summary="创建用户"` |

比如现在要把用户 id 从路径里挪到查询字符串，除了把路径里的 `/:id` 去掉，还得把 `api.path` 改成 `api.query`。这件事只改一处定义，下面几个文件里都会有变化。

```text
Thrift IDL（接口定义）
    │
    ├─► TS 类型 + API client（前端包）
    ├─► Go 路由 Register + request struct（服务骨架）
    └─► OpenAPI 3 JSON → 文档站（Scalar 等）
```

## 前端少写了什么

脚本把 struct、enum 和 service 解析出来，先生成类型。前面那个「选填」到了这里就变成了一个问号。

```ts
// packages/thrift/src/generated/user.ts
export interface User {
  id: number;
  phone: string;
  nickname: string;
  avatar?: string;
  role: UserRole;
  status: UserStatus;
  createTime: string;
  updateTime?: string;
}

export interface GetUserRequest {
  id: number;
}

export interface UpdateUserRequest {
  id: number;
  nickname: string;
  avatar?: string;
}
```

从定义到这份代码，中间还有一步。拿到 Thrift 的语法树以后，要把方法、参数和注解整理到一起。我把生成请求方法的部分摘出来，省掉了解析器和 import 的生成。

```ts
// packages/thrift/scripts/generate-api-client.ts
interface ServiceMethod {
  name: string;
  returnType: string;
  requestType: string;
  http: {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    path: string;
    pathParams: string[];
  };
}

interface ParsedService {
  name: string;
  methods: ServiceMethod[];
}

function generateApiClient(service: ParsedService): string {
  return `
export function create${service.name}(client: HttpClient) {
  return {
    ${service.methods
      .map(
        (method) => `
    ${method.name}: (request: ${method.requestType}) =>
      client.${method.http.method.toLowerCase()}<${method.returnType}>(
        '${method.http.path}',
        request
      )`,
      )
      .join(',\n')}
  };
}
`;
}
```

这里有个前提，交给模板的每一个方法都已经找到了对应的 HTTP 方法和路径。检查这件事放在解析的时候比较好办，能报出具体的文件名和行号。等到拼出来一大段 TypeScript，报错的地方就变成了某一个生成文件的第几行。

接下来给每个 service 生成一个函数，传进去一个项目里公用的 `HttpClient`，就可以调这个 service 下面的接口了。

```ts
// packages/thrift/src/generated/services/user.ts
import type { HttpClient } from '@example/api-client';
import type { Result, GetUserRequest, UpdateUserRequest } from '../user';

export function createUserService(client: HttpClient) {
  return {
    getById: (request: GetUserRequest) =>
      client.get<Result>('/user/:id', request),
    updateUser: (request: UpdateUserRequest) =>
      client.put<Result>('/user/:id', request),
  };
}
```

比如修改昵称，页面里写的就剩下这么几行。

```ts
const userService = createUserService(apiClient);

await userService.updateUser({
  id: 123,
  nickname: '新昵称',
});
```

这里有个普通的 HTTP 库不会替我们做的事情。`HttpClient` 得把 123 填到路径里，最后发出去的是 `PUT /user/123`，请求体里只有 `nickname`。也可以让生成器把替换路径的代码都写出来，我们当时把这段公共逻辑放在了 client 里。

把创建 client 的过程也放进来，查询和更新可以共用一份配置。下面假定已经给查询结果补上了具体的 `data` 类型。

```ts
import { createApiClient } from '@example/api-client';
import { createUserService } from '@example/thrift/services/user';

const apiClient = createApiClient({ baseURL: '/api' });
const userService = createUserService(apiClient);

async function loadUser(userId: number) {
  const result = await userService.getById({ id: userId });
  if (result.code === 0 && result.data) {
    // TypeScript 推断 result.data 为 User（视 Result 泛型约定而定）
    console.log(result.data.nickname);
  }
}

await userService.updateUser({
  id: 123,
  nickname: '新昵称',
  // avatar: 123,  // 编译错误：类型不匹配
});
```

至于生成的类型是不是都可信，还要看原来的定义有没有把信息给够。比如上面两个方法返回的都是 `common_go.Result`，光凭这几个字，生成器怎么知道 `getById` 的 `data` 是个 User？要么给不同的方法定义具体的返回结构，要么另外约定泛型参数怎么取，否则前端拿到的还是一个不知道里面装了什么的 `data`。

还有个例子是 `i64`。上面的示例把 id 生成为 `number`，小数字没问题，超过 JavaScript 的安全整数范围就可能丢精度。所以大整数 id 我更愿意直接约定对外传字符串。等 JSON 已经解析成不准确的数字，再转成字符串就晚了。

## 后端少写了什么

我们用 [Hertz](https://www.cloudwego.io/docs/hertz/) 做 HTTP 服务。前端用来生成请求的那几个注解，后端正好可以拿来注册路由，连中间件挂在哪一级也可以在模板里约定好。

```go
// go-services/user-service/router_gen.go
package main

import (
  "github.com/cloudwego/hertz/pkg/app/server"
  user "example.com/platform/user-service/biz/handler/user"
)

func GeneratedRegister(r *server.Hertz) {
  root := r.Group("/", rootMw()...)
  {
    _user := root.Group("/user", _userMw()...)
    _user.GET("/:id", append(_getbyidMw(), user.GetById)...)
    _user.PUT("/:id", append(_updateuserMw(), user.UpdateUser)...)
  }
}
```

生成注册函数也可以用同一个 `ParsedService`。下面是模板的写法，`generateRouteGroups` 把前缀相同的路径放在一起，再分别生成每个分组和方法的中间件调用。

```ts
// packages/thrift/scripts/generate-go-routes.ts（示意）
function generateGoRouter(service: ParsedService): string {
  return `
package ${service.name.toLowerCase()}

import (
  "github.com/cloudwego/hertz/pkg/app/server"
)

func Register(r *server.Hertz) {
  root := r.Group("/", rootMw()...)
  {
    ${generateRouteGroups(service.methods)}
  }
}
`;
}
```

我们把这个文件和真正处理请求的代码分开了。上面的注册函数每次都可以删了重生成，下面这个函数却不能这么干。第一次生成时给它留个空实现，以后再加字段，原来已经写好的业务代码还得留着。

```go
func GetById(ctx context.Context, c *app.RequestContext) {
  var req user.GetUserRequest
  if err := c.BindAndValidate(&req); err != nil {
    c.JSON(400, user.Result{Code: 400, Message: err.Error()})
    return
  }

  userData, err := service.GetUserById(ctx, req.Id)
  if err != nil {
    c.JSON(500, user.Result{Code: 500, Message: err.Error()})
    return
  }

  c.JSON(200, user.Result{Code: 0, Data: userData})
}
```

`GetById` 里通过 `BindAndValidate` 把参数绑定到生成的 `GetUserRequest` 上，再交给业务代码。至于登录的这个人能不能看 123 号用户的资料，查不到这个人应该怎么办，这些事情还是得自己写。

这一段用 Hertz，主要是原来的项目在用它，路由分组和参数绑定也正好可以接上。这里没有拿同样的接口跟标准库做过压测，不能由此推断换成 Hertz 会快多少。

## 文档也跟着改

同一份解析结果我们还会再用一次，生成 [OpenAPI](https://spec.openapis.org/oas/latest.html) 文档。比如前面的修改接口，生成出来大致是这样。

```yaml
/user/{id}:
  put:
    summary: 更新用户信息
    parameters:
      - name: id
        in: path
        required: true
        schema: { type: integer, format: int64 }
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required: [nickname]
            properties:
              nickname: { type: string }
              avatar: { type: string }
```

这只是请求部分。`:id` 得换成 `{id}`，路径和查询参数进 `parameters`，请求体里的两个字段要合成一个对象放进 `requestBody`。再把通用类型、列表、枚举和返回值的引用处理好，网关就可以直接提供生成的 `openapi.json`，用 Scalar 渲染成能在线试调的文档。内部接口和公开接口要分开发布。

## 从一个字段到一份文档

再往下看一下生成文档的脚本。前面加的头像是字符串，从 Thrift 的 `string` 到 OpenAPI 的 `string`，几乎没什么事可做。换成一页用户列表就不一样了。`list<User>` 自己是个数组，里面每一项要引用已经定义过的 User。再嵌套一层，还是同样的处理办法。

下面是简化过的代码。假定解析的时候已经把 include 的名字解析好，把路径里的 `:id` 换成了 `{id}`，并按前面的约定拆好了参数。例子里的枚举在 HTTP 接口里按字符串传，实际用数字的地方要跟着序列化结果改。

```js
// scripts/generate-openapi.js
const typeMapping = {
  i16: { type: 'integer', format: 'int32' },
  i8: { type: 'integer', format: 'int32' },
  i32: { type: 'integer', format: 'int32' },
  i64: { type: 'integer', format: 'int64' },
  string: { type: 'string' },
  bool: { type: 'boolean' },
  double: { type: 'number', format: 'double' },
  Timestamp: { type: 'string', format: 'date-time' },
};

function convertThriftTypeToOpenAPI(thriftType, structs, enums) {
  if (typeMapping[thriftType]) {
    return typeMapping[thriftType];
  }
  if (thriftType.startsWith('list<')) {
    const innerType = thriftType.match(/list<(.+)>/)[1];
    return {
      type: 'array',
      items: convertThriftTypeToOpenAPI(innerType, structs, enums),
    };
  }
  // map<K,V> 可按同样方式递归；键一般落成 string
  if (structs[thriftType]) {
    return { $ref: `#/components/schemas/${thriftType}` };
  }
  if (enums[thriftType]) {
    return { type: 'string', enum: enums[thriftType].values };
  }
  throw new Error("未定义的类型 " + thriftType);
}

function generateOpenAPISpec(thriftFiles) {
  const spec = {
    openapi: '3.0.0',
    info: { title: 'Platform API', version: '1.0.0' },
    paths: {},
    components: { schemas: {} },
  };

  for (const file of thriftFiles) {
    const { structs, enums, services } = parseThriftFile(file);

    for (const [name, struct] of Object.entries(structs)) {
      spec.components.schemas[name] = {
        type: 'object',
        properties: {},
        required: [],
      };
      for (const field of struct.fields) {
        spec.components.schemas[name].properties[field.name] = {
          ...convertThriftTypeToOpenAPI(field.type, structs, enums),
          description: field.description,
        };
        if (field.required) {
          spec.components.schemas[name].required.push(field.name);
        }
      }
      if (!spec.components.schemas[name].required.length) {
        delete spec.components.schemas[name].required;
      }
    }

    for (const service of Object.values(services)) {
      for (const method of service.methods) {
        const { httpMethod, path } = parseApiAnnotation(method);
        if (!spec.paths[path]) spec.paths[path] = {};
        spec.paths[path][httpMethod.toLowerCase()] = {
          summary: method.summary,
          description: method.description,
          parameters: extractParameters(method.request, structs),
          requestBody: extractRequestBody(method.request, structs),
          responses: {
            '200': {
              description: 'Success',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Result' },
                },
              },
            },
          },
        };
      }
    }
  }

  return spec;
}
```

这里有两个函数名字很像。`extractParameters` 只取 `api.path` 和 `api.query` 标出来的字段，`extractRequestBody` 则把 `api.body` 的那几个字段重新组成一个对象。整份文档里，前面两个方法会出现在同一个 path 下。截取其中几段对照一下（公共的 Result 和枚举定义略去）。

```json
{
  "openapi": "3.0.0",
  "info": { "title": "Platform API", "version": "1.0.0" },
  "paths": {
    "/user/{id}": {
      "get": {
        "summary": "获取用户信息",
        "description": "根据用户 ID 查询用户详细信息",
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": { "type": "integer", "format": "int64" },
            "description": "用户 ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Success",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/Result" }
              }
            }
          }
        }
      },
      "put": {
        "summary": "更新用户信息",
        "description": "修改用户的昵称、头像等信息",
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": { "type": "integer", "format": "int64" }
          }
        ],
        "responses": { "200": { "description": "Success" } },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "nickname": { "type": "string", "description": "昵称" },
                  "avatar": { "type": "string", "description": "头像 URL" }
                },
                "required": ["nickname"]
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "User": {
        "type": "object",
        "properties": {
          "id": { "type": "integer", "format": "int64", "description": "用户 ID" },
          "phone": { "type": "string", "description": "手机号" },
          "nickname": { "type": "string", "description": "昵称" },
          "avatar": { "type": "string", "description": "头像 URL" },
          "role": { "$ref": "#/components/schemas/UserRole" },
          "status": { "$ref": "#/components/schemas/UserStatus" },
          "createTime": { "type": "string", "format": "date-time" }
        },
        "required": ["id", "phone", "nickname", "role", "status", "createTime"]
      }
    }
  }
}
```

前端同事想知道头像要不要传，只用看 PUT 的 `required` 里有没有 avatar。想知道查用户信息的时候有没有可能拿不到头像，又得去看 User 的 `required`。这两个地方现在碰巧都是选填的，其实完全可以不一样。

## 把文档放在哪儿

网关只需要提供一个静态页面和一份 JSON。比如只有这两个文件，可以直接把两个地址写出来，免得让请求里的任意路径都对应到磁盘上。

```go
func RegisterDocs(h *server.Hertz) {
  h.GET("/docs/", func(ctx context.Context, c *app.RequestContext) {
    c.File("docs/index.html")
  })
  h.GET("/docs/openapi.json", func(ctx context.Context, c *app.RequestContext) {
    c.File("docs/openapi.json")
  })
}
```

对应的 `index.html` 很短。

```html
<!DOCTYPE html>
<html>
  <head>
    <title>Platform API</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script id="api-reference" data-url="./openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>
```

当时选 Scalar，个人感觉打开和试调都挺方便，换成 Swagger UI，前面的脚本也不用改。要注意，页面上的菜单没有放某个内部接口，不代表别人读不到 JSON 里的定义。要分开提供内外两份文档的话，生成时就得把不该公开的接口和类型一起分出去。

## 忘了生成怎么办

```text
开发者改 user.thrift
        │
        ▼
thrift:generate
  ├─ TS types / client
  └─ Go router_gen + model
        │
        ▼
generate:openapi → openapi.json
        │
        ├─ 前端：装 client，业务页调用
        └─ 后端：补 Handler，BindAndValidate
        │
        ▼
提交（生成物进库）→ CI 再生成并 diff
```

到这里还有个漏洞。以前改了后端可能忘记改文档，现在改了 IDL 也可能忘记重新生成。我们选择把生成的文件一起提交，方便看这次改动影响到了哪些接口，所以在 CI 里要把生成命令重新跑一遍。

```bash
pnpm run thrift:generate
pnpm run generate:openapi
if [ -n "$(git status --porcelain)" ]; then
  git diff
  exit 1
fi
```

这样漏交了文件，或者有人嫌麻烦，直接在生成的 TypeScript 里改了一个字段，下次生成后工作目录都会有变化。至于删掉一个老字段会不会影响已经装在用户手机上的 App，重新生成也帮不上忙。新增字段尽量做成可选，确实不兼容的改动就得考虑另开一个版本。

我们在 CI 里做的事情跟本地是一样的。下面只列出跟生成有关的步骤，前面要先准备好 Node、pnpm、Go 和相应的生成工具，版本也要跟本地一致。

```yaml
# .github/workflows/ci.yml（示意）
name: CI
on: [push, pull_request]

jobs:
  verify-thrift:
    runs-on: ubuntu-latest
    steps:
      # 省略 checkout、工具安装和依赖准备
      - name: Generate code from Thrift
        run: pnpm run thrift:generate

      - name: Generate OpenAPI
        run: pnpm run generate:openapi

      - name: Check for uncommitted changes
        run: |
          if [[ -n $(git status --porcelain) ]]; then
            echo "Generated code is out of sync!"
            git diff
            exit 1
          fi
```

本地也可以在 Git hook 里先跑一遍。要是脚本每次都往文件头写一个新的生成时间，或者遍历 map 的次序不固定，明明没人动过 IDL，CI 也会报错。先在同一个目录下连续跑两次，第二次应该一个字都不变。

也可以干脆不提交生成的文件，在构建前统一生成。我们愿意多看一点 diff，换来打开一个 PR 就能看到前端的调用、后端路由和接口文档分别会怎么变。

## 省了多少时间

我们当时统计过一段时间，原来每个月因为类型不一致碰到的联调问题大概有五到八个，后来基本上没有了。一个新接口，从定义到两端能调通，原来要三四十分钟，后来大概十到十五分钟。这里没算实现业务本身的时间，也只是我们团队那段时间的情况。

这里的十到十五分钟，包括改 IDL、跑生成脚本和把接口挂通。以前文档有时比代码晚一到三天，现在文档跟生成文件在同一个提交里。它能及时反映的是写在 IDL 里的约定。某个 handler 实际多返回了一个字段，或者额外限制了头像地址的长度，如果定义里没写，指望这套脚本自己发现就不现实了。

回到开头加头像的例子，省下来的那几分钟，我觉得倒是次要的。假如明天把头像从选填改成必填，重新生成以后，刚才那段只改昵称的代码就编译不过去了。以前得靠我自己想起来，还有这么一个地方调用过这个接口。

当然，这个方便也有代价。上面为了描述一个 PUT 请求加了好几个注解，每多一种写法，前后端和文档的生成脚本都得认识它。要是后端原先没有在用 Thrift，光为了这两个 HTTP 接口，我大概不会从头写这么一套东西。
