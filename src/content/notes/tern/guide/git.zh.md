---
title: "Git"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guide/git"
published: true
---

Tern 读取你工作目录所属的仓库。Git 出现在三个地方：

- **Git 块**：**New git block** ⌥⌘G (Ctrl+Alt+Shift+G) 在聚焦块旁为其 checkout 打开一个 git 块。它显示提交图、分支、提交详情与 diff，以及你的工作区改动。
- **Files 窗格**的 Changes 和 Refs 标签页，可在文件旁边做同样的工作（[Files and the Editor](/notes/tern/guide/files/#the-files-pane)）。
- **Review changes**：在标签页上审查聚焦块所在 checkout 的改动。点击分支 widget 也是同样的效果。

在 shell 中输入的 `git` 命令同样会以原生视图显示；见 [命令透镜](/notes/tern/guide/terminal/#command-lenses)。

## GitHub

GitHub 块原生显示 github.com 仓库的 pull request、issue 和 Actions 运行，各自带列表。从命令面板 ⌘K 对聚焦块的仓库（其 `upstream` remote，否则 `origin`）运行 **List pull requests**、
**List issues** 或 **List Actions runs**，或点击任何指向 pull request、issue、列表或运行的 github.com 链接：无论在终端、agent 聊天、Markdown 还是文件里。⌥-click 会改为在 Web 链接的打开位置打开；Settings › General › Links › Open GitHub pages in Tern 可关闭此功能。

- **Pull requests**：对话（描述、评论、diff 上的评审及其评论、提交和事件）、Commits、Checks 和 Files changed，以及旁边的评审者、指派人、标签、里程碑、项目和关联 issue。可以评论、批准或请求修改、合并（squash、rebase 或合并提交，或 auto-merge）、标记 ready 或转为 draft、关闭和重新打开、编辑标题、标签、指派人和评审者，并在新标签页中检出该分支（当块是从该仓库的 checkout 打开时）。
- **Issues**：同样的对话和事实；可以评论、以 completed 或 not planned 关闭、重新打开、编辑标题。
- **Actions**：按工作流、状态、分支和操作者列出运行；一次运行的任务、注解和产物，每个任务的步骤和日志。可以重跑全部或失败的任务、重跑单个任务，或取消一次运行。

工具栏提供 Back 和 Forward（⌘[ 和 ⌘]）、刷新（⌘R），并在角落用浏览器打开 GitHub 上的该页面。会变化的页面（进行中的运行、等待中的检查）会自行刷新。

GitHub 块像你自己一样通过本机上的 [GitHub CLI](https://cli.github.com) 与 GitHub 通信：安装它并用 `gh auth login` 登录（发现它已登出的块会主动提议）。手机和浏览器标签页会在浏览器中打开 GitHub 页面。

## 移动

在 git 块或 Files 窗格的 git 标签页中：

| 键 | 作用 |
| --- | --- |
| j k, 或 ↓ ↑ | 下一个和上一个提交，或 diff 中的一行 |
| ⌥↓ ⌥↑ (也是 ⌃↓ ⌃↑) | 下一个和上一个 hunk |
| ] [ | 下一个和上一个文件 |
| Space | 瞥一眼选中的提交或文件 |
| z, ⇧z | 显示更多上下文，或全部上下文 |
| w | 折行，或选择工作区 |
| e | 编辑该文件 |
| / | 过滤 refs |
| r | 刷新 |
| ⌘F (Ctrl+Shift+F) | 在 diff 中查找，或搜索提交图 |
| ⌃- ⌃⇧- (Alt+← Alt+→) | 后退和前进 |

## 暂存与提交

| 键 | 作用 |
| --- | --- |
| s 或 u | 暂存或取消暂存选区 |
| x | 丢弃选中的行 |
| ⌫ 或 Delete | 丢弃该文件 |
| c | 编写提交信息 |
| ⌘Z ⇧⌘Z (Ctrl+Z Ctrl+Y) | 撤销和重做 |
| ⌘B (Ctrl+B) | 新建分支 |

Settings › Git 设置抓取、历史与 diff 的显示方式、你的提交身份、SSH 与签名、git 通知、外部编辑器和 git 可执行文件。Large file storage 和 Sparse checkout 作用于当前聚焦的仓库。

**Fast-forward the default branch**（Settings › Git，默认关闭）让你的窗格和 git 块所工作的 checkout 保持最新：每个自动抓取间隔后，Tern 会抓取每个 checkout 的 remote（`origin`，或其唯一 remote），并在该分支没有自己的提交时，把 remote 的 `HEAD` 所指分支移动到 remote 所在位置。它从不合并。当被跟踪文件有未提交改动、有 merge、rebase、cherry-pick 或 revert 正在进行，或有 agent 或命令在该 checkout 中工作时，被检出的默认分支会等待；检出的是其他分支时只有该分支会移动，除非另一个 worktree 已检出它。分支移动时会弹出 toast 提示，且在其偏离 remote 时提示一次。

## 审查

**Review changes** 逐文件读取你的改动：工作区的、未暂存的或已暂存的；或者——在其面板顶部选择——自离开默认分支以来的检出分支（按 pull request 的方式呈现）、`gh` 所知的该分支的 pull request，或一次最近的提交。git 块中某个提交菜单里的 **Review** 会审查该提交（选中多个时 **Review selected
commits** 会把它们作为一个改动来审查）；某个分支菜单里的 **Review** 会审查该分支。

- **评论**：在装订线中选择行（点击、⇧-click 或拖动）并按 c，或所选行上方工具栏的 **Comment**；或悬停在某行并点击其 **+**。写好评论后按 ⌘↩ (Ctrl+Enter)。
  评论显示在其行下方，带 Edit 和 Delete，并在其上方的行变化时跟随该行。所在行已消失的评论会标记 **Outdated**。文件头部的评论按钮针对整个文件评论（图片、二进制文件，或改动整体）；这些评论显示在头部下方。
- **询问 agent**：评论框中的 **Ask agent** 会把你写的内容作为关于这些行的问题，连同文件、行号和周围的改动，发给在该仓库中工作的 agent（没有时会启动一个）并聚焦它；单条评论自己的 **Ask agent** 则询问该评论。列表中的 **Send comments to agent** 会让 agent 把每条评论当作一次评审来处理。
- **已审查文件**：v，或列表中文件前的勾，可把文件标记为已审查。列表显示已审查的文件数；改动再次变化的文件不再保留标记。

评论和已审查文件归属于你审查的对象（分支的评论会随分支获得新提交而保留），并在 Tern 重启后仍与仓库保持在一起。

## AI 辅助

Git 块可以向 AI 模型求助。它通过 [omp](/notes/tern/guide/agents/#omp) 并使用 omp 的登录来运行，因此需要安装 omp：

- 提交详情或其右键菜单中的 **Explain with AI** 会解释该提交做了什么。它还会读取仓库根目录的 `AGENTS.md`——按仓库所在机器上工作区中的内容读取（最多 24 KiB）——作为上下文。**Dismiss** 旁的 **Copy** 会把整个解释复制为 Markdown。
- 提交信息编辑器根据已暂存的改动撰写提交信息。
- **Stage with AI…** 只暂存与你输入的描述匹配的改动。

Settings › Git › AI assistant › Model 选择 omp 的模型或角色；留空使用 omp 的 commit 角色，否则其 smol 角色。

## 把代码发给 agent

在文件块中选中文本并选择 **Send selection to agent** ⌥⌘L
(Ctrl+Alt+Shift+L)：选区会连同其路径和行号一起进入 agent 的提示框。见 [Agents and Carly](/notes/tern/guide/agents/)。

在 diff 中也一样——未暂存的、已暂存的、某次提交的或某个范围的、unified 或 split 视图：选中代码文本，或在行号装订线中选取行（Shift 扩展，⌘ (Ctrl) 添加不连续的行；在提交或范围中选取即为选择），然后按 ⌥⌘L。agent 的提示框会收到文件的路径（重命名时为 old → new）、改动内容（`unstaged changes`、`staged changes`、
`commit <id> <subject>` 或该范围）以及新旧行号，然后是一个只含这些行的 `diff` 块：删除的行按其旧行号，新增的行按其新行号，中间未变的行作为上下文，每段连续行一个 `@@` hunk。在 split 视图中，选区取其覆盖的一侧或多侧。
不会发送或暂存任何内容；完成提示后由你自己发送。
