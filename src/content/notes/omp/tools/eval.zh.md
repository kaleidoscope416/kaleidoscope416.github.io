---
title: "eval"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/eval'
published: true
---

> 在持久化的语言运行时中执行一个 Python 或 JavaScript 单元。一次工具调用就是一个单元；状态会在后续调用之间保留。

> **注意：** 不要通过 `bash` 调用 `python -c`、`bun -e` 或 `node -e` 来执行临时脚本。`eval` 提供保留状态、丰富的 `print` 渲染、工具/子代理桥接、流式输出、取消以及由 artifact 支持的截断。

## 源码

- 入口与动态 schema：`packages/coding-agent/src/tools/eval.ts`
- 后端启用：`packages/coding-agent/src/tools/eval-backends.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/eval.md`
- 共享契约：`packages/coding-agent/src/eval/backend.ts`、`types.ts`、`executor-base.ts`、`kernel-base.ts`
- 宿主桥接：`packages/coding-agent/src/eval/agent-bridge.ts`、`completion-bridge.ts`、`handle-bridge.ts`、`workpool-bridge.ts`、`judgment-bridge.ts`、`judgment-batch-bridge.ts`、`budget-bridge.ts`
- 文件/百分比命令准备：`packages/coding-agent/src/eval/input.ts`；扩展 prelude：`packages/coding-agent/src/eval/preludes.ts`
- JavaScript：`packages/coding-agent/src/eval/js/`
- Python：`packages/coding-agent/src/eval/py/`
- 输出/截断：`packages/coding-agent/src/tools/streaming-output.ts`
- Python 内部实现：`docs/python-repl.md`

## 输入

params 对象就是一个单元。没有 `cells` 数组、头部解析器、语言嗅探或隐式回退。以单独的工具调用运行增量步骤；每种语言各自保留自己的状态。

| 字段       | 类型           | 必填     | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------- | -------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `language` | `"py" \| "js"` | 是       | 显式后端标记。通常实时 schema 只包含已启用的运行时。                                                                                                                                                                                                                                                                                                                                                                                                          |
| `code`     | `string`       | 是       | 内联代码，或一条独立的 `%load` / `%pip install`（py）/ `%bun add` / `%environment`（js）命令。                                                                                                                                                                                                                                                                                                                                                                |
| `title`    | `string`       | 否       | 简短的转录标签。                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `timeout`  | `number`       | 否       | 活动运行时超时窗口，单位为秒。默认 30；`0` 将其禁用，除非正数 `tools.maxTimeout` 对其设定了上限。非零值会被工具超时策略（`TOOL_TIMEOUTS.eval`：1–3600 秒）和 `tools.maxTimeout` 钳制。提供的值若被改变，会在准入时、执行中以及最终结果与 `details.notice` 中披露为请求值 → 生效值。`timeout` 字段 schema 包含配置的上限。暂停的宿主等待恢复时会获得新的窗口，而不是未使用的剩余时间。 |
| `reset`    | `boolean`      | 否       | 在执行前重新创建该语言的保留运行时。其他语言的运行时不受影响。默认 `false`。                                                                                                                                                                                                                                                                                                                                                                                 |

跨三次调用的示例：

```json
{ "language": "py", "title": "imports", "code": "import json\nfrom pathlib import Path" }
```

```json
{ "language": "py", "title": "load config", "code": "data = json.loads(read('package.json'))\nprint(data)" }
```

```json
{ "language": "py", "title": "reuse state", "code": "print(sorted(data['dependencies']))" }
```

## 脚本与依赖

将可复用的设置保存在文件中，然后加载一次：

```json
{ "language": "py", "code": "%load ./analysis.py" }
```

后续单元会复用它的定义。再次调用 `%load` 会再次执行当前文件；仅编辑文件不会重新加载它。宿主读取该文件（含空格的路径要加引号；支持 `local://` 文件），并以文件名为上下文运行它：Python 设置 `__file__`，将脚本目录加入 `sys.path`，并在 traceback 中报告脚本；JavaScript/TypeScript 从脚本解析相对导入，而 eval 保持自己的工作目录。

Python 依赖通过 `%pip install pillow` 安装：运行器的 pip 魔法命令会为内核自身的解释器运行 `python -m pip`（在没有 pip 的解释器中，例如 `uv venv` 环境，它会先用 `ensurepip` 安装 pip，如果失败且 `PATH` 上有 `uv`，则用 `uv`），在运行期间暂停单元看门狗，并保留内核变量。缺少模块的错误会提醒：发行包名称可能与导入名称不同（`PIL` 属于 `pillow`）。

JavaScript 依赖通过 `%bun add csv-parse` 安装到由 OMP 管理、同一项目中的会话共享的包环境；每个 worker 保留自己的变量。安装不会重启 worker；已导入的模块会保持缓存，直到显式重置。生命周期脚本被禁用；需要原生构建/postinstall 的包必须显式准备。`%environment project` 选择仓库本身用于包/锁文件变更；`%environment managed` 返回 OMP 管理的依赖。该选择会持续用于后续调用，贯穿该 eval 工具。

百分比命令是独立的单元，而不是额外的工具参数；含空格的要求需要加引号。

`%load` 需要本地脚本或带有本地后备文件的内部 URL；远程 HTTP 脚本必须先下载并检查。虚拟 URL 文档不能直接执行。

压缩（compaction）会收到有界的实时内核快照，其中包含环境和成功加载的路径，不包含变量值。在新进程中恢复不会恢复历史内核状态。

## 后端可用性

`resolveEvalBackends(...)` 将设置与环境覆盖结合：

| 标记 | 运行时                               | 设置/默认值     | 环境覆盖              | 附加前提                                                             |
| ---- | ------------------------------------ | --------------- | --------------------- | -------------------------------------------------------------------- |
| `py` | 持久保留的 IPython 风格 Python 内核  | `eval.py=true`  | `PI_PY`               | `PATH` 上有可用 Python 3.8+，或通过 `python.interpreter` 配置         |
| `js` | 持久保留的 Bun worker VM             | `eval.js=true`  | `PI_JS`               | 捆绑的 JS 运行时                                                     |

禁用的运行时会从会话作用域的 wire schema 和模型提示词中移除。在一次确切的 Python 探测失败后，下一个 schema、描述和 prelude 也会省略 `py`；同步 schema 读取永远不会运行探测。成功的显式可用性刷新会恢复 Python，而 PATH、活动环境、cwd 或配置的解释器发生变化会使已发布的快照失效。被取消或受截止时间限制的探测不会确立永久不可用性。显式 Python 调用会重试失败的探测，因此修复后的解释器无需重启即可被采用。

请求不可用的运行时会引发 `ToolError`，带有有界、经过清理的探测原因和补救措施：在 PATH 上提供可用的 Python 3.8+，或设置 `python.interpreter`。该工具永远不会替换为另一种语言。`eval.tools.enabled`（默认关闭）独立控制内核定义的工具以及 `tools` 子代理字段是否被宣传和可用。

`eval.autoProvision=true` 允许首次 `%bun add` 创建受管理的 JavaScript 包环境；将其关闭则需要已有环境或 `%environment project`。包安装会暂停计算看门狗，但有自己十分钟的截止时间，并且仍可取消。

## 输出

`execute()` 返回一个文本内容块加任意图像块。`onUpdate` 在活动单元运行时流式输出其输出和详情，合并间隔为 50 ms。

- 文本是 stdout/stderr（正是 `print` 和尾随表达式回显所写的内容）加上图像尺寸说明，然后是单元 `log()` 行中最新的部分，位于 `log():` 之下（失败和取消的单元也包含），并保持在结果剩余部分留下的内联输出预算内。当预算或单元有界状态事件列表省略了一些行时，该块保留能容纳的最新行，并在前面加一行说明较早的行未显示；如果连该行也放不下，则省略该块。
- 仅图像的成功能报告 `(displayed N image(s); no text output)`；既没有文本也没有 `log()` 行的单元报告 `(no output)`。
- 非零后端退出会附加 `[exit code N]`，将单元标记为 `error`，并设置 `details.isError`。
- 取消返回已捕获的输出或 `[aborted]`，并带有 `details.isError=true`。

`EvalToolDetails`：

- `cells`：单元素 `EvalCellResult[]`，包含 `index`、`title?`、`code`、后端 `language`、`output`、`status`、`durationMs?`、`exitCode?`、`statusEvents?` 和 `views?`。文件支持的单元为显示保留原始 `%load` 命令，而不是复制脚本源码。
- `language`：使用的后端；`languages`：不同后端的列表。它们保留历史上多单元兼容的形态，但当前一次调用只有一个后端。
- `cells[].views`：打印值的漂亮视图，按打印顺序排列，形如 `{ text, view }`，其中 `text` 是该值打印在 `output` 中的精确片段，`view` 是 `table`（数据帧、`console.table`）、`json`（打印超过 80 字符或多行的 dict/list/普通对象）或 `markdown`（带有 `_repr_markdown_` 的 Python 对象）。渲染器会用视图替代匹配的文本；模型只看到文本。每个单元最多保留 16 个视图，JSON 超过 32 KiB 的视图会被丢弃；被丢弃的视图显示为它们的文本。
- `images`：在图像到达时出现在实时更新中；最终图像是内容块。
- `notice`：可选的后端通知。
- `meta`：由 `toolResult(...)` 提供的输出截断/artifact 元数据。
- `async`：当单元被自动后台化为异步任务时出现（`{ state, jobId, type: "eval" }`）。
- `isError`：后端失败或取消时设置。

`mcp_progress` 状态行会在等待中的调用运行时显示 MCP 工具的名称及其最新进度：有总数时显示服务器的消息加 `progress/total`，没有消息时显示裸进度值。一次调用的更新会相互替换，包括在 Eval 自动后台化之后；旧的 MCP 快照可能受状态日志上限限制而被驱逐。内部调用 id 不会显示。

渲染器将调用和结果内联合并，按声明的语言进行语法高亮，将单元视图渲染为表格、JSON 树和 Markdown 以替代其文本，并显示超时/截断元数据。`session.allocateOutputArtifact?.("eval")` 为溢出的输出提供支持；`meta` 中的 `local://N.log` URL 可访问完整捕获内容。

## 专用工具路由（`toolInterceptor`）

`toolInterceptor` 是一个可选启用的路由层（`toolInterceptor.enabled` 默认为 `false`）。启用时，`ExtensionToolWrapper` 会在提示批准前以及执行单元前检查 `toolInterceptor.rules`。匹配的单元会被拒绝，并附上引导消息，将模型重定向到合适的工具。

```yaml
toolInterceptor:
  enabled: true
  rules:
    - tools: [eval]
      suggestedTool: read
      pattern: '\bjson\s*\.\s*loads?\s*\(|\bJSON\s*\.\s*parse\s*\('
      question: "Is this code primarily parsing or filtering JSON that could be queried with the read tool's ?q= selector?"
      message: "Do not use eval to parse JSON; use the read tool with a jq selector."
```

每条规则接受 `tools`（目标工具名称或 `*` 通配符，省略时为所有工具）、可选的 `suggestedTool`（替换工具，必须在会话中处于活动状态）、可选的 `whenPolicy`（`"prompt"` 表示仅在提示时运行，或 `"allow"` 表示仅在已经允许且无需提示时运行）、`pattern`（JavaScript 正则表达式，可作为独立匹配使用，或在与 `question` 配对时作为 0ms 预过滤器）、可选的 `flags`、`question`（由会话 `judge` 模型角色评估的自然语言是/否问题）、可选的 `threshold`（默认 `0.7`）和 `message`。与 `bashInterceptor.patterns` 一样，`toolInterceptor.rules` 支持[路径作用域条目](/notes/omp/settings/#path-scoped-arrays)，并将项目和 `--config` 覆盖规则置于全局规则之前（全局规则未设置时则置于内置 `eval` 规则之前）。由 judge 支持的规则失败时放行；参见[工具拦截器规则](/notes/omp/settings/#tool-interceptor-rules)。

## 执行流程

1. `EvalTool` 根据已启用的语言构建会话特定的 schema。它是 essential、strict、`approval="exec"`，并会等待该批次中较早的写入和 `eval` 调用后再运行，但不会等待其较早的读取或 shell 命令。
2. `execute()` 将 `py/js` 映射到 `python/js`，解析可用性，读取一次文件支持的源码，并将输入包装为渲染器兼容的单元列表。运行时探测受请求超时和 abort signal 限制。JS 后端在取消/后台生命周期内安装请求的包。
3. 它从 `session.getEvalSessionId?.()` 或 `defaultEvalSessionId(session)` 获取保留的执行器 id，分配输出 sink/artifact，并通过 `trackEvalExecution?.(...)` 注册运行。
4. 超时默认为 30 秒。`0` 不创建看门狗。否则，`IdleTimeout` 会与工具和会话 abort signal 结合。
5. Agent/completion handle 等待、`judge()`、判定批次排空、包安装、委托的 `tool.task()`/`tool.wait()` 以及 browser/computer prelude 会暂停看门狗。恢复时会开始全新的超时窗口。计算、输出、状态辅助函数以及普通 `tool.*` 调用（包括报告进度的 MCP 工具）计入超时。
6. 所选后端接收 cwd、保留的会话 id、会话文件、内核所有者、reset 标志、回调和取消信号。
7. 输出块流式进入感知 artifact 的 `OutputSink` 和实时尾部。运行时显示输出被分离为视图、图像和状态通道。
8. 成功、非零退出和取消会被组装为上述结果形态。即使执行失败，输出 sink 也会被最终确定。

## 自动后台化

默认情况下，运行超过 60 秒的 `eval` 单元会返回后台任务 ID，并在同一内核中继续运行。如果单元的 timeout 更早到达，前台窗口会在它之前一秒结束。引导消息也可以提前将单元移到后台。如果达到任务上限，单元会保持在前台。

使用 `wait` 获取任务结果，再依赖它所做的变更。后台化不会延长单元的 timeout。在 print 和 JSON 模式下，关闭 `async.printWake` 会禁用定时后台化，除非该运行使用 `--wait-async`。

后台通知中的截止时间是活动运行时超时，而不是剩余的墙钟时间。Agent 和 completion handle 等待、`judge()`、判定批次排空、包安装、`tool.task()`、`tool.wait()` 以及 browser 和 computer prelude 会暂停 timeout。恢复时会开始新的超时窗口。普通 `tool.*` 调用（包括报告进度的 MCP 调用）不会暂停它。

## 运行时行为

### JavaScript（`js`）

- 以 `js:${sessionId}` 为键的持久 worker VM；`reset` 会重新创建 VM，并会破坏该会话 id 的并发使用者。
- 在 Bun 下运行，并暴露宿主全局对象，包括 `Bun`、`Buffer`、`fetch`、`process`、`require`、`createRequire`、`fs` 和 Web Crypto。
- 顶层 `await` 和裸 `return` 通过异步包装工作。
- 尾随表达式或顶层 `return` 值会像 `console.log` 那样打印。与 Python 一样，其他尾随语句不打印任何内容：赋值（`globalThis.items = items`，或解构 `({ a } = obj)`）、声明、循环或 `if` 块。赋值的 promise 仍会在运行内落定并报告拒绝。带括号的赋值会打印其值，类似 Python 的 `(x := value)`。
- 静态顶层导入和动态导入会通过本地模块加载器重写。本地文件系统导入在单元之间进行缓存失效；裸包和 scheme/URL 导入保持普通缓存身份。
- 被 await 的区域可能与会共享执行器的另一个会话交错；同步代码仍会阻塞 worker 事件循环。

### Python（`py`）

- 保留的内核以 `python:${sessionId}`、规范化的 cwd 和解释器为键。`python.kernelMode="per-call"` 则每次调用创建并关闭一个全新的内核。
- 运行器使用一个持久的 asyncio 事件循环，因此顶层 `await` 可用。`asyncio.run(...)` 也可用：单元会阻塞，而 worker 线程在新的循环上运行协程，因此仅限主线程的 API（例如 `loop.add_signal_handler()`）在其中会失败。中断会取消协程，并且只有在该调用停止后才会落定单元；一秒后仍在运行的协程会在其中被引发 `KeyboardInterrupt`，之后每秒再次如此。该调用的清理永远不会被中断，因此单元也会等待协程通过 `asyncio.to_thread()` 或 `run_in_executor(None, …)` 启动的任务；中断后 5 秒仍在运行的任务会随内核一起结束。
- 运行器替换用于 stdout 的 `builtins.print`：打印的图像（omp image 字典、matplotlib 图、PIL 图像、`_repr_png_`/`_repr_jpeg_` 对象）会作为图像附加，DataFrames/Series、Markdown 对象以及大型 dict/list/tuple 会添加视图。非 `None` 的尾随表达式会以同样方式打印其 `repr`。
- 交互式 stdin 会以 `[stdin unsupported]` 拒绝。
- 同步块使用带复制 ContextVar 的默认执行器；Python 字节码仍会在 GIL 上争用。

## Prelude 辅助函数

所有已启用的运行时在语言允许的范围内暴露等价的辅助函数：

- `print(...)`（Python）/ `print(...)` 和 `console.*`（JS）
- `read(path, offset?, limit?)`、`write(path, content)`、`env(...)`、`output(...)`
- `tool.<name>(args)` 用于普通会话工具调用（在两种运行时中都是异步的：`await tool.read({...})`）。在 JS eval 单元中，`tool.<name>(args, { signal })` 接收一个 `AbortSignal`：中止它只会在宿主上取消该调用（运行中的 `bash` 命令会被杀死），而单元及其其他调用继续执行。即使宿主工具仍在停止或忽略取消，该调用也会立即以信号的 `reason` 拒绝；运行本身仍只在该工具完成后结束。已中止的信号会立即以其 `reason` 拒绝，而不启动调用。由浏览器标签页、进程内 browser 和 computer 运行时运行的单元只遵守那个已中止检查；稍后中止不会取消它们的宿主调用。
- `@tool` / `tool(fn, {...})` 用于为子代理定义内核本地工具（`eval.tools.enabled`，默认关闭）
- `judge(...)`、`judge_batch(...)`（Python）/ `judgeBatch(...)`（JS）、`completion(...)`
- `wait(...)` 用于 agent/completion handle
- `agent(...)`、`workpool(...)`（允许生成时）
- `log(message)`、`phase(title)`、`budget`

JS 辅助函数是异步的；Python 文件辅助函数是同步的，而 `tool.<name>()` 是协程。`read()` 将非 `local://` scheme 委托给已注册的 read 工具，通过注入的 roots 解析 `local://`，并相对于 cwd 读取常规路径。`read("local://N.log")` 会像任何其他 `local://` 文件一样通过注入的 `local` root 读取 spill，`offset`/`limit` 选择行；没有 artifact 特例。`write()` 接受常规路径和 `local://` 路径，但拒绝其他协议 URL。文本写入经过宿主，宿主将它们记录为 `eval` 写入，以便 `commit.draft()` 将其归因于 agent；JS 二进制数据原地写入，不记录日志。

prelude 列出接受的会话工具名称，包括无歧义的 wire 别名，例如 `tool.apply_patch({ input: "..." })` 对应于处于 apply-patch 模式的已启用 `edit` 工具。精确注册的名称会遮蔽别名；有歧义的别名不可用。规范调用和 wire 调用都会检查所解析工具的启用状态，并使用其普通的审批/ACP 门。

桥接限制和记录使用解析后的规范工具，而不是请求的 wire 拼写。`checkpoint`、`rewind` 和 `yield`（包括其别名）会被省略并拒绝，因为它们的会话变更或任务完成需要直接的工具事件。通过 `sh()` 从单元到达的工具命令对 `checkpoint`、`rewind` 和 `yield` 会以相同的直接工具诊断被拒绝；模型自己的 `bash` 调用所运行的命令不受影响，包括单元通过 `tool.task` 启动的子代理的命令。`todo` 的别名保留分支持久性，`task`/`wait` 的别名会像其规范调用一样暂停单元看门狗。

打印图像或图会将其附加到结果中，供模型和用户查看。打印的数据帧、`console.table`、Markdown 对象以及大型结构值也会为用户携带漂亮视图；模型看到的是打印文本。

已启用的扩展 prelude 会添加全局对象（例如 `browser`），其文档位于 `help://eval/<name>`。它们的宿主调用会针对实时会话解析审批和可用性；禁用 prelude 也会阻止先前捕获的函数保留宿主访问权限。

### `judge()` 与判定批次

`await judge(state, questions)` 返回以问题 id 为键的答案。State 是非空字符串、JSON 对象或 JSON 数组。问题具有 `type: "choice"`、`"bool"` 或 `"score"` 加上非空的 `instructions`：choice 需要至少两个 label/rubric 条目；score 需要至少两个有序级别描述；bool 在 `.bool` 中返回概率，而不是布尔值。会话的 `judge` 角色解析后端。

对于许多 state，Python 的 `await judge_batch(states, questions, concurrency=32, retries=1, min_ok=1, intent=None)` 或 JS 的 `await judgeBatch(states, questions, { concurrency?, retries?, minOk?, intent? })` 会创建一个宿主拥有的批次。States 是列表/数组（索引键）或带键对象。`await b.drain(...)` 拉取新落定的 `(key, item)` 对，包含 `item.answers` 或 `item.error`；Python 直接接收 `timeout`，JS 接收 `{ timeout }`。条目失败会被保留，而整体运行失败会在排空游标耗尽后引发。`status()`、`results()`、`failed()`、`cancel()` 和 `close()` 用于检查/控制批次。批次的生命周期超过单元和内核重置；`judge_batch.attach(id)` / `judgeBatch.attach(id)` 会重新连接一个所属会话，直到关闭或所有者销毁。completion 和判定请求共享一个进程范围的 32 请求信号量。

完整的辅助函数参考是 `help://eval/judge`。

### MCP 结构化结果

MCP 调用返回一个带有 `text` 和 MCP 特定 `details` 的对象。当服务器提供
`structuredContent` 时，它以 `details.structuredContent` 的形式可用：

```js
const result = await tool.mcp__example_page({});
if (result.hasError) throw new Error(result.text);
const page = result.details.structuredContent;
if (page === undefined) throw new Error("Server did not return structured data");
console.log(page.next_cursor);
```

Python 调用者使用 `result["details"].get("structuredContent")`。当服务器没有提供结构化结果时，该属性不存在；OMP 不会从看起来像 JSON 的文本中推断它。错误结果也可能携带结构化数据，因此在将载荷视为成功结果之前先检查 `hasError`。

`text` 仍然是面向模型的渲染，包括任何 JSON 回显和输出截断通知。截断不会裁剪 `details.structuredContent`：即使渲染溢出，代码仍会收到完整的服务器提供对象。对大型数据使用服务器端分页/界限，并只打印模型需要的字段。该对象不会根据服务器的输出 schema 进行验证，也不会被视为可信。普通工具保持其现有返回形态，包括仅文本且无 details 的结果的裸字符串。

### `completion()`

无状态、无工具的单次模型调用，立即返回一个 `CompletionHandle`：

- JS：`completion(prompt, { model?, system?, schema? })`；Python：使用 `model`、`system` 和 `schema` 的关键字形式。
- `model`：`"smol"`、`"default"` 或 `"slow"` 层级；默认是活动/默认层级。
- 对于 `"slow"` 层级，配置的角色选择器会尊重显式具体 effort 后缀，包括 `:max` 和 `:off`；`:max` 会被钳制到目标模型支持的级别。裸、`:auto` 和 `:inherit` 主选择器保持层级默认行为，包括为根回退模型重新计算默认值。带有显式具体或 `:off` 主 effort 时，裸和 `:auto` 根回退会继承该生效设置，并为它们的模型钳制它。嵌套回退会继承其直接父候选的生效设置。显式具体 effort 或 `:off` 回退后缀会覆盖继承。`"smol"` 和 `"default"` 保持其现有的 provider-option 行为。
- Effort 提取遵循共享选择器语法：严格后缀（例如 `:low` 和 `:off`）优先，即使模型匹配在精确模型 ID 中保留该后缀。字面 ID 保护适用于有歧义的 `:max` 和 `:auto` 后缀，provider 和模型 ID 匹配不区分大小写。
- `attempts` 按顺序列出到目前为止尝试过的回退候选，而不等待：JS 使用 `await handle.attempts()`，Python 使用 `handle.attempts`。每个条目是 `{ model, effort, outcome, error? }`：`effort` 是发送的推理 effort（`"off"` = 禁用，`null` = provider 默认）；`outcome` 是 `running`、`no-credentials`、`succeeded`、`failed` 或 `cancelled`。`succeeded` 条目就是回答的模型。
- `schema`：用于合成 `respond` 工具的 JSON Schema；随后 `.wait()` 返回解析后的数据。
- 未解析的层级和无效参数会使 handle 分配失败；JS 的立即挂起 handle 包装器在被 await/使用时暴露该拒绝。缺少凭据、错误/中止停止、空输出和无效结构化输出会从 `.wait()` 浮现。
- Handle 是进程本地的，由调用 agent 拥有，并在落定 30 分钟后（或所有者会话结束时）被驱逐。

### `agent()`

注册一个后台子代理任务，并立即返回一个 `AgentHandle`：

- JS：`await agent(prompt, { agent?, label?, schema?, schemaMode?, isolated?, apply?, merge?, tools?, model? })`；Python 使用关键字参数（`schema_mode`）。
- 预检（生成策略、未知 agent、`task.maxRecursionDepth`、硬轮次预算、plan-mode 隔离控制、未知 `tools` 名称）会使 handle 分配失败；Python 直接引发，JS 的挂起 handle 在被 await/使用时拒绝。执行失败会从 `.wait()` 浮现。
- `agent` 默认来自当前生成策略；`model` 是[逐调用模型](/notes/omp/task-agent-discovery/#per-call-model)：一个精确的、由操作者批准的 `provider/model-id[@upstream][:level]`，在 `task.perCallModel` 为 `eval` 或 `on` 时被接受，对于带有 `task.agentModelOverrides` 条目的 agent 或带层级标签的 `^provider/model:level` 提及 agent 则被拒绝。`@upstream` 固定聚合器路由，并且是模型身份的一部分。workpool 将其应用于每个 worker 的第一轮（包括每个新 worker）；后续轮次复用该会话。`schema` 覆盖 agent/会话 schema；`schemaMode`/`schema_mode` 选择 `permissive` 或 `strict`。
- `isolated` 请求隔离。`apply` 控制是否集成捕获的变更；`merge=false` 选择 patch 模式，而普通设置控制 branch 模式。
- `tools`：子代理可调用的内核定义工具名称（见下文）；每次调用都在调用者的内核内执行。
- Handle 表面：`.id`、`.agent`、`.handle`（`agent://<id>`）、`.status`、`.done()`、`.wait(timeout?)`、`.send(message)`、`.cancel()`、`.output()`。Python handle 可 await；JavaScript 使用 `await handle.wait()`。
- 该任务是调用 agent 拥有的普通异步任务：未等待的结果会像后台化的 `task` 一样自动投递，而 handle 的 `.wait()` 会消费该投递，因此不会重放。Eval 子代理会保持存活（通过 `write agent://<id>` 发消息，在 `history://<id>` 读取转录），并像每个子代理一样获得自己的 eval 执行器。

### `wait()`

`wait(handles, timeout=None, raise_errors=True)`（JS：`wait(handles, { timeout, raiseErrors })`）阻塞直到列出的每个 agent/completion handle 落定，并按输入顺序返回它们的值。在 `timeout` 后仍在运行的 handle 会引发 `TimeoutError`；失败或取消的 handle 会引发其错误，或者——当 `raise_errors=False` 时——作为错误对象放回其槽位。等待会暂停单元看门狗；涉及 agent 的等待会将破坏性运行时中止推迟到宿主等待展开之后。中止会取消被等待的 handle，并等待它们落定。

### `workpool()`

`workpool(agent=None, name=None, context=None, tools=None, model=None, fresh_agents=None)`（JS：`freshAgents`）创建一个由实时 `task.maxConcurrency` 限制的保持存活子代理池：

- `.push(*items)` 返回条目 id（`<pool>#<seq>`）。条目会送往上下文使用量最低的空闲 worker，在池还有容量时生成新 worker，或按轮询方式排队到忙碌的 worker 上，并在该 worker 的轮次结束时作为一批交付。`eval.workpool.freshAgents=true` 则会在容量释放时为每个条目排队一个新 agent，因此每个条目都会获得新上下文，且不会发生后续批处理。`fresh_agents`（JS `freshAgents`）为单个池覆盖该设置；省略时，池在创建时读取该设置，并在其生命周期内保持该策略。
- Worker 通过 `yield({ key: <1-based number>, data: {...} })` 或 `yield({ key, error })` 分别提交每个批次条目；每个响应会命名剩余键，最后一个键会自动结束轮次。
- 池名称既是其聚合异步任务 id，也是其标签。第一次完整的排空会落定并关闭池；为另一个阶段创建一个新的具名池。聚合结果会自动投递一次，同时内部批次任务会被消费。
- 完全被阻塞？离开 eval 并调用零参数 `wait` 工具。结果会自动投递；绝不要轮询。没有 `pool.wait()`，因此内核保持空闲以服务 `@tool` 调用。
- `.status()` 报告 worker/条目计数和上下文使用量；`.peek()` 返回非消耗性的 `{ batches, pending }` 快照；`.close()` 丢弃仍排队的条目。池是进程本地的；重启后，它们的 worker 仍作为停放的保持存活 agent，可通过 `write agent://<id>` 到达。

### 内核定义的工具（`@tool` / `tool(fn)`）

启用 `eval.tools.enabled`（默认关闭）时，单元可以将函数变成其他 agent 可调用的工具：

- Python：`@tool` / `@tool(name=..., description=...)`；JSON Schema 从类型提示（`str`、`int`、`float`、`bool`、`list[...]`、`dict[...]`、`Literal`、`Optional`、`Annotated[T, "description"]`）和默认值推断；仅位置参数被拒绝。异步函数会被 await。
- JS：`tool(fn, { name?, description?, parameters? })`；`fn` 接收一个 args 对象。
- `tool.defined()` 列出名称；`tool.undefine(name)` 移除一个。重新定义会替换。
- 消费者：`task` 条目的 `tools`、`agent(tools=...)`、`workpool(tools=...)`。宿主针对保留的 Python 和 JS 内核解析名称（同时在两者中定义的名称是错误），并将每个工具暴露为子会话的 essential 自定义工具。调用在专用运行器线程（Python）或 worker 的运行上下文内（JS）执行，因此阻塞在 `wait()` 中的父单元仍能服务它们（Windows 上的 Python 除外；见下文）。异步 Python 工具都在一个共享工具事件循环上运行（不是单元循环），因此模块级 `asyncio.Lock()` 可以串行化来自多个子代理的并发调用；放弃的调用者（中断、取消）会取消其异步调用的协程，而同步工具会运行至完成。引发异常的工具会向调用者报告错误；内核继续运行。未运行的内核会产生错误结果。
- 未知名称会使 `task`/`agent()` 调用同步失败；plan mode 完全拒绝 `tools`。
- Windows：Python 内核只在单元之间读取请求（因此原生扩展导入不会与并发的 stdin 读取死锁），所以它在任何 Python 单元运行期间无法服务其内核定义的工具。此时发起的请求会立即失败而不是等待：从运行中的单元传递的 `tools`（`tool.task()`、`agent()`、`workpool()`），以及单元正在 `wait()` 的子代理的调用。这也适用于单元停在 `await` 或自动后台化时：直到该单元完成，其他调用者无法使用其 Python 内核定义的工具。从面向模型的 `task` 工具传递 `tools`，并让单元完成后再让子代理调用 Python 内核定义的工具。

## 副作用与取消

- Prelude 辅助函数可能读写文件并调用任意已注册工具；JS 暴露具备网络能力的 `fetch`。
- Python 使用保留的子进程内核，通过帧式本地 IPC 通信。JavaScript 使用隔离的子进程，并以 Bun Worker 作为回退；如果两者都启动失败，调用会失败，而不会在宿主线程上执行代码。
- 保留的运行时没有心跳或空闲计时器；它们会在调用之间存活，直到重置、所有者销毁（`EvalRunner.disposeKernels()` 在 `packages/coding-agent/src/session/eval-runner.ts` 中以 `kernelOwnerId` 为键调用 `disposeKernelSessionsByOwner` 和 `disposeVmContextsByOwner`）或进程退出。
- 取消在需要时是破坏性的：JS 终止其 worker；受管理的内核会中断并可能升级为关闭。重置同样会对共享该后端会话的并发工作具有破坏性。
- 在单元之间死亡的保留运行时（崩溃、被杀、内存不足，或结束它的取消/超时）会在下一次调用时被替换；在替换后的第一个单元上会以 `[Python kernel restarted; earlier state gone]`（JavaScript 为 `JS worker`）开始，每个替换只出现一次。`reset` 或所有者销毁不会给出通知。
- Eval 驱动的 `agent()` 子代理会保持注册为保持存活的 agent；所有者拆除会取消它们的任务、释放 completion handle/判定批次，并关闭所有者的工作池。

## 限制与错误

- 默认超时：30 秒；`0` 禁用它，除非正数 `tools.maxTimeout` 对其设限。非零超时通过 `clampTimeout("eval", ..., tools.maxTimeout)` 钳制。
- 输出 sink 默认窗口：50 KiB（`DEFAULT_MAX_BYTES`）；实时尾部：100 KiB；截断辅助函数上限为 3000 行。
- 每个单元最多保留 16 个视图，每个视图最多 32 KiB JSON；更大或超出的视图会显示为其打印文本。
- 转录预览默认 10 行。
- Eval 子代理生成遵循 `task.maxRecursionDepth`（默认 `1`；负值允许无限深度）。每个 `workpool()` 将其自己的存活 worker 上限设为 `task.maxConcurrency`（默认 32，`0` 无上限）。`agent()` 不占用 `task.maxConcurrency` 槽位：每个 handle 都是运行中的后台任务，会计入会话范围的 `async.maxJobs` 上限（默认值和最大值均为 100），与会话中的每个其他后台任务共享，包括异步 `bash`、异步 `task` 生成、`workpool()` 池以及嵌套子代理的任务。一旦该上限已满，`agent()` 会以 `Background job limit reached` 失败。completion/判定请求有自己的固定 32 请求上限。
- 格式错误的参数是 schema 错误；不可用/禁用的后端和缺失会话是 `ToolError`。
- 运行时异常会成为后端输出并带有非零退出。交互式 stdin 是错误。输出截断不会使调用失败。
- 未捕获的 JavaScript 错误会打印其消息以及单元、它发送到页面或 worker 的函数、以及它导入的模块的栈帧；位于单元工作目录之外 omp 安装树中的栈帧、已安装的 `@oh-my-pi` 包和引擎内部实现会被替换为一行计数。项目依赖若位于单元工作目录下则保持可见，即使存在项目本地的 omp 安装，包括也被 omp 使用的依赖：共享的依赖路径不能识别是谁导入了它。错误的 `stack` 保留每个栈帧，因此 `catch (e) { print(e.stack) }` 会显示它们。
- 未处理的 JavaScript promise 拒绝会在单元运行期间使其失败。归因于已结束单元的拒绝会保留内核状态，并在下一个单元输出开头出现一次，附带其原始单元和错误栈；桥接调用错误包含工具名称或 prelude 动作（例如 `browser.call`）。下一个单元最多显示十个延迟错误，并统计任何额外的拒绝。
- 死亡的保留受管理内核可能由其后端执行器替换，且该调用可能重试一次。

## 注释

- 一次调用就是一个单元。使用单独的调用来利用持久性，并只重新运行失败的步骤。
- 状态按语言隔离；重置 Python 不会重置 JS。
- 当前的 schema 标记只有 `py` 和 `js`；长语言名称是渲染器/审批格式化的别名，不是 wire 值。
- 原先的多单元 `cells` 载荷、`*** Cell` 解析器、嗅探回退以及受限的 `eval.lark` 语法已被移除。
- 每个 agent 会话（包括 `task`、`agent()`、workpool 和 vibe 子代理）都拥有私有的 eval 执行器 id；子代理永远不会继承其父级的内核或 VM 状态。
