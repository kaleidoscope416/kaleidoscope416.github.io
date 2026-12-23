---
title: "宿主 API"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/api-host"
published: true
---

宿主上下文在每个插件一个工作线程上运行 `host.luau`，机器的
面板就在那里运行：在会话守护进程内，或在无
守护进程服务其面板时在某个窗口内。它拥有插件块、命令透镜、带 spawn 过滤器的宿主事件、
向面板写入，以及在每个附属窗口中显示宿主
状态的小部件。每一次调用都有 2 秒预算（一个
小部件的 `render`，4 ms）。工作线程所在位置见[架构](/notes/tern/concepts/architecture/)，
重载对运行中的块和透镜做什么见
[生命周期与重载](/notes/tern/concepts/lifecycle/)。

处理器通过 `cx`（render、save、exit、frame、
blob、toast、open、copy）以及通过 `tern.pane.write` 发出的请求会排队，并在处理器返回之后应用，因此没有
处理器运行在另一个处理器之内。

## `tern.block.define`

```lua
tern.block.define: (id: string, def: BlockDef<any>) -> ()
```

实现块类型 `id`，`plugin.toml` 必须在
`[[blocks]]` 表中声明它。该块的 kind 是 `<plugin>.<id>`；其表面角色是
`plugin.<plugin>.<id>`。

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `string` | 本插件的一个 `[[blocks]]` `id` |
| `def` | `BlockDef<S>` | 下面的处理器 |

抛出：

- `tern.block.define: block "<id>" is not declared in plugin.toml`；
- ``tern.block.define: <id>: `init` must be a function``（`view`
  同样）；
- `tern.block.define: <id>: unknown feature "<name>" (edit, undo, send)`；
- `tern.block.define: <id>: unknown mode "<x>" (screen, inline)`；
- ``tern.block.define: <id>: `chat` must be a boolean, not <type>``；
- `tern.block.define: <id>: unknown font "<x>" (mono, sans)`。

以相同的 `id` 再次调用会为之后启动的块替换定义。清单中
声明且在入口结束时仍未定义的块使插件失败：`block <id> is declared in plugin.toml
but not defined with tern.block.define`。

### `BlockDef`

```lua
type BlockDef<S> = {
	init: (cx: BlockCx, args: { string }, saved: any) -> S,
	view: ((state: S, cx: BlockCx) -> BlockView)?,
	model: ((state: S, cx: BlockCx) -> any)?,
	unmount: ((state: S, cx: BlockCx) -> ())?,
	title: ((state: S) -> string?)?,
	key: ((state: S, key: Key, cx: BlockCx) -> boolean?)?,
	event: ((state: S, ev: UiEvent, cx: BlockCx) -> ())?,
	features: { "edit" | "undo" | "send" }?,
	mode: ("screen" | "inline")?,
	chat: boolean?,
	font: ("sans" | "mono")?,
	resize: ((state: S, cols: number, rows: number, cx: BlockCx) -> ())?,
	save: ((state: S) -> any)?,
}

type BlockView = {
	main: Node?,
	dock: Node?,
	layer: Node?,
}
```

| 字段 | 必需 | 调用时机 | 钩子名 |
| --- | --- | --- | --- |
| `init(cx, args, saved)` | 是 | 块启动时、重载后、守护进程重启后 | `<id>.init` |
| `view(state, cx)` | 无 `ui` 时 | 处理器或 `cx:render()` 更新视图之后 | `<id>.view` |
| `model(state, cx)` | 有 `ui` 时 | 返回可序列化数据供 UI 包使用，代替 `view` | `<id>.model` |
| `unmount(state, cx)` | 否 | 关闭、退出或包重载时 | `<id>.unmount` |
| `title(state)` | 否 | 渲染之后 | `<id>.title` |
| `key(state, key, cx)` | 否 | 每次按键和粘贴；对没有改变任何东西的键精确返回 `false` | `<id>.key` |
| `event(state, ev, cx)` | 否 | 视图节点的每个用户事件 | `<id>.event` |
| `resize(state, cols, rows, cx)` | 否 | 面板的单元格尺寸变化时（没有它，块仍会重新渲染） | `<id>.resize` |
| `save(state)` | 否 | 每个处理器之后（返回 `false` 的 `key` 之后除外），以及 `cx:save()` 时 | `<id>.save` |

`features` 不是处理器：它列出该块应用的表面协议特性，由其 hello 广告。`"edit"` 在块的 `editor` 和 `input` 字段中打开
[原生编辑](/notes/tern/elements/input/#native-editing-edit-and-undo)（Settings › Terminal › Native
composer editing 开启时）：点击放置光标，拖动或 ⇧ 加方向键
进行选择，更改作为 `edit` 事件到达 `event`。`"undo"` 把 ⌃Z
（macOS 上 ⌘Z）作为 `undo` 事件而不是按键发送。`"send"` 接住
Tern 为用户、Carly 或插件（`cx.agents:ask`）提交的提示：每个都作为
`send` 事件到达 `event`，且只对 `sendable` 属性为 true 的编辑器
（[发送](/notes/tern/protocol/input/#native-editing)）。没有 `features` 时，每个
键都到达 `key`，焦点字段中的点击什么也不做，没有提示到达块。

`mode` 不是处理器：它是表面的
[`mode`](/notes/tern/protocol/surfaces/#open-and-close)。`"screen"`，默认，填满面板；`"inline"` 沿面板向下生长，像终端回显，
`main` 随面板的滚动缓冲滚动而 `dock` 停在其底部。
内联块在一个已清空的面板上启动。清空面板（Clear screen and
scrollback）会以整个视图再次打开其表面，而当块结束时其表面留在面板中作为回显（无 `dock`），就像
程序退出时那样。

`chat = true` 表示该表面是一个聊天（`o` 消息的 `chat`）：`main`
持有回显而 `dock` 持有其输入器，它们的节点标有 `chatPart`
和 `composerPart`（[文档](/notes/tern/protocol/documents/)）。Tern 以
用户的聊天风格绘制它并把面板当作代理：它戴上 Agent
徽章，Agents 小部件、`cx.agents` 和 Carly 都能到达它。也要列出 `"send"`，
否则它们无法提示它。

`font` 也不是处理器：`"sans"` 以 UI 字体绘制块的各区域（默认的 `"mono"` 用终端的），就像 TSP 表面的
[`font`](/notes/tern/protocol/surfaces/#open-and-close) 一样。应用应使用它；见
[设计视图](/notes/tern/guides/design/#typography)。

`init` 接收：

- `args`：启动参数，字符串数组（来自路由
  决策、`cx:new_block`、`launch` 表，或用 "Open with" 打开一个文件，它
  传入路径）；
- `saved`：`save` 返回的上一个值，从 JSON 解码，或
  新块为 `nil`。

`init` 的返回值是块的状态，传给每个其他处理器。
就地修改它；除 `init` 外的处理器不返回任何被保留的东西
（`key` 的返回只决定是否随后渲染）。

抛出错误的 `init` 结束块：其错误文本（带回溯）是
打印在面板中，面板以状态 1 退出，
失败被提示。

**每个处理器之后**（`init`、除非精确返回 `false` 的 `key`、
`event`、`resize`，以及一次 `cx:render()`），工作线程：

1. 调用 `view` 并 diff 其表面树，或为 UI 包调用 `model`；
2. 有变化时把更改发送给副本；
3. 调用 `title`，当返回的字符串与上次发送的不同时发送标题
   （`nil` 保持当前标题；有任何标题之前，面板显示清单 `title`）；
4. 调用 `save`，仅当其 JSON 与上次存储值不同时把结果与面板一起存储。

抛出错误的处理器被报告且只失去那一次调用：其后的渲染和
保存仍然运行。

无 `resize` 处理器的块的 resize 运行第 1 到 3 步（`cx.cols`
和 `cx.rows` 变了，`view` 可能布局不同）；状态没有变化，所以 `save` 不运行。有处理器时，先运行处理器，然后全部
四步。

`key` 在键没有改变任何东西时精确返回 `false`：工作线程
跳过渲染和保存。任何其他返回（`true`、`nil`、无返回）
都渲染并保存。改变状态却返回 `false` 的 `key` 会让
视图陈旧直到下次渲染，所以只对块不用的键返回 `false`。返回不路由键：它们
像到达任何面板的程序那样到达块，窗口的键映射先取走它
绑定的键，其余每个键都到达块，无论 `key` 是否处理它。

### 视图模型

`view` 每次都返回每个区域的整棵树：`main`（块的
面积）、`dock`（其下的一条）和 `layer`（其上方）。返回 `nil`，或
省略某区域，则那里什么都不显示。

区域的根节点是容器，不是绘制节点：只显示其 `role` 属性
（在区域元素上设为 `data-role`）和其子节点。给
每个区域一个 `tern.ui.col` 或 `tern.ui.row` 根；`main = tern.ui.text(…)`
什么都不显示，`main = tern.ui.col({ tern.ui.text(…) })` 显示文本。

工作线程给每个节点分配 id：顶部是区域名，然后
`<parent id>.<key>`，其中 `key` 是节点的 `p.key`（字符串或数字）或
其兄弟中的索引（0 起）。有键的节点保住其 id，
Tern 在重排中保留其视图状态（滚动位置、焦点、折叠状态）。无键节点按位置匹配。

| 两个视图之间的变化 | 发送的 ops |
| --- | --- |
| 相同 id 和 kind，属性不同 | 变化属性的 `set`；被移除的属性为 `null` |
| 文本 kind（`text`、`md`、`code`、`ansi`、`math`、`editor`、`input`、`shimmer`）且 `text` 以后缀增长 | `text … append` 带新后缀 |
| 文本 kind 其 `text` 以其他方式变化 | `text … replace` |
| 相同 id，不同 kind | `del` 然后 `add` |
| 子节点消失、新增或重排 | `del`、`add` 到其下一个兄弟之前，按 id 移动 |

大于 64 KiB 的帧被分块。

无法读取的视图作为 `<id>.view` 的失败被报告，最后一个视图留在屏幕上：

| 问题 | 消息 |
| --- | --- |
| 不是表或 `nil` | `view: expected {main?, dock?, layer?}, got …` |
| 三个区域以外的键 | `view: unknown region "<k>" (main, dock or layer)` |
| 不是表的节点 | `<id>: a node must be a table, got …` |
| 没有字符串 `k` 的节点 | ``<id>: a node needs a string `k` `` |
| `p` 不是表 | ``<id>: `p` must be a table, got …`` |
| `c` 不是列表 | ``<id>: `c` must be a list, got …`` |
| 两个兄弟有相同键 | `<id>: duplicate child key "<key>"` |

用 [`tern.ui`](/notes/tern/reference/ui/) 构建节点。见[构建视图](/notes/tern/guides/views/)。

### `Key`

```lua
type Key = {
	name: string,
	text: string?,
	ctrl: boolean,
	alt: boolean,
	shift: boolean,
	meta: boolean,
}
```

| 字段 | 含义 |
| --- | --- |
| `name` | 键：一个小写字符（`"a"`、`"+"`、`"é"`）、`"space"`，或下方的命名键 |
| `text` | 键打出的内容，当它打出东西时（Shift+A 为 `"A"`，Space 为 `" "`）；命名键和大多数组合键没有 |
| `ctrl`、`alt`、`shift`、`meta` | 按住的修饰键；`meta` 在 macOS 上是 Cmd，其他地方是 Super |

命名键：`enter`、`tab`、`backspace`、`escape`、`space`、`up`、`down`、
`left`、`right`、`home`、`end`、`begin`、`page_up`、`page_down`、`insert`、
`delete`、`menu`、`f1` … `f35`、`caps_lock`、`scroll_lock`、`num_lock`、
`print_screen`、`pause`。键区的键报告它们代表的字符。

粘贴作为一个键到达，`name = "paste"`，`text` 设为粘贴的
文本，无修饰键。键的释放、单独按修饰键和媒体键
不投递。

### `UiEvent`

```lua
type UiEvent = {
	ev: string,
	[string]: any,
}
```

来自块节点的用户事件。只有这些 `ev` 值到达 `event`；
表面协议的其余流量（ack、resize、主题和可见性
变化）不会：

| `ev` | 何时发送 | 字段 |
| --- | --- | --- |
| `action` | 带自定义名的指针动作运行（`p.actions = { click = "inc" }`）、点击了 `button`、选中表格的按钮单元或行菜单项，或拖动结束：`drag` 容器的子节点落到新索引，或落到 `drop` 节点上（[拖动子节点](/notes/tern/guides/views/#dragging-children)） | `id`、`act`、`value`、`item`（表格行；被拖动的子节点）、`mods` |
| `select` | 节点的 `select` 动作运行 | `id`、`item` |
| `activate` | 节点的 `activate` 动作运行（双击、Enter） | `id`、`item` |
| `toggle` | 可折叠节点被打开或关闭（Tern 本地翻转它） | `id`、`key`、`collapsed` |
| `input` | 带 `input = true` 的 `slider` 在拖动中达到新值（[`slider`](/notes/tern/elements/input/#slider)） | `id`、`value` |
| `focus` | 点击请求 `editor` 或 `input` 的键 | `id` |
| `edit` | 编辑器中的原生编辑 | `id`、`from`、`to`、`text`、`cursor`、`len` |
| `undo` | 原生编辑下的 ⌃Z（macOS 上 ⌘Z） | `id` |
| `send` | Tern 向 `sendable` 编辑器提交提示 | `id`、`text` |

每个事件还带 `window`：发送它的窗口键，当守护进程知道它。把它传给 [`cx:open`](#effect-cx) 作为
`{ window = ev.window }`，以便稍后（从计时器或 fetch 回调）以
该窗口的键行动。显示同一窗口键的客户端共享它：Mac
窗口、网页标签和 iPhone 应用都发送 `""`，第一个窗口的键。
要区分客户端，用 `client`：发送连接的编号，
每个窗口、网页标签和 iPhone 应用各不相同，跨面板的重载相同，该客户端重新连接时是新的。

`id` 是工作线程分配的节点 id（`main.0.2`，或键为 `rows` 的
子节点为 `main.rows`；见[视图模型](#view-model)）。载荷是
表面协议的（[输入与事件](/notes/tern/protocol/input/#events)）。Tern 只向 hello 列出 `edit` 特性的程序发送
`edit`，`undo` 只发给列出 `undo` 的，`send` 只发给列出 `send` 的：块只有在 `BlockDef` 中
`features = { "edit", "undo", "send" }` 才能得到它们。

### 示例

```lua
tern.block.define("counter", {
	init = function(_cx, args, saved)
		return { count = if saved then saved.count else tonumber(args[1]) or 0 }
	end,
	title = function(state)
		return "Counter " .. state.count
	end,
	view = function(state, _cx)
		local plus = tern.ui.badge("+", "accent")
		local p: { [string]: any } = plus.p or {}
		p.actions = { click = "inc" }
		plus.p = p
		return { main = tern.ui.col({
			tern.ui.text({ tern.ui.span("Count: ", "muted"), tern.ui.span(tostring(state.count), "strong") }),
			plus,
		}) }
	end,
	key = function(state, key, _cx)
		if key.text == "+" then
			state.count += 1
		end
		return nil
	end,
	event = function(state, ev, _cx)
		if ev.ev == "action" and ev.act == "inc" then
			state.count += 1
		end
	end,
	save = function(state)
		return { count = state.count }
	end,
})
```

```toml
[[blocks]]
id = "counter"
title = "Counter"
```

## Block cx

```lua
declare extern type BlockCx extends EffectCx with
	pane: number
	cwd: string?
	cols: number
	rows: number
	function render(self): ()
	function save(self): ()
	function exit(self, code: number): ()
	function frame(self, ops: { any }): ()
	function blob(self, bytes: string, mime: string): string
end
```

每个运行中的块一个 `cx`，传给 `init`、`view`、`key`、`event` 和
`resize`。计时器和进程回调可以保留它，但保留它不
会让块保持存活，也不会在块结束时取消异步工作。

块结束后，块绑定的请求（`render`、`save`、`exit`、
`frame` 和 `blob`）在被应用时，若该面板中没有块在运行则被忽略。`blob` 仍计算并返回其 id；它不会为已结束的块存储 blob。这些检查基于面板，不是
保留上下文的生命周期令牌。

效果不同：`toast`、`open` 和 `copy` 在块结束后仍可转发给
显示该面板的窗口。它们不受块存活保护。尽量
取消异步生产者，并在对其回调行动前检查存活，尤其在效果之前。
没有块关闭回调；`tern.pane.list()` 检查见
[后台更新](/notes/tern/guides/blocks/#updating-in-the-background)。当你自己的
代码调用 `cx:exit()` 时，也保留一个本地 stopped 标志，因为请求只在处理器返回后应用。

| 成员 | 行为 |
| --- | --- |
| `cx.pane` | 面板在其宿主上的 id |
| `cx.cwd` | 块启动时面板的工作目录，或 `nil` |
| `cx.cols`、`cx.rows` | 面板当前的单元格尺寸（在 `resize` 运行前更新） |
| `cx:render()` | 排队一次渲染：`view`、title、`save`，如同处理器之后。在从计时器、进程或 fetch 回调改变状态后使用 |
| `cx:save()` | 排队 `save`，若有变化立即存储结果 |
| `cx:exit(code?)` | 以退出状态 `code`（默认 `0`）结束块：其表面关闭，面板的程序已退出 |
| `cx:frame(ops)` | 把 `ops`（原始表面协议帧 ops 的列表）作为一个帧发送。抛出 `cx:frame: ops must be a list` |
| `cx:blob(bytes, mime)` | 把 `bytes` 作为 `mime` 类型的 blob 发送并返回其 id（字节的 SHA-256，小写十六进制），用于 `image` 节点的 `blob` 属性。只要 Tern 的 blob 缓存保留着字节，该 id 在你的其他块中以及重启后（持有它的已保存状态）继续有效，因此块无需再次发送它们 |
| `cx:status(state?, opts?)` | 说明块正在做什么，像程序用 [OSC 7501](https://mitchellh.com/writing/program-status-osc7501) 那样：其标签页、收件箱和 Agents 小部件显示它，`working` 或 `blocked` 的块在其面板关闭前会询问。`state` 是 `"idle"`、`"working"`、`"blocked"`、`"done"` 或 `"error"`；`nil` 清除它。`opts` 接受 `msg`（一行，至多 2048 字节）、`kind`（`blocked` 的块在等什么：`"permission"`、`"question"` 或 `"auth"`）和 `progress`（0–100，四舍五入；没有它的 `working` 或 `blocked` 块显示不确定进度）。每次调用替换上一次；报告的 `app` 是插件 id。抛出 `cx:status: unknown state "<x>" (…)`、`cx:status: unknown kind "<x>" (…)`、`cx:status: progress <n> is outside 0-100`、`cx:status: msg is <n> bytes, over 2048` 和 `cx:status: msg must be one line without control characters` |
| `cx:toast`、`cx:open`、`cx:copy` | 如 [Effect cx](#effect-cx) 所述，指向显示此面板的窗口 |

请求在当前处理器返回后按序应用。一次排队另一次渲染的渲染每个处理器至多重复 8 轮；超过后其余被丢弃，日志消息 `plugin keeps re-rendering; requests
dropped`。

`cx:frame` 绕过视图 diff：下一次渲染仍对照最后一次 `view` 结果 diff，而不是对照原始 ops 改变了什么。

块结束时，其状态像程序退出时那样走：`idle`、`working` 或 `blocked` 的被清除，`done` 或 `error` 的
在用户看到之前保持。

```lua
init = function(cx, _args, _saved)
	local state = { lines = {} }
	tern.process.run({ "uptime" }, function(r)
		local live = false
		for _, pane in tern.pane.list() do
			if pane.pane == cx.pane then
				live = true
				break
			end
		end
		if not live then
			return
		end
		table.insert(state.lines, r.stdout)
		cx:render()
	end)
	return state
end,
```

## `tern.lens.define`

```lua
tern.lens.define: (id: string, def: LensDef<any>) -> ()
```

实现命令透镜 `id`，`plugin.toml` 必须在
`[[lenses]]` 表中带其 `match` globs 声明它。透镜 id 是
`plugin.<plugin>.<id>`，其块的角色是 `lens.plugin.<plugin>.<id>`。

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `string` | 本插件的一个 `[[lenses]]` `id` |
| `def` | `LensDef<S>` | 下面的处理器 |

抛出：

- `tern.lens.define: lens "<id>" is not declared in plugin.toml`；
- ``tern.lens.define: <id>: `open` must be a function``（`line`、`finish`、`view`
  同样）。

入口结束时已声明仍未定义的透镜使插件失败：
`lens <id> is declared in plugin.toml but not defined with tern.lens.define`。

### `LensDef`

```lua
type LensDef<S> = {
	open: (run: LensRun, cx: EffectCx) -> S,
	line: (state: S, l: LensLine) -> (),
	finish: (state: S, status: number) -> (),
	view: (state: S) -> Node?,
	event: ((state: S, ev: UiEvent, cx: EffectCx) -> ())?,
}
```

| 字段 | 必需 | 调用时机 | 钩子名 |
| --- | --- | --- | --- |
| `open(run, cx)` | 是 | 被认领的命令开始时；返回状态 | `<id>.open` |
| `line(state, l)` | 是 | 每个输出行 | `<id>.line` |
| `finish(state, status)` | 是 | 命令结束时，带其退出状态 | `<id>.finish` |
| `view(state)` | 是 | 输出到达期间（合并）、结束时、每个 `event` 之后 | `<id>.view` |
| `event(state, ev, cx)` | 否 | 透镜块视图的用户事件 | `<id>.event` |

命令是否得到此透镜仅由清单的 `match` globs 决定，
在任何 Lua 运行之前，因此 `open` 不能拒绝：模式一旦匹配块就存在。改为收窄 `match`。认领顺序见[命令透镜](/notes/tern/guides/lenses/)
和[清单参考](/notes/tern/reference/manifest/#lenses)。

`view` 返回 `nil` 让块继续显示命令的原始输出；一个
节点会以原生视图替换它。命令运行期间，`view` 每块至多每 250 ms 运行一次（只有自上次 view 之后有行到达时），
然后在 finish 时运行一次。`open` 抛出时，捕获没有状态，块
保留其原始输出。

`finish` 总是收到数字退出状态。没有完成就结束的捕获（中止、面板关闭）得不到 `finish`；其状态
被丢弃。

### `LensRun`

```lua
type LensRun = {
	line: string,
	typed: string,
	cwd: string?,
	program: string,
	args: { string },
}
```

| 字段 | 含义 |
| --- | --- |
| `line` | shell 报告的命令行（别名展开后），否则为键入的样子 |
| `typed` | 键入的那一行 |
| `cwd` | shell 的工作目录，已知时 |
| `program` | 去掉目录的程序名，在包装器（`sudo`、`doas`、`exec`、`time`、`nice`、`nohup`、`env`、`command`、`builtin`、`caffeinate`、`npx`、`bunx`、`pnpx`、`uvx`、`pipx`）和 `VAR=value` 前缀之后 |
| `args` | 其参数，去引号，重定向已移除 |

### `LensLine`

```lua
type LensLine = {
	text: string,
	links: { LensLink },
}

type LensLink = {
	from: number,
	to: number,
	href: string,
}
```

| 字段 | 含义 |
| --- | --- |
| `text` | 行的文本，不含转义序列 |
| `links` | 终端在该行上找到的链接 |
| `links[i].from`、`links[i].to` | 链接在 `text` 中的首尾字节，1 起、含端点（`string.sub(l.text, link.from, link.to)`） |
| `links[i].href` | 链接目标 |

### 透镜状态与再水化

工作线程保存每个插件最后 256 个捕获的状态；超过后它
先丢弃已完成的捕获，最久未使用的先丢。状态已消失（被丢弃，或因重载或守护进程
重启丢失）的透镜块上的用户事件会重建它：工作线程把块的已保存命令行对该插件当前的 `match` globs
匹配，调用 `open`，把保存的原始输出经 `line` 喂入
（按捕获时的宽度重新切分），命令已完成时调用
`finish`，然后运行 `event`。如果当前的 globs 不再认领该行，事件被丢弃。

### 示例

```lua
tern.lens.define("grep", {
	open = function(run, _cx)
		return { cwd = run.cwd, rows = {} }
	end,
	line = function(state, l)
		local path, line = tern.parse.location(l.text)
		if path and line then
			table.insert(state.rows, {
				{ tern.ui.path(path, state.cwd), tern.ui.span(":" .. line) },
				{ tern.ui.span(l.text) },
			})
		end
	end,
	finish = function(_state, _status) end,
	view = function(state)
		if #state.rows == 0 then
			return nil
		end
		return tern.ui.table({
			{ id = "at", head = "Where" },
			{ id = "text", head = "Line", grow = 1 },
		}, state.rows)
	end,
})
```

```toml
[[lenses]]
id = "grep"
match = ["rg TODO*", "grep * TODO *"]
```

## Effect cx

```lua
declare extern type EffectCx with
	function toast(self, level: ToastLevel, text: string, sub: string?): ()
	function open(self, target: string, opts: { window: string? }?): ()
	function copy(self, text: string): ()
end
```

透镜 `open` 和 `event` 以及宿主事件处理器的 `cx`。其请求
去往相关面板的窗口：该面板窗口键的每个窗口（实践中，显示其会话的每个窗口）。该 `cx` 只持有其目标，因此可以保留以后使用。

| 方法 | 行为 |
| --- | --- |
| `cx:toast(level, text, sub?)` | 显示提示。`"success"` 显示对勾，`"warn"` 和 `"warning"` 显示警告，`"error"` 显示错误；其他级别按 info 显示 |
| `cx:open(target, opts?)` | 在每个接收窗口中打开路径或 URL，就像在面板中点击链接会打开的那样，因此该窗口的 `tern.route.link` 和 `tern.route.open` 处理器适用。在处理块或透镜的事件或键时调用，它只去往发送它的那个窗口，因此手机客户端上的一次点按作用于手机。`opts.window` 指定一个窗口键：该键的每个窗口改为接收它 |
| `cx:copy(text)` | 把 `text` 放到每个接收窗口的剪贴板上 |

都不抛出。没有窗口附属时，请求被丢弃。

## `tern.on`

```lua
tern.on: (name: string, fn: (...any) -> ...any) -> ()
```

把 `fn` 订阅到宿主事件 `name`。一个插件的处理
按注册顺序运行；每个插件的工作线程运行自己的，因此
不同插件的处理并发运行，顺序不定。

| 事件 | 处理器 | 载荷 |
| --- | --- | --- |
| `spawn` | `(spec: SpawnSpec) -> SpawnSpec?` | 见下文 |
| `reopen` | `(ev: ReopenEvent) -> string?` | 见下文 |
| `command_started` | `(ev, cx: EffectCx)` | `{pane, line, cwd?}` |
| `command_finished` | `(ev, cx: EffectCx)` | `{pane, line, status, took_ms}` |
| `cwd` | `(ev, cx: EffectCx)` | `{pane, path}` |
| `title` | `(ev, cx: EffectCx)` | `{pane, title}` |
| `pane_exited` | `(ev, cx: EffectCx)` | `{pane, status}` |
| `process_exit` | `(ev, cx: EffectCx)` | `{pid, status, stdout, stderr, timed_out}` |
| `widget_action` | `(ev, cx: EffectCx)` | `{widget, row, act, value?, window?}`：点击此插件某个小部件卡片的按钮，或某行滑杆被放手时的值（[`tern.chrome.widget`](#ternchromewidget)） |
| `message` | `(ev, cx: EffectCx) -> any` | `{data, window?}` 和 `ev:reply(value)`：来自本插件窗口半边的一条消息（[下文](#messages-from-the-window-half)） |
| `unload` | `(cx: EffectCx)` | 无 |

抛出 `tern.on: unknown host event "<name>" (spawn, reopen,
command_started, command_finished, cwd, title, pane_exited, process_exit,
widget_action, message, unload, locale)`。

每个处理器的钩子名是事件名。[事件](/notes/tern/reference/events/#host-events)
给出每个事件的字段和触发时机。

### 来自窗口半边的消息

插件的窗口半边通过 [`cx.hosts:send(host, data)`](/notes/tern/reference/api-window/#sessions-and-hosts-cx) 在任何宿主上到达其宿主半边：宿主的 `message` 钩子听到 `ev.data`（窗口发送的、经
JSON 的内容）和 `ev.window`（发送窗口的键，本机自己的
窗口在无守护进程服务其面板时没有），`cx` 把它们的效果
发送给那个窗口。第一个返回非 `nil` 值的钩子
以它应答窗口的调用；必须等待的钩子（进程、计时器、
fetch）返回 `nil` 并稍后以 `ev:reply(value)` 应答。只有
第一个应答算数。没有 `message` 钩子时窗口立即
听到无人监听；永不应答的钩子让窗口的调用
超时。应答以 JSON 传输：JSON 装不下的值（函数）使调用失败。

窗口插件在每个连接的宿主上运行命令，经由那里的宿主半边：

```lua
-- host.luau
tern.on("message", function(ev, _cx)
	if ev.data.op == "run" then
		tern.process.run(ev.data.argv, { timeout_ms = 10000 }):next(function(result)
			ev:reply({ status = result.status, stdout = result.stdout, stderr = result.stderr })
		end)
		return nil
	end
	return { error = "unknown op" }
end)
```

```lua
-- window.luau
tern.command({
	id = "uptime-everywhere",
	title = "Uptime on every host",
	run = function(cx)
		for _, host in cx.hosts:list() do
			if host.state == "connected" then
				cx.hosts:send(host.id, { op = "run", argv = { "uptime" } }):next(function(answer, err, cx)
					cx:toast(err and "error" or "info", host.name, err or answer.stdout)
				end)
			end
		end
	end,
})
```

### spawn 过滤器

```lua
type SpawnSpec = {
	program: string,
	args: { string },
	cwd: string?,
	env: { [string]: string },
}
```

`spawn` 处理器在此宿主上每个 shell 面板启动之前同步运行
（从不为插件块）。它接收 spec 并返回要改用的 spec，或
`nil` 保持不变。

| 字段 | 含义 |
| --- | --- |
| `program` | 要运行的程序 |
| `args` | 其参数 |
| `cwd` | 工作目录 |
| `env` | Tern 在继承环境之上设置的变量 |

返回的表逐字段替换 spec：

- `program` 或 `args` 缺失：上一个值保持；
- `cwd` 缺失：过滤器不设目录，面板
  在原本会启动的地方启动；不是目录的 `cwd` 被忽略（
  守护进程展开前导 `~`）；
- `env`：结果的 `env` 是完整的变量集合。其
  中缺失的键被移除；之前不存在的键被加入（按名排序）。
  没有 `env` 的结果移除它们全部。

返回你收到的、修改过的 spec，而不是新的部分表。

插件按 id 顺序运行，每个看到上一个插件的结果。面板
为每个插件至多等待 50 ms；较慢插件的结果被丢弃
（面板照样启动），日志消息 `plugin spawn filter took over
50 ms; skipped`。一个插件中的多个 `spawn` 处理器在该插件的 50 ms 内按注册顺序运行。

返回非表非 `nil` 的 `spawn` 处理器
被报告：`spawn must return a spec table or nil, got <type>`。其失败
会向每个窗口提示。

```lua
tern.on("spawn", function(spec)
	spec.env.EDITOR = "nvim"
	return spec
end)
```

### reopen 过滤器

```lua
type ReopenEvent = {
	pane: number,
	cwd: string,
	shell: string,
	agent: "omp" | "acp",
	session: string,
	how: "resume" | "restore" | "fork",
	command: string,
	line: string?,
}
```

`reopen` 处理器在会话守护进程再次打开
代理聊天的会话之前同步运行：守护进程结束时（崩溃、更新，或
机器重启）或其标签页关闭时（Reopen closed tab）正在运行 omp 或 `tern acp` 聊天的面板，或聊天的 `/fork` 打开的面板。Tern
运行或键入 `command`，然后是 `how` 命名的旗标和会话。处理器
返回在其位置运行的命令（Tern 仍追加旗标和会话，
为 `shell` 加引号），或 `nil` 保持它。

| 字段 | 含义 |
| --- | --- |
| `pane` | 运行聊天的面板：重启再次启动的面板、在其位置重新打开的面板，或 fork 复制的面板 |
| `cwd` | 它在其中打开的目录 |
| `shell` | 面板的 shell，结果以其语法书写 |
| `agent` | `omp`，或 `tern acp` 聊天的 `acp` |
| `session` | omp 的会话文件，或聊天的 `<agent>:<session>` |
| `how` | `restore`（`--restore`，理解的 omp）、`resume`（`--resume`）或 `fork`（`--fork`） |
| `command` | 旗标之前运行的：在 shell 中键入时的 `omp`、代理面板自己的命令，或 `tern acp`；较早插件的结果 |
| `line` | 面板的 shell 正在运行的命令行，已知时 |

代理面板保留重启运行它时的命令，你的结果
包括在内，并在下次作为 `command` 交回：添加你的
包装器之前先检查它。插件按 id 顺序运行，每个看到上一个
的结果，每个 50 ms 如同 `spawn`（`plugin reopen filter took
over 50 ms; skipped`）。非字符串非 `nil` 的结果被报告为
`reopen must return a command line or nil, got <type>`；空白字符串或
含控制字符的字符串被报告为 `reopen must return a non-blank command line
without control characters`。两者都保持命令原样，并在
显示面板的窗口中提示。

```lua
-- Chats run as `sandbox -k omp` or `sandbox -p omp` come back sandboxed.
tern.on("reopen", function(ev: ReopenEvent): string?
	local sandbox = ev.line and string.match(ev.line, "^sandbox %-[kp] ")
	if sandbox and ev.command == "omp" then
		return sandbox .. ev.command
	end
	return nil
end)
```

## `tern.pane`

### `tern.pane.write`

```lua
tern.pane.write: (pane: number, text: string) -> ()
```

把 `text` 写到面板 `pane` 的 pty，如同键入。以 `"\r"` 结尾
以运行 shell 命令。写入排队并在处理器返回后应用；未知面板被忽略。面板缺失不抛出任何东西。

```lua
tern.on("cwd", function(ev, _cx)
	if ev.path:match("/node_modules$") then
		tern.pane.write(ev.pane, "cd ..\r")
	end
end)
```

### `tern.pane.list`

```lua
tern.pane.list: () -> { PaneInfo }

type PaneInfo = {
	pane: number,
	cwd: string?,
	program: string,
	title: string,
	busy: boolean,
}
```

此宿主上程序尚未退出的每个面板，按属主最后
报告的样子。块自己的面板在其 `init` 运行之前已列出。

| 字段 | 含义 |
| --- | --- |
| `pane` | 此宿主上的面板 id（`tern.pane.write` 和事件载荷使用的 id） |
| `cwd` | 其工作目录 |
| `program` | 其程序名，插件块则为块 kind |
| `title` | 其标题 |
| `busy` | shell 集成是否报告命令在运行；退出后为 `false` |

## `tern.chrome.widget`

```lua
tern.chrome.widget: (id: string, spec: WidgetSpec?) -> ()
```

向附属此宿主的每个窗口的小部件栏提供小部件 `id`：
本机上的窗口和显示其面板的其他机器上的窗口
（远程宿主），手机的应用包括在内。spec、`render` 返回的
视图、`<plugin>/<id>` 名称、样式和错误都是窗口半边的
（[`tern.chrome.widget`](/notes/tern/reference/api-window/#ternchromewidget)）；不同的是
`render` 在哪里运行、何时运行：

- 它在这里运行，在插件的工作线程上，因此读取宿主半边
  保存的东西：后台工作线程的状态、进程的结果、此宿主上的 `tern.kv` 和 `tern.fs`。
- 它没有面板（`nil`）：一个视图，每个窗口都相同。
- 它在小部件被提供时运行，并在每次
  [`tern.chrome.refresh`](#ternchromerefresh) 之后再次运行，在其被请求的
  调用返回之后；窗口只听到变化了的视图。它有格式化器的 4 ms 预算，失败在每个窗口中以 `Plugin <name>: widget
  <id> failed` 提示。
- 其卡片行上的按钮点击，或某行滑杆被放手
  （[小部件卡片](/notes/tern/reference/api-window/#widget-cards)），到达这里的 `widget_action`
  处理器（[`tern.on`](#ternon)），带点击窗口的键作为
  `ev.window`。

宿主半边提供小部件的窗口在附属时听到它们，
每当一个变化时再次听到。插件的窗口半边在相同 id 下提供的小部件在该窗口中获胜；多个宿主提供它时，显示
焦点面板的宿主的那个，否则第一个宿主的。重载插件让小部件留在屏幕上直到新版本渲染出自己的；关掉它会把它们带走。

```lua
local held = 0

tern.chrome.widget("held", {
	name = "Held runs",
	description = "Runs waiting for you",
	icon = "pause",
	render = function()
		if held == 0 then
			return nil
		end
		return { text = `{held} held`, tone = "accent", command = "plugin.kata.show" }
	end,
})
```

### `tern.chrome.refresh`

```lua
tern.chrome.refresh: () -> ()
```

当前调用返回后，再次渲染本插件的宿主小部件，并把变化的视图发送给每个附属窗口。在小部件显示的状态变化之处调用它：一个 `tern.timer` 回调、一个 `tern.process.run`
或 `tern.fetch` 回调、一个宿主事件、一个块或透镜的处理器。这些
都不需要 `cx`。从 `render` 中抛出 `tern.chrome.refresh: not from a formatter`。

```lua
tern.process.run({ "kata", "status", "--json" }, {}, function(result)
	held = #(tern.json.decode(result.stdout).held or {})
	tern.chrome.refresh()
end)
```

## 相关页面

- [块](/notes/tern/guides/blocks/)和[命令透镜](/notes/tern/guides/lenses/)
  分步指南。
- [宿主钩子与 spawn 过滤器](/notes/tern/guides/hooks/)。
- [事件](/notes/tern/reference/events/)和[限制](/notes/tern/reference/limits/)。
