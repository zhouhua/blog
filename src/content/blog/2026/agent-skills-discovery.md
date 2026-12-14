---
title: 像发布软件包一样发布 Agent Skills
description: 把 SKILL.md 发给别人很容易。加了一个脚本以后，安装命令、压缩包和校验值该怎么一起更新？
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

分享一个帮人整理 README 的 skill，最简单的办法是直接把 `SKILL.md` 发给你。你甚至可以把里面的内容复制到对话框里，看看改出来的 README 满不满意。

后来我给它加了个检查链接的脚本，顺手又把写作规范单独放在一个文件里。你照旧复制了 `SKILL.md`，里面有一句「运行 `scripts/check.py`」，可是你那里哪儿来的这个文件呢？

把整个目录放到 GitHub 上，告诉你仓库地址，问题也就解决了。还有一种做法更像平时装软件包，安装的时候连我的 GitHub 用户名都不用知道，给个域名就行了。

```bash
npx skills add https://skills.example.com
```

平时装一个 npm 包，我只告诉你包名，至于源代码在哪儿、仓库里还有哪些别的包、下载下来要把哪些文件放到哪儿，都是 npm 去管的。换成 skill，安装器也得知道这些事情。这里用的是 Vercel Labs 的 `skills` 命令，后面说的从域名安装，特指支持这种发现协议的客户端。

## 一个域名下有什么

以上面的域名为例（文中的地址都是举例），支持这种发现方式的安装器会到下面这个固定地址去取一份目录。

```text
https://skills.example.com/.well-known/agent-skills/index.json
```

这个固定路径沿用了 `.well-known` 的约定。`SKILL.md` 规定的是一项技能本身怎么写，发现索引则负责告诉安装器，这个地址下面有哪几项可以装。两者分开还有个好处，我在同一台服务器上可以发布来自不同仓库的技能，装的人不用记每一份源码的位置。

比如现在只有一个文件，按 [discovery 0.2.0](https://schemas.agentskills.io/discovery/0.2.0/schema.json) 的格式，目录可以这么写。

```json
{
    "$schema": "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    "skills": [
        {
            "name": "readme-guide",
            "description": "编写或改进项目 README，整理安装步骤与使用示例。",
            "type": "skill-md",
            "url": "https://skills.example.com/artifacts/readme-guide/SKILL.md",
            "digest": "sha256:<实际文件的64位十六进制摘要>"
        }
    ]
}
```

`name` 用来指定装哪一个，`description` 告诉人和 Agent 这个 skill 是干什么的。剩下三项跟安装有关，去哪里拿文件，拿回来的是个什么文件，以及怎么知道拿到的文件对不对。

于是我可以一直往这个域名下面加东西。你只想装其中一项，或者干脆全装上，用的还是同一个地址。这里要带上 `https://`，`owner/repo` 这种写法会被当作 Git 仓库来处理。

```bash
# 安装指定 Skill
npx skills add https://skills.example.com --skill readme-guide

# 安装目录中的全部 Skills
npx skills add https://skills.example.com --skill '*'
```

从域名根目录开始找，是为了让人不用记索引的具体位置。比如我把介绍文章写在 `/blog/readme-guide`，安装包放在 `/artifacts/readme-guide`，前面那条命令用的仍然是 `https://skills.example.com`。把文章地址传进去，有的安装器会从文章所在的路径往下找，就找不到放在根目录下的索引了。

这也是我觉得这个约定比较方便的地方。`.well-known` 下面只有一份很小的 JSON，其他文件在哪儿、目录怎么安排都可以自己定。比如一个仓库里同时维护十来个 skill，这次只准备公开其中两个，索引里就只列两个。发布目录里也只放这两个，不能把整个仓库复制过去，指望别人猜不到剩下的地址。

| 要交给别人的东西 | 索引里的写法 | 解压或复制到哪里 |
| --- | --- | --- |
| 一份独立的 `SKILL.md` | 一条 `skill-md` | 以 skill 命名的目录 |
| 需要脚本的 `SKILL.md` | 一条 `archive` | 同上 |
| 三个可以分别使用的 skill | 三条，各写各的类型 | 单独安装时各一个目录，整套解压时用它们的上一级 |

一个仓库里恰好只有两个文件，也不能光数文件个数来决定怎么发。比如另一个文件是写给人看的 README，`SKILL.md` 并不依赖它，这个 skill 仍然可以按单文件发布。反过来，脚本引用了上一级目录下的公共模板，光把当前目录打成包也不够。最好换到一个没有源代码的地方，顺着文件里的路径走一遍。

## 多了一层目录

现在把开头的脚本和写作规范加回来。索引里的 `type` 要改成 `archive`，`url` 指向打好的 `readme-guide.tar.gz`，解开以后是这个样子的。

```text
SKILL.md
scripts/check.py
references/style-guide.md
```

这里很容易习惯性地把 `readme-guide` 这个目录整个压缩一下。可安装器已经给它建了一个叫 `readme-guide` 的目录，再解进去，入口就变成 `readme-guide/readme-guide/SKILL.md` 了。所以打包时要先进去一层。下面用的是 GNU tar。

```bash
tar --sort=name \
    --owner=0 --group=0 --numeric-owner \
    --mtime='UTC 2020-01-01' \
    -C ./skills/readme-guide -cf - . \
    | gzip -n > readme-guide.tar.gz
```

反过来，假如我写了三个独立的 skill，想打个包给你一次解压到公共目录里，倒是要把每一层目录都保留下来，否则三个 `SKILL.md` 就重名了。

```text
readme-guide/SKILL.md
code-review/SKILL.md
test-design/SKILL.md
```

在索引里，这三个仍然各有一条记录。有人只想装个写 README 的工具，没必要把代码审查和测试设计也装上。

有时候下载页还会单独提供一个 ZIP。我觉得给人下载的 ZIP 套一层目录倒挺好，否则解开以后，下载目录里平白多出来一个 `scripts`，也不知道是谁的。可这个 ZIP 就不能原封不动地拿给安装器用了。

## 明明没改，怎么校验不过

再来看刚才略过的 `digest`。它是安装包的 SHA-256，前面加上 `sha256:`。只有一个文件就算那个文件的摘要，有好几个文件就算整个压缩包的摘要。

有个做法看起来很省事。源码本来就在 GitHub 上，单文件的 skill 直接把 `url` 指向 `main` 分支上的 raw 地址，以后改了一处错别字，别人就能装到最新的版本。

可是如果我只改了错别字，忘了更新索引，接下来所有按索引做校验的安装都会失败。哪怕一个字都没改，上午打了一次包算摘要，下午发布时又打了一次包，光是文件时间、顺序、权限或者 gzip 头里的信息变了，两次的摘要就可能不同。前面打包时特意写了那么多参数，就是为了减少这些差异。

最省心的办法倒很简单，打一次包，对这个包算摘要，把这个包传上去。源文件仍然放在 GitHub 上做版本管理，发布时可以把每一版放在自己域名下不同的地址，文件都传好了再更新索引。这样即使有人拿到的是缓存里的旧索引，也还有对应的旧文件可以下。单文件固定到某次提交也是同样的道理。

算摘要能检查的是下载的内容和索引是否一致。如果我把一个有问题的脚本打进包里，再认认真真算一遍摘要，它当然也能通过校验。

## 让构建脚本算

前面的 JSON 我特意把摘要空着了。拿着这个例子去改，最容易忘的就是改这串六十四位的数字。其实构建脚本都已经知道最终文件在哪儿了，把这几项一起生成更省事。

举个例子，假设发布目录叫 `public`，这一次的文件放到 `artifacts/20261112` 下面。下面用 Node.js 写了个简单的例子，第一项是已经带了脚本的 readme-guide，第二项只有一份 Markdown。

```js
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const origin = 'https://skills.example.com';
const root = 'public';
const release = 'artifacts/20261112';
const inputs = [
  {
    name: 'readme-guide',
    description: '整理 README 的安装和使用说明，并检查文中的链接。',
    type: 'archive',
    file: 'readme-guide.tar.gz',
  },
  {
    name: 'code-review',
    description: '按项目的约定审查一次代码改动。',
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
    url: new URL(relative, origin).href,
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

例子里把名字和介绍都写在了数组里，实际用时可以直接读各个 `SKILL.md` 文件头里的 `name` 和 `description`。要是仓库里两个不同目录下恰好都有个 `code-review`，构建时就该停下来，不然读者在命令行里只写了一个 `--skill code-review`，到底要装哪一个？

还有个好处，回过头来看某一次线上安装失败，顺着 URL 能找到那一次构建的文件。拿它跟现在工作目录里的那份比较一下，就知道是在发布之前已经漏了脚本，还是发布之后内容又有了变化。

## 试着装一遍

我会从发布出去的地址把索引和文件再取回来。比如检查单文件的版本，下面第二条命令的结果应该跟索引里去掉 `sha256:` 的那部分一致。macOS 上可以换成 `shasum -a 256`。

```bash
curl -fsSL \
    https://skills.example.com/.well-known/agent-skills/index.json
```

```bash
curl -fsSL \
    https://skills.example.com/artifacts/readme-guide/SKILL.md \
    | sha256sum
```

多文件的版本就下载索引里写的压缩包，对压缩包算一次，再看看里面有没有多套一层目录。

```bash
tar -tzf readme-guide.tar.gz
```

最后用域名装一次，`-a` 指定工具，`-g` 表示装到用户目录。

```bash
npx skills add https://skills.example.com \
    --skill readme-guide -a claude-code -g
```

再请 Agent 改一份 README。我会特意在里面放一个已经挪了位置的本地链接，看看它能不能找到那个脚本，把这个链接检查出来。只是问一句「你装了哪些 skill」，即便名字都能答对，也试不出这个问题。

为什么要强调用域名？因为同一份 skill 还有别的安装方式。比如从 GitHub 仓库直接装，或者在仓库的 `.claude-plugin/marketplace.json` 里配好了插件市场，从 Claude 装。

```bash
gh skill install example-org/agent-skills readme-guide
```

```bash
claude plugin marketplace add example-org/agent-skills
claude plugin install readme-guide@example-marketplace
```

上面 `@` 后面跟的是市场配置里的 `name`。这两种方式都可以绕过刚才那份索引。就算都装成功了，也证明不了域名下的压缩包能用。

还有一种情况，构建镜像的时候只想把文件放进指定的目录，不想再装一个安装器。单文件用 `curl` 就能做，下面还是用最开始的地址举例。

```bash
mkdir -p ~/.claude/skills/readme-guide

curl -fsSL \
    https://skills.example.com/artifacts/readme-guide/SKILL.md \
    -o ~/.claude/skills/readme-guide/SKILL.md
```

下载压缩包也一样方便，不过解压之前得自己比对摘要、检查目录，`curl` 本身不知道前面那个索引里写了什么。把一份依赖脚本的 skill 更新成单文件时，还要留意以前装的那些脚本会不会留在原处。测试全新安装和测试升级是两回事。

## 发第二版

第一版只有 Markdown，第二版多了一个脚本。这时候从域名安装的那条命令一个字都没变，反倒是检验前面那套安排的好机会。如果以前给人的是 `curl` 下载单文件的命令，人家再执行一次，很可能照样只得到一个文件。索引里改了 `type`，并不能替那些没读索引的命令补上脚本。

所以我会把这三种安装方式各试一次。

| 从哪里开始 | 去看什么 | 哪种错误容易被漏掉 |
| --- | --- | --- |
| 原来的域名安装命令 | 索引里 readme-guide 对应的新文件 | 把 archive 的摘要算成了 Markdown 的摘要 |
| 仓库里的安装命令 | 发布分支实际有哪些文件 | 脚本只在生成下载包的时候产生，Git 里没有 |
| 以前文档里的复制命令 | 下载页有没有跟着换命令 | 仍然只复制一份 Markdown |

还有个容易忽略的区别。拿到新包以后，安装器要是先把原来的目录删掉，里面用户自己放的文件怎么办？要是直接覆盖，已经废弃的模板又会留在目录里。不同安装工具对更新的处理不一定一样，我不会光凭发布成功就告诉别人可以放心覆盖。最好在一个临时目录里装一遍老版本，留一份目录清单，再按文档里的办法升级，跟干净目录里直接安装的结果比较一下。

比如新版本发布以后，有人说 README 改了，链接检查却没跑。我会先请他看一下实际安装目录里有没有 `scripts/check.py`。没有，沿着前面三种来源分别去查。有了，再看入口里写的路径跟实际位置是不是一回事，执行环境里有没有 Python，脚本单独跑能不能得到预期结果。至于 Agent 看了用户的要求以后根本没有选中这个 skill，得回去改名字和介绍，重新打十次包也不管用。

这跟发一个 npm 包还真有点像。一个包可以顺利下载、可以正常 import，跟调用它以后得到想要的结果，中间还隔着一次真正的使用。

## 到底有多少人装了

下载页上有 Claude Code、Cursor、Codex 几个选项，选完以后可以复制相应的安装命令。要看大家倾向用哪个工具，可以分别记一下点了哪个选项、复制了哪一条命令。如果既有文章页又有独立的下载页，还可以把从哪里点过来的一起记上。手工选中命令复制、直接复制 Markdown、下载压缩包和跳去 GitHub 看源码，也可以分开看。

有人点了复制，中途接了个电话，回头把这件事忘了。也有人直接把安装命令贴到团队的文档里，接下来十个人都是从文档里复制的，再也没来过我的网站。拿复制次数去算安装人数，两个方向都可能差得很远。

再看服务器日志。查询索引只说明有人来看有哪些东西可以装，同一个客户端接下来有没有去取具体的文件，可以分路径看一下。这里还得把普通爬虫、我们自己做的发布检查和安装器的请求分开。有重试，有缓存，也有人直接从 GitHub 装。即使把日志和前面网页上的操作放到一起，还是不宜给这个数起名叫「安装成功次数」。

## 把这件事也写成一个 skill

如果要把发布的事情也交给 Agent 做，可以把下面这段和仓库地址、发布域名一起给它。

> 逐个检查要发布的 SKILL.md 引用了哪些文件。单文件直接发布，有相对路径依赖的打成 tar.gz，保证解压后根目录能看到 SKILL.md。每个 skill 单独列在 /.well-known/agent-skills/index.json 里，用最终下载文件的 SHA-256 生成 digest。发布后按索引逐个下载，核对摘要和目录层级，再从域名安装 readme-guide，拿一份 README 试一下链接检查脚本。

如果不止要发一次，可以把更详细的版本留在仓库里。下面这段是给 Agent 看的，单独复制也能用，所以把文件格式、命令和验收方法都留在了里面。

````markdown
把指定仓库里的 Skills 发布到指定域名。先列出要发布的目录、目标 Agent、发布环境和可以验证的安装方式。没有收到上线授权时，只在本地构建和验证，分别说明哪些检查还要等上线以后做。不要重写 Skill 正文。

下文中的 <origin> 是带 https:// 的域名根地址。<skills-dir> 指目标工具实际读取的目录，测试时用空目录。先把命令里的占位符换成真实值。

### 发布前先核对来源

列出仓库里所有候选项，标出哪些可以公开，哪些只在项目内部用。只从待发布清单复制需要的文件。检查 SKILL.md 里引用的脚本、模板和相对链接有没有指到安装目录之外。把依赖的外部命令和版本写在安装说明里。对准备放进公共下载目录的内容，另外看一遍有没有私有配置、凭证和临时文件。

### 1. 在 Git 仓库里维护每一项技能

每项技能放成 `skills/<name>/SKILL.md`。如果同时提供下面两条安装路径，需要保留相应的源仓库：

- `gh skill install <owner>/<repo> <name>` 从仓库读取 `SKILL.md`。
- Claude 插件市场从带有根目录 `.claude-plugin/marketplace.json` 的仓库安装。清单里的 `name` 就是 `claude plugin install <skill>@<marketplace>` 里 `@` 后面的那一段。读清单，不要用仓库名去猜。

仓库也是审查、保留版本、继续改这份技能的地方。把它当代码对待。

### 2. 先判断每一项的形态

三种形态，后面每一层的处理都不一样。发布前先分类：

- 单文件：目录里只有 `SKILL.md`。安装就是复制一个文件，也短到可以直接贴进正在运行的 Agent。
- 多文件：`SKILL.md` 之外还有脚本、参考资料或模板。不能靠复制一个文件完成安装，必须打成归档。
- 套装：一个仓库同时发布多项技能。每一项单独发布、单独安装。套装是容器，不是一项技能，自己没有 `SKILL.md`。

形态判错是最常见的发布故障：把多文件技能当成单文件，安装会悄悄丢掉除 `SKILL.md` 以外的全部文件。

### 3. 从自己控制的域名提供文件，并对实际提供的字节计算摘要

这个项目约定从已审查的 Git 版本构建，在同一轮发布里生成安装文件、计算摘要、写索引。把提交号和产物的对应关系记在构建记录里。若源地址指向分支，先复制到发布目录，不能让分支上的下一次提交改变已发布的文件。

下载地址按版本区分。先上传文件，核对线上内容，再更新索引。保留旧索引和对应的文件，在缓存失效之前不要清理。在失败重试时复用同一份产物。

### 4. 做出你要提供下载的归档

按形态，在自己的域名上放一个稳定地址：

- 单文件：原样提供 `SKILL.md`，例如 `<origin>/agent-skills/<name>/SKILL.md`。
- 多文件：一份平铺的 `.tar.gz`。`SKILL.md` 和其余文件在归档根目录，不要再包一层目录。安装器会把归档解进该技能自己的目录。
- 套装：一份 `<bundle>-bundle.tar.gz`。各项技能以 `<name>/` 并列放在归档根目录，不再套一层套装目录。这样 `curl … | tar -xz -C <skills-dir>` 一次就能全部落下。
- 给人看的可选 ZIP：顶层包一层 `<name>/`，方便下载后阅读。它和平铺的安装归档分开，也不写进发现索引。指向它的条目解出来会深一层。

打包和计算摘要放在同一次里做。`.tar.gz` 里不只有文件内容：成员顺序、当时 umask 留下的权限、嵌入的修改时间、gzip 自己的时间戳，都会让同一份技能打两次包得到不同哈希。一起做，两者就不会不一致。如果两件事可能被拆开（一次构建发布索引、另一次上传归档；CDN 还在提供昨天的压缩包；或者有人要独立复现你的摘要），把这些不确定因素也钉死。GNU tar 的参数在 macOS 上用 `gtar`：

```bash
# 在临时发布目录的副本里规范化权限，保留所需脚本的可执行位
tar --sort=name --owner=0 --group=0 --numeric-owner \
    --mtime='UTC 2020-01-01' -C <skill-dir> -cf - . \
  | gzip -n > <name>.tar.gz
```

套装打包时切换到各个技能的上一级，只列出需要发布的成员目录。

发布出来的目录类似：

```text
.well-known/agent-skills/index.json
agent-skills/good-readme/SKILL.md
agent-skills/pdf-extract.tar.gz
agent-skills/testing-bundle.tar.gz
```

`good-readme` 是单文件，`type` 用 `skill-md`。`pdf-extract` 是多文件，`type` 用 `archive`。套装压缩包只是方便一次下载，不是索引里的一条。

### 5. 写发现索引

在域名根路径发布 `/.well-known/agent-skills/index.json`，响应类型为 `application/json`。这就是安装器要找的文件：`npx skills add <origin>` 会请求 `<origin>/.well-known/agent-skills/index.json`。传给它的地址必须是带协议的域名根，不能少，也不能多：

- 没有协议（`skills.example.com`、`owner/repo`）：安装器把它当成要克隆的 Git 仓库，而不是要读取索引的域名。
- 带了路径（`<origin>/agent-skills`）：安装器只在该路径下找索引，不会再回退到域名根上的那一份。

格式不是某一家安装器私有的。它指向 agentskills.io 的发现 schema：

```json
{
  "$schema": "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
  "skills": [
    {
      "name": "good-readme",
      "description": "Agent 用来判断该不该用这项技能的那一句「在这种时候用」。",
      "type": "skill-md",
      "url": "https://skills.example.com/agent-skills/good-readme/SKILL.md",
      "digest": "sha256:9f2b…"
    },
    {
      "name": "pdf-extract",
      "description": "多文件技能的那一句「在这种时候用」。",
      "type": "archive",
      "url": "https://skills.example.com/agent-skills/pdf-extract.tar.gz",
      "digest": "sha256:1c4a…"
    }
  ]
}
```

顶层只有两个键：`$schema` 和 `skills`。每项技能五个字段：

- `name`：安装器使用的标识。必须是合法的技能名（小写字母、数字、单个连字符），否则安装器会拒绝。整个索引里必须唯一：安装器按 `name` 索引，重名会盖掉前一条，而不是新增。构建时遇到重名就失败。
- `description`：Agent 用来判断相关性的那一句。从该技能自己的 front matter 复制。
- `type`：单文件用 `skill-md`（`url` 就是那份 `SKILL.md`）；多文件用 `archive`（`url` 是压缩包）。
- `url`：字节所在的地址。按第 3 步，放在你自己的域名上。
- `digest`：`url` 上那一份字节的 `sha256:`。校验是必须做的：符合规范的客户端必须重新计算下载内容的摘要，并且不得使用校验失败的内容。摘要错了不是降级安装，而是挡住安装。

套装只通过它的成员出现在索引里，每一项用自己的名字做一条普通条目，再加上第 4 步那份组合归档供下载。不要为套装整体建一条，也不要加 `version`、`origin`、`bundles`。

### 6. 给出不止一种安装命令

用户用的工具不一样，只留一条命令，不用这条命令的人就走了。`SKILL.md` 是跨 Agent 的，载荷相同，变的只是目标目录（`~/.claude/skills`、`~/.cursor/skills`、`~/.agents/skills`、`~/.copilot/skills`、`~/.gemini/skills`）。提供这几种：

- `npx skills`：读发现索引。`npx skills add <origin> --skill <name> -a <agent> -g`。去掉 `--skill` 是交互选择，`--skill '*'` 安装全部。
- `claude plugin`：Claude 的插件市场，也是套装最合适的路径，一次安装拿下整套。先 `claude plugin marketplace add <owner>/<repo>`，再 `claude plugin install <skill>@<marketplace>`。`@` 后面是该仓库 `.claude-plugin/marketplace.json` 里的 `name`，不一定等于仓库名。读它，不要假设。
- `gh skill`：从仓库安装一项技能。`gh skill install <owner>/<repo> <name>`。套装名不能这么装，因为它不对应某一个技能目录。
- `curl`：手工安装前先核对来源、摘要和归档内容。下面演示三种文件该放在哪里，解压到空的临时目录验证。

单文件：

```bash
curl -fsSL --create-dirs \
  <origin>/agent-skills/<name>/SKILL.md \
  -o <skills-dir>/<name>/SKILL.md
```

多文件：平铺压缩包解进该技能自己的目录。

```bash
mkdir -p <skills-dir>/<name>
tar -xzf <name>.tar.gz -C <skills-dir>/<name>
```

套装：每一项已经是一个目录，解进 Skills 的公共目录。

```bash
mkdir -p <skills-dir>
tar -xzf <bundle>-bundle.tar.gz -C <skills-dir>
```

`mkdir -p` 不能省。目标目录不存在时，`tar -C` 会因为无法进入该目录而失败。这几条直接下载本身不做发现索引里的摘要校验。

按谁会复制来配命令：要插件市场的人、写脚本的人、习惯从仓库安装的人、跟着步骤走只想要一条可复制命令的人，各留一条。

### 7. 给安装做统计（可选）

你看不到别人电脑上跑的那条 `curl`，但你能测量自己提供的部分：

- 展示安装命令的地方（文档页、落地页、README）：复制了哪条命令、哪个 Agent、哪种方式，以及 `SKILL.md` 全文复制和跳到源码仓库的点击。
- 服务器一侧：对 `/.well-known/agent-skills/index.json` 和每个技能 `url` 的请求，按 `User-Agent` 分类。先拆开这些类别再相信总数。打到一份固定路径文件上的「Agent」流量，也可能是通用爬虫，不是你关心的安装器。
- 按来源页面：同一组安装命令出现在不止一个页面时，给每条事件带上来源页面标识。否则你只知道哪项技能的命令被复制，不知道是哪个页面带来的。

### 8. 验收

- `curl -fsSLI <origin>/.well-known/agent-skills/index.json` 的 `content-type` 是 `application/json`。
- 对同一地址 `curl -fsSL`，得到有效 JSON，列出你打算发布的每一项，没有多出来的。
- 任选一条，`curl -fsSL <url> | sha256sum` 与公布的 `digest` 一致。摘要算的不是你实际提供的那份文件时，这一步会静静失败。
- `tar -tzf <name>.tar.gz` 在归档根目录列出 `SKILL.md`，而不是 `<name>/SKILL.md`。
- `npx skills add <origin> --skill <name>` 能装进目标 Agent 的 Skills 目录。再向 Agent 提一个这项技能该处理的任务，看它会不会加载。分别记录安装和触发的结果。

把结果按每一项技能分别写出来。列出源目录、实际下载地址、安装后的入口位置和验证结果。发现有文件缺失、摘要不一致或安装器不支持时，指出具体是哪一步，不要用另一种安装方式的成功来代替。
````

至于有多少人用过这个 skill，网站上复制安装命令的次数、服务器上下载文件的次数、真正装好并用它改过 README 的人数，应该是三个很不一样的数字。前两个我还可以埋点、查日志，最后一个光靠这个网站就不知道了。
