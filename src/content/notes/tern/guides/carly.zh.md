---
title: "扩展 Carly"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/carly"
published: true
---

桌面窗口插件给 Carly 这个有状态的 Lua 工具扩展的是函数，而不是
JSON-schema 工具。每个已加载的本地窗口插件所注册的导出和请求
上下文默认对 Carly 可用。仅主机插件和远程插件无法提供这些集成。

## 内置窗口工具

Carly 无需插件就能检查和操作活动的 Tern 窗口：

- `inspect` 列出会话、主机、标签页、窗格、agent 和进程；
  `object="block"` 返回 screen、board、Markdown、browser 等块的
  类型化状态。`read_block` 返回它们的内容。
- `inspect object="settings"` 把每个持久化设置按点分键连同其值、
  类型、可选项、范围和描述列出。`configure` 应用这些键的一个
  补丁；接受嵌套对象和点分路径。
- `session` 切换、创建、重命名和关闭会话。`arrange` 重组、重命名
  和重新着色标签页。`actions` 发现并运行内置、插件和键映射动作。
  `processes` 列出本地进程 id 或对其发信号。
- `run_command`、`send_input` 和 `lua` 打开或操作块；Lua 上下文
  也暴露完整的窗口插件 API，包括文件、文档、板、agent、screen、
  browser、数据库、主机和进程，插件自己的 `tern.secrets` 除外。
- `canvas_read`、`canvas_shot`、`canvas_edit` 和 `canvas_history`
  操作 canvas 块：按 id 列出形状及其页面框、文本和样式；把一个
  区域看成一幅图；添加、移动、缩放、旋转、重新着色、改类型、
  组合、对齐、排序或删除形状（每次调用一个撤销步）；以及列出、
  撤销或重做该块的步骤。

## 同步与异步结果

`await(value)` 原样返回同步值，或等待一个 awaitable。例如，
`cx.agents:start(...)` 立即返回新窗格，`cx.agents:list()` 返回
若干行；`await(cx.agents:wait(pane))` 等待一个回复。只有 awaitable
会挂起 Lua 调用。`await_all` 接受一个 awaitable 列表。

## 导出一个函数

把注册放进插件的 `window.luau`：

```lua
local tern = require("tern")

tern.carly.export("current", {
	sig = "() -> {pane: number?}",
	doc = "The pane currently focused in this window.",
}, function(cx, call)
	return { pane = cx.session:focused() }
end)

tern.carly.export("pwd", {
	sig = "() -> string",
	doc = "Run pwd and return its output.",
}, function(cx, call)
	tern.process.run({ "pwd" }, { timeout_ms = 5000 }, function(result, fresh_cx)
		if result.status ~= 0 then
			call:fail(result.stderr)
		else
			call:reply(result.stdout)
		end
	end)
	return call:wait(6000)
end)
```

Carly 用 `help()` 或 `help("plugins.my-plugin")` 发现函数并调用：

```lua
local focused = await(plugins["my-plugin"].current())
local directory = await(plugins["my-plugin"].pwd())
return { focused = focused, directory = directory }
```

`cx, call` 之前的参数是位置参数。即便不用，也要声明这两个尾部
参数：被省略的固定参数以 nil 填充，可选值才不会错位到上下文和
call 句柄上。超出该固定签名的参数会失败；可变参数的导出可以解包
它的参数和尾部句柄。所有结果都是 awaitable，包括立即返回。多个
返回值变成一个数组。值通过 JSON 跨 VM：支持表、字符串、布尔、
有限数和 null；函数、userdata、线程和循环引用会失败并给出出错的
路径。参数和回答封顶为 1 MiB 的编码 JSON：过长的字符串回答被截断
到放得下并以 `[… N bytes cut]` 结尾，任何其他超上限的值直接
失败。缺失返回和缺失回答是一个错误；要得到 null 结果就显式返回
`nil`。

带有给 Carly 的图片的导出返回其文件的路径；她在她的 Lua 调用中用
`see(path)` 看它，所以图片只有在她开口要时才进入她的上下文。

把导出需要的凭据放在 [              ](/notes/tern/reference/api-window/#ternsecrets)
里，而不是 `tern.kv`：Carly 自己的 VM 读不到它们，只能调用使用
它们的导出。

导出名匹配 `[a-z][a-z0-9_]{0,23}`，每个插件至多 16 个。`sig` 和
`doc` 都必需、非空、至多 1024 字节。同名注册会替换它。重载替换
实现而不重置 Carly 的全局变量；任何仍在等待旧插件的调用在该 VM
被丢弃之前失败。

## 稍后回答

函数运行在 UI 线程上，受插件 50 ms 预算约束。慢的工作通过
process、fetch 或 timer API 启动。返回 `call:wait(ms)`，并在一个
回调里用 `call:reply(value)` 或 `call:fail(message)` 回答一次。
默认等待 30000 ms，上限 120000。已有回答、取消、超时或重载之后，
reply/fail 返回 false；此时 `call.cancelled` 读作 true。

call 句柄在函数之后存活。它的 `cx` 不会：回调必须使用它们收到的
全新上下文。不要把作用域化的上下文存进闭包。

## 添加请求数据

```lua
tern.carly.context(function(cx)
	local pane = cx.session:focused()
	return pane and ("Focused pane " .. tostring(pane)) or nil
end)
```

每个插件一个提供者，重新注册即替换。`fn(cx)` 返回字符串或 nil。
插件 VM 对它强制 4 ms 预算；出错和被打断的超额会被省略而不阻塞
提问。成功的结果不会因第二次墙钟检查而被丢弃。已注册的提供者和
导出名出现在带标签的 **Plugins** 标题下。每个插件至多贡献
400 字符，总共 1600。

## 从插件提问

```lua
tern.command({
	id = "explain",
	title = "Ask Carly about this pane",
	run = function(cx)
		cx:ask_carly("Explain the failure in this pane.")
	end,
})
```

`cx:ask_carly(text)` 打开 Carly 并提交一条显示出来的、非空的
提问，可从任何窗口插件上下文发起，包括回调、导出和 Carly 自己的
上下文。

`cx:action(name)` 让插件或 Carly 运行任何动作名，包括另一个已
加载插件的 `plugin.<id>.<command>`、内置命令、键映射动作和聚焦
视图的动作。

## 安排提醒与监视

每个已加载的桌面窗口插件都可以从一个作用域化的窗口回调调用
`tern.carly.schedule(spec)`。插件创建的任务记录 `by =
"plugin:<id>"`。Carly 的 Lua 工具有同样的 API。任务跨重载和启动
持久存在，且只在创建它的窗口中运行。用 `tern.carly.tasks()` 列出
所有窗口的任务，用 `tern.carly.cancel(id)` 删除一个；不存在的 id
返回 false。心跳是内置任务 0，由它的间隔设置管理，而不是被替换或
删除。

```lua
-- A reminder: no check, so the due time starts a Carly turn.
local reminder = tern.carly.schedule({
	title = "Stand-up",
	when = "in 20m",
	prompt = "Remind the user that stand-up starts now.",
})

-- A cheap watch: no model call until a matching command finishes.
tern.carly.schedule({
	title = "Build finished",
	on = "command_finished",
	pane = 14,
	check = [[return function(ev, cx, state)
		if ev.ev == "command_finished" and ev.pane == 14 then
			return {line = ev.line, status = ev.status}
		end
	end]],
	prompt = "The build in pane 14 finished. Read it and summarize the result.",
})
```

一个 `TaskSpec` 有 `title`、`when`/`on` 两者恰取其一、可选的
`check` 源码、`prompt`、锚定 `pane`、`once`、事件监视的
`expires`，以及用于替换的 `id`。时间形式有 `in 20m`、`at 15:00`、
`at 2026-10-04 09:00`、`every 30m`、`daily 09:00`、
`weekdays 09:00` 和 `mon,thu 18:30`。可能启动模型轮次的重复间隔
至少五分钟，无 prompt 的检查则一分钟。事件任务需要 check 或
pane，默认 12 小时后过期（至多七天）。一次性时间和事件监视默认
`once = true`。至多可安排 50 个任务。

check 是返回 `function(ev, cx, state)` 的源码字符串，不是闭包。
每个都在自己的 VM 里同步运行，受 50 ms 预算约束；不要 await。
`state` 以 JSON 持久化。`nil` 表示安静，`false` 结束任务，带
`prompt` 的字符串或表启动一个轮次。没有 prompt 的字符串变成一条
没有模型调用的提醒。没有 check 时，每次触发都启动一个轮次。
check 还会在创建时收到 `dry_run`，在窗口重开后收到 `resume`；跨
重启监视工作时，把当前窗格状态与保存的基线比较。上面的示例只对
实时的 command-finished 事件做出反应，不对 resume。
无效的 spec、编译失败和 dry-run 失败会抛出错误并指明字段。

**Settings › Carly › Scheduled**，或 `carly_tasks` 动作，管理任务
并显示最近十次运行。`TaskInfo` 包含 spec、id、创建它的
`window`、`by`（`carly`、`user`、`plugin:<id>` 或 `heartbeat`）、
`paused`、下一次 RFC 3339 时间，以及 `runs`，其含 `at`、
`outcome`（`quiet`、`said`、`failed`、`missed`、`skipped`）和可选
的 `text`。

## API 能力

安装一个插件就是信任它的本地代码。导出收到一个全新的普通窗口
插件 `cx`；它的共享 API 和后续回调具有正常的插件能力和预算。
Carly 自己的 Lua 工具也能通过这些 API 读环境变量、读写文件、运行
程序、抓取 URL、向任何指定的窗格键入并操作窗口。没有单独的 Carly
审批或按轮次的访问层级。

普通的参数校验、查找错误、操作失败、超时和资源限制仍然适用。
重载不会重置 Carly 的会话内 VM。

见[窗口 API](/notes/tern/reference/api-window/#carly-exports-and-request-context)
和[动作名](/notes/tern/reference/actions/)。
