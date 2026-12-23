---
title: "屏幕块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/screen"
published: true
---

`screen` 打开主机显示器的视图，并驱动其显示器选择、尺寸模式与主机输入。可以用它截取屏幕共享的布局，或演练远程输入，而不必在工具栏中寻找控件。

## 打开与显示模式

| 命令 | 作用 |
| --- | --- |
| `screen open` | 在聚焦面板旁边打开一个屏幕块并聚焦它；没有打开的标签页时，它会创建自己的标签页。 |
| `screen display <id>\|main` | 共享指定的显示器，或主机的主显示器。 |
| `screen fit` | 让显示器适配进块内，只缩小、绝不放大。 |
| `screen actual` | 每个设备像素显示一个显示像素（100%），围绕显示器中部平移。 |
| `screen zoom fit\|in\|out` | 适配显示器，或放大/缩小一档（档位从 25% 到 800%；超出适配再缩小则回到适配）。 |
| `screen zoom <percent>` | 缩放到某个百分比（100 即实际大小），范围 25 到 800。 |
| `screen pan <x> <y>` | 将缩放后的显示器以某个显示器点（显示像素）为中心，并保持显示器尽可能覆盖块。 |
| `screen full on\|off` | 让块铺满整个窗口（真实窗口还会进入全屏），或将其放回。 |
| `screen grab on\|off` | 抓取块的指针，或放开它。抓取需要一条控制已开启的实时共享连接。 |
| `screen quality auto\|lossless\|high\|balanced\|low` | 向主机请求一个画质预设。 |
| `screen quality custom <codec> <jpeg> <kbps>` | 请求 `lossless` 或 `jpeg` 瓦片、一个 JPEG 质量（1–100）以及以 kbit/s 为单位的码率上限（0 表示不限）。 |
| `screen control on\|off` | 启用主机输入，或将块设为只读。 |

新块共享当前主机的主显示器，采用适配模式、控制开启，画质为该主机屏幕块上次选择的画质（没有记录则为 `auto`）。除 `open` 之外的每条命令都要求有聚焦的屏幕块；否则以 `no screen block has focus` 失败。显示器 ID 来自 `tern ctl state` → `screen_blocks[].displays`。`main` 选择默认显示器，而不是字面上的显示器 ID。显示器选择和模式在查看同一块的窗口之间共享。

`open` 等待第一帧已显示满 250 毫秒真实时间，或等待共享失败，然后等待 300 毫秒应用时间再稳定。`display`、`fit`、`actual`、`zoom` 和 `quality` 按下文的输入等待规则等待主机的下一帧。`control`、`pan`、`full` 和 `grab` 只等待 300 毫秒应用时间；它们不等待帧或权限批准。适配、实际大小与画质在查看同一块的窗口之间共享；其他缩放、平移、全屏与抓取则是每个窗口自己的。

在 `screen_blocks` 中，`chosen` 记录请求的显示器（`main` 为 `null`）；`display` 与 `display_name` 描述实际显示器。`actual` 与 `control` 记录所选模式。`zoom` 是 `"fit"` 或缩放值（每显示像素的设备像素数），`center` 是缩放视图居中的显示器点（`null` 为中部），`full` 表示块是否覆盖窗口，`grab` 是被抓取指针在显示器上的位置（未抓取时为 `null`）。`quality` 是按保存方式记录的块画质（`{"preset": "auto"}`，或自定义的 `codec`、`jpeg` 与 `bitrate`），`asked` 是最后一次向主机请求的内容（`codec`、`jpeg`、`kbps`），`codecs` 是主机能发送的编解码器（主机运行的 Tern 过旧时不接受画质变更，此时为空）。`frame` 与 `fit` 报告帧与适配尺寸，`frames` 统计已显示的帧数。

## 主机输入与等待

| 命令 | 作用 |
| --- | --- |
| `screen click <x> <y>` | 在显示器自身像素的浮点坐标处发送一次主键点击。 |
| `screen key <name>` | 按下并释放一个受支持的按键，不带修饰键。 |
| `screen type ["<text>"]` | 以输入法提交的方式发送文本；省略文本则发送空字符串。 |
| `screen wait` | 等待主机绘制出最后发送的输入。 |

按键名为小写的 `a`–`z`、`0`–`9`、`enter`、`escape`、`backspace`、`tab`、`space`、`left`、`right`、`up` 和 `down`。其他名称无法解析；`screen key` 没有修饰键组合。坐标是显示像素，不是窗口坐标，且在 Fit 模式下含义不变。`type` 把其余所有单词都当作文本；包含空格的文本要加引号。其余命令消费各自必需的实参并忽略多余单词。缺失的显示器 ID、无效的 control 取值，以及非数字或缺失的点击坐标都会解析失败。

`click`、`key` 和 `type` 需要一条控制已开启的实时共享连接；否则以 `the screen block isn't sharing with control` 失败。这些命令与 `wait` 会等到最后一笔输入之后到达了一帧，并且 250 毫秒真实时间内没有新帧显示。若主机什么都不画，它们在两秒真实时间后结束。共享失败同样会结束等待。没有输入待定时，`wait` 使用首帧规则。每次帧等待之后是 300 毫秒应用时间的稳定；harness 的 20 秒超时仍然适用。等待完成并不证明捕获或输入成功了：请检查 `screen_blocks[].failure` 与 `input_refused`。`connected` 报告是否存在实时连接，`cursor` 报告主机是否提供了光标形状。

## 无头运行与主机权限

无头运行使用合成的测试图样，而不是捕获或驱动真实桌面。它包含编辑器、滚动区和照片窗口，并为截图标注输入。要在无头运行之外使用它，请在屏幕主机的环境中设置 `STENCIL_SCREEN_SOURCE=synthetic`。对本地守护进程而言，这必须是守护进程启动时所处的环境，而不只是一个已连接窗口的环境。

真实的屏幕托管支持 macOS、Windows 和 Linux；iOS 与 web 查看者可以查看远程主机的屏幕，但不能托管自己的。macOS 要求守护进程的应用具有屏幕录制权限（用于捕获）和辅助功能权限（用于输入）。在 Wayland 上，要在主机的显示器上批准屏幕共享与远程控制。支持记住该选择的门户会返回一个恢复令牌，供以后的会话使用。若权限过期或被撤销，主机端必须再次有人批准共享。X11 不询问任何权限。Windows 无法向完整性更高的窗口（例如提权运行的程序）注入输入。捕获失败出现在 `failure` 中；即使控制已启用，输入被拒也会出现在 `input_refused` 中。

这遵循 screen-input golden：点击合成编辑器，在共享画布中键入，并在捕获前发送一次文本提交。

```text
ready
screen open
screen click 300 200
click .sc-canvas
type hello
screen type "!"
screen wait
shot screen-input
```

## 另请参阅

- [脚本](/notes/tern/scripts/)：语法、运行脚本与时序。
- [远程主机](/notes/tern/scripts/remote/)：连接到屏幕被共享的主机。
- [Harness 命令](/notes/tern/scripts/harness/)：窗口输入与截图。
- [控制命令](/notes/tern/scripts/control/)：检查 `state`。
- [调试](/notes/tern/guides/debugging/)：驱动正在运行的窗口。
