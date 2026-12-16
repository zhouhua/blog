---
title: es-toolkit：更现代的 JS 工具库
description: 做了个小实验，在浏览器里分别跑一万次工具函数，再看看单独引入它们会多打包多少代码。
tags:
  - javascript
  - typescript
  - 工具库
category: 技术
hero: ./es-toolkit-photo.jpg
heroCopyright: Photo by cogdogblog on <a href="https://commons.wikimedia.org/wiki/File:Beautiful_Simple_Singing_Toolbox_(5516868634).jpg">Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/2.0">CC BY 2.0</a> · 已裁切
type: post
featured: true
date: 2026-03-20 10:00:00
---

先来看个例子。

```ts
import { chunk } from 'lodash-es';

chunk([1, 2, 3, 4, 5], 2);
// [[1, 2], [3, 4], [5]]
```

把一个数组每两个元素分成一组，自己写大概也就几行代码。不过项目里既然已经有 lodash 了，我大概还是会直接用 `chunk`。有个问题我倒是挺好奇的，为了省这几行代码，最后打包出来的 JS 里多了多少代码？

[Toss 开源的 es-toolkit](https://github.com/toss/es-toolkit) 里也有个 `chunk`。把上面的 `lodash-es` 换成 `es-toolkit`，得到的结果一样。按照 es-toolkit 给出的测试结果，它的很多函数比 lodash 的实现小，跑起来也快一些。到底差多少，我做了个[小工具](/projects/es-toolkit-benchmark)，可以直接在浏览器里试一下。

<iframe
  sandbox="allow-scripts allow-same-origin allow-presentation"
  src="/projects/es-toolkit-benchmark?embed"
  frameborder="0"
  style="border-radius:8px;height:600px;width:100%;max-width:880px;"
></iframe>

这里有两个地方容易看混。性能是点运行以后在这台机器上测的，体积也是在浏览器里临时打包算出来的。后面引用的那张每秒调用次数的表，才是 es-toolkit 当时公布的结果。

## 怎么引入

讨论 lodash 的大小，得先说清楚是哪一种写法。

```typescript
// 从 lodash 拿到整个对象
import _ from 'lodash';
const pages = _.chunk(items, 10);
```

```typescript
// 直接引入某个模块
import chunk from 'lodash/chunk';
const pages = chunk(items, 10);
```

```typescript
// 用 ES Module 版本，交给打包工具做 tree shaking
import { chunk } from 'lodash-es';
const pages = chunk(items, 10);
```

这三个例子用的都是 `chunk`，打包工具能不能知道我只用了它，差别就大了。特别是第一种，如果把整个 `_` 又传给另外一个函数，里面根据参数动态地调用 `_[name]`，让打包工具判断哪些代码可以删掉就更困难了。

所以这里跟 es-toolkit 比较的是 lodash-es 的单个函数。拿整个 lodash 跟一个只做数组分组的函数比，算出来的倍数再大，我觉得也没什么参考价值。

还有一笔开销跟导入方式没关系。比如同样是把数组分成几组，要不要接受类数组的对象，分组大小传进来一个字符串要不要帮忙转成数字，给了个空值怎么办。过去的调用方式要继续支持，就得保留相应的处理逻辑。es-toolkit 把一些兼容用的写法单独放进了 `compat`，平时只接收普通数组，就可以用简单一些的实现。

## 体积怎么算

比较这两个 npm 包解压以后各有多大，对开头这个问题没多大帮助。毕竟我只用了 `chunk`，总不能把 `debounce` 也算在里面。所以我给每个函数都做了一个很小的入口文件，里面只做两件事，引入这个函数，然后 `console.log` 一下。后面这一句是怕打包工具发现这个函数没人用，顺手把它删掉了。

比如 `chunk` 对应的配置大致是这样的。

```typescript
export const bundleSizeCases = [
  {
    category: 'Array',
    fn: 'chunk',
    esToolkitModule: 'https://esm.sh/es-toolkit@1.45.1/es2022/dist/array/chunk.mjs',
    esToolkitSymbol: 'chunk',
    lodashModule: 'lodash-es/chunk',
    lodashIsDefault: true,
  },
  // ...
];
```

浏览器里用 `esbuild-wasm` 打包，做完压缩和 tree shaking 以后，算一下文件的大小，再用 `pako` 做一次 gzip。上面表格里的两组数字就是这么来的。

```typescript
const result = await esbuild.build({
  bundle: true,
  format: 'esm',
  minify: true,
  treeShaking: true,
  plugins: [createHttpPlugin()], // 通过 esm.sh 在浏览器中按需拉取依赖
  stdin: {
    contents: code, // 例如：import { chunk as fn } from '...'; console.log(fn);
    loader: 'js',
  },
  write: false,
});

const output = result.outputFiles?.[0]?.text ?? '';
const raw = new Blob([output]).size;
const gzipped = gzip(output).byteLength;
```

不过，假如我已经引入了 `chunk`，再引入一个 `groupBy`，是不是把表格里两行的数字加起来就可以了？其实两个函数可能用到了同一段公共代码，分别打包会把它算两次。所以要看自己的项目换完以后能省多少，还是得把项目打两次包来比较。

做这个工具时，体积那一页还有个细节。它要先加载打包器，再去取各个模块及其依赖，这段时间跟 `chunk` 执行一次有多快没有关系。一个模块没取到，对应那一行就没有有效的测量结果，不能把零当成「这个函数打包以后一个字节都不占」。

下面是几类我觉得可以放在一起比较的函数。调用习惯不一样，值得去看的那一列也不一样。

| 场合 | 函数 | 我会先看什么 |
| --- | --- | --- |
| 分页、去重、分组 | `chunk`、`uniq`、`groupBy` | 传进去的数组到底有多大 |
| 比较两次选择的结果 | `difference`、`intersection` | 两组数据的长度、重复项和比较规则 |
| 提交表单 | `pick`、`omit` | 要不要保留嵌套路径和可选字段 |
| 搜索框和滚动事件 | `debounce`、`throttle` | 首次、末次调用和取消的时机 |
| 字符串处理 | `camelCase`、`snakeCase`、`trim` | 缩写、数字和非英文字符 |
| 其他 | `sum`、`clamp`、`isNotNil`、`delay`、`timeout` | 输入范围、类型和异常情况 |

这张表里有些只是举例，演示页没有把整个库的函数都跑一遍。

## 快了几倍

es-toolkit 给过一组在 MacBook Pro M1 Max 上跑出来的数据。比如 `omit`，每秒可以跑 4,767,360 次，lodash-es 是 403,624 次，相差将近 12 倍。换成 `unionBy`，分别是 6,435,983 次和 3,794,899 次，前者约为后者的 1.7 倍。

下面把同一组数据多列几项，机器是 MacBook Pro M1 Max，前面两列数字的单位都是次/秒。

| 函数 | es-toolkit | lodash-es | 差距 |
|------|-----------|-----------|------|
| `omit` | 4,767,360 | 403,624 | 11.8× |
| `pick` | 9,121,839 | 2,663,072 | 3.43× |
| `difference` | 10,436,101 | 5,155,631 | 2.02× |
| `intersection` | 9,999,571 | 4,630,316 | 2.15× |
| `differenceWith` | 9,291,897 | 4,275,222 | 2.17× |
| `intersectionWith` | 8,074,722 | 3,814,479 | 2.12× |
| `unionBy` | 6,435,983 | 3,794,899 | 1.69× |

把这两个数字倒过来看更有意思。即使是相差将近 12 倍的 `omit`，按这组数据算，调用一次省下来的时间也就两微秒左右。点一下按钮，提交表单之前去掉几个字段，恐怕很难有人感觉到这个差别。

上面的例子里，我把二十多个函数放到 Web Worker 里，给两个库准备同样的输入，各执行一万次，测一下总共花了多长时间。每测完一项就把结果发回页面。

```typescript
const testCases = [
  { es: () => chunk(arr, 5), lodash: () => lChunk(arr, 5), name: 'chunk' },
  { es: () => uniq(arrWithDups), lodash: () => lUniq(arrWithDups), name: 'uniq' },
  { es: () => groupBy(items, x => String(x.id)), lodash: () => lGroupBy(items, x => String(x.id)), name: 'groupBy' },
  // ...
];

const callPerIter = 10_000;

for (const c of testCases) {
  const s1 = performance.now();
  for (let j = 0; j < callPerIter; j++) c.es();
  const esTotal = performance.now() - s1;

  const s2 = performance.now();
  for (let j = 0; j < callPerIter; j++) c.lodash();
  const lodashTotal = performance.now() - s2;

  ctx.postMessage({
    type: 'result',
    payload: {
      name: c.name,
      esToolkitMs: esTotal,
      lodashMs: lodashTotal,
      ratio: lodashTotal / esTotal,
    },
  });
}
```

数组里有多少项，重复的元素有多少，甚至哪一组先跑，都有可能影响结果。这里用的是固定的几组数据，自己浏览器里跑出来的倍数跟前面那组不一样，也很正常。

## 编辑器知道多少

比起几微秒的差别，写代码的时候，可能更容易注意到编辑器里提示的类型。lodash 的类型声明通常来自 `@types/lodash`，es-toolkit 自己用 TypeScript 写。拿几个例子对照一下，比笼统地说哪个库的类型更好理解一点。

```typescript
import _ from 'lodash';

const user = { name: 'Alice', profile: { city: '杭州' } };

const a = _.get(user, 'profile.city');
const path: string = getPathFromConfig();
const b = _.get(user, path);
const c = user.profile.city;
```

第一行取值，路径是个字符串字面量，类型声明可以根据这几个字推断出结果。第二行的路径从配置里读，编译器只知道它是个字符串。别说结果是不是字符串，连中间有没有 profile 这一级也不知道。原来用 `_.get` 有一部分原因是怕中途哪个字段不存在，现在路径固定的话，直接用属性访问或者可选链就可以了，不用为了替换一个库，再去找另一个库里的 get。

```typescript
import { omit, pick } from 'es-toolkit';

const user = { id: 1, name: 'Alice', age: 30 };
const summary = pick(user, ['id', 'name']);
const publicInfo = omit(user, ['age']);

summary.name.toUpperCase();
publicInfo.id.toFixed();
```

这里两个结果恰好一样，可是下次 User 加了个手机号，第二个对象会跟着多出一个字段，第一个不会。所以如果明确知道要展示哪些东西，我一般会选 `pick`。至于类型里剩下的字段会不会变成可选，要看传的是固定的几个键还是一个动态数组，也跟具体的类型声明版本有关。

再看一个分组的例子。

```typescript
import _ from 'lodash';

const users = [
  { name: 'Alice', role: 'admin' as const },
  { name: 'Bob', role: 'user' as const },
];

const byRole = _.groupBy(users, 'role');
```

用户的角色只可能是 admin 或 user，按字符串索引的字典却可以写出 `byRole.admim`。反过来，类型里即使只剩两个键，也不能由此推断每个部门一定有一个管理员。这一批人碰巧全是普通用户，取出来的管理员列表很可能就是 `undefined`。处理返回值时得把这件事也考虑进去。

我会拿项目里正在用的 TypeScript 版本试一下这几个例子，尤其是那些需要在好几个重载之间选择的函数。编辑器把返回值推成了很宽的类型，或者必须先写一句 `as any` 才能通过，跟原来那段 JS 跑出来是不是一样，仍然是两个问题。

## 要不要换

有些写法换起来挺方便。比如想把数组里的 `null` 和 `undefined` 去掉，顺便告诉 TypeScript 剩下的都是数字。

```typescript
import { isNotNil } from 'es-toolkit';

const values = [1, null, 2, undefined, 3];
const filtered = values.filter(isNotNil);
// 类型为 number[]，而不是 (number | null | undefined)[]
```

有些同名函数就得多看一眼了。比如 lodash 的 `groupBy(users, 'department')`，第二个参数直接传了个属性名。用 es-toolkit 的普通版本，我会把取哪个字段明确地写出来。

```typescript
import { groupBy } from 'es-toolkit';

const users = [
  { name: 'Alice', department: 'engineering' },
  { name: 'Bob', department: 'design' },
  { name: 'Charlie', department: 'engineering' },
];

const byDept = groupBy(users, u => u.department);
// 类型为 Record<string, typeof users>
// byDept.engineering → 正确推断为数组类型
```

老项目里这种简写很多的话，可以先试试 `es-toolkit/compat`。

```ts
import { groupBy } from 'es-toolkit/compat';

const byDept = groupBy(users, 'department');
```

如果是下面这样几种已经确认过参数形式的调用，可以先换 import，再跑原来的测试。

```typescript
// 之前
import { chunk, groupBy, debounce } from 'lodash-es';

// 之后
import { chunk, groupBy, debounce } from 'es-toolkit';
```

我会把几组容易被忽略的输入也放进测试里。比如数组是空的，某个属性根本不存在，参数本来应该是数字，表单提交过来的却是个空字符串。老代码里要是还改过内置对象的原型，也不能指望换个导入路径就保持所有行为。兼容版本能省掉逐个改写调用的工夫，跟自己的这几种用法是否兼容，还得拿这几种用法试一下。

原来用到 `_.chain().value()` 的地方还得单独处理，依赖隐式类型转换的代码也值得拿原来的数据跑一下测试。兼容写法和上面测的普通版本不是同一份实现，体积和速度得另外算。

所以新项目里缺个工具函数，我会先看看 es-toolkit。至于为了开头那一个 `chunk` 把老项目里的 lodash 全换掉，我会先在打包结果里找找，眼下到底还有多少地方在用 lodash。只换了一处，很可能原来的代码一行都没少，还多加了一个库。
