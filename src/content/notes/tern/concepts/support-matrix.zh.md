---
title: "支持矩阵"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/concepts/support-matrix"
published: true
---

插件在 macOS、Linux 和 Windows 桌面上完整运行。iOS 客户端只运行 window 半，web 标签页完全不运行 Lua；但两者仍然显示其 host 的插件产出的块和透镜视图。本页按能力逐项细分。

## 各平台的能力

| 能力 | macOS | Linux | Windows | iOS | Web 标签页 |
| --- | --- | --- | --- | --- | --- |
| Host 半（`host` 入口） | 有，在守护进程中 | 有，在守护进程中 | 有，在守护进程中 | 无；跳过 host 入口 | 无 |
| Window 半（`window` 入口） | 有 | 有 | 有 | 有 | 无 |
| 原生代码生成（`tern.runtime.jit`） | 有，在 Luau 代码生成器支持的 CPU 上 | 同左 | 同左 | 无；始终解释执行 | 不适用 |
| `tern.process.run` | 有 | 有 | 有 | 抛出 `tern.process is not available on iOS` | 不适用 |
| `tern.fetch` | 有 | 有 | 有 | 有 | 不适用 |
| 插件块可见 | 有 | 有 | 有 | 有，来自所连主机 | 有，来自服务主机 |
| 透镜视图可见 | 有 | 有 | 有 | 有，来自所连主机 | 有，来自服务主机 |
| 插件 CSS | 本地包与所连远程主机 | 同左 | 同左 | Files 应用中的包与所连主机 | 服务主机的清单 `styles`；没有 `tern.css` |
| `tern plugin` CLI | 有 | 有 | 有 | 无 | 无 |
| plugins 文件夹监视 | FSEvents | inotify | `ReadDirectoryChangesW` | 每 2 秒轮询 | 不适用 |
| `tern.runtime.os` | `"macos"` | `"linux"` | `"windows"` | `"ios"` | 不适用 |

## 说明

**桌面。** 在三个桌面平台上，会话守护进程运行 host 半，每插件一个工作线程，每个窗口在其 UI 线程上运行 window 半（[架构](/notes/tern/concepts/architecture/)）。不用守护进程运行自己面板的窗口，改在自己进程内运行 host 半。守护进程在 macOS 和 Linux 上经由 Unix 套接字、在 Windows 上经由命名管道访问；插件对此毫无感知。保持 shell 运行的守护进程就地升级仅限 Unix；在所有平台上，插件块都在守护进程重启后从其保存的状态回归（[生命周期与重载](/notes/tern/concepts/lifecycle/#daemon-restart-and-upgrade)）。

**JIT。** 桌面发布构建包含 Luau 的原生代码生成器，并在 CPU 受支持时使用它；否则解释运行。macOS 应用以 `com.apple.security.cs.allow-jit` 签名，让 hardened runtime 允许它所需的可执行内存。`tern.runtime.jit` 和 `tern plugin list --json` 的 `jit` 字段报告它。插件代码在两种方式下行为相同。参见[运行时、预算与 JIT](/notes/tern/concepts/runtime/#jit)。

**iOS。** iOS 上的 Tern 是客户端：它的 shell 和 host 半运行在其所连的主机上。window 半从应用的 `Documents/Plugins` 文件夹（Files 应用：On My iPhone 或 iPad › Tern › Plugins）加载，并以解释器运行。没有命令行和 `git`：把包文件夹拷贝进那个文件夹，用 Preferences › Plugins 或 palette 的 Reload plugins。因为该文件夹无法被原生监视，Tern 每 2 秒轮询它。`tern.fs` 在 iOS 允许应用触达的范围内可用，`tern.process.run` 抛错，而 `tern.fetch` 可用。iOS 上的 window 半仍对窗口中的每个面板生效，而那些面板全部属于远程主机。

**Web 标签页。** web 标签页（`tern web serve`）只有一个 host，即服务该页面的机器，并且不加载自己的任何插件。它接收该 host 的目录，因此它打开与其他每个副本相同的透镜块，显示插件块、透镜视图和效果（提示条、剪贴板、打开动作）。它还从该目录安装 host 上 Ready 插件的清单 `styles`，安装为 `plugin:0:<id>:styles`，使插件块和透镜视图看起来与桌面窗口中一样，并在 host 的插件重载时重新安装。window 半用 `tern.css` 添加的样式表永远到不了它，因为那里不运行任何 window 半。

**插件 CSS。** 窗口把其自身 plugins 文件夹中、设置允许的每个包的清单 `styles` 安装为 `plugin:local:<id>:styles`，外加其 window 半用 `tern.css` 添加的样式表。每台所连远程主机的 Ready 插件从该主机的目录贡献 `plugin:<host>:<id>:styles`；没有 window 运行时的 web 标签页，也以同样方式安装其服务主机的。参见 [Chrome 与样式](/notes/tern/guides/chrome/)。

**监视。** 在原生监视覆盖不了树的地方（网络卷、Linux 的 inotify 监视耗尽），桌面构建退回到 iOS 使用的同一个 2 秒轮询。参见[生命周期与重载](/notes/tern/concepts/lifecycle/#watching)。

## 相关页面

- [架构](/notes/tern/concepts/architecture/)：每半各运行在哪里，为什么这样分。
- [信任与安全](/notes/tern/concepts/security/)：每半在每台机器上能触达什么。
- [限制](/notes/tern/reference/limits/)：预算与大小，在所有平台上相同。
