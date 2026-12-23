---
title: "Long-Running Commands"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/examples/longrun"
published: true
---

`longrun` 关注那些让你干等的命令。当一条命令行的运行时间超过阈值（默认 15 秒）时，它会在结束时以
toast 报告结果，保留最近 50 条这样的命令，并把它们连同当前正在运行的命令一起列在一个 "Slow Commands"
block 里。它是为一个功能同时用到两半的最小示例，两半共用一个模块。

## 它演示了什么

| 接口面 | 所属一半 | 用途 |
| --- | --- | --- |
| `tern.on("command_started" / "command_finished" / "pane_exited")` | Host | 为每个窗格的命令计时，包括没有窗口显示的窗格 |
| `EffectCx:toast` | Host | "cargo build --release finished in 1m 12s" |
| `tern.kv` | Host | 历史与阈值，单一写入者 |
| `tern.block.define` 与 `title`、`view`、`key`、`event` | Host | Slow Commands block、它的 dock 和按键 |
| `tern.timer`、`BlockCx:render` | Host | 实时的已运行时间，只在有东西运行时 |
| `tern.chrome.widget`、`tern.chrome.refresh`、`tern.timer` | Host | 一个统计这台 host 上超过阈值的命令数的 "2 slow" 小组件，出现在连接它的每个窗口 |
| `tern.command`、`tern.bind` | Window | "Show slow commands" 命令及其键 |
| `cx.session:panes()`、`cx.layout:focus`、`cx:new_block` | Window | 聚焦该 block，或打开它 |
| 窗口事件、`cx.session:focused()`、`cx.session:panes()` | Window | 从当前快照刷新焦点与命令存活状态 |
| `tern.chrome.status`、`tern.chrome.refresh`、`tern.timer` | Window | 显示被聚焦窗格运行时间的状态段，每秒一跳 |
| `require("./common")` | 两者 | 共享的解析与格式化 |

## 安装

```sh
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/longrun
```

在你修改它的期间，改为克隆 SDK 并链接文件夹，这样每次保存时 Tern
都会重新加载它：

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/stencil-hq/tern
git -C tern sparse-checkout set sdk
tern plugin link tern/sdk/plugins/examples/longrun
```

计时信息来自 shell integration 的提示符标记，所以窗格需要开启它（默认开启）。运行
`sleep 20` 并等待 toast，然后按 `cmd+alt+shift+l`（macOS 之外是 `ctrl+alt+shift+l`）查看这个
block。

## 设计

### 为什么工作放在 host 上

daemon 自己测量每条命令：当 shell 报告一条命令行结束时，daemon 发出带有退出状态和
`took_ms`（自匹配的 `command_started` 以来的时间）的 `command_finished`。两半都能听到这些事件，而
`longrun` 刻意在 host 上记录它们：

| 关注点 | Host 半 | Window 半 |
| --- | --- | --- |
| 它听到的窗格 | daemon 的每个窗格，包括没有任何窗口显示的会话 | 只有它自己窗口的窗格，而且只在窗口开着时 |
| `tern.kv` 写入者 | 每个 daemon 一个 VM | 每个窗口一个 VM，所以一条历史记录会被每个打开的窗口各写一次 |
| 命令目录 | `command_started` 携带 `cwd` | 事件上没有 `cwd` |

一个在其窗口已被关闭的会话中结束的构建仍会进入历史，而 toast 在该窗格的窗口键有窗口打开时送达那里的每个窗口。窗口半只做需要窗口的事：命令、按键和状态段。它也为自己窗格监听同样的事件，这正是状态段所需的全部。

### 判定什么是慢

`command_finished` 将 `took_ms` 与阈值比较，阈值在每次事件时从 kv
的 `threshold_ms` 读取，这样 block 的 `+` 和 `-` 键立即生效。少数程序被排除在外：编辑器、分页器、`ssh`
会话或 REPL 的运行时长正好就是你使用它的时长，一条"vim 用了 41 分钟"的 toast 只是噪音。`common.interactive`
找出一条命令行运行的程序（跳过 `VAR=value` 前缀以及 `sudo`、`env`、`time`
这类包装器），并与一张列表核对。解释器只在无脚本时算交互式：`python` 是一个提示符，`python train.py`
是一个作业。

时长按人们口述的方式书写：十秒以内 `8.4s`，然后是 `42s`、`1m 12s`、`2h 5m`。失败以 error
色调弹出 toast，并把退出状态放在次要行的开头。

### 历史

历史是一个 Lua 数组，在 host 半加载时从 kv 读一次，每次变更后整体写回。每条记录保存命令行、它的目录、`took_ms`、退出状态以及结束时的
`os.time()`，这样 block 对今天显示 "14:02"，其他日期显示 "Mar 03 14:02"。最新记录在最前，数组裁剪到 50
条，这让 `kv.json` 保持小巧：kv 每次 `set` 都重写整个文件。

`cwd` 来自钩子在该窗格上看到的那条 `command_started`。当插件在一条命令的中途加载时没有这样的钩子，此时由
`tern.pane.list()` 提供窗格的当前目录。

### block 和它的时钟

Slow Commands block 有两部分："Running now"，即已运行至少一秒的命令及其已用时间；以及历史表。标题统计历史（"Slow
Commands (12)"）。

已用时间必须走动，但 Tern 只在它的某个处理器（`init`、`key`、`event`、`resize`）、它的窗格尺寸变化或一次
`cx:render()` 调用之后才运行 block 的 `view`。
host 从 `init` 保存每个打开 block 的 `BlockCx`（block 的 `cx`
比接收它的那次调用活得久），`schedule()` 只在至少一个 block 打开且至少一条命令在运行时才上弦一个一秒的 `tern.timer`
。计时器重绘这些 block 并再次调度自己。最后一条命令结束时，完成或 shell 退出会立即取消节拍；下一次节拍会清理已关闭的 block
并在没有剩余时停止。`longrun` 在没有东西运行时不跑任何计时器。

历史与阈值的变化也调用 `refresh()`：在一个 block 里清空会更新其他每个打开 block 的历史与计数，而改变阈值会更新它们所有的标签，即使没有命令在运行、没有计时器被调度。每个视图把自己的选择收拢到当前历史范围内。

插件 block 没有关闭回调。`prune()` 会丢弃其窗格不再出现在 `tern.pane.list()` 中的 block，但要等两秒，因为
`init` 可能先于 daemon 列出这个新窗格运行。

按键遵循列表惯例：`↑`/`↓` 或 `j`/`k` 选择，`Enter`
复制被选中的命令行，`c` 清空历史，`+`/`-` 以五秒为步调整阈值。dock 重复这些按键并提供 Copy 和 Clear
徽章，它们的 `actions.click` 名字以 `{ev = "action", act = ...}` 的形式到达 block 的 `event`
处理器。Copy 徽章的动作是 `copy_line` 而不是 `copy`：`copy`
是 Tern 自己的[动作](/notes/tern/guides/views/#actions-and-events)之一，它复制徽章自身的文本，永远不会到达插件。`key`
处理器对它处理的每个键返回 `true`，对其余键返回 `false`：一个确切的 `false`
告诉 Tern 该键没有改变任何东西，于是跳过渲染和保存。

### 打开这个 block

"Show slow commands" 先在本窗口中查找标题以 "Slow Commands" 开头的窗格并聚焦它；否则
`cx:new_block("longrun.slow", nil, "tab")` 打开一个。当窗格所在 host 上没有任何已加载插件定义这种类型时，例如一个连接到未安装
`longrun` 的远程 host 的窗口，`new_block` 返回 `nil`，命令用 toast 说明这一点而不是默默失败。

manifest 在这个 block 上设置 `palette = false`，所以面板只显示命令，而不显示第二行 "New Slow Commands
block"。

### 一个会走动的状态段

当被聚焦的窗格在运行一条命令时，widget 栏的 Plugin segments 小组件显示它的程序和已运行时长，"cargo · 1m
12s"，不断累加；点击它运行 `plugin.longrun.show`，打开这个 block。

窗口半根据窗口的 `command_started` 和 `command_finished` 事件维护自己的 `running`
表：程序（`common.program`，所以 `FOO=1 cargo build` 显示 `cargo`）和开始时的 `tern.now()`。交互式程序被排除在外，与历史一样。它用
`cx.session:focused()` 在每个相关窗口事件（包括 `command_started`）上刷新焦点，而不是依赖一个启动事件。
插件重载可以在不发出 `window_start` 或 `focus` 的情况下保留同一个被聚焦窗格；下一条命令仍会启动时钟。

状态格式化器收到 `{pane, cwd, program, title, busy}` 被调用，Tern 按输入缓存它的答案，但运行时长取决于时钟，而时钟不在输入之内。这个状态段通过以下方式保持最新：

- 只要被聚焦窗格有一条已观测的运行命令，`schedule()` 就恰好上弦一个一秒的 `tern.timer`
  。回调收到一个全新的 `WindowCx`；它刷新焦点并检查 `cx.session:panes()`，丢弃已消失窗格或 `busy`
  快照为 false 的窗格的运行。随后即使运行已结束它也调用 `tern.chrome.refresh()`，擦除最后缓存的段，并且只在被聚焦命令仍存活时再次调度。
- 一个没有提供下一个提示符标记就退出的 shell，可能不发出窗口的 `command_finished`。它的快照仍会变为空闲。下一次节拍检测到这一点并停止；当空闲窗格的
  `busy` 输入变化时，格式化器也会立即隐藏它的段。这在程序和标题都未变时同样有效。
- 命令完成、窗格关闭和焦点变化会立即协调快照并取消不再需要的节拍。命令开始/结束和窗格关闭使 chrome 失效，所以更早一次运行的缓存时间永远不会显示。聚焦一条已观测的运行中的命令会重新启动它的时钟。

上下文绝不在回调之间保留。只有存活且被聚焦的命令驱动快照检查：空闲窗口不跑任何计时器，包括重载之后，而且同一套快照也适用于远程窗格。

在命令的第一秒内格式化器不返回任何东西，这样快速命令不会闪出一个段；一分钟以内写整秒（`42s`），然后是 `common.duration`
的 `1m 12s` 和 `2h 5m`。规则见 [界面外观与样式](/notes/tern/guides/chrome/#refreshing)。

### 一个来自 host 半的小组件

**Slow commands** 小组件（从面板 › **Edit widgets…** 放置）统计 host 上每个窗格超过阈值运行的命令，"2
slow"，其 tooltip 里是它们的命令行；点击它运行 `plugin.longrun.show`。它由 `host.luau`
提供，而不是窗口半：

- 它的 `render` 在 host 上运行，读取 host 半的 `running`
  表，所以另一台机器上连接到这台 host 的窗口显示的是这台 host 的命令。窗口半的组件读取的则是那个窗口所在机器。
- `render` 不接收窗格，也不逐帧调用。它在组件被放置时和每次 `tern.chrome.refresh()`
  之后运行，而窗口只在视图变化时才听到它。
- `command_started` 上弦一个 `tern.timer`，在该命令到达阈值时触发（`watch`）；如果那时命令还在运行，它的回调刷新该组件。
  `command_finished`、`pane_exited` 和阈值变化也会刷新它。这些都不需要 `cx`。

## 限制

- 没有 shell integration 的窗格不报告任何命令，因此什么都不会被计时。
- 状态段只对窗口半看到开始的命令计时：窗口打开或插件重载时已经在运行的命令，在下一条命令之前不会显示状态段。
- 历史与阈值属于 daemon 所在的机器
  （`<state>/plugin-data/longrun/kv.json`）。

## 代码

`plugin.toml`:

```toml
schema = 1
id = "longrun"
name = "Long-Running Commands"
version = "0.1.0"
description = "Toasts when a slow command finishes, lists recent slow commands and counts the running ones in a widget."
icon = "clock"
service = "host.luau"
# The window half shares a terminal with the pane (`cx.cap:embed`).
capabilities = ["terminal.embed"]
window = "window.luau"

# The pane's UI: its styles confined to its mounts, and a terminal mirror
# the user picks.
[ui.main]
entry = "ui.luau"
styles = ["pane.css"]
capabilities = ["terminal.embed"]

[[blocks]]
id = "slow"
title = "Slow Commands"
# The window half's "Show slow commands" command opens it.
palette = false
```

`common.luau`，两半都引用它：

```lua
--!strict
-- Helpers both halves of longrun require: reading a command line's program
-- and writing durations the way people say them.

local common = {}

-- Words that run another program: the program is the next word.
local WRAPPERS: { [string]: boolean } = {
	sudo = true,
	env = true,
	time = true,
	nice = true,
	nohup = true,
	command = true,
	exec = true,
	caffeinate = true,
}

-- Programs that stay open until you leave them. Their run time measures how
-- long you used them, not how long you waited, so they are never "slow".
common.INTERACTIVE = {
	vi = true,
	vim = true,
	nvim = true,
	hx = true,
	nano = true,
	emacs = true,
	less = true,
	more = true,
	man = true,
	ssh = true,
	mosh = true,
	tmux = true,
	screen = true,
	top = true,
	htop = true,
	btop = true,
	watch = true,
	fzf = true,
	lazygit = true,
	tig = true,
	ipython = true,
	psql = true,
	mysql = true,
	sqlite3 = true,
	["redis-cli"] = true,
	omp = true,
}

-- Interpreters that are a prompt when run bare and a job when given a
-- script: `python` waits for you, `python train.py` makes you wait.
local REPLS: { [string]: boolean } = {
	python = true,
	python3 = true,
	node = true,
	irb = true,
	lua = true,
}

-- The program a command line runs (the first word that is not a
-- `VAR=value` prefix, a wrapper or a wrapper's flag, without its
-- directory), and whether more words follow it.
function common.program(line: string): (string?, boolean)
	local at = 1
	while true do
		local from, to, word = string.find(line, "(%S+)", at)
		if from == nil then
			return nil, false
		end
		local w = word :: string
		local assignment = string.find(w, "^[%a_][%w_]*=") ~= nil
		local flag = string.sub(w, 1, 1) == "-"
		if not assignment and not flag and not WRAPPERS[w] then
			local rest = string.sub(line, (to :: number) + 1)
			return string.match(w, "([^/]+)$"), string.find(rest, "%S") ~= nil
		end
		at = (to :: number) + 1
	end
end

-- Whether `line` runs a program you use rather than wait for: one
-- `INTERACTIVE` lists, or a bare interpreter.
function common.interactive(line: string): boolean
	local program, args = common.program(line)
	if program == nil then
		return false
	end
	return common.INTERACTIVE[program] == true or (REPLS[program] == true and not args)
end

-- `ms` as "8.4s", "42s", "1m 12s" or "2h 5m".
function common.duration(ms: number): string
	if ms < 10000 then
		return string.format("%.1fs", ms / 1000)
	end
	local seconds = math.floor(ms / 1000)
	if seconds < 60 then
		return string.format("%ds", seconds)
	end
	local minutes = seconds // 60
	if minutes < 60 then
		return string.format("%dm %ds", minutes, seconds % 60)
	end
	return string.format("%dh %dm", minutes // 60, minutes % 60)
end

-- `path` with the home directory written `~`.
function common.tilde(path: string, home: string?): string
	if home and home ~= "" then
		if path == home then
			return "~"
		end
		if string.sub(path, 1, #home + 1) == home .. "/" then
			return "~" .. string.sub(path, #home + 1)
		end
	end
	return path
end

-- `text` cut to `max` characters, the last one an ellipsis.
function common.clip(text: string, max: number): string
	local length = utf8.len(text)
	if length == nil then -- not UTF-8: count bytes
		return if #text <= max then text else string.sub(text, 1, max - 1) .. "…"
	end
	if length <= max then
		return text
	end
	local cut = utf8.offset(text, max) or (#text + 1)
	return string.sub(text, 1, cut - 1) .. "…"
end

return common
```

`host.luau`:

```lua
--!strict
-- longrun, host half: a `command_finished` hook that toasts when a command
-- took longer than the threshold and keeps the last 50 such commands in
-- `tern.kv`, the "Slow Commands" block that lists them beside the
-- commands running right now, and a widget-bar widget counting the commands
-- running past the threshold on this host, in every window attached to it.

local common = require("./common")

local DEFAULT_THRESHOLD_MS = 15000
local STEP_MS = 5000
-- The scrubber's far end.
local MAX_THRESHOLD_MS = 600000
local KEEP = 50
local HOME = tern.getenv("HOME")

-- A finished slow command, as stored under kv `history` (newest first).
type Record = {
	line: string,
	cwd: string?,
	took_ms: number,
	status: number,
	at: number, -- os.time() when it finished
}

-- A command a shell is running now.
type Run = {
	line: string,
	cwd: string?,
	started: number, -- tern.now() when it started
}

-- An open Slow Commands block.
type Open = {
	cx: BlockCx,
}

type State = {
	selected: number,
}

local function threshold(): number
	local value = tern.kv.get("threshold_ms")
	return if type(value) == "number" and value > 0 then value else DEFAULT_THRESHOLD_MS
end

-- The history, read once; every change writes it back.
local slow: { Record } = tern.kv.get("history") or {}
-- Commands running now, by pane.
local running: { [number]: Run } = {}
-- Open blocks, by pane.
local blocks: { [number]: Open } = {}
-- The pending re-render tick, while one is scheduled.
local tick: TimerHandle? = nil

local function cwd_of(pane: number): string?
	for _, info in tern.pane.list() do
		if info.pane == pane then
			return info.cwd
		end
	end
	return nil
end

-- Unmount unregisters the exact pane before the service releases its context.
local function refresh()
	for _, open in blocks do
		open.cx:render()
	end
end

-- Ticks once a second while a block is open and a command runs, so the
-- elapsed times move; stops by itself when either is no longer true.
local function schedule()
	if next(running) == nil or next(blocks) == nil then
		if tick ~= nil then
			tick:cancel()
			tick = nil
		end
		return
	end
	if tick ~= nil then
		return
	end
	tick = tern.timer(1000, function()
		tick = nil
		refresh()
		schedule()
	end)
end

-- The widget: how many commands run past the threshold now, on any pane of
-- this host. It renders here, where the commands run, so a window on another
-- machine shows this host's count; `tern.chrome.refresh()` renders it again
-- (from a hook, or from the timer below when a command crosses the
-- threshold) and windows hear only a changed view.
tern.chrome.widget("slow", {
	name = "Slow commands",
	description = "Commands running past the threshold on this host",
	icon = "clock",
	render = function()
		local now, limit = tern.now(), threshold()
		local lines: { string } = {}
		for _, run in running do
			if now - run.started >= limit and not common.interactive(run.line) then
				table.insert(lines, common.clip(run.line, 60))
			end
		end
		if #lines == 0 then
			return nil
		end
		table.sort(lines)
		return {
			text = `{#lines} slow`,
			tone = "accent",
			title = table.concat(lines, "\n"),
			command = "plugin.longrun.show",
		}
	end,
})

-- Renders the widget again when the command `run` of `pane` reaches the
-- threshold, if it still runs then: from a timer, no `cx` needed.
local function watch(pane: number, run: Run)
	local left = math.max(0, threshold() - (tern.now() - run.started))
	tern.timer(left, function()
		if running[pane] == run then
			tern.chrome.refresh()
		end
	end)
end

local function remember(record: Record)
	table.insert(slow, 1, record)
	while #slow > KEEP do
		table.remove(slow)
	end
	tern.kv.set("history", slow)
end

tern.on("command_started", function(ev: CommandStartedEvent, _cx: EffectCx)
	local run = { line = ev.line, cwd = ev.cwd, started = tern.now() }
	running[ev.pane] = run
	watch(ev.pane, run)
	schedule()
end)

tern.on("command_finished", function(ev: CommandFinishedEvent, cx: EffectCx)
	local run = running[ev.pane]
	running[ev.pane] = nil
	if ev.took_ms >= threshold() and not common.interactive(ev.line) then
		local cwd = if run then run.cwd else cwd_of(ev.pane)
		remember({ line = ev.line, cwd = cwd, took_ms = ev.took_ms, status = ev.status, at = os.time() })
		local line = common.clip(ev.line, 60)
		local took = common.duration(ev.took_ms)
		local where = if cwd then common.tilde(cwd, HOME) else nil
		if ev.status == 0 then
			cx:toast("success", string.format("%s finished in %s", line, took), where)
		else
			local sub = string.format("exit %d", ev.status) .. (if where then " · " .. where else "")
			cx:toast("error", string.format("%s failed after %s", line, took), sub)
		end
	end
	refresh()
	tern.chrome.refresh()
	schedule()
end)

tern.on("pane_exited", function(ev: PaneExitedEvent, _cx: EffectCx)
	running[ev.pane] = nil
	refresh()
	tern.chrome.refresh()
	schedule()
end)

-- Display strings requiring the host's local clock and filesystem conventions.
local function when(at: number): string
	if os.date("%Y-%m-%d", at) == os.date("%Y-%m-%d") then
		return os.date("%H:%M", at)
	end
	return os.date("%b %d %H:%M", at)
end

local function model(state: State)
	local now = tern.now()
	local runs = {}
	for _, run in running do
		if now - run.started >= 1000 and not common.interactive(run.line) then
			table.insert(runs, run)
		end
	end
	table.sort(runs, function(a: Run, b: Run) return a.started < b.started end)
	local active = {}
	for _, run in runs do
		table.insert(active, {run.line, if run.cwd then common.tilde(run.cwd, HOME) else "", common.duration(now-run.started)})
	end
	state.selected = math.clamp(state.selected, 1, math.max(1,#slow))
	local history, took = {}, {}
	for i, record in slow do
		table.insert(took, record.took_ms)
		table.insert(history, {
			if i == state.selected then "›" else "",
			record.line,
			if record.cwd then common.tilde(record.cwd, HOME) else "",
			common.duration(record.took_ms),
			if record.status == 0 then "ok" else string.format("exit %d", record.status),
			when(record.at),
		})
	end
	local selected = slow[state.selected]
	return {
		active = active, history = history, threshold = common.duration(threshold()),
		-- The chart's bars and the scrubber's position.
		took = took, selected = state.selected, thresholdMs = threshold(),
		nativeLeaves = {
			command = if selected and #selected.line <= 262144 then { kind = "code", lang = "sh", text = selected.line } else nil,
			-- No pane id or shell access. Tern's picker grants exactly the terminal the user shares.
			output = { kind = "terminal" },
		},
	}
end

local function copy(state: State, cx: BlockCx)
	local record = slow[state.selected]
	if record then
		cx:copy(record.line)
		cx:toast("info", "Copied", common.clip(record.line, 60))
	end
end

local function clear(state: State)
	table.clear(slow)
	tern.kv.set("history", nil)
	state.selected = 1
	refresh()
end

local function set_threshold(value: number)
	tern.kv.set("threshold_ms", math.clamp(math.round(value), STEP_MS, MAX_THRESHOLD_MS))
	refresh()
	-- The widget counts against the new threshold, now and as runs reach it.
	for pane, run in running do
		watch(pane, run)
	end
	tern.chrome.refresh()
end

local function nudge(delta: number)
	set_threshold(threshold() + delta)
end

tern.block.define("slow", {
	init = function(cx: BlockCx, _args: { string }, _saved: any): State
		blocks[cx.pane] = { cx = cx }
		schedule()
		return { selected = 1 }
	end,
	title = function(_state: State): string?
		return if #slow > 0 then string.format("Slow Commands (%d)", #slow) else "Slow Commands"
	end,
	model = model,
	unmount = function(_state: State, cx: BlockCx)
		blocks[cx.pane] = nil
	end,
	key = function(state: State, key: Key, cx: BlockCx): boolean?
		local press = key.text or key.name
		if key.name == "up" or press == "k" then
			state.selected = math.max(1, state.selected - 1)
		elseif key.name == "down" or press == "j" then
			state.selected = math.min(math.max(1, #slow), state.selected + 1)
		elseif key.name == "enter" then
			copy(state, cx)
		elseif press == "c" then
			clear(state)
		elseif press == "+" or press == "=" then
			nudge(STEP_MS)
		elseif press == "-" then
			nudge(-STEP_MS)
		else
			return false
		end
		return true
	end,
	event = function(state: State, ev: UiEvent, cx: BlockCx)
		if ev.ev == "click" then
			if ev.key == "copy" then copy(state,cx) elseif ev.key == "clear" then clear(state) end
		elseif ev.ev == "select" then
			-- A bar of the chart, by history index.
			local i = tonumber(ev.value)
			if i and slow[i] then
				state.selected = i
			end
		elseif ev.ev == "threshold" then
			local ms = tonumber(ev.value)
			if ms then set_threshold(ms) end
		elseif ev.ev == "shortcut" then
			local action = ev.value
			if action == "prev" then state.selected = math.max(1,state.selected-1)
			elseif action == "next" then state.selected = math.min(math.max(1,#slow),state.selected+1)
			elseif action == "copy" then copy(state,cx)
			elseif action == "clear" then clear(state)
			elseif action == "more" then nudge(STEP_MS)
			elseif action == "less" then nudge(-STEP_MS) end
		end
	end,
})
```

`window.luau`:

```lua
--!strict
-- longrun, window half: the "Show slow commands" command and its key, and a
-- status segment (the widget bar's Plugin segments widget) with the focused
-- pane's running command and how long it has been running, ticking once a
-- second.

local common = require("./common")

local BLOCK = "longrun.slow"
local ACTION = "plugin.longrun.show"
-- The segment appears once a command has run this long, so quick commands
-- don't flash it.
local SHOW_AFTER_MS = 1000

-- A command running in one of this window's panes.
type Run = {
	program: string,
	started: number, -- tern.now() when it started
}

-- Commands running now, by pane. Only commands this window half saw start:
-- one already running when the plugin loaded has no entry.
local running: { [number]: Run } = {}
-- The focused pane, refreshed from the current session on events and ticks.
local focused: number? = nil
-- The pending tick, while one is scheduled.
local tick: TimerHandle? = nil

local function show(cx: WindowCx)
	-- Focus a Slow Commands block this window already shows, else open one.
	for _, pane in cx.session:panes() do
		if string.find(pane.title, "^Slow Commands") then
			cx.layout:focus(pane.pane)
			return
		end
	end
	if cx:new_block(BLOCK, nil, "tab") == nil then
		cx:toast("error", "Slow Commands is unavailable", "The longrun host half isn't loaded on this host.")
	end
end

tern.command({
	id = "show",
	title = "Show slow commands",
	icon = "clock",
	run = show,
})

tern.bind(if tern.runtime.os == "macos" then "cmd+alt+shift+l" else "ctrl+alt+shift+l", ACTION)

-- A reload need not emit window_start or focus. Every event and timer gets
-- a fresh context; never retain one. Snapshots also detect shell exits that
-- supplied no command_finished prompt mark.
local function reconcile(cx: WindowCx)
	focused = cx.session:focused()
	local busy: { [number]: boolean } = {}
	for _, pane in cx.session:panes() do
		busy[pane.pane] = pane.busy == true
	end
	for pane in running do
		if not busy[pane] then
			running[pane] = nil
		end
	end
end

-- Exactly one timer while the focused pane has an observed running command.
local function schedule()
	if focused == nil or running[focused :: number] == nil then
		if tick ~= nil then
			tick:cancel()
			tick = nil
		end
		return
	end
	if tick ~= nil then
		return
	end
	tick = tern.timer(1000, function(cx: WindowCx?)
		tick = nil
		reconcile(cx :: WindowCx)
		-- Refresh even when reconciliation removed the run, to erase its
		-- last cached segment before stopping the clock.
		tern.chrome.refresh()
		schedule()
	end)
end

tern.on("window_start", function(cx: WindowCx)
	reconcile(cx)
	schedule()
end)

tern.on("focus", function(_ev: FocusEvent, cx: WindowCx)
	reconcile(cx)
	schedule()
end)

tern.on("command_started", function(ev: CommandStartedEvent, cx: WindowCx)
	reconcile(cx)
	if not common.interactive(ev.line) then
		running[ev.pane] = { program = common.program(ev.line) or ev.line, started = tern.now() }
	end
	-- Drop any cached answer from an earlier run with the same input.
	tern.chrome.refresh()
	schedule()
end)

tern.on("command_finished", function(ev: CommandFinishedEvent, cx: WindowCx)
	running[ev.pane] = nil
	reconcile(cx)
	tern.chrome.refresh()
	schedule()
end)

tern.on("pane_closed", function(ev: PaneLifecycleEvent, cx: WindowCx)
	running[ev.pane] = nil
	reconcile(cx)
	tern.chrome.refresh()
	schedule()
end)

-- Whole seconds under a minute, then as `common.duration` writes them.
local function elapsed(ms: number): string
	if ms < 60000 then
		return string.format("%ds", ms // 1000)
	end
	return common.duration(ms)
end

-- The formatter's answer depends on the clock, which is not part of its
-- input ({pane, cwd, program, title, busy}), so Tern would keep showing its first
-- answer: the timer above calls `tern.chrome.refresh()` to drop it.
tern.chrome.status(function(pane: PaneInfo): { StatusSegment }?
	-- busy changes the formatter input even if program/title happen to stay
	-- identical (for example a command that runs the login shell itself).
	if not pane.busy then
		running[pane.pane] = nil
		schedule()
		return nil
	end
	local run = running[pane.pane]
	if run == nil then
		return nil
	end
	local ms = tern.now() - run.started
	if ms < SHOW_AFTER_MS then
		return nil
	end
	return {
		{
			text = string.format("%s · %s", run.program, elapsed(ms)),
			icon = "clock",
			tone = "muted",
			command = ACTION,
		},
	}
end)
```
