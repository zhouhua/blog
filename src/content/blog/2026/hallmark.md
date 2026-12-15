---
title: Hallmark：网页设计与改版
description: Hallmark 帮助 AI 编程助手设计新网页、检查现有页面，或在保留内容和交互的前提下重新设计页面。
tags:
  - AI
  - skill
  - 设计
category: 技术
hero: ./hallmark-hero.png
heroCopyright: Image from <a href="https://www.usehallmark.com/">Hallmark</a>
type: post
date: 2026-09-19 23:10:00
---

Hallmark 是给 AI 编程助手用的网页设计工具。它可以从头设计网页，也可以检查已有页面，或在保留原有内容和交互的前提下重新设计布局和样式。

## 设计新页面

安装后，用 `/hallmark` 说明页面的用途、希望访客完成的操作，以及有哪些现成的文案和图片。

```bash
npx skills add nutlope/hallmark -g
```

Hallmark 根据页面的用途安排内容，提供几套主题供选择。主题主要决定字体、配色、材质和组件样式。想让它根据提供的素材单独设计，也可以指定 `custom`。

它会先完成首屏，确认设计方向后再继续制作其余部分，最后在不同宽度的浏览器窗口里检查页面。

## 检查和改版

```text
/hallmark audit ./index.html
/hallmark redesign ./index.html
```

`audit` 只列出问题，不修改文件。`redesign` 会重新设计页面。如果只想换样式，可以明确要求保留布局。

改版前，Hallmark 会记录原有的链接、表单字段、事件处理函数和标题，改完再逐项核对。这个检查能发现改版中遗漏的元素。表单能否提交、提交后能否跳转到正确的页面，还需要实际操作一遍。

## 仓库与文档

- [Hallmark 官网](https://www.usehallmark.com/)
- [泳池预约示例](https://www.usehallmark.com/themes/refract/) · [Webhook 服务示例](https://www.usehallmark.com/themes/cobalt/)
- [GitHub 仓库](https://github.com/nutlope/hallmark)
