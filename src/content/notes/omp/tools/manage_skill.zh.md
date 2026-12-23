---
title: "manage_skill"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/manage_skill'
published: true
---

> 创建、更新或删除一个隔离的受管 skill。

## 来源

- 入口：`packages/coding-agent/src/tools/manage-skill.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/manage-skill.md`
- 受管 skill 辅助模块：`packages/coding-agent/src/autolearn/managed-skills.ts`
- Skill 发现：`packages/coding-agent/src/extensibility/skills.ts`

## 注册 / 可见性

- 工具元数据：`approval = "write"`、`strict = true`、`loadMode = "essential"`。它保持为顶层工具，而不会变成工具命令。
- 注册需要 `autolearn.enabled = true`（默认 `false`），但与 `memory.backend` 无关。
- 已启用的顶层会话会在普通显式工具列表中自动包含它。子代理不会发现或自动收到它，但当其请求工具/frontmatter 列表显式包含它时可以使用。
- 执行是单次的，不发出进度更新。

## 输入

| 字段          | 类型                               |          必填 | 描述                                                                                                                 |
| ------------- | ---------------------------------- | ------------: | -------------------------------------------------------------------------------------------------------------------- |
| `action`      | `"create" \| "update" \| "delete"` |           是 | 受管 skill 的变更操作。                                                                                              |
| `name`        | `string`                           |           是 | 受管 skill 名称；在路径解析前会去除首尾空白并转为小写，随后按 `[a-z0-9][a-z0-9-]{0,63}` 校验。                     |
| `description` | `string`                           | create/update | 用于 skill 发现的一行描述。                                                                                          |
| `body`        | `string`                           | create/update | `SKILL.md` 的 Markdown 正文；不要包含 frontmatter。                                                                  |

## 输出

- `delete`：`content[0].text = "Deleted managed skill \"<name>\"."`，`details = { action: "delete", name }`
- `create`：`content[0].text = "Created managed skill \"<name>\" (managed-skills/<name>/SKILL.md)."`，`details = { action: "create", name }`
- `update`：`content[0].text = "Updated managed skill \"<name>\" (managed-skills/<name>/SKILL.md)."`，`details = { action: "update", name }`
- 结果中的名称会回显提供的 `name`；create/update 路径使用其规范化后的磁盘拼写。
- 创建时若被作者编写的 skill 遮蔽，会返回 `isError: true` 以及 `details = { action: "create", name, shadowed: true }`。

## 流程

1. `ManageSkillTool.createIf(...)` 仅在 `autolearn.enabled` 为 true 时暴露该工具，并保留工具会话（其可选的 `refreshSkills` 回调、会话 id，以及用于来源记录的 cwd）。
2. Schema 校验要求 `create` / `update` 同时提供 `description` 和 `body`；`delete` 只需要 `name`。
3. `delete` 调用 `deleteManagedSkill(name)`，然后在回调存在时刷新活动 skill。
4. `create` 规范化名称并检查是否有活动的作者编写 skill 已占用该名称；若有，则返回错误结果而不写入。
5. `create` / `update` 调用 `writeManagedSkill(...)`，它会规范化/校验名称、清理生成的 frontmatter、打上来源标记（见备注）、序列化进程内同名写入，并在受管 skill 根目录下写入 `SKILL.md`。
6. 成功 create/update 之后，当回调存在时，工具会刷新活动 skill，因此交互式会话可以立即发现变更。
   刷新失败会在文件系统变更之后传播；它不会回滚该 skill。

## 模式 / 变体

- `create`：以独占创建（`wx`）语义创建 `SKILL.md`；若已存在则失败。创建是独占的，而不是临时文件/重命名事务。
- `update`：覆盖现有的常规、单链接受管 `SKILL.md`；若不存在则失败。
- `delete`：递归删除现有的受管 skill 目录；若不存在则失败。
- 对同一规范化名称的变更会在进程内按提交顺序序列化；不同名称可以并行进行。跨进程竞争不会序列化。

## 副作用

- 文件系统：写入或删除 `<agent-dir>/managed-skills/<name>/SKILL.md`；默认 agent 目录为 `~/.omp/agent`。
- 网络：无。
- 会话状态：在工具创建期间读取 `autolearn.enabled`，并在成功变更后于 `refreshSkills` 可用时刷新活动 skill 列表。
- 后台工作：无。

## 限制与上限

- 可用性需要 `autolearn.enabled = true`。
- 名称会去除首尾空白并转为小写，随后必须匹配 `[a-z0-9][a-z0-9-]{0,63}`。
- 描述会被清理为一行，并去除控制/格式字符、尖括号、反引号以及重复的波浪号。
- 正文会被去除首尾空白，且必须保持非空；生成的 frontmatter 包含规范化的 `name`、清理后的 `description` 以及 `x-omp-provenance` 块。
- 来源记录保留最近 20 个贡献会话 id 和项目目录。
- 最终受管 `SKILL.md` 内容上限为 `64_000` UTF-8 字节，包括 frontmatter 和描述。
- 会检查受管 skill 根目录、skill 目录和文件以防止符号链接逃逸；update 还会拒绝非普通文件或多重硬链接文件。

## 错误

- 无效名称抛出 `Invalid skill name "<raw>"...`。
- 缺少 `description` 和 `body` 的 create/update 会被 schema 校验拒绝；执行时的防御性错误为 `"<action>" requires both "description" and "body".`
- 清理后为空的描述抛出 `Managed skill "<name>" needs a non-empty description.`
- 去除空白后为空的正文抛出 `Managed skill "<name>" needs a non-empty body.`
- 过大的最终文件抛出 `Managed skill is <bytes> bytes; the limit is 64000.`
- 对现有受管文件执行 `create`，以及 `update`/`delete` 目标缺失时，会抛出针对操作的具体辅助模块错误。
- `create` 时被作者编写名称遮蔽是普通工具结果，带有 `isError: true` 和 `details.shadowed = true`；不会写入任何文件。
- 不安全的根目录、符号链接目录/文件、非普通文件，以及多重硬链接的 update 文件会抛出安全错误。

## 备注

- 受管 skill 生成在 `<agent-dir>/managed-skills` 下，永远不会编辑作者编写的 skill。
- 不要在 `body` 中包含 YAML frontmatter；`writeManagedSkill(...)` 会生成规范化的 `name` 和清理后的 `description` frontmatter 以及来源信息。
- 来源 frontmatter（`x-omp-provenance`，永远不会渲染进系统提示词）：`generator`（`manage_skill` 或 `learn`，即最后一个写入者）、`created`（在来源记录出现之前写入的 skill 中缺失）、`updated`，以及 `sessions` / `projects` — 贡献会话 id 和工作目录，从最早到最新；重复贡献者会移到末尾。`update` 会将已存储的块继续保留。
- 用户通过 `/skills learned` 审查受管 skill 及其来源，并通过 `/skills forget <name>` 删除某个受管 skill。
- `update` 不会绕过作者编写 skill 的优先级：如果存在同名的作者编写 skill，该受管 skill 在发现过程中仍会被遮蔽。
