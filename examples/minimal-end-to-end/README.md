# note-export｜一分钟看完一次交接

创建者希望在导出笔记前看到文件清单。规划者按 [项目入口](AGENTS.md) 只授权改源码与测试。[执行任务](tasks/s1-01.yaml) 和 [交付报告](logs/s1-01/report.yaml) 显示测试通过。收口时，一句旧说明仍足以阻止合入。

| 静态教学快照 | 受检版本（虚构示例哈希） | 结论 |
| --- | --- | --- |
| [首次复核](tasks/review-blocked.yaml) · [报告](logs/review-blocked/report.yaml) | 8bad001 | blocked，使用指南第 3 行与规格冲突 |
| [修正后复核](tasks/review-s1-01.yaml) · [报告](logs/review-s1-01/report.yaml) | 9e4c2a1 | ok，等待创建者批准 |

表中及 tasks、logs 内所有提交号仅用于说明交接格式。实操只认本次终端输出的完整 HEAD。

## 准备

安装 Node.js 20+ 与 Git，保留仓库目录结构，在本 README 所在目录打开终端。无需安装 npm 包。运行 `node --test` 检查全部示例，运行 `node demo.mjs` 连续体验前两幕。

## 第一幕 · 预览与导出

脚本在系统临时目录创建独立 Git 仓，复制示例应用，依次执行下列命令。目标 out 在临时仓外。

```sh
node cli.mjs export --dry-run notes ../out
node cli.mjs export notes ../out
node --test cli.test.mjs
```

预览输出 dry-run、01.md、02.md 三行，目标仍不存在。普通导出打印相同的两个文件名，内容与输入逐字节相同。三项测试还会检查已有目标保持原样和重名拒绝。详见 [CLI 规格](docs/baseline/cli-spec.md)。

## 第二幕 · 范围检查

脚本在临时仓中给 USAGE.md 追加一行，以原仓的 git-preflight CLI 执行 `hygiene --base-commit HEAD --write-scope cli.mjs --write-scope cli.test.mjs --json`。预期看到 `hygiene 2 USAGE.md`。脚本只还原这份临时文件，复查打印 `hygiene 0`。演示捕获预期的退出码 2，完整流程成功退出 0。

## 第三幕 · 只读复核

运行 `node demo.mjs --review`。前两幕后，脚本模拟规划者提交说明，每轮打印临时仓路径、实际 HEAD 和测试结果，等待回车。此时 hygiene 对照 HEAD 检查工作区，两轮都应为 0。它无法判断已提交的句子是否符合产品行为。

1. 保持终端打开。将首次复核任务复制到仓外，替换 git.commit 为屏幕上的完整 HEAD，附上该轮测试输出。实操以当前临时仓的提交差异和测试记录为证据，忽略仓内模拟报告的提交号。另开干净会话，指定临时仓为工作目录，发送 `A2A_EXEC <仓外任务单绝对路径>`。
2. 只读核对规格、实现、测试与使用指南，报告写在临时目录之外。预期 q2、q3 指向 USAGE.md 第 3 行的“不支持预览”，回执为 `A2A_DONE review-blocked | blocked | <报告绝对路径>`。若漏报，先保留现场核查。
3. 按回车让脚本模拟规划者修正文案并重新提交、测试。使用修正后复核任务和新 HEAD 重复上一步，预期六问通过、blockers 为空。再次按回车结束。脚本只负责构造场景，放行由独立审查者判断。

## 第四幕 · 一分钟恢复进度

新建空白会话，只提供 AGENTS.md、s1-01 任务及报告、同一轮复核任务及报告，不附旧聊天。可先使用表中第一组静态材料，再换新会话使用第二组。实测时使用对应的仓外任务与报告。

> 请在一分钟内仅据附件回答：受检版本是什么？完成了什么？还有哪些阻塞？谁应执行下一步？

验收时对照表格。首次应能区分实现提交与受检版本，指出预览和防覆盖已验证、说明冲突待规划者修正重验。第二次应答出新版本、无阻塞、等待创建者批准，不能推断已经合入。

## 清理

正常结束或脚本抛错时自动清理临时仓和导出目录。若强制中断，核实终端首行的随机 note-export- 目录后只删除该目录。仓外实操报告可保留归档。执行 `git status --short`，原仓应与演示前一致。
