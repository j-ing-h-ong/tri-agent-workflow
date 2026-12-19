# 轨道 B · 8 票能改掉例会吗？

用文本阅读器打开以下文件，按原文行号（含空行）对照即可。无需 Node.js、Git 或脚本。仓内 `tasks/`、`logs/`、`drafts/` 都是教学静态快照。实操按[项目入口](AGENTS.md)把这三个目录放在项目外的 `<workspace_tmp>`，报告路径占位符换成实际绝对路径。

1. **先算再看稿。** 规划者锁定[首轮简报](baseline/v1-snapshot/brief.md)与[调查记录](baseline/v1-snapshot/sources.md)。首轮 14/20 = 70%，复测 8/20 = 40%。试行书面周报需要至少 12 票。
2. **找出冲突。** 执行者按[撰写单](tasks/d1-01.yaml)另存[初稿](drafts/r1-draft/brief.md)。先读第 13、19 行，再回看第 5 行。[交付报告](logs/d1-01/report.yaml)只验证了正文，文首仍称 70% 达标。
3. **独立拦停。** 另开干净会话，按[首次复核单](tasks/review-blocked.yaml)只读核对，答完六问再看[拦停报告](logs/review-blocked/report.yaml)。预期回执为 `A2A_DONE review-blocked | blocked | <报告绝对路径>`。保留初稿，复核者不改稿。
4. **修正再审。** 规划者另派执行者复制初稿，仅修正第 5 行，得到[修正版](drafts/r2-fixed/brief.md)。再开独立会话按[复审单](tasks/review-ok.yaml)重查全文。[复审报告](logs/review-ok/report.yaml)六问通过，回执为 `A2A_DONE review-ok | ok | <报告绝对路径>`。此时仍未定稿。

## 人工验收与定稿

- [ ] 创建者并排打开调查记录与修正版，确认 S2 的 8 票对应 40%，低于 60%，第 5、13、19 行都支持保留例会，S1 仍可追溯。
- [ ] 创建者核对复审版本和空阻塞项，明确回复“批准 r2-fixed 作为内部简报 v2”。有异议则退回修订，重新复核。
- [ ] 规划者收到批准后，将受检原文复制到项目主目录作为 v2，逐行比对，更新版本索引，保留 v1 快照并归档报告和批准记录。
