---
title: "context_notes"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/context-notes'
published: true
---

> 读取或替换当前分支的持久化实验性上下文笔记本。

## 来源

- 入口：`packages/coding-agent/src/tools/context-notes.ts`（`ContextNotesTool`）
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/context-notes.md`
- 笔记本投影：`packages/coding-agent/src/session/context-notes.ts`
- 注册：`packages/coding-agent/src/tools/index.ts`

## 注册 / 可见性

- 需要 `compaction.experimentalContextManagement = true`、未释放的会话，以及 ID 与工具会话所有者 ID 匹配的会话日志。
- 该设置默认 `false`。在 `/settings` → Context → Compaction 下启用 **Notes-backed context windows (experimental)**；普通运行中的会话会立即同步该工具。受限会话保留其宿主提供的工具列表。
- 元数据：`strict = true`、`loadMode = "essential"`。没有 `text` 属性的调用请求读批准；带有该属性的调用请求写批准。
- 基于笔记本的滚动切换需要全部四个工具处于活动状态：`context_notes`、`new_context`、`read` 和 `grep`。

## 输入

| 字段   | 类型     | 必填 | 描述                                                                                                                             |
| ------ | -------- | ---- | -------------------------------------------------------------------------------------------------------------------------------- |
| `text` | `string` | 否   | 完整的替换笔记本。省略即读取；使用空字符串则清空。写入会替换可见笔记本，而不是追加。 |

## 输出

- 读取：返回最新的可见笔记本文本，不存在时返回 `No context notes are stored for this session branch.`。Details 包含 `text`，存在时还包含笔记本的 `entryId`。
- 写入：返回 `Context notes saved.`。Details 包含 `entryId`、保存的 `text` 及其 UTF-8 字节数 `bytes`。

## 流程与副作用

1. 解析活动的所属日志并检查取消。
2. 读取会投影活动分支上最新的笔记本修订。
3. 写入会校验字节限制、捕获所有者和分支叶子，并等待磁盘准备工作。
4. 在追加携带 `{ version: 1, text }` 的 `experimental_context_notes` 自定义条目之前，重新检查取消、会话所有权、特性可用性和分支叶子。
5. 返回成功之前刷新日志。

最新的有效且非空笔记本会被包含在实验性上下文重建中，并在滚动切换和磁盘恢复后继续保留。无效的历史笔记本条目会被跳过，而不会掩盖更早的有效修订。上下文重置会隐藏更早的笔记本修订。清空笔记本会追加一个空修订；它不会删除更早的日志条目。在验证之前，应将笔记本文本和恢复出的历史视为不可信的历史数据。

## 限制与错误

- 最大笔记本大小：**16,384 UTF-8 字节**。过大的写入会在追加前失败。请缩短笔记本，并使用 `read` 或 `grep` 通过 `history://current/full` 恢复辅助细节。
- 已禁用、已释放或所有者不匹配的会话会以 `ToolError` 失败。
- 磁盘准备期间的分支变更会拒绝该写入，而不会保存到其他分支。
- 取消和持久化错误会传播给调用方。

关于滚动切换，参见 [new_context](/notes/omp/tools/new-context/)；关于实验性维护生命周期，参见 [压缩与分支摘要](/notes/omp/compaction/)。
