---
title: "远程主机与手机"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/remote"
published: true
---

Tern 可以把另一台机器的会话显示在你的窗口里，就像它们在本地运行一样：它们的 shell、agent 和文件都运行在那台机器上。手机和平板的工作方式相同，以你的电脑作为主机。

## 添加主机

**Add remote host…** ⌃⌘N (Ctrl+Shift+Y) 通过你自己的 `ssh` 配置一台机器，因此你的 `~/.ssh/config`、密钥和跳板机都会生效。它会登录，在需要时安装 Tern（装在你的家目录，绝不使用 `sudo`），以你的用户身份启动 Tern 的远程服务，把本设备的密钥加入主机的 `authorized_keys` 并固定主机的密钥。从 shell 也可以：

```sh
tern remote setup [user@]HOST[:SSH-PORT]
```

之后 Tern 通过 UDP 端口 8376 连接，或在该端口无法到达时经由 Stencil 的中继。

在 macOS 上，无需任何人在桌面登录，关闭 SSH 或从桌面注销也不会停止该服务。再次运行 **Add remote host…** 可把较早的安装移出桌面会话；其主机密钥保持不变。默认情况下，桌面登录或另一次 SSH 配置会在重启后启动每用户服务。若要无人值守启动，请在下方选择加入。

## 使用主机

| 命令 | 作用 |
| --- | --- |
| **Switch host…** ⌃⌘H (Ctrl+Shift+J) | 显示另一台主机的会话 |
| **Switch host window…** | 在这里显示当前主机的另一个窗口：其窗口在那边运行的会话，或某个窗口留在后台运行的会话 |
| **New session on host…** | 在那边启动一个会话 |
| **Disconnect from host…** | 关闭连接；主机上的程序继续运行 |
| **Forget saved host…** | 把一台主机从列表中移除 |
| **Update remote host…** | 更新运行较旧 Tern 的主机（也可用 Settings › Hosts 中该行的 **Update**，或 `tern remote update HOST`）：它会在那边安装最新构建，无需登录，你在那边的会话继续运行 |

连接时，如果主机没有为这个窗口保留会话，它会为你在主机上打开一个会话。如果主机的其他窗口正在运行会话，**Add remote host…**
随后会列出它们：选一个即可附着上去（窗口会记住这个选择），或按 Esc 保留新会话。从 shell：

```sh
tern remote windows HOST          # the host's windows and what they run
tern remote attach HOST [WINDOW]  # show one of them in Tern
```

`tern remote attach` 在只有一个窗口运行会话时直接选它，否则询问选哪个；`1` 指主机的第一个窗口。

Files 窗格可作用于主机的文件；**Files: Upload files to remote
folder…** 和 **Files: Download to this machine** 在两台机器之间复制。在主机的 shell 中，`tern download PATH` 和 `tern upload` 同样如此。

Settings › Hosts 列出你使用的主机、SSH 配置里的主机，以及 Tern 已固定的主机密钥。**Connection notices** 在主机无法到达或掉线时提示。**Remote panes reach localhost on** 选择远程窗格的浏览器块打开谁的 `localhost`：远程主机的（默认）还是本机的。Settings › Sessions › At launch › Reconnect to
remote hosts 会在 Tern 启动时重新连接上一个窗口使用的主机。

## 让 Mac 开机即无人值守服务

要让你的**自己的账户**在重启后、*任何登录之前*就担任主机，请在 Mac 上以你自己的身份运行以下命令。不要用 `sudo`：

```sh
tern remote install --user --at-boot
```

它现在就启动同一个服务，并在你自己的 crontab 中加入一条 `@reboot` 记录。你的主机密钥和已授权的客户端保持不变。要停止开机自启，用 `crontab -e` 移除 Tern 的 `@reboot` 行。如果这台 Mac 不允许你的账户使用 cron，Tern 会报告失败；服务在重启前仍会运行。FileVault 在等待启动盘解锁期间，任何服务都无法启动。

### 服务多个账户

只有**系统服务**需要管理员安装：它让客户端以不同的本地用户登录。要用它替代每用户主机：

```sh
sudo tern remote install --allow "$(id -un)"
sudo launchctl bootstrap system /Library/LaunchDaemons/so.stencil.tern.remote.plist
```

两个服务监听同一端口。如果你从每用户服务切换过来，先把 `so.stencil.tern.remote.plist`，以及（如果存在）
`so.stencil.tern.remote-login.plist` 移出 `~/Library/LaunchAgents/`。用 `launchctl bootout user/$(id -u)/so.stencil.tern.remote`
停止已加载的任务（较早的仅桌面安装改用 `gui` 而非 `user`）。

系统服务有自己的访问策略和主机密钥。重新连接时，把其新指纹与 `sudo tern remote host-key` 核对。

## 把这台机器开放为服务

开启 **Settings › Hosts › Sharing › Share sessions** 可向你的其他设备开放这台电脑的会话，macOS、Linux 和 Windows 皆可。要配对手机，在这里选择 **Connect from mobile…**，并用 Android 或 iOS 上的 Tern 扫码。另一台电脑则用 **Add remote host…**（[添加主机](#adding-a-host)）连接，这需要这台电脑上有 SSH 服务器（Windows 上为 OpenSSH Server 可选功能）。

从 shell：

- `tern remote install --user` 配置你自己的远程服务，并打印要求客户端信任的主机密钥指纹。
- `sudo tern remote install`（macOS 和 Linux）配置系统服务，允许多个用户登录。它以 root 运行 Tern，因此只运行一份仅 root 能更改的副本：如果你从自己可以更改的 Tern 安装（在 `~/.local/bin`，或你拥有的应用包），它会把 Tern 复制到
  `/usr/local/lib/tern-remote`（Linux）或 `/Library/Application Support/Tern`
  (macOS) 并运行该副本，该副本会自我更新。再次运行可把较旧的系统服务迁移到这份副本上。
- `tern remote serve --user` 在前台运行该服务。为了找到它的对外地址，服务每隔约五分钟询问公共 STUN 服务器（Cloudflare、
  Google、Twilio），与期间应答的最多两个保持映射开放，并请路由器转发其端口
  (NAT-PMP, PCP, UPnP)。`--no-stun` 和 `--no-portmap` 可关闭这些，适合客户端通过局域网或 VPN 地址、或经由中继到达的主机。
- `tern remote host-key --user` 再次打印主机密钥。
- `tern remote pair` 打印一个把手机与这台电脑配对的码，与 **Connect from mobile…**
  显示的一样，适合没有窗口的电脑。
- `tern remote trust HOST[:PORT] SHA256:…`（在连接设备上）固定一台主机的密钥，如同 `host-key` 打印的那样。
- `tern remote hosts`、`tern remote discover` 和 `tern remote forget
  ADDRESS` 列出已保存的主机、查找附近的主机并忘记一台。

### 主机密钥与端点 id

主机用后量子主机密钥自证：Ed448 与 ML-DSA-44 签名一起使用。其**端点 id** 标识该密钥，因此通过端点 id 连接的设备（`user@<endpoint id>`，经由中继）无需信任提示。`tern remote host-key` 将其打印为以 `01` 开头的 66 位十六进制；同一 id 也可读作 53 个小写字母和数字，即配对码使用的形式：

```json
{"endpoint_id":"01…","fingerprint":"SHA256:…"}
```

用后量子密钥出现之前的 Tern 配置的主机，会在其服务下次启动时生成新密钥，并把旧的 Ed25519 密钥保留在旁边。到 2027 年 1 月 7 日为止，旧密钥为新密钥作担保：固定了旧密钥的设备照常连接，然后自行把主机迁到新密钥（其固定记录、已保存的主机、其端点 id），无需询问。只要主机仍有旧密钥，`tern remote host-key` 也会把它打印为
`legacy_endpoint_id` 和 `legacy_fingerprint`。自 2027 年 1 月 7 日起旧密钥将被拒绝：此后尚未连接过的设备必须用新端点 id 连接，或用 `tern remote trust` 固定新指纹。

## 手机与平板

iPhone、iPad 和 Android 上的 Tern 可操控你电脑的会话。在电脑上，**Connect from mobile…** 显示一个供应用扫描的配对码；`tern remote pair` 在终端里打印一个。获取应用、配对以及按地址添加主机见
[Tern on iPhone, iPad and Android](/notes/tern/guides/mobile/)。

配对的电脑在应用关闭时也能到达手机：开始等待你的 agent 会发送通知，agent 工作期间，实时活动（iOS）或常驻通知（Android）显示它们在做什么。
Settings › Agents › Notifications › Live Activity 可关闭。

## 主机连不上时

```sh
tern remote doctor [user@]HOST
```

会逐步单独测试这台机器与主机之间的每个环节（地址、
你的密钥、到端口的 UDP、中继、固定的主机密钥和登录），并为每一步打印 `ok`、`warn`、带修复办法的 `FAIL`，或 `skip`。在主机上，`tern remote doctor --host` 检查服务这一侧。
