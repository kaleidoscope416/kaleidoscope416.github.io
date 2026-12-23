---
title: "文件块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/file"
published: true
---

`file` 用于打开文件并驱动其文本、图片、3D 模型（OBJ、PLY、VRML）和十六进制视图。可以用它来捕捉加载、编辑、磁盘冲突和 git 变更，而无需通过文件选择器导航。命令作用于获得焦点的文件块，或当前标签页中最近获得焦点的文件块；需要文件块的命令在不存在时会以 `no file block` 失败。

## 打开文件

| 命令 | 作用 |
| --- | --- |
| `file open <path> [split\|beside\|tab\|preview] [<line>[:<col>]] [nowait]` | 打开一个路径，可选地在某个文本位置打开。 |
| `file scratch <name> [split\|beside\|tab\|preview] [nowait]` | 将已提交的 fixture 复制到一个全新的临时目录并打开该副本。 |
| `file fixture large\|longline\|mdlong\|huge\|bin4g\|git\|gitmd\|editorconfig\|readonly [split\|beside\|tab\|preview] [nowait]` | 生成一个临时 fixture 并打开它。 |

不指定放置方式时，打开遵循 Tern 的正常放置策略。`split` 和 `beside` 是同义词；`tab` 在标签页中打开，`preview` 请求一个预览块。放置方式、位置和 `nowait` 可以在路径之后任意重排。如果给出了多个放置方式，最后一个生效。

打开通常会等待当前标签页的文件块完成加载、高亮并更新完其 git 变更，然后安定 350 毫秒。`nowait` 跳过该等待。打开失败会使命令失败。行和列从 1 开始；省略列即该行行首。

相对路径首先在 `app/tern/goldens/fixtures/files` 下查找已有的 fixture，否则按[脚本](/notes/tern/scripts/#fixtures)中描述的常规 fixture/路径解析处理。绝对路径直接使用。`scratch` 接受一个文件名，而不是包含 `/` 的路径；在编辑、保存、覆盖或删除已提交 fixture 之前请先使用它。

已提交的 fixture 名都在该目录下：`anim.gif`、`blob.bin`、`crlf.txt`、`icon.svg`、`latin1.txt`、`links.txt`、`mixed-eol.txt`、`notes.md`、`photo.jpg`、`report.pdf`、`sample.rs` 和 `wide.png`。

生成的 fixture：

| 名称 | 内容 |
| --- | --- |
| `large` | 一百万行类似 Rust 的代码，约 42 MB。 |
| `longline` | 一行 5 MB 的压缩 JavaScript。 |
| `mdlong` | 一篇包含散文、列表、代码和表格的长 Markdown 文档。 |
| `huge` | 一个 600 MiB 的日志，超出可编辑大小上限的部分只读。 |
| `bin4g` | 一个稀疏的 4 GiB 二进制文件，以十六进制分页显示，每 256 MiB 处及末尾有标记记录。 |
| `git` | 处于仓库中的 `sample.rs`，带有新增、修改和删除的行。 |
| `gitmd` | 处于仓库中的 `notes.md`，带有修改的散文和表格行、删除的列表项以及新增的任务。 |
| `editorconfig` | 受 `.editorconfig` 约束要求两空格缩进的文件。 |
| `readonly` | 没有写权限的文件。 |

大型生成的 fixture 缓存在系统临时目录中。fixture 的创建或复制错误会使命令失败。打开结果反映在 `state.file_blocks[]` 中：`path`、`host`、`kind`、`mode`、`preview` 和 `load`。`load` 取值为 `opening`、进度 `{done,total}`、`ready` 或 `failed`。

## 视图、位置和搜索

| 命令 | 作用 |
| --- | --- |
| `file mode rendered\|source\|hex\|image\|model\|text` | 更改文件的显示模式。 |
| `file goto <line>[:<col>]` | 移动到从 1 开始的文本位置；列默认为 1。 |
| `file offset <byte>` | 将十六进制视图移动到十进制或 `0x` 十六进制字节偏移处。 |
| `file select <a> <b> [<a> <b> …]` | 按十进制字节偏移设置文本选区；最后一对是主选区。端点相等即为光标。 |
| `file zoom fit\|100\|actual\|<pct>[%] [<x> <y>]` | 设置图片缩放，可选地锚定在视口某一点。 |
| `file find "<query>" [regex] [case]` | 在文本或十六进制视图中打开搜索。 |
| `file peek <line>:<col>` | 像强制点击那样，查看 1 基文本位置处的链接或路径。 |

`select` 要求至少一对完整的偏移，并将偏移钳制到文本长度内。`offset` 需要十六进制视图；`select` 和文本搜索需要代码视图；`zoom` 需要图片视图。不支持的视图会使这些命令失败。数值缩放百分比必须为正；若提供了锚点坐标，则两个坐标都必须提供。搜索默认为字面、不区分大小写的匹配。`regex` 和 `case` 可以以任意顺序出现；十六进制搜索使用 `case` 但忽略 `regex`。请用 `file wait` 等待十六进制搜索计数完成。

如果该位置没有链接或路径，或无可查看内容，`peek` 会失败。它会实时等待被查看文本加载并高亮。本组其他命令安定 350 毫秒。

状态报告 `mode`、文本的 `caret` 和 `selections`、图片的 `zoom`，以及十六进制的 `hex.selection`、`hex.matches`、`hex.counted` 和 `hex.current`。文件块状态中没有对应 peek 或文本搜索查询的字段。

## 保存与磁盘变更

| 命令 | 作用 |
| --- | --- |
| `file save` | 请求保存目标块。 |
| `file disk "<text>"` | 覆盖磁盘上的目标文件，允许其监视器重新加载它或显示冲突。 |
| `file delete-on-disk` | 删除磁盘上的目标文件。 |
| `file autosave off\|focus\|<ms>` | 禁用自动保存、在焦点变化时保存，或以毫秒设置其延迟。 |

`save` 安定 350 毫秒，不一定等到保存完成；当结果重要时，请在其后跟 `file wait saved`。`disk` 和 `delete-on-disk` 在文件系统错误时失败，并等待 1.5 秒的实时时间让监视器处理。这是固定延迟，而不是确认重新加载或冲突已到达的检查。自动保存更改的是已保存的文件偏好，而不仅是目标块，且不要求有打开的文件块。

通过 `state.file_blocks[].dirty` 和 `bar` 查看未保存的变更以及冲突、文件被删除或其他提示。这些行中没有自动保存设置的字段。

## 菜单与 git 变更

| 命令 | 作用 |
| --- | --- |
| `file menu more` | 打开文件块的更多菜单。 |
| `file choose <action>` | 不先打开菜单而直接执行一个文件菜单动作。 |
| `file change <n> hover\|toggle\|revert\|stage` | 显示某个 git 变更的悬停控件，将其旧行内联切换显示，将其作为一次可撤销的编辑还原，或暂存它。 |

动作名称有 `compare`、`keep-mine`、`use-disk`、`recreate`、`close`、`discard`、`reveal`、`open-outside`、`retry`、`save-as`、`view-hex`、`view-text`、`save`、`revert`、`wrap`、`copy-path`、`copy-relative-path`、`create-folders` 和 `copy-markdown`。也接受以下参数形式：

| 命令 | 作用 |
| --- | --- |
| `file choose mode:rendered\|mode:source\|mode:hex\|mode:image\|mode:model\|mode:text` | 选择一个显示模式。 |
| `file choose eol:lf\|eol:crlf\|eol:cr` | 转换文档的行结束符。 |
| `file choose reopen:<encoding>` | 使用某个编码标签重新打开。 |

编码标签有 `utf-8`、`utf-16le`、`utf-16be`、`windows-1252`、`iso-8859-1`、`iso-8859-15`、`macintosh`、`windows-1250`、`windows-1251`、`koi8-r`、`windows-1253`、`windows-1254`、`windows-1255`、`windows-1256`、`shift_jis`、`euc-jp`、`euc-kr`、`gbk`、`gb18030` 和 `big5`。

菜单动作取决于文件的状态和视图。未知的动作名称会使脚本失败，并列出有效的名称。没有文件视图时 `menu more` 会失败。某个动作请求的原生对话框或外部应用取决于平台；`file` 命令族本身没有仅桌面或仅无头的限制。

git 变更索引从 0 开始。变更操作需要代码视图和有效的变更索引；当变更无法暂存时，暂存也会失败。还原和暂存会等待加载、高亮和当前 git 变更；hover 和 toggle 安定 350 毫秒。状态会暴露最终的 `dirty`、`bar` 和 `mode`，但不暴露菜单可见性、换行设置或 git hunk 细节。

## 等待

| 命令 | 作用 |
| --- | --- |
| `file wait` | 等待当前标签页的每个文件块完成加载、高亮、十六进制搜索计数并更新 git 变更。 |
| `file wait loaded` | 等待当前标签页的每个文件块加载完成或失败，然后运行一帧，而不等待高亮。 |
| `file wait saved` | 等待直到没有保存正在进行且没有待处理的自动保存延迟。 |

当前标签页没有文件块时，`wait` 和 `wait loaded` 失败。`wait saved` 不需要文件块。这些等待使用实时时间和脚本的 20 秒超时；`wait` 和 `wait saved` 还会安定 350 毫秒。加载失败也算作完成，因此请检查 `state.file_blocks[].load`，而不是把等待完成当作文件已正确加载的证明。`wait loaded` 之后的截图仍可能等待视口内的高亮。

## 示例

编辑一个 scratch 副本并捕捉外部写入冲突，如文件冲突场景所示：

```text
ready
file scratch sample.rs split
file select 0 0
type "// mine\n"
file disk "// theirs\n"
shot file-conflict
```

捕捉一次正则搜索，如文件代码查找场景所示：

```text
ready
file open sample.rs split
file find "Task::\\w+" regex
shot file-code-find
```

## 另见

- [脚本](/notes/tern/scripts/)：运行命令、时序和 fixture 根目录。
- [文件面板](/notes/tern/scripts/files/)：在打开文件之前浏览目录。
- [Git 块](/notes/tern/scripts/git/)：处理仓库变更。
- [Harness 命令](/notes/tern/scripts/harness/)：输入、按键、对话框和截图。
- [调试](/notes/tern/guides/debugging/)：从脚本驱动一个窗口。
