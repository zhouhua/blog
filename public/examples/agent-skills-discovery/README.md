# 从一个站点发布两项 Agent Skills

[文章](https://zhouhua.site/2026/agent-skills-discovery)讨论什么时候值得为技能单独维护一个发布地址。本目录可以在本机验证完整的构建和安装过程，无需域名，也不会把示例发布到网上。

| 技能 | 构建输入 | 发布文件 |
| --- | --- | --- |
| code-review | [入口](./source/code-review/SKILL.md.in) | 单个 SKILL.md |
| readme-guide | [入口](./source/readme-guide/SKILL.md.in)、[脚本](./source/readme-guide/scripts/check.py)、[参考文档](./source/readme-guide/references/style-guide.md) | readme-guide.zip |

源文件用 `SKILL.md.in` 命名，构建时才生成 `SKILL.md`，避免把仓库里的测试样例当成要安装的技能。

## 运行

需要 Python 3.9+ 和带有 npx 的 Node.js，示例用 Node.js 24 及 skills 1.11.0 验证。已有仓库时直接进入 `public/examples/agent-skills-discovery`。

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/zhouhua/blog.git
cd blog
git sparse-checkout set public/examples/agent-skills-discovery
cd public/examples/agent-skills-discovery
```

只看构建结果可以运行下面两条命令。输出目录请选一个空目录，不要把脚本所在目录整个发布出去。

```bash
python3 build.py out
cat out/.well-known/agent-skills/index.json
```

[build.py](./build.py) 只打包列出的文件。它只处理这两份样例里简单的单行元数据。正式使用时请换成 YAML 解析器并校验字段、路径和依赖。示例文件都用普通文件权限，检查脚本通过 Python 调用。

完整验证另用临时目录，第一次运行 npx 会下载固定版本的安装工具。

```bash
npx --yes --package=skills@1.11.0 -- python3 -B verify.py
```

[verify.py](./verify.py) 在本机回环地址启动静态文件服务，为每次测试建立独立的工作目录和临时 HOME。它会断言安装的目录和实际请求过的文件，临时目录在测试结束时清理。不要带 Python 的 `-O` 选项，否则断言会被跳过。

| 选择 | 额外操作 | 预期结果 |
| --- | --- | --- |
| readme-guide | 安装后检查一条断链，再补齐目标文件 | 仅安装 readme-guide，第一次发现断链，第二次通过 |
| code-review | 无 | 仅安装 code-review |
| * | 无 | 两项都安装 |
| readme-guide | 打包后修改 ZIP，索引不变 | 摘要校验失败 |
| readme-guide | ZIP 外多包一层目录，重新计算摘要 | 找不到指定技能 |

后两项是故意制造的失败。脚本检查安装器的错误代码，五项符合预期时脚本返回 0。下载请求数量是该版本 CLI 的观测结果，换版本以后可能变化。

## 接入实际发布流程

- 只公开经过检查的技能及其运行依赖。在空目录逐项测试，确认入口文件能引用到相应脚本和资料。
- 把构建输出目录的内容部署到站点根目录，确认部署工具包含隐藏的 `.well-known`。先上传版本文件，再更新索引。已有缓存过期前，保留上一版文件。
- 从实际发布地址下载索引，逐项核对摘要和文件布局。安装来源要和给用户的命令一致。全新安装和从旧版本升级分开测试。
- 示例中的校验只能判断产物和索引是否一致。安装、运行外部技能前仍要确认来源，检查技能要执行的代码。
