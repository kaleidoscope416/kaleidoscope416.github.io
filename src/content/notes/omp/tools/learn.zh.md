---
title: "learn"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/learn'
published: true
---

> 捕获一条可复用的经验到长期记忆，并可选创建或更新一个受管技能。

## 来源

- 入口：`packages/coding-agent/src/tools/learn.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/learn.md`
- 受管技能助手：`packages/coding-agent/src/autolearn/managed-skills.ts`
- 本地记忆后端：`packages/coding-agent/src/memory-backend/local-backend.ts`
- 本地经验持久化：`packages/coding-agent/src/memories/index.ts`（`saveLearnedLesson(...)`）

## 注册 / 可见性

- `loadMode = "essential"` 且 `strict = true`，因此该工具保持顶层，而不是变成工具命令。
- 审批是动态的：包含 `skill` 或 `scope: "global"` 的调用，或在 `memory.backend = "local"` 期间的任何调用，`approval = "write"`；其他仅记忆的 Hindsight/Mnemopi 调用为 `approval = "read"`。
- 注册要求 `autolearn.enabled = true`（默认 `false`）且 `memory.backend` 等于 `"hindsight"`、`"mnemopi"` 或 `"local"`。Hindsight 还要求已配置后端（`isHindsightConfigured(loadHindsightConfig(settings))`）。
- 已启用的顶层会话会在普通显式工具列表中自动包含 `learn`。子代理不会发现或自动接收它，但当其 requested-tools/frontmatter 列表显式包含它时可使用。
- 执行是单次的，且不发进度更新。

## 输入

| 字段     | 类型                                                                                | 必填     | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------- | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `memory`  | `string`                                                                            |      是 | 要记住的持久、自包含经验：是什么、何时、为何。schema 没有最小长度限制；由后端特定的清理/存储决定空值是否成功。                                                                                                                                                                                                                                                                                                                                                        |
| `context` | `string`                                                                            |      否 | 该经验的来源上下文。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `scope`   | `"project" \| "global"`                                                             |      否 | `global` 将经验存到每个项目都能回忆的位置：共享的 Mnemopi bank，或未打标签的 Hindsight 记忆。仅在 `memory.backend` 为 `"mnemopi"` 或 `"hindsight"` 且该后端的作用域（`mnemopi.scoping` / `hindsight.scoping`）为 `global` 或 `per-project-tagged` 时，才出现在 schema 与工具描述中；对于 Hindsight，还仅当 `hindsight.globalScope = true`（默认 `false`）时出现，该值从会话的 Hindsight 状态读取，以便子代理遵循其启动时父代理的配置；省略表示 `project`。 |
| `skill`   | `{ action: "create" \| "update"; name: string; description: string; body: string }` |      否 | 在经验成功后要创建或增强的受管技能。`body` 是不带 frontmatter 的 Markdown。                                                                                                                                                                                                                                                                                                                                                                                                                                       |

## 输出

- 仅经验：
   - `content[0].text = "Lesson stored."` 或 `"Lesson queued for retention."`
   - `details = { skill: null }`
- 经验加技能：
   - `content[0].text = "<lesson result>. Created managed skill \"<name>\"."` 或 `"... Updated ..."`
   - `details = { skill: "<name>" }`
- 作者编写的技能名称冲突会在存储/排队经验后返回 `isError: true` 并报告 `details = { skill: null, shadowed: true }`。

## 流程

1. `LearnTool.createIf(...)` 检查 `autolearn.enabled`、受支持的后端，以及选中该后端时的 Hindsight 配置。
2. `execute(...)` 在尝试任何技能变更之前存储经验：
   - Mnemopi：对于 `scope: "global"`，先解析 `state.getGlobalRetainTarget()`，在 `per-project` 作用域下它会在存储任何内容或写入任何技能之前抛出；然后调用 `rememberScoped(...)`（全局经验传入该 target），带 `source: "coding-agent-learn"`、`importance: 0.8`、`scope: "bank"`、启用事实与实体提取、`veracity: "tool"`、`memoryType: "fact"` 以及 session/cwd/context 元数据。抛出的存储错误报告为 `Mnemopi did not store the lesson: <reason>`；返回值不被检查。
   - 本地后端：调用 `localBackend.save(...)`，它规范化并写入项目作用域的 `learned.md`；`stored === 0` 视为失败。
   - 本地后端：在存储或写入技能之前以 `Global memory scope is not available with the local memory backend.` 拒绝 `scope: "global"`。
   - Hindsight：等待 `state.enqueueRetain(toolCallId, [{ content: memory, context, scope }])`，它把经验写入与 retain 相同的[持久 outbox](/notes/omp/tools/retain/)，之后经验被报告为已排队。全局经验以未打标签方式保留；当 `hindsight.globalScope` 关闭（`Hindsight global scope is off; set hindsight.globalScope to true to enable it.`）、处于 `per-project` 作用域（`Hindsight global scope requires global or per-project-tagged scoping.`）或 outbox 已满/不可写时，`enqueueRetain` 会在排队或写入技能之前抛出。
3. 如果 `skill` 缺失，工具在记忆写入/排队后返回。
4. 如果 `skill.action == "create"`，工具检查小写化/校验后的名称是否与活动作者编写的技能冲突。冲突在经验已存储或排队后返回错误结果。
5. 否则调用 `writeManagedSkill(...)`。技能写入失败会作为部分结果重新抛出，因为经验持久化已经发生。
6. 与 `manage_skill` 不同，`learn` 在写入后不调用会话的 `refreshSkills` 回调。受管技能在后续技能刷新/会话时才被发现。

## 模式 / 变体

- 仅记忆的经验捕获。
- 经验加受管技能的创建/更新，用于值得编码为 `SKILL.md` 的可重复流程。
- 后端特定的持久化：排队的 Hindsight、带作用域的 Mnemopi SQLite，或项目作用域的本地 `learned.md`。
- `create` 在受管技能文件存在时失败；`update` 在其不存在时失败。同名的进程内变更会串行化。

## 副作用

- 文件系统：
   - 本地后端写入 `<agent-dir>/memories/<encoded-cwd>/learned.md`。
   - 受管技能写入 `<agent-dir>/managed-skills/<sanitized-name>/SKILL.md`；默认 agent 目录为 `~/.omp/agent`。
   - Mnemopi 写入其作用域化的 SQLite 数据库。
   - Hindsight 在 `<agent-dir>/hindsight-outbox/` 下写入私有事件文件，直到服务器接受它。
- 网络：Hindsight 队列稍后刷新到配置的服务器。Mnemopi 可以在同步行写入后调度配置的嵌入/事实提取提供方工作；本地文件支撑的存储本身离线。
- 会话状态：读取后端状态、设置、cwd 与会话 id。此处创建的技能不会立即注入活动技能列表。
- 后台工作：Hindsight 保留与 Mnemopi 提取/嵌入可以在工具结果之后继续。

## 限制与上限

- 可用性要求 `autolearn.enabled` 加受支持的记忆后端；两项设置默认均禁用/关闭。
- 受管技能名称会裁剪并小写化，然后必须匹配 `[a-z0-9][a-z0-9-]{0,63}`。
- 受管描述折叠为单行，并去除控制/格式字符、尖括号、反引号与重复波浪号。
- 最终受管 `SKILL.md` 内容（包括生成的 frontmatter 与描述）上限为 `64_000` UTF-8 字节。
- 受管技能从不覆盖作者编写的技能；作者编写的名称在发现中胜出。
- 本地经验按最新优先，并按规范化渲染行去重，最多 100 条经验要点。经验内容在提示词注入中和与密钥脱敏后上限为 2,000 字符，上下文为 400。写入在进程内按经验文件串行化，并保留经验要点之外的手工编辑标题、正文与空行。

## 错误

- 缺少 Mnemopi 状态时：`Mnemopi backend is not initialised for this session.`。
- 同步 Mnemopi 写入抛出时：`Mnemopi did not store the lesson: <reason>`；不会尝试可选技能。
- 本地后端规范化后没有经验时：`Lesson was empty after sanitization; nothing stored.`；不会尝试可选技能。
- 缺少 Hindsight 状态时：`Hindsight backend is not initialised for this session.`。
- `skill.action = "create"` 时作者名称冲突返回 `isError: true`、`details = { skill: null, shadowed: true }`，发生在经验成功之后。
- 受管技能校验、创建/更新、安全或大小失败会在经验成功后抛出 `<lesson result>, but the managed skill could not be written: <reason>`。

## 注意

- 谨慎使用此工具。一条精确可复用的经验胜过数条模糊记忆。
- 只在可重复流程上附带 `skill`；普通事实应仅保留在记忆中。
- 受管技能 frontmatter 由规范化名称与清理后的描述生成；`body` 不得包含 frontmatter。
- 受管技能与作者编写的技能隔离。`learn` 为后续发现刷新写入它们；当活动会话必须在变更后立即刷新时，使用 `manage_skill`。
