---
title: "构建视图"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/views"
published: true
---

block 和 lens 视图是由普通 Lua 表组成的树，描述原生 UI 节点：表格、列表、卡片、图表、代码。`tern.ui` 用与 Tern 内置 lens 相同的函数构建它们，因此插件的表看起来和表现得就像内置的一样。本页涵盖节点模型、构建器、让节点可交互、色调与样式，以及读取命令输出的 `tern.parse`。

## 节点

视图是 Tern 表面协议（TSP）传输格式中的节点树：

```lua
type Node = {
	k: string,              -- kind: "text", "col", "table", "badge", …
	p: { [string]: any }?,  -- props
	c: { Node }?,           -- children
}
```

构建器只返回这些表，别无其他，因此你可以在把树交回去之前检查、修改和组合它们返回的内容。文本由 span 组成：`{ t = "text", s = "style tokens", href = "link" }`。span 列表（`Spans`）是 span 与字符串的列表、单个 span，或单个字符串。

```lua
local ui = tern.ui

local node = ui.card({ ui.span("Build", "strong") }, {
	ui.kv({
		{ "Target", { ui.span("aarch64-apple-darwin", "code") } },
		{ "Took", { ui.span("41.2s", "num") } },
	}),
	ui.progress(0.6, "linking"),
})
-- node = { k = "card", p = { head = { … } }, c = { { k = "kv", … }, { k = "progress", … } } }
```

接收树的是谁有所不同：

| | block `view` | lens `view` |
| --- | --- | --- |
| 返回 | `{main?, dock?, layer?}`，每个区域一棵树 | 一个节点，或对原始输出返回 `nil` |
| 区域根节点 | 只绘制其子节点；请用一个容器 | 节点原样绘制 |
| 更新 | 按节点 id 与上一个视图做差分 | 按位置与上一个视图做差分 |
| 节点 id | `main.<key or index>…`，带 `p.key` 时稳定 | 由 Tern 根据每个节点的位置分配 |

关于 id 和 key 见 [block](/notes/tern/guides/blocks/#regions-node-ids-and-keys)，关于 lens 视图见 [命令 lens](/notes/tern/guides/lenses/#views-while-the-command-runs)。

## 构建器

每个构建器都检查其参数，参数错误时抛出 `tern.ui.<builder>: <argument>: <problem>`。[UI 构建器](/notes/tern/reference/ui/) 有每一个的精确输出。

| 用途 | 构建器 |
| --- | --- |
| span | `span(t, s?)`、`link(t, href, s?)`、`path(p, cwd?)` |
| 文本 | `text(spans)` |
| 布局 | `col(children)`（有间距）、`lines(children)`（无间距）、`row(children)`、`card(head, children, props?)`、`section(head, children)`、`rule(label)` |
| 动作 | `button(text, props?)` |
| 值 | `badge(t, tone)`、`kv({ {key, value}, … })`、`stats({ {label, value, sub?}, … })`、`meter(value, label)`、`progress(value?, label)` |
| 表格 | `table(cols, rows, opts?)`、`meter_cell(value, {warn, bad}?)`、`meter_parts_cell({ {value, token}, … })` |
| 树与列表 | `tree({ {label, icon?, open?, children?}, … })`、`list({ {label, detail?, value?, icon?, tone?}, … })` |
| 文本与代码 | `code(text, lang?, start?)`、`diff(text, path?)`、`md(text, opts?)`、`ansi(text)` |
| 图表 | `bars({ {label, value}, … })`、`spark({ {label, value}, … })` |
| 结果 | `diagnostic(d, cwd?)`、`test_summary(passed, failed, skipped, took?)`、`overflow(hidden)` |
| 其他一切 | `node(kind, props?, children?)` |

少数需要更多说明：

- **`table(cols, rows, opts?)`.** 每列是 `{id, head, align?, priority?, grow?, truncate?, mono?}`。`rows[i][j]` 是 `cols[j]` 的单元格：一个 span 列表、一个 meter 单元格，或一个 text、badge、button 或 spark 单元格；以 `{id, cells, disabled?, menu?, title?}` 给出的行保留其 id。当面板太窄时，`priority` 最低的列先隐藏；`grow` 分摊多余宽度；`truncate` 说明长单元格在哪里截断（`"end"`、`"start"`、`"middle"`）。`opts`（`selectable`、`selected`、`empty`）让行可选（见 [数据](/notes/tern/elements/data/#table)）。
- **`path(p, cwd?)`.** 一个链接到文件的路径 span。相对路径相对 `cwd` 解析（在 lens 中传 `run.cwd`，在 block 中传 `cx.cwd`）；不传时该 span 不带链接。
- **`ansi(text)`.** 一个显示带转义序列文本的小终端，用于你不解析的输出。
- **`overflow(hidden)`.** 变灰的 "… N more" 行。内置 lens 最多显示 5,000 行并以它收尾；用同样的方式限制你的视图。

`node` 可以到达表面协议定义的每种 kind，包括没有构建器覆盖的：

```lua
ui.node("spinner", { style = "dots", label = { ui.span("Fetching", "muted") } })
ui.node("kbd", { keys = { "ctrl", "o" } })
ui.node("elapsed", { age = 1500, format = "short" })
```

[元素](/notes/tern/elements/) 记录每种 kind、其 props、事件和样式挂钩。

## 所有节点都接受的 props

| Prop | 含义 |
| --- | --- |
| `key` | block 视图中兄弟之间的身份（见 [block](/notes/tern/guides/blocks/#regions-node-ids-and-keys)）。本地状态按此 key 记忆在同一父节点之下，而非整个表面，即使删除后又以新 id 加入该节点；没有 key 时使用节点的 id |
| `tone` | 节点饰边的语义颜色（下文） |
| `role` | 你起的名字，以 `data-role` 暴露给 CSS |
| `collapsible` | 在 `card` 和 `section` 上，`true` 启用标题的展开控件 |
| `collapsed` | 在 `collapsible = true` 时，`true` 让 `card` 或 `section` 初始为折叠；单独使用不会折叠内容 |
| `actions` | 指针做什么：`{ click = "name", dblclick = "name", menu = { … } }` |
| `drag` | 在容器上：其子节点可被拖到它们之间的其他位置，松开时发送这个动作（[拖动子节点](#dragging-children)） |
| `drop` | 另一个 `drag` 容器的子节点可以放到该节点上，松开时发送这个动作 |

当节点没有 props 时，构建器省略 `p`，且声明把 `p` 类型标为可选，因此在 `--!strict` 下通过局部变量设置 props：

```lua
local ui = tern.ui
local function with(node: Node, props: { [string]: any }): Node
	local p: { [string]: any } = node.p or {}
	for k, v in props do
		p[k] = v
	end
	node.p = p
	return node
end

local retry = with(ui.badge("Retry", "accent"), { actions = { click = "retry" }, key = "retry" })
local details = with(ui.card("Details", { ui.text("Expandable content") }), {
	collapsible = true,
	collapsed = true,
})
return ui.col({ retry, details }) -- lens view; for a block wrap in { main = ... }
```

## 动作与事件

`actions` 把一个指针手势映射到一个动作名。有些名字是 Tern 自己的，在窗口中运行，不会到达你的代码；任何其他名字都是你的，作为事件到达。

| 动作 | 发生什么 | 事件 |
| --- | --- | --- |
| `toggle` | Tern 打开或关闭可折叠节点 | `{ev = "toggle", id, key, collapsed}` |
| `copy` | Tern 复制节点的文本（有 `href` 时复制它） | 无 |
| `open` | Tern 打开节点的 `href` 或 `path` | 无 |
| `zoom` | Tern 大图显示一个 `image` 节点 | 无 |
| `select` | 由你的代码决定 | `{ev = "select", id, item}` |
| `activate` | 由你的代码决定（双击） | `{ev = "activate", id, item}` |
| 任何其他名字 | 由你的代码决定 | `{ev = "action", id, act, value?, item?, mods?, checked?}` |

对 `list` 中某一项的 `select` 和 `activate`，`id` 是列表，`item` 是该项；对 `selectable` 表格中某一行，`id` 是表格，`item` 是该行的 `id`；其他地方两者都是该节点。表格的按钮单元格和行菜单发送 `action`，且 `item` 为该行（见 [数据](/notes/tern/elements/data/#table)）。[        ](/notes/tern/elements/input/#button) 发送 `action`，带上其 `actions.click`；没有时为 `act = "click"`。

当 `toggle`、`copy`、`open` 或 `zoom` 没有可作用的对象（不可折叠的节点、没有可复制的文本或 `href`、没有 `href` 或 `path`、不是 `image`）时，Tern 会像任何其他名字一样把它作为 `{ev = "action", id, act}` 发送。

自定义动作的事件由其名字构成：

```lua
p.actions = { click = "sort=name" }
-- a shift-click sends:
-- { ev = "action", id = "main.0.1", act = "sort", value = "name", mods = { "shift" } }
```

- `act` 是到第一个 `=` 为止的名字；`value` 是其余部分，仅当名字含有 `=` 时存在。把动作的目标（一项的 id、一列）放在这里，这样处理器就不依赖位置。
- `mods` 列出按下的修饰键（`"shift"`、`"ctrl"`、`"alt"`、`"meta"`），没有时缺省。
- `id` 是节点的 id：在 block 中，是 worker 给它的 id；在 lens 中，是 Tern 为该视图造的 id。

`menu` 按顺序列出右键提供的内容，后面跟着 Tern 的复制，除非列表点名了 `copy`（`{ id = "copy", hidden = true }` 可将其去掉；否则当菜单有图标、按键或分隔符时，Copy 出现在一个分隔符之后）。字符串是一个以其名字标注标签的动作（`open-file` 读作 Open file），`"-"` 是分隔符，`{ header = "…" }` 是变暗的分组标题。条目对象接受 [      ](/notes/tern/elements/lists/#menu) 行的字段：`id`（动作）、`label`、`icon`、`keys`（仅显示；由你绑定）、`detail`（此处为它的提示）、勾选行的 `checked`、单选行的 `radio`（命名一个组）、`disabled`（字符串是原因）、`danger`、`hidden`（被省略），以及子菜单的 `items`。
选择一行会像点击那样运行其 `id`，不带 `mods`；勾选或单选行的事件还携带 `checked`，即该行的新状态。

```lua
p.actions = { menu = {
	{ header = "deploy.log" },
	{ id = "open", label = "Open", icon = "file", keys = "enter" },
	{ id = "follow", label = "Follow output", checked = state.follow },
	"-",
	{ id = "sort=name", label = "By name", radio = "sort", checked = state.sort == "name" },
	{ id = "sort=time", label = "By time", radio = "sort", checked = state.sort == "time" },
	"-",
	{ id = "export", label = "Export", icon = "export", items = { "export=json", "export=csv" } },
	{ id = "trash", label = "Move to Trash", icon = "trash", danger = true, disabled = state.locked and "Locked" or false },
} }
-- choosing Follow output while it is checked sends:
-- { ev = "action", id = "main.0.1", act = "follow", checked = false }
```

`hold` 列出触屏上长按提供的内容，条目形状与 `menu` 相同。手机的按住菜单会把被按住的节点抬到模糊的视图之上，并把条目列为行：图标、标签，`detail` 变暗在行尾；分隔符和标题在那里被跳过。选择一行像点击那样运行其 `id`（`{ev = "action", id, act, value?}`，不带 `mods`）。桌面端忽略 `hold`：它的右键保留 `menu`，没有时用 host 自己的菜单。例如一次聊天回合可能提供 `hold = { "copy", "edit", "retry", { id = "rewind", label = "Rewind to here…" } }`。

block 的 `event(state, ev, cx)` 接收 `action`、`select`、`activate`、`change` 和 `toggle` 事件（以及来自编辑器节点的 `focus`）。lens 的 `event` 以同样的方式接收其视图的事件。在两者之中，Tern 都会在处理器之后再次渲染：block 运行它的渲染周期，lens 运行 `view`。

`toggle` 无需处理：Tern 已经翻转了节点。因为 block 的视图做差分，视图中保持不变的 `collapsed` prop 不会撤销用户的选择。只有想跨重启保留它时才记录 `ev.collapsed`。

### 拖动子节点

给一个容器 `drag = "name"`，用户就能拿起它的任何子节点，放到它们之间的其他位置：鼠标拖动超过几个像素，或在触屏上按住不放（代替按住菜单）然后拖动。Tern 绘制这一切：子节点抬起并跟随指针，它将落下的地方会打开一个其尺寸的槽位，兄弟节点腾出空间。移动期间没有任何东西到达你的代码。松开时，Tern 发送一个事件，如同一次点击：

```lua
-- { ev = "action", id = "main.layers", act = "reorder-layer", item = "main.layers.b", value = 2 }
```

`id` 是容器，`item` 是被移动子节点的 id，`value` 是它在容器子节点中的新索引，从 0 数起（Lua 列表要用 `value + 1`）。子节点回到原处的松开不发送任何东西，被中途打断的拖动也一样：指针丢失，或你的一次渲染在拖动中途改变了容器，会把子节点放回。

给任何节点 `drop = "name"`，另一个 `drag` 容器的子节点就可以放到它上面，根据指针压住的半边落在它之前或之后（兄弟节点横向排列时为左或右）：

```lua
-- { ev = "action", id = "main.facts.y", act = "move-fact", item = "main.layers.b", value = "before" }
```

把 `drop` 放在列表的每一项上可落在它们之间，放在列表本身上可在它为空时接收投放。拖过自己的容器仍是容器内部的移动。

通过改变你的状态来处理事件；下一次渲染会移动节点。事件到达之前，子节点显示在它落下的地方，因此快的处理器不会看到跳动；被你拒绝的移动（大约一秒半内容器没有变化）会退回。子节点的 `key` 是其 id 的最后一段，在容器的 id 和一个点之后：

```lua
local ui = tern.ui
tern.block.define("layers", {
	init = function() return { layers = { "a", "b", "c" } } end,
	view = function(state)
		local rows = {}
		for _, name in state.layers do
			table.insert(rows, ui.node("text", { key = name, text = "Layer " .. name }))
		end
		return { main = ui.col({ ui.node("col", { key = "layers", drag = "reorder-layer" }, rows) }) }
	end,
	event = function(state, ev)
		if ev.ev == "action" and ev.act == "reorder-layer" then
			local key = string.sub(ev.item, #ev.id + 2)
			local from = table.find(state.layers, key)
			if from then
				table.remove(state.layers, from)
				table.insert(state.layers, ev.value + 1, key)
			end
		end
	end,
})
```

按键也是你的：拖动不会取代你的 block 在键盘上提供的移动（⌥↑/⌥↓，菜单的 Move up），它们仍是无指针重排的方式。

## 表单与控件

`tern.ui.el` 绘制普通元素（`div`、`label`、`button`、`form` 等）和两个控件：`type = "checkbox"` 或 `"radio"` 的 `input`。控件是仅指针的：点击会在窗口中立即翻转它们，不等你的代码，并发送一个 `change` 事件。按键仍归你。控件在 block 中可用；在 lens 视图中它们不翻转（见 [HTML 元素](/notes/tern/elements/el/)）。

```lua
local ui = tern.ui
view = function(state, _cx)
	local function size(v)
		return ui.el("label", { class = "opt" }, {
			ui.el("input", { type = "radio", name = "size", value = v, checked = state.size == v }),
			ui.el("span", { text = v }),
		})
	end
	return { main = ui.col({
		ui.el("form", { class = "order" }, {
			size("small"), size("large"),
			ui.el("label", { class = "opt" }, {
				ui.el("input", { type = "checkbox", name = "gift", checked = state.gift }),
				ui.el("span", { text = "Gift wrap" }),
			}),
			ui.button("Order", { variant = "primary", actions = { click = "order" } }),
		}),
	}) }
end,
event = function(state, ev, _cx)
	if ev.ev == "change" then
		-- { ev = "change", id, name = "size", value = "large", checked = true, values = {…} }
	elseif ev.ev == "action" and ev.act == "order" then
		state.size, state.gift = ev.values.size, ev.values.gift
	end
end,
```

`el` 表单内节点发出的每个 `action`、`select`、`activate` 和 `change` 事件都携带 `values`：那一刻表单中启用的、有名字的控件。单选组给出其选中的 `value`（没有选中时为 nil），单个复选框给出布尔值，共享一个名字的多个复选框给出选中者值的数组。因此按钮的处理器可以读取整个表单，而不必逐个跟踪 `change`。[        ](/notes/tern/elements/input/#button) kind 也是表单之外的动作：Tern 的外观、键帽、`busy` 和 `disabled` 原因，无需 CSS（见 [设计视图](/notes/tern/guides/design/#buttons)）。单选钮按 `name` 在其表单内分组。点击 `label` 会翻转其中的第一个控件。在你的视图中设置 `checked` 会覆盖用户的选择；保持不变则保留它。

从清单的 `styles`，用 block 的表面和你自己的类为表单设置样式；选中的控件匹配 `:checked`，禁用的匹配 `:disabled`：

```css
[data-surface='plugin.shop.order'] .opt {
	padding: 2px 6px;
}

[data-surface='plugin.shop.order'] .opt :checked {
	outline: 1px solid currentColor;
}
```

## 色调与 span 样式

节点的 `tone` 从主题为它的饰边上色（badge 的药丸、card 的边、list 行）：`neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user`。

span 的 `s` 是以空格分隔的记号列表：

| 记号 | 效果 |
| --- | --- |
| `accent`, `success`, `warning`, `error`, `info`, `pending`, `muted`, `dim` | 颜色 |
| `strong`, `em` | 加粗、斜体 |
| `title` | 页面标题，位于其标题行 |
| `code` | 代码颜色，等宽字体 |
| `mono` | 文本字体中的表格数字 |
| `num`, `path`, `key`, `link` | 数字、路径、按键和链接的颜色 |
| `ins`, `del` | 添加与删除的文本，如 diff 中 |
| `mark` | 高亮，如搜索命中 |

完整列表及其与 omp 主题记号的关系、各自的作用，见 [文本与代码](/notes/tern/elements/text/)。

未知记号被忽略。色调和记号命名的是角色，不是颜色：当前主题提供颜色，因此一个视图在浅色和深色主题里不用你帮忙就能读得对。

## 用 CSS 设置样式

插件可以通过清单的 `styles` 或 `tern.css` 添加全局 CSS（见 [Chrome 与样式](/notes/tern/guides/chrome/#global-css)）。插件样式表应用在 Tern 自己的之后，作用于本机的每个窗口。视图节点的挂钩：

| 元素 | 选择器 |
| --- | --- |
| kind 为 `k` 的节点 | `.sf-<k>`：`.sf-table`、`.sf-badge`、`.sf-card`、`.sf-item` |
| 带 `role` prop 的节点 | `[data-role='<role>']` |
| 带 `tone` 的节点 | `[data-tone='<tone>']` |
| 一个 span 记号 | `.sf-t-<token>`：`.sf-t-num`、`.sf-t-del` |
| 插件 block 的区域 | `.sf-main[data-surface='plugin.<plugin>.<block>']`，同样有 `.sf-dock` 和 `.sf-layer` |
| lens block | `.sf-block[data-role='lens.plugin.<plugin>.<lens>']` |

block 的 kind 是其区域元素的 `data-surface` 属性，不是 `data-role`。区域根节点上的 role 会落在区域元素本身上，因此 `main = ui.col({ … })` 带 `p.role = "checklist.main"` 会以 `.sf-main[data-role='checklist.main']` 设置样式。

在你的插件 id 之下给你的节点起 role，并按 role 设置样式；Tern 的类描述结构，且可能在版本之间变化。

```css
/* checklist.css, listed in plugin.toml as styles = ["checklist.css"] */
.sf-main[data-surface='plugin.checklist.list'] .sf-item .sf-t-del {
	opacity: 0.6;
}

.sf-block[data-role='lens.plugin.disk.du'] .sf-table {
	font-variant-numeric: tabular-nums;
}
```

## 读取命令输出：`tern.parse`

`tern.parse` 保存内置 lens 用于许多命令共有形状的读取器。它们在两半中都可以用。

| 函数 | 读取 |
| --- | --- |
| `columns(lines) -> {head, rows}?` | 一个按空白对齐的表格，其第一个非空行是表头（`docker ps`、`kubectl get`、`ps aux`、`df`）。列在每一行都空白的地方分割，因此右对齐的数字和多词表头（`Mounted on`）保持完整。对散文或对不齐的行返回 `nil` |
| `packed(lines) -> {string}` | 把 `ls` 风格输出的条目按列打包 |
| `json_tree(text) -> Node?` | 一个 JSON 文档，或文档流，作为可折叠的树；不是 JSON 时为 `nil` |
| `location(s) -> (path?, line?, col?)` | `s` 开头处的 `file:line[:col]`，如编译器和 `grep -n` 打印的那样 |
| `size(s) -> number?` | 人类可读的大小转为字节：`4.0K` 和 `1.2Gi` 按 1024 计，`1.2GB` 和 `512kB` 按 1000 计，`512` 和 `512B` 是字节 |

`columns` 需要整个表格才能找到列边界，因此在 `line` 中收集行，在 `view` 中解析。这个 lens 把 `df` 显示为表格，每个百分比单元格带一个 meter：

```toml
[[lenses]]
id = "df"
match = ["df", "df *"]
```

```lua
--!strict
local ui = tern.ui

type DfState = { lines: { string } }

local function percent(cell: string): number?
	local n = string.match(cell, "^(%d+)%%$")
	return if n then tonumber(n) else nil
end

local df: LensDef<DfState> = {
	open = function(_run, _cx)
		return { lines = {} }
	end,
	line = function(state, l)
		table.insert(state.lines, l.text)
	end,
	finish = function(_state, _status) end,
	view = function(state)
		local t = tern.parse.columns(state.lines)
		if not t then
			return nil
		end
		local cols: { Col } = {}
		for j, head in t.head do
			cols[j] = { id = "c" .. j, head = head, align = if j > 1 and j < #t.head then "end" else nil }
		end
		local rows: { { Cell } } = {}
		for i, cells in t.rows do
			local row: { Cell } = {}
			for j, cell in cells do
				local pct = percent(cell)
				row[j] = if pct then ui.meter_cell(pct / 100, { 0.8, 0.95 }) else cell
			end
			rows[i] = row
		end
		return ui.table(cols, rows)
	end,
}

tern.lens.define("df", df)
```

表头决定列，因此同一代码既能读 macOS 的 `df -h`（带 `Capacity`、`iused` 和 `%iused`），也能读 Linux 的（带 `Use%`）。meter 在 80% 时变为警告色，在 95% 时变为错误色。不构成表格的行会让 `columns` 返回 `nil`，lens 回退到原始输出。

## 相关页面

- [UI 构建器](/notes/tern/reference/ui/)：每个构建器的精确输出和参数错误。
- [元素](/notes/tern/elements/)：每种节点 kind、其 props、事件和 DOM。
- [视图样式](/notes/tern/styles/)：每个样式挂钩、CSS 变量和受支持的 CSS 特性。
- [block](/notes/tern/guides/blocks/) 和 [命令 lens](/notes/tern/guides/lenses/)：视图的去向。
- [Chrome 与样式](/notes/tern/guides/chrome/)：样式表、级联、状态段。
