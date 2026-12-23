---
title: "数据"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/data"
published: true
---

数据类元素展示结构化的值：键/值对、核心数字、表格、可展开收起的树，以及嵌在它们里面的小型内联小片（徽章、键帽、图标、头像、图片）、可翻阅的幻灯片，以及文件：在 Tern 的媒体查看器中，或作为附件。需要少量带标签的值用 `kv`，一个视图所围绕的少数几个数字用 `stats`，共享各列的行用 `table`（可用 `selectable` 选取、可排序、可用 `multi` 一次选多行），用户可开合的嵌套条目用 `tree`，把原始 JSON 值显示为可折叠树用 `json`，行、卡片和标题里面用 `badge`、`kbd`、`icon`，表示谁做了某事用 `avatar` 和 `avatars`，用户翻看的几张图片用 `carousel`，按路径显示磁盘上的文件（或其某个 git 版本）用 `media`，按地址显示实时网页用 `web`，消息携带或输入框即将发送的文件用 `attachment`。

| 元素 | 构建器 | 绘制 |
| --- | --- | --- |
| [`kv`](#kv) | `tern.ui.kv(items)` | 对齐的键/值网格，或一行内联的 `k v · k v` |
| [`stats`](#stats) | `tern.ui.stats(items)` | 一条平铺的统计瓦片条：标签、大号数值、副行 |
| [`table`](#table) | `tern.ui.table(cols, rows)` | 列网格，太窄时隐藏低优先级列；表头可排序；行可单选或多选并带选择栏；文本、徽章、按钮、迷你图和量表单元格 |
| [`tree`](#tree) | `tern.ui.tree(nodes)` | 带引导线和可转向箭头的展开树 |
| [`json`](#json) | `tern.ui.node("json", { value = … })` | JSON 值显示为可折叠树，带单行预览 |
| [`badge`](#badge) | `tern.ui.badge(text, tone)` | 按色调染色的药丸 |
| [`kbd`](#kbd) | `tern.ui.node("kbd", { keys = … })` | 带平台符号的键帽（`⌃` `⇧` `⏎`） |
| [`icon`](#icon) | `tern.ui.node("icon", { name = … })` | Tern 图标集中的一个图标 |
| [`avatar`](#avatar) | `tern.ui.node("avatar", { text = … })` | 人物、机器人或提供商的标识：种子渐变上的首字母、按色调染色的方圆瓦片、图标或图片，带状态点 |
| [`avatars`](#avatars) | `tern.ui.node("avatars", { items = … })` | 重叠的头像堆叠，带 `+N` 溢出小片和柔和标签 |
| [`image`](#image) | `tern.ui.node("image", { blob = … })` | PNG、JPEG、GIF、WebP 或 SVG 图片（动画会播放），子元素绘制在图片上；点击可缩放 |
| [`carousel`](#carousel) | `tern.ui.node("carousel", props, slides)` | 轨道上左右滑动的幻灯片：窥视与计数器，箭头和圆点，或胶片条 |
| [`media`](#media) | `tern.ui.node("media", { path = … })` | Tern 媒体查看器中按路径显示的文件（或其某个 git 版本）：图片和 SVG、3D 模型、PDF、视频、音频 |
| [`web`](#web) | `tern.ui.node("web", { url = … })` | 记录中按地址显示的实时网页：点击前保持被动，半分钟后转入空闲 |
| [`attachment`](#attachment) | `tern.ui.node("attachment", { name = … })` | 文件小片、缩略图瓦片或输入框药丸，带上传进度、错误和操作 |

每种元素也接受通用属性（`id`、`role`、`tone`、`actions`、`min`/`max` 等）：见 [Elements](/notes/tern/elements/)。每个节点是 `<tag class="sf sf-<kind>" data-id="<id>">`。稳定的样式钩子是 `.sf-<kind>`、`[data-id]`、`[data-role]`、`[data-tone]`，以及所在区域的 `[data-surface]`。下面列出的内部类（`.sf-kv-k`、`.sf-tbl-c` 等）是 Tern 的内部结构：记录它们是为了让你能设置样式，但它们属于内部实现，可能随版本变化。样式表与级联见 [Styling views](/notes/tern/styles/)。

除 `image`（其子元素绘制在图片上）和 `carousel`（其子元素就是幻灯片）之外，这些元素都不绘制子元素：`kv`、`stats`、`table`、`tree`、`json`、`badge`、`kbd`、`icon`、`avatar`、`avatars`、`media`、`web` 或 `attachment` 的子元素会被忽略。

## `kv`

键/值对列表。默认的 `grid` 布局是两列网格：键使用柔和的 `--t3` 颜色，不换行；值可在任意位置换行（`white-space: pre-wrap`）。键列的宽度等于源数据中最宽的键，以终端单元格计量（中文、日文、韩文等宽字符计为两格；在 [sans 区域](/notes/tern/protocol/surfaces/#open-and-close)中，则按绘制出来的最宽键计），因此即使长列表只挂载了其中一部分，值也能对齐。`inline` 布局把每一对都放在同一个换行行上，形如 `key value · key value`，一对内部不换行。

键和值都是 spans：一个字符串，或带样式标记的 span 列表（见 [Text](/notes/tern/elements/text/)）。

长网格布局的 `kv` 只挂载靠近可视区域的对；未挂载的对仍保留其在滚动高度中的位置。对在其文本变化时就地修补。复制整个视图仍会捕获每一对。

**构建：** `tern.ui.kv(items)`（见 [UI Builders](/notes/tern/reference/ui/#kv)），或 `tern.ui.node("kv", { items = { { k = …, v = … } }, layout = "inline" })`。构建器没有 `layout` 参数：在其结果上设置 `node.p.layout = "inline"`，或使用 `tern.ui.node`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ { k: Spans, v: Spans } }` | `{}` | 各对，按顺序。位置即身份：对没有 id |
| `layout` | `"grid"` \| `"inline"` | `"grid"` | `"inline"` 绘制一个换行行；其他任何值都是网格 |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效。

**样式：**

```html
<div class="sf sf-kv" data-id="…">            <!-- .inline with layout = "inline" -->
	<div class="sf-kv-item first">
		<span class="sf-kv-sep" aria-hidden="true">·</span>
		<div class="sf-kv-k">context</div>
		<div class="sf-kv-v">prod</div>
	</div>
	<div class="sf-kv-item">…</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-kv` |
| 内联布局 | `.sf-kv.inline` |
| 一对 | `.sf-kv-item`（内部，可能变化；网格中是占用 `.sf-kv` 各列的一行） |
| 第一对 | `.sf-kv-item.first`（内部；其分隔符被隐藏） |
| 键 | `.sf-kv-k`（内部，可能变化） |
| 值 | `.sf-kv-v`（内部，可能变化） |
| 内联对之间的 `·` | `.sf-kv-sep`（内部；网格中 `display: none`） |

网格设置 `column-gap: 14px` 和 `row-gap: 1px`。在记录中，Tern 内联写入 `grid-template-columns`（以 px 表示的最宽键，然后是 `minmax(0, 1fr)`），因此要更改键列的样式表需要 `!important` 或不同的 `column-gap`。键使用 `--t3`，内联分隔符使用 `--t4`（见 [Variables](/notes/tern/styles/variables/)）。

```lua
local ui = tern.ui

return ui.kv({
	{ "context", ui.span("prod", "error strong") },
	{ "namespace", "default" },
	{ "pods", ui.span("12 running", "success") },
})
```

一条内联摘要行：

```lua
local line = ui.kv({ { "branch", "main" }, { "ahead", "2" }, { "dirty", "yes" } })
line.p.layout = "inline"
return line
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-kv.light.png" srcset="../figures/elements-data-kv.light.png 2x" alt="一个 kv 网格，键 context、namespace 和 pods 在柔和的列中对齐，上方是一行内联 kv，内容为 branch main · ahead 2 · dirty yes">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-kv.dark.png" srcset="../figures/elements-data-kv.dark.png 2x" alt="一个 kv 网格，键 context、namespace 和 pods 在柔和的列中对齐，上方是一行内联 kv，内容为 branch main · ahead 2 · dirty yes">
<figcaption>网格布局（上）与内联布局（下）。</figcaption>
</figure>

## `stats`

一条平铺的统计瓦片条：一个页面所围绕的少数几个数字，每个数字上方是小标签，下方是可选的副行。这条带自身没有盒子：它绘制在承载它的东西上，因此永远不会显得像卡片里套卡片。瓦片从一开始就并排放置，各自占自己的宽度（14 个字符到 280px），彼此之间有发丝线；放不下时换行到更多行，而不是挤压。把它直接放在页面上、标题行正下方，最多四个瓦片，并且永远不要放进卡片里（[Designing Views](/notes/tern/guides/design/#page-structure)）；更多值请用 [`kv`](#kv) 或 [`table`](#table)。

**构建：** `tern.ui.stats(items)`（见 [UI Builders](/notes/tern/reference/ui/#stats)），或 `tern.ui.node("stats", { items = { { label = …, value = … } } })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ Stat }` | `{}` | 各瓦片，按顺序。位置即身份：瓦片没有 id |

`Stat` 字段：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `label` | Spans | `""` | 这个数字是什么（`Error rate`） |
| `value` | Spans | `""` | 数字及其单位（`0.42%`、`182 ms`） |
| `sub` | Spans | 无 | 数值下的一行：对比或时间窗口（`last 15 min`、`2 degraded`） |
| `tone` | tone | 无 | 用该色调的颜色（`--tc`）给数值着色，用于需要注意的值 |
| `title` | string | 无 | 瓦片的工具提示 |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效（作用于整条带）。

复制视图时，各瓦片写在一行上，每个为 `label: value (sub)`，以 `  ·  ` 连接。

**样式：**

```html
<div class="sf sf-stats" data-id="main.overview" role="list">
	<div class="sf-stat" data-tone="warning" role="listitem" title="…">
		<div class="sf-stat-label">Error rate</div>
		<div class="sf-stat-value">0.42%</div>
		<div class="sf-stat-sub">last 15 min</div>   <!-- only with a sub -->
	</div>
	<div class="sf-stat" role="listitem">…</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点（条带） | `.sf-stats` |
| 一个瓦片 | `.sf-stat`（内部，可能变化） |
| 标签 / 数值 / 副行 | `.sf-stat-label`、`.sf-stat-value`、`.sf-stat-sub`（内部，可能变化） |
| 有色调的瓦片 | `.sf-stat[data-tone]`（内部；其数值取 `--tc`） |

条带是一个换行的 flex 行，无内边距、背景或环形边框，换行行之间相距 `12px`。瓦片为 `min-width: 14ch`、`max-width: 280px`、`padding: 0 28px 0 16px`，左侧有一条 `--l2` 发丝线。条带提前 17px 起始（`margin-left: -17px`）并把超出部分裁掉（`clip-path`），这样每行第一个瓦片就能与其上方文本对齐，且不带发丝线。标签和副行为 `12px/16px` 无衬线体，颜色 `--t3`（标签字重 500），以省略号截断；数值为 `550 22px/30px` 无衬线体，颜色 `--t1`，使用等宽数字和 `-0.02em` 字距。

```lua
local ui = tern.ui

return ui.stats({
	{ label = "Services", value = "24", sub = "2 degraded" },
	{ label = "Error rate", value = "0.42%", tone = "warning", sub = "last 15 min" },
	{ label = "p95 latency", value = "182 ms" },
	{ label = "Deploys today", value = "7", sub = "1 rolled back" },
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-stats.light.png" srcset="../figures/elements-data-stats.light.png 2x" alt="页面上由发丝线分隔的四瓦片平铺条：Services 24，下方是 2 degraded；Error rate 0.42% 呈琥珀色，下方是 last 15 min；p95 latency 182 ms；Deploys today 7，下方是 1 rolled back；再下方是同一条带在 300px 时换行为两行，每行开头都对齐">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-stats.dark.png" srcset="../figures/elements-data-stats.dark.png 2x" alt="页面上由发丝线分隔的四瓦片平铺条：Services 24，下方是 2 degraded；Error rate 0.42% 呈琥珀色，下方是 last 15 min；p95 latency 182 ms；Deploys today 7，下方是 1 rolled back；再下方是同一条带在 300px 时换行为两行，每行开头都对齐">
<figcaption>条带在 560px 与 300px 时的样子，放不下的瓦片换到第二行。</figcaption>
</figure>

## `table`

命名列之下的行网格，带小号无衬线表头和行间发丝线。行以 `id` 为键，因此单元格变化的行就地修补，其余行保持挂载。设了 `selectable` 后行可点选，如同原生应用的表格；表头可排序，设了 `multi` 后用户可一次选中多行统一操作；单元格可放置带状态点或图标的文本、徽章、小按钮、迷你图或量表。单元格以区域字体绘制：在 [              ](/notes/tern/protocol/surfaces/#open-and-close) 区域中是无衬线（标记 `mono` 的列加等宽数字）。

**列宽。** Tern 测量每列的自然宽度：其最宽单元格（以单元格字体的单元格计；中文、日文、韩文等宽字符计两格；量表或迷你图单元格计 8 格，按钮单元格为其标签加内边距）加上 14px 单元格内边距，或其表头按绘制宽度计，取较宽者。当各列放不下表格宽度时，列会隐藏，`priority` 最低者先隐藏（缺省 priority 为 `0`；并列时先隐藏最右列），直到剩余列放得下或只剩一列。此项测试中，`grow` 列至多按 24 个字符宽计：过长的 `grow` 列会截断其单元格，而不是把其他列挤出去。剩余宽度按份额比例分给 `grow` 列；没有任何 `grow` 列时表格保持自然宽度。当可见列仍溢出时，`grow` 列先让出宽度（每列降到 24 个字符），随后所有列按比例收缩。表格尺寸变化时重新计算。

**截断。** 单元格从不换行。当它比所在列宽时，按该列的 `truncate` 以省略号截断：`end` 保留开头（`abcd…`，按 CSS `text-overflow`），`start` 保留结尾（`…wxyz`），`middle` 保留两端（路径先丢弃目录）。

**单元格。** 单元格是 spans（字符串或 span 列表），或以下表格之一：

| 单元格 | 绘制 |
| --- | --- |
| `{ text = …, dot = tone }` | 文本，前面是一个 6px 的色调颜色状态点 |
| `{ text = …, icon = name, tone = tone }` | 文本，前面是一个 12px 图标，用色调颜色（无色调时 `--t3`） |
| `{ badge = { text, tone? } }` | 一个 [`badge`](#badge)，高 18px |
| `{ button = { text, act, … } }` | `sm` 尺寸的 [        ](/notes/tern/elements/input/#button) |
| `{ spark = { values, … } }` | 文本高度的迷你图，按 [       ](/notes/tern/elements/motion/#chart) 元素绘制 `spark` 的方式绘制 |
| `{ meter = { … } }` | 横跨单元格的细条，读法与 [       ](/notes/tern/elements/motion/#meter) 元素对相同属性的解释一致 |

迷你图和量表自然宽度为 8 格，在 `grow` 列中随列宽伸展。悬停带 `title` 的单元格会显示它。一切都在行的固定高度内，行永不增高。

**可选取行。** 设 `selectable = true` 后行接受指针：悬停时染成 `--l1` 并显示手形指针；单击发送 `select`，双击发送 `activate`，二者均以表格 id 作为 `id`、行 `id` 作为 `item`。选择状态由你维护：把行的 id 作为 `selected` 发回去，行会绘制在中性选择底板上，无强调色染层也无前置竖条（如同选中的 [      ](/notes/tern/elements/lists/#item) 行）。`selected` 变化时，若表格在屏内，该行会滚动进入视野（最近的滚动容器移动）；表格已滚出视野则保持不动，因此从别处设置的选择不会把页面拉回它那里。`selected` 在没有 `selectable` 时也能绘制，适合只通过键盘移动的选择。带 `disabled` 的行淡化为 `--t4` 且不发送任何东西：无 `select`、无 `activate`、无菜单。

**排序。** Tern 绘制，顺序由程序决定：Tern 从不自行重排行。给某列设 `sortable = true`，给表格设 `sort = { col, dir }`。排序列的表头用强调色绘制箭头，`"desc"` 朝下、`"asc"` 朝上；其他可排序表头悬停时显示淡淡的箭头。点击可排序表头即按它排序：若已按它排则反向，否则升序。箭头立即转向，表格发送 `action` `sort`，`value = { col, dir }`。你把行排序后重新发送，并把 `sort` 设为你排序的依据。你发送的 `sort` 仅在与上次发送的不同时才盖过用户的点击，因此一个只改其他内容的帧不会移动用户放置的箭头。

**多选行。** 当用户对多行做同样的事情（重启服务、删除分支、导出运行记录）时用 `multi`。`selectable` / `selected` 留给详情面板展示的那一行；二者可以组合（选中行是光标，多选行是集合）。设 `multi = true` 后，点击行会选中它，若已选中则取消；shift 点击会选中上次点击的行与本行之间的所有可用行。每次变化都发送 `change`，`value` 为按选取顺序排列的已选 id。禁用的行不能通过点击或表头复选框选取。选取同样由你维护：`picked` 设置它们，且与 `sort` 一样，仅在与上次发送的不同时才盖过用户的点击（比如在删除之后发送它）。双击仍发送 `activate`（其第二次点击不影响选取），在同时 `selectable` 的表格上，单击会在 `change` 之后发送 `select`。

外观由 `variant` 决定：

- `"check"`（默认）：一列前置复选框，表头框为三态（所有可用行都被选取时打勾，部分被选取时为短横线，或 `picked` 含有行中不存在的 id 时也是短横线），被选取的行绘制在中性选择底板上。点击表头框会选取所有可用行，全部被选取后则一个也不选。
- `"bar"`：无复选框。被选取的行仅使用中性选择底板，排序列的表头以强调色药丸呈现，其下整列带淡淡的染色。适合键盘驱动的紧凑表格。

**选择栏。** 有行被选取期间，最后一行下方显示一条栏："*N* selected"（已选 *N* 项），随后是 `hint`（柔和色，位于一个点之后：你的程序使用的按键）、`bar` 按钮以及末尾带 Esc 键帽的 Clear。`bar` 按钮发送 `action`，带其 `act` 和 `value`（已选 id）；Clear 取消所有行并发送 `change` 值为 `{}`。Esc 键帽只是提示：按键会发给你的程序，由它在 Esc 时清除 `picked`。

**行操作。** 按钮单元格的点击发送 `action`，带其 `act` 和行作为 `item`，且不会选中该行。行的 `menu` 列出右键操作，各以同样方式发送，其后是 Copy row（复制行：该行的各单元格，制表符分隔）。这些来自表格节点，因此一个处理器即可服务所有行。

**时长。** 没有经过时间的单元格：把时长写成文本（`4m 12s`），随它增长重新发送视图；差分视图只修补变化的单元格。[         ](/notes/tern/elements/motion/#elapsed) 元素用于表格之外。

**长表格。** 长表格只挂载靠近可视区域的行（行有固定步长：一行加 6px，行高取区域的：sans 区域为 18px）；未挂载的行仍保留其在滚动高度中的位置。复制整个视图仍会捕获每一行。

**空状态。** 没有行时，`empty` 以柔和色居中显示在表头之下：说明为什么没有内容（“没有匹配此筛选的服务”）。

**构建：** `tern.ui.table(cols, rows, opts?)`，量表单元格用 `tern.ui.meter_cell` / `tern.ui.meter_parts_cell`（见 [UI Builders](/notes/tern/reference/ui/#table)），或 `tern.ui.node("table", { cols = …, rows = … })`。以单元格列表形式交给构建器的行会得到 id `r0`、`r1`、…；以 `{ id = …, cells = … }` 形式给出则获得在重排后仍然稳定的 id，可选取表格需要这一点。`opts` 接受 `selectable`、`selected` 和 `empty`；排序和多选需用节点形式。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `cols` | `{ Col }` | `{}` | 各列，从左到右。没有 `id` 的条目被跳过 |
| `rows` | `{ Row }` | `{}` | 各行，从上到下。没有 `id`，或 `id` 已被使用的行被跳过 |
| `selectable` | boolean | `false` | 行接受点击：悬停染色、指针、单击 `select`、双击 `activate` |
| `selected` | string | 无 | 绘制为选中态的行 `id`（class `sel`，`aria-selected="true"`）；表格在屏内时其变化会把该行带入视野 |
| `empty` | Spans | 无 | 无行时显示，柔和色居中 |
| `sort` | `{ col: string, dir: "asc" \| "desc" }` | 无 | 行排序依据的列，绘制带箭头（`"desc"` 以外的 `dir` 读作 `"asc"`）。变化时盖过用户最近一次表头点击 |
| `multi` | boolean | `false` | 行可一次多选：单击切换一行，shift 点击选取一段，每次变化发送 `change` |
| `picked` | `{ string }` | `{}` | 被选取行的 id（配合 `multi`）。行中不存在的 id 会被保留并计入。变化时盖过用户的点击 |
| `variant` | `"check"` \| `"bar"` | `"check"` | 多选与排序的外观（见下）。其他值读作 `"check"` |
| `bar` | `{ BarAction }` | `{}` | 选择栏中的按钮，从左到右 |
| `hint` | Spans | 无 | 选择栏中计数之后的柔和文本，例如程序使用的按键 |

`Col` 字段：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `id` | string | 必填 | 该列单元格在各行 `cells` 中的键 |
| `head` | Spans | 无 | 表头文本。只有当某列有非空 `head` 时表头行才存在 |
| `align` | `"start"` \| `"center"` \| `"end"` | `"start"` | 表头与单元格的文本对齐；数字用 `"end"`。其他值读作 `"start"` |
| `truncate` | `"end"` \| `"start"` \| `"middle"` | `"end"` | 放不下的单元格从哪里截断 |
| `priority` | number | `0` | 表格太窄时数值越低越先隐藏。把最高的给 `grow` 列，其次数字列，迷你图和次要列最低 |
| `grow` | number | `0` | 剩余宽度的份额；`0` 或更小永不增长。给一列即可，即主文本列：给数字、迷你图、徽章或按钮列，剩余宽度只会留下空隙。在网格（行 × 类列）中，给每个值列 `1`，行标签列不给 |
| `mono` | boolean | `false` | 用于 id、哈希、版本、大小、时间：单元格按标识符绘制，在区域字体中使用等宽数字。每个 `"end"` 列无论如何都使用等宽数字 |
| `sortable` | boolean | `false` | 其表头接受点击并发送 `action` `sort` |

`Row` 字段：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `id` | string | 必填 | 行身份，表内唯一（显示为 `data-key`）；其事件的 `item` |
| `cells` | `{ [colId]: Cell }` | `{}` | 每列 id 一个单元格：`Spans`、`TextCell`、`BadgeCell`、`ButtonCell`、`SparkCell` 或 `MeterCell`。缺失的单元格为空；不匹配任何列的键被忽略 |
| `disabled` | boolean 或 string | `false` | 把行淡化为 `--t4`；它不发送事件也没有菜单。字符串是原因，作为行的工具提示显示，替代 `title` |
| `menu` | `{ string }` | 无 | 行的右键操作，各以 `action` 发送并以行作为 `item`；其后是 Copy row |
| `title` | string | 无 | 行的工具提示 |

`TextCell` 是 `{ text = Spans, dot?, icon?, tone?, title? }`：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | Spans | `""` | 单元格文本 |
| `dot` | tone | 无 | 文本前一个 6px 的色调颜色点 |
| `icon` | icon name | 无 | 文本前一个 12px 的[图标](#icon-names)（取代点） |
| `tone` | tone | 无 | 图标的颜色；无色调时 `--t3` |
| `title` | string | 无 | 单元格的工具提示 |

`BadgeCell` 是 `{ badge = { text, tone?, title? } }`：一个带该文本、色调和工具提示的 [`badge`](#badge)，高 18px。

`ButtonCell` 是 `{ button = { text, act, icon?, keys?, variant?, disabled? } }`：`size = "sm"` 的 [        ](/notes/tern/elements/input/#button)。`act` 是其点击发送的操作（未设时为 `"click"`）；`icon`、`keys`、`variant` 和 `disabled` 的读法同 `button` 元素。

`BarAction` 是 `{ act, text?, icon?, keys?, variant?, disabled?, title? }`：选择栏中 `size = "sm"` 的 [        ](/notes/tern/elements/input/#button)。`act` 是其点击发送的操作（未设时为 `"click"`）；其余读法同 `button` 元素。禁用或忙状态的按钮不发送任何东西。

形状不同的单元格表格绘制其 `text`（或其内部那个表格的 `text`）；数字和布尔值按字面绘制。

`SparkCell` 是 `{ spark = { values, tone?, min?, max?, title? } }`：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `values` | `{ number }` | `{}` | 各数据点，最旧的在前 |
| `tone` | tone | `accent` | 线条颜色 |
| `min`, `max` | number | 各值的范围 | 值域，使各行共享同一标尺 |
| `title` | string | 无 | 单元格的工具提示 |

`MeterCell` 是 `{ meter = { … } }`：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | number | `parts` 之和，否则未知 | 填充，限制在 0–1。`value` 和 `parts` 都没有时为空条并标记 `.unknown` |
| `parts` | `{ { value, token, label?, hatch? } }` | 无 | 从左堆叠的填充；各值会被限制使其总和至多为 1。`token` 是主题颜色令牌（`success`、`error`、`toolDiffAdded` 等），`label` 在工具提示中命名该部分，`hatch = true` 给它加斜纹 |
| `thresholds` | `{ warn: number?, bad: number? }` | 无 | 达到 `warn` 时设 `data-level="warn"`，达到 `bad` 时设 `"bad"`，为填充着色 |
| `tone` | tone | 无 | 给填充着色：`neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user` 之一；其他值被忽略 |
| `title` | string | 有标签的部分 | 工具提示；未设时为有标签的部分及其份额（`used 42% · cache 8%`） |

**变体。**

| `variant` | 被选取的行 | 排序列 | 用途 |
| --- | --- | --- | --- |
| `"check"` | 前置复选框列，其上是三态表头框；被选取的行使用中性选择底板 | 表头为 `--t1` 配强调色箭头 | 大多数表格：选取可见且易发现 |
| `"bar"` | 仅中性选择底板；无复选框 | 表头为强调色药丸，列带淡淡染色 | 用户用键盘驱动的紧凑表格 |

**子元素：** 无（忽略）。

**事件：** 设了 `selectable` 时，单击行（不点按钮单元格）和双击：

```lua
{ ev = "select", id = "main.services", item = "api-gateway" }
{ ev = "activate", id = "main.services", item = "api-gateway" }
```

按钮单元格或行 `menu` 条目：

```lua
{ ev = "action", id = "main.services", act = "promote", item = "api-gateway" }
```

可排序表头的点击，及其请求的顺序：

```lua
{ ev = "action", id = "main.services", act = "sort", value = { col = "age", dir = "asc" } }
```

设了 `multi` 时，行点击、shift 点击、表头框或 Clear 发送选取（按选取顺序；Clear 后为 `{}`），`bar` 按钮发送其 `act` 和选取：

```lua
{ ev = "change", id = "main.services", value = { "billing", "web" } }
{ ev = "action", id = "main.services", act = "restart", value = { "billing", "web" } }
```

`id` 是表格节点，`item` 是行的 `id`。禁用的行既不发 `select` 也不发 `activate`；禁用的按钮单元格不发送任何东西。在同时 `multi` 且 `selectable` 的表格上，行点击在 `change` 之后发送 `select`。在以 [              ](/notes/tern/protocol/surfaces/#open-and-close) 关闭或打开的表面上，表头、行、表头框和选择栏绘制但既不切换也不发送。其余情况下 `actions` 与任意节点上一样有效。

**键盘：** 行从不获得焦点；按键发给你的程序，由程序通过属性驱动表格：Space 用 `picked`（切换光标行）、⌘A（全选）和 Esc（清空），↑/↓ 的光标行用 `selected`，排序按键用 `sort`。在 `hint` 中写明这些按键，让用户能找到。

**样式：**

```html
<div class="sf sf-table selectable" data-id="…">
	<div class="sf-tbl" role="table" aria-rowcount="3">
		<div class="sf-tbl-row head" role="row" aria-rowindex="1">
			<div class="sf-tbl-h" role="columnheader">Pod</div>
			<div class="sf-tbl-h ta-end" role="columnheader">CPU</div>
			<div class="sf-tbl-h off" role="columnheader">Memory</div>   <!-- hidden by priority -->
		</div>
		<div class="sf-tbl-body" role="rowgroup">
		<div class="sf-tbl-row sel" role="row" aria-rowindex="2" aria-selected="true" data-key="api">
			<div class="sf-tbl-c c-text" role="cell">
				<span class="sf-tbl-dot" data-tone="success"></span><span class="sf-tbl-t">api-7d9f</span>
			</div>
			<div class="sf-tbl-c ta-end mono" role="cell">120m</div>
			<div class="sf-tbl-c c-btn" role="cell">
				<button class="sf-button" data-variant="primary" data-size="sm" data-act="promote">…</button>
			</div>
			<div class="sf-tbl-c meter off" role="cell">
				<div class="sf-meter" data-style="bar" data-size="sm" data-level="warn" data-tone="…"
					role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="72" title="…">
					<div class="sf-mt-track"><div class="sf-mt-fill"></div></div>
				</div>
			</div>
		</div>
		<div class="sf-tbl-row last" role="row" aria-rowindex="3" data-key="worker">…</div>
		</div>
	</div>
	<div class="sf-tbl-probe" aria-hidden="true">…</div>   <!-- hidden, measured for sizing -->
</div>
```

带排序列的 `multi` 表格：

```html
<div class="sf sf-table multi" data-variant="check" data-id="…">
	<div class="sf-tbl" role="table" aria-multiselectable="true" aria-rowcount="5">
		<div class="sf-tbl-row head" role="row" aria-rowindex="1">
			<div class="sf-tbl-h c-check" role="columnheader">
				<span class="cbx mixed" role="checkbox" aria-checked="mixed" aria-label="Select all rows">…</span>
			</div>
			<div class="sf-tbl-h sortable sorted" role="columnheader" data-col="name" aria-sort="descending">
				<span class="sf-tbl-hw"><span class="sf-tbl-hl">Service</span><span class="sf-tbl-sort">…</span></span>
			</div>
			<div class="sf-tbl-h" role="columnheader" data-col="status">Status</div>
		</div>
		<div class="sf-tbl-body" role="rowgroup">
			<div class="sf-tbl-row picked" role="row" aria-selected="true" data-key="billing">
				<div class="sf-tbl-c c-check" role="cell"><span class="cbx on" role="checkbox" aria-checked="true">…</span></div>
				<div class="sf-tbl-c sorted" role="cell">billing</div>
				…
			</div>
		</div>
	</div>
	<div class="sf-tbl-probe" aria-hidden="true">…</div>
	<div class="sf-tbl-bar" role="toolbar" aria-label="Selection">
		<span class="sf-tbl-count">2 selected</span><span class="sf-tbl-sep">·</span><span class="sf-tbl-hint">…</span>
		<div class="sf-tbl-acts"><button class="sf-button" data-size="sm" data-act="restart">…</button></div>
		<button class="sf-button sf-tbl-clear" data-variant="quiet" data-size="sm" data-act="clear">Clear <span class="sf-kbd kbds">…</span></button>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-table` |
| 网格 | `.sf-tbl`（内部，可能变化） |
| 表头行 / 一行 | `.sf-tbl-row.head` / `.sf-tbl-row`（内部；占用 `.sf-tbl` 各列的一行） |
| 表头以下的行 | `.sf-tbl-body`（内部，可能变化） |
| 按 id 取行 | `.sf-tbl-row[data-key='api']`（内部） |
| 最后一行 | `.sf-tbl-row.last`（内部；其单元格去掉发丝线） |
| 表头单元格 / 单元格 | `.sf-tbl-h` / `.sf-tbl-c`（内部，可能变化） |
| 对齐的单元格 | `.ta-center`、`.ta-end`（内部） |
| 隐藏列 | `.sf-tbl-h.off`、`.sf-tbl-c.off`（内部；`display: none`） |
| 量表单元格 | `.sf-tbl-c.meter`（内部）；其条 `.sf-meter`、`.sf-mt-track`、`.sf-mt-fill`、`.sf-mt-part` |
| 量表层级 / 色调 | `.sf-meter[data-level='warn' \| 'bad']`、`.sf-meter[data-tone]`、`.sf-meter.unknown` |
| 可选取表格 | `.sf-table.selectable` |
| 选中 / 禁用行 | `.sf-tbl-row.sel`（`[aria-selected='true']`）、`.sf-tbl-row.dis`（`[aria-disabled='true']`）（内部） |
| 多选表格 / 其外观 | `.sf-table.multi`、`.sf-table[data-variant='check' \| 'bar']` |
| 可排序 / 已排序表头 | `.sf-tbl-h.sortable`、`.sf-tbl-h.sorted`（`.asc` 升序；`[aria-sort]`） |
| 表头标签和箭头 | `.sf-tbl-hw`（标签和箭头；`bar` 中的药丸）、`.sf-tbl-hl`、`.sf-tbl-sort`（内部，可能变化） |
| 排序列的单元格 | `.sf-tbl-c.sorted`（内部） |
| 被选取的行 | `.sf-tbl-row.picked`（`[aria-selected='true']`）（内部） |
| 复选框列 | `.sf-tbl-h.c-check`、`.sf-tbl-c.c-check`；框是组件库的 `.cbx`（`.on`、`.mixed`）（内部） |
| 选择栏 | `.sf-tbl-bar`（无选取时 `.sf-hidden`）：`.sf-tbl-count`、`.sf-tbl-sep`、`.sf-tbl-hint`、`.sf-tbl-acts .sf-button`、`.sf-tbl-clear`（内部，可能变化） |
| `mono` 列单元格 | `.sf-tbl-c.mono`（内部） |
| 文本单元格 | `.sf-tbl-c.c-text`：其点 `.sf-tbl-dot[data-tone]` 或图标 `.sf-tbl-ic[data-tone]`，然后是其文本 `.sf-tbl-t`（内部，可能变化） |
| 徽章、按钮、迷你图单元格 | `.sf-tbl-c.c-badge .sf-badge`、`.sf-tbl-c.c-btn .sf-button`、`.sf-tbl-c.c-spark .sf-chart`（内部，可能变化） |
| 空状态行 | `.sf-tbl-empty`（内部，可能变化；有行时 `.sf-hidden`） |
| 宽度探针 | `.sf-tbl-probe`（内部；永不可见，不要为它设置样式） |

单元格为 `padding: 3px 7px`，带 `var(--l1)` 发丝线（`box-shadow: inset 0 -1px 0`）；表头单元格高 24px，`500 11.5px` 无衬线体，颜色 `--t3`，下方是 `var(--l2)` 发丝线。网格向两侧各超出节点 7px，使单元格文本与周围文本对齐。列宽是 Tern 设置的内联 `grid-template-columns`；调整单元格内边距要谨慎，因为尺寸计算假设每格 14px。`:nth-child` 之类的行选择器只计入视口附近挂载的行：改用 `[data-key]` 或 `.last` 定位。选中行是强调色 10%（深色 16%），前缘有 `inset 2px 0 0 var(--accent)` 竖条（画在行上，列隐藏时仍在）；悬停的可选取行是 `--l1`。被选取的行是强调色 8%（深色 14%）。二者在设置了 `--row-cur` 的主题下读作 `--row-cur`。`bar` 在被选取的行上加 `inset 2px 0 0 var(--accent)`。复选框列是数据列之前一条固定 30px 的轨道，因此优先级只隐藏数据列。选择栏在 `var(--l2)` 发丝线之下，`500 12px` 无衬线体，以短淡入出现。

```lua
local ui = tern.ui

local pods = {
	{ name = "api-7d9f8c6b5-x2kqp", cpu = 120, mem = 0.42 },
	{ name = "worker-5c8d7f9b4-m7lzt", cpu = 860, mem = 0.76 },
	{ name = "scheduler-6b9c4d8f7-qq8rn", cpu = 35, mem = 0.93 },
}
local rows = {}
for i, pod in pods do
	rows[i] = {
		id = pod.name,
		cells = {
			name = pod.name,
			cpu = string.format("%dm", pod.cpu),
			mem = { meter = {
				value = pod.mem,
				thresholds = { warn = 0.7, bad = 0.9 },
				title = string.format("%d%% of 2Gi", math.floor(pod.mem * 100)),
			} },
		},
	}
end
return ui.node("table", {
	cols = {
		{ id = "name", head = "Pod", grow = 1, truncate = "middle", priority = 3 },
		{ id = "cpu", head = "CPU", align = "end", priority = 1 },
		{ id = "mem", head = "Memory", grow = 1, priority = 2 },
	},
	rows = rows,
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-table.light.png" srcset="../figures/elements-data-table.light.png 2x" alt="pod 表格两次：全宽时有 Pod、CPU 和 Memory 列及蓝色、琥珀色、红色的量表条；300px 宽时 CPU 列被隐藏">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-table.dark.png" srcset="../figures/elements-data-table.dark.png 2x" alt="pod 表格两次：全宽时有 Pod、CPU 和 Memory 列及蓝色、琥珀色、红色的量表条；300px 宽时 CPU 列被隐藏">
<figcaption>同一表格在 560px 和 300px：CPU（priority 1）最先隐藏。条越过了 <code>warn</code> 和 <code>bad</code> 阈值。</figcaption>
</figure>

一个 `font = "sans"` 打开的块中、包含每种单元格类型的服务表格。该块把选择保存在其状态中，并通过其 `key` 处理器用 ↑/↓ 移动它。旁边没有详情卡片时，每个 waiting 行都有 Promote 按钮且只有选中行的是 `primary`（带其 `p` 键），因此屏幕上始终只有一个 primary；有详情卡片时，primary 移到卡片的头部，行不再携带（[Designing Views](/notes/tern/guides/design/#tables)）：

```lua
local ui = tern.ui

local TONE = { live = "success", degraded = "warning", down = "error", waiting = "pending" }

local function services(state)
	local rows = {}
	for i, s in state.services do
		local promote = nil
		if s.state == "waiting" then
			promote = { text = "Promote", act = "promote" }
			if s.name == state.selected then
				promote.variant, promote.keys = "primary", { "p" }
			end
		end
		rows[i] = {
			id = s.name,
			menu = { "logs", "restart" },
			disabled = s.state == "down" and "Restarting" or nil,
			cells = {
				name = { text = s.name, dot = TONE[s.state] },
				state = { badge = { text = s.state, tone = TONE[s.state] } },
				version = s.version,
				p95 = s.p95 .. " ms",
				trend = { spark = { values = s.latency, min = 0 } },
				act = promote and { button = promote } or "",
			},
		}
	end
	return ui.node("table", {
		key = "services",
		selectable = true,
		selected = state.selected,
		empty = "No services",
		cols = {
			{ id = "name", head = "Service", grow = 1, truncate = "middle", priority = 9 },
			{ id = "state", head = "State", priority = 6 },
			{ id = "version", head = "Version", mono = true, priority = 2 },
			{ id = "p95", head = "p95", align = "end", mono = true, priority = 7 },
			{ id = "trend", head = "Latency", priority = 1 },
			{ id = "act", align = "end", priority = 8 },
		},
		rows = rows,
	})
end

-- event(state, ev, cx)
if ev.ev == "select" and ev.id == "main.services" then
	state.selected = ev.item
elseif ev.ev == "action" and ev.act == "promote" then
	promote(state, ev.item)
end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-table-rows.light.png" srcset="../figures/elements-data-table-rows.light.png 2x" alt="一个五个服务的 sans 表格：名字在绿色、琥珀色、两个紫罗兰色和一个红点之后，状态徽章、版本和右对齐的延迟、迷你图，两个 waiting 行上有小的 Promote 按钮；选中行有强调色染色、左缘一条竖条和一个带 P 键帽的渐变 Promote 按钮，另一个是普通按钮，down 行被淡化">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-table-rows.dark.png" srcset="../figures/elements-data-table-rows.dark.png 2x" alt="一个五个服务的 sans 表格：名字在绿色、琥珀色、两个紫罗兰色和一个红点之后，状态徽章、版本和右对齐的延迟、迷你图，两个 waiting 行上有小的 Promote 按钮；选中行有强调色染色、左缘一条竖条和一个带 P 键帽的渐变 Promote 按钮，另一个是普通按钮，down 行被淡化">
<figcaption>点、徽章、标识符、迷你图和按钮单元格，<code>selected</code> 落在一个 waiting 行上（其按钮是视图中唯一的 primary），另有一个 <code>disabled</code> 行。</figcaption>
</figure>

一个服务表格，用户对其排序并重启或一次删除多个服务。程序把排序和选取保存在其状态中，自己排行，想改变选取时发送 `picked`：

```lua
local ui = tern.ui

local function services(state)
	local rows = {}
	for i, s in state.services do
		rows[i] = {
			id = s.name,
			disabled = s.locked and "locked by a deploy" or nil,
			cells = {
				name = s.name,
				status = { text = s.status, dot = s.tone },
				age = s.age,
			},
		}
	end
	return ui.node("table", {
		key = "services",
		multi = true,
		picked = state.picked,
		sort = state.sort, -- { col = "name", dir = "desc" }
		bar = {
			{ act = "restart", text = "Restart", icon = "refresh" },
			{ act = "delete", text = "Delete", variant = "danger" },
		},
		cols = {
			{ id = "name", head = "Service", grow = 1, mono = true, sortable = true, priority = 9 },
			{ id = "status", head = "Status", sortable = true, priority = 5 },
			{ id = "age", head = "Updated", align = "end", mono = true, sortable = true, priority = 7 },
		},
		rows = rows,
	})
end

-- event(state, ev, cx)
if ev.ev == "action" and ev.act == "sort" then
	state.sort = ev.value -- then sort state.services by it
elseif ev.ev == "change" and ev.id == "main.services" then
	state.picked = ev.value
elseif ev.ev == "action" and ev.act == "restart" then
	restart(state, ev.value) -- keep or clear state.picked
end
```

TSX（TypeScript SDK）中的相同示例：

```tsx
<table
   key="services"
   multi
   picked={picked}
   sort={sort}
   onChange={(ev) => setPicked(ev.value)}
   bar={[
      { act: 'restart', text: 'Restart', icon: 'refresh' },
      { act: 'delete', text: 'Delete', variant: 'danger' },
   ]}
   onAction={{
      sort: (ev) => setSort(ev.value),
      restart: (ev) => restart(ev.value),
      delete: (ev) => remove(ev.value),
   }}
   cols={[
      { id: 'name', head: 'Service', grow: 1, mono: true, sortable: true, priority: 9 },
      { id: 'status', head: 'Status', sortable: true, priority: 5 },
      { id: 'age', head: 'Updated', align: 'end', mono: true, sortable: true, priority: 7 },
   ]}
   rows={rows}
/>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-table-sort.light.png" srcset="../figures/elements-data-table-sort.light.png 2x" alt="一个四个服务的 sans 表格，按 Service 降序排序，表头旁有朝下的强调色箭头：一个复选框列，其表头框显示短横线，billing 和 web 被勾选并染上强调色，状态点和文字，右对齐的时长；行下方一条栏写着 2 selected，一个带图标的 Restart 按钮，一个红色 Delete 按钮，最右边是带 Esc 键帽的 Clear">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-table-sort.dark.png" srcset="../figures/elements-data-table-sort.dark.png 2x" alt="一个四个服务的 sans 表格，按 Service 降序排序，表头旁有朝下的强调色箭头：一个复选框列，其表头框显示短横线，billing 和 web 被勾选并染上强调色，状态点和文字，右对齐的时长；行下方一条栏写着 2 selected，一个带图标的 Restart 按钮，一个红色 Delete 按钮，最右边是带 Esc 键帽的 Clear">
<figcaption><code>variant = "check"</code>：四行中被选取两行，因此表头框为混合态；选择栏承载 <code>bar</code> 操作。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-table-sort-bar.light.png" srcset="../figures/elements-data-table-sort-bar.light.png 2x" alt="同样的服务但无复选框，按 Updated 降序：Updated 表头在淡强调色药丸中带朝下箭头，其列带淡淡染色；billing 和 web 被染色且左缘有强调色竖条；状态文字为绿色、红色和灰色；下方是 2 selected · Space 选取，⌘A 全选，⏎ 对所选执行操作，以及带 Esc 键帽的 Clear">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-table-sort-bar.dark.png" srcset="../figures/elements-data-table-sort-bar.dark.png 2x" alt="同样的服务但无复选框，按 Updated 降序：Updated 表头在淡强调色药丸中带朝下箭头，其列带淡淡染色；billing 和 web 被染色且左缘有强调色竖条；状态文字为绿色、红色和灰色；下方是 2 selected · Space 选取，⌘A 全选，⏎ 对所选执行操作，以及带 Esc 键帽的 Clear">
<figcaption><code>variant = "bar"</code>，带一个 <code>hint</code> 写明程序使用的按键。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-table-sort-asc.light.png" srcset="../figures/elements-data-table-sort-asc.light.png 2x" alt="两个 mono 表格。一个按 CPU 升序排序的 pod 表格，箭头朝上，api 行被选中；下方是一个分支表格，复选框列为空，按 Branch 升序，其受保护行被淡化，没有选择栏">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-table-sort-asc.dark.png" srcset="../figures/elements-data-table-sort-asc.dark.png 2x" alt="两个 mono 表格。一个按 CPU 升序排序的 pod 表格，箭头朝上，api 行被选中；下方是一个分支表格，复选框列为空，按 Branch 升序，其受保护行被淡化，没有选择栏">
<figcaption>mono 区域中的升序排序；没有选取的 <code>multi</code> 表格不显示选择栏。</figcaption>
</figure>

## `tree`

展开树：每个条目一行，每级缩进 14px，每个展开的父项下方有一条竖向引导线，条目开合时箭头（chevron）随之转向。子项以短促的高度和透明度过渡收起。没有子项的条目不显示箭头（它保留占位，使标签对齐）。

**开合。** `open` 设定条目的子项是否显示（默认收起）。点击箭头会立即开合该条目，无需来回往返，Tern 按条目 id 记住它，直到你的视图为该条目发送*不同的* `open`：重发相同的 `open` 保留用户的选择；改变它则覆盖该选择。id 消失的条目忘记其本地状态。只有箭头会切换：点击标签本身不做任何事。

**长树。** 树把展开的条目按前序绘制为平铺行（class `.windowed`），只挂载靠近可视区域的行；未挂载条目的开合状态被保留。完整捕获绘制嵌套形态。

**构建：** `tern.ui.tree(nodes)`（见 [UI Builders](/notes/tern/reference/ui/#tree)），或 `tern.ui.node("tree", { nodes = … })`。构建器按深度优先分配 id `t0`、`t1`、…；在上方添加条目时这些 id 会移动，把记住的状态挪到别的条目上。树在用户浏览期间变化时，请用稳定 id（路径、键）自行构建属性。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `nodes` | `{ TreeNode }` | `{}` | 顶层条目 |

`TreeNode` 字段：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `id` | string | 必填 | 条目身份，树内唯一。没有 id 或 id 已被使用的条目连同其子项一起被跳过 |
| `label` | Spans | 空 | 行文本；以省略号截断 |
| `icon` | string | 无 | 显示在标签之前的[图标名](#icon-names)；未知名称留出一个空的 14px 槽位 |
| `open` | boolean | `false` | 子项是否显示（见上文） |
| `children` | `{ TreeNode }` | 无 | 嵌套条目；只有当条目至少有一个有效子项时它才是父项 |

**子元素：** 无（忽略）；嵌套在 `nodes` 中。

**事件：** 点击箭头向你的块的 `event` 处理器发送 `toggle`：

```lua
{ ev = "toggle", id = "<tree node id>", key = "<item id>", collapsed = true }  -- collapsed = not open
```

要在自己的重渲染之间保留选择，从此事件存储它并以 `open` 发回。`actions` 与任意节点上一样有效。

**样式：**

```html
<div class="sf sf-tree" role="tree" data-id="…">          <!-- .windowed when flattened -->
	<div class="sf-tree-node" role="treeitem" aria-level="1" aria-expanded="true" style="--d: 0">
		<div class="sf-tree-row">
			<button class="sf-tree-tw" data-key="src" title="Collapse" aria-label="Collapse"><svg class="ico">…</svg></button>
			<span class="sf-tree-ic" aria-hidden="true"><svg class="ico">…</svg></span>
			<div class="sf-tree-lbl">src</div>
		</div>
		<div class="sf-tree-kids" role="group">
			<div>
				<div class="sf-tree-node" role="treeitem" aria-level="2" style="--d: 1">
					<div class="sf-tree-row leaf">…</div>
					<div class="sf-tree-kids sf-hidden" role="group"><div></div></div>
				</div>
			</div>
		</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-tree` |
| 平铺（windowed）模式 | `.sf-tree.windowed` |
| 一个条目 | `.sf-tree-node`（内部，可能变化）；深度在 `--d`（顶部为 0） |
| 收起的条目 | `.sf-tree-node.shut`（内部） |
| 行 | `.sf-tree-row`（内部）；无子项时 `.sf-tree-row.leaf` |
| 箭头 | `.sf-tree-tw`（内部）；`[data-key]` 是条目 id |
| 图标 | `.sf-tree-ic`（内部；无 `icon` 时 `.sf-hidden`） |
| 标签 | `.sf-tree-lbl`（内部） |
| 子项分组 | `.sf-tree-kids > div`（内部；其 `::before` 绘制引导线） |

行高为 `var(--sf-lh) + 6px`，圆角 5px，悬停为 `var(--l1)`；箭头用 `--t4`，图标用 `--t3`，引导线用 `--l2`。windowed 模式下引导线是 `.sf-tree-row::before` 上的重复渐变。减少动态效果时，折叠和箭头转向立即生效；行悬停仍然淡入淡出。

```lua
local ui = tern.ui

return ui.node("tree", {
	nodes = {
		{ id = "src", label = "src", icon = "folder", open = state.open["src"] ~= false, children = {
			{ id = "src/main.rs", label = "main.rs", icon = "file-code" },
			{ id = "src/lib.rs", label = ui.span("lib.rs", "muted"), icon = "file-code" },
			{ id = "src/kinds", label = "kinds", icon = "folder", open = state.open["src/kinds"], children = {
				{ id = "src/kinds/data.rs", label = "data.rs", icon = "file-code" },
			} },
		} },
		{ id = "Cargo.toml", label = "Cargo.toml", icon = "file" },
	},
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-tree.light.png" srcset="../figures/elements-data-tree.light.png 2x" alt="一棵树：展开的 src 文件夹，其下有一条引导线，含 main.rs、柔和色的 lib.rs 和收起的 kinds 文件夹，顶层还有 Cargo.toml">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-tree.dark.png" srcset="../figures/elements-data-tree.dark.png 2x" alt="一棵树：展开的 src 文件夹，其下有一条引导线，含 main.rs、柔和色的 lib.rs 和收起的 kinds 文件夹，顶层还有 Cargo.toml">
<figcaption>上面的树，<code>src/kinds</code>（一个子项，无 <code>open</code>）显示为收起。</figcaption>
</figure>

```lua
-- in the block definition
event = function(state, ev, cx)
	if ev.ev == "toggle" then
		state.open[ev.key] = not ev.collapsed
	end
end,
```

## `json`

Tern 原生绘制的原始 JSON 值，呈现为交互式树，如同浏览器开发者工具展示对象。直接发送值本身，而不是从中构建 `tree`。

- **条目。** 行是值的顶层条目：根对象的键、根数组的项；标量根为一行。数组下标裸露显示且右对齐（`0`，不是 `[0]`）。
- **短容器保持完整。** 单行形式约 60 个字符内放得下的容器显示为一行：`0: [[3, "vt"], 98]`、`args: {stream: 0, lines: 70}`。
- **更大的容器折叠**为单行预览，`{name: "highlight_batch", ts: 62213.5, args: {…}}`，数组带其长度，`(30) [{…}, {…}, …]`，点击展开。
- **多行字符串**展开为其各行。
- **长数组只占很少的行。** 超过十项后，数字、短字符串和 null 每行打包十个（宽度超过六个字符时五个），每行以其首项下标开头：`10  70  77  84`。布尔值每行打包五十个，显示为 `■`（true）和 `□`（false），每十个一组；折叠的布尔数组预览其计数及较稀有值的位置：`(69) 34 true, 35 false · true at 0‥12 14‥27 29 …`。超过五十行的层级改为显示至多十个以 10 为幂的下标区间（`0‥99`、`100‥199`、…），各带预览；区间点击打开，并以同样方式拆分。无论 `open` 说什么，区间一律从折叠开始。
- **折叠是本地的。** `open` 设定从多少层容器开始展开：`0` 列出顶层条目，其中所有容器折叠；`1` 再展开这些容器，依此类推。用户的点击在此之上折叠和展开；它们不发送事件。

**检查支持。** `json` 比 `tree` 新：在 hello 回复的 `kinds` 中查找（SDK 的 `supports("json")`），缺失时从值构建 `tree`。

**构建：** `tern.ui.node("json", { value = … })`；各 SDK 中为 `ui::json(value).open(1)`（Rust）、`ui.JSON{Value: v, Open: 1}`（Go）、`ui.json(value, open=1)`（Python）、`ui.json({ value, open: 1 })`（TypeScript）。纯文本回退以 2 空格缩进的美化格式打印该值。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | 任意 JSON 值 | `null` | 要绘制的值（对象、数组、字符串、数字、布尔或 null） |
| `open` | 整数 ≥ 0 | `0` | 从多少层容器开始展开 |

**子元素：** 无（忽略）。

**事件：** 无。

```lua
return tern.ui.node("json", {
	value = { name = "highlight_batch", ts = 62213.5, args = { stream = 0, lines = 70 } },
	open = 1,
})
```

## `badge`

带纯文本的小圆角药丸，按其色调染色：文本为色调颜色，10% 色调背景和 22% 色调描边。没有色调（或 `neutral`）时是灰色小片。它从不换行或收缩。

**构建：** `tern.ui.badge(text, tone)`（见 [UI Builders](/notes/tern/reference/ui/#badge)），或 `tern.ui.node("badge", { text = …, tone = … })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 标签。仅纯文本：不读取 spans |
| `tone` | tone | 无 | 通用属性：`neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted` 或 `user`；其他值被忽略 |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效。

**样式：**

```html
<span class="sf sf-badge" data-id="…" data-tone="success">ok</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-badge` |
| 某色调 | `.sf-badge[data-tone='error']` |
| 无色调 | `.sf-badge:not([data-tone])` |

药丸高 18px，`padding: 0 7px`，`500 11px` 无衬线体，颜色来自 `--tc`（`[data-tone]` 规则设置的色调颜色；见 [Variables](/notes/tern/styles/variables/)）。中性外观使用 `--t2`、`--fill-2` 和 `--l2`。

```lua
local ui = tern.ui

return ui.row({ ui.text("deploy"), ui.badge(ok and "passed" or "failed", ok and "success" or "error") })
```

每种色调，前面是一个没有色调的徽章：

```lua
local tones = { "neutral", "accent", "info", "success", "warning", "error", "pending", "muted", "user" }
local badges = { ui.node("badge", { text = "untoned" }) }
for _, tone in tones do
	table.insert(badges, ui.badge(tone, tone))
end
return ui.node("row", { gap = "sm", wrap = true }, badges)
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-badges.light.png" srcset="../figures/elements-data-badges.light.png 2x" alt="十个徽章：untoned 和 neutral 呈灰色，随后 accent、info、success、warning、error、pending、muted、user 各以其色调颜色染色">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-badges.dark.png" srcset="../figures/elements-data-badges.dark.png 2x" alt="十个徽章：untoned 和 neutral 呈灰色，随后 accent、info、success、warning、error、pending、muted、user 各以其色调颜色染色">
</figure>

## `kbd`

以键帽呈现的按键组合，每个键一个 `.kbd`，相距 3px。修饰键和命名键用 macOS 符号；单个字母和功能键转为大写；其余按原样显示。屏幕阅读器听到的是读出的名称（`Control O`）。

| 键名（大小写不限） | 键帽 | 读出 |
| --- | --- | --- |
| `ctrl`, `control` | `⌃` | Control |
| `alt`, `option`, `opt` | `⌥` | Option |
| `shift` | `⇧` | Shift |
| `cmd`, `command`, `meta`, `super`, `win` | `⌘` | Command |
| `enter`, `return` | `⏎` | Return |
| `esc`, `escape` | `esc` | Escape |
| `tab` | `⇥` | |
| `backspace` | `⌫` | |
| `delete`, `del` | `⌦` | |
| `space` | `space` | |
| `up`, `down`, `left`, `right` | `↑` `↓` `←` `→` | |
| `pageup`, `pagedown` | `⇞` `⇟` | |
| `home`, `end` | `↖` `↘` | |
| 单个字符（`o`、`/`） | 转为大写（`O`、`/`） | |
| `f1`…`f24`（`f` + 数字） | `F1`…`F24` | |
| 其他任何内容（`fn`、`⌘`） | 按原样 | |

没有读出名称的行按其键帽读出。符号在所有平台上相同。

**构建：** `tern.ui.node("kbd", { keys = { "ctrl", "o" } })`。没有专用构建器。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `keys` | `{ string }` | `{}` | 键名，按顺序；非字符串条目被跳过 |
| `aria` | string | 无 | 通用属性：`aria-label`。设置后，Tern 既不设置 `role="img"` 也不设置读出的标签 |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效。键帽仅用于显示：无论 `kbd` 是否显示，按键都会到达你的块的 `key` 处理器。

**样式：**

```html
<span class="sf sf-kbd kbds" data-id="…" role="img" aria-label="Control O">
	<span class="kbd">⌃</span>
	<span class="kbd">O</span>
</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-kbd` |
| 一个键帽 | `.sf-kbd .kbd`（Tern 的共享键帽类；列表提示中也使用） |

键帽高 18px、宽至少 18px，`500 10.5px` 无衬线体，颜色 `--t2`，底色 `--l1`，描边 `--l2`。

```lua
local ui = tern.ui

return ui.row({ ui.node("kbd", { keys = { "cmd", "shift", "p" } }), ui.text(ui.span("command palette", "muted")) })
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-kbd.light.png" srcset="../figures/elements-data-kbd.light.png 2x" alt="键帽 ⌘ ⇧ P 旁是柔和文本 command palette；下方是 ctrl o、alt enter、esc、tab、backspace、space、up、pagedown、f5 和 fn / 的键帽">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-kbd.dark.png" srcset="../figures/elements-data-kbd.dark.png 2x" alt="键帽 ⌘ ⇧ P 旁是柔和文本 command palette；下方是 ctrl o、alt enter、esc、tab、backspace、space、up、pagedown、f5 和 fn / 的键帽">
<figcaption>上面的示例，然后是 <code>ctrl o</code>、<code>alt enter</code>、<code>esc</code>、<code>tab</code>、<code>backspace</code>、<code>space</code>、<code>up</code>、<code>pagedown</code>、<code>f5</code> 和 <code>fn /</code>。</figcaption>
</figure>

## `icon`

Tern 图标集中的一个图标：一个 16×16 盒子，内含 14px 图标，颜色为当前文本色，设了 `tone` 时为色调颜色。大多数图标是描边式；`logo`、`app-omp` 和 `slash` 是填充式。未知名称绘制空盒子。图标是装饰性的：除非你传入 `aria`，否则 Tern 设置 `aria-hidden="true"`。

**构建：** `tern.ui.node("icon", { name = "folder" })`。没有专用构建器。同样的名称也用于 `tree` 条目的 `icon`、列表 `item` 的 `icon` 以及其他元素的 `icon` 属性。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `name` | string | 无 | 图标名或别名（见下），区分大小写。最后一个 `.` 之前的所有内容被丢弃，因此 `icon.folder` 和 `status.error` 可用 |
| `tone` | tone | 无 | 通用属性；为图标着色 |
| `aria` | string | 无 | 通用属性：`aria-label`。设置后，Tern 不对屏幕阅读器隐藏该图标 |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效（带 `click` 操作的图标是紧凑按钮）。

**样式：**

```html
<span class="sf sf-icon" data-id="…" aria-hidden="true">
	<svg class="ico" aria-hidden="true">…</svg>
</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-icon` |
| 有色调 | `.sf-icon[data-tone]`（着色 `var(--tc)`） |
| 图形 | `.sf-icon .ico` |

图标用 `currentColor` 描边，因此 `color` 会重新着色；用节点和 `.ico` 上的 `width`/`height` 调整大小。

```lua
local ui = tern.ui

return ui.row({ ui.node("icon", { name = "branch", tone = "accent" }), ui.text("main") })
```

### 图标名

Tern 自带这 208 个图标：

| 分组 | 名称 |
| --- | --- |
| 应用与品牌 | `app-btop`, `app-bun`, `app-claude`, `app-codex`, `app-deno`, `app-docker`, `app-go`, `app-hammer`, `app-helix`, `app-hermes`, `app-htop`, `app-java`, `app-node`, `app-omp`, `app-python`, `app-ruby`, `app-rust`, `app-vim`, `logo`, `tern`, `pi-mark` |
| 箭头与导航 | `arrow-up`, `arrow-down`, `arrow-left`, `arrow-right`, `back`, `forward`, `chev`, `chev-r`, `chev-up`, `corner-down-right`, `expand`, `shrink`, `minimize`, `fit`, `zoom-in`, `zoom-out`, `more`, `grip`, `compass` |
| 状态与提醒 | `check`, `x`, `x-circle`, `warn`, `info`, `help`, `bell`, `shield`, `shield-alert`, `slash`, `slash-circle`, `lock`, `key`, `key-round`, `plus`, `minus`, `clock`, `timer` |
| 文件与文档 | `doc`, `file`, `file-code`, `file-image`, `file-pdf`, `file-plus`, `files`, `folder`, `folder-go`, `folder-minus`, `folder-open`, `folder-plus`, `markdown`, `note`, `clipboard`, `save`, `inbox`, `image`, `newspaper`, `trash` |
| 版本控制 | `branch`, `commit`, `merge`, `rebase`, `pull`, `push`, `fetch`, `stash`, `cherry`, `diff`, `unified`, `split`, `split-down`, `revert`, `history` |
| 播放与操作 | `play`, `pause`, `stop`, `rewind`, `fast-forward`, `frame-next`, `frame-prev`, `repeat`, `redo`, `undo`, `run`, `reel`, `mic`, `wave`, `vibrate`, `power`, `send`, `share`, `open`, `download`, `copy`, `scissors` |
| 文本与编辑 | `bold`, `italic`, `underline`, `type`, `align-left`, `align-center`, `align-right`, `align-justify`, `pen`, `eraser`, `wand`, `cursor`, `selection`, `path-insert`, `prompt`, `vector`, `blur`, `ink`, `palette` |
| 布局与窗口 | `columns`, `grid`, `sidebar`, `tabs-h`, `tabs-v`, `dock-up`, `dock-down`, `dock-left`, `dock-right`, `pip`, `pip-tl`, `pip-tr`, `pip-bl`, `pip-exit`, `layers`, `stack`, `kanban`, `canvas`, `diagram`, `flow`, `peek`, `tree`, `box`, `eye`, `eye-off` |
| 开发与系统 | `terminal`, `code`, `braces`, `binary`, `bug`, `cpu`, `database`, `server`, `laptop`, `monitor`, `gauge`, `activity`, `chart`, `plug`, `puzzle`, `wrench`, `gear`, `sliders`, `stethoscope`, `hash`, `tag`, `link`, `globe`, `broadcast`, `search`, `funnel`, `funnel-x`, `sort-x`, `swap`, `list`, `list-checks`, `pin`, `keyboard` |
| 人物与杂项 | `user`, `users`, `message`, `brain`, `sparkle`, `lightbulb`, `bolt`, `flame`, `rocket`, `moon`, `sun`, `cart`, `footprints`, `scale`, `log-in`, `log-out` |

SDK 为除 `app-*` 之外的每个图标命名，`app-*` 跟随 Tern 认识的程序；这些以纯字符串传入（`"app-vim"`）。


<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-icons.light.png" srcset="../figures/elements-data-icons.light.png 2x" alt="全部 208 个图标排成四列网格，各以其名称标注，按字母顺序">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-icons.dark.png" srcset="../figures/elements-data-icons.dark.png 2x" alt="全部 208 个图标排成四列网格，各以其名称标注，按字母顺序">
<figcaption>每个图标，以当前文本颜色的 <code>icon</code> 节点呈现。</figcaption>
</figure>

另有上千个文件和文件夹图形，填充式，是 Files 面板按名称选用的：Material Icon Theme 的，命名为 `mi-` 加其图标 id（`mi-rust`、`mi-typescript`、`mi-docker`、`mi-folder-src`、`mi-folder-src-open`）。

以及模型提供商的标志，用其品牌颜色、当前文本颜色或两者（aiand 的箭头在其红色条纹旁跟随文本颜色）：`provider-` 加提供商 id（`provider-anthropic`、`provider-openai`、`provider-llama-cpp`）。`provider:<id>` 按 omp 的提供商 id 原样命名一个：字母和数字以外的字符变成 `-`（`provider:llama.cpp` 即 `provider-llama-cpp`），没有自己标志的提供商显示其品牌的（`apple` → `provider-apple-intelligence`、`bedrock-mantle` → `provider-amazon-bedrock`、`cloudflare-workers-ai` → `provider-cloudflare-ai-gateway`）。Tern 没有其标志的提供商不命名任何图标，因此选择器的 `mark` 回退到其首字母。

别名（omp 的符号名和常用词）在没有任何图标叫该名字时解析为图标；图标名总是优先于别名：

`success` → `check`, `done` → `check`, `error` → `x`, `failed` → `x`, `warning` → `warn`, `pending` → `clock`,
`running` → `activity`, `aborted` → `stop`, `cancelled` → `stop`, `disabled` → `minus`, `model` → `sparkle`, `plan` →
`list`, `goal` → `pin`, `loop` → `redo`, `git` → `branch`, `pr` → `merge`, `tokens` → `hash`, `speculation` →
`selection`, `compaction` → `wand`, `context` → `layers`, `cost` → `hash`, `time` → `clock`, `omp` → `app-omp`, `hermes` → `app-hermes`,
`agents` → `user`, `agent` → `user`, `job` → `run`, `cache` → `database`, `input` → `download`, `output` → `send`,
`host` → `laptop`, `session` → `history`, `worktree` → `tree`, `bash` → `terminal`, `shell` → `terminal`, `python` →
`app-python`, `edit` → `pen`, `write` → `pen`, `read` → `doc`, `web` → `globe`, `url` → `link`, `todo` → `list`,
`task` → `layers`, `thinking` → `sparkle`, `settings` → `sliders`, `appearance` → `ink`, `interaction` → `keyboard`,
`memory` → `brain`, `tools` → `wand`, `tasks` → `list`, `providers` → `server`, `plugins` → `box`, `advisor` →
`sparkle`, `git-branch` → `branch`, `sparkles` → `sparkle`, `action` → `terminal`, `extension` → `puzzle`, `computer`
→ `monitor`, `stats` → `chart`, `news` → `newspaper`, `export` → `open`, `restart` → `revert`, `compress` → `shrink`,
`handoff` → `forward`, `question` → `help`, `pencil` → `pen`, `folderMove` → `folder-go`, `folderPlus` →
`folder-plus`, `folderMinus` → `folder-minus`, `hammer` → `app-hammer`, `prewalk` → `footprints`, `jobs` → `run`,
`signIn` → `log-in`, `signOut` → `log-out`, `package` → `box`, `fast` → `bolt`, `voice` → `mic`, `rule` → `scale`,
`skill` → `lightbulb`, `mcp` → `plug`, `path` → `folder`, `token_total` → `hash`, `time_spent` → `clock`.

## `avatar`

人物、机器人、组织、仓库或模型提供商的小标识。默认的 `circle` 在从 `seed` 选出的双色渐变上绘制 `text` 的首字母（相同种子总是得到相同颜色，且这正是 [        ](/notes/tern/elements/lists/#picker) 绘制的标识，因此一个人在 Tern 中处处看起来一致）。`square` 是以种子色调染色的方圆瓦片，其首字母用该色调的墨色：它适合事物而非人（机器人、组织、仓库、CI）。两者都可用 `icon` 代替首字母（任何 Tern 图标，或 `provider:<id>` 标志，在安静的凹槽上以自己的颜色显示），并在给出 `blob` 时把图片盖在脸上。`status` 色调会在右下角加一个小点，用表面颜色描边，使其在脸上可读。没有 `text`、`icon` 或 `blob` 时绘制一个安静的人形。

把它放在它所代表的名字之前，位于行、列表行或消息头部；把它调整为与旁边文本相称（正文旁 `sm`，行中 `md`，头部 `lg`）。不要把名字放进标识里：`text` 只用于首字母和工具提示。同时表示多个人时，用 [`avatars`](#avatars)。

**构建：** `tern.ui.node("avatar", { text = "Cara Alvarez", seed = "cara@acme.dev", status = "success" })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"circle"` \| `"square"` | `"circle"` | 外观（见下） |
| `text` | string | `""` | 标识代表的名字：其前两个非空格字符为首字母（圆形上显示为大写，方形上按原样） |
| `seed` | string | `text` | 选择颜色；传入稳定 id（邮箱、仓库 slug），重命名时颜色不变 |
| `icon` | string | 无 | [图标名](#icon-names)或 `provider:<id>`，绘制以代替首字母。未知名称回退到首字母 |
| `blob` | string | 无 | 图片的 blob id（PNG、JPEG、GIF、WebP、SVG），裁剪为脸部；加载中或缺失时显示首字母 |
| `size` | `"xs"` \| `"sm"` \| `"md"` \| `"lg"` | `"md"` | 16、20、28 或 36px 见方 |
| `status` | tone | 无 | 右下角一个色调颜色的点（`success` 在线，`warning` 离开，`error` 忙碌，`pending` 工作中，`accent`/`info`/`user` 强调色；其他为灰色） |
| `title` | string | `text` | 工具提示和无障碍名称 |

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `circle` | 135° 双色渐变上的白色首字母；安静的 `--fill-2` 凹槽上的标志或图标 | 人物和提供商 |
| `square` | 以种子色调 18% 染色的方圆瓦片（圆角为边长的 30%），首字母用该色调的墨色 | 机器人、组织、仓库、服务 |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效。

**键盘：** 无；不接受焦点。程序随事物变化更新 `status`、`text`、`blob`。

**样式：**

```html
<div class="sf sf-avatar circle s-md" data-id="main.me" role="img" aria-label="Sam Moss" title="Sam Moss">
	<span class="av-face" aria-hidden="true">Sa</span>     <!-- inline gradient; --av-h on a square -->
	<span class="av-dot" data-tone="success" aria-hidden="true"></span>   <!-- only with a status -->
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-avatar`（`.circle` / `.square`，`.s-xs` … `.s-lg`，圆形图标用 `.logo`，无内容可显示用 `.blank`） |
| 脸部 | `.sf-avatar .av-face`（内部，可能变化） |
| 状态点 | `.sf-avatar .av-dot[data-tone]`（内部） |
| 描边颜色 | `--av-ring`（默认 `--bg-3`）：设为头像所在处的背景 |

尺寸来自节点上的 `--av`（边长）、`--av-fs`（首字母）和 `--av-dot`。

```lua
local ui = tern.ui

ui.node("row", { gap = "sm", align = "center" }, {
	ui.node("avatar", { text = "Sam Moss", seed = user.email, size = "sm", status = user.online and "success" or nil }),
	ui.text(user.name),
})
ui.node("avatar", { variant = "square", text = "ci", seed = "acme/ci", title = "acme/ci" })
ui.node("avatar", { icon = "provider:anthropic", title = "Anthropic", size = "lg" })
```

TSX（TypeScript SDK）中的相同示例：

```tsx
<row gap="sm" align="center">
   <avatar text="Sam Moss" seed={user.email} size="sm" status={user.online ? 'success' : undefined} />
   <text>{user.name}</text>
</row>
<avatar variant="square" text="ci" seed="acme/ci" title="acme/ci" />
<avatar icon="provider:anthropic" title="Anthropic" size="lg" />
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-avatar.light.png" srcset="../figures/elements-data-avatar.light.png 2x" alt="两行头像，尺寸从 xs 到 lg：渐变上的圆形首字母，带绿色和琥珀色状态点、提供商标志和一个空白人形；然后是蓝色、绿色和紫色染色的方圆瓦片，首字母如 ci 和 k8，一个提供商标志和一个分支图标；然后是圆形和方形中的肖像图片，以及代替缺失图片的首字母">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-avatar.dark.png" srcset="../figures/elements-data-avatar.dark.png 2x" alt="两行头像，尺寸从 xs 到 lg：渐变上的圆形首字母，带绿色和琥珀色状态点、提供商标志和一个空白人形；然后是蓝色、绿色和紫色染色的方圆瓦片，首字母如 ci 和 k8，一个提供商标志和一个分支图标；然后是圆形和方形中的肖像图片，以及代替缺失图片的首字母">
<figcaption>圆形、方形和图片，xs 到 lg，带首字母、标志、图标和状态点。</figcaption>
</figure>

## `avatars`

重叠的头像堆叠：评审上的人、一次运行中的代理、组织里的仓库。每个与前面的重叠其边长的 28%，以表面颜色描边，使边缘保持清晰。设 `max` 时，前 `max` 个之后的头像折叠进一个 `+N` 小片，其工具提示逐行列出它们的名字（只有一个被隐藏的头像显示它自己而非 `+1`）。堆叠之后一个柔和的 `label` 说明它是什么（`7 reviewers`）。悬停一个头像会把它提升到邻居之上并显示其名字。`max` 保持在 3–5。

**构建：** `tern.ui.node("avatars", { items = { { text = "Cara Alvarez" }, … }, max = 4, label = "7 reviewers" })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `items` | `{ Avatar }` | `{}` | 头像，前面的在前：每个接受 [`avatar`](#avatar) 的属性但不含 `size`（`variant`、`text`、`seed`、`icon`、`blob`、`status`、`title`）；堆叠中不绘制 `status` 点（下一个头像会盖住它们） |
| `max` | integer | 全部 | `+N` 小片之前显示多少个 |
| `size` | `"xs"` \| `"sm"` \| `"md"` \| `"lg"` | `"md"` | 每个头像的尺寸 |
| `label` | string | 无 | 堆叠之后的柔和文本，也是组的无障碍名称（否则为连接起来的名字） |

**子元素：** 无（忽略）。

**事件：** 自身没有事件；`actions` 与任意节点上一样有效。

**键盘：** 无；不接受焦点。

**样式：**

```html
<div class="sf sf-avatars s-md" data-id="main.reviewers" role="group" aria-label="7 reviewers">
	<div class="av-stack">
		<span class="av circle s-md" role="img" aria-label="Cara Alvarez" title="Cara Alvarez">
			<span class="av-face" aria-hidden="true">Ca</span>
		</span>
		…
		<span class="av more s-md" title="Ada Lim&#10;Ben Ortiz&#10;Eve Park" aria-label="3 more: …"><span class="av-face" aria-hidden="true">+3</span></span>
	</div>
	<span class="av-label" aria-hidden="true">7 reviewers</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-avatars`（`.s-xs` … `.s-lg`） |
| 一个头像 | `.sf-avatars .av`（按 `.sf-avatar` 构建，外加 2px `--av-ring` 内边距，内部） |
| 溢出小片 | `.sf-avatars .av.more`（内部） |
| 标签 | `.sf-avatars .av-label`（内部） |
| 描边颜色 | `--av-ring`（默认 `--bg-3`） |

```lua
local items = {}
for i, r in pr.reviewers do
	items[i] = { text = r.name, seed = r.email, status = r.approved and "success" or nil }
end
tern.ui.node("avatars", { items = items, max = 4, size = "md", label = #items .. " reviewers" })
```

TSX（TypeScript SDK）中的相同示例：

```tsx
<avatars
   items={pr.reviewers.map((r) => ({ text: r.name, seed: r.email, status: r.approved ? 'success' : undefined }))}
   max={4}
   label={`${pr.reviewers.length} reviewers`}
/>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-avatars.light.png" srcset="../figures/elements-data-avatars.light.png 2x" alt="头像堆叠：四个重叠的圆形头像、一个 +3 小片和标签 7 reviewers；三个提供商标志；三个方形仓库瓦片带 +2 和标签 acme/infra · 5 repos；一个小的堆叠带 +3 和 12 watching">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-avatars.dark.png" srcset="../figures/elements-data-avatars.dark.png 2x" alt="头像堆叠：四个重叠的圆形头像、一个 +3 小片和标签 7 reviewers；三个提供商标志；三个方形仓库瓦片带 +2 和标签 acme/infra · 5 repos；一个小的堆叠带 +3 和 12 watching">
<figcaption>带溢出小片和标签的堆叠。</figcaption>
</figure>

## `image`

来自你发送的 blob 的图片，或 Tern 自带的一张。栅格 blob（PNG、JPEG、GIF、WebP，每边至多 4096 px）在主线程之外解码，以 6px 圆角和淡淡的 `--l1` 描边绘制。SVG blob（`image/svg+xml`，至多 256 KiB）可以挂载为活的 SVG 元素，你的样式表可以为它们设置样式并使其动起来。其他 SVG 作为单独的图片绘制（见下文 **SVG**）。

**尺寸。** `w`/`h` 给出以 px 计的自然尺寸（从而给出宽高比）；只给一个则由解码比例补全；都不给则用解码尺寸。栅格和 SVG 预览把两个轴一起缩小，以适应可用的宽高边界。`max.h` 限制高度（`"10lines"` 或 `"40ch"`；小数被忽略）；`max.w` 通过通用属性限制宽度。

**适应与缩放。** 栅格像素按 `object-fit` 放进该盒子，始终居中：`contain`（默认，因此声明尺寸或与源比例不同的 CSS 尺寸从不拉伸图片）、`cover`（填满盒子，裁掉溢出）、`fill`（拉伸到盒子）、`none`（解码尺寸，每个 CSS px 一个图片像素，裁剪到盒子）或 `scale-down`（`none`，或在其更小时为 `contain`）。`image-rendering: pixelated`（或 `crisp-edges`）按最近像素缩放，保持像素画的硬边；`auto`、`smooth` 和 `high-quality` 平滑滤波。两者都设在节点上，例如 `.sf-image[data-role='sprite'] { object-fit: cover; image-rendering: pixelated }`；不支持 `object-position`。

**动画。** 动画 GIF、APNG 或动画 WebP 自行播放：每帧按其延迟播放（10 ms 或更短的延迟按 100 ms 播放，与浏览器一致），按文件循环计数所示的次数（所示为永远则永远），然后停在其最后一帧。它在图片首次绘制时开始，运行在窗口的动画时钟上，因此随时钟暂停，并在被滚出视野后前进到正确的帧——滚出视野时它不耗费帧。超过 1024 帧或 64 MiB 解码像素的动画仍显示其第一帧。

**子元素。** 图片的子元素绘制在它上面，位于一个覆盖节点盒子的层（`.sf-img-over`）中：图片的高度和节点的宽度。该层是像 `col` 一样的列，因此背景上的精灵就是一个 `image` 里的 `image`，用 `row`/`col` 或你自己的 CSS 摆放；无需绝对定位。只有子元素接受指针：点击它们周围的图片仍会缩放，点击子元素则不会。

```lua
-- an animated sprite standing at the bottom right of a background, its pixels scaled hard-edged
ui.node("image", { blob = state.meadow, alt = "Meadow", role = "meadow" }, {
	ui.node("col", { grow = 1 }),
	ui.node("row", { justify = "end" }, {
		ui.node("image", { blob = state.pikachu, alt = "Pikachu", role = "sprite", w = 96, h = 96 }),
	}),
})
-- your sheet: .sf-image[data-role='sprite'] { image-rendering: pixelated }
```

**缺失时。** 在 blob 到达之前、解码期间，或当它不是 Tern 能解码的图片时，节点显示一张虚线占位卡片，带图片图标和 `alt`（或 "Image loading" / "Image unavailable"），并带说明原因的工具提示："The image data has not arrived"、"The image is loading" 或 "Not an image format Tern can show"（也包括超过 256 KiB 或没有尺寸的 SVG）。图片绘制之后才到达的 blob 一到就显示。窗格从未收到但 Tern 在窗格所在机器上的 blob 缓存中保存的 id（发给过另一个窗格或块，或重启之前发送的）从缓存显示，在显示该窗格的每个窗口中都是如此。

**缩放。** 点击已绘制的 blob 图片会在 Tern 的图片查看器中打开它，悬停时显示放大光标。当图片的父元素持有其他 blob 图片（一条消息的附件）时，查看器会逐个浏览所有这些图片，从此图片开始。查看器标题是 `alt`（否则 `title`）。有自己的 `click` 操作的节点改为执行该操作，悬停时显示手形指针。`builtin` 图片从不缩放。

**标注。** 用 `annotate` 操作（`actions = { click = "annotate" }`，或在 `dblclick` 或 `menu` 中），图片改为在 Tern 的标注器中打开：只有图片本身，压暗的窗口之上，一条工具栏提供用钢笔和荧光笔在其上绘制、输入文本、添加箭头、方框和椭圆、给步骤编号、打码（把方框下的图片自身像素像素化，因此它隐藏的内容永远不会到达你这里）以及裁剪。作为 `click` 操作，悬停时钢笔之下会压暗图片。完成（⌘⏎）为该节点发送一个 `change`，其 `value` 是结果，即裁剪后的图片叠加绘制内容（不超出其边缘的绘制）：`{ mime, data, w, h }`，`data` 为 PNG 的 base64（大照片为 JPEG），`w` 和 `h` 为其像素。用它替换旧图片显示（作为 blob 发送并设置 `blob`），此后使用其尺寸。取消不发送任何东西。设置该操作之前先检查终端的 `annotate` 特性：没有它的 Tern 会把 `annotate` 作为你自己的操作发给你，其点击也不再缩放。已经关闭的表面只缩放图片；Tern 不持有其 blob 的图片把该操作发给你。

**SVG。** 对于你想从 Tern 样式表设置样式或使其动起来的 blob，使用 `fill`、`stroke` 等呈现属性，并定位 `.sf-img-svg` 内的类。在活挂载中，Tern 保留类名，并为 ID 和局部绘制引用加前缀，使各副本相互独立。它会去掉 `tabindex`。带 `<style>` 元素或 `style` 属性的 SVG blob 改为作为单独图片绘制：SVG 自己的 CSS 可为其内容设置样式，但 Tern 样式表无法选择其中的单个形状。与直接在原生 UI 中编写的 SVG 里的 `<style>` 不同，blob 的 `<style>` 不会进入周围文档的级联。写成 `var(--fg)`、`var(--muted)`、`var(--surface)`、`var(--border)`、`var(--accent)`、`var(--success)`、`var(--warning)`、`var(--error)` 或 `var(--c1)` … `var(--c6)` 的颜色，出现在属性或 SVG 自己的 CSS 中时，取窗格的主题颜色，如同 `md` 中的 SVG 图形一样，并跟随主题变化。在活挂载中它们是 `.sf-img-svg` 上的自定义属性，你的样式表也可以设置它们。其他所有地方它们来自 `--fig-fg`、`--fig-muted`、`--fig-surface`、`--fig-border`、`--fig-accent`、`--fig-success`、`--fig-warning`、`--fig-error` 和 `--fig-c1` … `--fig-c6`，由主题或样式表设在 `.sf-md`（Markdown 图形和 SVG 围栏）或 `.sf-image` 上。六个系列颜色是主题关键词色相以均匀、适合图表的明度以及它的五次轮转，因此在每个主题中都彼此分明且分量相当。SVG 脚本和事件处理器不运行，绘制无法获取文件或网络资源。给根元素一个 `viewBox` 或 `width` 和 `height` 两者，使 Tern 能确定其尺寸。

**无障碍名称。** 给信息性的 `image` 节点一个 `alt`，无论其 blob 是栅格还是 SVG；它同时提供占位文本和查看器标题。对于直接在原生 UI 中编写的 SVG，SVG 根的 `<title>` 子元素提供其无障碍名称，`<desc>` 子元素提供其描述。`aria-labelledby` 或 `aria-label` 可覆盖名称，`aria-describedby` 可覆盖描述。对 blob 而言，用 `alt`，不要依赖其 SVG 元数据来命名图片。

**画布。** `tern.canvas` 拒绝 `image` 节点（`canvas kind "image" is not supported`）：图片只用于块视图和 lens 视图。

**构建：** 用块处理器中的 `cx:blob(bytes, mime)` 发送字节（见 [Host API](/notes/tern/reference/api-host/)），把返回的 id 保存在状态中，并渲染 `tern.ui.node("image", { blob = id, alt = … })`。没有专用构建器。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `blob` | string | 无 | blob id（`cx:blob` 返回的 SHA-256） |
| `builtin` | string | 无 | Tern 自带的图片，绘制以代替 `blob`。唯一一个是 `"omp"`（omp 的动画渐变标志） |
| `alt` | string | 屏幕阅读器为 `"Image"` | 无障碍名称、占位文本和查看器标题 |
| `w`, `h` | number | 解码尺寸 | 以 px 计的自然宽高；零或负数被忽略 |
| `max` | `{ w?, h? }` | 无 | 通用属性；`h` 以 `"Nlines"` 或 `"Nch"` 限制图片高度 |
| `title` | string | 无 | 通用属性：工具提示。没有 `alt` 时缩放查看器也用它作名称 |
| `href`, `path` | string | 无 | 缩放查看器读取，可能提供打开该文件或页面（`href` 优先） |

**子元素：** 任意节点，绘制在图片上（见上文 **子元素**）。

**事件：** `annotate` 操作（上文）之后发送带标注图片的 `change`。点击可缩放图片执行 `zoom` 操作（它显示查看器；你的块不接收任何东西）。你自己的 `actions` 与任意节点上一样有效，且对 `click` 优先。

**样式：**

```html
<!-- raster -->
<div class="sf sf-image sf-zoom" data-id="…">
	<img class="sf-img-frame" alt="Build graph">
	<div class="sf-img-over">…children…</div>
</div>
<!-- SVG -->
<div class="sf sf-image sf-zoom" data-id="…">
	<svg class="sf-img-svg" role="img" aria-label="Build graph" viewBox="…">…</svg>
	<div class="sf-img-over">…children…</div>
</div>
<!-- missing or loading -->
<div class="sf sf-image missing" data-id="…">
	<div class="sf-img-card" role="img" aria-busy="true" title="The image is loading" aria-label="Build graph (image loading)">
		<span class="sf-img-ic"><svg class="ico">…</svg></span>
		<span class="sf-img-alt">Build graph</span>
	</div>
	<div class="sf-img-over">…children…</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-image` |
| 可缩放 | `.sf-image.sf-zoom` |
| 可标注（`annotate` 点击） | `.sf-image.sf-annotate`；其悬停钢笔 `.sf-img-edit`（内部，可能变化） |
| 未绘制（缺失、加载中、无法解码） | `.sf-image.missing` |
| 栅格画框 | `.sf-img-frame`（内部，可能变化） |
| SVG 画框 | `.sf-img-svg`（内部）；其中的自有类只在活挂载中可选中 |
| 子元素层 | `.sf-img-over`（内部，可能变化） |
| 占位符 | `.sf-img-card`、`.sf-img-ic`、`.sf-img-alt`（内部，可能变化）；加载中 `[aria-busy='true']` |

悬停时画框描边变亮为 `--l3`，按下时淡至 85% 不透明度。占位卡片高 `2 × --sf-lh`，在 `--sf-shade` 上有虚线 `--l3` 边框。

```lua
local ui = tern.ui

tern.block.define("graph", {
	init = function(cx, args, saved)
		return { chart = cx:blob(tern.fs.read("graph.png"), "image/png") }
	end,
	view = function(state, cx)
		return {
			main = ui.col({
				ui.text(ui.span("Build graph", "strong")),
				ui.node("image", { blob = state.chart, alt = "Build graph", w = 480, h = 240, max = { h = "10lines" } }),
				-- state.coverage: a blob id whose bytes were not sent yet
				ui.node("image", { blob = state.coverage, alt = "Coverage chart" }),
			}),
		}
	end,
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-image.light.png" srcset="../figures/elements-data-image.light.png 2x" alt="一个圆角带淡淡描边的柱状图 PNG，高度限制在十行内，下方是一张虚线占位卡片，带图片图标，写着 Coverage chart">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-image.dark.png" srcset="../figures/elements-data-image.dark.png 2x" alt="一个圆角带淡淡描边的柱状图 PNG，高度限制在十行内，下方是一张虚线占位卡片，带图片图标，写着 Coverage chart">
<figcaption><code>max.h = "10lines"</code> 下的 480×240 PNG 在缩小时保持比例；<code>state.coverage</code> 指向一个从未到达的 blob，因此其节点显示占位符。</figcaption>
</figure>

## `carousel`

在左右滑动的轨道上一次显示一张的幻灯片。用于一组同类的东西，用户翻看而不是并排阅读：一次运行产生的截图、一组渲染或图表、可供挑选的备选设计。它的子元素就是幻灯片：通常是 [`image`](#image) 节点，但任何节点都行（一个 `card`、一条 `md` 笔记、一行 `stats`）。超过十几张幻灯片，或用户需要比较它们时，改用 [`table`](#table)、[      ](/notes/tern/elements/lists/#list) 或卡片网格。

三种外观。`peek`（默认）显示当前幻灯片，下一张在右缘窥入，幻灯片上有一个玻璃质感的 `2 / 5` 计数器，其下是说明行：幻灯片的 `title`（否则其 `alt`）和两个小的上一张/下一张按钮。它在聊天或日志中表现良好，窥视部分无需任何装饰就能表示“还有更多”。`arrows` 在幻灯片边缘上放置圆形玻璃箭头按钮，其下有页码圆点，是熟悉的画廊样式。`strip` 在幻灯片下放置一条缩略图胶片：`image` 幻灯片用自己的图片缩放显示；其他任何幻灯片用一个带图标的通用瓦片。当前缩略图以强调色描边。

导航是本地且立即的，如 [    ](/notes/tern/elements/el/#el) 控件：箭头、说明行按钮、圆点、缩略图、点击窥视中的幻灯片或横向双指触控板滑动都会立即移动轨道（0.32 秒滑行；在 Tern 的减少动态效果或系统设置下改为直接切换），程序收到 `change` 和新下标。用户选择的位置保持不变，直到程序的 `index` 改变——它优先；把 `change` 镜像进 `index` 的程序始终是所有者。没有 `loop` 时两端停止：端点处的箭头淡出，说明行按钮变暗。设 `loop` 后最后一张滑向第一张，第一张滑回最后一张。

**构建：** `tern.ui.node("carousel", { variant = "arrows", index = 0 }, { …slides })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `index` | number | `0` | 显示的幻灯片，从 0 计。超过最后一张时显示最后一张。`index` 的变化取代用户移动到的位置 |
| `loop` | boolean | `false` | 越过任一端时环绕。关闭时两端停止，其按钮禁用 |
| `variant` | `"peek"` \| `"arrows"` \| `"strip"` | `"peek"` | 外观（见下）。其他值读作 `peek` |
| `h` | number 或 string | `200`（px） | 幻灯片高度：数字为 px，或 `"10lines"` / `"40ch"` 按表面的行高和单元格宽。每张幻灯片都是这个高度；图片覆盖它，其他任何幻灯片带边距放在其中并被裁剪 |

通用属性同样有效：`title`、`aria`、`tone`、`key`、`actions` 和 flex 属性。轮播填满分给它的宽度。

每张幻灯片自己的 `title`（对 `image` 则为其 `alt`）是它的说明（`peek`），并作为屏幕阅读器中其圆点和缩略图的名称（"Slide 2: screenshot-2.png"）。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `peek` | 当前幻灯片占 84% 宽度，下一张以半强度窥入（悬停时变亮，点击时滑入；最后一张时改为前一张从左侧窥入）；幻灯片右上角一个玻璃药丸，`2 / 5` 为等宽数字；其下一条说明行：标题为 `--t2`，随后是 22px 的上一张/下一张按钮 | 默认：聊天、日志或报告中的图片，窥视部分表示还有更多 |
| `arrows` | 幻灯片全宽；其左右边缘上有 30px 圆形玻璃箭头按钮（没有 `loop` 时端点处的一个淡出）；非图片的幻灯片使其内容避开它们；其下居中的页码圆点，当前的是更宽的药丸 | 用户逐步翻看的画廊；幻灯片少 |
| `strip` | 幻灯片全宽；其下一行 44px 缩略图（共享宽度，每个至多 104px），其余变暗，当前的以 `--accent` 描边；非图片幻灯片的瓦片显示文档图标 | 图片很多、看清接下来是什么很重要时：渲染过程、帧、页面 |

**子元素：** 幻灯片，按顺序。任何元素都行；`image` 幻灯片填满其幻灯片边缘到边缘（`object-fit: cover`）并为 `strip` 提供缩略图。只有当前幻灯片接受指针（包括图片的点击缩放）；点击另一张会把它带进来。

**事件：** 用户移动发送

```lua
{ ev = "change", id = "main.shots", value = 2 } -- the index now shown
```

已显示幻灯片的移动、程序通过 `index` 做的移动，以及没有 `loop` 时越过一个端点，都不发送。以 [              ](/notes/tern/protocol/surfaces/#open-and-close) 关闭或打开的表面上的轮播会绘制但不移动、不发送。

**键盘：** 轮播从不接受焦点。要从键盘步进，在你的程序中处理按键（←/→、Home/End）并设置 `index`；用[按键图例](/notes/tern/guides/design/#a-key-legend)展示这些按键。

**手势：** 幻灯片上的横向双指滑动沿手指方向移动一张幻灯片（手指向左：下一张），该方向存在幻灯片时。手指移动时轨道跟随（减少动态效果下不跟随），滑动被取消时弹回。

**样式：**

```html
<div class="sf sf-carousel" data-id="main.shots" data-variant="peek" role="region" aria-roledescription="carousel">
	<div class="sf-carousel-stage" style="--sf-carousel-h: 200px">
		<div class="sf-carousel-view">
			<div class="sf-carousel-track" style="--sf-carousel-i: 1" aria-live="polite">
				<div class="sf-carousel-slide" role="group" aria-roledescription="slide" aria-label="1 of 5" aria-hidden="true">…</div>
				<div class="sf-carousel-slide on" role="group" aria-roledescription="slide" aria-label="2 of 5" aria-hidden="false">…</div>
				<div class="sf-carousel-slide peek" …>…</div>
				…
			</div>
		</div>
		<button class="sf-carousel-arrow prev" aria-label="Previous slide">…</button>
		<button class="sf-carousel-arrow next" aria-label="Next slide">…</button>
		<span class="sf-carousel-count" aria-hidden="true">2 / 5</span>
	</div>
	<div class="sf-carousel-foot">
		<span class="sf-carousel-cap">screenshot-2.png</span>
		<span class="sf-carousel-nav">
			<button class="sf-carousel-step prev" aria-label="Previous slide">…</button>
			<button class="sf-carousel-step next" aria-label="Next slide">…</button>
		</span>
	</div>
	<div class="sf-carousel-dots" role="group" aria-label="Slides">
		<button class="sf-carousel-dot" aria-label="Slide 1: screenshot-1.png"></button>
		<button class="sf-carousel-dot on" aria-current="true" …></button>
		…
	</div>
	<div class="sf-carousel-strip" role="group" aria-label="Slides">
		<button class="sf-carousel-thumb sf-thumb-ready" aria-label="Slide 1: screenshot-1.png">
			<span class="sf-carousel-ph" aria-hidden="true">…</span><img class="sf-thumb" aria-hidden="true">
		</button>
		…
	</div>
</div>
```

每种外观都有每个部分；外观的规则显示它自己的（`data-variant`）。

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-carousel` |
| 外观 | `.sf-carousel[data-variant='arrows']` |
| 幻灯片盒（裁剪轨道） | `.sf-carousel-view` |
| 一张幻灯片 / 当前 / 窥视的 | `.sf-carousel-slide`、`.sf-carousel-slide.on`、`.sf-carousel-slide.peek` |
| 箭头按钮（`arrows`） | `.sf-carousel-arrow.prev`、`.sf-carousel-arrow.next`（端点处 `[disabled]`） |
| 计数器（`peek`） | `.sf-carousel-count` |
| 说明行、说明、步进按钮（`peek`） | `.sf-carousel-foot`、`.sf-carousel-cap`、`.sf-carousel-step` |
| 圆点（`arrows`） | `.sf-carousel-dots`、`.sf-carousel-dot`（`.on`） |
| 胶片条和缩略图（`strip`） | `.sf-carousel-strip`、`.sf-carousel-thumb`（`.on`；图片显示后 `.sf-thumb-ready`） |
| 幻灯片高度、幻灯片宽度、间距 | `--sf-carousel-h`、`--sf-carousel-w`（`peek` 中为 `84%`，否则 `100%`）、`--sf-carousel-gap` |

说明以区域字体绘制（应用中无衬线，默认区域中等宽）；计数器始终是无衬线等宽数字。

```lua
local ui = tern.ui

local shots = {}
for i, shot in state.shots do
	shots[i] = ui.node("image", { blob = shot.blob, alt = shot.name, title = shot.name })
end

return ui.col({
	ui.node("carousel", { key = "shots", index = state.shot }, shots),
	ui.node("carousel", { variant = "strip", h = "12lines", loop = true }, shots),
})
```

程序镜像该事件：

```lua
-- event(state, ev, cx)
if ev.ev == "change" and ev.id == "main.shots" then
	state.shot = ev.value
end
```

TSX（TypeScript SDK）中的相同示例：

```tsx
<col>
   <carousel key="shots" index={shot} onChange={(ev) => setShot(ev.value)}>
      {shots.map((s) => <image blob={s.blob} alt={s.name} title={s.name} />)}
   </carousel>
   <carousel variant="strip" h="12lines" loop>
      {shots.map((s) => <image blob={s.blob} alt={s.name} title={s.name} />)}
   </carousel>
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-carousel.light.png" srcset="../figures/elements-data-carousel.light.png 2x" alt="一个 peek 轮播：一幅天蓝色山景图片填满当前幻灯片，右上角有玻璃药丸写着 2 / 5，下一张——一张变暗的 release-notes 卡片——在右缘窥入，幻灯片下方是说明 screenshot-2.png，右侧有小的上一张和下一张按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-carousel.dark.png" srcset="../figures/elements-data-carousel.dark.png 2x" alt="一个 peek 轮播：一幅天蓝色山景图片填满当前幻灯片，右上角有玻璃药丸写着 2 / 5，下一张——一张变暗的 release-notes 卡片——在右缘窥入，幻灯片下方是说明 screenshot-2.png，右侧有小的上一张和下一张按钮">
<figcaption>默认的 <code>peek</code> 外观：下一张幻灯片窥入，幻灯片上有计数器，幻灯片的 <code>title</code> 作为其说明。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-carousel-arrows.light.png" srcset="../figures/elements-data-carousel-arrows.light.png 2x" alt="两个 arrows 轮播。第一个显示一幅黎明山景图片，右缘上只有一个下一张箭头，下方五个页码圆点，第一个是更宽的药丸。第二个开着 loop，显示一张 release-notes 卡片夹在上一张和下一张箭头之间，第三个圆点为当前">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-carousel-arrows.dark.png" srcset="../figures/elements-data-carousel-arrows.dark.png 2x" alt="两个 arrows 轮播。第一个显示一幅黎明山景图片，右缘上只有一个下一张箭头，下方五个页码圆点，第一个是更宽的药丸。第二个开着 loop，显示一张 release-notes 卡片夹在上一张和下一张箭头之间，第三个圆点为当前">
<figcaption><code>arrows</code> 外观：没有 <code>loop</code> 时在第一张幻灯片上没有回头路；开 <code>loop</code> 时两个箭头都在。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-carousel-strip.light.png" srcset="../figures/elements-data-carousel-strip.light.png 2x" alt="两个 strip 轮播。各自显示其幻灯片，下方一行五个缩略图：四幅缩放的图片和 release-notes 幻灯片的一个文档瓦片。第一个中，第二幅图片为当前，其缩略图以蓝色描边；第二个中，release-notes 卡片为当前，其文档瓦片被描边">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-carousel-strip.dark.png" srcset="../figures/elements-data-carousel-strip.dark.png 2x" alt="两个 strip 轮播。各自显示其幻灯片，下方一行五个缩略图：四幅缩放的图片和 release-notes 幻灯片的一个文档瓦片。第一个中，第二幅图片为当前，其缩略图以蓝色描边；第二个中，release-notes 卡片为当前，其文档瓦片被描边">
<figcaption><code>strip</code> 外观：<code>image</code> 幻灯片的缩略图是它自己的图片，其他任何幻灯片得到通用瓦片。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-carousel-ends.light.png" srcset="../figures/elements-data-carousel-ends.light.png 2x" alt="处于最后一张幻灯片——一幅夜景山景图片——的两个轮播。peek 的把最后一张幻灯片对齐到右缘，前一张从左侧窥入，显示 5 / 5 并淡化其下一张按钮；arrows 的开着 loop，保留两个箭头">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-carousel-ends.dark.png" srcset="../figures/elements-data-carousel-ends.dark.png 2x" alt="处于最后一张幻灯片——一幅夜景山景图片——的两个轮播。peek 的把最后一张幻灯片对齐到右缘，前一张从左侧窥入，显示 5 / 5 并淡化其下一张按钮；arrows 的开着 loop，保留两个箭头">
<figcaption>最后一张幻灯片：没有 <code>loop</code> 时前进的方向关闭；有它时，下一张箭头绕回第一张幻灯片。</figcaption>
</figure>

## `media`

以其路径命名的文件，Tern 读取它并在打开文件所用的同一媒体查看器中显示。除路径外不发送任何东西：Tern 自己加载字节。用它显示你的程序写出的截图、工具读取的文件，或变更图片的前后对比；只存在于程序内存中的图片则发送 [`image`](#image)。

**显示什么。** Tern 按内容而非扩展名对文件分类，并用其媒体查看器绘制：栅格图片和 SVG（缩放和平移，一个 ⓘ 显示图片信息）、3D 模型、平台阅读器中的 PDF，以及 Tern 播放器中的音频和视频（可拖动的波形或时间轴，播放、速度、循环和音量）。查看器上方的一条栏命名文件（及其 `rev`），持有查看器的缩放菜单、ⓘ，以及图片的 Expand——在 Tern 的图片查看器中打开它，双击图片也是这样。3D 模型的材质和贴图文件从模型所在目录加载（设了 `rev` 则来自同一版本）。其他任何内容显示一张卡片代替预览："No preview"（注明文件种类）、"Too large"（超过 64 MB；磁盘上的 PDF、视频或音频文件没有限制）、"Not found"（注明路径，或版本）、"LFS object not fetched"、"Not in a git repository"，或 "Can't read the file"（附原因）。

**哪个文件。** `path` 是绝对路径，或相对于窗格的工作目录（同 `open` 操作的路径解析方式）。对于运行在另一台机器上的程序（远程窗格，或 ssh 进所附主机的 shell），路径在那台机器上，Tern 从那里读取，如同文件块一样；那里的 PDF、视频或音频文件先复制到本机，供平台阅读器或播放器使用。

**版本。** 设了 `rev` 时，Tern 显示 git 存储的版本而非磁盘上的文件：对象 `<rev>:<path relative to its repository root>`，其中 `rev` 是 commit-ish（`HEAD`、一个 sha、`main~2`）或索引的 `:0`（stage 0）。仓库是持有该文件目录的那个，从文件所在机器读取，因此 Git LFS 指针从那台机器的 LFS 存储解析。没有 `rev` 时显示工作树文件。

**快照。** 命名它的帧到达时，Tern 就读取图片、SVG 或模型，即使在看不见的窗格或记录深处，并保留字节。节点进入视野、滚回它，或以相同 `id` 和 `path` 移除又添加时，Tern 显示这些字节而不再次读取文件，因此程序命名截图后立即删除或覆盖它，它仍按原来的样子显示。这持续到表面消失。从磁盘显示的文件（PDF、视频、音频）、`rev` 节点，以及 Tern 重启后恢复的记录在显示时才读取。`screen` 表面的节点不保留任何东西：每次都重新读取文件。

**对比。** 同一表面上 `link` 相同的 `media` 节点一起平移和缩放：放大前/后对比的左侧会把右侧放大到同一位置。

**尺寸。** 节点填满其容器宽度。父元素随内容确定尺寸（如聊天记录或卡片主体）时，其高度为 20 行（`20 × --sf-lh`）。在有余量的 flex 列中（screen 表面的 `main`、以 `min.h` 给了高度的 `col` 或你的样式表），它增长以填满，列太矮时收缩到不小于 6 行。`max.h` 像 `image` 那样限制高度（`"10lines"` 或 `"40ch"`），有限制时 6 行下限让位，因此 `max = { h = "4lines" }` 为 4 行高。`max.w` 限制宽度。在 `row` 中并排时，节点平分其宽度，各取默认高度（或其 `max.h`）。

**回退。** Tern 在其 `hello` 回答的 `kinds` 中列出 `media`。说 [Surface Protocol](/notes/tern/protocol/) 的程序在发送之前检查它（SDK 中 `cx.supports("media")`），否则回退，例如回退到以文件字节为 blob 的 `image`，或一行注明文件。

**画布。** `tern.canvas` 拒绝 `media` 节点（`canvas kind "media" is not supported`）。

**构建：** `tern.ui.node("media", { path = "shots/home.png" })`。没有专用构建器。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `path` | string | 必填 | 文件：绝对路径，或相对于窗格的工作目录 |
| `rev` | string | 无（磁盘上的文件） | 显示 git 的对象 `<rev>:<path>`：commit-ish，或索引的 `:0` |
| `link` | string | 无 | 同一表面上 `link` 相同的节点一起平移和缩放 |
| `max` | `{ w?, h? }` | 无 | 通用属性；`h` 以 `"Nlines"` 或 `"Nch"` 限制高度 |

**子元素：** 无（忽略）。

**事件：** 本版本中没有。查看器自己的控件（缩放、平移、ⓘ 信息）属于 Tern，不告知你的程序。

**样式：**

```html
<div class="sf sf-media" data-id="…">
	<div class="tn-smedia-bar">…the file's name, its rev, the viewer's controls…</div>
	…Tern's media viewer…
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-media` |
| 高度被 `max.h` 限制 | `.sf-media.sf-clip` |

节点有 6px 圆角和淡淡的 `--l1` 描边，并把查看器裁剪在其中。其默认高度和下限是 `.sf-media` 上的 `height` 和 `min-height`，样式表可以修改，例如 `.sf-media[data-role='shot'] { height: calc(12 * var(--sf-lh)) }`。

```lua
local ui = tern.ui

-- the same image before and after a change, side by side, panning together
ui.row({
	ui.node("media", { path = "assets/logo.png", rev = "HEAD", link = "logo" }),
	ui.node("media", { path = "assets/logo.png", link = "logo" }),
})
```

## `web`

以其地址显示、在记录中存活的网页：由系统浏览器引擎绘制的真实页面，不是页面的图片。其下一条说明行显示页面标题（页面报告的那个，否则 `title`，否则其主机）、其主机和 **Visit**——按链接的方式打开页面当前显示的地址。用户在页面中移动时说明跟随页面。

**点击前被动。** 记录中的页面不会困住记录：页面上的滚轮滚动记录，页面不接收按键。点击页面会给它键盘，由一个描边标示：现在它可滚动、接受输入并像浏览器中的页面一样响应点击。Esc 把键盘交回聊天（页面收不到那个 Esc），点击记录中其他任何地方也一样。在浏览器标签中（网页版 Tern）页面保留其按键，点击它外面是回去的方式。

**空闲。** 加载后三十秒，或最后一次拥有键盘后三十秒，未聚焦的页面转入空闲：Tern 在原处保留其静止帧，关闭页面的浏览器引擎。点击会在页面最后显示的地址把它带回来，并带键盘。无法取得静止帧的地方，页面位置显示一张卡片：页面图标、标题、主机和 "Click to load"。聚焦的页面从不空闲。

**懒加载。** 节点首次在窗格中显示之前，没有页面加载：恢复的记录中远处有十个页面，一个也不启动。转入空闲或失败的页面在滚走又滚回时保持原样。

**私有。** 每个页面把其 cookie 和存储保存在一个从不写入磁盘、随页面走、独立于 Tern 和其他每个页面的存储中：它的地址是你的程序选的，不是用户选的。

**哪个地址。** `url` 是绝对的 `http://`、`https://` 或 `file://` 地址。其他任何内容只显示说明行，没有页面。对远程主机上的程序，`file://` 地址和 `localhost`、`127.0.0.1` 或 `[::1]` 上的 `http://` 地址从那台主机加载，如同浏览器块一样（[Browser](/notes/tern/scripts/browser/#opening-and-addressing)）。加载失败的页面显示带浏览器引擎消息的卡片，说明行重复该消息；点击会重试。

**尺寸。** 页面与其容器同宽，高度取自 16:10 盒子，绝不高于窗口的 60%。`w` 和 `h` 是 CSS 长度，写法如 `<img>` 标签的 `width` 和 `height`：数字（px），或 `px`、`%`（`w` 为容器的，`h` 为窗口高度的）、`vw`、`vh`、`ch` 或 `em`；其他任何内容被忽略。只给一个时另一个保持在 16:10；两者都给则是那个盒子。页面绝不宽于其容器。

**回退。** Tern 在其 `hello` 回答的 `kinds` 中列出 `web`。说 [Surface Protocol](/notes/tern/protocol/) 的程序在发送之前检查它，否则回退，例如回退到指向该地址的链接。

**画布。** `tern.canvas` 拒绝 `web` 节点（`canvas kind "web" is not supported`）。

**构建：** `tern.ui.node("web", { url = "http://localhost:3000/", title = "Preview" })`。没有专用构建器。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `url` | string | 必填 | 页面：绝对的 `http(s)://` 或 `file://` 地址 |
| `title` | string | 无（页面的主机） | 页面是什么，供说明行使用，直到页面报告自己的标题 |
| `w` | string 或 number | 容器宽度 | 页面宽度，CSS 长度（见 尺寸） |
| `h` | string 或 number | 宽度的 16:10，至多窗口的 60% | 页面高度，CSS 长度 |

**子元素：** 无（忽略）。

**事件：** 本版本中没有。用户在页面里做的事留在页面里。

**样式：**

```html
<div class="sf sf-web live" data-id="…">
	<div class="sf-web-box">
		<img class="sf-web-sizer" />
		<div class="sf-web-page">
			<div class="sf-web-card">…icon, .sf-web-card-t, .sf-web-card-h, .sf-web-card-n…</div>
			<div class="sf-web-still"></div>
		</div>
	</div>
	<div class="sf-web-cap">
		<span class="sf-web-title">Example Domain</span>
		<span class="sf-web-host">example.com</span>
		<span class="sf-web-err"></span>
		<button class="sf-web-visit">Visit</button>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-web` |
| 其页面已加载进浏览器引擎 | `.sf-web.live` |
| 其页面拥有键盘 | `.sf-web.focused` |
| 空闲，显示其静止帧 | `.sf-web.still` |
| 其页面加载失败 | `.sf-web.failed` |
| 没有页面可加载的地址 | `.sf-web.none` |
| 页面的框（圆角、描边） | `.sf-web-box` |
| 页面不绘制处显示的卡片 | `.sf-web-card` |
| 说明行 | `.sf-web-cap` |

框有 8px 圆角和淡淡的 `--l1` 描边，页面拥有键盘时为强调色描边。页面本身属于浏览器引擎，不接受你样式表的样式。

```lua
local ui = tern.ui

-- a dev server's page beside the notes about it
ui.col({
	ui.text("The preview, live:"),
	ui.node("web", { url = "http://localhost:5173/", title = "Preview", h = "320px" }),
})
```

## `attachment`

一个文件：消息携带的，或输入框即将发送的。给出 `name`，其余交给 Tern：扩展名（来自 `ext`，否则名称，否则 `mime`）决定文件家族及其染色（文档和 PDF 为强调色，表格绿色，代码琥珀色，图片和媒体橙色，其余灰色），以字节计的 `size` 按人们习惯显示（"2.4 MB"），图片的 `blob` 成为缩略图。上传状态内建：`uploading` 或 `processing` 时名称在进度线（`progress` 0–1；没有则扫动）上微微闪动，`error` 用红色描边该附件并显示你的 `error` 文本和重试按钮，`removable` 加一个 ×（忙时标题为 "Cancel upload"）。想展示而不是命名文件时，用 [`media`](#media) 或 [`image`](#image)。

三种外观，由 `variant` 决定：

- **`chip`**（默认）用于消息和列表中的文件：36px 的类型瓦片（家族颜色的染色上的扩展名，或图片缩略图），名称叠加元数据行（"PDF · 2.4 MB"，或你的 `meta`），末尾是裸露的操作图标。
- **`tile`** 用于图片为主的托盘和画廊：68px 缩略图（图片，否则家族图标和扩展名），名称在下方，从中间截断以保住扩展名（`homep…back.pdf`）。角落的 × 悬停时显示（错误时始终显示）；失败的瓦片悬停时提供重试。瓦片没有空间容纳其他 `actions`。
- **`pill`** 用于输入框的托盘：28px 胶囊，带家族图标、名称（中间截断）和 ×。

点击操作按钮发送 `action` 及其 `act`；`remove` 还会立即让附件淡出，因此托盘在你的程序响应之前就有反馈（如果你改它的 `state` 而不是移除它，它会再次显示）。点击其他任何地方会打开 `href`（否则 `path`），与其他可打开节点一样：Tern 打开 URL 或文件。两者都没有时，主体不可点击。

**构建：** `tern.ui.node("attachment", { name = …, size = …, path = … })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `name` | string | `""` | 文件名。也是工具提示和无障碍名称 |
| `variant` | `"chip"` \| `"tile"` \| `"pill"` | `"chip"` | 外观（见下）。其他值读作 `"chip"` |
| `ext` | string | 取自 `name`，否则 `mime` | 显示并用于文件家族的扩展名（去掉前导 `.`） |
| `mime` | string | `""` | MIME 类型；扩展名说明不了什么时决定家族（`image/*`、`audio/*`、`video/*`、`text/*`、`application/pdf`） |
| `size` | number | 无 | 以字节计的大小，默认元数据中按十进制单位显示（"2.4 MB"） |
| `meta` | string | `"EXT · size"` | 静止时 chip 的元数据行，取代默认 |
| `blob` | string | 无 | 图片 blob id（`b` 动作的 sha256）：图片文件的缩略图（chip 瓦片和 `tile`）。作为 [`image`](#image) blob 解码；到达时显示 |
| `href` | string | 无 | 点击附件时打开 |
| `path` | string | 无 | 没有 `href` 时点击打开的文件 |
| `state` | `"idle"` \| `"uploading"` \| `"processing"` \| `"error"` \| `"done"` | `"idle"` | 上传状态；忙状态闪动名称并绘制进度线，`error` 用红色描边它 |
| `progress` | number | 无 | 忙时的 0–1（受限）；元数据显示 "Uploading · 62%"。没有则线扫动 |
| `error` | string | `"Upload failed"` | `error` 状态下的元数据行和工具提示后缀 |
| `removable` | boolean | `false` | 加一个发送 `remove` 的 ×（忙时标题为 "Cancel upload"） |
| `actions` | `{ { act: string, icon?: string, title?: string } }` | `{}` | × 之前的操作图标，按顺序（`chip` 和 `pill`）：附件上是列表，不是通用的 `{ click, menu }` 表。`icon` 是[图标名](#icon-names)（默认：`act`），`title` 是工具提示和无障碍名称（默认：`act` 首字母大写）。`error` 会加 `retry`，除非已列出 |

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `chip` | 类型瓦片、名称、元数据行、操作图标 | 消息、列表和卡片中的文件 |
| `tile` | 68px 缩略图，名称在下方，角落 × | 图片托盘和画廊 |
| `pill` | 28px 胶囊：图标、名称、× | 输入框的附件托盘 |

**子元素：** 无（忽略）。

**事件：** 点击操作按钮：`remove`（×）、`retry`，或你的 `actions` 之一：

```lua
{ ev = "action", id = "main.report", act = "remove" }
```

以 [              ](/notes/tern/protocol/surfaces/#open-and-close) 关闭或打开的表面上的附件绘制但不发送，且移除时不淡出。

**键盘：** 附件从不接受焦点。在你的程序中驱动键盘选择（比如输入框中的 Backspace 移除最后一个 pill：移除该节点）。

**样式：**

```html
<div class="sf sf-attachment busy" data-id="…" data-variant="chip" data-state="uploading" data-type="sheet"
	role="group" aria-label="runs-2026-10.csv" aria-busy="true" title="runs-2026-10.csv">
	<div class="att-tile" aria-hidden="true"><span class="att-ext">CSV</span></div>
	<div class="att-body">
		<span class="att-name sf-fx-shimmer">runs-2026-10.csv</span>
		<span class="att-meta">Uploading · 62%</span>
	</div>
	<div class="att-acts">
		<button class="att-act" data-act="remove" title="Cancel upload" aria-label="Cancel upload">…</button>
	</div>
	<div class="att-bar" role="progressbar" aria-valuenow="62"><i></i></div>
</div>
```

`tile` 把 `.att-name` 放在 `.att-tile` 之下，其图标和扩展名在 `.att-face` 中，其 × 作为瓦片内的 `button.att-act.att-x`；`pill` 是 `.att-ic`、`.att-name` 和 `.att-acts`。

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-attachment` |
| 外观、状态、文件家族 | `.sf-attachment[data-variant]`、`[data-state]`、`[data-type]`（`image`、`pdf`、`sheet`、`code`、`archive`、`audio`、`video`、`doc` 或 `file`） |
| 可打开 / 忙 / 移除中 | `.sf-attachment.openable`（有 `href`/`path`）、`.busy`（上传或处理中）、`.removing`（移除点击在等你的程序） |
| 类型瓦片或缩略图盒 | `.att-tile`（内部；图片显示时 `.sf-thumb-ready`，`img.sf-thumb` 为图片） |
| 瓦片的脸、扩展名、pill 的图标 | `.att-face`、`.att-ext`、`.att-ic`（内部，可能变化） |
| 名称和元数据 | `.att-body`、`.att-name`、`.att-meta`（内部，可能变化） |
| 操作按钮 | `.att-acts`、`.att-act[data-act]`（内部）；瓦片的角落 × `.att-x`，其重试 `.att-retry` |
| 进度线 | `.att-bar > i`（内部；没有 `progress` 时 `.indeterminate`） |

`data-type` 设置 `--tc`，家族颜色。`--att-bar` 是进度线的颜色，processing 时为 `--live`。

```lua
local ui = tern.ui

ui.node("attachment", { name = "homepage-feedback.pdf", size = 2400000, path = "/tmp/homepage-feedback.pdf",
	actions = { { act = "download", icon = "download", title = "Download" } } })
ui.node("attachment", { name = "runs-2026-10.csv", state = "uploading", progress = 0.62, removable = true })
-- a composer tray
ui.node("row", { gap = "sm", wrap = true }, {
	ui.node("attachment", { variant = "pill", name = "report.pdf", removable = true, key = "report" }),
	ui.node("attachment", { variant = "tile", name = "shot-1.png", blob = state.shot, removable = true }),
})
```

TSX（TypeScript SDK）中的相同示例：

```tsx
<attachment name="homepage-feedback.pdf" size={2_400_000} path="/tmp/homepage-feedback.pdf"
   actions={[{ act: 'download', icon: 'download', title: 'Download' }]} />
<attachment name="runs-2026-10.csv" state="uploading" progress={0.62} removable
   onAction={{ remove: () => cancel('runs') }} />
<attachment variant="tile" name="spec.pdf" state="error" error="Too large" removable />
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-attachment.light.png" srcset="../figures/elements-data-attachment.light.png 2x" alt="homepage-feedback.pdf 的 chip，PDF · 2.4 MB，带下载图标；runs-2026-10.csv 的 chip，以 62% 上传并带进度线；三个瓦片：一张截图缩略图、runs.csv 和红描边的 spec.pdf；两个 pill report.pdf 和 shot.png，带 × 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-attachment.dark.png" srcset="../figures/elements-data-attachment.dark.png 2x" alt="homepage-feedback.pdf 的 chip，PDF · 2.4 MB，带下载图标；runs-2026-10.csv 的 chip，以 62% 上传并带进度线；三个瓦片：一张截图缩略图、runs.csv 和红描边的 spec.pdf；两个 pill report.pdf 和 shot.png，带 × 按钮">
<figcaption>三种外观：chip、瓦片和输入框 pill。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-attachment-chip.light.png" srcset="../figures/elements-data-attachment-chip.light.png 2x" alt="六个 chip：带下载图标的 PDF、带缩略图的图片 chip、以 62% 上传的 CSV、处理中的 JSON 文件、红描边的 parquet 导出，写着 Upload failed · network lost，带重试和 ×，以及一个带自定义元数据行的文件">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-attachment-chip.dark.png" srcset="../figures/elements-data-attachment-chip.dark.png 2x" alt="六个 chip：带下载图标的 PDF、带缩略图的图片 chip、以 62% 上传的 CSV、处理中的 JSON 文件、红描边的 parquet 导出，写着 Upload failed · network lost，带重试和 ×，以及一个带自定义元数据行的文件">
<figcaption>静止、上传中、处理中和失败的 chip；图片在类型瓦片中显示其缩略图。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-attachment-tile.light.png" srcset="../figures/elements-data-attachment-tile.light.png 2x" alt="七个瓦片：带角落 × 的图片缩略图、runs.csv、从中间截断的长 Keynote 名称、以 40% 上传的 upload.zip、处理中的图片、红描边的 spec.pdf、完成的 main.rs">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-attachment-tile.dark.png" srcset="../figures/elements-data-attachment-tile.dark.png 2x" alt="七个瓦片：带角落 × 的图片缩略图、runs.csv、从中间截断的长 Keynote 名称、以 40% 上传的 upload.zip、处理中的图片、红描边的 spec.pdf、完成的 main.rs">
<figcaption>瓦片：图片用缩略图，其余用家族图标和扩展名；名称从中间截断。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-data-attachment-pill.light.png" srcset="../figures/elements-data-attachment-pill.light.png 2x" alt="托盘中的五个 pill：report.pdf、shot.png、从中间截断的长路径、上传中的 video.mov、红色的 big.zip">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-data-attachment-pill.dark.png" srcset="../figures/elements-data-attachment-pill.dark.png 2x" alt="托盘中的五个 pill：report.pdf、shot.png、从中间截断的长路径、上传中的 video.mov、红色的 big.zip">
<figcaption>输入框托盘的 pill。</figcaption>
</figure>

## 相关页面

- [Elements](/notes/tern/elements/)：通用属性、操作和元素索引
- [Motion](/notes/tern/elements/motion/)：量表单元格背后的 `meter` 元素
- [Lists](/notes/tern/elements/lists/)：可选取行，以及 `avatar` 为其绘制标识的 `picker`
- [Inputs and Buttons](/notes/tern/elements/input/)：按钮单元格和选择栏操作背后的 `button`
- [UI Builders](/notes/tern/reference/ui/)：构建器的确切输出
- [Styling views](/notes/tern/styles/)、[Variables](/notes/tern/styles/variables/)、[Supported CSS](/notes/tern/styles/css/)
