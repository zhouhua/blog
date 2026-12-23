# 浏览器 AI 实验室

独立源码来自 [browser-ai-lab](https://github.com/zhouhua/browser-ai-lab)。博客只提交 snapshot.json 所列的源码。core 保持上游原样，host 负责路径、语言和主题，Astro 入口负责原图和布局。安装、构建与部署不需要访问独立仓。模型仍在用户选择后由浏览器加载。

在博客根目录执行以下命令，使用已有的本地独立仓。校验需要 Python 3.11+ 和 Git。

```sh
python3 -B scripts/ai_lab_snapshot.py ../browser-ai-lab
python3 -B -m unittest discover -s scripts -p test_ai_lab_snapshot.py
```

更新时在独立干净分支审核上游完整提交和文件清单，仅选 src/core 下所需源码。按清单顺序运行 git archive --format=tar COMMIT -- FILES，记录未压缩 tar 的 SHA-256 与完整提交号。将旧 core 移到仓外备份，更新 snapshot.json，再执行上述命令。校验拒绝覆盖已有差异。同版只读，缺少 core 时校验后整体安装。审核依赖与锁文件，运行 pnpm lint、pnpm test 和 pnpm build，验证真实浏览器后将元数据、源码和必要适配作为一个提交。回退时整体撤销该提交。禁止在构建脚本里同步。

第三方声明位于 public/notices/ai-lab。shadcn 和 ONNX Runtime 三份声明与独立仓原件一致。dependencies.txt 取博客冻结安装的直接依赖实际版本和许可，省略独立版专用的 tw-animate-css。升级时复核版本、许可和快照内的声明摘要，核对模型来源与限制见独立仓 MODEL-SOURCES.md。
