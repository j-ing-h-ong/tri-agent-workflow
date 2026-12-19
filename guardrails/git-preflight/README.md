# Git 基线预检与交付检查

需要 Node.js 20+ 和 Git。以下命令在项目根目录执行。相对路径均以调用目录为基准。可复制 [示例配置](preflight.config.example.json) 修改，或完全使用命令行。

```sh
node guardrails/git-preflight/cli.mjs preflight --task-id demo --base-commit HEAD --base-branch main --write-scope "src/**" --json
node guardrails/git-preflight/cli.mjs hygiene --config guardrails/git-preflight/preflight.config.example.json --base-commit main --write-scope "src/**"
node --test guardrails/git-preflight/git-preflight.test.mjs
```

预检先解析基线提交，确认它是本地基线分支的祖先，再比较两端文件。命中写入范围、保护规则或阶段文档即返回冲突。预检缺省只读。需要隔离目录时，在第一条命令后追加 `--workspace-tmp ../workspace_tmp --init-log-dir --create-worktree --work-branch task/demo`。新分支从指定基线提交起步。再次使用时追加 `--mode reuse`，检查同仓、干净、分支一致和基线祖先关系。

| 参数 | 使用方式 |
| --- | --- |
| `--repo-root`、`--config` | 仓库根目录（缺省当前目录）、可选 JSON 文件 |
| `--base-commit` | 预检必填，交付检查指定后比较该提交与 HEAD |
| `--write-scope` | 可重复。预检用于识别冲突，交付时作为允许范围，省略则跳过越界判定 |
| `--json` | 单行 JSON，缺省缩进显示。含 status、exitCode 和 conflicts 或 violations，错误含 error |
| `--task-id`、`--depends-on` | 预检必填任务 ID，可重复提供依赖 ID 用于校验及回显。仅限英文字母、数字、点、下划线、短横线，排除单点和双点 |
| `--base-branch`、`--protected`、`--stage-doc` | 预检本地分支（缺省 main）、可重复保护规则、阶段文档路径 |
| `--workspace-tmp`、`--init-log-dir` | 显式写入时须提供仓库外目录，后者创建其下 logs/任务ID |
| `--create-worktree`、`--work-branch`、`--mode` | 前两者一起使用，在 worktrees/任务ID 创建（create，缺省）或检查（reuse）工作树 |
| `--worktree`、`--forbidden` | 交付检查目标根目录（优先于 repo-root）、可重复禁入规则 |

配置键 repoRoot、workspaceTmp、baseBranch 为字符串，protectedPatterns、forbiddenPaths 为字符串数组。CLI 同名选项优先，重复项整体替换对应数组。规则相对仓库根，使用 / 分段。普通路径匹配自身及其子路径，* 和 ? 在段内匹配任意数量或一个字符，独立的 ** 跨零到多层。请给通配符加引号。

交付检查按 committed、staged、unstaged、untracked 列出越界和禁入项，另查未变的 tracked 禁入项。重命名两端分别检查。未追踪文件遵循 Git 忽略规则。暂存和未暂存内容分别运行 Git 空白及冲突标记检查。合规的未提交改动可通过，复用工作树另要求干净。

退出码 0 表示通过，1 表示参数、配置、基线关系或环境错误，2 表示基线冲突或交付违规。
