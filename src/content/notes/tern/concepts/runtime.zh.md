---
title: "运行时、预算与 JIT"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/concepts/runtime"
published: true
---

每个插件半都运行在自己的 Luau VM 中：沙箱化、限 256 MiB，且当一次调用超出其时间预算时被中断。一次失败的调用只损失该次调用；一次超时的调用还会让它的钩子暂停一段时间。本页描述该 VM、预算及其触发后的行为、失败如何上报和记录，以及 Luau 何时以原生代码运行。

## VM

每个 VM 是一个带有 Luau 标准库的 Luau state，并在任何插件代码运行之前进入沙箱模式：

| 可用 | 不可用 |
| --- | --- |
| Luau 的基础函数（`pcall`、`error`、`pairs`、`setmetatable`、`typeof`、`loadstring` 等） | `io`：Luau 没有 I/O 库 |
| `string`、`table`、`math`、`coroutine`、`utf8`、`bit32`、`buffer`、`vector`、`integer` | Luau 的 `os` 中 `clock`、`date`、`difftime`、`time` 之外的部分（没有 `os.execute`、`os.getenv`、`os.remove`、`os.exit`） |
| Luau 的 `debug`，只含 `debug.info` 和 `debug.traceback` | |
| `os.clock`、`os.date`、`os.difftime`、`os.time` | `package`、`dofile`、`loadfile` |
| `require`，限定在插件内（[模块](#modules)） | `collectgarbage` 除 `"count"` 外的选项 |
| `print`，即 `tern.log.info` | 更改内置库：它们是只读的（`string.upper = nil` 会抛错） |
| 全局 `tern`（[API 参考](/notes/tern/reference/api/)） | |

`os.time` 接受日期表时按本地时间解读，如同标准 Lua，因此它能撤销 `os.date("*t")`：`os.time(os.date("*t", t)) == t`。Luau 自带的 `os.time` 把表解读为 UTC；Tern 的不是。本地时区是该半所运行机器的时区：远程主机上的 host 半使用那台主机的。超出范围的字段会进位（`day = 32` 是下个月的一号），被夏令时切换跳过的时间前移一小时，被重复的时间取第一次，除非表中写明 `isdst = false`。对于以 UTC 给出的时间（`os.date("!*t")`、带 `Z` 的时间戳），请自行转换日期，如 [Review Queue](/notes/tern/examples/review-queue/) 示例所做的那样。

插件定义的全局变量是普通的：它们活在一个位于只读库之上的可写层里，在该 VM 内被入口及其加载的每个模块共享。

文件、进程、环境变量、网络和钥匙串只能通过 `tern` 触达（`tern.fs`、`tern.process`、`tern.fetch`、`tern.getenv`、`tern.secrets`）；没有其他出口。这是一道为健壮性而设的边界，不是安全边界：那些 `tern` 成员能触达用户能触达的一切。参见[信任与安全](/notes/tern/concepts/security/)。

## 模块

`require` 接受一个字符串。`"tern"` 返回 `tern` 表，与安装为全局变量的那个相同。其他任何字符串都使用 Luau 的 require-by-string，相对于调用 `require` 的文件解析，且限定在插件目录内：

- `./name` 和 `../name` 解析为 `name.luau`、`name.lua`、`name/init.luau` 或 `name/init.lua`；匹配多于一个是错误。
- 会越出插件目录的路径按未找到处理而失败。
- `.luaurc` 文件和 `@alias` 路径不被读取。
- 一个模块每个 VM 只运行一次；随后对同一文件的 `require` 返回其缓存结果。

代码块以其绝对路径命名，因此错误信息和调用栈会指出文件和行号。

```lua
-- host.luau
local pods = require("./lib/pods")

-- lib/pods.luau
local M = {}

function M.parse(text: string): { string }
	local out = {}
	for line in string.gmatch(text, "[^\n]+") do
		table.insert(out, line)
	end
	return out
end

return M
```

luau-lsp 不解析 `require("tern")`；你做类型检查的代码应使用全局 `tern`。参见 [API 参考](/notes/tern/reference/api/#types-for-luau-lsp)。

## 内存

每个 VM 至多分配 256 MiB。超过限额的分配会在发出它的那次调用里抛出 Luau 内存错误。它是一次普通错误：该调用失败并像其他错误一样上报，`pcall` 能捕获它，钩子保持启用。host 半为块和透镜捕获保留的 Lua 状态计入其 VM 限额，这也是工作线程只保留最近 256 次透镜捕获状态的原因之一。

## 预算

每一次进入 Lua 的调用都受一个时间预算约束，预算取决于运行的位置：

| 调用 | 预算 | 原因 |
| --- | --- | --- |
| Host：每次调用，包括运行 `host.luau` | 2 秒 | 慢的工作线程只拖住自己的插件 |
| Host：部件的 `render` | 4 毫秒 | 纯格式化器，如同窗口中的那样 |
| Window：chrome 格式化器（`tab_title`、`window_title`、`status`、部件的 `render`）和 `available` | 4 毫秒 | 它们在窗口构建一帧时运行 |
| Window：其他每次调用，包括运行 `window.luau` | 50 毫秒 | 它在 UI 线程上运行；期间窗口不做其他事 |
| 守护进程等待 `spawn` 或 `reopen` 过滤器 | 每插件 50 毫秒 | shell 正等着启动 |

`spawn` 和 `reopen` 的等待不是 VM 预算：过滤器本身在工作线程上按 2 秒 host 预算运行，但守护进程在该插件 50 毫秒后不再等它的回答，按该插件介入之前的 spec 或命令继续（记录为 `plugin spawn filter took over 50 ms; skipped`、`plugin reopen filter took over 50 ms; skipped`）。参见 [Host 钩子与 Spawn 过滤器](/notes/tern/guides/hooks/)。

当一次调用来自同一 VM 内另一调用内部时，若外层期限更早，内层调用沿用外层期限。

预算统计的是 Lua 运行的时间。原生代码中的时间不计入：Tern 的 API（`cx.board:open`、`cx.agents:list`、`tern.fs.read`、`tern.process.run`）、为 `require` 编译模块、一个很长的内置操作（巨大的 `string.rep`），或线程等待 CPU 的时间。晚触发的定时器在其运行时才开始计时，而不是在到期时。为了让慢原生调用组成的循环也必然终结，一次调用还可最多消耗该线程十倍预算的 CPU 时间（原生调用在内；窗口中 500 毫秒、chrome 格式化器中 40 毫秒、host 半中 20 秒），超过则抛出 `tern: <hook> exceeded <n> ms of CPU time, native calls included`。线程没在运行的时间（阻塞在原生调用里，或被系统饿停或挂起，如 macOS App Nap 对隐藏窗口所做的）不计；阻塞在原生调用中的调用在墙钟时间的百倍预算处结束（窗口 5 秒、chrome 格式化器 400 毫秒、host 半 200 秒），错误为 `tern: <hook> exceeded <n> ms of wall time, blocked native calls included`。

预算通过 Luau 的 interrupt 强制执行，它在函数调用、返回和循环迭代时触发。原生调用绝不会在中途被停止：Tern 会在其返回时再检查；一个永不返回的调用会挂住它的线程。对 FIFO 的无上限 `tern.fs.read`，或对已停止应答的网络挂载上文件的读取，会阻塞窗口直到等待结束，可能一直到 Tern 被杀掉；请传 `max_bytes`，它拒绝除普通文件以外的一切。`tern.process.run` 在返回前就在调用线程上启动其进程，所以启动一个慢程序（带沉重 profile 的 shell、Windows 上的 PowerShell）也会占用 UI 线程的时间。

预算捕捉的是意外：无限循环、随输入增长的解析。长活儿应放进 `tern.process.run`，或分散到 `tern.timer` 回调中，绝不要在 UI 线程上写循环。

## 预算触发后

超出期限的调用抛出 `tern: <hook> exceeded <n> ms`。从那一刻起，该调用中的每次 interrupt 检查都会再次抛错，直到该调用返回，因此处理器内的 `pcall` 无法捕获这个错误并继续。调用返回时，其钩子在该 VM 中暂停：

- 第一次触发使钩子暂停 5 秒。距上一次暂停结束 10 分钟内的再次触发会使暂停时长翻倍，至多 5 分钟；连续 10 分钟没有触发后，下一次触发重新从 5 秒开始。持续触发的钩子每个暂停期运行一次，且永远不会被永久关闭。
- 钩子暂停期间，它的调用被跳过：不运行，也不弹提示条（`tern: <hook> is paused for <n> s after exceeding its budget`，以 debug 级别记录为 `paused plugin hook skipped`）。期间到期的定时器、进程、fetch 和 await 回调不会丢失：暂停结束时运行，多次到期的定时器只运行一次。
- 暂停和结束都会记录（`plugin hook exceeded its budget; paused`，带 `paused_ms`；以及 `plugin hook resumed after its pause`）。window 半还会把两者作为 `budget` 事件听到（见 [Window API](/notes/tern/reference/api-window/#ternon)）：先是 `{hook, state = "paused", ms, paused_ms}`，然后 `{hook, state = "resumed"}`。
- 暂停的钩子显示在 Preferences › Plugins（两半都有）中；对 host 半，还显示在 `tern plugin list` 里（`paused over budget: <hooks>`）。

暂停的单位是钩子：

| 上下文 | 钩子名称 |
| --- | --- |
| Host | `load`（入口）；`<block>.init`、`<block>.view`、`<block>.title`、`<block>.key`、`<block>.event`、`<block>.resize`、`<block>.save`；`<lens>.open`、`<lens>.line`、`<lens>.finish`、`<lens>.view`、`<lens>.event`；每个 `tern.on` 事件名（`command_started`、`cwd` 等）和 `spawn`；`timer`；`process`；`fetch` |
| Window | `load`；`command <id>`；`bind <n>`；`override <command>`；`available plugin.<plugin>.<id>`；`route.open`；`route.link`；`tab_title`；`window_title`；`status`；每个 `tern.on` 事件名（`window_start`、`focus` 等）；`timer`；`process`；`fetch` |

因此一个触发的 `view` 会在暂停期间停止渲染该类型的所有块，而一个慢的定时器回调会让该 VM 中插件的所有定时器回调一直等到暂停结束。钩子按 VM 计：一个窗口中的触发不会暂停另一窗口中的同名钩子。重载会创建全新 VM 并结束所有暂停；`tern plugin reload <id>` 对单个插件也是如此。

## 失败与提示条

抛错的处理器只损失该次调用：插件继续运行，其状态是该处理器抛错前留下的样子，且失败会被记录和显示：

| 失败 | 提示条（第一行 / 第二行） | 显示于 |
| --- | --- | --- |
| 处理器抛错、返回了形状错误的值，或触发了预算 | "Plugin *name*: *hook* failed" / 错误的第一行 | Host：显示相关面板的窗口；对定时器、进程和 fetch 回调以及 `spawn` 过滤器则是该 host 的每个窗口。Window：该窗口。 |
| window 入口加载失败 | "Plugin *name* failed to load" / 错误的第一行 | 该窗口，除非同样的失败已在上一次加载中报告过 |
| 某 host 的目录有问题或有 Failed 插件 | "1 plugin has problems" 或 "*N* plugins have problems" / 第一个错误 | 附加到该 host 的每个窗口，在其目录变化时 |
| 块的 `init` 抛错 | 处理器的提示条，且该块以退出状态 1 结束，错误打印在面板中 | 显示该块的窗口 |

预算触发只在触发那一刻弹一次提示条；被暂停钩子跳过的调用不再弹。错误信息本身见[错误](/notes/tern/reference/errors/)。

## 日志

`tern.log.debug`、`info`、`warn` 和 `error` 用制表符连接各参数（经 `tostring`），并通过 Tern 的追踪以该级别记录一行，target 为 `tern::plugin`、字段为 `plugin=<id>`。`print` 即 `tern.log.info`。

行写入该半所在进程的日志文件：

| 平台 | 日志文件夹 |
| --- | --- |
| macOS、iOS | `~/Library/Logs/Tern`（iOS 上，位于应用容器内） |
| Linux | `$XDG_STATE_HOME/tern/logs` (`~/.local/state/tern/logs`) |
| Windows | `%LOCALAPPDATA%\Tern\Logs` |
| 任意 | 设置了 `$STENCIL_LOG_DIR` 时用它 |

host 半写入 `tern-daemon.log`（窗口不用守护进程运行面板时写窗口的日志）；window 半写入窗口的 `tern.log`。文件在 16 MiB 时改名为 `<name>.1.log`，`<name>.2.log` 是保留的最旧一份。警告和错误同时写到标准错误。

默认过滤器是 `warn,stencil=info`：Tern 自己的模块（`stencil_*`）从 info 起，其余从 warn 起。`tern::plugin` 不是 `stencil` target，因此默认只有 `tern.log.warn` 和 `tern.log.error` 到达文件；`print`、`tern.log.info` 和 `tern.log.debug` 被丢弃。要保留它们，请设置 `STENCIL_LOG` 启动进程；它会同时替换文件和标准错误的过滤器：

```sh
STENCIL_LOG=warn,stencil=info,tern::plugin=debug
```

运行时自身的报告都在 Tern 的 target 之下，默认以 warn 级别到达文件：`plugin handler failed`（带 `plugin`、`hook` 和错误及其调用栈）、`plugin hook exceeded its budget; paused`、`plugin failed to load`、`plugin window entry failed to load`、`not a usable plugin`、`plugin spawn filter took over 50 ms; skipped`、`plugin keeps re-rendering; requests dropped`、`plugin bind left out` 和 `plugin style sheet has errors`。参见[调试](/notes/tern/guides/debugging/)。

## 定时器、进程与 fetch 回调

`tern.timer`、`tern.process` 和 `tern.fetch` 的回调从不在其他线程上运行。定时器到期、进程结束或请求完成时，VM 的属主被唤醒并亲自运行回调，与该 VM 其他处理器同一线程：

| 上下文 | 运行于 | 回调参数 | 预算 |
| --- | --- | --- | --- |
| Host | 插件的工作线程，在各请求之间 | `fn()`、`cb(result)` | 2 秒 |
| Window | 窗口的 UI 线程，渲染之后 | `fn(cx)`、`cb(result, cx)`，各带全新 `cx` | 50 毫秒 |

进程或请求在 VM 的线程之外运行；只有其回调回来。由于回调与其他所有处理器串行，Lua 状态无需加锁，回调也绝不会在处理器进行到一半时打断它。到期的定时器、结束的进程和完成的请求按最旧优先运行。挂起的定时器、进程和 fetch 回调随其 VM 结束，即下一次重载时；进程或请求本身则运行到终点。参见[文件、进程与存储](/notes/tern/guides/io/)。

## JIT

在 macOS、Linux 和 Windows 上，Tern 的发布构建包含 Luau 的原生代码生成器，并在 CPU 为 Luau 代码生成器所支持时把每个加载的代码块（入口和模块）编译为原生代码；否则解释器运行它。从源码构建的开发构建不包含代码生成器，除非带 `luau-jit` feature 构建，此时解释运行。macOS 应用以 `com.apple.security.cs.allow-jit` 权限签名，在进程可创建可执行内存之前，hardened runtime 要求该权限。iOS 禁止应用使用可执行内存，因此 iOS 上的 Tern 构建时不含代码生成器，始终解释执行。插件代码在两种模式下相同；只有速度不同。

`tern.runtime.jit` 在该 VM 启用原生代码生成时为 `true`。host 的目录也携带 `jit`（任一 host 半以它加载时为 true），`tern plugin list --json` 会打印它。

`jit` 能与不能告诉你什么：

| `jit` 报告 | `jit` 不报告 |
| --- | --- |
| 构建包含 Luau 的代码生成器（iOS 和开发构建上为 false） | 某个特定函数是否被编译为原生代码 |
| CPU 是否为代码生成器支持，在 VM 创建时检查 | 操作系统是否真的授予了可执行内存 |
| | 另一半或另一主机的任何情况；每个 VM 报告自己的 |

把它用于诊断，不要用它来选择代码路径。

## 数字与 id

Luau 的 `number` 是 64 位浮点：整数精确到 2<sup>53</sup>。`tern` API 接受和返回的每个数字都是 `number`。`tern.json.encode` 把整数值写成 JSON 整数，其他数字写成浮点数；`tern.json.decode` 把 JSON 数字读成 Luau 数字。Luau 的 `integer` 库（64 位整数作为独立值类型）也被加载，但 `tern` 不产生这类值。

面板和标签页 id 是数字。在 host 半中它们是守护进程自己的 id。在 window 半中，本机的 id 是 `tern ls` 显示的那些。远程主机的面板在高位带着一个 host 标记，无法在 double 中幸存，所以 Tern 在交给 Lua 之前把这些 id 打包到 2<sup>53</sup> 以下，并在 Lua 传回时解包。把 id 当作不透明值：原样传回，不要对它们做算术，也不要把一个窗口的 id 与另一个窗口的 id 相比。

## 相关页面

- [限制](/notes/tern/reference/limits/)：所有预算和大小汇总成一张表。
- [生命周期与重载](/notes/tern/concepts/lifecycle/)：重载会重置什么。
- [调试](/notes/tern/guides/debugging/)：找出失败的处理器。
