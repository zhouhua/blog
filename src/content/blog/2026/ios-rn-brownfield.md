---
title: 在现有 iOS App 中接入 React Native
description: 我们在 Swift 工程里单独建了一个 Framework 来运行 React Native。从页面路由、原生通信到资源打包，聊聊新页面怎么接入，以及远程更新时怎样保证 JS 和图片版本一致。
tags:
  - iOS
  - React Native
  - Brownfield
  - OTA
  - Hermes
category: 技术
hero: ./ios-rn-brownfield-hero.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@wellgraf?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Pontus Wellgraf</a> on <a href="https://unsplash.com/photos/a-cell-phone-sitting-on-top-of-a-desk-next-to-a-keyboard-dlUztm7U9F0?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-10-14 17:30:00
---

我们给一个用 Swift 和 UIKit 开发的 iOS App 接入了 React Native（下面简称 RN）。已有的页面、导航和登录逻辑都保留，挑了几个新页面用 RN 开发，为以后在 Android 上复用这些页面做准备。

在 Xcode 里，我们给 RN 单独建了一个 Framework Target。对主工程来说，打开一个 RN 页面，跟原来打开 H5 页面差不多，都是往导航栈里放一个 `UIViewController`。区别在于，一个里面装的是 `WKWebView`，另一个装的是 `RCTRootView`。

我们发布的 App 里，JS 和图片都随安装包一起分发。后来我们也搭了一套 OTA 更新服务，尝试把这部分资源单独发布。几个页面共用同一个 JS bundle，改了其中一个页面，其他页面什么时候开始用新包，也就成了需要考虑的问题。

## 从原生入口打开 RN 页面

在已有原生应用中嵌入 RN，通常叫 [Brownfield](https://reactnative.dev/docs/0.79/integration-with-existing-apps)。我们先处理了一个跟 RN 本身没什么关系的问题，调用方怎么指定要打开的页面。

同一个页面既可以从首页进去，也可以从消息里点进去。要是两个地方写的都是 H5 地址，改用 RN 时，就得把这两个入口都找出来改掉。以后想临时切回 H5，还得再改一次。

我们给这类页面分配一个固定的 `pageKey`。入口只传这个名字，宿主里的 `PageRouter` 根据路由表决定创建哪一种容器。下面把具体的页面名换掉了。

```json
{
  "version": 1,
  "routes": {
    "feature.a": {
      "type": "dynamic",
      "moduleName": "FeaturePageA",
      "minAppVersion": "2.3.0"
    },
    "feature.b": {
      "type": "h5",
      "url": "https://cdn.example.com/feature-b/index.html"
    }
  }
}
```

打开 `feature.a`，路由器拿到 `FeaturePageA`，把它交给 RN 容器。打开 `feature.b`，H5 容器拿到的是一个网址。已有的原生页面仍然走原来的跳转逻辑。

![原生导航、H5 容器、RN Framework 和更新服务的关系](./ios-rn-brownfield-overview.png)

最早设计时考虑过把公共路由表也放到 CDN 上。实际接入时，App 内置一份默认路由表，远程配置从接口获取，按 `pageKey` 覆盖本地配置，内存里缓存 15 分钟。打开页面只查已有的路由表。内容分发用的 CDN 留给 H5、JS 和图片。

这里有个容易误会的地方。给 `feature.a` 写上 `minAppVersion: "2.3.0"`，装着 2.2.0 的用户点击以后，会自动打开以前的 H5 页面吗？

我们这里不会。远程配置已经按 key 覆盖了本地配置，版本检查失败只会得到一个版本不支持的错误。要让老版本继续打开 H5，服务端就得根据客户端上报的 App 版本，给它返回原来的 H5 路由。更早的客户端连 `dynamic` 这个类型都不认识，在解析配置时就可能出错，根本走不到版本判断那一步。

## 把 RN 放进独立的 Framework

我希望主工程里用到 RN 的地方尽量少。创建页面时，宿主给出组件名和初始参数，拿回一个 `UIView`。反过来，RN 要获取登录信息、关闭页面、打开原生页面，也只需要知道宿主提供了哪些方法。

所以我们把 RN、Hermes 和 Native Module 的依赖放进一个独立的 Framework。主工程链接这个 Framework，具体业务仍然放在主工程里。下面用 `HostApp` 和 `HostDynamic` 分别表示这两个 Target。

```text
apps/
├── ios/HostApp/
│   ├── Podfile
│   ├── HostApp/
│   │   ├── Dynamic/              # 路由、容器、原生能力的实现
│   │   └── Resources/Dynamic/    # 内置 JS 和图片
│   └── HostDynamic/              # RN 运行时和 Native Module
└── mobile-rn/
    ├── index.js
    ├── react-native.config.js
    ├── scripts/rn-pod-config.js
    └── src/
```

独立的是依赖和代码的组织方式。两个 Target 最后还是要一起编译、链接，装进同一个 App。比如我们这次用的是 RN 0.79.2，工程的最低系统版本调到了 iOS 15.1。单独建一个 Target 并不能让原来的 App 继续在更低的系统版本上加载它。

### CocoaPods 怎么找到 JS 工程

按上面的目录，`pod install` 在 `apps/ios/HostApp` 里执行，RN 的 `package.json` 和 `node_modules` 却在 `apps/mobile-rn`。Podfile 要找到 RN 的依赖，RN 的命令行工具也得知道 iOS 工程在哪里。

下面是 Podfile 里跟这两个 Target 有关的部分，省略了原有的 Pods、Expo 配置和个别依赖的编译设置。

```ruby
platform :ios, '15.1'

rn_root = File.expand_path('../../mobile-rn', __dir__)
ENV['NODE_PATH'] = File.join(rn_root, 'node_modules')
require File.join(rn_root, 'node_modules/react-native/scripts/react_native_pods')
prepare_react_native_project!

target 'HostDynamic' do
  use_frameworks!
  command = ['node', File.join(rn_root, 'scripts/rn-pod-config.js')]
  config = use_native_modules!(command)
  use_react_native!(
    :path => config[:reactNativePath],
    :app_path => rn_root,
    :config_file_dir => rn_root,
    :hermes_enabled => true,
    :fabric_enabled => true
  )
end

target 'HostApp' do
  use_frameworks!
  # 保留原来的业务依赖
end

post_install do |installer|
  react_native_post_install(installer, File.join(rn_root, 'node_modules/react-native'))
end
```

这里的 `rn-pod-config.js` 是我们自己写的。把脚本放在 RN 工程下面，Node 解析 `require` 时可以从脚本所在目录往上找到依赖。再把工作目录切到 RN 工程根目录，让 CLI 从这里读取项目配置。

```js
const path = require('node:path')

process.chdir(path.resolve(__dirname, '..'))
process.argv = [process.execPath, __filename, 'config']
require('@react-native-community/cli').run()
```

另一个方向在 `mobile-rn/react-native.config.js` 里指定。

```js
module.exports = {
  project: {
    ios: { sourceDir: '../ios/HostApp' }
  }
}
```

排查自动链接的问题，我会先在 Podfile 所在目录执行 `node ../../mobile-rn/scripts/rn-pod-config.js`，检查输出里的三项。

| 字段 | 应该指向 |
| --- | --- |
| `root` | `apps/mobile-rn` |
| `reactNativePath` | `apps/mobile-rn/node_modules/react-native` |
| `project.ios.sourceDir` | 当前的 `apps/ios/HostApp` |

这三项对了，才能确定 CocoaPods 用的和我平时在终端里执行 RN 命令用的是同一个工程。接入 Expo 模块以后，还有一套自动链接脚本，我们也给它单独指定了 JS 工程的根目录。

## 多个页面共用一个 Bridge

JS 入口用 [AppRegistry](https://reactnative.dev/docs/0.79/appregistry) 注册组件。几个页面可以打在同一个 bundle 里。

```js
import { AppRegistry } from 'react-native'
import FeaturePageA from './src/FeaturePageA'
import FeaturePageB from './src/FeaturePageB'

AppRegistry.registerComponent('FeaturePageA', () => FeaturePageA)
AppRegistry.registerComponent('FeaturePageB', () => FeaturePageB)
```

前面路由表里的 `moduleName` 得跟这里注册的名字一致。`pageKey` 是宿主认识的页面名，`moduleName` 是 JS 注册的组件名。切换到 H5 时，前者还在，后者就用不着了。

我们这版工程用的是 `RCTBridge` 和 `RCTRootView`。第一次创建页面时初始化 Bridge，以后打开其他 RN 页面，复用同一个 Bridge，分别创建自己的 RootView。把初始化和错误处理省略掉，Framework 暴露给宿主的接口大致是这样。

```swift
static func makeRootView(
    moduleName: String,
    initialProperties: [String: Any]
) -> UIView? {
    guard let bridge = obtainBridge() else { return nil }
    return RCTRootView(
        bridge: bridge,
        moduleName: moduleName,
        initialProperties: initialProperties
    )
}
```

宿主的 `UIViewController` 把 `pageKey` 放进 `initialProperties`，拿到 RootView 以后加到自己的视图里，设置好约束。这样从原生页面打开 RN 页面，导航栈还是原来那一份。

反过来，假如 RN 页面上有个关闭按钮，它怎么知道自己是被 push 进来的，还是 present 出来的？原来的 H5 也碰到过这个问题。我们沿用了 JSBridge 的几项约定。

| 页面调用 | 宿主负责 |
| --- | --- |
| `close()` | 根据页面的打开方式决定 pop 或 dismiss |
| `navigateNative(pageKey)` | 查找原生入口，完成跳转 |
| `getApiBaseUrl()` | 返回当前业务接口的地址 |
| `trackEvent(name, params)` | 交给原有的埋点实现 |

H5 通过 JSBridge 调用，RN 通过 Native Module 调用。Framework 定义一个 delegate 协议，主工程写一个适配器，持有当前控制器的弱引用。比如 RN 调用 `close`，Native Module 把操作切回主线程，再委托给宿主。Framework 不需要反过来引用主工程里的导航类。

复用 Bridge 有个容易忽略的地方。销毁一个 RootView 再创建一个，通常只会重新挂载页面组件，已经加载的 JS 还在内存里。这个区别在单独更新 JS 时尤其重要。

## 把 JS 和图片打进安装包

随 App 发布的那份 JS 和图片单独打包。按前面的目录结构，可以在仓库根目录执行下面的命令。

```bash
cd apps/mobile-rn
dest=../ios/HostApp/HostApp/Resources/Dynamic
mkdir -p "$dest"
pnpm exec react-native bundle \
  --platform ios --dev false --entry-file index.js \
  --bundle-output "$dest/main.jsbundle" --assets-dest "$dest"
```

`--bundle-output` 决定 JS 放在哪里，`--assets-dest` 决定图片等资源复制到哪里。打完包还得确认两者都进了 App 的构建产物，图片目录也保留了原来的层级。我们先在 `Bundle.main` 的 `Dynamic` 目录里找 `main.jsbundle`，再到根目录找一次。

开发时，Metro 可以直接把图片提供给页面。换成安装包里的 JS，就得从本地找图片。所以检查构建产物时，除了看 `main.jsbundle` 是否存在，我还会核对图片实际复制到了哪个目录。

## 自建 OTA 更新服务

我们想复用已有的对象存储和 CDN，也不想为这几个页面再订一套按月活计费的更新服务。服务端选了 xprem，客户端按 [Expo Updates 协议](https://docs.expo.dev/technical-specs/expo-updates-1/)获取更新清单。更新服务负责选版本，JS 和图片由 CDN 分发。

![客户端从更新服务获取清单，再从 CDN 下载 JS 和图片](./ios-rn-brownfield-fetch.png)

这里要分清楚三个判断。

| 判断 | 依据 |
| --- | --- |
| 这个版本的 App 能不能打开页面 | 路由里的 `minAppVersion` |
| 这批客户端到哪个发布分支找更新 | 更新服务里 channel 和 branch 的对应关系 |
| 这份 JS 能不能在当前原生环境里运行 | 平台和 `runtimeVersion` |

比如我只把「完成」两个字改成「保存」，原来的原生代码就能显示。要是点保存时还得调用昨天新加的 Native Module 方法，旧 App 里根本没有这个方法。哪怕下载的 JS 和图片都完好，点一下还是会出错。

这就是要单独维护 [runtimeVersion](https://docs.expo.dev/eas-update/runtime-versions/) 的原因。多个 App 版本可以共用一套原生运行环境。遇到不兼容的原生接口变更，就要更新运行时版本，随新的原生包发布。调一个页面的最低版本，管不到同一个 JS bundle 里的其他页面。

### 下载和加载分开处理

如果每次打开 RN 页面都先请求更新清单，再下载 JS 和图片，打开页面的速度就取决于当时的网络状况。我们尝试把下载提前到 App 启动时，在后台查询更新。用户打开页面时，优先使用本地已经准备好的版本。

![远程包发布、后台预取和打开页面时的加载顺序](./ios-rn-brownfield-sequence.png)

清单里的 `launchAsset` 指向 JS 入口文件，`assets` 列出图片等资源。客户端可以用 `updateId` 判断本地是否已经有这一版。版本相同，资源也齐全，就不用重复下载。

下载完成以后，还有一个选择。假设页面 A 已经打开，用的是旧版 JS，这时新版下载好了，用户从 A 跳转到另一个 RN 页面 B。两个页面共用同一个 Bridge，要让 B 立刻用上新版，就得考虑仍然留在导航栈里的 A 怎么办。等用户从 B 返回时，A 可能还有一份没提交的表单。

如果没有立即更新的要求，我更愿意让这一组页面共用同一版 JS。等到下一次创建 Bridge 时，再加载准备好的新包。这样只需要在创建 Bridge 时选一次版本。

### 图片路径怎么处理

我们试着单独更新 JS 和资源时，碰到过页面能打开，返回按钮的图标却不见了的情况。

从本地文件加载 JS 时，RN 会根据 bundle 所在目录、图片的相对路径和倍率去找资源。比如打包结果里图片的相对路径是 `assets/src/assets/back.png`，下载器却按清单里的资源标识把它存成了 `assets/_bykey/abc123.png`。两个文件都下载成功了，路径还是对不上。

一种办法是按 Metro 打包时的目录结构保存图片。另一种办法是按资源标识保存，再把 JS 里的图片引用映射到实际文件。用 Hermes 字节码时，靠扫描入口文件还原图片名并不可靠。要是选择第一种办法，我会在打包时就把路径映射表一起生成出来。

无论选哪一种，都要让入口文件和它引用的资源属于同一版。

## 更新到一半怎么办

如果只检查 `main.jsbundle` 在不在，哪怕一张图片都没下载，程序也会把这份缓存当成可用的。于是我们在本地多存了一份 `meta.json`，记下 `updateId` 和资源文件列表。读取时按清单逐个检查文件。

我把这段缓存读取逻辑单独拿出来，用临时目录做了个测试。文件内容用测试字节代替，只检查加载器会不会返回入口文件的路径。

| 临时目录里的内容 | 能否读到缓存路径 |
| --- | --- |
| 有入口文件，旧版元数据没有资源清单 | 不能 |
| 清单列了一张图，文件缺失 | 不能 |
| 图片路径存在，内容却不是有效图片 | 能 |
| 入口文件换成 B，保留 A 的元数据和图片 | 能，读到的更新编号仍是 A |

最后一种情况最值得留意。假如 A 已经完整下载，开始更新 B，先覆盖了 `main.jsbundle`，图片还没下完就退出了。下次启动，旧清单列出来的文件一个不少，连入口文件也在。可是现在这个目录里，已经凑不出一份完整的 A 了。

如果再改一次，我会让每个版本用自己的目录。B 的入口和资源全部下载完成，按可信清单核对完文件摘要，最后才切换一个很小的 `current` 文件。读取时先确定版本，后面的 JS 和图片都从这个目录里找。还在使用 A 的页面退出之前，保留 A 的文件。

```text
updates/
├── current        # A
├── A/
│   ├── main.jsbundle
│   └── back.png
└── B/
    └── main.jsbundle   # 图片还没下载完
```

我把两种写法放进了[一份独立的 Swift 示例](https://github.com/zhouhua/blog/tree/main/public/examples/rn-brownfield)。在 macOS 上执行 `swift CacheProbe.swift`，可以看到下面的结果。

```text
shared: filesPresent=true, matchesA=false
interrupted: activated=false, current=A
complete: activated=true, current=B
```

分目录是这个实验里试的改进方案。它解决的是下载中断时如何保住上一版文件，至于清单是否可信、JS 能否正常启动，还要另外验证。要把远程更新用于正式发布，也得单独处理[清单验签](https://docs.expo.dev/eas-update/code-signing/)、启动失败后的恢复，并核对 [App Store 审核要求](https://developer.apple.com/app-store/review/guidelines/#software-requirements)。
