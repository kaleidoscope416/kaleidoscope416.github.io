---
title: "会话存储与条目模型"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/session'
published: true
---

本文档是 coding-agent 会话在运行时如何表示、持久化、迁移和重建的权威依据。

## 范围

涵盖：

- 会话 JSONL 格式与版本演进
- 条目分类与树语义（`id`/`parentId` + 叶指针）
- 加载旧文件或格式错误文件时的迁移/兼容行为
- 上下文重建（`buildSessionContext`）
- 持久化保证、失败行为、截断/blob 外置
- 存储抽象（`FileSessionStorage`、`MemorySessionStorage`）及相关工具

不覆盖 `/tree` UI 渲染行为，除非其语义影响会话数据。

## 实现文件

- [`src/session/session-manager.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-manager.ts) — 编排：树/叶、追加、持久化、blob、生命周期工厂
- [`src/session/session-entries.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-entries.ts) — 条目/头部类型、`SessionEntry` 联合类型、`CURRENT_SESSION_VERSION`
- [`src/session/session-migrations.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-migrations.ts) — 版本迁移
- [`src/session/session-loader.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-loader.ts) — 文件加载 + blob 引用解析
- [`src/session/session-context.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-context.ts) — `buildSessionContext`
- [`src/session/session-persistence.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-persistence.ts) — 截断 + 图片 blob 外置
- [`src/session/session-paths.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-paths.ts) — 磁盘布局、目录编码、终端面包屑
- [`src/session/session-listing.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-listing.ts) — 发现（列出/最近/解析）
- [`src/session/session-index.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-index.ts) — `history.db` 中的索引标题与空闲回顾日志
- [`src/session/exit-diagnostics.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/exit-diagnostics.ts) — 待处理工具与中断回合诊断
- [`src/session/session-storage.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-storage.ts) — 存储抽象
- [`src/session/session-title-slot.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-title-slot.ts) — 固定宽度的当前标题槽
- [`src/session/indexed-session-storage.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/indexed-session-storage.ts) — 本地索引 + 有序远程后端存储适配器
- [`src/session/messages.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/messages.ts) — 自定义消息转换器
- [`src/session/blob-store.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/blob-store.ts) — 内容寻址 blob 存储
- [`src/session/history-storage.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/history-storage.ts) — 提示历史（独立子系统）

## 磁盘布局

默认文件会话位置：

```text
~/.omp/agent/sessions/<encoded-cwd>/<timestamp>_<sessionId>.jsonl
```

`<encoded-cwd>` 由规范化后的 cwd 派生（因此符号链接别名共享同一个桶）：主目录下的目录为 `-<relative>`，临时根目录下的目录为 `-tmp-<relative>`，其他路径为 `--<encoded-absolute>--`，其中路径分隔符替换为 `-`。

访问时，由短命哈希方案（`<scope>-<project-basename>-<sha256(canonical-cwd)>`，用于 17.2.5-17.2.8，并在 17.2.9 中由 #7397 回退）写入的桶会尽力迁回路径编码名称，同时包括主目录相对桶的旧式 `--<home-encoded>-*--` 拼写。

Blob 存储位置：

```text
~/.omp/agent/blobs/<sha256>
```

终端面包屑文件写入：

```text
~/.omp/agent/terminal-sessions/<terminal-id>
```

面包屑内容以 cwd 和会话文件路径开头。可选的额外行是 `fresh` 和 `cwdstat <device> <inode>`。新的面包屑会保留一个最初创建的惰性会话，其 JSONL 文件尚不存在，从而防止 `continueRecent()` 重新打开上一个会话。显式 `newSession()` 边界会在返回前实体化其头部，但由 `drop`（`/delete`）创建的惰性后继会话除外。目录身份允许在同一文件系统内的项目重命名后自动重新定位根；仅缺少 cwd 并不构成移动证据。写入是同步、有序且尽力而为的。

## 文件格式

会话文件是 JSONL：每行一个 JSON 对象。当前文件在物理上以固定宽度、256 字节的 `type: "title"` 槽开头（包括其换行符），随后是会话头和 `SessionEntry` 值。旧版文件可能直接以头部开头。加载器会剥离物理槽，并将其当前标题/来源折叠进逻辑头部。

- 逻辑第一条目始终是会话头（`type: "session"`）。
- 其余逻辑条目是 `SessionEntry` 值。
- 普通追加扩展树；分支导航移动内存中的指针（`leafId`）。定向重写/丢弃辅助函数可以修改现有记录。

### 头部（`SessionHeader`）

```json
{
	"type": "session",
	"version": 3,
	"id": "019c625b-b900-7000-8000-000000000001",
	"timestamp": "2026-02-16T10:20:30.000Z",
	"cwd": "/work/pi",
	"title": "optional session title",
	"titleSource": "auto",
	"additionalDirectories": ["/work/shared"],
	"previousSessionFiles": ["/old/location/session.jsonl"],
	"providerPromptCacheKey": "optional inherited cache identity",
	"taskPromptCacheKey": "optional local-only Task sibling family key",
	"parentSession": "optional lineage marker",
	"forkTrigger": "optional: what made this session from parentSession",
	"forkedAt": "optional (rewind/edit/retry): last entry kept, or null",
	"branchOf": "optional (rewind/edit/retry): session id it branches off"
}
```

说明：

- 新会话 id 是 UUIDv7 字符串；读取器也接受较旧的字符串 id。
- `additionalDirectories` 记录规范化、去重后的 `cwd` 之外的 workspace 根目录。
- `previousSessionFiles` 记录成功移动前的绝对位置。
- `providerPromptCacheKey` 为分叉和分支携带继承的提供方提示缓存身份。
- `taskPromptCacheKey` 是仅限本地的 Task 同级家族键（`<parent cache key>:<agent name>`），不会包含在分享和 HTML 导出中。
   - 执行器在子会话创建后推导它，无论子会话的初始模型是什么。空的父缓存谱系不会推导出任何内容，因此这些子会话保留自己的会话身份。
   - 在请求使用它之前，该键存放在会话作用域、非持久化的暂存区中。首次在选择了 `shared-prompt-cache` 的模型上发起主请求时，它会被写入头部，因此分叉和重新打开都会保留它。
   - 每个请求根据自身模型决定是否使用：显式会话键优先；否则家族键仅适用于已选择加入的模型。
   - 暂存区不会在分叉、移动、分支、新会话重置或切换到不同会话后保留；回滚的移动或切换会恢复它。
- `parentSession` 是不透明的谱系字符串。当前代码根据流程写入会话 id 或会话路径（`fork`、`forkFrom`、`createBranchedSession`，或显式 `newSession({ parentSession })`）。应将其视为元数据，而不是带类型的外键。
- `forkTrigger` 记录该会话是如何从 `parentSession` 产生的：`rewind`、`edit`、`retry`（自动：在对话中回退）或 `fork`、`btw`、`tan`、`transfer`、`collab`、`task`、`linked`（刻意）。在开始记录它之前写入的会话没有该字段。`/resume` 选择器将自动分叉折叠为每个对话一行。
- `forkedAt` 和 `branchOf` 仅在自动分叉时设置。`forkedAt` 是保留的最后一条条目（当分叉回退到起点时为 null）。`branchOf` 是分叉回退进入其自身回合的会话：即它在对话中分叉的位置，当创建该分叉的会话本身已回退到该点之前时，这可能是 `parentSession` 的祖先。新的分叉通过沿 `branchOf` 链向上查找，从会话目录读取每个会话的头部来找到它，而保留条目位于该会话的复制前缀中；无法读取的头部会在那里终止遍历。租约迁出会保留所有三个分叉字段。

- `titleSource` 是 `auto` 或 `user`；自动重命名不能覆盖用户标题。

### 条目基类（`SessionEntryBase`）

所有非头部条目都包含：

```json
{
	"type": "...",
	"id": "8-char-id",
	"parentId": "previous-or-branch-parent",
	"timestamp": "2026-02-16T10:20:30.000Z"
}
```

`parentId` 对于根条目可以为 `null`（首次追加，或 `resetLeaf()` 之后）。生成的条目 id 通常是八个十六进制字符，在碰撞耗尽时回退为完整的 Snowflake id；消费者不得假设固定宽度。

## 条目分类

`SessionEntry` 是以下联合：

- `message`
- `model_usage`
- `thinking_level_change`
- `model_change`
- `service_tier_change`
- `compaction`
- `branch_summary`
- `reset_boundary`
- `custom`
- `custom_message`
- `label`
- `title_change`
- `ttsr_injection`
- `credential_pin`
- `session_init`
- `mode_change`

### `message`

直接存储一个 `AgentMessage`。

```json
{
	"type": "message",
	"id": "a1b2c3d4",
	"parentId": null,
	"timestamp": "2026-02-16T10:21:00.000Z",
	"message": {
		"role": "assistant",
		"api": "anthropic-messages",
		"provider": "anthropic",
		"model": "claude-sonnet-4-5",
		"content": [{ "type": "text", "text": "Done." }],
		"usage": {
			"input": 100,
			"output": 20,
			"cacheRead": 0,
			"cacheWrite": 0,
			"totalTokens": 120,
			"cost": {
				"input": 0,
				"output": 0,
				"cacheRead": 0,
				"cacheWrite": 0,
				"total": 0
			}
		},
		"stopReason": "stop",
		"timestamp": 1760000000000
	}
}
```

持久化的 `message.role` 判别值是 **camelCase**，而不是 LLM 传输格式或扩展钩子名称使用的 snake_case。普通对话记录在 `type: "message"` 下使用以下角色：

| 持久化 `message.role` | 所属包 | 说明                                                                             |
| ------------------------ | ------------- | --------------------------------------------------------------------------------- |
| `user`                   | pi-ai         | 用户/工具反馈回合。                                                          |
| `developer`              | pi-ai         | 开发者角色指令回合。                                                  |
| `assistant`              | pi-ai         | 模型回合；工具调用作为 `{ "type": "toolCall" }` 块存在于其 `content` 中。  |
| `toolResult`             | pi-ai         | 单个工具调用的结果——**不是** `tool_result`。携带 `toolCallId`/`toolName`。 |
| `bashExecution`          | coding-agent  | 独立的 `!`-bash 运行。                                                          |
| `pythonExecution`        | coding-agent  | 独立的 Python 运行。                                                            |
| `hookMessage`            | coding-agent  | 旧版钩子注入的消息，保留用于迁移；新代码使用 `custom`。     |
| `fileMention`            | coding-agent  | 内联的 `@file` 提及内容。                                                 |

分支摘要和压缩摘要角色在会话上下文重建期间由专用顶层条目合成。通过 `pi.sendMessage` 发送的扩展消息同样持久化为 `custom_message` 条目，并在重建时成为 `custom`：

| 持久化条目类型 | 重建后的角色  |
| -------------------- | ------------------- |
| `branch_summary`     | `branchSummary`     |
| `compaction`         | `compactionSummary` |
| `custom_message`     | `custom`            |

内部调用方可以直接追加一条 `custom` 消息，因此读取器必须根据 `entry.type` 进行判别，而不是从重建后的角色推断持久化形态。

`toolCall` 是 **`assistant` 消息的 `content` 数组中的内容块类型**，而不是消息角色。如果扩展根据 `message.role` 进行匹配，却匹配 snake_case 常量（`tool_result`、`tool_call`）或在比较前将角色转为小写，就会静默跳过 `toolResult`（以及所有其他 camelCase 角色）——不会抛出错误。请逐字匹配上面的 camelCase 值。基础角色是 `packages/ai/src/types.ts` 中的 `Message`；其余角色合并到 `CustomAgentMessages`（`packages/agent/src/compaction/messages.ts`、`packages/coding-agent/src/session/transcript/messages.ts`）。Coding-agent 重新导出这些自定义类型，并在 `packages/coding-agent/src/session/messages.ts` 中将其转换为提供方上下文。

### `model_usage`

记录对话记录之外的模型调用。字段为 `purpose`、可选的模型 `role`、`api`、`provider`、`model`、`usage`、`stopReason`，以及可选的 `errorMessage`。这些记录贡献用量统计，而不是模型消息或对话记录回合。`appendModelUsage()` 将记录附加到发起的会话/分支，并拒绝过期的会话所有权。

可选字段用于描述调用，而不复制静态提示，静态提示由 `purpose` 标识。

- `duration` / `ttft`：请求墙钟时间与首 token 时间，毫秒。
- `judgment`：原生判官查询（TypeSafe jev 及其他判定 API）。`state` 是规范状态的 `sha256`。判定答案缓存（`~/.omp/cache/judgment-cache.db`）将其压缩文本存储一次，置于 `judgment_state.hash` 下。每个 `judgment_answer` 将该状态与模型、渲染后的 `judgment_question`（指令与标准）及其完整答案关联。缓存对每个问题保留最新的 10,000 个答案，跨模型共享。一旦某个状态的所有答案过期，缓存会删除其文本和计费行；日志保留哈希和答案摘要。保留状态的计费行仍可能列出已剪除的答案 ID。`answers` 按问题 id 保留请求产生的每个答案的标题信息：noul 的“yes”概率，选择为 `[label, confidence]`，分值为 `[score, confidence]`，框为 `[top, bottom, left, right, confidence]`。`cached` 统计缓存代为回答的问题数（不计费，也不在 `answers` 中）。完全由缓存回答的判定不会写入条目；失败的请求其 `answers` 为空。
- `completion`：文本侧信道（标题生成、回顾、提交信息、记忆提取等）。`prompt` 是发送给模型的动态用户回合文本；当请求读取条目 `parentId` 处的对话时则不存在（`title-fork`、`recap`、`btw`）。`reply` 是解析前的原始回复，或当调用通过强制工具调用回答时作为 JSON 的工具参数。任一侧在超过 4,000 个字符时会被省略（而不是截断）（例如 diff、对话记录）。会话已存储其内容或结果的调用（`compaction:<method>`、`branch-summary`、`web-search`、`image-gen`、`image-describe`、`edit-repair`、`magic-edit`）仅记录用量和耗时，以免重复文件内容和编辑 diff。压缩用途命名发起请求的方法：`compaction:remote`（提供方原生压缩，包括 OpenAI `/responses/compact` 和 V2 流式），`compaction:soft`（本地摘要请求），`compaction:handoff`（交接文档）；advisor 压缩自身历史时记录 `compaction:advisor`。`step-summary` 条目（`display.stepSummaries`）仅保留标题说明作为 `reply`，秘密占位符保持模型写入的原样；一旦该步骤的消息保存完成，其 `parentId` 就是会话的最新条目，从而将该说明与那个步骤关联起来。

在设备上产生输出的模型调用以零用量记录，因此其计数和 `duration` 仍然可见。

```json
{
	"type": "model_usage",
	"id": "4e1e5bcf",
	"parentId": "40ec204f",
	"timestamp": "2026-11-18T10:16:19.964Z",
	"purpose": "find",
	"role": "typesafe",
	"api": "typesafe",
	"provider": "typesafe",
	"model": "jev-1.14.0",
	"usage": { "input": 824, "output": 87, "cacheRead": 0, "cacheWrite": 0, "totalTokens": 911, "cost": { "input": 0.0000346, "output": 0, "cacheRead": 0, "cacheWrite": 0, "total": 0.0000346 } },
	"stopReason": "stop",
	"duration": 212,
	"judgment": {
		"state": "9f2c1a7b3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8",
		"answers": { "p00": 0.46, "p01": 0.02, "kind": ["helper", 0.41] },
		"cached": 1
	}
}
```

```json
{
	"type": "model_usage",
	"purpose": "title",
	"duration": 640,
	"ttft": 410,
	"completion": {
		"prompt": "<user>\nfix the share bar\n</user>",
		"reply": "<title>Fix stats share bar</title>"
	}
}
```

### `model_change`

```json
{
	"type": "model_change",
	"id": "b1c2d3e4",
	"parentId": "a1b2c3d4",
	"timestamp": "2026-02-16T10:21:30.000Z",
	"model": "openai/gpt-4o",
	"role": "default"
}
```

`role` 是可选的；缺失时在上下文重建中视为 `default`。`resolvedModelIsFallback` 可选地标记重试回退转换。保留角色 `fallback` 是短暂的：模型恢复优先使用配置的默认值，而不是恢复该角色的临时模型。

重试回退的条目还携带 `fallback`：它离开的模型（`from`）、触发移动的原因（`trigger`：`request-error`；当 agent 循环自行停止回合且没有请求失败时为 `agent-loop`；`usage-preflight`；或 `missing-credential`），以及错误或条件（`reason`）：

```json
{
	"type": "model_change",
	"model": "openai/gpt-4o",
	"role": "fallback",
	"resolvedModelIsFallback": true,
	"fallback": {
		"from": "anthropic/claude-sonnet-4-5",
		"trigger": "agent-loop",
		"reason": "Soft tool requirement 'bash' was not satisfied after 3 forced turns; aborting to avoid an unbounded force loop."
	}
}
```

匿名化导出保留 `from`，应用与 `model` 相同的模型身份规则，保留 `trigger`，并像 `errorMessage` 一样隐去 `reason`，因为提供方错误可能回显请求内容。

### `service_tier_change`

```json
{
	"type": "service_tier_change",
	"id": "c1d2e3f4",
	"parentId": "b1c2d3e4",
	"timestamp": "2026-02-16T10:21:45.000Z",
	"serviceTier": { "openai": "priority", "google": "flex" }
}
```

`serviceTier` 是以 `openai`/`anthropic`/`google` 为键的按家族映射（每个值为 `auto`/`default`/`flex`/`scale`/`priority`/`ultrafast`），或者在没有激活层级时为 `null`。存储单个字符串（`"flex"`、`"openai-only"`、`"claude-only"` 等）的旧版条目在上下文重建期间会被强制转换为该映射；仅加载不会重写其负载。

### `thinking_level_change`

```json
{
	"type": "thinking_level_change",
	"id": "c1d2e3f4",
	"parentId": "b1c2d3e4",
	"timestamp": "2026-02-16T10:22:00.000Z",
	"thinkingLevel": "high"
}
```

`configured` 还可以保留用户选择的选择器（`"auto"` 或具体级别）。读取较旧条目的读取器回退到 `thinkingLevel`。两个字段都可以为 `null`；null 或缺失的解析级别重建为 `"off"`。

### `compaction`

```json
{
	"type": "compaction",
	"id": "d1e2f3a4",
	"parentId": "c1d2e3f4",
	"timestamp": "2026-02-16T10:23:00.000Z",
	"summary": "Conversation summary",
	"shortSummary": "Short recap",
	"firstKeptEntryId": "a1b2c3d4",
	"tokensBefore": 42000,
	"details": { "readFiles": ["src/a.ts"] },
	"preserveData": { "hookState": true },
	"fromExtension": false
}
```

可选的压缩元数据包括 `tokensAfter`、`method`、`providerReplayThroughEntryId` 和 `warning`。`preserveData` 可以携带原生 OpenAI/Anthropic 重放状态或 snapcompact 归档；它不只是扩展状态。`providerReplayThroughEntryId` 标记由原生替换历史所表示的最后一条条目，以便后续条目仍能正常重放。

### `branch_summary`

```json
{
	"type": "branch_summary",
	"id": "e1f2a3b4",
	"parentId": "a1b2c3d4",
	"timestamp": "2026-02-16T10:24:00.000Z",
	"fromId": "a1b2c3d4",
	"summary": "Summary of abandoned path",
	"details": { "note": "optional" },
	"fromExtension": true
}
```

如果从根分叉（`branchFromId === null`），`fromId` 是字面字符串 `"root"`。

### `reset_boundary`

由 `/clear` 追加的无负载标记。折叠后的实时对话记录和重建后的模型上下文从最新的适用边界之后开始；完整历史对话记录导出仍保留其之前的条目。

### `custom`

由核心子系统或扩展拥有的不透明、非 LLM 记录。`buildSessionContext` 不会直接将它们转换为模型消息，但特定于子系统的重放代码可以消费 `customType` 值来恢复运行时状态或诊断被中断的回合。

```json
{
	"type": "custom",
	"id": "f1a2b3c4",
	"parentId": "e1f2a3b4",
	"timestamp": "2026-02-16T10:25:00.000Z",
	"customType": "com.example.my-extension.state",
	"data": { "state": 1 }
}
```

当前核心拥有的值包括：

| `customType`             | `data` 结构                                                                                                                                                                                                                                            | 写入方与消费方                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tool_execution_start`   | `{ toolCallId: string, toolName: string, startedAt: string, args?: { command?: string, path?: string }, intent?: string }`                                                                                                                               | `AgentSession` 在工具实现开始前立即写入标记。退出诊断将其与 assistant 工具调用和工具结果结合，以重建仍处于待处理状态的调用。参数摘要为截断投影；读取时也接受较旧的完整参数对象。                                                                                                                                                                                                                                                                                                              |
| `session_exit`           | `{ reason: string, kind: "normal" \| "signal" \| "fatal" \| "process_exit", recordedAt: string, pendingToolCalls?: Array<{ toolCallId?: string, toolName: string, args?: unknown, intent?: string, assistantTimestamp?: number, startedAt?: string }> }` | 正常处置和事后拆卸会在会话已有 assistant 历史或存在待处理工具调用时记录退出。写入方立即调用 `flushSync()`，以便后续进程检查最后一个持久回合；flush 失败会被记录。恢复诊断消费最新的有效记录。                                                                                                                                                                                                                                                                                             |
| `tool_approval_requested` | `{ toolCallId: string, parentToolCallId?: string, toolName: string, approvalMode: string, reason?: string, requestedAt: string }`                                                                                                                               | 扩展工具包装器在审批提示打开前将其写入磁盘，无论是否有扩展监听匹配事件；如果还没有 assistant 消息，则创建会话文件。直到随后出现针对其 `toolCallId` 的 `tool_approval_resolved` 或工具结果，或者（当由 eval 单元格或内核定义的工具派发时）出现针对其 `parentToolCallId` 的工具结果之前，该调用仍处于等待状态（分叉和恢复修复会用工具结果关闭被中断的 assistant 调用，但绝不会关闭 eval 发起的嵌套调用），因此读取该文件的另一个进程可以区分会话是在等待用户还是仍在工作。 |
| `tool_approval_resolved` | `{ toolCallId: string, toolName: string, approved: boolean, reason?: string, resolvedAt: string }`                                                                                                                                                    | 结束该等待：已批准、已拒绝（`reason: "denied by user"`）、已中止，或因没有可用的交互式 UI 而被拒绝。 |
| `user_todo_edit`         | `{ phases: TodoPhase[] }`                                                                                                                                                                                                                                | SDK/UI 待办编辑会持久化完整的阶段快照。待办恢复会向后扫描最新快照（或成功的 `todo` 工具结果）并恢复其阶段。                                                                                                                                                                                                                                                                                        |
| `scheduled_prompts`      | 最新优先快照 `{ nextId, prompts: { id, text, dueAt, createdAt }[] }`，表示 `/schedule` 将发送的提示（epoch 毫秒）；文件中任意位置的最新条目胜出。                                                                                |
| `vibe-session-lifecycle` | 版本 1 事件，包含 `{ version: 1, id, ownerId, parentSessionId, action, ... }`；`spawn` 添加 `cli`、`agent`、`childSessionFile` 和 `createdAt`；回合事件添加 `turn`；墓碑事件添加 `reason`。                                               | Vibe 运行时持久化并重放子会话 spawn、turn-started/settled、tombstone 和 tombstone-revoked 转换，以恢复其拥有的子会话和进行中状态。无效或超出范围的事件会被忽略。                                                                                                                                                                                                                                                     |
| `autoresearch-control`   | `{ mode: "on" \| "off" \| "clear", goal?: string }`                                                                                                                                                                                                      | 内置 autoresearch 命令写入模式/目标变化，实验限制关闭时写入 `mode: "off"`。`reconstructControlState()` 在恢复时重放有效记录，以恢复 autoresearch 是否活动及其目标；`clear` 移除目标。参见 [Autoresearch](/notes/omp/autoresearch/)。                                                                                                                                                                   |
| `committed-head`         | `{ modelKey: string, systemPrompt: string[], wire?: { modelKey, tools, standby, dialect?, intentTracing, pruned }, parameterHashes?: Record<string, string> }`                                                                                                 | 当头部折叠（请求头——基础系统提示和发送到线缆上的工具规格——发生变化）后的首次主模型调用发出时，`AgentSession` 追加该条目；在发送前停止的调用不会写入任何内容。`parameterHashes` 记录每个已声明工具的 schema 哈希，因此恢复的头部仍能宣告在相同名称下发生变化的 schema。恢复、分支移动、会话切换以及切换回缓存仍然温热的模型时，会采用分支中针对该模型的最新条目，因此恢复的对话记录会以最初缓存时的头部发送，直到允许折叠（冷缓存、压缩或其他强制事件）。 |

`committed-head` 条目是重放状态，只要会话文件存在就保留在磁盘上：每个条目持有该头部发送的完整系统提示副本，包括 workspace 规则、上下文文件和注入的记忆，每次头部变化一份。独立 HTML 导出和分享保留这些条目（以便树的父链接保持完整），但丢弃它们的 `data`，子会话中也一样。

恢复时，如果非终止对话尾部之后存在有效的最新 `session_exit`，`AgentSession`/SDK 初始化会追加一条合成的 assistant 消息，其 `stopReason: "aborted"`，并重建显示/agent 上下文。正常退出仅在其记录了待处理工具调用时触发该转换；异常退出类型可以在没有该列表的情况下触发。这可以防止恢复后的对话记录将中断的回合呈现为仍在运行。

表中的字符串保留给其核心消费方。扩展不得使用它们。扩展记录请使用带命名空间的标识符，例如反向域名或包限定名称；冲突可能导致核心重放逻辑将扩展数据解释为生命周期状态。未知的命名空间值对核心会话上下文重建保持不透明。

### `custom_message`

由扩展提供的消息，除非 `excludeFromContext` 为 `true`，否则参与 LLM 上下文（此时它只被绘制并保存，类似 `!!` bash 行）。`content` 可以是字符串或文本/图片内容块，`attribution` 记录它是用户还是 agent 发起的。

```json
{
	"type": "custom_message",
	"id": "a2b3c4d5",
	"parentId": "f1a2b3c4",
	"timestamp": "2026-02-16T10:26:00.000Z",
	"customType": "my-extension",
	"content": "Injected context",
	"display": true,
	"details": { "debug": false },
	"attribution": "agent"
}
```

### `label`

```json
{
	"type": "label",
	"id": "b2c3d4e5",
	"parentId": "a2b3c4d5",
	"timestamp": "2026-02-16T10:27:00.000Z",
	"targetId": "a1b2c3d4",
	"label": "checkpoint"
}
```

`label: undefined` 清除 `targetId` 的标签。

### `title_change`

会话重命名的仅追加审计条目。它记录 `title`、`source`（`auto` 或 `user`），以及可选的 `previousTitle` 和 `trigger`。当前标题也会更新到固定宽度的标题槽中，因此列表不需要重写整个文件。

`/rename <title>` 设置显式标题。不带标题的 `/rename` 使用标题生成候选（`tiny`、`commit`、`smol`，然后符合条件的当前模型回退）从最近对话生成一个标题，如果当前标题有卡片（`<icon> <CODE>: `）则保留它。仍然没有卡片的标题（无论手写还是生成）会从相同候选中获得一个卡片（`src/prompts/system/title-card.md`），除非 `title.icons` 为 `boring`；卡片失败时标题保持纯文本，而中断只会从手写标题中丢弃卡片。两者都是用户请求的重命名（`source: "user"`），因此后续自动标题生成不能替换它们。空对话或生成失败会使当前标题保持不变。生成运行期间发生会话切换或更新的重命名会丢弃过期结果。本地 tiny 模型失败绝不会回退到在线提供方。

### `ttsr_injection`

```json
{
	"type": "ttsr_injection",
	"id": "c2d3e4f5",
	"parentId": "b2c3d4e5",
	"timestamp": "2026-02-16T10:28:00.000Z",
	"injectedRules": ["ruleA", "ruleB"]
}
```

### `credential_pin`

记录提供方以及一个假名化的 SHA-256 账户/作用域哈希，用于将恢复的 OAuth 流量重新绑定到服务账户，并保留按账户隔离的提示缓存复用。它不存储原始账户身份；导出的哈希仍可关联，并非匿名。

### `session_init`

```json
{
	"type": "session_init",
	"id": "d2e3f4a5",
	"parentId": "c2d3e4f5",
	"timestamp": "2026-02-16T10:29:00.000Z",
	"systemPrompt": ["...", "..."],
	"task": "...",
	"tools": ["read", "edit"],
	"outputSchema": { "type": "object" },
	"outputSchemaMode": "strict",
	"restrictToolNames": true,
	"spawns": "*",
	"readSummarize": false
}
```

最新的 `session_init` 也是冷子代理复活契约。可选字段包括 `agent`、`modelRole`、`resolvedModel`、`perCallModel`（布尔值）、`perCallModelIdentity`、`perCallThinkingLevel`、`retryFallback`、`readOnly`、`advisor` 和 `compactionThreshold`（`thresholdPercent`/`thresholdTokens`）。当 `perCallModel: true` 时，冷复活要求同时提供 `perCallModelIdentity`（精确的 `provider/model-id[@upstream]`，不带努力程度后缀）和 `perCallThinkingLevel`（配置的努力选择器，包括 `auto`，未设置时为 `null`）。缺少任一字段的旧版按调用记录会拒绝复活，而不是根据历史显示的 `resolvedModel` 猜测。这些字段在匿名化导出中按与其他会话元数据相同的开关、模型身份和努力程度规则保留。
`isolated: true` 标记一个无法冷复活的隔离工作树子会话。
当子代理的 agent 定义声明 `skills` 允许列表时，会出现 `skills`：它列出该子代理获得的每个技能，`hiddenSkills` 列出被排除在其 `<skills>` 列表之外的技能。冷复活按名称精确恢复这些技能，而不是重新发现每个技能。匿名化导出将两者替换为占位符。
`mountedTools` 列出 `tools` 中以工具命令而非顶级工具形式呈现的条目；冷复活会再次挂载它们，因此复活的会话发送相同的工具列表和工具清单。没有该字段的文件会将 `tools` 中的每个名称恢复为顶级工具。匿名化导出像处理 `tools` 一样处理它。
`systemPrompt` 保存构建模型调用时使用的基础提示块（绝不是每回合的 `before_agent_start` 覆盖），复活时原样重放它们。当模型调用运行在不同基础提示或工作池产出项（`workPoolYieldItems`，复活时恢复）上时，会话会追加一个更新的 `session_init`。较旧的文件存储一个合并字符串，复活时成为单个块。
`extractSessionInit()` 和只读的 `peekSessionInit()` 暴露此契约。

### `mode_change`

```json
{
	"type": "mode_change",
	"id": "e2f3a4b5",
	"parentId": "d2e3f4a5",
	"timestamp": "2026-02-16T10:30:00.000Z",
	"mode": "plan",
	"data": { "planFilePath": "local://PLAN.md" }
}
```

## 版本与迁移

当前会话版本：`3`。

### v1 -> v2

当头部 `version` 缺失或 `< 2` 时应用：

- 为每个非头部条目添加 `id` 和 `parentId`。
- 使用文件顺序重建线性父链。
- 当存在压缩字段 `firstKeptEntryIndex` 时将其迁移为 `firstKeptEntryId`。
- 设置头部 `version = 2`。

### v2 -> v3

当头部 `version < 3` 时应用：

- 对于 `message` 条目：将旧版 `message.role === "hookMessage"` 重写为 `"custom"`。
- 设置头部 `version = 3`。

### 迁移触发与持久化

- 迁移在会话加载（`setSessionFile`）期间运行。
- 如果运行了任何迁移，内存表示会被标记为需要完整重写，而不是立即重写。
- 下一次持久化操作会在继续增量追加之前执行完整重写。

## 加载与兼容行为

`loadEntriesFromFile(path)` 行为：

- 文件缺失（`ENOENT`）-> 返回 `[]`，除非 `throwIfMissing: true` 要求报错。
- 当前至少 8 MiB 的文件使用流式 JSONL 加载器；更小的或非文件存储使用全文本读取。
- 宽松 JSONL 解析器会跳过畸形记录并计数。
- 可选的固定宽度标题槽会被移除并折叠进头部。
- 如果第一条逻辑条目不是有效会话头（`type !== "session"` 或缺少字符串 `id`）-> 返回 `[]`。

`SessionManager.setSessionFile()` 行为：

- 缺失或确实为空的文件会在该精确路径初始化一个新会话，并立即实体化其头部。`SessionManager.open(..., { throwIfMissing: true })` 则拒绝缺失/空输入。
- 非空数据若没有有效的前导会话头会被拒绝，且不修改文件。因此，仅返回数组的 `loadEntriesFromFile()` 结果为 `[]` 无法区分空输入和损坏输入；管理器使用 `loadSessionFile()` 的诊断信息。
- 有效文件会被加载、必要时迁移、解析 blob 引用，然后建立索引。迁移、被跳过的畸形记录以及加载到的 OpenAI 重放清理会标记下一次持久化操作为完整重写。
- 仅当记录的 cwd 可进入时才会采用它。否则运行时 cwd 保持在启动/当前目录，而对话记录留在其原始位置；workspace 根编辑在重新定位之前仅在运行时生效。

## 树与叶语义

底层模型是仅追加树 + 可变叶指针：

- 普通追加方法创建一条新条目，其 `parentId` 为当前 `leafId`，然后推进叶指针。
- `appendMessageToBranch()` 向显式父条目追加，而不移动活动叶。`appendModelUsage()` 同样在发起父条目不再活动时保留后继分支的叶。
- `branch(entryId)` 仅移动 `leafId`；现有条目保持不变。
- `resetLeaf()` 设置 `leafId = null`；下一次追加创建新的根条目（`parentId: null`）。
- `branchWithSummary()` 将叶设置为分支目标并追加一条 `branch_summary` 条目。

`getEntries()` 按插入顺序返回所有非头部条目。没有单独持久化的叶字段：加载时会从最后一个物理条目重建叶。因此，仅指针的 `branch()`/`resetLeaf()` 更改需要后续追加才能在重新加载后保留。`discardEntryDurably()` 追加一个元数据分支标记并重写日志，使被丢弃的路径持久化。

`createBranchedSession(leafId, { trigger?, origin?, copyArtifacts? })` 创建一个新身份，仅包含选定的根到叶路径。它丢弃旧标签记录，并为保留的条目重新创建已解析的标签。与完整分叉一样，它继承源的提供方提示缓存键（源自身的键，否则其会话 id）；不会携带 Task 同级候选。使用 `copyArtifacts`（由 `AgentSession.fork(entryId)` 使用）时，artifacts 目录会在后台复制，新的 artifact 管理器在分配 id 或解析溢写（`local://N.log`）之前等待复制完成，就像移动到同级文件一样。`trigger` 成为分支的 `forkTrigger`（省略时为空）；自动触发器还会记录 `forkedAt` 和 `branchOf`，若给定则来自 `origin`：`await resolveBranchOrigin(leafId)` 通过任何存储遍历祖先的头部。若没有它，分支从当前会话或复制 `leafId` 的来源会话分出，不读取任何文件。除非另行指定，`forkFrom(..., { trigger? })` 记录 `fork`。

## 上下文重建（`buildSessionContext`）

`buildSessionContext(entries, leafId?, byId?, options?)` 解析发送给模型的内容。`options.transcript: true` 则构建显示用对话记录。完整对话记录模式保留内联的压缩；`collapseCompactedHistory` 仅渲染当前压缩后的尾部，`keepDanglingToolCalls` 在回合中 UI 重建期间保留仍在运行的工具调用。

算法：

1. 确定叶：
   - `leafId === null` -> 返回空上下文。
   - 显式 `leafId` -> 如果找到该条目则使用它。
   - 否则回退到最后一条条目。
2. 沿 `parentId` 走到根，遇到重复 id 时停止以限制损坏循环，然后反转为根->叶。
3. 沿路径推导运行时状态：
   - 从最新的 `thinking_level_change` 获取已解析和已配置的思考选择器
   - 从最新的 `service_tier_change` 获取服务层级
   - 从 `model_change` 条目（`role ?? "default"`）获取模型映射；assistant 消息推断仅为旧版回退，直到看到显式默认值
   - 去重后的 `injectedTtsrRules`
   - 从最新的 `mode_change` 获取 mode/modeData（默认模式 `"none"`）
4. 选择发射边界：
   - 较晚的 `reset_boundary` 会将该边界之前的所有内容从模型上下文和折叠后的实时对话记录中隐藏
   - 否则，最新压缩会发出其摘要加上保留/压缩后的消息（提供方原生替换历史可以提供保留的模型上下文）
   - 完整对话记录导出保留重置前的历史，并按时间顺序渲染压缩
5. 将 `message`、`custom_message` 和 `branch_summary` 条目转换为消息。其他条目类型仅影响重放状态或元数据。
6. 从重放中移除悬空的工具调用（除非为回合中对话记录显式保留），在重写回合上中和受保护的推理元数据；从模型上下文中丢弃不安全的已中止/错误 assistant 回合及其配对的工具结果。

## 持久化保证与失败模型

### 持久化与内存

- `SessionManager.create/open/continueRecent/forkFrom` -> 持久模式（`persist = true`）。
- `SessionManager.inMemory` -> 非持久模式（`persist = false`），使用 `MemorySessionStorage`。

### 写入流水线

一旦越过惰性文件创建门，普通完成的追加会同步更新内存和本地文件存储。没有 `fsync`，因此成功的本地写入可防止软件崩溃，但不能防止断电。索引式 Redis/SQL 后端会立即更新其本地视图，但通过有序异步队列远程发布；需要 `flush()`/后端排空来确认这些写入。标题更改和原子批次有各自等待完成的持久化路径。流式部分文本在完成消息追加之前不会持久化。

- 新的普通会话在包含 assistant 消息或调用方调用 `ensureOnDisk()` 之前保持仅在内存中。
- 在该门之前，条目留在内存中；越过它时写入完整标题槽、头部和已累积条目。
- 显式 `newSession()`（包括 `/new`）在返回前调用 `ensureOnDisk()`，跨终端保留一个空会话边界。`/delete` 后继（`drop`）是例外：它保持惰性，因为新的终端面包屑已经将此终端固定到它，而删除失败会让前驱成为合法的恢复目标；零回合退出不得留下空文件。
- 之后，条目增量追加。
- 保存编辑器草稿会强制生成可发现的头部，并存储带标记的 `draft.txt`；如果草稿消失且仅剩启动元数据，关闭时会移除该仅草稿会话。显式 `ensureOnDisk()` 的会话保持可恢复。
- 并发完成的追加会以权威性的全正文重写取代正在进行的原子重写，因此过期的发布无法覆盖它们。
- 排队的索引式完整重写在被确认之前保持非当前状态。当被后继取代后，带围栏的重写落地时，管理器会验证该持久正文并记录其字节大小，然后再重试更新的对话记录。

### 持久性操作

- `flush()` 排空异步磁盘/存储队列和打开的写入器（无 `fsync`）；`flushSync()` 同步排空受支持的工作或重写非当前文件。它无法确认排队的远程发布；这些后端仍需要等待 `flush()`/排空。
- 原子完整重写使用存储的 `writeTextAtomic`，带有提交守卫和预期字节大小前置条件；文件存储先暂存然后重命名覆盖目标，包括 EPERM 安全的移开回退。
- 使用守护进程时，本地写入器按会话 ID 协调日志所有权，按路径协调发布。打开日志进行检查不会声明所有权。关闭写入器会释放其声明；连接丢失会释放其守护进程租约。字节大小变化仍会抛出 `SessionWriteConflictError`。
- 如果较旧的守护进程缺少会话租约协议，写入器或 `omp mv` 会请求向其构建交接并使用后继的租约。如果守护进程拒绝或没有兼容的守护进程可用，OMP 在没有锁文件的情况下继续。该模式下，跨进程的并发追加、重写、移动和 GC 不受保护。
- 进程绝不会写入另一个活动进程持有其租约的会话：其首次写入会将会话移动到同一目录下的新同级文件 `<timestamp>_<new-session-id>.jsonl`，在那里发布一次整个内存中的对话记录，然后继续增量追加。所有者的文件保持不变。与 `fork` 类似，同级文件会获得一个新会话 id，`parentSession` 指向旧会话，并保留提供方提示缓存键，因此按 id 恢复、标题索引和选择器永远不会看到同一 id 对应两个文件。artifacts 目录在后台复制，不覆盖被移动会话已经写入的文件；其 artifact 管理器在分配 id 或解析溢写之前等待复制完成，`flush()`/`close()` 也会等待它。绕过 artifact 管理器的 `local://` 和 `agent://` 读取在复制完成前可能错过移动前的文件。
- `moveTo()` 在任何东西移动或任何目录创建之前，拒绝移动另一个活动进程正在写入的会话，或替换目标文件其会话（按头部 id）由另一个活动进程写入的文件。
- `isSessionLeaseHeld(sessionId)`、`omp session lease --json -- <id>...`（`{"held": [...], "unknown": [...]}`）和 RPC `get_session_lease` 可观察所有权而不取得声明。跨进程所有权测试针对私有守护进程运行。
- 在文件和内存后端上，完整重写期间持久字节上的 `SessionWriteConflictError` 意味着没有租约的写入器（较旧的 omp、外部工具）更改了文件。管理器会将其读回，将它缺少的条目保留为侧分支（活动叶保持不变），并对其读取到的大小重试，每次重写最多三次。如果该写入器在每次重试中都更改文件，会话会将文件留给它并移动到同级文件（`reason: "contested"`），而不是在之后的每次写入时重新序列化对话记录。已删除的文件会被重新创建；不再读作此会话的文件会保持不动，会话移动到同级文件。索引式后端继续报告冲突，因为在那里可能是管理器与自己未确认的发布竞争。
- `appendEntriesAtomically()` 将同步回调的追加分组为一次原子发布。失败会回滚暂存条目并修复保留的并发工作。
- 重写用于重命名、条目重写、迁移/清理、移动/分叉和恢复。会话标题更改通常更新固定宽度标题槽并追加一条 `title_change` 审计条目，而不是重写正文。

### 错误行为

- 普通追加失败会被锁存并记录一次（带会话文件上下文），而不是抛入回合循环。后续追加可能会重试完整的内存日志；`flush()`/`flushSync()` 和 close 会暴露未解决的失败。
- `onPersistenceNotice` 将会话移动到同级文件报告为 `SessionPersistenceNotice`（`reason`、`from`、`to`）；它不锁存任何内容，也永远不会到达 `onPersistenceError`。到目前为止引发的每个通知都会像锁存的失败一样重放给每个新订阅者。交互模式将其显示为警告，打印模式输出到 stderr，RPC 显示为 `warning` 通知帧，每个都带有主目录相对路径。
- 原子批次和恢复路径会尝试权威修复。如果发布可能已经发生且修复无法被证明持久，`SessionPersistenceIndeterminateError` 会以原始错误和恢复错误故障关闭。
- 写入器关闭会传播第一个有意义的错误。最终处置会封存管理器，使后续追加/重写变为无操作，然后释放保留的条目，以便已处置的管理器无法覆盖已复活的对话记录。

## 数据大小控制与 Blob 外置

在持久化条目之前：

- 超过 500,000 个字符的字符串会以 `"[Session persistence truncated large content]"` 截断，但已签名/加密的提供方块、签名字段、经验证的 Anthropic 原生 web/tool-search 历史块、Anthropic 服务器压缩重放载体、`preserveData.openaiRemoteCompaction` 中的 OpenAI 远程压缩项（类型为 `compaction` 或 `compaction_summary` 且 `encrypted_content` 非空的 `compactionItem` 和 `replacementHistory` 项），以及 Cursor 服务器记录（`cursorHistory` 负载）除外，它们必须保持字节精确以供重放。普通压缩摘要仍受上限限制。
- 移除短暂的 `jsonlEvents`。
- 如果对象同时具有字符串 `content` 和数值 `lineCount`，截断后会重新计算行数。
- `image_url` 字段中的图片 data URL 始终在 blob 存储中进行内容寻址，并替换为 `blob:sha256:<hash>`，无论长度如何。至少 1,024 个字符的 Base64 负载会在图片 `content` 块、`images[]`、snapcompact `frames[]` 和图像生成结果中外置。
- 当权威推理项已存在于 `providerPayload` 中时，省略冗余的 OpenAI Responses `thinkingSignature` 副本。
- 当渲染后的结构化输出已经位于其截断 artifact 中时，溢写的 MCP 工具结果会省略重复的 `details.structuredContent`。

这些投影不会更改实时条目。加载时，普通持久化图片引用会解析回内联负载。Snapcompact 帧保持惰性，直到上下文重建选择它们。帧被旧持久化代码截断的归档会回退到其保留文本或未损坏帧。

## 存储抽象

`SessionStorage` 拥有 `SessionManager` 使用的类文件系统操作：同步的目录/存在性/写入/stat/列出操作；异步读取、切片读取、写入、受保护原子写入、重命名、取消链接、感知 artifact 的删除、标题更新、写入器创建和后端排空。可选能力包括同步读取、已确认的远程写入、assistant 回合扫描、文件锁定、会话所有权声明，以及带条件的 artifact 感知删除。

实现与适配器：

- `FileSessionStorage`：真实本地文件
- `MemorySessionStorage`：基于 map/chunk 的内存存储，用于非持久会话和测试
- `IndexedSessionStorage`：共享本地索引加上有序远程发布，供 Redis/SQL 后端存储使用

`SessionStorageWriter` 暴露 `append`、可选的 `appendSync`、`flush`、可选的 `flushSync`、`isOpen`、`close` 和 `getError`。

### 手动存储维护

`omp gc` 默认预览维护；需要 `--apply` 才会清除未引用的 blob、归档符合条件的冷会话、检查点数据库 WAL 或修剪过期状态。存储维护与模型上下文压缩相互独立。

会话阶段还会在超过 5 分钟写入宽限期后移除对话记录重写临时文件（`.<name>.jsonl.<snowflake>.tmp`，以及已注册 `--session` 文件旁的相同模式）。活动重写会在毫秒内将其临时文件重命名到位，因此较旧的临时文件是被终止或崩溃的写入器遗留的。

过期状态阶段需显式启用：仅在带 `--stale` 或启用 `gc.stale`（默认关闭）时运行，因此未加限定的 `omp gc --apply` 绝不会删除报告或副本。它会移除会话文件已不存在且超过一天的 `custom-session-files` 标记和终端面包屑（惰性会话的标记指向仅在首次回合才写入的对话记录）。记录为新的 `/new` 边界的面包屑始终保留：`--continue` 在其对话记录存在之前就会遵循它，并且它会在会话实体化时重写，或被终端的下一会话替换。对于默认 agent 目录——或名为 `agent` 的自定义 agent 目录（其父目录被视为配置根）——它还会使同时超出最新 `gc.staleRetainNewest`（默认 20）个且早于 `gc.staleRetainDays`（默认 30）天的调试报告包（`reports/*.tar.gz`）和 collab 访客副本（`collab/*.jsonl` 及其 artifact 目录和 custom-session 标记）过期。被终端面包屑指向、或正被运行中访客打开的副本会保留。过期状态会在 blob 扫描之前修剪，因此仅被过期副本引用的 blob 会在同一轮中被清除。

压缩阶段同样需显式启用：`--compress` 或 `gc.compress`（默认关闭）。当对话记录空闲超过 `gc.compressAfterDays`（默认 7，`--compress-after-days`）后，它使用文件系统的透明压缩来存储会话的每个文件（对话记录及其 artifact 树）；较新写入的文件会被跳过。仅对仍有文件待压缩的会话获取会话所有权租约：如果运行中的进程持有其对话记录或嵌套在其 artifact 树中的任何对话记录（子代理会话，无论文件名如何，均通过其会话头识别）的租约，则该会话被跳过，并且在其文件被重写期间会持有这些租约。与归档不同，最后一个回合被中断的会话也符合条件，因为它仍可恢复。路径、字节和 mtime 保持不变，且不会删除任何历史或统计行，因此压缩后的会话仍可列出、恢复和搜索。具有单个链接且跨多个文件系统块的正则文件符合条件；已压缩格式（`.gz`、`.zst`、图片）会被跳过。保存 sessions 根的卷决定方法：

- **APFS（macOS）：** 通过将目录的设备与挂载表中的 `apfs` 条目匹配来检测。`ditto --hfsCompression` 将压缩副本（保留原始 mtime 至纳秒精度）写入原始文件旁一个新的 `.omp-gc-compress-XXXXXX` 暂存目录，其中包含所有者标记。只有当副本的大小和 SHA-256 匹配且占用更少空间时，才会替换原始文件；就在重命名之前，原始文件的 inode、大小和 mtime 必须仍与选择时的值一致，并且仍必须具有单个链接；对话记录的检查和重命名在串行化追加的会话发布锁下运行。被终止运行遗留的暂存目录会由下一次 `--compress --apply` 运行移除，范围为 sessions 根和归档根；具有该名称但没有所有者标记的目录仅在为空时才移除。统计同步和仪表板监视器会跳过 `.omp-gc-compress-*` 目录，因此它们绝不会摄取暂存副本。被替换的文件具有新 inode，因此下一次统计同步会从开头重新读取每个压缩对话记录一次；它会替换会话的行，而不是复制它们。对压缩文件的追加会再次以未压缩方式存储它，后续运行会处理它。
- **NTFS（Windows）：** 使用 `GetVolumeInformationW` 检测，它必须报告支持按文件压缩的 NTFS。`compact /c` 会就地设置每个文件的 LZNT1 压缩，保留其 inode 和时间戳；后续追加也以压缩方式存储。不使用 WOF（`compact /exe`），因为写入会膨胀整个文件。

其他文件系统报告该阶段不受支持。

剥离阶段也需显式启用：`--strip` 或 `gc.strip`（默认关闭）。提供方返回只有它们才能读回的状态，omp 将其持久化以便恢复的回合原生重放：已签名和加密的推理、为提示缓存保留的逐字线缆响应、请求控制、上传文件引用。一旦对话记录空闲超过 `gc.stripAfterDays`（默认 30，`--strip-after-days`），即超过所有提供方的缓存和响应保留期后，该阶段会在没有这些状态的情况下重写它：增量 OpenAI Responses 历史、Cursor 和 Gemini 原生历史、`requestControls`、`inputTransformations`、不透明的 `thinkingSignature`、`itemId`、`redactedThinking` 块、工具调用的 `thoughtSignature` 和遗留流式状态，以及图片 `providerFile` 引用。之后每个回合读起来就像由另一个模型记录的，而每个提供方都已经能重放这种情况（推理作为纯文本，或完全不包含）。最新的重放回合保留所有内容：其由工具结果连接的 assistant 响应序列，提供方会将其作为一个 assistant 消息重放并作为一个单元验证，因为恢复的工具循环必须原样重放其中每个响应的推理。没有其他副本的状态也会保留：推理来源标记（`reasoning_content`，包括 chat-completions 的 `reasoning_details` 信封所携带的、信封被归约为的那个标记）、文本签名（OpenAI 消息阶段）、Anthropic 消息控制和原生压缩块、OpenAI 快照历史，以及压缩条目（OpenAI 远程压缩的存储摘要只是其加密历史的占位符）。它覆盖每个会话的对话记录以及其 artifact 树中的子代理对话记录，遵循与压缩相同的所有权租约规则，还覆盖已归档的 `.jsonl.gz` 会话，并会重新压缩它们。没有重放数据的行保持其字节，包括标题槽，且对话记录保持其 mtime，因此会话排序不变；统计数据库会重新解析重写后的对话记录一次。该阶段在归档和压缩之前运行，因此两者都存储剥离后的对话记录。

要在不运行命令的情况下压缩，请启用 `gc.autoCompress`（默认关闭）。一旦交互会话绘制出第一帧，当下一次后台运行已至少是一天前且 sessions 目录支持压缩时，omp 会以低 CPU 优先级启动一个分离的 `omp gc --compress --apply`。支持性通过在 sessions 目录中压缩一个一次性探测文件来检查，因此压缩器以未压缩方式存储文件的卷（macOS 27 的 `ditto --hfsCompression`，#16244）不会被每天复制和哈希；检查失败时，`gc-auto-compress.log` 会记录原因，下一次检查在一天后。启动会以日志为键的 OS 锁声明该运行，并在持有锁时重新检查间隔，因此同时启动只会启动一个子进程。子进程会存活到启动会话之后，将其摘要写入 agent 目录中的 `gc-auto-compress.log`，该文件的 mtime 标记上次运行时间；生成失败会移除日志，以便下次启动重试。子进程像任何其他 gc 运行一样取得 `gc.lock`，因此发现 gc 已在运行的运行会将该错误写入日志并退出，并在一天后重试。能压缩但不缩小的文件仍保持候选，后续运行会再次复制。Print、RPC 和 ACP 启动绝不会启动它。

在 blob 引用扫描、归档历史/统计协调、gzip 创建和回滚期间，日志负载 I/O 采用流式处理。活动 `.jsonl`、可恢复的 `.jsonl.*.bak` 和已归档的 `.jsonl.gz` 记录都参与引用发现，包括畸形 JSON 文本中的引用。压缩扫描在结果能够授权删除之前会排空并验证完整流。归档在解压时保留原始 JSONL 字节（减去剥离阶段移除的任何重放数据），artifact 树保持现有布局。

流式处理避免了将整个日志实体化；它并不会使 GC 成为恒定内存。单条长记录、引用集合以及历史/统计身份集合仍会消耗内存。在归档发布期间，原始文件和临时压缩输出也会同时存在。

## 会话发现工具

发现辅助函数位于 `session-listing.ts`；`SessionManager` 暴露项目作用域包装器：

- `getRecentSessions(sessionDir, limit?)` -> 轻量欢迎元数据，默认限制 4
- `findMostRecentSession(sessionDir)` -> 按 mtime 最新
- `findMostRecentNonEmptySession(sessionDir)` -> 最新的可恢复内容，供 `continueRecent` 使用
- `listSessions(sessionDir, storage)` / `SessionManager.list(...)` -> 项目范围，带生命周期状态
- `listSessionsReadOnly(...)` -> 相同元数据，不包含备份恢复
- `listAllSessions(storage)` / `SessionManager.listAll()` -> 受管理 sessions 根下的项目桶，而非任意自定义目录
- `SessionManager.listForPicker(...)` / `listAllForPicker()` -> 固定项优先的列表，移除无标题、无提示的零回合存根；固定存根仍可选择
- `resolveResumableSession(...)` -> 本地查找，然后可选全局回退

`getRecentSessions()` 对文件 stat 进行排序，并首先在 `history.db` 的 `session_titles` 索引中查找标题；未索引文件回退到内容扫描并回填其标题。`findMostRecentSession()` 读取 4 KiB 前缀。启用状态的完整/非空扫描读取该前缀加上一个有界的 32 KiB 尾部。扫描以 stat 为键并缓存；大型完整列表使用有界并行工作线程。常规逐目录扫描还会在主要 JSONL 缺失时恢复最新的孤儿 EPERM 备份。

`SessionManager.list()`/`listAll()` 将固定会话排序在前；原始列表辅助函数按最新优先排序。空过滤是选择器/继续特定的，不应用于 id 查找或维护。恢复匹配不区分大小写，并接受会话 id 前缀、完整文件名前缀，或时间戳之后的 id 后缀。显式 `sessionDir` 会禁用全局回退，除非请求 `allowGlobalFallback: true`。

## 相关但不同：提示历史存储

`HistoryStorage`（`history-storage.ts`）是一个独立的 SQLite 子系统，用于提示回忆/搜索，而不是会话重放。

- 数据库：`~/.omp/agent/history.db`
- 表：`history(id, prompt, created_at, cwd, session_id, use_count)`，其中 `prompt` 唯一
- FTS5 索引：`history_fts`；新提示由插入触发器索引
- 规范化行尾以及前后/尾部空白，然后在数据库中对提示去重
- 重新提交会更新最新时间戳/cwd/会话来源并递增 `use_count`
- `add()` 在返回其已解析的 promise 之前同步写入；失败会被记录而不是抛出
- 同一个数据库还包含独立的 `session_titles` 表和仅追加的 `session_recaps` 表。无论会话由哪种会话存储保存（`FileSessionStorage`、`SqlSessionStorage` 或 `RedisSessionStorage`），会话都会将其空闲回顾记录到 `session_recaps`；只有内存中的会话不记录任何回顾。`createAgentSession` 将会话根植于进程 agent 目录之外的 `agentDir` 时，会在该目录的 history.db 中记录它们（`SessionManager.getRecapJournalPath()`）；其归档的 `recaps()` 视图和恢复的回顾行从那里读取，删除会话时也会在那里清除它们。归档的会话视图列出进程 agent 目录下的会话，因此它们读取该目录的日志。`session_titles` 仅索引文件支持的会话。空闲回顾不会进入会话 JSONL 或模型上下文。

使用会话文件进行对话图/状态重放；使用 `HistoryStorage` 实现提示历史 UX。
