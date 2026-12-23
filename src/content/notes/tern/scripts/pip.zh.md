---
title: "画中画"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/pip"
published: true
---

`pip` 命令会在活动标签页中创建并排布浮在所属块之上的卡片。可以用它来捕获浏览器卡片、聚焦与展开视图、层叠的卡片组，或者一次拖放的落点，而无需依赖指针坐标。

## 创建与放置卡片

| 命令 | 作用 |
| --- | --- |
| `pip float [<corner>]` | 将聚焦的分屏块浮起，覆盖在占据其空间的那块之上。 |
| `pip new [<corner>] ["<address>"]` | 在聚焦块上方创建一个浏览器卡片。省略地址会打开空白浏览器。 |
| `pip corner [#<n>] <corner>` | 将卡片移到其所属块的另一个角落。 |

角落为 `tl`、`tr`、`bl` 和 `br`。`float` 默认使用距块原中心最近的所属块角落；`new` 默认为右下角。浏览器地址可以是 URL，也可以是 `example.com` 这样的裸主机名；可选角落之后的全部单词构成地址。

如果聚焦的块无法浮起，`float` 会失败：它需要另一个可担任所属块的块。创建浏览器卡片需要一个可浮于其上的块。

带 `[#<n>]` 的命令按卡片在活动标签页列表中的一基位置选择：`#1` 是最老的。在脚本中要给它加引号（`"#1"`），以免被当作注释。不给编号时，命令选择聚焦的卡片，否则选择最近抬起的卡片。`#0` 不可读；超出最后一张卡片的编号会以 `no picture in picture to act on` 失败。裸数字不是卡片选择器。

`tern ctl state` 在 `pips` 中列出活动标签页的卡片：`id`、`owner`、`corner`、`slot` 和 `rect` 描述它们的摆放。

## 聚焦、尺寸与停靠

| 命令 | 作用 |
| --- | --- |
| `pip focus [#<n>]` | 聚焦一张卡片，将其放大并压平以便交互。 |
| `pip expand` | 在聚焦卡片的正常聚焦尺寸与充满其边框之间切换。 |
| `pip resize [#<n>] <w> <h>` | 根据卡片当前模式设置其速览尺寸或聚焦尺寸。 |
| `pip dock [left\|right\|up\|down]` | 将聚焦的卡片送回所属块旁边的一个分屏；若没有卡片聚焦，先选中默认卡片。 |

尺寸为非负整数 CSS 像素；显示出的卡片受限于其边框。速览尺寸与聚焦尺寸分开存储。除非有卡片聚焦，`expand` 不做任何事。不给方向时，`dock` 在可用时恢复原来的分屏位置，否则使用卡片角落朝向的那一侧。
停靠会把卡片从 `pips` 中移除。

状态字段 `mode`、`size`、`focus_size`、`rect` 和 `stage_frame` 描述尺寸与呈现。`mode` 为 `glance`、`focus`、`expanded` 或 `hidden`。

## 移动与释放

| 命令 | 作用 |
| --- | --- |
| `pip fling [#<n>] <vx> <vy>` | 将卡片从静止抬起，并以给定速度释放。 |
| `pip drag [#<n>] <dx> <dy> [steps <k>]` | 按偏移移动一张已抬起的卡片，并保持被持住的状态。 |
| `pip release [<vx> <vy>]` | 释放被持住的卡片；若未同时给出两个速度分量，则使用拖动采样的速度。 |

偏移为整数 CSS 像素，速度为每秒整数 CSS 像素。x 正方向朝右；y 正方向朝下。拖动默认 8 步；步数为正整数。使用 `pip release 0 0` 可以让卡片不带动量落地。落地可能改变角落、把卡片重新绑定到别的所属块、将其停靠，或把它收到屏幕边缘。

若选中的卡片未显示，`drag` 和 `fling` 会失败。除非有拖动在进行，`release` 会以 `no picture in picture is held` 失败。落地会更新 `pips.owner`、`corner`、`stashed` 和 `flying`；`pip_commits` 统计已提交的落地手势。`pips` 中没有持有拖动的字段。

## 收纳、卡片组与检查

| 命令 | 作用 |
| --- | --- |
| `pip stash [#<n>] left\|right` | 将卡片贴着指定边缘藏起，留一个标签页供取回。 |
| `pip unstash [#<n>]` | 将已收纳的卡片取回。 |
| `pip stash-all` | 在活动标签页中切换所有卡片的收纳与可见状态。 |
| `pip fan [#<n>]` | 扇形展开所选卡片的角落卡片组，并让指针逻辑上停在它上面。 |
| `pip see [#<n>]` | 让速览卡片半透明且可点击穿透，就像在它上面按住 Option 键一样。 |
| `pip menu [#<n>]` | 在卡片顶边附近打开它的上下文菜单。 |

`see` 只对速览卡片生效。指针移开或松开 Option 键会清除透视效果。`stash-all` 不需要先选中卡片。其余命令在没有可选中卡片时失败。

状态字段 `stashed`、`tab`、`crowded`、`deck`、`slot` 和 `rect` 暴露收纳的标签页与卡片组布局。布局完成时 `deck` 为 `whole`、`peek<n>` 或 `hidden`。透视和打开的菜单没有专门的 `pips` 字段；请检查渲染树，或使用控制端点的 `menus` 命令。

## 时序与解析

这些命令在无头场景和受控窗口中都可使用；没有一个被限制为只能无头运行。它们会等待 650 毫秒的动画时间才稳定下来，`drag` 例外——它只等 50 毫秒并让卡片保持被持住状态。它们不等待浏览器页面加载，也没有单独的实时超时。当截图需要特定的页面标题或 URL 时，请使用 `webview` 报告。

一行必须精确匹配上述形式之一：缺少或多出一个词，或某个实参不可读（角落、边、方向、卡片编号，或超出带符号 32 位整数范围的数字），都会产生一个指出这些形式或该实参的错误。`new` 之后第一个不是角落的词属于地址的一部分。

## 示例

聚焦并展开一个浏览器卡片，如 `pip-focus` 场景：

```text
ready
run "git log --oneline -30 --color=always"
split right
run "ls -G"
pip new br "example.com"
webview ".tn-pane.pip .kit-web-page" title "Example Domain"
focus left
wait 500
pip focus
wait 700
shot pip-focus
pip expand
wait 700
shot pip-expanded
```

把卡片拖到另一个面板上方以重新绑定它，如 `pip-rebind`：

```text
ready
run "ls -G"
split right
run "git log --oneline -12 --color=always"
split down
focus left
pip new br "example.com"
focus left
pip drag 640 -380 steps 12
wait 60
pip release 0 0
wait 700
shot pip-rebind
```

## 另请参阅

- [浏览器块](/notes/tern/scripts/browser/)：导航并检查浏览器卡片。
- [终端与面板](/notes/tern/scripts/terminal/)：分屏与聚焦所属面板。
- [Harness 命令](/notes/tern/scripts/harness/)：浏览器报告与动画截图。
- [控制命令](/notes/tern/scripts/control/)：检查状态与菜单。
- [调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)：驱动正在运行的窗口。
