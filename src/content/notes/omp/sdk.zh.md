---
title: "SDK"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/sdk'
published: true
---

SDK 是 `@oh-my-pi/pi-coding-agent` 的进程内集成接口。当你希望在 Bun 进程中直接访问智能体状态、事件流、工具装配和会话控制时，请使用它。

如果你需要跨语言/进程隔离，请改用 RPC 模式。

## 安装

```bash
bun add @oh-my-pi/pi-coding-agent
```

需要 Bun 1.4.4 或更新版本。在首次发起由模型支持的提示之前，请为某个提供商配置凭据，或运行无密钥的本地提供商；参见[提供商](/notes/omp/providers/)。即使没有可用模型，会话构建也可以成功，但无法发起提示。

## 入口

包根路径 `@oh-my-pi/pi-coding-agent` 是完整的嵌入接口。它包括 `createAgentSession` 和专用的 `/sdk` 导出，以及更底层的会话、认证、模型、模式、扩展和工具 API。

从包根路径导入这些核心嵌入 API：

- `createAgentSession`
- `SessionManager`
- `Settings`
- `AuthStorage`
- `ModelRegistry`
- `AgentRegistry`
- `discoverAuthStorage`
- 发现辅助函数（`discoverExtensions`、`discoverSkills`、`discoverContextFiles`、`discoverPromptTemplates`、`discoverSlashCommands`、`discoverCustomTSCommands`、`discoverMCPServers`）
- 工具工厂接口（`createTools`、`BUILTIN_TOOLS`、工具类）

更窄的 `@oh-my-pi/pi-coding-agent/sdk` 子路径导出 `createAgentSession`、其选项/结果类型、`Settings`、`AgentRegistry`、发现和系统提示辅助函数、工作区树辅助函数、选定的扩展/MCP/工具类型，以及选定的工具类/工厂。它**不**导出 `SessionManager`、`AuthStorage` 或 `ModelRegistry`；请像下面的示例那样从包根路径导入这三个。

扩展、钩子、自定义命令和自定义工具中注入的 `api.pi` 会在首次访问时解析宿主 SDK。注册回调或加载捆绑命令不会急切加载完整的 SDK 和交互式输入组合器。

## 快速开始（自动发现默认值）

```ts
import { createAgentSession } from "@oh-my-pi/pi-coding-agent";

const { session, modelFallbackMessage } = await createAgentSession();

if (modelFallbackMessage) {
	process.stderr.write(`${modelFallbackMessage}\n`);
}

const unsubscribe = session.subscribe(event => {
	if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
		process.stdout.write(event.assistantMessageEvent.delta);
	}
});

await session.prompt("Summarize this repository in 3 bullets.");
unsubscribe();
await session.dispose();
```

## 进程关闭

导入 SDK 不会安装信号或致命错误处理器；进程生命周期由宿主负责。进程退出时，OMP 注册的清理仍会运行。若要在异步关闭中提前运行它，请在释放会话后调用 `@oh-my-pi/pi-utils` 中的 `postmortem.cleanup()`。

## `createAgentSession()` 默认发现什么

`createAgentSession()` 遵循“提供即覆盖，省略即发现”。

如果省略，它会解析：

- `cwd`：`getProjectDir()`
- `agentDir`：`~/.omp/agent`（通过 `getAgentDir()`）
- `authStorage`：`discoverAuthStorage(agentDir, { settings, cwd })`
- `modelRegistry`：使用该认证存储、`<agentDir>/models.yml`、生效设置和 agent 目录模型缓存的 `ModelRegistry`；未提供该注册表时在后台执行 `refreshInBackground()`
- `settings`：`await (await Settings.init({ cwd, agentDir })).cloneForCwd(cwd)`，每个会话一个：其模型预设（`/modelpreset switch`、`modelPreset`）保留在该会话中。之后在 `Settings.init` 实例本身所做的更改不会传到它。
- `sessionManager`：`SessionManager.create(cwd, SessionManager.getDefaultSessionDir(cwd, agentDir))`（文件支持）
- 技能/规则/上下文文件/提示模板/斜杠命令/扩展/自定义 TS 命令
- 以内置工具：通过 `createTools(...)` 提供
- MCP 工具（默认启用；Exa MCP 服务器会并入原生 Exa 集成，且当内置 Eval 浏览器前奏启用时，会过滤浏览器自动化 MCP 服务器）
- LSP 集成（默认启用）
- `eventBus`：除非提供，否则新建 `EventBus()`

### 必需输入与可选输入

通常你只需要提供想要控制的内容：

```ts
function createAgentSession(options?: CreateAgentSessionOptions): Promise<CreateAgentSessionResult>;
```

- **必须提供**：最小会话无需提供任何内容
- **嵌入方通常显式提供**：
   - `sessionManager`（如果你需要内存会话或自定义位置）
   - `authStorage` + `modelRegistry`（如果你负责凭据/模型生命周期）
   - `model` 或 `modelPattern`（如果确定性的模型选择很重要）
   - `settings`（如果你需要隔离/测试配置）

要在同一进程中获得多个并发的顶级会话，请为每个会话传入私有的 `AgentRegistry`。默认的进程全局注册表每一代只允许一个 `"Main"` 身份。

## 会话管理器行为（持久化与内存）

`AgentSession` 始终使用 `SessionManager`；行为取决于你使用的工厂。

### 文件支持（默认）

```ts
import { createAgentSession, SessionManager } from "@oh-my-pi/pi-coding-agent";

const { session } = await createAgentSession({
	sessionManager: SessionManager.create(process.cwd()),
});

console.log(session.sessionFile); // absolute .jsonl path
```

- 将对话/消息/状态增量持久化到会话文件。
- 支持恢复/打开/列出/分叉工作流。
- `session.sessionFile` 有定义。

### 内存

```ts
import { createAgentSession, SessionManager } from "@oh-my-pi/pi-coding-agent";

const { session } = await createAgentSession({
	sessionManager: SessionManager.inMemory(),
});

console.log(session.sessionFile); // undefined
```

- 不会持久化到文件系统。
- 适用于测试、临时工作器和请求作用域内的智能体。
- 会话方法仍然可用，但持久化特有的行为（文件恢复/分叉路径）自然会受到限制。

### 恢复/打开/列出辅助函数

```ts
import { SessionManager } from "@oh-my-pi/pi-coding-agent";

const recent = await SessionManager.continueRecent(process.cwd());
const listed = await SessionManager.list(process.cwd());
const opened = listed[0] ? await SessionManager.open(listed[0].path) : null;
```

## 模型与认证装配

`createAgentSession()` 使用 `ModelRegistry` + `AuthStorage` 进行模型选择和 API 密钥解析。

如果同时提供 `authStorage` 和 `modelRegistry`，
`modelRegistry.authStorage` 必须是同一个实例；会话创建会拒绝不同的存储。

### 显式装配

```ts
import { createAgentSession, discoverAuthStorage, ModelRegistry, SessionManager } from "@oh-my-pi/pi-coding-agent";

const authStorage = await discoverAuthStorage();
const modelRegistry = new ModelRegistry(authStorage);
await modelRegistry.refresh();

const available = modelRegistry.getAvailable();
if (available.length === 0) throw new Error("No authenticated models available");

const { session } = await createAgentSession({
	authStorage,
	modelRegistry,
	model: available[0],
	thinkingLevel: "medium",
	sessionManager: SessionManager.inMemory(),
});
```

### 省略 `model` 时的选择顺序

未提供显式 `model`/`modelPattern` 时：

1. 从现有会话恢复模型（如果可恢复且密钥可用）
2. 设置中的默认模型角色（`default`）
3. 按可用顺序选择一个已认证的提供商默认模型（若没有提供商默认模型，则回退到第一个已认证的可用模型）

如果恢复失败，`modelFallbackMessage` 会说明回退原因。

### 认证优先级

`AuthStorage.keys.get(...)` 按以下顺序解析：

1. 运行时覆盖（`keys.setRuntime`，由 CLI `--api-key` 使用）
2. 来自配置的 API 密钥覆盖（`models.yml` 提供商的 `apiKey`）
3. 已存储的 OAuth 凭据，包括在需要时刷新
4. 通过成功的 `/login` 持久化的 API 密钥
5. 提供商环境变量
6. `agent.db` / broker 支持存储中的其他已存储 API 密钥凭据

配置值通过注册表安装的解析器异步解析；目录构建不会执行凭据命令。`ModelRegistry.getProviderHeaders(provider)` 和 `resolveModelHeaders(model, signal?)` 返回 promise。对于直接提供商请求，请等待后者，而不是从 `model.headers` 读取配置支持的值。AI 客户端的 `stream()` 和 `streamSimple()` 会为每次请求尝试自动物化 `model.resolveHeaders`，包括认证重试。

## 事件订阅模型

使用 `session.subscribe(listener)` 订阅；它返回一个取消订阅函数。

```ts
const unsubscribe = session.subscribe(event => {
	switch (event.type) {
		case "agent_start":
		case "turn_start":
		case "tool_execution_start":
			break;
		case "message_update":
			if (event.assistantMessageEvent.type === "text_delta") {
				process.stdout.write(event.assistantMessageEvent.delta);
			}
			break;
	}
});
```

`AgentSessionEvent` 包含核心 `AgentEvent` 以及会话级事件：

- `auto_compaction_start` / `auto_compaction_end`
- `manual_compaction_start` / `manual_compaction_end`（`compact()`、`/compact`、扩展 `ctx.compact()`）
- `auto_retry_start` / `auto_retry_end`
- `retry_fallback_applied` / `retry_fallback_succeeded`
- `model_changed`
- `thinking_level_changed`
- `ttsr_triggered`
- `todo_reminder` / `todo_auto_clear`
- `irc_message`
- `notice`
- `goal_updated`
- `queue_update`（可显示的 `steering` 和 `followUp` 字符串数组快照）
- `cache_warming_start` / `cache_warming_end`
- `config_warnings_changed`
- `advisor_cost_changed` / `advisor_yielded`
- `advisor_catchup_start` / `advisor_catchup_end`（运行会在回合边界暂停，直到指定的 `advisors` 完成审查追赶）

`agent_end` 包含 `messages` 和可选的遥测字段。每次运行结束时它只触发一次，且此时运行确已结束：没有内容正在流式输出，没有安排续接，也没有后台作业、子智能体或排队消息可以恢复它。
模型循环停止但运行继续时，改为发出 `agent_pause`（`messages`、`yielded`、`awaiting`）：`yielded: false` 表示会话继续执行模型自身的工作（重试、压缩续接、停止时提醒）；`yielded: true` 表示智能体完成了其回合，运行正在等待排队输入、对等消息、后台作业或子智能体；当只有这些外部工作能恢复运行时，`awaiting: true`。使用 `session.isRunActive`、`session.wakeSources` 和 `session.waitForRunEnd()` 检查或等待运行。

RPC 和 JSON 打印流、collab 通信线以及扩展的 `agent_end` 保持它们各自按循环计数的形态：每个停止的循环都是一个 `agent_end`，当运行继续时，`isTerminal: false`（RPC/JSON/collab）或 `willContinue: true`（扩展）。

## 提示生命周期

`session.prompt(text, options?)` 是主要入口。

行为：

1. 可选的命令/模板展开（`/` 命令、自定义命令、文件斜杠命令、提示模板）
2. 如果当前正在流式输出：
   - `streamingBehavior: "steer" | "followUp"` 选择 `prompt()` 的排队方式
   - 未指定时，智能体自行启动的回合（IRC 唤醒、后台作业投递、计划续接）会先被等待完成，然后运行该提示；当另一个客户端提示正在进行时，该提示会被拒绝
   - 扩展的 `sendUserMessage(content)` 在省略 `deliverAs` 时默认为 steer
   - 排队消息会被保留，而不是丢弃工作
3. 如果空闲：
   - 验证模型 + API 密钥
   - 追加用户消息
   - 启动智能体回合

相关 API：

- `sendUserMessage(content, { deliverAs?, attribution? })`
- `steer(text, images?, { attribution? })`
- `followUp(text, images?, { synthetic?, attribution? })`
- `sendCustomMessage({ customType, content, ... }, { deliverAs?, triggerTurn? })`
- `abort()`

`deliverAs: "aside"`（两个 API 均支持）会在下一个智能体步骤边界投递，而不中断当前工具批次，而不是 steer（这会跳过剩余工具）或等待运行结束。唯一的例外是正在运行且可中断的 `wait` 或 `vibe_wait`：aside 会结束它，以免消息被它延迟。当会话空闲时，两者都会改为启动一个回合（在 plan 模式下，自定义消息会合并到上下文中，而不启动回合）。

## 空闲维护

在其所有者通过 `session.enableIdleMaintenance({ isBlocked?, scheduledTurn?, onRecap? })` 选择启用之前，会话不会启动自主空闲工作；交互式 TUI 会启用，SDK、RPC 和打印会话不会。在一个回合的最后一条消息是生成的助手回复（文本、思考或工具调用，即使该回合随后被中止）之后，一旦没有任何正在运行、已准入、排队或已安排的内容，会话会生成空闲回顾（`recap.*` 设置），将其记录到历史数据库，并把完整的非空回复传给 `onRecap`；回顾永远不会进入对话记录或模型上下文。空闲压缩（`compaction.idle*` 设置）也会等到没有后台作业或投递可以唤醒会话时才进行。`isBlocked` 表示所有者不希望进行自主工作（正在编写草稿、视图已离开、启动尚未完成）；`scheduledTurn` 表示所有者已决定启动一个尚未准入的回合。当任一回答发生变化时，调用 `session.refreshIdleMaintenance()`：不再需要的工作会被丢弃，而该时间段仍应完成的内容会以新的延迟重新布置。重复激活会保留第一个所有者的选项；清理由会话释放负责。

## `AgentSession` 生命周期与释放

当嵌入方完全用完一个会话时，调用 `await session.dispose()`。`dispose()` 会自行开始释放，并且是幂等的：重复或并发调用会收到同一个清理 promise，因此关闭事件和拥有的资源不会被排空两次。

`beginDispose()` 是供必须在调用 `dispose()` 前等待自身清理的包装器使用的同步准入屏障。请在包装器的第一个 `await` 之前调用它；否则延迟工作可能进入这段间隙。它会立即将会话标记为已释放，取消内存启动、标题生成和自动学习捕获，清除排队的 yield/asides，停止 advisor 运行时，分离 aside 投递，并拒绝新的 eval 执行。延迟的会话工作会检查已释放状态并被丢弃或跳过。`beginDispose()` 也是幂等的，之后仍然需要调用 `dispose()` 来完成异步清理。

```ts
import type { AgentSession } from "@oh-my-pi/pi-coding-agent";

async function closeEmbeddedSession(session: AgentSession, closeHostInputAndUi: () => Promise<void>): Promise<void> {
	session.beginDispose(); // no new deferred work may enter after this point
	await closeHostInputAndUi();
	await session.dispose();
}
```

在异步释放期间，会话会记录并同步刷新其退出诊断，发出一次 `session_shutdown`，停止扩展回退计时器，中止重试、压缩和当前活动的智能体回合，并给提示后工作和自动学习工作有上限的时间来结束。然后它会并发拆除会话拥有的异步作业、eval 内核、浏览器标签页、原生计算机会话、MCP 连接、advisor 状态和内存状态。这些子系统排空在适用情况下是尽力且有权有界的；失败会被记录，而不会阻止其余子系统清理。

只有在可能追加会话条目的工作已经结束后，释放才会清理空的已移动会话、关闭 `SessionManager`、关闭提供商会话状态、断开智能体并移除监听器。最终持久化清理或 `SessionManager.close()` 的失败会拒绝共享的释放 promise；单个提供商会话关闭失败会被记录。

## 工具与扩展集成

### 内置工具与过滤

- 内置工具来自 `createTools(...)` 和 `BUILTIN_TOOLS`。
- `toolNames` 请求指定工具，并可启用默认禁用的工具；它本身**不是**允许列表。
- 设置 `restrictToolNames: true` 将把会话限制为 `toolNames` 中的名称。受限会话默认禁用环境中的 MCP、扩展、自定义命令和 LSP。
- 受限子会话保留父级的 `preloadedPreparedExtensions` 中的钩子/提供商，并重新绑定到它们自己的会话。它们贡献的工具不能扩展或替换受限工具集，即使稍后注册，除非设置 `allowRestrictedExtensionTools: true`。
- `allowRestrictedExtensionTools: true` 允许这些绑定扩展注册的工具，包括同名的内置工具覆盖（例如沙箱化的 `bash`）。已被接纳的工具只有在其名称出现在 `toolNames` 中时才启动为活动；之后扩展可以通过 `pi.setActiveTools(...)` 启用或隐藏工具。扩展来源仍然受限（不发现、不内联 `extensions`、不提供扩展路径）。该会话的受限任务子智能体（包括恢复的子智能体）继承此选择启用。隔离（worktree）子智能体不会绑定父级扩展，因此那里不会接纳任何内容。
- 在受限会话中，除非 `allowRestrictedCustomTools: true` 且它们的名称也出现在 `toolNames` 中，否则 SDK 提供的 `customTools` 会被排除。
- 隐藏工具（例如 `yield`）除非选项要求，否则需要选择启用。

```ts
const { session } = await createAgentSession({
	toolNames: ["read", "grep", "glob", "write"],
	restrictToolNames: true,
	requireYieldTool: true,
});
```

### 扩展

- `extensions`：内联 `ExtensionFactory[]`。进程内子会话会重新绑定它们；工作线程子智能体无法导入闭包，因此会不带它们运行（参见[扩展加载](/notes/omp/extension-loading/#restricted-children-and-revival)）。必须在其中运行的钩子应放在扩展文件中。
- `additionalExtensionPaths`：加载额外的扩展文件
- `disableExtensionDiscovery`：禁用环境扫描；显式路径和内联工厂仍会加载
- `preloadedExtensions`：复用由同一个拥有会话的进程提前加载的扩展集合。永远不要将已加载的扩展实例从父级传给另一个会话；请使用 `preloadedPreparedExtensions`，以便每个会话获得自己的 `ExtensionAPI` 绑定。
- `preloadedPreparedExtensions`：已导入的工厂，用于重新绑定，包括在受限子会话中；不会重新求值模块图。
- `extensionRoots`：用于子会话发现和恢复的活动所有者根提供者。其显式根、发现模式和已配置根优先于子会话本地的扩展加载输入。

### 运行时工具集变化

`AgentSession` 支持运行时激活更新：

- `getActiveToolNames()`
- `getAllToolNames()`
- `setActiveToolsByName(names)`
- `refreshMCPTools(mcpTools)`

系统提示会重新构建以反映活动工具的变化。

## 发现辅助函数

当你希望在不重新创建内部发现逻辑的情况下进行部分控制时，使用这些：

- `discoverAuthStorage(agentDir?, options?)`（生效设置/cwd 和凭据发现选项）
- `discoverExtensions(cwd?)`
- `discoverSkills(cwd?, _agentDir?, settings?)`
- `discoverContextFiles(cwd?, _agentDir?, disabledExtensions?)`
- `discoverPromptTemplates(cwd?, agentDir?)`
- `discoverSlashCommands(cwd?)`
- `discoverCustomTSCommands(cwd?, agentDir?)`
- `discoverMCPServers(cwd?)`
- `buildSystemPrompt(options?)`

## 宿主集成选项

- `hasUI` 默认为 `false`；仅对具有交互式 UI 的宿主启用它。
- `interactivePrompts` 默认为 `hasUI`。能够回答同步提示的非 TUI 宿主可以将其设为 `true` 以启用 `ask`，而无需启用仅 UI 的启动行为（如 LSP 预热）。
- `telemetry: {}` 启用智能体循环的 OpenTelemetry span。如果没有注册宿主 OpenTelemetry SDK，API 会使用无操作追踪器。
- `additionalDirectories` 添加绝对路径或相对于 cwd 的工作区根。
- `providerSessionId` 可以复用提供商侧会话身份，同时会话持久化保持隔离；`providerPromptCacheKey` 设置单独的缓存键。
- `systemPromptTemplate`、`customSystemPrompt`、`appendSystemPrompt` 和 `systemPrompt` 控制不同的提示层。有关它们的替换和发现约定，参见[系统提示自定义](/notes/omp/system-prompt-customization/)。

## 面向子智能体的选项

对于构建编排器的 SDK 消费者（类似任务执行器流程）：

- `outputSchema`：将结构化输出预期传入工具上下文
- `outputSchemaMode`：选择宽松或严格的结构化输出强制模式
- `requireYieldTool`：强制包含 `yield` 工具
- `taskDepth`：嵌套任务会话的递归深度上下文
- `parentTaskPrefix`：嵌套任务产物的命名前缀
- `bindProcessState`：对代表宿主会话生成的辅助会话设为 `false`（见下文）

对于普通的单智能体嵌入，这些都是可选的。

跟随一个设置实例的进程全局状态——设置效果（主题、请求限制、回退凭据脱敏开关）和发现提供商开关——由每个顶级会话在其自己的 `settings` 上持有，直到它被释放。有多个活动会话时，最新的持有者驱动它，释放会话会将其交还给先前的持有者。具有 `parentTaskPrefix`/`taskDepth` 或 `bindProcessState: false` 的会话从不接管它。独立于持有者，每个会话自己的提供商请求会根据该会话的 `secrets.enabled` 对凭据形态的 token 进行脱敏。

## `createAgentSession()` 返回值

```ts
type CreateAgentSessionResult = {
	session: AgentSession;
	extensionsResult: LoadExtensionsResult;
	setToolUIContext: (uiContext: ExtensionUIContext, hasUI: boolean) => void;
	mcpManager?: MCPManager;
	modelFallbackMessage?: string;
	lspServers?: Array<{
		name: string;
		status: "connecting" | "ready" | "error" | "available";
		fileTypes: string[];
		error?: string;
	}>;
	startBackgroundModelDiscovery?: () => Promise<void>;
	eventBus: EventBus;
	subagentEventBus?: EventBus;
};
```

仅当你的嵌入方提供工具/扩展应调用的 UI 能力时，才使用 `setToolUIContext(...)`。

`subagentEventBus` 在会话树中携带 `task:subagent:*` 可观测性帧。UI 宿主可以在首次绘制后调用 `startBackgroundModelDiscovery()`，以启动缓存感知的在线模型发现。

## 启动性能

`createAgentSession()` 运行两项后台优化，将 I/O 与会话设置的其余部分重叠：

- **模型主机预热。** `prewarmModelConnection(model)`（`packages/ai/src/providers/connection-prewarm.ts`）通过真实请求使用的同一传输（代理、额外 CA、TLS 选项）向模型的 API 源发送无凭据的 `HEAD` 请求，以便下一次请求复用池化套接字，而不必支付 DNS + TCP + TLS 成本。模型一经解析，SDK 就会触发它，与会话设置重叠；交互式 UI 在空闲时（第一帧、模型变更、输入）重复执行，并按每个源每 30 秒最多一次进行节流。第一方 Anthropic 会预先解析其官方端点，并探测 Claude Code 的 `/api/hello`；其他每个模型只会预热其上一次推理请求实际到达的源，因此分发时重写（Copilot 套餐主机、`MOONSHOT_BASE_URL`、区域主机）永远不会被猜测，且首次请求前不会预热任何内容。源必须是提供商自己的端点（其捆绑的基础 URL 主机或 KDL `endpoint-hosts` 条目）：自定义 `models.yml` 提供商、路由到网关的内置提供商 ID，以及 `ANTHROPIC_BASE_URL`/Foundry 网关永远不会被探测。失败会被静默跳过。适用于所有模式（interactive、print、RPC、ACP）。
- **有条件 LSP 预热。** 启动 LSP 服务器（由 `discoverStartupLspServers(cwd)` 返回的那些）仅当以下条件**全部**成立时才预热：
   - 会话选项启用了 LSP 集成且 `lsp.enabled` 为 `true`，**且**
   - `options.hasUI === true`（交互式 TUI），**且**
   - `lsp.lazy` 设置已禁用（其默认为 `true`）。

   启用 `lsp.lazy`（默认）时，启动时根本不会启动语言服务器；每个服务器在首次使用时冷启动，即当智能体调用 `lsp` 工具，或编辑/写入触及扩展名匹配服务器 `fileTypes` 的文件时。Print / 脚本 / RPC / ACP 调用（`hasUI=false`）无论该设置如何都会跳过预热：它们不渲染预热状态指示器，且通常在语言服务器稳定前就已完成，因此预热它们只会与 LLM 流消费者并发消耗 CPU 解析大型 `initialize` 响应，并抖动感知延迟。真正需要 LSP 服务器的工具仍会通过 `getOrCreateClient()` 按需启动一个——只是跳过了*启动*预热。在惰性模式下，`CreateAgentSessionResult` 中的 `lspServers` 字段对 UI 会话仍会填充——已识别的服务器会被发现（不启动进程），并报告状态为 `"available"`，以便欢迎屏幕和 `/status` 可以列出它们；当 LSP 集成或 `lsp.enabled` 被禁用，或 `hasUI` 为 false 时，它为 `undefined`。在会话中途关闭 `lsp.lazy`（通过 `/settings` 或任何 `settings.set()`/reload）会为这些服务器运行一次相同的预热，原地更新其状态并发出通常的 `lsp:startup` 事件。

## 最小受控嵌入示例

```ts
import {
	createAgentSession,
	discoverAuthStorage,
	ModelRegistry,
	SessionManager,
	Settings,
} from "@oh-my-pi/pi-coding-agent";

const authStorage = await discoverAuthStorage();
const modelRegistry = new ModelRegistry(authStorage);
await modelRegistry.refresh();

const settings = Settings.isolated({
	"compaction.enabled": true,
	"retry.enabled": true,
});

const { session } = await createAgentSession({
	authStorage,
	modelRegistry,
	settings,
	sessionManager: SessionManager.inMemory(),
	toolNames: ["read", "grep", "glob", "edit", "write"],
	restrictToolNames: true,
	enableMCP: false,
	enableLsp: true,
});

session.subscribe(event => {
	if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
		process.stdout.write(event.assistantMessageEvent.delta);
	}
});

await session.prompt("Find all TODO comments in this repo and propose fixes.");
await session.dispose();
```
