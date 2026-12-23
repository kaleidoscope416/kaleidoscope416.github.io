---
title: "调试"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/debugging"
published: true
---

当插件行为异常时，Tern 会在三个地方告诉你：窗口中的 toast、插件目录（`tern plugin list`、Preferences › Plugins）以及日志文件。本页涵盖每类故障出现的位置、如何获取插件自己的日志行、使用 luau-lsp 进行类型检查、可以用脚本驱动窗口的开发者工具，以及导致大多数错误的常见失误。

## 故障出现的位置

故障在运行故障代码的那一半里报告，每次故障一次：

| 故障 | Toast（文本 / 第二行） | 另有 |
| --- | --- | --- |
| 清单或文件夹问题：没有 `plugin.toml`、id 无效、缺少入口或样式文件、id 重复 | "1 plugin has problems" 或 "*N* plugins have problems" / 第一条错误 | `tern plugin list` 中显示 `problem DIR: ERROR`；不作为插件列出 |
| host 入口在加载时抛出错误，或留下了已声明但未定义的 block 或 lens | 同样的目录 toast | `tern plugin list` 中状态为 `failed`，Preferences 中显示 Failed |
| window 入口在加载时抛出错误 | "Plugin *name* failed to load" / 错误的第一行 | Preferences 中显示 Failed；`tern plugin list` 中**不**显示 |
| 处理器抛出错误、返回了错误的形状，或超出预算 | "Plugin *name*: *hook* failed" / 错误的第一行 | 日志中有一条 `plugin handler failed` 警告，带调用栈 |
| 和弦或状态段引用了未加载的插件动作 | "No plugin has this action" / 动作名 | |
| 状态段的 `command` 无法解析 | "A status segment's command is unknown" / 命令及原因 | |
| 无法解析的 `tern.bind` 和弦或动作，或按键已被预设绑定 | 无 | 日志中有一条 `plugin bind left out` 警告 |
| 带有 CSS 错误的样式表 | 无 | 日志中有一条 `plugin style sheet has errors` 警告，指出是哪张样式表 |

目录 toast 在 host 的目录变化时出现（窗口连接时，以及改变了目录的重载之后）。窗口重载若发生的错误与上次加载完全相同，就不会再次 toast，因此损坏的插件是每次变化报告一次，而不是每次重载报告一次。host 处理器的 toast 发往显示相关面板的窗口；对于定时器、进程与 fetch 回调以及 `spawn` 过滤器，则发往该 host 的每个窗口。参见 [运行时、预算与 JIT](/notes/tern/concepts/runtime/#failures-and-toasts)。

"Plugin *name*: *hook* failed" 中的 hook 指明是哪个处理器：`command scratch`、`bind 0`、`override new_tab`、`route.open`、`status`、`timer`、`counter.view`、`greet.line`，或某个事件名。完整列表见 [运行时、预算与 JIT](/notes/tern/concepts/runtime/#a-tripped-budget)。

## 插件目录

`tern plugin list` 打印运行它所在面板的会话守护进程的插件，每个插件一行，然后每个问题一行：

```text
hello 0.1.0 Hello — 2 blocks, 1 lenses, window  ready
problem /Users/me/Library/Application Support/Tern/plugins/broken: invalid id "Broken" (lowercase letters, digits and -, 1-32 long)
```

每行的格式是 `ID VERSION NAME — N blocks, M lenses[, window]  STATUS`，其中 STATUS 为 `ready`、`disabled`，或 `failed: ` 加错误的第一行。`--json` 打印整个目录，包括入口、问题和 host 的 `jit` 标志。

这些状态涵盖的范围：

- 目录是 **host 的**。窗口入口加载失败不会让插件在这里变为非 `ready`；请查看 Preferences 或窗口的 toast。
- 没有守护进程运行时，`tern plugin list` 读取插件文件夹但不运行任何 Lua：此时 `ready` 只表示清单有效且设置允许该插件。

`tern plugin reload` 让守护进程重新加载每个插件，并打印新的目录。当有插件失败或文件夹有问题时它以退出码 1 退出，因此可以用作脚本或编辑器任务中的检查。它需要守护进程在运行（否则显示 `no daemon running`）。`install`、`remove`、`link` 和 `unlink` 也会触发重载，并且只打印失败的内容。参见 [命令行](/notes/tern/reference/cli/)。

### Preferences › Plugins

Plugins 页面列出本机的插件，每个带一个徽章：Ready、Off，或 "Failed: " 加错误的第一行。徽章显示 host 状态和本窗口状态中较差的那个，因此当 `tern plugin list` 显示 `ready` 而窗口入口失败时，这里也能看到。每台已连接的远程 host 的插件列在其名称之下，只读。页面的 Reload 按钮重载本窗口的插件以及每台已连接 host 的插件，与面板的 **Reload plugins** 命令相同。

## 日志

### 你自己的行

`tern.log.debug`、`info`、`warn` 和 `error` 写入一行，目标为 `tern::plugin`，字段为 `plugin=<id>`；`print` 等同于 `tern.log.info`。默认过滤器 `warn,stencil=info` 把 Tern 自己的模块限制在 info 及以上，其余一切限制在 warn 及以上。`tern::plugin` 不是 Tern 的模块，因此**默认情况下只写入 `tern.log.warn` 和 `tern.log.error`**；`print`、`info` 和 `debug` 会被丢弃。

因此，开发时查看一个值最快的方法是 `tern.log.warn(...)`，或者在窗口处理器中发送一个 toast（`cx:toast("info", text)`）。要保留所有级别，请以 `STENCIL_LOG` 启动进程，它会替换日志文件和标准错误的过滤器：

```sh
STENCIL_LOG=warn,stencil=info,tern::plugin=debug
```

进程在启动时读取 `STENCIL_LOG`。这对 host 半至关重要，因为它运行在会话守护进程里：守护进程由第一个窗口启动，并在窗口关闭后继续运行，使用它启动时的环境。要给 host 半一个自己的过滤器，可以运行一个单独的守护进程。以 `TERN_DAEMON_SOCKET` 指向一个新 socket 启动的窗口会在那里启动自己的守护进程，它继承窗口的环境：

```sh
export STENCIL_LOG=warn,stencil=info,tern::plugin=debug
export STENCIL_LOG_DIR=/tmp/tern-plugin-logs
export TERN_DAEMON_SOCKET=/tmp/tern-plugin-dev.sock
tern ~/src/my-plugin
```

这个窗口和它的守护进程把每个插件日志行写入 `/tmp/tern-plugin-logs`。它打开的面板属于那个守护进程，是一个与你常用会话分离的会话；`STENCIL_LOG_DIR` 使这两个守护进程不会写同一个文件。窗口半以相同的过滤器记录日志，因为它运行在窗口进程里。

### 日志文件

| 平台 | 日志文件夹 |
| --- | --- |
| macOS | `~/Library/Logs/Tern` |
| Linux | `$XDG_STATE_HOME/tern/logs`（`~/.local/state/tern/logs`） |
| Windows | `%LOCALAPPDATA%\Tern\Logs` |
| 任意平台 | `$STENCIL_LOG_DIR`，若已设置 |

host 半记录到 `tern-daemon.log`（窗口在没有守护进程的情况下运行其面板时，记录到窗口的 `tern.log`）；窗口半记录到 `tern.log`。文件达到 16 MiB 时移动为 `<name>.1.log`。面板的 **Open logs and app state** 会写出缓冲的日志行并打开日志文件夹。

Tern 自己关于插件的报告以默认过滤器写入。搜索这些消息：

| 消息 | 含义 |
| --- | --- |
| `plugin handler failed` | 某个处理器抛出错误；该行带有 `plugin`、`hook` 以及错误及其调用栈。 |
| `plugin hook exceeded its budget; paused` | 触发了预算；`paused_ms` 说明暂停时长。 |
| `plugin hook resumed after its pause` | 被暂停的 hook 重新运行。 |
| `plugin failed to load` | host 入口失败。 |
| `plugin window entry failed to load` | 窗口入口失败。 |
| `not a usable plugin` | 文件夹问题。 |
| `plugin bind left out` | 和弦或动作无法解析，或预设已绑定这些按键。 |
| `plugin style sheet has errors` | 无法解析的 CSS，并给出样式表名。 |
| `plugin spawn filter took over 50 ms; skipped` | 一个过慢的 `spawn` 过滤器。 |
| `plugin keeps re-rendering; requests dropped` | 某个 block 在循环中请求渲染。 |

## 预算作为信号

运行超出预算的处理器会抛出 `tern: <hook> exceeded <n> ms`，toast 一次，然后其 hook 被**暂停**：首次触发后 5 秒，在距上一次暂停很近的每次触发后再翻倍（最长 5 分钟）。暂停期间的调用会被跳过，不发 toast，并以 debug 级别记录为 `paused plugin hook skipped`；到期的定时器、进程和 fetch 回调会等待，并在暂停结束后运行。其症状是某个命令、绑定、格式化器或 block 视图 toast 过一次，然后一段时间内什么也不做。Preferences › Plugins 以及 host 半的 `tern plugin list` 会显示被暂停的 hook；窗口半在 hook 暂停和恢复时会收到 `tern.on("budget", …)`。`tern plugin reload <id>` 立即结束一个插件的暂停。

| 预算 | 适用于 |
| --- | --- |
| 4 ms | Chrome 格式化器和 `available` 检查 |
| 50 ms | 其他所有窗口调用，包括窗口入口 |
| 2 s | 所有 host 调用，包括 host 入口 |

触发预算几乎总是意味着工作放在了错误的地方：在窗口处理器里遍历文件或读取大文件、随输入增长的解析、等待某物的循环。由于 hook 是单位，一个慢的定时器回调会禁用该插件在该 VM 中的所有定时器回调。修复原因并重载：面板的 **Reload plugins**、`tern plugin reload`，或保存包中的文件。把慢的工作移入 `tern.process.run`，分散到 `tern.timer` 回调中，或移到 host 半。参见 [运行时、预算与 JIT](/notes/tern/concepts/runtime/#budgets)。

## 用 luau-lsp 进行类型检查

`tern plugin types DIR` 写出 `DIR/tern.d.luau`，即整个 `tern` 模块的定义。在包目录里让 luau-lsp 指向它：

```sh
cd ~/src/my-plugin
tern plugin types .
```

`.vscode/settings.json`（或你的编辑器的 luau-lsp 设置）：

```json
{
  "luau-lsp.platform.type": "standard",
  "luau-lsp.sourcemap.enabled": false,
  "luau-lsp.types.definitionFiles": { "@tern": "tern.d.luau" }
}
```

命令行上的同样检查：

```sh
luau-lsp analyze --platform=standard --definitions=@tern=tern.d.luau host.luau window.luau
```

升级 Tern 后要重新生成定义文件。有三件事检查器不会告诉你：

- luau-lsp 把 `require("tern")` 报告为未知 require。使用全局的 `tern`，它是同一张表。
- 该文件为两个入口声明同一个 `tern`。某个上下文的成员在文档中标注为 `Host only` 或 `Window only`，但从 `window.luau` 调用 host 成员能通过类型检查，却在运行时失败。
- 类型在有些地方比运行时更宽泛：面板和标签表中的 `cwd` 是 `string?`，因为 host 的 `tern.pane.list` 可能给出 `nil`，而窗口的表中始终是字符串（未知时为 `""`）。

## 用脚本驱动窗口

Tern 的开发者工具（`tern help dev`）可以带控制端点运行窗口并向它发送命令，其中三个与插件有关：

| 命令 | 作用 |
| --- | --- |
| `plugins run <action>` | 按名称运行一个动作，如同绑定到它的按键会做的那样：`plugins run plugin.scratch.scratch`、`plugins run new_tab`。 |
| `plugins expect "<text>"` | 等待直到焦点面板的某个表面（block 视图、lens block 的原生视图）显示该文本。在无头模式下，插件只等待自己的定时器时，它让虚拟时间流动，直到定时器触发。 |
| `plugins fixtures` | 用 Tern 的测试插件替换插件文件夹并加载它们，包括 host 半，替换的是 `settings.json` 保存的 `plugins` 和 `plugins_disabled`。 |

以 `--control` 启动的窗口照常运行你的插件，因此 `plugins run` 和 `plugins expect` 可以测试真实的包：

```sh
tern --control /tmp/tern-ctl.sock ~/src/my-plugin &
tern ctl --control /tmp/tern-ctl.sock plugins run plugin.counter.open
tern ctl --control /tmp/tern-ctl.sock plugins expect '"Count: 0"'
tern ctl --control /tmp/tern-ctl.sock css
tern ctl --control /tmp/tern-ctl.sock tree "[data-surface='plugin.counter.counter']"
```

在 Tern 面板中，不带 `--control` 的 `tern ctl` 驱动你输入它所在的窗口，无需设置端点：在那里执行 `tern ctl css` 会列出该窗口的样式表。它在那里拒绝 `quit`，因此从面板启动的 `tern serve` 停止时绝不会关闭它周围所在的窗口：请传入 serve 的 `--control`。

[脚本](/notes/tern/scripts/) 记录了脚本或 `ctl` 能发送的每个命令。

`ctl` 把它的词连接成一条命令行，因此当文本需要为场景解析器加引号时，要在 shell 引号内再加引号。其他控制命令有助于样式调试：`css` 以级联顺序列出已安装的样式表（找 `plugin:local:<id>:styles` 和你的 `tern.css` 名称），`tree SEL` 显示选择器匹配的可见元素，`state` 以 JSON 打印应用状态。

`plugins fixtures` 是为开发 Tern 本身准备的。它从构建二进制文件的源码树加载 fixtures，并且只在自行运行其面板的进程中有效：无头运行（`tern shot`、`tern serve`）本来不加载任何插件。在连接到守护进程的窗口中，它会以 `a daemon runs this machine's panes, with its own plugins` 失败。一个场景展示了大致形状：

```text
ready
plugins fixtures
palette "New Counter"
key Enter
plugins expect "Count: 0"
type "+"
plugins expect "Count: 1"
shot plugin-block
```

无头运行用虚拟时钟为插件计时。它们启动的 host 半为 `tern.timer`、`tern.sleep`、`tern.now` 和 lens 视图更新读取该运行的虚拟时间，因此当虚拟时间到达时 `wait` 会触发插件的定时器。每一帧都会等到当时到期的定时器运行完，以及它们渲染的内容到达面板。`wait 2000` 然后 `shot` 会在每次运行中显示一个 1.8 秒定时器的结果，无论各帧在真实时间中花费多久。处理器预算仍按真实时间计算。窗口半的定时器仍按真实时间运行。在窗口中，以及在守护进程上，host 半同样使用真实时间。在 fixture 的计数器中，`t` 会启动一个一秒的定时器，添加一个 "Rang" 徽章：

```text
type "t"
wait 900
shot plugin-timer-waiting
wait 200
shot plugin-timer
```

## 常见错误

### 保存 `cx` 以备后用

窗口 `cx` 只在接收它的那次调用期间有效。把它存进 upvalue，然后从定时器、进程或 fetch 回调或稍后的事件中使用会抛出错误。定时器、进程和 fetch 回调会得到一个属于它们自己的新 `cx`；请使用那一个。

```lua
tern.on("window_start", function(_cx)
	tern.timer(1000, function(cx)
		if cx then
			cx:toast("info", "Use the cx you were given")
		end
	end)
end)
```

### `--!strict` 下的 props

节点的 `p` 类型为 `{ [string]: any }?`，因此当 `p` 可能不存在时，`node.p.actions = …` 无法通过类型检查。先构建表，再赋值：

```lua
local node = tern.ui.badge("Retry", "accent")
local p: { [string]: any } = node.p or {}
p.actions = { click = "retry" }
node.p = p
```

在 `--!strict` 下，还要让 span 列表只含 span（混在 span 表中的裸字符串无法通过检查），并把 bars 和迷你图（sparkline）的序列标注为 `local series: { { any } } = {}`。参见 [UI 构建器](/notes/tern/reference/ui/)。

### 通过 `data-role` 为 block 设置样式

插件 block 的 kind 位于其区域元素上的 `data-surface`，而不是 `data-role`：

| 目标 | 选择器 |
| --- | --- |
| 插件 block | `.sf-main[data-surface='plugin.<plugin>.<block>']`（同样有 `.sf-dock`、`.sf-layer`） |
| lens block | `.sf-block[data-role='lens.plugin.<plugin>.<lens>']` |
| 你自己的节点 | 来自节点 `role` 属性的 `[data-role='…']` |

对一个 `--control` 窗口运行 `tern ctl tree SEL` 可以看出选择器是否匹配。参见 [Chrome 与样式](/notes/tern/guides/chrome/#useful-selectors)。

### 写入插件目录

包目录是被监视的，其中任何变化都会重载该上下文中的每个插件。把缓存或日志文件写到其入口旁边的插件会陷入自我重载的循环。请写入 `tern.plugin.data`。

### 格式化器中永不变化的值

Chrome 格式化器按输入缓存。读取时钟、文件或进程结果的格式化器在其输入变化之前一直显示第一次的结果。把数据保存在 upvalue 中，并在其变化时调用 `tern.chrome.refresh()`（时钟可由定时器调用）。参见 [Chrome 与样式](/notes/tern/guides/chrome/#refreshing)。

### 什么也不做的和弦

当默认值或 `keymap` 预设已经绑定了某个和弦（或以它开头的序列）时，插件的绑定会被跳过，记录一条 `plugin bind left out` 警告，且没有 toast。选择默认值留空的和弦，或者在 `settings.json` 的 `keybinds` 中绑定该动作——它优先于所有层。参见 [命令、按键与覆盖](/notes/tern/guides/commands/#keymap-layering)。

### 在错误的机器上检查

`tern.fs` 和 `tern.process` 作用于其所在半运行的机器。为远程 host 上的面板读取 `pane.cwd` 的窗口半检查的是窗口的磁盘，而不是 host 的。把针对远程面板的文件检查放到 host 半，并安装在那台 host 上。

## 另见

- [生命周期与重载](/notes/tern/concepts/lifecycle/)：插件何时加载和重载。
- [运行时、预算与 JIT](/notes/tern/concepts/runtime/)：预算、toast 和日志目标。
- [错误](/notes/tern/reference/errors/)：错误消息及其原因。
- [命令行](/notes/tern/reference/cli/)：完整的 `tern plugin`。
