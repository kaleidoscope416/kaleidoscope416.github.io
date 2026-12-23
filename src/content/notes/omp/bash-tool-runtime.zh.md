---
title: "Bash 工具运行时"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/bash-tool-runtime'
published: true
---

本文档描述 agent 工具调用所使用的 **`bash` 工具** 运行时路径，涵盖从命令规范化到执行、截断/工件（artifact）处理以及渲染的全过程。

文中还会指出在交互式 TUI、打印模式、RPC 模式以及用户发起的 bang（`!`）shell 执行中，行为在哪些地方存在差异。

## 范围与运行时界面

coding-agent 中存在两个不同的 bash 执行界面：

1. **工具调用界面**（`toolName: "bash"`）：当模型调用 bash 工具时使用。
   - 入口：`BashTool.execute()`。
   - 参数包括 `command`、可选的 `timeout`、`pty` 和 `notify`。启用 `launch.enabled` 时，`name` 和 `ready` 用于选择受监管的服务执行方式。没有面向模型的 `env` 参数。
2. **用户 bang 命令界面**（来自交互式输入的 `!cmd` 或 RPC `bash` 命令）：会话级辅助路径。
   - 入口：`AgentSession.executeBash()`。

两者最终都使用 `src/exec/bash-executor.ts` 中的 `executeBash()` 进行非 PTY 执行，但只有工具调用路径会执行规范化/拦截、可选的受管后台作业处理以及工具渲染器逻辑。

在设置中将 `bash.enabled: false` 设为 false，可将面向模型的 `bash` 工具从活动工具注册表中移除。这不会禁用用户发起的 bang 命令或 RPC `bash` 请求。

## 端到端工具调用流水线

## 1) 输入处理与模式选择

`BashTool.execute()` 当前按如下方式处理输入：

- 去除服务名首尾空白，并规范化空就绪字段，
- 将开头的单行 `cd <path> && ...` 提取为工作目录，除非该路径需要 shell 展开，
- 非空的 `notify` 会在后台化后订阅匹配行；它不会改变执行模式，
- 在执行任何操作之前，拒绝无法编译的 `notify` 正则，或拒绝无法接收其通知的会话，
- 将带有服务名的 `notify` 传递给启动代理，由后者报告该服务的匹配输出，
- 有限命令的 `timeout` 默认值为 300 秒；`0` 显式禁用命令截止时间，
- 具名服务没有命令超时；就绪判定使用 `ready.timeout`，
- 没有非空 `name` 时忽略 `ready`，并添加一条提示。

不存在结构化的 `head` 或 `tail` 参数。命令文本从不会为内部 URL 改写。内嵌 shell 及其进程内 coreutils 会在每次操作时通过注入的异步文件系统（`InternalUrlFilesystem`）解析 `scheme://` 路径，因此由变量、重定向、globs 构造的 URL 以及 `cd` 进入 URL 都能工作。文件支持的 scheme 作用于其底层文件，从这些路径到主机路径的 `ln -s` 会存储底层文件的路径；渲染出的资源是只读的。外部程序看不到该文件系统，因此程序路径、每个参数（`skill://example-skill/tool.py`、`--index=skill://example-skill/data`）以及它启动时所在的工作目录都会被转换为它们所别名的文件。转换仅涵盖完整参数和 `--option=URL` 值；裸 scheme 根（`local://`）、根后跟单词（`skill:// external command`）以及嵌入其他文本中的 URL 保持原样，文件系统不路由的 scheme（`https://`、`s3://`）以及指向不别名任何文件的 scheme 的参数（`omp://`、`history://`）也保持原样。provider 拒绝的 URL（未知 skill、逃离其根目录的路径）会使命令失败并带有 provider 的错误。外部程序不能在不别名任何文件的 scheme 中启动，也不能在只读 scheme（`skill://`）中启动，因为子进程可能写入其工作目录下的任意位置；只读限制除此之外仅对 builtins 强制执行，因此被传入转换后只读路径的外部程序仍然能够写入它。`xargs`、`find -exec`/`-execdir` 和 `ifne` 通过 shell 自身的派发在子 shell 中运行其命令，因此 `… | xargs cat` 会到达进程内 `cat` 及其 URL 参数。有限命令路由还会加载配置的 direnv/devenv 变更。执行器的 SDK 调用方可以提供 `env` 覆盖；bash 工具本身使用 shell 赋值来设置逐命令变量。

### 审批策略

bash 工具拥有 `exec` 审批层级。`bash.patterns` 规则可以显式设置为 `allow`、`deny` 或 `prompt`。默认情况下，allow 规则必须匹配整个命令，且不能批准 shell 控制语法。可选的 `bash.allowCompoundCommands: true` 额外仅识别由未加引号的 `&&` 分隔的两个或更多字面命令组成的扁平链。它会针对每个原始 raw 段独立地按顺序解析规则，哪个规则最先匹配该段就获胜。

对于 `allow` 规则，仅当 `NAME` 与 `bash.allowedEnvVars` 或规则 `env` 列表中的某一项完全匹配时，才会剥离开头的 `NAME=value` 赋值；`deny` 和 `prompt` 规则会检查带和不带开头赋值的 tokenized 段。

限制会沿着链保守地组合（对于非符合条件的复合命令，还会跨其 tokenized 段组合）：任何显式的段级或整链 `deny` 获胜，否则任何显式的 `prompt` 获胜。如果匹配整链但未匹配任何单独段的 `deny` 或 `prompt` 模式，仍保持为整链限制，而后续宽泛的限制不会覆盖较早的段匹配。来自 `Settings.grantAuthority()` 的操作符 `deny` 规则也优先于项目层的 `bash.patterns`。这些限制在现有的 raw 与规范（canonical）危险命令检查之前解析。

整链限制以 deny 优先的方式扫描，即使较早出现匹配的 prompt 也是如此。集中式正向 shell 分类器仅对已知的 POSIX 引号 shell（`sh`、`bash`、`dash`、`ash`、`ksh` 和 `zsh`，包括 `.exe` 名称）允许复合识别。Cmd、PowerShell、fish 和未知 shell 保留旧有的审批行为；仅仅接受 `-c` 用于执行，并不能确立兼容的引号处理。

在这些检查之后，只有当每个段都显式解析为 `allow` 时，链才会收到显式的 `write` 层级 allow。如果有任何段未匹配，bash 保留其独立的 `exec` 层级且无显式策略，因此通用审批解析器会应用 `tools.approval.bash` 然后应用活动模式。因此未匹配的段继承现有策略，而不是总是提示。

字面加引号的参数会被接受，但展开、赋值、其他控制操作符、重定向、globbing、换行、格式错误的语法以及会改变 shell 状态的 builtins（`cd`、`source`、`eval` 及类似物）不符合条件。这些输入保留旧有的审批行为。关键破坏性检查和远程获取并执行检查仍然检查整个 raw 与规范输入及其各段，因此被允许的前缀无法掩盖后续的关键段。审批不会改写执行：shell 接收原始命令，保留原生 `&&` 短路行为。

模式审批不是隔离。一旦获批，进程仍保留 shell 的周围文件系统、网络和子进程访问能力。拦截与审批也是彼此独立的机制：拦截将误用引导到专用工具；审批决定执行是否可以进行。

这些规则仅适用于 **`bash` 工具**。它们不约束通过其他工具启动的 shell——尤其是 `eval`，它可以通过子进程（`subprocess.run(["bash", "-c", ...])`、`Bun.$` 等）生成 shell。因此当同一命令通过 `eval` 发出时，`bash.patterns` 的 `deny` 规则不起作用。要跨两个界面加固以防破坏性命令，请将 `bash.patterns` 与 `tools.approval.eval` 策略（`prompt` 或 `deny`）配合使用；参见 [工具审批模式](/notes/omp/approval-mode/)。

## 2) 可选拦截（被阻止命令路径）

如果 `bashInterceptor.enabled` 为 true（默认 `false`），`BashTool` 会加载 `bashInterceptor.patterns` 并对命令运行 `checkBashInterception()`——当原始形式与 cwd 规范化形式（在提取开头 `cd … &&` 之后）不同时，会同时检查两者。规则语法不变：每条规则先检查完整输入，再检查由未加引号/未转义的 `&&`、`||`、`;`、`|`、`|&`、`&` 或换行分隔的 raw 扁平命令片段，然后检查移除开头 `NAME=value` 赋值后的这些片段。通过 `|` 或 `|&` 接收管道 stdin 的片段会被排除在片段候选之外，包括跨越空行/注释继续行的情况，因为消耗 stdin 的阶段无法被基于路径的专用工具替换。

拦截行为：

- 命令**仅**在以下情况被阻止：
   - 正则规则匹配，且
   - 建议的工具存在于 `ctx.toolNames` 中。
- 无效的正则规则会被静默跳过。
- 阻止时，`BashTool` 抛出 `ToolError`，消息为：
   - `Blocked: ...`
   - 包含原始命令。
- heredoc、参数展开、命令替换、反引号、分组以及格式错误的引号不会产生额外片段；它们只保留完整输入检查。拦截是向专用工具的最佳努力路由，而不是 shell 安全策略。

默认规则模式（在代码中定义）针对常见的误用：

- 文件读取器（`cat`、`head`、`tail`、...）
- 搜索工具（`grep`、`rg`、...）
- 文件查找器（`find`、`fd`、...）
- 原地编辑器（`sed -i`、`perl -i`、`awk -i inplace`）
- shell 重定向写入（`echo ... > file`、heredoc 重定向）
- 常见服务/监视器/调试器（建议带 `name` 的 `bash`；仅 shell 后台语法本身不是重定向的理由）

具名服务调用会省略建议工具为 `bash` 的规则，因此服务命令不会拦截自身。

### 注意事项

`InterceptionResult` 包含 `suggestedTool`，但 `BashTool` 目前只呈现消息文本（`details` 中没有结构化的建议工具字段）。

## 3) CWD 验证与超时解析

提升到主机上的 `cd` 目标会相对于会话 cwd 解析，并通过文件系统 `stat` 验证。被识别的内部 URL 目标通过 `InternalUrlFilesystem` 规范化并验证；内嵌 shell 进入该目录，而服务或 pty 命令的 shell 进程从会话 cwd 启动，并从那里进入它。客户端终端路由对虚拟 cwd 会被跳过。

- 路径缺失 -> `ToolError("Working directory does not exist: ...")`
- 非目录 -> `ToolError("Working directory is not a directory: ...")`

默认超时为 300 秒。`timeout: 0` 禁用截止时间，除非设置了正的 `tools.maxTimeout`，后者随后成为截止时间。其他值会被限制在 `[1, 3600]` 秒内，并受正的 `tools.maxTimeout` 上限约束；当二者不同时，会记录一条 clamp 提示以及请求值和解析值。

## 4) 工件分配

本地有限命令执行会（尽力）分配工件路径/id 用于截断输出存储；受管作业会在作业内部进行分配。服务日志使用代理，客户端终端输出则使用最终的内联上限恢复路径。

- 工件分配失败不是致命的（执行继续，但没有工件溢出文件），
- 工件 id/路径会被传入执行路径，用于截断时持久化完整输出。

## 5) PTY 与非 PTY 执行选择

PTY 资格由 `canUseInteractiveBashPty(pty, ctx)`（`src/tools/bash-pty-selection.ts`）决定；本地 PTY overlay 仅在以下全部为真时运行：

- 工具输入 `pty === true`
- `PI_NO_PTY !== "1"`
- 工具上下文具有 UI（`ctx.hasUI === true` 且 `ctx.ui` 已设置）

如果请求了 `pty` 但不可用，调用会回退到非 PTY，并附加一条 `pty requested but unavailable …` 提示。

pty 命令作为 shell 进程运行（`src/exec/shell-process.ts`）：带有工具 profile 的内嵌引擎在其自己的进程中，作为 overlay 伪终端的前导进程，因此其程序拥有该终端（`/dev/tty`、终端信号、resize）。它从会话 shell 的导出、函数和别名启动，其 `local://`（包括 spills）、`skill://` 和 `attachment://` 路径解析到会话的主机文件；其他 scheme 在那里缺失。

提供终端能力与 `createTerminal` 的客户端可以远程运行非 PTY 工具调用。调用会流式传输终端更新、在超时时终止，并使用客户端的退出状态。否则非 PTY 命令运行在内嵌引擎上。客户端终端和 PTY 不会发布 shell 子进程 ID。

打印模式和非 UI 的 RPC/工具上下文无法使用本地交互式 overlay。具名服务拥有自己的代理管理的 PTY，不需要 TUI。

## 受管服务执行

非空的 `name` 会在命令超时、终端或输出接收器选择之前路由到 `startService()`。

- 名称长度为 1–48 个字符：一个初始字母或数字，后跟字母、数字、点、下划线或连字符。名称以项目代理为作用域；启动一个已有的活动名称会替换该进程。
- 服务也作为 shell 进程运行（带有工具 profile 的内嵌引擎，由代理启动），使用配置的 shell 前缀，从会话 shell 的导出、函数和别名以及 `PI_SESSION_ID`/`PI_SESSION_FILE`/`PI_TOOL_CALL_ID` 启动。它们的 `local://`（包括 spills）、`skill://` 和 `attachment://` 路径解析到所属会话的主机文件；其他 scheme 在那里缺失。
- `pty` 默认为 `true`；不施加命令截止时间。
- `ready` 必须包含日志正则或 TCP 端口（1–65535）。当两者都存在时，必须两者都通过。TCP 主机默认为 `127.0.0.1`；就绪超时默认为 30 秒，并被限制在 0.05–3600 秒。
- 没有就绪条件时，启动返回正在运行的服务。有就绪条件时，启动等待就绪、退出或就绪截止时间。就绪超时会报告但不停止进程。排队的 steering 消息会提前结束就绪等待：调用返回 `starting`，服务继续启动。
- 新服务使用会话生命周期（当 `launch.persist` 开启时持久，打印、RPC 和 ACP 模式总是开启），不自动重启，也不 detached。完成通知与其所属会话关联。
- `read proc://<name>` 检查状态和日志；`write proc://<name>` 发送输入（空内容发送 Enter），`write proc://<name>/kill` 停止它，`/mode` 接受 `persist`、`session` 或 `detached`。

结果携带 `details.service`（`name`、`state`、`ready`、`timedOut`、可选的 `pid`），而不是有限命令的超时/异步元数据。

### `o2ctl` shell 命令

内嵌的 `o2ctl` shell 命令仅服务于已启用的命名空间：`services` 仅在可启动服务的交互式主机上；当会话具有 MCP 管理器时启用 `mcp`。未知命名空间会打印列出已启用命名空间的使用说明，并以 2 退出。该命令仅存在于内嵌 shell 中，不存在于 PTY 命令或服务自身的 shell 中。

#### `o2ctl services`

交互式 `services` 命名空间访问与 `name` 相同的项目作用域注册表。当对已发布的 shell 子进程成功执行收养时，`services add` 会命名这一转移并退役该 bash ID。服务现在拥有取消权；收养本身不是成功的命令退出。如果 daemon 拒绝收养，bash ID 及其截止时间仍然有效。

- `o2ctl services add <name> <pid|%job>` 将一个有意后台化的进程（`cmd &`、`nohup cmd &`）收养为服务 `<name>` 而不重启它（`adoptService()`；daemon 的 `open` 带 `adopt: <pid>`）。`%job` 指定调用 shell 的一个运行某程序的作业（shell 随请求传递该程序的 pid，就像 `jobs -x` 会替换的那样）。服务由会话拥有，并像启动的服务一样持有（会话生命周期，或在 `launch.persist` 下持久）；它永不重启。daemon 像 detached 服务一样按 pid 监视它，当它的 stdout（否则 stderr）是常规文件（`nohup.out`、`> log`）时，该文件会作为服务的输出日志链接进来，因此 `read proc://<name>` 和服务输出视图会显示它。失败条件为…
- `o2ctl services list`（或 `ls`）列出项目的服务；`status <name>` 显示一个服务的当前状态。
- `o2ctl services logs <name> [--lines N]` 将文本尾部写到 stdout，如同服务的终端显示它一样：服务原地重绘的行（进度条、spinner）只出现一次，处于其最后状态，且不含转义序列。它默认 100 行，接受 1–1000，并可在管道中使用。使用 `read proc://<name>` 同时获取状态和日志。
- `o2ctl services restart <name>` 从已保存的启动命令重启服务。被收养的服务没有已保存的命令，无法重启。
- `o2ctl services stop <name>` 停止服务及其进程树。对于被收养的服务，daemon 向该树发送信号，而不是假设该进程领导一个进程组。
- `o2ctl services detach <name>` 从注册表中移除被收养的服务而不向其进程发送信号。它不改变原始 shell 的生命周期规则，也不是 `detached` 持有模式。

#### `o2ctl mcp`

`mcp` 命名空间（`src/o2ctl/mcp.ts`）仅在本进程中将 MCP 服务器挂载到会话的共享 MCP 管理器上；不会向任何 `mcp.json` 写入内容。参见 [在运行时挂载服务器](/notes/omp/mcp-runtime-lifecycle/#mounting-servers-at-runtime)。

- `o2ctl mcp mount <name> [opts] -- <command> [args...]` 挂载一个 stdio 服务器；`--cwd <dir>`（相对于 shell 的工作目录，默认为该目录）和可重复的 `--env KEY=VALUE` 应用于它。
- `o2ctl mcp mount <name> [opts] --url <url> [--transport http|sse] [--header 'Key: Value']... [--token <t>]` 挂载一个远程服务器（默认 HTTP；当 URL 没有 scheme 时会前置 `https://`）。`--token` 添加 `Authorization: Bearer <t>`；headers 固定于 URL 的 origin。
- `o2ctl mcp mount <name> [opts] -` 从 stdin 挂载 JSON 服务器配置对象（即 `mcpServers` 条目的形状）；相对 `cwd` 相对于 shell 的工作目录解析。
- 无传输方式的 `o2ctl mcp mount <name>` 会在本进程中连接一个已配置但未激活的服务器（`enabled: false`、被 `/mcp disable`、或被 built-in 替换），而不改变配置。
- 挂载选项：`--replace` 替换该名称的现有挂载（绝不替换已配置的服务器），`--timeout <seconds>` 设置请求超时，`--no-instructions` 让服务器的 instructions 不进入系统提示词。
- shell 已经展开了 `$VARS`，因此 env 值和 headers 按字面处理：不执行 `!command`，也不查找 env 名称。
- 挂载会等待连接和 `tools/list`；失败或取消 bash 调用都会不留下任何已挂载项。输出：`mounted <name> (<transport>, <status>): <N> tools`。401/403 失败会建议 `--token`/`--header` 或 `/mcp add`。
- `o2ctl mcp unmount <name>` 断开并遗忘一个已挂载的服务器；已配置的服务器会被拒绝。`o2ctl mcp reconnect <name>` 像 `/mcp reconnect` 一样重启任何服务器。
- `o2ctl mcp list`（或 `ls`）每个服务器打印一行：名称、来源（`config` 或 `mounted`）、传输方式、状态、工具数量和最后的错误。`o2ctl mcp status <name>` 额外显示上游运行时状态、工具名、resource、template 和 prompt 数量，以及服务器是否发送了 instructions。
- 已挂载的工具需要与任何 MCP 工具相同的审批。子代理看到其父管理器的挂载，并可以将自己的挂载挂到同一组中。

## 非交互式执行引擎（`executeBash`）

## Shell 会话复用模型

`executeBash()` 在一个进程全局的 map 中缓存原生 `Shell` 实例，键为：

- shell 路径，
- 配置的命令前缀，
- 快照路径，
- 序列化的 shell env，
- 可选的 agent 会话键，
- minimizer 配置。

会话级 bang 命令执行会传递执行开始时捕获的会话 ID，从而在分支或会话转换时保留结果归属。

工具调用使用发起会话的持久 shell，即使命令超出其前台窗口。变量、函数和 shell 选项会跨调用保留。会话键隔离 shell 状态；没有会话键时，复用回退到 shell 配置/快照/env。
同一会话上的并发命令运行在各自的 shell 上。忙碌会话会在运行中的命令之前为下一个命令提供其状态的 fork。完成时，变量、函数、别名、选项和 trap 的变更会带回；如果两个调用设置了同一个名称，最后完成者获胜。作业留在创建它们的 shell 中。存活的 fork 作业仍可通过其自己的 `proc://` ID 等待和取消。

`exit`、errexit（`set -e`）以及误置的顶层 `return`/`break` 会结束命令，而不是原生会话；`exit` 和 errexit 会用 `[ended by exit/errexit]` 标记工具结果，这说明了调用如何结束，而不声称留下了什么，以便模型区分中止与普通退出状态。超时、取消或运行失败会隔离会话，下一次调用会启动新的会话。

调用保留其开始时的会话 ID，即使会话在其 shell 启动前已经改变。离开会话（新建、fork、切换、分支）会释放其 shell，仍在运行或待处理的来自已离开会话的命令在稳定时（`isSessionCurrent`）放弃其 shell，因此返回会话会启动新的 shell。

一个会话可以拥有多个 shell 缓存条目：需要独立 shell 状态的界面会传递命名空间键，`<label>:<session id>`（`/loop` 条件使用 `loop-condition:<id>`），而 bash 工具使用裸会话 ID。释放会话会丢弃其所有条目，而命令仍在运行时被释放的 shell 会在该命令稳定后保留任何仍活着的后台作业。只有标识符形状的标签后紧跟被释放的会话 ID 才计入命名空间，因此逐作业的 `<session>:async:<jobId>` 键和 cwd 作用域键不受影响。

## 原生 shell 可视化

`omp-shell` 负责 Raw/Pseudo 生成、静态分析、源映射、重放缩减和最后设置者注解。它保留实际解析器的 `List`、`Command` 和 `Word` 节点作为单元编译；算术格式化使用引擎现有的算术解析器。这条路径中没有第二个 TypeScript AST 或 shfmt 转换。

- **增量：** 只有引擎声明的语法才作为 Pseudo 呈现。未编译的源码保持为字面；创建或呈现挂起的 `RunTrace` 不会提前解析。
- **实时：** 执行器在发布每个不可变快照之前将其附加到其实际的原生 `RunTrace` 上。`RunTrace.present(options)` 借用原生语法/历史；UI 不会在每次更新时序列化和重新加载 AST。
- **存储：** `ShellVisualization(snapshotJson)` 恢复一个持久化的 trace 一次。规范语法使用引擎自身 AST 和解析器上下文的带版本、缓存的 base64 归档。不支持的归档版本会显式失败。没有归档的旧 trace 仅用原生解析器恢复其已声明的单元。
- **渲染器：** ANSI 和 Tern 消费相同的语义行。TypeScript 拥有偏好、输入派发和播放时钟，而非 shell 解释。Tern 既不接收语法归档，也不接收执行日志。
- **身份：** 源 token 的 `node` 键和 UTF-16 范围驱动选择/源链接。`executionNode` 标识拥有某 token 结果和完成的实际命令，因此参数共享一个失败标记和 500ms 轨迹。键保留原生单元/源/节点身份；渲染器将其视为不透明。
- **来源：** 值跟随真实设置者和重放光标。未被证明的局部绑定身份保持明确未知；函数入口事件不是动态作用域变量所有者的证明。

引擎内子进程，包括字面 `eval`，使用实际的编译器来源。外部 OS shell 和 SSH 保持为外部/未跟踪：字面主体可以带上该标签显示，但绝不接收虚构的内部结果、变量或输出。可视化不会改变可执行文件解析。

普通 Bash 卡片保持为中性分段命令/输出/页脚框。Raw/Pseudo 和菜单留在其第一个代码行上；重放控件属于 inspector。`original` 行仅为 Pseudo 拆分生成，普通实时输出仍来自现有的输出接收器；显式重放光标使用原生捕获的输出。

## 内置 `jq` 兼容性

除非 `PI_DISABLE_UUTILS_BUILTINS` 为真值，否则非 PTY 原生 shell 会注册一个内置的进程内 `jq` 命令，而不是系统的 `jq`。它的行为像 jq 1.8.2：相同的选项、语法、builtins、输出字节、错误消息和退出状态（`jq --version` 打印 `jq-1.8.2`），并通过 jq 1.8.2 自己的测试套件（`tests/*.test`，也通过 `--run-tests`）。它构建于 [jaq](https://github.com/01mf02/jaq) 的 crates 之上，针对 jq 语义进行了 vendored 和修补（`crates/vendor/jaq-*`）。设置该标志会禁用进程内 uutils 命令集并回退到系统二进制文件；路径（`/usr/bin/jq`）会为单条命令运行系统 `jq`。

与 jq 1.8.2 的已知差异：`--debug-trace` 不打印字节码，无界递归（`def f: 1 + f; f`）以 `filter recursion too deep` 失败而不是耗尽内存，而 jq 从 C 库获取的数学 builtins（`gamma`、`lgamma`、`j0`、…）可能在最后一位数字上与之不同。

## 预热的 Python 解释器

`python`、`python3` 或 `python3.N` 命令不会等待 Python 启动：shell 保留一个它提前启动的解释器，其已加载短脚本会导入的标准模块（`json`、`re`、`subprocess`、`pathlib`、`typing`、…），并将命令交给它。该解释器成为命令的进程，因此每条命令仍然获得自己的进程：导入、补丁、线程和内存永远不会带到下一条命令，shell 会在后台启动下一个解释器。输出、退出状态、traceback、`sys.argv`、`sys.path`、`__main__`、标准流、信号、umask 和描述符都与新启动的解释器一致，`ps`、`pgrep -f` 和 `pkill -f` 也是如此。等待命令的解释器显示为 `omp: i…

等待中的解释器为具有相同解释器二进制、选项和环境的命令提供服务；逐命令变量（`PI_*`、`OMP_*`、`PWD`、`OLDPWD`）可能不同。以下情况改为以普通方式启动 Python：

- 解释器和环境的第一条命令，以及在下个解释器仍在启动时到达的命令；
- 3.10 之前的 CPython 和其他实现（PyPy），以及作为脚本的 `python`（pyenv 和 asdf shim）；
- 交互会话（`-i`、`PYTHONINSPECT`、带终端但没有程序的标准输入）、`-v`、`-x`、`-X importtime`、长选项；
- 包含与预加载模块同名模块（`json.py`）的程序目录，以及自解释器启动以来已更改的导入目录（`pip install`）；
- `ulimit` 限制，以及文件变更跟踪开启时的 Linux；
- 命令环境中的 `PI_DISABLE_WARM_PYTHON=1`。

最多有两个解释器同时等待；一个闲置 10 分钟的解释器会退出。

## Shell 配置、direnv 与快照行为

在每次调用时，执行器都会加载设置中的 shell 配置（`shell`、`env`、可选的 `prefix`）并运行 `applyDirenvPreflight()`。

除非 `bash.direnv` 为 `"off"`，预检会尝试在 `bash.direnvLoadTimeoutMs` 内加载 cwd 的 direnv/devenv 变更，并额外受正命令超时限制。direnv 提供的变量合并在显式调用方 `env` 之下；被 direnv 移除的安全变量会作为 `unset -v ...` 前置。ACP 终端和 PTY 路由会在其后端之前运行相同的预检；非 PTY 执行器在内部运行它。每条 `BashTool` 路由都会将会话身份（`PI_SESSION_ID`，以及 `PI_SESSION_FILE`：绝对路径，未持久化时为空字符串）和调用的 `PI_TOOL_CALL_ID` 作为调用方 `env` 传递，并在调用开始时读取会话 ID；它不是 shell 会话键的一部分，因此从不会启动新的 shell。

预检使用内嵌 direnv builtin，即使 `PI_DISABLE_UUTILS_BUILTINS` 禁用了命令 shell 中的 utilities 也是如此。它读取 `.envrc`（或当 `direnv.toml` 中 `load_dotenv = true` 时的 `.env`），而不在 `PATH` 中查找 `direnv`。该 builtin 遵循 direnv 的 XDG allow 和 deny 文件以及配置的白名单；显式 deny 获胜。与 [upstream direnv](https://github.com/direnv/direnv/blob/master/internal/cmd/rc.go) 一样，`whitelist.prefix` 匹配字符串前缀；以 `/` 结尾可仅信任某目录的内容。在内嵌 shell 或常规 direnv 安装中通过 `direnv allow` 和 `direnv deny` 管理审批。

求值使用与 allow 列表核对的精确根文件字节。在用户 direnv 启动期间替换该文件不会改变运行的内容：当前加载使用已批准的字节，使用原始 `.envrc` 源名称和工作目录，而下一次加载会检查新字节。当 `.env` 是根文件时同样适用。

标准库包括 `PATH_add`、`dotenv`、`watch_file`、`require_allowed`、`source_env` 以及其他 direnv helpers。与 direnv 一样，已批准的 `.envrc` 可以 source 其他脚本并以你的普通权限运行子进程；审批不是沙箱。`use nix`、`use flake` 和 devenv 仍然需要各自的工具，自定义 helpers 可能有自己的依赖。

成功的环境按环境文件缓存。进程环境变更、direnv 配置变更以及被监视文件变更（包括同一秒的编辑以及 allow/deny 文件的移除或创建）会使缓存失效。预检应用差异，而不改变 OMP 自身的进程环境。

如果所选 shell 包含 `bash`，它会尝试 `getOrCreateSnapshot()`：

- 快照从用户 rc 捕获别名/函数/选项，
- 快照创建是尽力而为的，
- 失败时回退到无快照；失败的快照会在 60 s 后重试，或在 rc 文件的 mtime 或大小或 shell 环境变更时更早重试。

如果配置了 `prefix`，它会在任何 direnv unset 前缀之后包裹命令。

随后由 `buildNonInteractiveEnv()`（`src/exec/non-interactive-env.ts`）构建逐命令子进程环境，它将会话非交互硬化默认值**置于**调用方和 direnv 覆盖**之下**：

- 禁用 pager（`PAGER=cat`、`GIT_PAGER=cat`、… 以及 `LESS=FRX`），
- 禁用编辑器提示（`GIT_EDITOR=true`、`GIT_SEQUENCE_EDITOR=true`、`EDITOR=true`、`VISUAL=true`），
- 减少终端/凭据提示（`TERM=dumb`、`GIT_TERMINAL_PROMPT=0`、`GCM_INTERACTIVE=never`、`SSH_ASKPASS` 设为解析后的 `false` 可执行文件或 `"false"`、`NO_COLOR=1`，除非设置了 `PI_BASH_NO_CI`/`CLAUDE_BASH_NO_CI`，否则 `CI=true`），
- `PYTHONUNBUFFERED=2`，以便 Python 输出在写入时到达预览。`2` 将该值标记为属于 agent：shell 仅将它传递给它启动的 Python 启动器（`python`、`python3`、`python3.N`、`pypy3`、`py`、`uv`、`uvx`，或 `#!` 行运行其中之一的脚本），而 omp 的 Python hook（文件变更 hook 的 `sitecustomize`、热解释器）会从该程序的环境中丢弃它，因此它启动的进程不会继承它。命令自身设置的值（`PYTHONUNBUFFERED=1 make`）会到达每个程序；在 `unset PYTHONUNBUFFERED` 后，则都不会到达，
- 用于非交互行为的包管理器/工具自动化标志（npm/pnpm/yarn/pip/cargo/terraform/gh、…），
- locale 固定为 `LANG=C.UTF-8`/`LC_ALL=C.UTF-8`（字节序排序、`C` 数字和消息、UTF-8 文本），覆盖任何继承的 locale，除非调用方或 direnv env 设置了 `LANG` 或 `LC_*` 变量；macOS 不提供 `C.UTF-8`，因此在那里 `LANG` 和每个 `LC_*` 类别都是 `C`，除了 `LC_CTYPE=en_US.UTF-8`，且 `LC_ALL` 为空；用户 `!` 命令保留继承的 locale，UTF-8 默认值仅在 Windows 上且未设置任何 locale 时应用，
- 在 Windows 上，当两者都未被继承或传递时，添加 Python UTF-8 stdio 默认值（`PYTHONIOENCODING`、`PYTHONUTF8`）。

## 流式传输与取消

`Shell.run()` 将 chunk 流式传输到 `OutputSink` 和可选的 `onChunk` 回调。

取消：

- 中止信号触发 `shellSession.abort(...)`，
- 来自原生结果的超时映射为 `cancelled: true` + 注解文本，
- 显式取消类似地返回 `cancelled: true` + 注解。
- 在 POSIX 上，取消非 PTY 运行会向其拥有的进程组及后代发送 TERM，允许最多一秒进行清理，然后升级为 KILL；Windows 终止进程，没有可捕获的 TERM 信号。

执行器内部不会为超时/取消抛出异常；它返回结构化的 `BashResult`，让调用方映射错误语义。

## 交互式 PTY 路径（`runInteractiveBashPty`）

启用 PTY 时，工具运行 `runInteractiveBashPty()`，它会打开 overlay 控制台组件并驱动原生 `PtySession`。

行为要点：

- xterm-headless 虚拟终端在 overlay 中渲染视口，
- 键盘输入会规范化（包括 Kitty 序列和 application cursor 模式处理），
- 运行中按 `esc` 会终止 PTY 会话，
- 终端 resize 会传播到 PTY（`session.resize(cols, rows)`）。

与非 PTY 引擎不同，交互式 PTY 路径**不**应用非交互硬化。Rust 侧从进程的原生环境开始，并将传入的 env 作为覆盖应用；Bun 的 `process.env` 写入永远不会到达该基础环境，因此 PTY 会收到 shell 派生环境（`getShellConfig().env`）去掉其非交互防护（`GIT_EDITOR`、`GPG_TTY`、`CI`）和 `NO_COLOR`，然后是一个真实的 `TERM=xterm-256color` 以便编辑器、pager 和 TUI 像普通终端一样行为，然后是 direnv 值，它们胜过前两者。省略的键保留继承值。

PTY 输出会规范化（`CRLF`/`CR` 转为 `LF`、`sanitizeText`）并写入 `OutputSink`，包括工件溢出支持。

在 PTY 启动/运行时错误时，sink 会收到 `PTY error: ...` 行，命令以未定义的退出码完成。

## 输出处理：流式传输、截断、工件溢出

PTY 和非 PTY 路径都使用 `OutputSink`。

## OutputSink 语义

bash 执行器使用设置中的 `headBytes` 和 `maxColumns` 构建 sink（`resolveOutputSinkHeadBytes` / `resolveOutputMaxColumns`）。

- 使用 UTF-8 安全边界将内联主体保持在 `spillThreshold`（`DEFAULT_MAX_BYTES`，默认 50 KiB）之内，
- 当 `headBytes > 0`（`tools.artifactHeadBytes`，默认 20 KiB）时，它会在同一预算内保留一个 **head** 窗口，并用剩余部分作为滚动 **tail**；head 保留上限为总预算的一半，必要时 `dump()` 会拼接一个中间省略标记，
- 逐行列上限：当 `maxColumns > 0`（`tools.outputMaxColumns`，默认 768 字节）时，过宽的行会在写入时以省略号截断，该行剩余部分被丢弃，
- 跟踪看到的总字节/行数，
- 当输出溢出、列上限丢弃字节或文件已激活时，将经过清理、未设上限的文本流镜像到工件文件；工件文件上限为 `tools.artifactMaxBytes`（默认 16 MB：前 3 MB 加滚动 tail，由 `[ARTIFACT TRUNCATED: …]` 提示连接；`0` = 无界），
- 在 tail 溢出、中间省略、列上限丢弃或文件溢出时标记 `truncated`。

`dump()` 返回：

- `output`（可能带有注解前缀），
- `truncated`，
- `totalLines/totalBytes`，
- `outputLines/outputBytes`，
- 当中间部分被省略时的 `elidedBytes/elidedLines`，
- 当逐行上限触发时的 `columnDroppedBytes/columnTruncatedLines`，
- 当逐行上限触发时的 `columnMax`，
- 捕获成功时的 `artifactId`，
- 当工件 I/O 失败时的 `artifactError`（`open`、`write`、`flush` 或 `end`）；捕获失败会隐去其工件 ID。

### 长输出注意事项

运行时截断在 `OutputSink` 中基于字节阈值（默认共享 50 KiB head/tail 预算，加上标记文本）。在这条代码路径中它不强制硬性行数上限。

Kitty direct-image 和 Sixel 帧会在文本清理/截断之前提取，并作为图像内容返回。它们的控制字节不会被保留为普通工件文本。

### Shell 输出 minimizer

非 PTY 执行还会将 shell-minimizer 设置传入原生 `Shell` 会话。当 minimizer 重写冗长输出时，执行器会在原始捕获已保存为单独 spill（由 `[raw output: local://<id>.log]` 页脚引用）之后才替换为最小化文本，并返回 `{ filter, inputBytes, outputBytes, artifactId }` 作为 `BashResult.minimized`，工具结果会将其保留为 `details.meta.minimized`，渲染器会将其显示为 `Minimized` 页脚事实项。如果保存未返回工件 ID，则保留无损 sink 输出，也不记录 `minimized`。

## 实时工具更新与异步作业

对于非 PTY 前台执行，`BashTool` 将 `onPreview` 回调传递给 `executeBash()`，后者在命令运行时将 `OutputSink` 自身的内联视图（`OutputSink.preview()`）作为 `onUpdate` 快照流式传输；没有单独的局部更新缓冲区。

对于 PTY 执行，实时渲染由自定义 UI overlay 处理，而不是由 `onUpdate` 文本块处理。

普通命令最多内联 60 s（或直到其截止时间前 1 s）。在有空闲槽位时，超出该窗口的命令会返回正在运行的作业 ID，稍后返回其结果。steer 或审批提示可能会提前将其后台化。没有 async wake 的 Print/JSON 保持普通命令内联。前台 PTY 保持附着。

在内嵌 shell 中，`a & b & echo started` 返回启动器的输出和状态，外加每个仍然存活的子进程一个 `proc://` ID。管道和复合命令是作业，而非每个阶段一行。在命令内部完成 `wait` 不会留下新作业。`disown` 和 `nohup` 不会隐藏子进程。`wait` 观察调用方拥有的作业；`write proc://<id>/kill` 仅取消该树。由计时器提升的命令会在其自身完成之前发布其子进程。达到作业上限时，shell 会拒绝额外的启动，而不是失去对它的跟踪。Eval `sh()` 使用相同的子进程发布，同时继续等待根命令。

省略的 `timeout` 默认将根命令限制为 300 s。存活的子进程在没有运行持有（run hold）的情况下被观察，仅受正的 `tools.maxTimeout` 约束。正的显式超时为每个子进程提供启动命令剩余的时间。严格 worker（无法移交其作业）为所有存活者提供有限命令预算，并拒绝显式无界的未命名工作。其他 worker 可以将其运行中的 bash 作业移交给父级。快速的、无人值守的成功不需要开启一轮；`wait` 和 `proc://` 仍然暴露结果。

在交互式主机上，未注册的子进程跨轮次存活，但随会话结束而结束，包括 `nohup`。非交互主机不会发出遗留通知，也不会在断开连接时杀死子进程，且没有 shell 子进程会使其最终答案保持打开。用 `&` 启动的外部程序可以在 omp 退出后继续运行；它不需要 `nohup`。如果它会继续写入，请将其输出重定向到文件。

Shell 循环和裸 `sh -c` 通常在 omp 的内嵌 shell 内运行，并在 omp 退出时停止。要在 POSIX 上保持循环运行，请启动单独的操作系统 shell，例如 `/bin/sh -c 'while ./step; do sleep 1; done' >run.log 2>&1 &`。对于持久工作区中的受监管服务，请使用 `name`。

### 管道流（`proc://<id>/streams`）

`read proc://<id>/streams` 列出 stdout/stderr（流 0）、捕获的管道和重定向的文件。`read proc://<id>/streams/<n>` 按其绝对偏移读取规范化行。捕获的流保留最近的字节；当某行不再保留时源会报告。重定向的流读取最初打开的文件。经过的 `wait` 显示自该读取器上次尾部以来的最新完整行，而不是反复采样的日志。用户 shell 和 PTY 运行不会被接入。

### 作业 widget

Bash 作业注册 `widgetInputs`（`src/job-widgets/`）：一个由作业输出块喂入的 `out` 源，加上每个管道流一个 `pipe:<n>` 源，以及一个 brief（命令和调用的 `i` 意图）。一旦已显示的作业运行 15 s 且有输出，`widget` 模型角色（像 `smol` 一样解析；出错的请求会继续到该角色的下一个有凭据的模型，来自 `retry.fallbackChains.widget` 或内置 `smol` 默认值，每次尝试计入成本上限）会写一个声明式 spec：行规则（通过原生 `LineMatcher` 运行的线性时间 Rust 正则），其命名组分别喂入同名字段（数字，或对于规则的 `text` 组或无数字的捕获则文本；`key` 将规则字段拆分为系列，`count` 统计其匹配行），以及最多四个块（带目标线的柱状图、逐键条、meter、stats、状态网格、文本）。请求仅携带作业的不同样本行（每个源头部和尾部每种行形状最多三行），并且除共享系统提示词和 schema 外不缓存任何内容。子代理的作业（其 `tools` 源及其自身作业的源）仅在其完成探测命名了 `watch` 提示时才被描述：读和编辑代码的子代理没有任何显示进度的输出。作者可以用 `{"skip": "<why>"}` 拒绝，这会让作业没有 widget（任务的作业在其 `watch` 提示变化后会再次被询问）。spec 在安装前会在样本上被验证和 dry-run（作为数字读取的字段必须捕获一个数字；任何规则不得读取子代理工具调用的 `» <tool> <intent>` 标记；恒定的 meter `total` 或 spark `target` 必须是命令、任务或输出所声明的数字）；常见失误会在本地修复而不是花费一次重试（过长的标题或标签被截断，没有已知 total 的 meter 变为 stat，命名了模式缺失组的 `key` 或 `text` 被丢弃，或者模式没有组时捕获整个匹配），一次重试会获得剩余错误，漂移（规则源上 200 条未匹配行且数据陈旧）或子代理的迟到 `watch` 提示会重新创作，每个作业最多三次请求。此后每次刷新仅读取新字节，在每个源上对读取它的规则运行一次原生匹配（按列的结果：匹配行、规则和捕获区间），将匹配折叠为有界的逐字段系列，并在本地重新计算 `JobWidgetView`；`snapshotJobs` 将其附加到 `JobSnapshot.widget`，由 `wait` 卡片、HUD jobs pill（带其 `hovercard`）和 jobs sheet 渲染。`async.widgets` 关闭该特性。

## 结果整形、元数据与错误映射

执行之后：

1. 取消或缺失退出状态会抛出工具错误。客户端桥接
   终端路由也会在结构化结果整形之前为超时
   抛出 `ToolError`。
2. 本地非 PTY 和交互式 PTY 超时返回错误结果，带有
   `details.timedOut = true`，以便渲染器将其与
   普通失败区分。
3. 空输出变为 `(no output)`。
4. 最终内联字节上限保护绕过 `OutputSink` 的路由；它在可用时复用 sink 工件或保存一个 `bash-original` 工件。
5. 截断元数据从 sink 摘要附加。
6. 非零退出返回错误结果，带有 `details.exitCode`；零返回成功。

结果详情还可能包括解析/请求的超时、`timeoutDisabled`、客户端 `terminalId`、墙钟时间、异步作业状态以及截断元数据。截断包括方向/原因、总与显示的 行/字节 计数、显示范围和持久化成功时的 `artifactId`。

内置工具包装会自动追加面向模型的恢复提示，例如 `Read local://<id>.log for full output`。

## 渲染路径

## 工具调用渲染器（`bashToolRenderer`）

`bashToolRenderer` 用于工具调用消息（`toolCall` / `toolResult`）：

- 折叠模式显示按可视行截断的预览，
- 展开模式显示当前所有可用的输出文本，
- 警告行在截断时包含截断原因和 `local://<id>.log`，
- 超时值（来自 args）显示在页脚元数据行中。

### 注意事项：完整工件展开

`BashRenderContext` 有 `isFullOutput`，但当前渲染器上下文构建器不会为 bash 工具结果设置它。展开视图仍然使用结果内容中已有的文本（tail/截断输出），除非其他调用方提供完整工件内容。

## 用户 bang 命令组件（`BashExecutionComponent`）

`BashExecutionComponent` 用于交互模式下的用户 `!` 命令（不是模型工具调用）：

- 实时流式传输 chunk，
- 折叠预览保留最后 20 个逻辑行，
- 每行可见列钳制为 4000，
- 当元数据存在时显示截断 + 工件警告，
- 分别标记 cancelled/error/exit 状态。

该组件由 `CommandController.handleBashCommand()` 接线，并由 `AgentSession.executeBash()` 喂入。

交互式 `!` 调用请求配置的用户 shell 执行。zsh/fish 命令可以在无头 PTY 上运行并在组件中重放 ANSI 输出；bash 使用快照/内嵌 shell 路径。简单的成功 `cd` 命令通过持久 shell 运行，并可重定位 OMP 会话 cwd；在 agent 响应流式传输期间会拒绝此重定位。`!!` 会将执行消息排除在模型上下文之外。

## 模式特定行为差异

此表涵盖有限命令执行；具名服务路由在上文单独描述。

| 界面                           | 入口路径                                             | PTY 资格                                                                 | 实时输出 UX                                                              | 错误呈现                                         |
| ------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------ |
| 交互式工具调用                 | `BashTool.execute`                                    | 是，当 `pty=true` 且存在 UI 且 `PI_NO_PTY!=1` 时                              | PTY overlay（交互式）或流式 tail 更新                                    | 工具错误变为 `toolResult.isError`               |
| 打印模式工具调用               | `BashTool.execute`                                    | 否（无 UI 上下文）                                                           | 无 TUI overlay；输出出现在事件流/最终助理文本流中                       | 相同的工具错误映射                               |
| RPC 工具调用（agent 工具）     | `BashTool.execute`                                    | 通常无 UI -> 非 PTY                                                          | 结构化工具事件/结果                                                      | 相同的工具错误映射                               |
| 交互式 bang 命令（`!`）        | `AgentSession.executeBash` + `BashExecutionComponent` | 对支持的 zsh/fish 用户 shell 使用无头 PTY；不是交互式 overlay                | 专用 bash 执行组件，使用时带 PTY 重放                                    | 控制器捕获异常并显示 UI 错误                     |
| RPC `bash` 命令                | `rpc-mode` -> `session.executeBash`                   | 否                                                                           | 直接返回 `BashResult`                                                    | 使用方处理返回的字段                             |

## 操作注意事项

- 拦截器仅在建议工具当前在上下文中可用时才阻止命令。
- 如果工件分配失败，截断仍然发生，但没有 `local://N.log` 反向引用可用。
- 普通 shell 会话缓存条目是进程作用域的，没有基于大小的淘汰。已取消/损坏的会话会被移除并隔离；逐作业的 `:async:` 条目在完成后移除。带有存活后台子进程的 shell 可保留至这些子进程退出。
- 超时整形因后端而异：本地非 PTY 和交互式 PTY 超时返回带 `details.timedOut` 的错误结果；客户端桥接终端创建/执行超时路径抛出 `ToolError`。非超时取消在这些工具调用路由中都会抛出。

## 实现文件

- [`src/tools/bash.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/bash.ts) — 工具入口、规范化/拦截、服务/异步/PTY 选择、结果/错误映射。
- [`packages/coding-agent/src/ui/tools/bash.tsx`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/bash.tsx) — bash 工具渲染器（详情类型：`packages/coding-agent/src/tools/details/bash.ts`）。
- [`src/launch/services.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/launch/services.ts) — 具名服务验证和项目代理监督。
- [`src/internal-urls/proc-protocol.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/proc-protocol.ts) — 服务/作业检查、输入、停止和生命周期控制。
- [`src/tools/bash-pty-selection.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/bash-pty-selection.ts) — 用于选择本地 PTY overlay 的 `canUseInteractiveBashPty` 谓词。
- [`src/tools/bash-interceptor.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/bash-interceptor.ts) — 拦截器规则匹配和被阻止命令消息。
- [`src/internal-urls/url-filesystem.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/url-filesystem.ts) — 用于 `scheme://` 路径的 router 支持 shell 文件系统。
- [`src/exec/bash-executor.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/exec/bash-executor.ts) — 非 PTY 执行器、shell 会话复用、取消接线、输出 sink 集成。
- [`src/exec/non-interactive-env.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/exec/non-interactive-env.ts) — 非 PTY 执行器使用的非交互子进程 env 默认值（`buildNonInteractiveEnv`）。
- [`src/exec/direnv.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/exec/direnv.ts) — 执行器预检使用的 direnv/devenv 环境加载。
- [`src/tools/bash-interactive.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/bash-interactive.ts) — PTY 运行时、overlay UI、输入规范化以及交互式 `TERM` 设置。
- [`packages/coding-agent/src/tools/streaming-output.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/streaming-output.ts) — `OutputSink`、`TailBuffer`、截断/工件溢出以及摘要元数据。
- [`src/tools/output-meta.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/output-meta.ts) — 设置到输出预算的辅助函数。
- [`packages/coding-agent/src/tools/output-meta.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/output-meta.ts) — 截断元数据和恢复提示。
- [`src/session/agent-session.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/agent-session.ts) — 会话级 `executeBash` 界面。
- [`src/session/bash-runner.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/bash-runner.ts) — bang 命令执行、结果归属、消息记录和 中止 生命周期。
- [`packages/coding-agent/src/ui/transcript/exec-run.tsx`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/ui/transcript/exec-run.tsx) — 交互式 `!` 命令执行组件。
- [`src/modes/controllers/command-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/command-controller.ts) — 交互式 `!` 命令 UI 流/更新完成的接线。
- [`src/modes/rpc/rpc-mode.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/rpc/rpc-mode.ts) — RPC `bash` 和 `abort_bash` 命令界面。
- [`src/internal-urls/local-protocol.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/local-protocol.ts) — `local://` 解析，包括 spills（`local://<id>.log`）。
