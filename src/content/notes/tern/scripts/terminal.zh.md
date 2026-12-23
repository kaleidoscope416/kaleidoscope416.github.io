---
title: "终端与面板"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/terminal"
published: true
---

这些命令驱动 shell、面板分屏、标签页与终端的外观。可以用它们排布窗口、等待输出、演练注意力指示器，或者在不运行产生它的程序的情况下重放一个插件表面。

## Shell 与等待

| 命令 | 作用 |
| --- | --- |
| `ready` | 等待活动标签页中每个可见程序面板到达其 shell 提示符或退出，然后重启聚焦光标的闪烁。带集成的 shell 在其提示符完整且按该面板最新尺寸重新绘制后才算数。 |
| `git-read` | 等待聚焦面板目录的 git 信息被读取，并在一条已完成的命令请求时再次读取。 |
| `link-read` | 等待指针下方路径的存在性检查完成。 |
| `run "<command>" [done]` | 将命令与回车写入聚焦的 shell 并等待它完成。把每个 `{fixtures}` 替换为文件 fixture 目录在会话暂存目录中的副本，路径为 `$HOME/tmp/fixtures/files`（加引号书写）；`{fixtures}/../NAME` 触达被复制到它旁边的 fixture 文件夹 NAME。 |
| `expect "<text>"` | 等待聚焦面板某个可见终端行上出现子串。 |
| `expect-gone "<text>"` | 等待直到聚焦面板中没有可见终端行还包含该子串。 |
| `expect-cursor "<text>"` | 等待直到聚焦面板的光标行（从光标处读起）以该文本开头。 |
| `finished` | 等待直到没有任何标签页中的 shell 在运行命令且每个都显示出提示符，然后重启聚焦光标的闪烁。 |
| `exited` | 等待直到聚焦面板的程序结束。 |
| `completing` | 等待补全弹窗打开。 |

`run` 等待 shell 报告命令完成并画出下一个提示符；在位于本机的可见面板中，还要等到目录的 git 信息再次被读取；然后等待 100 毫秒再稳定。真实时间超过 1.2 秒仍在运行的命令（一直运行的程序、正在被运行中的程序读取的输入、没有集成的 shell）会在 shell 启动它之后被留下继续运行；`done` 则改为等待它完成，无论多久。以结束命令的按键（`key Control+c`）收尾之后，请跟 `finished` 而不是 `wait`；以 `key Enter` 结尾的一行可能尚未开始，因此请用 `run` 键入它。`expect` 不跨行搜索，也不搜索屏外的滚动缓冲。没有运行中的 shell 时 `run` 失败；没有聚焦终端时各种 `expect` 形式失败。空的活动标签页满足 `ready`，没有聚焦面板满足 `git-read`。真实工作等待在 20 秒后失败。

状态：`focused.prompt`、`focused.running`、`focused.last`、`focused.exited` 和 `focused.git` 描述 shell；`term_link` 描述悬停的链接。没有单独的补全或待定等待字段。

## 面板、标签页与菜单

| 命令 | 作用 |
| --- | --- |
| `split right\|down` | 水平或垂直分屏聚焦的面板。 |
| `close` | 关闭聚焦的面板。 |
| `zoom` | 切换聚焦面板的放大。 |
| `equalize` | 均分活动标签页的分屏。 |
| `focus left\|right\|up\|down\|next\|prev` | 聚焦相邻面板，或在面板间循环。 |
| `resize-pane left\|right\|up\|down` | 移动分屏边界以调整聚焦面板的大小。 |
| `tab new\|next\|prev\|close\|<n>` | 创建、循环、关闭或选择一个标签页；`<n>` 是一基的正整数。 |
| `rename "<name>"` | 重命名活动标签页。 |
| `palette [<query>...]` | 打开命令面板，给定其余部分时按其过滤（`palette reload settings`）；`{fixtures}` 会键入布置好的文件 fixture，即 `~/tmp/fixtures/files`。 |
| `find "<query>"` | 在聚焦面板的滚动缓冲中打开搜索。 |
| `context pane\|tab` | 打开聚焦面板的菜单或活动标签页的菜单。 |
| `layout rail\|float\|tiles\|studio` | 切换窗口布局。 |

布局名不区分大小写。面板与标签页操作在可见 shell 提示符就绪后才稳定；因此新打开的 shell 可能延迟下一条命令。这里的 `resize` 调整的是面板，而不是窗口视口：`tern ctl resize W H` 见 [控制命令](/notes/tern/scripts/control/)。

状态：`panes` 给出终端尺寸，`focused.id` 标识焦点，`tabs` 给出标题、面板数、激活、放大与广播标志，`decks` 描述排列。`layout`、`palette`、`palette_scope`、`find` 和 `menu` 反映对应的 UI。

```text
ready
split right
run "git status"
expect "On branch"
focus left
run "ls"
shot split-status
```

## 字体与窗口控件

| 命令 | 作用 |
| --- | --- |
| `font <px>` | 把终端字号设为非负整数，并钳制到受支持范围；跟随它的界面（未设置 `ui-font-size`）也会跟随。 |
| `ui-font-size [<px>]` | 设置界面字号，钳制方式与 `font` 相同；不给实参则让它重新跟随终端字号。 |
| `font-family ["<families>"]` | 设置常规终端字体族；不给实参或空字符串恢复内置字面。 |
| `font-family bold\|italic\|bold-italic "<families>"` | 设置一种带样式的终端字面；空字符串继承常规字体族。 |
| `font-weight <n>` | 设置终端字重，钳制到 100–900。 |
| `adjust-cell-height <px>\|<n>%` | 给终端行高增加整数像素或有限百分比。 |
| `adjust-cell-height ""` | 重置行高调整。 |
| `adjust-cell-width <px>\|<n>%` | 给终端单元格宽度增加整数像素或有限百分比；字形保持其大小。`""` 重置它。 |
| `font-thicken on\|off [<strength>]` | 打开或关闭文字加粗渲染（macOS）；给出时以 0 到 255 的强度打开。 |
| `padding <x> [<y>]` | 设置终端文本与其块边缘之间横向和纵向的留白（整数 px，最多 40）；只给一个值时两者都设置。 |
| `ui-font ["<families>"]` | 设置 UI 字体族；不给实参或空字符串恢复内置字面。 |
| `code-font ["<families>"]` | 设置代码字体族；不给实参或空字符串恢复内置字面。 |
| `program-icon <program> [<icon>]` | 让 Program icons 设置（`program_icons`)为某个程序键或命令名（`codex`、`nvim`）赋予该图标（`provider-openai`）；不给图标则移除该条目。 |
| `decorations system\|lights\|buttons` | 选择系统窗口控件、Tern 红绿灯或标题栏按钮。 |
| `glass <opacity>` | 设置窗口玻璃的不透明度（0–100%），并让无头截图中的页面保持半透明，这样 PNG 就带上桌面会透出的 alpha。 |

字体族列表要作为一个实参加引号，例如 `font-family "A, B"`。带样式的形式要求同时给出样式和字体族字符串。像素调整接受符号（`+3`、`-1`）；百分比也接受小数（`-12.5%`）。得到的行高会被取整并限制在未调整高度的半个到三倍之间。字号与字重取无符号整数。

无头帧在其他情况下是不透明的，背后没有桌面；将 `glass` 截图合成到壁纸上，可以呈现桌面所见的窗口。

状态：`font`、`ui_font`、`font_family`、`face` 和 `faces` 暴露终端与界面的尺寸以及请求的与解析出的字体族。`csd` 表示客户端装饰，但不区分红绿灯与按钮。`opacity` 是玻璃的不透明度。字重、行高调整和 UI/代码字体族设置没有专门的顶级状态字段。

## 主题、滚动与复制

| 命令 | 作用 |
| --- | --- |
| `theme [dark\|light] "<name>"` | 为提供的外观保留具名主题的外观，否则使用该名称为其自身外观命名的样子。 |
| `themes ["<name>"]` | 打开主题选择器，提供了名称时预览该外观（并把选择器切换到其外观）。 |
| `scroll <lines>` | 将聚焦的终端按带符号整数行数向后滚动；负值朝活动端移动。 |
| `copy` | 复制聚焦面板的选区并显示复制反馈。 |

名称可以是主题的 id（`nord`）或标题（`"Tokyo Night"`），也可以是 omp 对其某个外观的命名（`dark-nord`，它命名深色外观）。不给外观时，id 或标题命名该窗口外观对应的外观；若没有，则用主题的另一个外观。`theme` 的单个实参总是名称，即使它是 `dark` 或 `light`。更改一个外观的主题会保留另一个外观的选择。未知主题名会失败。带多个实参的 `themes` 打开选择器但不选中名称；`copy` 忽略实参。

内联表面随终端滚动。对于独立滚动的表面覆盖或覆盖层列表，请用 `move X Y` 加 `wheel DX DY`。没有聚焦面板时 `scroll` 失败；没有终端的面板不会滚动。没有聚焦时 `copy` 不做事。

状态：`theme_dark`、`theme_light` 和 `theme_preview` 按 id 命名主题，`theme` 显示外观。`focused.selection` 暴露选中的终端文本；没有顶级的滚动位置或剪贴板字段。

## 注意力与总览

| 命令 | 作用 |
| --- | --- |
| `alert bell ["<detail>"]` | 在聚焦面板上记录一次响铃；省略或空详情使用其标签。 |
| `alert done <status> "<command>" [<seconds>]` | 记录一条命令的完成，带符号的退出状态与可选的非负整数秒数。 |
| `alert exited <status>` | 以带符号状态记录一次程序退出。 |
| `alert waiting "<message>"` | 记录一次请求关注。 |
| `alert agent-done` | 使用聚焦面板的标签记录一次 agent 完成。 |
| `inbox` | 打开注意力收件箱。 |
| `inbox go` | 前往所选条目的面板。 |
| `inbox clear` | 清空全部条目。 |
| `inbox close` | 关闭收件箱。 |
| `peek [strip\|mission\|close]` | 打开标签页条或 Mission Control，或回到终端。默认为 `strip`。 |
| `park` | 把聚焦面板停入当前会话的驻留面板。 |
| `park hand` | 打开静息的驻留面板，按列发牌，选中第一张牌所在的列（最左侧有牌的列）的第一张。 |
| `park pick <n>` | 选择打开的驻留面板的牌 `n`，从 1 起逐列依次计数。 |
| `park deal` | 把选中的牌收回聚焦面板旁边（驻留面板关闭时为第一张牌）。 |
| `park close` | 关闭静息的驻留面板。 |
| `park at <percent>` | 让牌堆静息时其中心位于底边全程的 `percent` 处（50 为中间），就像滑动到那里一样。 |
| `park size <percent>` | 把牌堆缩放到其自身大小的 `percent`（50 到 200），就像用副按钮上下拖动一张牌那样。 |
| `power-off [<progress>]` | 关闭当前会话并播放其关闭效果至进度 0–1。默认为 1。 |

`alert` 要求有聚焦面板，且不会运行所写的命令或退出其程序。收件箱关闭或没有选中项时 `inbox go` 失败。`peek` 以静息状态打开，没有过渡动画，并等待其总览截图就绪。没有聚焦面板时 `park` 失败，没有驻留内容时 `park hand` 和 `park deal` 失败，`park pick` 超过最后一张牌、`park at` 超过 100、`park size` 超出 50 到 200 都会失败；每条都会等待牌面图片被捕获。`power-off 0` 仍然会关闭会话；实参只控制效果的时间线。进度取整到千分位，减弱动态时用淡出代替关机效果。

当窗口失去焦点（`window-focus off`）时，一条 `alert waiting` 条目还会以 id `pane:<id>` 发布系统通知；当 `agents.notify_turn_finished` 开启（设置 › Agents › 通知）后，`alert finished` 和 `alert failed` 也会如此；`system` 在 `notifications` 下列出它。`notification-click pane:<id>` 会把 Tern 带到前台并聚焦那个面板：`system` 的日志显示 `activate-app`，`focused` 就是该面板。

状态：`inbox` 给出条目与选择，`tabs[].alert` 给出标签页注意力，`peek` 描述总览层级与卡片，`park` 列出驻留的牌及其牌堆与状态、牌堆的位置、它的大小（`size`，以其自身为基准，0.5–2）、它显示多少张牌（`cards`，最多六张）以及因此省略多少张（`more`），还有打开的手牌；`screen_effect` 给出活动效果与进度。`sessions` 反映被关闭的会话。

### 程序状态报告

要演练接收端而不是合成一条 `alert`，可使用带 OSC 7501 输出的 `feed`，或运行一个会发出该输出的程序。Tern 接受[程序状态协议 0.4 修订版](https://www.superlogical.com/rex/docs/build/program-status)：`idle`、`working`、`blocked`、`done` 和 `error`，支持层级 id。它的功能查询（`OSC 7501 ; ? ST`）以 `OSC 7501 ; ? ST` 应答，宣告全部五种状态以及 permission、question 和 auth 种类。

working 与 blocked 百分比出现在面板的进度条和 Last command 小部件中；活动的表面可能改为绘制自己的进度。报告的 `app` 选择其程序图标，并从最近的祖先继承。新的 shell 提示符会丢弃 working 和 blocked 记录，而 done 和 error 记录会保留。

不在视野内时，blocked、done 和 error 报告会进入收件箱，并遵循与其他注意力事件相同的通知设置。任务标题（或没有标题时的子 id）标识其消息。更改消息会刷新已有的收件箱条目，而不多算一次警报或多完成一个回合；在同一状态下选择另一个子项则是新的注意力事件。清除一个 id 会移除其整个子树，并显出剩余记录中最紧迫的下一个。

例如，传给 `feed` 的文件可以包含：

```text
\e]7501;state=working:app=terraform:progress=40\a
\e]7501;state=blocked:id=deploy:kind=permission:title=RGVwbG95:msg=QXBwcm92ZT8=:progress=40\a
```

第二条报告读作 "Deploy: Approve?"，并继承 Terraform 的图标。喂入它之前先用 `window-focus off`，以演练收件箱和系统通知。

## 输出与表面重放

| 命令 | 作用 |
| --- | --- |
| `feed "<path>"` | 把文本 fixture 作为终端输出打印到聚焦面板。 |
| `surface-play "<path>" [from <frame>] [until <frame>] [paced [<times>]]` | 重放 JSON 行表面录制，可选按帧定界或按其录制的节奏播放。 |
| `surface-highlighted` | 捕获面板之前，等待聚焦面板中已挂载 diff 的语法高亮。 |

重放命令直接读取已有路径，否则在 fixture 根目录下解析它。`feed` 读取 UTF-8，把换行符转换为 CR LF，去掉最后一个换行，并把字面 `\e` 和 `\a` 展开为 Escape 和 Bell。必要时，两条命令都会用一个静默的重放程序重启聚焦面板，然后等待它开始监听；没有焦点或文件不可读时它们失败。重放在 WebAssembly 构建上不可用。

帧可以是无符号序号（`3`），也可以是表面 ID 加序号（`chat#3`）。`from` 不含该帧，并要求聚焦面板中已有重放；`until` 包含其帧。选项可以任意顺序出现，重复的选项会替换先前的值。无效的录制 JSON 会失败并给出行号。

不给 `paced` 时，重放一次性灌入全部输出。`paced` 默认 1×；`paced 2` 以两倍速播放。倍数必须是有限正数。节奏化重放启动时不等待它的最后一条消息：用 `wait MS` 推进文档时间。同一面板中前一段节奏化重放还在播放时，第二段会失败；关闭其面板会停止播放。

状态通过 `focused` 和 `panes` 暴露结果面板，但没有录制进度字段。用 `tree` 或 `dump` 检查渲染出的表面。

```text
ready
surface-play "goldens/fixtures/omp-chat.jsonl" until 3
wait 300
shot chat
```

## Fixture 插件

| 命令 | 作用 |
| --- | --- |
| `plugins fixtures` | 加载源码树中的测试插件，并重载其主机与窗口条目，等待它们加载完成。 |
| `plugins run <action>` | 运行一个具名键映射操作，包括插件操作，如 `plugin.hello.ask`。 |
| `plugins expect "<text>"` | 等待属于聚焦终端的某个表面中出现文本。 |

Fixture 插件位于 `app/tern-plugins/fixtures`。加载它们需要 fixture 根目录；当窗口连接到会话守护进程时（其插件单独管理）会失败。该命令会从保存的设置中恢复插件的启用/停用选择，无头运行也不例外。无效的操作语法会失败。`plugins expect` 等待的是表面内容而不是终端行，若文本始终不出现，20 秒后超时。

没有专门的插件状态字段。用 `tree` 或 `dump` 检查渲染出的表面，并用 `plugins expect` 等待其内容。

## 另请参阅

- [脚本](/notes/tern/scripts/)：运行、引号、fixture 与时序。
- [Harness 命令](/notes/tern/scripts/harness/)：输入、截图与文档时间。
- [标签页与导航](/notes/tern/scripts/navigation/)：导航与面板排列。
- [会话与块](/notes/tern/scripts/sessions/)：会话与块操作。
- [调试](/notes/tern/guides/debugging/)：从脚本驱动插件。
- [命令行](/notes/tern/reference/cli/)：管理已安装的插件。
