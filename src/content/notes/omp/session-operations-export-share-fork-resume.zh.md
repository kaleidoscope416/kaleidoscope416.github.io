---
title: "会话操作：export、dump、share、fresh、clear、fork、resume/continue"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/session-operations-export-share-fork-resume'
published: true
---

本文档描述当前实现中会话 export、共享、对话重置、生命周期、fork 及 resume 操作中操作者可见的行为。

## 实现文件

- [`src/slash-commands/builtin-collaboration.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/slash-commands/builtin-collaboration.ts) — export/dump/share 命令规格
- [`src/slash-commands/builtin-lifecycle.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/slash-commands/builtin-lifecycle.ts) — 生命周期命令规格
- [`src/modes/controllers/command-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/command-controller.ts) — TUI 执行
- [`src/modes/controllers/selector-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/selector-controller.ts) — resume/import 选择器与 cwd 切换
- [`src/session/agent-session.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/agent-session.ts)
- [`src/session/session-manager.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-manager.ts)
- [`src/export/html/index.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/export/html/index.ts)
- [`src/export/share.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/export/share.ts)
- [`src/export/custom-share.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/export/custom-share.ts)
- [`src/cli/flag-tables.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/cli/flag-tables.ts) — 重启参数重写
- [`src/main.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/main.ts)

## 操作矩阵

| 操作                                      | 入口路径                     | 会话变更                 | 会话文件创建/切换                                                                                                                                                              | 输出产物                                                                     |
| ----------------------------------------- | ---------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `/dump [all]`                             | 斜杠命令（TUI/无头）         | 否                       | 否                                                                                                                                                                             | 剪贴板/命令文本，外加尽力生成的临时 JSON sidecar；`all` 则生成临时 zip |
| `/export [--themes] [path]`               | 斜杠命令（TUI/无头）         | 否                       | 否                                                                                                                                                                             | HTML 文件                                                                    |
| `--export <session.jsonl> [outputPath]`   | CLI 启动快速路径             | 不修改运行时会话         | 无活动会话；读取目标文件                                                                                                                                                       | HTML 文件                                                                    |
| `/share`                                  | 斜杠命令（TUI/无头）         | 否                       | 否                                                                                                                                                                             | 加密分享链接（gist 或分享服务器）；仅 TUI 自定义处理程序使用临时 HTML |
| `/new`                                    | 交互式斜杠命令               | 是（开始空对话）         | 切换身份，并在持久化模式下实体化新的 header                                                                                                                                    | 无                                                                           |
| `/fresh`                                  | 斜杠命令（TUI/无头）         | 是（仅面向提供商的内存 id/状态） | 否；保留当前会话文件/header                                                                                                                                                    | 无                                                                           |
| `/clear`                                  | 交互式斜杠命令               | 是（清空实时/模型对话上下文） | 保留身份/文件/历史；惰性会话仍遵循常规持久化门控                                                                                                                               | 追加 `reset_boundary`                                                        |
| `/delete`                                 | 交互式斜杠命令               | 是（开始空对话）         | 尝试删除当前持久化会话及其产物，然后切换到惰性后继会话（内容产生前不生成空文件）                                                                                               | 无                                                                           |
| `/fork`                                   | 交互式斜杠命令               | 是（活动会话身份变更）   | 创建新会话文件并将当前会话切换到该文件（仅持久化模式）                                                                                                                         | 存在产物目录时，将其复制到新会话命名空间                                      |
| `/fork pane`, `/fork window`, `/fork tab` | 交互式斜杠命令               | 否（保留父会话）         | 从已刷新的当前转录启动子 OMP 进程，放入复用器窗格/组（tmux 窗口、Zellij/Herdr/Orca 标签页或 CMUX 工作区）                                                                      | 子进程获得单独的 fork 会话                                                    |
| `--fork <id\|path>`                       | CLI 启动                     | 会话创建后为是           | 从所选源在当前 cwd/会话目录中创建新会话 fork                                                                                                                                    | 默认递归复制源产物                                                            |
| `/resume [id\|@claude\|@codex\|@agy]`     | 交互式斜杠命令               | 是（替换活动内存状态）   | 切换到选中/匹配的会话，或导入选中的外部会话                                                                                                                                   | 无                                                                           |
| `--resume`                                | CLI 启动选择器               | 会话创建后为是           | 打开所选已有会话文件（选择器在当前文件夹范围打开；仅为了“全部为空”时提前退出以及 Tab 即时切换而预加载全局列表）                                                               | 无                                                                           |
| `--resume <id\|path>`                     | CLI 启动                     | 会话创建后为是           | 打开已有会话；缺失的已记录 cwd 可能被重新定位到当前目录（协议模式原地打开，但已移除 worktree 的会话除外）                                                                      | 无                                                                           |
| `/restart`                                | 交互式斜杠命令               | 是（进程重启）           | 保留配置 flag；恢复已实体化的会话（`--restore`），否则全新启动                                                                                                                 | 无                                                                           |
| `--continue`                              | CLI 启动                     | 会话创建后为是           | 打开终端面包屑或最近会话；不存在则创建新会话                                                                                                                                   | 无                                                                           |

## export 与 dump

### `/export [--themes] [outputPath]`（斜杠命令）

流程：

1. collaboration 命令规格（`src/slash-commands/builtin-collaboration.ts`）用 `parseExportArgs` 解析无头参数；TUI 委托给 `CommandController.handleExportCommand`，后者使用同一解析器。
2. `--themes` 选择已配置的深色/浅色 TUI 主题，而非独立 Web 调色板。移除该 flag 后最多接受一个路径（含空格的路径需加引号）；多余 token 会输出 `Usage: /export [--themes] [path]`。
3. `AgentSession.exportToHtml()` 调用 `exportSessionToHtml(sessionManager, state, { outputPath, palette, themeNames })`。
4. TUI 显示路径并在浏览器中打开文件。无头命令执行只打印路径，不打开文件。

在 TUI 中，`/export` 面向 `viewSession`：获得焦点的子代理导出自身的转录及其后代，而非主会话。`/dump` 和 `/share` 仍面向主会话。

行为细节：

- `--copy`、`clipboard` 和 `copy` 参数会被明确拒绝，并警告改用 `/dump`。
- export 内嵌会话 header/entries/leaf，以及来自 agent 状态的当前 `systemPrompt` 和工具描述。导出的 header 中会省略 `previousSessionFiles`。
- 查看器采用 `/stats` 的设计，提供 Auto/Light/Dark 主题；Light 使用柔和灰色表面和高对比度次级文本。侧边栏列出主会话、嵌套子代理和顾问；选择某个会话或 task-card agent 会打开其转录和对话树。会话和消息链接会保留所选转录。
- 存放在会话文件旁的子转录（`<session>/<AgentId>.jsonl`，对嵌套 spawn 递归）会作为 `subSessions` 内嵌，包括顾问转录和 gzip 压缩转录。发现过程只下钻到真实子目录，并把带墓碑标记的代理标记为 `aborted`。`ExportOptions` 中的 `includeSubSessions: false` 会排除子转录及其 trace 轨道。
- 底部的 **Timeline** 抽屉和 **Trace** 视图复用 `/trace` 的 span 组装与查看器：时长/turn/调用轴、空闲压缩、搜索、缩放、嵌套轨道、条目详情和工具聚合。**Jump to transcript** 会打开对应会话和消息。所有转录和 trace 数据保持内嵌，不需要 stats 服务器。开发版和发布版导出都从 `stencil.so` 加载共享库，因此打开 HTML 需要网络访问。
- 工具调用使用 `<omp-tool-view>`（与 collab-web 共享）；trace 使用 `<omp-session-trace>`（与 stats 共享）。`bun gen:export-viewer` 将它们与外壳、样式和默认主题一起打包。源码检出会将生成的查看器内联进每次导出；打包发布版从 `build.stencil.so` 加载带版本的查看器。两者都从内容寻址的 `stencil.so/assets/omp/` URL 加载共享 Markdown 和高亮库，并用 Subresource Integrity 固定。只会上传查看器代码，绝不上传会话数据。
- 打包版导出额外增加约 2 KiB 的固定 HTML 开销；源码版导出还包含生成的查看器。`--themes` 会在会话数据之外额外内嵌选中的 TUI 主题覆盖项。
- export 期间不会追加任何会话条目。
- 默认文件名是当前目录下的 `omp-session-<session-file-stem>.html`。HTML 导出未做敏感信息脱敏，也未加密；它可能包含原始上下文、图像数据和扩展 payload。

注意：

- 源码检出在导出前需要运行 `bun gen:export-viewer`。缺少生成查看器时会报告应运行的命令；打包版查看器资源会在发布 CI 发布后可用。

### `--export <inputSessionFile> [outputPath]`（CLI）

`main.ts` 中的流程：

1. 在启动早期处理（先于交互式/会话启动）。
2. 调用 `exportFromFile(inputPath, outputPath?)`。
3. `SessionManager.open(inputPath, ..., { suppressBreadcrumb: true, throwIfMissing: true })` 加载条目，然后生成并写入 HTML。
4. 进程打印 `Exported to: ...` 并退出。

行为细节：

- 缺失输入文件会报 `File not found: <path>`；空文件/header 格式错误会在不创建或替换输入文件的情况下失败。
- 该路径不会创建 `AgentSession`、更新终端面包屑，也不会变更任何正在运行的会话。
- 独立导出没有实时 agent 状态，因此不会添加当前 system prompt/工具描述。它会内嵌已加载条目和子代理转录。

### `/dump`（剪贴板/无头文本导出）

流程：

1. 命令调用 `session.formatSessionAsText()`。
2. 如果返回空字符串，命令报告 `No messages to dump yet.`。
3. 否则还会尝试 `session.dumpLlmRequestToTmpDir()`，并把得到的路径追加到转录中。TUI 将合并后的文本复制到剪贴板；无头/ACP 命令执行则将其作为命令输出返回。

dump 使用实时 agent 消息数组，而非每个分支或每条历史 JSONL 条目。在 `/clear` 或压缩之后，它反映当前实时上下文；如需查看持久化对话图，请使用 HTML export。

dump 转录内容包含：

- System prompt
- 活动模型/thinking level
- 工具定义 + 参数
- 用户/开发者/助手消息
- Thinking 块与工具调用
- 工具结果和执行块（`excludeFromContext` 的 bash/python 条目除外）
- 自定义/钩子/文件提及/分支摘要/压缩摘要条目

尽力生成的 JSON sidecar 位于操作系统临时目录下，名为 `omp-llm-request-<id>.json`。它包含当前模型、thinking level、service tier、system prompt、wire 工具 schema，以及 LLM 转换后的消息。它在命令结束后仍会保留，并可能包含原始上下文或密钥；请相应保护或删除。sidecar 失败不会抑制转录（TUI 会报告失败；无头执行会静默省略该路径）。

dump 不会追加任何会话持久化条目。

### `/dump all`（按 agent 划分的 dump zip 包）

`/dump all` 调用 `session.dumpSessionArchiveToTmpDir()`，在操作系统临时目录下写出 `omp-dump-<id>.zip`，其中包含：

- `session.md` — 与 `/dump` 复制的主转录相同
- `llm-request.json` — 与 `/dump` sidecar 相同的 payload（尽力生成；转换失败则省略）
- `subagents/<path>.md` — `collectSubSessions` 发现的每个持久化子代理对应一个文件（例如 `subagents/Scout.md`、`subagents/Scout/Helper.md`），以 `# Subagent: <path>` 开头，包含持久化的模型、thinking level、对已终止 agent 的 `Status: aborted`，以及子代理最后一条条目所在分支上的消息，并像主会话一样去混淆

子代理的 system prompt 和工具清单不会被持久化，因此子代理文件会省略它们。没有消息的子代理会被跳过。如果子代理发现失败，归档仍包含主 dump，且报告会说明子代理缺失的原因。TUI 将归档路径复制到剪贴板并列出其成员；无头/ACP 将相同报告作为命令输出返回。与 sidecar 一样，归档会保留，且可能包含原始上下文或密钥。

## 分享

`/share` 发布会话的端到端加密快照并打印查看器链接。实现：[`../packages/coding-agent/src/export/share.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/export/share.ts)。

### TUI 阶段 1：自定义分享处理程序（若存在）

交互式 TUI 的 `loadCustomShare()` 会在活动 agent 目录（默认 `~/.omp/agent`）中检查第一个存在的候选文件：

- `share.ts`
- `share.js`
- `share.mjs`

要求：

- 模块必须默认导出一个函数 `(htmlPath) => Promise<CustomShareResult | string | undefined>`。

如果存在且有效，则保留旧有约定：会话导出到临时 HTML 文件（`${os.tmpdir()}/${Snowflake.next()}.html`），处理程序接收其路径，随后删除临时文件。
处理程序结果解释：

- string => 视为 URL，显示并打开
- object => 显示 `url` 和/或 `message`；打开 `url`
- `undefined`/falsy => 通用的 `Session shared`

关键回退行为：

- 如果自定义处理程序存在但加载失败，命令报错并返回。
- 如果自定义处理程序执行时抛出异常，命令报错并返回。
- 在这两种失败情形下，它**不会**回退到默认流程。
- 仅当不存在自定义 share 脚本时才运行默认流程。
- 无头/ACP 斜杠命令执行不会加载自定义 share 脚本；它始终使用默认加密流程。

自定义处理程序接收的是普通 HTML 导出，而非默认的脱敏/加密快照。它们的发布、加密和隐私策略完全由自身负责。HTML 导出约定也意味着自定义处理程序无法通过此路径分享内存中的会话。

### 默认加密分享

对于无头执行，或在 TUI 中仅当未找到自定义 share 处理程序时，`shareSession()` 会：

1. 构建主会话快照（`header`、`entries`、`leafId`，外加来自 agent 状态的当前 `systemPrompt` 和工具描述），省略 header 中的 `previousSessionFiles`。与 HTML export 不同，此流程不收集子代理转录文件。
2. 如果启用了 `share.redactSecrets`（默认启用），且混淆器已配置或通过正则发现了密钥，则按类型逐字段执行脱敏，重写承载文本的 header、prompt、tool、entry、sub-session 和 message 字段。内联图像字节会保留，留待后续大小处理。不透明的提供商重放字段和未类型化的扩展 payload（`details`、`data`、`outputSchema`、压缩保留数据）会被丢弃而非遍历。
3. JSON 会经 gzip 压缩，并被一把新的 AES-256-GCM 密钥密封（`[12B IV][ciphertext+tag]`）。
4. 上传目标由 `share.store` 决定：
   - **分享服务器**（默认，`store: "blob"`）— 以原始 blob `POST <share.serverUrl>`（默认 `https://my.omp.sh/s`），上限 1 MB。超大快照会被裁剪直到适配：先移除内联图像，再截断长字符串（32,768 → 8,192 → 2,048 → 512 字符上限），最后移除最旧的条目。如果裁剪后的快照仍超出预算，分享会失败，而不会上传超大 blob。
   - **Secret gist**（`store: "gist"`）— 当 `gh` 已安装并认证时，密封 blob 以 base64 编码推送到 `session.ompshare.txt`（预算为 5 MB 密封后；gist raw 获取上限 10 MB），当 `gh` 不可用或 gist 创建失败时回退到分享服务器。
5. 两种情况下链接都是 `<share.serverUrl>/<id>#<base64url key>`。那里提供的查看器页面会获取 blob（十六进制 id 通过 GitHub gist API 获取，其他则从服务器的 blob 存储获取）并在客户端解密；密钥只存在于 URL fragment 中，绝不出现在任何 HTTP 请求里。

UI 会报告分享 URL（外加底层 gist URL，并在适用时附加截断说明）。无头 `/share` 打印相同的行。与 `/export` 不同，`/share` 可用于内存会话（`--no-session`）：快照由实时条目构建，不需要会话文件。

share 中的取消/中止语义：

- 加载器有 `onAbort` 钩子，可恢复编辑器 UI 并报告 `Share cancelled`。
- 上传本身不会被中途中止；取消是 UI 层的，并在上传返回后检查。

## New 与 delete

交互式 `/new` 会开始新的对话身份。TUI 首先中止任何正在进行的压缩；`AgentSession.newSession()` 发出可取消的 `session_before_switch` 事件，中止旧运行，取消拥有的异步任务，关闭提供商状态，并排空待发送写入/顾问记录器。持久化的 `SessionManager.newSession()` 在返回前就写入新 header，甚至发生在第一条助手响应之前。

新会话保留当前模型/设置和已配置的 thinking 选择器，但清空对话/队列、todo/checkpoint/工具状态、继承的缓存身份、顾问开销和提升的记忆上下文。工作区根目录从当前设置播种，项目指令从磁盘刷新。TUI 会离开获得焦点的子代理视图并清空其转录。

`/delete` 使用相同的切换流程，但带 `drop: true`。它要求有会话文件路径，尝试删除旧 JSONL 和产物树而不是保留它们，并且即使删除失败也仍会开始新会话。与 `/new` 不同，该后继会话是惰性的：内容产生前不会写 header，因此未发送消息就退出不会留下零轮会话。before-switch 钩子可以取消任一操作。当 vibe 模式激活时，两者都会被拒绝。

## Fresh

`/fresh`（TUI/无头）重置当前会话**面向提供商的流状态，而不触碰本地转录、会话文件或 header**。当提供商流卡住或受损（陈旧的提示缓存、turn 中故障，或服务器端对话 id 已漂移）时，可用它在保留你能看到的对话的同时恢复。

`AgentSession.freshSession()`：

- 当 agent 正在流式传输时会被拒绝 — 请等待响应结束或先中止它。
- 关闭每个缓存的提供商会话状态条目（服务器端对话 / 提示缓存句柄），并报告清理了多少个。
- 生成新的提供商会话 id 并重新设置内存状态的键，使下一轮从本地对话重建。
- 保持本地转录、会话文件和 OMP session-manager 身份不变；面向提供商的 `AgentSession.sessionId` 会变化。

由于它同时保留可见对话和面向模型的对话，`/fresh` 不同于 `/clear`（原地清空实时/模型对话）、`/new`（开始全新的空会话）和 `/delete`（尝试删除当前会话并开始新会话）。只有 `/fresh` 会在保留既有对话的同时给提供商流状态一个干净起点。

## Clear

交互式 `/clear` 原地清空当前对话上下文。它仅在 TUI 中可用，当响应正在流式传输或前台 bash/Python 执行正在运行时会被拒绝。如果压缩处于活动状态，命令会中止它并等待其停止后再重置。

`AgentSession.resetSessionContext()`：

- 丢弃实时消息、排队的 steer/follow-up turn、待处理工具调用、错误状态、检查点/回退和延迟工具状态，以及会话停止续跑状态。它还会取消此 agent 排队的续跑工作和异步 bash/task 任务。
- 轮换提供商侧会话状态，重新预热顾问，并重置记忆提升，使下一轮从基础 system prompt 和当前项目指令重建。
- 保留会话 id、title、cwd、模型、设置、活动 plan 路径和转录文件。
- 通过常规持久化管线追加 `reset_boundary`。对于已实体化的会话，它是持久的；内存会话或仍为惰性的会话会在内存中保留该标记。折叠后的实时转录和重建后的模型上下文从最新边界之后开始，而持久化 JSONL 和完整转录导出仍保留重置前的历史。
- 在重置和 system prompt 刷新成功后，等待向钩子/扩展发出 `session_clear` 通知，使其可失效依赖上下文的缓存。空的成功清除也会通知；忙碌/被拒绝的重置不会。这不会发出 `session_switch`，也不允许处理程序取消 clear。

TUI 在成功清除后清空其渲染的转录。这与 `/fresh`（轮换提供商流状态而不清空对话）、`/new`（创建新的会话身份和转录文件）以及 `/delete`（尝试删除旧的持久化会话后再开始新会话）不同。

## BTW 历史

`/btw` 历史与会话产物一同存储，并保持在主对话之外。有关键盘控制、后续消息、持久化和迁移安全，请参阅 [BTW 命令参考](/notes/omp/slash-command-internals/#11-built-in-command-note-btw)。

## Fork

裸 `/fork` 从当前会话创建新会话并切换活动会话身份。`/fork pane` 在新窗格中打开单独的 OMP 进程；`/fork window` 和 `/fork tab` 在新复用器组（tmux 窗口、Zellij/Herdr/Orca 标签页或 CMUX 工作区）中打开。子进程从当前持久化转录启动，而父会话保持活动并继续运行。

输入 `/fork ` 会以暗色内联文本显示 `[pane|window|tab]`，按 Enter 仍执行裸的原地 fork。输入前缀（`/fork w`）会打开建议，选中参数剩余部分以暗色内联文本显示；按 Tab 接受它。

放置类命令会从终端自动检测 tmux、Zellij、Herdr、CMUX 或 Orca；`/fork auto` 不是子命令（有效参数为 `pane`、`window` 和 `tab`）。`window` 映射到 tmux 窗口、Zellij/Herdr/Orca 标签页或 CMUX 工作区。普通终端、`screen` 和 `wmux` 无法承载此 fork 放置，会收到明确错误；请改用裸 `/fork`。在没有复用器运行的 Tern 窗格内，Tern 会打开 fork：`/fork pane`（在该处与裸 `/fork` 相同）在此窗格旁的新窗格中打开，`/fork window` 和 `/fork tab` 在此标签页之后的紧邻新标签页中打开，并受该标签页资源限制的约束。如果 Tern 的会话守护进程早于 fork 标签页功能，它会改为打开窗格，且 omp 会说明这一点。在裸 `/fork` 会回退为原地 fork 的场景中，放置命令会报告 Tern 未打开 fork 的原因。

### 前置条件与即时保护

- 当 agent 正在流式传输时，裸 `/fork` 会被拒绝并发出警告。
- 流式传输期间的放置 fork 会在启动前询问。子进程可省略部分响应，且确认不会停止父响应。
- 当 vibe 模式激活时，fork 会被拒绝。
- 放置 fork 要求会话转录已经持久化；待处理写入会在子进程启动前刷新。父会话绝不切换会话。
- CLI `--api-key` 覆盖无法通过复用器命令安全传递；放置 fork 会拒绝它，而不是暴露密钥。
- 仅原裸 `/fork` 流程会清除 UI 状态/加载指示器。

### 终端放置流程

对于放置命令，控制器会根据当前 CLI 入口点和重启安全的启动 flag 重建子 CLI 命令（一次性选择器如 `--goal` 和位置提示会被丢弃）。它用活动会话值替换陈旧的启动模型、thinking、profile、prompt-cache-key 和工作目录 flag；子进程被固定到父进程的 prompt-cache key，以便读取父进程填充的缓存。子进程还会接收生效的 agent/config 目录、解析后的配置覆盖层（在 `/move` 后仍保留原始路径），以及父进程的 session-dir 和 XDG 基础目录；父进程未设置的作用域变量会被取消设置而不是导出为空。它用 `--fork` 和当前转录的绝对路径启动。通用终端启动器处理特定于提供商的执行，并在 TUI 中报告能力或启动失败。CMUX 和 Orca 启动需要明确确认目的终端的已配置交互式 shell 接受 POSIX 语法；这绝不从本地 OS 或 `SHELL` 推断。拒绝确认会在会话刷新或终端启动之前停止。`window` 和 `tab` 都映射到复用器组放置。Orca CLI 按 Orca 文档记载的顺序解析（`ORCA_CLI_COMMAND`，然后 Orca 开发检出中的 `orca-dev`，然后在 Orca 终端外的 Linux 上使用 `orca-ide`，最后是 `orca`）。

Orca 的 CLI `--command` 接受 shell 文本，而非 argv，且没有 `--cwd`；确认后，OMP 使用共享 POSIX shell 引号规则提供 `cd <quoted-cwd> && <quoted-command>`。当 Orca 无法显示新标签页而改为在后台终端启动子进程时，`/fork` 会将其作为警告报告，而不是可见标签页。

### 会话级流程

原裸 `/fork` 使用 `AgentSession.fork()`：

1. 发出带 `reason: "fork"` 的 `session_before_switch`（可取消）。
2. 刷新待处理的 bash/会话写入，并排空/分离顾问记录器。
3. 调用 `SessionManager.fork()`，保留对话及其用量归属。
4. 将产物目录从旧会话命名空间复制到新命名空间（尽力而为；非 ENOENT 的复制失败会记录日志，不致命）。
5. 更新 `agent.sessionId`，并继承前一提供商的 prompt-cache key，除非已显式固定 prompt-cache key。
6. 发出带 `reason: "fork"` 的 `session_switch`。

`SessionManager.fork()` 行为：

- 要求持久化模式并已分配会话文件路径；源会话不必已在磁盘上实体化。
- 创建新会话 id 和新 JSONL 文件路径。
- 用以下值重写 header：
   - 新 `id`
   - 新时间戳
   - `cwd` 不变
   - `parentSession` 设为前一会话 id
   - `providerPromptCacheKey` 设为前一 header 的继承键，若未固定则设为前一会话 id
- 在新文件中保持所有非 header 条目不变。

### 非持久化行为

- 内存会话管理器从 `fork()` 返回 `undefined`。
- `AgentSession.fork()` 返回 `false`。
- UI 报告 `Fork failed (session not persisted or cancelled)`。

### 在某个条目处 fork（`AgentSession.fork(entryId)`，RPC `fork`）

`AgentSession.fork(entryId)` 从转录中的某个点而非整个会话 fork。RPC `fork` 命令在提供 `entryId` 时调用它，否则调用普通 `fork()`。

- 与整会话 fork 一样，当 vibe 模式激活时会被拒绝。
- `entryId` 必须是 `message` 条目（用户、助手或任何其他消息角色）；其他任何值都会抛出 `Invalid entry ID for forking`。
- 当 `AgentSession.isBusyForSnapshot` 为 true（响应正在流式传输，或用户 bash/eval、压缩、交接或重试工作正在运行）时抛出 `SessionBusyError`。检查在 `session_before_branch` 之前运行一次，在其后再次运行，并在待处理 bash 输出和会话写入刷新后再次运行。最后一次检查发生在旧会话的任何内容被丢弃（待处理的下轮消息、异步任务、auto-learn 捕获）之前，因此被拒绝的 fork 会让会话保持原样。在剩余排空等待期间被接纳的提示词会被切点处的提示词代际递增丢弃，与 `branch()` 一样。`/btw` 分支使用相同的谓词。
- 当 `entryId` 位于助手工具调用批次内部时，fork 会把该批次已记录的结果保留在活动分支上，绝不保留兄弟答案或超出当前叶子的结果。对于活动分支之外的条目，fork 会跟随最新记录的结果。显式选择某个特定结果则会保留该结果。
- 该转换使用 `AgentSession.branch()` 所用的同一转换，但切在解析出的条目处而非其之前：带 `"fork"` 原因的 `session_before_branch`（可取消；`entryId` 是最后一个保留的条目，而不像 `branch()` 那样是被丢弃的条目）、`SessionManager.createBranchedSession(leafId, { trigger: "fork", copyArtifacts: true })`（当 rewind 选择器切在回复处时使用 `trigger: "rewind"`）、重建 agent 消息，然后是以 `"fork"` 为原因的 `session_branch`。
- 新文件保留从根到条目（包括解析出的条目）的路径，携带所保留条目的标签，保留 title，并将 `parentSession` 设为前一会话文件。整个产物目录会在后台复制（包括仅被丢弃条目引用的产物），新会话的产物管理器会等待复制完成后再分配 id 或解析 spill，因此保留的 `local://N.log` 引用仍可解析，新的 spill 会获得新 id。与整会话 fork 一样，除非已固定显式键，否则提供商 prompt-cache key 继承自前一 header（或前一会话 id）；`branch()` 也是如此。Task 同级缓存候选不会延续。
- 与非持久化模式兼容（内存替换），这与整会话 fork 不同。
- `AgentSession.fork(undefined, { requireIdle: true })` 对整会话 fork 应用相同的空闲规则（在 `session_before_switch` 之前以及刷新后再检查一次）。RPC `fork` 对两种变体都传入它，因此两者都会以 `code: "session_busy"` 拒绝。交互式 `/fork` 不传入它，因此仍可将正在运行的 bash 命令带入新会话。

### CLI `--fork <id|path>`

启动时的 `--fork` 在正常会话创建之前解析：

1. `--fork` 与 `--no-session` 一起会被拒绝。
2. 类似路径的值（`/`、`\` 或 `.jsonl`）直接从给定路径 fork。
3. 其他值通过 `resolveResumableSession(...)` 解析：先本地会话，当 `sessionDir` 未被强制指定时再进行全局搜索。匹配接受小写的会话 id 前缀、完整 JSONL 文件名前缀，以及去掉时间戳后的文件名 id 后缀。
4. fork 文件会在当前 cwd/session-dir 作用域中创建，并成为启动时的活动会话管理器。默认递归复制源产物。缺失源文件会失败，而不是产生空 fork。
   复制后的活动分支上未解析的工具调用会与一个结果未知的响应配成对，而不是被标记为从未执行。对于长度停止，只有当不存在执行开始标记时才保留“从未执行”保护。如果源会话在其最后一条消息之后记录了进程退出，此处不会修复：子进程会警告待处理调用，并通过正常的进程退出恢复将其配对。父转录保持不变。
5. 完整上下文 fork 会自动从源 header 的继承键播种 `providerPromptCacheKey`，回退到源会话 id。对于显式 `--model`、`--thinking`、`--system-prompt`、`--system-prompt-template`、`--append-system-prompt`、`--tools` 或 `--no-tools` 覆盖，或适用的作用域模型覆盖，启动时会放弃这种自动继承。

使用 `--prompt-cache-key <key>` 可显式固定提供商 prompt-cache 身份，独立于 OMP 会话 id 和 `--provider-session-id`。`--provider-session-id` 继续控制提供商会话/路由 header 和粘性凭据选择；`--prompt-cache-key` 在受支持时控制 OpenAI Responses 的 `prompt_cache_key` payload。

## Resume 与 continue

## 交互式 `/resume [value]`

不带参数时：

1. 打开通过 `SessionManager.listForPicker(currentCwd, currentSessionDir)` 填充的会话选择器。置顶会话优先；无标题、无提示的零轮桩会隐藏，除非已置顶。选择器始终在当前文件夹范围打开；空状态会邀请用户按 Tab 进入所有项目，而不是自动切换。
2. 按 Tab 切换到所有项目范围，惰性加载并缓存 `SessionManager.listAllForPicker()`。
3. 选择后，`SelectorController.handleResumeSession(sessionPath, { followContinuation: true })` 首先跟随 `findSessionContinuation` 到拥有最新 turn 的副本（参见 CLI `--resume <value>`），然后调用 `session.switchSession(<that path>)`。如果切换被拒绝，它返回 `false`，选择器停止而不应用新会话 UI 状态。
4. 成功切换后，UI 清空/重建聊天和 todo，然后报告 `Resumed session`（或当恢复的会话属于另一个项目时报告 `Resumed session in <dir>`，此时进程 cwd 和派生自 cwd 的缓存会通过 `applyCwdChange` 重新指向）。

带参数时：

- `/resume <id>` 解析 id/文件名前缀，先本地再全局回退，并打开 `resolveResumeTarget` 选取的副本，与 CLI 的 `--resume <id>` 打开的是同一个（参见 CLI `--resume <value>`）；未知值会报告 `Session "<value>" not found`。
- `/resume @claude`、`/resume @codex` 和 `/resume @agy` 打开外部会话选择器。选择某个会话会将其转换并持久化到一个全新的 OMP 会话身份下，然后切换到该新会话。

## CLI `--resume`

### `--resume`（无值）

- `main.ts` 为当前 cwd/sessionDir 使用 `SessionManager.listForPicker()`，并在当前文件夹范围打开选择器。当该列表为空时，它会预加载 `SessionManager.listAllForPicker()`，以便用户按 Tab 切换时立即生效；它不会自动切换范围。仅当全局选择器列表也为空时才打印 `No sessions found`。
- 在会话创建前使用 `SessionManager.open(selectedPath)` 打开所选路径；随后进程/项目作用域切换到恢复会话的 cwd（`switchToResumedProject`），重新加载 cwd 作用域的设置和插件缓存，并重新解析作用域模型。

### `--resume <value>`

`createSessionManager()` 解析顺序：

1. 如果值看起来像路径（`/`、`\` 或 `.jsonl`），直接打开。不存在的路径会失败并报 `Session "<path>" not found.`，而不是在那里创建会话。
2. 否则 `resolveResumableSession(...)` 搜索：
   - 当前作用域（`SessionManager.list(cwd, sessionDir)`）
   - 仅当未提供显式 `sessionDir` 时才搜索全局会话（`SessionManager.listAll()`）
3. 匹配接受大小写不敏感的会话 id 前缀、完整 JSONL 文件名前缀，以及 `<timestamp>_<sessionId>.jsonl` 中时间戳后面的 id 后缀。
4. 当无匹配时，解析器（`resolveResumeTarget`）会在相同作用域中查找文件名匹配但不再能读取为会话的 `<timestamp>_<sessionId>.jsonl` 文件（列表会跳过它），并采用延续它的副本（见下文）。否则解析失败并报 `Session "<value>" not found.`

两种形式随后都会跟随会话的延续（对 key 通过 `resolveResumeTarget` 调用 `findSessionContinuation`）：当其对话在相同目录的另一个文件中继续时（一个兄弟文件的 header 在 `continuationOf` 中命名了它），会打开拥有最新 turn 的副本，除非被命名的文件拥有该副本所缺的自身 turn，并且通知会列出两个文件。一个文件不再保存其生成的 `<timestamp>_<sessionId>.jsonl` 名称所记录的会话时，说明它已被该会话下的另一文件替换（冲突恢复会保持它原样）；此时若存在延续被命名会话的副本，resume 会打开该副本。这适用于文件已无法解析的路径，也适用于仅匹配文件名（文件保存的是另一个会话）或在第 4 步找到未列出文件的 key。持有另一个会话的路径会打开那个会话；没有生成名称的文件不记录会话 id，且绝不会被视为被替换。

id/文件名前缀匹配行为（本地或全局）：

- 如果匹配会话记录的目录已不存在，CLI 会询问 `Session's directory no longer exists (...). Move (re-root) it into the current directory? [Y/n]`。
   - 选择是（默认）时，`SessionManager.open()` 会以 `initialCwd` 锚定在缺失的源 cwd，然后 `manager.moveTo(cwd, sessionDir)` 在不复制会话的情况下重新定位现有会话。
   - 选择否时，启动会被取消。在非 TTY 模式下，启动失败并报错，指示用户以交互方式运行。
   - 在 `--mode rpc`、`--mode rpc-ui` 和 `--mode acp` 下不会提问，因为协议拥有标准输入和标准输出：会话在原存储位置打开，以启动目录作为工作目录，与路径值的 resume 一样。
   - 记录在启动检出仓库已移除 worktree 中的会话会在所有模式下无提问地移动到启动目录。
- 如果记录的目录仍然存在，则直接打开匹配的会话。启动随后会将进程/项目作用域切换到恢复会话的 cwd，并重新加载 cwd 作用域的设置和插件缓存。它不会被隐式 fork。

路径值的 resume 直接打开，而不使用缺失目录移动提示。如果其记录的 cwd 缺失或被权限阻止，启动会保留启动 cwd 而不迁移转录；cwd 切换/重新解析作用域失败还会打印回退警告。
相同的可进入性策略适用于选择器选择。缺失的直接路径会失败并报 `Session "<path>" not found.`；现有空文件或格式错误的非空 header 会安全失败而不修改文件，除非该文件在会话于兄弟文件中继续时被替换（见上文）。

## CLI `--restore`

`--restore [value]` 选取并打开其会话的方式与 `--resume [value]` 完全相同，然后，在交互式 TUI 启动后，继续处理会话的上一进程结束时留下的未完成工作（`task/restore.ts`、`restoreSession`）。Tern 的会话守护进程在崩溃后使用它重启 omp 窗格：omp 会在其会话文件旁报告 `omp_restore=1`（OSC 1337 用户变量），表示它理解该 flag。`/restart` 也会带它重启。

被进程拆卸切断的 turn 算作留在 turn 中，即使拆卸是干净的：进程退出 dispose（`postmortem.Reason.EXIT`，也由 `/restart` 使用）用 `INTERRUPTED_TURN_ERROR` 中止会话自身的 turn，并把其 `session_exit` 记录为进程退出。任务执行器把对前台 `task` 调用的这种中止视为与任务管理器关闭后台任务相同：它同样中止子代理的运行，并用进程退出将其 dispose，与生命周期拆卸对复活的 agent 的 turn 所做的一样。

1. **子代理优先。** 会话下每个持久化子代理转录（`<session>/<AgentId>.jsonl`，包括嵌套的）如果其进程将其留在 turn 中、未被终止（无墓碑标记）且冷复活能重建它（具有 `session_init` 契约，且并非隔离），则作为其父级的后台任务再运行一次受监控的 turn，使用该子代理的 id。生命周期复活器从转录重建它，turn 按下文继续，父级以任务的普通 `async-result` 接收结果，因此等待该任务的父级会再次找到它。
2. **然后是会话自身的 turn**（`AgentSession.restoreInterruptedTurn`）。没有 `session_exit` 记录而被切断的 turn（崩溃、SIGKILL 或断电都不记录）会先以退出恢复关闭有退出记录的 turn 的方式关闭：未完成的工具调用获得“结果未知”的响应，并且一个 interrupted-turn 中止会结束它。随后该 turn 像 `/retry` 那样重试：每个调用都被切断的批次会再次运行；否则模型从转录停止处开始回答。持有 `task` 调用的批次若其子代理在第 1 步已继续（通过其 `session_init` 中的 `parentToolCallId` 匹配），则绝不会再次运行，否则会重复生成它们：隐藏的 `restored-subagents` 通知会列出它们，模型从被切断的结果开始回答。恢复的子代理对其自己的子级也适用相同规则。

当最后一个 turn 已完成、失败或用户中断了它，或者其后记录了正常退出（用户在其被中断时退出）时，不会继续任何内容。`--restore` 仅限交互式，不接受 prompt，且不能与 `--continue`、`--fork`、导入、`--goal` 或 `--no-session` 组合。`/restart` 会像其他一次性选择器那样丢弃启动时的 `--restore`，并为当前会话添加自己的 `--restore`。

## CLI `--continue`

`SessionManager.continueRecent(cwd, sessionDir)`：

1. 解析当前 cwd 的会话目录。
2. 读取终端作用域的面包屑。一个新鲜的、其惰性 JSONL 仍缺失的面包屑会开始新会话，而不是重新打开更早的对话。显式 `newSession()` 边界已经有持久 header。
3. 如果它指向嵌套的产物/子代理会话，解析会向上走到顶层交互式父会话（最多八层）。
4. 如果存在显式提供的会话目录，且匹配 cwd 的面包屑位于其中，则使用它。否则发现过程选择具有可恢复内容的最新会话，跳过无标题、无提示的零轮桩。
5. 对于不同且缺失的已记录 cwd，自动重新定位还要求当前目录的设备/inode 与面包屑记录的目录身份匹配，且没有真正的当前项目会话优先。已删除/未挂载的路径、无身份的旧版面包屑或跨文件系统移动都不足以作为迁移历史的证据。
6. 当选中的会话对话在相同目录的另一个文件中继续时（其 header 在 `continuationOf` 中命名了所选会话），改为选择该副本并报告给 `onSessionContinuation` 选项（CLI 会打印通知）；第 5 步重新定位的是该副本，而非面包屑命名的文件。如果面包屑命名的会话拥有其延续副本缺少的 turn，则保留该会话，与 `--resume` 一样；按写入时间选择时，会取任一方向上拥有最新 turn 的链接副本。
7. 打开选中的会话，或在没有候选时创建新会话。

为保持兼容性，当 UUID 是唯一的位置消息时，`--continue <full-UUID>` 会被规范化为 `--resume <UUID>`。当没有提供显式会话 flag/会话目录时，`autoResume` 设置会调用相同的 `continueRecent` 行为，并在找到先前转录时恢复会话模型/thinking 状态。

如果隐式交互式自动恢复耗尽了已保存的模型且模型回退策略禁止替换，启动会关闭跳过的会话、发出警告，并在不携带其历史或提供商缓存身份的情况下开始新会话。它不会重试更旧的转录，也不会放宽恢复策略。当设置了 `--max-time` 时，新会话保留启动时的原始绝对截止时间；恢复失败所花的时间不会加回预算。显式 `--continue`/`--resume`、运行时 `/resume` 以及无头/SDK 宿主在同一策略下仍会安全失败；显式模型覆盖仍是使用另一模型恢复转录的有意方式。

这是仅启动时行为；不存在交互式 `/continue` 斜杠命令。

## Restart

交互式 `/restart` 以进程退出（`postmortem.Reason.EXIT`）方式拆卸：会话的 turn 以及每个正在运行的子代理（前台或后台）都会被切断，而非停止。随后它刷新 postmortem 清理和 stdout，并重启 CLI。`restartArgv()` 保留启动配置 flag，但会剥离原始 prompt/`@file` 位置参数和一次性会话选择器（`--session`、`--resume`、`--restore`、`--continue`、`--fork` 和外部导入）。重启会在命令后紧接着放入 `--restore <session-file>`，仅当会话确实存在于磁盘上，因此新进程会像崩溃后那样继续处理拆卸切断的内容（参见 [CLI `--restore`](#cli---restore)）；内存会话或从未实体化的会话会全新启动。

POSIX 在可用时使用进程映像替换。在 Windows 上，启动器保持终端连接，并在旧交互式进程退出后启动每个替换进程。它返回最终进程的退出状态。失败的 POSIX exec 会回退为使用继承的终端流进行 spawn。

## 会话切换如何实际变更运行时状态

`AgentSession.switchSession(sessionPath)` 执行 resume 类操作使用的运行时切换：

1. 发出带 `reason: "resume"` 和 `targetSessionFile` 的 `session_before_switch`（可取消）。
2. 断开 agent 事件订阅，中止进行中的工作，并运行可选的 pre-switch 协调器。
3. 刷新待处理的 bash/会话写入并捕获回滚状态：会话管理器状态；agent 消息和所有队列；模型/thinking/service tier；工具和 prompt；提供商/缓存 id；记忆提升；以及检查点回退状态。
4. 清空 agent 和下一轮队列。对于不同文件，排空/分离顾问记录器。
5. `sessionManager.setSessionFile(sessionPath)`，更新提供商缓存/会话 id 和记忆键，构建显示上下文，解析记录的模型，并重建检查点状态。当不同文件无法恢复任何记录的模型时，切换在此处失败并报 `Could not restore model <provider/id>`（见下文）。
6. 发出带 `reason: "resume"` 的 `session_switch`。
7. 替换 agent 消息，重置顾问状态并同步 todo。对于不同文件，或对于重放消息发生变化的同文件重新加载，关闭缓存的提供商会话。
8. 应用解析出的（或显式请求的）模型。如果加载的分支以中断的 turn 结束，追加其合成中止消息并重建上下文。
9. 恢复已配置/生效的 thinking 和按家族划分的 service tier，当目标分支没有对应条目时回退到当前设置。
10. 对于不同转录，重置记忆上下文；对于任何对话重写，清空会话作用域的工具状态。
11. 重新连接 agent 事件，运行可选的 session-switch 协调器（交互模式用它重新进入已持久化的模式，如 plan），并尽力刷新工作区根目录的 system-prompt 块。协调器/prompt 刷新错误会记录日志，而不会回滚已提交的切换。
12. 恢复目标顾问成本状态，完成 bash 转换，在会话 id 变更时通知 session-change 回调，并返回 `true`。
    `switchSession()` 在 before-switch 钩子取消或 cwd 策略拒绝转换时返回 `false`。没有 cwd 变更回调时，跨项目切换会被拒绝，而不是静默采用目标 cwd；回调拒绝也会被视为取消。交互式选择器检查此结果，并保持现有会话/UI 不变。

如果受保护转换中某个抛出异常的步骤失败，`switchSession()` 会恢复捕获的会话、agent 队列/消息、工具/prompt、模型/thinking/service-tier、提供商/缓存、记忆和检查点状态；它重新连接先前的 agent 订阅，并重新运行模式协调，然后重新抛出异常。

普通 resume 切换打开现有转录。由于它委托给 `setSessionFile()`，缺失/空的显式目标反而可能在该路径实体化一个新会话；格式错误的非空 header 会被拒绝。

模型恢复像启动 resume 一样安全失败：切换绝不会静默地把转录迁移到它未记录的模型。只有以 `hasUI` 和 `allowSessionModelFallback` 创建的会话（TUI）、且开启 `retry.modelFallback` 时，才会保留当前模型并警告 `Could not restore model <provider/id>. Using <provider/id>`。显式 `model` 选项（RPC `open_session`/`switch_session` 带 `provider`/`modelId`）会替换记录的模型，同文件重新加载则保留当前模型。

## 事件发出与取消点

### Switch/fork 生命周期钩子

对于 `newSession`、`fork` 和 `switchSession`：

- Before 事件：`session_before_switch`
   - reasons：`new`、`fork`、`resume`
   - 可通过返回 `{ cancel: true }` 取消
- After 事件：`session_switch`
   - 相同的 reason 集合
   - 包含 `previousSessionFile`

`ExtensionRunner.emit()` 在首个取消性的 before 事件结果处提前返回。当 before-switch 钩子取消时，`switchSession()` 返回 `false`，且不会发出 after-switch 事件。

### 自定义工具 `onSession` 行为

SDK 将扩展会话事件桥接到自定义工具 `onSession` 回调：

- `session_switch` -> `onSession({ reason: "switch", previousSessionFile })`
- `session_branch` -> `reason: "branch"`
- `session_start` -> `reason: "start"`
- `session_tree` -> `reason: "tree"`
- `session_shutdown` -> `reason: "shutdown"`

这些回调是观察性的；它们不会取消 switch/fork。

### 与本文档相关的其他取消面

- `/fork` 在流式传输期间被阻止（用户必须先等待/中止当前响应）。
- `/resume` 选择器可由用户关闭选择器而取消。
- 跨项目 `--resume <id>` 可通过拒绝缺失目录移动/重新定位提示而取消。
- `/share` 有 UI 中止路径（`Share cancelled`）；上传本身不会被中途终止。

## 非持久化（内存）会话行为

当会话管理器用 `SessionManager.inMemory()` 创建时（`--no-session`）：

- 会话文件路径缺失。
- `/export` 失败并报 `Cannot export in-memory session to HTML`（传播到命令错误 UI）。`/share` 仍可用：快照由实时条目构建。
- `/fork` 失败，因为 `SessionManager.fork()` 需要持久化。
- `/dump` 仍可用，因为它序列化内存 agent 状态。
- 原生 CLI `--resume`、`--continue` 和 `--fork` 会因 `--no-session` 被拒绝；初步启动解析可能分配一个内存管理器，但验证会在正常执行前拒绝这些组合。

## 已知实现注意事项（截至当前代码）

- `/share` 自定义 share 失败不会降级到默认加密分享流程；它们会以错误终止 TUI 命令。
- `/delete` 将删除视为尽力而为：它尝试删除当前会话 JSONL 和产物目录，记录任何删除失败，并且仍会创建并切换到新会话。删除失败或不完整可能让旧会话或其产物留在磁盘上，因此 `/delete` 不是有保证的擦除边界。
