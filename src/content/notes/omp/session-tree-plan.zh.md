---
title: "会话树架构（当前）"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/session-tree-plan'
published: true
---

参考：[session.md](/notes/omp/session/)

本文档描述会话树导航当前的工作方式：内存树模型、叶子移动规则、分支行为，以及扩展/事件集成。

## 该子系统是什么

会话以仅追加的条目日志形式存储，但运行时行为基于树：

- 每个非头部条目都有 `id` 和 `parentId`。
- `SessionManager` 中的活动位置是 `leafId`。
- 追加条目总是创建当前叶子的子节点。
- 在会话内移动叶子**不会**重写历史；它只改变下一次追加之前叶子指向的位置。

关键文件：

- `packages/coding-agent/src/session/session-manager.ts` — 树数据模型、遍历、叶子移动、分支/会话提取
- `packages/coding-agent/src/session/session-context.ts` — `buildSessionContext` 上下文重建（解析出的根→叶子 LLM 上下文、compaction/branch-summary 重放）
- `packages/coding-agent/src/session/agent-session.ts` — `/tree` 导航流程、摘要生成、hook/事件发出
- `packages/coding-agent/src/ui/overlays/pickers/tree-selector.tsx` — 交互式树 UI 行为与过滤
- `packages/coding-agent/src/modes/controllers/selector-controller.ts` — `/tree` 与 `/branch` 的选择器编排
- `packages/coding-agent/src/slash-commands/builtin-session.ts` — 命令路由（`/tree`、`/branch`）
- `packages/coding-agent/src/modes/controllers/input-controller.ts` — 双击 Escape 行为与 `app.session.tree`/`app.session.fork` 快捷键接线
- `packages/coding-agent/src/session/messages.ts` — 将 `branch_summary`、`compaction` 和 `custom_message` 条目转换为 LLM 上下文消息

## `SessionManager` 中的树数据模型

运行时索引位于 `SessionEntryIndex` 辅助对象中，作为 `SessionManager` 上的 `#index` 持有，并与日志数组 `#entries` 保持同步：

- `#entriesById: Map<string, SessionEntry>` — 任意条目的快速查找
- `#children: Map<string | null, SessionEntry[]>` — 父→子邻接关系
- `#labels: Map<string, string>` — 按目标条目 id 解析后的标签
- `#leaf: string | null` — 树中的当前位置
- `#usage` — 累计用量总计

树 API：

- `getBranch(fromId?)` 沿父链接走到根，返回根→节点路径
- `getTree()` 返回 `SessionTreeNode[]`（`entry`、`children`、`label`）
   - 父链接变成子节点数组
   - 父节点缺失、为 null 或指向自身的条目被视为根
   - 子节点按时间戳从旧到新排序
- `getChildren(parentId)` 返回直接子节点
- `getLabel(id)` 从索引的 `#labels` map 解析当前标签

`getTree()` 是运行时投影；持久化仍是仅追加的 JSONL 条目。

## 叶子移动语义

存在三种叶子移动原语：

1. `branch(entryId)`
   - 校验条目存在
   - 设置 `leafId = entryId`
   - 不写入新条目

2. `resetLeaf()`
   - 设置 `leafId = null`
   - 下一次追加会创建新的根条目（`parentId = null`）

3. `branchWithSummary(branchFromId, summary, details?, fromExtension?)`
   - 接受 `branchFromId: string | null`
   - 设置 `leafId = branchFromId`
   - 在该叶子下追加一个 `branch_summary` 条目
   - 当 `branchFromId` 为 `null` 时，`fromId` 会被持久化为 `"root"`

## `/tree` 导航行为（同一会话文件）

`AgentSession.navigateTree()` 是导航，而不是分叉文件。

流程：

1. 校验目标并计算被放弃的路径（`collectEntriesForBranchSummary`）。
2. 对于交互式选择某个 `ask` 工具结果且其原始 `html` 可恢复的情况，返回 `reopenAsk` 请求而不修改树。选择器重新打开表单，然后带着替换结果再次调用 `navigateTree`；第二次调用在原始回答的父节点处追加新的同级 `toolResult`。
3. 以 `TreePreparation` 发出 `session_before_tree`。
4. 可选地对被放弃的条目进行摘要（hook 提供的摘要或内置摘要器）。
5. 计算新的叶子目标：
   - 选择**用户**消息或用户调用的 skill/collaboration 自定义提示：叶子移到其父节点；原始草稿和图片附件被返回以恢复到编辑器
   - 选择任何其他条目（assistant/tool 消息、通知和其他自定义消息、agent/autoload skill-prompt 注入）：叶子 = 所选条目，并延伸到其所在工具调用批次所记录的工具结果
6. 应用叶子移动：
   - 带摘要：`branchWithSummary(newLeafId, ...)`
   - 不带摘要且 `newLeafId === null`：`resetLeaf()`
   - 否则：`branch(newLeafId)`
7. 从新叶子重建 agent 上下文，重置分支作用域的 todo/advisor/checkpoint 状态，关闭历史已被重写的 Codex provider 会话，并发出 `session_tree`。

重要：摘要条目附加在**新的导航位置**，而不是被放弃分支的末端。

## `/branch` 与程序化文件分支

两个面向用户的命令仅在选择器上不同：

- `/tree` 打开带过滤和标签的条目树选择器。
- `/branch`（别名 `/rewind`）打开全屏 transcript 回溯选择器。
- 两者，以及某个 turn 的 Edit 和 Retry 操作，都通过 `AgentSession.navigateTree(entryId, { allowAskReopen: true, requireIdle: true })` 在当前会话文件中执行一次回溯：正在运行的工作先停止；用户请求目标会回退到自身之前并替换编辑器草稿；任何其他目标会连同补完其工具调用批次的已记录工具结果一起保留；摘要提示和 `ask` 重新回答对两个选择器都适用。
- `AgentSession.branch(entryId)` 和 `AgentSession.fork(entryId)` 是移动到新会话文件的程序化方式；`/fork` 和某 turn 的 Fork 操作使用 `fork`。
- `doubleEscapeAction` 只控制空编辑器双击 Escape 快捷键：`rewind`（默认）、`tree` 或 `none`。它不改变 `/branch` 的路由。

`AgentSession.branch(entryId)` API 也被扩展/hook 命令上下文使用，它创建新文件（或内存中的替换）：

- 来源必须是**用户请求**（普通用户消息或用户调用的 skill/collaboration 提示）。
- 返回选中的用户文本和图片附件用于恢复草稿。
- 根提示会开始 `newSession({ parentSession: previousSessionFile })`，继承先前的标题和标题来源。
- 否则调用 `createBranchedSession(selectedEntry.parentId)` 复制历史直到该提示边界。

`SessionManager.createBranchedSession(leafId)` 细节：

- 通过 `getBranch(leafId)` 构建根→叶子路径；若缺失则抛出。
- 从复制路径中排除现有 `label` 条目。
- 对仍留在路径中的条目，从解析后的标签 map（`labelsInEffect()`）重建新的 label 条目。
- 持久模式：写入新的 JSONL 文件并把管理器切换到它；返回新文件路径。
- 内存模式：替换内存中的条目；返回 `undefined`。

## 上下文重建与 summary/custom 集成

`buildSessionContext()`（位于 `session-context.ts`，通过 `SessionManager.buildSessionContext()` 暴露）解析活动的根→叶子路径并构建有效的 LLM 上下文状态：

- 跟踪路径上最新的配置/生效 thinking、role-model、按模型族的 service-tier、mode/data，以及注入的 TTSR 状态。
- 处理路径上读取模型（`options.model`）可以重放的最新 compaction：
   - 首先发出 compaction 摘要
   - 重放从 `firstKeptEntryId` 到 compaction 点的保留消息
   - 然后重放 compaction 之后的消息
- 将 `branch_summary` 和 `custom_message` 条目作为 `AgentMessage` 对象包含进来。

随后 `session/messages.ts` 为模型输入映射这些消息类型：

- `branchSummary` 和 `compactionSummary` 变成 user 角色的模板化上下文消息
- 普通的 `custom`/`hookMessage` 内容使用 developer 角色转换；用户调用的 skill 提示变成带归属的 user 消息，而 steering 用户消息使用专用包装器。带图片的自定义内容有单独的转换路径。

因此树移动通过改变活动叶子路径来改变上下文，而不是修改旧条目。

## 标签与树 UI 行为

标签持久化：

- `appendLabelChange(targetId, label?)` 在当前叶子链上写入 `label` 条目。
- `#labels`（在 `SessionEntryIndex` 中）立即更新（设置或删除）。
- `getTree()` 将当前标签解析到每个返回的节点上。

树选择器行为（`tree-selector.ts`）：

- 为导航扁平化树并保持活动路径高亮；在每个分叉处，侧分支嵌套在延续下去的那条线（活动分支，否则为最大分支）之上，该线保持在分叉的深度。
- 支持过滤模式：`default`、`no-tools`、`user-only`、`labeled-only`、`all`。
   - `default` 隐藏设置/簿记条目：`label`、`custom`、模型/thinking/service-tier/标题变更、`model_usage`、凭证 pin、会话初始化、TTSR 注入、模式变更以及重置边界。
   - `user-only` 包含普通用户消息和用户调用的 skill/collaboration 自定义提示。
- 支持对渲染后的语义内容进行自由文本搜索。
- `Shift+L` 打开内联标签编辑并通过 `appendLabelChange` 写入。

命令路由：

- `/tree` 总是打开树选择器。
- `/branch`（别名 `/rewind`）总是打开 transcript 回溯选择器；其选择执行与 `/tree` 相同的文件内回溯。

## 树操作的扩展与 hook 触点

命令时的扩展 API（`ExtensionCommandContext`）：

- `branch(entryId)` — 创建分支会话文件；返回 `{ cancelled }`
- `navigateTree(targetId, { summarize? })` — 在当前树/文件内移动；返回 `{ cancelled }`

`HookCommandContext` 暴露相同的 `branch` 和 `navigateTree` 操作，但有意省略仅扩展可用的会话切换/重载/compaction 操作。
树导航周围的事件：

- `session_before_tree`
   - 接收 `TreePreparation`：
      - `targetId`
      - `oldLeafId`
      - `commonAncestorId`
      - `entriesToSummarize`
      - `userWantsSummary`
   - 可以取消导航
   - 可以提供摘要负载用于替代内置摘要器
   - 接收中止 `signal`（Escape 取消路径）
- `session_tree`
   - 发出 `newLeafId`、`oldLeafId`
   - 创建摘要时包含 `summaryEntry`
   - `fromExtension` 表示摘要来源

相邻但相关的生命周期 hook：

- `session_before_branch` / `session_branch` 用于 `/branch` 流程
- `session_before_compact`、`session.compacting`、`session_compact` 用于之后影响树上下文重建的 compaction 条目

## 实际约束与边界条件

- `branch()` 不能以 `null` 为目标；根状态（首个条目之前）请使用 `resetLeaf()`。
- `branchWithSummary()` 支持 `null` 目标并记录 `fromId: "root"`。
- 选择当前叶子通常是空操作，但交互式 `ask` 重新回答和当前叶子的用户请求除外，后者仍会回退到自身之前。
- 请求摘要需要活动模型。内置摘要生成还需要 provider 凭证；hook 提供的摘要以及没有放弃条目的导航不会触发该凭证检查。
- 如果摘要生成被中止，导航被取消且叶子不变。
- 内存会话从 `createBranchedSession` 从不返回分支文件路径，尽管其内存条目会被替换。
- 树上下文重建包含 role model、配置/生效 thinking、按模型族的 service tier、mode 数据以及注入的 TTSR 状态；状态条目本身不会变成 LLM 消息。

## 计划批准时的会话命名

当用户从 plan 模式批准计划（`InteractiveMode.#approvePlan`）时，分发路径用计划标题为会话名称播种，这样生成的新建、保留或压缩会话不会一直未命名。

触发：

- 计划批准到达 `#approvePlan(...)`，其中 `options.title` 来自计划批准详情。
- 这适用于每个到达执行分发的批准选项。如果批准时的 compaction 被显式取消，则不会分发执行，也不会到达命名代码块；下一轮操作者将从保留的计划引用继续。

命名来源：

- 规范化后的计划标题通过 `humanizePlanTitle(title)`（`packages/coding-agent/src/plan-mode/approved-plan.ts`）人性化：
   - 将连续的 `-`/`_` 替换为单个空格
   - 去除首尾空白
   - 首字符大写
   - 对仅空白/仅分隔符输入返回 `""`
- 仅当当前会话没有名称时（`!sessionManager.getSessionName()`）才应用人性化后的名称。随后调用 `sessionManager.setSessionName(name, "auto")`，它也会拒绝覆盖用户命名的会话。
- 命名写入在把执行提示排入队列之前被等待完成。

示例（来自 `humanizePlanTitle`）：

- `migrate-mcp-loader` → `Migrate mcp loader`
- `fix_session_naming` → `Fix session naming`
- `foo--bar__baz` → `Foo bar baz`
- `RefactorRouter` → `RefactorRouter`（没有可展开的分隔符）
- `""` / `"---"` → `""`（不应用名称）

## 仍然存在的旧版兼容性

加载时仍会运行会话迁移：

- v1→v2 添加 `id`/`parentId` 并将 compaction 索引锚点转换为 id 锚点
- v2→v3 将旧的 `hookMessage` 角色迁移为 `custom`

迁移后当前运行时行为是版本 3 的树语义。
