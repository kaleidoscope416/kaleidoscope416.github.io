---
title: "Chrome 与样式"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/chrome"
published: true
---

插件的窗口半可以重新命名标签页和窗口的标题，向窗口底部的 widget 栏提供小部件（它的主机半也可以：[来自主机半的小部件](#widgets-from-the-host-half)），向它的"Plugin segments"小部件添加 segment，选择程序显示的图标，并添加全局 CSS。标题、小部件和 segment 来自 chrome 格式化器：以小输入表为参数的纯函数，Tern 在绘制时调用它们，所以它们运行在严格的预算之下，结果也会被缓存。样式来自清单的 `styles` 文件和 `tern.css`。

```lua
tern.chrome.tab_title(function(tab)
	if tab.name then
		return nil -- keep names the user gave
	end
	return string.match(tab.cwd or "", "([^/]+)/*$")
end)
```

## 格式化器

| 格式化器 | 为谁调用 | 结果 | 多个插件时 |
| --- | --- | --- | --- |
| `tern.chrome.tab_title(fn)` | 当前会话的每个标签页。 | 一个标题字符串，或 `nil` 表示 Tern 自己的。 | 给出标题的第一个插件胜出，按 id 顺序。 |
| `tern.chrome.window_title(fn)` | 窗口。 | 一个标题字符串，或 `nil` 表示 Tern 自己的。 | 给出标题的第一个插件胜出。 |
| `tern.chrome.status(fn)` | 聚焦的窗格。 | 一个 segment 列表，或 `nil` 表示没有。 | 每个插件的 segment 都显示，按插件 id 顺序。 |
| `tern.chrome.widget(id, spec)` 的 `render` | 聚焦的窗格；没有聚焦的窗格时为 `nil`。 | 一个[小部件视图](#widgets)，或 `nil` 表示什么都不显示。 | 每个小部件各归各；用户放置想要的那些。 |

每个插件每个槽位有一个格式化器（每个小部件一个 `render`）；再次注册就是替换。空字符串算作 `nil`。格式化器的标题会顶替 Tern 的，即使用户改过名的标签页也不例外，所以当用户的名字应该优先时，要检查 `tab.name`。

格式化器是纯的：

- **没有 `cx`。** 格式化器只收到它的输入表。它可以读 `tern.kv`、`tern.fs` 和 upvalue，但不能对窗口做任何事。
- **4 毫秒预算。** 运行超时的格式化器会引发 `tern: tab_title exceeded 4 ms`（或 `window_title`、`status`、`widget <id>`），被烤掉，并暂停：首次 5 秒，反复触发则更久。
- **按输入缓存。** 每个不同的输入表只格式化一次；Tern 复用结果，直到输入改变。缓存为每个格式化器保存至多 256 个输入，并在插件重新加载或注册任何东西（命令、绑定、格式化器或小部件）时，以及 `tern.chrome.refresh()` 时被清空。

失败（错误、错误的返回类型、超预算）会在命中它们的帧之后弹 toast `Plugin <name>: <slot> failed`（小部件的 `render` 为 `widget <id>`）；那一帧用 Tern 自己的标题、没有 segment，或空的小部件。

## 刷新

Tern 在会话变化时（焦点、标题、目录、命令开始或结束）以及窗格打印时重绘 chrome。一个答案依赖输入之外的东西（时钟、文件、进程结果）的格式化器，会一直显示它的第一个答案，直到上述事件之一发生。把这类数据放进 upvalue，并在它变化后调用 `tern.chrome.refresh()`：

- 它丢弃本窗口内每个格式化器缓存的结果（标签页标题、窗口标题、status segment、小部件视图）。
- 它唤醒窗口，在下一帧重绘它的标签页、widget 栏和标题，于是每个格式化器带着当前输入重新运行。

只有那个窗口刷新；每个窗口有自己的窗口半。从格式化器内部调用 `refresh` 会引发 `tern.chrome.refresh: not from a formatter`（那会让格式化器每帧都跑一遍）：从计时器、进程或 fetch 回调、事件处理器或命令里调用它。

会跳动的 segment 或小部件从 `tern.timer` 里调用它，有东西要数时每秒一次，没有时停掉计时器，这样空闲的窗口就不跑任何 Lua。[长时间运行的命令](/notes/tern/examples/longrun/)就是用这种方式显示聚焦窗格的运行时长。[下文的例子](#a-segment-fed-by-a-process)在每次轮询后刷新。

## 输入

`tab_title(tab)` 收到：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `number` | 标签页 id。 |
| `name` | `string?` | 用户给标签页起的名字。 |
| `cwd` | `string` | 聚焦窗格的目录；未知时为 `""`。 |
| `program` | `string` | 聚焦窗格的程序。 |
| `title` | `string` | 聚焦窗格的标题。 |
| `panes` | `number` | 该标签页有几个窗格。 |
| `busy` | `boolean` | 其中是否有命令正在运行。 |

`window_title(win)` 收到：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `space` | `string` | 当前会话的名字（Tern 自己的窗口标题）。 |
| `tab` | `string?` | 活动标签页的标题。 |
| `pane` | `number?` | 聚焦窗格的 id。 |
| `cwd` | `string?` | 聚焦窗格的目录。 |
| `tabs` | `number` | 当前会话有几个标签页。 |

`status(pane)` 和小部件的 `render(pane)` 收到聚焦的窗格（没有窗格聚焦时 `render` 收到 `nil`）：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `pane` | `number` | 窗格 id。 |
| `cwd` | `string` | 它的目录；未知时为 `""`。 |
| `program` | `string` | 它的程序。 |
| `title` | `string` | 它的标题。 |

`cx.session:tabs()` 和 `cx.session:panes()` 返回与 `tab_title` 和 `status` 收到的形状相同的表。远程主机上的窗格报告该主机上的目录；`tern.fs` 读的是窗口自己这台机器。

## 小部件

widget 栏沿窗口底部展开，放着用户放置的小部件：Tern 自己的（目录、分支、CPU、内存、用量限额、时钟，…）和插件提供的那些。用户在栏的编辑器里添加、排序、改样式和移除它们（面板 › **编辑小部件…**，或 Settings › Appearance 里的同一个按钮）；插件只提供小部件，从不放置一个。栏里只要有小部件就显示，除非用户把它收了起来（**显示/隐藏 widget 栏**，⌘J 或 Ctrl+Alt+Shift+J，View › Hide Widget Bar，或栏的菜单）：它保留自己的小部件，以同样方式回来，或当它的编辑器打开时回来。手机 shell 没有它。把指针停在小部件上，或点击它，会在它上方显示它的卡片；插件小部件的卡片逐行列出它的 `title`，或其视图 `card` 的行：标签、链接、节标题、标签页、仪表、每根柱子带提示的柱状图，以及以 `widget_action` 到达插件的按钮和滑块（[小部件卡片](/notes/tern/reference/api-window/#widget-cards)）。

`tern.chrome.widget(id, spec)` 提供小部件 `id`，栏把它叫作 `<plugin>/<id>`：

```lua
local pending: number? = nil -- set by a poll, as in the example below

tern.chrome.widget("reviews", {
	name = "Reviews",
	description = "Pull requests awaiting your review",
	icon = "branch",
	styles = { "ring", "text" },
	render = function(_pane)
		if pending == nil then
			return nil
		end
		return {
			text = tostring(pending),
			value = pending / 10,
			command = "plugin.reviews.open",
		}
	end,
})
```

`id` 是一个小写字母，后接至多 31 个小写字母、数字和 `-`。再次提供同一个 id 会原地替换该小部件；`spec` 为 `nil` 则拿走它（已放置的小部件不再被其插件提供时什么都不画，编辑器会提议移除它）。spec：

| 字段 | 必需 | 含义 |
| --- | --- | --- |
| `name` | 是 | 编辑器画廊里小部件的名字。 |
| `description` | 否 | 画廊里名字下面的一行。 |
| `icon` | 否 | 一个 Tern 图标名，或包自己的一个（[`[icons]`](/notes/tern/reference/manifest/#icons)），后者优先，画在小部件之前；未知的名字会引发错误。 |
| `styles` | 否 | 用户可以挑的样式，默认的排第一：`text`、`bar`、`ring`、`graph`。默认 `{ "text" }`；未知的词会引发错误。 |
| `render` | 是 | `(pane: StatusPaneInfo?) -> WidgetView?`：小部件为聚焦窗格显示什么（没有聚焦的窗格时为 `nil`），是一个[格式化器](#formatters)。 |

`render` 返回 `nil` 表示什么都不显示，或返回一个视图表：

| 字段 | 必需 | 含义 |
| --- | --- | --- |
| `text` | 是 | 小部件的文本（可以为空）。 |
| `icon` | 否 | 一个 Tern 图标名，顶替声明的那一个（仅 Tern 的名字）。 |
| `tone` | 否 | 颜色，同 segment 的 `tone`。 |
| `title` | 否 | 它的提示。 |
| `command` | 否 | 点击时运行的动作名，同 segment 的 `command`。 |
| `value` | 否 | `bar` 和 `ring` 样式画多满：0 到 1，会被夹住。 |
| `series` | 否 | `graph` 样式的采样，各 0 到 1（会被夹住），最旧的在前；保留最新的 120 个。 |

每种样式都显示 `text`；`bar` 和 `ring` 在它之前画 `value`（没有时不画），`graph` 把 `series` 画成 sparkline。类型不对的字段（`text` 给了 number，`series` 里混进字符串）会让 render 失败。

小部件的视图像任何格式化器一样按聚焦窗格缓存，所以显示超出其输入内容的小部件（进程取来的计数、时钟）要在那变化时调用 `tern.chrome.refresh()`：从 `tern.timer`、进程回调或事件处理器，见[刷新](#refreshing)。`graph` 小部件把自己的采样放在 upvalue 里，每 tick 追加一个，并作为 `series` 返回。

### 来自主机半的小部件

窗口半运行在窗口运行的地方。当聚焦的窗格在远程主机上时，它的 `tern.kv`、`tern.fs` 和 `tern.process` 仍然作用于窗口那台机器，所以那里的小部件显示不了主机保存的东西：监督者的队列、构建服务器的状态。这样的小部件要从 `host.luau` 提供。`tern.chrome.widget` 在那里接受同样的 spec；它的 `render` 在主机上（会话守护进程里）运行，没有窗格，在小部件被提供时以及每次 `tern.chrome.refresh()` 之后，它的视图会到达连接到那台主机的每个窗口的 widget 栏，本地或远程：

```lua
-- host.luau
local held = 0

tern.chrome.widget("held", {
	name = "Held runs",
	icon = "pause",
	render = function()
		return held > 0 and { text = `{held} held`, tone = "accent" } or nil
	end,
})

local function poll()
	tern.process.run({ "kata", "status", "--json" }, {}, function(result)
		held = #(tern.json.decode(result.stdout).held or {})
		tern.chrome.refresh()
		tern.timer(5000, poll)
	end)
end
poll()
```

不需要 `cx`：计时器、进程回调或主机事件会刷新它。窗口只听到变化了的视图。见[主机 API](/notes/tern/reference/api-host/#ternchromewidget)。

每个已放置的小部件在 `#widgetbar` 内渲染为 `.wg`：

| 什么 | 选择器 |
| --- | --- |
| 插件的小部件 | `#widgetbar .wg[data-plugin='<plugin>']`，也有 `[data-widget='<plugin>/<id>']` |
| 它的样式 | `[data-style='text'\|'bar'\|'ring'\|'graph']` |
| 它的 tone | `[data-tone='…']`，视图设置了 `tone` 时存在 |
| 运行命令的那种 | `.wg.on`（`role="button"`） |
| 它的部件 | `.wg-ico`（图标）、`.wg-bar > .wg-fill`（bar）、`.wg-ring`、`.wg-graph`、`.wg-v`（文本） |

小部件和它的文本一样宽，所以一个变化的数字会挪动它后面的小部件。要把它固定住，把它能显示的最宽文本作为其 `.wg-v::before` 的 `content`（Tern 以零高的行画出它，看不见），并把文本右对齐，Tern 自己的仪表就是这样：

```css
#widgetbar .wg[data-widget='ping/latency'] .wg-v {
	text-align: right;
	&::before {
		content: '999 ms';
	}
}
```

## Status segment

segment 是展示插件状态的更老、更轻的方式：每个插件为聚焦窗格提供的 segment 共享一个小部件，**Plugin segments**（`status`），用户像其他小部件一样放置它。status 格式化器返回一个 segment 表的列表：

| 字段 | 必需 | 含义 |
| --- | --- | --- |
| `text` | 是 | segment 的文本。 |
| `icon` | 否 | 显示在文本之前的一个 Tern 图标名；未知的名字不显示图标。 |
| `tone` | 否 | 颜色：`accent`、`muted`、`ok`、`warn`、`error`（或 `bad`）有 Tern 样式；任何其他值只是给你的 CSS 用的一个属性。 |
| `command` | 否 | 点击时运行的动作名（`"new_tab"`、`"plugin.<plugin>.<id>"`）。 |

没有 `text` 的 segment，或列表里不是表的项，会让格式化器失败。`command` 在 segment 被点击时解析；解析不了的会弹 toast `A widget's command is unknown`。

segment 在 `status` 小部件内渲染为 `#widgetbar .wg-seg[data-plugin='<plugin>']`，按插件 id 顺序。`data-tone` 只在 segment 设置了 `tone` 时存在。带 `command` 的 segment 得到类 `on`、`role="button"` 和作为提示的动作名。它们只在用户的栏里放着 Plugin segments 小部件时显示。

## 文件窗格按钮

`tern.files.button` 向 Files 窗格的标题栏添加一个按钮，紧挨它自己的工具，被点击时以该窗格显示的文件夹及其选中项运行一个处理器。与格式化器不同，它不是纯的：处理器会拿到一个 `cx`，像命令的那样。见[窗口 API](/notes/tern/reference/api-window/#ternfilesbutton)。

```lua
tern.files.button({
	id = "copy-paths",
	title = "Copy selected paths",
	icon = "copy",
	run = function(files, cx)
		if #files.selection > 0 then
			cx:copy(table.concat(files.selection, "\n"))
		end
	end,
})
```

```html
<header class="ft-head">
	…
	<div class="ft-tools">
		…
		<span class="ft-plugins on">
			<button class="icon-btn ft-hb ft-rv ft-plugin" data-plugin="ID" data-id="BUTTON" title="TITLE">ICON</button>
		</span>
		<button class="icon-btn ft-hb ft-rv" title="More">…</button>
		…
	</div>
</header>
```

## 程序图标

每个标签页为窗格运行的程序显示一个图标：带图标的标签页上是应用瓷贴，纯文本标签页上是扁平符号，面板的窗格行和停驻卡片上也是。`tern.chrome.program_icon(program, icon)` 为一个程序另选图标，`program_icons` 设置则为用户做同样的事：

```lua
-- Codex tabs wear OpenAI's mark instead of Codex's tile.
tern.chrome.program_icon("codex", "provider-openai")
-- Neovim (not Vim) wears a sparkle; `nil` takes a choice back.
tern.chrome.program_icon("nvim", "sparkle")
```

```json
{ "program_icons": { "codex": "provider-openai", "nvim": "sparkle" } }
```

`program`（或设置的键）是程序键或命令名，忽略大小写匹配。程序键是 Tern 侦测到的，来自命令行、程序的标题，或 surface 程序在 `hello` 中报名字的名字，也是每个图标携带的 `data-program`。命令名是正在运行的命令的第一个词去掉其目录（`nvim`、`npm`；提示符处是 shell 的，如 `zsh`），即 `tab.program` 给出的；不运行终端的块（文件、git、浏览器）没有。键：

| 键 | 程序 |
| --- | --- |
| `shell` | 提示符处的 shell |
| `vim`, `helix`, `emacs`, `editor` | Vim 和 Neovim；Helix；Emacs；nano、micro、kakoune 和其他编辑器 |
| `btop`, `htop`, `top`, `monitor` | btop；htop；top；glances、k9s 和其他监视器，以及任务管理器块 |
| `git`, `lazygit` | git、gh、tig 和 git 块；lazygit、gitui |
| `claude`, `codex`, `omp`, `hermes`, `gemini`, `copilot`, `cursor-agent`, `opencode`, `agent` | 编码 agent；其余用 `agent`（aider、amp、goose） |
| `cargo`, `node`, `bun`, `deno`, `python`, `ruby`, `java`, `go`, `lua`, `php`, `elixir`, `haskell`, `swift`, `zig`, `julia` | 语言、运行时及其工具（`node` 覆盖 npm、pnpm、vite；`python` 覆盖 pip、uv 和 notebook 块） |
| `docker`, `kubernetes`, `terraform`, `nix`, `packages` | 容器、集群、基础设施、Nix、系统包管理器 |
| `tmux`, `make`, `build`, `ssh`, `pager`, `database` | 多路复用器；make 和 just；其他构建；远程登录；pager 和 man；数据库 shell 和 SQLite 块 |
| `file`, `screen`, `board`, `carly`, `workplane` | 文件、screen、board 和 Carly 块，以及 Workplanes |
| `other` | 其他任何程序 |

窗格的图标按先后：其会话自己的图标（omp 的会话会设一个），第一个插件的按命令名的选择（插件按 id 顺序），然后是按程序键的，设置的按命令名的，然后按键的，最后是 Tern 自己的。`icon` 可以是任何 Tern 图标名（[图标名](/notes/tern/elements/data/#icon-names)），也可以是 `provider:<id>` 形式的提供者标志。应用瓷贴（`tile-*`）原样顶替卡片；其他任何图标画在空白卡片上，在纯文本标签页里是扁平的。未知的名字在 `program_icon` 里引发错误；在设置里被跳过。Settings › Appearance › Program icons 以逗号分隔的 `program=icon` 对编辑该设置。

窗格的每个图标（`.tn-dk-c` 瓷贴、`.tn-face` 面孔）都携带 `data-program`（其程序键），以及 `data-icon`（当插件或设置选了一个图标时的图标名），所以 CSS 可以给任一程序的图标改样式，不管是谁画的：

```css
.tn-dk-c[data-program='codex'] { opacity: 0.6; }
```

## 全局 CSS

两个来源往机器上的每个窗口安装样式表：

| 来源 | 样式表名 | 时机 |
| --- | --- | --- |
| 清单 `styles` | `plugin:local:<id>:styles` | 加载时，在窗口入口运行之前。文件按顺序拼接（总共至多 256 KiB）。没有窗口入口也能用，且窗口入口加载失败时仍然保留。 |
| `tern.css(name, source)` | `plugin:local:<id>:<name>` | 创建它的调用返回时：入口加载完成之后，或调用它的处理器之后。 |

`name` 是 ASCII 字母、数字、`_` 和 `-`，且不是 `styles`；其他任何东西引发 `tern.css: bad name`。用同一个名字再次调用 `tern.css` 会原地替换那个样式表，所以插件可以在运行时改样式（从命令、事件、计时器）。

远程主机的插件也给你的窗口上样式：连接的主机上每个带清单 `styles` 的 Ready 插件安装为 `plugin:<slot>:<id>:styles`，其中 `<slot>` 是窗口对该主机的编号。只有清单样式会传过来：`tern.css` 属于窗口半，远程主机的窗口半不在你的窗口里运行。见[分发](/notes/tern/guides/distribution/#remote-hosts)。

Web 标签页不跑 Lua，所以 `tern.css` 的样式表永远到不了它。它安装为它服务的守护进程的 Ready 插件的清单 `styles`，作为 `plugin:0:<id>:styles`，并在那个守护进程的插件重新加载时重新安装。

### 级联

插件样式表排在 Tern 自己的样式表之后，所以同等特异性的规则压过 Tern 的。样式表在它的名字第一次安装时排在最后，被替换时保持位置。重新加载会移除每个 `plugin:local:*` 样式表并重新安装，先是清单样式，然后是 `tern.css` 的样式表。插件之间（以及本地与远程主机的样式表之间）的顺序随重新加载而变；不要依赖它，当两个插件给同样的元素上样式时用特异性。用户的 [CSS 主题](/notes/tern/guides/themes/#css-themes)排在每个插件样式表之后，压过它们全部。

CSS 解析错误不引发：它们记为 `plugin style sheet has errors`，带样式表的名字。

### 好用的选择器

| 什么 | 选择器 |
| --- | --- |
| 插件的小部件 | `#widgetbar .wg[data-plugin='<id>']`，其中某个用 `[data-widget='<id>/<widget>']`，带 `[data-style='…']`、`[data-tone='…']` 和 `.on`（[小部件](#widgets)） |
| 插件的 status segment | `#widgetbar .wg-seg[data-plugin='<id>']`，带 `[data-tone='…']` 和 `.on` |
| 插件的 Files 窗格按钮 | `.ft-head .ft-plugin[data-plugin='<id>']`，其中某个用 `[data-id='<button>']` |
| 窗格的程序图标，在标签页、窗格行和停驻卡片上 | `.tn-dk-c`（应用瓷贴）和 `.tn-face`（扁平符号），带 `[data-program='<key>']`（[程序图标](#program-icons)）、选了图标时的 `[data-icon='<name>']`，以及 `[data-pane='<id>']` 和 `[data-st='waiting'\|'failed'\|'working'\|'done'\|'bell']` |
| 插件块的区域 | `.sf-main[data-surface='plugin.<plugin>.<block>']`，同样地 `.sf-dock` 和 `.sf-layer` |
| 块或 lens 视图的节点 | `.sf-<kind>`（`.sf-table`、`.sf-badge`、`.sf-card`，…）；节点 `role` prop 带来的 `[data-role='…']` |
| lens 块 | `.sf-block[data-role='lens.plugin.<plugin>.<lens>']`，带 `[data-state='running']` 或 `[data-state='done']`，失败退出后加 `.failed` |

插件块的种类到达 CSS 时是它区域元素的 `data-surface` 属性，而不是 `data-role`：`data-role` 属于里面的节点，那些节点带着自己的 `role` prop。

给自己的节点一个 `role`（任何节点都能带一个）并按它来上样式：role 名字归你，`[data-role='myplugin.row']` 不会和 Tern 的样式相撞。Tern 的样式表通过 `--accent`、`--t1` 到 `--t4`（文本从最强到最淡）、`--ok`、`--warn` 和 `--bad` 这些变量着色；用它们能让插件的样式在亮暗主题里都保持正确。在 `--accent-fill`（主题的强调色被加深到白色在其上可读为止）上画白色文本或字形；`--accent` 本身用于圆环、浅色和边框。

### 图片：`url()`

全局样式表的 `url()` 指名插件的一个文件：相对于插件目录（放 `plugin.toml` 的那个，无论该规则在 `styles` 的哪个文件里）的路径，例如 `url(icons/ts.svg)` 或 `url('./icons/ts.svg')`。Tern 在安装样式表时解析它，清单 `styles` 和 `tern.css` 的样式表一视同仁，并且每张图只加载一次，无论多少规则和行用到它，在 UI 线程之外：行在它加载完成后才画上它。

- `background-image` 可以画 SVG、PNG、JPEG、GIF、WebP、BMP、ICO 和 TIFF 文件（动画取第一帧），每边至多 4096 px。位图的自然 CSS 尺寸就是它的像素尺寸。`background-size`、`-position` 和 `-repeat` 照常生效。这样加载的 SVG 是一张独立的图：样式表样式化使用它的元素，而不是它里面的形状。那些样式要放进 SVG 本身。它的 `<text>` 用文档的字体画：已安装的字体和应用注册的字形（Tern 自带的字体）。
- `data:` URL（`data:image/svg+xml,…`，base64 或百分号编码）在图片属性里可用，远程主机的样式表里也是。`url(#id)` 这样的本地 fragment 引用，例如滤镜或遮罩，按原样保留。
- 被拒绝并按每个 URL 记一次日志 `plugin style sheet url() …`（带插件 id）的有：绝对路径、其他 scheme（`https:`、`file:`）、`..`、越出插件目录的链接、缺失的文件，以及远程主机样式表里的任何 `url()` 文件（它们的文件在那台主机上）。被拒绝的 `url()` 什么都不画；它所在规则的其余部分照常生效。
- 路径是字面量：不做百分号解码，`?query` 或 `#fragment` 被忽略。
- `url()` 也可以用在自定义属性里（`--icon: url(a.svg)` 然后 `background-image: var(--icon)`）：它在属性声明的地方解析。
- `mask-image` 可以画一个渐变、一张来自 `url()` 的图，或一个由 `url(#id)` 引用的本地 SVG `<mask>`。要给单色图标上色，用它的透明剪影作遮罩，并把 `background-color` 设成你想要的颜色。文件和 `data:` 图片遮罩遵循与背景相同的 URL 规则。

### 文件图标

Files 窗格的行报出它们的条目名，好让样式表给每个条目自己的图标，就像 VS Code 图标主题那样。每行 `.ft-row` 和它的图标盒 `.ft-ic`（14×14 px，装着自带的 `svg.ico`：Tern 自己给该条目的图标，Material Icon Theme 的字形，用行的文本色）携带：

| 属性 | 值 |
| --- | --- |
| `data-name` | 条目名，小写：`cargo.lock`、`.env`、`foo.test.ts`。紧凑文件夹链的行（`app/tern/src`）报它最后一个文件夹。 |
| `data-ext` | 名字最后一个点之后的文本，小写，不带点：`archive.tar.gz` 的 `lock`、`ts`、`gz`。文件夹、`.env` 这样的点文件、没有点（`justfile`）或以点结尾的名字为空。 |
| `data-kind` | `dir` 或 `file`（链接算它指向的东西）。 |
| `data-open` | 仅文件夹：展开时 `true`，收起时 `false`。 |

这些对本地和远程根都成立，并跟着行滚动。`.ft-ic` 带有 `background-repeat: no-repeat`、`background-position: center` 和 `background-size: contain`，所以主题设置 `background-image` 并藏起自带的字形：

```css
/* every file without a better match */
.ft-ic[data-kind='file'] { background-image: url(icons/file.svg); }
/* by extension */
.ft-ic[data-kind='file'][data-ext='ts'] { background-image: url(icons/typescript.svg); }
/* by a multi-part extension: a suffix match */
.ft-ic[data-kind='file'][data-name$='.test.ts'] { background-image: url(icons/test-ts.svg); }
/* by exact name */
.ft-ic[data-kind='file'][data-name='cargo.lock'] { background-image: url(icons/lock.svg); }
/* folders, collapsed and expanded, by name */
.ft-ic[data-kind='dir'] { background-image: url(icons/folder.svg); }
.ft-ic[data-kind='dir'][data-open='true'] { background-image: url(icons/folder-open.svg); }
.ft-ic[data-kind='dir'][data-name='src'] { background-image: url(icons/folder-src.svg); }
.ft-ic[data-kind='dir'][data-name='src'][data-open='true'] { background-image: url(icons/folder-src-open.svg); }
/* hide the stock glyph wherever the theme paints */
.ft-ic[data-kind] > svg.ico { display: none; }
```

特异性决定匹配之间的胜负，所以主题要像上面那样从一般到具体排列，像 VS Code 解析一个图标那样：精确名（`fileNames`、`folderNames` / `folderNamesExpanded`），然后是最长的匹配后缀（`data-name` 上的 `$=`），然后是扩展名（`fileExtensions`），然后是默认（`file`、`folder` / `folderExpanded`）。每个属性都增加同样的特异性，所以给更具体的规则多加一个属性（`[data-kind='file']`），或把它放在样式表的后面。名字按小写匹配：属性就是小写的。从图标主题的 JSON 生成样式表就是对它的映射做一遍循环；一千条规则的主题只花费可见行用到的那些图标。

## 完整示例

### 标签页与窗口标题

```lua
local function basename(path: string): string
	return string.match(path, "([^/]+)/*$") or path
end

tern.chrome.tab_title(function(tab)
	if tab.name then
		return nil
	end
	local cwd = tab.cwd or ""
	local dir = if cwd == "" then "~" else basename(cwd)
	local label = if tab.program == "" then dir else dir .. " · " .. tab.program
	if tab.panes > 1 then
		label ..= string.format(" (%d)", tab.panes)
	end
	return label
end)

tern.chrome.window_title(function(win)
	if win.tab == nil then
		return nil
	end
	return win.space .. " — " .. win.tab
end)
```

### 来自聚焦目录的 segment

这个 segment 只依赖 `pane.cwd`，它是输入的一部分，所以缓存恰好是对的：每个目录只读一次文件。

```lua
local function first_word(path: string): string?
	if not tern.fs.exists(path) then
		return nil
	end
	local ok, text = pcall(tern.fs.read, path)
	if not ok then
		return nil
	end
	return string.match(text, "^%s*(%S+)")
end

tern.chrome.status(function(pane)
	local cwd = pane.cwd
	if cwd == nil or cwd == "" then
		return nil
	end
	local version = first_word(cwd .. "/.nvmrc")
	if version == nil then
		return nil
	end
	return { { text = "node " .. version, tone = "muted" } }
end)
```

### 由进程喂给的 segment

这个插件每分钟轮询一次 `gh`，取等待你评审的拉取请求数量，每次答案后调用 `tern.chrome.refresh()`，让 segment 显示新的计数。点击这个 segment 运行插件的命令。

```lua
local pending: number? = nil

local function segments(_pane: PaneInfo): { StatusSegment }?
	if pending == nil or pending == 0 then
		return nil
	end
	return {
		{ text = tostring(pending) .. " to review", icon = "branch", tone = "accent", command = "plugin.reviews.open" },
	}
end

local function poll()
	tern.process.run({ "gh", "search", "prs", "--review-requested=@me", "--state=open", "--json", "number" }, { timeout_ms = 15000 }, function(result, _cx)
		if result.status == 0 then
			local ok, list = pcall(tern.json.decode, result.stdout)
			if ok then
				pending = #list
				tern.chrome.refresh() -- drops the cached segments and redraws
			end
		end
		tern.timer(60000, poll)
	end)
end

tern.chrome.status(segments)
tern.command({
	id = "open",
	title = "Open review queue",
	run = function(cx)
		cx:open("https://github.com/pulls/review-requested")
	end,
})
poll()
```

`tern.process.run` 在 iOS 上引发错误；打算在 iPad 上工作的插件先检查 `tern.runtime.os`。见[文件、进程与存储](/notes/tern/guides/io/)。

### 给 segment、小部件和块上样式

`plugin.toml`：

```toml
styles = ["reviews.css"]
```

`reviews.css`：

```css
#widgetbar .wg-seg[data-plugin='reviews'] {
	padding: 0 6px;
	border-radius: 4px;
	background: var(--accent-fill);
	color: white;
}

#widgetbar .wg[data-widget='reviews/reviews'] .wg-ring {
	color: var(--warn);
}

.sf-main[data-surface='plugin.reviews.queue'] [data-role='reviews.stale'] {
	color: var(--t4);
}
```

以及窗口半在运行时切换的一个样式表：

```lua
local compact = false

tern.command({
	id = "compact",
	title = "Toggle compact review rows",
	run = function(_cx)
		compact = not compact
		tern.css("density", if compact then ".sf-main[data-surface='plugin.reviews.queue'] .sf-item { min-height: var(--sf-lh); }" else "")
	end,
})
```

## 另见

- [构建视图](/notes/tern/guides/views/)：节点种类、`role` 与 `tone` prop。
- [视图样式](/notes/tern/styles/)：视图节点的钩子、[CSS 变量](/notes/tern/styles/variables/)和[受支持的 CSS](/notes/tern/styles/css/)。
- [命令、按键与覆盖](/notes/tern/guides/commands/#action-names)：segment `command` 用的动作名。
- [窗口 API](/notes/tern/reference/api-window/)：`TabInfo`、`PaneInfo`、`StatusSegment`、`WidgetSpec`、`WidgetView`。
- [限制](/notes/tern/reference/limits/)：预算和 styles 的大小限制。
- [自定义主题](/notes/tern/guides/themes/)：不用插件，用一个 CSS 文件给 Tern 重新着色和重塑样式，包括它的终端调色板。
