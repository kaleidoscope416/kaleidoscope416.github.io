---
title: "列表、菜单与导航"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/lists"
published: true
---

用户指向而由你的代码选中的行、容纳应用命令的菜单，以及在视图之间切换的控件。用
`list` 配合 `item` 子节点构成一列可选择的行；`menu` 是一个打开命令下拉菜单的
按钮；`menubar` 把应用的菜单排成一行；`tabs` 是一排用来切换显示内容的标签页；
`nav` 呈现应用的各个分区及其子页面；`breadcrumb` 是沿层级向上回溯的路径；
`pager` 放在按页展示的表格或列表下方；而当你想要一个由数据驱动的完整模态面板
（搜索、作用域、事实列、预览、操作栏）时，用 `picker`。

| 类型 | 构建方式 | 绘制内容 |
| --- | --- | --- |
| [`list`](#list) | `tern.ui.list(items)` 或 `tern.ui.node("list", …)` | 由 `item` 行组成的列表框，带你的选中项、过滤高亮和空状态行 |
| [`item`](#item) | 在 `tern.ui.list` 内，或 `tern.ui.node("item", …)` | 一行：图标、标签、详情、值、按键提示 |
| [`menu`](#menu) | `tern.ui.node("menu", …)` | 一个打开命令下拉菜单的按钮：图标、快捷键、勾选、单选组、子菜单、富两行行 |
| [`menubar`](#menubar) | `tern.ui.node("menubar", …)` | 一排菜单标题，每个标题打开其下方的菜单：安静的文字条或悬浮的玻璃胶囊 |
| [`tabs`](#tabs) | `tern.ui.node("tabs", …)` | 带下划线活动标签的标签条，或分段控件 |
| [`nav`](#nav) | `tern.ui.node("nav", …)` | 导航药丸或链接；含子项的条目会打开菜单或富面板 |
| [`breadcrumb`](#breadcrumb) | `tern.ui.node("breadcrumb", …)` | 从根到用户所在位置的路径；点击每一节面包屑即可回到该层 |
| [`pager`](#pager) | `tern.ui.node("pager", …)` | 分页：带箭头的范围、编号页码或"显示更多"行 |
| [`picker`](#picker) | `tern.ui.node("picker", …)` | 模态玻璃面板：搜索头部、作用域、标签页、虚拟行、预览、操作栏 |

这些控件都把选中权交给你自己的代码。单击或双击会发出事件；你更新自己的状态，
并在下一帧视图里把新的 `selected`（或 `active`、`open`、`page`、`tab`）发回去。
`list`、`tabs` 和 `picker` 只有在那之后才变化；`menu`、`menubar`、`nav`、
`breadcrumb` 和 `pager` 会立即显示这次点击并保持住，直到你发送的值与上一次不同
为止。它们都不接收焦点，因此按键在这里永远不会变成事件：按键会到达你 block 的
`key` 处理器，由它以同样的方式移动选中项。

## `list`

由 `item` 子节点组成的纵向列表框。它绘制：

- 选中的条目（你的 `selected` 属性）绘制在中性的选中底板上（无强调色、无前置
  条），其他条目有悬停淡色；
- 每个条目标签里 `filter` 查询的 `<mark>` 高亮；
- 没有条目时的 `empty` 行。

列表本身不过滤、不排序、也不移动选中项。`filter` 只负责标记：传入你想要显示
的、已过滤的条目，以及产生这些结果的查询。

**过滤标记。**查询会先去除首尾空白，并以不区分大小写的方式与标签的纯文本匹配。
整个查询的第一处连续出现会被标记；若没有，则由 kit 的模糊子序列匹配标记命中的
字符，相邻命中合并成连续段。无匹配则不标记。标签中的 span 样式在切分时保持不变。
例如，`LIFE` 会标记 `Session Lifecycle` 中的 `Life`；`sl` 会标记
`session-lifecycle` 中的 `s` 和 `l`。

**高度与滚动。**没有 `max` 时，列表与其行等高，并随周围 region 一起滚动。有
`max` 时，它会限制自身高度并在内部滚动（`.sf-list-scroll.max`，细滚动条，
overscroll 被包含在内）。每行高度为终端字体一行加 6px。

**让选中项保持可见。**当 `selected` 变化时，列表会滚动自己的滚动器（仅设置了
`max` 时）以显示该条目，滚动距离取所需的最小值。对该列表某个条目的协议
`reveal` 请求会以同样方式滚动列表自身的滚动器，可对齐到开头、结尾或最近处；没有
`max` 的列表把滚动交给 region。插件没有发送 `reveal` 的调用；插件让条目进入视野
的方式就是修改 `selected`。随 `main` 一起滚动的列表，其选中项不会由列表滚动到。

**虚拟列表。**当子节点超过 200 个且全部是 `item`，或设置了 `virtual = true`
时，条目不再以节点形式挂载。所有行共享同一高度（一行加 6px；若你的样式表把行调
得更高，则取绘制出的最高行），只有靠近视区的行才绘制在 `.sf-list-slot` 内（其余
行的空间以 padding 保留）。若长列表的子节点中混有其他类型（标题、链接），则保持
挂载。条目的内容只在其行被绘制时读取。点击仍会以条目的节点 id 发送 `select` 和
`activate`。在虚拟列表中，条目自身的 `actions` 与其中的链接不生效：行只负责选择
与激活。

**构建：**`tern.ui.list(items)` 从 `{label, detail?, value?, icon?, tone?}` 表
构建一个由 `item` 子节点组成的 `list`（见
[UI 构建器](/notes/tern/reference/ui/#list)）。把 `selected`、`filter`、`empty`、
`max` 或 `virtual` 设到返回节点的 `p` 上，或使用
`tern.ui.node("list", { … }, items)`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `selected` | `string` | 无 | 选中条目的节点 id。绘制为选中态（`.sel`、`aria-selected="true"`），并在变化时保持可见。若 id 不是子节点，则不绘制任何选中项 |
| `filter` | `string` | `""` | 在该查询的匹配处用 `mark.sf-mark` 标记每个条目的标签。仅标记；不隐藏任何内容 |
| `empty` | Spans | 无 | 列表没有子节点时显示的行。未设置时不显示任何内容 |
| `max` | `{lines = n}` 或 `number` | 无 | 高度上限。`{lines = n}`：`n` 行 `--sf-row`（一行加 6px；样式表可以在非虚拟列表上将其调高）。数字：窗口高度的该比例（`0.5` = `50vh`）。非正数或其他值会被忽略。有上限时列表在内部滚动 |
| `virtual` | `boolean` | `false` | 即使少于 200 条也对行做虚拟化 |

[通用属性](/notes/tern/elements/)同样适用（`key`、`role`、`tone`、`actions`）。

**子节点：**`item` 节点，按顺序绘制在 `.sf-list-slot` 内。其他类型也会被放置，
但没有行行为。在虚拟列表中子节点不挂载：每个子节点的 item 属性被读入一条绘制出
的行。

**事件：**自身没有。其条目会以列表名发送 `select` 和 `activate`（见
[`item`](#item)）。

**样式：**

```html
<div class="sf sf-list" data-id="main.items" role="listbox">
	<div class="sf-list-scroll max">            <!-- .max only with `max` -->
		<div class="sf-list-slot">
			<div class="sf sf-item sel" data-id="main.items.i1" role="option" aria-selected="true">…</div>
			<!-- virtual: <div class="sf sf-item" role="option" data-item="main.items.i1">…</div> -->
		</div>
	</div>
	<div class="sf-list-empty sf-hidden">No results</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-list`, `.sf-list[data-id=…]`, `.sf-list[data-role=…]` |
| 虚拟列表 | `.sf-list.virtual` |
| 其滚动器 | `.sf-list-scroll`（内部，可能变化）；有上限时为 `.sf-list-scroll.max` |
| 已挂载条目 | `.sf-list-slot`（内部，可能变化） |
| 虚拟行 | `.sf-list.virtual .sf-item[data-item=…]`（内部，可能变化） |
| 空状态行 | `.sf-list-empty`（内部，可能变化） |
| 选中条目 | `.sf-list .sf-item.sel`, `[aria-selected='true']` |
| 过滤命中 | `.sf-list mark.sf-mark` |

`.sf-hidden` 隐藏没有内容可显示的部分（有条目时的空状态行，没有条目时的滚动
器）。选中淡色是 `--row-cur`，即 10%（浅色）或 16%（深色）的强调色；前置条是
`inset 2px 0 0 var(--accent)`。悬停用 `--l1`。在 `overlay` 卡片内
（`.sf-ov-card`），选中改为中性的 `--l2` 填充加 `--grad` 边缘。行高使用
`--sf-lh`。见[变量](/notes/tern/styles/variables/)。

稳定的挂钩是 `.sf-list`、`.sf-item`、`[data-id]`、`[data-role]`、
`[data-tone]` 和 ARIA 属性；`sf-list-*` 与 `sf-item-*` 各部分是 Tern 的内部
结构。

```lua
local ui = tern.ui

-- view: state.visible holds the branches matching state.query ("log"),
-- state.sel the selected branch name ("fix-login")
local rows = {}
for _, b in state.visible do
	local row = ui.list({ {
		label = b.name,
		detail = b.upstream or "no upstream",
		value = b.drift, -- "↑2", "↓5" or nil
		icon = "git-branch",
		tone = b.behind and "warning" or nil,
	} }).c[1]
	row.p.key = b.name
	row.p.disabled = b.upstream == nil
	table.insert(rows, row)
end
return {
	main = ui.col({
		ui.node("list", {
			key = "branches",
			selected = state.sel and ("main.branches." .. state.sel) or nil,
			filter = state.query,
			empty = { ui.span("No branches match", "muted") },
			max = { lines = 12 },
		}, rows),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-list.light.png" srcset="../figures/elements-lists-list.light.png 2x" alt="按 log 过滤的四行分支列表：选中的 fix-login 行带强调淡色和前置条，每个标签标记 log，一行带琥珀色图标的 warning，没有上游的分支变暗">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-list.dark.png" srcset="../figures/elements-lists-list.dark.png 2x" alt="按 log 过滤的四行分支列表：选中的 fix-login 行带强调淡色和前置条，每个标签标记 log，一行带琥珀色图标的 warning，没有上游的分支变暗">
<figcaption>选中态、<code>filter</code> 标记、<code>warning</code> 色调和一行禁用行。</figcaption>
</figure>

## `item`

一行内容：一个图标、标签、占据剩余空间并截断的暗色详情、右对齐的值，以及键帽。
放在 `list` 内时，它是列表框的一个 `option`；单独使用时是一行具有相同部件的普通
行。文本从不换行；标签、详情和值都会以省略号截断。

**构建：**作为 `tern.ui.list(items)` 的元素（见
[UI 构建器](/notes/tern/reference/ui/#list)），它涵盖 `label`、`detail`、`value`、
`icon` 和 `tone`。`hint` 和 `disabled` 需要
`tern.ui.node("item", { … })`，或设置到构建出的子节点的 `p` 上。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `label` | Spans | `""` | 行的文字。过滤命中在其中标记 |
| `detail` | Spans | `""` | 标签之后的暗色文字；先伸缩、先截断 |
| `value` | Spans | `""` | 右对齐文字（等宽数字，最多占行的 40%）。为空时隐藏 |
| `icon` | `string` | 无 | 图标名（见 [`icon`](/notes/tern/elements/data/#icon)）；未知名称不显示图标 |
| `hint` | `{ string }` | `{}` | 在末尾绘制为键帽的按键名，如 `{ "cmd", "enter" }`。仅显示：不绑定任何键 |
| `disabled` | `boolean` | `false` | 使行变暗（`.off`、`aria-disabled="true"`），不接收指针事件，也不发送 `select` 或 `activate` |
| `tone` | tone name | 无 | 设置 `data-tone`；为图标着色。可选 `neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user`；其他名称被忽略 |

**子节点：**绘制在标签的位置（`.sf-item-field`），有子节点时标签隐藏。`input`
或 `editor` 子节点可以就地对行进行编辑，沿用行的类型且不出现输入井：比如重命
名，或在自己的行里输入答案。虚拟列表不绘制子节点。

**事件：**

| 手势 | 事件 |
| --- | --- |
| 单击 | `{ev = "select", id = <list id>, item = <item id>}` |
| 双击 | `{ev = "activate", id = <list id>, item = <item id>}` |

双击也会先发送第一次单击的 `select`。不在列表内时，`id` 与 `item` 都是该条目自
身的 id。被禁用的条目两者都不发送。点击条目内的链接 span 会打开该链接（配合
⌘），而不是选中。当条目有自己的 `actions.click` 时，该动作取代 `select`；它自己
的 `actions.dblclick` 取代 `activate`。事件发送到你 block 的
`event(state, ev, cx)`；在你的视图发出新的 `selected` 之前，屏幕上不会有任何变
化。

在手机上，对命令 block 的 lens 中的行、以及锚定在编辑器插入点（编辑器输入框上方
的建议条）的 `overlay` 中列表的行，手指点按会立即发送 `activate`（而不发送
`select`），前提是这些行不是文件或文件夹。那些建议条的行尾有一个填充箭头，点按
箭头发送 `select`；按住建议条上的任何位置都会让编辑器保持焦点，键盘因此不会收
起：把 `activate` 当作行上的回车，把 `select` 当作 Tab。

按键（方向键、回车）不由列表处理：它们会到达你 block 的 `key` 处理器。在那里移
动你的选中项，并返回新的视图。

**样式：**

```html
<div class="sf sf-item sel" data-id="main.items.i1" data-tone="warning"
		role="option" aria-selected="true">
	<span class="sf-item-ic"><!-- icon --></span>
	<span class="sf-item-label">fix-<mark class="sf-mark">log</mark>in</span>
	<span class="sf-item-detail">origin/fix-login</span>
	<span class="sf-item-value">↑2</span>
	<span class="sf-item-hint kbds"><!-- keycaps (.kbd) --></span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-item`, `.sf-item[data-id=…]` |
| 选中态 | `.sf-item.sel` |
| 禁用态 | `.sf-item.off`, `[aria-disabled='true']` |
| 带色调的 | `.sf-item[data-tone='warning']` |
| 图标 | `.sf-item-ic`（内部，可能变化） |
| 标签 | `.sf-item-label`（内部，可能变化） |
| 子节点 | `.sf-item-field`（内部，可能变化） |
| 详情 | `.sf-item-detail`（内部，可能变化） |
| 值 | `.sf-item-value`（内部，可能变化） |
| 按键提示 | `.sf-item-hint`, `.sf-item-hint .kbd`（内部，可能变化） |
| 过滤命中 | `.sf-item mark.sf-mark` |

为空的图标、值和按键提示部件带 `.sf-hidden`。设置了 `data-tone` 时，图标取
`--tc`，即色调颜色（`neutral` 用 `--t3`；选中且无色调的行用 `--accent-ink`）。
详情和值用 `--t3`，禁用行用 `--t4`。在减弱动效下，悬停与选中淡色至多在 150 ms
内淡入。

```lua
local ui = tern.ui

ui.node("item", {
	key = "deploy",
	label = "Deploy",
	detail = "production",
	icon = "jobs",
	hint = { "cmd", "enter" },
	tone = "accent",
})
```

## `menu`

一个打开命令下拉菜单的按钮，采用 Tern 自家的菜单外观（Tern 菜单使用的磨砂面
板）。当节点承载的命令多到按钮放不下时（一个"…"按钮）、需要带单选组和勾选组的
排序或视图菜单时、或者只有少数几个重要选项而每个都需要一句话说明时（如
Promote、Roll back），用它。节点本身就是触发器：它绘制得像
[`button`](/notes/tern/elements/input/#button)，菜单悬挂在它下方。

行就是数据：一个动作可带 `icon`，快捷键 `keys` 绘制在右侧，标签下可有一行
`detail`（富两行行），勾选（`checked`）或单选点（`radio` 指明其分组），子菜单
（`items`），`disabled` 原因，`danger` 色调；`"-"` 是分隔线，
`{ header = "…" }` 是小节标题。同样的行也适用于任意节点的右键菜单
（[`actions.menu`](#right-click-menus-actionsmenu)，见下文）。

两种外观：`default` 是 kit 菜单，28px 行；`dense` 把 24px 行、12.5px 文字打包在
一起，用于较长的排序和过滤菜单。带 `detail` 的行在两种外观下都绘制为富行：图标
放在柔和的方块里，标签叠在详情上方。

它与 [`el`](/notes/tern/elements/el/) 控件一样只响应指针：从不接收焦点，按键始终归你。点击会立即
打开它；键盘驱动则用 `open` 和 `active`。

下拉菜单绘制在节点内部，因此有滚动或裁剪的祖先（带 `max` 的 `list` 或列，或
`scroll`）会在其边缘把菜单截断。滚动列表的行上的"…"菜单更适合作为该行的
[`actions.menu`](#right-click-menus-actionsmenu)，Tern 会把它绘制为覆盖一切的
原生菜单，或锚定到该行的 [`overlay`](/notes/tern/elements/chrome/#overlay)。

作为 `variant = "split"` 的 [`buttons`](/notes/tern/elements/input/#buttons) 组的最后一个子节点，
菜单就是拆分按钮的菜单部分：给它 `icon = "chev"` 且不给 `text`，其触发器绘制为
组内狭窄的最后一个分段（在 `primary` 动作旁设置 `trigger = "primary"`，两者共享
同一渐变）。菜单从该分段打开，事件见下文。

```lua
ui.node("buttons", { variant = "split" }, {
	ui.button("Approve", { variant = "primary", actions = { click = "approve" } }),
	ui.node("menu", { trigger = "primary", icon = "chev", title = "Approve options", items = {
		{ id = "execute", label = "Approve and execute", detail = "Start fresh with just the plan" },
		{ id = "compact", label = "Approve and compact context" },
	} }),
})
```

**构建：**`tern.ui.node("menu", { text = …, items = { … } })`。没有专用构建
器。

```lua
local ui = tern.ui

ui.row({
	ui.node("menu", {
		key = "more",
		title = "Deployment actions",
		items = {
			{ header = "Deployment" },
			{ id = "logs", label = "Open logs", icon = "list", keys = { "cmd", "L" } },
			{ id = "follow", label = "Follow output", checked = state.follow },
			"-",
			{ id = "export", label = "Export", icon = "download", items = {
				{ id = "json", label = "JSON" },
				{ id = "csv", label = "CSV" },
			} },
			"-",
			{ id = "delete", label = "Delete…", icon = "trash", danger = true },
		},
	}),
	ui.node("menu", {
		key = "sort",
		text = "Sort",
		icon = "list",
		variant = "dense",
		items = {
			{ header = "Sort by" },
			{ id = "name", label = "Name", radio = "sort", checked = state.sort == "name" },
			{ id = "deploy", label = "Last deploy", radio = "sort", checked = state.sort == "deploy" },
		},
	}),
})

-- event(state, ev, cx)
-- ev.ev == "action" and ev.act == "follow" -> state.follow = ev.checked
-- ev.ev == "action" and ev.id == "main.sort" -> state.sort = ev.act
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menu.light.png" srcset="../figures/elements-lists-menu.light.png 2x" alt="两个打开的菜单。左边是 … 按钮下的 default 外观：Deployment 标题，带图标的 Open logs 和 Copy URL，右侧 ⌘L 和 ⌘⇧C，勾选的 Follow output，变暗的 Pin to sidebar，高亮的 Export，旁边以文字打开其子菜单 JSON、CSV 和 Logs，以及红色的 Delete…。右边是 dense 的 Sort 菜单：Sort by Name、Last deploy（单选点，D）、高亮的 Size，然后是 Show，带勾选的 Hidden services（⇧H）和 Archived">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menu.dark.png" srcset="../figures/elements-lists-menu.dark.png 2x" alt="两个打开的菜单。左边是 … 按钮下的 default 外观：Deployment 标题，带图标的 Open logs 和 Copy URL，右侧 ⌘L 和 ⌘⇧C，勾选的 Follow output，变暗的 Pin to sidebar，高亮的 Export，旁边以文字打开其子菜单 JSON、CSV 和 Logs，以及红色的 Delete…。右边是 dense 的 Sort 菜单：Sort by Name、Last deploy（单选点，D）、高亮的 Size，然后是 Show，带勾选的 Hidden services（⇧H）和 Archived">
<figcaption><code>default</code> 带每种行类型和一个打开的子菜单，<code>dense</code> 带一个单选组和一个勾选组。</figcaption>
</figure>

几个各配一句话的重要选项，放在一个带标签的触发器之下：

```lua
ui.node("menu", {
	key = "release",
	text = "Release",
	icon = "rocket",
	caret = true,
	items = {
		{ id = "promote", label = "Promote", icon = "rocket", detail = "Copy staging to production" },
		{ id = "rollback", label = "Roll back", icon = "undo", detail = "Restore the previous release" },
	},
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menu-rich.light.png" srcset="../figures/elements-lists-menu-rich.light.png 2x" alt="富行。带尖角的 Release 按钮打开 Promote（Copy staging to production，高亮）、Roll back（Restore the previous release）和 Pause rollout（Hold at 25% of hosts），每个图标在柔和方块中。一个 primary 的 Run 按钮打开 dense 富菜单：Run now（On this machine，⌘↩）、Schedule（Every night at 02:00）和红色的 Cancel queued（3 runs waiting）">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menu-rich.dark.png" srcset="../figures/elements-lists-menu-rich.dark.png 2x" alt="富行。带尖角的 Release 按钮打开 Promote（Copy staging to production，高亮）、Roll back（Restore the previous release）和 Pause rollout（Hold at 25% of hosts），每个图标在柔和方块中。一个 primary 的 Run 按钮打开 dense 富菜单：Run now（On this machine，⌘↩）、Schedule（Every night at 02:00）和红色的 Cancel queued（3 runs waiting）">
<figcaption>带 <code>detail</code> 的行绘制为富两行行，在 <code>default</code> 和 <code>dense</code> 中皆然；<code>caret</code> 和 <code>trigger</code> 决定按钮样式。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menu-context.light.png" srcset="../figures/elements-lists-menu-context.light.png 2x" alt="一个文件的菜单：Open（↩）、Reveal in Finder（⌘⌥R，高亮）、Share link、分隔线、Rename…（F2）、Copy（⌘C）、分隔线和红色的 Move to Trash（⌘⌫），各带其图标">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menu-context.dark.png" srcset="../figures/elements-lists-menu-context.dark.png 2x" alt="一个文件的菜单：Open（↩）、Reveal in Finder（⌘⌥R，高亮）、Share link、分隔线、Rename…（F2）、Copy（⌘C）、分隔线和红色的 Move to Trash（⌘⌫），各带其图标">
<figcaption>右键菜单接受的行：图标、快捷键、分隔线和一行危险行（此处为 <code>quiet</code> 触发器之下）。</figcaption>
</figure>

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ item }` | `{}` | 行，按顺序（见 *条目*） |
| `text` | `string` | 无 | 触发器的标签。没有 `text` 和 `icon` 时，触发器是一个方形 … 按钮 |
| `icon` | `string` | 无 | 触发器的前置图标（图标名，同 `button`） |
| `trigger` | `"default"` \| `"quiet"` \| `"primary"` | `"default"` | 触发器的外观：与 `button` 同名的变体 |
| `caret` | `boolean` | `false` | 标签后的尖角，打开时翻转 |
| `size` | `"md"` \| `"sm"` | `"md"` | 触发器尺寸（28px 或 22px），同 `button` |
| `variant` | `"default"` \| `"dense"` | `"default"` | 菜单的外观（见下）。其他值按 `default` 处理 |
| `open` | `boolean` | `false` | 菜单是否显示。`open` 的变化优先于用户本地的打开或关闭 |
| `active` | `string` | 无 | 高亮行的 `id`（你的键盘光标）。包含它的子菜单保持打开；带子菜单的高亮行也会打开自己的子菜单 |
| `align` | `"start"` \| `"end"` | `"start"` | 菜单与触发器的哪条边对齐；行右侧的触发器用 `end` |
| `disabled` | `boolean` \| `string` | `false` | 触发器变暗且不打开；字符串为原因，显示为工具提示 |
| `title` | `string` | 无 | 触发器的工具提示，以及在没有 `text` 时它的可访问名称（默认 "Menu"） |

[通用属性](/notes/tern/elements/#props-every-node-takes)同样有效：`key`（本地状态按节点保
存）、`tone` 和 flex 属性。

**条目。**`items`（以及 `actions.menu`）的每个条目是以下之一：

| 条目 | 含义 |
| --- | --- |
| `"-"` | 分隔线 |
| `{ header = "…" }` | 暗色的小节标题 |
| `"<id>"` | 由其 id 生成标签的动作（`open-file` → "Open file"） |
| `{ id, … }` | 一个条目，字段见下 |

| 字段 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `id` | `string` | 必需 | `action` 事件作为 `act` 发送的内容 |
| `label` | `string` | 取自 `id` | 行的文字 |
| `icon` | `string` | 无 | 前置图标 |
| `keys` | `string` \| `{ string }` | 无 | 快捷键，绘制为右侧的键帽符号（`{"cmd","shift","C"}` → ⌘⇧C）。仅作显示：由你的程序绑定它们 |
| `detail` | `string` | 无 | 标签下的第二行；该行绘制为富行（图标在方块内） |
| `checked` | `boolean` | 无 | 使该行成为勾选行（`menuitemcheckbox`），为 `true` 时显示勾选 |
| `radio` | `string` | 无 | 使该行成为该组的单选行（`menuitemradio`）：`checked` 时显示圆点；选中它会把组内其他行关闭 |
| `disabled` | `boolean` \| `string` | `false` | 变暗、不可选；字符串为原因，显示为该行的工具提示 |
| `danger` | `boolean` | `false` | 破坏性动作，以 `--bad` 绘制 |
| `hidden` | `boolean` | `false` | 省略该行。在 `actions.menu` 中，`{ id = "copy", hidden = true }` 会去掉 Tern 追加的 Copy |
| `items` | `{ item }` | 无 | 一个子菜单，悬停或点击时在行旁打开；行本身不发送任何事件 |

同时有 `icon` 和 `checked` 的行，未勾选时显示图标，勾选时显示勾选标记。

**变体：**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `default` | Kit 菜单：12px 磨砂面板，28px 行放在 6px 圆角药丸上，13px 文字，16px 图标列，快捷键以键帽显示在右侧，子菜单用 › 表示 | 动作、"…" 菜单、右键菜单 |
| `dense` | 24px 行放在 6px 圆角药丸上，12.5px 文字，10px 面板 | 长的排序、过滤和视图菜单 |
| 带 `detail` 的行 | 图标放在 32px 方块中（`dense` 为 24px），中等字重的标签叠在暗色文字上 | 少数需要各配一句话的重要选项 |

菜单从触发器处淡入并缩放进入（`--out`，0.2 秒）；勾选标记在开启时弹入。减弱动
效下，菜单只淡入不缩放，标记立即显示；隐藏面板（`.sf-paused`）不播放任何动
画。

**子节点：**无（忽略）。

**事件：**选择一行会发送

```lua
{ ev = "action", id = "<the menu's id>", act = "<the row's id>" }
{ ev = "action", id = "…", act = "follow", checked = true }  -- a check or radio row: its new state
```

然后关闭菜单。用指针打开或关闭它（触发器、外部按下、选择一项）会发送

```lua
{ ev = "toggle", id = "<the menu's id>", open = true }
```

菜单立即打开或关闭，勾选与单选立即翻转；菜单保持这个状态，直到你的程序发送的
`open`（或某条目的 `checked`）与上一次绘制的不同，那之后以后者为准。把事件镜像
到 `open` 和 `checked` 上，你就始终是掌控者。禁用行、子菜单行、标题和分隔线不发
送任何内容；禁用的触发器不会打开。在已关闭的 surface 或以 `listen = false` 打开
的 surface 上，任何东西都不会打开、翻转或发送。

**键盘：**自身没有。按键归你的程序所有：设置 `open` 显示菜单，用方向键移动
`active`（说出子菜单中某行的名字即可进入子菜单），回车时自己执行 `active` 行。

### 右键菜单：`actions.menu`

每个节点的 `actions.menu`（见
[动作与事件](/notes/tern/guides/views/#actions-and-events)）接受同样的条目，因此右键
菜单可以有图标、快捷键、勾选、单选组、分隔线、标题、禁用行、危险行和子菜单。纯
字符串仍像从前一样可用。Tern 会绘制菜单（它自己的原生菜单），并在末尾追加
Copy——当菜单有图标、快捷键或分隔线时，前面加一条分隔线；条目 `copy` 会把
Copy 放在那里，而 `{ id = "copy", hidden = true }` 则把它去掉（只有标签和计数的
小节标题没有值得复制的内容）。选择一行会发送 `action`，带上 `act`；勾选行和单
选行还带 `checked`（新状态）；行的 `detail` 在那里显示为其工具提示。

```lua
local file = tern.ui.text("deploy.log")
file.p.actions = { menu = {
	{ id = "open", label = "Open", icon = "file", keys = "enter" },
	{ id = "reveal", label = "Reveal in Finder", icon = "folder-open", keys = { "cmd", "alt", "R" } },
	"-",
	{ id = "trash", label = "Move to Trash", icon = "trash", danger = true },
} }
```

**样式：**

```html
<div class="sf sf-menu open" data-id="main.more">
	<button class="sf-menu-trigger sf-button" data-variant="default" data-size="md"
		aria-haspopup="menu" aria-expanded="true">
		<span class="sf-btn-ic" aria-hidden="true"><svg class="ico">…</svg></span>
		<span class="sf-btn-label">Release</span>
		<span class="sf-menu-caret" aria-hidden="true"><svg class="ico">…</svg></span>
	</button>
	<div class="sf-menu-pop marks" role="menu" data-variant="default" data-align="start">
		<div class="sf-menu-head" role="presentation">Deployment</div>
		<div class="sf-menu-item active" role="menuitem" data-act="logs">
			<span class="sf-menu-lead" aria-hidden="true"><svg class="ico">…</svg></span>
			<span class="sf-menu-text"><span class="sf-menu-label">Open logs</span>
				<span class="sf-menu-detail">…</span></span>
			<span class="sf-menu-keys" aria-hidden="true">⌘L</span>
		</div>
		<div class="sf-menu-item on" role="menuitemcheckbox" aria-checked="true" data-act="follow">
			<span class="sf-menu-lead" aria-hidden="true"><i class="sf-menu-check"><svg class="ico">…</svg></i></span>…
		</div>
		<div class="sf-menu-sep" role="separator"></div>
		<div class="sf-menu-item sub open" role="menuitem" aria-haspopup="menu" aria-expanded="true" data-act="export">
			…<span class="sf-menu-more" aria-hidden="true"><svg class="ico">…</svg></span>
			<div class="sf-menu-pop sf-menu-subpop" role="menu">…</div>
		</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 / 打开态 | `.sf-menu`, `.sf-menu.open` |
| 触发器 | `.sf-menu-trigger`（一个 `.sf-button`），尖角 `.sf-menu-caret` |
| 作为拆分按钮的菜单部分 | `.sf-buttons[data-variant='split'] > .sf-menu:last-child > .sf-menu-trigger` |
| 菜单 / 变体 | `.sf-menu-pop`, `.sf-menu-pop[data-variant='dense']`, `[data-align='end']` |
| 子菜单 | `.sf-menu-subpop`；其行 `.sf-menu-item.sub`，打开态 `.sf-menu-item.open` |
| 行 | `.sf-menu-item`；`.active`、`.on`（勾选态）、`.dis`、`.danger`、`.rich` |
| 行部件 | `.sf-menu-lead`（图标或标记：`.sf-menu-check`、`.sf-menu-dot`）、`.sf-menu-label`、`.sf-menu-detail`、`.sf-menu-keys`、`.sf-menu-more` |
| 分隔线 / 标题 | `.sf-menu-sep`、`.sf-menu-head` |

## `menubar`

一排菜单标题，每个标题在其下方打开一个命令菜单，就像 Mac 应用的菜单栏那样。当
全屏应用的命令多到一个工具栏放不下、而它们又自然成组（File、Edit、View、Go、
Help，或 Deploys、Services、Logs）时用它：标题保持短小可见，每个命令的快捷键在
其菜单中始终可见。若只有一组命令，一个 [`menu`](#menu) 按钮就够了。

菜单就是 [`menu`](#menu) 的弹出层：同样的行（图标、快捷键、勾选、单选组、子菜
单、分隔线、标题、富两行行、禁用行和危险行），同样的磨砂面板。

用指针时它的表现如同菜单栏：点击标题打开其菜单；当一个菜单打开时，悬停到另一个
标题会切换到那个菜单；点击已打开菜单的标题，或在打开的菜单外任何位置按下，会关
闭它；选择一行同样会关闭它。这一切都会立即显示，并以 `toggle` 事件报告给你。按
键归你的程序：在你的按键处理器里驱动 `open`（以及 `active`，高亮行）。

按 `variant` 分两种外观：

- `strip`（默认）：安静的文字条，带极细描边，高 30px、与其容器同宽，用于应用的
  头部行或 dock。打开的标题坐在柔和的灰色药丸上。在 dock 中，菜单向上打开。
- `pill`：悬浮的玻璃胶囊，高 40px、只与其标题等宽，由应用标志（`icon`，用强调
  色）领起。打开的标题以强调色着色。

**构建：**`tern.ui.node("menubar", { menus = { … } })`。没有专用构建器。

```lua
local ui = tern.ui

ui.node("menubar", {
	key = "bar",
	open = state.menu,
	active = state.row,
	menus = {
		{ id = "file", label = "File", items = {
			{ id = "new", label = "New window", keys = { "cmd", "N" } },
			{ id = "open", label = "Open…", keys = { "cmd", "O" } },
			"-",
			{ id = "close", label = "Close", keys = { "cmd", "W" } },
		} },
		{ id = "view", label = "View", items = {
			{ id = "zoom-in", label = "Zoom in", keys = { "cmd", "+" } },
			{ id = "zoom-out", label = "Zoom out", keys = { "cmd", "-" } },
			"-",
			{ id = "sidebar", label = "Sidebar", checked = state.sidebar },
		} },
		{ id = "help", label = "Help", items = { { id = "docs", label = "Documentation" } } },
	},
})

-- event(state, ev, cx)
if ev.id == "main.bar" then
	if ev.ev == "toggle" then
		state.menu = ev.open and ev.item or nil
	elseif ev.ev == "action" then
		state.menu = nil
		run(ev.item, ev.act, ev.checked)
	end
end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menubar.light.png" srcset="../figures/elements-lists-menubar.light.png 2x" alt="File、Edit、View、Go 和 Help 菜单标题的极细文字条；View 坐在灰色药丸上，其菜单悬挂在下方：Zoom in、Zoom out（高亮）和 Actual size 带各自快捷键，一条分隔线，然后是带强调色勾选标记的 Sidebar 和 Status bar">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menubar.dark.png" srcset="../figures/elements-lists-menubar.dark.png 2x" alt="File、Edit、View、Go 和 Help 菜单标题的极细文字条；View 坐在灰色药丸上，其菜单悬挂在下方：Zoom in、Zoom out（高亮）和 Actual size 带各自快捷键，一条分隔线，然后是带强调色勾选标记的 Sidebar 和 Status bar">
<figcaption>带 <code>open = "view"</code> 和 <code>active = "zoom-out"</code> 的 strip。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menubar-pill.light.png" srcset="../figures/elements-lists-menubar-pill.light.png 2x" alt="悬浮玻璃胶囊，由着色圆盘上的强调色闪电标志领起，带 Deploys、Services、Logs 和 Settings；Services 以强调色着色，其下方的菜单列出带图标的 All services、Degraded 和 Paused，一条分隔线，以及带按键 N 的 New service…">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menubar-pill.dark.png" srcset="../figures/elements-lists-menubar-pill.dark.png 2x" alt="悬浮玻璃胶囊，由着色圆盘上的强调色闪电标志领起，带 Deploys、Services、Logs 和 Settings；Services 以强调色着色，其下方的菜单列出带图标的 All services、Degraded 和 Paused，一条分隔线，以及带按键 N 的 New service…">
<figcaption><code>variant = "pill"</code> 带 <code>icon = "bolt"</code> 和 <code>open = "services"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menubar-closed.light.png" srcset="../figures/elements-lists-menubar-closed.light.png 2x" alt="两个关闭的菜单栏：带 File、Edit、View、Go 和 Help 的极细文字条，以及其下带闪电标志、Deploys、Services、Logs 和 Settings 的玻璃胶囊">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menubar-closed.dark.png" srcset="../figures/elements-lists-menubar-closed.dark.png 2x" alt="两个关闭的菜单栏：带 File、Edit、View、Go 和 Help 的极细文字条，以及其下带闪电标志、Deploys、Services、Logs 和 Settings 的玻璃胶囊">
<figcaption>两种外观的关闭态。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-menubar-dock.light.png" srcset="../figures/elements-lists-menubar-dock.light.png 2x" alt="底部 dock 中的文字条，File 打开；其菜单向上打开，盖在记录之上：New window、Open…（高亮）、分隔线和 Close，各带其快捷键">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-menubar-dock.dark.png" srcset="../figures/elements-lists-menubar-dock.dark.png 2x" alt="底部 dock 中的文字条，File 打开；其菜单向上打开，盖在记录之上：New window、Open…（高亮）、分隔线和 Close，各带其快捷键">
<figcaption>在 dock 中菜单向上打开。</figcaption>
</figure>

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `menus` | `{ {id: string, label?: string, items: { item }} }` | `{}` | 菜单，按顺序。`id` 在事件和 `open` 中命名菜单；没有 `id` 的条目被跳过。`label` 是其标题（默认：`id`）。`items` 是 [`menu`](#menu) 条目：条目对象、`"-"` 表示分隔线、`{header}` 表示小节标题 |
| `variant` | `"strip"` \| `"pill"` | `"strip"` | 外观（`data-variant`）；其他值按 `"strip"` 处理 |
| `icon` | `string` | 无 | 绘制在标题之前作为应用标志的图标名（`.sf-mb-mark`，装饰性）。`pill` 下：强调色绘制在以强调色着色的 30px 圆盘上；`strip` 下：以 `--t2` 裸绘。未知名称不绘制 |
| `open` | `string` | 无 | 显示为打开的菜单的 `id`。其变化优先于指针行为；保持不变时，指针的打开与关闭依然有效。没有菜单拥有的 `id`（或 `""`）不打开任何菜单 |
| `active` | `string` | 无 | 打开菜单中高亮行的 `id`（你的键盘光标）；沿途保持打开的子菜单 |

**子节点：**无（忽略）。

| 变体 | 外观 | 场合 |
| --- | --- | --- |
| `strip` | 30px 极细文字条，全宽，24px 标题；打开的标题坐在 `--l2` 药丸上 | 应用的头部行、dock（那里菜单向上打开） |
| `pill` | 40px 磨砂胶囊，与其标题等宽，30px 胶囊标题，强调色标志；打开的标题以强调色着色 | 悬浮在应用之上，在 `justify = "center"` 的 `row` 中居中 |

**事件：**

| 事件 | 载荷 | 时机 |
| --- | --- | --- |
| `toggle` | `{ev = "toggle", id, item = <menu id>, open = true}` | 点击关闭的标题打开其菜单；或菜单已打开时指针悬停到另一标题（一个事件：打开一个菜单会关闭另一个） |
| `toggle` | `{ev = "toggle", id, item = <menu id>, open = false}` | 点击打开菜单的标题、在打开菜单外按下，或选择一项会关闭它 |
| `action` | `{ev = "action", id, act = <row id>, item = <menu id>, checked?}` | 点击可用的行；`checked` 是勾选行（翻转）或单选行（`true`；其组内其他行关闭）的新状态。随后是菜单的 `toggle`，`open = false` |

禁用行、标题和分隔线不发送任何内容；带子菜单的行会打开子菜单。在已关闭或以
`listen = false` 打开的 surface 上，菜单条会绘制（包括菜单 `open` 命名的内容），
但指针不打开、不关闭、不选择，也不发送任何内容。

**键盘：**菜单条从不接收焦点。一个典型模型：一个键（F10，或如 macOS 的 ⌃F2）把
`open` 设为第一个菜单；←/→ 沿菜单移动 `open`；↑/↓ 在打开菜单的行中移动
`active`；回车执行 `active`（给自己发送命令并清空 `open`）；Escape 清空
`open`。把 `toggle` 镜像到 `open`，让指针与按键保持一致。

**样式：**

```html
<div class="sf sf-menubar open" data-id="main.bar" data-variant="strip" role="menubar">
	<span class="sf-mb-mark" aria-hidden="true"><svg class="ico">…</svg></span>
	<span class="sf-mb-menu sf-menu-anchor" data-menu="file">
		<span class="sf-mb-title" role="menuitem" aria-haspopup="menu" aria-expanded="false">File</span>
		<div class="sf-menu-pop" role="menu" data-variant="default" data-align="start">…</div>
	</span>
	<span class="sf-mb-menu sf-menu-anchor open" data-menu="view">
		<span class="sf-mb-title" role="menuitem" aria-haspopup="menu" aria-expanded="true">View</span>
		<div class="sf-menu-pop" role="menu" data-variant="default" data-align="start">…</div>
	</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-menubar`, `.sf-menubar[data-variant='pill']` |
| 有菜单打开 | `.sf-menubar.open` |
| 应用标志 | `.sf-mb-mark` |
| 一个标题及其菜单 | `.sf-mb-menu`, `.sf-mb-menu[data-menu='view']` |
| 打开的那一个 | `.sf-mb-menu.open` |
| 一个标题 | `.sf-mb-title`, `.sf-mb-title[aria-expanded='true']` |
| 一个菜单 | `.sf-mb-menu > .sf-menu-pop`（其行：见 [`menu`](#menu)） |

标题为 `400 13px` 无衬线（在 mono region 中也是），颜色 `--t1`；悬停加 `--l1`，
按下加 `--l2`。strip 的标题高 24px、6px 圆角，位于一个高 30px、8px 圆角并带
`--l2` 极细描边的条内；打开的标题坐在 `--l2` 上。pill 是 `--pop-filter` 玻璃，
带 `--l2` 描边和柔和阴影，其 30px 标题为胶囊形；打开的标题是强调色 12% 之上的
`--accent-ink`。每个菜单都会绘制，只有打开的那个显示（否则 `display: none`），位
于 strip 下方 7px（pill 下方 10px），带弹出层的入场动画：减弱动效下为原地淡入。
隐藏面板（`.sf-paused`）不播放它，也不播放过渡。

## `tabs`

极细线之上的一排标签页；活动标签以强调色加下划线。标签条不滚动：超出其宽度的标
签会被裁掉。给它 `overflow-x: auto` 的样式表可以让它横向滚动，之后 Tern 会把活
动标签保持在视野内，处于标签条的 `scroll-padding` 之内。活动标签归你：点击发送
`select`，只有你发送新的 `active` 时标签条才变化。

带下划线的标签条是页面的导航：在超过两个面板的应用中，在头部行和统计数字之下放
一条，每个视图一个标签（其名称，有必要时加一个暗色计数），其下只渲染活动视图，
占满宽度。在你的按键处理器里响应 `select` 以及 Tab/⇧Tab（或 `[`/`]`）来切换视
图，并写进按键图例（见[设计视图](/notes/tern/guides/design/#page-structure)）。

设置 `variant = "segmented"` 时，标签条变为分段控件：一个小井容纳作为分段的标签
页，活动的一个在卡片面上抬起。它按标签自适应大小，而非拉伸。它用于过滤或切换单
个视图显示的内容，放在视图的工具栏行（左边一句暗色说明，右边放控件）或卡片的头
部（其 [`end`](/notes/tern/elements/layout/#card)）；绝不做第二条导航条（见
[设计视图](/notes/tern/guides/design/#a-view-table-and-detail)）。

**构建：**`tern.ui.node("tabs", { items = { … }, active = "…" })`。没有专用构
建器。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ Tab }` | `{}` | 标签页，按顺序。每个有 `id` 和 `label`（spans）；可选 `icon` 和 `tone`，末尾的 `badge` 文字、`title` 工具提示、`aria` 标签，以及 × 按钮的 `close` 标签 |
| `active` | `string` | 无 | 活动标签的 `id`（`.on`、`aria-selected="true"`） |
| `variant` | `"underline"` \| `"segmented"` | `"underline"` | 外观。`"segmented"` 会加上 `seg` 类；其他值按 `"underline"` 处理 |

**子节点：**无（忽略）。

**事件：**点击标签发送 `{ev = "select", id = <tabs 节点 id>, item = <标签 id>}`。
`item` 是 `items` 中该标签的 `id`，不是节点 id。× 发送
`{ev = "action", id = <tabs 节点 id>, act = "close-tab", value = <标签 id>}`，且
不选中该标签。当该动作改变了可用的标签或控件时，更新 `items`。

**样式：**

```html
<div class="sf sf-tabs" data-id="main.tabs" role="tablist">
	<div class="sf-tab on" role="tab" aria-selected="true" data-tab="files">Files</div>
	<div class="sf-tab" role="tab" aria-selected="false" data-tab="commits">Commits</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-tabs` |
| 一个标签 | `.sf-tab`, `.sf-tab[data-tab='files']` |
| 活动标签 | `.sf-tab.on`, `.sf-tab[aria-selected='true']` |
| 分段标签条 | `.sf-tabs.seg` |

标签条使用 12px 的 `--sans`；非活动标签为 `--t3`，悬停加 `--l1`，活动下划线为
`--accent`，极细线为 `--l2`。减弱动效下，淡色至多在 150 ms 内淡入。

分段标签条高 28px，2px 内边距、9px 圆角，坐在 `--l1` 上并带 `--l1` 极细描边。每
个标签高 24px，`padding: 0 10px`，7px 圆角，`500 12.5px` 无衬线、颜色 `--t3`；活
动标签在 `--bg-4`（深色下为 `--bg-5`）上的 `--t1`，带柔和阴影和 `--l1` 描边。每
个标签都显示指向手型光标。

```lua
local ui = tern.ui

ui.node("tabs", {
	key = "tabs",
	active = state.tab,
	items = {
		{ id = "files", label = "Files" },
		{ id = "commits", label = { ui.span("Commits "), ui.span("12", "muted") } },
		{ id = "checks", label = "Checks" },
	},
})

-- event(state, ev, cx): render only the active view
-- if ev.ev == "select" and ev.id == "main.tabs" then state.tab = ev.item end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-tabs.light.png" srcset="../figures/elements-lists-tabs.light.png 2x" alt="Files 活动的标签条，以强调色加下划线，Commits 12 和 Checks 变暗，压在极细线之上">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-tabs.dark.png" srcset="../figures/elements-lists-tabs.dark.png 2x" alt="Files 活动的标签条，以强调色加下划线，Commits 12 和 Checks 变暗，压在极细线之上">
<figcaption>带 <code>active = "files"</code> 的标签条。</figcaption>
</figure>

视图工具栏行中的分段过滤器，位于其过滤的表格上方：

```lua
ui.node("col", { key = "jobs" }, {
	ui.node("row", { key = "bar", justify = "between", align = "center" }, {
		ui.text({ ui.span(#shown(state) .. " of " .. #state.jobs .. " jobs", "muted") }),
		ui.node("tabs", {
			key = "filter",
			variant = "segmented",
			active = state.filter,
			items = {
				{ id = "all", label = "All" },
				{ id = "failed", label = "Failed" },
				{ id = "running", label = "Running" },
			},
		}),
	}),
	jobs_table(state),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-tabs-segmented.light.png" srcset="../figures/elements-lists-tabs-segmented.light.png 2x" alt="工具栏行，左侧为暗色文字 2 of 14 jobs，右侧为分段控件（灰色井内的 All、Failed 和 Running，Failed 在白色分段上抬起），其下是两行失败任务构成的表格，带红点和等宽时间">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-tabs-segmented.dark.png" srcset="../figures/elements-lists-tabs-segmented.dark.png 2x" alt="工具栏行，左侧为暗色文字 2 of 14 jobs，右侧为分段控件（灰色井内的 All、Failed 和 Running，Failed 在白色分段上抬起），其下是两行失败任务构成的表格，带红点和等宽时间">
<figcaption>工具栏行中 <code>variant = "segmented"</code> 且 <code>active = "failed"</code>，位于其过滤的表格上方。</figcaption>
</figure>

## `nav`

导航栏：应用的各个分区，活动的一个有标记，含子页面的条目会打开它们的菜单。当一
个分区是一组（Deploys → Production、Previews、History）而非单个视图时用它；平
铺的一排视图是 [`tabs`](#tabs)。

两种外观：

- `variant = "pills"`（默认）：条目坐在小井里，活动的一个在卡片面上抬起，与分段
  标签页一样。含子项的条目显示尖角，并在其下打开一个紧凑菜单
  ([`menu`](#menu) 类型的行：图标、标签、右侧的暗色详情）。它按条目自适应大
  小；放在工具栏行或页面头部。
- `variant = "links"`：极细线上的文字链接，活动链接以强调色加下划线，该下划线会
  滑动到下一个活动链接。含子项的条目打开一个两栏的富条目面板：图标方块、标题和
  一行描述。它占满其容器宽度；作为头部行下的页面导航使用。

活动条目归你：点击没有子项的条目或某个子项，会立即标记它并发送 `select`；你在
`active` 中回应它。点击含子项的条目会在本地打开（或再次关闭）其菜单，不发送任何
内容。当 `active` 是某个子项的 id 时，其父条目显示为活动，且该子项在打开的菜单中
被标记。

当程序把 `active` 或 `open` 改为与上次发送的不同的值时，该值优先于用户本地的选
择或开合；再次发送相同的值则保留用户的选择。在以 `listen = false` 打开（或已关
闭）的 surface 上，nav 会绘制，但点击既不翻转也不发送。

**构建：**`tern.ui.node("nav", { items = { … }, active = "…" })`。没有专用构建
器。

```lua
local ui = tern.ui

ui.node("nav", {
	key = "nav",
	variant = "links",
	active = state.page,
	open = state.menu, -- the item whose panel shows, driven by your keys
	items = {
		{ id = "overview", label = "Overview" },
		{ id = "deploys", label = "Deploys", items = {
			{ id = "production", label = "Production", detail = "Live releases, by region", icon = "rocket" },
			{ id = "history", label = "History", detail = "Every release, rollbacks", icon = "history" },
			{ id = "previews", label = "Previews", detail = "One per open pull request", icon = "eye" },
			{ id = "hooks", label = "Hooks", detail = "Run checks before a promote", icon = "bolt" },
		} },
		{ id = "usage", label = "Usage" },
		{ id = "issues", label = "Issues", count = 3 },
	},
})

-- event(state, ev, cx)
-- if ev.ev == "select" and ev.id == "main.nav" then state.page = ev.item end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-nav.light.png" srcset="../figures/elements-lists-nav.light.png 2x" alt="灰色井中的药丸：Overview、带尖角的 Deploys 在白色面上抬起、Usage，以及带计数 3 的 Issues；Deploys 下方的紧凑菜单列出 Production（有标记）、带暗色 12 的 Previews 和 History，各带图标">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-nav.dark.png" srcset="../figures/elements-lists-nav.dark.png 2x" alt="灰色井中的药丸：Overview、带尖角的 Deploys 在白色面上抬起、Usage，以及带计数 3 的 Issues；Deploys 下方的紧凑菜单列出 Production（有标记）、带暗色 12 的 Previews 和 History，各带图标">
<figcaption>默认的 <code>pills</code>，<code>open</code> 在 Deploys 上，活动的子项有标记。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-nav-links.light.png" srcset="../figures/elements-lists-nav-links.light.png 2x" alt="极细线上的文字链接 Overview、Deploys、Usage、Issues 3 和 Settings，Deploys 以强调色加下划线，尖角翻转向上；下方是一个四条目的两栏面板，每个条目是图标方块、标题和暗色描述：Production、History、Previews 和 Hooks">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-nav-links.dark.png" srcset="../figures/elements-lists-nav-links.dark.png 2x" alt="极细线上的文字链接 Overview、Deploys、Usage、Issues 3 和 Settings，Deploys 以强调色加下划线，尖角翻转向上；下方是一个四条目的两栏面板，每个条目是图标方块、标题和暗色描述：Production、History、Previews 和 Hooks">
<figcaption><code>variant = "links"</code>，其富条目面板打开。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-nav-closed.light.png" srcset="../figures/elements-lists-nav-closed.light.png 2x" alt="两个关闭的 nav：pills 中 Usage 抬起、Issues 计数 128；links 带图标，Issues 活动且带强调色计数和下划线">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-nav-closed.dark.png" srcset="../figures/elements-lists-nav-closed.dark.png 2x" alt="两个关闭的 nav：pills 中 Usage 抬起、Issues 计数 128；links 带图标，Issues 活动且带强调色计数和下划线">
<figcaption>两种外观的关闭态，带图标和计数。</figcaption>
</figure>

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ {id: string, label?: string, icon?: string, count?: string \| number, items?: { {id: string, label?: string, detail?: string \| number, icon?: string} }} }` | `{}` | 条目，按顺序。没有 `id` 的条目被跳过；`label` 默认为 `id`。`icon` 是 Tern 图标名（同 [`icon`](/notes/tern/elements/data/#icon) 类型）。`count` 显示为标签后的小型等宽数字药丸（活动条目上以强调色着色）。`items` 非空的条目有子项：它显示尖角并打开菜单，而不是被选中。子项的 `detail` 在 `pills` 菜单中是右对齐的暗色注记，在 `links` 面板中是描述行；子项的 `icon` 领起菜单行，或填入面板条目的方块 |
| `active` | `string` | 无 | 活动条目或子项的 `id`。子项的 id 也会把其父条目标记为活动 |
| `open` | `string` | 无 | 其菜单或面板显示的条目（含子项）的 `id`。其他值不显示 |
| `variant` | `"pills"` \| `"links"` | `"pills"` | 外观；其他值按 `"pills"` 处理 |

**子节点：**无（忽略）。

| 变体 | 外观 | 子项打开方式 |
| --- | --- | --- |
| `pills` | 井中的药丸，活动的抬起 | 条目下方的紧凑菜单（`menu` 类型的行） |
| `links` | 极细线上的文字链接，活动的一条滑动的强调色下划线 | 两栏条目面板：图标方块、标题、描述 |

**事件：**

| 事件 | 载荷 | 时机 |
| --- | --- | --- |
| `select` | `{ev = "select", id = <nav 节点 id>, item = <条目或子项 id>}` | 点击没有子项的条目或某个子项。surface 不监听时不发送 |

打开或关闭菜单不发送任何内容；若你驱动 `open`，自己保存状态并发送它。

**键盘：**节点从不接收焦点。在你的按键处理器中驱动 nav：用 ←/→（或
Tab/⇧Tab）移动 `active`，用 ↓ 或回车通过发送 `open = <item id>` 打开活动条目的
菜单，用 ↑/↓ 在其子项中移动 `active`，用 Escape 通过发送 `open = nil` 关闭。写
进你的按键图例。

**样式：**

```html
<div class="sf sf-nav" data-id="main.nav" data-variant="links">
	<div class="sf-nav-bar inked" role="menubar">
		<div class="sf-nav-item" role="menuitem" data-item="overview"><span class="sf-nav-label">Overview</span></div>
		<div class="sf-nav-item on open" role="menuitem" data-item="deploys" aria-current="page" aria-haspopup="menu" aria-expanded="true">
			<span class="sf-nav-label">Deploys</span><span class="sf-nav-chev">…</span>
		</div>
		<div class="sf-nav-item" role="menuitem" data-item="issues">
			<span class="sf-nav-label">Issues</span><span class="sf-nav-count">3</span>
		</div>
		<span class="sf-nav-ink" aria-hidden="true"></span>
	</div>
	<div class="sf-nav-pop" role="menu" aria-label="Deploys" data-for="deploys">
		<div class="sf-nav-entry" role="menuitem" data-sub="production">
			<span class="sf-nav-tile">…</span>
			<span class="sf-nav-text"><span class="sf-nav-title">Production</span><span class="sf-nav-detail">Live releases, by region</span></span>
		</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-nav`, `.sf-nav[data-variant='pills' \| 'links']` |
| 导航条 | `.sf-nav-bar`（`role=menubar`） |
| 一个条目 | `.sf-nav-item`, `.sf-nav-item[data-item='deploys']` |
| 活动条目 | `.sf-nav-item.on`, `.sf-nav-item[aria-current='page']` |
| 菜单打开的条目 | `.sf-nav-item.open`, `[aria-expanded='true']` |
| 条目部件 | `.sf-nav-ico`, `.sf-nav-label`, `.sf-nav-count`, `.sf-nav-chev` |
| 下划线（`links`） | `.sf-nav-ink`（由 bar 上的 `--ink-x` / `--ink-w` 定位） |
| pills 菜单 | `.sf-nav-item .sf-menu-pop`（`menu` 类型的类名） |
| links 面板 | `.sf-nav-pop`，其条目 `.sf-nav-entry[data-sub]`、`.sf-nav-entry.on`、`.sf-nav-tile`、`.sf-nav-title`、`.sf-nav-detail` |
| 有菜单打开 | `.sf-nav.has-pop` |

条目使用 `500 13px` 的 `--sans`，非活动为 `--t3`，悬停与活动为 `--t1`。
pills：高 26px，坐在内边距 3px、`--l1` 底色、11px 圆角的井里；活动药丸在
`--bg-4`（深色下为 `--bg-5`）上，带柔和阴影。links：高 36px，压在 `--l2` 极细线
上；2px 的 `--accent` 下划线在 0.28 秒内滑入。计数为等宽数字的 10.5px 药丸，坐
在 `--fill-2` 上，活动时以强调色着色。面板是带 `--r-card` 圆角的 `--pop-filter`
玻璃卡片，条目宽 236px、分两栏，配 32px 图标方块，悬停时变为强调色。隐藏面板
(`.sf-paused`) 不播放任何动效。

## `breadcrumb`

从根到用户所在位置的路径：一个组织、一个项目、一个环境；一个文件夹路径。除最后
一节外，每一节面包屑都把用户带回那一步。当视图位于层级深处时，放在页面头部行；
在兄弟视图之间切换则用 [`tabs`](#tabs) 或 [`nav`](#nav)。

两种外观：

- `variant = "chevron"`（默认）：无衬线面包屑，可带前置图标，节与节之间是尖角。
  悬停的面包屑坐在柔和药丸上；最后一节即当前位置，以全墨色绘制。
- `variant = "path"`：Tern 面板标题风格的路径，暗色的父级之间是 `/`，末级加粗。
  不绘制图标。当各步骤是文件路径、键路径或 URL 时使用。

有 `max` 时，超过 `max` 节的路径保留第一节和最后 `max - 1` 节（`max` 为 `1` 时
只保留最后一节），把中间折叠成一个"…"块。点击该块会打开折叠面包屑的菜单
([`menu`](#menu) 类型的弹出层：它们的图标和标签；`path` 外观下为 dense 行）；选
中一项会为其发送 `select`，如同点击了显示中的面包屑一样，并关闭菜单。

最后一节是当前位置：它带 `aria-current="page"`，点击它不发送任何内容。点击其他
任何一节都会发送带其 `id` 的 `select`；你进行导航并发送新路径。带 `href` 的面包
屑在 ⌘ 点击时打开该链接，与通用
[`href`](/notes/tern/elements/#props-every-node-takes) 相同（普通点击仍然选中）。对某节来说
过长的标签（面包屑上限 220px，行变窄时收缩，当前一节最后收缩）会失去中间部分，
如 `observabi…ay-ingest`，两端保留；完整标签是其工具提示。

菜单在本地打开和关闭：点击"…"、在外部按下，或选择一项。当程序把 `open` 改为与
上次发送不同的值时，该值优先于用户的；再次发送相同的值则保留用户的选择。在以
`listen = false` 打开（或已关闭）的 surface 上，breadcrumb 会绘制，但该块不打开
菜单，也不发送任何内容。

**构建：**`tern.ui.node("breadcrumb", { items = { … } })`。没有专用构建器。

```lua
local ui = tern.ui

ui.node("breadcrumb", {
	key = "where",
	max = 4,
	items = {
		{ id = "acme", label = "acme", icon = "folder" },
		{ id = "infra", label = "infra", icon = "folder" },
		{ id = "k8s", label = "k8s", icon = "folder" },
		{ id = "clusters", label = "clusters" },
		{ id = "prod-eu", label = "prod-eu", href = "https://console.acme.dev/clusters/prod-eu" },
	},
})

-- event(state, ev, cx)
-- if ev.ev == "select" and ev.id == "main.where" then go_to(state, ev.item) end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-breadcrumb.light.png" srcset="../figures/elements-lists-breadcrumb.light.png 2x" alt="三条路径。文件夹图标，然后 acme › infra › clusters › prod-eu，clusters 坐在柔和灰药丸上，prod-eu 全墨色；主页图标带 Home，文档图标带 Guides，然后 Deploying with Tern；以及等宽路径 acme / infra / clusters / prod-eu，暗色父级和加粗末级">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-breadcrumb.dark.png" srcset="../figures/elements-lists-breadcrumb.dark.png 2x" alt="三条路径。文件夹图标，然后 acme › infra › clusters › prod-eu，clusters 坐在柔和灰药丸上，prod-eu 全墨色；主页图标带 Home，文档图标带 Guides，然后 Deploying with Tern；以及等宽路径 acme / infra / clusters / prod-eu，暗色父级和加粗末级">
<figcaption>默认的 <code>chevron</code> 外观（<code>active</code> 在 clusters 上会绘制其药丸），以及 <code>variant = "path"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-breadcrumb-collapsed.light.png" srcset="../figures/elements-lists-breadcrumb-collapsed.light.png 2x" alt="路径 work / … / src；其下是 acme › … › clusters › prod-eu，… 块已着色，下方一个菜单列出带文件夹图标的 infra（高亮）和 k8s">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-breadcrumb-collapsed.dark.png" srcset="../figures/elements-lists-breadcrumb-collapsed.dark.png 2x" alt="路径 work / … / src；其下是 acme › … › clusters › prod-eu，… 块已着色，下方一个菜单列出带文件夹图标的 infra（高亮）和 k8s">
<figcaption>被 <code>max = 2</code> 折叠的 <code>path</code>，以及 <code>max = 3</code> 且折叠菜单 <code>open</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-breadcrumb-long.light.png" srcset="../figures/elements-lists-breadcrumb-long.light.png 2x" alt="窄栏中的两条路径，过长的标签以省略号从中间截断，每个名称的首尾都保留">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-breadcrumb-long.dark.png" srcset="../figures/elements-lists-breadcrumb-long.dark.png 2x" alt="窄栏中的两条路径，过长的标签以省略号从中间截断，每个名称的首尾都保留">
<figcaption>过长标签失去中间部分；完整标签是面包屑的工具提示。</figcaption>
</figure>

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ {id: string \| number, label?: string, icon?: string, href?: string} }` | `{}` | 路径，根在前；最后一个条目是当前位置。没有 `id` 的条目被跳过；`label` 默认为 `id`。`icon` 是 Tern 图标名（同 [`icon`](/notes/tern/elements/data/#icon) 类型），在 `chevron` 外观和折叠菜单中绘制在标签之前。`href` 是 URL 或路径，⌘ 点击面包屑时打开 |
| `variant` | `"chevron"` \| `"path"` | `"chevron"` | 外观；其他值按 `"chevron"` 处理 |
| `max` | `number` | 无 | 最多显示的面包屑节数。更长的路径保留第一节和最后 `max - 1` 节（`1` 时只保留最后一节），其余折叠进"…"菜单。未设置、`0` 或非数字：从不折叠 |
| `open` | `boolean` | `false` | 折叠菜单是否显示（仅在折叠面包屑存在时）。其变化时优先于用户的打开或关闭 |
| `active` | `string` | 无 | 键盘光标所在面包屑的 `id`：显示中的面包屑绘制其悬停药丸，折叠的则是菜单中的高亮行。绝不会是最后一节 |

**子节点：**无（忽略）。

| 变体 | 外观 |
| --- | --- |
| `chevron` | 无衬线 13px 面包屑，高 24px，可选 14px 图标，`›` 尖角；悬停时柔和药丸；当前一节全墨色、字重 500 |
| `path` | Geist 12.5px，父级之间是 `--t3` 的 `/`，末级为字重 550 的 `--t1`；无图标；悬停药丸更淡 |

**事件：**

| 事件 | 载荷 | 时机 |
| --- | --- | --- |
| `select` | `{ev = "select", id = <breadcrumb 节点 id>, item = <面包屑 id>}` | 点击最后一节以外的面包屑，或菜单中某个折叠的面包屑。带 `href` 的面包屑的 ⌘ 点击不发送（那会打开链接），surface 不监听时也不发送 |

打开或关闭菜单不发送任何内容；若你驱动 `open`，自己保存状态。

**键盘：**节点从不接收焦点。在你的按键处理器中驱动 breadcrumb：用 ←/→ 沿面包
屑移动 `active`（一旦你发送 `open = true`，它会在菜单内高亮折叠的面包屑），回车
时如同 `select` 那样导航到 `active`；用 Escape 通过发送 `open = false` 关闭菜
单。写进你的按键图例。

**样式：**

```html
<div class="sf sf-breadcrumb" data-id="main.where" data-variant="chevron" role="navigation" aria-label="Breadcrumb">
	<ol class="bc-list">
		<li class="bc-it">
			<button class="bc-crumb" data-item="acme"><span class="bc-ic" aria-hidden="true">…</span><span class="bc-lbl">acme</span></button>
		</li>
		<li class="bc-it bc-fold open sf-menu-anchor">
			<span class="bc-sep" aria-hidden="true">…</span>
			<button class="bc-more" aria-haspopup="menu" aria-expanded="true" aria-label="2 more crumbs">…</button>
			<div class="sf-menu-pop" role="menu" data-variant="default">…</div>
		</li>
		<li class="bc-it">
			<span class="bc-sep" aria-hidden="true">…</span>
			<button class="bc-crumb cur" data-item="prod-eu" aria-current="page"><span class="bc-lbl">prod-eu</span></button>
		</li>
	</ol>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-breadcrumb`, `.sf-breadcrumb[data-variant='chevron' \| 'path']` |
| 列表 | `.bc-list`，其步骤 `.bc-it` |
| 一节面包屑 | `.bc-crumb`, `.bc-crumb[data-item='infra']`；带链接的：`.bc-crumb[data-href]` |
| 当前面包屑 | `.bc-crumb.cur`, `[aria-current='page']` |
| 键盘光标 | `.bc-crumb.active` |
| 面包屑部件 | `.bc-ic`, `.bc-lbl` |
| 分隔符 | `.bc-sep` |
| 折叠 | `.bc-fold`（菜单显示时带 `.open`），其块 `.bc-more`（`[aria-expanded='true']`） |
| 折叠的菜单 | `.bc-fold .sf-menu-pop`（`menu` 类型的类名） |

面包屑为 `--t3`，当前一节为 `--t1`；分隔符为 `--t4`。悬停药丸与光标为 `--l2`
(`path` 下为 `--l1`)，`--r-chip` 圆角，按下缩放 0.97。"…"块为 28×22，坐在
`--l1` 上，悬停或打开时为 `--l2`。标签上限 220px。减弱动效下关闭按压缩放；隐藏
面板 (`.sf-paused`) 中过渡也关闭。

## `pager`

放在分页表格或列表下方的控件。你发送页码和计数；Tern 绘制三种外观之一，并在用
户翻页时告诉你。凡是视图展示更大整体的一个切片时都用它：`range`（默认）是紧凑
的表格页脚，`pages` 让人跳转到某一页，`more` 收住一个随用户要求而增长的列表（日
志、feed、提交）。

- **`range`**：等宽数字的 "12–24 of 312"，计数加粗、文字变暗，然后是连成一体的
  28px 胶囊里的 ‹ ›。全宽布局（`col` 或 region 的 `main`）时，箭头位于右缘；在
  `row` 中则与其内容等宽。每个箭头到达边界即禁用。
- **`pages`**：‹ 1 2 3 4 5 … 26 ›，当前页是带强调色的药丸。超过七页时，条带总是
  七个槽位：第一页和最后一页、当前页及其邻页，以及每个被略去的连续段用一个
  "…"（`1 2 3 4 5 … 26`、`1 … 12 13 14 … 26`、`1 … 22 23 24 25 26`），且每个槽
  位都与最宽的页码等宽，因此翻页时箭头从不动。数千页时条带会变宽（四位数约
  440px）；此时优先用 `range`。
- **`more`**：极细线（如同表格行线）下安静的一行居中内容，一个强调色的 "Show 50
  more" 药丸和暗色的 "· 262 left"。把它直接放在它所收住的列表或表格之后。这里
  `page` 统计已加载的页数：`size = 50`、`total = 312` 的第 1 页意味着已显示 50
  条、还剩 262 条。最后一页时它只提供剩下的（"Show 12 more"）；一旦没有剩余，该
  行显示 "All 312 shown" 并不再发送任何内容。

**计数。**页数为 `pages`，否则为 `total` 除以 `size`（向上取整）。`range` 需要
`total` 和 `size` 来显示条目范围；只有 `pages` 时显示 "Page 3 of 26"。没有任何
计数时，`range` 和 `pages` 只有一页且两个箭头都关闭；`more` 会一直提供更多
("Show 100 more"，没有 `size` 时为 "Show more")，直到你把它移除。数字按千位分
组（`1,048,576`）。

**钳制。**`page` 从 1 开始，并被钳制进页数范围：`0` 按 1 读，超出末尾的页按最后
一页读。Tern 发送的 `change` 事件始终在范围内。

**翻页先在本地发生。**点击箭头或页码药丸会立即显示那一页，并以该页为 `value` 发
送 `change`；你的程序加载那一页并用 `page` 回应。在你的 `page` 变化之前，用户的
页保持绘制（其他属性变化，如 `loading`，不影响它）；当你的 `page` 变化时，你的
优先。more 行自己不移动任何内容：它发送 `act = "more"` 的 `action`，由你的程序
加载下一页并发送 `page + 1`。

**加载中。**`loading = true` 显示一个转动的圆环：位于范围之后、当前页码的位置
（其药丸保持宽度），或 more 行尖角的位置，后者的文字随之变为 "Loading…"，且在
`loading` 撤销前不发送任何内容。加载期间箭头和页码药丸仍然可用。

在已关闭或以 `listen = false` 打开的 surface 上，pager 会绘制但不翻页，也不发送
任何内容。

**构建：**`tern.ui.node("pager", { page = …, total = …, size = … })`。没有专用
构建器。

```lua
local ui = tern.ui
local SIZE = 25

-- view
return {
	main = ui.col({
		deploys_table(state.rows),
		ui.node("pager", {
			key = "pager",
			page = state.page,
			total = state.total,
			size = SIZE,
			label = "deployments",
			loading = state.loading,
		}),
	}),
}

-- event(state, ev, cx)
-- if ev.ev == "change" and ev.id == "main.pager" then
--   state.page = ev.value; state.loading = true; fetch(state.page, SIZE)
-- end
```

不断增长的 feed，由 more 行收住：

```lua
ui.node("col", { key = "log" }, {
	commit_list(state.commits),
	ui.node("pager", {
		key = "more",
		variant = "more",
		page = state.loaded,
		total = state.total,
		size = 50,
		label = "commits",
		loading = state.loading,
	}),
})

-- if ev.ev == "action" and ev.act == "more" then
--   state.loading = true; fetch_page(state.loaded + 1)
-- end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-pager.light.png" srcset="../figures/elements-lists-pager.light.png 2x" alt="三个 pager：左侧等宽数字的 13–24 of 312 rows，右侧连成一体的上一页/下一页胶囊；裸箭头之间的编号页码 1 2 3 4 5 … 26，第 3 页在强调色药丸中；以及一个三行 deployments 表格，由居中的强调色 Show 50 more 药丸收住，旁边暗色的 262 left">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-pager.dark.png" srcset="../figures/elements-lists-pager.dark.png 2x" alt="三个 pager：左侧等宽数字的 13–24 of 312 rows，右侧连成一体的上一页/下一页胶囊；裸箭头之间的编号页码 1 2 3 4 5 … 26，第 3 页在强调色药丸中；以及一个三行 deployments 表格，由居中的强调色 Show 50 more 药丸收住，旁边暗色的 262 left">
<figcaption>三种外观：`range`（默认）、`pages`，以及收住表格的 `more`。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-pager-range.light.png" srcset="../figures/elements-lists-pager-range.light.png 2x" alt="第一页上的 range pager，上一页箭头变暗；中间一页；最后一页 301–312 of 312，下一页箭头变暗；单页 1–3 of 3 deployments，两个箭头都变暗；巨大的 449,951–450,000 of 1,048,576；仅凭页数的 Page 3 of 26；加载中的 pager，范围之后是圆环；以及空的 0 of 0 rows">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-pager-range.dark.png" srcset="../figures/elements-lists-pager-range.dark.png 2x" alt="第一页上的 range pager，上一页箭头变暗；中间一页；最后一页 301–312 of 312，下一页箭头变暗；单页 1–3 of 3 deployments，两个箭头都变暗；巨大的 449,951–450,000 of 1,048,576；仅凭页数的 Page 3 of 26；加载中的 pager，范围之后是圆环；以及空的 0 of 0 rows">
<figcaption>`range` 在边界处，带极小和极大的总数、只有页数、`loading` 以及无内容可显示。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-pager-pages.light.png" srcset="../figures/elements-lists-pager-pages.light.png 2x" alt="26 页的编号 pager，位于第 1、3、13 和 26 页，各长七个槽位，略去的页之间有省略段，当前页在强调色药丸中；三页中第 2 页为当前；单页两个箭头都变暗；超过一百万条目的条带，1 … 262 263 264 … 525；以及加载中的条带，其当前药丸中是转动的圆环">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-pager-pages.dark.png" srcset="../figures/elements-lists-pager-pages.dark.png 2x" alt="26 页的编号 pager，位于第 1、3、13 和 26 页，各长七个槽位，略去的页之间有省略段，当前页在强调色药丸中；三页中第 2 页为当前；单页两个箭头都变暗；超过一百万条目的条带，1 … 262 263 264 … 525；以及加载中的条带，其当前药丸中是转动的圆环">
<figcaption>`pages`：七槽窗口在第一页、靠前页、中间页和最后一页，页数少与多，以及 `loading`。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-pager-more.light.png" srcset="../figures/elements-lists-pager-more.light.png 2x" alt="由 Show 50 more 和 262 left 收住的 deployments 表格；加载中的行，圆环和 Loading… 旁是 212 left；最后一页 Show 12 more commits 和 12 left；结尾灰色显示 All 312 commits shown；Show more 和 3 pages left；不带计数的 Show 100 more events；以及巨大的 Show 50 more 和 598,576 left">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-pager-more.dark.png" srcset="../figures/elements-lists-pager-more.dark.png 2x" alt="由 Show 50 more 和 262 left 收住的 deployments 表格；加载中的行，圆环和 Loading… 旁是 212 left；最后一页 Show 12 more commits 和 12 left；结尾灰色显示 All 312 commits shown；Show more 和 3 pages left；不带计数的 Show 100 more events；以及巨大的 Show 50 more 和 598,576 left">
<figcaption>`more` 收住表格、加载中、最后一页、完成，以及计数不全或没有计数。</figcaption>
</figure>

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"range"` \| `"pages"` \| `"more"` | `"range"` | 外观（见下）。未知值按 `"range"` 处理 |
| `page` | `number` | `1` | 当前页，从 1 开始，钳制进页数范围。对 `more` 而言是已加载的页数。其变化优先于用户本地的页 |
| `pages` | `number` | 取自 `total` / `size` | 页数。优先于 `total` / `size` 计数；`0` 或缺省时回退到它们 |
| `total` | `number` | 无 | 条目总数：`range` 显示 "12–24 of 312"，`more` 统计剩余 |
| `size` | `number` | 无 | 每页条数。没有它时，`range` 把 `total` 均摊到 `pages` 上 |
| `loading` | `boolean` | `false` | 转动的圆环（范围之后、当前药丸中、more 行内）和 `aria-busy`；more 行不发送任何内容 |
| `label` | `string` | 无 | 条目的名称（复数），放在计数之后："of 312 rows"、"Show 50 more commits"、"All 312 commits shown" |

[通用属性](/notes/tern/elements/#props-every-node-takes)适用（`key`、`aria`、`title`、
`grow`、`min` 等）。没有 `aria` 时，`range` 或 `pages` 的 pager 是名为
"Pagination" 的 `navigation` 地标。

**子节点：**无（忽略）。

**变体：**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `range` | "12–24 of 312"（等宽数字）和连成一体的 ‹ › 胶囊 | 表格或列表的页脚；默认 |
| `pages` | ‹ 1 2 [3] 4 5 … 26 ›，当前页是强调色药丸，稳定的七槽窗口 | 需要跳转到某页时（搜索结果、文档索引） |
| `more` | "Show 50 more · 262 left"，居中且安静；结尾为 "All 312 shown" | 按需增长的列表（日志、feed、历史） |

**事件：**

| 事件 | 载荷 | 时机 |
| --- | --- | --- |
| `change` | `{ev = "change", id, value = <page>}`：该页，从 1 开始，在范围内 | 点击箭头或页码药丸（`range`、`pages`）；页面立即绘制 |
| `action` | `{ev = "action", id, act = "more"}` | more 行在非 `loading` 且未完成时被点击（`more`） |

**键盘：**pager 从不接收焦点：按键归你的程序。通过自己修改 `page` 来用键盘翻页
(←/→ 或 PgUp/PgDn 翻上一页/下一页，Home/End 到第一页/最后一页），并在页面到达
期间显示 `loading`。

**可访问性：**箭头是名为 "Previous page" 和 "Next page" 的 `role=button`（边界
处带 `aria-disabled`）；页码药丸名为 "Page N"，当前页带 `aria-current="page"`；
省略段被隐藏。more 行是 `role=button`，其文字即其名称。

**样式：**

| 目标 | 选择器 |
| --- | --- |
| 任意 pager | `.sf-pager`, `.sf-pager[data-variant=range\|pages\|more]` |
| 箭头，及边界处 | `.sf-pager-step.prev`, `.sf-pager-step.next`, `.sf-pager-step.off` |
| 范围文字 | `.sf-pager-range`（`.pre`、`.cur`、`.of`） |
| 相连的箭头 | `.sf-pager-steps`, `.sf-pager-sep` |
| 页码药丸 | `.sf-pager-list`, `.sf-pager-pg`, `.sf-pager-pg.on`, `.sf-pager-pg.gap`, `.sf-pager-pg.busy` |
| more 行 | `.sf-pager-more`（`.busy`）、`.sf-pager-ic`、`.sf-pager-left`、`.sf-pager-done` |

文字用 `--sans`，数字也是，带等宽数字，在任何 region 中皆然。箭头和药丸为
28px，`--r-ctl` 圆角；悬停加 `--l1`，按下立即缩小然后回落。当前药丸是 13%
`--accent` 淡色之上带 24% 描边的 `--accent-ink`；禁用箭头为 `--t4`。more 药丸为
`--accent-ink`，悬停时以 10% `--accent` 着色。减弱动效下，淡色至多在 150 ms 内
淡入。

## `picker`

数据优先的模态面板：你发送目录和要显示的内容，Tern 绘制一个玻璃面板，带有搜索
头部、可选的作用域列、标签行、事实列、虚拟化行、预览窗格和操作栏。它是为 omp
(编码代理的模型选择器、会话选择器和设置）构建的，由 `omp-pickers.css` 提供样
式，后者对每个 surface 都加载，因此在插件 block 中外观一致。

**从插件中使用。**它在 block 中工作，直接放在 `layer` region 里：节点就是面板本
身，覆盖整个 block（`position: absolute; inset: 0`），位于暗化、模糊的背景之
上。在 `main` 或 lens 中，它覆盖其容器，通常不是你想要的。它不绘制真实的文本
框：搜索行以绘制的插入符显示你的 `query`，因此输入、方向键、回车和 Escape 必须
在你 block 的 `key` 处理器中处理，由它更新 `query`、`selected` 等。指针输入以事
件到达（见下）。它是个重量级组件；自己布局中的普通可选列表用 [`list`](#list)。

### 布局与行为

- **尺寸。**`size = "lg"`（默认）是顶部居中的面板，最大 1120×760px，距顶部
  28px。`"md"` 是调色板大小的面板，最大宽 680px、高 540px，距顶部 72px，高度只
  随行需要而定（当 `query` 让行变少时它保持高度）。`"screen"` 铺满 surface，无
  背景、无圆角、无阴影。
- **从输入框升起。**带 `anchor = "composer"` 的 `md` 面板（`.at-composer`）是一
  个上浮面板：宽为输入框宽度的三分之二（至少 520px），左边缘对齐你的输入框（即
  `composerPart = "composer"` 的节点），底边在输入框顶部之上 8px，高度至多
  380px（不超过其上方空间的净高）。当其行需要的高度超过该空间且下方还有空间（输
  入框位于刚打开会话的高处）时，它改为从输入框底部向下落（`.drop`）。没有绘制输
  入框时，以及在手机上（内联作用域栏除外，见下），它表现得与没有 `anchor` 一
  样。
- **在插入点旁。**设置 `anchor = { caret = "<editor id>" }` 时，面板改为坐在该编
  辑器插入点所在行旁，如同补全列表：左边缘在插入点左侧 16px，能放下时其顶部在行
  下方 4px，否则其底部在行上方 4px。没有绘制插入点时，它如上所述从输入框升起。
- **方块。**`layout = "tiles"` 把条目从左到右绘制成方块，面板宽度只与方块等宽
  (`.pk-tiles`、`.pk-cell`）：每个方块是它的 `icon`（`data-icon` 中记录绘制图标
  的名字，`git-branch` 记为 `branch`）和 `label`，其余事实小号且暗。第一列的事实
  是方块的短名：当方块溢出 surface 所能容纳的最宽面板时，标签让位于短名
  (`.tf-short`)，然后是除图标外的一切（`.tf-icon`），空间恢复后回来。被选中的方
  块点亮（`.sel`），指针下的方块也点亮（`.hot`），方块下的那一行（`.pk-tdesc`）
  显示悬停方块的短名和 `detail`，否则显示选中方块的。点击方块发送 `select`，与
  行上一样。内联（`modal = false`）的方块 picker 打开期间，编辑器中的 ←/→ 是你
  的按键，如同任何内联 picker 的 ↑/↓ 一样。
- **作用域栏。**带 `anchor` 的面板设置 `search = "bar"`（`.sq-bar`）会把搜索和作
  用域移出面板：没有头部行也没有作用域列，而是在面板与它所锚定之物之间有一条
  栏，升起的面板在栏下方、下落的面板在栏上方。`caret` 锚点按 `"composer"` 那样
  摆放它们，挨着你的输入框并以其左边缘为准，这样即使草稿文字和插入点移动，栏也
  保持原位；面板和栏与输入框同宽（至少 520px，至多 820px）。栏就是药丸形式的搜
  索（`.pk-sb-pill`：你的 `query`，否则是 `placeholder`；内联 picker 不在其中绘
  制插入符，其编辑器有）以及之后的每作用域一个圆形按钮（`.pk-sb`：其 `icon`，否
  则是其标签首字母，其 `dot`，其标签和 `count` 作为工具提示）。活动的 `scope` 不
  在其中：它的图标领起药丸、取代搜索符号，其 `count` 结束药丸，其色调为药丸镶边
  (`--pk-c`，除非你的样式表为该作用域的 `data-icon` 设置了颜色，否则为强调色）。
  按钮从活动作用域之后那个开始并换行，因此第一个总是下一个作用域；会让药丸剩不
  到 132px 的按钮从行尾剪掉。`query` 有内容输入时药丸就是整条栏，不显示任何按
  钮：作用域要在输入前选择。药丸与按钮是一个液态整体：`scope` 变化时，新作用域
  的按钮流入药丸，其余的收拢，旧作用域从行尾长出；在这流动的中途再次变化则从当
  前状态继续；输入了 query 会把按钮吸入药丸，清空 query 又把它们放回来。早于
  `"bar"` 的 Tern 在头部绘制搜索，并把作用域作为其作用域菜单。没有 `anchor` 时它
  是 `"head"`，手机上也是，除非 picker 是内联的（`modal = false`）。
  - **在手机上**，带 `search = "bar"` 的内联（`modal = false`）picker 保持这一形
    态而不变成手机面板（`.pk-tap`）：面板和栏总是升到你的输入框之上——键盘折叠
    或展开时都是——与屏幕等宽减 8px，且从不遮挡输入框。行为 44px，栏及其按钮
    40px，会让药丸剩不到 220px 的按钮被剪掉。点按行会依次发送 `select` 和
    `activate`；点按按钮发送 `scope` 动作。编辑器完整显示其文字。
  - **在栏中输入。**设置 `anchor = { caret = id, query = { from, to } }` 时，栏就
    是 query 的输入处（`.sq-held`）：`from` 和 `to` 是该编辑器 `text` 的 UTF-16
    偏移，即 `query` 所代表的那部分（omp 中：`@` 之后、直到插入点的内容）。编辑
    器在绘制中略去该部分及其插入符，药丸绘制 query 且插入符在其后，query 长于药
    丸时显示其末尾。文字与按键仍归你：文字变化的每一帧都发送该范围，picker 关闭
    或范围撤销时编辑器重新完整绘制。只有栏接受这一点：其他任何 `search` 下，以
    及手机上，编辑器完整显示其文字。
- **旁侧预览。**带 `anchor` 的 `md` 面板设置 `preview = "aside"`（`.pv-aside`）
  会把预览移出面板，放进旁边一张独立的玻璃卡片，位于 layer 中面板剩余空间更多的
  一侧（相同时为右侧；卡片在左侧时带 `.aside-l`），距面板 10px。它与面板共享靠
  锚点一侧的边：面板升起时是它的底边，下落时是它的顶边。其高度与面板相同，但在
  面板那里的空间内至少 260px，宽度在面板旁的剩余空间中取 300–480px。当那个空间
  不足 300px 或没有子节点时，它隐藏（`.aside-off`，其子节点保持挂载）。放在其中
  的散点图（`chart` `kind = "scatter"`，见[进度与动效](/notes/tern/elements/motion/#chart)）填满卡
  片。其中的点击会到达子节点且保持 picker 打开。没有 `anchor` 时它是
  `"side"`；手机上预览不显示。早于 `"aside"` 的 Tern 绘制 `md` 面板的默认值，无
  预览。
- **窄面板。**宽度低于 760px 时，作用域列折叠进头部按钮（`.narrow`），其菜单发送
  同样的 `scope` 动作（`rail` 保持不变），副标题隐藏。旁侧预览在低于 980px 时移
  到列表下方（`.pv-below-auto`）；低于 640px 时预览和计数都隐藏（`.pv-hide`）。
  `md` 面板只有没有 `query` 时才显示副标题：此时头部是标题，副标题在标题下一
  行。
- **行**按布局虚拟化，高度固定：`rows` 36px、`cards` 54px、`timeline` 26px
  (`node = "user"` 为 34px）、`tree` 24px；分组标题 32px。一条选择栏
  (`.pk-selbar`) 在行间滑动。第一个可见行的分组粘在顶部（`.pk-sticky`）。从其
  栏向上读取的列表（`flow = "up"`）是镜像的：每个分组的标题在其条目下方，最后
  一个可见行的分组粘在底部。匹配的 `hits` 在标签中加粗绘制，不带 `list` 使用的
  淡色。
- **让选中项保持可见。**列表在打开时、布局变化时、`selected` 变化时，以及选中项
  可见时行发生变化时，滚动到选中项。读者已滚离的列表在更新时保持原位。
- **事实列**先隐藏 `priority` 最低的，直到标签保留 260px。`text` 列会增长以容纳
  其最宽的值（至多 320px），占标签省下的空间，并在任何列隐藏之前先缩回默认宽；
  仍被截断的值以其事实的工具提示完整显示。
- **头部 `esc`。**头部的 `esc` 键帽只在没有任何动作的 `keys` 含 `"esc"` 或
  `"escape"` 时显示；该动作的栏按钮代替它。
- **操作栏折叠。**当栏按钮溢出时，绑定 Escape 的动作（除非是 `primary`）移入头
  部的 `esc` 按钮（`.fold-esc`），随后根节点再加 `.fold-keys`；宽度恢复时展开。
- **按钮只显示标签。**栏按钮说明自己做什么；其按键在工具提示里（`Select  ⏎`），
  不绘制在按钮上。确认条上的按钮响应 ⏎ 和 esc 但不绘制它们。omp 的 Console 聊
  天样式会按 TUI 的按键图例再次绘制这些按键。
- **动效。**面板带动画进入，变化的行错落进入（至多 8 行，间隔 24ms），栏事实在
  首次显示时从零长出。减弱动效下，手机面板立即落位，行原地淡入，栏事实完整显
  示。

**构建：**`tern.ui.node("picker", props, preview_children)`。没有专用构建器。

### 面板属性

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `size` | `"md"` \| `"lg"` \| `"screen"` | `"lg"` | 面板尺寸（见上）。其他值回退到 `"lg"` |
| `layout` | `"rows"` \| `"cards"` \| `"timeline"` \| `"tree"` \| `"tiles"` | `"rows"` | 行模板。`cards` 把 `detail` 放在单独一行；`timeline` 每行绘制一个节点；`tree` 绘制深度引导线和展开尖角；`tiles` 从左到右绘制条目（见上） |
| `preview` | `"side"` \| `"below"` \| `"none"` \| `"aside"` | `"side"`，`md` 为 `"none"` | 预览窗格的位置。`"aside"`：锚定的 `md` 面板旁一张独立的卡片（见上）；`"side"` 为没有 `anchor` 时，手机上隐藏 |
| `title` | Spans | 无 | 标题（不是通用工具提示）。没有它时，头部只有图标和搜索（`.no-title`）；面板的可访问名称此时为 `placeholder`，否则 `noun` |
| `subtitle` | Spans | 无 | 标题的第二部分 |
| `icon` | `string` | 一个列表图标 | 头部图标名 |
| `query` | `string` | 无 | 搜索文字。未设置时隐藏搜索（`.no-query`）；`""` 显示占位符 |
| `cursor` | `number` | `query` 末尾 | `query` 中的插入符位置，以 UTF-16 为单位 |
| `placeholder` | `string` | `"Search <noun>…"` | 搜索占位符 |
| `noun` | `string` | `"items"` | 行是什么，用于占位符和空状态文字 |
| `anchor` | `"composer"` \| `{ caret = string, query = { number, number } }` | 无 | `"composer"` 让 `md` 面板从你的输入框升起；`{ caret = id }` 让它坐在该编辑器插入点行旁（见上）。`query`（可选）是该编辑器 `text` 的一部分，以 UTF-16 偏移 `{ from, to }` 表示，即 picker 的 `query` 的输入之处：作用域栏会在编辑器的位置显示它（见上） |
| `density` | `"regular"` \| `"snug"` | `"regular"` | `"snug"`（`.snug`）：`rows` 30px、`cards` 48px，分组标题 26px，头部、搜索行、rail 和 `level` 行同步收紧，面板内容随后缩放至 0.92（CSS `zoom`，文字在内）。手机上忽略 |
| `search` | `"head"` \| `"list"` \| `"bar"` | `"head"` | `"list"`（`.sq-list`）去掉头部行：搜索符号和 query 领起列表顶部的列头行，计数和 `esc` 移除（背景仍发送 escape 动作），`head` 动作坐在 `rail` 顶端。`"bar"`（`.sq-bar`）把搜索和作用域放进锚定面板旁的一条栏（见上）。手机上忽略，但内联 picker 的 `"bar"` 除外 |
| `focus` | `"list"` \| `"scopes"` \| `"tabs"` \| `"strip"` \| `"preview"` | `"list"` | 你的按键驱动哪一部分；在 `.pk-sheet` 上设置 `.f-<focus>`。插入符只在 `list` 时显示；其余的圈住活动作用域、活动标签、`selected` strip 芯片或预览窗格 |
| `state` | `"ready"` \| `"loading"` \| `"error"` | `"ready"` | `loading` 显示 8 行骨架和 `…` 作为计数；`error` 在告警卡片中显示 `message`。设置 `.st-loading` / `.st-error` |
| `message` | Spans | 无 | `state = "error"` 时错误卡片的文字 |
| `empty` | Spans | `"No <noun> yet"` | 没有行且 `query` 为空时的文字 |
| `total` | `number` | 无 | 目录大小；与显示数不同时，计数显示 `"<shown> of <total>"`（有 `window` 时 `<shown>` 为 `window.size`） |

### 行：`items`、`order` 与选择

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ PickerItem }` | `{}` | 目录，按 `id`。整体替换会重建行 |
| `itemsAdd` | `{ PickerItem }` | 无 | 按 `id` 加入（或替换）目录中的条目 |
| `itemsDel` | `{ string }` | 无 | 从目录移除的条目 id |
| `order` | `{ string \| {group, label, count?} }` | `items` 顺序 | 显示什么，按顺序：条目 id（未知 id 被跳过）和分组标题。标题是任何带 `group` 字段的表；显示 `label` 和可选的 `count`（千位分组） |
| `window` | `{at, size}` | 无 | `order` 是一个长 `size`（至多 1,048,576）的列表中 `at … at + #order - 1`（0 基）的条目，仅条目 id（需要 `window` 特性）。Tern 布局整个列表；`order` 缺少的条目是与 `order` 第一个条目等高的骨架行（`order` 为空时为无详情行的条目），不接受点击或选择，进入视野时发送 `range`。在同一列表上移动窗口（`size` 相同，同一 id 前后的条目都已加载）时行保持原位：没有新条目到来，也不滚回选中处。`tiles` 和 `flow = "up"` 忽略它 |
| `selected` | `string` | 无 | 选中条目 id：选择栏、`aria-activedescendant`。有 `window` 时它可能在窗口之外：窗口容纳它之前不显示选中，因此每当你移动选中项，也要移动窗口去容纳它 |
| `current` | `{ string }` | `{}` | 以勾选标记为当前的条目 id（`.cur`）；只要有任何当前项，每行都保留勾选槽位（`.has-cur`） |
| `hits` | `{ [id]: { {from, to} } }` | 无 | 每个条目 id 的匹配范围：位置的 `{from, to}` 对（JSON `[[0, 2]]`），标签纯文本中的 UTF-16 `[from, to)` 偏移；覆盖条目自身的 `hits` |
| `columns` | `{ Column }` | `{}` | 事实列，至多 8 列 |
| `confirm` | `{text, act?, label?}` | 无 | 选中行上方的一条确认条：垃圾桶图标、`text`、发送 `act`（默认 `"confirm"`）的危险按钮 `label`（默认 `"Delete"`），以及发送 `cancel` 的 `Keep` |

`PickerItem`：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `string` | 必需；没有 id 的条目被丢弃 |
| `label` | Spans | 行文字。`mono = true` 且纯文本标签含 `/` 时，拆分为先截断的暗色 `dir` 和 `name` |
| `detail` | Spans | 标签后内联（在 `cards` 中为单独一行） |
| `icon` | `string` | 前置图标名 |
| `role` | `string` | 未设置 `icon` 时，由角色名选出前置图标 |
| `mark` | `{text, seed?, icon?}` | 头像：Tern 有该图标时用 `icon`（模型提供商的 logo 用 `provider:<id>`，见[图标名](/notes/tern/elements/data/#icon-names)），否则是以 `seed`（默认 `text`）生成的渐变上的首字母（`text` 的前两个非空字符）；优先于 `icon` |
| `dot` | tone name | 没有 mark 或图标时作为前置的状态点，否则为角落点（`tree` 中不用）。`timeline` 中不绘制。在 `tree` 中，`"accent"` 点亮深度引导线 |
| `mono` | `boolean` | 标识符标签：等宽数字，路径拆分为 dir 和 name |
| `facts` | `{ [column id]: number \| Spans }` | 列值。数字以紧凑形式显示（`272k`、`1.6M`）；`bar` 列中 0–1 的数字是计量条；`elapsed` 列中数字是至今的毫秒数，由终端从条目到达起持续计时的计时器（`12.3s`、`2m12s`、`1h5m`、`3d2h`） |
| `badges` | `{ {text, tone?, title?} }` | 标签后至多 3 个徽章，之后是一个 `+N` 徽章，其工具提示列出其余 |
| `chips` | `{ {text, on?, auto?, dot?} }` | 徽章之后的角色芯片；`dot` 是指定点的颜色的 span token |
| `tone` | tone name | 行上的 `data-tone` |
| `disabled` | `true` \| `string` | 使行变暗（`.off`）；字符串是其工具提示原因。禁用行仍可选中但永不激活 |
| `hits` | `{ {from, to} }` | 标签中的匹配范围：位置对（JSON `[[0, 2]]`）、UTF-16 `[from, to)` 偏移，以 `mark.sf-mark` 标记 |
| `node` | `string` | `timeline`：节点样式 `n-<node>`（`user`、带其图标的 `tool`，默认 `assistant`）；也作为 `data-node` |
| `depth` | `number` | `tree`：缩进引导线 |
| `open` | `boolean` | `tree`：尖角，`true` 时旋转；未设置即叶子 |
| `title` | `string` | 行工具提示（`bar` 事实上也有） |

`Column`：

| 字段 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `id` | `string` | 必需 | `facts` 的键 |
| `head` | `string` | `""` | 列头标签。只要有列头，列头就骑在第一个分组标题和粘性标题上；列表不以分组开头时，则在自己的 `.pk-colhead` 行上 |
| `format` | `"text"` \| `"num"` \| `"price"` \| `"bar"` \| `"time"` \| `"elapsed"` \| `"dim"` | `"text"` | 类 `f-<format>` 和默认宽度：text 96（有空间时增长以容纳其值）、num 52、price 76、bar 44、time 44、elapsed 52、dim 64 px。它为列设置样式但不格式化值：`bar` 和 `elapsed` 之外，数字以紧凑显示（`3` 而非 `$3`），因此价格和 `time` 值请以文本发送 |
| `priority` | `number` | `100` | 列表变窄时，值越低越先隐藏 |
| `min` | `number` | 无 | 最小宽度，以字符计 |

### 作用域、标签、strip 与动作

| 属性 | 类型 | 含义 |
| --- | --- | --- |
| `scopes` | `{ {id, label, group?, mark?, icon?, dot?, count?, disabled?} }` | 左侧的纵向作用域列；`mark` 是条目的 `mark`，优先于 `icon`。相邻且 `group` 相同的作用域共享一个标题；变成无 group 时绘制一条分隔线。`disabled`（true 或原因）会加锁和工具提示，但仍发送动作 |
| `scopeStyle` | `"column"` \| `"rail"` | `"column"`（默认）是带标签的列；`"rail"`（`.sc-rail`）是 52px 的图标与头像条，每个作用域的标签和计数为其工具提示，活动的一个以强调色着色且在面板边缘有一条杠；`group` 变化处绘制短极细线而非标题 |
| `scope` | `string` | 活动作用域 id |
| `tabs` | `{ {id, label, count?} }` | 列表上方的标签行：至多 4 个标签时分段控件，更多时为芯片 |
| `tab` | `string` | 活动标签 id |
| `strip` | `{label?, items = { {id, label, on?, dot?} }, selected?}` | 操作栏上方的一排切换芯片；`on` 勾选一个芯片，`selected` 描边一个 |
| `level` | `{label, steps = { {id, label} }, value, detail?, icon?, keys?, disabled?}` | 操作栏上方一条 44px 行上的分段滑杆（模型切换器的思考投入）：`label`（或以 `icon` 代替，标签则成为其工具提示），然后是一条药丸轨道，其填充到达 `value` 步（从低到高，每步一个点），步骤名显示在中间的玻璃芯片中（`detail` 作为其后的暗色注记）：`effort` 符号的环（在其梯级上有名字的步骤，`off` … `max` 或虚线的 `auto`，自会绘制；其他的则是其热度刻度）和小写的标签，从上一个变形而来。填充是一个加热梯级的 `flux()` 着色器（`data-heat` 随 value 位置为 0–5）：灰色且静止，然后是天蓝、蓝、紫与洋红，能量流动加速，中间向上出现细丝和呼吸般的光晕，最高一档是带火星的火焰。减弱动效保留颜色和光晕。拖动时按下会显示指针下的步骤。`keys` 说明你绑定用于切换步骤的按键，显示在轨道的工具提示中。`disabled`（true 或原因）将其冻结，原因作为工具提示 |
| `actions` | `{ {id, label?, keys?, primary?, end?, danger?, on?, disabled?, head?, icon?} }` | 操作栏；`label` 默认为 `id`。没有栏动作时操作栏隐藏。`head` 动作则是头部中 `esc` 之前的一个 26px 纯图标按钮（`icon`，否则取标签首字母），标签和按键为其工具提示；它绝不作为 escape 动作。次要动作在左侧，`end` 动作在右侧，`primary` 动作最后位于角落。`keys` 在按钮的工具提示中说明其按键（`Label  keys`）；`keys` 中含 `"escape"`/`"esc"` 的动作是背景和头部 `esc` 发送的那个。`on` 使其为按下式开关。`disabled`（true 或原因）使其变暗（`.off`，原因作为工具提示），其点击不发送任何内容 |

空状态且无 query 时，`keys` 含 `"tab"` 的第一个动作会作为按钮提供；错误状态下
则是 `id = "retry"` 的动作。

**子节点：**预览。子节点绘制在 `.pk-pv-slot` 中；没有时，窗格显示 "Nothing to
preview"（aside 卡片改为隐藏）。`preview = "none"` 隐藏窗格。`focus` 为
`"preview"` 时，把你的按键遍历到达的子节点设为 `focused = true`：窗格每次移动都
会把它滚动进视野（滚轮滚动不受限）。没有 `focused` 时，由 omp 的角色
`omp.picker.block.focused` 标记。

### 事件

`id` 是 picker 节点的 id。

| 手势 | 事件 |
| --- | --- |
| 点击一行 | `{ev = "select", id, item}` |
| 点击已选中的行、点击上一次点击的行，或双击一行 | `{ev = "activate", id, item}`（每次双击一次；禁用行从不发生） |
| 点击作用域、在窄屏作用域菜单中选择，或点击作用域栏的按钮 | `{ev = "action", id, act = "scope", value = <scope id>}` |
| 点击作用域栏药丸中活动作用域的图标 | 同样的 `scope` 动作，带活动作用域的 id：清除作用域，或保留它 |
| 点击一个标签 | `{ev = "action", id, act = "tab", value = <tab id>}` |
| 点击一个 strip 芯片 | `{ev = "action", id, act = "strip", value = <chip id>}` |
| 在另一档上释放 `level` 滑杆 | `{ev = "action", id, act = "level", value = <step id>}` |
| 点击操作栏或头部动作按钮 | `{ev = "action", id, act = <action id>}` |
| 点击背景或头部 `esc` | `{ev = "action", id, act = <escape action id or "close">}` |
| 确认条按钮 | `act = <confirm.act or "confirm">`，或 `act = "cancel"` |
| 空状态的 `Clear search` | `{ev = "action", id, act = "clear"}` |
| 空状态或错误状态的按钮 | `{ev = "action", id, act = <that action's id>}` |
| 布局挂载 `window` 的占位行，包括首次绘制或调整大小时 | `{ev = "range", id, from, to}`：整个挂载区间，含 overscan（`from` 含、`to` 不含，是整个列表的索引）。用一个覆盖它的 `window` 回应 |

分组标题和占位行不发送任何内容。按键归你：在 `key` 中处理。

picker 会记住它最后一次请求的 `range`，即使你已经填充了它。例如，假设它按 End
请求了最后的行。你提供了它们，然后 Home 又用完整的第一个窗口替换了它们。Home 不
需要 `range`，因此直接滚回到末尾完全相同的区间时，占位行仍在。在请求别的区间之
前，picker 不会再请求该区间。

### 样式

```html
<div class="sf sf-picker sz-lg lay-rows pv-side has-cur" data-id="layer.models">
	<div class="pk-dim" aria-hidden="true"></div>
	<div class="pk-sheet f-list" role="dialog" aria-modal="true">
		<div class="pk-head">
			<span class="pk-ic"></span>
			<div class="pk-title"><span class="t">Models</span><span class="sub">…</span></div>
			<button class="pk-scopebtn" data-pk="menu"></button>
			<div class="pk-search"><span class="q">son</span><span class="caret"></span></div>
			<span class="pk-count">12 of 140</span>
			<span class="pk-hacts"><button class="pk-hact on" data-pk="act" data-v="task" aria-pressed="true"></button></span>
			<button class="pk-esc" data-pk="act" data-v="close"><span class="kbd">esc</span></button>
		</div>
		<div class="pk-body"><!-- .sf-picker.sc-rail: the scopes as a rail; .at-composer: rising from the composer -->
			<div class="pk-scopes" role="tablist">
				<div class="pk-sgh">Providers</div>
				<div class="pk-scope nav-row on" data-pk="scope" data-v="all">…</div>
			</div>
			<div class="pk-center">
				<div class="pk-main">
					<div class="pk-tabs seg"><div class="pk-tabs-in"><button class="pk-tab on" data-pk="tab" data-v="…"></button></div></div>
					<div class="pk-colhead"></div>
					<div class="pk-list">
						<div class="pk-sticky pk-row grp"></div>
						<div class="pk-scroll">
							<div class="pk-rows" role="listbox">
								<div class="pk-selbar"></div>
								<div class="pk-confirm" role="alertdialog"></div>
								<div class="pk-row sel cur" role="option" data-pk="row" data-v="sonnet" id="pk-sonnet">
									<span class="pk-lead"></span>
									<div class="pk-txt"><div class="pk-l1">
										<span class="pk-label">…</span><span class="pk-tags">…</span>
										<span class="pk-detail"><span class="t">…</span></span>
									</div></div>
									<div class="pk-facts"><span class="pk-fact c0 f-price">$3</span></div>
									<span class="pk-cur"></span>
								</div>
							</div>
						</div>
					</div>
					<div class="pk-state"></div>
				</div>
				<div class="pk-pv"><span class="pk-pv-empty">Nothing to preview</span><div class="pk-pv-slot">…</div></div>
			</div>
		</div>
		<div class="pk-strip" role="toolbar"></div>
		<div class="pk-bar" role="toolbar"><button class="pk-btn" data-pk="act" data-v="…"></button><span class="pk-bar-fill"></span><button class="pk-btn primary">…</button></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-picker`, `.sf-picker[data-id=…]`, `[data-role=…]` |
| 尺寸、布局、预览 | `.sz-md` `.sz-lg` `.sz-screen`、`.lay-rows` `.lay-cards` `.lay-timeline` `.lay-tree` `.lay-tiles`、`.pv-side` `.pv-below` `.pv-none` `.pv-aside`（卡片隐藏时带 `.aside-off`） |
| 方块 | `.pk-tiles`、`.pk-cell`、`.pk-cell.sel/.hot/.off`、`.pk-cell[data-icon=…]`、`.pk-cell-ic`、`.pk-cell-l`、`.pk-cell-s`、`.pk-cell-n`、`.pk-tdesc .k/.d`、`.tf-short`、`.tf-icon`（内部，可能变化） |
| 宽度状态 | `.narrow`、`.pv-below-auto`、`.pv-hide`、`.fold-esc`、`.fold-keys`、`.h0`–`.h7`（列已隐藏） |
| 内容状态 | `.no-title`、`.no-query`、`.has-cur`、`.st-loading`、`.st-error` |
| 背景、面板 | `.pk-dim`、`.pk-sheet`、`.pk-sheet.f-<focus>`（内部，可能变化） |
| 头部 | `.pk-head`、`.pk-ic`、`.pk-title .t`、`.pk-title .sub`、`.pk-search .q/.ph/.caret`、`.pk-count`、`.pk-esc`、`.pk-scopebtn`（内部，可能变化） |
| 作用域 | `.pk-scopes`、`.pk-scope`、`.pk-scope.on`、`.pk-scope.dis`、`.pk-sgh`、`.pk-ssep`、`.pk-lock`（内部，可能变化） |
| 作用域栏 | `.sq-bar`、`.sq-held`（栏显示其锚定编辑器的 `query` 范围）、`.pk-sbar`、`.pk-sbar.scoped`、`.pk-sbar[data-icon=…]`（活动作用域的）、`.pk-sb-pill`、`.pk-sb-lead`、`.pk-sb-n`、`.pk-sb`、`.pk-sb[data-icon=…]`、`.pk-sb.off`（在药丸内，或被剪掉）、主体的层 `.pk-sb-body` `.pk-sb-rim` `.pk-sb-ring`；`query` 过滤期间节点上的 `.filtering`（内部，可能变化） |
| 标签 | `.pk-tabs.seg` / `.pk-tabs.chips`、`.pk-tab`、`.pk-tab.on`、`.pk-tab .n`（内部，可能变化） |
| 行 | `.pk-row`、`.pk-row.sel`、`.pk-row.cur`、`.pk-row.off`、`.pk-row.grp`、`.pk-row[data-v=…]`、`.pk-row[data-tone=…]`、`.pk-row[data-node=…]`、`.pk-row.arr-a/.arr-b`（到达中）（内部，可能变化） |
| 行部件 | `.pk-lead`、`.pk-mark`、`.pk-mark.logo`（图标头像）、`.pk-dot`、`.pk-dot.corner`、`.pk-node.n-<node>`、`.pk-guides .pk-g`、`.pk-chev`、`.pk-label`、`.pk-label.mono.path .dir/.name`、`.pk-tags`、`.pk-badge`、`.pk-chip`、`.pk-detail`、`.pk-facts`、`.pk-fact.c<i>.f-<format>`、`.pk-meter`、`.pk-cur`、`.pk-gl`、`.pk-gc`（内部，可能变化） |
| 选择、粘性、确认 | `.pk-selbar`、`.pk-sticky`、`.pk-rows.confirming`、`.pk-confirm`、`.pk-ct`（内部，可能变化） |
| 状态 | `.pk-state.loading .pk-sk`、`.pk-state.error .pk-err`、`.pk-state.empty .pk-empty`（内部，可能变化） |
| 预览 | `.pk-pv`、`.pk-pv-empty`、`.pk-pv-slot`；aside 卡片为 `.pv-aside .pk-pv`（面板左侧时带 `.aside-l`），是面板的兄弟节点，由 `--pk-ax`、`--pk-aw`、`--pk-ae`、`--pk-ah` 定尺寸（内部，可能变化） |
| strip、栏 | `.pk-strip`、`.pk-strip-l`、`.pk-schip`、`.pk-bar`、`.pk-btn`、`.pk-btn.primary/.danger/.on/.off/.esc`（内部，可能变化） |
| 过滤命中 | `.sf-picker mark.sf-mark` |

所有 `pk-*` 类都是 Tern 为 omp 面板设计的内部结构；只有 `.sf-picker` 和根节点上
的状态类值得依赖。面板使用主题的 `--modal-filter`、`--pop-filter`、`--dim`、
`--l1`–`--l3`、`--t1`–`--t4`、`--accent` 和 `--grad`（见
[变量](/notes/tern/styles/variables/)）。

```lua
local ui = tern.ui

-- in a block view; state.query ("cl") and state.sel ("sonnet") are driven
-- by your key handler, state.current ("opus") is the model in use
local items, order = {}, {}
for _, g in state.groups do -- the models matching state.query, by provider
	table.insert(order, { group = g.id, label = g.name, count = #g.models })
	for _, m in g.models do
		table.insert(items, {
			id = m.id,
			label = m.path, -- "anthropic/claude-opus": dim dir, bold hits
			mono = true,
			icon = "model",
			hits = { { m.hit, m.hit + #state.query } }, -- UTF-16 offsets
			facts = { ctx = m.context, price = m.price }, -- 200000, "$15"
			disabled = m.offline and (m.runtime .. " is not running") or nil,
		})
		table.insert(order, m.id)
	end
end
return {
	main = ui.col({ ui.text("Choose the model for this session.") }),
	layer = ui.col({
		ui.node("picker", {
			key = "models",
			size = "md",
			title = "Model",
			noun = "models",
			query = state.query,
			items = items,
			order = order,
			selected = state.sel,
			current = { state.current },
			columns = {
				{ id = "ctx", head = "Context", format = "num" },
				{ id = "price", head = "$/M", format = "price", priority = 50 },
			},
			actions = {
				{ id = "close", label = "Cancel", keys = { "esc" } },
				{ id = "use", label = "Use", keys = { "enter" }, primary = true },
			},
		}),
	}),
}

-- event(state, ev, cx)
-- ev.ev == "select"   -> state.sel = ev.item
-- ev.ev == "activate" -> use ev.item
-- ev.ev == "action" and ev.act == "close" -> hide the picker
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-lists-picker.light.png" srcset="../figures/elements-lists-picker.light.png 2x" alt="悬在暗化、模糊的 block 之上的 md picker 面板：头部带 Model 标题和 query cl，一个 Anthropic 分组标题承载 Context 和 $/M 列头，三行模型，sonnet 行被选中、opus 被勾选为当前，一个带变暗禁用行的 Local 组，以及带 Cancel esc 和 primary Use 的操作栏">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-lists-picker.dark.png" srcset="../figures/elements-lists-picker.dark.png 2x" alt="悬在暗化、模糊的 block 之上的 md picker 面板：头部带 Model 标题和 query cl，一个 Anthropic 分组标题承载 Context 和 $/M 列头，三行模型，sonnet 行被选中、opus 被勾选为当前，一个带变暗禁用行的 Local 组，以及带 Cancel esc 和 primary Use 的操作栏">
<figcaption>`layer` region 中的 `md` 面板。在此宽度（低于 640px）下计数隐藏。</figcaption>
</figure>

## 相关页面

- [构建视图](/notes/tern/guides/views/)：动作与事件。
- [块](/notes/tern/guides/blocks/)：节点 id、按键、`key` 处理器。
- [视图样式](/notes/tern/styles/)、[变量](/notes/tern/styles/variables/)。
