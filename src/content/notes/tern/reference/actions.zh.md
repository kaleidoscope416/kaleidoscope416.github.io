---
title: "内置动作"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/actions"
published: true
---

窗口插件可以传给 [`tern.override`](/notes/tern/reference/api-window/#ternoverride)、[`cx:command`](/notes/tern/reference/api-window/#window-cx) 和 [`tern.bind`](/notes/tern/reference/api-window/#ternbind) 的所有名称。命令（command）是命令面板中的行；动作（action）是键位映射所能运行的更广的一组名称，其中包含全部命令。

## 名称一览

| 名称形式 | 示例 | `tern.bind` | `tern.override` / `cx:command` |
| --- | --- | --- | --- |
| 命令 id | `new_tab`, `layout:rail` | 是 | 是 |
| 仅键位映射的动作 | `palette`, `goto_tab:3`, `text:\e` | 是 | 否 |
| 视图组合键 | `editor.toggle_comment`, `sqlite.write`, `browser.back` | 是 | 否 |
| 插件命令 | `plugin.hello.say_hi` | 是 | 否 |
| 插件函数绑定 | `plugin.hello.bind.0` | 由 `tern.bind` 生成 | 否 |

`tern.override` 和 `cx:command` 只接受下文的[命令 id](#commands)：两者都会在 Tern 的命令列表中查找该 id。其他任何动作名称——包括其他插件的 `plugin.*` 命令——都会被拒绝。

`cx:action(name)` 会立即执行上表的每一种动作名称形式，而不仅仅是命令。
视图动作作用于获得焦点的视图。未知的插件动作会抛出错误，而不是
默默无闻地什么也不做。Carly 拥有与已加载的窗口插件相同的动作能力：
内置命令、仅键位映射的动作、聚焦视图的动作，以及每个已加载插件的
命令。

## 命令

Tern 内置 180 个命令。id 是 `tern.override`、`cx:command`、`tern.bind` 和 `settings.json` 的 `keybinds` 所使用的名称；label（标签）是命令面板中的行。带 `:` 的 id 是每个取值一条命令（`layout:rail`、`layout:float` 等）；每个取值都是一个独立的 id，而裸前缀（`layout`）不是命令。

```lua
tern.override("split_right", function(cx)
	cx:toast("info", "Splitting")
	cx:command("split_right") -- runs the built-in; overrides are out of reach
	return true
end)
```

**Apple** 和 **PC** 两列分别是 Tern 在 Apple 键盘和 PC 键盘（Windows 和 Linux；Linux 上 Win 读作 Super）上的默认按键。`keymap` 预设或你自己的 `keybinds` 可以改变它们（[键位映射的分层](/notes/tern/guides/commands/#keymap-layering)），Settings › Keyboard 会显示当前生效的按键。当同一个键对应多个动作时，按下会执行在落点适用的第一个动作：⌘L 在浏览器块中聚焦地址栏，在代码视图中则选择行。在 PC 上，Ctrl+Shift+PgUp 和 Ctrl+Shift+PgDn 滚动终端；单独的 PgUp 和 PgDn 则交给其程序。

每个命令都可以被覆盖。覆盖逻辑会在命令开始运行的最顶端被查询，因此无论命令从哪里发起——命令面板、按键、菜单、工具栏按钮，还是 Tern 的其他部分——都会生效。在当前上下文中什么都不做的命令（例如没有文件块获得焦点时的 `save`）也仍会先经过覆盖逻辑。

### 标签页、窗口与会话

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `new_tab` | 新建标签页 | ⌘T | Ctrl+Shift+T | |
| `new_window` | 新建窗口 | ⌘N | Ctrl+Shift+N | |
| `switch_session` | 切换会话… | ⌃⌘K | Ctrl+Shift+Space | 切换器获得焦点时再次按下，会将其关闭 |
| `find_pane` | 在所有会话中查找窗格… | ⌃⌥⌘K | Ctrl+Alt+Shift+Space | 命令面板的 Panes 范围：每个会话的窗格列在各自会话名下；↵ 切换到该窗格的会话并聚焦它。在它获得焦点时再次按下，会将其关闭 |
| `show_running` | 显示运行中的标签页… | ⌃⌥⌘R | Ctrl+Alt+Shift+D | 命令面板的 Panes 范围且仅 Running 开启：每个会话中正在运行命令或代理的窗格，或有程序在等你的窗格。在它获得焦点时再次按下，会将其关闭 |
| `new_session` | 新建会话 | | | |
| `rename_session` | 重命名会话… | | | |
| `lock_session` | 锁定会话 | | | 会话锁定期间显示为当前会话 |
| `close_session` | 关闭会话 | | | 破坏性操作 |
| `move_session_up` | 会话上移 | | | 在其宿主的会话间循环移动；在垂直标签列表的会话名上按 ⌥↑ |
| `move_session_down` | 会话下移 | | | 在其宿主的会话间循环移动；在垂直标签列表的会话名上按 ⌥↓ |
| `collapse_all_sessions` | 折叠全部会话 | | | 折叠垂直标签列表中的每个会话；折叠状态随窗口保存 |
| `expand_all_sessions` | 展开全部会话 | | | 展开垂直标签列表中的每个会话 |
| `close_tab` | 关闭标签页 | ⌥⌘W | Ctrl+Shift+Q, Ctrl+Alt+Shift+W | 破坏性操作 |
| `reopen_closed_tab` | 重新打开已关闭的标签页 | ⌥⇧⌘T | Ctrl+Alt+Shift+U | 恢复最后关闭的标签页并回到原位；其余标签页在命令面板的 Recently closed 下列出 |
| `next_tab` | 下一个标签页 | ⇧⌘] | Ctrl+Shift+→ | |
| `previous_tab` | 上一个标签页 | ⇧⌘[ | Ctrl+Shift+← | |
| `next_tab_across_sessions` | 跨会话的下一个标签页 | | | 越过一个会话的最后一个标签页，就到下一个会话的第一个 |
| `previous_tab_across_sessions` | 跨会话的上一个标签页 | | | |
| `move_tab_right` | 标签页右移 | | Ctrl+Shift+. | |
| `move_tab_left` | 标签页左移 | | Ctrl+Shift+, | |
| `move_tab_to_window` | 将标签页移到窗口… | | | 整个标签页，连同所有分栏（`tern move BLOCK window KEY --whole-tab`） |
| `rename_tab` | 重命名标签页… | ⇧⌘R | Ctrl+Alt+Shift+T | |
| `show_previous_tab` | 显示上一个标签页 | ⌃⇧Tab | Ctrl+Shift+Tab | |
| `tidy_tab_title` | 整理标签页标题 | | | Rename tab… 会在其输入框下方提供同样的名称 |
| `copy_pane_id` | 复制窗格 ID | | | 焦点窗格在其守护进程中的 id（`$TERN_PANE`），供在其宿主（包括远程宿主）上运行 `tern capture`、`tern process` 和 `tern wait` 时使用 |
| `copy_session_link` | 复制聊天链接 | ⌥⇧⌘C | Ctrl+Alt+Shift+C | 焦点的 omp 聊天的链接（从命令面板看，即标签页的 omp 聊天）；`tern://omp` 链接会把 Tern 带到该聊天，或在其块已关闭后恢复其会话 |
| `focus_tabs` | 聚焦标签列表 | | | |
| `peek` | 窥视标签页 | ⌃⌥↓ | Ctrl+Alt+↓ | |
| `mission_control` | Mission Control | ⌃⌥↑ | Ctrl+Alt+↑ | 在 Mission Control 和标签页窥视中，方向键或 h/j/k/l 移动选择，Home/End 选择第一张或最后一张卡片，⏎ 或 Space 打开它，Esc 关闭 |
| `park_pane` | 停靠窗格 | ⌃⇧↓ | Ctrl+Shift+↓ | 把焦点窗格从其标签页中取出，放入会话的已停靠窗格；其程序继续运行。已停靠窗格打开时，再次按下会将其关闭 |
| `parked_panes` | 已停靠窗格 | ⌃⇧↑ | Ctrl+Shift+↑ | 按各窗格需要你处理的内容，将会话的已停靠窗格分列排开，最左占用列的第一张卡片处于选中状态；已打开时，会把选中的那张送回焦点窗格旁。↓↑ 在卡片之间移动，→← 在列之间移动，⏎ 或 Space 送回选中的那张，⌫ 关闭其窗格，Esc 收起它们；选中的卡片，或指针停留的卡片，会预览其窗格 |
| `inbox` | 显示待处理收件箱 | ⇧⌘I | Ctrl+Shift+I | 把按键交到右上角等待你的卡片上；再按一次打开通知中心；已打开则关闭。在这两者中，↑↓ 移动，Space 展开一叠或打开一张卡片，⏎ 选中，1–9 选择一个选项，⌫ 把卡片移开，O 打开其 Options，Esc 返回上一步 |
| `peek_next_waiting` | 窥视下一个等待中的窗格 | ⇧⌘U | Ctrl+Alt+U | 把等待你最久的窗格提到当前标签页上方；再按一次，换下一个 |
| `clear_inbox` | 清空待处理收件箱 | | | |

### 块与窗格

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `new_shell_block` | 新建 shell 块 | ⇧⌘T | ``Ctrl+Shift+` `` | |
| `new_agent_block` | 新建代理块 | ⇧⌘A | Ctrl+Shift+A | |
| `new_browser_block` | 新建浏览器块… | ⇧⌘B | Ctrl+Shift+B | |
| `new_task_manager_block` | 新建任务管理器块 | | | |
| `profile_process` | 分析进程 | | | |
| `new_screen_block` | 新建屏幕块 | | | |
| `release_screen` | 停止控制屏幕 | ⌃⌥Esc | Ctrl+Alt+Esc | 焦点的屏幕块切换为仅查看（⌃⌥⎋，PC 上为 Ctrl+Alt+Esc）。半秒内再次按下，这个组合键会重新开启控制并交给屏幕的宿主 |
| `screen_full_screen` | 屏幕全屏 | ⌃⌥F | Ctrl+Alt+Shift+Enter | 让焦点的屏幕块铺满整个窗口，并使窗口全屏；再按一次恢复原状。块处于仅查看状态时，Escape 也能退出 |
| `screen_grab` | 抓取屏幕的指针 | ⌃⌥G | Ctrl+Alt+G | 焦点的屏幕块在控制其宿主时接管指针：指针被隐藏并扣留在窗口里，它的移动带动宿主的指针，除 ⌃⌥⎋（Ctrl+Alt+Esc）外的每个键都交给宿主。再按一次放手 |
| `new_git_block` | 新建 git 块 | ⌥⌘G | Ctrl+Alt+Shift+G | |
| `review_changes` | 审查更改 | | | 在标签页上方打开焦点窗格检出内容的审查，如同点击 Branch 小部件：diff 与未暂存或已暂存的文件并排。再按一次关闭 |
| `new_board_block` | 新建看板块 | ⌥⌘K | Ctrl+Alt+Shift+K | |
| `open_board` | 打开看板… | | | |
| `open_as_board` | 以看板打开 | | | |
| `new_canvas_block` | 新建画布块 | ⌥⌘E | Ctrl+Alt+Shift+E | |
| `open_canvas` | 打开画布文件… | | | |
| `new_workplane` | 新建 Workplane | | | 在专属标签页中打开一个 Workplane：一块可平移缩放的平面，双击即可将代理作为一张 sheet 启动。仅开发版可用 |
| `open_url_in_split` | 在分栏中打开 URL | | | |
| `focus_address` | 聚焦地址栏 | ⌘L | Ctrl+Shift+L | |
| `inspect_page` | 检查页面 | ⌥⌘I, F12 | F12 | |
| `split_right` | 向右分栏 | ⌘D | Ctrl+Shift+Enter, Ctrl+Shift+D | |
| `split_down` | 向下分栏 | ⇧⌘D | Ctrl+Shift+O | |
| `close_pane` | 关闭块 | ⌘W | Ctrl+Shift+W | 破坏性操作（命令面板会将其标色） |
| `zoom` | 缩放块 | ⇧⌘⏎ | Ctrl+Shift+R | |
| `broadcast_input` | 广播输入 | ⌃⌘B | Ctrl+Alt+Shift+B | |
| `equalize` | 平均分栏 | ⌃⌘= | Alt+Shift+= | |
| `grow_pane` | 放大块 | | | 让焦点块在容纳它的分栏内逐步放大 |
| `shrink_pane` | 缩小块 | | | |
| `size_pane:third` | 将块大小设为 1/3 | | | 让焦点块占容纳它的分栏的该比例 |
| `size_pane:half` | 将块大小设为 1/2 | | | |
| `size_pane:two_thirds` | 将块大小设为 2/3 | | | |
| `next_pane` | 下一个块 | ⌘] | Ctrl+Shift+] | 在浏览器块中 ⌘] 改为在页面内前进（[`browser.forward`](#browser-blocks-browser)） |
| `previous_pane` | 上一个块 | ⌘[ | Ctrl+Shift+[ | 在浏览器块中 ⌘[ 改为在页面内后退（[`browser.back`](#browser-blocks-browser)） |
| `move_pane:left` | 窗格左移 | ⌥⇧⌘← | Ctrl+Alt+Shift+Home | |
| `move_pane:right` | 窗格右移 | ⌥⇧⌘→ | Ctrl+Alt+Shift+End | |
| `move_pane:up` | 窗格上移 | ⌥⇧⌘↑ | Ctrl+Alt+Shift+PgUp | |
| `move_pane:down` | 窗格下移 | ⌥⇧⌘↓ | Ctrl+Alt+Shift+PgDn | |
| `move_pane_to_tab` | 将窗格移到标签页… | | | |
| `move_pane_to_session` | 将窗格移到会话… | | | |
| `move_pane_to_window` | 将窗格移到窗口… | | | 已打开的其他窗口或新开一个；程序继续运行（在 shell 中用 `tern move BLOCK window KEY`） |

### 画中画

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `pip` | 画中画 | ⌃⌘P | Ctrl+Alt+Shift+P | |
| `pip_dock:left` | 画中画停靠到左侧 | | | |
| `pip_dock:right` | 画中画停靠到右侧 | | | |
| `pip_dock:up` | 画中画停靠到上侧 | | | |
| `pip_dock:down` | 画中画停靠到下侧 | | | |
| `pip_corner:top_left` | 将画中画移到左上角 | | | |
| `pip_corner:top_right` | 将画中画移到右上角 | | | |
| `pip_corner:bottom_left` | 将画中画移到左下角 | | | |
| `pip_corner:bottom_right` | 将画中画移到右下角 | | | |
| `pip_stash_all` | 隐藏画中画 | ⌃⌥⌘P | Ctrl+Shift+; | |
| `pip_over` | 画中画覆盖于… | | | |
| `new_browser_pip` | 新建浏览器画中画 | ⌥⇧⌘B | Ctrl+Alt+Shift+B | |
| `open_url_in_pip` | 在画中画中打开 URL | | | |

### 终端

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `copy` | 复制 | ⌘C | Ctrl+Shift+C, Ctrl+Insert | 在 Apple 键盘上网格和文本字段也会原生占用 ⌘C |
| `select_all` | 全选 | ⌘A | Ctrl+Alt+Shift+A | 在终端中：其撰写器内的文本，否则是其全部回滚缓冲与屏幕 |
| `paste` | 粘贴 | ⌘V | Ctrl+Shift+V, Shift+Insert | 在 Apple 键盘上 ⌘V 也会被原生占用 |
| `paste_selection` | 粘贴选区 | | Ctrl+Shift+S | |
| `find` | 在回滚缓冲中查找 | ⌘F | Ctrl+Shift+F | 在浏览器块中改为在页面上查找；那里的 PC 也接受 Ctrl+F（[`browser.find`](#browser-blocks-browser)） |
| `scroll_line_up` | 向上滚动一行 | | | |
| `scroll_line_down` | 向下滚动一行 | | | |
| `scroll_page_up` | 向上滚动一页 | ⌘PgUp | Ctrl+Shift+PgUp | |
| `scroll_page_down` | 向下滚动一页 | ⌘PgDn | Ctrl+Shift+PgDn | |
| `scroll_top` | 滚动到顶部 | ⌘Home | Ctrl+Shift+Home | |
| `scroll_bottom` | 滚动到底部 | ⌘End | Ctrl+Shift+End | |
| `previous_prompt` | 跳到上一个提示符 | ⌘↑ | Ctrl+Shift+Z | |
| `next_prompt` | 跳到下一个提示符 | ⌘↓ | Ctrl+Shift+X | |
| `reply_start` | 跳到回复开头 | ⌘↑ | Ctrl+Shift+Z | 在聊天（omp 的）中：视区上方那条回复的开头；在那里由 ⌘↑ / Ctrl+Shift+Z 承担 |
| `edit_draft` | 在编辑器中编辑草稿 | ⌃G | Ctrl+G | 在聊天（omp 的）中：其撰写器的草稿会在标签页上方的 Markdown 编辑器中打开；Esc、⌃G / Ctrl+G 或点击外部会把它放回撰写器。粘贴的文本以文本形式打开；其他附件标签是药丸形（悬停可预览），其底部每个附件占一张卡片（点击可选中或放回其标签）；粘贴或拖入的图片和文件会被作为附件。没有草稿时，该键交给程序 |
| `open_scrollback` | 在编辑器中打开回滚缓冲 | | Ctrl+Shift+H | |
| `toggle_output_fold` | 折叠或展开长输出 | | | 距视区最近的长命令输出；点击其 `▸ N more lines` 标记效果相同 |
| `clear` | 清空屏幕与回滚缓冲 | ⇧⌘K | Ctrl+Shift+K | |
| `record_pane` | 录制窗格 | | | 录制焦点终端的输出（其窗格菜单里也有；需登录 Stencil）；在已录制的窗格上它显示为 Stop recording，会把片段上传到 live.omp.sh 并复制其链接 |
| `restart` | 重启 shell | | | |
| `hibernate_pane` | 休眠窗格 | | | 停止焦点窗格的进程以释放内存，保留其回滚缓冲；被唤醒时恢复运行。需要 Settings › Agents › Hibernate idle panes（实验性，默认关闭） |
| `wake_pane` | 唤醒窗格 | | | 恢复一个已休眠的窗格 |
| `toggle_keep_awake` | 保持窗格醒着 | | | 切换焦点窗格是否豁免自动休眠 |
| `goto_directory` | 前往目录… | ⇧⌘G | Ctrl+Shift+G | |
| `insert_path` | 插入路径… | ⌥⌘P | Ctrl+Shift+/ | |

### Carly

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `carly` | 询问 Carly… | 连按 ⌘ 两次 | 连按 Ctrl 两次 | |
| `carly_new_conversation` | Carly: 新建对话 | | | |
| `carly_tasks` | Carly: 定时任务 | | | 打开 Settings › Carly › Scheduled |
| `new_carly_block` | 新建 Carly 块 | | | 与 Carly 的对话作为一个聊天块出现在焦点块旁 |

### 数据库与笔记本

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `new_database` | 新建数据库… | | | |
| `new_memory_database` | 新建内存数据库 | | | |
| `open_database` | 打开数据库… | | | |
| `open_database_read_only` | 以只读方式打开数据库… | ⇧⌘O | Ctrl+Alt+Shift+O | |
| `open_recent_database` | 打开最近的数据库 | | | |
| `new_notebook` | 新建笔记本 | | | |
| `open_notebook` | 打开笔记本… | | | |

### 文件与笔记

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `open_file` | 打开文件… | ⌘O, ⌘P | Ctrl+F12 | |
| `search_project` | 在项目中搜索… | ⇧⌘F | Ctrl+Alt+Shift+F | 从窗口顶部垂下的搜索栏，在焦点窗格项目（其 git 仓库的根目录，否则其所在文件夹）的文件中，在该窗格的宿主上，列出所有包含查询内容的行，按文件分组；除非漏斗开关把 git 忽略和隐藏的文件包含进来，否则跳过它们；二进制文件和超过 1 MiB 的文件则始终跳过；查询含大写字母时区分大小写。↵ 在该行打开文件。当其搜索栏持有键盘时再按 `find`，会带着该栏的查询重新打开它 |
| `replace_in_project` | 在项目中替换… | ⇧⌘H | Ctrl+Alt+Shift+H | 带替换栏的项目搜索 |
| `search_folder` | 在当前文件夹中搜索… | | | 项目搜索只作用于焦点块所在文件夹（文件自己的文件夹），而不是整个项目；芯片上的 × 可将其扩大到整个项目。Files 窗格的文件夹菜单中它的名字是 Find in Folder… |
| `new_note` | 新建笔记 | ⌥⌘N | Ctrl+Alt+Shift+N | |
| `session_note` | 会话笔记 | | | |
| `pane_note` | 块笔记 | | | |
| `reopen_note` | 重新打开已关闭的笔记 | ⌘Z | Ctrl+Shift+Z | |
| `save` | 保存 | ⌘S | Ctrl+S | |
| `save_as` | 另存为… | ⌥⇧⌘S | Ctrl+Alt+Shift+S | |
| `revert` | 恢复到已保存版本 | | | |
| `toggle_source` | 切换 Markdown 源码 | ⌘E | Ctrl+E | |
| `go_to_line` | 前往行… | ⌃G | Ctrl+G | |
| `toggle_wrap` | 折行 | ⌥Z | Alt+Z | |
| `next_change` | 下一处更改 | ⌥F5 | Alt+F5 | |
| `previous_change` | 上一处更改 | ⌥⇧F5 | Alt+Shift+F5 | |
| `fold_all` | 全部折叠 | | | 代码视图（编辑器中的 ⇧⌥⌘[） |
| `unfold_all` | 全部展开 | | | 代码视图（编辑器中的 ⇧⌥⌘]） |
| `reopen_with_encoding` | 以指定编码重新打开… | | | |
| `line_endings` | 转换换行符… | | | |
| `browse_folder` | 浏览文件夹… | | | 焦点文件旁的文件，如同点击工具栏中它的名字所展示的那样 |
| `reveal_file` | 在 Finder 中显示文件 | | | |
| `open_file_outside` | 用默认应用打开文件 | | | |
| `copy_file_path` | 复制文件路径 | | | |
| `send_selection_to_agent` | 将选区发送给代理 | ⌥⌘L | Ctrl+Alt+Shift+L | 焦点文件块的选区（含未保存的修改）进入一个代理块的提示框，附在其路径和行范围之下，不发送；在 git diff 中，被选中或在装订线中点选的行会作为一个只含这些行的 `diff` 发送，附在路径、更改及新旧行之下。有多个代理块时会列出选择器，最近用过的一个排最前。也在文本的上下文菜单中 |

### Files 窗格

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `files` | 显示/隐藏文件 | ⌃⌘E | Ctrl+Shift+E | |
| `focus_files` | 聚焦 Files | ⇧⌘E | Ctrl+0 | |
| `reveal_active_file` | Files: 显示当前文件 | | | |
| `reveal_cwd` | Files: 显示当前目录 | | | |
| `files_pin` | Files: 固定文件夹 / 跟随块 | | | |
| `open_folder` | Files: 打开文件夹… | | | |
| `files_filter` | Files: 过滤… | | | |
| `files_collapse_all` | Files: 全部折叠 | | | |
| `files_toggle_hidden` | Files: 显示/隐藏隐藏文件 | | | |

### 外观与布局

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `increase_font_size` | 增大字号 | ⌘=, ⇧⌘= | Ctrl+Shift+= | |
| `decrease_font_size` | 减小字号 | ⌘- | Ctrl+Shift+- | |
| `reset_font_size` | 重置字号 | ⌘0 | Ctrl+Shift+Backspace | |
| `theme` | 更换主题… | ⌃⌘T | Ctrl+Shift+M | |
| `opacity` | 更改不透明度… | | | |
| `blur` | 更改模糊… | | | |
| `gaps` | 更改间距… | | | |
| `toggle_appearance` | 切换外观模式 | | | |
| `copy_on_select` | 选中即复制 | | | |
| `native_surfaces` | 原生程序表面 | | | |
| `surface_headings:auto` | Markdown 标题：自动 | | | |
| `surface_headings:annotated` | Markdown 标题：注记 | | | |
| `surface_headings:sized` | Markdown 标题：按字号 | | | |
| `surface_md_colors:auto` | Markdown 颜色：自动 | | | |
| `surface_md_colors:plain` | Markdown 颜色：素色 | | | |
| `surface_md_colors:theme` | Markdown 颜色：主题 | | | |
| `surface_diffs` | 编辑：内联或分栏 | | | |
| `fold_work` | 折叠工作 | | | |
| `fold_thinking` | 折叠思考 | | | |
| `composer_text` | 撰写器：纯文本或 Markdown | | | |
| `chat:reader` | 聊天样式：Reader | | | |
| `chat:spine` | 聊天样式：Spine | | | |
| `chat:console` | 聊天样式：Console | | | |
| `native_prompt` | 原生提示符 | | | |
| `prompt_style` | 提示符样式… | | | |
| `prompt_part:palette` | 提示符：下一组配色 | | | |
| `prompt_part:fill` | 提示符：下一种填充 | | | |
| `prompt_part:shape` | 提示符：下一种形状 | | | |
| `prompt_part:frame` | 提示符：下一个边框 | | | |
| `prompt_part:line_end` | 提示符：边框线端开或关 | | | |
| `prompt_part:gap` | 提示符：下一个间隙 | | | |
| `prompt_part:char` | 提示符：下一个提示符字符 | | | |
| `prompt_part:separator` | 提示符：下一组分隔符 | | | |
| `prompt_part:git` | 提示符：下一种 git 格式 | | | |
| `prompt_part:dir` | 提示符：下一种目录格式 | | | |
| `prompt_part:icons` | 提示符：图标开或关 | | | |
| `prompt_part:clock` | 提示符：下一个时钟 | | | |
| `prompt_segments` | 提示符分段… | | | |
| `prompt_collapse` | 折叠历史提示符 | | | |
| `next_layout` | 下一种布局 | ⌃⌘L | Ctrl+Shift+L | |
| `layout:rail` | 布局：Rail | | | |
| `layout:float` | 布局：Float | | | |
| `layout:tiles` | 布局：Tiles | | | |
| `layout:studio` | 布局：Studio | | | |
| `layout:dock` | 布局：Dock | | | |
| `toggle_tab_orientation` | 切换标签页方向 | ⇧⌘S | Ctrl+Shift+\ | |
| `tabs:horizontal` | 水平标签页 | | | |
| `tabs:vertical` | 垂直标签页 | | | |
| `toggle_sidebar` | 显示/隐藏侧栏 | ⌘B | Ctrl+Alt+Shift+\ | |
| `pane_headers:never` | 窗格标题栏：从不 | | | |
| `pane_headers:split` | 窗格标题栏：分栏时 | | | |
| `pane_headers:always` | 窗格标题栏：总是 | | | |
| `toggle_widget_bar` | 显示/隐藏小部件栏 | ⌘J | Ctrl+Alt+Shift+J | |
| `edit_widgets` | 编辑小部件… | | | |
| `interface_style` | 更改界面风格… | | | |

### 远程主机

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `switch_host` | 切换主机… | ⌃⌘H | Ctrl+Shift+J | |
| `switch_host_window` | 切换主机窗口… | | | 本窗口显示当前远程主机的哪个窗口 |
| `add_remote_host` | 添加远程主机… | ⌃⌘N | Ctrl+Shift+Y | |
| `new_session_on_host` | 在主机上新建会话… | | | |
| `disconnect_host` | 断开主机连接… | | | |
| `forget_host` | 忘记已保存的主机… | | | 列出未连接的已保存主机；移除主机及其固定密钥前会先询问 |
| `update_remote_host` | 更新远程主机… | | | 当已连接的主机运行较旧的 Tern 时列出 |

### App

| Id | 面板标签 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `preferences` | 设置… | ⌘, | Ctrl+, | Settings 获得焦点时再次按下，会将其关闭；Settings 打开但未获得焦点时，则聚焦它 |
| `open_config` | 打开 settings.json | | Ctrl+Shift+F2 | |
| `reload_config` | 重新加载设置 | | Ctrl+Shift+F5 | |
| `reload_plugins` | 重新加载插件 | | | |
| `open_logs` | 打开日志与应用状态 | | | |
| `open_app_data` | 打开应用数据文件夹 | | | |
| `open_syntaxes_folder` | 打开语法文件夹 | | | 不在浏览器标签页中；文件夹缺失时会创建（[自定义语法高亮](/notes/tern/guides/syntaxes/)） |
| `quit` | 退出 Tern | ⌘Q | Alt+F4 | 破坏性操作 |
| `restart_tern` | 重启 Tern | | | |
| `fps` | 调试：显示 FPS | | | |
| `devtools` | 切换开发者工具 | ⌥⌘I, F12 | F12 | 在浏览器块中这些键改为检查其页面（`inspect_page`） |
| `screenshot` | 截屏 | | | |
| `show_commands` | 显示全部命令 | ⇧⌘P | Ctrl+Shift+F1 | 面板列出命令并获得焦点时再次按下，会将其关闭 |
| `sign_in` | 登录 Stencil | | | 桌面版；仅在未登录时 |
| `sign_out` | 退出 Stencil 登录 | | | |
| `check_for_updates` | 检查更新 | | | |
| `release_notes` | 新功能：发行说明 | | | |
| `help` | 帮助与文档 | | | 打开 docs.stencil.so/tern |
| `restart_to_update` | 重启以更新 | | | |
| `go_back_to_previous_version` | 回到上一个版本 | | | 桌面版；在更新仍保留被其替换的版本期间 |
| `restart_session_daemon` | 重启会话守护进程 | | | |
| `install_omp` | 安装 omp | | | 桌面版；在 Tern 接管 omp 之前 |
| `check_omp_updates` | 检查 omp 更新 | | | 在 Tern 接管 omp 期间 |
| `stop_managing_omp` | 停止接管 omp | | | 在 Tern 接管 omp 期间 |
| `install_ovnfs` | 安装 ovnfs | | | 桌面版；在 Tern 接管 ovnfs 之前 |
| `check_ovnfs_updates` | 检查 ovnfs 更新 | | | 在 Tern 接管 ovnfs 期间 |
| `stop_managing_ovnfs` | 停止接管 ovnfs | | | 在 Tern 接管 ovnfs 期间 |
| `install_abkit` | 安装 ABKit | | | 桌面版；在 Tern 接管 ABKit 之前 |
| `check_abkit_updates` | 检查 ABKit 更新 | | | 在 Tern 接管 ABKit 期间 |
| `stop_managing_abkit` | 停止接管 ABKit | | | 在 Tern 接管 ABKit 期间 |


### 覆盖的运行方式

1. 命令启动。如果没有已加载的插件为它的 id 注册了覆盖，则运行内置实现。
2. 否则，各插件针对该 id 的覆盖按插件顺序依次运行（插件按 id 排序加载），每个都拿到一个全新的窗口 `cx`，作为钩子 `override <id>`。
3. 第一个返回真值的覆盖会中止其余的覆盖，并跳过内置实现。抛出错误或超出预算的处理器按 `false` 计；其失败会以 toast 提示。
4. 如果没有任何覆盖返回真值，则运行内置实现。

只要任何一个插件处理器在运行，窗口的插件就会被暂时移出窗口，因此处理器中的 `cx:command(id)` 会直接运行内置实现：不会再执行任何覆盖，也不会产生递归。

## 键位映射动作

`tern.bind(chord, action)` 接受本节中的任意名称、任意[命令 id](#commands)或[插件动作](#plugin-actions)。名称在键位映射重建时解析，使用的解析器与 `settings.json` 的 `keybinds` 相同。

| 动作 | 作用 | Apple | PC | 备注 |
| --- | --- | --- | --- | --- |
| `palette` | 打开命令面板 | ⌘K | Ctrl+Shift+P | 面板显示 All 并获得焦点时再次按下，会将其关闭 |
| `goto_tab:N` | 激活标签页 `N`：会话自己的，或在 Settings › Appearance › Number side tabs across sessions 开启时侧边标签列表的 | ⌘1 … ⌘9, ⌥1 … ⌥9 | Ctrl+Shift+1 … Ctrl+Shift+9, Ctrl+Shift+0 (标签页 10), Alt+1 … Alt+9 | 从 1 开始计数；`goto_tab:0` 和非数字无法解析 |
| `last_tab` | 激活最后一个带编号的标签页：会话自己的，或在开启该设置时侧边标签列表的 | | | |
| `focus_pane:DIR` | 聚焦方向 `DIR` 上的窗格：若有多个，取最后聚焦的那个；在边缘时，Settings › General 可以移入 Files、在窗格间回绕，或在不回绕标签页的情况下移到下一个标签页 | ⌥⌘ 加一个方向键 | Ctrl+Alt+Shift 加一个方向键 | `left`, `right`, `up`, `down` |
| `resize_split:DIR` | 移动最近的分隔线 | ⌃⌘ 加一个方向键 | Alt+Shift 加一个方向键 | `left`, `right`, `up`, `down` |
| `find_older` | 跳到较旧的查找匹配 | ⌘G | F3, Ctrl+Shift+G | 查找栏打开期间 |
| `find_newer` | 跳到较新的查找匹配 | ⇧⌘G | Shift+F3 | 查找栏打开期间 |
| `scroll_top_at_shell` | 滚动到顶部 | | | 在终端中，全屏程序之外 |
| `scroll_bottom_at_shell` | 滚动到底部 | | | 在终端中，全屏程序之外 |
| `text:BYTES` | 把 `BYTES` 写入焦点终端的程序 | | | 支持 `\e`、`\r`、`\n`、`\t`、`\\`、`\xHH` 转义；其他任何转义都无法解析 |

`unbind`（以及 `[]`）是 `settings.json` 的 `keybinds` 特有的写法；它不是动作名称，因此 `tern.bind(chord, "unbind")` 会被略去。

```lua
tern.bind("ctrl+alt+1", "goto_tab:1")
tern.bind("ctrl+alt+c", "text:\x03") -- send ^C
tern.bind("ctrl+a>%", "split_right")
```

### 文本编辑：`edit.*`

作用于获得焦点的编辑器或文本字段，绝不作用于终端（其按键保留给程序）。

| 动作 | 作用 |
| --- | --- |
| edit.select_all | 全选 |
| edit.copy | 复制 |
| edit.cut | 剪切 |
| edit.paste | 粘贴 |
| edit.undo | 撤销 |
| edit.redo | 重做 |
| edit.select_word_left | 选区向左扩展一个词 |
| edit.select_word_right | 选区向右扩展一个词 |

### 代码与十六进制视图：`editor.*`

由焦点的代码视图或十六进制视图运行。它们只作用于单个组合键：在 `settings.json` 中，序列上的 `editor.*` 动作会被拒绝。

| 动作 | 作用 | Apple | PC |
| --- | --- | --- | --- |
| editor.move_lines_up | 上移所选行 | ⌥↑ | Alt+↑ |
| editor.move_lines_down | 下移所选行 | ⌥↓ | Alt+↓ |
| editor.duplicate_lines_up | 向上复制所选行（选区落在上面的副本上） | ⌥⇧↑ | Alt+Shift+↑ |
| editor.duplicate_lines_down | 向下复制所选行（选区落在下面的副本上） | ⌥⇧↓ | Alt+Shift+↓ |
| editor.add_caret_above | 在上一行添加一个插入符 | ⌃⇧↑ | Win+Shift+↑ |
| editor.add_caret_below | 在下一行添加一个插入符 | ⌃⇧↓ | Win+Shift+↓ |
| editor.add_next_occurrence | 先选中该词，再添加下一处相同出现 | ⌘D | Ctrl+Shift+D, Ctrl+D |
| editor.skip_occurrence | 跳过到下一处出现 | ⌥⌘D | Ctrl+Alt+D |
| editor.select_all_occurrences | 选中所有出现 | ⇧⌘L | Ctrl+F2, Ctrl+Shift+L |
| editor.select_line | 选中插入符所在的整行，含换行符；再按一次多选一行（PC 版 Tern：Ctrl+L） | ⌘L | Ctrl+L |
| editor.carets_at_line_ends | 在各选区的每行行尾各放一个插入符 | ⌥⇧I | Alt+Shift+I |
| editor.toggle_comment | 切换行注释 | ⌘/ | Ctrl+/ |
| editor.indent | 缩进 | Tab | Tab |
| editor.outdent | 反缩进 | ⇧Tab | Shift+Tab |
| editor.undo | 撤销 | ⌘Z | Ctrl+Z |
| editor.redo | 重做 | ⇧⌘Z | Ctrl+Shift+Z |
| editor.escape | 退出一层：查找栏、多余插入符、选区、内联块 | Esc | Esc |
| editor.leave_inline_block | 离开内联代码块（Markdown）；在块视图中该键会在下方打开一行 | ⌘⏎ | Ctrl+Enter |
| editor.newline_below | 在每个插入符所在行下方新建一行但不拆分该行，缩进与在行尾按 ⏎ 相同（文件代码视图） | ⌘⏎ | Ctrl+Enter |
| editor.newline_above | 在每个插入符所在行上方新建一行，并带上其缩进（在闭合符号前多缩进一级） | ⌥⌘⏎ | Ctrl+Alt+Enter |
| editor.toggle_wrap | 切换软折行 | ⌥Z | Alt+Z |
| editor.find | 查找 | ⌘F | Ctrl+F |
| editor.find_replace | 查找与替换 | ⌥⌘F | Ctrl+Alt+F |
| editor.go_to_line | 前往行（十六进制视图：前往偏移量） | ⌃G | Win+G |
| editor.find_next | 下一处匹配 | ⌘G | F3, Ctrl+G |
| editor.find_previous | 上一处匹配 | ⇧⌘G | Shift+F3, Ctrl+Shift+G |
| editor.use_selection_for_find | 将选区用作查找内容 | ⌘E | Ctrl+E |
| editor.delete_to_line_end | 删除到行尾（在行尾时：删除换行符），内容进入 kill 缓冲，该缓冲由所有代码视图共享且独立于剪贴板；两次按键之间没有其他编辑或插入符移动时会累积 | ⌃K | Win+K |
| editor.yank | 在每个插入符处插入 kill 缓冲（当插入符数量与执行删除的插入符数量相同时，每个插入符各得一段） | ⌃Y | Win+Y |
| editor.join_lines | 合并每个选区的行（插入符所在行与下一行）：每处换行及其两侧空白合并为一个空格，`)` `]` `}` 之前或空行之前则不留（PC 版 Tern：Ctrl+J） | ⌃J | Ctrl+J, Win+J |
| editor.next_change | 下一处 git 更改（循环） | ⌥F5 | Alt+F5 |
| editor.previous_change | 上一处 git 更改（循环） | ⇧⌥F5 | Alt+Shift+F5 |
| editor.subword_left | 到上一个子词的开头（camelCase 驼峰、缩写词、数字、`snake_case` 与 `kebab-case` 的片段；PC：Ctrl+Alt+←） | ⌃⌥← | Ctrl+Alt+←, Win+Alt+← |
| editor.subword_right | 到下一个子词的结尾（PC：Ctrl+Alt+→） | ⌃⌥→ | Ctrl+Alt+→, Win+Alt+→ |
| editor.select_subword_left | 扩展到上一个子词的开头 | ⌃⌥⇧← | Win+Alt+Shift+← |
| editor.select_subword_right | 扩展到下一个子词的结尾 | ⌃⌥⇧→ | Win+Alt+Shift+→ |
| editor.delete_subword_backward | 删除到上一个子词的开头（PC：Ctrl+Alt+Backspace） | ⌃⌥⌫ | Ctrl+Alt+Backspace, Win+Alt+Backspace |
| editor.delete_subword_forward | 删除到下一个子词的结尾 | ⌃⌥⌦ | Win+Alt+Delete |
| editor.expand_selection | 扩大每个选区：子词、词、字符串内容、字符串、括号内容、括号（向外）、整行、整个文档（PC：Alt+Shift+→） | ⌃⇧→ | Alt+Shift+→, Win+Shift+→ |
| editor.shrink_selection | 回到上一次扩大之前的选区（PC：Alt+Shift+←） | ⌃⇧← | Alt+Shift+←, Win+Shift+← |
| editor.fold | 折叠每个插入符处最内层的范围，或多行选区中所有在其中起始的范围 | ⌥⌘[ | Ctrl+Alt+[ |
| editor.unfold | 展开选区所在行上的折叠 | ⌥⌘] | Ctrl+Alt+] |
| editor.toggle_fold | 在主插入符处切换折叠 | ⌥⌘\ | Ctrl+Alt+\ |
| editor.fold_all | 折叠所有范围（含嵌套的） | ⇧⌥⌘[ | Ctrl+Alt+Shift+[ |
| editor.unfold_all | 展开一切 | ⇧⌥⌘] | Ctrl+Alt+Shift+] |

### 渲染后的 Markdown：`markdown.*`

由焦点的渲染 Markdown 视图运行；与 `editor.*` 一样只作用于单个组合键。

| 动作 | 作用 | Apple | PC |
| --- | --- | --- | --- |
| markdown.bold | 加粗：包裹或解开选区 | ⌘B | Ctrl+B |
| markdown.italic | 斜体 | ⌘I | Ctrl+I |
| markdown.strikethrough | 删除线 | ⇧⌘X | Ctrl+Shift+X |
| markdown.link | 链接卡片 | ⇧⌘K | Ctrl+Shift+K |
| markdown.move_block_up | 将块上移 | ⌥↑ | Alt+↑ |
| markdown.move_block_down | 将块下移 | ⌥↓ | Alt+↓ |
| markdown.duplicate_block | 复制块（块选区） | ⌘D | Ctrl+Shift+D, Ctrl+D |
| markdown.outdent | 抬升列表项 / 前一个表格单元格 | ⇧Tab | Shift+Tab |
| markdown.hard_break | 硬换行 | ⇧⏎ | Shift+Enter |
| markdown.extend_blocks_up | 块选区向上扩展 | ⇧↑ | Shift+↑ |
| markdown.extend_blocks_down | 块选区向下扩展 | ⇧↓ | Shift+↓ |

### 浏览器块：`browser.*`

当焦点在浏览器块、其页面或其地址栏中时（在地址栏中输入期间，Alt+← 和 Alt+→ 仍归地址栏所有）。在 Apple 键盘上，它们在 ⌘[ 和 ⌘] 上排在 `previous_pane` 和 `next_pane` 之前，与 Safari 一致，因此用侧键发送 ⌘[ / ⌘] 的鼠标工具在这里也能后退和前进；在其他地方 ⌘[ 和 ⌘] 仍在块之间移动。绑定了 ⌘[ 或 ⌘] 的 `keymap` 预设（Ghostty 的、cmux 的）会让它们保持优先。无论键位映射如何，鼠标自身的后退和前进按钮都会让页面移动。

| 动作 | 作用 | Apple | PC |
| --- | --- | --- | --- |
| browser.back | 后退到上一页 | ⌘[ | Alt+← |
| browser.forward | 前进到下一页 | ⌘] | Alt+→ |
| browser.reload | 重新加载页面 | ⌘R | Ctrl+R, F5 |
| browser.find | 在页面上查找 | | Ctrl+F |
| browser.new_tab | 新建一个标签页，在带标签页的块中 | ⌘T | Ctrl+T |
| browser.close_tab | 关闭当前显示的标签页，在带标签页的块中 | ⌘W | Ctrl+W |
| browser.next_tab | 显示下一个标签页，在带标签页的块中 | ⌃Tab | Ctrl+Tab |
| browser.previous_tab | 显示上一个标签页，在带标签页的块中 | ⌃⇧Tab | Ctrl+Shift+Tab |

这些标签页键沿袭 Chrome，只在块已有标签页时才生效（其工具栏的 + 会打开第二个）；在只有一个页面的块里，它们仍保留各自的其他职责：新建 Tern 标签页、关闭块、上一个 Tern 标签页。

在页面上查找（`find`，⌘F；PC 上也接受 Ctrl+F）使用浏览器引擎自带的查找：边输入边搜索，↵（⌘G）跳到页面上的下一处匹配，⇧↵（⇧⌘G）跳到上一处，循环往复；Esc 关闭查找栏并清除标记。计数显示引擎报告的内容：Windows 上显示当前匹配和总数，Linux 上显示总数，macOS 和 iOS 上只显示 "No matches"。

两个浏览器块并排时，把一个块的标签页从其标签条上拖到另一个块的标签条上（或在其只显示一个页面时拖到其工具栏上）即可把标签页移过去。在同一网站数据存储和主机内，页面原样迁移，历史和表单状态一并带去；否则它的地址会在另一个块的存储中打开。

### Git：`git.*`

当焦点在 git 块或 Files 窗格的 Changes 或 Refs 标签页中时；diff 键在 diff 中打开文件时生效。iOS 版和网页版不可用。

| 动作 | 作用 |
| --- | --- |
| git.find | 在打开的 diff 中查找，否则搜索提交图 |
| git.new_branch | 新建分支表单 |
| git.undo | 撤销最近一次操作（文本字段外） |
| git.redo | 重做最近一次被撤销的操作（文本字段外） |
| git.back | 在选区和打开的 diff 之间后退（文本字段外） |
| git.forward | 在选区和打开的 diff 之间前进（文本字段外） |
| git.next_commit | 选择下一个提交（diff 未打开时） |
| git.previous_commit | 选择上一个提交（diff 未打开时） |
| git.peek | 窥视所选提交，或关闭窥视 |
| git.select_working_tree | 选择工作树（diff 未打开时） |
| git.commit_message | 提交撰写器的 summary 字段 |
| git.refresh | 重新读取仓库 |
| git.filter_refs | Refs 标签页的过滤器 |
| git.next_hunk | 打开的 diff 的下一处 hunk（整文件视图：下一处更改）（⌥↓, ⌃↓） |
| git.previous_hunk | 打开的 diff 的上一处 hunk（⌥↑, ⌃↑） |
| git.next_line | 审查的行光标下移一行，越过末尾后进入下一个文件（↓, J） |
| git.previous_line | 审查的行光标上移一行，越过开头后进入上一个文件（↑, K） |
| git.next_file | 下一个更改的文件 |
| git.previous_file | 上一个更改的文件 |
| git.toggle_wrap | 折行较长的 diff 行 |
| git.cycle_whitespace | 空白：精确 → 忽略空白 → 忽略格式 |
| git.expand_context | 在当前 hunk 上下各多显示 20 行未更改内容 |
| git.toggle_all_context | 显示打开 diff 的所有未更改行，或再次折叠它们 |
| git.edit_file | 在文件块中编辑打开的工作树文件 |
| git.stage | 暂存 / 取消暂存所选行，否则整个文件 |
| git.discard_lines | 丢弃所选行（先询问） |
| git.discard_file | 丢弃打开文件中未暂存的更改（先询问） |
| git.comment | 在审查中针对所选行发表评论，否则光标所在行（C） |
| git.mark_reviewed | 将审查中的文件标记为已审查或取消（V） |

### SQLite 块：`sqlite.*`

在焦点的 SQLite 块中运行，且在该块获得焦点时列在命令面板中。区域动作（`sqlite.structure.*`、`sqlite.browse.*`、`sqlite.execute.*`、`sqlite.pragmas.*`）在该区域显示时列出。块级动作的默认键：⌘S `write`，⌘Z `undo`，⌥⌘1–⌥⌘4 四个区域，⌘E / ⌥⌘D / ⌘I 单元格、绘图和 schema 表单，⌘L `log`。

| 动作 | 标签 |
| --- | --- |
| sqlite.write | 保存更改 |
| sqlite.revert | 还原更改… |
| sqlite.undo | 撤销上次更改 |
| sqlite.area.structure | 显示数据库结构 |
| sqlite.area.browse | 浏览数据 |
| sqlite.area.execute | 执行 SQL |
| sqlite.area.pragmas | 编辑 pragma |
| sqlite.sheet.cell | 编辑单元格表单 |
| sqlite.sheet.plot | 绘图表单 |
| sqlite.sheet.schema | Schema 表单 |
| sqlite.log | SQL 日志 |
| sqlite.read_only | 以只读 / 可写重新打开 |
| sqlite.close | 关闭数据库 |
| sqlite.structure.refresh | 刷新结构 |
| sqlite.structure.browse | 浏览所选表 |
| sqlite.structure.modify | 修改所选对象… |
| sqlite.structure.delete | 删除所选对象… |
| sqlite.structure.copy_create | 复制创建语句 |
| sqlite.structure.copy_name | 复制名称 |
| sqlite.structure.copy_drop | 复制给 SQL 编辑器 |
| sqlite.structure.menu | 所选对象的菜单 |
| sqlite.structure.row_counts | 在结构中显示行数 |
| sqlite.structure.unfold_all | 展开所有对象 |
| sqlite.structure.fold_all | 折叠所有对象 |
| sqlite.browse.refresh | 刷新 |
| sqlite.browse.previous_table | 上一张表 |
| sqlite.browse.next_table | 下一张表 |
| sqlite.browse.new_tab | 新建数据浏览器 |
| sqlite.browse.rename_tab | 重命名数据浏览器… |
| sqlite.browse.close_tab | 关闭数据浏览器 |
| sqlite.browse.new_record | 新建记录 |
| sqlite.browse.insert_values | 插入值… |
| sqlite.browse.delete_records | 删除记录 |
| sqlite.browse.duplicate_record | 复制记录 |
| sqlite.browse.copy_above | 复制上方单元格 |
| sqlite.browse.set_null | 设为 NULL |
| sqlite.browse.clear_cells | 清空单元格 |
| sqlite.browse.delete | 删除记录或清空单元格 |
| sqlite.browse.cut | 剪切 |
| sqlite.browse.copy_headers | 连表头一起复制 |
| sqlite.browse.copy_sql | 复制为 SQL |
| sqlite.browse.select_all | 全选 |
| sqlite.browse.edit_cell | 编辑单元格… |
| sqlite.browse.find | 查找… |
| sqlite.browse.replace | 查找与替换… |
| sqlite.browse.find_next | 查找下一个 |
| sqlite.browse.find_previous | 查找上一个 |
| sqlite.browse.replace_next | 替换 |
| sqlite.browse.replace_all | 全部替换 |
| sqlite.browse.adjust_rows | 按内容调整行 |
| sqlite.browse.first_page | 第一页 |
| sqlite.browse.previous_page | 上一页 |
| sqlite.browse.next_page | 下一页 |
| sqlite.browse.last_page | 最后一页 |
| sqlite.browse.goto_row | 前往行… |
| sqlite.browse.clear_filters | 清除过滤器 |
| sqlite.browse.clear_sorting | 清除排序 |
| sqlite.browse.focus_filter | 过滤此列 |
| sqlite.browse.global_filter | 在任意列中过滤 |
| sqlite.browse.find_column | 查找列… |
| sqlite.browse.show_rowid | 显示 rowid 列 |
| sqlite.browse.freeze_columns | 冻结到这一列为止 |
| sqlite.browse.hide_columns | 隐藏列 |
| sqlite.browse.show_all_columns | 显示所有列 |
| sqlite.browse.select_column | 选择列 |
| sqlite.browse.unlock_view | 解锁视图编辑… |
| sqlite.browse.display_format | 编辑显示格式… |
| sqlite.browse.encoding | 设置编码… |
| sqlite.browse.encoding_all | 为所有表设置编码… |
| sqlite.browse.copy_column_name | 复制列名 |
| sqlite.browse.cond_formats | 编辑条件格式… |
| sqlite.browse.format_toolbar | 格式工具栏 |
| sqlite.browse.bold | 加粗 |
| sqlite.browse.italic | 斜体 |
| sqlite.browse.underline | 下划线 |
| sqlite.browse.align_left | 左对齐 |
| sqlite.browse.align_center | 居中对齐 |
| sqlite.browse.align_right | 右对齐 |
| sqlite.browse.align_justify | 两端对齐 |
| sqlite.browse.clear_format | 清除格式 |
| sqlite.browse.save_as_view | 将当前过滤器保存为视图… |
| sqlite.browse.export_csv | 将过滤后的数据导出为 CSV… |
| sqlite.browse.export_json | 将过滤后的数据导出为 JSON… |
| sqlite.execute.execute | 执行全部/所选 SQL |
| sqlite.execute.execute_line | 执行当前行 |
| sqlite.execute.stop | 停止 SQL 执行 |
| sqlite.execute.new_tab | 新建 SQL 标签页 |
| sqlite.execute.open_file | 打开 SQL 文件… |
| sqlite.execute.save_file | 保存 SQL 文件 |
| sqlite.execute.save_file_as | 将 SQL 文件另存为… |
| sqlite.execute.close_tab | 关闭 SQL 标签页 |
| sqlite.execute.rename_tab | 重命名 SQL 标签页… |
| sqlite.execute.duplicate_tab | 复制 SQL 标签页 |
| sqlite.execute.next_tab | 下一个 SQL 标签页 |
| sqlite.execute.previous_tab | 上一个 SQL 标签页 |
| sqlite.execute.focus_editor | 聚焦 SQL 编辑器 |
| sqlite.execute.focus_results | 聚焦 SQL 结果 |
| sqlite.execute.complete | 补全 SQL |
| sqlite.execute.zoom_in | 放大 SQL 编辑器 |
| sqlite.execute.zoom_out | 缩小 SQL 编辑器 |
| sqlite.execute.zoom_reset | 重置 SQL 编辑器缩放 |
| sqlite.execute.copy_with_headers | 连表头一起复制结果 |
| sqlite.execute.copy_as_sql | 将结果复制为 SQL |
| sqlite.execute.export_csv | 将结果导出为 CSV… |
| sqlite.execute.export_json | 将结果导出为 JSON… |
| sqlite.execute.save_as_view | 将结果保存为视图… |
| sqlite.execute.toggle_tiling | 结果与编辑器并排 |
| sqlite.pragmas.save | 保存 pragma |
| sqlite.pragmas.reset | 重置 pragma 修改 |
| sqlite.pragmas.refresh | 重新加载 pragma |
| sqlite.cell.apply | 编辑单元格：应用 |
| sqlite.cell.discard | 编辑单元格：放弃修改 |
| sqlite.cell.set_null | 编辑单元格：设为 NULL |
| sqlite.cell.import | 编辑单元格：从文件导入… |
| sqlite.cell.import_reference | 编辑单元格：保存文件引用… |
| sqlite.cell.export | 编辑单元格：导出到文件… |
| sqlite.cell.export_dump | 编辑单元格：导出十六进制转储… |
| sqlite.cell.open_external | 编辑单元格：在外部应用中打开 |
| sqlite.cell.open_default | 编辑单元格：在默认应用或浏览器中打开 |
| sqlite.cell.copy_hex_ascii | 编辑单元格：复制 Hex 和 ASCII |
| sqlite.cell.overwrite | 编辑单元格：覆盖模式 |
| sqlite.cell.word_wrap | 编辑单元格：自动折行 |
| sqlite.cell.auto_format | 编辑单元格：自动格式化 |
| sqlite.cell.sort_keys | 编辑单元格：排序键 |
| sqlite.cell.auto_switch | 编辑单元格：自动切换模式 |
| sqlite.cell.focus | 编辑单元格：聚焦编辑器 |
| sqlite.cell.mode.text | 编辑单元格：文本模式 |
| sqlite.cell.mode.rtl | 编辑单元格：RTL 文本模式 |
| sqlite.cell.mode.binary | 编辑单元格：二进制模式 |
| sqlite.cell.mode.image | 编辑单元格：图像模式 |
| sqlite.cell.mode.json | 编辑单元格：JSON 模式 |
| sqlite.cell.mode.xml | 编辑单元格：XML 模式 |
| sqlite.cell.mode.svg | 编辑单元格：SVG 模式 |
| sqlite.cell.mode.evaluation | 编辑单元格：求值模式 |
| sqlite.plot.copy | 绘图：复制图像 |
| sqlite.plot.save | 绘图：另存为 PNG、JPG 或 SVG… |
| sqlite.plot.load_all | 绘图：加载全部数据 |
| sqlite.plot.reset | 绘图：重置视图 |
| sqlite.plot.legend | 绘图：显示图例 |
| sqlite.plot.stacked | 绘图：堆叠柱状 |
| sqlite.plot.fixed | 绘图：固定数字格式 |
| sqlite.plot.log_x | 绘图：对数刻度（X） |
| sqlite.plot.log_y | 绘图：对数刻度（Y） |
| sqlite.dialogs.create_table | 创建表… |
| sqlite.dialogs.modify_table | 修改表… |
| sqlite.dialogs.create_index | 创建索引… |
| sqlite.dialogs.import_csv | 从 CSV 文件导入表… |
| sqlite.dialogs.import_csv_clipboard | 从剪贴板中的 CSV 数据导入表… |
| sqlite.dialogs.import_sql | 从 SQL 文件导入数据库… |
| sqlite.dialogs.export_csv | 将表导出为 CSV 文件… |
| sqlite.dialogs.export_json | 将表导出为 JSON… |
| sqlite.dialogs.export_sql | 将数据库导出为 SQL 文件… |
| sqlite.dialogs.set_null | 将值设为 NULL |
| sqlite.tools.compact | 压缩数据库… |
| sqlite.tools.integrity_check | 完整性检查 |
| sqlite.tools.quick_check | 快速完整性检查 |
| sqlite.tools.foreign_key_check | 外键检查 |
| sqlite.tools.optimize | 优化数据库 |
| sqlite.tools.row_counts | 在 SQL 标签页中显示行数 |
| sqlite.tools.load_extension | 加载扩展… |
| sqlite.tools.attach | 附加数据库… |
| sqlite.tools.detach | 分离数据库… |
| sqlite.tools.open_project | 打开项目… |
| sqlite.tools.save_project | 保存项目 |
| sqlite.tools.save_project_as | 将项目另存为… |
| sqlite.tools.save_all | 全部保存 |
| sqlite.tools.close_project | 关闭项目 |
| sqlite.tools.save_database_as | 将数据库另存为… |
| sqlite.tools.drop_select | Schema 拖放：SELECT 语句 |
| sqlite.tools.drop_insert | Schema 拖放：INSERT 语句 |
| sqlite.tools.drop_names | Schema 拖放：仅名称 |
| sqlite.tools.drop_qualified | Schema 拖放：带限定名 |
| sqlite.tools.drop_quoted | Schema 拖放：带引号名称 |
| sqlite.tools.recent_1 | 打开最近的数据库 1 |
| sqlite.tools.recent_2 | 打开最近的数据库 2 |
| sqlite.tools.recent_3 | 打开最近的数据库 3 |
| sqlite.tools.recent_4 | 打开最近的数据库 4 |
| sqlite.tools.recent_5 | 打开最近的数据库 5 |
| sqlite.tools.recent_6 | 打开最近的数据库 6 |
| sqlite.tools.recent_7 | 打开最近的数据库 7 |
| sqlite.tools.recent_8 | 打开最近的数据库 8 |
| sqlite.tools.recent_9 | 打开最近的数据库 9 |
| sqlite.tools.recent_flipped_1 | 打开最近的数据库 1，只读状态反转 |
| sqlite.tools.recent_flipped_2 | 打开最近的数据库 2，只读状态反转 |
| sqlite.tools.recent_flipped_3 | 打开最近的数据库 3，只读状态反转 |
| sqlite.tools.recent_flipped_4 | 打开最近的数据库 4，只读状态反转 |
| sqlite.tools.recent_flipped_5 | 打开最近的数据库 5，只读状态反转 |
| sqlite.tools.recent_flipped_6 | 打开最近的数据库 6，只读状态反转 |
| sqlite.tools.recent_flipped_7 | 打开最近的数据库 7，只读状态反转 |
| sqlite.tools.recent_flipped_8 | 打开最近的数据库 8，只读状态反转 |
| sqlite.tools.recent_flipped_9 | 打开最近的数据库 9，只读状态反转 |

### 笔记本块：`notebook.*`

在焦点的笔记本块中运行。

| 动作 | 标签 |
| --- | --- |
| notebook.edit | 编辑单元格 |
| notebook.command | 离开单元格编辑器 |
| notebook.run_select_below | 运行单元格，选中下方 |
| notebook.run | 运行所选单元格 |
| notebook.run_insert_below | 运行单元格，在下方插入 |
| notebook.run_all | 运行全部单元格 |
| notebook.run_above | 运行上方单元格 |
| notebook.run_below | 运行所选单元格及下方 |
| notebook.insert_above | 在上方插入单元格 |
| notebook.insert_below | 在下方插入单元格 |
| notebook.cut | 剪切单元格 |
| notebook.copy | 复制单元格 |
| notebook.paste_below | 粘贴单元格到下方 |
| notebook.paste_above | 粘贴单元格到上方 |
| notebook.duplicate | 复制单元格 |
| notebook.delete | 删除单元格 |
| notebook.twice.delete | 删除单元格（按两次） |
| notebook.twice.interrupt | 中断内核（按两次） |
| notebook.twice.restart | 重启内核（按两次） |
| notebook.undo | 撤销单元格操作 |
| notebook.redo | 重做单元格操作 |
| notebook.to_code | 改为代码 |
| notebook.to_markdown | 改为 markdown |
| notebook.to_raw | 改为 raw |
| notebook.heading.1 | 标题 1 |
| notebook.heading.2 | 标题 2 |
| notebook.heading.3 | 标题 3 |
| notebook.heading.4 | 标题 4 |
| notebook.heading.5 | 标题 5 |
| notebook.heading.6 | 标题 6 |
| notebook.select_above | 选择上方单元格 |
| notebook.select_below | 选择下方单元格 |
| notebook.extend_above | 选区向上扩展 |
| notebook.extend_below | 选区向下扩展 |
| notebook.select_all | 选择全部单元格 |
| notebook.move_up | 上移单元格 |
| notebook.move_down | 下移单元格 |
| notebook.merge | 合并所选单元格 |
| notebook.merge_above | 与上方单元格合并 |
| notebook.merge_below | 与下方单元格合并 |
| notebook.split | 拆分单元格 |
| notebook.collapse_input | 折叠输入 |
| notebook.collapse_output | 折叠输出 |
| notebook.scroll_output | 滚动输出 |
| notebook.line_numbers | 行号 |
| notebook.all_line_numbers | 所有单元格显示行号 |
| notebook.clear_output | 清除单元格输出 |
| notebook.clear_all | 清除全部输出 |
| notebook.interrupt | 中断内核 |
| notebook.restart | 重启内核… |
| notebook.restart_clear | 重启内核并清除输出… |
| notebook.restart_run_all | 重启内核并运行全部… |
| notebook.shutdown | 关闭内核 |
| notebook.interpreter | 更改解释器… |
| notebook.save | 保存笔记本 |
| notebook.save_key | 保存笔记本（命令模式） |
| notebook.save_as | 将笔记本另存为… |
| notebook.rename | 重命名笔记本… |
| notebook.revert_checkpoint | 将笔记本还原到检查点… |
| notebook.reload | 从磁盘重新加载笔记本 |
| notebook.export_python | 将笔记本导出为 Python… |
| notebook.export_markdown | 将笔记本导出为 Markdown… |
| notebook.export_html | 将笔记本导出为 HTML… |
| notebook.scroll_down | 向下滚动笔记本 |
| notebook.scroll_up | 向上滚动笔记本 |
| notebook.zoom_in | 放大笔记本 |
| notebook.zoom_out | 缩小笔记本 |
| notebook.zoom_reset | 重置笔记本缩放 |
| notebook.sheet.contents | 目录 |
| notebook.sheet.properties | 单元格属性 |
| notebook.sheet.variables | 变量 |
| notebook.sheet.help | 上下文帮助 |
| notebook.shortcuts | 笔记本键盘快捷键 |
| notebook.find_replace | 在笔记本中查找与替换 |
| notebook.apply_metadata | 应用元数据 |
| notebook.complete | 补全 |
| notebook.inspect | 显示检查提示 |

### 看板块：`board.*`

在焦点的看板块中运行，且在其文本字段之外。

| 动作 | 标签 |
| --- | --- |
| board.up | 选择上方卡片 |
| board.down | 选择下方卡片 |
| board.left | 选择上一泳道中的卡片 |
| board.right | 选择下一泳道中的卡片 |
| board.first | 选择第一张卡片 |
| board.last | 选择最后一张卡片 |
| board.move_up | 上移卡片 |
| board.move_down | 下移卡片 |
| board.move_left | 将卡片移到上一泳道 |
| board.move_right | 将卡片移到下一泳道 |
| board.toggle | 标记为完成或重新打开 |
| board.edit | 编辑卡片标题 |
| board.new_below | 在下方新建卡片 |
| board.new_above | 在上方新建卡片 |
| board.delete | 删除卡片 |
| board.undo | 撤销看板更改 |
| board.redo | 重做看板更改 |
| board.details | 卡片详情 |
| board.filter | 过滤卡片 |
| board.switch_view | 切换看板/列表视图 |
| board.hide_done | 隐藏已完成的卡片 |
| board.clear | 清除选择 |
| board.new_lane | 新建泳道 |
| board.rename_lane | 重命名泳道… |
| board.move_lane_left | 左移泳道 |
| board.move_lane_right | 右移泳道 |
| board.delete_lane | 删除泳道 |
| board.done_lane | 完成泳道 |
| board.open_markdown | 以 Markdown 打开 |

### 画布块：`canvas.*`

在焦点的画布块中运行，前提是画布持有按键，且在其文本编辑器之外。撤销和重做仅在有可撤销或重做的内容时生效，复制和剪切仅在有选区时生效。

| 动作 | 标签 |
| --- | --- |
| canvas.tool_select | 选择工具 |
| canvas.tool_lasso | 套索工具 |
| canvas.tool_hand | 抓手工具 |
| canvas.tool_draw | 绘制工具 |
| canvas.tool_highlight | 荧光笔 |
| canvas.tool_eraser | 橡皮擦 |
| canvas.tool_laser | 激光笔 |
| canvas.tool_arrow | 箭头 |
| canvas.tool_line | 直线 |
| canvas.tool_rect | 矩形 |
| canvas.tool_ellipse | 椭圆 |
| canvas.tool_diamond | 菱形 |
| canvas.tool_triangle | 三角形 |
| canvas.tool_hexagon | 六边形 |
| canvas.tool_parallelogram | 平行四边形 |
| canvas.tool_star | 星形 |
| canvas.tool_cylinder | 圆柱 |
| canvas.tool_pill | 胶囊 |
| canvas.tool_bracket | 方括号 |
| canvas.tool_brace | 花括号 |
| canvas.tool_polygon | 多边形 |
| canvas.tool_curve | 曲线 |
| canvas.tool_text | 文本工具 |
| canvas.toggle_tool_lock | 保持工具选中 |
| canvas.undo | 撤销 |
| canvas.redo | 重做 |
| canvas.cut | 剪切 |
| canvas.copy | 复制 |
| canvas.paste | 粘贴 |
| canvas.delete | 删除 |
| canvas.duplicate | 复制副本 |
| canvas.select_all | 全选 |
| canvas.deselect | 取消选择 |
| canvas.group | 成组 |
| canvas.ungroup | 解除成组 |
| canvas.toggle_lock | 锁定 |
| canvas.copy_style | 复制样式 |
| canvas.paste_style | 粘贴样式 |
| canvas.bring_to_front | 置于顶层 |
| canvas.bring_forward | 上移一层 |
| canvas.send_backward | 下移一层 |
| canvas.send_to_back | 置于底层 |
| canvas.align_left | 左对齐 |
| canvas.align_center | 居中对齐 |
| canvas.align_right | 右对齐 |
| canvas.align_top | 顶对齐 |
| canvas.align_middle | 垂直居中对齐 |
| canvas.align_bottom | 底对齐 |
| canvas.distribute_horizontally | 水平分布 |
| canvas.distribute_vertically | 垂直分布 |
| canvas.flip_horizontally | 水平翻转 |
| canvas.flip_vertically | 垂直翻转 |
| canvas.edit_text | 编辑文本 |
| canvas.crop | 裁剪 |
| canvas.reset_crop | 重置裁剪 |
| canvas.insert_image | 插入图片… |
| canvas.zoom_in | 放大 |
| canvas.zoom_out | 缩小 |
| canvas.zoom_to_fit | 缩放以适应 |
| canvas.zoom_to_selection | 缩放到选区 |
| canvas.zoom_reset | 缩放至 100% |
| canvas.look_clean | 整洁风格 |
| canvas.look_mono | 单色风格 |
| canvas.look_sketch | 手绘风格 |
| canvas.paper_dots | 点阵纸面 |
| canvas.paper_grid | 网格纸面 |
| canvas.paper_lines | 横线纸面 |
| canvas.paper_none | 素色纸面 |
| canvas.fill_none | 无填充 |
| canvas.fill_semi | 半透明填充 |
| canvas.fill_solid | 实心填充 |
| canvas.fill_pattern | 图案填充 |

## 插件动作

插件 `hello` 中 id 为 `say_hi` 的窗口插件 [`tern.command`](/notes/tern/reference/api-window/#terncommand) 会成为动作 `plugin.hello.say_hi`。命令面板以它的 `title` 显示它，归入它的 `group`（默认：插件名）。该动作名称可由任意插件用 `tern.bind` 绑定，也可在 `settings.json` 的 `keybinds` 中绑定，并可由状态栏分段的 `command` 指定。它不是内置命令，因此 `tern.override` 和 `cx:command` 会拒绝它。

传给 `tern.bind` 的函数会获得动作名 `plugin.<plugin>.bind.<n>`，`n` 从 0 起为该插件的函数绑定计数。这就是命令 id 不允许叫 `bind` 的原因。

任何 `plugin.<a>.<b>`，只要两部分都非空即可解析，无论该插件是否存在。当某个按键触发它时，Tern 会在已加载的插件中查找 `<a>` 及其命令 `<b>`（或函数绑定 `<n>`）；若找不到，则什么也不发生。

```lua
tern.command({
	id = "say_hi",
	title = "Say hi",
	run = function(cx)
		cx:toast("info", "hi")
	end,
})
tern.bind("ctrl+alt+shift+h", "plugin." .. tern.plugin.id .. ".say_hi")
```

完整讲解见[命令、按键与覆盖](/notes/tern/guides/commands/)。

## 组合键

`tern.bind` 的组合键写法与 `settings.json` 的 `keybinds` 相同：

- 用 `+` 连接的修饰键 `ctrl`、`alt`（或 `opt`）、`shift`、`cmd`（或 `super`），后接一个键。
- 键可以是按当前布局打出的字符（`ctrl+shift+2`、`cmd+plus`）、具名键、`f1`–`f20`，或物理键（`cmd+digit_1`、`ctrl+key_a`、`alt+bracket_left`）。
- 序列用 `>` 连接多个组合键：`ctrl+a>c` 是先 ⌃A 再 C。最后一个之前的组合键是前缀。
- 单独的修饰键（`cmd`、`shift` 等）表示该键的轻敲：按下并放开，不夹带任何其他键。轻敲只能组成轻敲序列，每一次与上一次相隔不超过半秒：`shift>shift` 就是按两次 Shift（Tern 将 `cmd>cmd`，即连按两次 ⌘，绑定到 `carly`）。任何其他键或一次点击都会终止序列。
- 在 Windows 和 Linux 上（以及开启了 `swap_ctrl_cmd` 的 macOS 上），`ctrl` 指 Ctrl 键，`cmd`/`super` 指 Windows 键或 Super 键。

插件绑定位于 Tern 默认键位和键盘预设之上、用户 `keybinds` 之下。插件只能增加按键：凡是默认键位或预设已绑定的键，或与它们的某个序列互为开头或延伸的绑定，都会被略去。

## 错误

| 调用 | 错误输入 | 结果 |
| --- | --- | --- |
| `tern.override(id, fn)` | `id` 不是命令 id | 抛出 ``tern.override: unknown command `<id>` `` |
| `cx:command(id)` | `id` 不是命令 id | 抛出 ``unknown command `<id>` `` |
| `tern.command(def)` | `id` 含字母、数字、`_`、`-` 以外的字符，或为 `bind` | 抛出 ``tern.command: bad id `<id>` (letters, digits, `_` and `-`; not `bind`)`` |
| `tern.bind(chord, action)` | `action` 既不是字符串也不是函数 | 抛出 `tern.bind: the action is a name or a function` |
| `tern.bind(chord, action)` | 组合键或动作名称无法解析 | 调用本身不报错。键位映射重建时该绑定被略去，日志中出现警告 `plugin bind left out` 并附解析错误（名称则是 ``unknown action `<name>` ``） |
| `tern.bind(chord, action)` | 默认键位或预设已绑定的键 | 略去；日志警告 `plugin bind left out: the preset binds these keys` |

`tern.bind` 不会检查 `plugin.*` 动作是否存在；未知的动作可以解析，按下时什么都不做。
