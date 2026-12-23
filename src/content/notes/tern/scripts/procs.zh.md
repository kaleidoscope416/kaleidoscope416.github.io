---
title: "任务管理器"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/procs"
published: true
---

`procs` 打开并驱动任务管理器块：实时进程、机器仪表、扁平或树形排列、过滤与进程选择。可以用它截取进程视图，或打开所选进程的菜单和退出确认框。

## 打开块

| 命令 | 作用 |
| --- | --- |
| `procs open` | 在聚焦面板旁边打开一个任务管理器块并聚焦它。等待其首个显示的采样。 |

新块一开始是按 CPU 排序的扁平列表，最繁忙的在前。它列出其面板所属主机的进程，而不一定是窗口所在机器的进程。采样是实时的，包括无头运行在内；没有进程 fixture。

`open` 等待真实采样，受脚本的 20 秒超时约束，然后等待 450 毫秒再稳定。本地采样取决于平台支持；远程采样需要一台已连接且支持进程列表的主机。采样不可用可能让 `open` 一直等到超时。这些命令并非只限无头；它们的脚本实现是原生的，而不是 web 客户端。

`tern ctl state` 把块记录在 `task_manager_blocks.blocks[]` 中，含 `id` 和 `sampled`。外层对象还报告 `paused`、`interval_ms` 和本地采样的 `seq`。只要属于该机器的块在当前标签页中可见且更新未暂停，采样器就会持续运行。

## 排列与过滤

| 命令 | 作用 |
| --- | --- |
| `procs sort name\|pid\|user\|cpu\|memory\|gpu\|threads\|disk` | 按该列对聚焦的任务管理器块排序；重复当前列则反转排序方向。 |
| `procs tree on\|off` | 把子进程嵌在父进程之下，或恢复为扁平列表。 |
| `procs filter ["<text>"]` | 设置过滤器；省略或空文本会清除它。 |

选择不同的列时，name、PID 和 user 以升序开始；CPU、memory、GPU、threads 和 disk 以降序开始。在树形模式下，排序作用于同级项。过滤不区分大小写地匹配名称、用户或命令行；纯数字的过滤器还会匹配 PID 的开头。

除 `open` 之外的所有命令都要求有一个聚焦的任务管理器块，否则以 `no task-manager block has focus` 失败。缺失或未知的排序列和 tree 取值属于解析错误。每条命令等待 450 毫秒再稳定，而不是等待新的采样。

每个块的状态字段是 `sort`、`descending`、`tree`、`filter` 和 `rows`（排列后的行数）。排序与树形模式是共享的会话状态；过滤与选择属于本窗口。

## 选择与操作

| 命令 | 作用 |
| --- | --- |
| `procs select ["<name>"]` | 只选中第一条进程名完全匹配的显示行，并将其滚动到视野内。 |
| `procs menu` | 为当前选中项打开进程行菜单。 |
| `procs quit [force]` | 请求退出所选进程；`force` 改为请求强制退出。 |

选择在当前排列出的行中搜索，因此过滤或折叠的树形分支可能把目标藏起来。没有采样时会以 `no sample yet` 失败；没有精确名称匹配时会以 `no row is called …` 失败。省略名称会被接受为空名称，而不是清除选择的请求。

`quit` 打开一个确认框，而不是立即发送信号；没有选中进程时它不做事。确认 Quit 会发送终止请求；Force Quit 会杀掉目标。在 Windows 上，Quit 使用进程终止。对远程块而言，信号发往那台主机。使用 harness 的 `dialog` 命令回答确认框。这些命令等待 450 毫秒再稳定；它们不等待进程真正退出。

块的 `selected` 状态字段包含被选中的 PID。菜单和待确认的对话框要通过控制端点的 `menus` 和 `system` 命令检查，任务管理器没有额外的字段来展示它们。

解析器忽略 `open`、`sort`、`tree` 和 `menu` 之后的尾部单词。对 `quit` 而言，只有紧随其后且等于 `force` 的单词才启用强制退出；其他单词仍按普通 Quit 解析。`filter` 和 `select` 把其余所有单词都当作文本，因此包含空格的名称和过滤器要加引号。

## 示例

整个标签页的进程树，按内存排序，如 `procs-tree` golden：

```text
ready
procs open
zoom
procs tree on
procs sort memory
wait 2500
shot procs-tree
```

选中 Tern 的进程并显示其详情，如 `procs` golden。这要求有一个恰好名为 `tern` 的已显示进程：

```text
ready
procs open
wait 2500
procs select "tern"
wait 450
shot procs
```

额外的等待是为了让实时采样积累起来；它们不能让进程名、PID 或用量变得确定。

## 另请参阅

- [脚本](/notes/tern/scripts/)：运行脚本、语法与时序。
- [Harness 命令](/notes/tern/scripts/harness/)：截图与确认对话框。
- [控制命令](/notes/tern/scripts/control/)：状态、菜单与系统检查。
- [Profile 块](/notes/tern/scripts/profile/)：录制所选进程。
- [远程主机](/notes/tern/scripts/remote/)：接入列出进程的那台主机。
- [调试](/notes/tern/guides/debugging/)：从脚本驱动窗口。
