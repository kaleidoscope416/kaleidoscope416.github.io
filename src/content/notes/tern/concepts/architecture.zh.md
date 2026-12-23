---
title: "架构"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/concepts/architecture"
published: true
---

一个插件最多有两半，各自在不同的地方运行独立的 Luau VM。host 半部分运行在面板所在之处，拥有所有必须同时存在于每个窗口的东西；window 半部分在每个窗口内部运行，改变该窗口的行为。本页说明每半各运行在哪里、这个边界为何定在这里，以及块、透镜和插件目录如何跨越它。

## 两半

| | Host 半 | Window 半 |
| --- | --- | --- |
| 入口 | `host = "host.luau"` | `window = "window.luau"` |
| `tern.context` | `"host"` | `"window"` |
| 运行在 | 会话守护进程，或不依赖守护进程运行自己面板的窗口 | 本机的每个 Tern 窗口 |
| 线程 | 每个插件一个工作线程 | 窗口的 UI 线程 |
| VM | 每个插件、每个 host 各一个 | 每个插件、每个窗口各一个 |
| 拥有 | 块类型、命令透镜、面板钩子、`spawn` 和 `reopen` 过滤器、`tern.pane`、把 host 状态显示到每个所连窗口的部件 | 命令、键绑定、覆盖、路由、chrome 格式化器、Files 面板按钮、`tern.css`、窗口事件、`cx.layout` |
| 每次调用的预算 | 2 秒（部件的 `render` 为 4 毫秒） | chrome 格式化器和 `available` 为 4 毫秒，其余为 50 毫秒 |

清单至少要指明一个入口；只有一半的插件很常见。插件的两半共享其包目录和数据目录，但不共享 Lua 状态：它们运行在不同的 VM 中，通常在不同的进程里，只能通过 Tern 在两者间传递的东西通信（面板、块、效果、host 半的部件、文件和消息：window 半的 `cx.hosts:send` 可到达任何已附加 host 上的 host 半，后者的 `message` 钩子负责应答）。

块也可以附带 `ui.luau`。服务发布其模型；每个原生副本在一个仅限绘制自身 UI 的实例局部 VM 中运行该包。web 客户端则从 host 上的一个 VM 接收带键值的 UI 变更。这个包的运行不带有插件任何一半的完整权限。

## 为什么要这样分

Tern 的面板，以及每个面板屏幕的权威副本，都存放在会话守护进程里。窗口附加到守护进程并镜像这些屏幕；窗口退出后，它的面板仍继续运行。插件加到面板上的任何东西也必须活在这一侧，否则它会随着添加它的窗口一起消失，也永远到不了其他窗口、iOS 客户端或 web 标签页。这就是 host 半。

UI 状态不同：窗口的标签页、焦点、面板命令栏（palette）、键位映射、chrome 和样式表都属于该窗口，并在其 UI 线程上逐个事件地被修改。改变它们的代码必须在该线程上、窗口内部运行，并直接访问其状态。这就是 window 半，它拿到的 `cx` 正好提供这种访问。

这种划分源于上述两个事实，而不是某种 API 设计选择：host 代码从不触碰窗口，window 代码从不拥有面板内容。

## 每半各运行在哪里

| 情况 | Host 半 | Window 半 |
| --- | --- | --- |
| 附加到会话守护进程的桌面窗口 | 在守护进程中 | 在窗口中 |
| 不用守护进程运行自己面板的桌面窗口 | 在窗口进程内，工作线程上 | 在窗口中 |
| 附加到你窗口的远程主机 | 在远程主机上，其守护进程中，来自其 plugins 文件夹 | 你这边的适用于你窗口中的每个面板，包括远程的 |
| iOS 客户端 | 不运行（跳过 host 入口） | 运行，解释执行 |
| web 标签页 | 不运行（没有 Lua） | 不运行（没有 Lua） |

**守护进程。** 守护进程在启动时、恢复已保存面板之前加载本机的插件，这样恢复出来的插件块才能找到自己的块类型。每个 host 半获得一个工作线程；守护进程的事件循环从不运行 Lua。它通过通道把透镜行、块输入和面板事件交给工作线程，并在它们唤醒时应用回传的内容（面板字节、透镜视图、效果、保存的状态）。循环只在两处等待插件：`spawn` 和 `reopen` 过滤器（每个插件至多 50 毫秒，见 [Host 钩子与 Spawn 过滤器](/notes/tern/guides/hooks/)），以及加载或重载（每个工作线程在其入口运行完毕后报告；一个退役的工作线程最多有 3 秒来放手它的块）。

**不使用守护进程的窗口。** 当窗口自己运行面板时，从创建第一个面板起，它就在自己进程内启动同一套 host 运行时，使用相同的工作线程。对插件来说唯一的变化是"host"变成了那个窗口的进程。

**远程主机。** 远程主机的守护进程以守护进程运行身份的用户，从那台机器的 plugins 文件夹加载远程机器的插件。它们的块和透镜像该主机的其他面板一样出现在你的窗口里。你的 window 半是本地的：它从你的 plugins 文件夹运行，看到你窗口里的每个面板，本地和远程的都在内。把 host 半安装到它应当服务其面板的那台机器上。

**iOS。** iOS 客户端从其 Files 应用的 plugins 文件夹（见 [Packages and Manifests](/notes/tern/concepts/packages/#directories)）以解释器方式运行 window 半，并跳过 host 入口。它显示其所连主机的块和透镜视图。

**web 标签页。** web 标签页完全不运行 Lua。它仍会接收其唯一 host（即服务该页面的机器）的目录，因此它能打开同样的透镜块，显示与其他副本相同的插件块和视图，其样式来自该目录中插件清单的 `styles`。只有 window 半添加的 `tern.css` 样式表在那里缺失。

完整细分请见[支持矩阵](/notes/tern/concepts/support-matrix/)。

## Host 工作线程

每个带 `host` 入口的 host 半获得一个 OS 线程，名为 `plugin <id>`，拥有该插件的 VM。插件在 host 上做的一切都在这里运行：块处理器、透镜处理器、钩子、定时器和进程回调。一个一直循环直到 2 秒预算触发的插件，只会拖住自己的工作线程；其他插件和守护进程照常运转。

处理器通过 `cx` 排队的工作（重新渲染、保存、退出、一帧、效果、面板写入）会在处理器返回之后应用，从不在其内部应用，因此没有处理器会运行在另一个处理器之内。

## Window VM 与 `cx`

window 半在每个窗口的 UI 线程上运行，每个插件、每个窗口一个 VM。每个能改变窗口的处理器都收到一个仅限本次调用的全新 `cx`：处理器返回后 `cx`、`cx.session` 和 `cx.layout` 即失效，之后使用保存下来的 `cx` 会抛错。定时器、进程和 fetch 回调各自收到自己的新 `cx`。

窗口处理器运行期间，窗口的插件会被暂时移出该窗口。因此从处理器内部触发的内置功能（在 `new_tab` 的覆盖里调用 `cx:command("new_tab")`，或在路由里调用 `cx:open`）执行的是 Tern 自己的行为，而不会再次经过各插件。参见[命令、按键与覆盖](/notes/tern/guides/commands/)。

## 块：程序为 Lua 的面板

插件块和 shell 一样是一个守护进程面板，只是它的程序是一张 Lua 表，而不是一个进程。启动时，块打开一个角色为 `plugin.<plugin>.<block>` 的屏幕表面，并像普通程序那样使用 Tern Surface Protocol：每个处理器之后都跟着一帧对其视图的变更（标题变化时还有标题更新），写入面板的输出。由于这些字节像任何程序的输出一样经过面板：

- 附加到会话的每个窗口都会镜像该块，iOS 和 web 标签页也一样；
- 脚本能读取它，守护进程的状态文件也会像任何面板那样保存它；
- 守护进程重启后，守护进程从该块 `save` 最后返回的状态出发，在空白屏幕上重新启动它。

输入走另一条路：按键和视图事件通过面板的链路到达块的工作线程。参见[块](/notes/tern/guides/blocks/)。

## 透镜：声明式认领，带外视图

命令透镜读取 shell 命令的输出，并用原生视图取而代之。与块不同，面板的输出属于 shell，面板的每个副本（守护进程的屏幕、每个窗口的镜像、iOS、web 标签页）都解析同样的字节，并在命令开始的那一刻自行决定输出是否变成透镜块。这些副本必须得出相同的决定，否则它们的屏幕会对哪些块存在各执一词。

只有 host 运行 Lua，所以这个决定不能依赖 Lua。一条命令是否获得插件透镜，仅由清单中的 `match` glob 决定，而每个副本都从 host 的目录拿到这份清单。这就是为什么透镜的 `open` 处理器无法拒绝：当它在 host 上运行时，每个副本早已打开了块。要收紧请改用更窄的 glob。

视图也不能随面板输出传输：那条流属于 shell，在块中保持原样并被每个副本共享。因此 host 把捕获的行交给插件的工作线程，再把它产出的视图作为独立消息发给每个副本——命令运行期间每个块至多每 250 毫秒一次，结束时再发一次。副本保留块并显示原始输出，直到有视图到达；`nil` 视图让原始输出继续显示。参见[命令透镜](/notes/tern/guides/lenses/)。

## 目录（catalog）

每个 host 为自己的插件构建一个目录，并发送给每个附加的窗口（每次重载后若变化再发）。它是每个副本共享的唯一一块插件状态：

| 字段 | 用途 |
| --- | --- |
| 插件，各带 id、name、version、description、icon 和 status | Preferences › Plugins、`tern plugin list`、问题提示条 |
| 块类型（id、title、icon、`files`、`palette`） | "New *title* block" 的 palette 行、文件菜单中的 "Open With › *title*"、面板标题和图标 |
| 透镜规则（id、`match` glob） | 每个副本上的透觏认领 |
| 清单 `styles`，拼接在一起 | 远程主机的插件样式显示在你的窗口；服务主机的显示在 web 标签页 |
| 受限 UI 包和局部样式 | 从其服务模型渲染块 |
| 问题 | 不是可用插件的文件夹，及其原因 |
| `jit` | host 是否以原生代码生成运行 Luau |

只有 Ready 状态的插件才能认领命令、提供块类型或贡献样式。状态及新目录如何送达窗口，见[生命周期与重载](/notes/tern/concepts/lifecycle/)。

## 数据流

```mermaid
flowchart TB
  subgraph Host["Host: session daemon, or a window without one"]
    Worker["Worker thread per plugin<br/>host.luau"]
    Loop["Event loop<br/>panes, screens, state file"]
    Worker <-->|"in: lens lines, keys, events, hooks<br/>out: frames, views, effects, state"| Loop
  end
  subgraph Win["Each window"]
    Mirror["Mirrored screens<br/>claims from the catalog"]
    WinVM["window.luau<br/>UI thread, scoped cx"]
    WinVM -->|"layout, commands, CSS"| Mirror
  end
  Other["Web tab<br/>mirrored screens and keyed UI changes"]
  Loop <-->|"down: catalog, output, views, effects<br/>up: keys, block events"| Mirror
  Loop <-->|"catalog, output, views, UI changes and events"| Other
```

## 归属

| 事物 | 拥有者 | 存放于 | 存续 |
| --- | --- | --- | --- |
| 块类型定义 | Host 半 | 工作 VM | 直到重载 |
| 运行中的块及其 Lua 状态 | Host 半 | 守护进程面板 + 工作 VM | 重载和守护进程重启，经由 `save` |
| 透镜认领 | 清单 | 目录，存在于每个副本 | 直到清单改变 |
| 透镜捕获状态 | Host 半 | 工作 VM，每个插件最近 256 次捕获 | 按需从块的原始输出重建 |
| 透镜视图 | Host 半 | 每个副本的透镜块 | 由 host 发送 |
| 面板钩子和 `spawn` 过滤器 | Host 半 | 工作 VM | 直到重载 |
| 命令、绑定、覆盖、路由、格式化器 | Window 半 | 窗口 VM | 直到重载 |
| 插件样式表 | Window 运行时（本地）、窗口（远程主机的） | 窗口的样式级联 | 重载时重新安装 |
| `tern.kv` 数据 | 各 VM | `<state>/plugin-data/<id>/kv.json` | 全部保留 |

## 相关页面

- [Packages and Manifests](/notes/tern/concepts/packages/)：包结构与命名。
- [生命周期与重载](/notes/tern/concepts/lifecycle/)：加载、重载与重启。
- [运行时、预算与 JIT](/notes/tern/concepts/runtime/)：每半运行的 VM。
- [信任与安全](/notes/tern/concepts/security/)：每半能触达什么。
