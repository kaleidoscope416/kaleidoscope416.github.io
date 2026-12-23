---
title: "会话切换与最近会话列表"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/session-switching-and-recent-listing'
published: true
---

本文档描述 coding-agent 如何发现最近会话、解析 `--resume` 目标、展示会话选择器，以及切换活动运行时会话。

本文重点介绍当前实现行为，包括回退路径和注意事项。

## 实现文件

- [`../src/session/session-manager.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-manager.ts)
- [`../src/session/session-listing.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-listing.ts)
- [`../src/session/session-paths.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-paths.ts)
- [`../src/session/agent-session.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/agent-session.ts)
- [`packages/coding-agent/src/cli/session-picker.tsx`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/cli/session-picker.tsx)
- [`packages/coding-agent/src/ui/overlays/pickers/session-selector.tsx`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/ui/overlays/pickers/session-selector.tsx)
- [`../src/modes/controllers/selector-controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/controllers/selector-controller.ts)
- [`../src/main.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/main.ts)
- [`../src/sdk.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/sdk.ts)
- [`../src/modes/interactive-mode.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/interactive-mode.ts)
- [`../src/modes/utils/ui-helpers.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/modes/utils/ui-helpers.ts)

## 最近会话发现

### 目录范围

`SessionManager` 默认将文件会话存储在规范 cwd 对应的存储桶中：

- `~/.omp/agent/sessions/<encoded-cwd>/*.jsonl`

`<encoded-cwd>` 是路径编码后的规范 cwd（主目录下为 `-<relative>`，临时根目录下为 `-tmp-<relative>`，其他情况为 `--<encoded-absolute>--`；参见 [session.md](/notes/omp/session/#on-disk-layout)）。已回退的 17.2.5-17.2.8 哈希方案所产生的存储桶会尽力迁移。除非提供显式 `sessionDir`，否则 `SessionManager.list(cwd, sessionDir?)` 只读取解析后的存储桶。

### 两条具有不同负载的列表路径

存在两条不同的列表流水线：

1. `getRecentSessions(sessionDir, limit = 4)`（欢迎页/摘要视图）
   - 列出文件并按 `mtime` 降序排序。
   - 使用 `history.db` 会话标题索引来避免读取已索引的文件。
   - 对于没有已索引标题的文件，使用与完整列表相同的 prefix/tail 扫描和 assistant 检测回退机制，跳过无标题的空存根，并将发现的标题回填到索引中。
   - 能识别当前的固定宽度标题槽位文件和旧式头部优先文件。
   - 返回轻量级 `RecentSessionInfo`（`path`、`name`、`timeAgo`）。

2. `SessionManager.list(...)` / `SessionManager.listAll()`（恢复选择器和 ID 匹配）
   - 通常读取每个文件的 4 KiB 前缀，加上最多 32 KiB 的有界尾部。如果两个窗口都找不到 assistant 轮次，存储层提供的回退机制可能会扫描正文行直到找到一个，从而避免将空会话误判。
   - 构建 `SessionInfo`（`path`、`id`、`cwd`、标题/父级元数据、日期、大小、消息预览/计数以及生命周期状态）。
   - 使用前缀解析加上标记计数来生成列表文本，并使用尾部解析来获取最终消息的生命周期状态；前缀之后的消息可能不会出现在 `allMessagesText` 中。
   - 状态为 `complete`、`interrupted`、`aborted`、`error`、`pending` 或 `unknown`。
   - 底层扫描按 `modified` 降序排序；管理器 API 将固定会话排在最前。以 stat 为键的扫描结果会被缓存；大型列表使用有界并行 worker。

选择器调用方使用 `listForPicker(...)` / `listAllForPicker()`，它们还会丢弃无标题的空存根，除非该存根已被固定。标题或可发现的首条提示会保留零轮次会话；尾部生命周期状态可防止已产生回答的会话被误认为空存根。显式 ID 解析保留未过滤的扫描。

正常的按目录扫描会修复 EPERM 原子重写回退所创建的最新孤立 `.bak` 文件（当其主 JSONL 不存在时）。`listSessionsReadOnly` 是不产生变更的变体。

### 元数据回退行为

对于最近摘要（`RecentSessionInfo`）：

- 显示名称优先级（`sessionDisplayName`）：`title` -> 第一条用户消息 -> `Untitled · <time>` 标签（有意从不使用原始 `id`）
- 欢迎屏幕将渲染后的名称截断到可用列宽（没有固定长度）
- 标题/消息派生的名称只保留第一行并去除控制字符（`sanitizeSessionName`）

对于 `SessionInfo` 列表条目：

- `title` 在存在时是固定标题槽位值，否则是 `header.title`，否则是前缀中见到的最后一个压缩 `shortSummary`
- `firstMessage` 是从前缀中可发现的第一条用户消息文本，或 `"(no messages)"`
- 选择器还会显示修改时间、文件大小、实时会话上的 `current` 标记、生命周期状态（`unknown` 除外）、fork 标记，以及在所有项目范围下的 cwd

## `--continue` 解析与终端面包屑偏好

`SessionManager.continueRecent(cwd, sessionDir?, storage?, { onSessionContinuation? })` 按以下顺序解析目标：

1. 读取终端范围的面包屑（`~/.omp/agent/terminal-sessions/<terminal-id>`）
2. 验证面包屑。已物化的目标可用；缺失的目标仅当其可选的第三行是 `fresh` 时可用，这表示一个延迟未物化的 `/new` 边界。
3. 缺失的 fresh 目标会启动新会话，而不是回退并复活之前的对话记录。
4. 将过时的修复前 subagent 面包屑解析到其交互式父会话。
5. 如果面包屑的 cwd 不同、已不存在，且没有真正的当前 cwd 会话优先，则仅当其记录的 device/inode 与当前目录匹配时重新挂根（`open` + `moveTo`）。已删除、已卸载或跨文件系统移动的项目不能作为重命名的确凿证据。
6. 否则使用 cwd 与当前 cwd 匹配（且在提供显式 `sessionDir` 时位于其内）的面包屑；对于 cwd 不匹配的情况，使用当前存储桶中最新的非空会话。
7. 如果没有可用面包屑，按 mtime 选择最新的非空会话；若不存在，则创建新会话。
8. 当所选会话（包括在第 5 步重新挂根的会话）在其目录中的另一个文件里继续（即同目录兄弟文件，其头部在 `continuationOf` 中指明该会话）时，改为打开那个副本，并通过 `onSessionContinuation` 报告它。面包屑所指的会话沿用 `--resume` 规则（`findSessionContinuation`）；按 mtime 选择则使用 `findRecentSessionContinuation`，它会双向查看链接的副本。

终端 ID 推导优先使用 TTY 路径，回退到基于环境变量的标识符（`ZELLIJ_PANE_ID`、`TMUX_PANE`、`CMUX_SURFACE_ID`、`KITTY_WINDOW_ID`、`WEZTERM_PANE`、`TERM_SESSION_ID`、`WT_SESSION`）。Zellij ID 在存在时还会包含 `ZELLIJ_SESSION_NAME`，并规范化路径分隔符。

面包屑写入是尽力而为且非致命的。

当唯一的位置值符合会话 ID 形态时，`-c <value>` 会被规范化为显式恢复目标；其他位置文本仍作为 `--continue` 的初始提示。

## 启动时恢复目标解析（`main.ts`）

### `--resume <value>`

`createSessionManager(...)` 以两种模式处理字符串值的 `--resume`：

1. 类路径值（包含 `/`、`\\`，或以 `.jsonl` 结尾）
   - 先调用 `findSessionContinuation(sessionArg)`；再调用 `SessionManager.open(<continuation or sessionArg>, parsed.sessionDir, undefined, { throwIfMissing: true })`；缺失路径会以 `Session "<path>" not found.` 失败，而不是在那里创建会话

2. 恢复键值
   - `resolveResumableSession(...)` 先搜索本地会话，再搜索所有会话，除非自定义 `sessionDir` 禁用了全局回退
   - 匹配不区分大小写，接受 `id` 前缀、完整 JSONL 文件名前缀，或时间戳之后的会话 ID 后缀
   - 使用按 modified 降序排列的第一个匹配项（没有歧义提示）
   - 若没有匹配，解析器（`resolveResumeTarget`）在相同范围内查找名称匹配但已不再能被读取为会话的 `<timestamp>_<id>.jsonl` 文件（列表会跳过它）

两种模式都会跟随会话的续接：当会话对话在兄弟文件中继续、且该兄弟文件的头部在 `continuationOf` 中指明它时，改为打开拥有最新轮次的副本（除非被指名的文件有该副本缺少的轮次），并通过一条通知指明这两个文件。若某个文件不再保存其生成名称所记录的会话，说明该会话下的文件已被替换；当它不再能解析时，或对于仅按文件名匹配的恢复键，当它保存的是另一个会话时，则按其名称中的 id 跟随。

若匹配会话记录的 cwd 已不存在，CLI 会提示 `Move (re-root) it into the current directory? [Y/n]`。接受则打开它并调用 `moveTo(cwd)` 重新定位；拒绝则干净退出。非 TTY 无法回答，会抛出 `SessionResolutionError`。在 `--mode rpc`、`--mode rpc-ui` 和 `--mode acp` 下，无论是否有 TTY 都不会询问：会话在其存储位置打开，并以启动目录作为工作目录。记录在启动检出仓库中已移除 worktree 里的会话，在所有模式下都会不经询问地移入启动目录。

否则会话在其记录的项目中打开，包括全局匹配项；启动时会切换进程 cwd，重新加载项目范围的设置/插件，并在构造 agent 前重新解析已启用的模型。它**不会**仅因为匹配项跨项目就进行 fork。

无匹配且没有带续接的未列出替换文件时，抛出 `Session "..." not found.`。

### `--resume`（无值）

在初始会话管理器构造之后处理：

1. 使用 `SessionManager.listForPicker(cwd, parsed.sessionDir)` 列出当前文件夹会话
2. 如果为空，仅探测 `SessionManager.listAllForPicker()` 以区分全局空状态并预加载 Tab 范围；选择器本身绝不会自动切换到所有项目范围
3. 如果两个列表都为空，打印 `No sessions found` 并退出
4. 打开全屏 TUI 选择器（`selectSession`）
5. 如果取消，打印 `No session selected` 并退出
6. 选择后，调用 `SessionManager.open(selected.path)`，然后将进程/项目范围状态切换到该会话的 cwd（`switchToResumedProject`：`setProjectDir`、插件缓存重置、设置重新加载），并重新解析范围模型

### `--continue`

直接使用 `SessionManager.continueRecent(...)`（即上述面包屑优先行为）。

## 基于选择器的选择内部机制

## CLI 选择器（`packages/coding-agent/src/cli/session-picker.tsx`）

`selectSession(sessions, options)` 创建一个包含 `SessionSelectorComponent` 的全屏备用屏幕 TUI，并且恰好解析一次：

- 选择 -> 解析所选 `SessionInfo`
- 取消（Esc）-> 解析为 `null`
- 强制退出（Ctrl+C 路径）-> 停止 TUI 并退出
- Tab 切换当前文件夹 / 所有项目范围；所有项目列表要么延迟加载，要么预加载提供
- 搜索会在短暂防抖后，将会话元数据/前缀文本与来自 `history.db` 的提示历史匹配结合起来
- 在全屏选择器中，鼠标滚轮更改选择，左键单击进行选择
- `app.session.delete`（默认 Backspace 或 Delete）打开确认并删除 JSONL 以及会话工件；如果绑定键同时也用于向后删除，则先编辑已输入的搜索内容

## 交互式会话内选择器（`SelectorController.showSessionSelector`）

流程：

1. 通过 `SessionManager.listForPicker(currentCwd, currentSessionDir)` 获取当前文件夹会话；即使文件夹范围为空，所有项目列表仍保持延迟加载
2. 通过 `ctx.ui.showOverlay` 将 `SessionSelectorComponent` 呈现为全屏备用屏幕覆盖层（锚定在左上角并占满全尺寸；下方对话记录不受影响），接入延迟加载所有项目（`loadAllSessions`）、`history.db` 提示匹配器、删除、固定会话标记和当前会话标记
3. 回调：
   - 选择 -> 锁定选择器输入并调用 `handleResumeSession(sessionPath, { followContinuation: true })`；成功时隐藏覆盖层并恢复编辑器焦点，可恢复的切换前失败会解锁选择器并保持其打开
   - 取消 -> 隐藏覆盖层、恢复编辑器焦点、重新渲染
   - 退出 -> 隐藏覆盖层，然后 `ctx.shutdown()`

`/resume <id-prefix>` 使用 `resolveResumeTarget` 先解析本地再解析全局匹配；它与 CLI 的 `--resume <id>` 使用同一解析器，并切换到它选择的副本。`/resume @claude`、`/resume @codex` 和 `/resume @agy` 则打开只读来源导入选择器：所选外部对话记录会作为 OMP 会话持久化，然后切换到该会话；这些选择器不提供删除、历史增强和所有项目范围。

## 会话选择器组件行为

`SessionList` 支持：

- Up/Down 和 Page Up/Page Down 导航（钳制边界，不循环）
- Enter 选择
- `app.session.delete`（默认 Backspace 或 Delete；Backspace 会先编辑已输入的搜索内容）确认后删除
- Esc 取消；Ctrl+C 退出
- Tab 切换当前文件夹 / 所有项目范围
- 全屏选择器中的鼠标滚轮/点击
- 跨 id/标题/cwd/首条消息/前缀消息文本/路径的多 token 搜索：字面匹配按最近程度优先，然后是足够强的模糊匹配；来自 `history.db` 的提示历史匹配可能在输入暂停后被提升
- 实时会话（当提供 `currentSessionPath` 时）在其元数据行标记为 `current`，并在打开时以及每次 Tab 切换范围后获得焦点

空列表渲染行为：

- 当前文件夹范围渲染 `No sessions in current folder. Press Tab to view all.`；所有项目范围渲染 `No sessions found`
- 空列表时 Enter/Delete/Backspace 不执行任何操作
- Esc/Ctrl+C 仍然有效

## 运行时切换执行（`AgentSession.switchSession`）

`switchSession(sessionPath)` 是核心的进程内切换路径。

生命周期/状态转换：

1. 捕获之前的文件，并发出可取消的 `session_before_switch`（`reason: "resume"`、目标文件）
2. 断开 agent 监听器、中止活动工作、运行切换前协调器，并刷新待处理的 bash/会话写入
3. 快照回滚状态（管理器、队列、消息、模型/thinking/tier、工具/提示、provider-cache 身份，以及检查点/回退状态），然后清空消息队列
4. 对于不同会话，排空/分离 advisor 记录器
5. `sessionManager.setSessionFile(sessionPath)`：更新面包屑，加载/迁移/blob 解析/索引条目，并在 cwd 策略允许时采用已有记录的 cwd
6. 同步会话 id、内存键、继承的 provider-cache 键和显示上下文；解析记录的模型（见下文）；恢复检查点/回退状态
7. 发出 `session_switch`，替换消息，重置 advisor 会话状态，并同步待办
8. 对于不同会话，或对于重放发生变化的同会话重新加载，关闭 provider 会话
9. 应用解析出的模型，或调用方显式指定的 `model`
10.   如果已加载分支以被中断的工具流结束，追加一条合成中止消息并重建显示上下文
11.   恢复配置的 thinking（`auto` 保持为 auto）和按家族划分的服务层级，在不存在对应条目时回退到当前设置
12.   按需重置内存/工具会话状态，重新连接监听器，运行模式协调，并刷新感知工作区的基础系统提示
13.   为不同会话恢复 advisor 成本，完成 bash 过渡，通知会话变更回调，并在成功时返回 `true`
      `switchSession()` 会在切换前钩子取消或 cwd 策略拒绝该转换时返回 `false`。无 cwd-change 回调的跨项目切换会被拒绝，而不是静默采用目标 cwd；回调拒绝也属于取消。

快照之后的失败会恢复之前的管理器和运行时状态，重新连接/协调它，并将 bash 过渡标记为失败。cwd 策略拒绝返回 `false`；其他失败重新抛出。成功路径上的模式协调和基础提示刷新失败只记录日志，不回滚切换。

记录的模型解析方式与启动恢复相同：第一个已注册、已启用且配置了凭据的 role/default 候选项，在 provider 范围的发现刷新后重试一次。当没有任何候选能为不同会话解析成功时，切换会在 `session_switch` 之前抛出 `Could not restore model <provider/id>` 并回滚。以 `hasUI` 和 `allowSessionModelFallback` 创建的会话（TUI）则在 `retry.modelFallback` 开启时保留当前模型，并通过 `onModelFallback` 或 `notice` 事件报告 `Could not restore model <provider/id>. Using <provider/id>`。同一文件重新加载保留当前模型。选择模型的调用方传递 `model`（RPC `open_session`/`switch_session` 携带 `provider`/`modelId`）；collab 副本传递 `keepModel`，因为宿主状态会提供它们的模型。

## 交互式切换后的 UI 状态重建

`SelectorController.handleResumeSession` 会先调用 `switchSession`（作用在续接所指的副本上，在这里通过 `followContinuation` 找到或由调用方传入）。如果它返回 `false`，选择器会在应用任何新会话 UI 更新之前停止，并保持现有会话/UI 不变。成功切换后，它会：

- 停止加载动画
- 清空状态容器
- 清空待处理消息 UI 和待处理工具映射
- 重置流式组件/消息引用
- 如果恢复会话的 cwd 与之前不同，将进程和由 cwd 派生的缓存重新指向它（`applyCwdChange`）
- 清空聊天容器，并根据会话上下文重新渲染（`renderInitialMessages`）
- 从新会话工件重新加载待办
- 显示 `Resumed session`（跨项目恢复则为 `Resumed session in <dir>`），然后显示模型回退警告（如有）

因此，可见的对话/待办状态会从新的会话文件重建。

## 启动恢复与会话内切换

### 启动恢复（`--continue`、`--resume`、直接打开）

- 会话文件在 `createAgentSession(...)` 之前选定。
- `sdk.ts` 在创建期间构建现有会话上下文。
- agent 消息和重放状态在构造期间恢复一次。
- 模型/thinking/服务层级使用持久化状态，并以当前配置作为回退。
- 交互模式随后协调持久化的模式状态。

### 会话内切换（`/resume` 式选择器路径）

- 在已运行的会话上使用 `AgentSession.switchSession(...)`。
- 消息/模型/thinking/层级以及会话范围的运行时状态就地重建。
- 发出 `session_before_switch`/`session_switch` 钩子。
- UI 聊天/待办被刷新。
- 交互模式协调通过已注册的会话切换协调器运行。

## 失败与边界情况行为

### 取消路径

- CLI 选择器取消 -> 返回 `null`，调用方打印 `No session selected`，进程退出。
- 交互式选择器取消 -> 关闭覆盖层，会话不变。
- 核心钩子或 cwd 策略取消 -> `switchSession()` 返回 `false`；交互式选择器在其 UI 刷新/状态路径之前停止，保留旧会话和 UI。无回调的跨项目切换会被拒绝，而不是静默采用目标 cwd。
- 无法恢复已保存模型且无回退权限 -> `switchSession()` 抛出 `Could not restore model <provider/id>`；选择器和 `/resume <id>` 显示错误并保留旧会话。

### 空列表路径

- CLI `--resume`（无值）：仅当当前文件夹**和**全局列表均为空时，才打印 `No sessions found` 并退出；否则空的文件夹范围选择器会提示按 Tab。
- 交互式选择器：文件夹范围为空时渲染 Tab 提示，并保持可取消。

### 目标会话文件缺失/无效

打开/切换到特定路径时（`setSessionFile`）：

- 传给 `setSessionFile` 的缺失或空显式路径会在该路径初始化并持久化一个新会话。
- 非空文件中缺失/格式错误的头部会抛出 `Cannot resume session "...": the session header is missing or malformed. The file was not modified.`
- 严格打开/恢复路径可能会拒绝没有条目的文件，而不是创建它们。
- 有效头部之后的格式错误正文记录会被宽松恢复，并标记已加载文件需要重写。

无效头部恢复绝不会覆盖原始文件。

### 硬性失败

切换/打开在真正的 I/O 失败（权限错误、重写失败等）时仍可能抛出异常，这些异常会传播给调用方。

### ID 前缀匹配注意事项

- 匹配对以下小写后的值使用 `startsWith`：会话 id、JSONL 文件名，以及文件名时间戳之后的 id 后缀。
- 按 modified 降序排列的第一个匹配项胜出；如果多个会话共享前缀，不会出现歧义 UI。
- 前缀列表元数据有意保持轻量，因此搜索文本可能不包含会话文件前 4KB 之外的消息。
