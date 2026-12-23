---
title: "输入与事件"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/input"
published: true
---

按键一如既往地到达程序：在 pty 上，作为输入。指针在 surface 里做的事，以及面板中发生的变化，以事件返回。

## 按键

按键以 pty 输入到达程序：kitty 键盘协议、括号粘贴。获得焦点的 `editor` 或 `input`（`focus` op）显示 Tern 的插入符，但文本模型是你的：你用 `text` 或 `splice` ops 和新的 `cursor` 回应按键。IME 组合发生在 Tern 的隐藏文本区里，绘制在该字段插入符处的预编辑，并以打出的文字提交到 pty。

例外是下面的原生编辑：作用于 Tern 选区的按键变成一条 `edit` 事件，撤销键变成一条 `undo` 事件。还有在 inline surface 中，当焦点是 `dock` 里的一个 `editor`（聊天的 composer）且没有 `overlay` 锚在其插入符时，普通的 PgUp 和 PgDn 会翻动面板，如同聊天应用的消息字段翻动其历史：`main` 随面板滚动，所以它们在那里永远到不了你这里。带 `typeahead` 的字段会扣住输入直到你能读到它（[Typeahead](#typeahead)）。字段在 `hold` 里列出的键以 `hold` 事件的形式作为按住到来，而不是其自动重复（[按住一个键](#holding-a-key)）。

## 原生编辑

你的 `hello` 里带 `edit` 程序特性时，Tern 会在你的 `editor` 和 `input` 字段中保留自己的选区，如同 GUI 文本字段那样，除非该字段有 `mode`（一个 Vim 模式）或为 `readonly`。用户可以关掉它（Settings › Terminal › Native composer editing）。对没有 `edit` 的程序，每个按键都仍是程序的，因为作用于 Tern 选区的键会以一条它丢弃的事件到达。

- ⇧ 配合方向键（词用 ⇧⌥ 或 ⇧⌃ ←/→，行用 ⇧⌘ ←/→ 或 ⇧Home/End，全文用 ⇧⌘ ↑/↓），或一次拖动、双击或三击即可选择；⌘A 全选。在 PC 键盘上，Ctrl 扮演 ⌘，如同它们的文本字段那样（Ctrl+A、Ctrl+C、Ctrl+X、Ctrl+V、Ctrl+⇧←/→、Ctrl+⇧Home/End）；Alt 和 Windows/Super 组合键仍归你和你的应用（交换了 Ctrl 和 ⌘ 的 Mac 保留其 ⌥ 键）。
- 在文本变化之前，Tern 绘制它的选区而不是你的 `cursor` 和 `anchor`。有选区时，打字、粘贴、IME 提交、⌫、⌦（带它们的词和行变体）以及 ⌘X 或 ⌃X 会替换它，⌘C 把它复制到本地，普通方向键收起它。没有选区时，只有选择键、绘制行的移动以及下面的词删除和行删除是 Tern 的：⌘C、⌘X、⌃X、⌫、⌦ 以及 PC 键盘上的 Ctrl+V 仍归你。空字段没有可选择的，于是那里的每个键都归你（撤销除外）。
- 在字段里点击放置插入符：一条 `from == to` 的 `edit` 事件，只在插入符移动时发送。在未获焦点的字段里，它跟在一次 `focus` 事件之后（[事件](#events)）。在 macOS 上，把窗口带到前台的那次点击只聚焦：字段缺焦点时它发送 `focus`，不发送 `edit`。
- 只有 Tern 知道文本在哪里软换行，所以普通 ↑ 或 ↓ 把插入符移到上/下一个绘制行（从这一串方向键开始的那个 x 位置），而 ⌘← 或 ⌘→（Home、End）到该绘制行的行首或行尾。在 Mac 上，⌥↑ 或 ⌥↓ 把它移到其段落的行首或行尾，已在端点时则移到前一段或后一段（⇧ 会选择），如同 Mac 文本字段；在文本的开头或结尾时该键归你。这些每一个都作为一条 `edit` 事件到你这里，从不作为按键。
- ⌘⌫ 和 ⌘⌦ 删除到绘制行的行首或行尾，⌥⌫ 和 ⌥⌦（PC 键盘上的 Ctrl+Backspace 和 Ctrl+Delete）删除插入符前/后的一个词，如同文本字段：一条 `edit` 事件把该范围替换为 `""`。没有可删的东西时（行首的 ⌘⌫）该键归你。
- 其余每个按键照旧归你：第一条绘制行上的 ↑ 和最后一条上的 ↓（你的历史）、锚在插入符处的 `overlay` 打开时的 ↑ 和 ↓（它的列表）。在 PC 键盘上，没有选区时，Ctrl+Home/End（文本的开头或结尾）也仍归你。
- 在以 `typo` 装饰的拼写错误之上，上下文菜单以平台拼写检查器的猜测打头；选其一发送一条 `edit`。
- 在 iPhone、iPad 和 Android 上，键盘读取获得焦点的编辑器插入符附近的文本，composer 的或任何其他的（转录或 sheet 中的一个字段）：修订你按住的某个词的建议、自动更正或听写，以覆盖该词的一条 `edit` 到你这里（除非用户关掉了 Settings › Terminal › Autocorrect in chat），而系统的插入符、选择手柄和编辑菜单按上面的键那样选择。Tern 把每条 `edit` 对照"你读完排在它之前的输入后将要持有的文本"来度量，所以请按输入到达的顺序继续应用输入。
- 在你的 `cursor` 处打入的文本立即在那里绘制，在你读到它之前，并且在你什么都没画时（你还在启动，或你的事件循环忙）保持多久都行。它在一帧显示它时消失，或在你上一次按键以来的第一帧之后的五秒后消失（若无帧显示）。按键仍按打出的顺序到达你，所以在文本之后打出的 Return 会发送它。在 iPhone 和 iPad 上，输入传给你期间，系统的插入符停在其后。
- 与另一台机器上程序的链接丢失时，字段把打进它的内容（以及链接断开时在途的内容）保存为草稿，画在你的文本的位置；什么都不发给你。链接恢复后，你以一条替换你全部文本的 `edit` 收到草稿，以 `len` 对照你显示的文本来度量；当那份文本先动了（已在途的输入），`edit` 会再次对照它到来，直到你显示出草稿。期间打出的 Return 在它之后到达你。

**撤销。** 同时带 `undo` 特性时，在原生编辑的字段里 ⌘Z 或 ⌃Z（PC 键盘上的 Ctrl+Z）作为一条 `undo` 事件到你这里，而不是一个按键，有无选区皆然，空字段亦然，于是被清空的草稿可以回来。历史是你的，每条 `edit` 事件是一步。在 Vim 模式、原生编辑关闭或没有 `undo` 时，⌃Z 仍是你的键。

**发送。** 带 `send` 特性时，Tern 可以原子地向你的 composer 提交一条提示（给一个代理的初始提示，Carly 询问它）：一条 `send` 事件，而不是一次粘贴加回车。字段只在它报告 `sendable:true` 时（且不是 `readonly`、`disabled` 或 `hidden`）接受它，意味着它的所有者、其提交处理器以及那依赖的东西都就绪了。可写文本与焦点是两回事：程序启动时，一个获得焦点、可编辑的字段仍可以是 `sendable:false`。就绪时发送一帧设置 `sendable:true`，即使别无变化；Tern 在那之前扣住它的提示。

**回复。** 当你获得焦点的 `editor` 在 `dock` 里（聊天的 composer）时，面板中选区上的上下文菜单提供 Reply with Selection。它把选中的文本作为一条 Markdown 引用粘贴（每行之前 `> `，空行上是单独的 `>`，然后一个空行），以任何粘贴到达你的方式：括号粘贴，或作为 mode 5522 的粘贴事件。什么都不发送；引用是你的草稿，可编辑可撤销，面板接管按键，让用户在它下面打回复。

## 粘贴事件（OSC 5522）

打开 mode 5522（`CSI ? 5522 h`）的程序收到的每次粘贴都是一条粘贴事件，而不是括号文本，它自己读取粘贴的数据，读取剪贴板所持的任意一种类型。标记为 b64 的值是 base64。事件是三个数据包，无 `id`：

```text
OSC 5522;type=read:status=OK:pw=<b64 password>
OSC 5522;type=read:status=DATA:mime=Lg==:pw=<b64 password>;<b64 the types, space separated>
OSC 5522;type=read:status=DONE:pw=<b64 password>
```

用那个一次性密码、一个人类可读的 `name` 和你想要的类型读取它：

```text
OSC 5522;type=read:id=<id>:pw=<b64 password>:name=<b64 name>;<b64 text/plain>
```

应答是 `status=OK`，每种类型一个 `status=DATA:mime=<b64 type>;<b64 data>` 数据包（编码前数据按 4096 字节分块），然后 `status=DONE`。每个应答数据包，以及一次拒绝，都携带读取的 `id`（如果给了的话；其 `[A-Za-z0-9_+.-]` 字符，至多 512），所以有多个读取或粘贴事件在途的程序应给每个读取一个 `id` 并按它匹配应答。每个密码只读它的那一次粘贴。

其余一切读取（没有密码或名字、密码已用过、属于另一次粘贴的密码）都以 `status=EPERM` 拒绝：程序永远不读剪贴板上用户粘贴之外的内容。

## Typeahead

还不能读输入的程序（仍在启动、事件循环忙）可以在其获得焦点的 `editor` 或 `input` 上设置 `typeahead: true`，如同终端的行规程在程序读取之前回显打字。设置期间，Tern 扣住打进该字段的内容而不是写到 pty，并把它画在你的 `cursor` 处，如同你的文本装着它：打入的文本和不带换行或其他控制字符的 IME 提交，以及⌫删它扣住的内容。等你重新读按键时清除该 prop：Tern 把扣住的内容按打出的样子写到 pty，并画着它直到一帧改变该字段的 `text`。

任何其他键（Enter、方向键、快捷键、粘贴）照常进入 pty，排在扣住内容之后：你按打出的顺序读到两者。那个键可能消费这段文本（Enter 发送草稿）而让 `text` 原样，于是在某个键之前先行的那段文本会一直画着，直到一帧改变 `text` 或清除该 prop。
Tern 扣住内容期间，原生编辑退到一旁。带 `mode` 或 `readonly` 的字段不扣任何东西；字段扣住的内容在节点或 surface 消失时丢失。没有 typeahead 的 Tern 忽略该 prop：按键按打入的样子到达 pty。

在任何字段存在之前，Tern 也会为它看到启动中的聊天代理（一个 agent block，或单独运行或带旗标运行的 `omp` 或 `hermes`）扣住打字，直到程序显示一个 surface，并把文本画在终端光标处。开始一次同步更新（`CSI ? 2026 h`）或在发送 `hello` 之前打印文本的程序改为画在单元格里，那时 Tern 也停止扣住：把 `hello` 发在你的第一次绘制之前。无论哪种方式，它按打字的顺序写入被打的内容，按键以你届时会读到的编码。如果你列了 `send` 特性，启动期间打出的一个 Return，以及其后打的所有内容，都会等待到你获得焦点的提示 composer 报告 `sendable:true`，于是提交在它之前打入的文本，而不是到达一个还不能提交的 composer。Ctrl+C 丢弃 Tern 扣住的内容；Ctrl+D、Ctrl+Z 和 Ctrl+\\ 立即过去，排在它之后。

## 按住一个键

按键通话（push-to-talk）需要知道一个键何时被按住、何时松开，而 pty 上的键说不出这个：按住的键以其自动重复到达，快速打字看起来也差不多。具备 `hold` 终端特性时，`editor` 或 `input` 在其 `hold` prop 中列出它想要其按住的键，按 Tern 的 `keybinds` 给它们的名字（`space`、`f13`、`shift+space`），并在拥有焦点时听到它们：

```json
{"id": "composer", "k": "editor", "p": {"text": "", "hold": ["space"]}}
```

- 按下照常作为一个按键到你这里：一次点按是打字。
- 按住 300 ms 且没有其他键按下，它就是一次按住：`{"ev":"hold","sf":"s:1","id":"composer","key":"space","on":true}`，`key` 按你列表中的名字。这次按下的打字在它之前到了你这里：按住不打字的话把它收回去（omp 移除那个空格）。
- 从它的第一次自动重复直到它松开，该键的重复从不到达你，包括按住之前的那次。
- 一条 `on:false` 结束每一次按住：键松开了、另一个键按下了（该事件排在那个键之前）、面板丢了按键或窗口到了后台。

只在它的按住有用处时列出该键（omp 在按键通话开启且其 composer 打字时列出 Space）：被列出的键永不重复。当一个老到无法上报按住的 Tern 显示面板时，Tern 会省去该特性，并告诉你它何时回来（`features`）；与此同时，以及在任何其他终端里，自己从重复中分辨按住。

## 指针操作

公有的 `actions` prop 说明指针在一个节点上可以做什么。它是一个对象，每个手势对应一个操作，`{"click": act, "dblclick": act, "menu": [act…], "outside": act, "swipe": {"left"?, "right"?, "up"?, "down"?}}`，每个键可选：

```json
{"id": "row", "k": "text", "p": {"text": "build.log",
  "actions": {"click": "open-log", "dblclick": "copy", "menu": ["rerun", "sort=name"]}}}
```

| 操作 | 在哪里运行 | 事件 |
| --- | --- | --- |
| `toggle` | Tern 立即折叠或展开该节点（可折叠的 `card`、`section`、`tool`、`agent`、`checklist`） | `{"ev":"toggle","id","collapsed","key?"}` |
| `copy` | Tern 复制节点的文本（`md` 为 Markdown 源，`code`、`ansi` 和 `text` 为原始文本，`block` 为原始输出，有 `href` 时为它），闪一下节点并显示 Copied | 无 |
| `open` | Tern 打开节点的 `href` 或 `path` | 无 |
| `zoom` | Tern 在其查看器中大图显示该 `image`，逐张步进它旁边的图片 | 无 |
| `annotate` | Tern 在其标注器中打开该 `image`——盖在窗口上的一块画布，用来在图片上绘制、书写和标记；Done 把结果发回（终端特性 `annotate`） | Done 时 `{"ev":"change","id","value":{"mime","data","w","h"}}`，Cancel 时无 |
| `select` | 程序 | `{"ev":"select","id","item","values?"}` |
| `activate` | 程序 | `{"ev":"activate","id","item","values?"}` |
| 任何其他名字 | 程序 | `{"ev":"action","id","act","value?","item?","mods?","checked?","values?"}` |

- `click` 和 `dblclick` 给节点 `.sf-act` 和指向手光标。打开链接的点击（⌘ 点击，或在 Settings › General › Links 设为普通点击打开时的普通点击）会打开它而不运行 `click`。
- `menu` 列出上下文菜单项，标签从操作名得来（`open-file` 读作 Open file），除非列表点名了 `copy`，否则追加上 Tern 的 Copy（`{"id": "copy", "hidden": true}` 把它去掉）。条目也可以是 `"-"`（分隔符）、`{"header"}`（小节标题）或一个带有 [      ](/notes/tern/elements/lists/#menu) 行字段的条目对象：`id`（操作）、`label`、`icon`、`keys`、`detail`、`checked`、`radio`、`disabled`、`danger`、`hidden`（不显示）和 `items`（一个子菜单）。选它时像点击那样运行该操作，不带 `mods`；勾选或单选行的操作还携带 `checked`，它的新状态。
- `toggle` 的 `key` 仍是裸的节点 `key` prop（如果有的话）；事件不用父级限定它。Tern 以该键在该节点的兄弟之间记住这个局部折叠，而不是整个 surface。一次 `del` 接一次 `add`，带新的节点 id 和同一父节点下相同的 key，会保留折叠；另一个父节点下的相同 key 有独立状态。没有 key 时，局部状态使用节点 id。
- `outside` 在一次按压（任何按钮或手指）从节点之外开始时运行，可发生在 surface 的 `main` 或 `dock` 内任何地方，但 dock 的 composer 除外：那里的按压写入该节点，所以算作内部，overlay 和菜单上的按压也一样。在 `modal` overlay 内、其背景上或其卡片内的按压，只为该 overlay 自己的、落在其外的节点运行它（overlay 本身在其卡片内，所以背景按压运行该 overlay 的 `outside`）：模态挡住 `main` 和 dock。它在每次这样的按压上运行，所以要让重复无害（只取消仍然聚焦者的焦点）。滚动不运行它。
- 对一个 `list` 的 `item` 上的 `select` 和 `activate`，`id` 是列表，`item` 是该项；对 `table` 行，`id` 是表格，`item` 是行的 `id`；对下面其他挑选东西的 kind（导航项、面包屑、预设、帧、建议、问题），`id` 是节点，`item` 是被挑中的东西；对任何其他节点，两者都是节点 id。
- `action` 上的 `item` 命名了一个按钮单元格或行 `menu` 项在其上运行的表格行、某行被选择时的 `menubar` 菜单，或一个 `questions` 步骤留下的问题；其他操作没有它。
- 带 `=` 的自定义名字拆成 `act` 和 `value`（`"sort=name"`）。`mods` 列出按住的修饰键，顺序为 `shift`、`ctrl`、`alt`、`meta`（⌘ 是 `meta`），没有时缺省。
- 节点位于一个 `el` `form` 内时会有 `values`（[表单值](#form-values)）。
- `swipe` 为节点可被掷向的每一侧命名一个操作（[掷出一个节点](#throwing-a-node)）；其事件就是那个点击的，来自被掷的节点。

悬停、滚动、文本选择、工具提示和上下文菜单是 Tern 自己的。有些 kind 没有 `actions` prop 也发送自己的事件：

| Kind | 事件 |
| --- | --- |
| `list` 项 | 点击时 `select`，双击时 `activate`，`id` 为列表（[Lists](/notes/tern/elements/lists/#item)）；条目自己的 `click` 或 `dblclick` 操作替换匹配的那一个 |
| 带 `selectable` 的 `table` | 行点击时 `select`，双击时 `activate`，`id` 为表格，`item` 为行（[Data](/notes/tern/elements/data/#table)） |
| 带 `sortable` 的 `table` | 点击表头时 `action` `sort`，`value` 为 `{"col","dir"}`（[Data](/notes/tern/elements/data/#table)） |
| 带 `multi` 的 `table` | `change`，`value` 为被选中行的 id；其 `bar` 按钮发送 `action`，`value` 为被选中的 id（[Data](/notes/tern/elements/data/#table)） |
| `table` 按钮单元格、行 `menu` | `action`，带单元格的 `act` 或菜单项，`item` 为行 |
| `button` | `action`，`act` 为其 `actions.click`，否则 `"click"`（[Inputs and Buttons](/notes/tern/elements/input/#button)） |
| `select` | 选中某选项时 `change`，`value` 为该选项；指针打开或关闭其菜单时 `toggle` 带 `open`（[Inputs and Buttons](/notes/tern/elements/input/#select)） |
| `switch` | `change`，`value` 为新状态，`true` 或 `false`（[Inputs and Buttons](/notes/tern/elements/input/#switch)） |
| `slider` | 释放时 `change`，`value` 为一个数，范围则是 `[lo, hi]`；带 `input = true` 时，拖动中每个新值发 `input`（[Inputs and Buttons](/notes/tern/elements/input/#slider)） |
| `otp` | `action` `focus`，`value` 为插入符所去的单元格（[Inputs and Buttons](/notes/tern/elements/input/#otp)） |
| `calendar` | `change`，`value` 为 `"YYYY-MM-DD"` 的一天或 `[from, to]` 范围；选择预设时 `select`，`item` 为预设 id；`action` `month`，`value` 为 `"YYYY-MM"`（[Inputs and Buttons](/notes/tern/elements/input/#calendar)） |
| `date` | `toggle` 带 `collapsed`（打开时为 `false`），然后如 `calendar` 的 `change` 和 `action` `month`（[Inputs and Buttons](/notes/tern/elements/input/#date)） |
| `tabs` | `select`，`item` 为该标签的 id（[Tabs](/notes/tern/elements/lists/#tabs)） |
| `menu` | `action`，`act` 为该行的 id，勾选或单选行还有 `checked`；`toggle` 带 `open`（[Menus](/notes/tern/elements/lists/#menu)） |
| `menubar` | `action`，`act` 为该行的 id，`item` 为该菜单的 id，`checked?`；`toggle`，`item` 为该菜单的 id，`open`（[Menus](/notes/tern/elements/lists/#menubar)） |
| `nav` | `select`，`item` 为该项或子项（[Navigation](/notes/tern/elements/lists/#nav)） |
| `breadcrumb` | `select`，`item` 为该面包屑（[Navigation](/notes/tern/elements/lists/#breadcrumb)） |
| `pager` | `change`，`value` 为该页（1 起）；`action` `more`（[Navigation](/notes/tern/elements/lists/#pager)） |
| `tree` | `toggle`，`key` 为该项（[Data](/notes/tern/elements/data/#tree)） |
| `split` | 释放时 `change`，`value` 为每个面板的份额，总和为 1（[Layout](/notes/tern/elements/layout/#split)） |
| 带 `report` 的 `scroll` | 视图停稳后 `scroll`，`value` 为 `{"top","left","view":{"w","h"},"content":{"w","h"}}`，以 CSS px 计（[Layout](/notes/tern/elements/layout/#scroll)） |
| `carousel` | `change`，`value` 为当前显示的幻灯片索引（[Data](/notes/tern/elements/data/#carousel)） |
| 带 `annotate` 操作的 `image` | 用户完成后 `change`，`value` 为标注后的图片 `{"mime","data","w","h"}`（[Data](/notes/tern/elements/data/#image)） |
| `attachment` | `action`，`act` 为 `remove`、`retry` 或其 `actions` 之一（[Data](/notes/tern/elements/data/#attachment)） |
| `picker` | `select`、`activate` 和 `action`（[Picker events](/notes/tern/elements/lists/#events)） |
| `prefs` | `select`、`activate`、`action`、`focus`，以及带 `item` 和 `value` 的 `change`（[prefs](/notes/tern/elements/work/#prefs)） |
| `checklist`（hud） | 其胶囊打开或关闭时 `activate`，`item` 为 `"hud"`（[checklist](/notes/tern/elements/work/#checklist)） |
| 带 `confirm` 的 `tool` | `action` `allow`、`deny` 或 `always`，有范围时 `value` 为该范围（[tool](/notes/tern/elements/work/#tool)） |
| `trace` | `toggle` 带 `open`，`item` 为该行的 id（头则无）（[trace](/notes/tern/elements/work/#trace)） |
| `message` | `change`，`value` 为一个反应芯片的文本和 `on`；其操作按钮发 `action`（[message](/notes/tern/elements/work/#message)） |
| `suggestions` | `activate`，`item` 为该项的 `id`，否则其文本（[suggestions](/notes/tern/elements/work/#suggestions)） |
| `questions` | `change`，`item` 为该问题，`value` 为其答案；`action` `next`、`back` 或 `skip` 带 `item`，`submit` 带 `value` 为每个答案；在 `list` 中 `select` 带 `item`（[questions](/notes/tern/elements/work/#questions)） |
| `stacktrace` | `select` 和 `activate`，`item` 为该帧的索引（[stacktrace](/notes/tern/elements/work/#stacktrace)） |
| `el` 复选框、单选钮 | `change`（[HTML Elements](/notes/tern/elements/el/#the-change-event)） |
| `editor`、`input` | `focus`、`edit`、`undo`（见上） |
| `input` 附加件 | `action` `clear`、`inc` 或 `dec`，或所附按钮的 act（[Inputs and Buttons](/notes/tern/elements/input/#addons)） |
| 带 `drag`、`drop` 的任何节点 | 一次拖动释放时的 `action`，`item` 为被拖的子节点（[拖放](#drag-and-drop)） |
| 带 `actions.swipe` 的任何节点 | 掷出后 `action` 带该侧的操作（[掷出一个节点](#throwing-a-node)） |

## 拖放

公有的 `drag` prop 让一个节点的子节点可拖动；`drop` 让一个节点接住从另一个 `drag` 容器拖来的子节点：

```json
{"id": "layers", "k": "col", "p": {"drag": "reorder-layer"}, "c": [
  {"id": "layers.a", "k": "text", "p": {"text": "Layer a"}},
  {"id": "layers.b", "k": "text", "p": {"text": "Layer b"}}]}
{"id": "facts.x", "k": "text", "p": {"text": "Fact x", "drop": "move-fact"}}
```

鼠标或触笔在子节点上的按压移动超过几个像素即把它提起；在触摸屏上，长按立即提起，带一次中等强度的触觉反馈，且不打开任何菜单（既不开 `actions.hold` 的，也不开宿主的）。Tern 绘制这次拖动：子节点跟随指针，保持被抓握之处，一个它大小的槽在其兄弟之间它会落下的位置打开（越过指针的第一个之前，它们横排时逐行），而在容器外的 `drop` 节点之上，槽关闭，该节点标记子节点会去的一侧。程序在释放之前什么也听不到，释放发送一条事件：

| 释放 | 事件 |
| --- | --- |
| 在其容器内的另一个索引 | `{"ev":"action","id":<container>,"act":<drag>,"item":<child>,"value":<index>}` |
| 在一个 `drop` 节点上 | `{"ev":"action","id":<drop node>,"act":<drop>,"item":<child>,"value":"before"\|"after"}` |

- 一次移动的 `value` 是移动后该子节点在容器子节点中的 0 基索引。`drop` 节点的一侧是指针之下的那一半：其兄弟横排时为左或右，否则为上或下。
- 指针之下最小的 `drop` 节点接住这次放置；在被拖子节点之内的永远不会。在自己的容器之上，子节点只在其中移动；在除 `drop` 节点之外的任何其他地方，它落回其容器中最近的位置。
- 在子节点出发处的释放什么也不发送，被截断的拖动也不发：指针丢了，或拖动中一帧改了容器。二者都会把子节点放回去。
- 事件之后，子节点显示在它落下的地方（一次放置之后隐藏），直到一帧改变其容器，或至多 1.5 秒：在你的下一帧应用这次移动，它落定而不回跳；忽略它，子节点回家。
- `drag` 和 `drop` 不接受按键：自己提供键盘移动。

## 掷出一个节点

`actions.swipe` 让指针把一个节点掷向一侧，如同交友应用卡牌堆上的卡片：`{"left"?, "right"?, "up"?, "down"?}`，每侧一个操作，任何 kind 的节点都可以：

```json
{"id": "deck.k3", "k": "col", "p": {"role": "app.card",
  "actions": {"swipe": {"left": "no", "right": "yes", "up": "skip"}}}, "c": [
  {"id": "deck.k3.title", "k": "text", "p": {"text": "Dark mode by default?"}}]}
```

把节点拖过几个像素的鼠标或触笔按压，或一根手指，会把它拿起（移动不足的按压仍是它落点之物的点击：链接、图片、其中的按钮）。节点跟随指针并随水平拖动倾斜，至多 15°。越过阈值释放到有操作的一侧（该方向节点尺寸的五分之二，在 56 到 150 px 之间），或快速朝那侧一甩，它朝那侧飞出、渐隐，然后该侧的操作像点击那样运行：`{"ev":"action","id":<node>,"act":<side's action>,"mods?"}`。未越过它就释放、掷向没有操作的一侧、指针丢失、（焦点在该节点内时）按了 Escape，或拖动中一帧改了该节点，它弹回来，什么也不发送。

- 操作到达时移除该节点：它保持飞出的样子，直到一帧改变或移除它，1.5 秒后没有的话它回来。Reduce Motion 下操作立即运行，没有飞行。
- 样式表看得见拖动：节点有类 `sf-swipe`（跟随指针时 `sf-swiping`，掷出后 `sf-thrown`）；跟随期间，`--sf-swipe-x` 和 `--sf-swipe-y` 承载每个轴上越过阈值的拖动量（带符号，右和下为正，在 ±1.5 之内），`--sf-swipe-left`、`--sf-swipe-right`、`--sf-swipe-up` 和 `--sf-swipe-down` 同理，朝每一侧在 0…1 之内（如同一个 `opacity`：淡入的印章），而 `data-swipe` 在某一侧有操作时命名它越过阈值的方向（飞出期间保持）。拖动以 `translate` 和 `rotate` 属性移动它，把 `transform` 留给样式表。
- 手指在该节点上的拖动属于该节点，而不是滚动，除非它只掷左右：那时垂直拖动仍滚动。
- 没有 `swipe` 的终端忽略它：为同样的操作提供按钮或按键。

## 事件

每条终端 → 程序的消息都是一条 `e` 事件，`ESC _ tsp;e;{…} ESC \`（经 Windows ConPTY 时为 OSC 877，见 [Transport](/notes/tern/protocol/transport/#windows)）。关于某个 surface 的事件以 `sf` 携带其 id：下面除 `theme`、`motion`、`features` 和回答 `adopt` 的 `gone` 之外的每条事件都有它；被拒绝的消息点名了某个 surface 时，`error` 也有它。

| 事件 | 负载 | 何时 |
| --- | --- | --- |
| `ack` | `s` | 已应用*且已绘制*的最高帧；每个显示帧至多一条。未绘制的面板（另一个标签页、视野外的窗口）在应用每一帧时确认它（[流控](/notes/tern/protocol/operations/#flow-control)）。 |
| `resize` | `cols`、`cell`（`{"w","h"}`）、`visible` | 面板的活 surface 首次被绘制，或面板的列宽或单元格尺寸变了。在多个窗口中显示的面板（另一台电脑、手机、浏览器）只有一个宽度，即用户最后工作的那个窗口的，且只上报它；第一次可能只随一次变化而来，在那之前以 `hello` 应答的 `cols` 为准。只有 `rows` 和 ANSI 宽度判断才需要。 |
| `theme` | `dark` | 外观切换了。 |
| `features` | `features` | 终端特性变了（当 Tern 的 Agents tray 设置被关闭或一个老到画不了 tray 的 Tern 附加进来时，它去掉 `tray`，结束时加回；`jobs` 和 `inline` 也随一个老到画不了相应内容的 Tern 以同样方式去留）。该列表替换 `hello` 应答的；重新描述依赖它们的东西。 |
| `visible` | `visible` | 面板被隐藏（在另一个标签页，或其窗口被盖住、最小化或在另一个 Space 上，且没有其他窗口显示它）或重新显示：暂停昂贵的工作。 |
| `checkout` | `shown` | 窗口读取该面板的检出（其分支、改动内容、其分支的 pull request）并自己显示在面板的 composer bar 里。`shown` 为 `true` 时从它显示分支和改动，自己一个都不读；它退回去时再读。在面板的活 surface 首次绘制时发送，`shown` 或 surface 变化时再发；不显示 checkout 的窗口中缺省。在多个窗口中显示的面板（另一台电脑、手机、浏览器）听到其宽度所来自的窗口（见 `resize`），另一个窗口接管时再听一次。 |
| `toggle`、`select`、`activate`、`action` | 见上（列表项、tabs、表格行及上面各 kind 所挑之物的 `item`；勾选或单选菜单行的 `checked`；来自 `select`、`menu`、`menubar` 或 `trace` 的 `toggle` 带 `open` 而非 `collapsed`） | 一次用户操作。 |
| `input` | `id`、`value` | 带 `input: true` 的 `slider` 拖动中到达新值；释放时跟一条 `change`（[Inputs and Buttons](/notes/tern/elements/input/#slider)）。 |
| `change` | `id`、`value`、`checked`、`name?`、`values?`；来自 `prefs`：`id`、`item`、`value`；来自上面其他 kind：`id`、`value`（`questions` 带 `item`，`message` 带 `on`） | 用户翻转了一个 `el` 复选框或单选钮（[HTML Elements](/notes/tern/elements/el/#the-change-event)）、改了 `prefs` 行的值、改了某个控件 kind 的值（select、switch、slider、calendar 或 date，pager 的页，split 的尺寸，carousel 的幻灯片，`multi` 表格的选择，一个反应，一个答案），或标注了一张 `image`（`value` 为新图片）。 |
| `focus` | `id` | 一次点击索要按键：在不是焦点的 `editor` 或 `input`（非 `readonly`）中，或当焦点在其外某字段中时的 `prefs` 节点中。把你的焦点移过去（并以一个 `focus` op 回应），或忽略它：模态 overlay 扣住按键。 |
| `edit` | `id`、`from`、`to`、`text`、`cursor`、`len` | 原生编辑：把字段 `id` 文本的 UTF-16 `[from, to)` 替换为 `text`（一个撤销步骤），然后把插入符放到 `cursor`。`from == to` 且 `text` 为空时只是移动插入符。`len` 是 Tern 看到的文本长度：自那以后你的文本变了（按键在途）就忽略这条事件。仅带 `edit` 特性。 |
| `undo` | `id` | 经你自己的历史撤销对字段 `id` 的上一次改动；没有历史时什么都不做。与其周围的按键按顺序写入。仅带 `undo` 特性。 |
| `send` | `id`、`text` | 经 composer `id` 的正常提交路径提交 `text`，保留多行文本、命令和附件。只发给具备 `send` 特性之程序的、报告了 `sendable:true` 的活的、可编辑字段；其余一切被丢弃。 |
| `hold` | `id`、`key`、`on` | 字段 `id` 在 `hold` 里列出的键 `key` 被按住（`on:true`），或该按住结束（`on:false`）（[按住一个键](#holding-a-key)）。仅带 `hold` 终端特性。 |
| `error` | `s`、`op`、`msg`；或 `msg`（已知时带 `s`）；或 `sheet`、`msg`；或 `id`、`msg` | 帧 `s` 中被拒绝的一个 op（`op` 为其索引）；被拒绝的消息或被丢弃的块；来自视图时，是一张样式表的解析错误（`sheet`，消息以 `; ` 连接）或一个未知 tag 的 `el`（`id`）。`msg` 无论 Tern 显示什么语言都是英文：对 Tern 不认识的 surface 的帧或样式表会读到 `unknown surface <sf>`。 |
| `gone` | `ids` | Tern 在其保留预算之下丢弃了这些节点；丢弃了一个锚行离开的 surface（滚出回滚缓冲、回滚缓冲被清空、离开了备用屏幕），`ids` 为其自身的 id；或一次 `adopt` 一无所获。别再引用它们。 |

## 表单值

节点位于一个 `el` `form` 之内的 `action`、`select`、`activate` 或 `change` 事件携带 `values`：那一刻该表单中每个启用、具名控件的状态。单选组给出其选中单选钮的 `value`（没有时为 `null`），单独的复选框给 `true` 或 `false`，共享名字的复选框给选中者们按文档顺序排的数组。提交表单的点击携带着被挑中的东西，所以你不必再问：

```json
{"ev":"action","sf":"pick","id":"go","act":"submit","values":{"size":"l","notify":true,"tags":["a","c"]}}
```

算法连同示例见 [HTML Elements](/notes/tern/elements/el/#form-values)。

## 只发给监听的程序

终端写到 pty 的一切对 shell 都是打进的文字，所以 Tern 只发送程序会读的东西：

- Tern 自己发起的事件（`ack`、`resize`、`visible`、`checkout`、`theme`、`motion`、`features`、指针与视图事件）只在面板的某个 surface 开着时发出，而点名某个 surface 的事件只在该 surface 开着时发出。
- 以 `listen:false` 打开的 surface 什么也听不到：关于它的没有确认、事件或错误，且其 `o` 之后直到你的下一个 `q` 或监听的 `o` 之前没有任何应答。
- 对你所发内容的回答（对 `q` 的应答、`error`、`gone`）照常发出，除非程序已被认定离开：一次 shell 提示符之后、面板进程退出之后或 RIS 之后，直到有什么来询问（`q`）或打开 surface（`o`）。迟到的 `f`，或提示符已经丢弃的 surface 的 `x`，得不到回答。用 `x` 关闭了自己 surface 的程序仍会听到自己的错误，因为它可能还在读（[离开](/notes/tern/protocol/surfaces/#open-and-close)）。
