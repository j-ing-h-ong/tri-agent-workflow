# 变更记录

## v0.2.0 · 单入口技能重构（实验版）

实验版 v0.2.0 收录协议文档基准 v1.2。

- 将原有三项技能整合为单入口 [tri-agent-workflow](./.agents/skills/tri-agent-workflow/SKILL.md)，精简 `core/` 总览，按需查阅操作细则。
- 将工作流收敛为 Lite 和 Standard 两档，提供极简 [AGENTS.md 模板](./.agents/skills/tri-agent-workflow/templates/AGENTS.template.md)。
- 统一四区名称为现行基线、远期规划、备选池和历史归档。
- 补齐 Standard 档主干零直提门禁，规划者维护受管文档也须走分支，合入前核对受检提交与创建者放行授权。

从 v0.1.0 升级时可按需采用新模板，既有运行中的项目无需强制迁移。

## v0.1.0 · 首个实验版

仓库发布版本号从 v0.1.0 实验性起步，收录核心协议基准 v1.1。

- [纯文本治理协议](./core/三方协作通用工作流.md)明确创建者授权与验收、规划者派单和执行者隔离交付的职责，支持双窗口与独立上下文子代理。
- [原创技能三件套](./.agents/skills/)覆盖方案路由、A2A 派单与阶段收口。
- [零依赖可选护栏](./guardrails/README.md)提供规划者写入检查、Git 预检与文档一致性检查。
- [笔记导出预览](./examples/minimal-end-to-end/README.md)和[无代码简报](./examples/no-code-brief/README.md)演示如何复核交付物。
- [6 条规则速抄清单](./docs/rules-snippets.md)可按需复制到项目入口。
