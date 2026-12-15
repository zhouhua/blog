# iOS 更新缓存的版本切换

[《在现有 iOS App 中接入 React Native》](https://zhouhua.site/2026/ios-rn-brownfield) 的独立实验。验证下载中断时，下一次打开页面能否取到一套完整的旧文件。

在 macOS 上用 Swift 和系统自带的 Foundation、CryptoKit 运行。示例在临时目录里读写测试字节，退出时清理，不需要安装 React Native，也不会访问网络。

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/zhouhua/blog.git
cd blog
git sparse-checkout set public/examples/rn-brownfield
cd public/examples/rn-brownfield
swift CacheProbe.swift
```

[CacheProbe.swift](./CacheProbe.swift) 在同一次运行中对照两种写法。

| 操作 | 文件存在性检查 | 按版本核对摘要 | 可用版本 |
| --- | --- | --- | --- |
| 在 A 的目录里只覆盖 B 的入口文件 | 通过 | 与 A 不符 | 无法组成完整的 A 或 B |
| 单独写 B 的目录，缺少图片 | B 不通过 | B 不符 | A |
| 补齐 B 的资源，再切换 current | 通过 | B 通过 | B，A 仍保留 |

预期输出如下。

```text
shared: filesPresent=true, matchesA=false
interrupted: activated=false, current=A
complete: activated=true, current=B
```

这里假定只有一个写入者，每次发布使用不同的目录。文件名和预期摘要都由测试提供。脚本没有实现网络下载、清单验签、图片解码、JS 执行或启动失败回滚。
