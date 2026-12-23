---
title: "看板块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/board"
published: true
---

`board` 命令用于打开 Markdown 任务看板，并操作其中的卡片、泳道、内联编辑器和菜单。
可以用它们演练看板工作流、截取看板或列表视图，并检查看板在文件被修改后如何重新加载。

## 打开与重新加载

| 命令 | 作用 |
| --- | --- |
| `board fixture <name>` | 将一个看板 fixture 复制到全新的临时项目中，并在焦点窗格旁打开它。 |
| `board new` | 打开一个没有任务文件的全新临时项目。 |
| `board open <path>` | 在焦点窗格旁打开一个任务文件。 |
| `board write "<markdown>"` | 替换焦点看板的磁盘文件，然后等待看板重新加载该内容。 |
| `board wait` | 等待直到焦点看板已读取其文件。 |

Fixture 来自 `app/tern/goldens/fixtures/board/<name>.md`。每个 fixture 都会复制到以该
fixture 命名的临时项目中的 `TODO.md`；再次打开会重置这份副本。`board new` 同样会重置
它的临时项目。新项目以 Todo、Doing 和 Done 三个泳道开始；提交第一张卡片后会创建
`TODO.md`。新打开的看板使用看板视图并显示已完成卡片。

打开、`write` 和 `wait` 会等待真正的文件操作，超时为脚本的 20 秒上限，随后稳定
350 ms。`wait` 检查的是初始读取已经完成，而不是稍后的外部修改已经到达。`write` 检查
显示的磁盘内容与当前文件一致，或者看板在内联编辑或拖动期间注意到了这一变化（结束时
它会连同该编辑一起显示一次）。在其 Markdown 参数中用 `\n` 表示换行。fixture 复制和
文件写入出错会使命令失败；读取若始终达不到所需状态则超时。

`tern ctl state` 在 `board_blocks[]` 中报告每个看板：`path`、`phase`（`loading`、
`ready` 或 `failed`）、`exists`、`open` 和 `done`，以及它的泳道和卡片。新建未保存的
看板 `exists: false`。

## 视图、选中与菜单

| 命令 | 作用 |
| --- | --- |
| `board view board\|list` | 设置卡片列视图或分区列表视图。 |
| `board hide-done on\|off` | 隐藏或显示已完成的卡片。 |
| `board select "<text>"` | 选中标题包含该文本的第一张卡片。 |
| `board lane <n>` | 选中一个泳道并清除选中的卡片。 |
| `board filter ["<text>"]` | 设置过滤器；不带文本则清除。 |
| `board fold <n>` | 在列表视图中切换某个泳道的折叠分区。 |
| `board menu` | 打开选中卡片的菜单。 |
| `board menu lane` | 打开当前泳道的菜单。 |

泳道编号从零开始。选中使用区分大小写的子串匹配，按文件顺序搜索泳道和卡片，而不只是
当前显示的卡片。没有匹配、泳道不存在、或在未选中卡片时打开卡片菜单都会失败。
`fold` 即使在看板视图激活时也会保存折叠状态。

这些命令针对获得焦点的看板，并稳定 350 ms。除打开命令外，其余命令在没有看板获得
焦点时失败；缺少看板视图也会失败。这一命令族没有仅限桌面或仅限无头模式的限制。

状态字段有 `view`、`hide_done`、`cursor`（选中的标题）、`lane`、`filter` 和
`lanes[].folded`。每个泳道还会报告 `title`、`complete`、`shown` 和 `cards`（每张
卡片的 `text` 和 `done`）。菜单内容可以通过 control 命令 `menus` 检查。

## 内联编辑与拖动

| 命令 | 作用 |
| --- | --- |
| `board type ["<text>"]` | 替换当前内联编辑器的文本；不带文本则清空它。 |
| `board commit` | 提交当前的内联编辑，如同按下 Enter。 |
| `board drag <lane> <slot> [hold] "<card>"` | 将标题包含该文本的第一张卡片拖到目标泳道的目标槽位。 |

用下文的看板动作启动内联编辑。当没有内联编辑进行时，`type` 和 `commit` 会失败；
它们稳定 350 ms，而不是等待单独的磁盘读取条件。

拖动的泳道和槽位编号从零开始。槽位统计目标泳道当前显示的卡片数，不包括被拖动的
卡片。超出最后一张卡片的槽位会追加到末尾。不带 `hold` 时，拖动会放下卡片；带
`hold` 时，卡片保持抬起状态以便截图。找不到卡片、找不到已渲染的卡片或泳道不存在
都会失败。拖动稳定 350 ms。移入或移出 done 泳道会更新卡片的完成状态。

状态暴露 `editing`、`dragging`、由此产生的 `lanes[].cards`，以及 `can_undo` /
`can_redo`。

## 看板动作

`board key <id>` 直接调用一个动作：使用下文的标识符，而不是物理按键名，也不要加
`board.` 前缀。未知标识符会失败。动作稳定 350 ms。需要选中卡片的动作在无选中时
通常不做任何事；不可用的撤销/重做或处于边缘的移动同样不做任何事。

| 命令 | 作用 |
| --- | --- |
| `board key up\|down` | 选中上方或下方的卡片。 |
| `board key left\|right` | 选中上一个或下一个泳道中的卡片。 |
| `board key first\|last` | 选中第一张或最后一张卡片。 |
| `board key move_up\|move_down` | 在其泳道内移动选中的卡片。 |
| `board key move_left\|move_right` | 将选中的卡片移到上一个或下一个泳道。 |
| `board key toggle` | 将选中的卡片标记为完成或重新打开。 |
| `board key edit` | 开始编辑选中卡片的标题。 |
| `board key new_below\|new_above` | 在选中项下方或上方开始一张新卡片，或在其当前泳道中开始。 |
| `board key delete` | 删除选中的卡片。 |
| `board key undo\|redo` | 撤销或重做一次看板修改。 |
| `board key details` | 切换选中卡片的备注与子任务面板。 |
| `board key filter` | 聚焦过滤输入框。 |
| `board key switch_view` | 切换看板视图和列表视图。 |
| `board key hide_done` | 切换隐藏已完成卡片。 |
| `board key clear` | 清除详情、过滤器或选中。 |
| `board key new_lane` | 在当前泳道之后开始一个新泳道。 |
| `board key rename_lane` | 开始编辑当前泳道的标题。 |
| `board key move_lane_left\|move_lane_right` | 将当前泳道左移或右移。 |
| `board key delete_lane` | 删除当前泳道。 |
| `board key done_lane` | 切换当前泳道是否为 done 泳道。 |
| `board key open_markdown` | 在旁边的文件块中打开看板的文件。 |

在创建卡片或泳道以及重命名动作之后，使用 `board type` 和 `board commit`。动作结果
出现在 `board_blocks[]` 的 `cursor`、`lane`、`editing`、`details`、`view`、
`hide_done`、`filter`、`done_lane`、`lanes`、`can_undo` 和 `can_redo` 中。
`open_markdown` 会聚焦一个文件块；发送更多看板命令之前先重新聚焦看板。

## 示例

在全新项目中创建第一个任务：

```text
ready
board new
zoom
shot board-new
board key new_below
board type "Sketch the onboarding flow"
board commit
shot board-new-created
```

以列表形式显示一个 fixture，折叠 Backlog，然后隐藏已完成的任务：

```text
ready
board fixture launch
zoom
board view list
board fold 0
board select "Notarize"
shot board-list
board hide-done on
shot board-list-hide
```

## 另请参阅

- [Scripts](/notes/tern/scripts/)：运行脚本、时序和 fixture 设置。
- [File Blocks](/notes/tern/scripts/file/)：操作从看板打开的 Markdown 文件。
- [Control Commands](/notes/tern/scripts/control/)：检查状态和菜单。
- [Harness Commands](/notes/tern/scripts/harness/)：指针输入与截图。
- [Debugging](/notes/tern/guides/debugging/)：从脚本驱动窗口。
