---
title: "浏览器与其他块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/blocks"
published: true
---

除了 shell 和 agent，块还可以容纳网页、白板、数据库等。每个都会在聚焦块旁边打开，并像其他块一样分屏、移动和关闭。

## 浏览器块

**New browser block…** ⇧⌘B (Ctrl+Shift+B) 在块中打开一个网页。
**Focus address field** ⌘L (Ctrl+Shift+L) 输入地址；⌘[ ⌘] (Alt+←
Alt+→) 后退和前进，⌘R (Ctrl+R, F5) 刷新页面。
**Inspect page** ⌥⌘I (F12) 打开页面的检查器。**New browser picture in picture** ⌥⇧⌘B (Ctrl+Alt+Shift+B) 让一个页面悬浮在你的块之上，**Open URL in split** 在聚焦块旁边打开一个地址。

终端输出中的 Web 链接默认在浏览器块中打开，除非 Settings ›
General › Links › Open web links in 设为 Default browser。

在 macOS 和 Linux 上，地址栏中块的个人资料 chip 选择它在哪里保存 cookie、登录信息和缓存。Settings › General › Browser › Website
data for new browser blocks 设置默认值：全部共用一个存储、每个仓库一个、每个会话一个，或在 chip 中用 New profile… 创建的个人资料。

在 macOS 15.4 及更高版本上，浏览器块可以运行 WebExtensions：Settings ›
General › Browser extensions › Add… 接受一个未打包扩展的文件夹或其 `.zip`，`tern browser extension add PATH` 也是如此（`list` 和
`remove ID` 用于管理）。扩展会获得其清单所要求的每一项权限和站点，带 action 的扩展会在浏览器工具栏显示一个按钮，点击打开其弹窗。agent 在自己的个人资料中浏览的页面不运行任何扩展。用 ABKit 绘制的浏览器块也不运行。

agent 和 `tern browser` 命令可以驱动浏览器块。它们打开的页面把数据保存在自己的存储里，在个人资料 chip 中列为 Agents，你可以替它们在那里登录，除非 agent 指定了 `profile`。Settings › General › Browser › Website data for agents' pages 为它们选择另一个存储：共享的、每仓库或每会话（按页面所悬浮的块），或你创建的个人资料。

Settings › General › Browser › Close after opening in default browser 会让块的 Open in default browser 按钮同时关闭该块，或当它有多个标签页时只关闭它当前显示的那个。

远程主机上某个块中的 agent 会驱动显示该块所在会话的那个 Tern 窗口中的浏览器块——当主机没有自己的 Tern 窗口时：显示该块的窗口，否则是你最近使用的那个。它的页面经由主机加载，因此主机需要是 macOS 14 或更高版本的 Mac 或 Linux 机器，且其 `access.toml` 允许转发页面（`forward` 不是 `"off"`）。它只能驱动主机的浏览器块，只能加载 `http`、
`https` 和 `about:blank` 地址，且无法读取本机的文件或剪贴板，也无法选择下载位置。

## Canvas 块

**New canvas block** ⌥⌘E (Ctrl+Alt+Shift+E) 打开一块白板，可用于形状、墨迹、箭头、文字和图片，随会话保存。**Open canvas
file…** 从文件打开。Carly 可以读取 canvas 并在上面作画。

## Board 块

**New board block** ⌥⌘K (Ctrl+Alt+Shift+K) 把项目的任务文件（`TODO.md` 或类似，随第一次改动创建）作为卡片看板打开。
**Open board…** 和 **Open as board** 以同样方式打开其他 Markdown 文件。

## Notebook 块

**New notebook** 在聚焦块的文件夹中打开一个未保存的 Jupyter notebook；**Open notebook…** 打开一个 `.ipynb` 文件。Settings › Notebooks 设置内核运行的 Python（默认是该文件夹的虚拟环境，否则 `python3`）、内核何时启动，以及运行、编辑、输出和保存的行为。

## SQLite 块

**New database…** 创建一个 SQLite 数据库，**New in-memory database**
打开一个临时的，**Open database…** 或 **Open database read-only…**
⇧⌘O (Ctrl+Alt+Shift+O) 打开一个文件。在 shell 中，`tern db PATH` 同样如此。Settings › Databases 设置数据浏览器、单元格颜色、SQL
编辑器和扩展。

## 任务管理器与 screen 块

- **New task-manager block** 列出机器上的进程。**Profile
  process** 对选中的进程采样生成火焰图。
- **New screen block** 实时显示会话所在机器的屏幕，并允许你控制它。**Stop controlling the screen** ⌃⌥Esc
  (Ctrl+Alt+Esc) 会回到仅查看模式。

screen 块的工具栏：

- **Zoom**：− 和 + 分步缩放；缩放菜单可选 **Fit to block**、
  **Actual size (100%)** 或某个缩放级别。捏合可在指针处缩放。缩放后的屏幕在仅查看模式下可用拖动或滚轮平移，在控制模式下按住滚轮和 ⌃⌥ (Ctrl+Alt) 平移。
- **Grab** (⌃⌥G, Ctrl+Alt+G) 在你控制屏幕时接管指针：在 macOS、Windows 和 Linux 上它会隐藏并留在窗口内，其移动会带动远程指针，因此能到达远程屏幕的每一条边。此后每个按键都发往远程机器，Tern 自己的快捷键也不例外，除了 **Stop controlling the screen** ⌃⌥Esc
  (Ctrl+Alt+Esc)，它松开指针并让块回到仅查看模式。切换到另一个窗口或块同样会松开。系统留给自己的快捷键（⌘Tab、Ctrl+Alt+Del）仍留在系统。
- **Keys** 在键盘约定不同时出现，例如 Mac 控制 Windows 或 Linux，或反过来。**Translate shortcuts** 是默认；**Send keys as pressed** 原样发送按键。新建的 screen 块沿用上次对同一台机器的选择。
  - **从 Mac**：左 ⌘ 当作 Ctrl（⌘C、⌘V、⌘Z、⌘-click）；右 ⌘ 仍是 Windows/Super 键，⌃ 仍是 Ctrl。⌘← 和 ⌘→ 到行首和行尾（Home 和 End）；⌘↑ 和 ⌘↓ 到文档开头和结尾（Ctrl+Home 和 Ctrl+End）。⌥← 和 ⌥→ 按词移动（Ctrl+← 和 Ctrl+→），⌥⌫ 删除一个词（Ctrl+⌫），⌘Q
    关闭窗口（Alt+F4）。
  - **从 PC**：左 Ctrl 当作 ⌘；右 Ctrl 和 Windows/Super 键当作 ⌃，因此右 Ctrl+C 仍然能中断终端。Home 和 End 到行首和行尾（⌘← 和 ⌘→）；左 Ctrl+Home
    和 Ctrl+End 到文档开头和结尾（⌘↑ 和 ⌘↓）。
    左 Ctrl+← 和 Ctrl+→ 按词移动（⌥← 和 ⌥→），左 Ctrl+⌫ 删除一个词（⌥⌫），Alt+F4 退出应用（⌘Q）。左 Ctrl+C 和 Ctrl+V 通过剪贴板复制粘贴，正如 Mac 上的 ⌘C 和 ⌘V。
- **Sound** 在这台电脑上播放另一台电脑的声音。默认关闭，且只在对方电脑能共享声音时出现（macOS 13
  或更高版本、Windows，或带 PulseAudio 或 PipeWire 的 Linux）。查看本机自己的屏幕时永远不会出现。从 Mac 共享时，Tern 自己的声音会被排除。比特率跟随 **Quality**，从 128 kbps 到 **Low bandwidth** 的 48 kbps。新建的 screen 块沿用上次对同一台机器的声音设置。
- **Quality**：**Auto**（本机无损，另一台机器用 JPEG）、
  **Lossless**、**High**、**Balanced** 和 **Low bandwidth**，或 **Custom** 的编解码器、JPEG 质量和比特率上限。只显示远程机器能发送的编解码器，更改无需重连即生效，块会记住它；新建的 screen 块沿用上次对同一台机器的选择的画质。运行较旧 Tern 的机器不显示画质菜单。
- **Full screen** (⌃⌥F, Ctrl+Alt+Shift+Enter) 让块铺满整个窗口并把窗口设为全屏。再按一次该按钮，或块处于仅查看模式时按 Escape，即退出。

## 画中画

任何块都可以悬浮在其他块之上：**Picture in picture** ⌃⌘P
(Ctrl+Alt+Shift+P)。**Hide pictures in picture** ⌃⌥⌘P (Ctrl+Shift+;) 把该标签页的画中画收拢到其边缘或再次显示，**Dock picture in picture** 命令则把一个放回分屏。
