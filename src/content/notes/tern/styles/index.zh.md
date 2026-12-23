---
title: "视图样式"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/styles"
published: true
---

Tern 把每个视图节点都绘制为普通元素，并用 CSS 样式表设置其外观。你的插件可以添加自己的样式表，
并重新设计它所绘制的任何内容：一个 block 的各个 region、一个 lens 视图、或某个带 `role` 的节点。
本页介绍样式表从哪里来、它们如何级联、视图生成的 DOM、你可以定位的每一个 class 和属性，
以及常见改样的配方。

相关页面：

- [CSS 变量](/notes/tern/styles/variables/)：为主题和表面着色的变量，以及明暗模式的工作方式。
- [支持的 CSS](/notes/tern/styles/css/)：Tern 理解的属性、值、选择器和 at-rule。
- 元素页面（`../elements/*.md`）：每种节点的确切 DOM，从[元素](/notes/tern/elements/)开始。
- [窗口件与样式](/notes/tern/guides/chrome/#global-css)：从插件安装样式表，以及给状态栏分段设置样式。

## 样式表从哪里来

### 插件样式表

插件的样式表是**全局**的：作用于整个窗口，而不只是你的视图。Tern 会原样安装它们，不做任何隔离。
你写的每个选择器都必须自己限定作用范围，通常用你 block 的 `[data-surface]` 或你节点的 `[data-role]`。

| 来源 | 样式表名 | 覆盖范围 |
| --- | --- | --- |
| 清单 `styles` | `plugin:local:<id>:styles` | 这台机器上的每个窗口。在加载时安装，先于窗口入口运行，即使窗口入口失败也会保留。空样式不安装任何样式表。 |
| 窗口半部中的 `tern.css(name, source)` | `plugin:local:<id>:<name>` | 这台机器上的每个窗口。`name` 只能由字母、数字、`_` 和 `-` 组成，不能是 `styles`；其他任何名字都会报错。用同名再次调用会就地替换该样式表；空 source 会留下一张空样式表。 |
| 已附加远程主机的 Ready 插件、清单 `styles` | `plugin:<slot>:<id>:styles` | 你附加到该主机的窗口。只有清单样式会传输；`tern.css` 在窗口半部中运行，而远程主机不运行窗口半部。 |
| Web 标签页 | `plugin:0:<id>:styles` | Web 标签页不运行 Lua，因此它安装的是提供该页面的 daemon 中 Ready 插件的清单 `styles`。`tern.css` 的样式表永远不会到达它。 |

名字、限制和重载顺序见
[窗口件与样式](/notes/tern/guides/chrome/#global-css)。解析错误不会报错：Tern 会记录
`plugin style sheet has errors` 并附带该样式表的名字，丢弃坏掉的规则和声明，其余照常应用。

插件样式表中的 `@keyframes` 名字也是全局的：定义了已存在名字的样式表会为所有人替换那些关键帧。
给你的关键帧加上插件 id 前缀（`todo-pulse`）。

### 程序样式表（TSP `s`）

非插件的程序（omp，或在它的 pty 上讲 Tern Surface Protocol 的任何工具）用 `s` 动词发送样式表
（[样式表](/notes/tern/protocol/theme/#stylesheets)）：

```text
ESC _ tsp;s;{"sf":"s1","name":"main","css":"…"} ESC \
```

这些样式表**被限制在表面内**。每个视图都有一个 scope token `sf<N>`，作为 `data-scope` 设在它的三个
region 上。Tern 把样式表安装为 `tsp:<token>:<name>`，并给每个选择器加上一个
`[data-scope="sf<N>"]` 前置祖先，这不会增加优先级。于是 `.ask label` 只匹配该表面的
`main`、`dock` 和 `layer` 内部。规则只匹配 region 的严格后代，永远不匹配 region 元素本身：
程序样式表无法改写 `.sf-main`。

隔离还会丢弃所有可能越出表面的声明：任何含 `url()` 的值（背景、mask、`filter: url(#…)`、自定义属性）、
`position: fixed`，以及 `position: var(…)`。样式表自己的 `@keyframes` 是它私有的：它的 `animation-name`
能找到它们，其他样式表找不到，而它未定义的名字则全局解析。

解析错误和被丢弃的声明会在每个样式表版本回传给程序一次，在一个事件中用 `; ` 连接：

```text
{"ev":"error","sf":"s1","sheet":"main","msg":"3:1: position: fixed dropped: position outside the surface; 3:1: url() dropped: background-image outside the surface"}
```

| | 插件样式表 | 程序样式表（`s`） |
| --- | --- | --- |
| 范围 | 整个窗口 | 一个表面的各 region 内部 |
| 谁来限定选择器 | 你，用 `[data-surface]` / `[data-role]` | Tern，用 `[data-scope]` |
| `url()`、`position: fixed` | 允许 | 丢弃 |
| `@keyframes` | 全局 | 该样式表私有 |
| 错误 | 由 Tern 记录 | 以 `error` 事件回传给程序 |
| 生命周期 | 直到插件重载或被移除 | 随表面存在，回放进 scrollback 和快照 |

插件永远不会发送 `s`：它的视图到达窗口时已是 Tern 为它生成的表面，其样式走清单 `styles` 和
`tern.css`。

## 级联

Tern 按以下顺序排列作者规则：

1. `!important` 声明优先于普通声明。
2. 优先级（id，然后是 class、属性和伪类，然后是标签）。
3. 样式表顺序：优先级相同时，靠后的样式表胜出。
4. 样式表内的位置：靠后的规则胜出。

元素的内联样式排在所有样式表的普通规则之后，只有某张样式表的 `!important` 声明能盖过它。视图会为
常见的布局属性（`grow`、`shrink`、`basis`、`min`、`max`）以及各 region 的 zoom 和 grid 变量写内联样式，
所以要从样式表改写它们就需要 `!important`。

Tern 窗口中的样式表顺序：

1. 工具包的样式表（`theme.css`、`highlight.css`、`motion.css` 等），然后是终端视图的
   `termview.css`。
2. 表面样式表，依次为：`surface.css`、
   `surface-content.css`、`surface-data.css`、`surface-list.css`、
   `surface-input.css`、`surface-lens.css`、`surface-el.css`，然后是 omp 的
   `omp.css`、`omp-pickers.css`、`omp-prefs.css`、`omp-transcript.css`、
   `omp-tools.css`、`omp-composer.css`、`omp-panels.css`、`omp-apps.css`、
   `omp-chat-reader.css`、`omp-chat-spine.css`、`omp-chat-console.css`。
3. Tern 自己的窗口样式表（标签页、窗格、设置），然后是文件编辑器的。
4. 插件样式表和程序样式表，每种名字第一次安装时排在最后。

按名字替换样式表会保住它在级联中的位置。插件重载会移除所有 `plugin:local:*` 样式表并重新安装
（先是清单样式，然后是 `tern.css` 的样式表），所以插件之间的顺序可能变动。不要依赖它：靠
优先级取胜。

由于你的样式表排在 Tern 的之后，相同优先级的规则会胜出。Tern 的大多数规则只有一两个 class
（`.sf-badge`、`.sf-card.inset > .sf-card-body`），所以一个以你 block 的 region 开头的
选择器 `.sf-main[data-surface='plugin.<p>.<b>']` 已经胜过它们。

## DOM 模型

一个视图是三层元素。

```html
<!-- a region: one per main, dock and layer -->
<div class="sf-region sf-main sf-chat-reader sf-h-annotated"
	data-scope="sf3" data-surface="plugin.todo.list" data-role="todo.main">
	<!-- a node element: one per node -->
	<div class="sf sf-card" data-id="n4" data-role="todo.group" data-tone="accent">
		<!-- inner parts: the kind's own structure -->
		<div class="sf-card-head">…</div>
		<div class="sf-card-body">
			<div class="sf sf-row" data-id="n5">…</div>
		</div>
	</div>
</div>
```

**Region（区域）。** 每个表面都有 `.sf-region.sf-main`、`.sf-region.sf-dock` 和
`.sf-region.sf-layer`。在插件 block 中，`main` 填满窗格并自行滚动，`dock` 位于其下方，`layer`
是一个绝对定位、不响应指针的覆盖层（用于 `overlay`、`toast`、选择器）。region 的根节点会绘制为它的
子节点：它的 `role` 落在 region 元素上成为 `data-role`，而它自身的元素不会被绘制。

**节点元素。** 每个节点都是 `<tag class="sf sf-<kind>" data-id="<id>">`，加上下文的公共属性。
标签取决于 kind（`div`、`span`、`button`，或某个 `el` 的 HTML 标签）。

**内部部件。** 每种 kind 会在自己的元素内部构建自己的结构（`.sf-card-head`、`.sf-tbl-c`、
`.sf-ck-item`）。这些 class 列在每个元素页面上，属于 Tern 的实现细节：版本之间可能改变。

一个 lens 视图是绘制在终端命令 block 内部的一个节点：
`.sf-block[data-role='lens.plugin.<plugin>.<lens>']`。该 block 的表面是输出，不是屏幕，
所以它的 region 不带 chat 皮肤。

## 稳定钩子

瞄准这些。它们是协议的一部分
（[样式表](/notes/tern/protocol/theme/#stylesheets)），跨版本保持不变。

| 钩子 | 在 | 由谁设置 |
| --- | --- | --- |
| `.sf-main`、`.sf-dock`、`.sf-layer`（带 `.sf-region`） | region 元素 | 始终 |
| `[data-surface='<role>']` | region 元素 | 表面的 role：插件 block 为 `plugin.<plugin>.<block>` |
| `.sf-<kind>`（带 `.sf`） | 每个节点元素 | 节点的 kind：`.sf-card`、`.sf-table`、`.sf-badge` |
| `[data-id='<id>']` | 每个节点元素 | 节点的 id（除非你自己设置，否则自动生成） |
| `[data-role='<role>']` | 节点元素；region 根节点则是 region 元素 | 节点的 `role` 属性 |
| `[data-tone='<tone>']` | 节点元素 | 节点的 `tone` 属性 |
| `[data-mark='<mark>']` | 节点元素 | 节点的 `mark` 属性 |
| `[data-href='<target>']` | 节点元素 | 节点的 `href` 属性；`[data-href^='http']` 可区分 URL 和路径 |
| `[title]` | 节点元素 | 节点的 `title` 属性（也是 tooltip）。少数 kind 把 `title` 读作内容（`tool` 的动词、`picker` 的标题）；见各自的页面 |
| `[aria-label]` | 节点元素 | 节点的 `aria` 属性 |
| `el` 标签和 class | `el` 节点 | `el` 节点的 `tag` 和 `class` 属性（[el](/notes/tern/elements/el/)） |
| `.sf-t-<token>` | span | span 的 `s` token（[见下](#span-token-classes)） |
| `.sf-block[data-role]`、`[data-state]`、`[data-view]`、`.failed` | lens block | lens id、命令的状态、显示的视图和退出码（[Lens block](#lens-blocks)） |

`data-role` 和 `data-surface` 有区别：block 的 kind 落在各 region 上是 `data-surface`；
`data-role` 属于节点，承载它们的 `role` 属性。

## 状态 class 和属性

视图随着状态变化切换这些值。
样式表可以读取它们；不要设置它们。

### 在 region 上

| Class | 含义 |
| --- | --- |
| `.sf-region` | 三个 region 中的任一个。设置终端字体、尺寸和行高，以及中性的 `--tc`。 |
| `.sf-sans` | 表面以 `font: "sans"` 打开：UI 字体（`13px/18px` Geist），标识符用等宽数字，代码用 mono（[表面](/notes/tern/protocol/surfaces/#open-and-close)）。 |
| `.sf-main` / `.sf-dock` / `.sf-layer` | 是哪个 region。 |
| `.sf-chat-reader` / `.sf-chat-spine` / `.sf-chat-console` | Tern 的 Chat 样式设置。内联和屏幕表面（omp 会话、插件 block）都会带上；流式输出和 lens block 不带。见 [Chat 皮肤](#chat-skins)。 |
| `.sf-still` | Reduce Motion 已开启：循环停止，微光变纯色，不定进度条静止。 |
| `.sf-paused` | 该窗格被隐藏：循环暂停并在原处恢复。 |
| `.sf-unfocused` | 该窗格不是正在输入的那个：光标保持稳定。 |
| `.sf-folded` | 该窗格不是正在输入的那个，且 Tern 的 Keep composer open 设置（`settings.json` 里的 `keep_composer_open`）关闭（默认）：omp 的 composer 折叠为一行。 |
| `.sf-h-annotated` | Markdown 标题保持正文字号并带一个暗淡的 `#` 标记（Tern 的 Markdown headings 设置关闭，默认）。 |
| `.sf-md-theme` | Tern 的 Markdown colors 设置为 Theme（Automatic 在 Console 中会选它）：会话的标题、行内代码和列表圆点使用主题的 `--omp-mdHeading`、`--omp-mdCode` 和 `--omp-mdListBullet`。没有它时，Reader、Spine 和 Console 用文本色绘制它们。 |
| `.sf-thoughts-open` | Tern 的 Fold thinking 开关关闭（默认）：omp 的 thoughts 从不折叠；已完成的会收起头部，与回答齐平。 |
| `.sf-wrap-code` | Tern 的 Wrap code 设置开启（默认）：没有自带 `wrap` 的代码块和 Markdown 围栏换行显示长行，而不是横向滚动。 |
| `.sf-covered` | 在 `main` 和 `dock` 上，当某个选择器、模态框或全屏 overlay 位于 `layer` 中时：它们的动画在变暗层下暂停。 |
| `data-scope="sf<N>"` | 该视图用于程序样式表的 scope token。 |
| `data-surface` | 表面 role。 |
| `data-role` | region 根节点的 `role`。 |

视图还会在每个 region 上设置内联变量：`--sf-fs`、`--sf-lh`、`--sf-cw`（终端字号、行高和格宽）、
`--sf-tab`（每个制表位的列数）、`--sf-zoom`，以及把 13px 设计稿缩放到 UI 字号的 CSS `zoom`。见
[CSS 变量](/notes/tern/styles/variables/)。

### 在节点元素上

| Class 或属性 | 含义 |
| --- | --- |
| `.sf` | 每个节点元素。 |
| `.sf-hidden` | 节点的 `hidden` 属性为 true。`display: none !important`。 |
| `.sf-void` | 一个 `col` 或 `row`，其中没有任何可见内容可显示（所有子节点都 hidden 或 void，且它不 grow）。不占空间也不占 gap。 |
| `.sf-clip` | 节点带 `max.h` 约束：`overflow: hidden`，超出部分被裁掉。 |
| `.sf-act` | 节点带 `click` 或 `dblclick` 动作：指针悬停其上时显示手型光标，即使悬停在文本上也是如此。视图里其他可点击的东西也会显示它（按钮、可选中的表格行、标签页、列表项、可折叠头部、链接、`el` 标签和控件）；禁用和忙碌的控件显示箭头。不要自己设置 `cursor`。 |
| `.sf-back` | 一个被滚动回虚拟化 `main` 里的 block：它的入场动画以完成态开始。 |
| `.sf-hit` | 持有查找（Find）当前匹配的节点，当匹配无法在文本中框选时。 |
| Kind 状态 class | 按各自 kind：`.collapsed`、`.collapsible`、`.on`、`.st-<status>`、`.fresh`、`.done`… 列在每个元素页面上。 |

### 装饰

Tern 会添加一些不是节点的元素。它们都带 `.sf-deco`，所以 `:not(.sf-deco)` 可以跳过它们。

| 元素 | 说明 |
| --- | --- |
| `div.sf-deco.sf-find > div.sf-find-mark` | 查找（Find）对当前匹配的高亮框。 |
| `div.sf-deco.sf-work-head` | `main` 中一段折叠的工作内容的头部（Tern 的 fold-work 设置）。 |
| `span.sf-deco.sf-thought-sum` | omp transcript 中一串 thoughts 首个头部上的摘要。 |
| `.sf-deco.sf-caption`（`.sf-drafted`、`.sf-caption-name`、`.sf-caption-draft`） | 未聚焦的 omp 窗格中折叠 composer 的题注。 |
| `div.sf-deco.sf-brand` | omp 的应用标志。 |

## 色调（tone）

节点的 `tone` 会设置 `data-tone`，并借此设置 `--tc`：每种 kind 的外观都读取的色调颜色
（`surface.css`）。用 `var(--tc)` 改样式，你的规则就会跟随节点当前的色调。

| Tone | `--tc` |
| --- | --- |
| `neutral` | `var(--t1)` |
| `accent` | `var(--accent)` |
| `info` | `var(--sf-info)` |
| `success` | `var(--ok)` |
| `warning` | `var(--warn)` |
| `error` | `var(--bad)` |
| `pending` | `var(--live)` |
| `muted` | `var(--t3)` |
| `user` | `var(--sf-user)`（Tern 的 `--ink-pen`） |

任何其他 `tone` 值都会被丢弃（不设 `data-tone`）。没有 tone 时，节点从父节点继承 `--tc`，region
把它设为 `--t1`；没有 tone 的 `card` 会把它重置为 `--t1` 而不是继承。各 kind 以
`rgb(from var(--tc) r g b/10%)` 的形式用它着色；带 tone 的 `card` 用该 tone 的 `--H-tint` 角色填充。
这些色相角色和 `--sf-info` 见 [CSS 变量](/notes/tern/styles/variables/)。

## Span token class

span 的 `s` 是一个空格分隔的 token 列表。每个已知的语义 token 都会在该 span 上变成 class
`.sf-t-<token>`。未知 token 被丢弃。

| Token | Class | 效果 |
| --- | --- | --- |
| `muted` | `.sf-t-muted` | `color: var(--sf-c-muted)` |
| `dim` | `.sf-t-dim` | `color: var(--sf-c-dim)` |
| `strong` | `.sf-t-strong` | 加粗 |
| `em` | `.sf-t-em` | 斜体 |
| `accent` | `.sf-t-accent` | `color: var(--sf-c-accent)` |
| `success` | `.sf-t-success` | `color: var(--sf-c-success)` |
| `warning` | `.sf-t-warning` | `color: var(--sf-c-warning)` |
| `error` | `.sf-t-error` | `color: var(--sf-c-error)` |
| `info` | `.sf-t-info` | `color: var(--sf-c-info)` |
| `code` | `.sf-t-code` | `color: var(--sf-c-code)`（即文本色），放在带发丝环的底色芯片上 |
| `mono` | `.sf-t-mono` | 用文本字体的等宽数字 |
| `path` | `.sf-t-path` | `color: var(--sf-c-path)`；其中的 `.dir` 部分为 muted |
| `key` | `.sf-t-key` | `color: var(--sf-c-key)`，键帽外观 |
| `link` | `.sf-t-link` | `color: var(--sf-c-link)` |
| `num` | `.sf-t-num` | `color: var(--sf-c-num)`，等宽数字 |
| `ins` | `.sf-t-ins` | `color: var(--sf-c-ins)` |
| `del` | `.sf-t-del` | `color: var(--sf-c-del)`，带删除线 |
| `mark` | `.sf-t-mark` | 高亮，如同搜索匹配 |
| `typo` | `.sf-t-typo` | 标记为拼写错误 |
| `icon` | `.sf-t-icon` | 图标字形，`aria-hidden`。当下一段文本不以空格开头时加上 `.gap`，并在其后设置一个 margin |
| `hide` | `.sf-t-hide` | 隐藏 |

omp 的主题 token（`toolTitle`、`statusLineModel`、`syntaxString` 等）在 `s` 中同样可用：每个都映射到
最近语义 token 的 class。完整映射见[文本](/notes/tern/elements/text/)，那里也涵盖 span。

## Chat 皮肤

Tern 的 Chat 样式设置（Reader，默认；Spine；Console）会给窗格内每个内联和屏幕表面的 region 加上
`.sf-chat-reader`、`.sf-chat-spine` 或 `.sf-chat-console`，插件 block 也不例外。流式输出和 lens
block 不带任何皮肤。`omp-chat-*.css` 样式表绘制各皮肤。它们的大多数规则瞄准 omp 的 role
（`[data-role^='omp.']`）；少数会塑造 `main` 本身：

| 皮肤 | 对内联表面的 `main`（omp 的 transcript）做什么 |
| --- | --- |
| Reader | 把 `main` 的子节点居中排布在 880px 的版心上，间隔 20px，带 `24px 16px 20px` 内边距；composer 位于版心内侧 144px（Chat width Wide：1000px；Full width：窗格的宽度，region 上有 `.sf-width-wide` / `.sf-width-full`）。 |
| Spine | 单列，至多 920px 宽（Chat width Wide：1240px；Full width：窗格的宽度，region 上有 `.sf-width-wide` / `.sf-width-full`），居中，由 `main::before` 绘制一条轨线。 |
| Console | 单列，至多 1040px 宽，居中，带 3 格的左侧留白，子节点间隔 0.75 行。 |

插件 block 是**屏幕**表面：它的 region 挂载在窗格的 cover（`.tv-cover`）里，而每种皮肤都会在那里
关掉它的版心，所以 `main` 会横跨窗格全宽，没有轨线或留白。仍然能到达它的是：

| 皮肤 | 什么会到达插件 block 的 `main` |
| --- | --- |
| Reader、Spine | `padding: 6px 0` 和 `gap: var(--sf-block-gap)`，与无皮肤时相同 |
| Console | `main` 的子节点之间 0.75 行的 `gap`，等宽数字 |

这些 cover 规则深达四个 class 和属性
（`.tv-cover .sf-chat-reader.sf-main:not([data-surface='omp.rewind'])`），所以在 `padding` 和
`gap` 上 `.sf-main[data-surface='…']` 输给它们。设置你自己 `main` 的间距时用 `!important`：

```css
.sf-main[data-surface='plugin.todo.list'] {
	gap: 10px !important;
	padding: 8px 12px !important;
}
```

## 明暗模式

Tern 会在文档根元素上为当前主题设置 `data-theme='light'` 或 `data-theme='dark'`。跟随它有两种方式：

- 在任何颜色值中使用 `light-dark(<light>, <dark>)`，如同 Tern 自己的样式表
  （`box-shadow: 0 1px 2px light-dark(rgb(0 0 0/6%), rgb(0 0 0/40%))`）。
- 对不是颜色的东西，用 `[data-theme='dark'] <selector>`。

`@media (prefers-color-scheme: …)` 也会匹配当前主题。更好的做法是，用 Tern 的变量着色
（`--t1`…`--t4`、`--accent`、`--ok`、`--sf-c-*`、`--tc`），它们本来就随明暗切换。见
[CSS 变量](/notes/tern/styles/variables/)。

## 减少动效与隐藏的窗格

Tern 运行所有动效，并以两种方式响应 Reduce Motion：

- 设置开启时在 region 上加 `.sf-still`。Tern 的样式表会在其下停止加载动画、微光、脉动和
  effort 弧线。
- `@media (prefers-reduced-motion: reduce)`，Tern 支持它。

`.sf-paused`（隐藏的窗格）和 `.sf-covered`（窗格上的浮层）会暂停动画而不重置它们。如果你添加自己的
无限动画，请在 `.sf-still` 下停止它、在 `.sf-paused` 下暂停它。过渡和一次性动画无需你做任何事：
在 Reduce Motion 下，引擎会保持移动中的画面并缩短淡入淡出
（[过渡与动画](/notes/tern/styles/css/#transitions-and-animations)）。

用普通缓动编写无限动画；Tern 会为它们定步。运动（transform、位置、尺寸、背景位置）按显示器的刷新率
运行。只在原地重绘的无限动画（透明度、颜色、阴影、滤镜）在外接电源时也一样，而在机器使用电池或低电量
模式时，Tern 按它 50 ms 的节拍对它采样（连同自己的指示器），其余时间休眠。把 `steps()` 留给本来就
要跳跃的东西，比如闪烁：

```css
.sf-main[data-surface='plugin.build.status'] [data-role='build.live'] {
	animation: build-pulse 1.2s ease-in-out infinite;
}
.sf-still [data-role='build.live'] {
	animation: none;
}
.sf-paused [data-role='build.live'] {
	animation-play-state: paused;
}
@keyframes build-pulse {
	from { opacity: 1; }
	50% { opacity: 0.5; }
	to { opacity: 1; }
}
```

## Lens block

lens 视图位于命令 block 内：

```html
<div class="sf sf-block failed" data-id="…"
	data-role="lens.plugin.disk.du" data-state="done" data-view="native">
	<div class="sf-block-bar">
		<span class="sf-block-lens"><span class="sf-block-ic"></span><span class="lbl">du</span></span>
		<div class="sf-block-seg"><button class="sf-block-opt on">Native</button><button class="sf-block-opt">Raw</button></div>
		<button class="sf-block-copy">Copy</button>
	</div>
	<div class="sf-block-body"><!-- your lens view's node --></div>
	<div class="sf-block-foot"><span class="sf-badge" data-tone="error">exit 1</span><span class="sf-block-took">2.3s</span></div>
</div>
```

工具栏在悬停或键盘聚焦时显示。foot 只在退出码非零或运行超过一秒时显示。

| 目标 | 选择器 |
| --- | --- |
| 你的 lens 的 block | `.sf-block[data-role='lens.plugin.<plugin>.<lens>']` |
| 命令运行中 | `[data-state='running']` |
| 结束之后 | `[data-state='done']` |
| 退出码非零之后 | `.failed` |
| 显示你的视图，或原始输出 | `[data-view='native']`、`[data-view='raw']` |
| 左边缘 | `::before` |
| 工具栏、主体、foot | `.sf-block-bar`、`.sf-block-body`、`.sf-block-foot`（内部部件，可能变化） |

## 最佳实践

- **先找属性，再写样式表。** 按钮、可选中表格、面板头部、分段标签页、统计井和 sans 字形，都是
  本就长得像 Tern 的 kind 和属性；[设计视图](/notes/tern/guides/design/)把每类工作映射到其中之一。
  为属性覆盖不到的东西写 CSS，并且永远不要自己设置 `cursor`。
- **给你的节点用插件 id 之下的 role**（`role = "todo.row"`），并按 `[data-role]` 设置样式。role 名是
  你自己的，不会与 Tern 的或其他插件的冲突。
- **每条规则都限定范围。** 你的样式表是全局的。让选择器以
  `.sf-main[data-surface='plugin.<p>.<b>']`、某个 lens block 的 `data-role`，或你的某个 role 开头。
  裸写的 `.sf-card { … }` 会改写每个窗格里的每张卡片，包括 omp 的。
- **用变量着色**：`--tc`、`--t1`…`--t4`、`--accent`、`--accent-fill`（accent 上放白字时用）、
  `--ok`、`--warn`、`--bad`、`--sf-c-<token>`。它们跟随明暗模式和用户的主题。
- **当 `tone` 和 span token 能表达你的意思时，优先用它们而不是 CSS。** 它们承载着主题可以重新着色的
  语义。
- **避免内部 class。** `.sf-card-head`、`.sf-tbl-c`、`.sf-ck-item` 之类是 Tern 的内部结构，可能会变。
  不得不用时，把它锚定在某个稳定钩子上，并做好日后重访的准备。
- **不要跟布局属性较劲。** `grow`、`basis`、`min` 和 `max` 是内联样式。把它们作为属性设置，而不是写
  进 CSS。
- **尺寸用 px。** 视图按 UI 字号 / 13 缩放每个 region，所以纯 px 会跟随界面；
  `var(--sf-fs)` 跟随终端字号。

## 配方

### 改写一个 block 的卡片

```lua
local ui = tern.ui

local card = ui.node("card", { head = "Today", role = "todo.day" }, {
	ui.node("text", { spans = { "3 open" } }),
})
```

```css
.sf-main[data-surface='plugin.todo.list'] .sf-card[data-role='todo.day'] {
	border-radius: 10px;
	background: rgb(from var(--tc) r g b/6%);
	box-shadow: inset 0 0 0 1px var(--l2);
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-index-card.light.png" srcset="../figures/styles-index-card.light.png 2x" alt="并排的两张卡片：左侧是 Tern 的默认卡片，右侧是 todo.day 卡片，圆角更大、带一层淡淡的填充和一圈发丝描边">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-index-card.dark.png" srcset="../figures/styles-index-card.dark.png 2x" alt="并排的两张卡片：左侧是 Tern 的默认卡片，右侧是 todo.day 卡片，圆角更大、带一层淡淡的填充和一圈发丝描边">
<figcaption>左侧是没有 role 的卡片；右侧是 <code>todo.day</code> 卡片。</figcaption>
</figure>

### 紧凑的表格

```css
.sf-block[data-role='lens.plugin.disk.du'] .sf-table {
	font-variant-numeric: tabular-nums;
}
/* .sf-tbl-h and .sf-tbl-c are inner parts: anchored to the lens, may change */
.sf-block[data-role='lens.plugin.disk.du'] .sf-tbl-h {
	height: 20px;
	line-height: 20px;
}
.sf-block[data-role='lens.plugin.disk.du'] .sf-tbl-c {
	padding-top: 0;
	padding-bottom: 0;
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-index-table.light.png" srcset="../figures/styles-index-table.light.png 2x" alt="两个带同一表格的 lens block：左侧是默认行，disk.du block 中是更紧凑的表头和行">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-index-table.dark.png" srcset="../figures/styles-index-table.dark.png 2x" alt="两个带同一表格的 lens block：左侧是默认行，disk.du block 中是更紧凑的表头和行">
<figcaption>左侧是另一个 lens 的表格；右侧是 <code>disk.du</code> lens 的。</figcaption>
</figure>

### 在你的视图里改一种色调的颜色

`--tc` 由同一元素上的 `[data-tone]` 设置，所以在那里改写它，作用在你自己的节点上：

```css
.sf-main[data-surface='plugin.ci.runs'] [data-role^='ci.'][data-tone='pending'] {
	--tc: light-dark(#0f8a8a, #3fd0c9);
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-index-tone.light.png" srcset="../figures/styles-index-tone.light.png 2x" alt="左侧是 Tern 紫色的 pending 徽章和进度条，右侧是同一对元素的青色版本">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-index-tone.dark.png" srcset="../figures/styles-index-tone.dark.png 2x" alt="左侧是 Tern 紫色的 pending 徽章和进度条，右侧是同一对元素的青色版本">
<figcaption>左侧是没有 <code>ci.</code> role 的 <code>pending</code> 节点；右侧是有的。</figcaption>
</figure>

### 自定义徽章外观

```lua
local ui = tern.ui

local badge = ui.node("badge", { text = "beta", tone = "accent", role = "todo.flag" })
```

```css
.sf-badge[data-role='todo.flag'] {
	height: 16px;
	padding: 0 5px;
	border-radius: 4px;
	font-family: var(--mono);
	text-transform: uppercase;
	color: white;
	background: var(--accent-fill);
	box-shadow: none;
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-index-badge.light.png" srcset="../figures/styles-index-badge.light.png 2x" alt="一个读作 beta 的 accent 徽章，以及 todo.flag 徽章：一个方形的实心蓝色标签，白色大写字母 BETA">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-index-badge.dark.png" srcset="../figures/styles-index-badge.dark.png 2x" alt="一个读作 beta 的 accent 徽章，以及 todo.flag 徽章：一个方形的实心蓝色标签，白色大写字母 BETA">
<figcaption>左侧是 <code>ui.badge("beta", "accent")</code>；右侧是 <code>todo.flag</code> 徽章。</figcaption>
</figure>

### 调暗已完成的 checklist 项

`checklist` 的项行带有 `.st-<status>`（`pending`、`active`、`done`、
`dropped`、`blocked`）；见 [Agent、Chat 与任务类 kind](/notes/tern/elements/work/#checklist)。

```css
.sf-checklist[data-role='todo.steps'] .sf-ck-item.st-done {
	opacity: 0.5;
}
```

对你自己的行（`list`/`item`），自己标记：设置 `mark = "done"`，然后瞄准 `[data-mark='done']`，它是
稳定的。

```css
.sf-main[data-surface='plugin.todo.list'] .sf-item[data-mark='done'] .sf-t-del {
	opacity: 0.6;
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-index-done.light.png" srcset="../figures/styles-index-done.light.png 2x" alt="两个 checklist 和两个带删除线的列表项：右侧，todo.steps checklist 的 done 项和被标记的项都变淡了">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-index-done.dark.png" srcset="../figures/styles-index-done.dark.png 2x" alt="两个 checklist 和两个带删除线的列表项：右侧，todo.steps checklist 的 done 项和被标记的项都变淡了">
<figcaption>左侧是 Tern 的默认；右侧是 <code>todo.steps</code> checklist 和一个 <code>mark = "done"</code> 的项。</figcaption>
</figure>

### 按状态给 lens block 设置样式

```css
.sf-block[data-role='lens.plugin.build.make'][data-state='running']::before {
	background: var(--accent);
}
.sf-block[data-role='lens.plugin.build.make'].failed .sf-block-body {
	background: var(--bad-tint);
	border-radius: 6px;
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-index-lens.light.png" srcset="../figures/styles-index-lens.light.png 2x" alt="两个 make block：一个运行中的块带有 accent 左边缘，一个失败的块，其输出铺在淡红色底上，下方是一个 exit 2 徽章">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-index-lens.dark.png" srcset="../figures/styles-index-lens.dark.png 2x" alt="两个 make block：一个运行中的块带有 accent 左边缘，一个失败的块，其输出铺在淡红色底上，下方是一个 exit 2 徽章">
<figcaption>一个运行中的 block，然后是 4.2 秒后以退出码 2 结束的那个。</figcaption>
</figure>

### 在运行时切换一张样式表

`item` 行至少有一行加 6px 高（`min-height`），没有竖直内边距；compact 样式表去掉了多出的 6px。

```lua
local compact = false

tern.command({
	id = "compact",
	title = "Toggle compact rows",
	run = function(_cx)
		compact = not compact
		tern.css("density", if compact
			then ".sf-main[data-surface='plugin.todo.list'] .sf-item { min-height: var(--sf-lh); }"
			else "")
	end,
})
```

## 调试样式

带 control 端点运行一个窗口，然后向它查询
（[调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)）：

```sh
tern --control /tmp/tern-ctl.sock ~/src/my-plugin &
tern ctl --control /tmp/tern-ctl.sock css
tern ctl --control /tmp/tern-ctl.sock tree "[data-surface='plugin.todo.list'] [data-role='todo.day']"
```

- `css` 按级联顺序列出已安装的样式表。查找 `plugin:local:<id>:styles` 和你的 `tern.css` 名字，
  并检查你的样式表排在表面样式表之后。
- `tree SEL` 显示某个选择器匹配到的可见元素，连同它们的 class 和属性。无匹配说明选择器写错了
  （常见的是把该写 `data-surface` 的地方写成了 `data-role`）。
- 解析错误记录在日志里，形如 `plugin style sheet has errors`，附带样式表的名字
  （[日志文件](/notes/tern/guides/debugging/#log-files)）。

当规则匹配到却输了时，与 Tern 对同一元素的规则（该元素页面上列出的选择器）比较优先级，
然后给你的选择器加一个稳定钩子。
