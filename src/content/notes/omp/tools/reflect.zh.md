---
title: "reflect"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/reflect'
published: true
---

> 在当前启用的长期记忆后端上综合生成答案。

## 来源

- 入口：`packages/coding-agent/src/tools/memory-reflect.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/reflect.md`
- Hindsight 协作者：
   - `packages/coding-agent/src/hindsight/bank.ts` — 尽力而为的首次使用 bank/mission 设置（`ensureBankExists`）。
   - `packages/coding-agent/src/hindsight/state.ts` — 会话状态、共享 bank 作用域、召回/反思配置。
   - `packages/coding-agent/src/hindsight/client.ts` — HTTP `reflect` 调用与错误映射。
- Mnemopi 协作者：
   - `packages/coding-agent/src/mnemopi/state.ts` — 作用域内的本地召回与上下文格式化。
   - `docs/tools/retain.md` — 共享后端、存储、作用域划分与心理模型行为。

## 注册 / 可见性

- 工具元数据：`approval = "read"`、`strict = true`、`loadMode = "discoverable"`。
- 该工具仅在 `memory.backend = "hindsight"` 或 `"mnemopi"` 时注册；对于 `"off"` 和 `"local"` 不存在。Hindsight 还要求配置非空 API URL（`isHindsightConfigured(loadHindsightConfig(...))`）。
- 在带显式工具列表的非受限会话中，注册会自动包含共享的 `recall`/`retain`/`reflect` 集合。受限列表不会被放宽。
- 在启用了 `bash` 的普通 `tools.commands` 会话中，可发现的内建工具会以工具命令的形式呈现（在 `bash` 中使用 `reflect --help`、`reflect <args>`）；显式请求的工具仍保留在顶层。
- 执行为单次执行，且不发出进度更新。

## 输入

| 字段     | 类型     | 必需 | 描述                                                                                                                       |
| -------- | -------- | -------: | --------------------------------------------------------------------------------------------------------------------------------- |
| `query`   | `string` |      是 | 要从长期记忆中回答的问题。                                                                                                         |
| `context` | `string` |      否 | 额外指引。Hindsight 将其作为 `context` 发送；Mnemopi 将去除首尾空白后的上下文以 `Additional context:` 附加到召回查询中。 |

## 输出

返回单次工具结果。

Hindsight：

- `content[0].type = "text"`
- `content[0].text = response.text?.trim() || "No relevant information found to reflect on."`
- `details = {}`
- 该工具直接返回 Hindsight 服务器综合生成的文本；不暴露原始召回命中项。

Mnemopi：

- 如果不存在作用域内的召回结果：`content[0].text = "No relevant information found to reflect on."`
- 否则：`content[0].text = "Based on recalled memories:\n\n<formatted context>"`
- `details = {}`
- 本地路径执行召回加格式化；它不调用综合模型或单独的综合端点。因此其结果可能是原始召回上下文，而非融合后的答案。

## 流程

1. `MemoryReflectTool.createIf(...)` 在 `memory.backend` 为 `"hindsight"` 或 `"mnemopi"` 时暴露该工具。
2. `execute(...)` 在 `untilAborted(...)` 下运行。
3. 如果后端为 `mnemopi`：
   - 读取 `session.getMnemopiSessionState()`，如果后端未启动则抛出异常；
   - 如果 `context` 含有非空白内容，则以 `<query>\n\nAdditional context:\n<context>` 召回；否则以 `query` 召回；
   - 使用与 `recall` 相同的本地作用域和合并行为调用 `state.recallResultsScoped(...)`；
   - 如果存在结果，通过 `state.formatContextScoped(...)` 渲染它们，并在前面加上 `Based on recalled memories:`。
4. 如果后端为 `hindsight`：
   - 读取 `session.getHindsightSessionState()`，如果后端未启动则抛出异常；
   - 以当前 `bankId`、配置和会话状态的 `banksSet` 调用 `ensureBankExists(...)`；
   - `ensureBankExists(...)` 每个 bank 每会话状态尽力 `PUT` `/v1/default/banks/{bank_id}`（`createBank`），可选带 `reflect_mission` / `retain_mission`；失败会被吞掉；
   - 以 `query`、可选的 `context`、配置的召回预算和 bank 作用域标签过滤器调用 `state.client.reflect(...)`；
   - `HindsightApi.reflect(...)` POST `/v1/default/banks/{bank_id}/reflect`，调用方省略预算时其自身默认预算为 `"low"`；此工具总是传递配置的预算；
   - 空白或仅空白字符的响应会被替换为 `No relevant information found to reflect on.`。
5. 后端失败会以 `logger.warn("reflect failed", ...)` 记录，并在需要时作为 `Error` 实例重新抛出。

## 模式 / 变体

- Hindsight 工具路径：一次远程 reflect 请求，可选地通过 `context` 聚焦。
- Mnemopi 工具路径：一次本地作用域召回，随后进行上下文格式化。
- Hindsight bank 作用域：
   - `global` — 无标签过滤器。
   - `per-project` — 每个项目标签使用独立的 bank id（git 主检出根目录 basename；仓库外则用 cwd basename）。
   - `per-project-tagged` — 共享 bank id 加上 `project:<project label>` 过滤器，`tagsMatch = "any"`。
- Mnemopi bank 作用域：
   - `global` — 读取共享 bank。
   - `per-project` — 读取由绝对 cwd 的 basename 加上该绝对 cwd 的哈希派生的 bank。
   - `per-project-tagged` — 读取由 cwd 派生的项目 bank 和共享 bank，然后合并结果。
   - 按项目模式还可能包含启动时发现的、安全匹配 cwd 的旧 bank。
- 会话作用域：读取跨会话记忆数据，但不持久化本地输出。子代理别名使用父级后端的作用域。

## 副作用

- 网络
   - Hindsight：可选的 `ensureBankExists(...)` 发出的 `PUT /v1/default/banks/{bank_id}`，然后是 `POST /v1/default/banks/{bank_id}/reflect`。
   - Mnemopi：除非本地运行时在召回期间使用配置的嵌入或 LLM 提供者，否则无。
- 会话状态
   - 仅读取会话持有的后端作用域和配置。不更新 `lastRecallSnippet`、Hindsight 心理模型缓存或 retain 队列。
- 后台工作 / 取消
   - 如果工具调用信号被取消，则通过 `untilAborted(...)` 中止。

## 限制与上限

- 工具可用性要求 `memory.backend` 为 `"hindsight"` 或 `"mnemopi"`；默认 `memory.backend` 为 `"off"`。
- 工具级参数：仅 `query` 必需；`context` 可选。两者均为普通字符串，没有模式级的最小长度限制。
- Hindsight 预算来自 `hindsight.recallBudget`，默认 `"mid"`。
- Hindsight `reflect` 在此没有客户端侧令牌上限参数；其请求截止时间默认为 `hindsight.reflectTimeoutMs = 120_000`。
- Hindsight bank 初始化每个会话状态最多跟踪 `MISSION_SET_CAP = 10_000` 个 bank id，然后丢弃排序集合的一半。
- Mnemopi 结果数量由 `mnemopi.recallLimit` 限制，默认 `8`，运行时钳制为至少 1；每条召回内容预览默认上限为 500 个字符。

## 错误

- 当 `memory.backend == "mnemopi"` 但无状态存在时，抛出 `Mnemopi backend is not initialised for this session.`。
- 当 `memory.backend == "hindsight"` 但无状态存在时，抛出 `Hindsight backend is not initialised for this session.`。
- Hindsight HTTP、fetch 和超时失败会变为 `HindsightError`；HTTP 错误在可用时包含 `statusCode` 和解析后的 `details`。
- Hindsight `ensureBankExists(...)` 失败会在 debug 级别记录并对调用方隐藏；只有后续的 reflect 请求可能显式失败。
- Mnemopi 召回按目标捕获失败并记录日志。健康目标仍会贡献；如果每个尝试的目标都失败，则抛出原始错误或多 bank 的 `AggregateError`，而不是转换为无信息文本。
- 工具捕获的非 `Error` 失败会在重新抛出前规范化为 `new Error(String(err))`。

## 注释

- 共享后端详情见 `docs/tools/retain.md`：存储、子代理别名、bank 作用域、种子心理模型和提示词注入。
- Hindsight `reflect` 不直接读取缓存的 `<mental_models>` 块。它通过 bank 内容向 Hindsight 服务器查询。同一会话可能另有开发者指令中的心理模型上下文。
- Hindsight 的 reflect 和 retain mission 是 bank 级服务器设置，而非每请求负载。该工具仅在反思前尽力确保它们存在。
- Mnemopi `reflect` 是本地召回加格式化。它并未实现通用面向模型的 `reflect` 提示词所承诺的综合生成。
