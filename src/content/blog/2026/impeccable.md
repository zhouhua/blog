---
title: Impeccable：让 AI 有针对性地改界面
description: Impeccable 提供一组界面设计命令，可以审查页面，也可以只改排版、文案、视觉层级或移动端布局。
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

Impeccable 为 AI 编程助手提供了一组审查和改进界面的命令。可以让它评估整个页面，也可以指定一个组件，只调整排版、配色、交互文案或不同屏幕下的布局。

## 选择修改范围

还没确定问题出在哪里时，可以先用 `critique` 获取设计意见和修改优先级。要检查无障碍、性能、主题和响应式布局，用 `audit`。

如果已经知道要改什么，可以直接指定命令和修改对象。

```text
/impeccable adapt 预约表单。手机上改成单列，保留现有字段顺序。
```

| 命令 | 用途 |
| --- | --- |
| `typeset` | 调整字体、字号、行宽和间距 |
| `quieter` | 降低次要内容的视觉强调 |
| `clarify` | 改写按钮文案、操作说明和错误提示 |
| `harden` | 处理长文本、翻译后溢出等边界情况 |
| `live` | 在运行中的页面上选中元素，预览不同方案，确认后写回代码 |

## 保存项目的设计规范

```bash
npx impeccable install
```

安装后重新打开编程工具，在项目里运行 `/impeccable init`。用 Codex 时写成 `$impeccable init`。

`init` 会把产品面向的用户、主要任务和约束写进 `PRODUCT.md`。`document` 则把项目里已有的字体、颜色、组件样式整理到 `DESIGN.md`。以后再改页面，编程助手可以沿用这些约定。

## 仓库与文档

- [Impeccable 官网](https://impeccable.style/) · [命令说明](https://impeccable.style/docs)
- [Neo Mirai 网站从初稿到上线的改版过程](https://impeccable.style/cases/neo-mirai/)
- [GitHub 仓库](https://github.com/pbakaus/impeccable)
