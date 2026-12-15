---
title: Ponytail：让编程助手少写不必要的代码
description: Ponytail 让编程助手优先复用现有实现，也能审查代码改动、检查整个仓库和追踪暂时简化的实现。
tags:
  - AI
  - skill
  - 工作流
category: 技术
hero: ./ponytail-hero.png
heroCopyright: Image from <a href="https://ponytail.dev">ponytail.dev</a>
type: post
date: 2026-10-13 15:05:00
---

Ponytail 是一套帮助 AI 编程助手精简代码的规则。开发新功能时，它会先读相关代码，查找可以复用的实现。审查改动时，它会沿着调用关系检查现有功能是否受影响、哪些测试还没覆盖，以及哪些新增代码可以省掉。

## 怎么选择实现方式

Ponytail 先确认需求，再依次检查项目里已有的代码、标准库、平台原生能力和已经安装的依赖。现有方案都不合适时，才自己实现。

我觉得这个顺序里最有用的是先读项目代码。要做一个生日选择框，查一下其他表单的实现，也许就会发现项目里的 `Input` 已经支持原生日期输入，连校验和错误提示都做好了。

```tsx
<Input type="date" name="birthday" />
```

如果还得选择起止日期、标出哪些日子不能选，原生输入框就未必合适了。精简实现时，输入校验、错误处理和必要的测试仍然要保留。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `/ponytail lite` | 按要求实施，顺便指出更简单的做法 |
| `/ponytail full` | 动手前检查有没有现成的实现 |
| `/ponytail-review` | 审查当前改动及其影响到的调用方 |
| `/ponytail-audit` | 检查整个仓库，列出优先处理的问题 |
| `/ponytail-debt` | 汇总代码里用 `shortcut:` 标注的临时简化措施 |
| `/ponytail off` | 在当前会话里停用 |

如果某个简化方案只在特定条件下成立，可以在 `shortcut:` 注释里把条件写清楚。以后再看这段代码，就知道需求发生什么变化时需要重新考虑。

## 仓库与文档

- [Ponytail 官网](https://ponytail.dev/)
- [GitHub 仓库](https://github.com/DietrichGebert/ponytail) · [各平台安装方法](https://github.com/DietrichGebert/ponytail/blob/main/INSTALL.md)
