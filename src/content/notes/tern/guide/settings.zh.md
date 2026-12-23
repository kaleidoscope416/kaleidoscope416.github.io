---
title: "设置与快捷键"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/settings"
published: true
---

**Settings…** ⌘, (Ctrl+,) 打开设置，页面沿侧边排列。每处更改立即生效。

## 设置页面

| 页面 | 内容 |
| --- | --- |
| General | 你的 shell；新标签页和分屏的起始内容；选中即复制；链接；浏览器数据；Files 窗格；自动保存；macOS 权限、Windows 资源管理器集成及其他系统集成；更新；Tern 管理的工具（omp、ovnfs、ABKit） |
| Agents | 新 agent 块运行的 agent、agent 通知、ACP 聊天、自定义 agent 和 MCP 服务器 |
| Appearance | 主题、浅色或深色、界面样式（布局、标签页在顶部或侧边）、窗格、字体、聊天样式、光标 |
| Terminal | 滚动与回滚缓冲区、原生程序界面和命令输出、折叠、原生提示符、安全（剪贴板、链接、来自程序的通知）与粘贴 |
| Lenses | 每个内置命令透镜，开或关 |
| Databases | SQLite 块 |
| Notebooks | Notebook 块：内核、运行、编辑、输出、保存 |
| Carly | Carly 的模型、记忆、语音和时间表 |
| Keyboard | 每个快捷键、来自其他终端的预设、修饰键、全局热键、快捷终端、输入法、Secure Keyboard Entry |
| Git | Git 块与当前聚焦的仓库 |
| Plugins | 加载哪些插件；重载与安装 |
| Sessions | 会话守护进程、登录时启动、菜单栏或托盘图标、重连主机、关闭前确认 |
| Hosts | 远程主机、共享这台机器的会话、主机密钥 |
| Advanced | `settings.json`、日志与诊断、崩溃报告、主题与语法文件夹、渲染 |

设置保存在 `settings.json` 中，它只记录你与默认值不同的部分。**Open settings.json** 打开它，**Reload settings** 应用手工编辑；Settings › Advanced › Settings file 显示其位置。自定义 CSS 主题放在那里显示的主题文件夹中（[Custom
Themes](../guides/themes.md)）。

Tern 把窗口和侧边栏大小、停靠窗格的位置、最近使用的数据库和其他上次使用的视图选项保存在本设备的
`state.json` 中。首次加载时，它把这些条目从 `settings.json`
移出，并遵循符号链接。你可以只同步 `settings.json` 而不同步那份状态。

- Linux: `$XDG_STATE_HOME/tern/state.json` (默认 `~/.local/state/tern/state.json`)
- macOS: `~/Library/Application Support/Tern/state.json`
- Windows: `%LOCALAPPDATA%\Tern\state.json`

如果你设置了 `TERN_CONFIG_DIR`，两个文件都保存在那个目录里。

命令面板也可以直接更改外观：**Change theme…** ⌃⌘T
(Ctrl+Shift+M)、**Next layout**、**Increase font size** ⌘= (Ctrl+Shift+=)、
**Decrease font size** ⌘- (Ctrl+Shift+-) 和 **Reset font size** ⌘0
(Ctrl+Shift+Backspace)。

## 手机按键行

在 iOS 和 Android 应用中，在键盘上方横向滑动可以看到更多按键，包括 Paste、Enter 和 Hide keyboard。在 **Settings ›
Keyboard › Key row** 中，用箭头给按键排序，× 移除一个，
+ 加回来。顺序保存在这台设备上。在方向键上向上滑动可使用 Home、Page Down、Page Up 或 End。

`key_row` 设置从左到右列出按键。其默认值为
`["esc", "tab", "ctrl", "alt", "left", "down", "up", "right", "paste", "enter", "hide_keyboard"]`。
**Your keys** (`extra_keys`) 在它们上方另加一行快捷键：
用空格分隔各快捷键，用 `>` 分隔序列的各步，例如 `ctrl+alt+delete ctrl+b>%`。

## 更改快捷键

Settings › Keyboard 按区域列出每个快捷键。悬停某个命令：**+** 录制一个快捷键，键帽上的 **×** 移除一个。先后键入的按键组成一个序列，单独点按一次修饰键也算在内，比如连按两次 ⌘。更改以 `keybinds` 形式保存在 `settings.json` 中，每个改动的行都有个圆点标记。

Settings › Keyboard › Preset › Shortcuts 把另一个终端的默认按键叠加到 Tern 的上面：Ghostty、kitty、cmux 或 tmux。其组合键采用它们的按键；Tern 的其他快捷键保持不变。用 tmux 时，你先按前缀，再按 tmux 表中的键。

### 快捷终端

在 macOS 和 Windows 上，Settings › Keyboard › Global hotkeys 设置一个能从任何应用唤出 Tern 的键，以及一个快捷终端的键：一个悬浮在最前端应用之上的终端。在 Linux 上，在你桌面的键盘设置中把 `tern quick` 绑定到一个键。Settings › Keyboard › Quick terminal 设置其样式，以及失焦时是否隐藏。**Keep as a tab in the main
window** ⌘↩ (Ctrl+Alt+Enter) 保留其终端。

## 默认快捷键

Mac 组合键在前，PC 组合键（Windows 和 Linux）在括号中。Settings ›
Keyboard 显示你的键盘和预设实际使用的组合键。

### 窗口与命令面板

| 命令 | 快捷键 |
| --- | --- |
| Command palette | ⌘K (Ctrl+Shift+P) |
| **Show all commands** | ⇧⌘P (Ctrl+Shift+F1) |
| **Settings…** | ⌘, (Ctrl+,) |
| **New window** | ⌘N (Ctrl+Shift+N) |
| Ask Carly | 连按两次 ⌘ (连按两次 Ctrl) |
| **Show needs-attention inbox** | ⇧⌘I (Ctrl+Shift+I) |
| **Show/hide files** | ⌃⌘E (Ctrl+Shift+E) |
| **Focus Files** | ⇧⌘E (Ctrl+0) |
| **Toggle tab orientation** | ⇧⌘S (Ctrl+Shift+\\) |
| **Show/hide sidebar** | ⌘B (Ctrl+Alt+Shift+\\) |
| **Show/hide widget bar** | ⌘J (Ctrl+Alt+Shift+J) |
| **Peek at tabs** | ⌃⌥↓ (Ctrl+Alt+↓) |
| **Mission Control** | ⌃⌥↑ (Ctrl+Alt+↑) |
| **Quit Tern** | ⌘Q (Alt+F4) |

### 标签页、块与会话

| 命令 | 快捷键 |
| --- | --- |
| **New tab** | ⌘T (Ctrl+Shift+T) |
| **New shell block** | ⇧⌘T (Ctrl+Shift+\`) |
| **New agent block** | ⇧⌘A (Ctrl+Shift+A) |
| **New browser block…** | ⇧⌘B (Ctrl+Shift+B) |
| **New git block** | ⌥⌘G (Ctrl+Alt+Shift+G) |
| **New canvas block** | ⌥⌘E (Ctrl+Alt+Shift+E) |
| **Split right** | ⌘D (Ctrl+Shift+Enter) |
| **Split down** | ⇧⌘D (Ctrl+Shift+O) |
| **Close block** | ⌘W (Ctrl+Shift+W) |
| **Close tab** | ⌥⌘W (Ctrl+Shift+Q) |
| **Reopen closed tab** | ⌥⇧⌘T (Ctrl+Alt+Shift+U) |
| **Zoom block** | ⇧⌘↩ (Ctrl+Shift+R) |
| **Broadcast input** | ⌃⌘B (Ctrl+Alt+Shift+B) |
| **Next tab**, **Previous tab** | ⇧⌘] ⇧⌘[ (Ctrl+Shift+→ Ctrl+Shift+←) |
| Tab 1 to 9 | ⌘1…⌘9 (Ctrl+Shift+1…9) |
| **Next block**, **Previous block** | ⌘] ⌘[ (Ctrl+Shift+] Ctrl+Shift+[) |
| **Switch session…** | ⌃⌘K (Ctrl+Shift+Space) |
| **Find pane in all sessions…** | ⌃⌥⌘K (Ctrl+Alt+Shift+Space) |
| **Show running tabs…** | ⌃⌥⌘R (Ctrl+Alt+Shift+D) |
| **Copy link to chat** (omp 聊天) | ⌥⇧⌘C (Ctrl+Alt+Shift+C) |
| **Switch host…** | ⌃⌘H (Ctrl+Shift+J) |
| **Add remote host…** | ⌃⌘N (Ctrl+Shift+Y) |

### 终端

| 命令 | 快捷键 |
| --- | --- |
| **Copy**, **Paste** | ⌘C ⌘V (Ctrl+Shift+C Ctrl+Shift+V) |
| **Find in scrollback** | ⌘F (Ctrl+Shift+F) |
| **Jump to previous prompt** | ⌘↑ (Ctrl+Shift+Z) |
| **Jump to next prompt** | ⌘↓ (Ctrl+Shift+X) |
| **Clear screen and scrollback** | ⇧⌘K (Ctrl+Shift+K) |
| **Insert path…** | ⌥⌘P (Ctrl+Shift+/) |

### 文件

| 命令 | 快捷键 |
| --- | --- |
| **Open file…** | ⌘P (Ctrl+F12) |
| **Search in project…** | ⇧⌘F (Ctrl+Alt+Shift+F) |
| **Save** | ⌘S (Ctrl+S) |
| **Send selection to agent** | ⌥⌘L (Ctrl+Alt+Shift+L) |

更多按键见 [tabs and splits](/notes/tern/guide/tabs-panes-sessions/)、
[the terminal](/notes/tern/guide/terminal/)、[files](/notes/tern/guide/files/) 和 [git](/notes/tern/guide/git/) 各页。
