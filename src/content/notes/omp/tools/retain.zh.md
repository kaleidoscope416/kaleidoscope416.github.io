---
title: "retain"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/retain'
published: true
---

> 通过当前生效的长期记忆后端存储持久事实。

## 源码

- 入口：`packages/coding-agent/src/tools/memory-retain.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/retain.md`
- Hindsight 协作者：
   - `packages/coding-agent/src/hindsight/state.ts` — 每会话队列、刷新调度、自动保留。
   - `packages/coding-agent/src/hindsight/outbox.ts` — 工具保留的持久磁盘发件箱及其投递。
   - `packages/coding-agent/src/hindsight/backend.ts` — 会话引导、提示词注入、子代理别名。
   - `packages/coding-agent/src/hindsight/bank.ts` — bank id 派生、标签作用域、首次使用时的 bank/mission 设置。
   - `packages/coding-agent/src/hindsight/client.ts` — HTTP `retain` / `retainBatch` 调用。
   - `packages/coding-agent/src/hindsight/content.ts` — 保留记录转录整形、记忆标签剥离。
   - `packages/coding-agent/src/hindsight/mental-models.ts` — bank 作用域的心智模型播种与缓存渲染。
   - `packages/coding-agent/src/hindsight/seeds.json` — 内置心智模型种子定义。
   - `packages/coding-agent/src/hindsight/transcript.ts` — 为自动保留提取用户/助手轮次。
- Mnemopi 协作者：
   - `packages/coding-agent/src/mnemopi/backend.ts` — 本地后端引导、提示词注入、子代理别名、入队/清空。
   - `packages/coding-agent/src/mnemopi/state.ts` — 作用域的召回/保留状态及本地写入。
   - `packages/coding-agent/src/mnemopi/config.ts` — 本地 SQLite 路径、bank、作用域、provider 设置。
   - `packages/mnemopi/src/core/memory.ts` — 供 `remember(...)` 使用的本地记忆运行时。

## 注册 / 可见性

- 工具元数据：`strict = true`、`loadMode = "discoverable"`。审批是动态的：调用中只要包含任意 `scope: "global"` 项即具有 `approval = "write"`，因为该写入会到达每个项目的召回；否则具有 `approval = "read"`，尽管成功调用会入队或执行记忆写入。
- 该工具仅在 `memory.backend = "hindsight"` 或 `"mnemopi"` 时注册；在 `"off"` 和 `"local"` 时不出现。Hindsight 还要求配置了非空的 API URL（`isHindsightConfigured(loadHindsightConfig(...))`）。
- 在具有显式工具列表的不受限会话中，注册会自动为任一受支持后端包含共享的 `recall`/`retain`/`reflect` 集合。受限列表不会被扩大。
- 在 `bash` 处于活动状态的普通 `tools.commands` 会话中，可发现的内置工具会以工具命令形式呈现（在 `bash` 中的 `retain --help`、`retain <args>`）；显式请求的工具仍保持在顶层。
- 执行返回一个最终结果，没有进度回调或取消参数。

## 输入

| 字段    | 类型                                                                          | 必需 | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------- | ----------------------------------------------------------------------------- | ---: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items` | `Array<{ content: string; context?: string; scope?: "project" \| "global" }>` |  是 | 要存储的一个或多个记忆。`minItems: 1`。每个项都必须自包含；`context` 是可选的逐项来源信息。仅当活动后端具有每个项目都能召回的 `scope` 目标时，schema 和工具描述中才包含 `scope`：`memory.backend = "mnemopi"` 且 `mnemopi.scoping` 为 `global` 或 `per-project-tagged`，或者 `memory.backend = "hindsight"` 且 `hindsight.globalScope = true`（默认 `false`）且 `hindsight.scoping` 为 `global` 或 `per-project-tagged`；省略表示 `project`。对于 Hindsight，这两项设置都从会话的 Hindsight 状态读取，即保留队列所执行的配置，因此子代理遵循其父代理在子代理启动时的配置。 |

## 输出

输出取决于活动的 `memory.backend`。

Hindsight：

- `content[0].type = "text"`
- `content[0].text = "<count> memory queued."` 或 `"<count> memories queued."`
- `details = { count: number }`
- 工具返回时各项已写入磁盘；不确认服务器投递。投递失败会发出会话警告通知，且不会返回给模型。

Mnemopi：

- `content[0].type = "text"`
- `content[0].text = "<count> memory stored."` 或 `"<count> memories stored."`
- `details = { count: number }`
- 工具通过 `rememberScoped(...)` 同步写入每一项。存储失败会抛出异常、停止批次，并报告失败的项、先前已保留项的 id，以及后续项是否未尝试。成功的计数确认所有同步写入已完成，而非后台提取已完成。

## 流程

1. `MemoryRetainTool.createIf(...)` 在 `memory.backend` 为 `"hindsight"` 或 `"mnemopi"` 时暴露该工具。
2. `execute(...)` 重新读取 `memory.backend` 并分派到匹配的会话状态。
3. 如果后端是 `mnemopi`：
   - 它获取 `session.getMnemopiSessionState()`，若后端未启动则抛出异常；
   - 如果任意项具有 `scope: "global"`，它先解析 `state.getGlobalRetainTarget()`；在 `per-project` 作用域下这会抛出 `Mnemopi global scope requires global or per-project-tagged scoping.`，且批次中不会存储任何内容；
   - 对每项，它调用 `state.rememberScoped(item.content, ...)`，传入 `source: "coding-agent-retain"`、`importance: 0.75`、`scope: "bank"`、`extract: true`、`extractEntities: true`、`veracity: "tool"`、`memoryType: "fact"`，以及元数据 `{ session_id, cwd, context, tool: "retain" }`；
   - 项目项进入作用域的保留 bank，全局项进入全局目标（作为 `rememberScoped` 的第三个参数传入）；同一会话中内容完全重复的项会更新 Mnemopi 核心中已有的工作记忆行；
   - 内容和选项在存储前会先经过 `redactRememberWrite(...)`。
4. 如果后端是 `hindsight`：
   - 它获取 `session.getHindsightSessionState()`，若后端未启动则抛出异常；
   - 如果任意项具有 `scope: "global"`，它先调用 `state.assertGlobalRetainAvailable()`，当 `hindsight.globalScope` 关闭时会抛出 `Hindsight global scope is off; set hindsight.globalScope to true to enable it.`，在 `per-project` 作用域下会抛出 `Hindsight global scope requires global or per-project-tagged scoping.`；无论哪种情况，批次中都不会入队任何内容；
   - 整个调用会交给 `HindsightSessionState.enqueueRetain(toolCallId, items)`；`HindsightRetainQueue.enqueue(...)` 运行相同的 `global` 检查（导出的队列也会强制执行，而不仅是工具），随后 `HindsightOutbox.enqueue(...)` 在 `<agentDir>/hindsight-outbox/<destination>/` 下为每项写入一个事件文件，全有或全无：每个文件先同步并原子重命名就位，然后同步目录（Windows 除外）。事件内容、上下文、标签和会话 id 会先剥离终端控制符、bearer token 和可识别的密钥；
   - 每个事件 id 对会话 id、工具调用 id、项索引、作用域、上下文和内容取哈希。它成为服务器的 `document_id`，并带 `update_mode: "replace"`，因此重试的调用或歧义响应后的重发会替换同一文档，而复用工具调用 id 但内容不同则会成为新文档；
   - 每个事件还记录一个 `sequence`，取目标队列锁下最高待处理事件之后的一个值，从而发布顺序遵循各会话和进程中的调用及其项，而不依赖文件时间或目录列表顺序。较早版本写出的事件没有 sequence，会按修改时间排在所有带 sequence 的事件之前；当较早版本仍与本版本并行运行时，它在某个带 sequence 的事件之后写入的事件因此会排在最前；
   - 一旦有 16 个新事件待处理，队列立即刷新；否则在 `RETAIN_FLUSH_INTERVAL_MS` 防抖后刷新；主状态安装时也会刷新，投递较早进程为同一 API URL 和 bank 留下的事件；
   - 刷新会获取目标的 drain 租约（一个在进程退出时释放的操作系统锁；租约忙碌时让位于持有者并在防抖后重试），尽力确保 bank 存在，并按 publication 顺序为每个标签集发送最多 16 个事件的异步 `retainBatch(...)` 请求，标签集按其首个事件顺序排列：项目项携带捕获的标签，全局项不带标签。每个标签集获得独立请求，因为 Hindsight 会用其项标签的并集标记请求生成的文档，且文档级重新标记会级联到其中每个记忆。2xx 响应会删除事件；它表示服务器接受，而非提取完成。

## 模式 / 变体

- Hindsight 工具路径：持久发件箱，分批投递。
- Mnemopi 工具路径：直接本地 `remember(...)` 写入作用域的保留 bank。
- Hindsight bank 作用域来自 `computeBankScope(...)`：
   - `global` — 一个共享 bank，无项目标签。
   - `per-project` — bank id 追加 `-<project label>`，其中标签是 git 主检出根目录的 basename（仓库外则为 cwd 的 basename）。
   - `per-project-tagged` — 共享 bank，并在保留的记忆上附带 `project:<project label>` 标签；开启 `hindsight.globalScope` 时，`scope: "global"` 项不带标签地保留，召回（`tagsMatch = "any"`）会在每个项目中浮现它。
- Mnemopi bank 作用域来自 `computeMnemopiBankScope(...)`：
   - `global` — 保留和召回使用共享 bank；`scope: "global"` 也写入那里。
   - `per-project` — 保留和召回使用由绝对 cwd 的 basename 加上该绝对 cwd 的哈希派生的项目 bank；不提供 `scope: "global"`。
   - `per-project-tagged` — 保留写入由 cwd 派生的项目 bank，或对 `scope: "global"` 项写入共享 bank；召回也会读取共享 bank。
   - 逐项目召回可能添加安全的旧版 bank，其存储的工作记忆行都匹配活动 cwd；扫描最多 64 个候选 bank 目录。
- 会话作用域：
   - 工具调用的保留是活动后端按会话的工作；
   - 持久化的 Hindsight 记忆是跨会话的服务器端 bank 数据；
   - 持久化的 Mnemopi 记忆是本地 SQLite 数据；
   - 对于两种受支持后端，子代理都会别名父代理的记忆状态。

## 副作用

- 文件系统
   - Hindsight：尚未投递的工具保留以 JSON 事件文件形式位于 `<agentDir>/hindsight-outbox/`（目录 0700，文件 0600）；被拒绝、格式错误和过期的事件会移动到 `hindsight-outbox/quarantine/`，该目录会在 30 天后删除它们。
   - Mnemopi：写入 `mnemopi.dbPath` 下的本地 SQLite，默认位于 agent 记忆目录下（`mnemopi/mnemopi.db`），必要时每个作用域 bank 一个数据库文件。
- 网络
   - Hindsight：通过 `retainBatch(...)` 调用 `POST /v1/default/banks/{bank_id}/memories`，并在每个会话状态下对每个 bank 的首次写入前，可选地通过 `ensureBankExists(...)` 调用 `PUT /v1/default/banks/{bank_id}`（该集合随主会话状态创建，并与子代理别名共享）。
   - Mnemopi：除非配置的嵌入或 LLM provider 在提取期间发起调用，否则无网络活动。
- 会话状态
   - Hindsight：在确认前记录每个事件的作用域、捕获的标签、原始时间戳、上下文和 `metadata.session_id`；子代理共享父代理的目标。
   - Mnemopi：通过会话的作用域 `Mnemopi` 实例写入，包含 `session_id`、`cwd` 和可选 `context`，并与子代理共享作用域资源。
- 用户可见提示 / 交互式 UI
   - Hindsight 异步刷新失败会发出 `session.emitNotice("warning", ...)`；不会告知模型。
   - Mnemopi 显式写入失败会作为工具错误返回，附带部分批次信息；先前成功的写入不会回滚。
- 后台工作 / 取消
   - Hindsight 刷新在防抖计时器、队列大小阈值、主状态安装、代理结束和会话销毁时运行；后端 `enqueue(...)` 和 `clear(...)` 会显式排空它。未投递的事件会越过会话和进程存活；没有 omp 进程运行时不会有任何投递。
   - Mnemopi 的事实/实体提取和嵌入可能在同步行写入后继续。后端 `enqueue(...)` 请求完整整合；后端清空会在删除其数据库文件前处置作用域实例。
   - `retain.execute()` 本身不处理中止信号。

## 限制与上限

- 输入 schema 要求 `items.length >= 1`；项字符串没有 schema 级的最小长度。
- 工具可用性要求 `memory.backend` 为 `"hindsight"` 或 `"mnemopi"`；默认 `memory.backend` 为 `"off"`。
- Hindsight 队列刷新阈值和请求批次大小：16 个事件。
- Hindsight 发件箱容量：每个目标 1000 个未投递事件；超过容量的调用会失败，既不写入任何内容也不驱逐旧事件。
- Hindsight 发件箱保留：未投递事件在写入 7 天后隔离；隔离事件在隔离 30 天后删除。
- Hindsight 队列防抖：`RETAIN_FLUSH_INTERVAL_MS = 5_000`。
- Hindsight 队列写入使用 `retainBatch(..., { async: true })`；客户端请求超时默认为 `hindsight.retainTimeoutMs = 60_000`，但不会等待服务器端整合。
- Hindsight 自动保留设置：
   - `hindsight.autoRetain = true`
   - `hindsight.retainEveryNTurns = 3`
   - `hindsight.retainOverlapTurns = 2`
   - `hindsight.retainContext = "omp"`
   - `hindsight.retainMode = "full-session"`
- Hindsight 自动保留在轮次后运行，一旦到达 `hindsight.retainEveryNTurns` 个新用户轮次；会话结束时（`/exit`、关闭的终端、信号），它会保留本进程自上次以来添加的轮次（在 `last-turn` 模式下，再加上 `retainOverlapTurns`）。Dispose 最多等待最终保留直至 dispose 调用的记忆预算（未给出时为 1.5 秒，`SHUTDOWN_CONSOLIDATE_BUDGET_MS`），超过期限则取消它。
- Mnemopi 保留设置：
   - `mnemopi.autoRetain = true`
   - `mnemopi.retainEveryNTurns = 4`
   - `mnemopi.scoping = "per-project"`

## 错误

- 当 `memory.backend == "mnemopi"` 但不存在状态时，抛出 `Mnemopi backend is not initialised for this session.`。
- 当 `memory.backend == "hindsight"` 但不存在状态时，抛出 `Hindsight backend is not initialised for this session.`。
- 在已处置状态上对 Hindsight 队列入队会抛出 `Hindsight retain queue is closed.`。
- 当发件箱已满或无法写入、无法读取某个待处理事件以在该事件之后放置本调用（期间被 drain 移除的文件或非 JSON 文件会被跳过），或该调用的 sequence 会超过最大安全整数（只有损坏的事件才会导致）时，Hindsight 入队会使工具调用失败（`Hindsight outbox full (...)` / `Hindsight outbox write failed; memory NOT queued.`）；该调用的任何内容都不会保留。
- Hindsight HTTP 400、413 和 422 拒绝请求体：被拒绝的事件会带警告通知移到隔离区；被拒绝的多项请求会逐项重发，因此只有被拒绝的项会移动。其他所有失败（连接错误、超时、401/403/404、408、429、5xx）会保留事件并停止 drain；队列以 5 秒到 30 分钟的指数退避重试（±20% 抖动），并在每次故障时警告一次已保留的计数。
- Hindsight bank/mission 创建失败会以 debug 级别记录，并在 `ensureBankExists(...)` 中被吞掉；后续写入仍会运行。
- Mnemopi 显式 `rememberScoped(...)` 失败会停止批次并抛出 `Mnemopi did not store item <n> of <total>: <reason>. ...`，标识先前已存储的 id 和未尝试的项。后台自动保留则使用 `rememberInScope(...)`，它会记录并吞掉存储失败。

## 备注

- Hindsight 存储是服务器端的。`hindsightBackend.clear(...)` 会排空本地队列、清除本地缓存/状态，并警告上游删除必须在 Hindsight UI 或 `deleteBank` 中进行。
- Mnemopi 存储是本地 SQLite。`mnemopiBackend.clear(...)` 会移除每个活动作用域 bank 的数据库文件，然后在会话仍处于活动状态时重新水合后端。
- Hindsight 自动保留使用同一 bank，但路径不同于本工具：`retainSession(...)` 提取纯用户/助手转录，剥离 `<memories>` / `<mental_models>` 块，并调用单项 `retain(...)`。
- Mnemopi 自动保留存储准备好的转录，带有 `source: "coding-agent-transcript"`、`importance: 0.65`、`veracity: "unknown"` 和 `memoryType: "episode"`。
- Hindsight 心智模型引导位于共享后端：`HindsightSessionState.runMentalModelLoad(...)` 可选地解析种子、创建缺失的模型，然后缓存渲染后的 `<mental_models>` 块用于提示词注入。
- 内置 Hindsight 种子为 `user-preferences`、`project-conventions` 和 `project-decisions`。`projectTagged: true` 的种子继承活动作用域的保留标签；不带标签的种子读取整个 bank。
- Hindsight 心智模型默认值：`hindsight.mentalModelsEnabled = true`、`hindsight.mentalModelAutoSeed = true`、`hindsight.mentalModelMaxRenderChars = 16_000`。渲染后的 `<mental_models>` 块在当前转录期间被冻结——后台 reflect 会在下一个转录/会话边界重新加载它时应用，`/memory mm reload` 会强制进行显式的会话内刷新。首轮加载最多等待 `MENTAL_MODEL_FIRST_TURN_DEADLINE_MS = 1500`。
- Hindsight 种子生命周期是仅创建。更改 `packages/coding-agent/src/hindsight/seeds.json` 不会改变服务器端已有的模型。
- 每个种子的 `max_tokens`（内置为 `4096`）是该模型刷新/reflect 生成的服务器端补全预算。`hindsight.mentalModelMaxTokens`（`HINDSIGHT_MENTAL_MODEL_MAX_TOKENS`，整数 `256`–`8192`）会为每个种子覆盖它，但只对之后创建的模型生效；现有模型保留其存储的预算，直到被删除并重新播种。`hindsight.mentalModelMaxRenderChars` 是单独的客户端注入预算。
- `recall.md` 和 `reflect.md` 依赖相同的后端选择和作用域行为。
