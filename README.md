# Tri-Agent Workflow（三方协作通用工作流）

**Human-gated AI collaboration governance protocol** for code and no-code projects.<br>
You approve the scope and accept the result. One AI plans, another works in isolation.<br>
Relay tasks between two windows or use subagents with independent contexts.<br>
The same rules apply to both. Start with the [Chinese guide](#中文指南) or [six rules](./docs/rules-snippets.md).<br>
Try the [code demo](./examples/minimal-end-to-end/README.md) or follow the [no-code brief](./examples/no-code-brief/README.md).

## 中文指南

让 AI 改一个文件，它却顺手改了范围外的文件。换个窗口就忘了约定，让它自己审自己，又总说没问题。这套协议用角色分工、独立复核和人工放行来解决这些问题。代码项目和无代码项目都能用。你定范围、做验收，规划者拆任务、核对结果，执行者在隔离区修改并自检。两个 AI 角色可以用同一个模型。

双窗口转发或独立上下文子代理决定谁来干活，这套协议决定凭什么放行。两种方式都推荐默认采用 A2A 参考实现，即任务单、单行 `A2A_EXEC` / `A2A_DONE` 和交付报告 `report.yaml`。

**你定范围 → 规划者冻结任务单 → 执行者隔离交付 → 独立会话只读复核 → 你验收放行**

| 你的需求 | 第一步 |
| --- | --- |
| 只想抄几条规则 | 从 [6 条实用规则](./docs/rules-snippets.md)中挑一条粘贴到项目入口。 |
| 一次性小任务（Lite） | 直接授权，例如“只改草稿第二段，压到 100 字以内，保留所有日期，给我前后对照。” |
| 持续迭代（默认 Standard） | 按下方步骤准备文件，把 [AI 领航提示词](#复制给规划者)发给规划者。 |

## Standard 冷启动

双窗口人工转发时先让两个客户端打开同一项目。双窗口、单客户端双独立会话或原生子代理均需确认双方能读写项目和项目外的共享工作区。规划者要能写任务单，执行者要能写隔离成果和报告。纯文本协作只需能读写文件的 AI 会话，无需 Node.js 或 Git。

最小安装保留以下相对位置，已有同名文件先比较再合并。

1. 整份复制 [core/](./core/) 到项目根目录，保留模板。
2. 在项目的 `.agents/skills/` 下复制三个完整目录，包括隐藏目录中的文件。分别是 [project-plan-router](./.agents/skills/project-plan-router/)、[a2a-task-dispatch](./.agents/skills/a2a-task-dispatch/) 和 [stage-closeout-and-ssot-gate](./.agents/skills/stage-closeout-and-ssot-gate/)。
3. 把下面这段发给规划者，让它用 [入口模板](./core/templates/AGENTS.template.md) 生成根目录唯一的 `AGENTS.md`。仓库自己的根入口仅供维护本仓使用。

### 复制给规划者

```text
请当我的规划者。先只读扫描项目目录、已有 AGENTS.md、core/ 和三个技能目录。
用日常语言一次问完最多四个问题，只问还不知道的事，不要求我懂协作术语。
了解我要交付什么、这次能改什么、怎样算做好，以及规划者和执行者都能打开哪个项目外文件夹。
根据项目情况推荐一种做法，一次性小任务用 Lite，长期项目默认 Standard，并解释理由。
一次性小任务只需给出可确认的一句话。长期项目先展示入口草案和已有规则的差异，
等我确认后再按 core/templates/AGENTS.template.md 创建或合并根目录 AGENTS.md。
保留原有约定，未经明确确认不得覆盖。请核对共享文件能否打开，人工双窗口时让我在另一窗口核对，原生子代理时确认独立上下文可访问同一目录。
确认目标、授权和访问条件后，写好第一张任务单。人工双窗口时给我可直接转发的单行指令并告诉我发给谁，原生子代理时按客户端规则转交单行任务单。
告诉我回来后要试什么、看到什么结果才算通过。不要替我批准合入。
```

## 两个窗口各发什么

以下是 Standard 人工双窗口转发的一次交接（原生子代理同样复用同一份任务单与报告，由客户端在独立上下文中转交）。示例中的 `<workspace_tmp>` 代表项目外共享目录，实际指令由 AI 填好绝对路径。示例仓里的任务单使用演示提交号，实操需锁定真实版本。

**窗口一 · 你发给规划者**

> 同意增加导出预览。只改 cli.mjs 和 cli.test.mjs，预览按顺序列出笔记，不创建输出目录，正常导出仍拒绝覆盖。请派单。

**规划者写好任务单后回复**（模型仅作示例）

> 预览任务已拆好，建议用 GPT-6.2 中等强度新开执行会话，方便单独核对文件变化。把下一行发过去，再把回执原样发回来。

```text
A2A_EXEC <workspace_tmp>/tasks/s1-01.yaml
```

**窗口二 · 只粘贴上面一行**。执行者读取任务、隔离修改并验证，写好报告并回读六个字段后，成功时只回复一行。

```text
A2A_DONE s1-01 | ok | <workspace_tmp>/logs/s1-01/report.yaml
```

**回到窗口一，原样粘贴回执**。规划者核对任务编号、版本、改动范围和测试证据，再给你验收步骤。试着对一个不存在的输出目录运行预览，确认清单顺序正确、目录仍不存在。`ok` 表示执行者完成自检，合入前还需验收和规定的独立复核。

## 两个案例

| 示例 | 试着检查 |
| --- | --- |
| [代码 · 笔记导出预览](./examples/minimal-end-to-end/README.md) | 预览能否列出文件而不写盘？用 Node.js 20+ 和 Git 在仓库根目录运行 `node examples/minimal-end-to-end/demo.mjs`，加 `--review` 练习独立复核。 |
| [无代码 · 8 票能改掉例会吗？](./examples/no-code-brief/README.md) | 只需阅读文本。复测仅得 8 票，门槛是 12 票。对照调查记录和简报，找出仍沿用旧结论的那一行。 |

## 文件打不开时

任务单不可读就停工。正式日志不可写时，执行者回退到项目外可共享的系统临时目录，回读后返回实际路径。
报告不可读或归档失败就暂停放行。所有位置写入或回读均失败时返回 `A2A_DONE s1-01 | blocked | REPORT_WRITE_FAILED`，详见[核心协议](./core/三方协作通用工作流.md) §2.2。

## 客户端兼容与验证范围

| 客户端 | 文件交接 | 写入护栏 |
| --- | --- | --- |
| Antigravity | 已实测写入共享任务单、读回另一会话临时报告并防覆盖归档（Windows） | 仅协议测试，需实测 workspace Hook |
| Codex | 已实测读取任务单及另一会话的临时报告 | 仅协议测试，需实测 PreToolUse |
| Claude Code | 未实测 | 未实测 |
| Cursor | 未实测 | 未实测 |

协议测试用模拟输入检查脚本输出，不能证明客户端会调用脚本或执行拦截。写入护栏只检查匹配的写入工具，无法覆盖全部 Shell 命令。Antigravity 的 workspace Hook 异常时可能放行（fail-open）。接入后在测试目录分别尝试一次允许写入和一次禁止写入，核对提示与实际文件。

[可选护栏](./guardrails/README.md)需要 Node.js 20+，Git 预检和跟踪文件扫描还需 Git。无需安装 npm 包。客观效果对照实验已排入后续阶段 3C，尚待授权，暂无效果数据，后续会补充。

## 维护与许可

- 实验版 v0.1.0（协议文档基准 v1.1）。
- 本仓根 `AGENTS.md` 和 `docs/baseline/` 中的演进准则供维护者使用。新项目请复制 [core/templates/AGENTS.template.md](./core/templates/AGENTS.template.md)，已有入口请先比较再合并。
- [变更记录](./CHANGELOG.md) · [贡献指南](./CONTRIBUTING.md) · [任务单与报告模板](./core/templates/)
- 原创内容采用 [MIT 许可](./LICENSE)。`.agents/skills/` 仅分发原创三件套。外部子技能仅作可选生态推荐，本仓不分发，详见[第三方声明](./THIRD_PARTY_NOTICES.md)。
