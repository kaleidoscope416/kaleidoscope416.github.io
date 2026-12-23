---
title: "握手"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/handshake"
published: true
---

程序用一条查询就能知道它的终端是否说 TSP，以及它支持什么。

## 检测

先写 `hello` 查询，紧跟一个 DA1 请求（`ESC [ c`），每个终端都会应答它：

```text
ESC _ tsp;q;{"q":"hello","v":[1],"app":"omp","ver":"14.2.0","features":["edit","undo","send"]} ESC \  ESC [ c
```

说 TSP 的终端会在 DA1 应答之前应答该查询，像任何终端报告一样出现在你的输入上。一条前面没有任何 `tsp;r` 的 DA1 应答意味着没有 TSP：保留你自己的渲染器。

| 字段 | 含义 |
| --- | --- |
| `v` | 你会说哪些协议版本。Tern 只会说 `1`：列表里缺少它的查询根本不会得到应答，于是表现为没有 TSP。 |
| `app` | 你的程序的名字。只要你的某个 surface 开着并在监听，Tern 就把该程序显示为面板所属的程序（标签页和面板菜单里的图标），即使是在命令启动之后才附加上来的窗口里。 |
| `ver` | 你的程序的版本。Tern 不使用它。 |
| `features` | 你在 v1 之外还能处理的（见下）。未知的名字被忽略。 |

每次 `hello` 都会替换上一条所说的内容：后来不带 `app` 或 `features` 的 `hello` 会清空它们。一旦你的程序离开（shell 的下一个提示符、面板进程退出、一次终端重置），Tern 会忘掉两者，且仅在你的某个 surface 开着并监听时应用它们。

程序特性：

| 特性 | 含义 |
| --- | --- |
| `edit` | 你会应用 `edit` 事件，Tern 因此可以在你的编辑器里保留原生选区（[原生编辑](/notes/tern/protocol/input/#native-editing)）。 |
| `undo` | 你会应用 `undo` 事件，Tern 因此可以在其中接管撤销键。 |
| `send` | 你会通过 composer 的正常提交路径提交 `send` 事件里提供的文本。这是一种能力而非就绪状态：目标字段还必须报告 `sendable:true`。 |
| `live-audio` | 你可以让另一台机器上的一个 Tern 为你的语音通话托管麦克风、扬声器和 WebRTC 对端（[Live Audio](/notes/tern/protocol/live-audio/)）。 |

快照会最先回放 hello，所以 `app` 名字和特性能在窗口重启后存活。

### tmux 之内

tmux 自己会立即以其面板的身份应答 DA1，且默认把每个 APC 正文当作面板标题，于是上面的探测在那里行不通。Tern 会绘制运行在 Tern 面板里的普通 tmux 的 TSP 程序，并在这样做的同时设置 tmux 会话选项 `@tern-tsp`。在 tmux 之内（`TMUX` 已设置）：

1. 运行 `tmux show-options -qv @tern-tsp`。没有输出，或者失败，意味着没有 TSP：Tern 没有绘制这个会话。
2. 在你的第一个 TSP 字节之前运行 `tmux set-option -p -t "$TMUX_PANE" allow-set-title off`。
3. 发送不带 `ESC [ c` 的 `hello`，最多等一秒等应答；没有即意味着没有 TSP。
4. 每当你停止说 TSP 时（退出时，或没有应答到来时），把标题还给面板：`tmux set-option -pu -t "$TMUX_PANE" allow-set-title`。

## 应答

```json
{"r":"hello","v":1,"term":"tern","ver":"0.4.3",
 "kinds":["col","row","card","section","rule","spacer","text","md","code","diff","ansi","math",
  "image","media","web","kv","stats","table","tree","json","badge","kbd","icon","spinner","shimmer","elapsed","progress",
  "rate","list","item","tabs","editor","input","button","status","seg","overlay","toast","rows","picker","prefs",
  "tool","checklist","agent","chart","meter","block","effort","select","switch","slider","field","otp",
  "buttons","avatar","avatars","breadcrumb","pager","empty","skeleton","calendar","date","menu","menubar",
  "nav","split","scroll","carousel","message","attachment","trace","stacktrace","shell","suggestions","questions","el"],
 "features":["blobs","settle","adopt","dock","aside","scroll","styles","flow","font","pace","tray","annotate","window","jobs","inline","hold"],
 "apc":65536,"credits":2,
 "cols":120,"cell":{"w":8,"h":17},"dark":true,"hour12":false}
```

| 字段 | 含义 |
| --- | --- |
| `v` | 终端从你的列表中挑选的版本（`1`）。 |
| `term`, `ver` | 终端及其版本：`tern`，与 `TERM_PROGRAM_VERSION` 相同的版本。 |
| `kinds` | 它绘制的每个节点 kind（[Elements](/notes/tern/elements/)）。按 kind 回退：未列出的 kind 可以用别的方式描述，或用预渲染的 `rows`。 |
| `features` | 单靠 kind 说明不了的行为（见下）。`features` 事件会更新它。 |
| `apc` | 一条消息可发送的最大正文（65536 字节）；更大的请[分块](/notes/tern/protocol/transport/#chunking)。 |
| `credits` | 你可以有多少帧未获确认（2；[流控](/notes/tern/protocol/operations/#flow-control)）。 |
| `cols`, `cell` | 面板以列数计的宽度和它的单元格像素尺寸。只有 `rows` 回退和 ANSI 宽度判断才需要它们；`resize` 事件会更新它们。 |
| `dark` | 终端当前是否显示深色外观（`theme` 事件会更新它）。 |
| `reduceMotion` | Reduce Motion 是否开启（`motion` 事件会更新它）。此时你可以去掉仅做动画的节点。 |
| `hour12` | 用户的系统读的是 12 小时制（`3:05 PM`）还是 24 小时制（`15:05`）：窗口的区域设置（macOS 的 24-Hour Time、Windows 的短时间格式、Linux 上 GNOME 或 Cinnamon 的时钟格式，否则 `LC_TIME`），即使你的程序运行在另一台机器上。用它来格式化你显示的时间（JavaScript `toLocaleTimeString` 的 `hour12`）；你自己进程的区域设置可能不知道。 |

终端特性：

| 特性 | 含义 |
| --- | --- |
| `blobs` | `b` 动词和 `blobs` 查询。 |
| `settle` | `settle` op 是有用的提示（[帧 ops](/notes/tern/protocol/documents/#frame-ops)）。 |
| `adopt` | `o` 带 `adopt:true` 会重新打开一个已关闭的 surface（[Surfaces](/notes/tern/protocol/surfaces/#open-and-close)）。 |
| `dock` | `dock` 区域吸附在面板底部（[Regions](/notes/tern/protocol/surfaces/#regions)）。 |
| `aside` | inline surface 的 `layer` 中的 `prefs` 节点停靠在面板旁边（[Regions](/notes/tern/protocol/surfaces/#regions)）。 |
| `scroll` | `scroll` op（[帧 ops](/notes/tern/protocol/documents/#frame-ops)）。 |
| `styles` | `s` 动词（[样式表](/notes/tern/protocol/theme/#stylesheets)）。 |
| `flow` | `mode:"flow"` surface（[模式](/notes/tern/protocol/surfaces/#modes)）和 `listen:false`（[打开与关闭](/notes/tern/protocol/surfaces/#open-and-close)）。 |
| `font` | `o` 可带 `font:"sans"` 以 UI 字形绘制 surface（[打开与关闭](/notes/tern/protocol/surfaces/#open-and-close)）。没有该特性的 Tern 以 mono 绘制所有 surface。 |
| `inline` | `o` 可在 `screen` surface 上带 `inline:true`，以代替你活着的 inline surface 绘制它，Tern 会把后者隐藏保存直到 screen surface 关闭（[打开与关闭](/notes/tern/protocol/surfaces/#open-and-close)）。没有该特性时，展示另一个聊天要靠替换你 inline surface 的 `main`：更老的 Tern 会把 screen surface 作为一页盖在面板上。当一个老到画不了它的 Tern 显示面板时，Tern 会省去它，而 `features` 事件会告诉你何时变化。 |
| `pace` | `stream:true` 的 `md` 会以稳定的节奏把收到的文本打出来，所以每收到一次 `append` 就发一次，而不是自己给文本定时（[Markdown](/notes/tern/elements/text/)）。`stream` 结束后，它整体显示。 |
| `annotate` | 对 `image` 的 `annotate` 操作会在这张图片上方打开 Tern 的标注器，并在画完后把画好的图片作为 `change` 发回（[指针操作](/notes/tern/protocol/input/#pointer-actions)）。没有该特性时，让 `image` 的点击留在 Tern 自己的 `zoom` 上：更老的 Tern 会把 `annotate` 当成你自己的一个操作。 |
| `window` | `picker` 可带 `window = {at, size}`：`order` 是更长列表的一个切片，Tern 整体排布它，滚动到视野时用 `range` 事件索要其余部分（[Picker](/notes/tern/elements/lists/#picker)）。没有该特性时，把整个列表放进 `order`。 |
| `tray` | `dock` 中 `role:"omp.tray"` 的 `col` 是一排叠加在 composer 上的实时卡片，Tern 自己负责它的排布、滚动、选择和键盘移动，并用 `tray.*` 操作告诉你用户要求了什么（[Tray](/notes/tern/protocol/surfaces/#tray)）。没有该特性时，换一种方式描述你正在运行的工作。当 Tern 的 Agents tray 设置关闭，或者一个老到画不了 tray 的 Tern 显示你的会话（一部尚未更新的手机）时，Tern 会省去它，`features` 事件会告诉你何时变化。 |
| `live-audio` | 仅当你的 `hello` 列出了它时才列出：Tern 把 `live-*` 查询路由到另一台机器上托管通话媒体的 Tern，并告诉你哪些可以（`audio-endpoints`；[Live Audio](/notes/tern/protocol/live-audio/)）。 |
| `hold` | `editor` 或 `input` 会在其 `hold` 里列出的按键被按住时收到 `hold` 事件，并在松开时也收到，且该键在其中永不自动重复（[按住一个键](/notes/tern/protocol/input/#holding-a-key)）。当一个老到无法上报按住的 Tern 显示面板时，Tern 会省去它。 |
| `jobs` | `dock` 中 `role:"omp.hud.jobs"` 的 `col`，位于活动行正下方，是程序正在运行的后台作业的树：`omp.hud.job` 行（空的 `omp.hud.job.hook`，Tern 在其中绘制分支；空的 `omp.hud.job.dot` 或 `omp.hud.job.dot.queued`，Tern 在其中绘制状态；然后是 `omp.hud.job.name`、`omp.hud.job.tail` 和一个 `elapsed` 的 `omp.hud.job.time`）以及一个 `omp.hud.job.more` 计数。没有该特性时，一个都不发：没有它的 Tern 会把它们画成普通行。当一个老到画不了它们的 Tern 显示面板时，Tern 会省去它们。 |
| `links` | `md` 可带 `links`，即你自己处理的链接 scheme：其中这些 scheme 的 Markdown 链接保持为链接，点击其一向你发送 `action` `link`，以目标作为 `value`，而不是打开它（[Markdown](/notes/tern/elements/text/#md)）。没有该特性时，不要依赖这样的链接：更老的 Tern 把它们画成它们的文本。当一个老到无法路由它们的 Tern 显示面板时，Tern 会省去它，`features` 事件会告诉你何时变化。 |

## 其他查询

`blobs` 询问 Tern 已有哪些 blob，于是重启后的程序只重发缺失的：

```text
→ ESC _ tsp;q;{"q":"blobs","ids":["9f86d0…","2c26b4…"]} ESC \
← ESC _ tsp;r;{"r":"blobs","have":["9f86d0…"]} ESC \
```

`ids` 是 blob 的 id，即每个 blob 字节的十六进制小写 SHA-256（[Blobs](/notes/tern/protocol/transport/#blobs)）。`have` 按你所问的顺序列出 Tern 持有的那些：在内存里，或在它磁盘上的 blob 缓存里（随后会加载）。询问本身算作一次使用：当 Tern 驱逐未被引用的 blob 时（最近最少使用的先走），你刚询问过的那些排在最后。

具备 `live-audio` 特性时，`live-offer`、`live-answer`、`live-mute` 和 `live-close` 查询驱动一次通话的媒体（[Live Audio](/notes/tern/protocol/live-audio/)）。

Tern 不应答其他任何查询：未知的 `q` 得不到应答。正文不是有效 JSON 的 `q`（或任何消息）会得到一条 `error` 事件，如 `{"ev":"error","msg":"malformed q body: …"}`。

## 不等待就启动

等待应答会让首次绘制延迟一个来回。当环境指明 Tern（`TERM_PROGRAM=tern`）且你不在多路复用器内（包括 tmux）时，你可以立即发送 `o` 和你的第一帧 `f`，按假定的 v1 能力：所有 kind、`apc` 65536 和 `credits` 2、从终端尺寸取的 `cols`，`reduceMotion` 和 `hour12` 为 false。在查询发出之前把 tty 切到 raw 输入，这样 Tern 的事件不会被 cooked tty 回显。应答到达时仍起决定作用：它的 `kinds`、`apc`、`credits` 和外观会替换这些假设。如果 DA1 应答了却没有应答查询，或一秒内没有任何应答，就关闭该 surface（`x` 带 `keep:false`），用自己的渲染器绘制。omp 就是这样启动的。

## 环境与退出开关

- Tern 为每个面板设置 `TERM_PROGRAM=tern` 和 `TERM_PROGRAM_VERSION`：在窗口里、在会话守护进程里、以及经 `tern remote` 到达的守护进程里。环境不穿越 ssh；查询可以，所以握手才是关键。
- Tern 的"Native program surfaces"设置会关闭 TSP：此时 Tern 永不应答 `hello` 并忽略每条 TSP 消息。插件的 block 和 canvas 是 Tern 自己的，继续绘制。
- `TERN_BLOB_DIR` 是 Tern 在你的程序所在机器上的 blob 缓存文件夹，用于不经 pty 交接 blob（[经 Tern 的 blob 缓存](/notes/tern/protocol/transport/#through-terns-blob-cache)）。
- screen 和 zellij 会吞掉 APC 字符串。在其中之一内不要探测。
- 在 tmux 之内，仅当会话的 `@tern-tsp` 选项已设置时才探测（[tmux 之内](#inside-tmux)）。
- `TERN_TSP=0` 是用户用来让某个程序运行自己界面的开关（`TERN_TSP=0 omp`、`TERN_TSP=0 claude`；`tern plain omp` 在任何 shell 中都这样设置）：它已设置时不要探测。[SDK](/notes/tern/protocol/sdks/) 会报告没有 TSP，Tern 的 `claude`、`codex`、`copilot` 和 `agy` 包装器自己运行 CLI 而非 Tern 的聊天，omp 绘制它的文本界面。你自己的开关也可以强制使用你的 ANSI 渲染器（omp 有 `PI_TUI_NATIVE=0`）。
