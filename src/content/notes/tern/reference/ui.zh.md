---
title: "UI 构建器"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/ui"
published: true
---

`tern.ui` 构建插件视图所由组成的节点，`tern.parse` 则把命令输出读成这些构建器接受的形状。两者在两个 context 中都存在，并且与 Tern 内置 lens 使用的代码完全相同，因此插件的表格看起来和内置的一模一样。block 从 `view` 按区域返回节点；lens 从 `view` 返回一个节点。参见[构建视图](/notes/tern/guides/views/)。

## 节点与 span

每个构建器返回一个普通的 Lua 表，你可以在返回之前查看和修改它。

```lua
type Node = {
	k: string,               -- kind: "text", "col", "table", …
	p: { [string]: any }?,   -- props (absent when empty)
	c: { Node }?,            -- children (absent when empty)
}

type Span = {
	t: string,               -- text
	s: string?,              -- space-separated style tokens
	href: string?,           -- link target
	fx: string?,             -- effect: "shimmer", "pulse" or "none"
}

type Spans = { Span | string } | string
```

每个节点都接受的 prop：

| Prop | 含义 |
| --- | --- |
| `key` | 在同级中的身份：跨重排保持节点的 id。局部状态按这个 key 在其父级之下记住，而不是整个 surface 范围，并且在同一父级下删除一个节点、再添加一个新 id 但相同 key 的节点之后仍然存续。没有 key 时，局部状态使用节点的 id。同级不得共享 key；另一个父级下的相同 key 拥有独立的状态 |
| `tone` | 语义颜色：`accent`、`success`、`warning`、`error`、`info`、`muted`，…… |
| `role` | 一个以 `data-role` 暴露给 CSS 的角色字符串 |
| `collapsible` | 在 `card` 和 `section` 上，`true` 启用头部的展开控件 |
| `collapsed` | 配合 `collapsible = true`，`true` 让 `card` 或 `section` 初始折叠；单独使用不会折叠内容 |
| `actions` | 指针动作，如 `{ click = "name" }`；自定义名字以事件 `{ ev = "action", act = "name" }` 到达（block 和 lens） |

通过 `p` 设置 prop，若构建器没有创建它就先创建：

```lua
local node = tern.ui.badge("Retry", "accent")
local p: { [string]: any } = node.p or {}
p.actions = { click = "retry" }
p.key = "retry"
node.p = p
```

要让一张卡片初始折叠并允许用户展开，两个 prop 都要设置（`section` 同理）：

```lua
local ui = tern.ui
local details = ui.card("Details", { ui.text("Expandable content") })
local p: { [string]: any } = details.p or {}
p.collapsible = true
p.collapsed = true
details.p = p
return details -- lens view; for a block use { main = ui.col({ details }) }
```

### 参数转换

构建器会检查自己的参数并抛出 `tern.ui.<builder>: <argument>:
<problem>`，指出参数路径（`cols[2].align`、`rows[3][1]`、`items[1].label`）。常见问题：

| 消息结尾 | 原因 |
| --- | --- |
| `expected a string, got <type>` | 应为文本的位置出现了非字符串（数字可接受并会被转换） |
| `expected a number, got <type>` | |
| `expected an integer in <min>..=<max>, got <n>` | 带小数或超出范围的计数、行或列 |
| `expected a boolean, got <type>` | |
| `expected a list, got <type>` | 一个不是表的列表参数（`nil` 算作空列表） |
| `expected a table, got <type>` | |
| `expected a {a, b} pair, got <type>` | 一个不是表的成对参数（`kv` 项、series 点） |
| ``expected a span (a table with a string `t`)`` | span 列表中一个没有 `t` 的表 |
| `expected a span or a string, got <type>` | |
| `expected a list of nodes, got one node (wrap it in {})` | 应为子节点的位置出现单个节点 |
| ``expected a node (a table with a string `k`)`` | |
| `expected a table of props, got <type>` | 不是映射的 `node` props |

一个 span 列表（`Spans`）是按顺序排列的 span 和字符串组成的列表、单个 span 表，或单个字符串；`nil` 是空的。字符串变成无样式的 span。

## Span

### `span`

```lua
tern.ui.span: (t: string, s: string?) -> Span
```

文本为 `t` 的 span。`s` 是以空格分隔的样式 token（`"muted"`、`"strong error"`、`"num"`、`"code"`、`"path"`）；缺失或 `""` 为朴素样式。输出：`{ t = t, s = s }`（朴素时没有 `s`）。

### `link`

```lua
tern.ui.link: (t: string, href: string, s: string?) -> Span
```

文本为 `t`、链接到 `href` 的 span。输出：`{ t, s?, href }`。点击会走窗口的链接处理，包括 `tern.route.link`。

### `path`

```lua
tern.ui.path: (p: string, cwd: string?) -> Span
```

一个 `path` 样式的 span，显示 `p` 并链接到其绝对 `file://` URL。相对的 `p` 相对 `cwd` 解析；没有 `cwd`，或对 `~` 路径，该 span 不带链接。输出：`{ t = p, s = "path", href = "file:///…" }`。

```lua
tern.ui.text({ tern.ui.span("see "), tern.ui.path("src/main.rs", run.cwd) })
```

## 布局

| 构建器 | 签名 | 输出 |
| --- | --- | --- |
| `text` | `(spans: Spans) -> Node` | `{k = "text", p = {spans}}` |
| `col` | `(children: { Node }) -> Node` | `{k = "col", p = {gap = "sm"}, c}`：小间距的纵向堆叠 |
| `lines` | `(children: { Node }) -> Node` | `{k = "col", p = {gap = "none"}, c}`：一条文本流的行，无间距 |
| `row` | `(children: { Node }) -> Node` | `{k = "row", p = {gap = "sm"}, c}`：横向一行 |
| `card` | `(head: Spans, children: { Node }, props: CardProps?) -> Node` | `{k = "card", p = {head, …props}, c}`；`props` 接受 `icon`、`meta`、`end` 和任何通用 prop |
| `section` | `(head: Spans, children: { Node }) -> Node` | `{k = "section", p = {head}, c}`：更轻的展开分组 |
| `rule` | `(label: Spans) -> Node` | `{k = "rule", p = {label?}}`：一条分隔线，`label` 非空时带标签（`rule()` 为裸线） |

`gap` prop 覆盖 `col` 和 `row` 的间距：`none`、`xs`、`sm`、`md`、`lg`。

```lua
tern.ui.card({ tern.ui.span("Build", "strong"), tern.ui.span(" "), tern.ui.span("3 warnings", "warning") }, {
	tern.ui.lines({ tern.ui.text("first line"), tern.ui.text("second line") }),
})
```

一个头部带图标、meta 和控件的卡片（`end` 按 id 指名一个子节点；参见 [`card`](/notes/tern/elements/layout/#card)）：

```lua
tern.ui.card("Services", {
	tern.ui.button("Refresh", { key = "end", icon = "repeat", keys = { "r" }, actions = { click = "refresh" } }),
	services_table,
}, { key = "services", icon = "server", meta = "24 · 2 degraded", ["end"] = "main.services.end" })
```

## 数值

### `badge`

```lua
tern.ui.badge: (t: string, tone: string) -> Node
```

一个药丸形徽章。输出 `{k = "badge", p = {text = t, tone}}`。运行时接受缺失的 `tone`（朴素徽章）。

### `button`

```lua
tern.ui.button: (text: string?, props: ButtonProps?) -> Node

type ButtonProps = {
	icon: string?,
	keys: { string }?,
	variant: ("default" | "primary" | "quiet" | "danger")?,
	size: ("sm" | "md")?,
	on: boolean?,
	disabled: (boolean | string)?,
	busy: boolean?,
	-- and any common prop: key, actions, title, aria, tone, …
}
```

一个按钮。输出 `{k = "button", p = {text, …props}}`。错误的 prop 会带路径抛出（`tern.ui.button: props.variant: expected one of default,
primary, quiet, danger, got "big"`）。参见 [`button`](../elements/input.md#button)。

```lua
tern.ui.button("Deploy", { variant = "primary", keys = { "cmd", "enter" }, actions = { click = "deploy" } })
```

### `kv`

```lua
tern.ui.kv: (items: { { Spans } }) -> Node
```

一个对齐的键/值列表。每项是一对 `{ keySpans, valueSpans }`。输出 `{k = "kv", p = {items = {{k = spans, v = spans}, …}}}`。

```lua
tern.ui.kv({ { "context", tern.ui.span("prod", "error strong") }, { "namespace", "default" } })
```

### `stats`

```lua
tern.ui.stats: (items: { StatItem }) -> Node

type StatItem = { label: Spans, value: Spans, sub: Spans?, tone: string?, title: string? }
```

一排平铺的统计瓦片，用于紧贴页头行之下（绝不放进卡片）。输出 `{k = "stats", p = {items}}`。参见 [`stats`](/notes/tern/elements/data/#stats)。

```lua
tern.ui.stats({
	{ label = "Error rate", value = "0.42%", tone = "warning", sub = "last 15 min" },
	{ label = "p95 latency", value = "182 ms" },
})
```

### `meter`

```lua
tern.ui.meter: (value: number, label: Spans) -> Node
```

位于 `value` 的量表，钳制到 0–1，标注为 `label`。输出 `{k = "meter", p = {value, label}}`。

### `progress`

```lua
tern.ui.progress: (value: number?, label: Spans) -> Node
```

位于 `value`（钳制到 0–1）的进度条；`nil` 为不确定。输出 `{k = "progress", p = {value, label}}`。

### `bars`、`spark`

```lua
tern.ui.bars: (series: { { any } }) -> Node
tern.ui.spark: (series: { { any } }) -> Node
```

`{ label, value }` 对（`label` 为字符串或数字，`value` 为数字）的柱状图或迷你图。输出 `{k = "chart", p = {kind = "bars" | "spark", series = {{value = value, label = label}, …}}}`。

```lua
local series: { { any } } = {}
for i, ms in timings do
	series[i] = { tostring(i), ms }
end
return tern.ui.spark(series)
```

### `test_summary`

```lua
tern.ui.test_summary: (passed: number, failed: number, skipped: number, took: string?) -> Node
```

一行，带堆叠的通过/失败/跳过量表和计数（`3 passed · 1
failed · 1.2s`），`failed > 0` 时色调为 `error`，否则为 `success`。计数为非负整数。

### `overflow`

```lua
tern.ui.overflow: (hidden: number) -> Node
```

一行弱化文本 `… N more (Raw shows everything)`。当 lens 只显示长输出的一部分时使用它。

## 表格

### `table`

```lua
tern.ui.table: (cols: { Col }, rows: { { Cell } | TableRow }, opts: TableOpts?) -> Node

type Col = {
	id: string,
	head: string,
	align: ("start" | "center" | "end")?,
	priority: number?,
	grow: number?,
	truncate: ("end" | "start" | "middle")?,
	mono: boolean?,
}

type TableRow = {
	id: string,
	cells: { Cell },
	disabled: (boolean | string)?,
	menu: { string }?,
	title: string?,
}

type TableOpts = { selectable: boolean?, selected: string?, empty: Spans? }

type Cell = Spans | TextCell | BadgeCell | ButtonCell | SparkCell | MeterCell
type TextCell = { text: Spans, icon: string?, dot: string?, tone: string?, title: string? }
type BadgeCell = { badge: { text: string, tone: string?, title: string? } }
type ButtonCell = {
	button: { text: string, act: string, icon: string?, keys: { string }?, variant: string?, disabled: (boolean | string)? },
}
type SparkCell = { spark: { values: { number }, tone: string?, min: number?, max: number?, title: string? } }
```

一行是单元格的列表，或一个自带 `id`（可选中表格需要）的 `TableRow`。两种情况下 `cells[j]` 都是 `cols[j]` 的单元格；多余的单元格被忽略，缺失的为空。单元格表按书写原样传递；参见 [`table`](/notes/tern/elements/data/#table) 了解每种绘制什么，以及可选中行、按钮单元格和行菜单发送的事件。

| 列字段 | 默认 | 含义 |
| --- | --- | --- |
| `id` | 必需 | 行的单元格以此 id 为键；后面同 id 的列胜出 |
| `head` | 必需 | 表头文本 |
| `align` | `"start"` | 单元格对齐；数字用 `"end"`。其他值抛出 ``unknown align "<v>" (start\|center\|end)`` |
| `priority` | `0` | 表格变窄时，优先级最低的列先隐藏（一个整数） |
| `grow` | `0` | 该列占用的富余宽度份额 |
| `truncate` | `"end"` | 放不下的单元格在哪里截断：`"end"` 保留开头（`abcd…`），`"start"` 保留结尾（`…wxyz`），`"middle"` 保留两端（路径先丢弃目录）。其他值抛出 ``unknown truncate "<v>" (end\|start\|middle)`` |
| `mono` | `false` | 单元格按标识符处理，在所在区域的面孔中使用表格数字（id、版本、大小、时间） |

输出：`{k = "table", p = {cols = {{id, head, align, truncate, priority,
grow, mono}, …}, rows = {{id = "r0", cells = {[colId] = cell}}, …},
selectable?, selected?, empty?}}`。以单元格列表给出的行按位置得到 id `r0`、`r1`、……；`TableRow` 保留其 `id`、`disabled`、`menu` 和 `title`。

```lua
tern.ui.table({
	{ id = "name", head = "Pod", grow = 1, truncate = "middle" },
	{ id = "cpu", head = "CPU", align = "end", priority = 1 },
	{ id = "mem", head = "Memory", priority = 2 },
}, {
	{ "api-7d9f", "120m", tern.ui.meter_cell(0.42, { 0.7, 0.9 }) },
	{ tern.ui.span("worker-1", "muted"), "15m", tern.ui.meter_cell(0.91, { 0.7, 0.9 }) },
})
```

一个带稳定行 id 和富单元格的可选中表格：

```lua
tern.ui.table({
	{ id = "name", head = "Service", grow = 1 },
	{ id = "state", head = "State" },
	{ id = "p95", head = "p95", align = "end", mono = true },
	{ id = "act", head = "", align = "end" },
}, {
	{ id = "api", cells = { { text = "api", dot = "success" }, { badge = { text = "live", tone = "success" } }, "182 ms", "" } },
	{ id = "search", menu = { "logs" }, cells = {
		{ text = "search", dot = "pending" },
		{ badge = { text = "waiting", tone = "pending" } },
		"96 ms",
		{ button = { text = "Promote", act = "promote" } },
	} },
}, { selectable = true, selected = state.selected, empty = "No services" })
```

### `meter_cell`

```lua
tern.ui.meter_cell: (value: number, thresholds: { number }?) -> MeterCell
```

位于 `value`（钳制到 0–1）的细条单元格。`thresholds` 是一对 `{ warn, bad }`：填充在达到第一个时着色为 `warn`，达到第二个时为 `bad`。

### `meter_parts_cell`

```lua
tern.ui.meter_parts_cell: (parts: { { any } }) -> MeterCell
```

一个细条单元格，从左到右堆叠各部分；每部分是 `{ value, themeToken }`，`value` 钳制到 0–1，`themeToken` 是主题颜色 token（`"success"`、`"error"`、`"toolDiffAdded"`，……）。

```lua
type MeterCell = {
	meter: {
		value: number?,
		thresholds: { warn: number, bad: number }?,
		parts: { { value: number, token: string, label: string?, hatch: boolean? } }?,
		tone: string?,
		title: string?,
	},
}
```

两者都返回这个形状（`meter_cell` 用 `value` 和 `thresholds`，`meter_parts_cell` 用 `parts`）。设置 `cell.meter.tone` 为单元格着色。只要一个单元格是带 `meter` 字段的表，就会被当作量表单元格读取，因此手工构建的 `{ meter = { … } }` 也行。

## 树与列表

### `tree`

```lua
tern.ui.tree: (nodes: { TreeNode }) -> Node

type TreeNode = {
	label: Spans,
	icon: string?,
	open: boolean?,
	children: { TreeNode }?,
}
```

一个展开树。`open`（默认 `false`）说明节点的子节点是否显示；只有带子节点的节点才发出它。输出 `{k = "tree", p = {nodes = {{id = "t0", label, icon?, open?, children?}, …}}}`；id `t0`、`t1`、……按深度优先分配，在树内唯一。

```lua
tern.ui.tree({
	{ label = "src", icon = "folder", open = true, children = {
		{ label = "main.rs", icon = "file" },
	} },
})
```

### `list`

```lua
tern.ui.list: (items: { Item }) -> Node

type Item = {
	label: Spans,
	detail: Spans?,
	value: Spans?,
	icon: string?,
	tone: string?,
}
```

一个行列表：`label`、其后次要的 `detail`、右对齐的 `value`、具名 `icon`，以及该行的 `tone`。输出 `{k = "list", c = {{k = "item", p = {label, detail?, value?, icon?, tone?}}, …}}`。

```lua
tern.ui.list({
	{ label = "main", detail = "origin/main", value = tern.ui.span("↑2", "num"), icon = "git-branch" },
	{ label = "fix-login", tone = "warning" },
})
```

## 文本与代码

| 构建器 | 签名 | 输出 |
| --- | --- | --- |
| `code` | `(text: string, lang: string?, start: number?) -> Node` | `{k = "code", p = {text, lang?, start?, numbers?}}`：以 `lang`（文件扩展名或语言名）高亮的代码；给出 `start` 时，行号从它开始显示 |
| `diff` | `(text: string, path: string?) -> Node` | `{k = "diff", p = {text, path?}}`：一个 unified diff，`path` 选择语法 |
| `md` | `(text: string, opts: MdOpts?) -> Node` | `{k = "md", p = {text, cwd?, run?, icons?, head?}}`：Markdown；`opts` 设置文本的文件夹，其相对图片、路径链接和路径 span 相对它解析，其代码块的 Run 也在其中运行（`cwd`、`~` 和相对路径相对窗格的文件夹解析）、关闭 Run（`run = false`）、绘制图标头（`icons = true`）并让头部保持显示（`head = "always"`）；参见 [`md`](/notes/tern/elements/text/#md) |
| `ansi` | `(text: string) -> Node` | `{k = "ansi", p = {text}}`：一个渲染 ANSI 转义序列的迷你终端 |

`text`、`md`、`code` 和 `ansi` 是文本类 kind，`math`、`editor`、`input`、`shimmer` 和 `el` 也是（参见[元素](/notes/tern/elements/#every-kind)）：在 block 中，按后缀增长的 `text` prop 会作为追加发送。参见[Host API](/notes/tern/reference/api-host/#view-model)。

## 诊断

### `diagnostic`

```lua
tern.ui.diagnostic: (d: Diag, cwd: string?) -> Node

type Diag = {
	severity: ("error" | "warning" | "note" | "help")?,
	code: string?,
	message: string,
	path: string?,
	line: number?,
	col: number?,
	snippet: { any }?,
	notes: { string }?,
	suggestions: { { any } }?,
}
```

以卡片形式呈现的编译器或 linter 诊断。

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| `severity` | `"error"` | 色调：`error` → error，`warning` → warning，`note` → info，`help` → muted。其他值抛出 ``unknown severity "<v>" (error\|warning\|note\|help)`` |
| `code` | 无 | lint 或错误码，以代码 span 显示（`E0308`） |
| `message` | 必需 | 消息 |
| `path` | 无 | 按打印样式的文件；位置链接到它，相对路径相对 `cwd` 解析 |
| `line`、`col` | 无 | 从 1 开始的位置，显示为 `:line:col` 并加入链接（`#L12C4`） |
| `snippet` | 无 | `{ firstLine, source }`：一段带行号、从 `firstLine` 开始的摘录，诊断所在行按其色调标记 |
| `notes` | 无 | 摘录下方的弱化文本行 |
| `suggestions` | 无 | `{ { message, firstLine, code }, … }`：每个是一段代码摘录上方的一条弱化消息 |

卡片按 severity 着色，并以 `path:line:col:code` 为键，因此一列诊断在更新之间保持身份。高亮使用 `path` 的扩展名。

```lua
tern.ui.diagnostic({
	severity = "warning",
	code = "unused_variables",
	message = "unused variable: `x`",
	path = "src/lib.rs",
	line = 4,
	col = 9,
	snippet = { 3, "fn f() {\n    let x = 1;\n}" },
	notes = { "if this is intentional, prefix it with an underscore: `_x`" },
}, run.cwd)
```

## 任意节点

### `node`

```lua
tern.ui.node: (kind: string, props: { [string]: any }?, children: { Node }?) -> Node
```

任何 surface 协议节点 kind：`{k = kind, p = props, c = children}`，为空时省略 `p` 和 `c`。把它用于没有构建器的 kind（带来自 `cx:blob` 的 `blob` prop 的 `image`、`spacer`，……）。[元素](/notes/tern/elements/)记录了每种 kind 及其 prop；未知 kind 在节点被显示时由 Tern 拒绝，而不是由构建器拒绝。

```lua
local id = cx:blob(tern.fs.read("chart.png"), "image/png")
return { main = tern.ui.col({ tern.ui.node("image", { blob = id, alt = "Chart" }) }) }
```

### Shell 可视化

```lua
return {
	main = tern.ui.col({
		tern.ui.node("shell", {
			key = "command",
			presentation = state.presentation,
			trace = state.trace, -- optional metadata, not a trace-only fallback
			cwd = state.cwd,
		}),
	}),
}
```

所需的 [`ShellVizPresentation`](/notes/tern/elements/text/#shell) 由 host 计算并与 ANSI 共享：仅 Raw/Pseudo，五层，原始来源拆分/交叉链接，实际保留历史的重放，以及最新赋值代码旁的淡色变量注释。渲染的是 `row.annotations`；权威的 `watches` 数据集不是单独的一条。重新赋值/重放会把作用域变量的注释在赋值行之间移动；拆分的原始来源不加注释。类 Python 的 Pseudo 是默认；解析跟随编译单元的公告，绝不做开头的整段脚本预解析。未编译的源码保持原样。不活跃的代码以更低的不透明度保留其语法颜色，执行中的可视部分上有一个播放头。所有源码范围都是外层脚本的 UTF-16 偏移。原生控件发送 `action {id = shellId, act = "shell-viz", value = "view:pseudo"}`（或 `play`、`pause`、`step`、`reset`、`live`、`speed:2`、`seek:42`、`select:31`、`expand:31`）；然后更新偏好并重发 presentation。成功的命令没有标记；`×` 标记失败的可执行部分，包括成功管道/列表内部的失败。没有头部：一个 Raw/Pseudo 开关位于第一行代码上，重放只在显式的检查器中，没有事件计数器。`preview: {lines}` 在折叠时钳制 Expand 下的命令，`stream` 期间窗口跟随写入头，然后跟随播放头，外层作用域的头保持固定。普通代码的点击/拖动正常选择文本，没有 AST 动作或源码下划线。实际的 `executionSeq`/`executedAtNs` 身份尾随恰好 500ms，且不会因 patch 重启。`inspector` 揭示重放/边栏控件，`replayEpoch` 重新基准化显式 seek，`liveOrigin` 只为目睹了真实执行的挂载设置，绝不因历史加载而设置。

### `el`

```lua
tern.ui.el: (tag: string, props: { [string]: any }?, children: { Node }?) -> Node
```

一个通用元素：`{k = "el", p = {tag = tag, …props}, c = children}`。标签有 `div span p section header footer nav aside main article figure
blockquote ul ol li dl dt dd h1 h2 h3 h4 pre code kbd strong em b i del mark
hr table thead tbody tr th td label button form input`。`form` 画作 `div`，并把其中的控件分组。任何其他标签也画作 `div`，并且 Tern 以一次 `error` 事件报告它（`unknown el tag <tag>`）。

| Prop | 含义 |
| --- | --- |
| `class` | 供你的 CSS 使用的以空格分隔的类 |
| `attrs` | `data-*`、`aria-*`、`role`、`colspan`、`rowspan` 属性（字符串、数字或布尔值）；其他被忽略 |
| `text` | 画在子节点之前的纯文本 |

通用 prop（`role`、`key`、`actions`、`hidden`、`title`，……）像在任何节点上一样生效。`input` 和 `hr` 不接受子节点。

`input` 是一个只响应指针的控件，`type = "checkbox"` 或 `"radio"`（任何其他类型都算未知标签）、`name`、`value`（默认 `"on"`）、`checked` 和 `disabled`。点击会翻转它并发送 `{ev = "change", id,
name?, value, checked, values?}`；参见[表单与控件](/notes/tern/guides/views/#forms-and-controls)。

```lua
tern.ui.el("label", {}, {
	tern.ui.el("input", { type = "checkbox", name = "all", checked = true }),
	tern.ui.el("span", { text = "Show all" }),
})
```

## 解析器

对错误的参数，`tern.parse` 会抛出 `tern.parse.<f>: lines: expected a list of strings, got
<type>`、`tern.parse.<f>: lines[<i>]: expected a string, got <type>`，或 `tern.parse.<f>: <arg>: expected a string, got <type>`。与 `tern.ui` 不同，它不接受数字充当字符串。

### `parse.columns`

```lua
tern.parse.columns: (lines: { string }) -> Columns?

type Columns = {
	head: { string },
	rows: { { string } },
}
```

读取按空白对齐的输出（`ps`、`df`、`kubectl get`、`docker ps`）：空行被跳过，第一行是表头。列只在每行都空白的显示列处拆分，因此右对齐的列会带上其表头之前的空隙，多词表头（`CONTAINER ID`、`Mounted on`）保持完整。单元格两端被裁剪。当剩余不足两列，或没有两个表头词之间隔两个空格时（正文文本），返回 `nil`。

```lua
local t = tern.parse.columns(state.lines)
if t then
	local cols = {}
	for i, h in t.head do
		cols[i] = { id = tostring(i), head = h }
	end
	return tern.ui.table(cols, t.rows)
end
return nil
```

### `parse.packed`

```lua
tern.parse.packed: (lines: { string }) -> { string }
```

一个紧凑多列列表（`ls`、git 的 `column.ui`）的条目，先沿每一列向下读，再换列。没有列时，每行是一个条目。一个含空格的条目保持完整，除非每一行都在那里断开。

### `parse.json_tree`

```lua
tern.parse.json_tree: (text: string) -> Node?
```

一个 JSON 文档呈现为可折叠的树节点，对象和数组展开到深度 2；文档流（`jq '.[]'`）每个文档显示一个节点。键着色为 `info`，字符串为 `success`，数字为 `num`，布尔和 null 为 `accent`；超过 5000 个节点后，其余部分被概述。当 `text` 不是 JSON，或是一个纯标量流时，返回 `nil`。

### `parse.location`

```lua
tern.parse.location: (s: string) -> (string?, number?, number?)
```

`s` 开头处的 `file:line[:col]`：返回路径、行和列（缺失时列为 `nil`），否则返回单个 `nil`。

```lua
local path, line, col = tern.parse.location("src/main.rs:12:5: error: x")
-- "src/main.rs", 12, 5
```

### `parse.size`

```lua
tern.parse.size: (s: string) -> number?
```

人类可读的大小，换算为字节数，或 `nil`。裸单位字母（`4.0K`、`1.2G`，如 `ls`、`du` 和 `df` 打印的那样）和 `Ki`/`KiB` 是 1024 的幂；带 `B` 的单位（`kB`、`MB`、`1.2GB`，如 `docker` 和 `pip` 打印的那样）是十进制。`"4.0K"` 是 4096；`"1.2GB"` 是 1200000000；`"-"` 和 `""` 是 `nil`。

## 相关页面

- [构建视图](/notes/tern/guides/views/) —— 布局模式。
- [Host API](/notes/tern/reference/api-host/) —— block 和 lens 视图如何被发送。
