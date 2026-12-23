---
title: "文本与代码"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/text"
published: true
---

这些 kind 把文字放上屏幕：带样式的 span、Markdown、高亮代码、运行中的 shell 命令、diff、原始终端输出和公式。`text` 用于标签和需要逐个 span 定样式的短行，`md` 用于人用 Markdown 写出的任何内容，`code` 用于文件或代码片段，`shell` 用于带执行轨迹的命令，`diff` 用于一次改动，`ansi` 用于程序输出（按终端呈现它的样子），`math` 用于单个 TeX 公式。

| kind | 构造器 | 绘制内容 |
| --- | --- | --- |
| [`text`](#text) | `tern.ui.text(spans)` | 可换行、限行或截断的带样式 span |
| [`md`](#md) | `tern.ui.md(text)` | omp 方言的 Markdown：提示块（callout）、折叠、标签页、分栏、表格、任务列表、数学公式、mermaid |
| [`doc`](#doc) | `tern.ui.node("doc", …)` | 用户阅读、就地编辑并加评论的 Markdown 文档 |
| [`code`](#code) | `tern.ui.code(text, lang?, start?)` | 带可选行号和标记的高亮代码块 |
| [`shell`](#shell) | `tern.ui.node("shell", …)` | 带实时执行轨迹的 shell 命令：语句重排后显示，每条语句都带有状态、退出码和耗时 |
| [`diff`](#diff) | `tern.ui.diff(text, path?)` | 统一视图或并排视图的 diff，带单词级强调 |
| [`ansi`](#ansi) | `tern.ui.ansi(text)` | 迷你终端中的程序输出（SGR 颜色、OSC 8 链接） |
| [`rows`](#rows) | `tern.ui.node("rows", …)` | 固定宽度的预渲染终端行（迁移后备） |
| [`math`](#math) | `tern.ui.node("math", …)` | 一个排版好的 TeX 公式，行内或块级 |

它们都不绘制子节点：你给它们的子节点会被忽略。每个节点元素都是 `<div class="sf sf-<kind>" data-id="…">`，[通用属性](/notes/tern/elements/)（`key`、`tone`、`role`、`title`、`min`/`max`、`actions` 等）对每一种都生效。这些 kind 中的文本以终端的等宽字体、按 `--sf-fs`/`--sf-lh` 排布，并且可选中。

供你的样式表使用的稳定钩子：`.sf-<kind>`、`[data-id]`、`[data-role]`、`[data-tone]`、`[data-mark]`、`[data-href]`、`.sf-t-<token>` 这组 span 类、`.sf-link`、`.sf-fx-*`、`.tk-*`，以及区域的 `[data-surface]`。下面其他所有类都是 Tern 的内部结构：列出它们是为了让你能给它们定制样式，但它们属于内部实现，版本之间可能变化。作用域与级联参见[视图样式](/notes/tern/styles/)，`--sf-c-*`、`--t1`…`--t4`、`--bg-4` 等变量参见 [CSS 变量](/notes/tern/styles/variables/)，样式表可用的 CSS 参见[支持的 CSS](/notes/tern/styles/css/)。

## 文本 kind 与文本操作

`text`、`md`、`doc`、`code`、`ansi` 和 `math` 是*文本 kind*：它们的主要文本就是 `text` 属性，协议的 `text` 与 `splice` 操作作用于它（`editor`、`input`、`shimmer` 和 `el` 也是如此；参见[输入](/notes/tern/elements/input/)、[动效](/notes/tern/elements/motion/)与 [`el`](/notes/tern/elements/el/)）。`shell`、`diff` 和 `rows` 不是文本 kind。

| 操作 | 效果 |
| --- | --- |
| `text append <s>` | 把 `s` 追加到 `text` 字符串（当 `text` 缺失或不是字符串时则直接设置它） |
| `text replace <s>` | 把 `text` 设为 `s` |
| `splice <at> <del> <s>` | 用 `s` 替换 `text` 中偏移 `at` 起的 `del` 个 UTF-16 单元；范围越出文本或拆开代理对是错误 |

插件从不发送操作。你返回的是完整视图；当某个文本 kind 的 `text` 属性自上次视图以来以新增后缀的方式变长时，Tern 会以追加（append）的形式把它发给渲染器（参见 [UI 构造器](/notes/tern/reference/ui/#text-and-code)）。渲染器让追加保持廉价：`md` 只从最近变化的顶层块起重新解析，`code` 保留未变行的着色，`ansi` 只把新的尾部交给它的终端。流式写入只对 `text` 属性生效：带 `spans` 的 `text` 节点绘制它的 span，并忽略 `text`。

## `text`

绘制一串带样式的 span。文本默认按词换行；也可以在任意字符处换行、保持单行、限制到若干行，或在末尾、开头或中间被截断。换行由 CSS 完成。限行和截断由 Tern 在布局之后根据元素宽度计算：截断以 `…` 结尾，被截断的节点会把全文作为它的工具提示（`title`），除非你自己设置了 `title`。宽度变化时，Tern 重新显示完整的 span、重新测量，然后再次截断。span 可以标注其出处（[引用](#citations)）。

**构造它：** `tern.ui.text(spans)`（参见 [UI 构造器](/notes/tern/reference/ui/#nodes-and-spans)），它会生成 `{k = "text", p = {spans = …}}`。用 `tern.ui.span`、`tern.ui.link` 和 `tern.ui.path` 构建 span。也可以 `tern.ui.node("text", { text = "One style", wrap = "none" })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `spans` | `Spans`（span 表和字符串组成的列表） | 无 | 带样式的文本段。当 `spans` 是列表时它优先于 `text` |
| `text` | string | `""` | 纯文本，即一个无样式的 span。仅在 `spans` 不是列表时使用 |
| `wrap` | `"word"` \| `"char"` \| `"none"` | `"word"` | `word` 在词间断行（超过一行的词按字符断开）；`char` 在任意处断行；`none` 让每个以 `\n` 分隔的行保持单行。未知值按 `word` 处理 |
| `truncate` | `"end"` \| `"start"` \| `"middle"` | `"end"` | 溢出的文本从哪里截断：`end` 保留开头（`abcd…`），`start` 保留结尾（`…wxyz`），`middle` 两头都保留（`ab…yz`）。未知值按 `end` 处理。没有 `wrap` 或 `lines` 的 `truncate` 让文本保持单行 |
| `lines` | integer | 无 | 限制到这么多可视行，最后一行以 `…` 结尾。`0` 表示不限制。`1` 保留一行 |
| `measure` | `"prose"` | 无 | `prose` 把行长限制在 80 格，便于阅读段落；否则文本填满其宽度 |
| `spend` | `{ paid, subscription }` | 无 | 这条费用文本计的是什么账：付费金额与订阅用量。手机上会用它换算成一个总额来替代文本（显示付费金额，当混入订阅用量时加星号） |
| `cite` | `"chip"` \| `"pill"` \| `"note"` | `"chip"` | 被引用 span 的外观（见[引用](#citations)）。未知值按 `chip` 处理 |
| `sources` | boolean | `note` 时为 `true`，否则 `false` | 在文本下方绘制编号出处列表。当文本被限幅时（`truncate`、`lines`、`wrap = "none"`）不绘制 |

限幅生效时：

- 单行（`wrap = "none"`、`lines = 1`，或单独使用 `truncate`）：只有当文本真正溢出时 Tern 才会截断，并按 `truncate` 截。
- 换行时的 `lines = N`：Tern 按 `wrap` 的断行方式逐行数格数（字体是等宽的），保留能放进 N 行的内容，去掉行尾空格，并以 `…` 结尾（在最后一行内部：完整占满的最后一行会为省略号让出它的最后一个字符）。`truncate` 在此不适用：限行总是在末尾截断。
- `truncate = "middle"` 且开头是一个 `path` 样式的 span 时，先整段丢弃该 span 的前导目录（`Edited …/src/routes/users.ts`），如果这样还不够，再截整个文本的中间。
- 落在某个 span 内部的截断会保留该 span 的样式，省略号也不例外。

```lua
local s = "Indexing the workspace for symbols and references"
ui.node("text", { truncate = "end", spans = { ui.span("end    ", "dim"), s } })
ui.node("text", { truncate = "start", spans = { ui.span("start  ", "dim"), s } })
ui.node("text", { truncate = "middle", spans = { ui.span("middle ", "dim"), s } })
ui.node("text", { truncate = "middle", spans = {
	ui.span("path   ", "dim"), ui.span("Edited ", "muted"),
	ui.span("app/server/src/routes/users.ts", "path"), ui.span(" +12", "ins num"),
} })
ui.node("text", { lines = 2, spans = { ui.span("lines=2 ", "dim"),
	s .. ", then warming the type cache for every open file." } })
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-fit.light.png" srcset="../figures/elements-text-fit.light.png 2x" alt="同一句话在末尾、开头和中间被截断；一行路径被缩成 …/routes/users.ts；以及被限制到两行、以省略号结尾的段落">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-fit.dark.png" srcset="../figures/elements-text-fit.dark.png 2x" alt="同一句话在末尾、开头和中间被截断；一行路径被缩成 …/routes/users.ts；以及被限制到两行、以省略号结尾的段落">
<figcaption>288px 下的五个节点：<code>start</code> 连标签也会截掉，因为整个文本都被截断；路径行在任何其他操作之前先丢弃目录。</figcaption>
</figure>

### Span

span 是一个表；span 列表里的普通字符串就是一个无样式的 span。

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `t` | string | 文本。空的 `t` 不绘制任何内容 |
| `s` | string | 空格分隔的样式令牌（见下）。缺失或 `""` 为普通样式。未知令牌不产生任何类（但程序令牌除外，见下文） |
| `href` | string | 使 span 成为链接（见下） |
| `title` | string | span 的工具提示。链接自带的标题（其地址）优先于它 |
| `fx` | `"shimmer"` \| `"pulse"` \| `"none"` | 一种效果。`shimmer` 让一道高光扫过字符；`pulse` 让 span 渐显渐隐。其他值一律视为 none |
| `cite` | 来源表，或它们组成的列表 | 这段文本引用的出处（见[引用](#citations)）；记号跟随这段文字。带空 `t` 的被引用 span 单独绘制记号 |

`tern.ui.span(t, s)` 和 `tern.ui.link(t, href, s)` 构造 `t`、`s` 和 `href`；`fx` 需要你自己在返回的表上设置。span 被 `text` 以及所有接受 span 属性的 kind 使用（`card` 与 `section` 的标题行、`kv`、`table` 单元格、`badge` 等），所以这里的一切在那些地方同样适用。

### Span 样式令牌

每个语义令牌在 span 上绘出类 `.sf-t-<token>`：

| 令牌 | 绘制内容 |
| --- | --- |
| `muted` | 安静的文本：`--sf-c-muted` |
| `dim` | 更暗的文本：`--sf-c-dim` |
| `strong` | 主文本色（`--t1`）、字重 600 |
| `em` | 斜体 |
| `accent` | `--sf-c-accent` |
| `success` | `--sf-c-success` |
| `warning` | `--sf-c-warning` |
| `error` | `--sf-c-error` |
| `info` | `--sf-c-info` |
| `pending` | `pending` 色调的颜色（`--live`），用于在等待某人的词，或放在 pending 圆点、徽章旁边 |
| `title` | 页面标题行中的标题：550 字重、15px/1.3 的 sans（Geist），字距收紧 `-0.014em`，颜色 `--t1` |
| `code` | 行内代码徽章：`--fill-2` 底上的 `--sf-c-code`，一圈发丝级描边，圆角 |
| `mono` | 标识符（id、哈希、版本、大小、时间）：在文本字体中用等宽数字（`font-variant-numeric: tabular-nums`） |
| `path` | 文件路径：`--sf-c-path`。含 `/` 的 span 会拆分为 `span.dir`（到最后一个 `/` 为止的目录，用 `--sf-c-muted`）和文件名。`truncate = "middle"` 会按目录将其缩短 |
| `key` | 键帽：带内边距，底色 `--l1`，颜色 `--sf-c-key`。无空格的键 id（`ctrl+r`、`shift+enter`、`f5`）绘制为该平台对应的键帽（`⌃R`），id 作为工具提示 |
| `link` | 链接色（`--sf-c-link`）但并不因此成为链接；真正的链接用 `href` |
| `num` | 代码中的数字：用 `--sf-c-num`（代码数字色）的等宽数字。`kv` 值和文本中的数字用 `mono` |
| `ins` | 插入的文本：`--sf-c-ins` |
| `del` | 删除的文本：`--sf-c-del`，加删除线 |
| `mark` | 高亮（搜索命中、选中的行）：带色调的背景，`--accent-tint-strong` |
| `typo` | 拼错的词：`--bad` 色的点状下划线，与 Tern 文本输入框标注拼写错误的方式一致 |
| `icon` | 图标尺寸下的 Nerd Font 字形（宽 1.2em，Nerd 补丁版等宽字体，`aria-hidden`）。当下一个非空 span 不以空白开头时，它还会得到 `.gap-after`（一个小的右外边距）；当前面的文本不以空白结尾时，`.gap-before`（一个小的左外边距） |
| `hide` | 不绘制（`display: none`），仍在文本中 |

在以 [`font: "sans"`](/notes/tern/protocol/surfaces/#open-and-close) 打开的 surface 的区域里，`code` span（以及 Markdown 行内代码）以终端的等宽字体、12.5px 绘制：在 sans 文本中间，代码仍然是等宽的。`mono`、`num`、`path` 和 `key` span 保持 sans 字体（`mono` 和 `num` 用等宽数字）。`title` span 无论在哪个区域都用 sans 字体。

令牌可以组合：`"strong error"`、`"muted path"`。即使两个令牌映射到同一个值，一个令牌也只出现一次。文本含空格、或不是以 `+` 连接的 id 的 `key` span（`Esc to cancel`）原样绘制其文本。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-tokens.light.png" srcset="../figures/elements-text-tokens.light.png 2x" alt="五行文本节点，每个词按它所指名的 span 令牌定样式：muted、dim、strong、em、accent、link、success、warning、error、info、ins、del、num、mono、code、一个 ctrl+r 键帽、一条目录为暗色的路径、mark、typo、一个图标，以及 strong error">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-tokens.dark.png" srcset="../figures/elements-text-tokens.dark.png 2x" alt="五行文本节点，每个词按它所指名的 span 令牌定样式：muted、dim、strong、em、accent、link、success、warning、error、info、ins、del、num、mono、code、一个 ctrl+r 键帽、一条目录为暗色的路径、mark、typo、一个图标，以及 strong error">
<figcaption>每个词都是一个 span，用它所指名的令牌定样式：<code>{t = "ctrl+r", s = "key"}</code>、<code>{t = "src/routes/users.ts", s = "path"}</code>，以及一个带 <code>s = "icon"</code> 的文件夹字形。</figcaption>
</figure>

**任何文本中的图标。** 未带 `icon` 的 span 里出现的私用区码点（U+E000–U+F8FF，第 15、16 平面：Nerd Font 图标）会被拆分成自己的 span，沿用原 span 的样式并加上 `icon`。`md` 正文和编辑器中同样如此，因此 Nerd 字形绝不会与它后面的文本重叠。

### 程序（主题）令牌

omp 主题令牌名也可以用作 span 令牌。每个都按主题为它指定的颜色（`--omp-<token>`，见[主题令牌颜色](/notes/tern/styles/variables/#theme-token-colors)）绘制，否则按它映射到的语义令牌的颜色绘制。omp 的 `accent`、`dim`、`muted`、`error`、`success` 和 `warning` 本身就是语义令牌。

| 令牌 | 映射到 |
| --- | --- |
| `text`, `customMessageText`, `syntaxVariable`, `toolOutput`, `userMessageText` | 普通（无类） |
| `borderAccent`, `customMessageLabel`, `mdListBullet`, `statusLineModel`, `syntaxFunction`, `thinkingMedium` | `accent` |
| `borderMuted`, `statusLineSep`, `thinkingOff` | `dim` |
| `border`, `mdCodeBlockBorder`, `mdHr`, `mdLinkUrl`, `mdQuote`, `mdQuoteBorder`, `statusLineOutput`, `statusLineSpend`, `statusLineUntracked`, `syntaxComment`, `syntaxOperator`, `syntaxPunctuation`, `thinkingText`, `thinkingMinimal`, `toolDiffContext` | `muted` |
| `thinkingXhigh`, `thinkingMax`, `toolDiffRemoved` | `error` |
| `statusLineCost`, `statusLineGitClean`, `statusLineStaged`, `syntaxString` | `success` |
| `bashMode`, `statusLineDirty`, `statusLineGitDirty`, `thinkingHigh` | `warning` |
| `pythonMode`, `statusLineContext`, `statusLineSubagents`, `syntaxKeyword`, `syntaxType`, `thinkingLow` | `info` |
| `mdCode` | `code` |
| `mdCodeBlock` | `code` |
| `mdHeading`, `toolTitle` | `strong` |
| `mdLink`, `mdExtensionLink` | `link` |
| `statusLinePath` | `path` |
| `syntaxNumber` | `num` |
| `toolDiffAdded` | `ins` |
| `customMessageBg`, `selectedBg`, `statusLineBg`, `toolErrorBg`, `toolPendingBg`, `toolSuccessBg`, `userMessageBg` | 无：填充从不给文本着色 |

Tern 不认识的令牌（`s = "myTone"`）得不到类，也没有颜色。span 中没有裸颜色。

### 链接

带 `href` 的 span 绘制为 `span.sf-link[data-href]`（链接色、指针光标、悬停时下划线），工具提示为 `<href>  ⌘-click to open`（Windows 和 Linux 上是 `Ctrl-click`）。⌘-click（Ctrl-click）打开它。当 Tern 的"Open links with"设置设为普通点击时，普通点击也能打开它，除非按住 ⇧，或这次点击结束了一次文本选择。

| `href` | 打开方式 |
| --- | --- |
| 带协议的 URL（`https://…`、`mailto:…`） | 经由窗口的链接处理，优先走 `tern.route.link`（见[路由](/notes/tern/guides/routing/)） |
| `file://…` | 通过 Tern 的系统集成，在文件块中打开该文件 |
| 无协议：一个路径（`./README.md`、`docs/a.md:12`、`../b.md#L3`、`src/a.rs:10-20`、`src/a.rs#L10-L20`、`~/x`、`C:\x`） | 先做 `%XX` 解码；相对路径针对面板的工作目录解析（在带 `cwd` 的 `md` 节点内，则针对该文件夹），解析发生在面板所在的 host 上；它像 `file://` 链接一样在文件块中打开，定位到该行（范围则定位到首行）。这台机器上不存在的路径会显示一个 toast，指明解析出的路径 |

`tern.ui.path(p, cwd)` 构造一个 `path` span，链接到绝对的 `file://` URL。

### 引用

span 可以标注它的文字来自哪里。给它一个 `cite`（一个出处，或出处组成的列表），Tern 就会在这段文字之后绘制一个记号：默认是一个小的编号徽章，或把出处域名放进药丸标签，或点状下划线加上上标数字，以及文本下方的编号出处列表。当代理的回答或摘要依赖网页、issue 或文档，而读者应当能在不离开面板的前提下核对它们时，就用它。

| 出处字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `href` | string | 必填 | 出处在哪里；点击时打开。没有它的出处会被忽略 |
| `title` | string | `""` | 出处的标题（悬停卡片、出处列表、无障碍名称） |
| `n` | integer ≥ 1 | 按出现顺序 | 显示的编号。没有编号的出处按首次出现的顺序依次取下一个空闲编号 |
| `site` | string | `href` 的主机名，去掉 `www.` | 药丸标签显示的名称 |
| `snippet` | string | 无 | 悬停卡片中显示的引文（最多两行） |

出处按各自 `href` 首次出现的顺序在每个 `text` 节点内编号（同一个 `href` 保留它的编号）；出处自带的 `n` 优先。节点的 `cite` 属性决定外观：

| `cite` | 外观 | 悬停卡片在 |
| --- | --- | --- |
| `chip`（默认） | 该段文字之后的小编号 accent 徽章，每个出处一个 | 每个徽章（其出处） |
| `pill` | 第一个出处的域名放在带彩色圆点的药丸里，更多时显示 `+N` | 药丸（全部出处） |
| `note` | 该段文字加点状下划线，后面跟上标数字；下方是出处列表 | 被引用的文字（全部出处） |

普通点击记号、被引用的文字（`note`）或出处行，会通过与[链接](#links)相同的处理打开 `href`，你的程序不会收到事件（⇧-click 和结束文本选择的点击不打开任何东西）。指针停在悬停卡片的宿主上会打开一张卡片，显示该出处的标题、URL 和摘要。复制文本（它的 `copy` 动作或一次选择）会在每段被引用文字之后保留 `[1]` 风格的记号。没有 `cite` 的 span 不受影响。

引用只响应指针：节点不获取焦点。想要键盘访问的程序可以自己列出出处（或打开 `sources`），用自己的按键打开它们。

```lua
tern.ui.node("text", {
	cite = "chip",
	spans = {
		{
			t = "The lockfile drifted from package.json",
			cite = {
				title = "pnpm install — frozen lockfile",
				href = "https://pnpm.io/cli/install",
				snippet = "CI fails when the lockfile needs an update.",
			},
		},
		" after the bump, and ",
		{ t = "CI refuses frozen installs", cite = {
			{ title = "Frozen lockfile errors", href = "https://github.com/pnpm/pnpm/issues/7019" },
			{ title = "pnpm install", href = "https://pnpm.io/cli/install" },
		} },
		".",
	},
})
```

TSX 中的同一内容，作为带出处列表的脚注：

```tsx
<text
   cite="note"
   spans={[
      { t: 'The lockfile drifted', cite: { title: 'pnpm install', href: 'https://pnpm.io/cli/install' } },
      ' after the bump.',
   ]}
/>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-citations.light.png" srcset="../figures/elements-text-citations.light.png 2x" alt="同一段落的三种样子：被引用文字后跟编号 accent 徽章、域名药丸（其一读作 +1），以及点状下划线加上标数字">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-citations.dark.png" srcset="../figures/elements-text-citations.dark.png 2x" alt="同一段落的三种样子：被引用文字后跟编号 accent 徽章、域名药丸（其一读作 +1），以及点状下划线加上标数字">
<figcaption>三种外观：<code>chip</code>、<code>pill</code> 和 <code>note</code>（此处未显示它的列表）。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-citations-sources.light.png" srcset="../figures/elements-text-citations-sources.light.png 2x" alt="一段带点状、编号引用的段落，以及一条发丝线之下的编号出处列表">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-citations-sources.dark.png" srcset="../figures/elements-text-citations-sources.dark.png 2x" alt="一段带点状、编号引用的段落，以及一条发丝线之下的编号出处列表">
<figcaption><code>cite = "note"</code> 在文本下方绘制编号出处。</figcaption>
</figure>

### 效果

`fx = "shimmer"` 让一道光带扫过 span，就像 [`shimmer`](/notes/tern/elements/motion/#shimmer) kind 那样（`--sh-lo`、`--sh-hi`、`--sh-mid` 设置三种颜色，默认为 `--t3`、`--t1`、`--t2`）。`fx = "pulse"` 添加 `.sf-fx-pulse`（不透明度在 1.6s 内从 1 → 0.45 → 1）。两者都带有 `.sf-fx-<fx>`，并在重绘之间保持文档时钟的相位。在减弱动效（`.sf-still`）以及面板隐藏时（`.sf-paused`），它们都会停止；静止的 shimmer 以其自身的颜色显示文本。

**子节点：** 无（会被忽略）。

**事件：** 自身没有；`actions` 与任何节点上一样有效。链接与引用的点击由 Tern 处理，不会到达你的 `event`。

**样式：**

```html
<div class="sf sf-text nowrap" data-id="…" title="full text when cut">
	plain text
	<span class="sf-t-muted">Edited </span>
	<span class="sf-t-path sf-link" data-href="file:///…" title="file:///…  ⌘-click to open">
		<span class="dir">app/src/routes/</span>users.ts
	</span>
	<span class="sf-t-icon gap-after" aria-hidden="true"></span>
	<span class="sf-t-key" title="ctrl+r">⌃R</span>
	<span class="sf-fx-shimmer">Working…</span>
</div>
<div class="sf sf-text cite-chip" data-id="…">
	<span class="sf-cite" data-href="https://pnpm.io/cli/install">
		<span class="run">The lockfile drifted</span>
		<span class="mk">
			<span class="cp">[1]</span>
			<span class="n" role="link" data-href="https://pnpm.io/cli/install" aria-label="Source 1: pnpm install">1</span>
			<span class="pill" role="link" data-href="…" aria-label="Source: pnpm.io"><span class="dot" data-c="…"></span><span class="site">pnpm.io</span></span>
		</span>
	</span>
	after the bump.
	<div class="sf-cite-list" role="list"><div class="src" data-href="…"><span class="n">1</span><span class="url">…</span><span class="ttl">…</span></div>…</div>
</div>
```

没有 `href` 也没有效果的无样式 span 是一个裸文本节点，而不是 `span`。

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-text` |
| 单行（`wrap = "none"` 或 `lines = 1`） | `.sf-text.nowrap` |
| 按字符换行 | `.sf-text.char` |
| 散文测量 | `.sf-text.prose` |
| 一个带样式的 span | `.sf-t-<token>` |
| 一个链接 span | `.sf-link`、`[data-href]`、`[data-href^="http"]` |
| 路径的目录及其位置（`:12`、`#L3`） | `.sf-t-path .dir`、`.sf-t-path .ln`（内部，可能变化） |
| 与其后文本相接的图标、与其前文本相接的图标 | `.sf-t-icon.gap-after`、`.sf-t-icon.gap-before` |
| 效果 | `.sf-fx-shimmer`、`.sf-fx-pulse` |
| 引用外观 | `.sf-text.cite-chip`、`.cite-pill`、`.cite-note` |
| 被引用 span：其文字、其记号 | `.sf-cite[data-href]`、`.sf-cite .run`、`.sf-cite .mk`（内部，可能变化） |
| 仅供复制的 `[1]` 文本（不可见） | `.sf-cite .cp`（内部，可能变化） |
| 编号徽章或上标 | `.sf-cite .n[data-href]`（内部，可能变化） |
| 域名药丸 | `.sf-cite .pill`、`.pill .dot[data-c]`、`.pill .site`、`.pill .more`（内部，可能变化） |
| 引用悬停卡片 | `.sf-hovercard.sf-cite-card`、`.src`、`.head`、`.dot`、`.ttl`、`.url`、`.snip`（内部，可能变化） |
| 出处列表 | `.sf-cite-list`、`.src[data-href]`、`.n`、`.url`、`.ttl`（内部，可能变化） |

变量：每个带颜色的令牌各有一个 `--sf-c-<token>`（`muted`、`dim`、`accent`、`success`、`warning`、`error`、`info`、`code`、`path`、`key`、`link`、`num`、`ins`、`del`），另有 `--accent-tint-strong`（`mark`）、`--bad`（`typo`）、`--sh-lo`/`--sh-mid`/`--sh-hi`。参见 [CSS 变量](/notes/tern/styles/variables/)。

```lua
local ui = tern.ui

local function header(run)
	local file = ui.path(run.file, run.cwd)
	local line = ui.text({
		ui.span("Edited ", "muted"),
		file,
		ui.span(" +" .. run.added, "ins num"),
		ui.span(" −" .. run.removed, "del num"),
	})
	local p = line.p or {}
	p.truncate = "middle" -- one line; drops directories of the path first
	line.p = p
	return line
end

local busy = ui.span("Indexing…", "muted")
busy.fx = "shimmer"
return ui.col({ header(state.run), ui.text({ busy }) })
```

## `md`

通过 kit 的 Markdown 视图绘制 omp 方言的 Markdown，以终端的等宽字体呈现。源文被拆分为顶层块，每块绘制为自己的 `div.md`；更新时只重新解析源文有变化的块（链接引用定义变化时则全部重解析）。长文档依然保持廉价：远离视口的块不做布局，保持它上次的高度（从未显示过之前是一个估计值），长代码围栏的行分组和长列表的条目（一旦停止流式传输）也同样处理。查找与复制仍然看得到完整的源文。

**diff 围栏。** 放得下时文件并排显示（每一半都容得下该文件最长的一行而不换行）；面板较窄，或文件只增行、只删行时则内联显示（并排会让一半留白）。仍在流入的围栏在闭合之前内联显示，因此迟到的长行不会让它翻转布局。每个文件的头部可以切换它自己的布局，而不影响"Edits"设置。

**图片。** `![alt](src)` 图片由 Tern 解析，而不是由程序解析：面板旁边的文件，或节点设置了 `cwd` 时其 `cwd` 下的文件（或绝对路径、`file://`、`~/`）、`data:` URI 或 `http(s)` 地址，会在 UI 线程之外读取并解码，就地按原始尺寸显示，绝不宽于所在栏（其他 host 上的文件通过那个 host 读取）。Tern 读不了的来源保留徽章 —— 一个图片图标和 alt 文本，以来源为标题。

HTML 的 `<img src="…" alt="…" title="…" width="…" height="…">` 标签也是图片，可以内联在正文中，或作为一个只含此类标签的块（一段它们）；属性不限大小写与顺序，带不带引号都行，实体会被解码。`width` 和 `height` 是 CSS 长度：数字或 `px`、`%`（宽度按栏，高度按窗口）、`vw`、`vh`、`ch` 或 `em`；其他一概忽略。只给一个时按那个尺寸，另一轴跟随图片比例；两者都给时是一个图片按比例放入其中的框；绝不宽于栏。在 README HTML（`<p align="center"><a href="…"><img …></a></p>`，见下文方言）里同样如此绘制；没有 `src` 的标签不绘制任何东西。以 GitHub 的 `#gh-dark-mode-only` 或 `#gh-light-mode-only` 结尾的来源只在那个外观下显示。查找与复制看到的是标签原样；以 HTML 复制时它是一个保留尺寸的 `img`。

**选择。** 文本像页面一样可选：用鼠标拖动，或在触屏上按住一个词再继续拖动，按词扩展选区。手指抬起时出现"复制"。手机竖屏时同样有效。只有代理聊天的对话记录会把那个按住操作留给自己弹出的菜单。

**构造它：** `tern.ui.md(text, opts?)`（`opts`：`cwd`、`run`、`icons`、`head`，见下文；参见 [UI 构造器](/notes/tern/reference/ui/#text-and-code)），或 `tern.ui.node("md", { text = src, stream = true })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | Markdown 源文 |
| `stream` | bool | `false` | 源文仍在到达：最后一个块是临时的（`.streaming`），它可能是一个未闭合的围栏或列表。它的最后一个元素以 86% 不透明度绘制，末尾的段落、标题或列表项以一个脉动的 accent 光标收尾。未闭合的 mermaid、math 或 TikZ 围栏在闭合或 `stream` 关闭之前显示为代码，因此写了一半的图示永远不会被布局。面板显示节点时到达的文本以稳定的节奏打字出现（`pace` 特性）：每秒 30 步，每步至少三个字符、不超过等待内容的八分之一，因此一次突发约一秒内赶上。链接的目标、公式和表格行整体出现。`stream` 关闭时、以及节点在恢复的屏幕上首次绘制时，它整体显示 |
| `marks` | `Spans` | 无 | 在正文中凡出现其字面文本之处，都以 span 替换之。每处取最早的匹配，平手时取最长者。omp 用它呈现发出的提示中的 chip、技能与提及。`href` 为 `agent://<id>` 或 `job://<id>` 的 mark 不是链接而是活动 chip，其 `status`（`failed`、`queued`、`running`、`done`、`stopped`）以字形和颜色呈现；点击会在 `md` 节点上发送 `action` `fleet.thread`，id 作为 `value`。带 `expansion`（一个折叠粘贴所代表的全文本）的 mark 是一个按钮：点击会在 Tern 的草稿编辑器中以只读方式打开那段文本 |
| `cwd` | string | 面板的 | 文本的文件夹：相对图片来源、路径链接（`[a](docs/a.md:12)`）和路径 span（`` `src/a.rs:10` ``）针对它解析，其文本保持原样，shell 代码块的 Run 也在其中运行。`~` 是 home，相对路径在面板文件夹之下。Run 会报告在那里不是文件夹的路径（`Couldn't start: no folder …`） |
| `run` | bool | `true` | `false`：shell 代码块不提供 Run（程序不信任的文本） |
| `icons` | bool | `false` | 代码块头部是图标（`.code-icon`）：Run 是播放（运行时变为停止），Copy 是复制、复制后变成对勾；它们的文字是工具提示和无障碍名称。卡片是 `.head-icons` |
| `head` | `hover` \| `always` | `hover` | `hover`：代码块头部在悬停或聚焦时显示（手机上总是显示，因为手机上没有悬停）；`always`：总是显示，在代码上方的流中。头部始终显示时卡片是 `.head-shown` |
| `links` | string[] | 无 | 程序自行处理的链接协议（如 `["cc-stretch"]`）：自 2–32 个字符中取前 4 个，绝不能是 `http`、`https`、`mailto` 或 `file`。指向这类协议的 Markdown 链接（`[grow this](cc-stretch:open/1)` 或 `<cc-stretch:open/1>`，而非 HTML `<a>` 标签）仍是链接，绘制为更柔和链接色的 `a[data-claimed]`，无工具提示；其他未知协议的链接则绘制为其文本。点击它从不打开它，其上下文菜单也不提供链接项：它会在 `md` 节点上发送 `action` `link`，链接目标作为 `value`，因此在远程窗口、浏览器和手机上行为一致。需要 `links` 特性（[握手](/notes/tern/protocol/handshake/)） |

### 方言

| 特性 | 语法 | 绘制 |
| --- | --- | --- |
| CommonMark | 标题、段落、强调、链接、图片、列表、引用、分隔线、代码 | 常见元素。原始 HTML 保持字面文本（块为 `div.md-html`），但 `<img>` 标签除外——它们是图片（见上文"图片"） |
| README HTML | `<p align="center">`、`<div align="center">` … `</div>` 包着 Markdown、`<a href><img></a>`、`<picture>`、`<h1>`–`<h6>`、`<details>`/`<summary>`、`<table>`、`<ul>`/`<ol>`、`<br>`、`<b>`、`<em>`、`<code>`、`<kbd>`、`<sub>`/`<sup>`；注释 | 按 GitHub 渲染 README 的方式绘制：HTML 块为 `div.md-markup`，内含常见元素；盒子 `div.md-div` 按 `.md-center` / `.md-right` / `.md-left` 对齐（对齐元素的孤立标签之间的块同样对齐）；details 为 `div.md-details`，带 `div.md-summary` 开关，除非有 `open` 否则闭合（`<details><summary>…</summary>` 块、Markdown、再 `</details>` 会折叠那段 Markdown，闭合时为 `.md-shut`）；内联标签配成链接、强调和代码；注释被隐藏。含其他任何标签的 HTML 保持字面文本（`div.md-html`、`span.md-ihtml`） |
| 标题锚点 | `[Setup](#setup-guide)` | 标题的 slug 与 GitHub 一致（`id` 为 `h-` + slug；链接指名时重复项加 `-1`、`-2` 等）；`#fragment` 链接把面板滚动到其标题 |
| 第 5、6 级标题 | `#####`、`######` | `h4.h5`、`h4.h6`（没有 `h5`/`h6`） |
| 换行 | 段落内每处行尾都换行（omp 在终端里绘制 Markdown 的方式；CommonMark 会把行接起来）；行尾两个空格或 `\` 也一样 | `span.br` |
| GFM 表格 | 管道、`:---:` 对齐 | `div.tbl > table > thead + tbody`；对齐作为内联 `text-align` |
| 严重度药丸 | 恰好为 `high`、`medium` 或 `low`（大小写不限）的表格单元格 | `span.sev.<level> > i + text` |
| 任务列表 | `- [ ]`、`- [x]` | `ul.tasks > li.task`（勾选时 `.done`，其文本加删除线）、只读复选框 `span.cb[role=checkbox]`（勾选时 `.on`） |
| 删除线、自动链接 | `~~x~~`、裸 URL（`http://`、`https://`、`file://`、`www.`）和邮箱 | `del`、链接 |
| 提示块 | `:::KIND Title` … `:::`，或首行为 `[!KIND]`、其后可选标题的引用块（Obsidian 的 `> [!warning] Breaking change`）。KIND 为 `note`（`info`）、`tip`（`hint`）、`important`、`warning`（`warn`）、`caution`（`danger`、`error`）或 `insight`，大小写不限；`:::tip[Title]` 用方括号给出标题 | `div.callout.<kind> > .co-ic + div.co-body`，正文首行为 `div.co-title`：即标题，否则为该 kind 的名称。每种 kind 有自己的色调和图标：note 用 accent 和信息图标，tip 用 `--ok` 和灯泡，important 用紫色和气泡，warning 用 `--warn` 和三角，caution 用 `--bad` 和停止标志，insight 用青色和星星 |
| 指令 | `:::name Title` 打开一个 Markdown 块（三个或更多冒号；名称大小写不限），由一行冒号闭合：闭合最内层以相同数量冒号打开者，否则最内层以更少冒号打开者，连同其内部一切。因此 `:::tabs` 包着各自以 `:::` 闭合的 `:::tab` 块、以及 `::::tabs` 包住这两者，都能工作。代码围栏内的冒号行是代码；未知名称保持为文本；未闭合者延伸到其容器的末尾 | 下文的那些块；它可以位于列表、引用或其他指令之中 |
| 折叠 | `:::details Summary`（`:::fold`），或 `<details><summary>…</summary>` | `div.md-details`，默认闭合，其 `div.md-summary`（一个折角箭头加摘要，否则为"Details"）是开合它的按钮 |
| 标签页 | `:::tabs` 包着若干 `:::tab Title` 块，或 `:::tab` 块连续排列；`:::tabs` 内、任何标签之外的块并入其前面的标签 | `div.md-tabs > div.md-tab-strip`（每个标签一个 `div.md-tab[role=tab]`：其标题，否则为"Tab N"），然后每个标签一个 `div.md-tab-panel`；第一个标签及其面板为 `.on`，点击切换，且在消息流式传输期间选择保持不变 |
| 分栏 | `:::columns` 包着若干 `:::column Title` 块，或 `:::column` 块连续排列 | `div.md-columns > div.md-column`（带标题者由 `div.md-column-title` 作头），并排等宽，栏太窄时堆叠 |
| 内联标签 | `[INFERENCE]`（大小写不限），但不包括作为链接文本、被引用定义指名、或出现在代码中的情况 | `span.sev.md-pill.warning > i + text`：一个 warning 色调、读作"inference"的药丸 |
| 数学 | `$…$`、`\(…\)` 行内；`$$…$$`、`\[…\]`、`\begin{env}…\end{env}` 块级 | `span.math`（`.display`）或 `div.math-display`，包着以 `currentColor` 排版的 `svg`；排不出来的公式显示为 `code.math-err`，错误作为标题。外层元素把 TeX 存在 `data-tex` 里，文本选择会把它们复制成 `$tex$` / `$$tex$$`。两个美元符之间无反斜杠、彼此相邻的词（`only with $$ ig, and on $$ close`）保持为文本，因为排版会把它们连在一起。紧随思考（`chatPart = "thought"` 的 section，或 omp 的 `omp.thinking…` 角色；见[聊天能力](/notes/tern/protocol/documents/#chat-capabilities)）之下的 `md` 严格解读 `$` 和 `$$`，因为模型边思考边会把 shell 与它的 TeX 混写：美元符 span 只有在其开定界符之前没有字母或数字、定界符之内没有空格（除非一个 `$$` span 占满其行）、闭合定界符之后没有字母、数字、`{` 或 `(` 时才排版，因此 `R=$HOME`、`${A}${B}` 和 `$(cmd)` 保持为文本，而 `$x$` 和 `($\sum_i x_i$)` 会排版 |
| 代码围栏 | ```` ```lang ```` | `div.code > div.code-head (language + Copy) + pre > code`，底色 `--bg-4`，每行一个 span，用 `.tk-*` 类高亮（见 [`code`](#code)）。头部只在悬停或聚焦时显示，位于块右上角。标签是小写的围栏语言，没有语言时为 `text` |
| Mermaid | ```` ```mermaid ```` | `figure.mfig[data-m] > div.mfig-head (icon, "mermaid · <kind>", Source, Copy, Open) + div.mfig-body`，图示按原始尺寸绘制；过宽的图示横向滚动 |
| 数学围栏 | ```` ```math ````；```` ```latex ```` 或 ```` ```tex ```` 且只含数学（行以 `\\` 分割，`align` 及其他环境） | `div.math-display`，与 `$$…$$` 的绘制相同；内容不是数学的 LaTeX 围栏（一篇文档、`\section`、散文）保持为代码块 |
| TikZ | ```` ```tikz ````，或含 `tikzpicture` 的 LaTeX 围栏（忽略其导言） | `figure.mfig.sfig > div.mfig-head (icon, "tikz", Source, Copy) + div.mfig-body`，图片原生绘制：路径、节点、箭头、样式、`\foreach`、calc；标签按 TeX 排版，为文本色的黑色。无法绘制的图片（pgfplots、tikz-cd）保持为代码块 |
| 颜色色块 | 代码 span 中的十六进制颜色 | 它前面的一个 `span.chip` 颜色块 |
| 文件路径 | 正文中的路径，或整个代码 span 即路径，可带位置：`` `crates/x/y.rs:10-20` ``、`src/a.ts#L4`、`./b.md:3:7` | 一个链接式 `path` span，`span.sf-t-path.sf-link[data-href]`（目录 `.dir` 和位置 `.ln` 为安静色，名称加粗），像路径 `href` 一样在那一行打开文件。只有读起来像文件的才链接：分隔符或位置不行，扩展名要像文件（`src/a.rs`、`keys.rs:12`；而非 `ui.now`、`and/or`、`styles/*.css`）。Markdown 链接内的文本归于该链接 |
| Nerd 图标 | 私用区码点 | `icon` span（见 [Span 样式令牌](#span-style-tokens)） |

正文（段落、标题、列表项、单元格中的文本）通过与 `text` 相同的 span 通道绘制。

**思考的正文。** 紧随一个思考之后的 `md` 把它的块画成轨道上的步骤（`div.sf-md.sf-rail > div.sf-step`，每个步骤在同一行上有一个圆点）：一个仅由一个加粗片段组成的段落（`**Checking the cache**`）开启一个步骤，其后的段落是它的正文；任何其他段落自成一步；列表、代码或表格并入它前面的步骤。以"Still "开头的段落绘制时去掉它，其下一个字母大写（"Still writing the parser…"读作"Writing the parser…"）。同一句话被连续说出（标题相同，或段落内容到句末 `.` 或 `…` 为止相同，带不带"Still "均可）的步骤只绘制一次，头部之后有一个环形 spinner，配小号字体的计数（`span.sf-step-rep`），只要它仍是仍在流式传输的思考中最新的步骤就持续转动。思考流式传输期间每个步骤都是展开的（`.sf-step-open`），因此它随写作而增长。流结束后步骤保持展开 0.8 s，然后只有最新的保持展开。当工具调用或回复出现时，所有步骤折叠到其头部，受 Tern 的 *Thought lines* 设置限制（默认一行）。点击步骤头部，或在其上按 Enter 或 Space，可覆盖默认行为；查找会打开包含命中的步骤。展开或折叠的步骤用四分之一秒缓动其高度，减弱动效时则无动效。

**用户设置。** "Markdown headings"（默认 Annotated）是 Tern 的设置，不是属性。Annotated：每个标题都是正文字号、字重 600、`mdHeading` 颜色，前面有一个安静的 `#`…`######` 标记（`::before`，`--t4`）。Annotated 会给区域加上 `.sf-h-annotated`。Sized：`h1`–`h3` 是 20/17/15px 的 sans 标题。"Markdown colors"（默认 Automatic：Reader 和 Spine 中为 Plain，Console 中为 Theme）也是 Tern 的设置。Theme 按主题的 `mdHeading`、`mdCode` 和 `mdListBullet` 绘制标题、行内代码和列表圆点，并给区域加上 `.sf-md-theme`；Plain 按文本颜色绘制它们。"Open links with"决定普通点击是否打开链接，与 span 相同。

**复制。** 代码块的 Copy 按钮（`.code-copy`，位于悬停或聚焦时显示的头部中）把代码放进剪贴板。mermaid 图示的 Open 按钮（`.mfig-open`）或点击它的绘图会把图示放大显示；点击完整的 SVG 图示的绘图也会放大显示，即它被绘制出来的样子。在 SVG、3D 和 mermaid 图示的围栏完整之后，Source（`.mfig-source`）会把围栏代码（`pre.mfig-src`）替代绘图显示，直到再次按下；Copy（`.mfig-copy`）把那段代码放进剪贴板。文本选择会复制它选中的 Markdown 源文，保持原样，并用一个空行与周围复制的文本隔开。从某块的文本处开始的选择会带上该块的语法（标题的 `#`、列表项的标记、引用的 `>`）；切开链接、强调或代码 span 的选择会把它们整个带上；当选择包含围栏或表格的全部文本、延伸到其外，或（表格）横跨其行时，围栏或表格整体带上（围栏连同其语言），仅选在其内部时则按原样。

**运行。** 在 `main` 中，当 Tern 能运行程序的命令（本机上的程序，而非经 `ssh` 访问的程序；macOS 和 Linux 上）且节点的 `run` 不是 `false` 时，`sh`、`shell`、`bash` 或 `zsh` 围栏会在 Copy 之前有一个 Run 按钮（`.code-run`）。Run 用该 shell（`sh -c …`）在节点的 `cwd`（否则为面板目录）中启动代码，输入为空，输出走管道（无 pager，无终端提示），输出在代码下方流入：一个迷你终端显示最后 16 行（上方"N earlier lines"表示其余部分），底下一行显示状态和时间。运行期间按钮是 Stop，会中断命令（先 `SIGINT`，若两秒内未结束则强制终止）。结束后底行说明结果（Done、`exit N`、Stopped）及耗时，并有一个 Clear 按钮；Run 会再次运行，替换旧输出。仍在到达的围栏（流式尾部）暂时不提供 Run。输出只属于 Tern：程序看不到它，块离开对话记录时输出也随之消失（正在运行的命令届时也会结束）。

**子节点：** 无（会被忽略）。

**事件：** 自身没有；`actions` 与任何节点上一样有效。Copy、Open、Run 与链接点击由 Tern 处理。

**样式：**

```html
<div class="sf sf-md" data-id="…">
	<div class="md">
		<h2 id="h-…">Setup</h2>
		<p>Run <code>make</code> first.</p>
	</div>
	<div class="md streaming">
		<div class="callout warning"><svg class="co-ic">…</svg><div class="co-body"><p>…</p></div></div>
		<div class="code">
			<div class="code-head"><span>rust</span><button class="btn sm quiet code-copy">Copy</button></div>
			<pre><code><span><span class="tk-keyword">fn</span> main() {}</span></code></pre>
		</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-md` |
| 一个顶层块（分块） | `.sf-md .md`（内部，可能变化） |
| 流式传输的临时尾部 | `.sf-md .md.streaming` |
| 标题 | `.sf-md .md :is(h1, h2, h3, h4)`、`h4.h5`、`h4.h6` |
| Annotated 标题 | `.sf-h-annotated .sf-md .md h2` |
| 列表、任务 | `ul`、`ol`、`li > .li-t`、`ul.tasks`、`li.task`、`li.task.done`、`.cb`、`.cb.on` |
| 表格 | `.tbl`、`table`、`th`、`td`、`.sev.high`/`.medium`/`.low` |
| 提示块 | `.callout`、`.callout.note`/`.tip`/`.important`/`.warning`/`.caution`/`.insight`、`.co-ic`、`.co-body`、`.co-title` |
| 折叠、标签页、分栏 | `.md-details`、`.md-summary`、`.md-tabs`、`.md-tab-strip`、`.md-tab`、`.md-tab.on`、`.md-tab-panel`、`.md-columns`、`.md-column`、`.md-column-title` |
| 代码围栏 | `.code`、`.code-head`、`.code-copy`、`pre code`、`.tk-*` |
| 围栏的运行 | `.code.runnable`、`.code.ran`、`.code.running`、`.code.failed`、`.code-run`、`.code-out`、`.code-out-foot`、`.code-out-state[data-tone]`、`.code-out-time`、`.code-out-clear` |
| Mermaid | `.mfig`、`.mfig-head`、`.mfig-open`、`.mfig-body` |
| 数学 | `.math`、`.math.display`、`.math-display`、`code.math-err` |
| 图片 | `.md-img`、`.md-img.framed`、`.md-img-frame`、`.md-img-alt` |
| 行内代码、色块、药丸 | `code`、`.chip`、`.swatch`、`.md-pill` |

所有内部选择器都是 kit 的 Markdown DOM（内部，可能变化）。块间距为 `0.5 × --sf-lh`（`.sf-md` 上的 `gap`）。变量：`--bg-4`、`--fill-2`、`--t1`…`--t4`、`--accent`、`--warn`，以及 `--tk-*` 各色。

````lua
local ui = tern.ui

local doc = ui.node("md", {
	text = [[
## Release

> [!WARNING]
> Tag only from `main`.

- [x] changelog, see [notes](https://example.com)
- [ ] tag `v1.4.0`

| Check | Risk |
| --- | :---: |
| Migrations | high |
| Docs | low |

Energy: $E = mc^2$, accent `#7c5cff`.

```rust
fn main() { println!("ship"); }
```
]],
	stream = state.generating,
})
return { main = ui.col({ doc }) }
````

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-md.light.png" srcset="../figures/elements-text-md.light.png 2x" alt="带注记的 ## Release 标题、一个 warning 提示块、一个任务列表（勾选项带删除线）、一个含 high 与 low 严重度药丸的表格、行内数学配颜色色块，以及一个高亮的 Rust 围栏">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-md.dark.png" srcset="../figures/elements-text-md.dark.png 2x" alt="带注记的 ## Release 标题、一个 warning 提示块、一个任务列表（勾选项带删除线）、一个含 high 与 low 严重度药丸的表格、行内数学配颜色色块，以及一个高亮的 Rust 围栏">
<figcaption>带 <code>stream</code> 关闭的状态。围栏的语言标签和 Copy 按钮在悬停时出现。</figcaption>
</figure>

## `doc`

用户阅读、选择、就地编辑并加评论的 Markdown 文档：一份待评审的计划、一份待批准的草稿。它按其所在处的 `md` 节点同样的正文样式绘制（其文本元素也是 `.sf-md`），并且一旦其盒子受高度约束就成为它自己的滚动容器（评论卡片随文本一起滚动）。仅当 `hello` 应答的 `kinds` 列出 `doc` 时才发送它。

**阅读。** 不编辑时，文本像任何 surface 文本一样可选，复制快捷键复制所选内容；按键照常发给程序。mermaid 围栏绘制为它的图示，与 `md` 节点中相同（带它的 Source 开关和 Copy）；编辑时显示其源码。

**编辑**（`edit: true`）。双击让文本就地变为可编辑，使用 Tern 的富 Markdown 编辑器，光标落在双击处（`.editing`，一个 `editing` 事件）；过程中不选中任何词。编辑期间，文档像聊天中一个获得焦点的网页那样持有键盘：打字、方向键、⌫、Enter、撤销与重做、全选、复制、剪切和粘贴（Tern 的粘贴会粘贴进它）、IME 组合输入，以及编辑器的格式化组合键。Escape 结束编辑且永远不会到达程序；在文档之外按键也一样。Tern 自己的组合键（命令面板、标签页）仍然有效。编辑以携带完整新源文的 `change` 事件到达程序，在打字暂停 300 ms 后发送，编辑结束时立即发送。

**评论**（`comment: true`）。非空选区静止 300 ms 后，其上方会显示一个小的玻璃气泡，内有 Comment 按钮。Comment 会在边栏中选区所在行打开一张草稿卡片，带一个获得焦点的输入框（Enter 保存、⇧Enter 换行、Esc 取消），并在起草期间给该范围着色。保存会发送一个 `comment` 事件；草稿保持显示、变淡，直到 `comments` 中出现具有相同 `quote` 和 `at` 的评论，届时它就变成那条评论。`comments` 中的每条评论给它的引文着色（`--ink-pen`，否则 `--warn`），并在文档右侧 240 px 的边栏中有一张卡片，位于其引文首行的顶部，被上方卡片下推 8 px。点击一处着色会激活其卡片，点击一张卡片会激活其着色（两者都有 `.active`，着色更强）；活动卡片保持其所在行，其余卡片让位。点击卡片的备注会在输入框中打开它（Enter 发送带该评论 id 的 `comment`）；它的 ×（悬停时显示）发送 `uncomment`。文本不再包含其引文的评论成为孤儿：它的卡片排在边栏最前、变暗（`.orphan`），且不着色任何东西。

**构造它：** `tern.ui.node("doc", { text = src, edit = true, comment = true, comments = notes })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | Markdown 源文（omp 方言）。与文档当前显示相同的新 `text` 不算变化（它是文档自己的 `change` 的回声，因此光标和滚动保持）；不同的则在差异处替换文本，尽可能保留光标和滚动 |
| `edit` | bool | `false` | 用户可以编辑：双击从该点开始编辑。关闭时文档只读（仍可选择），进行中的编辑会结束 |
| `comment` | bool | `false` | 静止的非空选区显示 Comment 气泡 |
| `comments` | `[{id, quote, at?, note}]` | `[]` | 要绘制的评论：`id` 为字符串，`quote` 是被评论的文本，`at` 是它在 `text` 中首字符的 UTF-16 偏移，`note` 是评论内容。当 `text` 在 `at` 处有该引文时按 `at` 查找，否则按其首次出现查找，再否则该评论成为孤儿 |
| `jump` | `{heading, n}` | 无 | 把第 `heading` 个标题（从 0 计，按文档顺序、每个层级）滚动到文档顶部。`n` 计数请求次数：每次新的 `n` 都再次滚动 |
| `label` | string | `"Document"` | 文本的无障碍名称 |

偏移量是 UTF-16 代码单元，与线上各处一致。

**子节点：** 无（会被忽略）。

**事件**（每个都带 `sf` 和 `id`，即节点的 id）：

| 事件 | 时机 |
| --- | --- |
| `{"ev":"change","id","text"}` | 用户的编辑：打字暂停 300 ms 后，以及编辑结束时立即发送。`text` 是完整的新源文 |
| `{"ev":"editing","id","on"}` | 编辑开始（`on: true`）或结束 |
| `{"ev":"comment","id","quote","at","note"}` | 对一个选区的新评论：`quote` 是其源文本，`at` 是它在用户所见源文中的 UTF-16 偏移（其前的编辑会先发送） |
| `{"ev":"comment","id","comment","note"}` | 评论 `comment`（`comments` 中的一个 id）的备注被编辑 |
| `{"ev":"uncomment","id","comment"}` | 评论 `comment` 被删除 |

**键盘**（编辑期间）：

| 键 | 行为 |
| --- | --- |
| 输入、⌫、⌦、Enter、Tab、方向键 | 按 Tern 的 Markdown 编辑器那样编辑和移动（Enter 延续列表，Tab 嵌套条目） |
| 撤销、重做（⌘Z、⇧⌘Z） | 撤销和重做文档的编辑 |
| ⌘C、⌘X、⌘V、⌘A | 复制、剪切、粘贴、全选 |
| ⌘B、⌘I、… | 编辑器的格式化组合键 |
| Esc | 结束编辑（程序看不到它） |

在卡片的输入框中：Enter 保存，⇧Enter 换行，Esc 取消。

**样式：**

```html
<div class="sf sf-doc editing margin" data-id="…" data-role="…">
	<div class="sf-doc-scroll">
		<div class="sf-doc-text sf-md" role="document" aria-label="Document">
			<div class="md">…the editor's Markdown DOM…</div>
		</div>
		<div class="sf-doc-hls"><div class="sf-doc-hl active"></div><div class="sf-doc-hl"></div></div>
		<div class="sf-doc-over"><div class="sf-doc-sel"></div><div class="sf-doc-caret on"></div></div>
		<div class="sf-doc-margin" role="complementary" aria-label="Comments">
			<div class="sf-doc-card active" data-id="c1">
				<div class="sf-doc-note">Why not reuse the cache?</div>
				<button class="sf-doc-del" aria-label="Delete comment">×</button>
			</div>
			<div class="sf-doc-card draft"><textarea class="sf-doc-field" aria-label="Comment"></textarea>…</div>
		</div>
	</div>
	<div class="sf-doc-bubble on"><button class="sf-doc-bubble-comment">Comment</button></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点、编辑中、带边栏 | `.sf-doc`、`.sf-doc.editing`、`.sf-doc.margin` |
| 滚动容器 | `.sf-doc-scroll` |
| 文本（适用 `.sf-md` 的正文规则） | `.sf-doc-text`、`.sf-doc-text .md` |
| 着色 | `.sf-doc-hl`、`.sf-doc-hl.active` |
| 光标、选区、IME 组合 | `.sf-doc-caret`、`.sf-doc-sel`、`.sf-doc-preedit` |
| 边栏及其卡片 | `.sf-doc-margin`、`.sf-doc-card`、`.active`、`.orphan`、`.draft`、`.saved`（已发送的草稿） |
| 卡片的备注、输入框和 × | `.sf-doc-note`、`.sf-doc-field`、`.sf-doc-del` |
| Comment 气泡 | `.sf-doc-bubble`、`.sf-doc-bubble.on`、`.sf-doc-bubble-comment` |

变量：`--sf-doc-ink`（着色，`--ink-pen`，否则 `--warn`）、`--sf-doc-margin`（边栏宽度，240 px）。节点内部的一切都是内部结构且可能变化。在减弱动效下光标不闪烁，卡片移动不带缓动。

```lua
local ui = tern.ui

return {
	main = ui.col({
		ui.node("doc", {
			text = state.plan,
			edit = true,
			comment = true,
			comments = { { id = "c1", quote = "reuse the cache", at = 112, note = "Measure first" } },
		}),
	}),
}
```

## `code`

绘制一个使用 Tern 高亮器的代码块，行号和标记行可选。高亮在后台对整个文本运行，因此多行字符串和注释能正确着色；颜色到达之前各行先以普通样式显示。不换行的行在块内横向滚动。代码块始终具有完整源码高度，但只有视口附近的行被挂载。不换行的行高为一行；换行的行保持其换行后的高度。超过 4,096 字节的行只绘制其前 4,096（在字符边界处截断），然后是一个暗色的"… N more characters"（`span.sf-elided`）；只有绘制出的部分被高亮和标记。

**预览。** `preview = { lines = N }` 把绘制行数超过 N 的块（换行行按其行数计）限制到前 N 行，底部带渐隐（类 `clamped`），body 之后有一个显示"K more lines"（"1 more line"）的 `button.sf-code-more`。只有钳制范围内的行被挂载（带常规的过量渲染）；钳制解除后其余行才挂载，不换行的行仍可横向滚动。按钮就地展开块（"Show less"再次折叠）；新的 `preview` 值会重置该状态。在可折叠的 card、section 或 tool 内部，预览只在该折叠面板收起时生效：展开时块整体显示、按钮隐藏；收起时按钮显示"Expand"，点击打开该折叠面板（`toggle` 事件，如同点击头部），而不是只展开这个块。

**洗染。** 标记的 `wash`（数字列表）按照与 `heat` 相同的十档琥珀到红色阶洗染其行，每个值都是钳制到 0–1 的分数（不是数字的值按 0 处理）。一个值把该行均匀洗染；多个值则在行上从左到右跑一条渐变，每个值一个等距停靠点，于是一行可以并排显示两个打分者。它取代该行上 `heat` 的平铺洗染和该色调的着色；`heat` 仍然决定总览条中该行的竖条和折叠迷你走势图。空列表不绘制任何东西，全为 0 的分数即使在 `heat` 下也让该行保持素净。带 `wash` 而无 `tone` 的标记不绘制色调条。

**折叠。** `folds` 的每一项（`from`/`to`，行号栏编号中的首行和末行）把它的行画为一行（`.sf-fold`）：代码字体中的 `label`（默认 `… [lines {from}-{to}]`，单行时为 `… [line {from}]`），被折叠各行的标记 `heat` 组成的迷你走势图，然后是 `note`（字符串或 span）。点击折叠行就地展开该折叠，各行带着它们的标记（仅在展开后生效）绘制在一个头部行（`.sf-fold.open`，先报行号，然后是给定的 `label`）之下，点击头部再次折叠（聚焦的折叠行上按 Enter 或 Space 同样切换）；展开折叠绘制出的行带 `.folded`（闭合折叠的行不绘制）。闭合折叠内部的查找命中会把它打开。每个折叠的展开状态归 Tern 所有，以它的首行为键，跨 `text` 或 `folds` 的更新保持；`open = true` 只打开此前未绘制过的折叠（之前没有从那一行开始的折叠）。与更早的折叠重叠或落在文本之外的折叠被丢弃。`tone = "error"` 给该行着色；任何色调都会给 note 上色。`hovercard` 是指针停在折叠行上时显示为卡片的节点树，与通用 [`hovercard`](/notes/tern/elements/) 属性相同。

**总览。** `overview = true` 在各行之上绘制一条条带（`.sf-code-map`）：每行一个小竖条，高度为该行标记的 `heat`，颜色为该标记的色调；其下是一条覆盖折叠之外各行的横带；再上面是一个覆盖当前可见行的括号，随滚动移动。在条带上点击或拖动会把块滚动到那一行。

**摘录。** `nums` 为每行自定行号（`text` 每行一个整数，严格递增），取代从 `start` 起计数，适用于从更长文件中摘出的行，例如带上下文的搜索命中。行号没有接续上一行的行，会在其上方得到一个 `…` 行（`.sf-gap`），位于行号栏中与数字对齐的位置，这样摘录仍是一个整体横向滚动的块；连续的两个搜索命中（`accent` 标记）之间不插，于是没有上下文的命中读作一个列表。标记和折叠都按这些行号指名行。长度与文本行数不符、或非递增的 `nums` 会被忽略，各行从 `start` 起计数。

**构造它：** `tern.ui.code(text, lang, start)`（参见 [UI 构造器](/notes/tern/reference/ui/#text-and-code)）；带 `start` 时它也会设置 `numbers = true`。或 `tern.ui.node("code", { text = src, path = "src/main.rs", wrap = true })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 代码 |
| `lang` | string | 无 | 按语言名或扩展名选择语法（`"rust"`、`"lua"`、`"ts"`）。优先于 `path`。没有 `lang` 和 `path` 时代码不加高亮 |
| `path` | string | 无 | 文件路径：`lang` 缺失时按文件名选择语法，并显示一个带文件图标、暗色目录和文件名的头部（工具提示：路径）。没有 `path` 就没有头部 |
| `numbers` | bool | `false` | 显示行号栏 |
| `start` | integer | `1` | 第一行的行号 |
| `nums` | 整数列表 | 无 | 每行的行号，严格递增，取代 `start`，跳变处插入 `…` 行，两个搜索命中之间除外（见摘录） |
| `marks` | `{line, tone?, heat?, wash?, ranges?}` 列表 | 无 | 标记行。`line` 按行号栏编号计（从 `start`，或按 `nums`）；`start` 之前或 `nums` 中缺失的行被忽略。`tone` 是一种[色调](/notes/tern/elements/)（默认 `accent`；未知色调按 `accent` 处理）；该行得到一个色调条，其行号用该色调，除 `accent` 外任何色调还给予该行着色。`accent` 标记（搜索命中）无论主题的 accent 是什么都保持低调，因此一串命中不会被误读为 diff，且块中未标记的行改为淡出到一半不透明度。`heat` 是 0 到 1 的分数（钳制），按从无着色到浓烈琥珀-红的色阶、分十档洗染该行，取代该色调的着色（`wash`，见洗染，取而代之）；带 `heat` 或 `wash` 而无 `tone` 的标记不绘制条，而在带 `accent` 标记的块中只有其文本淡出，洗染不淡出。`ranges` 是该行内的 `{{start, end}, …}` 字节范围（end 不含），以更强的着色绘制，例如搜索命中 |
| `wrap` | bool | 随用户设置 | 软换行长行，而不是横向滚动。缺省时用 Tern 的"Wrap code"设置（默认开启），它也约束 Markdown 围栏 |
| `preview` | `{lines = N}` | 无 | 在渐隐之下限制到前 N 个绘制行，带一个"K more lines"按钮（见预览）。小数的 `lines` 向下取整；低于 1 或形状不对时无预览 |
| `folds` | `{from, to, label?, note?, tone?, open?, hovercard?}` 列表 | 无 | 绘制为一行、直到展开的行段（见折叠）。需排序且不重叠 |
| `overview` | bool | `false` | 在各行之上显示总览条带（见总览） |

高亮令牌类，来自 kit 的高亮器：

| 类 | 颜色变量 | 常见令牌 |
| --- | --- | --- |
| `.tk-comment` | `--tk-comment` | 注释 |
| `.tk-doc` | `--tk-doc` | 文档注释（`///`、`/** */`、docstring） |
| `.tk-keyword` | `--tk-keyword` | 关键字 |
| `.tk-function` | `--tk-function` | 函数名 |
| `.tk-macro` | `--tk-macro` | 宏、属性、装饰器（`println!`、`#[derive]`、`@sealed`） |
| `.tk-variable` | `--tk-variable` | 变量 |
| `.tk-property` | `--tk-property` | 字段、属性、对象与配置键、标记属性名 |
| `.tk-string` | `--tk-string` | 字符串、行内代码 |
| `.tk-escape` | `--tk-escape` | 字符串中的转义与格式占位符、标记实体 |
| `.tk-number` | `--tk-number` | 数字 |
| `.tk-constant` | `--tk-constant` | `true`、`None`、`nil`、具名常量、枚举成员 |
| `.tk-type` | `--tk-type` | 类型 |
| `.tk-tag` | `--tk-tag` | 标记标签名（HTML、JSX、XML） |
| `.tk-heading` | `--tk-heading` | 标记标题 |
| `.tk-link` | `--tk-link` | 标记链接文本与目标 |
| `.tk-operator` | `--tk-operator` | 运算符 |
| `.tk-punct` | `--tk-punct` | 标点 |
| `.tk-inserted` | `--tk-inserted` | 插入的行（diff 语法） |
| `.tk-deleted` | `--tk-deleted` | 删除的行（diff 语法） |

同样的类也给 `md` 围栏、`diff` 和 `editor` 代码着色。覆盖 `--tk-*` 变量即可一次性给所有内容重新着色。

**子节点：** 无（会被忽略）。

**事件：** 自身没有；`actions` 与任何节点上一样有效。预览的展开是 Tern 的本地状态。

**样式：**

```html
<div class="sf sf-code numbers wrap clamped" data-id="…" style="--sf-gw:…">
	<div class="sf-code-head"><svg class="ico">…</svg><span class="sf-code-path" title="src/main.rs"><span class="dir">src/</span><span class="name">main.rs</span></span></div>
	<div class="sf-code-body">
		<div class="sf-code-lines">                   <!-- the mounted lines only -->
			<div class="sf-ln mk" data-tone="warning">
				<span class="sf-gut" aria-hidden="true">12</span>
				<span class="sf-lt"><span class="tk-keyword">let</span> x = <span class="sf-em">42</span>;</span>
			</div>
		</div>
	</div>
	<button class="sf-code-more" title="Show all lines" aria-expanded="false">14 more lines<svg class="ico chev">…</svg></button>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-code` |
| 带行号、换行 | `.sf-code.numbers`、`.sf-code.wrap` |
| 带 `accent` 标记（其未标记行淡出） | `.sf-code.matches` |
| 头部（无 `path` 时隐藏） | `.sf-code-head`、`.sf-code-head.sf-hidden`（内部，可能变化） |
| 头部中的路径 | `.sf-code-path`、`.sf-code-path .dir`、`.sf-code-path .name`（内部） |
| 滚动主体、各行 | `.sf-code-body`、`.sf-code-lines`（内部） |
| 预览钳制 | `.sf-code.clamped > .sf-code-body`（`max-height: var(--sf-clamp)`，content-box，底部渐隐） |
| 更多/更少按钮 | `.sf-code-more`、`.sf-code-more.open`（已展开）、`.sf-code-more.sf-hidden`（内部） |
| 一行 | `.sf-ln`（内部） |
| 一个标记行 | `.sf-ln.mk`、`.sf-ln[data-tone="error"]` |
| 一行的热度档位（`0`–`10`；它可能没有 `.mk`） | `.sf-ln[data-heat="7"]` |
| 被洗染的行（因 `wash`，或 `heat` 高于 0） | `.sf-ln.wash` |
| `nums` 跳变处的 `…` 行 | `.sf-ln.sf-gap`（内部） |
| 行号栏、行文本 | `.sf-gut`、`.sf-lt`（内部） |
| 被截断行的提示 | `.sf-elided`（内部） |
| 一个标记的范围 | `.sf-ln.mk .sf-em` |
| 折叠的行、展开时（其头部） | `.sf-fold`、`.sf-fold.open`、`.sf-fold[data-tone="error"]`（内部） |
| 展开折叠中的一行 | `.sf-ln.folded`（内部） |
| 总览条带 | `.sf-code-map`（内部） |
| 令牌 | `.tk-*` |

变量：`--sf-gw`（行号栏宽度，按数字位数内联设置）、`--sf-clamp`（被钳制行的高度，内联设置在 `.sf-code-body` 上）、`--tc`（色调颜色，来自 `data-tone`）、`--bg-4`（块背景）、`--l1`（描边与头部横线）、`--t3`/`--t4`、`--sf-lh`、`--sf-tab`（每个制表位的列数）、`--tk-*`。

```lua
local ui = tern.ui

local block = ui.code(state.source, nil, 40) -- numbers from 40
block.p.path = "src/server.lua"
block.p.marks = {
	{ line = 42, tone = "error", ranges = { { 16, 21 } } }, -- `sockt`
	{ line = 45, tone = "warning" },
}
return { main = ui.col({ block }) }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-code.light.png" srcset="../figures/elements-text-code.light.png 2x" alt="以文件图标和 src/server.lua 作头的 Lua 代码块，行号 40 到 46；第 42 行有红色竖条和着色，词 sockt 着色更强，第 45 行有黄色竖条和着色">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-code.dark.png" srcset="../figures/elements-text-code.dark.png 2x" alt="以文件图标和 src/server.lua 作头的 Lua 代码块，行号 40 到 46；第 42 行有红色竖条和着色，词 sockt 着色更强，第 45 行有黄色竖条和着色">
<figcaption>带七行 <code>state.source</code> 的示例。`lang` 为 nil，因此语法来自 <code>path</code>。</figcaption>
</figure>

带折叠、洗染和总览条带的打分行：

```lua
local ui = tern.ui

local block = ui.code(state.output, nil, 1)
block.p.overview = true
block.p.marks = {
	{ line = 1, tone = "accent", heat = 0.9, wash = { 0.9, 0.3 } },
	{ line = 2, heat = 0.2, wash = { 0.2, 0.6 } },
	{ line = 7, heat = 0.7 }, -- folded below, still hot
}
block.p.folds = {
	{
		from = 3, to = 9, label = "… [lines 3-9]", note = "7 lines below the cutoff", tone = "error",
		hovercard = ui.text("Line 7 scored 0.9, under the cutoff of 1"),
	},
}
return { main = ui.col({ block }) }
```

## `shell`

一种紧凑的 **Raw ↔ Pseudo** shell 可视化。类 Python 的 Pseudo 是默认视图；Raw 保留原始命令文本。两者都消费 host 的权威 `ShellVizPresentation`，与 ANSI 共享。pi-shell 在编译时保留真实的语法节点，产出各行、源链接和回放状态。JavaScript host 和 Tern 都不解析 shell 语法；未编译的空隙保持原样。节点不会收到原始语法档案或执行日志。

节点不绘制自己的边框、底色或头部：在运行框（role 为 `omp.run` 的 `col`）内部，它是**命令片段**，即普通 `code` 命令所在的位置，框自己的输出片段和脚注跟随其后。它唯一的装饰是第一行代码右缘的一个小 Raw/Pseudo 开关（第一行为它留出空间）。失败 `×` 和播放头悬挂在片段的左内边距里，因此代码的起始边缘与普通命令一致；长行按自身缩进换行。回放控件、回放消息和回放输出只在 `inspector: true` 时存在；没有可见的事件计数器。

```lua
return {
	main = tern.ui.col({
		tern.ui.node("shell", {
			key = "command",
			presentation = state.presentation,
			cwd = state.cwd,
		}),
	}),
}
```

先检查 `supports("shell")`；不支持的 host 可以用 `lang = "bash"` 的 `code`。

| 属性 | 含义 |
| --- | --- |
| `presentation` | 必填的 `ShellVizPresentation`，见下文 |
| `cwd`、`lang` | 命令目录与 shell 语言元数据 |
| `inspector` | 默认 `false`；挂载回放控件、回放消息、回放输出，以及显式的命令行号栏选择 |
| `replayEpoch` | 单调递增的 UI 纪元，仅由显式 seek/reset/live 或从结尾重开播放改变；普通播放步进、变速、暂停/恢复和 Step 不改变它 |
| `liveOrigin` | 仅当本次挂载观察到真实的实时执行时设置，历史加载绝不设置；使首个已完成的快照可以显示其快速命令尾迹 |
| `stream` | 命令文本仍在流入时为 `true`：其最后一行是临时的，一个光标标记写入头，预览跟随它。类似 `md` 的 `stream` |
| `steps` | `true` 把命令变成流选择器：每个带执行节点（`executionNode`，否则 `node`，否则其所在行的 `node`）的片段都是一个发出 `select:<该节点>` 的按钮，悬停其一会给该 step 的所有片段洗染。带 `expanded` 的 chip 仍只发出 `expand:<node>`。没有详情面板和行号栏检查按钮；提示、效果和注释都是工具提示。host 决定选中后显示什么（omp：该 step 的输出） |
| `focus` | host 当前显示其输出的 step 的执行节点键；它们的片段被着色并加下划线（`.sv-focus`、`aria-current`）。即使没有行变化，`focus` 改变也会重新标记它们 |
| `preview` | `{lines}`：把命令钳制到这么多绘制行（换行行计入），下方有 Expand 按钮。窗口跟随一个光标：`stream` 时是写入头，命令运行时是播放头，结束后是第一个失败的命令，否则是顶部，并在其周围保留两行。向下滚动时，它把包住其首行的 scope 头（`for`、`if` 等）钉在自己上方，至多为最内层三分之一的行数。在收起的 tool/card 内，按钮打开它；其他情况下就地展开，然后提供"Show less"。开关保持在第一个可见行上；展开的折叠面板和检查器显示每一行。omp 传 `{lines: 6}`，与普通命令相同 |

**代码与源链接。** 普通的代码点击和拖动执行常规的文本选择；它们不选择 AST 节点、不画下划线/边框、不打开详情。悬停只在**对面**的分屏窗格中给出细微高亮。可展开的 chip 和变量注释保持显式的指针/键盘操作。在检查器中，一个小的命令行号栏按钮可以展开完整的命令详情，而不把代码文本变成按钮。Raw 是单窗格；Pseudo 尊重 Split。所有范围都是原始外层脚本的 **UTF-16 `[lo, hi)`**，包括被映射的嵌套字面脚本。渲染器每行最多剥去一个结构性行尾 LF（或 CRLF）；刻意的空行和 heredoc 内部换行保留。

**执行与动效。** 只有真正活跃的可执行叶保持全亮，且只有一个播放头；不活跃的 span 以较低不透明度保持**相同的语法色相**。在运行的首条保留记录出现之前（`timeline.length` 为 0），任何东西都不变暗，尽管未开始的轨迹会报告 `executing`。不透明度只在叶 span 上施加一次，绝不再施加到包裹它的行上。scope 骨架保持安静；成功的命令没有标记，失败显示 `×`，包括其他部分成功的管道/列表中失败的部分。一行的聚合失败只是后备：当失败部分已经可见时，它不再添加第二个标记。生产者省略 `exit 0` 和 5ms 以下的计时，并用图标表示分支/迭代事实。

完成的可执行区域在**恰好 500ms** 内从全亮淡到不活跃不透明度，以实际命令（`executionNode`，相同时为 `node`）及其 `executedAtNs`/`executionSeq` 为键。即使在生产者两帧之间开始并结束的命令也会得到尾迹。重绘或修补一行不会重启它。显式 seek/reset 纪元会重置尾迹基准；历史挂载不为古老的完成播放动画。最后一条最终尾迹过期后，稳定下来的对话恢复到普通可读亮度。减弱动效跳过衰减，保持静态的活跃/不活跃样式。回放仍归 host 所有；这种本地视觉衰减绝不延迟执行。

**变量注释。** 在 Raw 和 Pseudo 中，只渲染 `row.annotations`，位于每个有作用域变量的最新赋值者旁边。紧凑的 `name = value` 注释很淡，悬停、点击或键盘激活时显示完整保留的值/作用域/赋值者/来源详情。重新赋值会移动注释；回放把它移回去。拆分出的原始视图永不被注释。`presentation.watches` 是权威的状态/摆放数据，**不是**分离的条带。未知赋值者使用明确的"Unlocated variable setters"行，绝不锚定到其他命令。行的身份在仅注释的修补下保持不变。

**输出。** 普通 card 从不绘制输出：运行框自己的输出片段（`ansi`，role `omp.tool.bash.output`）显示一次，而在按住回放光标期间 host 用 `presentation.output` 填充该片段。检查器显示 `presentation.output` 本身：直到当前回放光标的实际可见 stdout/stderr，包括明确未归属的字节。host 把值、代码状态、赋值者位置和输出一起回退。

### 呈现数据的线上模式

TypeScript SDK 导出以下类型。ID 在实时更新之间保持稳定。`node` 和 `range` 标识用于选择和交叉链接的源令牌；`executionNode` 在不同时标识管理它们的原生命令。失败标记和完成尾迹使用执行身份，而不是每个参数一个标记。除非 Pseudo 分屏请求该窗格，`original` 为空。

```typescript
type ShellVizView = "raw" | "pseudo";
type ShellVizLayer = "color" | "inline" | "idioms" | "effects" | "unwrap";
interface ShellVizPreferences {
  view: ShellVizView;             // default: pseudo
  layers: Record<ShellVizLayer, boolean>;
  split: boolean;
  cursor?: number;                // absent = live; N retained records applied
  playing: boolean; speed: number;
  selectedNode?: string;          // opaque native unit:source:node identity
  expandedNodes: string[];
}
interface ShellVizSegment {
  text: string; style?: string;   // space-separated semantic tokens
  node?: string; range?: [number, number];
  executionNode?: string;        // governing command; node still selects source
  tip?: string; expanded?: string;
  language?: string;              // embedded language already tokenized by host
  state?: "pending" | "running" | "ok" | "fail" | "skipped";
  active?: boolean;              // precise currently executing leaf
  executedAtNs?: number; executionSeq?: number; // actual latest CmdEnd identity
}
interface ShellVizEffect {
  kind: "network" | "write" | "destructive" | "secret" | "privilege" | "background";
  glyph: string; label: string; why: string;
}
interface ShellVizRow {
  id: string; depth: number;
  node?: string; range?: [number, number];
  role?: "stmt" | "head" | "mid" | "tail" | "raw" | "context" | "document";
  state?: "pending" | "running" | "ok" | "fail" | "skipped";
  active?: boolean;
  executedAtNs?: number; executionSeq?: number; // executable leaves only
  segments: ShellVizSegment[]; effects: ShellVizEffect[];
  annotations?: ShellVizWatch[];
  meta?: string; detail?: string; // human-readable, never parsed by Tern
}
interface ShellVizWatch {
  name: string; value: string; fullLength?: number; scope?: string;
  node?: string; range?: [number, number]; // latest setter / UTF-16 source
  setterSeq?: number; scopeId?: string;   // actual event / stable scope identity
}
interface ShellVizPresentation {
  preferences: ShellVizPreferences;
  rows: ShellVizRow[]; original: ShellVizRow[];
  watches: ShellVizWatch[];       // canonical dataset only
  output: string;
  timeline: {
    length: number; cursor: number;
    elapsedNs: number; durationNs: number; // actual retained journal clocks
    trimmed?: boolean;
  };
  running?: boolean;             // at least one active executable leaf
  executing?: boolean;           // native run has not ended, even between leaves
  message?: string;
}
```

语义令牌包括 `cmd fn flag path str var subst kw op num comment chip
badge secret`。内嵌的 `language` 片段已带语义样式；Tern 不再运行第二个高亮器。关闭颜色时保留 chip/效果和执行强调，不添加语法颜色。`fullLength` 明确披露被截断的保留变量值。效果注释是启发式的，不是安全保证；远程 SSH 内部绝不会得到虚构的执行结果。

### 事件

控件以**shell 节点 id** 发出普通的 TSP action：

```json
{"ev":"action","id":"cmd","act":"shell-viz","value":"view:raw"}
```

| 值 | 操作 |
| --- | --- |
| `view:raw`、`view:pseudo` | 切换表示 |
| `play`、`pause`、`step`、`reset`、`live` | 仅检查器/高级回放 |
| `speed:0.5`、`speed:1`、`speed:2`、`speed:4` | 回放时间戳倍率 |
| `seek:42` | 应用 42 条保留记录；更新 `replayEpoch` |
| `select:0:0:31`、`expand:0:0:31` | 显式的 chip/注释/行号栏操作，绝非普通代码点击；带 `steps` 时，在任何片段上点击或按 Enter/Space 会选择其执行节点 |

高级 seek 滑块没有可见计数器；Left/Right 步进，Home 重置，End 回到实时。没有保留历史时，回放以明确原因被禁用。生产者的偏好保持权威；没有本地伪造回放。

**子节点：** 无。

**样式：** `.sf-shell-toolbar`、`.sf-shell-view-toggle`、`.sf-shell-replay`、
`.sf-shell-seek`、`.sf-shell-panes.split`、`.sf-shell-original`、
`.sf-shell-visual`、`.sf-shell-row`、`.sf-shell-line`、`.sf-shell-segment`、
`.sf-shell-segment.active`、`.sf-shell-trail`、`.sf-shell-playhead`、
`.sf-shell-node-select`、`.sf-shell-annotations`、`.sf-shell-annotation`、
`.sf-shell-output`、`.sf-shell-details.open`；step 模式：`.sf-shell.sv-steps`、
`.sv-step[data-exec]`、`.sv-step-hover`、`.sv-focus`。语法使用现有的 `.tk-*` 颜色。

### fixture 交互

`lib/term/tests/fixtures/tsp/shell.json` 覆盖 Raw/Pseudo、紧凑头部、显式回放检查器、分屏/悬停、赋值者移动/回退、未编译空隙，以及快速完成/修补/稳定/重置尾迹。以浅色/深色在 360px 和 960px 渲染，也包含减弱动效。验证：单一头部行、无事件计数器、普通代码点击/拖动复制、显式 chip/注释与检查器行号栏激活，以及源 LF 间距不重复。尾迹场景使用 0/200/300/499/500ms 的 UI 时钟偏移：修补不得重启衰减，历史挂载、减弱动效和显式 seek 不得重播古老的尾迹。

## `diff`

绘制一个两侧都带单词级强调和语法高亮的 diff。它不绘制自己的头部：把它放进一个头部指名文件的 `card`。在 `card` 内它贴边放置（没有自己的描边或背景）。无改动的 diff 显示"No changes"。

**构造它：** `tern.ui.diff(text, path)`（参见 [UI 构造器](/notes/tern/reference/ui/#text-and-code)），或 `tern.ui.node("diff", { hunks = …, path = …, mode = "split" })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | 无 | 统一 diff：`@@ -a,b +c,d @@` hunk。`diff --git`、`---`/`+++` 和 `index` 头会被容忍并用于指名文件。完全没有 hunk 头的文本读作一个由 `+`/`-`/空格行组成的 hunk |
| `hunks` | `{oldStart?, newStart?, lines}` 列表 | 无 | 直接给出的 hunk；是列表时优先于 `text`。`oldStart`/`newStart` 默认 `1`；`lines` 是以 `+`、`-` 或空格开头的字符串（其他行，以及空行，整体读作上下文）。以 `\` 开头的行（`\ No newline at end of file`）被跳过 |
| `path` | string | 头部指名的文件 | `lang` 缺失时选择语法。不绘制 |
| `lang` | string | 无 | 按语言名选择语法；优先于 `path` |
| `mode` | `"unified"` \| `"split"` \| `"auto"` | `"auto"` | `unified`：单列，每行编一次号（被删行用旧号，其余用新号）。`split`：旧 \| 新并排，未配对行的缺失一侧留白。缺省、`auto` 或其他任何值：随用户设置 |
| `stream` | bool | `false` | diff 仍在到达：在"Edits"设置下保持统一视图，直到 `stream` 关闭，然后若放得下则并排，因此迟到的长行不会翻转布局。类似 `md` 的 `stream` |
| `wrap` | bool | `true` | `true`：长行在其行（或其半）内、在其文本之下换行。`false`：每行保持一行高，各行一起横向滚动（在 diff 上横向滚动滚轮或 Shift+滚轮）：一个偏移量移动每一行的文本，包括 split 的两半，而行号和标记不动。滚动停在最宽一行的末尾 |

**"Edits"设置。** 对 `unified` 和 `split` 之外的任何 `mode`，由 Tern 的"Edits"设置决定：Inline（默认）绘制统一视图；Split 在块宽于 112 格、且每一半都容得下最长一行而不换行（并且 diff 不再处于 `stream`）时并排绘制，否则统一视图，并随宽度变化重新决定。显式的 `mode` 优先于设置。[Markdown diff 围栏](#md)不使用该设置。

超过 4,096 字节的行按 [`code`](#code) 的方式截断，其提示语包括在内。

配对的行（一次改动中的第 i 个 `-` 和第 i 个 `+`）在变化的词上得到单词级强调（`.sf-em`），除非任一行超过 1000 字节，或两侧几乎被全部重写。hunk 之间有一个折叠行，写着 `⋯ N unchanged lines`（间隔未知时只有 `⋯`），以及下一个 hunk 的 `@@` 头中的外层函数；第一个 hunk 的头文本不绘制。在缩进 2 格或更多的增删行上，淡淡的前导线沿着前导空白标出每个缩进单位（制表符按制表位，4 空格的倍数按 4 格，否则 2 格）。超过 64 行的 diff（按所示布局）把行放进每 64 行一组的 `div.sf-dgrp`，只在视口附近布局（在此之前每组以其行的估计高度占位）。

**制表符宽度设置。** 这里的制表符，以及 [`code`](#code)、Markdown 代码和 [`ansi`](#ansi) 输出中的制表符，每 N 列停一次，N 为 Tern 的"Tab width in replies"设置（默认 3）。

**子节点：** 无（会被忽略）。

**事件：** 自身没有；`actions` 与任何节点上一样有效。

**样式：**

```html
<!-- `wrap = false` adds .nowrap and --sf-dx (the sideways offset); each .sf-dt then holds its text in a span.sf-dx -->
<div class="sf sf-diff split" data-id="…" style="--sf-gw:…">
	<div class="sf-diff-body">
		<div class="sf-dsep">⋯ 12 unchanged lines<span class="fn">fn main()</span></div>
		<!-- unified -->
		<div class="sf-dl del"><span class="sf-dg">4</span><span class="sf-dm">-</span><span class="sf-dt">let x = <span class="sf-em">1</span>;</span></div>
		<!-- split -->
		<div class="sf-dr">
			<div class="sf-dl half del">…</div>
			<div class="sf-dl half add">…</div>
		</div>
		<!-- over 64 rows: the rows in groups of 64 -->
		<div class="sf-dgrp" style="content-visibility:auto;contain-intrinsic-height:auto …px">…</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-diff`、`.sf-diff.split`、`.sf-diff.nowrap`（不换行） |
| 主体 | `.sf-diff-body`（内部，可能变化） |
| 空 | `.sf-diff-empty`（内部） |
| 长 diff 的行组 | `.sf-dgrp`（内部，只在视口附近布局） |
| hunk 之间的折叠行 | `.sf-dsep`、`.sf-dsep .fn`（内部） |
| 一行 | `.sf-dl.ctx`、`.sf-dl.add`、`.sf-dl.del`（内部） |
| split 行与两半 | `.sf-dr`、`.sf-dl.half`、空白一侧为 `.nil`（内部） |
| 行号、标记、文本 | `.sf-dg`、`.sf-dm`、`.sf-dt`（内部） |
| 不换行、侧移的文本 | `.sf-dx`（内部；`.sf-dt` 是它的裁剪） |
| 变化的词 | `.sf-dl.add .sf-em`、`.sf-dl.del .sf-em` |
| 缩进前导线 | `.sf-dt.ind`、不换行的 `.sf-dx.ind`（内部） |
| 令牌 | `.tk-*` |

变量：`--sf-gw`、`--sf-dx`（不换行时的侧移偏移）、`--ok`（新增）、`--bad`（删除）、`--bg-4`、`--l1`、`--l2`（缩进前导线）、`--t4`、
`--sf-cw`、`--sf-tab`、`--sf-shade`（空白一侧）、`--ind`/`--ind-unit`（内联设置在 `.sf-dt.ind` 上）、
`--tk-*`。

```lua
local ui = tern.ui

local change = ui.diff(state.patch, "src/app.lua")
return ui.card({ ui.path("src/app.lua", state.cwd) }, { change })
```

同一补丁在 card 之外以两种方式绘制：

```lua
local patch = [[
@@ -3,4 +3,4 @@ function start(cfg)
 local port = cfg.port
local host = cfg.host
 log("on " .. port)
return serve(host, tls)
@@ -20,2 +20,3 @@ return {
 start = start,
stop = stop,
 }]]
return ui.col({
	ui.node("diff", { text = patch, path = "src/app.lua", mode = "unified" }),
	ui.node("diff", { text = patch, path = "src/app.lua", mode = "split" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-diff.light.png" srcset="../figures/elements-text-diff.light.png 2x" alt="同一个双 hunk 的 Lua diff，统一视图带新旧行号、变化的词着色；并排视图分为新旧两列，新增行的一侧留白；hunk 之间的折叠行写着 13 unchanged lines, return {">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-diff.dark.png" srcset="../figures/elements-text-diff.dark.png 2x" alt="同一个双 hunk 的 Lua diff，统一视图带新旧行号、变化的词着色；并排视图分为新旧两列，新增行的一侧留白；hunk 之间的折叠行写着 13 unchanged lines, return {">
<figcaption><code>mode = "unified"</code>（上）与 <code>mode = "split"</code>（下）。配对的行只给变化的词着色。</figcaption>
</figure>

## `ansi`

在迷你终端中绘制原始程序输出：SGR 颜色和样式、OSC 8 超链接、`\r` 和 `\b`。输出按块的宽度换行，并在宽度变化时重排；裸 `\n` 移到下一行的开头，如同 pty 所为。连续超过两个空行显示为两个（只含颜色或 `\r` 的行算空行）。块的高度与其输出一样高，但只有视野内的行（两侧各加 24 行）被绘制。ANSI 颜色来自终端主题（`--ansiN`）；背景是透明的。

字面制表符推进到下一个制表位。拖入制表符的空白区域会选中整个制表符并复制一个 `\t`；真实的空格仍可单独选择。普通终端面板保留它们自己的制表位。

只有增长的文本（一个 `text append`，或 `text` 获得了一个后缀的视图）只喂入新的尾部；任何其他变化都让终端从头开始。

**构造它：** `tern.ui.ansi(text)`（参见 [UI 构造器](/notes/tern/reference/ui/#text-and-code)），或 `tern.ui.node("ansi", { text = out, follow = true, preview = { lines = 8 } })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 输出，带转义序列 |
| `cols` | integer | 无 | 最大列数：块更宽时按这个宽度换行 |
| `preview` | `{lines = N}` | 无 | 在渐隐之下限制到 N 行，带一个就地展开它的按钮（"Show less"再次折叠）。前 N 行下方是"K more lines"，或带 `follow` 时最后 N 行上方是"K earlier lines"（"1 earlier line"）。新的 `preview` 值会重置展开。在可折叠的 card、section 或 tool 内部，它只在该面板收起时生效，按钮改为显示"Expand"并打开它（见下文） |
| `follow` | bool | `false` | 让尾部保持在视野内。带 `preview` 时，钳制显示尾部。带 `max.h` 约束时，块保持滚动到底部，直到用户滚离底部，用户滚回底部后再次跟随 |
| `max` | `{h = …}` | 无 | 通用尺寸约束。在 `ansi` 上，`max.h`（`"10lines"`）让块垂直滚动（`.scroll`）而不是裁剪 |

在 OSC 8 链接上 ⌘-click 打开它（在"Open links with"普通点击设置下，普通点击也打开，除非按住 ⇧，或这次点击结束了一次选择）。

鼠标像在终端里一样选择输出：拖动从按下处逐行选择单元格；双击选择一个词，三击选择一行，⇧-click 扩展选区。Tern 的复制（Copy 快捷键、上下文菜单的 Copy、选中即复制）取所选文本，每个输出行以一个换行结尾，行文本之后的空白单元格不包含在内。在其他任何地方按下都会结束选区。

**子节点：** 无（会被忽略）。

在可折叠的 card、section 或 tool（树上最近的一个）内部，该折叠面板展开时预览让位：块整体显示、按钮隐藏。面板收起时，按钮打开它（`toggle` 事件，如同点击头部），而不是只展开这个块。

**事件：** 自身没有；`actions` 与任何节点上一样有效。更多按钮是 Tern 的本地状态。

**样式：**

```html
<div class="sf sf-ansi scroll" data-id="…">
	<div class="sf-term-clip clamped fade-bottom" style="--sf-clip:…">
		<div class="tv-mini">…</div>
	</div>
	<button class="sf-ansi-more" title="Show all output" aria-expanded="false">12 more lines<svg class="ico chev">…</svg></button>
</div>
<!-- a tail preview (`follow`): the button, with .tail, comes before the clip -->
<div class="sf sf-ansi" data-id="…">
	<button class="sf-ansi-more tail" title="Show all output" aria-expanded="false">12 earlier lines<svg class="ico chev">…</svg></button>
	<div class="sf-term-clip clamped fade-top" style="--sf-clip:…">…</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-ansi` |
| 滚动（`max.h`） | `.sf-ansi.scroll` |
| 裁剪 | `.sf-term-clip`、`.sf-term-clip.clamped`、`.fade-top`（跟随尾部）、`.fade-bottom`（内部，可能变化） |
| 终端 | `.tv-mini`（内部） |
| 更多/更少按钮 | `.sf-ansi-more`、`.sf-ansi-more.open`（已展开）、`.sf-ansi-more.tail`（尾部预览的按钮，位于裁剪之前）、`.sf-ansi-more.sf-hidden`（内部） |

变量：`--sf-clip`（钳制高度）、`--sf-lh`、来自终端主题的 `--ansi0`…`--ansi15`。

```lua
local ui = tern.ui

local log = ui.ansi(state.output)
log.p.follow = true
log.p.max = { h = "12lines" }
return { main = ui.col({ ui.text("Build output"), log }) }
```

一次失败构建的预览：八行 SGR 着色的输出、一个 OSC 8 链接，钳制到七行。

```lua
local E = "\27"
local out = table.concat({
	E .. "[1;32m   Compiling" .. E .. "[0m tern-core v0.9.2",
	E .. "[1;32m   Compiling" .. E .. "[0m tern-ui v0.9.2",
	E .. "[1;33mwarning" .. E .. "[0m" .. E .. "[1m: unused variable: `port`" .. E .. "[0m",
	"  " .. E .. "[34m-->" .. E .. "[0m src/server.rs:42:9",
	E .. "[1;31merror[E0308]" .. E .. "[0m" .. E .. "[1m: mismatched types" .. E .. "[0m",
	"  " .. E .. "[34m-->" .. E .. "[0m src/app.rs:17:5",
	E .. "[2mFor more information, see" .. E .. "[0m "
		.. E .. "]8;;https://doc.rust-lang.org/error_codes/E0308.html" .. E .. "\\E0308" .. E .. "]8;;" .. E .. "\\",
	E .. "[1;31merror" .. E .. "[0m: could not compile `tern-ui`",
}, "\n")
return ui.node("ansi", { text = out, preview = { lines = 7 } })
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-ansi.light.png" srcset="../figures/elements-text-ansi.light.png 2x" alt="终端颜色的 Cargo 输出：绿色的 Compiling 行、黄色 warning、红色 error、蓝色箭头；第七行渐隐于一个 1 more line 按钮之上">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-ansi.dark.png" srcset="../figures/elements-text-ansi.dark.png 2x" alt="终端颜色的 Cargo 输出：绿色的 Compiling 行、黄色 warning、红色 error、蓝色箭头；第七行渐隐于一个 1 more line 按钮之上">
<figcaption>颜色来自终端主题。不带 <code>follow</code> 时，预览保留前几行，在底部渐隐。</figcaption>
</figure>

## `rows`

迁移后备：程序已经为终端渲染好的行，按恰好 `cols` 列显示，不重排，每行都显示（连续空行封顶为两行，与 `ansi` 相同），角落里有一个用于调试的暗色 `fallback` 标记。它为正在迁移到协议的程序而存在；插件应优先选择 `ansi`，后者会重排。

**构造它：** `tern.ui.node("rows", { lines = { … }, cols = 80 })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `lines` | 字符串列表 | `{}` | 各行，带转义序列；非字符串被跳过 |
| `cols` | integer | `80` | 以列计的精确宽度 |

**子节点：** 无（会被忽略）。

**事件：** 自身没有；`actions` 与任何节点上一样有效。

**样式：**

```html
<div class="sf sf-rows" data-id="…">
	<span class="sf-rows-mark" title="Fallback rows (3)" aria-label="Fallback rows (3)">fallback</span>
	<div class="sf-term-clip"><div class="tv-mini">…</div></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-rows` |
| 标记 | `.sf-rows-mark`（内部，可能变化） |
| 裁剪、终端 | `.sf-term-clip`、`.tv-mini`（内部） |

```lua
return tern.ui.node("rows", { lines = { "\27[1mname\27[0m  size", "a.txt     12" }, cols = 40 })
```

## `math`

用与 `md` 数学相同的引擎排版一个 TeX 公式：默认行内，或作为块级显示。

**构造它：** `tern.ui.node("math", { text = "e^{i\\pi} + 1 = 0", display = true })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | TeX，不带定界符 |
| `display` | bool | `false` | 块级样式，作为一个在节点宽度中居中的块。块级数学丢弃空行（它们会结束该块）；行内数学只有一行（换行按空格处理），并位于节点开头 |

排版不出来的公式以 `code.math-err` 显示其源码，错误作为标题。

**子节点：** 无（会被忽略）。

**事件：** 自身没有；`actions` 与任何节点上一样有效。

**样式：**

```html
<div class="sf sf-math display" data-id="…">
	<div class="md">
		<div class="math-display" data-tex="…"><svg>…</svg></div>
	</div>
</div>
<!-- inline: <div class="md"><p><span class="math" data-tex="…"><svg>…</svg></span></p></div> -->
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-math`、`.sf-math.display` |
| 公式 | `.sf-math .math`、`.sf-math .math-display`（内部，可能变化） |
| 失败的公式 | `.sf-math code.math-err`（内部） |

svg 以 `currentColor` 绘制，内部元素把它设为 `--t1`（`.md`，对块级数学则是 `.math-display`），因此 `.sf-math` 自身上的 `color` 传不到它。用 `.sf-math :is(.math, .math-display) { color: … }` 给公式重新着色。

```lua
local ui = tern.ui

return ui.col({
	ui.text("The identity:"),
	ui.node("math", { text = "e^{i\\pi} + 1 = 0", display = true }),
	ui.node("math", { text = "\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-text-math.light.png" srcset="../figures/elements-text-math.light.png 2x" alt="文本 The identity:，然后居中显示为块级数学的 e to the i pi plus 1 equals 0，然后左缘处的一个行内求和公式">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-text-math.dark.png" srcset="../figures/elements-text-math.dark.png 2x" alt="文本 The identity:，然后居中显示为块级数学的 e to the i pi plus 1 equals 0，然后左缘处的一个行内求和公式">
<figcaption>一个块级公式（居中）和一个行内公式（text 样式：极限与求和号并排，小号分式）。</figcaption>
</figure>
