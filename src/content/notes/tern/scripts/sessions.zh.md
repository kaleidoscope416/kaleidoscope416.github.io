---
title: "会话与块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/sessions"
published: true
---

这些命令把标签页归入具名会话、在会话间切换、保护工作不被关闭，并选择新终端块运行什么。可以用它们搭建工作区，或在脚本中给 agent 块一个可预测的命令。

## 会话

| 命令 | 作用 |
| --- | --- |
| `session new [<name>]` | 创建一个会话，切换过去并打开它的第一个标签页。 |
| `session switch <name>` | 切换到第一个匹配该名称的会话，忽略 ASCII 字母大小写。 |
| `session rename <name>` | 重命名当前会话。 |
| `session close` | 请求关闭当前会话及其各标签页中的程序。 |
| `session lock` | 切换当前会话的锁定状态。 |
| `session end-on-success` | 让聚焦的块在其程序以状态 0 退出时结束其会话，就像 `tern new … --end-on-success` 启动的那样。 |
| `sessions [<query>]` | 打开命令面板的 Sessions 范围并填入查询。 |

包含空格的名称和查询要加引号。省略或空白的新会话名会得到一个由两个词组成的唯一随机名称。新会话初始为未锁定；其第一个标签页使用新标签页目录和 `new-blocks` 设置。显式名称不必唯一。切换到未知名称会以 `no session named …` 失败；切换和重命名都要求非空名称。未知的 `session` 子命令会失败。`session close`、`session lock` 和 `session end-on-success` 不接受实参，不过解析器会忽略它们之后的尾部单词。当前会话没有标签页时，`session end-on-success` 以 `no focused block` 失败。被如此标记的块，其程序以其他任何状态退出时都会保持打开并显示状态，与其他块一样；在锁定的会话中，成功只会关闭块本身。

关闭当前会话会回到窗口在它之前显示的那个会话；当那些都不剩时，选择下一个会话，如果没有下一个会话则选择上一个。关闭唯一的会话会让它保留在场但没有标签页。锁定会拒绝关闭该会话、其标签页及其块，显示 toast 而不是让脚本失败。再次切换锁定即可解锁。确认框和未保存数据的询问可以让会话保持打开；命令成功应答并不代表它已被关闭。

`session close` 和 `sessions` 等待 450 毫秒再稳定，不等待对询问的回答或面板选择。其余命令以真实时间等待可见的程序面板到达提示符或已结束，然后等待 450 毫秒再稳定。常规 20 秒超时仍然适用；一个忙碌的会话可能让切换到它的操作超时。

在 `tern ctl state` 中，`sessions` 列出每个会话的 `name`、标签页数和 `current` 标志。`tabs`、`panes` 和 `focused` 显示最终形成的工作区。锁定不会在状态中暴露。`palette` 保存切换器的查询，`palette_scope` 标识其范围。

## 关闭策略

| 命令 | 作用 |
| --- | --- |
| `confirm-close never\|running\|always` | 设置关闭块、标签页、会话或窗口时何时请求确认。 |

默认为 `running`：当即将结束的不是空闲 shell 而是其他程序时询问，包括运行中的命令、编辑器或回合进行中的 agent。空闲 shell 和回合之间的 agent 关闭时不询问。`always` 每次都询问；`never` 跳过这个确认。无效或缺失的取值会失败。

这不会绕过锁定，也不会绕过关于未保存数据库或 notebook 数据的询问。在无头运行中，用 harness 的 dialog 命令回答询问。该策略也适用于退出程序。它不会在 `tern ctl state` 中暴露；回答询问后观察受影响的 `sessions` 和 `tabs`。设置它会采用与上文相同的提示等待和 450 毫秒稳定。

## Shell 与 agent 块

| 命令 | 作用 |
| --- | --- |
| `block shell\|agent` | 打开显式指定的那种块并聚焦它。 |
| `agent-command <command>` | 设置未来 agent 块通过登录 shell 运行的命令。`{fixtures}` 是文件 fixture 目录，与 `run` 写入的一致。 |
| `new-blocks shell\|agent\|ask` | 选择新标签页和新分屏打开什么；`ask` 打开块选择器。 |

Shell 块在聚焦面板旁边打开，使用它的目录；没有打开的标签页时，它获得自己的标签页。Agent 块遵循 agent 摆放偏好：默认是在标签页有空间处的新面板（自动摆放，与其他块一样），可选为新标签页，或替换该标签页中唯一的空闲 shell。显式的 `block` 命令忽略 `new-blocks`。

使用 `ask` 时，新标签页或新分屏会在新块将要启动的目录和主机上打开一个块选择器：一个针对块类型（终端、agent、新建标签页按钮中的块、Carly、当前主机的插件块）的过滤器。`type` 进行过滤，`key Enter` 打开选中的块，`key 1`…`key 9` 打开对应编号的块，`key Escape` 清空过滤器，然后关闭选择器。被选中的块取代选择器的位置。状态把聚焦选择器的 `label` 显示为 `New block`；读取该块报告种类为 `chooser` 及其 `choices`。

新标签页和新分屏默认为 `shell`。默认 agent 命令是 `omp`；为了截图的确定性，请设置一个确定的命令，而不是依赖已安装的 agent。更改 `agent-command` 不会重启已有的块。它要求非空文本。`block` 只接受 `shell` 或 `agent`，`new-blocks` 只接受 `shell`、`agent` 或 `ask`；缺失、多余或无效的单词都会失败。

这些命令以真实时间等待可见的程序面板到达提示符或已结束，然后等待 450 毫秒再稳定，适用常规 20 秒超时。因此，让程序保持忙碌的命令可能超时。这一族命令没有哪个被限制为仅桌面或仅无头使用。

状态在 `tabs[].panes`、`panes` 和 `focused` 中显示新块（包括其 `label`、`running`、`prompt` 和 `error`）。配置的 agent 命令和新块种类都不会直接暴露在 `tern ctl state` 中。

## 示例

创建会话并过滤切换器，如 sessions golden：

```text
ready
session rename "tern"
tab new
session new "website"
tab new
tab new
session new
run "printf 'deploying…\\n'"
session switch "website"
shot sessions-tabs
sessions "web"
shot sessions-filter
```

用 blocks golden 所用的确定性命令打开 shell 和 agent 块：

```text
ready
agent-command "printf '\\033[1m✻ Agent\\033[0m ready in %s\\n\\n> ' \"$PWD\"; sleep 600"
block shell
block agent
ready
shot blocks
```

## 另请参阅

- [终端与面板](/notes/tern/scripts/terminal/)：标签页、分屏与提示符等待。
- [标签页与导航](/notes/tern/scripts/navigation/)：显示与导航会话标签页。
- [Harness 命令](/notes/tern/scripts/harness/)：回答对话框与截取屏幕。
- [脚本](/notes/tern/scripts/)：语法、时序与控制端点。
- [调试](/notes/tern/guides/debugging/)：从脚本驱动窗口。
