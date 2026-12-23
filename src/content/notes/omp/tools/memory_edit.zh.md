---
title: "memory_edit"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/memory_edit'
published: true
---

> 按 id 更新、遗忘或使 Mnemopi 长期记忆失效。

## 来源

- 入口：`packages/coding-agent/src/tools/memory-edit.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/memory-edit.md`
- 后端协作者：`packages/coding-agent/src/mnemopi/state.ts`（`editScopedMemory(...)`）

## 注册 / 可见性

- 工具元数据：`approval = "read"`、`strict = true`、`loadMode = "discoverable"`，尽管成功调用会修改本地记忆。
- 注册需要 `memory.backend = "mnemopi"`；对于 `"off"`、`"local"` 和 `"hindsight"`，该工具不存在。
- 在带有显式工具列表的不受限会话中，注册会自动为 Mnemopi 包含 `memory_edit`。受限列表不会被放宽。
- 在 `bash` 处于活动状态的普通 `tools.commands` 会话中，可发现的内置工具会以工具命令的形式呈现（在 `bash` 中为 `memory_edit --help`、`memory_edit <args>`）；显式请求的工具仍保持为顶层工具。
- 执行是同步且单次的，没有进度回调或取消参数。

## 输入

| 字段             | 类型                                   | 必填 | 描述                                             |
| ---------------- | -------------------------------------- | ---- | ------------------------------------------------ |
| `op`             | `"update" \| "forget" \| "invalidate"` | 是   | 要应用的编辑操作。                               |
| `id`             | `string`                               | 是   | `recall` 返回的记忆 id。                         |
| `content`        | `string`                               | 否   | `update` 的替换记忆文本。                        |
| `importance`     | `number`                               | 否   | `update` 的替换重要性；会被限制在 `0..1`。       |
| `replacement_id` | `string`                               | 否   | 为 `invalidate` 记录的替代记忆 id。              |

## 输出

- `content[0].type = "text"`
- 成功的变更会渲染 `Memory <id> updated|deleted|invalidated in bank <bank> (<store>).`
- 未知或不符合操作条件的 id 会渲染 `Memory <id> was not found...`；这是普通结果，状态为 `not_found`。
- 事实 id 会渲染 `Memory <id> is a read-only fact...; it cannot be edited. Read it with memory://<id>.`；这是普通结果，状态为 `not_editable`。
- `details` 为 `{ status, bank?, store? }`，其中 status 为 `"updated" | "deleted" | "invalidated" | "not_found" | "not_editable"`，当解析到某一行时 store 为 `"working" | "episodic" | "fact"`。

## 流程

1. `MemoryEditTool.createIf(...)` 仅在 `memory.backend == "mnemopi"` 时暴露该工具。
2. `execute(...)` 获取 `session.getMnemopiSessionState()`，若后端未初始化则失败。
3. `update` 要求 `content` 或 `importance` 至少提供一个。
4. 在调用后端之前，`importance` 会被限制在 `0..1`。
5. 工具调用 `state.editScopedMemory(op, id, { content, importance, replacementId })`。
6. 后端按 retain、recall、global 的顺序搜索去重后的目标。它返回第一个可编辑的成功结果；否则返回第一个解析到的无资格结果；否则返回 `not_found`。
7. 工具渲染返回的状态，并将后端结果原样传入 `details`。

## 模式 / 变体

- `update` 替换工作记忆文本和/或重要性。内容替换是整体替换而非补丁，并在存储前经过 `redactMemorySecrets(...)`。
- `forget` 永久删除工作记忆行。
- `invalidate` 软性取代工作或情景记忆行，并可记录 `replacement_id`。
- 事实行可读但不可变；每个操作都返回 `not_editable`。
- 针对情景 id 的 `update`/`forget` 会返回 `not_found` 及其 bank/store 位置，因为这些操作只支持工作记忆。

## 副作用

- 文件系统：修改包含解析行的本地 Mnemopi SQLite 数据库，该数据库可能位于 retain、recall、共享或安全发现的旧版 bank。
- 网络：无；编辑操作不会调用嵌入或提取 provider。
- 会话状态：读取活动会话的受限 Mnemopi 状态；它不会重写已注入的 `<memories>` 上下文。

## 限制与上限

- 可用性需要 `memory.backend = "mnemopi"`；Hindsight 和本地文件后备记忆不暴露该工具。
- `id` 必须直接提供；工具不会按内容搜索。
- recall 预览默认上限为 500 个字符。在 `update` 之前务必先获取 `read memory://<id>`；该 URL 会从调用会话的受限 bank 解析完整行。
- 同时缺少 `content` 和 `importance` 的 `update` 会在任何后端写入之前被拒绝。
- 超出 `0..1` 的 `importance` 值会被限制，而不是被拒绝。

## 错误

- 当工具被暴露但会话状态缺失时抛出 `Mnemopi backend is not initialised for this session.`。
- 空更新时抛出 `memory_edit update requires content or importance.`。
- 缺失 id、用于 update/forget 的情景 id，以及事实 id 都是普通结果，而不是抛出的错误；请检查 `details.status`。
- 当调用会话的 bank 不包含该行时，`read memory://<id>` 抛出 `Mnemopi memory <id> not found in the calling session's scoped bank`；仅由另一个活动会话持有的行不可达。

## 备注

- 在每次更新之前读取完整的 `memory://<id>` 行。将截断的 recall 预览复制到 `content` 会删除未看到的尾部内容。
- 对于历史可能仍有用的陈旧工作/情景记忆，优先使用 `invalidate`。
- 仅当工作记忆行应被硬删除时才使用 `forget`。
