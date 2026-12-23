---
title: "bash"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/bash'
published: true
---

> 在会话工作区中执行 shell 命令，可选 PTY、后台作业处理或受监督服务模式。

## 源码

- 入口：`packages/coding-agent/src/tools/bash.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/bash.md`
- 关键协作者：
  - `packages/coding-agent/src/tools/bash-interactive.ts` — PTY/TUI 执行路径。
  - `packages/coding-agent/src/tools/bash-interceptor.ts` — 拦截更适合用专用工具的 shell 模式。
  - `packages/coding-agent/src/internal-urls/url-filesystem.ts` — 为由 `scheme://` 路径提供支持的路由器后端 shell 文件系统。
  - `packages/coding-agent/src/tools/bash-pty-selection.ts` — `canUseInteractiveBashPty()` 决定一次调用是否可以使用本地 PTY 覆盖层。
  - `packages/coding-agent/src/tools/gh-cache-invalidation.ts` — 对会修改状态的 `gh issue`/`gh pr` 子命令，丢弃 `github-cache` 中的行。
  - `packages/coding-agent/src/tools/bash-worktree-rewrite.ts` — 可选的 `git worktree add` 克隆重写。
  - `packages/coding-agent/src/launch/services.ts` — 命名服务校验与 launch broker 调用。
  - `packages/coding-agent/src/exec/bash-executor.ts` — 非 PTY shell 执行。
  - `packages/coding-agent/src/tools/streaming-output.ts` — 流式缓冲区、截断、产物溢出。
  - `packages/coding-agent/src/tools/tool-timeouts.ts` — 超时钳制边界。
  - `packages/coding-agent/src/exec/settings.ts` — 默认拦截器规则。
  - `docs/bash-tool-runtime.md` — 更深入的执行器/运行时说明；作为 shell 会话内部实现的配套文档。

## 输入

| 字段      | 类型                                                               | 必需 | 描述                                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `command` | `string`                                                           | 是      | 要执行的 shell 命令文本。开头的 `cd <path> && ...`（或指向现有目录的 `cd <path>; ...`）会选择工作目录。                                                                                                                                                                                                                   |
| `timeout` | `number`                                                           | 否       | 超时，单位秒。默认 `300`。`0` 禁用截止时间，除非设置了正的 `tools.maxTimeout`，此时该值成为截止时间。非零值（包括默认值）会先被正的 `tools.maxTimeout` 限制上限，然后钳制到 `1..3600`。                                                                                                                                                       |
| `pty`     | `boolean`                                                          | 否       | 请求 PTY 模式。有限命令默认 `false`，命名服务默认 `true`。前台 PTY 需要 UI 且 `PI_NO_PTY !== "1"`；命名服务将此设置转发给 broker。                                                                                                                                         |
| `notify` | `string` | 否 | Rust 语法的正则表达式，匹配输出行。当作业在后台可见时，或来自命名服务时，报告匹配项。不会将命令转入后台。空白即未设置。 |
| `name` | `string` | 否 | 项目内唯一的受监督服务名称（1–48 个字母、数字、点、下划线或连字符；以字母或数字开头）。需要 `launch.enabled` 且 Bash 处于活动状态。复用仍在运行的名字会以新规格重启它。使用 `ready.timeout`，而不是命令超时。 |
| `ready`   | `{ log?: string; port?: number; host?: string; timeout?: number }` | 否       | 服务就绪要求非空的日志正则和/或整数 TCP 端口 `1..65535`；所有提供的条件都必须通过。主机默认为 `127.0.0.1`，超时默认为 30 秒（钳制到 `0.05..3600`）。没有 `name` 时，非空规格会被忽略并给出提示。                                                                    |

没有 `env` 输入。每个命令和命名服务还会获得 `PI_SESSION_ID`、`PI_SESSION_FILE`（transcript 的绝对路径，会话未持久化时为空）以及 `PI_TOOL_CALL_ID`（正在运行的 `bash` 调用的 id），这些在调用开始时读取；参见 [环境变量](/notes/omp/environment-variables/#set-for-session-commands)。命名服务在其他方面继承所配置的 shell 环境；把特定于命令的赋值放在 `command` 中。

在没有 `name`、`pty` 或客户端终端时，命令在嵌入式 bash 引擎中运行（bash 5.3 语义），即使 `shellPath` 指向 PowerShell 或其他外部 shell。`shellPath` 为命名服务、受支持的终端路由和交互式 `!` 命令选择外部 shell；bash 路径仍可为嵌入式会话提供环境和 rc 快照。要在普通工具调用中使用 PowerShell 语法，请显式调用 `pwsh -Command '...'`，并进行引用，使嵌入式 shell 保留 PowerShell 的 `$` 变量。

命名服务示例：

```json
{
  "command": "python3 -m http.server 8765",
  "name": "web",
  "ready": { "port": 8765 }
}
```

## 内建命令

嵌入式 shell 按以下顺序解析命令名：引擎自身的 bash 5.3 内建命令，然后是 pi 的 shell 工具，然后是 pi 的进程内实用工具，然后是挂载的工具命令，然后是 `PATH`。包含斜杠的名称永远不会是内建命令，并且 `type`/`command -v` 会将进程内实用工具报告为 shell 内建命令。

- 引擎内建命令是 bash 5.3 自带的：`alias`、`cd`、`command`、`coproc`、`declare`/`typeset`、`echo`、`eval`、`exec`、`export`、`fc`、`getopts`、`history`、`jobs`、`kill`、`let`、`local`、`mapfile`/`readarray`、`printf`、`pwd`、`read`、`readonly`、`set`、`shopt`、`source`、`test`、`times`、`trap`、`type`、`ulimit`、`umask`、`unset`、`wait`，以及内建命令表中的其余命令。`suspend` 被禁用（`suspend: not available in this shell`，状态 `1`）；`exec` 从不替换 pi 的进程，且其仅文件描述符形式（`exec 3>&1`、`exec >log`）只更改 shell 自身的描述符。`complete`、`compopt` 和 `bind` 被接受为空操作。
- pi 的 shell 工具在子 shell 中运行其操作数：`time`（带选项）、`timeout`（设置 `PI_DISABLE_TIMEOUT_BUILTIN` 时关闭）、`nohup`（设置 `PI_DISABLE_NOHUP_BUILTIN` 时关闭）、`setsid`（像 `nohup` 一样分离；`-f` 立即返回；设置 `PI_DISABLE_SETSID_BUILTIN` 时关闭）、`git`（当 `PI_SMART_GIT`/`PI_GIT_GUARD` 层开启时），以及运行命令行的实用工具（`direnv exec`、`entr`、`env`、`flock`、`ifne`、`watchexec`、`xargs`、`find -exec`、`fd -x`/`-X`/`-l`）。
- pi 的进程内实用工具替代匹配的外部二进制：`ast-grep`/`sg`、`awk`、`b2sum`、`base32`、`base64`、`basename`、`cat`、`chmod`、`cksum`、`cmp`、`column`、`combine`、`comm`、`cp`、`cut`、`date`、`dd`、`df`、`diff`、`dirname`、`du`、`errno`、`fd`、`file`、`find`、`fold`、`fswatch`、`grep`、`head`、`hostname`、`id`、`ifne`、`isutf8`、`jq`、`ln`、`ls`、`md5`、`md5sum`、`mkdir`、`mktemp`、`mv`、`nl`、`nproc`、`od`、`open`、`paste`、`printenv`、`readlink`、`realpath`、`rg`、`rm`、`rmdir`、`rsync`、`say`、`sd`、`sed`、`seq`、`sha1sum`、`sha224sum`、`sha256sum`、`sha384sum`、`sha512sum`、`shasum`、`sort`、`sponge`、`stat`、`strings`、`tac`、`tail`、`tar`、`tee`、`touch`、`tr`、`truncate`、`ts`、`uname`、`uniq`、`uptime`、`wc`、`which`、`whoami`、`xargs`、`xdg-open`、`yes`。`chmod`、`errno` 和 `id` 仅限 Unix；`tar` 需要 Unix 或 Windows 目标；`ast-grep`、`fd`、`find`、`grep`、`rg` 采用原生等待，因此取消会停止工作。
- pi 的进程内建命令是 `ps`、`top`、`sleep`、`pgrep`、`pkill`、`pidwait` 和 `lsof`（Linux、macOS、Windows）；它们缓冲输出并且从不被门控关闭。

当 `sleep`、`yes` 或 `timeout` 单独带 `&` 运行时，如果 `PATH` 上有同名可执行文件，就使用它。此时 `$!` 是真实的 OS pid。否则它仍是进程内作业。在 Windows 上，GNU 风格的调用不会被重定向到不兼容的 System32 程序。Shell 作业编号和 `$!` 与 `proc://` ID 不同：使用后者等待或取消子进程，即使该子进程是用 `nohup` 启动或后来被 disown 的。

`time` 后跟除单独 `-p` 之外的选项（`time -l cmd`、`time -v cmd`、`time -p -l cmd`）时，是 pi 的 `time` 实用工具而非 bash 的关键字，因为在 bash 中运行名为 `-l` 的命令会失败；`command time` 和 `env time` 也能到达它。它运行 `cmd`，然后将报告写到自己的 stderr，因此 `time -l cmd 2>&1 | grep 'maximum resident'` 可以读取它。`-l` 添加 macOS `/usr/bin/time -l` 的资源行（最大常驻集大小，以字节计；页面回收与缺页；块 I/O；上下文切换；在 macOS 上还有已退休指令、周期和峰值内存占用），`-p` 打印 POSIX 布局，`-v` 打印 GNU time 的详细报告（大小以 kbytes 计）。这些数字来自 `cmd` 等待的外部程序，包括其管道的各个阶段和嵌套 shell；进程内内建命令和函数仅计入 real time。它不支持的选项（`-o`、`-f`）会交给 `PATH` 上的 `time`。单独的 `time` 和 `time -p` 仍是 bash 的关键字，它在 shell 的 stderr 上报告管道的 real、user 和 system 时间。

对于受检查的字面编辑，使用 `sd -F --expect 3 -U 2 'oldName' 'newName' file.ts`。`--expect` 在应用任何 `-n` 限制之前，检查**每个输入**的匹配次数；计数不匹配会以非零退出，且不写入任何文件。`-U 2` 打印已应用的统一 diff，带两行上下文。没有更改则不打印任何内容；二进制更改会打印文件名通知。`-U` 需要文件操作数，且不能与 `--preview` 组合使用。

门控在会话启动时从环境中读取一次；除 `0`/`false` 外的非空值会启用一个门控。

| 变量                        | 效果                                                                     |
| ------------------------------- | -------------------------------------------------------------------------- |
| `PI_DISABLE_UUTILS_BUILTINS`    | 没有实用工具是内建命令；每个实用工具名称都解析为 `PATH` 上的二进制。 |
| `PI_DISABLE_UUTILS_DESTRUCTIVE` | `rm`、`mv`、`cp`、`ln`、`dd`、`rsync` 和 `tar` 解析为系统版本。  |
| `PI_DISABLE_RM_BUILTIN`         | `rm` 解析为系统版本。                                             |
| `PI_DISABLE_MV_BUILTIN`         | `mv` 解析为系统版本。                                             |
| `PI_DISABLE_TIMEOUT_BUILTIN`    | `timeout` 解析为系统版本。                                        |

路径（`/usr/bin/jq`）始终为那一个命令运行系统程序，即使实用工具已启用。捆绑的 `jq` 行为类似 jq 1.8.2；其差异列表见 [bash-tool-runtime.md](/notes/omp/bash-tool-runtime/)。

### 工具命令

作为会话命令挂载的工具（`isMountableAsToolCommand`）是嵌入式 shell 的一个命令，在引擎内建命令、pi 的 shell 工具和进程内实用工具之后、`PATH` 之前解析；shell 保留的名称永远不会作为命令挂载。`exec/tool-command-host.ts` 为一次运行安装会话的命令名，`exec/tool-cli.ts` 中的 `runToolCli()` 根据工具的 JSON schema 解析并运行每次调用：

- 顶层必需的标量/枚举字段按 schema 顺序作为位置参数；
- 每个字段也接受 `--flag value`（下划线变成连字符；嵌套字段为 `--a.b`）；
- 布尔字段是 `--flag` 或 `--no-flag`；
- 数组字段重复其标志；
- `-j` / `--json <JSON>` 合并原始对象；
- `@FILE` 和 `-` 合并 JSON 对象，或将其文本绑定到下一个位置参数（`-` 读取 stdin）；
- `--help` 打印由 schema 派生的用法。

用法错误退出 `2`；工具自身的失败退出 `1`。每次调用按调用顺序记录在结果的 `details.toolCommands` 上（部分结果和最终结果）。指明工具命令的行即使在客户端终端可用时也留在嵌入式引擎上，而 `pty: true` 会拒绝它（`<name> is a session tool command and cannot run in a PTY; run it without \`pty\`.`）。仅由工具命令组成的行——通过 `;`、`&&`、`||`、`|`、`|&` 或换行连接，且没有重定向、扩展或替换——通过外层 bash 审批门；每个工具运行时按其自身层级和 `tools.approval.<tool>` 策略审批。工具返回的图像块会以 kitty graphics 到达 shell 的 stdout，输出管道会将任何命令中的终端图形解码为附加图像以及 `Image saved: <path>` 链接行。

## 输出

该工具返回一个 `text` 内容块，以及可选的 `details` 和从终端图形解码得到的图像块。

- 成功，前台：
  - `content[0].text`：命令输出，或命令没有产生任何内容时的 `(no output)`。
  - `details.timeoutSeconds`：经过全局/按工具钳制后的有效正超时，或者当 `timeout: 0` 且未设置正的 `tools.maxTimeout` 时的 `details.timeoutDisabled: true`。
  - `details.requestedTimeoutSeconds`：当请求的/默认超时与有效超时不同时出现，包括禁用截止时间时的 `0`。
  - `details.wallTimeMs`：已完成的本地/客户端终端运行的经过墙钟毫秒数。
  - `details.terminalId`：当执行路由经客户端终端桥时出现在流式更新中；不在完成结果中保留。
  - `details.exitCode`：当命令以非零退出码完成时出现。
  - `details.timedOut: true`：出现在本地、PTY 和客户端终端超时结果上。
  - `details.meta.truncation`：当输出在内存中被截断时出现；完整输出溢出到产物时包含 `artifactId`。
  - `details.meta.minimized`：当 shell 最小化器的文本替换了输出时出现；`{ filter, inputBytes, outputBytes, artifactId }` 指定原生过滤器（被最小化的 `&&`/`;` 链用 `chain`）、原始与最小化字节数，以及保存原始捕获的 `bash-original` 产物。
  - 非零退出和超时会返回标记为 `isError` 的工具结果；确定的非零输出以 `[exit code <n>]` 结尾。
- 前台窗口之后命令仍在运行：
  - `content[0].text`：可选预览尾部与提示，然后是 `[backgrounded as <id>, deadline <n>s total; …]`——当 `timeout: 0` 未被正的 `tools.maxTimeout` 覆盖时为 `no deadline`，当 steer 或审批提示使其提前转入后台时在 id 后附 `(<reason>)`——以及不轮询指令（`packages/coding-agent/src/tools/details/bash.ts` 中的 `formatBackgroundNotice`），因此模型在等待结果之前能看到作业的截止时间。截止时间从作业开始计时，因此被自动转入后台的命令已经用掉了它的前台等待时间。
  - `details.async`：`{ state: "running", jobId, type: "bash" }`。
  - `read proc://` 列出拥有的作业和项目服务；`read proc://<id>` 检查状态/输出而不消耗结果交付；`content` 为空的 `write proc://<id>/kill` 取消作业。
- 成功，命名服务（`name`）：在 launch broker 下通过用户的 shell 执行 `command`，返回就绪、退出或就绪超时，以及状态和日志尾部。仍在运行的名字会以新规格停止并重启；退出通知仍会自动交付。`read proc://<name>` 检查状态/日志；`write proc://<name>` 发送 stdin（除非内容已以换行结尾，包括空内容，否则追加 Enter）；`write proc://<name>/kill` 停止它。`write proc://<name>/mode` 接受 `persist`、`session` 或 `detached`。
- `o2ctl services`（仅交互式宿主）管理命名服务或收养你有意转入后台的进程。参见 [bash-tool-runtime](/notes/omp/bash-tool-runtime/#o2ctl-services)。
- `o2ctl mcp`（嵌入式 shell，且会话有 MCP 时）：`mount <name> -- <command> [args]`（stdio；`--cwd`、`--env K=V`）、`mount <name> --url <url>`（`--transport http|sse`、`--header 'K: V'`、`--token T`），或 `mount <name> -`（从 stdin 读取 JSON 配置）会为本次会话连接服务器而不保存它；单独的 `mount <name>` 激活已配置但禁用的服务器。`--replace`、`--timeout <s>` 和 `--no-instructions` 适用于挂载。`unmount <name>`、`reconnect <name>`、`status <name>` 和 `list` 管理它们。参见 [bash-tool-runtime](/notes/omp/bash-tool-runtime/#o2ctl-mcp)。
- 后台进度 / 完成：
  - 通过 `onUpdate` / 异步作业管理器交付，而不是初始返回值。
  - 运行中的更新包含尾部文本和 `details.async.state: "running"`，仅在作业被视为转入后台之后。
  - 完成/失败更新携带最终文本和 `details.async.state: "completed" | "failed"`。非零退出或超时会被记录为失败的后台作业。
  - `async-result` 后续消息在一行内以命令命名作业（换行显示为 `\n`，中间超过 400 个字符的部分省略）：`Background job <id> (<command>) has completed.`，或在批次中为 `── Job <id> (<command>) ──`。
- 后台输出通知（`notify`）：
  - 当后台作业或命名服务运行时，每条匹配 `notify` 正则的输出行（stdout 和 stderr，按模型看到的合并形式）都会作为 `async-notify` 后续消息交付；在第一条之后 200 ms 内匹配的行会一起发出。通知以一个作业的命令和一个服务的名称来命名它，并说明它是否仍在运行。
  - 交付方式与结果相同：会话空闲时发起新轮次，否则在请求之间作为旁白，在阻塞的 `wait` 结束时（返回 `Wait interrupted by message.`，通知紧随其后）。
  - 作业的通知跟随其所有者。命名服务的匹配项在其所属会话连接时发送；离开期间打印的输出不会重放。
  - 当服务退出时，尚未发送的匹配项（包括未终止的最后一行）会立即发出，先于其退出通知，退出通知不携带输出。作业的匹配项会被丢弃，因为其结果携带输出；停止的服务或被取消的作业也是如此。
  - 通知消息的 `details.reports[]`：`{ id, type: "bash" | "service", pattern, lines, omitted, running, stopped }`；用于两个注入之间排队的单个源的批次会合并为一个条目。
- 失败：
  - 取消、缺少退出状态、校验失败以及被拦截的命令会抛出 `ToolError` / `ToolAbortError`；超时返回错误结果。

在模型看到 stdout 和 stderr 之前，它们会被合并。确定的非零退出码会以 `[exit code <n>]` 追加到返回的错误结果文本中。

## 命令策略与专用工具路由

三个设置可以在子进程启动之前拒绝或重定向 Bash 调用。它们用途不同，并在工具调用生命周期的特定时点运行：

| 设置                    | 用途                                             | 规则语法                                                                    | 匹配时的结果                                                                   |
| -------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `bashInterceptor.patterns` | 优先使用专用工具而非 Bash（快速正则）      | JavaScript 正则表达式、可选标志、目标 `tool` 和 `message`    | 在提示之前拒绝调用，并告诉模型改用 `tool`。          |
| `bash.patterns`            | 命令特定的执行策略                   | 带 `*` 通配符的字面文本以及 `approval: allow \| prompt \| deny`        | 允许调用（`write` 层级）、请求人工审批或拒绝调用。                |
| `toolInterceptor.rules`    | 跨工具正则和/或 `judge` 模型拦截  | `tools` glob、可选的 `suggestedTool`、正则 `pattern`、`question`、`message` | 在提示前拒绝调用并返回 `message`（以及可选的工具指引）。  |

### `bash.patterns`：权限策略

`bash.patterns` 用于那些必须被允许、由人确认或无论是否有其他工具可完成工作都必须拒绝的命令。规则按顺序匹配；第一条匹配规则胜出。每条规则有一个 `match` glob 和一个 `approval` 值，取 `allow`、`prompt` 或 `deny`。在匹配前，glob 和命令中的连续空白都会折叠为单个空格，因此 glob 中的换行匹配任何空白（`"*\n*"` 的行为类似 `"* *"`）。

```yaml
bash:
  patterns:
    - match: "git *"
      approval: allow
    - match: "curl *"
      approval: prompt
    - match: "rm -rf *"
      approval: deny
```

- `deny` 在 `BashTool.execute()` 运行之前停止调用，包括在 `yolo` 模式下。
- `prompt` 显示审批请求。只有被接受的请求才会进入 `BashTool.execute()`。
- 默认情况下，`allow` 可以降低简单命令的审批层级，但不能批准复合命令。例如 `match: "git *"` 不会批准 `git status && rm -rf build`。
- 当 `bash.allowCompoundCommands: true`（默认 `false`）且配置了 POSIX shell 时，字面 `&&` 链会按命令分别评估。每个段都需要一条 `allow` 规则才能允许整条链；未匹配的段保留正常的 exec 层级审批。段规则仍为首次匹配胜出，任何段或链范围的 deny 都优先，prompt 也会保留。扩展、其他 shell 操作符和关键命令模式不会获得 allow 绕过。
- `deny` 和 `prompt` 会检查完整命令和每个 shell 命令段（每段第一条匹配的限制，且跨段时 `deny` 优先于 `prompt`）。因此诸如 `match: "rm -rf *"` 的规则能捕获 `cd /tmp && rm -rf build` 和 `curl http://example.com; rm -rf build`，即使 `curl *` 匹配更早的 `prompt` 规则。`Settings.grantAuthority()` 中的操作符 `deny` 规则也优先于项目层规则。
- `bash.patterns` 和 `bashInterceptor.patterns` 都支持 [路径限定条目](/notes/omp/settings/#path-scoped-arrays)（`{ path, patterns: [...] }`），允许仓库特定的命令规则直接放在 `~/.omp/agent/config.yml` 中。
- 对于 `allow` 规则，只有变量名与 `bash.allowedEnvVars` 中的条目或规则的可选 `env: [...]` 列表完全匹配（不支持通配符）时，才会剥离开头的 `KEY=VALUE` 赋值。`deny` 和 `prompt` 规则会同时检查带和不带开头裸 `KEY=VALUE` 赋值的段，因此 `FOO=1 rm -rf build` 仍会命中 `match: "rm -rf *"`。诸如 `env FOO=1 rm -rf build` 的包装命令不会被解包。
- 仅由[工具命令](#tool-commands)组成的行不运行任何程序，因此 `bash.patterns`（以及关键命令模式）不会对它进行匹配：工具名之后的文本是该工具的参数。请改用 `tools.approval.<tool>` 来门控这些工具。将工具命令与其他命令混合的行会照常检查。
- 项目（`.omp/config.yml`）和 `--config` 叠加层的 `bash.patterns` 列表会被前置到全局 `config.yml` 列表之前，因此仓库本地规则扩展了你的全局策略而不替换它。

将此设置用于安全和用户控制。对于没有合适替代工具的命令仍然有用，例如破坏性删除、网络访问、部署脚本或项目特定脚本。

### `bashInterceptor.patterns`：专用工具路由

`bashInterceptor` 是一个可选的路由层（`bashInterceptor.enabled` 默认为 `false`）。它用于那些技术上有效的 Bash 命令，但通过可用的专用工具表达更好。每个模式是一个正则表达式，并包含该替代工具的名称以及展示给模型的说明。

```yaml
bashInterceptor:
  enabled: true
  patterns:
    - pattern: '^\s*(cat|head|tail)\s+'
      tool: read
      message: "Use the read tool instead; it handles binary files and provides better context."
    - pattern: '^\s*(grep|rg)\s+'
      tool: grep
      message: "Use the grep tool instead; it respects .gitignore and returns structured results."
```

拦截器规则仅在其 `tool` 在当前会话中可用时适用。如果 `read` 被禁用，针对 `read` 的 `cat` 规则不会阻止 Bash 调用。这使得拦截器是一种尽力而为的能力偏好，而不是执行安全边界。

内置默认规则将常见操作路由：`cat` 到 `read`、`rg` 到 `grep`、就地 `sed` 到 `edit`、shell 重定向到 `write`，以及未受管理的服务/监视器到命名 `bash` 服务模式。完整列表见 `packages/coding-agent/src/exec/settings.ts` 中的 `DEFAULT_BASH_INTERCEPTOR_RULES`。项目和 `--config` 叠加层的 `bashInterceptor.patterns` 条目会被前置到全局列表之前（当全局配置未设置 `bashInterceptor.patterns` 时为 `DEFAULT_BASH_INTERCEPTOR_RULES`）。仅包含路径限定条目的全局列表会将内置规则保留在其自身之后，因此前置到它上也会保留这些规则。

Perl 规则在解释器的前导开关中查找 `-i`，包括 `-lpi` 这样的簇。Perl 程序文本、脚本参数以及 `--` 之后的操作数不算作开关。

为了与现有自定义正则兼容，拦截器总是先检查完整的原始命令。然后检查由未引用且未转义的 `&&`、`||`、`;`、`|`、`&` 或换行分隔的原始扁平命令片段。它还会检查去掉前导环境变量赋值后的片段：

```bash
git add file && git commit -m "message"
GIT_AUTHOR_NAME=Dev git commit -m "message"
```

因此，像 `^\s*git\s+commit\b` 这样的锚定规则可以匹配两个示例中的 `git commit` 命令。通过未引用的 `|` 或 `|&` 消费另一命令 stdout 的阶段（例如 `printf 'x\n' | grep x` 中的 `grep x`）**不会**被视为拦截候选：它读取管道 stdin，而基于路径的专用工具无法提供这种输入，因此只匹配独立命令或第一阶段命令。管道后的空白行和仅含注释的续行会保留该上下文。被引用、转义和注释的文本不被视为命令。Heredoc、参数扩展、命令替换、反引号、分组和格式错误的引号仅保留完整命令检查；拦截器有意不试图成为完整的 shell 解析器。

### 评估顺序与交互

对于一次 `bash` 工具调用，`ExtensionToolWrapper`（`packages/coding-agent/src/extensibility/extensions/wrapper.ts`）和 `BashTool.approval`（`packages/coding-agent/src/tools/bash.ts`）按以下顺序评估拦截器、deny 和审批规则：

1. **预发出 `resolveApproval`（`deny` 短路）**：
   1. **`bashInterceptor.patterns`**（当 `bashInterceptor.enabled` 为 `true` 时）：测试原始命令以及去掉前导 `cd <dir> &&` 后的命令（当设置 `name` 时跳过 `tool: "bash"` 规则，并跳过其替代 `tool` 在会话中未激活的规则）。匹配会立即解析为 `policy: "deny"`（`source: "tool"`）。
   2. **`bash.patterns` 的 `deny` 规则**：评估操作符权限（`Settings.grantAuthority()`）和会话 `bash.patterns`（完整命令与复合段）。任何匹配的 `deny` 立即解析为 `policy: "deny"`。
   3. **用户按工具 `deny`**：`tools.approval.bash: deny` 解析为 `policy: "deny"`（`source: "user"`）。
2. **扩展 `tool_call` 处理器和预检规则**：扩展可以阻止执行，或将 `params` 重写为 `effectiveParams`。
3. **对 `effectiveParams` 的后发出 `resolveApproval`**：针对 `effectiveParams` 重新运行步骤 1，以防扩展处理器修改了命令，并检查 `tools.restrictedFolders`。任何 `deny` 立即抛出。
4. **`toolInterceptor.rules`（`pattern` + 批量 `judge` `question` 规则）**：当 `toolInterceptor.enabled` 为 `true` 时，对 `effectiveParams` 评估匹配 `"bash"` 的规则（在 ACP 会话中，也会在 `requestPermission` 之前检查原始输入）。如果调用已经在没有提示的情况下被允许（例如被 `bash.patterns` 的 `allow` 规则或活动会话授权匹配），则跳过 `whenPolicy: prompt` 的规则。存活的 `question` 规则使用 `pattern`（如果存在）作为 `0ms` 预过滤器，将其问题批量合并为一次 `judge` 模型请求，并在任何用户提示之前当 `P(yes) >= threshold`（默认 `0.7`）时拒绝。
5. **策略与层级解析**：如果未被拒绝或拦截，步骤 3 的非 deny 决定确定是否提示：
   1. **`tools.restrictedFolders`**：触及受限文件夹会强制按调用 `prompt`（`source: "restriction"`），覆盖模式、策略和缓存授权。
   2. **显式工具覆盖（`override: true`）**：`bash.patterns` 的 `prompt` 规则设置 `policy: "prompt"` 并在 `yolo` 模式下也强制提示，而 `CRITICAL_BASH_PATTERNS` 匹配设置 `override: true` 但不设置 `policy: "prompt"`，并在除 `yolo` 外的所有模式下强制 `prompt`。
   3. **显式用户策略（`tools.approval.bash`）**：`allow` 或 `prompt` 覆盖模式层级比较。
   4. **审批模式 vs. 层级**：`bash.patterns` 的 `allow` 匹配将调用的层级从 `exec` 降至 `write`（`policy: "allow"`）；未匹配的命令保持在 `exec` 层级，并与 `tools.approvalMode`（`yolo`、`write`、`always-ask`、`always-ask-cached`）比较。
6. **交互式用户审批提示**：仅在步骤 5 需要提示时显示（对于被 `bashInterceptor`、`bash.patterns` `deny`、`tools.approval.bash: deny` 或 `toolInterceptor` 拒绝的调用从不显示）。
7. **`BashTool.#execute` 运行时守卫**：作为针对直接调用者的纵深防御，重新检查 `bashInterceptor`，并在 shell 引擎中执行 `bash.gitGuard`。

按期望结果选择设置：

- 当问题在于**命令是否可执行**（`allow`、`prompt`、`deny`）时，使用 `bash.patterns`。
- 当问题在于**模型应改用哪个工具或模式**时，使用 `bashInterceptor.patterns`（快速正则）或 `toolInterceptor.rules`（跨工具的正则 + `judge` 问题）。

## 流程

1. `packages/coding-agent/src/tools/bash.ts` 中的 `BashTool.execute()` 读取 `command`。`name` 选择受监督服务模式（通过用户的 shell 和 launch broker）；普通 Bash 执行将 `timeout` 默认为 `300`。
2. 它将前导 `cd <path> && ...` 提升为工作目录，并从 `command` 中剥离该前缀。
3. 非空白 `notify` 订阅输出，而不是后台执行。无效正则或不可用的通知通道会在执行前失败。
4. 如果 `bashInterceptor.enabled` 开启，`checkBashInterception()` 针对原始命令和去掉 `cd` 的命令运行。对于每种形式，配置的正则仍先检查完整输入，然后检查由未引用/未转义的 `&&`、`||`、`;`、`|`、`|&`、`&` 或换行分隔的每个扁平命令（排除从 `|` 或 `|&` 消费管道 stdin 的阶段，包括跨越空白/注释续行的情况），然后检查去掉前导 `NAME=value` 赋值的片段版本。匹配的已启用规则会在执行前抛出。
5. 当 `worktree.clone` 启用时，被识别的字面 `git worktree add` 命令会被重写为基于克隆的 worktree 辅助程序。随后运行 GitHub 缓存失效。每次运行都会将一个 `InternalUrlFilesystem` 注入原生 shell，使 `scheme://` 路径在操作时解析。
6. 提升的宿主目录相对 `session.cwd` 解析，并由 `fs.stat()` 验证其为目录；URL 目录通过 URL 文件系统检查并原样交给 shell（服务和 PTY 模式拒绝它）。
7. 命名服务在有限命令超时处理之前分派，将 PTY 默认为 `true`，并仅将 `ready.timeout` 用于就绪。`notify` 正则会随服务的启动规格传递：broker 将服务的输出馈送给与作业相同的 `OutputNotifier`，并将每个批次作为 `daemon-notify` 事件发送到所有者的连接（`packages/coding-agent/src/launch/broker.ts`），`services.ts` 将其排队到所属会话。对于有限命令，`timeout: 0` 禁用截止时间；否则 `clampTimeout("bash", requestedTimeoutSec, tools.maxTimeout)` 应用正的全局上限，然后应用 `TOOL_TIMEOUTS.bash`（`min: 1`、`max: 3600`）。钳制会添加一行提示。截止时间是原生 `ShellDeadline`，当工具命令等待用户裁决（`propose`，通过 `AgentToolContext.awaitingVerdict`）时暂停，并以剩余时间恢复，因此用户的时间从不计入运行。
8. 执行路径分支：
   1. 嵌入式非 PTY 命令在前台运行。若有空槽，超过前台窗口（60 秒或其截止时间前 1 秒，以先到者为准）的命令会返回其运行中作业 ID。Steering 或审批提示可以提前暴露同一作业。等待裁决会暂停命令截止时间。
   2. 在命令结束时，每个存活的 `&` 单元无论根退出码如何都会获得自己的 ID。这也适用于被计时器提升的命令以及已发布的复合作业的结束时刻。当作业槽已满时，普通命令仍可内联运行，但启动另一个 shell 作业会在 Bash 中失败。
   3. 非 PTY 客户端终端桥，当会话声明终端能力且 `pty` 为 false 时 -> 创建远程终端，流式传输/轮询当前输出，并在完成后释放终端。
   4. 否则运行前台执行。
9. 无客户端终端的前台非 PTY 从 `packages/coding-agent/src/exec/bash-executor.ts` 调用 `executeBash()`；该路径自行执行 direnv/devenv 预检。
10. 前台 PTY 和客户端终端路径在分派前于 `BashTool` 中运行相同的 direnv 预检。当 `bash.direnv: "auto"`（默认值）时，允许的 `.envrc` 可以将环境更改合并到命令中；`"off"` 禁用此功能。`bash.direnvLoadTimeoutMs` 默认为 `30_000`，正的命令超时也会限制预检。
11. 当 `session.allocateOutputArtifact` 可用时，本地非 PTY 和 PTY 路径会先分配输出产物。产物路径/id 被传入接收器，以便大输出溢出到磁盘。
12. `executeBash()` 加载 shell 设置、可选 shell 快照和 shell 最小化器设置，然后通过持久原生 `Shell` 会话或一次性 `executeShell()` 运行。`docs/bash-tool-runtime.md` 详细介绍了该路径。
13. `runInteractiveBashPty()` 创建 `PtySession`，覆盖由 xterm 支持的控制台 UI，将用户按键输入转发到 PTY，通过 `OutputSink` 捕获输出，并在关闭/释放时杀死 PTY。
14. 客户端终端桥模式调用 `session.getClientBridge().createTerminal(...)`，发出 `terminalId` 更新，轮询输出直到退出/超时/中止，仅当退出码缺失时将信号退出映射为 `128` 加信号编号（SIGTERM 得到 `143`）（提供的退出码会保留，OS 表不包含的信号名只给出 `128`），并在 `finally` 中释放句柄。
15. 完成时，`#buildCompletedResult()` 在需要时格式化 `(no output)`，附加来自输出摘要的截断元数据，追加墙钟时间/超时/退出提示，并在返回前重新检查未完成状态。
16. 本地、PTY 和客户端终端超时结果成为带 `details.timedOut` 的 `isError` 结果。客户端终端分配/轮询与截止时间竞争；超时时，迟到的分配会被清理，或在有界最终输出读取之前杀死活动终端。取消和缺少退出状态仍会抛出。

## 模式 / 变体

1. 前台非 PTY 本地
   - 没有客户端终端桥时的默认路径。
   - 使用 `executeBash()`。
   - 通过 `streamTailUpdates()` 和 `TailBuffer(DEFAULT_MAX_BYTES)` 流式发送仅尾部更新。
2. 前台非 PTY 客户端终端
   - 当 `session.getClientBridge()?.capabilities.terminal` 为 true、`createTerminal` 存在且 `pty` 为 false 时使用。
   - 通过轮询更新流式发送当前终端输出，带 `details.terminalId`。
   - 强制执行相同的超时和中止行为，然后释放终端句柄。
3. 前台 PTY
   - 需要 `pty: true`、UI 上下文和 `PI_NO_PTY !== "1"`。
   - 使用 `runInteractiveBashPty()` 和 `PtySession` 覆盖层。
   - 支持交互式输入；`Esc` 从覆盖层杀死会话。
   - 当程序等待按键时，运行会显示为阻塞在用户处（标题 `!`，OSC 7501 `blocked`），并且每次新的等待都会发送 `Console waiting for input` 终端通知，除非 `pty.notify` 为 `off` 或最近 10 秒内向控制台发送过按键。`PtySession.awaitsInput()` 决定：在 Unix 上始终当终端回显关闭（密码提示、全屏程序）时；在 Linux 上，还当终端上有前台进程阻塞在 `read` 中（`/proc/<pid>/syscall`）时。在无法判断的情况下（macOS 和 Windows 的行提示、Linux 上无法检查的 setuid 进程），光标位于文本后且输出静默 2 秒即视为提示。
4. Shell 子进程（`&`，包括 `nohup cmd &` 和被 disown 的作业）
   - 启动调用返回自己的输出和退出状态，随后是 `proc://` ID 和截止时间列表。`details.backgroundJobs` 包含描述符。在调用返回之前已结束的作业不会发布。
   - 如果省略超时，子进程在运行持有之外被观察，除正的 `tools.maxTimeout` 外没有截止时间。正超时共享命令的绝对截止时间。严格子代理作用域中的未命名命令必须有界；默认值为 300 秒。其他子代理可以将其运行中的作业交给父代理。
5. 自动转入后台的非 PTY 作业
   - 需要无 PTY/客户端终端且有可用作业槽。没有 `async.printWake` 的 print/JSON 会保持普通命令内联；显式 `&` 仍有效。
   - 像前台受管理作业一样启动，然后在超过等待窗口时转入后台；在容量已满时，Bash 回退到直接前台执行。
6. 命名受监督服务
   - 需要 `launch.enabled` 和活动 Bash 工具。使用 `ready.timeout` 作为启动预算；服务没有命令超时。
   - `notify` 在服务运行时报告其匹配输出，每次启动最多 30 条通知；再次启动会重新武装。由较旧 omp 留下的运行中 broker 会启动服务并忽略正则；结果随后显示 `Ignored notify: …` 而不是确认它。
   - 通过 launch broker 运行，带项目唯一的 `name`、配置的 shell 环境加会话身份、PTY 默认 `true`，以及可选就绪条件。复用仍在运行的名字会以新规格重启它。
   - 就绪等待所有提供的日志/端口条件、服务退出或超时。`ready.log` 是作用于累积输出的 Unicode 多行正则：`^` 和 `$` 匹配行边界，包括在早先启动输出之后，匹配可以跨越输出块。`$` 也匹配到目前为止已接收输出的末尾，因此锚定模式可以匹配服务尚未写完的行（这使得没有尾随换行的提示能够匹配）。用 `read proc://<name>` 检查。
7. 被拦截命令
   - 不创建子进程。
   - 返回 `ToolError`，指引模型使用专用工具或命名服务模式。

## 副作用

- 文件系统
  - 用 `fs.stat()` 验证提升的工作目录。
  - 可能分配并写入产物文件，用于完整本地输出（`bash`）和最小化器保留的原始输出（`bash-original`）。
  - `scheme://` 路径由 `InternalUrlFilesystem` 按操作提供服务：文件支持的 scheme 重定向到其支持文件（仅对 `local://` 等可变文件写入 scheme 可写，且需在批准的层级内）；渲染资源为只读；`realpath`/`readlink` 打印文件支持 URL 的物理支持路径。
  - 重定向到由处理器写入的 URL（`: > proc://<id>/kill`、`echo hi > agent://<id>`、`cfg://`、`ssh://`、…）会打开只写句柄；在关闭时其字节（仅 UTF-8）作为一次写入到达该 scheme 的处理器，与 `write` 工具相同。处理器的回答（或拒绝原因）作为提示追加到结果中；拒绝还会使关闭失败，因此命令以非零退出。追加（`>>`）会被拒绝，除了不持有内容的 `proc://` 和 `agent://` 通道，因为处理器写入会替换其目标。
- 子进程 / 原生绑定 / 客户端终端
  - 非 PTY 本地执行通过 `@oh-my-pi/pi-natives`（`Shell.run()` 或 `executeShell()`）使用原生 shell 执行。
  - PTY 使用原生 `PtySession.start()`。
  - 客户端终端模式将进程执行委托给已连接的客户端终端能力。
  - 命名服务在项目作用域的 launch broker 中运行，并为 `proc://` 保留日志/状态。
- 会话状态
  - 读取作业槽上限、拦截器、direnv、全局超时上限、工具可用性和 shell 配置。
  - 为显式/自动后台运行向 `session.asyncJobManager` 注册作业。
  - 使用会话 ID 在会话之间隔离 shell 状态。
  - 使用 `session.allocateOutputArtifact()` 生成溢出文件。
  - 当命令包含会修改状态的 `gh issue`/`gh pr` 子命令时，在执行前使 `github-cache` 行失效，以便后续 `issue://`/`pr://` 读取看到变更后的状态（`invalidateGithubCacheForBashCommand`）。
- 用户可见提示 / 交互式 UI
  - PTY 模式打开标题为 `Console` 的 TUI 覆盖层，并将输入转发到 PTY。
  - 后台子进程有独立 ID。`wait` 返回所需结果；快速无人值守的成功结果仍可用，且不会发起轮次。
- 后台工作 / 取消
  - 被计时器提升的命令保留其原始截止时间。`write proc://<child-id>/kill` 只针对该子进程的树，包括 `nohup` 进程，而不停止其兄弟进程。
  - 取消会中止原生运行；PTY 覆盖层关闭也会杀死 PTY。
  - 交互式未注册作业可跨轮次存活，但不跨会话结束。交互式宿主要提醒所有者有未报告的残留，并在会话结束时终止拥有的、未注册的进程，包括 `nohup`。命名服务使用其自己的租约/持久化策略。非交互式宿主不会发出残留提醒，也不会在断开时杀死子进程。外部进程可能继续；嵌入式引擎内仍在运行的内建进程会随 omp 退出而结束。除非运行等待（`-p --wait-async`），否则子进程不会阻止非交互式最终回答；在这种情况下，有限超时的子进程会阻止：如果其结果重要，否则请在回答前 `wait`。

## 限制与上限

- 默认超时：`300s`（`packages/coding-agent/src/tools/tool-timeouts.ts` 中的 `TOOL_TIMEOUTS.bash.default`）。
- `timeout: 0` 禁用命令截止时间；正的 `tools.maxTimeout` 会改为限制它。
- 正超时钳制：`tools.maxTimeout` 是可选全局上限（`0` 表示无全局上限），然后是 Bash 的 `1..3600s` 范围。
- 前台窗口：Bash 和 eval 均为 60 秒；有有限截止时间时，最多 `max(0, timeoutMs - 1000)`。
- 非 PTY 工具执行将其正超时传递给拥有截止时间强制执行的原生运行。宿主端看门狗等待 `max(1_000, timeoutMs) + 5_000ms` 以完成原生取消/输出排空；如果它胜出，结果会警告输出可能不完整，并隔离持久会话。`timeout: 0` 既不启用截止时间也不启用看门狗（`packages/coding-agent/src/exec/bash-executor.ts`）。
- 流式更新尾部上限：`50 * 1024` 字节（`packages/coding-agent/src/tools/streaming-output.ts` 中的 `DEFAULT_MAX_BYTES`）。本地执行器的结果接收器默认使用相同的字节预算，并在滚动尾部旁边保留初始头部窗口（`tools.artifactHeadBytes`，默认 20 KiB）；将该设置设为 `0` 则仅保留尾部。
- 结果后处理使用 `tools.artifactSpillThreshold`（默认 50 KiB）和头/尾窗口（均默认 20 KiB）。最终 Bash 边界还应用溢出阈值加 2 KiB 的提示余量。`tools.outputMaxColumns` 默认为流式输出每行 768 字节的上限。
- `executeBash()` 中的流式回调节流：启用流式传输时 `onChunk` 调用之间为 `50ms`。
- `notify`（`packages/coding-agent/src/async/notify.ts`）：200 ms 批处理窗口；每条通知 50 行，每行截断为 400 个字符，更多匹配仅计数；空行永不匹配。作业可以快速连续发送 30 条通知，并每 20 秒恢复一条，随着其截止时间结束；没有截止时间的服务每次启动获得 30 条且不恢复。用掉最后一条的通知被标记为 `stopped`，之后不再报告任何匹配，而进程继续运行。再次启动服务会重新武装它。
- TUI 折叠预览：在 agent UI 中内联渲染时为 10 个视觉行（`DEFAULT_TERMINAL_PREVIEW_LINES`）；这是渲染器上限，不是工具输出上限。

## 错误

- 输入校验：
  - 严格 worker 作用域中的显式无界未命名命令会在执行前被拒绝，除非有正的管理员上限提供截止时间。
  - 无效 `notify` 正则 -> `ToolError("Invalid notify regex: ...")`；无法接收通知的会话（advisors、没有作业用 `openAsyncNotify` 或服务用 `queueServiceNotify` 的 SDK 工具会话）-> `ToolError("notify is unavailable in this session.")`。两者都不会启动命令。
  - 缺失/错误的提升 `cd` 目录 -> `ToolError("Working directory does not exist: ...")` 或 `ToolError("Working directory is not a directory: ...")`。
- 拦截器：
  - 匹配的命令 -> `ToolError`，内容为 `Blocked: <rule.message>` 和原始命令。
  - 无效拦截器正则会被 `compileRules()` 静默跳过。
- 内部 URL 文件系统：
  - 失败会在命令内以 errno 结果呈现：缺失条目 `ENOENT`，写入不可变 scheme、对处理器拥有的 scheme 进行非写入变更（`rm`、`mkdir`、…）`EROFS`，向仅替换的处理器 URL 追加以及非 UTF-8 处理器载荷 `EINVAL`，高于批准层级的 scheme `EACCES`，跨 scheme 重命名/链接 `EXDEV`，包含关系逃逸 `EACCES`。在 URL 工作目录中启动的外部程序会失败，而不是在宿主上运行。
- 执行：
  - 非零退出 -> 返回的工具结果被标记为 `isError`，带 `details.exitCode` 和以 `[exit code <n>]` 结尾的文本。
  - 缺少退出码 -> 抛出带 `[missing exit status]` 的 `ToolError`。
  - 超时 -> 本地、PTY 和客户端终端执行返回带 `details.timedOut: true` 和超时提示的 `isError` 结果。受管理的后台执行将其记录为失败作业。
  - 用户中止 -> 当调用者信号被中止时抛出 `ToolAbortError`。
- `saveBashOriginalArtifact()` 中的产物分配/保存失败不会使命令失败。接收器产物失败也允许执行继续，但会返回 `artifactError` 元数据和不完整捕获提示，而不是将不完整产物宣称为完整输出。

## 注释

- `BashTool` 上设置了 `strict = true`；一条助手消息的每次调用都会立即开始。运行前，非 pty 调用会等待该批次中较早的写入，但不等待较早的读取或命令，而 `pty: true` 调用会接管终端 UI，并等待所有较早调用；因此一条消息中的多个非 pty bash 调用会并行运行。当并行调用在同一 shell 会话键上重叠时，第一个拥有持久 `Shell`；其余在一个个一次性 fork 中运行，它们结束时 shell 状态会回传到持久 `Shell`（见 `bash-executor.ts` 中的 `shellSessionsInUse` 和 `Shell.adopt()`）。
- 裸 `skill://<name>` 是用于 shell 操作的技能目录；其说明为 `skill://<name>/SKILL.md`。
- `checkBashInterception()` 仅在匹配规则的 `tool` 名称出现在 `ctx.toolNames` 中时阻止；缺失的工具会禁用其对应规则。
- 拦截器配置语法不变。它处理常见扁平命令列表，而不是完整 shell 解析：heredoc、参数扩展、命令替换、反引号、分组和格式错误的引号只接收现有的整输入检查。这是朝专用工具的尽力而为路由，不是安全边界。
- `bash.direnv` 默认为 `"auto"` 并遵循 direnv 的允许列表；未允许的 `.envrc` 不会被执行。将其设为 `"off"` 以绕过预检。`bash.direnvLoadTimeoutMs` 控制冷加载预算。
- 默认拦截器规则来自 `packages/coding-agent/src/exec/settings.ts` 中的 `DEFAULT_BASH_INTERCEPTOR_RULES`：
  - `cat|head|tail|less|more` -> `read`（不是把 stdout 发送到文件或读取 heredoc 的 `cat`，例如 `cat > f` 或 `cat 2>err > f`）
  - `grep|rg|ripgrep|ag|ack` -> `grep`
  - 带名称/类型/glob 标志的 `find|fd|locate` -> `glob`
  - `sed -i`、`perl -i`、`awk -i inplace` -> `edit`
  - stdout 指向文件的 `echo|printf|cat`（`echo x > f`、`cat > f`、`cat 2>err > f`、`cat <<EOF > f`）-> `write`；其他 fd 的重定向（`2>err.log`）、fd 复制、`/dev` 汇以及 `;`、`&&`、`|` 或换行后的重定向不算
- PTY 模式在非 UI 上下文和 `PI_NO_PTY=1` 时被忽略（由 `canUseInteractiveBashPty()` 门控）；工具回退到非 PTY 执行并追加 `[pty unavailable; ran without]` 提示。
- 非 PTY 运行通过 `buildNonInteractiveEnv()` 叠加 `NON_INTERACTIVE_ENV`；PTY 运行则获得 shell 生成环境（`getShellConfig().env`）减去 `GIT_EDITOR`、`GPG_TTY`、`CI` 和 `NO_COLOR`，然后 `TERM=xterm-256color`，然后任何 direnv 提供的值，后者胜出。
- 当 shell 最小化器在 `executeBash()` 内重写输出时，可见输出会被最小化文本替换，并且如果 `onMinimizedSave` 持久化了原始文本，可能会追加 `[raw output: local://<id>.log]` 页脚。
- 对于非工具特定的执行器内部实现——shell 会话复用键、快照、前缀处理和原生超时行为——参见 `docs/bash-tool-runtime.md`。
