---
title: "终端"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/terminal"
published: true
---

shell 块就是一个运行你的 shell 的终端。Settings › General › Shell
› Shell 设置使用哪个 shell；留空则运行你的登录 shell。

## Shell 集成

Tern 在启动 zsh、bash、fish、
nushell 和 PowerShell 时，在你自己的启动文件之后，向它们注入其 [shell 集成](/notes/tern/guides/shell/)。它告诉 Tern 每个提示符和命令从哪里开始、到哪里结束、命令如何结束、目录和标题。命令透镜、提示符跳转、折叠、原生提示符以及块的忙碌状态都来自它。

开启 Settings › Terminal › Prompt › Native prompt 后，Tern 会自己绘制 shell 的提示符行。**Prompt style…** 和 **Prompt segments…** 设置它的外观。

## 命令透镜

Tern 会把它认识的命令（如 git、ls、cargo 和
docker）的输出显示为原生视图：表格、树和徽章。原始输出始终只需一次点击即可看到。Settings › Terminal › Programs › Native command output 可关闭此功能，Settings › Lenses 可逐个开关每个内置透镜。
插件也可以添加自己的透镜（[Command
Lenses](../guides/lenses.md)）。

同一节中：

- **Fold output longer than**: 命令的长输出在结束后折叠为首尾几行。**Fold or unfold long output** 可切换。
- **Native completion**: Tab 补全以原生弹层显示；决定补全内容的仍是 shell。
- **Native program surfaces**: 支持 Tern Surface
  Protocol 的程序（如 omp）绘制原生视图。

## 回滚缓冲区与查找

| 操作 | 快捷键 |
| --- | --- |
| **Find in scrollback** | ⌘F (Ctrl+Shift+F) |
| 上一个和下一个匹配 | ⌘G ⇧⌘G (F3 Shift+F3) |
| 用该查询搜索项目 | 再次按 ⌘F (Ctrl+Shift+F) |
| **Jump to previous prompt**, **Jump to next prompt** | ⌘↑ ⌘↓ (Ctrl+Shift+Z Ctrl+Shift+X) |
| **Scroll up a page**, **Scroll down a page** | ⌘PgUp ⌘PgDn (Ctrl+Shift+PgUp Ctrl+Shift+PgDn) |
| **Scroll to top**, **Scroll to bottom** | ⌘Home ⌘End (Ctrl+Shift+Home Ctrl+Shift+End) |
| **Clear screen and scrollback** | ⇧⌘K (Ctrl+Shift+K) |
| **Open scrollback in editor** | Mac 上无 (Ctrl+Shift+H) |

Settings › Terminal › Scrolling › Scrollback 设置每个终端保留多少行。同一节还设置平滑滚动、滚动条和滚动速度。**Restart shell** 会重新启动该块的 shell。

## 链接

终端输出中的链接可以通过单击打开，或仅通过 ⌘-click (Ctrl-click) 打开：Settings › General › Links › Open links with。⌘-click 总是能打开。**Open web links in** 选择用 Tern（浏览器块）还是默认浏览器打开；按住 ⌥ (Alt) 再点击则打开另一个。文件链接始终在 Tern 中打开。

程序也可以打印文本隐藏了地址的链接（OSC 8）：
Settings › Terminal › Security › Program links 设置它们是直接打开、先询问，还是被忽略。

## 剪贴板

用 ⌘C ⌘V (Ctrl+Shift+C Ctrl+Shift+V, 或 Ctrl+Insert
Shift+Insert) 复制粘贴。**Paste selection**（PC 上为 Ctrl+Shift+S）粘贴最近选中的文本。

- Settings › General › Selection › Copy on select 把每次完成的选区放入剪贴板。在 Linux 上，同一节还有 **Middle-click paste**。
- Settings › Terminal › Security › Programs copy to the clipboard 设置 vim、tmux 和通过 ssh 运行的程序是否可以复制（OSC 52）。程序从不读取剪贴板：它们只能拿到你粘贴的内容，而开启了模式 5522 的程序会把它读作一次粘贴事件（`tern docs protocol/input`）。
- Settings › Terminal › Pasting 在有风险的粘贴（控制字符，或会把每一行都当作命令运行的换行）和大段粘贴前先询问，并对在 shell 提示符处粘贴的 URL 加引号。

## 键盘

在 Mac 上，Settings › Keyboard › Modifiers › Option as Alt 设置哪些 Option 键向程序发送 Alt；其余的按键入布局的字符。Auto 在美式布局上两者都启用，在其他布局上都不启用。

⌘← 和 ⌘→ 移动到行首和行尾，⌘⌫ 从光标删除到行首，与 Terminal 中一样，适用于读取这些按键的 shell 和其他程序。

**Insert path…** ⌥⌘P (Ctrl+Shift+/) 键入你选择的路径。

### Secure Keyboard Entry

在 macOS 上，当聚焦的块在等待密码（`sudo`、`ssh`）时，其他应用无法读取你键入的内容，块的角落会显示一把锁。Settings › Keyboard › Secure Keyboard Entry 有 **At password
prompts**、**Always** 和 **Show a lock**。

## 通知

程序的提醒（OSC 9、99 和 777）会以 toast 形式显示并进入通知中心：**Show needs-attention inbox** ⇧⌘I (Ctrl+Shift+I)。
等待你的程序和失败的命令会以卡片形式停留在窗口右上角，直到被处理；见 [When an agent needs
you](agents.md#when-an-agent-needs-you)。
Settings › Terminal › Security › Program notifications 可将它们关闭。
上报自身状态的程序（OSC 7501，如 omp）会以这种方式报告它在等你或已完成，它的提醒就不会显示。

## tmux

tmux 和其他程序一样在一个块中运行，Tern 会把它的状态栏绘制为自己的界面。见 [tmux in Tern](/notes/tern/guides/tmux/)。
