---
name: a2a-task-dispatch
description: "Operational checklist for tri-agent A2A task dispatch (Planner -> Executor), pre-merge/release read-only review dispatch, report.yaml intake, .v2 revisions, and creator manual acceptance checklists across both code (Git) and no-code (non-Git) projects."
---

# A2A Task Dispatch（规划者 → 执行者派单与验收流程）

> 标准布局为项目根目录下的 `.agents/skills/<技能名>/SKILL.md` 与 `core/`。位置变更时优先按根目录 `AGENTS.md` 声明的规范路径定位母版及其 `templates/`。

> 权威规范：[三方协作通用工作流.md](../../../core/三方协作通用工作流.md) §2 / §5 / §6 / §7 / §8 与模板目录 [core/templates/](../../../core/templates/)。本技能仅提供执行检查清单，冲突时以当前项目 `AGENTS.md` 与总母版为准。

## 1. 派单前检查

- 续接、漏项提醒与占位符即时实例化按母版 §2.3：先查证再提问，不要求创建者补填任务单；若当前项目模型映射、`<workspace_tmp>` 或验证命令仍为未实例化占位符，先一次性问清创建者并按隐私边界落盘写回，再输出精确派单与模型建议；重大技术或事实取舍先请执行者只读预评估。
- 确认工作区路径：从当前项目 `AGENTS.md`（或本地未入仓路径配置）读取 `<workspace_tmp>`；切勿在公开仓库中写死本机绝对路径。
- 确认任务归属执行者（除非同时满足母版 §5.3 极小修补例外：创建者明确确认 + 单文件极小改动 + 不改核心不变量 + 不撞在途 `write_scope` + 自检通过）。
- 锁定隔离基线（双轨二选一）：
  - **Git 项目**：获取精确 `base_commit` SHA 与 `base_branch`（多任务阶段用 `stage/<id>-<slug>`，单任务用 `main`）。
  - **非 Git 无代码项目**：锁定只读基线版本/快照路径（`workspace.baseline`）与隔离草稿区（`working_dir`）。
- 按 [task.template.yaml](../../../core/templates/task.template.yaml) 在 `<workspace_tmp>/tasks/<id>.yaml` 写入任务单：
  - `type: review` 必须配 `profile: review`（省略 `write_scope` 或隐式 `forbid: ["*"]`），命中一档重检时设 `verify.semantic_6q: true`。
  - 省略全部空字段、空数组和可推导默认路径（`log_dir` 及普通新建任务的 `worktree` / `working_dir`）；**例外**：原地只读终审显式写 `worktree: ""`（或 `working_dir: ""`），`.v2` 复用旧工作区（`mode: reuse`）必须显式写明原路径。
  - `refs` 按需精准投喂，不让执行者冷启动通读全仓；关联测试或配套核查一并纳入范围；复杂或非标准需求开工前可先要求执行者列出“模型自行猜测的隐含假设”对齐后再落盘。
  - **去偏见与防过度工程化原则**：Bug 排查、内容纠错与只读 `review` 任务只写客观现象、复现路径/定位锚点、不变量与验收标准，**禁止预设根因猜测**；不写“务必再查两遍/全力以赴”等空泛催促词，改写具体验收动作；执行者超出任务单做额外防御/重构前须过 Stop Ladder 四问（要求了吗？结果需要吗？有证据吗？没它验收会失败吗？）。
- 派单前模型建议按母版 §8.2 在简短进度说明中单独给出，绝不写入任务单 YAML；若复检额度不足，备好任务单与同版本隔离验证证据标为待执行，不得自行豁免或代签。
- **对话输出硬规则**：不在对话中贴任务单 YAML 正文；先给 1 句进度/目标 + 模型/强度/新会话建议，人工双窗口转发时附转发提示（原生子代理按客户端转交并保持独立上下文），紧接其后的正式触发行严格保持单行：
  ```text
  A2A_EXEC <workspace_tmp>/tasks/<id>.yaml
  ```

## 2. 冻结与变更（`.v2`）

- 执行者开工后原 `<id>.yaml` 立即冻结，严禁原地覆盖修改。仅母版 §5.5 允许的等价执行参数微调可在报告中留痕。
- 范围、基线、验收口径或硬约束变化时，由创建者通知执行者停旧单，规划者另建 `<id>.v2.yaml`：
  - 仅当 ① 原工作区干净、② 原基线仍兼容、③ 新增要求不推翻现有成果时使用 `mode: reuse`（并显式写明原工作区路径）；否则一律 `mode: create`。

## 3. 交付审查、合入与清理

- 收到唯一单行 `A2A_DONE <id> | <ok|blocked> | <report_path|REPORT_WRITE_FAILED>` 后：
  - 按母版 §2.2 核验任务与报告，临时回退报告防覆盖归档。遇 `REPORT_WRITE_FAILED`、不可读或归档失败，给出最小恢复方案，不得豁免验收或终审。
  - 仍**不向创建者转贴原始 6 字段正文**，用自然语言汇报结论、风险与待决策项。
- 核对基线与交付版本标识，再逐项校验：`test_result.exit == 0`、`blockers == []`、视觉/样张类任务核查 `render_or_manual`、`semantic_6q: true` 时核查 `behavior_diff` 中 `q1..q6` 全部 `ok` 且带证据锚点。
- **阶段内子任务**：规划者审 `report.yaml`、实际差异与验证结果后，合入阶段分支或整合进阶段集成稿，再安全清理子任务工作区（Git 用 `git worktree remove`，非 Git 清理 `drafts/<id>/`，均不自动删 `logs/<id>/`）；不为阶段内普通子任务重复开中间 `review`。
- **合入主干 / 正式定稿前**：按母版 §6.2 三档机械判定表（从高归档；规划者从严不降档，仅创建者拥有特批降档权）针对**最终未再变化的受检版本**签发唯一一次只读 `type: review`（一档配 `semantic_6q: true`，二档常规版，仅严格命中三档或获创建者特批降档可豁免）；终审通过并获创建者明确批准后原样合入/定稿发布。

## 4. 面向创建者的人工验收清单（母版 §7）

提请创建者人工验收时，清单必须精准、可直接按步骤照做：
1. 开头交代 4 项前提：受检分支/提交或交付物路径、运行/审阅方式、本次必验项 vs. 延后复验项、以及自动检查/结构化核查已覆盖范围。
2. 按真实体验流排序：代码项目按“入口 → 核心主流程 → 辅助交互 → 历史与异常边界”；无代码项目按“总览立意 → 关键章节论证 → 数据/引用核对 → 交付格式与外发边界”。
3. 每条采用统一结构：**验收项与依据**、**前置状态/审阅位置**、**精确操作/核对步骤**、**可明确判定的通过标准**、**反向/防回归检查（不应出现什么）**。
