---
title: 在存量 iOS App 里嵌 React Native：独立 Framework + 自建 OTA
description: 同一个入口，今天打开 H5，明天换成 React Native，已经装在用户手机上的老版本怎么办？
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

一个 iOS App 用 Swift 写了好几年，里面也陆续加了几个 H5 页面。现在想挑其中一个，用 React Native 重写一下。改完以后，原来从首页点进去的地方、消息里的链接、其他页面跳转过来的地方，是不是都得跟着改一遍？

还有个更麻烦的问题。新版本已经发到 App Store 了，用户却没有升级。这时候给他发一条消息，点开以后应该看到哪个页面？

我觉得把这个问题想清楚了，在老项目里引入 React Native（下面简称 RN）就容易理解多了。登录、支付、聊天、推送这些已经做好的功能都照旧，甚至原来那个 H5 页面也不妨先留着。

![宿主经独立 Framework 挂 JS，再接自建 OTA](./ios-rn-brownfield-shape.png)

这种在原有的原生工程里嵌入 RN 的做法，通常叫 Brownfield。要是另外做一个 RN App，原来已经有的账号、导航、消息跳转就得考虑怎么在两个 App 之间接起来。为了试一个页面，先让用户装两个 App，成本实在有点高。

放在原来的包里，也用不着一开始就把 OTA 做完。只把 RN 的 bundle 随商店包一起发，先试一下从不同入口打开、登录状态变化、返回上一页、杀掉进程以后重新进来，往往就能发现不少原来只在 H5 容器里处理过的事情。

## 这个按钮打开什么

假如原来写的是「打开某个网址」，换成 RN 以后改成「打开某个 RN 组件」，下次再换实现，所有知道这件事的地方还得再改一遍。所以我会给页面取个名字，比如 `feature.a`，调用的地方只管告诉 `PageRouter` 我要打开这个页面。

```json
{
  "version": 1,
  "routes": {
    "feature.a": {
      "type": "dynamic",
      "moduleName": "FeaturePageA",
      "minAppVersion": "1.0.0"
    },
    "feature.b": {
      "type": "h5",
      "url": "https://cdn.example.com/h5/feature-b/index.html",
      "minAppVersion": "1.0.0"
    },
    "settings.about": {
      "type": "native",
      "className": "AboutViewController"
    }
  }
}
```

这三个例子分别对应 RN、H5 和原生页面。H5 用 WKWebView，原生页面交给已有的 ViewController，RN 要多做一个容器。不管装的是什么，导航栈还在原来的 App 里。

![宿主用 page_key 打开 H5 或 RN，资源与清单分开放](./ios-rn-brownfield-overview.png)

有了这层关系，给一小部分用户试用新页面就很方便了。业务接口可以按用户或者实验组返回配置，CDN 上放一份公共配置，App 里再带一份 `defaults.json`。前面加个短时间的内存缓存，免得每点一次按钮都要等一次请求。

不过上面 JSON 里的 `minAppVersion` 只是个条件，写上它不会自动变出一个可用的老页面。版本不够的时候，得能找到原来的 H5 配置。更早的 App 如果压根儿不认识 `dynamic` 这个类型，服务端就只给它发它看得懂的配置。

## RN 放在哪儿

从首页打开那一个页面，实际需要宿主做的事情很少。给一个组件名，传几个参数，拿回来一个可以放进页面的 View。所以我会在 Xcode 里单独建一个 Framework Target，下面叫 `HostDynamic`，把启动 RN、加载 JS 和创建 View 的事情都放进去。主工程链接这个 Framework，业务代码里不用到处 `import React`。

```text
apps/
  ios/HostApp/                 # 既有 Xcode 工程
    Podfile
    HostDynamic/               # 新建 Framework target（RN 只挂这里）
    HostApp/
      Modulars/Dynamic/        # PageRouter、DynamicPageVC、H5 容器
      Resources/Dynamic/       # 内置 main.jsbundle + assets（发版兜底）
  mobile-rn/                   # 独立 RN 工程
    index.js                   # AppRegistry.registerComponent(...)
    app.json                   # runtimeVersion、updates.url、证书
    certs/certificate.pem      # Updates 代码签名公钥（可提交）
```

这样安排还有个好处。以后要升级 RN、Hermes，或者某个依赖里带了原生代码，起码知道先从哪个 Target 查起。当然最后还是一起链接进同一个 App，两个 Target 如果依赖了不兼容的版本，光拆个目录解决不了。

下面是 Podfile 的一个例子，按 RN 0.76 这一代的工程写法，最低系统版本取 iOS 15.1。`rn-pod-config.js` 是项目自己提供的自动链接配置脚本，实际项目得按所用的 RN 版本和目录来改。

```ruby
platform :ios, '15.1'

rn_root = File.expand_path('../../mobile-rn', __dir__)
ENV['NODE_PATH'] = File.join(rn_root, 'node_modules')

require_relative "#{rn_root}/node_modules/react-native/scripts/react_native_pods"
prepare_react_native_project!

target 'HostDynamic' do
  use_frameworks!
  config = use_native_modules!(['node', "#{rn_root}/scripts/rn-pod-config.js"])
  use_react_native!(
    :path => config[:reactNativePath],
    :app_path => rn_root,
    :config_file_dir => rn_root,
    :fabric_enabled => true,
    :hermes_enabled => true
  )
end

target 'HostApp' do
  use_frameworks!
  # 原有业务 Pods，不要把 RN 塞进来
end

post_install do |installer|
  react_native_post_install(installer, "#{rn_root}/node_modules/react-native")
end
```

这里最值得注意的是路径。`pod install` 在 `apps/ios/HostApp` 下跑，`node_modules` 却在旁边的 `apps/mobile-rn` 里。Node、CocoaPods、Metro 和 Expo 的自动链接都得找得到同一个 JS 工程。用 pnpm 时，如果依赖的解析方式要求平铺，可以在 RN 工程的 `.npmrc` 配置 `node-linker=hoisted`，先看清楚最后被提升到了哪一级。

## 从 Swift 到 JS

JS 入口注册组件。

```js
import { AppRegistry } from 'react-native';
import FeaturePageA from './src/pages/FeaturePageA';

AppRegistry.registerComponent('FeaturePageA', () => FeaturePageA);
```

再回头看前面的路由表，`feature.a` 对应的 `moduleName` 正好就是这里注册的 `FeaturePageA`。宿主拿到这个名字以后，就可以让 Framework 创建页面了。下面省略了布局和加载失败时的处理，`HostDynamicRuntime` 是自己封装的接口。

```swift
final class DynamicPageViewController: UIViewController {
  func load(moduleName: String, props: [String: Any]) {
    HostDynamicRuntime.prepareIfNeeded()
    guard let root = HostDynamicRuntime.makeRootView(
      moduleName: moduleName,
      initialProperties: props
    ) else { return }
    view.addSubview(root)
  }
}
```

反过来，页面要知道用户有没有登录，点了返回要关掉当前页面，点了另一个入口又要去一个原生页面，这些事情谁来做？

原来的 H5 页面其实已经遇到过一遍了。我会沿用那套 JSBridge 的叫法，比如 `getApiBaseUrl` 取接口地址，`close` 关页面，`navigateNative` 传一个 `pageKey` 让宿主跳转，`trackEvent` 记埋点。需要登录态的地方由宿主按页面权限提供。H5 通过原来的 JSBridge，RN 通过 Native Module，最后都调到宿主注入的 delegate。登录、网络请求那套业务逻辑就不用搬进 Framework 了。

| JS 里的调用 | 宿主需要知道什么 |
| --- | --- |
| `getAuthToken` | 当前页面是否可信、允许用哪一份登录凭证 |
| `getApiBaseUrl` | 正在访问哪一套业务环境 |
| `close` | 这个页面是 push 进来的还是 present 出来的 |
| `navigateNative({ pageKey })` | 目标页面是否存在，当前用户能不能访问 |
| `trackEvent` | 事件名和参数跟原来的 H5 是否能对应上 |

比如同一个页面，有时从首页 push 进来，有时从消息弹窗 present 出来，JS 调用的都可以是 `close`。在 RN 里去判断究竟应该 pop 还是 dismiss，就又得知道是谁把自己打开的了。H5 加载的域名、可以调用哪些方法，也得由宿主限制，特别是能拿到登录信息的接口。

## 改一次页面

第一次在本机跑，可以从仓库根目录分别装两边的依赖。

```bash
(cd apps/mobile-rn && pnpm install)
(cd apps/ios/HostApp && pod install && open HostApp.xcworkspace)
cd apps/mobile-rn
pnpm start
```

![改一个 RN 页面的开发流程](./ios-rn-brownfield-dev.png)

调试的时候有两个开关值得分开做。一个是业务接口连哪个环境，另一个是 JS 从哪儿加载。比如我想看测试环境里的数据，正在改的页面却得从自己电脑上的 Metro 加载。如果把这两个地址绑在一起，每调一次页面就得连业务服务也在本地跑起来。

只改 TSX，连着 Metro 就可以看效果。8081 被占了可以用 `pnpm start --port 8082`，宿主里的地址也要一起改。Xcode 找不到 Node 时，本机路径可以放进不提交的 `.xcode.env.local`。新增了带原生代码的库，才需要重新 `pod install`、完整编译一次。尤其是手势、地图这一类依赖，要跟项目里用的 Fabric 和 codegen 版本一起试。

如果同时改了 JS 和宿主，最好让两部分出现在同一个 PR 里。只拉 JS 分支的同事还能不能用以前的 App 调试，看一下这次有没有动到 Native Module 就知道了。

## 两个版本号

前面的 `minAppVersion` 管的是这个版本的 App 能不能打开一个页面。现在把 JS 单独拿出来更新（OTA），又多了一个问题，这一份 JS 能不能在这个 App 里跑？

比如把按钮上的「完成」改成「保存」，原来的 App 就能显示。要是点完「保存」得调一个昨天刚加的 Native Module 方法，旧 App 里根本没有这个方法。即使整个 JS 文件一字不差地下到了手机上，点一下还是会出错。

所以还需要一个 `runtimeVersion`，用来标记 JS 所依赖的原生环境。几个 App 版本可以共用一个 runtime。改动了 Bridge 接口，升级 RN、Hermes 或者带原生代码的依赖，影响到兼容性，就得换一个 runtime，重新发商店包。老版本继续拿跟它匹配的更新。

![商店包和 OTA 的发布流程](./ios-rn-brownfield-pipelines.png)

商店包本身要带一份能独立运行的 JS 和图片。第一次安装的时候，即使没连上更新服务，也有页面可用。比如按前面的目录可以这样打包。

```bash
cd apps/mobile-rn
dest=../ios/HostApp/HostApp/Resources/Dynamic
mkdir -p "$dest"
pnpm exec react-native bundle \
  --platform ios --dev false --entry-file index.js \
  --bundle-output "$dest/main.jsbundle" --assets-dest "$dest"
```

生成完还得把这些资源加进 App 的构建产物。技术上能单独更新的 JS 和资源，发布时也得符合商店的审核要求。新增原生 SDK、改宿主接口都得发新版 App。

## 自己做更新服务

如果希望把更新文件和服务放在自己的环境里，可以让 `expo-updates` 连到自己实现了 Expo Updates Protocol 的服务。下面以 xprem 为例，服务端有一个 Updates API，用 Postgres 记发布记录，管理后台配置 channel 和 branch 的对应关系。JS 和图片这些大文件放在 OSS 或 S3，前面加 CDN。

![客户端分别向 Updates API 和 CDN 取数](./ios-rn-brownfield-fetch.png)

客户端向 `updates.url` 请求 manifest，告诉它平台、runtimeVersion 和 channel。服务端挑出匹配的版本，返回带签名的清单。客户端用随 App 分发的公钥验证，再按清单里的 `launchAsset` 和资源地址下载。签名私钥留在发布端，发布凭证由 CI 管理。线上用不到开发机上的 Metro。

第一次搭的时候还要建好 Postgres、配置 Updates API 的 HTTPS 入口，在 Dashboard 里创建 App，配上公钥、应用标识、更新地址和 channel 对应的 branch。刚开始可以跟业务 API 部署在一起，静态文件直接从对象存储走 CDN。H5 也是静态站点的话，放在同一套存储里就好，不用为了这几个页面另起一个 Node 服务。自建这套更新服务也不要求同时用 EAS Build 或 EAS Update。

这里有三个名字，实际排查时很容易弄混。

| 配置 | 决定什么 |
| --- | --- |
| `page_key` | 用户点这个入口，最后走 H5、RN 还是原生 |
| `channel` 和 `branch` | 这批客户端去哪个发布分支找更新 |
| `runtimeVersion` | 分支里的哪些更新可以交给这套原生代码运行 |

所以把页面从 RN 切回 H5，和把 RN 更新回滚到上一份 bundle，影响的范围并不一样。前者可以只动一个入口，后者却可能把共用同一份 bundle 的其他页面也一起退回去了。

配好项目和发布分支以后，发布和回滚的命令大致如下。

```bash
# CI 已经配置 EOO_TOKEN
npx eoas@3.1.3 publish --branch ios-production --platform ios --nonInteractive
```

```bash
npx eoas rollback --branch ios-production
# 或重新 publish 上一份已知良好的产物到同 branch
```

回滚也可以重新发布上一次确认能用的产物。不过用户的手机未必马上来查更新，所以本地还得保留上一份可用的缓存。

## 到底打开了哪一份

![从发布到客户端预取、打开页面的时序](./ios-rn-brownfield-sequence.png)

如果每次点开页面都要先请求清单、下载 JS 和图片，原来从首页点一下就能进去的页面，改成 RN 以后反而要等半天。所以 App 冷启动时就在后台预取，打开页面直接读已经准备好的那一份。预取还没结束又确实需要等它，就等同一个下载任务。

有个细节，联调的时候我倒希望它失败了就明确报错。比如更新服务一直没配对，每次都自动打开内置的 JS，测试的人点了十次，十次都能正常进页面。这个测试能说明 OTA 成功过一次吗？

所以调试时最好能看见当前加载的是 Metro、内置包还是哪一次远程更新，远程下载失败就显示错误，允许重试。还可以单独看一下服务端给这个 runtime 返回了什么。

```bash
curl -sS -D - -o /tmp/manifest \
  -H 'expo-protocol-version: 1' \
  -H 'expo-platform: ios' \
  -H 'expo-runtime-version: 1' \
  -H 'expo-channel-name: ios-production' \
  -H 'expo-app-id: <your-app-id>' \
  'https://updates.example.com/manifest'
```

这条命令只用来检查服务端返回的内容。Dashboard 里的设备数没变，并不能说明请求没到，curl 也没替真正的设备做验签和资源加载。调试时如果卡在 `expo-updates` 的 AppController 启动阶段，可以把直接访问清单、下载资源和由客户端正常启动分别试一下，最后还是要用 Release 的实际加载方式走一遍。

拿到了清单，也要看图片能不能打开。比如 CDN 的根路径和对象存储的 key 各写了一次 `ota/`，最后就会去取 `/ota/ota/` 下的文件。还有的情况是资源已经按 hash 下到了本地，RN 仍然按原来的相对路径找图片，这就得在 JS 里做资源映射，或者按 Metro 的目录关系存放。

正式给用户用的时候，更新失败就继续用上一份可用的缓存或者内置包。再回到开头的例子，首页按钮还是那个按钮，老用户点开可能仍然是 H5。对他来说，换 RN 这件事完全可以等到下次升级 App 的时候再发生。
