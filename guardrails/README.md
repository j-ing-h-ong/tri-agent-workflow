# 可选硬护栏

按需选用任一附件。删除整个目录后，[协作内核](../core/) 和 [技能](../.agents/skills/) 仍可独立使用。脚本需要 Node.js 20 或更高版本，无需安装 npm 包。

| 使用时机 | 入口 | 用途 |
| --- | --- | --- |
| 规划者调用写工具前 | [写入护栏](./planner-write-guard/) | 按客户端协议检查写入范围，保护受限目录和冻结任务单 |
| 执行者开工与交付时 | [Git 预检](./git-preflight/) | 对比基线、检查冲突、准备隔离工作区并核对交付范围 |
| 文档更新后 | [文档一致性检查](./doc-ssot-check/) | 查找断链、草案混入和本机路径，可选检查 README |

## 快速验证

在仓库根目录运行以下命令。Git 预检和跟踪文件扫描需要 Git。

```sh
node --test guardrails/planner-write-guard/guard.test.mjs guardrails/git-preflight/git-preflight.test.mjs guardrails/doc-ssot-check/doc-ssot-check.test.mjs
node guardrails/doc-ssot-check/cli.mjs --config guardrails/doc-ssot-check/doc-ssot.config.example.json --json
```

## 客户端兼容与边界

各客户端实测与兼容状态以 [仓库首页客户端兼容与验证范围](../README.md#客户端兼容与验证范围) 为唯一出处。写入护栏仅检查匹配的写入工具，不覆盖全部 Shell 命令；Antigravity 的 workspace Hook 执行异常可能放行（fail-open），接入后须在测试目录实测一次放行与一次拦截。
