---
title: "Carly"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/carly"
published: true
---

Carly 命令将助手置于对话、工具、语音和定时任务等状态，用于脚本和截图，或运行她真正
的 Tern 工具。用模拟回合演练她的界面而无需 omp；用工具调用在不借助 agent 的情况下
检查或修改窗口。这一命令族仅限桌面；无头窗口从不启动 omp。

## 打开与附件

| 命令 | 作用 |
| --- | --- |
| `carly open` | 通过她正常的打开行为打开 Carly。 |
| `carly close` | 关闭 Carly。 |
| `carly new` | 开始一个新对话，重置其 Lua 环境和画布处理器。 |
| `carly paste text "<text>"` | 将剪贴板文本粘贴到她的输入框。 |
| `carly paste image <width> <height>` | 粘贴一张给定像素尺寸的纯灰色位图。 |
| `carly paste file "<path>"` | 从给定的剪贴板路径粘贴一个文件附件。 |

当她的输入尚未接受粘贴时，粘贴命令会先打开 Carly。图像尺寸是无符号 32 位整数；
文本和文件路径必须非空。文件形式提供的是剪贴板路径，而不是打开文件块。重置对话
不会移除持久化的画布。

用 `state.carly.open`、`peek`、`target`、`field` 和 `attachments` 检查最终的呈现与
输入。

## 对话与步骤

| 命令 | 作用 |
| --- | --- |
| `carly ask "<text>"` | 提交一个问题并将其回合标记为已开始。 |
| `carly queue "<text>"` | 提交一个问题但不模拟其开始。 |
| `carly stream "<markdown>"` | 为进行中的回合提供到目前为止的回答。 |
| `carly reply "<markdown>"` | 以最终答案开始并结束一个用户回合。 |
| `carly fail "<message>"` | 以错误结束用户回合，包括正在等待的问题。 |
| `carly step run\|ok\|bad ["<label>"]` | 记录一个正在运行、已完成或失败的工具步骤。 |
| `carly command run\|ok\|bad ["<command line>"]` | 记录相同的步骤状态，以 shell 命令的形式显示。 |
| `carly history "<file>"` | 提供 omp 在此窗口之前保留的内容：一个 omp 消息的 JSON 数组，如同其 RPC `get_messages` 的应答。 |

这些命令提供的是对话事件；`command` 并不执行其命令行。重复某个步骤标签会更新该
步骤。`ask`、`queue`、`stream`、`reply` 和 `fail` 的文本必须包含非空白字符；步骤
标签可以为空。在真实窗口中，提交问题还可能传达到正在运行的 agent；模拟不会等待
agent 的回答。

`state.carly.phase` 描述当前活动。`turns` 保存整个对话，最旧的在前，每个回合包含
`kind`（`asked`、`spoken`、`task`、`alert` 或 `flush`）、`past`（它来自
`history`）、`started`、`task`、`asked`、`steps`、`unfolded`、`answer`、`error` 和
`done`。步骤状态值为 `running`、`done` 和 `failed`。`state.carly.past` 是
`unasked`、`loading`、`loaded` 或 `{ "failed": … }`：Carly 块（palette 的 New
Carly 块）是否已取得此窗口之前的对话。无头窗口从不向 omp 索取它：Carly 块显示时
即标记为已加载，而 `history` 可提供一份。

```text
ready
carly open
carly ask "what sessions did I close today?"
carly step ok "Find session actions"
carly command run "ls -la ~/Library/Application Support/Tern"
shot carly-working
carly command ok "ls -la ~/Library/Application Support/Tern"
carly reply "You closed **3 sessions** today."
shot carly-answer
```

这对应 `carly-steps` golden 中的对话与步骤推进。`carly-block` golden 展示了
Carly 块中的一段对话，其较早的部分来自
`carly history "goldens/fixtures/carly-history.json"`。

## 真实工具与断言

| 命令 | 作用 |
| --- | --- |
| `carly tool <name> [<json>]` | 运行一个真实的 Tern 工具并保存其回答。 |
| `carly lua "<code>"` | 运行 `lua` 工具，并在一个对话回合中显示其字面输出。 |
| `carly context` | 保存现在提问会携带的上下文。 |
| `carly last ["<contains>"]` | 显示上一个工具回答或排队的画布请求，可选断言某个子串。 |
| `carly ok` | 断言上一个工具回答存在且不是错误。 |

工具参数默认为 `{}`。无效的 JSON 会使命令失败。未知工具名和工具执行错误产生的是
错误回答而非脚本失败：用 `carly ok` 将它们变为断言。Lua 代码必须非空；其环境会
一直保留到 `carly new`。

可用的工具名称如下：

| 工具 | 作用 |
| --- | --- |
| `inspect` | 读取结构化的窗口、会话、主机、标签页、窗格、agent、设置、进程或块数据，不移动焦点。 |
| `configure` | 通过正常的保存路径应用一个已验证的设置补丁。 |
| `actions` | 发现内置与插件动作，或按 id 或精确标签运行一个动作。 |
| `processes` | 列出本机采样的进程，或向一个正 PID 发送信号。 |
| `session` | 列出、切换、创建、重命名或关闭会话。 |
| `arrange` | 重命名、重新着色、重新排序和重新分组标签页与块。 |
| `read_block` | 读取一个块的可见内容，包括未保存的文件文本和原生块数据。 |
| `send_input` | 向终端发送按键、文本，可选附加 Enter，并可选等待输出。 |
| `run_command` | 通过其正常处理器按 id 运行一个 Tern 命令。 |
| `canvas_read` | 列出画布块的形状（id、页面框、文本、样式）、其视图、选中与步骤计数。 |
| `canvas_shot` | 将一块画布区域（默认：块当前显示的内容）渲染为模型可见的 PNG。 |
| `canvas_edit` | 按 id 添加、移动、缩放、旋转、重新设置样式、更换类型、分组、排列或删除形状，合并为一个撤销步骤；任何一次编辑失败则全部不生效。 |
| `canvas_history` | 列出、撤销或重做画布块的步骤。 |
| `lua` | 针对 Carly 的 Tern API 和已注册的插件导出运行 Lua。 |

这些是真实操作，不是模拟的工具步骤。关闭会话会终止其程序；设置可能在普通窗口中
持久化。进程工具针对本机，而非远程主机；Windows 仅支持 terminate 和 kill 信号。

挂起的工具在脚本继续之前先稳定下来，使用真实的流逝时间。进程检查最多等待 10 秒
以获得首次采样。`send_input` 的 `wait_ms` 默认为零，上限 120000；一旦 shell 完成
信号到达，提交的命令可能提前结束，但至少等待 250 ms。到达截止时间时，它返回终端
的最后几行，可能报告命令仍在运行，而不是把截止时间当作错误。目标已关闭则返回错误
回答。脚本 harness 通用的 20 秒稳定超时同样适用于挂起的命令。

`state.carly.last_tool` 保存 `{ "text": …, "error": … }`。`context` 使用 Carly 的
目标块，退而使用焦点块。`last` 在没有回答存在或其文本不包含请求的子串时失败；它
可以显示一个错误回答。`ok` 在回答缺失或为错误时失败。

```text
ready
carly open
carly lua "scratch = 41; print('hello', 'Lua'); return {answer = scratch + 1, ok = true}"
carly ok
carly lua "scratch += 1; return scratch"
carly last "42"
shot carly-lua-persistence
carly new
carly lua "return scratch == nil"
carly ok
```

这使用 `carly-lua` 所演练的持久 Lua 状态与重置。她的 Lua API 见
[扩展 Carly](/notes/tern/guides/carly/)。

## 语音

| 命令 | 作用 |
| --- | --- |
| `carly voice connecting\|listening\|speaking\|working\|muted\|error\|off [<level>]` | 设置语音呈现与电平表读数；`off` 清除语音状态。 |
| `carly heard "<text>"` | 提供最终识别出的语音转录。 |
| `carly said "<text>"` | 提供最终的语音回答文本。 |

这些命令模拟语音事件，而不连接麦克风或语音服务。电平默认 `0.0`，包括其参数不是
数字的情况。可视化电平表将其限制在 `1.0`；`state.carly.voice.level` 保留提供的
值。`state.carly.voice` 在 off 时为 null，否则包含 `phase` 和 `level`；语音对话
事件同样影响 `turns`。`heard` 和 `said` 要求文本非空白。

## 定时任务

| 命令 | 作用 |
| --- | --- |
| `carly task add <json>` | 按调度 API 的 JSON 规范验证并添加一个任务，归属于用户。 |
| `carly task fire <id>` | 立即触发一个任务的检查或模型回合。 |
| `carly task run <id> ["<text>"]` | 模拟该任务回合的成功完成，必要时先将其启动。 |
| `carly task fail <id> ["<message>"]` | 模拟一个失败的任务回合，必要时先将其启动。 |
| `carly task event command_finished <pane> <status> ["<line>"]` | 向定时任务检查投递一个模拟的 shell 完成事件。 |

任务 id 是无符号 32 位整数；`0` 是内置的心跳。窗格 id 是无符号 64 位整数，退出
状态是有符号 32 位整数。完成文本、错误消息和命令行可以为空。模拟的完成事件具有
固定的 1200 ms 时长；它不运行 shell 命令。

`add` 规范要求一个字符串 `title`，以及 `when` 或 `on` 二者之一，不能同时提供。
它接受 `id`、`check`、`prompt`、`pane`、`once`、`paused` 和事件的 `expires`。
对于一次性触发和事件触发，`once` 默认为 true，否则为 false；`paused` 默认为
false。事件过期默认为 `12h`，且必须落在接下来的七天之内。任务 id `0` 不能这样
添加或替换。无效的规范和检查会使命令失败；检查在任务存储之前会被编译并试运行。
新 id 在 `state.carly.last_tool.text` 中返回。

`fire` 在 Carly 忙碌时保留重试行为；它不等待模型回答。`run` 和 `fail` 将其完成
路由到指定的任务，而不是排队的用户问题。`HEARTBEAT_OK` 是一个静默的完成。成功的
一次性任务结束其调度；失败则记录一次失败结果。普通窗口会持久化调度；无头的临时
会话不会。结果见 `state.carly.tasks`、`peek` 和带任务标记的 `turns`；调度规范见
[扩展 Carly](/notes/tern/guides/carly/)。

## 另请参阅

- [Scripts](/notes/tern/scripts/)：运行、语法与稳定规则。
- [扩展 Carly](/notes/tern/guides/carly/)：工具、Lua 与定时检查。
- [Sessions and Blocks](/notes/tern/scripts/sessions/)：Carly 所使用的块。
- [Harness Commands](/notes/tern/scripts/harness/)：输入与截图。
