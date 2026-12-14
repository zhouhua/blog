---
title: impeccable：给 agent 的设计词汇
description: 觉得一个页面看起来有点乱，先试着只改排版，看看还有哪些地方需要动。
tags:
  - AI
  - skill
  - 设计
category: 技术
hero: ./impeccable-hero.png
heroCopyright: Image from <a href="https://impeccable.style/">Impeccable</a>
type: post
date: 2026-09-19 23:20:00
---

「这个页面看起来有点乱，帮我优化一下。」

假如改完以后，标题大了一点，正文的行距宽了一点，颜色、按钮、卡片也都换了，看起来确实舒服多了。那我原来觉得乱，到底是哪儿乱呢？

我挺喜欢 [Impeccable](https://impeccable.style/) 里的一个命令，`/impeccable typeset`，可以把这次修改限定在排版上。比如这个博客的文章，标题和小标题能不能一眼区分出来，正文一行放多少个字，读完一行回到下一行的时候会不会串行，这些都可以先单独调一调。调完觉得可以了，其他地方就不用动了。

要是连哪儿不舒服都说不上来，也可以用 `/impeccable live`，在运行中的页面上点选具体的元素，边看边改。已经有了设计规范，想把一个新页面里跟其他页面不一致的细节改掉，用 `/impeccable polish`。

它把页面的用途分成说服、操作、阅读和体验。同样想让定价页更清楚，给还没买的人看，可能要把套餐差异写明白。给已经买过的人看，倒是先得让他找到续费的地方。

## 下次还要再调吗

Impeccable 会用到两份文件。一份叫 `PRODUCT.md`，写谁来用这个产品，用它干什么。比如同样是价格，买东西的人要比较几个方案，改价格的运营人员得知道这次修改会影响哪些商品。笼统地要求「突出价格」，对后面这个人就没什么帮助。

另一份叫 `DESIGN.md`，用 `/impeccable document` 可以把项目里已经在用的字体、颜色和组件等整理进去。下次再做页面，换一个 agent 也可以接着用。它列了 61 项检查，其中一部分是通过代码里的 hook 做的，不需要每次都去调用模型。

```bash
npx impeccable install
```

安装以后在用的工具里运行 `/impeccable init`。如果只想装共享的 skill，也可以用 `npx skills add pbakaus/impeccable`。

## 仓库与文档

- 说明：[Impeccable](https://impeccable.style/)
- 仓库：[pbakaus/impeccable](https://github.com/pbakaus/impeccable)
