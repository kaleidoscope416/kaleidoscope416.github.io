---
title: "命令、按键与覆盖"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/commands"
published: true
---

插件的窗口那半可以给命令面板添加行、把组合键绑定到动作，以及接管
Tern 的内置命令。这三者都只在窗口侧：它们运行在窗口的 UI 线程上，
位于插件的窗口 VM 里，且每次调用都会拿到一个全新的窗口 `cx`。

```lua
tern.command({
	id = "scratch",
	title = "Open scratch file",
	icon = "file",
	keys = { "ctrl+alt+shift+s" },
	run = function(cx)
		cx:open(tern.plugin.data .. "/scratch.md", "beside")
	end,
})
```

## 命令

`tern.command(def)` 添加一条面板行和一条运行它的动作。该行列在
`group` 下，当它从面板被选中、通过绑定的组合键按下、作为状态段被
点击、或在用户的 `keybinds` 中被点名时，运行 `run(cx)`。

| 字段 | 必需 | 含义 |
| --- | --- | --- |
| `id` | 是 | ASCII 字母、数字、`_` 和 `-`；不能是 `bind`。动作名是 `plugin.<plugin>.<id>`。 |
| `title` | 是 | 面板和 Settings › Keyboard 中的标签。 |
| `description` | 否 | Settings › Keyboard 中命令下方的一条提示。 |
| `icon` | 否 | Tern 图标名（`file`、`terminal`、`sparkle`、`branch`、…），或包自己的图标（[`[icons]`](/notes/tern/reference/manifest/#icons)），后者优先。缺失或未知：`puzzle`。 |
| `group` | 否 | 面板和 Settings › Keyboard 中的分组。默认：本地化的清单 `name`。 |
| `keys` | 否 | 默认组合键，加进插件绑定层的方式与 `tern.bind` 完全相同。 |
| `available` | 否 | `fn(cx) -> boolean`：这一行现在是否显示。 |
| `run` | 是 | `fn(cx)`：命令做什么。 |

坏的 `id` 在调用处抛出：`tern.command: bad id`。注册插件已注册过的
id 会替换那一行及其默认 `keys`。在语言环境变化时更新标签时，要把
keys 一并再传。设置搜索匹配标题、描述和动作名。Reset 恢复预设
留给空闲按键上的插件快捷键。

`available` 在面板每次列出插件行时运行，受 4 ms 格式化器预算
约束。除 `nil` 和 `false` 之外的任何值都显示这一行。出错或超预算
会隐藏这一行并 toast 失败；一次超预算的检查会暂停（先是 5 s，若
持续触发则更久），其行在暂停结束前保持隐藏。让它只做几次表查找：
每次打开面板它都会运行。

`run` 有普通的 50 ms 窗口预算。它的失败以
`Plugin <name>: command <id> failed` toast，`available` 的失败以
`available plugin.<plugin>.<id>`。见[运行时、预算与
JIT](../concepts/runtime.md)。

## 动作名

动作名是一个组合键、状态段的 `command` 或 `keybinds` 条目所运行的
东西。插件可以像命名自己的一样自由地命名内置动作和其他插件的
动作。

| 形式 | 运行什么 |
| --- | --- |
| 一条命令 id：`new_tab`、`split_right`、`close_pane`、`layout:rail`、`move_pane:left`、… | 一条内置面板命令。 |
| `palette`、`goto_tab:N`、`last_tab`、`focus_pane:DIR`、`resize_split:DIR`、`find_older`、`find_newer`、`scroll_top_at_shell`、`scroll_bottom_at_shell` | 不是面板命令的内置动作。 |
| `text:BYTES` | 把字节写到聚焦终端的程序（`\e`、`\r`、`\n`、`\t`、`\\` 转义）。 |
| `edit.*`、`editor.*`、`markdown.*`、`git.*`、`sqlite.*`、`notebook.*`、`board.*` | 接受它们的那些视图的组合键。 |
| `plugin.<plugin>.<id>` | 一个插件的 `tern.command`。 |
| `plugin.<plugin>.bind.<n>` | 一个插件的第 `n` 个函数绑定。 |

[内置动作](/notes/tern/reference/actions/)列出每个名字。插件动作只在
它运行时才检查：指向未加载插件或命令的 `plugin.<plugin>.<id>`
解析没问题，按下时 toast `No plugin has this action`。

## 绑定

`tern.bind(chord, action)` 把一个组合键绑定到一个动作名或一个
函数。

```lua
tern.bind("ctrl+alt+shift+n", "new_tab")
tern.bind("ctrl+alt+shift+j", "plugin.scratch.scratch")
tern.bind("ctrl+alt+shift+y", function(cx)
	local pane = cx.session:focused()
	if pane then
		cx:run(pane, "git status\r")
	end
end)
```

组合键的拼法与 `settings.json` 的 `keybinds` 相同：`+` 连接修饰键
（`ctrl`、`alt` 或 `opt`、`shift`、`cmd` 或 `super`）加一个键，
`>` 连接序列（`ctrl+a>c`）。单独一个修饰键表示该键被敲一下，只在
敲击序列中如此（`shift>shift`：半秒内按两次 Shift；Tern 的
`cmd>cmd` 会问 Carly）。在 PC 键盘上（Windows、Linux，以及开了
`swap_ctrl_cmd` 的 macOS），`cmd` 指 Windows 或 Super 键，与
`keybinds` 中一致。

函数绑定得到的动作名是 `plugin.<plugin>.bind.<n>`，按插件函数绑定
的创建顺序从 0 编号。插件增加或重排绑定时编号会变，所以插件之外的
任何东西都不该点名它；想让用户能重绑定这个动作，就注册一条
`tern.command`。

只有当 `action` 既不是字符串也不是函数时，`tern.bind` 才抛出
异常。解析不了的组合键，或解析不了的动作名，会被留在键映射之外，
并在日志里记一条 `plugin bind left out` 警告。

## 键映射分层

键映射分层构建，每层从它下面的层取键：

| 层，从低到高 | 来源 |
| --- | --- |
| 默认 | Tern 的内置键映射。 |
| 预设 | `settings.json` 的 `keymap`（另一款终端的默认，比如 `tmux`）和 `keymap_prefix`。 |
| 插件绑定 | 每个插件的 `tern.bind` 和命令 `keys`，按插件 id 顺序。 |
| 用户 | `settings.json` 的 `keybinds`。 |

插件只加键。当默认层或预设层已经绑定了相同的键、绑定了这些键开头
的一个序列、或绑定了一个以它们开头的组合键时，插件绑定会被留在
外面，并给出警告 `plugin bind left out: the preset binds these
keys`（预设只绑 `ctrl+b` 就会把插件的 `ctrl+b>x` 挡在外面）。只要
那条确切的序列空闲，插件就可以在预设的前缀下加一个新序列。两个
插件绑定相同键时共享绑定：两个动作都按插件顺序留在它上面，一次
按下运行第一个适用的。

用户层总是赢。一条 `keybinds` 条目替换其键的所有绑定，包括插件
绑定，而 `"unbind"` 或 `[]` 移除插件的组合键而不替换它。

选默认层留下的空闲组合键：hello fixture 用的是
`ctrl+alt+shift+h`。绑定在每次重载时、以及插件在运行时注册绑定或
命令时都会重建。

## `settings.json` 里的插件动作

用户绑定插件动作的方式与内置动作相同，且它们的条目位于每个插件
之上：

```json
{
	"keybinds": {
		"cmd+shift+j": "plugin.scratch.scratch",
		"ctrl+alt+shift+h": "unbind"
	}
}
```

条目也可以是按优先级排列的动作名列表；一次按下运行焦点所在处第一
个适用的。Preferences 的 Keyboard 页列出生效的插件动作，描述为
"A plugin's action"。

## 覆盖

`tern.override(command_id, fn)` 在内置命令 `command_id` 之前运行
`fn(cx)`。返回 `true`（除 `nil` 和 `false` 之外的任何值）则跳过
内置的。

```lua
tern.override("new_tab", function(cx)
	cx:toast("info", "Opening a tab")
	cx:command("new_tab") -- Tern's own new_tab; this override doesn't run again
	return true
end)
```

`command_id` 是任何内置命令 id：上表第一行的那些名字，如
`new_tab`、`split_right`、`close_pane`、`reload_config` 或
`move_pane:left`。未知的 id 抛出 `tern.override: unknown command`。
不是面板命令的动作（`palette`、`goto_tab:N`、`focus_pane:DIR`、
`edit.*` 家族、…）不能被覆盖。

无论命令是怎么启动的——面板、组合键、菜单栏、工具栏按钮——覆盖
都会运行。对同一命令，每个插件的覆盖按插件 id 顺序、再按插件内的
注册顺序运行，直到一个返回 true。失败的覆盖 toast 并计为 `false`，
所以下一个覆盖、然后内置的，仍然运行。

## 递归守卫

任何插件处理器运行期间，窗口的整个插件运行时被从窗口中取出，在
处理器返回时放回。处理器能触及的、会咨询插件的东西都找不到插件：

- `cx:command(id)` 运行 Tern 自己的命令。不会运行对它的任何覆盖，
  无论是调用方的还是其他插件的。
- `cx:open(target)` 运行 Tern 自己的打开。没有 `tern.route.open`
  或 `tern.route.link` 处理器看到它。
- 处理器运行的、会打开文件或链接的内置命令也跳过路由。

这正是让 `new_tab` 的覆盖能调用 `cx:command("new_tab")` 而不递归
的原因，也让路由能对它被问及的路径调用 `cx:open`。这也意味着一个
处理器无法触发另一个插件的覆盖或路由。

由此有两条后果。`cx:command` 只接受内置命令 id：
`cx:command("plugin.other.thing")` 抛出 `unknown command`，因为调用
期间插件动作不可触及。而在处理器期间做出的注册（运行时注册的
`tern.command`、`tern.bind`、`tern.css` 或 chrome 格式化器）在处理
器返回时生效；处理器期间请求的重载在它之后运行。

## 窗口的 `cx`

每个窗口处理器收到的 `cx` 只对那一次调用有效（见[布局与
工作区](layout.md#the-window-cx)）。它的动作：

| 成员 | 效果 |
| --- | --- |
| `cx:run(pane, text)` | 把 `text` 键入窗格的程序；以 `"\r"` 结尾来运行一行。没有程序时抛出 `no program runs in that pane`。 |
| `cx:open(target, how?)` | Tern 自己对路径或 URL 的打开；路由不运行。带 `how` 时，路径在按 `how` 放置的文件块中打开。不带时，目标按在聚焦窗格中点击链接的方式打开。 |
| `cx:new_block(kind, args?, how?, opts?)` | 在当前主机上打开插件块 `kind`（`"<plugin>.<block>"`）；返回其窗格，当那里没有 Ready 插件定义该种类时返回 `nil`。`opts` 接受 `focus`，以及 [按保存的大小打开](/notes/tern/reference/api-window/#opening-at-a-saved-size)所需的 `target`、`dir` 和 `ratio`。 |
| `cx:command(id)` | 按 id 运行一条内置命令；覆盖不运行。 |
| `cx:pick(opts)` | 请用户在聚焦窗格上方从 `opts.items` 中选一个；返回所选条目的 awaitable，被取消时为 `nil`（[询问用户](/notes/tern/reference/api-window/#asking-the-user)）。 |
| `cx:prompt(opts?)` | 请用户在聚焦窗格上方键入一行；返回文本的 awaitable，被取消时为 `nil`。 |
| `cx:toast(level, text, sub?)` | 显示一条 toast；`level` 是 `"success"`、`"info"`、`"warning"` 或 `"error"`。 |
| `cx:copy(text)` | 把 `text` 放上剪贴板。 |
| `cx.session` | 窗口的窗格和标签页（[布局与工作区](/notes/tern/guides/layout/#reading-the-session)）。 |
| `cx.layout` | 分割、标签页、焦点和工作区（[布局与工作区](/notes/tern/guides/layout/#arranging-panes)）。 |

`how` 是 `default`、`beside`、`below`、`split`、`tab`、`replace`、
`over`、`preview` 或 `glimpse` 之一；其他任何值抛出
`unknown how`。`over` 把新块放进聚焦窗格的槽位，在该块关闭时把那个
窗格还回来；`glimpse` 把它显示在整个标签页上方，直到下一次在它
之外点击（[how 值](/notes/tern/reference/api-window/#window-cx)）。见
[路由打开与链接](/notes/tern/guides/routing/#open-requests)。

## 完整示例

### 只在适用处显示的命令

```lua
local function focused_pane(cx)
	local id = cx.session:focused()
	if id == nil then
		return nil
	end
	for _, pane in cx.session:panes() do
		if pane.pane == id then
			return pane
		end
	end
	return nil
end

tern.command({
	id = "cargo_test",
	title = "Run cargo test",
	icon = "terminal",
	group = "Rust",
	keys = { "ctrl+alt+shift+t" },
	available = function(cx)
		local pane = focused_pane(cx)
		return pane ~= nil and pane.cwd ~= "" and tern.fs.exists(pane.cwd .. "/Cargo.toml")
	end,
	run = function(cx)
		local pane = focused_pane(cx)
		if pane then
			cx:run(pane.pane, "cargo test\r")
		end
	end,
})
```

`available` 读的是窗口所运行机器的磁盘。对远程主机上的窗格，
`pane.cwd` 指的是那个主机上的目录，所以这个检查会替错误的机器
回答；改为以窗口知道的东西作为门槛，或接受在那里也显示这一行。

### 复制聚焦的目录

```lua
tern.bind("ctrl+alt+shift+c", function(cx)
	local id = cx.session:focused()
	for _, pane in cx.session:panes() do
		local cwd = pane.cwd
		if pane.pane == id and cwd and cwd ~= "" then
			cx:copy(cwd)
			cx:toast("success", "Copied directory", cwd)
			return
		end
	end
end)
```

### 在仓库根目录开新标签页

这个覆盖在聚焦窗格的 git 仓库根目录打开新标签页，其余一切交给
内置的：

```lua
local function repo_root(dir: string): string?
	local at = dir
	while at ~= "" and at ~= "/" do
		if tern.fs.exists(at .. "/.git") then
			return at
		end
		at = string.match(at, "^(.*)/[^/]*$") or ""
	end
	return nil
end

tern.override("new_tab", function(cx)
	local id = cx.session:focused()
	for _, pane in cx.session:panes() do
		local cwd = pane.cwd
		if pane.pane == id and cwd and cwd ~= "" then
			local root = repo_root(cwd)
			if root then
				cx.layout:new_tab({ cwd = root })
				return true
			end
		end
	end
	return false -- Tern's own new_tab runs
end)
```

返回 `false` 把命令交还回去。调用 `cx:command("new_tab")` 并返回
`true` 效果相同，且有机会在前后行动。

### 先问名字，再问远程

需要输入的命令就地提问，在它要作用的窗格上方，而不是开一个分割
来读输入。`cx:prompt` 和 `cx:pick` 返回 awaitable；每个答案随一个
全新的 `cx` 到达，`nil` 表示用户关闭了提问：

```lua
local function quote(s: string): string
	return "'" .. s:gsub("'", "'\\''") .. "'"
end

tern.command({
	id = "push_branch",
	title = "Push a new branch…",
	icon = "branch",
	run = function(cx)
		local pane = cx.session:focused()
		if not pane then
			return
		end
		cx:prompt({ placeholder = "Branch name", icon = "branch", action = "next" })
			:next(function(name, _err, cx)
				if not name or name == "" or not cx then
					return
				end
				cx:pick({
					placeholder = "Push " .. name .. " to…",
					icon = "branch",
					action = "push",
					items = {
						{ label = "origin", detail = "your fork", remote = "origin" },
						{ label = "upstream", detail = "the main repository", remote = "upstream" },
					},
				}):next(function(item, _err, cx)
					if item and cx then
						cx:run(pane, "git switch -c " .. quote(name) .. " && git push -u "
							.. item.remote .. " HEAD\r")
					end
				end)
			end)
	end,
})
```

第二个提问从第一个的答案处打开：选择器在答案到达之前已经关闭，
所以一串提问读起来是一个流程。

## 另见

- [内置动作](/notes/tern/reference/actions/)：每个动作和命令 id。
- [窗口 API](/notes/tern/reference/api-window/)：`tern.command`、
  `tern.bind`、`tern.override` 和 `cx` 类型。
- [Chrome 与样式](/notes/tern/guides/chrome/#status-segments)：点击时运行动作的
  状态段。
- [调试](/notes/tern/guides/debugging/)：找出被留在外面的绑定和失败的处理器。
