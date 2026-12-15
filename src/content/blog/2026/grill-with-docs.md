---
title: Grill with Docs：对照代码澄清需求
description: Grill with Docs 让编程助手先查代码和现有文档，再向你确认需求，并把术语和重要决策写回仓库。
tags:
  - AI
  - skill
  - 工作流
category: 技术
hero: ./grill-with-docs-hero.png
heroCopyright: Image from <a href="https://www.aihero.dev/skills-grill-with-docs">AI Hero</a>
type: post
date: 2026-10-13 15:00:00
---

Grill with Docs 是给已有代码仓库用的需求澄清工具。它先查代码和项目文档，找出已有的约定，再向你追问需要人来决定的问题。讨论中确认的术语和重要的架构决策会写回仓库。

只想讨论一个想法，不需要查代码或写文件，可以用 [Grill Me](/2026/grill-me)。

## 哪些内容会写进仓库

| 文件 | 记录什么 |
| --- | --- |
| `GLOSSARY.md` | 团队对项目术语达成的定义 |
| `GLOSSARY-MAP.md` | 项目有多份词表时，指明各自适用的范围 |
| `docs/adr/` | 难以撤销、需要解释来由、又确实做过取舍的架构决策 |

比如讨论订单取消和退款时，确认「取消以商家批准的时间为准，退款进度另行记录」，就可以把这条定义写进词表。如果系统还决定把原来共用的状态字段拆成两套独立的变更记录，就值得考虑留一份决策记录，解释为什么要拆开。

提醒财务几次、间隔多久，这些细节仍然要写进本次需求。词表和决策记录只保存讨论中的一部分内容，准备写规格时可以在原对话里接着用 `/to-spec`（需另装）。

## 安装和使用

```bash
npx skills@latest add mattpocock/skills --skill=grill-with-docs --skill=grilling --skill=domain-modeling
```

`grilling` 负责追问，`domain-modeling` 负责梳理和记录术语。安装后，在项目目录开一个新对话，关掉计划模式，给出要核对的问题。

```text
/grill-with-docs 订单列表和财务报表的取消数量对不上。
先查两处的查询条件，再跟我确认各自要统计什么。
```

讨论结束后可以看一下 Git diff，确认词表有没有把某个部门的定义写成所有人都得遵守的规则。

## 仓库与文档

- [Grill with Docs 使用说明](https://www.aihero.dev/skills-grill-with-docs)
- [Matt Pocock 的 Skills 仓库](https://github.com/mattpocock/skills)
