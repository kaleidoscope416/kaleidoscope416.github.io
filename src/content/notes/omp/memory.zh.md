---
title: "自主记忆"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/memory'
published: true
---

omp 支持五种记忆模式。默认禁用记忆；可通过 `/settings` 或 `config.yml` 选择一种后端：

| `memory.backend` | 存储与行为                                                                               | 指南                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `off`            | 无记忆后端                                                                                  | —                                                       |
| `local`          | 由持久化会话生成的项目级摘要与经验教训                             | 本页                                               |
| `hindsight`      | 远程、按 bank 划分的 Hindsight 记忆                                                               | [Hindsight](#hindsight-remote-backend)                  |
| `mnemopi`        | 本地 Mnemopi SQLite 记忆                                                                        | [Mnemopi 记忆后端](/notes/omp/mnemosyne-memory-backend/) |
| `sharpshooter`   | 由摩擦触发的项目决策文件（架构/产品/风格），在后台整合 | [Sharpshooter](#sharpshooter-backend)                   |

启用本地摘要流水线：

```yaml
memory:
   backend: local
```

## 用法

### 注入内容

会话开始时，如果当前项目已有整合摘要或手动捕获的经验教训，它会被作为 **Memory Guidance** 块注入系统提示。摘要与经验教训共用 `memories.summaryInjectionTokenLimit`。

如果启动时的整合在首次提示构建之后才完成，则活动会话的摘要快照会被刷新。已捕获的经验教训仍固定在初始快照上，因此并发的 `learn` 调用仍只影响后续会话。

- 将记忆视为启发式上下文——对流程和既往决策有用，但对当前仓库状态不具权威性。
- 当记忆改变了计划时，引用记忆产物的路径，并在行动前结合当前仓库证据进行核对。
- 当记忆与仓库状态或用户指令冲突时，以仓库状态和用户指令为准；将冲突的记忆视为过期。

### 读取记忆产物

智能体可以使用 `read` 工具通过 `memory://` URL 直接读取记忆文件：

| URL                                    | 内容                                                                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `memory://root`                        | 启动时注入的精简摘要                                                                                                      |
| `memory://root/MEMORY.md`              | 完整的长期记忆文档                                                                                                           |
| `memory://root/learned.md`             | 由 `learn` 工具捕获的经验教训                                                                                                     |
| `memory://root/skills/<name>/SKILL.md` | 生成的技能操作手册                                                                                                               |
| `memory://<memory-id>`                 | 带 YAML frontmatter 元数据头的完整 Mnemopi 记忆行（工作记忆或情景记忆）；仅当 `memory.backend` 为 `mnemopi` 时可用 |

`memory://<memory-id>` 形式返回完整的存储行，而不是经过截断的召回预览（超出预览上限的召回内容以末尾的 `…` 结束）；智能体被要求在通过 `memory_edit update` 进行任何修改前先读取它。

`memory://root[/…]` 各行由文件支撑，且仅在 `memory.backend: local` 时存在，该后端通过整合流水线填充磁盘上的记忆根目录。在 `hindsight` 或 `mnemopi` 下，根目录从不写入，因此这些 URL 无法解析——请改用 `recall`/`reflect`（在 `mnemopi` 上则用 `read memory://<memory-id>`）。

### `/memory` 斜杠命令

| 子命令            | 效果                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `view`            | 显示当前后端注入负载                                                                               |
| `stats`           | 显示后端特定的记忆统计信息（若支持）                                                                  |
| `diagnose`        | 显示后端特定的诊断信息（若支持）                                                                        |
| `queue`           | 显示等待整合的待处理记忆增量                                                                        |
| `sync`            | 立即运行记忆整合                                                                                             |
| `clear` / `reset`     | 删除当前后端的记忆数据/产物                                                                              |
| `enqueue` / `rebuild` | 为当前后端强制执行整合/保留工作                                                                |
| `mm …`            | Hindsight 心智模型维护（`list`/`show`/`refresh`/`history`/`seed`/`delete`/`reload`）；ACP 模式下不支持 |

### 捕获经验教训

启用 `autolearn.enabled` 以使 `learn` 工具可用：

```yaml
autolearn:
   enabled: true
```

`learn` 调用（或 `manage_skill`）也可能在 `~/.omp/agent/managed-skills` 下创建或更新一个受管技能，并记录它从哪些会话和项目中学到。使用 `/skills learned` 查看它们；使用 `/skills forget <name>` 删除其中一个。

在本地后端处于活动状态时，`learn` 会将显式且持久的经验教训保存到项目的 `learned.md` 中。经验教训按最新优先排列、去重、对密钥进行脱敏、上限为 100 条，并从下一个会话开始注入；`learn` 调用不会修改当前会话的提示缓存前缀。每条经验教训的内容上限为 2,000 个字符，可选上下文上限为 400 个字符。本地后端不提供结构化记忆搜索、`recall`、`retain`、`reflect` 和 `memory_edit`。

## 工作原理

本地摘要记忆由在启动时运行的后台流水线构建；`/memory enqueue` 标记整合工作，供下一次启动时处理。子代理以及未持久化到会话文件的会话会跳过该流水线。

**阶段 1 — 按会话提取：** 对于自上次处理以来发生变化的每个过往会话，模型会读取会话历史并提取持久信号：技术决策、约束、已解决的故障、反复出现的工作流。过于近期、过于久远、当前活动或超出所配置的扫描/时间限制的会话会被跳过。每次提取会为该会话生成一个原始记忆块和一段简短概要。

**阶段 2 — 整合：** 提取之后，由模型进行第二轮处理，读取所有按会话的提取结果，并生成三个写入磁盘的输出：

- `MEMORY.md` — 经过整理的长期记忆文档
- `memory_summary.md` — 在会话开始时注入的精简文本
- `skills/` — 可复用的过程性操作手册，每个位于其自己的子目录中

单独维护的 `learned.md` 不会被整合过程覆盖。

阶段 2 使用租约与心跳，以防止多个进程同时启动时重复运行。先前运行遗留的过期技能目录会被自动清理。

在将 `MEMORY.md`、`memory_summary.md` 或生成的技能写入磁盘之前，整合输出会针对常见的密钥/token 模式进行脱敏。

### 提取行为

记忆提取与整合行为由 `packages/coding-agent/src/prompts/memories/` 中的静态提示文件驱动。

| 文件                      | 用途                                          | 变量                                   |
| ------------------------- | ------------------------------------------------ | ------------------------------------------- |
| `stage_one_system.md`     | 按会话提取的系统提示         | —                                           |
| `stage_one_input.md`      | 包裹会话内容的用户轮模板      | `{{thread_id}}`, `{{response_items_json}}`  |
| `consolidation_system.md` | 跨会话整合的系统提示    | —                                           |
| `consolidation.md`        | 跨会话整合的用户轮提示 | `{{raw_memories}}`, `{{rollout_summaries}}` |
| `read-path.md`            | 注入实时会话的记忆指引      | `{{memory_summary}}`, `{{learned}}`         |

### 模型选择

记忆功能借助模型角色系统运行。

| 阶段                   | 角色                                                                | 用途                          |
| ----------------------- | ------------------------------------------------------------------- | -------------------------------- |
| 阶段 1（提取）    | `default`                                                           | 按会话知识提取 |
| 阶段 2（整合） | `smol`（回退到 `default`，再回退到当前/首个注册表模型） | 跨会话综合          |

如果请求的记忆角色未配置，记忆模型解析会回退到 `default` 角色，然后是活动会话模型，然后是注册表中的第一个模型。

## 配置

| 设置                               | 默认值 | 描述                                                                                                                              |
| ------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `memory.backend`                      | `off`   | 为这条流水线选择 `local`；当未设置显式后端时，旧版 `memories.enabled: true` 会迁移为 `memory.backend: local` |
| `memories.maxRolloutAgeDays`          | `30`    | 早于此天数的会话不会被处理                                                                                               |
| `memories.minRolloutIdleHours`        | `12`    | 最近活动时间晚于此小时数的会话会被跳过                                                                                      |
| `memories.maxRolloutsPerStartup`      | `64`    | 单次启动中处理的会话上限                                                                                            |
| `memories.threadScanLimit`            | `300`   | 启动时扫描的最近会话记录最大数量                                                                                        |
| `memories.maxRawMemoriesForGlobal`    | `200`   | 提供给全局整合的按会话提取结果最大数量                                                                         |
| `memories.stage1Concurrency`          | `8`     | 并发的按会话提取作业数量                                                                                                   |
| `memories.stage1LeaseSeconds`         | `120`   | 提取作业租约时长                                                                                                            |
| `memories.stage1RetryDelaySeconds`    | `120`   | 失败的提取再次可被认领前的延迟                                                                                 |
| `memories.phase2LeaseSeconds`         | `180`   | 整合租约时长                                                                                                             |
| `memories.phase2RetryDelaySeconds`    | `180`   | 失败的整合重试前的延迟                                                                                             |
| `memories.phase2HeartbeatSeconds`     | `30`    | 整合租约心跳间隔                                                                                                   |
| `memories.rolloutPayloadPercent`      | `0.7`   | 所选模型上下文预算中可供 rollout 负载使用的比例                                                            |
| `memories.phase1InputTokenLimit`      | `4000`  | 按会话提取输入上限                                                                                                         |
| `memories.fallbackTokenLimit`         | `16000` | 当模型没有有限的已声明上下文窗口时使用的模型 token 预算                                                             |
| `memories.summaryInjectionTokenLimit` | `5000`  | 注入系统提示的摘要与已捕获经验教训共用的近似 token 上限                                        |

## Hindsight 远程后端

Hindsight 需要一个可访问的 [Hindsight](https://hindsight.vectorize.io/) 服务器。默认端点为 `http://localhost:8888`；当服务器要求身份验证时设置 token：

```yaml
memory:
   backend: hindsight
hindsight:
   apiUrl: http://localhost:8888
   apiToken: ${HINDSIGHT_API_TOKEN}
```

`HINDSIGHT_*` 环境变量覆盖 `hindsight.*` 设置，而后者覆盖内置默认值。有关全部 18 个受支持覆盖项、可接受的值、解析规则、优先级和默认值，请参见[完整的 Hindsight 环境变量表](/notes/omp/environment-variables/#hindsight-memory-backend)。

默认情况下，Hindsight 使用 `per-project-tagged` 作用域：写入进入带有项目标签的共享 bank，而召回同时包含带项目标签的记忆和未标记的全局记忆。在 `hindsight.globalScope: true`（默认关闭）时，`retain` 和 `learn` 接受 `scope: "global"` 以写入此类未标记的记忆，因此一条在所有地方都适用的偏好或经验教训可以到达每个项目。召回在每个项目中都能找到该全局事实本身。按项目的心智模型会以严格的项目标签匹配进行刷新，因此它们从不包含全局记忆；未标记的 `user-preferences` 模型则包含。整合也可能将全局事实并入已有的带项目标签的观察中，因此其他项目中的观察结果可能错过这种整合后的形式。如果 bank 配置会为提取出的事实打标签（带有 `tag: true` 的 `entity_labels` 组），则会给每个携带此类标签的事实添加一个标签，而以此方式标记的全局事实将不再出现在其他项目中。`per-project` 将每个工作目录项目隔离在其自己的 bank 中，且不提供 `scope: "global"`；`global` 使用一个共享 bank。显式的 `hindsight.bankId` 用于选择 bank 基础。对 bank ID、前缀或作用域的更改为会重建主会话状态，以便后续操作使用新的作用域。

两种项目作用域模式以相同方式命名项目：取仓库的主检出根目录（因此同一仓库的所有链接工作树都解析到同一目录），然后将其 basename 转为小写。位于 `~/code/General` 的检出因此会标记为 `project:general`。标签按字面匹配，因此正是这种归一化让同一个仓库无论路径如何大小写都保持在同一个记忆作用域中。

主会话在首次模型轮次时召回（`hindsight.autoRecall: true`），并默认每三个用户轮次自动保留已完成的对话轮次。`/memory enqueue` 会刷新排队的工具保留并强制保留当前会话。在 agent 结束时，主状态会按节奏安排保留并刷新保留队列；会话销毁会在释放状态前排空该队列。请求失败和配置的超时会被记录，并保持编码会话可用。子代理共享父级的客户端、bank 和作用域以进行显式的 `recall`、`retain` 和 `reflect` 调用，但不运行自己的自动召回或保留。

在 `config.yml` 中设置 `hindsight.conversationTags`，以向自动保留或由 `/memory enqueue` 保留的对话转录添加标签。该列表默认为空。这些标签会与任何项目标签组合，并去除重复项。

```yaml
hindsight:
   conversationTags:
      - source:chat
      - harness:omp
```

此设置不影响显式的 `retain` 或 `learn` 写入，也不更改召回过滤器。更改它不会批量更新先前保留的转录。

由工具发起的 `retain` 和 `learn` 写入会经过一个持久发件箱：每条记忆在工具报告其已排队之前，会写入 `<agentDir>/hindsight-outbox/` 下的私有文件（不含 bearer token，并已对可识别的密钥脱敏），一旦服务器接受，该文件即被删除。投递失败会留在磁盘上并采用指数退避重试；同一 API URL 和 bank 的下一个主会话会投递先前进程遗留的内容。每条记忆的 id 兼作其服务器 `document_id`，因此重新发送会替换而非重复。服务器拒绝的请求（HTTP 400、413、422）、格式错误的文件以及 7 天未投递的事件会被移至 `hindsight-outbox/quarantine/` 并发出警告，然后在 30 天后删除。2xx 响应表示服务器已接受，而非提取已完成。自动转录保留不使用发件箱。

召回作为背景上下文注入，而非指令，召回的记忆在压缩期间也可作为额外上下文使用。首轮召回存储在会话文件中，因此恢复、切换到或分叉该会话会原样发送该召回结果，而不是再次召回；上下文重置、不同的 bank 或标签过滤器，或编辑首次提示的分支会重新召回。如果首轮召回失败或超时，会话将在没有它的情况下继续，后续提示不会重试，因此系统提示保持不变；恢复的会话会重新召回。Hindsight 记忆无法按 id 查找，因此自召回以来对其所做的更改不会被报告。新进程启动时仍会重新加载心智模型。选择 Hindsight 会暴露 `recall`、`retain` 和 `reflect`；`memory_edit` 不可用，因为上游 Hindsight 记忆不通过此后端编辑。

`/memory view`、`/memory stats`、`/memory diagnose` 和 `/memory enqueue` 通过活动的 Hindsight 状态操作。`/memory clear` 会先排空待处理的保留，然后仅清除本地会话状态和召回缓存。它**不会删除服务器端的 bank**；请通过 Hindsight UI 或 API 删除该 bank。

## Sharpshooter 后端

Sharpshooter 保留三个简短的项目决策文件——`architecture.md`、`product.md` 和 `style.md`——并将它们注入系统提示。它不需要服务器；文件位于 `<agentDir>/memories/sharpshooter/<bank>/` 下，其中 bank 由工作目录派生，因此每个项目都有自己的决策。

```yaml
memory:
   backend: sharpshooter
sharpshooter:
   minPromptLength: 4
   intervalMinutes: 5
```

**提取：** 主会话中的每个用户提示（跳过子代理）都会发送给提取模型，该模型将用户做出的持久决策——架构、产品和风格决策、约束、被拒绝的方案及更正——记录为按会话队列中的增量。斜杠命令和短于 `sharpshooter.minPromptLength` 个字符的提示不会发送；一个会话一次只运行一个提取，运行期间到达的提示不会被提取。诸如 "opt 2" 的简短回复会结合之前的助手消息进行解析，但在默认 16 字符设置下它们太短而不会被发送——请降低 `sharpshooter.minPromptLength` 来捕获它们。

**整合：** 调度器每分钟检查一次，一旦自上次运行起已过 `sharpshooter.intervalMinutes` 分钟，就会在一次模型处理中将排队的增量应用到三个文件并从队列中移除它们。`/memory enqueue` 会立即整合；`/memory queue` 列出待处理的增量，`/memory clear` 删除项目的文件和队列。

| 设置                            | 默认值 | 描述                                                                                                                                                                                                                                                                        |
| -------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `memory.backend`                   | `off`   | 设为 `sharpshooter` 以启用此后端                                                                                                                                                                                                                                       |
| `sharpshooter.model`               | 未设置   | 用于提取和整合的模型选择器；未设置时使用 `smol` 角色                                                                                                                                                                                                        |
| `sharpshooter.minPromptLength`     | `16`    | 短于此字符数的提示不会发送提取；小于 `2` 的值按 `2` 处理。字符按显示计数（一个 CJK 字符或 emoji 算一个），在所有语言中相同，因此中文用户可将其降低以捕获诸如“用方案二”的简短回复 |
| `sharpshooter.intervalMinutes`     | `5`     | 两次整合运行之间的最小分钟间隔                                                                                                                                                                                                                                         |
| `sharpshooter.injectionTokenLimit` | `15000` | 注入系统提示的决策文件的近似 token 上限                                                                                                                                                                                                       |

## 关键文件

- `packages/coding-agent/src/memories/index.ts` — 流水线编排、注入、clear/enqueue 入口点（`/memory` 命令通过 `packages/coding-agent/src/memory-backend/local-backend.ts` 路由到这里）
- `packages/coding-agent/src/memories/storage.ts` — 由 SQLite 支撑的作业队列与线程注册表
- `packages/coding-agent/src/prompts/memories/` — 记忆提示模板
- `packages/coding-agent/src/internal-urls/memory-protocol.ts` — `memory://` URL 处理器
