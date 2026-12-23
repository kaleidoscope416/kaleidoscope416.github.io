---
title: "故障排查"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/troubleshooting"
published: true
---

## macOS 权限

macOS 在程序访问本地网络、读取某些文件夹或快速启动前会先询问。你在 Tern 中运行的程序运行于 Tern Daemon，因此 Tern 和 Tern Daemon 都需要这些权限。**Set up macOS permissions**（在命令面板中，或 Settings › General › System › macOS permissions）在一个地方统一授予：

- **Local Network**: Tern 中的程序可以访问你网络上的机器（其他电脑、OrbStack 和 multipass 虚拟机、设备）。没有它，它们无法连接本地地址。
- **Full Disk Access**: 程序可以读取每个文件夹，包括 macOS 保护的那些。
- **Developer Tools**: 新程序立即启动。

如果 **Start at login** 是灰色的，说明 Tern 的后台项在
System Settings › General › Login Items & Extensions 中被关闭了：先在那里打开。

## Linux

- **Start at login**（Settings › Sessions › Daemon）会向 `~/.config/autostart`（`$XDG_CONFIG_HOME/autostart`）写入一条自启动记录。如果桌面把该记录关掉了（`Hidden=true` 或
  `X-GNOME-Autostart-enabled=false`），开关会显示为关闭；在 Tern 或你桌面的启动设置中重新打开即可。
- **通知**经由桌面的通知服务发送（D-Bus 上的
  `org.freedesktop.Notifications`）。没有运行通知守护进程时，agent 和程序的通知不会显示为系统通知。
- **托盘图标**需要有状态通知器托盘的桌面，如 KDE Plasma。
- **渲染**：如果窗口绘制缓慢或根本不绘制，Settings › Advanced
  › Rendering › Renderer 可以换一个渲染器。GPU 绘制需要 Mesa 的 Vulkan 驱动。

## 窗口关闭后程序被结束

Settings › Sessions › Daemon 说明会话守护进程是否在运行。当它显示
**Unavailable** 时，程序会随窗口一起结束。退出并重新打开 Tern，或在 shell 中运行 `tern restart`，会以当前安装的版本重新启动 Tern。**Restart session daemon** 会以你当前运行的构建重启一个正在运行的守护进程；在 macOS 和 Linux 上你的程序会继续运行。

## 远程主机

`tern remote doctor [user@]HOST` 检查连接的每一步并指出哪一步失败，附带修复办法。见 [Remote Hosts and
Phones](remote.md#when-a-host-doesnt-connect)。

## 日志

每个 Tern 进程（窗口、会话守护进程、远程和 web 服务器）都保留一份日志，包括崩溃及其回溯：

| 系统 | 文件夹 |
| --- | --- |
| macOS | `~/Library/Logs/Tern` |
| Windows | `%LOCALAPPDATA%\Tern\Logs` |
| Linux | `~/.local/state/tern/logs` |

**Open logs and app state**（也在 Settings › Advanced › Diagnostics）在 Files 窗格中打开日志文件夹，旁边是 Tern 当前显示内容的快照。`STENCIL_LOG` 环境变量设置日志记录的详细程度。**Open app data folder** 打开 Tern 的状态文件夹。

Settings › Advanced › Diagnostics › Send crash reports 在 Tern 崩溃或桌面界面在更新期间停止响应时，向 Stencil 发送堆栈跟踪、最近的日志行以及系统和 GPU 详情。关闭发送时，报告保留在日志文件夹里。

## 报告问题

请附上版本号（Settings › General）和出问题进程的日志。**Help & documentation** 打开这些文档。
