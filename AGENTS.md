<!-- TRELLIS:START -->
# Trellis Instructions

These instructions are for AI assistants working in this project.

This project is managed by Trellis. The working knowledge you need lives under `.trellis/`:

- `.trellis/workflow.md` — development phases, when to create tasks, skill routing
- `.trellis/spec/` — package- and layer-scoped coding guidelines (read before writing code in a given layer)
- `.trellis/workspace/` — per-developer journals and session traces
- `.trellis/tasks/` — active and archived tasks (PRDs, research, jsonl context)

If a Trellis command is available on your platform (e.g. `/trellis:finish-work`, `/trellis:continue`), prefer it over manual steps. Not every platform exposes every command.

If you're using Codex or another agent-capable tool, additional project-scoped helpers may live in:
- `.agents/skills/` — reusable Trellis skills
- `.codex/agents/` — optional custom subagents

Managed by Trellis. Edits outside this block are preserved; edits inside may be overwritten by a future `trellis update`.

<!-- TRELLIS:END -->

# 在用页

`/uses` 的内容在 `src/data/uses/index.ts`。添加喜欢或正在用的东西之前，先读 `src/data/uses/AGENTS.md`，再决定放进已有分组、新建分组，还是放进子分类。不要预先发明分类，也不要在页面组件里写死分类。介绍文章、logo 和头图按 `.cursor/skills/add-uses-content/SKILL.md`。


# 浏览器中的 AI 实验室

`/projects/ai-lab` 的功能、模型、界面和测试在独立仓库 [browser-ai-lab](https://github.com/zhouhua/browser-ai-lab) 的 `src/core/` 维护。本地通常位于 `../browser-ai-lab`。博客只维护 Astro 入口、宿主适配、站点主题与项目链接。更新时按 `src/vendor/ai-lab/README.md` 同步经过验证的固定提交，保留语音样例和许可声明。不要直接编辑快照内的核心源码，也不要在路由目录另建一份 React 实现。
