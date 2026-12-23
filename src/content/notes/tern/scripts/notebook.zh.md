---
title: "Notebook 块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/notebook"
published: true
---

`notebook` 命令打开和编辑 Jupyter notebook，用真实内核运行其单元格，并驱动搜索、补全和 notebook 表单。可以用它们来演练 notebook 编辑，或捕捉真实的执行结果。它们仅在桌面构建上可用，iOS 或 Web 上不可用。

## 打开与选择

| 命令 | 作用 |
| --- | --- |
| `notebook fixture <name>` | 将 `<name>.ipynb` 从 notebook fixture 复制到临时文件夹并打开在获得焦点的面板旁边。 |
| `notebook new` | 在一个全新的临时文件夹中创建一个 notebook。 |
| `notebook open <path>` | 按常规打开位置打开一个已有的 notebook。 |
| `notebook select <n>` | 只选中单元格 `<n>` 并进入命令模式。 |
| `notebook edit` | 在活动单元格上进入编辑模式。 |
| `notebook command` | 回到命令模式。 |
| `notebook type <text>` | 在被编辑单元格的光标处插入文本；`\n` 成为换行。 |

单元格编号从零开始。选择超出范围的单元格会失败并给出 notebook 的单元格数。除非正在编辑某个单元格，否则输入失败。除打开命令和 `wait` 外，命令都要求有获得焦点的 notebook 块；否则以 `no notebook block has focus` 失败。

fixture 来自 `app/tern/goldens/fixtures/notebook`。fixture 是重新复制的，且移除临时检查点；编辑它不会更改已提交的 fixture。fixture 缺失和文件系统错误使命令失败。`new` 会重建其进程专属的临时目录，因此它不是保留先前工作的方式。

打开命令等待 notebook 工作安定，然后允许 300 毫秒的应用时间用于绘制。检查 `tern ctl state` → `notebook_blocks[]` 中的 `path`、`phase`、`focused`、`mode`、`active`、`selected` 和 `editing`。加载失败出现在 `phase` 中；安定本身并不断言加载成功。notebook 未加载时选择失败。

## 编辑单元格

| 命令 | 作用 |
| --- | --- |
| `notebook insert above\|below [code\|markdown\|raw]` | 在选区上方或下方插入一个单元格；默认类型为 `code`。 |
| `notebook kind code\|markdown\|raw` | 更改被选中单元格的类型。 |
| `notebook delete` | 删除被选中的单元格。 |
| `notebook undo` | 撤销一次 notebook 编辑。 |
| `notebook redo` | 重做一次已撤销的 notebook 编辑。 |
| `notebook move up\|down` | 将被选中的单元格上移或下移。 |
| `notebook merge` | 合并被选中的单元格；只选中一个时，将活动单元格与下一个单元格合并。 |
| `notebook split` | 在被编辑单元格的光标处或选区边界拆分；继续编辑最后一部分。 |
| `notebook collapse input\|output` | 切换被选中单元格的输入或输出可见性。 |
| `notebook clear [all]` | 清除被选中单元格的输出；带 `all` 则清除每个单元格的输出。 |
| `notebook save` | 保存 notebook。 |

`split` 在编辑模式之外不产生任何效果。没有后续单元格的合并也不产生任何效果。这些编辑命令安定 300 毫秒的应用时间；它们不等待内核执行完成。

检查 `notebook_blocks[].dirty`、`can_undo`、`can_redo` 和 `cells`。每个单元格报告其 `index`、`kind`、`source`（前 80 个字符）、`lines`、`edited`、`outputs`、`input_hidden` 和 `output_hidden`。保存通过 `dirty` 反映。

## 执行与内核

| 命令 | 作用 |
| --- | --- |
| `notebook run [all\|<n>]` | 默认运行被选中的单元格，`all` 运行所有单元格，或运行单元格 `<n>`。 |
| `notebook interrupt` | 中断内核。 |
| `notebook restart` | 不带确认提示地重启内核。 |
| `notebook wait` | 等待每个 notebook 的加载、执行、内核启动和待处理表单工作安定。 |

执行使用真实内核及其安装的环境，而不是预设输出。单元格不存在时 `run <n>` 失败。`run`、`interrupt` 和 `restart` 在派发后只允许 300 毫秒的应用时间；在断言结果或拍摄完成输出截图之前，先跟 `notebook wait`。

`wait` 不要求 notebook 焦点。打开命令使用同一个等待：它覆盖所有 notebook 块，而不仅是获得焦点的那个，并在 20 秒实时时间后放弃。它不要求内核已启动，也不等待补全、工具提示或帮助请求；它们由自己的命令等待。

状态暴露 `notebook_blocks[].python` 和 `kernel`，以及每个单元格的 `state`（`idle`、`queued` 或 `running`）、`count`、`prompt`、`outputs` 和 `took_ms`。命令安定并不是对被执行代码成功的断言；请检查输出。

## 查找与替换

| 命令 | 作用 |
| --- | --- |
| `notebook find <text> [replace <text>]` | 打开 notebook 搜索，可选设置其替换文本。 |
| `notebook find-next` | 移动到下一个匹配。 |
| `notebook find-previous` | 移动到上一个匹配。 |
| `notebook replace [all]` | 替换当前匹配；带 `all` 则替换所有匹配。 |
| `notebook find-close` | 关闭查找栏。 |
| `notebook find-option case\|word\|regex\|outputs` | 切换区分大小写、全词匹配、正则表达式或搜索输出。 |

搜索和替换文本接受 `\n` 表示换行。各是一个词：含空格的文本要加引号（`notebook find "total population" replace count`）；`replace ""` 设置空替换。选项是切换而不是设置值。这些命令安定 300 毫秒的应用时间。

`notebook_blocks` 中没有专用的查找栏字段。请用可见的查找栏检查搜索状态；替换变更出现在 `dirty` 和 `cells[].source` 中。

## 表单与内核辅助

| 命令 | 作用 |
| --- | --- |
| `notebook sheet contents\|properties\|variables\|help\|none` | 显示一个 notebook 表单，或用 `none` 隐藏它。 |
| `notebook complete` | 在被编辑代码单元格的光标处请求内核补全，并等待答案。 |
| `notebook accept` | 在打开的补全列表中接受选中的条目。 |
| `notebook inspect` | 在被编辑的代码单元格中请求内核检查；重复执行会展开工具提示。 |
| `notebook help <name>` | 为某个名称打开帮助表单并等待内核帮助。 |

在 Tab 会缩进的地方 `complete` 会失败：先编辑一个光标之前有文本的代码单元格。补全列表未打开时 `accept` 失败。除非正在编辑代码单元格，否则 `inspect` 失败。

`complete`、`inspect` 和 `help` 等待所有 notebook 安定，以及待处理的补全、检查和帮助请求完成，然后允许 300 毫秒的应用时间用于绘制。它们的实时等待在 20 秒后失败。`sheet` 和 `accept` 只安定 300 毫秒；当 Variables 的内核工作重要时，打开后请使用 `notebook wait`。

状态暴露 `notebook_blocks[].sheet`、`completion`、`tooltip` 和 `help`。

## 示例

运行已提交的执行 fixture 并捕捉其结果，如 `notebook-run` 场景所示：

```text
size 1200 800
ready
notebook fixture run
zoom
notebook run all
notebook wait
shot notebook-run
```

搜索 tour fixture，切换正则匹配，然后关闭搜索，使用来自 `notebook-find` 的序列：

```text
ready
notebook fixture tour
zoom
notebook find df replace frame
notebook find-next
shot notebook-find
notebook find-option regex
notebook find (unclosed
shot notebook-find-regex
notebook find-option regex
notebook find-close
notebook select 0
notebook find kernel
shot notebook-find-markdown
```

## 另见

- [脚本](/notes/tern/scripts/)：语法、fixture 和时序。
- [Harness 命令](/notes/tern/scripts/harness/)：键盘输入和截图。
- [会话与块](/notes/tern/scripts/sessions/)：聚焦和排列块。
- [调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)：驱动一个运行中的窗口。
