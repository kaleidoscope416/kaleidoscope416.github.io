---
title: "Control 命令"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/control"
published: true
---

Control 命令通过 `tern ctl` 检查并驱动一个运行中的 Tern 窗口或无头服务器。可以用
它们检查插件 UI、检查应用状态、不重新构建就重设窗口样式，或测量渲染。与普通场景
命令不同，大多数检查立即应答，而不是等待动画稳定。

## 连接与应答

| 命令 | 作用 |
| --- | --- |
| `tern serve [--control <endpoint>] [--out <dir>]` | 启动一个无头 control 服务器。 |
| `tern --control <endpoint> [ARGS]` | 打开一个带 control 端点的桌面窗口。 |
| `tern ctl [--control <endpoint>] <command...>` | 发送一行并打印其 JSON 应答。 |
| `tern ctl [--control <endpoint>] --file <scenario>` | 通过同一个连接发送每个非空、非注释行，等待应答后再发送下一行。 |

端点是一个套接字路径，或 `127.0.0.1` 上的数字 TCP 端口。端口 `0` 让服务器自选一个
空闲端口。默认值在 Unix 上是 `/tmp/tern.sock`，在 Windows 上是用户临时目录中的
`tern.sock`。Windows 套接字端点要求 Windows 10 1803 或更高版本。可以有多个客户端
连接；命令一次执行一个。

在 Tern 窗格中，不带 `--control` 的 `tern ctl` 不需要端点：会话守护进程会把每行
中继到本机显示该窗格的 Tern 窗口，由该窗口在自己身上运行它（包括 `state`、world
命令和 `quit`），并像端点一样应答。没有这样的窗口时（该窗格只由另一台机器上的窗口
显示，或其窗口已关闭），应答为 `{"ok":false,"error":"…"}`。窗格中的
`tern ctl --control <endpoint>` 仍然送往该端点。

线路协议是一行命令加一行 JSON 应答：

- 无结果：`{"ok":true}`。
- 对象结果：其字段合并进 `{"ok":true,...}`。
- 其他任何结果：`{"ok":true,"value":...}`。
- 失败：`{"ok":false,"error":"..."}`。

`--file` 打印每条命令及其应答的前 400 个字符，并在第一次不成功的应答处停止。
底层应答不会被截断。harness 等待和应用命令的稳定节奏支配着文件的执行；检查命令不
额外增加等待。`tern shot` 不接受仅限 control 的命令。

Control 语法与[场景语法](/notes/tern/scripts/#syntax)不同：`dump`、`tree` 和 `webreports` 将
整行剩余部分作为选择器，不移除引号。`webcall` 将第一个 `{` 之前的内容作为其选择器，
并将其余部分解析为 JSON。`css` 将第一个词作为表名，该行其余部分作为路径，路径可以
包含空格。不要给这些参数加脚本引号或末尾注释。

## 检查窗口

| 命令 | 作用 |
| --- | --- |
| `dump [<selector>]` | 返回截图布局 JSON：元素路径、框与计算出的几何信息；选择器将其限定为有几何信息的匹配项。 |
| `tree [<selector>]` | 返回可见元素树，或带文本、值、焦点和 web 视图地址/标题的可见匹配项。 |
| `pick <x> <y>` | 返回视口上一个点处的元素及其几何信息和相关样式。 |
| `state` | 返回 Tern 的应用状态。 |
| `stats` | 返回时钟、帧数、文档尺寸、视口/缩放、指针、解析后的光标、动画、插入符、下一个定时器、发出的拖动和 web 视图。 |
| `layers` | 按绘制顺序返回 `count` 和 `layers`，包含深度、边界、不透明度、变换、裁剪、遮罩、滤镜和背景效果。 |
| `a11y` | 返回以窗口为根的辅助功能树。 |
| `menus` | 返回原生菜单栏、Dock、托盘和打开的上下文菜单行。 |
| `system` | 返回系统集成状态和最近的一次性请求。 |

坐标和辅助功能边界使用视口 CSS 像素。`pick` 恰好接受两个数字。无效选择器会使应答
失败。裸命令拒绝参数；带参数的 `a11y` 改为执行一个 harness 辅助功能动作，见
[Harness Commands](/notes/tern/scripts/harness/)。

辅助功能节点有 `id`、`role`，以及可选的 `name`、`description`、`value`、
`placeholder`、`states`、`level`、`posinset`、`setsize`、`bounds`、`actions` 和
`children`。空字段和文本域的文本运行被省略。菜单动作包含 id、标签、启用/勾选状态
和快捷键；子菜单包含 `items`。`system` 包含对话框、通知、角标、进度、标题、已编辑
/代表文档、最近文档、快捷键、睡眠、安全输入、强调色、显示器、密钥和请求日志。无头
的系统集成是模拟的；检查它们不会应答对话框。

这些快照描述的是 UI 与宿主状态，而不是单独的 Tern `state` 字段。例如，用 `stats`
看指针或发出的拖动，用 `menus` 看原生菜单，用 `system` 看待处理的对话框。

### Tern 状态字段

`state` 将这些顶层字段合并进成功的应答。已关闭或未激活的功能可能为 `null` 或空。

| 字段 | 描述 |
| --- | --- |
| `tabs`, `focused`, `panes`, `sessions`, `decks`, `tabs_out` | 标签页、焦点终端、窗格网格尺寸和会话/导航布局。 |
| `palette`, `palette_scope`, `find`, `menu`, `picker`, `pane_drag`, `focused_element` | 打开的导航 UI、搜索和元素焦点。 |
| `theme_dark`, `theme_light`, `theme_preview`, `theme` | 选择的主题与预览。 |
| `layout`, `tab_orientation`, `tab_badges`, `pane_headers` | 窗格与标签页的呈现。 |
| `widgets` | 组件栏：其 `ids`、是否 `shown`、其编辑器是否在 `editing`。 |
| `material`, `opacity`, `blur`, `hud`, `density`, `gaps`, `viewport`, `csd` | 窗口外观、视口和装饰：`hud` 是显示中的 HUD 面板名（`glass`、`gaps`），`gaps` 是窗格卡片的 `pane` 和 `edge` 间距（px）。 |
| `font`, `ui_font`, `font_family`, `face`, `faces` | 终端和界面字号、请求的字体族，以及按样式解析出的字形。 |
| `inbox`, `hosts`, `prefs`, `peek`, `pips`, `pip_commits`, `files` | 各功能的状态。 |
| `file_blocks`, `task_manager_blocks`, `screen_blocks`, `sqlite_blocks`, `board_blocks`, `profile_blocks` | 各类块的状态。 |
| `quicklook`, `lightbox`, `term_link`, `account`, `screen_effect` | 预览、链接、Stencil 账户和屏幕效果状态。 |
| `git_blocks`, `notebook_blocks`, `carly` | 仅限桌面的块与助手状态；Web 和 iOS 上不存在。 |
| `update` | 更新状态；iOS 上不存在。 |

`focused` 包含窗格 id、标签、工作目录、git 状态、正在运行的命令、忙碌状态、上一次
命令/状态、退出/错误状态、提示符就绪情况和选中的终端文本。`viewport` 反映调整大小；
CSS 补丁、性能剖析和 web 调用没有专门的 Tern 状态字段。

## 桌面宠物（Clawdi）

在 Tern 窗格中使用这些命令，或对运行中的桌面 Tern 窗口使用
`tern ctl --control <endpoint>`。它们在 macOS、Windows 和 Linux 上可用，但
`tern serve` 中不可用（`clawdi help` 除外）。它们不要求 `target clawdi`。

| 命令 | 作用 |
| --- | --- |
| `clawdi help` | 列出可用命令。 |
| `clawdi show` / `clawdi hide` | 显示或隐藏 Clawdi 并保存该偏好。 |
| `clawdi state` | 报告 `visible`；显示时还报告窗口 `frame`、其本地 `catRect`、`skin`、`petSize` 和当前行为。矩形为 `[x, y, width, height]`。 |
| `clawdi move <x> <y>` | 在桌面点坐标中移动静卧宠物方块的左上角，y 向下增大。它会让宠物保持在最近显示器的可用区域内。在 Wayland 上，合成器可能限制只能放在当前输出上。 |
| `clawdi reset-position` | 让宠物回到主显示器上的默认位置。 |
| `clawdi shape cat` / `clawdi shape flower-claude` | 选择 Cat 或 Flowery Claude。 |
| `clawdi size <points>` | 更改宠物大小（20–400 点）。 |
| `clawdi preset <id>` | 为 Cat 应用一个毛色预设，例如 `brown-tabby` 或 `calico-cat`。 |
| `clawdi yawn [<seconds>]` | 在空闲时播放一个打哈欠动作（默认 1.5 秒）。 |
| `clawdi react jump\|tilt\|pop\|shake\|none` | 播放一个身体反应；`none` 会竖起耳朵。 |
| `clawdi stretch` / `clawdi sleep` / `clawdi wake` / `clawdi shake` | 伸展、模拟一段空闲时间、唤醒，或提示进入狩猎蹲姿。 |
| `clawdi speak <text...>` | 显示一个持续四秒的气泡。 |
| `clawdi demo complete\|ask\|plan\|knead\|edit\|all` | 预览一种反应，或按顺序播放全部五种，不启动 agent。 |
| `clawdi demo edit [flight <seconds>] [rise <fraction>]` | 预览一个飞行编辑药丸，可选飞行时间（0.1–10 秒）和高度（0–2 倍宠物高度）。 |

先显示 Clawdi，再发送动作。命令应答之后动画仍在继续。如果 Clawdi 正在伸展，
移动设置的是它之后返回的位置。如果保存的位置会在 Clawdi 重新打开时让它落到屏幕
之外，它会改回主显示器。

```sh
tern ctl clawdi show
tern ctl clawdi move 120 180
tern ctl clawdi shape cat
tern ctl clawdi size 40
tern ctl clawdi yawn
tern ctl clawdi demo all
```

## CSS 补丁

| 命令 | 作用 |
| --- | --- |
| `css` | 列出 `sheets`，包含 `name` 和 `rules`，按层叠顺序。 |
| `css <name> <path>` | 读取一个 CSS 文件并替换同名表，或追加一个新补丁。 |
| `css <name>` | 丢弃该名称的每个表，包括内置表。 |
| `css reload [<dir>]` | 重新读取每个表的文件，并换入其中变化了的。 |

`tern ctl` 发送的路径为绝对路径，按其运行目录解析；在原始连接上，相对路径按运行中
应用的工作目录解析。`css reload` 会从 `<dir>` 或其父目录中找到内置表文件（它在
Tern 源码树中的路径，只有开发者构建才记录它），所以要在检出目录内运行
`tern ctl css reload`。它应答 `reloaded`（每个表附其 `errors`）、`failed`（无法
读取的文件）和 `unchanged` 计数。

替换表保持其层叠位置；新表排在最后，在与早先规则特异性相同时胜出。加载应答包含
`sheet`、`rules` 和 `errors`（`file`、`line`、`column`、`message`）。无效的 CSS
规则被丢弃，但其余规则仍然生效：解析错误不会使应答不成功；文件不可读则会。丢弃
应答包含 `dropped`。成功的补丁会调度一个活动帧或绘制一个无头帧；它不等待动画结束。
检查补丁用 `css` 或 `dump`，不用 `state`。

## 测量帧与轨迹

| 命令 | 作用 |
| --- | --- |
| `perf` | 返回自上次重置以来的帧计时。 |
| `estimate-frame-costs` | 为无头 DevTools 截图使用可复现的帧成本估算。`perf on` 仍然测量真实计时。 |
| `devtools open quiet` | 打开 DevTools，Console 中不出现信息级和调试级进程日志。警告、错误和 REPL 输出仍然出现。 |
| `perf on` | 开始一次新的采集，可用时附带 GPU 时间戳。 |
| `perf off` | 停止无头计时；桌面窗口保留 CPU 计时。 |
| `perf reset` | 重启现有采集。 |
| `perf mark` | 开始为 `perf since` 统计其后的帧。 |
| `perf since` | 返回自标记以来的计时，包含 `settled`。 |
| `trace` | 返回 `recording`、轨迹路径或 `null`。 |
| `trace start [<directives>]` | 开始一个进程级的 Chrome trace 并返回 `path`。 |
| `trace stop` | 结束轨迹并返回 `path`、`events` 和 `bytes`。 |

在 `perf`、`perf mark` 或 `perf since` 之前必须先用 `perf on` 启用无头计时；
`perf reset` 不会启用它。活动窗口的 `on`、`off` 和 `reset` 会重置采集并应答
`gpuTiming`；`off` 会禁用 GPU 计时。没有标记时 `perf since` 会失败。其 `settled`
在某个帧请求不再需要更多帧之前为 `null`，之后报告截至该帧累计的帧计数、时间和
工作量。它观察稳定状态，但不等待它。

trace 指令过滤被记录的 span/事件；不指定时，默认记录 Stencil span、粗粒度的 git
span 和依赖警告。例如，`trace start stencil_ui=trace,warn`。
在 `ui.perfetto.dev` 中打开得到的轨迹。在已录制时再次开始、指令无效和文件错误都会
失败；没有录制时停止也会失败。这些测量是独立的应答，不是 Tern 状态。

## 视口与生命周期

| 命令 | 作用 |
| --- | --- |
| `resize <width> <height>` | 无稳定地设置无头视口或活动窗口的内容大小。 |
| `thaw` | 恢复被 `freeze-anims` 或 `motion-at` 停止的文档时间线。 |
| `quit` | 停止无头服务器，或结束活动应用：每个窗口关闭，端点消失，进程退出。 |

`quit` 先应答 `{"ok":true}`，然后进程结束，无论由哪个窗口运行它（包括窗格中的
`tern ctl quit`）：套接字端点的文件立即被移除，因此脚本可以等待该路径消失或进程
退出。它不会只关闭一个窗口而让应用继续运行，也不像 ⌘Q 那样询问忙碌的程序或未保存
的文本。如果应用的收尾停顿，进程将在 10 秒后被杀掉，日志会说明这一点。手机应用
不会退出：`quit` 在那里失败。

`resize` 恰好要求两个数字，都至少为 1 CSS 像素。无头调整大小保持设备缩放并绘制
一帧。在 control 端点上，它指窗口调整大小，而不是 Tern 的窗格调整命令。`thaw` 是
harness 命令，不是仅限 control 的检查；它不接受参数。用 `stats` 看时间线/帧活动，
用 `state.viewport` 看视口尺寸。

下面的序列对应 bell-ripple golden；用 `ctl --file` 发送它以捕获一个被保持的效果
及其静止帧：

```text
ready
prefs search "ripples"
click ".pf-seg[aria-label=Ripples] button:nth-child(3)"
prefs close
freeze-anims
feed "goldens/fixtures/bell.txt"
motion-at 120
shot bell-held
thaw
wait 1300
shot bell-rest
stats
```

## 驱动网页

| 命令 | 作用 |
| --- | --- |
| `webcall <selector> <json>` | 调用第一个内嵌 web 视图的匹配元素中的页面；以其答案应答。 |
| `webreports <selector>` | 在 `reports` 中返回最近的驱动页面报告，最旧的在前。 |

两者都要求活动窗口；无头会话会因“无头会话不显示页面”而失败。页面缺失或选择器
无效会失败。`webcall` 实时等待原生页面的答案，使用 Tern 的 20 秒条件超时；其答案
只发给 control 客户端。`webreports` 跨页面只保留最后几百条报告。报告包括消息、帧、
对话框、选择器、下载、响应、已提交/已加载的导航和被阻止的请求。用这些应答检查调用，
不用 `state`。

JSON 对象要求 `op`。除非另有说明，可选字段可以缺失或为 `null`。未知操作、无效
名称、缺少必填字段或字段类型错误都会失败。下表列出全部被接受的操作；括号中的字段
名是可选的。

| 命令 | 作用 |
| --- | --- |
| `webcall <selector> {"op":"eval","function":<string>}` | 求值一个函数表达式；可选 `args` 数组（默认 `[]`）、`world`（`page\|isolated`，默认 `page`）和 `frame` 字符串。以 `value` 应答，JavaScript 的 `undefined` 则无值。 |
| `webcall <selector> {"op":"capture"}` | 截取一张图像；可选 `rect`（`x`、`y`、`width`、`height`）、`full`（false）、`scale`（1）、`format`（`png\|jpeg\|jpg`，默认 `png`）和 `quality`（80）。JPEG 质量取整并钳制到 1–100。以 base64 `data`、`mime`、`width`、`height` 应答。 |
| `webcall <selector> {"op":"pdf"}` | 以 base64 `data` 和 `mime` 应答。 |
| `webcall <selector> {"op":"input","events":<array>}` | 用下文的事件形式注入页面输入。 |
| `webcall <selector> {"op":"edit","action":<copy\|cut\|paste\|selectAll\|undo\|redo>}` | 执行一个页面编辑动作。 |
| `webcall <selector> {"op":"cookies"}` | 以 `cookies` 数组应答。 |
| `webcall <selector> {"op":"setCookie","cookie":<object>}` | 设置一个 cookie，要求 `name`、`value`、`domain`；可选 `path`（`/`）、`expires`（Unix 秒）、`httpOnly`（false）、`secure`（false）、`sameSite` 字符串。 |
| `webcall <selector> {"op":"deleteCookie","name":<string>,"domain":<string>}` | 删除一个 cookie；可选 `path` 默认为 `/`。 |
| `webcall <selector> {"op":"scripts","scripts":<array>}` | 替换注入的脚本：每个要求 `source`；可选 `world`（`page\|isolated`，默认 `page`）、`frames`（`main\|all`，默认 `main`）、`at`（`start\|end`，默认 `start`）。 |
| `webcall <selector> {"op":"agent"[,"value":<string\|null>]}` | 覆盖 user agent，或清除覆盖。 |
| `webcall <selector> {"op":"media"[,"value":<string\|null>]}` | 覆盖媒体，或清除覆盖。 |
| `webcall <selector> {"op":"appearance"[,"value":<dark\|light\|null>]}` | 覆盖页面外观，或清除覆盖。 |
| `webcall <selector> {"op":"dialogs","report":<bool>}` | 启用或禁用对话框报告。 |
| `webcall <selector> {"op":"dialog","accept":<bool>}` | 应答一个页面对话框；可选 `text` 提供 prompt 文本。 |
| `webcall <selector> {"op":"files"[,"paths":<array\|null>]}` | 提供选择器的路径，或取消。 |
| `webcall <selector> {"op":"downloads"[,"dir":<string\|null>]}` | 设置或清除下载目录。 |
| `webcall <selector> {"op":"allow"[,"hosts":<array\|null>]}` | 设置或清除允许的主机列表。 |
| `webcall <selector> {"op":"credentials"[,"username":<string>,"password":<string>]}` | 设置身份验证凭据；两者缺失或为 null 时清除，只提供一个则失败。 |
| `webcall <selector> {"op":"insecure","value":<bool>}` | 更改不安全连接的许可。 |
| `webcall <selector> {"op":"find","text":<string>[,"backwards":<bool>]}` | 用引擎的查找查找 `text`（不区分大小写，可循环）：不带 `backwards` 时从顶部开始新查找，带它时找上一个（`true`）或下一个（`false`）匹配；空 `text` 结束查找。返回 `{count,current}`，其中引擎统计匹配数（`current` 从 1 起或为 null），否则成功。 |

未列出结果的操作只返回成功。页面输入接受：

- `{"type":"mouse","action":"move|down|up","x":N,"y":N}`；
  可选 `button` 为 `left|right|middle`（默认 `left`），`clicks` 对 move 默认为
  0，其他默认为 1，并钳制/截断到 0–16。
- `{"type":"wheel","x":N,"y":N}`，可选 `dx`、`dy`（两者默认 0）。
- `{"type":"key","action":"down|up","key":"..."}`，可选
  `code` 和 `text` 字符串。
- `{"type":"text","text":"..."}`。

鼠标、滚轮和按键事件接受 `mods`，一个由 `shift`、`ctrl|control`、`alt|option` 和
`meta|cmd|command` 组成的数组（默认为空）。原生页面能力因平台而异；解析一次调用
并不能保证宿主支持它。页面可在 macOS、Linux 和 Windows 上驱动。在 Windows
（WebView2）上，由另一进程渲染的帧（如跨站帧）不可触及：带其 `frame` 的 `eval`
会失败，其消息也不会被报告；`credentials` 只应答 HTTP 基本身份验证。Tern 的浏览器
操作如 `snapshot` 和 `act` 不在此处接受；使用[浏览器块](/notes/tern/scripts/browser/)。

## 另请参阅

- [Scripts](/notes/tern/scripts/)：运行、fixture 与计时。
- [Harness Commands](/notes/tern/scripts/harness/)：输入、截图与时间线控制。
- [Browser Blocks](/notes/tern/scripts/browser/)：Tern 专用的浏览器驱动。
- [Debugging](/notes/tern/guides/debugging/#driving-a-window-from-a-script)：插件 UI 工作流。
