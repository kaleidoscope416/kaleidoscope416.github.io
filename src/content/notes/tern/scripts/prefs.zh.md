---
title: "偏好设置"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/prefs"
published: true
---

`prefs` 驱动设置窗口：打开某个页面、搜索其中的设置、预览窗口主题，或提供固定的主机密钥。可以用它截取设置界面，并借助 harness 的点击和键盘命令触达各个控件。

## 打开与关闭

| 命令 | 作用 |
| --- | --- |
| `prefs [<page>]` | 打开指定页面并聚焦搜索框。不指定页面时，使用上次选中的页面；若从未选中过，则使用 General。 |
| `prefs close` | 关闭设置窗口，保存未完成的编辑，并把焦点交还给终端。若已关闭则不做事。 |

页面名称为小写且区分大小写：

| 页面 | 设置 |
| --- | --- |
| `general` | Shell、agent 命令、标签页与选择。 |
| `appearance` | 主题、外观与界面风格。 |
| `terminal` | 程序表面与内置 profile。 |
| `lenses` | 每个内置命令镜头一个开关。 |
| `databases` | SQLite 块。 |
| `notebooks` | Notebook 内核、编辑、运行、输出与保存。仅桌面端。 |
| `carly` | 模型、记忆、语音与心跳。仅桌面端。 |
| `keyboard` | 快捷键。 |
| `git` | Git 块与聚焦的仓库。仅桌面端。 |
| `plugins` | 插件的加载、重载与安装。 |
| `sessions` | 会话守护进程与启动。 |
| `hosts` | 远程主机与固定密钥。 |
| `advanced` | 文件与一次性提议。 |

未知页面或子命令会失败并列出可用页面名。在 iOS 和 web 构建上，`notebooks`、`carly` 和 `git` 不是有效的页面名。有效页面或 `close` 之后的尾部实参会被忽略。

`tern ctl state` 在 `prefs.page` 中报告选中的页面。窗口关闭时 `prefs` 为 `null`。关闭也会结束临时的主题与提示符预览。

## 搜索与预览

| 命令 | 作用 |
| --- | --- |
| `prefs search [<query>]` | 设置搜索查询，必要时打开设置窗口。省略查询或传入 `""` 会清空搜索。 |
| `prefs preview <theme>` | 在整个窗口上预览目录中的一个主题，就像鼠标悬停在其画廊瓷贴上一样。 |

搜索跨页面查找设置，而不只限于当前选中的页面。搜索和预览会把其余所有单词用空格连接；多词文本请加引号以明确其边界。预览需要非空的主题名，目录中不存在该主题时会以 `no theme called …` 失败。它不打开设置窗口，也不保存主题；请先打开 `prefs appearance` 才能看到它的画廊瓷贴。关闭设置窗口会恢复已保存的主题。

`tern ctl state` 暴露 `prefs.query` 和 `prefs.preview`（被预览的主题名，或 `null`）、`prefs.wide`（页面是显示为带标签的一列，还是小窗口的图标条）以及 `prefs.peek`（设置窗口是否被保持为可透视）。`prefs.prompt_preview` 描述通过 Terminal 页面控件控制的提示符预览；它没有单独的 `prefs` 子命令。

以下示例遵循 Appearance golden：

```text
ready
prefs appearance
prefs preview "nord"
shot prefs-appearance
prefs close
```

Keyboard golden 搜索包含 split 的快捷键行和设置：

```text
ready
prefs keyboard
shot prefs-keyboard-table
prefs search "split"
shot prefs-keyboard
prefs search
prefs close
```

## 固定主机密钥

| 命令 | 作用 |
| --- | --- |
| `prefs known-hosts <file>` | 让 Hosts 页面从这个文件读取固定密钥，而不是 Tern 正常的 `known_hosts` 文件，并刷新该页面。 |

文件实参是必需的；其余所有单词会被连接成它的路径。绝对路径按原样使用。当前目录下存在的相对路径就在该处使用；否则会针对 fixture 根目录解析（见 [Fixtures](/notes/tern/scripts/#fixtures)）。解析该根目录可能失败。该命令不要求解析出的文件存在，也不会打开 Hosts 页面。

Hosts golden 会使用 `prefs known-hosts "goldens/fixtures/known_hosts"`，随后是 `prefs hosts`。除此之外，无头运行没有默认的固定密钥文件；普通窗口使用 Tern 的正常文件。提供的路径不会出现在 `tern ctl state` 中，而且仅更改它不会选中任何页面，也不会改变 `prefs.page`。

## 时序

每条成功的 `prefs` 命令都会等待 450 毫秒的动画时间再稳定。它们都不等待 shell、连接或其他实时操作，也没有命令专属的实时超时。这些命令在无头运行和普通窗口中都能工作；上述页面可用性限制仍然适用。

## 另请参阅

- [脚本](/notes/tern/scripts/)：语法、运行脚本与 fixture。
- [Harness 命令](/notes/tern/scripts/harness/)：点击设置与截取屏幕。
- [终端与面板](/notes/tern/scripts/terminal/)：直接设置字体与主题。
- [远程主机](/notes/tern/scripts/remote/)：为 Hosts 页面准备主机。
- [调试](/notes/tern/guides/debugging/)：偏好设置中的插件状态。
