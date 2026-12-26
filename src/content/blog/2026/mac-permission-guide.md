---
title: 给 Mac 应用授权，能不能省掉找应用这一步？
description: 打开系统设置，却发现权限列表里没有要授权的应用。我做了一个小面板，把正在运行的应用图标放在列表旁边。拖进去，再打开开关就行了。
tags:
  - macOS
  - AppKit
  - Objective-C
category: 技术
hero: ./mac-permission-guide-hero.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@walling">Walling</a> on <a href="https://unsplash.com/photos/macbook-pro-on-white-table-JYoWTJMJNFo">Unsplash</a>
type: post
date: 2026-12-19T01:35:32+08:00
---

点下「去开启辅助功能」，macOS 打开了正确的设置页。你从上往下找了一遍，列表里却没有刚才那个应用。

接下来得点「+」，在文件选择器里找到它。要是应用还躺在「下载」目录里，去「应用程序」里翻一遍也找不到。

这里有个挺奇怪的分工。正在运行的应用明明知道自己在哪儿，却让用户去找它。

所以我给 [mac-permission-guide](https://github.com/zhouhua/mac-permission-guide) 做了一个小面板。打开系统设置后，应用图标就出现在权限列表旁边。把图标拖进去，再打开开关就行了。

面板紧挨着系统设置窗口，两个窗口却属于不同的进程。要让这段交互顺手，得先解决一个有点绕的问题。

## 用户来这里，恰恰是因为还没授权

要跟踪另一个应用的窗口，很容易想到 macOS 的辅助功能 API。可眼下用户正准备给应用开启辅助功能。如果引导面板得等授权后才能就位，它就错过了最有用的时刻。

把需求缩小一点，事情就好办了。我不需要知道权限列表里有哪些应用，也不需要读出开关的状态。要把面板放在窗口右下方，只需要知道这个窗口在屏幕上占了哪块地方。

于是我用 `NSWorkspace` 判断前台应用是不是系统设置，再用 Core Graphics 取出当前屏幕上的窗口信息。

```objc
NSArray *windows = CFBridgingRelease(CGWindowListCopyWindowInfo(
    kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements,
    kCGNullWindowID));
```

从中筛出属于前台进程、窗口层级为 0、宽度超过 490 点且高度超过 330 点的第一个窗口，读出它的边界。整个定位过程不需要截屏，也不依赖辅助功能授权。

这个办法有个取舍。进程、层级和尺寸只能帮我推测哪个是主窗口。如果同时出现多个符合条件的窗口，就可能选错。它也无法判断用户有没有切到另一个设置页。面板能跟住窗口，但它并不知道窗口里发生了什么。

## 算出位置以后，还得知道什么时候别动

拿到窗口边界后，先要把坐标翻过来。Core Graphics 的纵坐标向下增长，AppKit 的屏幕纵坐标向上增长。要算出窗口在 AppKit 里的下边缘，得用主屏顶部的纵坐标减去原矩形的最大 Y 值。

```objc
CGFloat y = NSMaxY(NSScreen.screens.firstObject.frame) - CGRectGetMaxY(frame);
```

这里容易把两块屏幕的职责混在一起。转换全局坐标时，基准是主屏。决定面板能放在哪儿时，看的才是系统设置窗口中心所在的那块屏幕。

面板优先放在窗口下方，留出 10 点间距。下方放不下就试上方，上下都挤时再贴到窗口内侧底部。最后用所在屏幕的可见区域限制位置，避免面板跑出屏幕。

我用的是不激活宿主应用的 `NSPanel`。用户切到别的应用，面板就隐藏。回到系统设置，它再出现。位置每隔约 450 毫秒更新一次，所以快速移动窗口时，面板会稍微落后一点。

不过，跟随逻辑里我最在意的是开头这两行。

```objc
if (self.tile.dragging)
    return;
```

想象一下，你已经按住图标，正往列表里拖。这时候定时器恰好触发，发现面板该挪位置了，或者三分钟的超时时间到了。要是照常处理，拖拽还没结束，来源窗口就可能先消失了。

所以从拖拽开始到松手，这个定时器暂时不做任何事，连超时关闭也往后放一放。

## 拖过去的到底是什么？

用户看见的是一个跟着鼠标移动的图标。系统设置收到的关键数据，是正在运行的应用包的文件 URL。

```objc
NSPasteboardItem *bundle = [NSPasteboardItem new];
[bundle setString:url.absoluteString forType:NSPasteboardTypeFileURL];
[bundle setString:url.path forType:NSPasteboardTypeString];

NSDraggingItem *item = [[NSDraggingItem alloc] initWithPasteboardWriter:bundle];
[item setDraggingFrame:NSMakeRect(p.x - 24, p.y - 24, 48, 48)
              contents:NSApp.applicationIconImage];
```

前半段把文件 URL 和路径写入拖拽数据，后半段给它配上一个 48 点见方的图标。随后，AppKit 接管这次跨应用拖放。对于接受应用包的权限列表，用户就可以直接把当前应用交给系统设置。

这也解释了为什么面板上还留着「在访达中显示」。如果拖放没能完成，用户依然可以直接定位到同一个应用包，不用再猜它装在哪儿。

## 鼠标松开了，应用能显示「已授权」吗？

假设用户把应用拖进了列表，看见它出现在里面，随手就关掉了系统设置。整个拖放过程都很顺利，唯独开关还没打开。

如果这时候应用显示「已授权」，下一次调用功能时，用户就会撞上一个更难理解的错误。

所以拖拽结束的回调只做一件事，清除拖拽标记。至于能不能使用对应能力，交给另一条路径判断。屏幕录制、辅助功能和输入监控分别查询系统提供的检测接口。检测到授权后，面板自动关闭。

完全磁盘访问是个例外。这个项目没有通过试读私人文件来猜测权限，也没有把面板关闭当作成功。引导结束后，Rust 接口返回 `Manual`，由宿主应用结合自己的业务操作验证。

这个区别也延伸到了 React 端。比如，用户已经关闭引导，之前发出的状态查询才返回。控制器会忽略这条过期结果，避免旧请求又把轮询启动起来。[控制器测试](https://github.com/zhouhua/mac-permission-guide/blob/main/tests/controller.test.ts)里专门覆盖了这个时间差。

回到最初那个空缺的列表。应用知道自己在哪儿，完全可以把图标送到用户手边。至于要不要打开开关，决定权依然在用户手里。这就是我希望这块小面板帮忙的范围。

[试试浏览器里的拖拽演示](/projects/mac-permission-guide) · [查看原生面板源码](https://github.com/zhouhua/mac-permission-guide/blob/main/native/PermissionGuide.m)
