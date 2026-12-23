---
title: "CLI 参考"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/cli-reference'
published: true
---

`omp` 的调用方式如下：

```sh
omp [command] [flags] [messages...]
```

当第一个位置参数**不是**已注册的子命令时，`omp` 通常路由到默认的 [`launch`](#launch-the-default-command) 命令。因此，`omp "fix the build"` 会以该消息启动一个会话，而 `omp models` 会运行 `models` 子命令。`marketplace`、`uninstall` 或 `extensions` 这类裸的插件管理词则会给出使用 `omp plugin …` 的提示；当这类词本意是提示词时，请使用 `omp launch <word>`。

已识别的子命令可以跟在开头的 launch 标志之后。这些标志会转发给 `launch` 和 `acp`，但位于其他子命令之前的、已识别的 launch 专有标志会被剥离而不会生效（例如 `omp --cwd dir update`）。

`--profile` 在子命令路由之前应用，因此它也会限定 `config`、`models` 和 `update` 等命令的作用域。

运行时帮助也可用：

- `omp --help` 列出面向用户的子命令和常用 launch 标志。
- `omp <command> --help` 打印该命令的公开标志和示例。

本页是共享的 **launch 界面**（`omp` / `omp launch` 接受的标志）以及所有顶层**子命令**的汇总参考。各子命令自己的标志（例如 `omp auth-broker --json`）由各命令的 `--help` 说明。

## Launch（默认命令）

`omp` 和 `omp launch` 启动一个编码会话。位置参数成为初始消息：

```sh
# 交互式会话
omp

# 带初始提示词的交互式会话
omp "List all .ts files in src/"

# 将文件/图像附加到初始消息（以 @ 为前缀）
omp @prompt.md @image.png "What color is the sky?"

# 非交互式：处理提示词并退出（headless / print 模式）
omp -p "List all .ts files in src/"

# 继续上一个会话
omp --continue "What did we discuss?"
```

参数处理：

- `@<path>` 将文件或图像附加到初始消息。
- 在协议模式之外，非 TTY 的 stdin 会被自动读取到 EOF 作为提示词文本；不要添加 `-` 标记。省略 `--mode` 时，管道输入或非 TTY 的 stdin 会选择 print 模式。没有 stdin 文本时，需要提供 argv 提示词或附件。
- stdin 文本、文本附件和第一个位置消息会合并进初始提示词；其余位置消息作为后续轮次发送。
- `--` 结束标志解析；其后的所有内容都是字面消息文本，即使看起来像标志。

### Launch 标志

#### 会话与工作区

| 标志 | 描述 |
| ---- | ---- |
| `--cwd <dir>` | 启动时所在的目录（覆盖启动 cwd）。 |
| `--add-dir <dir>` | 在工作目录之外添加一个工作区目录（可重复）。 |
| `--allow-home` | 允许在 `~` 中启动，而不自动切换到临时目录。 |
| `--profile <name>` | 使用隔离的 profile 来存放认证、会话、设置和缓存。 |
| `--alias <name>` | 为命名 profile 创建 shell 快捷方式并退出；需要 `--profile` 或 `OMP_PROFILE`。 |
| `--config <file>` | 为本次运行加载额外的 `config.yml` 风格覆盖层（可重复）。若某个覆盖层设置了早期 composer 要绘制的设置（`tui.screen`、主题、符号、composer 形状等），该帧会被跳过；参见 `--prepaint`。 |
| `--session-dir <dir>` | 用于会话存储和查找的目录。 |
| `--no-session` | 不保存会话（临时会话）。 |

#### 会话历史

| 标志 | 描述 |
| ---- | ---- |
| `--continue`, `-c` | 继续上一个会话。 |
| `--resume [id]`, `-r`, `--session [id]` | 按 ID 前缀或路径恢复会话；未给定值时打开选择器。 |
| `--restore [id]` | 与 `--resume` 一样恢复会话，然后继续其上一个进程在崩溃或被终止时未完成的工作：被中断的轮次及其正在运行的子代理。仅限交互模式；不接受提示词。参见 [会话操作](/notes/omp/session-operations-export-share-fork-resume/#cli---restore)。 |
| `--fork <session>` | 将已保存的会话（按 ID 前缀或路径）分叉为一个新会话。参见 [会话操作](/notes/omp/session-operations-export-share-fork-resume/)。 |
| `--session-id <uuid>` | 打开具有此 ID 的已保存会话（小写 UUID），行为同 `--resume <uuid>`；若不存在，则在该 ID 下启动新会话，以便启动器每次都能传递相同的 ID。配合 `--session-dir` 时只在该目录中查找。`--fork` 和 `--no-session` 总是在该 ID 下启动会话，此时该 ID 必须未被使用。与 `--continue`、`--resume` 或 `--restore` 同时使用会失败；若 ID 在查找位置未使用但在其他地方已被占用也会失败。除非设置了 `--provider-session-id`，否则 provider 会话 ID 会跟随它。 |
| `--from-claude` | 将 Claude Code 会话导入 OMP。 |
| `--from-codex` | 将 Codex 会话导入 OMP。 |
| `--from-agy` | 将 Antigravity CLI（`agy`）会话导入 OMP。 |
| `--export <session>` | 将会话文件导出为 HTML 并退出。 |
| `--no-title` | 禁用标题自动生成（等同于 `PI_NO_TITLE` [环境变量](/notes/omp/environment-variables/)）。 |

`--continue`、`--resume`、`--restore`、`--fork` 以及外部会话导入都需要持久化，不能与 `--no-session` 一起使用。`--from-claude`、`--from-codex` 和 `--from-agy` 互斥，且不能与 `--continue`、`--resume` 或 `--fork` 组合使用。

#### 模型选择

| 标志 | 描述 |
| ---- | ---- |
| `--model <id-or-role>` | 要使用的模型或已配置角色（角色：`slow` 或 `@slow`；模糊模型匹配：`opus`、`gpt-5.2`；带 provider 时 id 必须精确：`openai/gpt-5.2`）。可选的 `:level` 和 `:speed` 后缀可按任意顺序出现：`opus:high:fast`（速度：`fast`、`ultrafast`、`slow`、`std`）。 |
| `--smol <id>` | 用于轻量任务的 smol/快速模型（或 `PI_SMOL_MODEL`）。 |
| `--slow <id>` | 用于深入分析的慢速/推理模型（或 `PI_SLOW_MODEL`）。 |
| `--plan <id>` | 用于架构规划的 plan 模型（或 `PI_PLAN_MODEL`）。 |
| `--preset <name>` | 使用已保存的模型预设启动：其角色模型和默认思考级别仅对本次运行生效，且 `--model`、`--smol`、`--slow` 和 `--plan` 仍会覆盖它们所指的角色。 |
| `--models <a,b,c>` | 供 `Ctrl+P` 循环切换的逗号分隔模型模式。 |
| `--provider <name>` | 要使用的 provider（遗留；建议使用 `--model`）。 |
| `--api-key <key>` | API 密钥（默认来自环境变量）。 |
| `--provider-session-id <id>` | 复用特定 provider 侧会话 id，以保持连续性和缓存作用域。 |
| `--prompt-cache-key <key>` | 覆盖此次会话的 provider 提示词缓存键。 |
| `--service-tier <tier>` | OpenAI service tier：`none`、`auto`、`default`、`flex`、`scale`、`priority` 或 `ultrafast`（`none` 会省略 `service_tier`）。 |
| `--no-judge` | 仅在活动模型所属 provider 上运行 judge 角色调用；没有活动模型时不进行评判。 |
| `--no-spotlight` | 不发送任何 Spotlight 请求，除非活动模型的 provider 是 `stencil` 且 `spotlight.url` 为默认值。 |
| `--offline` | 同时启用上述两项，并将记忆、标题、提交消息、子代理、回退模型、网页搜索、X 读取、语音、图像生成与描述、图像问答、skill 与 MCP 提示、job 控件以及 eval `completion()` 保持在活动模型所属 provider 上；那里没有可用模型的功能会被跳过或失败。这不是网络防火墙：MCP 服务器和网页抓取仍然会访问网络。X URL 仅在活动模型运行于 xAI 时发送给 Grok；否则会像其他页面一样被读取。 |

关于模型解析，参见 [providers](/notes/omp/providers/) 和 [models](/notes/omp/models/)。

#### 思考与推理

| 标志 | 描述 |
| ---- | ---- |
| `--thinking <level>` | 设置思考级别：`off`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max`、`persistent` 或 `auto`。 |
| `--hide-thinking` | 在 TUI 输出中隐藏思考块（仅显示；不会禁用模型思考）。 |
| `--print-thoughts` | 在 print 模式文本输出中包含思考块。 |
| `--external-thinking` | 使用私有便笺本，同时禁用受支持的 GPT/Claude/Gemini 推理。风险自负：provider 已将这种请求形态标记为滥用。 |

#### Prewalk 与 plan 模式

| 标志 | 描述 |
| ---- | ---- |
| `--prewalk` | 在第一个符合条件的编辑/写入轮次触发一次性交接；当 `todo` 处于活动状态时，需先成功调用 todo（默认关闭）。参见 [prewalk](/notes/omp/prewalk/)。 |
| `--no-prewalk` | 即使设置了 `prewalk.enabled` 也禁用 prewalk，并阻止启动会话中的 `prewalk.auto`；与 `--prewalk`/`--prewalk-into` 不兼容。 |
| `--prewalk-into <id-or-role>` | 指定 prewalk 的目标，而不是 `smol` 角色。 |
| `--plan-yolo` | 以只读 plan 模式启动，自动批准模型的计划提案，然后切换到执行目标来实施它。 |
| `--plan-yolo-into <id-or-role>` | plan-yolo 执行的目标模型（默认 `smol` 角色）；需要 `--plan-yolo`。 |
| `--goal <objective>` | 以 goal 模式启动新的交互会话并开始处理该目标，无需输入 `/goal`。需要 `goal.enabled`；仅限交互模式。会绕过 `autoResume`，且与位置提示词、`@file` 或 stdin 输入、`--resume`/`--continue`/`--fork`/导入、`--plan-yolo`、`--no-tools` 或启动 plan 模式（`plan.defaultOnStartup`）一起使用时会被拒绝。 |

#### 工具、审批与运行时

| 标志 | 描述 |
| ---- | ---- |
| `--tools <a,b,c>` | 启用的工具的逗号分隔列表（默认：设置中启用的工具；设置为关闭的工具保持关闭）。 |
| `--no-tools` | 将会话限制为 `--tools` 中指定的内置工具（没有 `--tools` 时则无工具）。不加载其他任何东西：不加载 MCP 服务器、LSP、扩展（包括扩展注册的 provider 和 hook）、自定义工具、记忆后端、auto-learn、Auto-QA 或 IRC。子代理继承该限制。配合 `--output-schema` 时还会保留 `yield`。Goal 和 plan 模式不可用。不能与 `--extension`、`--hook` 或 `--trusted-extension` 组合使用。 |
| `--no-lsp` | 禁用 LSP 工具、格式化和诊断。 |
| `--no-pty` | 禁用基于 PTY 的交互式 bash 执行。 |
| `--approval-mode <mode>` | 为此次会话覆盖 `tools.approvalMode`（`always-ask`、`always-ask-cached`、`write` 或 `yolo`）。参见 [审批模式](/notes/omp/approval-mode/)。 |
| `--auto-approve`, `--yolo` | 强制使用 yolo 级别审批；显式工具/用户策略和 provider 安全检查仍然适用。 |
| `--advisor` | 启用 advisor 运行时（被动审查每轮并注入提示）。参见 [advisor / watchdog](/notes/omp/advisor-watchdog/)。 |
| `--wait-async` | print 模式：即使 `async.printWake` 关闭，也为普通后台调用和子代理结果保持运行开启。参见 [Headless / print 模式](#headless--print-mode)。 |
| `--max-time <duration>` | 在此持续时间后停止会话（例如 `600`、`10m`、`1h`）。 |
| `--output-schema <json\|path>` | 仅 headless 运行：以 `yield` 结束运行，其 data 匹配此 schema（JTD 或 JSON Schema），可内联给出（以 `{` 开头的值）或作为文件路径。参见 [结构化输出](#structured-output---output-schema)。 |
| `--output-schema-mode <mode>` | 配合 `--output-schema`：`strict`（默认）会在结果违反 schema 时失败；`permissive` 会接受 `yield` 工具在重试后放行的数据，并在 stderr 上给出警告。 |
| `--motion <mode>` | 动画预设：`full`（默认）、`reduced`（250 ms 的旋转指示器，无 shimmer 或 blink/fade）或 `none`（静态旋转指示器和标题）。流式文本不受影响；参见 `--max-fps`。覆盖本次运行的 `tui.motion` 和 `PI_MOTION`。 |
| `--spinner-interval <ms>` | 旋转指示器帧之间的毫秒数，包括终端标题（默认 `80`，终端标题 `250`；`0` = 静态）。覆盖本次运行的 `tui.spinnerInterval` 和 `PI_SPINNER_INTERVAL`。 |
| `--max-fps <n>` | 重绘上限（每秒帧数，默认 `30`；`1`–`120`），包括流式文本；按键回显保持 30 fps。覆盖本次运行的 `tui.maxFps` 和 `PI_MAX_FPS`。 |
| `--prepaint <mode>` | 在启动完成前绘制 composer，使输入立即生效：`on`（默认）在另一个标志或 `--config`/`PI_CONFIG_FILES` 覆盖层会改变该帧时跳过绘制，`off` 从不提前绘制，`force` 总是绘制。 |
| `--warn-cost <usd>` | 当会话花费（包括子代理）达到此美元金额时警告一次。覆盖 `session.warnCost`。 |
| `--max-cost <usd>` | 当会话花费达到此美元金额时停止发送模型请求；已发出的请求仍可能使花费超出。覆盖 `session.maxCost`。 |

#### 扩展、钩子、技能与规则

| 标志 | 描述 |
| ---- | ---- |
| `--extension <path>`, `-e <path>` | 加载扩展（可重复）。参见 [扩展](/notes/omp/extensions/)。 |
| `--hook <path>` | 加载 hook/扩展文件（可重复）。参见 [hooks](/notes/omp/hooks/)。 |
| `--trusted-extension <abs-path>` | 现有绝对模块文件的精确白名单（可重复）；禁用隐式扩展发现和包根子目录发现。不能与 `--extension`/`-e`/`--hook` 组合使用。 |
| `--plugin-dir <dir>` | 在发现机制中添加本地插件目录（可重复）。 |
| `--no-extensions` | 禁用扩展、自定义工具和自定义命令模块的发现（显式 `-e` 路径仍然有效）。 |
| `--skills <globs>` | 用于过滤 [skills](/notes/omp/skills/) 的逗号分隔 glob 模式（例如 `git-*,docker`）。 |
| `--skill <path>` | 加载发现范围之外的 skill 目录、`SKILL.md` 文件或 skills 根目录（可重复）；在 `--no-skills` 下也有效，并会替换同名的已发现 skill。 |
| `--only-mcp <names>` | 逗号分隔的 MCP 服务器名称；只加载这些，跳过其他所有已发现服务器。为本次运行覆盖 `mcp.allowedServers`；参见 [将会话限定到命名服务器](/notes/omp/mcp-config/#scoping-a-session-to-named-servers)。 |
| `--no-skills` | 禁用技能发现和加载。 |
| `--no-rules` | 禁用规则发现和加载。参见 [上下文文件](/notes/omp/context-files/)。 |
| `--no-context-files` | 为工作目录和每个 `--add-dir` 根目录禁用 [上下文文件](/notes/omp/context-files/)（`AGENTS.md`、`CLAUDE.md` 等）。子代理继承此设置。 |

#### 系统提示词

| 标志 | 描述 |
| ---- | ---- |
| `--system-prompt <text\|file>` | 纯文本系统提示词覆盖（默认：编码助手提示词）。参见 [系统提示词自定义](/notes/omp/system-prompt-customization/)。 |
| `--system-prompt-template <path>` | 严格将 `<path>` 作为系统提示词模板读取；与 `--system-prompt` 互斥。参见 [系统提示词自定义](/notes/omp/system-prompt-customization/)。 |
| `--agent-name <name>` | 规则 `agents` frontmatter 所匹配的代理名称（默认 `main`），以便独立的 `--mode rpc` 或 `-p` 进程可以加载限定到命名代理（如 `implementer`）的规则。仅改变规则作用域：工具、模型、提示词和主会话行为保持不变。 |
| `--append-system-prompt <text\|file>` | 将纯文本或文件内容追加到系统提示词。 |

#### 输出模式

| 标志 | 描述 |
| ---- | ---- |
| `--mode <mode>` | 输出/传输模式：`text`（默认）、`json`、`rpc`、`acp` 或 `rpc-ui`。参见 [输出模式](#output-modes---mode)。 |
| `--print`, `-p` | 非交互式处理提示词并退出。 |
| `--no-ui` | 配合 `rpc`/`rpc-ui`，使扩展以 headless 方式运行，同时不禁用 rpc-ui 工具 UI。 |

#### 信息

| 标志 | 描述 |
| ---- | ---- |
| `--help`, `-h` | 显示 `omp` 或某个子命令的帮助并退出。 |
| `--version`, `-v` | 打印已安装版本并退出。 |

### Headless / print 模式

`--print` / `-p` 以非交互方式运行 `omp`：处理提示词，将最后一条助手回复写入 stdout，然后退出而不进入 TUI。文本输出在轮次完成后才发出，而不是逐 token 发出；`Working...` 指示器写入 stderr。这是脚本和自动化的入口点。

```sh
# 打印答案并退出
omp -p "Summarize the changes in the last commit"

# 在打印文本中包含模型的思考块
omp -p --print-thoughts "Explain your reasoning for this refactor"

# 用于流水线的机器可读输出
omp -p --mode json "List every TODO in src/" > todos.json

# 通过 stdin 管道输入提示词
echo "review this diff" | omp -p
```

headless 运行的相关标志：

- `--print-thoughts` — 在打印的文本输出中包含思考块。
- `--mode json` — 发出结构化事件而不是渲染文本。
- `--no-title` — 跳过标题自动生成（也可用 `PI_NO_TITLE`）。
- `--max-time <duration>` — 限定运行时间。
- `--wait-async` — 即使 `async.printWake` 关闭，也为普通后台调用和子代理结果保持运行开启（见下文）。
- `--warn-cost <usd>` / `--max-cost <usd>` — 在达到花费时警告，或在达到后停止发送模型请求。

默认情况下，print 和 JSON 运行会为转入后台的普通命令和 eval 单元以及后台子代理保持开启。结果可能在同一会话中开始另一轮。文本模式打印最后一轮的答案。使用 `--max-time` 来限定无人值守运行的时长。

当 `async.printWake: false` 时，print 和 JSON 运行在提示词得到回答后即返回。慢速的 `bash` 和 `eval` 调用会留在前台，而不是按定时器转入后台。`--wait-async` 可为一次运行恢复默认行为。

当 shell 命令返回时，它留下的任何仍在运行的任务（例如 `cmd &` 或 `nohup cmd &`）会获得自己的 job ID。它们不会使非交互运行保持开启，但启用 `--wait-async` 时，给出有限 `timeout` 的任务会保持 print 运行，直到其完成且结果送达模型。如果需要任何其他任务的结果，请在回答前使用 `wait`。

交互会话在会话结束时停止未注册的后台工作，即使使用了 `nohup` 或 `disown`。Print、JSON、RPC 和 ACP 不执行此清理，也不提供 `o2ctl services`。仍在后台运行的 shell 内建命令在 omp 退出时结束。使用 bash 的 `name` 选项启动的命名服务，在 `launch.enabled` 开启时，在所有模式下都可用。

```sh
# 直接运行长命令并在同一会话中使用其结果
omp -p --max-time 2h "Run the integration suite and fix what fails"
```

`--mode json` 发出一个会话头，随后是以 JSON 行形式呈现的事件。增量的 `message_update` 事件省略完整的部分消息快照；完成的消息在 `message_end` 中到达，且不透明的 provider 重放负载会被省略。终端轮次失败在文本和 JSON 模式下都会产生非零退出状态。被 `--max-cost` 停止的运行以状态 `3` 退出：上限消息写入 stderr（JSON 模式下为 `cost-gate` 通知），且不打印答案。

#### 结构化输出（`--output-schema`）

`--output-schema <json|path>` 使 headless 运行（`-p`、管道 stdin 或 `--mode text|json`）以 `yield` 工具结束，其 `data` 会根据 schema 进行检查。交互式、`rpc`、`rpc-ui` 和 `acp` 启动会被拒绝，会打开会话选择器的启动也会被拒绝：请将会话 id 传给 `--resume`。在 `--no-tools` 下，运行保留 `--tools` 中指定的工具以及 `yield`；在需要 `yield` 时 `todo` 会被排除，除非 prewalk 声明它。运行启动的 `task` 子代理默认使用相同的 schema 和模式。

```sh
omp -p --no-tools --output-schema schema.json "Classify this change: $(git diff)" > result.json
```

- 文本模式只在 stdout 上以 JSON 形式打印结果和一个换行符；仅在退出状态为 `0` 时信任它。
- `--mode json` 不添加任何事件。结果是最后一个成功 `yield` 事件（`tool_execution_end`，`toolName: "yield"`、`isError: false` 且 `details.status: "success"`）的 `data`，仅在退出状态为 `0` 时有效。当该事件是一个 section（`type` 是列表）或没有携带 `data` 时，模型以分节方式作答：结果是这些分节的装配，只有文本模式会打印它。
- 未调用 `yield` 就停止的模型最多会收到三次提醒；最后一次会强制调用该工具。

| 状态 | 含义 |
| ---- | ---- |
| `0` | 已打印有效结果（在 `permissive` 模式下它仍可能违反 schema；stderr 会说明）。 |
| `1` | `--max-time` 停止了某个轮次或对后台任务的等待，某个轮次失败，或发生了有意停止（Esc、扩展的 `ctx.abort()`），与任何 print 运行一样；还包括有效结果之后的命令被拒绝或持久化失败，该结果仍会被打印。 |
| `2` | 用法错误，包括 schema 不可读或无效。 |
| `3` | `--max-cost` 停止了运行。 |
| `4` | 运行结束时没有有效结果，即使同时也发生了命令被拒绝或持久化失败：未能及时 `yield`、`yield` 带错误、结果不符合 schema（`permissive` 仅接受 `yield` 工具在重试后放行的内容）、`yield` 被之后的后台结果或之后的任何新输入（steer、follow-up）所取代且从未重新提交、模型的 `yield` 调用连续 6 次被拒绝、启动后未运行就结束（没有会话的裸 `--resume`、没有可导入会话的导入、被拒绝的移动），或在 `async.printWake` 关闭时运行仍有后台工作（任务、子代理或待处理结果）。 |

`plan.defaultOnStartup` 在 print 模式下会被忽略，因为没有计划审查 UI。无人值守的规划和实现请使用 `--plan-yolo`。

在 print 模式下，系统提示词会省略仅限 TUI 的指导（视觉效果、LaTeX/颜色格式、emoji 反应、人格）。

[advisor / watchdog](/notes/omp/advisor-watchdog/#headless-runs) 文档描述了启用 advisor 运行时 print 模式的处置语义。

### 输出模式（`--mode`）

| 模式 | 描述 |
| ---- | ---- |
| `text` | 渲染文本。省略 `--mode` 允许进入 TUI；显式指定 `--mode text` 会选择非交互文本输出。 |
| `json` | 用于 headless/机器消费的换行分隔 JSON 事件流；`-p` 可选。 |
| `rpc` | 通过 stdio 传输的行分隔 JSON 命令/响应/事件协议（不是 JSON-RPC 2.0）。参见 [RPC](/notes/omp/rpc/)。 |
| `rpc-ui` | 启用 UI 扩展事件的 RPC 传输。 |
| `acp` | 通过 stdio 运行的 Agent Client Protocol 服务器。等同于 [`acp`](#subcommands) 子命令；参见 [审批模式 → ACP 会话](/notes/omp/approval-mode/#acp-sessions)。 |

`--no-ui`（配合 `--mode rpc` 或 `--mode rpc-ui`）以 headless 方式运行扩展：`ctx.hasUI` 为 `false`，扩展对话框解析为默认值，扩展呈现更新被丢弃。在 `rpc-ui` 中，诸如 `ask` 的工具 UI 仍会发送 `extension_ui_request` 帧由宿主回答。宿主发起的 `login` UI 不受影响。参见 [RPC 启动](/notes/omp/rpc/#startup)。

## 子命令

运行 `omp <command> --help` 可查看每个命令自己的标志和示例。

| 命令 | 用途 | 另见 |
| ---- | ---- | ---- |
| `launch` | 启动编码会话（默认命令）。 | [Launch 标志](#launch-flags) |
| `acp` | 通过 stdio 以 ACP（Agent Client Protocol）服务器运行 omp。 | [审批模式](/notes/omp/approval-mode/#acp-sessions) |
| `auth-broker` | 管理 omp auth-broker（凭据保险库）。 | [auth broker / 网关](/notes/omp/auth-broker-gateway/) |
| `auth-gateway` | 运行 auth-gateway：由已配置 broker 支持的 HTTP 转发代理（`serve`），或用于父进程自带凭据的 stdin/stdout JSON 行（`stdio`）。 | [auth broker / 网关](/notes/omp/auth-broker-gateway/) |
| `agents` | 管理内置任务代理。 | [任务代理发现](/notes/omp/task-agent-discovery/) |
| `bench` | 对模型进行基准测试：在聊天、prefill、生成和提示词缓存负载上测量 TTFT/prefill 与解码吞吐量（含 p50/p95），并在实时仪表板中呈现（`--prefill-bytes` 设定合成 prefill 输入的大小）。`--detailed` 运行单用户、`--par` 路并行（聚合 tok/s 和扩展性）以及每个模型的 prefill 阶段。 | |
| `browser-relay` | 运行本地 CDP 中继，供 Eval 的浏览器 API 驱动你自己的 Chrome 标签页。 | [计算机使用](/notes/omp/computer-use/) |
| `cleanse` | 使用带权重的并行子代理检测并修复项目诊断问题。 | |
| `collab` | 列出活动中的本地 Collab 宿主而不暴露 URL；`collab link <instanceId\|pid>` 获取控制链接（`--view` 为仅查看）。 | [collab](/notes/omp/collab/) |
| `clip` | 将 `/record` 录像上传为 live.omp.sh 上的公开片段并打印其 URL。 | |
| `commit` | 生成提交信息并更新 changelog。 | |
| `completions` | 打印 shell 补全脚本（bash、zsh 或 fish）。 | |
| `compress` | 将文本文件改写为紧凑的提示词语体，并报告其舍弃的内容。 | |
| `config` | 管理配置设置。 | [配置用法](/notes/omp/config-usage/)、[设置](/notes/omp/settings/) |
| `debug` | 对运行中的 omp 会话进行性能分析（主线程和每个子代理 worker）、导出报告包，或通过 SIGUSR2 从另一个终端收集内存统计；结果落在 `~/.omp/reports`。只向声明了处理器的会话发信号（`~/.omp/debug/<pid>.ready`），并且需要目标主事件循环响应：卡死的主线程无法回答。 | |
| `dry-balance` | 在随机会话 id 上演练 OAuth 账户平衡。 | |
| `find` | 对实现文件和行范围进行语义搜索。 | |
| `gc` | 运行存储垃圾回收。 | |
| `grep` | 从 CLI 测试 grep 工具。（[`grep` 工具](/notes/omp/tools/grep/)是单独的代理工具。） | |
| `gallery` | 在确定性图库中预览工具、composer 和状态行渲染器。 | |
| `git` | 交互式全屏 git UI：分栏 diff 查看器、暂存侧边栏和提交 composer。 | |
| `grievances` | 查看、清理或推送上报的工具问题（auto-QA grievances）。 | |
| `if-bench` | 基准测试指令遵循和工作记忆：一个带猫叫指令、在提示词中移动的 glyph 数组操作缓存线程。 | |
| `images`, `img` | 检查、诊断、探测和清除图片发布后端。 | |
| `install` | 安装或链接扩展包（`plugin install` / `plugin link` 的别名）。 | [扩展](/notes/omp/extensions/) |
| `join` | 加入共享的 collab 会话（与 `/join` 相同）。 | [collab](/notes/omp/collab/) |
| `login` | 从终端登录模型 provider（`/login` 的对应命令）。 | |
| `models` | 列出、搜索和刷新可用模型。 | [models](/notes/omp/models/) |
| `plugin`, `plugins` | 管理插件（安装、卸载、列出等）。 | [扩展](/notes/omp/extensions/)、[marketplace](/notes/omp/marketplace/) |
| `play` | 在终端中回放 `/record` 录像；Space 暂停，`q` 退出。 | |
| `predict` | 比较各词补全引擎对提示词的实时 ghost text。 | |
| `ps` | 列出并控制由守护进程监管的后台进程（日志、停止、杀死、重启）。 | |
| `say` | 用本地 TTS 引擎合成文本并通过扬声器播放。 | [tts 工具](/notes/omp/tools/tts/) |
| `share` | 通过加密链接分享已保存的会话（与 `/share` 斜杠命令相同）。 | [会话操作](/notes/omp/session-operations-export-share-fork-resume/) |
| `setup` | 运行入门设置或为可选功能安装依赖。 | |
| `shell` | 交互式 shell 控制台。 | |
| `read` | 显示 read 工具对某路径、URL 或内部 URI 将返回的内容。（[`read` 工具](/notes/omp/tools/read/)是单独的代理工具。） | |
| `render` | 通过生产级转录管线绘制会话的整个线程（含重绘计时）。 | |
| `skill`, `skills` | 在 skills.omp.sh 上安装、搜索、发布和管理技能。 | [skills](/notes/omp/skills/) |
| `ssh` | 管理 SSH 主机配置。 | |
| `stats` | 查看使用统计。 | |
| `stream` | 将本地 OMP 会话屏幕和聊天广播到公开直播频道。 | |
| `update` | 检查并安装更新；`--canary`/`--stable` 切换发布通道。 | |
| `usage` | 显示每个已认证账户的 provider 使用限制，并标记临近过期的已保存重置；`usage clients` 按客户端细分 token 消耗（配合 `--days`），`usage invalidate` 丢弃缓存的报告，`usage accounts` 列出每个 OAuth 账户的 provider 和身份键（`task.agentAccountPools` 和 broker 账户池所采用的键；不含 token，支持 `--json`），而 `usage reset` 按 `<provider>/<credential id>` 列出每个 Codex 和 Claude 账户已保存的速率限制重置（`--json`、`--redact`），`usage reset <provider>/<credential id>` 会消费一次重置，也可从 auth-broker 客户端执行。 | [任务代理发现](/notes/omp/task-agent-discovery/#model-and-structured-output-precedence)、[已保存的重置](/notes/omp/settings/#saved-reset-auto-consumption) |
| `tiny-models` | 下载用于会话标题、记忆和词补全的微型本地模型。 | [本地模型](/notes/omp/local-models/) |
| `token` | 获取某 provider 的 API 密钥或 OAuth token。 | [secrets](/notes/omp/secrets/) |
| `toks` | 使用内置离线分词器统计文件或文本的 token 数。 | |
| `ttsr` | 检查和测试 Time-Traveling Stream Rules（TTSR）。（涵盖 CLI 命令；[TTSR 功能](/notes/omp/ttsr-injection-lifecycle/)另行文档化。） | |
| `worktree`, `wt` | 添加、列出或清除 git worktree；启用时使用 clone-first 行为。 | |
| `wm-bench` | 通过过滤和排序打乱顺序的韩文与中文姓名列表，估计可靠的工作记忆跨度。 | [工作记忆基准测试](#working-memory-benchmark) |
| `size-bench` | 通过不可压缩的 Wikidata 事实和公有领域文本记忆，估计模型参数量和参数记忆画像。 | [参数量基准测试](#parameter-size-benchmark) |
| `search`, `q`, `web-search` | 从 CLI 测试网页搜索 provider。 | [web_search 工具](/notes/omp/tools/web_search/) |

> `install`、`join`、`browser-relay`、`auth-gateway` 和 `tiny-models` 也可通过相关机制访问（`plugin` 命令、`/join` 斜杠命令等）。表中列出的是它们在 `packages/coding-agent/src/cli-commands.ts` 中的注册方式。

### 工作记忆基准测试

```bash
omp wm-bench opus:off sonnet:off --seed 42
```

每个模型或 effort 在全新请求中获得相同的带种子列表，从 `--start`（默认：8）开始翻倍，直到首次未通过或达到 `--max`（默认：6,000 个姓名），然后在最后一次通过和首次任务失败之间二分（`--refine`，默认：2 步）以缩小截止点。每个列表混合了以韩文（Hangul）书写的韩文姓名和以汉字（Hanzi）书写的中文姓名，形式为 `[N] Name`；任务只复制韩文条目，并按原始数字标签排序。

输出会报告估计的可靠工作记忆跨度（`~N` 项）、模型是通过直接注意力（`direct`）还是思维链（`CoT`）解决的、失败的集合匹配保真度或排序细分，以及该跨度相对于相同模式下已校准的开放权重参考模型所处的位置。Token 限制和 provider 错误报告下界（`≥N`），而不是测量的上截断值。`--json` 包含尝试过的 fixture、回复、跨度估计和 token 计数。

### 参数量基准测试

```bash
omp size-bench opus sonnet haiku
```

基于不可压缩的知识容量标度关系（Allen-Zhu & Li 2024；arXiv:2604.24827；arXiv:2605.29223），从两个确定性的、零评审的探针集估计总参数量：

1. **Wikidata 成立年份**（96 个探针，按 6 个 Wikipedia sitelink 层级分层，从全球知名的机构到 1–2 个 sitelink 的长尾实体）。
2. **公有领域文本记忆**（96 个独特的中段下一词探针，来自 16 部 Project Gutenberg 经典作品）。

默认禁用推理，因此分数衡量静态权重容量而非测试时计算（传入诸如 `opus:high` 的显式后缀即可覆盖）。校准曲线基于 30 个开放权重模型拟合（来自 7 个厂商的 3B–1T：综合 LOO $R^2 = 0.87$，中位折叠误差 1.41×；稠密 LOO $R^2 = 0.88$，100% 在 2× 以内）。除了估计的参数区间以及 dense/MoE 等效值之外，输出还报告认知拒绝收缩（将重度拒答者标记为下界，并给出不受拒答影响的逐字估计）、错误猜测的年份中位偏差、百科与逐字语料偏差，以及 `T1→T6` 频率层级召回曲线。使用 `--probes 48` 可进行更快的分层半程运行。

`__complete` 是供 shell 补全脚本使用的内部隐藏子命令。

### Worktree 克隆

启用 `worktree.clone` 时，`omp worktree add` 和其他 clone-first worktree 调用者会携带可重定位的被忽略缓存，例如 `node_modules`。包含 `pyvenv.cfg` 或 `CMakeCache.txt` 的目录不会被携带，即使它们嵌套配置或忽略自身。请在新 worktree 中重建 Python 环境和 CMake 构建树，使其绝对路径指向新检出目录。被排除目录内的已跟踪文件会从 Git 恢复；保留更改时，它们的实时源内容和暂存状态会被保留。

干净克隆还会在写入目标提交的树和索引之后，丢弃按目标提交自身的忽略规则属于未跟踪的已携带文件。目标忽略的缓存会保留，即使源没有忽略它们。嵌套仓库会保留，且不跟随符号链接。保留源的未提交更改时，会跳过这项目标忽略清理。

除此之外，所有被忽略的文件都会被携带，而不只是构建缓存：`.env` 文件、本地凭据、诸如 `key.properties` 的签名配置，以及编辑器或工具状态都会作为独立副本出现在新 worktree 中。这些副本不会跟随源检出之后的更改，而链接共享文件的 `post-checkout` hook 会发现常规文件已经存在。没有按路径的排除列表；设置 `worktree.clone: false` 可改为使用普通检出创建 worktree。
