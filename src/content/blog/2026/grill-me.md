---
title: Grill Me：用追问把需求说清楚
description: Grill Me 通过连续追问澄清需求、找出尚未决定的问题，适合在写计划或动手开发之前使用。
tags:
  - AI
  - skill
  - 工作流
category: 技术
hero: ./grill-me.jpg
type: post
date: 2026-09-19 00:30:00
---

Grill Me 通过连续追问，帮你在制定计划之前把需求想清楚。它会根据你的回答调整下一轮问题，找出尚未确定的条件和相互矛盾的要求。

使用 Grill Me 不需要代码仓库，也不必事先写好需求文档。讨论的结果保留在当前对话里，工具不会主动把它们写进项目文件。

## 开始一次对话

```bash
npx skills@latest add mattpocock/skills --skill=grill-me --skill=grilling
```

`grill-me` 会调用负责追问的 `grilling`，所以两项一起安装。装好后开一个新对话，关掉计划模式，把想讨论的事情写在 `/grill-me` 后面。

```text
/grill-me 我想在订单列表里加一个状态，方便客服跟进退款。
一次只问一个问题，先别给我推荐答案。
```

我会加上最后一句。每个问题都附带一个建议时，很容易一路接受默认选项，连自己还没想过的事也当成已经决定了。

## 什么时候结束讨论

可以让它复述一遍已经确认的要求，把仍需查证的事实、要找人拍板的决定分别列出来。准备写需求文档时，留在同一个对话里继续，刚才比较过哪些做法、为什么放弃其中几种，都还在。

如果已有实现和项目术语需要核对，可以用 [Grill with Docs](/2026/grill-with-docs)。

## 仓库与文档

- [Grill Me 使用说明](https://www.aihero.dev/skills-grill-me)
- [Matt Pocock 的 Skills 仓库](https://github.com/mattpocock/skills)
