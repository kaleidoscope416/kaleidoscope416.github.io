---
title: "API 参考"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/api"
published: true
---

`tern` 模块是整个插件 API。插件的两半各自获得一份拷贝：共享成员在两边都存在，而每个上下文再添加自己的成员。本页按上下文对模块建立索引，并确定三个成员页所使用的记法。

## 获取模块

模块在入口运行之前就作为全局 `tern` 安装好了，`require("tern")` 返回的是同一张表。全局 `print` 即 `tern.log.info`。

```lua
print(tern.context, tern.plugin.id, tern.runtime.jit)
```

`require` 传入任何其他字符串都会加载一个相对于发起 require 的文件的 Luau 模块（`require("./util")` 会找到 `util.luau`、`util.lua` 或 `util/init.luau`），并且永远不会离开插件目录；`.luaurc` 别名不会被读取。参见 [运行时、预算与 JIT](/notes/tern/concepts/runtime/)。

## 供 luau-lsp 使用的类型

`tern plugin types DIR` 会写出 `DIR/tern.d.luau`，即运行时附带的定义文件。在 luau-lsp 中把它注册为定义文件，两个入口就能对照声明的全局 `tern` 进行类型检查：

```sh
tern plugin types ~/src/my-plugin
```

```json
{
  "luau-lsp.platform.type": "standard",
  "luau-lsp.sourcemap.enabled": false,
  "luau-lsp.types.definitionFiles": { "@tern": "tern.d.luau" }
}
```

luau-lsp 不解析 `require("tern")`（它报告一个未知的 require）；在你要做类型检查的代码里使用全局 `tern`。用 `BlockDef<MyState>` 或 `LensDef<MyState>` 为定义标注类型，即可为它们的状态提供类型。定义文件在成员文档中把某一个上下文的成员标注为 `仅 Host 可用` 或 `仅 Window 可用`；它为两个入口只声明一个 `tern`，所以检查器不会阻止 window 入口调用 host 成员。

## 上下文

在运行 `host.luau` 的虚拟机里 `tern.context` 是 `"host"`，在运行 `window.luau` 的虚拟机里是 `"window"`。另一上下文的成员不存在（`nil`）：使用它会触发 Luau 自身的错误（window 入口里调用 `tern.block.define` 会得到 `attempt to index nil with 'define'`，host 入口里调用 `tern.command` 会得到 `attempt to call a nil value`）。当同一个模块要同时服务两个入口时，用 `tern.context` 做分支判断。

| 成员 | Host | Window | 页面 |
| --- | --- | --- | --- |
| `tern.context`, `tern.plugin`, `tern.runtime` | yes | yes | [Shared](/notes/tern/reference/api-shared/#identity) |
| `tern.log`, `tern.json`, `tern.now`, `tern.getenv`, `tern.timer` | yes | yes | [Shared](/notes/tern/reference/api-shared/) |
| `tern.base64`, `tern.sha256` | yes | yes | [Shared](/notes/tern/reference/api-shared/#binary-data) |
| `tern.kv`, `tern.fs`, `tern.process` | yes | yes | [Shared](/notes/tern/reference/api-shared/#storage) |
| `tern.secrets` | no | yes | [Window](/notes/tern/reference/api-window/#ternsecrets) |
| `tern.fetch` | yes | yes | [Shared](/notes/tern/reference/api-shared/#network) |
| `tern.ui`, `tern.parse` | yes | yes | [UI 构建器](/notes/tern/reference/ui/) |
| `tern.block.define` | yes | no | [Host](/notes/tern/reference/api-host/#ternblockdefine) |
| `tern.lens.define` | yes | no | [Host](/notes/tern/reference/api-host/#ternlensdefine) |
| `tern.pane.write`, `tern.pane.list` | yes | no | [Host](/notes/tern/reference/api-host/#ternpane) |
| `tern.on` | host 事件 | window 事件 | [Host](/notes/tern/reference/api-host/#ternon), [Window](/notes/tern/reference/api-window/#ternon), [Events](/notes/tern/reference/events/) |
| `tern.command`, `tern.bind`, `tern.override` | no | yes | [Window](/notes/tern/reference/api-window/) |
| `tern.route.open`, `tern.route.link` | no | yes | [Window](/notes/tern/reference/api-window/#ternrouteopen) |
| `tern.chrome.tab_title`, `window_title`, `status` | no | yes | [Window](/notes/tern/reference/api-window/#chrome-formatters) |
| `tern.chrome.refresh` | host 小部件 | yes | [Host](/notes/tern/reference/api-host/#ternchromerefresh), [Window](/notes/tern/reference/api-window/#ternchromerefresh) |
| `tern.chrome.program_icon` | no | yes | [Window](/notes/tern/reference/api-window/#ternchromeprogram_icon) |
| `tern.chrome.widget` | yes | yes | [Host](/notes/tern/reference/api-host/#ternchromewidget), [Window](/notes/tern/reference/api-window/#ternchromewidget) |
| `tern.files.button` | no | yes | [Window](/notes/tern/reference/api-window/#ternfilesbutton) |
| `tern.css` | no | yes | [Window](/notes/tern/reference/api-window/#terncss) |

`tern.on` 在两个上下文里都存在，但事件集不同；传入该上下文不认识的事件名会在调用处抛出错误。

处理器的上下文 `cx` 因调用方不同而不同：

| `cx` | 由谁接收 | 成员 | 页面 |
| --- | --- | --- | --- |
| Effect cx | Lens 的 `open` 和 `event`、host 事件处理器 | `toast`, `open`, `copy` | [Host](/notes/tern/reference/api-host/#effect-cx) |
| Block cx | 每个 block 处理器 | Effect cx 加上 `pane`, `cwd`, `cols`, `rows`, `render`, `save`, `exit`, `frame`, `blob` | [Host](/notes/tern/reference/api-host/#block-cx) |
| Window cx | 命令、绑定、覆盖、路由、Files 面板按钮、window 事件、window 定时器、进程和 fetch 回调 | `session`, `layout`, `run`, `open`, `new_block`, `command`, `toast`, `copy` | [Window](/notes/tern/reference/api-window/#window-cx) |

Chrome 格式化器不接收 `cx`。host 的定时器、进程和 fetch 回调也不接收。

## 记法

- 签名采用 `tern.d.luau` 所声明的 Luau 类型语法。`T?` 表示可选值（`T` 或 `nil`）；写成 `name: T?` 的字段可以缺席。
- 写作 `cx:name(...)` 的方法用 `:` 调用。
- **抛出（Raises）** 表示该调用抛出一条带引号文本的 Lua 错误；除非调用方用 `pcall` 捕获，否则调用它的处理器失败。
- 一个失败的处理器，或超出预算的处理器，会以 toast "Plugin *name*: *hook* failed" 报告并写入日志；每页给出的钩子名就是出现在那里的名字。参见 [Errors](/notes/tern/reference/errors/#handler-failures)。
- 字节偏移、行和列从 1 开始计数。时间单位是毫秒。
- 面板（pane）和标签页（tab）id 是 Lua 数字。原样传回即可；远程 id 如何打包参见 [Window API](/notes/tern/reference/api-window/#pane-and-tab-ids)。

## 声明与运行时的差异之处

运行时是权威。凡 `tern.d.luau` 声明得更窄或不同的地方，各成员页会在其说明中注明：

- `LinkRequest.pane` 对没有面板的链接（系统交给 Tern 的 URL）是 `nil`；声明却写的是 `number`。
- `cx.layout:move` 和 `cx.layout:resize` 返回一个布尔值（是否真的移动了什么）；声明不返回任何值。
- `LensDef.finish` 总会收到一个数字；声明允许 `nil`。
- block 的 `cx:exit` 接受一个可选的退出码（默认 `0`）。
- `tern.ui.badge` 接受缺失的 `tone`。
- host 的 `cx:toast` 接受任何级别的字符串；参见 [Effect cx](/notes/tern/reference/api-host/#effect-cx)。
- window 上下文还会投递一个 `title` 事件，声明中 `tern.on` 的事件列表省略了它。
- `tern.css` 安装名为 `plugin:local:<plugin>:<name>` 的样式表。

## 各页面

- [共享 API](/notes/tern/reference/api-shared/)：身份信息、日志、JSON、时间、定时器、键值存储、文件、进程、HTTP 请求。
- [Host API](/notes/tern/reference/api-host/)：block、lens、host 事件、面板及其 `cx` 类型。
- [Window API](/notes/tern/reference/api-window/)：命令、绑定、覆盖、路由、chrome、CSS、window 事件，以及带有 `cx.session` 和 `cx.layout` 的 window `cx`。
- [UI 构建器](/notes/tern/reference/ui/)：每一个 `tern.ui` 构建器和 `tern.parse` 辅助函数。
- [Events](/notes/tern/reference/events/)：每一个 `tern.on` 事件及其负载。
