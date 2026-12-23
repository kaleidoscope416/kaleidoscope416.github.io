---
title: "非压缩自动重试策略"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/non-compaction-retry-policy'
published: true
---

本文档描述由 `AgentSession` 协调、由 `TurnRecovery` 实现的标准 API 错误重试路径。

本文明确排除通过自动压缩进行的上下文溢出恢复。溢出由压缩逻辑处理，另见 [`compaction.md`](/notes/omp/compaction/) 的文档。

## 实现文件

- [`../packages/coding-agent/src/session/agent-session.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/agent-session.ts)
- [`../packages/coding-agent/src/session/turn-recovery.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/turn-recovery.ts) — 重试分类、退避、凭据轮换与模型回退
- [`../packages/coding-agent/src/session/settings.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/settings.ts) — `retry.*` 设置定义
- [`../packages/coding-agent/src/modes/controllers/event-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/event-controller.ts)
- [`../packages/coding-agent/src/modes/controllers/input-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/input-controller.ts)
- [`../packages/coding-agent/src/modes/rpc/rpc-mode.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/rpc/rpc-mode.ts)
- [`../packages/coding-agent/src/modes/rpc/rpc-client.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/rpc/rpc-client.ts)
- [`../packages/coding-agent/src/modes/rpc/rpc-types.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/rpc/rpc-types.ts)

## 与压缩的范围边界

重试与压缩在同一个 `agent_end` 路径中检查，但二者有意分离：

1. `agent_end` 检查最后一条 assistant 消息。
2. 终止停止恢复、请求体超时恢复、Fireworks Fast 回退以及 `TurnRecovery.isRetryableError(...)` 都在常规的回合末压缩检查之前运行。活跃目标模式维护可能会更早检查压缩。
3. 如果启动了重试，该回合的压缩检查会被跳过。
4. 上下文溢出错误由 `AIError.isContextOverflow(...)` 从重试分类中排除。
5. 因此溢出会到达 `SessionMaintenance.checkCompaction(...)`，而不是标准重试。

因此：过载/限流/服务器/网络类故障使用本重试策略；上下文窗口溢出使用压缩恢复。

### Responses 请求体读取超时例外

一个确切的 OpenAI Responses HTTP 408，其错误文本为 `Timed out reading request body`，仅当提供方记录到**实际提交的请求**是全量重放而非 `previous_response_id` 增量时，才具有特殊性。传输层会在首次响应后暴露该全量重放情形。增量和未知/旧式请求形态保留普通的传输重试行为：在增量之后变更历史可能迫使更大规模的全量重放，因此自动本地省略不得仅凭诊断信息推断安全性。在进行任何全量重放恢复之前，会话会保留正常的重放安全否决与重试预算，要求启用压缩且 `compaction.methodOrder` 中包含 `shake`，然后执行一次保守的、以 artifact 为支撑的本地 `shake elide`。一次性标记的作用域是逻辑 prompt 序列，并会被任何产生输出的回合清除，因此一个持续取得进展的长 prompt 可以在其新增长的历史之上恢复后续超时，而连续超时仍只会得到一个变更后的请求；prompt 生成仍作为取消/会话转换的围栏。仅当该操作改写了符合条件的历史记录时才会重试；禁用、无进展、artifact 保存失败、取消、重试预算耗尽，或第二次出现匹配错误时，会终止该回合，而不会用未变更的内容重放。

自动请求体超时恢复只删除符合条件的工具结果文本。它永远不会改写 assistant/user 文本、围栏/XML 块、推理、图片或原生 Responses 重放负载；若会话没有符合条件的工具结果，就会终止，而不是提交另一个未变更的请求。

这不是上下文溢出或负载拒绝处理，也不确立提供方字节限制或网关原因。它从不遍历已配置的压缩方法，因此不会选择远程压缩、handoff 或 snapcompact；普通 408/429/5xx 重试保持不变。

## 重试分类

`TurnRecovery.isRetryableError(...)` 需要满足以下全部条件：

- assistant `stopReason === "error"`
- 消息**不是**上下文溢出
- 不是 usage-preflight 阻断、特殊处理的全量重放 Responses 请求体读取超时，也不是 Anthropic HTTP 400 拒绝修改最新 assistant 的 thinking
- 以下之一：
   - 停止原因是分类器拒绝（`stopDetails.type` 为 `"refusal"` 或 `"sensitive"`）
   - 该错误是符合凭据轮换条件的账户级策略拒绝
   - 规范化后的 `AIError` 分类为可重试（包括过期的 Responses 重放、瞬时传输/提供方故障以及用量限制）

重试分类通过 `AIError.classifyMessage(...)` 执行，在存在持久化的 `errorId`/状态时使用它们，并通过提供方感知的消息分类予以补充。它并非仅依赖正则表达式策略，不过旧式/仅字符串的提供方故障仍使用文本分类。

重试还要求没有不安全的可重放输出：已提交的非空白可见文本、图片、工具调用和 Anthropic server-tool 块通常会阻止重放。仅有 thinking 和仅有空白内容的部分输出可以安全丢弃并重试。分类器拒绝使用同样的否决条件。

对于分类器拒绝、格式错误的函数响应和可重试故障，存在一个“已证实未执行工具”的例外：每个已发出的调用都必须有一个后续合成结果，且 `details.executed === false`，同时不得有图片、server tools 或已提交文本。任何真实结果或缺失证明都会保留否决条件。恢复过程会保留这些 assistant/result 对，以便续跑时重新发出未执行的调用。

当前的可重试类别包括：

- 瞬时传输/封装失败，包括 `message_start` 之前的 Anthropic 流封装失败
- 过载/提供方返回错误措辞
- 限流/用量限制/请求过多
- 类 HTTP 服务器错误类别：429、500、502、503、504
- 服务不可用/服务器/内部错误
- 提供方建议重试的措辞，包括 OpenAI 的 `retry your request` 失败
- 网络/连接/socket 故障、连接被拒绝/关闭、上游连接/头部前重置、socket hang up、timeout/timed out、fetch failed、terminated、重试延迟措辞以及意外的 socket 关闭消息
- 在 `response.completed` 之前上游 WebSocket 提前关闭，包括在 HTTP 200 SSE 响应内部传递的网关 `stream_incomplete` 故障；终结性 HTTP 客户端错误和不安全的可重放输出仍会阻止重试

规范化分类器通过结构化标志/状态和提供方感知的文本模式识别上述瞬时类别。分类器拒绝仍是独立的类型化 `stopDetails` 决策。

在 `isRetryableError(...)` 之外，当没有进行中的用户、dispose 或 streaming-edit-guard 中止时，内容为空的通用中止可以进入同一个重试引擎。一个被中断的回合若其工具调用已具有匹配结果，也可以安全续跑：失败的 assistant/tool-result 序列会被保留，以便不重放已完成的副作用。已解析的流停滞与 HTTP/2 流重置（`NGHTTP2_INTERNAL_ERROR`、`NGHTTP2_REFUSED_STREAM`、`HTTP2StreamReset`）使用相同的保留并继续路径。当每个已发出的工具调用都有结果后，Cursor 空闲停滞恢复会继续；Connect 流已被空闲中止关闭。HTTP/2 RST 也是如此：流已经死亡。一个仅文本的回合（无工具调用）在回复文本已渲染后于流中途失败时，无法在不重复该文本的情况下重放，因此它会保留部分回合，并使用开发者提醒（`stream-stall-continue.md`）继续从停止处恢复；在启用自动重试时，每个 prompt 最多尝试 3 次（`TurnRecovery.handleCommittedTextStreamStall`）。

不可重试的硬错误在恢复方式为切换模型时可以查询已配置的回退链；若没有成功切换，它们不会退避并重试同一个故障模型。`retry.fallbackOn` 收窄哪些错误会查询回退链：`usage-limit` 让其他所有错误都留在当前模型上（可重试错误会退避并重试直到预算耗尽，硬错误则直接暴露），而 `except-usage-limit` 让用量限制不进入回退链。Fireworks Fast-to-base 降级是一种内置的一次性安全网，即使 `retry.enabled` 为 false 也可运行。

无法重放其已提交文本的格式错误函数故障会保留该回合，并追加一条纠正性的开发者提醒，每个 prompt 最多续跑三次。这些终止停止续跑与标准重试生命周期相互独立。

重试状态由 `TurnRecovery` 持有：

- 重试尝试计数器（`0` 表示空闲）
- 重试生命周期 promise 与 resolver
- 重试退避中止控制器

流程（`#handleRetryableError`）：

1. 读取 `retry` 设置组；当重试被禁用时停止（内置的一次性 Fireworks Fast-to-base 回退除外）。
2. 递增重试尝试计数，并在首次尝试时创建共享的重试生命周期 promise。
3. 计算当前模型的重试预算是否耗尽。
4. 分类错误、解析重试时序，并计算有上限的抖动退避：`min(retry.baseDelayMs * 2^(attempt-1), 8000ms) * (75–100% jitter)`。过期的 OpenAI Responses 重放错误会重置提供方会话并使用延迟 `0`。
5. 对于用量限制，当对应的重置策略允许时，立即应用成功的凭据切换或已储备的 Claude/Codex 重置；否则等待提供方提示时间与下一个暂时被阻止的同级凭据中较早者。
6. 如果请求携带了降级的 reasoning（将其省略），或中途停止且输出可安全重放（重新采样），则 `reasoning_extraction` 拒绝会获得同模型重试。如果同模型拒绝该次重试，则已配置的回退链获得下一次尝试。如果没有回退接管，则只有仅流式输出 reasoning 的拒绝才有资格在较低的支持 effort 下再进行一次请求，且须在 `retry.maxRetries` 范围内。不会改写任何用户指令或工具结果，也不会将其发送给辅助模型。effort 变更仅作用一次推理，而不会作用于剩余会话；不变的 minimum effort 或再次拒绝会结束恢复。
7. 在允许时，查询已配置的模型回退链。`retry.fallbackOn` 决定该错误类别是否可以（`any`、`usage-limit`、`except-usage-limit`）。切换使用延迟 `0`；分类器拒绝和账户策略拒绝在其他情况下仅当凭据或模型切换成功时才会继续。thinking-loop 重定向保持在同一模型上；在等待上限内，暂时被阻止的同级凭据优先于模型回退。
8. 如果当前模型的重试预算已耗尽，则停止，除非模型切换或已确认的凭据重置允许继续。回退模型会获得新的重试预算；凭据恢复保留累计计数。已知的仅 thinking 流关闭路由有一次重试上限，而不是完整的已配置预算。
9. 如果最终延迟超过 `retry.maxDelayMs` 且未发生凭据/模型切换，则在不休眠的情况下发出最终失败，除非 `retry.waitForUsageReset` 明确允许权威的用量重置等待。
10. 记录可恢复错误，发出 `auto_retry_start`，并从活跃上下文中移除失败的 assistant，除非要保留已解决的被中断工具回合或已证实未执行的工具调用/结果对。
11. 在支持中止的休眠之后，通过 post-prompt 任务调度器为同一 prompt generation 调度 `agent.continue()`。

### 什么会重置重试计数器

`#retryAttempt` 在以下情况下重置为 `0`：

- 重试开始后第一条成功的非错误、非中止 assistant 消息（发出 `auto_retry_end { success: true }`）
- 退避休眠期间取消重试
- 超过最大重试次数路径
- 超过最大延迟路径
- 分类器拒绝或硬错误且未应用回退模型
- 后续错误在没有重试或压缩续跑的情况下结算

重试链结束时，重试 promise 会 resolve 并清除。

## 退避与最大尝试次数语义

设置：

- `retry.enabled`（默认 `true`）
- `retry.maxRetries`（默认 `10`）
- `retry.baseDelayMs`（默认 `500`）
- `retry.maxDelayMs`（默认 `300000`，即 5 分钟；`<= 0` 禁用快速失败上限）
- `retry.waitForUsageReset`（默认 `false`；允许由提供方定时的用量重置超过延迟上限）

尝试次数编号：

- 尝试计数器在最大次数检查之前递增
- 开始事件使用当前尝试次数（从 1 开始）
- 超过最大次数的结束事件报告 `attempt: this.#retryAttempt - 1`（最后一次尝试的重试计数）

默认设置下的退避序列，未加抖动前：

- 第 1 次尝试：500 ms
- 第 2 次尝试：1000 ms
- 第 3 次尝试：2000 ms
- 第 4 次尝试：4000 ms
- 第 5 次尝试及以上：8000 ms

实际本地休眠时间为标称值的 75–100%，与 Anthropic 风格的重试抖动一致，使并发会话不会同步重试。

延迟覆盖输入可来自解析后的重试响应头（`retry-after-ms`、`retry-after`、`x-ratelimit-reset-ms`、`x-ratelimit-reset`）或用量限制退避。在没有提供方时序信息时，已识别的并发/限流原因可以施加各自的等待窗口。凭据/模型回退切换将延迟设为 `0`；否则解析出的提示可以延长受上限约束的本地延迟。

如果延迟超过 `retry.maxDelayMs` 且没有切换成功，重试通常会立即失败。`retry.waitForUsageReset: true` 仅在时序具有权威性时（解析出的提供方重置时序或完整的用量报告未来重置），才允许更长的用量限制等待，而不是猜测的耗尽退避。长等待仍可中止，并被分块以避免计时器溢出；它们也会保持 unattended/subagent 运行。

用量限制等待运行到墙钟截止时间，因此机器休眠期间经过的时间也会计入重置；普通退避保持单调。

## 中止机制

### 显式中止重试

`abortRetry()`：

- 中止 `#retryAbortController`（如果存在）
- resolve 重试 promise（`#resolveRetry()`），使等待者解除阻塞

如果中止发生在休眠期间，catch 路径会发出：

- `auto_retry_end { success: false, finalError: "Retry cancelled" }`
- 重置尝试/控制器

### 全局操作中止的交互

`abort()` 在取消活跃 agent 流之前调用 `abortRetry()`。这保证了当用户发出通用中止时，重试退避会被取消。

### TUI 交互

在 `auto_retry_start` 时，EventController（`#handleAutoRetryStart`）：

- 停止 working loader 并清空状态容器
- 渲染一个文本为 `Retrying (attempt/maxAttempts) in Ns… (esc to cancel)` 的 `retryLoader`

`Esc` 取消根据实时会话状态进行分派，而不是使用替换后的处理器：input controller 检查 `viewSession.isRetrying` 并调用 `viewSession.abortRetry()`（与其压缩/handoff 中止检查并列）。

在 `auto_retry_end`（`#handleAutoRetryEnd`）时，它停止并清除 `retryLoader` 与状态容器。

## 流式与 prompt 完成行为

在 `agent.prompt(...)` 返回后，`prompt()` 最终会等待 `#waitForPostPromptRecovery()`；该循环会与 TTSR 恢复及延迟的 post-prompt 任务一起等待重试生命周期 promise。

重试生命周期 promise 属于逻辑 prompt 执行，但它的 resolve 并不是持久化或事件传递屏障。核心事件订阅者异步运行：成功的重试恢复即便在重试 promise resolve 之后，也可能仍在改写持久化错误注解，然后才发出 `auto_retry_end`。

在 prompt 之后解绑监听器或释放会话的无头调用方应先等待会话结算：

```ts
await session.prompt(input);
await session.waitForIdle();
unsubscribe();
await session.dispose();
```

`AgentSession.waitForIdle()` 会排空核心流式处理、待处理的 advisor card 事件、内部会话事件处理器和延迟恢复。它会重新检查在结算期间启动的流式处理和事件处理器。这使得成功重试的 `auto_retry_end` 在调用方解绑之前仍然可观察，同时不改变重试策略，也不改变 `agent_end` 相对于 `auto_retry_end` 的顺序。

该屏障不会等待公共订阅者启动的任意异步工作。应在会话自身等待其完成的回调之外调用它；否则排空过程可能等待自己的调用方。该屏障本身没有超时，因此宿主仍需要为停滞的工作设置外部截止时间。

## 控制项：设置与 RPC

### 配置项

定义于 `packages/coding-agent/src/session/settings.ts`：

- `retry.enabled`
- `retry.maxRetries`
- `retry.baseDelayMs`
- `retry.maxDelayMs`
- `retry.waitForUsageReset`（默认 `false`）
- `retry.modelFallback`（默认 `true`；控制已配置的重试模型回退切换）
- `retry.fallbackOn`（默认 `"any"`；`"usage-limit"` 或 `"except-usage-limit"` 限制哪些错误会遍历回退链）
- `retry.rateLimitWalksChain`（默认 `false`；为 `true` 时，一旦限流导致回合失败就立即遍历回退链，包括在已签名 thinking 之后，而不是让故障模型耗尽整个重试预算）
- `retry.fallbackChains`
- `retry.fallbackRevertPolicy`（默认 `"cooldown-expiry"`；`"never"` 禁用自动恢复）
- `retry.usageAwareFallback`（默认 `false`；针对受支持的 coding-plan 用量报告运行 preflight）
- `retry.usageReservePct`（默认 `10`；剩余配额保留阈值）
- `retry.usageReservePolicy`（默认 `"confirm"`；也支持 `"auto"` 和 `"fail-closed"`）

会话中的程序化开关：

- `setAutoRetryEnabled(enabled, persist = false)` 应用会话作用域的 `retry.enabled` 覆盖；将 `true` 作为第二个参数传入以写入全局设置
- `autoRetryEnabled` 读取 `retry.enabled`
- `isRetrying` 报告重试生命周期 promise 是否活跃

### RPC 控制

RPC 命令接口：

- `set_auto_retry` → `session.setAutoRetryEnabled(command.enabled)`
- `abort_retry` → `session.abortRetry()`

客户端辅助方法：

- `RpcClient.setAutoRetry(enabled)`
- `RpcClient.abortRetry()`

## 事件发出与失败暴露

会话级重试事件：

- `auto_retry_start { attempt, maxAttempts, delayMs, errorMessage, errorId? }`
- `auto_retry_end { success, attempt, finalError?, retryErrors? }`
- `retry_fallback_applied { from, to, role, reason? }`
- `retry_fallback_succeeded { model, role }`

`from`、`to` 和 `role` 保留其现有的选择器语义。
可选的 `reason` 使用触发性的健康快照或提供方错误来解释该决策。TUI 会在 source-to-target 警告下方显示经过净化、有长度限制的预览；扩展与 RPC 接收完整原因。
用量 preflight 通知区分不符合计划的账户、已耗尽或被阻止的账户，以及已配置的保留阈值。在可用时，它们会包含距离最早报告的未来重置的时间，并说明该次尝试没有向源模型发送请求。
启动配额跳过在 `modelFallbackMessage` 中使用同样的解释。请求失败通知包含提供方的错误，而不是暗示发生了 preflight 跳过。agent loop 自行结束的回合（例如，在模型持续遗漏软性工具要求之后）显示 `Turn stopped: …` 而不是 `Request failed: …`，因为并没有请求失败。每次切换还会在回退的 `model_change` 条目上记录其原因（参见 `docs/session.md`）。

成功时，`auto_retry_end` 还携带增量字段 `retryErrors`：重试链留下的每个持久化错误条目对应一个 `RetryErrorUpdate`（`entryId`、`persistenceKey?`、`note`、`retryRecovery`），记录恢复是如何发生的（`recovery`：`plain`/`wait`/`credential`/`model`，外加人类可读的 `note`，例如 `rate-limited; switched account; retried`），以及哪条成功消息取代了每个错误（`supersededBy`，包含 timestamp/provider/model/responseId）。扩展和 RPC 消费者接收相同的字段。

传播：

- 通过 `AgentSession.subscribe(...)` 发出
- 作为扩展事件转发给 extension runner
- 在 RPC 模式下，直接作为 JSON 事件对象转发（`session.subscribe(event => output(event))`）
- 在 TUI 中，由 `EventController` 消费用于 loader/错误界面

最终失败暴露：

- 在超过最大次数、最大延迟失败或取消时，`auto_retry_end.success === false`
- TUI 显示：`Retry failed after N attempts: <finalError>`
- 扩展/hooks 接收带有相同字段的 `auto_retry_end`
- RPC 消费者在 stdout 流上接收相同的事件对象

### ACP 通知

ACP 通过 JSON-RPC 扩展通知传递重试进度。

| 方法 | 参数 |
| --- | --- |
| `_omp/retry/start` | `sessionId`、`attempt`、`maxAttempts`、`delayMs`、`errorMessage` |
| `_omp/retry/end` | `sessionId`、`attempt`、`success`、可选的 `finalError` |

`sessionId` 是 ACP 会话句柄。start 报告已调度的重试尝试及其以毫秒为单位的等待时间。end 报告重试序列的结果。`success: false` 涵盖失败和取消。对于已取消的 prompt，`session/prompt` 响应携带 `stopReason: "cancelled"`。

错误消息省略本地 HTTP 请求诊断信息。agent 会缓冲这些实时通知，直到客户端知晓该会话。会话重放读取已存储的 transcript。

## 永久停止条件

当以下任一情况发生时，重试会停止且不会自动续跑：

- `retry.enabled` 为 false（内置 Fireworks Fast-to-base 降级与独立终止停止处理除外）
- 错误未归类为可重试，且没有符合条件的硬错误模型切换成功
- 错误为上下文溢出（委托给压缩路径）
- 超过最大重试次数且没有可用回退模型
- 提供方要求的延迟超过 `retry.maxDelayMs`，没有可用的凭据/模型切换，且权威用量重置选择加入不适用
- 用户取消重试（`abort_retry` 或在重试 loader 期间按 `Esc`）
- 全局中止（`abort`）会先取消重试

计数器重置后，后续出现可重试错误时仍可启动新的重试链。

## 运行注意事项

- 分类使用规范化的 `AIError` 标志/状态以及提供方感知的文本回退；它不限于结构化错误，也不只依赖正则匹配。
- 重试在再次续跑前会从**运行时上下文**中剥离失败的 assistant 错误，但会话历史仍保留该错误条目。当重试链最终成功时，链中的每个持久化错误条目都会标记一个 `retryRecovery` 标记（`status: "recovered"`，外加 kind/attempt/note 和取代它的消息；错误已失去意义的条目则携带 `status: "superseded"`）。终端 transcript 和会话树会显示带有错误预览的暗淡备注。对于模型回退，它命名成功请求的提供方/模型路由，而不是该提供方选择的上游模型。这种显示在实时状态（通过成功事件的 `retryErrors`）和重新打开会话后都有效。错误条目仍被排除在重建的 LLM 上下文之外。
- `RpcSessionState` 当前暴露 `autoCompactionEnabled`，但不包含 `autoRetryEnabled` 字段；RPC 调用方必须自行跟踪其开关状态，或通过其他 API 查询设置。
- 模型回退变更会追加临时的 `model_change` 条目，并可能在其冷却时间到期后恢复主模型，具体取决于 `retry.fallbackRevertPolicy`。
- 当最新 assistant 回合携带来自不同模型的已签名或被隐去的 thinking，且随后会对签名模型再进行一次尝试时，同一提供方的 Anthropic 回退候选会被跳过；分类器拒绝、账户策略拒绝、不可重试错误、等待超过 `retry.maxDelayMs`、重试预算耗尽，或（仅在 `retry.rateLimitWalksChain` 为 `true` 时）签名模型上的限流，会转向该候选，并且 Anthropic 会丢弃新模型无法读取的较早 thinking 块。例外是由权威用量重置选择加入（`retry.waitForUsageReset`）等待的、超过 `retry.maxDelayMs` 的用量限制等待：签名模型会在重置后重试，因此该候选保持跳过。当分类器拒绝的回退额度仍可兑换时，只有该额度的目标模型可以通过。
- 当启用 `retry.usageAwareFallback` 时，用量感知 preflight 会在向提供方发出请求之前运行。它优先选择健康的同提供方 coding-plan 账户，而不是已配置的模型回退；普通的已配置 API key 被排除在外。未知/未映射的用量采取失败开放策略。`retry.modelFallback` 控制模型切换，而不是 preflight 的账户选择或 `"fail-closed"` 策略。处于保留阈值时，`"confirm"` 会询问交互式会话，若被拒绝则保留当前模型；没有确认界面的会话会自动应用符合条件的回退。`"auto"` 无需询问即应用符合条件的回退。`"fail-closed"` 拒绝处于保留阈值或已耗尽的用量，而不是将其花掉或选择回退。其他策略下，已耗尽的用量会应用符合条件的回退，而无需保留确认。
- 活跃模型没有可用凭据的 prompt 会在以 `No API key found` 失败之前遍历 `retry.fallbackChains`（受 `retry.modelFallback` 控制）。该切换未固定，因此 `cooldown-expiry` 会在主模型凭据恢复后恢复主模型。
