---
title: "grep"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/grep'
published: true
---

> 跨文件、目录、glob 和内部 URL 用正则 grep 文件内容。

## 源码

- 入口：`packages/coding-agent/src/tools/grep.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/grep.md`
- 关键协作模块：
   - `packages/coding-agent/src/tools/match-line-format.ts` — 面向模型的锚点格式化。
   - `packages/coding-agent/src/tools/path-utils.ts` — 路径规范化、glob 拆分（主机路径和内部 URL）、结果路径拼接。
   - `packages/coding-agent/src/internal-urls/url-filesystem.ts` — `InternalUrlFilesystem`，原生 grep 遍历和读取所经过的 URL 文件系统。
   - `packages/coding-agent/src/tools/file-recorder.ts` — 用于分组输出的文件排序。
   - `packages/coding-agent/src/tools/grouped-file-output.ts` — 分组的逐文件文本布局。
   - `packages/coding-agent/src/tools/streaming-output.ts` — 行内输出预算和最终字节截断。
   - `packages/coding-agent/src/edit/store.ts` — 会话作用域的原生 `EditStore` 快照和已见行追踪。
   - `packages/coding-agent/src/tools/settings.ts` — 默认上下文行数。
   - `packages/natives/native/index.d.ts` — 暴露给 TS 的原生 `grep()` 类型。
   - `crates/natives/src/grep.rs` — 原生正则/文件搜索实现。
   - `docs/natives-text-search-pipeline.md` — 原生搜索流水线概览。

## 输入

| 字段        | 类型             | 必填 | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------- | ---------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pattern`   | `string`         | 是   | 正则模式。`grep.ts` 拒绝仅含空白的输入但逐字保留它。原生匹配器先尝试 Rust 正则，然后针对 lookaround/反向引用等特性尝试 PCRE2，最后对畸形花括号/圆括号尝试定向字面量恢复。仅当模式包含字面换行或双字符序列 `\\n` 时才启用多行。                                                                                                                                                                                                                                         |
| `path`      | `string`         | 否   | 一个文件路径、目录路径、类 glob 路径、归档成员、可读取外部 URL、内部 URL，或单文件行选择器（如 `src/foo.ts:50-100`）——或其中多个组成以分号分隔的列表（`"src; tests"`）。省略或空字符串默认为 `.`。空条目会被拒绝。以分号分隔的列表无条件拆分；意外用逗号或空白连接的条目仅在存在性校验后展开；包含定界符的现有路径保持不变。内部 URL 可以在其根之下 glob（`local://*.md`、`omp://**/*.md`）。 |
| `case`      | `boolean`        | 否   | 区分大小写搜索。默认为 `true`。传递给原生 `ignoreCase`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `gitignore` | `boolean`        | 否   | 在目录扫描期间遵循 `.gitignore`。默认为 `true`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `skip`      | `number \| null` | 否   | 多文件结果的文件页偏移。省略或 `null` 表示 `0`；`grep.ts` 对有限数字向下取整，并拒绝负值或非有限值。单文件搜索忽略它，因为单文件搜索不按文件分页。                                                                                                                                                                                                                                                                                                                                                                                              |

`grep` 默认启用（`grep.enabled = true`），是可发现的而非必备的。上下文默认值可通过 `grep.contextBefore` 和 `grep.contextAfter` 配置。

## 输出

该工具在 `content[0].text` 中返回单个文本块以及结构化的 `details`。

- 匹配行由 `formatMatchLine()` 格式化为：匹配为 `*LINE:content`，上下文为 ` LINE:content`，在 hashline 模式下位于 `[PATH#TAG]` 标头之下。
   - Hashline 模式：`[src/login.ts#1F2A]`、`*5:content`、` 9:content`。
   - 普通模式：`*5|content`、` 9|content`。
- 目录和多文件结果通过 `formatGroupedFiles()` 分组为多级、前缀折叠的目录树：每个嵌套层级一个 `#`，目录标题以 `/` 结尾，当可编辑 hashline 锚点可用时文件标题携带 `#TAG` 后缀。
- `details` 可能包含：
   - `scopePath` — 格式化的搜索范围。
   - `matchCount`、`fileCount`、`files`、`fileMatches` — 返回页面的计数。
   - `fileLimitReached` — 当前 20 文件页面之外仍有更多匹配文件。
   - `perFileLimitReached` — 一个热点文件被裁剪到每文件匹配上限。
   - `linesTruncated` — 一行或多行匹配行超过了 `512` 字节 UTF-8 预算。当第一个匹配能容纳在头部时，原生输出保留行首加上 `...`；否则保留一个以该匹配为中心的窗口，每侧切口都有 `...`（例如 `*1|...aaaadeadline [s120]bbbb... [col 12001]`）。截断的匹配行以 `[col N]` 结尾，N 是其第一个匹配开始的 1 起始字符列。上下文行保留行首加上 `...`。
   - `truncated` — 达到了任何文件/匹配/原生/行/输出限制；`truncation` 和 `meta.truncation` 描述由 `truncateHead()` 执行的最终字节截断。
   - `displayContent` — 仅 TUI 的渲染文本，使用 `│` 隔栏而不是模型锚点。
   - `missingPaths` — 因基础路径不存在而被跳过的多路径条目。
   - `binaryMatches` — 在目录或 glob 扫描期间被作为二进制文件跳过但其内容匹配的文件的 cwd 相对路径。
- 无匹配结果文本为 `No matches found`（当只有被跳过的二进制文件匹配时为 `No matches in text files`，当多行搜索将大文件限制到其前 4MB 时为 `No matches in searched content`，或当 `skip` 指向最后一个文件页之后时为 `No more results (<total> files total; skip=<N> is past the end)`），可选地后跟跳过缺失路径、不可读归档、超大文件或二进制匹配的说明。二进制匹配说明最多列出五个匹配的二进制文件。有匹配的结果在结尾尾注中追加相同说明，并且 `grepPresenter`（`packages/coding-agent/src/ui/tools/grep.tsx`）在终端（`renderResult`）和原生 Tern（`describeResult`）视图中都显示 `binary matches` 计数。

## 流程

1. `GrepTool.execute()` 在 `packages/coding-agent/src/tools/grep.ts` 中校验并规范化输入：
   - 拒绝仅含空白的模式，同时逐字保留该模式；
   - 将省略或空的 `path` 默认为 `["."]`（工作区根）；
   - 将 `skip` 规范化为非负整数；
   - 使用 `expandDelimitedPathEntries()` 展开被定界符扁平化的 `path` 条目，保留包含定界符的现有路径，无条件拆分以分号分隔的列表，当至少一个部分可解析时接受逗号拆分，当每个部分都可解析时才接受空白拆分；
   - 从每个结果条目中剥离任何行范围选择器；
   - 从会话设置中读取 `grep.contextBefore` 和 `grep.contextAfter`（默认 `0` 和 `0`：仅匹配行）；
   - 仅当 `pattern` 包含 `\n` 或实际换行时才启用多行。
2. 每个 `path` 根在共享范围解析期间再次用 `normalizePathLikeInput()` 规范化；对于已由定界符展开规范化的条目，这是无操作。
3. 诸如 `bundle.zip:src/foo.ts` 的归档成员路径在原生 grep 之前被物化为临时 UTF-8 暂存文件。二进制或非 UTF-8 归档成员会被报告为已跳过/不可读。
4. 每次调用从会话的 `sessionResolveContext()` 和调用获批的层级（`resolveToolTier()`，即对原始路径的 `router.readTier()`）构建一个 `InternalUrlFilesystem`。内部 URL 保持为 URL（单斜杠别名由 `router.normalize()` 规范化）；工具从不定位或物化它们：
   - 内部 URL glob 像主机 glob 一样拆分（`parseSearchPath()`）：基础保持为 URL，glob 尾部（百分号解码；编码的元字符保持字面量）匹配原始条目名。`router.isGlob()` 决定 URL 是否进行 glob，因此查询（`?key=…`，例如 `issue://?search=fix*`）、片段和授权括号（IPv6 主机）绝不会成为 glob 语法；
   - 可读取外部 URL（`http(s)://`、折叠的 `http(s):/host`，以及当不存在本地路径时的 `www.` 拼写）会被获取并物化为不可变本地文件；`ftp`/`ws`/`wss` 和遭拒绝的获取会以显式错误失败。
5. 对于多路径调用，`partitionExistingPaths()` 通过 URL 文件系统对每个基础执行 stat，并仅跳过 ENOENT 条目。如果每个条目都缺失，工具报错。
6. 路径解析分支：
   - 单个条目：`parseSearchPath()` 拆分 `basePath` 和可选 glob；
   - 多个条目：`resolveExplicitSearchPaths()`（通过 `resolveToolSearchScope()`）在主机条目上计算公共基础目录、花括号并集 glob、精确文件列表或逐条目目标列表；每个内部 URL 条目都是自己的目标。当公共祖先本身不是请求的范围，或纯文件条目否则会被降级为目录遍历的 glob 并集（`fanOutFileTargets`）时，目标会扇出。
7. 行范围选择器在路径/归档解析之后校验。它们只允许用于单个文件（主机文件、归档成员或内部 URL 文件）；glob（包括内部 URL glob）/目录行范围选择器会报错。
8. `resolveToolSearchScope()` 通过 URL 文件系统对解析后的基础执行 stat 以判定文件还是目录行为。失败的 URL 携带其处理程序的诊断（例如缺失的 `local://` 文件）；其 scheme 需要更高层级的 URL 会以文件系统的审批错误失败。
   文件选择器将匹配开始和上下文过滤到请求的行范围。诸如 `test:1-2` 的现有字面文件名优先于选择器解析。内部 URL 还接受 `:raw` / `:conflicts` 作为整资源搜索，并保留伴随的范围；主机路径只接受行范围。
9. 它调用 `@oh-my-pi/pi-natives` 的原生 `grep()`，参数为：
   - `pattern`、`ignoreCase`、`multiline`、`gitignore`；
   - `hidden: true`；
   - 来自设置的 `contextBefore` / `contextAfter`；
   - `maxColumns: DEFAULT_MAX_COLUMN`（`512` 字节 UTF-8，包括 `...` 标记）；
   - `maxCount: INTERNAL_TOTAL_CAP`（`2000`）用于普通搜索；
   - `maxCountPerFile`：普通搜索为每文件匹配上限加一。行范围搜索会在过滤前扩大两个原生获取上限，使更早的范围外匹配不会耗尽可见范围内预算；
   - `mode: content`；
   - 组合中止 `signal` 和 `timeoutMs: SEARCH_GREP_TIMEOUT_MS`（`30_000`）；
   - `filesystem`：URL 文件系统的 `shellFilesystem()`。URL 路径通过它原生解析：基于文件的 scheme（`local://`、`skill://`）重定向到其宿主文件，虚拟 scheme（`omp://`、`history://`）提供渲染后的只读文件和枚举目录。主机路径从不离开原生代码。
10. 原生执行发生在 `crates/natives/src/grep.rs`：

- `build_matcher()` 清洗非量词花括号，并首先尝试 Rust 正则引擎；
- Rust 正则不支持的模式（包括 lookaround/反向引用）用 PCRE2 重试；
- 分组平衡错误用字面圆括号重试；如果两个引擎仍然拒绝该模式，则按字面量搜索原始模式。

11. Grep 分派因解析后的路径集而异：

- 精确的显式文件或扇出的多目标：JS 遍历目标，自行合并 `grep()` 结果，并按绝对路径 + 行号对重叠目标去重；
- 单文件/目录基础：一次 `grep()` 调用处理原生扫描。

12. 原生结果路径是相对于根的原始条目名；在 URL 根之下，`resolveSearchResultPath()` 将它们拼回带百分号编码段的完整 URL（`local://notes/a%20b.md`）。归档暂存路径在渲染前会重映射回面向用户的选择器。
13. 随后 JS 塑造输出：

- 将多文件输出限制为每页 20 个文件（`DEFAULT_FILE_LIMIT`），使用 `skip` 作为下一页文件偏移；
- 多文件范围将每文件匹配限制为 10，单文件范围为 50，并在放在字节上限之后的结束行中指明被上限裁剪的已渲染文件（`More than 10 matches in a.ts; grep keeps the first 10 per file when searching several. Search one file alone for up to 50.`；单个文件得到 `More than 50 matches; …` 并带行范围提示）。仅当原生 grep 停在 `INTERNAL_TOTAL_CAP` 时，页面标签的总数才读作 `N+`，而不是当每文件上限命中时；
- 对选定的每文件匹配进行轮转调度，使单个文件不会垄断页面；
- 用 `sanitizeText()`（`packages/utils/src/sanitize-text.ts`，剥离 ANSI 转义、NUL 和其他控制字符）清洗发出的匹配和上下文行，然后通过 `formatMatchLine()` 为模型、通过 `formatCodeFrameLine()`（`packages/coding-agent/src/utils/render-utils.ts`）为 TUI 格式化行；
- 在 hashline 模式下，对每个符合条件的已渲染文件调用 `getEditStore(session).recordSnapshotFile()` 以生成 `#TAG` 锚点，然后用 `recordSeenLinesFromBody()` 记录发出的行。归档条目、不可变外部物化和不可变 URL scheme 被跳过；可变的基于文件的 URL（`local://`）会针对其宿主文件做快照（`resultSnapshotPath()`）。对于快照而言过大或不可读的文件回退为普通行输出。

14. 最终文本通过 `truncateHead(rawOutput, { maxLines: Number.MAX_SAFE_INTEGER })` 传递，因此生效的上限是 `packages/coding-agent/src/tools/streaming-output.ts` 中的默认字节上限，而不是默认行上限。
15. `toolResult()` 附加文本以及限制/截断元数据。

## 模式 / 变体

1. **单文件路径**
   - 原生 `grep()` 将单个文件作为文本搜索，包括跨缓冲文件含 NUL 字节的文件、流式超大文件，以及在前 4 MiB 窗口内的多行搜索；指定文件绝不会由 ovnfs 守护进程应答（见说明）。
   - 输出是匹配/上下文行的扁平列表。
   - 在原生匹配和 JS 每文件上限之后，可见上限是前 `50` 个匹配。
2. **单目录路径或单类 glob 路径**
   - `parseSearchPath()` 可将输入拆分为 `path` + `glob`。
   - 一次原生 `grep()` 以 `gitignore` 和 `hidden:true` 扫描目录树。
   - 二进制检测跳过前 64 KiB 中含 NUL 字节的文件，并在稍后报告的匹配或上下文行包含 NUL 时停止扫描该文件（保留较早的匹配）；内容匹配的跳过文件列在 `details.binaryMatches` 中。
   - 结果分组为 20 文件页面；使用 `skip` 并带上限制消息中显示的下一页文件偏移。
   - JS 对选定文件的匹配进行轮转调度。
3. **多个显式路径/glob**
   - `resolveExplicitSearchPaths()` 将它们折叠为公共基础和花括号并集 glob、显式文件列表或逐目标搜索，当公共祖先本身不是请求的范围（或纯文件条目会被降级为目录遍历）时采用逐目标搜索。
   - 缺失条目会被非致命地跳过，除非全部缺失。
   - 以 `!` 开头的条目（除非它命名现有路径）是排除 glob，而不是搜索根：`!*.test.ts` 丢弃任意深度匹配的文件，`!vendor` 丢弃任意位置的该文件夹，`!src/legacy`（或 `!./gen`）仅相对于 cwd 丢弃它。与 `rg -g '!…'` 一样，排除过滤的是每个命名路径之下被遍历的内容，而不是命名路径本身（`src/app.test.ts;!*.test.ts` 搜索该文件）。当只有排除项时，搜索覆盖 `.`。`exclusionsForRoot()` 将它们作为 `exclude` 重基到每个原生搜索根，将 cwd 相对的排除项以带前导 `/` 标记为根锚定；遍历器的 `WalkFilter::exclude` 跳过匹配的文件且不遍历匹配的文件夹，因此被排除的文件绝不计入匹配上限或 20 文件页面。`approvalCacheTargets` 丢弃排除条目，因此它们不授予任何权限，并对任何包含此类条目的列表也以 cwd 为键，因为执行可能搜索 cwd。
4. **归档成员路径**
   - 仅支持 UTF-8 文本条目。成员被提取到临时暂存文件以供原生 grep，然后显示为 `archive.ext:member`。
5. **内部 URL 路径**
   - 原生 grep 通过 URL 文件系统遍历和读取它们（`skill://<name>` 搜索技能目录；`omp://` 遍历每个嵌入的文档文件，因此可作为文档搜索根）。命中以完整 URL 命名。
   - URL glob 拆分为基础 URL + glob（`local://notes/**/*.md`、`local://*.md`）。
   - 远程 `ssh://` 目录通过 URL 文件系统暴露结构化条目，因此目录和 glob 范围会搜索真实远程文件内容并保留 `ssh://` 身份。超过 1 MiB 的列表响应会被拒绝，而不是静默截断；现有的每文件 1 MiB UTF-8 限制仍然适用。
   - 来自不可变 scheme 的来源会抑制可编辑 hashline 锚点；`local://` 命中保留它们。

## 副作用

- 文件系统
   - 对解析后的搜索根和输入路径执行 stat。
   - 通过原生 `grep()` 读取匹配的文件。
   - 在会话的原生 `EditStore` 中记录符合条件的整文件快照和发出的已见行，用于 hashline 锚点。
   - 将可搜索归档成员提取到临时 UTF-8 暂存文件并在 `finally` 中移除；外部 Web 内容可能通过读取缓存得到物化。
- 会话状态（transcript、memory、jobs、checkpoints、registries）
   - 读取会话设置以获取上下文默认值。
   - 通过 `InternalUrlFilesystem` 使用会话的 `sessionResolveContext()` 解析内部 URL；`router.locate()` 仅将可变 URL 命中映射到其宿主文件以用于 hashline 快照。
   - 用截断/限制元数据填充工具的 `details.meta`。
- 后台工作 / 取消
   - 在 JS 层被包裹在 `untilAborted(signal, ...)` 中。
   - `grep.ts` 将中止 `signal` 和 `timeoutMs: SEARCH_GREP_TIMEOUT_MS`（`30_000`）传入原生 `grep()`，因此原生扫描可取消且有时间限制。

## 限制与上限

- 文件页上限：`20` 个文件（`packages/coding-agent/src/tools/grep.ts` 中的 `DEFAULT_FILE_LIMIT`）。
- 每文件匹配上限：多文件范围为 `10`（`MULTI_FILE_PER_FILE_MATCHES`），单文件范围为 `50`（`SINGLE_FILE_MATCHES`）。
- 普通原生预选上限：每次调用 `2000` 个匹配（`INTERNAL_TOTAL_CAP`）。行范围过滤器会在 JS 过滤之前增大获取上限。
- 行截断：每行发出的行内容 `512` 字节 UTF-8，包括原生 `...` 标记，但不包括行前缀或 `[col N]` 后缀（`packages/coding-agent/src/tools/streaming-output.ts` 中的 `DEFAULT_MAX_COLUMN`）。原生 grep 以搜索器找到的第一个匹配为中心对截断的匹配行开窗（从行首重新运行搜索缓冲区，如 ripgrep 的打印机所做），并报告其 `column`；JS 报告 `linesTruncated`。
- 最终文本截断：`truncateHead()` 默认字节上限 `50 * 1024` 字节（`packages/coding-agent/src/tools/streaming-output.ts` 中的 `DEFAULT_MAX_BYTES`）。`grep.ts` 将 `maxLines` 覆盖为 `Number.MAX_SAFE_INTEGER`，因此正常 grep 输出按字节封顶，而不是按行封顶。
- 上下文默认值：`packages/coding-agent/src/tools/settings.ts` 中的 `grep.contextBefore = 0`、`grep.contextAfter = 0`。
- 分页：`skip` 是多文件范围的文件页偏移。当还有更多文件时，结果文本会说 `Use skip=<N> for the next page`。
- 原生目录扫描缓存：该工具原生禁用——`GrepOptions` 没有 `cache` 字段；`crates/natives/src/grep.rs` 中的 `build_grep_walk_request` 硬编码 `.cache(false)`。
- 原生 grep 墙钟预算：每次调用 `30_000ms`（`packages/coding-agent/src/tools/grep.ts` 中的 `SEARCH_GREP_TIMEOUT_MS`）；达到时会抛出 `Grep timed out after 30s; ...`。
- 原生每文件搜索窗口：`4 * 1024 * 1024` 字节（`crates/natives/src/grep.rs` 中的 `MAX_FILE_BYTES`，在 `grep.ts` 中镜像为 `NATIVE_GREP_MAX_FILE_BYTES`）。超大的主机和内部 URL 文件仅在其前导窗口内被搜索；目录扫描会将它们推迟到正常大小文件搜索完毕之后，并可能在满足匹配预算后省略该轮。显式超大文件范围会收到部分覆盖说明；前缀无法读取的超大文件贡献一个跳过文件计数。

## 错误

- 当裁剪后的 `pattern` 为空时返回 `Pattern must not be empty`。
- 对于负数或非有限 `skip` 返回 `Skip must be a non-negative number`。
- 当任何规范化 `path` 条目为空时返回 `Search scope entries must be non-empty paths or globs`。
- 当内部 URL（或 URL glob 的基础）无法通过 URL 文件系统执行 stat 时返回 `Cannot search <url>: <reason>`：处理程序的诊断（缺失的 `local://` 文件，针对 `skill://*/SKILL.md` 的 `skill:// URL requires a skill name`）或层级拒绝（`ssh:// access needs exec approval; …`）。
- 对于既没有结构化条目也没有本地路径的目录资源，返回 `… lists only through the read tool`（来自原生 grep）。
- 对于不可获取的外部 URL scheme（`ftp`/`ws`/`wss`）或遭拒绝的获取，返回 `Cannot search external URL: ... Use \`read\` to fetch web content, then search the returned text.`。
- 行范围选择器错误包括 `Line-range selector requires a single file, not a glob: ...`、`Line-range selector requires a single file: ... is a directory` 和 `Path not found for line-range selector: ...`。
- 当所有归档选择器都不可读、为二进制或非 UTF-8 时返回 `Cannot search archive member(s): ...`。
- 当基于文件系统的解析基础路径缺失时返回 `Path not found: ...`（多路径调用追加提示 `(\`path\` list entries must each exist relative to cwd)`），或当每个多路径文件系统条目都缺失时返回 `Path not found: ...; list each target in the semicolon-delimited \`path\``（当不可读归档成员有贡献时附带归档提示）。
- 原生搜索通常从 Rust 正则回退到 PCRE2，最后回退到字面量模式，而不是拒绝正则语法；残留的原生正则错误表现为 `Invalid regex: ...`。
- 多文件原生扫描在 `grep.rs` 内部跳过每文件的打开/搜索失败；扫描继续处理存活的文件。
- 当原生 grep 达到 `SEARCH_GREP_TIMEOUT_MS` 时返回 ``Grep timed out after 30s; narrow paths or pattern, or scope with `glob` first``。

## 说明

- 每次搜索，无论主机路径还是内部 URL，都先使用 Rust 正则，当模式需要 lookaround 或反向引用等特性时使用 PCRE2。
- 原生 `build_matcher()` 会自动转义无法成为有效量词的花括号。有效量词如 `a{2,4}` 仍为 regex 语法。
- 如果 Rust 正则和 PCRE2 都拒绝分组语法，原生编译会在转义未转义的圆括号后重试，最后按字面量处理原始模式。
- 内部 URL 在工具中绝不会变为主机路径：原生 grep 通过 URL 文件系统解析它们，命中保留其 URL 拼写。
- 审批是路由对原始 `path` 文本的 `readTier`（子串扫描，因此分隔列表无法隐藏诸如 `ssh://` 的 exec 层级 scheme）；URL 文件系统拒绝任何读取层级超过它的 scheme。
- 诸如 `*.ts` 的裸 glob 匹配任意深度。`dir/*.ts` 只匹配直接子项；使用 `dir/**/*.ts` 递归。包含 glob 字符的现有字面路径优先于主机路径 glob 解析。
- `hidden:true` 在 `grep.ts` 中是硬编码的；没有面向模型的标志来排除 dotfile。
- `gitignore:false` 只影响原生目录遍历。它不会禁用工具自身的路径规范化或显式文件处理。
- 当 `path` 解析为多个精确文件时，每个目标在 JS 分组之前获得自己的原生获取上限（通常为 `2000`；行范围过滤器会增大该上限）。
- hashline 模式中的 section 标签是来自会话快照存储的四十六进制不透明快照标签；`grep` 尽可能记录整文件快照，并在标头下打印裸行号。
- 在 ovnfs 检出之下，原生 `grep()` 会询问为其服务的 ovnfs 守护进程，而不是遍历 NFS 挂载（`crates/xfs/src/ovnfs.rs`）：omp-xfs 从挂载源或 ovnfs 的状态目录找到主机挂载表中的 ovnfs 挂载和守护进程的管理套接字，守护进程在进程内搜索检出目录的 overlay。不涉及任何 ovnfs 设置或二进制。指定文件、`onMatches` 流式和 `type` 过滤器始终使用原生遍历器；任何守护进程失败（无守护进程、另一协议版本、服务另一挂载的守护进程、错误回复）都会回退到原生遍历，取消搜索会关闭守护进程连接，从而取消其搜索。守护进程回复不携带二进制匹配字段，因此由守护进程应答的目录搜索会保持 `binaryMatches` 未设置。
