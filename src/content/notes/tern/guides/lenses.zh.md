---
title: "命令 Lens"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/lenses"
published: true
---

一个 lens 把 shell 命令的输出变成原生视图：一张表、一张图、一份
诊断列表。插件的清单决定它认领哪些命令行，它的主机那半逐行读取
输出并返回一个视图，而 Tern 让原始输出始终一次点击可达。本页跟随
一条命令，从提示符到视图，再经历重载与重启。

## 命令如何得到 lens

当一个带有 Tern 集成的 shell 启动一条命令时，它会报告命令行。然后：

1. Tern 把这一行读作一条简单命令。不是简单命令的行仍是普通的
   终端输出。
2. 它尝试各插件的 `match` glob。匹配上时，命令的输出被转入一个
   块，由认领的 lens 读取。
3. 否则询问内置 lens，若无人认领（或被在 Settings › Lenses 中关
   掉），输出仍是普通的终端输出。

### 读取命令行

Tern 读到的一行，在 shell 报告别名展开后的行时（zsh 会）是别名展开
后的，否则是按输入原样的行。它按 shell 的方式切分，包括引号和转义，
然后：

- 开头的 `VAR=value` 赋值被跳过；
- 包装程序连同其选项被跳过：`sudo`、`doas`、`exec`、`time`、
  `nice`、`nohup`、`env`、`command`、`builtin`、`caffeinate`、
  `npx`、`bunx`、`pnpx`、`uvx`、`pipx`；
- 程序名去掉其目录（`/usr/bin/du` 读作 `du`）；
- stderr 和 stdin 的重定向（`2>&1`、`2>/dev/null`、`< input`）从
  参数中移除。

有些行永远不会被 lens 化，因为屏幕上的输出不只是程序的：管道
（`du -sh * | sort -h`）、列表（`clear; du`、`make && du`）、stdout
重定向（`du > sizes.txt`）、子 shell、heredoc，以及程序词中的命令
替换。

| 输入的 | 匹配的对象 |
| --- | --- |
| `du -sh src` | `du -sh src` |
| `sudo -u root du -sh /var` | `du -sh /var` |
| `LC_ALL=C du -sh "my dir"` | `du -sh my dir` |
| `du -sh src 2>/dev/null` | `du -sh src` |
| `du -sh src \| sort -h` | 无：这是一条管道 |
| `du -sh src > out.txt` | 无：stdout 被重定向 |

### 匹配

模式看到的文本是程序名和参数以单个空格连接的结果。`match` 模式是
对整体的 glob：`*` 是任意一串字符（可以为空），`?` 恰好一个字符，
其他字符只匹配自身，区分大小写。

| 模式 | 匹配 | 不匹配 |
| --- | --- | --- |
| `du *` | `du -sh src`、`du .` | `du`（空格后没有内容） |
| `du` | `du` | `du .` |
| `kubectl get *` | `kubectl get pods` | `kubectl get`、`k get pods` |
| `terraform plan*` | `terraform plan`、`terraform plan -out x` | `terraform apply` |

要同时认领裸程序名和带参数的程序，两个都列出：
`match = ["du", "du *"]`。

### 谁赢

插件的认领先于内置 lens 尝试。在插件之间，Tern 按 id 顺序取声明了
lens 的 Ready 插件，对第一个有匹配模式的插件，取其清单顺序中的第一
个 lens。恰好一个 lens 认领一条命令；一个插件的认领也会阻止该命令
的内置 lens 运行，即使你的 `view` 之后返回 `nil`。

| 清单 `[[lenses]]` | 行 | Lens |
| --- | --- | --- |
| 插件 `ops`：`get` = `kubectl get *`；`all` = `kubectl *` | `kubectl get pods` | `ops.get` |
| 同上 | `kubectl logs web` | `ops.all` |
| 插件 `aa`：`k` = `kubectl *`，加上上面的插件 `ops` | `kubectl get pods` | `aa.k`（id `aa` 排在前面） |

把清单从窄到宽排列，并把模式保持为不宽于你真正能读懂的输出。

### 认领为什么是声明式的

窗格的每个副本都在同一字节流上运行同一个终端：守护进程、显示该
窗格的每个窗口、iOS 应用和网页客户端。每个副本都必须把相同的命令
转入相同的块，但只有主机运行你的 Lua。所以认领在任何 Lua 运行之
前，由每个副本都拥有的数据（清单的 glob，随插件目录发送到窗口）
决定。这就是 `open` 不能拒绝一条命令的原因：等它运行时，块已经
在所有副本中存在了。如果你读不懂命令输出的某些形态，收窄
`match`，或从 `view` 返回 `nil` 以显示原始输出。

### 什么时候什么都不会被 lens 化

Lens 还需要：

- 报告命令行的 shell 集成；
- Settings › Terminal › **Native command output**
  （`command_lenses`）开启，这是默认；关闭时，任何命令都得不到任何
  lens，无论插件还是内置的，已显示的块切换到它们的原始输出（除非
  你自己切换过的那个）；
- 对内置 lens，Settings › **Lenses** 中它的开关开启；关闭时，它的
  id（`git.log`）进入 `lenses_disabled`，其命令从下次运行起保持
  普通，而已显示的块保留其视图；
- 窗格在其主屏幕上，且没有打开任何程序界面。

一次捕获转为交互式（备用屏幕、keypad 或鼠标模式、光标位置查询）或
超过 16 MiB 会被中止：块被丢弃，已捕获的全部内容回放进终端网格。
被中止的捕获不会得到 `finish`，其状态被丢弃。

## 定义一个 lens

在 `plugin.toml` 中声明 lens，然后在 `host.luau` 中用
`tern.lens.define(id, def)` 实现它：

```toml
[[lenses]]
id = "du"
match = ["du", "du *"]
```

| 字段 | 必需 | 调用时机 |
| --- | --- | --- |
| `open(run, cx) -> state` | 是 | 一条被认领的命令启动时 |
| `line(state, l)` | 是 | 每行输出 |
| `finish(state, status)` | 是 | 命令结束时，带上退出状态 |
| `view(state) -> Node?` | 是 | 输出到达期间、finish 时，以及每次 `event` 之后 |
| `event(state, ev, cx)` | 否 | 有人对视图做出操作时 |

清单里声明了、但在 `host.luau` 加载完成时还没有实现的 lens 会让
插件失败。`open` 返回的状态传给其他所有处理器；就地修改它。每次
调用都有主机的 2 s 预算。

### `run`

| 字段 | 含义 |
| --- | --- |
| `line` | Tern 读到的命令行（shell 报告时为别名展开后的） |
| `typed` | 按输入原样的行 |
| `cwd` | shell 的工作目录，若已知 |
| `program` | 程序名，去掉了包装和赋值之后，不含目录 |
| `args` | 其参数，去掉引号，移除了 stderr 与 stdin 重定向 |

用 `run.cwd` 解析输出中的相对路径（`tern.ui.path(p, run.cwd)` 生成
可点击的路径），用 `run.args` 适配标志。

### 行

每个 `l` 是输出的一条逻辑行：

```lua
l = {
	text = "12K\tsrc",
	links = { { from = 5, to = 7, href = "file:///home/me/src" } },
}
```

- `text` 已应用过转义序列：颜色没有了，被进度条用 `\r` 重写的行
  以最终的样子到达，终端软换行的行重新拼回一行。末尾空白被修剪。
  写到 stderr 的输出按顺序是流的一部分。
- `links` 是程序打印的超链接（OSC 8），`from` 和 `to` 是链接文本的
  首尾字节，1 基且含端点，所以 `string.sub(l.text, link.from,
  link.to)` 就是被链接的文本。

Tern 在一个 8 行的临时屏幕上回放输出，一行滚出屏幕时才交付，所以
输出的最后几行恰好在 `finish` 之前到达。打印几行之后工作一分钟的
命令，只在结束时才显示那几行。

`finish` 以数字的形式接收退出状态。

### 命令运行期间的视图

`view` 返回一个节点（见[构建视图](/notes/tern/guides/views/)）或 `nil`：

- **一个节点**替换块中的原始输出。块保留它的 Native/Raw 开关，
  Copy 仍复制原始文本。
- **`nil`** 让块继续显示原始输出，作为一个已完成块。内置 lens
  不会再得到第二次机会。

命令运行期间，Tern 对每个块至多每 250 ms 调用一次 `view`，且只在
上次调用后有行到达时；然后 finish 时一次，以及每次 `event` 之后
一次。每个结果都按位置与前一个结果做差异比较，而不是像块那样按键
比较：同一位置、同一种类的节点只更新其变化的属性，所以随输出增长
的视图只重画它新增的部分，而在靠前位置插入节点会重写其后每个节点。
保持 `line` 低开销，把格式化放到 `view` 里，但记住 `view` 在一次
长捕获中可能运行很多次。限制你显示的内容：内置 lens 在 5,000 行处
停止并以 `tern.ui.overflow(hidden)` 结尾。

## 动作与事件

带 `actions` 属性的节点可点击。自定义动作名到达 `event`：

```lua
local node = tern.ui.badge("By name", "muted")
local p: { [string]: any } = node.p or {}
p.actions = { click = "sort=name" }
node.p = p
```

```lua
event = function(state, ev, cx)
	if ev.ev == "action" and ev.act == "sort" then
		state.by = ev.value -- "name"
	end
end,
```

点击以 `{ev = "action", id = …, act = "sort", value = "name"}` 的
形式到达：含 `=` 的动作名被拆成 `act` 和 `value`，有修饰键时
`mods` 列出按住的修饰键（`"shift"`、`"ctrl"`、`"alt"`、`"meta"`）。
`id` 是 Tern 按节点位置给它的 id，会随它之前的节点来去而变化，所以
把被点的东西放进动作名里，而不是依赖 id。
[构建视图](/notes/tern/guides/views/#actions-and-events)列出了每种事件和内置动作
名。

`event` 接收 lens 视图产生的每个事件，所以要检查 `ev.ev`。`view`
在它之后运行，这正是视图反映变化的方式。

传给 `open` 和 `event` 的 `cx` 有三个方法。它们的效果送到显示该
窗格的窗口，而不是窗格本身：

| 方法 | 效果 |
| --- | --- |
| `cx:toast(level, text, sub?)` | 一条 toast；`level` 是 `"success"`、`"info"`、`"warning"` 或 `"error"` |
| `cx:open(target)` | 以窗格中点击链接的方式打开路径或 URL，因此适用窗口的路由 |
| `cx:copy(text)` | 把 `text` 放上剪贴板 |

## 状态、重载与重启

Lens 状态存放在插件的 worker 上，绝不与窗格同在。worker 保留每个
插件最近 256 次捕获的状态，先丢弃已完成的捕获，再按最久未使用先
丢弃。重载会启动新 worker：运行中的捕获在旧的 worker 上完成，已完成
捕获的状态消失。

视图本身在这些情况下全部存活。它是窗格屏幕的一部分，所以在重载
之后、在稍后挂接的窗口里、在守护进程重启之后都保持可见。缺失的是
它背后的状态，而点击需要状态。当一个事件到达而块的状态已不在时，
worker 从块保留的内容（命令行、工作目录、原始输出和退出状态）
重建它：

1. 它把保存的命令行对插件当前的 `match` glob 做匹配；如果不再认领
   它，事件被丢弃；
2. 它用一个全新的 `cx` 调用 `open`；
3. 它把保存的原始输出按捕获时的宽度重新切分，喂给 `line`；
4. 命令已完成时它调用 `finish`；
5. 它运行 `event`，然后 `view`。

这种再水化（rehydration）对写 lens 的方式有影响：

- **状态必须能从 `run` 和那些行推导出来。** 别的任何东西，比如
  某个进程抓取的数据或从时钟读出的值，回来时都会不同或根本没有。
- **之前的事件做出的选择会丢失。** 重启前选好的排序方式在新事件
  应用之前退回默认值。让这类选择保持很小，或让每个事件携带完整的
  选择（`sort=name`，而不是 `toggle_sort`）。
- **`open`、`line` 和 `finish` 可能再次运行。** 不要从它们里
  toast、写文件或启动进程。

## 关闭 lens

| 要停止 | 做法 |
| --- | --- |
| 一个块 | 把它切到 **Raw** |
| 每个 lens，内置的和插件的 | 关闭 Settings › Terminal › **Native command output** |
| 一个内置 lens | 在 Settings › **Lenses** 中关掉它（它把它的 id，如 `git.log`，加入 `settings.json` 的 `lenses_disabled`） |
| 一个插件的所有 lens | 在 Preferences › Plugins 中关闭该插件（它把 id 加入 `settings.json` 的 `plugins_disabled`），这会停用整个插件 |
| 一个插件的某个 lens | 在清单里收窄或删除它的 `match` 模式；插件 lens 没有自己的开关 |

## 完整示例：作为表格的 `du`

`du` 每行打印一个条目，大小在前。这个 lens 把条目显示为一张表，
每行有一条表示其占最大值比例的条，可按大小或名称排序，并把读不懂
的行（比如权限错误）留在表格下方。

`plugin.toml`：

```toml
schema = 1
id = "disk"
name = "Disk Usage"
version = "0.1.0"
description = "du output as a sortable table with share bars."
host = "host.luau"

[[lenses]]
id = "du"
match = ["du", "du *"]
```

`host.luau`：

```lua
--!strict
-- `du` as a table: one row per entry, a bar for its share of the largest,
-- sortable by size or name. Works with and without -h: sizes are shown as
-- printed and compared through tern.parse.size.

local ui = tern.ui

local MAX_ROWS = 500

type Row = { size: string, bytes: number, path: string }
type State = {
	cwd: string?,
	rows: { Row },
	other: { string },
	by: string,
}

local function badge(label: string, active: boolean, act: string): Node
	local node = ui.badge(label, if active then "accent" else "muted")
	local p: { [string]: any } = node.p or {}
	p.actions = { click = act }
	node.p = p
	return node
end

local du: LensDef<State> = {
	open = function(run, _cx)
		return { cwd = run.cwd, rows = {}, other = {}, by = "size" }
	end,

	line = function(state, l)
		local size, path = string.match(l.text, "^%s*(%S+)%s+(.+)$")
		local bytes = if size then tern.parse.size(size) else nil
		if size and path and bytes then
			table.insert(state.rows, { size = size, bytes = bytes, path = path })
		elseif l.text ~= "" then
			table.insert(state.other, l.text) -- `du: ...: Permission denied`
		end
	end,

	finish = function(_state, _status) end,

	view = function(state)
		if #state.rows == 0 then
			return nil
		end
		local rows = table.clone(state.rows)
		if state.by == "name" then
			table.sort(rows, function(a, b)
				return a.path < b.path
			end)
		else
			table.sort(rows, function(a, b)
				return a.bytes > b.bytes
			end)
		end
		local largest = 1
		for _, r in rows do
			largest = math.max(largest, r.bytes)
		end
		local cells: { { Cell } } = {}
		for i = 1, math.min(#rows, MAX_ROWS) do
			local r = rows[i]
			cells[i] = {
				{ ui.span(r.size, "num") },
				ui.meter_cell(r.bytes / largest),
				{ ui.path(r.path, state.cwd) },
			}
		end
		local head: { Node } = {
			ui.text({ ui.span(tostring(#rows), "strong num"), ui.span(" entries", "muted") }),
			badge("By size", state.by == "size", "sort=size"),
			badge("By name", state.by == "name", "sort=name"),
		}
		local body: { Node } = {
			ui.row(head),
			ui.table({
				{ id = "size", head = "Size", align = "end" },
				{ id = "share", head = "Share", priority = -1 },
				{ id = "path", head = "Path", grow = 1, truncate = "middle" },
			}, cells),
		}
		if #rows > MAX_ROWS then
			table.insert(body, ui.overflow(#rows - MAX_ROWS))
		end
		for _, text in state.other do
			table.insert(body, ui.text({ ui.span(text, "warning") }))
		end
		return ui.col(body)
	end,

	event = function(state, ev, _cx)
		if ev.ev == "action" and ev.act == "sort" then
			state.by = if ev.value == "name" then "name" else "size"
		end
	end,
}

tern.lens.define("du", du)
```

对其中选择的说明：

- `match` 同时列出 `du` 和 `du *`，因为单独的 `du *` 至少需要一个
  参数。
- `line` 只做解析和追加；排序和构建行都在 `view` 里进行，`du`
  工作时它每秒至多运行四次。
- 表格中条列的 `priority = -1` 在窗格变窄时最先隐藏它；
  `truncate = "middle"` 保住长路径的两端。
- `ui.path(r.path, state.cwd)` 把每条路径变成相对 `du` 运行目录
  解析的链接，点击它会经过窗口的路由打开。
- 视图不显示退出徽章：lens 块本来就会标记失败的退出。
- 排序徽章发送 `sort=size` 和 `sort=name`。每次点击携带完整的
  选择，所以在再水化后的状态上也同样有效，那里 `by` 会重新从
  `"size"` 开始。

## 相关页面

- [主机 API](/notes/tern/reference/api-host/#ternlensdefine)：每个字段和
  消息。
- [构建视图](/notes/tern/guides/views/)：节点、构建器、动作和 CSS。
- [清单参考](/notes/tern/reference/manifest/)：`[[lenses]]`。
- [架构](/notes/tern/concepts/architecture/)与
  [生命周期与重载](/notes/tern/concepts/lifecycle/#lens-rehydration)。
