---
title: "共享 API"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/api-shared"
published: true
---

这些成员同时存在于宿主和窗口上下文中。除非某条注明涉及哪个上下文的机器、线程或 `cx`，它们在两边的表现一致。视图构建器（`tern.ui`）和解析器（`tern.parse`）也是共享的，有自己的页面 [UI 构建器](/notes/tern/reference/ui/)。

## 标识

### `tern.context`

```lua
tern.context: "host" | "window"
```

这个 VM 运行哪一半：`host` 入口为 `"host"`，`window` 入口为 `"window"`。在两个入口都会 `require` 的模块中使用它。

### `tern.plugin`

```lua
tern.plugin: PluginInfo

type PluginInfo = {
	id: string,
	name: string,
	dir: string,
	data: string,
}
```

| 字段 | 值 |
| --- | --- |
| `id` | 清单的 `id` |
| `name` | 清单的 `name` |
| `dir` | 包目录的绝对路径（链接包则为链接目标） |
| `data` | 插件数据目录的绝对路径，`<state>/plugin-data/<id>`，在入口运行前创建 |

数据目录属于插件；`tern.kv` 在其中保存 `kv.json`，且用 `tern.process.run` 或 `tern.process.spawn` 启动的进程会把它视为 `TERN_PLUGIN_DATA`。

### `tern.runtime`

```lua
tern.runtime: RuntimeInfo

type RuntimeInfo = {
	os: string,
	jit: boolean,
}
```

| 字段 | 值 |
| --- | --- |
| `os` | `"macos"`、`"linux"`、`"windows"` 或 `"ios"` |
| `jit` | 当 Luau 原生代码生成对这个 VM 生效时为 `true`；在 iOS 和开发构建中始终为 `false` |

参见 [运行时、预算与 JIT](/notes/tern/concepts/runtime/#jit)。

## 本地化

`tern.i18n` 在两种上下文以及 Carly 中都可用。每个 VM 都有自己的消息包。若包的 [`locales` 目录](/notes/tern/reference/manifest/#localization)存在，它会自动从中加载 `<locale>.toml` 和 `<locale>.json` 目录。

```lua
local i18n = tern.i18n
local text = i18n.t("inbox.unread", { count = 3 })
```

目录使用字符串和表。嵌套的键用点连接：TOML 中的 `[inbox]` 或 JSON 中的 `inbox` 对象可以包含 `unread`。消息支持 ICU 插值（`{name}`）、复数
（`{count, plural, one {# message} other {# messages}}`）和 selects
（`{kind, select, error {Error} other {Notice}}`）。其键为复数类别（`zero`、`one`、`two`、`few`、`many`、`other`）或精确整数匹配（如 `"=0"`）的叶子表是一条复数消息，由 `args.count` 选择。`#` 是任一复数消息中格式化后的数量。

| 函数 | 结果 |
| --- | --- |
| `locale()` | 当前语言标签，例如 `"fr-CA"` |
| `dir()` | 当前区域的 `"ltr"` 或 `"rtl"` |
| `fallback_chain()` | 当前标签、其父级和 `"en"`，按查找顺序 |
| `locales()` | 此 VM 中已加载的标签，已排序 |
| `t(key, args?)` | 用字符串、数字或布尔参数格式化一条消息。`args.locale` 覆盖当前区域；消息缺失时返回 `args.default` 或 `key` |
| `has(key, locale?)` | 查找（包括回退）能否找到该键 |
| `load(catalogs)` | 合并一个以区域为键的 Lua 表，使用与文件相同的嵌套和复数规则；返回插入或替换的消息数量 |
| `load_dir(rel_path?)` | 从包内路径（默认 `"locales"`）合并区域文件；返回已加载的区域标签数量 |
| `plural(n, opts?)` | CLDR 复数类别；`{ ordinal = true }` 改为询问序数类别 |
| `number(n, opts?)` | 分组数字，可选 `decimals`（0–100）。`percent = true` 格式化一个比率（英语中 `0.5` 显示为 `50%`）；`bytes = true` 以 KiB 等 IEC 单位格式化字节数 |
| `ago(unix_secs, opts?)` | 相对时间，`form = "compact"`（默认）或 `"prose"`；`now` 覆盖当前 Unix 时间戳（秒） |
| `list(items, opts?)` | 用 `style = "and"`（默认）、`"or"` 或 `"unit"` 连接字符串 |
| `host_t(domain, key, args?)` | 从已注册的内置目录格式化一条消息，不存在则返回 `nil`；接受 `args.locale` |

所有格式化选项都接受 `locale` 覆盖。插件消息查找先尝试所请求的区域及其父级，然后是包的
`default_locale` 及其父级，最后才回退到英语。
`load_dir` 拒绝绝对路径、`..`，以及逃出包的符号链接。它至多读取 64 个区域文件，每个至多 512 KiB。

在运行中的宿主插件里响应区域变化，见[宿主 `locale` 事件](/notes/tern/reference/events/#locale)。

## 日志

### `tern.log`

```lua
tern.log.debug: (...any) -> ()
tern.log.info: (...any) -> ()
tern.log.warn: (...any) -> ()
tern.log.error: (...any) -> ()
```

以该级别向 Tern 的日志写入一条记录，目标 `tern::plugin`，字段 `plugin` 设为插件 id。参数用 `tostring` 转换并以制表符连接，如同 `print` 所做。全局 `print` 即 `tern.log.info`。

```lua
tern.log.warn("cache miss", key, #entries)
```

不返回任何值，也不抛出任何错误。Tern 的默认日志过滤器是
`warn,stencil=info`，因此 `tern::plugin` 的记录只保留 `warn` 和 `error`；设置 `STENCIL_LOG=warn,stencil=info,tern::plugin=debug` 可保留
`info`（以及 `print`）和 `debug`。日志在哪里见[调试](/notes/tern/guides/debugging/)。

## JSON

同一套转换承载视图树、块状态、`kv` 值和事件，因此凡是 Lua 值变为 JSON 的地方都适用这些规则。

| Lua | JSON |
| --- | --- |
| `nil`、`tern.json.null` | `null` |
| boolean | boolean |
| 整数，或小数部分为零且在 ±2^53 内的浮点数 | integer |
| 其他有限浮点数 | number |
| string | string（无效 UTF-8 被替换） |
| 键恰好为 `1..n`（`n > 0`）的表 | array |
| 被 `tern.json.array` 标记或从 `[]` 解码而来的空表 | `[]` |
| 未标记的空表 | `{}` |
| 其他任何表 | object，键已排序；数字键变为文本 |

函数、除 `tern.json.null` 外的 userdata、线程、NaN 和无穷不能编码；嵌套超过 128 层表（循环即可达到）会被拒绝。

### `tern.json.encode`

```lua
tern.json.encode: (value: any, pretty: boolean?) -> string
```

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `value` | `any` | 要编码的值 |
| `pretty` | `boolean?` | 缩进输出（默认 `false`） |

返回 JSON 文本。

抛出 `cannot encode a <type> as JSON`、`cannot encode a <type> key as JSON`、`cannot encode <n> as JSON`（非有限数字）或 `cannot encode tables
nested this deep (or cyclic) as JSON`。

### `tern.json.decode`

```lua
tern.json.decode: (text: string) -> any
```

解码 `text`。数组返回为标记为数组的表（因此即使为空也会重新编码为数组）；数组内的 `null` 变为
`tern.json.null`；对象中值为 `null` 的成员被丢弃。整数返回为整数。

无效 JSON 时抛出 `tern.json.decode: <parser message>`。

```lua
local cfg = tern.json.decode(tern.fs.read("config.json"))
local port = cfg.port or 8080
```

### `tern.json.array`

```lua
tern.json.array: (<T>(t: T) -> T) & (() -> { any })
```

把 `t`（或一个新的空表）标记为 JSON 数组并返回，因此空的编码为 `[]` 而不是 `{}`。键为 `1..n` 的非空表无论有无标记都编码为数组。

```lua
tern.json.encode({ items = tern.json.array() })  --> {"items":[]}
```

### `tern.json.null`

```lua
tern.json.null: JsonNull
```

一个在 Lua `nil` 无法代表 JSON `null` 之处（数组元素、对象中的显式 null）代表 JSON `null` 的值。

## 二进制数据

### `tern.base64`

```lua
tern.base64.encode: (bytes: string, opts: { url: boolean? }?) -> string
tern.base64.decode: (text: string) -> string
```

在 base64 文本与二进制字符串之间相互转换，用于 HTTP API、令牌和文件。两个半边和 Carly 的 VM 都有它。

| 函数 | 行为 |
| --- | --- |
| `encode(bytes)` | 标准字母表（`+`、`/`），带 `=` 填充 |
| `encode(bytes, { url = true })` | URL 安全字母表（`-`、`_`），不带填充，如 JWT 和 Gmail 的 `raw` 所用 |
| `decode(text)` | `text` 在任一字母表（单个文本内不能两者混用）中编码的字节，填充可选；ASCII 空白（MIME 正文的换行）被忽略 |

`decode` 对其他任何情况抛出 `tern.base64.decode: <reason>`：
``invalid character `<c>` ``, `invalid byte 0x<hh>`, `misplaced padding`,
`truncated input` 或 `nonzero trailing bits`。

```lua
local auth = "Basic " .. tern.base64.encode(user .. ":" .. password)
local body = tern.base64.decode(part.body.data) -- URL-safe, unpadded
```

### `tern.sha256`

```lua
tern.sha256: (data: string) -> string
```

`data` 字节的 SHA-256，为 64 位小写十六进制数字，用于校验一次下载，或按另一程序记录的内容哈希查找文件。两个半边和 Carly 的 VM 都有它。以 base64 给出的摘要在经 `tern.base64.decode` 再转十六进制后比较，或者反向哈希：

```lua
local ok = tern.sha256(tern.fs.read(path, 64 * 1024 * 1024)) == expected_hex
```

## 时间与环境

### `tern.now`

```lua
tern.now: () -> number
```

单调时钟上的毫秒数，带小数部分。原点是进程内的首次调用，因此只有差值才有意义。在无头运行（`tern shot`、`tern serve`）的宿主上下文中，它读取该次运行的虚拟时间。该时间只在 `wait` 期间前进并趋于稳定，因此在那里忙等 `tern.now` 的循环永不结束。

### `tern.getenv`

```lua
tern.getenv: (name: string) -> string?
```

此上下文所在进程中环境变量 `name` 的值，未设置或不是有效 Unicode 时为 `nil`。宿主上下文读取会话守护进程的环境（无守护进程运行时则读窗口的）；窗口上下文读取 Tern 应用的。

### `tern.timer`

```lua
tern.timer: (ms: number, fn: (cx: WindowCx?) -> ()) -> TimerHandle

declare extern type TimerHandle with
	function cancel(self): ()
end
```

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `ms` | `number` | 以毫秒计的延迟；负数按 0 计 |
| `fn` | function | 延迟过后调用一次 |

返回一个句柄；`handle:cancel()` 移除计时器，一旦它已触发或 VM 已不存在则什么都不做。

回调在拥有该 VM 的线程上运行，作为钩子 `timer`，绝不会与同一插件同一上下文的另一个处理器并发，处于上下文的正常预算下。窗口上下文中它接收一个新鲜的窗口
`cx`；宿主上下文中它不接收任何东西。失败的宿主计时器会向每个窗口弹出提示。无头运行中的宿主计时器和 `tern.sleep` 按其虚拟时间到期，因此场景的 `wait` 会触发它们。

`inf` 或 `nan` 抛出 `tern.timer: ms must be finite`，延迟超出系统时钟可调度范围抛出 `tern.timer: ms is
too large`，在 VM 被丢弃后调用（来自活过一次重载的回调）则抛出 `the
plugin is gone`。

```lua
local function tick(cx)
	cx:toast("info", "Still here")
	tern.timer(60000, tick)
end
tern.timer(60000, tick)
```

计时器不重复；在回调中重新安排。重载会连同 VM 一起丢弃每个待触发的计时器。

### Awaitable 与 `tern.sleep`

```lua
type Awaitable<T> = {
	kind: string,
	id: number,
	next: (self: Awaitable<T>, fn: (result: T?, err: string?, cx: WindowCx?) -> ()) -> (),
}
tern.sleep: (ms: number) -> Awaitable<nil>
```

Awaitable 保存一个异步操作在 VM 内的标识与结果。
`a:next(fn)` 把 `fn(result, err, cx?)` 排队到 VM 的属主线程上，作为钩子 `await`，处于正常回调预算下。成功时 `err` 为 nil；失败时 `result` 为 nil 且 `err` 是字符串。窗口回调接收新鲜的 `cx`。在完成之后才注册的回调仍会被排队，绝不内联调用。多个回调可观察同一结果。

`tern.sleep(ms)` 在有限、非负的毫秒之后以 nil 完成。
属主将其与普通计时器一起调度；它不阻塞 VM。

```lua
tern.sleep(100):next(function(_, err, cx)
	if err then error(err) end
	cx:toast("info", "Finished waiting")
end)
```

Carly 的 `lua` 调用使用 `await(a)` 而不是回调。她的 VM 捕获 `print`，
有 64 MiB 内存限制并暴露 `loadstring`。`require("name")` 加载一个已保存的片段；任意路径的源码用 `tern.fs.read` 和 `loadstring`。她的
环境、文件系统、进程和网络 API 具有普通的窗口插件能力，包括在异步回调中。相对文件系统路径以她 VM 的工作目录解析；插件注册 API 仍不可用。
正常的参数校验、操作失败、期限和资源预算仍然适用。普通插件全局量和预算不变。

## 存储

### `tern.kv`

```lua
tern.kv.get: (key: string) -> any
tern.kv.set: (key: string, value: any) -> ()
```

`<data>/kv.json` 中 JSON 值的持久映射。它是一个普通文件：
窗口半边把凭据保存在 [`tern.secrets`](/notes/tern/reference/api-window/#ternsecrets)。

| 函数 | 行为 |
| --- | --- |
| `get(key)` | 存储在 `key` 下的值，从 JSON 转换而来，或 `nil` |
| `set(key, value)` | 存储 `value`；`nil`（或 `tern.json.null`）删除该键。整个文件原子性重写（临时文件加重命名），并美化打印 |

缺失的存储是一个空映射。存储无法读取或包含无效 JSON 时 `get` 和
`set` 都会抛出；这些失败不会悄悄返回 `nil` 或覆盖它。最后一次成功加载的缓存被保留，但不会作为成功的回退被提供：下一次调用会重试加载。
`set` 还会抛出 [JSON](#json) 下列出的 JSON 转换错误，以及文件无法写入时的
`tern.kv.set: <io error>`。

两个半边和每个窗口的窗口半边共享同一个文件。每个 VM 把映射保存在内存中，并在 `kv.json` 的修改时间或长度变化时重新读取，因此 `get` 能看到其他 VM 的写入，而 `set` 修改的是当前映射，而不是回写一份过期的副本。两个 VM 同时写入会竞争；最后一次重命名获胜。

```lua
local runs = (tern.kv.get("runs") or 0) + 1
tern.kv.set("runs", runs)
```

### `tern.fs`

```lua
tern.fs.read: (path: string, max_bytes: number?) -> string
tern.fs.write: (path: string, text: string) -> ()
tern.fs.list: (path: string) -> { string }
tern.fs.exists: (path: string) -> boolean
tern.fs.mkdir: (path: string) -> ()
tern.fs.remove: (path: string) -> ()
```

在此上下文所在机器上的同步文件访问。相对路径以插件目录（`tern.plugin.dir`）解析，而非面板的工作目录；`~` 不会展开。

| 函数 | 行为 | 抛出 |
| --- | --- | --- |
| `read(path, max_bytes?)` | 原始字节（不检查 UTF-8）；可选的非负整数字节上限要求一个常规、非符号链接的文件 | `tern.fs.read <path>: <error>` |
| `write(path, text)` | 创建或截断文件并写入 `text`；父目录必须存在 | `tern.fs.write <path>: <error>` |
| `list(path)` | 目录的条目名，已排序，作为数组 | `tern.fs.list <path>: <error>` |
| `exists(path)` | 路径是否存在（跟随符号链接） | 永不 |
| `mkdir(path)` | 创建目录及缺失的父目录；已存在的目录没问题 | `tern.fs.mkdir <path>: <error>` |
| `remove(path)` | 移除文件或符号链接，或连同其中所有内容的目录 | `tern.fs.remove <path>: <error>` |

错误中的路径是解析后的绝对路径。

对不可信的小文件使用 `tern.fs.read(path, 64 * 1024)`。有上限时，
目录、FIFO、设备，以及最后一级的符号链接/reparse 点
会被拒绝。被检查的是已打开的句柄，而不仅是先前的路径 stat：
替换竞态无法把一次读重定向到阻塞的 FIFO 或设备。
超大的文件在其内容被分配或读取之前就被拒绝；
检查之后的增长通过至多 `max_bytes` 的缓冲字节
和一个单字节探测来检测。这在 Unix 和 Windows 上均已实现。
祖先目录中的符号链接仍按常规解析。没有上限时，`read` 保留普通的文件系统读语义，包括跟随
符号链接和无界分配。上限不是墙钟期限：
慢磁盘或网络文件系统上的常规文件读取仍可能阻塞。

每次调用都会阻塞上下文的线程。窗口上下文中那是
UI 线程，预算 50 ms：保持读取小，把大或慢的工作交给
`tern.process.run`。

```lua
local notes = tern.plugin.data .. "/notes"
tern.fs.mkdir(notes)
tern.fs.write(notes .. "/today.md", "# Today\n")
```

## 进程

### `tern.process.run`

```lua
tern.process.run: ((argv: { string }, opts: ProcessOptions?, cb: (result: ProcessResult, cx: WindowCx?) -> ()) -> ())
	& ((argv: { string }, cb: (result: ProcessResult, cx: WindowCx?) -> ()) -> ())
	& ((argv: { string }, opts: ProcessOptions?) -> Awaitable<ProcessResult>)

type ProcessOptions = {
	cwd: string?,
	env: { [string]: string }?,
	stdin: string?,
	timeout_ms: number?,
}

type ProcessResult = {
	status: number,
	stdout: string,
	stderr: string,
	timed_out: boolean,
}
```

直接启动 `argv[1]`，参数为 `argv[2..]`（不经 shell），在此
上下文的机器上，并立即返回。当进程退出且其
输出被读取后，`cb` 在 VM 的线程上作为钩子 `process` 运行。

没有 `cb` 时，`run(argv, opts?)` 返回一个 `Awaitable<ProcessResult>`。
在插件中使用 `:next(function(result, err, cx) ... end)`，或在 Carly 的 `lua` 工具中
使用 `await(tern.process.run(argv, opts))`。生成失败
仍在调用处抛出；进程失败由结果的 status 表示，而非 await 错误。

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `argv` | `{ string }` | 程序和参数；程序在 `PATH`（下文）上查找 |
| `opts` | `ProcessOptions?` | 可整体省略：`run(argv, cb)` |
| `cb` | function | 接收结果；窗口上下文中还会得到一个新鲜的窗口 `cx` |

| 选项 | 默认 | 含义 |
| --- | --- | --- |
| `cwd` | 插件目录 | 工作目录；相对路径以插件目录解析 |
| `env` | 无 | 加入继承环境的变量 |
| `stdin` | 空 | 写入 stdin 的字节，随后关闭 |
| `timeout_ms` | 无 | 超过这么多毫秒后杀死进程（≤ 0 的值表示不设） |

| 结果字段 | 含义 |
| --- | --- |
| `status` | 退出码；被超时杀死或被信号结束时为 `-1` |
| `stdout` | 捕获的标准输出，至多 16 MiB（其余被读取并丢弃） |
| `stderr` | 捕获的标准错误，至多 16 MiB |
| `timed_out` | `timeout_ms` 经过且进程被杀死时为 `true` |

每个进程还会得到 `TERN_PLUGIN_DATA` 设为 `tern.plugin.data`。窗口
上下文中它还会得到 `TERN_WINDOW_KEY` 设为该窗口的键
（[`cx:window_key()`](/notes/tern/reference/api-window/#window-cx)），因此它运行的
`tern …` 命令作用于该窗口的会话；`opts.env` 可覆盖任一者。

在 macOS 和 Linux 上，进程以用户的登录 shell
构建的 `PATH` 运行，并在其中查找其程序，就像终端的提示符能找到它一样：
从 Dock 或桌面启动器启动的 Tern 否则只有系统
的 `PATH`。`opts.env` 中的 `PATH` 会替换它；登录 shell 没有给出
答案时，进程保留 Tern 自己的 `PATH`。`tern.process.spawn` 同样如此。

在调用处抛出：

- 参数不是 `(argv, cb)`、`(argv, opts, cb)` 或 `(argv, nil, cb)` 时 `tern.process.run(argv, opts?, cb): bad arguments`；
- `tern.process.run: argv is empty`；
- 程序无法启动（未找到、不可执行、坏的 `cwd`）时 `tern.process.run <program>: <error>`；
- iOS 上每种情况都是 `tern.process is not available on iOS`。

非零退出不是错误：检查 `status`。VM 被丢弃时（重载、原地守护进程升级）待定回调
被丢弃；进程本身继续运行到结束，`timeout_ms` 也包括在内，插件的新
VM 以
[`process_exit` 事件](/notes/tern/reference/events/#unload-and-process_exit)听到该结束
（pid、status、每个流的最后 64 KiB）。失败的宿主回调会向每个窗口弹出提示。

```lua
local repo = (tern.getenv("HOME") or "") .. "/src/project"
tern.process.run({ "git", "rev-parse", "--abbrev-ref", "HEAD" }, { cwd = repo, timeout_ms = 2000 }, function(r, cx)
	if r.status == 0 then
		cx:toast("info", "On branch " .. r.stdout:gsub("%s+$", ""))
	end
end)
```

（此示例是窗口入口；宿主入口中 `cx` 为 `nil`。）

### `tern.process.spawn`

```lua
tern.process.spawn: (argv: { string }, opts: SpawnOptions?) -> Child

type SpawnOptions = {
	cwd: string?,
	env: { [string]: string }?,
	split: ("lines" | "chunks")?,
	stdout: ((data: string, cx: WindowCx?) -> ())?,
	stderr: ((data: string, cx: WindowCx?) -> ())?,
	exit: ((result: SpawnExit, cx: WindowCx?) -> ())?,
}

type SpawnExit = {
	pid: number,
	status: number,
	stderr: string,
}

declare extern type Child with
	pid: number
	function write(self, data: string): ()
	function close_stdin(self): ()
	function kill(self, signal: ("terminate" | "interrupt" | "kill")?): ()
end
```

直接启动 `argv[1]`，参数 `argv[2..]`（不经 shell），在此
上下文的机器上、在调用线程上，像 `run` 一样，并立即返回其
句柄。其输出流向 `stdout` 和 `stderr`，其结束流向
`exit`，各自在 VM 的线程上作为钩子 `process`，按发生的
顺序；`exit` 在最后一段输出之后。

| 选项 | 默认 | 含义 |
| --- | --- | --- |
| `cwd` | 插件目录 | 工作目录；相对路径以插件目录解析 |
| `env` | 无 | 加入继承环境的变量 |
| `split` | `"lines"` | `"lines"`：每个完整行去掉 `\n` 或 `\r\n`，流结束时未终止的剩余部分也在内；`"chunks"`：每次读取的字节。超过 16 MiB 的行按 16 MiB 分片到来 |
| `stdout` | 无 | 标准输出到达时以其调用；没有它则输出被读取并丢弃 |
| `stderr` | 无 | 标准错误到达时以其调用；没有它则 `exit` 拿到其最后 64 KiB |
| `exit` | 无 | 进程结束时调用一次 |

| `SpawnExit` 字段 | 含义 |
| --- | --- |
| `pid` | 进程 id |
| `status` | 退出码；被信号结束时（包括 `child:kill`）为 `-1` |
| `stderr` | 没有 `stderr` 回调接收时的最后 64 KiB 标准错误，否则为空 |

| `Child` 成员 | 含义 |
| --- | --- |
| `pid` | 进程 id |
| `write(data)` | 按序把 `data` 排入其 stdin，不阻塞；`close_stdin` 运行过或子进程已结束时抛出 `tern.process.spawn: the child's stdin is closed` |
| `close_stdin()` | 关闭其 stdin，排队的先写入 |
| `kill(signal?)` | `"terminate"`（SIGTERM，默认）、`"interrupt"`（SIGINT）或 `"kill"`（SIGKILL）；Windows 上每种都结束进程。进程已结束后无效 |

子进程获得与 `run` 的子进程相同的环境（`TERN_PLUGIN_DATA`，
窗口上下文中还有 `TERN_WINDOW_KEY`）。其 stdin 保持打开直到
`close_stdin` 或 VM 的结束。

至多 16 MiB 的输出等待回调（每行或每块额外计 64 字节）；
超过后 Tern 停止读取，子进程阻塞在它的下一次写入，直到 VM 的属主取走等待的内容。钩子 `process`
暂停期间，其输出同样等待。

在调用处抛出：

- `tern.process.spawn: argv is empty`；
- 程序无法启动时 `tern.process.spawn <program>: <error>`；
- `tern.process.spawn: split must be "lines" or "chunks", not <value>`；
- Carly 的 VM 中 `tern.process.spawn is not available to Carly`；
- iOS 上每种情况都是 `tern.process is not available on iOS`。

`child:kill` 对其他任何信号名抛出。

生成它的 VM 消失时（重载、原地守护进程升级），子进程的 stdin 在排队的写完后关闭，其回调被丢弃；
子进程继续运行，其输出被读取并丢弃，插件的新 VM
以 [`process_exit` 事件](/notes/tern/reference/events/#unload-and-process_exit)听到它的结束
（pid、status、每个流的最后 64 KiB）。原地守护进程升级
像 `run` 的子进程一样交接它。

```lua
local tail = tern.process.spawn({ "tail", "-F", "/var/log/app.log" }, {
	stdout = function(line)
		if line:find("ERROR", 1, true) then
			tern.log.warn(line)
		end
	end,
})
tern.on("unload", function()
	tail:kill()
end)
```

## 网络

### `tern.fetch`

```lua
tern.fetch: ((url: string, opts: FetchOptions?, cb: (result: FetchResult, cx: WindowCx?) -> ()) -> ())
	& ((url: string, cb: (result: FetchResult, cx: WindowCx?) -> ()) -> ())
	& ((url: string, opts: FetchOptions?) -> Awaitable<FetchResult>)

type FetchOptions = {
	method: string?,
	headers: { [string]: string }?,
	body: string?,
	timeout_ms: number?,
	stream: ((chunk: string, head: FetchHead, cx: WindowCx?) -> boolean?)?,
}

type FetchHead = {
	status: number,
	headers: { [string]: string },
}

type FetchResult = {
	status: number,
	headers: { [string]: string },
	body: string,
	error: string?,
	timed_out: boolean,
}
```

从本上下文的机器、在 VM 线程之外发送一个 HTTP/1.1 请求，
并立即返回（带回调的什么都不返回，不带的返回 awaitable）。
宿主上下文中那是会话
守护进程的机器，因此远程宿主的插件从该宿主 fetch；窗口
上下文中则是显示该窗口的机器。当整个响应
读取完毕或请求失败时，`cb` 在 VM 的线程上作为钩子
`fetch` 运行。与 `tern.process.run` 不同，它在 iOS 上可用。进程内
所有插件同时至多 16 个请求；其余的等待轮到它们，它们的
超时从那时开始计。

没有 `cb` 时，`fetch(url, opts?)` 返回一个 `Awaitable<FetchResult>`。
网络错误仍然设置 `result.error`；畸形参数仍在调用处抛出。回调形式保留其现有签名和钩子。

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `url` | `string` | 绝对的 `http://` 或 `https://` URL，已按百分号编码（不会替你编码任何东西） |
| `opts` | `FetchOptions?` | 可整体省略：`fetch(url, cb)` |
| `cb` | function | 接收结果；窗口上下文中还会得到一个新鲜的窗口 `cx` |

| 选项 | 默认 | 含义 |
| --- | --- | --- |
| `method` | `"GET"` | 任意 HTTP 方法标记，不区分大小写（以大写发送），因此 `"propfind"` 可用 |
| `headers` | 无 | 请求头，名 → 值；除非在此设置，`User-Agent` 为 `Tern` |
| `body` | 无 | 请求体字节，带 `Content-Length` 发送。没有 `body` 就不发送请求体；`""` 发送一个空的 |
| `timeout_ms` | `30000` | 整个交换（连接、TLS、发送、响应头和体、每次重定向）必须在此内完成，否则请求以 `timed_out = true` 失败。≤ 0 的值取默认；`math.huge` 表示实际上不限 |
| `stream` | 无 | 响应体到达时以其调用而非收集起来；见[流式接收响应](#streaming-a-response) |

| 结果字段 | 含义 |
| --- | --- |
| `status` | HTTP 状态。每个状态都是响应：404 或 500 不是错误。`error` 被设置时为 `0` |
| `headers` | 以小写名为键的响应头；重复头的值用 `", "` 连接。`error` 被设置时为空 |
| `body` | 响应体字节（不检查 UTF-8），至多 16 MiB。`error` 被设置或 `stream` 接走了体时为 `""` |
| `error` | 整个响应到达时为 `nil`；否则说明为什么没有（无此主机、连接被拒、TLS 失败、超时、重定向过多、体超过 16 MiB、被 `stream` `stopped`，……） |
| `timed_out` | `timeout_ms`（或 30 秒默认）结束了请求时为 `true` |

`error` 文本来自 HTTP 客户端（例如 `timeout: global`、
`too many redirects`、`io: Connection refused (os error 61)`）；展示它，不要
解析它。

在调用处抛出（网络失败从不抛出；它们出现在
`result.error` 中）：

- 参数不是 `(url, cb)`、`(url, opts, cb)` 或 `(url, nil, cb)` 时 `tern.fetch(url, opts?, cb): bad arguments`；
- 另一种方案、相对 URL 或无主机时 `tern.fetch <url>: not an absolute http or https URL`；
- URL、方法、某个头名或头值畸形时 `tern.fetch <url>: <reason>`；`<reason>` 来自 HTTP 库（例如
  `invalid uri character`、`invalid HTTP method`、
  `invalid HTTP header name`、`failed to parse header value`）。

重定向会被跟随，至多 10 次（更多则以 `error` 失败）。
`Authorization` 头在重定向之后不再重复发送。带体的请求的 307 或 308
重定向以 `error` 失败，而不是重发请求体。

HTTPS 证书对照操作系统的信任存储校验。
上下文进程的代理变量（`ALL_PROXY`、`HTTPS_PROXY`、
`HTTP_PROXY`、`NO_PROXY`，大小写皆可）被遵循。不请求压缩，也不在请求之间保留 cookie。连接保持
活跃并在同一 VM 的请求间复用。在途请求数量没有上限。

VM 消失时（重载）待定回调被丢弃；请求本身
运行到结束，除非它流式接收。失败的宿主回调会向每个窗口弹出提示。

#### 流式接收响应

配有 `opts.stream` 时，请求边读取边交付请求体而非收集它：`stream(chunk, head, cx?)` 在 VM 的线程上作为钩子
`fetch`，每次读取调用一次，按序，`cb`（或 awaitable）在最后一段之后拿到结果。

- `chunk` 是一次读取的字节（至多 64 KiB），不按行或
  字符切分。
- `head` 是 `{status, headers}`，响应的状态和头，与
  结果中的一样；同一请求的每次调用是同一个表。
- 结果的 `body` 是 `""`，16 MiB 上限不适用。
  `timeout_ms` 仍约束整个交换，体也包含在内：长时间流请调大它。
- 至多 16 MiB 等待 `stream`（每块额外计 64 字节）；
  超过后请求停止读取，直到调用赶上来，以及钩子
  `fetch` 暂停期间。
- 从 `stream` 精确返回 `false` 即停止请求：`stream` 不再
  被调用，结果的 `status` 为 0 且 `error = "stopped"`。任何
  其他返回值继续。
- VM 消失（重载）时，请求在其下一次读取处停止。

流式请求占据 16 个请求线程之一直到它结束。
`stream` 在 Carly 的 VM 中抛出 `tern.fetch: stream is not available to Carly`。

```lua
-- Server-sent events: one `data:` line per event.
local pending = ""
tern.fetch("https://api.example.com/events", {
	headers = { Accept = "text/event-stream" },
	timeout_ms = 10 * 60 * 1000,
	stream = function(chunk, head)
		if head.status ~= 200 then
			return false
		end
		pending = pending .. chunk
		for line in pending:gmatch("([^\n]*)\n") do
			local data = line:match("^data: (.*)")
			if data then
				tern.log.info("event", data)
			end
		end
		pending = pending:match("[^\n]*$")
	end,
}, function(r)
	if r.error then
		tern.log.warn("stream ended", r.error)
	end
end)
```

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

（此示例是窗口入口；宿主入口中 `cx` 为 `nil`。）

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

## 相关页面

- [UI 构建器](/notes/tern/reference/ui/)：`tern.ui` 与 `tern.parse`。
- [文件、进程与存储](/notes/tern/guides/io/)：建立在这些成员
  之上的模式，包括 `tern.fetch`。
- [限制](/notes/tern/reference/limits/)：这里提到的每个上限。
