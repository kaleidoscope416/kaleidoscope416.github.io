---
title: "标签页与导航"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/navigation"
published: true
---

这些命令排列标签页和面板、更改其外观，并驱动样式与路径选择器。可以用它们布置工作区、捕捉导航状态，或在不通过菜单点击的情况下移动面板。

## 标签页与外观

| 命令 | 作用 |
| --- | --- |
| `tabs [horizontal\|vertical\|toggle]` | 设置标签页方向，省略时切换它。 |
| `tabs autohide on\|off` | 在窗口边缘隐藏或保留竖直标签列。 |
| `tabs global-numbers on\|off` | 对竖直标签列表跨所有会话编号（使 `goto_tab:N` 能到达任何会话的标签页），或只对当前会话的标签页编号。 |
| `filter ["<query>"]` | 设置竖直标签列表的过滤器；省略查询则清除。 |
| `widgets classic` | 用旧状态栏的挂件填充挂件栏（目录、分支、上一条命令、回滚区、网格尺寸、插件段）。 |
| `widgets set [ID[@STYLE]...]` | 用这些挂件填充挂件栏，每个以它的样式（`text`、`bar`、`ring`、`graph`）或默认样式；不带 id 则清空。 |
| `widgets edit [on\|off]` | 打开或关闭挂件栏的编辑器；不带参数则打开。 |
| `widgets fixture` | 给仪表、用量和时钟挂件送入固定数据，使截图可复现。 |
| `widgets look plain\|pills\|outline\|divided` | 设置栏如何区分其挂件：均匀间隔、柔和胶囊、极细轮廓，或它们之间的细线。 |
| `widgets card [ID]` | 固定栏中第一个挂件 `ID` 的卡片（如同点击它），一次性等它后台读取的内容到达；不带参数则隐藏卡片。 |
| `pane-headers never\|split\|always` | 不显示面板标题、只在分屏标签页显示标题，或每个面板都显示标题。 |
| `style rail\|float\|tiles\|studio\|glass\|clear\|solid\|islands\|compact` | 保留一个布局、材质或密度选择。 |
| `cross-session-click switch\|stay` | 使对其他会话标签页的一次单击切换到它或保持当前会话。 |

`tabs` 安定 900 毫秒，包括标签页的移动。其他命令安定 450 毫秒。`style` 的选项不区分大小写，且只更改所选类别。使用 `cross-session-click stay` 时，双击或显式选择仍会切换会话。

状态暴露 `tab_orientation`、`pane_headers`、`layout`、`material` 和 `density`。`pane_headers` 使用标签 `Never`、`When split` 和 `Always`。`widgets` 保存栏的 `ids`（与 `widgets set` 接受的一致）、它是否 `shown`，以及其编辑器是否打开（`editing`）。过滤器、autohide、global-numbers 或 cross-session-click 设置没有专用的状态字段；请用 `tree` 或 `dump` 检查可见列表，会话选择用 `sessions`。

## 选择器与路径

| 命令 | 作用 |
| --- | --- |
| `interface-style` | 打开"更改界面样式"。 |
| `picker up\|down [<n>]` | 将打开的选择器高亮移动若干行，预览样式选择。 |
| `picker enter` | 选择高亮的行；在插件的 `cx:prompt` 中，以字段的文本回答。 |
| `picker split` | 以分屏动作选择，类似 Command–Enter。 |
| `picker esc` | 取消选择器，恢复未提交的样式预览；插件的问题回答 `nil`。 |
| `goto ["<path/query>"]` | 在获得焦点的面板的目录处打开"前往目录"。 |
| `insert-path ["<path/query>"]` | 在获得焦点的面板的目录处打开"插入路径"。 |

数量默认为 1。它是有符号整数：负数反转方向，零保持高亮不动。步进在行间循环。没有打开的选择器时 `picker` 失败；没有匹配的行时选择不产生任何效果。

在路径查询中，以斜杠分隔的段会像输入 `/` 那样逐级下钻，开头的 `/` 从根开始；最后一段是模糊查询。省略查询则以空过滤器开始。`goto` 列出目录；选择会在获得焦点的面板的主机上打开一个新标签页，或用 `picker split` 打开一个分屏。`insert-path` 也列出文件，并把选中的路径插入原面板的光标处。选择父行是向上走，而不是关闭选择器。

没有面板获得焦点时，这两个路径命令失败。它们实时等待目录列表和后台遍历，然后安定 450 毫秒。脚本 20 秒的真实工作超时适用。其他选择器命令安定 450 毫秒；选择目录本身不会等待 shell 提示符，因此在新 shell 中运行命令之前请使用 `ready`。这些命令也在远程主机上浏览；它们不是仅桌面的。

状态的 `picker` 在关闭时为 null。打开时它报告 `mode`、`query`、`dir`、`rows`、`walked` 和 `selected`。样式选择器使用模式 `style`；路径选择器使用 `goto` 和 `insert`；插件的 `cx:pick` 和 `cx:prompt` 使用 `pick` 和 `prompt`。样式预览也出现在 `layout`、`material` 和 `density` 中。

```text
ready
goto ""
shot goto-dir
goto "app/tern/"
shot goto-dir-descend
goto "app/tern/srcview"
shot goto-dir-fuzzy
picker esc
insert-path "app/tern/sessrs"
shot insert-path
picker enter
shot insert-path-typed
```

这是 `goto-dir` golden 的导航序列，从检出的根目录运行。

## 移动面板

| 命令 | 作用 |
| --- | --- |
| `drag-pane <n> [<m> left\|right\|up\|down\|center\|tl\|tr\|bl\|br]` | 开始拖动面板 `n`，可选地悬停在面板 `m` 的放置区上。 |
| `move-pane left\|right\|up\|down` | 将获得焦点的面板向该方向移动。 |
| `move-pane tab <n> ["<session>"]` | 将获得焦点的面板移动到当前或指定会话中的某个编号标签页。 |
| `move-pane new-tab` | 将获得焦点的面板移入一个新标签页。 |
| `move-pane session "<session>"` | 将获得焦点的面板移入该会话的一个新标签页。 |

面板编号是活动标签页中从 1 开始的阅读顺序。标签页编号在目标会话内从 1 开始；会话名不区分大小写。`center` 交换面板；`tl`、`tr`、`bl` 和 `br` 把面板浮动在目标的左上、右上、左下或右下角。`drag-pane` 只开始拖动并设置其悬停覆盖层。用 harness 的 `drop <x> <y> text "tern-pane:<id>" move` 完成它，使用来自状态的被拖面板 ID，或用 `drag-end` 取消。

缺失的面板、标签页或命名会话失败。面板已在目标标签页或属于另一个主机时，移到标签页失败。面板已是目标会话中该标签页的唯一面板，或目标在另一个主机上时，移到会话失败。面板是标签页的唯一面板时，移到新标签页失败。三种标签页/会话形式要求有获得焦点的面板，并在移动后保持其焦点。方向性移动没有这样的显式失败结果。所有这些命令安定 450 毫秒。

状态的 `pane_drag` 报告被拖的 `pane` ID 和 `over` 目标/区域，没有活动拖动时为 null。移动会更改 `tabs`、`panes`、`focused`，跨会话时还有 `sessions`。

## 运行标签与标签页历史

| 命令 | 作用 |
| --- | --- |
| `running "<command line>"` | 让获得焦点的面板在不启动命令的情况下报告一条命令正在运行。 |
| `tidy` | 以其各面板的程序命名活动标签页，获得焦点的面板在前。 |
| `previous-tab` | 显示之前查看过的标签页，必要时切换会话。 |

`running` 对捕捉无头运行无法启动的程序很有用。它要求非空的命令行和一个获得焦点的面板。它更改面板的 running/busy 状态，而不是其终端输出。`tidy` 最多使用两个由 ` · ` 连接的不同的程序标签；重命名标签页会替换该名称。没有上一个标签页仍打开时 `previous-tab` 失败；重复执行它会回到刚离开的标签页。这些命令安定 450 毫秒。

状态在 `focused.running`、`focused.busy` 和 `tabs`（`title`、`busy`、`active`）中反映这些变更；`sessions[].current` 反映一次会话切换。没有单独的标签页历史字段。

```text
ready
running "btop"
tab new
running "claude"
split right
tab new
running "nvim notes.md"
split down
running "lazygit"
shot deck
tabs vertical
shot deck-vertical
```

这里使用了 `deck` golden 的程序标签和面板布置。

## 另见

- [终端与面板](/notes/tern/scripts/terminal/)：创建标签页、分屏和 shell 命令。
- [会话与块](/notes/tern/scripts/sessions/)：创建和选择会话。
- [Harness 命令](/notes/tern/scripts/harness/)：输入、放置和截图。
- [控制命令](/notes/tern/scripts/control/)：检查状态和可见树。
- [调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)：对窗口运行脚本。
