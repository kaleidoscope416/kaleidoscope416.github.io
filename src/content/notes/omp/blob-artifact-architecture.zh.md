---
title: "Blob 与产物存储架构"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/blob-artifact-architecture'
published: true
---

本文档描述 coding-agent 如何将会话 JSONL 之外的大型/二进制负载存储起来，被截断的工具输出如何持久化，以及内部 URL（`local://N.log` 溢出、`agent://`）如何解析回已存储的数据。

## 为什么存在两个存储系统

运行时针对不同的数据形态使用两种不同的持久化机制：

- **内容寻址 blob**（`blob:sha256:<hash>`）：全局存储，用于从持久化的会话条目中外部化图像 base64 负载、保留的图像/帧归档、生成图像结果，以及提供商的图像数据 URL。
- **会话作用域产物**（`<sessionFile-without-.jsonl>/` 下的文件）：每会话文本文件，用于子智能体输出，并在 `local/` 子目录（会话的 `local://` 根）中用于完整工具输出（溢出文件）。

它们被有意分开：

- blob 存储通过内容哈希优化去重和稳定引用，
- 产物存储通过本地 ID 优化追加式会话工具以及人工/工具检索。

## 存储边界与磁盘布局

### Blob 存储边界（全局）

`SessionManager` 构造 `BlobStore(getBlobsDir())`，因此 blob 文件位于共享的全局 blob 目录中，而不是会话文件夹。

Blob 文件命名：

- 文件路径：`<blobsDir>/<sha256-hex>`
- 规范文件没有扩展名；当提供有效扩展名（图像 MIME 类型）时，一个带类型的 sidecar `<sha256-hex>.<ext>` 会被硬链接或复制到它旁边，以便操作系统打开器能够检测类型
- 条目中存储的引用字符串：`blob:sha256:<sha256-hex>`，其中哈希必须恰好是 64 个小写十六进制字符

含义：

- 跨会话的同一二进制内容解析为同一哈希/路径，
- 写入在内容层面是幂等的，
- blob 的寿命可以超过任何单个会话文件。

## 产物边界（会话本地）

`ArtifactManager` 从会话文件路径推导产物目录：

- 会话文件：`.../<timestamp>_<sessionId>.jsonl`
- 产物目录：`.../<timestamp>_<sessionId>/`（去掉 `.jsonl`）

产物类型位于此目录中：

- 溢出文件（被截断的工具输出、带 shape/spotlight 的原始内容、shake 占位符、最小化的 bash 原始输出、异步作业输出）：`<session-dir>/local/` 中的 `<numericId>.log`，即会话的 `local://` 根，作为 `local://<numericId>.log` 读取
- 子智能体输出文件：`<outputId>.md`（用于 `agent://`），直接位于会话目录中
- 子智能体会话 JSONL sidecar：当任务执行收到产物目录时的 `<outputId>.jsonl`

溢出根是 `resolveLocalRoot()`：`<session-dir>/local`，但对于 180+ 字符的 Windows 路径，回退到 `$TMPDIR/omp-local/<sessionId>`。没有会话文件的会话（`--no-session`）会溢出到磁盘上的 `$TMPDIR/omp-local/<sessionId>`；不存在内存中的产物。

子智能体采用父级的 `ArtifactManager`；父级和子智能体树共享一个 `local://` 根和一个数字溢出 ID 空间。

## ID 与名称分配方案

### Blob ID：内容哈希

`BlobStore.put()` / `putSync()` 对给定字节计算 SHA-256 并返回：

- `hash`：十六进制摘要，
- `path`：`<blobsDir>/<hash>`，
- `displayPath`：当提供了扩展名时为 `<blobsDir>/<hash>.<ext>`，否则为规范路径，
- `ref`：`blob:sha256:<hash>`。

不使用会话本地计数器。

### 产物 ID：会话本地单调整数

`ArtifactManager` 会惰性创建 `local://` 根，并在首次分配时扫描现有 `<N>.log` 文件以找到最大数字 ID，设置 `nextId = max + 1`。并发的首次分配共享同一个初始化 promise，因此它们不能重新播种计数器并分配重复项。

分配行为：

- 文件格式：`{id}.log`（名称中不含工具类型；传给 `allocateOutputArtifact()` 的工具类型会被忽略）
- ID 是连续字符串（`"0"`、`"1"`、...）
- 每个 id 的文件在内容写入前以独占方式（`wx`）认领，因此模型在 `local://` 根写入的 `7.log` 会被跳过，永远不会被覆盖；溢出根与智能体自己的 `local://` 写入共享
- 恢复不会覆盖现有溢出文件，因为扫描发生在分配之前

如果根不存在，初始化会创建它，分配从 `0` 开始。

`ArtifactManager.save()` 使用 `writeArtifact()`：写入临时同级文件，验证字节数、文件大小和可读性，然后原子发布。失败会移除临时文件并保留现有目标。

溢出文件是普通的 `local://` 文件：可写、可列出，并像那里的任何其他文件一样完成。对任何 `local://` 文件的按行分页读取会获得完整的页预算（`SchemeSpec.unspilledPages`）。

### 智能体输出 ID（`agent://`）

`AgentOutputManager` 根据请求的名称分配 ID，清理为 `A-Za-z0-9_-`（清理后为空则生成一个），首次使用时按原样使用，只有在重复时才加后缀（`-2`、`-3`、…）；重复项查找不区分字母大小写。嵌套输出使用点限定的父级前缀（例如 `Parent.Child`）。初始化会扫描 `.md` 输出和 `.jsonl` 子会话文件，以便恢复时不会覆盖任一种；嵌套管理器扫描其父级子项的文件夹（父级会话文件去掉 `.jsonl`）。advisor 转录词干和 pinned-HUD 切换哨兵是保留的；对于没有父级前缀的 ID，会话文件夹中的每个固定条目（`local`、`btw-history`、`annotation-drafts`、`blobs`、`changes`、`mcp`、`url-search`，列于 `session/artifacts-dir-entries.ts`）也是保留的。没有父级前缀的 ID 还永远不会占用 Windows 设备名，如 `CON` 或 `NUL`，无论大小写（`@oh-my-pi/pi-utils` 中的 `isWindowsReservedBasename`）；这样的请求会得到一个带编号的 ID，例如 `CON-2`。

## 持久化数据流

### 1) 会话条目持久化重写路径

在写入会话条目之前——无论是增量追加（`#appendToSessionFile`）还是全文件重写（`#rewriteSynchronously` / `#rewriteAtomically`）——`SessionManager` 会通过 `#lineFor()` 序列化它，该函数在截断管道上运行 `prepareEntryForPersistence()`。

关键行为：

1. **大型字符串截断**：超过 500,000 字符的普通字符串会被截断并附加 `"[Session persistence truncated large content]"`。签名块、签名字段、脱敏/加密推理、Anthropic 服务器工具历史、Anthropic 压缩载体，以及 `preserveData.openaiRemoteCompaction` 下的 OpenAI 远程压缩项都会原样保留，以供有效的提供商重放。OpenAI 豁免覆盖类型为 `compaction` 或 `compaction_summary` 且 `encrypted_content` 非空的 `compactionItem` 和 `replacementHistory` 项，不覆盖普通压缩摘要或形状相同的工具结果对象。
2. **重复/瞬态字段剥离**：`jsonlEvents` 会被移除。原生提供商负载已覆盖的 OpenAI Responses 思考签名会从持久化副本中省略，渲染输出已溢出到产物的 MCP `structuredContent` 也会省略。内存中的条目保持完整。
3. **图像外部化到 blob**：
   - `content` 中的图像块、`images[]` 中的图像负载、snapcompact 的 `frames[]` 以及 `image_generation_call.result`，在还不是 blob 引用且 base64 长度至少达到阈值（`BLOB_EXTERNALIZE_THRESHOLD = 1024`）时会外部化，
   - 提供商风格的 `image_url` 数据 URL 在以 `data:image/` 开头并包含 `;base64,` 时会外部化，
   - 图像块 `data` 存储为解码后的二进制字节，
   - 提供商数据 URL 存储为原始 UTF-8 数据 URL 字符串，
   - 持久化值会替换为 `blob:sha256:<hash>`。

这会保持会话 JSONL 紧凑，同时保留可恢复性。

### 2) 会话加载再水化路径

打开会话（`setSessionFile`）时，在迁移之后，`SessionManager` 会运行 `resolveBlobRefsInEntries()`。

对于具有 `blob:sha256:<hash>` 的持久化图像块/图像负载、生成图像结果以及提供商 `image_url` 字段：

- 从 blob 存储读取 blob 字节，
- 将图像块字节转换回 base64，
- 将提供商 `image_url` blob 转换回原始字符串，
- 修改内存中的条目字段以供运行时消费者使用。

Snapcompact 保留的帧在急切加载时仍为 blob 引用。上下文重建会检查存储的字节大小，并只解析帧预算保留的帧；缺失的帧会被丢弃，而不是作为存储引用发送给提供商。

如果 blob 缺失：

- 图像块解析会记录警告，并在内存中保留原始 `blob:sha256:` 引用字符串，
- 提供商 `image_url` 解析会记录警告并保留原始引用字符串，
- 加载继续。

### 3) 工具输出溢出/截断路径

`OutputSink` 为 bash/python/ssh 及相关执行器提供流式输出支持。

行为：

1. 每个块都会用 `sanitizeWithOptionalSixelPassthrough(..., sanitizeText)` 清理，并追加到内存记账中。
2. 可选的实时 `onChunk` 会接收清理后的列上限前块，如果配置了则会进行节流。
3. 按行的列上限或调用方提供的有界 `inline` 表示可以缩短面向 LLM 的缓冲区；随后产物镜像会保留完整的已清理流。回车进度更新会被规范化为行边界，并折叠拆分的 CRLF。
4. 当内存中的尾部缓冲区将超过溢出阈值（`DEFAULT_MAX_BYTES`，50KB）时，sink 会将输出标记为已截断，并在有产物路径可用时开始产物镜像。
5. 如果打开了文件 sink，它会先写入当前缓冲区，然后写入所有排队/随后的已清理块。
6. 内存缓冲区会被裁剪到尾部窗口，或在配置了保留头部时裁剪为头部 + 省略标记 + 尾部。
7. `dump()` 会完成捕获，并仅在没有观察到产物 I/O 失败时返回 `artifactId`。`artifactError` 记录第一个失败的操作（`open`、`write`、`flush` 或 `end`），而不持久化原始文件系统错误文本。

实际效果：

- UI/工具返回显示有界输出，
- 完整的已清理输出（最大到产物上限）保留在溢出文件中，并在文件支持的产物镜像成功时引用为 `local://<id>.log`。

如果产物 I/O 失败，sink 会停止进一步捕获尝试，保留现有的有界内联输出，并且仍会关闭其写入器。工具的执行结果不变；其输出元数据和终端警告会说明完整输出未被完整保存，而不会将不完整的产物宣传为完整恢复来源。`dump()` 和 `dispose()` 共享完成状态，因此并发最终化不能在异步写入或关闭失败落定之前发布成功。失败的捕获不会重试。sink 将产物文件限制在 `artifactMaxBytes`（默认 16 MiB；工具执行器传入 `tools.artifactMaxBytes`，其中 `0` = 无上限）：它保留一个头部窗口（`artifactHeadBytes`，默认 3 MiB，但最多为上限的一半）加一个滚动尾部，二者由 `ARTIFACT TRUNCATED` 通知连接。当上限丢弃字节时，`dump()` 会将其报告为 `artifactElidedBytes`，并且输出通知会将 `local://<id>.log` 标记为头部/尾部样本，而不是完整输出。

捕获警告也会在后台作业投递、`wait` 恢复、非消费性的 `read proc://<id>` 检查、取消以及对话记录重建中保留。捕获失败属于单个作业，而不是聚合报告。过大的恢复快照可以持久化完整的带注释报告，包括健康作业的结果，并将其宣传为“完整报告”，而不是完整原始命令日志。每个源捕获警告在面向模型的文本中出现一次，并各自在其实时或重建的终端行中出现一次。单个不完整的捕获仍不会被重新溢出并宣传为完整的原始输出。

对话记录重建还会从历史的每作业字段中读取捕获错误。当没有作业指出其来源时，会保留历史聚合警告；当某一行已携带相同失败时，不会重复。

## URL 访问模型

### `blob:` 引用

`blob:sha256:<hash>` 是会话条目负载内的持久化引用，而不是路由器处理的内部 URL 方案。`SessionManager` 在加载时解析它。格式错误的后缀会被 `parseBlobRef()` 在任何路径拼接之前拒绝，记录日志并保持不变，而不会从 blob 目录读取。

### `local://<id>.log`（溢出）

溢出文件没有自己的方案：`local://<id>.log` 由普通 `LocalProtocolHandler` 在会话的 `local://` 根上处理（见 `src/internal-urls/local-root.ts`）：

- id 是文件名的一部分，因此通常的 `local://` 规则适用（在 `local://` 列出、补全、`write`、如 `:1-30` 和 `:raw:1-3000` 的选择器）
- 解析固定到调用会话的根，不会跨已注册会话搜索
- 除 `read` 之外，消费者对整个资源的解析上限为 1 MiB（`LOCAL_TEXT_RESOURCE_MAX_BYTES`）；更大的文件会返回一个通知，指向有界的 `read` 选择器或文件系统路径处理

`locate` 会返回底层文件路径，任意大小都不加载其字节；`read`、搜索和 bash URL 文件系统都通过它进行。内嵌 shell 会挂载 `local://` 根，这覆盖溢出文件；没有按 id 的挂载。

失败行为：

- 没有可用会话时：抛出 `No session - local:// unavailable`，
- 缺失的溢出文件读起来就像任何缺失的 `local://` 文件：`Local file not found: local://<id>.log`。

旧会话的 `artifact://N` 链接不会被迁移，且不再解析。`omp stats` 仍能识别旧会话中记录的 `artifact://N` 读取。

### `agent://<id>`

由 `AgentProtocolHandler` 在已注册的活动会话产物目录和 `<artifactsDir>/<id>.md` 上处理：

- `agent://<id>` 返回 markdown 文本；嵌套子智能体输出使用点分 id（`agent://Parent.Child` 读取 `Parent.Child.md`）
- 当调用会话文件可用时，解析会刷新持久化的 agent-roster 引用，并在进程全局注册表目录之前搜索该根会话的产物目录
- `write agent://<id>` 在 IRC 可用时发送对等消息；`agent://all` 是主智能体专用的只写广播（子智能体拒绝），不是输出文件
- `write agent://<id>/model` 选择允许的任务智能体类型所配置的模型，包括用户标记的类型，如 `m1`。添加可选的努力后缀（`task:high`）。`write agent://<id>/effort` 仅更改当前模型的努力级别（`high`、`auto` 等）。两者仅作用于调用智能体或其同一实例中活动的直接子级。它们会报告所应用的选取，将不支持的努力级别钳制到可行的级别，并且不会更改用户默认值。
- 读取时的斜杠路径是 JSON 提取：`agent://<id>/<key>/<index>/…` 遍历对象键和数组索引（`agent://Parent.Child/reports/0/data`）
- 提取会在存在时读取 `<id>.json` sidecar，否则解析 `<id>.md`；它要求有效的 JSON 并返回 `application/json`（字符串叶子作为 `text/markdown` 散文返回）
- 尚未有 `<id>.md` 但已在 agent 注册表中的 id（注册表 `write agent://<id>` 投递到的那个）会解析为进度文档而不是错误：智能体的状态、到目前为止每个已接受的 `yield` 负载（包括非终止部分），以及其最新助手文本，从活动会话或保留的会话文件读取。一旦 `<id>.md` 存在，它优先。对此类 id 进行 JSON 路径提取会抛出 `Output <id> is not published yet`

失败行为：

- 如果没有注册任何产物目录且该 id 不是已注册智能体：抛出 `No session - agent outputs unavailable`，
- 如果存在已注册目录但磁盘上都不存在且该 id 不是已注册智能体：抛出 `No artifacts directory found`，
- 未知 id 会抛出 `Not found: <id>`，后面最多跟五个相近 id（`Did you mean: …`，与 `.md` 输出 id 和已注册智能体进行模糊匹配），或者在没有任何相近项时指向 `history://`。

读取工具集成：

- `read` 支持对非提取类内部 URL 读取使用行范围和 raw 选择器
- 对 `agent://` JSON 路径提取会拒绝行选择器；提取会直接返回，不进行分页

## 恢复、分叉与移动语义

### 恢复

- `ArtifactManager` 会在首次分配时扫描 `local://` 根中现有的 `{id}.log` 文件一次，并继续编号。
- `AgentOutputManager` 会扫描现有 `.md` 和子 `.jsonl` ID，并继续名称后缀编号。
- `SessionManager` 在加载时将 blob 引用再水化为 base64/数据 URL。

### 分叉

`SessionManager.fork()` 创建一个新的会话文件，具有新的会话 ID 和 `parentSession` 链接，然后返回旧/新文件路径。产物复制由 `AgentSession.fork()` 处理：

- 首先刷新当前会话，
- 尝试将旧产物目录（包括溢出文件）递归复制到新产物目录，
- 允许旧目录缺失，
- 非 ENOENT 的复制错误会作为警告记录，分叉仍会完成。

分叉后的 ID 影响：

- 如果复制成功，新会话中的产物计数器会在新 `ArtifactManager` 首次扫描时，从复制的最大 ID 之后继续，
- 如果复制失败/被跳过，新会话产物 ID 从 `0` 开始。

分叉后的 Blob 影响：

- blob 是全局的且内容寻址，因此不需要复制 blob 目录。

### 移动到新 cwd

`SessionManager.moveTo()` 将会话文件和产物目录都重命名到新的默认会话目录，并在后续步骤失败时进行回滚。这会在重定位会话作用域的同时保留产物身份。

当目标产物目录已经存在时——例如一个会话返回某个项目，而某个子进程仍在向旧的产物路径写入——目录会被递归合并。名称已被占用的条目，或 spill ID（`local/<id>.log`）已被占用的条目，会留在源目录；移动失败也会被搁置并记录日志。任何复制都不会被覆盖或重新编号。合并式移动不会通过将目录重命名回来而回滚；只有会话文件的移动会回滚。跨设备重定位使用复制/移除回退方案。

## 失败处理与回退路径

| 情况                                                      | 行为                                                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 图像块再水化期间缺少 blob 文件                            | 发出警告并在内存中保留 `blob:sha256:` 引用字符串                                                         |
| 提供商 `image_url` 再水化期间缺少 blob 文件               | 发出警告并在内存中保留 `blob:sha256:` 引用字符串                                                         |
| 通过 `BlobStore.get` 读取 blob 遇到 ENOENT                | 返回 `null`                                                                                              |
| `local://` 根缺失（`ArtifactManager.listFiles`）          | 返回空列表（分配可以重新开始）                                                                           |
| `local://` 没有会话                                       | 抛出 `No session - local:// unavailable`                                                                 |
| 没有已注册产物目录（`agent://`）                          | 抛出 `No session - agent outputs unavailable`                                                            |
| 已注册产物目录在磁盘上缺失                                | 抛出明确的 `No artifacts directory found`                                                                |
| 找不到溢出文件（`local://<id>.log`）                      | 抛出 `Local file not found`                                                                              |
| 整个 `local://` 解析超过 1 MiB                            | 返回通知；基于 `locate` 的读取和搜索仍可用                                                                |
| OutputSink 产物写入器初始化失败                           | 仅以有界内存输出继续                                                                                     |
| 没有会话文件的会话（`saveArtifact`）                      | 溢出到磁盘上的 `$TMPDIR/omp-local/<sessionId>`                                                            |
| 移动目标处产物目录已存在                                  | 合并目录；名称或产物 id 已被占用的条目留在源目录并记录（warn）                                           |

## 二进制 blob 外部化与文本输出产物

- **Blob 外部化**用于持久化会话条目内容中的图像负载和提供商图像数据 URL；它将 JSONL 中的内联负载字符串替换为稳定的内容引用。
- **产物**是用于执行输出和子智能体输出的纯文本文件；溢出文件通过会话本地 ID 作为 `local://<id>.log` 寻址，子智能体输出通过 `agent://` 访问。

这两个系统仅间接相交：两者都减少会话 JSONL 膨胀，但它们具有不同的身份、生命周期和检索路径。

## 实现文件

- [`src/session/blob-store.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/blob-store.ts) — blob 引用格式、哈希、put/get、外部化/解析辅助函数。
- [`src/session/artifacts.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/artifacts.ts) — `local://` 根中的溢出存储，以及数字溢出 ID/路径分配。
- [`src/internal-urls/local-root.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/local-root.ts) — 会话的 `local://` 根（以及因此其溢出文件）所在的位置。
- [`packages/coding-agent/src/tools/streaming-output.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/tools/streaming-output.ts) — `OutputSink` 截断/溢出到文件行为及摘要元数据。
- [`src/session/session-manager.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-manager.ts) — `BlobStore`/`ArtifactManager` 构造、持久化转换和 blob 再水化调用点，会话分叉/移动交互。
- [`src/session/session-persistence.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-persistence.ts) — `prepareEntryForPersistence()`：大字符串截断、瞬态字段剥离和同步图像 blob 外部化。
- [`src/session/session-loader.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-loader.ts) — `resolveBlobRefsInEntries()`：加载时将 blob 引用再水化为 base64 / 数据 URL。
- [`src/session/agent-session.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/agent-session.ts) — 交互式分叉期间的产物目录复制。
- [`src/internal-urls/local-protocol.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/local-protocol.ts) — `local://` 解析器，也服务于溢出文件。
- [`src/internal-urls/agent-protocol.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/agent-protocol.ts) — `agent://` 解析器 + JSON 提取。
- [`src/internal-urls/router.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/internal-urls/router.ts) — 内部 URL 路由器装配。
- [`src/task/output-manager.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/task/output-manager.ts) — 用于 `agent://` 的会话作用域智能体输出 ID 分配。
- [`src/task/executor.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/task/executor.ts) — 子智能体输出产物写入（`<id>.md`）和会话 JSONL sidecar。
