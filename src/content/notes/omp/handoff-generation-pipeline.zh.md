---
title: "`/handoff` 生成管线"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/handoff-generation-pipeline'
published: true
---

本文档描述 coding-agent 如何实现 `/handoff`：触发路径、oneshot 生成、会话内 compaction 提交、持久化与 UI 行为。

## 范围

涵盖：

- 交互式 `/handoff` 命令分发
- `AgentSession.compact(focus, { mode: "handoff" })` 生命周期
- `SessionHandoff.generateDocument(...)` 与 `generateHandoffFromContext(...)` 的请求形态与兼容性重试
- handoff 文档如何作为 compaction 条目提交
- 成功、取消和失败时的 UI 行为

不涵盖：

- 通用树导航/分支内部实现
- 会话命令（`/new`、`/fork`、`/resume`）

## 实现文件

- [`src/slash-commands/builtin-registry.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/slash-commands/builtin-registry.ts)
- [`src/modes/controllers/command-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/command-controller.ts)
- [`src/modes/controllers/input-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/input-controller.ts)
- [`src/session/session-handoff.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-handoff.ts)
- [`src/session/session-maintenance.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-maintenance.ts)
- [`src/session/agent-session.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/agent-session.ts)
- [`packages/agent/src/compaction/compaction.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/agent/src/compaction/compaction.ts)
- [`packages/agent/src/compaction/messages.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/agent/src/compaction/messages.ts) — 按方法区分的 handoff 上下文包装器
- [`packages/agent/src/telemetry.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/agent/src/telemetry.ts) — 带插桩的 oneshot 与瞬时重试
- [`src/session/session-manager.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-manager.ts)

## 触发路径

`/handoff [focus]` 是 `/compact handoff [focus]` 的别名。两者都通过相同的 compaction 命令处理器分发。SDK 通过 `session.compact(focus, { mode: "handoff" })` 选择模式。

`/handoff --local` 是不使用推理的替代方案。它把活动分支的任务请求、观测到的工具结果计数以及文件工具指名的路径保存为本地制品；它不会 compaction、切换模型或执行任何操作。请检查该文件，在相同工作区启动 `/new`，并附加该文件。重新附加所需图片并检查工作树：被指名的写入路径并不证明写入成功。执行 `/clear` 后，清除前的任务不会被导出。

## 端到端生命周期

### 1) 准备提交

当所选模式在后台运行的时候，`SessionMaintenance.compact()` 会对活动分支和实时消息做快照，而不是中止 agent。它使用与前台模式相同的 `prepareCompaction(...)`、`session_before_compact` hook 和手动 compaction 生命周期事件。准备工作确定 `firstKeptEntryId` 和 `tokensBefore`；没有可摘要内容的会话不会发起 provider 请求。

### 2) 生成文档

`SessionHandoff.generateDocument(focus, options)` 为 compaction 阶段提供文档：

- 需要为选定模型提供 API key/resolver。
- 通过与实时 turn **相同的 side-request 管线**（与 ephemeral turn 共用）构建 handoff 请求：
   1. 渲染 handoff 提示（在密钥混淆之后调用带可选 focus 的 `renderHandoffPrompt(...)`），并把该提示作为 agent 归属的 `user` 消息追加到捕获的消息中。
   2. 为 handoff 模型用 `convertMessagesToLlm(...)` 转换快照（该模型可读取的 snapcompact 归档视图、会话 `transformContext`、LLM 转换与混淆）。
   3. 用 `agent.buildSideRequestContext(llmMessages)` 构建 provider `Context`——即实时系统提示、规范化工具以及与循环匹配的 provider 上下文转换，因此 handoff 就是在缓存前缀上再多一轮。
   4. 用 `AgentSession.sideRequestOptions(...)` 构建选项：循环的会话选项（推理、采样、provider 会话状态）、唯一的 side `sessionId`（`<sid>:side:<snowflake>`）并通过 `parentSessionId` 路由到实时会话的缓存、实时缓存键、service tier/payload hook、`preferWebsockets: false`、`initiatorOverride: "agent"` 以及中止信号。随后 `AgentSession.prepareConversationRequest(...)` 会像该前缀上每个请求一样应用会话的请求策略（External Thinking 下强制关闭推理、省略被降级的推理、重放 Persistent 控制项）。side 会话的 provider 状态在请求结算时释放。
- 混淆最终的 provider 上下文，并通过 host side-stream 传输调用 `generateHandoffFromContext(...)`。
- 对返回的 handoff 文本解除混淆。
- 对于由 `compaction.handoffSaveToDisk` 控制的自动触发生成，在会话的制品目录下写入带时间戳的 `handoff-*.md` 制品。

`generateHandoffFromContext(...)` 位于 `packages/agent/src/compaction/compaction.ts`，与摘要生成相邻。它对调用方构建的 `Context` 发起等价于 `completeSimple` 的 OTEL 插桩 oneshot，用截断后的 compaction 推理、`toolChoice: "none"` 和 `maxTokens: MAX_SUMMARY_TOKENS` 覆盖传入的流选项（摘要输出上限，这样没有自身限制的服务器不会无限流式输出）。

在 oneshot 之前，准备好的上下文（包括 handoff 指令、系统提示和工具 schema）会在本地按模型的上下文窗口计数（`packages/agent/src/output-budget.ts` 中的 `countContextOverrun`）。若请求没有任何空间留给传输层的最小拟合输出，会在网络 I/O 之前失败。该计数不带 tokenizer 余量，因此接近满额的请求仍会发送。

如果 provider 由于只支持自动工具选择而拒绝显式 `toolChoice: "none"`，函数会用 `toolChoice: "auto"` 重试一次。为缓存前缀兼容性，工具仍然保留，但返回的工具调用块会被忽略；只有文本块会被拼接。

每种 tool-choice 通道还采用共享的瞬时 oneshot 重试策略（3 次尝试、500ms 基础退避、遵循 provider 的重试时机）。这与会话的 `auto_retry_*` 生命周期相互独立。

```ts
await generateHandoffFromContext(context, model, {
	streamOptions,
	completeImpl,
	telemetry,
	thinkingLevel,
});
```

`generateHandoff(messages, …)` 仍然为下游调用方导出。它从 `systemPrompt`、`tools` 和 `convertToLlm` 构建基础上下文，然后委托给 `generateHandoffFromContext`；coding-agent 使用可感知上下文的函数，以便 host 转换、混淆、side-stream 路由和缓存键与实时 turn 匹配。

重要的生成特性：

- 该请求共享实时 provider 缓存前缀，因为 `Context` 由与循环相同的转换 + 规范化管线构建，并用该 turn 用过的同一个 `promptCacheKey` 路由。
- handoff 指令是末尾的 `user` 消息，而非 developer 消息，因此缓存前缀仍与之前 turn 对齐（末尾消息是唯一的分歧点）。
- `toolChoice: "none"` 防止普通 provider 上出现有意的工具分派；兼容性重试仅在显式工具选择被拒后使用 `"auto"`。
- 返回的 assistant 内容会过滤为文本块并用 `\n` 拼接；工具调用块被忽略。
- 兼容性重试后若 `stopReason === "error"`，则抛出生成错误。

捕获直接来自 oneshot 响应；不涉及 agent 循环事件或最新 assistant 消息扫描。

### 3) 取消与校验

`abortCompaction()` 或调用方的中止信号会取消生成，或取消一个已准备好、正在等待其提交边界的结果。取消抛出 `CompactionCancelledError`，以信号原因为 `cause`；没有取消的 provider 失败会被报告为失败。正的 `compaction.handoffTimeoutSeconds`（默认 `0`，关闭）会在该截止时间把生成作为失败中止（`Handoff timed out after Ns`），绝不当成取消，并丢弃任何部分文本。缺少内容或缺少 `## Goal` 小节会导致手动 compaction 被拒绝。自动维护可以改为尝试下一个配置的方法。

### 4) 作为 compaction 条目提交

摘要在当前 turn 及其工具结果持久化之后、下一次 provider 调用之前应用，或在会话空闲时应用。如果快照不再位于活动分支上，或者有更新的 compaction 或 reset 取代了它，则结果被丢弃。

标准 compaction 提交：

1. 将文档包装为 compaction 摘要：`upsertFileOperations(document, readFiles, modifiedFiles, …)` 追加准备阶段文件操作中的累计 `<files>` 标签；`{ readFiles, modifiedFiles }` 成为条目 `details`。
2. 通过 `appendCompaction(summary, undefined, firstKeptEntryId, tokensBefore, options)` 追加常规 `CompactionEntry`，带 `details`、`fromExtension: false`、`method: "handoff"` 以及一个预估的 `tokensAfter` 计数。
3. 重建显示上下文，替换实时 agent 消息，重新锚定统计（`rebaseAfterCompaction`），重置计划引用、advisor 运行时（`"handoff"`）和 todo 阶段，并关闭历史已被重写的 provider 会话。
4. 用保存的条目发出 `session_compact` 扩展 hook。
5. 返回 `CompactionResult`。

会话 ID、会话文件和 provider prompt-cache key 保持不变。提交保留从 `firstKeptEntryId` 开始的所有内容，包括 handoff 运行期间到达的消息。在工具轮次之间应用时，它还会在下一次请求之前更新实时循环的上下文。

在 LLM 转换时，`method: "handoff"` 选择 `packages/agent/src/compaction/prompts/handoff-summary-context.md` 而非通用 compaction 包装器。这将该文档标识为先前的 agent 实例的工作上下文，而非新的用户指令。

### 自动 handoff

手动 `/handoff` 与上下文维护方法顺序无关。要自动使用该管线，可在 `compaction.methodOrder` 中包含 `handoff`（默认顺序为 `remote`、`snapcompact`、`handoff`、`shake`、`soft`）。阈值触发的 handoff（post-turn、pre-prompt、mid-turn）和 `incomplete` 恢复会内联生成并提交文档；post-turn handoff 会在本轮运行的 `agent_end` 结算之前完成。输入 `overflow` 会跳过 handoff 生成，因为该请求会携带同样超大的输入——但已经准备好的推测性 handoff 结果仍可在 overflow 恢复期间应用。

异步 compaction（`compaction.asyncEnabled`）也可以在阈值前的区间内推测性生成 handoff 文档，并在跨越阈值时立即提交；参见 `docs/compaction.md`。

如果自动生成没有返回文档、失败或超时，维护会推进到下一个配置的方法。`compaction.handoffSaveToDisk` 默认为 `false`；启用时，只有自动触发的 handoff 会写入额外的 markdown 制品。

## 交互行为

摘要运行期间，常规工作行保持可见。在主视图中，`Esc` 取消待处理的 compaction，而不中断实时响应。成功提交后，共享 compaction UI 会重建 transcript，并保留实时工具和消息组件。
