---
title: "远程主机"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/remote"
published: true
---

`remote` 驱动主机连接、添加远程主机对话框、主机弹窗与远程 shell 链路状态。可以用它在没有远程机器的情况下演练远程 UI：回环主机在本地运行真实的会话守护进程，而连接状态、SSH 安装进度与在线状态都可以布置。

## 主机与连接

| 命令 | 作用 |
| --- | --- |
| `remote loopback <address>` | 把一个进程内守护进程接入为主机，显示它的会话，并把它的第一个 shell 移到先前聚焦面板的目录。 |
| `remote state <name> connected\|connecting\|stalled` | 直接设置主机的连接状态。 |
| `remote state <name> reconnecting [<message>...]` | 设置为第 2 次尝试时的重连状态。 |
| `remote state <name> failed [<message>...]` | 设置为连接失败状态。 |
| `remote state <name> verify <fingerprint>` | 设置为主机密钥验证状态。 |
| `remote identity <name> <principal> local\|ssh-key\|tailscale <from> <user>` | 把主机的身份链替换为单跳：主体、认证方式、发起机器与执行用户。 |
| `remote service <name> <version>\|old [system\|system-sudo]` | 布置主机的 Tern 服务版本与更新能力。 |
| `remote switch <name>` | 切换到指定主机。 |
| `remote disconnect <name>` | 断开指定主机。 |
| `remote pair-refused <address>` | 像从移动端代码扫描 Connect 一样添加一台主机，然后像计算机拒绝该代码一样让它失败：显示拒绝 toast。 |
| `remote wait` | 等待直到没有主机在连接：每一次进行中的尝试要么已接入，要么已失败。 |

主机名匹配不区分 ASCII 大小写；未知名称会失败。在设置状态之前，先用 `remote loopback` 或 `remote stage` 创建主机。无效地址会失败。`can@devbox` 这样的回环地址会创建名为 `devbox` 的主机。

回环最多等待三秒让守护进程应答，然后一直等到它的第一个 shell 执行了 `cd` 进入先前聚焦面板的目录并在那里画出提示符，受脚本 20 秒实时超时约束。本组其他命令等待 450 毫秒再稳定；设置 `connected` 本身并不会创建出可用的连接。

重连的默认消息是 `the network went away`；失败的默认消息是 `the connection timed out`。只有这两种状态接受消息。消息就是其余的单词，用空格连接。远程实参在脚本解析之后会再次按空白切分，因此加引号无法让主机名或身份实参包含空格。

`service` 接受版本字符串而不校验其格式。正常版本布置一个可通过链路接受更新的用户服务；`system` 布置一个自己通过链路拉取更新的系统服务；`system-sudo` 则是更早的那种，Update 会在那里的标签页中为它运行 `sudo tern remote update`。`old` 表示早于版本报告的服务，忽略其种类。较旧的服务会在"偏好设置 › Hosts"中显示更新提议；在开发构建（以及无头运行）中，每一个可以更新的服务都会。

请在 `tern ctl state` 中检查 `hosts.current` 与 `hosts.hosts[]`。每个主机条目包含 `name`、`address`、`state`、`sessions`、`identity`、`tern`（报告的版本）和 `update`（提供的更新或其进度）。

## 对话框与主机选择

| 命令 | 作用 |
| --- | --- |
| `remote add [<address>]` | 打开添加远程主机对话框，可选地填入地址。 |
| `remote stage <address> [<fingerprint>]` | 布置一台连接中的主机，或一台等待密钥验证的主机，并在对话框中跟随它。 |
| `remote peers [<name>...]` | 替换对话框的 tailnet 对端列表。 |
| `remote ssh-hosts [<alias>...]` | 替换对话框的 SSH 配置主机列表。 |
| `remote popover [<name>]` | 打开一个主机弹窗；默认为当前主机。 |
| `remote hosts` | 打开命令面板的 Hosts 范围，用于切换主机。 |

`add` 不带地址时以空字段开始。`stage` 会在必要时打开对话框；其地址必须可解析。指纹只用于展示验证，不会与真实远程密钥核对。把被跟随的主机设为 `connected` 会关闭对话框。

对端与 SSH 主机列表可以为空，这会清空已布置的列表。tailnet 对端会获得合成的在线 Linux 详情和端口 8376 上的地址；`ssh-hosts` 提供的是别名，而不是读取 `~/.ssh/config`。这些命令布置的是发现结果，而非真实网络发现。本组所有命令等待 450 毫秒再稳定。

状态把弹窗的主机暴露为 `hosts.popover`。`hosts.dialog` 在关闭时为 null；否则包含 `address`、待定的 `host` 与 `state`、`peers` 与 `ssh` 计数、`primary` 按钮标签以及 `setup`。Hosts 面板在 `hosts` 中没有专门字段；请用 `tree` 检查它。

## SSH 安装

| 命令 | 作用 |
| --- | --- |
| `remote setup <destination>` | 在需要时打开对话框，并布置一次 SSH 安装，但不启动 SSH 引擎。 |
| `remote setup-step login\|inspect\|install\|service\|route [<note>...]` | 把布置的安装推进到某一步，可选地提供其进度说明。 |
| `remote setup-fail login\|inspect\|install\|service\|route <error>... [terminal]` | 让安装在某一步失败；结尾的 `terminal` 标记需要交互式终端的失败。 |
| `remote setup-offer <name>` | 把布置的主机标记为符合 SSH 安装条件，并在对话框中跟随它。 |

这四种形式仅在桌面端可用，iOS 上没有。它们布置的是 UI 进度；不会真正安装 Tern，也不会通过 SSH 登录。发送进度或失败事件之前，先用 `setup` 开始。要显示安装提议，先布置一台主机、把它的状态设为 `failed`，然后使用 `setup-offer`。

未知步骤会导致解析失败。说明和错误会占据其余所有单词，用空格连接。错误是必需的。结尾的 `terminal` 只有在它之前至少有一个错误单词时才是标志；单独出现时它就是错误文本。命令等待 450 毫秒再稳定，而不是等待真实的 SSH 操作。

检查 `hosts.dialog.setup`：`destination`、`step`、`note`、`failed`、`needs_terminal` 和 `done`。`step` 使用首字母大写的名称，如 `Install`。

```text
ready
remote add
remote peers devbox
remote ssh-hosts spark build-01 gpu-box pi-garage
shot remote-setup-hosts
remote setup spark
remote setup-step login
remote setup-step inspect
remote setup-step install Downloading Tern 0.5.1 for linux-arm64 on spark…
shot remote-setup-install
```

## 链路状态与在线状态

| 命令 | 作用 |
| --- | --- |
| `remote rtt <name> <ms>\|off` | 覆盖链路的往返时间估计，或恢复其自身的估计。 |
| `remote hold <name>` | 让在途输出先落下，然后扣住此后的主机输出。 |
| `remote release <name>` | 释放被扣住的输出，并等待直到各屏幕取走了在此期间到达的内容。 |
| `remote peer-join <name> <identity>` | 在当前主机上布置一个来自机器 `<name>` 的另一个客户端。 |
| `remote peer-leave <name>` | 在当前主机上移除来自该机器的已布置客户端。 |

`rtt` 接受非负整数的毫秒数。预测回显在 30 毫秒以上开始猜测，在 80 毫秒以上为猜测加下划线。这改变的是各面板看到的估计值，而不是网络的真实延迟。

`hold` 在扣住其余输出之前，允许 300 毫秒真实时间让在途输出落下。它会等到扣住真正生效，然后再等待 100 毫秒；常规的 20 秒实时等待超时仍然适用。`release` 以真实时间等待直到每个面板都解析完了它扣住的输出，然后等待 450 毫秒再稳定；`rtt` 和在线状态命令等待 450 毫秒再稳定。

对在线状态命令而言，`<name>` 是另一客户端的发起机器，而不是要查询的主机。布置出的身份使用 tailnet 认证和当前主机的执行用户；若主机没有身份链，则用 `<identity>` 中 `@` 之前的部分。当该机器上没有任何人接入时，`peer-leave` 会失败。

`tern ctl state` 没有专门的 RTT、输出扣留或对端在线状态字段。用面板输出和 `shot` 检查预测回显；打开主机弹窗检查在线状态。`hosts.current` 标识在线状态命令所影响的主机。

```text
ready
remote loopback can@devbox
agent-command "env -i HOME=$HOME TERM=$TERM PS1='devbox$ ' /bin/sh -i"
block agent
zoom
ready
remote rtt devbox 400
type "echo"
expect "echo"
remote hold devbox
type " hello"
shot remote-echo
remote release devbox
expect "echo hello"
shot remote-echo-landed
```

## 另请参阅

- [脚本](/notes/tern/scripts/)：运行命令、语法与时序。
- [终端与面板](/notes/tern/scripts/terminal/)：shell 就绪、键入与输出。
- [偏好设置](/notes/tern/scripts/prefs/)：主机设置与更新提议。
- [控制命令](/notes/tern/scripts/control/)：状态与 UI 检查。
- [调试](/notes/tern/guides/debugging/)：驱动正在运行的窗口。
