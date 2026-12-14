---
title: Superpowers：一套软件开发方法
description: 一个测试从第一次运行就通过了，能说明这次修改解决了问题吗？
tags:
  - AI
  - skill
  - 工作流
category: 技术
hero: ./superpowers-cover-v2.png
type: post
date: 2026-09-19 00:30:00
---

「已经修复了这个 bug，补充了单元测试，所有测试都通过了。」

AI 这么回答的时候，我很想让它把刚才改过的代码先恢复回去，只留下那个新加的测试，再跑一次。万一还是通过了呢？

比如给博客做分页，每页十篇文章，最后一页只有一篇的时候，翻页按钮不见了。拿二十篇文章来测，从第一页能翻到第二页，改之前改之后都能通过。换成十一篇，再试一下能不能翻到第二页，才有机会发现这个问题。等它能把问题复现出来，再去改代码，跑通以后再整理代码。这就是测试驱动开发里很普通的一个步骤。

[Superpowers](https://github.com/obra/superpowers) 把类似的做法写成了一组 skill，装到 coding agent 上。上面这个是 `test-driven-development`。

## 计划写给谁看

Superpowers 对实施计划有个挺有意思的要求，写的时候要假设接手的人对这个项目一无所知，判断力一般，还不怎么愿意写测试。

那「修复博客分页的问题，补充单元测试」这句话就没多大用了。要改哪几个文件，在哪里加什么测试，用什么命令跑，改之前应该看到什么结果，改完再怎么验证，`writing-plans` 要把这些事情一项项写清楚。

为什么已经讨论过一遍，还要写得这么细？因为接下来干活的可能真是个没听过前面讨论的 agent。用 `subagent-driven-development` 的时候，每个小任务都可以交给一个新的 agent，做完先看是不是符合需求，再看代码写得怎么样。也可以用 `executing-plans` 分批执行，中间停下来让人检查。

再往前，`brainstorming` 用来把需求和设计分段谈清楚，`using-git-worktrees` 会单独建一个工作目录，先跑一遍原有的测试。否则做完以后看到一堆失败，还得回过头去查哪些原来就过不了。

这些 skill 会根据当前在做的事情调用。比如在 Cursor 里可以在插件市场搜索 Superpowers，或者输入 `/add-plugin superpowers`。换一个工具要另外装，其他安装方式见[仓库说明](https://github.com/obra/superpowers)。
