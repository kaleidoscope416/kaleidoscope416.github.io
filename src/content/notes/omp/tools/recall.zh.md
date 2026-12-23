---
title: "recall"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/recall'
published: true
---

> 搜索当前启用的长期记忆后端，并返回匹配的记忆。

## 来源

- 入口：`packages/coding-agent/src/tools/memory-recall.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/recall.md`
- Hindsight 协作者：
   - `packages/coding-agent/src/hindsight/state.ts` — 会话状态、召回查询默认值、提示词侧自动召回。
   - `packages/coding-agent/src/hindsight/content.ts` — 结果格式化与 UTC 时间戳格式化。
   - `packages/coding-agent/src/hindsight/client.ts` — HTTP `recall` 调用与错误映射。
   - `packages/coding-agent/src/hindsight/bank.ts` — bank id 与标签过滤作用域划分。
- Mnemopi 协作者：
   - `packages/coding-agent/src/mnemopi/state.ts` — 作用域内的本地召回，以及带 id 的结果格式化。
   - `packages/coding-agent/src/mnemopi/config.ts` — 本地 bank 作用域与召回限制。
   - `docs/tools/retain.md` — 共享后端、存储、作用域划分与保留行为。

## 注册 / 可见性

- 工具元数据：`approval = "read"`、`strict = true`、`loadMode = "discoverable"`。
- 该工具仅在 `memory.backend = "hindsight"` 或 `"mnemopi"` 时注册；对于 `"off"` 和 `"local"` 不存在。Hindsight 还要求配置了非空 API URL（`isHindsightConfigured(loadHindsightConfig(...))`）。
- 在带显式工具列表的非受限会话中，注册会自动包含共享的 `recall`/`retain`/`reflect` 集合（对任一受支持后端）。受限列表不会被放宽。
- 在启用了 `bash` 的普通 `tools.commands` 会话中，可发现的内建工具会以工具命令的形式呈现（在 `bash` 中使用 `recall --help`、`recall <args>`）；显式请求的工具仍保留在顶层。
- 执行为单次执行。该工具不发出流式参数/结果更新。

## 输入

| 字段   | 类型     | 必需     | 描述                                                                                                                                             |
| ------ | -------- | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `query` | `string` |      是 | 自然语言搜索查询。工具将其原样传递，但 Mnemopi 的 `per-project-tagged` 可能执行一次内部共享 bank 的后备查询。 |

## 输出

返回单次工具结果。

当存在匹配时：

- `content[0].type = "text"`
- `content[0].text = "Found <n> relevant memory/memories (as of YYYY-MM-DD HH:MM UTC):\n\n<bullet list>"`
- `details = {}`

Hindsight 项目符号格式来自 `formatMemories(...)`：

- 每个条目为 `- <text> [<type>] (<mentioned_at>)`；仅当这些字段存在时才显示类型和时间戳后缀。

Mnemopi 项目符号格式来自 `formatScopedRecallWithIds(...)`：

- 每个条目为 `- <content> (id: <id>) [<source>] (<YYYY-MM-DD>) c:<score>`；不可用的 id 会渲染为 `(id unavailable)`，当来源、日期和分数缺失时省略。
- Mnemopi 召回内容默认是上限为 500 个字符的预览（`RECALL_CONTENT_PREVIEW_CHARS` / `packages/mnemopi/src/core/beam/recall.ts` 中的 `RecallOptions.contentPreviewChars`；`0` 或负数限制会禁用裁剪——显式工具路径使用默认值）。预览是行首内容，或是匹配查询更多部分的片段周围的窗口；每个裁剪端标有 `…`。在执行整体 `memory_edit update` 之前，先用 `read memory://<id>` 获取完整行。
- 尽管内部召回行带有 `truncated` 和 `full_length`，该工具返回格式化文本并设置 `details = {}`，不暴露这些字段。

当没有匹配时：

- `content[0].text = "No relevant memories found."`
- `details = {}`
- `useless = true`，使调用方/渲染器可以将结果视为非贡献性上下文。

## 流程

1. `MemoryRecallTool.createIf(...)` 在 `memory.backend` 为 `"hindsight"` 或 `"mnemopi"` 时暴露该工具。
2. `execute(...)` 将操作包装在 `untilAborted(...)` 中。
3. 如果后端为 `mnemopi`：
   - 读取 `session.getMnemopiSessionState()`，如果后端未启动则抛出异常；
   - 调用 `state.recallResultsScoped(params.query)`；
   - 作用域召回会对每个解析出的召回 bank 调用 `recallEnhanced(query, recallLimit, { includeFacts: true, channelId: bank })`，按 id/content 合并/去重结果，排序并截断至 `recallLimit`；
   - 按项目模式可能包含安全的旧 bank——其工作记忆行全部属于当前活动的绝对 cwd；启动扫描最多覆盖 64 个候选 bank 目录；
   - 在 `per-project-tagged` 中，共享 bank 可能还会收到一次额外的后备查询，其中项目 bank 的字面量标记被剥离，使宽泛的全局记忆仍能匹配；
   - 结果带 id 格式化，供之后读取完整行和 `memory_edit` 使用。
4. 如果后端为 `hindsight`：
   - 读取 `session.getHindsightSessionState()`，如果后端未启动则抛出异常；
   - 以 `bankId`、查询、配置的 `budget`、`maxTokens`、`types` 以及 bank 作用域标签过滤器调用 `state.client.recall(...)`；
   - `HindsightApi.recall(...)` POST `/v1/default/banks/{bank_id}/memories/recall`；
   - 结果通过 `formatMemories(...)` 格式化为纯文本列表。
5. 后端失败会以 `logger.warn("recall failed", ...)` 记录，并在需要时作为 `Error` 实例重新抛出。

## 模式 / 变体

- 工具路径：显式的仅查询召回。它不会根据最近的轮次组合上下文。
- 后端自动召回在 `HindsightSessionState.beforeAgentStartPrompt(...)` / `maybeRecallOnAgentStart(...)` 和 `MnemopiSessionState.beforeAgentStartPrompt(...)` / `maybeRecallOnAgentStart(...)` 中拥有更丰富的查询组合路径。
- Hindsight bank 作用域：
   - `global` — 无标签过滤器。
   - `per-project` — 每个项目标签使用独立的 bank id（git 主检出根目录 basename；仓库外则用 cwd basename）。
   - `per-project-tagged` — 共享 bank id 加上 `project:<project label>` 过滤器，`tagsMatch = "any"`，因此带项目标签和未标签的全局记忆都能浮现。
- Mnemopi bank 作用域：
   - `global` — 召回读取共享 bank。
   - `per-project` — 召回读取由绝对 cwd 的 basename 加上该绝对 cwd 的哈希派生的 bank。
   - `per-project-tagged` — 召回读取由 cwd 派生的项目 bank 和共享 bank，然后合并结果。
   - 按项目模式还可能读取安全识别的旧版仅 cwd bank，以恢复在早先基于 git 根目录派生的方案下创建的记忆。
- 会话作用域：读取跨会话记忆数据，使用活动会话缓存的配置和作用域。子代理别名使用父级后端的作用域。

## 副作用

- 网络
   - Hindsight：`POST /v1/default/banks/{bank_id}/memories/recall`。
   - Mnemopi：除非配置的本地运行时提供者在召回期间执行嵌入/LLM 工作，否则无。
- 会话状态
   - 显式工具路径成功时无。与后端自动召回不同，此工具不更新 `lastRecallSnippet` 或刷新系统提示词。
- 后台工作 / 取消
   - 如果工具调用信号被取消，则通过 `untilAborted(...)` 中止。

## 限制与上限

- 工具可用性要求 `memory.backend` 为 `"hindsight"` 或 `"mnemopi"`；默认 `memory.backend` 为 `"off"`。
- 原始 `HindsightApi.recall(...)` 的 Hindsight 客户端默认预算为 `"mid"`；此工具会从配置覆盖。
- Hindsight 召回设置：
   - `hindsight.recallBudget = "mid"`
   - `hindsight.recallMaxTokens = 1024`
   - `hindsight.recallTypes = ["world", "experience"]`
   - `hindsight.recallTimeoutMs = 30_000`
- Mnemopi 召回设置：
   - `mnemopi.recallLimit = 8`（运行时钳制为至少 1）
   - `mnemopi.scoping = "per-project"`
   - 每条结果的内容预览上限为 500 个字符
- 显式工具路径不应用 `hindsight.recallContextTurns`、`hindsight.recallMaxQueryChars`、`mnemopi.recallContextTurns` 或 `mnemopi.recallMaxQueryChars`；这些上限仅影响后端自动召回的查询组合。

## 错误

- 当 `memory.backend == "mnemopi"` 但无状态存在时，抛出 `Mnemopi backend is not initialised for this session.`。
- 当 `memory.backend == "hindsight"` 但无状态存在时，抛出 `Hindsight backend is not initialised for this session.`。
- Hindsight HTTP、fetch 和超时失败会变为 `HindsightError`；HTTP 错误在可用时包含 `statusCode` 和解析后的 `details`。
- Mnemopi 召回按目标捕获失败并记录日志。健康目标仍贡献结果；如果每个尝试的目标都失败，则抛出原始错误（单一目标）或包含 bank 详情的 `AggregateError`（多个目标），而不是转换为空结果。
- 工具捕获的非 `Error` 失败会在重新抛出前规范化为 `new Error(String(err))`。

## 注释

- 共享后端详情见 `docs/tools/retain.md`：存储、子代理别名、bank 作用域、mission 设置和心理模型行为。
- 此工具不获取 Hindsight 心理模型。它们可能已出现在代理的开发者指令中，因为后端将 `<mental_models>` 块与召回结果分开缓存。
- Mnemopi 开发者指令可能包含来自自动召回的 `<memories>` 块；此显式工具不更新该块。
- 该工具返回记忆命中项；它不会跨命中项进行综合。使用 `reflect` 进行远程 Hindsight 综合；Mnemopi 的 `reflect` 变体是本地召回加格式化。
