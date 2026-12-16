---
title: Superpowers：从需求讨论到代码验收
description: Superpowers 把需求讨论、实施计划、测试驱动开发和代码审查串成一套 AI 辅助开发流程。
tags:
  - AI
  - skill
  - 工作流
category: 技术
hero: ./superpowers-photo.jpg
heroCopyright: Photo by Sarah Pflug on <a href="https://www.shopify.com/stock-photos/photos/drawing-website-mockups-on-whiteboard">Burst</a> · <a href="https://www.shopify.com/stock-photos/legal/terms">使用条款</a>
type: post
date: 2026-09-19 00:30:00
---

Superpowers 是一套给 AI 编程助手用的软件开发方法。它把需求讨论、编写实施计划、测试驱动开发、代码审查和分支收尾拆成多个可以配合使用的 skill。安装后，助手会根据任务进度选择相应的技能。

## 从需求到实施计划

`brainstorming` 用来确认要解决的问题、约束条件和设计方案。方案确定后，`writing-plans` 把实现拆成具体任务，写清要改哪些文件、运行哪些测试，以及预期看到什么结果。

计划可以交给 `executing-plans` 在当前会话里执行，也可以用 `subagent-driven-development` 把各项任务分别交给新的助手。后者每做完一项，先检查实现是否符合需求，再审查代码质量。

我觉得计划写得够不够具体，有个简单的判断办法。让没参加过前面讨论的人接手，他能不能看懂为什么要做这项修改，又该怎么验证。

## 怎么验证一次修复

`test-driven-development` 要求先写能复现问题的测试，确认它按预期失败，再修改代码，让测试通过，最后整理实现。

比如列表每页十条，最后一页只有一条记录时，上一页的「下一页」按钮消失了。可以把下面三种情况写进测试。

| 总条数 | 第一页应显示「下一页」吗 | 检查什么 |
| ---: | --- | --- |
| 10 | 否 | 刚好一页时会不会多出一个按钮 |
| 11 | 是 | 最后一页只剩一条时能不能翻过去 |
| 20 | 是 | 普通翻页是否可用 |

只拿二十条数据来测，修复前后都能通过。十一条的测试才有机会复现这次的问题。还得看它为什么失败，测试环境没启动和页面上找不到按钮，虽然都是红的，含义完全不同。

## 安装

Codex 可以在插件列表里搜索 Superpowers。Cursor 可以在对话中输入 `/add-plugin superpowers`。安装后直接描述任务即可。

## 仓库与文档

- [Superpowers 仓库与开发流程](https://github.com/obra/superpowers#the-basic-workflow)
- [各平台安装方法](https://github.com/obra/superpowers#installation)
