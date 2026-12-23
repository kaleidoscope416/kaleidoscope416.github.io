---
title: "文件、进程与存储"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/io"
published: true
---

两个半共享同一套 I/O API：同步的文件访问、一个小型键值存储、带回调的子进程和 HTTP 请求、计时器、JSON、环境变量和日志。每次调用都作用于其上下文所在的机器：主机半作用于它所服务的窗格所在的那台机器，窗口半作用于显示窗口的那台机器。

```lua
tern.process.run({ "git", "rev-parse", "--abbrev-ref", "HEAD" }, { cwd = "/srv/api" }, function(result, cx)
	if result.status == 0 and cx then
		cx:toast("info", "Branch", (string.gsub(result.stdout, "%s+$", "")))
	end
end)
```

## 哪台机器，哪个线程

| | 主机半 | 窗口半 |
| --- | --- | --- |
| 机器 | 窗格运行的地方（会话守护进程的机器；其窗格为远程主机）。 | 显示窗口的机器，也包括远程主机的窗格。 |
| 线程 | 插件的工作线程。 | 窗口的 UI 线程。 |
| 每次调用的预算 | 2 秒 Lua 时间。 | 50 毫秒 Lua 时间（chrome 格式化器和 `available` 中为 4 毫秒）。 |
| 回调 `cx` | 无。 | 一个全新的窗口 `cx`。 |

`tern.fs` 和 `tern.kv` 是同步的：调用在磁盘完成时才返回。那段时间是原生的，不计入调用处理器的 Lua 预算，只计入其十个预算的墙钟上限；在窗口半它仍然是 UI 线程的，期间窗口什么也不画。读一个小配置文件没问题；遍历一棵目录树、读一个大文件或碰网络文件系统应放进进程里，或放进主机半。绝不要阻塞 UI 线程：不带 `max_bytes` 的 `tern.fs.read` 用在 FIFO 上、或用在挂载已停止应答的文件上时，会一直等到数据到来，任何预算都打断不了它，于是窗口就挂死了；对任何可能不是普通文件的东西都传 `max_bytes`。

## 文件：`tern.fs`

| 函数 | 作用 |
| --- | --- |
| `tern.fs.read(path) -> string` | 文件的字节，作为一个 Lua 字符串。 |
| `tern.fs.write(path, text)` | 写入 `text`，替换该文件（非原子）。 |
| `tern.fs.list(path) -> {string}` | 目录的条目名，已排序。 |
| `tern.fs.exists(path) -> boolean` | 路径是否存在。绝不引发错误。 |
| `tern.fs.mkdir(path)` | 创建一个目录及其父目录。 |
| `tern.fs.remove(path)` | 删除一个文件、一个符号链接本身，或一个连同其中一切的目录。 |

相对路径相对于插件的目录（`tern.plugin.dir`）解析，所以 `tern.fs.read("templates/row.txt")` 读取的是插件自带的文件。绝对路径可以去用户能去的任何地方。失败时按动词和路径引发错误：`tern.fs.read /etc/nope: No such file or directory (os error 2)`。把可能失败的调用包进 `pcall`。

不要写进插件目录。Tern 监视它，一有变化就重新加载插件，而且 `tern plugin install --force` 会替换它。状态应写到 `tern.plugin.data`。

## 存储：`tern.kv`

`tern.kv.get(key)` 和 `tern.kv.set(key, value)` 以字符串键把 JSON 值保存在 `<data>/kv.json` 中，其中 `<data>` 是 `tern.plugin.data`（`<state>/plugin-data/<id>/`，加载时创建）。用 `nil`（或 `tern.json.null`）调用 `set` 会删除该键。

```lua
local runs = (tern.kv.get("runs") or 0) + 1
tern.kv.set("runs", runs)
tern.kv.set("last", { line = "cargo test", status = 0 })
```

每次 `set` 都通过一个临时文件加一次改名重写整个文件，所以读取者永远看不到半个文件。值遵循 [JSON 规则](#json-ternjson)：不能有函数、不能有环，存为 `{}` 的空表回来时是空对象，除非它被标记成了数组。

这个文件是插件在其机器上的，一个插件的两个半、以及每个窗口的窗口半用的是同一个。每个 VM 在内存里持有这个映射，并在它于磁盘上发生变化（修改时间或长度不同）时重新读取文件，所以一次 `get` 看到的是任一半最后设置的值，而一次 `set` 更新的是当前文件，而不是写回一份过时的副本。两个 VM 同时设置仍会竞争：后发生的改名获胜。这个存储是为小状态设计的：每次 `set` 都会序列化它的全部内容。

文件不存在就是一个空的存储。读取失败和无效 JSON 会引发错误，而不是返回缺失的键或覆写文件。一次失败的重新加载会保留上一次成功的缓存，并在下次调用时重试。失败的写入会移除它们的临时文件。

## 机密：`tern.secrets`

`kv.json` 是一个任何以你的身份运行的程序都能读的普通文件。窗口半改用系统钥匙串保存凭据（API 密钥、OAuth 令牌），用 `tern.secrets.get(name)` 和 `tern.secrets.set(name, value)`；`nil` 值删除。每个插件只能看到自己的机密。钥匙串可能被解锁提示阻塞，所以这两个调用都在 UI 线程之外运行并返回 awaitable：

```lua
tern.secrets.set("api.token", token):next(function(_, err, cx)
	if err then cx:toast("error", "Keychain", err) end
end)
```

主机半没有它。见 [              ](/notes/tern/reference/api-window/#ternsecrets)。

## 进程：`tern.process.run`

```text
tern.process.run(argv, opts?, callback)
tern.process.run(argv, opts?) -> Awaitable<ProcessResult>
```

在调用线程之外运行一个程序，并在它退出时在归属线程上调用 `callback(result, cx?)`。不给回调时它改为返回一个 [awaitable](/notes/tern/reference/api-shared/#awaitables-and-ternsleep)：`:next(function(result, err, cx) … end)` 在它退出时运行。

| 参数 | 含义 |
| --- | --- |
| `argv` | 程序及其参数，`{program, arg, …}`。没有 shell：要管道和通配符就写 `{"sh", "-c", line}`。程序在上下文进程的 `PATH` 上查找。 |
| `opts.cwd` | 工作目录。相对路径相对于插件目录解析，这也是默认值。 |
| `opts.env` | 加入继承环境的变量。 |
| `opts.stdin` | 写入进程 stdin 的文本，写完即关闭。不给时 stdin 立即关闭。 |
| `opts.timeout_ms` | 在这么多毫秒之后杀死该进程。 |
| `callback` | 可选。`fn(result, cx?)`；不给它时调用返回 awaitable。 |

每个进程还会得到 `TERN_PLUGIN_DATA`，即插件的数据目录。窗口半的进程还会得到 `TERN_WINDOW_KEY`，即插件窗口的键（`cx:window_key()`），所以它们运行的 `tern ls`、`tern split` 和其他 `tern …` 命令作用于那个窗口，而不是第一个。它们的 `TERN_PANE` 和 `TERN_PANE_SOCKET` 为空：Tern 自己是从哪个窗格启动的，这些命令并不会因此定位到那个窗格所在的窗口。

结果：

| 字段 | 含义 |
| --- | --- |
| `status` | 退出码；进程被杀死（超时）或被信号结束时为 `-1`。 |
| `stdout` | 捕获的标准输出，至多 16 MiB（其余被读走并丢弃）。 |
| `stderr` | 捕获的标准错误，至多 16 MiB。 |
| `timed_out` | `timeout_ms` 到时且进程被杀死时为 `true`。 |

启动不了的程序在调用处引发错误：`tern.process.run nope: No such file or directory (os error 2)`。空的 `argv` 也引发错误。参数形状不对则引发 `tern.process.run(argv, opts?, cb): bad arguments`。

进程在 `tern.process.run` 返回之前就在调用线程上启动了；只有等待和读取发生在别处。启动通常很快，但在窗口半，一次缓慢的启动（巨大的环境、Windows 上的杀毒扫描）会让 UI 线程卡那么久。它计入调用的墙钟上限，不计入 Lua 预算。

回调与任何处理器一样在上下文自己的线程上运行，带该上下文的预算，作为钩子 `process`（awaitable 的 `:next` 回调作为钩子 `await`）：窗口回调得到一个全新的 `cx` 和 50 毫秒；主机回调没有 `cx`，有 2 秒。

进程活得比一次重新加载久。被重新加载丢弃的 VM 的回调永远不会运行；进程继续运行（它的 `timeout_ms` 也是），而当它结束时，插件的新 VM 会听到 [               事件](/notes/tern/reference/events/#unload-and-process_exit)，带着它的 pid、status 和每个流的最后 64 KiB。在 Unix 上，守护进程原位升级时也一样：新守护进程接管主机半的进程。监督某个程序的插件应在 `tern.on("unload")` 处理器里停掉它，否则每次重新加载后它都会再启动一个副本。

iOS 上没有进程：`tern.process.run` 会引发 `tern.process is not available on iOS`。窗口半若也要在 iPad 上工作，要检查 `tern.runtime.os`。

## 长期运行的子进程：`tern.process.spawn`

```text
tern.process.spawn(argv, opts?) -> Child
```

启动一个程序并立即返回其句柄。用于边运行边说话的程序：语言服务器、agent、`tail -f`、逐行输出给你展示的构建。它的输出在运行期间就到达你的回调，而你随时可以写它的 stdin。

说行分隔 JSON 的子进程（双方都是一行一条消息）是常见情形。行是默认的 `split`，所以每次 `stdout` 调用收到一条完整的消息：

```lua
local agent
local waiting = {} -- request id → what to do with the answer
local next_id = 0

local function start()
	agent = tern.process.spawn({ "my-agent", "--jsonl" }, {
		stdout = function(line, cx)
			local ok, msg = pcall(tern.json.decode, line)
			if not ok then
				tern.log.warn("agent said", line)
				return
			end
			local done = waiting[msg.id]
			waiting[msg.id] = nil
			if done then
				done(msg, cx)
			end
		end,
		stderr = function(line)
			tern.log.debug("agent", line)
		end,
		exit = function(r)
			tern.log.warn("agent ended with " .. r.status)
			agent = nil
		end,
	})
end

local function ask(question, done)
	next_id += 1
	waiting[next_id] = done
	agent:write(tern.json.encode({ id = next_id, ask = question }) .. "\n")
end

start()
ask("status", function(msg, cx)
	tern.log.info("agent is " .. tostring(msg.state))
end)

tern.on("unload", function()
	-- Ask it to finish its input, then end it; the reloaded plugin starts
	-- a fresh one.
	if agent then
		agent:close_stdin()
		agent:kill()
	end
end)
```

`write` 立即返回：你写的东西进入队列并按顺序到达子进程，所以一阵写入也不会占住上下文的线程。每条消息都以 `"\n"` 结尾：按行读取的子进程在等它。

| 选项 | 含义 |
| --- | --- |
| `opts.cwd`, `opts.env` | 同 `tern.process.run`；子进程也会得到 `TERN_PLUGIN_DATA`（窗口半中还有 `TERN_WINDOW_KEY`）。 |
| `opts.split` | `"lines"`（默认）以每条完整行调用 `stdout` 和 `stderr`，不含 `\n` 或 `\r\n`，流结束时把剩余未终止的部分也带进来。`"chunks"` 以每次读取的字节调用它们。超过 16 MiB 的行会按 16 MiB 的碎片到达。 |
| `opts.stdout` | `fn(data, cx?)`，对标准输出的每行或每块调用。不给它时输出被读走并丢弃。 |
| `opts.stderr` | `fn(data, cx?)`，对标准错误同样。不给它时 `exit` 收到其最后 64 KiB。 |
| `opts.exit` | `fn(result, cx?)`，在最后一份输出之后调用一次：`result.pid`、`result.status`（退出码，被信号结束时为 `-1`）和 `result.stderr`（没有 `stderr` 回调时是标准错误的最后 64 KiB，否则为空）。 |

句柄：

| 成员 | 作用 |
| --- | --- |
| `child.pid` | 进程 id。 |
| `child:write(data)` | 把 `data` 按顺序排队进 stdin，立即返回。stdin 已关闭或子进程已结束后会引发错误。 |
| `child:close_stdin()` | 在已排队的内容之后关闭 stdin：子进程读到输入的尽头。 |
| `child:kill(signal?)` | `"terminate"`（SIGTERM，默认）、`"interrupt"`（SIGINT，⌃C）或 `"kill"`（SIGKILL）。Windows 上每个都立即结束该进程。它已结束后没有效果。 |

回调像 `run` 的那样运行，在上下文的线程上作为钩子 `process`，按输出到达的顺序。至多 16 MiB 的输出等着它们：超过这个量 Tern 停止读取，于是子进程的写入会阻塞，直到你的回调追上来。被暂停的 `process` 钩子以同样的方式挡住输出。stdin 一直开着，直到 `close_stdin` 或 VM 的终结，所以读到输入尽头的子进程（`cat`、`sort`）只有在 `close_stdin` 之后才结束。

当 VM 消失时（重新加载、插件被关闭、守护进程原位升级），子进程的 stdin 在已排队内容之后关闭，它的回调随 VM 一起消失，而它继续运行：其输出被读走并丢弃，它的结束会以 [               事件](/notes/tern/reference/events/#unload-and-process_exit)到达插件的新 VM。在输入尽头自然结束的子进程到那时自己就停了；其他任何子进程都继续运行，与重新加载后的插件启动的副本并行。在 `tern.on("unload")` 处理器里用 `child:kill()` 停掉你监督的子进程，如上。守护进程原位升级时 `unload` 不会运行：新守护进程接管这些子进程，只有它们的结束到达新 VM。

`tern.process.spawn` 在 `run` 会引发错误的地方引发错误（空 `argv`、启动不了的程序、iOS），以及在坏的 `split` 或 `kill` 信号时，还有 Carly 的 `lua` 工具里。

## 网络：`tern.fetch`

```text
tern.fetch(url, opts?, callback)
tern.fetch(url, opts?) -> Awaitable<FetchResult>
```

在调用线程之外发送一个 HTTP 请求，并在整个响应到达或请求失败时在归属线程上调用 `callback(result, cx?)`；不给回调时它返回 awaitable。用它去跟 web API、webhook 和本地服务器对话，而无需启动 `curl`。与进程不同，它在 iOS 上也能用，所以 iPad 上的窗口半可以走这条路上网。

请求从上下文的机器发出：主机半从会话守护进程的机器发（远程主机的插件从那台主机发），窗口半从显示窗口的机器发。

```lua
tern.fetch("https://api.github.com/repos/neovim/neovim/releases/latest", {
	headers = { Accept = "application/vnd.github+json" },
	timeout_ms = 10000,
}, function(r, cx)
	if r.error then
		tern.log.warn("release check failed", r.error)
	elseif r.status == 200 then
		cx:toast("info", "Neovim " .. tern.json.decode(r.body).tag_name)
	end
end)
```

（一个窗口入口；主机入口中 `cx` 是 `nil`。）`opts` 接受 `method`（默认 `"GET"`）、`headers`、`body` 和 `timeout_ms`（默认 30 秒，针对整个交换过程）：

```lua
tern.fetch("https://hooks.example.com/build", {
	method = "POST",
	headers = { ["Content-Type"] = "application/json" },
	body = tern.json.encode({ status = "done" }),
}, function(r)
	if r.error or r.status >= 300 then
		tern.log.warn("webhook failed", r.error or r.status)
	end
end)
```

按这个顺序检查结果：

- `error` 有值时表示没有完整的响应到达：主机不存在、连接被拒、TLS 失败、超时、重定向过多、响应体超过 16 MiB。此时 `status` 为 `0`，`headers` 为空，`body` 为 `""`。把文本展示出来；不要去解析它。
- `timed_out` 为 `true` 表示超时结束了请求（`error` 也会有值）。
- 否则 `status` 是服务器回答的任何东西。404 或 500 是响应，不是错误：去检查它。

网络失败绝不引发错误。只有格式错误的调用会：参数形状不对、URL 不是绝对的 `http://` 或 `https://`，或 URL、方法、头部格式不对。URL 必须已经是百分号编码的。重定向会被跟随（至多 10 次），HTTPS 证书按系统信任库检查，并且尊重上下文进程的代理变量。每个细节见[共享 API](/notes/tern/reference/api-shared/#network)。

回调像进程回调那样运行，作为钩子 `fetch`：窗口回调得到一个全新的 `cx` 和 50 毫秒；主机回调没有 `cx`，有 2 秒。被重新加载丢弃的 VM 的回调永远不会运行；请求本身仍会运行到结束。

### 流式响应

对于不会完整结束的响应（服务器发送事件、日志尾部、逐 token 回答的模型），传 `opts.stream`：它在响应体的每一块到达时被调用，`stream(chunk, head, cx?)`，`head` 是响应的 status 和 headers（每次调用同一个表），此时结果带一个空的 `body`。一块就是一次读到的任意内容：它可能断在一行中间或一个 UTF-8 字符中间，所以要把剩下的留给下一块。从它返回 `false` 可以停止请求（之后不再有调用，结果的 `error` 为 `"stopped"`）。`timeout_ms` 仍然会引发错误，依旧约束整个交换过程。

```lua
tern.fetch("https://llm.example.com/v1/answer", {
	method = "POST",
	body = tern.json.encode({ prompt = "hi", stream = true }),
	timeout_ms = 5 * 60 * 1000,
	stream = function(chunk, head, cx)
		if head.status ~= 200 then
			return false
		end
		-- append `chunk` to what the user sees
	end,
}, function(r, cx)
	if r.error and r.error ~= "stopped" then
		tern.log.warn("answer failed", r.error)
	end
end)
```

响应体至多 16 MiB 等 `stream`；超过这个量请求停止读取，直到你的调用追上来。一个流式请求占据 16 个请求线程之一直到它结束，重新加载会停止它。`stream` 在 Carly 的 `lua` 工具里不可用。见[流式读取一个响应](/notes/tern/reference/api-shared/#streaming-a-response)。

## 计时器与时间

`tern.timer(ms, fn)` 在 `ms` 毫秒后（负数按 0 计）调用 `fn` 一次，并返回一个句柄，其 `cancel()` 丢弃该计时器；已触发后 cancel 没有效果。窗口半中 `fn` 收到一个全新的 `cx`。要重复的计时器，从回调里重新装填：

```lua
local function tick(cx: WindowCx?)
	if cx then
		cx:toast("info", "Still here")
	end
	tern.timer(60000, tick)
end
tern.timer(60000, tick)
```

一个插件的所有计时器回调都作为钩子 `timer` 运行，它的所有进程回调（包括 `spawn` 的输出和结束）作为钩子 `process`，它的所有 fetch 回调作为钩子 `fetch`。超出预算的钩子会暂停（首次 5 秒，反复超限则更久），所以一个慢的计时器回调会把这个插件的每个计时器回调都拖住，直到暂停结束；其间到期到计时器之后会各自运行一次。被暂停的 `process` 钩子会让被生成的子进程的输出按序等待。计时器随它们的 VM 在重新加载时一起消亡。

`tern.now()` 返回单调的毫秒数，带小数，从进程中的第一次调用起算。用它来测时长；它不是墙上时钟，主机半与窗口半（通常是两个进程）不共享起点。

## JSON：`tern.json`

| 函数 | 作用 |
| --- | --- |
| `tern.json.encode(value, pretty?) -> string` | 编码一个 Lua 值；`pretty` 会缩进。 |
| `tern.json.decode(text) -> any` | 解码 JSON 文本；输入有误时引发 `tern.json.decode: …`。 |
| `tern.json.array(t?) -> t` | 把 `t`（或一个新表）标记为数组。 |
| `tern.json.null` | 一个代表 JSON `null` 的值。 |

编码规则：

- 键恰好是 `1..n`（n > 0）的表是数组；任何其他非空表是对象。对象的整数键和 number 键会变成字符串。
- 空表编码为 `{}`，除非它被标记为数组；那时是 `[]`。可能为空的列表要用 `tern.json.array` 标记。
- 对象的键按序输出，所以同一个表总是编码出同样的文本。
- ±2^53 之内的整数编码为整数。NaN 与无穷、函数、userdata、字符串和 number 之外的键、以及深于 128 层的嵌套（环）都会引发错误。
- `nil` 不能放进表里；`null` 数组项或成员要用 `tern.json.null`。

解码规则：数组回来时带着数组标记（重新编码保持 `[]`），`null` 数组项是 `tern.json.null`，而 `null` 对象成员则不进入表。

```lua
local doc = tern.json.decode('{"tags": [], "owner": null}')
-- doc.tags is an empty, array-tagged table; doc.owner is nil
tern.json.encode(doc) --> {"tags":[]}
```

## 环境与日志

`tern.getenv(name)` 读取上下文进程的环境：主机半读会话守护进程（或没有守护进程时运行窗格的窗口）的，窗口半读 Tern 应用的。从 Dock 或桌面启动器启动的应用，其环境可能比你的 shell 小；不要指望 shell profile 加进 `PATH` 的东西。

`tern.log.debug|info|warn|error(...)` 以目标 `tern::plugin` 和字段 `plugin = <id>` 写入 Tern 的日志；参数经过 `tostring` 并以制表符连接。全局 `print` 就是 `tern.log.info`。除非 `STENCIL_LOG` 要求更多，日志只记录该目标的警告和错误；见[调试](/notes/tern/guides/debugging/#logs)。

## 绝不阻塞 UI 线程

窗口处理器运行在 UI 线程上，在它返回之前窗口不绘制。50 毫秒的预算拦得住失控的处理器，但一个每次按键相邻事件都花 30 毫秒的处理器已经是可见的卡顿。

- 用 `tern.process.run` 运行程序，会流式输出的用 `tern.process.spawn`；绝不空转等待某个文件出现。
- 窗口处理器里的 `tern.fs` 调用只用于小的本地文件；网络挂载上的路径可能卡上好几秒。
- 把工作摊开到 `tern.timer` 回调里，或挪到主机半，那里工作线程只卡它自己。
- 缓存格式化器需要的东西：它们在窗口绘制时运行，预算 4 毫秒。

## 另见

- [运行时、预算与 JIT](/notes/tern/concepts/runtime/)：预算，以及一次超限暂停什么。
- [共享 API](/notes/tern/reference/api-shared/)：精确的签名。
- [信任与安全](/notes/tern/concepts/security/)：文件和进程访问对用户意味着什么。
- [长时间运行的命令](/notes/tern/examples/longrun/)：一个完整插件中的进程与计时器。
