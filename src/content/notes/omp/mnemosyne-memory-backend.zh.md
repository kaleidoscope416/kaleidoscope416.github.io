---
title: "Mnemopi 记忆后端"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/mnemosyne-memory-backend'
published: true
---

omp 可以使用 `@oh-my-pi/pi-mnemopi` 作为本地长期记忆后端。

设置：

```yaml
memory:
   backend: mnemopi
```

示例：

```yaml
memory:
   backend: mnemopi
mnemopi:
   scoping: per-project-tagged
```

启用此后端后，编码智能体会：

1. 根据所配置的 bank 作用域打开一个或多个本地 Mnemopi SQLite 数据库。
2. 在会话的首次模型轮次中将相关记忆召回至一个 `<memories>` 块，并且如果召回是从 `agent_start` 监听器发起的，则刷新基础提示。
3. 在 agent 轮次结束后将已完成的对话轮次保留到保留 bank 中，频率不超过 `mnemopi.retainEveryNTurns`。
4. 当压缩向记忆后端请求 `preCompactionContext` 时，将召回的记忆添加为额外的压缩上下文。
5. 通过共享记忆后端接口使用常规的 `/memory view`、`/memory stats`、`/memory diagnose`、`/memory clear` 和 `/memory enqueue` 命令。

召回的记忆是背景上下文，而非指令。当它们冲突时，当前用户消息和工具输出优先。

## 智能体工具

选择 Mnemopi 会使以下工具可被发现：

- `recall` — 在作用域内的记忆中搜索。结果是预览，包含记忆 ID。
- `retain` — 显式存储持久事实。
- `reflect` — 在召回的记忆之间综合出一个答案。
- `memory_edit` — 按 ID 对可编辑记忆执行 `update`、`forget` 或 `invalidate`。事实表行是只读的。

在替换召回结果之前，请使用 `read memory://<memory-id>` 读取其完整内容和元数据；截断的召回预览不是安全的更新负载。当 `autolearn.enabled: true` 时，可选的 `learn` 工具也能够保留到 Mnemopi 中。

首轮召回是转录历史的一部分，并作为 `memory_recall` 条目存储在会话文件中。恢复、切换到或分叉会话会原样发送该块，而不是再次召回，因此系统提示（以及基于它构建的提供方提示缓存）在跨进程时保持不变。如果某条召回的记忆此后被删除、失效、过期，或其召回预览发生变化（包括通过 `/memory clear` 或 `memory_edit`），从提示开始的下一轮会携带一条一次性隐藏提示，列出发生变化的内容；原始块不会被重写。在上下文重置后、从不同的记忆数据库，以及在编辑首次提示的分支上，会话会重新召回。即使记忆已从存储中删除，召回的文本仍保留在会话文件中。

## 设置

| 设置                        | 默认值            | 描述                                                                                                                                                                                                                                                                                                   |
| ------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `memory.backend`               | `off`              | 设为 `mnemopi` 以启用此后端。                                                                                                                                                                                                                                                                      |
| `mnemopi.dbPath`               | agent 记忆目录 | 可选的 SQLite 数据库路径。开头的 `~` 表示主目录。                                                                                                                                                                                                                                           |
| `mnemopi.bank`                 | 未设置              | 传递给 `Mnemopi` 的可选共享 bank 基础名称；编码智能体包装器根据 `mnemopi.scoping` 从此基础派生作用域。未设置 → 共享 bank `default`；按项目模式从工作目录 basename 加上其绝对路径的稳定哈希派生项目 bank。                        |
| `mnemopi.scoping`              | `per-project`      | 记忆可见性模式：`global` = 一个共享 bank，`per-project` = 隔离的项目记忆，`per-project-tagged` = 项目本地写入加全局召回可见性。                                                                                                                                       |
| `mnemopi.autoRecall`           | `true`             | 在会话首轮召回记忆。                                                                                                                                                                                                                                                                 |
| `mnemopi.recallRelevance`      | `off`              | 询问 `judge` 角色，注入预算显示的每条记忆是否与任务相关，丢弃任何未回答 `relevant` 的结果（包括 `uncertain`）。`auto` 仅在使用原生后端时进行判断，`on` 对任何模型都进行判断（设备端判断器可能在 10 秒内只回答其中一部分）。检查失败时不注入任何内容。        |
| `mnemopi.autoRetain`           | `true`             | 自动保留已完成的轮次。                                                                                                                                                                                                                                                                         |
| `mnemopi.polyphonicRecall`     | `false`            | 通过倒数排名将标准排序与向量、图、事实和时间声音融合，使情景图中链接的记忆（通过 `mnemopi.proactiveLinking` 或整合）或通过整合提取的事实浮出水面，而无需关键词匹配。设置 `MNEMOPI_POLYPHONIC_RECALL` 时其覆盖此项。 |
| `mnemopi.enhancedRecall`       | `false`            | 按查询缓存召回结果，最多 5 分钟。条目按每个召回选项（limit、facts、channel、time、bank）为键，相似查询只会复用选项完全相同的条目，对 bank 的任何写入都会清除缓存。设置 `MNEMOPI_ENHANCED_RECALL` 时其覆盖此项。                         |
| `mnemopi.proactiveLinking`     | `false`            | 将新记忆摄入情景图，并在存储时将它们链接到相关实体/记忆；设置 `MNEMOPI_PROACTIVE_LINKING` 时其覆盖此项。                                                                                                                                                    |
| `mnemopi.retainEveryNTurns`    | `4`                | 自动保留写入之间的最小用户轮次数。                                                                                                                                                                                                                                                           |
| `mnemopi.recallLimit`          | `8`                | 提示块中召回记忆的最大数量。                                                                                                                                                                                                                                                                |
| `mnemopi.recallContextTurns`   | `3`                | 召回查询中包含的先前以用户为界的轮次数量。                                                                                                                                                                                                                                                          |
| `mnemopi.recallMaxQueryChars`  | `4000`             | 组合后的召回查询最大长度。                                                                                                                                                                                                                                                                         |
| `mnemopi.injectionTokenLimit`  | `5000`             | 记忆提示注入的近似 token 预算。                                                                                                                                                                                                                                                         |
| `mnemopi.debug`                | `false`            | 启用后端失败的调试日志记录。                                                                                                                                                                                                                                                                    |
| `mnemopi.noEmbeddings`         | `false`            | 向 `Mnemopi` 传递 `noEmbeddings` 并强制仅使用 FTS 召回。                                                                                                                                                                                                                                                   |
| `mnemopi.embeddingVariant`     | `en`               | 本地嵌入模型变体：`en` = `BAAI/bge-base-en-v1.5`（768d），`multilingual` = `intfloat/multilingual-e5-large`（1024d）。`mnemopi.embeddingModel`/`MNEMOPI_EMBEDDING_MODEL` 可覆盖它；更改它会在下次可写启动时重建已存储的嵌入。                                           |
| `mnemopi.embeddingModel`       | 变体默认值    | 显式嵌入模型 id；覆盖 `mnemopi.embeddingVariant`。优先级：此设置 > `MNEMOPI_EMBEDDING_MODEL` 环境变量 > 变体默认值；空白或 `null` 设置视为未设置。                                                                                                                     |
| `mnemopi.embeddingApiUrl`      | 环境/默认        | 传递给 `Mnemopi` 的 OpenAI 兼容嵌入端点。                                                                                                                                                                                                                                                     |
| `mnemopi.embeddingApiKey`      | 环境/默认        | 传递给 `Mnemopi` 的嵌入 API 密钥；环境变量名会解析为其值。                                                                                                                                                                                                                                                    |
| `mnemopi.embeddingQueryPrefix` | 未设置              | 在嵌入前预加到召回查询的文本，用于指令微调的嵌入器（Qwen3-Embedding、E5）。已存储的记忆保持不变进行嵌入。未设置时应用 `MNEMOPI_EMBEDDING_QUERY_PREFIX`。                                                                                                        |
| `mnemopi.embeddingInputType`   | `false`            | 在嵌入 API 请求中发送 `input_type`：召回查询为 `query`，已存储记忆为 `passage`。NVIDIA NIM 非对称嵌入器（NeMo Retriever、`nv-embedqa-*`）会拒绝不带它的请求。                                                                                                        |
| `mnemopi.denseMinCosine`       | 未设置              | 一条记忆要算作仅向量召回命中所需的余弦值。未设置 → Qwen3 和 Harrier 嵌入器为 `0.5`，其他为 `0.65`。未设置时应用 `MNEMOPI_DENSE_MIN_COSINE`；此设置优先于它。非有限值和非正值会被忽略；大于 1 的有限值上限为 `1`。                                                                                      |
| `mnemopi.llmMode`              | `smol`             | `smol` 解析 `memory` 模型角色及其重试链；`remote` 使用下方设置；`none` 禁用 LLM 调用。                                                                                                                                                                                     |
| `mnemopi.llmBaseUrl`           | 环境/默认        | 用于 `llmMode: remote` 的 OpenAI 兼容 LLM 端点。                                                                                                                                                                                                                                                         |
| `mnemopi.llmApiKey`            | 环境/默认        | 用于 `llmMode: remote` 的 LLM API 密钥；环境变量名会解析为其值。                                                                                                                                                                                                                        |
| `mnemopi.llmModel`             | 环境/默认        | 用于 `llmMode: remote` 的 LLM 模型 id。                                                                                                                                                                                                                                                                           |

当嵌入模型发生变化时，bank 会在打开时重建其已存储的嵌入。bank 会先用新模型嵌入整个语料库，并在每个批次成功后才会替换已存储的嵌入，因此缺失的密钥、无法访问的端点或被拒绝的请求都不会擦除旧嵌入；下次打开时会再次尝试。嵌入 API 请求最多携带 `MNEMOPI_EMBEDDING_BATCH_SIZE` 段文本（默认 `64`）；当提供方的限制更低时请将其设为该限制，例如 DashScope 为 `10`。

失败的嵌入 API 请求（密钥被拒、未知模型、缺少 `input_type`、超时）会显示会话警告并附带提供方的响应，每个端点、模型和状态只显示一次；打印模式会将其写入 stderr。在请求成功之前，召回仍可仅靠关键词工作。

## 作用域

编码智能体包装器在底层 `Mnemopi` 包之上应用作用域：

- `global` 使用一个共享 bank 进行召回和写入。
- `per-project` 写入到并仅从由当前工作目录派生的 bank 召回——其 basename 加上其绝对路径的稳定哈希，与周围的 git 布局无关。
- `per-project-tagged` 写入项目本地 bank，并从项目本地 bank 和共享全局 bank 两者召回，重复的召回结果会被合并。

在 `global` 和 `per-project-tagged` 下，`retain` 和 `learn` 工具还接受 `scope: "global"`，它将条目或经验教训写入共享 bank，以便每个项目都能召回它。在 `per-project` 下不提供该选项，因为没有 bank 会被每个项目召回。

非全局模式还会召回旧版同级 bank，其工作记忆行的 `metadata.cwd` 都携带当前绝对 cwd；混合 cwd、空、损坏或不可读的 bank 会被排除。启动时最多探测 64 个额外的 bank 目录。新写入仍使用当前项目 bank。

项目加全局的组合行为位于包装器中。`@oh-my-pi/pi-mnemopi` 包本身仍直接暴露 bank 和构造函数选项，包括用于选择 bank 名称的 `bank`。除共享 bank 之外的项目本地 bank 以由 Mnemopi 的 `BankManager` 管理的同级 bank 数据库形式存储。

## 召回预览与整行读取

召回结果携带截断的内容预览，而非完整行。内容长于预览上限时，会截断到该行的头部，或者当该行的另一段匹配更多查询词时，截断到该段周围的窗口；每个截断端都用 `…` 标记。结果还会设置 `truncated: true` 和 `full_length`（原始字符数），因此调用方无需解析标记即可检测截断。上限由 `RecallOptions.contentPreviewChars` 决定（默认 `500`；`0` 禁用截断）。

完整行始终可以通过读取 `memory://<memory-id>` 访问，它会解析实时的工作记忆或情景记忆行，并在一个简短的 YAML frontmatter 头（`id`、`bank`、`store`、`memory_type`、时间戳、`importance`、`veracity`、`session_id`、`metadata`）之后返回其完整内容。编码智能体面向模型的提示要求在任何 `memory_edit update` 之前执行此读取，因为 `update` 会整体替换内容，否则会丢弃截断预览中未见到的尾部。

保留写入一个无标记的转录投影：当宿主在存储的转录旁提供 `embedText` 覆盖时，该投影用于嵌入、工作记忆 FTS 索引（`COALESCE(embed_text, content)`）和重建再嵌入，因此存储转录中的保留协议标记不会污染向量和全文召回。

## 召回排序权重

召回会将每条记忆的分数乘以一个基于其已存储 `veracity` 标签的权重，对于情景记忆，还会乘以一个基于其降级层级的权重。每个权重在每次召回时都从其环境变量读取：

| 变量                  | 默认值 | 适用于                                                                                                             |
| ------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| `MNEMOPI_STATED_WEIGHT`   | `1.0`   | `veracity: stated`，即编码智能体的显式记忆保存（扩展 `memory.save` API）写入的标签             |
| `MNEMOPI_UNKNOWN_WEIGHT`  | `0.8`   | `veracity: unknown`，即编码智能体的自动转录保留写入的标签，以及任何未指定标签的写入 |
| `MNEMOPI_INFERRED_WEIGHT` | `0.7`   | `veracity: inferred`                                                                                                   |
| `MNEMOPI_IMPORTED_WEIGHT` | `0.6`   | `veracity: imported`                                                                                                   |
| `MNEMOPI_TOOL_WEIGHT`     | `0.5`   | `veracity: tool`，即编码智能体的 `retain` 和 `learn` 工具写入的标签                                            |
| `MNEMOPI_TIER1_WEIGHT`    | `1.0`   | 降级层级为 1 的情景记忆                                                                                |
| `MNEMOPI_TIER2_WEIGHT`    | `0.85`  | 降级层级为 2 的情景记忆                                                                                |
| `MNEMOPI_TIER3_WEIGHT`    | `0.7`   | 降级层级为 3 或更高的情景记忆                                                                      |

睡眠整合会将工作记忆的标签带到它生成的情景记忆上。

标签为 `true` 或 `likely_true` 的记忆始终权重为 `1.0`，`false` 权重为 `0`。启用 `mnemopi.polyphonicRecall` 时，这些权重排列标准排序，而标准排序随即成为融合后的 `hybrid` 声音；向量、图、事实和时间声音不应用这些权重。

## LLM 与嵌入

FTS 和嵌入路径使用以下设置。`llmMode: smol` 解析 `memory` 角色及其配置的重试链，在调用时获取凭据。未设置时，该角色会先复用 `tiny`，然后使用快速（`smol`）默认值。它同时支持本地推理和在线模型。`llmMode: remote` 使用 OpenAI 兼容端点设置；`llmMode: none` 禁用 LLM 调用。如果无法解析出可用的模型或凭据，Mnemopi 会在没有 LLM 支持工作的情况下继续。旧版 `providers.memoryModel` 设置会迁移到 `memory` 角色中。

仅 FTS：

```yaml
memory:
   backend: mnemopi
mnemopi:
   noEmbeddings: true
```

等价的构造函数形式：

```ts
new Mnemopi({ noEmbeddings: true });
```

远程嵌入：

```yaml
mnemopi:
   embeddingModel: text-embedding-3-small
   embeddingApiUrl: https://api.openai.com/v1
   embeddingApiKey: ${OPENAI_API_KEY}
```

等价的构造函数形式：

```ts
new Mnemopi({
	embeddingModel: "text-embedding-3-small",
	embeddingApiUrl: "https://api.openai.com/v1",
	embeddingApiKey,
});
```

非对称嵌入器对搜索查询的嵌入与其应找到的文本不同。指令微调模型接受查询前缀；NVIDIA NIM 检索器接受 `input_type`：

```yaml
mnemopi:
   embeddingModel: Qwen/Qwen3-Embedding-8B
   embeddingApiUrl: https://your-endpoint/v1
   embeddingQueryPrefix: "Instruct: Given a question, retrieve stored memories that answer it\nQuery: "
```

```yaml
mnemopi:
   embeddingModel: nvidia/nv-embedqa-e5-v5
   embeddingApiUrl: https://integrate.api.nvidia.com/v1
   embeddingInputType: true
```

`embeddingQueryPrefix` 仅更改召回查询。切换 `embeddingInputType` 不会重新嵌入已存储的记忆；需要它的 NIM 检索器从未存储过不带它的向量。

远程 LLM：

```yaml
mnemopi:
   llmMode: remote
   llmBaseUrl: https://api.openai.com/v1
   llmApiKey: ${OPENAI_API_KEY}
   llmModel: gpt-4.1-mini
```

等价的构造函数形式：

```ts
new Mnemopi({ llm: { baseUrl, apiKey, model } });
new Mnemopi({ llmBaseUrl: baseUrl, llmApiKey: apiKey, llmModel: model });
```

用于轮换 OAuth token 的动态函数 LLM：

```ts
new Mnemopi({
	llm: async (prompt, opts) => {
		const token = await getFreshOauthToken();
		return await completeWithPiAi(prompt, {
			token,
			maxTokens: opts?.maxTokens,
			temperature: opts?.temperature,
		});
	},
});
```

受管记忆角色 LLM：

```yaml
mnemopi:
   llmMode: smol
```

编码智能体会解析 `memory` 角色并传递一个动态完成函数，以便每次 Mnemopi LLM 调用都能在调用时获取当前提供方凭据并尝试该角色的回退候选：

```ts
new Mnemopi({
	llm: async (prompt, opts) => completeMemoryRoleWithCurrentAuth(prompt, opts),
});
```

## 运行说明

- 默认共享数据库位于 agent 记忆目录下的 `mnemopi/mnemopi.db`；项目作用域 bank 使用该 Mnemopi 目录下的同级数据库路径。
- `/memory clear` 会删除活动配置下的每个作用域内 Mnemopi SQLite 数据库及辅助的 WAL/SHM 文件。
- `/memory enqueue` 强制保留当前会话、刷新待处理的事实提取，并为符合条件的工作记忆行运行 Mnemopi 睡眠/整合。
- 当 Mnemopi 后端处于活动状态时，`/memory stats` 和 `/memory diagnose` 会渲染后端特定的 bank 统计/诊断信息。
- 子代理不拥有独立的 Mnemopi 保留循环；当父级 Mnemopi 状态存在时，它们会共享父级状态，否则保持惰性。
- 在主后端启动时，符合条件的工作记忆行会在首次写入可能通过 TTL 将其裁剪之前，跨拥有的 bank 进行提升。提升失败会被记录，但不会禁用后端。
- 后端启动是尽力而为的。如果数据库/模型初始化失败，会话会在 Mnemopi 保持惰性的情况下继续并记录警告；记忆工具随后会报告后端尚未初始化。
- 本地嵌入模型每台机器只加载一次，而不是每个会话一次：每个（模型、fastembed 缓存目录）对由一个分离的 `omp mnemopi embed <model>` 服务器提供，该服务器拥有 `~/.omp/run/mnemopi/` 下的 IPC 端点（日志在其旁边）。第一个需要它的 omp 进程会启动它；其他进程则连接。推理在该服务器的私有 `onnxruntime` 子进程中运行。服务器在没有请求 15 分钟后退出，释放模型的内存，并在另一个版本的 omp 进程连接时被替换。稳态下耗时超过 2 分钟的嵌入会失败，服务器会终止并重新生成其推理子进程。

## 关闭与持久性

正常的交互式和打印模式退出使用一条刻意比 `/memory enqueue` 更轻的路径：

1. 主状态保留当前转录，并禁用新的事实提取。
2. 它刷新已经进行中的提取，但不运行按会话睡眠或完整的跨会话提升。
3. 只有在排空完成后，它才会关闭拥有的 SQLite bank 句柄；进程在状态销毁后断开其嵌入服务器连接，因为排空仍可能需要嵌入。服务器会继续为其他会话运行（并完成已在进行中的模型下载），直到空闲退出。

共享的子代理状态不拥有也不关闭共享 bank；父状态负责最终保留、刷新和句柄关闭。

交互式和打印模式退出给此排空 1.5 秒。如果预算耗尽，关闭过程会将进行中的排空分离，并安排在它完成时关闭句柄，而不是让写入与已关闭的数据库竞速。进程可能先退出。已写入的工作记忆行保持持久，但最后几轮的提升或嵌入可能仍不完整；此前在 agent 结束时执行的轮次保留不受影响。

`/memory enqueue` 是显式的更强持久性边界：它强制保留、刷新待处理提取，并在拥有的 bank 上运行完整的睡眠/整合。它不会绕过 Mnemopi 的年龄门槛：`sleepAllSessions` 选择早于 `Math.floor(workingMemoryTtlHours / 2)` 小时（默认 24 小时 TTL 下为 12 小时）的未整合工作记忆行。因此，立即 enqueue 后，较新的行仍留在工作记忆中。请在退出前使用该命令强制保留并刷新待处理工作，或在超过年龄门槛后使用它来提升符合条件的行；正常关闭不会提升它们。
