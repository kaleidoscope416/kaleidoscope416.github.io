---
title: "debug"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/debug'
published: true
---

> 驱动一个 DAP 调试会话；相邻的调试 UI 代码复用同一子系统来处理日志、原始 SSE 捕获、报告、性能分析和系统诊断。

## 来源

- 入口：`packages/coding-agent/src/tools/debug.ts`
- 面向模型的提示：`packages/coding-agent/src/prompts/tools/debug.md`
- 关键协作者：
   - `packages/coding-agent/src/dap/session.ts` — 会话生命周期、断点/状态缓存
   - `packages/coding-agent/src/dap/client.ts` — adapter 进程/套接字传输、DAP 消息循环
   - `packages/coding-agent/src/dap/config.ts` — adapter 解析与自动选择
   - `packages/coding-agent/src/dap/defaults.json` — 内置 adapter 定义
   - `packages/coding-agent/src/dap/types.ts` — 请求/响应/能力结构
   - `packages/coding-agent/src/tools/tool-timeouts.ts` — 各工具超时钳制
   - `packages/coding-agent/src/debug/index.ts` — 交互式调试选择器菜单
   - `packages/coding-agent/src/ui/apps/log-viewer/log-viewer.tsx` — 最近日志 TUI 查看器
   - `packages/coding-agent/src/ui/apps/raw-sse/raw-sse.tsx` — 原始 SSE TUI 查看器
   - `packages/coding-agent/src/debug/raw-sse-buffer.ts` — 有界 SSE 捕获缓冲区
   - `packages/coding-agent/src/debug/remote-debugger.ts` — 一次性的 JavaScriptCore 远程检查器套接字
   - `packages/coding-agent/src/debug/profiler.ts` — CPU/堆性能分析辅助函数
   - `packages/coding-agent/src/debug/report-bundle.ts` — `.tar.gz` 报告打包、日志源、缓存清理
   - `packages/coding-agent/src/debug/system-info.ts` — 系统快照收集与环境变量脱敏
   - `packages/coding-agent/src/modes/view-model/apps/debug/terminal-info.ts` — 终端状态收集/格式化
   - `packages/coding-agent/src/ui/apps/protocol-probe/protocol-probe.tsx` — 终端协议探测面板和示例图像

## 输入

| Field                   | Type                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Required | Description                                                                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `action`                | `"launch" \| "attach" \| "set_breakpoint" \| "remove_breakpoint" \| "set_instruction_breakpoint" \| "remove_instruction_breakpoint" \| "data_breakpoint_info" \| "set_data_breakpoint" \| "remove_data_breakpoint" \| "continue" \| "step_over" \| "step_in" \| "step_out" \| "pause" \| "evaluate" \| "stack_trace" \| "threads" \| "scopes" \| "variables" \| "disassemble" \| "read_memory" \| "write_memory" \| "modules" \| "loaded_sources" \| "custom_request" \| "output" \| "terminate" \| "sessions"` | Yes      | 在 `packages/coding-agent/src/tools/debug.ts` 中用于工具 switch 的分发键。                                                                                                                                                              |
| `program`               | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 启动目标路径。`launch` 必需。若提供了 `cwd` 则相对于它解析，否则相对于会话的 cwd。                                                                                                                                                      |
| `args`                  | `string[]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | No       | `launch` 的程序 argv。                                                                                                                                                                                                                 |
| `adapter`               | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 显式指定的 adapter 名称。否则由 `selectLaunchAdapter()` / `selectAttachAdapter()` 从 `packages/coding-agent/src/dap/config.ts` 自动选择。                                                                                             |
| `cwd`                   | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 启动/附加的工作目录。默认是会话的 cwd。                                                                                                                                                                                                |
| `file`                  | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 源断点的源文件路径。                                                                                                                                                                                                                   |
| `line`                  | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 源断点的源码行号。                                                                                                                                                                                                                     |
| `function`              | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 函数断点名称。提供时，断点操作采用函数路径并忽略 `file`/`line`；schema 不会拒绝同时提供两种形式。                                                                                                                                     |
| `name`                  | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 数据断点信息的目标名称。`data_breakpoint_info` 必需。                                                                                                                                                                                   |
| `condition`             | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 源/函数/指令/数据断点的条件表达式。                                                                                                                                                                                                     |
| `hit_condition`         | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 指令/数据断点的命中次数条件。                                                                                                                                                                                                           |
| `expression`            | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 表达式或原始调试器命令。`evaluate` 必需。                                                                                                                                                                                              |
| `context`               | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 求值上下文。默认为 `"repl"`。作为 DAP evaluate 上下文透传。                                                                                                                                                                             |
| `frame_id`              | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `evaluate`、`scopes`、`data_breakpoint_info` 的帧选择器。省略时 `scopes` 和 `evaluate` 默认使用当前停止帧。                                                                                                                           |
| `scope_id`              | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 来自某个作用域的变量引用。由 `variables` 接受；也用作 `data_breakpoint_info` 的备选变量引用。                                                                                                                                          |
| `variable_ref`          | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `variables` 的变量引用；两者同时存在时优先于 `scope_id`。                                                                                                                                                                              |
| `pid`                   | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `attach` 的本地进程 id。仅当未选择显式 adapter 时，`pid` / `port` 至少需要一个。同时作为 DAP `pid` 和 `processId` 发送。                                                                                                               |
| `port`                  | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 远程附加端口。若未强制指定 adapter，存在 `port` 时 attach 优先使用 `debugpy`。                                                                                                                                                          |
| `host`                  | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `attach` 的远程附加主机。                                                                                                                                                                                                              |
| `levels`                | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `stack_trace` 的最大栈帧数。                                                                                                                                                                                                            |
| `memory_reference`      | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `disassemble`、`read_memory`、`write_memory` 的内存引用/地址。`disassemble` 在提供时使用它；否则回退到当前停止位置的指令指针引用（如果 adapter 提供了的话）。                                                                         |
| `instruction_reference` | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 指令断点引用；指令断点操作必需。`disassemble` 不使用。                                                                                                                                                                                  |
| `instruction_count`     | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `disassemble` 必需。                                                                                                                                                                                                                    |
| `instruction_offset`    | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `disassemble` 的指令偏移。                                                                                                                                                                                                              |
| `count`                 | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `read_memory` 的字节数。该项必需。                                                                                                                                                                                                      |
| `data`                  | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `write_memory` 的 Base64 载荷。该项必需。                                                                                                                                                                                               |
| `data_id`               | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 数据断点 id。`set_data_breakpoint` / `remove_data_breakpoint` 必需。                                                                                                                                                                    |
| `access_type`           | `"read" \| "write" \| "readWrite"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | No       | `set_data_breakpoint` 的访问过滤器。                                                                                                                                                                                                    |
| `command`               | `string`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 自定义 DAP 请求命令。`custom_request` 必需。                                                                                                                                                                                            |
| `arguments`             | `Record<string, unknown>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | No       | `custom_request` 的自定义 DAP 请求体。                                                                                                                                                                                                  |
| `offset`                | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 指令断点、反汇编、内存读取、内存写入的偏移。                                                                                                                                                                                            |
| `resolve_symbols`       | `boolean`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | No       | `disassemble` 的符号解析标志。                                                                                                                                                                                                          |
| `allow_partial`         | `boolean`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | No       | `write_memory` 的部分写入许可。                                                                                                                                                                                                         |
| `start_module`          | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `modules` 的模块分页起始索引。                                                                                                                                                                                                          |
| `module_count`          | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | `modules` 的模块分页数量。                                                                                                                                                                                                              |
| `timeout`               | `number`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | No       | 每个请求的秒数，默认 `30`；`clampTimeout("debug", ...)` 先应用正的 `tools.maxTimeout` 上限，再应用该工具的 `5..300` 范围（因此全局上限更低时，5 秒下限仍然胜出）。                                                                     |

### 各 action 的具体要求

- `launch`：`program`
- `attach`：`pid` 或 `port`，除非显式 adapter 提供其 attach 参数
- `set_breakpoint` / `remove_breakpoint`：`function`，或 `file` + `line`
- `set_instruction_breakpoint` / `remove_instruction_breakpoint`：`instruction_reference`
- `data_breakpoint_info`：`name`
- `set_data_breakpoint` / `remove_data_breakpoint`：`data_id`
- `evaluate`：`expression`
- `variables`：`variable_ref` 或 `scope_id`
- `disassemble`：能力 `supportsDisassembleRequest`，加上 `instruction_count`，以及 `memory_reference` 或带有 `instructionPointerReference` 的当前停止位置
- `read_memory`：能力 `supportsReadMemoryRequest`，加上 `memory_reference` 和 `count`
- `write_memory`：能力 `supportsWriteMemoryRequest`，加上 `memory_reference` 和 `data`
- `modules`：能力 `supportsModulesRequest`
- `loaded_sources`：能力 `supportsLoadedSourcesRequest`
- `custom_request`：`command`

### 交互式选择器值

`packages/coding-agent/src/debug/index.ts` 还暴露了一个仅限 UI 的固定选择器，其值为 `open-artifacts`、`performance`、`work`、`dump`、`memory`、`logs`、`system`、`terminal`、`protocols`、`raw-sse`、`remote-debugger`、`transcript`、`clear-cache`。这些值无法通过 `debugSchema` 由模型调用；它们是本地 TUI 菜单路由。

## 输出

agent 工具从 `packages/coding-agent/src/tools/debug.ts` 返回标准的 `toolResult()` 载荷：

- `content`：一个文本块。每个 action 都渲染人类可读的文本；`content` 中没有结构化 JSON 块。
- `details.action`：回显的 action。
- `details.success`：始终初始化为 `true`；失败会在返回结果之前抛出。
- `details.snapshot`：对于操作或创建会话的 action 存在，使用 `packages/coding-agent/src/dap/types.ts` 中的 `DapSessionSummary`。
- Action 特定的 `details` 字段：
   - `launch` / `attach`：`adapter`
   - 断点 action：`breakpoints`、`functionBreakpoints`、`instructionBreakpoints`、`dataBreakpoints`
   - `data_breakpoint_info`：`dataBreakpointInfo`
   - `continue` / `step_*`：`state`、`timedOut`
   - `threads`：`threads`
   - `stack_trace`：`stackFrames`
   - `scopes`：`scopes`
   - `variables`：`variables`
   - `evaluate`：`evaluation`
   - `disassemble`：`disassembly`
   - `read_memory`：`memoryAddress`、`memoryData`、`unreadableBytes`
   - `write_memory`：`bytesWritten`
   - `modules`：`modules`
   - `loaded_sources`：`sources`
   - `custom_request`：`customBody`
   - `output`：`output`
   - `sessions`：`sessions`

流式/UI 行为：

- 可发现工具的渲染器合并调用和结果（`mergeCallAndResult: true`），内联渲染，并在参数/结果仍在组装时启用动画化的部分结果展示。
- `debug.ts` 本身不会通过 `_onUpdate` 发出进度更新；执行结果是一次性交付的。
- 审批是 action 敏感的：只读 action（`output`、`threads`、`stack_trace`、`scopes`、`variables`、`disassemble`、`read_memory`、`loaded_sources`、`modules`、`sessions`）请求读取审批；所有其他 action 请求执行审批。
- 交互式选择器由 UI 驱动而非模型驱动。它会替换 TUI 组件、向聊天窗格追加状态行、在外部查看器中打开文件、写入归档/临时文件，或启动进程范围的 JavaScriptCore 检查器套接字。

模型工具结果之外的侧通道产物：

- `createReportBundle()` 在 reports 目录下写入 `omp-report-<timestamp>.tar.gz`，并将文件系统路径返回给 UI 处理器。
- `#handleWorkReport()` 在打开前写入 `/tmp/work-profile-<Date.now()>.svg`。
- `RawSseViewerComponent` 和 `DebugLogViewerComponent` 可以将捕获的文本复制到剪贴板。

## 流程

1. 工具注册是有条件的：`packages/coding-agent/src/tools/debug.ts` 中的 `DebugTool.createIf()` 除非 `cfgDebugEnabled.get(session.settings)`（`debug.enabled`，定义于 `packages/coding-agent/src/tools/settings.ts`）为 true，否则返回 `null`（默认为 `true`）。`packages/coding-agent/src/tools/index.ts` 装配该工厂，并在工具过滤中再次检查同一设置。
2. `DebugTool.execute()` 通过 `clampTimeout("debug", params.timeout)` 钳制 `params.timeout`，先应用可选的正 `tools.maxTimeout` 上限，再应用工具的 5 秒下限和 300 秒上限，并将调用方的 `AbortSignal` 与 `AbortSignal.timeout(...)` 组合。
3. `launch` 解析 cwd/program 路径，将目标分类为文件/目录/缺失，除非所选 adapter 设置了 `acceptsDirectoryProgram`，否则拒绝目录，然后委托给 `dapSessionManager.launch()`。`attach` 解析 cwd 并选择 adapter；仅在没有显式 adapter 时要求 `pid` 或 `port`。
4. `DapSessionManager.launch()` / `.attach()` 强制只有一个根会话，通过 `DapClient.spawn()` 启动 adapter，注册监听器，发送 `initialize`，缓存能力，订阅整棵树的停止事件，发送 `launch`/`attach`，然后完成 `initialized` → `configurationDone` 握手。
5. `DapClient.spawn()` 以分离模式并使用 `NON_INTERACTIVE_ENV` 启动 adapter。`stdio` 使用 adapter 管道；`socket` 在 Linux 上使用 Unix 套接字，其他平台则使用 adapter 回调到本地 TCP 监听器；`tcp` 在 adapter 参数中替换 `${port}`，启动其本地服务器，然后连接。子会话通过 `DapClient.connect()` 复用根 `tcp` 服务器。
6. `packages/coding-agent/src/dap/session.ts` 中的 `#registerSession()` 安装反向请求处理器：
   - `runInTerminal`：通过 `ptree.spawn()` 以分离模式启动请求的调试目标命令，将其 stdout 排入有界会话输出缓存，并返回 `{ processId }`
   - `startDebugging`：将子 DAP 客户端连接到根 TCP 服务器，转发请求的 `launch`/`attach` 配置，在 `configurationDone` 之前绑定根断点，并递归安装相同的处理器
   - 事件：`output`、`initialized`、`stopped`、`continued`、`exited` 和 `terminated` 更新缓存的会话状态；停止的子会话成为活动目标
7. 操作类 action（`set_breakpoint`、`evaluate`、`threads`、`read_memory`、`custom_request` 及类似项）调用 `dapSessionManager` 方法。大多数流经 `#sendRequestWithConfig()`，它在需要时先发送 `configurationDone`，然后发送 DAP 请求并刷新活动会话及其祖先。
8. 断点 action 会在活跃的根/子树上同步所需的断点集合。新子会话在发出其 `configurationDone` 请求之前会收到这些集合。
9. `continue` 和三个步进 action 会清除缓存的停止状态，在发送 DAP 请求之前订阅会话树中任意位置的停止/终止事件，然后 `#awaitStopOutcome()` 返回活动子会话的停止位置，或报告目标在超时后仍在运行。
10. `pause` 发送 DAP `pause`，必要时等待停止事件，并在程序已经停止时复用缓存的停止状态。
11. `stack_trace`、`scopes`、`variables` 和 `evaluate` 在调用方省略 id 且缓存状态可用时，默认使用当前停止的子会话/线程/帧。
12. `output` 读取活动 `DapSession` 中的内存输出来环。`terminate` 从根遍历每个子会话，尽力发送 `terminate`/`disconnect`，即使 adapter 超时也会处置整棵树。
13. `sessions` 读取管理器当前的映射并格式化根与子会话摘要。只能存在一棵根树；递归的 adapter 请求子会话通过 `parentSessionId` / `childSessionIds` 跟踪。
14. `packages/coding-agent/src/debug/index.ts` 中的交互式选择器构建一个固定值的 `SelectList`，并将每个值分发给处理器：

- `performance`：`startCpuProfile()`，等待 Enter/Escape，停止性能分析，通过 `getWorkProfile(30)` 读取 30 秒工作剖析，然后通过 `createReportBundle()` 打包
- `work`：读取 `getWorkProfile(30)`，写入临时 SVG，并在外部打开
- `dump`：立即创建报告包
- `request`：每个活动 agent（主 agent、任意深度的子 agent、顾问）的最新 provider 请求，包括其阶段、计时、重试和响应头，每秒刷新；worker 托管的子 agent 的请求无论是否被聚焦都会镜像到主 agent
- `memory`：强制 GC，使用 `collectMemoryStats()` 收集数值型进程和堆统计，然后打包
- `logs`：构建 `DebugLogSource` 并挂载 `DebugLogViewerComponent`
- `raw-sse`：在被查看会话的捕获上挂载 `RawSseViewerComponent`（查看器打开期间，聚焦的 worker 托管子 agent 的捕获会被镜像）
- `remote-debugger`：复用或启动环回 JavaScriptCore `RemoteInspectorServer` 套接字并显示其 host/port；Bun API 是进程范围的，没有停止操作
- `system`：调用 `collectSystemInfo()` 并将 `formatSystemInfo()` 渲染到聊天窗格
- `terminal`：将 `collectTerminalState()` + `formatTerminalState()` 渲染到聊天窗格
- `protocols`：触发测试桌面通知（除非被抑制），然后挂载带有示例图像的 `ProtocolProbeComponent`
- `open-artifacts`：如果当前会话的 artifact 目录存在则打开它
- `transcript`：委托给 `ctx.handleDebugTranscriptCommand()`
- `clear-cache`：确认提示会显示 sessions 文件夹中各个会话文件夹里已保存工具输出的数量和大小，以及这些会话中最旧的最近使用时间。若确认，`clearArtifactCache()` 仅从 30 天未使用的会话中移除已保存的工具输出，并保留转录和其他会话文件。二者都不读取 `%TEMP%/omp-local`，因此在 Windows 上，长路径会话保存在那里的已保存工具输出会保留下来。

## 模式 / 变体

- **可用性门控**
   - 当 `debug.enabled` 为 false 时隐藏工具；该设置默认为 `true`。该工具使用可发现加载，并等待其批次中所有更早的调用完成后才运行。
- **Adapter 选择**
   - 内置 adapter id 为 `gdb`、`lldb-dap`、`codelldb`、`debugpy`、`dlv`、`js-debug-adapter`、`netcoredbg`、`kotlin-debug-adapter`、`rdbg`、`php-debug-adapter`、`bash-debug-adapter`、`dart-debug-adapter`、`flutter-debug-adapter` 和 `elixir-ls-debugger`。
   - `launch`：显式 `adapter` 优先。否则先尝试扩展名匹配的 adapter；如果配置的匹配项存在但都无法解析，工具会报告其安装/配置失败，而不是静默选择一个不相关的调试器。根标记会沿目标的祖先目录向上检查。包目录优先选择匹配的目录能力 adapter；其余候选按扩展名匹配、根匹配，然后是原生调试器偏好（`gdb`、`lldb-dap`）排名。
   - Delve 对目录和 `.go` 源文件使用 `mode: "debug"`，对现有的已编译二进制文件使用 `mode: "exec"`，覆盖其静态启动默认值。
   - `attach`：显式 `adapter` 优先。`pid` 根据活动进程的可执行映像（而非其显示名称）选择运行时 adapter。提供 V8 检查器的 `port` 优先使用 `js-debug-adapter`；其他端口优先使用 `debugpy`。如果都不匹配，则先尝试原生调试器，再尝试第一个可用的 adapter。
- **自定义 adapter 配置**
   - 可以通过 `dap.json`、`.dap.json`、`dap.yaml`、`.dap.yaml`、`dap.yml` 或 `.dap.yml` 添加或覆盖调试 adapter。
   - 搜索顺序：所选 cwd、其项目配置目录（`.omp/`）、用户配置目录（`~/.omp/agent/`）、插件根、然后是 home 根回退。文件从最低优先级到最高优先级合并。
   - 配置结构可以是 `{ "adapters": { ... } }` 或顶层 adapter 映射。
   - Adapter 字段：
      - `command`：可执行文件名或路径。必需。
      - `args`：adapter argv。
      - `languages`：显示/过滤元数据。
      - `fileTypes`：用于启动自动选择的小写文件扩展名。
      - `rootMarkers`：用于为项目排名 adapter 的文件/目录。
      - `launchDefaults`：默认 DAP 启动参数，在所选 program/cwd/args 之前合并。
      - `attachDefaults`：默认 DAP 附加参数。显式 adapter 可以在没有 PID 或 port 的情况下附加；其 adapter 会校验这些参数。`skipAttachRequest: true` 执行初始化/配置但不发送 DAP `attach`。
      - `connectMode`：`"stdio"`（默认）、`"socket"`（Delve 风格的平台相关套接字/回调），或 `"tcp"`（在 `args` 中替换 `${port}` 并启动本地 DAP 服务器）。
      - `acceptsDirectoryProgram`：对于 `dlv` 等可以启动包/项目目录的 adapter 设为 `true`。

示例 `.omp/dap.json`：

```json
{
	"adapters": {
		"custom-jvm": {
			"command": "kotlin-debug-adapter",
			"args": ["--stdio"],
			"languages": ["java", "kotlin"],
			"fileTypes": [".java", ".kt", ".kts"],
			"rootMarkers": ["pom.xml", "build.gradle", "build.gradle.kts"],
			"launchDefaults": {
				"request": "launch",
				"projectRoot": "."
			},
			"attachDefaults": {
				"request": "attach",
				"host": "127.0.0.1"
			}
		}
	}
}
```

针对 OpenOCD 远程目标的 GDB 示例：

```json
{
	"adapters": {
		"pico-openocd": {
			"command": "gdb",
			"args": ["-q", "-ex", "file zig-out/firmware/gc9a01-test.elf", "-i", "dap"],
			"attachDefaults": {
				"target": ":3334"
			}
		}
	}
}
```

- **传输**
   - `stdio`：直接的 adapter `stdin`/`stdout` 帧传输。
   - `socket`：Linux 上为 Unix 域套接字；macOS/其他平台为 adapter 回调到本地 TCP 监听器。
   - `tcp`：预留一个环回端口，在 adapter 参数中用它替换 `${port}`，等待 adapter 监听，然后连接。解析出的 JavaScript/TypeScript adapter 使用这种方式，递归的 `startDebugging` 子会话也要求这种方式。
- **DAP agent 工具 action**
   - `launch` — 启动 adapter、初始化会话，可能停在入口；返回格式化的会话快照和 `details.adapter`。
   - `attach` — 连接到活动进程或远程端口；输出结构与 `launch` 相同。
   - `set_breakpoint` — 添加/更新源断点或函数断点；返回该目标的当前断点列表。
   - `remove_breakpoint` — 移除源断点或函数断点；返回剩余的断点列表。
   - `set_instruction_breakpoint` / `remove_instruction_breakpoint` — 要求 `supportsInstructionBreakpoints`；返回当前指令断点列表。
   - `data_breakpoint_info` — 要求 `supportsDataBreakpoints`；向 adapter 请求 `name` 的 `dataId`、访问类型和描述。
   - `set_data_breakpoint` / `remove_data_breakpoint` — 要求 `supportsDataBreakpoints`；返回缓存的数据断点列表。
   - `continue` / `step_over` / `step_in` / `step_out` — 返回描述执行是停止、终止还是继续运行的文本，以及 `details.state` 和 `details.timedOut`。
   - `pause` — 中断运行中的目标并返回停止快照。
   - `evaluate` — adapter 表达式求值；上下文默认为 `repl`。
   - `stack_trace` — 获取已解析线程的栈帧。
   - `threads` — 获取当前线程。
   - `scopes` — 针对显式 `frame_id` 或当前停止帧获取帧作用域。
   - `variables` — 获取 `variable_ref` 或 `scope_id` 的变量。
   - `disassemble` — 要求 `supportsDisassembleRequest`；围绕 `memory_reference` 反汇编，或在未提供内存引用时围绕当前停止的指令指针反汇编。
   - `read_memory` — 要求 `supportsReadMemoryRequest`；返回地址、Base64 数据、不可读字节数。
   - `write_memory` — 要求 `supportsWriteMemoryRequest`；写入 Base64 数据并报告写入的字节数。
   - `modules` — 要求 `supportsModulesRequest`；可通过 `start_module` / `module_count` 进行可选分页。
   - `loaded_sources` — 要求 `supportsLoadedSourcesRequest`；返回已加载源描述符。
   - `custom_request` — 发送任意 DAP 请求名和任意参数。
   - `output` — 转储缓存的 DAP 输出事件以及从 `runInTerminal` 调试目标排出的 stdout。
   - `terminate` — 断开并处置活动会话；不存在会话时返回 `No debug session to terminate.`。
   - `sessions` — 列出所有缓存的会话摘要。
- **交互式选择器路由（仅 UI）**
   - `logs` — 将今天的日志尾部及可选的更早每日日志文件加载到 `DebugLogViewerComponent`；支持复制、范围选择、pid 过滤、加载更旧日志。
   - `raw-sse` — 对会话的 `RawSseDebugBuffer` 的实时视图；支持尾部跟随、滚动、复制全部。
   - `remote-debugger` — 在 `127.0.0.1` 和自动预留端口上启动或复用进程范围的 JavaScriptCore WebKit 检查器；它是实验性的，无法停止/重新绑定，并需要兼容的 Safari/WebKit 检查器客户端。
   - `performance` — CPU 剖析 + 30 秒工作剖析 + 报告包。
   - `memory` — 数值型内存统计（`memory.json`）+ 报告包。
   - `dump` — 不含剖析器产物的报告包。
   - `work` — 独立导出/打开工作剖析火焰图。
   - `system` — 格式化的 OS/架构/CPU/内存/版本/cwd/shell/终端转储。
   - `terminal` — 格式化的终端子协议/几何/回滚状态转储。
   - `protocols` — 终端协议测试：桌面通知副作用以及采样特殊协议的探测面板。
   - `open-artifacts` / `transcript` / `clear-cache` — 打开 artifact 目录、导出转录、从 30 天未使用的会话中移除已保存的工具输出。

## 副作用

- 文件系统
   - 相对于会话 cwd 解析 program/file/cwd 路径。
   - 报告创建会写入 `.tar.gz` 包，并读取被查看会话的 JSONL、其递归 artifact 子树（包括嵌套的子 agent 转录/artifact）以及当日日志。无关的兄弟会话不会被包含；它们的日志记录不会出现在 `session-logs.txt` 中，但仍会出现在 `logs.txt` 的各文件尾部。
   - 每个包（`/debug` 报告和 `omp debug report`/`memory`）都会添加 `agents.md`（每个已注册 agent 一节：状态、模型、活动、会话文件、最新 provider 请求），以及包含每个 agent 原始 SSE 捕获的 `raw-sse/<agent>.txt`。每个活动转录都会先刷新；5 秒内未应答的会话（卡住的 worker）会被列为不可读，而不会拖住报告。
   - 内存报告只包含数值型进程/堆计数器，不包含堆快照或运行时派生的类型名。会话数据、artifact、日志、设置、原始 SSE 诊断信息和环境变量值仍可能包含私有数据；分享前请先检查归档。环境变量脱敏匹配的是变量名，而不是值中的任意秘密。
   - 较旧的包含 `heap.heapsnapshot` 的内存报告必须被视为含凭据的文件。不要分享它们；如果某个已被分享，请撤销或轮换暴露的 provider 和 MCP 凭据（包括 OAuth 刷新令牌），并移除已分享的副本。
   - 工作剖析导出会写入 `/tmp/work-profile-<timestamp>.svg`。
   - 日志源会从 logs 目录读取每日日志文件。
   - artifact 缓存清理会从 30 天未使用的会话中移除已保存的工具输出（及其暂存文件和替换备份）。然后它只移除因此变空的文件夹。转录和其他会话文件会保留。
   - 每个会话拥有自己的 `rawSseDebugBuffer`；主 agent 通过其镜像读取 worker 托管会话的捕获。
- 网络
   - Socket/TCP 模式的 adapter 会绑定或连接本地套接字；远程附加可能通过 adapter 连接到远程调试端口。
   - 仅 UI 的 `remote-debugger` 路由会在随机预留的 `127.0.0.1` TCP 端口上打开进程范围的 JavaScriptCore 检查器。它会探测套接字是否就绪，且没有停止操作。
- 子进程 / 原生绑定
   - 以分离模式启动调试 adapter（`gdb`、`lldb-dap`、`python -m debugpy.adapter`、`dlv` 以及 `defaults.json` 中的其他 adapter）。
   - 反向 DAP `runInTerminal` 请求通过 `ptree.spawn()` 分离启动调试目标；其 stdout 在生命周期内由后台排空消费。
   - `getWorkProfile(30)` 来自 `@oh-my-pi/pi-natives`。
   - CPU 剖析使用 `node:inspector/promises`；内存统计使用 `process.memoryUsage()` 以及 GC 后来自 `bun:jsc` 的 `heapStats()` 的数值计数器；原始/日志查看器通过来自 `@oh-my-pi/pi-utils` 的 `sanitizeText()` 清理文本。
   - `openPath()` 为 artifact 目录和 SVG 启动操作系统默认的文件/浏览器处理器。
   - 日志/原始 SSE 查看器可以调用 `copyToClipboard()`。
- 会话状态（转录、内存、任务、检查点、注册表）
   - `DapSessionManager` 在内存中保留会话摘要、断点、线程、栈帧、停止位置、输出捕获、能力以及最近使用时间戳。
   - 活动会话 id 对于单例 `dapSessionManager` 是全局的。
   - Anthropic 拒绝时，在会话的 artifacts 目录中分享 `refusal-<request id>.txt`。若在请求前启用了 Settings → Providers → Privacy → Save Refused Requests，它会列出该响应观察到的每个事件，包括到达时间和间隔、块索引、delta 类型和大小、工具使用通知，以及 provider 报告的使用量和停止详情。该时间线在从实时 SSE 查看器驱逐后仍然存在，且不包含提示、delta 文本、签名或工具参数。没有捕获时会明确说明；它绝不会用另一个请求的帧来替代。
   - `refusal-<request id>.private.sse.log`（如果存在）只包含该响应仍在 `RawSseDebugBuffer` 中的带标签载荷。它可能不完整或被截断，并可能包含敏感内容。请单独审查；它不是支持附件。
   - `remote-debugger.ts` 缓存活动的检查器端点并合并并发启动；底层 Bun 检查器对该进程是单向的。
   - 每次调用都会等待其批次中所有更早的调用，因此一条消息中的调试调用按顺序运行。
- 用户可见的提示 / 交互式 UI
   - 调试选择器在移除 30 天未使用的会话中已保存的工具输出之前会请求确认。转录和其他会话文件会保留。
   - 性能剖析会临时劫持编辑器的 Enter/Escape 处理器，直到剖析停止。
   - 日志/原始 SSE 查看器会用自定义组件替换编辑器窗格。
- 后台工作 / 取消
   - 每个 DAP 请求接受一个 `AbortSignal`；超时和调用方取消会中止当前活动请求，而不是整个会话生命周期。
   - `DapSessionManager` 每 30 秒运行一次后台清理循环。
   - 原始 SSE 查看器会订阅缓冲区更新直到关闭。

## 限制与上限

- 工具超时钳制：`packages/coding-agent/src/tools/tool-timeouts.ts` 中的 `default=30`、`min=5`、`max=300`。
- 每个请求的 DAP 默认超时：`packages/coding-agent/src/dap/client.ts` 中的 `DEFAULT_REQUEST_TIMEOUT_MS = 30_000`。
- 单一活动会话：由 `packages/coding-agent/src/dap/session.ts` 中的 `#ensureLaunchSlot()` 强制执行。
- 空闲会话清理：`IDLE_TIMEOUT_MS = 10 * 60 * 1000`，每 `CLEANUP_INTERVAL_MS = 30 * 1000` 检查一次。
- Adapter 存活性心跳：`HEARTBEAT_INTERVAL_MS = 5 * 1000`。
- 输出捕获上限：`MAX_OUTPUT_BYTES = 128 * 1024`；整块从前面丢弃（随后对最前面的块做字节切片，使恰好保留上限大小），并记录 `outputTruncated`。
- 启动/附加后初始停止捕获超时：`STOP_CAPTURE_TIMEOUT_MS = 5_000`。
- Socket 模式 adapter 就绪超时：`waitForCondition()` 中为 `10_000` ms，以及 `packages/coding-agent/src/dap/client.ts` 中的 TCP 连接超时逻辑。
- `packages/coding-agent/src/debug/raw-sse-buffer.ts` 中的原始 SSE 缓冲区上限：
   - `MAX_RAW_SSE_EVENTS = 1_000`
   - `MAX_RAW_SSE_CHARS = 512_000`
   - 每个事件 `MAX_RAW_SSE_EVENT_CHARS = 64_000`；超预算的事件会先将长的 `tools` schema/描述压缩为 200 字符预览（保留 name/type），若仍然过大，则使用头+尾裁剪 `: omp-debug-elided chars=...`。裁剪后的事件以 `: omp-debug-truncated originalChars=...` 结尾。
- `packages/coding-agent/src/ui/apps/log-viewer/entries.ts` 中的日志查看器窗口：
   - `LOG_CHUNK = 50`（初始窗口和每次加载更旧块）
- `packages/coding-agent/src/debug/report-bundle.ts` 中的报告/日志摄取上限：
   - 交互式日志读取的 `MAX_LOG_LINES = 5000`
   - 尾部读取上限 `MAX_LOG_BYTES = 2 * 1024 * 1024`
   - 报告包包含每个当日带 PID 限定/轮转日志文件最多 `1000` 行尾部，按 mtime 排序并带文件名分隔符
   - `session-logs.txt` 保存最后 `MAX_LOG_LINES` 条当日记录，其 `sessionId` 为被打包会话或某个被打包子 agent 转录的 id，读取自整个文件而非尾部
   - artifact 包含只递归跟随当前会话的 artifact 子树；不存在单独的十个子 agent 上限
- `packages/coding-agent/src/debug/index.ts` 中的交互式剖析窗口：性能报告和工作报告都请求 `getWorkProfile(30)`。
- 已保存的工具输出在会话默认不活跃 30 天后有资格被移除。确认文本同样写明 30 天，且清理会保留转录和其他会话文件。

## 错误

- `packages/coding-agent/src/tools/debug.ts` 中的参数校验会抛出带有明确消息的 `ToolError`，例如：
   - `program is required for launch`
   - 未选择显式 adapter 时的 `attach requires pid or port`
   - `set_breakpoint requires file+line or function`
   - `variables requires variable_ref or scope_id`
   - `instruction_count is required for disassemble`
   - `disassemble requires memory_reference unless the current stop location has an instruction pointer reference`
   - `memory_reference is required for read_memory`
   - `count is required for read_memory`
   - `data is required for write_memory`
   - 所选 adapter 未设置 `acceptsDirectoryProgram` 时的 `launch program resolves to a directory: <path>...`
   - `command is required for custom_request`
- Adapter 选择失败会抛出 `No debugger adapter available. Installed adapters: ...`。
- 受能力门控的 action 会从 `requireCapability(...)` 抛出，例如 `Current adapter does not support memory reads`。
- 无会话和状态错误来自 `DapSessionManager`，例如 `No active debug session. Launch or attach first.`、`No active stack frame. Run stack_trace first or supply frame_id.`、`Debugger reported no threads.`。
- 启动第二个活动会话会抛出 `Debug session <id> is still active. Terminate it before launching another.`。
- DAP 传输/请求失败会作为来自 `DapClient` 的抛出错误呈现：
   - `DAP request <command> timed out after <ms>ms`
   - `DAP event <event> timed out after <ms>ms`
   - `DAP adapter <name> is not running`
   - `DAP adapter exited (code N): <stderr>` 或 `DAP adapter exited unexpectedly (code N)`
   - DAP 请求失败时的 adapter 响应 `message`
- `continue` / `step_*` 在目标超过超时仍继续运行时有意设计为非致命：它们返回 `details.timedOut = true` 和 `state: "running"`，而不是抛出。
- `terminate` 在发送 `terminate`/`disconnect` 时会抑制 adapter 错误；它仍然处置客户端，并尽可能返回最后的摘要。
- 交互式选择器处理器报告 UI 错误而不是抛出：
   - 剖析器启动/停止、报告打包、日志读取、系统信息收集、缓存清理、artifact 打开和远程检查器启动使用 `ctx.showError(...)` / `ctx.showWarning(...)`
   - 空日志和空 artifact 缓存是警告/状态消息，不是失败
   - 日志/原始 SSE 查看器中的复制失败会变成 UI 中的状态/错误文本
- 报告包辅助函数对许多文件读取有意采用尽力而为策略：缺失的会话文件、缺失的 artifact 目录、不可读的 artifact 文件、缺失的日志目录、不可访问的缓存目录以及缺失的子 agent 文件都会被静默跳过。
- `collectSystemInfo()` 对 CPU 探测采用尽力而为策略；那里的失败会回退到 `Unknown CPU`。
- 远程检查器启动会拒绝已被占用的端口，并在所选环回套接字未在探测截止时间内变为可达时失败。UI 将其报告为 `Failed to start remote debugger: ...`。

## 备注

- `packages/coding-agent/src/prompts/tools/debug.md` 只告诉模型支持一个活动根会话。adapter 请求的子会话属于该根树。
- 默认的 JavaScript/TypeScript adapter 通过 TCP 运行 vscode-js-debug 的 `dapDebugServer.js`。用以下方式之一安装它；第一种和最后一种会被 `packages/coding-agent/src/dap/config.ts` 中的 `resolveJsDebugServerPath()` 自动发现。（不要尝试 `npm i -g js-debug-adapter` — 它会 404；`js-debug-adapter` 是 omp adapter id，不是 npm 包。）
   - 发布 tarball，解压使 `dapDebugServer.js` 落在 `~/.local/opt/js-debug/src/dapDebugServer.js`：
      ```sh
      curl -sL -o js-debug-dap.tar.gz \
        https://github.com/microsoft/vscode-js-debug/releases/download/v1.117.0/js-debug-dap-v1.117.0.tar.gz
      mkdir -p ~/.local/opt && tar -xzf js-debug-dap.tar.gz -C ~/.local/opt
      ```
      将 `v1.117.0` 替换为[发布页面](https://github.com/microsoft/vscode-js-debug/releases)上的最新标签。
   - 通过 `JS_DEBUG_DAP_SERVER=<path-to-dapDebugServer.js>` 指定任意其他位置。
   - 使用 Mason 的 Neovim 用户：`:MasonInstall js-debug-adapter` → 在 `~/.local/share/nvim/mason/packages/js-debug-adapter/js-debug/src/dapDebugServer.js` 处发现。
- 如果 `PATH` 上有 `node`，adapter 会在 `node` 下运行，否则在 omp 宿主（Bun）下运行；`resolveDefaultJsDebugAdapter()` 回退到 `process.execPath`，因此仅 Bun 的环境也受支持。
- 在根和子会话的启动/附加握手期间会自动发送 `configurationDone`，若初始握手未完成，则会在后续请求前惰性发送。
- `startDebugging` 反向请求在同一 TCP 服务器上创建递归子会话；停止的子会话成为线程级 action 的目标。
- `output` 暴露活动会话合并后的 DAP `output` 事件和 `runInTerminal` stdout。DAP 的 stdout/stderr/console 类别不分开；终端启动路径不会将其单独排空的 stderr 添加到此缓存。
- 会话摘要暴露 `needsConfigurationDone`、`parentSessionId` 和 `childSessionIds`。
- 源断点文件路径在缓存和跨树同步之前使用 `path.resolve()` 规范化。
- `evaluate` 默认为 `repl`，因此当 adapter 支持时，该工具可以转发原始调试器命令。
- `disassemble` 先从 `memory_reference` 解析其目标，然后从当前停止会话的 `instructionPointerReference` 解析；两者都不存在时会抛出。
- `RawSseDebugBuffer.recordEvent()` 在有界保留之前递增 `totalEvents`。因此快照显示的保留记录数可能少于观察到的总事件数。
- 原始 SSE 缓冲区监听器故障会被吞掉，以免查看器 bug 破坏捕获。
- `createDebugLogSource()` 从当前进程的日志开始，并按天从新到旧排列其他带 PID 限定/轮转的日志；`loadOlderLogs()` 会在拼接前反转每个请求的片段。
- `clearArtifactCache()` 仅从 30 天未使用的会话中移除已保存的工具输出、其暂存文件及其替换备份。它会检查会话文件夹、每个嵌套 spill 根（spill 根中常规 `<x>.jsonl` 转录旁的 `<x>/`），以及每个 spill 根的 `local/` 子项。它精确比较名称。任何大小写的名为 `local` 的文件夹都绝不会是 spill 根，因此该名称的克隆或子 agent 会保留其输出，而会话的 `local://` 根只丢失其 `<N>.log` spill。它保留所有其他文件，包括转录、子 agent 转录、草稿和 `/btw` 对话。它只移除清理后变空的文件夹。会话年龄使用会话文件夹、其转录以及会话某个 spill 根中直接存放的每个常规转录的最新修改时间（因此恢复的子 agent 或克隆会让整个会话保持新鲜），而非单个输出的年龄。子文件夹只有在某个转录旁才是嵌套 spill 根，且该转录须被 subagent 发现机制（`listSubSessionFiles()`）读取，因此顾问转录（`__advisor.jsonl`、`__advisor.<slug>.jsonl`）或名称包含 `.bak` 的转录不会使其兄弟文件夹成为 spill 根。清理和统计（`getArtifactCacheStats()`）只读取 sessions 文件夹中会话的文件夹，不读取转录头部，也不读取 sessions 文件夹之外的任何内容；在 Windows 上，当 `<session>/local` 达到 180 个字符时，`resolveLocalRoot()` 会将 `local://` 根放在 `%TEMP%/omp-local/<session id>`，保存在那里的已保存工具输出会保留。
- `addDirectoryToArchive()` 使用 `Bun.file(...).text()` 将 artifact 文件作为文本读取。二进制 artifact 内容在报告包中不会按字节精确保留。
- 工具渲染器会为 TUI 预览截断显示输出，但底层文本结果仍包含完整的返回字符串。
- 仅 UI 的 JavaScriptCore 远程调试器在启动后是幂等的，且无法停止，因为 `bun:jsc` 不返回句柄。它只绑定到 `127.0.0.1`；环回就绪探测决定成功，因为在 macOS 上即使套接字已启动，Bun 也可能抛出声称绑定失败的虚假错误。
