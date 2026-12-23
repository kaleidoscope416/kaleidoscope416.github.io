---
title: "标签页、窗格与会话"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/tabs-panes-sessions"
published: true
---

一个 Tern 窗口容纳多个**会话**（session）；一个会话容纳多个**标签页**（tab）；一个标签页容纳以分屏（split）布局排布的**块**（pane）。块可以是一个 shell、一个 agent 聊天、一个文件、一个浏览器页面，或其他类型的[块](/notes/tern/guide/blocks/)。

## 标签页

| 操作 | 快捷键 |
| --- | --- |
| **New tab** | ⌘T (Ctrl+Shift+T) |
| **New window** | ⌘N (Ctrl+Shift+N) |
| **Close tab** | ⌥⌘W (Ctrl+Shift+Q) |
| **Reopen closed tab** | ⌥⇧⌘T (Ctrl+Alt+Shift+U) |
| **Next tab**, **Previous tab** | ⇧⌘] ⇧⌘[ (Ctrl+Shift+→ Ctrl+Shift+←) |
| Tab 1 to 9 | ⌘1…⌘9 (Ctrl+Shift+1…9, or Alt+1…9) |
| **Show previous tab** | ⌃⇧Tab (Ctrl+Shift+Tab) |
| **Rename tab…** | ⇧⌘R (Ctrl+Alt+Shift+T) |

Settings › General › Tabs and splits 设置新标签页和新分屏的起始内容（shell、agent，或**Ask every time**），以及新标签页是在当前目录还是在你的起始文件夹中打开。分屏总是在它所拆分的块所在目录中打开。

开启 **Ask every time** 时，新建标签页或分屏会在块将要出现的位置打开一个块选择器：终端、agent、浏览器、note、数据库、notebook、board、canvas、任务管理器、screen 和 git 块、Carly，以及你的插件添加的块。点击其中一个，或输入文字过滤后按 ↵（1–9 打开对应编号的项，↑↓ 移动）；块会在选择器所在位置打开，并处于同一目录。Esc 先清除过滤，再关闭选择器。选择器中的 note 链接到 Settings › General。

### 侧边标签页

标签页可以排在顶部或沿侧边排列：Settings › Appearance › Interface
style › Tabs，或 **Toggle tab orientation** ⇧⌘S (Ctrl+Shift+\\)。侧边标签页列出每个会话的标签页。开启 **Hide side tabs** 后，该列表收拢为窗口边缘的一条窄带，当指针停在上面时滑出；**Show/hide sidebar** ⌘B (Ctrl+Alt+Shift+\\) 可隐藏或显示它。同一节还有 **Scroll over side tabs to switch tabs** 和 **Number side tabs
across sessions**。

**Peek at tabs** ⌃⌥↓ (Ctrl+Alt+↓) 和 **Mission Control** ⌃⌥↑ (Ctrl+Alt+↑)
让你一眼看到所有标签页。在 Mac 触控板上，Settings › Terminal ›
Scrolling › Three-finger swipes 也能通过下滑达到同样效果。

## 分屏

| 操作 | 快捷键 |
| --- | --- |
| **Split right** | ⌘D (Ctrl+Shift+Enter) |
| **Split down** | ⇧⌘D (Ctrl+Shift+O) |
| **Close block** | ⌘W (Ctrl+Shift+W) |
| **Next block**, **Previous block** | ⌘] ⌘[ (Ctrl+Shift+] Ctrl+Shift+[) |
| 向某个方向聚焦块 | ⌥⌘ 加方向键 (Ctrl+Alt+Shift 加方向键) |
| 移动分隔线 | ⌃⌘ 加方向键 (Alt+Shift 加方向键) |
| 移动块 | ⌥⇧⌘ 加方向键 (Ctrl+Alt+Shift+Home/End/PgUp/PgDn) |
| **Zoom block** | ⇧⌘↩ (Ctrl+Shift+R) |
| **Broadcast input** | ⌃⌘B (Ctrl+Alt+Shift+B) |
| **Even out splits** | ⌃⌘= (Alt+Shift+=) |

**Broadcast input** 把你在一个终端中键入或粘贴的内容发送给该标签页中每个可见的终端。键入之前，先留意每个终端上的广播图标。agent 聊天和其他块不会接收这些输入。再次运行该命令或切换标签页即可停止广播。

自行放置的块（新 agent、在旁边打开的页面或文件、重新唤出的停靠窗格、拖放到标签页上的块，或用 **Move pane to tab…** 移过去的块）以行的方式填满标签页：宽大于高的标签页先从左到右拆分，之后块并排放置，每个块保持约 800px 的宽度，下方横跨整个标签页再放一行，最多横向三块、纵向两行；某一行加入块时会在该行内平均分配宽度。超出此范围，或在放不下的过小标签页里，块会占据第三行，否则将最大的块对半分。**Split right** 和 **Split down** 总是拆分当前聚焦的块。

**Move pane to tab…**、**Move pane to session…** 和 **Move pane to
window…** 可把块移到别处。**Park pane** ⌃⇧↓ (Ctrl+Shift+↓) 把块搁置到一边而不结束它；**Parked panes** ⌃⇧↑ (Ctrl+Shift+↑) 把它唤回。**Picture in picture** ⌃⌘P (Ctrl+Alt+Shift+P) 让一个块悬浮在其他块之上。

块也可以通过其顶边的手柄拖动：拖到另一个块上可分屏、交换或悬浮在那里，也可拖到标签页、New tab 按钮或停靠窗格的卡片堆上。把它悬停在另一个标签页上一会儿，该标签页就会在其下方打开，这样你就能把它放到那里想要的位置。

停靠的窗格作为一叠卡片在窗口底边等候。**Parked
panes** 按它们对你的需求分列发牌：需要你处理、已完成、失败、进行中、空闲。选择从最左侧有内容的列开始。每张卡片显示其 agent 的计划进展、它正在做什么或在等待什么、最近的工具调用，以及上下文的占用程度；shell 的卡片则显示其命令。每个 agent 的摘要下方，改动最多的两个文件夹显示新增和删除的行数，若还编辑过其他文件夹则给出计数。选中的卡片，或指针停留的卡片，会边打印边实时显示其窗格的更新。↓↑ 在卡片间移动，→← 在列间移动；⏎ 把选中的卡片唤回到聚焦块旁边，⌫ 关闭其窗格，Esc 把卡片收起。

Settings › Appearance › Panes 设置块何时显示标题栏，以及未聚焦的块是否变暗。

## 会话

会话是一组带名字的标签页，类似 tmux 会话。**Switch session…** ⌃⌘K (Ctrl+Shift+Space) 列出它们；**New session**、**Rename session…** 和 **Close session** 功能如其名。**Lock session** 可防止会话被关闭。

把 **New tabs start in** 设为 **Current directory** 时，空会话会记住它为新标签页使用的上一个目录，直到你关闭窗口。

命令面板（⌘K）可查找当前会话中的窗格。**Find pane in all
sessions…** ⌃⌥⌘K (Ctrl+Alt+Shift+Space)，或命令面板的 Panes 标签页，可查找每个会话中的窗格：每个窗格都列在其会话名下，⏎ 会切换到该会话并聚焦该窗格。

Settings › Sessions › This window › Clicking another session's tab 设置在侧边标签页中点击另一个会话的标签页时，是否立即切换过去。

## 会话守护进程

你的程序运行在 Tern 的会话守护进程中，而不是窗口里。关闭窗口或退出 Tern 都不会让它们停止，下一个窗口会把会话连同其屏幕内容和回滚缓冲区一起带回来。关闭块、标签页或会话才是结束其程序的操作；Settings › Sessions › Closing › Confirm
before closing 设置 Tern 何时先询问。

Settings › Sessions › Daemon 显示守护进程是否在运行。在那里：

- **Start at login** 在你登录时启动守护进程，不带窗口，并恢复它保存的会话。
- **Show in the menu bar**（macOS）或 **Show in the system tray**（Windows
  和 Linux）在守护进程运行时显示什么在工作、什么需要你。菜单里有 Stop Sessions。

**Restart session daemon** 会以你当前运行的构建重启守护进程。**Restart Tern** 和
`tern restart` 命令会以当前安装的版本重新启动 Tern。

没有窗口显示某个窗口的会话时，它们仍保留在守护进程中。在启动或重启时，Tern 会自动重新打开最多八个窗口。如果要打开的超过八个，则只打开第一个。要唤回另一个窗口，可在菜单栏或托盘菜单的 **Reopen Window** 下选择它，或运行
`tern reopen KEY`（`tern reopen ""` 对应第一个窗口；单独运行 `tern reopen` 会打开所有此类窗口）。它的标签页和程序会原样恢复；守护进程没有对应记录的键会得到它所保存的键的列表。

要从另一台电脑或手机访问这些会话，见 [Remote Hosts
and Phones](remote.md)。要用 shell 编写脚本，`tern` 命令提供了
`ls`、`new`、`split`、`run`、`send` 等子命令；`tern COMMAND --help` 会打印每个子命令的用法。
