---
title: "read"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/read'
published: true
---

> 通过一个 `path` 字符串读取文件、目录、归档、SQLite 数据库、内部资源、图像、文档和 URL。

## 来源

- 入口：`packages/coding-agent/src/tools/read.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/read.md`
- 按需文档主题（`ReadTool.docTopics()`）：`help://read/sources`（`prompts/tools/read-sources.md`：SQLite、归档、JSON 查询、可执行文件、视频、SVG 以及合并冲突选择器，另含归档与 SQLite 的 `write` 目标）和 `help://read/urls`（每种内部 URL scheme 的 `promptReference()`：其单行系统提示条目未列出的子路径、查询和支持上限）。
- 关键协作者：
   - `packages/coding-agent/src/tools/path-utils.ts` —— 优先使用字面文件名；规范化本地路径，并恢复误判为分隔路径列表的路径。
   - `packages/coding-agent/src/tools/details/read.ts` / `packages/coding-agent/src/tools/line-ranges.ts` —— 拆分尾随选择器并解析行范围；`packages/coding-agent/src/tools/read-selector.ts` 解析 raw、range 和 tail 选择器。
   - `packages/coding-agent/src/tools/read-archive.ts`、`read-sqlite.ts`、`read-binary.ts`、`read-pdf.ts` 和 `read-format.ts` —— 专用读取器与共享的格式化/分页逻辑。
   - `packages/utils/src/ar`（`@oh-my-pi/pi-utils/ar`）—— 统一归档注册表：检测 `archive.ext:inner/path`、为归档建立索引、列出/读取条目。
   - `packages/coding-agent/src/tools/sqlite-reader.ts` —— 检测 SQLite target、解析选择器、渲染表格。
   - `packages/coding-agent/src/tools/fetch.ts` —— URL 解析、抓取/渲染管线、URL 缓存/产物。
   - `packages/coding-agent/src/internal-urls/router.ts` —— 内置内部资源注册表，包括 `ssh://` 与 `help://`；MCP 可以声明额外的 scheme。
   - `crates/natives/src/edit.rs`（`notebook_to_editable_text`，暴露为 `notebookToEditableText`）—— 将 `.ipynb` 转换为可编辑的单元格文本。
   - `packages/coding-agent/src/utils/cpuprofile.ts` / `sample-profile.ts` —— 汇总识别出的 profiler 报告。
   - `packages/coding-agent/src/utils/file-display-mode.ts` —— 决定 hashline、行号或 raw 显示模式。
   - `packages/coding-agent/src/workspace-tree.ts` —— 渲染目录树。
   - `packages/coding-agent/src/edit/store.ts` —— 会话作用域的原生 `EditStore`，用于快照以及 hashline 校验/恢复。
   - `packages/coding-agent/src/tools/index.ts` —— 注册 `read: s => new ReadTool(s)`。

## 注册 / 可见性

- 元数据：`strict = true`，`loadMode = "essential"`。审批通常使用内部 scheme 的 read 层级；PDF 页面截图需要 `"exec"`。
- 面向模型的提示词会根据实时的显示模式渲染 hashline 指引；它列出特殊来源，并链接到 `help://read/sources` 以查阅其选择器；只有当反汇编器后端可解析（`disassembler.backend`）时，该文档才列出可执行文件分析视图。

## 输入

| 字段   | 类型     | 必需     | 描述                                                                                              |
| ------ | -------- | -------- | ------------------------------------------------------------------------------------------------ |
| `path` | `string` | 是       | 文件系统路径、内部 URL 或 Web URL。可以以尾随选择器结尾，例如 `:50-100` 或 `:raw`。 |

### 选择器语法

对于普通的类文件读取，`packages/coding-agent/src/tools/details/read.ts` 中的 `splitPathAndSel()` 仅当最终后缀匹配以下形式之一时才会识别它：

| 后缀                        | 含义                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `:raw`                        | Raw/逐字模式。禁用结构化摘要与行前缀。                                                                            |
| `:img`                        | 将本地 `.svg`/`.svgz` 文件栅格化，并作为图像块返回以供视觉输入。仅支持本地 SVG/SVGZ 文件。               |
| `:conflicts`                  | 扫描本地文件中的未解决 Git 合并冲突区域，将其注册到会话冲突历史中，并渲染紧凑的 `#N Lx-Ly` 索引。 |
| `:N` / `:LN` / `:N-` / `:N..` | 从 1 起始索引的行 `N` 开始，开放式。                                                                                                       |
| `:A-B` / `:LA-LB` / `:A..B`   | 包含首尾的 1 起始索引行范围（`..` 是宽容别名，会规范化为 `-`）。                                                                  |
| `:A+C` / `:LA+LC`             | 从 `A` 开始的 `C` 行；工具会将其转换为结束行 `A + C - 1`。                                                                 |
| `:-N`                         | 最后 `N` 行；`N` 必须为正数。也可与 `:raw` 以及逗号列表中的范围组合（`:1-12,-15`）。                                 |
| `:R1,R2,...`                  | 多个范围，读取前会排序并合并（例如 `:5-16,960-973`）。                                                               |
| `:range:raw` 或 `:raw:range`  | 行选择相同，但输出为 raw。例外：单独的裸 `N` 表示单行 `N`（`:17:raw`）；`:N-:raw` 仍为开放式。                |

`parseLineRangeChunk()` 中的校验：

- 行号从 1 开始计数；`:0` 会抛出错误。
- `+` 的数量必须 `>= 1`。
- `-` 的结束值必须 `>= start`。

选择器解析有意对无法识别的尾随 `:...` 不予处理（falls through）；归档和 SQLite 路径会消费自己的冒号语法。

逗号列表可以在逗号后重复选择器冒号（`:1-30,:-30` 读作 `:1-30,-30`，两侧均可含 `:raw`）。`splitPathAndSel(path, { foldListColons: false })` 会将该冒号保留在路径中，偏好字面路径的拆分器会使用它，因此名为列表头部形式（`a:1-30,`）的现有文件仍然优先。

URL 选择器在 `packages/coding-agent/src/tools/fetch.ts` 中单独解析，但对 `:raw`、`:N`、`:A-B`、`:A+C`、`:5-10,20-30` 以及 `:range:raw` / `:raw:range` 使用同一个行范围解析器。由于 URL 端口也使用 `:`，在主机/端口 URL 上添加选择器前需先加一个尾随斜杠，例如 `https://example.com/:80`。
字面文件系统路径优先于选择器解释，因此以类似选择器文本结尾的现有 POSIX 文件名会被按字面读取。

## 输出

- 通过 `packages/coding-agent/src/tools/tool-result.ts` 中的 `toolResult()` 构建的单次 `AgentToolResult`。
- `content` 通常是一个文本块。图像读取可能返回 `[text, image]`。
- `details` 取决于路径。`ReadToolDetails` 可能包含：
   - `kind: "file" | "url"`（URL 路径使用 `kind: "url"`；文件读取通常省略 `kind`）
   - `isDirectory`
   - `resolvedPath`
   - `suffixResolution`
   - URL 字段：`url`、`finalUrl`、`contentType`、`method`、`notes`
   - `truncation`（`ReadTruncationStats`：仅计数器和标志；不包含重复的 `content` 字段）
   - `displayContent`（无前缀文本 + 起始行，用于 TUI 渲染）
   - `summary`（`lines`、`elidedSpans`、`elidedLines`），用于结构化摘要
   - `conflictCount`，用于 `<path>:conflicts`
   - `displayReadTargets`，当工具为 TUI 显示恢复了被误分隔的路径列表时设置
   - 来自 `packages/coding-agent/src/tools/output-meta.ts` 的 `meta`
- `details.meta.source` 设置为支撑路径、URL 或内部 URL。
- `details.meta.truncation` 携带显示范围、总行数/字节数、下一偏移量，以及可选的 `artifactId`（用于缓存的 URL 输出）。
- 读取结果正文位于 `content` 中；`details.displayContent` 仍是无前缀的 TUI 表示。此前读取 `details.truncation.content` 的扩展必须改用上述字段。包含该额外字段的旧会话记录仍可加载和渲染，无需迁移。
- 目录/归档列表和 SQLite 表列表在列表上限触发时也会设置 `details.meta.limits`。

## 流程

1. `ReadTool.execute()` 接受 `{ path }`。`file://...` 输入会先用 `expandPath()` 展开。
2. 它尝试通过 `packages/coding-agent/src/tools/fetch.ts` 中的 `parseReadUrlTarget()` 处理 Web URL。
   - 普通 URL 读取调用 `executeReadUrl()`。
   - 带行选择器的 URL 读取会按需抓取/渲染到 URL 缓存中，然后在本地对渲染文本分页。
3. 它检查内部 URL 路由器，包括内置 scheme 和 MCP 声明的 scheme。
   - 路由器定位到本地文件的文件型 scheme URL（`local://`（包括 spill）、`agent://`、`skill://`、`memory://root/...`、`vault://` 等）会通过文件系统管线读取该文件，因此图像、`:img`、转换、选择器、流式读取和快照的行为与文件系统读取一致，而 URL 仍作为结果的来源。图像问题（`?q=`）只会从 `local://` 和 `attachment://` 图像中拆出；其他 scheme 上 `?q=` 仍是 URL 的一部分。
   - `agent://` 的路径提取（`/path`）返回一个离散值，绕过分页。
   - 其他内部资源在内存中分页。
4. 它优先使用已存在的字面文件系统路径，再考虑将类似选择器的冒号视为归档、SQLite、PDF 图像或行选择器语法。
5. 接着它尝试用 `read-archive.ts` 中的 `resolveArchiveReadPath()` 解析归档。
   - `parseArchivePathCandidates()` 在 `:sub/path` 之前使用统一归档扩展名注册表。
   - 成功时，`readArchive()` 要么列出目录，要么将条目解码为 UTF-8 文本。
6. 它尝试用 `read-sqlite.ts` 中的 `resolveSqliteReadPath()` 解析 SQLite。
   - `parseSqlitePathCandidates()` 在任何 `:table`、`:key` 或 `?query` 后缀之前扫描 `.sqlite`、`.sqlite3`、`.db`、`.db3`。
   - `readSqlite()` 根据 `parseSqliteSelector()` 分派。由反汇编器后端拥有的文件不会按 SQLite 读取：Binary Ninja 的 `.bndb` 本身是 SQLite 文件，但它仍走反汇编器路线。随后，可执行文件和反汇编器数据库分析视图目标由 `resolveBinaryViewPath()` 和 `readBinary()` 处理。
7. 否则，它将该输入视为本地文件系统路径。
   - `resolveReadPath()` 展开 `~`，相对于会话 cwd 解析，将裸 `/` 视为会话 cwd，并重试 macOS 截图/NFD/弯引号变体。
   - 如果路径不存在，`findUniqueWorkspaceSuffix()` 会尝试工作区范围内的唯一后缀匹配（远程挂载会跳过）。与当前活动的 `local://` 计划 basename 匹配的 cwd 根文件名可能恢复该计划。作为最后受保护的恢复手段，被误分隔的现有路径列表会逐段读取；调用方仍应为每个路径分别发出一次 `read`。
   - 解析出的目标既不是常规文件也不是目录（字符设备或块设备、FIFO、socket）时，会以指出其类型的 `ToolError` 拒绝。读取在进程内执行，因此读取 `/dev/stdin` 或 FIFO 会阻塞，`/dev/zero` 将永不结束，而运行所在的 native 线程无法被超时或中止取消。
8. 目录走 `#readDirectory()`。
9. 非目录按内容类型分支：
   - 图像元数据 / 内联图像
   - 汇总后的 macOS `sample` 或 V8 `.cpuprofile` 报告
   - 可编辑的 notebook 文本
   - markit 转换后的文档
   - 二进制文件提示，除非显式指定 `:raw`
   - 对可解析代码/散文的结构化摘要
   - 流式文本/行范围读取
10.   不超过 `SNAPSHOT_MAX_BYTES`（4 MiB）的本地文件会缓冲一次，用于检测、摘要、范围和快照；更大的文本文件使用 `streamLinesFromFile()`。单个有界的非 raw 文本范围会在受约束侧添加 `1` 行前导和 `3` 行尾随上下文行；raw 和多范围读取保持精确。
11.  符合 hashline 条件的本地读取会将快照和已见行记录到会话的原生 `EditStore` 中，用于稍后的 hashline 校验/恢复。
12.  如果发生过后缀解析，第一个文本块会加上前缀 `[Path '...' not found; resolved to '...' via suffix match]`。

## 模式 / 变体

### 本地文本文件

- 无选择器：如果启用了摘要且文件符合条件，`trySummarize()`（`packages/coding-agent/src/tools/read-summary.ts`）会调用 `summarizeCodeAsync()`。
   - 默认值：`read.summarize.enabled = true`；散文（`.md` 变体和 `.txt`）保持不摘要，除非 `read.summarize.prose = true`；低于 `read.summarize.minTotalLines = 100` 的文件保持逐字输出。
   - 硬性保护：文件大小 `<= 2 MiB`（`MAX_SUMMARY_BYTES`），行数 `<= 20_000`（`MAX_SUMMARY_LINES`）。
   - 摘要输出保留选中的声明，并用 `…` 或包含 `{ … }` 的合并花括号对行替换被省略的跨度。当至少省略一个跨度时，文本内容以类似 `[…NNln elided; re-read needed ranges, e.g. <path>:5-16,40-80]` 的页脚结尾，使用实际省略范围中的具体区间。
   - 当被省略的块位于匹配的花括号行之间时，`renderSummary()` 可能将它们合并为一个带锚点的行，而不是发出分开的开行/闭行。
- 显式选择器或摘要未命中：流式文本读取。
   - 默认开放式上限为 `read.defaultLimit = 300`，限制在 `[1, DEFAULT_MAX_LINES]` 内。
   - 单个有界的非 raw 文本范围在受约束侧添加 `RANGE_LEADING_CONTEXT_LINES = 1` / `RANGE_TRAILING_CONTEXT_LINES = 3`。raw 和多范围读取保持精确；目录列表选择器会切分渲染后的条目，不带上下文。
   - 非 raw 输出使用 `resolveFileDisplayMode()`：
      - 当编辑模式为 hashline、读取不是 raw、来源可变且编辑工具存在时，使用带编号的 hashline 输出
      - 否则当 `readLineNumbers === true` 时使用可选行号
      - raw 模式会抑制两者
- hashline 模式的前缀格式是一个 `[PATH#TAG]` 头，后跟 `LINE:TEXT`，例如 `[src/foo.ts#0A1B]` 和 `41:def alpha():`，来自会话快照存储加上 `formatNumberedLine()` / `formatHashlineHeader()`。
- `edit`/hashline 路径稍后消费该头部和裸行号；四字符十六进制 tag 是整个规范化文件的内容派生哈希，可通过记录它的会话快照存储解析。不可变来源和 `:raw` 会有意抑制 hashline 头。
- Raw 逗号范围将选中的源行以单个换行符连接，不带省略行。有限的 raw 范围在满足时省略末尾换行符且无续页脚；到达 EOF 的开放式范围保留末尾换行符。实际的字节/行上限仍会携带截断诊断。冲突标记在 raw 读取中仍是源文本：注册和 `conflictCount` 保留，但冲突说明移到 `details.notes` 而不是正文。
- 当 raw 读取的每个范围都在非空来源的末尾之后开始时，正文是越界提示，而不是空文本。这仅适用于面向模型的读取：程序化 raw 读取（包括通过 eval 桥委托的读取）将其保留在 `details.notes` 中。当至少有一个范围选中了行时，跳过范围的提示仍留在 `details.notes`，使正文只包含选中的字节。重复的 raw 读取也会将循环提示保留在 `details.notes` 中，被恢复的路径留在 `details.suffixResolution` 中而不加正文前缀。`details.raw` 将解析出的模式传给这些共享提示发射器，包括字面文件名类似选择器的情况。

### 目录列表

- `#readDirectory()` 调用 `buildDirectoryTree()`，参数为：
   - `maxDepth = 2`
   - `perDirLimit = 12`
   - `rootLimit = null`
   - `lineCap = null`；选择器稍后切分完整的渲染列表，包括 tail 选择器
- `buildDirectoryTree()` 按最近时间排序同级条目，显示文件大小和相对时间，并可能在树被截断时标记 `limits.resultLimit`。
- 空目录渲染为 `(empty directory)`。

### 归档

- 支持的归档容器（`packages/utils/src/ar/registry.ts` 中的扩展名表）：tar 系列 `.tar`、`.tar.gz`/`.tgz`、`.tar.bz2`/`.tbz2`/`.tbz`、`.tar.xz`/`.txz`、`.tar.zst`/`.tzst`、`.tar.z`；ZIP 系列 `.zip`、`.jar`、`.war`、`.ear`、`.apk`、`.whl`、`.ipa`、`.xpi`、`.vsix`、`.nupkg`、`.cbz`；独立格式 `.rar`/`.cbr`、`.7z`、`.iso`、`.cab`、`.cpio`、`.rpm`、`.ar`/`.a`/`.lib`、`.deb`、`.lzh`/`.lha`、`.arj`、`.asar`；单流 `.gz`、`.bz2`、`.xz`、`.zst`、`.z`、`.lzma`。
- 语法：`archive.ext`、`archive.ext:path/inside`、`archive.ext:path/inside:50-60`、`archive.ext:path/inside.json?q=.x`。
- `openArchive()` 通过 `@oh-my-pi/pi-utils/ar` 注册表（`packages/utils/src/ar/open.ts`）分派；限制位于 `packages/utils/src/ar/limits.ts`：内存归档上限 256 MiB，索引读取上限 64 MiB，单成员解压上限 64 MiB。
- 普通 TAR 索引通过字节范围读取头部和有界元数据，跳过成员负载。其容器大小不受整体缓冲区上限约束；选中的成员保留解压限制。
- 归档路径会规范化 `/`、丢弃 `.` 段，并拒绝 `..`。
- 目录读取列出直接子项；文件显示 `name`，当大小 > 0 时附加 ` (size)`。
- `readArchiveDirectory()` 中目录列表默认上限为 `500` 个条目。
- 选中的 PDF 条目使用与普通 PDF 文件相同的 Markdown 转换，包括行、多范围、tail 和 raw 选择器。读取标识保留归档与成员路径，且不可变。
- PDF 页面图像读取（例如 `a.zip:folder/sample document.pdf:page2.png`）仅通过 Chromium 渲染选中成员。其有界临时 PDF 在成功、失败或取消后删除；归档路径永远不会解包到工作目录。
- 其他文件条目按 UTF-8 解码。不支持的二进制条目返回 `[Cannot read binary archive entry '...' (...)]` 而不是字节。
- 文本归档条目作为不可变资源在内存中分页（无 hashline 锚点），并接受 [JSON 查询](#json-queries)。

### 可执行文件与反汇编器数据库

- 裸读取 ELF/PE/Mach-O 二进制文件（包括无扩展名文件）和反汇编器数据库文件（IDA `.i64`/`.idb`、Binary Ninja `.bndb`）只返回磁盘上的元数据（`entityLabel: "binary metadata"`）。它们从不打开分析数据库或配置后端；行选择器对元数据文本分页。`:raw` 绕过此路径。`.bndb` 本身是 SQLite 文件，但无论裸读还是带视图读取都走此路线，而非 SQLite 路线。
- 元数据页脚列出显式分析选择器，并指向 eval 的 `dsm` 命名空间（`help://eval/dsm`）；或者当 `disassembler.backend` 解析不到后端时，说明分析已禁用。
- 分析视图是显式 opt-in：`:overview`（函数列表）、`:<func|0xaddr>`（伪代码）、`:<func>:asm`、`:imports`、`:exports`、`:strings` 和 `:xrefs:<func|0xaddr>`。保留视图名称优先于同名函数，后者仍可通过地址访问。追加行选择器以对渲染视图分页（`bin:main:10-40`）。它们通过选定的后端（IDA、Ghidra 或 Binary Ninja）打开数据库，后者可能在首次使用时配置 Ghidra；参见 [`dsm`](/notes/omp/tools/dsm/)。
- 通用 Mach-O 读取默认使用宿主架构切片；`bin:@x86_64` 选择另一个切片的元数据，`bin:@x86_64:main` 分析该切片。
- 没有可用后端时分析选择器会失败。数据库文件只能在其所属后端的下打开：`.i64`/`.idb` 分析需要 `disassembler.backend=ida`，`.bndb` 分析需要 `disassembler.backend=binja`；在其他后端下，视图会抛出指出所属者的 `ToolError`。视图是不可变的生成文本，不会为 hashline 编辑提供种子数据。

### 视频

- 需要 `ffmpeg` 和 `ffprobe`。裸视频读取返回元数据以及供支持图像的模型使用的联系表预览；纯文本模型会收到元数据和读帧提示。
- `:412` 选择帧索引；`:1h5m42s`、`:90s` 或 `:01:23` 选择时间戳。这些是帧选择器，不是文本行号。
- 视频不支持 `?q=` 图像问题。

### Profiler 报告

- 对整个已识别 macOS `sample` 调用树文件（`*.sample.txt`）或 V8 `.cpuprofile` JSON 的完整读取，在有效且不超过 `32 MiB` 时返回瓶颈摘要而不是原始 dump。
- 摘要是生成文本：没有行号、hashline 头或 `:N` 续页，且超过 `tools.artifactSpillThreshold` 时会像任何工具结果一样溢出到产物。行选择器、tail 和 `:raw` 会读取原始文件，因此它们的行号和快照 tag 属于该文件。
- 仅具有这些名称/扩展名但不解析为预期报告的文件，会回退到普通文本处理。

### SQLite 数据库

- 数据库检测需要同时满足匹配的扩展名和有效的 SQLite 文件头（`isSqliteFile()`）。
- 来自 `parseSqliteSelector()` 的选择器形式：

#### `db.sqlite`

- `kind: "list"`
- 列出非 `sqlite_%` 表及其行数。
- `readSqlite()` 通过 `applyListLimit()` 将渲染列表上限设为 `500` 个表。

#### `db.sqlite:table`

- `kind: "schema"`
- 返回 `sqlite_master.sql` 以及样本行。
- 样本大小是 `DEFAULT_SCHEMA_SAMPLE_LIMIT = 5`。

#### `db.sqlite:table:key`

- `kind: "row"`
- 当表恰好有一个主键列时按主键解析；否则回退到 `rowid` 查找。
- 行查找不允许查询参数。

#### `db.sqlite:table?limit=...&offset=...&order=...&where=...`

- `kind: "query"`
- 默认值：`limit = 20`，`offset = 0`。
- `limit` 上限为 `500`。
- `order` 接受 `column` 或 `column:asc|desc`，且必须命名现有列。
- 只有在 `validateWhereClause()` 拒绝注释、分号以及 `LIMIT`、`OFFSET`、`UNION`、`ATTACH`、`PRAGMA` 等控制关键字后才接受 `where`。
- 未知查询参数会抛出错误。

#### `db.sqlite?q=SELECT ...`

- `kind: "raw"`
- 不能与表选择器组合；唯一允许的其他查询参数是 `limit` 和 `offset`，它们像分页表一样对查询结果行分页（默认 `limit = 20`、`offset = 0`、`limit` 上限 `500`），并添加一个列出下一页的 `?q=…&limit=…&offset=…` 的页脚。任何其他参数都会抛出错误并指出该参数名。
- 空的 `q` 会抛出错误。
- `executeReadQuery()` 准备 SQL 并拒绝绑定参数。带 `limit`/`offset` 时，它在 `LIMIT ? OFFSET ?` 下将查询作为子查询运行，因此跳过的行永远不会被构建；无法嵌套的语句（`PRAGMA`、`EXPLAIN`）改为在迭代时跳过 `offset` 行。不带它们时，它从 `statement.iterate()` 收集行，上限为 `MAX_RAW_QUERY_ROWS = 1000`。它不验证 SQL 是否以 `SELECT` 开头。

- `packages/coding-agent/src/tools/sqlite-reader.ts` 中的渲染上限：
   - ASCII 表宽 `120`（`MAX_RENDER_WIDTH`）
   - 每列宽度 `40`（`MAX_COLUMN_WIDTH`）
- `@oh-my-pi/pi-utils` 中的 `openSqliteReader()` 使用严格 Bun SQLite、`PRAGMA query_only = ON` 和 `busy_timeout = 3000` 打开数据库。它通常以只读方式打开；缺失 WAL sidecar 或 `SQLITE_CANTOPEN` 会触发读写连接（`create: false`），仅用于初始化 sidecar。

### JSON 查询

- `file.json?q=<jq filter>` 运行内嵌 jq 解释器。`raw=true` 返回未加引号的字符串；`compact=true` 将值保持在一行。`offset` 和 `limit` 对数组元素或整个 JSONL 结果分页，并带有续页提示。
- 显式 JSON 选择器也适用于 JSON 文件的备份（`config.json.bak`、带日期后缀）以及其他内容以 JSON 对象或数组开头的文件（例如无扩展名文件）。包含 `?` 的现有字面文件名优先于选择器；光栅图像、视频、SVG `:img` 和 PDF 页面问题保留其图像路线。JSON 命名文件中的无效 JSON 会报告 JSON 解析错误。
- 仅修饰符选择器（`?limit=2`、`?offset=1`、`?raw=true`、`?compact=true`）和空的 `q=`/`query=` 使用恒等过滤器 `.`。仅未知项的查询字符串不是 JSON 选择器。
- 每个 JSON 输入接受一个前导 UTF-8 BOM，包括 JSONL。字符串内部和 raw 输入（`jq -R`）字节中的 U+FEFF 保持不变；格式错误的 JSON 仍报告解析错误。
- `ssh://HOST/tmp/data.json?q=.items&limit=2` 解析裸 SSH 文件 URI，并在其有界文本上本地运行相同的 JSON 渲染器。1 MiB 的 SSH 上限仍然适用。过滤器永远不会进入远程 shell，`%3F` 仍表示字面 `?`，不支持的 URL 参数仍会报错。临时查询输入由本工具持有，并在成功、失败或取消时删除；尾随行选择器作用于查询输出。
- 归档成员接受 JSON 查询（`archive.tar:receipt.json?q=.x`）。包含 `?` 的字面成员名优先；否则查询在提取的 UTF-8 成员文本上运行，尾随行选择器作用于查询输出。带 JSON 选择器的目录、PDF 和二进制成员会抛出 `ToolError`。

### 文档

- `packages/coding-agent/src/utils/markit.ts` 中的 `CONVERTIBLE_EXTENSIONS` 包含 `.pdf`、`.doc`、`.docx`、`.ppt`、`.pptx`、`.xls`、`.xlsx`、`.rtf`、`.epub`。
- `convertFileWithMarkit()` 将文件转换为文本/markdown；随后行范围和 `:raw` 选择器作用于转换后的输出（`file.pdf:50-100`、`:5-16,40-80`）。
- 类似 PDF 成员的路径现在请求 Chromium 页面截图，而不是嵌入图像提取。`doc.pdf:p11-img0.png` 或 `doc.pdf:page11.png` 选择第 11 页；空或无法识别的成员默认为第 1 页。只有 PDF 的文件系统路径才会消费该成员：URL 读取或 `local://` 路径不会。没有成员列表或提取图像缓存。数字行选择器仍对转换后的文档文本分页。
- 页面截图使用共享的无头浏览器、一个在捕获后关闭的临时 874x874 标签页，以及 30 秒的渲染期限。捕获的是视口，查看器会将页面适配到其中（`view=Fit`）；全页捕获常常返回时缺失 PDF 插件的框架。方形标签页让纵向和横向页面具有相同的长边。它们支持 `?q=` 图像问题，否则遵循普通图像呈现。
- 没有可提取文本的 PDF 页面（扫描件）会在转换后的文本后附加一条说明，列出页码以及 `:page<N>.png` 成员。
- 转换失败返回类似 `[Cannot read .pdf file: ...]` 的文本块。

### Jupyter notebooks

- `.ipynb` 走原生 `notebookToEditableText()`，除非请求了 `:raw`。
- 输出是带如下标记的可编辑纯文本：

```text
# %% [code] cell:0
...
```

- Raw 模式绕过该转换并回退到文件文本读取。

### 图像

- 图像检测基于元数据（`readImageMetadata()`）。
- 可接受的最大图像大小为 `20 MiB`（`MAX_IMAGE_INPUT_BYTES`，重新导出为 `MAX_IMAGE_SIZE`）。更大的文件会抛出错误。
- `read <image>?q=<question>` 为解析出的视觉模型加载图像，并将其答案作为单个文本块返回。
- 无 `?q=` 时，支持图像的活跃模型会收到文本说明加上一个内联图像块。
- 无 `?q=` 时，纯文本活跃模型会收到元数据（MIME、字节数、尺寸、通道数、alpha）以及 `?q=<question>` 提示。
- `images.questionTimeoutMs` 限制每次委托的图像问题；`0` 禁用超时。
- `images.questionRouting: active` 仅用活跃模型回答 `?q=`，当它无法读取图像时报错；默认的 `auto` 可能回退到另一个提供商的视觉模型。此时纯文本活跃模型会收到不带 `?q=` 提示的元数据。
- 不支持/无法解码的图像格式会抛出 `ToolError`。

### 内部 URL

- `read` 将内部和 MCP 声明的 scheme 委托给 `InternalUrlRouter`；当前内置注册表包括 `agent://`、`attachment://`、`cfg://`、`conflict://`、`help://`、`history://`、`issue://`、`local://`、`mcp://`、`memory://`、`mr://`、`omp://`、`pr://`、`proc://`、`rule://`、`security://`、`skill://`、`ssh://` 和 `vault://`。
   - `security://` 保留给 OMP 拥有的、生产者中立的只读安全分析存储。
   - `agent://<id>` 读取子代理的最新已完成输出，包括复活后父代理请求或用户在聚焦的子代理会话中输入的、成功的 message-result 后续；当更新的轮次运行时，先前输出会被标记为已被取代。没有已发布输出的代理返回状态和进度。`/key/index` 从最新发布的 JSON 结果中提取。对等方唤醒的消息回复以及被取消或空的 message-result 后续不会替换已接受的结果，没有 `yield` 的结构化唤醒也不会。`agent://all` 是只写的。裸 `history://` 列出已注册代理和持久化的子代理；`history://<id>` 读取跨轮次的记录。
   - `proc://` 列出调用方可见的后台任务（包括没有 job 行的运行中代理）和项目服务；`proc://<id>` 返回状态和可用输出/日志，不消费异步结果投递。运行中的子代理行还会显示其正在进行的自动重试，以及最新的请求、成本、上下文填充量、完成估计和阶段，与 `wait` 中一致。服务日志文件可用 `grep proc://<id>` 搜索。
   - `help://<tool>` 列出该工具的文档主题，每行一个 `help://<tool>/<topic>`；`help://<tool>/<topic>` 读取一个主题。该 scheme 为只读。
   - `ssh://host/<path>` 读取远程 UTF-8 文件或目录；裸 `ssh://` 列出已配置主机。文件和目录列表响应上限为 1 MiB，且需要已验证的 POSIX 远程 shell。目录范围也可由搜索工具遍历，而无需本地挂载。`ssh://host/~/path` 和 `ssh://host/~` 针对连接的远程账户的 `HOME` 解析，而不是本地 home；只有这种字面 `/~/` 或 `/~` URI 拼写才会展开。`/%7E/` 仍是字面绝对波浪号目录，`/~user` 不受支持，其他 shell 展开不会执行。对路径中的字面 `:`、`?` 或 `#` 进行百分号编码。
   - `history://current/full` 在启用 `compaction.experimentalContextManagement` 时暴露调用方完整的当前分支。它包括原始文本、工具输出、条目 ID 和压缩边界。可使用共享的行/raw 选择器，例如 `history://current/full:raw:1-200`。`?detail=`、`?budget=` 和 `?turns=` 将分支作为 `history://<id>` 记录读取，包含已压缩的轮次。`full` 之后的片段、额外路径或尾随斜杠会被拒绝。它要求匹配的活动会话所有者，且从不回退到注册表或磁盘查找。裸 `history://current` 读取相同内容，除非有代理名为 `current`。参见[实验性上下文窗口](/notes/omp/compaction/#experimental-notes-backed-context-windows)。
- `#handleInternalUrl()` 行为：
   - 用 `parseInternalUrl()` 解析 URL，使主机段内的冒号合法
   - 处理没有本地文件的 URL（虚拟、远程和设备 scheme，以及定位到的 scheme 但目标是目录或缺失的情况）
   - 返回离散值（`shape: "value"`，例如 `agent://` 路径提取）而不分页；否则在内存中对解析出的文本分页
   - 此处拒绝 `:img`；它需要文件型 URL。文件型 URL 仅因定位延迟到远程解析（MCP 可用时的未知 `skill://`）而到达此路径时，会报告其本地未命中（`Unknown skill`）
   - 将 `immutable`（根据 scheme 规范默认）传给 `resolveFileDisplayMode()`，从而为技能、记忆和代理输出等不可变资源抑制锚点
   - 为规范为 `unbounded`（`skill://`）的 scheme 设置 `ignoreResultLimits: true`，使全文仅由显式选择器分页，而不受普通默认行上限限制；资源可以覆盖该行为（`InternalResource.unbounded`），`skill://` 对 MCP 提供的技能文本即如此
- `conflict://` 块由 `<path>:conflicts` 选择器注册；`conflict://<N>` 读取一个已注册标记块，`/ours`、`/theirs` 或 `/base` 选择一侧。普通 head、tail、逗号列表和 `:raw` 选择器相对于该块或该侧的行寻址（`conflict://1/theirs:1-3`、`conflict://1/theirs:raw:-20`）；显示的行号保留其原始文件坐标。`conflict://*` 是只写的。
- `issue://<N>` / `pr://<N>`（以及长形式 `issue://<owner>/<repo>/<N>` / `pr://<owner>/<repo>/<N>`）通过 `github` 工具写入的同一 SQLite 缓存路由；`?comments=0` 选择无评论渲染。裸 `issue://` / `pr://`（以及带仓库限定的变体）用 `?state=`、`?limit=`、`?author=` 和 `?label=` 浏览实时列表。PR diff 使用 `pr://<N>/diff`、`/diff/<i>` 和 `/diff/all`。每种带仓库限定的形式也接受 GitHub Enterprise 主机前缀（`pr://ghe.example.com/<owner>/<repo>/<N>`），无点主机（`pr://ghe/<owner>/<repo>/<N>`）在带编号形式中也可识别。短形式从会话检出解析主机，因此企业仓库不需要前缀。
- `mr://` 列出当前项目的实时 GitLab 合并请求（另一个项目用 `mr://<host>/<group…>/<project>`），支持 `?state=`、`?limit=`、`?author=`、`?reviewer=`、`?label=` 和 `?source_branch=`。`mr://<iid>`（或 `mr://<host>/<group…>/<project>/<iid>`）返回缓存的 MR 概览，包含批准、head 流水线和讨论（`?comments=0`、`?unresolved=1`）。`mr://<iid>/diff`（以及带主机/项目限定的变体）通过 `glab` 列出变更文件；`/diff/<i>` 返回一个文件，`/diff/all` 返回完整 diff。行共享 `issue://`/`pr://` SQLite 缓存。当设置了 `GITLAB_TOKEN` 风格的环境变量 token 时，只会联系 gitlab.com、`GITLAB_HOST`/`GITLAB_URI`/`GITLAB_URL`/`GL_HOST`、glab 配置中的主机，或检出自身的 GitLab 主机。
- 未固定的 PR 和 MR diff 读取在复用缓存补丁前会检查 forge 的修订版本。类似 `/diff/2` 的数字切片选择该读取解析出的 diff 中的第二个文件；只有带 `?at=<generation>` 的 GitHub PR 链接才会选择保留的快照。
- `memory://` 接受两种语法。`memory://root[/path]` 读取项目记忆根下的文件型记忆产物（`memory://root` 解析为紧凑启动摘要 `memory_summary.md`；更深路径寻址诸如 `MEMORY.md` 和 `skills/<name>/SKILL.md` 的文件，`memory://root/...` 支持用于 `glob` 的 glob 模式）。`memory://<memory-id>` 按 id 查找活动的 Mnemopi 记忆行——工作记忆或情景记忆——并返回 YAML frontmatter 头之后的完整存储内容（而非裁剪后的召回预览），frontmatter 携带 `id`、`bank`、`store`、`memory_type`、`source`、`timestamp`/`created_at`、`importance`、`veracity`、`session_id` 和 `metadata`。id 语法针对调用会话解析：它要求该会话处于 `memory.backend = mnemopi`，并只搜索其自身作用域内的 bank，因此由另一个活动会话持有的行不可访问；在 `hindsight` 下返回纠正性指引（hindsight 记忆不可寻址），未知 id 报错并指向 `recall` 以获取可用 id。这是 `memory_edit update` 的读取对应：覆盖截断预览前先读取完整行。
- Spill `N`（截断的工具输出、整形或 spotlight 原文、shake 占位符、最小化 bash 原始输出、异步 job 输出）是会话 `local://` 根下的普通文件 `<N>.log`，以 `local://N.log` 读取；通常的选择器适用（`local://N.log:1-30`、`local://N.log:raw:1-3000`）。`local://` 定位支撑文件并通过文件系统管线读取：读取可流式处理任意大小，而无界的 `:raw` 遵循下文的定位文件 raw 上限。其他消费者在协议层的整资源解析（`packages/coding-agent/src/internal-urls/local-protocol.ts` 中的 `LOCAL_TEXT_RESOURCE_MAX_BYTES`）上限为 1 MiB；更大的文件会返回提示，指向文件系统路径处理或行选择器。路径消费者（搜索/grep、bash URL 文件系统）使用 `locate`，可处理任意大小的文件。

### Web URL

- `parseReadUrlTarget()` 接受 `http://`、`https://` 或 `www.` 目标。
- 普通 URL 读取调用 `packages/coding-agent/src/tools/fetch.ts` 中的 `executeReadUrl()`。
- `:raw` 返回响应正文，不带传输头或空白规范化；URL、Content-Type、Method 和 notes 仍保留在结构化 details 中。普通 URL 读取偏好渲染/reader 友好输出，并在下方保留传输头。
- `:N`、`:A-B`、`:A+C` 和逗号分隔的多范围在缓存输出可用时不会重新抓取。它们对先前或当前 URL 渲染的缓存输出分页。
- `renderUrl()` 中的 URL 渲染管线：
   1. 规范化 scheme（裸 `www.` 添加 `https://`）
   2. 原生 reader 会为已知站点尝试其站点处理器（`crates/web/src/sites/`），除非是 raw
   3. 用 `loadPage()` 抓取：当响应是其挑战或阻止页面时，它会指出机器人保护，并且从不将其报告为 `ok`，因此通过 `loadPage()` 抓取的备用源会将其视为抓取失败：任何状态下，Cloudflare 的 `cf-mitigated: challenge` 头，或在最多 64 KiB 的页面上（中间页）注释和 raw 文本元素之外的 `js_challenge` `<input>`；错误状态下还包括 `_cf_chl_opt`（Cloudflare）、`captcha-delivery.com`（DataDome）、`px-captcha`（PerimeterX）或 "blocked by network security"。2xx 挑战页不会被渲染：URL 仅转给远程 reader（Parallel、Firecrawl、Jina），跳过备用源、内容协商、本地渲染器、`llms.txt` 和 raw HTML 回退；如果没有任何 reader 返回超出 JavaScript 门或短阻止页的内容，读取以 `method: "blocked"` 结束，并附一条说明指出保护和状态，指向运行挑战脚本的 `browser` 工具。被墙的错误状态保持 `method: "failed"`，其 notes 中指明保护
   4. 如果内容是 image/PDF/DOCX 等，尝试二进制抓取 + markit/图像处理
   5. 直接处理 JSON、通过 feed 解析器处理 feeds、直接处理纯文本
   6. 对于 HTML 和非 raw 模式，尝试声明的 markdown 备用源、内容协商、feed 备用源、HTML 转文本渲染器、提取的链接文档，然后是 `llms.txt`
   7. 回退到原始 body 文本/html
- 原生 HTML 渲染器的 front matter 保留 title、canonical、base、`description`、`author` 以及 `article:published_time`/`article:modified_time` 行。`pruneFrontMatter()` 将所有其他 `<meta>` 行折叠为一行 `meta_omitted`，列出标签（最多 25 个，然后 `+N more`）并指向 `:raw` 以获取其值；它仅在返回的副本上运行，且在 reader 和回退检查已评判整个渲染之后。
- 非 raw 的整 URL 输出会包裹一个小头部；行选择器寻址正文行，而不是这些头行。Raw URL 产物和搜索实体化使用相同的未包裹正文坐标：

```text
URL: ...
Content-Type: ...
Method: ...
Notes: ...

---
```

- X URL（`x.com`、`twitter.com` 及其 `www.`/`mobile.` 主机）永远不会到达 `loadPage()`；X 阻止抓取。原生 reader 的 `twitter` 站点处理器（`crates/web/src/sites/twitter.rs`）对 URL 分类，并让 Grok 的 `x_search` 工具使用 `crates/web/src/sites/x-read.md` 中的固定调用计划和输出格式读取它：
   - 帖子（`/<handle>/status/<id>`、`/i/web/status/<id>`、尾随 `/photo/N` 等）→ `x_thread_fetch`：帖子、父线程、引用帖子、回复、指标和媒体 URL；
   - 个人资料（`/<handle>`、`/with_replies`、`/media`）→ `x_user_search` 加上 `from:<handle>` 的 `x_keyword_search`（Latest，10 篇帖子），并将 `allowed_x_handles` 固定为该 handle；
   - 搜索（`/search?q=`；`f=live` → Latest，`f=media` → `filter:media`，`f=user` → `x_user_search`）和标签（`/hashtag/<tag>`）→ `x_keyword_search`。
   - 该处理器使用 `x_search` 工具（`allowed_x_handles` 固定为个人资料 handle）、`max_turns: 2` 和低推理强度发出一次 xAI Responses 请求；设置 `x.model`（默认 `grok-4.5`）和 `x.baseUrl`（默认 `https://api.x.ai/v1`）配合 `x` 凭据选择模型和端点，因此调用会按获取的帖子和个人资料向 xAI 账户计费。答案是模型对工具输出的渲染，该 API 不会暴露原始输出；`Notes:` 头指出模型和抓取计数，method 为 `x-search`。没有 `x` 凭据、在应用路由和其他 X 页面（home、explore、followers、lists）上，或请求失败时，处理器拒绝，URL 回退到普通页面抓取，而 X 会阻止它。
- `method` 记录胜出的路径（`json`、`feed`、`text`、`alternate-markdown`、`content-negotiation`、`image`、`markit`、`llms.txt`、`raw`、`raw-html`、`blocked` 等）。
- 没有 Jina key 时，Jina reader（`r.jina.ai`）仅在 `providers.webKeyless` 开启时运行；Parallel 和 Firecrawl reader 始终需要它们的凭据。
- 头部警告 `Target URL returned error` 的 Jina 渲染，或 `metadata.statusCode` 为 400 或更大的 Firecrawl scrape，会像空渲染一样被拒绝：reader 自身的抓取得到了目标的错误或阻止页。最多 2 KB 且带有阻止页或 JavaScript 门槛措辞（"blocked by network security"、"verify you are human"、"are you a robot"、"access to this page has been denied"、"enable javascript"、"javascript required"）的 Parallel、Firecrawl 或 Jina 渲染也会同样被跳过，以便后续 reader 仍能运行。
- 当抓取的资源是受支持的图像且在调整尺寸后仍有效时，URL 读取可能返回内联图像块。

## 副作用

- 文件系统
   - 将不超过 4 MiB 的本地文件缓冲一次；流式读取更大的文本文件。SQLite 读取可能初始化 WAL sidecar，但不允许 SQL 写入。
   - 在建立索引前将 tar/tgz 归档完整读入内存（256 MiB 上限）；ZIP 归档通过范围中央目录读取建立索引。
   - 可能从会话的 `local://` 根读取 URL 缓存 spill 文件（`<id>.log`）。
   - 当 URL 输出被截断或行范围分页需要持久化的缓存正文时，写入 URL 输出产物。
- 网络
   - URL 模式执行 HTTP 抓取、二进制重新抓取和备用端点探测。
- 子进程 / 原生绑定
   - 对 `.db`/`.sqlite*` 使用 Bun SQLite。
   - 通过统一的 `@oh-my-pi/pi-utils/ar` 注册表读取归档；ZIP 在 `packages/utils/src/ar/zip.ts` 中基于 `node:zlib` DEFLATE 编解码器构建框架。
   - URL 渲染在抓取前尝试原生 reader 的站点处理器（`crates/web/src/sites/`），并可从 `packages/coding-agent/src/tools/fetch.ts` 委托给 HTML 转文本后端。
   - 视频调用 `ffmpeg`/`ffprobe`；PDF 页面截图使用无头 Chromium；可执行文件分析视图可能在活动反汇编器后端（IDA、Ghidra 或 Binary Ninja）中创建/打开数据库并请求渲染视图。
- 会话状态
   - 将会话快照和已见行记录到会话的原生 `EditStore` 中，用于稍后的过期锚点恢复。
   - 为内部 URL 将会话的 `cwd`、`settings` 和 `localProtocolOptions` 传入进程全局的 `InternalUrlRouter.instance().resolve()`。
   - 使用 `session.allocateOutputArtifact()` 处理缓存/截断的 URL 输出。
- 后台工作 / 取消
   - 只有确定性的磁盘读取不可中止：普通文件的行/范围读取（`streamLinesFromFile`、多范围）和目录列表（`#readDirectory`）以 `undefined` 而非 `AbortSignal` 调用，因此读取中途的中断不会为一个本会瞬间完成的读取显示误导性的 "Operation aborted"。其他每个分支保留 signal，其辅助函数调用 `throwIfAborted(signal)` 以便立即停止：URL/内部 URL 读取（网络）、归档、sqlite、文档转换、图像解码、结构摘要、冲突扫描和 suffix-glob 路径解析。

## 限制与上限

- 来自 `packages/coding-agent/src/tools/streaming-output.ts` 的共享文本截断默认值：
   - `DEFAULT_MAX_LINES = 3000`
   - `DEFAULT_MAX_BYTES = 50 * 1024`
- 本地文本开放式默认行上限：`read.defaultLimit`（默认 `300`），限制在 `[1, DEFAULT_MAX_LINES]` 内。
- 单个有界的非 raw 文本范围在受约束侧添加 `1` 行前导和 `3` 行尾随上下文行。Raw 和多范围读取保持精确。
- 文件流式块大小：`8 * 1024` 字节（`READ_CHUNK_SIZE`）。
- 本地流式行读取的字节预算：`max(DEFAULT_MAX_BYTES, maxLinesToCollect * 512)`。带编号读取对因 `tools.outputMaxColumns` 切割的行计入其切割显示的 UTF-8 字节，而非源大小；`:raw` 读取和 `0` 上限计入源字节。超过 4 MiB 缓冲上限后，长于 `3 * outputMaxColumns + 6` 字节的行（总是被切割）仅保留其显示所需的头部，无论还剩多少分页预算；此类窗口永远不会构建整文件 hashline 快照，也不会从这些头部注册冲突块。若多范围读取的预算使某个范围提前结束，则追加 `[Range A-B stopped before line N at the … read budget. Use :N-B to continue]`。
- 结构摘要仅在文件大小 `<= 2 MiB` 且行数 `<= 20_000` 时运行。
- Profile 摘要仅对已识别报告的完整文件读取运行，且最多 `32 MiB`；行选择器和 `:raw` 读取文件。
- 图像输入最大：`20 MiB`。
- 本地目录的目录树上限：深度 `2`，每目录子项 `12`。
- 归档目录默认列表上限：`500` 个条目；归档成员上限为 `64 MiB`。整体缓冲归档读取上限为 `256 MiB`；普通 TAR 按范围读取，大型 gzip/zstd TAR 使用有界解压过程。
- SQLite：
   - 默认行查询上限 `20`
   - schema 样本上限 `5`
   - 最大查询上限 `500`
   - raw `?q=` 行上限 `1000`（`MAX_RAW_QUERY_ROWS`）
   - 表列表上限 `500`
   - 渲染宽度 `120`，列宽 `40`
   - 忙超时 `3000` ms
- `executeReadUrl()` 中展示给模型的 URL 读取结果截断为 `300` 行和 `50 KiB`；完整缓存输出可作为产物附加。
- 内联抓取的 URL 图像：
   - 源字节上限 `20 MiB`
   - 调整尺寸后的内联输出上限 `300 KiB`
- 唯一后缀自动解析 glob 超时：`5000` ms。
- 本地读取缓冲上限为 `4 MiB`（`SNAPSHOT_MAX_BYTES`）；更大的文件使用流式窗口而非整文件缓冲区。
- 对 URL 定位文件（除 `skill://` 等 `unbounded` scheme 外的任何文件型 scheme）的无界 `:raw` 读取超过 `50 KiB`（`MAX_URL_RAW_INLINE_BYTES`）时会被拒绝，并附一条说明指出有界范围（`<url>:raw:1-3000`、`<url>:1-3000`）和支撑文件路径。
- 不可变 URL 定位文件（例如 `skill://`）的带编号页面超过 `50 KiB` 时附加相同的支撑文件说明；可写 scheme（`local://`、`vault://`）永远不会得到它，因此回写无法持久化它。任何 `local://` 文件（包括 spill）的行分页读取都会获得完整页面预算并跳过产物溢出（本地处理器上的 `SchemeSpec.unspilledPages`），因为选择器会重新读取文件；其他每个 URL 读取都会像普通文件一样在超过 `tools.artifactSpillThreshold` 时溢出。

## 错误

- 校验和操作失败以 `ToolError` 形式出现。
- 选择器错误包括：
   - `Line selector 0 is invalid; lines are 1-indexed. Use :1.`
   - 无效的 `A+B` / `A-B` 形状
   - 对 `agent://.../path:50` 报 `Cannot combine query extraction with line selectors`
   - 目录/归档目录列表上的多范围
- `conflict://*` 读取会被拒绝；未知/过期冲突 id 需要重新读取 `<path>:conflicts`。
- 缺失的本地/归档/sqlite 路径会先尝试唯一后缀解析；如果没有唯一匹配或受保护的恢复则报错。显式分号列表在字面/归档/SQLite 优先级之后展开，包括组合文件名过长的情况；每个成员保留其选择器并报告错误。单个过长文件名保留其文件系统错误。权限和 I/O 错误不会触发缺失路径恢复。
- 既不是常规文件也不是目录的目标（字符或块设备、FIFO、socket）会抛出指出文件类型的 `ToolError`；SQLite 检测会跳过它们，而不是嗅探其文件头。
- 越界的行读取不会抛出。它们返回带有建议（例如 `Use :1 ...` 或 `Use :<last line> ...`）的解释性文本。
- 可能的二进制本地文件会返回提示，除非请求了 `:raw`；可执行文件和反汇编器数据库反而返回元数据（参见[可执行文件与反汇编器数据库](#executables-and-disassembler-databases)）。
- 二进制归档条目返回文本提示而不抛出，除非附加了 JSON 选择器（目录、PDF 或二进制归档条目上的 JSON 选择器会抛出 `ToolError`）。
- 文档转换失败返回文本提示。
- 图像过大/不支持/无效的情况会抛出。
- SQLite 解析器会尽早拒绝不支持的参数组合；DB/运行时错误会被捕获并作为 `ToolError(message)` 重新抛出。
- HTTP 抓取成功但 `response.ok === false` 时，URL 抓取失败不会抛出；它返回失败的 URL 读取，`method: "failed"` 并附带解释性 notes。
- 对 URL 定位文件的大型无界 raw 读取会返回该提示，而不是将文件加载到内存。

## 备注

- Raw 读取和不可变内部资源会抑制 hashline 锚点，因为不存在可供后续 `edit` 消费的可编辑支撑目标。
- `splitPathAndSel()` 有意将未知尾随 `:...` 视为路径的一部分，以便 `archive.zip:inner/file` 和 `db.sqlite:table:key` 仍可工作。
- `resolveReadPath()` 包含 macOS 专用的文件名回退：截图时间戳、NFD Unicode 规范化和弯撇号。
- 裸 `/` 解析为会话 cwd，而不是文件系统根。
- URL 缓存键是会话作用域的，按请求的 URL + raw/渲染模式规范化；请求的 URL 和最终重定向 URL 都会被缓存。
- URL 行范围读取请求 `ensureArtifact: true, preferCached: true`，以便稍后的分页读取可从产物存储重新打开同一渲染正文。
- Raw SQLite `q=` 执行除“无绑定参数”外不受关键字限制；`PRAGMA query_only = ON` 防止数据库写入。
- 文件快照存储不是读取加速缓存。它用于在文件在读取后发生变化时校验和恢复 hashline 编辑。
- 从同一路径的第三个相同成功文本结果开始，每个会话的循环打破提示会建议收窄选择器或继续编辑；输出变化时跟踪会重置。
- 一条消息的每次调用都会立即开始。`execute()` 会先等待该批次中更早的命令（effect 为 `exec`，例如 `bash`）以及更早对该读取文件或它们无法命名的文件的写入（`ctx.toolCall.earlierSettled`；调用的 effect 默认是其带参数询问的审批层级），因此它返回它们留下的文件；等待期间中止会拒绝该读取。单个 Web URL（不含 `;`）不会等待。
