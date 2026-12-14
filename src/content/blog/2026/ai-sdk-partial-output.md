---
title: streamText 怎么流式吐结构化对象
description: 一道菜的做法还没生成完，菜名和配料已经可以看了。用 AI SDK 的 partialOutputStream 把它们先显示出来。
tags:
  - AI
  - AI SDK
  - TypeScript
category: 技术
hero: ./ai-sdk-partial-output-hero.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@latteinacup?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Latte</a> on <a href="https://unsplash.com/photos/abstract-bokeh-lights-with-fiber-optics-lFzttgxl56A?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-09-23 00:30:00
---

让 AI 写一份菜谱，菜名、配料和做法分开显示。假如返回的是一段 Markdown，模型写到哪儿，就可以看到哪儿。可是为了方便排版，我要求它按下面的格式返回 JSON。

```json
{
  "name": "千层面",
  "ingredients": [{ "name": "面粉", "amount": "200 克" }],
  "steps": ["……"]
}
```

等它写到「面粉」的时候，菜名早就有了，配料也可以开始往表格里填了。可这时拿已经收到的字符串去做 `JSON.parse`，连菜名都拿不到，后面的引号、括号还没写完呢。

## 看看中间结果

AI SDK 6 里可以这样写。

```ts
import { streamText, Output } from 'ai';
import { z } from 'zod';

const recipeSchema = z.object({
  name: z.string(),
  ingredients: z.array(
    z.object({
      name: z.string(),
      amount: z.string(),
    }),
  ),
  steps: z.array(z.string()),
});

const { partialOutputStream, output } = streamText({
  model: yourModel,
  output: Output.object({ schema: recipeSchema }),
  prompt: 'Generate a lasagna recipe.',
});

for await (const partial of partialOutputStream) {
  // DeepPartial：字段可能还是 undefined
  console.log(partial?.name, partial?.ingredients?.length);
}

const finalObject = await output; // 完整，且按 schema 校验过
```

这里定义的 `recipeSchema` 要求每一项配料都有名称和用量，不过循环里拿到的对象，可能连 `ingredients` 都没有。过一会儿再看，大致会经历这么几个过程（为了方便看，例子换成了中文）。

```text
{ name: '千层面' }
{ name: '千层面', ingredients: [{ name: '面粉' }] }
{ name: '千层面', ingredients: [{ name: '面粉', amount: '200' }] }
{ name: '千层面', ingredients: [{ name: '面粉', amount: '200 克' }] }
```

有两个细节。每次拿到的都是到目前为止能解析出来的整个对象，所以把这一次的配料追加到上一次的数组里，表格里就会有好几行面粉。另外，`amount` 已经有值了，类型也是字符串，甚至已经符合这个字段的定义了，可「200」后面还有个「克」没出来。

所以显示菜谱的时候，可以用最新的对象更新页面，缺的字段先空着。在 React 里用 `useObject` 也是一样的，写成 `object?.ingredients?.[0]?.amount`，中间哪一层都可能还没有。要把这份菜谱保存下来，还是等 `await output` 拿到通过完整校验的结果。

这里的 `partial` 可以按 `DeepPartial` 去理解。平时写 `Partial<Recipe>`，只会把菜名、配料和步骤这三个字段变成可选，到了配料数组里面，每一项还是得有名称和用量。可是前面的例子里，连数组里的那一项也在一点点地生成。所以只在最外面判断了一下 `ingredients` 存不存在，后面直接写 `item.amount.trim()`，仍然可能出错。

另外，显示的时候不一定要给每个值都补一个默认值。用量还没出来，单元格暂时空着是很自然的。给它补上一个 0，用户大概就要奇怪，放 0 克面粉，怎么做千层面呢？

## 一次出来一条

假如换个需求，一次推荐十道菜，每道菜做成一张卡片。我希望第一道菜写完就把卡片显示出来，第二道菜写到一半的时候先不用管它。这时候可以换个写法。

```ts
const { elementStream } = streamText({
  model: yourModel,
  output: Output.array({ element: recipeSchema }),
  prompt: '推荐十道菜，分别给出配料和做法。',
});

for await (const recipe of elementStream) {
  console.log(recipe.name, recipe.ingredients);
}
```

`elementStream` 每次给出一个完整的、已经校验过的数组元素。这次就可以往列表里追加了。

还有一种情况，生成完菜谱以后，下一步是根据用量生成采购单，中间过程根本没人看。那就直接用 `generateText` 配合 `Output.object`，等完整结果好了。

## 原来的 streamObject

以前用过 `streamObject` 的话，上面的例子应该很眼熟。迁移时把 `schema` 放进 `Output.object({ schema })`，`partialObjectStream` 改成 `partialOutputStream`，最后的 `result.object` 改成 `result.output`。

为什么要换一套写法？[当时的 PR](https://github.com/vercel/ai/pull/10754) 里提到了工具调用。假如写菜谱之前还得先查一下冰箱里有哪些东西，原来 `streamText` 已经能做的事情，到了 `streamObject` 还得再实现一遍。现在给 `streamText` 加上 `output`，同一次生成就能用上这两种能力。

迁移时有几个名字容易记混，我把它们放在一起。

| 原来的写法 | AI SDK 6 |
| --- | --- |
| `generateObject` | `generateText` 配合 `output` |
| `streamObject` | `streamText` 配合 `output` |
| `schema` | `Output.object({ schema })` |
| `result.partialObjectStream` | `result.partialOutputStream` |
| `result.object` | `result.output` |

这里的 schema 用了 Zod，也可以按项目原来的习惯用其他支持的 schema。结果如果只需要从几个选项里选一个，还有 `Output.choice`。只要求返回 JSON，跟要求它符合一份菜谱的格式，也要分开看。

## 菜谱没写完

最后还有个容易忽略的情况，页面上已经显示了大半份菜谱，生成仍然可能失败。流里的错误可以在 `onError` 里记录，最后等 `output` 时也要处理校验失败的情况。已经显示的部分可以留给用户看，保存按钮得等到确实拿到完整结果以后再开放。

比如网络中断了，可以留着已经收到的几行，提示用户生成中断了。模型倒是正常结束了，可少了一项必填的用量，最后拿结果时仍可能收到 `NoObjectGeneratedError`。所以只在最外面给 `streamText` 那一次调用加个 `try/catch`，覆盖不了后面读流和等待最终结果时发生的事情。

## 延伸阅读

- [Generating Structured Data](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data) — `Output.object` / 流式 structured output
- [Migrate AI SDK 5.x to 6.0](https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0) — `streamObject` → `streamText` + `Output`
- [Output](https://ai-sdk.dev/docs/reference/ai-sdk-core/output) — `object` / `array` / `choice` / `json`
- [Object Generation (`useObject`)](https://ai-sdk.dev/docs/ai-sdk-ui/object-generation) — 客户端消费 partial 对象
