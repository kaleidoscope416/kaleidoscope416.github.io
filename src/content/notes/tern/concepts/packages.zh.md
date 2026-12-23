---
title: "Packages 与清单"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/concepts/packages"
published: true
---

插件是一个目录，包含 `plugin.toml` 清单、其 Luau 入口，以及它们用到的模块和样式表。本页介绍包结构、清单、包及其数据存放在哪里、插件各项事物如何命名，以及一个不可用插件文件夹如何被报告。逐键的完整规则见[清单参考](/notes/tern/reference/manifest/)。

## 包结构

```text
k8s/
  plugin.toml      -- the manifest (schema 1)
  host.luau        -- host half: blocks, lenses, pane hooks
  window.luau      -- window half: commands, keys, routes, chrome, layout
  k8s.css          -- global styles, listed in `styles`
  lib/
    pods.luau      -- require("./lib/pods")
```

只有 `plugin.toml` 和它指明的入口是必需的。入口和样式路径相对于包目录，且不能越出它。文件夹里的其他东西，除非某个入口 `require` 它、或某个处理器用 `tern.fs` 读取，否则不会被读。

## 清单

`plugin.toml` 使用 schema 1。未知键都是错误，无论在顶层还是在任何表内，因此拼错键会让包失败，而不是被默默忽略。

```toml
schema = 1
id = "k8s"
name = "Kubernetes"
version = "0.1.0"
description = "Pods as a block, kubectl get as a table."
icon = "box"
host = "host.luau"
window = "window.luau"
styles = ["k8s.css"]

[[blocks]]
id = "pods"
title = "Pods"
files = ["*.yaml"]

[[lenses]]
id = "get"
match = ["kubectl get *", "k get *"]
```

| 键 | 用途 |
| --- | --- |
| `schema` | 必须是整数 `1`。 |
| `id` | 插件在该机器上的身份；它命名的所有东西都以它为前缀。 |
| `name` | 显示名：palette 分组、提示条、Preferences。 |
| `version` | 自由格式；由 `tern plugin list` 和 Preferences 显示。 |
| `description`、`icon` | 可选；未知或缺失的图标变为 `puzzle`。 |
| `service`（亦即 `host`）、`window` | 特权入口。各是一个相对的 `.luau` 或 `.lua` 路径。一个包至少需要一个入口或 `syntaxes`。 |
| `[ui.<name>]` | 可选的具名[受限 UI 包](/notes/tern/guides/blocks/#client-side-ui-bundles)，各自带有 `entry`、`slot`、`styles`、`modules`、`locales`、`images` 和 `capabilities`（[参考](/notes/tern/reference/manifest/#uiname)）。块类型挂载其 `ui` 指明的那一个（默认 `main`）；window 入口可用 `tern.ui.mount` 挂载任意一个。 |
| `capabilities` | window 入口请求的能力，如 `procs`、`board` 或 `terminal.embed`。已声明的东西在你于 Preferences › Plugins 批准之前都不会被授予。 |
| `styles` | CSS 文件，拼接为一个全局样式表，总量至多 256 KiB。 |
| `syntaxes` | 插件启用期间 Tern 用于高亮的 Sublime 语法语法（文件或其文件夹）。见[自定义语法高亮](/notes/tern/guides/syntaxes/#shipping-syntaxes-in-a-plugin)。 |
| `[[blocks]]` | 块类型。在 host 入口中定义，或提供一个无 service 的 UI 包。 |
| `[[lenses]]` | 命令透镜及认领命令的 glob；每个都需要 host 入口中的 `tern.lens.define`。 |

块和透镜在清单中声明、在 Lua 中定义，两者必须一致。清单半部分是每个副本从目录中（块标题和图标、透镜认领）无须运行 Lua 就知道的东西；Lua 半部分是 host 实际运行的。定义一个未声明的 id 会在入口内部抛错（`tern.block.define: block "x" is not declared in plugin.toml`）；声明一个入口从未定义的 id 会让插件在该入口运行完毕后失败（`block x is declared in plugin.toml but not defined with tern.block.define`）。因此 `[[blocks]]` 和 `[[lenses]]` 都要求有 `host` 入口。

原生能力（`procs`、`board` 等）只能由包在 `capabilities` 中列出的名字触达，来源是其 window 入口（`cx.cap`）和其面板 UI（`ui.cap`）。它们不依赖某个面板处于打开状态。window 处理器用 `cx.cap:open("procs", {sort = "cpu"})` 打开一个不透明视图，用 `cx.cap:pull(view, {from = 1, rows = 25})` 读取以 1 为起点的页（至多 128 行，每行为 `{key, record}`）。`cx.cap:request(name, op, args)` 是纯读取；`cx.cap:call(name, op, args)` 是有副作用的操作并返回可等待对象，因为该能力可能先询问用户。`cx.cap:subscribe(view or name, revision)` 在下一个版本号（revision）上落定；窗口隐藏期间的变更会合并，撤销该能力或卸载入口则使其被拒绝。面板 UI 把视图绑定到 `ui.vlist`，后者通过 `row` 钩子只渲染视口附近的行。现有的 `cx.session:read` 和外部 Tern Surface Protocol 保持不变。

## 目录

这些页面中的路径使用两个占位符。`<config>` 是 Tern 的配置目录，`<state>` 是其状态目录：

| 平台 | `<config>` | `<state>` |
| --- | --- | --- |
| macOS | `~/Library/Application Support/Tern` | `~/Library/Application Support/Tern` |
| Linux | `$XDG_CONFIG_HOME/tern` (`~/.config/tern`) | `$XDG_STATE_HOME/tern` (`~/.local/state/tern`) |
| Windows | `%APPDATA%\Tern` | `%LOCALAPPDATA%\Tern` |
| 任意平台，设置了 `TERN_CONFIG_DIR` | `$TERN_CONFIG_DIR` | `$TERN_CONFIG_DIR` |

### plugins 文件夹

包放在 `<config>/plugins/`；`tern plugin dir` 会打印它。在 iOS 上，该文件夹是应用的 `Documents/Plugins`，Files 应用将其显示为 On My iPhone（或 iPad）› Tern › Plugins。iOS 没有命令行和 `git`：把包文件夹拷贝过去即可。

Tern 按名称顺序读取 plugins 文件夹中的条目：

| 条目 | 被视作 |
| --- | --- |
| 一个目录（或指向目录的符号链接） | 一个包；其 `plugin.toml` 必须直接位于其中。 |
| 一个文件 `<name>.path` | 一个链接包：该文件去空白后的内容必须是包目录的绝对路径。`tern plugin link DIR` 写出 `<id>.path`。 |
| 以 `.` 开头的名称 | 跳过。`tern plugin` 在以点命名的同级目录中暂存改动。 |
| 其他任何文件 | 忽略。 |

已安装的包是 `<config>/plugins/<id>` 处的一个副本（`tern plugin install`）；链接的包留在原处并从那里加载，开发插件时这正是你想要的。参见[分发](/notes/tern/guides/distribution/)和[命令行](/notes/tern/reference/cli/)。

### data 文件夹

每个插件获得 `<state>/plugin-data/<id>/`，在其某个 VM 启动时创建。Lua 以 `tern.plugin.data` 看到它的绝对路径；用 `tern.process.run` 运行的程序以 `TERN_PLUGIN_DATA` 环境变量获得它。`tern.kv` 把它的值存在那里的 `kv.json`，每次 `tern.kv.set` 都通过临时文件加重命名的方式重写。

插件的两半，以及每个窗口中的 window 半，共享这个文件夹和同一个 `tern.kv` 存储区：当文件的修改时间或长度变化时，每个 VM 会重新读取 `kv.json`，所以一个 `get` 能看到其他 VM 的写入，而一个 `set` 永远不会写回过期的副本。同一瞬间的两个 `set` 仍会竞争，最后一次重命名获胜。参见[文件、进程与存储](/notes/tern/guides/io/)。

## 设置

`<config>/settings.json` 中的两个键决定哪些插件加载。每台机器保留自己的一份：远程主机按它的文件加载插件，你的窗口按你的。在远程主机上的标签页里，Preferences › Plugins 可以编辑其中任何一份（其行标明 At host 或 At client）。

| 键 | 默认 | 效果 |
| --- | --- | --- |
| `plugins` | `true` | `false` 则完全不加载任何插件。 |
| `plugins_disabled` | `[]` | 保持不加载的插件 id（状态 Disabled）。 |

Preferences › Plugins 同时编辑两者，并在任一变化时重载会话和窗口的插件。两半都在每次加载和重载时重新读取 `settings.json`（守护进程、窗口，以及无守护进程时窗口自带的 host 运行时都是如此），因此手工编辑会在下次重载时处处生效。无头运行（`tern shot`、`tern serve`）只在 `plugins fixtures` 场景命令下加载插件，该命令也从 `settings.json` 读取这两个键。

## Id 与名称

插件、块和透镜 id 都须匹配 `^[a-z][a-z0-9-]{0,31}$`：一个小写字母，随后至多 31 个小写字母、数字或 `-`。块和透镜 id 在各自插件内唯一。插件贡献的一切都按其 id 命名：

| 事物 | 名称 | 用于 |
| --- | --- | --- |
| 块类型（kind） | `<plugin>.<block>` | `cx:new_block`、`launch.block`、路由决策 `{block = …}` |
| 块表面角色 | `plugin.<plugin>.<block>` | CSS `[data-surface='plugin.k8s.pods']`，设在块的区域元素上 |
| 透镜 id | `plugin.<plugin>.<lens>` | 透镜块：块的角色是 `lens.` 加上它的透镜 id |
| 透镜块角色 | `lens.plugin.<plugin>.<lens>` | CSS `.sf-block[data-role='lens.plugin.k8s.get']` |
| 命令动作 | `plugin.<plugin>.<id>` | `tern.bind`、`settings.json` 中的 `keybinds`、状态段 `command` |
| 函数绑定动作 | `plugin.<plugin>.bind.<n>` | 传给 `tern.bind` 的第 `n` 个函数，从 0 数起 |
| 清单样式表 | `plugin:local:<plugin>:styles` | 样式级联，排在 Tern 自己的样式表之后 |
| `tern.css` 样式表 | `plugin:local:<plugin>:<name>` | 样式级联 |
| 远程主机的样式表 | `plugin:<host>:<plugin>:styles` | 样式级联 |
| 数据文件夹 | `<state>/plugin-data/<plugin>` | `tern.plugin.data`、`TERN_PLUGIN_DATA` |

命令 id（`tern.command`）和样式表名（`tern.css`)更宽松：ASCII 字母、数字、`_` 和 `-`。命令不能叫 `bind`，样式表不能叫 `styles`。

## 模块与 `require`

`require("tern")` 返回 `tern` 表，它同时也是全局 `tern`。其他任何字符串都是相对于调用 `require` 的文件的路径：

| 调用 | 加载 |
| --- | --- |
| `require("./util")` | 调用者旁边的 `util.luau`、`util.lua`、`util/init.luau` 或 `util/init.lua` |
| `require("./lib/pods")` | `lib/pods.luau`（或另外三种形式） |
| `require("../shared")` | 上一层目录，前提是仍在包内 |

解析到上述多个文件的路径是错误，越出包目录的路径也是。`.luaurc` 文件和 `@alias` 路径不被读取。模块在一个 VM 内按解析后的文件缓存，因此每半各把共享模块加载一次。参见[运行时、预算与 JIT](/notes/tern/concepts/runtime/#modules)。

## 样式

`styles` 列出的文件在包加载时读取，用换行连接，总量连同每个 `[ui.<name>] styles` 一起以 256 KiB 为上限；文件缺失或总量超限都是包的问题。在这台机器上，window 运行时会安装它们，随后是每个 UI 入口的局部样式，作为全局样式表 `plugin:local:<id>:styles`，排在 Tern 自己的样式表之后，对设置允许的每个插件都生效——无论它有没有 window 入口，且在该入口运行之前。远程主机上 Ready 插件的样式随其目录送达，安装为 `plugin:<host>:<id>:styles`。window 半可在运行时用 `tern.css` 添加更多样式表。参见[Chrome 与样式](/notes/tern/guides/chrome/)。

## 问题与状态

不能成为插件的文件夹是一个**问题（problem）**：它会连同错误一起列出，不加载任何东西。有效的包有一个**状态（status）**。

| 问题 | 原因 |
| --- | --- |
| `no plugin.toml` | 目录没有清单。 |
| `plugin.toml is larger than 64 KiB` | 清单太大。 |
| 某条清单规则，如 `unsupported schema 2`、`invalid id "X"` 或 `blocks need a host or ui entry` | 清单违反了 schema-1 规则（[清单参考](/notes/tern/reference/manifest/)）。 |
| `missing entry host.luau` | 指明的入口文件不存在。 |
| `missing syntax syntaxes/zed.sublime-syntax` | 清单列出的某个语法文件不存在。 |
| `cannot read style k8s.css: …`、`styles are larger than 256 KiB` | 样式表不可读，或总量过大。 |
| `link target … is not an absolute path`、`link target … is not a directory` | `.path` 文件指明了不可用的东西。 |
| `duplicate id k8s` | 按名称顺序更早的条目已用过该 id。 |
| `too many plugins` | 有效包超过 64 个；包按 id 排序，第 64 个之后的被排除。 |

| 状态 | 含义 |
| --- | --- |
| Ready | 已加载；其入口已运行。 |
| Disabled | 被 `plugins` 或 `plugins_disabled` 关闭。 |
| Failed | 加载期间某入口抛错，或留下已声明但未定义的块或透镜；错误被保留。 |

问题和状态出现在 `tern plugin list`、Preferences › Plugins 中，并在 host 的目录变化时以提示条形式出现。每半的状态来源见[生命周期与重载](/notes/tern/concepts/lifecycle/#the-catalog-and-statuses)。

## 相关页面

- [清单参考](/notes/tern/reference/manifest/)：每个键和规则。
- [生命周期与重载](/notes/tern/concepts/lifecycle/)：包何时被重新读取。
- [限制](/notes/tern/reference/limits/)：大小与数量汇总成一张表。
