---
title: "事件"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/events"
published: true
---

`tern.on(name, fn)` 为某个事件订阅一个处理器。两个上下文的事件集是分开的：host 事件描述一台机器上运行的面板，由那里的 host 半边听到；window 事件描述一个 Tern 窗口显示的内容，由该窗口中的 window 半边听到。本页列出每个事件及其负载、何时触发以及以何种顺序触发。

注册调用本身见 [Host API](/notes/tern/reference/api-host/#ternon) 和 [Window API](/notes/tern/reference/api-window/#ternon)。

## 选择哪一侧

若干事件在两个上下文中以同一个名字存在。它们从不同的位置描述同一件事：

| | Host 事件 | Window 事件 |
| --- | --- | --- |
| 谁听到 | 运行该面板的机器上的 host 半边 | 每个显示该面板的窗口中的 window 半边 |
| 覆盖的面板 | 该 host 上的每个面板，无论哪些窗口显示它，或没有窗口显示 | 该窗口会话中的每个面板，无论哪个 host |
| 没有窗口打开时是否触发 | 是（守护进程持续运行） | 否 |
| 运行在 | 插件的工作线程，2 秒预算 | 窗口的 UI 线程，50 ms 预算 |
| `cx` | [Effect cx](/notes/tern/reference/api-host/#effect-cx)：面向该面板所在窗口的 toast、open、copy | [Window cx](/notes/tern/reference/api-window/#window-cx)：会话、布局、命令 |
| 面板 id | host 自己的 id，即 `tern.pane.write` 接受的 | 窗口的 id，带远程 host 的标记（[Pane and tab ids](/notes/tern/reference/api-window/#pane-and-tab-ids)） |

与机器绑定的工作（记录命令历史、写入面板、运行本地工具）用 host 事件；与用户所见绑定的工作（重排面板、改标题、只在当前窗口弹 toast）用 window 事件。开两个窗口的 window 半边，每个 window 事件在每个窗口各听到一次。

## Host 事件

| 事件 | 处理器 | 负载 |
| --- | --- | --- |
| `command_started` | `(ev, cx)` | `{pane: number, line: string, cwd: string?}` |
| `command_finished` | `(ev, cx)` | `{pane: number, line: string, status: number, took_ms: number}` |
| `cwd` | `(ev, cx)` | `{pane: number, path: string}` |
| `title` | `(ev, cx)` | `{pane: number, title: string}` |
| `pane_exited` | `(ev, cx)` | `{pane: number, status: number}` |
| `process_exit` | `(ev, cx)` | 见 [`unload` 和 `process_exit`](#unload-and-process_exit) |
| `widget_action` | `(ev, cx)` | `{widget: string, row: string, act: string, value: number?, window: string?}`；见 [`widget_action`](#widget_action) |
| `message` | `(ev, cx) -> any` | `{data: any, window: string?}`，配 `ev:reply(value)`：来自插件 window 半边（`cx.hosts:send`）的一条消息；见 [Messages from the window half](/notes/tern/reference/api-host/#messages-from-the-window-half) |
| `unload` | `(cx)` | 无 |
| `spawn` | `(spec) -> spec?` | 见 [The spawn filter](#the-spawn-filter) |
| `reopen` | `(ev) -> string?` | 见 [The reopen filter](#the-reopen-filter) |
| `locale` | `(ev)` | `{locale: string, prev: string, dir: "ltr" \| "rtl"}` |

任何其他名字会抛出 `tern.on: unknown host event "<name>" (spawn, reopen,
command_started, command_finished, cwd, title, pane_exited, process_exit,
widget_action, message, unload, locale)`。

### `command_started`

该 host 上某个面板里的 shell 开始运行一条命令行：shell 集成报告了 OSC 133;C。没有 shell 集成的面板从不触发它。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该面板 |
| `line` | shell 报告的命令行 |
| `cwd` | 此刻面板的工作目录，来自它最近一次的 OSC 7 报告；shell 从未报告过时为 `nil` |

### `command_finished`

命令行结束（OSC 133;D）。只在同一个面板已发生过 `command_started` 之后触发；没有开始就结束的被忽略。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该面板 |
| `line` | 命令行，同 `command_started` |
| `status` | shell 报告的退出状态 |
| `took_ms` | 从开始报告到结束报告的毫秒数，由 host 计量 |

### `cwd`

面板的 shell 报告了新的工作目录（OSC 7）。同一目录的重复报告不触发；没有可用路径的报告也不触发。运行某个命令、其 shell 从不报告目录的面板（agent block）改为跟随它的程序：Tern 每隔几秒、以及程序设置标题时，读取程序的工作位置，位置移动时触发 `cwd`（macOS 和 Linux）。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该面板 |
| `path` | 新目录，绝对路径 |

### `title`

面板的程序设置了它的标题（OSC 0 或 2），或它的图标标题（OSC 1）。重复设置同样的标题不触发。只有图标标题变化时触发一次，`title` 不变。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该面板 |
| `title` | 变化后面板的标题（可以是 `""`） |

### `pane_exited`

该 host 上某面板的程序退出：一个 shell、面板运行的一条命令，或结束的插件 block。每个面板触发一次，在 host 注意到退出时。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该面板 |
| `status` | 退出状态（插件 block 的 `cx:exit` 码，失败时为 `1`） |

### `locale`

在 host 更改其活动语言标签时触发，不在启动时触发。`ev.locale` 是新标签，`ev.prev` 是之前的标签，`ev.dir` 是新的阅读方向（`"ltr"` 或 `"rtl"`）。处理器内部对 [`tern.i18n`](/notes/tern/reference/api-shared/#localization) 的调用已在使用新语言。投递完该事件后，host 会重渲染该插件的小部件和打开的 block。

### 投递与顺序

- host 把每个事件发给每个插件的工作线程；没有该事件处理器的插件忽略它。每个工作线程按顺序处理自己的队列，所以一个插件看到的同一面板的事件是按发生顺序排列的。
- 工作线程并行运行。不同插件的处理器并发运行，相互之间没有定义的顺序。
- 同一插件内，同一事件的处理器按注册顺序运行。它们收到相同的负载表和相同的 `cx`：一个处理器对某字段的修改对下一个可见。
- 抛出错误的处理器在显示该面板的窗口中报告为 "Plugin *name*: *event* failed"，下一个处理器仍然运行。触发预算的处理器会停用该插件中该事件的所有处理器，直到下次重载（[Runtime](/notes/tern/concepts/runtime/#a-tripped-budget)）。
- 事件在其他对工作线程的请求之间处理：block 的一次按键和排在它前面的 `command_finished` 按到达顺序处理。
- 面板在哪里运行决定由谁发出：会话守护进程为它的面板发出这些事件；不经守护进程自己运行面板的窗口为它的本地面板自行发出。iOS 不运行 host 半边，所以那里不触发任何 host 事件。

## The spawn filter

```lua
tern.on("spawn", function(spec)
	spec.env.EDITOR = "nvim"
	return spec
end)
```

`spawn` 不是通知：它是对该 host 即将启动的每个进程面板（shell，以及带命令启动的面板）的同步过滤器。插件 block 不被过滤。处理器收到一个 `SpawnSpec`，返回一个替代使用的 spec，或返回 `nil` 保持原样。

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `program` | `string` | 要运行的程序 |
| `args` | `{ string }` | 它的参数 |
| `cwd` | `string?` | 工作目录 |
| `env` | `{ [string]: string }` | Tern 在继承的环境之上叠加的变量 |

返回的表逐字段读取：

| 返回的字段 | 效果 |
| --- | --- |
| `program`, `args` | 替换旧值；缺席则保持 |
| `cwd` | 当它指名一个存在的目录时替换目录（开头的 `~` 会被展开）；缺席、或不是目录时，保持面板的目录 |
| `env` | 变量的完整集合：缺失的名字被移除，已存在的名字保持其位置，新名字按排序跟在后面。缺席则全部移除 |

修改并返回你收到的表，而不是另造一个不完整的表。

语义：

- 只询问注册了 `spawn` 处理器的插件。插件按 id 顺序运行；每个看到的都是前一个返回的 spec。
- 同一插件内，它的多个 `spawn` 处理器按注册顺序运行，各自收到上一个处理器的结果。
- 每个插件的回答至多等 50 ms。请求排在该插件工作线程正在做的事后面，忙碌的工作线程可能错过窗口。迟到的回答被丢弃，spec 保持该插件介入之前的样子，host 记录 `plugin spawn filter took over 50 ms;
  skipped`。处理器本身仍在 2 秒预算内运行到完成。
- 返回了不是表或 `nil` 的东西的处理器，会被报告为 `spawn must return a spec table or nil, got <type>`；字段类型错误的表以转换错误报告。两种情况下该处理器的结果都被忽略。`spawn` 失败在该 host 的每个窗口弹出 toast。

见 [Host Hooks and the Spawn Filter](/notes/tern/guides/hooks/)。

## The reopen filter

```lua
tern.on("reopen", function(ev)
	local sandbox = ev.line and string.match(ev.line, "^sandbox %-[kp] ")
	if sandbox and ev.command == "omp" then
		return sandbox .. ev.command
	end
	return nil
end)
```

`reopen` 是对 Tern 重新打开 agent 会话所用命令的同步过滤器：当会话守护进程的重启（崩溃、更新、重启机器）或 Reopen closed tab 恢复一个当时正在运行 omp 或 `tern acp` 会话的面板时，以及当某个会话的 `/fork` 打开一个自己的面板时。Tern 会运行（或在 shell 的第一个提示符处输入）命令、然后是标志和会话：
`omp --restore '/…/session.jsonl'`。Tern 无法区分你在某个包装器里运行的会话（`sandbox -k omp`）和会话自己的命令，所以需要过滤器把它补回去。

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `pane` | 运行会话的面板：重启后重新启动的面板、在原位重新打开的面板，或 fork 所复制的面板 |
| `cwd` | `string` | 它打开时所在的目录 |
| `shell` | `string` | 面板的 shell（`/bin/zsh`），命令以它的语法书写 |
| `agent` | `"omp" \| "acp"` | omp，或一个 `tern acp` 会话 |
| `session` | `string` | omp 的会话文件，或 `tern acp` 会话的 `<agent>:<session>` |
| `how` | `"resume" \| "restore" \| "fork"` | 跟在命令后面的标志：omp 认识时是 `--restore`，否则 `--resume`，fork 时是 `--fork` |
| `command` | `string` | Tern 在标志之前运行的东西：在输入过它的 shell 里是 `omp`，agent 面板是它自己的命令，或 `tern acp` |
| `line` | `string?` | 面板的 shell 当时正在运行的命令行（`sandbox -k omp --model x`）；未知时为 `nil`，比如 agent 面板 |

返回替代 `command` 运行的命令，或 `nil` 保持原样。Tern 会追加标志和会话，并按该 shell 的方式加引号，所以结果只是位于它们之前、按 `shell` 书写的部分：给需要引号的词加上引号。

- agent 面板保持它运行过的命令：一次重启运行了你的结果之后，下一次重启会把那个结果作为 `command` 交给你。添加之前先检查你的包装器是否已经在里面。`tern acp` 会话永远以 `tern acp` 的形式出现。
- 只询问注册了 `reopen` 处理器的插件，按 id 顺序，各自看到前一个返回的命令；同一插件的多个处理器按注册顺序运行。
- 每个插件有 50 ms 回答，与 `spawn` 相同；迟到的回答被丢弃，host 记录 `plugin reopen filter took over 50 ms;
  skipped`。
- 不是字符串或 `nil` 的结果被报告为 `reopen must return a command line or nil, got <type>`；空字符串，或含换行或其他控制字符的字符串，被报告为 `reopen must return a non-blank command line without control characters`。无论哪种，Tern 的命令都保持不变。
- 只有会话守护进程重新打开会话，所以过滤器从不在自己运行面板的窗口中运行，也不在 iOS 上运行。

## `unload` 和 `process_exit`

两个上下文都有这两个事件。它们让一个监管长时间运行程序（`tern.process.run`、`tern.process.spawn`）的插件在重载之间继续掌控它。

```lua
-- The server writes its pid to server.pid (in the plugin folder).
tern.process.run({"sh", "-c", "echo $$ > server.pid; exec ./server"}, function(r)
	tern.log.warn("server ended with " .. r.status)
end)

tern.on("unload", function(cx)
	-- Stop it before the reloaded plugin starts a new one.
	tern.process.run({"sh", "-c", "kill $(cat server.pid)"}, function() end)
end)

tern.on("process_exit", function(ev, cx)
	-- The server the previous VM started ended after that VM was gone.
	tern.log.warn("server " .. ev.pid .. " ended with " .. ev.status)
end)
```

`unload` 恰好在一次重载替换该插件的虚拟机之前，或插件被关闭时运行，预算为该上下文的通常预算（host 上 2 秒，window 中 50 ms）。它在每次重载时运行：`tern plugin reload`、被链接插件的文件夹下的变更、偏好设置，或关闭它的开关。守护进程退出或原地升级时不运行，窗口关闭时也不运行。

`tern.process.run` 或 `tern.process.spawn` 的子进程不随启动它的虚拟机一起结束：它继续运行，它的 `timeout_ms` 也是；被 spawn 的子进程的 stdin 被关闭，其输出被读取后丢弃。子进程结束时虚拟机还在，其回调照常运行。虚拟机已不在（一次重载替换了它，或守护进程原地升级），回调随它而去，插件的新虚拟机会在相同的上下文和窗口中以 `process_exit` 听到结束。被关闭又重新开启的插件会听到这期间发生的结束（每个插件至多 64 个）。负载：

| 字段 | 含义 |
| --- | --- |
| `pid` | 子进程的进程 id |
| `status` | 退出码；被杀死（超时）或因信号结束时为 `-1` |
| `stdout` | 它写到标准输出的最后 64 KiB |
| `stderr` | 它写到标准错误的最后 64 KiB |
| `timed_out` | 它的 `timeout_ms` 杀死了它时为 `true` |

## Window 事件

| 事件 | 处理器 | 负载 |
| --- | --- | --- |
| `window_start` | `(cx)` | none |
| `focus` | `(ev, cx)` | `{pane: number, tab: number}` |
| `pane_created` | `(ev, cx)` | `{pane: number}` |
| `pane_closed` | `(ev, cx)` | `{pane: number}` |
| `tab_created` | `(ev, cx)` | `{tab: number}` |
| `tab_closed` | `(ev, cx)` | `{tab: number}` |
| `command_started` | `(ev, cx)` | `{pane: number, line: string}` |
| `command_finished` | `(ev, cx)` | `{pane: number, line: string, status: number, took_ms: number}` |
| `cwd` | `(ev, cx)` | `{pane: number, path: string}` |
| `title` | `(ev, cx)` | `{pane: number, title: string}` |
| `agent_state` | `(ev, cx)` | `{pane: number, old: string?, new: string}` |
| `agent_finished` | `(ev, cx)` | `{pane: number, result: "done" \| "failed" \| "exited" \| "closed"}` |
| `float_moved` | `(ev, cx)` | `{pane: number, tab: number, over: number, corner: string?, stashed: string?, docked: string?}` |
| `session_ended` | `(ev, cx)` | `{session: number, name: string, shown: boolean}` |
| `budget` | `(ev, cx)` | `{hook: string, state: "paused" \| "resumed", ms: number?, paused_ms: number?}` |
| `canvas_action` | `(ev, cx) -> boolean?` | `CanvasAction`: `{pane, owner, act, node, item?, value?, mods?, text?, title?, about?}` |
| `canvas_resized` | `(ev, cx)` | `CanvasResized`: `{pane, owner, node, sizes}` |
| `widget_action` | `(ev, cx) -> boolean?` | `{widget: string, row: string, act: string, value: number?}`；见 [`widget_action`](#widget_action) |
| `annotation` | `(ev, cx) -> boolean?` | `{pane: number, id: string, act: "click" \| "enter" \| "leave"}`；见 [`annotation`](#annotation) |
| `notification_action` | `(ev, cx)` | `{id: string, pane: number?}`；见 [`notification_action`](#notification_action) |
| `editor_hover` | `(ev, cx)` | `EditorHover`: `{pane, host, path, uri, language?, revision, byte, word, position, range}`，配 `ev:read()` 和 `ev:reply(markdown)`；见 [`editor_hover`](#editor_hover) |
| `process_exit` | `(ev, cx)` | 见 [`unload` 和 `process_exit`](#unload-and-process_exit) |
| `unload` | `(cx)` | None |

任何其他名字会抛出 ``tern.on: unknown window event `<name>` ``。

### `window_start`

每个插件在每个窗口运行一次，在该窗口的会话安定下来之后：已恢复保存的标签页，或第一个标签页已启动。它是那些必须看见自己添加的标签页的工作区设置代码的安放之处。在本窗口中已经运行过它的插件，重载不会让它再运行一次；之后安装或启用的插件则会得到它。它只接收 `cx`。见
[Layout and Workspaces](/notes/tern/guides/layout/#a-workspace-at-launch)。

### `focus`

窗口活动标签页的焦点面板变了：一次点击、一个按键、一次标签页或会话切换、一次拆分、一次关闭。它按面板去重：只有与上一个 `focus` 点名的面板不同时才触发，所以再次聚焦已经聚焦的面板，或把它移到另一个标签页而焦点保持，都不触发（`tab` 不参与比较）。窗口处于没有活动标签页的状态时不触发任何东西；下一个获得焦点的面板再次触发，即使它就是上次点名的那个。

| 字段 | 含义 |
| --- | --- |
| `pane` | 新获得焦点的面板 |
| `tab` | 它所在的标签页 |

窗口获得或失去系统焦点不是 `focus` 事件。

### `pane_created`, `pane_closed`

该窗口添加任何种类的面板时触发 `pane_created`：新标签页、拆分、从面板（palette）启动的面板、插件 block、来自 `cx.layout` 的面板，以及每个原生 block（浏览器，包括 picture-in-picture 的 `tern browser` 打开的画中画、文件、git、数据库、notebook、board、canvas、进程、screen、profile 和 Carly block）。
该窗口关闭的每个面板触发 `pane_closed`，包括被关闭标签页的每个面板。从守护进程到达的面板和标签页（窗口接入时恢复的，或同一会话上由另一个窗口创建的）不触发 `pane_created` 或 `tab_created`。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该面板 |

### `tab_created`, `tab_closed`

本窗口中一个标签页打开或消失，包括把一个面板移进自己的标签页而造成的标签页，以及它唯一的面板移走后随之消失的标签页。关闭标签页先触发 `tab_closed`，然后是其面板的 `pane_closed`。

| 字段 | 含义 |
| --- | --- |
| `tab` | 该标签页 |

### `command_started`, `command_finished`

与同名的 host 事件一样，只是针对本窗口会话中的每个面板（本地或远程），但 `command_started` 里没有 `cwd`。需要时用 `cx.session:panes()` 读取面板的目录。`took_ms` 由窗口计量，从它看到的开始报告到结束报告。

### `cwd`, `title`

与同名的 host 事件一样，针对本窗口会话中的每个面板。远程面板的 `path` 是其 host 上的路径。

### `agent_state`

某个 agent block 的状态变了，如 `cx.agents:list()` 所报告：`working`、`waiting_input`（一个问题或权限提示在等待，或一个提示无法送达）、`idle` 或 `exited`。每次变化触发一次，对该窗口每个会话中的 agent。窗口在一次渲染之后比较状态，至多每 250 ms 一次，且仅当有插件在监听：加载后的第一次比较只是学习各状态，一次在两次查看之间即回退的变化不触发任何东西。自上次查看以来才出现的 agent 以 `old` 为 `nil` 触发。已关闭的 agent 改为触发 `agent_finished`。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该 agent 的面板 |
| `old` | 上次查看时的状态（`nil` 表示此后新出现） |
| `new` | 现在的状态 |

### `agent_finished`

某个 agent block 的一轮结束，或该 agent 结束了。在一个提示正等待 agent 时结束的一轮不被报告。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该 agent 的面板 |
| `result` | agent 报告的 `"done"` 或 `"failed"`；其程序退出时为 `"exited"`，程序还在运行时其 block 被关闭则为 `"closed"` |

### `float_moved`

用户放开了他们拖动或甩出去的浮动 block（画中画），无论它是否移动过：每次放开一次，在 Tern 把它吸附到位之后。浮动块总是落在它所悬浮 block 的某个角，滑出某条边成为边缘标签，或停靠进拆分树。用键盘、菜单或 `cx.layout:float` 移动浮动块不触发它，用它的把手调整大小也不触发。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该浮动 block |
| `tab` | 它所在的标签页 |
| `over` | 它现在悬浮其上的 block，或它停靠在旁边的 block |
| `corner` | 它吸附到 `over` 的哪个角：`"tl"`、`"tr"`、`"bl"` 或 `"br"`；停靠时为 `nil` |
| `stashed` | 从那条边滑出时为 `"left"` 或 `"right"`（它保留 `corner` 以便回来）；否则 `nil` |
| `docked` | 停靠到 `over` 那一侧的树中、不再浮动时为 `"left"`、`"right"`、`"up"` 或 `"down"`；否则 `nil` |

### `session_ended`

本窗口的一个会话消失了：在本窗口中关闭（Close session、`cx.sessions:close`）、由一个以 `--end-on-success` 启动且程序以状态 0 退出的 block 结束，或被同一会话上的另一个窗口或 `tern kill session` 关闭。本窗口关闭它时，事件在其 `tab_closed` 和 `pane_closed` 之后触发。当 Close empty sessions（Settings › Sessions › Closing，`close_empty_sessions`，默认开启）开着，且该会话既没被锁定也没持有停靠面板时，关闭会话的最后一个标签页也会结束该会话并触发本事件；该选项关闭时会话保持原样、空空如也，什么也不触发。关闭窗口唯一的会话会把它留着打开且为空，什么也不触发；host 断开连接也不结束它的会话。

当结束的会话正是窗口当前显示的会话，窗口会显示它之前显示的那个（仍存在的最近一个），否则显示列表里的下一个；处理器运行时 `cx.sessions:current()` 已经指向它。

| 字段 | 含义 |
| --- | --- |
| `session` | 该会话的 id，即 `cx.session:sessions()` 给出的 |
| `name` | 它的名字 |
| `shown` | 会话结束时窗口正显示着它 |

### `budget`

本插件自己的某个钩子超出预算并被暂停，或其暂停结束（[Runtime, Budgets, and JIT](/notes/tern/concepts/runtime/#a-tripped-budget)）。只有该钩子所属的插件在触发它的窗口听到它。host 半边的暂停不在这里投递；`tern plugin list` 会显示它们。

| 字段 | 含义 |
| --- | --- |
| `hook` | 该钩子（`timer`、`command <id>`、`status` 等） |
| `state` | `"paused"` 或 `"resumed"` |
| `ms` | 它超出预算多远（仅 `paused`） |
| `paused_ms` | 它暂停多久（仅 `paused`） |

### `canvas_action`

在本插件拥有的 canvas 中的自定义点击或拖拽放开（[Canvas cx](/notes/tern/reference/api-window/#canvas-cx)），发生在它所在的窗口。只有所有者的处理器运行，按注册顺序，第一个真值返回会消费该动作；都没有时，窗口弹出 toast `Nothing handles “<act>” here`。
`cx.session:event(pane, {ev = "action", id = node, act = name})` 在调用它的处理器返回之后，不经指针投递同一个动作；`id` 是动作节点的 id，而 `text`、`title` 和 `about` 从调用留下的 canvas 状态读取，包含刚刚做出的更新。切换、选择和 Tern 自己的动作（`copy`、`open`、
`zoom`）从不到达，除了那种没有东西可折叠、打开或缩放的 `toggle`、`open` 或 `zoom`，它们作为自定义动作到达。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该 canvas 面板 |
| `owner` | 打开它的插件 id |
| `act` | 动作名 |
| `node` | 动作节点的 id：重排时是容器，落下时是目标 |
| `item` | 存在时的 item id，包括重排或落下时被移动子项的 id |
| `value` | 提供后缀的点击时 `=` 之后的部分；重排时新的从 0 起算的索引，落下时为 `"before"` / `"after"` |
| `mods` | 按住的修饰键，如有 |
| `text` | 动作节点的文本 |
| `title`, `about` | canvas 的标题和用途说明 |

### `canvas_resized`

用户放开了他们在本插件拥有的 canvas 中拖动的 `split` 把手（[Canvas cx](/notes/tern/reference/api-window/#canvas-cx)），或双击把手恢复到该拆分的 `sizes`，且面板移动了；发生在它们所在的窗口，每次放开一次。所有者的每个处理器都运行。届时 canvas 已把新的份额保留为该拆分的 `sizes`：`cx.canvas:get(ev.pane)` 可读到它们，canvas 重建时该拆分也保留它们。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该 canvas 面板 |
| `owner` | 打开它的插件 id |
| `node` | 该拆分的 id，与点击所报告的相同 |
| `sizes` | 每个面板一份份额，按绘制（已应用最小值），总和为 1 |

### `widget_action`

点击本插件某个小部件卡片某行上的按钮，或某行的滑块被放手时的值（[`tern.chrome.widget`](/notes/tern/reference/api-window/#widget-cards)），发生在任一半边。它到达提供该小部件的那一半边：提供该小部件时是点击窗口中的 window 半边，否则是卡片所显示视图所属 host 上的 host 半边（提供该小部件时是焦点面板的 host，否则是第一个提供它的 host）。只有该插件的处理器运行，按注册顺序。在 window 半边，第一个真值返回取得该点击，都没有时窗口弹出 `Nothing handles “<act>” here`。在 host 半边，每个处理器都运行；它的 `cx` 效果发往点击的窗口，host 知道时会用 `ev.window` 点名那个窗口的键。

| 字段 | 含义 |
| --- | --- |
| `widget` | 插件内该小部件的 id |
| `row` | 该行的 `id` |
| `act` | 按钮的 `id`；该行的滑块为 `"change"` |
| `value` | 该行滑块停下的档位；按钮时为 `nil` |
| `window` | host 半边：点击窗口的键，如已知 |

接入到一个 Tern 早于 widget 动作的 host 的窗口，显示该 host 小部件的按钮时是禁用状态；早于卡片滑块的 host，其小部件的滑块同样如此。

### `annotation`

阅读器在本窗口中对本插件的某条笔记（[`cx.session:annotate`](/notes/tern/reference/api-window/#annotations)）做了动作：在它的文本上一次未选中任何东西的普通点击，或在其徽标上，或指针进入或离开它。只有该插件的处理器运行，按注册顺序；第一个真值返回会停止其余的。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该笔记所在的面板 |
| `id` | 该笔记的 `id` |
| `act` | `"click"`、`"enter"` 或 `"leave"`（指针从一个笔记移到另一个笔记上时，先投递前者的 `leave`，再投递后者的 `enter`） |

### `notification_action`

点击本插件的某条系统通知（[`cx:notify`](/notes/tern/reference/api-window/#system-notifications)），发生在发布它的窗口。此时 Tern 已经回到前台，如果该通知的 `pane` 仍开着就在那个面板上。只有该插件的处理器运行，按注册顺序。

| 字段 | 含义 |
| --- | --- |
| `id` | 发布时给出的 `id`（没给则为 `""`） |
| `pane` | Tern 回到前台所在的 block；通知没有点名面板、或它已关闭时缺席。 |
### `editor_hover`

指针在原生文件编辑器的某个词上停留（约 350 ms），或 Hover 命令在光标处运行，在该窗口中。每个插件的处理器都听到它，按插件 id 再按注册顺序。位置从零计数且 `character` 按 UTF-16 代码单元计数，与语言服务器一致，所以 `position` 和 `range` 可以原样放进 `textDocument/hover` 请求。

| 字段 | 含义 |
| --- | --- |
| `pane` | 该文件面板 |
| `host`, `path`, `uri` | 该文件的 host 名、它在那个 host 上的绝对路径，以及它的 `file://` URI |
| `language` | 它的语言服务器语言 id（`rust`、`swift`），Tern 认识时 |
| `revision` | 该位置所属的文本版本 |
| `byte` | 指针之下的字节偏移 |
| `word` | 指针之下的词：字母、数字和 `_` |
| `position` | 指针之下的 `{line, character}` |
| `range` | `{start, ["end"]}`：该词的开始和结束处 |

`ev:read()` 返回编辑器的全部文本，包括未保存的更改；文本一旦变化就返回 nil。`ev:reply(markdown)` 在 Tern 的悬浮卡片中显示 `markdown`，锚定在该词上，并返回 true。只有第一个回复有效，它会替换语言服务器的文档。处理器可以稍后回复，从一个 `tern.process.run` 回调、一个定时器或一次 `cx` 调用中，只要悬浮还现行：指针一旦离开该词、文本变化或面板关闭，`ev:reply` 返回 false，什么也不显示。空白的回复也返回 false。不回复即弃权；语言服务器的卡片照常显示。该卡片从不移动光标或抢走焦点。

```lua
tern.on("editor_hover", function(ev, cx)
	if ev.language ~= "swift" then
		return
	end
	tern.process.run({ "my-hover", ev.path, tostring(ev.position.line),
		tostring(ev.position.character) }, {}, function(result)
		if result.status == 0 then
			ev:reply(result.stdout)
		end
	end)
end)
```

只要有插件在监听 `editor_hover`，即使语言服务器未开启，文件编辑器也会报告指针停留的位置。

### 投递与顺序

- 窗口按顺序投递事件，每轮至多 64 个。对每个事件，插件按 id 顺序运行，处理器按注册顺序运行。每个处理器拿到一个全新的 `cx`。重载一个插件会取消它的待投递项，而不影响其他插件。
- 窗口至多保留 512 个有待监听者的事件。溢出时它先保留 focus 和生命周期事件，然后是 shell 命令，然后是每个面板最新的 title 和工作目录。旧的生命周期和命令事件在其组内优先。被保留的事件仍按其原顺序到达。窗口把被丢弃的 focus、生命周期和命令事件记入日志。title 和目录变化可以被静默合并或丢弃。
- 由处理器造成的事件（通过 `cx.layout` 做的拆分、通过 `cx:command` 关闭的标签页）被排队，在当前这批之后、下一轮投递；处理器绝不会在处理器内部被重入。
- 窗口没有已加载的 window 半边时发生的事件被丢弃，不留待以后。
- 抛出错误的处理器在本窗口弹出 "Plugin *name*: *event* failed"；下一个处理器仍然运行。50 ms 预算的一次触发会暂停该插件中该事件的处理，仅在该窗口（5 秒，持续触发则更久）；暂停期间的事件被跳过。
- Web 客户端不运行 Lua；它的窗口什么都听不到。

## 相关页面

- [Host Hooks and the Spawn Filter](/notes/tern/guides/hooks/)，含成型的 host 示例。
- [Layout and Workspaces](/notes/tern/guides/layout/#window-events)，含 window 示例。
- [Limits](/notes/tern/reference/limits/)，预算与等待。
