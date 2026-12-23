---
title: "入门"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/getting-started"
published: true
---

## 安装

在 macOS 和 Linux 上，在终端中运行：

```sh
curl -fsSL https://stencil.so/tern.sh | sh
```

在 Windows 上，在 PowerShell 中运行：

```powershell
irm https://stencil.so/tern.ps1 | iex
```

安装程序会为你的机器下载最新发布版本，对照该版本的签名清单进行校验，然后把 Tern 安装到它自我更新的位置：

- **macOS:** `/Applications` 中的 `Tern.app`（当你没有 `/Applications` 的写权限时则装到 `~/Applications`）。
- **Linux:** `~/.local/share/tern/build`，`tern` 命令链接到 `~/.local/bin`，并把 Tern 加入你的应用菜单。
- **Windows:** Tern 自己的安装程序，仅为当前账户运行：Tern 位于 `%LOCALAPPDATA%\Programs\Tern`，有开始菜单项，`tern` 命令进入你的 `PATH`。

在 Linux 上，浏览器块需要一个 Web 引擎，Tern 会在安装过程中加载它（可选）：WPE WebKit 2.0（Debian 和 Ubuntu 为 `libwpewebkit-2.0-1
libwpebackend-fdo-1.0-1`，Fedora 为 `wpewebkit wpebackend-fdo`，Arch 为 `wpewebkit`）或 WebKitGTK 4.1（`libwebkit2gtk-4.1-0`）。

要安装某个特定版本，或卸载 Tern（你的设置和会话会保留）：

```sh
curl -fsSL https://stencil.so/tern.sh | sh -s -- --version 0.9.60
curl -fsSL https://stencil.so/tern.sh | sh -s -- --uninstall
```

```powershell
& ([scriptblock]::Create((irm https://stencil.so/tern.ps1))) -Version 0.9.60
& ([scriptblock]::Create((irm https://stencil.so/tern.ps1))) -Uninstall
```

每个构建版本及其磁盘映像、安装程序和压缩包，以及 iPhone、iPad 和 Android 应用，也都可以在
[build.stencil.so/tern](https://build.stencil.so/tern) 下载：

- **macOS:** 打开磁盘映像，把 Tern 拖到 Applications。如果你的 shell 找不到 `tern` 命令，Tern 会把它链接到你 shell 搜索路径中第一个命中的 `~/.local/bin`、`~/bin`、`/usr/local/bin` 或 `/opt/homebrew/bin`。
- **Windows:** 运行安装程序。它、便携 ZIP 中的 `tern.exe` 以及 `tern.com` 控制台启动器均由 **Stencil Labs, Inc.** 签名，可在**Properties › Digital Signatures**中查看。安装程序可以为文件夹添加**Open in
  Tern**，并把 Tern 加入**Open with**；Settings › General › System › Explorer integration 可随时开启或关闭该功能。
- **Linux:** 解压适合你机器的压缩包并运行 `tern/tern`。构建页面列出每个文件的 SHA-256，方便你用 `sha256sum` 比对。
- **手机和平板：** 见 [Tern on iPhone, iPad and
  Android](../guides/mobile.md)。

## 首次启动

Tern 会打开一个带 shell 块的窗口：一个在你的起始文件夹中运行登录 shell 的终端。无需任何配置：

- shell 就是你的登录 shell。Settings › General › Shell › Shell 可以选择别的 shell。
- Tern 的 [shell 集成](/notes/tern/guides/shell/)在你自己的启动文件之后自动加载。它为 Tern 提供提示符、命令及其退出状态、目录和标题。
- 你的程序运行在会话守护进程中，因此关闭窗口后它们仍在运行。见 [Tabs, Panes and
  Sessions](tabs-panes-sessions.md#the-session-daemon)。

在 macOS 上，运行一次 **Set up macOS permissions**（也在 Settings › General ›
System 中），让 Tern 和 Tern Daemon 能访问你的本地网络、读取所有文件夹并快速启动程序。见
[Troubleshooting](/notes/tern/guide/troubleshooting/#macos-permissions)。

## 登录

没有账户，Tern 也能正常工作并自我更新。**Sign in to Stencil** 添加 Stencil Cloud；**Sign out of Stencil** 则登出。

## 更新

Settings › General 显示 Tern 正在运行的版本。开启 **Update
automatically** 后，Tern 每小时检查一次，在后台下载新构建，并在你退出时安装。**Check for updates** 立即检查，**Restart to update** 则立刻安装已下载的构建。在 macOS 和 Linux 上，更新期间你的程序会持续运行。

Tern 会保留被更新替换掉的版本。如果新版本有问题，**Check for updates** 旁的 **Go back to <version>**（或命令面板中的 **Go back to the
previous version**）会重新安装它并重启 Tern。之后 Tern 会跳过你放弃的这个版本，即使你手动检查更新也是如此，并照常安装下一个更新的版本。

**What's new: release notes** 显示改动内容。
