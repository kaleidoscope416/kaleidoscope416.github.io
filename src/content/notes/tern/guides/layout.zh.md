---
title: "布局与工作区"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/layout"
published: true
---

插件的窗口半可以在窗口里跟随发生的事情（焦点移动、窗格和标签页的来去、命令的运行），也可以自行安排窗口本身：打开标签页、拆分窗格、移动、调整大小和关闭它们，以及构建完整的工作区。两者都通过窗口 `cx` 进行。

```lua
tern.on("window_start", function(cx)
	local pane = cx.layout:new_tab({ cwd = "/tmp" })
	if pane then
		cx.layout:split(pane, "down", { command = "htop" })
	end
end)
```

## 窗口事件

窗口半中的 `tern.on(name, fn)` 订阅窗口的事件。未知的名称会引发 `tern.on: unknown window event`。

| 事件 | 处理器 | 时机 |
| --- | --- | --- |
| `window_start` | `fn(cx)` | 每个窗口和插件一次，在窗口的会话安定下来（恢复或全新启动）之后。 |
| `focus` | `fn({pane, tab}, cx)` | 聚焦的窗格改变了。 |
| `pane_created` | `fn({pane}, cx)` | 添加了任意种类的窗格（浏览器块也算）。 |
| `pane_closed` | `fn({pane}, cx)` | 一个窗格消失了。 |
| `tab_created` | `fn({tab}, cx)` | 打开了一个标签页。 |
| `tab_closed` | `fn({tab}, cx)` | 一个标签页消失了。 |
| `command_started` | `fn({pane, line}, cx)` | 一个 shell 开始运行一条命令行。 |
| `command_finished` | `fn({pane, line, status, took_ms}, cx)` | 命令行在 `took_ms` 毫秒后以退出码 `status` 结束。 |
| `cwd` | `fn({pane, path}, cx)` | 一个窗格的工作目录改变了。 |
| `title` | `fn({pane, title}, cx)` | 一个窗格的程序设置了它的标题。 |

事件描述的是这个窗口的会话所看到的，包括远程主机的窗格；每个窗口只送达自己的那份。事件随会话的变化入队，在窗口绘制之后送达，绝不在会话变化的中间，每个事件都按插件 id 顺序送达给每个插件的处理器的 `command_started` 和 `command_finished` 需要一个会报告其命令行的 shell，就像 Tern 的 shell 集成那样。

窗口半的 `command_started` 没有 `cwd`，与同名的[主机钩子](/notes/tern/guides/hooks/)不同；可以从 `cx.session:panes()` 或 `cwd` 事件读取目录。主机半在窗格运行的地方只看到这些 shell 事件一次；窗口半则在每个显示该会话的窗口里看到它们。

`window_start` 对每个插件在每个窗口运行一次。重新加载不会为已在该窗口运行过它的插件再运行一次，但会为之后新出现的插件（刚安装的，或刚打开的）运行。打开第二个窗口也会在那里运行。一个响应事件而改变会话的处理器会引起更多事件：一个聚焦另一个窗格的 `focus` 处理器会在下一次送达时再次听到 `focus`，所以要防循环。

## 窗口 `cx`

每个窗口处理器都把一个 `cx` 作为最后一个参数收到：事件处理器、命令、绑定、覆盖、路由和 `available` 检查。它只在接收到它的那次调用期间有效。把 `cx` 存进 upvalue 之后再用会引发错误。

计时器、进程和 fetch 回调不继承启动它们的调用所持有的 `cx`；它们收到的是一个新的：

```lua
tern.on("window_start", function(_cx)
	tern.timer(2000, function(cx)
		if cx then
			cx:toast("info", "Two seconds in")
		end
	end)
end)
```

计时器的 `cx` 参数类型是可选的，因为主机计时器拿不到它；在窗口半它总是有值。见[文件、进程与存储](/notes/tern/guides/io/#timers-and-time)。

## 读取会话

`cx.session` 读取窗口的窗格和标签页：

| 方法 | 返回 |
| --- | --- |
| `cx.session:panes()` | 一个标签页里的每个窗格：每个都是 `{pane, cwd, program, title, busy}`（`cwd` 未知时为 `""`；`busy` 报告正在运行的 shell 集成命令）。 |
| `cx.session:tabs()` | 每个标签页：`{id, name?, cwd, program, title, panes, busy}`，描述每个标签页的聚焦窗格。 |
| `cx.session:focused()` | 聚焦窗格的 id，或 `nil`。 |
| `cx.session:resolve(spec)` | `spec` 所指名的窗格，或 `nil`。 |

`resolve` 指名窗格的方式与 `tern` 脚本指名块一样：`"@focused"`、写成字符串的窗格 id、精确的标题、不分大小写的标题，然后是程序名。有多个匹配时，活动标签页里的那个胜出。

### Id

窗格和标签页的 id 是 Lua number。远程主机的窗格在其 id 的高位携带主机标记；Tern 为了 Lua 把该标记移到低位，使 id 在 double 中保持精确。把 id 原样传回给 `cx`，不要在不同窗口之间比较 id，也不要与主机半或 `tern` 脚本给出的 id 比较：远程窗格的 id 在那里拼写不同。

## 排列窗格

`cx.layout` 改变窗口的布局：

| 方法 | 效果 |
| --- | --- |
| `cx.layout:new_tab(launch?)` | 在当前会话中打开一个运行 `launch` 的标签页，使其成为活动标签页，返回其窗格。 |
| `cx.layout:split(target, dir, launch?)` | 拆分窗格 `target`，在其 `dir` 一侧放一个运行 `launch` 的新窗格；新窗格取得其标签页的焦点。返回新窗格。 |
| `cx.layout:focus(pane)` | 聚焦本窗口里的一个窗格。 |
| `cx.layout:close(pane)` | 关闭一个窗格。 |
| `cx.layout:move(pane, target, dir)` | 把 `pane` 移到 `target` 的 `dir` 一侧。任一窗格缺失或它们在不同主机上时返回 `false`。 |
| `cx.layout:resize(pane, dir, cells)` | 把窗格最近的分隔线朝 `dir` 移动约 `cells` 个窗格格子；负数往另一个方向移。该方向没有分隔线时返回 `false`。 |
| `cx.layout:tab(spec)` | 构建一个工作区标签页（见下）；返回其标签页 id。 |

`dir` 是 `"right"`、`"down"`、`"left"` 或 `"up"`；其他任何值都会引发 `unknown direction`。

当 launch 所指名的块类型主机没有时，`new_tab` 和 `split` 返回 `nil`；`target` 不在任何标签页里时 `split` 也返回 `nil`。新标签页在当前会话的主机上启动，位于新标签页本来会用的目录（`new_tabs` 设置），除非 launch 指名了一个。拆分在 `target` 的主机上启动，位于 `target` 的目录，除非 launch 指名了一个。

布局改变就是会话变化：它们会复制到显示该会话的每个窗口。焦点是例外。`cx.layout:focus` 只移动本窗口的焦点，其他窗口保持自己的。

### Launch 表

`launch` 表说明新窗格运行什么：

| 字段 | 含义 |
| --- | --- |
| `cwd` | 它启动所在的目录。 |
| `command` | 窗格通过登录 shell 运行的一条命令行，代替交互式 shell。 |
| `block` | 一种插件块类型，`"<plugin>.<block>"`，代替 shell 打开。 |
| `args` | 块的启动参数（字符串），传给它的 `init`。 |

没有 launch，或 launch 为空时，窗格运行交互式 shell。`block` 必须是该窗格主机上一个 Ready 插件的块类型。见[块](/notes/tern/guides/blocks/)。

## 工作区

`cx.layout:tab(spec)` 用一次调用从一个拆分树构建一个标签页：

| 字段 | 含义 |
| --- | --- |
| `cwd` | 该节点的目录，其下的一切都继承它。 |
| `name` | 标签页的名字（仅限顶层）。 |
| `split` | `[1]` 与 `[2]` 之间拆分的方向：`"right"`（默认）、`"down"`、`"left"` 或 `"up"`。 |
| `[1]`, `[2]` | 拆分的两侧，各是一个 spec。 |
| `launch` | 叶子（没有 `[1]` 和 `[2]` 的 spec）运行什么；默认是一个 shell。 |

标签页以最左叶子的窗格打开，然后每个拆分加上它的第二侧。树中更深处的 `cwd` 覆盖它上面的，叶子的 `launch.cwd` 覆盖两者。`tab` 返回标签页 id，并给它建出的标签页命名，即使到它完成时另一个标签页已变成活动的。

第二个返回值报告无法启动的窗格。第一个窗格打不开时，没有标签页打开，`tab` 返回 `nil` 和错误。后面某个拆分的新侧打不开时，例如主机上没有任何 Ready 插件定义的 `launch.block`，Tern 把该侧及其子树留在一边，构建并命名其余部分，返回标签页 id 和一个类似 ``could not start block `<kind>` `` 的错误。Tern 不会弹 toast，所以要检查它：

```lua
local tab, err = cx.layout:tab(spec)
if err then
	cx:toast("error", "Workspace opened incomplete", err)
end
```

```lua
tern.command({
	id = "api",
	title = "Open the api workspace",
	run = function(cx)
		cx.layout:tab({
			name = "api",
			cwd = "/srv/api",
			split = "right",
			{ launch = { command = "nvim" } },
			{
				split = "down",
				{ launch = { command = "cargo watch -x test" } },
				{},
			},
		})
	end,
})
```

从面板运行时，这会打开一个名为 `api` 的标签页：左边是 `nvim`；右边是 `cargo watch` 位于一个交互式 shell 之上，全部在 `/srv/api` 中。

## 启动时的工作区

一个每次窗口启动时都打开项目工作区的窗口半，除非会话已经有它了（恢复的会话把它的标签页带回来）：

```lua
local ROOT = (tern.getenv("HOME") or "") .. "/work/stencil"

tern.on("window_start", function(cx)
	for _, tab in cx.session:tabs() do
		if tab.name == "stencil" then
			return
		end
	end
	if not tern.fs.exists(ROOT) then
		return
	end
	cx.layout:tab({
		name = "stencil",
		cwd = ROOT,
		split = "right",
		{ launch = { command = "nvim" } },
		{ launch = { command = "cargo watch -x check" } },
	})
end)
```

`window_start` 在每个窗口都会运行，所以这个检查很重要：没有它，每个新窗口都会往会话里再添一个工作区标签页。

### 在构建旁边保留一个日志窗格

事件和布局调用可以组合。这个插件在任何命令失败的窗格下方打开一个窗格，在相同目录里运行一个 shell，每个窗格至多一个：

```lua
local opened: { [number]: boolean } = {}

tern.on("command_finished", function(ev, cx)
	if ev.status == 0 or opened[ev.pane] then
		return
	end
	opened[ev.pane] = true
	cx.layout:split(ev.pane, "down")
	cx.layout:focus(ev.pane)
end)

tern.on("pane_closed", function(ev, _cx)
	opened[ev.pane] = nil
end)
```

`split` 把焦点给了新窗格；`focus` 调用把焦点交还给运行命令的那个窗格。

## 另见

- [命令、按键与覆盖](/notes/tern/guides/commands/)：`cx` 动作，例如 `cx:run` 和 `cx:new_block`。
- [主机钩子与生成过滤器](/notes/tern/guides/hooks/)：主机半对相同 shell 的视角。
- [事件](/notes/tern/reference/events/)：两个半里的每个事件和载荷。
- [项目工作区](/notes/tern/examples/workspaces/)：一个完整的工作区插件。
