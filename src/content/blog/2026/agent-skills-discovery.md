---
title: 像发布软件包一样发布 Agent Skills
description: 什么时候可以直接从 Git 仓库安装技能，什么时候值得用自己的域名发布？用两项技能测试目录结构、版本更新和下载校验。
tags:
  - AI
  - skill
  - 发布
category: 技术
hero: ./agent-skills-discovery-parcel.jpg
heroCopyright: Photo by <a href="https://unsplash.com/@brandablebox?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Brandable Box</a> on <a href="https://unsplash.com/photos/shallow-focus-photo-of-brown-cardboard-box-8mCsyImZRGY?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-11-12 18:00:00
---

发布自己写的 Agent Skills，最省事的办法是直接给出 Git 仓库地址。用 [Vercel Labs 的 skills](https://github.com/vercel-labs/skills) 安装，给出仓库名和要装的 skill 就行了。

```bash
npx skills add owner/repo --skill readme-guide
```

还有一种我很喜欢的做法，给一个域名。技能的源码可以分散在不同的仓库里，哪些版本要发布、哪些脚本要一起交给用户，由这个网站的维护者决定。以后哪怕其中一项换了仓库，安装命令也不用改。

```bash
npx skills add https://skills.example.com --skill readme-guide
```

想把目录里的技能都装上，可以给 `--skill` 传一个星号。这里要加引号，否则 shell 可能先把它展开成当前目录下的文件名。

```bash
npx skills add https://skills.example.com --skill '*'
```

后一种做法跟发布软件包有点像。安装的人只需要知道从哪里找、要装哪一个。维护的人得多做几件事，决定这一版要发哪些文件，把文件打好包，发布以后还要能检查别人装到的是不是这一份。

## 什么时候值得单独发布

我会先看使用者跟源码之间是什么关系。

| 使用场景 | 我会怎么发 |
| --- | --- |
| 只在一个项目里用，修改代码时经常要一起改 skill | 跟项目代码放在一起，同一次提交就能看到两边的变化 |
| 团队共用，所有人都有仓库的读取权限 | 放在团队的 Git 仓库里，沿用已有的访问权限 |
| 公开维护，希望使用者也能改代码、提 PR | 直接提供仓库安装命令，另附使用说明 |
| 只发布选定的几项，或者安装文件需要从多个仓库构建 | 用自己的域名提供索引，单独发布构建好的文件 |

有个容易低估的成本。原来给同事一个私有仓库地址，谁能下载，Git 平台已经管了。换成一个公开的静态站点，哪怕索引里只列了两项，把整个仓库复制到站点目录里，其他文件也可能被直接访问。

所以我会把发布目录建在源码目录之外，从一个空目录开始，只往里面放准备公开的文件。至于一项 skill 应该带哪些文件，得看它运行时会用到什么。

## 哪些文件需要一起发布

[Agent Skills 的格式](https://agentskills.io/specification)规定，一项技能至少有一个 `SKILL.md`，还可以带上脚本、参考资料和其他资源。

拿一个整理 README 的 skill 来说，最初只有几条写作约定，发一份 Markdown 就够了。后来加了个检查相对链接的脚本，还把写作规范单独整理成一个文件。装到用户的机器上，应该能看到下面这个目录。

```text
readme-guide/
├── SKILL.md
├── scripts/check.py
└── references/style-guide.md
```

如果你直接把 `readme-guide` 目录压缩一下发给我，我解压以后正好得到上面的结构。可交给安装器，同一个压缩包就可能多出一层目录。因为安装器已经按技能名建好了 `readme-guide`，我要交给它的 ZIP 打开就应该能看到 `SKILL.md`。

反过来，仓库里有一个写给维护者看的 README，或者几张展示效果的截图，只要 skill 不引用它们，就没有必要一起发。文件有几个，跟运行时依赖几个文件，是两回事。

我觉得最简单的检查办法是，换到一个没有源码的目录里用一次。平时在自己的仓库里试，脚本引用了上一级目录里的模板，写错了相对路径，说不定都能找到。

<details>
<summary>如果一次打包好几项技能，目录该怎么放？</summary>

反过来，假如我写了三个独立的 skill，想打个包给你一次解压到公共目录里，倒是要把每一层目录都保留下来，否则三个 `SKILL.md` 就重名了。

```text
readme-guide/SKILL.md
code-review/SKILL.md
test-design/SKILL.md
```

所以我给安装器的索引里每一项单独打包。要一次安装多项，就让安装器根据索引逐个取。

</details>

## 给安装器一份索引

上面那条从域名安装的命令，省略了压缩包的文件名。安装器怎么知道该去哪里取？

我用 `skills@1.11.0` 做了个本地实验。这个版本的[发现逻辑](https://github.com/vercel-labs/skills/blob/5a6667828c196eb777dd1dc55189464b6f08a333/src/sources/wellknown.ts)支持在站点下面的固定位置查找索引。这次我把索引放在下面这个路径。

```text
/.well-known/agent-skills/index.json
```

我放了两项技能。`code-review` 只有一份说明，`readme-guide` 还带着前面提到的脚本和参考文档。下面是构建脚本实际生成的索引。

```json
{
  "$schema": "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
  "skills": [
    {
      "name": "code-review",
      "description": "审查代码改动，列出受影响的调用和缺少的测试。",
      "type": "skill-md",
      "url": "/artifacts/code-review/53ad3a99401891617aeb9fbe633dc3bee221e63bfc98385f5e16bb17eb1c5aba/SKILL.md",
      "digest": "sha256:53ad3a99401891617aeb9fbe633dc3bee221e63bfc98385f5e16bb17eb1c5aba"
    },
    {
      "name": "readme-guide",
      "description": "检查 README 中的相对链接，并按写作约定整理安装说明。",
      "type": "archive",
      "url": "/artifacts/readme-guide/3c3fda708a272c9fdf6cdb7d7824ba144c37ce3869eb9cf48f6c79f854ac863f/readme-guide.zip",
      "digest": "sha256:3c3fda708a272c9fdf6cdb7d7824ba144c37ce3869eb9cf48f6c79f854ac863f"
    }
  ]
}
```

`$schema` 用来标识索引格式。`name` 对应安装命令里的 `--skill`，`type` 决定下载后直接写成 `SKILL.md`，还是先解包。`url` 指向这一版的文件，`digest` 用来检查下载内容。

这里有两层约定。`SKILL.md` 告诉编程助手这项技能怎么用，`index.json` 告诉安装器这项技能怎么取。一个工具能读懂 `SKILL.md`，也未必支持从域名发现和安装。给别人写安装说明时，最好把用的是哪个安装器也写清楚。

## 发布新版本时怎样兼容旧索引

如果索引里的下载地址一直是 `/readme-guide.zip`，发第二版要替换两个文件，索引和 ZIP。先替换哪一个都有问题。

先上传新包，手里还拿着老索引的人，下载到新包以后校验不过。先换索引，拿到新索引的人可能还在下载老包。即使能在服务器上同时替换这两个文件，CDN 也可能分别缓存了不同时间的版本。

我的做法是把文件的 SHA-256 也放进下载地址里。新包上传到新地址，确认能下载了，再换索引。这样缓存了旧索引的人仍然能取到旧包。要回退时，也可以把索引指回原来的地址。前提是以前那份文件还留着。

```python
sha = hashlib.sha256(data).hexdigest()
url = f"/artifacts/{name}/{sha}/{filename}"
dest = output / url.lstrip("/")
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_bytes(data)
```

`data` 是最终要发出去的那份字节。单文件就读 `SKILL.md`，多文件就用打好的 ZIP。尤其别在算完摘要以后，到了发布那一步再打一次包。文件内容没改，光是压缩包里记录的时间变了，摘要就可能不同。

[构建脚本](https://github.com/zhouhua/blog/blob/main/public/examples/agent-skills-discovery/build.py)里还固定了文件顺序、时间和权限，方便重复构建时比较结果。示例脚本通过 `python3` 调用，所以文件用普通读取权限就够了。如果要直接执行随包分发的程序，还得检查安装以后有没有保留执行权限。

这里用摘要解决的是文件和索引能不能对上。发布者给一份有问题的脚本算出正确的摘要，它照样能通过校验。

<details>
<summary>用 tar.gz 和 Node.js 生成另一份发布目录</summary>

如果发布流程里已经在用 tar，也可以沿用它。下面这套命令从[示例目录](https://github.com/zhouhua/blog/tree/main/public/examples/agent-skills-discovery)里的 `source` 取文件，单独生成一份 `public`。在示例目录的临时副本里操作，先确认目标安装器支持 tar.gz。后面的五组安装测试用的都是前面的 ZIP。

这里用发布日期当目录名。同一天再发一版，记得换个新目录，并同步修改脚本里的 `release`，否则旧索引还是会指向被覆盖的文件。

```bash
set -eu
stage=$(mktemp -d)
release=public/artifacts/20261112
mkdir -p "$stage/scripts" "$stage/references" "$release/code-review"
cp source/code-review/SKILL.md.in "$release/code-review/SKILL.md"
cp source/readme-guide/SKILL.md.in "$stage/SKILL.md"
cp source/readme-guide/scripts/check.py "$stage/scripts/"
cp source/readme-guide/references/style-guide.md "$stage/references/"
COPYFILE_DISABLE=1 tar -czf "$release/readme-guide.tar.gz" -C "$stage" SKILL.md scripts references
```

在 macOS 上，`COPYFILE_DISABLE=1` 可以避免把 `._SKILL.md` 之类的元数据文件一起打进去。用 GNU tar 的话，可以把最后一条命令换成下面这段，固定排序、属主和时间，`gzip -n` 还会省去原文件名和时间戳。

```bash
set -o pipefail
tar --sort=name \
    --owner=0 --group=0 --numeric-owner \
    --mtime='UTC 2020-01-01' \
    -C "$stage" -cf - SKILL.md scripts references \
    | gzip -n > "$release/readme-guide.tar.gz"
```

接下来把这段保存成 `build.mjs`。它从刚才生成的两个文件计算摘要，再把下载地址和摘要一起写入索引。

```js
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'public';
const release = 'artifacts/20261112';
const inputs = [
  {
    name: 'readme-guide',
    description: '检查 README 中的相对链接，并按写作约定整理安装说明。',
    type: 'archive',
    file: 'readme-guide.tar.gz',
  },
  {
    name: 'code-review',
    description: '审查代码改动，列出受影响的调用和缺少的测试。',
    type: 'skill-md',
    file: 'code-review/SKILL.md',
  },
];

const names = new Set();
const skills = [];
for (const { name, description, type, file } of inputs) {
  if (names.has(name)) throw new Error('重复的 skill 名称 ' + name);
  names.add(name);
  const relative = release + '/' + file;
  const bytes = await readFile(join(root, relative));
  skills.push({
    name, description, type,
    url: '/' + relative,
    digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
  });
}

const dir = join(root, '.well-known/agent-skills');
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'index.json'), JSON.stringify({
  $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
  skills,
}, null, 2));
```

```bash
node build.mjs
cat public/.well-known/agent-skills/index.json
tar -tzf "$release/readme-guide.tar.gz"
```

把 `public` 的内容部署到站点根目录以后，用自己的域名取回索引，再按索引里的路径下载。下面用这次生成的路径举例。

```bash
site=https://skills.example.com
curl -fsSL "$site/.well-known/agent-skills/index.json"
curl -fsSL "$site/artifacts/20261112/readme-guide.tar.gz" -o readme-guide.tar.gz
shasum -a 256 readme-guide.tar.gz
tar -tzf readme-guide.tar.gz
```

核对索引中 `readme-guide` 的 `digest`，再看清单里有没有顶层的 `SKILL.md`。这两步各查一件事，下载的文件有没有变，打包时有没有多套一层目录。

</details>

## 用真实的安装命令验收

我在本机起了一个静态文件服务，每次换一个空目录，指定 Codex 作为安装目标，先后跑了下面几组测试。表里的结果只针对这次用的 CLI 版本。

| 安装时选了什么 | 发布目录做了什么改动 | 实际结果 |
| --- | --- | --- |
| `code-review` | 无 | 安装 1 个文件 |
| `readme-guide` | 无 | 安装入口、脚本和参考文档 |
| `'*'` | 无 | 两项都安装 |
| `readme-guide` | ZIP 里加一个文件，索引不动 | 摘要不匹配，安装失败 |
| `readme-guide` | ZIP 外面多包一层目录，重新算摘要 | 能读取索引，却找不到指定的技能 |

最后两种情况特别容易混淆。第一种安装器明确报了 `SKILLS_WELLKNOWN_DIGEST_MISMATCH`。第二种摘要完全正确，安装器解开以后在根目录找不到入口文件，最后报的是 `SKILLS_NO_MATCHING_SKILLS`。这时候盯着命令里的技能名看半天，也看不出哪里写错了。

装完以后，我还给 README 放了一条指向 `missing.md` 的本地链接，直接运行安装目录里的检查脚本。第一次能报告断链，补上目标文件以后再跑一次，检查通过。到这里能确认包里该有的文件都在，脚本能运行。至于编程助手收到一句「帮我整理 README」以后，会不会主动选中这个 skill，还要在实际使用的工具里试。

[示例目录](https://github.com/zhouhua/blog/tree/main/public/examples/agent-skills-discovery)里有两份技能源码、构建脚本和完整测试。进入目录后，分别执行下面两条命令。

```bash
python3 build.py out
npx --yes --package=skills@1.11.0 -- python3 -B verify.py
```

第一条命令把发布文件写到 `out`。实际部署时，记得检查托管平台有没有连同隐藏目录 `.well-known` 一起上传。第二条会在临时目录里重新构建，启动本地服务，执行上面五组测试，不需要准备自己的域名。

<details>
<summary>从域名安装和从仓库安装，分别能检查什么？</summary>

用自己的域名检查发布结果时，`-a` 指定安装目标，`-g` 表示安装到用户目录。只在临时项目里试的话，去掉 `-g` 就行了。

```bash
npx skills@1.11.0 add https://skills.example.com \
  --skill readme-guide -a claude-code -g
```

同一份源码也可以用 [GitHub CLI](https://cli.github.com/manual/gh_skill_install) 从仓库安装。假设仓库还提供了 [Claude Code 插件市场](https://code.claude.com/docs/en/discover-plugins)，就又多了一种装法。下面的 `example-marketplace` 对应市场配置里的 `name`。

```bash
gh skill install example-org/agent-skills readme-guide
```

```bash
claude plugin marketplace add example-org/agent-skills
claude plugin install readme-guide@example-marketplace
```

后两种安装方式都绕过了域名下的索引。仓库里有 `scripts/check.py`，打包时却忘了放进去，只有第一种装法能试出这个问题。

构建镜像时也可以直接下载单文件。比如取前面 tar.gz 方案中单独发布的 `code-review`，先把摘要跟索引核对，再把文件复制进镜像。

```bash
site=https://skills.example.com
mkdir -p code-review
curl -fsSL "$site/.well-known/agent-skills/index.json"
curl -fsSL "$site/artifacts/20261112/code-review/SKILL.md" -o code-review/SKILL.md
shasum -a 256 code-review/SKILL.md
```

哪天 `code-review` 也要带脚本，这条下载命令就得跟着改。索引里的 `type` 换成了 `archive`，只取一份 Markdown 的命令并不会自动改成下载压缩包。

</details>

## 下载次数能代表安装次数吗？

我把三次安装的结果跟本地文件服务器的访问日志对照了一下。两次只选一项安装，服务器上却都有两项技能的下载记录。

```text
选择 readme-guide    下载 code-review、readme-guide    安装 readme-guide
选择 code-review     下载 code-review、readme-guide    安装 code-review
选择全部             下载 code-review、readme-guide    安装两项
```

这三次在文件服务器上看到的下载清单是一样的。前面故意让摘要出错的那次，安装器还多取了一次 ZIP，最后什么也没装上。

如果我给每项技能做个下载排行榜，这三次测试里，两项技能都会记上三次下载，实际上它们各自只装了两次。至于装好以后有没有用，单靠文件服务器就更无从得知了。

我会把这些请求记录留给发布检查用。有人说装完没有脚本，先查他拿到了哪一版索引、对应的包还能不能下载，再对照包里和安装目录里的文件。单独维护发布地址，除了能让别人一直用同一条命令，还有个好处，出了问题能找回当时交到他手里的那份文件。
