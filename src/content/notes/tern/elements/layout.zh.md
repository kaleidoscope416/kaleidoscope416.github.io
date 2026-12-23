---
title: "布局"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/layout"
published: true
---

布局类元素负责排布其他节点。用 `col` 和 `row` 纵向堆叠、横向并排节点，`card` 用头部、状态和可选的折叠为一段工作内容加框，`section` 是不带框的轻量折叠，`split` 是用户可拖动调整大小的窗格，`scroll` 是让子节点在其内部滚动的盒子，`empty` 是视图还没有内容时显示的东西，`rule` 是分隔线或会话记录标记，`spacer` 是固定的垂直空白。

| 类型 | 构建器 | 绘制内容 |
| --- | --- | --- |
| [`col`](#col) | `tern.ui.col(…)`, `tern.ui.lines(…)` | 子节点的垂直 flex 堆叠 |
| [`row`](#row) | `tern.ui.row(…)` | 子节点的水平 flex 行 |
| [`card`](#card) | `tern.ui.card(head, …)` | 带框的盒子：头部行（角色图标、标题、状态徽标、折叠箭头）、主体、预览截断 |
| [`section`](#section) | `tern.ui.section(head, …)` | 无框的展开组：箭头和标题在上，缩进的主体在下 |
| [`split`](#split) | `tern.ui.node("split", { sizes = … }, …)` | 并排或堆叠的窗格，用户拖动它们之间的手柄调整大小 |
| [`scroll`](#scroll) | `tern.ui.node("scroll", { max = … }, …)` | 在自身边界内滚动其子节点的盒子，可固定在末尾（日志、聊天） |
| [`empty`](#empty) | `tern.ui.node("empty", { title = … }, …)` | 空状态：图标、标题、一行弱化文字，以及填充它的操作按钮 |
| [`rule`](#rule) | `tern.ui.rule(label?)`, `tern.ui.node("rule", { variant = … })` | 细线分隔线，可带标签；备注行或钉住的会话记录标记（检查点、加入、压缩） |
| [`spacer`](#spacer) | `tern.ui.node("spacer", { size = … })` | 一块固定高度的垂直空白 |

## 布局节点上的通用属性

每个节点都接受通用属性（见[元素](/notes/tern/elements/)）。对布局而言最重要的两组是 flex 属性——决定节点在其父级 `col` 或 `row` 中的尺寸——以及 `hidden`。这些属性放在子节点上，而不是堆叠容器上。

| 属性 | 类型 | 作用 |
| --- | --- | --- |
| `grow` | number | 内联 `flex-grow` |
| `shrink` | number | 内联 `flex-shrink` |
| `basis` | number or `"content"` | 数字表示父级中的比例（`0.5` → `flex-basis: 50%`）。`"content"` 设置 `flex-basis: auto` 和 `flex-shrink: 0`：节点保持其内容尺寸。其他值被忽略 |
| `min` | `{ w?, h? }` | 内联 `min-width` / `min-height` |
| `max` | `{ w?, h? }` | 内联 `max-width` / `max-height`。`max.h` 还会加上 `sf-clip` 类（`overflow: hidden`），并在截断内容时加上 `sf-clipped`，被截断的最后两行随之淡出。若要让超出部分仍可访问，请用 [`scroll`](#scroll) |
| `hidden` | boolean | 加上 `sf-hidden`（`display: none !important`） |

`min` 和 `max` 接受以下度量：

| 度量 | 示例 | CSS |
| --- | --- | --- |
| 字符格 | `"40ch"` | `calc(40 * var(--sf-cw))` |
| 文本行 | `"10lines"` | `calc(10 * var(--sf-lh))` |
| 比例 | `0.25` | `25%` |

像素字符串（`"200px"`）、负数及其他字符串都会被忽略。`--sf-cw` 和 `--sf-lh` 是表面的字符宽度和行高（见[变量](/notes/tern/styles/variables/)）。

flex 属性以元素内联样式写入，因此样式表规则需要 `!important` 才能覆盖它们。其他通用属性变为特性：`role` → `data-role`，`tone` → `data-tone`（仅限已知色调：`neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user`），`mark` → `data-mark`，`href` → `data-href`，`title` → `title`，`aria` → `aria-label`。

## `col`

垂直 flex 堆叠（`display: flex; flex-direction: column; min-width: 0`）。子节点按顺序直接绘制进元素本身：没有内层包装。没有 `align` 属性时，子节点拉伸到列宽（flex 默认行为）。

**空堆叠不占空间。** 子节点放置之后，如果某个 `col` 绘制出的子节点全部隐藏，或本身为空（或根本没有子节点），就会得到 `sf-void` 类（`display: none !important`），因此也不会给父级留下空隙。带 `grow > 0` 的空堆叠会保留：它充当一个可伸缩的垫片。

**大列依然轻量。** `main` 之下 `col` 的每个子节点都会被绘制，但远离视口的子节点不参与布局：它保持上次具有的高度（从未显示过时按其文本估算），使用 `content-visibility: auto`。你无需主动开启，子节点在滚入滚出时也会保留状态。`section` 的主体子节点、`card`（其 `head` 子节点除外）以及 `main` 之下带框的 `tool` 也同样如此；被截断的预览视作视口，因此其截断隐藏的部分同样不参与布局。

**构建方式：** `tern.ui.col(children)`（`gap = "sm"`）或 `tern.ui.lines(children)`（`gap = "none"`，用于同一文本流的各行）；见 [UI 构建器](/notes/tern/reference/ui/#layout)。或 `tern.ui.node("col", { gap = "md" }, children)`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `gap` | `"none"` \| `"xs"` \| `"sm"` \| `"md"` \| `"lg"` | `"none"`（构建器发送 `"sm"`） | 子节点间距：0、2px、6px、10px、16px。加上 `gap-<value>` 类 |
| `align` | `"start"` \| `"center"` \| `"end"` \| `"baseline"` \| `"stretch"` | 无（stretch） | 交叉轴对齐（`align-items`）。加上 `al-<value>`；其他值不产生任何效果 |
| `justify` | `"between"` \| `"end"` | 无（start） | 主轴分布（`justify-content: space-between` / `flex-end`）。加上 `js-<value>`；`"start"` 和其他值不产生任何效果 |
| `wrap` | boolean | `false` | 加上 `wrap` 类。在 `col` 上没有自己的样式（`.sf-row.wrap` 是唯一的规则） |

未知的 `gap` 仍会加上 `gap-<value>`，但没有任何规则匹配它，因此间距为 0。样式表可以自定义：`.sf-col.gap-huge { gap: 40px }` 搭配 `gap = "huge"`。

```lua
local ui = tern.ui

local rows = {}
for _, gap in { "none", "xs", "sm", "md", "lg" } do
	table.insert(rows, ui.node("row", { gap = "md" }, {
		ui.node("text", { spans = { ui.span(gap, "muted") }, min = { w = "6ch" } }),
		ui.node("row", { gap = gap }, {
			ui.badge("build", "info"),
			ui.badge("test", "info"),
			ui.badge("deploy", "info"),
		}),
	}))
end
return { main = ui.col(rows) }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-gaps.light.png" srcset="../figures/elements-layout-gaps.light.png 2x" alt="五行、每行三个徽标，行内间距分别为 0、2、6、10、16 像素">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-gaps.dark.png" srcset="../figures/elements-layout-gaps.dark.png 2x" alt="五行、每行三个徽标，行内间距分别为 0、2、6、10、16 像素">
<figcaption>五种间距，用在行上；列对子节点的间距处理方式相同。</figcaption>
</figure>

**子节点：** 按顺序直接绘制在元素内部。

**事件：** 自身没有事件；`actions` 与其他节点上的用法一致。

**样式：**

```html
<div class="sf sf-col gap-sm al-center js-between" data-id="main.list">
	<!-- children -->
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-col` |
| 间距 | `.sf-col.gap-none` … `.gap-lg` |
| 对齐 | `.al-start`, `.al-center`, `.al-end`, `.al-baseline`, `.al-stretch` |
| 分布 | `.js-between`, `.js-end` |
| 换行标记 | `.sf-col.wrap` |
| 没有可显示内容 | `.sf-void` |

`.sf-col`、`[data-id]`、`[data-role]` 和 `[data-tone]` 是稳定钩子；`gap-*`、`al-*`、`js-*` 和 `wrap` 类跟随属性。区块的区域根节点（`main`、`dock`、`layer`）直接以子节点形式绘制，而不是绘制成 `col` 元素（见[视图样式](/notes/tern/styles/)）。

```lua
local ui = tern.ui

return {
	main = ui.node("col", { gap = "md" }, {
		ui.text("Deploy"),
		ui.lines({ ui.text("step 1: build"), ui.text("step 2: upload") }),
	}),
}
```

## `row`

水平 flex 行（`display: flex; flex-direction: row; align-items: center; min-width: 0`）。每个直接子节点都会得到 `min-width: 0`，因此长文本会收缩、截断，而不是把行撑宽。除非 `align` 另有指定，子节点垂直居中。

行的子节点始终参与布局。空行与列一样得到 `sf-void`（见 [`col`](#col)）；带 `grow > 0` 且没有子节点的 `row` 会保留为垫片，这是把后续子节点推到最远端的常用手法。

**构建方式：** `tern.ui.row(children)`（`gap = "sm"`，见 [UI 构建器](/notes/tern/reference/ui/#layout)），或 `tern.ui.node("row", { gap = "md", justify = "between" }, children)`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `gap` | `"none"` \| `"xs"` \| `"sm"` \| `"md"` \| `"lg"` | `"none"`（构建器发送 `"sm"`） | 子节点间距：0、2px、6px、10px、16px（`gap-<value>`） |
| `align` | `"start"` \| `"center"` \| `"end"` \| `"baseline"` \| `"stretch"` | 无（样式表中为 `center`） | `align-items`（`al-<value>`）。用 `"baseline"` 对齐不同字号的文本，多行子节点用 `"start"` |
| `justify` | `"between"` \| `"end"` | 无（start） | `justify-content: space-between` / `flex-end`（`js-<value>`） |
| `wrap` | boolean | `false` | `flex-wrap: wrap`（`wrap` 类）：子节点放不下时流到更多行 |

在四种 `align` 取值下，一个两行列与一个标签和一个徽标并排：

```lua
local ui = tern.ui

local rows = {}
for _, align in { "start", "center", "end", "baseline" } do
	table.insert(rows, ui.node("row", { gap = "md", align = align }, {
		ui.node("text", { spans = { ui.span(align, "muted") }, min = { w = "8ch" } }),
		ui.node("col", {}, { ui.text("main.rs"), ui.text("lib.rs") }),
		ui.badge("2 files", "info"),
	}))
end
return { main = ui.node("col", { gap = "lg" }, rows) }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-align.light.png" srcset="../figures/elements-layout-align.light.png 2x" alt="四行：标签和徽标分别位于两行列的顶部、中部、底部和首行基线">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-align.dark.png" srcset="../figures/elements-layout-align.dark.png 2x" alt="四行：标签和徽标分别位于两行列的顶部、中部、底部和首行基线">
</figure>

**子节点：** 按顺序直接绘制在元素内部。用[通用 flex 属性](#common-props-on-layout-nodes)控制其尺寸。

**事件：** 自身没有事件；`actions` 与其他节点上的用法一致。

**样式：**

```html
<div class="sf sf-row gap-sm wrap" data-id="main.toolbar">
	<!-- children -->
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-row` |
| 子节点 | `.sf-row > *` |
| 换行 | `.sf-row.wrap` |
| 间距、对齐、分布 | 与 `col` 相同的 `.gap-*`、`.al-*`、`.js-*` |
| 没有可显示内容 | `.sf-void` |

```lua
local ui = tern.ui

return ui.node("row", { gap = "md", align = "baseline" }, {
	ui.text({ ui.span("api", "strong") }),
	ui.node("row", { grow = 1 }), -- empty and growing: pushes the badge right
	ui.badge("healthy", "success"),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-row.light.png" srcset="../figures/elements-layout-row.light.png 2x" alt="一行，左侧是加粗的名称 api，右侧边缘是一个绿色的 healthy 徽标">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-row.dark.png" srcset="../figures/elements-layout-row.dark.png 2x" alt="一行，左侧是加粗的名称 api，右侧边缘是一个绿色的 healthy 徽标">
</figure>

## `card`

圆角盒子，带一条由 `tone` 染色的细线描边、一个头部行和一个主体：即一块面板。头部从左到右显示：图标（`icon`，否则由 `role` 推断）、头部内容、弱化的 `meta`，然后在其右端是 `end` 子节点（你的控件）、状态徽标和一个折叠箭头。主体在列中容纳其余子节点，子节点之间是 `--sf-inner-gap`（8px），并缩进到与头部文本对齐：有图标时 `padding: 0 12px 10px 36px`，没有时 `0 12px 10px`（`noic` 类；omp 自己的卡片保留其内边距）。在一个应用中，卡片是一个对象（所选项的详情、一条确认条、一个错误），绝不是包住表格、`stats` 条或另一张卡片的框；什么东西放在哪里，见[设计视图](/notes/tern/guides/design/#cards)。

**头部控件。** `end` 指定卡片自己的一个子节点（按 id，与 `head` 一样）；Tern 把它画在头部右侧而不是主体里：一排 [        ](/notes/tern/elements/input/#button)、分段式 [      ](/notes/tern/elements/lists/#tabs)、一个 [       ](/notes/tern/elements/data/#badge)。点击它绝不会折叠可折叠卡片。`meta` 是绘制在头部内容之后的文字，颜色 `--t3`（无衬线区域中为 12.5px 无衬线字体），与之相距 8px：计数、版本号、"2 分钟前更新"。

`end` 是 Luau 关键字，所以该属性写作 `["end"] = …`。各 SDK 为 `end`（以及 `head`）接受一个节点：它会把该节点作为键为 `end`（或 `head`）的卡片子节点加入，并发送其 id。

```lua
local ui = tern.ui

return ui.col({
	ui.node("card", { key = "services", icon = "server", head = "Services", meta = "24 · 2 degraded",
		["end"] = "main.services.end" }, {
		ui.node("row", { key = "end", gap = "sm" }, {
			ui.node("tabs", { key = "filter", variant = "segmented", active = "all", items = {
				{ id = "all", label = "All" }, { id = "degraded", label = "Degraded" },
			} }),
			ui.button("Refresh", { icon = "repeat", keys = { "r" }, actions = { click = "refresh" } }),
		}),
		ui.text({ ui.span("api-gateway, billing, search and 21 more", "muted") }),
	}),
	ui.node("card", { key = "notes", head = "Notes", meta = "no icon: the body lines up with the head" }, {
		ui.text("Body text starts under the head text."),
	}),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-card-head.light.png" srcset="../figures/elements-layout-card-head.light.png 2x" alt="一张 Services 卡片：带 server 图标，标题后面是弱化的计数，头部右侧是 All 和 Degraded 分段标签页以及带 R 键帽的 Refresh 按钮；下方是一张没有图标的 Notes 卡片，其主体与头部文本对齐">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-card-head.dark.png" srcset="../figures/elements-layout-card-head.dark.png 2x" alt="一张 Services 卡片：带 server 图标，标题后面是弱化的计数，头部右侧是 All 和 Degraded 分段标签页以及带 R 键帽的 Refresh 按钮；下方是一张没有图标的 Notes 卡片，其主体与头部文本对齐">
<figcaption>带 <code>icon</code>、<code>meta</code> 和 <code>end</code> 控件的面板头部，以及一张没有图标的卡片。</figcaption>
</figure>

**头部。** `head` 可以是一个 span 列表（`TspText`：字符串或 span），绘制进 `div.sf-head`；也可以是卡片自身某个子节点的 id，此时它被绘制在头部而不是主体中。不是子节点 id 的字符串就是普通文本。在区块中，子节点 id 是 `<父级 id>.<key>`（没有 key 时为 `<父级 id>.<索引>`），因此 id 为 `main.build` 的卡片下 `key = "title"` 的子节点名为 `"main.build.title"`。`tern.ui.card(head, …)` 总是把 `head` 作为 span 发送；要指定子节点，把 `p.head` 设为其 id，或者用 `tern.ui.node` 构建卡片。

**主体。** 主体没有子节点时保留其底部内边距，所以有头部、主体为空的卡片会在头部行下方绘制 10px 的空隙。

**无头部。** 卡片没有头部内容、没有状态且不是 `collapsible` 时，头部行被隐藏（`nohead` 类），主体采用均匀内边距（`10px 12px`）。仅凭角色图标不构成头部。

**角色图标。** `icon` 直接指定头部图标（[图标名](/notes/tern/elements/data/#icon-names)），优先于角色推断的图标。没有它时，`role` 决定图标：`lens.<family>…` 角色按 family 映射（`lens.git.log` → branch，未知 family → terminal），`omp.tool.<tool>…` 按 tool 映射（未知 tool → plug），其他角色按其第二个点号分隔段——当 Tern 有该名字的图标时（`omp.user` → user，`plugin.search.results` → search，`plugin.bash` → terminal）。已知名字包括 `bash`、`shell`、`edit`、`read`、`search`、`web`、`todo`、`task`、`user` 和 `error`。多数插件角色不指定图标（`plugin.ci.job` 读到的是 `ci`），因此图标占位保持隐藏。图标取色调色（中性或未设色调的卡片用 `--t3`）。

**状态徽标。** `status` 是 `pending`（时钟，"等待中"）、`running`（脉动圆点，"运行中"）、`done`（对勾，"完成"）、`error`（叉号，"失败"）或 `cancelled`（停止，"已取消"）之一。其他值不显示徽标。卡片自己不绘制计时器：需要在头部放一个 [         ](/notes/tern/elements/motion/#elapsed) 节点。

所有色调，其中部分带状态：

```lua
local ui = tern.ui

local cards = {}
for _, t in {
	{ "untoned", nil, "running" }, { "neutral", "neutral" }, { "accent", "accent" }, { "info", "info" },
	{ "success", "success", "done" }, { "warning", "warning" }, { "error", "error", "error" },
	{ "pending", "pending", "pending" }, { "muted", "muted", "cancelled" }, { "user", "user" },
} do
	table.insert(cards, ui.node("card", { head = t[1], tone = t[2], status = t[3], basis = 0.48, grow = 1 }, {
		ui.text("Body"),
	}))
end
return { main = ui.node("row", { gap = "sm", wrap = true }, cards) }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-card-tones.light.png" srcset="../figures/elements-layout-card-tones.light.png 2x" alt="十张卡片排成两列，每种色调一张，描边由各自色调染色；其中五张带有 Running、Done、Failed、Pending 和 Canceled 徽标">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-card-tones.dark.png" srcset="../figures/elements-layout-card-tones.dark.png 2x" alt="十张卡片排成两列，每种色调一张，描边由各自色调染色；其中五张带有 Running、Done、Failed、Pending 和 Canceled 徽标">
<figcaption>填充保持 <code>--sf-card-bg</code>；色调体现在描边上。</figcaption>
</figure>

**折叠。** 设为 `collapsible = true` 后，头部变成按钮（`role="button"`、`tabindex="0"`、`aria-expanded`）：点击、Enter 或空格都会翻转它。在头部按 ⌘-点击不会翻转，因此头部中的链接仍可打开。折叠时：

- 没有 `preview` 时，主体和"更多"按钮被隐藏（`nopreview` 类）；
- 有 `preview` 时，主体被截断到相应行数（`preview × 行高`）。内容更高时，卡片得到 `clamped` 类：主体的 `max-height` 为 `var(--sf-clamp)`，最后约 2 行有淡出效果，其下方的 `button.sf-more` 显示"还有 N 行"（或"还有 1 行"），带一个折叠箭头，`title` 为 `显示全部  还有 N 行`。点击它会展开卡片（与点击头部相同的本地翻转）。内容放得下时，不发生截断，也不显示按钮。不足一行的部分只有在超过四分之一行时才算被隐藏。卡片尺寸变化时会重新测量截断点。

没有 `collapsible` 时 `collapsed` 无效：卡片照常展开绘制。

```lua
local ui = tern.ui

local log = "step 1: ok\nstep 2: ok\nstep 3: ok\nstep 4: ok\nstep 5: ok"
local function build(head, p)
	p.head, p.role, p.collapsible = head, "lens.build", true
	return ui.node("card", p, { ui.ansi(log) })
end
return {
	main = ui.col({
		build("Open", { status = "done" }),
		build("Collapsed", { status = "done", collapsed = true }),
		build("Collapsed, preview 2 lines", {
			status = "error", tone = "error", collapsed = true, preview = { lines = 2 },
		}),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-card-fold.light.png" srcset="../figures/elements-layout-card-fold.light.png 2x" alt="三张可折叠卡片：展开显示五行日志、折叠只剩头部行，以及折叠为两行淡出文字、下方是"还有 3 行"按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-card-fold.dark.png" srcset="../figures/elements-layout-card-fold.dark.png 2x" alt="三张可折叠卡片：展开显示五行日志、折叠只剩头部行，以及折叠为两行淡出文字、下方是"还有 3 行"按钮">
<figcaption>展开时箭头朝下，折叠时朝右；<code>lens.build</code> 推断出锤子图标。</figcaption>
</figure>

**折叠状态是本地的。** 用户的翻转立即生效，无需往返，并由节点的 `key` 在其兄弟节点之间记忆（没有 key 时用其 id），不是整个表面范围。删除后重新添加一张 id 不同但 key 相同、位于同一父级下的卡片，会保留折叠状态；相同 key 在另一父级下有独立状态。`collapsed` 属性设定初始状态；一旦用户翻转，本地状态占优，直到你的视图发送一个*不同*的 `collapsed` 值将其重置（再次发送相同的值没有任何效果）。程序会收到 `toggle` 事件。

**内部预览。** 自带 `preview` 的类型（`ansi`、`code`）只在折叠状态下应用它：在展开的可折叠卡片、section 或 [      ](/notes/tern/elements/work/#tool) 内（树上最近的一个），它们的预览让位、完整显示；一旦该容器折叠（通过点击或程序的 `collapsed`），它们又重新截断。该容器处于折叠状态时，它们的按钮显示"展开"，替代"还有 N 行" / "更早的 N 行"，并打开该容器（`toggle` 事件，等同点击头部），而不是只展开自己的块。

**构建方式：** `tern.ui.card(head, children)`（见 [UI 构建器](/notes/tern/reference/ui/#layout)），然后在 `p` 上设置属性，或 `tern.ui.node("card", { head = …, status = "running", collapsible = true }, children)`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `head` | spans、字符串或某个子节点的 id | 无 | 头部内容（见上） |
| `icon` | 图标名 | 无 | 头部图标；优先于 `role` 推断的图标 |
| `meta` | spans 或字符串 | 无 | 头部内容之后的弱化文字 |
| `end` | 某个子节点的 id | 无 | 该子节点绘制在头部右端而不是主体中（见上） |
| `status` | `"pending"` \| `"running"` \| `"done"` \| `"error"` \| `"cancelled"` | 无 | 状态徽标；加上 `.sf-chip.st-<status>` |
| `role` | string | 无 | `data-role`，以及它推断出的头部图标 |
| `tone` | 色调名 | 无 | `data-tone`：描边颜色和填充色（见下） |
| `collapsible` | boolean | `false` | 头部可翻转折叠；加上 `collapsible` 并显示箭头 |
| `collapsed` | boolean | `false` | 初始折叠状态（需要 `collapsible`）；加上 `collapsed` |
| `preview` | `"auto"` 或 `{ lines = n }` | 无 | 折叠时显示的行数。`"auto"` 为 10；`lines` 带小数时向下取整，小于 1 或其他形状的值表示无预览 |
| `key` | string | 无 | 兄弟节点间的身份；同一父级下（按去掉 key 的节点 id）由此 key 记忆本地折叠状态 |
| `selected` | boolean | `false` | `selected` 类：强调色描边加柔和的 3px 强调光晕 |
| `inset` | boolean | `false` | `inset` 类：主体无内边距（`0 0 1px`），其子节点取得卡片的底角，因此 `code`、`diff` 或 `table` 可以铺满卡片边缘 |
| `variant` | `"bare"` | 无 | `bare` 类：无描边、填充和圆角；头部是普通的行高行，无内边距，主体缩进 24px。保留头部、状态、折叠和预览。用于分组和紧凑展示，例如一组行或较大卡片中的一个文件 |

```lua
local ui = tern.ui

return {
	main = ui.node("col", { gap = "md" }, {
		ui.node("card", { head = "selected", selected = true }, { ui.text("An accent ring and halo.") }),
		ui.node("card", { head = "inset", inset = true }, { ui.code('[build]\ntarget = "release"', "toml") }),
		ui.node("card", { head = "variant = bare", variant = "bare", status = "done", collapsible = true }, {
			ui.text("A plain head row over an indented body."),
		}),
		ui.node("card", {}, { ui.text("No head: the head row hides.") }),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-card-variants.light.png" srcset="../figures/elements-layout-card-variants.light.png 2x" alt="一张 selected 卡片，带蓝色描边和光晕；一张 inset 卡片，代码块铺满边缘；一张 bare 卡片，无框；以及一张没有头部行的卡片">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-card-variants.dark.png" srcset="../figures/elements-layout-card-variants.dark.png 2x" alt="一张 selected 卡片，带蓝色描边和光晕；一张 inset 卡片，代码块铺满边缘；一张 bare 卡片，无框；以及一张没有头部行的卡片">
</figure>

**子节点：** `head` 指定的子节点（如有）放入 `div.sf-head`，`end` 指定的子节点（如有）放入 `div.sf-card-end`；其余子节点按顺序放入 `div.sf-card-body`。

**事件：** 用户翻转可折叠卡片时发送 `toggle`（点击头部、聚焦的头部上按 Enter/空格，或"更多"按钮）：

```lua
{ ev = "toggle", id = "main.build", collapsed = true, key = "build" } -- key only when the node has one
```

区块的 `event(state, ev, cx)` 会收到它。在卡片自身设置 `actions = { click = "toggle" }` 也会翻转它。其余情况下 `actions` 与其他节点上的用法一致。

**样式：**

```html
<div class="sf sf-card collapsible collapsed clamped" data-id="main.build" data-role="plugin.ci.job" data-tone="error"
	style="--sf-clamp: 200px">
	<div class="sf-card-head meta" role="button" tabindex="0" aria-expanded="false">   <!-- .meta with a meta -->
		<span class="sf-card-ic sf-hidden" aria-hidden="true"></span>
		<div class="sf-head"><!-- head spans or the head child --></div>
		<span class="sf-card-meta"><!-- meta spans --></span>
		<div class="sf-card-end"><!-- the end child --></div>
		<span class="sf-chip st-error"><svg class="ico">…</svg>Failed</span>
		<span class="sf-chev" aria-hidden="true"><svg class="ico">…</svg></span>
	</div>
	<div class="sf-card-body"><!-- children --></div>
	<button class="sf-more" aria-hidden="false" title="Show all  12 more lines">12 more lines<svg class="ico">…</svg></button>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-card` |
| 按角色 / 色调 | `.sf-card[data-role='…']`、`.sf-card[data-tone='error']` |
| 头部行 | `.sf-card-head`（内部，可能变化） |
| 头部内容 | `.sf-card-head > .sf-head`（内部，可能变化） |
| 头部图标 | `.sf-card-ic`（内部，可能变化） |
| meta / 头部控件 | `.sf-card-meta`、`.sf-card-end`（内部，可能变化） |
| 状态徽标 | `.sf-chip`、`.sf-chip.st-pending` … `.st-cancelled`、运行中的圆点 `.sf-chip .dot`（内部，可能变化） |
| 折叠箭头 | `.sf-chev`（内部，可能变化）；没有 `.collapsible` 时隐藏，`.collapsed` 时旋转 −90° |
| 主体 | `.sf-card-body`（内部，可能变化） |
| "还有 N 行" | `.sf-more`（内部，可能变化）；只在 `.sf-card.clamped` 中显示 |
| 折叠 | `.sf-card.collapsible`、`.sf-card.collapsed`、`.sf-card.nopreview`、`.sf-card.clamped` |
| 标记 | `.sf-card.selected`、`.sf-card.inset`、`.sf-card.bare`、`.sf-card.nohead`、`.sf-card.noic`（无头部图标） |

色调与颜色：

- 描边是 `rgb(from var(--tc) r g b / 16%)`（深色主题为 20%），其中 `--tc` 是 `[data-tone]` 设置的色调色。未设色调的卡片用 `--t1`；`tone = "neutral"` 使用普通 `--l2` 细线。
- 填充是 `--bg-4`；`success`、`error` 和 `pending` 卡片分别取 `--ok-tint`、`--bad-tint` 和 `--live-tint`，`user` 和 `info` 卡片取 `--accent-tint`（见[变量](/notes/tern/styles/variables/#hue-roles)）。
- 主体间距是 `--sf-inner-gap`；圆角半径是 `--r-card`；截断高度是 `--sf-clamp`，截断时内联设置。
- 状态徽标按 `--cc` 取色：`--t3`（pending、cancelled）、`--live`（running）、`--ok`（done）、`--bad`（error）。
- 可折叠头部悬停时有 `--sf-shade` 底色。
- 截断主体的子节点得到 `flex-shrink: 0`：允许它们收缩的样式表会破坏"还有 N 行"的计数。

`bare` 外观（无填充、描边、圆角）只在区域内生效（`.sf-region .sf-card.bare`）。

```lua
local ui = tern.ui

local function job(j)
	local card = ui.card({ ui.span(j.name, "strong"), ui.span("  " .. j.branch, "muted") }, {
		ui.node("ansi", { text = j.log }),
	})
	local p: { [string]: any } = card.p or {}
	p.key = j.id
	p.role = "plugin.ci.job"
	p.status = j.failed and "error" or "done"
	p.tone = j.failed and "error" or nil
	p.collapsible = true
	p.collapsed = not j.failed
	p.preview = { lines = 6 }
	card.p = p
	return card
end
```

## `section`

更轻量的无框展开组：头部行包含一个箭头和头部内容，位于主体之上；主体向右缩进 22px，左侧有一条 1px 的竖线（`box-shadow: inset 1px 0 0 var(--l2)`）。主体子节点之间相距 `--sf-inner-gap`。

`head`、`collapsible`、`collapsed` 和 `key` 与 [`card`](#card) 上的用法完全一致：头部可以是 span 或某个子节点的 id，collapsible 时头部是支持 Enter/空格和 `aria-expanded` 的按钮，本地折叠状态由 `key` 在兄弟节点间记忆，同样有 `toggle` 事件。折叠时主体隐藏。section 没有角色图标、状态徽标、预览截断、"更多"按钮、`selected`、`inset` 或 `variant`；这些属性被忽略。箭头始终显示，展开时朝下，即使在不支持折叠的 section 上也是如此。

**构建方式：** `tern.ui.section(head, children)`（见 [UI 构建器](/notes/tern/reference/ui/#layout)），或 `tern.ui.node("section", { head = "Details", collapsible = true }, children)`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `head` | spans、字符串或某个子节点的 id | 无 | 头部内容 |
| `collapsible` | boolean | `false` | 头部可翻转折叠；加上 `collapsible` |
| `collapsed` | boolean | `false` | 初始折叠状态（需要 `collapsible`）；加上 `collapsed` 和 `nopreview`（主体隐藏；`preview` 属性被忽略） |
| `key` | string | 无 | 兄弟节点间的身份；同一父级下由此 key 记忆本地折叠状态 |

**子节点：** `head` 指定的子节点放入 `div.sf-head`，其余放入 `div.sf-section-body`。

**事件：** `toggle`，与 [`card`](#card) 相同。

**样式：**

```html
<div class="sf sf-section collapsible" data-id="main.env">
	<div class="sf-section-head" role="button" tabindex="0" aria-expanded="true">
		<span class="sf-chev" aria-hidden="true"><svg class="ico">…</svg></span>
		<div class="sf-head"><!-- head --></div>
	</div>
	<div class="sf-section-body"><!-- children --></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-section` |
| 头部行 | `.sf-section-head`（内部，可能变化） |
| 头部内容 | `.sf-section-head > .sf-head`（内部，可能变化） |
| 折叠箭头 | `.sf-section-head .sf-chev`（内部，可能变化）；折叠时旋转 −90° |
| 主体 | `.sf-section-body`（内部，可能变化） |
| 折叠 | `.sf-section.collapsible`、`.sf-section.collapsed` |

头部文字为 `--t2`。可折叠头部悬停时变为 `--t1`，并有 `--l1` 底色。主体的竖线位于 7px 处，在箭头下方。

```lua
local ui = tern.ui

local function env(key: string, collapsed: boolean)
	local s = ui.section({ ui.span("Environment"), ui.span(" 2", "muted") }, {
		ui.kv({ { "PATH", "/usr/bin" }, { "HOME", "/Users/me" } }),
	})
	local p: { [string]: any } = s.p or {}
	p.key = key
	p.collapsible = true
	p.collapsed = collapsed
	s.p = p
	return s
end

return { main = ui.col({ env("env", false), env("env2", true) }) }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-section.light.png" srcset="../figures/elements-layout-section.light.png 2x" alt="一个展开的 section，箭头朝下，PATH 和 HOME 缩进在细线之后；下方是同一 section 折叠后的样子，只剩头部，箭头朝右">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-section.dark.png" srcset="../figures/elements-layout-section.dark.png 2x" alt="一个展开的 section，箭头朝下，PATH 和 HOME 缩进在细线之后；下方是同一 section 折叠后的样子，只剩头部，箭头朝右">
</figure>

## `split`

用户可调整大小的窗格：每个子节点是一个窗格，两个窗格之间有一个供指针拖动的手柄。当两三个视图共享空间、且应由用户决定各占多少时用它：文件列表与文件并排、查询与其结果上下排布、会话与详情并排。固定布局用带 `basis` 的 `row` 或 `col`；一次只显示一个视图则用 [      ](/notes/tern/elements/lists/#tabs)。

三种外观。`hairline`（默认）是一个带框盒子，窗格之间有一条 1px 分隔线；悬停分隔线时它会染色并显示一个握把，按住时变成强调色，并出现一个玻璃质感的提示气泡显示两个窗格的占比。`gutter` 让每个窗格成为独立卡片，相距 6px，间隙中有虚线握把。`tiles` 让每个窗格成为相距 8px 的卡片，间隙本身就是手柄：悬停时其中出现一条强调色线，按住时保持显示。

`dir = "col"` 使窗格堆叠，手柄上下移动。堆叠的 split 需要高度：`h`（默认 12 行），或 `grow`——在有自身高度的父级（屏幕表面的 `main`）中会填满它。

**构建方式：** `tern.ui.node("split", { sizes = { 0.36, 0.64 } }, { pane, pane })`（没有专用构建器）。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"hairline"` \| `"gutter"` \| `"tiles"` | `"hairline"` | 外观（见下）。未知值按 `hairline` 处理 |
| `dir` | `"row"` \| `"col"` | `"row"` | `row`：窗格并排，手柄左右移动。`col`：窗格堆叠，手柄上下移动 |
| `sizes` | number[] | 窗格均分 | 每个窗格的占比，按子节点顺序。归一化到总和为 1（`{ 2, 1 }` 即 `{ 0.667, 0.333 }`）；缺失、为零或为负的条目分享其余条目余下的份额（若其余条目什么都没留，则均分）。它是用户拖动前窗格的显示比例，也是双击手柄后回到的比例。变化后的 `sizes` 优先于用户的拖动 |
| `min` | (string \| number \| nil)[]、string 或 number | 无 | 每个窗格沿分割方向的最小值：`"<n>ch"`（字符格）、`"<n>lines"`（文本行）或数字（占 split 的比例，`0.2`）；`nil`（`null`）表示无限制。单个值适用于所有窗格。窗格无论 `sizes` 说什么都保持该最小值，拖动也会在此停止。对象 `{ w?, h? }` 仍是 split 自身的[通用尺寸约束](#common-props-on-layout-nodes) |
| `h` | string 或 number | `row`：窗格内容；`col`：`"12lines"` | split 的高度：`"<n>lines"`、`"<n>ch"` 或其父级高度的比例。比各自份额高的窗格会滚动 |
| `grow` | number | 无 | 通用属性：会增长的 split 也填满其盒子自身的高度（屏幕表面的 `main`），因此那里的 `col` 分割不需要 `h` |
| `active` | number | 无 | 你的程序正用键盘移动的手柄（0 是第一个窗格后面的那个）：绘制为按住状态，带占比提示 |
| `key` | string | 无 | 用户拖动比例在 split 兄弟节点间记忆的身份（否则用节点 id），因此重建后的 split 仍保留它 |

| 变体 | 外观 | 适用场景 |
| --- | --- | --- |
| `hairline` | 一个带框盒子，1px 分隔线；悬停时分隔线染成强调色并显示握把；按住时为强调色，带玻璃质感 `36% │ 64%` 提示 | 属于一体的视图：列表和详情、编辑器和输出 |
| `gutter` | 每个窗格是独立卡片，相距 6px，间隙中有 2 × 3 的虚线握把（悬停时更深，按住时为强调色） | 并排的独立对象，且握把应始终可见 |
| `tiles` | 每个窗格是独立卡片，相距 8px；间隙即手柄，悬停时其中出现强调色线，按住时为实线 | 仪表盘和平铺工具，与 Tern 的 tiles 布局一致 |

```lua
local ui = tern.ui

return {
	main = ui.node("split", { key = "browser", sizes = state.sizes or { 0.36, 0.64 }, min = { "18ch", "30ch" } }, {
		ui.list(state.files),
		ui.code(state.source, "lua"),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-split.light.png" srcset="../figures/elements-layout-split.light.png 2x" alt="三个上下堆叠的分割：hairline 分割，左边是文件列表、右边是 src/server.lua，分隔线为强调色，带握把和 36% | 64% 提示；gutter 分割，两张卡片之间是虚线握把，各自显示部署信息；tiles 分割，两张卡片相距 8px，间隙中有强调色线和 64% | 36% 提示">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-split.dark.png" srcset="../figures/elements-layout-split.dark.png 2x" alt="三个上下堆叠的分割：hairline 分割，左边是文件列表、右边是 src/server.lua，分隔线为强调色，带握把和 36% | 64% 提示；gutter 分割，两张卡片之间是虚线握把，各自显示部署信息；tiles 分割，两张卡片相距 8px，间隙中有强调色线和 64% | 36% 提示">
<figcaption>三种外观：<code>hairline</code>（手柄按住状态，即 <code>active</code> 绘制的样子）、<code>gutter</code> 和 <code>tiles</code>（按住状态）。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-split-col.light.png" srcset="../figures/elements-layout-split-col.light.png 2x" alt="三个上下分割并排摆放，高 11 行：hairline 分割，带水平的强调色握把和 60% | 40% 提示；gutter 分割，虚线握把横跨间隙；tiles 分割，静止状态的两张卡片相距 8px">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-split-col.dark.png" srcset="../figures/elements-layout-split-col.dark.png 2x" alt="三个上下分割并排摆放，高 11 行：hairline 分割，带水平的强调色握把和 60% | 40% 提示；gutter 分割，虚线握把横跨间隙；tiles 分割，静止状态的两张卡片相距 8px">
<figcaption>三种外观均为 <code>dir = "col"</code>，<code>h = "11lines"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-split-three.light.png" srcset="../figures/elements-layout-split-three.light.png 2x" alt="gutter 分割的三张卡片（邮箱列表、笔记、发件人），第二个手柄按住时显示 46% | 30%；hairline 分割的三个窗格 Left、Center、Right">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-split-three.dark.png" srcset="../figures/elements-layout-split-three.dark.png 2x" alt="gutter 分割的三张卡片（邮箱列表、笔记、发件人），第二个手柄按住时显示 46% | 30%；hairline 分割的三个窗格 Left、Center、Right">
<figcaption>三个窗格：一个手柄只移动它两侧的两个窗格。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-split-min.light.png" srcset="../figures/elements-layout-split-min.light.png 2x" alt="hairline 分割，sizes 要求左侧 6%，但第一个窗格被最小值保持在 22 格宽；下方是 tiles 分割，每个窗格至少 18 格">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-split-min.dark.png" srcset="../figures/elements-layout-split-min.dark.png 2x" alt="hairline 分割，sizes 要求左侧 6%，但第一个窗格被最小值保持在 22 格宽；下方是 tiles 分割，每个窗格至少 18 格">
<figcaption><code>min</code> 把窗格固定在它的尺寸上，无论 <code>sizes</code> 要求什么、指针拖到哪里。</figcaption>
</figure>

**子节点：** 窗格，按顺序，每个子节点一个。每个子节点放在窗格主体中，内边距为 10px × 12px，子节点高于窗格时会滚动。只有一个子节点的 split 是没有手柄的单窗格。

**事件：** 释放移动过的手柄会发送

```lua
{ ev = "change", id = "main.browser", value = { 0.3, 0.7 } } -- every pane's share, summing to 1
```

`value` 中每个窗格一个比例（四位小数），按实际绘制测量，因此已应用最小值。双击任何手柄会把所有窗格恢复到 `sizes`，若有变化则发送带这些值的 `change`。

窗格立即跟随指针，split 通过 `key` 保留用户的占比，直到程序发送的 `sizes` 与上一次绘制的不同；那时 `sizes` 胜出。要持久化布局，保存 `value`，下次作为 `sizes` 传入；若双击应回到某个默认值，则另存一份默认。已关闭的表面或以 `listen = false` 打开的表面上的 split（见[表面](/notes/tern/protocol/surfaces/#open-and-close)）会绘制手柄，但不能移动，也不发送任何事件。在 [canvas](/notes/tern/reference/api-window/#canvas-cx) 中，Tern 直接把 `value` 保留为 split 的 `sizes`，并通过 [                ](/notes/tern/reference/events/#canvas_resized) 通知拥有该窗口的插件。

```lua
-- event(state, ev, cx)
if ev.ev == "change" and ev.id == "main.browser" then
	state.sizes = ev.value
end
```

**键盘：** 自身没有（节点从不获得焦点）。键盘由你的程序负责：把 `active` 设为正在移动的手柄，并按键发送新的 `sizes`（例如 ←/→ 每次 2%，⇧ 10%）；`active` 会把该手柄绘制为按住状态并带提示。结束时清除 `active`。

**无障碍：** 每个手柄是 `role="separator"`，带 `aria-orientation`（并排窗格之间为 `vertical`）、`aria-valuenow`（其前一个窗格的占比，百分比）、`aria-valuemin="0"`、`aria-valuemax="100"` 和 `aria-label="Resize panes"`；它的握把和提示是 `aria-hidden`。

**动效：** 悬停时握把淡入并缩放（0.22s `--out`），分隔线和圆点染色（0.15s `--ease`），提示淡入（0.14s）。减弱动效模式下没有缩放；隐藏窗格中（`.sf-paused`）全部关闭。

**样式：**

```html
<div class="sf sf-split" data-id="main.browser" data-variant="hairline" data-dir="row">
	<div class="sf-split-box">
		<div class="sf-split-pane" style="flex-grow: 360; min-width: calc(18 * var(--sf-cw))">
			<div class="sf-split-body"><!-- the first child --></div>
		</div>
		<div class="sf-split-handle held" role="separator" aria-orientation="vertical"
			aria-valuenow="36" aria-valuemin="0" aria-valuemax="100" aria-label="Resize panes">
			<span class="sf-split-grip" aria-hidden="true">
				<span class="sf-split-dot"></span><!-- ×6, shown by gutter -->
			</span>
			<span class="sf-split-tip" aria-hidden="true">
				<span class="a">36%</span><span class="sep"></span><span class="b">64%</span>
			</span>
		</div>
		<div class="sf-split-pane" style="flex-grow: 640">
			<div class="sf-split-body"><!-- the second child --></div>
		</div>
	</div>
</div>
```

`.sf-split` 元素本身在手柄被拖动时得到 `held` 类。依赖外观或方向的规则经过 `> .sf-split-box >`，因此嵌套在窗格里的 split 保留自己的样式。

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-split` |
| 变体 / 方向 | `.sf-split[data-variant='gutter']`、`[data-variant='tiles']`；`.sf-split[data-dir='col']` |
| 正在进行的拖动 | `.sf-split.held` |
| 盒子（`hairline` 的框、`col` 的高度） | `.sf-split-box`（split 增长时为 `.fill`）（内部，可能变化） |
| 窗格 / 其滚动主体 | `.sf-split-pane`、`.sf-split-body`（内部，可能变化） |
| 手柄；按住、程序激活 | `.sf-split-handle`、`.sf-split-handle.held`、`.sf-split-handle.active`（内部，可能变化） |
| 握把 / gutter 圆点 | `.sf-split-grip`、`.sf-split-dot`（内部，可能变化） |
| 占比提示 | `.sf-split-tip`（`.a`、`.sep`、`.b`）（内部，可能变化） |
| 间隙 / 分隔线宽度 | `.sf-split` 上的 `--sf-split-gap`（按外观为 1px、6px、8px） |

## `scroll`

一个让子节点滚动而不是被裁掉的盒子。给它一个边界，`max = { h = "12lines" }` 或父级给它的高度（有尺寸的 `col` 中的 `grow`），其子节点（任意节点，像 `col` 的子节点一样按顺序绘制）就在 Tern 的细覆盖滚动条之下滚动。其他节点上的 `max.h` 会裁掉超出部分并让切口淡出（见[通用属性](#common-props-on-layout-nodes)）；当超出部分仍应可访问时，用 `scroll`。

两个行为使它也能成为消息滚动器。`stick = "end"` 在内容增长时保持停在末尾——无论子节点到达，还是最后一个在流式输出（`text` 的 [append](/notes/tern/elements/text/#text-kinds-and-text-ops)）——直到用户向上滚动；此后一个悬浮的 **↓ N 条新** 药丸统计看不见就到达的子节点数量，点击后跳回并继续跟随末尾。`variant = "fade"` 在内容延续的边缘做淡出，并在 **还有 N 条 ↓** 徽标上统计下方剩余的内容。

**构建方式：** `tern.ui.node("scroll", { stick = "end", max = { h = "14lines" } }, children)`（没有专用构建器）。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"bar"` \| `"fade"` | `"bar"` | 外观（见下）。其他值按 `bar` 处理 |
| `stick` | `"end"` | 无 | 内容增长时停在末尾，直到用户向上滚开；之后显示 **↓ N 条新** 药丸 |
| `pinned` | boolean | 有 `stick` 时为 `true` | 固定的视图是否跟随末尾。用户滚动会在本地改变它；与上次绘制不同的值胜出（`false` 会让日志打开在开头，同时仍提供药丸） |
| `bar` | `"auto"` \| `"always"` | `"auto"` | 滑块何时显示：用户滚动时（`scroll` 操作不算）、指针进入时、以及第一次出现可滚动内容时各显示一次；或只要有可滚动内容就始终显示 |
| `gap` | `"none"` \| `"xs"` \| `"sm"` \| `"md"` \| `"lg"` | `"none"` | 子节点间距，与 [`col`](#col) 相同 |
| `noun` | string 或 `{ string, string }` | 无 | 计数用哪个名词：`"line"`（复数加 `s`）或 `{ "entry", "entries" }`："还有 4 行"、"2 条新条目"。没有它："还有 4 条"、"2 条新" |
| `report` | boolean | `false` | 视图在滚动之后停下时发送一次 `scroll`（见下） |

边界就是通用的 `max.h`（或父级给的高度：有尺寸 `col` 中的 `grow`、`basis`）；没有边界时盒子随内容增长，什么也不滚动。其他通用属性同样可用：`title`、`aria`、`role`、`hidden` 和 flex 属性。

| 变体 | 外观 | 用途 |
| --- | --- | --- |
| `bar` | 内容贴近边缘；一条 6px 的覆盖式滑块位于右缘内侧 2px，在视图滚动时显示、随后淡出（如同 macOS 滚动视图），指针经过时变宽。其 12px 的带状区可按压：拖动滑块，或按住轨道让滑块移到指针下方 | 列表、窗格、任何用户主动滚动的东西 |
| `fade` | bar 之外，再加上内容延续处上下边缘的淡出，以及右下方一个小的玻璃质感 **还有 N 条 ↓** 徽标，统计完全在折叠线以下的子节点（当其余部分位于视野内最后一个子节点内部时显示"更多 ↓"）。点击向下滚动大半屏 | 预览和摘要，"还有更多"应一眼可见 |

`stick = "end"` 与两种变体都兼容。固定期间，视图接收每个新子节点和最后一个子节点的每次增长（流式 `text` append），而不离开末尾。向上滚动即松开；滚回末尾、点击药丸，或程序的 `scroll` 操作发送 `"end"` 都会重新固定。松开期间，药丸显示 **↓ N 条新**，N 是在下方到达、尚未进入视野的子节点数量（用户滚过它们时递减）；没有新的到达时只显示一个圆形箭头；它下方的底缘淡出。`fade` 变体下，药丸取代徽标。

```lua
local ui = tern.ui

return {
	main = ui.col({
		-- A build log that follows its output.
		ui.node("scroll", { key = "log", stick = "end", max = { h = "14lines" } }, state.lines),
		-- Release notes with fading edges and a "4 more changes" chip.
		ui.node("scroll", { key = "notes", variant = "fade", noun = "change", max = { h = "8lines" } }, state.notes),
		-- A chat: messages 6px apart, the pill reading "2 new messages".
		ui.node("scroll", {
			key = "chat", stick = "end", gap = "sm", noun = { "message", "messages" }, max = { h = "20lines" },
		}, state.messages),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-scroll.light.png" srcset="../figures/elements-layout-scroll.light.png 2x" alt="三张卡片：文件列表，右缘有一个细滚动条滑块；变更列表，底部几行在显示"还有 5 条变更"的小徽标下方淡出；服务器日志停在开头，底部有蓝色药丸"3 条新行"">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-scroll.dark.png" srcset="../figures/elements-layout-scroll.dark.png 2x" alt="三张卡片：文件列表，右缘有一个细滚动条滑块；变更列表，底部几行在显示"还有 5 条变更"的小徽标下方淡出；服务器日志停在开头，底部有蓝色药丸"3 条新行"">
<figcaption>三种外观：覆盖式滚动条（这里以 <code>bar = "always"</code> 显示；默认只在滚动时出现）、带徽标的 <code>variant = "fade"</code>，以及滚离末尾的 <code>stick = "end"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-scroll-log.light.png" srcset="../figures/elements-layout-scroll-log.light.png 2x" alt="一个构建日志显示其最后的行，更早的在顶部淡出；旁边是只有两行的日志，没有滚动条、淡出或药丸">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-scroll-log.dark.png" srcset="../figures/elements-layout-scroll-log.dark.png 2x" alt="一个构建日志显示其最后的行，更早的在顶部淡出；旁边是只有两行的日志，没有滚动条、淡出或药丸">
<figcaption>固定的日志在追加行、最后一行流式输出时保持停在末尾；内容放得下时完全不显示任何装饰。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-scroll-chat.light.png" srcset="../figures/elements-layout-scroll-chat.light.png 2x" alt="灰蓝两色气泡组成的聊天，底部有显示"2 条新消息"的悬浮药丸">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-scroll-chat.dark.png" srcset="../figures/elements-layout-scroll-chat.dark.png 2x" alt="灰蓝两色气泡组成的聊天，底部有显示"2 条新消息"的悬浮药丸">
<figcaption>用户向上滚过的消息滚动器：药丸统计下方未读的消息数量，点击跳到最新。</figcaption>
</figure>

**子节点：** 任意节点，按顺序绘制（由 `gap` 分隔）。

**事件：** `report = true` 时，视图滚动后停下（用户滚动或 `scroll` 操作；最后一次移动约 120 ms 后），发送它停在哪里，单位为 CSS 像素：

```lua
{ ev = "scroll", id = "main.chat", value = { top = 0, left = 0, view = { w = 480, h = 320 }, content = { w = 480, h = 2400 } } }
```

`top` 和 `left` 是偏移（起始为 0），`view` 是可见盒，`content` 是整个可滚动内容，因此 `content.h - view.h - top` 是下方剩余的部分。聊天在 `top` 接近 0 时加载更早的消息，长列表填充进入视野的行。在视野上方增长、但不移动当前显示内容的内容不发送任何事件。区块和 lens 程序会收到它；[canvas](/notes/tern/reference/api-window/#canvas-cx) 不会。没有 `report` 时盒子不发送任何事件。无论哪种方式，滚动、固定和计数都由查看者负责，因此已关闭表面或以 `listen = false` 打开的表面上的 `scroll` 同样滚动，但不发送任何事件。

```lua
-- event(state, ev, cx)
if ev.ev == "scroll" and ev.id == "main.chat" and ev.value.top < 200 and not state.loading then
	state.loading = true
	load_older(state)
end
```

**键盘：** 节点从不获得焦点。程序用 [         操作](/notes/tern/protocol/documents/#frame-ops)对其 id（或其中任何节点）滚动盒子：`"page-up"`、`"page-down"`、`"line-up"`、`"line-down"`、`"start"`、`"end"`。区块中用 `cx:frame({ { "scroll", "main.log", "page-up" } })`。`"end"` 重新固定一个固定视图（用户发送消息时这样做）。`pinned` 直接设定固定状态。

**无障碍：** 固定视图的滚动器是 `role="log"`（新子节点以礼貌方式播报）。徽标和药丸是按钮，按其功能命名（"下方还有 4 行，向下滚动"、"2 条新消息，跳到最新"），不显示时对辅助技术隐藏；滚动条是装饰性的。

**样式：**

```html
<div class="sf sf-scroll scroll fade stick can sf-clip" data-id="main.log">
	<div class="sf-scroll-view gap-sm down up" role="log"><!-- children --></div>
	<div class="sf-scroll-bar fa" aria-hidden="true"><div class="sf-scroll-thumb"></div></div>
	<button class="sf-scroll-more">
		<span class="n">4</span><span class="w">more</span><svg class="ico">…</svg>
	</button>
	<div class="sf-scroll-dock">
		<button class="sf-scroll-jump on" aria-label="2 new messages, jump to latest">
			<svg class="ico">…</svg><span class="n">2</span><span class="w">new messages</span>
		</button>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点（有边界的框） | `.sf-scroll` |
| 变体 / 行为 | `.sf-scroll.fade`、`.sf-scroll.stick`、`.sf-scroll.always` |
| 有可滚动内容 | `.sf-scroll.can` |
| 滚动器（子节点的父级） | `.sf-scroll-view`（内部，可能变化） |
| 视野上方 / 下方的内容 | `.sf-scroll-view.up`、`.sf-scroll-view.down`（内部，可能变化） |
| 滑块（轨道、拖动时） | `.sf-scroll-thumb`（`.sf-scroll-bar`、`.sf-scroll-bar.held`）（内部，可能变化） |
| "还有 N 条"徽标，显示时 | `.sf-scroll-more`、`.sf-scroll-more.on`（内部，可能变化） |
| "↓ N 条新"药丸，显示时 / 只剩箭头 | `.sf-scroll-jump.on`、`.sf-scroll-jump.bare`（内部，可能变化） |
| 数字 / 其名词 | `.sf-scroll-more .n`、`.sf-scroll-jump .w`（内部，可能变化） |

## `empty`

窗格、卡片、列表或放置目标在还没有内容时显示的东西。它用标题说明缺了什么，用一行弱化文字说明原因（或该做什么），并把填充它的操作作为自己的子节点，通常是一个 [        ](/notes/tern/elements/input/#button)。用它在缺少数据的视图位置显示，而不是摆在旁边；保留视图的 key，空状态和内容就在同一位置轮流出现。

它是每个视图都有的[四种状态](/notes/tern/guides/design/#the-four-states)之一（加载、空、错误、成功）：`tone = "error"` 使它成为整个窗格的错误状态，子节点中带一个"重试"按钮。

三种外观，由 `variant` 决定：

- `center`（默认）：柔和圆形凹槽中的图标、标题、一行文字及其下方的操作，在所分配的空间中居中。用于卡片或窗格。
- `inline`：一行：图标、标题和弱化文字，操作在其末端。用于表格大小的区域或小面板；`frame = true` 时画在细线卡片中。给它的按钮设 `variant = "quiet"` 和 `size = "sm"`。
- `drop`：虚线区域，图标在凸起的瓦片中，带标题、一行文字和操作；按钮的 `keys` 会画出键帽提示。程序检测到拖拽悬停在它上面时，`over = true` 会以强调色点亮它。

所有内容都带短暂淡入出现。

**构建方式：** `tern.ui.node("empty", { icon = …, title = …, text = … }, { button })`（没有专用构建器）。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"center"` \| `"inline"` \| `"drop"` | `"center"` | 外观（见下）。其他值按 `center` 处理 |
| `icon` | 图标名 | 按外观：`inbox`、`info`、`file-plus`；带 `error` 或 `warning` 色调时为 `warn` | 图标（[图标名](/notes/tern/elements/data/#icon-names)）；`""` 表示没有 |
| `title` | spans 或字符串 | 无 | 缺少什么，用几个词 |
| `text` | spans 或字符串 | 无 | 一行弱化文字：原因，或该做什么 |
| `tone` | 色调名 | 无 | `error` 或 `warning` 给图标染色（以及 `drop` 的边框）：错误状态的空状态 |
| `frame` | boolean | `false` | 仅 `inline`：把该行画在细线卡片中 |
| `over` | boolean | `false` | 仅 `drop`：拖拽悬停在区域上，它以强调色点亮 |

通用属性（`grow`、`key`、`min`、`max` 等）同样适用；给 `center` 和 `drop` 设 `grow` 以填满窗格。

| 变体 | 外观 | 用途 |
| --- | --- | --- |
| `center` | 圆形凹槽中的图标、标题、一行文字、其下的操作，居中 | 卡片、窗格、视图的首次运行 |
| `inline` | 一行：图标、标题、弱化文字、末端的操作 | 表格大小的区域、小面板、没有命中的过滤 |
| `drop` | 虚线区域、图标瓦片、标题、一行文字、带键帽的操作 | 接收拖放文件的地方 |

```lua
local ui = tern.ui

return {
	main = ui.col({
		ui.node("empty", { icon = "inbox", title = "No deployments yet", text = "Push to main or run tern deploy." }, {
			ui.button("New deployment", { variant = "primary", icon = "rocket", actions = { click = "deploy" } }),
		}),
		ui.node("empty", { variant = "inline", frame = true, icon = "search", text = "Nothing matches “zzz”" }, {
			ui.button("Clear", { variant = "quiet", size = "sm", keys = { "esc" }, actions = { click = "clear" } }),
		}),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-empty.light.png" srcset="../figures/elements-layout-empty.light.png 2x" alt="左边，一张 Deployments 卡片容纳一个居中的空状态：柔和圆形凹槽中的 inbox 图标、No deployments yet、一行弱化文字和蓝色的 New deployment 按钮。右边，三个带框的单行空状态：No open issues 带安静的 Refresh、Nothing matches zzz 带 Clear 和 esc 键帽，以及红色的 Offline 行带 Retry">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-empty.dark.png" srcset="../figures/elements-layout-empty.dark.png 2x" alt="左边，一张 Deployments 卡片容纳一个居中的空状态：柔和圆形凹槽中的 inbox 图标、No deployments yet、一行弱化文字和蓝色的 New deployment 按钮。右边，三个带框的单行空状态：No open issues 带安静的 Refresh、Nothing matches zzz 带 Clear 和 esc 键帽，以及红色的 Offline 行带 Retry">
<figcaption>卡片中的 <code>center</code>，以及带 <code>frame</code> 的 <code>inline</code>，最后一个带 <code>tone = "error"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-empty-drop.light.png" srcset="../figures/elements-layout-empty-drop.light.png 2x" alt="两个虚线放置区域：No environment yet，带 Drop a .env file here, or 文字和带 N 键帽的 Create 按钮；旁边是 over 状态，虚线边框和色调变为强调色，显示 Release to import">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-empty-drop.dark.png" srcset="../figures/elements-layout-empty-drop.dark.png 2x" alt="两个虚线放置区域：No environment yet，带 Drop a .env file here, or 文字和带 N 键帽的 Create 按钮；旁边是 over 状态，虚线边框和色调变为强调色，显示 Release to import">
<figcaption><code>drop</code>，静止状态和 <code>over = true</code> 状态。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-empty-pane.light.png" srcset="../figures/elements-layout-empty-pane.light.png 2x" alt="一整个窗格被居中的错误状态占据：红色调凹槽中的 warning 图标、Could not load deployments、一行弱化文字的 API 原因，以及 Try again 和 Open logs 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-empty-pane.dark.png" srcset="../figures/elements-layout-empty-pane.dark.png 2x" alt="一整个窗格被居中的错误状态占据：红色调凹槽中的 warning 图标、Could not load deployments、一行弱化文字的 API 原因，以及 Try again 和 Open logs 按钮">
<figcaption>整个窗格处于错误状态：<code>tone = "error"</code>，带 <code>grow</code>。</figcaption>
</figure>

**子节点：** 操作，按顺序放入 `div.sf-empty-acts`。

**事件：** 自身没有。其子节点发送各自的事件（`button` 通过 `act` 发送 `action`）。

**键盘：** 节点从不获得焦点。在程序中绑定操作的键，并用按钮的 `keys` 显示它们；`over` 由程序自己的拖拽跟踪设置。

**无障碍：** 节点是 `role="status"`；图标是 `aria-hidden`。

**样式：**

```html
<div class="sf sf-empty framed" data-id="main.issues" data-variant="inline" data-tone="error" role="status">
	<div class="sf-empty-in">
		<span class="sf-empty-ic" aria-hidden="true"><svg class="ico">…</svg></span>
		<div class="sf-empty-copy">
			<div class="sf-empty-title">Offline</div>
			<div class="sf-empty-text">Could not reach the API</div>
		</div>
		<div class="sf-empty-acts"><!-- children --></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-empty` |
| 变体 / 色调 | `.sf-empty[data-variant='inline']`、`[data-variant='drop']`；`.sf-empty[data-tone='error']` |
| 带框行 / 拖拽悬停 | `.sf-empty.framed`、`.sf-empty.over` |
| 内部盒 | `.sf-empty-in`（内部，可能变化） |
| 图标 | `.sf-empty-ic`（内部，可能变化） |
| 标题和一行文字 | `.sf-empty-copy`、`.sf-empty-title`、`.sf-empty-text`（内部，可能变化） |
| 操作 | `.sf-empty-acts`（内部，可能变化） |

## `rule`

水平细线（`--l2`），一行高（`--sf-lh`），带 `role="separator"`。有 `label` 时，标签位于两条细线中间，用 11.5px 无衬线 `--t3`。没有标签、图标、时间或 `end` 时，rule 是一条通栏细线，并得到 `bare` 类。

rule 也是会话记录标记时刻的方式：日期分隔、检查点、有人加入、一次压缩。三种外观，由 `variant` 决定：

- `line`（默认）：细线分隔器，标签前可有 `icon`，标签后可有 `time`（`Checkpoint 3 · 14:02`），居中于两条细线之间。
- `note`：左对齐的弱化文字行：图标、标签，以及右缘用表格数字显示的 `time`。有 `end` 子节点（一个"恢复"按钮）时变成带框的检查点行：卡片色调的圆角行，带细线描边，标签为 `--t1`，图标为强调色（或该色调的颜色），控件在右侧。
- `pin`：会话记录轨道上的药丸：一条 1.5px 的竖直轨道从行左侧穿过（连续的 pin 和行连成一条轨道），药丸坐在轨道上，包含图标、标签（中等字重）和用表格数字显示的 `time`，由强调色或 `tone` 染色。`end` 子节点在药丸旁边。

`line` 用于分隔组（日期、小节），`note` 用于嵌在会话流中的事件，`pin` 用于用户可以跳回的点。操作放在 `end` 里而不是 rule 旁边：rule 负责摆放它，点击它就是按钮自己的事件。

**构建方式：** `tern.ui.rule(label?)`（见 [UI 构建器](/notes/tern/reference/ui/#layout)），或 `tern.ui.node("rule", { label = "Older" })`。变体和其他属性需要 `tern.ui.node`：`tern.ui.node("rule", { variant = "note", label = …, icon = …, time = …, ["end"] = id }, { button })`。与 [`card`](#card) 一样，`end` 是 Luau 关键字，写作 `["end"] = …`，按 id 指定 rule 自己的一个子节点。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"line"` \| `"note"` \| `"pin"` | `"line"` | 外观（见下）。未知值绘制为 `line`。加上 `v-note` / `v-pin` 类 |
| `label` | spans 或字符串 | 无 | 标签；span 样式令牌适用（`12 files` 这类细节用 `muted`） |
| `icon` | 图标名 | 无 | 标签前的图标（[图标名](/notes/tern/elements/data/#icon-names)：`history`、`user`、`warn`）。未知名字不绘制图标 |
| `time` | string | 无 | 时间或短戳：`line` 中在标签后为 ` · 14:02`，`note` 中在右缘，`pin` 中在药丸内部 |
| `tone` | 色调名 | 无 | 给图标染色（`line`、`note`）或给整个药丸染色（`pin`）；即通用的 `data-tone` |
| `end` | 某个子节点的 id | 无 | 该子节点绘制在末端：`line` 中跟在标签后，`note` 中在带框行右侧，`pin` 中在药丸旁边 |

| 变体 | 外观 | 有 `end` 时 |
| --- | --- | --- |
| `line` | 居中的图标 · 标签 · 时间，位于两条细线之间 | 子节点跟在标签后 |
| `note` | 左对齐的弱化行：图标、标签（省略显示）、右缘的时间 | 带框检查点行（`framed` 类）：卡片背景、细线描边、`--r-ctl` 圆角、标签 `--t1`、强调色图标 |
| `pin` | 竖直会话轨道上的染色药丸（图标、标签、时间） | 子节点在药丸旁边 |

**子节点：** 只有 `end` 指定的子节点，绘制进 `span.sf-rule-end`；其他子节点不绘制。

**事件：** 自身没有；`actions` 与其他节点上的用法一致。`end` 子节点发送自己的事件（`button` 的 `action`），用其自身的 id。

**键盘：** rule 从不获得焦点。提供键盘恢复功能的程序在 `end` 按钮上绑定按键（`keys`）。

**无障碍：** `role="separator"`；rule 有 `end` 子节点时为 `role="group"`（separator 的内容是装饰性的，会隐藏控件）。图标是 `aria-hidden`。

**样式：**

```html
<!-- line -->
<div class="sf sf-rule" data-id="main.3" role="separator">
	<span class="sf-rule-label"><svg class="ico sf-rule-ic">…</svg>Checkpoint 3<span class="sf-rule-time"> · 14:02</span></span>
</div>
<!-- note with end -->
<div class="sf sf-rule v-note framed" data-id="main.note" role="group">
	<svg class="ico sf-rule-ic">…</svg><span class="sf-rule-label">Checkpoint 3</span><span class="sf-rule-time">14:02</span>
	<span class="sf-rule-end"><!-- the end child --></span>
</div>
<!-- pin -->
<div class="sf sf-rule v-pin" data-id="main.pin" role="group">
	<span class="sf-rule-pill"><svg class="ico sf-rule-ic">…</svg><span class="sf-rule-label">Checkpoint 3</span><span class="sf-rule-time">14:02</span></span>
	<span class="sf-rule-end"><!-- the end child --></span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-rule` |
| 细线 | `.sf-rule::before`、`.sf-rule::after`（`.sf-rule.bare` 上隐藏 `::after`） |
| 无标签 | `.sf-rule.bare` |
| 变体 | `.sf-rule.v-note`、`.sf-rule.v-pin`；带框 note 为 `.sf-rule.v-note.framed` |
| 轨道（`pin`） | `.sf-rule.v-pin::before` |
| 标签 | `.sf-rule-label`（内部，可能变化） |
| 图标、时间、药丸、end 容器 | `.sf-rule-ic`、`.sf-rule-time`、`.sf-rule-pill`、`.sf-rule-end`（内部，可能变化） |
| 药丸颜色 | `.sf-rule-pill` 上的 `--pc`（强调色，或带色调时为 `--tc`） |

```lua
local ui = tern.ui

return {
	main = ui.col({ ui.text("today"), ui.rule("Yesterday"), ui.text("yesterday"), ui.rule(), ui.text("older") }),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-rule.light.png" srcset="../figures/elements-layout-rule.light.png 2x" alt="一条带标签的 rule，Yesterday 居中于两条细线之间；下方是一条无标签的通栏细线">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-rule.dark.png" srcset="../figures/elements-layout-rule.dark.png 2x" alt="一条带标签的 rule，Yesterday 居中于两条细线之间；下方是一条无标签的通栏细线">
</figure>

会话记录标记，"恢复"按钮作为带框 note 和 pin 的 `end` 子节点：

```lua
local ui = tern.ui

return {
	main = ui.col({
		ui.node("rule", { label = "Checkpoint 3", icon = "history", time = "14:02" }),
		ui.node("rule", { variant = "note", label = "Sarah joined the session", icon = "user", time = "14:01" }),
		ui.node("rule", { variant = "note", label = "Context compacted · 182k → 41k", icon = "warn", tone = "warning" }),
		ui.node("rule", {
			key = "note", variant = "note", label = "Checkpoint 3", icon = "history", time = "14:02",
			["end"] = "main.note.restore",
		}, {
			ui.button("Restore", { key = "restore", variant = "quiet", size = "sm", actions = { click = "restore:3" } }),
		}),
		ui.node("rule", {
			key = "pin", variant = "pin", label = "Checkpoint 3", icon = "history", time = "14:02",
			["end"] = "main.pin.restore",
		}, {
			ui.button("Restore", {
				key = "restore", variant = "quiet", size = "sm", icon = "undo", actions = { click = "restore:3" },
			}),
		}),
	}),
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-rule-marker.light.png" srcset="../figures/elements-layout-rule-marker.light.png 2x" alt="三条 line rule（Today；带 history 图标和 14:02 的 Checkpoint 3；带人形图标的 Sarah joined）、三行 note（一条加入事件，时间在右缘；一条 warning 色调的压缩；一条普通 note）、两行带 Restore 按钮的带框检查点行，以及竖直轨道上的三个药丸，第一个旁边有 Restore 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-rule-marker.dark.png" srcset="../figures/elements-layout-rule-marker.dark.png 2x" alt="三条 line rule（Today；带 history 图标和 14:02 的 Checkpoint 3；带人形图标的 Sarah joined）、三行 note（一条加入事件，时间在右缘；一条 warning 色调的压缩；一条普通 note）、两行带 Restore 按钮的带框检查点行，以及竖直轨道上的三个药丸，第一个旁边有 Restore 按钮">
<figcaption>rule 的三种变体：<code>line</code>、<code>note</code>（带 <code>end</code> 子节点时带框）和 <code>pin</code>。</figcaption>
</figure>

## `spacer`

一块固定高度的垂直空白（`flex: none`），`aria-hidden`。`row` 或 `col` 内的弹性空白，改用带 `grow = 1` 的空堆叠（见 [`row`](#row)）。Tern 自己负责区块及其部件之间的间距（`--sf-block-gap`、`--sf-inner-gap`）；只有节奏给不了的空白才用 spacer。

**构建方式：** `tern.ui.node("spacer", { size = "lg" })`（没有专用构建器）。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `size` | `"none"` \| `"xs"` \| `"sm"` \| `"md"` \| `"lg"` | `"md"` | 高度：0、2px、6px、12px、20px。加上 `sz-<value>` 类；未知值匹配不到规则，回落到基础 8px |

**子节点：** 无（忽略）。

**事件：** 自身没有。

**样式：**

```html
<div class="sf sf-spacer sz-md" data-id="main.4" aria-hidden="true"></div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-spacer` |
| 尺寸 | `.sf-spacer.sz-none` … `.sz-lg` |

```lua
local ui = tern.ui

return { main = ui.col({ ui.text("header"), ui.node("spacer", { size = "lg" }), ui.text("body") }) }
```

每种尺寸夹在两个徽标之间：

```lua
local ui = tern.ui

local cols = {}
for _, size in { "none", "xs", "sm", "md", "lg" } do
	table.insert(cols, ui.node("col", {}, {
		ui.badge(size, "accent"),
		ui.node("spacer", { size = size }),
		ui.badge(size, "accent"),
	}))
end
return { main = ui.node("row", { gap = "lg", align = "start" }, cols) }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-layout-spacer.light.png" srcset="../figures/elements-layout-spacer.light.png 2x" alt="五对上下堆叠的徽标，none、xs、sm、md、lg，每对之间的间距从 0 增长到 20 像素">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-layout-spacer.dark.png" srcset="../figures/elements-layout-spacer.dark.png 2x" alt="五对上下堆叠的徽标，none、xs、sm、md、lg，每对之间的间距从 0 增长到 20 像素">
</figure>

## 稳定钩子

`.sf-col`、`.sf-row`、`.sf-card`、`.sf-section`、`.sf-split`、`.sf-scroll`、`.sf-empty`、`.sf-rule`、`.sf-spacer`、`[data-id]`、`[data-role]`、`[data-tone]`、`[data-variant]`、`[data-dir]`、`[data-mark]`、`[data-href]` 以及区域的 `[data-surface]` 是稳定的。跟随属性的状态类（`gap-*`、`al-*`、`js-*`、`wrap`、`sz-*`、`collapsible`、`collapsed`、`selected`、`inset`、`bare`、`fade`、`stick`、`always`、`framed`、`over`、`v-note`、`v-pin`）跟随上文属性；`held`（split 的拖动）和 `can`（有可滚动内容的 scroll）跟随用户。内部部件上的类（`.sf-card-head`、`.sf-head`、`.sf-card-ic`、`.sf-chip`、`.sf-chev`、`.sf-card-body`、`.sf-more`、`.sf-section-head`、`.sf-section-body`、`.sf-split-*`、`.sf-scroll-*`、`.sf-empty-*`、`.sf-rule-label`、`.sf-rule-ic`、`.sf-rule-time`、`.sf-rule-pill`、`.sf-rule-end`）是 Tern 的结构：内部，可能随版本变化。见[视图样式](/notes/tern/styles/)和[支持的 CSS](/notes/tern/styles/css/)。
