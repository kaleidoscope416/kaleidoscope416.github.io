---
title: "自定义工具"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/custom-tools'
published: true
---

自定义工具是模型可调用的函数，它们插入与内置工具相同的工具执行流水线。

自定义工具是一个 TypeScript/JavaScript 模块，导出一个 factory。该 factory 接收宿主 API（`CustomToolAPI`）并返回一个工具或工具数组。

## 这是什么（以及不是什么）

- **自定义工具**：模型在一轮对话执行期间可调用（`execute` + 参数模式）。
- **扩展**：生命周期/事件框架，可注册工具并拦截/修改事件。
- **钩子**：通过扩展运行器加载的遗留事件驱动拦截器 API。
- **技能**：静态指导/上下文包，不是可执行工具代码。

如果你需要模型直接调用代码，请使用自定义工具。

## 当前代码中的集成路径

有两种活跃的集成方式：

1. **SDK 提供的自定义工具**（`options.customTools`）
   - 转换为扩展工具定义并适配到会话注册表。
   - 非受限会话会自动启用它们，除非有效定义是隐藏的/默认非激活的。
   - 在受限会话（`restrictToolNames: true`）中，SDK 提供的自定义工具被排除，除非 `allowRestrictedCustomTools: true`；已选入的工具仅当其名称也出现在 `toolNames` 中时才激活。

2. **文件系统发现的模块**（`discoverCustomToolPaths` / `loadCustomTools`）
   - 非受限会话引导发现并加载配置/提供方/插件工具模块，然后通过生成的扩展注册它们。
   - 这些函数以及组合的 `discoverAndLoadCustomTools` 辅助函数也是 `packages/coding-agent/src/extensibility/custom-tools/loader.ts` 中的库 API。
   - 子代理可以复用 `preloadedCustomToolPaths` 来跳过发现，但 factory 会重新绑定到每个会话自己的 API。
   - 已发现工具按工作目录加载。`/move`（或从另一个项目恢复会话）之后，顶层会话发现目标目录的工具，将其绑定到目标 cwd，并挂起之前目录的工具；移回时会恢复它们。此后生成的子代理继承目标目录的路径。

```text
Model tool call flow

LLM tool call
   │
   ▼
Tool registry (built-ins + registered custom definitions)
   │
   ▼
CustomTool.execute(toolCallId, params, onUpdate, ctx, signal)
   │
   ├─ onUpdate(...)  -> streamed partial result
   └─ return result  -> final tool content/details
```

## 发现位置（加载器 API）

`discoverAndLoadCustomTools(configuredPaths, cwd, builtInToolNames, pushPendingAction?, agentDir?)` 合并：

1. 能力提供方（`toolCapability`），包括：
   - 原生 OMP 配置（`<agentDir>/tools`，默认 `~/.omp/agent/tools`；`.omp/tools`）
   - OMP 包根和 marketplace 插件
2. 已启用的已安装插件清单（用户 `~/.omp/plugins` 和通过插件加载器得到的活跃项目 `.omp/plugins` 注册表；项目包会遮蔽同名用户包）
3. 传给加载器的显式配置路径

`discoverCustomToolPaths(..., { ambient: false })` 跳过来源 1–2，但 OMP 包根除外，此时它们只列出显式扩展根。带有 `disableExtensionDiscovery`（CLI `--no-extensions`）的会话以这种方式发现。

### 重要行为

- 原生用户发现遵循活跃 profile 和提供的 `agentDir`。
- 重复的解析路径会在发现阶段去重；`loadCustomTools` 自身加载提供的路径列表。
- 文件系统工具名冲突会对照提供的内置名称和已加载的自定义工具被拒绝。配置路径是追加，而不是名称覆盖。
- 无效 factory 结果按数组条目逐个报告；同一 factory 的有效条目仍可加载。导入/factory 失败收集在 `errors` 中，不会停止后续模块。
- 自动工具目录扫描发现 `.ts` 和 `.js` 模块；原生 OMP 发现还会检查直接子目录中的 `index.ts`。可执行发现排除 `.d.ts`，并在工具名去重前过滤掉元数据和脚本。诸如 `.md` 和 `.json` 的声明性元数据仍可供能力消费者使用，但不会作为可执行工具加载。
- `.mjs` 和 `.cjs` 模块可以通过显式配置路径或声明的插件工具条目加载，但上述工具目录扫描不会自动发现它们。显式配置的 `.md` 或 `.json` 路径仍会产生加载错误。
- 相对配置路径从 `cwd` 解析；`~` 会展开。

## 模块契约

自定义工具模块必须导出一个函数（推荐 default 导出）：

```ts
import type { CustomToolFactory } from "@oh-my-pi/pi-coding-agent";

const factory: CustomToolFactory = pi => ({
	name: "repo_stats",
	label: "Repo Stats",
	description: "Counts tracked TypeScript files",
	parameters: pi.zod.object({
		glob: pi.zod.string().optional(),
	}),

	async execute(toolCallId, params, onUpdate, ctx, signal) {
		onUpdate?.({
			content: [{ type: "text", text: "Scanning files..." }],
			details: { phase: "scan" },
		});

		const result = await pi.exec("git", ["ls-files", params.glob ?? "**/*.ts"], { signal, cwd: pi.cwd });
		if (result.killed) {
			throw new Error("Scan was cancelled");
		}
		if (result.code !== 0) {
			throw new Error(result.stderr || "git ls-files failed");
		}

		const files = result.stdout.split("\n").filter(Boolean);
		return {
			content: [{ type: "text", text: `Found ${files.length} files` }],
			details: { count: files.length, sample: files.slice(0, 10) },
		};
	},

	onSession(event) {
		if (event.reason === "shutdown") {
			// cleanup resources if needed
		}
	},
});

export default factory;
```

`@oh-my-pi/*` 宿主包（及其遗留 `@mariozechner/*` / `@earendil-works/*` 作用域）的值导入会解析到 omp 自身运行的那份副本，包括在编译后的二进制中；该工具的其他依赖从其自身位置解析。工具模块及其相对导入每个进程求值一次；每个会话都会再次调用 factory。

参数模式可以使用与 Zod 兼容的 omptype 构建器（`pi.zod`）、原生 omptype 构建器（`pi.arktype`），或遗留兼容的 TypeBox shim（`pi.typebox`），并通过共享校验/传输流水线。

Factory 返回类型：

- `CustomTool`
- `CustomTool[]`
- `Promise<CustomTool | CustomTool[]>`

## 传给 factory 的 API 面（`CustomToolAPI`）

来自 `types.ts` 和 `loader.ts`：

- `cwd`：宿主工作目录
- `exec(command, args, options?)`：进程执行辅助函数
- `ui`：UI 上下文（在无头模式下可为空操作）
- `hasUI`：在非交互流程中为 `false`
- `logger`：共享文件日志器
- `arktype`：注入的 omptype `type(...)` 构建器
- `zod`：注入的与 Zod 兼容的 omptype 构建器
- `typebox`：用于遗留 TypeBox 风格模式的兼容 shim
- `pi`：注入的 `@oh-my-pi/pi-coding-agent` 导出
- `pushPendingAction(action)`：暂存一个预览操作，通过运行 `resolve` 或 `reject` 命令并附带纯文本原因来完成

加载器开始时使用空操作 UI 上下文和 `hasUI: false`。库宿主可以在真实 UI 就绪时调用返回的 `setUIContext(...)`。普通 SDK 文件系统工具引导目前不会调用该 setter，因此即使会话有 TUI，factory API 的 UI 也仍为空操作。如果运行时未提供 pending-action 存储，调用 `pushPendingAction` 会抛出 `Pending action store unavailable for custom tools in this runtime.`

## 执行契约与类型

`CustomTool.execute` 签名：

```ts
execute(toolCallId, params, onUpdate, ctx, signal);
```

- `params` 通过 `Static<TParams>` 根据其 omptype 或 TypeBox 模式进行静态类型化。
- 运行时参数校验在代理循环中执行前进行。
- `onUpdate` 为 UI 流式传输发出部分结果。
- `ctx` 包括 `sessionManager`、`modelRegistry`、当前 `model`、`isIdle()`、`hasQueuedMessages()`、`abort()` 和 `localProtocolOptions`。公共上下文类型也允许 `settings`、`fetch` 和 `autoApprove`，但普通 SDK 转换不会填充这三个字段。
- `signal` 携带取消信号，可能为 `undefined`。

会话引导桥接会将自定义工具转换为扩展 `ToolDefinition`，并按正确的参数顺序转发调用。`CustomToolAdapter` 仍可供直接将自定义工具适配到代理工具接口的库消费者使用。

工具定义还可以声明 `strict`、`hidden`、`loadMode`、`deferrable`、`readsSkillUris`、`mcpServerName`、`mcpToolName`、`legacyName` 和 `approval`。省略 `loadMode` 时，自定义工具名默认为 `"discoverable"`，但标准 essential 内置名除外（`read`、`write`、`bash`、`edit`、`glob`、`find`、`eval`、`task`、`wait`、`learn`、`manage_skill`、`context_notes` 和 `new_context`），它们默认为 `"essential"`，以免包装器或重新注册将其降级。显式 `loadMode` 总是获胜；使用 `"essential"` 可将任何其他工具保持为顶层。

尽管公共 `CustomTool` 类型还声明了 `formatApprovalDetails`，SDK/发现转换不会将该回调传播到注册定义中。直接的 `CustomToolAdapter` 消费者会保留它。

## 工具如何暴露给模型

- 会话引导将包含的 SDK 提供工具和已发现自定义工具包装为扩展工具定义；库消费者也可以直接使用 `CustomToolAdapter`。
- 它们按名称插入会话工具注册表。
- 非受限 SDK 引导会自动启用自定义工具和扩展注册的工具，除非有效注册表胜出项是隐藏的/默认非激活的。显式 `toolNames` 可以启用隐藏工具。受限会话排除 SDK 提供的自定义工具，除非 `allowRestrictedCustomTools: true`，并且仅当已选入的自定义工具名称出现在 `toolNames` 中时才暴露；此时会跳过环境文件系统工具发现。
- 启用 `tools.commands` 且 `bash` 工具活跃时，已启用的可发现工具会作为 bash 工具命令挂载，而不是作为顶层函数广告；若没有活跃的 `bash` 工具，它们保持普通顶层工具。显式请求的工具和 essential 工具保持顶层。
- 挂载工具以其裸名称呈现：系统提示目录会以一行摘要列出它（工具的 `summary`，否则为其描述的第一行非空文本），而 `<name> --help` 打印从 JSON schema 派生的用法——必需顶层标量作为位置参数，每个字段也作为 flag（`--flag value`；布尔为 `--flag` / `--no-flag`），以及用于原始参数对象的 `-j '<json>'`。
- CLI `--tools` 会针对完全发现的会话注册表（包括已注册的自定义工具）进行校验。未知名称和不可用的内置工具会产生不同的错误。

## 渲染钩子

可选渲染钩子：

- `renderCall(args, options, theme)`
- `renderResult(result, options, theme)`

每个返回 pi-tui 节点（来自 `@oh-my-pi/pi-tui` 的 JSX）、行对象 `{ render(width): string[] }` 或 `undefined`；见 [扩展渲染](/notes/omp/extensions/#migrating-from-pi-tui)。`theme` 是 pi-tui 的主题，外加 `bold`、`italic`、`underline`、`strikethrough` 和 `inverse`。

普通 SDK 和文件系统发现路径会将自定义工具包装为扩展。在这些路径上，`renderResult` 只接收上述三个参数；桥接不会转发原始工具参数。公共 `CustomTool` 类型为直接的 `CustomToolAdapter` 消费者保留了可选的第四个 `args` 参数。

在扩展适配器路径上，`renderCall` 的 `options` 参数额外实现 `Theme` API，允许上游 pi 渲染器使用第二个参数进行样式设置。第三个参数仍是主题，而不是上游 pi 的上下文对象。

交互式 UI 中的运行时行为：

- 如果存在钩子，其输出绘制在带内边距的自定义工具框内，调用在前，结果在后。
- 节点由终端和 Tern 绘制。行对象仅由终端绘制；Tern 为其显示通用工具卡片。
- `renderResult` 接收 `{ expanded, isPartial, spinnerFrame? }` 作为其 `options` 参数。
- 抛出异常的钩子，或返回既非节点也非行的内容，会被报告；当没有其他内容绘制时，显示通用工具卡片。绘制时抛出异常的行会绘制一行错误文本。

## 会话/状态处理

可选 `onSession(event, ctx)` 接收会话生命周期事件，包括：

- `start`、`switch`、`branch`、`tree`、`shutdown`
- `auto_compaction_start`、`auto_compaction_end`
- `auto_retry_start`、`auto_retry_end`
- `ttsr_triggered`、`todo_reminder`

在分支/会话上下文变化时，使用 `ctx.sessionManager` 从历史重建状态。

## 失败与取消语义

### 同步/异步失败

- `execute` 中的抛出（或被拒绝的 promise）被视为工具失败。
- 代理运行时将失败转换为带有 `isError: true` 和错误文本内容的工具结果消息。
- 使用扩展包装器时，`tool_result` 处理器可以进一步改写 content/details，甚至覆盖错误状态。

### 取消

- 代理中止通过 `AbortSignal` 传播到 `execute`。
- 将 `signal` 转发给子进程工作（`pi.exec(..., { signal })`）以实现协作式取消。
- `ctx.abort()` 让工具请求中止当前代理操作。

### onSession 错误

- 普通会话集成会捕获并记录 `onSession` 错误为警告；使用自己生命周期分发的库消费者必须提供自己的错误处理。

## 设计时需考虑的实际约束

- 工具名称在活跃注册表中必须全局唯一。
- 在 `details` 中优先使用确定性的、模式形状的输出，以便渲染器/状态重建。
- 用 `pi.hasUI` 保护 UI 使用。
- 将工具目录中的 `.md`/`.json` 视为元数据，而不是可执行模块。
