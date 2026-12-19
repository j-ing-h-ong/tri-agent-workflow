# 规划者写入守卫

使用 Node.js 20 或更高版本。守卫读取一次 PreToolUse 事件，只检查路径，不写目标文件。仅挂载到规划者的文件写入工具。未匹配的工具、Shell 命令和检查之后的文件系统变化不在保护范围内。

## 接入

1. 从仓库根目录定位本附件。复制本目录的 `guard.config.example.json` 为 `guard.config.json`。在客户端进程环境中设置 `PROJECT_ROOT` 和 `WORKSPACE_TMP`，指向真实目录。示例只列了部分代码后缀，请按项目补齐。
2. 也可以从共享配置删除两个根路径字段，设置 `"localConfig": "../../.local/guard.local.json"`，在已忽略的私有 JSON 文件中填写这两个字段。显式 `--local-config` 优先于 `localConfig`，`--config` 优先于环境变量 `TRI_AGENT_GUARD_CONFIG`。命令行路径相对进程工作目录，配置内根路径相对各自 JSON 文件。所有字符串中的 `${ENV_VAR}` 在合并前展开，缺失即阻断。
3. Antigravity 将 `hooks.antigravity.example.json` 中的具名 `planner-write-guard` Hook 合并到项目的 `.agents/hooks.json`。命令工作目录为 `.agents/`，不是仓库根目录；示例中的脚本与配置路径均以 `../guardrails/` 开头，matcher 包含 `write_file` 和 `edit_file`，timeout 为 10。核对 matcher 与实际工具名称。workspace Hook 执行异常可能 fail-open（继续执行写入），挂载后必须按第 5 步实测。按 Path、path、TargetFile、filePath 顺序读取 toolCall.args。标准输出为单行 allow 或 force_ask 决定，退出码均为 0。
4. Codex 使用 `hooks.codex.example.json` 中的 PreToolUse 条目，核对实际工具名称并启用 Hook。Codex 示例按仓库根目录执行；若客户端会变更工作目录，请将对应示例中的脚本与配置参数改为本机带引号的绝对路径，仅保存在本地。对 tool_input 单路径或 patch、input 中的完整补丁逐项检查，含移动目标。全部通过时静默退出 0，失败时向 stderr 写原因并退出 2。
5. 重载客户端，在临时项目分别尝试修改 docs 下的普通 Markdown 和 src 下的文件。确认前者通过，后者要求确认或阻断，再用于真实项目。

## 配置

| 字段 | 类型与规则 |
| --- | --- |
| repoRoot、workspaceTmp | 合并后必填的根目录字符串 |
| protectedExtensions | 必填数组，带点后缀，忽略大小写，也匹配同名隐藏文件 |
| protectedBasenames | 必填数组，完整文件名 |
| protectedRepoDirs | 必填数组，仓库相对子目录 |
| protectedExternalDirs | 绝对路径或工作区相对子目录数组，缺省为空 |
| extraProtectedRoots | 额外保护目录数组，缺省为空，与两个根目录字段均可由私有配置覆盖 |
| allowedRepoPatterns | 必填数组，使用 / 分隔。支持精确路径、.md 形式的后缀、段内 * 与独立的 ** 多级匹配 |
| allowedWorkspaceSubdirs | 工作区相对子目录数组，缺省为 handoffs、logs |
| frozenCheckDirs | 非空数组，缺省为 logs、worktrees、drafts |
| allowArtifactDir | 布尔值，缺省开启。仅信任客户端提供的 artifactDirectoryPath 内部文件 |
| localConfig | 可选私有 JSON 路径，私有文件仅能覆盖上述三个本机字段 |

事件相对路径基于 cwd，缺省使用 repoRoot。目标路径不接受上级目录段。保护规则和链接检查优先于放行规则。工作区 tasks 下的安全标识符加 .yaml 可直接写入，冻结检查目录中出现相同标识符后须改签 .v2.yaml 等新版本。其余未匹配路径均拦截。

## 最小自测

在仓库根目录执行，无需本机配置。

```sh
node --test guardrails/planner-write-guard/guard.test.mjs
```

测试使用临时目录和子进程。Windows 限制创建链接时，会只读核对已有硬链接和临时目录祖先的 junction，找不到真实样本则测试失败。
