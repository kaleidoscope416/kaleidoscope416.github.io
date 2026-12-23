---
title: "glob"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/glob'
published: true
---

> 通过 glob 查找文件系统路径；当你需要内容匹配而非路径匹配时，请使用 `grep`。

## 源码

- 入口：`packages/coding-agent/src/tools/glob.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/glob.md`
- 关键协作模块：
   - `packages/coding-agent/src/tools/path-utils.ts` — 规范化输入；拆分基础路径与 glob（主机路径和内部 URL）。
   - `packages/coding-agent/src/internal-urls/url-filesystem.ts` — `InternalUrlFilesystem`，原生 glob 遍历所经过的 URL 文件系统。
   - `packages/coding-agent/src/tools/list-limit.ts` — 应用结果数量上限。
   - `packages/coding-agent/src/tools/streaming-output.ts` — 按字节上限截断文本输出。
   - `packages/coding-agent/src/tools/tool-result.ts` — 构建 `content` 和 `details.meta`。
   - `packages/coding-agent/src/tools/output-meta.ts` — 限制 / 截断元数据。
   - `packages/coding-agent/src/tools/tool-errors.ts` — 面向用户的错误与取消。
   - `packages/coding-agent/src/tools/index.ts` — 注册内置本地实现。

## 输入

| 字段        | 类型      | 必填 | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | --------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path`      | `string`  | 否   | Glob、文件、目录、内部 URL 或内部 URL glob；主机路径可以组成以分号分隔的列表（`"src/**/*.ts; test/**/*.ts"`）。省略时默认为 `.`；显式空字符串会被拒绝。注册的内置实现还将仅含斜杠的输入（如 `/`）视为会话 cwd。包含定界符的现有路径保持字面量；否则分号拆分无需存在性检查，而逗号/空白拆分需要做存在性校验。每个目标都成为自己的遍历根，多目标扫描并发运行。内部 URL 在其根之下进行 glob（`local://*.md`、`omp://**/*.md`）；`ssh://` 路径会把调用提升到 `exec` 审批。 |
| `hidden`    | `boolean` | 否   | 包含隐藏文件。默认为 `true`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `gitignore` | `boolean` | 否   | 在本地原生 glob 期间遵循 `.gitignore`。默认为 `true`；设为 `false` 可包含被 gitignore 的文件。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `limit`     | `integer` | 否   | 正的结果数量。默认为 `200`；更大的请求最多返回 `200` 条路径。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

`glob` 默认启用（`glob.enabled = true`），是一个必备工具。

## 输出

该工具返回单个文本块以及结构化的 `details`。

- 成功文本：匹配路径按多级、前缀折叠的目录树分组（`formatGroupedPaths()`）：每个嵌套层级一个 `#`，单子目录链折叠为一个标题（`# a/b/c/`），文件以裸形式列在所属最深层的标题之下；根级匹配不带标题列出。目录匹配带尾部 `/`。精确文件输入将该文件路径作为一行返回。
- 空完成扫描：`No files found matching pattern`，可选地后跟缺失路径提示；标记为 `useless`。
- 超时扫描返回成功的截断部分结果。没有匹配时，只返回不完整扫描提示，绝不声称不存在；该结果同样标记为 `useless`。
- 当请求了大于 200 的 `limit` 且结果达到上限时，结果限制提示为 `200 results limit reached (limit=<N> clamped to the max of 200)`；`meta.limits.resultLimit.requested` 记录 `<N>`。在硬性上限处，不会给出无用的更大限制建议。
- 多路径部分缺失：在结果块之后，或在空结果行之后追加 `Skipped missing paths: ...`。
- `details` 可能包含：
   - `scopePath`：所搜索根或合并根的显示形式；`cwd`：超链接基址。
   - `fileCount`：结果限制后返回的路径数量。
   - `files`：返回路径组成的数组。
   - `truncated`：是否发生了结果数量或字节截断。
   - `resultLimitReached`：已达到结果限制。
   - `missingPaths`：多路径调用中被跳过的缺失输入。
   - `truncation` / `meta.limits`：供渲染器使用的结构化截断与限制元数据。
- 流式输出：当运行时提供 `onUpdate` 时，本地实现在 glob 过程中发出递增的换行分隔文本快照，节流为 200 毫秒。最终输出是分组形式；流式快照不是。

## 流程

1. `GlobTool.execute()` 将可选的 `path` 字符串规范化为根（省略时默认为 `.`）。除非注入了自定义操作，`expandDelimitedPathEntries(..., parseFindPattern)` 会保留包含定界符的现有路径和内部 URL 输入。其他复合条目按分号拆分且不检查每个部分，当至少一个部分可解析时按逗号拆分，或当每个部分都可解析时按空白拆分。
2. 工具使用 `normalizePathLikeInput()`、`/\\/g -> "/"` 和 `router.normalize()`（单斜杠 URL 别名）规范化每个条目。注册工厂设置 `rootPathAlias: true`，将仅含斜杠的输入重映射为 `.`。其他解析为 `/` 的根会被拒绝。空规范化条目会失败并报 `` `path` must contain non-empty globs or paths ``。它在调用的审批层级（`read`，或当原始 `path` 指定 `ssh://` 时为 `exec`，与 `grep` 相同）通过 `sessionResolveContext()` 构建一个 `InternalUrlFilesystem`。
3. 对于多路径本地调用，`partitionExistingPaths(..., parseFindPattern, urlFilesystem)`（`packages/coding-agent/src/tools/path-utils.ts`）通过 URL 文件系统对每个基础路径执行 stat。缺失条目会被跳过；如果全部缺失，工具抛出 `Path not found: ...`。单个缺失路径仍会硬失败。
4. 对于多条目调用，工具调用 `resolveExplicitFindPatterns()`；它将每个条目解析为其自己的 `(basePath, globPattern, hasGlob)` 目标，使每条路径都作为自己的根被遍历（折叠到共享祖先会扫描无关的兄弟目录）。单条目调用直接使用 `parseFindPattern()` 解析。
5. `parseFindPattern()` 确定 `(basePath, globPattern, hasGlob)`：
   - 无 glob 字符（`*`、`?`、`[`、`{`）=> 以隐式 `**/*` 搜索该路径。
   - glob 在第一段 => 从 `.` 开始搜索，且除非模式已以 `**/` 开头，否则为其加上 `**/` 前缀。
   - glob 在路径中靠后 => 在第一个含 glob 的段处拆分。
   - glob 以 `/`（或 Windows `\` 分隔符）结尾 => 从匹配器中去掉末尾分隔符，并将匹配限制为目录，包括目录符号链接；名称匹配的文件被排除。
   - 内部 URL => 在其 `scheme://` 根之下像靠后段的 glob 一样拆分（`local://*.md` → 基础 `local://`，非递归 `*.md`）；glob 尾部做百分号解码，编码的元字符保持字面量，`router.isGlob()` 将查询、片段和主机授权部分排除在 glob 之外。
6. `resolveSearchBase()` 将基础路径转换为会话 cwd 下的绝对路径；内部 URL 保持为 URL。剩余解析为 `/` 的情况以 `Searching from root directory '/' is not allowed` 拒绝。未设置 `rootPathAlias` 直接构造的 `GlobTool` 也会拒绝仅含斜杠的输入。
7. `limit` 必须是正整数；默认为 `DEFAULT_LIMIT`（`200`），并被钳制到 `MAX_LIMIT`（`200`）。`hidden` 和 `gitignore` 都默认为 `true`。内部超时为 `5` 秒（`5000` 毫秒），通过 `AbortSignal.timeout(...)` 构建。
8. 随后执行进入分支：
   - **自定义操作分支**：如果存在 `GlobToolOptions.operations.glob`，工具用 `operations.exists()` 检查存在性，在可用时通过 `operations.stat()` 短路精确文件输入，然后用完整的 `GlobOperationsOptions` 包调用 `operations.glob(globPattern, searchPath, options)`：`ignore`（`["**/node_modules/**", "**/.git/**"]`）、`limit`（钳制后的 `effectiveLimit`）、`hidden` 和 `gitignore`（调用方已解析的标志），以及 `signal`（调用方信号加截止时间的组合信号）。每次调用自定义操作都会与该信号竞速，因此从不落定的后端会在截止时间被放弃，而不会阻塞工具；当截止时间触发时仍未应答的调用会被报告为超时，而绝不会报告为缺失路径。
   - **内置本地分支**：工具对每个目标的 `searchPath` 执行 stat（URL 目标通过 URL 文件系统）。精确文件输入立即返回。目录输入调用 `natives.glob()`，参数为 `hidden`、`maxResults: effectiveLimit`、`sortByMtime: true`、`gitignore: useGitignore`、`recursive: false`（递归来自 `parseFindPattern()` 添加的 `**/` 前缀）、组合中止信号，以及 `filesystem: urlFilesystem.shellFilesystem()`，使 URL 根能够原生遍历；多目标调用并发运行其 glob。
9. 在本地分支中，可选的 `onMatch` 回调将每个匹配转换为显示路径（主机路径为 cwd 相对路径，URL 根之下为通过对 `resolveSearchResultPath()` 得到的带百分号编码段的完整 URL），并发出节流的进度更新。
10. 原生 glob 返回后，JS 合并各目标的结果，对重复的显示路径去重，并在格式化路径前按 `mtime` 降序排序合并列表。
11. `buildResult()` 应用 `applyListLimit()` 再次将数组上限钳制到 `effectiveLimit`，使用 `formatGroupedPaths()`（来自 `@oh-my-pi/pi-utils`）格式化路径，追加超时/缺失路径提示，然后以 `maxLines: Number.MAX_SAFE_INTEGER` 运行 `truncateHead()`。实际上这保留了 50 KiB 的字节上限，同时禁用了默认的 3000 行上限。结果限制与钳制提示位于输出元数据中，并在截断后追加，因此较长的列表不会截掉它们。
12. `toolResult()` 打包文本加 `details`，并为渲染器记录结果限制 / 截断元数据。

## 模式 / 变体

- **精确文件路径**：如果解析后的输入没有 glob 且解析路径 stat 为文件，则输出即为那一条路径。
- **目录路径**：如果解析后的输入没有 glob 且 stat 为目录，工具以隐式 `**/*` 搜索它。
- **单 glob 路径**：一个输入，由 `parseFindPattern()` 解析。
- **多路径搜索**：多个输入由 `resolveExplicitFindPatterns()` 解析为逐条目目标，每个目标作为自己的根并发遍历，之后合并。
- **含缺失输入的部分多路径搜索**：本地多路径调用跳过缺失的基础路径，并将其作为 `missingPaths` / `Skipped missing paths: ...` 暴露。
- **内部 URL 输入**：原生 glob 通过 URL 文件系统遍历 URL：基于文件的 scheme（`skill://<name>` 遍历技能目录，`local://notes/*.md`、`memory://root/**/*.md`）重定向到其宿主文件，虚拟 scheme 列出其渲染后的条目（`omp://tools/*.md`），远程 `ssh://` 目录暴露结构化条目而无需本地挂载。结果是完整 URL。`ssh://` 需要 `exec` 审批，审批闸门在任何处理程序解析它之前会请求该审批；超过 1 MiB 的目录列表响应会被拒绝。
- **自定义委托搜索**：使用注入的 `GlobOperations` 而非本地 fs + 原生 glob。

## 副作用

- 文件系统
   - 对解析后的基础路径执行 stat，在本地多路径模式下预先对每个候选基础路径执行 stat。
   - 不写入文件。
- 子进程 / 原生绑定
   - 内置本地模式调用原生 `@oh-my-pi/pi-natives` glob 实现。
- 会话状态（transcript、memory、jobs、checkpoints、registries）
   - 在提供 `onUpdate` 时发出结构化进度更新。
   - 向工具结果添加截断 / 限制元数据。
- 后台工作 / 取消
   - 两个分支都可通过调用方中止信号加上内部超时取消。自定义分支在截止时间还会停止_等待_：忽略 `signal` 且从不落定的后端会被丢弃而不是继续等待，其迟到的拒绝会被吸收，而不会作为未处理的拒绝浮出。

## 限制与上限

- 默认结果限制：`200`（`packages/coding-agent/src/tools/glob.ts` 中的 `DEFAULT_LIMIT`）。
- 最大结果限制：`200`（`MAX_LIMIT`）；更大的输入会被钳制。
- 扫描超时：固定为 `5000` 毫秒，同时应用于内置本地分支和自定义操作分支。在自定义分支中，它是对等待时间的上限，而不是对后端自身工作的上限：截止时间时仍未完成的调用会被放弃，已应答的根会被保留，结果作为标记为 `timedOut` 的部分扫描返回。
- 输出字节上限：`50 * 1024` 字节（`packages/coding-agent/src/tools/streaming-output.ts` 中的 `DEFAULT_MAX_BYTES`）。
- `truncateHead()` 中默认的通用行上限是 `3000`，但 `glob` 将 `maxLines` 覆盖为 `Number.MAX_SAFE_INTEGER`，因此字节大小——而非行数——才是实际的输出截断上限。
- 流式更新节流：两次 `onUpdate` 发出之间 `200` 毫秒。
- 排序顺序：在内置本地分支中，目录分组前按最近的 `mtime` 优先排序。工具在 JS 中重新排序合并后的原生结果。按 mtime 排名仍然需要遍历所搜索的树；在巨大根上使用窄文件名模式也无法避免该开销。

## 错误

- 来自 `GlobTool.execute()` 的面向用户 `ToolError` 包括：
   - `` `path` must contain non-empty globs or paths ``
   - `Path not found: ...`
   - `Searching from root directory '/' is not allowed`
   - 非正或非整数的 `limit` 会参数校验失败。
   - `Path is not a directory: ...`
   - 超时返回部分匹配并附带不完整扫描提示，引导调用方前往更深的目录。零匹配时明确说明扫描 `NOT proof of absence`。它是成功的截断结果，而不是抛出的错误。
   - 当 URL 目标无法通过 URL 文件系统执行 stat 时，返回 `Cannot glob <url>: <reason>`：处理程序的诊断（缺失的 `local://` 文件；针对 `skill://*/SKILL.md` 的 `skill:// URL requires a skill name`）或层级拒绝（`ssh:// access needs exec approval; …`）。
- 如果调用方中止，本地分支将 `AbortError` 转换为 `ToolAbortError`，而自定义分支以 `untilAborted()` 中的 `AbortError` 拒绝（不是 `ToolAbortError`）；后端的 `options.signal` 被中止，且不再运行其他后端调用。截止时间到期不是调用方中止，会报告为超时而非错误。
- 非 `ENOENT` 的 stat 失败和其他意外错误会被重新抛出。
- 空匹配不是错误；它们返回无文件文本结果。

## 说明

- 文件名 / 路径发现请使用 `glob`。当选择标准是文件内容或正则匹配时请使用 `grep`；`grep` 接受 `pattern` 并返回锚定的内容匹配，而 `glob` 只返回匹配的路径（`packages/coding-agent/src/prompts/tools/glob.md`、`packages/coding-agent/src/prompts/tools/grep.md`）。
- 裸顶层 glob 会变为递归。`*.ts` 解析为基础 `.` 加 glob `**/*.ts`；`src/*.ts` 仍以 `src` 为根并带非递归 `*.ts` 段；`src/**/*.ts` 保留显式递归。
- 以内部 URL 开头的输入会被保留，而不是按分隔符展开。对多个 URL 范围请分别调用，而不是将它们拼成一个分号字符串。
- `.gitignore` 在内置本地分支中默认启用。使用 `gitignore: false` 为原生遍历禁用它。
- `hidden` 默认为 `true`；排除隐藏文件是选择退出，而不是选择加入。
- 多路径缺失输入容忍在两个分支中都适用，但只有内置本地分支会暴露 `missingPaths` / `Skipped missing paths: ...`。自定义操作分支仅对单输入调用的缺失 `searchPath` 硬失败；在多输入调用中，缺失目标会静默地不贡献任何结果。
- 自定义 `GlobOperations.glob()` 钩子接收 `ignore`、`limit`、`hidden`、`gitignore` 和 `signal`（`GlobOperationsOptions`）。`hidden` 和 `gitignore` 到达时已解析为布尔值，因此委托方可以直接应用调用方策略，而无需猜测默认值；`limit` 是钳制后的有效上限。后端应遵守 `signal`，但工具并不依赖它：无响应的后端会在截止时间被放弃，并报告为超时的部分结果。
- 内置本地 glob 不会强制 `fileType: File`；它可以返回原生 glob 得到的文件和目录。目录路径是递归搜索范围，而不是精确目录直通。
- 显式 `skill://` 遍历会随遍历器进行目录链接循环检测。插件技能保持在其插件包内；其他技能保持在其真实技能根内。链接根和链接后代保留 `skill://` 结果身份。普通主机树遍历仍不下降到目录链接。
- 在 ovnfs 检出之下，原生 `glob()` 会询问为其提供服务的 ovnfs 守护进程，而不是遍历 NFS 挂载（`crates/xfs/src/ovnfs.rs`）：omp-xfs 在主机挂载表中找到 ovnfs 挂载，守护进程在进程内列出检出目录的 overlay。跟随链接的遍历（`skill://`）仍为原生遍历，任何守护进程失败都会回退到原生遍历。
