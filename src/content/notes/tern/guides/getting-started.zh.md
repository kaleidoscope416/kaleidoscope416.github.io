---
title: "快速上手"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/getting-started"
published: true
---

本页带你从一个空文件夹走到一个能工作的插件，包含两半：主机侧的
lens 把 `seq` 输出变成一个摘要和一条迷你图（sparkline），窗口侧的
面板命令显示一条 toast。途中还会设置类型检查、重载，以及错误出现的
各个位置。

你需要 Tern，且你的窗格中启用了[shell 集成](/notes/tern/guides/shell/)（默认即为
启用）；要做类型检查还需要
[luau-lsp](https://github.com/JohnnyMorganz/luau-lsp)。

## 创建包

一个插件是一个装有 `plugin.toml` 以及它所指定的 Luau 文件的文件夹。
放在哪里都行；不必放在 Tern 的插件文件夹里：

```sh
mkdir -p ~/src/first
cd ~/src/first
```

`plugin.toml` 声明这个插件以及在任何 Lua 运行之前 Tern 必须知道的
一切：它的 id、两个入口文件，以及 lens 和它认领的命令行。

```toml
schema = 1
id = "first"
name = "First"
version = "0.1.0"
description = "A seq lens and a hello command."
host = "host.luau"
window = "window.luau"

[[lenses]]
id = "seq"
match = ["seq *"]
```

`id` 由小写字母、数字和 `-` 组成，以字母开头，最多 32 个字符。
`match` 是一组对命令的程序名和参数做的 glob；`seq *` 匹配
`seq 12` 和 `seq 1 2 10`，但不匹配裸的 `seq`。
[包与清单](/notes/tern/concepts/packages/)列出了每个键。

`host.luau` 是主机那半。它运行在你的窗格运行的地方（通常是 Tern
的会话守护进程），实现这个 lens：

```lua
--!strict
-- The host half: a lens that reads `seq` output as numbers.

type State = { values: { number } }

local ui = tern.ui

local seq: LensDef<State> = {
	open = function(_run, _cx)
		return { values = {} }
	end,
	line = function(state, l)
		local n = tonumber(l.text)
		if n then
			table.insert(state.values, n)
		end
	end,
	finish = function(_state, _status) end,
	view = function(state)
		if #state.values == 0 then
			return nil -- not numbers: keep the raw output
		end
		local sum = 0
		local series: { { any } } = {}
		for i, n in state.values do
			sum += n
			series[i] = { tostring(i), n }
		end
		return ui.col({
			ui.text({
				ui.span(tostring(#state.values), "strong num"),
				ui.span(" numbers, sum "),
				ui.span(tostring(sum), "num"),
			}),
			ui.spark(series),
		})
	end,
}

tern.lens.define("seq", seq)
```

`window.luau` 是窗口那半。它在这台机器上的每个 Tern 窗口中运行，
添加一条面板命令：

```lua
--!strict
-- The window half: a palette command.

tern.command({
	id = "hello",
	title = "Say hello",
	icon = "sparkle",
	run = function(cx)
		local how = if tern.runtime.jit then "native code" else "the interpreter"
		cx:toast("info", "Hello from " .. tern.plugin.name, "running on " .. how)
	end,
})
```

API 就是全局的 `tern`。`require("tern")` 在运行时返回同一张表，但
luau-lsp 会把它报告为一个未知的 require，所以这些示例使用全局变量。
哪半有哪些成员见 [API 参考](/notes/tern/reference/api/#contexts)；这一
划分本身的解释在[架构](/notes/tern/concepts/architecture/)。

## 链接它

`tern plugin link` 注册该文件夹所在的位置，让你就地编辑：

```sh
tern plugin link ~/src/first
```

```text
linked first 0.1.0 → /Users/you/src/first
```

链接会在插件文件夹里写入 `first.path`（`tern plugin dir` 会打印出
这个位置）。Tern 的守护进程在运行时，守护进程会重载它的插件，然后
该命令打印加载失败的插件和任何文件夹问题。没有守护进程时，它会打印
`no daemon running; changes apply at next start`。

`tern plugin list` 显示加载了什么：

```text
first 0.1.0 First — 0 blocks, 1 lenses, window  ready
```

没有守护进程运行时，`list` 读取文件夹但不运行任何 Lua，所以那里的
`ready` 只表示清单解析通过。

## 设置类型检查

`tern plugin types` 把 API 的类型定义写入该文件夹：

```sh
tern plugin types ~/src/first
```

```text
wrote /Users/you/src/first/tern.d.luau
```

把 luau-lsp 指向该文件，作为定义文件。在 VS Code 中，把它放进工作区
的 `.vscode/settings.json`：

```json
{
	"luau-lsp.platform.type": "standard",
	"luau-lsp.sourcemap.enabled": false,
	"luau-lsp.types.definitionFiles": { "@tern": "tern.d.luau" }
}
```

`definitionFiles` 把一个名字映射到一个路径。
`platform.type = "standard"` 关掉 Roblox 的全局变量，sourcemap 设置
让 luau-lsp 不再寻找 Rojo 项目。不需要 `.luaurc`。在 shell 里，
同样的检查是：

```sh
luau-lsp analyze --platform=standard --definitions=@tern=tern.d.luau host.luau window.luau
```

用 `LensDef<State>` 和 `BlockDef<State>` 为定义加注解，给你的
处理器共享的状态定型；文件开头写 `--!strict` 以获得完整检查。升级
Tern 后重新生成 `tern.d.luau`。

## 重载

Tern 监视插件文件夹和每个已链接的文件夹。保存一个文件会在约
300 ms 内重载插件的两半，所以多数时候你只需保存。手动重载：

- `tern plugin reload` 重载守护进程的插件，打印与 `list` 相同的
  行，并在插件失败或文件夹有问题时以退出码 1 结束。机器上的窗口在
  守护进程向它们发送新目录时重载它们自己那半。
- 命令面板中的 **Reload plugins**，或 Preferences › Plugins 里的
  **Reload**，让窗口所挂接的每个主机（你的守护进程和任何远程主机）
  重载，然后重载窗口自己那半。

重载保留和重启了什么见[生命周期与重载](/notes/tern/concepts/lifecycle/)。

## 看它工作

在任意 Tern 窗格中运行：

```sh
seq 12
```

输出变成一个块，在一条 sparkline 上方写着 "12 numbers, sum 78"。
块的 **Raw** 开关显示原始输出，Tern 始终保留它。运行 `seq 3 x`：
`seq` 打印错误而不是数字，`view` 返回 `nil`，块显示原始输出。

这个 lens 只看得到 shell 集成报告的命令行，而且只有简单命令：
`seq 12 | tail -3` 或 `clear; seq 12` 仍是普通的终端输出。
[命令 Lens](/notes/tern/guides/lenses/) 解释了这些规则。

打开命令面板并输入 "Say hello"。这一行位于以插件命名的分组里；
选中它会显示 toast "Hello from First"，下方是
"running on native code"（或 "the interpreter"）。

## 出错时

| 哪里失败 | 在哪里显示 |
| --- | --- |
| `plugin.toml` 无法解析或违反了规则 | `tern plugin list`：`problem DIR: <error>`（例如 ``unknown field `bogus`, expected one of …``）；插件不加载 |
| 入口文件在加载时抛出异常 | `tern plugin list`：`failed: <first line>`，如 `failed: runtime error: …/host.luau:2: attempt to index nil with 'y'`；完整回溯在日志里 |
| 上述任一情况，在重载后 | 窗口里的一个 toast："1 plugin has problems" |
| 窗口那半加载失败 | 一个 toast "Plugin First failed to load"，下方是错误 |
| 处理器抛出异常或超出预算 | 一个 toast "Plugin First: seq.view failed"（钩子名随情况而变），下方是错误的第一行，以及一行日志 `plugin handler failed` |

一个失败的处理器只损失那一次调用；插件继续运行。超预算的处理器会
暂停：它的钩子被跳过 5 s，若持续触发则暂停更久。

`print` 和 `tern.log` 以目标 `tern::plugin` 写入 Tern 的日志，默认
日志过滤器会丢弃它。用
`STENCIL_LOG=warn,stencil=info,tern::plugin=debug` 启动 Tern（或
守护进程）可以看到它们。[调试](/notes/tern/guides/debugging/)涵盖日志、预算和常见
错误。

## 下一步

- [命令 Lens](/notes/tern/guides/lenses/)：认领、行形状、实时视图与再水化
  （rehydration）。
- [块](/notes/tern/guides/blocks/)：程序就是你的 Lua 的窗格。
- [构建视图](/notes/tern/guides/views/)：节点模型、构建器、动作与样式。
- [主机钩子与生成过滤器](/notes/tern/guides/hooks/)：响应命令、塑造新的 shell。
- [命令、按键与覆盖](/notes/tern/guides/commands/)与[路由打开与链接](/notes/tern/guides/routing/)，
  属于窗口那半。
- 插件准备好给别人用时，看[分发](/notes/tern/guides/distribution/)。
