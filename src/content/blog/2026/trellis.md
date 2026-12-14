---
title: Trellis：给 coding agent 的脚手架
description: 在这个博客里，加一条「在用」的东西，AI 怎么知道该把它放在哪儿？
tags:
  - AI
  - skill
  - 工作流
category: 技术
hero: ./trellis.png
heroCopyright: Logo from <a href="https://github.com/mindfold-ai/Trellis">mindfold-ai/Trellis</a>
type: post
date: 2026-09-18 10:00:00
---

我这个博客有个[在用](/uses)页面，放一些自己喜欢或者正在用的东西。假如今天要加一个工具进去，找个合适的分类，把名字、链接、介绍和 logo 填上去就好了。

麻烦的是「找个合适的分类」。有的东西直接放进已有的分组就可以了，有的要再分一层，实在没有合适的才需要新建分组。还有个要求，分类是跟着内容走的，不能为了加一个东西，就跑到页面组件里去加一段判断。

这些事情跟 AI 讲一遍，它大概就能做了。过两个月我又看中了一个工具，难道还要再讲一遍？

所以现在这个仓库的 `AGENTS.md` 里专门写了一小段，告诉它数据在哪儿，动手之前先去读 `src/data/uses/AGENTS.md`，介绍文章和图片怎么处理再去看相应的 skill。加一件东西，写这么几行也就够了。

## 哪些东西下次还要用

项目大一点，各个模块都有自己的约定，全放进一个文件里，每次改一行文案都要先读上几千字，似乎也挺浪费的。[Trellis](https://github.com/mindfold-ai/Trellis) 在仓库里建了一个 `.trellis` 目录，把这些东西分开放。

比如要给订单加个状态。项目约定所有状态都用枚举，这条可以放进 `spec/`，以后给别的模块加状态也用得上。这次订单有哪些状态、谁可以改、历史订单怎么办，放进 `tasks/` 下面这一次任务的 `prd.md`。今天查到哪儿了，明天接着做什么，记在 `workspace/` 下各自的 journal 里。

我觉得还有个细节挺实用。实现和检查各有一份文件清单，叫 `implement.jsonl` 和 `check.jsonl`，每行写一个文件以及为什么要读它。这样写代码的 agent 和检查代码的 agent 虽然没有参加同一场讨论，倒是都可以去读当初定下来的那几条要求。

## 谁来提醒它读文件

其实自己建几个目录，把这些约定分别写进去，也不难。难的是今天写代码的时候知道要去看，明天开了一个新窗口，刚好忘了跟它交代这件事。

Trellis 把当前在做哪个任务、任务进行到哪一步也记了下来。建完任务还在 `planning`，聊得差不多了，确认要动手了再转到 `in_progress`。支持 hook 的工具可以把这一步该做什么带到下一条消息里。没有自动提示的工具，就得自己先从仓库里把这些文件读进来。

这几份文件也可以分别交给不同的 agent。比如先让 `trellis-research` 看看项目里是不是已经有一个差不多的订单状态，查到的结果放回任务目录。`trellis-implement` 读了决定要复用哪个枚举，就可以去改代码。到了 `trellis-check` 那里，它得拿着原来的要求回过头去核对，看旧订单有没有处理，再跑一遍 lint、类型检查和测试。

做完以后，有一件事我觉得需要人来判断。这次问出来的要求里，哪些东西以后还要用？比如这次不用迁移历史订单，显然没必要写进项目规范。但如果发现订单表原来有一个统一的状态转换方法，以后不应该绕过它直接改字段，那就值得顺手补进规范。

## 在项目里用

```bash
npm install -g @mindfoldhq/trellis@latest
cd your-project
trellis init -u your-name
```

初始化需要 Node.js 18+ 和 Python 3.9+，`your-name` 用来区分每个人的工作记录。只用 Cursor 的话可以加上 `--cursor`。`trellis upgrade` 升级本机命令，`trellis update` 更新项目里的模板。

项目里的 `.trellis/workflow.md` 写了一个任务怎么从讨论走到提交。建任务以后先把需求问清楚，复杂些的再写设计和实施计划，确认以后开始改代码。需要查的资料放在任务自己的 `research/` 下。检查时对着需求看改动，再跑项目里的测试。提交以后用 `/trellis:finish-work` 归档、记 journal。

支持 hook 的工具可以在会话里提示当前任务进行到了哪一步。换个窗口做另外一件事，两个窗口可以各做各的。规范和任务文件随 Git 一起走，换个人或者从 Cursor 换到 Codex，也能看到之前做过的决定。

流程里还有几个经常碰到的名字。`brainstorm` 负责把需求聊清楚，`before-dev` 在改文件前找规范，做完用 `check` 和 `update-spec`。中途停下来，再回来可以用 `continue`，没有自动注入的平台可以先用 `start`。这些步骤怎么排，在项目的工作流文件里改就好。

当然，假如只是往在用页里加一个工具，我会直接说这次不用建任务。下次还要用到的是怎么加东西的约定，至于今天为什么加了这一个，介绍文章里已经写了。

## 仓库与文档

- 仓库：[mindfold-ai/Trellis](https://github.com/mindfold-ai/Trellis)
- 文档：[docs.trytrellis.app](https://docs.trytrellis.app/)
- 中文文档：[docs.trytrellis.app/zh](https://docs.trytrellis.app/zh)
