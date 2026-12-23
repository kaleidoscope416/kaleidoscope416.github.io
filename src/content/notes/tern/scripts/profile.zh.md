---
title: "Profile 块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/profile"
published: true
---

`profile` 将采样的调用栈以火焰图打开，录制在任务管理器块中选中的进程，并驱动图形与函数表。录制的 fixture 适合获得可重复的截图；也可以录制真实进程来观察它把时间花在哪里。

## 打开与录制

| 命令 | 作用 |
| --- | --- |
| `profile fixture <name>` | 在聚焦面板旁边的新块中打开名为 `<name>` 的已提交 profile。 |
| `profile open <path>` | 在新的 profile 块中打开当前主机上的采样报告、折叠栈文件或 Chrome/V8 `.cpuprofile`。 |
| `profile record` | 打开一个新块，录制聚焦任务管理器块中选中的进程。 |
| `profile stop` | 提前结束聚焦 profile 块的录制，并保留采样。 |

fixture 位于 `app/tern/goldens/fixtures/profile`。名称不含扩展名：Tern 先尝试 `<name>.sample.txt`，再尝试 `<name>.folded`。未知 fixture 会让命令失败。发行构建的 fixture 准备见 [fixture 设置](/notes/tern/scripts/#fixtures)。包含空格的路径或名称要加引号。

Chrome 和 V8 的 `.cpuprofile` 文件也可以通过正常的文件打开途径在剖析器中打开，包括 Files 面板、`tern open` 以及系统的"打开方式"操作。远程主机上的文件会在其主机上读取。报告按钮打开 profile 的来源；导入的 profile 不能再次录制。存在时间差时，图形与函数占比按经过时间加权；没有时间差时，它们显示采样数。

`record` 要求一个聚焦的任务管理器块且其中恰好选中了一个进程；否则失败。块在该任务管理器的主机上打开。录制最长持续 20 秒真实时间。启动后它会等待 1,500 毫秒再稳定，而不是等整段录制结束。采样使用平台的录制器：macOS 上是 `sample`，Linux 上是 `perf`，Windows 上是原生采样器。权限与可用的采样工具可能让录制无法进行。如果 Tern 没有缓存文件夹来保存录制，它会显示 toast，而不是打开块。

`fixture`、`open` 和 `stop` 等待聚焦的块显示出图形或错误，然后等待 400 毫秒再稳定。真实工作等待在 20 秒后超时并失败。块中显示的文件或录制错误会完成该等待；它本身并不构成命令失败。`stop` 要求有聚焦的 profile 块，但如果录制已经结束，则无需再调用它。

这些命令在无头运行和原生窗口中可用；web 客户端不运行脚本。profile 块与文件块一样，通过其主机的文件中心读取文件，因此浏览器标签页可以显示其所在服务器机器上的桌面窗口录制出的 profile 的图形。超过 256 MiB 的文件会显示错误而不是图形。

桌面窗口自己采样本机的进程。其他主机的进程（远程主机的，或浏览器标签页所连接服务器机器的）由那台主机的会话守护进程采样，它把 profile 写入自己的缓存。录制属于守护进程：链路中断、标签页重载和窗口关闭都不会打断它，且每个显示该块的窗口都跟随它，也都可以停止它。运行过于陈旧、无法录制 profile 的 Tern 的主机会打开一个提示更新的块；录制完成前重启的主机会把它显示为已中断。

## 导航与高亮

| 命令 | 作用 |
| --- | --- |
| `profile zoom <function>\|root` | 放大到该函数最重的框；`root` 显示整个 profile。 |
| `profile select <function>` | 显出并选中该函数最重的框。 |
| `profile hover <function>` | 显出该函数最重的框并把指针移到其上。 |
| `profile pick <function>\|none` | 高亮该函数的每一次调用；`none` 清除所选函数。 |
| `profile find [<text>]` | 搜索 profile 并高亮匹配的函数；不给文本或给 `""` 清除搜索。 |

这些命令作用于聚焦的 profile 块，下方的所有显示命令也一样。没有聚焦块时它们会失败。函数查找要求图形已加载。它先尝试完整的函数名，再尝试其缩短后的名称，再尝试包含给定文本的名称。有多个匹配时，选择总采样数最大的那个。找不到匹配的函数，或对 `zoom`、`select` 或 `hover` 而言函数没有图形框，都会让命令失败。包含空格的函数名要加引号。

搜索文本以小写存储。`pick` 高亮所有调用，而 `select` 和 `hover` 只针对一个框。`root` 与 `none` 分别是各自命令的保留字。每条命令等待 400 毫秒再稳定。

## 显示与函数表

| 命令 | 作用 |
| --- | --- |
| `profile invert on\|off` | 显示自底向上的栈（`on`）或自顶向下的栈（`off`）。 |
| `profile idle on\|off` | 显示或隐藏处于空闲等待的采样。 |
| `profile thread <name>\|all` | 显示某一个具名线程，或全部线程。 |
| `profile sort self\|total` | 按自身时间或总时间为函数表排序。 |

新块初始为自顶向下，隐藏空闲采样，显示全部线程，搜索为空，函数表按自身时间排序。线程名必须精确匹配；未知线程会失败。`all` 恢复显示全部线程。开关要求 `on` 或 `off`；排序要求 `self` 或 `total`。这些命令等待 400 毫秒再稳定。

## 状态

`tern ctl state` 在 `profile_blocks.blocks` 中报告 profile 块。每个条目含 `id`、`process`、`pid` 和 `show`。后者可以是 `blank`、`sampling`、`reading`、`elsewhere`、`interrupted`、`failed` 或 `ready`。打开或停止录制后请检查它，因为块中显示的错误同样会完成那些命令的等待。

图形命令更新 `focus`（缩放）、`selected`、`picked` 和 `query`。处于根时 `focus` 为 null。显示命令更新 `inverted`、`show_idle`、`thread`（全部线程时为 null）和 `sort`。条目还报告 `samples`、`hidden`、`nodes`、`depth`、`threads`、`span`、`functions` 和 `side`。`weight_unit` 是 `samples` 或 `microseconds`：`samples` 与 `hidden` 以该单位保存权重。

## 示例

打开已提交的 Tern profile，放大到它的样式刷新，并显示一个匹配函数的悬停卡片：

```text
ready
profile fixture tern
zoom
profile zoom "<stencil_ui::tree::Document>::flush"
profile find "stencil_ui::style"
profile hover "stencil_ui::style::visit_children"
wait 300
shot profile-zoom
```

录制任务管理器块中选中的 Tern 进程，然后提前停止：

```text
ready
procs open
wait 2500
procs select "tern"
profile record
shot profile-record
profile stop
shot profile-recorded
```

## 另请参阅

- [任务管理器](/notes/tern/scripts/procs/)：选择要录制的进程。
- [终端与面板](/notes/tern/scripts/terminal/)：面板聚焦与面板缩放。
- [Harness 命令](/notes/tern/scripts/harness/)：指针输入与截图。
- [脚本](/notes/tern/scripts/)：语法、时序与 fixture 设置。
- [调试](/notes/tern/guides/debugging/)：驱动正在运行的窗口。
