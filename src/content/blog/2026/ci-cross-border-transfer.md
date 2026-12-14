---
title: 优化 GitHub 到国内云服务器的部署速度
description: 同样一份 Docker 镜像，平时传 6 分钟，慢的时候两个多小时。后来我们只把构建需要的文件传过去。
tags:
  - CI
  - Docker
  - DevOps
category: 技术
hero: ./ci-cross-border-transfer-hero.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@comparefibre?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Compare Fibre</a> on <a href="https://unsplash.com/photos/blue-and-white-light-illustration-9HGPvHThNME?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-09-24 10:00:00
---

有一阵子，发一次版要一两个小时。要是每次都这么慢，估计早就去改了。麻烦的是同样一两百兆的文件，平时几分钟也就传完了，偶尔碰到一次特别慢的，又不知道是再等等好，还是停掉重新发一次好。

我们的项目放在 GitHub 上，用 GitHub Actions 的托管 Runner 打 Docker 镜像，`docker save` 导出一个 tar 包，再通过 SSH 用 `rsync` 传到阿里云的 ECS 上。时间就花在最后这一步，有时候一直传不完，后面的部署也只能跟着等。

## 绕一下路

既然从 GitHub 直接传到 ECS 不太稳定，先传到 OSS，再让 ECS 自己去下呢？

我们把文件用 `gzip -1` 压缩一下，上传到 OSS，生成一个有时效的下载地址交给 ECS。多传了一次，不过后面这一次已经是在国内了。试了几次，传一个完整的镜像还是要十几分钟。单看这几次，甚至还不如原来直接传。

OSS 有传输加速，开通以后，Runner 上传时可以用加速域名。这里有个容易改错的地方，工作流里原来有个共用的 endpoint，把它改掉，连生成下载地址用的域名也会一起变。我们只在上传的时候指定加速域名，签名和 ECS 下载还用原来的地域域名。

## 一定要传镜像吗

Dockerfile 在，构建用的文件也在，其实在 ECS 上一样可以 build。把这些文件打个包只有几十兆，而导出的镜像经常有两百多兆。所以后来我们干脆把 `docker build` 这一步挪到了 ECS 上。

这么改完还有个意外。以前在 GitHub 上跑得好好的 `apk add`，到了 ECS 上，光装个包就能花掉十几分钟。把 Dockerfile 里的软件源也换成国内的镜像源，这一步才快了下来。

翻了一下那段时间成功的部署记录，单看工作流里的 Transfer 这一步，大致是这个样子。

| 传的东西 | 怎么传 | 花了多久 |
| --- | --- | --- |
| 完整镜像 | SSH 直传 | 十多次的中位数约 6 分钟，慢的要 1～2.5 小时 |
| 完整镜像 | OSS 中转 | 只跑了几次，通常十几分钟，也有二十多分钟的 |
| 构建上下文 | OSS 加速上传 | 改完以后这几次都在 1 分钟左右 |

最后一行还要加上 ECS 构建镜像的一两分钟。这里既换了传输方式，又改了传的内容，样本也不多，拿两个小时除以一分钟来算传输加速的效果，显然不合适。对我来说，发版的时候基本上知道再等几分钟就好了，这个变化更有用。

顺便要检查一下传过去的上下文。以前 Runner 里已经编译好的二进制，如果在新流程里既没打进压缩包，ECS 上的 Dockerfile 也没负责生成它，上传倒是快了，等容器启动才会发现少了文件。

以后还可以把 Runner 放到离 ECS 近一点的地方，或者直接用国内的镜像仓库。哪种更快得另外测，尤其是镜像分层以后能复用多少，跟每次 `docker save` 整包传不是一个算法。所以我还是把 Transfer 和 build 分开记。

现在工作流里还留着一个选项，可以手动切回去传完整镜像。比如测试环境验证过的镜像要原样用到另一个环境，那就得把它留下来。用同一份 Dockerfile 在两台机器上各构建一次，得到的未必是同一个镜像。
