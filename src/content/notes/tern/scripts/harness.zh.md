---
title: "Harness 命令"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/harness"
published: true
---

Harness 命令驱动窗口本身：输入、视口、时间、捕捉和模拟的系统事件。将它们与 Tern 命令配合使用，以重现用户交互、捕捉状态过渡，或提供无头窗口无法从操作系统收到的事件。

## 视口、时间与捕捉

| 命令 | 作用 |
| --- | --- |
| `size <W> <H> [scale]` | 以 CSS 像素设置视口；可选地设置无头设备缩放。 |
| `wait <MS>` | 让时间流逝，以毫秒计。 |
| `freeze-anims` | 停止文档时间线，包括定时器；冻结期间动画每帧都按静止时刻取样。 |
| `thaw` | 恢复被停止的时间线。 |
| `motion-at <MS>` | 停止时间，并将每个正在运行的动画跳到其各自运行的第那么多毫秒处。 |
| `shot <name>` | 写出一张 PNG 和配套的布局 JSON。 |
| `record start <name> [fps N] [speed X]` | 开始把窗口录制成 `<name>.mp4`。 |
| `record speed <X>` | 从下一帧起以另一种节奏拍摄。 |
| `record stop` | 结束视频并报告其路径、帧数、有多少帧发生了变化（`encoded`）、时长和大小。 |

省略 `scale` 则保留当前缩放。它必须为正；活动窗口忽略它。`size` 会等待调整完成；控制命令 `resize` 则不会。`wait` 在无头模式下推进模拟时间，在活动窗口中则等待真实时间。无头模式下，当模拟时间到达插件宿主半边的定时器时，它也会触发这些定时器。每一帧都会等待那些定时器运行、其输出到达面板（[调试插件](/notes/tern/guides/debugging/#driving-a-window-from-a-script)）。它不是对 shell、文件或网络结果的等待：那些请用相应命令族的等待命令。[总览](/notes/tern/scripts/#timing)中描述的真实工作等待在 20 秒后失败。

`motion-at` 要求非负时间。如果中间的等待会把动作结束，请把 `freeze-anims` 放在启动该动作的命令之前。冻结时间不会触发动作结束定时器。`shot` 名称只能包含 ASCII 字母、数字、`_`、`.` 和 `-`，且不能为空。捕捉输出到运行器的输出目录。

`record` 为无头运行（`shot`、`serve`）拍摄，并需要 `PATH` 上有 `ffmpeg`。它按脚本时间的每 `X × 1000 / N` 毫秒取一帧，因此每个 `wait`、输入的按键、手势和安定都按其发生的样子呈现：`fps` 默认为 60（最多 240 的整数），`speed` 默认为 1，即实时。更高的 speed 产生延时摄影（`speed 20` 把 20 秒播成 1 秒），更低的产生慢动作（`speed 0.25`）。等待真实工作的命令，例如 `run` 后跟 `expect`，按其真实节奏拍摄。视频放在截图旁边，命名与之类似（深色运行为 `-dark`），并显示获得焦点的文本字段的光标。与前一帧相同的帧不会被再次编码：较早的帧留在屏幕上，因此静止的窗口几乎不产生开销，`.mp4` 具有可变帧率。脚本结束时仍会停止尚在运行的录制。在 `serve` 中，命令之间的空闲时间被略去。录制期间调整窗口大小会使录制失败；一次只运行一个录制。

```text
size 1280 800
ready
record start palette-demo
palette theme
wait 600
key Escape
wait 400
record stop
record start steps fps 30 speed 10
run "for i in $(seq 1 20); do echo step $i; sleep 0.5; done"
expect "step 20"
record stop
```

状态：`viewport` 报告大小和缩放；`panes` 报告终端尺寸。`screen_effect` 报告正在播放的屏幕效果及其进度。`tern ctl state` 中没有通用的动画时钟或截图字段；时钟信息请用 `stats`，捕捉路径请看捕捉的回复。

## 指针与滚动

| 命令 | 作用 |
| --- | --- |
| `move <X> <Y>` | 移动指针，包括按住按钮时。 |
| `down [X Y]` | 按下主按钮，可选地先移动。 |
| `up [X Y]` | 松开主按钮，可选地先移动。 |
| `click <X> <Y> [right\|middle] [ctrl] [meta] [alt] [shift]` | 点击坐标，可选副键或中键与修饰键。请求粘贴主选区的中键点击在 Linux 上粘贴，无头时从会话自己的主选区粘贴。 |
| `click <selector> [right\|middle] [ctrl] [meta] [alt] [shift]` | 点击第一个匹配元素的中心。 |
| `dblclick <X> <Y> [right\|middle] [ctrl] [meta] [alt] [shift]` | 点击两次，第二次按下被标记为双击。 |
| `dblclick <selector> [right\|middle] [ctrl] [meta] [alt] [shift]` | 双击第一个匹配元素。 |
| `hover <selector>` | 移动到第一个匹配元素的中心。 |
| `wheel <DX> <DY> [ctrl] [meta] [alt] [shift] [lines] [phase <phase>] [momentum <phase>]` | 在当前指针处滚动。 |

坐标是视口 CSS 像素。不带坐标时，`down` 和 `up` 使用当前指针。点击的修饰键和 `right` 可以以任意顺序出现在末尾；当选择器的最后一个词会被当成选项时，请给它加引号。点击和悬停的选择器也可以跨越多个不加引号的词，它们以空格连接。选择器必须非空且能匹配一个元素。`hover` 本身不等待工具提示：在其后跟 `wait 700`。

滚轮增量默认为精确像素；`lines` 选择按行增量。两个阶段都默认为 `none`。每个都接受 `none`、`began`、`changed`、`ended`、`canceled` 或 `maybegin`；滚轮选项可以以任意顺序出现。输入会在送达之前关闭已打开的上下文菜单。

状态：`focused_element` 标识 DOM 焦点，`focused.selection` 报告终端选区，`pane_drag` 报告面板拖动。指针位置和滚轮阶段不是状态字段；指针请查 `stats`。

## 键盘与输入法

| 命令 | 作用 |
| --- | --- |
| `key <combo>` | 按下并释放一个组合键。 |
| `keydown <combo>` | 只发送按下。 |
| `keyup <combo>` | 只发送释放。 |
| `type <text>` | 向获得焦点的元素输入文本。 |
| `preedit <text>` | 提供输入法组合文本，光标在末尾。 |
| `commit <text> [combo]` | 提交输入法文本，可选带上结束组合的键。 |
| `window-focus on\|off` | 让窗口获得或失去键窗口焦点。 |

文本和组合是单个参数：包含空格的文本要加引号。键名使用 `Meta+k`、`Shift+Tab`、`Escape`、`ArrowLeft`、`F1` 和 `[` 这样的形式。未知的键或修饰键失败。`preedit ""` 结束组合。带组合键时，`commit` 在该键按下时提交并把键继续传下去，就像输入法对 Enter、Tab 或 Escape 的处理。`type` 发送字符输入，而不是 shell 命令；`run` 负责一条命令及其提示符等待。

状态：`focused_element`、`focused`、`palette`、`find` 和 `file_blocks` 反映接收控件的变化。没有单独的输入法或键窗口焦点字段。

## 手势与触摸

| 命令 | 作用 |
| --- | --- |
| `pinch <X> <Y> <scale> [steps N]` | 在该点锚定发送一个分阶段的捏合。 |
| `rotate <X> <Y> <degrees> [steps N]` | 发送一个分阶段的旋转，正值顺时针。 |
| `smart-magnify <X> <Y>` | 发送一次双指双击。 |
| `swipe left\|right [X Y] [discrete]` | 发送一次双指导航滚动，或一次离散的三指滑动。 |
| `swipe up\|down [X Y] [discrete]` | 发送一次三指滑动，可选离散。 |
| `swipe up\|down [X Y] [fingers] [to P] [hold]` | 将三根手指一起移动到选定的进度。 |
| `swipe left\|right [X Y] fingers [to P] [hold]` | 将三根手指水平移动到选定的进度。 |
| `force-click <X> <Y>` | 按下，发送 Force Touch 压力阶段 1、2、1，然后松开。 |
| `force-click <selector>` | 强制点击第一个匹配元素。 |
| `touch down\|up <ID> <X> <Y>` | 放下或抬起一根触屏手指。 |
| `touch move <ID> <X> <Y> [steps N]` | 将按住的手指在插值出的若干步上移动。 |
| `touch cancel <ID>` | 取消一根按住的手指。 |
| `touch tap <ID> <X> <Y> [taps N]` | 快速连点 `N` 次，每次按下计入其连点数（`taps 2`：双击）。 |

捏合缩放必须为正。捏合和旋转默认为八个 changed 步；触摸移动默认为一步。`N` 必须是 1 到 4294967295 的整数。手势步之间相隔一个 120 Hz 帧，因此回复等待的是手势回放，而不是单独的真实工作超时。

滑动使用当前指针，除非提供了点。水平非离散的滚动滑动跨越视口宽度的 60%，当没有任何东西滚动时变成导航。手指滑动默认进度为 1；`P` 必须在 `(0, 1]` 内。`hold` 省略结束事件，以便捕捉按住的手势。`discrete` 不能与 `fingers`、`to` 或 `hold` 组合。竖直手指滑动也接受显式的 `fingers` 词。强制点击选择器遵循与点击选择器相同的规则，但不接受按钮或修饰键选项。

触摸 ID 是 0 到 4294967295 的整数。第一根按下的手指是主指针。对已按住的 ID 再次 `down`，或移动、抬起、取消一个未按下的 ID，都会失败。长按是一次 `touch down`、`wait 600`，然后 `touch up`。两对 `touch down`/`up` 是两次单击；双击是带 `taps 2` 的 `touch tap`，其第二次按下带有 2 的连点数，与手指的做法一致。

状态：效果取决于接收的表面（例如 `panes`、`pane_drag`、`file_blocks`）。没有手势进度或触摸 ID 字段。

## 拖放

| 命令 | 作用 |
| --- | --- |
| `drop <X> <Y> [file PATH]... [text TEXT] [url URL]... [copy\|move\|link] [hold]` | 在坐标处发送一次进入的系统拖动。 |
| `drop <selector> [file PATH]... [text TEXT] [url URL]... [copy\|move\|link] [hold]` | 在第一个匹配的中心发送一次进入的拖动。 |
| `drag-end [copy\|move\|link\|none]` | 结束一次拖出窗口的拖动。 |

一次放置必须携带至少一个文件、文本或 URL。文件和 URL 可以重复；文本和操作只能出现一次。载荷选项、操作和 `hold` 可以以任意顺序出现。选择器是一个参数。默认操作允许目标选择；指定某个操作会把来源限制为该操作。拒绝的目标收不到放置，命令失败。回复报告 `at` 和选定的 `op`；`hold` 还报告 `held: true` 并让拖动保持悬停。下一个 `drop` 会把它继续移动。`drag-end` 默认为 `none`（取消），除非有进行中的外向拖动，否则失败。

状态：打开的文件出现在 `file_blocks` 中；终端插入出现在接收的终端中。没有通用的进入放置状态字段；`stats` 报告外向拖动。基于 `file-drop-split` golden：

```text
size 1280 800
ready
drop 1230 450 file app/tern/goldens/fixtures/files/sample.rs hold
wait 300
shot file-drop-split-over
drop 1230 450 file app/tern/goldens/fixtures/files/sample.rs
file wait
shot file-drop-split
```

## 外观与无障碍偏好

| 命令 | 作用 |
| --- | --- |
| `appearance light\|dark` | 更改模拟的系统外观。 |
| `reduce-motion on\|off` | 让动画和过渡直接跳到其结束。 |
| `battery on\|off` | 机器使用电池运行（默认 off）：无尽动画以半速取样（motion 30 Hz，仅重绘 15 Hz；否则 60 / 30 Hz，与窗口中一致）。活动模式下，它会覆盖系统的电源状态，直到目标窗口关闭。 |
| `increase-contrast on\|off` | 更改会话的"提高对比度"偏好。 |
| `differentiate-without-color on\|off` | 更改会话的"不依赖颜色区分"偏好。 |

这些影响的是会话，而不是全局操作系统设置或已保存的 Tern 偏好。无头的外观和无障碍变更到达每个文档；活动输入去往目标窗口。状态：`theme` 反映解析后的 Tern 外观。无障碍偏好标志没有专用的状态字段；请用 `shot` 或 `dump` 检查渲染结果。

## 文档、菜单与辅助技术

| 命令 | 作用 |
| --- | --- |
| `target <name>` | 把后续的输入和检查路由到某个命名文档或活动窗口。 |
| `menu <id>` | 选择一个启用的上下文、菜单栏、Dock 或托盘动作。 |
| `menu-close` | 关闭一个打开的上下文菜单。 |
| `a11y click\|focus\|blur\|scroll-into-view\|scroll-up\|scroll-down\|scroll-left\|scroll-right\|show-context-menu\|expand\|collapse\|increment\|decrement <selector>` | 执行一个不带值的辅助技术动作。 |
| `a11y set-scroll-offset <selector> <X,Y>` | 设置一个滚动偏移。 |
| `a11y set-scroll-offset <selector> <X> <Y>` | 以分开的数字设置同一个偏移。 |
| `a11y set-text-selection <selector> <anchor,focus>` | 在字段中设置以字符索引表示的选区端点。 |
| `a11y set-text-selection <selector> <anchor> <focus>` | 以分开的索引设置同一个选区。 |
| `a11y set-value\|replace-selected-text <selector> <text>` | 设置字段的值，或替换其选中的文本。 |

`main` 是第一个文档。未知的目标失败并列出可用名称；目标必须已经存在。菜单 ID 从 `menus` 获取。未知或禁用的菜单动作失败；选择一个上下文动作会关闭那个菜单。没有上下文菜单打开时 `menu-close` 失败。

动作的选择器是一个参数。如果匹配项未被暴露、缺少请求的动作或没有执行它，无障碍动作失败。不带值的动作拒绝多余的值。成对的值接受逗号或空白分隔，包括加引号的成对值。文本动作也接受多个不加引号的词，以空格连接；`""` 清除一个值。

状态：`focused_element` 和接收特性的字段反映动作结果。Tern 的 `menu` 字段是它自己的应用菜单，不是完整的原生菜单列表；检查请用 `menus` 和裸 `a11y`。Tern 的应用状态中没有目标字段。

## 对话框与系统事件

| 命令 | 作用 |
| --- | --- |
| `dialog [ID] open <PATH>...` | 用一个或多个路径应答一个待处理的文件选择器。 |
| `dialog [ID] save <PATH>` | 用一个路径应答一个待处理的保存对话框。 |
| `dialog [ID] cancel` | 取消一个待处理的对话框。 |
| `dialog [ID] button <N> [checked\|unchecked]` | 选择一个消息框按钮，可选地指定其复选框状态。 |
| `haptic-reply [ID] submitted` | 确认一个待处理的触觉请求。 |
| `haptic-reply [ID] unsupported` | 报告触觉不受支持。 |
| `haptic-reply [ID] failed <message>` | 报告一次触觉失败。 |
| `notification-click <ID> [action]` | 点击一个已发布的通知或其动作按钮。 |
| `global-shortcut <accelerator>` | 按下一个已注册的全局快捷键。 |
| `open-files <PATH>...` | 发送系统打开文件的请求。 |
| `open-url <URL>` | 发送系统打开一个 URL 的请求。 |
| `second-instance [arg...]` | 传递来自第二次启动的参数。 |
| `power suspend\|resume\|lock\|unlock` | 发送一个电源或会话变更事件。 |
| `app-phase active\|inactive\|background` | 发送手机应用的生命周期阶段（active、被打断、离开屏幕）。 |
| `push-token <TOKEN>` | 用一个设备令牌应答应用的推送注册；再次给出则表示系统替换了该令牌。 |
| `push-token fail <reason>` | 以某个理由拒绝应用的推送注册。 |
| `live-activity-token [ID] <TOKEN>\|none` | 给予应用其实时活动 `ID` 的推送令牌（不带 `ID`：通过推送启动一个活动的那个令牌）；`none` 则将其收回。 |
| `live-activity-answer <ID> <ASK> <ANSWER>` | 按下实时活动 `ID` 上的一个按钮：对问题 `ASK` 的回答（`allow-once`、`allow-session`、`deny`）。 |
| `share-finish [service\|cancel]` | 完成或取消一个已显示的共享 UI。 |

`dialog`、`haptic-reply` 和 `share-finish` 仅限无头。活动窗口需要其原生对话框、触觉后端或共享 UI。这些命令应答的是已经在等待的请求；它们不会等待某个请求出现。无头模式下，在应用注册推送之前 `push-token` 会失败（`system` 显示 `push.registering`，并在 `push.keys` 下显示它设置了键的授权）。两个 `live-activity` 命令不要求有已显示的活动：对于应用为它启动的活动，系统同样会把令牌或按钮按下交给应用。`system` 在 `liveActivities.shown` 下列出应用已显示且尚未结束的活动，每项带有其状态；系统是否拥有它们则在 `liveActivities.available` 下（无头时总是 true）。

不带 `ID` 时，对话框和触觉回复应答最早待处理的请求。ID 和待处理请求从 `system` 获取。对话框按钮索引从零开始。请求不存在、回答类型错误、按钮不可用，或对单文件选择器给出过多路径，都会失败。保存一个待处理的文件保存请求会写出该文件。触觉的 `submitted` 回复确认提交，而不是物理送达；只有 `failed` 接受消息。待处理的触觉及其 `system` 日志条目会点名反馈类型：`selection`、`impact-light`、`impact-medium`、`impact-heavy`、`impact-soft`、`impact-rigid`、`success`、`warning` 或 `error`。

未知的通知或动作会使通知点击失败。全局快捷键使用 `CmdOrCtrl+Shift+K` 这样的加速键语法，未注册则失败。`open-files` 至少需要一个路径。second-instance 事件携带接收进程的工作目录；无头的 `--open-url` 和 `--open-file` 参数也会分别产生各自的打开事件。电源变更到达所有无头文档。共享完成默认为 `cancel`，在没有共享 UI 显示时失败。

状态：系统请求和注册不是 `tern ctl state` 字段；对话框、触觉、通知、快捷键和共享请用 `system`。应用效果出现在相应的字段中，例如 `file_blocks` 和 `tabs`。

## Web 视图与拼写

| 命令 | 作用 |
| --- | --- |
| `webview <selector> title <text>` | 报告内嵌页面的标题。 |
| `webview <selector> url <URL>` | 报告其显示的地址。 |
| `webview <selector> loading <P>` | 报告从 0 到 1 的加载进度。 |
| `webview <selector> failed <message>` | 报告一次加载失败。 |
| `webview <selector> history <true\|false> <true\|false>` | 报告是否存在后退和前进历史。 |
| `webview <selector> focus on\|off` | 报告页面的键盘焦点。 |
| `webview <selector> new-window <URL>` | 报告页面请求打开新窗口。 |
| `webview <selector> inspector-page <URL>` | 报告一个页面的 Web Inspector 作为页面在此地址提供。 |
| `webview <selector> inspector-unavailable <message>` | 报告页面的 Web Inspector 改在哪里（面向用户）而不打开。 |
| `webview <selector> security-key` | 报告页面的安全密钥或通行密钥（WebAuthn）请求被引擎拒绝。 |
| `webview <selector> media-blocked <hint>` | 报告页面的音频或视频无法在引擎中加载，以及用户可以怎么做。 |
| `webview <selector> icon <URL>` | 报告页面的图标（favicon）地址。 |
| `spelling [WORD[=GUESS,...]...]` | 把恰好这些词标记为拼写错误，可选替换建议。 |
| `spelling off` | 关闭拼写检查。 |

Web 视图的选择器是一个参数，且必须匹配一个带有 web 视图的元素。文本、URL 和失败载荷是单个参数。这些命令报告页面事件；它们不导航，也不等待真实页面。无头窗口没有页面，因此脚本以这种方式提供其报告。浏览器报告没有专用的 `tern ctl state` 字段；请用 `tree` 或 `dump` 检查其工具栏。文件 web 视图影响 `file_blocks`。`stats` 列出内嵌的 web 视图。

拼写匹配不区分大小写。不带参数时，`spelling` 不标记任何词。无头会话以这个空词典启动；活动窗口用它替换其平台拼写检查器。建议出现在字段的上下文菜单中。没有拼写词典状态字段；请检查该字段或其菜单。基于 `browser-toolbar` golden：

```text
ready
browser open "example.com"
webview ".tn-pane.on .kit-web-page" url "https://example.com/"
webview ".tn-pane.on .kit-web-page" title "Example Domain"
webview ".tn-pane.on .kit-web-page" history true false
webview ".tn-pane.on .kit-web-page" loading 1
browser address
shot browser-toolbar
```

## 另见

- [脚本](/notes/tern/scripts/)：运行、引用、时序和 fixture。
- [控制命令](/notes/tern/scripts/control/)：检查、时钟和系统状态。
- [终端与面板](/notes/tern/scripts/terminal/)：shell 命令和提示符等待。
- [文件块](/notes/tern/scripts/file/)：文件编辑和文件就绪。
- [浏览器块](/notes/tern/scripts/browser/)：打开和控制浏览器块。
- [调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)。
