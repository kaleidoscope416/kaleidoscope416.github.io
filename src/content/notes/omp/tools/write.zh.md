---
title: "write"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/write'
published: true
---

> 创建或覆盖文件、可写内部资源、归档条目、SQLite 行，或合并冲突解决方案。

## 源码

- 入口：`packages/coding-agent/src/tools/write.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/write.md`
- 关键协作者：
   - `packages/utils/src/ar`（`@oh-my-pi/pi-utils/ar`）— 归档选择器解析、成员加载与序列化；write 工具提供原子临时文件/重命名边界。
   - `packages/coding-agent/src/tools/sqlite-reader.ts` — 检测 SQLite 路径并执行行插入/更新/删除。
   - `packages/coding-agent/src/tools/conflict-detect.ts` / `conflict-uri.ts` — 注册/验证冲突区域、展开侧标记，并通过内部 URL 处理器解析写入。
   - `packages/coding-agent/src/internal-urls/router.ts` — 内置内部资源及其写入语义。
   - `packages/coding-agent/src/lsp/writethrough.ts` — 写入时格式化与诊断 writethrough。
   - `packages/coding-agent/src/tools/auto-generated-guard.ts` — 阻止覆盖生成的文件。
   - `packages/coding-agent/src/tools/plan-mode-guard.ts` — 解析路径并执行 plan 模式写入策略。

## 输入

| 字段      | 类型     | 必填                      | 说明                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------- | -------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path`    | `string` | 是                        | 目标路径。普通路径写入文件。可写内部 URL 委托给其处理器。`archive.ext:inner/path` 写入归档条目，支持 `.zip` 及 ZIP 格式别名（`.jar`、`.war`、`.ear`、`.apk`、…）、`.tar`、`.tar.gz`/`.tgz`、`.tar.zst`/`.tzst` 或 `.asar`。`db.sqlite:table` 插入一行；`db.sqlite:table:key` 更新/删除一行。`conflict://<id>` 解决已注册的冲突，`conflict://*` 执行批量解决。复制来的 `[path#TAG]` 包装会被接受并移除。 |
| `content` | `string` | 是                        | 完整的替换文件/归档/内部资源内容、冲突替换内容，或 SQLite 行 payload。对 `/kill` 忽略。SQLite 非删除写入必须能解析为 JSON5 对象；空内容或仅空白内容会删除带键的行。                                                                                                                                                                                                                                                                                                                                                                                                           |

示例：

```text
path: "src/config.json"
content: "{\n  \"enabled\": true\n}\n"
```

```text
path: "fixtures/archive.zip:templates/email.txt"
content: "hello\n"
```

```text
path: "data/app.sqlite:users:42"
content: "{name: 'Ada', active: true}"
```

## 输出

一次性结果。

- 成功时总是返回至少一个文本块。
   - 普通文件写入：`Successfully wrote <bytes> bytes to <relative-path>`（最终格式化内容的 UTF-8 字节长度；ACP bridge 回执计算的是提交的内容）。
   - 内部 URL 写入：存在时使用处理器提供的回执/状态文本；否则为 `Successfully wrote <bytes> bytes to <url>`。由文件支持的 URL 写入（`local://`、`vault://`）也写明 URL，绝不写后备路径。
   - 归档写入：`Successfully wrote <bytes> bytes to <relative-archive-path>:<entry-path>`（UTF-8 成员内容大小）。
   - SQLite 写入：以下之一 `Inserted row into <table>`、`Updated row '<key>' in <table>`、`No row updated ...`、`Deleted row ...`、`No row deleted ...`。
   - 冲突解决：特定于冲突的成功文本，适用时带新鲜的 hashline 快照头。批量解决可能在某些文件成功而其他文件失败后返回 `isError: true`。
- 执行期间，`onUpdate` 可能发出 `Writing <bytes> bytes to <path>...`，使用 UTF-8 字节长度。
- 如果 hashline 前缀是从 `read` 输出复制并首先被剥离，第一个文本块会得到一条额外说明。
- 在 hashline 显示模式下，普通文件写入（包括 ACP bridge 写入）和冲突解决会前置一个新的 `[<relative-path>#TAG]` 头（由文件支持的 URL 写入为 `[<url>#TAG]`）。该快照没有已见行来源信息：带锚点的编辑仍需要读取其锚定行。批量冲突解决会附加一个 `Snapshots:` 块，每个成功写入的文件列出一个头。
- 当启用 LSP diagnostics-on-write 时，普通文件写入还可能返回 `details.diagnostics` 以及 `details.meta.diagnostics`；当 shebang 文件获得执行位时返回 `details.madeExecutable`。
- 普通/归档/单个冲突结果在由文件支持时会设置 `details.resolvedPath`。SQLite 写入还会通过 `sourcePath(...)` 设置 `details.meta.source`。由处理器拥有的 URL 写入保留处理器细节（例如 `details.proc`）；通用处理器回执使用空 details。

## 流程

1. `WriteTool.execute()` 会解包复制来的 `[path#TAG]` 参数，并从内部 URL 剥离有效的读取选择器，使写入与读取指向同一资源。可写 URL 上格式错误/范围选择器会被拒绝。
2. 该 schema 要求每个目标都提供 `content`，包括会忽略它的 `proc://<id>/kill`：否则严格模式的提供方会把可选的 `content` 声明为可空，模型便会发送 `null`。Plan 模式允许协调写入、回复和 `local://` 沙盒草稿；其他目标在变更前被拒绝。Hashline 显示前缀会从文本 payload 中剥离，但消息、进程输入、设置和冲突指令原样到达其处理器。
3. 它验证类似 URI 的目标。未知方案会失败，而不是变成局部文件名；如需刻意创建类似 URI 的 POSIX 文件名，请前缀 `./`。
4. 如果 `path` 是其处理器暴露 `write` 的内部 URL，工具会委托给它。`local://` 会落到会话本地的文件系统路径。
5. `conflict://...` 就是这些由处理器拥有的写入之一，由 `ConflictProtocolHandler` 和 `tools/conflict-uri.ts` 实现。诸如 `conflict://<id>/ours` 的作用域读取是只读的；可写冲突 URI 省略作用域。已注册标记在替换前会重新验证。
6. 它调用 `#resolveArchiveWritePath()`。候选归档文件按最长优先检查；当都不存在时，使用最短候选归档路径来创建新的容器。
7. 归档写入调用 `enforcePlanModeWrite(..., { op: exists ? "update" : "create" })`，然后调用 `#writeArchiveEntry()`。
   - 父目录会递归创建。
   - 现有条目通过 `readArchiveEntries()` 加载，目标在条目映射中被替换，然后 `writeArchive()` 序列化完整替换。
   - 对缺失的、形似选择器的成员进行空写入会被拒绝。用不完整的读取投影替换现有文本成员也会被拒绝。
   - 替换会写入同级临时路径，然后重命名覆盖目标。现有归档符号链接会先解析，以便更新目标而不是替换符号链接。
   - ZIP 格式别名保持 ZIP。`.tar.gz`/`.tgz` 选择 tar gzip 压缩，`.tar.zst`/`.tzst` 选择 zstd；`.asar` 容器通过同一临界区重写。只读格式（`.7z`、`.rar`、…）会被拒绝。
8. 如果不是归档，它会尝试 SQLite 候选。现有的非 SQLite 文件会抑制 SQLite 解释；既不是常规文件也不是目录的候选（FIFO、设备、socket）在读取 SQLite 头之前被拒绝。
9. SQLite 写入调用 `enforcePlanModeWrite(..., { op: "update" })`，然后调用 `#writeSqliteRow()`。
   - 数据库必须已存在。
   - 它以 `{ create: false, strict: true }` 和 `PRAGMA busy_timeout = 3000` 打开 Bun SQLite。
   - 带行键的仅空白 `content` 会删除一行。
   - 非空 `content` 使用 `Bun.JSON5.parse()` 解析，必须是对象，并路由到插入/更新辅助函数。
   - 连接在 `finally` 中关闭。
10. 否则它将 `path` 当作普通文件系统文件。

- 它会拒绝高置信度误分派的读取目标：一个缺失的、形似选择器且内容为空的文件名，或一个缺失的以分号连接的、由选择器路径组成的列表。现有字面路径优先；非空内容是对单个刻意形似选择器的文件名的逃生舱。
- Plan 模式策略和路径解析在变更前运行。既不是常规文件也不是目录的现有目标（包括通过符号链接）会被拒绝；现有常规文件随后通过生成文件防护，该防护会在主线程打开并读取文件头，若目标为前述非常规目标可能永久阻塞。
- 如果提交的内容以 OMP 读取截断提示结尾且覆盖范围小于当前源，覆盖会被拒绝；缺失目标也会被拒绝，因为新文件将是不完整的副本。这也适用于文本处理器拥有的资源。
- 可用时首先尝试 ACP bridge 的 `writeTextFile`；否则由会话 writethrough 写入内容。LSP 设置可能对写入进行格式化、同步和诊断。
- 当写入后（格式化后）内容以 `#!` 开头且不是 `#![` 时，在这些字节落盘后添加执行位（`mode | 0o111`、`chmod a+x`）——在 ACP `writeTextFile` 之后，或在 writethrough 中 `textDocument/didSave` 和 LSP 诊断之前（在结果中返回或稍后送达）。

11. 工具返回文本以及可选的诊断、可执行或解析路径元数据。

## 模式 / 变体

### 普通文件路径

- 目标是既不解析为归档选择器、也不解析为现有或新的 SQLite 选择器的任意路径。
- 现有文件会被覆盖。
- `write.ts` 在该路径上不调用 `fs.mkdir()`；显式创建父目录只存在于归档分支，但 `Bun.write()` 本身会为普通文件写入创建缺失的父目录。

示例：

```text
path: "tmp/output.txt"
content: "hello\n"
```

### 归档条目写入

- 选择器语法：`archive.ext:inner/path`。
- 支持的扩展名：`.zip` 及 ZIP 格式别名（`.jar`、`.war`、`.ear`、`.apk` 以及其他 zip 系列扩展名）、`.tar`、`.tar.gz`/`.tgz`、`.tar.zst`/`.tzst` 和 `.asar`。
- 内部路径规范化为 `/`，去除空段和 `.` 段，拒绝 `..`，并拒绝以 `/` 结尾的目录目标。
- 在替换一个条目后，通过临时文件与重命名重写整个归档。
- 需要时为归档文件创建父目录。

示例：

```text
path: "build/assets.tar.gz:css/app.css"
content: "body { color: black; }\n"
```

### SQLite 表插入

- 选择器语法：`db.sqlite:table`。
- `content` 必须能解析为 JSON5 对象。
- 允许空对象，并会变成 `INSERT INTO <table> DEFAULT VALUES`。
- SQLite 写入拒绝查询参数。

示例：

```text
path: "data/app.db:users"
content: "{name: 'Ada', active: true}"
```

### SQLite 行更新 / 删除

- 选择器语法：`db.sqlite:table:key`。
- 非空 `content` 更新该行。
- 空内容或仅空白 `content` 删除该行。
- 行查找在存在时使用单列主键，包括在 `WITHOUT ROWID` 表上。否则回退到 `rowid`。复合主键和不可用的 rowid 回退会被拒绝。

更新示例：

```text
path: "data/app.sqlite:users:42"
content: "{email: 'ada@example.com'}"
```

删除示例：

```text
path: "data/app.sqlite:users:42"
content: ""
```

### 可写内部资源

- `agent://<id>` 配合非空 `content` 会向该 peer 发送消息（投递回执文本）；`agent://all` 向可见的活 peer 广播；只有 main agent 可以广播，子代理的 `agent://all` 写入会失败并返回一个报错，提示改用直接消息。此写入已获读取批准，在消息功能可用时允许在 plan 模式中进行。`agent://` 读取仍是输出工件。
- `agent://<id>?progress` 将消息标记为针对该 peer 所请求之事的确认或进度说明：它不回答也不提问，因此该 peer 的 `wait` 会继续阻塞以等待真正的回复，即之后的任意普通消息。它不会唤醒中继轮次。`agent://all?progress` 会被拒绝。
- `proc://<id>` 将 `content` 发送到服务 stdin（除非已以换行结尾，否则追加 Enter）；空内容发送 Enter，绝不取消。`write({ path: "proc://<id>/kill", content: "" })` 取消一个作业或由一个子代理拥有的 agent，或停止一个服务；`content` 被忽略。`proc://<id>/mode` 要求 `content` 为 `persist` 或 `session` 来切换持久化，或为 `detached` 以不使用 PTY 重启并持久保留到 broker 之外。Proc 写入需要 exec 审批。stdin 和 `/mode` 写入在 plan 模式中被阻止；`/kill` 在其中被允许。Proc 读取不消耗作业投递。`/kill` 和 `/mode` 是只写的。
- 带有 `write` 钩子的已注册内部处理器拥有其资源语义（例如 `cfg://`、`agent://`、`proc://`）。由文件支持的方案（`local://`、`vault://`）没有钩子：路由器定位目标文件（`local://` 位于会话本地工件沙盒中，`vault://` 位于 vault 根目录下），写入走普通文件路径。
- 未知的类似 URI 的方案会被拒绝，以防止静默创建本地文件。仅当该文件名是有意为之，才使用 `./scheme://...`。
- 已注册的只读方案（无写入策略：`skill://`、`history://`、…）会在审批关卡被拒绝（`<scheme>:// URLs are read-only`），不会提示；`edit` 和 `ast_edit` 目标也会以相同方式被拒绝。写入、编辑或 bash URL 目标上的尾随行选择器（`local://notes.md:5`）会被拒绝而不是丢弃；只有 `:raw`/`:conflicts` 会被剥离。

### 合并冲突解决

- 读取 `<file>:conflicts`（或暴露标记的读取窗口）以注册会话稳定的 id。`conflict://<N>` 仅替换该已记录标记块，并针对文件重新验证它。复制的相邻上下文若会在块外重复行，则会被裁剪，并附带回执说明。
- 在行动之前，`conflict://<N>` 会针对实时标记块重新检查其文件的已注册 id（`conflict://*` 重新检查每个已注册文件）。未变化的块在行偏移时保留其 id；变化或消失的块（中止合并、重置、外部解决、文件删除）会被退役，同一行上的不同块会获得新的 id。检查以最大已注册块为内存上界流式读取文件，因此也覆盖超过发现字节上限的块。`:conflicts` 读取会退役其文件的过期 id，但在被截断的扫描之后除外。
- 完全等于 `@ours`、`@theirs`、`@base` 或 `@both` 的行会展开为记录的侧（`@both` 是先 ours 后 theirs）。`@base` 要求有 diff3 base。其他内容是字面量。
- `conflict://*` 配合普通内容会对每个已注册冲突应用相同的替换/标记展开。逐 id 指令内容（如 `1: @ours\n2: @theirs`）仅解决列出的 id；每个非空指令行必须使用一个侧标记，且 id 不得重复。
- 批量处理对每个文件是全有或全无，自底向上应用。其他文件仍可成功；跨文件部分成功返回 `isError: true`，而全部失败的轮次会抛出异常。成功的 id 会失效，失败文件的 id 保持注册以便重试。
- 在标记仍存在时，冲突写入绕过 LSP 格式化/诊断；不同但相同的块仍可分别寻址。
- `/ours`、`/theirs` 和 `/base` URI 作用域是只读的。读取行选择器不改变写入指令语法。

## 副作用

- 文件系统
   - 创建或覆盖普通文件。
   - 写入条目时，通过同级临时文件与重命名原子地重写整个归档文件。
   - 显式为归档文件创建父目录；普通文件后端也支持缺失的父目录。
   - 修改现有 SQLite 数据库；绝不创建新 SQLite DB。
   - 为 `conflict://...` 写入解决文件中的冲突标记。
   - 在文件系统支持 chmod 时，在收集 LSP 诊断之前，对最终内容以 `#!`（而非 `#![`）开头的普通文件写入添加执行位（`mode | 0o111`、`chmod a+x`）。
- 子进程 / 原生绑定
   - 通过 `bun:sqlite` 使用 Bun SQLite 绑定。
   - 使用 `packages/utils/src/ar` 中的统一归档工具：tar 序列化以及压缩 tar 的 gzip/zstd 框架、基于 `node:zlib` 的 ZIP DEFLATE 框架，以及 ASAR 编码器。
   - 可能通过 `packages/coding-agent/src/lsp/index.ts` 与配置的 LSP 服务器通信。
- 会话状态
   - 在变更目标前强制执行 plan 模式写入限制。
   - 更新普通文件和冲突解决的文件变更/快照状态；已解决的冲突 id 会失效。
- 后台工作 / 取消
   - 在写入之前，等待（`ctx.toolCall.earlierSettled`）本批次中更早的命令以及更早的针对同一文件或它们无法命名的文件的调用；对不同文件的写入并行运行，批次的最后一个 edit 或 write 会等待所有其他调用，因为其 LSP flush 覆盖了这些文件。
   - 写入主体被 `untilAborted` 包裹；当 LSP writethrough 的内联等待到期时，它可能稍后送达诊断，或在其 `5_000` ms 操作超时之后安排延迟获取；这两种情况都发生在写入最终内容并应用任何 shebang `chmod a+x` 之后。

## 限制与上限

- 普通/内部文件内容除内存处理外没有工具级字节上限。归档读取器默认内存输入上限为 `256 MiB`，每个成员 `64 MiB`。ZIP 输出会为大量条目发出 ZIP64 记录，但成员大小和中央目录/成员偏移仍低于 32 位哨兵值。
- 生成文件防护委托给 `crates/natives/src/edit.rs` 中的 `editAutoGeneratedMessage`，最多读取 `1024` 字节；`crates/edit/src/path_policy.rs` 最多检查 `40` 个头部行。`edit.blockAutoGenerated` 控制该防护。
- SQLite 写入设置 `PRAGMA busy_timeout = 3000`。
- LSP writethrough（`packages/coding-agent/src/lsp/writethrough.ts`）在 `runLspWritethrough()` 中使用 `5_000` ms 操作超时，并可能用 `AbortSignal.timeout(25_000)` 安排延迟诊断。
- Shebang 可执行处理取决于宿主文件系统的 chmod 支持。

## 错误

- 无效的归档子路径会抛出 `ToolError`，消息如：
   - `Archive write path must target a file inside the archive`
   - `Archive write path must target a file, not a directory`
   - `Archive path cannot contain '..'`
- SQLite 路径解析对不支持的形式抛出异常：
   - `SQLite write paths do not support query parameters`
   - `SQLite write path must target a table`
   - `SQLite row writes require a non-empty row key`
- 缺失的 SQLite DB 会体现为 `SQLite database '<path>' not found`。
- SQLite 内容错误包括无效 JSON5、非对象 payload、未知列、非标量值、空更新对象、复合主键以及不可用的 rowid 回退。读取风格的 `?where=` 选择器不是写入的变通方法。
- 现有普通文件如果看起来是生成的，可能被 `assertEditableFile()` 拒绝。
- 既不是常规文件也不是目录的现有普通文件目标和 SQLite 数据库候选会被拒绝，消息为 `Cannot write '<path>': it is a <kind>, not a regular file or directory.` 在进程内打开或读取它们可能永久阻塞（没有写入者的 FIFO、终端）。
- 由文件支持且目标为现有目录的 URL 写入会失败，消息为 `<scheme>:// URL must resolve to a file: <url>`。
- 类似 URI 的未知目标会失败，而不是写入本地文件。
- 对缺失的形似选择器目标以及以分号连接的选择器列表进行空写入会被拒绝，因为这很可能是读/写误分派。
- 会丢弃未看见源内容的不完整读取投影，或由它创建新文件，会被拒绝；请重新读取省略的范围并替换整个文件，或使用 `edit` 进行部分更改。
- 冲突作用域写入是只读的；无效/过期 id、格式错误的批量指令、缺失 `@base` 以及过期的标记位置会暴露 `ToolError`。
- 归档读取/写入失败以及意外的 SQLite 异常会包装为 `ToolError(error.message)`。
- 如果没有匹配的 LSP 服务器，或 LSP 格式化/诊断超时，文件写入仍会完成；诊断可能被省略。

## 注意

- 归档路径检测在 SQLite 检测之前运行。匹配归档选择器的路径绝不会被当作 SQLite。
- 当现有的带 `.sqlite` / `.db` 后缀文件缺少 SQLite magic bytes 时，SQLite 检测会退让；该路径回退为普通文件写入。
- 归档重写使用统一的 `readArchiveEntries()` / `writeArchive()` 边界以及临时文件重命名。字符串成员按 UTF-8 编码。
- 对于现有的归档符号链接，写入器从解析后目标的扩展名推断格式，当该扩展名未知时回退为未压缩 tar；选择器的扩展名不会覆盖这一点。
- 提示词禁止两种常见反模式：对应该使用 `edit` 的日常编辑使用 `write`，以及除非明确请求否则创建 `*.md` / `README` 文件。它还禁止使用 emoji，除非有要求。
- 通用写入回执使用 `Buffer.byteLength(...)` 计算 UTF-8 字节；由处理器拥有的回执定义自己的内容/状态措辞。
- `stripWriteContent()` 仅在会话的文件显示模式启用了 `hashLines` 时移除 hashline 前缀；否则内容原样写入。即便如此，也仅当每个内容行都带有一个前缀且每个数字都比上一行大 1 时才会移除，空行、省略行或头行之后除外（`read` 和 `grep` 对其行编号的方式）；跳变的数字（如十六进制转储地址或日志时间戳）保持原样，跳过行但没有标记的部分视图（edit 预览、`ast_grep` 匹配）也保持原样。`conflict://*` 的逐 id 指令无论哪种情况都能识别复制来的 `LINE:` 前缀之后的指令。
- 该工具具有 `strict = true`、`loadMode = "essential"`，并且只等待其批次中会影响其文件的更早调用后再写入。原生 transcript 视图预览前 8 个内容行。
