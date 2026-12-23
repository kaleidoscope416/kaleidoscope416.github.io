---
title: "Stream：直播你的终端"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/stream'
published: true
---

`omp stream` 会将会话广播到 `live.omp.sh/<username>`——一个类似 Twitch 的页面，包含实时终端和聊天栏。观众看到的正是你终端显示的内容（已脱敏）；他们无法向会话输入内容。

Stream 独立于 [Collab](/notes/omp/collab/)。Collab 将会话本身（条目、事件、提示）复制给可以驱动 agent 的访客；Stream 则仅单向把渲染后的屏幕行发送给观众。

## 快速开始

直播需要一个 stencil.so 账号。在任意 omp 会话中用 `/login` → **Stencil（仅限邀请）** 登录一次；该凭证与其他登录凭证一起保存，并会自动刷新。为脚本和本地开发提供覆盖：`STENCIL_API_KEY=<token>` 覆盖已保存的凭证；`STENCIL_AUTH_URL` 改变登录基地址（`auth.stencil.so`），`STENCIL_BASE_URL` 则把 Stencil API（`api.stencil.so`）指向本地服务器。

你的 Stencil 用户名就是频道名。服务器从 bearer token 推导用户名，因此 `omp stream` 不接受频道参数。

在你工作的目录中：

```
omp stream --title "Refactoring the parser"
```

会输出

```
● live.omp.sh/your_username  "Refactoring the parser"
  waiting for sessions in /work/proj …
```

然后从另一个终端在相同目录中启动交互式 omp（可以启动任意多次）。在 `omp stream` 运行期间启动的每个交互式会话都会自动挂接，并在页脚显示 `● LIVE 3`（`3` = 当前观众数）。观众页面将每个会话显示为独立窗格；会话退出时对应窗格消失。在 streamer 中按 Ctrl-C 结束广播，所有已挂接会话的徽标会消失。

在 `omp stream` 启动之前已在运行的会话不会被挂接——请重启它们。

对于给定目录，只能有一个 `omp stream` 进程在监听，且服务器会拒绝同一频道的第二个 live host。如果远程连接断开，streamer 会重连并重放每个窗格当前的视口和有限的历史记录；它不会重放错过的聊天内容。

### Streamer 控制台

在终端中，`omp stream` 是一个全屏聊天控制台：顶部栏包含 live 徽标、频道、标题、你的 stencil.so 用户名、观众 URL、观众数量和已挂接的窗格；中间是聊天与事件日志；底部是输入行。

| 输入             | 效果                                                   |
| ---------------- | ------------------------------------------------------ |
| `<text>` + Enter | 以频道所有者的身份发送聊天消息                         |
| `/title <text>`  | 更改直播标题                                           |
| `/quit`、Ctrl-C  | 停止直播（会话脱离挂接，频道下线）                     |
| 上 / 下          | 召回之前发送的消息                                     |

`--no-tui`（或 stdout/stdin 不是 TTY）会退回为行日志模式，stdin 的每一行都是聊天内容（仍识别 `/title`；`/quit` 仅 TUI 可用）。两种控制台下 Ctrl-C 都会停止直播。

### 选项与设置

| 参数 / 设置             | 含义                                                                     |
| ----------------------- | ------------------------------------------------------------------------ |
| Channel                 | 你的 Stencil 用户名，由服务器从 bearer token 推导                         |
| `--title <text>`        | 直播标题（默认：目录名；最多 120 个字符）                                |
| `--server <url>`        | Stream 服务器基地址（默认：`stream.serverUrl`）                          |
| `--no-tui`              | 使用行日志控制台而非全屏聊天                                             |
| `STENCIL_API_KEY`       | Bearer token 覆盖；否则使用 `/login` 保存的 Stencil 凭证                 |
| `stream.serverUrl`      | 默认服务器，`https://live.omp.sh`                                        |
| `stream.redactPatterns` | 从每一行流式输出中额外遮蔽的正则表达式                                   |

## 离开本机的内容

屏幕流包含终端行和窗格元数据（标题和尺寸），不包含会话条目。聊天是独立的消息通道。会话进程：

1. 获取 TUI 刚绘制的行（滚动历史提交和实时视口）。
2. 清除除文本样式（SGR）和超链接（OSC 8）之外的所有转义序列；内联图片变为 `[image]`。
3. 对该行进行**脱敏**（见下文）。
4. 与上次发送的视口做差异比较，并发送行补丁——绝不把会话条目、提示、工具参数或文件内容作为数据发送。

行通过私有本地 Unix socket（权限 `0600`，位于每个目录的 omp 运行时目录下；Windows 上为命名管道）传到 `omp stream` 进程，后者把各会话复用到窗格中，并默认通过 WSS 向服务器转发 JSON 屏幕帧。自定义 `http`/`ws` 服务器使用未加密的 WS。服务器在内存中保存每个窗格的视口和最近 2000 条历史行，以便后来加入的观众获得快照；不会持久化任何内容。

### 脱敏

脱敏不可逆，且有意宁可多匹配。任何匹配都会把该连续片段替换为 `••••••`；包含匹配的行会以无样式方式发送。来源：

- 名称看起来像密钥的环境变量（`*_KEY`、`*_TOKEN`、`*_SECRET`、`*PASSWORD*`、……）的值，以及该目录 `.env` 文件中加载的所有值，不论变量名（至少 8 个字符）。
- `.omp/secrets.yml` 和 `~/.omp/agent/secrets.yml` 中的条目。
- 凭证形态（GitHub/GitLab/OpenAI/Anthropic/AWS/Slack/Stripe/npm/HF token、JWT、PEM 块、`Bearer …`）。厂商前缀匹配**不设**长度门槛，因此 token 在逐字符输入或流式传输的过程中就会被遮蔽。
- `NAME=value`、`NAME: value`、`"NAME": "value"`，其中 `NAME` 看起来像密钥——其值会被遮蔽（覆盖屏幕上的 `read .env` 和配置文件）。
- 连接 URL 中的密码（`scheme://user:password@host`）。
- `stream.redactPatterns`。

已知明文值也会按前缀匹配（6+ 个字符），因此部分输入的密钥在完整之前就会被遮蔽。

脱敏无法了解从未见过的密钥：从别处粘贴、且不符合任何形态也不属于配置值的 token 会显示出来。对于任何不寻常的内容，请使用 `stream.redactPatterns` 或 `secrets.yml`。在实时会话中编辑 `stream.redactPatterns` 会重载脱敏器并重绘其视口；但无法撤回已发送的行。聊天消息单独发送，不经过终端行脱敏。

## 录制

在任意交互式会话中执行 `/record`，会通过同一管线（规范化、脱敏后的行、视口补丁、滚动历史提交）把该会话的屏幕捕获到本地文件，而非 socket。不需要账号或 streamer，并且可与直播同时进行。录制期间页脚显示 `● REC`；再次执行 `/record` 停止录制并打印文件路径。

录制文件写入 `<tmpdir>/omp-recordings/<utc-time>-<session>.ompcast`，这是一个类似 asciicast 的 JSON Lines 文件：第一行为头部 `{"ompcast":1,"cols":…,"rows":…,"title":…,"createdAt":…}`，之后每个屏幕帧一行 `[ms, frame]`（`reset`、`history`、`resize`、`viewport`、`patch`）。

```
omp play                      # 最新的录制
omp play <file> -s 2 -i 1     # 2 倍速，暂停最多 1 秒
```

回放需要交互式终端，并在正常屏幕上运行：录制的视口占据终端底部，录制的滚动历史会滚入你终端的滚动历史中，因此回放结束后输出仍保留。Space 暂停/继续；`q`、Esc 或 Ctrl-C 退出。

### 片段

```
omp clip                                          # 最新的录制
omp clip <file> -t "Streaming the lexer" -d "…"   # 标题和描述
```

`omp clip` 使用与 `omp stream` 相同的 Stencil 凭证把录制上传到 `live.omp.sh`，并打印其页面 `live.omp.sh/c/<id>`。`--server <url>` 覆盖 `stream.serverUrl`；标题限制为 120 个字符，描述限制为 5000 个字符。页面会在直播查看器的终端窗格中播放片段，下方显示标题、描述和评论区；使用 Stencil 登录后观众可以评论，所有者可以编辑标题和描述。行在录制时已经脱敏；上传时不会从你的机器重新读取任何内容。

## 服务器

`live.omp.sh` 是一个小型 Go 服务（stencil `apps/live`）：频道目录（`GET /api/channels`、`GET /api/channels/<name>`）、首页预览（`GET /api/channels/<name>/preview`——第一个窗格的视口，绝不计为观众）、基于身份推导的 host socket（`/ws/host`）、观众 socket（`/ws/watch/<name>`）、带按观众限流的聊天，以及 Web UI（终端行使用由 `/fonts/` 提供的完整 Berkeley Mono Nerd Font 渲染）。线上协议结构位于 `@oh-my-pi/pi-wire/stream`。

Host 使用 stencil.so bearer 认证（host socket 上的 `Authorization: Bearer …`）；服务器通过签发者的 JWKS 验证它（`LIVE_ISSUER`、`LIVE_TOKEN_AUDIENCE`），或在本地开发时使用与 `STENCIL_API_KEY` 配对的静态 `LIVE_DEBUG_TOKENS` 列表。它直接从已认证的 Stencil 用户名推导每个 host 的频道，因此观众总能在 `live.omp.sh/<username>` 找到对应账号。观众保持匿名。
