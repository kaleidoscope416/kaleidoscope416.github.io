---
title: "Agent、Chat 与任务类型"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/work"
published: true
---

这些类型把代理的工作、它的对话和设置绘制成实时数据。它们是为两个程序设计的：omp（编码代理）用 `tool`、`agent`、`checklist` 和 `prefs` 绘制它的工具调用、子代理、待办列表和 `/settings` 页面，Tern 自己则用 `block` 绘制一条 shell 命令的 lens 输出。chat 类型绘制这项工作周围的对话：消息（`message`）、答案背后的步骤与推理（`trace`）、带堆栈的错误（`stacktrace`）、接下来可以问什么（`suggestions`），以及代理反问的问题（`questions`）。每种类型也能在插件视图中渲染，本页说明在那里如何工作。当你的插件要展示同样的形状时就可以用到它们：一个带状态和输出体的运行中步骤（`tool`）、一个带实时统计的工作者（`agent`）、一个分阶段的任务列表（`checklist`）、一个聊天，或一个设置页（`prefs`）。`block` 不由你自己构建：Tern 会把你的 lens 视图包进一个 `block` 里。

| 类型 | 构建方式 | 绘制内容 |
| --- | --- | --- |
| [`tool`](#tool) | `tern.ui.node("tool", …)` | 一个步骤：数据化的头部（图标、动词、目标、元信息、状态、计时器）叠在带边框、可折叠的正文之上，或一个等待批准的步骤 |
| [`agent`](#agent) | `tern.ui.node("agent", …)` | 一行工作者，带实时状态和统计，内容可展开 |
| [`trace`](#trace) | `tern.ui.node("trace", …)` | 代理的步骤、思维链、带来源的推理块 |
| [`stacktrace`](#stacktrace) | `tern.ui.node("stacktrace", …)` | 一个错误及其堆栈帧：你的代码帧高亮，库帧折叠，可查看帧处的代码 |
| [`checklist`](#checklist) | `tern.ui.node("checklist", …)` | 分阶段的待办列表、带弹出层的停靠药丸，或"仍有未完成项"提醒 |
| [`message`](#message) | `tern.ui.node("message", …)` | 一条聊天消息：作者、时间、头像、正文、表情回应、悬停操作和状态行 |
| [`suggestions`](#suggestions) | `tern.ui.node("suggestions", …)` | 接下来可以问的提示，以药丸、编号行或小卡片呈现 |
| [`questions`](#questions) | `tern.ui.node("questions", …)` | 一份问卷：分步、内联药丸或可折叠列表 |
| [`block`](#block) | 由 Tern 包裹 lens 视图而成 | 一条命令的输出：lens 视图或原始输出、Native/Raw 切换、复制 |
| [`prefs`](#prefs) | `tern.ui.node("prefs", …)` | 一个完整的设置页或设置侧栏，由你的数据和你的按键驱动 |

这些类型都没有 `tern.ui` 构建器；请用 `tern.ui.node(kind, props,
children)`（见 [UI Builders](/notes/tern/reference/ui/)）。每个节点是一个
`<div class="sf sf-<kind>" data-id="<id>">`，接受 [Elements](/notes/tern/elements/) 中描述的
通用属性（`role`、`tone`、`hidden`、`actions` 等），但有两个例外：`tool` 和
`trace` 把 `title` 用作头部文字而非工具提示，`message` 则把 `actions` 用作它自己的按钮列表。

它们的样式表是内建的，并在每个 surface 上加载：`omp-tools.css`（`tool`、
`agent`、`checklist`）、`surface-trace.css`、`surface-stacktrace.css`、
`surface-message.css`、`surface-suggestions.css` 和 `surface-questions.css`（每种
一个）、`surface-lens.css`（`block`）、套件中的 `prefs.css` 和 `omp-prefs.css`（`prefs`）。稳定的挂钩有 `.sf-<kind>`、`[data-id]`、`[data-role]`、`[data-tone]`、
`[data-state]`、`[data-variant]` 和区域级 `[data-surface]`。下面列出的其他类是
Tern 的内部结构：列出它们是为了让你能定位，但它们是**内部类，可能随版本变化**。

## `tool`

一步工作：一个由 Tern 从数据绘制的头部，和一个由你的子节点组成的正文。omp 对每次工具调用发送一个（`bash`、`read`、`edit` 等）；在插件里它适合部署步骤、一次查询、一个构建阶段——任何有动词、目标、状态和输出的事物。

头部从左到右读取：左缘的状态条、一个图标、`title` 动词、`target`、`meta` 事实、徽章、一段弹性空隙、`note`、`exit N` 徽片、计时器、状态图形、折叠箭头和悬停操作按钮。正文按顺序容纳子节点。当一个可见子节点的类型与其前一个可见子节点不同（代码，然后输出，然后一个表格）时，该子节点得到 `.sf-tool-hr`，样式表会在它上方画一条发丝线。夹在两个 `code` 子节点之间的 `text` 是同一文件两段运行之间的空隙（omp 中行号跳跃处的 `…`）：它得到 `.sf-tool-gap`，它上面的运行得到 `.sf-tool-cont`，且不发丝线，这样样式表可以把这些运行及其空隙画成一个整体块。正文中不出现第二个边框：嵌套的 `card` 和 `tool` 子节点失去自己的描边和底色，画成无边框的分区（嵌套的 card 还隐藏其头部徽片），`code` 和 `diff` 子节点失去自己的背景和边框（代码块还隐藏其头部），所以一步之内永远不会出现框中框。

**边框。** `frame: "card"`（默认）在 `running`/`pending` 时画一个带浅淡底色的描边，在 `error` 时底色为红色。`frame: "inline"` 去掉描边、底色和状态条：一行头部加正文，缩进在一条发丝线之后。

**状态。** `status` 是 `pending`、`running`、`done`、`error`、`cancelled`、`ask` 之一；其他任何值都读作 `pending`。`running` 让图标微光闪烁并画一条稳定的左侧条；`error` 显示一个 x 圆圈和红条；`cancelled` 是一个带斜线的圆；`done` 和 `pending` 没有图形。`ask` 等待本人批准（见下文 Approval）：无图形，图标用警告色。`expired` 给图标加删除线：这次调用耗尽了时间而没有可展示的内容（一次超时的等待）。

**计时器。** 在 `running` 或 `pending` 期间，`age`（发送时已流逝的毫秒数）启动一个实时计时器：它从 `age` 加上自 `age` 上次到达以来的时间继续向上计数，所以只修补其他属性而不动 `age` 的补丁不会重置它。否则计时器显示 `took`，否则显示 `age`，并冻结。一秒以下的冻结时长得到 `.fast`（悬停在头部之前隐藏）。没有 `age`/`took` 就没有计时器。

```lua
local ui = tern.ui

ui.node("col", { gap = "sm" }, {
	ui.node("tool", { name = "bash", title = "Deploy", status = "pending",
		target = "kubectl apply -f k8s/web.yaml", targetKind = "command",
		badges = { { text = "prod", tone = "info" } } }),
	ui.node("tool", { name = "bash", title = "Build", status = "running", age = 4200,
		target = "cargo build --release 2>&1 | tee build.log", targetKind = "command" }, {
		ui.node("ansi", { text = "Compiling stencil-css v0.1.0\n…" }),
	}),
	ui.node("tool", { name = "edit", title = "Edit", status = "done", took = 640,
		target = "src/deploy/plan.rs:13-36", targetKind = "path", meta = { "+8 −1" } }),
	ui.node("tool", { name = "bash", title = "Test", status = "error", took = 3100,
		exit = 101, note = "2 failed",
		target = "cargo test -p deploy", targetKind = "command" }, {
		ui.node("ansi", { text = "test plan::rollback ... \27[31mFAILED\27[0m\n…" }),
	}),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-tool.light.png" srcset="../figures/elements-work-tool.light.png 2x" alt="四个工具步骤：一个带 prod 徽章的待处理 Deploy、一个带旋转指示、实时计时器及其输出的运行中 Build、一个对路径的已完成 Edit（带 +8 −1 的 diff 统计），以及一个失败的 Test（带红色底色、2 failed 备注、exit 101 徽片和 x 圆圈）">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-tool.dark.png" srcset="../figures/elements-work-tool.dark.png 2x" alt="四个工具步骤：一个带 prod 徽章的待处理 Deploy、一个带旋转指示、实时计时器及其输出的运行中 Build、一个对路径的已完成 Edit（带 +8 −1 的 diff 统计），以及一个失败的 Test（带红色底色、2 failed 备注、exit 101 徽片和 x 圆圈）">
<figcaption>待处理、运行中、已完成和出错。Edit 的 640 ms 不足一秒，所以它的计时器要悬停后才显示。</figcaption>
</figure>

**目标。** `targetKind` 决定字符串型 `target` 如何绘制：

| `targetKind` | 绘制方式 |
| --- | --- |
| `command` | 一条 shell 行拆成多个运行片段：`.cmd`（程序词）、`.flag`（`-x`）、`.str`（引号字符串）、`.var`（`$X`）、`.op`（`|`、`&&`、`;`、`>` 等），其余为纯文本。折叠时显示省略号，展开时换行。 |
| `path` | `.dir`（目录，暗淡）、`.name`（文件名，加重）、`.ln`（`:12` / `:13-36` 后缀，安静） |
| `pattern`、`query` | 两个 `.q` 弯引号之间的文本 |
| `text`（默认） | 文本或 span 原样绘制 |

Span（一个表，而非字符串）总是按 span 绘制。节点带 `href` 时，目标的工具提示会说明该链接，⌘-点击工具上的任意位置即可打开它。

**元信息。** 每个 `meta` 条目是一个 `.sf-tool-meta` span。在纯字符串里，`+N` 这样的词被包进 `.add`（新增颜色），`-N` / `−N` 包进 `.del`（删除颜色），所以 `"+8 −1"` 读起来像一条 diff 统计。

**折叠。** `collapsible: true` 让头部变成一个按钮（Enter 或 Space 切换；普通点击切换，⌘-点击不切换）。这个状态是局部的，并按 `key` 在同层兄弟节点间记忆（否则按 id），与 card 一样，而不是整个 surface 范围。在同一父节点下删除并重新添加一个 id 不同、`key` 相同的节点会保留折叠状态；相同 `key` 出现在另一个父节点下则有独立状态。`collapsed` 设置初始状态；之后修改该属性会把记忆的状态重置为它。折叠时：

- 用 `preview: { lines = N }` 时，正文被截取为最前 N 行，下方有渐隐遮罩，其下有一个"`K more lines · Show all ⌃O`"按钮；
- 用 `preview: { tail = N }` 时，正文被截取为最后 N 行，上方有渐隐遮罩，其上有一个"`K earlier lines · Show all ⌃O`"（两者都给时 tail 优先）；
- 用 `preview = "children"` 时，正文保持完整：不截取，也没有 Show all 按钮（类 `clamp-children`）。子节点自己的 preview（`ansi`、`code`）改为各自截取，所以正文的每个分区各自显示自己的几行；
- 没有preview时正文隐藏。

行按"绘制行"计（一个换行后折行的行算多行），从正文高度量得。只有正文高于 preview 时才截取。Show all 按钮在 `lines` 模式下位于被截取正文之下，在 `tail` 模式下位于头部与正文之间；点击它会把工具整个打开。`⌃O` 键帽只是个标签：按键到达你 block 的 `key` 处理器，而不是这个 tool。

可折叠的 tool 是其内部 preview 的展开器，就像 card 一样：它打开时，其正文中 `ansi` 或 `code` 的 `preview` 让位、完整显示；折起时（由头部点击、程序的 `collapsed` 或一个 Show all 按钮）它们重新截取。它折起时，它们的按钮以"展开"取代"N more lines" / "N earlier lines"，并且点击会打开整个 tool（`toggle` 事件，如同头部点击），而不是只展开它们自己的块。

**复制命令。** 带 `command` 属性时，或 `command` 缺省而 `target` 是 `targetKind =
"command"` 的字符串时，头部会提供一个 Copy command 按钮（悬停时出现，与操作按钮一样），无论头部如何显示它，都完整复制那条原始命令行。`command` 让一个工具在 `target` 展示别的东西（意图）时也能复制它的命令。

```lua
ui.node("tool", {
	name = "bash", title = "Deploy", status = "done", took = 12400,
	target = "kubectl rollout status deploy/web", targetKind = "command",
	collapsible = true, collapsed = true, preview = { tail = 3 },
	tools = { { id = "copy", label = "Copy" }, { id = "rerun", label = "Rerun" } },
}, {
	ui.node("ansi", { text = rollout_log }), -- 六行
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-tool-preview.light.png" srcset="../figures/elements-work-tool-preview.light.png 2x" alt="一个带尾部预览的折叠工具：头部、一个"3 earlier lines · Show all ⌃O"按钮，然后是顶部渐隐遮罩下的最后三行输出">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-tool-preview.dark.png" srcset="../figures/elements-work-tool-preview.dark.png 2x" alt="一个带尾部预览的折叠工具：头部、一个"3 earlier lines · Show all ⌃O"按钮，然后是顶部渐隐遮罩下的最后三行输出">
<figcaption>用 <code>preview = { tail = 3 }</code> 折叠。折叠箭头以及 Copy 和 Rerun 按钮在悬停时出现。</figcaption>
</figure>

**折叠工作。** 开着 Tern 的 *Fold work* 开关（Settings › Agents › Chat；默认开启）时，`main` 子节点中连续的步骤（单独一次调用也算，单独的事件不算）会收进一个 `div.sf-work-head`，显示"Worked for 12.3s"（`took` 之和），或在代理仍在处理时显示微光闪烁的"Working"。一个步骤是一个 `tool` 节点，或是一个只包含思考的回复（一个 `chatPart = "reply"` 的 `col`
或 `message`，其中每条 `chatPart = "thought"` 各有自己的 `took`），以及紧随其后且不新增内容的项：一条备注或通知（`chatPart = "note"`、`"notice"`）、一个隐藏节点、一个空回复，或紧跟在只含思考的回复之后的另一个只含思考的回复。夹在其中的 `toast` 显示在视图之上而非其中：它既不结束一次运行，也不随之折叠。omp 的角色表达同样的事情：它的工具卡片（`card` 上的 `omp.tool.<name>` 角色）、回复、思考、Spotlight 备注、用量行和通知（`omp.notice.*`，例如某条规则被应用），以及一个只包含本轮读取所展示画廊的回复（`omp.reads`）：它的图片以网格中的小方框形式显示在运行头部正上方（`div.sf-work-shots`），点击可放大一张。紧邻 `tool` 之前的只含思考的回复自成一步。
见 [Chat capabilities](/notes/tern/protocol/documents/#chat-capabilities)。

开启一次运行的回复、在答案之前的那些思考，是这次运行的最后一步，折叠在回复之内。一次运行就位于前一个 block 之下，空间接在它之后、答案之前。头部把运行的时间从其第一个 block 的 `at` 计到其最后一个 block 结束之处（它的 `at` 加上它自己的 `took`，回复则计在其思考上），或计到答案的 `at`（若更晚；回复的 `at` 是它开始的时间，用同一时钟），再加上答案之前的思考，所以被 toast、中断或 prompt 截断的运行也能读出时间；没有时间戳时就对步骤的 `took` 求和。时间旁边，运行的工具增删的行数（它们 `meta` 中的 `+N` 和 `−N`，包括嵌套工具）读成一条 diff 统计，每个步骤的行在自己文字旁显示自己的那份。
悬停头部的统计可预览受影响的文件及其数量。点击它可回看这次运行记录下的 diff，与磁盘上的文件无关。

每个步骤读成一行 `div.sf-work-line`：工具的图标和 `intent`（否则为它的 `title`，`command` 或 `target` 显示在旁），命令和时间在悬停时出现；思考步骤显示"Thought for 3s"并配一个大脑图标。`access` 为 `"write"` 或 `"execute"` 的工具在图标角上带一个点：写过文件时为琥珀色，运行了外部程序时为主题色，其工具提示用文字说明（`"read"` 则不带点）。一个步骤上的 Spotlight 备注（角色 `omp.tool.spotlight`）总是折叠：该行显示它们的星标和节省的 token 总数（"★ 2.2k"），点击它执行第一条备注的 `click` 动作（omp 会打开对比视图）。一次运行显示其最后五个步骤的行，头部再列出这之前的工具名和步骤数（它们的图标和"+12"）；一条被完整阅读的思考（关闭 Tern 的 *Fold thinking*）按其轨道每步计一步，所以头部会容纳一条长思考的前几步。当代理仍在处理这次运行（其后只跟着仍在流式输出的答案、其中没有已结束回合的用量页脚、且它的最后一次调用不是 `cancelled`）时，它的最后一步完整显示（`.sf-work-now`）；一旦答案、取消、被中断的回复、失败请求、prompt 或回合结束到来，那一步也折叠为它的行。点击头部会列出每一个步骤，再点一次折回。点击一行会在其下打开该步骤（`.sf-work-open`），该行顶替自己的头部：步骤折叠的内容（它的思考、工具隐藏的正文）展开，而折叠到某个 `preview` 的 tool 或 card 保持 preview，其按钮负责展开其余部分。再点一次折回，关闭刚才打开的内容。步骤中节点的 `reveal` 会以同样的方式打开该步骤。运行的 block 得到 `.sf-work`，未显示的得到 `.sf-folded`。嵌套工具从不折叠。

**操作。** `tools` 列出在悬停或键盘聚焦时显示于头部的按钮：`{ id, label, keys? }`，其中 `keys` 是绘制为按钮内键帽的按键名列表。点击会以 `id` 作为工具节点上的动作运行：内建动作（`toggle`、`copy`、`open`、`select`、`activate`、`zoom`）在任何节点上做什么就做什么（见 [Elements](/notes/tern/elements/)）；其他任何 id 发送 `action`。

**批准。** 一个工具可以在运行前等待本人确认。设置 `status = "ask"`，Tern 会在头部与正文之间画一个批准面板；用 `ask` 描述它。当某一步足够危险、需要本人先说"是"时用它：删除文件、强推、部署、任何花钱的操作。一旦你的程序拿到答案，就设为它实际运行的状态（`running`、`done`、`cancelled` 等）和 `approved`：面板消失，头部的一个徽片记录决定（*Allowed once*、*Allowed this session*、*Always allowed* 为绿色，*Denied* 为红色；在任何状态下都显示）。

`confirm` 选择外观：

| `confirm` | 外观 | 按钮 |
| --- | --- | --- |
| `card`（默认） | 边框变为警告色调（描边和底色），头部显示一个脉动的 *Needs your approval* 徽片，发丝线下方的页脚容纳按钮。适合一次需要先看全貌再点头的调用。 | Deny 在左；Always 和 Allow ⏎ 在右 |
| `strip` | 头部下的一条紧凑警告条，内容为 `ask.text`（*Allow this command?*）；边框保持普通。适合连续的一串调用——每次调用一张卡片会太吵。 | Deny · Allow |
| `scopes` | 问题（*Allow this?*）、范围单选列表（"是"持续多久），然后是按钮；边框保持普通。没有 `ask.scopes` 时列表为 *Only this time*、*For this session*、*Always*（`once`、`session`、`always`）。 | Deny · Allow ⏎ |

点击按钮发送 `action { id, act, value? }`，`act` = `allow`、`deny` 或 `always`，`value` 是选中的范围（`ask.scope`，或本人选中的单选项；没有则缺省）。选择范围单选不发送任何事件：它立即显示为选中，并搭在下一次按钮点击的 `value` 上。你的程序修改 `ask.scope` 时优先于本人的选择。该面板从不取得焦点：Allow 上的 ⏎ 键帽只是标签，所以要在你 block 的 `key` 处理器里绑定 Enter（想的话也可用 Escape 表示拒绝），并像点击一样作答；要用键盘移动范围，请设置 `ask.scope`。被关闭或以 `listen: false` 打开的 surface 会画出面板但不发送任何事件，也不移动单选。

```lua
local ui = tern.ui

ui.node("tool", {
	name = "bash", title = "Run", target = "rm -rf dist build", targetKind = "command",
	status = "ask", confirm = "scopes",
	ask = {
		text = "Let bash run rm -rf?",
		scopes = {
			{ id = "once", label = "Only this time" },
			{ id = "session", label = "For this session" },
			{ id = "repo", label = "Always, in this repo" },
		},
	},
})

-- after action { act = "allow", value = "once" }, the same tool once it ran:
ui.node("tool", {
	name = "bash", title = "Run", target = "rm -rf dist build", targetKind = "command",
	status = "done", approved = "once", took = 840,
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-tool-confirm.light.png" srcset="../figures/elements-work-tool-confirm.light.png 2x" alt="三个等待批准的 bash 工具调用：一个带警告描边的卡片，带 Needs your approval 徽片和 Deny、Always、Allow 按钮；一个带警告条的工具，内容为 Allow this command?，带 Deny 和 Allow；一个询问 Let bash run rm -rf? 的工具，带三个范围单选以及 Deny 和 Allow">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-tool-confirm.dark.png" srcset="../figures/elements-work-tool-confirm.dark.png 2x" alt="三个等待批准的 bash 工具调用：一个带警告描边的卡片，带 Needs your approval 徽片和 Deny、Always、Allow 按钮；一个带警告条的工具，内容为 Allow this command?，带 Deny 和 Allow；一个询问 Let bash run rm -rf? 的工具，带三个范围单选以及 Deny 和 Allow">
<figcaption>三种批准外观：<code>confirm = "card"</code>、<code>"strip"</code> 和 <code>"scopes"</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-tool-confirm-resolved.light.png" srcset="../figures/elements-work-tool-confirm-resolved.light.png 2x" alt="四个头部带批准徽片的工具调用：Allowed once、Allowed this session、绿色 Always allowed，以及红色的 Denied">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-tool-confirm-resolved.dark.png" srcset="../figures/elements-work-tool-confirm-resolved.dark.png 2x" alt="四个头部带批准徽片的工具调用：Allowed once、Allowed this session、绿色 Always allowed，以及红色的 Denied">
<figcaption>得到答案之后：<code>approved</code> 在头部留下一个徽片。</figcaption>
</figure>

**构建方式：** `tern.ui.node("tool", { … }, { …body })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `name` | string | `""` | 工具名；按 `omp.tool.<name>` 角色表选择图标（`bash`/`shell` 终端、`read` 文档、`edit` 钢笔、`write` 文件加号、`grep`/`glob`/`search` 搜索、`find` 星光、`ls` 文件夹、`web`/`fetch`/`browser` 地球、`todo` 列表勾选、`task` 多人、`eval` 代码、`python`、`lsp` 花括号、`proc` 活动，等等）。任何其他名字得到插头图标。 |
| `title` | text | `""` | 动词（"Deploy"、"Query"）。也是头部的可访问名称，连同目标和状态。在这里不是工具提示。 |
| `target` | text | 无 | 主要参数。 |
| `targetKind` | `"command"` \| `"path"` \| `"pattern"` \| `"query"` \| `"text"` | `"text"` | 字符串型 `target` 如何绘制（上表）。同时作为节点的 `data-tk` 和 `.sf-tool-target` 上的类。 |
| `href` | string | 无 | 工具的链接：⌘-点击打开它；显示在目标的工具提示中。 |
| `meta` | text 数组 | `[]` | 目标之后的简短事实。 |
| `badges` | `{ text, tone?, title? }` 数组 | `[]` | 头部中的 `.sf-badge` 徽片；`tone` 设 `data-tone`，`title` 为工具提示。 |
| `note` | text | 无 | 计时器之前的简短状态备注（"timed out"、"partial"）。 |
| `expired` | boolean | `false` | 这次调用耗尽了时间而没有可展示的内容（一次超时的等待）：图标加删除线（类 `expired`）。与它一起不要发送正文：没有可展开的东西。 |
| `exit` | number | 无 | 非零码显示一个 `exit N` 徽片（`.sf-chip.st-error.sf-tool-exit`）。 |
| `status` | `"pending"` \| `"running"` \| `"done"` \| `"error"` \| `"cancelled"` \| `"ask"` | `"pending"` | 状态：类 `st-<status>`、图形、底色、计时器模式；`"ask"` 等待批准并画出面板。 |
| `age` | number (ms) | 无 | 发送时已流逝的毫秒数；running/pending 时为实时计时器，之后为冻结的回退值。 |
| `took` | number (ms) | 无 | 稳定后的最终时长。 |
| `at` | number (ms) | 无 | 调用开始的时间，用程序自己的时钟（Tern 只对两个 `at` 作差）；用于给折叠的运行计时。 |
| `intent` | string | 无 | 头部的工具提示。 |
| `frame` | `"card"` \| `"inline"` | `"card"` | 有描边或无描边。 |
| `collapsible` | boolean | `false` | 头部切换正文。 |
| `collapsed` | boolean | 无 | 初始折叠状态（仅配合 `collapsible`）。 |
| `preview` | `{ lines = N }` \| `{ tail = N }` \| `"children"` | 无 | 折叠正文的截取；`"children"` 保持正文完整，把截取留给子节点自己的 preview。 |
| `command` | string | 无 | 头部 Copy command 按钮复制的原始命令行（否则为一个 `command` 目标的命令）。 |
| `tools` | `{ id, label?, keys? }` 数组 | `[]` | 悬停操作按钮。 |
| `confirm` | `"card"` \| `"strip"` \| `"scopes"` | `"card"` | `status` 为 `"ask"` 时的批准外观（上表）。 |
| `ask.text` | string | `"Allow this command?"`（strip）、`"Allow this?"`（scopes）、无（card） | 问题。 |
| `ask.allow` | string | `"Allow"` | Allow 按钮的标签。 |
| `ask.deny` | string | `"Deny"` | Deny 按钮的标签。 |
| `ask.always` | string \| `false` | `"Always"` | Always 按钮的标签（仅 `card`）；`false` 隐藏它。 |
| `ask.scopes` | `{ id, label? }` 数组 | once / session / always | `confirm = "scopes"` 的单选项；`label` 默认为 `id`。 |
| `ask.scope` | string | 第一个范围（scopes 外观），否则无 | 选中的范围，作为按钮的 `value` 发送。你的程序修改它时优先于本人的选择。 |
| `approved` | `"once"` \| `"session"` \| `"always"` \| `"denied"` | 无 | 答案，以头部徽片在任何状态下显示。 |
| `key` | string | 节点 id | 同层兄弟间的身份；折叠按此 key 在同一父节点下记忆。 |

**子节点：** 按顺序画在 `.sf-tool-body` 中（任意类型）。嵌套的 `card` 和
`tool` 子节点画成无边框。

**事件：** 用户切换可折叠工具时发 `toggle { id, collapsed, key? }`；id 不是内建动作的操作按钮发 `action { id, act, mods? }`；批准按钮发 `action { id, act, value? }`，`act` = `allow`、`deny` 或 `always`，`value` 是选中的范围。另外还有节点上的通用 `actions`。

**样式：**

```html
<div class="sf sf-tool card st-running collapsible [collapsed] [nopreview] [clamped] [tail] [clamp-children] [expired] [inline] [ask-card|ask-strip|ask-scopes]"
	data-id="…" data-tk="command">
	<div class="sf-tool-head" role="button" tabindex="0" aria-expanded="true">
		<span class="sf-tool-ic"><!-- icon --></span>
		<span class="sf-tool-line">
			<span class="sf-tool-title">Deploy</span>
			<span class="sf-tool-target command"><span class="cmd">kubectl</span> apply <span class="flag">-f</span> …</span>
			<span class="sf-tool-meta"><span class="add">+8</span> <span class="del">−1</span></span>
			<span class="sf-badge" data-tone="info">prod</span>
			<span class="sf-tool-sp"></span>
			<span class="sf-tool-note">partial</span>
			<span class="sf-chip st-error sf-tool-exit">exit 1</span>
			<span class="sf-tool-askchip"><i class="dot"></i>Needs your approval</span>
			<span class="sf-tool-approved" data-tone="ok"><svg class="ico">…</svg>Allowed once</span>
		</span>
		<span class="sf-tool-time [fast]" role="timer">1.2s</span>
		<span class="sf-tool-st"><!-- error and cancelled glyphs --></span>
		<span class="sf-chev"><!-- chevron --></span>
		<button class="sf-tool-copy [sf-hidden]" title="Copy command"><svg class="ico">…</svg></button>
		<span class="sf-tool-acts"><button class="sf-tool-act">Copy<span class="kbd">⌘C</span></button></span>
	</div>
	<div class="sf-tool-ask scopes [sf-hidden]"><!-- card: text and foot; strip: .sf-tool-ask-ic, text, .sf-tool-sp and the buttons in one row -->
		<div class="sf-tool-ask-text">Let bash run rm -rf?</div>
		<div class="sf-tool-scopes" role="radiogroup">
			<button class="sf-tool-scope on" role="radio" aria-checked="true"><i class="radio"></i><span class="label">Only this time</span></button>
		</div>
		<div class="sf-tool-ask-foot">
			<span class="sf-tool-sp"></span>
			<button class="sf-button sf-tool-ask-btn" data-variant="quiet"><span class="sf-btn-label">Deny</span></button>
			<button class="sf-button sf-tool-ask-btn" data-variant="primary"><span class="sf-btn-label">Allow</span><span class="sf-kbd"><span class="kbd">⏎</span></span></button>
		</div>
	</div>
	<div class="sf-tool-body"><!-- children; a child whose kind changes gets .sf-tool-hr, a text between two code runs .sf-tool-gap (the run above it .sf-tool-cont) --></div>
	<button class="sf-tool-more"><span class="n">12 more lines</span><span class="dot">·</span>Show all<span class="kbd">⌃O</span></button>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-tool` |
| 带边框 / 无边框 | `.sf-tool.card` / `.sf-tool.inline` |
| 某个状态 | `.sf-tool.st-pending`, `.st-running`, `.st-done`, `.st-error`, `.st-cancelled`；`.expired` |
| 目标类型 | `.sf-tool[data-tk='path']` |
| 折叠状态 | `.sf-tool.collapsible`、`.collapsed`、`.nopreview`（无 preview 的折叠）、`.clamped`（preview 截取生效）、`.tail`（尾部预览）、`.clamp-children`（`preview = "children"`） |
| 头部、图标、行 | `.sf-tool-head`, `.sf-tool-ic`, `.sf-tool-line`（内部类，可能变化） |
| 动词、目标、元信息 | `.sf-tool-title`, `.sf-tool-target.<kind>` 配 `.cmd .flag .str .var .op` / `.dir .name .ln` / `.q`, `.sf-tool-meta .add` / `.del`（内部类，可能变化） |
| 备注、退出码、计时器、图形 | `.sf-tool-note`, `.sf-tool-exit`, `.sf-tool-time`（`.fast`）, `.sf-tool-st`（内部类，可能变化） |
| 折叠箭头 | `.sf-tool-head > .sf-chev`（内部类，可能变化） |
| 操作按钮 | `.sf-tool-acts`, `.sf-tool-act`, `.sf-tool-act .kbd`（内部类，可能变化） |
| 复制命令 | `.sf-tool-copy`, `.sf-tool-copy.sf-hidden`（无可复制内容）（内部类，可能变化） |
| 正文、分隔线 | `.sf-tool-body`, `.sf-tool-body > .sf-tool-hr`（内部类，可能变化） |
| 代码运行之间的空隙及其上方的运行 | `.sf-tool-body > .sf-tool-gap`, `.sf-tool-body > .sf-code.sf-tool-cont`（内部类，可能变化） |
| Show all 按钮 | `.sf-tool-more` 配 `.n`, `.dot`, `.kbd`（内部类，可能变化） |
| 等待批准，按外观 | `.sf-tool.st-ask`，配 `.ask-card`, `.ask-strip`, `.ask-scopes` |
| 批准面板 | `.sf-tool-ask.card` / `.strip` / `.scopes`, `.sf-tool-ask-ic`, `.sf-tool-ask-text`, `.sf-tool-ask-foot`, `.sf-tool-ask-btn[data-variant]`（另有 `.sf-button`）（内部类，可能变化） |
| 范围单选 | `.sf-tool-scopes` > `.sf-tool-scope`（`.on`, `aria-checked`）配 `.radio`, `.label`（内部类，可能变化） |
| 批准徽片 | `.sf-tool-askchip`（`.dot`）, `.sf-tool-approved[data-tone='ok' \| 'bad']`（内部类，可能变化） |

变量：`.clamped` 时截取高度以内联 `--sf-clamp` 设在节点上。运行中和失败的底色是
`--live-tint` 和 `--bad-tint`。批准卡片的描边和底色、警告条以及徽片的点读取
`--warn`。颜色是 Tern 的语义 token 颜色（见 [CSS Variables](/notes/tern/styles/variables/)）。在减少动态效果的设置下以及在静止视图中（`.sf-still`），图标的微光、状态条与头部动效以及徽片的脉动都会停止；批准面板届时以淡入出现且不带下落。

```lua
local ui = tern.ui

local function step(s)
	return ui.node("tool", {
		key = "deploy." .. s.env,
		name = "bash",
		title = "Deploy",
		target = "kubectl apply -f " .. s.file,
		targetKind = "command",
		badges = { { text = s.env, tone = "info" } },
		status = s.status, -- "running", "done", "error"
		age = s.status == "running" and s.elapsed or nil,
		took = s.took,
		exit = s.exit,
		collapsible = true,
		collapsed = s.status == "done",
		preview = { tail = 6 },
		tools = { { id = "copy", label = "Copy" }, { id = "rerun", label = "Rerun" } },
	}, {
		ui.node("ansi", { text = s.output }),
	})
end
```

点击 Rerun 会发送 `action { id = <tool id>, act = "rerun" }` 到你 block 的
`event`。

## `agent`

一个工作者显示为一行：状态图形、名字、徽章、一行任务，以及右对齐的统计（模型、工具调用次数、请求数、进度、上下文计量条或 token 数、费用、计时器）。第二行显示它当前在运行什么（工具图标、工具名、微光闪烁的意图和该工具自己的计时器）或一个重试倒计时。子节点是它的展开内容。omp 对每个子代理发送一个；在插件里它适合任何任务或工作者池：CI 运行器、爬虫、同步工作者。

**状态。** `status` 是 `pending`、`running`、`done`、`failed`、
`aborted`、`idle`、`parked` 之一（其他任何值读作 `pending`）。图形是实时脉动（`running`）、一个勾（`done`）、一个三角（`failed`）、一个方块（`aborted`），或一个空心圆（其余）。

**统计。** 从 `stats` 读取；每项只在已设置时显示：

| 字段 | 绘制方式 |
| --- | --- |
| `model`（节点属性） | `.model` 徽片，显示名字的最后一段 `/` 之后的内容；完整名字作为工具提示。带 `thinking`（一个 token，如 `thinkingLow`）时，一个该 token 语义色的点。 |
| `stats.tools` | `.tools`：扳手图标和数量（大于 0 时） |
| `stats.requests` | `.req`：`N req`（大于 0 时） |
| `stats.done` | `.done`：一个小圆环和 `N%`（0–1，取整），仅在 `running` 时 |
| `stats.context` | `.sf-agent-meter`：占比的条（0–1，或超过 1 的百分数），75% 时 `.warn`，90% 时 `.bad`；工具提示和标签为 `contextLabel` 或 `N% context` |
| `stats.tokens` | `.tok`：紧凑计数（`12K`、`1.2M`），仅在缺 `context` 时 |
| `stats.cost` | `.cost`：`$0.42`，或 `<$0.01`（大于 0 时） |
| `stats.age` / `stats.took` | `.time`：`running`/`pending` 时从 `age` 起的实时计时器；否则冻结的 `took`（否则 `age`） |

与 `tool` 的 `age` 一样，`stats.age`、`tool.age` 和 `retry.age` 从到达时间起继续计数，所以只修补其他属性的补丁不会让它们停下。因为它们位于对象内部，`stats`（或 `tool`、`retry`）带着相同的 `age` 再次到达——比如为了更新 `tools`——也不会让计数停下；不同的 `age` 则让它从该值重新开始。

**第二行。** 设置了 `retry` 时显示 `↻ retry A/M in <countdown>`（对 `delay - age` 毫秒倒计时），工具提示为 `error`。否则在 `running` 且设置了 `tool` 时，它显示工具的图标（与 [`tool`](#tool) 同表）、其名字、其意图（span 获得 `shimmer` 特效，除非自己设置了）以及从 `tool.age` 起的实时计时器。该行为空时隐藏。

**折叠。** 与 `tool` 相同：`collapsible` 让这一行成为按钮（点击、Enter、Space；⌘-点击不切换），状态是局部的并按 `key` 在同层兄弟间记忆（否则按 id），
`collapsed` 设置它，`.collapsed` 隐藏子节点。

**展开态。** `open: true` 把代理画成它的线程：一个带状态底色的卡片，行首以状态词（`running`、`failed` 等）开头，其下是子节点。具有角色 `omp.agent.tail` 的子节点（行 `omp.agent.ev`，`state` 为 `ok`、`err` 或 `run`，每行先是工具名再是它的目标）、
`omp.agent.out`（井中的输出行）和 `omp.agent.acts`（按钮）采用线程的外观；点击动作是 `agent.fold=…` 的按钮位于头部，`tray.kill=…` 的按钮位于末尾，且后者只在 3 秒内第二次按下时才发送（"Kill? press again"）。递增 `reveal`（一个数字）请求宿主把该行滚动进入视野并把键盘焦点交给它；在那里按 Escape 会执行 Fold 按钮的动作并交还键盘。第一次绘制时带 `reveal` 不会移动任何东西。

**深度。** `depth`（0–6）在节点上设置 `--sf-depth`；样式表把这一行缩进 `depth × 22px`，以便把工作者树画成同层兄弟。

```lua
ui.node("col", { gap = "xs" }, {
	ui.node("agent", { name = "runner-3", agent = "linux", task = "Build and test main",
		status = "running", model = "anthropic/opus", thinking = "thinkingHigh",
		stats = { tools = 14, done = 0.4, context = 0.78, cost = 0.42, age = 72000 },
		tool = { name = "bash", intent = "Running the test suite", age = 8000 } }),
	ui.node("agent", { name = "runner-4", agent = "linux", task = "Lint the workspace",
		status = "done", stats = { tools = 6, tokens = 19400, cost = 0.08, took = 41000 } }),
	ui.node("agent", { name = "runner-5", agent = "macos", task = "Sign the app bundle",
		status = "failed", badges = { { text = "flaky", tone = "warning" } },
		stats = { tools = 3, took = 12000 } }),
	ui.node("agent", { name = "crawler-1", task = "Fetch the changelog", status = "running",
		depth = 1, stats = { requests = 2, age = 5000 },
		retry = { attempt = 2, max = 5, delay = 30000, age = 12000, error = "429 Too Many Requests" } }),
	ui.node("agent", { name = "runner-6", task = "Waiting for a slot", status = "idle" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-agent.light.png" srcset="../figures/elements-work-agent.light.png 2x" alt="五行代理：一个运行中的 runner，带脉动、模型徽片、工具数、40% 圆环、琥珀色上下文计量条、费用和计时器，其下的一行列出它正在运行的 bash 步骤；一个已完成的 runner，带勾、token 数和费用；一个失败的 runner，带 x 和 flaky 徽章；一个缩进的爬虫在重试倒计时；一个空闲 runner，带空心圆">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-agent.dark.png" srcset="../figures/elements-work-agent.dark.png 2x" alt="五行代理：一个运行中的 runner，带脉动、模型徽片、工具数、40% 圆环、琥珀色上下文计量条、费用和计时器，其下的一行列出它正在运行的 bash 步骤；一个已完成的 runner，带勾、token 数和费用；一个失败的 runner，带 x 和 flaky 徽章；一个缩进的爬虫在重试倒计时；一个空闲 runner，带空心圆">
<figcaption>上下文计量条在 75% 时变琥珀色。</figcaption>
</figure>

**构建方式：** `tern.ui.node("agent", { … }, { …content })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `name` | string | `""` | 显示名；与状态一起构成该行的可访问名称。 |
| `agent` | string | 无 | 显示为第一个 `.sf-badge` 的类型（无 tone）。 |
| `badges` | `{ text, tone? }` 数组 | `[]` | 更多 `.sf-badge` 徽片。 |
| `task` | text | 无 | 一行任务；超长省略，完整文本作为工具提示，除非代理有 `hovercard`。 |
| `status` | 见上 | `"pending"` | 类 `st-<status>`、图形、计时器模式。 |
| `model` | string | 无 | 模型徽片。 |
| `thinking` | string | 无 | 模型徽片上那个点的 span token。 |
| `stats` | `{ tools?, requests?, done?, context?, contextLabel?, tokens?, cost?, age?, took? }` | 无 | 上面的统计。没有 `stats` 就没有计时器。 |
| `tool` | `{ name, intent?, age? }` | 无 | 当前运行的工具（第二行，仅 `running`）。 |
| `retry` | `{ attempt?, max?, delay?, age?, error? }` | 无 | 第二行上的重试倒计时（优先于 `tool`）；`attempt`/`max` 默认为 1。 |
| `depth` | integer | `0` | 嵌套深度，上限 6。 |
| `collapsible` | boolean | `false` | 行切换子节点。 |
| `collapsed` | boolean | 无 | 初始折叠状态。 |
| `key` | string | 节点 id | 同层兄弟间的身份；折叠按此 key 在同一父节点下记忆。 |

**子节点：** 按顺序画在 `.sf-agent-kids` 中（没有子节点时或折叠时隐藏）。

**悬停卡片：** 通用的 `hovercard` 只在该行上方打开，不在子节点上方。omp 把子代理的整个任务作为一张 `md` 卡片发送，行的 `task` 就是它的一行摘要。

**事件：** 用户切换可折叠行时发 `toggle { id, collapsed, key? }`。另外还有通用的 `actions`。

**样式：**

```html
<div class="sf sf-agent st-running collapsible [collapsed]" data-id="…" style="--sf-depth: 1">
	<div class="sf-agent-row" role="button" tabindex="0" aria-expanded="true">
		<span class="sf-agent-g"><i class="live"></i></span>
		<span class="sf-agent-name">runner-3</span>
		<span class="sf-badge">linux</span>
		<span class="sf-agent-task">Build and test main</span>
		<span class="sf-sp"></span>
		<span class="sf-agent-stats">
			<span class="model"><i class="dot"></i>opus</span>
			<span class="tools"><!-- wrench -->14</span>
			<span class="req">9 req</span>
			<span class="done"><!-- ring -->40%</span>
			<span class="sf-agent-meter warn"><i class="fill"></i></span>
			<span class="cost">$0.42</span>
			<span class="time" role="timer">1m 12s</span>
		</span>
	</div>
	<div class="sf-agent-now">
		<span class="ic"><!-- icon --></span><span class="tn">bash</span>
		<span class="intent">Running tests</span><span class="time">8s</span>
	</div>
	<div class="sf-agent-kids"><!-- children --></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-agent` |
| 某个状态 | `.sf-agent.st-running`, `.st-done`, `.st-failed`, `.st-aborted`, `.st-idle`, `.st-parked`, `.st-pending` |
| 折叠 | `.sf-agent.collapsible`, `.sf-agent.collapsed` |
| 行、图形 | `.sf-agent-row`, `.sf-agent-g`（`.live`, `.hollow`, 图标）（内部类，可能变化） |
| 名字、任务 | `.sf-agent-name`, `.sf-agent-task`（内部类，可能变化） |
| 统计 | `.sf-agent-stats` 配 `.model`, `.model .dot`, `.tools`, `.req`, `.done`, `.tok`, `.cost`, `.time`（内部类，可能变化） |
| 上下文计量条 | `.sf-agent-meter`（`.warn`, `.bad`）, `.sf-agent-meter .fill`（内部类，可能变化） |
| 第二行 | `.sf-agent-now` 配 `.ic`, `.tn`, `.intent`, `.time`, `.retry`（内部类，可能变化） |
| 内容 | `.sf-agent-kids`（内部类，可能变化） |

变量：`--sf-depth`（按节点设置）。脉动与计量条填充有动画，
并在减少动态效果的设置下以及静止视图中停止。

```lua
local ui = tern.ui

local function worker(w)
	return ui.node("agent", {
		key = "w." .. w.id,
		name = w.id,
		agent = w.pool,
		task = w.job,
		status = w.state, -- "running", "idle", "done", "failed"
		stats = { tools = w.steps, cost = w.cost, age = w.elapsed, took = w.took },
		tool = w.state == "running" and { name = "bash", intent = w.step, age = w.step_age } or nil,
		collapsible = true,
		collapsed = true,
	}, {
		ui.node("md", { text = w.log_summary }),
	})
end
```

## `trace`

把代理的步骤作为数据绘制：每行是一个步骤（带状态着色的图标、一个标题、命令或路径之类的目标、可选的一行细节、它的时间和它读过的来源），任何行都能就地展开以展示它产出了什么。用于代理的追踪或思维链、带来源的推理块、任务队列；单个带自有正文的工具调用用 [`tool`](#tool)，工作者行用 [`agent`](#agent)，计划用 [`checklist`](#checklist)。

**变体。** `variant` 选择外观：

| 变体 | 外观 | 头部 | 默认打开 |
| --- | --- | --- | --- |
| `rail`（默认） | 各行排在一条竖直发丝线轨道上，每步一个图形；运行中的行微光闪烁并带实时计时器；有内容的行在其行下就地展开。 | 仅在设置了 `title` 时，作为说明文字（不折叠） | 始终打开 |
| `summary` | 一行 `Worked for 12s · 5 steps ⌄`（从 `status` 和 `took`/`age` 推导，除非设置了 `summary`），展开为一个没有轨道的紧凑列表。 | 摘要行；点击折叠 | 折叠 |
| `card` | 一张素卡片：一个头部（`title`，否则运行中显示 `Reasoning`、稳定后显示 `Thought for 4s`）在运行中带流逝时钟（`0:04`）微光闪烁，发丝线上的散文正文（子节点），一行来源徽片。 | 头部；点击折叠 | 打开 |

**状态。** 每一行和 trace 本身的 `status` 是 `pending`、`running`、
`done`、`error` 之一（其他任何值读作 `pending`）。图形是该行的 `icon` 按状态着色（`pending` 暗淡，`running` 用活动色，`done` 用次要色，`error` 红色）；没有图标时，则是一个旋转圆环（`running`）、绿色勾（`done`）
或空心点（`pending`）。`error` 行在圆圈中显示一个 ✕，标题为红色。与 [`tool`](#tool) 和 [`agent`](#agent) 相同的圆环、勾和微光。

**时间。** `running` 行显示一个从它的 `age` 继续计数的实时计时器（发送时已流逝的毫秒数；再次发送相同的 `age` 会让它继续计数）。稳定的行显示暗淡的 `took`（否则 `age`）；`pending` 行不显示。trace 自身的
`age`/`took` 驱动头部：`running`/`pending` 时为实时计时器，否则为冻结时间（`rail` 头部总是显示；`summary` 和 `card` 头部只在运行中显示，稳定的用文字表述）。

**内容。** `key`（否则 id）等于某行的 `id` 的子节点是该行展开后的内容：该行得到一个折叠箭头，它的行变成按钮，行打开时内容显示在其下。其余子节点是正文：`card` 的散文，在 `rail` 和 `summary` 中位于各行之下。

**来源。** 行上的 `sources` 在其下绘制徽片；trace 上的 `sources` 在页脚绘制一个 `Sources` 行（`card` 外观）。徽片显示 `site`（否则为 `href` 的主机名去掉 `www.`）在一个按站点取色的点之后，`title` 和 `href` 作为工具提示；点击会像任何 surface 链接一样打开 `href`。

**打开状态。** 仅指针操作，局部且即时，如同 card 的折叠：点击有内容的行（或 `summary`/`card` 头部）立即切换，选择按行 id 记忆（头部的不记忆），随后发出一个 `toggle` 事件。程序给出的、与上次绘制不同的 `open` 再次优先（行的 `open`，头部的用 trace 的 `open`）。⌘-点击不切换。surface 关闭或以 `listen: false` 打开时失效：它绘制，但从不切换也不发送任何东西（来源徽片仍打开它们的链接）。

**键盘。** 节点从不取得焦点；程序通过 `open`（在 trace 上和每一行上）驱动打开状态，并重新发送 trace。

```lua
local ui = tern.ui

ui.node("trace", {
	lines = {
		{ id = "think", icon = "clock", title = "Thought for 5s", status = "done", took = 5000 },
		{ id = "v", icon = "terminal", title = "Ran", target = "pnpm --version", status = "done", took = 420 },
		{ id = "diff", icon = "terminal", title = "Ran", target = "git diff --stat HEAD~1",
			status = "done", took = 180, open = true },
		{ id = "inst", icon = "terminal", title = "Failed", target = "pnpm install --frozen-lockfile",
			status = "error", took = 3100, detail = "ERR_PNPM_OUTDATED_LOCKFILE" },
		{ id = "src", icon = "globe", title = "Used 2 sources", status = "done", sources = {
			{ title = "pnpm install", href = "https://pnpm.io/cli/install", site = "pnpm.io" },
			{ title = "Frozen lockfile in CI", href = "https://github.com/pnpm/pnpm/issues/1890", site = "github.com" },
		} },
	},
}, {
	ui.node("code", { key = "diff", lang = "text",
		text = "package.json | 2 +-\n1 file changed, 1 insertion(+), 1 deletion(-)" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-trace.light.png" srcset="../figures/elements-work-trace.light.png 2x" alt="两条 rail 追踪。第一条已稳定：一行时钟 Thought for 5s、两行终端 Ran 带等宽命令和暗淡的时间，第二行在其 git diff 输出上就地展开，一行红色的安装失败带错误细节，一行地球图标 Used 2 sources 在两个来源徽片上。第二条是实时的：一行说明 Fixing the lockfile 带运行中的计时器、一行已完成的搜索、一行微光闪烁的运行中行带实时计时器和紫色圆环，以及两行带空心点的 pending">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-trace.dark.png" srcset="../figures/elements-work-trace.dark.png 2x" alt="两条 rail 追踪。第一条已稳定：一行时钟 Thought for 5s、两行终端 Ran 带等宽命令和暗淡的时间，第二行在其 git diff 输出上就地展开，一行红色的安装失败带错误细节，一行地球图标 Used 2 sources 在两个来源徽片上。第二条是实时的：一行说明 Fixing the lockfile 带运行中的计时器、一行已完成的搜索、一行微光闪烁的运行中行带实时计时器和紫色圆环，以及两行带空心点的 pending">
<figcaption>默认的 rail：有内容的行就地展开；运行中的行闪烁并计数。</figcaption>
</figure>

推理块是同一个节点加 `variant = "card"`：它的子节点是散文，`sources` 是其页脚的徽片。

```lua
ui.node("trace", {
	variant = "card",
	status = thinking and "running" or "done",
	age = thinking and elapsed or nil,
	took = not thinking and took or nil,
	sources = { { title = "pnpm install", href = "https://pnpm.io/cli/install", site = "pnpm.io" } },
}, {
	ui.node("text", { text = "The frozen install fails because the lockfile was not updated after the version bump." }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-trace-summary.light.png" srcset="../figures/elements-work-trace-summary.light.png 2x" alt="三条 summary 追踪：一行折叠的 Worked for 12s · 2 steps 带绿色勾；一行展开的 Failed after 12s · 5 steps，其下是紧凑列表，含一条红色的失败命令和两个来源徽片；一行运行中的 Working 带微光闪烁和实时计时器，其下是它的步骤">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-trace-summary.dark.png" srcset="../figures/elements-work-trace-summary.dark.png 2x" alt="三条 summary 追踪：一行折叠的 Worked for 12s · 2 steps 带绿色勾；一行展开的 Failed after 12s · 5 steps，其下是紧凑列表，含一条红色的失败命令和两个来源徽片；一行运行中的 Working 带微光闪烁和实时计时器，其下是它的步骤">
<figcaption><code>variant = "summary"</code> 从状态和时间推导它的行。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-trace-card.light.png" srcset="../figures/elements-work-trace-card.light.png 2x" alt="三张推理卡片：一张运行中的，Reasoning 头部微光闪烁并带 0:04 时钟，其下是发丝线上的斜体散文和一行两个来源徽片的 Sources 行；一张已稳定，头部为 Thought for 4s；一张折叠的，只显示头部">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-trace-card.dark.png" srcset="../figures/elements-work-trace-card.dark.png 2x" alt="三张推理卡片：一张运行中的，Reasoning 头部微光闪烁并带 0:04 时钟，其下是发丝线上的斜体散文和一行两个来源徽片的 Sources 行；一张已稳定，头部为 Thought for 4s；一张折叠的，只显示头部">
<figcaption><code>variant = "card"</code>：推理及其来源。</figcaption>
</figure>

**构建方式：** `tern.ui.node("trace", { … }, { …content })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"rail"` \| `"summary"` \| `"card"` | `"rail"` | 外观（上表）。 |
| `lines` | 行（见下）数组 | `[]` | 各步骤，按顺序。 |
| `status` | `"pending"` \| `"running"` \| `"done"` \| `"error"` | `"pending"` | 整条 trace 的状态：头部图形、微光、计时器模式、推导的摘要。 |
| `title` | text | 无 | 头部文字（`card`：默认 `Reasoning` / `Thought for <took>`；`rail`：一条说明文字，没有它就没有头部）。在这里不是工具提示。 |
| `summary` | text | 推导 | `summary` 头部的文字；推导：`Working`（running）、`Queued`（pending）、`Worked for 12s`（done）、`Failed after 12s`（error）。 |
| `icon` | string（图标名） | `card` 上为 `lightbulb`，否则无 | 非运行且非失败时的头部图形。 |
| `age` | number (ms) | 无 | 发送时已流逝的毫秒数；running 或 pending 时头部的实时计时器。 |
| `took` | number (ms) | 无 | 稳定后的总时长（否则 `age`）。 |
| `open` | boolean | `summary` 上为 `false`，否则 `true` | 头部折叠是否打开（`summary`、`card`）；变化时优先于用户的选择。 |
| `sources` | 来源（见下）数组 | `[]` | trace 页脚的 `Sources` 行。 |
| `key` | string | 节点 id | 同层兄弟间的身份。 |

行：

| 字段 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `id` | string | 其下标 | 身份：为其内容子节点、其打开状态和 `toggle` 事件的 `item` 提供键。 |
| `icon` | string（图标名） | 无 | 它的图形（`clock`、`terminal`、`globe`、`search` 等），按状态着色。 |
| `title` | text（spans） | 无 | 步骤的文字；`running` 时微光闪烁。 |
| `target` | text | 无 | 它作用于什么（命令、路径、查询）；超长省略，完整文本作为工具提示。 |
| `detail` | text | 无 | 行下的一行暗淡文字。 |
| `status` | `"pending"` \| `"running"` \| `"done"` \| `"error"` | `"pending"` | 类 `st-<status>`、图形、计时器。 |
| `age` | number (ms) | 无 | 发送时已流逝的毫秒数；`running` 时为实时计时器。 |
| `took` | number (ms) | 无 | 稳定后的它的时间（否则 `age`）。 |
| `open` | boolean | `false` | 是否显示其内容；变化时优先于用户的选择。没有内容时忽略。 |
| `sources` | 来源数组 | `[]` | 行下的徽片。 |

来源：`{ title?, href?, site? }`（`site` 默认为 `href` 的主机名去掉
`www.`）。

**子节点：** `key`（否则 id）是某行 `id` 的子节点放在该行之下；其余的按顺序构成正文（`.sf-trace-prose`，为空时隐藏）。

**事件：** 用户翻转一行（`item` = 它的 id）或头部（无 `item`）时发 `toggle { id, item?, open }`。来源徽片请求宿主打开其 `href`（无事件）。另外还有节点上的通用 `actions`。

**样式：**

```html
<div class="sf sf-trace rail st-running open" role="group" data-id="…">
	<div class="sf-trace-head" role="button" aria-expanded="true"><!-- summary, card, titled rail -->
		<span class="sf-trace-g"><!-- glyph --></span>
		<span class="sf-trace-title">Worked for 12s</span>
		<span class="sf-trace-n">· 5 steps</span>
		<span class="sf-trace-sp"></span>
		<span class="sf-trace-time" role="timer">0:04</span>
		<span class="sf-chev"></span>
	</div>
	<div class="sf-trace-fold"><div class="sf-trace-in">
		<div class="sf-trace-lines" role="list">
			<div class="sf-trace-line st-done has-body open [last]" role="listitem">
				<div class="sf-trace-row" role="button" aria-expanded="true">
					<span class="sf-trace-g"><!-- icon, i.sf-trace-spin, i.hollow; .tick --></span>
					<span class="sf-trace-t">
						<span class="sf-trace-title">Ran</span>
						<span class="sf-trace-target">git diff --stat HEAD~1</span>
					</span>
					<span class="sf-trace-time" role="timer">0.1s</span>
					<span class="sf-chev"></span>
				</div>
				<div class="sf-trace-detail">…</div>
				<div class="sf-trace-srcs">
					<button class="sf-trace-src" data-hue="2"><i class="dot"></i>pnpm.io</button>
				</div>
				<div class="sf-trace-body"><div class="sf-trace-in"><!-- the line's children --></div></div>
			</div>
		</div>
		<div class="sf-trace-prose"><!-- the body --></div>
		<div class="sf-trace-srcs"><span class="sf-trace-srcs-l">Sources</span><!-- chips --></div>
	</div></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-trace` |
| 某个变体 | `.sf-trace.rail`, `.summary`, `.card` |
| 某个状态 | `.sf-trace.st-running`, `.st-done`, `.st-error`, `.st-pending`（也在 `.sf-trace-line` 上） |
| 打开 | `.sf-trace.open`, `.sf-trace-line.open`, `.sf-trace-line.has-body` |
| 头部 | `.sf-trace-head` 配 `.sf-trace-g`, `.sf-trace-title`, `.sf-trace-n`, `.sf-trace-time`, `.sf-chev`（内部类，可能变化） |
| 某一行 | `.sf-trace-line`（`.last`）, `.sf-trace-row`, `.sf-trace-g`（`.tick`, `.sf-trace-spin`, `.hollow`）, `.sf-trace-title`, `.sf-trace-target`, `.sf-trace-time`, `.sf-trace-detail`（内部类，可能变化） |
| 轨道 | `.sf-trace-line::before`（内部类，可能变化） |
| 内容、正文 | `.sf-trace-body`, `.sf-trace-prose`（内部类，可能变化） |
| 来源 | `.sf-trace-srcs`, `.sf-trace-srcs-l`, `.sf-trace-src[data-hue]`（0–5）, `.sf-trace-src .dot`（内部类，可能变化） |

圆环、微光和折叠有动画，并在减少动态效果的设置下及静止视图中（`.sf-still`）停止；计时器仍然走动。

## `stacktrace`

一个错误和抛出它的堆栈，从数据绘制。发送错误的类型和消息，帧从最内层开始；Tern 高亮你的代码中的帧，折叠它们之间的库帧，双击时在帧的行处打开文件。凡是一次运行、测试或代理的工具调用以异常失败的地方都可以用：测试运行器的失败、崩溃报告、服务器日志条目。纯文本日志请用 `ansi` 或 `code`。

**变体。** `variant` 选择外观：

- **`frames`**（默认）：一张错误卡片。头部显示错误图标、错误色的类型和下方完整换行的消息。每个应用帧是两行：等宽的函数名，然后一行暗淡的目录和加重的 `file:line`。每一段库帧（`app = false`）折叠成一行安静的"▸ N library frames"；点击就地展开（局部视图状态，从不发送）。选中的库帧展开它所在的段。
- **`split`**：错误在一行上，位于帧列表（函数在左，`file:line` 在右）旁、所选帧的代码摘录旁，代码用 Tern 的高亮器着色（与 `code` 相同），错误行着色并带错误色边条。窄屏时代码移到列表之下。没有 `code` 的帧显示"No source for this frame"。
- **`mono`**：一个紧凑的井，`at fn (file:line:col)` 行排在错误色的 `Type: message` 行之下，选中的帧以错误色边条点亮，库帧暗淡，页脚有一个复制按钮。

| 变体 | 看起来像 | 适用场景 |
| --- | --- | --- |
| `frames` | 一张错误卡片：图标、类型、消息；应用帧为函数名叠在 `dir/file:line` 之上；库帧段折叠 | 转录或结果视图中的失败 |
| `split` | 错误行在帧列表上，旁边是所选帧的高亮代码，错误行带标记 | 有源代码时的类调试器视图 |
| `mono` | 一口 `at fn (file:line:col)` 行的等宽井，选中帧点亮，页脚有复制 | 用户会粘贴到别处的紧凑日志条目 |

**选中。** 点击一帧会立即选中它（在 `split` 中还显示它的代码）并发送 `select`；双击发送 `activate` 并在帧的行列处打开文件，就像链接的 `path` span 那样（`src/a.ts#L42C13`；宿主把相对路径解析到面板目录之下）。在你设置 `selected` 之前，第一个应用帧被选中。`selected` 变化时优先于本地的选择。

**复制。** 复制按钮或节点上的 `copy` 动作把整条追踪以文本放入剪贴板：

```text
TypeError: Cannot read properties of undefined (reading 'id')
    at resolveUser (src/auth/session.ts:42:13)
    at Layer.handle (node_modules/express/lib/router/layer.js:95:5)
```

```lua
tern.ui.node("stacktrace", {
	key = "crash",
	variant = "split",
	lang = "typescript",
	error = { type = "TypeError", message = "Cannot read properties of undefined (reading 'id')" },
	frames = {
		{ fn = "resolveUser", file = "src/auth/session.ts", line = 42, col = 13,
			code = { start = 40, lines = {
				"  const s = await load(token);",
				"  if (!s) return null;",
				"  return users.get(s.user.id);",
				"}",
			} } },
		{ fn = "Layer.handle", file = "node_modules/express/lib/router/layer.js", line = 95, col = 5, app = false },
		{ fn = "main", file = "src/index.ts", line = 8, col = 3 },
	},
	selected = state.frame,
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace.light.png" srcset="../figures/elements-work-stacktrace.light.png 2x" alt="一张错误卡片：红色的 TypeError 头部及其消息，两个应用帧以函数名叠在暗淡目录和加重的 file:line 之上，它们之间夹着一行折叠的"2 library frames"">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace.dark.png" srcset="../figures/elements-work-stacktrace.dark.png 2x" alt="一张错误卡片：红色的 TypeError 头部及其消息，两个应用帧以函数名叠在暗淡目录和加重的 file:line 之上，它们之间夹着一行折叠的"2 library frames"">
<figcaption><code>frames</code>：应用帧高亮，库帧折叠。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-open.light.png" srcset="../figures/elements-work-stacktrace-open.light.png 2x" alt="错误卡片，其库帧已展开，选中的库帧带底色">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-open.dark.png" srcset="../figures/elements-work-stacktrace-open.dark.png 2x" alt="错误卡片，其库帧已展开，选中的库帧带底色">
<figcaption>选中的库帧展开它所在的段。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-long.light.png" srcset="../figures/elements-work-stacktrace-long.light.png 2x" alt="sans 区域中的错误卡片，其很长的数据库错误消息换行为三行">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-long.dark.png" srcset="../figures/elements-work-stacktrace-long.dark.png 2x" alt="sans 区域中的错误卡片，其很长的数据库错误消息换行为三行">
<figcaption>长消息完整换行。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-split.light.png" srcset="../figures/elements-work-stacktrace-split.light.png 2x" alt="一个帧列表，选中 resolveUser，旁边是高亮的 TypeScript 第 39 到 43 行，第 42 行带红色底色和红色边条">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-split.dark.png" srcset="../figures/elements-work-stacktrace-split.dark.png 2x" alt="一个帧列表，选中 resolveUser，旁边是高亮的 TypeScript 第 39 到 43 行，第 42 行带红色底色和红色边条">
<figcaption><code>split</code>：帧列表旁是所选帧处的代码。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-split-narrow.light.png" srcset="../figures/elements-work-stacktrace-split-narrow.light.png 2x" alt="窄屏的 split 视图：帧列表叠在第二个帧的代码摘录之上">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-split-narrow.dark.png" srcset="../figures/elements-work-stacktrace-split-narrow.dark.png 2x" alt="窄屏的 split 视图：帧列表叠在第二个帧的代码摘录之上">
<figcaption>窄屏时代码移到列表之下。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-mono.light.png" srcset="../figures/elements-work-stacktrace-mono.light.png 2x" alt="一口紧凑的等宽井：红色的 TypeError 行，at-行中第一个应用帧点亮、库帧暗淡，页脚有复制按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-mono.dark.png" srcset="../figures/elements-work-stacktrace-mono.dark.png 2x" alt="一口紧凑的等宽井：红色的 TypeError 行，at-行中第一个应用帧点亮、库帧暗淡，页脚有复制按钮">
<figcaption><code>mono</code>：紧凑的行和复制。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-mono-long.light.png" srcset="../figures/elements-work-stacktrace-mono-long.light.png 2x" alt="窄屏的 mono 追踪，其很长的错误消息换行">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-stacktrace-mono-long.dark.png" srcset="../figures/elements-work-stacktrace-mono-long.dark.png 2x" alt="窄屏的 mono 追踪，其很长的错误消息换行">
<figcaption><code>mono</code> 中的长消息。</figcaption>
</figure>

**构建方式：** `tern.ui.node("stacktrace", { error = …, frames = … })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `error` | `{ type?, message? }` | 无 | 错误。头部显示类型和消息（`mono`：`Type: message`）。 |
| `frames` | 帧数组 | `[]` | 堆栈，最内层在前。 |
| `frames[].fn` | string | `""` | 函数名（为空时 `<anonymous>`）。 |
| `frames[].file` | string | `""` | 文件路径，按程序所知；相对路径在面板目录下打开。 |
| `frames[].line` | integer | 无 | 行，从 1 起。 |
| `frames[].col` | integer | 无 | 列，从 1 起（`mono`、`split` 的代码头部和打开的链接显示它）。 |
| `frames[].app` | boolean | `true` | 你的代码（`true`）还是库的（`false`：在 `frames` 中折叠，其他变体中暗淡）。 |
| `frames[].code` | `{ start?, lines, line? }` | 无 | `split` 的源码摘录：起始行号（默认 1）、它的行，以及要标记的行（默认该帧的 `line`）。 |
| `selected` | integer | 第一个应用帧 | 选中帧的下标。变化时优先于用户上次的选择。 |
| `lang` | string | 按第一个摘录的文件名 | 摘录高亮的语言（`typescript`、`rust` 等）。 |
| `variant` | `"frames"` \| `"split"` \| `"mono"` | `"frames"` | 外观。 |

**子节点：** 无（忽略）。

**事件：** 点击帧 `item`（它的下标）时发 `select { id, item }`（它立即显示为选中）；双击发 `activate { id, item }`，Tern 同时在其行处打开它的文件。库帧折叠和复制是局部的，不发送任何东西。在以 `listen: false` 打开（或已关闭）的 surface 上，点击既不选中也不发送；折叠、复制和打开文件仍然有效。另外还有节点上的通用 `actions`。

**键盘：** 追踪从不取得焦点。通过设置 `selected`（↑↓ 在帧间移动）从你的按键驱动选择，并在 Enter 上自己打开一帧（发送宿主的 open，或复用你为 `activate` 做的事）。

**样式：**

```html
<div class="sf sf-stacktrace" data-id="…" data-variant="frames">
	<div class="sf-st-head" data-variant="frames">
		<span class="sf-st-ic" aria-hidden="true"><svg class="ico">…</svg></span>
		<div class="sf-st-title">
			<span class="sf-st-type">TypeError</span>
			<span class="sf-st-msg">Cannot read properties of undefined</span>
		</div>
		<button class="sf-st-copy sf-button" data-variant="quiet" data-size="sm" data-act="copy" aria-label="Copy trace"></button>
	</div>
	<div class="sf-st-body">
		<!-- frames -->
		<div class="sf-st-frames" role="listbox">
			<div class="sf-st-frame [sel]" data-frame="0" role="option" aria-selected="true">
				<span class="sf-st-fn">resolveUser</span>
				<span class="sf-st-loc"><span class="dir">src/auth/</span><span class="name">session.ts</span><span class="pos">:42</span></span>
			</div>
			<div class="sf-st-fold [open]">
				<div class="sf-st-fold-head" role="button" data-fold="1" aria-expanded="false">
					<span class="sf-chev"></span><span class="sf-st-fold-label">2 library frames</span>
				</div>
				<div class="sf-st-fold-body"><div class="sf-st-frame lib" data-frame="1">…</div></div>
			</div>
		</div>
		<!-- split -->
		<div class="sf-st-split">
			<div class="sf-st-list" role="listbox">
				<div class="sf-st-frame [lib] [sel]" data-frame="0"><span class="sf-st-fn"></span><span class="sf-st-at">session.ts:42</span></div>
			</div>
			<div class="sf-st-code">
				<div class="sf-st-nocode [sf-hidden]">No source for this frame</div>
				<div class="sf-st-pane [sf-hidden]" data-pane="0">
					<div class="sf-st-path"><span class="sf-st-loc">…</span></div>
					<div class="sf-st-lines">
						<div class="sf-st-ln [err]"><span class="sf-st-gut">42</span><span class="sf-st-lt"><span class="tk-keyword">return</span> …</span></div>
					</div>
				</div>
			</div>
		</div>
		<!-- mono -->
		<div class="sf-st-frame mono [lib] [sel]" data-frame="0">at resolveUser (src/auth/session.ts:42:13)</div>
	</div>
	<div class="sf-st-foot"><!-- mono: the Copy button --></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-stacktrace`, `[data-variant='frames' \| 'split' \| 'mono']` |
| 头部 | `.sf-st-head`, `.sf-st-ic`, `.sf-st-title`, `.sf-st-type`, `.sf-st-msg`, `.sf-st-copy`（内部类，可能变化） |
| 某一帧 | `.sf-st-frame[data-frame='<index>']` 配 `.sel`, `.lib`, `.mono`；`.sf-st-fn`, `.sf-st-loc`（`.dir`, `.name`, `.pos`）, `.sf-st-at`（内部类，可能变化） |
| 库帧折叠 | `.sf-st-frames`, `.sf-st-fold`（`.open`）, `.sf-st-fold-head`, `.sf-st-fold-label`, `.sf-st-fold-body`（内部类，可能变化） |
| Split | `.sf-st-split`, `.sf-st-list`, `.sf-st-code`, `.sf-st-nocode`, `.sf-st-pane`, `.sf-st-path`, `.sf-st-lines`, `.sf-st-ln`（`.err`）, `.sf-st-gut`, `.sf-st-lt` 配高亮器的 `.tk-*`（内部类，可能变化） |
| 页脚 | `.sf-st-foot`（内部类，可能变化） |

变量：节点上的 `--st-row` 是一行 `mono` 和一行库折叠行的高度（24px）。折叠和
`split` 的代码面板有入场动画：在减少动态效果设置下为就地的淡入。

## `checklist`

分阶段的待办列表，从数据绘制，有三种呈现方式之一。omp 用它作为它的待办工具（`full`）、composer 上方的药丸（`hud`）和回合结束的通知（`reminder`）。在插件里它适合发布清单、迁移计划、任何分阶段的进度。

**条目。** 每个条目有一个 `status`：`pending`（空心圆环）、`active`（圆环中脉动的点，文字加重）、`done`（勾，文字加删除线）、`dropped`（一条横线，加删除线，暗淡）或 `blocked`（警告三角；它的 note 用警告色）。未知状态画成 `pending`。阶段的进度计入 `done` 和 `dropped` 条目。

**`full`**（默认）。每个阶段是一行，带进度圆环、它的标题和 `done/total`，然后是它的条目。单个没有标题的阶段不画它自己的行。完成的阶段折叠为它的一行；阶段上的 `collapsed` 覆盖这一点。点击（或 Enter/Space）阶段行会在本地折叠或展开它，按阶段 id 记忆，只要节点还活着。没有 `id` 的阶段共享同一个折叠状态。

**`hud`。** 右缘的一个药丸按钮：总进度圆环、第一个 `active` 条目的文字（否则第一个 `pending`；否则"All done"或"Todos"）以及 `done/total`。点击会打开或关闭一个位于药丸上方的弹出层（`.sf-ck-pop`），其中容纳 `full` 列表，并发送 `activate { id, item = "hud" }`。

**`reminder`。** 一个头部按钮：警告图标、"`N todos still open`"（open 指 `pending`、`active` 或 `blocked`）、`note` 和一个折叠箭头。点击只展开未完成的条目。

自上次绘制以来变为 `done` 的条目得到一次性的 `.fresh`：勾缩放进入并画出删除线，之后的重绘不再出现。在同一节点上把更新作为新的 `phases` 发送即可保持这一点。

**构建方式：** `tern.ui.node("checklist", { mode = …, phases = { … } })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `phases` | 阶段数组 | `[]` | 列表。 |
| `phases[].id` | string | `""` | 阶段 id；为本地折叠提供键。 |
| `phases[].title` | text | 无 | 阶段标题。 |
| `phases[].items` | 条目数组 | `[]` | 条目（没有 `id` 的条目被跳过）。 |
| `phases[].collapsed` | boolean | 完成时折叠 | 初始折叠状态。 |
| `items[].id` | string | 必需 | 条目 id；为 `.fresh` 动画提供键。 |
| `items[].text` | text | `""` | 条目文字。 |
| `items[].status` | `"pending"` \| `"active"` \| `"done"` \| `"dropped"` \| `"blocked"` | `"pending"` | 条目状态。 |
| `items[].note` | text | 无 | 条目下方的一行。 |
| `mode` | `"full"` \| `"hud"` \| `"reminder"` | `"full"` | 呈现方式；同时也是节点上的一个类。 |
| `note` | text | 无 | 仅 `reminder`：计数后的文字（"reminder 1/3"）。 |

**子节点：** 无（忽略）。

**事件：** 点击 `hud` 药丸时发 `activate { id, item = "hud" }`。阶段折叠和提醒展开是局部的，不发送任何东西。

**样式：**

```html
<!-- full -->
<div class="sf sf-checklist full" data-id="…" role="group" aria-label="Todos, 3 of 7 done">
	<div class="sf-ck-phase [done] [folded]">
		<div class="sf-ck-ph" role="button" tabindex="0" aria-expanded="true">
			<svg class="sf-ring [full]"><circle class="tr"/><circle class="fl"/></svg>
			<span class="t">Ship</span><span class="n">2/3</span>
		</div>
		<div class="sf-ck-items">
			<div class="sf-ck-item st-done [fresh]">
				<span class="sf-ck-g"><!-- check / dash / warn / <i class="dot"> --></span>
				<span class="sf-ck-t">Tag the release</span>
				<div class="sf-ck-note">waiting on CI</div>
			</div>
		</div>
	</div>
</div>
<!-- hud -->
<div class="sf sf-checklist hud [open]">
	<button class="sf-ck-pill" aria-expanded="false"><svg class="sf-ring">…</svg><span class="t">Tag the release</span><span class="n">3/7</span></button>
	<div class="sf-ck-pop [sf-hidden]"><!-- the full list --></div>
</div>
<!-- reminder -->
<div class="sf sf-checklist reminder [open]">
	<div class="sf-ck-rh" role="button" tabindex="0"><span class="ic"><!-- warn --></span><span class="t">4 todos still open</span><span class="n">reminder 1/3</span><span class="sf-chev"></span></div>
	<div class="sf-ck-items"><!-- open items --></div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-checklist` |
| 呈现方式 | `.sf-checklist.full`, `.hud`, `.reminder`；`.open`（弹出层或提醒打开） |
| 阶段 | `.sf-ck-phase`（`.done`, `.folded`）, `.sf-ck-ph` 配 `.t`, `.n`（内部类，可能变化） |
| 进度圆环 | `.sf-ring`（完成时 `.full`）, `.sf-ring .tr`, `.sf-ring .fl`（内部类，可能变化） |
| 条目 | `.sf-ck-items`, `.sf-ck-item.st-<status>`, `.sf-ck-item.fresh`（内部类，可能变化） |
| 条目部件 | `.sf-ck-g`（active 时 `.dot`）, `.sf-ck-t`, `.sf-ck-note`（内部类，可能变化） |
| HUD | `.sf-ck-pill` 配 `.t`, `.n`；`.sf-ck-pop`（内部类，可能变化） |
| 提醒 | `.sf-ck-rh` 配 `.ic`, `.t`, `.n`, `.sf-chev`（内部类，可能变化） |

圆环的填充是内联设置的 `stroke-dasharray`。在减少动态效果设置下，弹出、删除线和弹出层都是短促的就地淡入，圆环立即填充，active 点停止脉动。

```lua
local ui = tern.ui

local phases = {
	{ id = "build", title = "Build", items = {
		{ id = "b1", text = "Compile", status = "done" },
		{ id = "b2", text = "Test", status = "done" },
	} },
	{ id = "ship", title = "Ship", items = {
		{ id = "s1", text = "Write the changelog", status = "done" },
		{ id = "s2", text = "Tag the release", status = "active" },
		{ id = "s3", text = "Publish", status = "blocked", note = "waiting on approval" },
		{ id = "s4", text = "Announce", status = "pending" },
		{ id = "s5", text = "Update the old docs", status = "dropped" },
	} },
}

ui.node("col", { gap = "md" }, {
	ui.node("checklist", { mode = "full", phases = phases }),
	ui.node("checklist", { mode = "hud", phases = phases }),
	ui.node("checklist", { mode = "reminder", note = "reminder 1/3", phases = phases }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-checklist.light.png" srcset="../figures/elements-work-checklist.light.png 2x" alt="同一份待办列表的三种画法：full 列表，带一个折叠的、已完成的 Build 阶段和一个打开的 Ship 阶段，显示 done、active、blocked、pending 和 dropped 条目；一个 HUD 药丸，读作 Tag the release 4/7；以及一行提醒，读作 3 todos still open, reminder 1/3">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-checklist.dark.png" srcset="../figures/elements-work-checklist.dark.png 2x" alt="同一份待办列表的三种画法：full 列表，带一个折叠的、已完成的 Build 阶段和一个打开的 Ship 阶段，显示 done、active、blocked、pending 和 dropped 条目；一个 HUD 药丸，读作 Tag the release 4/7；以及一行提醒，读作 3 todos still open, reminder 1/3">
<figcaption>同一批阶段的 <code>full</code>、<code>hud</code> 和 <code>reminder</code>。Build 已完成，所以折叠为它的一行。</figcaption>
</figure>

## `message`

对话中的一条消息。节点画出一条聊天消息的框架（谁写的、何时、头像、别人留下的表情回应、一行悬停操作和一个状态行），它的子节点是正文：一个 `md` 散文、一个 `code` 块、图片、一张 `tool` 卡片，什么都行。一个类型覆盖聊天的三种样貌，由 `variant` 选择：

- **`auto`**（默认）是代理聊天，如 omp 的 Reader 所画：本地用户的消息（`side = "end"`）位于右侧的主题色气泡中；其他人的消息读作横跨整个版心的普通散文，其下是一个小头像、名字和时间。
- **`bubble`** 是即时通讯软件：两侧都是气泡，起始侧的气泡带旁边的头像，气泡下有回应徽片，本地用户的气泡下有状态。
- **`flat`** 是团队线程（Slack、Linear 评论）：每一行都从左侧开始，带 32px 头像、名字和时间，文字在其下；行在指针下着色，其操作浮在该行右上角。

一边是代理时用 `auto`，人们互相交谈时用 `flat`，手机式的即时通讯用 `bubble`。把消息放进一个没有间隙的 `col`：每条消息与上一条保持自己的距离（12px，`continued` 时 2px）。

| 变体 | 外观 | 适用场景 |
| --- | --- | --- |
| `auto` | 结束侧：右侧一个主题色气泡（浅色 13%，深色 24%），至多占宽度的 78% 或 560px，圆角 18 且带一个 6px 的尾巴角。起始侧：整个宽度上的普通正文，其下是 20px 头像、名字（字重 550）和用等宽表格数字的 `--t3` 时间 | 代理聊天：用户提问，代理以散文、代码和工具卡片作答 |
| `bubble` | 两侧都是气泡：结束侧在右侧带主题色，起始侧是柔和的灰色（`--t1` 的 6.5%/8.5%），旁带 28px 头像且名字在其上；回应在气泡之下；同作者连续的气泡在自己的侧收紧圆角 | 即时通讯软件、客服聊天、任何手机式的界面 |
| `flat` | 从左侧起排的行：32px 头像、名字和时间，正文在其下；行在指针下着色（`--sf-shade`）；连续的行在悬停时在行首空槽中显示它们的时间；操作浮在该行右上角一个小的 `--pop-filter` 玻璃工具栏中 | 团队线程、评论、评审讨论 |

**侧。** `side = "end"` 标记本地用户的消息。在 `auto` 和 `bubble` 中它们占据右侧和主题色气泡，不显示头部（用户知道那是谁）并把 `time` 放在页脚（除非 `status` 取而代之）。在 `flat` 中侧没有影响：每一行都从左侧读取。

**连续。** `continued = true` 表示该消息与上一条同作者：它去掉头部和头像（列保留，所以连续的行对齐），距上一条 2px，且在 `bubble` 中收紧它自己那一侧气泡的圆角。在 `flat` 中，连续的行在悬停时在头像空槽中显示它的 `time`。

**头像。** `avatar` 指定节点子节点之一（一个 [        ](/notes/tern/elements/data/#avatar)
节点，或一个 `icon` 或 `image`）；它画在头像槽里，尺寸由变体决定（`auto` 中 20px，`bubble` 中 28px，`flat` 中 32px），并且不属于正文。`auto` 中头像槽位于名字旁；`bubble` 和 `flat` 中它位于左列之首。`auto` 和 `bubble` 中结束侧的消息隐藏它。

**回应。** `reactions` 在正文下列出徽片：`text`（一个 emoji 或字符，也是该回应的身份）、`count`（多少人回应，包括本地用户）和 `on`（本地用户是其中之一）。点击立即翻转该徽片，把用户计入或移出，并发送 `change { value = text, on }`；翻转按节点的 `key` 和徽片的文字记忆，所以在新 id 下重建也能存续，直到你的下一帧改变该回应的 `on`——那时它再次优先。把事件镜像回 `on` 和 `count`。

**操作。** `actions` 是这个类型自己的页脚图标按钮列表（`flat` 中是浮在该行右上角的小工具栏），而不是通用的 `{ click, menu }` 对象。它们在指针悬停于消息上时显示，或在 `reveal = "always"` 时一直显示（代理聊天中最新的答案）。点击以 click 动作的方式运行该 act（见 [Elements](/notes/tern/elements/)）：`copy` 复制消息的文字（子节点的：`md` 用其 Markdown 源码）并显示 Copied，内建动作（`open`、`toggle`、`zoom`、`select`、`activate`）与在别处一样，其他任何 act 发送 `action { act }`。没有 `icon` 时 act 画它惯用的图标（`copy`、`retry`/`regenerate`/`refresh` ↻、`edit`、`share`、`rewind`，其他任何为 more ⋯）；没有 `title` 时工具提示是首字母大写的 act。

**状态。** `status` 是消息下方一行安静等宽表格数字（"Read 14:03"、
"Delivered"、"Edited"）。`pending = true` 让它微光闪烁，并在结束侧调暗气泡：这条消息还在发送中。

```lua
local ui = tern.ui

local function message(m, prev)
	local same = prev and prev.author == m.author
	local kids = {}
	if not same and m.author ~= me then
		kids[#kids + 1] = ui.node("avatar", { id = m.id .. ".av", text = m.author, size = "sm" })
	end
	kids[#kids + 1] = ui.node("md", { text = m.text })
	return ui.node("message", {
		key = m.id,
		side = m.author == me and "end" or "start",
		author = m.author,
		time = m.time,
		continued = same,
		avatar = (not same and m.author ~= me) and (m.id .. ".av") or nil,
		reactions = m.reactions, -- { { text = "♥", count = 2, on = true } }
		actions = m.author == "omp" and {
			{ act = "copy" },
			{ act = "retry", title = "Regenerate" },
		} or nil,
		reveal = m.last and "always" or nil,
		status = m.author == me and m.read and ("Read " .. m.read) or nil,
		pending = m.sending,
	}, kids)
end

-- in the block's event handler
if ev.ev == "change" and ev.id:match("^msg") then
	toggle_reaction(ev.id, ev.value, ev.on)
elseif ev.ev == "action" and ev.act == "retry" then
	regenerate(ev.id)
end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-message.light.png" srcset="../figures/elements-work-message.light.png 2x" alt="一个代理聊天：用户的问题在右侧主题色气泡中；omp 的回答是普通散文，其下是它的小标志、名字和时间；一个同作者的回答带 shell 代码块和一排复制、重新生成和更多按钮；然后是用户的回复，在带微光闪烁 Sending… 的气泡中">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-message.dark.png" srcset="../figures/elements-work-message.dark.png 2x" alt="一个代理聊天：用户的问题在右侧主题色气泡中；omp 的回答是普通散文，其下是它的小标志、名字和时间；一个同作者的回答带 shell 代码块和一排复制、重新生成和更多按钮；然后是用户的回复，在带微光闪烁 Sending… 的气泡中">
<figcaption><code>auto</code>：用户在右侧的气泡中，代理是普通散文并带它的操作。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-message-bubble.light.png" srcset="../figures/elements-work-message-bubble.light.png 2x" alt="一个即时通讯软件：Sarah 的头像旁是两个灰色气泡，第一个下有心形徽片带 2，第二个下有竖大拇指和派对徽片，派对徽片高亮为用户自己的；然后是右侧的两个主题色气泡，第二个的圆角收紧为连续气泡，其下有 Read 14:03">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-message-bubble.dark.png" srcset="../figures/elements-work-message-bubble.dark.png 2x" alt="一个即时通讯软件：Sarah 的头像旁是两个灰色气泡，第一个下有心形徽片带 2，第二个下有竖大拇指和派对徽片，派对徽片高亮为用户自己的；然后是右侧的两个主题色气泡，第二个的圆角收紧为连续气泡，其下有 Read 14:03">
<figcaption><code>bubble</code>：两侧都是气泡、回应和已读状态。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-message-flat.light.png" srcset="../figures/elements-work-message-flat.light.png 2x" alt="一个团队线程：Sarah Moss 的头像、名字和时间叠在两行文字之上；然后是 omp 的标志、名字和时间，其下一行 Markdown 和一个代码块，其下两个回应徽片，以及该行右上角浮动的工具栏，含添加回应、回复、复制和更多">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-message-flat.dark.png" srcset="../figures/elements-work-message-flat.dark.png 2x" alt="一个团队线程：Sarah Moss 的头像、名字和时间叠在两行文字之上；然后是 omp 的标志、名字和时间，其下一行 Markdown 和一个代码块，其下两个回应徽片，以及该行右上角浮动的工具栏，含添加回应、回复、复制和更多">
<figcaption><code>flat</code>：行按作者分组，操作浮动在该行之上。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-message-mono.light.png" srcset="../figures/elements-work-message-mono.light.png 2x" alt="终端等宽字体下的代理聊天：右侧气泡中的一个问题，然后是 omp 的回答，带一个项目符号列表以及复制和重新生成按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-message-mono.dark.png" srcset="../figures/elements-work-message-mono.dark.png 2x" alt="终端等宽字体下的代理聊天：右侧气泡中的一个问题，然后是 omp 的回答，带一个项目符号列表以及复制和重新生成按钮">
<figcaption>在等宽区域中，消息保持它们的形状，但使用终端的字体。</figcaption>
</figure>

**构建方式：** `tern.ui.node("message", { … }, { avatar, …body })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"auto"` \| `"bubble"` \| `"flat"` | `"auto"` | 外观（上表）。未知值读作 `auto`。 |
| `side` | `"start"` \| `"end"` | `"start"` | `end` 是本地用户：`auto` 和 `bubble` 中的右侧和主题色气泡。 |
| `author` | string | 无 | 头部中的名字。 |
| `time` | string | 无 | 头部中的时间（`"14:02"`、`"Yesterday"`）；结束侧的 `auto`/`bubble` 消息上，没有 `status` 时显示在页脚；连续的 `flat` 行上悬停时显示在空槽中。 |
| `avatar` | string | 无 | 画在头像槽中的子节点 id（一个 `avatar` 节点，或一个 `icon` 或 `image`）。id 缺失时不画头像，子节点留在正文中。 |
| `continued` | boolean | `false` | 与上一条同作者：没有头部、没有头像，距它 2px。 |
| `reactions` | `{ text, count?, on? }` 数组 | `[]` | 回应徽片：`text` 是一个 emoji 或字符（其身份；没有它的条目被跳过），`count`（整数 ≥ 0，默认 0；为 0 时隐藏）是包括本地用户在内回应了多少人，`on`（boolean，默认 `false`）是本地用户回应了。 |
| `actions` | `{ act, icon?, title? }` 数组 | `[]` | 悬停时显示的图标按钮：`act` 是点击运行的动作（没有它的条目被跳过），`icon` 是任何 Tern 图标名（否则用 act 自己的，见 Actions），`title` 是工具提示和可访问名称（否则为首字母大写的 act）。 |
| `reveal` | `"hover"` \| `"always"` | `"hover"` | 操作何时显示；`always` 让它们一直保持（最新的答案）。 |
| `status` | string | 无 | 消息下方的一行安静文字（"Read 14:03"、"Delivered"）。 |
| `pending` | boolean | `false` | 还在发送中：状态微光闪烁，结束侧气泡调暗。 |
| `key` | string | 节点 id | 同层兄弟间的身份；回应翻转按此 key 在同一父节点下记忆。 |

**子节点：** `avatar` 子节点进入头像槽；其余每个子节点都是正文，按顺序以 8px 间距绘制（任意类型：`md`、`code`、`image`、`tool`、`attachment` 的 `row`）。没有正文子节点的消息只画它的头部和徽片。

**事件：** 用户翻转回应徽片时发 `change { id, value, on }`（`value` 是徽片的文字）；用户点击非内建 act 的操作时发 `action { id, act, value?, mods? }`（act 为 `name=value` 时像处处一样单独发送 `value`）。`copy` 不发送任何东西：Tern 复制消息的文字。被关闭或以 `listen: false` 打开的 surface 会画出徽片和按钮，但既不翻转也不发送。

**键盘：** 无；消息从不取得焦点，它的按钮把按键留给程序。通过属性驱动键盘行为：把你打算在某个按键上翻转的回应放进 `reactions`（`on`、`count`），用 `reveal = "always"` 显示光标所在消息的操作。

**样式：**

```html
<div class="sf sf-message [continued] [has-av] [reveal] [pending]" data-id="…"
	data-variant="auto" data-side="start" role="article">
	<div class="sf-msg-av">
		<div class="sf-msg-pic"><!-- the avatar child --></div>
		<span class="sf-msg-stamp" aria-hidden="true">14:02</span>
	</div>
	<div class="sf-msg-head">
		<span class="sf-msg-author">omp</span>
		<span class="sf-msg-time">14:02</span>
	</div>
	<div class="sf-msg-body"><!-- the other children --></div>
	<div class="sf-msg-reacts" role="group" aria-label="Reactions">
		<button class="sf-msg-react on" aria-pressed="true" aria-label="🎉 3" data-i="0">
			<span class="sf-msg-emoji">🎉</span><span class="sf-msg-count">3</span>
		</button>
	</div>
	<div class="sf-msg-foot">
		<div class="sf-msg-acts" role="toolbar" aria-label="Message actions">
			<button class="sf-msg-act" data-act="copy" title="Copy" aria-label="Copy"><svg class="ico">…</svg></button>
		</div>
		<span class="sf-msg-status [sf-fx-shimmer]">Read 14:03</span>
	</div>
</div>
```

没有内容可显示的部件带 `.sf-hidden`。

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-message`, `[data-variant='auto' \| 'bubble' \| 'flat']`, `[data-side='start' \| 'end']` |
| 状态 | `.sf-message.continued`, `.has-av`（画出了一个头像子节点）, `.reveal`（操作一直显示）, `.pending` |
| 头像列、槽、空槽时间 | `.sf-msg-av`, `.sf-msg-pic`, `.sf-msg-stamp`（内部类，可能变化） |
| 头部、名字、时间 | `.sf-msg-head`, `.sf-msg-author`, `.sf-msg-time`（内部类，可能变化） |
| 正文（`auto`/`bubble` 中的气泡） | `.sf-msg-body`（内部类，可能变化） |
| 回应徽片 | `.sf-msg-reacts`, `.sf-msg-react`（`.on`）, `.sf-msg-emoji`, `.sf-msg-count`（内部类，可能变化） |
| 页脚、操作、状态 | `.sf-msg-foot`, `.sf-msg-acts`, `.sf-msg-act[data-act]`, `.sf-msg-status`（内部类，可能变化） |

节点上的变量：`--msg-bubble`（结束侧气泡的填充）、`--msg-other`（`bubble` 中起始侧气泡的填充）、`--msg-av`（头像列的宽度和头像的尺寸）。消息以一段短促的升起和淡入到达；它、悬停淡入和 pending 微光在减少动态效果设置下及静止视图中（`.sf-still`）停止。

## `suggestions`

用户接下来可以问的东西，每次点击发送一条：在代理的回答之下、空的聊天里、错误之后。节点画出这些条目并告知点击了哪一个；程序把文字放进 composer 或发送出去。

**变体。** `variant` 选择外观：

- `chips`（默认）：可换行的药丸，每个以一个星光开头（或条目的 `icon`）。适合少量短提示。条目的 `detail` 是它的工具提示。
- `rows`：由 `›`（或条目的 `icon`）开头的整行行，文字之后是暗淡的 `detail`，右端是数字键帽 1–9（或条目自己的 `keys`）。适合程序还想绑定到按键的提示。
- `cards`：小卡片的两列网格，文字之上是暗淡的 `detail`（选它的理由）。条目的 `icon` 显示在其左上。

条目错落到达并在指针下微微上浮（减少动态效果设置下两者皆无）。长文字以省略号结尾：chips 和 rows 中在一行上，cards 中在两行之后。

```lua
local ui = tern.ui

ui.node("suggestions", {
	id = "next",
	variant = "rows",
	items = {
		{ id = "explain", text = "Explain this error" },
		{ id = "test", text = "Write a test for resolveUser" },
		{ id = "lint", text = "Fix the 3 lint warnings", detail = "src/user.ts" },
	},
})

-- in the block's event handler
if ev.ev == "activate" and ev.id == "next" then
	send(prompts[ev.item])
end
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-suggestions.light.png" srcset="../figures/elements-work-suggestions.light.png 2x" alt="三组建议。带蓝色星光的药丸徽片：Explain this error、Write a test、Fix lint、Summarize。由折叠箭头开头、右端带数字键帽 1、2、3 的行：Explain this error、Write a test for resolveUser、Fix the 3 lint warnings，带暗淡的 src/user.ts。小卡片的两列网格，标题之上是暗淡的理由：Explain the TypeError、Write a test for resolveUser、Fix lint 3 warnings、Open PR branch is ahead 2">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-suggestions.dark.png" srcset="../figures/elements-work-suggestions.dark.png 2x" alt="三组建议。带蓝色星光的药丸徽片：Explain this error、Write a test、Fix lint、Summarize。由折叠箭头开头、右端带数字键帽 1、2、3 的行：Explain this error、Write a test for resolveUser、Fix the 3 lint warnings，带暗淡的 src/user.ts。小卡片的两列网格，标题之上是暗淡的理由：Explain the TypeError、Write a test for resolveUser、Fix lint 3 warnings、Open PR branch is ahead 2">
<figcaption><code>chips</code>、<code>rows</code> 和 <code>cards</code>。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-suggestions-long.light.png" srcset="../figures/elements-work-suggestions-long.light.png 2x" alt="三种样貌配长文字：一个长问题以省略号结尾的徽片，旁边是短的 Retry 和 Show the stack trace 徽片；文字和路径截断的行，其中一个带 Command R 键帽；长标题和理由换行为两行的卡片，其中一个带分支图标">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-suggestions-long.dark.png" srcset="../figures/elements-work-suggestions-long.dark.png 2x" alt="三种样貌配长文字：一个长问题以省略号结尾的徽片，旁边是短的 Retry 和 Show the stack trace 徽片；文字和路径截断的行，其中一个带 Command R 键帽；长标题和理由换行为两行的卡片，其中一个带分支图标">
<figcaption>等宽区域中的长短文字，带条目自己的 <code>keys</code> 和 <code>icon</code>。</figcaption>
</figure>

**构建方式：** `tern.ui.node("suggestions", { variant = …, items = { … } })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `variant` | `"chips"` \| `"rows"` \| `"cards"` | `"chips"` | 外观（上表）。 |
| `items` | `{ id?, text, detail?, icon?, keys? }` 数组 | `[]` | 建议，按顺序。没有 `text` 的条目被跳过。 |
| `items[].id` | string | 条目的 `text` | `activate` 报告的名字。 |
| `items[].text` | string | 必需 | 按显示方式的提示文字。 |
| `items[].detail` | string | 无 | `rows`：文字之后的暗淡文字；`cards`：其下的暗淡行；`chips`：工具提示。 |
| `items[].icon` | string（图标名） | `sparkles`（chips）、`›`（rows）、无（cards） | 开头的图标。 |
| `items[].keys` | 按键名数组 | `rows`：条目的序号，1–9 | 仅 `rows`：右端的键帽，按 `kbd` 的画法绘制；`[]` 表示没有。 |

**子节点：** 无（忽略）。

**事件：** 点击条目时发 `activate { id, item }`（`item` = 它的 `id`，否则它的
`text`）。surface 关闭或以 `listen: false` 打开时不发送。另外还有节点上的通用 `actions`。

**键盘：** 节点从不取得焦点。提供按键的程序（`rows` 的数字）自己绑定它们并像在 `activate` 上那样行动；键帽只是把它们展示出来。

**样式：**

```html
<div class="sf sf-suggestions" data-id="…" data-variant="rows" role="list">
	<div class="sf-sug" role="listitem" data-item="lint" style="--i: 2">
		<span class="sf-sug-ic"><svg class="ico">…</svg></span>
		<span class="sf-sug-body">
			<span class="sf-sug-text">Fix the 3 lint warnings</span>
			<span class="sf-sug-detail">src/user.ts</span>
		</span>
		<span class="sf-sug-keys kbds"><span class="kbd">3</span></span>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-suggestions`, `[data-variant='chips' \| 'rows' \| 'cards']` |
| 某个条目 | `.sf-sug[data-item='<id>']` |
| 图标、文字、细节 | `.sf-sug-ic`, `.sf-sug-body`, `.sf-sug-text`, `.sf-sug-detail`（内部类，可能变化） |
| 键帽（`rows`） | `.sf-sug-keys.kbds > .kbd`（内部类，可能变化） |

变量：条目上的 `--i` 是它的下标（至多 12），它让入场错落。入场和上浮在减少动态效果设置下及静止视图中（`.sf-still`）停止。

## `questions`

一份问卷：带选项的问题，一次回答一步。当程序或代理需要先做一个决定再继续时用它：接下来做什么、包含哪些部分、一个截止日期。转录中一个带几个选项的问题用 `variant = "inline"`；一份简短的调查用 `steps`（默认）或 `list`。自由表单的表单用 `el` 控件；一个是否问题，两个按钮。

**条目。** 每个问题有 `id`、`prompt`、可选的 `description`、
`choices`（`{ value, label, detail? }`，或裸字符串作为 value 和 label），以及三个标志：`multi`（选多个：勾选框而非单选）、`required`（没有 Skip；Next 和 Submit 要等答案）和 `other`（`{ placeholder }`：一个自由文本回答）。前九个选项把它们的序号显示为键帽，程序因此可以从键盘接 `1`–`9`。

**Other。** 自由文本回答是节点的一个 `input` 子节点，`key =
"<question id>.other"`，在该问题的选项显示期间画在它们之下（否则不画）。程序像拥有任何 `input` 一样拥有它的文字，并把它镜像进 `answers`（一个不匹配任何选项 value 的文本回答在摘要中画为那段文字）。

**变体。** `variant` 选择外观：

| 变体 | 看起来像 | 用于 |
| --- | --- | --- |
| `steps` | 每个问题一张卡片，进度、选项卡片、Back / Skip / Next | 用户注意力在场的简短调查 |
| `inline` | 提示、带键帽的药丸、提示行，融在流中 | 代理在转录中随手问的一个快问题 |
| `list` | 每个问题都显示；已回答的折叠为"✓ prompt · answer" | 用户可以以任意顺序回答的几个问题 |

- **`steps`**（默认）：每个问题一张卡片。分段进度和"2 of 4"、
  提示（必答时一个红色 `*`）和描述、选项卡片（一个单选或勾选框、标签、细节、键帽）、Other 字段，然后是 Back、Skip（仅在不必答时）和 Next——最后一步时它变成 Submit（或 `submit` 标签）。
- **`inline`**：紧凑，融在流中。一个星光和提示（问题更多时显示"2/3"）、带键帽的药丸（`multi` 时选中标签后跟一个勾）、Other 字段和一行提示（`hint`，否则推导："1–3 picks · or type an answer · skip
  to leave it"）。没有按钮：程序接按键。
- **`list`**：每个问题按顺序。当前的（`step`）显示它的药丸和 Other 字段；已回答的折叠为一行——一个绿勾、提示和答案（"Delegation"，或以"，"连接的标签）；未回答的显示它们的序号。点击已折叠的问题会打开它。页脚在 Submit 旁计数"2 of 4 answered"。

**局部状态。** 像 `el` 控件一样，指针立即生效而程序随后才听到：一次选择立即显示，Back / Next / Skip 移动步骤，一行列表打开。节点在绘制期间记住这些。程序给出的、与它上次发送不同的 `step` 或答案优先于用户的。在关闭的 surface 或以 `listen: false` 打开的 surface 上，什么都不翻转，也不发送任何东西。

```lua
local ui = tern.ui

ui.node("questions", {
	id = "plan",
	step = 1,
	answers = { dir = "deleg" },
	items = {
		{ id = "dir", prompt = "Direction", required = true,
			choices = { { value = "deleg", label = "Delegation" }, { value = "ask", label = "Question prompts" } } },
		{ id = "detail", prompt = "What should we prototype next?", description = "Pick one, or write your own.",
			other = { placeholder = "Another answer…" },
			choices = {
				{ value = "deleg", label = "Delegation", detail = "Work moving to a specialist" },
				{ value = "ask", label = "Question prompts", detail = "Choices while the UI waits" },
			} },
	},
}, {
	ui.node("input", { key = "detail.other", placeholder = "Another answer…" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-questions.light.png" srcset="../figures/elements-work-questions.light.png 2x" alt="第 2 步（共 4 步）的问卷卡片：四个进度段中两个已填充，提示 What should we prototype next?，一张已选中的 Delegation 选项卡片和一张 Question prompts 卡片带数字键帽，一个空的 Another answer 字段，以及 Back、Skip 和 Next 按钮。">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-questions.dark.png" srcset="../figures/elements-work-questions.dark.png 2x" alt="第 2 步（共 4 步）的问卷卡片：四个进度段中两个已填充，提示 What should we prototype next?，一张已选中的 Delegation 选项卡片和一张 Question prompts 卡片带数字键帽，一个空的 Another answer 字段，以及 Back、Skip 和 Next 按钮。">
<figcaption><code>steps</code>：中途的一次单独选择。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-questions-multi.light.png" srcset="../figures/elements-work-questions-multi.light.png 2x" alt="问卷的最后一步：SDK API 和 Book page 已勾选，Lua builders 未勾选，Other 字段中写着 Gallery example，以及 Back、Skip 和 Submit。">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-questions-multi.dark.png" srcset="../figures/elements-work-questions-multi.dark.png 2x" alt="问卷的最后一步：SDK API 和 Book page 已勾选，Lua builders 未勾选，Other 字段中写着 Gallery example，以及 Back、Skip 和 Submit。">
<figcaption>最后一步的 <code>steps</code>：一个 <code>multi</code> 问题带一个 Other 回答。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-questions-inline.light.png" srcset="../figures/elements-work-questions-inline.light.png 2x" alt="两个内联问题：一个星光和提示叠在带键帽的药丸上，Delegation 已选中并带一行提示行；然后是一个必答的 multi 问题，两个药丸已勾选。">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-questions-inline.dark.png" srcset="../figures/elements-work-questions-inline.dark.png 2x" alt="两个内联问题：一个星光和提示叠在带键帽的药丸上，Delegation 已选中并带一行提示行；然后是一个必答的 multi 问题，两个药丸已勾选。">
<figcaption><code>inline</code>：带 Other 的一次单独选择，以及一个必答的 <code>multi</code> 选择。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-questions-list.light.png" srcset="../figures/elements-work-questions-list.light.png 2x" alt="四个问题的列表：Direction 已回答并折叠为一个勾和 Delegation，How much detail? 打开并选中 Complete flow 带一个自由文本字段，Scope 和 Deadline 带序号在等待，页脚为 2 of 4 answered 和 Submit。">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-questions-list.dark.png" srcset="../figures/elements-work-questions-list.dark.png 2x" alt="四个问题的列表：Direction 已回答并折叠为一个勾和 Delegation，How much detail? 打开并选中 Complete flow 带一个自由文本字段，Scope 和 Deadline 带序号在等待，页脚为 2 of 4 answered 和 Submit。">
<figcaption><code>list</code>：已回答的问题折叠为一行。</figcaption>
</figure>

**构建方式：** `tern.ui.node("questions", { items = { … }, step = …, answers = { … } }, { …other inputs })`。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `items` | 问题数组 | `[]` | 各问题（没有 `id` 的被跳过）。 |
| `items[].id` | string | 必需 | 问题 id：其事件的 `item` 和它在 `answers` 中的键。 |
| `items[].prompt` | string | `""` | 问题。 |
| `items[].description` | string | 无 | 提示下的一行。 |
| `items[].choices` | `{ value, label?, detail? }` 数组或字符串 | `[]` | 各选项；`label` 默认为 `value`。 |
| `items[].choices[].detail` | string | 无 | 选项卡片上的第二行（仅 `steps`）。 |
| `items[].multi` | boolean | `false` | 选多个：答案是一个 value 数组。 |
| `items[].other` | `{ placeholder? }` \| boolean | 无 | 从键为 `<id>.other` 的 `input` 子节点收取自由文本回答。 |
| `items[].required` | boolean | `false` | 没有 Skip；Next 要等它的答案，Submit 要等每个必答问题。 |
| `step` | number | `0` | 当前问题的下标，从 0 起（限制在条目范围内）。 |
| `answers` | id → string \| 字符串数组 的对象 | `{}` | 答案：一个选项 value、一个 value 数组（`multi`），或文本（Other）。 |
| `variant` | `"steps"` \| `"inline"` \| `"list"` | `"steps"` | 外观。 |
| `hint` | string | 推导 | `inline` 的提示行（`""` 隐藏它）。 |
| `submit` | string | `"Submit"` | 最后一步（和 `list`）的提交标签。 |

**子节点：** 只有键为 `<question id>.other`、且对应问题正在显示其选项的 `input`，每个放进它所在问题的 Other 槽；其他子节点不画。

**事件：**

| 事件 | 载荷 | 何时 |
| --- | --- | --- |
| `change` | `{ id, item, value }`：`item` 是问题 id，`value` 是新答案（一个选项 value，`multi` 时为数组） | 点击一个选项（选中或翻转）时。 |
| `action` | `{ id, act, item }`：`act` = `next`、`back` 或 `skip`，`item` 是它离开的那个问题 | 点击 Next、Back 或 Skip 时。 |
| `action` | `{ id, act = "submit", value }`：`value` 是每一个答案，用户的优先于 `answers` | 在每个必答问题都有答案时点击 Submit。 |
| `select` | `{ id, item }`：`item` 是问题 id | 在 `list` 中点击另一个问题时。 |

**键盘：** 节点从不取得焦点。程序通过属性驱动它：`1`–`9` 选中当前问题的选项（设置 `answers`），Enter / Tab 移动 `step`，打字进入 Other 的 `input`（`autofocus`、`cursor`）。把 `change` 镜像进 `answers`、`action` 镜像进 `step`，让程序保持拥有状态。

**可访问性。** 节点是一个 `form`；选项是带 `aria-checked` 的 `radio` 组成的 `radiogroup`（或 `checkbox` 组成的 `group`）；`steps` 的进度是一个带 `aria-valuenow` 的 `progressbar`；列表问题是一个以其提示命名的 `group`。

**样式：**

```html
<div class="sf sf-questions" data-id="…" data-variant="steps" role="form">
	<div class="q-body">
		<div class="q-top">
			<div class="q-progress" role="progressbar" aria-valuenow="2"><i class="q-seg on"></i><i class="q-seg on"></i><i class="q-seg"></i></div>
			<span class="q-count">2 of 3</span>
		</div>
		<div class="q-head">
			<span class="q-prompt">What should we prototype next?<span class="q-req">*</span></span>
			<span class="q-desc">Pick one, or write your own.</span>
		</div>
		<div class="q-choices" role="radiogroup">
			<div class="q-choice on" role="radio" aria-checked="true">
				<span class="q-mark q-dot"><i class="q-pip"></i></span>
				<span class="q-text"><span class="q-label">Delegation</span><span class="q-detail">Work moving to a specialist</span></span>
				<span class="q-key">1</span>
			</div>
		</div>
		<div class="q-other"><!-- the input keyed detail.other --></div>
		<div class="q-foot"><button class="sf-button">Back</button><span class="q-fill"></span><button class="sf-button">Skip</button><button class="sf-button">Next</button></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-questions`, `[data-variant='steps' \| 'inline' \| 'list']` |
| 正文、进度 | `.q-body`, `.q-top`, `.q-progress`, `.q-seg`（`.on`）, `.q-count`（内部类，可能变化） |
| 问题 | `.q-head`, `.q-prompt`, `.q-req`, `.q-desc`, `.q-spark`（`inline`）（内部类，可能变化） |
| 选项 | `.q-choices`, `.q-choice`（`.on`；`inline` 和 `list` 中为 `.q-chip`）, `.q-mark`（`.q-dot` 配 `.q-pip`、`.q-box`）, `.q-tick`, `.q-text`, `.q-label`, `.q-detail`, `.q-key`（内部类，可能变化） |
| Other、提示 | `.q-other`, `.q-hint`（内部类，可能变化） |
| 一个 `list` 问题 | `.q-q`（`.open`, `.done`）, `.q-num`, `.q-ok`, `.q-sum`（内部类，可能变化） |
| 页脚 | `.q-foot`, `.q-fill`；按钮是 `.sf-button`（内部类，可能变化） |

在减少动态效果设置下，选项的过渡最多 150 ms，在隐藏面板中（`.sf-paused`）则关闭。

## `block`

Tern 的命令 lens block：一条 shell 命令的输出，从终端网格中改道并由一个 lens 读取。Tern 创建它；它是为终端设计的，不是为插件视图。你为 [lens](/notes/tern/reference/api-host/) 编写的内容是它里面的视图：Tern 把你的视图包进一个 id 为 `native` 的 `col`，并把它作为 block 的第一个子节点插入，排在 `raw`（一个持有捕获字节的 `ansi` 节点）之前。

存在 `native` 且 Settings › Terminal › **Native
command output** 开启时，block 显示 `native`，否则显示 `raw`；开关这个设置会切换已经显示的 block。对一个 block 手动切换 Native/Raw 会针对该 block 覆盖该设置：一个局部、按 block 的选择，按 `key` 在同层兄弟间记忆（否则按 id），而不是整个 surface 范围。在同一父节点下删除并重新添加一个 id 不同、`key` 相同的 block 会保留这个选择；相同 `key` 出现在另一个父节点下则有独立状态。只挂载被显示的子节点，所以切换会重绘 block。外围保持安静，让 block 读起来像命令输出：

- 一条浅淡的 2px 左缘：悬停时更亮，运行中带 `--live` 色，失败退出后为 `--bad` 色；
- 右上角（在高于面板的 block 上，是所显示内容的右上角）的一个工具栏，在悬停或键盘聚焦时出现：lens 标签（图标加上程序名，对 `git`、`cargo`、`docker`、`npm`、`kubectl` 等还有它的子命令，跳过 `NAME=value` 赋值和 `sudo`、`env`、`time`、`npx`、`uvx` 这类包装器），工具提示是输入的 `cmd`；Native/Raw 分段控件（没有 native 视图时隐藏）；一个复制按钮；
- 一行安静的页脚，带一个 `exit N` 徽章（非零退出，完成后）和时长（`took`，完成后且超过一秒）。两者都缺时页脚隐藏。

复制运行 `copy` 动作：它把原始输出以纯文本复制，就像一台以捕获宽度显示的终端那样。

**构建方式：** 由 Tern 构建。它的属性，供参考：

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `cmd` | string | `""` | 输入的那一行；lens 标签的工具提示。 |
| `line` | string | `cmd` | 被识别的那一行；标签由它推导。 |
| `cwd` | string | 无 | 工作目录（Tern 在恢复时使用；不绘制）。 |
| `lens` | string | `""` | Lens id（`git.log`、`plugin.k8s.get`）；`data-role` 变为 `lens.<lens>` 并选择图标。插件 lens（`lens.plugin.…`）得到终端图标。 |
| `role` | string | `lens.<lens>` | 覆盖 `data-role`。 |
| `state` | `"running"` \| `"done"` | `"done"` | 设置 `data-state`；除 `"running"` 外的任何值都是 `done`。 |
| `exit` | integer | 无 | 退出状态；非零（完成后）加 `.failed` 和退出徽章。 |
| `took` | number (ms) | 无 | 页脚中的时长（完成后且超过 1000 ms）。 |
| `age` | number (ms) | 无 | 由 Tern 携带，但 block 不绘制它。 |
| `key` | string | 节点 id | 同层兄弟间的身份；Native/Raw 选择按此 key 在同一父节点下记忆。 |

**子节点：** `native`（你的 lens 视图在一个 `col` 里，lens 有视图之前不存在）和 `raw`（`ansi`）。raw 子节点是 id 为 `raw` 的那个，否则是最后一个 `ansi` 子节点；native 子节点是第一个其他子节点。只显示其中一个。

**事件：** 无。没有人监听一条已结束的命令，所以 Native/Raw 和复制都是局部的。

**样式：** 这里就是 lens 作者限定 CSS 作用域的地方。

```html
<div class="sf sf-block [failed]" data-id="b" data-role="lens.plugin.k8s.get" data-state="done" data-view="native">
	<div class="sf-block-bar">
		<span class="sf-block-lens" title="kubectl get pods -A">
			<span class="sf-block-ic"><!-- icon --></span><span class="lbl">kubectl get</span>
		</span>
		<div class="sf-block-seg" role="group" aria-label="Output">
			<button class="sf-block-opt on" aria-pressed="true">Native</button>
			<button class="sf-block-opt" aria-pressed="false">Raw</button>
		</div>
		<button class="sf-block-copy" aria-label="Copy output"><!-- icon --></button>
	</div>
	<div class="sf-block-body">
		<div class="sf sf-col" data-id="native"><!-- your lens view --></div>
	</div>
	<div class="sf-block-foot">
		<span class="sf-badge" data-tone="error">exit 1</span><span class="sf-block-took">2.4s</span>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 你的 lens 的 block | `.sf-block[data-role='lens.plugin.<plugin>.<lens>']` |
| 运行中 / 已完成 | `.sf-block[data-state='running']` / `[data-state='done']` |
| 失败退出 | `.sf-block.failed` |
| 显示 native 或 raw | `.sf-block[data-view='native']` / `[data-view='raw']` |
| 你的视图 | `.sf-block-body > [data-id='native'] > …`，或你的节点上自己的 `role` |
| 工具栏 | `.sf-block-bar`, `.sf-block-lens`, `.sf-block-ic`, `.sf-block-lens .lbl`（内部类，可能变化） |
| Native/Raw | `.sf-block-seg`, `.sf-block-opt`, `.sf-block-opt.on`（内部类，可能变化） |
| 复制 | `.sf-block-copy`（内部类，可能变化） |
| 正文 | `.sf-block-body`（内部类，可能变化） |
| 页脚 | `.sf-block-foot`, `.sf-block-foot > .sf-badge`, `.sf-block-took`（内部类，可能变化） |

`surface-lens.css` 中的两条规则影响 lens 视图：在 block 内，card 的正文缩进
12px（`.sf-block-body .sf-card-body`），且带 `role = "output"` 的列表读作输出行（文字可选中，无悬停，除 virtual 外都换行）。正文的间隙是
`--sf-inner-gap`。

```css
/* A plugin sheet: highlight a failing kubectl lens, and dim it while it runs. */
.sf-block[data-role='lens.plugin.k8s.get'].failed .sf-table {
	box-shadow: inset 2px 0 0 var(--bad);
}
.sf-block[data-role='lens.plugin.k8s.get'][data-state='running'] .sf-table {
	opacity: 0.7;
}
```

你可以在自己的 block 视图里放一个 `block` 节点，但它在那里没有用处：它能绘制，但在终端命令 block 之外 Copy 复制的是空字符串，因为原始文本来自 block surface。

## `prefs`

以套件的 Preferences 页面样式绘制的设置页，来自你的数据。omp 为 `/settings` 发送它。这是这里最丰富的类型：程序拥有每个设置和每个按键，页面把每个指针动作作为事件发回；你用新属性作答。

**绘制位置。** 在 `main` 中它填满区域的宿主，成为一整页：一列导航（品牌、搜索、页面分组）、滚动的文档和右上角的一个 Close 按钮。宽度低于 760px 时导航收缩为图标栏（`.pf.rail`）。在 `layer` 中它是套件的侧栏（`.pf.sheet`）：停靠在右缘，宽 `--tv-aside`（宿主不预留时 440px），关闭按钮在品牌行中，各页面是一列图标条。在终端的内联 surface 中，宿主把转录收窄到侧栏旁边（"aside"）；插件 block 是一块屏幕 surface，所以在那里没有东西在旁边收窄：侧栏覆盖在 block 内容之上。

**数据模型。** 页面是 `pages`（导航）、当前 `page`，以及行的 `sections`。每行有一个 `control`，其 `k` 是七种之一。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `title` | string | `"Settings"` | 品牌标题和页面的可访问名称。 |
| `pages` | `{ id, label?, group?, icon?, disabled?, changed? }` 数组 | `[]` | 导航行。连续的、`group` 相同的页面共享一个以该文字为标题的组。`icon` 是一个[图标名](/notes/tern/elements/data/#icon)（默认 `sliders`）。`disabled`（一个原因字符串）调暗该行并成为它的工具提示；这样的页面不能被打开，无论从它的导航行还是从它的搜索结果标题（标记 `.off`，同样的工具提示）。`changed`（大于 0 的计数）显示一个"N changed from default"计数。 |
| `page` | string | `""` | 当前页面 id：在导航中高亮；头部显示 `NN · Label` 和标签。 |
| `lead` | string | 无 | 页面标题之下的一段文字。 |
| `sections` | 分区数组 | `[]` | 文档的分区（见下）。 |
| `query` | string | `""` | 搜索文字。非空（去除空白）时：文档显示结果，按每个分区的 `page` 分组在页面标题之下，标签和提示中匹配的词用 `<mark>` 标出。Tern 不过滤：你只发送匹配的分区，每个都带它的 `page`。 |
| `cursor` | integer | 无 | 所绘制搜索字段中的 UTF-16 光标位置；你的搜索字段持有按键时设置它。没有它时字段显示去除空白的 query，或"Search settings"。一个 `search` 子节点（见 Children）取代所绘制的字段。 |
| `focus` | string | 无 | 带焦点环（`.focus`）的行 id 或分区 id；页面把它滚动进入视野（分区滚到顶部，行滚到最近的边缘）。 |
| `editing` | `{ row, option?, draft?, cursor? }` | 无 | 你正在用键盘编辑的行（见 Editing）。 |

分区是 `{ id?, title?, page?, rows }`。没有 rows 的分区被跳过，除非有子节点放在它之后（见 Children）。一行都没有的页面显示"Nothing to
set here"；没有命中结果的搜索显示"No settings match …"。

一行：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id` | string | 必需；行的 `data-row` 及其事件的 `item`。 |
| `label` | string | 标签（默认为 id）。 |
| `hint` | string | 标签下的一行。 |
| `warning` | string | 标签前的一个警告图标和其下的文字（`.warn`）。 |
| `disabled` | string | 一个原因：显示在标签下并作为工具提示；行调暗（`.off`），其控件什么也不做。 |
| `changed` | boolean | 标签左侧一个主题色点（工具提示"Changed from default: `defaultLabel`"，或仅"Changed from default"）以及控件前的一个 Reset 按钮（`action` 和 `keys` 行没有，禁用的行也没有）。 |
| `defaultLabel` | string | 默认值，写在该点的工具提示中。 |
| `control` | object | 控件，按 `k`（下一表）。 |

七种控件：

| `k` | 字段 | 绘制 | 点击时 |
| --- | --- | --- | --- |
| `switch` | `on` | `.pf-sw` 开关 | 立即翻转，发送 `change { value = bool }` |
| `choice` | `value`、`options`（`{ value, label?, detail? }`）、`style`（`"auto"` \| `"segmented"` \| `"menu"`）、`mono` | `segmented` 时画 `.pf-seg` 分段，或 `auto` 且选项为 2–4 个、标签合计不超过 28 字符时也画分段；否则一个 `.pf-pick` 弹出按钮，显示当前标签。`detail` 是分段的工具提示或菜单选项的第二行。 | 分段：立即选中，发送 `change { value = string }`。弹出：发送 `activate`；当你在该行上设置 `editing` 时它显示菜单；选定一个选项发送 `change { value }`。 |
| `number` | `value`、`min`、`max`、`step`（默认 1）、`unit`、`labels`（`{ ["<n>"] = label }`） | `.pf-step`：− value + | 发送 `change { value = number }`，带下一个值：给了 `labels` 时是 `labels` 的下一个键，否则 `value ± step` 并限制在 `min`/`max` 内。无处可去的按钮被禁用。值显示它的 `labels` 条目，否则显示数字和 `unit`。 |
| `text` | `value`、`placeholder`（默认 "Not set"）、`secret`、`mono` | `.pf-in`：一个字段的样貌，不是输入框 | 发送 `activate`；编辑期间它显示 `editing.draft`，光标在 `editing.cursor`。`secret` 显示圆点。 |
| `keys` | `keys`（和弦数组，每个是按键名数组） | 键帽组（`.pf-chord > .kbd`）；该行得到 `.pf-key` | 什么都不做（无控件动作） |
| `multi` | `values`、`options`、`ordered` | 切换徽片（`.pf-chips > .pf-chip`），或带 `ordered` 时一个可重排列表（`.pf-order > .pf-oi`：抓手、位置、标签、开关），启用者按 `values` 顺序排在前 | 发送 `change { value = { …按顺序启用的 value } }`。在有序列表中，把一个抓手拖到另一个条目上会把它移到该条目之前（落在其下半时在其之后），启用它，并发送新的顺序。 |
| `action` | `act`（默认 `"edit"`）、`label`（默认 "Edit…"） | 一个小按钮 | 发送 `action { act, value = row }` |

**编辑。** 按键从不到达页面；它们到达你 block 的 `key` 处理器。你通过属性驱动键盘的使用：`focus` 移动焦点环；`editing = { row }` 打开选项行的菜单（`option` 高亮，默认为当前值），把 multi 行的高亮放在 `option` 上，或显示 text 行的 `draft`，光标在 `cursor`。清除 `editing` 即关闭。

**更新。** 文档只在结构变化时重建（page、query、sections、行 id、控件类型和选项、sections 子节点放在它之后；page 或 query 变化还滚回顶部并重播入场动效）。否则各行就地修补，所以开关滑动而非重绘。

**子节点：** 按它们的 `slot` 属性放置。`slot = "section:<id>"` 把子节点放进分区 `<id>` 之后的 `.pf-preview`（该分区所设内容的一个预览；该分区未显示时不绘制）。`slot = "editor"` 把它放进 `.pf-editor`，页面上方的一张玻璃卡片（适合没有原生控件的编辑器）。`slot = "search"` 把一个 [       ](/notes/tern/elements/input/#input) 放进导航的搜索字段（`.pf-field`）中，取代绘制出的 query：一个与任何 input 一样的 input，所以点击会放置光标，Tern 在其中原生选择文字并以 `edit` 事件发送它的编辑（配合 `edit` 特性），而按键仍然到达你的 `key` 处理器。保持 `query` 与它的文字同步。任何其他子节点，或别的 `slot` 值，排在 sections 之后的 `.pf-extra` 中。没有 `slot` 时，`picker`（一个大选项的子菜单）也进入 `.pf-editor`，而 omp 的角色 `omp.prefs.preview.status`、`omp.prefs.editor` 和 `omp.prefs.search` 分别指 `section:status-line`、`editor` 和 `search`。

**事件：** 它们全都携带 `id` = prefs 节点的 id。

| 用户操作 | 事件 |
| --- | --- |
| 点击导航行或搜索结果的页面标题 | `action { act = "page", value = <page id> }`（禁用的页面两者都不发） |
| 点击 Close（或侧栏的 x） | `action { act = "close" }` |
| 翻转开关、分段、菜单选项、步进器、徽片，重排，或按 Reset | `change { item = <row>, value }`：switch 为 `bool`，choice 为 `string`，number 为 `number`，multi 为按顺序的 `string[]`，Reset 为 `null` |
| 点击弹出按钮或文本字段 | `activate { item = <row> }` |
| 再次点击已打开弹出的按钮，或点击打开菜单之外的任意位置 | `action { act = "close", value = <row> }` |
| 指向一个菜单选项 | `select { item = "<row>=<value>" }`，每个选项一次（用于实时预览） |
| 点击一个 `action` 按钮 | `action { act = <control.act>, value = <row> }` |
| 点击一行的控件之外 | `select { item = <row> }` |
| 在页面之外的字段持有焦点时点击页面 | 先 `focus`，然后是上面的那个事件 |

页面自身不处理 Escape：Escape 到达你的 `key` 处理器，在那里你关闭页面（或打开的编辑器）。所有这些事件都会到达插件 block 的 `event`。

**样式：**

```html
<div class="sf sf-prefs" data-id="…">
	<div class="pf on [rail] [sheet]" aria-label="Settings">
		<nav class="pf-nav">
			<div class="pf-brand"><span class="pf-mark"></span><span class="pf-brand-t">Settings</span><button class="icon-btn pf-close"></button></div>
			<div class="pf-search [has-field]"><!-- icon --><span class="q [ph]"><span class="pre"></span><span class="pf-caret"></span><span class="post"></span></span><div class="pf-field"><!-- the search child --></div></div>
			<div class="pf-groups">
				<div class="nav-group pf-group"><div class="nav-head">General</div>
					<div class="pf-items"><button class="nav-row [on] [off]" data-v="look"><!-- icon --><span class="lbl">Look</span><span class="meta pf-changed">2</span></button></div>
				</div>
			</div>
		</nav>
		<div class="pf-scroll"><div class="pf-doc [arrive]">
			<header class="pf-head [pf-found]"><div class="pf-eyebrow mono">01 · Look</div><h1 class="pf-title">Look</h1><p class="pf-lead">…</p></header>
			<section class="pf-sec" data-sec="theme"><h2 class="pf-sec-t">Theme</h2>
				<div class="pf-rows">
					<div class="pf-row [changed] [warn] [off] [editing] [stack] [focus]" data-row="dark">
						<span class="pf-dot"></span>
						<div class="pf-lbl"><div class="t">Dark mode</div><div class="h">…</div></div>
						<div class="pf-ctl"><button class="pf-reset">Reset</button><button class="pf-sw on" role="switch"><i class="knob"></i></button></div>
					</div>
				</div>
				<div class="pf-preview"></div>
			</section>
			<div class="pf-extra"></div>
		</div></div>
		<div class="pf-top"><button class="btn sm quiet"><span class="kbd">esc</span>Close</button></div>
		<div class="pf-editor [on]"></div>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 节点 | `.sf-prefs`；在 layer 中为 `.sf-layer .sf-prefs` |
| 页面、图标栏、侧栏 | `.pf`, `.pf.rail`, `.pf.sheet`（套件类，内部，可能变化） |
| 导航 | `.pf-nav`, `.pf-brand`, `.pf-close`, `.pf-search .q`（`.ph`, `.pf-caret`）, `.pf-search.has-field .pf-field`, `.pf-groups`, `.nav-group`, `.nav-head`, `.nav-row`（`.on`, `.off`）, `.pf-changed`（内部类，可能变化） |
| 文档 | `.pf-scroll`, `.pf-doc`（`.arrive`）, `.pf-head`（搜索时 `.pf-found`）, `.pf-eyebrow`, `.pf-title`, `.pf-lead`, `.pf-part`, `.pf-part-h`（`.off`）, `.pf-part-b`, `.pf-none`（内部类，可能变化） |
| 分区 | `.pf-sec[data-sec='<id>']`（`.focus`）, `.pf-sec-t`, `.pf-rows`, `.pf-preview`, `.pf-extra`, `.pf-editor.on`（内部类，可能变化） |
| 行 | `.pf-row[data-row='<id>']` 配 `.changed`, `.warn`, `.off`, `.editing`, `.stack`（multi）, `.focus`, `.pf-key`（keys）；`.pf-dot`, `.pf-lbl .t`, `.pf-lbl .h`, `.pf-warn`, `.pf-why`, `.pf-ctl`, `.pf-reset`, `mark`（内部类，可能变化） |
| 控件 | `.pf-sw`（`.on`, `.sm`, `.knob`）；`.pf-seg > button.on`；`.pf-pop`, `.pf-pick`, `.pf-menu`（`.still`）, `.mi`（`.cur`, `.sel`, `.two`）, `.pf-check`, `.pf-ml .t`, `.pf-ml .d`；`.pf-step`, `.pf-step .v`；`.pf-in`（`.mono`, `.editing`, `.v`, `.ph`, `.secret`）, `.pf-chord .kbd`；`.pf-chips`, `.pf-chip`（`.on`, `.sel`）；`.pf-order`, `.pf-oi`（`.on`, `.sel`, `.drag`）, `.pf-grip`, `.pf-oi .n`（内部类，可能变化） |

变量：`--tv-aside`（侧栏宽度）、`--sf-zoom`、`--pf-room`（内联设在打开的菜单上：它的宽度预算，使长的选项在行内换行），以及套件的
`--accent`、`--accent-ink`、`--accent-fill`。页面把自己的高度设为其宿主。

```lua
local ui = tern.ui

local function settings(state)
	return ui.node("prefs", {
		title = "Deploy settings",
		lead = "How and where your pushes deploy.",
		pages = {
			{ id = "general", label = "General", icon = "sliders" },
			{ id = "targets", label = "Targets", icon = "server", changed = state.changed },
			{ id = "keys", label = "Shortcuts", icon = "keyboard" },
		},
		page = state.page,
		focus = state.focus,
		editing = state.editing,
		sections = {
			{ id = "run", title = "Runs", rows = {
				{ id = "auto", label = "Deploy on push", hint = "Every push to main starts a deploy.",
					control = { k = "switch", on = state.auto } },
				{ id = "env", label = "Environment", changed = state.env ~= "dev", defaultLabel = "Dev",
					control = { k = "choice", value = state.env, options = {
						{ value = "dev", label = "Dev" },
						{ value = "staging", label = "Staging" },
						{ value = "prod", label = "Prod" },
					} } },
				{ id = "jobs", label = "Parallel jobs", control = { k = "number", value = state.jobs, min = 1, max = 8 } },
				{ id = "token", label = "API token", control = { k = "text", value = state.token, secret = true } },
				{ id = "notify", label = "Notify", control = { k = "multi", values = state.notify, options = {
					{ value = "slack", label = "Slack" },
					{ value = "email", label = "Email" },
					{ value = "pager", label = "Pager" },
				} } },
				{ id = "logs", label = "Clear logs", hint = "Deletes the logs of finished runs.",
					control = { k = "action", act = "clear-logs", label = "Clear" } },
			} },
		},
	})
end

-- In the block's event(state, ev, cx):
-- ev.ev == "change" and ev.item == "auto" -> state.auto = ev.value
-- ev.ev == "action" and ev.act == "page"  -> state.page = ev.value
-- ev.ev == "activate" and ev.item == "token" -> state.editing = { row = "token", draft = state.token, cursor = #state.token }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-work-prefs.light.png" srcset="../figures/elements-work-prefs.light.png 2x" alt="一个 560 像素宽的设置页：带品牌标志和三个页面图标的图标栏，General 页头部及其 lead，以及一个 Runs 卡片，内有开关、一个聚焦的 Environment 行（显示 changed 点）、Reset 和 Dev/Staging/Prod 分段、一个停在 4 的步进器、一个隐藏的 token 字段、打开的 Slack 和 Email 徽片以及关闭的 Pager，还有一个 Clear 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-work-prefs.dark.png" srcset="../figures/elements-work-prefs.dark.png 2x" alt="一个 560 像素宽的设置页：带品牌标志和三个页面图标的图标栏，General 页头部及其 lead，以及一个 Runs 卡片，内有开关、一个聚焦的 Environment 行（显示 changed 点）、Reset 和 Dev/Staging/Prod 分段、一个停在 4 的步进器、一个隐藏的 token 字段、打开的 Slack 和 Email 徽片以及关闭的 Pager，还有一个 Clear 按钮">
<figcaption>配 <code>page = "general"</code>、<code>focus = "env"</code>、<code>env = "prod"</code>、<code>changed = 2</code>。560px 时导航是一个图标栏；图示限制了页面的高度，否则它会填满宿主。</figcaption>
</figure>

文字编辑随后发生在你的 `key` 处理器中：每个按键更新 `editing.draft` 和
`editing.cursor`，Enter 提交，Escape 清除 `editing`。
