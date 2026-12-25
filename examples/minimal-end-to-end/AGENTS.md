# note-export 协作入口

## 状态与授权

代码项目，Standard，母版 v1.2。阶段 s1-dry-run 已完成预览实现，正在合入前复核。版本以受检 Git HEAD 为准。静态教学快照按报告区分首次受阻与修正后通过。禁止推送、擅自合入和覆盖已有文件。

## 依据与路径

- 本目录是示例根。参数与行为以 [CLI 规格](docs/baseline/cli-spec.md) 为准。活跃说明为 [使用指南](USAGE.md)。
- Node.js 20+，运行 `node --test`。主干 main，阶段 stage/s1-dry-run，任务使用外部独立 worktree。
- 实操任务与报告放在仓外 ../note-export-scratch 下的 tasks/ 和 logs/，历史归档在 ../note-export-archive。仓内同名目录只存教学快照。
- 规划者先核对基线，行为变更更新规格，操作说明同步检查。可用 Git hygiene 核对范围。

## 角色与执行

创建者授权和验收。规划者派单、收口并在获批后合入。执行者按 A2A_EXEC 指定任务工作，std 仅改授权文件，验证通过后仅在任务分支本地提交。review 原地只读，不切分支、不提交，逐答六问。冲突即停。

两种剖面均写入并回读外部六字段 `report.yaml`。正式目录不可写时，按项目和任务在系统临时目录隔离保存，避免覆盖。只回一行 `A2A_DONE <id> | <ok或blocked> | <报告绝对路径>`。无法写入或校验失败时，只回 `A2A_DONE <id> | blocked | REPORT_WRITE_FAILED`。
