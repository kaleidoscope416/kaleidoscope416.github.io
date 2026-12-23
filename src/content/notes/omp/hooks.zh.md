---
title: "钩子"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/hooks'
published: true
---

本文档描述 `packages/coding-agent/src/extensibility/hooks/*` 中的**当前钩子子系统代码**。

## 运行时中的当前状态

默认 CLI 运行时初始化的是**扩展运行器**路径。在当前的启动流程中：

- `--hook` 被视为 `--extension` 的别名（CLI 路径被合并到 `additionalExtensionPaths`）
- 通过 `hookCapability` 发现的 JS/TS hook factory（例如 `.omp/hooks/pre/*.ts`）会作为扩展模块加载，因此它们的 `pi.on(...)` 处理器绑定到运行时事件总线
- 工具由 `ExtensionToolWrapper` 包装，而不是 `HookToolWrapper`
- 上下文转换和生命周期事件都经过 `ExtensionRunner`

因此本文档记录的是遗留钩子子系统本身的实现（类型/加载器/运行器/包装器），以及当已发现的 hook 路径由扩展运行器加载时仍可接受的 factory 形态。

已发现的 factory 在普通会话中接收 `ExtensionAPI`/`ExtensionContext`，而不是 `HookAPI`/`HookContext` 实例。共享的 `pi.on(...)` 处理器可用，但仅遗留的上下文名称不会被 shim：例如，在扩展中使用 `ctx.hasPendingMessages()`，而不是遗留的 `ctx.hasQueuedMessages()`。新运行时集成请优先使用 [扩展](/notes/omp/extensions/)。除非另有说明，下面的运行器/包装器行为特指遗留库路径。

## 关键文件

- `packages/coding-agent/src/extensibility/hooks/types.ts` — 钩子上下文、事件类型和结果契约
- `packages/coding-agent/src/extensibility/hooks/loader.ts` — 模块加载与钩子发现桥接
- `packages/coding-agent/src/extensibility/hooks/runner.ts` — 事件分发、命令查找、错误信号
- `packages/coding-agent/src/extensibility/hooks/tool-wrapper.ts` — 执行前/执行后工具拦截包装器
- `packages/coding-agent/src/extensibility/hooks/index.ts` — 导出/重导出
- `packages/coding-agent/src/extensibility/shared-events.ts` — 共享的事件/结果契约
- `packages/coding-agent/src/extensibility/extensions/loader.ts` — 当前运行时发现
- `packages/coding-agent/src/extensibility/extensions/wrapper.ts` — 当前工具包装器与审批门

## 钩子模块是什么

钩子模块必须默认导出一个 factory：

```ts
import type { HookAPI } from "@oh-my-pi/pi-coding-agent/extensibility/hooks";

export default function hook(pi: HookAPI): void {
	pi.on("tool_call", async (event, ctx) => {
		if (event.toolName === "bash" && String(event.input.command ?? "").includes("rm -rf")) {
			return { block: true, reason: "blocked by policy" };
		}
	});
}
```

该 factory 可以：

- 使用 `pi.on(...)` 注册事件处理器
- 使用 `pi.sendMessage(...)` 发送持久自定义消息
- 使用 `pi.appendEntry(...)` 持久化非 LLM 状态
- 通过 `pi.registerCommand(...)` 注册斜杠命令
- 通过 `pi.registerMessageRenderer(...)` 注册自定义消息渲染器
- 通过 `pi.exec(...)` 运行 shell 命令并通过 `pi.logger` 记录日志
- 使用注入的与 Zod 兼容的构建器 `pi.zod`、原生 omptype 构建器 `pi.arktype`、遗留 `pi.typebox`，以及通过 `pi.pi` 访问包导出

## 发现与加载

启用环境发现时，会话会加载由 `hookCapability` 发现、经扩展运行器处理的 JS/TS hook factory。`discoverExtensionPaths(configuredPaths, cwd, disabledExtensionIds?, options?)`：

1. 仅从原生提供方加载扩展模块
2. 从 hook capability 注册表加载可导入的 `.ts`/`.js` hook factory（除非 `includeAmbientHooks: false`）
3. 追加已启用插件的扩展入口点
4. 解析显式配置的文件/目录

路径按绝对路径去重。使用 `ambient: false` 时跳过原生/已安装发现，但已配置的包根仍可贡献 hook factory。

### 原生发现位置

原生提供方在每个配置根下只扫描两个子目录——直接放在 `hooks/` 中的 factory 不会被发现：

- 项目：`<cwd>/.omp/hooks/pre/*.{ts,js}` 和 `<cwd>/.omp/hooks/post/*.{ts,js}`
- 用户：`<agentDir>/hooks/pre/*.{ts,js}` 和 `<agentDir>/hooks/post/*.{ts,js}`（默认 `~/.omp/agent/hooks/...`；感知 profile 和 `PI_CODING_AGENT_DIR`）

直接位于 `<cwd>/.omp/hooks/` 下的 factory 不会被环境原生发现找到；请将其放在 `pre/` 或 `post/` 中，或显式提供其路径。带点前缀的条目和非文件会被跳过。目录和基名提供能力元数据/去重键，而不是自动事件注册：factory 仍必须调用 `pi.on(...)`。只有来自 hook capability 的 `.ts`/`.js` factory 会追加到扩展流水线。显式扩展路径使用共享模块解析器。加载顺序和禁用控制见 [扩展加载](/notes/omp/extension-loading/)。

遗留的 `discoverAndLoadHooks(configuredPaths, cwd)` 辅助函数仍然存在，它做以下事情：

1. 从 capability 注册表加载已发现的钩子（`loadCapability("hooks")`）
2. 追加显式配置的路径（按绝对路径去重）
3. 调用 `loadHooks(allPaths, cwd)`

然后 `loadHooks` 导入每个路径，并期望一个 `default` 函数。

### 路径解析

`loader.ts` 对钩子路径的解析方式：

- 绝对路径：按原样使用
- `~` 路径：展开
- 相对路径：相对于 `cwd` 解析

## 事件面

钩子事件在 `types.ts` 中强类型定义。

### 会话事件

- `session_start`
- `session_before_switch` → 可返回 `{ cancel?: boolean }`
- `session_switch`
- `session_clear`
- `session_before_branch` → 可返回 `{ cancel?: boolean; skipConversationRestore?: boolean }`
- `session_branch`
- `session_before_compact` → 可返回 `{ cancel?: boolean; compaction?: CompactionResult }`
- `session.compacting` → 可返回 `{ context?: string[]; prompt?: string; preserveData?: Record<string, unknown> }`
- `session_compact`
- `session_before_tree` → 可返回 `{ cancel?: boolean; summary?: { summary: string; details?: unknown } }`
- `session_tree`
- `session_shutdown`

`session_before_branch` 和 `session_branch` 携带 `reason`，它决定 `session_before_branch.entryId` 的含义。对于 `"branch"`（`branch(entryId)`、`/branch`），它是被回退的用户消息：该消息及其之后的一切都会被丢弃。对于 `"fork"`（`AgentSession.fork(entryId)`、带 `entryId` 的 RPC `fork`）和 `"btw"`（`/btw` 提升），它是新会话中保留的最后一条条目。

`session_clear` 是 `/clear`（或 `AgentSession.resetSessionContext()`）成功就地重置上下文后的不可取消通知。用它来使缓存的“已注入”指令失效；处理器会在重置返回前完成。空成功清除也会触发它，繁忙/被拒绝的重置绝不会触发，并且它不改变会话 id、文件或历史。

### 代理/上下文事件

- `context` → 可返回 `{ messages?: Message[] }`
- `before_agent_start` → 可返回 `{ message?: { customType; content; display; details; attribution } }`
- `agent_start`
- `agent_end`
- `turn_start`
- `turn_end`
- `auto_compaction_start`
- `auto_compaction_end`
- `auto_retry_start`
- `auto_retry_end`
- `ttsr_triggered`
- `todo_reminder`

### 工具事件（模型前/后）

- `tool_call`（执行前）→ 可返回 `{ block?: boolean; reason?: string; input?: Record<string, unknown>; additionalContext?: string }`。返回 `input` 的非阻塞处理器会替换工具执行时使用的参数（原始执行输入，而非规范化的 `event.input` 视图）；当 `block` 为 true 时忽略。来自所有非阻塞处理器的不同非空 `additionalContext` 值携带受信任的、由处理器编写的指令，在工具结果之后、下一次提供方请求之前传递，在传输支持时具有 developer/system 优先级；原始工具输出和其他不可信数据必须留在工具结果中。
- `tool_result`（执行后）→ 可返回 `{ content?; details?; isError?; additionalContext?: string }`。无论是在成功还是失败时，上下文都在工具输出之外传递；当指导仅适用于一种结果时检查 `event.isError`。覆盖项在处理器之间按字段合并，因此后续返回若省略某个字段（包括仅上下文的返回）绝不会抹掉较早处理器为该字段设置的值。

返回的 `input` 不会应用于提供方原生的 `computer` 调用，它们的事件输入是合成视图而非执行参数。`edit` 事件输入也可能包含派生的 `path`/`paths` 字段；这些用于策略检查，不一定是合法的执行参数。

在正常的扩展运行器路径中，模型发出的 `tool_call` 在参数准备期间运行，早于调度、`tool_execution_start` 和审批。替换输入会被重新校验，并成为展示/持久化/执行的调用。扩展包装器会为循环未处理的嵌套或直接分发发出该事件，审批会评估修订后的输入。这与下文描述的独立 `HookToolWrapper` 不同。

Eval prelude 中的调用，如 `browser.open(...)`、直接的 `BrowserTab` 辅助函数、`tab.run(...)`、直接的 `computer` 辅助函数和 `computer.run(fnOrCode, options)` 是宿主桥接调用，而非 AgentTool 调用，因此不会发出 `tool_call` 或 `tool_result`。

```text
Hook tool interception flow

tool_call handlers
   │
   ├─ any { block: true }? ── yes ──> throw (tool blocked)
   │
   └─ no
      │
      ▼
   execute underlying tool
      │
      ├─ success ──> tool_result handlers can override { content, details }
      │                    and attach passive additionalContext
      │
      └─ error   ──> emit tool_result(isError=true), deliver returned
                     additionalContext, then rethrow original error
```

## 执行模型与变更语义

### 1) 执行前：`tool_call`

`HookToolWrapper.execute()` 在工具执行前发出 `tool_call`。

- 如果任何处理器返回 `{ block: true }`，执行停止，且为该调用已收集的上下文被丢弃
- 如果处理器抛出异常，包装器故障关闭，阻止执行并丢弃已收集的上下文
- 已收集的上下文仅在工具返回非错误结果之后才转发；抛出或 `isError` 结果会丢弃它
- 返回的 `reason` 成为抛出的错误文本

### 2) 工具执行

若未被阻止，底层工具正常执行。

### 3) 执行后：`tool_result`

工具返回后（包括返回错误结果），包装器发出 `tool_result`，携带：

- `toolName`、`toolCallId`、针对实际执行参数规范化的 `input`
- 在扩展运行器中，`tool_call` 和 `tool_result` 都包含 `parentToolCallId`，用于由 JS 或 Python eval 单元或内核定义工具发起的调用。它标识直接外层调用，在直接调用上不存在。
- `content`
- `details`
- `isError: result.isError === true`

如果处理器返回覆盖项：

- `content` 可替换结果内容
- `details` 可替换结果详情
- `additionalContext` 在工具结果之外携带受信任的指导；来自每个处理器的不同非空白值按注册顺序连接（忽略周围空白后比较重复项并丢弃），并在该调用的 `tool_call` 上下文之前传递。某次调用的连接上下文若与同一批次中较早的调用相同，则只传递一次

如果执行抛出异常，包装器会发出 `tool_result`，`isError: true` 并附带错误文本内容，传递返回的 `additionalContext`，然后重新抛出原始错误；返回的 content/details 补丁无法替代该异常。如果工具改为返回 `isError: true` 的结果，content/details 补丁会被应用，但错误标志保持为 true。应仅在失败后运行的处理器必须检查 `event.isError`；等价于 `PostToolUse` 的处理器必须拒绝它。

### 钩子可以变更什么

- 通过 `context` 对单次调用的 LLM 上下文（`messages` 替换链）
- 通过来自 `tool_call` 或 `tool_result` 的 `additionalContext` 为下一次提供方请求提供被动上下文
- 从 `tool_call` 返回 `input` 来修改原始工具执行参数
- 对返回结果修改工具输出 content/details，包括返回的错误结果（`tool_result` 路径）
- 通过 `before_agent_start` 注入代理启动前的消息
- 通过 `session_before_*` 和 `session.compacting` 实现取消/自定义压缩/树行为

### 此实现中钩子无法变更什么

- 工具抛出异常后的执行继续（错误路径会重新抛出）
- 包装器行为中的最终成功/错误状态（返回的 `isError` 有类型但不会被 `HookToolWrapper` 应用）

这些限制不是当前扩展包装器的契约：`ExtensionToolWrapper` 会应用 `tool_result` 的 content/details/`isError` 补丁，包括在转换后的执行错误结果上。该路径参见扩展文档。

## 顺序与冲突行为

### 发现级顺序

能力提供方按优先级排序（高者在前）。按能力键去重，先到者胜。

对于 `hooks`，能力键是 `${type}:${tool}:${name}`。来自较低优先级提供方的被遮蔽重复项会被标记，并从有效发现列表中排除。

### 加载顺序

`discoverAndLoadHooks` 构建一个扁平的 `allPaths` 列表，按解析后的绝对路径去重，然后 `loadHooks` 按该顺序迭代。每个发现目录内的文件顺序取决于 `readdir` 输出；钩子加载器不会进行额外排序。

### 运行时处理器顺序

在 `HookRunner` 内部，顺序由注册顺序确定：

1. hooks 数组顺序
2. 每个 hook/事件内的处理器注册顺序

按事件类型的冲突行为：

- `tool_call`：每个不同的非空 `additionalContext` 按处理器顺序保留（同一次调用上与较早处理器相同的值会被丢弃，某次调用连接上下文与同一批次中较早调用相同也会被丢弃）；`input` 仍为后者胜；首个 block 会短路并丢弃该调用已收集的上下文。处理器不会观察彼此对 input 的修订
- `tool_result`：`content`/`details`/`isError` 覆盖项在处理器之间按字段合并（不短路）：后续处理器定义的字段获胜，未设置的字段保留较早处理器的值，因此仅 details、仅 isError 或仅上下文的返回绝不会抹掉较早的脱敏处理。每个不同的非空 `additionalContext` 按处理器顺序保留，重复丢弃规则与 `tool_call` 相同
- `context`：链式；每个处理器接收前一个处理器的消息输出
- `before_agent_start`：保留第一个返回的消息；后续消息忽略
- `session_before_*`：跟踪最新返回的结果；`cancel: true` 立即短路
- `session.compacting`：最新返回的结果获胜

命令/渲染器冲突：

- `getCommand(name)` 返回跨 hooks 的第一个匹配（先加载者胜）
- `getMessageRenderer(customType)` 返回第一个匹配
- `getRegisteredCommands()` 返回所有命令（不去重）

## UI 交互（`HookContext.ui`）

`HookUIContext` 包括：

- `select`、`confirm`、`input`、`editor`
- `notify`
- `setStatus`
- `custom`
- `setEditorText`、`getEditorText`
- `theme` getter

`ctx` 包括 `hasUI`、`cwd`、`sessionManager`、`modelRegistry`、当前 `model`、`isIdle()`、`abort()` 和 `hasQueuedMessages()`。

无 UI 运行时，默认空操作上下文行为为：

- `select/input/editor/custom` 返回 `undefined`
- `confirm` 返回 `false`
- `notify`、`setStatus`、`setEditorText` 为空操作
- `getEditorText` 返回 `""`

### 状态栏行为

通过 `ctx.ui.setStatus(key, text)` 设置的钩子状态文本：

- 按键存储
- 按键名排序
- 净化（剥离 OSC/DCS/其他 ANSI/VT 转义序列；控制字符映射为空格；折叠连续空格；去除首尾空白）。在 ANSI 渲染的状态栏中，保留 SGR 前景色和文本样式（`status` 段还会丢弃背景色）；原生 Rex/Tern 状态栏仍显示强调文本
- 连接并进行宽度截断以显示

## 错误传播与回退

### 加载时

- 无效模块或缺失 default 导出 → 捕获到 `LoadHooksResult.errors`
- 其他钩子继续加载

### 事件时

`HookRunner.emit(...)` 对大多数事件捕获处理器错误，并向监听器发出 `HookError`（`hookPath`、`event`、`error`），然后继续。

`emitToolCall(...)` 更严格：处理器错误在这里不会被吞掉；它们会传播给调用方。在 `HookToolWrapper` 中，这会阻止工具调用（故障安全）。

遗留运行器不对 `tool_call` 施加超时；它可以等待 UI 输入。扩展运行器有单独的处理器超时和取消行为。

## 实际 API 示例

### 阻止不安全的 bash 命令

```ts
import type { HookAPI } from "@oh-my-pi/pi-coding-agent/extensibility/hooks";

export default function (pi: HookAPI): void {
	pi.on("tool_call", async (event, ctx) => {
		if (event.toolName !== "bash") return;
		const cmd = String(event.input.command ?? "");
		if (!cmd.includes("rm -rf")) return;

		if (!ctx.hasUI) return { block: true, reason: "rm -rf blocked (no UI)" };
		const ok = await ctx.ui.confirm("Dangerous command", `Allow: ${cmd}`);
		if (!ok) return { block: true, reason: "user denied command" };
	});
}
```

### 在执行后脱敏工具输出

```ts
import type { HookAPI } from "@oh-my-pi/pi-coding-agent/extensibility/hooks";

export default function (pi: HookAPI): void {
	pi.on("tool_result", async event => {
		if (event.toolName !== "read" || event.isError) return;

		const redacted = event.content.map(chunk => {
			if (chunk.type !== "text") return chunk;
			return {
				...chunk,
				text: chunk.text.replaceAll(/API_KEY=\S+/g, "API_KEY=[REDACTED]"),
			};
		});

		return { content: redacted };
	});
}
```

### 每次 LLM 调用修改模型上下文

```ts
import type { HookAPI } from "@oh-my-pi/pi-coding-agent/extensibility/hooks";

export default function (pi: HookAPI): void {
	pi.on("context", async event => {
		const filtered = event.messages.filter(msg => !(msg.role === "custom" && msg.customType === "debug-only"));
		return { messages: filtered };
	});
}
```

### 注册带命令安全上下文方法的斜杠命令

```ts
import type { HookAPI } from "@oh-my-pi/pi-coding-agent/extensibility/hooks";

export default function (pi: HookAPI): void {
	pi.registerCommand("handoff", {
		description: "Create a new session with setup message",
		handler: async (_args, ctx) => {
			await ctx.waitForIdle();
			await ctx.newSession({
				parentSession: ctx.sessionManager.getSessionFile(),
				setup: async sm => {
					sm.appendMessage({
						role: "user",
						content: [{ type: "text", text: "Continue from prior session summary." }],
						timestamp: Date.now(),
					});
				},
			});
		},
	});
}
```

## 导出面

`packages/coding-agent/src/extensibility/hooks/index.ts` 和包子路径 `@oh-my-pi/pi-coding-agent/extensibility/hooks` 导出：

- 加载 API（`discoverAndLoadHooks`、`loadHooks`）
- 运行器与包装器（`HookRunner`、`HookToolWrapper`）
- 所有钩子类型
- `execCommand` 重导出

包根（`@oh-my-pi/pi-coding-agent`）不重导出 `HookAPI`；请从 hooks 子路径导入遗留钩子类型。
