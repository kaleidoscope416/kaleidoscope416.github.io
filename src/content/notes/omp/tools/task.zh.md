---
title: "task"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/task'
published: true
---

> 启动子代理——每次调用启动一个，或每次调用提交一个 `tasks[]` 批次（`task.batch`，默认开启）。普通启动在后台运行。执行模式按项决定：某个项的自定义代理类型声明了 `blocking: true` 时，该项会内联运行，而同一次调用中非阻塞的项仍会作为后台任务启动。目前没有内置代理声明 `blocking: true`。

## 来源

- 入口：`packages/coding-agent/src/task/index.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/task.md`
- 关键协作者：
   - `packages/coding-agent/src/task/types.ts` —— 动态 schema、代理定义、输出上限。
   - `packages/coding-agent/src/ui/tools/task.tsx` / `packages/coding-agent/src/task/task-details.ts` —— 进度/结果渲染与工具详情类型。
   - `packages/coding-agent/src/task/structured-subagent.ts` —— 共享任务/eval 预检、模型/schema 策略、产物保留、执行。
   - `packages/coding-agent/src/task/isolation-runner.ts` —— 隔离捕获、合并、恢复与生命周期归属。
   - `packages/coding-agent/src/task/eval-tools.ts` —— 向子代理暴露父内核工具。
   - `packages/coding-agent/src/task/discovery.ts` —— 发现项目/用户/插件/内置代理。
   - `packages/coding-agent/src/task/agents.ts` —— 内置代理定义与 frontmatter 解析。
   - `packages/coding-agent/src/task/executor.ts` —— 创建子会话、运行子代理、收集输出、把完成的会话交给生命周期管理器。
   - `packages/coding-agent/src/thread/` —— 子代理工作线程：工作线程池（`subagent-worker.ts`）、主线程↔工作线程 RPC（`rpc.ts`）、运行路由（`executor-routing.ts`）、工作线程归属会话的主线程镜像（`remote-agent-session.ts`），以及每个共享主线程服务一个桥接器（`services/`）。
   - `packages/coding-agent/src/registry/agent-lifecycle.ts` —— 已完成子代理的空闲 TTL 挂起与复活。
   - `packages/coding-agent/src/registry/agent-registry.ts` —— 进程全局的代理目录（`running | idle | parked | aborted`）。
   - `packages/coding-agent/src/async/job-manager.ts` —— 后台任务注册、进度与结果投递。
   - `packages/coding-agent/src/task/parallel.ts` —— 用于会话级并发上限的 `Semaphore`。
   - `@oh-my-pi/pi-natives`（`crates/iso`）—— 隔离 PAL：`isoResolve` / `isoStart` / `isoStop` 后端解析与回退。
   - `packages/coding-agent/src/task/worktree.ts` —— 隔离后端映射（`parseIsolationBackend`）与生命周期（`ensureIsolation`/`cleanupIsolation`）、补丁捕获、分支合并。
   - `packages/coding-agent/src/task/output-manager.ts` —— 会话级 `agent://` id 分配。
   - `packages/coding-agent/src/task/name-generator.ts` —— 默认的 AdjectiveNoun 代理 id。
   - `packages/coding-agent/src/internal-urls/agent-protocol.ts` —— 将 `agent://<id>` 解析为已保存的子代理输出。
   - `packages/coding-agent/src/internal-urls/history-protocol.ts` —— 将 `history://<id>` 解析为简洁的对话记录。
   - `packages/coding-agent/src/tools/index.ts` —— 工具注册与递归深度门控。
   - `packages/coding-agent/src/sdk.ts` —— 子会话路由/工具接线以及每个子代理的 `AgentOutputManager`。
   - `docs/task-agent-discovery.md` —— 更深入的发现与优先级说明。

## 输入

传输层 schema 会随 `task.batch`（默认开启）切换形状。一个工作单元为 `{ name?, agent?, model?, task, solutionSpace, effort?, outputSchema?, schemaMode?, tools?, isolated? }`。仅当 `task.isolation.enabled` 为 true **且 plan mode 已禁用**时才存在 `isolated`；`effort` 需要 `task.enableEffort=true`（默认关闭），`tools` 需要 `eval.tools.enabled`（默认关闭）。

`task.steps`（默认关闭）会在传输层 schema 和工具描述中把 `task` 替换为 `steps: string[]`，两种形状均如此：模型只能看到二者之一。运行时接受其中任意一种（内部调用方、过期对话记录），但会拒绝同时携带两者的项。

- **批次形状**（`task.batch` 开启）：`{ context, tasks: item[] }` —— 每项一个子代理，全部在同一扇出规则下运行；没有顶层 agent 字段。`context` **必填**，作为共享背景渲染进每个启动的子代理系统提示词（`CONTEXT` 节）；`agent`、`outputSchema` 和 `schemaMode` 按项设置。仅当对应设置启用时才添加 `effort`；`isolated` 还要求 plan mode 已禁用。
- **扁平形状**（`task.batch` 关闭）：`{ ...item }` —— 每次调用恰好启动一个。共享背景放入 `local://` 文件（例如 `local://ctx.md`），由每个启动项的 `task` 引用；子代理共享父级的 `local://` 根。

| 字段           | 类型                                                                                    | 必填                              | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `context`       | `string`                                                                                | 是（批次）                           | 通过子代理系统提示词前置到本次调用每个启动项的共享背景。当 `task.batch` 关闭时拒绝。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `tasks`         | `array`                                                                                 | 是（批次）                           | 每个子代理一个任务项。提供的名称在本次调用内必须唯一（不区分大小写）。当 `task.batch` 关闭时拒绝。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `name`          | `string`                                                                                | 否                                    | 稳定的代理名称 —— 会成为注册表/IRC id。提示词要求 CamelCase、最多 32 个字符；传输层 schema 只要求是字符串。默认使用生成的 AdjectiveNoun 名称，并由 `AgentOutputManager` 在会话内保证唯一。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                                                                                                                                                                                                                                      |
| `agent`         | `string`                                                                                | 否                                    | 运行此项的代理类型（例如 `scout`）。默认为启动策略的默认代理（通常为 `task`）；同一次批次调用中的各项可以使用不同代理类型。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                                                                                                                                                                                                                                                                                                 |
| `model`         | `string`                                                                                | 否                                    | 按次调用的模型：一个精确的 `provider/model-id[@upstream][:level]`，仅当 `task.perCallModel` 为 `on` 且属于操作者批准的模型时才被接受；否则调用会在预检阶段失败（见[按次调用的 `model`](/notes/omp/task-agent-discovery/#per-call-model)）。`@upstream` 是仅限聚合器的路由固定项，属于模型身份的一部分。仅当 `task.perCallModel` 为 `on` 时才出现在 schema 中；未公布的 `model` 仍会进入预检而不是被丢弃。空字符串视为省略。批次形状中是项字段，扁平形状中是顶层字段。 |
| `task`          | `string`                                                                                | 是，除非 `task.steps` 开启        | 完整、自包含的指令。去除首尾空白后为空会被拒绝。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `steps`         | `string[]`                                                                              | 是，当 `task.steps` 开启时          | 取代 `task`：一个子代理的有序阶段，每个阶段都非空。第一个是初始提示词；后续每个阶段在前一个阶段交付后发送（终止性 `yield`，或在没有 `yield` 时的最终消息）。超过 `MAX_STEPS`（4）个步骤会共享提示词，较早的提示词获得额外份额（5 → 2-1-1-1）。子代理为每个较早提示词交付的内容会作为 IRC 进度备注到达其启动者（忙碌的启动者在下个步骤边界读取，空闲的启动者会被唤醒，`wait` 保持等待）；最后一个提示词的结果就是此次启动的结果。失败的 `yield` 或预算停止会提前结束链条。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                                                                                                                  |
| `solutionSpace` | `string`                                                                                | 是                                   | 子代理问题的开放程度：修复或设计是否已给出，或哪些成因或设计仍未确定（例如 `one fix: rename, names given`；`deadlock cause open, no repro`）。工作量大小不会扩大它。它会随子代理的第一个提示词进入 `auto` 思考分类器，作为唯一输入——判定器看到的是此字段，而不是 `task` 文本；当子代理的思考选择器不是 `auto` 或 `effort` 覆盖它时忽略。空白或缺失的值会回退为对 `task` 文本分类：schema 将其公布为必填，但工具宽松的参数校验仍会启动一个省略它的调用。批次形状中是项字段，扁平形状中是顶层字段。            |
| `effort`        | `"lo" \| "med" \| "hi"`                                                                 | 否                                    | 仅在 `task.enableEffort=true` 时存在。每次启动的思考强度，映射到所解析模型支持的范围（其最高支持的最低/中间/最高级别，例如 `high`/`xhigh`/`max`），然后受 `task.maxEffort` 和最长的匹配 `task.maxEffortByModel` 键限制。覆盖代理的默认选择器，包括 `auto`，但有以下例外：标签指定了级别的提及代理，以及带显式 `:level` 的按次调用 `model`，二者都会忽略它；省略它会保留代理配置的选择器——只有配置为 `auto` 的代理（例如内置的 `task`）才按提示词自动分类；`scout`/`sonic` 配置为 `medium`。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                              |
| `outputSchema`  | JSON Schema（粗粒度传输校验层为 `object \| boolean \| string \| null`） | 否                                    | 调用特定的结构化输出契约。优先于代理 frontmatter 的 `output` 和继承的父会话 schema。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `schemaMode`    | `"permissive" \| "strict"`                                                              | 否                                    | 有效输出 schema 的校验模式。覆盖父会话的模式并默认沿用父会话模式（父会话未设置时为 `permissive`；CLI `--output-schema` 运行设置 `strict`）。schema 重试耗尽后，`permissive` 模式可以带警告接受无效载荷；`strict` 模式失败。无效的调用方 schema 在任一模式下都会预检失败。                                                                                                                                                                                                                                                                                  |
| `tools`         | `string[]`                                                                              | 否                                    | 已在父级 Python 或 JS eval 内核中定义的具名工具。当 `eval.tools.enabled=true` 时存在；子代理调用会在父内核中执行，而不是子代理自己的内核。在 plan mode 中拒绝。批次形状中是项字段，扁平形状中是顶层字段。                                                                                                                                                                                                                                                                                                                                                                                       |
| `isolated`      | `boolean`                                                                               | 否                                    | 在隔离工作区中运行并捕获补丁/分支变更。仅当 `task.isolation.enabled` 为 true 且 plan mode 已禁用时存在。保持存活的 task 代理在空闲/挂起转换期间保留其工作区并可被复活；释放时捕获最终变更并清理工作区。                                                                                                                                                                                                                                                                                                                                 |

没有传输层 label 字段：TUI/注册表中显示的单行 UI 标签由轻量/title 模型根据 `task` 文本自动生成（发出后不等待结果），因此调用方从不提供它。

当 `task.steps` 开启时，项形如 `{ "name": "Implement", "steps": ["Add the parser in src/parse.ts.", "Wire it into the CLI.", "Cover both with tests."], "solutionSpace": "…" }`。每个步骤的文本到达子代理时会去除首尾空白、使用 LF 行尾，并保留内部空白。运行会把发送的提示词记录为 `task-steps` 会话条目，因此 `omp --restore` 会为恢复其中断回合的子代理补发其尚未完成的提示词。

用户可以在输入框中用 `^` 标记模型。由此产生的会话本地伪名 `m1`、`m2`……可作为 `agent` 被 task、eval 的 `agent()` 和 `workpool()` 接受；每个伪名都使用固定的内置 task 模板，并固定到被标记的选择器。`^provider/model:level` 标签还会设置代理的初始强度，`effort` 提示不会覆盖它。不带级别的用户标记 `^provider/model` 代理允许其标记的模型用于按次选择，但受 `task.perCallModelAllow` 约束；对带级别标签的代理指定按次调用 `model` 会产生冲突错误。有关持久化、边界与优先级，见[用户标记的模型代理](/notes/omp/task-agent-discovery/#user-tagged-model-agents)。

当某个界面启用按次选择时，task/eval 工具描述会列出操作者设置和收窄允许列表中的已批准角色模型；项目设置永远不能添加模型，只能收窄列表。

运行时保持宽松：即使 `task.batch` 开启，也接受扁平形状（内部调用方如提交流程的 `analyze_files`，以及过期对话记录）。模型始终只看到一种形状。

批次调用会拒绝顶层 `agent`，而不是静默丢弃专家选择器并启动默认代理。选择 `reviewer`、`scout` 或自定义代理时，请把 `agent` 放在每个 `tasks[]` 项上；代理名称不会从任务文本推断。

不存在旧式的按次调用 `schema` 参数。请使用 `outputSchema` 和可选的 `schemaMode`；缺省时，结构化输出回退到代理定义的 `output` frontmatter，再回退到继承的父会话 schema。

## 输出

工具返回一个文本块外加 `details: TaskToolDetails`。

分步启动的 `assignment`（位于 `details.progress` 项和 `details.results` 条目上）会把每个步骤列为一个 Markdown 简报；`task` 是初始提示词，只携带第一步。

Task 工具描述提供投递规则：结果自动投递，被阻塞的调用方可以在工具处于活动状态时使用 `wait`，并且 `completed` 结果所声称的产物未经核实。任务生命周期参考（`read proc://<id>` 在不消耗投递的情况下检查，`write proc://<id>/kill` 取消，结果和任务 ID 的存活时间，对等消息启用时使用 `write agent://<id>`）只附带在每个 `TaskTool` 实例的首次启动结果上；之后的确认不会重复它。

替换 `task` 的扩展会在其描述中继承这份指导（原生工具的 `delegationGuidance`），用于通过 `ctx.invokeTool` 委托的调用，同时保留自己的调用说明和输入 schema。

后台响应：

- `content`：``Spawned agent `<id>` (job `<jobId>`).``（会话首次启动的结果会继续附带任务生命周期参考）。批次调用则返回 `Spawned N background agents using <agent types>. ...`（按项代理类型去重并以逗号连接），并列出每个代理的 `- `<id>`(job`<jobId>`)`。
- `details`：`{ projectAgentsDir, results, totalDurationMs, progress: [<AgentProgress per spawn>], async: { state, jobId, type: "task" } }`。调用保留一个共享的 `progress[]` 快照；`async.jobId` 是第一个启动的任务，`async.state` 聚合所有异步启动项（在每个任务都落定前为 "running"，任一次启动失败则为 "failed"）——调用返回前已落定的任务会立即反映出来。混合调用的 `results` 携带阻塞启动项的内联 `SingleResult`（纯后台调用返回 `results: []`）。
- 实时进度通过 `onUpdate(...)` 流式写入同一工具块；最终结果以异步结果注入的形式到达。非隔离完成项在消息功能启用时会获得空闲/后续提示。可恢复的中止代理会获得恢复提示；隔离运行则指向对话记录。尽管下文描述了保留工作区的生命周期，当前的 `task-follow-up.md` 模板仍将隔离运行标为不可恢复。

已落定响应（阻塞项或已完成的后台任务）：

- `content`：由 `packages/coding-agent/src/prompts/tools/task-summary.md` 渲染的摘要；不超过 11500 个字符的输出会完整内联，更长输出显示 5000 字符预览，并由 `agent://<id>` 保存完整输出。同步批次会串联各启动项的摘要。
- `details.results`：每次启动一个 `SingleResult`；填充 `usage`、`outputPaths`（同步批次中跨启动项聚合）。

`SingleResult` 包含：

- 身份：`index`、`id`、`agent`、`agentSource`、`task`、`description`、可选的 `assignment`（内部载荷名称；传输字段为 `name`/`agent`/`task`）
- 状态：`exitCode`、可选的 `error`、可选的 `aborted`、可选的 `abortReason`、可选的 `retryFailure`
- 输出：`output`、`stderr`、`truncated`、`durationMs`、`tokens`、`requests`、可选的 `contextTokens`/`contextWindow`、`usage`
- 模型：可选的 `modelOverride`、`modelRole`、`resolvedModel`、`resolvedModelIdentity`、`resolvedThinkingLevel`、`resolvedModelIsFallback`、`resolvedModelRoute`、`advisor`
- 结构化结果：可选的 `structuredOutput`，包含 schema 来源/模式、校验状态、解析后的 `data` 以及校验 `error`
- 产物元数据：`outputPath?`、`isolated?`、`patchPath?`、`hasRootChanges?`、`branchName?`、`branchBaseSha?`、`nestedPatches?`、`nestedPatchPaths?`、`outputMeta?`
- 提取的工具数据：来自已注册子进程工具处理器（例如 `yield`）的 `extractedToolData?`

产物与旁路通道：

- 每个拥有产物目录的子代理都会写入 `<id>.md`；`agent://<id>` 解析到该文件。
- 包含 `data` 值的结构化载荷还会写入 `<id>.json`，即使 schema 无效也如此。JSON 路径读取优先使用该附属文件，并回退到解析 `<id>.md`；后续不带结构化数据的输出会删除过时的附属文件。
- 子代理自己的子代理使用点号限定（`<id>.<child>`）；`agent://<id>.<child>` 读取该嵌套输出。斜杠路径始终是 JSON 提取：`agent://<id>/<key>/<index>/…` 从 JSON 输出中提取该值（例如 `agent://<id>.<child>/reports/0/data`）。
- 当父级持久化产物时，每个子代理都会获得 `<id>.jsonl` 会话历史；`history://<id>` 将其渲染为简洁的对话记录（对活动代理和挂起代理均有效）。
- 隔离补丁模式会在合并前写入 `<id>.patch`；嵌套变更在两种合并模式下都会写入 `<id>.nested-<n>-<path>.patch` 文件。

## 流程

1. `TaskTool.create(...)` 通过以解析后的 cwd 和有效扩展根为键的进程级缓存发现代理（`discoverAgentsForCreate`）。`refreshAgentDiscovery(...)` 在显式重载后替换匹配的描述快照。
2. `execute(...)` 修复内联文本（`repairTaskParams`），然后校验：`schema` 始终被拒绝；除非 `task.batch` 开启，否则 `tasks`/`context` 被拒绝；批次调用需要非空 `tasks`、唯一提供的名称、非空共享 `context`，且不能在 `tasks` 旁携带顶层 `task` 或 `steps`。每个项或扁平调用都需要非空 `task` 或非空 `steps` 列表，不能两者都有。调用会在常规分派启动任何启动项之前被规范化成其启动列表（`resolveSpawnItems`）。
   Eval 工具名称和每个项的有效启动策略会在常规分派注册任务之前进行预检。未知/禁用的代理、无效调用方 schema、深度/启动策略违规以及不可用的 plan-mode 控制项会使调用在分派前失败。
3. 按项执行拆分：代理类型声明 `blocking: true` 的项内联运行；其余成为后台任务。只有每一项都阻塞时，整个调用才内联运行；内联启动作为 `SpawnRun` 运行（`src/task/spawn-run.ts`），每个都持有会话级信号量许可直到落定。
4. 后台执行（任何非阻塞项）：
   - 代理 id 预先通过 `AgentOutputManager.allocate(...)` 分配——每个项使用其 `name` 或生成的 AdjectiveNoun 名称——每次启动一个；
   - 每次启动都会向 `session.asyncJobManager` 注册一个 `type: "task"` 任务（`id` = 代理 id，`queued: true`，`ownerId` = 调用方代理 id），然后工具立即返回；
   - 每个任务体启动——或在推测性启动后接管——一个 `SpawnRun`，它获取会话级 `Semaphore`（每个 `TaskTool` 实例一个，在每次获取和释放前根据实时 `task.maxConcurrency` 设置原地调整大小）；持有许可后任务被标记为运行中，并通过共享的 `buildAsyncDetails`/`onUpdate` 报告进度；
   - 失败或中止的运行会抛出 `TaskJobError`，因此任务落定为 `failed`，但代理本身仍保持注册并可查询。
   - 混合调用先注册异步任务，再内联运行其阻塞项，并在它们落定后返回——文本合并内联摘要与已启动任务列表，同时该块会继续在内联结果旁渲染仍在运行的后台行。
5. 每个 `SpawnRun` 调用 `#runSpawn` → `runStructuredSubagent(...)`。共享策略解析会重新加载设置并从磁盘重新发现代理，因此运行时解析可能与创建时的描述不同。
6. 它解析请求的代理，执行深度/启动策略以及 `PI_BLOCKED_AGENT` 自递归防护，校验有效输出 schema，并应用 `before_subagent_spawn` 路由/阻塞钩子。
7. 模型优先级：`task.agentModelOverrides` → 代理 frontmatter → 配置的 task 角色/会话回退。已批准的按次调用 `model` 会替换后两项；对于具有 `task.agentModelOverrides` 条目的代理或带级别标签的提及代理，这会产生冲突错误。输出 schema 优先级：按次调用 `outputSchema` → 代理 frontmatter `output` → 继承的父会话 schema。
8. Plan mode 提供 `read`、`grep`、`glob`、`web_search` 以及任何已配置的 `ast_grep`，替换代理的启动/prewalk 控制，并禁用 LSP/IRC。Eval 定义的工具和隔离/应用/合并控制均被拒绝。
9. 如果 `isolated`，它需要是 git 仓库（`getRepoRoot(...)` / `captureBaseline(...)`）并打开本次运行的工作区（`openWorkspace`）：默认将 `isolation.backend` 映射为后端种类提示（`parseIsolationBackend`），并通过原生 PAL 实体化工作区（`nativeWorkspace` → `ensureIsolation` → `isoResolve`/`isoStart`），在后端不可用时遍历候选列表；当 `isolation.backend` 为 `auto` 且找到 ovnfs（`ovnfsCommand`）时，则打开一个 ovnfs checkout（`ovnfsWorkspace`，`task/ovnfs.ts`）。
10.   产物目录在父会话文件可用时来自该文件，否则使用临时目录。当会话正在执行已批准的方案时，方案引用会交给子代理。
11.   非隔离启动使用父 cwd 调用 `runSubprocess(...)`。隔离启动在其工作区中运行，并捕获根/嵌套补丁或一个分支。只有 `task.isolation.apply=true` 时成功变更才会被应用；捕获/合并失败路径会保留恢复产物。保持存活的运行会把工作区清理移交给生命周期所有者，而不是在完成时拆除。
12.   `runSubprocess(...)` 创建一个子代理会话，带有隔离的设置快照（继承父设置；`tier.openai`/`tier.anthropic`/`tier.google` 先通过 `tier.subagent` 重新解析，然后子会话针对其最终模型解析由 task/eval 分派交接的精确 `task.agentServiceTierOverrides[agentName]` 条目并持久化结果；`tools.approvalMode` 被强制设为 `yolo`，因为无头子代理没有可用于确认提示的 UI；除非启动项按代理选择加入，否则 `advisor.enabled` 被强制关闭；按次启动的覆盖可以禁用读取摘要并为隔离运行清除额外工作区根），子 `agentId` 等于分配的 id，子级内部 URL 路由器/`AgentOutputManager`、输出 schema、系统提示词 `CONTEXT` 节中的共享 `context`（批次调用），以及系统提示词中的 IRC 对等代理名册。
      精确的 `task.agentAccountPools[agentName]` 条目会在复制父级账户亲和性后立即安装到子代理的 provider 会话上，并且子级模型注册表会在每次键查找时强制执行它，因此对于每个列出的 provider，子代理、其旁路请求以及它启动的没有自己条目的子代理只使用这些 OAuth 账户认证；vibe worker 和复活的代理会采用实时条目。见[Task 代理发现](/notes/omp/task-agent-discovery/#model-and-structured-output-precedence)。
13.   子代理工具可用性在提供时从显式 `agent.tools` 开始；为深度限制内已声明的启动自动添加 `task`。包含 `task`/`bash` 的显式列表会获得 `wait`，除非受到限制。当后端启用时，`exec` 展开为 `bash` 加 `eval`。出站消息需要显式 `write`，而入站引导不需要。父级拥有的 `todo` 会被移除，除非 prewalk 已启用。
14.   子代理必须通过隐藏的 `yield` 工具完成；最多 3 个提醒提示词，最后一个在支持时强制 `toolChoice = yield`。`finalizeSubprocessOutput(...)` 会协调原始文本、`yield` 载荷、结构化 schema 与中止状态。
15.   运行结束时的生命周期（保持存活，在运行终结器中）：
      - 对具有复活器的保持存活代理发生调用方信号、用户中断、墙钟超时或软请求预算中止 → 只停止本次运行：代理变为 `idle`，并可能接收后续消息/复活；
      - 显式终止（Agent Hub、RPC `cancel_subagent`、collab、vibe），或没有复活器的已中止代理 → 注册表状态为 `aborted`，会话被释放，写入终止墓碑；后续消息或 Hub 复活会作为新的 `parked` 代重新打开对话记录，移除墓碑并复活它；
      - 管理器关闭 → 释放/注销进程本地会话，且不写终止墓碑；
      - 隔离的保持存活运行 → 遵循相同的空闲/挂起/复活路径，同时保留其工作区；显式释放会捕获最终补丁/分支状态并清理隔离句柄；
      - 其他所有情况（成功和失败一样）→ 状态为 `idle` 并附加活动会话，且 `AgentLifecycleManager.global().adopt(id, { idleTtlMs, maxIdleAgents, revive })` 会启动挂起计时器并执行空闲上限。复活器重新打开会话 JSONL。
16.   此后的生命周期：`idle` 代理在 `task.agentIdleTtlMs` 后挂起，或在超过 `task.maxIdleAgents` 时更早挂起（释放会话；保留 `AgentRef` + 会话文件）；`write agent://<id>` 或 Agent Hub 会把已挂起和已终止的代理复活回 `idle`。`"Main"` 永远不挂起。

## 模式 / 变体

- 执行模式
   - 后台任务 —— 非阻塞启动返回任务 ID。
   - 内联 —— 代理声明 `blocking: true` 的项直接返回结果。混合调用同时使用两种模式。
- 线程（`task.workerThreads`，默认 `4`：最多使用的工作线程数；仅 omp CLI 和编译后的二进制）
   - 放置 —— 只有同时运行的子代理足够多时才使用工作线程。设主线程已放置（其自身的进程内运行和后续回合加上工作线程上的运行，计入正在放置的启动）的飞行中子代理运行数为 `n`，当 `n < 9` 时 `W(n) = 0`（`src/thread/subagent-worker.ts` 中的 `SUBAGENT_WORKER_THRESHOLD`），否则为 `min(task.workerThreads, floor(log2(n / 9)) + 1)`：1–8 个运行留在主线程，9–17 个增加一个工作线程，18–35 个增加两个，36–71 个增加三个，72+ 个增加四个。每个顶层启动和每次冷复活都会交给主线程与前 `W(n)` 个工作线程槽中飞行中运行数最少的一个，若槽为空则启动一个工作线程；平局时优先使用现有工作线程而非主线程（主线程还驱动 TUI），主线程优先于启动工作线程。保持存活的空闲子代理不计为运行中。
   - 工作线程 —— 放置到工作线程上的启动会在那里运行整个 `runSubprocess(...)`（子会话、工具、监视器、生命周期终结）；子代理内部进行的启动留在该子代理的线程中，不计入主线程的 `n`。后续回合和热复活在代理的归属线程上运行（其工作线程，或主线程）；冷复活像全新启动一样放置。
   - 按需启动 —— 仅当正在流式传输的启动（飞行中计数加上目前看到的流式 `task` 调用的 `tasks[]` 项，或 1；代码中调用 `agent(`/`workpool(` 的 `eval` 调用计为 1）到达某个工作线程槽为空的区间时，工作线程才会提前启动；否则由需要它的放置逻辑启动它。工作线程在运行子代理或持有活动（空闲、保持存活）子代理会话期间存活，在二者皆无后 60 秒退出并释放内存；当 `n` 下降时，现有工作线程不会提前停止。
   - 主线程 —— 少于 9 个并发子代理、`task.workerThreads: 0`、SDK 嵌入以及 `bun test` 时，子代理在主线程运行。
   - 共享状态保持由主线程单一所有，并通过 RPC 到达工作线程：代理注册表、生命周期、IRC 总线、异步任务、成本门、事件总线、产物 id、代理存储、认证存储（pins、账户池、OAuth 刷新）、MCP 连接、Hindsight/Mnemopi 状态、遥测 span 和日志。工作线程获得父设置的实时镜像，并在主线程认证存储之上构建自己的模型目录。主线程将工作线程归属的子代理视为镜像会话，Agent Hub、聚焦视图、`agent://`、`history://`、`proc://` 和 RPC 模式像使用本地会话一样使用它。
   - 扩展 —— 工作线程会重新导入基于文件准备就绪的扩展；内联工厂（`<inline-N>`）无法跨线程，因此工作线程承载的子代理在没有它们的情况下运行，主线程会记录警告（[扩展加载](/notes/omp/extension-loading/#restricted-children-and-revival)）。
   - 在运行中途退出的工作线程会使该运行失败并报错指明该工作线程；其代理会作为 `parked`（带对话记录）或 `aborted` 分离，复活会像全新启动一样放置。
- 批次模式（`task.batch`，默认开启）
   - 开启 —— `{ context, tasks[] }`：每项一个独立启动，必填的 `context` 在本次调用的启动项间共享，`agent`、`outputSchema` 和 `schemaMode` 按项设置。仅当对应设置启用时才出现 `effort`；`isolated` 还要求 plan mode 已禁用。生命周期、复活和并发语义与 N 个并行单次调用一致。
   - 关闭 —— 每次调用单次启动；`tasks`/`context` 被拒绝并从 schema 中移除，`effort`/`isolated` 字段的条件与上述相同。
- 推测性启动（`task.speculativeLaunch`，默认开启；仅批次模式）—— 当 `{ context, tasks[] }` 调用流式传输时，工具的流会话（`src/task/speculative-launch.ts`）会在每个项的 JSON 对象闭合后立即启动该 item 的 `SpawnRun`（`context` 必须已经闭合），并在调用完成流式传输后启动剩余项。分派会接收获批后的启动参数仍匹配的运行；无效的完成调用、已启动项与完成调用不同、阻塞钩子或已中止回合会中止所有已启动运行。启动需要宿主授权（`authorizeLaunch`）：自动允许的 `task` 批准且没有扩展 `tool_call`/`tool_result`/批准生命周期处理器。
- 当 `task.isolation.enabled` 为 true 时可用隔离：每个任务必须设置 `isolated: true` 才能使用独立 checkout；省略或 `false` 的任务共享父级 checkout。`isolation.backend` 选择 `auto`、`apfs`、`btrfs`、`zfs`、`reflink`、`overlayfs`、`projfs`、`block-clone` 或 `rcopy`，PAL 会解析实际后端并回退；当找到 ovnfs 时，`auto` 对隔离子代理使用 ovnfs（见下文）。
- ovnfs（只要找到二进制就启用——`ovnfs.path`，默认 PATH 上的 `ovnfs`）：系统提示词中增加“独立 checkout”节，告诉代理打开 ovnfs checkout（`ovnfs new`、`diff`、`apply`、`land`、`pull`、`rm`），而不是 `git worktree add`、`git clone` 或 `cp -r`。当 `task.isolation.enabled` 也允许隔离任务且 `isolation.backend` 为 `auto` 时，每个隔离子代理都在一个 ovnfs checkout 中工作——这是仓库的写时复制视图，带有私有 git 目录，由 ovnfs 守护进程提供——而不是原生克隆。omp 运行 `ovnfs --json start` 以确保守护进程运行并获知其管理套接字，然后通过该 Unix 套接字为每次运行打开（`new`）并移除（`rm`）一个 checkout。捕获、合并和应用与原生工作区相同。运行的任务隔离目录会记录该 checkout（`.omp-ovnfs-checkout.json`），以便 `omp worktree clear` 移除崩溃运行的 checkout；无法捕获变更的 checkout 会像原生工作区一样保留。没有该二进制时，隔离保持原生；一旦找到 ovnfs 就没有回退：如果它失败，隔离任务会失败并说明原因。
- 隔离合并策略：`task.isolation.merge` 选择补丁模式（捕获/应用根补丁）或分支模式（提交到 `omp/task/<id>`，再 cherry-pick 进父级）。`task.isolation.apply=false` 会保留捕获的变更但不应用；嵌套仓库会获得单独的补丁产物。
- Eval 定义的工具：`tools` 在父级保留的 Python/JS 内核中解析名称。未知名称、禁用的共享或同名同时定义在两个内核中都会导致预检失败；这些工具在 plan mode 中不可用。
- 代理来源优先级按精确名称先到先得：项目 `.omp/agents`；用户 `.omp/agent/agents`；OMP 扩展包的 `agents/` 根，顺序为 CLI → 项目设置 → 用户设置 → 已安装的 npm/link 插件顺序；Claude marketplace 插件代理（项目先于用户）；最后是内置代理（`scout`、`reviewer`、`security-reviewer`、`task`、`sonic`）。
- Prewalk：代理 frontmatter 的 `prewalk` 或 `task.agentPrewalk[agentName]` 可以在普通模型上开始，并在首次编辑/写入时交接给更便宜的已解析模型。`task.prewalk`（默认关闭）为内置通用 `task` 代理启用此行为。缺失/未配置的目标以及模型+强度完全相同的无操作会跳过交接，而不是让启动失败。
- Auto-prewalk：`task.agentPrewalkAuto[agentName]`（`"on"` / `"off"` / 模型模式）允许原生判定器按任务决定没有无条件 prewalk 的代理是否要交接；`"on"` 使用 `prewalk.autoTarget`，其他任何值使用给定目标。来自 frontmatter、`task.prewalk` 或 `task.agentPrewalk` 的无条件 prewalk 优先且永远不会被判定，而跳过的启动、不可用的目标或判定器故障会让启动没有 prewalk。
- Advisor：代理 frontmatter 的 `advisor` 或 `task.agentAdvisor[agentName]`（`"on"` / `"off"` / 模型模式）为子会话配对 advisor；显式模式会落到子级的 `modelRoles.advisor`。子代理默认没有 advisor。

## 副作用

- 文件系统
   - 在会话产物目录或临时任务目录下写入 `<id>.jsonl` 和 `<id>.md`；隔离补丁模式写入 `<id>.patch`。
   - 创建/移除 worktree 或 overlay 挂载目录；分支模式创建临时 worktree 和任务分支。
- 网络
   - 子会话可以使用其活动工具集允许的任何联网工具/模型。
   - MCP 代理工具复用父级连接及其配置的传输超时，包括 `OMP_MCP_TIMEOUT_MS` 覆盖和 `timeout: 0`；没有单独的子代理截止时间限制工具调用。
- 子进程 / 原生绑定
   - 隔离后端通过 `omp-natives` PAL（`crates/iso`）运行：Linux 上为内核 `overlay`，并以 `fuse-overlayfs`/`fusermount[3]` 回退，APFS/Btrfs/ZFS/reflink 克隆，Windows 上的 ProjFS，最后手段为递归复制。
   - 用于基线捕获、补丁应用、worktree、分支、stash、cherry-pick、提交的 Git 操作。
- 会话状态（对话记录、内存、任务、检查点、注册表）
   - 创建带有隔离设置快照的子级 `AgentSession` 实例；完成的会话仍作为 `idle`/`parked` 注册在进程全局 `AgentRegistry` 中，直到进程关闭或显式释放。
   - 每个非阻塞启动获得一个任务 ID；父级在其完成时收到结果。
   - 在 `AgentLifecycleManager` 中启动空闲 TTL 计时器（已 unref；它们永远不会保持进程打开）。
   - 在父事件总线上发出 `task:subagent:event`、`task:subagent:progress` 和 `task:subagent:lifecycle`。
   - 通过 `AgentOutputManager` 分配会话级输出 id，使 `agent://` 在多次调用间保持唯一。
   - 与子代理共享父级 `local://` 根和 `ArtifactManager`。
- 后台工作 / 取消
   - `write proc://<jobId>/kill`（空 `content`）或父工具调用中止会取消后台任务；父工具调用中止通过调用信号取消同步运行。被取消的运行会停止，但其代理保持 `idle` 且可恢复。没有任务的已拥有运行中子代理可以通过 `proc://<agentId>/kill` 取消，这会中止并释放其会话。
   - 子代理完成时（其 `yield`，或对消息结果而言没有 `yield` 的回合结束）留下的运行中任务遵循 `task.pendingJobs`。`handoff`（默认）会立即返回结果：其运行中的 bash 任务转移到父级（`AsyncJobManager.transferJobs`），父级的后续消息携带它们的结果，结果信封会在 `<handed-off-jobs>` 中列出它们。Eval 单元、子代理以及隔离运行的所有任务（其工作区在运行结束后拆除）无法转移，仍会拖住运行直到它们落定。`block` 会在每个留下任何已拥有运行中任务的回合结束时以提醒回答，要求 `wait` 它或取消它，直到没有任务运行。
   - 缺少 `yield` 的恢复会向子会话发送最多三个内部提醒提示词。

## 限制与上限

- 工具模式：`approval="exec"`、`strict=false`、`lenientArgValidation=true`、`loadMode="essential"`。
- 分步启动为可选：`task.steps` 默认为 `false`；每次启动最多 `MAX_STEPS = 4` 个提示词（`packages/coding-agent/src/task/steps.ts`）。
- 每次启动的强度为可选：`task.enableEffort` 默认为 `false`；为 false 时，`effort` 会从动态的面向模型 schema 中省略。
- 并发：`task.maxConcurrency` 默认为 `32`；`0` 表示无限制。一个会话级 `Semaphore` 在每次获取/释放前根据实时设置调整大小，并限制跨 task 调用的每个 `SpawnRun`，包括同步和推测性运行。
- 隔离基线：每个仓库未提交的快照上限为 `1 GiB`（`task/worktree.ts` 中的 `ISOLATION_BASELINE_MAX_CONTENT_BYTES`）。过大的快照会在启动前失败，而不是无限制地缓冲内容。
- 空闲 TTL：`task.agentIdleTtlMs`，默认 `420_000` ms（7 分钟）；`<= 0` 禁用 TTL 挂起。
- 空闲上限：`task.maxIdleAgents`，默认 `16`；`<= 0` 禁用。当更多已收养代理空闲且持有活动会话（非挂起中，无待处理的 IRC 唤醒）时，会立即挂起空闲最久的代理，不论 TTL 为何。在收养时以及每次转换到 `idle` 时检查。
- 工作线程：`task.workerThreads`，默认 `4`（最多使用数）；`0` 让子代理留在主线程。少于 9 个并发子代理（`SUBAGENT_WORKER_THRESHOLD`）永不使用工作线程；之后每翻倍增加一个工作线程（9、18、36、72）。没有运行中子代理且没有打开会话的工作线程会在空闲 60 秒后退出，包括最后一个。
- 每个子代理的输出截断：`packages/coding-agent/src/task/types.ts` 中的 `MAX_OUTPUT_BYTES = 500_000` 和 `MAX_OUTPUT_LINES = 5000`（可通过 `PI_TASK_MAX_OUTPUT_BYTES` / `PI_TASK_MAX_OUTPUT_LINES` 覆盖）。完整原始输出仍会写入 `<id>.md`。
- 进度合并：`PROGRESS_COALESCE_MS = 150`；近期输出尾部：`RECENT_OUTPUT_TAIL_BYTES = 8 * 1024`（最后 8 个非空行）。
- 缺少 `yield` 的提醒重试：`packages/coding-agent/src/task/yield-driver.ts` 中的 `MAX_YIELD_RETRIES = 3`，与 `--output-schema` 打印运行共享。
- 软请求预算：`task.softRequestBudget` 默认 200 个请求（`0` 禁用）。越过它时，如果 `task.softRequestBudgetNotice` 启用，会注入收尾通知；达到预算的 1.5 倍时运行被强制停止以交付部分发现。内置 scout/sonic 代理将其上限设为 100；该设置可以降低此上限但不能提高。精确名称的 `task.agentSoftRequestBudget` 条目（`lead: 400`）会为该代理替换两者，双向均可；其中的 `0` 禁用其防护。
- 硬墙钟：`task.maxRuntimeMs` 适用于每次启动；默认 `0` 禁用。
- 递归深度：`task.maxRecursionDepth` 默认 `1`；负值禁用上限。深度从顶层会话开始计数：`0` 会从顶层会话本身移除 `task`（完全没有子代理），`1` 允许顶层会话启动不能自行启动子代理的子代理。工具注册表和共享预检都会执行该限制，且 `runSubprocess(...)` 会在最大深度时剥离子级对 `task` 的访问。
- 内联摘要完整携带最多 `INLINE_OUTPUT_CHARS`（11500）个字符的输出（`packages/coding-agent/src/task/result-summary.ts`），使信封保持在异步投递的 `ASYNC_INLINE_RESULT_MAX_CHARS`（12000）以下；若较长的 `<error>` 或 `<merge-summary>` 会将信封推过该上限，以及任何更长的输出，则改为使用 `PREVIEW_CHARS = 5000` 的头部预览，这要求存在完整输出产物。`agent://<id>` 指向该产物。

## 错误

- 形状/预检失败返回 `isError: true`、说明文本和空 `results`：
   - `schema`（永不接受）
   - 当 `task.batch` 禁用时的 `tasks` / `context`
   - 批次调用：缺失/空的 `tasks`、重复的提供名称、缺失共享 `context`、在 `tasks` 旁使用顶层 `task` 或 `steps`
   - 任何项或扁平调用：`task` 和 `steps` 二者皆无或二者皆有、空任务文本，或空的 `steps` 列表或步骤
   - 无效强度、未知/被设置禁用的代理、深度/启动策略拒绝、无效调用方输出 schema、禁用的隔离，或 plan mode 中的隔离/eval 工具控制
   - 未知 eval 工具、禁用的 eval 共享，或同时定义在两个父内核中的名称
   - 按次调用 `model`：`task.perCallModel` 不允许此调用类型（在选择器校验之前报告）；无效的精确选择器；通过 SDK 同时提供宿主 `model` 和按次调用 `model`；冲突的 `task.agentModelOverrides` 条目；或带 `^provider/model:level` 标签指定了级别的提及代理，即使 `model` 重复了被标记的选择器
   - 按次调用模型不是聊天模型、不可用、未被当前授权批准，或已被 `task.perCallModelAllow` 排除
   - 按次调用模型没有 `task.maxEffort`（对该模型可被 `task.maxEffortByModel` 降低）或更低的支持强度
- 隔离准备失败返回 `Isolated subagent execution could not be prepared: ...`。它们区分缺失的 Git 仓库、没有共置 Git 的纯 Jujutsu 工作区，以及过大的快照。不可用的后端通过 PAL 候选列表回退；其他设置/捕获失败会保留可用输出和恢复产物。
- 任务注册失败返回 `Failed to start background task job(s): ...`；只调用了部分任务的批次会在即时文本中报告失败的 id，并让已启动的任务继续运行。
- 子级失败表现为 `SingleResult.exitCode = 1`，填充 `stderr`/`error`；异步任务被标记为失败，但投递文本仍携带输出以及后续/对话记录提示。
- 按次调用 worker 在凭据不可用，或后续主循环请求失去批准或无法遵守请求强度上限时也会失败；它们不会丢弃 `model` 或使用自动模型回退。由其他模型提供的 Factory 响应，或携带回退交接块的响应，会使 worker 失败：请求省略了 Factory 的拒绝链，因此交接是违规而不是答案。冷复活会拒绝没有规范 `perCallModelIdentity` 和已保存 `perCallThinkingLevel` 的旧式按次记录、不可用的精确已保存路由、不再被授权的模型（被移除/禁用的代理或不活跃的真实父级不授予任何权限），或高于实时 `task.maxEffort` 的强度下限。复活会等待已经在进行的模型注册表刷新，然后再做精确查找；它不会启动刷新，因此冷的注册表会让复活失败并报错 `Cannot revive subagent "<id>": its per-call model <provider/model-id> is no longer available. A per-call worker revives only on its exact saved model.`
- 如果子代理在被驱动完成的运行或后续回合中省略 `yield`，`finalizeSubprocessOutput(...)` 会注入警告，例如 `SYSTEM WARNING: Subagent exited without calling yield tool after 3 reminders.` 未被驱动的回合（IRC 唤醒或用户键入给代理的提示词）如果不 yield，则视为回复：它只在出错、中止、未回答的工具结果或终结器抛出时失败，与其投递一致。
- `agent://<id>` 读取会报告会话/产物目录不可用、id 缺失，或字段提取时 JSON 无效。`agent://all` 只写；消息目标不能携带 JSON 路径后缀。

## 备注

- 并行就是在一条助手消息中并行发起 `task` 调用——或者，在 `task.batch` 下，在一次调用中提交 `tasks[]` 批次；无论哪种方式，会话级信号量都限制扇出。每个非阻塞启动都是独立的后台任务。
- 没有批次模式时的共享背景惯例：将其一次性写入 `local://` 文件，并在每个启动项的 `task` 中引用该路径——子代理共享父级的 `local://` 根。使用 `task.batch` 时，必填的 `context` 参数把共享背景直接携带到每个启动项的系统提示词中。
- 对于后续工作，优先通过 `write agent://<id>` 给现有代理发消息，而不是全新启动：它已经持有相关上下文。裸 `history://` 会发现已注册的对话记录；给已挂起代理发消息会复活它。`history://<id>` 显示代理已做了什么。
- 对等消息可用性是推导出来的（消息辅助函数中的 `isIrcEnabled`）：它要求调用方拥有 `write` 且存在可发消息对象——会话可以启动子代理，或它本身就是子代理。`task.peerMessaging: false` 会为每个子代理关闭它：其提示词中没有名册或消息说明，且其 `agent://` 发送会失败。没有对等消息时，后续提示不会建议使用它。
- 子代理的结果（其 `yield`，或消息结果的最后报告回合）回答其父级。来自其父级或自身子代理之外的任何消息，或任何 `agent://all` 广播，如果在它结束无工具调用的回合时仍在排队，则会在结果发出后获得自己的唤醒回合；如果此类消息发现其运行（首次运行或后续回合）空闲，包括在等待后台工作时，也会如此。直接发送者会收到该回合的回复，广播者不会。子代理工作期间到达的消息仍会在下一个工具调用边界到达它，来自其父级或自身子代理的消息会在运行内得到回答。
- 代理发现优先级按精确名称先到先得：项目 `.omp` 代理先于用户 `.omp`，然后是 OMP 扩展包根、Claude marketplace 插件代理（项目先于用户），以及内置代理。直接使用 `.claude/agents` 和 `.codex/agents` 根会被跳过。创建时发现按 cwd/有效扩展根缓存；执行时发现保持新鲜。
- 子会话不继承对话历史。内置的延续内容包括工作区树/skills/rules、父级的上下文文件（但排除名为 `AGENTS.md` 的文件；其他名称和通过 `@` 导入的文本会传入）、共享的 `local://` 根，以及存在时的已批准方案引用。没有 worktree 隔离时，子级还会获得父级的额外工作区根，并重新发现每个根的上下文文件，同样排除任何名为 `AGENTS.md` 的文件。
- 当父级传入 `mcpManager` 时，子会话会禁用独立 MCP 发现，并获得复用父级连接的代理工具。
- 分支模式合并在 cherry-pick 之前会临时 stash 父仓库；stash pop 冲突会把已落地提交留在 HEAD 上并保留 stash，报告为 `stashConflict`。补丁模式在应用根补丁之前使用 `repo.canApplyPatch(...)`；仅可反向应用的情况视为已经应用，而前向检查失败会保留产物以供恢复。
- 嵌套 git 仓库在隔离工作区内独立进行 diff，并通过 `applyNestedPatches(...)` 分别合并。
- `agent://` id 由 `AgentOutputManager` 基于名称生成（首个为 `Task`，仅当名称重复时才使用 `Task-2`/`Task-3`，嵌套如 `Parent.Child`）；这可以防止重复或嵌套调用之间的产物冲突。

## Auto-parallel

`task.autoParallel`（默认 `off`，可选 `suggest`、`on`）会询问原生判定器每个新的顶层提示词中哪些部分可以并发运行。归属：`auto-parallel/planner.ts`（分段、判定、分区），`session/auto-parallel.ts`（模式、通知、提示），问题位于 `prompts/judge/auto-parallel.json`。

- **会被判定：** 主会话中键入的用户撰写提示词和排队的后续消息，绝不包括引导、技能提示词、子代理或 plan mode。`task` 工具必须启用，且 `judge` 角色必须首先解析到原生后端（`find.enabled: auto` 条件）。
- **项：** 每个顶层列表条目以及列表外的每一行都是一个项；嵌套条目、缩进到某个条目文本的行以及围栏代码块都留在其项中。少于 2 项或多于 16 项的提示词不做判定。
- **计划：** 一次判定会询问每个项的角色（`context`：背景和列表前导，发给每个子任务；`task`；`wrapup`：所有子任务完成后的检查、提交、变更日志）以及每对项是否耦合（相同文件或组件、一个需要另一个的结果/设计/API、一个重命名而另一个也触及、或一个精化另一个）。以 P(coupled) ≥ 0.35 的配对连接的任务项，按传递性共享一个子任务。阈值设置得较低，因为漏掉拆分只会浪费一些时间，而错误拆分会让两个 worker 处理耦合代码。
- **`suggest`** 会对每个被判定提示词报告 `Auto-parallel: 3 subtasks: … | … | …` 或 `Auto-parallel: no split`，且不做任何更改。
- **`on`：** 拆分为两个或更多子任务时，会向提示词添加一条隐藏提醒，列出子任务、共享上下文和收尾项，并告诉代理先确定跨子任务契约，然后通过一次并行 `task` 调用委托这些子任务。没有拆分的提示词不会获得任何内容。

与 auto-prewalk 一样，它会失败开放：原生判定器缺失、判定器错误或答案格式错误、4 秒超时、中止，或提示词被取代都会让回合保持不变。判定会作为模型用量记录在 `auto-parallel` 用途下。
