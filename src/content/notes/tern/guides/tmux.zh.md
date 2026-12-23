---
title: "Tern 中的 tmux"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/tmux"
published: true
---

tmux 在 Tern 面板中像其他任何程序一样运行，而 Tern 能理解它显示内容的很大一部分。本页涵盖当普通的 `tmux` 在面板中运行时 Tern 增加了什么、tmux 的控制模式（`tmux -CC`）——它把 tmux 会话显示为 Tern 的标签页和面板——以及与之配套的设置，还有哪些东西无法穿过 tmux 到达 Tern。

## 可用的功能

| 功能 | 方式 |
| --- | --- |
| 状态栏 | Tern 把 tmux 会话的窗口绘制为自己的状态栏，采用面板标题的外观；点击可切换窗口。用 Settings › Appearance › Panes › **tmux status line**（`tmux_status`，默认开启）关闭。 |
| 面板的目录 | tmux 把它的 shell 写出的 OSC 7 留给了自己，因此 Tern 改为询问 tmux：运行 tmux 的面板工作在它的 tmux 客户端显示的那个 tmux 面板的目录（`pane_current_path`），而不是 tmux 启动的位置。 |
| tmux 面板中的 TSP 程序 | 在 tmux 面板中说 TSP 的程序由 Tern 绘制在 tmux 客户端的网格之上，与 tmux 外一样。按键仍发给 tmux；对这类程序的点击或滚动会发给它。程序通过 `@tern-tsp` 会话选项检测这一点（见 [握手](/notes/tern/protocol/handshake/#inside-tmux)）。 |
| 针对 Tern 自家面板的 tmux 按键 | Settings › Keyboard › Preset › **Shortcuts** › tmux（`"keymap": "tmux"`）把 tmux 的前缀表绑定到 Tern 的分屏、标签页和布局。**Prefix**（`keymap_prefix`，默认 `ctrl+b`）设置前缀键；连按两次会把它发给程序，因此面板中的 tmux 仍能收到它。 |

要观察一个会话，Tern 的守护进程通过与面板中客户端相同的 tmux 可执行文件、socket 和 `TMUX_TMPDIR`，连接一个自己的控制模式客户端（`tmux -C attach-session -f ignore-size`）。它从不改变会话的尺寸，因此不会在其他连接面前显示为一个更小的客户端。

```json
{
  "tmux_status": true,
  "keymap": "tmux",
  "keymap_prefix": "ctrl+a"
}
```

## tmux 窗口作为 Tern 标签页（`tmux -CC`）

在一个面板中运行 `tmux -CC`（或 `tmux -CC attach`，也可以通过 `ssh` 或 `tern ssh`），就像在 iTerm2 中那样。tmux 不再在那里绘制自己的屏幕，而是每个 tmux 窗口打开为一个以其命名的 Tern 标签页，其中每个 tmux 面板打开为一个 Tern 面板，布局按 tmux 的排布。会话的当前窗口显示出来。

| 方面 | 方式 |
| --- | --- |
| 打字、粘贴 | 在某个 tmux 面板对应的 Tern 面板中，按键和粘贴会发往那个 tmux 面板。tmux 自己的前缀键不生效：请使用 Tern 的快捷键。 |
| 尺寸 | 调整窗口大小或拖动分隔条会把 tmux 窗口和面板调整到匹配。 |
| tmux 中的变化 | 从 tmux（另一个客户端、脚本、钩子）打开、关闭、分屏、重命名或重排的窗口和面板会立即在 Tern 中显示。 |
| 关闭面板 | 关闭某个 tmux 面板对应的 Tern 面板会杀掉那个 tmux 面板。 |
| 脱离 | 在运行 `tmux -CC` 的面板中按 Escape，或在任意 tmux 面板中运行 `tmux detach`，或关闭那个面板：标签页关闭，会话在 tmux 中继续。再次运行 `tmux -CC attach`，从任何机器都可以，会把它们带回来。 |

运行 `tmux -CC` 的那个面板留在它的标签页中，在会话显示期间不接收其他按键。

## 不可用的功能

Tern 不会解开 tmux 的 DCS 透传（`ESC P tmux; … ESC \`）。在 Tern 本身创建的分屏和标签页仍是 Tern 的，即使紧挨着 tmux 面板：它们不会变成 tmux 的面板或窗口。tmux 内的 shell 专门为 Tern 写的内容在 tmux 处停止：

- **提示符标记与原生提示符。** shell 集成的提示符和命令标记到不了 Tern，因此 block、在提示符之间跳转以及 Tern 的原生提示符对 tmux 内的 shell 不起作用。
- **图形。** tmux 内的程序用 kitty 或 iTerm2 协议绘制的图像不显示。
- **`allow-passthrough`。** 打开 tmux 的 `allow-passthrough` 不改变什么：tmux 会把这些序列包进 `tmux;` 透传，而 Tern 忽略它。

TSP 是上面唯一的例外，因为守护进程自己读取 tmux 面板的原始输出，而不是依赖 tmux 转发它。

对于提示符标记、block 和图形，请使用 Tern 自己的分屏和标签页而不是 tmux 的，如果你的手指熟悉 tmux，可以用 tmux 键位预设。
