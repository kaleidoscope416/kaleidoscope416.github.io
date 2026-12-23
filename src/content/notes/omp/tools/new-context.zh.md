---
title: "new_context"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/new-context'
published: true
---

> 请求一个全新的实验性上下文窗口，同时保留当前笔记本和可恢复的分支历史。

## 来源

- 入口：`packages/coding-agent/src/tools/context-notes.ts`（`NewContextTool`）
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/new-context.md`
- 请求消费：`packages/coding-agent/src/session/agent-session.ts`
- 滚动切换生命周期：`packages/coding-agent/src/session/session-maintenance.ts`
- 注册：`packages/coding-agent/src/tools/index.ts`

## 注册 / 可见性

- 需要 `compaction.experimentalContextManagement = true`、未释放的会话，以及 ID 与工具会话所有者 ID 匹配的会话日志。
- 该设置默认 `false`。在 `/settings` → Context → Compaction 下启用 **Notes-backed context windows (experimental)**；运行中的会话会立即获得该工具。
- 元数据：`approval = "write"`、`strict = true`、`loadMode = "essential"`。
- 基于笔记本的滚动切换需要全部四个工具处于活动状态：`context_notes`、`new_context`、`read` 和 `grep`。不受支持的工具配置会保留现有的压缩行为。

## 输入

一个空对象：`{}`。该工具不接受指令、笔记本文本或目标会话 ID。在请求滚动切换之前，请使用 [context_notes](/notes/omp/tools/context-notes/) 保存工作笔记本。

## 输出

- 文本：`New context window requested.`
- Details：`{ requested: true }`。

该结果仅确认请求。工具本身不会提交压缩边界，也不会同步重置对话。

## 流程与副作用

1. 校验所属会话并检查取消。
2. 返回轮次本地的滚动切换请求。
3. 所属 agent 会消费成功的工具结果（包括在 `bash` 调用内运行工具命令的结果），并在下一次 provider 请求之前通过其维护生命周期处理该请求。
4. 实验性生命周期会提交一个普通的压缩边界，而不会生成另一个递归摘要。它使用最新的笔记本和保留的近期消息重建活动上下文，同时让原始日志条目仍可通过 `history://current/full` 访问。

显式的 `new_context` 请求会绕过 Auto-Compact 开关。滚动切换仍取决于实验性能力和维护防护；在提交之前会重新校验会话、分支、模型、取消和活动工具变更。如果在确认之后该能力消失，过期请求会被丢弃，而不会回退到摘要 provider 压缩。

## 限制与错误

- 已禁用、已释放或所有者不匹配的工具会话会以 `ToolError` 失败。
- 在返回请求之前会检查取消。
- 维护生命周期处理取消、扩展钩子、并发压缩，以及过期的会话或分支状态。工具请求成功并不能证明之后的滚动切换已提交。
- 该工具不会创建新会话、更改工作文件或删除原始日志历史。

关于自动滚动切换、笔记本提醒和手动压缩行为，参见 [压缩与分支摘要](/notes/omp/compaction/)。
