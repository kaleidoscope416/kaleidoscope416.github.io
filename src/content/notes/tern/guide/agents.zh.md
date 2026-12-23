---
title: "Agent 与 Carly"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/agents"
published: true
---

## Agent 块

agent 块把一个编码 agent 作为聊天运行。**New agent block** ⇧⌘A
(Ctrl+Shift+A) 打开一个；Settings › General › Tabs and splits › New tabs
and splits open 也可以让每个新标签页和新分屏都是 agent 块。

Settings › Agents › Default 设置 agent 块运行哪个 agent（未另选时为 omp），以及新 agent 块放在哪里。

### omp

omp 是 Tern 围绕构建的 agent：在 Tern 中它以原生方式绘制其对话（Settings › Terminal › Programs › Native program surfaces）。
`tern plain omp` 可在任何 shell 中用其自带的终端界面运行一次；
在 zsh、bash、fish 和 nushell 中 `TERN_TSP=0 omp` 同样如此。两者也都适用于原本会作为 ACP 聊天打开的 agent（`tern plain claude`）。
**Install omp** 安装最新的稳定版 omp，在后台保持最新，并使其成为每个 Tern 终端中的 `omp`；
**Check for omp updates** 立即检查，**Stop managing omp** 则交还给你自己管理。

聊天的阅读方式在 Settings › Agents › Chat 中，也在命令面板里：
**Chat style: Reader**、**Chat style: Spine**、**Chat style: Console**、
**Fold work**（把工具调用和思考收进一个 "Worked for …" 标题下，每步一行，而不是每次调用单独一行）、**Fold thinking**（把思考变成一个 "Thought for 5s" 行，可展开看到其步骤，而不是完整显示）以及 **Edits: inline or split**。设置里还有 **Thought lines**：折叠的思考步骤在被截断前显示多少行（1 到 5，默认 1）。**Jump to start of reply** ⌘↑ (Ctrl+Shift+Z) 回到回答的开头。

悬停在 **Working** 或 **Worked** 旁的 **+ / −** 计数上，可看到受影响文件及其行数的树。点击它会审查该运行记录下的全部编辑。在树中选择一个文件可查看其 diff，或按 `[` 和
`]` 在文件间移动。审查视图保持打开时的状态，即使 agent 继续编辑；它不读取也不更改你的工作区。

omp 聊天的右键菜单和其标签页的右键菜单中的 **Copy link to chat** ⌥⇧⌘C (Ctrl+Alt+Shift+C)，会复制一个指向该聊天的 `tern://omp?…` 链接；保存富文本的 note 会以聊天名附带它。之后打开该链接会把 Tern 切到那个聊天前面，无论它移到了哪个标签页、会话或窗口。一旦其块已关闭，链接会在新标签页中恢复该会话（`omp --resume`）。

### 其他 agent（ACP）

开启 Settings › Agents › ACP chats › Open agent commands as ACP chats 后，在新的 Tern shell 中键入 `claude`、`codex`、`copilot` 或 `agy`（Antigravity）会通过 ACP 在 Tern 的聊天中打开该 agent，即使经过别名、包装函数、`env`、`command` 或完整路径也一样；`tern plain claude` 或
`TERN_TSP=0 claude` 运行其自带界面。聊天会按输入原样接受 agent 的交互式标志：要打开的会话（`-c`、
带 id 的 `--resume`、用于搜索的名称，或什么都不带以打开会话列表、`codex resume`）、首个提示、模型、
effort 和模式、权限标志如 `--dangerously-skip-permissions`
或 `codex --yolo`、额外目录，以及 agent 自行处理的标志（`claude --append-system-prompt` 或 `--allowedTools`、`codex -c`、
`copilot --allow-tool`、`agy --sandbox`）。非交互式和其他命令，如 `claude -p` 或 `codex exec`，会运行 agent 自带的界面。Settings › Agents › Custom agents 可添加任何通过 stdio 使用 ACP 的命令，Settings › Agents › MCP servers 为 Tern 聊天中的 agent 提供更多工具。

在 **Claude Code**、**Codex** 和本地 **Antigravity** 聊天中，每个子 agent 都会在输入框上方得到一张卡片。点击一张可跟随其工具调用和回复，或键入 `/agents` 从列表中选择。其记录是只读的。点击 **Task** 可在主聊天中找到那次启动，或点 **Back**
或 Esc 在不停止父 agent 的情况下回到你的草稿。完成的卡片折叠成圆点。Claude Code 和 Codex 通过 ACP 流式传输工作；对 Antigravity，Tern 读取保存在运行聊天的机器上的子记录。

### 当 agent 需要你时

等待你的 agent（一个批准、一个问题、一个待评审的计划、一次登录）和失败的命令会以卡片形式停在窗口右上角，直到被处理，每种一行堆叠并显示各自已等待的时长。点击一行可展开它；悬停在卡片上可见 **Options**、原地打开并回答的 **›**，或稍后处理的 **×**。单击卡片会把它的窗格提到你所在标签页之上，双击则跳到其标签页。已完成的内容会以通过的横幅显示。

⇧⌘I (Ctrl+Shift+I) 把按键导向这些卡片：↑↓ 移动，Space 展开一行或打开卡片，Enter 选择（Allow once、某个选项、一条回复），1–9 选择选项，⌫ 搁置卡片，O 打开其 Options，Esc 逐级返回。再次按 ⇧⌘I 打开通知中心：所有需要你的、当前正在工作的和更早的通知，按标签页分组。**Peek next
waiting** ⇧⌘U (Ctrl+Alt+U) 会调出等待最久的窗格。

当 Tern 在后台时，等待你的 agent 或刚完成一轮的 agent 可以发出系统通知：Settings › Agents › Notifications ›
Needs attention 和 Turn finished。在配对的手机上它们以通知形式到达；见 [Remote Hosts and Phones](/notes/tern/guide/remote/#phones-and-tablets)。

另一个标签页或会话中的 agent 一旦开始等你，就会连同按键一起来到你所在标签页之上的窗口中央，让你在那里回答它。它不再等待后就回到原处。Esc（或其铃铛按钮）会把它留在通知中心以备后查，点击周围的变暗区域会把所有这类窗格都搁置，它的标签页按钮或双击其头部可跳到它。多个同时等待的会堆叠，后面几张的卡片从最前面那张上方露出一点；点击一张可把它带到前面。当你在打字时，新出现的会先等待一个停顿。在 Settings › Agents › Notifications
› Bring to the middle 中可以关闭此功能。

## Workplane

**New Workplane** 在独立标签页中打开一个 Workplane：一个可平移和缩放的平面，每个 agent 在自己的一张 sheet 上工作。Workplane 目前只在开发构建中提供：从源码构建的 Tern 会提供它，发布版不会。

- **启动 agent**：双击平面，或按 N，写下它该做什么。Enter 会在你点击的位置的 sheet 上，以 Workplane 的目录，用该提示启动你在 Settings › Agents ›
  Default 下选择的 agent。**New agent block** ⇧⌘A (Ctrl+Shift+A) 在你所在的 sheet 旁再添加一个。
- **移动**：拖动平面或滚动以平移，捏合或 ⌘-scroll
  (Ctrl-scroll) 缩放，= 和 - 分步缩放，1 回到 100%，0 查看全部，方向键平移。双击一张 sheet 的头部（顶行）可把镜头带到它。
- **排列**：按住 sheet 的头部拖动；拖其右缘、底缘或两者的夹角可调整大小。关闭一张 sheet 会关闭其 agent，关闭 Workplane 会连同其上每张 sheet 一起关闭其标签页。
- **阅读 sheet**：其头部说明 agent 被要求做什么以及本轮已运行多久，底部说明它现在在做什么以及运行了多少个工具。sheet 只显示对话：omp 的欢迎语和提示在你进去之前保持隐藏。
- **进去**：点击一张 sheet。它会在平面上方打开，平面变暗并后退，底部有输入框用来回答或引导 agent。
  Escape、× 或点击旁边会让你回到平面。
- **子 agent**：当 omp agent 把工作交给子 agent 时，每个都显示为其 sheet 上下方环上的一张卡片，与其在 agent 任务中的行相连。点击一张卡片可把环转到它，再点一次即可进入其中；Escape、**Back** 或点击 sheet 会把环转回来。

属于某张 sheet 的东西挂在其旁边，用一条线与它相连：

- **agent 为你写的文件。** omp agent 的 `local://` 文件，如计划或报告，在写入时会以小预览的形式挂在 sheet 旁边，Markdown 已渲染，标记为新建，或在 agent 再次写入时更新。点击一个可全尺寸打开。关掉一个后，当 agent 再次写那个文件时它会回来；每张 sheet 最多显示六个，除非你编辑过它们，否则它们随 sheet 一起关闭。这需要 omp 在本机运行。
- **画中画。** 从某张 sheet 浮动打开的浏览器页面、文件或任何其他块会挂在那里，而不是悬浮在其上方。它可以像 sheet 一样调整大小，并随 sheet 移动而跟随。当它的 sheet 关闭时，它会移到一个独立的标签页。
- **你拖放的文件。** 从 Files 窗格或你的文件管理器拖到 sheet 边缘的文件会以悬挂方式打开。放到 sheet 中间则会交给 agent，与在任何 agent 块上一样。

已有的块通过拖动加入平面。把终端块拖放到平面上，它会以 sheet 的形式躺在你放下它的地方；把任何块拖放到某张 sheet 上，它会挂到那张 sheet 上。从另一个标签页，把块按其手柄拖到 Workplane 的标签页并停在那儿，直到 Workplane 打开（直接放到标签页本身，或用 **Move pane to tab…**，则占据下一个空位）。停靠窗格也以同样方式放下，New tab 按钮条上的块同样可以：终端可放到平面上任意位置，其余块放到某张 sheet 上。被移出到另一个标签页的 sheet 就是一个普通分屏，其上的悬浮块悬浮于其上。

## 把选区发给 agent

在文件块中选中文本并选择 **Send selection to agent** ⌥⌘L
(Ctrl+Alt+Shift+L)。选区连同其路径和行号进入 agent 的提示框。在 git diff 中，选中的或装订线中选取的行会作为只含这些行的 `diff` 发送；见 [Git](/notes/tern/guide/git/#sending-code-to-an-agent)。

## Carly

Carly 是 Tern 自带的助手。连按两次 ⌘（PC 上连按两次 Ctrl），或选择
**Ask Carly…**，向她提问。她运行在你 omp 的登录之上，可以切换标签页、打开文件、启动 agent，并在 canvas 块上作画。

- **New Carly block** 把你与她的对话作为聊天打开，包括更早的消息。
- **Carly: New conversation** 重新开始。
- **Carly: Scheduled tasks** 列出你让她安排的提醒和检查。
- 在她的输入框或 Carly 块的输入框中按住 Space 可听写。你说的话填入输入框，若达到两个或更多词，松开即发送；轻点一下仍输入一个空格。它使用 omp 的语音转文字（omp 设置中的 `stt.enabled`），在她语音关闭时可在桌面窗口中使用。

Settings › Carly 设置她的模型、她的记忆（她在每次对话开始时读取、并随学习不断写入的 Markdown 文件）、她的声音，以及她执行心跳检查清单的频率。
在手机或浏览器上把模型留空可使用主机的 Carly 模型。若主机没有选择模型，Carly 使用 `@smol`。
