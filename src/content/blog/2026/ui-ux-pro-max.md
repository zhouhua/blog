---
title: UI/UX Pro Max：可检索的界面设计资料库
description: UI/UX Pro Max 可以按产品类型检索配色、字体和布局，也能按技术栈查找具体的界面实现建议。
tags:
  - AI
  - skill
  - 设计
category: 技术
hero: ./ui-ux-pro-max-hero.png
heroCopyright: Image from <a href="https://www.uupm.cc/">UI/UX Pro Max</a>
type: post
date: 2026-09-19 23:00:00
---

UI/UX Pro Max 是一套可供 AI 编程助手检索的界面设计资料库。它能根据产品类型生成一套包含布局、配色、字体和交互规则的设计方案，也能按技术栈查找某个组件的实现建议。

## 生成设计方案

新项目还没有设计规范时，可以先告诉编程助手产品的用途、主要用户和使用设备，让它整理设计建议，选定方案以后再写页面。

它给出的配色方案会注明每种颜色的用途，区分主色、辅色、按钮、背景、文字和边框。字体搭配、页面结构和图表选型也可以分别检索。

项目里已经有组件库时，可以只查眼下要解决的问题，沿用原来的视觉规范。

## 安装和检索

用官方命令行工具安装，初始化时指定编程助手。

```bash
npm install -g ui-ux-pro-max-cli
uipro init --ai codex
```

Claude Code 对应 `uipro init --ai claude`。装好后可以直接描述需求，也可以用 Python 3 运行检索脚本。下面用 Claude Code 的项目目录举例。

```bash
cd .claude/skills/ui-ux-pro-max/scripts
python3 search.py "internal operations dashboard" --design-system -f markdown
python3 search.py "form validation" --stack react
```

第一条命令以 Markdown 输出一套管理后台的设计建议。第二条把检索范围限定在 React 的表单校验。

## 仓库与文档

- [UI/UX Pro Max 官网](https://www.uupm.cc/)
- [GitHub 仓库](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) · [设计系统生成命令](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill#design-system-command-advanced)
