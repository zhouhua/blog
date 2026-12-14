---
title: archify：把系统描述画成可交互的技术图
description: 同样是画订单支付，查一次回调的先后顺序和查一笔订单的最终状态，需要两张不同的图。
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

「我已经付过钱了，为什么回到订单页还显示待支付？」

要解释这个问题，画一张架构图似乎挺合适的。把客户端、订单服务、支付服务、数据库都画出来，连上线，就知道支付成功以后，支付服务会通知订单服务。可是用户付完钱回到订单页的时候，那个通知到了没有，光看这张架构图是看不出来的。

这种情况我会让 [Archify](https://tt-a1i.github.io/archify/) 画一张时序图，把用户返回、订单查询和支付回调都放进去。再换个问题，如果通知一直没到，订单会等多久，什么时候重新查询，查完以后有几种结果，画一张订单的生命周期图就更合适了。

Archify 是个画技术图的 skill，另外还可以画流程图和数据流图。可以直接描述一个系统，也可以让 agent 先去读代码。比如上面的例子，可以这么说。

> 看一下订单详情页和支付回调的代码，画一张时序图。假设用户已经回到了详情页，支付回调还没到，把这一次查询会返回什么也标出来。

```bash
npx skills add tt-a1i/archify -g
```

它生成的是一个独立的 HTML 文件，浏览器打开就能看。可以选中一个节点，沿着图里画好的调用关系一步步看下去，也可以把链接定位到某个节点，发给别人讨论。这里演示的顺序取决于画图时给的条件，至于某一笔订单当时到底先收到了哪个请求，还得查日志。

同一张图还有 Classic、Signal Flow、Blueprint 和 Editorial 四种样式。换个样式，节点的位置、调用的先后关系都不变。前端、服务端、存储和外部服务可以用颜色区分开，做演示时也可以只沿着其中的一条路径播放。

写文档可以导出 SVG，深浅主题都能用。还支持 PNG、JPEG、WebP 和 WebM。

## 仓库与文档

- 说明：[Archify](https://tt-a1i.github.io/archify/)
- 仓库：[tt-a1i/archify](https://github.com/tt-a1i/archify)
