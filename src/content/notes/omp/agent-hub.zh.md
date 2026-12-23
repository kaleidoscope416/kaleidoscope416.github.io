---
title: "Agent Hub（子代理中心）"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/agent-hub'
published: true
---

Agent Hub 是用于观察和控制与当前会话关联的 subagent 的交互式 TUI。它结合了实时名单、每个 agent 的活动和用量、对话记录访问、操控、revive 和 kill 控制。主 agent 不会列出，因为它的对话就是当前会话视图。

恢复会话时，Hub 还会从当前会话的持久化工件中发现 parked subagent。Advisor 对话记录文件会显示为只读行。

## 打开 Hub

| 输入          | 行为                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------ |
| `Alt+A`       | 通过 `app.agents.hub` 打开或关闭 Agent Hub。即使名单为空也会打开。                         |
| `Ctrl+S`      | 通过旧式 `app.session.observe` 动作打开或关闭同一个 Hub。                                  |
| 双击 `←`      | 当当前会话有可显示的 agent 时，从空的主会话编辑器打开 Hub。                                |

运行 `/hotkeys` 查看当前生效的按键绑定。可在 `~/.omp/agent/keybindings.yml` 中重新映射任一动作：

```yaml
app.agents.hub: Alt+A
app.session.observe: Ctrl+S
```

双击 `←` 手势不是按键绑定动作。聚焦于 subagent 时，双击 `←` 会返回主会话，而不是打开 Hub。

## 名单与检查器

名单根据会话的 agent 注册表和进度事件更新。其响应式行显示：

- 状态（`running`、`idle`、`parked` 或 `aborted`）、agent 身份、父级和未读 IRC 数量；
- 模型角色、解析出的模型，以及距上次活动的时间；
- 分配的任务或当前活动；
- 成本、活动时间或经过时长、请求数、工具调用数和 token 数。

表头汇总已测量 agent 的状态和用量。按 `t` 在按操作排序的平铺名单和父子树之间切换。按 `/` 按 id 或显示名称筛选 agent。

在宽终端中，所选 agent 的检查器显示在名单旁边。在窄终端中，按 `Tab` 用检查器替换名单。检查器会额外显示：

- 当前工具和参数、最后一次意图以及重试状态；
- 可获取时的上下文窗口使用情况；
- 父级和子级血缘；
- 输出和补丁路径，以及存在时的隔离 worktree 分支元数据。

指标取决于该 agent 可用的进度或持久化用量数据。缺失数据会显示为 `usage —`，而不是估算值。

### 名单控制

| 按键或输入                  | 操作                                                                         |
| --------------------------- | ---------------------------------------------------------------------------- |
| `j` / `k`、`↑` / `↓`、滚轮  | 选择 agent。                                                                 |
| `Enter` 或点击              | 打开所选 agent。                                                             |
| `t`                         | 切换平铺视图和父子视图。                                                     |
| `/`                         | 按 id 或显示名称筛选 agent。                                                 |
| `1` / `2`                   | 在 Agents 和 Activity 分区之间切换。                                         |
| `Tab`                       | 在窄终端上切换检查器。                                                       |
| `PageUp` / `PageDown`       | 滚动已打开的检查器。                                                         |
| `r`                         | 复活所选 parked 或 killed agent。                                            |
| `x`                         | 如有需要中止正在运行的轮次，然后 kill 并释放所选 agent。                     |
| `Esc`                       | 先清除活动筛选器，然后关闭窄终端检查器或 Hub。                               |

`parked` 和 killed（`aborted`）的 agent 可以被复活：对话记录在磁盘上，因此被 kill 的 agent 会作为新实例恢复完整历史。`x` 是立即执行的；它会停止 agent，直到有东西将其复活或向它发送消息。

## 活动日志

按 `2` 查看合并的活动日志；`1` 返回名单。日志包括响应、工具调用、IRC 消息和生命周期活动。当有可用锚点时，`Enter` 会打开所选条目对应的 agent 对话记录并定位到该条目。

- `f` 在 All、Errors、Responses 和 Tools 筛选器之间循环。
- `s` 在所有 agent、所选 agent 及其子树之间循环切换范围。
- `/` 搜索活动日志。
- `Space` 切换是否跟随最新条目；手动选择会暂停跟随。
- `Esc` 先清除搜索，然后关闭 Hub。

## 读取并操控 subagent

对于普通本地 subagent，`Enter` 或点击会让主 TUI 聚焦到该 agent 的会话并关闭 Hub。聚焦 parked 或 killed agent 会使其复活。随后对话记录、状态行和编辑器都属于该 subagent：

1. 读取其实时对话记录和工具活动。
2. 输入消息并按 `Enter` 以操控正在运行的轮次或提示空闲 agent。
3. 使用 `Alt+P`、`/switch`、`Ctrl+P`、`Shift+Tab` 或 `/effort` 更改其模型或 thinking 级别。这些切换仅作用于会话，不影响主会话。`/model` 和 `Alt+M` 打开同一个仅会话的选择器，因为角色分配配置的是主会话。
4. 在编辑器为空时按 `Esc`，或双击 `←`，返回主会话。

操控使用正常的提示路径，因此消息和响应会写入 subagent 的持久化会话历史。聚焦 subagent 时，`Esc` 返回主会话；它不会中断 subagent。

没有本地可聚焦会话的上下文改用 Hub 的全屏对话记录查看器。这包括 collab 访客和 advisor 行；advisor 对话记录为只读。查看器增量跟踪文件支持的对话记录，并仅在所选 agent 可接收消息时提供输入行。在那里发送具有相同语义：parked 或 killed 时复活，运行中时操控，空闲时提示。

## 固定的跳转列表与点击聚焦

当 subagent 运行时，编辑器上方的固定 `Subagents` 块会列出每个实时 agent——同步任务调用和分离后台 spawn 都一样。

列表保持简短：显示几行加一个展开器（`display.pinnedAgents: collapsed`，默认），列出全部（`full`），或完全隐藏（`off`）。当 `tui.mouse` 开启时，点击展开器可在两者之间切换。

设置 `display.subagentLivePreview: true` 可在每行下方添加第二行，显示该 agent 正在做什么：其当前工具调用（或在调用之间的最近一次调用）及一行详情，并在调用持续超过五秒后显示经过时间。默认关闭。

启用 `tui.mouse` 后，可直接在主会话中点击实时 subagent 卡片和跳转列表行，无需先打开 Hub。点击会聚焦该卡片最近的 agent（跳转列表行则聚焦其确切 agent）；聚焦 parked agent 会使其复活。悬停在实时目标上会先将其点亮，以便看到点击将打开什么。

只有当前位于实时视口中的行可点击——退役的对话记录行位于终端回滚缓冲区，在那里点击无法映射回内容。开启捕获会在启用期间改变终端手势：文本选择变为 Shift+拖拽，终端会向 omp 报告滚轮刻度而不是滚动，因此普通滚轮滚动停止；可使用终端的键盘回滚键滚动，或关闭捕获。默认关闭。

## 持久化 agent 与 advisor

为持久化会话打开 Hub 时会扫描该会话的工件树。历史 subagent JSONL 文件会变成 parked 行；killed agent 的墓碑使其保持 aborted，直到被复活并移除墓碑。嵌套 subagent 保留其父子血缘。输出和补丁工件会附加到对应的检查器行。

Advisor 对话记录文件（`__advisor*.jsonl`）会作为其所属会话下的 `advisor` 类型行出现。它们是可观测性记录，不是对等体：

- 其对话记录可以打开和跟随；
- 不能向它们发送消息；
- 不能复活；
- 不能 kill。

Collab 不会复制 advisor 行，也不会向访客提供其对话记录；宿主还会按 id 拒绝 advisor chat、revive 和 kill 请求。

## 相关界面

Agent Hub 是面向人类的实时会话视图。相邻命令和内部 URL 服务于更狭窄的用途：

`/agents` 是独立的 agent 定义/设置中心，不是实时名单。它管理已发现的 agent、启用/禁用状态、模型覆盖、prewalk 和 advisor 选择。

- `/jobs` 打印正在运行和最近结束的异步工具作业的快照。它不替代按 agent 的对话记录或控制视图。`/jobs kill <id>|all` 从命令行取消正在运行的作业。
- `history://<id>` 为实时/parked subagent 或保留的磁盘对话记录向 coding agent 提供简洁的对话记录。
- `agent://<id>` 解析 subagent 保存的最终输出工件；它不是实时对话记录。在该工件存在之前，已注册的 agent 会解析为它的状态、迄今已提交的 `yield` 负载，以及最新的 assistant 文本。
- `write agent://<id>` 操控或跟进普通 subagent；`agent://all` 向可见的实时对等体广播（仅主 agent 可用；subagent 的广播会被拒绝）。向 parked 或 killed subagent 发送消息会使其复活。`read history://` 列出已注册 agent 和保留的磁盘对话记录，先刷新调用者根部的持久化名单，与 `history://<id>` 查找相同。
- `read proc://` 列出后台作业和项目服务；`read proc://<id>` 检查状态/输出而不消耗投递。

Advisor 行有意被排除在面向 agent 的对等体名单、`history://` 索引和 `agent://` 消息工作流之外。

另请参见 [任务 agent 发现与选择](/notes/omp/task-agent-discovery/)、[协作](/notes/omp/collab/) 和 [Advisor、WATCHDOG.md 和 WATCHDOG.yml](/notes/omp/advisor-watchdog/)。
