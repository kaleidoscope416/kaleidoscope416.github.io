---
title: "文件与编辑器"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/files"
published: true
---

## Files 窗格

**Show/hide files** ⌃⌘E (Ctrl+Shift+E) 在块的旁边显示聚焦块所在目录的树；**Focus Files** ⇧⌘E (Ctrl+0) 把键盘焦点移过去。它会跟随你正在工作的块；**Files: Pin folder /
Follow block** 可固定在某个文件夹上，**Files: Open folder…** 选择一个文件夹。**Files: Filter…** 按名称收窄树。

行会显示 git 的状态：已修改、已暂存、未跟踪和冲突的文件，以及包含它们的文件夹。本身就是一个 checkout 的文件夹（你浏览的文件夹内部的克隆、子模块）也会显示自己的改动，即使在任何仓库之外。

单击一个文件可以瞥一眼：Tern 在一个卡片里显示它，悬浮在你的块之上，直到你点击别处。↑ 和 ↓ 在文件间移动，Esc 关闭卡片。双击文件，或把它拖到窗格或标签页上，可将其作为文件块保持打开。Settings › General › Files › Open on click 可关闭这个"瞥一眼"功能，这样单击只做选择（双击或 Space 打开）。

Settings › General › Files 还可设置：

- **Show hidden files**: 显示点文件。`.git` 和 `.DS_Store` 永远不显示。
- **Show ignored files**: git 忽略的内容以变暗方式显示。
- **Search ignored files**: 过滤时会进入 `node_modules` 这类被忽略的文件夹。
- **Compact folders**: 只含一个文件夹的文件夹显示为一行。
- **Reveal the active file**: 树会跟随你正在工作的文件块。

窗格 ⋯ 菜单中的 **Sort By** 可按 Name、Date
Modified、Date Created 或 Manual 对每个文件夹排序，升序或降序；文件夹始终排在最前。选择 Manual 时，把一行拖到同级行的顶边或底边即可放到那里，或用 ⇧⌘↑ 和 ⇧⌘↓
(Ctrl+Shift+↑ 和 Ctrl+Shift+↓)，或行菜单 **Move** 的上下按钮移动选区。Tern 会记住每个文件夹的顺序；新文件排在你放置的那些之后。

Files 窗格还有针对仓库的 Changes 和 Refs 标签页；见 [Git](/notes/tern/guide/git/)。

在远程主机上，**Files: Upload files to remote folder…** 和 **Files:
Download to this machine** 在主机与你的电脑之间移动文件。

## 文件块

文件块就是一个编辑器。用以下方式打开：

- **Open file…** ⌘P (Ctrl+F12)，按名称查找文件。
- **Search in project…** ⇧⌘F (Ctrl+Alt+Shift+F)，或在查找栏（⌘F ⌘F）中再按一次 Find，它搜索文件内容：一个搜索栏从窗口顶部落下，匹配的行按文件分组在其下流入。↑↓ 选择一行，↵ 打开它（⌘↵ 在聚焦窗格旁边打开），Esc 收起搜索栏并保留搜索供下次使用。Aa、ab 和 .* 分别匹配大小写、整词和正则表达式；替换图标（⇧⌘H）添加一条 Replace 栏，漏斗用来设置包含/排除的 glob 以及隐藏和被忽略的文件。Replace 栏打开时，每条匹配行会先显示被划掉的匹配内容和其后的替换文本，再进行替换。
- Files 窗格中某个文件夹菜单里的 **Find in Folder…**，或命令面板中的 **Search in
  current folder…**，会打开同一条搜索栏，但只针对该文件夹而非整个项目。查询前的一个 chip 标明文件夹；其 × 会重新搜索整个项目。
- 终端输出中的文件链接，或 Files 窗格。
- 在 Tern 的 shell 中运行 `tern open PATH[:LINE[:COL]]`；`--split right`、
  `--split down`、`--tab` 和 `--preview` 选择打开的位置。

| 操作 | 快捷键 |
| --- | --- |
| **Save** | ⌘S (Ctrl+S) |
| **Save as…** | ⌥⇧⌘S (Ctrl+Alt+Shift+S) |
| **Go to line…** | ⌃G (Ctrl+G) |
| **Wrap lines** | ⌥Z (Alt+Z) |
| **Toggle Markdown source** | ⌘E (Ctrl+E) |
| **Next change**, **Previous change** | ⌥F5 ⌥⇧F5 (Alt+F5 Alt+Shift+F5) |
| **Send selection to agent** | ⌥⌘L (Ctrl+Alt+Shift+L) |

Markdown 文件以可在原处编辑的排版文本打开；**Toggle Markdown
source** 显示源码。**Revert to saved**、**Reopen with encoding…**
和 **Convert line endings…** 在命令面板中。

在 Markdown 文件或 note 中键入 `[[` 可链接另一个 note：Tern 会列出该文件所在文件夹以及其仓库其余部分的 Markdown 文件（note 的则是其窗格所在文件夹），输入时按最佳匹配排序，⏎ 写入 `[[name]]`。
⌘-click (Ctrl-click) 一个 `[[name]]` 链接可打开该 note，⌥⌘-click 则在旁边打开；`[[name|shown text]]` 和 `[[name#Heading]]` 也同样有效。指向尚不存在的 note 的链接会提议在文件旁创建它。

JSON Lines（`.jsonl` 和 `.ndjson`）会在 JSON 大纲中打开，每条记录一行，按文件顺序排列。展开一行可以查看或编辑其字段。使用行上方的过滤器（⌘F / Ctrl+F）搜索键和值（不区分大小写），或精确匹配某个字段：

- `.level=error` 匹配字符串 `"error"`；`.request.method=POST`
  会跟随嵌套对象。
- `.status=404` 匹配数字；`.status="404"` 匹配字符串。
  数字按书写形式匹配。`.retry=null` 匹配显式的 null，而不是缺失的字段。

对于 jq 风格的查询，使用 `jq:` 加路径或管道：

- `jq: .request.path` 只显示路径。每个结果都标明其原始记录和字段；编辑它会修改文件中的那个值。
- `select(.level == "error" and .request.status >= 500)` 保留整条记录。以 `select(` 开头的查询不需要 `jq:` 前缀。
- `jq: select(.retry) | .attempts[] | .duration` 显示每次尝试的时长。用 `.attempts[-1]` 取最后一项，或用 `.["request.id"]` 取含点的键。

这是 jq 的一个子集，用于选取已有的值，不是 shell 命令。缺失的投影不产生行；显式的 `null` 是一个结果。SQL 之类的用 **Table**，`map` 或 `group_by` 这类变换则在终端里运行 `jq`。按 ↓ 移到结果，→ 展开，Esc 清除查询。**Source** 显示原始行。

Settings › General › Saving › Auto-save 会在延迟后或焦点移动时保存文件块。无论哪种方式，未保存的文本都能在退出后保留，而磁盘上被修改的文件绝不会覆盖保存。

**New note** ⌥⌘N (Ctrl+Alt+Shift+N) 在聚焦块旁边打开一个 Markdown note，随会话保存。**Session note** 显示会话自己的 note，该会话的每个标签页都能到达。

## 语言服务器

打开源文件会在**拥有该文件的主机**上启动已安装的语言服务器。
Tern 会查看该主机的 PATH，然后查看 Zed 在该主机上下载的服务器；它自己不下载服务器。例如 Go 用 `gopls`，Rust 用 `rust-analyzer`，C 和
C++ 用 `clangd`，shell 脚本用 `bash-language-server`。没有扩展名的脚本按其 `#!` 行读取，因此 `#!/usr/bin/env bash` 会得到 Bash 高亮和
shell 服务器。

要查看服务器状态，在命令面板打开 **Edit widgets…**，并在 **Focused pane** 下添加 **Language Server**。与 **Branch** 一样，它位于 widget 栏中并跟随焦点。
它显示当前选中源文件的服务器，在终端或不受支持的文件上则消失。点击该 widget 可查看服务器详情、启用服务器，或在安装后重试。Settings › Files & Editor › Language Servers 可以关闭单个功能，或指定不同的服务器命令。

服务器就绪后，按 **F12** 或 **⌘-click**（PC 上为 **Ctrl-click**）符号即可跳到其定义。同时按住 **Shift** 跳到其**类型定义**，或再加上 **Option**（PC 上为 **Alt**）在当前文件旁边打开结果。单独 Option/Alt-click 仍然会添加光标。右键符号可进行导航、查找引用、重命名和代码操作，包括不需要修饰键的 **Open Definition Beside**。
键入标识符可获得补全，或用 **Ctrl+Space** 请求补全。用 ↑/↓ 选择，Tab 或 Enter 接受，Esc 关闭。可用操作取决于服务器支持的能力。如果 macOS 用 Ctrl+Space 切换输入源，可在 Tern 的命令面板中选择 **Trigger Autocomplete**。在没有服务器补全的文件里，键入三个字母（或 Ctrl+Space）会建议文件中已有的单词，最近的在前。

## 预览

除了文本，文件块和"瞥一眼"还能显示图片、PDF、视频和音频。
安装 ABKit 后视频和音频才能播放：命令面板中的 **Install ABKit**（或 Settings › General）会安装它并保持最新。

SQLite 文件作为数据库打开，notebook 则作为 notebook 打开；见
[Browser and Other Blocks](/notes/tern/guide/blocks/)。
