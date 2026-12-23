---
title: "文件面板"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/files"
published: true
---

`files` 命令驱动 Tern 各块旁边的目录树：它的根目录、展开的文件夹、选区、过滤器和实时更新。可以用它来浏览真实文件夹，或把面板放到可复现的状态，用于截图、加载状态和大树测量。

## 面板与根目录

| 命令 | 作用 |
| --- | --- |
| `files show` | 打开文件面板。 |
| `files hide` | 关闭文件面板。 |
| `files toggle` | 在打开与关闭之间切换面板。 |
| `files focus` | 让文件面板获得键盘焦点。 |
| `files root <path>` | 打开面板并将当前标签页的根目录固定到某个本地路径。 |
| `files follow` | 移除当前标签页的固定，使根目录重新跟随获得焦点的块。 |
| `files width <px>` | 以像素设置面板宽度。 |

包含空格的路径要加引号。`root` 不要求目录可读：不可读或缺失的根目录会显示为面板错误，而不是使命令失败。宽度接受 0 到 65535 的整数；缺失或无效的值会使解析失败。固定是按标签页进行的。

除行列表和过滤文本外，命令只消费展示出的参数；多余的词会被忽略。缺少必需的路径会使解析失败。

`tern ctl state` 在 `files` 下报告这些变更：`shown`、`focused`、`width`、`root`、`host`、`pinned` 和 `error`。没有根目录时，该条目只有 `shown` 和 `root: null`。

## 行与过滤

| 命令 | 作用 |
| --- | --- |
| `files expand [<rel> …]` | 打开指定的文件夹，包括其列表尚未到达的祖先。 |
| `files collapse [<rel> …]` | 关闭指定的文件夹。 |
| `files select [<rel> …]` | 用第一行替换选区，然后逐个把其余各行切换进或切换出选区。 |
| `files cursor [<rel> …]` | 依次单独选中每个指定的行；最后一个成为光标和唯一选区。 |
| `files reveal <rel>` | 打开面板，显示该相对路径并让各行获得焦点。 |
| `files filter [<query> …]` | 打开过滤器并设置其文本；不带词或用 `""` 则清除。 |

路径相对于显示的根目录。`expand` 可以请求尚未列出的路径，并安排它们在列表到达时打开。其他行命令在路径未列出时失败；`select` 和 `cursor` 在行未显示时也失败，例如在折叠的文件夹内。非空的行操作需要根目录。空参数列表会被接受，且选区保持不变。选区命令在选中任何内容时会让各行获得焦点。

过滤词以空格连接，因此 `files filter "view rows"` 和 `files filter view rows` 设置的是同一个查询。

检查 `files.visible`、`rows` 和 `loaded` 来了解树，检查 `cursor` 和 `selected` 来了解选区。`visible` 最多包含 200 行，深度以缩进表示；`selected` 最多包含 64 条路径。`files.filter` 报告查询、匹配数、已索引计数、完成标志和耗时。存在行池时，`files.pool` 报告可见行范围、滚动位置和延迟的工作。

## 生成的 fixture 与性能

这些 fixture 构建在临时目录中，而不是从源码树的 fixture 文件夹读取。每次构建都有自己独立的目录。fixture 会打开面板，更改获得焦点的块的工作目录，并在其有 shell 时向其发送 `cd`。如果没有获得焦点的块，或 fixture 创建失败，则失败。已固定的根目录仍然优先；必要时先使用 `files follow`。当下一步需要 shell 提示符时，之后使用 `ready`。

| 命令 | 作用 |
| --- | --- |
| `files fixture small` | 构建多种文件类型、点文件、一条紧凑的文件夹链，以及在 Unix 上的一个目录符号链接。 |
| `files fixture git` | 构建一个仓库，包含已修改、已暂存、未跟踪、冲突和被忽略的文件，提交日期固定。 |
| `files fixture wide` | 在 `wide` 内构建 10000 个文件，外加一个根 README。 |
| `files fixture deep` | 构建一条嵌套的紧凑链和适合三层粘性标题堆叠的文件夹。 |
| `files fixture denied` | 构建 small 树加上 `locked/secret.txt`；在 Unix 上移除访问 `locked` 的权限。 |
| `files fixture empty` | 构建一个空目录。 |
| `files fixture synth [<n>]` | 构建一棵平衡树，使用 32 项的文件夹，在文件之前最多三层文件夹。 |
| `files model <n>` | 用合成的打开文件夹和文件替换根目录的内存列表，不写入磁盘。 |

`synth` 接受可选的非负数量。缺失或无法解析的数量按 0 处理，构建器至少使用 1。其他 fixture 名称也接受可选数量，但不使用它。未知的 fixture 名称失败。git fixture 需要可用的 `git` 可执行文件。denied fixture 的权限变更和 small fixture 的符号链接仅在 Unix 上可用；权限失败取决于运行 Tern 的用户。

`model` 需要根目录和一个非负整数数量。它创建 `min(100, max(1, n))` 个名为 `dir000`、`dir001`、… 的文件夹，每个文件夹有 `n / folder-count` 个文件（向下取整）。文件每第七个使用 `.md`，其余使用 `.rs`。所有文件夹都被展开，选区被清除；0 会产生一个空文件夹。之后磁盘列表可以替换这棵合成树。

fixture 结果出现在 `files.root`、`repo`、`error`、`visible` 和 `loaded` 中。对于大树，在 `rows` 和 `loaded` 之外还要检查 `files.mem`、`firstRowsMs`、`lastListMs`、`status`、`filter` 和 `pool`。

## 磁盘变更与实时更新

| 命令 | 作用 |
| --- | --- |
| `files touch <rel>` | 创建父目录并写入一个空文件，截断已存在的文件。 |
| `files rm <rel>` | 删除一个文件，或递归删除一个目录。 |
| `files storm <n>` | 在根目录下创建 `storm/f0` 到 `storm/f<n-1>`。 |
| `files hold` | 扣住列表应答，以保持加载状态可见。 |
| `files release` | 释放被扣住的应答并处理已可用的回复。 |
| `files poll` | 从监视切换到轮询，显示"未实时"状态。 |
| `files watch` | 重新启用监视。 |
| `files wait` | 等待直到没有待处理的列表、状态、过滤或操作工作。 |

**磁盘命令会更改当前根目录下的真实文件。**测试它们时请使用生成的 fixture。它们需要根目录，在文件系统错误时失败；`rm` 在路径缺失时失败。`storm` 接受一个非负整数数量，并且不会移除之前风暴留下的文件。这些命令执行本地文件系统操作，即使面板显示的是远程根目录；它们是为本地 fixture 设计的。

命令在待处理的 Files 工作上安定，然后将脚本时间推进 350 毫秒。`touch` 和 `rm` 使用 600 毫秒；`storm` 使用 1000 毫秒。等待真实工作有脚本的 20 秒超时。被扣住的面板即使仍有工作也算作已安定，因此 `files wait` 不会释放被扣住的应答，也不会因它们阻塞。`release` 恢复正常的安定。该命令族没有仅桌面或仅无头的限制。

`files.pending` 反映在途的工作；被扣住时它可能仍为 true。`files.live` 反映监视状态。`events` 和 `relists` 统计监视器事件和重新列出的次数，`lastListMs` 记录列表耗时。没有单独的扣住标志状态字段。

## 示例

一个带嵌套文件夹并选中已变更文件的 git fixture，如 Files 布局场景中所用：

```text
ready
files fixture git
ready
files expand src src/view
files select src/view/rows.rs
files wait
shot files-git-selection
```

一个有匹配的过滤器，然后一个没有匹配的过滤器，来自 Files 过滤场景：

```text
ready
files fixture small
ready
files filter "vfr"
files wait
shot files-filter
files filter "zzqx"
files wait
shot files-filter-none
```

## 另见

- [脚本](/notes/tern/scripts/)：语法、时序和运行脚本。
- [文件块](/notes/tern/scripts/file/)：在块中打开和编辑文件。
- [远程主机](/notes/tern/scripts/remote/)：浏览已连接的主机。
- [Harness 命令](/notes/tern/scripts/harness/)：键盘输入和截图。
- [调试](/notes/tern/guides/debugging/)：从脚本驱动一个窗口。
