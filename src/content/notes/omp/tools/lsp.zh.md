---
title: "lsp"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/lsp'
published: true
---

> 查询语言服务器以获取诊断、导航、符号、重命名、代码操作、能力以及原始请求。

## 源码

- 入口：`packages/coding-agent/src/lsp/tool.ts`（`LspTool`）；`packages/coding-agent/src/lsp/index.ts` 重新导出它。
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/lsp.md`
- 关键协作者：
   - `packages/coding-agent/src/lsp/client.ts` — 客户端进程生命周期与 JSON-RPC
   - `packages/coding-agent/src/lsp/config.ts` — 配置加载、自动检测、服务器选择
   - `packages/coding-agent/src/lsp/lspmux.ts` — 可选的 `lspmux` 命令包装
   - `packages/coding-agent/src/lsp/mux/daemon.ts` — broker 共享的 LSP 传输与私有进程回退
   - `packages/coding-agent/src/lsp/edits.ts` — 应用 `WorkspaceEdit` 与文本编辑；支持回滚安全的引用编辑以及文件系统重命名
   - `packages/coding-agent/src/lsp/servers.ts` — 导航路由、启动发现/预热、重载、只读操作集
   - `packages/coding-agent/src/lsp/diagnostics.ts` — push/pull 诊断的新鲜度、等待预算、位置格式化、引用/符号上限
   - `packages/coding-agent/src/lsp/workspace-diagnostics.ts` — 根标记检测与有界并发的工作区检查器
   - `packages/coding-agent/src/tools/details/lsp.ts` / `packages/coding-agent/src/ui/tools/lsp.tsx` — 结果详情与 TUI 渲染
   - `packages/coding-agent/src/lsp/utils.ts` — 符号解析、格式化、glob 展开
   - `packages/coding-agent/src/lsp/uri.ts` — 文件 URI 转换与以 URI 为键的映射
   - `packages/coding-agent/src/lsp/types.ts` — 工具 schema 与协议类型
   - `packages/coding-agent/src/lsp/clients/index.ts` — 自定义 linter 客户端缓存/工厂
   - `packages/coding-agent/src/lsp/clients/lsp-linter-client.ts` — 基于 LSP 的 linter 适配器
   - `packages/coding-agent/src/lsp/clients/biome-client.ts` — Biome CLI 诊断/格式化适配器
   - `packages/coding-agent/src/lsp/clients/swiftlint-client.ts` — SwiftLint CLI 诊断适配器
   - `packages/coding-agent/src/tools/index.ts` — 工具注册与 `lsp.enabled` 门控
   - `packages/coding-agent/src/tools/tool-timeouts.ts` — 超时默认值与钳制
   - `packages/coding-agent/src/lsp/defaults.json` — 用于自动检测的内置服务器定义

## 输入

| 字段      | 类型        | 必填 | 说明                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | ----------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `action`   | string enum | Yes      | `diagnostics`、`definition`、`references`、`hover`、`symbols`、`rename`、`rename_file`、`code_actions`、`type_definition`、`implementation`、`status`、`reload`、`capabilities`、`request` 之一。                                                                                                                                                                                |
| `file`     | string      | No       | 文件路径；对于 `diagnostics` 也可以是 glob；工作区形式使用 `"*"`；对于 `rename_file` 这是源路径。                                                                                                                                                                                                                                                               |
| `line`     | number      | No       | 基于位置的操作所用的从 1 开始的行号。在单文件操作路径上默认为 `1`。                                                                                                                                                                                                                                                                                 |
| `symbol`   | string      | No       | 用于在 `line` 上解析列的文本；裸标识符要求标识符边界，其他文本作为子串匹配。优先精确匹配大小写，然后不区分大小写匹配。支持 `name#N` 出现次数选择器；`N` 从 1 开始，默认为 `1`。在面向能感知项目的服务器上，对 `definition`/`references`/`rename` 给定 `line` 时必填。 |
| `query`    | string      | No       | 工作区符号查询、代码操作选择器/过滤器，或 `action=request` 时的 LSP 方法名。                                                                                                                                                                                                                                                                                     |
| `new_name` | string      | No       | `rename` 和 `rename_file` 必填。                                                                                                                                                                                                                                                                                                                                          |
| `apply`    | boolean     | No       | 对于 `rename`/`rename_file`，除非显式设为 `false` 否则应用。对于 `code_actions`，除非显式设为 `true` 否则仅列出。                                                                                                                                                                                                                                                                   |
| `timeout`  | number      | No       | 秒数；schema 接受 `5..300`。同时设置调用截止时间与能感知项目的诊断等待时间，提高或降低默认值（调用 `max(20, lsp.requestTimeout)`，等待 `lsp.requestTimeout`）。`resolveLspTimeouts()` 先应用正的 `tools.maxTimeout` 上限，再应用工具的 `5..300` 范围（因此 5 秒下限仍优先于更低的全局上限）。  |
| `payload`  | string      | No       | `action=request` 的 JSON 字符串；覆盖自动构建的参数。                                                                                                                                                                                                                                                                                                                    |

## 输出

- 单次 `AgentToolResult`；`content` 始终是一个文本块：`[{ type: "text", text: string }]`。
- `details` 是 `LspToolDetails`：`action`、`success`、可选的 `serverName`、可选的原始 `request`。
- 诸如 `No definition found` 的空导航/符号查找结果会额外标记 `useless: true`，以便压缩时可能省略它们；干净的诊断结果会保留作为验证证据。
- 没有流式更新、产物 URI 或后台作业。内联 TUI 渲染器合并调用与结果，添加能感知 action 的格式化，并支持折叠/展开视图。
- 该工具是可发现的，而非急切加载。只读操作（`diagnostics`、导航、hover、符号、`status`、`capabilities`）请求读取批准；`rename`、`rename_file`、`code_actions`、`reload` 和 `request` 无论如何都请求写入批准，与 `apply` 无关。
- 许多验证失败会作为普通文本结果返回，并带 `details.success: false`；中止则抛出 `ToolAbortError`。

## 流程

1. `packages/coding-agent/src/tools/index.ts` 注册 `lsp: LspTool.createIf`。仅当 `session.enableLsp !== false` 且 `lsp.enabled`（默认 `true`）都允许时，该工具才存在。带有 `lspReadOnly` 的会话会拒绝 `LSP_READONLY_ACTIONS` 之外的每个操作；受限会话默认两者都让 LSP 处于禁用与只读状态（如果它被显式重新启用）。
2. `packages/coding-agent/src/lsp/tool.ts` 中的 `LspTool.execute()` 使用 `resolveLspTimeouts()` 解析 `timeout` 与 `lsp.requestTimeout` 设置，包括可选的全局 `tools.maxTimeout` 上限，为调用截止时间构建 `AbortSignal.timeout(...)`，并将其与调用方信号组合。
3. `getConfig()` 按 cwd 加载并缓存 `LspConfig`，并在后续调用中复用缓存的配置。工作区 `reload` 是显式的例外：它清除并重建该 cwd 的配置缓存，然后重载新选出的服务器。
4. `packages/coding-agent/src/lsp/config.ts` 中的配置加载会将 `defaults.json` 与来自项目、项目配置目录、用户配置目录、插件根目录/市场元数据以及主目录的 JSON/YAML 覆盖合并。在所有情况下，它会过滤禁用的服务器，并要求匹配的根标记以及可解析的本地/PATH 可执行文件，然后选择一个 TypeScript 服务器。文件名、优先级与服务器字段见 [LSP 配置](/notes/omp/lsp-config/)。
5. 服务器路由使用 `config.ts` 中的 `getServersForFile()` / `getServerForFile()`：先按扩展名或 basename 匹配，然后排序时将主服务器排在 linter 之前。`servers.ts` 中的辅助函数使用 `getLspServersForFile()` / `getLspServerForFile()` 将自定义 `createClient` 适配器从导航/重构路径中过滤掉。
6. `getOrCreateClient()` 按解析后的启动命令、cwd、参数、初始化选项、设置与语言 id 进行缓存。在 `lsp.shared`（SDK 会话中默认 `true`）下，它首先向 broker 管理的项目 mux 请求共享传输；失败则回退到私有的 `ptree.spawn()`。外部 `lspmux` 包装优先于 broker 共享。在会话中途切换 `lsp.shared` 只适用于之后冷启动的服务器；已经运行的客户端保留其传输。客户端启动消息读取器，发送 `initialize`，存储能力，并发送 `initialized`。
   如果初始化超时，错误会指出解析出的可执行文件，omp 会停止失败的启动器及其子进程。只有完成握手的共享服务器才会保持热状态供复用。
7. `client.ts` 中的消息读取器解析 LSP 帧，解析挂起的请求，缓存 `publishDiagnostics`，跟踪用于项目加载完成的 `$/progress` token，应答 `workspace/configuration`，处理动态能力注册，并通过 `applyWorkspaceEditWithLsp()` 应用 `workspace/applyEdit`。
8. 语义化的单文件操作与具体文件的原始请求在查询前调用 `reconcileFileFromDisk()`：未打开的文件会被打开；外部已更改的文件会发送 `didChange` 并丢弃过期的诊断。`definition`、`type_definition`、`implementation`、`references`、`hover`、`code_actions` 和 `rename` 还会在请求前、任何项目加载等待之后调用 `reconcileOpenFilesFromDisk()`，以便其他所有已打开文档也与磁盘一致；无法再读取的已打开文档会使 `rename` 和已应用的代码操作失败，并对其他操作关闭该文档。打开、协调与刷新文档以及解析符号列时，会拒绝非普通文件（FIFO、设备、套接字）而不是读取它们；返回的位置中的非普通文件会像缺失文件一样列出但不带上下文行。在途的 OMP 写入不会被协调回较旧的磁盘内容。列解析在目标行上使用 `utils.ts` 中的 `resolveSymbolColumn()`，并遵循 `#N` 出现次数选择器。
   在文档首次 `didOpen` 之前，`client.ts` 中的 `ensureWorkspaceFolder()` 会查找文件的检出目录（解析符号链接后，找持有 `.git` 的最近祖先）。当该检出目录不是持有会话 cwd 的检出目录（兄弟工作树、嵌套于其任一个的工作树或检出目录）且不包含主目录，并且服务器声明 `workspace.workspaceFolders.changeNotifications` 时，会通过 `workspace/didChangeWorkspaceFolders` 将该检出目录添加一次：待定的项目加载等待会延长（或启动新的等待），且仅在添加之后开始的进度上结束，`workspace/workspaceFolders` 应答会列出它，其下方的已监视文件变更会到达服务器。客户端一次只传递一个添加，因此写入失败只撤销它自己的项目加载等待。不声明该能力的服务器只保留会话根目录。在某个检出目录被添加期间，若服务器以 ContentModified（`-32801`）取消了一个非 `workspace/executeCommand` 的请求，则会在项目加载后、请求超时内重试一次。`diagnostics` 在等待项目加载前添加该检出目录；`rename_file` 在 `workspace/willRenameFiles` 之前用一条通知添加每个源文件与目标文件的检出目录。

   即使服务器不接受文件夹变更，LSP 查询以及编辑/写入穿透也会在另一个检出目录中使用解析后的文档路径。会话检出目录中的文件保留输入的拼写。除非返回的位置或可用的工作区编辑目标指向该检出目录中的另一个文件，否则跨文件操作会在服务器无法将该检出目录接受为工作区文件夹时发出警告。

9. 操作在 `LspTool.execute()` 中通过 `tool.ts` 的专用分支分派：工作区与多服务器分支（`status`、`diagnostics`、`rename_file`、工作区 `symbols`、工作区 `reload`、`capabilities`、`request`）在单文件 switch 之前运行；其他操作共享一次客户端查找。
10.   请求通过 `client.ts` 中的 `sendRequest()` 发出，它分配递增的 JSON-RPC id，安装中止与超时处理，中止时发送 `$/cancelRequest`，并在超时或进程退出时拒绝。
11.   返回的编辑使用 `formatWorkspaceEdit()` 预览，或通过 `applyWorkspaceEditWithLsp()` 应用，后者会更新受影响的存活 LSP 文档。`rename_file` 使用 `applyEditsThenRename()` 完成引用编辑与文件系统移动，然后发送 `workspace/didRenameFiles`。
12.   单文件操作块内的普通失败会变成 `LSP error: ...`；`ToolError` 与中止会重新抛出。许多前置条件失败会返回显式文本而不抛出。

## 模式 / 变体

### 路由与工作区范围

- `file: "*"` 只对 `diagnostics`、`symbols` 和 `reload` 有特殊含义。
- `status` 忽略 `file`。
- 省略 `file` 或为 `"*"` 的 `capabilities` 会检查所有非自定义 LSP 服务器；给定具体文件时则限定为匹配的非自定义服务器。
- 省略 `file` 或为 `"*"` 的 `request` 会选择第一个可用的非自定义 LSP 服务器；给定具体文件时选择该文件的主非 linter 服务器。
- `rename_file` 将 `workspace/willRenameFiles` 与 `workspace/didRenameFiles` 发送给 `getLspServers(config)` 中每个非自定义 LSP 服务器，只要其 `fileTypes` 匹配源、目标或任何枚举出的重命名对——而不仅仅是一个文件范围的服务器。
- 诊断是唯一同时查询普通 LSP 服务器和自定义 linter 客户端（`BiomeClient`、`SwiftLintClient` 或 `LspLinterClient`）的工具操作。

### `diagnostics`

**输入**

- 必填：`file`，除非使用 `file: "*"` 的工作区模式。
- 可选：`timeout`。

**执行**

- `file: "*"`：`runWorkspaceDiagnostics()` 按 Rust → TypeScript → Go → Python 顺序检测每种支持的根标记语言，并最多并发运行两个检查器。对 `Cargo.toml` 运行 `cargo check --message-format=short`，对 `tsconfig.json` 运行 `npx tsc --noEmit`，对 `pyproject.toml` / `pyrightconfig.json` 运行 `pyright`，对 `go.work` / `go.mod` 运行 `go build`。`go.work` 优先于 `go.mod`：它读取 `go work edit -json` 并构建每个 `Use[].DiskPath/...` 模式（回退到 `./...`）；单个模块使用 `./...`。多语言产出包含按语言排序的分节。未知项目会返回受支持标记的提示信息，而不会生成检查器。
- 具体文件或 glob：`resolveDiagnosticTargets()` 将非 glob 视为单个目标，否则将 `Bun.Glob` 展开到 `MAX_GLOB_DIAGNOSTIC_TARGETS`。
- 对每个文件，每个匹配的服务器都会运行：自定义客户端调用 `lint(file)`；真正的 LSP 服务器可选择性地等待项目加载、捕获 `diagnosticsVersion`、`refreshFile()`，然后 `waitForDiagnostics()`。它接受新鲜的 push 诊断（精确文档版本立即接受，否则等待发布的诊断稳定），并在服务器支持 pull 诊断时发出 `textDocument/diagnostic`。没有可用新鲜发布诊断的失败 pull 视为服务器失败，而不是干净结果。
- 结果按 range+message 去重并按严重程度排序。

**输出文本**

- 单目标且至少一个成功服务器未报告问题：`OK`，若其他服务器失败则附带警告。所有服务器都失败会返回 `details.success: false` 与显式失败消息。
- 单目标且有诊断问题：`<summary>:\n<grouped diagnostics>`。
- 批处理/glob 目标：每个文件一个分节，当 glob 超出文件上限时前面加一个截断警告。
- 工作区模式：`Workspace diagnostics (<detected descriptions>):\n<command output>`。成功且无输出的检查器报告 `No issues found`；非零且无输出的结果报告工作区未被验证。

### `definition`

**输入**

- 必填：`file`。
- 可选：`line`、`symbol`、`timeout`。

**执行**

- 发送带 `{ textDocument, position }` 的 `textDocument/definition`。
- 接受 `Location`、`Location[]`、`LocationLink` 或 `LocationLink[]`；`normalizeLocationResult()` 将 `LocationLink` 转换为 `targetSelectionRange ?? targetRange`。
- 在能感知项目的服务器上给定 `line` 时要求 `symbol`（此操作禁用“首个非空白列”的回退）。
- 在请求前等待项目加载。

**输出文本**

- `No definition found` 或 `Found N definition(s):`，后跟 `file:line:col` 以及每个位置上下各一行上下文。

### `type_definition`

使用与 `definition` 相同的位置归一化和输出格式，但发送 `textDocument/typeDefinition` 并报告 `type definition(s)`。与 `definition` 不同，实现在给定 `line` 时不要求显式 `symbol`；没有它时会解析首个非空白列。

### `implementation`

使用与 `definition` 相同的位置归一化和输出格式，但发送 `textDocument/implementation` 并报告 `implementation(s)`。与 `definition` 不同，实现在给定 `line` 时不要求显式 `symbol`；没有它时会解析首个非空白列。

### `references`

**输入**

- 必填：`file`。
- 可选：`line`、`symbol`、`timeout`。

**执行**

- 发送带 `includeDeclaration: true` 的 `textDocument/references`。
- 在能感知项目的服务器上给定 `line` 时要求 `symbol`（此操作禁用“首个非空白列”的回退）。
- 对能感知项目的服务器，当结果为空或唯一命中就是所查询的声明时，最多重试 `REFERENCES_RETRY_COUNT` 次；重试之间会等待项目加载并休眠 `REFERENCES_RETRY_DELAY_MS`。
- 前 `REFERENCE_CONTEXT_LIMIT` 个引用包含周围上下文；其余仅位置。

**输出文本**

- `No references found` 或 `Found N reference(s):`，上下文条目在前，截断时后跟 `... M additional reference(s) shown without context`。

### `hover`

**输入**

- 必填：`file`。
- 可选：`line`、`symbol`、`timeout`。

**执行**

- 发送 `textDocument/hover`。
- `extractHoverText()` 将字符串、markup 内容、marked-string 对象或数组展平为纯文本。

**输出文本**

- `No hover information` 或提取出的 hover 文本。

### `symbols`

**输入**

- 工作区模式：必填 `file: "*"`，加上必填 `query`。当前省略 `file` 会在工作区符号分派之前返回 `Error: file parameter required...`。
- 文档模式：必填 `file`。
- 可选：`timeout`。

**执行**

- 工作区模式将每个非自定义 LSP 服务器的已打开文档与磁盘同步（`reconcileOpenFilesFromDisk()`，关闭任何无法再读取的文档），发送 `workspace/symbol`，用 `filterWorkspaceSymbols()` 后置过滤匹配项，用 `dedupeWorkspaceSymbols()` 去重，然后截断到 `WORKSPACE_SYMBOL_LIMIT`。
- 文档模式向主服务器发送 `textDocument/documentSymbol`。如果第一个项有 `selectionRange`，则格式化层级化的 `DocumentSymbol`；否则格式化扁平的 `SymbolInformation`。

**输出文本**

- 工作区模式：`Found N symbol(s) matching "query":` 加上格式化的 `name @ file:line:col`，超出上限时附带省略行。
- 文档模式：`Symbols in <file>:` 加上层级化或扁平的符号行。

### `rename`

**输入**

- 必填：`file`、`new_name`。
- 可选：`line`、`symbol`、`apply`、`timeout`。

**执行**

- 在能感知项目的服务器上给定 `line` 时要求 `symbol`，然后等待项目加载，发送 `textDocument/rename`，接收一个 `WorkspaceEdit`。
- `apply !== false` 时用 `applyWorkspaceEdit()` 立即应用编辑。
- `apply === false` 时用 `formatWorkspaceEdit()` 渲染预览。

**输出文本**

- `Rename returned no edits`、`Applied rename:` 加上已应用的变更行，或 `Rename preview:` 加上汇总的编辑。

### `rename_file`

**输入**

- 必填：`file` 源路径、`new_name` 目标路径。
- 可选：`apply`、`timeout`。

**执行**

- 解析绝对源路径与目标路径，拒绝相同路径、缺失源、已存在目标、空重命名集，或包含超过 `MAX_RENAME_PAIRS` 个文件的目录。
- `enumerateRenamePairs()` 为文件返回一个 `{oldUri,newUri}` 对，或遍历目录树中的每个普通文件。对于另一个检出目录中的文件，URI 使用解析后的拼写，包括仅存在目标祖先目录的情况；文件系统移动使用提供的路径。
- 将 `{ files: pairs }` 发送给 `workspace/willRenameFiles`，目标为每个 `fileTypes` 匹配受影响路径的非自定义 LSP 服务器；收集返回的 `WorkspaceEdit` 与服务器备注。
- 预览模式（`apply === false`）仅格式化这些编辑。
- 应用模式若任何相关服务器的 `workspace/willRenameFiles` 失败且错误不是“方法未找到”，则拒绝变更。否则它按 URI 合并文本编辑（能感知项目的服务器在重叠时胜出；被丢弃的编辑会得到一条备注），验证所有编辑桶，然后调用 `applyEditsThenRename()`。文件系统移动失败会回滚引用编辑。移动后，对已重命名的已打开文件发送 `textDocument/didClose`，移除它们的 `openFiles` 条目，然后发送 `workspace/didRenameFiles`。

**输出文本**

- 预览：`Rename preview: <file-count label> → <dest>` 加上每个服务器的编辑摘要与可选服务器备注。
- 应用：`Renamed <file-count label> → <dest>` 加上已应用的编辑摘要、文件系统重命名行与可选服务器备注。

### `code_actions`

**输入**

- 必填：`file`。
- 可选：`line`、`symbol`、`query`、`apply`、`timeout`。

**执行**

- 使用已打开 URI 的缓存诊断；当磁盘协调发送了 `didChange` 或因空闲而重新打开了一个已关闭文档时，它首先等待该版本的新鲜诊断（非中止失败时回退到缓存）。为解析位置处的零宽 range 发送 `textDocument/codeAction`。
- 当 `apply !== true` 时，`query` 作为 `context.only: [query]` 传递；这是服务器端的 kind 过滤器。
- 当 `apply === true` 且 `query` 非空时，它是客户端选择器：要么是零基数字索引，要么是 action 标题的不区分大小写子串。
- 当 `apply === true` 但省略 `query` 时，当前实现会落入列表模式且不应用 action。
- 应用 `CodeAction` 使用 `applyCodeAction()`：可选的 `codeAction/resolve`，然后 `applyWorkspaceEdit(edit)`，然后可选的 `workspace/executeCommand`。
- 应用裸 `Command` 仅运行 `workspace/executeCommand`。

**输出文本**

- 列表模式：`N code action(s):` 加上 `index: [kind] title` 行。
- 应用模式成功：`Applied "title":` 加上 `Workspace edit:` 和/或 `Executed command(s):` 分节。
- 应用模式未命中：`No code action matches "query". Available actions:`。
- 应用模式无编辑/命令：`Action "title" has no workspace edit or command to apply`。

### `status`

**输入**

- 无。

**执行**

- 从缓存的 `LspConfig` 读取已配置服务器，并交叉引用 `getActiveClients()`，使每个服务器标记为 `(configured, not started)` 或带其存活客户端状态。
- 调用 `detectLspmux()`，当 `lspmux` 已安装时附加状态文本。

**输出文本**

- `Language servers: <name (configured, not started) | name (<status>)>` 加上一行解释性备注，或 `No language servers configured for this project`，可选后跟 `lspmux: active (multiplexing enabled)` 或 `lspmux: installed but server not running`。

### `reload`

**输入**

- 工作区模式：`file: "*"` 或省略 `file`。
- 单文件模式：必填 `file`。
- 可选：`timeout`。

**执行**

- 工作区模式使按 cwd 的配置缓存失效，从磁盘重新加载配置，停止初始化标识在新配置中缺失的客户端，然后重载每个新配置的非自定义 LSP 服务器。拆除失败会被暴露，而不是静默留下重复的过期客户端继续运行。作为工作区文件夹添加的检出目录会保持添加状态直到客户端退出。
- 单文件模式保留缓存的配置并重载该文件的主服务器。
- 两种模式在启动服务器前都会清除匹配的近期初始化失败记录。对于 rust-analyzer，`reloadServer()` 首先发送 `rust-analyzer/reloadWorkspace`；成功则立即返回，方法未找到则回退，其他错误则向外传播。通用重载会发送携带已配置设置的 `workspace/didChangeConfiguration` 通知，然后刷新已打开文件。若投递失败，则拆除客户端并确认进程退出，以便下次请求冷启动它。共享 mux 的拆除会先发送 mux 重启通知。
- 当 `typescript-language-server` 报告其 TypeScript 分析子进程已退出时，请求会失败而不是返回空结果。两种重载模式都会停止包装器，以便下次请求启动新进程。

**输出文本**

- 每个服务器一行：`Reloaded <server>`、`Restarted <server>` 或 `Failed to reload <server>: ...`；工作区重载可能首先报告因配置被取代而停止的服务器。

### `capabilities`

**输入**

- 可选：`file`、`timeout`。

**执行**

- 给定具体 `file` 时，检查该文件匹配的非自定义服务器。
- 省略 `file` 或为 `"*"` 时，检查每个已配置的非自定义服务器。
- 按需启动服务器，并将 `client.serverCapabilities ?? {}` 作为格式化 JSON 转储。

**输出文本**

- 每个服务器：`<server>:` 后跟缩进的 `capabilities: { ... }`，或 `<server>: failed to start (...)`。

### `request`

**输入**

- 必填：`query` 方法名。
- 可选：`file`、`line`、`symbol`、`payload`、`timeout`。

**执行**

- 选择一个非自定义服务器：文件范围的主服务器，否则为第一个已配置的非自定义服务器。
- 参数构建优先级：
   1. 若存在 `payload`，解析 JSON 并原样使用。
   2. 否则若 `file` 是具体文件且存在 `line`，使用 `resolveSymbolColumn()` 构建 `{ textDocument: { uri }, position: { line: line - 1, character } }`。
   3. 否则若 `file` 是具体文件，构建 `{ textDocument: { uri } }`。
   4. 否则使用 `{}`。
- 当 `file` 是具体文件时，在发送请求前将文件与磁盘协调。

**输出文本**

- 成功：`<server> ← <method>:\n<formatted result>`，其中非字符串结果为 `JSON.stringify(..., null, 2)`，空值变为 `null`。
- 失败：`LSP error from <server> on <method>: ...` 后跟 `  params: <preview>`，回显请求参数（截断到 400 字符）。

## 副作用

- 文件系统
   - 读取配置文件、目标文件与根标记。非普通文件（FIFO、设备、套接字）从不读取：打开、协调、刷新、符号列读取与文本编辑应用都会拒绝它们，位置上下文会跳过它们。
   - 除非服务器配置了 `watchFiles: false`，否则如果服务器声明 `workspace/didChangeWatchedFiles` 动态注册，就会监视服务器注册的文件，使其自身无需运行监视器，并以批量通知报告这些文件的变更（包括在 omp 之外进行的变更）（`lsp/watched-files.ts`）。共享服务器的监视器位于 LSP mux 中，每个服务器一个；私有服务器的监视器位于其客户端中。每个模式的基目录仅当 glob 触及到其直接子项以下时才递归监视；尚不存在的基目录会通过对其最近存在祖先的非递归监视来等待，一旦它出现，其中已有的文件会被报告为创建。VS Code 默认 `files.watcherExclude` 所跳过的基目录下的路径（`node_modules`、`.git/objects`、`.git/subtree-cache`、`.hg/store` 之下的所有内容）不会报告也不会遍历；注册于其内的基目录则正常监视。监视之下出现的目录（创建或移入）其文件会被报告为创建，而消失的目录（移除或移出）会报告该目录本身为已删除，因为其文件没有触发自己的事件；在 Windows 监视中重命名的目录还会报告每个文件的旧路径为已删除。10 秒内重复的创建或删除（事件与重新扫描看到同一文件）只发送一次。仅当基目录或其祖先被创建、移除或重命名时才重新解析被监视的目录。omp 自身已经报告过的变更（其自身写入）在该文件自那以后未变更时不会再次回显。目录检查是异步的，每个路径每轮只 stat 一次。在 Windows 上监视是原生 `DirectoryWatcher`（在独立线程上使用 `ReadDirectoryChangesW`，文件使用 512 KiB 缓冲区的流、网络共享上为 64 KiB，目录使用另一流，以便每个变更说明它是否为目录；每次读取一批；在 JS 线程之外打开；`close()` 不等待挂起的读取被取消）；其他地方是 `fs.watch`。当监视器报告丢失变更时，自其上次投递变更以来被触及的文件会被重新报告（该窗口内的删除不会）；该窗口还涵盖文件系统时钟上次被观察到落后于 omp 时钟的时长，如网络驱动器上那样。在 Linux 上，触及 inotify 的 `max_user_watches`（`ENOSPC`）的递归监视会回退为每目录一个监视，跳过排除的目录并记录不再容纳的目录，而不是丢失整棵树。在已存在目录上以其他方式失败的监视会被记录，并在仍需要时保持关闭，而不会被重新武装。从 Linux 或 macOS 监视中移出的目录在消失后不再知道是目录（每目录回退模式下除外），因此只会报告它们的文件事件。
   - `rename` 和 `code_actions` 可能通过 `applyWorkspaceEdit()` 编辑/创建/删除/重命名文件。
   - `rename_file` 在应用模式下总是重命名磁盘上的源路径。
   - 服务器发起的 `workspace/applyEdit` 请求也会通过 `applyWorkspaceEdit()` 变更文件。
- 网络 / IPC
   - 在 `lsp.shared=true`（默认）下，SDK 会话尝试本地 Unix 套接字或 Windows 命名管道连接到 broker 管理的每项目 LSP mux。若 mux 无法访问或启动，客户端会静默回退到私有子进程。
   - 私有与外部多路复用的服务器通过本地 stdio JSON-RPC 通信；工具本身不发起远程网络请求。
- 子进程 / 原生绑定
   - 私有回退使用 `ptree.spawn()` 生成语言服务器；共享模式向 broker 管理的项目 mux 请求服务器，每个连接一个。已释放的服务器在 mux 运行期间保持热状态最多 5 分钟（`lsp/mux/server.ts` 中的 `SERVER_LINGER_MS`）；mux 是非持久化的 broker 守护进程，因此会在项目最后一个 omp 进程退出后不久停止。在复用已释放服务器之前，mux 会关闭已离开会话的文档并移除它添加的工作区文件夹。
   - 工作区诊断会生成 `cargo`、`npx`、`go` 或 `pyright`。
   - `BiomeClient` 与 `SwiftLintClient` 生成 CLI 工具。
   - 可选的外部 `lspmux` 检测会生成 `lspmux status`；支持的服务器可能通过 `lspmux client` 包装。
- 会话状态（转录、记忆、作业、检查点、注册表）
   - 在 `configCache` 中按 cwd 缓存配置；工作区 `reload` 使该条目失效。
   - 按启动/初始化标识与 cwd 缓存 LSP 客户端，含 `pendingRequests`、`diagnostics`、`openFiles`、`serverCapabilities` 与项目加载状态。传输可能代表共享的 mux 链接而非自有进程。
   - 按 `serverName:cwd` 缓存自定义 linter 客户端。
   - 更新客户端 `lastActivity`；空闲超时清理（默认 15 分钟）由工作区 `idleTimeoutMs` 或 `setIdleTimeout()` 驱动。
   - 当某操作打开、同步、保存、协调或显式刷新已打开文档时，会为其标记 `lastUsedAt`。在发送 `didOpen` 之前，客户端会为 5 分钟未使用的文档发送 `didClose`，以便服务器可以丢弃它们的项目；排队的关闭即使打开器先被取消也会被写入，因此后续使用总是以当前文本的 `didOpen` 重新打开；如果打开器被取消时某个关闭的写入正在进行，则会拆除停止读取 stdin 的服务器。重新打开会接着旧版本继续，且在延迟诊断窗口内，诊断等待会把空发布或版本早于重新打开的发布视为暂定，因为它可能早于关闭。超前于磁盘的 overlay 以及操作中的文档保持打开，而在已监视文件变更或 `reload` 之后刷新每个已打开文档，或在查询或诊断之前同步每个已打开文档，都不算作一次使用。
- 后台工作 / 取消
   - 每个请求都有可中止的超时信号。
   - 中止在途 LSP 请求会发送 `$/cancelRequest`。
   - 后台消息读取器会为每个存活客户端持续存在直到进程退出/关闭。

## 限制与上限

- 工具超时钳制：默认 `20`（当 `lsp.requestTimeout` 更高时提升到该值），最小 `5`，最大 `300` 秒 — `packages/coding-agent/src/tools/tool-timeouts.ts` 中的 `TOOL_TIMEOUTS.lsp` / `resolveLspTimeouts()`。
- `sendRequest()` 首先使用显式提供的请求超时；否则由提供的中止信号拥有截止时间。只有两者都没有的调用才使用 `30_000ms`（`client.ts` 中的 `DEFAULT_REQUEST_TIMEOUT_MS`），因此工具的 `timeout` 不会被静默缩短到 30 秒。
- 预热初始化超时默认：`5_000ms` — `packages/coding-agent/src/lsp/client.ts` 中的 `WARMUP_TIMEOUT_MS`。
- 项目加载等待回退：`15_000ms` — `packages/coding-agent/src/lsp/client.ts` 中的 `PROJECT_LOAD_TIMEOUT_MS`。
- 启用时的空闲客户端清理间隔：`60_000ms` — `packages/coding-agent/src/lsp/client.ts` 中的 `IDLE_CHECK_INTERVAL_MS`。
- 已打开文档空闲窗口：`5 * 60 * 1000ms` — `packages/coding-agent/src/lsp/client.ts` 中的 `OPEN_FILE_IDLE_MS`。
- 初始化失败退避：`3 * 60 * 1000ms` — `INIT_FAILURE_BACKOFF_MS`；匹配的单文件或工作区 `reload` 会清除此负缓存，因此重试立即进行。
- 单文件诊断等待：通常 `3_000ms`（`diagnostics.ts` 中的 `SINGLE_DIAGNOSTICS_WAIT_TIMEOUT_MS`）；对能感知项目的服务器使用 `lsp.requestTimeout` 设置（默认 `10` 秒）或调用的 `timeout`。两者均受工具超时限制。
- 延迟的编辑后诊断（编辑/写入穿透，在工具结果之后投递）：每服务器等待 `max(12_000ms, lsp.requestTimeout)` — `diagnostics.ts` 中的 `deferredDiagnosticsWaitMs()`。
- 批处理/glob 诊断对每个文件使用与单文件相同的等待；工具超时限制整个批处理。
- Glob 诊断目标上限：前 `20` 个匹配 — `MAX_GLOB_DIAGNOSTIC_TARGETS`。
- 工作区符号上限：前 `200` 个条目 — `WORKSPACE_SYMBOL_LIMIT`。
- 引用上下文上限：前 `50` 个引用包含源上下文 — `REFERENCE_CONTEXT_LIMIT`。
- 引用重试次数：`2` 次重试，`250ms` 退避 — `REFERENCES_RETRY_COUNT`、`REFERENCES_RETRY_DELAY_MS`。
- 目录重命名上限：`1_000` 个文件对 — `MAX_RENAME_PAIRS`。
- `detectLspmux()` 状态缓存 TTL：`5 * 60 * 1000ms`；存活检查超时：`1_000ms` — `packages/coding-agent/src/lsp/lspmux.ts` 中的 `STATE_CACHE_TTL_MS`、`LIVENESS_TIMEOUT_MS`。
- 工作区诊断：最多 `2` 个并发检查器（`workspace-diagnostics.ts` 中的 `MAX_CONCURRENT_CHECKERS`），每种语言前 `50` 行输出。

## 错误

- 缺失或无效的输入通常作为文本返回，带 `details.success: false`，而不是抛出：
   - 缺少 `file`/`query`/`new_name`
   - `payload` 中的 JSON 无效
   - 无匹配服务器
   - 无效的 `rename_file` 源/目标条件
- `resolveSymbolColumn()` 对缺失文件、缺失符号以及越界的 `#N` 选择器抛出显式错误；这些会呈现为 `LSP error: ...` 或请求特定的错误文本。
- `sendRequest()` 超时时以 `LSP request <method> timed out after <ms>ms` 拒绝。
- 客户端进程退出会以在 `getOrCreateClient()` 中组装的退出码/stderr 错误拒绝所有挂起请求。
- 主 `try` 内的普通单文件操作失败会变成 `LSP error: <message>`；`ToolError` 会重新抛出。
- 在打开、协调或刷新文档，或解析符号列时被拒绝的非普通目标会以 `Cannot open '<path>': it is a <kind>, not a regular file or directory.` 失败。它像其他读取错误一样呈现：单文件操作返回 `LSP error: Cannot open …` 并带 `details.success: false`；`request` 使用其自己的信封，或在给定 `line` 时抛出（如同其他 `resolveSymbolColumn()` 错误）；`reload` 报告 `Failed to reload <server>: Cannot open …`；诊断将该服务器记录为失败；后台的已监视文件刷新会记录该错误并继续。
- `request` 有自己的错误信封：`LSP error from <server> on <method>: <message>`。
- 某些服务器故障会被有意弱化：
   - 当某个服务器失败时诊断继续
   - `rename_file` 抑制 `workspace/willRenameFiles` 的“方法未找到”错误；其他错误在预览模式下是备注，但在应用模式下会在变更前中止
   - `code_actions` 忽略 `codeAction/resolve` 失败并在可能时应用未解析的 action
- 调用方中止不会转换为文本。在主单文件操作块中，无调用方取消的墙上时钟超时会抛出 `ToolError`：`LSP <action> timed out after <N>s on <server>. ...`；单独的原始请求分支将中止报告为 `ToolAbortError`。

## 备注

- `status` 从 `LspConfig` 报告已配置服务器，并通过 `getActiveClients()` 为每个标记：`(configured, not started)` 表示二进制在 PATH 上可解析但尚无请求启动它；存活客户端报告其状态。
- `getLspServerForFile()` 排除 `createClient` 适配器；导航/重构操作从不针对 Biome/SwiftLint 自定义客户端。标记为 `isLinter` 的普通 LSP 服务器在主服务器之后仍然符合条件。
- `getServersForFile()` 匹配文件扩展名与来自 `fileTypes` 的精确 basename；如有则配置可针对诸如 `Dockerfile` 的名称。
- `symbol` 匹配对裸标识符使用标识符边界，优先精确大小写，然后不区分大小写匹配，并且仅选择指定行上的第 N 次出现。重复匹配默认选第一个；使用 `#N` 选择另一个。它从不扫描其他行。
- 对能感知项目的服务器执行 `definition`、`references` 和 `rename` 时，若传入 `line` 却省略 `symbol`，会以 `ToolError` 拒绝，而不会静默回退到首个非空白列。
- `code_actions` 以两种不同方式使用 `query`：列表模式下作为服务器端 `context.only` 过滤器，当同时存在 `apply: true` 且 `query` 非空时作为客户端标题/索引选择器。尽管模型提示词要求选择器，当前实现在 `apply: true` 且省略 `query` 时列出 action 而不应用。
- `rename` 和 `rename_file` 默认应用。预览需要 `apply: false`。
- `file: "*"` 的 `request` 与省略 `file` 视为相同：它不会构建工作区特定参数。
- `reload` 在杀死客户端后不会立即重建它；下一次请求触发重新初始化。
- `workspace/applyEdit` 可以应用服务器发起的编辑，而不经过直接工具操作结果路径。
- `detectLspmux()` 可通过 `PI_DISABLE_LSPMUX=1` 禁用；只有 `rust-analyzer` 在 `DEFAULT_SUPPORTED_SERVERS` 中。
- 启动 LSP 发现（`sdk.ts` 中的 `discoverStartupLspServers`）需要 `enableLsp`、`lsp.enabled` 与 `options.hasUI`；后台预热还额外需要 `!cfgLspLazy.get(settings)`。`lsp.lazy` 默认为 `true`，因此被发现的服务器初始状态为 `"available"`，并在首次使用时通过 `getOrCreateClient()` 冷启动。没有 `hasUI` 的调用会跳过启动发现/预热。在 UI 会话中于会话中途关闭 `lsp.lazy` 会运行一次预热。见 [SDK 启动性能](/notes/omp/sdk/)。
- `configCache` 是按进程的，不会自动失效。使用工作区 `reload`（省略 `file` 或 `file: "*"`）来重新读取配置、根标记与插件配置；具体文件的重载仅重载该服务器并保留缓存的配置。
