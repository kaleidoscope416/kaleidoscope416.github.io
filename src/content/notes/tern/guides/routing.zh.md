---
title: "路由打开与链接"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/routing"
published: true
---

路由让插件的窗口那半决定有人打开文件或跟随链接时会发生什么：改为
打开一个插件块、重定向到另一个 URL 或路径，或完全接管。它们先于
Tern 的内置处理运行，所以能认领不存在的路径和 Tern 不认识的 URL
scheme。

```lua
tern.route.open(function(req, _cx)
	if string.match(req.path, "%.tfplan$") then
		return { block = "terraform.plan", args = { req.path } }
	end
	return nil
end)
```

## 两种路由

| 路由 | 被问及 | 处理器 |
| --- | --- | --- |
| `tern.route.open(fn)` | 人们请求的文件打开。 | `fn(req, cx) -> decision?` |
| `tern.route.link(fn)` | 窗格和块中跟随的链接，以及系统交给 Tern 的 URL。 | `fn(link, cx) -> decision?` |

两者都只在窗口侧。一个插件可以注册多个各自的处理器。处理器按
插件 id 顺序、再按插件内的注册顺序运行，直到一个返回决定；
`nil` 传给下一个。所有处理器都放行时，Tern 的内置处理运行。

每次处理器调用有 50 ms 窗口预算，并拿到一个全新的 `cx`。出错的
处理器（或返回表和 `nil` 之外的东西的处理器）以
`Plugin <name>: route.open failed`（或 `route.link`）toast 并计为
`nil`；下一个处理器运行。

## 打开请求

`req` 描述一个即将打开的文件：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `path` | `string` | 绝对路径；文件存在时为规范形式（符号链接和 `..` 已解析）。 |
| `line` | `number?` | 要显露的行，1 基。 |
| `col` | `number?` | 其上的列，1 基。 |
| `host` | `string` | 文件所在主机的名字。 |
| `how` | `string` | 它会被打开在哪里（见下）。 |
| `origin` | `string` | 是谁请求的（见下）。 |

`how` 表示内置打开会把文件放在哪里：

| `how` | 放置 |
| --- | --- |
| `default` | Tern 通常的位置：已在显示该文件的块，否则按打开的上下文一个新块。 |
| `beside` | 一个新窗格，放在标签页有空间的地方（[自动放置](/notes/tern/guide/tabs-panes-sessions/#splits)）。 |
| `below` | 其下方的一个分割。 |
| `split` | 手势选择的分割（拖放到窗格边缘）。在决定里，`split` 意为 `beside`。 |
| `tab` | 一个新标签页。 |
| `replace` | 取代它来自的块（文件块里的链接、一次 peek）。 |
| `over` | 聚焦窗格槽位里的一个新块，那个窗格被停放直到该块关闭，然后放回原处。Tern 自己的打开从不请求它；一个 `path` 决定的 `how` 可以。 |
| `preview` | 该标签页的预览块。 |

`origin` 命名经过 UI 的路径：

| `origin` | 产生自 |
| --- | --- |
| `palette` | 从命令面板打开文件（Open file…）。 |
| `files` | 从 Files 窗格打开文件。 |
| `drop` | 把文件拖放到窗口上。 |
| `link` | 在终端中点击的文件路径；没有被任何 `tern.route.link` 处理器认领的窗格文件链接；文件块里的一个链接；打开一个 peek 的文件。 |
| `system` | 系统：Finder 的 Open With、拖放到 Dock 图标上、`--open-file`、第二次启动。 |
| `cli` | 窗格中的 `tern open`（见[下方](#tern-open-from-a-pane)）。 |
| `carly` | Carly 的窗口上下文打开的文件；URL 打开会先咨询 `tern.route.link`。 |

在终端里打印出来的一个路径直接到达 `tern.route.open`（origin
`link`）；它是路径，不是 URL，所以 `tern.route.link` 永远看不到
它。一个 `file://` URL 或指向文件的超链接是链接：`tern.route.link`
先看到它，而没有处理器认领时，`tern.route.open` 看到这个文件。

Tern 自己发起的打开不走路由：Files 窗格的预览、git 和 board 块
打开文件、Open logs 和 app state、"Open with" 菜单项、`tern db`，
以及插件处理器做的每一次 `cx:open`。

## 链接请求

`link` 描述一条正在被跟随的链接：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `url` | `string` | 链接按原样的 URL：`https://…`、`file://…`、一个自定义 scheme，或链接所指名的路径。 |
| `pane` | `number?` | 链接所在的窗格；不是来自任何窗格时为 `nil`。 |
| `mods` | table | 按住的修饰键：`cmd`（⌘；PC 上为 Super）、`alt`、`shift`、`ctrl`，各为布尔。 |

`tern.route.link` 被问及：

- 终端窗格中的链接点击（URL 和 OSC 8 超链接）；
- 窗格链接菜单的 "Open file"、"Open link" 和 "Open link in
  browser" 项（"Open link in Tern" 直接打开 browser 块）；
- 文件块和其他界面中的 URL 链接；
- 主机那半以效果 `cx:open(target)` 请求的打开；
- 系统交给 Tern 的 URL（注册给 Tern 的 scheme 的一条链接）；
- 一个 `tern.route.open` 决定的 `url`。

## 决定

决定是一个表，设置了 `block`、`url`、`path` 或 `handled` 之一。
多个被设置时，按该顺序取第一个。一个都没设的表是一个错误：
`a route decision sets block, url, path or handled = true`。

| 决定 | 来自 `tern.route.open` | 来自 `tern.route.link` |
| --- | --- | --- |
| `nil` | 下一个处理器，然后内置打开。 | 下一个处理器，然后内置链接处理。 |
| `{block = "<plugin>.<block>", args = {…}}` | 以 `args`（默认 `{}`）在该文件的主机（`req.host`）上打开那个插件块，在聚焦窗格旁边（`req.how` 是 `tab` 或 `below` 时在新标签页或其下方），从文件的文件夹启动。 | 以 `args` 在链接的窗格的主机上打开那个插件块，在那个窗格旁边，从它的目录启动。 |
| `{url = "…"}` | 改为跟随该 URL：`tern.route.link` 处理器看到它一次，然后是内置链接处理，内置处理不会再把一个文件 URL 通过 `tern.route.open` 路由回来。 | 以内置处理跟随该 URL；没有路由再看到它。 |
| `{path = "…", how? = …}` | 以内置打开打开该路径，给了 `how` 时按它放置，否则按 `req.how`。 | 在窗格的主机上的一个文件块里打开该路径，给了 `how` 时按它放置，否则按默认位置（⌥ 时在窗格旁边）。 |
| `{handled = true}` | 其他什么都不运行。`tern open` 成功但不为该文件得到块（`--wait` 不等待它）；它的其他文件照常打开。 | 其他什么都不运行。 |

决定里的 `how` 若不是那七个名字之一是错误。`block` 种类必须是块
打开所在主机上 Ready 插件的一个块种类：`tern.route.open` 用文件的
主机，`tern.route.link` 用链接窗格的主机。远程主机上的文件会在
那里打开块，所以插件的主机那半必须安装在那台机器上。当那里没有
Ready 插件定义该种类时，什么也不打开（内置的也不运行），并弹出
一条错误 toast "Could not open the block"，下方是
`No plugin on <host> defines block type <kind>`。

`handled` 意味着插件做完了这个打开需要的一切，常常通过 `cx`。它
必须恰为 `true`；`{handled = false}` 是错误，不是放行。

## "Open with" 菜单

在清单中声明了 `files` glob 的块种类，会得到文件块 ⋯ 菜单里的
"Open With › `<title>`" 项，以及 Files 窗格上下文菜单中对匹配
文件的该项，而不必接管每一次打开：

```toml
[[blocks]]
id = "plan"
title = "Terraform Plan"
files = ["*.tfplan", "*.plan.json"]
```

glob 只匹配文件名，用 `*` 和 `?`，ASCII 不区分大小写。这些项列出
当前会话主机上 Ready 插件的块种类，且只对该主机上的文件出现。选中
一个会在聚焦窗格旁边、从文件的文件夹打开该块，带
`args = {<absolute path>}`。这些打开不经过 `tern.route.open`。

当这个块只是查看一个文件的诸多方式之一时，用 `files`；当插件的
视图应当是默认时，用路由。

## 窗格里的 `tern open`

在窗格中运行 `tern open PATH` 会在显示该窗格的 Tern 窗口中打开
文件，路由包含在内：

- 在会话守护进程的窗格里（通常情形），该命令与那个守护进程通信，
  守护进程把请求中继到一个接收打开的窗口：显示该会话时是聚焦
  窗口，否则是最近连接的那个。那个窗口以 origin `cli`、路由优先
  打开每个文件，并回答该命令。
- 在没有守护进程而自己运行的窗口的窗格里，该命令与窗口自己的
  socket 通信，结果相同。
- 当没有窗口接收守护进程的打开时，守护进程自己把文件作为一次对
  会话布局的编辑打开，每个挂接的窗口都采纳（没有窗口显示的守护
  进程会为它启动一个窗口）。没有窗口那半运行这次打开，所以没有
  路由看到它。

该命令报告打开了哪些块，`--wait` 等待它们关闭。返回
`{block = …}` 的路由把那个块交给命令等待。返回 `{url = …}` 或
`{handled = true}` 的路由不留下块，命令以
`PATH cannot open in a file block` 失败。由于
`EDITOR='tern open --wait'` 是 Tern 编辑提交信息的方式，除非插件
会为这些打开打开一个块，否则别动 `origin == "cli"` 的打开。

## 递归

路由处理器运行期间，每个插件的路由和覆盖都离开窗口（[递归
守卫](commands.md#the-recursion-guard)）。处理器可以调用
`cx:open(req.path)` 对它被问及的路径运行内置打开，或
`cx:open(other, "beside")` 打开另一个文件，而它自己的路由看不到
结果。处理器通过 `cx:command` 引发的打开同样如此。

## 完整示例

### 一种文件类型作为块，除非用户要的是文本

```lua
local claimed = { files = true, palette = true, link = true, system = true }

tern.route.open(function(req, _cx)
	if not string.match(req.path, "%.ipynb$") then
		return nil
	end
	if not claimed[req.origin] or req.how == "replace" then
		return nil -- `tern open`, drops and in-place opens stay text
	end
	return { block = "nb.viewer", args = { req.path } }
end)
```

### 重定向与认领链接

```lua
tern.route.link(function(link, cx)
	-- Shift-click copies a web link instead of following it.
	if link.mods.shift and string.match(link.url, "^https?://") then
		cx:copy(link.url)
		cx:toast("success", "Link copied", link.url)
		return { handled = true }
	end
	-- A private scheme: ticket://PROJ-123 opens the tracker.
	local key = string.match(link.url, "^ticket://(%u+%-%d+)$")
	if key then
		return { url = "https://tracker.example.com/browse/" .. key }
	end
	return nil
end)
```

一个程序可以把任何 URL，包括自定义 scheme，标记为 OSC 8 超链接；
点击它会像任何其他链接一样询问 `tern.route.link`。

### 打开源码而不是构建输出

```lua
tern.route.open(function(req, _cx)
	local root, rest = string.match(req.path, "^(.*)/dist/(.-)%.js$")
	if root == nil or rest == nil then
		return nil
	end
	local source = root .. "/src/" .. rest .. ".ts"
	if tern.fs.exists(source) then
		return { path = source, how = "beside" }
	end
	return nil
end)
```

`tern.fs` 读的是窗口所运行机器的磁盘。`host` 指名远程主机的请求
问的是那里的文件，所以对远程文件，这个检查会替错误的机器回答。

## 另见

- [块](/notes/tern/guides/blocks/)：定义路由打开的块种类。
- [命令、按键与覆盖](/notes/tern/guides/commands/)：窗口 `cx` 与递归守卫。
- [窗口 API](/notes/tern/reference/api-window/)：`OpenRequest`、
  `LinkRequest` 和 `RouteDecision`。
- [清单参考](/notes/tern/reference/manifest/)：`[[blocks]] files`。
