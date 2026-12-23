---
title: "checkpoint"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/checkpoint'
published: true
---

> 标记当前顶层会话状态，以便之后的 `rewind` 能将探索性上下文折叠为一份报告。

## 来源

- 入口：`packages/coding-agent/src/tools/checkpoint.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/checkpoint.md`
- 关键协作者：
   - `packages/coding-agent/src/session/agent-session.ts` — 在工具成功后捕获活动检查点。
   - `packages/coding-agent/src/session/session-manager.ts` — 持久化普通会话条目流，而非活动检查点标记。
   - `packages/coding-agent/src/tools/index.ts` — 注册工具，并将其置于 `checkpoint.enabled` 之后。
   - `packages/coding-agent/src/tools/settings.ts` — 定义默认关闭的特性开关（`cfgCheckpointEnabled`）。

## 注册 / 可见性

- 工具元数据：`approval = "read"`、`strict = true`、`loadMode = "discoverable"`。执行是单次的；工具不会流式发送进度更新。
- 注册需要 `checkpoint.enabled = true`（默认 `false`）。
- 启用时，顶层会话会收到该工具。子代理默认不会发现它，但可以通过显式的 `tools:`/请求工具列表收到它。
- `checkpoint` 与 `rewind` 是一对安全组合：当特性启用且显式请求其中任意一个名称时，注册会自动包含另一个。
- 在 `bash` 处于活动状态的普通 `tools.commands` 会话中，可发现的内置工具会以工具命令的形式呈现（在 `bash` 中为 `checkpoint --help`、`checkpoint <args>`）；显式请求的工具仍保持为顶层工具。

## 输入

| 字段   | 类型     | 必填 | 描述                                                                                                                                                         |
| ------ | -------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `goal` | `string` | 是   | 调查目标。schema 要求提供，并在工具结果中原样回显；实现不会对其做修剪，也不会拒绝空字符串。 |

## 输出

工具返回单个文本结果以及结构化 details：

- 文本正文：
   - `Checkpoint: <goal>`
   - `Finish exploration and formulate findings.`
- `details`：
   - `goal: string`
   - `startedAt: string` — 在 `CheckpointTool.execute()` 内部创建的 ISO 时间戳

不会返回检查点 ID、产物 URI、任务句柄、文件路径或恢复令牌。

## 流程

1. `packages/coding-agent/src/tools/index.ts` 中的工具注册强制执行 `checkpoint.enabled` 以及顶层/显式子代理可见性规则。`CheckpointTool.createIf()` 自身始终会构造该工具。
2. 当 `session.getCheckpointState?.()` 已设置时，`CheckpointTool.execute()` 会以 `ToolError("Checkpoint already active.")` 拒绝嵌套检查点。
3. 它创建 `startedAt = new Date().toISOString()` 并返回普通的 `toolResult()` 载荷。工具方法本身不修改检查点状态。
4. 在成功的检查点 `message_end` 上，`AgentSession` 会同步捕获：
   - `checkpointMessageCount` — 当前的 `agent.state.messages.length`，此时检查点工具结果已经追加完毕
   - `checkpointEntryId` — 初始为 `null`，随后通过消息身份回填为已持久化的检查点工具结果条目自身的 ID
   - `startedAt` — 从工具 details 复制，或重新生成
5. 它会清除 `#pendingRewindReport` 和 `#lastCompletedRewind`，并在任何等待中的工作之前排队一个隐藏的 `checkpoint-active-reminder` 作为 steering。该提醒会到达下一次 provider 调用，并在检查点条目之后被持久化；rewind 的分支截断会移除它。
6. 在恢复、会话切换或树导航时，`#rehydrateCheckpointRewindState()` 会扫描当前持久化分支。一个最近的成功检查点若之后没有保留的 rewind 报告，就会重建活动检查点边界与防护。

## 副作用

- 会话状态（转录、内存、作业、检查点、注册表）
   - 在内存中设置 `AgentSession.#checkpointState`。
   - 将检查点边界记录为消息计数加上已持久化的检查点工具结果条目 ID。
   - 普通的成功工具结果条目就足以在恢复后重建未完成的检查点；不存在单独的检查点标记条目。
   - 启用后续的 settle 防护：如果检查点处于活动状态且没有待处理的 rewind 报告，`#enforceRewindBeforeYield()` 会注入一条 developer 角色警告并调度另一轮。
- 用户可见提示 / 交互 UI
   - 工具提示词和隐藏的 checkpoint-active 提醒会告诉模型在调查之后调用 `rewind`。
   - 如果代理先尝试 `yield`，`AgentSession` 会注入：

```text
<system-warning>
You are in an active checkpoint. You MUST call rewind with your investigation findings before yielding. Do NOT yield without completing the checkpoint.
</system-warning>
```

## 限制与上限

- 可用性由 `checkpoint.enabled` 控制，默认 `false`。
- 每个会话或子代理只允许一个活动检查点。
- 子代理需要显式的请求工具条目；请求任意一个检查点工具都会自动包含其搭档工具。
- 检查点状态不会作为专用条目持久化。它会在活动分支上从成功的检查点工具结果条目重建，包括进程恢复之后。
- 会话持久化适用于普通的检查点工具调用/结果消息。全局会话持久化截断为 `packages/coding-agent/src/session/session-persistence.ts` 中的 `MAX_PERSIST_CHARS = 500_000`。

## 错误

- `ToolError("Checkpoint already active.")` — 当前一个检查点尚未被 rewind 或清除时抛出。
- 工具主体没有本地 `try/catch`；意外异常会继续向外传播。

## 备注

- 实现不会调用 git，也不会对文件系统状态做快照。
- 捕获的状态仅为对话/会话元数据：
   - 内存中的消息计数
   - 会话树中已持久化的检查点工具结果条目 ID
   - 时间戳
- 不捕获：
   - 工作树内容或已暂存的更改
   - 产物或 blob 存储内容
   - 来自 `packages/coding-agent/src/session/history-storage.ts` 的 SQLite 提示词历史行
   - 来自 `packages/coding-agent/src/session/agent-storage.ts` 的认证或 agent 记录
