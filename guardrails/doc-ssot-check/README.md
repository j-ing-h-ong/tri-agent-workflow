# 文档一致性检查

在项目根目录使用 Node.js 20 或更高版本运行。工具只读取文件，不修复文档。移植时先复制并调整[示例配置](./doc-ssot.config.example.json)。

```sh
node guardrails/doc-ssot-check/cli.mjs --config guardrails/doc-ssot-check/doc-ssot.config.example.json --json
node --test guardrails/doc-ssot-check/doc-ssot-check.test.mjs
```

省略 `--json` 可查看文本。退出码 0 表示通过，1 表示参数、配置或环境错误，2 表示发现违规。JSON 包含 `exit` 和 `counts`、`issues`，运行错误时返回 `exit` 和 `error`。问题按文件和行号定位。链接计数按目标，其他计数按文件。

## 配置范围

路径相对运行目录，建议使用正斜杠。数组覆盖内置值。前三项开关初始为 true。

- `links` 检查 `scanDirs` 和 `scanFiles` 中的 Markdown，至少指定一处扫描目标。`ignoreDirs` 在 .git、.local、node_modules 之外增加跳过的目录。`ignoreLinkFiles` 仅排除指定文件的链接。检查常见单行链接、图片和引用定义，跳过围栏和行内代码。目标相对源文件定位，忽略片段，不校验锚点内容或联网。
- `baseline` 需指定 `activeBaselineDirs`。按 `draftFilenameKeywords` 检查文件名中的草案或 draft，按 `unopenedStageMarkers` 检查前 `headerScanLines` 行（初始 30）及后续标题和状态行。`allowMarkersInFiles` 仅豁免指定文件的标记，文件名仍检查。
- `paths` 的 `scope` 可选 scan-paths（扫描目标内文本）或 git-tracked（需 Git，按索引清单读取工作区文本）。`patterns` 为不区分大小写的正则数组，内置 Windows、macOS 和 Linux 用户目录模式。`allowPatterns` 逐个匹配命中片段，`ignoreFiles` 按文件排除，`skipCodeBlocks` 初始为 true，仅跳过 Markdown 围栏。
- `readmeGuard.enabled` 初始为 false。启用后对 `readmePath` 的二级标题查找 `forbiddenHeadingKeywords`，对全文逐行匹配 `forbiddenBodyPatterns` 正则。

## 本仓示例的例外

示例配置检查全部扫描目标的链接，路径扫描覆盖全部跟踪文本。阶段 2 规格正文举例说明未立项风险，配置按文件豁免该标记，并允许路径规则中的正则示例。移植时请重新核对这些例外。
