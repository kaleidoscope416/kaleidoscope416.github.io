---
title: "画布块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/canvas"
published: true
---

`canvas` 命令用于打开画布块并在上面绘制：墨迹、形状、箭头和文本，可用任何画布组合键。
可以用它们搭建一个画布用于截图，或检查编辑是否到达画布的主机及其其他块。

## 打开与等待

| 命令 | 作用 |
| --- | --- |
| `canvas new` | 在焦点块旁、当前主机上打开一个新的空画布。 |
| `canvas second` | 在焦点块的画布上再打开一个块，放在它旁边。 |
| `canvas wait` | 等待直到每个画布块都显示其画布，并且主机接受了每一次编辑。 |

`new` 和 `second` 会等待新块的画布打开（或失败），然后稳定 350 ms；`wait` 等待主机
的确认，超时为脚本的 20 秒上限。

## 绘制

| 命令 | 作用 |
| --- | --- |
| `canvas tool <name>` | 选择工具：`select`、`hand`、`draw`、`highlight`、`eraser`、`arrow`、`line`、`rect`、`ellipse`、`diamond`、`triangle`、`hexagon`、`parallelogram`、`star`、`cylinder`、`pill`、`bracket`、`brace`、`polygon`、`curve` 或 `text`。 |
| `canvas draw <x,y> <x,y> …` | 在第一个点按下，用当前工具拖过其余各点。 |
| `canvas rect <x> <y> <w> <h>` | 画一个矩形（矩形工具，然后一次拖动）。 |
| `canvas text <x> <y> "<text>"` | 用文本工具点击并键入文本。 |
| `canvas key <chord>` | 按其 id 运行一个画布组合键（`undo`、`group`、`copy`、`zoom_to_fit`；参见 [`canvas.*`](/notes/tern/reference/actions/#canvas-blocks-canvas)），或按下画布自己接收的一个键：`escape`、`delete`、`enter`、`space`、`tab`、`left`、`right`、`up`、`down`。 |
| `canvas select-all` | 选中所有形状。 |
| `canvas look clean\|mono\|sketch` | 设置画布的外观风格。 |

坐标是画布视图像素，从其左上角算起；起初画布以 100% 显示其原点，因此它们同时也是
页面单位。拖动以最多 6 px 的步长移动，每 8 ms 采样一次，且从不静止，因此墨迹不会
被吸附成形状。这些命令作用于获得焦点的画布块并稳定 350 ms；没有画布块获得焦点时
会失败。

## 状态

`tern ctl state` 在 `canvas_blocks[]` 中报告每个块：`id`、`canvas`（`canvas:<id>`）、
`phase`（`loading`、`ready` 或 `failed`，附 `error`）、`synced`（主机接受了每一次
编辑）、`focused`、`saved_camera`，以及编辑器的 `tool`、`toolLocked`、`selection`、
`focus`、`camera`、`shapes`、`canUndo`、`canRedo`、`editing`、`look` 和 `paper`。
