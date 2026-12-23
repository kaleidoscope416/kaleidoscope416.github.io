---
title: "压缩与分支摘要"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/compaction'
published: true
---

压缩和分支摘要是两种机制，它们让长会话在不丢失先前工作上下文的情况下保持可用。

- **压缩（Compaction）** 将当前分支上的旧历史改写为摘要。
- **分支摘要（Branch summary）** 在 `/tree` 导航期间捕获被放弃的分支上下文。

两者都会持久化为会话条目，并在重建 LLM 输入时转换回用户上下文消息。

## 关键实现文件

- `packages/agent/src/compaction/compaction.ts`（上下文已满时的摘要生成与交接文档生成）
- `packages/snapcompact/src/snapcompact.ts`（snapcompact 策略：历史归档为稠密位图图像）
- `packages/agent/src/compaction/branch-summarization.ts`
- `packages/agent/src/compaction/pruning.ts`
- `packages/agent/src/compaction/compaction-v2-streaming.ts`（提供商原生的流式压缩）
- `packages/agent/src/compaction/shake.ts`（机械式内容省略）
- `packages/agent/src/compaction/utils.ts`
- `packages/agent/src/compaction/openai.ts`
- `packages/agent/src/compaction/messages.ts`（共享的 LLM 转换与摘要包装）
- `packages/coding-agent/src/session/session-context.ts`（上下文与记录组装）
- `packages/coding-agent/src/session/session-manager.ts`
- `packages/coding-agent/src/session/agent-session.ts`
- `packages/coding-agent/src/session/session-maintenance.ts`（自动维护编排）
- `packages/coding-agent/src/session/messages.ts`
- `packages/coding-agent/src/extensibility/hooks/types.ts`
- `packages/coding-agent/src/session/context-settings.ts`（`compaction.*`、`snapcompact.*`、`branchSummary.*` 定义）

## 会话条目模型

压缩和分支摘要是一等会话条目，而不是普通的 assistant/user 消息。

- `CompactionEntry`
   - `type: "compaction"`
   - `summary`，可选的 `shortSummary`
   - `firstKeptEntryId`（压缩边界）
   - `tokensBefore`
   - 可选的 `details`、`preserveData`、`fromExtension`
   - 可选的 `method`、`tokensAfter`、`warning`（维护/显示元数据）
   - 可选的 `providerReplayThroughEntryId`（原生重放快照覆盖的最后条目）
- `BranchSummaryEntry`
   - `type: "branch_summary"`
   - `fromId`、`summary`
   - 可选的 `details`、`fromExtension`

当重建上下文（`buildSessionContext`）时：

1. 活动路径上 `options.model` 可读取的最新一次压缩（省略该选项时可为任意压缩，且对记录而言始终如此；见下文）会被转换为一条 `compactionSummary` 消息。
2. 从 `firstKeptEntryId` 到压缩点的保留条目会被重新纳入。
3. 路径上较晚的条目会被追加。
4. `branch_summary` 条目会被转换为 `branchSummary` 消息。
5. `custom_message` 条目会被转换为 `custom` 消息。

这些自定义角色随后在 `convertToLlm()` 中转换为面向 LLM 的消息：`compactionSummary` 和 `branchSummary` 会变成通过静态模板渲染的用户消息

- `packages/agent/src/compaction/prompts/compaction-summary-context.md`
- `packages/agent/src/compaction/prompts/branch-summary-context.md`
- `packages/agent/src/compaction/prompts/handoff-summary-context.md`（当 `method === "handoff"` 时）

带有有序归档块的 snapcompact 摘要会绕过这些包装，直接发送引导语加归档块。`custom` 消息通常作为 developer 消息按其原始内容（不加摘要模板）透传。

原生重放还要求匹配的提供商以及活动模型上的 Responses 系列 API。独立的原生压缩端点并不会让 Chat Completions 或 Anthropic 编码器获得消费其输出的能力。

禁用未来的原生压缩不会禁用对现有 payload 的正常重放。压缩准备有单独且更严格的复用策略：本地摘要必须重新展开原始消息，而不能把不透明占位符当作可读摘要。

LLM 上下文是为读取它的模型构建的。当活动模型无法重放最新的 OpenAI payload 时（例如另一个提供商，包括 `openai` ↔ `openai-codex`），上下文会立足于它可读取的最新一次压缩，并携带那一次不可读压缩之后的原始历史；当两个模型立足于不同的边界时，模型切换会重建代理的消息。随后提示前阈值会度量该历史，因此窗口无法容纳它的目标模型会在首次请求前进行压缩。重试回退和上下文提升会按候选模型将要读取的上下文来判断候选模型的窗口，而计划审批的优先压缩流程会跳过其 payload 无法被执行模型重放的原生方法。当该模型无法容纳压缩后的历史时，该流程会以活动模型的交接（handoff）开始，即使 `compaction.methodOrder` 中未包含 `handoff`：一次请求即可代替对全部该历史的摘要。`/switch` 和 Alt+P 会立即切换；目标模型在下一轮会压缩其读取的历史（见下文的空闲模型切换触发器），而 shake、spotlight、smolscan 和逐轮裁剪会像处理其他历史一样裁剪不可读原生压缩之后的历史。同样，当重试回退临时替代主模型时，压缩会跳过其 payload 无法被主模型重放的原生方法，因为会话最终会返回主模型。

## 压缩流水线

### 触发器

压缩/上下文维护可以通过六种方式运行：

1. **手动上下文压缩**：`/compact [instructions]` 调用 `AgentSession.compact(...)`。它按 `compaction.methodOrder` 依次执行，当该顺序省略 `soft` 时回退到 `soft`，因此手动压缩总会执行压缩；`/compact <mode>` 保留该模式固定的调用链。
2. **自动溢出恢复**：在同模型 assistant 错误匹配上下文溢出之后。
3. **自动不完整输出恢复**：在同模型 assistant 消息以 `stopReason === "length"` 结束时（包括 OpenAI/Codex 的 `response.incomplete` 以及 Anthropic 的输出/上下文限制），受下述输出上限检查约束。
4. **自动阈值维护**：在成功的一轮之后，当上下文超过解析后的阈值时。
5. **轮中阈值维护**：当工具循环的一轮越过阈值且 `compaction.midTurnEnabled !== false` 时，在下一次提供商请求之前运行。子代理会话始终运行此检查：`createSubagentSettings` 为子代理固定开启 `compaction.midTurnEnabled`，因为整个任务就是一轮，否则轮后维护只会在运行已经结束后才触发。
6. **空闲维护**：`runIdleCompaction()` 可以以原因 `"idle"` 调用同一自动维护路径。

### ACP 通知

ACP 会话将自动维护作为 JSON-RPC 扩展通知转发：

| 方法 | 参数 |
| --- | --- |
| `_omp/compaction/start` | `sessionId`, `reason`, `action` |
| `_omp/compaction/end` | `sessionId`, `action`, `aborted`, `willRetry`, optional `skipped`, `errorMessage`, `tokensBefore` |

未实现这些通知的客户端可以忽略它们。

### 压缩形态（示意）

```text
Before compaction:

  entry:  0     1     2     3      4     5     6      7      8     9
        ┌─────┬─────┬─────┬──────┬─────┬─────┬──────┬──────┬─────┬──────┐
        │ hdr │ usr │ ass │ tool │ usr │ ass │ tool │ tool │ ass │ tool │
        └─────┴─────┴─────┴──────┴─────┴─────┴──────┴──────┴─────┴──────┘
                └────────┬───────┘ └──────────────┬──────────────┘
               messagesToSummarize            kept messages
                                   ↑
                          firstKeptEntryId (entry 4)

After compaction (new entry appended):

  entry:  0     1     2     3      4     5     6      7      8     9      10
        ┌─────┬─────┬─────┬──────┬─────┬─────┬──────┬──────┬─────┬──────┬─────┐
        │ hdr │ usr │ ass │ tool │ usr │ ass │ tool │ tool │ ass │ tool │ cmp │
        └─────┴─────┴─────┴──────┴─────┴─────┴──────┴──────┴─────┴──────┴─────┘
               └──────────┬──────┘ └──────────────────────┬───────────────────┘
                 not sent to LLM                    sent to LLM
                                                         ↑
                                              starts from firstKeptEntryId

What the LLM sees:

  ┌────────┬─────────┬─────┬─────┬──────┬──────┬─────┬──────┐
  │ system │ summary │ usr │ ass │ tool │ tool │ ass │ tool │
  └────────┴─────────┴─────┴─────┴──────┴──────┴─────┴──────┘
       ↑         ↑      └─────────────────┬────────────────┘
    prompt   from cmp          messages from firstKeptEntryId
```

### 溢出/不完整恢复与阈值/空闲维护

这些自动路径被有意设计为不同：

- **溢出恢复**
   - 触发条件：检测到当前模型的 assistant 错误为上下文溢出，且该错误不早于最新一次压缩。
   - 重试前，失败的 assistant 错误消息会从活动代理状态中移除。
   - 首先尝试上下文提升；如果配置了更大的模型可用，代理会切换模型并在不压缩的情况下重试。
   - 如果上下文提升不可用且压缩已启用，自动维护会以 `reason: "overflow"` 和 `willRetry: true` 遍历 `compaction.methodOrder`；会跳过 handoff，因为它的请求会复用溢出的输入。
   - 成功后，会调度 `agent.continue()` 以重试该轮。

- **不完整输出恢复**
   - 触发条件：同模型 assistant 消息以 `stopReason === "length"` 结束，且该消息不早于最新一次压缩。
   - 当窗口低于压缩阈值且该轮交付了文本或工具调用时，被截断的轮次会被保留并显示输出上限警告；压缩无法提高输出上限。
   - 否则会从活动状态中移除不完整的 assistant，并首先尝试上下文提升。
   - 在维护启用时，低于阈值的无输出轮次会在不压缩的情况下重试；仅含推理且因输出上限停止的情况还会收到一条 developer 提醒，要求以更小的步骤行动。
   - 超过阈值（或窗口未知）时，自动维护会以 `reason: "incomplete"` 和 `willRetry: true` 遍历 `compaction.methodOrder`。与溢出不同，可达的 `handoff` 可以运行，因为输入仍然可用。
   - 连续无文本或工具调用的恢复最多三次；新的用户输入或可操作的输出会重置计数器。达到上限后会阻止自动继续并报告可操作的失败。
   - 恢复成功后会调度继续执行。

- **阈值维护**
   - 触发条件：成功的非错误 assistant 消息，其调整后的上下文 token 数超过 `resolveThresholdTokens(...)`。度量值来自 `calculateContextTokens(...)`，它会减去提供商侧的编排 token（可计费，但从不重放到对话前缀中），以免自动压缩和上下文提升阈值被它们抬高。
   - 当 `compaction.midTurnEnabled !== false` 时，轮中维护还会在下一次提供商请求前检查安全的工具循环边界。
   - 初始触发使用调整后的提供商用量，并以存储对话的估计值作为下限；裁剪不会追溯减少刚刚计费的提示。回收的 token 会影响后续维护目标。早于最新压缩的用量会被忽略，转而使用实时的存储估计值。
   - 轮后压缩之前会先尝试上下文提升。
   - 如果上下文提升不可用，自动维护会以 `reason: "threshold"` 和 `willRetry: false` 遍历 `compaction.methodOrder`。
   - 每个方法（包括 `handoff`）都会内联运行：轮后维护会在运行的 `agent_end` 落定之前生成交接文档并将其作为压缩条目提交，因此落定时的 `willContinue`/`yielded` 会反映是否实际调度了继续执行。
   - 成功后，如果 `compaction.autoContinue !== false`，轮后维护会调度一个由代理编写的 developer 自动继续提示，来源为 `prompts/system/auto-continue.md`；轮中维护从不调度单独的继续执行，因为核心循环已经负责下一次提供商请求。

- **空闲维护**
   - 触发条件：未在流式传输且未在压缩时调用 `runIdleCompaction()`；它会先取消待处理的缓存预热刷新，以免热重放与摘要竞争。空闲计时器属于会话的空闲维护调度器，交互式 TUI 会为屏幕上显示的会话启用它（见 [SDK 空闲维护](/notes/omp/sdk/#idle-maintenance)）。它在一轮落定后开始计时——没有实时、已接纳、已排队或已调度的任务，也没有可能唤醒会话的后台任务或投递——前提是编辑器中没有草稿且上下文达到或超过 `compaction.idleThresholdTokens`；有草稿时会推迟到草稿被清空，届时以新的延迟重新计时。当响应确认了长时层（1h，Anthropic 长保留）prompt-cache 条目——它读取或写入了缓存——计时器会在缓存预热器的刷新点前 5s 触发，即最后一次请求或预热命中后的 `min(90% of TTL, TTL − 10s)`（约 54 分钟），这样摘要请求仍能读取缓存的前缀；在该时间点之后、到期之前落定的一轮会立即压缩。5 分钟的条目从不驱动计时器：它在轮次结束后太快失效，按调度启动压缩不值得。在这种情况下、生命周期未知时，或条目已过期后，计时器会等待 `compaction.idleTimeoutSeconds`。
   - 短时层权衡（有意为之）：回退延迟从一轮落定时刻起算，而缓存生命周期从请求发送时刻起算，因此在默认 300s 延迟下，5 分钟条目之后的空闲摘要总是在过期缓存上运行，并付出冷读完整前缀的代价。这是可接受的，以便短暂休息从不触发压缩；更短的 `compaction.idleTimeoutSeconds` 值（最小 60s）仍可落在条目生命周期之内。
   - 当该流程改写历史时，提示、启动轮次的自定义消息、IRC 唤醒以及后台结果投递都会等待它完成，然后基于压缩后的上下文运行。
   - 使用 `reason: "idle"`，且之后不会自动继续。
   - 不需要热前缀的方法（`spotlight`、`shake`、`smolscan`、`snapcompact`）会在返回的用户下一次提交之前运行，而不是按计时器运行。切换模型还会在下一次用户提交时检查这些方法，而不等待空闲超时，因此切换到一个窗口无法容纳该上下文的模型时会立即落地并在那里压缩，如果上下文仍然不适用则继续进入阈值流程。空闲阈值仍然适用，除非某次切换后的提交会被目标模型自己的阈值流程压缩，此时会从那个更低的触发器开始：该流程无论如何都会压缩，而无前缀方法更适合冷目标。在提交前切换回来会取消切换触发器。代理仍在运行时发送的提交也算数：该流程会在排队消息发出之前、下一个轮次边界或中断之后运行。

### payload 拒绝防护

HTTP 413 / payload 拒绝不会被自动视为 token 溢出。当已知窗口具有至少 10% 的本地估计余量且提供商输入用量在该窗口之内，或存在明确的图像上限证据而没有用量支撑的溢出时，会阻止自动继续并发出 payload 预算警告，而不是进行提升或压缩。

当提供商用量证明是 token 溢出时，维护仍可收缩上下文。对于字节/媒体型的拒绝，会排除 Snapcompact，除非用量证明是 token 溢出且没有明确的媒体上限证据。窗口未知时，维护可以尝试可运行的溢出方法；不可用或无进展的恢复会阻止自动继续，而不是重新提交未改变的历史。

### 实验性的基于笔记的上下文窗口

在 `/settings` 中启用 **基于笔记的上下文窗口（实验性）**；运行中的会话会立即获得这些工具。等效配置为：

```yaml
compaction:
   experimentalContextManagement: true
```

此选择性启用模式用本地上下文窗口边界取代自动摘要重压缩。它也适用于未显式指定模式或聚焦文本的 `/compact`。显式压缩模式和聚焦指令保留其现有行为。

- `context_notes` 在省略 `text` 时读取当前笔记本，在提供 `text` 时替换它，并用 `text: ""` 清空它。
- 笔记本修订是活动分支上的日志条目。只有最新的可见修订会被注入模型上下文，包括在恢复或分叉之后。上下文重置会清空可见笔记本。每次替换限制为 **16,384 UTF-8 字节**；过大的写入会失败且不会替换笔记。
- `new_context` 请求在下一个安全的工具循环边界进行滚动切换。滚动切换会保留完整的近期工具调用/结果单元、笔记本，以及带有用户插话的最新请求，而不调用摘要模型。接近自动阈值时，模型会收到每个窗口一次的提醒，以保存其工作状态。
- `read` 和 `grep` 可以通过 `history://current/full` 恢复原始消息和工具输出。文本包含稳定的条目 ID 和窗口边界。共享选择器可正常工作，例如 `history://current/full:1-200` 和 `history://current/full:raw:1-200`。`?detail=`、`?budget=` 和 `?turns=` 将该分支作为 `history://<id>` 记录读取，包括已压缩的轮次。片段、`full` 后的尾随斜杠以及额外的路径组件会被拒绝。拒绝把自身推理作为文本引回的模型（Claude）会获得不含 assistant 推理的视图。
- 完整历史路由绑定到调用会话的当前分支。它从不回退到另一个已注册代理或磁盘上的会话搜索。现有的 `history://<id>` 路由保留其简洁记录行为。

实验性滚动切换要求有效工具集包含 `context_notes`、`new_context`、`read` 和 `grep`。不包含这全部四个工具的受限会话保留旧版维护。禁用该设置会恢复旧版压缩并禁用实验性工具和完整历史路由；现有笔记仍保留在日志和提供商上下文中。

默认为 `false`。这是持久化笔记和可搜索历史的独立实现，以现有会话日志作为其唯一的记录存储。[^experimental-context-history]

[^experimental-context-history]:
    更早的裁剪或显式的破坏性历史操作无法通过启用该设置来撤销。文本历史将图像表示为标记。笔记本的质量和及时更新仍由模型负责；该模式不会自动生成缺失的笔记。

### Shake 方法

在 `compaction.methodOrder` 中包含 `shake` 会执行内联的本地缩减，而不是调用摘要模型。它使用受保护的近期 token 窗口和最小节省阈值，将符合条件的工具结果和大型围栏/XML 块替换为可恢复的 `local://N.log` 溢出引用，并丢弃较旧的推理块（其文本进入同一溢出）。当前提供商仍能原生重放的推理会被保留，与 `/shake thinking` 一致。自动 shake 会发出正常的自动压缩事件，并带有 `action: "shake"`。

当 shake 无法回收足够上下文以降至恢复带以下时，阈值、不完整输出和溢出恢复会前进到下一个已配置方法；这可以防止重复的空操作 shake 循环。空闲 shake 不使用该回退，因为空闲计时器会在再次运行前重新检查用量。手动 `/shake` 是一个单独的、更激进的命令，可以针对所有符合条件的历史。

手动和自动 shake 会将编辑追加到当前分支。未来的模型请求会重放这些编辑，包括重启之后。记录会保留原始消息并显示压缩分隔线；从分隔线之前分叉会保留其原始上下文。这是上下文缩减，不是从会话文件中删除。

`/shake thinking` 会从模型上下文中排除推理块以及引用被中断推理的隐藏笔记。它会保留当前提供商仍能原生重放的块，并将其报告为已保留。即使没有 shake，拒绝引用推理的模型在恢复会话时也不会收到这些笔记。

### Snapcompact 方法

在 `compaction.methodOrder` 中包含 `snapcompact` 会用本地、确定性的归档流程（来自 `@oh-my-pi/snapcompact` 的 `compact`）取代 LLM 摘要调用：

- 被丢弃的历史会被序列化、折叠空白，并使用整个记录中唯一一种已安装字体打印到模型感知的 PNG 帧上。阅读器决定间距和帧宽，高度贴合打印行数。对于大量 CJK 文本，Auto 使用单元格为 16×22 的 `cjk16-bw` 网格。如果没有已安装的字形覆盖整个记录，正常压缩链会改用文本。显式的 `/compact snapcompact` 从不将历史发送给摘要器。
- 序列化使归档保持对话密集：工具结果按头+尾截断（默认 2,000 字符，头部比例 0.6），工具调用参数值按每个值（500）和每次调用（2,000）设上限，工具输出以暗灰色墨水打印，使对话比工具噪音更醒目。所有预算和调暗都可通过 `SerializeOptions` 配置（`toolResultMaxChars`、`toolArgMaxChars`、`toolCallMaxChars`、`truncateHeadRatio`、`dimToolResults`）。
- snapcompact 归档持久化在 `CompactionEntry.preserveData.snapcompact` 下，包含有界源文本以及渲染出的帧。每次重建上下文时，它会被重建为有序的压缩块：最旧边缘为纯文本，中间为图像，最新边缘为纯文本。除这些块之外，重建还会将摘要跨度的用户编写提示保存为一个纯文本块，放在其自己的 `retainedPrompts` 字段中，按最新优先排序并受 `compaction.v2RetainedMessageBudget` 限制；转换器会在摘要之后、这些块之前发送它，仅文本阅读器会将其归档替换为文本视图但保留该字段。该块通过 `prompts/system/retained-prompts.md` 渲染，其中说明这些提示是较早的用户指令，并在第一条提示被截断或更早的提示被省略时发出警告，因此溢出的帧归档无法丢弃它们；文本边缘也显示的提示可能出现两次。条目的 `summary` 只是简短的恢复引导语加上通常的文件操作列表。
- 后续压缩会从该有界源文本（`Archive.text`）重新渲染，而不是盲目地向前携带旧 PNG。`maxFrames` 现在默认为 `MAX_FRAMES_DEFAULT`（80），仅作为上限；当图像中间部分较大时，它会在内部进行注视点渲染（HQ/LQ/HQ），而两个时间边缘保持逐字文本。
- 不涉及模型、API 密钥或网络，因此 snapcompact 也可安全用于溢出恢复。它要求当前模型具备视觉能力（`model.input` 包含 `"image"`）；否则自动维护会跳过它并前进到下一个已配置方法。手动 `/compact` 遵循方法顺序，除非给出了自定义指令（那些意味着定向 LLM 摘要）。
- 目录规则为 `snapcompact-text-archive` 的模型（DeepSeek V4.1 Flash）仍使用 snapcompact 压缩，但会读取归档保留的文本以代替其帧，就像没有图像输入的模型那样（最多为其阈值的 60%，超过则丢弃中间部分）。带有帧但没有保留文本的归档（在 `Archive.text` 之前写入，或由扩展写入）会为其保留帧，因为其文本将只有边缘。它自己的流程会按每帧所持文本而非其图像价格计费，并按该文本判断结果。发送给它的其他图像仍保持为图像。
- 理由：形状表来自 `packages/snapcompact` 中 snapcompact 的 200k token 评估，其中对于具备视觉能力的模型，位图帧以比原始文本更低的计费 token 成本保持了 QA 召回率。

归档的尺寸根据压缩触发器之下的可用空间，而非窗口大小来确定。该计划将解析阈值（应用活动模型的 `compaction.modelThresholds` 条目后）在扣除系统提示、工具、保留的近期轮次（按触发器计数方式计数，不计不透明推理重放签名）、归档文本以及提示前流程的待处理提示之后剩余空间的一半分给各帧，使整个压缩后的上下文加上该提示保持在阈值的 60% 以内，且绝不超过窗口可容纳的范围；它始终允许至少一帧（当丢弃的文本能放入文本边缘时使用纯文本归档），因此当连这都不留空间时，它只会记录一条警告并渲染一帧。当模型的目录 `image-tokenization` 规则已针对提供商计费验证（`verified`）时，每帧按活动模型该形状自身的价格计费，否则按该价格或 `FRAME_TOKEN_ESTIMATE`（5,024）中较高者计费。80 帧默认值、部署的目录 `image-count-budget` 以及帧 payload 预算（`frameDataBytesBudget`：部署目录 `inline-image-byte-budget` 的一半，官方 Anthropic 端点 60 MB，Codex 后端 12 MB，否则 3,000,000 字节；按每种形状的帧估计确定）无论剩余空间多少都会限制结果。每次重建上下文都会按活动模型的帧 payload 预算附加归档，每个请求都会丢弃超出请求模型预算的最旧归档帧，因此切换到预算更小主机的模型绝不会发送较大的归档。60% 是尺寸目标，不是保证：超过该目标或超过帧 payload 预算的渲染会在丢弃最旧帧后重新渲染，最多两次，帧数按估计能同时满足两者的数量（字节按 `frames × budget / payload`），而单帧归档无法再缩小。随后结果由请求它的路径评判：仍然超过字节预算或窗口的渲染会被拒绝/跳过，而不是作为不可用提示提交；阈值流程的结果（加上其待处理提示）若高于 80% 恢复带，会带着警告通知进入下一个已配置方法，或者，当除 `shake` 外没有后续方法可运行时，只要仍能在窗口内容纳该待处理提示，就带着警告通知保留该结果；溢出和不完整恢复会重试该轮，只需要适应窗口，而手动 `/compact` 只保留其缩减和窗口适配检查。

### 维护进度防护

自动维护会在调度继续执行之前检查重写后的上下文是否创造了真正的余量（通常处于或低于解析阈值的 80%）。无进展的流程可以尝试本地挽救：以更小的帧预算重新渲染现有 snapcompact 归档、将重型块省略为可恢复工件，或丢弃附加图像。归档挽救可以截断最旧的携带源文本；丢弃图像具有破坏性。如果维护仍无法创造余量，它会发出警告并阻止自动继续，而不是在同一个过大上下文上循环。

### 显示记录

压缩不再在视觉上重新开始对话。TUI 渲染**显示记录**（`buildSessionContext({ transcript: true })` / `AgentSession.buildTranscriptSessionContext()`）：按时间顺序显示每个路径条目，每次压缩在触发点内联显示为一条细分隔线 — `── 📷 compacted · ctrl+o ──` —。展开（ctrl+o）会显示摘要。只有 LLM 上下文在压缩边界处重置；分隔线上方的回滚内容保持完整，包括跨会话恢复。

### 压缩前裁剪

在压缩检查之前，可能会运行工具结果裁剪（`pruneToolOutputs`）。

默认裁剪策略：

- 保护最新的 `40_000` 个工具输出 token。
- 要求总估计节省至少 `20_000`。
- 绝不清空低于 `50` 个 token 的结果（`MIN_PRUNE_TOKENS`）：`[Output truncated - N tokens]` 占位符约花费 8 个 token，因此裁剪低于下限的结果会使上下文增长并无谓地搅动提示缓存。（被取代和无用的结果遵循各自规则——无用收集器已经丢弃无节省的候选；被取代的读取无论大小都出于正确性进行裁剪。）
- 绝不裁剪 `skill` 工具结果、`skill://` 路径的 `read` 结果，或对活动计划引用文件的读取（由 `AgentSession` 的计划保护添加）。

被裁剪的工具结果会被替换为：

- `[Output truncated - N tokens]`

如果裁剪改变了条目，会话存储会被重写，代理消息状态会在压缩决策之前刷新。

### 无用结果省略

工具可以将已完成的结果标记为在上下文上无用——零匹配的搜索，或窗口已过而只有仍在运行工作的 `wait`。该标志起源于工具结果（`AgentToolResult.useless`，通过 `ToolResultBuilder.useless()` 设置或直接设置在返回对象上），由代理循环复制到持久化的 `ToolResultMessage`（绝不与 `isError` 同时出现——错误总是优先），并在三处被消费：

- **逐轮陈旧结果流程**（`pruneSupersededToolResults`，由 `compaction.dropUseless` 控制，默认开启）：被标记的结果会清空为确切的占位符 `[Uneventful result elided]`（`USELESS_NOTICE`），其缓存感知时机与被取代的读取相同——仅当候选项之后的缀很小（≤ ~8k tokens）且对于具有已知提示缓存回看范围的模型（目录 `prompt-cache-lookback`；Claude：20 个位置）位于其保守界限内，或会话空闲已超过提供商提示缓存生命周期时才发生。该界限会通过会话的 `convertToLlm` 投影候选项发出时的 assistant 轮次、其工具结果批次及其之后的所有内容（因此文件提及、带图像的命令输出以及自定义消息的分割图像都按发送计数），并按 Anthropic 的方式计算位置（连续的一段 `tool_use` 或 `tool_result` 块算一个位置；从错误结果中提升的图像和填充轮次也计数）。它最多允许回看范围减 6，为下一次请求的输入以及它不计算的请求投影（孤儿结果注释、重放的压缩文件元数据、工具变更控制）保留 6 个位置。大于该余量的输入或投影仍可能付出一次缓存重建代价。没有已知回看范围的模型跳过该界限。阈值裁剪的热缓存防护应用相同限制。小于通知本身的结果从不清空（无节省），受保护工具除外。
- **阈值裁剪**（`pruneToolOutputs`）：被标记的结果会绕过保护近期窗口，与被取代的读取相同，并收到 `USELESS_NOTICE` 而不是 token 计数占位符。
- **摘要序列化**：`serializeConversation`（代理和 snapcompact）会从摘要器/归档输入中丢弃整个工具调用/结果对——源区域在摘要后反正会被丢弃，因此排除不会付出缓存代价。

该标志从不进入提供商的线格式，被标记的对也从不从历史中移除（仅原地清空），因此工具调用/结果配对和提供商原生历史重放保持完整。

### 边界与切点逻辑

`prepareCompaction()` 为估计、切点选择以及历史摘要、轮次前缀和保留消息区域构建同一条有效消息序列。

1. 找到摘要或提供商原生历史可被活动模型复用的最新一次压缩。
2. 遵循最新的 `/clear` `reset_boundary`：较新的重置会丢弃先前的摘要，而较旧的重置仅约束 OpenAI 远程快照到提交的区间（第 4 步）。
3. 对于本地摘要，从 `firstKeptEntryId` 恢复原始条目直到前一条压缩记录，然后追加该记录之后的条目。较旧的重置不约束这些条目：上下文从 `firstKeptEntryId` 发送它们，即使该条目先于重置也是如此。
4. 对于可复用的提供商原生历史，当 `providerReplayThroughEntryId` 标识一个较旧快照时，对于 OpenAI 远程 payload，从它之后开始，且不跨越最新重置边界；一个未保留任何内容的 Anthropic 摘要从其快照之后开始，同样可早于重置，正如上下文所做的那样。这会恢复未被覆盖的快照到提交区间，而不是已经被原生重放覆盖的原始消息。末尾的原生压缩记录并不会使该区间被视为已经压缩。
5. 排除压缩记录和其他非消息元数据。通过 `previousSummary` 单独传入先前的摘要；保留携带消息的 `custom_message` 和 `branch_summary` 条目。
6. 使用测得的用量比例调整 `keepRecentTokens`，然后运行 `findCutPoint()` 并将同一序列划分为 `messagesToSummarize`、`turnPrefixMessages` 和 `recentMessages`。

更新本地摘要时，每条有效原始消息恰好属于这三个区域之一。例如，在 `summary(A) + B` 增长为 `summary(A) + B + C` 之后，下一次准备会同时分配 B 和 C，而不只是 C。新的 `firstKeptEntryId` 指向原始条目；准备不会移动、复制或重写日志条目。这是本地摘要准备的保证，不是提供商原生或推测性原生重放的端到端保证。

有效切点包括：

- 角色为 `user`、`assistant`、`bashExecution`、`hookMessage`、`branchSummary`、`compactionSummary` 的消息条目
- `custom_message` 条目
- `branch_summary` 条目

硬性规则：绝不在 `toolResult` 处切割。

准备在选择保留消息边界之前过滤掉纯元数据（`model_change`、`thinking_level_change`、标签等）。这些记录保留在日志中，但不是对话输入。

### 分割轮次处理

如果切点不在用户轮次起点，压缩会将其视为分割轮次。

轮次起点检测将以下内容视为用户轮次边界：

- `message.role === "user"`
- `message.role === "bashExecution"`
- `custom_message` 条目
- `branch_summary` 条目

分割轮次压缩生成两个摘要：

1. 历史摘要（`messagesToSummarize`）
2. 轮次前缀摘要（`turnPrefixMessages`）

最终存储的摘要按如下方式合并：

```markdown
<history summary>

---

**Turn Context (split turn):**

<turn prefix summary>
```

### 摘要生成

`compact(...)` 从序列化的对话文本构建摘要：

1. 通过 `convertToLlm()` 转换消息。
2. 使用 `serializeConversationForSummary()` 按目标模型偏好的方言序列化。
3. 包装在 `<conversation>...</conversation>` 中。
4. 可选地包含 `<previous-summary>...</previous-summary>`。
5. 可选地将扩展钩子上下文和活动内存后端的压缩上下文作为 `<additional-context>` 条目注入。
6. 使用 `SUMMARIZATION_SYSTEM_PROMPT` 执行摘要提示。

过大的本地摘要输入会通过有预算的对话窗口折叠处理，将每个摘要带入下一次更新。提供商上下文溢出拒绝会将拒绝的窗口减半并重新规划，直至最小输入预算；其他失败则正常浮出。

提示选择：

- 首次压缩：`compaction-summary.md`
- 带先前摘要的迭代压缩：`compaction-update-summary.md`
- 分割轮次第二遍：`compaction-turn-prefix.md`
- 简短 UI 摘要：`compaction-short-summary.md`
- 交接文档：`handoff-document.md`（由 `generateHandoff(...)` 使用，非序列化压缩）

远程摘要模式，按顺序查询（每个阶段在下一个可用时回退到下一个）：

- **V2 流式 Responses 压缩**（优先尝试，通过 `compaction.remoteStreamingV2Enabled` 默认开启）：对于符合条件的模型——`shouldUseCompactionV2Streaming(...)`：具有 `remoteCompaction.v2StreamingEnabled`（Amazon Bedrock 的 OpenAI 路由默认开启，见下文）且 Responses 端点可解析的 `openai-responses`、`azure-openai-responses` 或 `openai-codex-responses` API——压缩会将完整对话（包括提供商原生工具调用历史重放）连同末尾的 `compaction_trigger` 输入项转发到模型正常的 Responses 流式端点，并要求恰好一个流式的 `compaction` 输出项。该请求携带会话路由和提示缓存标识符（routing/session-id 头以及 `prompt_cache_key`），并以与正常轮次相同的方式解析模型的推理强度。替换历史采用 Codex 风格：在 `compaction.v2RetainedMessageBudget`（默认 `64000` tokens，上限钳制到该值）内保留真实的用户消息，后跟压缩项，存储在 `preserveData.openaiRemoteCompaction`（版本 `"v2"`）中。瞬时流错误在五分钟超时（`V2_COMPACTION_TIMEOUT_MS`，与 V1 相同）下以指数退避重试最多 `V2_COMPACTION_MAX_RETRIES`（`2`）次；用户中止从不重试。
- **V1 原生 `/responses/compact`**：对于 OpenAI 模型、具有显式兼容 `remoteCompaction.endpoint` 的 OpenAI Codex 模型，以及 Amazon Bedrock OpenAI 路由上的 `openai-responses` 模型（`shouldUseOpenAiRemoteCompaction`），当远程压缩已启用且 V2 未运行（不符合条件或失败）时，压缩会尝试提供商原生的 `/responses/compact` 端点。它将提供商替换历史保存在 `preserveData.openaiRemoteCompaction` 中。原生失败会浮出其传输错误，而不是静默切换到通用摘要——除非设置了 `compaction.remoteEndpoint`，在这种情况下摘要生成会落到该端点/本地摘要。
- **Anthropic 按需压缩**（`compact-2026-09-04` beta）：对于该 beta 支持的模型系列（`compat.supportsServerCompaction`，一条目录规则：`anthropic`、`google-vertex`、`amazon-bedrock` 和 `bedrock-mantle` 提供商上的 Opus 4.6+、Sonnet 4.6+、Fable/Mythos 5+）且其有效端点实现该功能（`shouldUseAnthropicNativeCompaction`：Claude API、Vertex、Foundry、Claude Platform on AWS 以及 Amazon Bedrock 的 `/anthropic` 路由；其他提供商访问前四个之一需要 `remoteCompaction.enabled`；任何其他 URL 均保持排除，除非它是模型自身配置的 `baseUrl` 且模型通过 `remoteCompaction: { api: "anthropic-messages", enabled: true }` 声明它），当远程压缩已启用且没有 OpenAI 通道适用时。同一声明还允许扩展的自定义 api（绝不是内置适配器）在其模型调度到 Anthropic Messages 时使用该通道：它的压缩请求像任何轮次一样经过自定义 api 自身的流，它委托的 Anthropic 提供商应用相同的模型和端点策略，并且该流在该委托上解析先前控制遗留的强度设置（`resolveAnthropicCompactionEffort`）。压缩会使用实时对话的系统提示、工具和思考设置，外加一个顶层的 `compaction: { type: "summarize", instructions }` 参数（携带 harness 摘要提示）来发送待摘要的历史。API 以一个签名的 `compaction` 块（`stop_reason: "compaction"`）作答，并作为 `anthropicCompaction` payload 暴露。其纯文本摘要会成为条目的 `summary`（加上文件操作列表）**以及** `preserveData.anthropicCompaction`；随后在支持压缩的端点上的请求会将该块原样作为第一个块发回，而所有其他提供商读取摘要文本。块中签名的 `tool_changes`（被摘要范围内的净工具增删）会被持久化并随它逐字重放。切点之后的保留尾部会像本地摘要一样从会话条目重放。没有签名摘要的响应（例如拒绝、输出上限或在摘要期间的工具调用）属于原生失败，与 OpenAI 通道相同。由较早的 `compact-2026-01-12` 阈值 beta 写入的块（`encryptedContent`）仅用于重放。
   - 在 Amazon Bedrock 上，使用 `https://bedrock-runtime.<region>.amazonaws.com/anthropic` 或 `https://bedrock-mantle.<region>.api.aws/anthropic`（[设置](/notes/omp/models/#claude-on-bedrocks-anthropic-messages-api-anthropic)）；下文为 OpenAI 路由列出的 FIPS 和 PrivateLink 主机名也计入。该门控读取 `compat.bedrockMessagesApi`，由这样的 `baseUrl` 检测；在 `models.yml` 中设置它以使代理或 `ANTHROPIC_BASE_URL` 重路由被纳入，或设为 `false` 使 Bedrock 路由退出。
   - Bedrock Converse 模型（`bedrock-converse-stream`），其模型卡片列出了该 beta（`compat.supportsServerCompaction`，一条 `providers/amazon-bedrock.kdl` 规则：Haiku 4.5/5.5、Sonnet 5/5.5、Opus 4.7/4.8/5/5.5），会通过携带相同 Anthropic Messages 请求体的 Bedrock Runtime `InvokeModelWithResponseStream` 旁路请求进行压缩；Converse 本身拒绝该 beta（[AWS 压缩指南](https://docs.aws.amazon.com/bedrock/latest/userguide/claude-messages-compaction.html)）。普通轮次保持在 Converse 上并读取摘要文本；签名块仅重放到后续压缩请求。AWS bedrock-runtime 来源（公共、FIPS、PrivateLink）默认符合条件；任何其他 `baseUrl` 都被视为可能仅实现 Converse 的网关，需要 `remoteCompaction.enabled: true`。`remoteCompaction.enabled: false` 使模型退出。
- **自定义远程端点**：如果设置了 `compaction.remoteEndpoint` 且远程压缩已启用，本地摘要生成会 POST 两种线格式之一：
   - 自定义 omp 摘要器端点接收 `{ systemPrompt, prompt, maxTokens }` 并必须返回至少包含 `{ summary }` 的 JSON。
   - 路径以 `/chat/completions` 结尾的 OpenAI 兼容端点接收 `{ model, messages, stream: false, max_tokens }`，其中 `messages` 包含一个系统提示和一个用户提示。摘要从 `choices[0].message.content` 读取，这使 llama.cpp 和 vLLM 等自托管服务器无需单独的摘要器中间层即可充当远程压缩器。

Amazon Bedrock 的 OpenAI 路由无需选择性启用即可获得两条 OpenAI 通道。该路由从模型的 `baseUrl` 检测（`packages/catalog/src/hosts.ts` 中的 `isBedrockOpenAIUrl`），适用于任何具有 `api: openai-responses` 的提供商 id：`bedrock-runtime` 或 `bedrock-mantle` 端点上的 HTTPS `/openai/…` 路径，或 Mantle 文档化的 `/v1` 基础地址。端点主机名是公开主机名（`bedrock-runtime.<region>.amazonaws.com`、FIPS `bedrock-runtime-fips.<region>.amazonaws.com`、`bedrock-mantle.<region>.api.aws`，包括捆绑的 `bedrock-mantle` 提供商的 `{region}` 模板）以及 AWS PrivateLink 端点专属名称（`<vpce-id>[-<az>].bedrock-runtime[-fips].<region>.vpce.amazonaws.com` 或 `….bedrock-mantle.<region>.vpce.amazonaws.com`）；使用私有 DNS 的 VPC 端点会用公开名称应答（[Amazon Bedrock 支持的端点](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html)、[Bedrock 服务端点](https://docs.aws.amazon.com/general/latest/gr/bedrock.html)、[Bedrock VPC 端点](https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html)、[PrivateLink DNS 名称](https://docs.aws.amazon.com/vpc/latest/privatelink/privatelink-access-aws-services.html)）。其他 Bedrock 路径（例如 `/anthropic`、bedrock-runtime 上的 `/v1` 或 Converse 根路径）不计入。仅在这些 Bedrock 路由上，两种压缩请求都会由 `prepareBedrockCompactionRequest`（`packages/agent/src/compaction/bedrock.ts`）整形为正常的 Bedrock 轮次：解析已配置的请求头、应用传输 fetch（提供商代理、额外 CA、User-Agent、请求记录），并运行提供商自己的请求钩子。因此捆绑的 `bedrock-mantle` 提供商填充 `{region}` 并使用其 bearer token 或 SigV4 签名。其他提供商的压缩请求保持各自的传输。要在 `models.yml` 中为某个模型或提供商关闭默认值，设置 `remoteCompaction.enabled: false`（两条通道）或 `remoteCompaction.v2StreamingEnabled: false`（仅 V1）。AWS 在两端点上记录了 Responses API（[Responses API](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html)），OpenAI 列出了 Bedrock 的功能覆盖（[Amazon Bedrock 中的 OpenAI 模型](https://developers.openai.com/api/docs/guides/amazon-bedrock)）。这些页面均未提及压缩。支持是在 2026-09-25 使用 Bedrock API 密钥（非 SigV4）在公开 `/openai/v1` 基础地址上现场验证的：在 `us-east-1`，V1 `POST {base}/responses/compact` 返回 `object: "response.compaction"`，V2 在 `bedrock-runtime`（`us.openai.gpt-6-astra`、`-sol`、`-luna`）和 `bedrock-mantle`（`openai.gpt-6-sol`、`gpt-6-luna`、`gpt-5.6-terra`、`gpt-5.5`、`gpt-5.4`）上流式输出一个 `compaction` 输出项。FIPS、PrivateLink 和 Mantle `/v1` 基础地址到达相同的服务，但未经过现场验证。Mantle 上的 `openai.gpt-oss-120b` 不支持 Responses API。

原生通道将历史交给模型本身，因此当历史大于模型的上下文窗口且有后续方法可运行时，自动流程会跳过 `remote`；`compaction.remoteEndpoint` 仍会获得尝试机会。

当原生远程压缩（V2、V1 或 Anthropic）成功时，本地 LLM 摘要会被完全跳过。对于 OpenAI 通道，持久历史位于提供商重放 payload 中，而存储的 `summary` 是占位引导语加上文件操作列表；Anthropic 通道存储真实摘要文本，因此后续任何提供商的压缩都可以基于它构建。

当原生压缩从普通本地摘要开始时，该摘要会作为上下文消息与准备好的对话一起包含。后续原生流程会复用提供商 payload，而不是重新注入其占位摘要。Snapcompact 源文本保留其单独的归档迁移路径。

对于推测性原生压缩，`providerReplayThroughEntryId` 记录快照的最后条目，而不是稍后的提交位置。上下文重建和下一次压缩准备都会包含这两个位置之间追加的消息，然后是提交后的消息。原生 payload 和未覆盖区间各重放一次；当 `/clear` 取代该压缩时，两者都会被丢弃。

Advisor 运行时保留原生 `preserveData` 以供后续维护使用，并将其提供商 payload 附加到内存中的压缩摘要，用于下一次模型请求。原生重放已经包含保留尾部，因此 advisor 不会额外将该尾部作为原始消息追加。本地摘要仍单独保留近期消息。Advisor 请求使用共享的消息转换器，因此文本压缩摘要和原生 payload 都能到达提供商。

### Handoff 生成

`packages/agent/src/compaction/compaction.ts` 导出 `generateHandoff(...)` 和 `generateHandoffFromContext(...)`。Coding-agent 通过 `SessionHandoff` 使用上下文感知函数：侧请求使用实时系统提示、规范化工具、转换后的实时历史、实时提示缓存键以及对话的请求策略（`AgentSession.prepareConversationRequest`），并带有一个唯一侧会话 id 路由到实时对话的缓存（`parentSessionId`）以及末尾由代理归属的 `user` 交接提示。它以 `toolChoice: "none"` 开始，仅在显式工具选择兼容性拒绝后以 `"auto"` 重试一次。只返回连接后的文本块；从不调度工具。见[交接流水线](/notes/omp/handoff-generation-pipeline/)。

在分派之前，交接侧请求会在本地计算其准备好的系统提示、工具和消息。它忽略提供商的用量报告，因为这些报告低估了不可读原生压缩之后重新展开的历史。当该计数在目标模型声明的窗口中没有为最小输出留出空间时，自动维护会不发送请求而前进到下一个已配置方法，手动 `/handoff` 会报告大小错误。

`/handoff [focus]` 是 `/compact handoff [focus]` 的别名。它从记录快照准备交接摘要，不中断实时响应也不阻塞后续消息。一旦就绪，它会通过标准的 `CompactionEntry` 提交在工具轮次边界或空闲时应用。`firstKeptEntryId` 保持锚定到快照，因此当前分支的近期历史以及生成期间追加的所有消息都会逐字保留。重置、移除该快照的分支变更或更新的压缩会使结果失效。

Handoff 输出受摘要预算（`MAX_SUMMARY_TOKENS`）限制，因此自身没有输出限制的服务器仍会以 `stopReason: "length"` 结束失控的文档，从而使 handoff 失败。`compaction.handoffTimeoutSeconds`（默认 `0`，关闭）也约束墙钟时间：到期时 handoff 会失败而不是取消，自动维护会尝试下一个已配置方法，`/handoff` 报告 `Handoff timed out after Ns`。默认关闭，因为缓慢的本地模型合法地可能需要许多分钟才能写出有效文档。

当启用 `compaction.handoffSaveToDisk` 时，**自动触发**的 handoff 还会在持久化会话的工件目录中写入 `handoff-<ISO timestamp>.md`。手动 handoff 不会由该设置写入，非持久化会话没有工件目录。

### 摘要中的文件操作上下文

压缩使用 assistant 工具调用跟踪累计文件活动：

- `read(path)` → 读取集合
- `write(path)` → 修改集合
- `edit(path)` → 修改集合

累计行为：

- 仅当先前条目由 pi 生成（`fromExtension !== true`）时才包含先前压缩详情。
- 在分割轮次中，也包括轮次前缀文件操作。
- `details.readFiles` 排除也被修改的文件；`details.modifiedFiles` 携带其余部分（持久化形状不变）。

文件列表是分组、前缀折叠的目录树（find 工具形状），带有每文件访问标记——只读文件为 `(Read)`，已修改但从未读取的文件为 `(Write)`，已修改且也出现在累计读取集合中的文件为 `(RW)`。上限 20 个文件，并带一行 `[…N files elided…]`。LLM 摘要策略会通过 `upsertFileOperations` 将其作为 `<files>` 标签追加；snapcompact 则在其摘要模板内部将其渲染为 `FILES` 部分。

```xml
<files>
# packages/agent/src/compaction/
compaction.ts (Read)
utils.ts (RW)
## prompts/
file-operations.md (Write)
</files>
```

来自早期版本所写摘要的遗留 `<read-files>`/`<modified-files>` 标签会在重新追加之前被剥离（连同 `<files>`），因此旧摘要在下一次压缩时自我修复。

### 持久化与重新加载

在摘要生成（或钩子提供摘要）之后，代理会话：

1. 使用 `appendCompaction(...)` 追加 `CompactionEntry`；handoff 方法会在同一会话上将生成的文档作为条目摘要提交。
2. 通过 `buildDisplaySessionContext()` 从活动叶子重建显示上下文。
3. 用重建的上下文替换实时代理消息。
4. 从重建的分支同步活动 todo 阶段，并关闭历史被重写的提供商会话。
5. 发出 `session_compact` 钩子事件。

## 分支摘要流水线

分支摘要与树导航绑定，而不是与 token 溢出绑定。

### 触发

在 `navigateTree(...)` 期间：

1. 使用 `collectEntriesForBranchSummary(...)` 计算从旧叶子到共同祖先的被放弃条目。
2. 如果调用方请求摘要（`options.summarize`），在切换叶子之前生成摘要。
3. 如果摘要存在，使用 `branchWithSummary(...)` 将其附加到导航目标。

在操作上，这通常由 `/tree` 流程在启用 `branchSummary.enabled` 时驱动。

### 分支切换形态（示意）

```text
Tree before navigation:

         ┌─ B ─ C ─ D (old leaf, being abandoned)
    A ───┤
         └─ E ─ F (target)

Common ancestor: A
Entries to summarize: B, C, D

After navigation with summary:

         ┌─ B ─ C ─ D (abandoned branch, unchanged)
    A ───┤
         └─ E ─ F ─ [summary of B,C,D] (new leaf)
```

### 准备与 token 预算

`generateBranchSummary(...)` 按如下方式计算预算：

- `tokenBudget = (model.contextWindow || 128000) - branchSummary.reserveTokens`

`prepareBranchEntries(...)` 然后：

1. 第一遍：从所有被摘要条目收集累计文件操作，包括先前 pi 生成的 `branch_summary` 详情。
2. 第二遍：从最新 → 最旧遍历，添加消息直到达到 token 预算。
3. 优先保留近期上下文。
4. 为保持连续性，仍可能在预算边缘包含较大的摘要条目。

压缩条目在分支摘要输入期间作为消息（`compactionSummary`）包含。

### 摘要生成与持久化

分支摘要：

1. 使用 `serializeConversationForSummary()` 按目标模型偏好的方言转换并序列化选中的消息。
2. 包装在 `<conversation>` 中。
3. 如果提供了自定义指令则使用它们，否则使用 `branch-summary.md`。
4. 使用 `SUMMARIZATION_SYSTEM_PROMPT` 和 2,048 token 输出限制调用摘要模型。
5. 前置 `branch-summary-preamble.md`。
6. 追加文件操作标签。

结果存储为 `BranchSummaryEntry`，带有可选详情（`readFiles`、`modifiedFiles`）。

## 扩展与钩子触点

### `session_before_compact`

压缩前钩子。

可以：

- 取消压缩（`{ cancel: true }`）：结束整个尝试，跳过 `methodOrder` 中所有剩余方法；自动尝试以 debug 级别记录该否决，并在 `auto_compaction_end` 上报告 `aborted: true`
- 提供完整的自定义压缩 payload（`{ compaction: CompactionResult }`）

该钩子的 `customInstructions` 仅携带公开的用户关注点。内部摘要器指导——当前是计划模式的「批准并压缩上下文」提炼提示——通过 `CompactOptions` 上的单独 `internalGuidance` 通道传递，仅到达原生摘要，从不到达此钩子或 `session.compacting`；当两者都设置时，摘要器使用 `internalGuidance`，而钩子仍看到公开的 `customInstructions`（issue #4359）。

### `session.compacting`

默认压缩的提示/上下文自定义钩子。

可以返回：

- `prompt`（覆盖基础摘要提示）
- `context`（注入到 `<additional-context>` 的额外上下文行）
- `preserveData`（存储在压缩条目上）

当多个扩展处理该事件时，它们的结果按处理程序顺序合并：`context` 行被连接，`prompt` 来自最后设置它的处理程序，`preserveData` 按键浅合并，因此对于两个处理程序都设置的键，较晚处理程序的值胜出。

### `session_compact`

压缩后通知，带有已保存的 `compactionEntry` 和 `fromExtension` 标志。

### `session_before_tree`

在树导航时、默认分支摘要生成之前运行。

可以：

- 取消导航
- 提供自定义 `{ summary: { summary, details } }`，当用户请求摘要时使用

### `session_tree`

导航后事件，暴露新/旧叶子以及可选的摘要条目。

## 运行时行为与失败语义

- 手动压缩首先中止当前代理操作。如果该中止切断了进行中的一轮，压缩会在摘要提交后恢复它——或在作为空操作被拒绝时（会话太小/已压缩）立即恢复，因为该流程不改变历史——优先使用排队的 steer/follow-up，否则使用自动继续提示。钩子取消或摘要器失败不会恢复。当 `compaction.autoContinue` 为 `false` 或调用方传入 `suppressContinuation`（计划模式审批会分派自己的执行轮次）时会跳过恢复。空闲时发起的手动压缩从不启动轮次。压缩运行期间提交的提示会等待它，如果它启动或排队了一个轮次，则替换该恢复；本地处理的扩展/自定义命令会把恢复交还——除非它触发的轮次（`pi.sendMessage(..., { triggerTurn: true })`、`pi.sendUserMessage()`）、较晚的提示或任何其他轮次先启动。在这种恢复仍被扣留期间启动的第二次手动压缩会接管它。
- 在 TUI 中，运行期间用后续键（`app.message.followUp`，Ctrl+Q / Ctrl+Enter）发送的 `/compact` 不会中止它：请求在 "After yield" 队列中等待，并在运行落定时执行。在它之后发送的后续消息会等待该压缩；在它之前发送的后续消息会先执行。Alt+Up 将其出队回到编辑器；停止运行（Esc）、切换会话或移动到树的另一个分支会将其交还，后续消息保持在其后。Enter 保留立即中止并压缩的行为，空闲时两个键都会立即压缩。
- `abortCompaction()` 取消手动压缩、自动压缩和 handoff 生成控制器。
- 自动压缩会发出开始/结束会话事件，用于 UI/状态更新。
- 自动压缩可以尝试多个候选模型并重试瞬时失败；较长的重试延迟在有下一个候选可用时优先选择下一个候选。
- 溢出错误被排除在通用重试路径之外，因为它们由上下文提升/压缩处理。
- 如果自动压缩失败：
   - 溢出路径发出 `Context overflow recovery failed: ...`
   - 不完整输出路径发出 `Incomplete response recovery failed: ...`
   - 阈值/空闲路径发出 `Auto-compaction failed: ...`
- 自动摘要候选（包括已就绪的推测性结果）在提交前会检查上下文缩减。未缩减的候选会前进到下一个已配置方法；如果没有任何方法取得进展，则不会提交压缩条目。轮中重试（包括新的推测性请求）会保持抑制，直到保留历史切点前进。
  原生 Responses 重放会计算可见替换历史和图像估计，而不是不透明加密状态字节。双方都使用重建后的活动上下文，因此 `/clear` 之前的历史不会抬高缩减基线。这些是本地估计，不是提供商计费的 token 数。
- 分支摘要可以通过中止信号（例如 Escape）取消，返回已取消/已中止的导航结果。

## 设置与默认值

定义在 `packages/coding-agent/src/session/context-settings.ts` 中：

- `compaction.enabled` = `true`
- `compaction.experimentalContextManagement` = `false`。选择性启用的持久化笔记、绑定分支的原始历史检索以及本地上下文窗口滚动切换；切换它会在运行中的会话里添加或移除 `context_notes`/`new_context`。
- `compaction.methodOrder` = `["remote", "snapcompact", "handoff", "shake", "soft"]`。`remote` 在可用时使用提供商原生的服务端压缩（OpenAI Responses 压缩、Anthropic 压缩 beta，包括 Bedrock Converse 的 Runtime 旁路请求）；不可用或失败的方法会前进到下一个偏好。
- `compaction.asyncEnabled` = `true`。异步（推测性）压缩：当上下文进入阈值前带 `[threshold − lead, threshold)`（lead = `clamp(threshold × 0.125, 8192, 32000)`）时，维护会为第一个已配置的 LLM 支持方法（`remote`、`handoff` 或 `soft`）基于分支快照启动后台摘要，通过侧会话 id 与实时轮次隔离。已就绪的结果在实际越过阈值时会立即提交，隐藏摘要延迟；快照后的轮次会在摘要之后原样追加。当分支前缀改变（新的压缩、重置边界、`/tree` 导航）、提供商原生重放 payload 不再被活动模型读取，或上下文自计算以来增长超过 `keepRecentTokens` 时，已就绪结果会被丢弃（新的推测会替换它）。当扩展注册了 `session_before_compact` 时会跳过推测。状态行在推测运行时脉冲自动压缩图标，并在结果已就绪时以强调色保持它。
- `compaction.reserveTokens` 默认未设置。有效保留量为 `max(floor(contextWindow × 0.15), configuredReserve ?? 16384)`。当未设置的默认值在小窗口上不切实际，或有效保留量达到/超过整个窗口时，预算检查使用比例保留量。显式保留量在其他情况下保留 15% 下限。
- `compaction.summaryMaxTokens` 默认未设置，因此常规历史摘要最多可发出 `min(floor(0.8 × reserve), 16384)` 个 token。正值会替换常规摘要的该预算，并钳制到摘要模型的输出限制（`maxTokens`）；轮次前缀和提供商原生（`remote`）摘要保留其默认值。当密集会话停止压缩并留下不完整（受长度限制）摘要时，可提高它。
- `compaction.keepRecentTokens` = `20000`。准备会为此预算设上限，使压缩后的上下文落在恢复带（触发器的 80%）：最多 `0.8 × trigger − reserveFloor`，其中 `reserveFloor` 是有效预算保留量与 `compaction.reserveTokens`（未设置时为 `16384`）中的较小者，或者当下限单独就填满带时取该带的一半。该上限会在根据实测用量调整之前应用，因此小型或提供商受限窗口上的低触发器会保留更少历史，而不是立刻再次压缩。
- `compaction.autoContinue` = `true`
- `compaction.midTurnEnabled` = `true`；`false` 值仅适用于配置它的会话，不适用于生成的子代理——每个子代理保留运行中检查，使其单轮任务仍在配置的阈值下压缩。
- `compaction.handoffSaveToDisk` = `false`
- `compaction.handoffTimeoutSeconds` = `0`（无限制；正值会使生成时间更长的 handoff 失败，从而使自动维护尝试下一个方法）
- `handoff` 方法通过实时缓存侧请求流水线生成交接文档，并在当前会话上提交它。`/handoff` 和 `/compact handoff` 手动选择它。
- `compaction.remoteEndpoint` = `undefined`
- `compaction.remoteStreamingV2Enabled` = `true`
- `compaction.v2RetainedMessageBudget` = `64000`：保留在 snapcompact 归档旁作为纯文本的用户编写提示的 token 预算（约每 token 4 个字符）；超出它的较旧提示会被丢弃，该块的头部随后会警告第一条提示可能被截断。代理的上下文重建会读取此设置（LLM 上下文、显示、记录和压缩维护）；其他会话读取器保持默认值。Snapcompact 流程会先确定其帧大小，然后将此预算限制在帧留下的空间内、压缩触发器的 60% 以下（死胡同帧挽救的恢复带），并在上限生效时将其保存到压缩条目上。V2 流式请求将其钳制为 64000。
- `compaction.thresholdPercent` = `-1` 且 `compaction.thresholdTokens` = `-1`；正值的固定 token 限制优先于百分比，否则使用基于保留量的阈值：窗口减去其保留量，至多 `DEFAULT_THRESHOLD_CEILING_TOKENS`（690,000），因此 1M 级窗口在 690K 压缩。
- `compaction.modelThresholds` = `{}`；`provider/model-id` 或 `provider/…*` 前缀 → 在该模型活动期间，阈值策略用来代替窗口进行缩放的 token 基数（丢弃全局 `thresholdTokens`）、固定触发器（`"f90000"`），或替换两个阈值的百分比。可在 `/models` 的 Roles 视图（`k`）中编辑。见[设置](/notes/omp/settings/#context-compaction-and-memory)。
- `task.agentCompactionThresholdOverrides` = `{}`；精确名称的任务/评估代理 → 仅替换该代理两个阈值的 token 数（`90000`）或百分比（`"80%"`）。见[设置](/notes/omp/settings/#context-compaction-and-memory)。
- `compaction.idleEnabled` = `true`
- `compaction.idleThresholdTokens` = `200000`
- `compaction.idleTimeoutSeconds` = `300`（回退值，除非已确认的 1h 提示缓存条目设置时机）
- `compaction.supersedeReads` = `true`
- `compaction.dropUseless` = `true`
- `snapcompact.systemPrompt` = `"none"`（`"agents-md"` 和 `"all"` 选择启用瞬时系统提示成像）
- `snapcompact.toolResults` = `false`（对大型工具结果进行瞬时成像，包括最新的一个；`read` 结果保持文本，除非模型的目录规则设置了 `snapcompact-image-reads`（Opus 5.5+）。被成像的 `read` 会将每行的前导缩进绘制为计数括号（`[»2]` 两个制表符，`[·4]` 四个空格），因为帧会折叠空白，并将其 `[path#TAG]` 头部作为文本保留在帧旁，以便编辑时可以复制两者。规划器会按结果最初发送时的形式保留它，直到 `snapcompact.*` 设置、模型或更早历史改变，或后续图像将请求推过提供商的图像上限；下游的请求字节限制仍可能丢弃较旧的内联帧，正如它对任何内联图像所做的那样）
- `snapcompact.shape` = `"auto"`
- `branchSummary.enabled` = `false`
- `branchSummary.reserveTokens` = `16384`

这些值在运行时由 `AgentSession`、`SessionMaintenance` 以及压缩/分支摘要模块消费。
