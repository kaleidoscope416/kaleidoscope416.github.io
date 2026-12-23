---
title: "工作平面（Workplane）"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/workplane"
published: true
---

工作平面是独占一个标签页的 agent 平面：每个 agent 以一张薄片的形态铺在平面上，在其他地方会浮在块之上的东西（画中画）会作为一块瓦片挂在薄片上，由一根线与它相连。agent 的子 agent 在其薄片周围的圆环上转动；当用户进入薄片、瓦片或子 agent 时，它会在平面上方展开。`workplane` 命令可以打开一个工作平面、向平面派发 agent、移动其相机，并在不依赖指针坐标的情况下进入平面上的东西。

除 `workplane new` 之外的每条命令都作用于窗口当前显示的工作平面，否则以 `the window shows no Workplane` 失败。

只有开发构建提供 New Workplane（Tern 的 `workplane` 特性，默认开启，且不会随 CI 发行的构建带走）；`workplane` 命令本身在任何构建中都能用。

## 打开与派发

| 命令 | 作用 |
| --- | --- |
| `workplane new` | 在独占的标签页中打开一个工作平面并显示它。 |
| `workplane bar` | 在平面表面中央打开派发器（提示条），就像 `N` 那样。 |
| `workplane bar <x> <y>` | 在表面的某个点（距其左上角的像素数）打开派发器，就像在那里双击一样。 |
| `workplane run <prompt>` | 从表面中央按提示词派发一个 agent：一张新的薄片，获得聚焦，相机会飞向它。`run` 之后的全部单词构成提示词。 |

派发器从 `type` 取文本，在 `key Enter` 时启动 agent；`key Escape` 关闭它。agent 在工作平面的目录中运行 agent 命令（用 `agent-command` 固定它以获得可重复的截图），并在就绪后收到提示词。在被另一个薄片占据的地方请求薄片时，它会落在最近的空位：先在它右侧，然后左侧，然后下方。

薄片算作在视块内：等待每个块提示符的命令（`ready`，以及大多数命令在执行之后）也会等待它们的提示符，因此被固定的 agent 命令应在读到一条提示之后再次打印提示。

块命令同样适用于平面：聚焦工作平面或其某张薄片时，`block agent` 在聚焦薄片旁边添加一张薄片；聚焦薄片时，`pip new` 会从它挂下一块浏览器瓦片；其他任何新块都打开自己的标签页。`move-pane tab <n>` 移到工作平面的标签页时，会把聚焦的终端块铺到它的平面上，放在下一个空位。在薄片或瓦片一侧打开的块（拖放的文件、插件的分屏）会挂在那张薄片之下：卡片没有可以分屏的侧边。

## 相机与薄片

| 命令 | 作用 |
| --- | --- |
| `workplane fit` | 取景平面上的所有东西，就像 `0` 那样。 |
| `workplane zoom <percent>` | 围绕表面中心立即设置缩放。缩放保持在 18 到 160 之间。 |
| `workplane pan <dx> <dy>` | 按舞台像素的偏移立即平移。 |
| `workplane move <n> <dx> <dy>` | 按平面像素的偏移移动薄片 `n`（一基，按到来的顺序），就像拖动它的头部一样。超过最后一张时以 `the plane has no sheet <n>` 失败。 |
| `workplane size <n> <w> <h>` | 把薄片 `n` 的尺寸设为平面像素的宽与高，就像拖动它的角一样：其左上角保持不动。薄片保持在 360×240 到 1600×1200 之间。 |

`fit` 与一次派发会让相机飞行；这些命令会等待飞行动画结束后才执行下一行。

薄片戴着自己的头与脚，而不是其块的头部：显示它的 agent 被要求了什么（omp 的首个提示词）、它的回合运行了多久、它现在在做什么，以及它跑了多少个工具。在平面上它只显示自己的会话记录：omp 的欢迎和它的停靠栏，连同写作栏一起，等用户进入它时才会显示。

## 进入与圆环

| 命令 | 作用 |
| --- | --- |
| `workplane enter <n>` | 进入薄片 `n`，就像点击它一样：一块玻璃表面从它那里在平面上方展开，平面变暗并后退，它的块显示在其中，写作栏也回来了。 |
| `workplane enter <n> tile <t>` | 进入薄片 `n` 的瓦片 `t`（一基，按到来的顺序），就像点击它一样。 |
| `workplane enter <n> agent <name>` | 进入薄片 `n` 的 agent 的子 agent `name`，就像点击圆环前方的它的卡片一样。 |
| `workplane leave` | 离开表面，就像 Escape 那样：块重新躺回平面上。 |
| `workplane turn <n> <name>` | 把薄片 `n` 的圆环转向子 agent `name`，就像点击它的卡片一样。 |
| `workplane turn <n>` | 把薄片 `n` 的圆环转回薄片本身。 |
| `workplane subagents <count>` | （真实时间）等待直到平面上的圆环显示出这么多子 agent 卡片。 |

`enter`、`leave` 和 `turn` 会等待它们的动画结束后才执行下一行。子 agent 来自该薄片的 omp 文档：Task 卡片的每个 `agent` 行，以及 omp 托盘中的每个 agent 卡片，都会占据圆环上的下一个位置，在薄片的上方与下方交替。用 `surface-play` 把一段录制重放进聚焦的薄片，就能得到一个可供拍摄的圆环，就像 Tern 自己的 scenario 用 `goldens/fixtures/workplane/subagents.jsonl` 那样。

## agent 写出的文件

其 agent 报告了本机 omp 会话的薄片，会显示该会话向其 `local://` 空间写出的内容：一旦该目录被读取（发生在薄片首次显示时，以及其 agent 每次绘制之后，真实时间最多每秒两次），每个文件都会作为瓦片挂在薄片上。瓦片以一半大小在薄片旁边显示为预览，朝向薄片，左右交替；平面上新出现的文件会标记为 new，挂着期间被再次写出的文件会标记为 updated，直到用户进入它。溢出文件（`<n>.log`）和点文件不显示，且一张薄片上同时挂的文件不超过六个。除非曾在其中被编辑过，agent 写出的那些文件会随薄片一起关闭；其余瓦片各自获得自己的标签页。

| 命令 | 作用 |
| --- | --- |
| `workplane tiles <n>` | （真实时间）等待直到平面各薄片下挂着 `n` 块瓦片，画中画也包括在内。 |

用一个 omp 替身可以让这一点可重复：它像 omp 一样报告会话文件——把 `omp_session_file` 用户变量（OSC 1337 `SetUserVar`）设为一个绝对的 `.jsonl` 路径——并把内容写入该文件旁边的目录，即 `<session>/local/`。Tern 自己的 scenario 使用脚本 `{fixtures}/../workplane/agent`。

`tern ctl state` 把显示的工作平面暴露在 `workplane` 中：它的 `pane`、`camera`（`x`、`y`、`zoom`）、是否在 `flying`、`dispatcher` 与 `hint` 是否显示，以及 `placed`——每张薄片和瓦片一个条目，含它的 `pane`、它在舞台上的盒子（`x`、`y`、`w`、`h`，在 `zoom` 缩放之前）、它是否为 `tile`，以及它是否 `away`（不在视野内）；`xp`，被进入的表面（`open`、它的 `target`，以及是否已 `settled`）；以及 `rings`，每个 agent 有子 agent 的薄片一个，含它的 `sheet`、`angle`、它正转向的子 agent（`target`）与处于 `front` 的那一个、是否在 `moving`，以及它的 `members`（每个 `agent` 的 id、`name`、`status`、`slot`、是否在 `front`、是否有表面显示着它（`open`）以及它进展到哪一步，`shown`）。窗口没有显示工作平面时它为 `null`。
