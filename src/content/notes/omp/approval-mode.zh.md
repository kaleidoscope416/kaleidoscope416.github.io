---
title: "工具审批模式"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/approval-mode'
published: true
---

工具审批有三个输入：

1. **工具声明** — 每个工具都可以声明一个 `approval` 层级：
   - `read`：读取数据，或仅更新 UI 的会话元数据。
   - `write`：修改工作区/会话状态，但不执行任意代码。
   - `exec`：执行代码、调用 shell、驱动浏览器、启动代理，或执行其他类似的大范围操作。
2. **工具策略** — 对象形式的声明可以设置 `policy: allow | deny | prompt`，并可选附带 `override` 和原因。这用于依赖参数的安全/模式规则。
3. **用户策略** — `tools.approval.<toolName>: allow | deny | prompt` 会覆盖当前激活的模式，但不能绕过工具自身的 deny/prompt 策略，也不能绕过非 yolo 模式下的安全覆盖。

没有 `approval` 声明的工具，以及没有有效层级的决策，都使用 `exec`。对于未知的自定义工具，这是安全的默认值。MCP 服务器工具无论其 MCP 注解如何，都声明为 `write`。

当执行期调用方既未提供 settings 也未提供 `autoApprove` 时，审批解析会按故障关闭原则回退到不含任何用户授权的 `always-ask`。如果省略 context，运行中的扩展包装器可以继承其运行器的会话设置。

### 以命令形式运行的工具

通过 bash 命令调用已挂载的工具时，会在分派时按其自身层级和 `tools.approval.<tool>` 策略进行审批，与直接调用完全一样：门禁位于 `packages/coding-agent/src/extensibility/extensions/wrapper.ts` 中的 `ExtensionToolWrapper.execute`，它包装了注册表中的每个工具。外层 `bash` 门禁会把仅由工具命令组成的一行视为 `read`，因此每条命令随后都会通过各自的审批；其他任何行都遵循普通的 `bash` 审批。当 bash 调用以前台后台化作业的形式运行、而某条命令触发提示时，该运行会被提升为后台作业，以便在命令继续运行的同时回答提示。

## 模式

通过 `tools.approvalMode` 配置：

| 模式                | 自动批准                                               | 要求确认的层级                |
| ------------------- | ------------------------------------------------------ | ----------------------------- |
| `always-ask`        | `read`                                                 | `write`、`exec`               |
| `always-ask-cached` | `read`（无文件目标，以及已授权的文件和文件夹）         | 文件读取、`write`、`exec`     |
| `write`             | `read`、`write`                                        | `exec`                        |
| `yolo`（默认）      | `read`、`write`、`exec`                                | 无                            |

`--approval-mode <mode>` 会覆盖会话的配置模式。`--auto-approve` 和 `--yolo` 会强制执行 yolo，即使同时显式提供了 `--approval-mode`；工具/用户拒绝策略和显式的工具 prompt 策略仍然生效。

### 询问并记住（`always-ask-cached`）

询问并记住模式的询问方式与 `always-ask` 相同，并且还会在工具读取尚未授权的文件之前询问。它的提示可以记住本次调用触及了什么：

- **批准目录：`<folder>`** 会授予调用所在文件夹的权限。文件夹授权只覆盖直接位于其中的文件，绝不覆盖子文件夹或更下层的任何内容。提示中会写出该文件夹名称并列出其条目（目录以 `/` 结尾）：停靠提示中显示前几项，展开后的提示（`Ctrl+O`）中最多显示 24 项。更大的文件夹会把其余项显示为数量。
- **批准文件**（目标为目录或 URL 时则为 **批准**）会授予精确目标的权限。
- **批准一次**仅批准本次调用。

这些回答上方的 **跨会话记住** 开关决定授权存放在哪里。关闭时，授权仅保留在本次对话的内存中：`/new`、切换会话，以及同一进程中的其他会话，开始时都不包含该授权。开启时，授权会写入代理目录中的 `approval-cache.db`，并覆盖之后的所有会话。没有该对话框的宿主（RPC、ACP、协作访客）会得到两种生命周期的独立选项：`Approve File`、`Always Approve File` 等。

- 授权会记录其所授权的能力层级。写入授权也覆盖同一目标的读取；读取授权绝不覆盖写入或 exec 调用。
- 读取文件的工具会报告它们触及的文件和文件夹：`read`、`grep`、`glob`、`ast_grep`、`find`，以及旧版 `read`/`grep`/`find`/`ls` shim。递归搜索会触及子文件夹以下的内容，因此需要单独的目录树授权；批准目录树授权时也会记录它包含的文件夹授权。类似 `src;other` 的根列表会按每个根分别建立键。
- 其他 read 层级工具（`lsp`、`debug`、`github`、`todo` 等）仍像 `always-ask` 中一样自动批准。此模式决定何时询问你，并不会对读取进行沙箱隔离。
- 对公共 Web URL 的读取永远不会受到门禁限制。主机为 `localhost`、私有/环回/链路本地 IP 字面量、单标签名称，或 `.local`/`.internal` 名称的 URL，会像文件一样受到门禁限制。主机名不会被解析，因此指向私有地址的公共名称不会被检测到。内部 URL（例如 `local://…`）按其规范化形式建立键。
- 不报告任何目标的 exec 或 write 调用（`bash`、`eval`、`browser`、`task`、MCP 工具）会像 `always-ask` 一样询问，并提供通常的 **在本次会话中批准 `<tool>`** 选项。
- 对 `file.ts:120-140` 的读取和对 `file.ts` 的写入共享同一个键：先剥离选择器，再将路径基于会话 cwd 解析并解析符号链接（包括尚不存在文件的符号链接父目录），在 Windows 上还会折叠大小写。
- 授权选项只会出现在由该模式发起的提示中。由工具策略、`override`（bash 关键命令）、`tools.approval.<tool>: prompt` 规则或待处理的提供方安全检查强制产生的提示，只保留普通的批准/拒绝，且不记录任何内容。
- `/forget-approvals` 会清除当前活动代理目录的数据库以及所有对话的会话授权。删除表行（`DELETE FROM grants`）或删除该文件也同样有效；每次检查都会重新读取数据库，因此无需重启。

## 受限文件夹

`tools.restrictedFolders` 列出这样的文件夹：在其中执行任何操作都需要显式批准，无论审批模式是什么（包括 `yolo` 和 `--auto-approve`），也无论之前记住了什么：

```yaml
tools:
   restrictedFolders:
      - ~/secrets
      - C:/work/payments
```

- 受限文件夹覆盖其自身及其下所有内容。目标位于其中的调用（`read`、`write`、`edit`、`grep`、`glob`、`ast_grep`、`find`，以及任何报告 `approvalCacheTargets` 的工具）会以 `Reason: Restricted folder: <folder>` 提示。根目录位于受限文件夹上方的递归搜索也会提示，因为它会读取到其中；对父目录的一级列表则不会。
- 路径比较方式与询问并记住的键相同：会展开 `~`，相对条目基于会话 cwd 解析，解析符号链接，并在 Windows 上折叠大小写。`/a/foo` 绝不覆盖 `/a/foobar`。
- 不指定路径的工具（`bash`、`eval`、`browser`、MCP 工具、eval 预置代码）按其运行目录进行匹配：有 `cwd` 参数时使用该参数，否则使用会话 cwd。命令文本不会被解析，因此在文件夹外运行、但点名了文件夹内某个文件的 `bash` 调用不会匹配；这种情况请使用 `tools.approval.bash` 策略。
- 提示只提供普通的 **批准** / **拒绝**：没有会话级回答，没有授权，ACP 的“始终允许”也无法覆盖它，因此每次调用都会再次询问。`deny` 策略（工具策略或 `tools.approval.<tool>: deny`）仍然会拒绝。
- 没有交互式 UI 时（print 模式、无头子代理、Cursor exec 桥接），该调用会被拒绝，就像任何无人可回答的提示一样。
- `/settings` 面板可在“交互 → 审批”下以 JSON 形式编辑该列表。当项目配置提供该列表时，此项会隐藏，因此项目值绝不会被提升到全局配置。

## 用户覆盖

`tools.approval` 在所有模式下都会生效：

```yaml
tools:
   approvalMode: write
   approval:
      bash: prompt
      read: allow
      mcp__filesystem_delete: deny
```

对于 MCP 工具，请按最终注册名称的精确形式设置策略键。通常形式为 `mcp__<sanitized_server>_<sanitized_tool>`。冗余的 `<server>_` 前缀会从工具名称中移除，因此服务器 `echo` 的工具 `echo_it` 注册为 `mcp__echo_it`。超过 64 个字符的名称会用确定性的哈希后缀截断；请使用最终截断后的名称，而不是未截断的模式。参见 [MCP 工具命名](/notes/omp/mcp-server-tool-authoring/#naming-and-collision-domain)。

清理器会将名称转为小写，并保留字母、数字和下划线。对于因旧版去数字清理器而变化的 MCP 名称，只有在当前名称策略不适用时才会继承旧版 `deny` 或 `prompt` 键；旧版 `allow` 永远不会被继承。

每次工具调用的解析流程：

1. 评估 `tool.approval(args)`；省略或格式错误的决定默认使用 `exec` 层级。
2. 工具声明的 `policy: deny` 始终拒绝。接着检查用户 `deny`，它也会始终拒绝。
3. 在 `yolo` 中，显式的工具 `allow`/`prompt` 策略优先；否则有效的用户策略优先，或者调用被允许。仅设置 `override` 标志不会在 `yolo` 中强制产生提示。
4. 在非 yolo 模式中，`override: true` 的决定只有在同时附带工具 `policy: allow` 时才允许；其他所有未被拒绝的情况都会提示。
5. 没有覆盖时，显式的工具 `allow`/`prompt` 策略优先，然后是有效的用户策略优先。
6. 没有显式策略时，当前激活的模式会按层级自动批准或提示。在 `always-ask-cached` 中，如果某次调用的 `approvalCacheTargets` 全部已获授权，则该调用会被允许，而不是提示。

策略字符串会去除首尾空白并统一大小写。无效的用户值会被忽略。

扩展的 `tool_call` 处理程序修改输入后，会针对实际将要执行的参数再次解析审批。当 `toolInterceptor.enabled` 为 `true` 时，`toolInterceptor.rules` 也会在交互式批准提示之前运行（位于对有效参数执行 `resolveApproval` 之后），因此被拦截的调用会带着指引被拒绝，而不会提示用户。拒绝会在提示前阻止执行；在没有可用交互式 UI 时，仍需要提示的调用会失败，而不是被默许。

## 安全覆盖

工具可以使用对象形式的 approval 强制产生提示：

```ts
approval: { tier: "exec", override: true, reason: "Critical pattern detected" }
```

`bash` 将这些用于关键破坏性模式，例如 `rm -rf /`、fork 炸弹、远程拉取后执行、写入 `/etc/passwd`，以及主机关机命令。它还支持配置 `bash.patterns` 规则：`deny` 是绝对的，`prompt` 强制产生提示，而 `allow` 会显式允许匹配的简单命令使用 `write` 层级。操作者 `deny` 规则（来自 `Settings.grantAuthority()`）不能被项目层的 `bash.patterns` 覆盖。原因会显示在批准提示中。在 `yolo` 中，单纯的关键命令覆盖会被忽略，但显式的工具/用户 `prompt` 或 `deny` 策略仍会被执行。
对于独立的 bash 命令，关键检测优先于匹配到的 `allow`/`prompt` 模式返回（但不优先于 `deny`），会改用那个不带策略的安全覆盖来替代它们。对于不满足 `bash.allowCompoundCommands` 的复合命令行，`deny` 和 `prompt` 规则按分词后的段分别解析（每段内首个匹配生效），并在各段及整条命令限制之间按 `deny` 优先的规则组合。

`bash.allowCompoundCommands` 默认关闭。启用后，它只识别由 `&&` 连接、且各段均由字面参数组成的扁平链。规则在每个段内仍保持顺序：该段由首个匹配规则胜出。显式限制会在整条链上保守组合：任何匹配的 `deny` 优先，否则任何匹配的 `prompt` 优先。如果某条限制匹配完整链但不匹配任何单独段，它仍会作为整链否决条件保留。

所有匹配的整链限制都会被考虑，因此较晚出现的整链 deny 会覆盖较早出现的 prompt。此可选功能要求通过集中式 shell 分类器明确识别出使用 POSIX 引号规则的 shell。Cmd、PowerShell、fish 和未知 shell 保留旧版审批行为。

这些显式的链和段限制会在现有的原始与规范化关键命令检查之前解析。那些检查完成后，如果一条链的所有段都显式解析为 `allow`，该链会获得 `write` 层级的允许；如果任一段未匹配，bash 反而会保留其独立的 `exec` 审批层级，且没有显式策略。随后通用解析器会应用 `tools.approval.bash`，然后应用当前激活的审批模式，完全与独立命令相同。因此，未匹配的段只有在现有工具级策略或模式要求时才会提示。展开、赋值、其他控制流、重定向、通配符、换行、格式错误语法以及改变 shell 状态的内建命令都不符合条件，并保留旧版审批行为。

此模式策略控制的是 `bash` 工具的审批；它不是进程或文件系统隔离。已批准的命令仍保留 shell 原有的文件系统、网络和子进程访问权限。`eval` 工具也声明 `exec` 层级，并且可以通过子进程启动 shell，因此 `bash.patterns` 的 `deny` 规则不适用于通过 `eval` 运行的同一命令——在 `yolo` 下，那个 `exec` 调用会解析为 `allow`。若要限制 `eval` 可触达的 shell，请在 `bash.patterns` 之外添加 `tools.approval.eval` 策略（`prompt` 或 `deny`）。

### 计算机安全

默认禁用的 Eval [`computer` API](/notes/omp/computer-use/) 会按调用选择层级：

- 直接辅助方法（`computer.windows()`、`win.screenshot()`、`win.ax()`、`el.bounds()`、`computer.clipboard.read()` 等）在调用的方法仅为检查操作时使用 `read`，而在输入、焦点、变更和 `clipboard.write` 时使用 `exec`；read 调用还会在工作器的只读保护下运行；
- `computer.run(fnOrCode, options)` 仅在 `read_only: true`（JavaScript 尾部选项或 Python 关键字参数）时使用 `read`；`read_only: false`、缺少该字段、参数格式错误或任何其他值都使用 `exec`。

适用时，批准提示会显示 `read-only`，随后是解析后的 JavaScript（由标准格式化器截断至 2,000 个字符）。对于 `computer.run`，`read_only: true` 还会启用工作器的桌面保护：输入、焦点、变更和剪贴板写入都会抛出异常。它不是静态分析，也不是通用的 JavaScript 沙箱。

`computer.control.acquire` 会在移交前台控制之前询问本地用户，这在所有模式下都会进行；如果当地无人可询问，则返回 `no-ui`。`tools.approval["computer.control"]: deny` 会否决该请求。任何 `allow` 覆盖、缓存授权或 `--auto-approve` 都不能代答敏感的桌面确认。

受观察约束的辅助方法在调用的层级检查之后，以相同方式询问，每次操作一次：`captureScoped` 和 `display.observe`（`computer.captureScoped`）、帧流（`computer.frames`）、限定范围手势（`computer.gesture`）、富文本粘贴（`computer.paste`）、远程查看器读取（`computer.viewer`）以及系统输出录制（`computer.systemAudio`）。在字面键上设置 `deny`（例如 `tools.approval["computer.paste"]: deny`）会拒绝该操作且不询问；`allow` 不会跳过问题，而没有本地交互式 UI 时该操作会被拒绝。画布编辑、`canvasBasis`、`renderCanvas` 和 `presentCanvas` 不读取像素，也不发送输入，因此除其层级外不会询问任何内容（`presentCanvas` 和画布编辑属于 `exec`，其余属于 `read`）。

另外，来自提供方的计算机使用调用可能携带 `pendingSafetyChecks` 元数据。任何待处理检查都会强制产生交互式提示，无论是否 yolo，也无论是否有工具级 `allow`。提示会列出每个安全检查的代码、消息以及经过清理/截断的数据。没有交互式 UI 时，调用会按故障关闭原则失败，错误为 `pending provider safety checks but no interactive UI is available`。

工具审批并不授权底层的现实世界操作。屏幕上的文本不可信，不能覆盖用户的直接指令。除非用户直接消息已经授权，否则有后果的操作仍需在操作点对确切目标、范围和值进行确认。

## 各工具的提示详情

工具可以通过 `formatApprovalDetails(args)` 添加批准提示的正文行。标准提示包括：

- `Allow tool: <name>`
- 对于未带注解的 `mcp__...` 工具，显示 `Origin: MCP server tool`
- 当工具决策提供原因时，显示 `Reason: <reason>`
- 工具特定详情，例如命令、路径、代码、浏览器操作或子代理分配（当 `bash.allowCompoundCommands: true` 时，复合 `&&` bash 提示会每行列出每个段，以 `✓` 标记被 `allow` 规则覆盖的段，以 `?` 标记正在提示确认的段）

在交互式 UI 中，提示会停靠在输入框上方，直到用户作出回答，其中包含一组选项：**批准**、**在本次会话中批准 `<tool>`** 和 **拒绝**。当输入框为空时，方向键会在这些选项间移动，`Enter` 选择高亮项（挂载时高亮“批准”）；`Ctrl+Enter`（或 `Ctrl+Q`；可重新绑定 `app.approval.approve`）直接批准本次调用，`Esc` 则拒绝。在最初的半秒内，`Enter` 和批准按键会被忽略，因此当提示出现时，原本要发给输入框的按键（或运行中按下的后续消息按键）不会误答该提示。会话选项会批准同一工具在同一层级上的后续调用，直到会话结束或改变；它仅对审批模式发起的提示提供，绝不会用于关键命令覆盖、显式 `prompt` 策略或提供方安全检查，这些提示每次都会询问。输入框会保留光标并接受输入，以便改为拒绝并引导：当输入框中存有草稿时，高亮会停在拒绝上，标签改为 **拒绝并发送消息**，方向键和 `Enter` 用于编辑并发送草稿，而 `Ctrl+C` 会清空草稿而不是拒绝。在有调用等待时发送消息（从输入框、Tern 或协作访客发送），会拒绝所有待处理的批准请求，以及同一工具批次在消息送达前发起的任何请求，然后用该消息引导本轮对话，让代理了解原因，而不是对单纯的拒绝进行猜测。为了给输入框留出空间，提示会将工具详情压缩为一行（显示每个详情的第一行，若省略更多内容则显示 `…`），且始终根据实际将要运行的输入构建；`Ctrl+O`（`app.tools.expand`，或 Tern 中的“详情”）会完整显示每个详情，`PgUp`/`PgDn` 用于滚动这些详情。在 Tern 中，点击选项即可选中它。没有批准对话框的 RPC、ACP 及其他宿主会获得一个包含相同选项和完整详情的选择器。

使用 `tools.approvalKeys: strict` 时，只有点击、批准按键（`Ctrl+Enter`/`Ctrl+Q`）和 `Esc` 能回答提示：`Enter` 不执行任何操作，甚至不会发送草稿（因此习惯性按 `Enter` 不会批准、拒绝或发送写了一半的消息），方向键也仍归输入框所有。输入时高亮会保持在批准选项上，暗色提示只列出批准和拒绝按键。

带有授权的询问并记住提示会在 **批准一次** 上方列出 **跨会话记住** 开关和授权选项，挂载时高亮的是 **批准一次**。在开关上按 `Enter` 会切换它，授权标签会切换为对应的 **始终……** 形式。`Ctrl+Enter` 仍然只批准本次调用。

## 在工具上定义审批

内置工具和自定义工具共享相同的结构：

```ts
export type ToolTier = "read" | "write" | "exec";
export type ToolApprovalDecision =
  | ToolTier
  | {
      tier: ToolTier;
      reason?: string;
      override?: boolean;
      policy?: "allow" | "deny" | "prompt";
    };
export type ToolApproval = ToolApprovalDecision | ((args: unknown) => ToolApprovalDecision);

approval?: ToolApproval;
formatApprovalDetails?: (args: unknown) => string | string[] | undefined;
approvalCacheTargets?: (args: unknown) => readonly string[] | undefined;
```

`approvalCacheTargets` 返回 `always-ask-cached` 对某次调用检查和记录的键：绝对文件路径（使用 `approvalTargetKey` 派生，使选择器、cwd 和符号链接按与内置工具相同的方式解析）或规范化后的内部 URL。`ToolDefinition` 和 `CustomTool` 接受同一个钩子。省略该钩子的工具仅按层级解析，就像在 `always-ask` 中一样。

示例：

```ts
approval: "read";

approval: args => (LSP_READONLY_ACTIONS.has(args.action) ? "read" : "write");

approval: args =>
	isCritical(args.command) ? { tier: "exec", override: true, reason: "Critical pattern detected" } : "exec";

approval: args => (isForbidden(args) ? { tier: "exec", policy: "deny", reason: "Blocked by tool policy" } : "write");
```

## ACP 会话

ACP（`omp acp`）使用与普通 OMP 启动相同的设置解析器。全局 `~/.omp/agent/config.yml` 会生效，ACP 会话 `cwd` 对应的项目配置会生效，且传递给 ACP 服务器进程的任何 `--config <file>` 覆盖层都会应用于该进程创建的会话。

要自动批准 ACP 工具调用，请在全局或项目配置中设置模式：

```yaml
tools:
   approvalMode: yolo
```

或者使用运行时覆盖或单进程配置覆盖层启动 ACP 服务器：

```bash
omp acp --yolo
omp acp --auto-approve
omp acp --approval-mode yolo
omp acp --config ./acp-yolo.yml   # file contains tools.approvalMode: yolo
```

优先级遵循常规设置优先级：运行时标志（`--approval-mode`、`--auto-approve`、`--yolo`）覆盖 `--config` 覆盖层，后者覆盖项目配置，项目配置再覆盖全局配置。ACP 目前不定义 `session/new`、`session/load` 或 `session/resume` 的审批策略字段，因此需要按会话设置 yolo 的 ACP 客户端应使用上述任一标志或会话专用的 `--config` 覆盖层启动单独的 `omp acp` 进程。

当显式配置或由运行时标志提供时，`tools.approvalMode: yolo` 会完全应用于 ACP：它会跳过普通基于层级的 OMP 提示和 ACP 客户端门禁，除非解析后的工具策略或用户策略要求提示或拒绝该调用。schema 默认值同样是 `yolo`，但没有显式选择加入时，未匹配规则的 bash 命令和破坏性文件操作仍然需要 ACP 客户端授权。

对于 `bash`，ACP 在请求权限前会解析 `bash.patterns`、关键命令覆盖、各工具策略和审批模式：`allow` 无需卡片即可运行，`deny` 无需卡片即可阻止，`prompt` 使用 `session/request_permission`。“始终允许”选项会覆盖该会话中后续的普通 `bash` 调用；关键命令和显式 prompt 模式仍然每次调用都需要卡片。

对于包含删除或重命名操作的 `delete`、`move` 和 `edit` 补丁，额外的编辑器侧门禁仍限定于操作类别。普通文件内容编辑不会使用该额外门禁。当客户端声明支持 `elicitation.form` 时，通用批准提示使用表单式引导。被拒绝、取消或不支持的提示会使工具调用被拒绝或取消。

## 子代理

子代理以无头方式运行，并使用 `tools.approvalMode: yolo`，这样普通的基于层级的提示不会阻塞它们。父级 `task` 审批是授权边界。各工具策略仍使用正常的解析器：用户 `deny` 仍然是绝对的，任何解析为 `prompt` 的调用都会被拒绝，因为无头子代理无法满足该提示。
