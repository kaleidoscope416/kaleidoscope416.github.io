---
title: "块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/blocks"
published: true
---

插件块是一个窗格，其程序是你的 Lua。它像 shell 一样驻留在会话守护进程的窗格表里，所以每个窗口、iOS 应用和 web 客户端都会显示它，而且它在窗口关闭、插件重载和守护进程重启中存活。本页讲块如何定义、渲染、由按键、事件和后台工作驱动、保存与恢复，以及如何打开。

## 什么是块

块类型在清单中声明。每个运行中的块是主机上的一个窗格。带 service 的块保存：

- **状态**，你的 `init` 返回的值，保存在插件的 worker 上；
- **一个视图**，或者是你的 `view` 返回的 surface 树，或者是由你的 `model` 返回的数据驱动的独立 UI bundle；
- **一个保存值**，你的 `save` 返回的值，由守护进程与窗格一起存储。

对 `view` 块，replica 绘制主机的 surface 树并回传事件。用 UI bundle 时，原生窗口在本地运行 UI。web 客户端从主机提供的更新绘制同样的原生图元。两种情况下，块的 service 状态都留在主机上。

## 声明与定义

```toml
[[blocks]]
id = "list"
title = "Checklist"
```

块的 kind 是 `<plugin>.<id>`，对插件 `checklist` 就是 `checklist.list`。`title` 把命令面板行标注为 "New Checklist block"，并且在你的 `title` 处理器给出标题之前充当窗格标题。可选键 `icon`、`files` 和 `palette` 见 [Manifest Reference](/notes/tern/reference/manifest/)。

service 入口用 `tern.block.define(id, def)` 实现它：

| 字段 | 必需 | 调用时机 |
| --- | --- | --- |
| `init(cx, args, saved) -> state` | 是 | 块启动时，以及重载或守护进程重启后重新启动时 |
| `view(state, cx) -> {main?, dock?, layer?}` | 无 `ui` 时 | 处理器或 `cx:render()` 更新视图之后 |
| `model(state, cx) -> any` | 有 `ui` 时 | 代替 `view`；返回 bundle 的可序列化数据 |
| `title(state) -> string?` | 否 | 渲染之后 |
| `unmount(state, cx)` | 否 | 块关闭、退出或移到重载的包时 |
| `key(state, key, cx) -> boolean?` | 否 | 窗格持有焦点时的每次按键和粘贴；对没有改变任何东西的键精确返回 `false` |
| `event(state, ev, cx)` | 否 | 有人作用于视图的节点时 |
| `resize(state, cols, rows, cx)` | 否 | 窗格以单元格计的大小变化时；没有它块会自行重新渲染 |
| `save(state) -> any` | 否 | 每个处理器之后（返回 `false` 的 `key` 除外），以及 `cx:save()` 时 |

对 `view` 块，定义还控制其 surface 如何绘制（`features`，用于原生编辑和 Tern 的提示，见 [Host API](/notes/tern/reference/api-host/#blockdef)）：

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| `mode` | `"screen"` | `"inline"` 让块像终端 transcript 一样沿窗格向下生长：`main` 随窗格的 scrollback 滚动而 `dock` 停在其底部，块结束后其 `main` 作为 transcript 留在窗格里。`"screen"` 或 `"inline"` 之外的任何值在块定义时使插件失败：`tern.block.define: <id>: unknown mode "<x>" (screen, inline)` |
| `chat` | `false` | `true` 使块成为聊天：`main` 装 transcript，`dock` 装输入器，其节点用 `chatPart` 和 `composerPart` 标记（[Documents](/notes/tern/protocol/documents/)）。Tern 以用户的聊天风格绘制它，并把窗格视为 agent（Agent chip、Agents widget、`cx.agents`、Carly），当其 `features` 列出 `"send"` 时通过 `send` 事件提示它。非布尔的值使插件失败 |
| `font` | `"mono"` | `"sans"` 以 UI 字体绘制块，如同 Tern 自己的应用那样，id、路径和数字通过 span 标记和 `mono` 表格列用等宽数字，只有代码用等宽（见 [Designing Views](/notes/tern/guides/design/#typography) 和 [Surfaces](/notes/tern/protocol/surfaces/#open-and-close)）。`"sans"` 或 `"mono"` 之外的任何值在块定义时使插件失败：`tern.block.define: <id>: unknown font "<x>" (mono, sans)` |

service 加载完成时，已声明但未定义的块使插件失败。每次 service 调用都有主机的 2 秒预算。

## 客户端 UI bundle

在清单里设 `service = "host.luau"` 并添加一个带 `entry = "ui.luau"` 的 `[ui.main]` 表（带 `ui = "<name>"` 的块类型挂载另一个入口）。service 保留 `init`、`event` 和 `save`，从 `model` 返回可序列化数据，而不是从 `view` 构造 surface。入口的 `styles` 提供限制在其挂载范围内的可选 CSS。

`ui.luau` 返回一个 `mount(ui, model)` 函数以及可选的 `update(ui, model)`、`event(ui, ev)` 和 `unmount(ui)` 函数。`ui` API 写入一棵带 key 的树。更新叶子会保留其节点和交互状态。无 service 的 bundle 可以省略 `service`；其 model 以 `kind` 和 `args` 开头。

```lua
return {
    mount = function(ui, model)
        ui.el("summary", "", "p")
        ui.text("summary", model.summary)
    end,
    update = function(ui, model)
        ui.text("summary", model.summary)
    end,
}
```

交互使用本地字段、滚动和其他原生图元。`ui.bind(key, name)` 订阅一个事件：`click`、`dblclick`、`contextmenu`（副键按下、⌃-click 或触摸长按）、`pointerdown`、`pointerup`、`pointermove`、`pointercancel`、`pointerenter`、`pointerleave`、`wheel`、`scroll`、`focus`、`blur`、`focusin`、`focusout`、`keydown`、`keyup`、`input`、`submit`、`drop` 或 `dismiss`。处理器的 `ev` 携带 `key`、`ev`（名称）、`value`（字段的文本或 DOM 键名）、最内层带 key 的 `target`、`shift`/`alt`/`primary`/`secondary` 修饰键（`primary` 在 Mac 上是 ⌘，其他地方是 Ctrl）、`button`、`clicks`、相对节点角落的 `x`/`y`、`clientX`/`clientY`、滚轮 `dx`/`dy`、字段的 `anchor`/`caret`；对 `scroll`，还有偏移（`scrollLeft`/`scrollTop`，也有 `dx`/`dy`）加上可见框（`clientWidth`/`clientHeight`）和内容（`scrollWidth`/`scrollHeight`）；对指针事件还有 `pointerId`、`pointerType`（`"mouse"`、`"pen"` 或 `"touch"`）、`isPrimary`、`pressure` 和 `time`。`pointermove` 每帧至多到达一次每个指针，带最新位置（`coalesced` 计入被合并进来的移动次数），且节点隐藏时从不到达；释放会先送达待处理的移动，因此滑块或拖动条停在指针松手的地方，而 `pointercancel` 则丢弃它。输入法组词期间按键事件从不触发，且 `keydown` 只观察：要接住一个键，用 `ui.shortcut(key, "shift+down", "extend")` 认领一个组合键。它只在焦点位于该节点内时计数，并以 `ev.ev == "shortcut"` 到达，动作作为 `value`；文本字段保留其编辑键，Tab 始终移动焦点。给它一个标签，`ui.shortcut(key, "cmd+k", "clear", { label = "Clear", category = "Log" })`，命令面板和 Settings › Keyboard 会在焦点位于该节点内时连同其按键列出它；在那里选择它会发送同一个事件。该范围之外不认领任何东西。
`ui.follow(key)` 让一个滚动日志在其增长时保持在末尾，直到用户回滚，并在他们回到末尾后恢复（`ev.ev == "follow"`，`value` 为 `"1"` 或 `"0"`，报告每次变化）；`ui.scroll_into_view(key, "nearest")` 把 bundle 的任何元素带进视野。
`ui.canvas(key, items)` 在 `clip` 和 `transform` 组内、以节点框的 CSS px 绘制矩形、路径、文字和图片。图片是 UI 入口声明的那一种（`[ui.<name>] images = ["logo.png"]`，PNG），以其文件主干命名；不抓取任何东西。点击命名的区域发送 `hit`，指针下的区域在变化时发送 `hover`，画布上的指针和滚轮事件把该区域作为它们的 `value` 携带。
`ui.slider(key, { label = "Zoom", steps = { "50%", "100%", "200%" }, value = 1 })` 让一个空节点成为这些步骤上的原生滑块：按下或拖动它以及 ←/→、Home 和 End 都会移动它，`ev.ev == "step"` 报告它移到的每一步，`"change"` 报告它停下的那一步（0 起，作为 `value`）。
`ui.split(key, first, grip, second, basisPoints, column)` 在三个子节点之间绑定一条分隔线；拖动在释放时报告 `ev.ev == "resize"`，带第一个窗格的分数。
`ui.menu(key, rows, { x = ev.clientX, y = ev.clientY })` 在节点下方或指针处显示一个 Tern 菜单，并只应答一次 `ev.ev == "menu"` 和所选项的 id（取消时为 `""`）；`ui.confirm(key, { title = "Delete?", confirm = "Delete", destructive = true })` 显示一个模态警告，应答 `"confirm"` 或 `"cancel"`。Tern 绘制两者，把焦点移入再移出，并处理它们的按键。
`ui.focus(key)` 在 bundle 内移动焦点，而 `ui.motion(key, { flip = 280, exit = 160 })` 让节点滑到新位置并在移除时淡出。如果你提供 `event` 处理器，就在该处理器内为 service 应处理的事件调用 `ui.send(key, name, value)`；没有处理器时，绑定的事件会被转发。service 的 `event` 钩子拿到相同的字段。

`tern.kit.view()` 在同一棵带 key 的树上声明式渲染：每次 `view.render(ui, "", nil, function(root) … end)` 声明整棵树，视图只发送变化的部分，用最少的插入移动子节点，并移除该趟遗留下来的东西，连同其绑定。`kit.el(parent, key, tag, props)` 在其父节点的 scope 内为子节点定 key（`parent.key .. "/" .. key`）；`kit.place(scope, key, parent, tag, props)` 把它定在另一个 scope 里，于是在父节点之间移动的节点保留其元素、焦点和草稿。Props 是 `class`、`text`、`icon`、`svg`、`value`（字段的文本，绝不因输入而回显）、`on`（事件处理器，首次使用时绑定，从 `view.event(ui, ev)` 调用）、`keys`（认领的组合键）、`debounce`、`drag`、`motion`、`swipe`、`layer`、`anchor`、`vlist`、`follow`（true 使滚动器停在末尾；false 松手）、`canvas`（绘制的 items，只有不同时才再次发送）、`split`（`{ first = "a", grip = "g", second = "b", bp = 4000, column = false }`，命名本趟声明的子节点；拖动的 basis 是一次回显，旧的是一次重置）、`slider`（`{ label, min, max, step, unit, value, format, disabled }`，原生绘制；step 除不尽的范围仍止于 `max`）以及 attributes。去掉 `canvas` 或 `slider`，或改变 split 的槽位或轴向，会把该节点重新画成空。`kit.memo(node, dep)` 跳过未变的子树，`kit.provide`/`kit.use` 向下传递上下文，`kit.on(node, ev, fn)` 给本趟声明的节点加处理器，`kit.slot(node)` 保留随节点退休的状态，而虚拟列表的 `row` 钩子用 `view.render(ui, rowKey, props, fn)` 渲染每行（`retire` 里是 `view.forget(rowKey)`）。同一趟里声明两次的 key 是错误。kit 的助手（`button`、`toggle`、`checkbox`、`segmented`、`tabs`、`field`、`search`、`toolbar`、`chip`、`empty`、`dialog`、`swipeActions`、`kbds`、`facts`、`detail` 等）在视图上绘制，并从 `kit.style(root, {...})` 取产品的类名。`kit.select` 在其选项上打开 Tern 的菜单并以 ↑/↓ 步进，`kit.switch` 在按下、Space 或 Return 时切换，`kit.slider` 就是那个原生滑块并以你的 model 的单位报告值，`kit.tooltip` 显示在触发器旁边（带 `hover`，在指针停留或键盘焦点时），而 `kit.table` 以 `id` 为行定 key、从其表头排序、以点击、↑/↓、Home、End 和 Return 选中；它们的处理器最后拿到事件。

`ui.after(ms, fn, owner)` 和 `ui.every(ms, fn, owner)` 调度 `fn(ui)`；`ui.cancel(id)` 停掉一个。带 `owner` key 的计时器在该节点被移除时结束，而每个计时器随实例结束。`require(name)` 按文件主干加载其入口的 `modules`，每个实例一次；模块循环或错误使该实例失效。`tern.i18n.t(key, args)` 格式化入口自己的 `locales`，否则用包的 `ui.*` 消息。
bundle 不能运行程序、发起网络请求或访问窗口 API。它只能通过 `ui.cap`、在其入口声明并经你在 Preferences › Plugins 批准的能力之下触达原生数据：`git`（`status`；带 `git.write` 的 `stage`/`unstage`）、`files`（`list`、`read`；带 `files.write` 的 `write`）、`db`（SQLite 文件的 `tables`、`rows`，只读）、`session`（`panes`）、`settings`（`get`；带 `settings.write` 的 `set`）、`clipboard`（`copy`）、`board`（`read`；带 `board.write` 的类型化编辑，针对本实例自己窗口里的一个 board 块，按窗格命名；在浏览器标签页中 board 只能读，因为显示 board 的窗口拥有其编辑）以及 `procs`。文件从窗格的目录逐个文件夹打开，不跟随符号链接（在 Windows 上，任何 junction 或其他 reparse 点；Windows 读法不同的名称，如 `CON`、`a.txt:stream` 或结尾的点，也被拒绝）。macOS、Linux 和 Windows 之外的主机拒绝文件和 SQLite 请求。SQLite 文件通过同一个受检句柄读入私有的只读快照，且在被写入时被拒绝（旁边有 `-wal` 或 `-journal` 文件、WAL 模式，或在 Windows 上有写入者把它锁定）。Git 只接受字面仓库路径，并依赖 git 自己对 worktree 之外或符号链接之后的路径的拒绝。写入和 `copy` 只发生在该实例内的一次点击、按键或 submit 之中。一切都通过实例自己的连接上的 `reply(ui, ticket, ok, value)` 应答：远程主机的窗格由那个主机的守护进程服务，后者检查自己的批准；浏览器标签页通过运行其实例的守护进程得到同样的东西。脚本错误或超出执行预算的钩子使该实例失效，而不是窗口。完整的 service 和 UI bundle 见 `longrun` SDK 示例。

### 窗口挂载

带 `window` 入口的插件可以不经窗格显示它的任何 `[ui.<name>]` 入口（`tern.ui.mount(id, { ui = "<name>", slot = … })`，默认 `main`）：在侧栏、widget 栏、popover、模态、上下文菜单或它自己的某个命令 lens 块里。window 入口提供 model 并监听 bundle 的事件。切换标签页从不隐藏窗口挂载。挂载像窗格的实例一样租用其入口已获批准的能力，其 model 的 `nativeLeaves` 在其连接上显示主机自己的终端或页面选择器；`cx.cap:embed(kind, "<mount id>", token, pane)` 与插件自己的一个挂载共享一个。

```lua
local tern = require("tern")
tern.ui.mount("queue", {
    slot = "sidebar.panel",
    model = { summary = "3 jobs" },
    event = function(ev)
        if ev.key == "clear" and ev.ev == "click" then
            tern.ui.update("queue", { summary = "No jobs" })
        end
    end,
    closed = function(reason) end,
})
tern.ui.update("queue", { summary = "2 jobs" })
```

`inline.lens` 还接受 `pane` 和插件的 `lens` id，并挂载到该窗格的 lens 的最新块中。`closed` 听到 `"dismissed"`（Escape，或在 popover 或菜单外按下）、`"detached"`（lens 块关闭）或带错误的 `"failed"`；`tern.ui.unmount(id)` 移除一个挂载而不调用它。重载插件会移除其挂载。终端和 web 叶子只授予窗格，所以窗口挂载无法嵌入它们。

要显示原生的 code、diff 或 Markdown 叶子，把其文本放进 `model.nativeLeaves[token]`，`kind` 为 `"code"`、`"diff"` 或 `"markdown"`，然后调用 `ui.embed(key, "native", token)`。`kind = "code"` 还可以设 `lang`。

一个 `"terminal"` 或 `"web"` 叶子请求一个已存在的视图，而不是在 model 里接受窗格 ID、文件路径或 URL。声明 `terminal.embed` 或 `web.embed`。用户在 Tern 里选择来源，或拥有该窗口的插件从同一连接用 `cx.cap:embed(kind, recipientPane, token, sourcePane)` 授予一个。终端授权是实时且只读的；它不向来源输入。私有 HTTP(S) web 叶子在 macOS 和 Linux 上受支持。任一窗格关闭或其连接被替换时，授权结束。

## 块的 `cx`

除 `title` 和 `save` 外的每个处理器都接收块的 `cx`。每个运行中的块有一个，所以计时器和进程回调可以保留它，但保留它既不会让块存活，也不会取消后台工作。块结束后，若该窗格中没有块在运行，`render`、`save`、`exit`、`frame` 和 `blob` 请求在应用时被忽略（`blob` 仍返回其计算出的 id）。这些检查基于窗格，而不是保留上下文的生命周期令牌。`toast`、`open` 和 `copy` 不受块存活性保护，在块结束后仍可影响窗口。

| 成员 | 含义 |
| --- | --- |
| `cx.pane` | 窗格在其主机上的 id |
| `cx.cwd` | 块启动时窗格的工作目录，或 `nil` |
| `cx.cols`, `cx.rows` | 以单元格计的窗格大小，在 `resize` 运行前更新 |
| `cx:render()` | 重新渲染：`view`、标题和 `save`，如同一个处理器之后那样 |
| `cx:save()` | 运行 `save`，且若有变化立即存储结果 |
| `cx:exit(code)` | 以退出状态 `code` 结束块 |
| `cx:frame(ops)` | 发送原始 surface 协议帧 ops |
| `cx:blob(bytes, mime)` | 发送字节（比如 `"image/png"`），并为 `image` 节点的 `blob` prop 返回 blob id |
| `cx:status(state, opts)` | 说明块在做什么（`"idle"`、`"working"`、`"blocked"`、`"done"`、`"error"`；`nil` 清除），带 `opts.msg`、`opts.kind` 和 `opts.progress`，如同程序的 OSC 7501 报告：标签页、收件箱和 Agents widget 会显示它（[Host API](/notes/tern/reference/api-host/#block-cx)） |
| `cx:toast(level, text, sub?)` | 显示该窗格的窗口里的一条 toast |
| `cx:open(target)` | 经由这些窗口的路由在其中打开一个路径或 URL |
| `cx:copy(text)` | 复制到它们的剪贴板 |

通过 `cx` 发出的请求会被排队，并在当前处理器返回之后按顺序应用，所以没有处理器运行在另一个之内。

## 渲染循环

你从不自己发送视图。在每个处理器（`init`、除非精确返回 `false` 的 `key`、`event`、`resize`）和每次 `cx:render()` 之后，worker：

1. 调用 `view`，并把结果与它上次发送的视图做 diff；
2. 如果有变化，发送一帧携带这些变化；
3. 调用 `title`，如果标题变了就发送它；
4. 调用 `save`，如果结果的 JSON 变了就存储它。

没有 `resize` 处理器的块在 resize 时运行第 1 到 3 步：视图可以读 `cx.cols` 和 `cx.rows`，但没有任何东西改变了需要保存的状态。

处理器和 `view` 发出的 `cx` 请求在这些步骤之后应用，因此从 `view` 发出的 `cx:frame` 跟在其变化的那帧之后：它的 ops（一个 `reveal`、一个 `focus`）可以点名这次渲染添加的节点。

所以模型是：在处理器里修改 `state`，返回，视图就跟着来。抛错的处理器丢掉这次调用，被报告为一条 toast "Plugin *name*: list.key failed"，它之后的渲染仍然运行。抛错或返回畸形数据的 `view` 以同样方式被报告，屏幕上留下最后一个好的视图。

## 区域、节点 id 和 key

`view` 至多返回三个区域：

| 区域 | 位置 |
| --- | --- |
| `main` | 块的区域 |
| `dock` | 其下的一条条带 |
| `layer` | 覆盖其上的一个层，用于 sheets 和 overlay。你在里面画的东西接收点击；其余部分让点击穿透到 `main` |

省略的区域什么都不显示。每个区域的根节点就是该区域本身：Tern 把它的子节点画进窗格，并把根的 `role` prop 应用到区域元素上，但不绘制根自己的内容。让每个区域根都是一个容器，比如 `ui.col({ … })`；光秃秃的 `main = ui.text(…)` 什么也不显示。

worker 给每个节点命名，以便对视图做 diff。区域的根以该区域命名（`main`），每个子节点是 `<parent id>.<key>`，其中 `key` 是子节点的 `p.key`（字符串或数字），否则是它在兄弟中 0 起的索引：

```text
main                 ui.col({ listing })
main.items           the list, p.key = "items"
main.items.i7        an item, p.key = "i7"
main.items.i3        an item, p.key = "i3"
dock.0               the dock's first child, unkeyed
```

两个视图之间，id 和 kind 相同的节点只得到变化的 props；文本因后缀增长的文字节点得到一次 append；kind 变化替换该节点；消失、出现或移动的子节点按 id 删除、添加和移动。

key 对任何可被重排、插入或删除的东西都很要紧。无 key 时，列表的第三项无论显示什么都是 `main.items.2`，所以删除第一项会使每个 id 移位：每行都被重写，而 Tern 的视图状态（滚动位置、焦点、分区的折叠状态）留在旧位置而不是跟条目走。以稳定的东西定 key，比如条目 id，行无论移到哪里都保留其 id 和视图状态，diff 只是移动它。两个同 key 的兄弟是错误（`main.items: duplicate child key "i3"`），该视图被拒收。

id 也是视图引用自己节点的方式：列表的 `selected` prop 装有选中项的 id，事件在 `ev.id` 里报告被作用的节点。

## 按键与粘贴

块的窗格持有焦点时，按键像到达任何程序那样到达它：窗口的按键绑定先取走它们绑定的键，其余每个键都到 `key`：

```lua
key = { name = "j", text = "j", ctrl = false, alt = false, shift = false, meta = false }
```

`name` 是键：一个小写字符（`"a"`、`"+"`）或一个命名键（`"enter"`、`"tab"`、`"backspace"`、`"escape"`、`"space"`、`"up"`、`"down"`、`"left"`、`"right"`、`"home"`、`"end"`、`"page_up"`、`"page_down"`、`"delete"`、`"f1"` 到 `"f35"` 等）。`text` 是该键打出的内容，当它打出什么的时候。`meta` 在 macOS 上是 Cmd。完整列表见 [Host API](/notes/tern/reference/api-host/#key)。

一次粘贴作为一次调用到达，`name = "paste"`，`text` 装着粘贴的文本，包括换行。

`key` 的返回值决定是否跟着一次渲染。键没有改变任何东西时精确返回 `false`：worker 跳过渲染和保存，于是块忽略的键不花费任何 `view` 调用。任何其他返回（`true`，或什么都不返回）都渲染并保存。一个改变了状态然后返回 `false` 的处理器会把视图（和保存的状态）丢在后面，直到有别的东西渲染它，所以每个改变东西的分支都返回 `true`（或不返回），只有你不用的键返回 `false`。返回值不给键指路：`key` 忽略的键不会传到别处。

窗格 resize 时，`cx.cols` 和 `cx.rows` 变化，块重新渲染，所以按 `cx.cols` 布局的 `view` 无需 `resize` 处理器就能跟随窗格。有 `resize` 处理器时它先运行（按新大小重算某些东西），然后块渲染并保存；没有时只渲染。

## 来自视图的事件

带 `actions` prop 的节点在被点击时发送事件。节点上设了 `p.actions = { click = "check=7" }` 时，`event` 接收：

```lua
ev = { ev = "action", id = "main.items.i7", act = "check", value = "7" }
```

名称在其第一个 `=` 处分成 `act` 和 `value`，`mods` 列出按下的修饰键（若有）。`event` 也从要求它们的节点接收 `select`、`activate` 和 `toggle` 事件，并从复选框和单选钮接收 `change` 事件（[Forms and controls](/notes/tern/guides/views/#forms-and-controls)）。完整列表和内建动作名见 [Building Views](/notes/tern/guides/views/#actions-and-events)。

带 `window = { at = first, size = total }` 的 [picker](/notes/tern/elements/lists/#picker) 用 `ev.ev == "range"` 请求缺失的行。在 `event` 里，把范围存进块的状态：`s.first, s.last = ev.from, ev.to`。Tern 忽略 `event` 的返回值，并用该状态调用 `view`。在 `view` 里，返回的 picker 其 `items` 和 `order` 覆盖 `s.first` 到 `s.last - 1`（0 起，包括 overscan）。把 `window.at` 设为你供给的第一个索引，并让 `window.size` 保持为总数。跨窗口使用稳定的条目 id。

在 `key` 里处理 Home 和 End：移动 `selected`，并一并供给它周围的行。不要依赖第二次 `range` 来提供[上次请求的区段](/notes/tern/elements/lists/#picker)：如果你丢掉那些行，直接往回滚可能留下占位符。

`range` 请求的是数据，不是选择的改变。它可以在首次布局或 resize 时到达，而在供给的行内滚动不发送任何东西。如果你在重命名一行，把它的 id 和草稿留在块里，并在 picker 的预览中放一个带 key 的 `editor`。更新 `items` 和 `order` 而不替换那个 editor，这样把行滚出视野就不会打断输入法的组词。

## 后台更新

处理器在块发生事情时运行。要按你自己的节奏改变视图（一次轮询、一个完成的进程），从计时器、进程或 fetch 回调中修改 `state` 并调用 `cx:render()`。主机侧的计时器、进程和 fetch 回调不接收 `cx`，所以把 `init` 里的块 `cx` 保存在闭包里。

块没有 "closed" 处理器，所以后台工作必须自己发现块已不在。`tern.pane.list()` 列出主机上程序未退出的窗格，块包括在内；块的窗格不在了就停止。尽可能取消生产者，并在更新状态或发送副作用之前在完成回调里再检查一次。当你自己的代码用 `cx:exit()` 结束块时，还要在排队该退出之前设一个本地 stopped 标志：窗格列表要到处理器返回才反映排队的请求。

这个块每两秒把它的启动参数当作命令运行一次并显示输出：

```lua
--!strict
local ui = tern.ui

type WatchState = { argv: { string }, out: string, status: number?, at: number }

local EVERY_MS = 2000

-- Whether pane `pane` still runs (a block that ended is gone from the list).
local function running(pane: number): boolean
	for _, p in tern.pane.list() do
		if p.pane == pane then
			return true
		end
	end
	return false
end

local watch: BlockDef<WatchState> = {
	init = function(cx, args, _saved)
		local state: WatchState = { argv = args, out = "", status = nil, at = 0 }
		local function tick()
			if not running(cx.pane) then
				return
			end
			tern.process.run(state.argv, { cwd = cx.cwd, timeout_ms = 10000 }, function(r)
				if not running(cx.pane) then
					return
				end
				state.out, state.status, state.at = r.stdout .. r.stderr, r.status, tern.now()
				cx:render()
				tern.timer(EVERY_MS, function()
					if running(cx.pane) then
						tick()
					end
				end)
			end)
		end
		if #args > 0 then
			tick()
		end
		return state
	end,
	title = function(state)
		return if #state.argv > 0 then "watch " .. table.concat(state.argv, " ") else nil
	end,
	view = function(state, _cx)
		if #state.argv == 0 then
			return { main = ui.col({ ui.text({ ui.span("Pass the command to run as arguments", "muted") }) }) }
		end
		return {
			main = ui.col({ ui.ansi(state.out) }),
			dock = ui.row({ ui.text({
				ui.span(if state.status == 0 then "ok" else "exit " .. tostring(state.status), if state.status == 0 then "success" else "error"),
				ui.span(" · every " .. EVERY_MS // 1000 .. "s", "muted"),
			}) }),
		}
	end,
}

tern.block.define("watch", watch)
```

存活检查在每次启动进程之前、在其完成回调里、以及在计时器安排下一次运行之前进行。块自己的窗格从 `init` 运行之前就被列出，所以 `init` 里的同一检查也能通过。进程本身在池线程上运行，所以这期间 worker 仍空出来处理按键和其他块。重载会停掉旧 worker（计时器包括在内），而块的新 `init` 再次启动这个循环。

## 保存与恢复

块在两种情况下重启：插件重载把运行中的块移到新 worker，而守护进程重启把它们与会话其余部分一起恢复。两者都以相同的 `args` 和 `saved`（`save` 最后返回的值，从 JSON 解码）再次调用 `init`。别的什么都不延续：旧运行的 state 表、计时器和进程都没了，且守护进程重启后块在空白屏幕上启动。

所以凡是必须存活的东西都经过 `save`：

- `save` 返回可 JSON 化的值：表、字符串、数字、布尔、`tern.json.null`。它在每个处理器之后运行；守护进程只在 JSON 变化时存储该值，所以返回相同的值代价很低。
- 可能为空的列表用 `tern.json.array(t)` 包起来，否则空列表会编码成 `{}`。解码后的数组作为 Lua 数组回来。
- 在 `init` 里，两者都在时优先 `saved`；`args` 是启动参数，每次都会到。
- 把派生的和瞬态的数据（选择、滚动、缓存）排除在 `save` 之外，或者用默认值恢复它们。

抛错的 `init` 结束块：其错误打印在窗格里，窗格以状态 1 退出。

## 打开块

| 来源 | 方式 | `args` | 位置 |
| --- | --- | --- | --- |
| 命令面板 | "New *title* block"，对当前主机上每个 `palette` 不为 `false` 的 Ready 块类型 | 无 | 紧挨焦点窗格，或按命令面板的放置修饰符所说 |
| 文件的菜单 | Files 窗格和文件块菜单中的 "Open With › *title*"，对 `files` 通配符匹配该文件名的块类型 | `{ path }` | 紧挨焦点窗格，在该文件的文件夹里 |
| 一条路由 | 返回 `{ block = "checklist.list", args = { … } }` 的 `tern.route.open` 或 `tern.route.link` | 按给定 | 本来会打开到的地方 |
| 一个窗口处理器 | 命令、绑定或事件中的 `cx:new_block("checklist.list", args?, how?)`；返回窗格 | 按给定 | `how`，如同 `cx:open` |
| 一个布局 | 作为 `cx.layout:new_tab`、`:split` 或工作区叶子的 `launch` 的 `{ block = "checklist.list", args = { … } }` | 按给定 | 那个标签页或分栏 |

kind 是 `<plugin>.<block>`，不带 `plugin.` 前缀。窗口必须在其主机的目录中见到该 kind：其插件失败或被禁用的主机上的块类型打不开。见 [Routing Opens and Links](/notes/tern/guides/routing/) 和 [Layout and Workspaces](/notes/tern/guides/layout/)。

## 标题与退出

`title(state)` 给窗格命名（块持有焦点时也是标签页）。它在每次 `view` 之后运行；不同的字符串会被发送，`nil` 保持当前标题。在任何标题之前，窗格显示清单的 `title`。

`cx:exit(code)` 结束块：它从 worker 中移除，窗格的程序按该状态计为已退出，且任何重载都不会重启它。窗格此后表现得像任何程序已退出的窗格。把它用在会完成的块上，比如走完最后一步的向导。

## 作为聊天的块

块可以成为 Tern 视作 agent 的聊天，如同它对待 omp 那样。以 `chat = true` 定义它（Tern 以用户的聊天风格绘制它，窗格戴上 Agent chip），通常 `mode = "inline"`，以及 `features = { "edit", "undo", "send" }`。然后用 [Chat capabilities](/notes/tern/protocol/documents/#chat-capabilities) 和 [Composer capabilities](/notes/tern/protocol/documents/#composer-capabilities) 的公开部分标记它的节点：

- 在 `main` 里，transcript 为空时一张带 `chatPart = "welcome"` 的 `card`，然后每一轮一个带 `chatPart = "prompt"` 的块和一个带 `chatPart = "reply"` 的 `col`（其中的思考是带 `chatPart = "thought"` 的 `section`；`tool` 节点随它们折叠）；
- 在 `dock` 里，一个带 `composerPart = "composer"` 的 `col`，装一个 `editor` 和一个带 `composerPart = "bar"` 的行（其 `model` 部分命名模型）。

块接收提示期间把 editor 的 `sendable` 设为 true。来自 Agents widget、`cx.agents:ask` 和 Carly 的提示随后作为 `send` 事件（`ev.text`）而不是按键到达。每轮用 `cx:status("working")` 和 `cx:status("done")` 报告，这样标签页、收件箱和 Agents widget 能跟上它。

```lua
tern.block.define("echo", {
	chat = true,
	mode = "inline",
	features = { "edit", "undo", "send" },
	init = function(_cx, _args, saved) return { turns = saved or {} } end,
	view = function(s)
		local main = {}
		for i, prompt in s.turns do
			table.insert(main, tern.ui.node("col", { key = "p" .. i, chatPart = "prompt" },
				{ tern.ui.text({ tern.ui.span(prompt) }) }))
			table.insert(main, tern.ui.node("col", { key = "r" .. i, chatPart = "reply" },
				{ tern.ui.md("You said: " .. prompt) }))
		end
		local composer = tern.ui.node("col", { composerPart = "composer" }, {
			tern.ui.node("editor", { key = "draft", text = "", sendable = true }),
			tern.ui.node("row", { composerPart = "bar" }, {
				tern.ui.node("text", { composerPart = "model", text = "echo" }),
			}),
		})
		return { main = tern.ui.col(main), dock = tern.ui.col({ composer }) }
	end,
	event = function(s, ev, cx)
		if ev.ev == "send" then
			table.insert(s.turns, ev.text)
			cx:status("done", { msg = "Echoed" })
		end
	end,
	save = function(s) return s.turns end,
})
```

hello fixture 的 `echo` 块（`app/tern-plugins/fixtures/hello`）是一个更完整的版本，带思考、工具和延迟的回复。

## 完整示例：一个清单

一个从启动参数开始、把粘贴的行收作新条目、用 `j`/`k` 或方向键移动、用 Space、Enter 或点击切换、用 `d` 删除、并在重载和重启中存活的清单。

`plugin.toml`：

```toml
schema = 1
id = "checklist"
name = "Checklist"
version = "0.1.0"
description = "A checklist pane that survives restarts."
host = "host.luau"

[[blocks]]
id = "list"
title = "Checklist"
```

`host.luau`：

```lua
--!strict
-- Block `checklist.list`: launch arguments become items; j/k (or the
-- arrows) move, space toggles, d deletes, pasted lines are added, clicks
-- toggle. Items keep their ids, so reorders and deletes keep view state.

local ui = tern.ui

type Entry = { id: number, text: string, done: boolean }
type State = { items: { Entry }, sel: number, seq: number }

local function add(state: State, text: string)
	local trimmed = string.match(text, "^%s*(.-)%s*$") or ""
	if trimmed ~= "" then
		state.seq += 1
		table.insert(state.items, { id = state.seq, text = trimmed, done = false })
	end
end

local function clickable(node: Node, act: string): Node
	local p: { [string]: any } = node.p or {}
	p.actions = { click = act }
	node.p = p
	return node
end

local function counts(state: State): (number, number)
	local done = 0
	for _, item in state.items do
		if item.done then
			done += 1
		end
	end
	return done, #state.items
end

local list: BlockDef<State> = {
	init = function(_cx, args, saved)
		if saved then
			return { items = saved.items or {}, sel = 1, seq = saved.seq or 0 }
		end
		local state: State = { items = {}, sel = 1, seq = 0 }
		for _, arg in args do
			add(state, arg)
		end
		return state
	end,

	title = function(state)
		local done, total = counts(state)
		return string.format("Checklist %d/%d", done, total)
	end,

	view = function(state, _cx)
		local rows: { Entry } = state.items
		local items = {}
		for i, item in rows do
			items[i] = {
				label = if item.done then { ui.span(item.text, "del muted") } else item.text,
				icon = if item.done then "check" else nil,
			}
		end
		local listing = ui.list(items)
		local children: { Node } = listing.c or {}
		for i, child in children do
			clickable(child, "check=" .. rows[i].id)
			local p: { [string]: any } = child.p or {}
			p.key = "i" .. rows[i].id
		end
		local current = rows[state.sel]
		listing.p = {
			key = "items",
			selected = if current then "main.items.i" .. current.id else nil,
			empty = { ui.span("Paste lines to add items", "muted") },
		}
		local done, total = counts(state)
		return {
			main = ui.col({ listing }),
			dock = ui.col({
				ui.row({
					ui.text({ ui.span(string.format("%d of %d done", done, total), "muted") }),
					clickable(ui.badge("Clear done", "accent"), "clear"),
				}),
			}),
		}
	end,

	key = function(state, key, _cx)
		local n = #state.items
		if key.name == "paste" then
			for line in string.gmatch(key.text or "", "[^\r\n]+") do
				add(state, line)
			end
		elseif key.name == "j" or key.name == "down" then
			state.sel = math.min(state.sel + 1, math.max(n, 1))
		elseif key.name == "k" or key.name == "up" then
			state.sel = math.max(state.sel - 1, 1)
		elseif key.name == "space" or key.name == "enter" then
			local item = state.items[state.sel]
			if item then
				item.done = not item.done
			end
		elseif key.name == "d" or key.name == "backspace" then
			table.remove(state.items, state.sel)
			state.sel = math.max(math.min(state.sel, #state.items), 1)
		else
			return false
		end
		return true
	end,

	event = function(state, ev, _cx)
		if ev.ev ~= "action" then
			return
		end
		if ev.act == "check" then
			for i, item in state.items do
				if tostring(item.id) == ev.value then
					item.done = not item.done
					state.sel = i
				end
			end
		elseif ev.act == "clear" then
			local kept = {}
			for _, item in state.items do
				if not item.done then
					table.insert(kept, item)
				end
			end
			state.items = kept
			state.sel = 1
		end
	end,

	save = function(state)
		return { items = tern.json.array(state.items), seq = state.seq }
	end,
}

tern.block.define("list", list)
```

它如何使用上面的部件：

- **稳定的 key。** 每个条目有一个来自 `seq` 的 id，它只增长并被保存，所以 `i7` 在删除、重载或重启前后都指同一个条目。列表的 `selected` prop 以节点 id 命名选中项，`main.items.i<id>`，这由 key 推出：列表在 `main` 之下以 `items` 为 key。
- **动作带着目标。** 点击发送 `check=<id>`，所以 `event` 按 `ev.value` 而不是按位置找到条目。
- **区域。** `main` 和 `dock` 都是 `col` 根；dock 的 `row` 在其根内，这样计数和按钮对齐。
- **保存了什么。** 条目和 `seq` 被保存；选择不保存，重启后从第一条开始。`tern.json.array` 让空列表保持为 JSON 数组。
- **打开它。** 命令面板里的 "New Checklist block" 打开一个空列表。窗口侧可以用 `cx:new_block("checklist.list", { "Write tests", "Update docs" })` 打开一个预备好的。

## 相关页面

- [Host API](/notes/tern/reference/api-host/#ternblockdefine)：每个字段、op 和消息。
- [Building Views](/notes/tern/guides/views/)：构建器、动作、色调和 CSS。
- [Lifecycle and Reload](/notes/tern/concepts/lifecycle/)：什么时候重启什么。
- [Files, Processes, and Storage](/notes/tern/guides/io/)：计时器、进程和 `tern.kv`。
