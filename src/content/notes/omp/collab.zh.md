---
title: "Collab：实时会话共享"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/collab'
published: true
---

`/collab` 与其他 omp 实例实时共享你正在运行的会话。访客在自己的 TUI 中原生渲染**同一个会话**——流式 assistant 文本、工具调用卡片、页脚状态（cwd、模型、上下文 %、成本）、ctrl+o 展开、`/dump`——无需终端镜像。访客可以提示并中断 agent；宿主机器运行 agent 及所有工具。

## 快速开始

宿主：

```
/collab
```

打印

```
Collab session started!
 • Join from another terminal: omp join "mgAYTZwEnpRQtca0CTgn-Q.gdJUbTovD94ofDaa8YvhY0-ty16w4fn8PgB6PLnoA30"
 • or any web browser: my.omp.sh/#mgAYTZwEnpRQtca0CTgn-Q.gdJUbTovD94ofDaa8YvhY0-ty16w4fn8PgB6PLnoA30
```

浏览器行可点击加入（指向完整 `https://` 深链接的 OSC 8 超链接）：中继在 `/` 提供 Web 访客客户端，room id + key 位于 URL 片段中。从另一个 omp（任意目录、任意机器）出发，两种形式都可用：

运行 `/collab` 或 `/collab view` 会启动或显示当前的活动托管会话，渲染终端/浏览器加入链接以及浏览器 URL 的二维码。`/collab` 请求控制权限：如果活动房间以只读方式启动，则会替换该房间。`/collab view` 复用任一权限级别，并且只打印只读链接。

```
/join my.omp.sh/#mgAYTZwEnpRQtca0CTgn-Q.gdJU…
```

访客之前的会话会在 `/leave` 时（或宿主停止时）恢复。

### 命令

| 命令                   | 作用                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------- |
| `/collab`              | 启动完全控制共享；复用控制房间或替换只读房间                                            |
| `/collab <relay>`      | 通过特定中继启动共享（`relay.example.com`、`ws://localhost:7475`）                       |
| `/collab view [relay]` | 启动只读共享，或打印现有房间的只读链接/二维码                                           |
| `/collab status`       | 显示链接 + 参与者                                                                       |
| `/collab stop`         | 停止共享                                                                                |
| `/collab list`         | 列出所有活动的本地 Collab 宿主（不含链接）                                              |
| `/join <link>`         | 以访客身份加入共享会话                                                                  |
| `/leave`               | 离开（访客）或停止共享（宿主）                                                          |

也接受 `/collab start [relay]`。当可复用房间处于活动状态时传入中继，不会将该房间迁移到另一个中继；要先停止它才能更改中继。

### 自动共享每个会话

显式的 `/collab stop` 和 `/leave` 也会取消已由会话转换排队的任何替换。之后不同的会话变化仍遵循已保存的自动启动策略。访客可以回答启动对话框，但在外层启动——包括设置 UI 和对话记录重放——成功完成之前，不能提示、中断或控制 agent。

专用加入保留会话变化观察：加入失败会立即回到已保存的自动启动策略；`/leave` 或宿主断开连接会为本地会话及其后续替换恢复自动托管。远程副本重新同步绝不会启动本地宿主。

显式的 `omp join <link>` 启动优先于自动启动：它初始化为访客，不发布临时本地宿主，并保持已保存的自动启动设置不变。如果安装宿主后交互式启动失败，则会在终端清理之前关闭并撤回该房间，然后重新抛出启动错误。

将 `collab.autoStart` 设置为 `view` 或 `control` 后，每个交互式会话会在启动时通过 `collab.relayUrl` 自动托管自身，无需运行 `/collab`。房间会在扩展的 `session_start` 钩子运行之前创建——扩展在启动时询问的问题会被保留并投递给第一位加入的写入者——并且中继连接在后台进行，因此缓慢或无法访问的中继绝不会延迟提示（失败会以暗色状态行显示）。访客可以加入自动启动的房间并立即回答启动问题，但——与本地 composer 类似，其 Enter 键也因同样原因被门控——在启动完成之前，他们不能提示、中断或驱动 subagent；此类帧会被拒绝，并带有 `… is unavailable until the host finishes starting up`。每个自动启动的会话都会向下方本地宿主注册表发布自身；该设置的值是注册表将为它提供的最高访问级别（`view`：仅只读链接；`control`：可提示和中断的链接）。`/collab` 仍像以前一样工作：它会重新打印当前房间，或在请求控制时将只读房间替换为完全控制房间。

房间跟随会话而非进程。`/new`、`/resume`、`/fork` 和分支会停止当前房间——访客会收到告别，其注册表条目会被撤回——然后根据当前自动启动策略启动替换房间。持有旧链接的访客绝不会看到不同会话。在未提交的 `/resume` 期间，旧房间会暂停，而目标会话暂时处于活动状态；回滚会恢复对原房间的访问，无需回调。关闭会立即使房间不可用，并在释放会话之前完成其清理。会话切换失败后，`/collab` 和 `/join` 会使用当前会话的托管状态，并在继续之前退役任何过期的自有房间；加入仍拒绝替换活动宿主。

显式停止也会取消待处理的自动启动，而不更改已保存的策略。仍处于排队或加密中的应用帧会被丢弃；只有最终的告别帧会被排空。已经交给传输层的字节无法召回。之后不同的会话变化或手动启动可以重新托管。

房间也可能自行结束：中继永久关闭它，或宿主的发送积压超过限制（`Collab ended: …`）。其访客必须重新加入以重新同步，但会话继续遵循当前自动启动策略：已结束的房间撤回后，会为同一会话托管一个替换房间（下一代）。中继从未打开过的自动启动房间——中继不可达或连接超时——也以相同方式重试；没有访客或注册表读取者看到过它，因此重试会复用其 generation，而恢复后的会话仍会先发布 generation 1。首次替换是即时的；如果房间不断结束或中继持续不可用，且彼此间隔在五分钟内，则后续每次替换等待时间翻倍（1 秒、2 秒、4 秒，……直至 60 秒）。`/collab`、会话切换、`/collab stop` 和关闭不会排在该等待之后。当自动启动为 `off` 时，以此方式结束的手动启动房间会保持停止，直到再次运行 `/collab`。

访客所有权在副本激活之前开始，并持续到恢复之前的本地会话。加入、重新同步或失败的加入都不得将副本发布为本地宿主。离开会等待恢复；恢复失败会被报告并保持托管被阻止。恢复期间的显式停止会抑制其待处理的自动重启，但不会取消恢复本身。

### 列出活动本地宿主

暂停会抑制会话数据、加入和访客操作；它不会抑制终止现有房间本地对话框。已结束的对话框只携带其请求 ID，因此即使 `/resume` 之后回滚，访客也可以关闭它。对现有对话框的第一个经过身份验证的回答会在目标会话处于临时状态期间被保留，并且仅在原房间恢复且写入者仍获授权时应用。提交、停止和本地取消不能将该回答应用到另一个会话。该临时窗口期间的加入必须在其稳定后重试。`/collab status` 会打印房间已发布的访问级别，因此只读房间绝不会通过 status 暴露其内部控制链接。

已经准许的工作通常不会因关闭房间而撤销。特别是 subagent 复活与本地调用方共享，并仍绑定到原始 agent 引用和对话记录；它可能在关闭后完成，但旧访客的后续提示会被丢弃。关闭房间不会取消本地调用方的合并复活。

替换房间会等待会话操作完成其钩子、对话记录替换以及任何回滚，然后再连接。在就地对话记录重置或树导航期间，现有访客继续接收复制，但提示和 agent 控制命令会被拒绝，直到操作稳定；该时间段内新的加入和注册表发现不可用。如果先前已准许的提示在执行前被丢弃，其访客会在保留的房间中收到错误。退役中的房间则发送告别，说明对话中缺失的提示必须在重新加入后重新提交。临时切换必须先稳定，再决定适用哪种通知。

`omp collab list`（以及在 TUI 内的 `/collab list`）会枚举同一 omp 配置根下本地机器上的每个活动 Collab 宿主——跨终端、项目和 profile。列表只包含元数据；它绝不会打印或传输链接：

```
omp collab list                          # one row per host, no links
omp collab list --json                   # {"version": 1, "hosts": [...]}
omp collab link <instanceId|pid>         # print that host's full-control browser URL
omp collab link <instanceId|pid> --view  # print its view-only browser URL
omp collab link <instanceId> --json      # {"version": 1, "instanceId", "generation", "access", "url"}
```

每个宿主行携带稳定的 `instanceId`（每个进程随机，跨该进程托管的房间保持不变）、房间 `generation`（进程每次启动新房间时递增，例如在 `/resume` 时）、PID、会话 ID 和名称、工作目录、模型、开始时间、参与者数量、中继连接当前是否打开、宿主侧是否有问题在等待可写入访客（`inputRequired`）、会话是否正在运行轮次（`busy`，渲染为 `working` 或 `idle`），以及注册表将提供的最高 `access`（`view` 或 `control`）。宿主按开始时间、再按 PID、再按实例 ID 排序。空结果（“No active Collab hosts.”）是成功结果，而不是错误。

`inputKind` 区分权限请求（`"approval"`）、ask 或 form 中的问题（`"ask"`），以及任何其他镜像的选择器或编辑器（`"dialog"`，包括斜杠命令的选择器）。当有多个待处理项时，该顺序就是它们的优先级。没有任何待处理项时为 `null`。如果宿主省略该字段或报告客户端无法识别的类型，列表会省略 `inputKind`，但仍报告 `inputRequired`。这两个字段都不携带提示或回答。

`busy` 在整个轮次期间为 true——包括响应流式传输和工具执行——并在 agent 结束后为 false，因此轮询它是仪表盘察觉仍在发布的会话停止工作的方式；从列表中消失的宿主已经死亡或变得不可达，这是另一回事。对于运行比该字段更旧版本 omp 的宿主，它为 `null`，未知不得被解读为空闲。`busy` 报告的是进行中的轮次，而不是已调度的工作：它在调度暂停期间（排队的后续提示、异步作业等待、压缩）读作 false，即使会话随后自行恢复，因此 `true`→`false` 边沿意味着轮次结束，而不是工作完成。

链接是深思熟虑的按宿主操作。`omp collab link` 向所选宿主请求一个 URL，并绑定到列表时观察到的 generation：如果宿主此后启动了新房间（会话切换），请求会以 `stale_generation` 失败，而不是提供后续房间，你需要重新列出。以 `view` 访问发布的宿主会拒绝 `control`。匹配多个活动宿主（或无匹配）的 PID 会被拒绝，并给出候选实例 ID；请使用实例 ID。打印的 URL 授予其访问级别所声明的权限——请像对待 `/collab` 链接本身一样对待控制 URL。

工作原理：每个房间在中继连接成功后发布自己的私有 IPC 端点（macOS/Linux 上是 Unix domain socket，Windows 上是命名管道——绝不是 TCP 端口）；轮换会以新的工件名称发布，因此撤回旧房间绝不会干扰其后续房间。完全控制和只读 URL、房间密钥以及写入令牌保留在宿主进程内存中；磁盘仅在 `~/.omp/run/collab-hosts` 下保存发现元数据（协议版本、实例 ID、PID、端点、创建时间以及一个随机 bearer token）。在 macOS/Linux 上，每次发布都会将权限收紧为仅所有者可访问。Windows 继承配置根的 ACL，因此该根必须保持对用户私有。端点上有两种经过身份验证的操作：`snapshot`（宿主状态，自由形式字符串有界，使异常的会话标题不会导致宿主无法列出）和 `link`（`access` + `generation` → 一个 URL）。列表会并发查询每个活动宿主，使用短的独立超时，跳过无响应或版本不同的条目，并清理崩溃宿主留下的元数据；瞬态 socket 错误（`EMFILE`、`EACCES` 等）绝不会清理活动宿主。停止的房间会立即消失——注册表不保留历史、不列出访客或远程宿主，也不需要中继变更。第三方仪表盘和桥接可基于 `omp collab list --json` 加 `omp collab link` 构建，或直接使用换行分隔的 JSON 端点，而无需 omp 自己发布远程产品。

缺失的注册表目录意味着没有活动宿主。不可读或符号链接的注册表目录是列表错误，而不是成功的空结果；POSIX 还会拒绝属于他人的目录。单个不可达或格式错误的宿主条目仍会独立省略。目录错误时 CLI 以非零退出；`/collab list` 会显示经过清理且有界的错误，并保持 TUI 可用。

## 链接格式

`/join <link>` 和 `omp join "<link>"` 接受：

```
<roomId>.<key>                                                    → default relay (wss://my.omp.sh)
<roomId>#<key>                                                    → legacy bare form
host[:port]/r/<roomId>.<key>                                     → custom relay, wss:// inferred
host[:port]/r/<roomId>#<key>                                     → legacy direct relay form
https://host[:port]/r/<roomId>.<key>                             → direct relay URL, normalized to wss://
wss://host[:port]/r/<roomId>.<key>                               → direct websocket relay URL
ws://localhost:7475/r/<roomId>.<key>                             → direct plain ws, localhost only
https://host[:port]/#<link>                                      → browser deep link when web UI and relay share a host
https://web-host[:port][/<path>]/#<relay-link>                   → browser UI wrapper with relay link in the fragment
https://web.example/collab/#relay.example.com/r/<roomId>.<key>   → web UI and relay on different hosts
```

`<link>` / `<relay-link>` 会递归解析为上述任意受支持的链接。对于带有可解析片段的 `http(s)` 浏览器包装链接，片段优先于将 HTTP host/path 视为中继。这使 `https://web.example/collab/#relay.example.com/r/<roomId>.<key>` 能打开 `web.example` 的 Web UI，同时加入 `wss://relay.example.com/r/<roomId>`。如果片段不是完整的 collab 链接，解析会回退到旧式直接中继形式，因此 `https://relay.example.com/r/<roomId>#<key>` 仍表示中继 `relay.example.com`。

末尾的 `.<key>` 或 `#<key>` 部分是房间密钥，采用 base64url 编码，有两种强度：

- **完整链接** — 48 字节：32 字节 AES-256-GCM 房间密钥，后跟 16 字节写入令牌。授予提示、中断和 subagent 控制权限。
- **只读链接** — 仅 32 字节密钥，无写入令牌。仅授予实时读取权限。令牌前链接会解析为只读。

新生成的链接中房间密钥使用点拼接，因为 RFC 3986 禁止 URL 片段内出现原始 `#`；解析器仍接受旧式 `#` 形式和 `%23` 被错误处理的旧式深链接。

## 端到端加密

每个会话负载（条目、事件、状态、提示）在接触 socket 之前都用 AES-256-GCM 密封。中继仅能看到：

- 房间 id 和连接数，
- 不透明密文帧及其大小，
- 4 字节路由前缀（帧指向哪个访客）。

拥有链接就是信任边界：完整链接可读取并操控会话，只读链接可读取会话。两者都应像密钥一样保管。

## 访客权限模型

两种信任级别由链接本身强制执行——宿主在加入时验证 16 字节写入令牌，并拒绝没有该令牌的对等端的写入（它们在参与者列表中显示为只读，加入通知也会说明）。

持有完整链接的访客可以：

- 读取整个会话（包括加入时的回溯对话记录），
- 提示 agent（在每个参与者的对话记录中以他们的姓名徽章渲染；LLM 会逐字看到提示文本——姓名仅用于显示），
- 中断 agent（Esc），
- 针对宿主的 subagent 使用 [Agent Hub](/notes/omp/agent-hub/)：实时表格和进度、聊天（操控宿主的 subagent）、kill、revive，以及对话记录查看（按需从宿主获取）。
- 回答宿主交互式 `select` 和 `editor` 请求。宿主只将每个待处理请求广播给可写入的访客；第一个提交或取消的响应会敲定它，并关闭其他展示。

持有只读链接的访客可以实时读取所有内容——回溯对话记录、流式文本、工具卡片、subagent 对话记录——但宿主会拒绝他们的提示、中断和 agent 控制。

Advisor 记录不是访客可见的 subagent：它们被排除在名单快照和对话记录获取之外，advisor 的 chat/kill/revive 命令也会被拒绝。

其他会话/机器命令仍仅限宿主：`/model`、`/compact`、`/resume`、`/branch`、bash（`!`）、python（`$`）、skills 等。访客保留一个小的本地允许列表（`/dump`、`/export`、`/copy`、`/open`、`/help`、`/hotkeys`、`/theme`、`/settings`、`/leave`、`/collab`、`/exit`、`/quit`）。

当访客在 assistant 轮次进行中加入时，该进行中的轮次会出现在接下来的第一个 `message_update` 上：访客从更新的完整累积消息中合成缺失的 `message_start`，然后再转发增量。如果访客加入后宿主不再为该轮次发出更新，则没有可用于合成实时组件的更新。持久化条目仍会进入副本的消息状态，但条目帧有意不被渲染，因此该边界情况可能仍然不会出现在实时 TUI 中。

## Web 客户端

`packages/collab-web` 是用于相同链接的独立浏览器客户端——访客端无需安装 omp。中继在 `/` 提供它，这正是 `/collab` 深链接可以点击加入的原因：`https://<relay>/#<link>` 会加载客户端并从片段自动连接。它渲染实时对话记录（流式文本、thinking、工具卡片）、带按需对话记录的 subagent 面板，以及具有相同访客能力的 composer（提示、中断、hub 操作）。在包中运行 `bun run dev` 可启动本地实例，运行 `bun run mock-host` 可使用离线脚本化宿主进行开发，运行 `bun run build` 可生成静态 `dist/`，可部署到任何位置（WebCrypto 需要 HTTPS）。客户端除了中继不与任何东西通信，密钥保留在 URL 片段中。

当浏览器 UI 单独托管于 websocket 中继之外时，设置 `collab.webUrl`。当为空时，`/collab` 会从 `collab.relayUrl` 推导出 `http(s)://host[:port]`；显式 Web UI URL 必须使用 `https://`，localhost/环回 `http://` 开发源除外，并且不能包含查询字符串或片段。生成的浏览器 URL 仍会在片段中携带特定于中继的 collab 链接。

## 设置

| 设置                  | 默认值                | 含义                                                                                                            |
| --------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------- |
| `collab.relayUrl`     | `wss://my.omp.sh`     | `/collab` 在未内联传入中继时使用的中继                                                                          |
| `collab.webUrl`       | 空                    | `/collab` 链接的浏览器 UI URL；为空时从中继推导；显式 `http://` 仅允许 localhost                                 |
| `collab.displayName`  | 操作系统用户名        | 向其他参与者显示的名称                                                                                          |
| `collab.autoStart`    | `off`                 | `view` / `control`：每个交互式会话在启动时自动托管，并发布到本地注册表                                         |
| `share.serverUrl`     | `https://my.omp.sh/s` | `/share` 使用的共享查看器/上传基址（链接形式为 `<base>/<id>#<key>`）                                            |
| `share.store`         | `blob`                | `/share` 上传到 blob 服务器；`gist` 使用经过身份验证的 secret gist，并以 blob 作为回退                          |
| `share.redactSecrets` | `true`                | 上传前对 `/share` 快照运行密钥混淆器                                                                            |

## 自托管中继

生产中继目前未分发用于自托管：其 Go 源码和独立二进制未发布。下面的端点列表记录的是托管服务的网络契约，不是可安装版本。

用于本地协议开发，此仓库包含一个源码可用、仅 WebSocket 的替身，位于 [`packages/collab-web/scripts/local-relay.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/collab-web/scripts/local-relay.ts)。在 `packages/collab-web` 中运行 `bun run relay`，使其监听 `ws://localhost:7466`。它实现 `/r/<roomId>`，但不提供浏览器客户端、`/share` blob 或 `/healthz`，因此不能替代生产服务。

中继是一个小型、内容无关的 Go 服务。它除活动连接外不保留状态，并暴露：

- `GET /` — 静态 collab-web 访客客户端（`/collab` 深链接的目标），
- `GET /r/<roomId>?role=host|guest` — WebSocket 升级，
- `POST /s` / `GET /s/<id>` / `GET /s/<id>/raw` — `/share` blob 上传、查看器页面和 blob 获取，
- `GET /healthz` — 存活检查。

## 实现文件

- [`src/slash-commands/builtin-collaboration.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/slash-commands/builtin-collaboration.ts) — TUI 命令和加入链接展示
- [`src/collab/controller.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/controller.ts) — 自动启动和房间轮换
- [`src/collab/host.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/host.ts), [`guest.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/guest.ts) — 权威宿主和本地副本
- [`src/collab/protocol.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/protocol.ts), [`crypto.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/crypto.ts), [`relay-client.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/relay-client.ts) — 帧、链接、加密和传输
- [`src/collab/registry.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/registry.ts) — 私有本地宿主发现
- [`src/collab/settings.ts`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/collab/settings.ts) — `collab.*` 默认值
- [`packages/collab-web`](https://github.com/can1357/oh-my-pi/blob/main/packages/collab-web/) — 浏览器访客和本地开发中继

## 架构说明

Hub 拓扑——宿主是权威的，访客之间从不点对点通信：

1. `welcome` + `snapshot-chunk` 帧 — 初始状态和对话记录。对话记录按字节边界分块，因此每次到达都会重置访客的进度超时；过大的复制条目在传输前会收缩。
2. `entry` 帧 — 持久化会话条目，在 blob 外化之前广播，使图片保持内联（访客无法解析宿主 blob 引用）。访客将它们附加到 `~/.omp/collab/<roomId>.jsonl` 下的副本会话文件以及 agent 的消息数组中，并保留 id，这就是 `/dump` 和上下文估算能工作的原因。宿主为每个条目发送其 `parentId`，以及一个指向某条目的 `activeLeafId`，设为访客收到的最接近祖先；在 `/clear` 边界之后设为无，那里是宿主上下文的起点，因为访客不会收到会话的其他条目（例如每个工具结果之前的 `tool_execution_start` 记录）。
3. `event` 帧 — 实时 agent 事件，直接送入访客的正常事件控制器；渲染仅基于事件，以防重复渲染。
4. `state` 帧 — 防抖的页脚快照：流式标志、宿主的完整模型对象和 thinking 级别（应用到访客的副本 agent 状态，因此模型显示和上下文窗口计算是原生的）、宿主上下文数字，以及参与者。
5. `bus` 帧 — 镜像的 task-subagent 生命周期/进度 EventBus 流量，重新发布到访客的本地总线，因此 subagent HUD 和状态行计数可原生工作。
6. `agents` 帧 — agent 注册表快照，提供访客本地注册表，因此 Agent Hub 表格能渲染宿主的 subagent。
7. `ui-request` / `ui-request-end` 帧 — 宿主 select/editor 提示呈现给完全控制访客，并在敲定后于各处关闭。访客用 `ui-response` 回答。

打开的计划评审就是这样的提示之一。写入者会看到计划文本和宿主启用的选项，包括在有反馈时的 Refine。批准使用宿主上选择的层级；评审中的编辑和层级更改会替换待处理请求。保存会在宿主的默认文件名下写入计划，并保持评审打开。来自写入者、终端或扩展的第一个决定胜出。只读访客不会收到该提示。

访客→宿主：`hello`、`prompt`、`abort`、`agent-cmd`（hub chat/kill/revive）、`fetch-transcript`（增量 subagent 对话记录读取，由定向 `transcript` 帧回答）以及 `ui-response`。副本通过常规 `/resume` 机制加载，因此主题、ctrl+o 和对话记录行为在构造上就是原生的；访客进程绝不会 chdir 到宿主路径。

对话记录获取每次回复上限为 4 MiB，并在完整 JSONL 行处结束。访客从 `newSize` 继续；单个条目超过上限会产生终止性的对话记录错误，而不是无限空读重试。从较早回复继续读取的访客会回传该回复的 `file`：宿主所读文件的标识（其 `dev`、`ino` 和创建时间，文件系统未报告者省略对应项）。其 `fromByte` 同时也结束其读取的完整记录的访客会设置 `atRecordStart`。当对话记录现在是另一个文件时（修剪、压缩和头部重写会写入新文件并重命名覆盖旧文件），或者对于带 `atRecordStart` 的读取，已没有记录在 `fromByte` 处结束时，宿主会以空 `text`、`newSize: 0` 且不带 `file` 回答；对于空对话记录，其回答会指明 `file`。对话记录查看器从字节 0 重启。活动索引探测新大小，并从末尾 256 KiB 处开始，或对较小文件从字节 0 开始。它连同该读取一起发送探测的 `file`，即使是在字节 0。如果请求指定了文件，而回复是 `newSize: 0` 且不带 `file`，则要求索引再次探测。指名其文件的零大小回复意味着对话记录为空。因此，当另一次重写发生在中间时，它会再次探测并从新的末尾选取尾部。直到读取超过它选定的高于字节 0 的尾部之前，索引不会将该尾部视为已读：结束于该尾部或其之前的对话记录会从该末尾重新选取尾部。在它下面不断变化的对话记录会留给下一次同步处理，下一次同步从上次选取的尾部继续。

宿主仅从会话文件读取对话记录（它用 `fs.open` 打开 agent 的 `sessionFile`，并从打开的文件获取大小和标识），因此这项检查覆盖文件会话存储。如果报告的设备、inode 和创建时间仍然匹配，且旧游标仍跟随换行，或读取没有设置 `atRecordStart`（活动索引从记录内部进行的读取就没有设置），则重写可能无法被检测到。例如，当文件系统复用 inode 编号且不报告创建时间时，就可能发生这种情况。
