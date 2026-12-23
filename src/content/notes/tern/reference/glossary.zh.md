---
title: "术语表"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/glossary"
published: true
---

这些页面用到的术语，按字母顺序排列。每一条说明该术语在插件 SDK 中的含义，
并链接到深入讲解它的位置。

| 术语 | 含义 | 参见 |
| --- | --- | --- |
| Action | 键位映射可以运行的一个名字：内置命令 id（`new_tab`）、仅键位映射可用的动作（`palette`、`goto_tab:3`）、视图 chord（`editor.toggle_comment`），或插件动作（`plugin.<plugin>.<id>`）。`tern.bind` 把 chord 绑定到动作；状态段在点击时运行一个 | [内置动作](/notes/tern/reference/actions/) |
| `available` | 窗口命令的可选谓词，每次面板列出行时都会调用；返回假值则隐藏该行。预算 4 ms | [窗口 API](/notes/tern/reference/api-window/#terncommand) |
| Block | 程序为 Lua 的窗格：由插件的 host 半定义的一种 block 类型，通过面板、"打开方式"、路由决策、`cx:new_block` 或工作区启动。它与 shell 一样存放在守护进程的窗格表中，并通过 surface 协议绘制 | [Block](/notes/tern/guides/blocks/)、[Host API](/notes/tern/reference/api-host/#ternblockdefine) |
| Block cx | 每个 block 处理器收到的 `cx`：各效果加上 `pane`、`cwd`、`cols`、`rows`、`render`、`save`、`exit`、`frame`、`blob` | [Host API](/notes/tern/reference/api-host/#block-cx) |
| Block type | 一个 `[[blocks]]` 声明加上它的 `tern.block.define` 实现 | [清单参考](/notes/tern/reference/manifest/#blocks) |
| Budget | 一次进入 Lua 的调用的时间上限：host 上为 2 s，窗口内为 50 ms，chrome 格式化器和 `available` 为 4 ms。超出预算的调用会失败，其 hook 随之暂停 | [运行时、预算与 JIT](/notes/tern/concepts/runtime/#budgets) |
| Catalog | 一个 host 的插件以数据形式提供的一切：每个插件的 id、名称、版本、状态、block 类型、lens 规则和拼接后的样式，以及插件文件夹的问题。host 把它发给每个窗口、iOS 和 web 标签页，使它们无需运行 Lua 就能列出 block 类型并做出 lens 认领 | [架构](/notes/tern/concepts/architecture/#the-catalog) |
| Chord | `tern.bind` 和 `keys` 拼写的一个按键组合（`cmd+shift+h`），或这样一串组合（`ctrl+a>c`） | [内置动作](/notes/tern/reference/actions/#chords) |
| Chrome | 窗格周围的那一圈窗口元素：标签标题、窗口标题、widget 栏。插件用格式化器、widget 和 CSS 来塑造它 | [Chrome 与样式](/notes/tern/guides/chrome/) |
| Claim | 一个 lens 决定接管某条命令行，仅由清单里的 `match` glob 做出：按 id 取第一个 Ready 的插件，再取它在清单顺序中第一个 glob 能匹配 `program args…` 的 lens。认领是声明式的，因此每个副本都会得出相同的决策 | [清单参考](/notes/tern/reference/manifest/#match-patterns) |
| Command | 面板中的一行。内置命令有 id（`split_right`）；插件用 `tern.command` 注册自己的命令，命名为 `plugin.<plugin>.<id>` | [窗口 API](/notes/tern/reference/api-window/#terncommand)、[内置动作](/notes/tern/reference/actions/#commands) |
| Context | 一个 VM 运行在哪一半：`tern.context` 是 `"host"` 或 `"window"`。每个 context 有各自的成员 | [API 参考](/notes/tern/reference/api/#contexts) |
| cx | 传给处理器的 handler 上下文对象：effect cx、block cx 或 window cx，取决于调用方。窗口的 `cx` 只在收到它的那次调用期间有效 | [API 参考](/notes/tern/reference/api/#contexts) |
| Daemon | 会话守护进程：每用户一个的进程，拥有本机这些机器上的窗格并运行各插件的 host 半。窗口连接到它 | [架构](/notes/tern/concepts/architecture/#where-each-half-runs) |
| Data folder | `<state>/plugin-data/<id>/`，由插件的两半共享：`tern.plugin.data`、`TERN_PLUGIN_DATA`，`kv.json` 的家 | [包与清单](/notes/tern/concepts/packages/#the-data-folder) |
| Decision | `tern.route.open` 或 `tern.route.link` 的处理器为接管一次打开或链接而返回的内容：`{block = kind, args?}`、`{url = …}`、`{path = …, how?}` 或 `{handled = true}`；`nil` 表示放弃接管 | [窗口 API](/notes/tern/reference/api-window/#route-decisions) |
| Disabled | 插件状态之一：被 `plugins` 或 `plugins_disabled` 设置关闭。它不加载任何内容，也不认领任何命令 | [包与清单](/notes/tern/concepts/packages/#problems-and-statuses) |
| Dock, layer, main | block 视图的三个区域：`main` 是 block 本身的区域，`dock` 是其下方的一条，`layer` 在其上方 | [Host API](/notes/tern/reference/api-host/#view-model) |
| Effect | host Lua 向显示某个窗格的窗口发起的请求：一条 toast、一次打开，或一次剪贴板复制。Effect 以数据的形式从 host 传到各窗口 | [Host API](/notes/tern/reference/api-host/#effect-cx) |
| Effect cx | lens 的 `open` 和 `event` 以及 host 事件处理器的 `cx`；它只有 `toast`、`open` 和 `copy` | [Host API](/notes/tern/reference/api-host/#effect-cx) |
| Entry | 一个 context 在加载时运行的 Luau 文件：清单里的 `host` 或 `window` | [清单参考](/notes/tern/reference/manifest/#host-window) |
| Event | `tern.on` 订阅的通知。host 事件（`command_finished`、`pane_exited`，……）和窗口事件（`focus`、`tab_created`，……）是各自独立的两套 | [事件](/notes/tern/reference/events/) |
| Failed | 插件状态之一：其入口在加载时抛出异常或触发了预算，或者没有把某个已声明的 block 或 lens 定义出来 | [错误](/notes/tern/reference/errors/#load-failures) |
| Formatter | 计算 chrome 文本的纯窗口函数：`tern.chrome.tab_title`、`window_title` 或 `status`。它收到一个小的输入表，没有 `cx`，预算 4 ms，其结果按输入缓存，直到 `tern.chrome.refresh()` 或一次重载 | [窗口 API](/notes/tern/reference/api-window/#chrome-formatters) |
| Frame | block 发送的一批 surface 协议操作：两个视图之间的差异，或 `cx:frame` 给出的原始操作。超过 64 KiB 的 frame 会被分块 | [Host API](/notes/tern/reference/api-host/#view-model) |
| Glob | 带 `*`（任意一段）和 `?`（一个字符）的模式。lens 的 `match` glob 对命令区分大小写；block 的 `files` glob 对文件名不区分 ASCII 大小写 | [清单参考](/notes/tern/reference/manifest/#match-patterns) |
| Half | 插件两个部分之一：host 半（`host.luau`）和窗口半（`window.luau`）。它们通常运行在不同进程中，经常在不同机器上；在同一台机器上时，它们只共享数据文件夹 | [架构](/notes/tern/concepts/architecture/#the-two-halves) |
| Hook | 一次进入 Lua 的调用所运行在的名字（`pods.view`、`command <id>`、`focus`、`timer`）。它出现在失败的 toast 里，也是预算触发后暂停的单位 | [运行时、预算与 JIT](/notes/tern/concepts/runtime/#a-tripped-budget) |
| Host | Tern 在其上运行窗格的一台机器：本机，或窗口连接到的远程主机。每台 host 为自己的窗格运行自己已安装插件的 host 半 | [架构](/notes/tern/concepts/architecture/#where-each-half-runs) |
| Host half | 插件在 `host.luau` 里的那部分：block 类型、lens、host 事件、spawn 过滤器、`tern.pane`。它运行在运行窗格的 host 的一个 worker 里 | [Host API](/notes/tern/reference/api-host/) |
| How | 文件或 block 打开的位置方式：`default`、`beside`（或 `split`）、`below`、`tab`、`replace`、`over`、`preview` 或 `glimpse` | [窗口 API](/notes/tern/reference/api-window/#route-decisions) |
| Kind | 一种 block 类型的全名，`<plugin>.<block>`（`k8s.pods`）。路由决策、`cx:new_block` 和 `launch.block` 接受它 | [包与清单](/notes/tern/concepts/packages/#ids-and-names) |
| Launch | 描述新窗格运行什么的表：`cwd`、`command`，或带 `args` 的 `block` | [窗口 API](/notes/tern/reference/api-window/#launch) |
| Lens | 插件对一条命令输出的原生视图。清单里的 glob 认领该命令；host 半的 `open`、`line`、`finish` 和 `view` 把捕获的行变成显示在 lens block 中的视图 | [命令 Lens](/notes/tern/guides/lenses/)、[Host API](/notes/tern/reference/api-host/#ternlensdefine) |
| Lens block | shell 窗格中持有被认领命令的原始输出并显示其 lens 视图的 block；Raw 显示输出本身 | [架构](/notes/tern/concepts/architecture/#lenses-declarative-claims-views-out-of-band) |
| Lens id | `plugin.<plugin>.<lens>`；lens block 的角色是 `lens.` 加上它 | [包与清单](/notes/tern/concepts/packages/#ids-and-names) |
| Lens state | lens 的 `open` 返回的值，由 worker 为每个插件保存最近 256 次捕获，并在 rehydration 时重建 | [Host API](/notes/tern/reference/api-host/#lens-state-and-rehydration) |
| Link | 插件文件夹中名为 `<name>.path` 的文件，指向别处的一个包目录；由 `tern plugin link` 写出。另指：在窗格中被点击的超链接，`tern.route.link` 可以接管它 | [命令行](/notes/tern/reference/cli/#tern-plugin-link) |
| Manifest | `plugin.toml`，schema 1 | [清单参考](/notes/tern/reference/manifest/) |
| Node | 视图的一个元素：`{k = kind, p = props, c = children}`，用 `tern.ui` 构建 | [UI 构建器](/notes/tern/reference/ui/#nodes-and-spans) |
| Override | 先于内置命令运行的窗口处理器（`tern.override`）；返回真值则跳过内置命令 | [窗口 API](/notes/tern/reference/api-window/#ternoverride) |
| Package | 一个含 `plugin.toml` 的目录，以及它的入口、样式和模块 | [包与清单](/notes/tern/concepts/packages/) |
| Paused hook | 其调用触发了预算的 hook：此后该 VM 里对它的调用被跳过 5 s，反复触发则更久（最长 5 分钟），或直到一次重载 | [运行时、预算与 JIT](/notes/tern/concepts/runtime/#a-tripped-budget) |
| Plugin order | 按 id 排的插件顺序，同一插件内按注册顺序。插件要轮流参与的一切（override、路由、格式化器、spawn 过滤器、认领、窗口事件）都按这个顺序运行 | [生命周期与重载](/notes/tern/concepts/lifecycle/#loading) |
| Plugins folder | `<config>/plugins/`（`tern plugin dir`），或在 iOS 上是"文件"应用中的 Tern › Plugins | [包与清单](/notes/tern/concepts/packages/#the-plugins-folder) |
| Problem | 插件文件夹中不是可用插件的条目，附带原因 | [错误](/notes/tern/reference/errors/#plugins-folder-problems) |
| Ready | 插件状态之一：已加载并运行中 | [包与清单](/notes/tern/concepts/packages/#problems-and-statuses) |
| Region | 参见 Dock, layer, main | |
| Rehydration | worker 丢失某个 lens block 的状态后（重载、守护进程重启、被驱逐）重建它：host 在处理该 block 的事件之前，通过 `open`、`line` 和 `finish` 重放该 block 保存的命令和原始输出 | [生命周期与重载](/notes/tern/concepts/lifecycle/#lens-rehydration) |
| Reload | 丢弃一个 context 的所有 VM 并重新加载每个插件，在插件文件夹发生变化、`tern plugin reload` 或偏好设置之后。运行中的 block 从它们最后一次 `save` 重新启动 | [生命周期与重载](/notes/tern/concepts/lifecycle/#reloading) |
| Reopen filter | host 的 `reopen` 事件：一个同步处理器，可以指定代理聊天会话再次打开时使用的命令（守护进程重启之后，或在 fork 中），比如沙箱包装器，每个插件最多等待 50 ms | [事件](/notes/tern/reference/events/#the-reopen-filter) |
| Replica | 一个窗格屏幕的一份副本：守护进程的、每个已连接窗口的、iOS 的、web 标签页的。只有 host 运行 Lua；副本从 catalog 学到认领，从 host 学到视图 | [架构](/notes/tern/concepts/architecture/#lenses-declarative-claims-views-out-of-band) |
| Role | 节点或 block 为 CSS 暴露的一个字符串：节点的 `role` prop 变成 `data-role`；lens block 的角色是 `lens.plugin.<plugin>.<lens>`；插件 block 的 surface 携带 `data-surface="plugin.<plugin>.<block>"` | [Chrome 与样式](/notes/tern/guides/chrome/) |
| Route | 在 Tern 打开文件（`tern.route.open`）或处理被点击的链接（`tern.route.link`）之前先咨询的窗口处理器；第一个决策胜出 | [路由打开与链接](/notes/tern/guides/routing/) |
| Segment | `tern.chrome.status` 格式化器向 widget 栏的 Plugin segments widget 添加的一项：文本、可选图标、色调和点击动作 | [窗口 API](/notes/tern/reference/api-window/#ternchromestatus) |
| Session | 窗口中一组有名字的标签页，如 `cx.session` 所读取的那样；一个窗口可以容纳多个 | [布局与工作区](/notes/tern/guides/layout/) |
| Sheet | 窗口层叠中的一张全局样式表：插件的清单样式（`plugin:local:<id>:styles`）、一张 `tern.css` 样式表（`plugin:local:<id>:<name>`），或远程主机的插件样式（`plugin:<host>:<id>:styles`） | [Chrome 与样式](/notes/tern/guides/chrome/) |
| Span | 节点中一段有样式的文本：`{t = text, s = style?}` | [UI 构建器](/notes/tern/reference/ui/#spans) |
| Spawn filter | host 的 `spawn` 事件：一个同步处理器，可以在进程窗格启动之前改写其程序、参数、目录和环境，每个插件最多等待 50 ms | [事件](/notes/tern/reference/events/#the-spawn-filter) |
| State | block 的一个值，由 `init` 返回，传给每个处理器，通过 `save` 持久化；或一次 lens 捕获的值，由 `open` 返回 | [Host API](/notes/tern/reference/api-host/#blockdef) |
| Status | Ready、Disabled 或 Failed；两半各自维护自己的状态 | [生命周期与重载](/notes/tern/concepts/lifecycle/#the-catalog-and-statuses) |
| Surface | 窗格屏幕的 structured-view 层，block 和 lens block 绘制于其中，通过 surface 协议 | [构建视图](/notes/tern/guides/views/) |
| Tone | 面向 span、徽章、行和分段的一种语义颜色名：`accent`、`success`、`warning`、`error`、`info`、`muted`，…… | [UI 构建器](/notes/tern/reference/ui/#nodes-and-spans) |
| View | block 的 `view` 或 lens 的 `view` 返回的内容：对 block 是各区域的节点，对 lens 是一个节点 | [构建视图](/notes/tern/guides/views/) |
| VM | 一个 Luau 虚拟机：每台 host 上（在其 worker 中）每个插件一个，每个窗口中每个插件一个。经过沙箱隔离，256 MiB，有预算。VM 之间除数据文件夹外不共享任何东西 | [运行时、预算与 JIT](/notes/tern/concepts/runtime/#the-vm) |
| Widget | 沿窗口底部一行 widget 栏上的一项，由用户摆放和设置样式；插件用 `tern.chrome.widget` 提供自己的 widget，命名为 `<plugin>/<id>`，可以来自其窗口半，也可以来自其 host 半（在 host 上渲染，显示在每个已连接的窗口中） | [Chrome 与样式](/notes/tern/guides/chrome/#widgets) |
| Window cx | 命令、绑定、override、路由、窗口事件、窗口定时器、进程和 fetch 回调的 `cx`：`session`、`layout`、`run`、`open`、`new_block`、`command`、`toast`、`copy` | [窗口 API](/notes/tern/reference/api-window/#window-cx) |
| Window half | 插件在 `window.luau` 里的那部分，在每个 Tern 窗口的 UI 线程上运行：命令、绑定、override、路由、格式化器、CSS、窗口事件、布局 | [窗口 API](/notes/tern/reference/api-window/) |
| Window key | 在守护进程中命名一个窗口的会话的键：第一个窗口是 `""`，其余是 `"2"`、`"3"`，……窗格和窗口半的进程把它看作 `$TERN_WINDOW_KEY`，窗口处理器用 `cx:window_key()` 读取它，`tern inspect` 在每个客户端的 `conn` 旁边列出它，`tern` 命令用 `--window` 选择一个（第一个窗口用 `--window ""`）。host 效果发往拥有该窗格的 window key 的每个窗口 | [命令行](/notes/tern/reference/cli/#common-behavior) |
| Worker | host 在其上运行一个插件的 host 半的线程，带自己的 VM。多个 worker 并行运行；每个 worker 逐个处理自己插件的请求、事件和回调 | [架构](/notes/tern/concepts/architecture/#host-workers) |
| Workspace | 窗口半用 `cx.layout` 构建的一个标签页布局，通常来自 `window_start` | [布局与工作区](/notes/tern/guides/layout/#workspaces) |
