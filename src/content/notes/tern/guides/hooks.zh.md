---
title: "主机钩子与生成过滤器"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/hooks"
published: true
---

主机钩子让插件的主机那半对机器上窗格的所作所为做出反应：命令开始
或结束、目录或标题变化、程序退出。生成过滤器（spawn filter）走得更
远，它在一个 shell 的程序、参数、目录和环境启动之前改写它们。本页
涵盖这些事件、它们的处理器可以做什么、过滤器的契约，以及这一切在
哪里运行。

## 钩子在哪里运行

钩子属于主机那半，它运行在窗格运行的地方：

- **有会话守护进程时**（通常情形），每个插件的主机那半在守护进程
  里自己的 worker 线程上运行。钩子听到守护进程运行的每个窗格，无论
  哪个窗口显示它，并且在没有窗口打开时继续运行。
- **没有守护进程时**，窗口自己运行它的窗格，该窗口就为它自己的
  窗格运行主机那半及其钩子。你的代码没有任何变化，但
  `tern.pane.list()` 和事件只覆盖那个窗口的窗格，效果也只到达那个
  窗口。
- **远程主机**为它们的窗格运行它们自己插件的主机那半。你机器上的
  主机那半从不知道远程主机的窗格；你的窗口那半通过窗口事件知道。
- **iOS** 不运行主机那半。

因为主机那半运行在守护进程里，那里的 `tern.getenv`、`tern.fs` 和
`tern.process` 看到的是守护进程的环境和机器，而不是某个窗口的。

## 事件

`host.luau` 中的 `tern.on(name, fn)` 订阅 `fn`：

| 事件 | 触发时机 | 载荷 |
| --- | --- | --- |
| `command_started` | shell 报告一条命令行开始运行 | `{pane, line, cwd?}` |
| `command_finished` | 该命令结束 | `{pane, line, status, took_ms}` |
| `cwd` | 窗格的工作目录变化 | `{pane, path}` |
| `title` | 窗格的标题变化 | `{pane, title}` |
| `pane_exited` | 窗格的程序退出 | `{pane, status}` |
| `process_exit` | 一个 `tern.process.run` 的子进程在启动它的 VM 消失（重载、守护进程升级）之后结束 | `{pid, status, stdout, stderr, timed_out}`；见[事件](/notes/tern/reference/events/#unload-and-process_exit) |
| `unload` | 重载即将替换该插件，或它正被关闭 | 无（`fn(cx)`） |
| `spawn` | 一个 shell 窗格即将启动 | 生成 spec；见[下方](#the-spawn-filter) |
| `reopen` | 一个 agent 聊天的会话即将再次打开（守护进程重启、重新打开的标签页、fork） | 见[下方](#the-reopen-filter) |

- `pane` 是窗格在此主机上的 id，即 `tern.pane.write` 接受的 id。
- `line` 是 shell 报告的命令行，按输入原样（别名未展开）。`cwd`
  是命令启动时 shell 的目录，若已知。
- `status` 是退出状态；`took_ms` 是命令运行了多久，以毫秒计，由
  主机测量。
- `command_started` 和 `command_finished` 需要 shell 集成，由它
  报告命令行。`command_finished` 只对开始被看到的命令触发。

主机不认识的事件名会在 `tern.on` 调用处抛出异常。一个插件的处理
器在它的 worker 上按注册顺序运行。每个插件有自己的 worker，所以
不同插件的处理器并发运行，没有确定的顺序。每次处理器调用都有主机
的 2 s 预算；慢的一个只拖慢它自己的插件。

## 钩子的 `cx`

事件处理器收到 `(ev, cx)`。这个 `cx` 把效果发送到事件所在窗格的
窗口，即显示该窗格会话的每个窗口：

| 方法 | 效果 |
| --- | --- |
| `cx:toast(level, text, sub?)` | 一条 toast；`level` 是 `"success"`、`"info"`、`"warning"` 或 `"error"` |
| `cx:open(target)` | 以窗格中点击链接的方式打开路径或 URL，因此适用每个窗口的路由 |
| `cx:copy(text)` | 把 `text` 放上剪贴板 |

没有窗口挂接时，效果被丢弃。钩子碰不到布局、面板或窗口的状态：
那是窗口那半的工作（窗口事件见[布局与工作区](/notes/tern/guides/layout/#window-events)）。

## 写入窗格

`tern.pane.write(pane, text)` 把 `text` 写进窗格的伪终端，就像键入
一样。以 `"\r"` 结尾来运行一条命令；去掉 `"\r"` 则把文本留在提示符
上，等人确认。写入在处理器返回之后应用，已不存在的窗格被忽略。

`tern.pane.list()` 返回此主机上程序尚未退出的每个窗格，形如
`{pane, cwd?, program, title, busy}` 记录。`program` 是程序的
名字，或插件块的块种类；块窗格在其 `init` 运行之前就被列出。
`busy` 报告正在运行的 shell 集成命令，而不是一般意义上的进程
活跃度。

```lua
local function title_of(pane: number): string?
	for _, info in tern.pane.list() do
		if info.pane == pane then
			return info.title
		end
	end
	return nil
end
```

往 shell 里写很强大，也很容易出错：人可能正在打字，或者一个全屏
程序可能正在运行。优先把命令留在提示符上而不是直接运行，并且只在
响应那个人刚在该窗格里做的事情时写入。

## 生成过滤器

一个 `spawn` 处理器在此主机上的每个 shell 窗格启动之前运行（插件
块不生成进程，永远不会到达它）。它接收 spec，返回要使用的 spec，
或 `nil` 表示保持不变：

```lua
tern.on("spawn", function(spec: SpawnSpec): SpawnSpec?
	spec.env.EDITOR = "nvim"
	return spec
end)
```

| 字段 | 内容 |
| --- | --- |
| `program` | 程序，已经解析：登录 shell（例如 `/bin/zsh`），除非窗格被要求运行别的东西 |
| `args` | 其参数，包括守护进程添加的登录标志 |
| `cwd` | 窗格将启动的目录 |
| `env` | Tern 为窗格设置的变量，按名字 |

`env` 只包含 Tern 在窗格继承的环境之上添加的东西，不包含被继承的
环境本身。在守护进程的窗格里，那是 `TERN_IDENTITY`、`TERN_PANE`、
`TERN_PANE_SOCKET`、`TERN_WINDOW_KEY`、`TERN_WINDOW_SOCKET`（空）、
`TERN_EXE`、`TERN_LENSES`、`TERN_COMPLETE` 和 `TERN_BLOB_DIR`。所以
你可以添加变量并覆盖这些，但不能移除一个继承的变量：移除一个键
只会让 Tern 不去设置它。用 `tern.getenv` 读继承的值。

返回的表如何应用：

- `program` 和 `args` 缺失时，保持它们之前的值。
- `cwd` 缺失或不是目录时，被忽略：窗格从它本会开始的地方启动。
  守护进程会展开开头的 `~`。
- `env` 被当作完整的集合：你移除的键不被设置，新键被添加。返回你
  收到的 spec 并就地修改，而不是一个只含你改动的新表。

守护进程会等待过滤器，所以它是同步的且要短：

- **顺序。** 带 `spawn` 处理器的插件按插件 id 顺序运行，每个收到
  上一个的结果。一个插件内的多个处理器按注册顺序运行。
- **每个插件 50 ms。** 窗格为每个插件的回答至多等 50 ms，从请求
  入队时算起，所以 worker 花在完成另一个处理器上的时间也算在内。
  迟到的回答被丢弃，窗格以原来的 spec 启动，日志写
  `plugin spawn filter took over 50 ms; skipped`。
- **不等待进程或请求。** `tern.process.run` 和 `tern.fetch` 在窗格
  启动之后才回调。使用 `tern.fs`、`tern.kv` 和字符串工作，并提前
  缓存任何慢的东西。
- **失败。** 抛出异常的处理器，或返回表和 `nil` 之外的东西的处理器，
  让 spec 保持原样，并向每个窗口 toast，因为此时还没有窗格可以
  指向。

窗口在没有守护进程的情况下运行窗格时，过滤器也会运行。那里
`env` 保存的是那个窗口的变量（`TERN_WINDOW_SOCKET`、
`TERN_WINDOW_PANE`、`TERN_EXE`、`TERN_LENSES`、`TERN_COMPLETE`、
`TERN_BLOB_DIR`）。

## reopen 过滤器

当会话守护进程在结束之后再次启动（崩溃、更新、重启）时，一个曾
在运行 omp 或 `tern acp` 聊天的窗格会在同一个会话上再次运行它：
在 shell 的第一个提示符上键入 `omp --restore FILE`，或 agent 窗格
自己的命令带上该标志重新启动。重新打开关闭的标签页用 `--resume`
以同样的方式带回其窗格的聊天，一次聊天的 `/fork` 用 `--fork` 打开
它的窗格。Tern 只认识 `omp` 和 agent 命令，不认识你启动聊天时用的
包装程序，所以 `sandbox -k omp` 会以裸的 `omp` 回来。

一个 `reopen` 处理器指明代替 Tern 的命令要运行什么。Tern 仍会在
其后添加标志和会话：

```lua
-- Chats run as `sandbox -k omp` or `sandbox -p omp` come back sandboxed.
tern.on("reopen", function(ev: ReopenEvent): string?
	local sandbox = ev.line and string.match(ev.line, "^sandbox %-[kp] ")
	if sandbox and ev.command == "omp" then
		return sandbox .. ev.command
	end
	return nil
end)
```

`ev.line` 是窗格的 shell 当时运行的命令行，`ev.command` 是 Tern
本要运行的，`ev.how` 表示恢复、还原还是 fork，`ev.session` 是它
打开的会话。过滤器像 `spawn` 一样等待（每个插件 50 ms，按插件 id
顺序）。每个字段和规则见[事件](/notes/tern/reference/events/#the-reopen-filter)。

## 完整示例：项目

这个主机那半给每个新 shell `TERN_PROJECT`，即它启动所在的 git
仓库的名字；对运行超过 30 秒的命令 toast，并记住最近 20 条；还把
`gti` 打错的字纠正，把纠正后的命令放在提示符上。

`plugin.toml`：

```toml
schema = 1
id = "projects"
name = "Projects"
version = "0.1.0"
description = "TERN_PROJECT in new shells, toasts for slow commands."
host = "host.luau"
```

`host.luau`：

```lua
--!strict
-- New shells get TERN_PROJECT (the name of the git repository they start
-- in); commands that run longer than SLOW_MS toast when they finish; a
-- `gti` typo is corrected on the prompt, waiting for Enter.

local SLOW_MS = 30000

local function repo_root(dir: string): string?
	local at: string? = dir
	while at and at ~= "" do
		if tern.fs.exists(at .. "/.git") then
			return at
		end
		at = string.match(at, "^(.*)/[^/]*$")
	end
	return nil
end

tern.on("spawn", function(spec: SpawnSpec): SpawnSpec?
	local root = if spec.cwd then repo_root(spec.cwd) else nil
	if not root then
		return nil
	end
	spec.env.TERN_PROJECT = string.match(root, "[^/]+$") or root
	return spec
end)

local function title_of(pane: number): string?
	for _, info in tern.pane.list() do
		if info.pane == pane then
			return info.title
		end
	end
	return nil
end

tern.on("command_finished", function(ev: CommandFinishedEvent, cx: EffectCx)
	if ev.took_ms < SLOW_MS then
		return
	end
	local seconds = ev.took_ms // 1000
	local where = title_of(ev.pane) or ("pane " .. ev.pane)
	if ev.status == 0 then
		cx:toast("success", ev.line, string.format("Finished in %ds · %s", seconds, where))
	else
		cx:toast("error", ev.line, string.format("Exit %d after %ds · %s", ev.status, seconds, where))
	end
	local recent = tern.kv.get("slow") or {}
	table.insert(recent, 1, { line = ev.line, status = ev.status, took_ms = ev.took_ms })
	while #recent > 20 do
		table.remove(recent)
	end
	tern.kv.set("slow", recent)
end)

tern.on("command_finished", function(ev: CommandFinishedEvent, _cx: EffectCx)
	local rest = string.match(ev.line, "^gti (.*)$")
	if ev.status == 127 and rest then
		tern.pane.write(ev.pane, "git " .. rest) -- no "\r": Enter runs it
	end
end)
```

在 `~/work/stencil/crates` 里打开一个标签页，得到一个 shell，
`echo $TERN_PROJECT` 打印 `stencil`。运行 `gti status` 会以
"command not found"（状态 127）失败，然后 `git status` 出现在下一个
提示符上，等待 Enter。

对其中选择的说明：

- **过滤器保持低开销。** `repo_root` 每层目录只做一次 `exists`
  调用，远在 50 ms 之内。在仓库之外它返回 `nil`，让 spec 保持
  原样。
- **它修改它收到的 spec。** 往 `spec.env` 里赋值保留了 Tern 设置
  的变量；返回一个全新的 `{ env = { TERN_PROJECT = … } }` 会把它们
  丢掉。
- **一个事件两个处理器。** 它们在同一个 worker 上按顺序运行；一个
  失败不会阻止另一个。
- **toast 去往命令运行的地方。** `cx` 指向显示该窗格的窗口，窗格
  的标题告诉人是哪一个。
- **`tern.kv` 保存历史。** 这份列表在插件的数据目录里跨重启存活，
  窗口命令可以在那里显示它。两半共享同一个 `kv.json`，所以窗口那
  半能读到主机那半最近设置的值；见[文件、进程与存储](/notes/tern/guides/io/)。
- **键入，而不是运行。** 错字修正省掉了 `"\r"`，所以人不按
  Enter 就什么都不会运行。

## 相关页面

- [主机 API](/notes/tern/reference/api-host/#ternon)与
  [事件](/notes/tern/reference/events/)：每个事件和字段。
- [布局与工作区](/notes/tern/guides/layout/)：窗口事件和窗口 `cx`。
- [架构](/notes/tern/concepts/architecture/)：主机那半在哪里运行。
- [信任与安全](/notes/tern/concepts/security/)：往窗格写入意味着什么。
