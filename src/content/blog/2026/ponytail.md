---
title: Ponytail：让 AI agent 只写能工作的最少代码
description: 给设置页加个生日选择框，需要写多少代码？先看看项目里的 Input 能传哪些属性。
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

[Ponytail 的网站](https://ponytail.dev)上举了个例子，让 AI 在页面上加一个日期选择器。

画个日历似乎也不难，算一下这个月有几天，第一天是星期几，前后各补几天，再加上切换年月、选中、禁用等等。可是如果我只是想在个人资料里填一下生日，浏览器本身就有 `<input type="date">`，这几十行代码是不是都可以省了？

还可以再多看一眼，项目里很可能已经有了一个 `Input` 组件，样式、表单校验、出错的提示都做好了，看看它能不能把 `type` 传下去就行了。

我觉得这个例子有意思的地方在于，要少写点代码，可能反而要多读点代码。只看需求，很容易就开始琢磨日历怎么画了。

## 少写多少

Ponytail 是给写代码的 agent 用的一套规则。先看看这个功能有没有必要做，项目里有没有现成的实现，再考虑标准库、平台和已经装好的依赖。前面都不合适，才自己写。

比如把需求改成订酒店，选入住和离店日期的时候，还要能看到每天的房价和有没有空房，上面那一行显然就不够用了。真要自己写，日期跨月怎么算、哪些日期不能选，也得有相应的测试。输入校验、出错以后怎么保证数据不丢、键盘能不能操作，这些都不能用省代码来解释。

```text
/ponytail
/ponytail lite
/ponytail full
/ponytail ultra
/ponytail off
```

默认是 `full`。`lite` 会按要求做，顺便提一句还有没有更省事的做法。`ultra` 连需求里不合理的地方也会先提出来。选好以后在这次会话里一直有效。其实偶尔用一次，直接把自己的要求写出来也很方便。

```text
用最简单的做法：给设置页加一个生日日期选择，不要新装日期库。
```

还有一种要求我觉得比「代码尽量短」说得更明白。

```text
be lazy / yagni：这个列表筛选先别抽通用组件，只改当前页。
```

现在只有这一页有筛选条件，日期和关键词一起改了以后，到底是点查询才生效，还是每改一次就请求一次，还没在第二个页面上试过。现在去抽象一个通用组件，恐怕光是给这些开关取名字，就够写一个下午的。

不想继续用时，除了 `/ponytail off`，还可以直接说 `stop ponytail` 或 `normal mode`。它会在回复里交代哪些地方用了简化的办法、哪些没有检查。这几句我倒希望它别省。

## 代码已经写完了

我更愿意在看改动的时候再问一遍这个问题。比如新写了个日期组件，单看这几十行代码可能挑不出什么毛病，得看看谁在用它，以及别的表单怎么处理日期，才知道这几十行有没有必要。

```text
/ponytail-review
/ponytail-review uncommitted
/ponytail-review staged
/ponytail-review branch
/ponytail-review https://github.com/org/repo/pull/123
```

`/ponytail-review` 会顺着改动去读调用方和测试。默认看未提交的修改，没有的话看最近一次提交。要看整个仓库用 `/ponytail-audit`。

有些简化是有前提的，比如眼下只需要选一天。Ponytail 用 `shortcut:` 注释把这个前提和什么时候需要改写在一起，`/ponytail-debt` 可以把会话里暂时没做的事情整理出来。

审查时还可以让它只看暂存区、当前分支或者一条 PR。除了指出哪里多写了，还要看这段代码在什么情况下会出错，原来的测试能不能发现。想看命令说明用 `/ponytail-help`，官网那组基准测试的结果可以用 `/ponytail-gain` 看。

## 仓库与文档

- 官网：[ponytail.dev](https://ponytail.dev)
- 仓库：[DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail)
- 安装：[INSTALL.md](https://github.com/DietrichGebert/ponytail/blob/master/INSTALL.md)
