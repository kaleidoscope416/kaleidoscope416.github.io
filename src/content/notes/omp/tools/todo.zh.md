---
title: "todo"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/todo'
published: true
---

> 对会话待办列表应用一次单次修改（op），返回文本摘要以及完整的阶段/任务状态。

## 来源

- 入口：`packages/coding-agent/src/tools/todo.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/todo.md`
- 关键协作者：
   - `packages/coding-agent/src/tools/index.ts` — 注册工具、暴露会话钩子、控制可用性。
   - `packages/coding-agent/src/modes/controllers/event-controller.ts` — 在工具完成时更新可见的待办 UI。
   - `packages/coding-agent/src/session/todo-tracker.ts` — 管理规范阶段、恢复分支快照、管理完成提醒。
   - `packages/coding-agent/src/session/agent-session.ts` — 暴露待办状态钩子并发出失败提醒。
   - `packages/coding-agent/src/modes/controllers/todo-command-controller.ts` — `/todo` 命令路径、自定义条目持久化、转录提醒注入。
   - `packages/coding-agent/src/utils/render-utils.ts` — 渲染器树的折叠预览上限。

## 输入

params 对象**就是**单个 op —— 判别字段及其字段都位于顶层（没有 `ops` 数组包装）。

| Op        | 必填字段                     | 可选字段                                                          | 效果                                                                                                                                                                 |
| --------- | ---------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `init`    | `list` **或** 扁平 `items`   | `phase`（为扁平 `items` 形式命名阶段；默认为 `Tasks`） | 替换整个列表 —— 使用 `list` 时采用给定的阶段；使用扁平 `items` 数组时合成一个阶段。每个新任务在规范化前都以 `pending` 开始。 |
| `start`   | `task`                       | 无                                                                     | 将一个任务标记为 `in_progress`；任何其他 `in_progress` 任务降级为 `pending`。                                                                                    |
| `done`    | `task` 或 `phase` 或都不填 | 无                                                                     | 将目标任务、阶段或所有任务标记为 `completed`。                                                                                                                |
| `drop`    | `task` 或 `phase` 或都不填 | 无                                                                     | 将目标任务、阶段或所有任务标记为 `abandoned`。                                                                                                                |
| `rm`      | `task` 或 `phase` 或都不填 | 无                                                                     | 移除目标任务、清空阶段的 task 列表，或清空所有 task 列表。                                                                                       |
| `append`  | `items`                      | `phase`（默认取活动/下一个任务所属阶段，然后取最后一个阶段，最后取 `Tasks`） | 将新的 `pending` 任务追加到选定的阶段；若阶段不存在则创建。 |
| `view`    | 无                         | 无                                                                     | 回显当前列表。`view` 调用是只读的：不进行规范化，也不写入状态。                                                                                 |

### 字段

| 字段    | 类型                                                                                          | 是否必填                                                                                          | 描述                                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `op`     | `"init" \| "start" \| "done" \| "rm" \| "drop" \| "append" \| "view"`                         | schema 中必填                                                                                 | 操作判别字段。执行时，只有在 `list`/`items` 载荷明确无歧义时才修复省略的 op（见流程）。                                                   |
| `list`   | `{ phase: string; items: string[] }[]`                                                        | 针对 `init`（除非提供了扁平的 `items` 列表）                                                  | 完整替换载荷。每个阶段的 `items` 具有 `minItems: 1`；显式的 `list: []` 会清空所有阶段。                                                                      |
| `task`   | `string`                                                                                      | 针对 `start`；以及以任务为目标的 `done`/`drop`/`rm`                                                 | 按任务内容精确匹配。                                                                                                                                                        |
| `phase`  | `string` | 针对以阶段为目标的 `done`/`drop`/`rm`；`append` 和扁平 `init` 中可选 | 按阶段名称精确匹配。`append` 在阶段缺失时创建具名阶段；省略名称时使用下面的选择规则。扁平 `init` 默认为 `Tasks`。 |
| `items`  | `string[]`                                                                                    | 针对 `append`；或作为扁平的 `init` 载荷                                                         | 要追加的任务，或扁平 `init` 的完整任务列表。操作专属校验要求至少有一个条目；无关操作上残留的空数组符合 schema，会被忽略。 |

对于 `init`，缺失或空的阶段名会变为 `Tasks`；在此默认规则应用之后，重复的阶段名会被拒绝。

对于 `append`，省略的 `phase` 会选择进行中任务所属的阶段，否则选择第一个待处理任务所属的阶段。如果没有可操作的任务，则使用最后一个阶段；若不存在任何阶段，则创建 `Tasks`。显式指定的阶段会覆盖这一选择，但显式空字符串会被拒绝。当列表已存在时，若 `op` 和 `phase` 都省略，仍然存在歧义，不会被推断为 `append`。

## 输出

工具返回单次 `AgentToolResult`：

- `content`：一个文本部分，包含来自 `formatSummary(...)` 的摘要。
   - 最终状态为空且无错误：`Todo list cleared.`（纯 `view` 调用时为 `Todo list is empty.`）。
   - 最终状态非空：剩余条目列表、当前阶段进度，然后是按阶段划分的树。
   - 操作专属错误会在摘要前加上 `Errors: ...`；schema 失败则返回 `Invalid todo arguments: ...`。两者都设置 `isError: true`，并使返回/持久化的阶段保持在调用前状态。
- `details`：
   - `phases: TodoPhase[]`
   - `storage: "session" | "memory"`
   - 当某任务在调用期间从非完成变为 `completed` 时，包含 `completedTasks?: TodoCompletionTransition[]`
   - `op?: TodoOperation` 标识解析出的操作，包括稍后产生操作专属错误的变更；在 schema 校验失败和旧版转录条目中不存在。

`TodoPhase` / `TodoItem` 状态模型：

- `TodoPhase`：`{ name: string, tasks: TodoItem[] }`
- `TodoItem`：`{ content: string, status: "pending" | "in_progress" | "completed" | "abandoned" }`

TUI 渲染器（`todoToolRenderer`）把调用和结果合并成一个转录块，并将阶段渲染为树。折叠后的转录预览会将树条目限制为 `PREVIEW_LIMITS.COLLAPSED_ITEMS`（`8`）。

## 流程

1. `TodoTool.execute(...)` 从 `session.getTodoPhases?.() ?? []` 克隆当前缓存的阶段（`packages/coding-agent/src/tools/todo.ts`）。
2. `resolveTodoParams(...)` 校验原始的单 op 载荷。启用 `lenientArgValidation` 时，省略的 `op` 可以从非空 `list`（`init`）、非空 `items` 加上非空 `phase`（`append`），或不存在阶段时的非空 `items`（`init`）推断出来。仅凭目标字段无法推断 op。其他 schema 失败返回 `Invalid todo arguments: ...`。
3. `applyParams(...)` 使用 `applyEntry(...)` 应用解析出的 op。
4. 每个 op 会修改工作阶段数组：
   - `initPhases(...)` 从头重建列表。
   - `start` 按精确 `content` 解析任务，将所有其他 `in_progress` 任务降级为 `pending`，然后将目标标记为 `in_progress`。
   - `done` / `drop` 使用 `getTaskTargets(...)` 定位单个任务、单个阶段或所有任务。
   - `rm` 移除单个任务、清空单个阶段的 `tasks`，或清空所有阶段的 task 数组。
   - `appendItems(...)` 解析或创建目标阶段，并推送新的 `pending` 任务，除非相同任务内容已存在于任意位置。
5. 缺失的任务/阶段引用和操作专属失败会记录在 `errors` 数组中；任何错误都会在末尾丢弃该 op 的变更。
6. 成功变更后，`normalizeInProgressTask(...)` 强制单一活动任务不变量：
   - 如果多个任务为 `in_progress`，只有第一个保持活动，其余变为 `pending`；
   - 如果没有任务为 `in_progress`，按阶段/任务顺序的第一个 `pending` 任务会自动提升为 `in_progress`；
7. 只有当该 op 未产生错误且不是 `view` 时，`execute(...)` 才通过 `session.setTodoPhases?.(...)` 存储更新后的阶段；失败的 op 会被丢弃。在主会话中，如果选定的后端定义了 `apply`，则仅在后台接受变更后才提交该变更。当 `session.getSessionFile()` 存在时 `storage` 为 `"session"`，否则为 `"memory"`。
8. `getCompletionTransitions(...)` 比较先前和更新后的阶段（对失败或 `view` 调用跳过）；新完成的任务会在 `details.completedTasks` 中返回。
9. 成功或操作专属失败时，details 都包含解析出的 `op`，包括从省略输入推断出的 op。无法通过 schema 校验的载荷会在 op 可用之前返回。
10.  代理运行时在 `packages/coding-agent/src/session/agent-session.ts` 中监视 `todo` 工具结果；成功结果会刷新缓存的待办，失败结果会注入一条隐藏的下一轮提醒，告诉模型在重试之前待办进度不可见。如果待办后端阻止了调用提交（被 `apply` 拒绝，或因其他原因在其中失败），则属于例外：它不会收到提醒，因为载荷本身没有问题。
11.  事件控制器在成功时根据 `result.details.phases` 更新可见的待办 UI，或在出错时显示警告（`packages/coding-agent/src/modes/controllers/event-controller.ts`）。

## 模式 / 变体

### 状态转换

| 当前状态 | `start`                                                              | `done`                          | `drop`                          | `rm`    | `append`                     |
| -------------- | -------------------------------------------------------------------- | ------------------------------- | ------------------------------- | ------- | ---------------------------- |
| `pending`      | 目标变为 `in_progress`                                              | `completed`                     | `abandoned`                     | 移除 | 新任务以 `pending` 进入 |
| `in_progress`  | 目标保持 `in_progress`；非目标的活跃任务变为 `pending` | `completed`                     | `abandoned`                     | 移除 | 状态不变             |
| `completed`    | 若被定位，可以重新设为 `in_progress`                         | 保持 `completed`               | 若被定位则变为 `abandoned` | 移除 | 状态不变             |
| `abandoned`    | 若被定位，可以重新设为 `in_progress`                         | 若被定位则变为 `completed` | 保持 `abandoned`               | 移除 | 状态不变             |

随后在 op 运行后，规范化会重新应用单一活动任务规则。

### Op 目标选择规则

- `done`、`drop`、`rm`：
   - 设置了 `task`：影响一个内容精确匹配的任务。
   - 否则设置了 `phase`：影响该精确名称阶段中的所有任务。
   - 否则：影响每个阶段中的所有任务。
- `append` 是唯一会创建缺失阶段的 op。
- `init` 会完全丢弃先前的阶段。

### Markdown 往返辅助函数

同一个文件还暴露了 `/todo` 使用的非工具辅助函数：

- `phasesToMarkdown(...)` 将阶段序列化为标题加清单项（`[ ]`、`[/]`、`[x]`、`[-]`）。
- `markdownToPhases(...)` 解析该格式，将孤立任务默认归入 `Todos` 阶段，还接受 `>` 作为 `in_progress`、`~` 作为 `abandoned`，并运行相同的规范化步骤。

## 副作用

- 文件系统
   - 工具自身没有。
- 会话状态（转录、内存、作业、检查点、注册表）
   - 通过 `setTodoPhases` 修改会话待办缓存。
   - `storage` 报告会话是否有后备会话文件，但工具本身不会追加自定义会话条目。
   - 成功的状态变更类工具结果消息携带 `details.phases`；`getLatestTodoPhasesFromEntries(...)` 恢复最新的规范快照。失败和纯 `view` 结果会被跳过。
   - Eval 调用方在没有直接 `todo` 工具结果条目时，使用 `committedTodoPhases(...)` 单独持久化变更。
   - 失败的 `todo` 结果会导致 `agent-session` 入队一条隐藏的下一轮提醒（`customType: "todo-error-reminder"`）。
   - 当 `todo.backend` 设置为某个扩展的后端时，对主会话列表的每次已提交变更随后都会以完整列表的形式交给它（`docs/extensions.md`，Todo backends）。`replace` 在提交后被告知，无法拒绝；后端的可选 `apply` 会在模型的 `todo` 调用提交之前被询问，并可以拒绝。
- 用户可见提示 / 交互 UI
   - 转录块由 `todoToolRenderer` 渲染，并与调用行合并。
   - `event-controller` 根据成功结果更新可见的待办面板。
   - 出错时，`event-controller` 显示 `Todo update failed...`；可见面板可能保持陈旧，直到之后某次调用成功。
   - `/todo expand` 在固定 HUD 中显示每个阶段和任务；`/todo collapse` 恢复其有界预览。两者都只是显示层面，不改变待办状态。
- 后台工作 / 取消
   - 当所有任务都是 `completed` 或 `abandoned` 时，TUI 在 `tasks.todoClearDelay` 后隐藏 HUD。规范阶段不会被移除。该消除操作会持久化为 `todo_hud_state` 自定义条目，并绑定到确切的规范快照（`packages/coding-agent/src/modes/interactive-mode.ts`）。

## 限制与上限

- `init.list`：适用于单个 op（`todoSchema`）。params 对象恰好携带一个 op。
- `init.list[*].items`：schema 级 `minItems: 1`。
- 扁平 `init.items` 和 `append.items`：共享 schema 允许任意数组长度，但操作专属执行会拒绝缺失/空列表。
- 渲染器折叠预览：`PREVIEW_LIMITS.COLLAPSED_ITEMS = 8`（`packages/coding-agent/src/utils/render-utils.ts`）。
- 执行时修复：省略的 `op` 仅在上述无歧义载荷中推断；schema 本身仍要求 `op`。
- HUD 自动隐藏延迟：`tasks.todoClearDelay` 默认 `60` 秒；`< 0` 禁止隐藏，`0` 立即隐藏。仅在所有任务都关闭时适用；待处理或进行中的工作会让 HUD 保持可见。规范状态在显示变化和会话恢复后仍然保留。
- 工具执行模式：每次调用会等待同批次中较早的 `todo` 调用，`strict = true`，`loadMode = "discoverable"`。

## 错误

- 普通的错误 op 载荷会作为人类可读字符串累积在 `errors` 中；结果标记为 `isError: true`，变更被丢弃 —— 返回和持久化的状态保持在调用前列表。
- 错误字符串来自 `packages/coding-agent/src/tools/todo.ts` 中的辅助函数，包括：
   - `Missing list for init operation`
   - `Missing task content`
   - `Duplicate phase "..." in init list` / `Duplicate task "..." in init list`
   - `Task "..." not found`，适用时附带空列表提示，或当缺失内容看起来像 ID 时，提示任务按内容引用（而非 `task-N` ID）
   - `Missing phase name`
   - `Phase "..." not found`
   - `Missing phase name for append operation`（显式空 `phase`，而非省略）
   - `Missing items for append operation`
   - `Task "..." already exists`
- 一个 `todo` 调用只携带一个 op；其中任何错误都会丢弃该 op 所做的全部变更。
- 运行时级工具失败在工具主体之外处理：`agent-session` 注入一条隐藏提醒，事件控制器警告用户可见进度可能已陈旧。
- 幂等性取决于具体 op：
   - `init` 是完整替换；重放相同载荷会产生相同状态。
   - `start`、`done` 和 `drop` 在目标状态已存在时实际上是幂等的，尽管 `start` 还会降级另一个活动任务。
   - 以任务为目标的 `rm` 不是幂等的：第二次调用会出错，因为任务已不存在。以阶段为目标的 `rm` 只会清空该阶段，因此重复执行会成功；无目标的 `rm` 同样只清空 task 列表而不移除阶段对象。
   - `append` 不是幂等的：重复的任务内容会被 `Task "..." already exists` 拒绝；`append` op 会预先校验，因此任何包含重复项的 op 都不会追加任何内容。

## 备注

- 工具内部的任务查找是精确字符串相等。面向模型的提示词说明任务内容和阶段名称是标识符，应保持唯一；`append` 全局强制任务唯一性，`init` 则拒绝其载荷中的重复阶段名和重复任务内容。
- `findTaskByContent(...)` 返回跨阶段第一个匹配的任务。重复的任务内容会让后续的目标操作产生歧义。
- `normalizeInProgressTask(...)` 在 op 之后运行一次，而不是在 op 中途运行。单个 op（例如 `init`）可以构造中间无效状态并依赖最终的规范化。
- `storage: "session"` 表示会话有会话文件后备；并不意味着该工具写入了持久化的自定义条目。
- 重新加载持久化因路径而异：
   - 普通 `todo` 调用保留在转录工具结果 details 中；
   - `/todo` 命令编辑还会追加 `customType: "user_todo_edit"` 条目，并注入一条模型可见的 `<system-reminder>` 开发者消息，描述这次手动编辑。
- 在恢复、回退、分叉或分支再水化时，`TodoTracker.syncFromBranch()` 恢复最新的成功变更/自定义条目快照，包括已完成和已放弃的任务。纯 `view` 结果不会替换规范状态。
- 工具可用性由 `todo.enabled` 控制，当启用 `includeYield` 时注册表会排除它，除非 prewalk 声明拥有它（`ToolSession.prewalkOwnsTodo`，`packages/coding-agent/src/tools/registry.ts`）：启动 prewalk 分支或第一次 prewalk 计划提醒会添加 `todo`，无论 `todo.enabled` 如何设置，而 `/new` 会释放它。
- 子代理不继承 `todo`；`packages/coding-agent/src/task/executor.ts` 还会把它从活动集合中过滤掉，作为父代理拥有的工具。例外（两层都一样）：被 prewalk 武装的子代理保留它 —— prewalk 计划提醒和待办门控要求子代理在移交之前提交自己的待办列表。
