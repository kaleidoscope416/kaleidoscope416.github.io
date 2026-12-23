---
title: "ast_grep"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/ast-grep'
published: true
---

> 通过原生 ast-grep 在受支持的源文件中进行结构化代码搜索。

## 来源

- 入口：`packages/coding-agent/src/tools/ast-grep.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/ast-grep.md`
- 关键协作者：
   - `crates/natives/src/ast.rs` — 原生扫描、解析、匹配引擎
   - `crates/ast/src/language/mod.rs` — 原生包装层使用的语言别名与扩展名推断。
   - `crates/ast/src/ops.rs` — 模式编译与 JSON 成员片段回退
   - `packages/coding-agent/src/tools/path-utils.ts` — 路径/glob 解析（主机路径与内部 URL）及多路径解析
   - `packages/coding-agent/src/internal-urls/url-filesystem.ts` — `InternalUrlFilesystem`，原生 ast-grep 遍历与读取所经由的 URL 文件系统
   - `packages/coding-agent/src/utils/render-utils.ts` — 解析错误去重与显示上限
   - `packages/coding-agent/src/tools/match-line-format.ts` — hashline 匹配渲染
   - `packages/coding-agent/src/utils/file-display-mode.ts` — hashline 与行号输出模式
   - `packages/natives/native/index.d.ts` — JS 可见的原生绑定契约

## 输入

| 字段  | 类型     | 必填 | 描述                                                                                                                                                                                                                               |
| ------ | -------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pat`  | `string` | 是      | 单个 AST 模式。包装层会裁剪首尾空白并拒绝空字符串。                                                                                                                                                                       |
| `path` | `string` | 否       | 一个文件、目录、glob、内部 URL 或内部 URL glob，或获取的 Web URL——或其中多个以分号分隔的列表（`"src; tests"`）。省略或为空时默认为 `.`（工作区根目录）。空条目会被拒绝。 |
| `lang` | `string` | 否       | 对所有候选文件的语言覆盖，例如对歧义的 `.h` 文件使用 `cpp`。未提供时，按文件推断语言。原生层将空白覆盖视为未提供。                                             |
| `skip` | `number` | 否       | 匹配偏移量。默认为 `0`，然后取 `Math.floor(...)`；负值与非有限值会失败。                                                                                                                                              |

向模型暴露的模式语法与语言支持：

- `$NAME` — 捕获一个 AST 节点。
- `$_` — 匹配一个 AST 节点而不绑定。
- `$$$NAME` — 捕获零个或多个 AST 节点；ast-grep 在下一个可满足的节点处惰性停止。
- `$$$` — 匹配零个或多个 AST 节点而不绑定。
- 元变量名必须大写，且必须代表完整的 AST 节点，而非部分 token 或字符串片段。
- 重复使用同一元变量要求每次出现处代码完全相同。
- 提示词指引要求针对推断或显式选择的语言提供一个有效 AST 节点。原生编译器也接受 JSON 成员片段，如 `"key": $V`，做法是将其包裹在对象中并选择 `pair` 节点；该回退仅适用于 `MultipleNode` 解析失败。
- `.cu` 和 `.cuh` 推断为 C++；C++ 表达式语句模式需要其末尾的 `;`。
- 受支持的规范语言来自 `crates/ast/src/language/mod.rs` 中的 `SupportLang::all_langs()`：`astro`、`bash`、`c`、`cmake`、`cpp`、`csharp`、`dart`、`clojure`、`css`、`diff`、`dockerfile`、`emacs-lisp`、`elixir`、`erlang`、`fortran`、`go`、`graphql`、`haskell`、`hcl`、`html`、`ini`、`java`、`javascript`、`json`、`just`、`julia`、`kotlin`、`lua`、`make`、`markdown`、`nix`、`objc`、`ocaml`、`odin`、`php`、`powershell`、`protobuf`、`python`、`r`、`regex`、`ruby`、`rust`、`scala`、`solidity`、`sql`、`starlark`、`svelte`、`swift`、`toml`、`tlaplus`、`tsx`、`typescript`、`verilog`、`vue`、`xml`、`yaml`、`zig`。

`ast_grep` 默认禁用（`astGrep.enabled = false`），启用后是一个可发现的工具。

## 输出

- 单次工具结果。
- 面向模型的 `content` 为一个文本块：
   - 对于目录/多文件搜索，按文件分组，
   - 匹配行在 `[PATH#HASH]` 下渲染为 hashline 模式下的 `*LINE:text`，否则为 `*LINE|text`，
   - 多行匹配的续行以开头空格渲染，
   - 当 ast-grep 捕获了元变量时，每个匹配有一行可选的 `meta: NAME=value, …`。
- 若未找到匹配，文本为 `No matches found` 或 `No matches found. Parse issues mean the query may be mis-scoped; narrow \`path\` before concluding absence.`，外加格式化的解析问题。
- 若包装层截断了可见结果，文本以 `Result limit reached; narrow path or use skip to page through results.` 结尾。
- `details` 包含计数与元数据，而非完整匹配载荷：
   - `matchCount`、`fileCount`、`filesSearched`、`limitReached`
   - 可选的 `parseErrors`、`parseErrorsTotal`、`scopePath`、`searchPath`、`cwd`、`files`、`fileMatches`、`displayContent`、`meta`
- 原生范围（`byteStart`、`byteEnd`、`startLine`、`startColumn`、`endLine`、`endColumn`）仅存在于原生结果内部；包装层不会直接将其输出给模型。

## 流程

1. `AstGrepTool.execute()` 校验 `pat`、规范化 `skip`，然后将路径解析委托给 `packages/coding-agent/src/tools/path-utils.ts` 中的 `resolveToolSearchScope()`，后者规范化条目、展开分号分隔的列表（外加条件的逗号/空白拆分），并拒绝空的 `path` 条目。
2. 该调用按 `sessionResolveContext()` 的审批层级（`read`，或当原始 `path` 指定 `ssh://` 时的 `exec`，与 `grep` 相同）构建一个 `InternalUrlFilesystem`。内部 URL 保持为 URL（URL glob 分为基础 URL + glob，如同主机 glob）；原生 ast-grep 通过该文件系统解析它们，因此虚拟方案（`omp://`）也可搜索。可读的外部 URL 会被物化为不可变的本地文件以供搜索。
3. 对于多个路径输入，`partitionExistingPaths()` 通过 URL 文件系统对每个基路径执行 stat，仅在至少还有一个存活基路径时丢弃缺失的基路径；若所有基路径都缺失，则调用失败。
4. `parseSearchPathPreferringLiteral()` 将单个路径拆分为 `basePath` 加上可选的 `glob`。`resolveExplicitSearchPaths()` 将多个主机输入合并为公共基路径加花括号并集 glob，或在公共祖先本身不属于请求路径时拆成独立的 `targets`；每个内部 URL 输入各自为一个 target。
5. 包装层通过 URL 文件系统对解析后的基路径执行 stat，以决定输出是否应按目录结果分组。
6. 执行分派为以下之一：
   - 对单个解析后的基路径的一次原生 `astGrep(...)` 调用，或
   - `runMultiTargetAstGrep(...)`，它对每个 target 调用一次原生绑定，将主机路径重新定基到公共根（URL 命中保持完整 URL），全局排序，然后应用 `skip` 与包装层上限。
     每次原生调用都获得 `filesystem: urlFilesystem.shellFilesystem()`。
7. `crates/natives/src/ast.rs` 中的原生 `ast_grep`：
   - 规范化并去重模式，
   - 解析 `MatchStrictness`（默认为 `smart`），
   - 从文件或感知 gitignore 的目录扫描中收集候选文件，
   - 省略 `lang` 时过滤为受支持的源文件；非空白 `lang` 将每个候选都视为该语言，
   - 除非提供了 `lang`，否则按扩展名为每个候选推断语言，
   - 针对出现的每种语言分别编译模式，
   - 读取每个文件，将语法错误树报告为解析问题，运行 `find_all`，并可选捕获元变量绑定。
8. 原生结果按路径与源位置排序，然后按 `offset`/`limit` 分页。
9. TS 包装层规范化解析错误字符串、去重，按格式化路径分组匹配、渲染锚点行、附加限制/解析提示，并返回 `toolResult(...).text(...).done()`。

## 模式 / 变体

- 单文件：原生路径为文件；输出为渲染后匹配行的扁平列表。
- 目录 + 可选 glob：原生扫描遍历目录，然后按编译后的 glob 过滤。
- 多个显式路径/glob：包装层将它们合并为一个合成作用域，或在路径仅在根处相交时按 target 运行原生调用。
- 内部 URL 输入：通过 URL 文件系统原生遍历与读取；命中项以完整 URL 命名（`local://src/a.ts`）。可读的外部 URL 会被物化为不可变的临时文件。
- Hashline 输出模式与普通行号模式：由 `resolveFileDisplayMode()` 控制；hashline 模式需要编辑工具及 hashline 编辑模式，且逐文件锚点还要求一次成功的整文件快照（`getEditStore(session).recordSnapshotFile()`）——超限或不可读文件回退为普通输出。不可变方案的 URL 命中项不获取锚点；可变文件支撑的 URL（`local://`）则针对 `router.locate()` 返回的主机文件进行快照。

## 副作用

- 文件系统
   - 在 TS 包装层中通过 URL 文件系统对输入路径执行 stat。
   - 原生代码通过 URL 文件系统读取匹配文件并扫描目录（主机路径保持原生并使用 `fs_cache`）。
- 会话状态（transcript、memory、jobs、checkpoints、registries）
   - 除常规工具 transcript/结果元数据外无。
- 后台工作 / 取消
   - 原生工作通过 `task::blocking(...)` 在阻塞工作线程上运行。
   - 取消与可选的原生超时通过 `CancelToken::heartbeat()` 协作完成。

## 限制与上限

- 包装层可见结果上限：`packages/coding-agent/src/tools/ast-grep.ts` 中的 `DEFAULT_AST_LIMIT = 50`。
   - 单 target 调用依赖 `crates/natives/src/ast.rs` 中原生默认上限 50。
   - 多 target 调用每个 target 获取 `skip + 50 + 1` 条匹配，然后在全局排序后重新分页。
- 原生 `limit` 被钳制为至少 `1`；省略的 `offset` 在 `crates/natives/src/ast.rs` 中默认为 `0`。
- 解析问题在 `packages/coding-agent/src/utils/render-utils.ts` 中最多渲染 `PARSE_ERRORS_LIMIT = 20` 行；`capParseErrors()` 也将 `details.parseErrors` 限制为这 20 个唯一条目，`details.parseErrorsTotal` 保存上限前去重后的总数。
- 目录扫描使用 `include_hidden: true`、`use_gitignore: true`，并在 `crates/natives/src/ast.rs` 中跳过 `node_modules`，除非 glob 文本显式提及 `node_modules`。
- 包装层与原生 `ast_grep` 均不施加硬性文件数量上限；候选数量即解析后的路径/glob 经 gitignore 过滤后展开的结果。
- 多路径并集在 `resolveExplicitSearchPaths()` 中解析前对相同路径输入去重。

## 错误

- TS 包装层在以下情况抛出 `ToolError`：空模式、无效 `skip`、空路径条目、URL 文件系统无法 stat 的内部 URL（`Cannot search <url>: <handler diagnosis or tier refusal>`），以及缺失路径。受支持的外部读取 URL 在搜索前被物化，而非被拒绝。
- 原生代码对以下情况返回硬错误：
   - 不可读的搜索根或错误的 glob 编译，
   - 取消（`Aborted: Signal`）或超时（`Aborted: Timeout`）。
- 文件级解析失败和逐语言模式编译失败是非致命的：它们累积在 `parseErrors` 中，并与成功匹配一同呈现；其语言没有可编译模式的文件会被跳过。
- `no matches` 不是错误，即使已记录解析问题。包装层将零匹配结果标记为对上下文维护无用。
- 不受支持的 `lang` 会被报告为非致命的逐候选解析问题；若作用域中没有候选，则没有语言解析错误可报告。

## 注意

- `pat` 总被 TS 工具包装为单元素 `patterns` 数组；即使原生绑定支持多个模式，模型也无法通过 `ast_grep` 发送多个模式。
- `ast_grep` 可搜索混合语言树，因为原生编译针对发现的每种语言发生，但提示词仍告诉模型尽量保持调用单语言以减少解析噪声。
- 模式编译针对候选集中存在的每种语言。一个模式可能对某些语言成功，并在同一运行中为其他语言产生逐文件解析错误。
- 带有 tree-sitter 错误节点的文件仍会被搜索；语法警告是附加性的，而非跳过条件。
- 关于 glob 语义，`*.ts` 仅匹配直接子项，而 `**/*.ts` 递归匹配；这由 `crates/natives/src/ast.rs` 中的原生测试覆盖。
- 输出锚点旨在供后续工具使用，但确切锚点格式取决于会话编辑模式（`hashline` 与行号模式）。
