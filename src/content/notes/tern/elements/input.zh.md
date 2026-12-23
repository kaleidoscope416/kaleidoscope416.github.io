---
title: "输入框与按钮"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/input"
published: true
---

有两类控件绘制一个文本由程序持有的文本框：`editor` 用于多行文本（一个撰写器、一个消息框、一段代码草稿），`input` 用于单行文本（一个过滤器、一个表单字段），它还可以携带图标、井（wells）、按钮和一个步进器。Tern 绘制文本、插入符、选区和装饰，它从不亲自编辑文本。按键到达你的程序，你的程序以新的 `text` 和 `cursor` 属性回应。`otp` 以同样的方式绘制一次性验证码，每个字符一个格子。

其他控件持有的是一个值而不是文本：`select` 从一组选项中挑选一个，`calendar` 和 `date` 挑选某一天或一个区间，`slider` 沿轨道设定一个数字，`switch` 打开或关闭一个设置。它们都是仅指针操作的：一次点击立即显示其结果并发送一个事件，按键留给你的程序，你的下一个属性胜过用户的挑选。`button` 是它们旁边的动作：Tern 自己的按钮外观，并为执行相同动作的按键显示键帽；`buttons` 把几个按钮作为一个控件绘制。`field` 为其中任意控件包上一个标签、帮助文字和错误提示。

| 类型 | 构建器 | 绘制 |
| --- | --- | --- |
| [`editor`](#editor) | `tern.ui.node("editor", …)` | 一个多行字段：软换行、可选的行数上限、代码高亮 |
| [`input`](#input) | `tern.ui.node("input", …)` | 一个横向滚动的单行字段，朴素样式或带图标、井、按钮和步进器的边框样式 |
| [`otp`](#otp) | `tern.ui.node("otp", …)` | 一次性验证码，每个字符一个格子：分离的格子、连成一个的字段或下划线 |
| [`select`](#select) | `tern.ui.node("select", …)` | 从菜单中挑选的值：一个字段、一个安静的触发器或可搜索的组合框 |
| [`calendar`](#calendar) | `tern.ui.node("calendar", …)` | 一个月历网格，或周条旁边的预设，用于挑选某一天或一个区间 |
| [`date`](#date) | `tern.ui.node("date", …)` | 一个在其下方弹出月历的日期字段 |
| [`slider`](#slider) | `tern.ui.node("slider", …)` | 沿轨道拖动的一个值，或一个区间 |
| [`switch`](#switch) | `tern.ui.node("switch", …)` | 一个开/关设置：设置行、紧凑开关或 Off \| On 分段控件 |
| [`button`](#button) | `tern.ui.button(text, props?)` | 一个按钮：标签、图标、键帽、变体和尺寸 |
| [`buttons`](#buttons) | `tern.ui.node("buttons", …, buttons)` | 作为一个控件绘制的按钮组：合并、拆分或工具栏井 |
| [`field`](#field) | `tern.ui.node("field", …, controls)` | 一个带标签的表单行：标签、控件，以及帮助或错误提示 |

只有 `button` 有自己的构建器；其余的请用 [`tern.ui.node`](/notes/tern/reference/ui/#node)。`tern.canvas` 拒绝这两种文本框：类型为 `editor` 或 `input`（或 `image`）的画布节点会报错 `canvas kind "editor" is not supported`。请在块的视图中使用它们。

## 文本归程序所有

一个字段是你状态的图像。在你的视图发送新的 `text` 之前，输入的任何内容都不会改变它：

1. 在你的块的窗格拥有焦点时，用户按下一个键。该键进入你的块的 `key` 处理器（见 [块](/notes/tern/guides/blocks/#keys-and-paste)），绝不会作为 DOM 事件发给字段。
2. 你的处理器修改你的状态（插入字符、移动光标）然后返回。
3. 你的下一次 `view` 返回带新 `text` 和 `cursor` 的字段；Tern 重绘发生变化的文本段，并让插入符保持在视野内。

偏移量（`cursor`、`anchor`、`decor` 的边界）是 **UTF-16 代码单元**，与 JavaScript 字符串一致。在 Luau（字符串按字节计）中需要转换：ASCII 文本两种方式偏移量相同；对其他文本按 UTF-16 单位计数（`utf8.codepoint` 高于 `0xFFFF` 的计 2）。落在代理对内部的偏移量向下取整到它所拆开的那个字符；超过末尾的偏移量收敛到末尾。

## 焦点与插入符

插入符是一条 2 px 的光柱（`span.sf-caret`），不占空间。它出现在每一个字段上，呈暗淡状态（`opacity: 0.3`），`readonly` 的字段除外；只有在拥有面板**焦点**的字段上它才以全强度闪烁（已聚焦的 `readonly` 字段也会显示它）。焦点是 TSP 的 `focus` 帧操作（`["focus", id]` 或 `["focus", null]`）；它指名拥有插入符和输入法（IME）的节点。视图差异从不发送它，因此一个块要用原始操作来设置它：

```lua
cx:frame({ { "focus", "main.query" } })
```

`id` 是节点在视图中的 id（`main` 的键为 `query` 的子节点就是 `main.query`；见[块](/notes/tern/guides/blocks/)）。原始操作绕过差异，焦点会保持到另一个 `focus` 操作改变它为止。给字段一个稳定的 `key`，这样它的 id 就不会移动。在已聚焦的字段上，节点会得到 `.focused`（一个强调环），插入符会闪烁；在减弱动效下、在隐藏的窗格中以及在没有输入过的窗格中它保持静止（祖先节点上的 `.sf-still`、`.sf-paused`、`.sf-unfocused`）。

焦点只决定哪个字段显示活动插入符。无论哪个字段获得焦点，按键仍然进入你的 `key` 处理器；请按你自己的状态来路由它们（在状态中保留已聚焦字段的 key，挨着它的文本）。

在不是焦点的字段中（且不是 `readonly`）进行一次主点击，会发送一个 `focus` 事件而不是放置插入符：

```lua
ev = { ev = "focus", id = "main.query" }
```

回应它时把你自己的焦点移过去并发送 `focus` 操作，或者忽略它（一个模态覆盖层可能想保留按键）。在已聚焦字段中的点击只有在本机编辑开启时（见下文）才会放置插入符：对块而言，只有选择加入 `edit` 特性的块才会。

### 在触摸屏上结束输入

在触摸屏上（iPhone 应用、手机浏览器）键盘是用户自己的：手指触碰字段会唤起键盘，点按任何不接受输入的地方会收起键盘。一次触碰是否保留键盘是在手指落下的那一刻决定的，任何人都还不知道这次触碰是点按、长按还是拖动。

让没有任何字段保持焦点的 `focus` 操作会结束输入：`["focus", null]`，或一个不是 `editor` 或 `input` 的节点（`"main"`）。如果用户正在往你的块的窗格里输入，Tern 会放开字段并且键盘落下，就像在字段外点按了一样。它会统计每一个这样的操作，即使焦点本来就已为空，所以你可以在回应任何事件时发送它。在桌面上，或当用户没有在你的窗格中输入时，它只会移动插入符。

这样文字就能在键盘下方滚动，又在点按时收起键盘，正如聊天应用的做法。当你的某个字段拥有焦点时，在文字后面放一个透明的 `editor`（`position: absolute`、`opacity: 0`、文字 `pointer-events: none`）。对文字的拖动就会落在字段上，因此键盘保持升起而文字滚动且不发送事件。一次点按会先发送字段后面的字段的 `focus`，然后是其容器的点击（给容器 `actions = { click = "dismiss" }`）；回应那次点击时发送 `["focus", null]`。当没有任何东西拥有焦点时不要把这个字段画出来：点按一个字段会在手指抬起时唤起键盘，先于你的回应把它降下。

```lua
if ev.ev == "action" and ev.act == "dismiss" then -- the text's holder
	s.focus = nil
	cx:frame({ { "focus", tern.json.null } })
end
```

一次删去了已聚焦字段的渲染会清除焦点但不结束输入，一个 `modal` 覆盖层也是。请发送该操作。

## 本机编辑、`edit` 与 `undo`

TSP 允许终端在绘制的文本之上维护它自己的选区（⇧ 加方向键、⌘A、⌘C、拖动），对它施加编辑并以 `edit` 事件的形式发送（`{ev = "edit", id, from, to, text, cursor, len}`，用 `text` 替换 `from..to`，插入符在 `cursor`，`len` 是计算它时所依据的文本长度），并把 ⌃Z 作为 `undo` 事件接收（`{ev = "undo", id}`）。针对 `typo` 装饰的拼写检查上下文菜单也以 `edit` 事件回应。

Tern 只对 `hello` 列出 `edit` 特性（以及用于 ⌃Z 的 `undo`）的程序开启这些，只在没有 `mode` 且非 `readonly` 的字段上，并且只在用户的“设置 › 终端 › 本机撰写编辑”（Settings › Terminal › Native composer editing）开启时。一个块在其定义的 `features`（[`BlockDef`](/notes/tern/reference/api-host/#blockdef)）中列出这些特性；没有它们时（默认情况）：

- 每一个键，包括 ⇧ 方向键、⌘A 和 ⌃Z，都会到达你的 `key` 处理器；
- 没有本机选区：请用 `anchor` 自己绘制一个；
- 不会收到 `edit` 或 `undo` 事件，在已聚焦字段中的点击什么也不做，`typo` 上下文菜单也不提供猜测。

选择加入的块在其 `event` 处理器中应用 `edit` 事件：

```lua
tern.block.define("notes", {
	features = { "edit", "undo" },
	-- init, view, key …
	event = function(state, ev)
		if ev.ev == "edit" and ev.len == utf16_len(state.text) then
			state.text = splice16(state.text, ev.from, ev.to, ev.text)
			state.cursor = ev.cursor
		elseif ev.ev == "undo" then
			undo(state)
		end
	end,
})
```

（`utf16_len`、`splice16` 和 `undo` 是你自己的：偏移量是 UTF-16，如上所述。）开启 `edit` 后，在已聚焦字段中的点击会发送一个替换不了任何东西、只移动插入符的 `edit`（`from == to`、`text = ""`），拖动或双击、三击会形成选区，↑/↓ 在绘制的行之间、⌘←/⌘→ 到达绘制行的行首行尾，也以移动插入符的 `edit` 形式到达。⌘⌫ 和 ⌘⌦（到绘制行的行首或行尾）以及 ⌥⌫ 和 ⌥⌦（一个词；在 PC 键盘上是 Ctrl+Backspace 和 Ctrl+Delete）以一次用 `""` 替换它们所删内容的 `edit` 到达。当 Tern 的选区显示时，输入、删除和剪切用一个 `edit` 替换它。其余一切仍然到达 `key`：在没有选区时的输入、⌫ 和 ⌦，第一行上的 ↑ 和最后一行上的 ↓，Enter、Tab 和 Escape。

复制和剪切把选中的文本按绘制原样放到剪贴板上。选区内带 `blob` 的 `decor` 区段也会以那张图像的形式进入剪贴板：剪贴板的 HTML 保存文本，并把图像放在该区段的位置上（一个 `data:` URL），且当该区段单独成选区（除去空格）时，还会为可粘贴图片的应用复制图像本身。一个其文本是撰写器 `attachments` 行中 `kind = "paste"` 卡片 `head` 的 `decor` 区段，会以那张卡片的 `expansion`（它所代表的文本）复制。

开启 `edit` 后，点击这样一张 `actions` 含有 `click = "edit"` 的卡片，或在编辑器中点击它的区段，会在 Tern 的草稿编辑器中打开该区段 `plain` 保存的文本。带着改动关闭它会为该卡片发送一个 `change`，其 `value` 是新文本（用户清空时为空）：替换附件的文本，或者为空值时删除附件。

在触摸屏上（iPhone 应用），在已聚焦字段中长按的手指是字段自己的（不是窗格的）上下文菜单。开启 `edit` 后，长按会把插入符移动到手指下（除非 Tern 的选区显示着），继续拖动会让插入符随手指在文本中移动，每一次移动都是一个移动插入符的 `edit`。不拖动地抬起手指会打开字段自己的菜单：粘贴，以及在 Tern 的选区上的剪切和复制、全选（Select All）作用于文本，这些都需要 `edit`（没有它菜单只提供粘贴）。菜单的某一项被点击后，字段保留按键且键盘重新升起。字段自己的 `menu` actions 不改变这一点。

## 输入法（IME）

Tern 在它自己的隐藏文本区里合成 IME 输入，并把合成窗口放在已聚焦字段的插入符处（放置输入法所依据的正是插入符元素），然后把合成的文本作为输入文字提交给程序。字段必须是 `focus`，合成才会出现在它的插入符处。一个块的 `key` 处理器像接收打字一样接收提交的文本：每个字符一个键，各自带 `text`。

## `editor`

一个多行字段。文本软换行（`white-space: pre-wrap`，可在任意位置断行），因此长行从不横向滚动；`nowrap` 则裁剪长行，就像终端行一样。没有 `maxLines` 时它随文本生长；设置 `maxLines = N` 时它长到 N 行然后在自身内部滚动，每帧之后让插入符保持在视野内（聊天撰写器 `omp.editor*` 超过 12 行才滚动，或在矮窗格中更早）；`topline` 把滚动交到程序手里（该行位于顶端，插入符不再推动它）。`gutter` 区段（行号、标记）绘制在每行的开头，`virt` 区段（内联提示、诊断）绘制在每行的末尾；它们与文本一起布局但不是文本的一部分，所以 `cursor`、`decor` 和本机编辑从来看不到它们。带 `lang` 时，文本是代码：Tern 的高亮器在后台为它着色（被编辑的行在新颜色落地前保留旧颜色，因此打字从不闪回素色），字段添加 `.code`。每个面板本来就以等宽字体绘制，所以 `lang` 改变的是颜色，不是字体。

**构建它：** `tern.ui.node("editor", { text = …, cursor = … })`。

对程序持有的代码视口，发送整个文本，并以逻辑行索引 `gutter` 和 `virt`（每个条目是一个字符串或一个区段数组）：

```lua
tern.ui.node("editor", {
	text = "local answer = 42\nprint(answer)\n",
	cursor = 6,
	lang = "lua",
	highlight = false,
	decor = { { from = 6, to = 12, s = "syntaxVariable" } },
	gutter = { "1 │ ", "2 │ ", "3 │ " },
	virt = { "  : number", "", "" },
	nowrap = true,
	maxLines = 2,
	topline = 1,
})
```

`topline` 是从零起算的；发送前把从一起算的缓冲区行号转换过来。在 `followCursor = false` 时省略 `topline` 会保留现有的滚动而不固定某一行。`decor`、`gutter` 和 `virt` 中的颜色使用与普通文本相同的区段记号。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 文本。主文本：只追加的差异发送一个追加操作 |
| `cursor` | number (UTF-16) | 文本末尾 | 插入符位置。收敛到文本内 |
| `anchor` | number (UTF-16) 或 nil | nil | 选区锚点；选区是 `anchor`..`cursor`，先后皆可；相等或 nil 时无选区 |
| `decor` | `{ {from, to, s, fx?, blob?} }` | `{}` | 装饰：UTF-16 区段 `from`..`to` 以区段记号 `s` 设置样式（空格分隔，见[文本](/notes/tern/elements/text/)）；`fx` 是一个区段效果（`shimmer`、`pulse`）；`blob` 是你发送过的图像 blob 的 id（如 [`image`](/notes/tern/elements/data/#image)），该区段代表它，比如绘制成一个记号的附件：复制该区段就复制图像（[本机编辑](#native-editing-edit-and-undo)）。空区段被忽略；重叠的条目按顺序合并记号。`typo` 标记一个拼写错误 |
| `ghost` | string | `""` | 绘制在插入符之后右侧的暗淡内联补全后缀 |
| `placeholder` | string 或 spans | `""` | 在 `text` 为空（且没有 `ghost`）时显示的暗淡文本；区段记号可为它设置样式（`em` 表示斜体）。它的纯文本也是 `aria-placeholder` |
| `prompt` | spans | 无 | 第一行之前的区段（`> `，一个 shell 提示符） |
| `mode` | string | 无 | 一个 vim 模式标签：在模式徽章中显示它（`title` 为 `Mode: <label>`），并在字段和徽章上设置 `data-mode`（小写）；关闭本机编辑。徽章是一个中性药丸；`insert` 徽章染上强调色。插入符在每种模式下都保持光柱 |
| `lang` | string | 无 | 文本是这种语言的代码：除非 `highlight` 为 false 否则高亮，`.code` |
| `highlight` | boolean | `true` | 设为 false 以使用你程序的 `decor` 颜色而不用 Tern 的语法高亮器，同时保留 `lang` 的代码呈现 |
| `readonly` | boolean | `false` | 不可编辑：除非已聚焦否则隐藏插入符，默认光标，`aria-readonly`，点击不发送 `focus` 事件，没有本机编辑，没有 `send` |
| `sendable` | boolean | `false` | 拥有者接受进入该字段的一次性原子 `send`（[发送](/notes/tern/protocol/input/#native-editing)，需要 `send` hello 特性）。Tern 丢弃发往不是 `sendable: true` 或是 `readonly`、`disabled`、`hidden` 的字段的 `send`。插件块不声明 `send`，所以从块中它没有效果 |
| `typeahead` | boolean | `false` | 你还读不到输入：只要它被设置且字段拥有焦点，Tern 就会把输入其中的文字保存起来，绘制在插入符处（`span.sf-ed-ahead`），并在你清除它之后把文字按输入内容写入 pty（[预输入](/notes/tern/protocol/input/#typeahead)）。带 `mode` 或 `readonly` 时无效果 |
| `hold` | string[]（键名） | 无 | 在字段拥有焦点时，这些键的长按你听得到，以 `hold` 事件的形式，按 Tern 的 `keybinds` 命名方式命名（`space`、`shift+space`）；它们从不自动重复（[按住一个键](/notes/tern/protocol/input/#holding-a-key)，需要 `hold` 终端特性） |
| `maxLines` | number | 无 | 把高度限制在 N 行（`.sf-ed-scroll` 上的 `--sf-ed-lines`，`calc(N * var(--sf-lh))`）并在内部滚动；添加 `.capped`。`0` 或缺省：无限制 |
| `nowrap` | boolean | `false` | 长行像终端行一样被裁剪而不是软换行（`white-space: pre`）；添加 `.nowrap`。设置了行数上限的字段仍会纵向滚动 |
| `topline` | number（0 起算的行） | 无 | 程序持有滚动：该行位于顶端，插入符不再滚动字段。缺省：Tern 让插入符保持在视野内（配合 `maxLines`） |
| `followCursor` | boolean | `true` | 设为 false，插入符移动时不动滚动。给出了 `topline` 时它始终是权威的，与本开关无关 |
| `gutter` | `{ TspText }`（每行一个） | `{}` | 共享的、不换行的行槽列中的区段，对齐到每个逻辑行的第一个视觉行，即使文本换行（`span.sf-ed-gutter`，`aria-hidden`）。最宽的条目决定该列宽度。不是 `text` 的一部分；缺失的条目什么也不画 |
| `virt` | `{ TspText }`（每行一个） | `{}` | 绘制在每行末尾的行尾区段（`span.sf-ed-virt`），用于内联提示和诊断；最后一行的条目也会绘制。不是 `text` 的一部分；缺失的条目什么也不画 |
| `variant` | `"well"` \| `"field"` | 有 `buttons` 时为 `"field"`，否则 `"well"` | `field` 用 kit 的文本字段外观给编辑器加边框（见[附加件](#addons)） |
| `buttons` | `{ Button }` | 无 | 编辑器右下角的按钮，默认样式是安静的圆角图标：一个提示词输入框的 Attach 和 Send（见[附加件](#addons)） |
| `aria` | string | `"Message"` | 可访问名称（公共属性） |

公共属性（`role`、`tone`、`hidden`、`grow`、`min`、`max`、`actions` 等）与在任何节点上一样生效；见[元素](/notes/tern/elements/)。

**子节点：** 无（被忽略）。

**事件：** `focus`（在未聚焦、可编辑的字段中点击）。`edit` 和 `undo` 只对拥有那些 hello 特性的程序（块的 `features`）生效。`actions` 与在任何节点上一样生效。
**样式：**

```html
<div class="sf sf-editor focused code" data-id="main.draft" role="textbox"
     aria-multiline="true" data-mode="insert">
	<div class="sf-ed-scroll">
		<div class="sf-ed-text">
			<span class="sf-ed-prompt">…</span>
			<span class="sf-ed-gutter" aria-hidden="true">12 </span>
			plain run
			<span class="sf-ed-sel"><span class="tk-keyword">sel</span></span>
			<span class="sf-t-accent">@file</span>
			<span class="sf-caret"></span>
			<span class="sf-ed-ghost">suggested suffix</span>
			rest of the text
			<span class="sf-ed-virt" aria-hidden="true">◀ hint</span>
		</div>
	</div>
	<span class="sf-ed-mode on" data-mode="insert" title="Mode: INSERT">INSERT</span>
</div>
```

`span.sf-ed-ph` 在文本为空且没有 ghost 时取代 ghost。当输入法在已聚焦字段中合成时，它的预编辑文本以 `span.sf-ed-preedit`（带下划线）绘制在插入符处，取代两者，插入符位于其中输入法自己的位置；提交会作为输入文字到达你这里。

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-editor` |
| 拥有焦点 | `.sf-editor.focused` |
| 只读 | `.sf-editor.readonly` |
| 文本为空 | `.sf-editor.empty` |
| 代码（`lang`） | `.sf-editor.code` |
| 高度受限（`maxLines`） | `.sf-editor.capped` |
| 从不换行（`nowrap`） | `.sf-editor.nowrap` |
| 本机选区显示中 | `.sf-editor.selecting`（在块中，只有 `edit` 特性才有） |
| 选择器的范围条截去了文本的一部分（其 `anchor.query`，见[列表](/notes/tern/elements/lists/)） | `.sf-editor.elides`；它省去的文本段 `.sf-ed-elided`（内部，可能变化） |
| Vim 模式 | `.sf-editor[data-mode='normal']` |
| 滚动器 | `.sf-ed-scroll`（内部，可能变化） |
| 文本流 | `.sf-ed-text`（内部，可能变化） |
| 提示符 | `.sf-ed-prompt`（内部，可能变化） |
| 行槽文本段 | `.sf-ed-gutter`（内部，可能变化） |
| 行尾虚拟文本 | `.sf-ed-virt`（内部，可能变化） |
| 被选中的文本段 | `.sf-ed-sel`（内部，可能变化） |
| 装饰文本段 | `.sf-t-<token>`（稳定的记号类，见[文本](/notes/tern/elements/text/)） |
| 高亮的代码段 | `.tk-<token>`（kit 高亮器） |
| 插入符 | `.sf-caret`（内部，可能变化） |
| Ghost 后缀 | `.sf-ed-ghost`（内部，可能变化） |
| 占位符 | `.sf-ed-ph`（内部，可能变化） |
| 输入法合成 | `.sf-ed-preedit`（内部，可能变化） |
| 模式徽章 | `.sf-ed-mode.on`、`.sf-ed-mode[data-mode='insert']`（内部，可能变化） |

稳定的挂钩是 `.sf-editor`、`[data-id]`、`[data-role]`、`[data-tone]` 和所在区域的 `[data-surface]`；上面的内部类是 Tern 的结构。

外观：内边距 `6px 10px`，`--r-ctl` 圆角，一条 `--l1` 细线顶边，聚焦时有一个强调环。文本颜色 `var(--tv-fg, var(--t1))`；插入符是 `var(--tv-cur, var(--accent))`：在窗格中是终端主题的光标颜色，不是强调色；选区是 20 %（浅色）/ 34 %（深色）的强调色；提示符为 `--t3`；ghost 和占位符为 `--t4`。行高是 `--sf-lh`（见[变量](/notes/tern/styles/variables/)）。一个 `.code` 字段看起来和其他字段一样：变的是颜色，不是盒子。

一个撰写器的编辑器（位于 `composerPart = "composer"` 的节点内，见[撰写器能力](/notes/tern/protocol/documents/#composer-capabilities)，或角色为 `omp.editor*` 的 omp 节点）内联绘制它的 Markdown（`.markdown` 与 `md-*` 文本段），前提是编辑器或某个祖先也带 `markdown`。除这一点外，omp 的撰写器还有自己的 vim 外观：`insert` 徽章被隐藏，`normal` 染强调色，`visual` 染警示色，并且在 `normal` 和 `visual` 下是块状插入符。那种外观只在那儿生效，从不在插件视图中生效。

```lua
local ui = tern.ui

local function view(state)
	return {
		main = ui.col({ ui.text(state.sent or "") }),
		dock = ui.col({
			ui.node("editor", {
				key = "draft",
				text = state.draft,
				cursor = state.cursor,
				placeholder = "Write a note, Enter to save",
				prompt = { ui.span("› ", "muted") },
				maxLines = 6,
			}),
		}),
	}
end

local function key(state, k, cx)
	if k.name == "enter" and not k.shift then
		state.sent, state.draft, state.cursor = state.draft, "", 0
	elseif k.name == "backspace" and state.cursor > 0 then
		state.draft = state.draft:sub(1, state.cursor - 1) .. state.draft:sub(state.cursor + 1)
		state.cursor -= 1
	elseif k.name == "left" then
		state.cursor = math.max(0, state.cursor - 1)
	elseif k.name == "right" then
		state.cursor = math.min(#state.draft, state.cursor + 1)
	elseif k.text and not (k.ctrl or k.meta) then
		-- typed text, or a whole paste (name = "paste")
		state.draft = state.draft:sub(1, state.cursor) .. k.text .. state.draft:sub(state.cursor + 1)
		state.cursor += #k.text
	else
		return false
	end
end
```

在第一个键之前，字段显示它的提示符、暗淡的插入符和占位符：

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-placeholder.light.png" srcset="../figures/elements-input-placeholder.light.png 2x" alt="An empty editor: a dim › prompt, a dimmed caret and the placeholder Write a note, Enter to save in faint text">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-placeholder.dark.png" srcset="../figures/elements-input-placeholder.dark.png 2x" alt="An empty editor: a dim › prompt, a dimmed caret and the placeholder Write a note, Enter to save in faint text">
</figure>

这个例子把偏移量当作字节处理，这只对 ASCII 文本正确。一旦字段被绘制，任何拥有 `cx` 的处理器都可以聚焦该字段，例如 `focus` 事件到达时：

```lua
event = function(state, ev, cx)
	if ev.ev == "focus" then
		cx:frame({ { "focus", ev.id } })
	end
end
```

已聚焦，带文本、一个装饰和建议在插入符处的补全：

```lua
ui.node("editor", {
	key = "draft",
	text = "Ship the notes after @review",
	cursor = 28,
	ghost = " signs off",
	decor = { { from = 21, to = 28, s = "accent" } },
	placeholder = "Write a note, Enter to save",
	prompt = { ui.span("› ", "muted") },
	maxLines = 6,
})
-- and once: cx:frame({ { "focus", "dock.draft" } })
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-editor.light.png" srcset="../figures/elements-input-editor.light.png 2x" alt="A focused editor with an accent ring: the text Ship the notes after @review with @review in the accent color, a solid caret after it and the ghost suffix signs off in faint text">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-editor.dark.png" srcset="../figures/elements-input-editor.dark.png 2x" alt="A focused editor with an accent ring: the text Ship the notes after @review with @review in the accent color, a solid caret after it and the ghost suffix signs off in faint text">
<figcaption>焦点环和全强度的插入符来自 focus 操作，而不是某个属性。</figcaption>
</figure>

## `input`

一个带底色井的单行字段。它接受与 `editor` 相同的属性并绘制相同的 DOM，只有这些差别：

- 文本从不换行（`white-space: pre`）；字段横向滚动（滚动条隐藏）并让插入符保持在视野内。
- `maxLines` 被忽略。
- `aria-multiline="false"`；默认的可访问名称是 `placeholder`，没有它时是 `"Search"`。
- 高度是一行加 8 px（`calc(var(--sf-lh) + 8px)`），内边距 `0 8px`，`--l1` 背景；聚焦时背景清空并显示一个强调环。那是 `well` 外观；[附加件](#addons)（一个图标、一个清除 ×、井、按钮、一个步进器、一个密文）反而会给字段加上边框。

**构建它：** `tern.ui.node("input", { text = …, cursor = … })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text`、`cursor`、`anchor`、`decor`、`ghost`、`placeholder`、`prompt`、`mode`、`lang`、`readonly`、`sendable`、`hold` | 同 [`editor`](#editor) | | |
| `variant`、`icon`、`keys`、`mono`、`clear`、`prefix`、`suffix`、`unit`、`stepper`、`secret`、`reveal`、`buttons` | 见[附加件](#addons) | | |
| `aria` | string | `placeholder` 或 `"Search"`（`secret` 时为 `"Password"`） | 可访问名称 |

一个空闲字段挨着一个已聚焦字段，后者带一个由 `anchor` 画出的选区：

```lua
ui.col({
	ui.node("input", {
		key = "filter",
		placeholder = "Filter",
		prompt = { ui.span("/", "muted") },
	}),
	ui.node("input", {
		key = "query",
		text = "deploy logs",
		cursor = 6,
		anchor = 0,
		placeholder = "Filter",
		prompt = { ui.span("/", "muted") },
	}),
})
-- focused with cx:frame({ { "focus", "main.query" } })
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-input.light.png" srcset="../figures/elements-input-input.light.png 2x" alt="Two input fields: an idle one in a tinted well showing a / prompt and the placeholder Filter, and a focused one with an accent ring, the word deploy selected and the caret after it">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-input.dark.png" srcset="../figures/elements-input-input.dark.png 2x" alt="Two input fields: an idle one in a tinted well showing a / prompt and the placeholder Filter, and a focused one with an accent ring, the word deploy selected and the caret after it">
</figure>

**子节点：** 无（被忽略）。

**事件：** 同 [`editor`](#editor)；附加件发送 `action`（见[附加件](#addons)）。

**样式：**

```html
<div class="sf sf-input focused" data-id="main.filter" role="textbox"
     aria-multiline="false" aria-placeholder="Filter">
	<div class="sf-ed-scroll">
		<div class="sf-ed-text">abc<span class="sf-caret"></span></div>
	</div>
	<span class="sf-ed-mode"></span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-input` |
| 状态 | `.sf-input.focused`、`.readonly`、`.empty`、`.code`、`.selecting`、`[data-mode]` |
| 部件 | `.sf-ed-scroll`、`.sf-ed-text`、`.sf-ed-prompt`、`.sf-ed-sel`、`.sf-caret`、`.sf-ed-ghost`、`.sf-ed-ph`、`.sf-ed-preedit`、`.sf-ed-mode`（内部，可能变化） |

一个列表上方的过滤字段，列表中以标记画出的查询匹配项：

```lua
local ui = tern.ui

local function view(state)
	return {
		main = ui.col({
			ui.node("input", {
				key = "filter",
				text = state.query,
				cursor = #state.query,
				placeholder = "Filter",
				prompt = { ui.span("/", "muted") },
			}),
			ui.node("list", { key = "rows", filter = state.query }, state.items),
		}),
	}
end
```

从你的样式表中重新设计字段样式：

```css
[data-surface^='plugin.notes.'] .sf-input {
	background: transparent;
	box-shadow: inset 0 -1px 0 var(--l2);
	border-radius: 0;
}
[data-surface^='plugin.notes.'] .sf-input.focused {
	box-shadow: inset 0 -2px 0 var(--accent);
}
[data-surface^='plugin.notes.'] .sf-input .sf-caret {
	background: var(--accent);
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-restyle.light.png" srcset="../figures/elements-input-restyle.light.png 2x" alt="The two filter fields restyled as bare underlined lines: the idle one with a hairline under it, the focused one with a 2 px accent underline and an accent caret">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-restyle.dark.png" srcset="../figures/elements-input-restyle.dark.png 2x" alt="The two filter fields restyled as bare underlined lines: the idle one with a hairline under it, the focused one with a 2 px accent underline and an accent caret">
</figure>

第一条规则压过 Tern 的 `.sf-input.focused`（特异性相同，样式表更靠后），因此它也去掉了焦点环；`.focused` 那条规则重新放回一个焦点提示。

### 附加件

一个 `input` 可以带上字段通常在文本周围的东西：一个前导图标、一个说明如何到达它的键帽、一个清除 ×、容纳值的固定部分的井（`https://`、`.com`）、一个单位、一个 ⌃⌄ 步进器、贴在环上的按钮（一个 Send）和密文的小眼睛。要用它们而不是把一个图标、一个字段和按钮拼成 `row`：它们坐在同一个环里，在每种字号下都对齐，而且动作时不会把按键从你的程序拿走。

附加件以 Tern 的 **field** 外观绘制，即 kit 的带框文本字段：一个 30 px 的井（`--bg-1`）装在带 8 px 圆角的细线环里，字段拥有焦点时环变得坚实为强调环。任何附加件都暗示这一外观；`variant` 让你自己挑选：

| `variant` | 外观 |
| --- | --- |
| `"well"`（没有附加件时默认） | 上文那种带底色的单行井：`--l1`，一行加 8 px，聚焦前没有环 |
| `"field"`（有附加件时默认） | kit 的带框字段：30 px，`--bg-1`，细线环，聚焦时的强调环和 3 px 光晕 |

既没有附加件也没有 `variant` 的字段保持井外观。

在无衬线区域（`font: "sans"`）中，`field` 是应用自己的控件：它的文本和占位符采用 kit 的 13 px UI 字体而不是终端的等宽字体，除非 `mono: true` 为机器值（一个 URL、一个令牌、一个 id）保留等宽字体。它的插入符只在拥有焦点时显示，空闲字段从其开头显示内容（只在聚焦时长值才滚动到插入符），正如 kit 的字段；`well` 外观保留它暗淡的空闲插入符和它的滚动。

**字段之内。** `icon` 在文本之前（`--t3`，聚焦时 `--t2`）。`keys` 在字段空闲且为空时在末尾画一个组合键键帽（`["cmd","f"]` 显示为 ⌘F）（它说明如何到达该字段，所以一旦字段获得按键或有了文本它就消失）。`clear: true` 在字段有文本且不是 `readonly` 时在末尾画一个实心的带圈 ×；点击发送 `action` `clear`，由你的程序清空 `text`。`unit` 是文本之后的一个词（`bytes`、`ms`、`MB`）。

**贴在环上。** `prefix` 和 `suffix` 是淡色调的井，延伸到环上，用一条细线与文本隔开：值中固定的部分，不是 `text` 的一部分。`stepper: true` 在末尾贴上一个 ⌃⌄ 分段；它的两半发送 `action` `inc` 和 `dec`，由你的程序设置新的 `text`。`buttons` 贴上动作：`default` 按钮是一个细线分段（一个图标或一个短词），`primary`、`quiet` 和 `danger` 是环内嵌入的小按钮（`input` 中 22 px，`editor` 中 24 px；一个 `primary` Send）。每次点击都发送带该按钮 `act` 的 `action`；内置的 act 与任何指针动作一样执行，所以 `copy` 复制字段的文本（密文自身的文本，不是它的圆点）。

**密文。** `secret: true` 为 `text` 的每个 UTF-16 单元绘制一个 `•`（BMP 之外的一个表情占两个），因此 `cursor`、`anchor`、`decor` 和 `edit` 的偏移量仍然照常表示含义，并贴上一只在原位揭示文本的小眼睛。这只眼睛是本地的，就像卡片的折叠一样：它立即翻转，什么也不发送，并且由节点的 `key` 在其兄弟之间记住它（否则按它的 id）。当你的 `reveal` 属性变化时它再次归你所有：发送 `reveal: true` 显示文本（一个“显示密码”设置），`false` 隐藏它。密文永不高亮（`lang` 被忽略），不显示 `ghost`，复制其圆点的本机选区复制的也是圆点；预输入保存的文字（`typeahead`）也绘制为圆点。它的可访问名称默认为 `"Password"`。

`editor` 接受 `variant` 和 `buttons`（一个提示词输入框）：field 外观为它加上边框，它的按钮位于右下角，默认样式是安静的圆角图标。

顺序，从头起：`prefix`、`icon`、文本、`unit`、那个 ×、`keys`、vim 模式徽章，然后是贴上的：`suffix`、那只眼睛、按顺序的 `buttons`、步进器。

```lua
local ui = tern.ui

local function view(state)
	return {
		main = ui.col({
			ui.node("input", {
				key = "find",
				text = state.query,
				cursor = #state.query,
				placeholder = "Find in table",
				icon = "search",
				keys = { "cmd", "f" },
				clear = true,
			}),
			ui.node("input", {
				key = "size",
				text = tostring(state.size),
				stepper = true,
				unit = "bytes",
			}),
			ui.node("input", {
				key = "token",
				text = state.token,
				secret = true,
				buttons = { { act = "copy", icon = "copy", title = "Copy token" } },
			}),
			ui.node("input", {
				key = "ask",
				text = state.draft,
				placeholder = "Ask anything…",
				buttons = { { act = "send", text = "Send", variant = "primary", keys = { "enter" } } },
			}),
		}),
	}
end

local function event(state, ev)
	if ev.ev == "action" and ev.act == "clear" then
		state.query = ""
	elseif ev.ev == "action" and ev.act == "inc" then
		state.size = state.size * 2
	elseif ev.ev == "action" and ev.act == "dec" then
		state.size = math.max(1, state.size // 2)
	elseif ev.ev == "action" and ev.act == "send" then
		send(state.draft)
	end
end
```

TSX（TypeScript SDK）中相同的内容：

```tsx
<col>
   <input key="find" text={s.query} cursor={s.query.length} placeholder="Find in table"
          icon="search" keys={['cmd', 'f']} clear
          onAction={{ clear: () => { s.query = ''; render(); } }} />
   <input key="url" text={s.host} prefix="https://" suffix=".com" />
   <input key="size" text={String(s.size)} stepper unit="bytes"
          onAction={{ inc: () => step(2), dec: () => step(0.5) }} />
   <input key="token" text={s.token} secret
          buttons={[{ act: 'copy', icon: 'copy', title: 'Copy token' }]} />
   <input key="ask" text={s.draft} placeholder="Ask anything…"
          buttons={[{ act: 'send', text: 'Send', variant: 'primary', keys: ['enter'] }]}
          onAction={{ send: () => send(s.draft) }} />
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-input-addons.light.png" srcset="../figures/elements-input-input-addons.light.png 2x" alt="Six framed fields in three columns. A: a search field with a magnifier, the placeholder Find in table and a ⌘F keycap; the same field holding alice with a filled circled × at its end. B: deploy.acme between an https:// well and a .com well; 4096 with the unit bytes and an attached up-down stepper. C: Ask anything… with an inset gradient Send button; a secret shown as dots with attached eye and copy segments">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-input-addons.dark.png" srcset="../figures/elements-input-input-addons.dark.png 2x" alt="Six framed fields in three columns. A: a search field with a magnifier, the placeholder Find in table and a ⌘F keycap; the same field holding alice with a filled circled × at its end. B: deploy.acme between an https:// well and a .com well; 4096 with the unit bytes and an attached up-down stepper. C: Ask anything… with an inset gradient Send button; a secret shown as dots with attached eye and copy segments">
<figcaption>字段之内（A）、贴上的井和步进器（B）、贴上的按钮和密文（C），在无衬线区域中。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-input-addons-mono.light.png" srcset="../figures/elements-input-input-addons-mono.light.png 2x" alt="The same six fields in the default mono region: the text and placeholders in mono, the wells, keycaps and buttons unchanged">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-input-addons-mono.dark.png" srcset="../figures/elements-input-input-addons-mono.dark.png 2x" alt="The same six fields in the default mono region: the text and placeholders in mono, the wells, keycaps and buttons unchanged">
<figcaption>默认等宽区域中的相同字段。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-input-addons-states.light.png" srcset="../figures/elements-input-input-addons-states.light.png 2x" alt="States. Left: a focused search field with the accent ring, alice and its clear ×, its keycap gone; a revealed secret showing sk-live-4f9a2c in mono with the eye crossed out; a read-only 512 MB field with a dimmed stepper. Right: a field with a faded Attach segment and a busy Send button; a Search issues field with a ⌘K keycap and a quiet filter button; a long URL in mono after an https:// well, cut at the field's end, with an Open segment. Below: a multi-line editor framed as a field with an Attach icon and a Send button with an ⏎ keycap at its bottom right">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-input-addons-states.dark.png" srcset="../figures/elements-input-input-addons-states.dark.png 2x" alt="States. Left: a focused search field with the accent ring, alice and its clear ×, its keycap gone; a revealed secret showing sk-live-4f9a2c in mono with the eye crossed out; a read-only 512 MB field with a dimmed stepper. Right: a field with a faded Attach segment and a busy Send button; a Search issues field with a ⌘K keycap and a quiet filter button; a long URL in mono after an https:// well, cut at the field's end, with an Open segment. Below: a multi-line editor framed as a field with an Attach icon and a Send button with an ⏎ keycap at its bottom right">
<figcaption>焦点、<code>reveal</code>、<code>readonly</code>、<code>mono</code>、禁用、忙碌和安静的按钮，以及带 <code>buttons</code> 的 <code>editor</code>。</figcaption>
</figure>

**属性**（加在 `input` 的属性之上；`editor` 接受 `variant` 和 `buttons`）：

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"well"` \| `"field"` | 有任何附加件时 `"field"`，否则 `"well"` | 外观；未知的值按默认读取 |
| `icon` | string（图标名） | 无 | 前导图标；未知的名称什么也不画 |
| `keys` | string \| string[]（键名） | 无 | 字段空闲且为空时末尾组合键的一个键帽（`["cmd","f"]` 画为 ⌘F） |
| `mono` | boolean | `false` | 在无衬线区域中，`field` 为其文本保留终端的等宽字体（一个 URL、一个令牌） |
| `clear` | boolean | `false` | 文本非空且字段不是 `readonly` 时末尾的带圈 ×；发送 `action` `clear` |
| `prefix` | string | 无 | 文本之前的一个井，贴在环上 |
| `suffix` | string | 无 | 文本之后的一个井，贴在环上 |
| `unit` | string | 无 | 文本之后、字段之内一个单位 |
| `stepper` | boolean | `false` | 贴上的 ⌃⌄ 分段；发送 `action` `inc` / `dec`；`readonly` 时变暗且失效 |
| `secret` | boolean | `false` | `text` 的每个 UTF-16 单元画一个 `•`，带一只本地揭示文本的眼睛 |
| `reveal` | boolean | `false` | 密文的显示状态；变化时胜过眼睛 |
| `buttons` | `Button[]` | 无 | 贴上的按钮，按顺序，在眼睛之后、步进器之前 |

`Button`：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `act` | string | 必填 | 点击发送的 act（`"copy"` 复制文本；`"x=y"` 发送 `act` `x` 带 `value` `y`）；没有它的条目被跳过 |
| `text` | string | 无 | 标签；没有它按钮只有图标 |
| `icon` | string（图标名） | 无 | 前导图标 |
| `variant` | `"default"` \| `"primary"` \| `"quiet"` \| `"danger"` | `"default"` | `default`：一个贴上的细线分段；其余：`button` 类型外观的嵌入 `sm` 按钮（`editor` 中 24 px） |
| `keys` | string[] | 无 | 标签之后的键帽（嵌入按钮） |
| `title` | string | 标签和键帽 | 工具提示；也是仅图标按钮的可访问名称（否则是它的 `act`） |
| `disabled` | boolean \| string | `false` | 变暗且失效；字符串是工具提示中的原因 |
| `busy` | boolean | `false` | 图标位置一个旋转指示（嵌入按钮），失效 |

**事件：** 除 [`editor`](#editor) 的 `focus`、`edit` 和 `undo` 之外：

| 事件 | 何时 | 载荷 |
| --- | --- | --- |
| `action` `clear` | 点击 × 时 | `{ev = "action", id, act = "clear", mods?, values?}` |
| `action` `inc` / `dec` | 点击步进器的一半时 | `{ev = "action", id, act = "inc"}` / `"dec"` |
| `action` `<act>` | 点击按钮时 | `{ev = "action", id, act, value?, mods?, values?}`；内置的 act（`copy`、`open` 等）作为指针动作执行 |

它们都不请求焦点或移动插入符，眼睛什么也不发送。在一个已关闭的面板上，或以 `listen = false` 打开的面板上，这些部件绘制但什么也不发送，眼睛也不翻转。

**键盘模型。** 附加件仅指针操作，像 `button` 一样：一次按压从不把按键从你的程序拿走。自己绑定按键并驱动属性：⌘F 聚焦字段（`focus` 操作；`keys` 只显示键帽），Esc 像 `clear` 那样清空 `text`，↑/↓ 像 `inc`/`dec` 那样改变值，Enter 像 Send 按钮那样发送，一个“显示密码”的键设置 `reveal`。

**样式：**

```html
<div class="sf sf-input focused" data-id="main.find" data-variant="field" role="textbox"
     aria-multiline="false" aria-placeholder="Find in table">
	<span class="sf-in-pre sf-in-well">https://</span>
	<span class="sf-in-ic" aria-hidden="true"><svg class="ico">…</svg></span>
	<div class="sf-ed-scroll"><div class="sf-ed-text">alice<span class="sf-caret"></span></div></div>
	<span class="sf-in-unit">bytes</span>
	<button class="sf-in-x sf-in-act" data-act="clear" aria-label="Clear" title="Clear"><svg class="ico">…</svg></button>
	<span class="sf-kbd kbds sf-in-keys" aria-hidden="true"><span class="kbd">⌘F</span></span>
	<span class="sf-ed-mode"></span>
	<span class="sf-in-end">
		<span class="sf-in-suf sf-in-well">.com</span>
		<button class="sf-in-seg sf-in-act sf-in-eye only-ic" aria-label="Show" aria-pressed="false"><svg class="ico">…</svg></button>
		<button class="sf-in-seg sf-in-act only-ic" data-act="copy" aria-label="Copy key" title="Copy key"><svg class="ico">…</svg></button>
		<button class="sf-button sf-in-btn sf-in-act" data-act="send" data-variant="primary" data-size="sm"><span class="sf-btn-label">Send</span></button>
		<span class="sf-in-step" role="group">
			<button class="sf-in-stepb sf-in-act" data-act="inc" aria-label="Increment"><svg class="ico">…</svg></button>
			<button class="sf-in-stepb sf-in-act" data-act="dec" aria-label="Decrement"><svg class="ico">…</svg></button>
		</span>
	</span>
</div>
```

每个部件只有当它的属性要求它时才在那里。

| 目标 | 选择器 |
| --- | --- |
| 外观 | `.sf-input[data-variant='field']`、`.sf-editor[data-variant='field']` |
| 状态 | `.sf-input.secret`、`.revealed`（显示文本的密文）、`.mono`，再加上 `.focused`、`.readonly`、`.empty` 如上 |
| 字段之内 | `.sf-in-ic`、`.sf-in-unit`、`.sf-in-x`、`.sf-in-keys` |
| 贴上的 | `.sf-in-well`（`.sf-in-pre`、`.sf-in-suf`）、`.sf-in-end`、`.sf-in-seg`（`.only-ic`、`.on`、`.disabled`、`.busy`）、`.sf-in-eye`、`.sf-in-btn`（一个 `.sf-button`）、`.sf-in-step`、`.sf-in-stepb` |
| 每个会动作的部件 | `.sf-in-act[data-act]` |

## `otp`

一格一个字符的短验证码：登录码的六位数字、配对 PIN、设备码。每个字符待在自己的格子里，组与组之间以短横线分开，下一个键要去的格子戴着强调环和一支闪烁的插入符，因此用户始终看得到还剩多少。只要验证码有固定长度就用它；自由文本用 [`input`](#input)。

像视图中的每个字段一样，验证码归你所有：键作为输入到达你的程序，你以 `text` 回应（插入符不在文本之后时还有 `cursor`）。Tern 绘制，从不编辑。格子从不取得键盘焦点。

**构建它：** `tern.ui.node("otp", { text = …, length = 6 })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 至今输入的字符，每格一个。超出 `length` 的字符不绘制 |
| `length` | integer | `6` | 格子数量，收敛到 1–12 |
| `group` | integer | `3` | 每组的格子数；短横线（`.sf-otp-sep`）分隔各组。`0`，或不小于 `length` 的值，画一组 |
| `cursor` | integer \| `false` | `text` 的长度 | 活动格子（0 起算）：强调环，为空时加上插入符。收敛到第一个空格子；等于 `length`（默认时是完整验证码）、为负或 `false` 时没有活动格子 |
| `variant` | `"cells"` \| `"joined"` \| `"underline"` | `"cells"` | 外观（下文）。其他值按 `cells` 读取 |
| `mask` | boolean \| string | `false` | 隐藏输入的内容：`true` 在每个填了的格子画一个圆点，字符串则改为画它的第一个字符（`"*"`） |
| `state` | `"error"` \| `"success"` | 无 | `error` 以 `--bad` 圈住格子、给提示着色并让验证码抖动一次（减弱动效下不抖）；`success` 以 `--ok` 圈住它们。其他值按无读取 |
| `hint` | string | 无 | 格子下方一行安静的文字，12px `--t3`：验证码发到了哪里、重发倒计时、错误。采用状态的颜色 |
| `disabled` | boolean 或 string | `false` | 变暗、没有活动格子、点击不发送任何东西；类 `disabled`，`aria-disabled="true"` |

公共属性也可用：`title`、`aria`（组名；默认 "One-time code"）、`tone` 和 flex 属性。验证码按其格子取尺寸，从不拉伸（`align-self: flex-start`）。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `cells` | `--bg-4` 上分离的 34×40 瓷砖，`--l2` 细线环（填满后 `--l3`），18px 等宽数字，组间一条短横线；活动格子有 1.5px 强调环和 3px 强调光晕 | 默认：登录码、PIN |
| `joined` | 每组一个字段（`--bg-4`、`--l3` 环），由 `--l2` 细线分成 38×38 格子；活动格子染上强调色 | 密集的表单和面板，六个瓷砖在那里显得太吵 |
| `underline` | 没有盒子：数字压在 2px 的横线上（`--l3`，填满 `--t4`，活动为强调色），提示在下 | 安静的流程、引导页、独占一页的验证码 |

一个输入的字符用 .18 s 升入它的格子；悬停加强格子的环（或横线），按下使它稳定在 96%。插入符像字段的插入符那样闪烁，并在减弱动效、暂停或未聚焦的窗格中保持不动。错误抖动（.32 s，左右几个像素）在 `state` 每次变为 `"error"` 时播放，减弱动效下从不播放；中间设一个别的状态（或无）以便再次抖动。

**子节点：** 无（被忽略）。

**事件：** 在验证码可用且面板监听时，点击一个格子会立即把插入符移到那里并发送

```lua
{ ev = "action", id = "<the otp's id>", act = "focus", value = 2 }
```

`value` 是插入符去到的格子：被点击的那个，或点击落在文本之后时的第一个空格子（所以在半填的验证码上点击最后一格仍然意味着“在这里输入”）。把你的焦点移到验证码上并把 `cursor` 设为 `value`（或者忽略它：一个模态覆盖层保留按键）。本地的插入符保持到你下一次更改 `text` 或 `cursor`，那时它们获胜。一个被禁用的验证码、一个已关闭的面板或以 `listen = false` 打开的面板什么也不发送、什么也不移动。对格子的点击不会到达验证码周围的节点。

**键盘模型。** 每个键归你的程序所有；一个常见的映射：

| 键 | 动作 |
| --- | --- |
| 验证码接受的字符 | 替换 `cursor` 处的字符（在末尾追加），然后前进：设置 `text`，且仅当 `cursor` 不在文本之后时才设 `cursor` |
| Backspace | 删除插入符之前的字符（或插入符落在已填格子时删除其下的字符） |
| ← / → | 在文本内移动 `cursor` |
| 粘贴（括号式） | 取被接受的字符，至多 `length` 个，作为整个 `text` |
| Enter，或最后一个字符 | 提交；以 `state = "error"` 和一条 `hint` 回应，或 `"success"` |

用户再次输入时立刻清除 `state`。

**样式：**

```html
<div class="sf sf-otp" data-id="main.code" data-variant="cells" data-state="error"
	role="group" aria-label="One-time code" aria-invalid="true" aria-disabled="false">
	<div class="sf-otp-row">
		<div class="sf-otp-group">
			<span class="sf-otp-cell filled" role="button" aria-label="Character 1 of 6: 4"><span class="sf-otp-ch">4</span></span>
			<span class="sf-otp-cell filled" role="button" aria-label="Character 2 of 6: 8"><span class="sf-otp-ch">8</span></span>
			<span class="sf-otp-cell filled" role="button" aria-label="Character 3 of 6: 1"><span class="sf-otp-ch">1</span></span>
		</div>
		<span class="sf-otp-sep" aria-hidden="true"></span>
		<div class="sf-otp-group">
			<span class="sf-otp-cell on" role="button" aria-current="true" aria-label="Character 4 of 6"><i class="sf-otp-caret" aria-hidden="true"></i></span>
			<span class="sf-otp-cell" role="button" aria-label="Character 5 of 6"></span>
			<span class="sf-otp-cell" role="button" aria-label="Character 6 of 6"></span>
		</div>
	</div>
	<div class="sf-otp-hint">That code didn’t work. Try again.</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-otp` |
| 变体 / 状态 | `.sf-otp[data-variant='joined']`、`.sf-otp[data-state='error']`（`[aria-invalid='true']`）、`[data-state='success']` |
| 禁用 / 填满 | `.sf-otp.disabled`（`[aria-disabled='true']`）、`.sf-otp.full`（每个格子都已填） |
| 一组（joined 的字段） | `.sf-otp-group` |
| 一个格子 | `.sf-otp-cell`，填满 `.filled`，活动 `.on`（`[aria-current='true']`） |
| 组短横线 | `.sf-otp-sep` |
| 字符 / 掩码圆点 / 插入符 | `.sf-otp-ch`、`.sf-otp-dot`、`.sf-otp-caret`（内部，可能变化） |
| 下划线横线 | `.sf-otp[data-variant='underline'] .sf-otp-cell::after` |
| 提示 | `.sf-otp-hint` |

格子的环以 `box-shadow` 绘制（joined 外观画在 `.sf-otp-group` 上），数字在每种区域（等宽或无衬线）中都是 `500 18px` Geist 配等宽数字。被掩码的格子的标签写 "filled" 而不是那个字符。

```lua
local ui = tern.ui

return ui.col({
	ui.text({ ui.span("Enter the code we sent to •••• 42", "muted") }),
	ui.node("otp", {
		key = "code",
		text = state.code,
		cursor = state.cursor,
		state = state.wrong and "error" or nil,
		hint = state.wrong and "That code didn’t work. Try again." or ("Resend in 0:" .. state.wait),
	}),
})
```

TSX 中相同的内容，其中 `onAction` 把 act 映射到处理器：

```tsx
<col gap="sm">
   <text>Enter the code we sent to •••• 42</text>
   <otp
      key="code"
      text={s.code}
      cursor={s.cursor}
      state={s.wrong ? 'error' : undefined}
      hint={s.wrong ? 'That code didn’t work. Try again.' : `Resend in 0:${s.wait}`}
      onAction={{ focus: ev => { s.cursor = ev.value as number; render(); } }}
   />
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-otp.light.png" srcset="../figures/elements-input-otp.light.png 2x" alt="Four one-time codes with 481 typed: six separate cells in two groups of three with a dash between, the fourth ringed in the accent with a caret; one joined field of six hairline cells, the fourth tinted; two joined fields of three with a dash between; and digits over short underlines, the fourth underline in the accent, with the hint Code sent to •••• 42 · resend in 0:24 below">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-otp.dark.png" srcset="../figures/elements-input-otp.dark.png 2x" alt="Four one-time codes with 481 typed: six separate cells in two groups of three with a dash between, the fourth ringed in the accent with a caret; one joined field of six hairline cells, the fourth tinted; two joined fields of three with a dash between; and digits over short underlines, the fourth underline in the accent, with the hint Code sent to •••• 42 · resend in 0:24 below">
<figcaption>三种外观：<code>cells</code>、<code>joined</code>（一组，然后 3 – 3）和带 <code>hint</code> 的 <code>underline</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-otp-states.light.png" srcset="../figures/elements-input-otp-states.light.png 2x" alt="Codes in each state: empty with the caret in the first cell, partial with 48 typed, full with 481927 and no active cell, error with red rings and the red hint That code didn’t work, success with green rings and the hint Verified, masked with four dots, disabled and dimmed, a joined field in error, and a four-digit underline code in success">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-otp-states.dark.png" srcset="../figures/elements-input-otp-states.dark.png 2x" alt="Codes in each state: empty with the caret in the first cell, partial with 48 typed, full with 481927 and no active cell, error with red rings and the red hint That code didn’t work, success with green rings and the hint Verified, masked with four dots, disabled and dimmed, a joined field in error, and a four-digit underline code in success">
<figcaption>空、半填、填满、<code>error</code>、<code>success</code>、<code>mask</code>、<code>disabled</code>，以及其余外观中的各种状态。</figcaption>
</figure>

## `select`

从菜单中挑选一个值，呈 kit 的 select 外观：当前选项在触发器上，打开时是一个玻璃质感菜单，列出选项并在当前项上打勾。它覆盖 select、原生的弹出按钮和组合框。当一个分段选择会容纳超过三四个选项时，用它来从一组中挑一个值：一个模型、一个区域、一个分支、一种排序。

两种外观，按 `variant`，另有一个行为属性：

- **`field`**（默认）是一个带细线环的 30px 卡片按钮，有值和一个 V 形箭头，用于表单和设置。它的菜单给当前选项打勾，并以等宽数字在右侧画出每个选项 `detail` 的柔和文本。
- **`quiet`** 没有环：值（前面是一个柔和的 `label`，"Model  Sonnet 4.5"）放在一个悬停和打开时才显示的药丸上，用于面板头部和条栏。它的菜单以强调色给当前选项着色而不是打勾。
- **`search = true`** 让任一外观变成组合框。打开时，field 的触发器变成一行搜索（一个搜索图标、你的 `query` 带插入符，以及一个诸如 `3 of 24` 的计数）；quiet 触发器保留它的药丸，而搜索行则位于菜单顶端。标签像 `list` 标记它的 `filter` 那样标记查询命中的部分，`group` 名画为分节标题。

select 在 `col` 中保持 `align-self: flex-start`，并且在每种区域（等宽或无衬线）中都以 Tern 的 UI 字体（Geist）绘制；detail 和计数使用等宽数字。菜单悬挂在触发器下 4px、位于节点之内，因此围绕它的卡片或行不会把它裁掉；布局完成之后，若窗格上方空间更多且菜单在下方放不下，它改为从触发器上方打开，并且当它会跑出窗格右边时与触发器的右缘对齐。一次至多显示约十行 30px 的行；更多的在菜单内部滚动，它让被高亮的选项保持在视野内。

**构建它：** `tern.ui.node("select", props)`。没有专属构建器。

**指针与键。** 像 `el` 控件一样，select 从不取得焦点：键进入你的 `key` 处理器，由它通过属性驱动菜单。指针立即动作并在事后告诉你：

- 点击触发器打开或关闭菜单并发送 `toggle`；
- 点击一个选项把它显示为值，关闭菜单并发送 `change`（当它是另一个值时），然后 `toggle`；
- 在打开的菜单及其触发器之外的任何地方按压会关闭它并发送 `toggle`（轻量关闭）。

Tern 在节点被绘制期间记住那份打开状态和挑选，并在你的 `open` 或 `value` 相对它最后绘制的内容发生变化之前，把它们画在你的属性之上：把 `change` 镜像到 `value`、把 `toggle` 镜像到 `open`，你就一直是所有者。在打开的组合框的搜索行中点击会让它保持打开（键在那里输入）。一个被禁用的 select，以及处于已关闭面板或以 `listen = false` 打开的面板上的任何 select，绘制但什么都不打开、什么都不发送。

**输入到组合框。** 搜索行是画出来的，不是原生字段，与 [`picker`](/notes/tern/elements/lists/#picker) 的那行完全一样：你的 `key` 处理器持有查询和它的插入符，把它们作为 `query` 和 `cursor` 送回来，并自己过滤 `options`（Tern 标记的是同一文本）。用 input 类型的[键处理器](#input)作为编辑查询的模型；搜索行中不提供 ⌘C、选区和输入法合成。一个典型的键盘模型：

| 键 | 关闭时 | 打开时 |
| --- | --- | --- |
| Enter、Space、↓ | `open = true`、`active = value` | Enter：`value = active`、`open = false` |
| ↑ / ↓ | | 在可用选项上移动 `active` |
| Escape | | `open = false`（组合框还清空 `query`） |
| 文本、Backspace、← → | | 组合框：编辑 `query` 和 `cursor`，重新过滤 `options`，`active` = 第一个匹配项 |

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | string | 无 | 当前选项的 `value`。没有它时触发器显示 `placeholder`。没有任何选项拥有的值（被你的搜索收窄的列表）按原样显示 |
| `options` | `{ string \| SelectOption }` | `{}` | 按顺序的选项。字符串是值和标签都为该字符串的选项。`SelectOption` 见下 |
| `variant` | `"field"` \| `"quiet"` | `"field"` | 外观（上文）。其他值按 `field` 读取 |
| `label` | string | 无 | 触发器上值之前的柔和标签（"Model"），以及组合框的可访问名称（`aria` 给出一个时除外） |
| `placeholder` | string | `"Select…"`；搜索时 `"Search…"` | 没有 `value` 时触发器的文本，以及没有 `query` 时搜索行的文本 |
| `size` | `"sm"` \| `"md"` | `"md"` | `field`：30px（`sm` 为 26px）。`quiet`：28px（`sm` 为 22px）。`sm` 菜单有 26px 的行 |
| `disabled` | boolean 或 string | `false` | 变暗且失效：什么都不打开、什么都不发送，类 `disabled`，`aria-disabled="true"`。字符串是原因，即触发器的工具提示 |
| `open` | boolean | `false` | 菜单显示（由你驱动的键盘状态）。变化胜过指针的打开或关闭 |
| `active` | string | 当前的 `value` | 被高亮选项的 `value`（键盘光标，类 `sel`）；它变化时滚动进视野。没有选项拥有它时被忽略 |
| `search` | boolean | `false` | 一个组合框（上文） |
| `query` | string | `""` | 画在搜索行中的搜索文本；它的命中部分在标签中被标记 |
| `cursor` | number | `query` 的末尾 | `query` 中的插入符，以 UTF-16 单位计 |
| `total` | number | 无 | 整个集合的大小：带 `query` 时计数读作 `<options shown> of <total>`（没有 `query` 时只有数字） |
| `empty` | string | 带 `query` 时 `"No matches"`，否则 `"No options"` | `options` 为空时菜单的文本 |

**`SelectOption`：**

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | string | 必填 | `value`、`active` 和 `change` 所携带的东西。没有它的条目被跳过 |
| `label` | string | `value` | 该选项显示的东西，且当前项时触发器也显示它 |
| `detail` | string | 无 | 选项右侧的柔和文本（`default`、`200k`、`$3 / $15`） |
| `icon` | 图标名 | 无 | [Tern 的图标集](/notes/tern/elements/data/#icon-names)中的前导图标（服务商的 logo 用 `provider:anthropic`）；当前选项的图标也出现在触发器前 |
| `group` | string | 无 | 分节标题，画在每组相同 `group` 的连续选项的第一个之上 |
| `disabled` | boolean | `false` | 画得暗淡且永不被挑选 |

公共属性也可用：`title`、`aria`（组合框的名称）、`key`、`tone`（为你的样式表设置 `--tc`）、`hidden` 和 flex 属性。

**变体。**

| `variant` | 触发器 | 菜单 | 用途 |
| --- | --- | --- | --- |
| `field` | kit 的 `.sel-btn`：`--bg-4`（深色 `--bg-5`）带 `--l2` 细线环；悬停时环为 `--l3`；打开时 55% 强调环和 3px 强调光晕 | 玻璃质感的 `.pop.sel-menu`：当前选项之前一个强调色勾，柔和的 detail | 表单、设置、对话框 |
| `quiet` | 无底色、无环，值以 500 字重排在 `--t3` 标签之后；悬停 `--l1`，打开和按下 `--l2` | 当前选项以 `--t1`、550 字重画在中性空闲底板（`--fill-3`）上，没有勾的列 | 面板头部、条栏、工具栏 |
| 两者均可，`search = true` | 打开时：`field` 变为其强调环内的搜索行；`quiet` 保留它的药丸 | `quiet`：搜索行位于菜单顶端，坐在一个 `--l1` 药丸上 | 超过一打的选项，或来自搜索的选项 |

菜单以 kit 的 `popIn`（.22s）弹出；按压使触发器立即缩放到 98.5%；悬停和选择的着色在 .12–.15s 内淡入。减弱动效下菜单只淡入而不弹出，插入符停止闪烁。

**子节点：** 无（被忽略）。

**事件：**

```lua
{ ev = "change", id = "<the select's id>", value = "haiku" }  -- an option was picked
{ ev = "toggle", id = "<the select's id>", open = true }      -- the pointer opened or closed the menu
```

`change` 只在挑选与所显示的值不同时出现；一次挑选总会关闭菜单，所以它后面跟着一个 `open = false` 的 `toggle`。与卡片的 `toggle` 不同，select 的携带 `open`，不是 `collapsed`。select 在 `el` 表单中不发送 `values`；从你的状态里读它的值。

**样式：**

```html
<div class="sf sf-select open search" data-id="main.model" data-variant="field" data-size="md">
	<button class="sf-select-btn sel-btn" role="combobox" aria-haspopup="listbox" aria-expanded="false">
		<span class="sf-select-ic"><svg class="ico">…</svg></span>     <!-- the current option's icon -->
		<span class="sf-select-label">Model</span>
		<span class="sf-select-v v">Sonnet 4.5</span>                  <!-- .ph: the placeholder -->
		<svg class="ico sf-select-chev">…</svg>
	</button>
	<!-- a field combobox while open: the trigger is the search line -->
	<button class="sf-select-btn sel-btn searching" role="combobox" aria-expanded="true">
		<span class="sf-select-find-ic"><svg class="ico">…</svg></span>
		<span class="sf-select-field"><span class="sf-select-q">son</span><span class="sf-select-caret"></span></span>
		<span class="sf-select-count">3 of 24</span>
	</button>
	<div class="pop sel-menu sf-select-menu" role="listbox">       <!-- .up over the trigger, .end right-aligned -->
		<div class="sf-select-find">…the search line (quiet)…</div>
		<div class="sf-select-rows">
			<div class="mi-sec sf-select-group" role="presentation">Anthropic</div>
			<div class="mi sf-select-opt cur sel" role="option" aria-selected="true" data-i="0">
				<span class="mi-ck"><svg class="ico">…</svg></span>     <!-- field only -->
				<span class="sf-select-ic">…</span>
				<span class="sf-select-text"><mark class="sf-mark">Son</mark>net 4.5</span>
				<span class="sub">200k</span>
			</div>
			<div class="sf-select-empty">No matches</div>
		</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-select` |
| 外观 / 尺寸 | `.sf-select[data-variant='quiet']`、`[data-size='sm']` |
| 状态 | `.sf-select.open`、`.search`、`.disabled` |
| 触发器 | `.sf-select-btn`（打开时 `[aria-expanded='true']`，作为搜索行时 `.searching`） |
| 触发器部件 | `.sf-select-ic`、`.sf-select-label`、`.sf-select-v`（`.ph`）、`.sf-select-chev`（内部，可能变化） |
| 搜索行 | `.sf-select-find-ic`、`.sf-select-field`、`.sf-select-q`、`.sf-select-caret`、`.sf-select-ph`、`.sf-select-count`、`.sf-select-find`（内部，可能变化） |
| 菜单 | `.sf-select-menu`（`.up`、`.end`）、`.sf-select-rows` |
| 选项 | `.sf-select-opt`（`.cur` 是值，`.sel` 是活动项，`.dis`） |
| 选项部件 | `.mi-ck`、`.sf-select-text`、`.sub`、`mark.sf-mark`（内部，可能变化） |
| 分节标题 / 空文本 | `.sf-select-group`、`.sf-select-empty` |

触发器和菜单复用 kit 的类（`.sel-btn`、`.pop`、`.sel-menu`、`.mi`、`.mi-ck`、`.mi-sec`、`.sub`），所以它们看起来像 Tern 自己的 select；通过 `.sf-select…` 类重新设计样式，它们压过 kit 的。

面板头部中一个由键盘驱动的安静模型选择器：

```lua
local ui = tern.ui

local MODELS = {
	{ value = "sonnet", label = "Sonnet 4.5", detail = "$3 / $15" },
	{ value = "opus", label = "Opus 4.1", detail = "$15 / $75" },
	{ value = "haiku", label = "Haiku 4.5", detail = "$1 / $5" },
}

local function view(state)
	return {
		main = ui.col({
			ui.node("card", { key = "review", head = "Review", ["end"] = "main.review.model" }, {
				ui.node("select", {
					key = "model",
					variant = "quiet",
					label = "Model",
					value = state.model,
					options = MODELS,
					open = state.open,
					active = state.active,
				}),
				ui.text("Reads the diff and leaves comments on the lines it would change."),
			}),
		}),
	}
end

local function index(value)
	for i, m in MODELS do
		if m.value == value then
			return i
		end
	end
	return 1
end

local function key(state, k, cx)
	if not state.open then
		if k.name == "enter" or k.name == "space" or k.name == "down" then
			state.open, state.active = true, state.model
		else
			return false
		end
	elseif k.name == "up" or k.name == "down" then
		local i = index(state.active) + (k.name == "down" and 1 or -1)
		state.active = MODELS[math.clamp(i, 1, #MODELS)].value
	elseif k.name == "enter" then
		state.model, state.open = state.active, false
	elseif k.name == "escape" then
		state.open = false
	else
		return false
	end
end

local function event(state, ev, cx)
	if ev.ev == "change" then
		state.model = ev.value
	elseif ev.ev == "toggle" then
		state.open, state.active = ev.open, state.model
	end
end
```

TSX（TypeScript SDK）中的组合框：程序过滤，Tern 标记：

```tsx
const shown = models.filter((m) => m.label.toLowerCase().includes(query.toLowerCase()))

<select
   variant="field"
   search
   value={model}
   options={shown.map((m) => ({ value: m.id, label: m.label, detail: m.context, group: m.provider }))}
   query={query}
   cursor={cursor}
   total={models.length}
   open={open}
   active={active}
   placeholder="Search models…"
   onChange={(ev) => setModel(ev.value)}
   onToggle={(ev) => setOpen(ev.open)}
/>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-select.light.png" srcset="../figures/elements-input-select.light.png 2x" alt="A field select showing Sonnet 4.5 with its glass menu open: Sonnet 4.5 checked in the accent with default in muted mono, Opus 4.1 highlighted with deep, Haiku 4.5 with fast. Beside it, closed: a select labeled Model showing Opus 4.1 with the Anthropic logo, a small select showing eu-west-1, a placeholder Choose a region… in faint text, and a faded disabled select">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-select.dark.png" srcset="../figures/elements-input-select.dark.png 2x" alt="A field select showing Sonnet 4.5 with its glass menu open: Sonnet 4.5 checked in the accent with default in muted mono, Opus 4.1 highlighted with deep, Haiku 4.5 with fast. Beside it, closed: a select labeled Model showing Opus 4.1 with the Anthropic logo, a small select showing eu-west-1, a placeholder Choose a region… in faint text, and a faded disabled select">
<figcaption><code>field</code> 外观：打开且 <code>active</code> 在 Opus 上，然后是带 <code>label</code> 和图标、<code>sm</code>、占位符和 <code>disabled</code> 的样式。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-select-quiet.light.png" srcset="../figures/elements-input-select-quiet.light.png 2x" alt="A Review card whose head ends in a quiet select, the muted label Model before Sonnet 4.5 on a gray pill, its menu open under it with Sonnet 4.5 in the accent on a tinted row and prices in mono at the right. Under it a bar of small quiet selects: main with a branch icon, Effort high, and the placeholder Run where?">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-select-quiet.dark.png" srcset="../figures/elements-input-select-quiet.dark.png 2x" alt="A Review card whose head ends in a quiet select, the muted label Model before Sonnet 4.5 on a gray pill, its menu open under it with Sonnet 4.5 in the accent on a tinted row and prices in mono at the right. Under it a bar of small quiet selects: main with a branch icon, Effort high, and the placeholder Run where?">
<figcaption>卡片头中的 <code>quiet</code> 外观（它的菜单与触发器的右缘对齐），以及条栏中的 <code>sm</code> quiet select。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-select-search.light.png" srcset="../figures/elements-input-select-search.light.png 2x" alt="Left: a field combobox whose trigger is a search line in an accent ring, a search icon, the query son with a caret and 3 of 24 in mono at the right; its menu groups Sonnet 4.5 and Sonnet 4 under Anthropic and Sonar Pro under Perplexity, with Son marked in each label. Right: a quiet combobox labeled Repo, its menu headed by a search line with the placeholder Find a repository… over three repositories with folder icons">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-select-search.dark.png" srcset="../figures/elements-input-select-search.dark.png 2x" alt="Left: a field combobox whose trigger is a search line in an accent ring, a search icon, the query son with a caret and 3 of 24 in mono at the right; its menu groups Sonnet 4.5 and Sonnet 4 under Anthropic and Sonar Pro under Perplexity, with Son marked in each label. Right: a quiet combobox labeled Repo, its menu headed by a search line with the placeholder Find a repository… over three repositories with folder icons">
<figcaption><code>field</code> 上的 <code>search = true</code>（触发器是搜索行），以及 <code>quiet</code> select 上的（搜索行位于菜单顶端）。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-select-states.light.png" srcset="../figures/elements-input-select-states.light.png 2x" alt="A combobox searching gpt-9 with a menu that says No matches; a narrow select labeled Branch whose long value ends in an ellipsis; a faded disabled quiet select">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-select-states.dark.png" srcset="../figures/elements-input-select-states.dark.png 2x" alt="A combobox searching gpt-9 with a menu that says No matches; a narrow select labeled Branch whose long value ends in an ellipsis; a faded disabled quiet select">
<figcaption>查询没有匹配的选项、长值以省略号截断、被禁用的 <code>quiet</code> select。</figcaption>
</figure>

## `calendar`

供挑选的日期。默认的 `month` 变体是一个月历网格：星期缩写、被选日为一个强调色圆盘、区间为两个由染色带相连的圆盘、今天带环、周末变淡、你标记的日子上有圆点，以及 ‹ › 用来翻月。`week` 变体用于矮窗格：一列预设（"Today"、"Last 7 days"）挨着一条染着区间的七天条。当挑选日期本身就是视图的核心（一个日程、一个报告的窗口）时用它；在表单里，用 [`date`](#date) 字段，它把同样的网格折进一个弹出层。

一切以数据为先：你发送 `value`（一个 `"YYYY-MM-DD"` 日，或在 `range = true` 时一个 `[from, to]` 对），Tern 画它。点击立即显示，事件随后；你的下一个 `value` 胜过用户的挑选。一个区间按任意顺序两次点击：第一个端点先单独显示，同时色带在指针下预览，第二个端点发送一次带排序后两端的 `change`。`min` 之前或 `max` 之后的日子变暗并拒绝点击，‹ › 在不含允许日子的月份处停下。

日期是用户的日历日期，无时刻、无时区。`today` 默认为系统的本地日期；当你的“今天”不同（服务器的时区、一次测试）时发送它。

```lua
local ui = tern.ui

ui.node("row", { gap = "lg" }, {
	ui.node("calendar", {
		key = "trip",
		range = true,
		value = { "2026-10-12", "2026-10-16" },
		month = "2026-10",
	}),
	ui.node("calendar", {
		key = "deploy",
		value = "2026-10-21",
		min = "2026-10-06",
		max = "2026-10-27",
		weekStart = "sun",
		marks = { "2026-10-08", { date = "2026-10-14", tone = "warning" } },
		note = "Deploys run Tue–Thu · 3 scheduled",
	}),
})
```

TSX（TypeScript SDK）中相同的内容：

```tsx
<row gap="lg">
   <calendar key="trip" range value={[from, to]} month="2026-10"
      onChange={(e) => setTrip(e.value)} />
   <calendar key="deploy" value={day} min="2026-10-06" max="2026-10-27"
      weekStart="sun" marks={deploys} note="Deploys run Tue–Thu · 3 scheduled"
      onChange={(e) => setDay(e.value)} />
</row>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-calendar.light.png" srcset="../figures/elements-input-calendar.light.png 2x" alt="Two October 2026 month calendars. Left: a range from the 12th to the 16th as two blue discs joined by a pale blue band, the 30th ringed as today, weekends in gray. Right: a Sunday-first month with the 21st selected, days before the 6th and after the 27th dimmed, colored dots under marked days and a note under the grid.">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-calendar.dark.png" srcset="../figures/elements-input-calendar.dark.png 2x" alt="Two October 2026 month calendars. Left: a range from the 12th to the 16th as two blue discs joined by a pale blue band, the 30th ringed as today, weekends in gray. Right: a Sunday-first month with the 21st selected, days before the 6th and after the 27th dimmed, colored dots under marked days and a note under the grid.">
<figcaption>带今天环的 <code>range</code>，以及带 <code>min</code>、<code>max</code>、<code>marks</code>、<code>weekStart = "sun"</code> 和一条 <code>note</code> 的单日。</figcaption>
</figure>

`week` 变体，带预设：

```lua
ui.node("calendar", {
	key = "window",
	variant = "week",
	range = true,
	value = { "2026-10-24", "2026-10-30" },
	preset = "7d",
	presets = {
		{ id = "today", label = "Today" },
		{ id = "yesterday", label = "Yesterday" },
		{ id = "7d", label = "Last 7 days" },
		{ id = "30d", label = "Last 30 days" },
		{ id = "custom", label = "Custom…" },
	},
	note = "7 days · 1,284 runs",
})
```

TSX 中相同的内容：

```tsx
<calendar key="window" variant="week" range value={win} preset={preset}
   presets={PRESETS} note={`${days} days · ${runs} runs`}
   onSelect={(e) => applyPreset(e.item)} onChange={(e) => setWin(e.value)} />
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-calendar-week.light.png" srcset="../figures/elements-input-calendar-week.light.png 2x" alt="A presets column (Today, Yesterday, Last 7 days highlighted in blue, Last 30 days, Custom…) beside the title Oct 24 – 30 in mono and a strip of seven days, Saturday the 24th to Friday the 30th, the ends as blue rounded squares joined by a pale blue band, with 7 days · 1,284 runs under it.">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-calendar-week.dark.png" srcset="../figures/elements-input-calendar-week.dark.png 2x" alt="A presets column (Today, Yesterday, Last 7 days highlighted in blue, Last 30 days, Custom…) beside the title Oct 24 – 30 in mono and a strip of seven days, Saturday the 24th to Friday the 30th, the ends as blue rounded squares joined by a pale blue band, with 7 days · 1,284 runs under it.">
<figcaption><code>variant = "week"</code>：预设挨着以区间终点为止的七天。</figcaption>
</figure>

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"month"` \| `"week"` | `"month"` | 一个月历网格，或周条旁边的预设 |
| `value` | `string` \| `[string, string \| null]` | 无 | 选中的内容：一个 `"YYYY-MM-DD"` 日，或在 `range` 下的 `[from, to]` 两端（先后皆可；`[from, null]` 显示一个等待其终点的区间）。变化胜过用户的挑选 |
| `range` | `boolean` | `false` | 挑选一个区间（两次点击）而不是一天 |
| `month` | `string` | `value` 起点的月份，否则 `today` 的月份 | 显示的月份，`"YYYY-MM"`（`month` 变体）。‹ › 在本地翻页；变化获胜 |
| `today` | `string` | 系统的本地日期 | 画上今天环的日子，`"YYYY-MM-DD"` |
| `min` | `string` | 无 | 可挑选的第一天；更早的日子变暗并拒绝点击 |
| `max` | `string` | 无 | 可挑选的最后一天 |
| `weekStart` | `"mon"` \| `"sun"` | `"mon"` | 月历网格的第一列 |
| `marks` | `(string \| {date: string, tone?: string})[]` | `[]` | 带圆点的日子，强调色或[色调](/notes/tern/styles/#tones)的颜色 |
| `cursor` | `string` | 无 | 你的键所在的日子，画着焦点环 |
| `presets` | `{id: string, label?: string}[]` | `[]` | `week` 变体的预设列（`label` 默认为 `id`）；没有时隐藏该列 |
| `preset` | `string` | 无 | 活动预设的 `id`。变化胜过用户的选择 |
| `note` | `string` | 无 | 日子下方一行柔和的文本（一个计数、一条提示） |

| 变体 | 外观 | 用于 |
| --- | --- | --- |
| `month`（默认） | 标题、‹ ›、星期缩写、一个 7 列的圆形日期网格 | 月份本身就是视图时挑选一天或一个区间 |
| `week` | 预设列；一个等宽数字的区间标题，七天为圆角方块，区间被染色 | 矮窗格中的报告或日志窗口 |

**子节点：** 无（被忽略）。

**事件：**

| 事件 | 载荷 | 何时 |
| --- | --- | --- |
| `change` | `{ev = "change", id, value}`：一个 `"YYYY-MM-DD"` 字符串，或在 `range` 下排序后的 `[from, to]` | 用户挑选了一天，或一个区间的第二个端点 |
| `select` | `{ev = "select", id, item}`：预设的 `id` | 用户选择了一个预设（`week`）。设置 `value`（和 `preset`）来应用它 |
| `action` | `{ev = "action", id, act = "month", value = "YYYY-MM"}` | 用户用 ‹ › 翻到了另一个月份。如果你绘制 `marks` 就加载那个月的；把 `month` 镜像过来是可选的 |

在 `week` 变体中的一次挑选还会在本地清除活动预设（区间现在是用户自己的了）；发送 `preset` 来再次设置它。

**键盘：** 日历从不取得焦点；你的程序拥有按键并驱动属性：用方向键移动 `cursor`（←→ 一天，↑↓ 一周），用 Page Up/Down 换 `month`，在 Enter 时设置 `value`。对区间，第一次 Enter 后发送 `[from, null]`，第二次后发送 `[from, to]`。

**失效的面板：** 一个已关闭的面板或以 `listen = false` 打开的面板仍然绘制并翻月，但不挑选、不发送。

**样式：**

```html
<div class="sf sf-calendar" data-id="main.trip" data-variant="month">
	<div class="sf-cal-month">
		<div class="sf-cal-head">
			<span class="sf-cal-title">October 2026</span>
			<span class="sf-cal-nav"><button class="sf-cal-step" data-nav="-1">…</button><button class="sf-cal-step" data-nav="1">…</button></span>
		</div>
		<div class="sf-cal-wds"><span class="sf-cal-wd">M</span>…</div>
		<div class="sf-cal-days" role="grid">
			<span class="sf-cal-pad"></span>…
			<span class="sf-cal-day from" data-day="2026-10-12" role="gridcell" aria-selected="true"><span class="n">12</span></span>…
		</div>
		<div class="sf-cal-note" hidden></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点及其变体 | `.sf-calendar`、`[data-variant='week']` |
| 月份标题、翻页 | `.sf-cal-title`、`.sf-cal-step`（越过 `min`/`max` 时 `.off`） |
| 星期缩写 | `.sf-cal-wd` |
| 一天、它的数字、它的圆点 | `.sf-cal-day`、`.sf-cal-day .n`、`.sf-cal-day .dot` |
| 日期状态 | `.today`、`.wkend`、`.off`、`.cur`、`.sel`（单日）、`.from`、`.to`、`.in`（区间之内）、`.pre`（挑选区间时悬停的那个端点；日子带 `.previewing`） |
| 一行的首 / 尾日 | `.sf-cal-day.l`、`.sf-cal-day.r` |
| 预设（`week`） | `.sf-cal-presets`、`.sf-cal-preset`（活动的 `.on`） |
| 提示 | `.sf-cal-note` |

日子在每种区域中都是 `12.5px` Geist 配等宽数字；标题、星期缩写和预设是无衬线的。月份日子是 34 × 32px 的单元格配 28px 圆盘；周的日子是 36 × 40px 配圆角方块。`.sf-calendar` 上的自定义属性 `--cal-w`、`--cal-h`、`--cal-n`（单元格宽、高、圆盘）和 `--cal-band`（区间染色）改变它的尺寸和色调。

## `date`

一个日期字段：值以等宽数字显示（"Oct 30, 2026"）并带一个日历图标。点击在字段下方的一个弹出层里打开月历；挑选一天（或一个区间的第二个端点）发送 `change` 并关闭它，点击外面也关闭它。在表单和设置中使用它，整个日历在那里会占太多空间。它接受与 `calendar` 月份相同的日期属性并绘制相同的网格。

```lua
ui.node("col", { gap = "md" }, {
	ui.node("date", { key = "due", value = "2026-10-30" }),
	ui.node("date", { key = "start", placeholder = "Start date", min = state.today }),
	ui.node("date", { key = "sprint", range = true, value = { "2026-10-19", "2026-10-30" } }),
})
```

TSX 中相同的内容：

```tsx
<col gap="md">
   <date key="due" value={due} onChange={(e) => setDue(e.value)} />
   <date key="start" placeholder="Start date" min={today} onChange={(e) => setStart(e.value)} />
   <date key="sprint" range value={sprint} onChange={(e) => setSprint(e.value)} />
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-date.light.png" srcset="../figures/elements-input-date.light.png 2x" alt="Three closed date fields: Oct 30, 2026; a gray Start date placeholder; and the range Oct 19 – 30, 2026. Beside them an open field with a blue focus ring and, under it, a glass popover holding the October 2026 month with the 30th filled blue.">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-date.dark.png" srcset="../figures/elements-input-date.dark.png 2x" alt="Three closed date fields: Oct 30, 2026; a gray Start date placeholder; and the range Oct 19 – 30, 2026. Beside them an open field with a blue focus ring and, under it, a glass popover holding the October 2026 month with the 30th filled blue.">
<figcaption>关闭的字段（一天、<code>placeholder</code>、一个 <code>range</code>）和打开并带日历的字段。</figcaption>
</figure>

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | `string` \| `[string, string \| null]` | 无 | 同 `calendar`；字段显示 `"Oct 30, 2026"`，区间为 `"Oct 19 – 30, 2026"` |
| `range` | `boolean` | `false` | 挑选区间；弹出层保持打开直到第二个端点 |
| `open` | `boolean` | `false` | 弹出层显示。点击字段在本地翻转它；变化获胜 |
| `placeholder` | `string` | `"Pick a date"`（带 `range` 时 `"Pick dates"`） | 没有 `value` 时在字段中显示 |
| `month`、`today`、`min`、`max`、`weekStart`、`marks`、`cursor`、`note` | | | 同 `calendar`，用于弹出层的月份 |

**子节点：** 无（被忽略）。

**事件：**

| 事件 | 载荷 | 何时 |
| --- | --- | --- |
| `toggle` | `{ev = "toggle", id, collapsed}`：打开时 `false`，关闭时 `true` | 点击字段、点击打开的弹出层之外，或一次关闭了它的挑选 |
| `change` | `{ev = "change", id, value}` | 同 `calendar`；后跟 `collapsed = true` 的 `toggle` |
| `action` | `{ev = "action", id, act = "month", value = "YYYY-MM"}` | 同 `calendar` |

**键盘：** 字段从不取得焦点。要用键盘打开它，设 `open = true`，像对 `calendar` 那样驱动 `cursor` 和 `month`，在 Enter 时设置 `value`，并在 Enter 或 Escape 时设 `open = false`。

**样式：**

```html
<div class="sf sf-date open" data-id="main.due" data-variant="month">
	<button class="sf-date-box" aria-haspopup="dialog" aria-expanded="true">
		<span class="sf-date-val">Oct 30, 2026</span><svg class="sf-date-ic">…</svg>
	</button>
	<div class="sf-date-pop" role="dialog">
		<div class="sf-cal-month">…as calendar…</div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点、打开 | `.sf-date`、`.sf-date.open` |
| 字段框 | `.sf-date-box`（环是它的 `box-shadow`） |
| 值、占位符 | `.sf-date-val`、`.sf-date-val.ph` |
| 图标 | `.sf-date-ic` |
| 弹出层 | `.sf-date-pop` |
| 它的月份 | 上文每个 `calendar` 的选择器，位于 `.sf-date` 之下 |

字段高 30px，宽至少 184px，是一个像 `input` 的 `--l1` 井，打开时有强调环。弹出层是玻璃质感的（`--pop-filter`），12px 圆角，在字段下 6px，它的日子是 32 × 30px。

## `slider`

沿轨道拖动的一个值，或带两个滑钮的一个区间。用于用户凭手感设定而不是键入的数字：一个不透明度、一个字号、一个模型的 temperature、一个延迟窗口。值以等宽数字显示在轨道旁边，按你说的格式（`72%`、`13 px`、`200 ms – 1.2 s`）。

两种外观。`default` 是 kit 的滑块，Tern 自己的设置用的那个：一条细的中性轨道填充到一个白色滑钮，标签在左、值在右，一行 28px，在设置的 `col` 中对齐。`accent` 用于视图真正关心的那个控件：标签和值位于一条强调色填充、步进处带刻度的轨道之上，两端值位于其下，指针落在轨道上或拖动时滑钮上方的一个气泡显示值。任一外观在 `value` 是一个对时都变成区间。

滑块像 `el` 控件一样仅指针操作：按压轨道把最近的滑钮移到那里，拖动跟随指针，立刻画出来；它从不取得焦点，所以键仍是你的。松开时发送带新值的 `change`。用户设定的值一直留在屏幕上，直到你程序的 `value` 变化，那时它获胜；把 `change` 镜像到 `value` 的程序一直是所有者。

**构建它：** `tern.ui.node("slider", { value = …, min = …, max = … })`。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `value` | number 或 `{ number, number }` | `min` | 值。一个对（`{ lo, hi }`）画一个带两个滑钮的区间；它会被排好序。收敛到 `min`..`max` 并移动到最近的步进 |
| `min` | number | `0` | 低端 |
| `max` | number | `100` | 高端。低于 `min` 按 `min` 读取 |
| `step` | number | 跨度数量级的一百分之一 | 值之间的距离，从 `min` 起算：画出的和发送的每个值都是 `min + n × step`。没有它时，0–1 跨度用 `0.01`，0–100 用 `1`，0–2000 用 `10`。不在步进上的 `max` 只有恰好落在某一步上时才可达 |
| `label` | string | 无 | 左侧的名字（`accent` 中在轨道之上）；滑钮念出它（`aria-label`，区间上是 "`label`, minimum/maximum"） |
| `unit` | string | 无 | 写在数字之后：`%`、`°`、`×`、`x`、`‰`、`′`、`″` 紧贴它（`72%`），其他在空格之后（`13 px`）。仅用于 `format: "number"` |
| `format` | `"number"` \| `"percent"` \| `"duration"` | `"number"` | 值的读法。`number`：带步进小数位的值（step `0.1` 时 `0.6`），然后 `unit`。`percent`：以百分比读一个小数（`0.9` → `90%`）。`duration`：毫秒读作 `0`、`200 ms`、`1.2 s`、`1 min 30 s` |
| `ticks` | boolean、number 或 `{ number }` | `accent`：给了 `step` 且至多 40 个时每步一个；`default`：无 | 轨道之下的刻度线。`true` 每步一个（至多 100），一个数字把轨道分成等长的那么多份（`4` → 0, 25, 50, 75, 100%），一个列表在其中每个值处放一个。`false` 一个也不画 |
| `variant` | `"default"` \| `"accent"` | `"default"` | 外观（下文）。其他值按 `default` 读取 |
| `disabled` | boolean 或 string | `false` | 变暗且失效：滑钮不动、什么都不发送；类 `disabled`，`aria-disabled="true"`。字符串是原因，作为轨道的工具提示显示 |
| `input` | boolean | `false` | 按压或拖动移动滑钮时随每个新值也发送 `input`，用于实时预览（下文） |

公共属性也可用：`title`、`aria`、`tone`、`key`、`actions` 和 flex 属性。滑块填满它得到的宽度；轨道取标签和值留下来的部分（至少 96px）。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `default` | 一行：`--t2` 的标签，一条填充在 `--t3` 中到一个 14px 白滑钮的 4px `--l2` 轨道，右侧 `12px` 等宽 `--t2` 的值（最小值时 `--t3`）。悬停把填充加深到 `--t2` | 设置、一列相关的值、任何挨着其他控件的场合 |
| `accent` | 标签（`--t1`）和值在轨道之上；填充为 `--accent`，16px 滑钮是 2.5px 强调环中的 `--bg-4` 圆盘；刻度以 `--l4` 在轨道之下，两端值以 `11.5px` 等宽 `--t3` 在刻度之下；悬停或拖动时一个反色的气泡带着值出现在滑钮上方 | 视图或步骤真正关心的那一个值：一个模型的 temperature、一个预算、一个窗口 |

按住的滑钮微微膨胀（到 114%，`accent` 中 112%）并一比一地跟随指针；一次点击让滑钮和填充用 .14 s 滑到那里。值列保持其最宽值的宽度（至少七个字符），因此拖动时轨道不移动，一列短值的滑块对齐各自的轨道。在区间上，离按压更近的滑钮接到它并停在另一个滑钮处，绝不越过；从两个滑钮合在一起的状态，拖动会把沿该方向的那个带走。Tern 或系统的减弱动效下，没有任何东西滑行。

**子节点：** 无（被忽略）。

**事件：** 一次改变了值的拖动松开（或对轨道的点击）发送

```lua
{ ev = "change", id = "<the slider's id>", value = 0.6 }          -- one value
{ ev = "change", id = "<the slider's id>", value = { 200, 1200 } } -- a range
```

值按画出的样子收敛并步进；整数以整数到达。松开时值没有变化就什么都不发送。带 `input = true` 时，按压和拖动还在每个值被到达时发送它，先于松开的 `change`：

```lua
{ ev = "input", id = "<the slider's id>", value = 0.6 }
```

滑钮每次落到另一个步进发一次，停在同一个步进上时不发；当一次的代价超过一帧时在你的处理器里做节流或防抖。没有 `input` 时拖动期间什么也不发送。一个被禁用的滑块，或处于已关闭面板或以 `listen = false` 打开面板上的滑块，什么也不发送也不移动。

**键盘：** 滑块从不取得焦点。要从键盘移动它，在你的程序里处理键（←/→ 一个 `step`，Home/End 到两端）并设置 `value`；用按键图例展示这些键。

**样式：**

```html
<div class="sf sf-slider range ticked" data-id="main.latency" data-variant="accent">
	<span class="sf-slider-label">Latency</span>
	<div class="sf-slider-track">
		<div class="sf-slider-rail">
			<div class="sf-slider-fill"></div>
			<div class="sf-slider-ticks" aria-hidden="true"><i class="sf-slider-tick"></i>…</div>
			<span class="sf-slider-thumb lo" role="slider" aria-label="Latency, minimum"
				aria-valuemin="0" aria-valuemax="2000" aria-valuenow="200" aria-valuetext="200 ms">
				<span class="sf-slider-bubble" aria-hidden="true">200 ms</span>
			</span>
			<span class="sf-slider-thumb hi" role="slider" …><span class="sf-slider-bubble">1.2 s</span></span>
		</div>
		<div class="sf-slider-ends" aria-hidden="true"><span class="lo">0</span><span class="hi">2 s</span></div>
	</div>
	<span class="sf-slider-value" aria-hidden="true">200 ms – 1.2 s</span>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-slider` |
| 变体 | `.sf-slider[data-variant='accent']` |
| 区间 / 带刻度 | `.sf-slider.range`、`.sf-slider.ticked` |
| 禁用 | `.sf-slider.disabled`（滑钮 `[aria-disabled='true']`） |
| 拖动中 | `.sf-slider.drag`，被按住的滑钮 `.sf-slider-thumb.held` |
| 标签 / 值文本 | `.sf-slider-label`、`.sf-slider-value`（最小值时 `.min`） |
| 轨道（指针的）/ 内轨 / 填充 | `.sf-slider-track`、`.sf-slider-rail`、`.sf-slider-fill` |
| 滑钮 | `.sf-slider-thumb`（`.lo`、`.hi`；`.hi` 只在区间上显示） |
| 刻度 | `.sf-slider-tick`（内部，可能变化） |
| 气泡 / 两端值 | `.sf-slider-bubble`、`.sf-slider-ends`（仅 `accent`；内部，可能变化） |

标签以所在区域的字体绘制（应用中无衬线，默认区域中等宽）；值、两端值和气泡始终是带等宽数字的 Geist。

```lua
local ui = tern.ui

return ui.node("col", { gap = "sm" }, {
	ui.node("slider", { label = "Opacity", value = 72, step = 1, unit = "%" }),
	ui.node("slider", { label = "Font size", min = 9, max = 24, step = 1, value = 13, unit = "px" }),
	ui.node("slider", {
		label = "Latency", min = 0, max = 2000, step = 50,
		value = { 200, 1200 }, format = "duration",
	}),
	ui.node("slider", {
		key = "temperature", label = "Temperature", variant = "accent",
		min = 0, max = 1, step = 0.1, value = state.temperature,
	}),
})
```

块像这样镜像事件：

```lua
local function event(state, ev)
	if ev.ev == "change" and ev.id == "main.temperature" then
		state.temperature = ev.value
	end
end
```

TSX（TypeScript SDK）中相同的内容：

```tsx
<col gap="sm">
   <slider label="Opacity" value={opacity} step={1} unit="%" onChange={(v) => setOpacity(v)} />
   <slider label="Latency" min={0} max={2000} step={50} value={[lo, hi]} format="duration"
      onChange={([a, b]) => setWindow(a, b)} />
   <slider variant="accent" label="Temperature" min={0} max={1} step={0.1} value={temperature}
      onChange={setTemperature} />
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-slider.light.png" srcset="../figures/elements-input-slider.light.png 2x" alt="Four sliders in a column, each a label at the left, a thin gray track filled to a white thumb and a mono value at the right: Opacity at 72%, Font size at 13 px, Line height at 1.45 with five ticks under the track and a faded, disabled Volume at 40; below them Latency as a range from 200 ms to 1.2 s with two thumbs">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-slider.dark.png" srcset="../figures/elements-input-slider.dark.png 2x" alt="Four sliders in a column, each a label at the left, a thin gray track filled to a white thumb and a mono value at the right: Opacity at 72%, Font size at 13 px, Line height at 1.45 with five ticks under the track and a faded, disabled Volume at 40; below them Latency as a range from 200 ms to 1.2 s with two thumbs">
<figcaption><code>default</code> 外观：带单位的值、<code>ticks</code>、一个被禁用的滑块，以及一个带 <code>format: "duration"</code> 的区间。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-slider-accent.light.png" srcset="../figures/elements-input-slider-accent.light.png 2x" alt="Three accent sliders, each with its label and value over a blue-filled track, ring thumbs, ticks under the track and the end values under the ticks: Temperature at 0.6 with a bubble reading 0.6 over its thumb, Top P at 90%, and Latency as a range from 200 ms to 1.2 s">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-slider-accent.dark.png" srcset="../figures/elements-input-slider-accent.dark.png 2x" alt="Three accent sliders, each with its label and value over a blue-filled track, ring thumbs, ticks under the track and the end values under the ticks: Temperature at 0.6 with a bubble reading 0.6 over its thumb, Top P at 90%, and Latency as a range from 200 ms to 1.2 s">
<figcaption><code>accent</code> 外观：每步一个刻度、两端值、一个区间，以及被悬停或拖动的滑钮携带的气泡。</figcaption>
</figure>

## `switch`

Tern 外观的一个开/关设置，与 Tern 自己的设置里用的开关相同。点击开关或它的标签会立即翻转它并发送 `change`；你的程序保持状态并以 `on` 回应。当一项选择立即生效（换行、跟随输出、遥测）时用它；对随表单提交的选择，用 [`el` 复选框](/notes/tern/elements/el/)。

三种外观：`default` 是 kit 的 36×22 开关，带 `label`（及其下方的 `hint`）时它填满所在行成为一个设置行：文字在左，开关在右。`compact` 是 26×15 的开关，标签在它右边，用于密集列表和工具栏。`segment` 是双态的分段控件，Off | On，在等宽区域里也读得清楚；`labels` 重命名两侧。

它像 `el` 控件一样仅指针操作：从不取得焦点，所以键仍是你的。从键盘驱动它的方式是自己改变 `on`。

**构建它：** `tern.ui.node("switch", { label = …, on = … })`。

```lua
local ui = tern.ui

ui.node("col", { gap = "sm" }, {
	ui.node("switch", { key = "wrap", label = "Wrap long lines",
		hint = "Soft-wrap instead of scrolling", on = state.wrap }),
	ui.node("switch", { key = "follow", variant = "compact",
		label = "Follow output", on = state.follow }),
	ui.node("switch", { key = "telemetry", variant = "segment",
		label = "Telemetry", on = state.telemetry }),
})
```

TSX（TypeScript SDK）中相同的内容：

```tsx
<col gap="sm">
   <switch label="Wrap long lines" hint="Soft-wrap instead of scrolling" on={wrap} onChange={(v) => setWrap(v)} />
   <switch variant="compact" label="Follow output" on={follow} onChange={setFollow} />
   <switch variant="segment" label="Theme" labels={['Light', 'Dark']} on={dark} onChange={setDark} />
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-switch.light.png" srcset="../figures/elements-input-switch.light.png 2x" alt="Three columns of switches: settings rows Wrap long lines (on, with the hint Soft-wrap instead of scrolling), Show timestamps (off) and a dimmed disabled Sync settings; compact switches Follow output, Show hidden files, Group by status and a disabled Locked; segments Auto-update On, Telemetry Off and Theme Light | Dark set to Dark">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-switch.dark.png" srcset="../figures/elements-input-switch.dark.png 2x" alt="Three columns of switches: settings rows Wrap long lines (on, with the hint Soft-wrap instead of scrolling), Show timestamps (off) and a dimmed disabled Sync settings; compact switches Follow output, Show hidden files, Group by status and a disabled Locked; segments Auto-update On, Telemetry Off and Theme Light | Dark set to Dark">
<figcaption>三种外观：<code>default</code> 设置行、<code>compact</code> 列表开关和 <code>segment</code> 控件。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-switch-mono.light.png" srcset="../figures/elements-input-switch-mono.light.png 2x" alt="In a mono region: compact switches --follow (on) and --all (off), segments cache On and mode dry | live set to dry">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-switch-mono.dark.png" srcset="../figures/elements-input-switch-mono.dark.png 2x" alt="In a mono region: compact switches --follow (on) and --all (off), segments cache On and mode dry | live set to dry">
<figcaption>默认等宽区域中的 <code>compact</code> 和 <code>segment</code>。</figcaption>
</figure>

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `on` | boolean | `false` | 开关是否打开：类 `on`，`aria-checked="true"`。`on` 的变化胜过用户的本地翻转 |
| `variant` | `"default"` \| `"compact"` \| `"segment"` | `"default"` | 外观（下文）。其他值按 `default` 读取 |
| `label` | string | 无 | 设置的名字；也是开关的可访问名称。带标签的开关填满所在行（类 `row`） |
| `hint` | string | 无 | 标签下方一行柔和的文本，按需要换行 |
| `labels` | `{ string, string }` | `{ "Off", "On" }` | `segment` 两侧的文字，off 在前。其他变体忽略它 |
| `disabled` | boolean 或 string | `false` | 变暗且失效：点击不翻转、不发送，类 `disabled`，`aria-disabled="true"`。字符串是原因，作为工具提示显示（它胜过 `title`） |

公共属性也可用：`key`（本地翻转由它在兄弟之间记住，否则按 id）、`title`、`tone`、`actions` 和 flex 属性。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `default` | 一个 36×22 药丸，关时 `--l3`（深色中 13% 白）、开时 `--accent`，两种主题中都是白色滑钮；标签和提示在左，开关在右 | 设置页和偏好卡片 |
| `compact` | 一个 26×15 药丸配 12px 滑钮，标签在它右边；行高 22px | 密集列表、过滤器、工具栏 |
| `segment` | `--l1` 上的 28px 分段控件：Off 之下一个抬起的卡片滑钮，On 之下强调色调和强调色文字；标签在左 | 一项以文字读得更好的设置，等宽区域 |

滑钮沿弹簧滑动（`--out`，.32 s）并在被按时朝目的地拉伸；分段的滑钮同样滑动。动效在减弱动效、`.sf-still` 和 `.sf-paused` 下停止。被禁用的开关以 45% 不透明度绘制。

**子节点：** 无（被忽略）。

**事件：** 点击开关或其标签（`segment` 上，点击它不所在的一侧，或点击标签来翻转）发送

```lua
{ ev = "change", id = "<the switch's id>", value = true }  -- the new state
```

开关立刻画出新状态并保持它，按 `key`，直到你的程序发送一个与上次画出的不同的 `on`；那时 `on` 获胜。把 `value` 镜像到 `on`，你就一直是所有者。被禁用的开关，以及处于已关闭面板或以 `listen = false` 打开面板上的每个开关，都不翻转、不发送。

**键盘：** 没有自己的。你的程序拥有按键：翻转你的状态并发送新的 `on`（比如已聚焦行上的 Space）。

**样式：**

```html
<div class="sf sf-switch row on" data-id="main.wrap" data-variant="default"
	role="switch" aria-checked="true" aria-disabled="false" aria-label="Wrap long lines">
	<span class="sf-switch-text">
		<span class="sf-switch-label">Wrap long lines</span>
		<span class="sf-switch-hint">Soft-wrap instead of scrolling</span>
	</span>
	<span class="sf-switch-track" aria-hidden="true"><span class="sf-switch-knob"></span></span>
	<!-- segment: <span class="sf-switch-seg" aria-hidden="true">
		<span class="sf-switch-thumb"></span>
		<span class="sf-switch-opt off">Off</span><span class="sf-switch-opt on">On</span>
	</span> -->
</div>
```

`compact` 把轨道放在文本之前。

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-switch` |
| 变体 | `.sf-switch[data-variant='compact']`、`[data-variant='segment']` |
| 开 / 禁用 | `.sf-switch.on`（`[aria-checked='true']`）、`.sf-switch.disabled`（`[aria-disabled='true']`） |
| 带标签的行 | `.sf-switch.row` |
| 标签 / 提示 | `.sf-switch-label`、`.sf-switch-hint`（在 `.sf-switch-text` 中） |
| 轨道 / 滑钮 | `.sf-switch-track`、`.sf-switch-knob` |
| 分段、滑钮、两侧 | `.sf-switch-seg`、`.sf-switch-thumb`、`.sf-switch-opt.off`、`.sf-switch-opt.on` |

## `button`

Tern 外观的一个按钮：一个标签、一个可选的前导图标，以及执行相同动作的按键的键帽。点击发送一个 `action` 事件；在你程序回应之前什么也不发生。视图中每个动作用它；[设计指南](/notes/tern/guides/design/#buttons)说明了哪个变体和尺寸用在哪里。

按钮按内容取尺寸且从不拉伸，即使作为 `col` 的子节点也不（除非你给它 `grow`，否则它保持 `align-self: flex-start`）。它像 `el` 控件一样仅指针操作：从不取得焦点，所以键仍是你的，而 `keys` 告诉用户该按哪一个。

**构建它：** `tern.ui.button(text, props?)`（见 [UI 构建器](/notes/tern/reference/ui/#button)），或 `tern.ui.node("button", { text = …, variant = … })`。在 SDK 中，按钮的字符串子节点成为它的 `text`，正如徽章的那样。

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `text` | string | `""` | 标签。带 `icon` 时为空画出一个仅图标按钮：给它 `title` 或 `aria` |
| `icon` | 图标名 | 无 | [Tern 的图标集](/notes/tern/elements/data/#icon-names)中的前导图标：14px，`sm` 时 12px |
| `keys` | `{ string }` | 无 | 标签之后的键帽，命名方式与 [`kbd`](/notes/tern/elements/data/#kbd) 相同。只用于显示：键由你的程序处理。没有 `title` 时，工具提示是标签和键（`Refresh  R`） |
| `variant` | `"default"` \| `"primary"` \| `"quiet"` \| `"danger"` | `"default"` | 外观（下文）。其他值按 `default` 读取 |
| `size` | `"sm"` \| `"md"` | `"md"` | `md` 高 28px，用于头部、条栏和表单；`sm` 高 22px，用于行和内联使用 |
| `on` | boolean | `false` | 一个按下的切换：类 `on`，`aria-pressed="true"`，以强调色调绘制 |
| `disabled` | boolean 或 string | `false` | 变暗且失效：不发送任何东西，类 `disabled`，`aria-disabled="true"`。字符串是原因，作为工具提示显示（它胜过 `title`） |
| `busy` | boolean | `false` | 一个旋转指示占据图标的位置（或领先于标签），按钮不发送任何东西并保持其宽度；类 `busy`，`aria-busy="true"` |

公共属性也可用：`title`、`aria`、`tone`（为你的样式表设置 `--tc`）、`actions` 和 flex 属性。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `default` | `--fill-2` 上的 `--t2` 文本，带 `--l2` 细线环；悬停提升为 `--l2` 上的 `--t1` | 大多数动作 |
| `primary` | 品牌渐变（`--grad`）上的 `--grad-ink` 文本，带柔和的强调光晕 | 视图为之存在的那一个动作 |
| `quiet` | 无底色、无环，`--t2` 文本；悬停染上 `--l1` | 条栏和头部中的次要动作，取消 |
| `danger` | 9% `--bad` 色调上的 `--bad` 文本，无环；悬停把色调加深到 15% | 破坏性动作本身 |

`keys` 作为安静的后缀画在标签之后，不是键帽：键字形用按钮自己的文本颜色、强度减半（`primary` 上 65%），11.5px 无衬线。工具提示仍然把它们画成键帽。

一次按压把按钮立即缩放到 98% 并在 .3 s 内释放；悬停即时到达、在 .15 s 内离开。被禁用的按钮以 45% 不透明度绘制。光标是点手，禁用或忙碌时是箭头。

**子节点：** 无（被忽略）。

**事件：** 点击发送

```lua
{ ev = "action", id = "<the button's id>", act = "click" }
```

按钮有 `actions.click` 时 `act` 就是它，所以 `actions = { click = "deploy" }` 发送 `act = "deploy"`（`name=value` 动作带 `value`，按住修饰键带 `mods`，`el` 表单内带 `values`，与任何动作一样）。被禁用或忙碌的按钮什么也不发送，连它的 `dblclick` 也不。`dblclick` 和 `menu` 动作在其他方面与任何节点上一样生效。复制一个视图把按钮写为 `[Label]`。

**样式：**

```html
<button class="sf sf-button" data-id="main.bar.deploy" data-variant="primary" data-size="md"
	title="Deploy  ⌘ ⏎">
	<span class="sf-btn-ic"><svg class="ico">…</svg></span>   <!-- busy: <span class="sf-orbit"><i></i></span> -->
	<span class="sf-btn-label">Deploy</span>
	<span class="sf-kbd kbds"><span class="kbd">⌘</span><span class="kbd">⏎</span></span>
</button>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-button` |
| 变体 / 尺寸 | `.sf-button[data-variant='primary']`、`[data-size='sm']` |
| 按下的切换 | `.sf-button.on`、`[aria-pressed='true']` |
| 禁用 / 忙碌 | `.sf-button.disabled`（`[aria-disabled='true']`）、`.sf-button.busy`（`[aria-busy='true']`） |
| 仅图标 | `.sf-button.only-ic` |
| 图标 / 标签 | `.sf-btn-ic`、`.sf-btn-label`（内部，可能变化） |
| 忙碌旋转指示 | `.sf-button .sf-orbit`（内部，可能变化） |
| 键 | `.sf-button .kbd`（内部；后缀的字形，不是键帽） |

`md` 是 `500 12.5px` 无衬线，`padding: 0 10px`，6px 间距和 8px 圆角；`sm` 是 `500 12px` 无衬线，`padding: 0 8px`，5px 间距和 6px 圆角。两者在每种区域（等宽与否）中都画成无衬线。按钮不携带 `.sf-act`；它用自己的规则显示点手。

```lua
local ui = tern.ui

return ui.col({
	ui.row({
		ui.button("Deploy", { variant = "primary", keys = { "cmd", "enter" }, actions = { click = "deploy" } }),
		ui.button("Refresh", { icon = "repeat", keys = { "r" }, actions = { click = "refresh" } }),
		ui.button("Follow", { variant = "quiet", on = true, actions = { click = "follow" } }),
		ui.button("Delete", { variant = "danger", actions = { click = "delete" } }),
	}),
	ui.row({
		ui.button("Approve", { size = "sm", actions = { click = "approve" } }),
		ui.button("Retry", { size = "sm", icon = "repeat" }),
		ui.button("Saving", { size = "sm", busy = true }),
		ui.button("Publish", { size = "sm", disabled = "Sign in to publish" }),
		ui.button("", { size = "sm", icon = "more", title = "More actions" }),
	}),
})
```

TSX（TypeScript SDK）中相同的内容，处理器在那里替你设置点击动作：

```tsx
<row>
   <button variant="primary" keys={['cmd', 'enter']} onClick={deploy}>Deploy</button>
   <button icon="repeat" keys={['r']} onClick={refresh}>Refresh</button>
   <button variant="quiet" on={follow} onClick={toggleFollow}>Follow</button>
   <button variant="danger" onClick={askDelete}>Delete</button>
</row>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-button.light.png" srcset="../figures/elements-input-button.light.png 2x" alt="Two rows of buttons. Medium: a gradient Deploy button with a quiet ⌘⏎ after its label, a ringed Refresh button with an icon and a quiet R after its label, a quiet Follow toggle drawn in an accent tint, and a red-tinted Delete button. Small: an Approve, a Retry with an icon, a Saving button with a spinner, a faded Publish and an icon-only More button">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-button.dark.png" srcset="../figures/elements-input-button.dark.png 2x" alt="Two rows of buttons. Medium: a gradient Deploy button with a quiet ⌘⏎ after its label, a ringed Refresh button with an icon and a quiet R after its label, a quiet Follow toggle drawn in an accent tint, and a red-tinted Delete button. Small: an Approve, a Retry with an icon, a Saving button with a spinner, a faded Publish and an icon-only More button">
<figcaption><code>md</code> 的四个变体，然后是 <code>sm</code> 的 <code>busy</code>、<code>disabled</code> 和一个仅图标按钮。</figcaption>
</figure>

表格行内的按钮请用[按钮单元格](/notes/tern/elements/data/#table)，它会随动作发送所在的行。

## `buttons`

作为同一个控件绘制的一组 [`button`](#button) 节点。当动作彼此相关时用它：撤销与重做、上一页 / 今天 / 下一页、由 `on` 切换组成的视图切换、一个动作带它的选项菜单，或窗格顶部那条图标工具带。子节点仍是普通按钮：各自发送自己的 `action`、显示自己的工具提示，并且可以 `on`、`disabled` 或 `busy`。组只是把它们画在一起。

组按内容取尺寸且从不拉伸（在 `col` 中它保持 `align-self: flex-start`）。它从不取得焦点；它的按钮也不。

**构建它：** `tern.ui.node("buttons", { variant = … }, { …buttons })`。

```lua
local ui = tern.ui

return ui.row({
	ui.node("buttons", { label = "History" }, {
		ui.button("Undo", { icon = "undo", actions = { click = "undo" } }),
		ui.button("Redo", { icon = "redo", actions = { click = "redo" } }),
	}),
	ui.node("buttons", { variant = "split" }, {
		ui.button("Deploy", { variant = "primary", icon = "rocket", actions = { click = "deploy" } }),
		ui.button("", { variant = "primary", icon = "chev", title = "Deploy options",
			actions = { click = "deploy-menu" } }),
	}),
	ui.node("buttons", { variant = "toolbar", label = "View" }, {
		ui.button("", { icon = "search", title = "Find", actions = { click = "find" } }),
		ui.button("", { icon = "eye", title = "Preview", on = state.preview,
			actions = { click = "preview" } }),
	}),
})
```

TSX（TypeScript SDK）中相同的内容：

```tsx
<row>
   <buttons label="History">
      <button icon="undo" onClick={undo}>Undo</button>
      <button icon="redo" onClick={redo}>Redo</button>
   </buttons>
   <buttons variant="split">
      <button variant="primary" icon="rocket" onClick={deploy}>Deploy</button>
      <button variant="primary" icon="chev" title="Deploy options" onClick={openDeployMenu} />
   </buttons>
   <buttons variant="toolbar" label="View">
      <button icon="search" title="Find" onClick={find} />
      <button icon="eye" title="Preview" on={preview} onClick={togglePreview} />
   </buttons>
</row>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-buttons.light.png" srcset="../figures/elements-input-buttons.light.png 2x" alt="Joined groups Undo | Redo, ← | Today | →, and three view icons with Grid on; a primary Deploy split button with its chevron, a Run split button, and a toolbar well of four icons with the eye tinted accent">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-buttons.dark.png" srcset="../figures/elements-input-buttons.dark.png 2x" alt="Joined groups Undo | Redo, ← | Today | →, and three view icons with Grid on; a primary Deploy split button with its chevron, a Run split button, and a toolbar well of four icons with the eye tinted accent">
<figcaption>三种变体：joined、split 和 toolbar。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-buttons-states.light.png" srcset="../figures/elements-input-buttons-states.light.png 2x" alt="A joined group with Keep, a red Discard, a dimmed Commit and a busy Saving; small Bold/Italic/Mono toggles; danger, busy primary and disabled split buttons; toolbars with primary, busy, on, disabled and danger icons">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-buttons-states.dark.png" srcset="../figures/elements-input-buttons-states.dark.png 2x" alt="A joined group with Keep, a red Discard, a dimmed Commit and a busy Saving; small Bold/Italic/Mono toggles; danger, busy primary and disabled split buttons; toolbars with primary, busy, on, disabled and danger icons">
<figcaption>子节点在每组之内保持自己的变体和状态；<code>size = "sm"</code> 把它们全部缩小。</figcaption>
</figure>

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"joined"` \| `"split"` \| `"toolbar"` | `"joined"` | 外观（下文）。其他值按 `joined` 读取 |
| `size` | `"sm"` \| `"md"` | `"md"` | 子节点的尺寸，胜过它们自己的 `size`：`md` 高 28px（工具栏中 26px），`sm` 高 22px |
| `label` | string | 无 | 组的可访问名称（`aria-label`），如 `"History"` |

公共属性也可用：`title`、`aria`、`tone` 和 flex 属性。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `joined` | 所有子节点共享一个 `--l2` 细线环和 8px 的外侧圆角，它们之间是 `--l2` 细线分隔；子节点失去自己的环和内圆角。`on` 的子节点染 `--accent` 12%，`danger` 的染 `--bad` 7%，`primary` 的保留渐变 | 相关的动作（撤销/重做）、步进器（← 今天 →）、由 `on` 切换组成的视图切换 |
| `split` | 两个子节点的 `joined`：动作，然后是一个 28px（`sm` 时 22px）的菜单部分，画成 `--t3`：一个仅图标的 `chev` 按钮，或一个 [`menu`](/notes/tern/elements/lists/#menu) 节点（它的触发器画成该部分，它的菜单从那里打开，所以选项不需要程序往返）。两个 `primary` 子节点（一个 `trigger = "primary"` 的 `menu` 也算）读作一个药丸：渐变横跨动作部分，菜单部分持有它的末色，中间被一条 28% 的 `--grad-ink` 细线分开 | 带选项的动作：Deploy ▾、Run ▾ |
| `toolbar` | 一个柔和的井（`--t1` 5%，10px 圆角，3px 内边距）装着彼此相距 4px 的素按钮：26px 见方的图标按钮（`sm` 时 22px），`--t3` 图标，悬停 `--l2`；`on` 的按钮在 14% 强调色调上画 `--accent` | 窗格的工具条：轮廓、查找、预览、更多 |

每个分段有自己的悬停和按压色调（按压以着色代替缩放，所以邻居不动）；被禁用的分段以 45% 不透明度绘制（工具栏中 40%），忙碌的显示按钮的旋转指示。

**子节点：** `button` 节点，按顺序；`split` 组的最后一个子节点可以是一个 [`menu`](/notes/tern/elements/lists/#menu)。其他类型画在这一行里但不被重新设计样式。

**事件：** 没有自己的。每个子节点像单独的 [`button`](#button) 那样发送它的 `action`（`{ ev = "action", id = "<the button's id>", act = … }`）；被禁用和忙碌的子节点什么也不发送。`menu` 部分发送 `menu` 类型的 `toggle` 和 `action` 事件。

**键盘：** 组和它的按钮从不取得焦点。你的程序拥有按键：用子节点的 `keys` 展示它们（工具提示列出它们），并用属性驱动状态（活动的切换用 `on`，正在工作用 `busy`，带原因的 `disabled`）。

**可访问性：** `role="group"`（`toolbar` 为 `role="toolbar"`），`label` 作为 `aria-label`；子节点保留 `aria-pressed` / `aria-disabled` / `aria-busy`。给仅图标的子节点一个 `title`。

**样式：**

```html
<div class="sf sf-buttons" data-id="main.bar.view" data-variant="toolbar" data-size="md"
	role="toolbar" aria-label="View">
	<button class="sf sf-button only-ic" data-variant="default" data-size="md" title="Find">…</button>
	<button class="sf sf-button only-ic on" aria-pressed="true" title="Preview">…</button>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-buttons` |
| 变体 / 尺寸 | `.sf-buttons[data-variant='split']`、`[data-size='sm']` |
| 一个分段 | `.sf-buttons > .sf-button` |
| 按下的分段 | `.sf-buttons > .sf-button.on` |
| split 的菜单部分 | `.sf-buttons[data-variant='split'] > .sf-button:last-child`，或 `menu` 用 `> .sf-menu:last-child > .sf-menu-trigger` |

## `field`

一个带标签的表单行：标签、控件（或几个），以及一条直到你的程序说出了问题之前是帮助文字的线。任何控件需要一个名字时用它：面板中的表单、设置列表、对话框的字段。它是纯粹的布局和状态：子节点是普通控件（[`input`](#input)、[`editor`](#editor)、[`select`](#select)、[`date`](#date)、[`otp`](#otp)、[`switch`](#switch)、按钮、[`el`](/notes/tern/elements/el/) 复选框），保留自己的属性和事件。字段只画它们周围的文字，并在 `error` 或 `warning` 时以红或琥珀色圈住坐在里面的那个控件，所以你从不需要在控件本身上设一个错误属性。

三种外观，每种 `variant` 一个：

- **`stacked`**（默认）：标签在控件之上，然后是帮助行，或带警示图标的 `--bad` 错误。文本字段填满宽度。列中表单的形状。
- **`row`**：一个设置行，像 Tern 自己的设置那样：标签及其提示在左，控件在右，垂直居中。连续的 `row` 字段之间画一条细线，所以它们的 `col` 读作一个列表。警告或错误以自己的色调取代提示，图标在标签之前。
- **`grid`**：一个表单网格，像对话框的：控件之前一个右对齐的标签列（`labelWidth`，默认 12 格），注释在控件之下。该列中每个字段的标签宽度相同，所以控件对齐；没有 `label` 的字段保留空列（把它用于其他项之下一个单独的复选框）。

标签是文本，不是 HTML `<label>`：点击它什么也不做，所以键留在你的程序放它们的地方（节点从不取得焦点）。把字段的名字放进 `label`；控件从字段的组（`role="group"`，由标签命名、由注释描述）得到它的可访问名称。

**构建它：** `tern.ui.node("field", { label = …, … }, { control })`。在 SDK 中，字段的子节点就是它的控件。

```lua
local ui = tern.ui

local port_error = nil
if state.port < 1 or state.port > 65535 then
	port_error = "Must be 1–65535"
end

return ui.node("col", { gap = "lg" }, {
	ui.node("field", { label = "Service name", hint = "Lowercase letters, digits and dashes", required = true }, {
		ui.node("input", { key = "name", text = state.name }),
	}),
	ui.node("field", { label = "Port", error = port_error }, {
		ui.node("input", { key = "port", text = tostring(state.port) }),
	}),
})
```

TSX（TypeScript SDK）中的一个设置列表和一个对话框网格：

```tsx
<col>
   <field variant="row" label="Auto-update" hint="Check daily, install on quit">
      <select key="update" value={update} options={['Never', 'Daily', 'Weekly']} />
   </field>
   <field variant="row" label="Endpoint" warning={reachable ? undefined : 'Unreachable: timed out'}>
      <input key="endpoint" text={endpoint} />
   </field>
   <field variant="row" label="Launch at login" hint="Start Tern when you sign in">
      <switch key="login" on={login} />
   </field>
</col>

<col gap="md">
   <field variant="grid" label="Name"><input key="name" text={name} /></field>
   <field variant="grid" label="Replicas" error={replicas > quota ? `Quota allows ${quota} replicas in this region` : undefined}>
      <input key="replicas" text={String(replicas)} />
   </field>
</col>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-field.light.png" srcset="../figures/elements-input-field.light.png 2x" alt="Three stacked fields: Service name with a red required mark over an input holding api-gateway and the help line Lowercase letters, digits and dashes; Port with its input ringed in red and a soft red halo while it has the keys, and a warning icon with Must be 1–65535 in red under it; Region with an amber ring and the amber warning eu-west-1 is near its quota">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-field.dark.png" srcset="../figures/elements-input-field.dark.png 2x" alt="Three stacked fields: Service name with a red required mark over an input holding api-gateway and the help line Lowercase letters, digits and dashes; Port with its input ringed in red and a soft red halo while it has the keys, and a warning icon with Must be 1–65535 in red under it; Region with an amber ring and the amber warning eu-west-1 is near its quota">
<figcaption><code>stacked</code>：帮助、<code>required</code>、已聚焦 input 上的 <code>error</code> 和一个 <code>warning</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-field-row.light.png" srcset="../figures/elements-input-field-row.light.png 2x" alt="A settings list of five rows split by hairlines, labels and hints at the left, controls at the right: Auto-update with a Daily dropdown; Retries with a minus, 3, plus stepper; Endpoint with an amber warning icon before its label, the amber line Unreachable: timed out and an amber-ringed input; Launch at login with a switch turned on; Telemetry with a red line Blocked by your organization and its switch ringed in red">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-field-row.dark.png" srcset="../figures/elements-input-field-row.dark.png 2x" alt="A settings list of five rows split by hairlines, labels and hints at the left, controls at the right: Auto-update with a Daily dropdown; Retries with a minus, 3, plus stepper; Endpoint with an amber warning icon before its label, the amber line Unreachable: timed out and an amber-ringed input; Launch at login with a switch turned on; Telemetry with a red line Blocked by your organization and its switch ringed in red">
<figcaption><code>row</code>：一个设置列表，带取代提示的 <code>warning</code> 和 <code>error</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-input-field-grid.light.png" srcset="../figures/elements-input-field-grid.light.png 2x" alt="A form grid with right-aligned labels in one column: Name with an input holding users; Region with an amber-ringed eu-west-1 dropdown and Near its quota under it; Replicas with a red-ringed input and Quota allows 2 replicas in this region in red under it; Public with a switch and the hint Anyone with the link can read; then a label-less row whose Back up nightly checkbox lines up with the controls">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-input-field-grid.dark.png" srcset="../figures/elements-input-field-grid.dark.png 2x" alt="A form grid with right-aligned labels in one column: Name with an input holding users; Region with an amber-ringed eu-west-1 dropdown and Near its quota under it; Replicas with a red-ringed input and Quota allows 2 replicas in this region in red under it; Public with a switch and the hint Anyone with the link can read; then a label-less row whose Back up nightly checkbox lines up with the controls">
<figcaption><code>grid</code>：一个标签列，所以控件对齐；没有 <code>label</code> 的字段保留它。</figcaption>
</figure>

| 属性 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `label` | 文本（string 或 spans） | 无 | 字段的名字。没有它时 `stacked` 和 `row` 不画标签行；`grid` 保留空列 |
| `hint` | 文本 | 无 | 帮助行：在控件之下（`stacked`、`grid`）或标签之下（`row`），`--t3` 色。`error` 或 `warning` 显示时隐藏 |
| `error` | 文本或 boolean | 无 | 出了问题：注释以 `--bad` 加一个警示图标显示它，里面的控件得到一个 `--bad` 环。`true` 设置状态（和环）而不带一行文字；`""`、`false` 或缺省清除它。胜过 `warning` |
| `warning` | 文本或 boolean | 无 | 值得一看但没有错：像 `error`，以 `--warn`。`error` 已设置时被忽略 |
| `required` | boolean | `false` | 标签之后一个小 `*`，`--bad` 色（`title` 为 "Required"），类 `req`。只用于显示：校验是你程序的 |
| `labelWidth` | 长度（`"14ch"`，或一个分数如 `0.3`） | `"12ch"` | 仅 `grid`：标签列的宽度，以区域的单元格（`--sf-cw`）计或为字段的一个分数。给同一表单的每个字段相同的值 |
| `variant` | `"stacked"` \| `"row"` \| `"grid"` | `"stacked"` | 外观（下文）。其他值按 `stacked` 读取 |

公共属性也可用（`title`、`aria`、`tone`、`actions`、flex 属性和 `w`/`min`/`max`）。文本属性接受 spans，所以一条 hint 可以携带一个 `code` 或 `path` 记号。

**变体。**

| `variant` | 外观 | 用途 |
| --- | --- | --- |
| `stacked` | 标签（`500 12.5px` 无衬线，`--t1`）在控件之上在注释之上，相距 6px；文本字段填满宽度 | 面板或卡片中的表单 |
| `row` | 一个网格：标签（`500 13px`）在注释之上位于左侧，控件在右侧且居中，相距 24px，至少 52px 高，上下各 10px；每个跟在另一个后面的 `row` 字段上方一条 `--l1` 细线；文本字段宽 180px | 设置、偏好、开关 |
| `grid` | 一个右对齐的标签列（`400 13px`，`--t2`，`labelWidth`）在控件之前 14px（28px 行），注释在控件之下 4px | 对话框和有多个字段的密集表单 |

`error` 或 `warning` 以一段短淡入和落下出现（.22 s；减弱动效下只有淡入）；环跟随控件自己的过渡。控件拥有按键（`focused` 的 `input` 或 `editor`）或处于打开状态（`select`、`date`）时，环变得坚实为完整色调并加上 3px 光晕，取代强调色的焦点环。

**子节点：** 控件，排在一个相距 8px 的换行行中：`input` 和 `editor` 长满它（`flex: 1 1 140px`；`row` 中固定 180px），其他保持自己的宽度。字段内的单行 `input` 采用表单字段的观感（28px，8px 圆角，`--bg-4` 底面带 `--l2` 细线环）而不是它的底色井。子节点的一个 `row` 也可以。

**事件：** 没有自己的。里面的控件照常发送它们的（`change`、`edit`、`action` 等）；点击标签或注释什么也不发送、不移动焦点。

**键盘：** 字段从不取得焦点。你的程序照常驱动控件的键盘状态（`focus` 操作、`cursor`、`open`、`value`），并通过 `error` / `warning` 驱动字段的状态：在 `edit` 或 `change` 时校验，并设置或清除它们。

**可访问性：** 字段是 `role="group"`，`aria-labelledby` 指名它的标签，注释显示时 `aria-describedby` 指名它的注释；错误或警告注释是 `role="alert"`，所以它出现时会被播报。图标是 `aria-hidden`。

**样式：**

```html
<div class="sf sf-field bad" data-id="main.port" data-variant="stacked" role="group"
	aria-labelledby="…-label" aria-describedby="…-note">
	<div class="sf-field-lbl" id="…-label">
		<span class="sf-field-ic" aria-hidden="true"><svg class="ico">…</svg></span>  <!-- row look only -->
		<span class="sf-field-t">Port</span>
		<span class="sf-field-req sf-hidden" title="Required">*</span>  <!-- shown with `required` -->
	</div>
	<div class="sf-field-ctl"><!-- the children --></div>
	<div class="sf-field-note" id="…-note" role="alert">
		<span class="sf-field-ic" aria-hidden="true"><svg class="ico">…</svg></span>
		<span class="sf-field-msg">Must be 1–65535</span>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-field` |
| 变体 | `.sf-field[data-variant='row']`、`[data-variant='grid']` |
| 错误 / 警告状态 | `.sf-field.bad`、`.sf-field.warn`；色调是节点上的 `--sf-field-tc` |
| 必填 / 无标签 / 无注释 | `.sf-field.req`、`.sf-field.nolbl`、`.sf-field.nonote` |
| 标签列 | `.sf-field-lbl`（其文本 `.sf-field-t`，标记 `.sf-field-req`） |
| 控件 | `.sf-field-ctl`（子节点的父级） |
| 注释 | `.sf-field-note`（其文本 `.sf-field-msg`） |
| 图标 | `.sf-field-ic`（内部，可能变化） |

环规则放在字段的类上，不在控件上：它们触及 `.sf-field-ctl` 内的 `.sf-input`、`.sf-editor`、`.sf-select-btn`、`.sf-date-box`、`otp` 的格子、`switch` 的轨道、按钮和 `el` 复选框。你自己的控件可以用 `.sf-field.bad .sf-field-ctl .mine { box-shadow: inset 0 0 0 1px var(--sf-field-tc) }` 跟随它们。

样式表如何定界见[视图样式](/notes/tern/styles/)，一条规则可以用什么见[支持的 CSS](/notes/tern/styles/css/)。
