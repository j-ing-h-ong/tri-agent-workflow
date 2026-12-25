<div align="center">

# Tri-Agent Workflow（三方协作通用工作流）

### 一个 AI 规划，一个 AI 干活，你说了算。

**Human-gated AI collaboration governance protocol for code & no-code projects.**

纯文本 · 零依赖 · 与模型无关 · MIT

[快速开始](#quick-start) · [冷启动接入](#standard-setup) · [6 条规则](./docs/rules-snippets.md) · [代码示例](./examples/minimal-end-to-end/README.md) · [无代码示例](./examples/no-code-brief/README.md) · [协议总览](./core/三方协作通用工作流.md)

[![CI](https://github.com/j-ing-h-ong/tri-agent-workflow/actions/workflows/ci.yml/badge.svg)](https://github.com/j-ing-h-ong/tri-agent-workflow/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-v0.2.0--experimental-orange)
![protocol](https://img.shields.io/badge/protocol-v1.2-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![deps](https://img.shields.io/badge/npm%20deps-0-brightgreen)

</div>

---

<a id="quick-start"></a>

## 🚀 快速开始

**安装一次。** 将完整的 [tri-agent-workflow 目录](./.agents/skills/tri-agent-workflow/) 放入客户端的全局技能目录，或放在当前项目的 `.agents/skills/tri-agent-workflow/`。保留其中的 `SKILL.md`、`references/` 和 `templates/`。全局安装后，新项目无需再复制技能或 `core/`。

**打开项目，给规划者一句话。** 把下面的目标换成你想交付的东西。

> 请用 tri-agent-workflow 启动这个项目。我想做一个能预览导出结果的笔记工具，请先核对现有约定，和我确认第一阶段的范围与验收标准。

规划者会只读检查现场，建议用 Lite 或 Standard。长期项目确认后按[项目入口模板](./.agents/skills/tri-agent-workflow/templates/AGENTS.template.md)生成根目录 `AGENTS.md`。已有入口先看差异，只合并你确认的内容。

客户端无法自动发现技能时，使用[显式读取提示](#standard-setup)。只想试一试，可以先看[代码示例](./examples/minimal-end-to-end/README.md)或[无代码简报](./examples/no-code-brief/README.md)。

## 😩 你是不是也遇到过

> 让 AI 改**一个**文件，它顺手改了**五个**。
>
> 新开一个窗口，上一轮说好的约定**全忘了**。
>
> 让它检查自己的代码，它说：“看起来没问题！”

问题往往不在模型够不够聪明，而在**没人分工，也没人把关**。

## 💡 三方协作的解法

把一个“全能 AI”拆成**三个职责清楚的角色**，代码项目和无代码项目都能用：

| 角色 | 谁 | 负责 | 不能做 |
| --- | --- | --- | --- |
| 🧑 **创建者** | 你 | 定范围、做验收、决定放不放行 | 不用盯每一行改动 |
| 🧭 **规划者** | AI 会话 A | 拆任务、派单、核对交付证据 | 不直接改业务文件 |
| 🔧 **执行者** | AI 会话 B | 在授权范围内隔离修改、自检、写报告 | 不越界，不自己批准合入 |

```text
你定范围 → 规划者派单 → 执行者开工冻结任务单并隔离交付 → 规划者核验 → 你验收 → 按门禁复核 → 你批准放行
```

两个 AI 角色**可以用同一个模型**。真正起作用的是上下文隔离和流程约束，不靠模型更贵。

双窗口人工转发或独立上下文子代理决定谁来干活，这套协议决定凭什么放行；两种方式都可使用 A2A 参考实现（任务单、单行 `A2A_EXEC` / `A2A_DONE` 与交付报告 `report.yaml`）。

## ✨ 核心亮点

- **📄 纯文本协议**：不绑定框架或平台，只要能读写文件的 AI 会话就能接入，纯文本协作无需 Node.js 或 Git。
- **🔁 两种协作模式，同一套规则**：在两个窗口之间手动转发，或用带独立上下文的原生子代理，任务单与报告格式完全一致。
- **📨 一行交接**：A2A 参考实现把任务派发和回执各压成一行，不用反复复制大段上下文。
- **🔍 独立只读复核**：拒绝“自己审自己”，复核会话只看不改，按验收与语义清单把关。
- **🛡️ 零依赖可选护栏**：规划者写入检查、Git 预检与文档一致性检查，只需 Node.js 20+（Git 预检与跟踪扫描需 Git），不装任何 npm 包。
- **🧩 一个技能入口**。从[技能索引](./.agents/skills/tri-agent-workflow/SKILL.md)按需读取启动、规划、派单、验收和收口规则。
- **🪶 Lite / Standard 两档**：一次性小任务一句话搞定，长期迭代项目走完整闭环。

## 📨 一次交接长什么样

以下是 Standard 人工双窗口转发的一次交接（原生子代理同样复用同一份任务单与报告，由客户端在独立上下文中转交）。示例中的 `<workspace_tmp>` 代表项目外共享目录，实操由 AI 填好绝对路径。

**窗口一 · 你对规划者说：**

> 同意增加导出预览。只改 `cli.mjs` 和 `cli.test.mjs`，预览按顺序列出笔记且不创建输出目录，正常导出仍拒绝覆盖。请派单。

**规划者写好任务单后，给你一行指令（模型建议仅作示例）：**

```text
A2A_EXEC <workspace_tmp>/tasks/s1-01.yaml
```

**窗口二 · 只粘贴上面一行给执行者。** 它在隔离区完成修改、自检并写好报告回读后，成功时只回一行：

```text
A2A_DONE s1-01 | ok | <workspace_tmp>/logs/s1-01/report.yaml
```

**回到窗口一，原样粘贴回执。** 规划者核对任务编号、版本、改动范围和测试证据，再告诉你**该试什么、看到什么才算通过**，最后由你放行。

> `ok` 只表示执行者完成了自检，合入前仍需独立复核与你的验收。

## 按需试用

| 你想要…… | 第一步 |
| --- | --- |
| 只想抄几条规则 | 从 [6 条实用规则](./docs/rules-snippets.md)挑 1–2 条粘贴到项目的 `AGENTS.md` |
| 一次性小任务（Lite） | 直接一句话授权，例如：“只改草稿第二段，压到 100 字以内，保留所有日期，给我前后对照。” |
| 跑一遍代码案例 | 在仓库根目录运行 `node examples/minimal-end-to-end/demo.mjs`（加 `--review` 体验独立复核），见 [笔记导出预览](./examples/minimal-end-to-end/README.md) |
| 不写代码也想看闭环 | 阅读 [无代码示例：8 票能改掉例会吗？](./examples/no-code-brief/README.md)，对照找出口径冲突 |
| 长期项目正式接入 | 按[快速开始](#quick-start)启动，再按 [Standard 接入说明](#standard-setup) 核对共享目录 |
| 加一层写入与文档护栏 | 参阅 [零依赖可选护栏](./guardrails/README.md) |

<a id="standard-setup"></a>

## 🛠️ Standard 冷启动与纯文本接入

两个窗口或独立会话都要能读取同一项目、技能和基线。选一个项目外共享目录作为 `<workspace_tmp>`，确认执行者能读到规划者写的任务单，规划者也能读到执行者写的报告。原生子代理同样需要独立上下文和共享文件访问权限。

**客户端不支持自动发现时**，把下面的极简领航提示发给规划者。示例使用项目内安装路径。若全局安装或直接读取本仓文本，请换成双方能访问的实际技能目录，并让执行者显式读取同一份 [SKILL.md](./.agents/skills/tri-agent-workflow/SKILL.md)。

```text
请当我的规划者，先读 .agents/skills/tri-agent-workflow/SKILL.md 和其中指向的 references/init.md。
我想交付〈目标〉。先只读检查项目和已有约定，只问缺项，建议档位并与我确认范围和验收标准。
长期项目请先展示入口草案或差异，获准后再创建或合并 AGENTS.md，写明实际技能位置。
核对共享目录可读写，等我明确授权首阶段再派单，并告诉我如何转交和验收。
```

具体步骤见[启动与选档](./.agents/skills/tri-agent-workflow/references/init.md)。在项目内安装时，将模板里的全局挂载说明改为项目内技能路径。纯文本协作无需 Node.js 或 Git。

<details>
<summary><b>🔧 文件打不开或日志不可写时怎么办？</b></summary>

任务单不可读就停工。正式日志目录不可写时，执行者回退到项目外可共享的系统临时目录，回读确认后再返回实际路径；报告不可读或归档失败就暂停放行。所有位置写入或回读均失败时返回 `A2A_DONE s1-01 | blocked | REPORT_WRITE_FAILED`，完整细则见 [报告回退与防覆盖归档](./.agents/skills/tri-agent-workflow/references/edge-cases.md#报告回退与防覆盖归档)。

</details>

## 🎯 适合谁

- ✅ 用 AI 维护**长期代码项目**、在意改动边界与回归风险的开发者
- ✅ 用 AI 做**研究、写作、方案评审**等无代码交付、不想改乱基线的人
- ✅ 已经在用多窗口或子代理，但缺一套**统一验收与放行标准**的团队
- ⚠️ 只想随手生成个一次性小脚本？直接用 Lite 一句话授权即可，不必走重流程。

## 🧪 诚实的验证范围

我们更希望把“已经测过什么”和“还没测什么”说清楚，而不是夸大效果：

| 项目 | 当前状态 |
| --- | --- |
| 零依赖测试 / 文档一致性 / 代码示例 | ✅ GitHub Actions 在 Ubuntu · Windows · macOS（Node.js 20）全部通过 |
| Antigravity 单入口技能与文件交接 | ✅ Windows 已实测单入口技能冷启动、写入共享任务单、读回另一会话临时报告并防覆盖归档 |
| Codex 文件交接 | ✅ 实测读取任务单及另一会话临时报告 |
| Claude Code | ⏳ 未实测，欢迎反馈 |
| Cursor | ⏳ 未实测，欢迎反馈 |
| 写入护栏的客户端拦截 | ⚠️ 仅协议测试，接入后请在测试目录分别实测一次允许写入与一次禁止写入 |
| 客观效果对照实验 | ⏳ 已排入后续阶段 3C，暂无效果数据，后续会补充 |

> 说明：协议测试用模拟输入检查脚本输出，不能证明客户端一定会调用脚本或执行拦截；写入护栏只检查匹配的写入工具，无法覆盖全部 Shell 命令；Antigravity 的 workspace Hook 异常时可能放行（fail-open）。

## 🤝 参与贡献与许可

- 当前为 **实验版 v0.2.0（协议文档基准 v1.2）**，特别欢迎在 Claude Code、Cursor 或其他客户端上实测后通过 [Issue](https://github.com/j-ing-h-ong/tri-agent-workflow/issues) 反馈，一起补全兼容性表。
- 本仓根 `AGENTS.md` 和 `docs/baseline/` 中的演进准则供维护者使用。新项目由规划者按[入口模板](./.agents/skills/tri-agent-workflow/templates/AGENTS.template.md)生成项目自己的约定。
- [变更记录](./CHANGELOG.md) · [贡献指南](./CONTRIBUTING.md) · [任务单与报告模板](./.agents/skills/tri-agent-workflow/templates/) · [第三方声明](./THIRD_PARTY_NOTICES.md)
- 原创内容采用 [MIT 许可](./LICENSE)。`.agents/skills/` 仅分发原创技能 `tri-agent-workflow`。外部技能可按需自行安装。

---

<div align="center">

**AI 负责干活，你负责说“行”。**

如果这套协议帮你少返工了一次，欢迎点个 ⭐

</div>
