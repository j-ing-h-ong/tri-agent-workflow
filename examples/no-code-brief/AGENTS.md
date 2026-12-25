# 周报方式简报 · 协作入口

无代码项目，Standard 档，按[非 Git 草稿流程](../../.agents/skills/tri-agent-workflow/references/edge-cases.md#隔离双轨中的非-git-草稿)执行。阶段 d1 仅授权用复测数据修订内部简报。当前 r2-fixed 已通过独立复核，待创建者验收。禁止外发或直接改变汇报制度。

## 版本与隔离

- 现行版本 v1。冻结[首轮简报](baseline/v1-snapshot/brief.md)和[调查记录](baseline/v1-snapshot/sources.md)，后者是票数和门槛的唯一依据。若快照发生影响任务的变化，停工并请规划者重发新版任务单。
- 规划者在项目外指定 `<workspace_tmp>`。任务与报告中的 `baseline/` 相对项目根目录，`tasks/`、`logs/`、`drafts/` 相对该临时目录。仓内同名目录只作教学。
- 以草稿目录名标识版本。保留 r1-draft，另存 r2-fixed。创建者明确批准后，规划者才能将受检稿提升为 v2，保留 v1。

## 执行与复核

规划者派单、审交付并列出验收项。执行者开工即冻结任务单，按 `std` 只写获准草稿。核心结论变动触发一档复核，每轮另开独立会话，执行者按 `review` 原地只读，逐答[一档语义六问](../../.agents/skills/tri-agent-workflow/references/closeout.md#一档语义六问)，禁止自审代签。

核查顺序为大纲与格式、原始票数和分母、术语与来源编号、结论与门槛、建议与授权。硬错误注明文件、行号与原文，阻塞定稿。

两种剖面均按[交付要求](../../.agents/skills/tri-agent-workflow/references/dispatch.md#执行自证与交付)在外部写入并回读[六字段报告](../../.agents/skills/tri-agent-workflow/templates/report.template.yaml)，正式目录不可写时按[回退与归档规则](../../.agents/skills/tri-agent-workflow/references/edge-cases.md#报告回退与防覆盖归档)另存到系统临时目录。只回一行 `A2A_DONE <id> | <ok或blocked> | <报告绝对路径>`。落盘或校验最终失败时回 `A2A_DONE <id> | blocked | REPORT_WRITE_FAILED`。
