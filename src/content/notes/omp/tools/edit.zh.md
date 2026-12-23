---
title: "edit"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/edit'
published: true
---

> 应用源代码编辑。默认的 [sloppy 模式](#sloppy-mode-default) 使用 `@@:open path` 以及原始 `@@:find` / `@@:rep` 配对。

## 源码

- 入口与模式注册：`packages/coding-agent/src/edit/index.ts`
- 模式 schema：`packages/coding-agent/src/edit/schemas.ts`
- 面向模型的提示词：`crates/edit/prompts/`；紧凑 hashline 变体：`packages/coding-agent/src/edit/hashline-compact.md`
- 约束解码语法：`crates/edit/grammars/`
- 原生桥接：`crates/natives/src/edit.rs` — `EditSession`、`EditStore`、inspection、提示词/语法导出
- Hashline 解析器/应用：`crates/edit/src/modes/hashline/`
- 快照/寄存器状态：`crates/edit/src/store.rs`；暂存、流式预览与结果整形：`crates/edit/src/session.rs`
- 宿主写入、LSP 集成与解析回归处理：`packages/coding-agent/src/edit/index.ts`
- 模式选择/设置：`packages/coding-agent/src/utils/edit-mode.ts`、`packages/coding-agent/src/edit/settings.ts`

## 模式选择与可用性

`edit` 是必需的内置工具。`resolveEditMode()` 按以下顺序选择当前生效的线协议（wire contract）：

1. 针对特定模型配置的变体；
2. `PI_EDIT_VARIANT`；
3. `edit.mode`；
4. 默认的 `sloppy`。

支持的模式有 `hashline`、`apply_patch`、`patch`、`replace` 和 `sloppy`。`edit.mode: none`（或 `PI_EDIT_VARIANT=none`）反而会注销 `edit`，优先级高于 `edit.modelVariants`，关闭 hashline 锚点，并让 `bash` 保持注册而不受 `bash.enabled` 影响；显式工具列表仍只在列出 `bash` 时才包含它。`edit.modelVariants` 使用针对当前模型字符串的最长不区分大小写子串匹配；等长匹配保留配置顺序。`PI_EDIT_VARIANT` 会精确固定模式；对于来自设置的 `hashline`，`PI_STRICT_EDIT_MODE` 会禁用模型族回退到 `replace`（Kimi、MiMo、MiniMax、DeepSeek、StepFun、Codex Spark 和 GLM 5.3 Flash）。

本页主要介绍 hashline。schema、提示词、示例、渲染器以及可选的 Lark 格式会随模式切换。使用 `editPromptVariant: "compact"` 的模型会收到紧凑版 hashline 提示词。在 `apply_patch` 自定义工具模式下，线协议名称为 `apply_patch`；当 `PATH` 中没有 `apply_patch` 程序时，Codex 风格的 shell 调用（`apply_patch <<'EOF' … EOF`，或对补丁加引号）会到达同一内部工具。该工具是 strict 且必需的。在应用之前，它会等待本批次中更早的命令，以及更早的针对相同文件（或它们无法命名的文件）的调用，因此对不同文件的编辑会并行执行；该批次中最后一个 edit 或 write 会等待所有其他调用，因为其 LSP flush 覆盖了它们涉及的文件。

## `magic` 模式

`edit.mode: magic`（或 `PI_EDIT_VARIANT=magic`）会保留 `edit` 工具，但改变其约定：payload 用文字描述改动，每个文件一个节，由辅助模型编写每个文件的补丁。`edit.modelVariants` 无法选择它。源码：`packages/coding-agent/src/edit/magic.ts`；面向模型的提示词：`packages/coding-agent/src/prompts/tools/magic-edit.md`。

```text
# src/jobs.ts
- In `drain()`, declare `limit` before `batch`.
# src/parse.ts
- Rename every `retrunValue` to `returnValue`.
```

schema 为 `{ input: string }`。支持自定义工具语法的提供方会收到该 payload 的 Lark 语法，并像 `hashline` 模式一样原样发送。以 `# ` 开头的行会开启下一个文件，除非它位于代码围栏内；第一个 `# path` 行之前的文本会被拒绝。指定相同路径的节会合并。

1. 应用模型会看到该文件或带行号的摘录。它可以对字面文本执行 `search`，并 `read` 当前草稿的任意部分，包括省略的行及其自身的编辑。
2. 它使用精确的 `old_string` → `new_string` 替换。未命中或有歧义的匹配会返回错误，但不会丢弃已成功的草稿编辑。模型可以检查草稿并在下一轮纠正失败的改动。
3. 一旦模型报告完成，之前可解析的文件必须仍可解析。如果语法退化，模型可以修复草稿。只有完成的草稿会通过常规 edit 引擎写入，该引擎会拒绝过期快照，并报告结果 diff 与诊断。

各文件相互独立。未完成、被拒绝、超时或被驳回的节会让其文件保持不变，并在任何成功 diff 旁报告 `[path] not applied: <reason>`。调用方的编辑格式与 `edit.magic.model` 设置保持不变。

## Hashline 输入

| 字段    | 类型     | 必填     | 说明                                                                                                                                                                                                               |
| ------- | -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `input` | `string` | 是       | 一个或多个包含 hashline 操作的 `[PATH#TAG]` 节。严格的 custom-tool 语法会把各节包裹在 `*** Begin Patch` / `*** End Patch` 中；普通解析器也接受未包裹的 payload。 |

每个节编辑一个现有文件，并且必须从最近一次带锚点的 `read`、`grep` 或成功的 `edit` 结果中复制由四个大写十六进制字符组成的快照标签：

```text
[src/example.ts#1A2B]
PUT 4.=4:
+const value = 2;
```

使用 `write` 创建或整体覆盖文件。Hashline 在应用阶段会拒绝没有标签的带锚点编辑。

当编辑落在同一仓库的另一个 Git worktree 中时，结果会分别写明被编辑的分支和会话所在的分支。这不会切换会话的检出，也不会改变相对路径的解析方式。

## 规范补丁语言

所有行号都指向原始的带标签快照，而不是同一次调用中更早的 hunk。

| 形式                                             | 效果                                                                                                                                                      |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT N.=M:`                                      | 用后面的 `+TEXT` 行替换原始的包含式 `N..M` 行。                                                                                                            |
| `PUT N*:`                                        | 替换从第 `N` 行开始的多行语法块。                                                                                                                         |
| `PUT <N:` / `PUT >N:`                            | 在第 `N` 行紧前方/紧后方插入正文行。`PUT <1:` 是文件头。                                                                                                   |
| `PUT >$:`                                        | 在文件末尾追加正文行。                                                                                                                                    |
| `PUT >N*:`                                       | 在第 `N` 行开始的语法块之后插入。                                                                                                                         |
| `CUT N.=M` / `CUT N*`                            | 删除并捕获包含式范围或解析出的块。添加 `@name` 可写入命名寄存器。                                                                                         |
| `PUT <N` / `PUT >N` / `PUT >$`                   | 将匿名寄存器粘贴到空隙处。                                                                                                                                |
| `PUT <N @name` / `PUT >N @name` / `PUT >$ @name` | 将命名寄存器粘贴到空隙处。                                                                                                                                |
| `PUT N.=M @name` / `PUT N* @name`                | 用命名寄存器替换范围或块。范围/块粘贴必须使用命名寄存器。                                                                                                  |
| `REM`                                            | 删除该节的文件。                                                                                                                                          |
| `MV DEST`                                        | 将编辑后的文件写入目标位置，然后删除源文件。现有目标内容可被覆盖；包含空格的目标请加引号。                                                                 |

寄存器名称包含 ASCII 字母、数字、`_` 或 `-`。匿名寄存器仅在批次内有效，每次调用开始时为空。命名寄存器在会话期间持久存在，并且只有在其写入落地后才发布。操作按节自上而下运行，因此较早节中的 cut 可以供后续 paste 使用。重复 paste 不会消耗其寄存器。

只有带正文的 `PUT ...:` 头会接收正文行。每个正文行都是 `+TEXT`；仅 `+` 会插入一个空行。正文是最终内容，绝不是 unified-diff 的前后对照。以 `-` 或 `+` 开头的字面内容写作 `+-...` 或 `++...`。`CUT`、由寄存器支持的 `PUT`、`REM` 和 `MV` 不接收正文。

### 块锚点

块形式从起始行解析到 tree-sitter 节点的末尾。应锚定结构起始标记，绝不要锚定结束分隔符、最后可见行、空行或内部语句。单行节点会被拒绝，并提示使用相应的显式行操作。当没有块可解析时，`PUT >N*:` 会降级为普通 `PUT >N:` 并给出警告；替换/剪切块形式则会失败而不是猜测。

前置装饰器、属性与文档注释可能是独立语法节点。当解析器将其与声明归为一组时，锚定第一个装饰器。在 Rust 中，项的 first outer attribute（`#[...]`）或外层文档注释（`///`、`/** */`）也会通过该项解析，越过任何后续属性与注释。同一项更靠后的属性或文档注释，或者后面没有项的注释，无论跨多少行，都会像单行节点一样被拒绝。否则请使用显式范围。独立的行注释不会被自动囊括。在 Markdown 中，标题的块包含其正文和更深的子节，直到下一个同级或更高级标题为止。

使用紧凑范围，并将不相邻的改动分开。不要仅为重新格式化或重设代码风格而使用 `edit`；在实质性编辑之后运行项目格式化器。

## 示例

给定：

```text
[greet.py#A1B2]
1:@cache
2:def greet(name):
3:    print("Hello, " + name)
4:
5:greet("world")
```

替换被装饰的函数而不触碰其调用方：

```text
*** Begin Patch
[greet.py#A1B2]
PUT 1*:
+@cache
+def greet(name):
+    print(f"Hi, {name}")
*** End Patch
```

使用命名寄存器将其移动到另一个此前已读取的文件：

```text
*** Begin Patch
[greet.py#A1B2]
CUT 1* @fn
[lib/greet.py#3C4D]
PUT <1 @fn
*** End Patch
```

编辑后重命名：

```text
*** Begin Patch
[greet.py#A1B2]
PUT 5.=5:
+greet("team")
MV lib/welcome.py
*** End Patch
```

## 其他线协议

| 模式          | 参数                                                                                              | 编辑形式                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `replace`     | `path`、`old_string`、`new_string`，可选 `replace_all`                                            | 替换单个文件中的引号文本。                                                                                                |
| `patch`       | `path`、`edits: Array<{ op?: "create" \| "delete" \| "update"; rename?: string; diff?: string }>` | 补丁条目全部以顶层的 `path` 为目标；不同文件请分开调用。                                                                  |
| `apply_patch` | `input`                                                                                           | 合并的 `*** Begin Patch` payload，包含 `*** Add File`、`*** Update File`、`*** Move to` 和 `*** Delete File` 节。 |
| `sloppy`      | `input`                                                                                           | `@@:open path`，然后是 `@@:find` 以及 `@@:rep`、`@@:repn`、`@@:before` 或 `@@:after` 之一。                               |

### sloppy 模式（默认）

`@@:find` 接收字面源文本。`@@:rep` 替换一个无歧义匹配；`@@:repn` 替换所有匹配，对于裸标识符按完整单词匹配。两个正文都是原始文本：缩进以及行首的 `+` 或 `-` 都是源内容的一部分。空替换会删除；一个空白正文行会替换为空行。在两侧包含周围文本以区分重复匹配。锚中的 `…` 行会捕获省略的文本；替换可以使用 `…` 将其重新输出。

```text
@@:open jobs.ts
@@:find
function start() {
  retries = 1;
@@:rep
function start() {
  retries = 3;
@@:find
retrunValue
@@:repn
returnValue
```

`@@:before` 和 `@@:after` 在唯一锚点旁插入行。文件中的所有操作都与其原始内容匹配：保持它们不重叠，或分多次调用。重复 `@@:open` 以编辑另一个文件；当路径的首尾空白有意义时，对该路径使用 JSON 引号。头为小写，且从第 0 列开始。要在锚或动作中包含字面头行，添加一个前导反斜杠（`\@@:open jobs.ts`）；如果该字面量已经以反斜杠开头，则再加一个。其他反斜杠保持不变。

Sloppy 模式还会恢复仅更新的补丁，使用 `*** Update File: path` 和裸 `@@` hunk。每个 hunk 的旧行/上下文行必须恰好匹配一次。恢复不会猜测缺失目标，也不接受文件创建、删除或移动。

`crates/edit/prompts/` 中的模式提示词定义了完整语法。

`apply_patch` 按以下顺序匹配完整的旧行/上下文行：完全匹配、去除尾部空白、去除两端空白，然后规范化 Unicode 标点。它从不使用子串或字符相似度匹配，无论其他模式的模糊设置如何。重复的上下文会绑定到前一个 hunk 处或之后的首个匹配；未匹配的上下文会在任何写入之前拒绝整个 envelope。旧行和新行中的数字前缀仍是字面文本，而不是被恢复的行号注释。

仅跟 `*** Move to:` 的 `*** Update File` 会重命名一个 UTF-8 文件，而不改变其字节或权限。没有移动的空更新仍会被拒绝，缺失的源和被占用的目标也是如此。

Envelope 各节会按顺序看到更早节的结果。move 会在后续 add 之前腾出其源，后续更新可以以被移动的文件为目标。预览与应用会在第一次文件系统写入之前验证同一个虚拟命名空间；后面某个无效节会让所有文件保持不变。

## 输出与副作用

Hashline 在单次工具调用中完成应用；它不使用 `ast_edit` 所用的分阶段 `resolve` / `reject` 预览流程。

成功的 hashline 节会返回新的 `[path#TAG]` 头、可选的块解析与移动行、可用时的紧凑编辑后预览，以及当恢复或规范化产生警告时的 `Warnings:` 块。`EditToolDetails` 可以包含统一 `diff`、`firstChangedLine`、诊断、操作（hashline 模式下为 `update` 或 `delete`）、路径/移动元数据、`oldText` / `newText`、`snapshotsPruned` 以及逐文件结果。多节输入返回一个聚合结果。存储的前/后快照文本在每个文件以及整个多文件结果中上限为 32,768 个字符；后面的条目可能保留其 diff 但省略快照文本。

原生解析/匹配/应用与写入器失败会返回 `isError: true`，附带其诊断文本和 `details.errorKind`（引擎对失败类别的归类）：`unseen_lines`、`stale_tag`、`unknown_tag`、`other_file_tag`（本次会话为另一个文件签发的标签）、`missing_tag`、`header_only`、`out_of_range`、`ambiguous_boundary`、`no_change`、`file_not_found`、`parse`、`no_match`、`invalid_utf8`、`plan_mode`、`unresolved_url`、`io`、`write_failed`，其余情况为 `apply`；多文件调用中某个文件的失败保留其自己的类别，`/session` 会按该类别统计失败的编辑。原生桥接失败可能抛出异常。更新通过 ACP bridge 或 LSP writethrough 运行，因此配置的格式化可能改变持久化文本。新引入的语法解析失败不会回滚编辑：它会产生一个警告，或者在 `edit.autoRepair.enabled` 成功修复它时附加一条修复说明。

流式渲染器会解析进行中 payload 的完整部分，并计算只读 diff。流式预览会跳过暂存的未解析块、过期标签和空 paste，而不是把部分输入呈现为最终失败。执行时会正常重新读取并验证。

对于多节调用，每个节都会在写入开始前被解析和准备，因此语法、锚点和无改动失败会快速失败。然后文件按顺序写入；操作系统写入失败可能留下已落地前缀已应用。命名寄存器的会话状态只针对该已落地前缀推进。

## 限制与验证

- 快照标签是由规范化文件内容派生的四个大写十六进制字符，并记录在会话快照存储中。
- 带有占位标签（`#AUTO`、`#????`、裸 `#`）或无标签的节，以及仅有头没有操作的输入，都会被拒绝且不写入。与未知标签不匹配类似，回复会携带文件当前标签，并在该节有锚点时附带锚定的上下文。
- `read`/`grep` 的暴露范围很重要：当 `edit.enforceSeenLines=true`（默认）时，针对记录可见范围之外行的编辑会被拒绝。在编辑被省略或未显示的范围之前请重新读取它们。当存储中没有对该带标签内容的读取记录时（新进程、快照被逐出），只有位于超过最窄显示列上限的行上的锚点会被拒绝（grep 的 512 字节，或更低的 `tools.outputMaxColumns`），因为只有这些行可能是被截断显示的。
- 范围是包含式的，必须有序，并且在检查目标文件实际边界之前受解析器放大上限 100,000 个展开行的约束。
- 冲突的重叠范围会被拒绝。完全重复的替换范围可以合并为较后的正文并给出警告；每个范围请编写一个最终内容的 hunk。
- 不匹配回复打印的行，在按其返回的标签重新发送时会被视为已见：没有保留快照持有的内容会从这些行开始，而保留读取的已见集合会新增这些行。锚定在其他位置的重新发送会得到已见行拒绝并显示内容。记录时没有已见集合或已见集合为空的内容（如 `write` 所记录）保持不受限制。
- 相同路径的节会合并，以便它们的原始行锚点一起生效。如果交错的相同路径节会使编写的寄存器顺序产生歧义，剪贴板操作会被拒绝。
- 过期标签会尝试基于快照的恢复。只有记录的快照链能证明唯一且安全的结果时才会应用恢复；否则返回带当前上下文的不匹配。如果替换正文与编写行号处的当前行高度匹配，却不与偏移所针对的行匹配（用于识别数字是从当前文件而非带标签读取中读取的启发式判断），或者恢复破坏了原本可解析文件的语法，那么会造成行号偏移的恢复也会被拒绝。
- 单节的字节完全相同编辑会返回无改动诊断而不写入；连续第三次完全相同的空操作是错误。在多节调用中，任何空操作都会在写入前拒绝整个批次。
- `edit.blockAutoGenerated=true`（默认）会拒绝被识别为生成的文件。Plan 模式只允许在可写根目录内更新，并拒绝所有删除/移动。
- 不是常规文件的目标（FIFO、socket、字符或块设备，包括通过符号链接）在所有模式下都会被拒绝：在进程内读取它可能会永久阻塞或永不结束。
- 由文件支持的可变内部 URL 可以被编辑。只读方案和由处理器拥有的写入（`agent://`、`proc://` 等）会被拒绝；这些处理器请使用 `write`。部分/行选择器不是编辑目标。
- 审批使用所有目标与移动目标中最严格的写入层级。

## 常见失败

- 缺失/格式错误的 `[PATH#TAG]`、未知快照标签，或不再存在的路径。
- 锚点在文件之外、在记录的已见行范围之外、在省略区域内，或基于无法安全恢复的过期快照。
- 反向或重叠的范围。
- 带正文的 `PUT` 正文为空、无正文操作下出现正文行、未知命名寄存器，或在无歧义匿名 cut 之前进行匿名 paste。
- 块锚定在不支持/无效的语法树、空行/结束行或单行节点上。
- 混入 unified-diff（`@@`、apply-patch 哨兵、`-old` 行）而非 hashline 操作与最终内容的 `+` 行。
- `REM` / `MV` 冲突、无效或与源相同的移动目标，或文件系统写入失败。
- 多节批次中的无改动节，或连续第三次完全相同的单节空操作。
- 非常规目标：`Cannot edit '<path>': it is a <kind>, not a regular file or directory.`

解析器对常见模型失误（可选 envelope、无害的头噪声、某些裸行和范围写法）具有有限的恢复能力，并在修复输入时给出警告。调用方应只发出上述规范语法；恢复行为不是第二种公共语法。
