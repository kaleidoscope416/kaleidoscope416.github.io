---
title: "状态条、提示与浮层"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/chrome"
published: true
---

边框类（chrome）种类为视图镶边而不是承载内容：沿边缘的 `seg` 分段组成的
`status` 条、瞬时 `toast` 通知，以及悬浮在视图之上的 `overlay` 玻璃面板
（弹出层、选择器、对话框、面板）。

| 种类 | 构建器 | 绘制内容 |
| --- | --- | --- |
| [`status`](#status) | `tern.ui.node("status", …)` | 一条 24 px 的条，含左右两个分段组，变窄时丢弃低优先级的分段 |
| [`seg`](#seg) | `tern.ui.node("seg", …)` | 一个状态分段：图标、spans、tone、可选点击 |
| [`toast`](#toast) | `tern.ui.node("toast", …)` | 窗口 toast 层中的一条通知；节点本身不绘制任何东西 |
| [`overlay`](#overlay) | `tern.ui.node("overlay", …)` | 视图之上的玻璃卡片，居中或锚定，可选模态 |

这些种类都没有专门的构建器；请使用
[              ](/notes/tern/reference/ui/#node)。

## `status`

一条 24 px 高的条，外观是 kit 的状态栏：11.5 px 的 `--t3` 文本、顶部一条
`--l1` 细线，以及页面填充色（`--bg-2`）（除非 `transparent`）。它拥有
自己的子节点：每个子节点都进入左侧组，除了 `side = "right"` 的 `seg`
进入右侧组（推到右缘）。子节点在组内保持原顺序。

**空间分配。** Tern 在绘制该条、该条或其分段变化、以及其区域宽度变化时
测量它。当分段的宽度超出该行时，它隐藏（`.sf-drop`）`priority` 最低的
`seg`。并列时先丢弃离其边缘最远的分段（两侧从各自边缘向内交错：左第 1、
右第 1、左第 2、右第 2、……，其中较晚的被先丢弃，因此精确并列时是右侧的
分段）。带 `min = { w = … }` 的 `seg` 只按其最小宽度计入，并截断到该宽度
并加省略号（`.shrinks`）而不是丢弃。最后一个分段始终保留并截断。不是
`seg` 的子节点永远不会被丢弃或截断。

**构建：** `tern.ui.node("status", { … }, { segs… })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `transparent` | boolean | `false` | 无填充：该条显示其背后的内容（`.transparent`） |
| `aria` | string | `"Status"` | 分组的可访问名称（`aria-label`） |

通用 props 与在任意节点上一样生效（见[元素](/notes/tern/elements/)）。

**子节点：** 由该条决定位置：`side = "right"` 的 `seg` 在右侧组，
其余都在左侧组。

**事件：** 没有自有事件；`actions` 与在任意节点上一样生效。

**样式：**

```html
<div class="sf sf-status" data-id="dock.bar" role="group" aria-label="Status">
	<div class="sf-st-row">
		<div class="sf-st-l"><div class="sf sf-seg" …>…</div></div>
		<div class="sf-st-r"><div class="sf sf-seg" …>…</div></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-status` |
| 无填充 | `.sf-status.transparent` |
| 内边距内的行 | `.sf-st-row`（内部，可能变化） |
| 左侧组 | `.sf-st-l`（内部，可能变化） |
| 右侧组 | `.sf-st-r`（内部，可能变化） |
| 持有截断分段的组（只有这样的组会放弃宽度；另一组保持其分段完整） | `.sf-st-l.shrinks`、`.sf-st-r.shrinks`（内部，可能变化） |

在条上设置 `background` 可改变其填充。

## `seg`

一个状态分段：图标、spans 和 tone，20 px 高，两侧内边距 6 px，圆角
5 px。带 `actions.click`（或 `dblclick`）时它获得 `.sf-act` 和悬停填充
（`--l1`，文本 `--t1`）。子节点（例如一个小 `meter`）位于图标与文本
之间，没有子节点时其容器隐藏。不在 `status` 中的 `seg` 单独绘制为一个
分段。

**构建：** `tern.ui.node("seg", { text = "main", icon = "branch" })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 纯文本（`spans` 缺席时使用） |
| `spans` | spans | 无 | 带样式的文本；优先于 `text` |
| `icon` | string | 无 | 图标名（名称见[数据](/notes/tern/elements/data/#icon)）。未知名称不显示图标 |
| `tone` | string | 无 | `neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user`：为图标着色（`--tc`）并把文本提升到 `--t2`。`neutral` 不给图标着色 |
| `side` | `"right"` | 左 | 在 `status` 内，归入右侧组 |
| `priority` | number | `0` | 该条变窄时的丢弃顺序：越低越先丢弃 |
| `min` | `{ w = extent }` | 无 | 截断到该宽度而不是丢弃。`"20ch"`（字符格）或该行的比例（`0.3`）；`"Nlines"` 在此处被忽略。对 `seg` 而言 `min.w` 不是 CSS `min-width`：由该条的空间分配来应用它，最后剩下的分段会截断到低于它 |
| `actions` | `{ click?, dblclick?, menu?, hold?, outside? }` | 无 | 通用操作（[通用 props](/notes/tern/elements/)）：点击发送 `action` 事件 |

当 `icon` 缺席时，`omp.status.<icon>` 形式的 `role` 也会选定一个图标；
这是给 omp 用的。

**子节点：** 依次绘制在图标与文本之间的 `.sf-seg-k` 容器里。

**事件：** 没有自有事件；`actions` 与在任意节点上一样发送 `action` 事件
（`{ev = "action", id, act}`）。

**样式：**

```html
<div class="sf sf-seg sf-act" data-id="dock.bar.branch" data-tone="accent">
	<span class="sf-seg-ic"><svg class="ico">…</svg></span>
	<span class="sf-seg-k sf-hidden"></span>
	<span class="sf-seg-t">main</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点本身 | `.sf-seg` |
| 可点击 | `.sf-seg.sf-act` |
| 带 tone | `.sf-seg[data-tone='warning']` |
| 为腾出空间被丢弃 | `.sf-seg.sf-drop`（`display: none`） |
| 截断中 | `.sf-seg.shrinks` |
| 图标容器 | `.sf-seg-ic`（12 px，内部，可能变化） |
| 子节点容器 | `.sf-seg-k`（内部，可能变化） |
| 文本 | `.sf-seg-t`（省略号、表格数字，内部，可能变化） |

```lua
local ui = tern.ui

local function bar(state)
	return ui.node("status", { key = "bar" }, {
		ui.node("seg", { key = "branch", icon = "branch", text = state.branch, priority = 3 }),
		ui.node("seg", {
			key = "path",
			spans = { ui.span(state.path, "path") },
			min = { w = "12ch" },
			priority = 5,
		}),
		ui.node("seg", {
			key = "errors",
			side = "right",
			icon = "warn",
			tone = state.errors > 0 and "error" or "neutral",
			text = tostring(state.errors),
			priority = 4,
			actions = { click = "show-errors" },
		}),
		ui.node("seg", { key = "clock", side = "right", text = state.clock, priority = 1 }),
	})
end

return { dock = ui.col({ bar(state) }) }
```

面板变窄时，先丢弃 `clock`，再丢弃 `branch`；在 `errors` 被丢弃之前，
`path` 先截断到 12 格。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-status.light.png" srcset="../figures/elements-chrome-status.light.png 2x" alt="dock 中的两条状态条：完整条带有 branch、path、红色告警计数和时钟；下方是更窄的副本，时钟消失，path 以省略号结尾">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-status.dark.png" srcset="../figures/elements-chrome-status.dark.png 2x" alt="dock 中的两条状态条：完整条带有 branch、path、红色告警计数和时钟；下方是更窄的副本，时钟消失，path 以省略号结尾">
<figcaption><code>errors = 2</code> 的状态条，下方是同一条但被限制在 dock 的 45%（<code>max = { w = 0.45 }</code>）：<code>clock</code> 被丢弃，<code>path</code> 被截断。</figcaption>
</figure>

## `toast`

一条瞬时通知。节点自身的元素为空且隐藏
（`.sf-toast { display: none }`、`aria-hidden`）；Tern 通过 kit 的 toast
层显示通知：一块 12 px 圆角的玻璃通知，固定在窗口底部中央（距底部
28 px），随文本自适应大小，超过 560 px（或窗口宽度减 32 px）时换行，
位于 `<body>` 之下而不是你的 surface 内。当你的 dock 在屏幕上有内容
（输入区）时，toast 改为升到其上方 12 px 处，因此绝不会盖住你的输入。
在手机上，toast 改为从顶栏下方落入。它在节点首次绘制时显示，此后每当
消息、tone、停留时长或 action 变化时再次显示；其他 prop 变化不会让它
重新显示，节点滚出长记录流又滚回来也不会。toast 只在"新"的时候才算
新闻，因此以下情况保持安静，直到它们变化：窗口接入时已存在于你树中的
toast（Tern 启动、手机打开或重连）、你的面板不在视野内时到达的 toast
（另一个标签页、缩略图、手机的 watch 卡片），以及你的面板在其停留结束
后才绘制的 toast（一分钟后再次显示其标签页）。每个窗口各自按 toast
到达它的时间自行判断。整个窗口同时只显示一个 toast。新 toast 就地替换
前一个，但被动的 success 或 info 通知不会打断 button、warning 或
error。被抑制的通知不排队。toast 自到达起停留 2.2 秒（success）、
5.2 秒（info、warning、error）或 6 秒（带 `action`），然后淡出。`ttl`
可以缩短这个时间。移除节点会移除仍在显示的 toast（无论是否已滚出记录
流），而稍后在同一 id 下添加的节点是一条新 toast：即使 props 相同也会
显示。

带 `action` 时，toast 会在文本后显示一个按钮（kit 的 action toast），
标签为 `label`，否则以菜单字符串的方式标注 action 名（`undo` 显示为
Undo）。点击它会把 toast 收起，并为 toast 节点发送 `action` 事件。
修改 `action` 或 `label` 会更新按钮。

要在处理器中显示通知而不保留节点，可使用 `cx:toast`（见
[Host API](/notes/tern/reference/api-host/)）。

**构建：** `tern.ui.node("toast", { text = "Saved", tone = "success" })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 消息 |
| `sub` | string | `""` | 其后的一条细节：仅第一行，至多 120 字符，为空时隐藏 |
| `tone` | string | success | `error` 以告警形式播报，`warning` 或 `warn` 显示琥珀色警告，`info`、`accent`、`neutral`、`pending` 或 `muted` 显示信息图标，`success` 显示对勾 |
| `ttl` | number (ms) | 无 | 经过这么多 ms 后收起（截断；负数被忽略）。它只能缩短停留；超过 2.2 秒 / 5.2 秒后 toast 本就已消失 |
| `action` | string | 无 | 操作名（允许 `name=value`）：文本后的一个按钮，且 toast 停留 6 秒 |
| `label` | string | action 名，按菜单字符串方式标注 | 按钮文本 |

**子节点：** 无（被忽略）。

**事件：** 点击其 `action` 按钮时发送 `action`
（`{ev = "action", id, act, value?}`）；其余情况无。

**样式：**

```html
<!-- the node, in your surface -->
<div class="sf sf-toast" data-id="main.saved" data-tone="error" aria-hidden="true"></div>
<!-- what shows, under <body> -->
<div class="toast err" role="alert" aria-live="assertive">
	<svg class="ico" aria-hidden="true">…</svg><span>Save failed</span><span class="toast-sub">disk full</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点（始终隐藏） | `.sf-toast` |
| 显示的通知 | kit 的 `.toast`、`.toast.info`、`.toast.err`（在你的 surface 之外） |

通知位于你的区域之外，因此限定在
`[data-surface='plugin.<plugin>.<block>']` 的样式表够不到它。把它的
外观当作 Tern 的。

```lua
local ui = tern.ui
-- show a toast while state.notice is set; bump state.notice_n to re-show the
-- same text (a new key is a new node, which shows on its first draw)
local main = { ui.text(state.body) }
if state.notice then
	table.insert(main, ui.node("toast", {
		key = "notice" .. state.notice_n,
		text = state.notice,
		sub = state.detail,
		tone = state.failed and "error" or "success",
		ttl = 1500,
	}))
end
return { main = ui.col(main) }
```

当 `state.notice = "Save failed"`、`state.failed = true` 且
`state.detail = "disk full: /Users/me/notes"` 时，通知显示在窗口底部：

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-toast.light.png" srcset="../figures/elements-chrome-toast.light.png 2x" alt="窗口底部中央的错误 toast：警告图标、Save failed，以及细节 disk full: /Users/me/notes，位于带红色描边环的玻璃通知中">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-toast.dark.png" srcset="../figures/elements-chrome-toast.dark.png 2x" alt="窗口底部中央的错误 toast：警告图标、Save failed，以及细节 disk full: /Users/me/notes，位于带红色描边环的玻璃通知中">
</figure>

## `overlay`

`layer` 区域中的浮动玻璃卡片：弹出层、选择器、对话框、全屏面板，或停靠
在 layer 边缘的面板（sheet）或抽屉（drawer）（[面板与抽屉](#sheets-and-drawers)）。
节点的元素覆盖整个 layer 但让指针穿透；其内部有一个可选的变暗背景
（带 `modal` 时）和卡片。卡片有可选的标题行（`head`，可带 `icon`、
浅色 `meta` 和 `end` 控件，如同 [      ](/notes/tern/elements/layout/#card) 的头部）、
一个可滚动并容纳子节点的主体，以及可选的底栏（`foot`）放置面板的
按钮。它以短促的弹出（缩放与淡入，220 ms）出现，停靠式则从其边缘
滑入，背景随之淡入；在减弱动效下卡片就地淡入，没有弹出或滑动。

把 overlay 放进视图的 `layer`：

```lua
return { main = …, layer = ui.col({ ui.node("overlay", { … }, { … }) }) }
```

**位置（`anchor`）。**

| `anchor` | 类 | 位置 |
| --- | --- | --- |
| 缺省、`"center"`、任何未知值 | `.at-center` | 居中于 layer（12 px 内边距） |
| `"top"` | `.at-top` | 水平居中，距顶部 40 px |
| `"bottom"` | `.at-bottom` | 水平居中，距底部 16 px |
| `{ node = id, side = "below" \| "above" }` | `.at-node` | 紧贴节点 `id` 的元素，与其左对齐，相距 4 px，在 `side` 一侧（默认 below） |
| `{ caret = id }` | `.at-caret` | editor/input `id` 的光标下方，左侧 10 px，使行文本与输入的文本对齐 |
| 任意值，且 `side = "right"` 或 `"left"` | `.at-side.side-right`、`.side-left` | 停靠到该边缘的全高面板（sheet），宽 `size`（[面板与抽屉](#sheets-and-drawers)） |
| 任意值，且 `side = "bottom"` | `.at-side.side-bottom` | 沿底边停靠的抽屉，全宽，高 `size`，带抓取条 |

节点与光标锚在每次更新后都会重新放置（锚可能移动）：当卡片能放得下、
或首选侧的空间不少于另一侧时，卡片放在首选侧，否则翻转（最终在上方时
为 `.above`），被钳制在 layer 内 8 px，空间不足时获得 `max-height`
（其主体滚动）。锚未绘制时卡片隐藏（`.lost`）；光标锚指向的节点不是
`editor` 或 `input` 时视同未绘制。`id` 是完整节点 id（`main.draft`）。

**尺寸（`size`）。** `sm` 320 px、`md` 480 px、`lg` 720 px 宽（绝不宽于
layer），或 `full`：填满 layer 的面板，内缩 8 px，圆角 `--r-panel`。
默认：节点与光标锚为 `sm`，其余为 `md`。未知值回落到默认。对停靠
overlay，`size` 是面板的宽度或抽屉的高度，可以是 layer 的比例（见
[面板与抽屉](#sheets-and-drawers)）。

**覆盖视图。** 当 layer 中存在 `modal` 或 `full` overlay（或
`picker`）时，Tern 给 `main` 和 `dock` 区域加上 `.sf-covered`：其下
所有动画暂停（`animation-play-state: paused`），使变暗与模糊之下的
背景保持渲染时的样子。面板消失时该类也随之移除。

**按键。** overlay 永不抢占键盘。按键继续送往你的 block 的 `key`
处理器，因此要按自己的状态来路由（状态里有打开的对话框，意味着
↑/↓/Enter/Escape 作用于它）。`modal` 的背景会接管指针：点击它不会
到达其下的任何东西。要在卡片外按下时关闭 overlay，给它
`actions = { outside = "close" }`：按下背景会发送该 `action`，就像
按下落在 overlay 自身节点之外的位置一样；`main` 与 dock 中的东西都
收不到它。也要在 Escape 时关闭它，以及通过其内部的按钮关闭。omp 的
只读面板 sheet（`role` 为 `omp.overlay.report`、`.context`、
`.usage`、`.sessionInfo`、`.jobs`、`.hotkeys`、`.btwHistory`、
`.spotlight`）是例外：按下它们的背景会替程序键入 Escape，从而关闭
它们，如同在 Tern 自己的弹出层外点击一样。

**构建：** `tern.ui.node("overlay", { head = …, anchor = …, size = …, modal = … }, children)`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `anchor` | `"center"`、`"top"`、`"bottom"`、`{node, side?}`、`{caret}` | `"center"` | 位置，见上文 |
| `side` | `"right"`、`"left"`、`"bottom"` | 无 | 把卡片停靠到 layer 的该边缘：全高面板（`right`、`left`）或抽屉（`bottom`）。优先于 `anchor`；其他值不停靠 |
| `variant` | `"edge"`、`"inset"` | `"edge"` | 配合 `side`：与边缘平齐，或浮离边缘 8 px 并带圆角。没有 `side` 时被忽略；未知值按 `edge` 解读 |
| `size` | `"sm"`、`"md"`、`"lg"`、`"full"`，或 (0, 1] 内的数字 | 锚定时 `sm`，否则 `md` | 卡片宽度或全屏面板。带 `side` 时：面板的宽度或抽屉的高度，`"full"` 按 `md` 解读；数字是 layer 的比例，且仅在带 `side` 时生效 |
| `modal` | boolean | `false` | 变暗的背景（`--dim`）并接管指针；`aria-modal="true"`；覆盖 `main`/`dock` |
| `head` | 文本（字符串或 spans） | 无 | 标题行；文本为空或全空白时没有标题行（`.nohead`） |
| `icon` | 图标名 | 无 | 标题前 16px 的 `--t3` 图标；优先于 omp role 隐含的那个 |
| `meta` | 文本（字符串或 spans） | 无 | 标题后的浅色文本 |
| `end` | 一个子节点的 id | 无 | 该子节点绘制在标题行右端而不是主体中：关闭或设置的 `button`，分段式 `tabs` |
| `foot` | 一个子节点的 id | 无 | 该子节点绘制在主体之下的底栏中：面板的操作，一行 `button`（主按钮放最后） |
| `aria` | string | `head` 文本 | 卡片的可访问名称（卡片上的 `aria-label`；作为通用 prop 它也会标注节点） |

`omp.overlay.<name>` 形式的 `role` 会为 omp 的面板 sheet 添加头部
图标；其他 role 不显示图标，除非你给出 `icon`。与 card 上一样，
`end` 是 Luau 关键字（写成 `["end"] = …`），各 SDK 对 `end` 和
`foot` 接受一个节点，把它作为键为 `end` 或 `foot` 的子节点加入。

**面板度量。** 居中、top、bottom、full 或停靠的 overlay 是 sheet：
其标题行至少 52 px 高，`padding: 0 18px`，标题为 `550 14px/1.3`
sans、字距 `-0.012em`，主体是间距 16 px、`padding: 16px 18px` 的列。
锚定到节点或光标的 overlay 是 popup，保持紧凑度量：主体是间距
4 px、内边距 4 px 的列。底栏（卡片上的 `foot` 类）贴在滚动主体之下的
卡片底边：`padding: 9px 12px`，顶部一条 `--l1` 细线，对从其下滚过的
内容加毛玻璃效果，并带卡片的底部圆角。omp 自己的 overlay 保持其
原有外观。

**子节点：** 依次绘制在卡片主体中，`end` 与 `foot` 子节点除外。
卡片内的 `list` 获得 popup 行的外观。

**事件：** 没有自有事件；子节点发送它们自己的（`select`、
`activate`、`action` 等），`actions` 与在任意节点上一样生效。

**样式：**

```html
<div class="sf sf-overlay sz-sm at-center modal" data-id="layer.confirm" data-role="notes.confirm">
	<div class="sf-ov-dim" aria-hidden="true"></div>
	<div class="sf-ov-card" role="dialog" aria-modal="true" aria-label="Delete 3 notes?">
		<div class="sf-ov-head">
			<span class="sf-ov-ic sf-hidden" aria-hidden="true"></span>
			<span class="sf-ov-title">Delete 3 notes?</span>
			<span class="sf-ov-meta"><!-- meta spans --></span>
			<div class="sf-ov-end"><!-- the end child --></div>
		</div>
		<div class="sf-ov-body">…children…</div>
		<div class="sf-ov-foot"><!-- the foot child --></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点（覆盖整个 layer） | `.sf-overlay` |
| 锚 | `.sf-overlay.at-center`、`.at-top`、`.at-bottom`、`.at-node`、`.at-caret` |
| 尺寸 | `.sf-overlay.sz-sm`、`.sz-md`、`.sz-lg`、`.sz-full`；比例形式没有类 |
| 停靠 overlay 及其边缘 | `.sf-overlay.at-side`、`.side-right`、`.side-left`、`.side-bottom` |
| 内缩（停靠式） | `.sf-overlay.inset` |
| 模态 | `.sf-overlay.modal` |
| 背景 | `.sf-ov-dim`（内部，可能变化） |
| 卡片 | `.sf-ov-card`（内部，可能变化） |
| 翻转到锚上方的卡片 | `.sf-ov-card.above` |
| 隐藏的卡片，锚已消失 | `.sf-ov-card.lost` |
| 无标题的卡片 | `.sf-ov-card.nohead` |
| 带底栏的卡片 | `.sf-ov-card.foot` |
| 标题行 | `.sf-ov-head`、`.sf-ov-ic`、`.sf-ov-title`、`.sf-ov-meta`、`.sf-ov-end`（内部，可能变化） |
| 主体 | `.sf-ov-body`（内部，可能变化） |
| 底栏 | `.sf-ov-foot`（内部，可能变化） |
| 抽屉的抓取条 | `.sf-overlay.side-bottom > .sf-ov-card::before`（内部，可能变化） |
| 被 sheet 覆盖的区域 | `.sf-main.sf-covered`、`.sf-dock.sf-covered` |

卡片是液态玻璃：12 px 圆角、`--modal-fill` 配
`backdrop-filter: var(--modal-filter)`（玻璃自行点亮边缘）以及模态
阴影。背景是 `--dim`。停靠卡片的宽度（sheet）或高度（drawer）是
`--ov-size`，由尺寸类设在 `.sf-overlay.at-side` 上，比例形式时设在
卡片上。见[变量](/notes/tern/styles/variables/)。

一个由按键驱动的确认对话框，按钮放在底栏，每个按钮都显示等效的按键：

```lua
local ui = tern.ui

local function view(state)
	local layer
	if state.confirm then
		layer = ui.col({
			ui.node("overlay", {
				key = "confirm",
				icon = "trash",
				head = { ui.span("Delete " .. #state.marked .. " notes?") },
				size = "sm",
				modal = true,
				foot = "layer.confirm.foot",
			}, {
				ui.text({ ui.span("This can't be undone.", "muted") }),
				ui.node("row", { key = "foot", gap = "sm", justify = "end" }, {
					ui.button("Cancel", { variant = "quiet", keys = { "esc" }, actions = { click = "cancel" } }),
					ui.button("Delete", { variant = "danger", keys = { "enter" }, actions = { click = "delete" } }),
				}),
			}),
		})
	end
	return { main = ui.col({ … }), layer = layer }
end

local function key(state, k)
	if not state.confirm then return false end
	if k.name == "escape" then state.confirm = false
	elseif k.name == "enter" then delete_marked(state); state.confirm = false
	else return false end
	return true
end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-modal.light.png" srcset="../figures/elements-chrome-overlay-modal.light.png 2x" alt="一个小的玻璃对话框，带垃圾桶图标，标题为 Delete 3 notes?，居中悬浮于变暗的视图之上，含一句 This can't be undone，以及一条底栏，其中有一个带 esc 键帽的安静 Cancel 按钮和一个带 return 键帽的红色 Delete 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-modal.dark.png" srcset="../figures/elements-chrome-overlay-modal.dark.png 2x" alt="一个小的玻璃对话框，带垃圾桶图标，标题为 Delete 3 notes?，居中悬浮于变暗的视图之上，含一句 This can't be undone，以及一条底栏，其中有一个带 esc 键帽的安静 Cancel 按钮和一个带 return 键帽的红色 Delete 按钮">
<figcaption>带 <code>head</code>、<code>icon</code> 和 <code>foot</code> 的 <code>modal</code>、<code>sm</code> overlay：背景使其下的视图变暗。</figcaption>
</figure>

一个停靠在 dock 中键为 `draft` 的编辑器（`dock.draft`）光标处的补全
弹出层。没有 `size` 即为 `sm`；没有 `head`，因此卡片就只是列表：

```lua
layer = ui.col({
	ui.node("overlay", { key = "complete", anchor = { caret = "dock.draft" } }, {
		ui.node("list", { key = "items", selected = "layer.complete.items.review" }, {
			ui.node("item", { key = "review", label = "/review", detail = "review the working tree" }),
			ui.node("item", { key = "revert", label = "/revert", detail = "undo the last edit" }),
			ui.node("item", { key = "rename", label = "/rename", detail = "rename the session" }),
		}),
	}),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-caret.light.png" srcset="../figures/elements-chrome-overlay-caret.light.png 2x" alt="一块玻璃补全列表，列出 /review、/revert 和 /rename，悬浮在视图底部单行编辑器的光标上方">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-caret.dark.png" srcset="../figures/elements-chrome-overlay-caret.dark.png 2x" alt="一块玻璃补全列表，列出 /review、/revert 和 /rename，悬浮在视图底部单行编辑器的光标上方">
<figcaption>dock 编辑器上方比下方有更多空间，因此卡片翻转到光标上方（<code>.above</code>）。</figcaption>
</figure>

`list` 和 `item` 见[列表](/notes/tern/elements/lists/)，编辑器见[文本输入](/notes/tern/elements/input/)，
把样式表限定到你的 block 见[样式化视图](/notes/tern/styles/)。

### 面板与抽屉

`side` 把 overlay 停靠到 layer 的边缘而不是让它悬浮。`right` 或
`left` 的**面板（sheet）**是全高面板：顶部是带标题和 `end` 控件的
头部，主体在其下滚动，底部是 `foot` 栏。当检查器、大纲或设置需要待在
它们所描述的内容旁边时选用它，这样视图仍保持在视野内。`bottom` 的
**抽屉（drawer）**贴在底边，顶部圆角并带抓取条：日志、终端、预览，
或从下方升起的简短确认。overlay 的其他一切都照旧：`head`、`icon`、
`meta`、`end`、`foot`、`modal` 和 `aria` 与居中式 sheet 一样生效，
标题行和主体采用 sheet 度量。

卡片从其边缘滑入（320 ms，`--out`）；带 `modal` 时背景在其下淡入、
使视图变暗并接管指针。不带 `modal` 时 layer 的其余部分让指针穿透，
因此 sheet 旁的视图仍然可用。减弱动效时卡片在其边缘就地淡入而不是
滑入。

`variant` 选择外观：

| `variant` | 类 | 外观 |
| --- | --- | --- |
| `"edge"`（默认） | 无 | 与边缘平齐：sheet 为直角，抽屉为 `--r-panel` 顶部圆角，开口侧一条 `--l2` 细线，并向内容投下柔和阴影 |
| `"inset"` | `.inset` | 距每条停靠边缘 8 px，四周都是 `--r-panel`（16 px）圆角，带 overlay 的描边环、边缘光和阴影。内缩式抽屉保留抓取条 |

`side` 优先于 `anchor`；未知的 `side` 不停靠任何位置，`anchor` 照旧
放置卡片。去掉 `side` 后卡片回到其锚。

**尺寸。** sheet 上 `size` 是其宽度，抽屉上是其高度：一个名称，或
layer 的比例。

| `size` | 面板（`left`、`right`）宽度 | 抽屉（`bottom`）高度 |
| --- | --- | --- |
| `"sm"` | 320 px | layer 的 33 % |
| `"md"`（默认） | 400 px | layer 的 50 % |
| `"lg"` | 560 px | layer 的 75 % |
| (0, 1] 内的数字 | layer 宽度的该比例 | layer 高度的该比例 |

sheet 绝不宽于 layer。`"full"`、`0`、大于 1 的数字和未知值按 `"md"`
取尺寸。

**按键。** 与所有 overlay 一样：它永不抢占键盘。把打开的 sheet 或
抽屉保存在你的状态里，在 Escape 或其关闭按钮（一个 `end` 子节点）
时关闭，并通过 props 驱动其内容。其子节点像在任何 overlay 中一样
发送各自的事件。

所选服务的检查器 sheet，以及一个日志抽屉：

```lua
local ui = tern.ui

local function view(state)
	local layer
	if state.inspecting then
		local svc = state.inspecting
		layer = ui.col({
			ui.node("overlay", {
				key = "inspect",
				side = "right",
				modal = true,
				head = "Inspector",
				["end"] = "layer.inspect.close",
				foot = "layer.inspect.foot",
			}, {
				ui.button("", { key = "close", icon = "x", size = "sm", variant = "quiet", title = "Close", actions = { click = "close" } }),
				ui.kv({ { "service", svc.name }, { "image", svc.image }, { "replicas", tostring(svc.replicas) } }),
				ui.node("row", { key = "foot", gap = "sm", justify = "end" }, {
					ui.button("Cancel", { variant = "quiet", keys = { "esc" }, actions = { click = "close" } }),
					ui.button("Apply", { variant = "primary", keys = { "enter" }, actions = { click = "apply" } }),
				}),
			}),
		})
	elseif state.logs then
		layer = ui.col({
			ui.node("overlay", {
				key = "logs",
				side = "bottom",
				size = 0.55,
				icon = "terminal",
				head = "Logs",
				meta = state.logs.service,
				["end"] = "layer.logs.close",
			}, {
				ui.button("", { key = "close", icon = "x", size = "sm", variant = "quiet", title = "Close", actions = { click = "close" } }),
				ui.node("ansi", { text = state.logs.text }),
			}),
		})
	end
	return { main = ui.col({ … }), layer = layer }
end
```

TSX 中的等价写法，`end` 和 `foot` 接受节点：

```tsx
function Layer({ s }: { s: State }) {
   if (s.inspecting)
      return (
         <overlay key="inspect" side="right" modal head="Inspector"
            end={<button icon="x" size="sm" variant="quiet" title="Close" onClick={close} />}
            foot={
               <row gap="sm" justify="end">
                  <button variant="quiet" keys={['esc']} onClick={close}>Cancel</button>
                  <button variant="primary" keys={['enter']} onClick={apply}>Apply</button>
               </row>
            }>
            <kv items={[{ k: 'service', v: s.inspecting.name }, { k: 'replicas', v: String(s.inspecting.replicas) }]} />
         </overlay>
      );
   if (s.logs)
      return (
         <overlay key="logs" side="bottom" size={0.55} icon="terminal" head="Logs" meta={s.logs.service}
            end={<button icon="x" size="sm" variant="quiet" title="Close" onClick={close} />}>
            <ansi text={s.logs.text} />
         </overlay>
      );
   return null;
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet.light.png" srcset="../figures/elements-chrome-overlay-sheet.light.png 2x" alt="六个 deployment 的列表在停靠于右缘的全高玻璃 sheet 之下变暗，sheet 标题为 Inspector 并带关闭按钮，列出 service、image、replicas 和绿色 healthy 状态，底栏有安静的 Cancel 按钮和蓝色 Apply 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet.dark.png" srcset="../figures/elements-chrome-overlay-sheet.dark.png 2x" alt="六个 deployment 的列表在停靠于右缘的全高玻璃 sheet 之下变暗，sheet 标题为 Inspector 并带关闭按钮，列出 service、image、replicas 和绿色 healthy 状态，底栏有安静的 Cancel 按钮和蓝色 Apply 按钮">
<figcaption>带 <code>side: "right"</code> 的 <code>modal</code> sheet：与边缘平齐，按钮放在 <code>foot</code> 中。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-left.light.png" srcset="../figures/elements-chrome-overlay-sheet-left.light.png 2x" alt="停靠在左缘的窄玻璃 sheet，标题为 Services，带列表图标和关闭按钮，列出四个服务及其计数，旁边的 deployment 列表保持未变暗">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-left.dark.png" srcset="../figures/elements-chrome-overlay-sheet-left.dark.png 2x" alt="停靠在左缘的窄玻璃 sheet，标题为 Services，带列表图标和关闭按钮，列出四个服务及其计数，旁边的 deployment 列表保持未变暗">
<figcaption><code>side: "left"</code>、<code>size: "sm"</code>、非模态：旁边的视图保留指针。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-drawer.light.png" srcset="../figures/elements-chrome-overlay-sheet-drawer.light.png 2x" alt="贴在底边、覆盖 deployment 列表下半部分的抽屉，顶部圆角并带抓取条，标题为 Logs，带终端图标和浅色的 api-gateway，一个关闭按钮，以及五行带彩色状态码的请求日志">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-drawer.dark.png" srcset="../figures/elements-chrome-overlay-sheet-drawer.dark.png 2x" alt="贴在底边、覆盖 deployment 列表下半部分的抽屉，顶部圆角并带抓取条，标题为 Logs，带终端图标和浅色的 api-gateway，一个关闭按钮，以及五行带彩色状态码的请求日志">
<figcaption>抽屉：<code>side: "bottom"</code> 配 <code>size: 0.55</code>，即 layer 高度的 55%。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-inset.light.png" srcset="../figures/elements-chrome-overlay-sheet-inset.light.png 2x" alt="圆角玻璃检查器 sheet，浮离右、上、下边缘 8 像素，位于变暗的 deployment 列表之上，带关闭按钮、服务详情，以及其底栏中的蓝色 Apply 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-inset.dark.png" srcset="../figures/elements-chrome-overlay-sheet-inset.dark.png 2x" alt="圆角玻璃检查器 sheet，浮离右、上、下边缘 8 像素，位于变暗的 deployment 列表之上，带关闭按钮、服务详情，以及其底栏中的蓝色 Apply 按钮">
<figcaption>右 sheet 上的 <code>variant: "inset"</code>：它浮离边缘，带 overlay 的边缘光和阴影。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-drawer-inset.light.png" srcset="../figures/elements-chrome-overlay-sheet-drawer-inset.light.png 2x" alt="圆角玻璃抽屉，浮在变暗的 deployment 列表底边上方 8 像素处，带抓取条、重启图标和标题 Restart api-gateway?，一句浅色文字，以及底栏中的 Cancel 和 Restart 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-chrome-overlay-sheet-drawer-inset.dark.png" srcset="../figures/elements-chrome-overlay-sheet-drawer-inset.dark.png 2x" alt="圆角玻璃抽屉，浮在变暗的 deployment 列表底边上方 8 像素处，带抓取条、重启图标和标题 Restart api-gateway?，一句浅色文字，以及底栏中的 Cancel 和 Restart 按钮">
<figcaption>内缩的 <code>modal</code> 抽屉：一个从下方升起的确认。</figcaption>
</figure>

停靠 overlay 的标记与 overlay 相同，边缘类在节点上：

```html
<div class="sf sf-overlay sz-md at-side side-right modal" data-id="layer.inspect">
	<div class="sf-ov-dim" aria-hidden="true"></div>
	<div class="sf-ov-card foot" role="dialog" aria-modal="true" aria-label="Inspector">
		<div class="sf-ov-head">…</div>
		<div class="sf-ov-body">…children…</div>
		<div class="sf-ov-foot"><!-- the foot child --></div>
	</div>
</div>
```
