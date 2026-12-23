---
title: "rewind"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/rewind'
published: true
---

> 通过裁剪探索性上下文并保留简明报告，结束一个活动检查点。

## 来源

- 入口：`packages/coding-agent/src/tools/checkpoint.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/rewind.md`
- 关键协作者：
   - `packages/coding-agent/src/session/agent-session.ts` — 验证待处理 rewind 状态，应用实际 rewind，并注入保留的报告。
   - `packages/coding-agent/src/session/session-manager.ts` — 为持久化会话树创建分支，并追加持久化的摘要/报告条目。
   - `packages/coding-agent/src/session/session-context.ts` — `buildSessionContext()` 在重建上下文时将持久化的 `branch_summary` 条目转换为 LLM 可见的 `branchSummary` 消息。
   - `packages/coding-agent/src/tools/index.ts` — 注册该工具并共享 `checkpoint.enabled` 门控。

## 注册 / 可见性

- 工具元数据：`approval = "read"`、`strict = true`、`loadMode = "discoverable"`。执行为单次执行；rewind 副作用被推迟，而非作为进度更新流式发出。
- 注册需要 `checkpoint.enabled = true`（默认 `false`）。
- 启用时，顶层会话会获得该工具。子代理默认无法发现它，但可以通过显式的 `tools:`/请求工具列表获得它。
- `checkpoint` 和 `rewind` 是安全配对：在功能启用时显式请求任一工具都会自动包含另一个。
- 在启用了 `bash` 的普通 `tools.commands` 会话中，可发现的内建工具会以工具命令的形式呈现（在 `bash` 中使用 `rewind --help`、`rewind <args>`）；显式请求的工具仍保留在顶层。

## 输入

| 字段    | 类型     | 必需 | 描述                                                                |
| -------- | -------- | -------- | -------------------------------------------------------------------------- |
| `report` | `string` | 是      | 调查发现。`execute()` 会修剪它并拒绝空结果。 |

## 输出

该工具返回一个文本结果以及结构化详情：

- 文本正文：
   - `Rewind requested.`
   - `Report captured for context replacement.`
- `details`：
   - `report: string` — 修剪后的报告文本
   - `rewound: true`

返回的工具结果不是最终的 rewind。`AgentSession` 等待至 `turn_end`，然后异步应用 rewind 副作用。

## 流程

1. `packages/coding-agent/src/tools/index.ts` 中的工具注册强制执行 `checkpoint.enabled` 以及顶层/显式子代理可见性规则。`RewindTool.createIf()` 本身总是构造该工具。
2. 如果没有活动检查点，`execute()` 区分两种状态：
   - 存在保留的已完成 rewind：`ToolError("Checkpoint already completed; continue from the retained rewind report instead of calling rewind again.")`
   - 不存在已完成的 rewind：`ToolError("No active checkpoint. Create a checkpoint before calling rewind.")`
3. 它修剪 `params.report`；如果为空，则抛出 `ToolError("Report cannot be empty.")`。
4. 它返回一个带有 `details.report` 和 `details.rewound = true` 的 `toolResult()`。
5. 在成功的 rewind 工具结果上，`AgentSession` 从 `details.report` 或第一个文本内容块中提取报告，并将其存储在 `#pendingRewindReport` 中。
6. 在 `turn_end` 时，`#extractRewindReport()` 找到待处理或成功的 rewind 结果并调用 `#applyRewind()`。
7. `#applyRewind()` 首先调用 `sessionManager.branchWithSummary(checkpointEntryId, report, { startedAt })`，在检查点分支点记录一个 `branch_summary`。如果该条目无法再解析，它会记录警告并从根分支。
8. 它追加一个隐藏的持久化 `rewind-report` 自定义消息。其内容由 `prompts/system/rewind-report.md` 渲染，告知下一轮检查点已完成、不要再次调用 `rewind`，并包含该报告；详情包含 `{ report, startedAt, rewoundAt }`。
9. 它将同一 assistant 批次中已完成的兄弟工具调用和结果重新挂到保留分支上；携带成功 `rewind` 命令的 `bash` 结果与直接 `rewind` 结果一样被排除。它设置 `#lastCompletedRewind`，重建显示/LLM 上下文，并替换活动消息。先前的探索和成功的 rewind 工具结果不会出现在下一次提供者调用中；已完成的兄弟工作仍然可见，并在恢复后继续保留。
10. 它重置 advisor 会话状态，同时保留成本，从新分支同步 todo 和模型提及状态，并关闭历史被重写的提供者会话。
11. 最后它清除 `#checkpointState` 和 `#pendingRewindReport`。在之后的恢复或树导航中，持久化的保留报告会重新水化 `#lastCompletedRewind`。

## 模式 / 变体

- 普通 rewind：检查点条目存在；会话历史从该确切条目分支。
- 回退 rewind：当前会话树中缺少检查点条目 ID；rewind 从根分支并记录警告。
- 延迟到回合结束应用：工具结果仅请求 rewind；分支和上下文替换在周围的 assistant 回合结束后发生。
- 恢复检查点：活动持久化分支上未完成的成功检查点工具结果会重新水化检查点状态，允许进程恢复后进行 rewind。

## 副作用

- 会话状态（转写、记忆、作业、检查点、注册表）
   - 从检查点分支加上保留的摘要/报告重建活动对话历史；不恢复文件或进程状态。
   - 添加一个隐藏的自定义消息 `rewind-report`，携带渲染后的恢复指引和报告。
   - 记录 `#lastCompletedRewind`，清除活动检查点和待处理报告，重置 advisor，重新同步 todo 状态，并关闭因历史重写而失效的提供者会话。
   - 将持久化会话叶节点重新定位到检查点分支点，并追加新的会话条目。
- 文件系统
   - 通过正常的 `SessionManager` 追加持久化，将新的 `branch_summary` 和 `custom_message` 条目写入会话 `.jsonl` 文件。
   - 会话文件在会话目录中命名为 `<ISO-timestamp-with-:-and-.-replaced>_<uuidv7>.jsonl`；未传递覆盖时默认目录选择为 `~/.omp/agent/sessions/<encoded-cwd>/`。
- 用户可见提示词 / 交互式 UI
   - 工具结果在回合结束应用之前可见。
   - 持久化的 `branch_summary` 在上下文重建时成为 LLM 可见的 `branchSummary` 消息；压缩渲染将其呈现为 user 角色的 `<summary>` 块。
   - 隐藏的 `rewind-report` 自定义消息成为下一次提供者调用的 developer 角色保留指引。
- 后台工作 / 取消
   - rewind 应用推迟到 `turn_end`。没有单独的作业对象或取消句柄。

## 限制与上限

- 可用性由 `checkpoint.enabled` 门控，默认 `false`。
- 子代理需要显式的请求工具条目；请求任一检查点工具都会自动包含其配对工具。
- 一个会话最多有一个活动检查点；没有路径可以命名或在多个检查点之间选择。
- 报告文本在 `trim()` 后必须非空。
- rewind 仅恢复活动对话/会话树上下文；没有文件、产物、blob、进程或 git 恢复路径。
- 持久化的报告/摘要内容受全局会话持久化上限 `MAX_PERSIST_CHARS = 500_000` 约束。

## 错误

- `ToolError("Checkpoint already completed; continue from the retained rewind report instead of calling rewind again.")` — 当活动分支已包含保留的完成状态时抛出。
- `ToolError("No active checkpoint. Create a checkpoint before calling rewind.")` — 当既无活动检查点也无已完成 rewind 时抛出。
- `ToolError("Report cannot be empty.")` — 当修剪后的报告为空时抛出。
- 应用期间缺少检查点条目 ID 不会使已完成的工具调用失败；`#applyRewind()` 记录 `Rewind branch checkpoint missing, falling back to root` 并从根分支。

## 注释

- 检查点选择是隐式的。`rewind` 始终针对捕获或从上一个未完成的成功 `checkpoint` 重新水化的单一 `#checkpointState`；没有检查点列表、标签或 ID 参数。
- 恢复的状态是活动对话/会话树上下文：
   - 持久化分支重置到 `checkpointEntryId` 或回退到根
   - 被放弃探索路径的分支摘要
   - 保留的 `rewind-report` 自定义消息
   - 从该分支重建的内存消息
- 不恢复：
   - 文件系统或 git 状态
   - `packages/coding-agent/src/session/artifacts.ts` 下的产物
   - `packages/coding-agent/src/session/blob-store.ts` 下的 blob 存储负载
   - `packages/coding-agent/src/session/history-storage.ts` 中的提示词历史行
   - `packages/coding-agent/src/session/agent-storage.ts` 中的认证或其他代理存储
- 没有并发编辑的协调。rewind 既不合并也不回退代码或会话相邻的外部状态。
- rewind 对持久化会话历史不是破坏性的。`branchWithSummary()` 追加新的 `branch_summary` 条目并移动叶节点；被放弃的条目保留在 `.jsonl` 日志中，但离开活动分支。
