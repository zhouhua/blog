---
title: Trellis：让编程助手沿用项目规范
description: Trellis 在代码仓库中管理开发规范、任务资料和工作记录，让编程助手在实现和检查时读取相关上下文。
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

Trellis 帮助 AI 编程助手在开发和审查代码时遵循项目规范。它把规范、任务需求和工作记录保存在代码仓库里，并根据当前任务和开发阶段提供相关文件。换个会话或换人接手时，可以从这些记录里了解之前做过的决定和还没完成的工作。

## 项目资料怎么组织

Trellis 在仓库根目录创建 `.trellis`，其中有三类常用资料。

| 目录 | 保存的内容 | 适用范围 |
| --- | --- | --- |
| `spec/` | 目录结构、编码约定、测试要求 | 同一项目或模块里的多次开发 |
| `tasks/` | 需求文档、调研结果、实施计划 | 当前任务 |
| `workspace/` | 开发日志、工作进度 | 跨会话接续工作 |

一个约定该放在哪儿，可以看下次做类似任务时还用不用得上。所有导出文件里的时间都要带时区，适合写进规范。本次退款明细按到账时间筛选，写在这次任务的 `prd.md` 里就够了。

## 实现和检查可以读不同的文件

每个任务可以分别维护 `implement.jsonl` 和 `check.jsonl`。每行记录一份文件和读取它的原因。实现时可以指定已有的公共组件，检查时可以让助手对照相关的测试。

```json
{"file":"tests/export-timezone.test.ts","reason":"核对跨月和午夜附近的记录是否归到了正确日期"}
```

支持 hook 的编程工具可以在相应步骤自动提供这些资料。没有自动注入能力的工具，则需要让助手主动读取规范和任务文件。

## 在项目里使用

在仓库根目录初始化，`your-name` 换成自己的名字。下面的命令会为 Codex 配置项目。

```bash
npm install -g @mindfoldhq/trellis@latest
trellis init --codex -u your-name
```

接下来直接描述需求，讨论清楚以后写入任务，按计划实现，再对照项目规范检查改动。完成时用 `/trellis:finish-work` 整理记录、归档任务。

## 仓库与文档

- [Trellis 中文文档](https://docs.trytrellis.app/zh) · [初始化和第一个任务](https://docs.trytrellis.app/start/install-and-first-task)
- [GitHub 仓库](https://github.com/mindfold-ai/Trellis)
