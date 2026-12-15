---
title: Archify：把系统调用过程画成交互图
description: Archify 能从文字描述、代码仓库或 PR 生成交互式技术图，支持查看关联节点、逐步演示调用过程和导出图片。
tags:
  - AI
  - skill
  - 图表
category: 技术
hero: ./archify-hero.png
heroCopyright: Image from <a href="https://tt-a1i.github.io/archify/">Archify</a>
type: post
date: 2026-09-20 09:00:00
---

Archify 能根据文字描述、代码仓库或 PR 中的代码变更生成交互式技术图。生成的 HTML 文件可以直接在浏览器里打开，选中节点查看上下游依赖，或者沿一条调用路径逐步演示。

## 选择图的类型

| 图的类型 | 适合说明的内容 |
| --- | --- |
| 架构图 | 模块划分、服务依赖和存储位置 |
| 时序图 | 请求、响应和异步回调的先后顺序 |
| 生命周期图 | 状态转换、失败重试和终止条件 |
| 数据流图 | 数据来源、处理过程和最终去向 |

让 Archify 根据代码画图时，可以指定从哪个入口开始、跟踪到哪一步、需要展开哪些分支。

> 用 Archify 画一张查询接口的时序图。分别画出缓存命中和未命中的路径，标清数据库查询和缓存回写是否会阻塞响应。

从代码生成的时序图可以解释请求可能经过哪些步骤。要判断某一次请求实际慢在哪一步，还得对照日志或调用记录。

## 使用和分享

想先在 Codex 里试一次，可以用下面的命令。

```bash
npx skills use tt-a1i/archify@archify --agent codex
```

分享给同事时，保留 HTML 就能继续查看节点和关联路径。放进静态文档时可以导出 SVG 或 PNG。

## 仓库与文档

- [缓存未命中的交互示例](https://archify.si/cases/cache-miss-flow) · [更多图例](https://archify.si/gallery)
- [Archify 官网](https://archify.si/) · [GitHub 仓库与安装说明](https://github.com/tt-a1i/archify#quick-start)
