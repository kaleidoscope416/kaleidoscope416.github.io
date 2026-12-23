---
title: "Git 块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/git"
published: true
---

`git` 命令驱动仓库的提交图、变更、差异界面和 Git 表单。可以用它们来布置 Git UI 截图，或从控制端点检查仓库。它们只在桌面构建上运行，包括桌面无头运行；不支持的平台会跳过它们并给出警告。

## 打开与等待

| 命令 | 作用 |
| --- | --- |
| `git open [fixture\|media\|"<dir>"]` | 打开包含某个目录的仓库，或一个生成的 fixture 仓库。当前标签页中已有该仓库的块会获得焦点。 |
| `git wait` | 等待仓库、选区细节和打开的文件完成加载。 |
| `git loading` | 清空仓库快照，清除其选区并标记为未读，用于加载状态截图。 |

`git open` 的默认值是 `fixture`。相对目录使用与其他 fixture 路径相同的路径解析；目录必须属于某个 Git 仓库。找不到仓库或 fixture 无法构建时，打开可能失败。

生成的仓库需要 Git 和一个可写的临时目录，而不需要 `app/tern/goldens/fixtures` 中的文件。它们有固定的身份和日期，并忽略用户的 Git 配置：

- `fixture` 构建 **orbit**，一个小型 Rust 库，带有已合并的 `feature/lanes`、未合并的 `fix/long-subjects`、标签 `v0.1.0` 和 `v0.2.0`、一个 `origin` 远端、领先 `origin/main` 两个提交的 `main`，以及一个 stash。`src/lib.rs` 已暂存，`src/graph.rs` 有未暂存的变更（包括一个纯格式化 hunk），`src/palette.rs` 未被跟踪。
- `media` 构建 **brand-kit**，带有变更的 `assets/badge.png` 和 `icons/mark.svg`，用于图片比较。

每个 fixture 每个进程在临时存储中构建一次。同一进程中的脚本共享它；另一个进程得到自己的副本。

除 `open` 外的每个命令都作用于获得焦点的 Git 块，或当前标签页中最新的可见 Git 块。没有时以 `no git block (git open first)` 失败。

`open`、`wait`、选区、搜索、差异、上下文、偏好以及提交 AI 面板会等待真实的仓库工作，然后安定 450 毫秒。它们在 20 秒后超时。加载包括选区细节、语法高亮和图片显示。仓库打开或文件加载失败同样会结束等待：仅凭完成不能证明加载成功。其他命令安定 450 毫秒，不等待仓库工作。

`tern ctl state` 将该命令族暴露为 `git_blocks` 对象而不是数组：`git_blocks.blocks[]` 包含每个块的 `id`、`focused`、`repo`、`editor` 和 `media`。打开/加载方面检查 `repo.path`、`repo.name`、`repo.ready`、`repo.head` 和仓库计数；`repo.open.error` 报告打开文件的错误。仓库打开之前 `repo` 可以为 null。

## 提交图与选区

| 命令 | 作用 |
| --- | --- |
| `git select wip` | 选中工作树：该块的检查器显示其变更和提交撰写器。 |
| `git select none` | 清除选区。 |
| `git select <n>` | 选中并滚动到提交图第 `n` 行，从零开始。 |
| `git select <a>..<b>` | 选中两个提交图行之间的范围。 |
| `git select "<rev>"` | 选中 `HEAD`、一个分支、一个标签、`stash@{n}` 或一个十六进制提交 ID/前缀。 |
| `git search ["<query>"]` | 关闭打开的文件，打开并聚焦提交图搜索，并设置其查询。省略查询则以空搜索打开。 |

行必须存在于已加载的提交图中。修订使用已加载仓库的分支、标签和 stash，而不是任意 Git 修订表达式。数字词即使加引号也被视为行号；十六进制 ID/前缀必须至少包含一个字母才被视为修订。行缺失或修订无法解析时失败。stash 是被检查的对象，而不是在提交图中定位的目标。

状态在 `git_blocks.blocks[].repo.selection`（`kind`：`none`、`wip`、带链接工作树或 ovnfs 检出之 `root` 的 `worktree`，或带提交 `ids` 的 `commits`）和 `repo.search` 中反映这些命令。

## 差异与文件

| 命令 | 作用 |
| --- | --- |
| `git diff ["<path>"] [file\|history]` | 将一个变更文件作为差异打开（默认），或其整个文件（`file`），或其历史（`history`）。 |
| `git find ["<query>"]` | 在当前差异或整文件编辑器中打开查找并设置其查询；省略则使用空查询。 |
| `git pick <n>` | 选中前 `n` 行变更的差异行。 |
| `git context more` | 显示当前 hunk 周围未变更的行。 |
| `git context all` | 显示所有未变更的行，或再次将其折叠。 |

不带路径时，`diff` 选择第一个变更的工作树文件，然后是选中提交或范围中的第一个文件。带路径时，对该确切的仓库相对路径使用相同的优先级。工作树文件选中工作树；未暂存的变更优先于已暂存的。`file` 和 `history` 是尾随的模式词，不是单独的命令。

没有匹配的变更或选中提交的文件时，`diff` 失败。`find` 需要一个打开的文件；`pick` 需要一个已加载的差异；`context` 需要一个打开的差异界面。`n` 是非负整数：零不选中任何行，大于变更行数的数字会选中所有可用的变更行。

检查 `git_blocks.blocks[].repo.open`：`path`、`scope`（`staged`、`unstaged`、`commit:<id>` 或 `range`）、`mode`、`loaded`、`error` 和 `picked`。整文件编辑器和图片比较状态在块的 `editor` 和 `media` 中。差异查找和展开的上下文没有专用的状态字段。

```text
ready
git open fixture
zoom
git diff "src/graph.rs"
git context more
shot git-context
```

## 差异偏好

| 命令 | 作用 |
| --- | --- |
| `git set split on\|off` | 切换并排差异。 |
| `git set image-split on\|off` | 将两侧都变更的图片在并排与前后滑杆之间切换。 |
| `git set wrap on\|off` | 切换行换行。 |
| `git set tree on\|off` | 将文件列表在树与列表之间切换。 |
| `git whitespace exact\|ignore-space\|ignore-formatting` | 设置空白比较。 |

这些更改的是窗口的 Git 偏好，而不仅是选中的文件，并且在普通窗口中会保存设置。无头设置不保存。它们仍然需要 Git 块。`git_blocks` 没有专用的偏好字段；请用 `tree` 或截图检查最终的界面。

## 文件与引用

| 命令 | 作用 |
| --- | --- |
| `git tab files\|changes\|refs` | 显示那个 Files 面板标签页。 |
| `git refs fold branches\|remotes\|tags\|stashes\|worktrees\|submodules` | 折叠一个 Refs 分区。 |
| `git refs unfold branches\|remotes\|tags\|stashes\|worktrees\|submodules` | 展开一个 Refs 分区。 |
| `git refs filter ["<text>"]` | 设置 Refs 过滤器；省略则清除。 |

未知的标签页或分区是错误。状态将当前标签页暴露为 `git_blocks.files_tab`，将 Refs 视图暴露为 `git_blocks.refs`。

## 示例 AI 面板

| 命令 | 作用 |
| --- | --- |
| `git ai explain` | 选中 `HEAD` 并显示一段预设的提交解释。 |
| `git ai message` | 选中 `HEAD` 并显示一段预设的建议提交信息。 |
| `git ai staging` | 选中工作树并显示一个进行中的 AI 暂存横幅。 |
| `git ai staged` | 选中工作树并显示一个已完成的 AI 暂存横幅。 |

这些呈现的是示例 UI，而不是真实的 AI 请求或暂存操作。`HEAD` 没有提交时，`explain` 和 `message` 失败。`staging` 和 `staged` 在块的检查器中显示横幅。状态反映选区，但不暴露示例 AI 答案或横幅。

## 对话框、菜单与 peek

| 命令 | 作用 |
| --- | --- |
| `git dialog branch\|rename\|tag\|message\|remote\|remote-url\|init\|clone\|patch\|stash\|confirm\|discard\|ai-stage` | 打开一个部分填好的示例 Git 表单。 |
| `git menu commit\|branch\|tag\|stash\|file\|rows` | 为选中的提交（否则为 `HEAD`）、当前分支、第一个标签、最新的 stash、第一个变更文件或被选中的差异行打开上下文菜单。 |
| `git peek` | 打开选中提交的 peek，回退到 `HEAD`。 |

对话框表单不会提交操作。`branch` 故意包含一个无效名称来展示校验；`remote` 选中 GitHub，而 `remote-url` 使用 URL。未知的表单失败，包括 `git dialog open`。

目标不存在时菜单失败：没有提交、分离的 `HEAD`、没有标签、没有 stash、没有变更文件或没有被选中的行。在 `git menu rows` 之前请使用 `git pick`。peek 要求提交的提交图行已被绘制且其内容已加载；否则失败。

状态将 `git_blocks.dialog` 和 `git_blocks.peek` 报告为布尔值。菜单可通过 `tern ctl menus` 查看，没有专用的 `git_blocks` 字段。

```text
ready
git open media
zoom
git diff "assets/badge.png"
shot git-image
```

## 另见

- [脚本](/notes/tern/scripts/)：语法、运行脚本和时序。
- [文件面板](/notes/tern/scripts/files/)：Files 面板控件。
- [偏好](/notes/tern/scripts/prefs/)：窗口设置。
- [控制命令](/notes/tern/scripts/control/)：状态、菜单和检查。
- [调试](/notes/tern/guides/debugging/)：从脚本驱动一个窗口。
