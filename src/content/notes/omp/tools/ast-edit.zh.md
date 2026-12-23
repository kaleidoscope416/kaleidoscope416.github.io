---
title: "ast_edit"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/ast-edit'
published: true
---

> 通过原生 ast-grep 预览并应用对源文件的结构化重写。

## 源码

- 入口：`packages/coding-agent/src/tools/ast-edit.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/ast-edit.md`
- 关键协作者：
   - `crates/natives/src/ast.rs` — 原生重写规划与文件变更
   - `crates/ast/src/language/mod.rs` — 原生包装器使用的语言别名与扩展名推断。
   - `crates/ast/src/ops.rs` — 模式编译、JSON 成员片段回退以及编辑重叠验证
   - `packages/coding-agent/src/tools/path-utils.ts` — 路径/glob 解析（宿主路径和内部 URL）与多路径解析
   - `packages/coding-agent/src/internal-urls/url-filesystem.ts` — `InternalUrlFilesystem`，原生 ast-edit 用于读写 URL 的 URL 文件系统
   - `packages/coding-agent/src/tools/resolve.ts` — 预览/应用队列
   - `packages/coding-agent/src/utils/render-utils.ts` — 解析错误去重与显示上限
   - `packages/coding-agent/src/utils/file-display-mode.ts` — hashline 与行号差异引用
   - `packages/coding-agent/src/tools/hashline-format.ts` — 用于预览锚点的稳定 hashline 头部格式
   - `packages/natives/native/index.d.ts` — JS 可见的原生绑定契约

## 输入

| 字段    | 类型                             | 必填     | 描述                                                                                                                                                                                                  |
| ------- | -------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ops`   | `{ pat: string; out: string }[]` | 是       | 一条或多条重写规则。`pat` 必须非空。重复的 `pat` 值会在原生执行前失败。空的 `out` 会删除匹配的节点。                                                               |
| `paths` | `string[]`                       | 是       | 一个或多个文件、目录、glob、可写文件的内部 URL（`local://`），或它们之下的 glob。要求至少一个非空条目。获取的外部 URL 是只读的，不能重写。 |

共享 AST 模式语法和语言目录：参见 [`ast_grep`](/notes/omp/tools/ast-grep/#inputs)。

- `ast_edit` 使用相同的 `$NAME`、`$_`、`$$$NAME` 和 `$$$` 元变量语义。
- 该工具提示词添加了重写特定的约束：
   - 元变量名称必须大写，并且必须代表整个 AST 节点，
   - 来自 `pat` 的捕获会替换到 `out` 中，
   - 每次重写都是 1:1 的结构化替换；一个捕获不能扩展为多个兄弟节点，除非语法本身允许在该位置进行这种扩展。

`ast_edit` 由 `astEdit.enabled` 默认启用。它是可被发现的，而不是 essential 工具集的一部分。

## 输出

- `ast_edit` 自身的一次性预览结果。非空提案以 `Staged as a proposal — files NOT modified yet...` 开头，并命名 `resolve` 和 `reject` 命令。
- 面向模型的 `content` 是一个文本块，显示拟议编辑，对于目录/多文件运行按文件分组。
   - 每个变更渲染为两行。Hashline 模式在 `[PATH#TAG]` 头下使用 `-LINE:before` / `+LINE:after`；普通模式使用 `-LINE:COLUMN before` / `+LINE:COLUMN after`。
   - 每个 `before`/`after` 片段只显示第一行，并在包装器中截断到 120 字符。
   - 适用时会附加 `Limit reached; narrow paths.` 和格式化解析问题。
- 如果没有重写匹配，文本为 `No replacements made`，并在存在时附加格式化解析问题。
- `details` 包含聚合预览元数据：
   - `totalReplacements`、`filesTouched`、`filesSearched`、`applied`、`limitReached`
   - 可选的 `parseErrors`、`parseErrorsTotal`、`scopePath`、`files`、`fileReplacements`、`displayContent`、`searchPath`、`cwd`、`meta`
- 该工具始终先预览（直接结果中 `applied: false`）。实际文件写入只在之后通过 `resolve` 命令发生，其参数是一句话的原因。
- 当预览产生了替换时，`ast_edit` 还会排队一个待处理的 resolve 动作。成功应用会返回单独的 resolve 分发结果（在 `resolve` 调用上），而不是另一个 `ast_edit` 结果。

## 流程

1. `AstEditTool.execute()` 在 `packages/coding-agent/src/tools/ast-edit.ts` 中验证每个 op：
   - 空 `pat` 失败，
   - 至少需要一个 op，
   - 重复的 `pat` 值失败，
   - ops 被转换为 `Record<pattern, replacement>`。
2. 包装器通过 `$envpos(..., 1000)` 读取 `PI_MAX_AST_FILES`，并将其用作原生 `maxFiles` 上限，同时用于预览和应用。
3. 路径规范化、内部 URL 处理、缺失路径分区以及多路径解析遵循与 `ast_grep` 相同的 `path-utils.ts` 流程，其中 `fileWritableOnly` 在任何文件系统访问之前拒绝工具不可写的 scheme URL（`router.fileWritable()`）。该调用的 `InternalUrlFilesystem` 携带其审批层级（`paths` 上最严格的 `router.writeTier()`），因此高于该层级时对 URL 的原生写入会被拒绝。
4. 作用域的 `isDirectory` 标志（在 `resolveToolSearchScope` 中通过 URL 文件系统执行 stat 设置）决定是否渲染分组的目录输出。
5. `runAstEditOnce(...)` 在第一遍始终以 `dryRun: true` 和 `failOnParseError: false` 运行原生 `astEdit(...)`。
6. `crates/natives/src/ast.rs` 中的原生 `ast_edit`：
   - 规范化重写映射，并按模式字符串排序规则，
   - 解析严格性（默认 `smart`），
   - 从文件或带 gitignore 感知的目录扫描中收集候选文件，
   - 为每个候选文件独立推断语言，除非内部提供了 `lang`，
   - 为每个发现的语言编译每条重写；在某种语言中无法解析的规则会跳过该语言的文件并报告解析问题，
   - 解析每个文件，跳过带有语法错误树的文件，为每个匹配收集 `replace_by(...)` 编辑，强制执行替换和文件上限，并返回文本形式的 before/after 片段加上源范围。
7. TS 包装器对解析错误去重并设上限，按文件分组变更，并渲染预览差异行。
8. 如果预览找到了替换且 `applied` 为 false，`queueResolveHandler(...)` 会注册一个非强制的待处理 resolve 调用器。在其待处理期间，会话会展示一个携带 resolve 提醒的 `SoftToolRequirement`：当工具命令已挂载时其 `toolName` 为 `bash`，否则为 `resolve`，其 `satisfies` 谓词是 `isPreviewResolutionToolCall`（以 `resolve`/`reject` 开头的 bash 命令行，或直接的 `resolve`/`reject` 调用）。agent 运行时会注入提醒，并仅在模型拒绝该轮次时升级为对该工具的强制调用。
9. 在 `resolve` 调用上（作为工具命令的 `resolve <reason>`，或未挂载工具命令时的顶层 `resolve` 工具），排队的回调会以 `dryRun: false` 重新运行同一重写集，重新计算计数，并在实时结果不再与预览匹配时返回错误结果（`stalePreview`）。当前实现会在重新运行后比较替换总数和每文件计数；如果新运行已经写入了不同的计数，结果会被标记为错误。
10. 在非过时的应用上，回调返回 `Applied N replacements in M files.`（在 hashline 模式下其后跟随从应用后内容重新记录的新 `[path#tag]` 快照头）；在丢弃（`reject <reason>`）时，该调用会返回丢弃消息而不修改文件。

## 模式 / 变体

- 单文件：针对一个文件预览或应用。
- 目录 + 可选 glob：原生扫描遍历目录，然后按编译后的 glob 过滤。
- 多个显式路径/glob：包装器将它们合并为一个合成作用域，或在路径仅在根处汇合时按目标运行原生调用。
- 内部 URL 输入：仅限可写文件的 scheme（`local://`）；只读和由处理器写入的 scheme 会预先拒绝。原生预览和应用通过 URL 文件系统读写它们，该系统重定向到其宿主文件；应用过程会在相同层级构建自己的文件系统（无调用信号）。审批是目标 scheme 中最高的写入层级；命中项按完整 URL 命名，hashline 快照绑定到定位到的宿主文件。
- 预览模式：始终是直接的 `ast_edit` 工具结果。
- 应用模式：只能通过排队的 resolve 回调到达——在预览后，以工具命令的 `resolve <reason>` 或 `reject <reason>`，或未挂载工具命令时的顶层 `resolve`/`reject` 工具。
- Hashline 输出模式与普通行/列模式：由 `resolveFileDisplayMode()` 控制。

## 副作用

- 文件系统
   - 预览读取文件并扫描目录。
   - 每次原生应用过程会在写入前将变更文件暂存到内存中；该过程中的计算/重叠失败不可能部分修改较早的文件。写入循环期间的写入失败或取消仍可能使较早的写入被应用。多目标调用运行独立的过程，因此较后目标的失败不会回滚较早的目标。
- 会话状态（转录、内存、任务、checkpoint、注册表）
   - 通过 `queueResolveHandler(...)` 注册一个非强制的待处理 resolve 调用器。
   - 在待处理期间展示一个 `SoftToolRequirement`（带 resolve 提醒）；agent 运行时仅在不符合时升级为对其 `toolName`（工具命令已挂载时为 `bash`，否则为 `resolve`）的强制调用——没有引导消息，也没有每次预览的强制工具选择。
- 用户可见提示 / 交互式 UI
   - 直接的 `ast_edit` 结果是预览。
   - 后续应用/丢弃通过 `resolve` 和 `reject` 命令暴露（工具命令未挂载时为顶层工具）。
- 后台工作 / 取消
   - 原生预览/应用工作通过 `task::blocking(...)` 在阻塞 worker 上运行。
   - 取消和可选的原生超时通过 `CancelToken::heartbeat()` 协作。

## 限制与上限

- 包装器暴露的文件上限：`PI_MAX_AST_FILES`，默认 `1000`，位于 `packages/coding-agent/src/tools/ast-edit.ts`。该上限独立传递给每个原生目标，不在多目标调用之间全局强制。
- 原生 `maxFiles` 和 `maxReplacements` 在 `crates/natives/src/ast.rs` 中提供时都会被钳制到至少 `1`。
- 包装器从不设置 `maxReplacements`；因此原生行为默认为一次运行实际上无限制的替换。
- 解析问题会通过 `packages/coding-agent/src/utils/render-utils.ts` 中的 `capParseErrors(...)` 去重并设上限为 `PARSE_ERRORS_LIMIT = 20` 个条目；`details.parseErrors` 携带设上限后的列表，而 `details.parseErrorsTotal` 是设上限前去重后的计数。
- 目录扫描使用 `include_hidden: true`、`use_gitignore: true`，并跳过 `node_modules`，除非 glob 文本在 `crates/natives/src/ast.rs` 中明确提及 `node_modules`。
- 不存在单独的 glob 展开计数上限。候选数量就是解析后的路径/glob 在 gitignore 过滤之后展开出来的结果，然后原生 `maxFiles` 在触及配置的文件数量后停止变更。
- 预览文本会在 `packages/coding-agent/src/tools/ast-edit.ts` 中将每个渲染的 `before` 和 `after` 第一行截断到 120 字符。

## 错误

- TS 包装器会针对以下情况引发 `ToolError`：空模式、重复重写模式、空路径条目、工具不可写 scheme 的内部 URL（`Cannot rewrite <url>: <scheme>:// URLs are not editable files`）、URL 文件系统无法 stat 的内部 URL（`Cannot rewrite <url>: <reason>`），以及缺失路径。
- 原生代码会对以下情况返回硬错误：
   - 路径/glob 没有受支持的源文件（`ast_edit found no supported source files for the given path/glob`），
   - 无法解析候选语言（在尽力模式下报告为解析问题），
   - 内部/原生调用中不支持的显式 `lang`，
   - glob 编译错误或搜索根不可读，
   - 计算出的编辑重叠（`Overlapping replacements detected; refine pattern to avoid ambiguous edits`），
   - 越界的编辑范围或非 UTF-8 替换文本，
   - 应用期间的写入失败，
   - 取消或超时。
- 使用 `failOnParseError: false` 时（包装器始终使用此设置），模式编译失败和文件解析失败会成为 `parseErrors`，而不是中止整个运行。
- 如果每条重写模式都编译失败，原生 `ast_edit` 会返回成功的零替换结果，且 `parseErrors` 被填充。
- 包含 tree-sitter 错误节点的文件会被跳过而不重写；它们不会获得部分编辑。
- 如果预览变得过时，应用可能在成功的预览之后失败。resolve 回调会比较替换总数和每文件计数，并返回错误结果，而不是为不匹配的预览静默报告成功。

## 注释

- `ast_edit` 不向模型暴露原生的 `lang`、`strictness`、`selector`、`maxReplacements`、`failOnParseError` 或 `timeoutMs` 字段。运行时将调用形态固定为预览优先、smart 严格性、尽力解析模式。
- 支持混合语言作用域：原生层推断每个候选的语言，并按发现的语言编译每条规则。仅对某些语言可解析的模式会重写那些文件，并为不兼容的语言报告解析问题。
- 不强制幂等性。诸如 `foo($A) -> foo($A)` 的恒等重写仍会在预览中报告匹配的替换；当文件的最终内容未变时，应用会跳过物理写入。持续匹配其输出的重写可以在重复调用时报告替换。
- 重写按文件累积，然后在重叠检查后从文件末尾向前应用。来自多条规则的完全重复编辑（相同范围和替换）只计数一次。其他重叠编辑会中止应用；试运行预览不执行该应用期检查。
- 原生重写规则顺序按模式字符串排序，而不是按原始 `ops` 数组顺序，因为 `normalize_rewrite_map(...)` 会对 `(pattern, rewrite)` 对排序。
- 预览/应用一致性通过应用重跑后的总数和每文件计数验证，而不是对每个替换载荷进行逐字节差异比较。
