---
title: "进度与动效"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/motion"
published: true
---

这些类型用于展示进行中的工作与数量。所有动画都由 Tern 自行驱动，因此你的插件从不发送帧：你只需发送一次
`spinner`、`shimmer` 或 `elapsed`，Tern 就会让它持续动起来，直到节点发生变化或消失。用 `spinner` 或
`shimmer` 表示"忙碌"，用 `skeleton` 表示数据尚在途中的视图形状，用 `elapsed` 表示运行中的计时器，用
`rate` 表示吞吐量数字，用 `progress` 表示已知（或未知）的完成比例，用 `meter` 表示使用率等水平或整体
的拆分，用 `chart` 表示序列或拆分，用 `effort` 表示 omp 的思考努力程度图形。

| 类型 | 构建器 | 绘制内容 |
| --- | --- | --- |
| [`spinner`](#spinner) | `tern.ui.node("spinner", …)` | 带可选标签的活动指示器 |
| [`shimmer`](#shimmer) | `tern.ui.node("shimmer", …)` | 一道光带扫过的文本 |
| [`skeleton`](#skeleton) | `tern.ui.node("skeleton", …)` | 内容仍在加载时的占位形状（线条、头像、行、瓷砖或块） |
| [`elapsed`](#elapsed) | `tern.ui.node("elapsed", …)` | 实时计时器或倒计时（`12.3s`、`4:05`） |
| [`rate`](#rate) | `tern.ui.node("rate", …)` | 缓动到每个新值的数字（`42.3 tok/s`） |
| [`progress`](#progress) | `tern.ui.progress(value, label)` | 进度条，确定或不确定 |
| [`meter`](#meter) | `tern.ui.meter(value, label)` | 以条形、环形、块状网格呈现的数值或堆叠部分，或以波浪呈现的实时电平 |
| [`chart`](#chart) | `tern.ui.bars(…)`, `tern.ui.spark(…)` | 热力图、条形图、迷你图、随时间变化的折线或面积图（单序列或多序列）、份额圆环图或带前沿的散点图 |
| [`effort`](#effort) | `tern.ui.node("effort", …)` | 按思考努力程度填充的圆环 |

所有这些类型都没有子节点：传入的子节点会被 Tern 忽略。它们都接受 [Elements](/notes/tern/elements/) 中描述的公共 props
（`id`、`role`、`tone`、`title`、`aria`、`actions` 等）。

## Tern 如何计量动效时间

有两种时钟。

- **CSS 关键帧。** 指示器（spinner）、shimmer、骨架屏、不确定进度条、effort 火焰、图表入场和 meter 填充
  都是文档时钟上的 CSS 动画与过渡。每种类型的关键帧名称列在其 **Styling** 小节中。你可以重新设计它们的
  样式，或替换为自己的 `@keyframes`（见 [Supported CSS](/notes/tern/styles/css/)）。
- **视图的 tick。** `elapsed` 和 `rate` 会改变自己的*文本*，因此视图为它们各自保留一个时钟。它只在计时器
  文本变化时重绘：`short` 格式下一分钟以内每 100 ms 一次，否则每秒一次。缓动进行时，rate 大约每 16 ms
  重绘一次。停止的计时器、完成的倒计时或稳定下来的 rate 则完全不再请求帧。

时间以 **age** 的形式传递，从不使用墙钟时间戳。`elapsed.age` 是你构建节点时已经过去的毫秒数。Tern 把起点
设为"age 到达的时刻 − age"，因此重绘、延迟挂载或重新附着后的重放仍然显示正确的时间。

### 隐藏、遮盖与减弱动效

Tern 给每个区域加上状态类（`.sf-main`、`.sf-dock`、`.sf-layer`）：

| 类 | 何时 | 对动效类型的影响 |
| --- | --- | --- |
| `.sf-paused` | 表面不可见 | Spinner、shimmer 和 effort 关键帧停在原地；skeleton 显示其素色块；Spindle 标记停在静止帧；波浪 meter 停止摆动 |
| `.sf-still` | Tern 的 Reduce Motion 设置开启（默认跟随系统；你可以强制开或关） | 与 `.sf-paused` 相同，还有更多：见下表 |
| `@media (prefers-reduced-motion: reduce)` | 与 `.sf-still` 一起：Tern 将两者同时开启 | 相同；引擎还会为每个面板（sheet）保持住运动元素并缩短淡出（[Transitions and animations](/notes/tern/styles/css/#transitions-and-animations)） |

有些东西不是 CSS，因此 Tern 在渲染时也会读取 Reduce Motion。此时 `meter` 或 `effort` 会立即绘制其数值，
不带首次显示的扫入。

减弱动效下各类型的表现：

| 类型 | 减弱点效 |
| --- | --- |
| `spinner` | 指示器的第一帧保持静止；标签保留 |
| `shimmer` | 以自身颜色的纯文本显示，无扫动 |
| `skeleton` | `shimmer` 和 `pulse` 显示素色柔和块，无光带也无呼吸；`wire` 本来就是静止的 |
| `elapsed` | 继续计时（它是文本，不是运动） |
| `rate` | 继续更新，仍然缓动：缓动运行在视图的 tick 上，不在 CSS 中 |
| `progress` | 确定：填充立即移动。不确定：一个全宽、35% 透明度的填充 |
| `meter` | 无首次显示的生长；后续条形与环形数值直接跳变而非缓动。块状单元格淡入至多 150 ms。波浪停在其电平对应的高度上 |
| `chart` | 热力图列、条形、折线、面积、圆点、图例和圆环分段立即出现（无 `omp-cell`/`omp-bar`/`sf-chart-*` 入场）；悬停的圆点和线条淡入至多 150 ms |
| `effort` | 无扫入或交叉淡出；`max` 时火焰显示但不闪烁 |

在一个面板之下（例如模态选择器），Tern 会加上 `.sf-covered`。其下所有动画都保持自己的帧，直到面板消失。

## `spinner`

一种行内活动指示器，可后接标签。它按内容自适应大小且从不收缩（`flex: none`）。指示器由 `tone` 着色，
未指定时用强调色。标签使用文本颜色。

无标签的 spinner 在指示器之后没有间隙，因为其标签元素在拥有 span 之前一直保持隐藏（`.sf-hidden`）。
如果不设置 `aria`，spinner 会获得 `role="img"`，`aria-label` 设为标签的纯文本；没有标签时为
`"Working"`。

**构建：** `tern.ui.node("spinner", { style = "dots", label = "Fetching" })`。没有专用构建器。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `style` | `"braille"` \| `"dots"` \| `"starburst"` \| `"orbit"` \| `"mark"` | `"braille"` | 指示器。未知值绘制 `braille` |
| `label` | Spans（字符串或 span 列表） | 无 | 指示器后的文本。Span 标记和 `fx` 的用法同 [      ](/notes/tern/elements/text/) |
| `tone` | Tone | accent | 指示器颜色（`[data-tone]`） |
| `aria` | string | 标签文本或 `"Working"` | 可访问名称。设置它会同时去掉自动的 `role="img"` |

各样式：

| `style` | 绘制内容 | 循环 |
| --- | --- | --- |
| `braille` | `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏`，在单行窗口中逐字形显示 | `sf-strip`，1 s，10 步 |
| `starburst` | `·✢✳✶✻✽✻✶✳✢`，omp 的思考图形 | `sf-strip`，1.2 s，10 步 |
| `dots` | 三个圆点依次脉动 | `sf-dot`，1.25 s，延迟 0 / 0.15 / 0.3 s |
| `orbit` | 一个圆点绕淡淡的圆环旋转 | `sf-turn`，0.9 s，18 步 |
| `mark` | Stencil Spindle 标记，其三层依次旋转并在转动中着色 | painted，1.2 s |

Tern 以原生方式绘制 `mark`（`span.sf-spindle`），不用 CSS 关键帧。父级是聊天工作行的 `starburst`
spinner（`chatPart = "working"`，见 [Chat capabilities](/notes/tern/protocol/documents/#chat-capabilities)）
也绘制该标记；omp 的工作行（`role = "omp.working"`）以同样方式获得它。

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<span class="sf sf-spinner" data-id="…" data-tone="info" role="img" aria-label="Fetching">
	<!-- braille / starburst -->
	<span class="sf-spin braille" aria-hidden="true">
		<span class="strip"><span>⠋</span><span>⠙</span>…</span>
	</span>
	<!-- dots:     <span class="sf-dots" aria-hidden="true"><i></i><i></i><i></i></span> -->
	<!-- orbit:    <span class="sf-orbit" aria-hidden="true"><i></i></span> -->
	<!-- Spindle:  <span class="sf-spindle" aria-hidden="true"></span> -->
	<span class="lbl">Fetching</span>
</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-spinner` |
| 按 tone | `.sf-spinner[data-tone='success']` |
| 帧窗口（braille、starburst） | `.sf-spin`、`.sf-spin.braille`、`.sf-spin.starburst`（内部，可能变化） |
| 帧条带（动画元素） | `.sf-spin .strip`（内部，可能变化） |
| 圆点 | `.sf-dots > i`（内部，可能变化） |
| 轨道圆环及其圆点 | `.sf-orbit`、`.sf-orbit > i`（内部，可能变化） |
| Spindle 标记 | `.sf-spindle`（内部，可能变化） |
| 标签 | `.sf-spinner .lbl`（内部，可能变化） |

关键帧为 `sf-strip`（将条带向上平移 100%）、`sf-dot` 和 `sf-turn`。指示器读取 `--tc`（tone 颜色）或
`--accent`。标签读取 `--tv-fg`，回退到 `--t1`。帧窗口宽 `1.2em`、高 `--sf-lh`。Spindle 标记以
`currentColor` 绘制，`--sf-spindle: still` 让它保持静止帧。

```lua
local ui = tern.ui

return ui.col({
	ui.node("row", { gap = "lg" }, {
		ui.node("spinner", { label = "braille" }),
		ui.node("spinner", { style = "starburst", label = "starburst" }),
		ui.node("spinner", { style = "dots", label = "dots" }),
		ui.node("spinner", { style = "orbit", label = "orbit" }),
	}),
	ui.node("spinner", { style = "dots", tone = "info", label = { ui.span("Syncing ", ""), ui.span("3 repos", "muted") } }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-spinner.light.png" srcset="../figures/elements-motion-spinner.light.png 2x" alt="四种 spinner 样式：braille、starburst、dots 和 orbit，各以其名称为标签，呈强调色；下方是一个 info 色调、标签为 Syncing 3 repos 的 dots spinner">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-spinner.dark.png" srcset="../figures/elements-motion-spinner.dark.png 2x" alt="四种 spinner 样式：braille、starburst、dots 和 orbit，各以其名称为标签，呈强调色；下方是一个 info 色调、标签为 Syncing 3 repos 的 dots spinner">
<figcaption>每种样式在其循环的某一瞬间被捕捉，另有一个带样式化标签、带色调的 spinner。</figcaption>
</figure>

## `shimmer`

一个标签，一道光带从左到右扫过。适合"工作中"的消息。无论标签多长，光带都在 2 s 内横穿整个标签，然后重新
开始。文本保留其空白（`white-space: pre`）。节点的 `aria-label` 是纯文本。

同样的效果在任何 span 上都可以用 `fx = "shimmer"` 获得（见 [Text](/notes/tern/elements/text/)）。

**构建：** `tern.ui.node("shimmer", { text = "Thinking…" })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `spans` | span 列表 | 无 | 带样式的文本。是数组时优先于 `text` |
| `text` | string | 无 | 纯文本，`spans` 不是数组时使用 |
| `mode` | `"classic"` \| `"kitt"` | `"classic"` | `classic` 从左到右扫动并重新开始。`kitt` 来回弹跳（`animation-direction: alternate`，类 `.kitt`） |
| `palette` | span 标记的 `{ low?, mid?, high? }` | 主题文本颜色 | 三个扫动颜色。每个值的第一个 span 标记将 `--sh-lo` / `--sh-mid` / `--sh-hi` 设为 `var(--sf-c-<token>)`。使用颜色标记（`muted`、`dim`、`accent`、`info`、`success` 等）；omp 主题标记映射到它们自己的（`toolDiffAdded` → `ins`）。缺失的键、未知标记或不指名颜色的标记（`strong`）回退到默认 |

每个 span 的样式标记会成为包裹该 span 文本的 wrapper 上的 `sf-t-<token>` 类。扫动绘制的是文本，因此
span 上的颜色标记在扫动运行时不显示（减弱动效下会显示）。其他标记（如 `strong`）仍然生效。

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<span class="sf sf-shimmer kitt" data-id="…" aria-label="Thinking…">
	<span class="sf-fx-shimmer">
		<span class="sf-t-strong">Thinking…</span>
	</span>
</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-shimmer` |
| 弹跳模式 | `.sf-shimmer.kitt` |
| 扫动 | `.sf-shimmer .sf-fx-shimmer`（内部，可能变化） |

扫动是一个由关键帧 `sf-sh` 驱动（2 s，线性，无限）的 `background-clip: text` 渐变，与 OpenAI Codex 的
扫动相同：一条约十个字符宽的带（`--sh-band`，默认 `5em`），其颜色沿余弦曲线从边缘的 `--sh-lo` 经
`--sh-mid` 升到中部的 `--sh-hi`，从文本前一个带宽处开始，到文本后同样距离处结束。颜色默认为 `--t3`、
`--t2` 和 `--t1`（见 [Variables](/notes/tern/styles/variables/)）。你可以在自己的面板（sheet）中设置
`--sh-lo`、`--sh-mid`、`--sh-hi` 和 `--sh-band`，而不使用 `palette`：

```css
[data-role='plugin.deploy.status'] .sf-shimmer {
	--sh-hi: var(--accent);
}
```

```lua
local ui = tern.ui

return ui.node("shimmer", {
	text = "Deploying to staging…",
	mode = "kitt",
	palette = { low = "muted", mid = "info", high = "accent" },
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-shimmer.light.png" srcset="../figures/elements-motion-shimmer.light.png 2x" alt="文本 Deploying to staging… 呈柔和的灰色，扫动的 info 与 accent 色正掠过它的最后一个词">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-shimmer.dark.png" srcset="../figures/elements-motion-shimmer.dark.png 2x" alt="文本 Deploying to staging… 呈柔和的灰色，扫动的 info 与 accent 色正掠过它的最后一个词">
<figcaption>扫动的一瞬：高亮之前和之后的字符处于低色。</figcaption>
</figure>

## `skeleton`

尚未到达的内容的形状：在文本、头像、表格行或统计瓷砖将要出现的位置放柔和的占位块。当某个视图的数据还在
路上时，用它替代该视图，并按视图的大小来定尺寸，这样数据到达时不会跳动：给它视图的 `key`，并在同一位置
把节点换成真实视图。对于有名字的工作（"Fetching services…"），[`shimmer`](#shimmer) 或
[`spinner`](#spinner) 表达的信息更多；对于 `picker` 内的列表，使用其 [                   ](/notes/tern/elements/lists/#picker)。

`shape` 选择它代表什么：

- `text`（默认）：`lines` 条参差的线条，每条一个文本行高，最后一条较短。
- `avatar`：一个 32px 圆盘，旁边一个名字线条，其下一条更短的线。
- `rows`：`rows` 个类似表格的行：一个圆点、一个条和一个右缘的短值，行间有发丝线。
- `card`：`tiles` 个并排的统计瓷砖（标签、值、子行），如同 [       ](/notes/tern/elements/data/#stats) 所绘制；它们换行
  而不是被挤压。
- `block`：一个填满节点的圆角矩形（图片、图表、编辑器）：高 72px，除非公共的 `min` / `max` 为其定尺寸
  （`min = { h = "8lines" }`）。

每个宽度都从节点的 id 推导，因此同一节点在每一帧、每次重绘和重新挂载时都保持相同的参差边缘。

三种外观，由 `variant` 选择：

| Variant | 外观 | 适合 |
| --- | --- | --- |
| `shimmer`（默认） | 柔和块，一道光带按 [`shimmer`](#shimmer) 标签的时钟（2 s，从左到右）横扫整个骨架屏，并使用其颜色。每个形状显示同一条带属于自己的那一段 | 加载任何东西 |
| `pulse` | 相同的块缓慢呼吸（2 s） | 更平静的加载状态，多个骨架屏同时出现 |
| `wire` | 虚线发丝轮廓，无填充、无运动：即将出现的布局的线框图 | 等待用户而非网络的视图（尚未选择任何东西），类似印刷草图 |

在减弱动效（Tern 的设置或系统的）下、在隐藏副本中以及在暂停时，`shimmer` 和 `pulse` 保持为素色柔和块。

`tone` 给形状着色（为所选项的卡片用 `accent` 骨架屏）。设置 shimmer 的 `--sh-lo` / `--sh-mid` /
`--sh-hi` 颜色的程序面板也会给骨架屏着色。

**构建：** `tern.ui.node("skeleton", { shape = "rows", rows = 6 })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"shimmer"` \| `"pulse"` \| `"wire"` | `"shimmer"` | 外观（见上文）。其他值读作 `shimmer` |
| `shape` | `"text"` \| `"avatar"` \| `"rows"` \| `"card"` \| `"block"` | `"text"` | 它代表什么。其他值读作 `text` |
| `lines` | 整数，1–24 | `3` | 仅 `text`：多少条线。会被钳制；0 绘制一条 |
| `rows` | 整数，1–50 | `4` | 仅 `rows`：多少行。会被钳制 |
| `tiles` | 整数，1–8 | `3` | 仅 `card`：多少个统计瓷砖。会被钳制 |
| `tone` | Tone | 无 | 以该 tone 的颜色给形状（以及 `wire` 轮廓）着色 |
| `aria` | string | `"Loading"` | 可访问名称 |

公共的 `min` 和 `max` 为 `block` 定尺寸；`max.w` 让任何形状都不宽于其所在列。

```lua
local ui = tern.ui

return ui.node("col", { gap = "lg" }, {
	ui.node("skeleton", { shape = "avatar" }),
	ui.node("skeleton", { lines = 3 }),
	ui.node("skeleton", { shape = "card", tiles = 3 }),
})
```

TSX 中相同：

```tsx
<skeleton key="services" shape="rows" rows={6} variant="pulse" />
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton.light.png" srcset="../figures/elements-motion-skeleton.light.png 2x" alt="三个堆叠的骨架屏：一个灰色圆盘旁有一条长线和一条短线，三条参差的文本线且最后一条较短，三个统计瓷砖各带一个标签、一个值和一个子条；一道柔和的光带在同一位置横穿它们全部">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton.dark.png" srcset="../figures/elements-motion-skeleton.dark.png 2x" alt="三个堆叠的骨架屏：一个灰色圆盘旁有一条长线和一条短线，三条参差的文本线且最后一条较短，三个统计瓷砖各带一个标签、一个值和一个子条；一道柔和的光带在同一位置横穿它们全部">
<figcaption>默认的 <code>shimmer</code>：<code>shape: "avatar"</code>、<code>"text"</code> 和
<code>"card"</code>，一条光带横贯全部。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-pulse.light.png" srcset="../figures/elements-motion-skeleton-pulse.light.png 2x" alt="与之前相同的头像、文本和统计瓷砖骨架屏，呈素色柔和灰块，没有光带">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-pulse.dark.png" srcset="../figures/elements-motion-skeleton-pulse.dark.png 2x" alt="与之前相同的头像、文本和统计瓷砖骨架屏，呈素色柔和灰块，没有光带">
<figcaption><code>variant: "pulse"</code>：块缓慢地淡入淡出。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-wire.light.png" srcset="../figures/elements-motion-skeleton-wire.light.png 2x" alt="与之前相同的头像、文本和统计瓷砖骨架屏，画成无填充的虚线灰色轮廓：虚线圆、虚线胶囊线条和容纳虚线条的虚线瓷砖">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-wire.dark.png" srcset="../figures/elements-motion-skeleton-wire.dark.png 2x" alt="与之前相同的头像、文本和统计瓷砖骨架屏，画成无填充的虚线灰色轮廓：虚线圆、虚线胶囊线条和容纳虚线条的虚线瓷砖">
<figcaption><code>variant: "wire"</code>：即将出现的布局的静止线框图。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-rows.light.png" srcset="../figures/elements-motion-skeleton-rows.light.png 2x" alt="三列，分别标记 shimmer、pulse 和 wire，每列四个类表格行：一个小圆点、一个长度不一的条和右缘的一个短条，已填充的行之间有发丝线">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-rows.dark.png" srcset="../figures/elements-motion-skeleton-rows.dark.png 2x" alt="三列，分别标记 shimmer、pulse 和 wire，每列四个类表格行：一个小圆点、一个长度不一的条和右缘的一个短条，已填充的行之间有发丝线">
<figcaption>每种 variant 下的 <code>shape: "rows"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-block.light.png" srcset="../figures/elements-motion-skeleton-block.light.png 2x" alt="三个高大的圆角块在 shimmer、pulse 和 wire 中并排；其下一个蓝色调的块旁是三条蓝色调的文本线">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-block.dark.png" srcset="../figures/elements-motion-skeleton-block.dark.png 2x" alt="三个高大的圆角块在 shimmer、pulse 和 wire 中并排；其下一个蓝色调的块旁是三条蓝色调的文本线">
<figcaption>每种 variant 下由 <code>min: { h: "5lines" }</code> 定尺寸的 <code>shape: "block"</code>；
下方是 <code>tone: "accent"</code> 配 <code>max: { w: 0.3 }</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-still.light.png" srcset="../figures/elements-motion-skeleton-still.light.png 2x" alt="头像、两行文本和三个表格行，呈素色柔和灰块，没有光带">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-skeleton-still.dark.png" srcset="../figures/elements-motion-skeleton-still.dark.png 2x" alt="头像、两行文本和三个表格行，呈素色柔和灰块，没有光带">
<figcaption>减弱动效下，<code>shimmer</code> 保持为素色块。</figcaption>
</figure>

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**键盘：** 节点从不获得焦点，也没有可驱动的东西；数据到达时程序会用真实视图替换它。

**无障碍：** 节点为 `role="status"`、`aria-busy="true"`，名称为 `Loading`（或其 `aria`）；形状对辅助技术
隐藏。

**样式（Styling）：**

```html
<div class="sf sf-skeleton" data-id="…" data-variant="shimmer" data-shape="avatar" role="status" aria-busy="true" aria-label="Loading">
	<div class="sk-in" aria-hidden="true" style="--sk-run: …; --sk-band: …">
		<i class="sk-b sk-av" style="--sk-x: …"></i>
		<div class="sk-col">
			<div class="sk-line"><i class="sk-b sk-name"></i></div>
			<div class="sk-line"><i class="sk-b sk-meta"></i></div>
		</div>
	</div>
</div>
<!-- text: <div class="sk-line"><i class="sk-b sk-t"></i></div>…
     rows: <div class="sk-row"><i class="sk-b sk-dot"></i><i class="sk-b sk-bar"></i><i class="sk-b sk-end"></i></div>…
     card: <div class="sk-tile"><i class="sk-b sk-lbl"></i><i class="sk-b sk-val"></i><i class="sk-b sk-sub"></i></div>…
     block: <i class="sk-b sk-blk"></i> -->
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-skeleton` |
| Variant / shape / tone | `.sf-skeleton[data-variant='wire']`、`[data-shape='rows']`、`[data-tone]` |
| 形状盒子 | `.sf-skeleton .sk-in`（内部，可能变化） |
| 任何形状 | `.sf-skeleton .sk-b`（内部，可能变化） |
| 文本行 | `.sk-line`、`.sk-t`（内部，可能变化） |
| 头像圆盘及其线条 | `.sk-av`、`.sk-col`、`.sk-name`、`.sk-meta`（内部，可能变化） |
| 行及其部分 | `.sk-row`、`.sk-dot`、`.sk-bar`、`.sk-end`（内部，可能变化） |
| 瓷砖及其部分 | `.sk-tile`、`.sk-lbl`、`.sk-val`、`.sk-sub`（内部，可能变化） |
| 块 | `.sk-blk`（内部，可能变化） |

变量：`--sk-fill`（块）、`--sk-mid` / `--sk-hi`（光带）和 `--sk-wire`（轮廓），全部由
`--sh-lo` / `--sh-mid` / `--sh-hi` 推导；`.sk-in` 上的 `--sk-run` 和 `--sk-band`（扫动的运行与带宽）以及
`--sk-x`（形状在其中的偏移）由 Tern 在布局后设置。关键帧：`sk-sweep` 使光带横穿每个形状（2 s，线性，
无限），`sk-pulse` 让 `pulse` variant 呼吸（2 s，ease-in-out，无限）。

## `elapsed`

一个实时计时器，从某个 age 向上计数，或向下数到零。文本使用表格数字，不换行，以 `--t3` 绘制。它有
`role="timer"`。

**构建：** `tern.ui.node("elapsed", { age = ms })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `age` | number (ms) | `0` | 你构建节点时已经过去的毫秒数。负的 age 是一个在其到达该数值毫秒后结束的倒计时 |
| `stopped` | number (ms) | 无 | 把显示冻结在这个毫秒数。计时器不再走动 |
| `format` | `"short"` \| `"clock"` | `"short"` | 时间的读法。未知值读作 `short` |

格式（负值显示为零）：

| 显示时间 | `short` | `clock` |
| --- | --- | --- |
| 1 分钟以内 | `12.3s`（十分位，向下取整以永不超前） | `0:12` |
| 1 小时以内 | `4m 05s` | `4:05` |
| 1 小时及以上 | `1h 02m` | `1:02:03` |

age 的工作方式：

- 正的 `age` 显示 `age` 加上该 `age` 值到达以来的时间。每个到达的 `age`（在新节点中或在包含它的 `set`
  中）都会重新锚定计数，即使数字不变。设置其他 props 的 `set` 会让计数继续走。因此每当你发送 `age` 时，
  都要从你自己的开始时间计算（`(os.clock() - started) * 1000`，或来自你插件时间源的等价物）。
- 负的 `age` 从 `-age` ms 开始倒数，停在 `0:00` / `0.0s`。它的锚定方式相同：在该 `age` 值到达 `-age` ms
  后结束，设置其他 props 的 `set` 让它继续走，新的 `age`（即使是同一个数字）会让它重新开始。到零后它就停
  在那里。
- `stopped` 显示一个固定时长，例如已完成作业的最终时间。

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<span class="sf sf-elapsed" data-id="…" role="timer">4m 05s</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-elapsed` |

它没有关键帧。减弱动效不会让它停下。

```lua
local ui = tern.ui

-- a running job, a finished one and a countdown
return ui.col({
	ui.row({ ui.text("build"), ui.node("elapsed", { age = 12345 }) }),
	ui.row({ ui.text("tests"), ui.node("elapsed", { stopped = 18400 }) }),
	ui.row({ ui.text("retry in"), ui.node("elapsed", { age = -30000, format = "clock" }) }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-elapsed.light.png" srcset="../figures/elements-motion-elapsed.light.png 2x" alt="三行：build 13.8s，tests 18.4s，retry in 0:28">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-elapsed.dark.png" srcset="../figures/elements-motion-elapsed.dark.png 2x" alt="三行：build 13.8s，tests 18.4s，retry in 0:28">
<figcaption>在帧到达约 1.5 s 后绘制：运行中的计时器和倒计时已经从各自的 age 走了过去；停止的那个没有。</figcaption>
</figure>

## `rate`

一个缓动到每个新值而不是跳变的数字。适合吞吐量，如每秒 token 数。当你发送新的 `value` 时，显示会在
420 ms（ease-out cubic）内从当前显示的值缓动到新值。第一个值立即显示。文本在 100 以下有一位小数、100
及以上没有小数，设置了 `unit` 时后面跟一个空格和 `unit`（`42.3 tok/s`、`1234`）。

**构建：** `tern.ui.node("rate", { value = 42.26, unit = "tok/s" })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | number | `0` | 目标值 |
| `unit` | string | 无 | 前面加一个空格后附加 |

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<span class="sf sf-rate" data-id="…">42.3 tok/s</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-rate` |

它使用表格数字，不换行，以 `--t2` 绘制。节点需要一个稳定的 `id` 才能缓动：新 id 的节点从其值重新开始。

```lua
local ui = tern.ui

return ui.row({ ui.text("download"), ui.node("rate", { id = "dl-rate", value = state.mbps, unit = "MB/s" }) })
```

## `progress`

一个水平条，条后可带标签。有 `value` 时，填充显示该比例，并在 0.3 s 内移动到新值。没有时（`nil` /
`null`），条为**不确定**：一个 30% 宽的填充在轨道上滑过。节点有 `role="progressbar"`，
`aria-valuemin` 为 0，`aria-valuemax` 为 100。`aria-valuenow` 是四舍五入的百分比，不确定时缺失。轨道
横向撑满所在行（最小 40 px）。标签为空时隐藏。

**构建：** `tern.ui.progress(value, label)`（见 [UI Builders](/notes/tern/reference/ui/#progress)），或
`tern.ui.node("progress", { value = 0.4, label = "40%" })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | number 0–1，或 `nil` | `nil`（不确定） | 完成比例。钳制到 0–1 并四舍五入到整百分比 |
| `label` | Spans | 无 | 条后的文本，使用表格数字 |
| `tone` | Tone | accent | 填充颜色。`neutral` 也使用强调色 |

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<div class="sf sf-progress indeterminate" data-id="…" role="progressbar" aria-valuemin="0" aria-valuemax="100">
	<div class="track"><div class="fill"></div></div>
	<span class="lbl">Uploading…</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-progress` |
| 不确定 | `.sf-progress.indeterminate` |
| 轨道 | `.sf-progress .track`（内部，可能变化） |
| 填充 | `.sf-progress .fill`（内部，可能变化） |
| 标签 | `.sf-progress .lbl`（内部，可能变化） |

关键帧为 `sf-indet`（1.3 s，`translateX(-100%)` → `translateX(340%)`）。轨道高 4 px，底色 `--l2`。
填充使用 `--tc`，无 tone 时用 `--accent`。减弱动效下，不确定的条变成一个全宽、35% 透明度的填充。

```lua
local ui = tern.ui

return ui.col({
	ui.progress(0.4, "40%"),
	ui.node("progress", { value = 0.85, tone = "success", label = "85%" }),
	ui.progress(nil, "Preparing…"), -- indeterminate
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-progress.light.png" srcset="../figures/elements-motion-progress.light.png 2x" alt="三条进度条：40% 的强调色填充，85% 的绿色 success 填充，以及一个不确定的条，其短填充位于轨道起始附近，标签为 Preparing…">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-progress.dark.png" srcset="../figures/elements-motion-progress.dark.png 2x" alt="三条进度条：40% 的强调色填充，85% 的绿色 success 填充，以及一个不确定的条，其短填充位于轨道起始附近，标签为 Preparing…">
<figcaption>确定、带色调和不确定。每条轨道占据其标签剩下的宽度。</figcaption>
</figure>

## `meter`

一个以**条形**（默认）、**圆环**、**块状网格**或**波浪**呈现的数值水平。它显示一个 `value`，或把整体拆分成
堆叠的 `parts`（例如已用 / 缓存 / 空闲）。阈值会把它着成 `warn` 或 `bad`。刻度（`marks`）可以在轨道上
指出某个界限。

形状来自 `style`。Tern 从不根据数值挑选形状：

| `style` | 形状 | `size` `sm` / `md` / `lg` |
| --- | --- | --- |
| `bar`（默认，也是任何未知值） | 一个沿其所在行生长的圆角轨道（`flex: 1 1 60px`；在列中横向拉伸） | 高 4 / 6 / 10 px |
| `ring` | 一个 16 单位的 SVG 圆环，从 12 点方向顺时针填充 | 12 / 16 / 24 px |
| `blocks` | 8 px 方块的网格，10 列。有 `steps` 时，改为该数量的一条细条 | 2 / 5 / 10 行（20 / 50 / 100 个单元格） |
| `wave` | 横跨所在行的一排圆形条，关于中点镜像，随 `value` 摆动：实时的语音或音频电平。由 Tern 驱动动画，因此只在电平变化时发送新 `value`。`value` 为 0 时绘制一排静止的圆点 | 高 16 / 28 / 44 px |

首次显示时，条形或环形填充在 0.6 s 内从零长出（`meter-fill`，一个 Web Animation，不是 CSS 关键帧）。
后续值在 0.4 s 内缓动（`width`/`left` 上的 CSS 过渡，圆环用 `stroke-dasharray`）。块状单元格不生长；它们
在 0.3 s 内改变颜色。波浪的条缓动到每个值（90 ms 时间常数），同时两道波在它们之间穿行，值大于零时以
30 Hz 重绘。减弱动效下立即绘制数值，波浪保持静止。

波浪不绘制 parts（其和就是它的电平）、marks 或 steps。它的条是绘制的，不是元素：它们取节点的 `--mt`
颜色，其宽度（2 px，`lg` 时 3 px）跟随面板给 `.sf-mt-wave` 的高度。

**构建：** `tern.ui.meter(value, label)`（见 [UI Builders](/notes/tern/reference/ui/#meter)），或对以下 props
使用 `tern.ui.node("meter", { … })`。`tern.ui.test_summary(…)` 用堆叠 meter 构建一行（见
[UI Builders](/notes/tern/reference/ui/#test_summary)）。表格单元格也可以放 meter（`tern.ui.meter_cell`、
`meter_parts_cell`，见 [Data](/notes/tern/elements/data/)）。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | number 0–1 | 无 | 电平。钳制到 0–1。给了 `parts` 时对绘制无效，但仍用于 `thresholds` |
| `parts` | `{ { value, token?, label?, hatch? } }` | 无 | 堆叠的部分，从左到右（圆环上为顺时针）。见下文 |
| `thresholds` | `{ warn?: number, bad?: number }` | 无 | `value ≥ bad` 设 `data-level="bad"`，否则 `value ≥ warn` 设 `data-level="warn"`。需要 `value` |
| `style` | `"bar"` \| `"ring"` \| `"blocks"` \| `"wave"` | `"bar"` | 形状。更旧的 Tern 把 `"wave"` 画成条形 |
| `size` | `"sm"` \| `"md"` \| `"lg"` | `"sm"` | 见形状表。其他值读作 `sm` |
| `steps` | 整数 1–20 | 无 | 仅 `blocks`：恰好这么多单元格的一行（`data-steps`）。超出范围的值被忽略 |
| `marks` | `{ { at, tone?, title?, icon?, act? } }` | 无 | `at` 处（0–1，必需）的刻度。见下文 |
| `label` | Spans | 无 | 形状后的文本，通常是数值（`72%`） |
| `total` | Spans | 无 | 标签后的文本，通常是整体（`200K`），更暗 |
| `tone` | Tone | accent | 填充颜色。优先于阈值水平（`neutral` 不优先） |
| `title` | string | parts 摘要 | 工具提示。不设置时，带标签 parts 的 meter 得到 `used 42% · cache 8%` |

`parts` 条目：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `value` | number | 该部分占整体的比例。parts 按顺序钳制，使其和永不超过 1：会溢出的部分被截断，后面的部分得 0 |
| `token` | string | 颜色：span 标记（`success`、`error`、`muted` 等）或 omp 主题标记（`toolDiffAdded` 等），后者映射到其语义标记。填充取该标记所绘制文本的颜色。`"track"` 是一个空隙：该部分保留其位置但绘制为空轨道 |
| `label` | string | 该部分的工具提示，也用于 meter 的默认 `title` |
| `hatch` | boolean | 填充上的斜线阴影，用于保留或估算的部分 |

`marks` 条目：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `at` | number 0–1 | 轨道上的位置，钳制到 0–1。没有 `at` 的刻度被丢弃 |
| `tone` | Tone | 刻度颜色（刻度上的 `data-tone`） |
| `title` | string | 工具提示（仅条形刻度） |
| `icon` | icon 名称 | 仅条形。在轨道上绘制图标，并把轨道与填充在其周围断开，宽 `--sf-mt-gap`（默认 14 px）。图标名称见 [Data 中的       ](/notes/tern/elements/data/) |
| `act` | string | 仅条形。点击该刻度会为 meter 发送 `{ev:"action", id, act}`，而不是它自己的 `click` 动作（该刻度获得 `role="button"` 和类 `sf-act`） |

在圆环上，marks 是短的径向刻度。块状网格忽略 marks。在块状网格中，parts 按顺序填满单元格。每个部分获得
其四舍五入的份额，总数与四舍五入的和一致。

节点有 `role="meter"`，`aria-valuemin` 为 0，`aria-valuemax` 为 100。`aria-valuenow` 是 `value`（或
parts 之和）四舍五入的百分比。它还在节点上把 `--sf-meter` 设为该值（0–1），因此面板可以绘制自己的
meter。没有 `value` 或 `parts` 时，节点获得类 `unknown` 和一个虚线轨道。

**子节点：** 无（被忽略）。

**事件：** 点击带 `act` 的刻度会发送该 act；否则 `actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<div class="sf sf-meter" data-id="…" data-style="bar" data-size="sm" data-level="warn"
     role="meter" aria-valuenow="78" style="--sf-meter: 0.78">
	<div class="sf-mt-track gapped">
		<div class="sf-mt-rail"></div>                <!-- only with icon marks -->
		<div class="sf-mt-fill"></div>                <!-- one value -->
		<!-- or per part: <div class="sf-mt-part first hatch" title="cache"></div> … <div class="sf-mt-part last gap"></div> -->
		<div class="sf-mt-mark icon" data-tone="warning" title="compacts here"><svg>…</svg></div>
	</div>
	<!-- ring:   <svg class="sf-mt-ring" viewBox="0 0 16 16"><circle class="track"/><circle class="arc"/>…<line class="mark"/></svg> -->
	<!-- blocks: <div class="sf-mt-blocks"><i class="on"></i><i class="on hatch"></i><i></i>…</div> -->
	<!-- wave:   <span class="sf-mt-wave" aria-hidden="true"></span>  (bars painted in its box) -->
	<span class="sf-mt-lbl">78%</span>
	<span class="sf-mt-total">200K</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-meter` |
| 形状 / 尺寸 / 步进 | `.sf-meter[data-style='ring']`、`[data-size='lg']`、`[data-steps]` |
| 水平 | `.sf-meter[data-level='warn']`、`[data-level='bad']` |
| 无值 | `.sf-meter.unknown` |
| 条形轨道、rail | `.sf-mt-track`、`.sf-mt-track.gapped`、`.sf-mt-rail`（内部，可能变化） |
| 单一填充、parts | `.sf-mt-fill`；`.sf-mt-part` 配 `.first`、`.last`、`.hatch`、`.gap`（内部，可能变化） |
| 条形刻度 | `.sf-mt-mark`、`.sf-mt-mark.icon`、`.sf-mt-mark[data-tone]`（内部，可能变化） |
| 圆环 | `.sf-mt-ring`、`.sf-mt-ring .track`、`.sf-mt-ring .arc`（为空时 `.gap`、`.sf-hidden`）、`.sf-mt-ring .mark`（内部，可能变化） |
| 块状网格、单元格 | `.sf-mt-blocks`、`.sf-mt-blocks i`、`i.on`、`i.hatch`（内部，可能变化） |
| 波浪 | `.sf-mt-wave`（内部，可能变化）：其 `height` 决定条的高度，其 `color` 为它们着色 |
| 标签、total | `.sf-mt-lbl`、`.sf-mt-total`（内部，可能变化） |

变量：`--mt` 是填充颜色。默认 `--accent`，按水平为 `--warn` 或 `--bad`，节点有非 neutral tone 时为
`--tc`。覆盖 `--mt` 可以一次性给所有形状重新着色。轨道使用 `--l2`（圆环和步进单元格用 `--l3`）。标签是
`--t3`，total 是 `--t4`。`--sf-mt-gap` 设置图标刻度断口的宽度。`--sf-meter` 是数值，由 Tern 设置。
`.sf-mt-wave` 上的 `--sf-wave: still` 保持波浪的摆动（Tern 在 `.sf-still`、`.sf-paused` 和
`.sf-covered` 下设置它）。meter 的规则位于 `omp-composer.css` 面板中，但不限于 omp，适用于每个表面。

```lua
local ui = tern.ui

return ui.col({
	ui.node("meter", {
		value = 0.84,
		thresholds = { warn = 0.8, bad = 0.95 },
		label = "84%",
		total = "512G",
		marks = { { at = 0.9, tone = "warning", title = "quota" } },
	}),
	ui.node("row", { gap = "lg" }, {
		ui.node("meter", {
			style = "ring",
			size = "md",
			parts = {
				{ value = 0.42, token = "info", label = "used" },
				{ value = 0.08, token = "muted", label = "cache", hatch = true },
			},
			label = "50%",
		}),
		ui.node("meter", { style = "blocks", value = 0.6, label = "60%" }),
		ui.node("meter", { style = "blocks", steps = 5, value = 0.6 }),
	}),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-meter.light.png" srcset="../figures/elements-motion-meter.light.png 2x" alt="一个 84% 的条形 meter，以警告色绘制，在 90% 处有一个警告刻度，标签为 84% 512G；下方是一个小圆环，分为蓝色的已用部分和灰色带阴影的缓存部分，标签为 50%；一个 20 格块状网格，其中 12 格点亮，标签为 60%；以及一排五条细的步进条，其中三条点亮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-meter.dark.png" srcset="../figures/elements-motion-meter.dark.png 2x" alt="一个 84% 的条形 meter，以警告色绘制，在 90% 处有一个警告刻度，标签为 84% 512G；下方是一个小圆环，分为蓝色的已用部分和灰色带阴影的缓存部分，标签为 50%；一个 20 格块状网格，其中 12 格点亮，标签为 60%；以及一排五条细的步进条，其中三条点亮">
<figcaption>一个越过 <code>warn</code> 阈值并带刻度的条形、一个两部分圆环、一个 <code>sm</code> 块状网格
（20 格）和 <code>steps = 5</code>。</figcaption>
</figure>

一个语音电平，在麦克风的响度变化时发送：

```lua
return tern.ui.node("meter", { style = "wave", size = "lg", tone = "success", value = state.level })
```

## `chart`

由 Tern 绘制的序列数据：**热力图**（日历式单元格网格）、**条形**图、细条的 **spark** 迷你图、随时间
变化的**折线**或**面积**（单序列或多序列）、份额**圆环**，或双轴上带最优前沿的**散点**。节点有
`role="figure"`。带 `summary` 时，其纯文本成为 `aria-label`，并在图表下方出现一行摘要。

| `kind` | 绘制内容 | 适合用于 |
| --- | --- | --- |
| `heatmap`（默认） | 日历式单元格网格，以 `--chart-c` 的四个深浅着色 | 数周或一年的活动（跑步、部署） |
| `bars` | 每个条目一根条，或按类别分组或堆叠的多个序列 | 按季度比较产品，或展示它们如何加总成总数 |
| `spark` | 单行的一排细条 | 数字旁的趋势，可放在一行或表格单元格中 |
| `line`（单序列） | 一条 1.75 px 折线，其下是向基线淡出的同色柔和面积，淡淡的网格线，其下的 x 标签；末点有一个圆点，图旁有最后一个值 | 随时间变化的单个值：本周延迟、覆盖率趋势、部署以来的 req/s |
| `line`（多序列） | 同一值域中的每个序列一条线，上方是图例 chip，每条线末端一个圆点；无面积，无最后值 | 同一时间上的多个序列（p50/p95/p99） |
| `area` | 同 `line`，但每个序列下方有更满的填充 | 数量本身也重要的随时间变化的值（磁盘用量、token 花费），而不只是其形状 |
| `donut` | 一个分段圆环，段间有小间隙，覆在淡淡的轨道上，中间是总数，其下有 `caption`，旁边有图例列表（圆点、标签、值） | 整体的少数部分（4–6）：按服务的请求、按类型的磁盘 |
| `scatter` | 两个值轴上的每点一个圆点（x 可选对数），按其 `size` 定大小、按其 `group` 着色；带 `frontier` 时，一条穿过双轴上无人能胜的点的线，其余变暗；前沿点、带标签和选中的点旁有标签；图下方是各组的图例 | 两个度量之间的权衡：按价格和分数的模型、按大小和速度的构建 |

Tern 在任何 prop 变化时都会重建热力图，因此保持热力图较小（一年是 371 个单元格）。其他类型原地更新，因此
每秒喂一次数据的图表不会重放其入场：条形保留其元素（只有自上次绘制以来新增的条进入，其余缓动到新高度），
折线、面积和圆环保留其已绘制的部分并移动其点，而形状保持。它们的入场在图表首次出现或改变形状（另一种
`kind`、不同的序列数或分段数）时播放：折线从左向右画出（0.9 s，每个序列比前一个晚 90 ms），面积在其下
淡入，末端圆点和最后值随折线到达时弹入；圆环在旋转就位的同时其分段淡入。散点按索引保留其圆点：首次绘制时
它们弹入（相隔 10 ms），随后画出前沿，之后的绘制只移动圆点并让新增的弹入。

指向折线或面积会显示一条贯穿绘图区的发丝线，以及每个序列在该点上的圆点；停在那里会显示该点的工具提示：
其 x 标签和每个序列带 `unit` 的值（`Tue · p50 12 ms · p95 45 ms`），或该点自己的 `title`。圆环分段与其
图例行共享一个工具提示：标签、值和份额（`api · 552 · 46%`）。散点圆点在指针下长大；其工具提示是它的
`title`，否则是它的标签和带各自单位的两个值（`Opus · $30 · 72`）。

**构建：** `tern.ui.bars(series)` 和 `tern.ui.spark(series)`（见
[UI Builders](/notes/tern/reference/ui/#bars-spark)）。热力图、折线、面积、圆环或散点，以及 `summary`、`size`
或 `token`，使用 `tern.ui.node("chart", { … })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `kind` | `"heatmap"` \| `"bars"` \| `"spark"` \| `"line"` \| `"area"` \| `"donut"` \| `"scatter"` | `"heatmap"` | 哪种图表。其他值绘制热力图 |
| `size` | `"sm"` \| `"md"` \| `"lg"` | `"md"` | 热力图单元格 8 / 11 / 13 px。单条线性条高 2 / 4 / 8 行。spark 始终一行高。分组、堆叠或对数条以及 `line`/`area`/`scatter`：绘图区高 60 / 112 / 176 px（13 px 字体下；横向撑满宽度）。`donut`：圆环直径 76 / 112 / 152 px。其他值按 `md` 绘制 |
| `token` | span 标记 | `accent` | 填充颜色，设为 `--chart-c`：条、单元格、折线或面积的第一个序列、圆环的第一个分段、散点的第一个组（以及没有组的点）。后续没有 `token` 的序列、分段和组依次取 `--chart-2` … `--chart-10`（第一个颜色色相的五个旋转变体，轮盘上相隔六分之一，因此前六个不重复；然后是从主题颜色旋出的四个色相），之后重新开始 |
| `summary` | Spans | 无 | 图表下方的一行，以及它的可访问名称 |
| `series` (`bars`, `spark`) | `{ { value, label?, title?, tone? } }` | 无 | 每个条目一根条，按顺序。高度相对于值域（`min`..`max`）；零、负或缺失的值画一个 1 px 的短桩。条最宽 24 px（spark：4 px），共享该行的宽度。工具提示为 `title`，否则 `label`。`tone` 会代替 `token` 填充该条 |
| `series` (`line`, `area`, 单序列) | `{ number \| { value?, label?, title? } }` | 无 | 每个条目一个点，在绘图区上均匀分布。没有数字的条目（`null`，或没有 `value` 的表）是一个空隙：折线在此断开。`labels` 缺失时，`label` 是该点的 x 标签；`title` 替换其工具提示 |
| `series` (`bars`, `line`, `area`, 多序列) | `{ { label?, token?, values } }`，每个 `values` 为 `{ number \| { value, title? } }` | 无 | 只要有一个条目带 `values` 数组就使用；没有的条目被跳过。每个条目一个序列；各点按索引共享 x 位置（最长的序列决定数量）。`label` 命名其图例 chip 及其在工具提示中的部分；`token` 是其颜色 |
| `stacked` | boolean | `false` | 多序列的 `bars`：按序列顺序堆叠正值，而不是并排绘制。最大的堆叠或刻度决定自动最大值 |
| `yLog` | boolean | `false` | `bars`、`line`、`area`：对数值轴（log₁₀），在 1、2、5 乘以十的幂处有刻度，跨度更大时只有十的幂。缺失和非正值留下空隙 |
| `series` (`donut`) | `{ number \| { value, label?, token?, title? } }` | 无 | 每个条目一个分段，从顶部顺时针，按其占总数的份额定大小。零、负或缺失的 `value` 不画分段但保留其图例行。`title` 替换该分段的工具提示 |
| `labels` | `{ string }` | 条目的 `label`（单序列） | 按点索引的 x 标签，在每个条组或堆叠下方居中。`line`/`area` 上，第一个和最后一个标签对齐绘图区边缘。`""` 让一个点没有标签。超过 8 个标签会被均匀地稀释 |
| `unit` | string | 无 | `bars`/`line`/`area`/`donut`：写在 Tern 打印的每个值旁（刻度、工具提示、最后值、圆环总数和图例）。货币符号（`$`、`€`、`£`、`¥`）在数字前（`$51.4`）；`%`、`×` 和 `°` 直接附着（`64%`）；其他单位跟在空格后（`182 ms`） |
| `last` | `boolean` \| Spans | `true` | 单序列的 `line`/`area`：最后一个点旁的标签。`true` 打印其带 `unit` 的值；文本或 spans 替换它；`false` 隐藏它。多序列从不显示 |
| `min`, `max` | number | `0`、最大的序列或刻度值 | `bars`/`spark`：固定的值域。值被钳制进其中。退化的域（`max ≤ min`，或非有限）使每根条为空。`line`/`area`：见下文。在 `chart` 节点上它们是数字，不是公共的 `{ w, h }` 尺寸范围 |
| `marks` | `{ { value, tone?, title? } }` | 无 | `bars`/`spark`/`line`/`area`：在 `value` 处（以值单位）横贯图表的水平虚线参考线（目标、界限）。`tone` 给线着色（默认：柔和的前景色）；`title` 是悬停时的工具提示。域外的 marks 被钳制到其边缘 |
| `total` | Spans | 值之和，带 `unit` | `donut`：圆环中间显示的内容 |
| `caption` | Spans | 无 | `donut`：圆环下方的一行安静文本（`requests`），换行到约圆环的宽度 |
| `cells` | `{ { number? } }`（列组成的行） | 无 | `heatmap`：0–1 的强度值行。最宽的一行决定列数 |
| `tips` | `{ { string? } }` | 无 | `heatmap`：每个单元格的工具提示，索引方式同 `cells` |
| `rows` | `{ string }` | 无 | `heatmap`：每行的标签（`"Mon"`、`""`、`"Wed"` 等） |
| `cols` | `{ { at, label } }` | 无 | `heatmap`：放在第 `at` 列（从 0 起的整数）上方的列标签（月份）。缺任一字段的条目被跳过 |
| `points` | `{ { x, y, id?, size?, label?, group?, tag?, tone?, title? } }` | 无 | `scatter`：每个条目在 (`x`, `y`) 处一个圆点。`x` 或 `y` 不是有限数字的条目，或在 `xLog` 下 `x` 不大于零的条目被跳过。`size`（≥ 0）按 `size` 相对最大 `size` 的比例放大圆点面积，半径从 3 到 8 px（13 px 字体下）；没有 `size` 画最小的。`label` 命名圆点旁的标签（见下文）并作为其工具提示的开头；`title` 替换工具提示。`group` 为其着色：每个组按首次出现的顺序取下一个调色板颜色，图例列出它们。`tag` 是画在标签上方的一个短词（`fastest`），以其 `tone`（tone 之一）着色。点击带 `id` 的圆点发送 `select` |
| `frontier` | `"up-left"` \| `"up-right"` \| `"down-left"` \| `"down-right"` | 无 | `scatter`：更优点偏向的角（`up-left`：`y` 越高且 `x` 越低越好）。Tern 按 x 顺序画出一条穿过没有其他点能胜出的点的线（没有任何点在两个轴上都不逊于它且在一个轴上更优；相等的点都在其上），并将其余变暗。缺失：无线，不变暗。其他值都视为缺失 |
| `xLog` | boolean | `false` | `scatter`：对数 x 轴（log₁₀），在 1、2、5 乘以十的幂处有刻度，跨度更大时只有十的幂 |
| `xUnit`, `yUnit` | string | 无 | `scatter`：写在 Tern 打印的 x 和 y 值旁（刻度和工具提示），方式同 `unit` |
| `xLabel`, `yLabel` | string | 无 | `scatter`：轴的名称，安静，位于 x 标签行的末尾和 y 标签列的顶部；会被它们遮住的刻度标签被隐藏 |
| `selected` | string | 无 | `scatter`：画成带环、全强度且始终带标签的点的 `id` |

热力图单元格的值映射到一个级别（`data-l`）：`≤ 0` → `0`（空白色样），`≤ 0.25` → `1`，`≤ 0.5` → `2`，
`≤ 0.75` → `3`，高于此 → `4`。四个级别分别以 20%、40%、65% 和 100% 的 `--chart-c` 填充。非数字或缺失的
单元格是 `n`，绘制为透明。

在 `line` 或 `area` 上，`min` 和 `max` 固定值域，域外的值钳制到其边缘。没有它们时，值域从 0（或当存在负值
时从最小值之下）到略高于最大值或刻度，向外取整到 1、1.2、1.5、2、2.5、3、4、5、6 或 8 乘以十的幂
（182 → 200）。退化的域（全零，`max ≤ min`）把每个点都放到基线上。

有 `yLog` 时，轴在两侧留少量余地地容纳正值和刻度。正的 `min` 和 `max` 钉住任一端；非正的界限和刻度被
忽略。堆叠条在应用对数刻度之前先相加，因此读堆叠顶端的总数，而不是从分段长度读单个值。

Tern 打印的值是短格式：最多三位有效数字，千为 `k`，百万 `M`，十亿 `B`（`1200` → `1.2k`、`12.34` →
`12.3`、`3.14159` → `3.14`），并带真正的负号。想按自己的方式打印某个值，就发送 `last`、`total` 或某个点的
`title`。

当每个分段都足够长以保住其间隙时，圆环的分段取圆头；只要其中一个细条，所有分段就都改为方头，因此小份额
不会被读得比实际更大。单独一个分段就是整环。

散点的轴略微超出其最小和最大值（上方更多，为顶部圆点的标签留位），有最多五个 x 和四个 y 刻度，取整数值，
并在每个刻度处画虚线网格线。单个值独自位于其轴的中间。标签显示在选中的圆点、带标签（tag）的点和前沿点的
旁边（当它们有 `label` 或 `tag` 时），在圆点右侧；若右侧会超出绘图区、遮住之前放置的标签或遮住另一个前沿、
带标签或选中的圆点，则在左侧。两侧都不空的标签被省略：选中点的优先，其次带标签的，然后前沿其余的从上到
下；选中和带标签的只让位给标签。悬停圆点查看其余信息。标签坐在 `--chart-halo` 上（默认透明；picker 的
侧栏卡片设置自己的底色），因此它们压在折线和圆点上也清晰可读。

```tsx
<chart
   kind="scatter"
   frontier="up-left"
   xLog
   xUnit="$"
   xLabel="$/M"
   yLabel="Int"
   selected="opus"
   points={[
      { id: 'opus', x: 30, y: 72, size: 60, label: 'Opus', group: 'Claude', tag: 'smartest', tone: 'accent' },
      { id: 'flash', x: 0.4, y: 48, size: 220, label: 'Flash', group: 'Gemini', tag: 'fastest', tone: 'warning' },
      { id: 'v3', x: 0.6, y: 55, size: 40, label: 'V3', group: 'DeepSeek' },
      { id: 'mini', x: 1.2, y: 50, size: 90, label: 'Mini', group: 'GPT' },
   ]}
/>
```

注意，构建器以 `{ value, label }` 对象发送 `series` 条目。传给 `tern.ui.node` 的 Luau 表也必须使用这些
字段名：位置式的 `{ label, value }` 对只能通过 `tern.ui.bars`/`spark` 使用。

`min`、`max`、`marks` 和序列 `tone` 是较新的特性：更旧的 Tern 会忽略它们（无 marks，自动值域）。

```lua
local ui = tern.ui

local latency = { 2, 4, 3, 6, 5, 8, 7, 9, 6, 4, 7, 10, 8, 6, 9 }
local series = {}
for i, v in latency do
	series[i] = { value = v }
end

return ui.col({
	ui.node("chart", {
		kind = "bars",
		size = "sm",
		series = {
			{ value = 3, label = "Mon" }, { value = 7, label = "Tue" }, { value = 5, label = "Wed" },
			{ value = 9, label = "Thu" }, { value = 4, label = "Fri" }, { value = 1, label = "Sat" },
			{ value = 2, label = "Sun" },
		},
	}),
	ui.node("chart", { kind = "spark", token = "success", series = series, summary = "p95 latency, last 15 min" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-chart.light.png" srcset="../figures/elements-motion-chart.light.png 2x" alt="一个小条形图，七根高度不一的强调色条；下方是一个绿色的迷你图，十五根细条，摘要为 p95 latency, last 15 min">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-chart.dark.png" srcset="../figures/elements-motion-chart.dark.png 2x" alt="一个小条形图，七根高度不一的强调色条；下方是一个绿色的迷你图，十五根细条，摘要为 p95 latency, last 15 min">
<figcaption>一个 <code>sm</code> 条形图，以及一个带 <code>token</code> 和 <code>summary</code> 的
spark。</figcaption>
</figure>

分组条形图需要为每个序列传一个 `values` 数组。悬停某个类别可同时看到它的所有值。设置 `stacked = true`
可以看到每个类别的总数，而不是并排比较条形：

```lua
return tern.ui.node("chart", {
	kind = "bars",
	stacked = true,
	labels = { "Q1", "Q2", "Q3", "Q4" },
	unit = "$",
	series = {
		{ label = "Web", values = { 120, 150, 200, 190 } },
		{ label = "Mobile", values = { 80, 110, 150, 170 } },
	},
})
```

折线、面积和圆环：

```lua
local ui = tern.ui

return ui.col({
	-- One series: points are numbers or { value, label?, title? }; a point without a value is a gap.
	ui.node("chart", {
		kind = "line",
		unit = "ms",
		labels = { "Mon", "", "", "", "Wed", "", "", "", "", "Fri", "", "", "", "Sun" },
		series = state.latency, -- 14 numbers
		summary = "p95 latency, last 7 days",
	}),
	-- Several series share the labels and the domain.
	ui.node("chart", {
		kind = "line",
		unit = "ms",
		labels = state.days,
		series = {
			{ label = "p50", values = state.p50 },
			{ label = "p95", token = "pending", values = state.p95 },
			{ label = "p99", token = "warning", values = state.p99 },
		},
	}),
	ui.node("chart", {
		kind = "donut",
		caption = "requests",
		series = {
			{ label = "api", value = 552 },
			{ label = "web", value = 288 },
			{ label = "worker", value = 216 },
			{ label = "cron", value = 144 },
		},
	}),
})
```

TSX 中相同：

```tsx
<col>
   <chart kind="line" unit="ms" labels={days} series={latency} summary="p95 latency, last 7 days" />
   <chart
      kind="line"
      unit="ms"
      labels={days}
      series={[
         { label: 'p50', values: p50 },
         { label: 'p95', token: 'pending', values: p95 },
         { label: 'p99', token: 'warning', values: p99 },
      ]}
   />
   <chart kind="donut" caption="requests" series={byService} />
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-chart-line.light.png" srcset="../figures/elements-motion-chart-line.light.png 2x" alt="三个折线图。一条蓝色折线在柔和的蓝色面积上攀升，介于淡淡的虚线网格线之间，其下为 Mon Wed Fri Sun，末点是一个标注 182 ms 的圆点；一个小的绿色折线，标注 66 req/s，带小时标签；一个高大的折线，三月处有空隙，75% 处有一条虚线绿色目标线，最后值为 79%">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-chart-line.dark.png" srcset="../figures/elements-motion-chart-line.dark.png 2x" alt="三个折线图。一条蓝色折线在柔和的蓝色面积上攀升，介于淡淡的虚线网格线之间，其下为 Mon Wed Fri Sun，末点是一个标注 182 ms 的圆点；一个小的绿色折线，标注 66 req/s，带小时标签；一个高大的折线，三月处有空隙，75% 处有一条虚线绿色目标线，最后值为 79%">
<figcaption>一个带 <code>unit</code> 的 <code>md</code> <code>line</code>、一个 <code>token</code> 中的
<code>sm</code>，以及一个带空隙（<code>null</code>）、固定 <code>max</code> 和刻度的 <code>lg</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-chart-area.light.png" srcset="../figures/elements-motion-chart-area.light.png 2x" alt="一个磁盘用量面积图，其折线下方填充蓝色，20 GB 处有一条虚线橙色配额线，最后值为 24.8 GB；下方是一个读写的小面积图，带图例 chip，每个序列以各自的颜色填充">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-chart-area.dark.png" srcset="../figures/elements-motion-chart-area.dark.png 2x" alt="一个磁盘用量面积图，其折线下方填充蓝色，20 GB 处有一条虚线橙色配额线，最后值为 24.8 GB；下方是一个读写的小面积图，带图例 chip，每个序列以各自的颜色填充">
<figcaption>一个带警告刻度的 <code>area</code>，以及一个双序列的 <code>sm</code> 面积图。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-chart-series.light.png" srcset="../figures/elements-motion-chart-series.light.png 2x" alt="图例 chip p50、p95 和 p99 位于三条蓝、紫、琥珀色折线上方，下方是虚线网格线和 Mon Wed Fri Sun；下方是一个高大的图表，按版本统计通过、跳过和失败的测试，分别为绿、灰、红色，失败的线提前一个版本结束">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-chart-series.dark.png" srcset="../figures/elements-motion-chart-series.dark.png 2x" alt="图例 chip p50、p95 和 p99 位于三条蓝、紫、琥珀色折线上方，下方是虚线网格线和 Mon Wed Fri Sun；下方是一个高大的图表，按版本统计通过、跳过和失败的测试，分别为绿、灰、红色，失败的线提前一个版本结束">
<figcaption>多序列：顶部是图例 chip，同一值域，每条线末端一个圆点。在 <code>lg</code> 下，最后一个值为
<code>null</code> 的序列提前结束。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-chart-donut.light.png" srcset="../figures/elements-motion-chart-donut.light.png 2x" alt="三个圆环图。一个圆环分为蓝、紫、琥珀和绿色，带小间隙，中间是 1.2k requests，图例为 api 552、web 288、worker 216、cron 144；一个磁盘用量的小圆环，中间是 64 GB；一个 token 的大圆环，中间是 882k">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-chart-donut.dark.png" srcset="../figures/elements-motion-chart-donut.dark.png 2x" alt="三个圆环图。一个圆环分为蓝、紫、琥珀和绿色，带小间隙，中间是 1.2k requests，图例为 api 552、web 288、worker 216、cron 144；一个磁盘用量的小圆环，中间是 64 GB；一个 token 的大圆环，中间是 882k">
<figcaption>一个带 <code>caption</code> 的 <code>md</code> <code>donut</code>、一个带自己的
<code>total</code> 和 token 的 <code>sm</code>，以及一个 <code>lg</code>。</figcaption>
</figure>

**子节点：** 无（被忽略）。

**事件：** 点击带 `id` 的散点圆点会发送 `{ "ev": "select", "id": <node id>, "item": <point id> }`（即
`list` 形状发送的内容）。其他图表没有自己的事件，只显示工具提示；`actions` 与任何节点上一样工作。

**键盘：** 图表从不接管按键。程序拥有数据：发送新的 `series`（以及 `labels`）来移动图表；相同形状会保留
其已绘制的部分并原地更新。

**样式（Styling）：**

```html
<div class="sf sf-chart" data-id="…" data-kind="heatmap" data-size="md" role="figure" style="--chart-c: …">
	<div class="hm">
		<div class="mls"><span class="ml" style="--at: 4">Feb</span>…</div>
		<div class="grid">
			<div class="rls"><span class="rl">Mon</span>…</div>
			<div class="wk" style="--x: 0"><span class="c" data-l="3" title="Jan 3: 12 runs"></span>…</div>
			…
		</div>
	</div>
	<!-- bars / spark: <div class="bars"><span class="b" style="--v: 0.5; --x: 0" title="Mon"></span>…<span class="mk" style="--v: 0.8" title="Target"></span>…</div> -->
	<div class="sum">412 runs this year</div>
</div>
<div class="sf sf-chart" data-id="…" data-kind="line" data-size="md" role="figure" aria-label="…" style="--chart-c: …">
	<div class="lg"><span class="lgi" style="--sc: …"><i class="dot"></i><span class="t">p50</span></span>…</div>
	<div class="ln">
		<div class="pc">
			<div class="plot">
				<div class="gl" aria-hidden="true"><i class="g" style="--g: 0"></i>…</div>
				<svg class="sv" aria-hidden="true" viewBox="0 0 W H" preserveAspectRatio="none">
					<defs class="df"><linearGradient class="ag" id="ga0"><stop class="s0"/><stop class="s1"/></linearGradient></defs>
					<g class="se" style="--sc: …; --i: 0"><path class="fa"/><path class="st"/></g>
				</svg>
				<span class="end" style="--sc: …; --x: 1; --v: 0.91"></span>
				<div class="ov">
					<span class="col" title="Mon · 50 ms" style="--x0: 0; --x1: 0.04; --px: 0"><i class="vl"></i><i class="pd" style="--sc: …; --v: 0.25"></i></span>…
					<span class="mk" style="--v: …"></span>…
				</div>
			</div>
			<div class="xl" aria-hidden="true"><span class="x s" style="--x: 0">Mon</span>…</div>
		</div>
		<div class="sd"><span class="lv" style="--v: 0.91">182 ms</span></div>
	</div>
	<div class="sum">…</div>
</div>
<div class="sf sf-chart" data-kind="donut" …>
	<div class="dn">
		<div class="fig">
			<div class="ring">
				<svg class="dv rd" viewBox="0 0 100 100"><circle class="tr"/><circle class="sg" title="api · 552 · 46%" style="--sc: …"/>…</svg>
				<div class="ctr"><span class="tot">1.2k</span></div>
			</div>
			<span class="cap">requests</span>
		</div>
		<div class="leg"><div class="lr" title="…" style="--sc: …"><i class="dot"></i><span class="t">api</span><span class="v">552</span></div>…</div>
	</div>
</div>
<div class="sf sf-chart" data-kind="scatter" …>
	<div class="sc">
		<div class="ya" aria-hidden="true"><span class="yn">Int</span><span class="y" style="--v: 0.2">40</span>…</div>
		<div class="pc">
			<div class="plot">
				<div class="gl" aria-hidden="true"><i class="gy" style="--v: 0.2"></i>…<i class="gx" style="--x: 0.3"></i>…</div>
				<svg class="sv" aria-hidden="true" viewBox="0 0 W H" preserveAspectRatio="none"><path class="fl"/></svg>
				<div class="ov">
					<span class="pt fr sel" data-item="opus" title="Opus · $30 · 72" style="--x: 0.8; --v: 0.9; --r: 6.2; --sc: …"></span>
					<span class="pt dim" title="…" style="…"></span>…
				</div>
				<div class="lb" aria-hidden="true">
					<span class="pl sel" style="--lx: 312; --ly: 8"><span class="tg" data-tone="accent">smartest</span><span class="lt">Opus</span></span>…
				</div>
			</div>
			<div class="xl" aria-hidden="true"><span class="xn">$/M</span><span class="x" style="--x: 0.3">$1</span>…</div>
		</div>
	</div>
	<div class="lg"><span class="lgi" style="--sc: …"><i class="dot"></i><span class="t">Claude</span></span>…</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-chart` |
| 类型 / 尺寸 | `.sf-chart[data-kind='spark']`、`.sf-chart[data-size='sm']` |
| 热力图盒子、月份标签 | `.sf-chart .hm`、`.mls`、`.ml`（内部，可能变化） |
| 网格、行标签、列 | `.sf-chart .grid`、`.rls`、`.rl`、`.wk`（内部，可能变化） |
| 按级别的单元格 | `.sf-chart .c[data-l='0'…'4']`、`.c[data-l='n']`（内部，可能变化） |
| 条形盒子、条 | `.sf-chart .bars`、`.sf-chart .b`（内部，可能变化） |
| 参考线（mark） | `.sf-chart .mk`（内部，可能变化） |
| 图例 chip（多序列） | `.sf-chart .lg`、`.lgi`、`.lgi .dot`、`.lgi .t`（内部，可能变化） |
| 绘图区盒子、网格线 | `.sf-chart .plot`、`.gl`、`.g`（内部，可能变化） |
| 序列的折线、面积 | `.sf-chart .se .st`、`.se .fa`；其渐变端点 `.ag .s0`、`.s1`（内部，可能变化） |
| 末端圆点、最后值 | `.sf-chart .end`、`.sf-chart .lv`（内部，可能变化） |
| 悬停带及其发丝线和圆点 | `.sf-chart .col`、`.col .vl`、`.col .pd`（内部，可能变化） |
| X 标签 | `.sf-chart .xl .x`（第一个为 `.x.s`，最后一个为 `.x.e`）（内部，可能变化） |
| 圆环、轨道、分段 | `.sf-chart .dv`、`.dv .tr`、`.dv .sg`（`.dv.rd`：圆头）（内部，可能变化） |
| 圆环总数、caption | `.sf-chart .tot`、`.sf-chart .cap`（内部，可能变化） |
| 圆环图例行、标签、值 | `.sf-chart .lr`、`.lr .t`、`.lr .v`（内部，可能变化） |
| 散点 y 标签列、y 标签、轴名称 | `.sf-chart .ya`、`.ya .y`、`.yn`、`.xn`（内部，可能变化） |
| 散点网格线 | `.sf-chart .gy`、`.gx`（内部，可能变化） |
| 散点前沿线 | `.sf-chart .fl`（内部，可能变化） |
| 散点圆点 | `.sf-chart .pt`（前沿上为 `.pt.fr`，其外为 `.pt.dim`，选中为 `.pt.sel`，带 `.pt[data-item]` 可点击）（内部，可能变化） |
| 散点标签及其标签词和名称 | `.sf-chart .pl`（圆点左侧为 `.pl.lf`，选中为 `.pl.sel`）、`.pl .tg`、`.pl .lt`（内部，可能变化） |
| 散点组图例 | `.sf-chart[data-kind='scatter'] .lg`、`.lgi`（内部，可能变化） |
| 摘要 | `.sf-chart .sum`（内部，可能变化） |

变量：`.sf-chart` 上的 `--chart-c`（填充，第一个序列的颜色）、`--chart-2` … `--chart-10`（后续序列和分段
取的调色板）、`--sc`（序列或分段的颜色，位于其各部分上）、`--cell` 和 `--gap`（热力图单元格大小与间距）、
`--p`（单元格按级别的填充百分比）、`--at`（月份标签所在列）、`--x`（列或条的索引，用于交错；折线上为横贯
绘图区的 0–1）、`--v`（条的高度或点在绘图区上的位置，以比例计）、`--i`（序列、分段或散点圆点的索引，用于
交错）、`--r`（散点圆点的半径，px）、`--lx`/`--ly`（散点标签在绘图区中的左上角，px）、`--plot-h`（散点
绘图区按绘制的高度，其 y 标签跟随，因此 role 面板可以让绘图区伸缩）、`--ph`（绘图区的高度）和 `--ring`
（圆环的直径）。可以在 role 面板中设置 `--ph` 或 `--ring`，在三种尺寸之间为图表定尺寸。

关键帧：`omp-cell` 让每个热力图列淡入，每列错开 8 ms。`omp-bar` 在首次绘制时让每根条从底部生长 0.6 s，
每根错开 20 ms（上限 24 根）；后加的条立即进入，保留的条缓动到新高度（`transition: height 0.3s`）。
`sf-chart-draw` 让每条折线画出（0.9 s，每序列 90 ms）；`sf-chart-fade` 让面积、图例 chip、最后值、圆环
分段（相隔 60 ms）及其图例行（相隔 50 ms）淡入；`sf-chart-pop` 在 0.6 s 后让每个末端圆点弹入；
`sf-chart-spin` 让圆环旋转就位（0.7 s）。因为 Tern 每次变化都重建热力图，其入场在其 props 变化时都会
重放；其他类型每个形状只播放一次。图表规则位于 `omp-panels.css` 中，适用于每个表面。

```lua
local ui = tern.ui

return ui.node("chart", {
	kind = "heatmap",
	token = "success",
	rows = { "Mon", "", "Wed", "", "Fri", "", "" },
	cols = {
		{ at = 0, label = "Sep" }, { at = 4, label = "Oct" }, { at = 9, label = "Nov" },
		{ at = 13, label = "Dec" }, { at = 17, label = "Jan" },
	},
	cells = state.cells, -- 7 rows × N weeks of 0–1
	tips = state.tips,
	summary = string.format("%d deploys", state.count),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-heatmap.light.png" srcset="../figures/elements-motion-heatmap.light.png 2x" alt="一个 7 行 × 20 列的热力图，四种绿色的深浅覆在空白的灰色单元格上，上方是 Sep 到 Jan 的月份标签，左侧是 Mon、Wed 和 Fri 的行标签，下方是摘要 412 deploys；最后一列的最后两个单元格缺失">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-heatmap.dark.png" srcset="../figures/elements-motion-heatmap.dark.png 2x" alt="一个 7 行 × 20 列的热力图，四种绿色的深浅覆在空白的灰色单元格上，上方是 Sep 到 Jan 的月份标签，左侧是 Mon、Wed 和 Fri 的行标签，下方是摘要 412 deploys；最后一列的最后两个单元格缺失">
<figcaption>默认 <code>md</code> 尺寸下的二十周。<code>null</code> 单元格（<code>data-l="n"</code>）不绘制
任何东西，如最后一列所示。</figcaption>
</figure>

## `effort`

omp 输入框 chip 的思考努力程度图形。它是为 omp 构建的，但任何插件都可以显示它。它绘制一个 14 px 的
圆环，每个级别顺时针填充六分之一，颜色取自该级别。在 `max` 时圆环闭合并"着火"：一顶火焰的冠从中升起，
内有一枚余烬，两者都在闪烁。`persistent` 用一个无穷符号替换圆环，而不是增加第七级。其他任何级别（例如
尚未解析的 `auto`）绘制一个虚线空圆环，并设置类 `unknown`。

级别变化时，弧会扫到新的填充，火焰交叉淡出（CSS 过渡）。首次显示时，弧从空在 0.6 s 内扫入。在减弱动效、
`.sf-still` 或 `.sf-paused` 下，火焰保持静止。减弱动效下也没有扫入。

**构建：** `tern.ui.node("effort", { level = "high" })`。

| Prop | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `level` | `"off"` \| `"minimal"` \| `"low"` \| `"medium"` \| `"high"` \| `"xhigh"` \| `"max"` \| `"persistent"` | 无 | 一个深度或模式。其他值绘制未解析的圆环 |
| `levels` | string[] | 可选 | 手机输入框的可选级别，提供时包含 `auto` 和 `off` |
| `aria` | string | `"Thinking effort"` | 可访问名称 |

| 级别 | 填充 | 弧颜色 |
| --- | --- | --- |
| `off` | 空 | （无弧） |
| `minimal` | 1/6 | `muted` |
| `low` | 2/6 | `info` |
| `medium` | 3/6 | `accent` |
| `high` | 4/6 | `warning` |
| `xhigh` | 5/6 | `error` |
| `max` | 满，着火 | `error`（混入火焰中） |
| `persistent` | 无穷 | `accent` |

颜色是 span 标记的颜色（`--sf-c-<token>`）。在 `max` 时轨道和弧淡出，取而代之的是一个以火焰渐变描边的
圆环。节点有 `role="meter"`，`aria-valuemin` 为 0，`aria-valuemax` 为 6，`aria-valuenow` 为级数（未解析
时为 0），`aria-valuetext` 为级别。`persistent` 有 `role="img"` 而不是数值。

**子节点：** 无（被忽略）。

**事件：** 自身无事件；`actions` 与任何节点上一样工作。

**样式（Styling）：**

```html
<span class="sf sf-effort" data-id="…" data-level="max" role="meter" aria-valuenow="6" aria-valuetext="max">
	<svg class="sf-eff" viewBox="0 0 16 16" aria-hidden="true">
		<defs><linearGradient id="fire"><stop class="lo"/><stop class="hi"/></linearGradient></defs>
		<path class="crown"/>
		<circle class="track"/>
		<circle class="arc"/>
		<circle class="blaze"/>
		<path class="ember"/>
	</svg>
</span>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-effort` |
| 按级别 | `.sf-effort[data-level='high']` |
| 未解析 | `.sf-effort.unknown` |
| 图形 | `.sf-eff`（内部，可能变化） |
| 圆环轨道、级别弧 | `.sf-eff .track`、`.sf-eff .arc`（内部，可能变化） |
| 火焰：炽燃圆环、火冠、余烬 | `.sf-eff .blaze`、`.sf-eff .crown`、`.sf-eff .ember`（内部，可能变化） |
| 火焰渐变端点 | `.sf-eff .lo`、`.sf-eff .hi`（内部，可能变化） |

变量：`--fire`（渐变的低端点，由 `--bad` 混出）和 `--fire-hi`（高端点，`#ffc24a`）。轨道为 `--l3`。
关键帧：`sf-flame`（火冠，1.4 s）和 `sf-ember`（0.9 s，alternate），都在级别到达 `max` 后 0.5 s 开始。

```lua
local ui = tern.ui

local levels = { "off", "minimal", "low", "medium", "high", "xhigh", "max", "persistent", "auto" }
local cells = {}
for i, level in levels do
	cells[i] = ui.node("col", { gap = "xs", align = "center" }, {
		ui.node("effort", { level = level }),
		ui.text({ ui.span(level, "dim") }),
	})
end
return ui.node("row", { gap = "lg" }, cells)
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-motion-effort.light.png" srcset="../figures/elements-motion-effort.light.png 2x" alt="从 off 的空圆环到 max 的火球的努力程度图形，persistent 是一个无穷符号，auto 是一个虚线圆环">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-motion-effort.dark.png" srcset="../figures/elements-motion-effort.dark.png 2x" alt="从 off 的空圆环到 max 的火球的努力程度图形，persistent 是一个无穷符号，auto 是一个虚线圆环">
<figcaption>每个级别、<code>persistent</code> 以及未解析的 <code>auto</code> 级别。</figcaption>
</figure>

## 相关页面

- [Elements](/notes/tern/elements/)：公共 props 和完整的类型索引。
- [Text](/notes/tern/elements/text/)：span 标记和 `fx = "shimmer"` span 效果。
- [Styling views](/notes/tern/styles/)：面板、钩子和 `.sf-still` 等状态类。
- [Variables](/notes/tern/styles/variables/)：`--accent`、`--t1`…`--t4`、`--l1`…`--l3`、tone 颜色。
- [Supported CSS](/notes/tern/styles/css/)：`@keyframes`、动画和过渡支持。
