---
name: tri-agent-workflow
description: "Coordinate creator, planner and executor for code, no-code and mixed projects. Use for project initialization, planning and trade-offs, A2A_EXEC dispatch, A2A_DONE intake, acceptance, stage closeout, SSOT checks and independent read-only review before merge or release."
---

# 三方协作工作流

从想法到交付，用项目入口记录授权，用隔离产出和同版本证据完成验收与复核。

## 三方权责

- **创建者**定方向、批阶段、拍板重大取舍、人工验收、批准合入或发布，独享特批降档权。只需自然语言交流。
- **规划者**定规格、架构或大纲，维护唯一真相源（SSOT），派单、审交付、出验收清单，负责收口、获批后的合入发布与清理。不得包办重度执行。
- **执行者**只读预评估，按单隔离实施，自选实现、验证并交六字段报告，在独立会话只读终审。禁止推送、擅合主干或覆盖终稿。

## 五条红线

1. 未明确答复不算同意。开启阶段、重大定调、停旧单重发、验收、文档处置、合入与发布各须创建者明确确认。“继续”只续已授权范围，“验收通过”只认本次验收，“能合了吗”只是查询。
2. 不得代签。规划者定口径，执行者实施与独立复核。任一方暂不可用就保留待办，另一方不得自行豁免。
3. 禁止迎合。双方主动补漏，有异议须举证说明冲突、代价及替代路线，创建者最终拍板。
4. 只读预评估仅供决策，不能授权实施或顶替终审。
5. 换模型、强度或传输方式不改变权限。工作流持续精简，更新不自动覆盖既有项目协议。

## 按阶段加载

| 现在要做什么 | 读取 | 按需取用 |
| --- | --- | --- |
| 新项目、接入旧项目、选档 | [启动](references/init.md) | [项目入口](templates/AGENTS.template.md) |
| 探索方案、定规则、写规格或决策记录 | [规划](references/plan.md) | 项目声明的可选参考 |
| 派单、执行、修订、审交付、人工验收 | [派单与验收](references/dispatch.md) | [任务单](templates/task.template.yaml)、[报告](templates/report.template.yaml) |
| 定调变更、处置文档、合入或定稿前复核 | [收口与门禁](references/closeout.md) | 只读复核沿用派单接口 |
| 报告异常、微修、非 Git 草稿、续接、切窗与额度 | [边界情形](references/edge-cases.md) | [交接](templates/handoff.template.md) |

先看当前项目 `AGENTS.md` 的状态、权限与路径，再按角色和任务仅读取相关章节与必要模板。跨阶段再补读，遇冲突先停下核对授权，勿一次加载整套资料。
