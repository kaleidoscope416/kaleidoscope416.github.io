---
title: "窗口 API"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/api-window"
published: true
---

窗口上下文在本机的每个 Tern 窗口中运行 `window.luau`，
每个窗口为每个插件使用各自的 VM，运行在该窗口的 UI 线程上。它负责
调色板命令、按键绑定、对内置命令的覆盖、文件打开与链接点击的路由、
界面元素格式化器、全局 CSS、窗口事件以及布局脚本。由于它共享
UI 线程，其预算很短：每次调用 50 毫秒（包括加载时运行入口），
界面元素格式化器与 `available` 检查为 4 毫秒。参见
[运行时、预算与 JIT](/notes/tern/concepts/runtime/)。

Web 客户端不运行任何 Lua，因此窗口半部在那里不存在。iOS 上以解释
方式运行。

## Carly 的 Lua 工具

在桌面端，Carly 使用一个独立的、会话局部的 Luau VM，具有相同的
窗口 `cx`。`lua` 调用会保留全局变量，直到 `/new` 或每日轮换；
插件重载不会重置它们。窗口注册 API 和 `tern.secrets`
不存在；`loadstring` 以及普通的环境/文件系统/进程/网络/
窗口 API 均可用。
使用 `help("cx.session")` 或 `help("tern.process")` 来发现共享的声明。

```lua
local pane = cx.session:focused()
cx:run(pane, "pwd\r")
return await(cx.session:settle(pane, 30000))
```

`cx.session:settle(pane, ms?) -> Awaitable<string>` 等待 shell 完成
（OSC 133）或其截止时间，并返回最后几行输出。默认为
30000 毫秒，上限 120000；关闭面板会使其失败。插件以
`:next(function(text, err, cx) … end)` 消费同一个 awaitable，它会获得一个全新的
上下文。Carly 使用 `await` 或 `await_all({a, b})`。她的 `cx` 及其 session、
layout、canvas 和 browser 对象在抢占与 await 期间保持有效；
存储的引用会针对当前活跃的调用进行解析。在活跃调用之外
使用它们会引发错误。插件上下文仍在其处理函数返回时过期。

打印和返回值成为 Carly 的工具答案；`_` 和 `_out` 保留
完整的第一个返回值和打印文本。`see(path)` 将位于 `path`
（绝对路径或 `~/`；按字节判断为 PNG、JPEG、GIF 或 WebP，至多 5 MiB）的图片
添加到该答案中供模型查看，并带有一行 `[image N: path]`；每次调用
至多 8 张，其他任何情况会引发 `see: <path>: <why>`。保存的工作区 `snippets/*.luau`
模块通过 `require("name")` 显式加载，从不会自动加载。
无头的 `carly lua "<code>"` 将原始答案存储在 `state.carly.last_tool`；
其卡片将其显示为围栏代码块，以保留打印与回溯的换行。面向模型的工具答案仍是纯文本。
Carly 具有普通的窗口插件 API 能力：环境读取、文件系统
读写、进程、网络请求、向任意指定面板键入内容以及
窗口操作。相对文件路径使用她 VM 的工作目录，而不是
写入边界。参数校验、操作错误、截止时间与资源
预算仍然适用。

## Carly 导出与请求上下文

`tern.carly` 安装在桌面窗口插件 VM 中（不在主机、web 或 iOS 上）。
能力与示例参见 [扩展 Carly](/notes/tern/guides/carly/)。

| 注册 | 契约 |
| --- | --- |
| `tern.carly.export(name, {sig, doc}, fn)` | 注册/替换一个有文档的导出；名称 `[a-z][a-z0-9_]{0,23}`，最多 16 个，sig/doc 各 1–1024 字节 |
| `tern.carly.context(fn)` | 替换请求提供者；`fn(cx) -> string?`，4 毫秒，每个插件 400 字符，总计 1600 |

默认情况下，每个已加载的本地窗口插件注册的导出与上下文
对 Carly 可用。`help()` 列出这些导出，`help("plugins.<id>")` 显示它们的
签名与文档。

Carly 以 `await(plugins[id][name](...))` 调用。参数通过 JSON 值传递；
函数接收这些位置参数，随后是一个全新的普通
窗口插件 `cx` 和一个 `ExportCall`。它拥有普通的 50 毫秒插件预算。
同步返回会立即解析一个 awaitable；多个返回值变成一个
数组。没有返回也没有回复是立即的错误。

`ExportCall` 在定时器/进程/fetch 回调中存活：

- `call:reply(value) -> boolean`：以 JSON 安全的值回答一次。
- `call:fail(message) -> boolean`：失败一次。
- `return call:wait(ms?)`：等待回调，默认 30000 毫秒，上限 120000。
- `call.cancelled`：完成、取消、过期或重载后为 true。

迟到的回复返回 false。参数与答案的上限为 1 MiB 编码
JSON：超过上限的字符串答案（一个回复或单个返回值）会在 UTF-8 边界处截断
以适应上限，并以 `[… N bytes cut]` 结尾，N 为被略去的字节数；
其他任何超限的值会失败。`call:fail` 消息上限
16 KiB。函数、userdata、线程、循环引用与非有限数会失败
并指出违规路径。重载会使未完成的调用以 `plugin <id> reloaded
before answering` 失败。Carly 侧缓存的导出函数在调用时查找新的
实现。

上下文会追加一个 **Plugins** 小节，并
宣传来自每个已加载本地窗口插件的已注册导出。错误与
超预算的提供者从不会阻塞一个问题。导出处理函数及后续回调
具有普通的插件 API 能力。

## 注册

每个注册成员（`tern.command`、`tern.bind`、`tern.override`、
`tern.route.*`、`tern.chrome.*`、`tern.files.button`、`tern.css`、`tern.on`、
`tern.carly.export`、`tern.carly.context`）可以在
入口加载时或之后、从任何处理函数中调用。在一次调用期间
做出的注册在该调用返回时生效：调色板行、键映射的插件
层、Files 面板的按钮和格式化器会被重新读取，新的
样式表会被安装。一次
重载会随 VM 一起丢弃所有这些，并再次运行入口。

插件按 id 排序。下文的"插件顺序"即指该顺序，且
同一插件内按注册顺序。

## 面板与标签页 id

面板与标签页 id 是 Lua 数字。本机的 id 是 `tern ls`
显示的那些。远程主机上的面板带有 Tern 与 id 一起打包、
压到 2^53 以下以适应 Lua 的主机标记，因此 id 在双精度浮点中保持精确。原样回传
id，如从 `cx.session`、payload
和 `cx.layout` 结果中收到的那样；不要用它们计算，也不要跨
窗口比较。

## `tern.command`

```lua
tern.command: (def: CommandDef) -> ()

type CommandDef = {
	id: string,
	title: string,
	description: string?,
	icon: string?,
	group: string?,
	keys: { string }?,
	available: ((cx: WindowCx) -> boolean)?,
	run: (cx: WindowCx) -> (),
}
```

添加一个调色板行和动作 `plugin.<plugin>.<id>`，按键绑定
（`tern.bind`、`settings.json` 的 `keybinds`）和状态段可以
引用它。

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `id` | yes | ASCII 字母、数字、`_` 和 `-`；不能是 `bind` |
| `title` | yes | 调色板与设置 › 键盘中的标签 |
| `description` | no | 设置 › 键盘中命令下方的提示 |
| `icon` | no | 一个 Tern 图标名；未知或缺席显示 `puzzle` |
| `group` | no | 调色板与设置 › 键盘中的分组（默认：插件的本地化 `name`） |
| `keys` | no | 默认组合键，每个按 `tern.bind` 的方式绑定到该动作（`"cmd+shift+h"`，序列 `"ctrl+a>c"`） |
| `available` | no | 每次调色板列出行时调用；结果为假值则隐藏该行。预算 4 毫秒，钩子 `available plugin.<plugin>.<id>`；出错则隐藏该行 |
| `run` | yes | 运行该命令，钩子 `command <id>`，50 毫秒 |

引发 ``tern.command: bad id `<id>` (letters, digits, `_` and `-`; not
`bind`)``，以及当 `title` 不是字符串或 `run` 不是函数时的
转换错误。

再次注册一个 `id` 会替换该行及其默认 `keys`：重新注册时请
再次传入 keys，例如在语言环境变化时更新标签。

```lua
tern.command({
	id = "scratch",
	title = "Open scratch file",
	icon = "file",
	keys = { "cmd+alt+j" },
	run = function(cx)
		cx:open(tern.plugin.data .. "/scratch.md", "beside")
	end,
})
```

## `tern.bind`

```lua
tern.bind: (chord: string, action: string | ((cx: WindowCx) -> ())) -> ()
```

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `chord` | `string` | 按键按 `settings.json` `keybinds` 的写法：`+` 连接的修饰键（`ctrl`、`alt`/`opt`、`shift`、`cmd`/`super`）与一个键，序列用 `>` 连接 |
| `action` | `string` 或函数 | 一个动作名（[内置动作](/notes/tern/reference/actions/)），或一个函数 |

函数获得动作名 `plugin.<plugin>.bind.<n>`，其中 `n` 从 0 开始按
注册顺序统计本插件的函数绑定；它以全新的 `cx` 作为钩子 `bind <n>` 运行。

引发 `tern.bind: the action is a name or a function`。调用时不再检查
其他内容：键映射在重建时读取该绑定，当组合键或动作名
无法解析时，或当 Tern 的默认值或键盘预设已经绑定该
组合键、以其开头的序列或以它开头的序列时，会将其省略，并记录
`plugin bind left out`。用户对相同按键的
`keybinds` 条目会替换插件的。

键映射层次，自低而上：Tern 的默认值与键盘预设、
插件的绑定、用户的 `keybinds`。参见
[命令、按键与覆盖](/notes/tern/guides/commands/#keymap-layering)。

```lua
tern.bind("ctrl+alt+shift+h", "plugin.hello.say_hi")
tern.bind("ctrl+alt+shift+t", function(cx)
	local pane = cx.session:focused()
	if pane then
		cx:run(pane, "cargo test\r")
	end
end)
```

## `tern.override`

```lua
tern.override: (command_id: string, fn: (cx: WindowCx) -> boolean?) -> ()
```

在每次内置命令 `command_id` 运行之前运行 `fn`——无论
来自调色板、按键、菜单还是 Tern 的其他部分。覆盖按插件
顺序运行；第一个返回真值的会停止其余部分并跳过
内置命令。引发错误的处理函数计为 `false`。钩子名
`override <command_id>`。

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `command_id` | `string` | 一个内置命令 id（[内置动作](/notes/tern/reference/actions/#commands)） |
| `fn` | function | 返回 `true` 以替换内置命令 |

引发 ``tern.override: unknown command `<id>` ``。只有调色板命令可以
被覆盖；其他动作名（`palette`、`goto_tab:N`、`edit.*` 等）不是
命令。

当任何插件处理函数运行时，窗口的插件不可达：从
处理函数到达的内置命令（`cx:command`、`cx:open`、`cx.layout:new_tab`）
会运行 Tern 自身的行为，没有覆盖也没有路由。因此覆盖
可以调用它自己的命令而不递归：

```lua
tern.override("new_tab", function(cx)
	cx:toast("info", "New tab")
	cx:command("new_tab")
	return true
end)
```

## `tern.route.open`

```lua
tern.route.open: (fn: (req: OpenRequest, cx: WindowCx) -> RouteDecision?) -> ()

type OpenRequest = {
	path: string,
	line: number?,
	col: number?,
	host: string,
	how: How,
	origin: Origin,
}

type How = "default" | "beside" | "below" | "split" | "tab" | "replace" | "over" | "preview" | "glimpse"
type Origin = "palette" | "files" | "drop" | "link" | "system" | "cli" | "carly"
```

为人们主动请求的文件打开注册一个处理函数。处理函数按插件
顺序运行，直到一个返回决策；若都没有，Tern 自己打开该文件。
钩子名 `route.open`。

| 字段 | 含义 |
| --- | --- |
| `path` | 绝对路径；存在时是规范化的（解析了符号链接与 `..`） |
| `line`, `col` | 请求指明时要显示的位置，从 1 开始 |
| `host` | 文件所在主机的名称 |
| `how` | 打开位置：`default`、`beside`、`below`、`split`、`tab`、`replace`（替换聚焦块）、`over`（占用聚焦面板的槽位直到其关闭）、`preview`、`glimpse`（覆盖整个标签页直到在其外点击；在 Files 面板中点击文件会请求它） |
| `origin` | 请求者：`palette`、`files`（Files 面板）、`drop`、`link`（面板或文件块中的文件链接）、`system`（Finder 的打开方式、Dock）、`cli`（`tern open`）、`carly`（Carly 的窗口上下文） |

守护进程面板中的 `tern open` 会被转交到一个接受打开操作的
窗口，并在那里运行此路由。Tern 自行进行的打开（恢复状态、git 与
看板视图、Files 预览）不经过路由。

```lua
tern.route.open(function(req, _cx)
	if req.path:sub(-5) == ".json" and req.how ~= "replace" then
		return { block = "jsonx.viewer", args = { req.path } }
	end
	return nil
end)
```

## `tern.route.link`

```lua
tern.route.link: (fn: (link: LinkRequest, cx: WindowCx) -> RouteDecision?) -> ()

type LinkRequest = {
	url: string,
	pane: number?,
	mods: { cmd: boolean, alt: boolean, shift: boolean, ctrl: boolean },
}
```

为面板中的链接点击、链接菜单的"打开链接"项、主机插件与
表面请求的打开、以及系统交给 Tern 的 URL 注册一个处理函数。
它在任何内置处理之前运行，因此可以认领自定义
协议和不存在的路径。钩子名 `route.link`。

| 字段 | 含义 |
| --- | --- |
| `url` | 被点击的链接（`https://…`、`file://…`、一个路径、自定义协议） |
| `pane` | 链接所在的面板；没有时为 `nil`（声明写的是 `number`） |
| `mods` | 按住的修饰键：`cmd`（⌘，PC 上为 Super）、`alt`、`shift`、`ctrl` |

```lua
tern.route.link(function(link, cx)
	local ticket = link.url:match("^jira://(%u+%-%d+)$")
	if ticket then
		cx:open("https://example.atlassian.net/browse/" .. ticket)
		return { handled = true }
	end
	return nil
end)
```

## 路由决策

```lua
type RouteDecision = {
	block: string?,
	args: { string }?,
	url: string?,
	path: string?,
	how: How?,
	handled: boolean?,
}
```

处理函数返回 `nil` 表示放行，或返回一个表。按下面的顺序，
第一个出现的字段起决定作用；其余字段被忽略。

| 决策 | 来自 `route.open` | 来自 `route.link` |
| --- | --- | --- |
| `nil` | 下一个处理函数，然后是内置打开 | 下一个处理函数，然后是内置处理 |
| `{ block = "<plugin>.<id>", args = {…} }` | 在文件的主机（`req.host`）、文件的目录中以 `args` 打开该插件块，按请求的 `how` 放置 | 在被点击面板的主机、面板的目录中打开该块；按住 ⌥ 时在面板旁边 |
| `{ url = "…" }` | 把该 URL 当作被点击的链接：链接路由会看到它一次，然后是内置处理 | 对该 URL 的内置链接处理（路由不再运行） |
| `{ path = "…", how = … }` | 替换路径（以及放置方式，当设置了 `how` 时），然后是内置打开 | 在面板主机的文件块中打开该路径，按 `how` 放置（默认：按住 ⌥ 时旁边，否则 default） |
| `{ handled = true }` | 不再运行其他任何东西；`tern open` 成功且该文件没有块 | 不再运行其他任何东西 |

一个 `block` 指向该主机上没有任何 Ready 插件定义的类别的路由
不会打开任何东西，并 toast 一个错误："无法打开该块"，其下为 `No
plugin on <host> defines block type <kind>`（同时以 `no
plugin block type for a route decision` 记录日志）。该决策仍然算数：
内置打开不会运行。

一个坏结果会作为路由钩子的失败报告，并计为
`nil`：

- `a route returns a decision table or nil`；
- ``a route decision has an unknown how `<how>` ``；
- `a route decision sets block, url, path or handled = true`。

## 界面元素格式化器

纯函数，作用于一个小的输入表：没有 `cx`，预算 4 毫秒，钩子名
`tab_title`、`window_title`、`status` 和 `widget <id>`（小部件的
`render`）。每个插件每种格式化器各有一个，每个小部件一个
`render`（后一次调用替换它）。结果按不同的输入
缓存（每种至多 256 个输入，之后缓存从头开始），并且每当插件的注册
发生变化或插件调用
[`tern.chrome.refresh`](#ternchromerefresh) 时缓存被清空，因此除此之外格式化器只在其输入
变化时再次运行。失败在窗口的下一次轮询时被 toast；运行超过 4 毫秒的格式化器会暂停（5 秒，若持续触发则
更长）。

### `tern.chrome.tab_title`

```lua
tern.chrome.tab_title: (fn: (tab: TabInfo) -> string?) -> ()

type TabInfo = {
	id: number,
	name: string?,
	cwd: string?,
	program: string,
	title: string,
	panes: number,
	busy: boolean,
}
```

来自第一个返回非空字符串的格式化器的标签页标题；
`nil` 或 `""` 保留 Tern 的。

| 字段 | 含义 |
| --- | --- |
| `id` | 标签页 id |
| `name` | 用户给标签页起的名字，若有 |
| `cwd` | 聚焦面板的工作目录（未知时为 `""`） |
| `program` | 聚焦面板的程序 |
| `title` | 聚焦面板的标题 |
| `panes` | 标签页中的面板数 |
| `busy` | 其中是否有命令正在运行 |

返回字符串或 `nil` 以外的任何东西会以 `a title
formatter returns a string or nil` 失败。

### `tern.chrome.window_title`

```lua
tern.chrome.window_title: (fn: (win: WindowInfo) -> string?) -> ()

type WindowInfo = { [string]: any }
```

来自第一个返回非空字符串的格式化器的窗口标题。运行时传入这些字段：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `space` | `string` | 当前会话的名称 |
| `tab` | `string?` | 活动标签页的标题 |
| `pane` | `number?` | 聚焦的面板 |
| `cwd` | `string?` | 聚焦面板的工作目录 |
| `tabs` | `number` | 当前会话中的标签页数 |

### `tern.chrome.status`

```lua
tern.chrome.status: (fn: (pane: StatusPaneInfo) -> { StatusSegment }?) -> ()

type StatusPaneInfo = {
	pane: number,
	cwd: string?,
	program: string,
	title: string,
	busy: boolean,
}

type StatusSegment = {
	text: string,
	icon: string?,
	tone: string?,
	command: string?,
}
```

聚焦面板的段，当用户放置时显示在小部件栏的 **Plugin segments**
小部件（`status`）中。每个插件的段都显示，按
插件顺序；`nil` 不添加任何段。声明将 `cwd` 类型设为可选；窗口
总是设置它，目录未知时为 `""`。

`busy` 在 shell 集成报告命令正在运行时为 true，在它完成或面板的
程序退出后为 false。它是格式化器缓存键的一部分；它不会为没有
shell 集成的程序推断活动状态。

| 段字段 | 含义 |
| --- | --- |
| `text` | 它的文本（必填） |
| `icon` | 一个 Tern 图标名，显示在文本之前 |
| `tone` | 设置 `data-tone`（`"accent"`、`"muted"`、`"error"` 等） |
| `command` | 任意动作名（[内置动作](/notes/tern/reference/actions/)），点击时运行 |

段渲染为 `#widgetbar` 的 `status` 小部件内的 `.wg-seg[data-plugin="<id>"]`，
设置了 `data-tone` 时带上它，可点击时带 `on` 类和
`role="button"`。无法解析的 `command` 在点击时 toast「状态段的命令未知」。不是列表或 `nil` 的结果
以 `a status formatter returns a list of segments or nil` 失败。

```lua
tern.chrome.status(function(pane)
	if pane.program == "kubectl" then
		return { { text = "k8s", icon = "box", tone = "accent", command = "plugin.k8s.contexts" } }
	end
	return nil
end)
```

### `tern.chrome.widget`

```lua
tern.chrome.widget: (id: string, spec: WidgetSpec?) -> ()

type WidgetSpec = {
	name: string,
	description: string?,
	icon: string?,
	styles: { "text" | "bar" | "ring" | "graph" }?,
	render: (pane: StatusPaneInfo?) -> WidgetView?,
}

type WidgetView = {
	text: string,
	icon: string?,
	tone: string?,
	title: string?,
	command: string?,
	value: number?,
	series: { number }?,
	card: { WidgetCardRow }?,
}

type WidgetCardRow = {
	id: string?,
	label: string?,
	text: string?,
	href: string?,
	tone: string?,
	actions: { { id: string, label: string, selected: boolean? } }?,
	heading: boolean?,
	tabs: boolean?,
	meter: number?,
	chart: WidgetCardChart?,
	slider: WidgetCardSlider?,
}

type WidgetCardChart = {
	kind: ("bars" | "spark")?,
	series: { WidgetCardBar | number },
	marks: { WidgetCardBar | number }?,
	min: number?,
	max: number?,
}

type WidgetCardSlider = {
	value: number,
	min: number?,
	max: number?,
	step: number?,
	format: ("number" | "percent" | "duration")?,
	unit: string?,
}

type WidgetCardBar = { value: number, label: string?, title: string?, tone: string? }
```

沿窗口底部向小部件栏提供小部件 `id`，在那里它是
`<plugin>/<id>`；用户从小部件栏的编辑器（调色板 › **编辑
小部件…**）放置它。它是一次注册，在做出它的调用返回时读取；
再次提供相同的 `id` 会原地替换该小部件，`spec` 为
`nil` 则将其移除。小部件按插件 id 列出，然后按它们被
提供的顺序。

窗口半部的 `render` 在本窗口、本机运行：它读取的内容
（`tern.kv`、`tern.fs`、`tern.process`）是本机的，即使
聚焦面板运行在远程主机上。显示主机保存的状态的小部件应放在
主机半部
（[主机 API](/notes/tern/reference/api-host/#ternchromewidget)）：它在那里渲染，并触及
连接到该主机的每个窗口。相同 id 的窗口半部小部件
在其窗口中胜出。

| Spec 字段 | 含义 |
| --- | --- |
| `name` | 小部件在编辑器中的名称（必填） |
| `description` | 编辑器中名称下方的一行 |
| `icon` | 绘制在小部件之前的 Tern 图标名 |
| `styles` | 用户可以挑选的样式，默认的在前；默认 `{ "text" }` |
| `render` | 一个格式化器（必填）：聚焦面板的视图，没有聚焦时为 `nil` |

| 视图字段 | 含义 |
| --- | --- |
| `text` | 它的文本（必填；可以为空） |
| `icon` | 一个 Tern 图标名，替代声明的那个 |
| `tone` | 设置 `data-tone`（`"accent"`、`"muted"`、`"error"` 等） |
| `title` | 它的工具提示 |
| `command` | 任意动作名（[内置动作](/notes/tern/reference/actions/)），点击时运行 |
| `value` | 0–1（钳制；NaN 视为无）：`bar` 与 `ring` 画多满 |
| `series` | 每个 0–1（钳制），最旧的在前；`graph` 画最新的 120 个 |
| `card` | 它的悬停卡片代替 `title` 的各行显示的内容（[小部件卡片](#widget-cards)） |

每种样式都显示 `text`；`bar` 与 `ring` 在它之前画 `value`，`graph`
把 `series` 画成 sparkline。小部件渲染为
`#widgetbar .wg[data-widget="<plugin>/<id>"][data-plugin="<plugin>"]`，
带 `data-style`、设置了的 `data-tone`，可点击时带 `on` 类与
`role="button"`；参见[界面元素与样式](/notes/tern/guides/chrome/#widgets)。

对不是"小写字母后跟至多 31 个小写字母、数字和 `-`"的 id
引发 ``tern.chrome.widget: bad id `<id>` ``，并引发
``tern.chrome.widget `<id>`: `` 后跟 `no name`、`no render function`、
``unknown icon `<name>` `` 或 ``unknown style `<word>` ``。不是表或
`nil` 的 `render` 结果以 `a widget's render returns a view
table or nil` 失败；类型错误的字段以 ``a widget view's `<field>` is
<type>`` 失败。失败以 `Plugin <name>: widget <id> failed` toast。

```lua
tern.chrome.widget("context", {
	name = "Kube context",
	icon = "box",
	render = function(pane)
		if pane == nil or pane.program ~= "kubectl" then
			return nil
		end
		return { text = context, tone = "accent", command = "plugin.k8s.contexts" }
	end,
})
```

#### 小部件卡片

指针停在小部件上（或点击没有 `command` 的小部件）会显示
它的卡片：小部件的图标与名称，然后 `title` 的每一行作为一行，
`Label: value` 拆成两半。带 `card` 的视图改为
显示那些行，如同 Tern 自己的小部件那样：一个标签、一个可以
链接的文本、按钮、小节标题、标签页、量表、条形图和滑块。

| 行字段 | 含义 |
| --- | --- |
| `id` | 该行的 id，1–64 个字符：其按钮与其滑块的事件以 `row` 携带它，该行的元素以 `data-id` 携带它。带 `actions` 或 `slider` 时必填 |
| `label` | 显示在文本之前，至多 200 字符；标题行在其右端安静地显示它 |
| `text` | 它的文本，至多 200 字符。除非该行有 `chart`、`tabs` 或 `slider`，否则必填 |
| `href` | 文本打开的链接，如同插件视图中的 `href` span 那样：⌘-点击（PC：Ctrl-点击），或当设置 › 通用 › 链接 › **打开链接的方式**为 **Click** 时的普通点击。带主机的 `http`/`https` URL（按设置 › 通用 › 链接打开浏览器块或浏览器）、`file:` URL，或被 [`tern.route.link`](#ternroutelink) 处理函数认领的 `tern-<plugin>:` URL |
| `tone` | 给文本着色（`"accent"`、`"muted"`、`"ok"`、`"warn"`、`"error"`）；该行的 `data-tone` |
| `actions` | 文本之后至多 3 个按钮（带 `tabs` 时 6 个），每个 `{ id, label, selected? }`（各 1–64 字符）。`selected = true` 显示按钮被按下（`aria-pressed`） |
| `heading` | `true` 在该行处开始卡片的新一节：上方一条细线，它的 `text` 作为该节的标题。把指标按标题分组 |
| `tabs` | `true` 把该行的 `actions` 画成横跨它的标签页，即 Tern 的分段控件；`selected = true` 的那个是当前项。点击像按钮一样传递 `widget_action`，因此处理函数切换卡片显示的内容并调用 `tern.chrome.refresh` |
| `meter` | 标签与文本之下独立一行上的量表：多满，0–1（钳制）。tone `"warn"` 给它着色，`"error"` 使它变红 |
| `chart` | 标签与文本之下独立一行上的图表（[见下](#card-charts)） |
| `slider` | 该行末端的滑块，挨着它的标签；该行有文本时在文本之下独立一行（[见下](#card-sliders)） |

##### 卡片图表

行的 `chart` 用相同的序列画出[`chart` 元素](/notes/tern/elements/motion/#chart)的 `bars` 或 `spark`：

| 图表字段 | 含义 |
| --- | --- |
| `kind` | `"bars"`（默认）：每项一根共占卡片宽度的条，2 行高，至多 24 px 宽。`"spark"`：一行高的细条 |
| `series` | 每项一根，按顺序；保留最新的 120 个。每个是 `{ value, label?, title?, tone? }` 或裸数字。高度相对域；零、负数或缺失的值画 1 px 的小段。指针停在条上显示其 `title`，否则 `label`（各至多 200 字符）。`tone`（`"accent"`、`"muted"`、`"ok"`、`"warn"`、`"error"`）以该 tone 填充该条，取代卡片的墨色 |
| `marks` | 至多 4 条横跨图表的虚线（预算、目标），每个 `{ value, title?, tone? }` 或裸数字，标题方式同条形 |
| `min`, `max` | 域：从 `min`（默认 0）到 `max`（默认最大值或标记）；有限数。超过 `max` 的值画满高 |

##### 卡片滑块

行的 `slider` 是 Tern 的滑块，作用于由步进构成的轨道，如同视图的[`slider` 元素](/notes/tern/elements/input/#slider)所接受的那样，值的文本在轨道旁边：

| 滑块字段 | 含义 |
| --- | --- |
| `value` | 它显示的值（必填），落在最近的步上 |
| `min`, `max` | 轨道，有限数：从 `min`（默认 0）到 `max`（默认 100，至少为 `min`） |
| `step` | 一步移动多远，大于 0（默认为跨度的数量级的百分之一：0–100 上是 1，0–1 上是 0.01）。从 `min` 到 `max` 至多 1001 步 |
| `format` | 值如何读出：`"number"`（默认，步的小数位然后 `unit`）、`"percent"`（`0.72` 读作 `72%`）或 `"duration"`（毫秒显示为 `1.2 s`） |
| `unit` | 显示在 `"number"` 值之后，至多 64 字符 |

点击或拖动后松开滑块会传递
`widget_action`，带 `act = "change"` 和 `value`，即它落到的
步；拖动途中经过的步不传递任何东西。在视图另有说明之前，滑块显示它被
松开的位置，因此存储该值并调用 `tern.chrome.refresh` 的处理函数能让两者保持同步。

```lua
tern.chrome.widget("player", {
	name = "Player",
	render = function()
		return { text = track, card = {
			{ id = "volume", label = "Volume", slider = { value = volume, max = 1, step = 0.05, format = "percent" } },
		} }
	end,
})

tern.on("widget_action", function(ev, cx)
	if ev.widget == "player" and ev.row == "volume" and ev.act == "change" then
		volume = ev.value
		player:set_volume(volume)
		tern.chrome.refresh()
	end
end)
```

卡片保留它的前 32 行。违反这些规则的行（没有
`chart`、`tabs` 或 `slider` 却没有 `text`，类型错误或超长的字段，
其他协议的 `href`，超出允许数量的按钮，带 `tabs` 却没有
`actions`，没有行的 `id` 的按钮或滑块，没有
`series` 的图表，未知的图表 `kind`，超过 4 个标记，没有
`value` 的滑块、`max` 低于 `min`、`step` 不大于 0、超过 1001
步或未知的 `format`）被略去并记入 Tern 的日志；
视图的其余部分仍然显示。不是列表的 `card` 如同其他类型错误的字段一样使 render 失败。Tern 早于
标题、标签页、量表、图表和滑块的窗口只显示那些行的 label 与 text。

卡片是 `.wgc[data-widget="<plugin>/<id>"]`；每行是
`.wgc-plugin-rows` 小节内的 `.wgc-plugin-row[data-id="<id>"]`，因此
[`tern.css`](#terncss) 样式表可以按 id 定位某一行。

点击按钮会向提供该小部件的那一半发送 `widget_action`，如同画布的按钮向其
所有者发送 `canvas_action`
（[事件](/notes/tern/reference/events/#widget_action)）那样：`{ widget, row, act }`，即小部件的
id、行的 `id` 与按钮的 `id`；滑块的松开再加上 `value`
（[卡片滑块](#card-sliders)）。在窗口半部，注册
`tern.on("widget_action", function(ev, cx) ... end)`；第一个真值
返回接受该点击，当没有返回真值时窗口 toast `Nothing
handles “<act>” here`。主机半部的处理函数获得 `(ev, cx: EffectCx)`
（[主机 API](/notes/tern/reference/api-host/#ternon)），其中 `ev.window` 是点击窗口的
键；连接到 Tern 早于小部件动作的主机的窗口，其该主机的
按钮显示为禁用，Tern 早于卡片滑块的则其滑块如此。按钮点击后卡片保持打开，
因此改变小部件显示内容并调用
[`tern.chrome.refresh`](#ternchromerefresh) 的处理函数会原地更新卡片。

一个"开发服务器"小部件，每个服务器一行，其 URL 作为链接，还有一个
Stop 按钮，放在主机半部（服务器运行在面板所在之处）：

```lua
-- name -> { port = number, child = Child }: each server the plugin
-- started with tern.process.spawn.
local servers = {}

tern.chrome.widget("servers", {
	name = "Dev servers",
	description = "Local dev servers and their URLs",
	icon = "globe",
	render = function()
		local rows = {}
		for name, server in servers do
			local url = `http://localhost:{server.port}`
			table.insert(rows, {
				id = name,
				label = name,
				text = url,
				href = url,
				tone = "ok",
				actions = { { id = "stop", label = "Stop" } },
			})
		end
		if #rows == 0 then
			return nil
		end
		table.sort(rows, function(a, b) return a.id < b.id end)
		return { text = `{#rows} up`, tone = "accent", card = rows }
	end,
})

tern.on("widget_action", function(ev, cx)
	local server = servers[ev.row]
	if ev.widget == "servers" and ev.act == "stop" and server then
		server.child:kill()
		servers[ev.row] = nil
		tern.chrome.refresh()
	end
end)
```

一个 AI 支出小部件，其卡片有 Budget 和 Daily 两个标签页：本月份额的
量表，以及每天一根条，悬停时显示日期与花费：

```lua
-- Filled by a poll: dollars spent this month, the budget, and per day.
local month, budget = 41.2, 100
local days: { { date: string, cost: number } } = {}
local tab = "budget"

tern.chrome.widget("spend", {
	name = "AI spend",
	icon = "gauge",
	styles = { "bar", "text" },
	render = function()
		local rows = {
			{ id = "tab", tabs = true, actions = {
				{ id = "budget", label = "Budget", selected = tab == "budget" },
				{ id = "daily", label = "Daily", selected = tab == "daily" },
			} },
		}
		if tab == "budget" then
			table.insert(rows, { text = "This month", heading = true })
			table.insert(rows, {
				label = "Spent",
				text = string.format("$%.2f of $%d", month, budget),
				meter = month / budget,
				tone = month > budget * 0.8 and "warn" or nil,
			})
		else
			local series = {}
			for _, day in days do
				table.insert(series, { value = day.cost, title = string.format("%s · $%.2f", day.date, day.cost) })
			end
			table.insert(rows, { text = "Last 30 days", heading = true })
			table.insert(rows, { id = "days", chart = { series = series, marks = { { value = budget / 30, title = "Daily budget" } } } })
		end
		return { text = string.format("$%.0f", month), value = month / budget, card = rows }
	end,
})

tern.on("widget_action", function(ev)
	if ev.widget == "spend" and ev.row == "tab" then
		tab = ev.act
		tern.chrome.refresh()
		return true
	end
end)
```

### `tern.chrome.program_icon`

```lua
tern.chrome.program_icon: (program: string, icon: string?) -> ()
```

为 `program` 选择标签页、调色板的面板行、停驻卡片和
其他显示面板程序图标的地方佩戴的图标，取代 Tern 自己的。它是
一次注册，不是格式化器：它像命令或绑定一样，在做出它的
调用返回时读取。

| 参数 | 含义 |
| --- | --- |
| `program` | 一个程序键，按图标的 `data-program` 属性的写法（`codex`、`claude`、`vim`（Vim 与 Neovim）、`node`、`shell`、`other`；[界面元素与样式](/notes/tern/guides/chrome/#program-icons) 列出了它们），或一个命令名（`nvim`、`npm`、`aider`：`TabInfo.program` 给出的那种）。匹配时忽略大小写。 |
| `icon` | 一个 Tern 图标名（[图标名](/notes/tern/elements/data/#icon-names)）：`provider-openai`、`provider:openai`（模型提供者的标志）、`sparkle`、应用贴片如 `tile-omp`。`nil` 取回本插件对 `program` 的选择。 |

面板图标的次序，先到后：它自己的会话图标（omp 的
会话设置的那个），然后是第一个插件（按 id 顺序）对面板
命令名的选择，然后对其程序键，然后是 `program_icons`
设置对命令名的，然后对键，最后是 Tern 的。应用贴片
（`tile-*`）原样替换标签页的卡片；任何其他图标画在
空白卡片上。纯文本标签页以标签页的文本颜色平画它。

对没有任何图标的名字引发 ``tern.chrome.program_icon: unknown icon `<name>` ``，
对空白程序引发 `tern.chrome.program_icon: empty program`。

```lua
-- Codex tabs wear OpenAI's mark instead of Codex's tile.
tern.chrome.program_icon("codex", "provider-openai")
```

### `tern.chrome.refresh`

```lua
tern.chrome.refresh: () -> ()
```

丢弃本窗口每个格式化器的缓存结果并唤醒窗口，
它在下一帧重绘其标签页、小部件栏与标题：每个
格式化器以当前输入再次运行。在格式化器在其输入之外读取的数据变化后
调用它（由定时器、进程、事件喂给的 upvalue）。其他窗口保留
它们的缓存；每个窗口运行自己的窗口半部。

从格式化器中调用会引发 `tern.chrome.refresh: not from a
formatter`。只有有东西可计时的时候，滴答的段才从定时器刷新：

```lua
local started: { [number]: number } = {}
local tick: TimerHandle? = nil

local function schedule()
	if tick == nil and next(started) ~= nil then
		tick = tern.timer(1000, function()
			tick = nil
			tern.chrome.refresh()
			schedule()
		end)
	end
end

tern.on("command_started", function(ev, _cx)
	started[ev.pane] = tern.now()
	schedule()
end)
tern.on("command_finished", function(ev, _cx)
	started[ev.pane] = nil
	tern.chrome.refresh()
end)

tern.chrome.status(function(pane)
	local since = started[pane.pane]
	if since == nil then
		return nil
	end
	return { { text = string.format("%ds", (tern.now() - since) // 1000), icon = "clock" } }
end)
```

## `tern.files.button`

```lua
tern.files.button: (def: FilesButtonDef) -> ()

type FilesButtonDef = {
	id: string,
	title: string,
	icon: string?,
	run: (files: FilesInfo, cx: WindowCx) -> (),
}

type FilesInfo = {
	root: string?,
	host: string,
	selection: { string },
	tab: "files" | "changes" | "refs",
}
```

向 Files 面板的头部、More 之前添加一个按钮
（[界面元素与样式](/notes/tern/guides/chrome/#files-pane-buttons)）。
每个插件的按钮都显示，按插件顺序。如同头部自己的
工具，它们在指针悬于面板上时淡入，且有
键盘焦点时显示一个。与那些工具不同，它们在 Changes 和 Refs 标签页
以及狭窄面板中依然显示。

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `id` | yes | ASCII 字母、数字、`_` 和 `-` |
| `title` | yes | 工具提示与无障碍名称 |
| `icon` | no | 一个 Tern 图标名；未知或缺席显示 `puzzle` |
| `run` | yes | 点击时以该面板和全新的 `cx` 运行，钩子 `files button <id>`，50 毫秒 |

| `files` 字段 | 含义 |
| --- | --- |
| `root` | 面板显示的文件夹，其主机上的绝对路径；不显示时为 `nil` |
| `host` | 该文件夹的主机名；没有文件夹时为 `""` |
| `selection` | 选中行的绝对路径，其中选中的文件夹代表其被选中的后代；没有选区时为光标行的路径；可以为空 |
| `tab` | 面板显示的标签页 |

引发 ``tern.files.button: bad id `<id>` (letters, digits, `_` and `-`)``，
以及当 `title` 不是字符串或 `run` 不是函数时的
转换错误。再次注册一个 `id` 会原地替换该按钮。处理函数错误
像其他钩子的一样被 toast。

按钮渲染为头部 `.ft-tools` 内 `.ft-plugins` 中的
`<button class="icon-btn ft-hb ft-rv ft-plugin"
data-plugin="<plugin>" data-id="<id>">`，因此 `tern.css` 可以给
某一款式样。

```lua
tern.files.button({
	id = "butler",
	title = "Open in Butler",
	icon = "sparkle",
	run = function(files, cx)
		local target = files.selection[1] or files.root
		if target then
			cx:open(target, "beside")
		end
	end,
})
```

## `tern.css`

```lua
tern.css: (name: string, source: string) -> ()
```

将 `source` 安装为全局样式表 `plugin:local:<plugin>:<name>`，置于
Tern 自己的样式表之后，或替换该名称的样式表。清单的
`styles` 是样式表 `plugin:local:<plugin>:styles`。

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `name` | `string` | ASCII 字母、数字、`_` 和 `-`；不能是 `styles` |
| `source` | `string` | CSS |

引发 ``tern.css: bad name `<name>` (letters, digits, `_` and `-`; not
`styles`)``。CSS 解析错误不引发；它们以 `plugin style
sheet has errors` 记录。一次重载会移除每个插件样式表并
重新安装它们。（`tern.d.luau` 将样式表命名为
`plugin:<plugin>:<name>`；运行时使用这里所示的 `local`
段。）Web 标签页不运行窗口入口，因此
`tern.css` 样式表从不到达它；它从目录安装其
守护进程的 Ready 插件的清单 `styles`。

插件块的区域元素（`.sf-main`、`.sf-dock`、`.sf-layer`）带有
`data-surface="plugin.<plugin>.<id>"`；lens 块带有
`.sf-block[data-role="lens.plugin.<plugin>.<id>"]`。参见
[界面元素与样式](/notes/tern/guides/chrome/)。

```lua
tern.css("status", [[
#widgetbar .wg-seg[data-plugin="k8s"] { color: var(--accent); }
]])
```

## `tern.on`

```lua
tern.on: (name: string, fn: (...any) -> ...any) -> ()
```

将 `fn` 订阅到窗口事件 `name`。处理函数接收 payload 和
一个全新的 `cx`，`window_start` 例外——它只接收 `cx`。

| 事件 | 处理函数 |
| --- | --- |
| `window_start` | `(cx)` |
| `focus` | `({pane, tab}, cx)` |
| `pane_created`, `pane_closed` | `({pane}, cx)` |
| `tab_created`, `tab_closed` | `({tab}, cx)` |
| `command_started` | `({pane, line}, cx)` |
| `command_finished` | `({pane, line, status, took_ms}, cx)` |
| `cwd` | `({pane, path}, cx)` |
| `title` | `({pane, title}, cx)` |
| `agent_state` | `({pane, old, new}, cx)`：一个代理的状态，如 `cx.agents:list()` 给出的（`working`、`waiting_input`、`idle`、`exited`）发生了变化；自上次查看以来新出现的代理 `old` 为 `nil` |
| `agent_finished` | `({pane, result}, cx)`：一个代理的回合结束了（`result` 是它报告的 `done` 或 `failed`）或代理结束了（`exited`，或随其块一起 `closed`） |
| `float_moved` | `({pane, tab, over, corner?, stashed?, docked?}, cx)`：用户松开了他们拖动或抛出的浮窗；它吸附到 `over` 的 `corner`，滑到 `stashed` 边缘，或停靠在 `over` 的 `docked` 一侧 |
| `session_ended` | `({session, name, shown}, cx)`：一个会话消失了（在此处、别处或通过 `tern kill session` 关闭，或被退出码 0 的 `--end-on-success` 块结束）；当它就是显示中的那个（`shown`）时，窗口已经显示它之前显示的会话 |
| `budget` | `({hook, state, ms?, paused_ms?}, cx)`：本插件自己的某个钩子因超出预算而暂停（`state = "paused"`，其预算 `ms`，暂停时长 `paused_ms`）或恢复（`state = "resumed"`） |
| `canvas_action` | `(ev: CanvasAction, cx) -> boolean?`，仅针对本插件拥有的画布 |
| `canvas_resized` | `(ev: CanvasResized, cx)`：用户拖动（或重置）了本插件拥有的画布中的 `split` 后松开；画布已将 `ev.sizes` 保留为该 split 的 `sizes`（[画布 cx](#canvas-cx)） |
| `widget_action` | `(ev: {widget, row, act}, cx) -> boolean?`：点击了本插件某个小部件卡片的按钮（[小部件卡片](#widget-cards)）；第一个真值返回接受它 |
| `annotation` | `(ev: {pane, id, act}, cx) -> boolean?`：点击了本插件的某条标注，或指针进入或离开它（[标注](#annotations)）；第一个真值返回阻止其余的 |
| `notification_action` | `(ev: {id, pane?}, cx)`：点击了本插件的某条通知（[系统通知](#system-notifications)）；Tern 已在最前，当通知指名的 `pane` 仍打开时在其上 |
| `editor_hover` | `(ev: EditorHover, cx)`：指针停在本机文件编辑器的某个词上；`ev.word`、`ev.position` 和 `ev.range`（从零起，UTF-16）说明位置，`ev:read()` 给出未保存的文本，第一个 `ev:reply(markdown)` 填充悬停卡片，现在或在悬停仍有效时稍后（[事件](/notes/tern/reference/events/#editor_hover)） |
| `process_exit` | `({pid, status, stdout, stderr, timed_out}, cx)`：本插件在前一个 VM 中于本窗口启动的 `tern.process.run` 子进程，在该 VM 消失之后结束了（[事件](/notes/tern/reference/events/#unload-and-process_exit)） |
| `unload` | `(cx)`：一次重载即将在本窗口替换本插件的 VM，或插件正在被关闭 |

引发 ``tern.on: unknown window event `<name>` ``。钩子名就是事件
名。[事件](/notes/tern/reference/events/#window-events) 涵盖每个事件何时
以及以何种顺序触发。

## `tern.secrets`

```lua
tern.secrets.get: (name: string) -> Awaitable<string?>
tern.secrets.set: (name: string, value: string?) -> Awaitable<nil>
```

将插件的凭据（API 密钥、OAuth 令牌）保存在系统的安全
存储中，而不是普通文件：macOS 的登录钥匙串、
Windows 的凭据管理器、Linux 的 Secret Service，当系统存储
失败时回退到 Tern 状态目录下仅所有者可读的文件。一次
开发构建仅将它们保存在那些文件中，无头会话
（`tern shot`、`serve`、测试）保存在内存中，每次启动都是全新的。

| 函数 | 行为 |
| --- | --- |
| `get(name)` | 以存储在 `name` 下的密文（任意字节）解析，或 `nil` |
| `set(name, value)` | 将 `value`（任意字节，至多 64 KiB）存储在 `name` 下，替换已有的，并以 `nil` 解析；`nil` 值删除它 |

每个密钥存储在账户 `plugin.<plugin id>.<name>` 下，因此一个
插件只读写自己的。名称匹配 `[a-z0-9][a-z0-9._-]{0,63}`。

存储可能在系统要求解锁钥匙串时阻塞，因此两个
调用都在 UI 线程之外运行并返回 awaitable：插件使用
`:next(function(value, err, cx) … end)`。坏名称、超过 64 KiB
的值（在触碰存储之前检查）和存储失败使
awaitable 以 `tern.secrets.get: <reason>` 或 `tern.secrets.set: <reason>` 失败；
调用时除非字符串参数外什么都不引发。钥匙串保持
锁定（用户关闭了解锁提示）的密文使 `get` 失败
而不是解析为 `nil`：它在那里，只是拿不到。

仅窗口插件半部：主机半部和 Carly 自己的 Lua VM 不
有 `tern.secrets`。Carly 只能通过
插件的导出触及插件的凭据。

```lua
tern.secrets.get("api.token"):next(function(token, err, cx)
	if err then
		cx:toast("error", "Keychain", err)
	elseif not token then
		cx:toast("info", "Sign in first")
	else
		tern.fetch("https://api.example.com/me", {
			headers = { Authorization = "Bearer " .. token },
		}, function(result, cx) … end)
	end
end)
```

## 窗口 cx

Carly 使用与已加载的窗口插件相同的窗口方法和能力：
向任意指定面板键入、toast 与剪贴板效果、布局更改、
创建、聚焦、显示、关闭以及每个命令或动作。聚焦与显示
使用普通的插件默认值；面板关闭使用原始的会话操作，而不是
Carly 特有的确认守卫。参数校验、未知目标与
底层操作失败仍然适用。

插件的打开仍不经过路由。Carly 的文件打开使用 origin `carly`；她的 URL
打开会咨询链接路由。

```lua
declare extern type WindowCx with
	session: SessionCx
	layout: LayoutCx
	canvas: CanvasCx
	docs: DocsCx
	board: BoardCx
	browser: BrowserCx
	db: DbCx
	settings: SettingsCx
	git: GitCx
	notebook: NotebookCx
	actions: ActionsCx
	agents: AgentsCx
	procs: ProcsCx
	screen: ScreenCx
	function run(self, pane: number, text: string): ()
	function open(self, target: string, how: How?, reveal: Reveal?): ()
	function new_block(self, kind: string, args: { string }?, how: How?, opts: BlockOpts?): number?
	function command(self, id: string): ()
	function action(self, name: string): ()
	function ask_carly(self, text: string): ()
	function pick(self, opts: PickOptions): Awaitable<PickItem?>
	function prompt(self, opts: PromptOptions?): Awaitable<string?>
	function toast(self, level: ToastLevel, text: string, sub: string?): ()
	function notify(self, opts: NotifyOptions): boolean
	function remove_notification(self, id: string?): ()
	function copy(self, text: string): ()
	function window_key(self): string
end

type ToastLevel = "success" | "info" | "warning" | "error"
type BlockOpts = { focus: boolean?, target: number?, dir: Dir?, ratio: number? }
type NotifyOptions = { title: string, body: string?, id: string?, sound: boolean?, pane: number? }
```

进行操作的窗口处理函数获得一个 `cx`：命令、绑定、覆盖、
路由、`available` 检查、窗口事件，以及窗口定时器、进程与
fetch 回调。`cx` 只在收到它的那次调用期间有效；之后使用
存储的它会引发错误。定时器、进程与 fetch 回调获得
全新的一个。当它的另一个调用仍在运行时通过一个 `cx`
发起调用会引发 `cx is already in use`。

| 成员 | 行为 | 抛出 |
| --- | --- | --- |
| `cx.session` | [会话 cx](#session-cx) | |
| `cx.sessions` | 会话列表/当前/创建/切换/重命名/关闭/锁定/解锁 | 未知会话或空白名称 |
| `cx.hosts` | 主机列表/当前/添加/切换/信任/断开/终端 | 未知或已断开的主机；指纹不匹配 |
| `cx.board` | [看板 cx](#board-cx)（桌面） | 未知/过期的卡片或泳道；无效元数据；磁盘错误 |
| `cx.browser` | [浏览器 cx](#browser-cx) | |
| `cx.db` | [数据库 cx](#database-cx)（桌面） | |
| `cx.settings` | [设置 cx](#settings-cx) | 未知键/类型/枚举或无效键绑定 |
| `cx.git` | [Git cx](#git-cx) | 桌面 |
| `cx.notebook` | [笔记本 cx](#notebook-cx) | |
| `cx.actions` | [动作 cx](#actions-cx) | |
| `cx.agents` | [代理 cx](#agent-cx) | |
| `cx.procs` | [进程 cx](#processes-cx)，仅本地桌面 | |
| `cx.layout` | [布局 cx](#layout-cx) | |
| `cx.canvas` | [画布 cx](#canvas-cx) | |
| `cx.whiteboard` | [白板 cx](#whiteboard-cx)（桌面） | |
| `cx.docs` | [文档 cx](#documents-cx)（桌面） | |
| `cx:run(pane, text)` | 将 `text` 作为键入写入面板的程序；以 `"\r"` 结尾来运行 shell 命令 | `no program runs in that pane` |
| `cx:open(target, how?)` | Tern 自己的打开（不经过路由）。带 `how` 时，路径（绝对路径、`file://`，或相对于聚焦面板目录的相对路径）在按 `how` 放置的文件块中打开。不带 `how` 时，或对非路径，`target` 作为聚焦面板中点击的链接打开：文件进入文件块，文件夹进入 Files 面板，web 链接进入浏览器块或浏览器，其他任何东西经过系统 | ``unknown how `<how>` `` |
| `cx:new_block(kind, args?, how?, opts?)` | 在窗口当前主机上以 `args` 打开 `kind`（`"<plugin>.<id>"`）的插件块，按 `how` 放置（默认 `default`），并聚焦它（`opts.focus = false` 保持已显示的焦点）。`opts.target`、`opts.dir` 与 `opts.ratio` 像 `cx.canvas:open` 一样[放置并设定尺寸](#opening-at-a-saved-size)。返回其面板，或 `nil`（不 toast：由调用者决定）当那里没有 Ready 插件定义 `kind` | ``unknown how `<how>` ``；坏的 `target`、`dir` 或 `ratio` |
| `cx:command(id)` | 运行内置命令 `id`；覆盖不运行 | ``unknown command `<id>` `` |
| `cx:action(name)` | 运行任意键映射动作，包括 `plugin.<id>.<command>`，对 Carly 也以普通窗口插件能力 | 未知动作或插件处理函数 |
| `cx:ask_carly(text)` | 从任何窗口插件上下文打开 Carly 并询问一个已显示的问题，包括回调、导出和 Carly 自己 | 空问题 |
| `cx:pick(opts)` | [请用户](#asking-the-user)在聚焦面板上方的选择器中从 `opts.items` 中选一个；以所选条目解析，取消时为 `nil` | `cx:pick: items is missing`、`cx:pick: items is empty`、`cx:pick: item <n> is not a table`、`cx:pick: item <n> has no label` |
| `cx:prompt(opts?)` | [请用户](#asking-the-user)在聚焦面板上方的字段中键入一行；以文本解析，取消时为 `nil` | |
| `cx:toast(level, text, sub?)` | 在本窗口显示 toast；`sub` 是第二行 | ``unknown toast level `<level>` (success, info, warning or error)`` |
| `cx:notify(opts)` | 当 Tern 不是活动应用时，以 Tern 的名义[发布系统通知](#system-notifications)；发布时为 `true`，Tern 活跃时为 `false`（什么都不发布：改为 toast） | `cx:notify: title is missing`、`cx:notify: only plugins post notifications`（Carly） |
| `cx:remove_notification(id?)` | 撤回本插件的通知 `id`（默认 `""`），无论是否已显示 | `cx:notify: only plugins post notifications`（Carly） |
| `cx:copy(text)` | 将 `text` 放上剪贴板 | |
| `cx:window_key()` | 本窗口的键：`tern … --window KEY` 接受的东西，`tern inspect` 在每个客户端的 `conn` 旁列出（第一个窗口为 `""`，其余为 `"2"`、`"3"` 等）。从窗口上下文用 `tern.process.run` 启动的进程以 `TERN_WINDOW_KEY` 得到它，因此它们运行的 `tern …` 命令无需 `--window` 就能到达本窗口 | |

`how` 值：`default`、`beside`、`split`（与 `beside` 相同）、`below`、
`tab`、`replace`（替换聚焦块；无聚焦时为
`default`）、`over`（见下）、`preview`。`replace` 与 `preview` 放置
文件：`cx:new_block` 对除 `below`、`tab` 和 `over` 之外的每个值
都在聚焦块旁打开其插件块，且只有 `over` 占据另一个块的位置。

`over` 在聚焦面板的槽位（当 `cx:new_block` 的 `opts` 或
`cx.canvas:open` 的 spec 给出 `target` 时，在 `target` 的槽位）打开一个任意
类别的新块，如同在该面板中运行的程序接管它那样。该面板
离开视线，停驻在其会话的 deck 中，程序仍在运行。
当新块以任何途径关闭（`cx:exit`、⌘W、
`cx.layout:close`、`tern close`、其程序退出，在会话的任何
窗口中，重启之前或之后），面板回到同一
槽位，带着自己的 id 与状态，并取得焦点。关闭标签页也会把
面板放回来，并且它与标签页一起关闭：重新打开已关闭的标签页
会把标签页连同块下的样子带回来。没有聚焦时，
`over` 就是 `default`；浮于浮动面板之上时，它在该面板所
浮于的面板旁打开。期间被从 deck 移出的面板停在它被移到的
位置，块只是关闭；停驻或浮起后的块也一样。

布局与会话更改会复制到会话的其他窗口；
焦点保持本窗口自己的。

### 系统通知

`cx:notify` 在 Tern 于后台时也能到达用户，而 toast 不能：维护
自己的待处理代理队列的插件为其条目发布通知，独立于
设置 › Agents › Notifications。

| 字段 | 含义 |
| --- | --- |
| `title` | 加粗的第一行（必填） |
| `body` | 其下的文本 |
| `id` | 插件为它起的自己的 id（默认 `""`）：相同 id 的更新通知替换它，`cx:remove_notification(id)` 撤回它 |
| `sound` | `false` 静默发布 |
| `pane` | 点击时带到前面的块，通常是插件自己的一个 |

点击会把 Tern 带到前面、本窗口在前，当 `pane` 仍
打开时在其上（切换标签页与会话），然后以
`{id, pane?}` 运行插件的
[`notification_action`](/notes/tern/reference/events/#notification_action) 处理函数。Tern 活跃时
不发布任何东西，使一个事件不会通知两次：插件的
窗口视图已经显示了它。

```lua
local function needs_you(cx, agent)
	if not cx:notify({ title = agent.name, body = agent.question, id = agent.id, pane = roster }) then
		cx:toast("info", agent.name, agent.question)
	end
end

tern.on("notification_action", function(ev, cx)
	-- ev.pane is the roster, already in front: show the agent's card.
	select_agent(ev.id)
end)
```

当代理在 roster 中被处理后，`cx:remove_notification(agent.id)`
将其通知从通知中心移除。

### 询问用户

`cx:pick` 与 `cx:prompt` 用 Tern 自己的选择器向窗口前的人提
一个问题，画在聚焦面板上方而不调暗窗口其余部分
（没有面板显示时居中于调暗的窗口之上）。它们
立即返回一个 [awaitable](/notes/tern/reference/api-shared/#awaitables-and-ternsleep)；答案在
`:next(function(answer, err, cx) … end)` 中带着全新的 `cx` 到达，或
在 Carly 的 Lua 中通过 `await`。

```lua
type PickItem = {
	label: string, detail: string?, group: string?, icon: string?, current: boolean?,
	[string]: any,
}
type PickOptions = { items: { PickItem }, placeholder: string?, icon: string?, action: string? }
type PromptOptions = { value: string?, placeholder: string?, icon: string?, action: string? }
```

| 选项 | 含义 |
| --- | --- |
| `items` | 仅 `cx:pick`，必填：这些行，按此顺序。键入按 `label` 过滤；前 200 个匹配显示 |
| `value` | 仅 `cx:prompt`：字段起始的文本，已选中使键入替换它 |
| `placeholder` | 空字段的提示，也是选择器的无障碍名称 |
| `icon` | 字段的 Tern 图标；未知或缺席显示 `puzzle` |
| `action` | ↵ 做什么，显示在按键图例中：未给出时为 `select`（pick）或 `confirm`（prompt） |

| 条目字段 | 含义 |
| --- | --- |
| `label` | 该行说的内容 |
| `detail` | 标签之后的暗色文本 |
| `group` | 一组连续同 group 条目之上的标题 |
| `icon` | 该行的 Tern 图标（默认：字段的） |
| `current` | 显示一个勾，标记当前选择 |

↑/↓ 移动，↵ 回答，Esc 或在选择器外按键将其取消。
`cx:pick` 以所选条目解析：就是传入的那张表，因此
它携带的任何其他字段（路径、id）都随之返回。
`cx:prompt` 以键入的文本解析，可能为空。用户取消
选择器时，或另一个选择器、调色板或另一个插件的问题取代它时，两者
都以 `nil` 解析：一次只显示一个问题。该
awaitable 从不失败。

```lua
local function quote(s: string): string
	return "'" .. s:gsub("'", "'\\''") .. "'"
end

tern.command({
	id = "branch",
	title = "New branch…",
	icon = "branch",
	run = function(cx)
		local pane = cx.session:focused()
		cx:prompt({ placeholder = "Branch name", icon = "branch", action = "create branch" })
			:next(function(name, _err, cx)
				if name and name ~= "" and pane and cx then
					cx:run(pane, "git switch -c " .. quote(name) .. "\r")
				end
			end)
	end,
})

tern.command({
	id = "deploy",
	title = "Deploy to…",
	run = function(cx)
		cx:pick({
			placeholder = "Deploy to…",
			action = "deploy",
			items = {
				{ label = "staging", detail = "eu-west-1", group = "Pre-production", url = "https://staging.example.com" },
				{ label = "production", detail = "eu-west-1", group = "Live", url = "https://example.com" },
			},
		}):next(function(target, _err, cx)
			if target and cx then
				cx:toast("info", "Deploying to " .. target.label, target.url)
			end
		end)
	end,
})
```

### 文档 cx

桌面 `cx.docs` 在文档级别工作，而不是编辑器小部件级别。
`open(path, {how?, line?})` 返回一个面板；`new_note(title, markdown)` 通过
Tern 的种子笔记路径创建一个会话拥有的笔记，
`# title` 后跟 Markdown 正文。

所有其他方法返回 awaitable，在 Carly 中用 `await` 消费，在插件中用
`:next`：

| 方法 | 结果 |
| --- | --- |
| `read(path, {from?, lines?})` | 精确文本，包括未保存的缓冲区编辑；默认为整个文档 |
| `outline(path)` | 解析出的 Markdown 标题 `{title, level, line}`（不含代码围栏内的标题） |
| `search(path, query)` | 区分大小写的字面匹配 `{line, column, text}` |
| `write(path, text)` | 整体替换；父目录存在时创建缺失的文件 |
| `edit(path, {find, replace, all?})` | 替换第一个匹配，或所有不重叠的匹配 |
| `edit(path, {line, insert})` | 在一行（从 1 起）之前插入精确文本；EOF 接受下一行 |
| `edit(path, {heading, append})` | 追加到所命名节的末尾，其小节之后 |
| `append(path, text)` | 在 EOF 追加精确文本 |
| `save(path)` | 缓冲区保存确认后为 true；已关闭的现有文件无需保存 |

编辑返回 `{from, to}`，一个含端点的从 1 起的变更行
区间。标题是渲染/普通标题；缺失或重复的标题会失败且不做任何编辑。
缺失的 find 字符串同样失败。行号与 Unicode 字符
列从 1 开始。相对路径针对聚焦面板的目录解析。

打开的文档使用其共享缓冲区、撤销、脏状态与自动保存。已关闭的
文件使用同目录原子写入，保留编码与权限。
针对的缓冲区在此期间发生了变化的编辑会安全地失败；针对
新文本重试。操作 30 秒后超时。

```lua
local pane = cx.docs:open("/tmp/plan.md", {how = "beside"})
await(cx.docs:edit("/tmp/plan.md", {heading = "Next", append = "- Ship\n"}))
return await(cx.docs:outline("/tmp/plan.md"))
```

### 画布 cx

画布是原生的块类别 `tern.canvas`：来自窗口 Lua 的持久化、可复制
的内容，无需主机入口。包 id
`tern` 被保留。它的表面角色是 `plugin.tern.canvas`。它显示 UI
节点而没有形状：白板（canvas 块，类别 `canvas`）是
[`cx.whiteboard`](#whiteboard-cx) 的，对白板 `set` 会引发并说明这一点。

```lua
declare extern type CanvasCx with
	function open(self, spec: CanvasSpec): (number?, string?)
	function set(self, pane: number, change: CanvasChange): ()
	function get(self, pane: number): CanvasInfo?
	function list(self): { CanvasInfo }
	function reveal(self, pane: number, target: CanvasReveal): (boolean, string?)
end

type CanvasReveal = { heading: string?, anchor: string? }
type CanvasSpec = {
	title: string, about: string?, view: Node?, md: string?, dock: Node?,
	how: How?, focus: boolean?, target: number?, dir: Dir?, ratio: number?,
}
type CanvasChange = {
	title: string?, about: string?, view: Node?, md: string?, dock: Node?,
	set: { [string]: Node | false }?,
}
type CanvasInfo = {
	pane: number, owner: string, title: string, about: string,
	view: Node?, dock: Node?,
}
type CanvasAction = {
	pane: number, owner: string, act: string, node: string,
	value: string?, mods: { string }?,
	text: string?, title: string?, about: string?,
}
type CanvasResized = { pane: number, owner: string, node: string, sizes: { number } }
```

`open` 接受用 `tern.ui` 构建的 `view` 树或 Markdown `md`，
不能两者都有。它默认 `"beside"`，为插件和 Carly 聚焦
新面板；`target`、`dir` 与 `ratio` [以保存的尺寸打开它](#opening-at-a-saved-size)。
不支持画布的主机返回
`nil, err`。视图的根被绘制；`dock` 钉在底部。
视图根键 `__canvas` 保留给隐藏元数据并同步
引发。其他键被保留，包括根键 `"0"`。
`get` 读取本窗口的副本，对非画布或其状态尚未到达的画布
返回 `nil`。`list` 省略 view/dock 树。

`set` 替换提供的字段。它的 `set` 映射修补视图根
之下的路径：有键的子节点用它们的键，无键的子节点
用它们的从零起的索引（`"jobs.build"` 或 `"0"`）。`false` 移除一个节点。新
键追加到已有父节点之下；未知的父节点引发。
插件更新用它们自己的 id 命名；Carly 可以更新任何画布。创建者的
插件 id，或 `"carly"`，保持存储。任何调用者都可以读取画布。

`reveal` 将画布的面板滚动到它绘制的 Markdown（`md`，
或其视图中的 `md` 节点）的一个标题，按其文本
（`{heading = "Setup guide"}`）或链接的片段
（`{anchor = "setup-guide"}`，允许 `#` 与 GitHub 的
`user-content-` 前缀）命名。标题按 GitHub 的方式锚定：
小写、去标点、空格为 `-`，重复的标题在每个 Markdown
视图中编号 `notes-1`、`notes-2`、…。滚动完成后返回 `true`，
或当面板没有画这样的标题时返回 `false` 与原因（同一处理函数中的
视图 `set` 在下一帧才绘制）。两个字段恰好给一个；
不是画布的面板引发。跟随自己的
`[Setup](#setup-guide)` 链接的插件从其 `canvas_action` 或链接
路由处理函数调用它；它留给 Tern 的 `#fragment` 链接以同样的方式滚动。

限制为每次编码更改 256 KiB、2000 个节点、深度 32、标题 80 字符、
`about` 2000。无效的树与路径在发送前
引发，表未声明的字段（包括 `owner`）以及无
字段的 `set` 也是。输入/编辑器节点被拒绝（画布不接收键），图片
也是（无 blob 传输）。状态在守护进程重启后存活；重载
插件不会重置其画布。

发送 `action` 事件的点击与拖动松开到达
该窗口中的所有者。用
`tern.on("canvas_action", function(ev, cx) ... end)` 注册 [`canvas_action`](/notes/tern/reference/events/#canvas_action)。第一个真值
返回消费该动作；没有处理函数或全为假值返回会
toast `Nothing handles “<act>” here`。切换与选择是本地的。
`cx.session:event(pane, {ev = "action", id = node, act = name})`
在调用处理函数返回之后、无需指针地
传递同一动作，例如从测试命令。

画布中的[`split`](/notes/tern/elements/layout/#split) 跟随用户的
拖动。当他们松开移动过的手柄（或双击把它
恢复到 `sizes`），画布把新的份额保留为该 split 的 `sizes`，
在每个窗口中：`get` 读取它们，画布
重建或 Tern 重启后 split 仍保留它们。然后所有者的
`tern.on("canvas_resized", function(ev, cx) ... end)` 处理函数都在
该窗口中以 `{pane, owner, node, sizes}` 运行：`node` 是
点击报告的 split 的 id（键为 `regions` 的根 split 是
`main.regions`），`sizes` 每面板一个份额，
总和为 1。存储 `sizes` 以把布局带到另一画布，或在
重新构建视图时把它作为 split 的 `sizes` 传入。Carly 的
画布不产生事件地保留份额。

```lua
tern.on("canvas_resized", function(ev, cx)
	if ev.node == "main.regions" then
		state.regions = ev.sizes -- the next view passes `sizes = state.regions`
	end
end)
```

Carly 在她的会话 VM 中注册 `tern.carly.on_canvas(fn)`，payload
相同，一个全新的普通能力上下文和 50 毫秒预算。
在处理函数内部使用异步 `:next` 续体，而不是仅根级的 `await`。
处理函数在会话重置时消失。未被处理函数接住的点击变成一个
已显示的代理回合，引用动作、节点文本、标题
与持久化的 `about` 作为描述按钮用途的 JSON 数据。
她的回复使用正常的 chips/卡片行为，卡片关闭时用一个 toast。
iOS 没有 Carly 回退；web 没有窗口 Lua。

```lua
tern.on("canvas_action", function(ev, cx)
	if ev.act ~= "refresh" then return false end
	cx.canvas:set(ev.pane, { md = "Refreshed" })
	return true
end)
```

[the SDK](/notes/tern/#the-sdk) 中的完整纯窗口 Canvas Dashboard 包有一个
调色板命令，能在重载后找到已存在的自有画布，还有一个按键状态更新
处理函数。安装方式：

```sh
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/canvas
```

对于无头检查，`carly last` 显示最后一个工具结果或
排队的画布 Action 提示；`carly last "<contains>"` 还断言
答案包含给定文本。同样的文本是
`state.carly.last_tool.text`。

#### 布局过渡

`set` 的路径在其父节点内命名一个子节点，节点的 id 是其
父节点的 id、一个点和它的键，因此把卡片从一个 section 移到
另一个会把它从一处移除并在另一处添加：不加更多处理，它
在那里消失并在这里出现，而周围的一切跳来跳去。用
`transition = "layout"` 让容器选择加入（视图的根，或其下任何
容器），并给应当移动的东西一个 `motionKey`，在该容器内
唯一。每次更新时，节点跨父节点保留其 `motionKey`，在
200 毫秒内从它显示的地方滑到新位置与新尺寸
（`transitionMs` 设置别的时长，至多 1000；0 则瞬移），被它推开的
兄弟与节头若也带着 `motionKey` 则同样滑动。新的键在
落地处淡入；离开的键在原处淡出。计数、状态
与动作立刻是新视图的：只有绘制在追赶。开启
减少动效时一切瞬移。同一容器中共享一个 `motionKey`
的两个节点都不做动画，Tern 记录一次。没有 `transition`
时什么都不动。

```lua
local ui = tern.ui

-- Cards move between Attention and Working; the sections, whose heads
-- show the counts, glide with them.
local function board(items: { { id: string, title: string, blocked: boolean } })
	local attention, working = {}, {}
	for _, item in items do
		local card = ui.node("card", { key = item.id, motionKey = item.id, head = item.title })
		table.insert(if item.blocked then attention else working, card)
	end
	return ui.node("col", { transition = "layout" }, {
		ui.node("section", { key = "attention", motionKey = "attention",
			head = "Attention · " .. #attention }, attention),
		ui.node("section", { key = "working", motionKey = "working",
			head = "Working · " .. #working }, working),
	})
end

cx.canvas:set(pane, { view = board(items) })
```

#### 以保存的尺寸打开

`target`、`dir` 与 `ratio`（在 `CanvasSpec` 上，或在 `cx:new_block` 的
`opts` 中）在同一次调用中放置并设定新块的大小，因此其
第一帧就有最终宽度：不会先出现默认一半宽的
一帧，然后再调整。

- `target` 是要分屏的面板（默认：聚焦面板），`dir` 是
  块占据它的一侧：`right`（默认）、`down`、`left` 或
  `up`。两者中的任何一个都使放置成为该面板的一个分屏，因此它们与
  `how` 的 `default`、`beside` 或 `split` 一起使用；与 `tab` 或 `below` 一起
  使用则引发，`target` 不在任何标签页中也引发。
- `ratio` 是新块在其打开的分屏中的份额，介于 0 与
  1（开区间）之间，像被拖动的分隔条一样保持在最小面板尺寸之上。
  没有 `target` 或 `dir` 时，它设定 `how` 造成的分屏的
  尺寸；块在属于自己的标签页中打开时被忽略。

要在用户离开的宽度上重新打开侧栏，在关闭它之前
从 `cx.session:layout(tab)` 读取其份额：`TabTree` 分屏的
`ratio` 是其第一个子节点的份额，因此左侧栏的份额是其
分屏的 `ratio`，右侧栏的是 `1 - ratio`。旁边的面板仍以通常的分屏
动作让位，`reduce_motion` 会关闭它。

```lua
local pane, err = cx.canvas:open({
	title = "Outline", md = outline, focus = false,
	target = terminal, dir = "left", ratio = saved_share or 0.25,
})
```

### 白板 cx

白板是 canvas 块（类别 `canvas`）：用户也作画的无尽页面上的
形状、箭头、文本与墨迹。`cx.whiteboard` 以
页面单位（100% 时一个视图 px）读写并编辑它们，如同 Carly 的
`canvas_read` 与 `canvas_edit` 工具，形状以其 16 个十六进制数字的 id
命名。仅桌面。

```lua
declare extern type WhiteboardCx with
	function open(self, opts: { how: How?, focus: boolean? }?): Awaitable<number>
	function read(self, pane: (number | string)?, query: WhiteboardQuery?): WhiteboardState
	function edit(self, pane: (number | string)?, edits: { WhiteboardEdit }): WhiteboardResult
end
```

`open` 放置一个空白板（`how` 默认 `"beside"`），并在它
可以被读取和编辑后解析为其面板；若块从未显示，10
秒后失败。`pane` 为 `nil` 时是聚焦的白板，
否则是唯一打开的那个；指名 `cx.canvas` 面板或其他块
类别会引发。

`read` 从后到前列出形状，每个组在其内容之前，
带 `id`、`type`、其框架的页面盒（`x`、`y`、`w`、`h`）、文本与
样式（默认值略去），外加 `view`：用户现在看到的
页面区域及其 `zoom`。用 `ids`（连同其内部）、`area`
（`{x, y, w, h}`）和 `max_shapes`（默认 200，至多 2000）过滤。

`edit` 按顺序应用其编辑，作为一个用户可以撤销的
撤销步骤。每个编辑有一个 `op`，且只有该 op 接受的字段：任何其他
字段引发，并指名该编辑，且什么都不落地。`add` 以
画布的当前样式创建一个 `type`（`rect`、
`ellipse`、`diamond`、`triangle`、`hexagon`、`parallelogram`、`star`、
`cylinder`、`pill`、`bracket`、`brace`、`text`、`arrow`、`line`、`polygon`、
`curve`、`ink`、`highlight`、`image`），`ref` 为同一调用中后续
编辑命名它。`bracket`（`[`）或
`brace`（`{`）向右开口，不接受文本也不
接受箭头；`rotate` 与 `flip` 转动它。其余
op 是 `move`、
`resize`、`rotate`、`text`、`style`、`delete`、`lock`、`unlock`、`group`、
`ungroup`、`duplicate`、`order`、`align`、`distribute`、`layout`、`flip`、
`look`、`paper` 和 `show`；在 Carly 的 VM 中 `help('WhiteboardEdit')`
列出它们的字段。

`layout` 不用算术地放置形状：`ids`（各自单独）或
`groups`（id 列表，每个整体移动），相隔 `gap`（默认
40），从左上角 `x`、`y`（默认：它们的起始处）开始。
`axis` 使一行或一列沿它对齐于 `edge`（默认中间）；
`cols` 逐行填充网格，每个形状在其单元格中居中。
带 `gap` 的 `distribute` 沿轴保留第一个形状，
其余恰好相隔 `gap`。答案包含 refs、被触及的形状、
被移除的形状和 `notes`，后者标记两个形状相接触的
箭头（它们画得很短或根本不画）。

```lua
local pane = await(cx.whiteboard:open())
local edits = {}
local function box(name)
	table.insert(edits, {op = 'add', type = 'rect', x = 0, y = 0, w = 160, h = 60, text = name, ref = name})
end
local services = {'Auth', 'Orders', 'Search'}
box('CDN')
for _, name in services do box(name) end
-- The services in a row, then the CDN centered 100 above it.
table.insert(edits, {op = 'layout', ids = services, axis = 'horizontal', gap = 60})
table.insert(edits, {op = 'layout', groups = {{'CDN'}, services}, axis = 'vertical', gap = 100})
for _, name in services do
	table.insert(edits, {op = 'add', type = 'arrow', from_shape = 'CDN', to_shape = name})
end
cx.whiteboard:edit(pane, edits)
return cx.whiteboard:read(pane).view
```

### 会话 cx

```lua
declare extern type SessionCx with
	function sessions(self): { SessionInfo }
	function layout(self, tab: number): TabLayout?
	function find_tab(self, spec: string, session: number?): number?
	function find_session(self, spec: string): number?
	function tab_of(self, pane: number): number?
	function pane(self, pane: number | string): PaneInfo?
	function read(self, pane: number | string, opts: ReadOpts?): (BlockRead | string)?
	function selection(self, pane: (number | string)?, opts: { max_chars: number? }?): BlockSelection?
	function surface(self, pane: number | string, opts: SurfaceOpts?): (SurfaceTree | string)?
	function view(self, pane: number | string, opts: SurfaceOpts?): (ViewNode | string)?
	function event(self, pane: number | string, ev: { [string]: any }): ()
	function panes(self): { PaneInfo }
	function tabs(self): { TabInfo }
	function focused(self): number?
	function resolve(self, spec: string): number?
	function clear_alert(self, pane: number | string): boolean
	function annotate(self, pane: number | string, note: NoteSpec): boolean
	function unannotate(self, pane: number | string, id: string?): boolean
	function annotations(self, pane: number | string): { NoteSpec }
	function block_types(self): { BlockTypeInfo }
end
```

| 方法 | 返回 |
| --- | --- |
| `panes()` | 窗口的每个面板，无论在标签页中还是停驻，作为[`PaneInfo`](#ternchromestatus)（这里 `cwd` 总是字符串） |
| `tabs()` | 窗口在所有会话中的每个标签页，作为[`TabInfo`](#ternchrometab_title) |
| `focused()` | 聚焦面板的 id，或 `nil` |
| `resolve(spec)` | `spec` 命名的面板，或 `nil`：`"@focused"`、面板 id、精确标题、任意大小写的标题，然后程序名，停驻面板包括；多个匹配中，活动标签页中的优先，然后任意标签页中的，再然后停驻的 |
| `clear_alert(pane)` | 按原样清除面板的提醒，按 id 或 `resolve` spec：其收件箱条目与其标签页的标记消失，焦点保持，如同用户已在插件自己的视图中处理了它。曾有提醒时为 `true`，没有或面板未知时为 `false` |
| `block_types()` | 本窗口可在其当前主机上打开的块类别，作为 `{kind, title, icon, palette, fullscreen}`：原生画布，然后那里每个 Ready 插件的每个块（`kind` 是 `"<plugin>.<block>"`；`palette` 是调色板是否提供它，`fullscreen` 是该块是否独占其标签页；`icon` 是 Tern 图标名，包自己的图标为 `puzzle`） |

```lua
local pane = cx.session:resolve("nvim")
if pane then
	cx.layout:focus(pane)
end
```

#### 会话与分屏树

`sessions()` 为每个会话返回 `{id, name, current, locked, tabs}`。
`find_session` 先匹配 id，然后精确名称，然后忽略大小写的
名称。`find_tab` 在给定会话（默认当前）内匹配从 1 起的
位置或标题词；`tab_of` 包括浮动块。未知匹配
返回 `nil`。`TabInfo` 另外包括 `session`、`color`、从 1 起的
`position` 与聚焦的 `pane`；四者都参与界面元素缓存失效。

`layout(tab)` 返回 `{tab, root, floats, zoomed, focus}` 或 `nil`。
`TabTree` 叶是 `{pane}`；分屏是
`{split = "right"|"down", ratio, [1] = left_or_top, [2] = right_or_bottom}`。
每个浮窗是 `{pane, over, corner = "tl"|"tr"|"bl"|"br"}`。这些是分屏
树，不是 `surface` 返回的 TSP 树。

#### 面板读取与树

`pane` 与 `panes` 包括仅窗口的 kind/tab/focused/floating/parked/busy/at_prompt、
当前 `running = {line, ms}`、`last = {line, status, took_ms}`、exited/error/alert、
浏览器 URL、本机路径与插件块类别。主机 `tern.pane.list` 保持
不变。检查仅为 `kind = "terminal" | "agent"` 提供
`program`、`busy`、`at_prompt`、`running`、`last` 和 `exited`；
对其他任何类别（包括原生与插件块）它们缺席。
`tern.chrome.status` 保留其现有的
`StatusPaneInfo` payload，包括所有类别的底层 `program` 与 `busy`。

`read` 使用每个块的实际模型返回 `{kind, info, ...}`：终端行
（包括 TSP 表面）、插件文本、浏览器 URL/标题/加载/历史、文件
文本与未保存编辑、git 状态/提交、SQLite 模式/行/SQL、
笔记本单元格/输出、
看板泳道/卡片、进程、性能分析函数或屏幕事实。它从不运行
浏览器 JavaScript，也从不取得焦点。未加载的状态
如实报告。

`ReadOpts` 接受 `as = "table" | "text"`（默认 table）、`lines`
（60，至多 2000）、
`rows`（25，至多 500）、`max_chars`（8000，至多 64000）、终端
`scrollback`（true），
以及从 1 起的文件 `from`（默认跟随视图）。

| `kind` | 除 `kind` 和 `info` 之外的表字段 |
| --- | --- |
| `terminal`, `agent` | `lines`、`more`、`surface` |
| `plugin` | `title`、`text`（main、dock 与 layer） |
| `browser` | `url`、`title`、`loading`、`progress`、`error`、`back`、`forward`、`driven` |
| `file` | `path`、`host`、`file_kind`、`mode`、`dirty`、`load`、`first`、`total`、`lines`、`caret`、`selection`；媒体/十六进制：`size`、`image`、`hex` |
| `git` | `root`、`ready`、`provisional`、`head`、`upstream`、`operation`、`staged`、`unstaged`、`conflicts`、`selection`、`open`、`commits`、`stashes`、`running` |
| `database` | `path`、`memory`、`phase`、`read_only`、`dirty`、`area`、`schema`、`browse`、`execute`；缓存的查询行保留 SQL NULL 并标记未加载的行 |
| `notebook` | `path`、`phase`、`kernel`、`dirty`、`active`、`cells`，含 source、outputs、tags、index、kind、执行计数与状态 |
| `board` | `path`、`phase`、`view`、`filter`、`hide_done`、`lanes`，含 title、complete/folded 与 cards，卡片含 text、done、tags、due、subtasks 与 cursor |
| `canvas` | `canvas`、`phase`、`shapes`、`selected`、`tool`、`look`、`paper`；失败时有 `error` |
| `procs` | `sampled`、`totals`、`sort`、`descending`、`tree`、`filter`、`rows`、`selected` |
| `profile` | `process`、`pid`、`take`（记录有 `hosted = true`，此时主机的会话守护进程在对它采样）、`show`、`samples`、`functions`，含 name/self/total、`focus`、`thread`、`query` |
| `screen` | `host`、`display`、`phase`、`failure`、`control`、`frame = {w, h}`；像素不是文本 |
| `chooser` | `title`、`choices`（过滤器保留的块类别，按顺序）、`selected`、`query`（询问打开哪个块的新标签页或分屏） |
| `workplane` | `title`、`sheets`（每个 `pane`、其在平面上的位置 `x`、`y` 与挂在其上的 `tiles`）、视图挂载后有 `camera = {x, y, zoom}` |

行状列表在截断时带 `more`（或 `<list>_more`）；在支持处，
`first`/`total` 描述所选窗口。`as = "text"` 在省略
标记中指名限制。此构建上不可用的按类别字段缺席。
SQL NULL 单元格与未缓存的全行
槽是 `tern.json.null`；已加载的行
总是表，即使其所有单元格都是 NULL。空数组保持
数组标记。


`selection(pane?, {max_chars?})` 返回用户在块中选择的
文本，作为 `{pane, kind, text, chars_clipped?, source?}`，或当
那里没有选择时为 `nil`（`source`：[选区来源](#selection-sources)）。文本
是复制会取得的：终端的选中单元格，否则
当窗口选择起始于块内时是窗口的选择（TSP
表面，如 omp 的 transcript、Carly、块 UI），Markdown 列表
标记与段落换行保留。`kind` 是块的 `read` 类别。不带
`pane` 时读取聚焦面板，然后是持有选区的第一个其他
面板。`max_chars` 默认 8000（最大 64000）；
`chars_clipped = true` 标记截断。文件块以 `read`
区间报告它们的选区。它从不聚焦或滚动任何东西。

```lua
local sel = cx.session:selection()
if sel then
	return ("%s %d:\n> %s"):format(sel.kind, sel.pane, (sel.text:gsub("\n", "\n> ")))
end
```

#### 选区来源

TSP 表面（omp 的 transcript、任何程序的聊天或
块、插件块）中的选区还说明它位于何处，因此
无论同样的词出现多少次，插件都能再次找到该段落：
`sel.source` 是 `{surface, chat, ranges, more?}`，
终端的单元格没有它。

```lua
type SelectionSource = {
	surface: string, -- the program's surface id (omp's "s:1")
	chat: boolean, -- the surface is a chat transcript
	ranges: { SourceRange }, -- in document order, the first 256 (`more` counts the rest)
	more: number?,
}

type SourceRange = {
	node: string, -- the node's id
	kind: string, -- its kind: "md", "text", "code", …
	from: number, to: number, -- bytes from 0, `to` excluded: text:sub(from + 1, to)
	of: "source" | "drawn", -- which text they count
	text: string, chars_clipped: boolean?, -- what the range covers, cut at max_chars
	message: string?, -- the chat message the node is in
	role: ("user" | "assistant")?, -- whose message
	thought: boolean?, -- inside the reply's thinking
}
```

其自身文本被选区覆盖的每个节点有一个区间；跨
两条消息的选区，或跨一个段落及其后代码块的选区，有
多个。偏移是 UTF-8 字节，因此 Luau 的字符串函数
按原样接受它们：

| `of` | `from`/`to` 统计什么的字节 | `text` |
| --- | --- | --- |
| `"source"` | `md` 节点的 Markdown 源（其 `text` prop）：选区的两端对应渲染文本绘制之处，因此部分选中的 `**bold**` 映射进 Markdown | 其间的 Markdown，按所写 |
| `"drawn"` | 节点自己绘制的文本（`text` 节点的 span、`code` 节点的行），按 find 计数 | 那段文本 |

`node` 与 `message` 是程序的节点 id。只要程序保留该
节点它们就保持：经历重绘、调整大小与重排，折叠与
展开，滚动出视野再回来，以及窗口重新
连接到会话。面板中重启的程序（恢复的
omp 会话）重新命名其节点，因此跨重启保留
笔记的插件也保留每个区间的 `text` 并在其节点
消失时在该消息中再次找到它。`message` 是该节点本身或
其最近的带有 `chatPart`
`"prompt"`（`role = "user"`）或 `"reply"`（`role = "assistant"`）的
祖先——omp 的
`omp.user`/`omp.assistant` 角色算作那些部分
（[文档](/notes/tern/protocol/documents/#chat-capabilities)）。

#### 标注

`annotate(pane, note)` 用一条笔记标记面板 TSP 表面文本的
若干区间：每个区间的各行上的高亮或下划线，以及可选的
它们旁边的徽章，画在文本之上而从不进入
文本。transcript、其 Markdown 与链接、选择、复制
以及程序读取的内容保持原样。笔记跟随文本换行、
重排与重绘，当滚出视野的节点回来时
再次显示。

```lua
type NoteSpec = {
	id: string, -- 1–64 characters; the plugin's note of the same id is replaced
	ranges: { { node: string, from: number, to: number, of: ("source" | "drawn")? } }, -- 1–16
	surface: string?, -- only on this surface (default: any of the pane's with the node)
	look: ("highlight" | "underline")?, -- default "highlight"
	tone: string?, -- a tone: "accent" (default), "info", "success", "warning", "error", "pending", "neutral", "muted", "user"
	muted: boolean?, -- the tone's quiet variant
	badge: string?, -- 1–32 characters: a small label beside the ranges
	title: string?, -- the badge's accessible description, at most 200 characters
}
```

| 方法 | 做什么 |
| --- | --- |
| `annotate(pane, note)` | 在面板（id 或 `resolve` spec）上设置 `note`；未知面板为 `false`。坏笔记引发 `cx.session:annotate: <why>`：未知字段、没有 `id`、0 个或超过 16 个区间、缺 `node`、`from` 或 `to` 的区间、不是从 0 起的整数的偏移或 `to` 在 `from` 之前、未知的 `of`、`look` 或 `tone`、过长的 `badge` 或 `title` |
| `unannotate(pane, id?)` | 移除插件的笔记 `id`，或没有它时移除其在该面板上的所有笔记；有任何被移除时为 `true` |
| `annotations(pane)` | 插件在该面板上的笔记，按设置的顺序，如 `annotate` 接受的那样 |

选区的区间就是笔记区间（其其他字段被
忽略），因此标记用户所选的内容只需一次调用。超出
其节点文本末尾的区间被截到末尾；其节点未绘制的
区间在绘制之前什么也不显示。重叠的笔记全部绘制，后设置的在上。
每个 tone 在浅色与深色主题中有自己的着色；
`muted` 取较柔和的。有空间时徽章位于
消息右侧的页边，否则在该区间最后一行之后。笔记属于本窗口和
设置它们的插件：面板关闭或插件重载或
关闭时它们消失，因此保留它们的插件在 `window_start`
中从自己的存储再次设置
（[`tern.kv`](/notes/tern/reference/api-shared/#ternkv)）。Carly 不能设置
笔记。

对笔记文本的普通点击（没有选中任何东西的那种）或对其
徽章的点击，以及指针进入或离开它，向插件的
窗口半部传递 [`annotation`](/notes/tern/reference/events/#annotation)：
`{pane, id, act}`，`act` 为 `"click"`、`"enter"` 或 `"leave"`。

```lua
-- Comment on what the user selected: a quiet highlight with a badge that
-- opens the comment.
tern.command({
	id = "comment",
	title = "Comment on Selection",
	run = function(cx)
		local sel = cx.session:selection()
		if not sel or not sel.source then
			return
		end
		local id = "c" .. tostring(tern.now())
		cx.session:annotate(sel.pane, {
			id = id,
			ranges = sel.source.ranges,
			tone = "warning",
			muted = true,
			badge = "Comment",
		})
	end,
})

tern.on("annotation", function(ev, cx)
	if ev.act == "click" then
		cx:toast("info", "Comment " .. ev.id)
		return true
	end
end)
```

`surface` 返回 `{surface = {id, title?, role?, mode}, main?, dock?, layer?, more?}`。
它选择活动表面，否则最新的保留内联表面。整块省略的
区域计入顶层 `more` 计数。
节点使用 TSP 线上形式 `{id, k, p?, c?, more?}`；`more` 统计省略的
后代。`SurfaceOpts` 接受 `as`、`root`（节点 id）、`nodes`
（500，最大 5000）、`depth`
（默认全部，最大 64），以及 `max_chars`。`view` 接受相同的上限，
返回 Tern 的无障碍子树 `{role, name?, value?, states?, children?, more?}`，
不含 id 或边界；隐藏或未挂载的块返回 `nil`。
`event` 为插件和 Carly 向面板的程序发送一个 TSP 事件。画布
没有程序：在那里它只接受 `action` 事件（其他任何东西
引发），并在调用处理函数返回之后将每个事件作为对节点
`id` 的点击传递
（[画布 cx](#canvas-cx)）。

```lua
return cx.session:read("@focused", {as = "text", rows = 10})
```

### 屏幕 cx

`cx.screen:displays()` 返回一个本地显示器的 awaitable 列表，带 `id`、
`name`、`width`、`height`、`scale` 与 `primary`。用
`cx.screen:share(id, {how = "view"})` 共享一个；`"control"` 转发键盘/指针
输入，nil 或 `"main"` 选择主显示器。返回的面板 id
可用于 `status(pane)`（phase、host、display、control、frame、failure）与
`stop(pane)`（关闭共享）。两者也接受会话 resolve spec。

### 进程 cx

`cx.procs` 总是针对本地桌面机器，而不是聚焦的远程
主机。`list(options?)`、`find(name_or_pid)` 与 `children(pid)` 返回
awaitable，基于与 Carly 的 `processes`/`inspect processes` 相同的后台
采样器。Carly 用 `await(...)`；插件用
`:next(function(result, err, cx) ... end)`。

`list` 返回 `{local, sample, total, more, processes}`。选项是
`sort`
（`name`、`pid`、`user`、`cpu`、`memory`、`gpu`、`threads`、`disk`）、`descending`、
`name`、`user`、`cwd`、`limit`（默认 100，1–5000），与 `tree`（默认 false）。
文本过滤器用 AND 组合，匹配大小写不敏感的子串。名称、
PID 与用户默认升序；用量列降序。树输出是
带 `depth` 与 `context` 的前序列表（为上下文保留的不匹配祖先）。
详情包括命令、可执行文件、父进程、cwd、用户、状态与
用量；cwd 与其他未知的 OS 详情为 nil。`find` 返回最繁忙的
名称匹配或精确 PID，缺席时为 nil。`children` 返回直接子进程，
至多 5000。
端口与端口过滤被省略：采样器不收集套接字，
而把套接字映射到所有者需要单独的机器级 OS 扫描。

`signal(pid, signal)` 接受 `terminate`、`kill`、`interrupt`、`hangup`、`stop`
与 `continue`；成功返回 `{pid, signal, signaled=true}`。它直接
发信号给一个正的本地 PID；错误引发共享的机器可读
`{kind, message, pid, signal}` 信封。

`open()` 返回当前面板旁边一个聚焦的 Processes
块的面板 id（为空时是新标签页）。`profile(pid, {seconds=20})` 打开一个
性能分析块并在采样与符号化完成后返回
`{pane, pid, process, samples, functions, ...}` 的 awaitable。时长是
1–3600 秒。前 25 个
函数包括 `name`、`self` 与 `total` 采样计数；OS 分析器失败
拒绝该 awaitable。已关闭的分析块也拒绝它。

```lua
local rows = await(cx.procs:list({name = "rust", sort = "memory", tree = true}))
local p = await(cx.procs:find("rustc"))
if p then
	local report = await(cx.procs:profile(p.pid, {seconds = 2}))
	print(report.pane, report.functions)
end
```

## 动作 cx

`cx.actions:list(query?)` 返回内置与插件调色板动作，带 `id`、
`label`、`group`、`keys`（有效的拼写组合键）、`available`，以及可选的
`plugin` id。不可用的命令仍可发现。查询词匹配 id、
label 与 group。`describe(id)` 返回一个精确 id 或报错。`keys()` 把
有效组合键映射到动作 id 数组，保留焦点解析优先级。

`cx.actions:run(id_or_exact_label, args?)` 返回与
Carly 的 `actions` 工具相同的成功消息；未知与含糊的 label 报错。
`cx:action(name, args?)` 是到同一分发的捷径。关闭是非交互的，如同 Carly 的工具。

在桌面上，`report_issue` 接受一个可选表，带 `text`、`kind`
（默认 `"issue"`，或 `"feature"`、`"performance"`），与 `submit`。省略
`submit` 让用户审阅草稿、选择截图并决定
是否包含日志。新草稿不会覆盖已打开的草稿。

```lua
cx.actions:run("report_issue", {kind = "feature", text = "Support this shortcut"})
```

只有在用户许可下，传入 `submit = true` 与非空 `text`
才直接提交。这包括版本与系统详情，但没有日志、
截图或性能记录。该动作开始异步提交；
窗口报告结果。回执 id 用 `tern report`。Carly 的
`actions` 与 `run_command` 工具在 `args` 下接受相同的字段。

### 笔记本 cx

`cx.notebook` 使用与笔记本块相同的已加载单元格、撤销
历史与 Python 内核。笔记本 id 是面板 id。单元格 id 是来自
`cells` 的稳定数字键，不是行索引；重载笔记本会
替换那些键。

| 方法 | 结果 |
| --- | --- |
| `open(path)` | 在聚焦面板旁打开并返回其笔记本面板 id |
| `cells(nb)` | 按文档顺序的所有单元格，包括完整 source 与 outputs |
| `run(nb, {cell = id})` 或 `run(nb, {all = true})` | `Awaitable<{NotebookCell}>`，按运行顺序的输出快照 |
| `add(nb, {kind, source, after?})` | 新单元格 id；可撤销；默认追加，`after = 0` 前置 |
| `edit(nb, cell, source)` | 可撤销的 source 替换，保留 outputs |
| `kernel_status(nb)` | `NotebookKernel`，当前解释器与执行/输入/失败详情 |
| `kernel_restart(nb)` | `Awaitable<NotebookKernel>`，未确认重启后的新内核空闲 |

单元格类别是 `"code"`、`"markdown"` 与 `"raw"`。每个
`NotebookCell` 包含
`id`、`nbformat_id`、`kind`、`source`、`count`、`state`（`idle`、`queued`、`running`）
与 `outputs`。Outputs 保留流文本、按 MIME 键的 `data` 与 `metadata`、
执行结果 `count`、display id 与完整的错误回溯。Python
异常是普通的错误输出，不是 await 失败。可空的返回
值使用 `tern.json.null`。

内核状态包括 `status`（`not_started`、`starting`、`idle`、`busy`、
`dead`）、`label`、`python`、`version`、`implementation`、`env`、`pid`、`waiting`、
`running`、`input = {prompt, password}` 与 `dead`（失败消息）。
执行与解释器启动在 UI 线程之外运行。Await 没有
执行超时；交互式输入使用笔记本 UI。已排队或
正在运行的目标单元格不能通过此 API 运行或替换。内核丢失、
笔记本关闭或被等待的单元格被替换/移除会使 await 失败；
重置 Lua VM 会取消 await 而不停止用户的内核。

```lua
local nb = cx.notebook:open("/tmp/analysis.ipynb")
local id = cx.notebook:add(nb, {kind = "code", source = "print(6 * 7)"})
cx.notebook:run(nb, {cell = id}):next(function(cells, err, cx)
	if err then error(err) end
	cx:toast("success", cells[1].outputs[1].text)
end)
```

Carly 用 `await(cx.notebook:run(nb, {all = true}))` 而不是
`:next`。对正在加载或已失败的笔记本的操作引发真实的
加载/文件错误。

### 代理 cx

`cx.agents:list()` 返回跨所有会话的代理：代理块，以及运行
omp 的 shell（在提示符处键入；其 `command` 是
`tern.json.null`），两者都是
`kind = "agent"`：`{pane, command, model, cwd, state, last_message}`。未知
元数据是 `tern.json.null`。目标接受面板 id 或 resolve spec，如
`"@focused"` 与代理标题。

- `start({prompt, cwd, command?, how?}) -> pane`：像新建代理块那样
  打开；
  省略的 command 与放置使用设置。`how` 是 `"split"`、`"tab"` 或
  `"replace_if_alone"`。窗口在输入就绪后提交 prompt，甚至
  在启动的 VM 重置之后。
- `ask(agent, text)`：粘贴一个 prompt 并按 Enter；需要就绪的
  输入。
- 桌面 `wait(agent, {timeout?}) -> Awaitable<string?>`：等待直到
  空闲，返回最后的助手文本。超时是毫秒（默认 30000）。
  已消失/退出的代理与超时会拒绝。已排队/已提交的
  输入不会过早空闲。
- `transcript(agent, {last?})`：来自 omp TSP
  聊天的时间顺序 `{role, text, tools}`。角色是
  `"user"`/`"assistant"`；thinking/chrome 被排除，工具
  调用元数据/输出保留。默认 last=50，最大 1000；零为空。
  非 omp 代理没有结构化 transcript。
- `interrupt(agent)`：Ctrl-C，保留块。
- `stop(agent)`：关闭块并结束其程序，无需确认。

Working/idle 来自进度 OSC 9;4；暂停的进度或询问浮层是
`waiting_input`。插件用 `:next(function(message, err, cx) ... end)`
进行等待；Carly 用 `await(...)`：

```lua
local pane = cx.agents:start({prompt = "Explain the failing tests", cwd = "/work/app"})
local answer = await(cx.agents:wait(pane, {timeout = 120000}))
return {answer = answer, messages = cx.agents:transcript(pane, {last = 4})}
```

### Git cx

`cx.git` 通过与 git 块相同的已配置引擎在本地仓库上操作。
目标是 `repo` 返回的描述符、一个路径、一个本地面板
id，或 `cx.session:resolve` 风格的 spec，如 `"@focused"`。所有方法
返回 Awaitable：Carly 用 `await(...)`；插件用 `:next(function(result, err, cx)
... end)`。失败以 git 的错误拒绝；重置 VM 丢弃迟到的
答案。

| 方法 | 结果 / 含义 |
| --- | --- |
| `repo(target)` | 根、分支、HEAD、upstream、ahead/behind 与进行中的操作 |
| `status(repo)` | 暂存、未暂存与冲突的文件列表，带重命名来源与行数 |
| `log(repo, {limit?, path?})` | 跨 refs 的 git 图历史；默认 50，最大 100000；path 跟随 HEAD 的文件重命名 |
| `diff(repo, {path?, staged?, rev?})` | 统一文本；默认未暂存、暂存索引，或一个修订的提交补丁 |
| `stage(repo, paths)` / `unstage(repo, paths)` | 只更改索引；字面的仓库相对路径，空列表不更改任何东西 |
| `commit(repo, message, {amend?})` | 以完整消息提交索引，可选修正 HEAD |
| `branches(repo)` | 本地与远程分支目标、跟踪与当前状态 |
| `checkout(repo, name, {detached?})` | 切换分支、创建本地跟踪分支，或在修订处分离 |
| `create_branch(repo, name, {at?})` | 在 HEAD 或指定修订创建并检出分支 |
| `stash_push(repo, {message?})` | 储藏已跟踪与未跟踪的更改 |
| `stash_pop(repo, {index?})` | 应用并丢弃一个储藏，最新的在前，从 0 起的索引（默认 0） |
| `open(repo, {how?})` | Git 面板 id；原生放置词汇，默认重用标签页中的一个块 |

`diff` 不能组合 `staged = true` 与 `rev`。变更共享 git 块的
序列化 worker、撤销日志，以及对该根上每个打开块的
刷新。

```lua
local repo = await(cx.git:repo("@focused"))
local changes = await(cx.git:status(repo))
await(cx.git:stage(repo, {"src/main.rs"}))
local patch = await(cx.git:diff(repo, {staged = true}))
local pane = await(cx.git:open(repo, {how = "tab"}))
```

### 设置 cx

`settings.json` 能保存的每个偏好都可通过 `cx.settings` 获得，
默认值包括在内（文件只保留更改过的那些）。
根字段名是规范的；`terminal.font_size` 别名 `font_size`。
点式路径命名嵌套字段（`carly.model`、`sqlite.drop.quoted`）；
`get` 也可以读取整个子树。

| 方法 | 结果 |
| --- | --- |
| `get(key)` | 当前值或子树 |
| `set(key, value)` | 经正常钳制与保存后的有效值 |
| `set_many(table)` | 原子地应用点键或嵌套补丁；返回所有叶值 |
| `list(prefix?)` | 点式叶键映射到当前值 |
| `describe(key)` | 从 Settings 派生的 `{type, enum, range, default, nullable, doc}` |
| `themes()` | 已安装的主题 id，即 `theme_dark` 与 `theme_light` 接受的值 |
| `keybinds()` | 用户键绑定覆盖，不是有效键映射 |
| `bind(chord, action_or_actions)` | 绑定一个动作或按优先级排序的动作数组 |
| `unbind(chord)` | 写入一个空覆盖，把按键留给程序 |
| `reset(chord)` | 丢弃该组合键的覆盖，无论拼写如何，恢复其默认绑定 |

未知键、无效类型/枚举与重叠路径在不更改
偏好的情况下失败。嵌套对象补丁合并；`keybinds` 替换整个
覆盖映射。其存储类型内的数值通过现有的设置
钳制。Null/nil 清除可选偏好；`get` 对它们返回 nil。
`list` 将未设置的键保留为 `tern.json.null`。无头会话保持
临时性。
`cx.actions:keys()` 显示有效绑定。

```lua
cx.settings:set_many({["carly.model"] = "@smol", notebook = {start_on_open = true}})
cx.settings:bind("cmd+shift+h", "new_tab")
cx.settings:reset("cmd+shift+h")
local font = cx.settings:describe("terminal.font_size")
```

## 会话与主机 cx

`cx.sessions:list()` 返回每个命名的会话（`id`、`name`、`host`、
`current`、`locked`、`note`、标签页数）。`:current()` 返回显示中的
那个。`:create({name?, cwd?})` 在当前主机上创建并显示一个
会话，在 `cwd` 启动其第一个标签页。`:switch(spec?)`、`:rename(spec, name)`、
`:close(spec?)`、`:lock(spec?)` 与 `:unlock(spec?)` 接受精确名称或 id；
nil 与 `"@current"` 选择显示中的会话。空白名称报错。
关闭会无交互确认或锁定守卫地结束程序；关闭
最后一个会话会使它保持打开且为空。

`cx.hosts:list()` 与 `:current()` 返回带身份链、
连接状态与详情、测得的 `rtt_ms`（不可用时为 null）以及
会话/面板 id 的机器。id 原样传给
会话与布局命名空间。主机 spec 接受槽位、大小写不敏感的
名称、地址、`"local"` 或 `"@current"`。

桌面 `:add(address)` 返回 `Awaitable<ManagedHost>`；Carly 用 `await`，
插件用 `:next(function(host, err, cx) ... end)`。它在连接时
解析，连接失败或主机断开时失败。首次接触
仍使用 Tern 的普通密钥验证：检查 `detail.fingerprint`，
独立验证它，然后调用 `:trust(host, fingerprint)` 或使用
主机对话框。不匹配的指纹报错而不是接受密钥。

`:switch(host)` 显示已连接主机的上一个会话。`:terminal(host,
{cwd?, command?})` 在那里打开并聚焦一个 shell 标签页，返回其面板
id。`:disconnect(host)` 断开并遗忘一台远程机器；其程序
继续在那里运行。本地主机不能断开。

```lua
local session = cx.sessions:create({name = "Build", cwd = "/tmp"})
local pane = cx.hosts:terminal("local", {cwd = "/tmp", command = "printf hello"})
cx.sessions:switch(session.id)
```

#### 向主机的主机半部发送

`:send(host, data, {timeout_ms?})` 将 `data`（任何 JSON 能容纳的
东西）发送到本插件在 `host`（nil：当前主机）上的主机半部，其
[`message` 钩子](/notes/tern/reference/api-host/#messages-from-the-window-half)回答它，
并返回该答案的 `Awaitable`。这样，窗口插件
通过它自己的主机半部在它连接的每个主机上运行命令
或询问任何东西，而主机半部运行在该主机的面板与进程所在之处；
不需要块在每个主机上保持打开来承载它们。插件必须
已安装并在该主机上开启。

当主机未连接、其 Tern 早于插件
消息、插件未在那里运行或没有 `message` 钩子、
答案不是 JSON，或在 `timeout_ms`（默认 30000，
至多 600000）内没有答案时，它以原因失败。只有插件的
窗口半部发送（Carly 不能）。

```lua
cx.hosts:send("build-box", { op = "run", argv = { "git", "pull" } }):next(function(answer, err, cx)
	if err then
		cx:toast("error", "build-box", err)
	else
		cx:toast("info", "build-box", answer.stdout)
	end
end)
```

### 看板 cx

桌面 `cx.board` 在卡片/泳道级别编辑 Markdown 任务看板。
`open(path, {how = "beside"})` 返回一个看板面板；所有其他方法
返回 awaitable（Carly：`await(...)`；插件：
`:next(function(result, err, cx) ... end)`）。看板参数接受本地路径或
看板面板 id；相对路径使用聚焦本地面板的 cwd。
`how` 也接受 `default`、`below`、`tab`、`pip`，与 `preview`。

| 方法 | 行为 |
| --- | --- |
| `boards()` | 本地面板 cwd 与检出根中打开的看板及任务/看板 Markdown 文件 |
| `read(board, {rows?, from?, max_chars?})` | 通用块读取器的泳道/卡片；默认 25 行，最大 500；`from` 是第一个从 1 起的泳道；`more` 报告省略的数据 |
| `add(board, {lane, text, tags?, due?, subtasks?})` | 添加卡片；返回其不透明 id；subtasks 是字符串或 `{text, done?}` |
| `move(card, lane, {position?})` | 按卡片 id 移动到泳道标题/id；从 1 起的 position 不含该卡片，默认追加 |
| `check(card, done)` | 使用看板引擎的 done 泳道移动来勾选/重新打开 |
| `edit(card, {text?, tags?, due?})` | 只替换提供的字段；`tags={}`/`due=false` 清除那些字段；保留 notes/subtasks |
| `remove(card)` | 连同其笔记与 subtasks 移除卡片 |
| `add_lane(board, {title, position?})` | 插入泳道，默认追加；返回其不透明 id |
| `rename_lane(board, lane, title)` | 按精确标题或 id 重命名泳道 |
| `remove_lane(board, lane)` | 移除泳道及其所有卡片 |

Tags 省略 `#`；日期使用 `YYYY-MM-DD`。卡片/泳道使用来自
`read`（或插入）的 `id`，不是行位置。它们的 id 在模型编辑
与撤销间保持稳定，但外部文件重载与重新打开会使它们
失效；之后重新读取。重复的泳道标题需要 id。移入 Done 会勾选
卡片；移出重新打开它。打开的看板共享活动模型、
撤销、渲染与自动保存。已关闭文件的操作在磁盘未变时保留
模型身份，并使用相同引擎加上窗口线程之外的原子写入。
自动保存失败会拒绝，同时保留打开看板的内存编辑与
撤销。

```lua
local pane = cx.board:open("/repo/TODO.md")
local card = await(cx.board:add(pane, {lane = "Doing", text = "Write docs",
	tags = {"docs"}, subtasks = {"Draft", "Review"}}))
await(cx.board:check(card, true))
local board = await(cx.board:read(pane, {rows = 500}))
```

### 数据库 cx

桌面 `cx.db` 打开现有的本地 SQLite 数据库而不创建面板。
每个操作在引擎的有序 worker 上运行并返回 awaitable；
插件用 `:next(function(result, err, cx) ... end)`，Carly 用 `await`。

| 方法 | 等待的结果 |
| --- | --- |
| `open(path, {read_only = true}?)` | 不透明的数字连接 id，由本 Lua VM 拥有 |
| `tables(db)` | 主数据库的用户表与视图名称，已排序 |
| `schema(db, table)` | 存储的 CREATE SQL；未知名称失败 |
| `query(db, sql, {limit = 1000}?)` | `{columns = {string}, rows = {{DbCell}}}` |
| `exec(db, sql)` | 成功时为 `tern.json.null` |

相对路径针对聚焦面板的 cwd 解析，没有面板时为
home。连接存活到其 Lua VM 被丢弃。默认使用 SQLite 真实的
只读打开标志。只有 `open(path, {read_only = false})` 允许
`exec`；除非 SQL 显式开始事务，写入自动提交。
`query` 要求一条产生行的只读语句，即使在可写句柄上。
它不重写 SQL。`limit` 限制返回的行；零只返回列。

行保留位置：SQL NULL 是 `tern.json.null`；文本与有限数字
值是普通的字符串/数字。Blob 是 `{blob = {byte, ...}}`，
Luau 精确数字范围之外的整数
是 `{integer = decimal_string}`，非有限实数
是 `{real = "inf" | "-inf"}`。空数组保持数组。
SQLite 失败使 awaitable 失败；没有权限门把插件
与 Carly 分开。

```lua
cx.db:open("/tmp/catalog.sqlite"):next(function(db, err, cx)
	if err then error(err) end
	cx.db:query(db, "SELECT * FROM products", {limit = 20}):next(function(result, err, cx)
		if err then error(err) end
		cx:toast("success", tostring(#result.rows) .. " rows")
	end)
end)
```

### 浏览器 cx

`cx.browser:call(op) -> Awaitable<BrowserResult>` 运行 `tern browser` 的 op
词汇。插件用 `:next(function(result, err, cx) ... end)`；Carly 用
`await`。答案是 `{ok = answer}` 或 `{error = {kind, message}}`。
重置会话丢弃未完成的 Carly 答案。浏览器块可在
macOS、Linux 与 Windows 上被驱动。

`blocks` 列出窗口的每个浏览器块，包括用户的，作为
`{block, url, title, owner, shown, driven}`：`owner` 是画中画
浮于其上的块（停靠时为 `nil`），`shown` 是否在
屏幕上，`driven` 是否被脚本驱动。每个接受 `block` 的
op 都接受其中任何一个。被驱动的页面在不可见时
仍以其页面大小保持活跃；
`release` 把块交还给用户（脚本给予其页面的
设置重置，块保留）。

`open` 接受 `owner`（浮于其上的块）、可选 `url`
（`about:blank`）、`corner = "tl" | "tr" | "bl" | "br"`（`"br"`）、`width` 与
`height`（页面大小，CSS px，默认 1280 × 800）、`profile`（一个
网站数据存储名，如用户创建的配置；默认为
设置 › 通用 › 浏览器 › 代理页面的网站数据 所选择的存储，即代理
自己的 `"agent"`，除非更改；共享存储用 `tern.json.null`）
和 `show`（`true`），或 `how = "beside" | "below" | "over"` 以
`owner` 为锚停靠块而不是浮动它：右侧或
下方分屏，或 `over` 原地（owner 停驻，其程序运行）直到页面关闭。停靠的
块取得焦点并按自己的大小布局页面；`how` 与
`corner` 或 `show = false` 一起回答 `invalid`。
页面开始接受调用后它回答 `{block, url}`。`show = false` 时
块改为停驻打开，在会话的 deck 中，而不是浮动：它从不
出现在屏幕上或取得焦点，其页面以 `width` × `height`
运行，每个 op 都像对已显示的块一样工作（`state` 报告该
大小，`viewport` 更改它，`shown` 保持 `false`）。发牌其卡片即显示它。

`snapshot` 接受 `block`、可选 `root`（ref 或 CSS 选择器）、`depth`、`nodes`
（400，最大 3000）、`mode = "outline" | "text"`，与
`format = "tree" | "text"`。
它返回 URL/标题、树或文本、省略的节点与 iframe 元数据。交互
元素获得稳定的隔离世界 ref；密码值被遮蔽，隐藏
节点省略。它从不武装 Tern 的被驱动页面/对话框
策略，但求值一个原生页面会安装平台的驱动
委托。

`act` 接受 `block`、`ref`、`action = "click" | "fill" | "press" | "select" |
"check" | "uncheck" | "hover" | "scroll"`、可选 `text`、`keys`（组合键字符串或
数组）、`dx` 与 `dy`。它在可能之处使用可信输入；过期的 ref
以 `not_found` 失败。Carly 可以用普通窗口插件
能力使用每个浏览器操作。

`pick` 接受 `block` 并把其页面置于元素选择器模式：指针
下的元素被描边，一次点击选中它（页面看不到这次
点击），Escape 取消。它回答 `{picked, url, title}`，
`picked` 为
`{ref, selector, tag, role, name?, text?, value?, box = {x, y, width, height}}`
（`box` 为视口 CSS px，密码值被遮蔽），或 `{cancelled = true,
url, title}`。`ref` 是 snapshot 的 ref，因此 `act` 接受它。页面上
更新的 `pick` 会取消等待中的那个；导航以 `failed` 结束它。如同
`snapshot`，它从不使块被驱动。
无头快照以 `failed: a headless session shows no pages` 失败；同步
`session:read` 仍提供 URL/标题。

```lua
local page = await(cx.browser:call({op = "snapshot", block = pane}))
if page.error then error(page.error.message) end
return page.ok
```

### 布局 cx

```lua
declare extern type LayoutCx with
	function new_tab(self, launch: Launch?, reveal: Reveal?): number?
	function split(self, target: number, dir: Dir, launch: Launch?, reveal: Reveal?): number?
	function focus(self, pane: number): ()
	function close(self, pane: number): ()
	function move(self, pane: number, target: number, dir: Dir | "swap", reveal: Reveal?): boolean
	function resize(self, pane: number, dir: Dir, cells: number): boolean
	function tab(self, spec: TabSpec, reveal: Reveal?): (number?, string?)
	function move_to_tab(self, pane: number, tab: number, reveal: Reveal?): (boolean, string?)
	function move_to_new_tab(self, pane: number, session: number?, reveal: Reveal?): (number?, string?)
	function float(self, pane: number, over: number?, corner: Corner?, opts: FloatOpts?): (boolean, string?)
	function dock(self, pane: number, target: number?, dir: Dir?, reveal: Reveal?): (boolean, string?)
	function park(self, pane: number): (boolean, string?)
	function unpark(self, pane: number, reveal: Reveal?): (boolean, string?)
	function even(self, tab: number): ()
	function name_tab(self, tab: number, name: string?): ()
	function color_tab(self, tab: number, color: TabColor?): ()
	function order_tab(self, tab: number, position: number): ()
	function rename_session(self, session: number, name: string): (boolean, string?)
	function snapshot(self): LayoutSnapshot
	function restore(self, snap: LayoutSnapshot): (boolean, string?)
	function arrange(self, spec: Arrange): ({ TabArrangement }?, string?)
end

type Dir = "right" | "down" | "left" | "up"
type Corner = "tl" | "tr" | "bl" | "br"
type TabColor = "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink"
type Reveal = { focus: boolean? }
type FloatOpts = { focus: boolean?, size: { number }? }
```

| 方法 | 行为 | 返回 |
| --- | --- | --- |
| `new_tab(launch?)` | 在当前会话打开一个运行 `launch` 的标签页，并使其活动 | 新面板，或当 `launch.block` 指名主机缺少的类型时为 `nil` |
| `split(target, dir, launch?)` | 以新面板在 `target` 的 `dir` 一侧分屏面板 `target`，在 `target` 的主机上，除非设置了 `launch.cwd` 否则在 `target` 的目录中；新面板取得其标签页的焦点 | 新面板，或当 `target` 不在任何标签页或缺少块类别时为 `nil` |
| `focus(pane)` | 聚焦面板（在本窗口中）并立即清除其提醒，如同用户看到它那样；同一回调中聚焦回去会保持其清除状态 | 无 |
| `close(pane)` | 插件与 Carly 的原始会话关闭 | 无 |
| `move(pane, target, dir, reveal?)` | 把面板移到 target 的边缘，`"swap"` 时交换；对插件与 Carly 默认显示 | 移动了为 `true`，被拒绝为 `false` |
| `resize(pane, dir, cells)` | 把面板最近的分隔条朝 dir 移动约 cells；负数朝反方向移动 | 有分隔条移动为 `true`，没有为 `false` |
| `tab(spec)` | 构建一个工作区标签页并命名它 | 标签页 id（其第一个面板无法启动时为 `nil`），然后是任一面板无法启动时的错误字符串（[工作区](#workspaces)） |

`split`、`move` 与 `resize` 引发 ``unknown direction `<dir>` (right, down,
left or up)``。`move` 拒绝（返回 `false`）把面板移到另一
主机。

`Reveal` 是 `{focus = boolean}`。插件与 Carly 共享相同的
默认值：
创建像以前一样显示，`move` 聚焦被移动的块，默认
`split` 把其目标标签页的焦点交给新块而不切换标签页。
显式 true 显示结果；false 保留已显示的焦点。

`move_to_tab` 把块放到目标标签页聚焦叶旁；
`move_to_new_tab` 在块自己的或指定的会话中造一个最后
标签页。跨主机移动被拒绝。`float` 默认为
叶接管旧区域及其最近的角落；已有的
浮窗可以被重新放置。`dock` 默认为仍有效的原
分屏，否则在 owner 旁。

`float` 的选项是 `Reveal` 加 `size = {w, h}`，即浮窗在瞥视时的
大小（聚焦它仍会放大，如同任何浮窗）。每个至多 1 的
值是它所浮于的框架的份额（`{0.4, 0.3}`）；大于 1 时约为
那么多的终端单元格（`{80, 24}`：在浮窗的头条之下，
列宽、行高）。两者可以混用。大小针对调用时窗口的
原样计算，像用户拖动的大小一样保留，并由布局钳制：
至少 240 × 150 px，至多框架的份额。浮窗
仍吸附到角落；没有自由位置。不是两个
正数的大小引发 ``size must be {w, h}: …``。当浮窗落地但
其大小尚无法计算（窗口尚未布局，或没有
终端测量过其单元格）时，`float` 返回 `true` 及大小未
应用的原因。对浮窗调用
`float(pane, nil, nil, {size = …})` 原地调整其大小。[`float_moved`](/notes/tern/reference/events/#float_moved)
事件说明用户把拖动的浮窗放在哪里。

`park` 把块从其标签页取出放入其会话的停驻面板
deck，如同 **停驻面板**（⌃⇧↓）那样，其程序仍在运行：其
分屏收起，或当它是标签页唯一的块时其标签页关闭。它对
未知或已停驻的块返回 `false, why`。`unpark` 像 **已停驻面板**
那样把停驻块发牌到当前标签页其聚焦块旁，对不是
停驻的块返回 `false, why`。要把停驻块放到别处，`move`、
`move_to_tab`、`move_to_new_tab`、带 `over` 的 `float`、
`arrange` 与 `focus` 都直接从 deck 接受它。停驻块有
`parked = true` 且没有 `tab`。

`even` 按标签页 id 均分分屏。`name_tab` 对 nil/空白清除
显式标题；`color_tab` 对 nil 清除；对不存在的标签页两者都
引发，并指名该会话的标签页。`order_tab` 使用从 1 起的
会话位置。`rename_session` 拒绝空白名称或未知会话。
`snapshot` 捕获树、浮窗、名称、颜色、顺序与停驻面板，不是
程序。
`restore` 在块被打开/关闭或保存的会话
消失时返回 `false, why`；否则不窃取已显示焦点地恢复。

Carly 在一个回合中的首次变更捕获一张快照。变更的排列
在回合边界提供一次 **Carly 重新排列了你的工作区** toast，带
**撤销**。撤销在其块已不匹配时安全地拒绝。恢复的
标签页标题与选中的填充立即出现，没有新建标签页的
入场动效。

#### 一次调用分组

`arrange` 原子地重新分组一个会话：

```lua
local tabs, err = cx.layout:arrange({
	tabs = {
		{name = "Build", color = "teal", blocks = {"cargo"}, split = "rows"},
		{tab = "2", name = "Logs", blocks = {}}, -- rename-only
	},
	rest = "keep",
})
```

`session` 可以是 id 或名称（默认当前）。`tab` 可以是 id 或
`find_tab` spec；`blocks` 接受 id 或 `resolve` spec，如
`"@focused"`。缺席的标签页复用持有该组最多块的
标签页（并列：第一个），否则创建一个。空 blocks 不会
把任何东西移入标签页，允许仅重命名的调用。各组的
已有标签页按提供的顺序交换位置，新标签页跟在它们
最后一个之后；未触及的标签页保持位置，因此
重命名不移动任何标签页。省略的 `split` 保留目标树，
追加进入的块；`columns`、`rows` 或平衡的 `grid` 重建它。
未提及的块保持原位（`rest = "keep"`）或收集到一个尾随的
**Other** 标签页（`"last"`）；组中指名的停驻块离开其 deck 进入
该组的标签页。空标签页在不结束程序的情况下关闭。
验证在更改任何东西之前拒绝未知、重复或跨主机的
块。结果为每个产生的会话标签页包含
`{id, position, name, blocks}`。焦点保持在同一块上并跟随其标签页。

直接的 Carly `arrange` 工具接受等价的 JSON，不同之处在于
数字的 `tab` 文本是标签页 id（从不是位置），并以
与每个请求的上下文相同的封顶窗口大纲回答，包括
分屏树。Carly 用该大纲定位方向，并用
共享的 Lua API 进行聚焦、标签页切换、文件/URL 打开与
终端创建。

### `Launch`

```lua
type Launch = {
	cwd: string?,
	command: string?,
	block: string?,
	args: { string }?,
}
```

| 字段 | 含义 |
| --- | --- |
| `cwd` | 工作目录（默认：新标签页或分屏的起始处） |
| `command` | 面板的登录 shell 运行的命令行，代替交互式 shell |
| `block` | 插件块类别 `"<plugin>.<id>"`；面板改为运行该块（且 `command` 不被使用） |
| `args` | 块的启动参数 |

没有 `launch`（或空的一个）运行 shell。

Carly 的 `new_tab`、`split` 与工作区 `tab` 启动使用锚块所在的
机器与目录，忽略新建标签页的 Home 偏好；`split` 锚定到
其目标。`~` 与 `~/…` 在该机器上展开。OSC 7 报告的
SSH 跳板目录必须属于一个已连接的主机，否则启动在
更改窗口之前失败。当目录的主机不同于分屏目标的
主机时，Carly 在该主机上打开标签页而不是在本地复用远程
路径。普通插件的启动默认值不变。

### 工作区

```lua
type TabSpec = {
	cwd: string?,
	name: string?,
	split: Dir?,
	ratio: number?,
	launch: Launch?,
	[number]: TabSpec,
}
```

`cx.layout:tab(spec)` 从一棵树构建标签页。同时有 `[1]` 与 `[2]`
的节点是沿 `split`（默认 `"right"`）在它们之间的分屏，
`ratio` 设定第一侧的份额（默认一半）；没有
它们的节点是运行其 `launch` 的叶。`cwd` 向下继承直到
某个节点给出自己的，且叶的 `launch.cwd` 胜过两者。根上的
`name` 命名标签页，无论构建结束时它是否是活动的。有
子节点的节点上的 `launch` 被忽略。

最左的叶打开标签页；然后树通过分屏填充，每层
`[1]` 在 `[2]` 之前。`tab` 返回两个值：标签页的 id，
以及某面板无法启动时的错误字符串（全部启动时为
`nil`）。

- 当最左的叶无法启动（其 `launch.block` 指名主机上没有
  Ready 插件定义的类别）时，不打开标签页：``nil, "could not start
  block `<kind>`"``。
- 当分屏的新一侧无法启动时，那一侧及其下的一切
  被省略，树的其余部分仍被构建且标签页被命名：
  ``<id>, "could not start block `<kind>`"``。多个会列出，
  逗号分隔；`command` 叶显示为 `` `<command>` ``。

没有为你 toast 任何东西；按你的插件应有的方式
报告错误：

```lua
local tab, err = cx.layout:tab(spec)
if err then
	cx:toast("error", if tab then "Workspace opened incomplete" else "Workspace not opened", err)
end
```

```lua
tern.on("window_start", function(cx)
	cx.layout:tab({
		name = "stencil",
		cwd = (tern.getenv("HOME") or "") .. "/work/stencil",
		split = "right",
		{ launch = { command = "nvim" } },
		{
			split = "down",
			{ launch = { command = "cargo watch -x check" } },
			{},
		},
	})
end)
```

## 相关页面

- [命令、按键与覆盖](/notes/tern/guides/commands/)、
  [路由打开与链接](/notes/tern/guides/routing/)、
  [界面元素与样式](/notes/tern/guides/chrome/)、[布局与工作区](/notes/tern/guides/layout/)。
- 命令 id 与动作名见 [内置动作](/notes/tern/reference/actions/)。
- 窗口事件 payload 与顺序见 [事件](/notes/tern/reference/events/)。
