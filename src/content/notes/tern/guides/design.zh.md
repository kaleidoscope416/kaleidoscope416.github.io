---
title: "设计视图"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/design"
published: true
---

Tern 自己的视图（omp 的会话、git 块、设置、各种选择器）共享同一外观：一个以 Geist 的精准绘制的沉稳桌面应用。界面文字用 Geist，标识符用等宽数字，只有代码用等宽字体，安静的灰色、以发丝线代替边框、颜色只在有意义的地方出现、屏幕上只有一个主要操作，而且每种状态都经过设计。[Elements](/notes/tern/elements/) 中的各个类型会替你画出这种外观。用它们搭建、并遵循本页规则的视图，看起来就是 Tern 的一部分，而你一行 CSS 都不用写。

本页面向任何要构建视图的人：Luau 插件块，或者通过 [SDK](/notes/tern/protocol/sdks/) 讲 [Surface 协议](/notes/tern/protocol/) 的程序。示例是 TSX（TypeScript SDK），附 Luau 等价写法；Rust、Python 和 Go SDK 使用同样的 props，而且每个 SDK 都带一个 `dashboard` 示例，把下面的所有示例整合在一起。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/guides-design-dashboard.light.png" srcset="../figures/guides-design-dashboard.light.png 2x" alt="以 sans 文字呈现的 Deploys 页面：一条头部行，含标题 Deploys、弱化的元信息 prod · eu-west-1 · updated 2 min ago、Canary running 和 Connected 徽章以及带 R 键帽的 Refresh 按钮；一条由发丝线分隔的扁平统计条带（Services 6、琥珀色的 Error rate 0.42%、p95 latency 182 ms、紫色的 Awaiting promotion 2）；下划线式标签页 Services 6、Deploys 41、Alerts 2 和 Config；其下是一条弱化说明和一个 All / Needs attention 分段筛选器，覆盖一张全宽表格，六个服务各带状态圆点、着色的状态词、等宽数字的版本、延迟和错误率以及迷你走势图，选中了 canary search；表格旁边是 search 的卡片，头部有带 P 键帽的渐变 Promote 按钮、键值事实，以及小号的 Logs、Restart 和红色调 Roll back 按钮；底部沿边是一条按键说明">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/guides-design-dashboard.dark.png" srcset="../figures/guides-design-dashboard.dark.png 2x" alt="以 sans 文字呈现的 Deploys 页面：一条头部行，含标题 Deploys、弱化的元信息 prod · eu-west-1 · updated 2 min ago、Canary running 和 Connected 徽章以及带 R 键帽的 Refresh 按钮；一条由发丝线分隔的扁平统计条带（Services 6、琥珀色的 Error rate 0.42%、p95 latency 182 ms、紫色的 Awaiting promotion 2）；下划线式标签页 Services 6、Deploys 41、Alerts 2 和 Config；其下是一条弱化说明和一个 All / Needs attention 分段筛选器，覆盖一张全宽表格，六个服务各带状态圆点、着色的状态词、等宽数字的版本、延迟和错误率以及迷你走势图，选中了 canary search；表格旁边是 search 的卡片，头部有带 P 键帽的渐变 Promote 按钮、键值事实，以及小号的 Logs、Restart 和红色调 Roll back 按钮；底部沿边是一条按键说明">
<figcaption>一个页面，而不是一堆卡片：头部行、统计条带、标签页，以及选中服务卡片旁的表格。没有样式表。</figcaption>
</figure>

## 规则

1. **应用以 sans 打开。** 在表面（或块）上设 `font: "sans"` 会以 UI 字体绘制文字；标识符通过 span 标记和列标志保持等宽数字，只有代码才用等宽。（[排版](#typography)）
2. **构建一个页面，而不是一堆卡片。** 一条头部行、一条统计条带、各视图之间的标签页，以及每个视图里全宽的表格配旁边选中项的卡片。卡片每张只装一个对象；绝不要装表格、`stats` 条带或另一张卡片。（[页面结构](#page-structure)）
3. **先伸手拿类型，再拿 `el`。** 一个 `button`、一张 `table`、一条 `stats` 条带、一条 `tabs` 条带、一张 `card`：每一个都由 Tern 绘制、定尺寸、复制、朗读并应用主题。（[该用什么](#what-to-reach-for)）
4. **颜色只承载含义。** 只用色调和 span 标记，绝不用 hex，绝不用你自己的颜色类。（[颜色只用于含义](#color-only-for-meaning)）
5. **屏幕上只有一个主要操作。** 它作用于选中项：在选中项的卡片里，或没有卡片时在选中行上。其他一切都是 `default` 或 `quiet` 按钮。（[按钮](#buttons)）
6. **两种密度。** 头部行、栏和表单用 `md` 控件；行、表格和详情卡片用 `sm`。（[密度](#density)）
7. **每个视图有四种状态：** loading、empty、error 和 success。（[四种状态](#the-four-states)）
8. **按键归你管，而且可见。** 你的程序处理每个键；`keys` 和一条按键说明把它们展示出来。（[键盘](#keyboard)）
9. **指针归 Tern 管。** 一切可点击之物都已显示手形；绝不要自己设 `cursor`。（[指针](#cursor)）
10. **CSS 放最后。** 很少用，限定在你的表面内，用令牌上色。（[什么时候写 CSS](#when-to-write-css)）

## 页面结构

一个屏幕应用（仪表盘、工具自己的窗口、会话）是一个自上而下阅读的页面：它是什么、运行得如何、你能去哪里，然后是你正在看的那一件事。

```text
head row     Deploys  prod · eu-west-1 · updated 2 min ago     [Canary running] [Connected] [Refresh R]
stats strip  Services 6 │ Error rate 0.42% │ p95 latency 182 ms │ Awaiting promotion 2
tabs         Services 6   Deploys 41   Alerts 2   Config
view         description ··········· [All | Needs attention]   ┌ search 3.2.0-rc.1  [Promote P] ┐
             table, full width, one grow column              │ facts and actions               │
dock         key legend (and a confirm strip while one is open)
```

1. **头部行**，不是卡片：一条直接放在 `main` 里、带 `justify: "between"` 和 `align: "center"` 的 `row`。左边是一个 `text`，应用的名称用 `title` 标记，其后是弱化的元信息（它监视的地址、运行时长、上次更新时间）；右边是状态徽章和页面的全局控件（Refresh）。不需要图标。
2. **统计条带**：页面所围绕的那几个数字，至多四块瓦片，紧挨头部行之下、直接放在 `main` 里。`stats` 节点没有自己的盒子；绝不要把它放进卡片。没有可汇总内容的页面可以省去它。
3. 超过两个面板时用**标签页**：在头部和统计之下放一条 [      ](/notes/tern/elements/lists/#tabs) 条带（默认的下划线变体），每个视图一个标签，标注视图名称，并在有帮助时加弱化计数（`Steps 1,240`、`Alerts 2`）。一次显示一个视图，全宽，你的程序只渲染活动的那一个。Tab 和 ⇧Tab（或 `[` 和 `]`）切换视图；按键说明会写明这一点。两个面板可以直接堆叠。
4. **一个视图**就是它的数据，直接放在页面上：一张四周没有卡片的全宽 `table`，可选地在上方放一条工具栏 `row`（左边是弱化描述，右边是分段 `tabs` 或按钮），以及选中项的卡片在旁边。主从两区放在一条带 `align: "stretch"` 和 `gap: "lg"` 的 `row` 里：表格放在带 `grow: 1` 和 `basis: 0` 的 `col` 里，卡片带 `min: { w: '44ch' }` 和 `max: { w: '56ch' }`。并排只用于主从布局，绝不用于两个互不相关的面板。
5. **卡片是对象**：选中项的详情、一条确认条带、一个错误、同类中的一个实体（用量页上的一个 provider）。绝不是包住表格、`stats` 条带或另一张卡片的框。
6. **dock** 容纳停留在底部的东西：一条打开中的确认条带，以及一条按键说明（带 `key` span 的弱化 `text`）或一条 [        ](/notes/tern/elements/chrome/#status) 栏。

## 该用什么

| 你想要 | 用 | 而不是 |
| --- | --- | --- |
| 页面的名称和状态 | 一条头部 `row`：一个用 `title` 标记的 `text` 加弱化元信息；徽章和全局按钮放右边 | 一张装下所有东西的头部卡片 |
| 几个头条数字 | 直接放在头部行之下的 [       ](/notes/tern/elements/data/#stats) | 卡片里的统计；一排 `text` 和徽章 |
| 多个面板 | 头部之下的 [      ](/notes/tern/elements/lists/#tabs)，一次一个视图 | 所有面板同时显示；卡片网格 |
| 应用的顶级分区，其中一些含几个子页面 | [     ](/notes/tern/elements/lists/#nav)（工具栏里的药丸、页面头部下的链接）；每个分区都是单一平面视图时用 `tabs` | 一排切换视图的 `button` |
| 应用命令按 Mac 应用菜单栏的方式分组（File、Edit、View） | [         ](/notes/tern/elements/lists/#menubar)：头部行或 dock 里的 `strip`，带自己标记的应用上方浮动的 `pill` | 一排里每个组一个 `menu` 按钮；超过五六个 `button` 的工具栏 |
| 共享列的行；挑一行 | 带 `selectable`、`selected`、在页面上全宽的 [       ](/notes/tern/elements/data/#table) | 卡片里的表格；带样式表的 `html.table` |
| 一次对多行操作（重启、删除、导出） | 带 `multi: true` 和 `bar` 动作的 `table`；复选框会挤满密集、键盘驱动的表格时用 `variant: "bar"` | 每行一个 `el` 复选框；每行一个按钮 |
| 一次一页的长表格或列表 | 它下面的 [       ](/notes/tern/elements/lists/#pager)：表格脚里用 `range`，人们会跳转时用 `pages`，会增长的流用 `more` | Prev/Next `button` 和一条 "Page 3" `text` |
| 选中行的事实和操作 | 表格旁边的详情 [      ](/notes/tern/elements/layout/#card)：一个 `kv`，头部 `end` 里放主要操作 | 每行一个按钮 |
| 用户调大小的两三个并排视图（列表及其详情、查询及其结果） | [       ](/notes/tern/elements/layout/#split)：一个带框盒子里的 `hairline`，分开的卡片用 `tiles` | 固定 `basis` 的 `card` 组成的 `row`；一次一个视图够用时用 `tabs` |
| 同类中的一个对象、一次确认、一个错误 | 带 `icon`、`head`、`meta`、`end` 的 [      ](/notes/tern/elements/layout/#card) | 包住表格、统计或卡片的卡片 |
| 少量带标签的事实 | [    ](/notes/tern/elements/data/#kv) | `el` 的 `dl` 网格 |
| 一列供挑选的东西（标签、详情、值） | 由 `item` 组成的 [      ](/notes/tern/elements/lists/#list) | 单列表格 |
| 固定高度里的长列表、日志或聊天 | 带 `max.h` 的 [        ](/notes/tern/elements/layout/#scroll)；增长的输出用 `stick: "end"` | `col` 上的 `max.h`，会把超出部分切掉 |
| 一个动作 | [        ](/notes/tern/elements/input/#button) | 带样式表的 `html.button` |
| 两到五个相关动作或开关（Undo/Redo、视图切换、动作及其菜单、窗格的工具条带） | `button` 节点周围的 [         ](/notes/tern/elements/input/#buttons) | `row` 里松散的 `button` |
| 超出工具栏容量的命令；排序或视图菜单 | [      ](/notes/tern/elements/lists/#menu)：动作用 `default`，排序/筛选组用 `dense`，少数重量级选择用 `detail` 行；右键用 `actions.menu` | 一排 `button`；一个 `picker`（那是用来查找的，不是命令） |
| 栏里的开关 | 带 `on` 的 `button` | 表单之外的复选框 |
| 开或关的设置 | [        ](/notes/tern/elements/input/#switch)：设置里用带 `label` 和 `hint` 的 `default`，密集列表里用 `compact` | `el` 复选框；栏外带 `on` 的 `button` |
| 筛选器或视图的模式 | 视图工具栏行里 `variant: "segmented"` 的 `tabs` | 画成分段的单选钮；第二条下划线条带 |
| 一组值里的一个（模型、区域、分支） | [        ](/notes/tern/elements/input/#select)：表单里用 `field`，头部和栏里用 `quiet`，超过十几个选项用 `search` | 由按钮打开的 `list`；一排按钮；超过三个选项的 `el` 单选钮 |
| 一个状态词 | 带 `tone` 的 [       ](/notes/tern/elements/data/#badge)、表格文字单元格的 `dot`，或其色调的 span 标记里的词 | 你自己的颜色类 |
| 谁做的、谁在负责、哪个模型或仓库 | 名字旁的 [        ](/notes/tern/elements/data/#avatar)；多个人（评审者、关注者）用 [         ](/notes/tern/elements/data/#avatars)，`max` 3–5 | `badge` 里的首字母；一排 `image` |
| 一个按键提示 | `button` 上的 `keys`；页面的其他按键放在 `dock` 的按键说明里 | 文字形式的 `[r] refresh` |
| 一条走势 | 表格的 [spark 单元格](/notes/tern/elements/data/#table)，或 `kind: "spark"` 的 [       ](/notes/tern/elements/motion/#chart) | `▁▂▃▅` 字形 |
| 带最新读数的随时间变化的值，或同一时间段上的多条序列（p50/p95/p99） | `chart` `kind: "line"`；多条序列用 `values` 和 `labels` | 数字组成的 `table`；拉高的 `spark`；每条序列一张图叠起来 |
| 某物的一份 | [       ](/notes/tern/elements/motion/#meter)、表格 meter 单元格、[          ](/notes/tern/elements/motion/#progress) | 只有一个文字百分比 |
| 整体如何分成部分 | 带 `caption` 的 `chart` `kind: "donut"` | 带手制图例的多个部分的 `meter` |
| 进行中的工作 | 点名这项工作的 [         ](/notes/tern/elements/motion/#spinner) 或 [         ](/notes/tern/elements/motion/#shimmer)，[         ](/notes/tern/elements/motion/#elapsed)（表格之外） | "Loading…" |
| 数据还在路上的视图 | 在视图的位置放 [          ](/notes/tern/elements/motion/#skeleton)，形状是即将到来的东西（表格用 `rows`，统计瓦片用 `card`），并带视图的 `key` | 空窗格里的裸 spinner，"Loading…" |
| 还没有内容的视图、列表或区域 | 在视图的位置放 [       ](/notes/tern/elements/layout/#empty)：缺什么、为什么，以及能修好它的那一个 `button` | 空框子、孤零零的 "No data" `text` |
| 一个对话框或抽屉式面板 | `foot` 放按钮的 [         ](/notes/tern/elements/chrome/#overlay) | `main` 里的一张卡片 |
| 视图旁边显示选中项的详情或设置 | `side: "right"` 的 [         ](/notes/tern/elements/chrome/#sheets-and-drawers)（检查器面板），Apply 放 `foot` | 居中的对话框盖在它所描述的东西上 |
| 从底部升起的日志、终端或预览 | `side: "bottom"` 的 `overlay`（一个 drawer） | 替换页面的第二个视图 |
| 一闪而过的确认 | [       ](/notes/tern/elements/chrome/#toast)（块里是 `cx:toast`） | 一直留着的行 |
| 底部沿边的事实 | `dock` 里带 `seg` 的 [        ](/notes/tern/elements/chrome/#status) | `text` 页脚 |
| 散文、日志、代码 | [    ](/notes/tern/elements/text/#md)、[      ](/notes/tern/elements/text/#ansi)、[      ](/notes/tern/elements/text/#code) | 带手制换行的 `text` |
| 说出来源的回答 | 带 `cite` 的 [      ](/notes/tern/elements/text/#text) span；长文阅读用带来源列表的 `cite: "note"` | 裸 URL；打进文字里的 `[1]` |
| 一段对话（agent 聊天、团队线程、对更改的评论） | `col` 里的 [         ](/notes/tern/elements/work/#message) 节点，agent 聊天用 `variant: "auto"`，人用 `"flat"`；正文用 `md` 和 `code` 子节点 | 每条消息一张 `card`；用 `el` 拼自己的气泡 |
| 消息携带或输入器将发送的文件 | [            ](/notes/tern/elements/data/#attachment)：消息里用 `chip`，图片用 `tile`，输入器托盘用 `pill` | 每个文件一张 `card` 或 `badge`；非图片的文件用 `image` |
| 用户翻看的几张图片或面板（截图、渲染图、备选方案） | 由 `image`（或任意）幻灯片组成的 [          ](/notes/tern/elements/data/#carousel) | 全尺寸图片组成的 `col`；图片用 `tabs` |
| 给出接下来可以问 agent 的问题 | 最后一个回答之下的 [             ](/notes/tern/elements/work/#suggestions)：几个短提示用 chips，程序绑定了 1–9 时用带数字键的 `rows`，每个都需要理由时用 `cards` | 一排 `button`；项目符号式的提示 `md` 列表 |
| 向用户问一个或多个选择题并等待 | [           ](/notes/tern/elements/work/#questions)（流程中的一个快速问题用 `inline`） | `md` 里的编号选项和打字回答 |
| agent 逐步做了什么，或它带来源的推理 | [       ](/notes/tern/elements/work/#trace)：实时日志用 `rail`，尘埃落定后用 `summary`，推理用 `card` | 一个 `checklist`（那是计划，不是日志）；一列带 emoji 的 `text` 行 |
| 在危险步骤运行前询问（删除、push、花钱） | 带 `status: "ask"` 和 `confirm` 的 [      ](/notes/tern/elements/work/#tool) | Allow 和 Deny `button` 组成的一张 `card` |
| 带堆栈的异常或崩溃 | [            ](/notes/tern/elements/work/#stacktrace)：transcript 里用 `frames`，有源代码时用 `split`，紧凑可复制的日志用 `mono` | 原始 trace 的 `code` 块；着色行的 `ansi` |
| 运行中的 shell 命令 | 带共享呈现的 [       ](/notes/tern/elements/text/#shell)：紧凑的 Raw/Pseudo 切换、源码交叉链接和检查器回放；只有执行中的部分保持高亮 | `lang: bash` 的 `code` 而看不出运行了什么；只有输出的 `ansi` |
| 在 transcript 或日志中标记一个时刻（可恢复的检查点、有人加入、上下文被压缩） | `variant: "note"` 或 `"pin"` 的 [      ](/notes/tern/elements/layout/#rule)，Restore 按钮作为它的 `end` 子节点 | 每个事件一张 `card`；一行加粗的 `text` |
| 一个文本框 | [       ](/notes/tern/elements/input/#input)、[        ](/notes/tern/elements/input/#editor) | — |
| 带快捷键的搜索或筛选框 | `icon: "search"`、`keys`、`clear` 的 [       ](/notes/tern/elements/input/#addons) | 图标、`input` 和 `button` 组成的一条 `row` |
| URL、尺寸、带单位的数量 | `prefix`/`suffix` 或 `stepper` + `unit` 的 `input` | 字段旁边的文字；它旁边的 `+`/`-` 按钮 |
| 带 Send 按钮的消息框 | 带 `buttons`（其中一个 `primary`）的 `input`（或 `editor`） | 一个字段加单独一行按钮 |
| 令牌或密码 | 带 `secret`（和一个 `copy` 按钮）的 `input` | 自己画 `•` |
| 验证码或一次性代码 | [     ](/notes/tern/elements/input/#otp)：你的程序接收按键并设置 `text` | 带 `______` 之类占位符的 `input`；六个 `input` |
| 用户凭手感设置的数字（不透明度、尺寸、温度、时间窗口） | [        ](/notes/tern/elements/input/#slider)，范围用 `[lo, hi]` 的 `value` | 让用户敲数字的 `input`；`+`/`−` 按钮 |
| 用户挑选的一天或日期范围 | 表单里的 [      ](/notes/tern/elements/input/#date)；月份本身就是视图时用 [          ](/notes/tern/elements/input/#calendar) | 解析 `2026-10-30` 的 `input`；天组成的 `table` |
| 表单或设置：带标签、帮助和错误的控件 | 每个控件外包 [       ](/notes/tern/elements/input/#field)（表单里 `stacked`，设置里 `row`，对话框里 `grid`） | 控件上方自己的标签 `text` 和其下的红色 `text` |
| 由选项组成的表单 | 由带标签的单选钮和复选框组成的 `el` `form`（[HTML Elements](/notes/tern/elements/el/#controls)），由一个 `button` 提交 | — |

## 排版

**界面用 sans，代码用等宽。** 程序的表面默认用终端的等宽字体绘制，这适合夹在 shell 输出之间的输出。应用（一个 `screen` 表面、会话、仪表盘、表单）则以 UI 字体打开：

```tsx
const surface = session.open({ mode: 'screen', title: 'Deploys', font: 'sans' });
```

```lua
tern.block.define("deploys", {
	font = "sans",
	init = function(cx, args, saved) … end,
	view = function(state, cx) … end,
})
```

在一个 sans 表面（[      ](/notes/tern/protocol/surfaces/#open-and-close)）里，文字是 13px 的 Geist，标识符也包括在内；只有代码和终端输出用等宽：

- span 标记 `mono`、`num`、`path` 和 `key` 保持 Geist，其中 `mono` 和 `num` 用等宽数字：id、哈希、版本、大小、时间、`+12 −3`；
- 带 `mono: true` 的表格列以等宽数字绘制其单元格；
- `code` 标记，以及 `code`、`diff`、`ansi`、`json`、`editor` 和 `input`，用等宽。

**页面的名称**用 `title` 标记：Geist 15px、字重高一级，仅用于头部行。页面内部的标题是卡片的 `head` 或标签的 label，而不是更多的标题。

**数字对齐。** `align: "end"` 的表格列和 `num`、`mono` 标记使用等宽数字。列里的每个数字都右对齐。在 `kv` 值或行文中，数字用 `mono` 而不是 `num`：`num` 会把它涂成代码数字的颜色，看起来就像语法高亮。

**强调是字重的一档**，不是颜色：`strong` 给那个要紧的词，`muted` 给元信息（计数、单位、"updated 2 min ago"），`dim` 给几乎不要紧的。处处用句首大写（"Error rate"，而不是 "ERROR RATE"）；列头不加冒号；要求继续输入的命令以 "…" 结尾。

**在字符串最不具辨识度的地方截断。** 路径、分支和引用在中间截断（列上的 `truncate: "middle"`，`path` 标记），散文在结尾截断；完整值放进 `title`。

## 颜色只用于含义

视图的大部分是中性的。每种颜色只用来说一件事：

| 色调 | 含义 |
| --- | --- |
| `accent` | 主要操作、焦点、链接；进行中的工作（运行中、思考中）。绝不用于选中行：选中是中性底板 |
| `info` | 与第一个并行的第二个进行中状态（别人在思考时它正在评估）；中性消息 |
| `pending` | 在等人：排队中、等待批准、尚未开始 |
| `success` | 健康、通过、完成、已添加 |
| `warning` | 降级、缓慢、很快需要关注、冲突 |
| `error` | 失败、宕机、已删除、破坏性 |
| `muted` | 空闲、过时、关闭、跳过、已取消 |
| `user` | 用户自己的内容 |

- 一个**节点**得到一个 `tone`（徽章、卡片、文字单元格的 `dot`、一个 meter）；一个**词**得到一个 span 标记（`{ t: '3 failed', s: 'error' }`）。span 标记是 `accent`、`info`、`pending`、`success`、`warning`、`error`、`muted` 和 `dim`：等待步骤的名字在它的 `pending` 圆点旁边也可以是 `pending`。
- 给词或圆点上色，而不是给行。行按状态着色的表格读起来像噪音；名字前的 6px 圆点一眼就读到。
- 只有整个面板都有此含义时，卡片才取一个 tone：一次失败的运行、一条确认条带。只有一个坏数字的面板保持中性描边，只给数字上色。
- 绝不用 hex 值，也绝不用你自己的类，比如 `.ok { color: … }`：色调和标记跟随亮色、暗色和用户的主题，屏幕阅读器和复制得到的是不带你样式的文字。

## 密度

两级，如同 macOS：

| 层级 | 位置 | 控件 | 文字 |
| --- | --- | --- | --- |
| Chrome | 头部行、工具栏、dock、表单、对话框、确认条带 | `md` 按钮（28px）、分段式标签页（28px） | 13px |
| Content | 表格、列表、树、行、详情卡片 | `sm` 按钮（22px）、徽章（18px）、圆点、迷你走势图 | 12.5–13px，代码等宽 12.5px |

- 用 `gap` 留白（`xs` 2px、`sm` 6px、`md` 10px、`lg` 16px），绝不用 margin。`main` 已经把它的顶层节点相隔 16px：头部行、统计、标签页和视图不需要更多。
- 阅读性文字以约 66 个字符为上限：在其 `md` 上设 `max: { w: '66ch' }`。
- 更少、更大的东西。一个视图是一张表格加选中项的卡片，而不是六张三行的卡片；更多面板变成 [tabs](#page-structure)。

## 按钮

[        ](/notes/tern/elements/input/#button) 类型绘制 Tern 的按钮：

| `variant` | 用途 | 屏幕上 |
| --- | --- | --- |
| `default` | 大多数动作：Refresh、Open、Retry | 任意 |
| `primary` | 屏幕为之存在的那一个动作，作用于选中项：Promote、Approve、Commit；有分量的确认条带的确认按钮 | 一个 |
| `quiet` | 栏或头部里的次要动作、Cancel、嵌在文字里的开关 | 任意 |
| `danger` | 破坏性动作：其确认条带或对话框的确认按钮，或打开该条带的触发器（绝不直接执行） | 一个，在上下文中 |

- 行、表格和详情卡片（含其头部）里用 `size: "sm"`；头部行、栏、表单和确认条带里用 `md`（默认）。
- `keys` 显示你的程序处理的快捷键（`keys: ['cmd', 'enter']`）；tooltip 会重复它。
- 动作运行期间用 `busy`：按钮保持宽度、显示 spinner 并且不再发送任何东西。`disabled` 带一个原因字符串，说明为什么不行。
- `on` 做成开关（`Follow`、`Wrap`）。
- 标签是句首大写的动词（"Roll back"、"Open logs"），而不是 "OK"。
- 绝不要给 `html.button` 设样式：`button` 类型已经拥有外观、按压、键帽和状态。`el` `button` 的存在是为了表单，在那里它得到相同的默认外观（[HTML Elements](/notes/tern/elements/el/#default-look)）。

```tsx
<row gap="sm">
   <button icon="repeat" keys={['r']} onClick={refresh}>Refresh</button>
   <button variant="quiet" on={state.follow} onClick={toggleFollow}>Follow</button>
   <button variant="primary" keys={['cmd', 'enter']} busy={state.deploying} onClick={deploy}>
      Deploy
   </button>
</row>
```

```lua
ui.row({
	ui.button("Refresh", { key = "refresh", icon = "repeat", keys = { "r" }, actions = { click = "refresh" } }),
	ui.button("Follow", { key = "follow", variant = "quiet", on = state.follow, actions = { click = "follow" } }),
	ui.button("Deploy", { key = "deploy", variant = "primary", keys = { "cmd", "enter" }, busy = state.deploying,
		actions = { click = "deploy" } }),
})
```

## 表格

一张 [       ](/notes/tern/elements/data/#table) 自行为列定尺寸，变窄时隐藏最不重要的列，只挂载屏幕上的行，作为文本复制，并对辅助技术读作表格。带 `selectable` 时，它的行就是原生应用里可挑选的行：

- `selectable` 让行可点击：单击发送 `select`，以行的 id 作为 `item`；双击发送 `activate`。选择由你保存：把它作为 `selected` 发回去，它会画出中性的选择底板（绝不是 accent 着色或前置竖条）。在按键处理器（↑/↓、j/k）里移动它的方式相同。
- `selected` 变化时，只要表格还在屏幕上，就会把它的行滚动到可见处。滚出视野的表格则不被打扰，因此从别处设置的选择不会把页面拉回它那里。
- **一个 `grow` 列**：主文本列（名称、步骤 id、描述），它拿走多余宽度。绝不要在数字、迷你走势图、徽章或按钮上 `grow`：多余宽度会落在名称和它的值之间，留下一段空隙。网格是例外：行 × 同类列（lanes × models）给每个值列 `grow: 1`，等分，行标签列则不给。
- **数字**取 `align: "end"` 和 `mono: true`，并带它们的单位（`182 ms`）；次要值用 `muted`。`mono: true` 也用于 id、版本、大小和时间；路径用 `truncate: "middle"`。
- **`priority`** 说明表格变窄时谁先隐藏：缺省为 `0`，第一个消失。给 `grow` 列最高值，它就永不隐藏；数字其次；迷你走势图、meter 和次要列最低。
- 单元格说明它们装的是什么：带状态 `dot` 或 `icon` 的文本、一个 `badge`、一个 `button`（`sm`，其点击发送 `action`，以行作为 `item`，且不选中）、一个 `spark`、一个 `meter`。
- 行：右键动作用 `menu`，tooltip 用 `title`，不能选中的行用 `disabled`（带原因）。
- `empty` 是没有行时显示的那一行。
- **动作。** 表格旁有详情卡片时，选中项的动作就是卡片头部里的 `primary` 按钮，带它的按键，行上不带按钮：等待该动作的行在一个带 `pending` 圆点的文字单元格中说明这一点。没有详情卡片时，行的动作是一个 `sm` 按钮单元格，只有**选中的**行是 `primary`，带它的按键（`keys: ['a']`）；其余每行是 `default`。无论哪种方式，屏幕上只有一个 primary，而且它跟随选择。
- **长度。** 在屏幕应用里，表格不需要 `max.h`：页面滚动。详情卡片里的列表显示几行（最后十个步骤）：切数据，而不是限高度。`max.h` 在一个高度处切，而不是在行或段落处切，所以它切掉的部分会淡出；把它留给会说明其余部分在哪的预览（一个打开全部的 Enter）。
- 没有 elapsed 单元格。把时长写成文字（`4m 12s`），并随它增长重新渲染：视图 diff 只修补变化的单元格。[         ](/notes/tern/elements/motion/#elapsed) 类型是给表格之外用的。

绝不要用 `html.table` 装数据：它没有上述任何一点，而且没有一张与每个主题作对的样式表，它的行就不可能看起来像 Tern 的。

## 卡片

一张 [      ](/notes/tern/elements/layout/#card) 是一个对象：选中项的详情、一条确认条带、一个错误、同类中的一个实体（用量页上的一个 provider）。它的头部就是对象的标题栏：

- `icon`：它是什么（`server`、`branch`、`activity`），在有帮助之处。
- `head`：它的名字（`search`、`step-41`、"Couldn't fetch services"）。
- `meta`：关于它的弱化事实（`3.2.0-rc.1`、"updated 2 min ago"）。
- `end`：右边是它的控件：该项的主要动作（`sm`，带它的按键）、状态 `badge`。在那里点击绝不会折叠卡片。
- `status` 用作运行中/完成/失败的 chip，`selected` 用作持有按键的卡片，`collapsible` 用作用户可折叠的卡片。

其余归正文。没有图标时，正文与头部文字对齐。

卡片绝不包住表格、`stats` 条带或另一张卡片。页面本身就是框：包住表格的卡片耗费宽度、白添一圈描边，卡片套卡片读起来就是杂乱。

## 示例

### 应用外壳

一个以 sans 打开的 `screen` 表面。`main` 装页面：头部行、统计条带、标签页和活动视图，相隔 16px；`dock` 装打开中的确认条带和按键说明。每个处理器改变状态并调用 `render`；按键从循环进来。只渲染活动视图：标签页的 `select` 和 Tab/⇧Tab 改变 `view`，下一次渲染就把它换掉。

在 Tern 之外，`plain()` 把同一个视图按文本打印。

```tsx
import { connect, plain, span, type Key } from '@stencil-hq/tern';

type View = 'services' | 'deploys' | 'alerts' | 'config';
const VIEWS: View[] = ['services', 'deploys', 'alerts', 'config'];

const session = await connect({ app: 'deploys' });
if (!session) {
   console.log(plain(page(state).main));
   process.exit(0);
}
const surface = session.open({ mode: 'screen', title: 'Deploys', font: 'sans', closable: true });
const render = (): void => surface.render(page(state));

function page(s: State) {
   return {
      main: (
         <col gap="lg">
            <Head s={s} />
            <Overview s={s} />
            <tabs
               key="nav"
               active={s.view}
               items={[
                  { id: 'services', label: ['Services ', span(String(s.services.length), 'muted')] },
                  { id: 'deploys', label: ['Deploys ', span(String(s.deploys.length), 'muted')] },
                  { id: 'alerts', label: ['Alerts ', span(String(s.alerts.length), 'muted')] },
                  { id: 'config', label: 'Config' },
               ]}
               onSelect={ev => { s.view = ev.item as View; render(); }}
            />
            {s.view === 'services' && <Services s={s} />}
            {s.view === 'deploys' && <Deploys s={s} />}
            {s.view === 'alerts' && <Alerts s={s} />}
            {s.view === 'config' && <Config s={s} />}
         </col>
      ),
      dock: (
         <col>
            {s.confirm && <Confirm s={s} />}
            <Legend />
         </col>
      ),
   };
}

/** Applies one key; false quits. */
function onKey(k: Key): boolean {
   const s = state;
   if (k.name === 'tab' || k.name === '[' || k.name === ']') {
      const step = k.shift || k.name === '[' ? -1 : 1;
      s.view = VIEWS[(VIEWS.indexOf(s.view) + step + VIEWS.length) % VIEWS.length];
   } else if (k.name === 'escape' && s.confirm) s.confirm = null;
   else if (k.name === 'escape' || k.name === 'q') return false;
   else if (k.name === 'up' || k.name === 'k') move(s, -1);
   else if (k.name === 'down' || k.name === 'j') move(s, 1);
   else if (k.name === 'r') refresh();
   else viewKey(s, k); // p, l, ⇧R, b: the selected service's actions
   return true;
}

render();
for await (const input of session) {
   if (input.type === 'key' && !onKey(input.key)) break;
   render();
}
await session.close();
```

```lua
local ui = tern.ui
local VIEWS = { "services", "deploys", "alerts", "config" }
local VIEW = { services = services, deploys = deploys, alerts = alerts, config = config }

local function nav(state)
	return ui.node("tabs", { key = "nav", active = state.view, items = {
		{ id = "services", label = { ui.span("Services "), ui.span(tostring(#state.services), "muted") } },
		{ id = "deploys", label = { ui.span("Deploys "), ui.span(tostring(#state.deploys), "muted") } },
		{ id = "alerts", label = { ui.span("Alerts "), ui.span(tostring(#state.alerts), "muted") } },
		{ id = "config", label = "Config" },
	} })
end

tern.block.define("deploys", {
	font = "sans",
	init = function(cx, args, saved)
		return { view = "services", services = {}, deploys = {}, alerts = {}, selected = nil, filter = "all", loading = true }
	end,
	view = function(state, cx)
		local dock = { legend() }
		if state.confirm then
			table.insert(dock, 1, confirm_strip(state))
		end
		return {
			main = ui.node("col", { gap = "lg" }, { head(state), overview(state), nav(state), VIEW[state.view](state) }),
			dock = ui.col(dock),
		}
	end,
	key = function(state, key, cx)
		if key.name == "tab" or key.name == "[" or key.name == "]" then
			local step = (key.shift or key.name == "[") and -1 or 1
			local at = table.find(VIEWS, state.view) or 1
			state.view = VIEWS[(at - 1 + step) % #VIEWS + 1]
			return true
		end
		return on_key(state, key, cx)
	end,
	event = function(state, ev, cx)
		if ev.ev == "select" and ev.id == "main.nav" then
			state.view = ev.item
		else
			on_event(state, ev, cx)
		end
	end,
})
```

给每个视图的根自己的 key（`services`、`deploys`），这样切换会替换视图，而不是把一个补丁进另一个。

### 头部行

应用的名称用 `title` 标记，其后弱化地跟着它的身份事实；状态徽章和页面的全局控件在右边，`md`。

```tsx
function Head({ s }: { s: State }) {
   return (
      <row key="head" justify="between" align="center">
         <text key="title">
            <span s="title">Deploys</span>
            <span s="muted">{`   ${s.env} · ${s.region} · updated ${ago(s.updated)}`}</span>
         </text>
         <row key="end" gap="sm" align="center">
            {s.canary && <badge key="canary" tone="pending">Canary running</badge>}
            <badge key="link" tone={s.connected ? 'success' : 'error'}>{s.connected ? 'Connected' : 'Offline'}</badge>
            <button key="refresh" icon="repeat" keys={['r']} busy={s.refreshing} onClick={refresh}>Refresh</button>
         </row>
      </row>
   );
}
```

```lua
local function head(state)
	local status = {}
	if state.canary then
		status[#status + 1] = ui.badge("Canary running", "pending")
	end
	status[#status + 1] = state.connected and ui.badge("Connected", "success") or ui.badge("Offline", "error")
	status[#status + 1] = ui.button("Refresh", { key = "refresh", icon = "repeat", keys = { "r" }, busy = state.refreshing,
		actions = { click = "refresh" } })
	return ui.node("row", { key = "head", justify = "between", align = "center" }, {
		ui.text({ ui.span("Deploys", "title"),
			ui.span("   " .. state.env .. " · " .. state.region .. " · updated " .. ago(state.updated), "muted") }),
		ui.node("row", { key = "end", gap = "sm", align = "center" }, status),
	})
end
```

### 统计条带

页面所围绕的那几个数字，扁平地放在头部行之下的页面上：无卡片、无盒子；瓦片各取自己的宽度，之间有一条发丝线，变窄时换行。至多四块瓦片：更多数字放进瓦片的 `sub` 或视图里。`tone` 给需要关注的值上色；`sub` 说明是与什么相比。

```tsx
function Overview({ s }: { s: State }) {
   const canaries = s.services.filter(svc => svc.state === 'canary').map(svc => svc.name);
   return (
      <stats
         key="stats"
         items={[
            { label: 'Services', value: String(s.services.length), sub: `${count(s, 'degraded')} degraded · ${count(s, 'down')} down` },
            { label: 'Error rate', value: '0.42%', tone: 'warning', sub: 'last 15 min' },
            { label: 'p95 latency', value: '182 ms', sub: 'target 250 ms' },
            { label: 'Awaiting promotion', value: String(canaries.length), tone: 'pending', sub: canaries.join(', ') },
         ]}
      />
   );
}
```

```lua
local function overview(state)
	local canaries = names(state, "canary")
	return ui.node("stats", { key = "stats", items = {
		{ label = "Services", value = tostring(#state.services),
			sub = count(state, "degraded") .. " degraded · " .. count(state, "down") .. " down" },
		{ label = "Error rate", value = "0.42%", tone = "warning", sub = "last 15 min" },
		{ label = "p95 latency", value = "182 ms", sub = "target 250 ms" },
		{ label = "Awaiting promotion", value = tostring(#canaries), tone = "pending", sub = table.concat(canaries, ", ") },
	} })
end
```

### 一个视图：表格与详情

Services 视图：一条工具栏行（一条弱化描述、一个分段筛选器）、一张带一个 `grow` 列的全宽可选中表格，以及旁边选中服务的卡片。表格的 `select` 设置选择，`activate` 打开它，行菜单发送 `action`，以行作为 `item`。卡片持有屏幕上唯一一个 primary——Promote——放在它的头部，带它的 `p` 按键；它的其他动作在其事实之下，`sm`。行上不带按钮：canary 的 `pending` 圆点和状态词说明它在等待。

```tsx
const TONE = { live: 'success', degraded: 'warning', down: 'error', canary: 'pending' } as const;
const WORD = { live: 'muted', degraded: 'warning', down: 'error', canary: 'pending' } as const;

function ServicesView({ s }: { s: State }) {
   return (
      <row key="services" gap="lg" align="stretch">
         <col key="list" grow={1} basis={0}>
            <row key="bar" justify="between" align="center">
               <text key="about"><span s="muted">Canaries first, then by health</span></text>
               <tabs
                  key="filter"
                  variant="segmented"
                  active={s.filter}
                  items={[{ id: 'all', label: 'All' }, { id: 'attention', label: 'Needs attention' }]}
                  onSelect={ev => { s.filter = ev.item; render(); }}
               />
            </row>
            <table
               key="table"
               selectable
               selected={s.selected}
               empty="No service needs attention"
               cols={[
                  { id: 'name', head: 'Service', grow: 1, truncate: 'middle', priority: 9 },
                  { id: 'state', head: 'State', priority: 6 },
                  { id: 'version', head: 'Version', mono: true, priority: 2 },
                  { id: 'p95', head: 'p95', align: 'end', mono: true, priority: 8 },
                  { id: 'errors', head: 'Errors', align: 'end', mono: true, priority: 7 },
                  { id: 'trend', head: 'Latency', priority: 3 },
                  { id: 'deployed', head: 'Deployed', align: 'end', priority: 1 },
               ]}
               rows={shown(s).map(svc => ({
                  id: svc.name,
                  menu: ['logs', 'restart'],
                  cells: {
                     name: { text: svc.name, dot: TONE[svc.state] },
                     state: [{ t: svc.state, s: WORD[svc.state] }],
                     version: svc.version,
                     p95: `${svc.p95} ms`,
                     errors: svc.errors < 0.01 ? pct(svc.errors) : [{ t: pct(svc.errors), s: svc.state === 'down' ? 'error' : 'warning' }],
                     trend: { spark: { values: svc.latency } },
                     deployed: [{ t: ago(svc.deployedAt), s: 'muted' }],
                  },
               }))}
               onSelect={ev => { s.selected = ev.item; render(); }}
               onActivate={ev => openLogs(ev.item)}
               onAction={{ logs: ev => openLogs(ev.item), restart: ev => askRestart(ev.item) }}
            />
         </col>
         <Detail svc={s.services.find(svc => svc.name === s.selected)} />
      </row>
   );
}

function Detail({ svc }: { svc?: Service }) {
   if (!svc)
      return (
         <card key="detail" head="No service selected" min={{ w: '44ch' }} max={{ w: '56ch' }}>
            <text key="hint"><span s="muted">Select a service</span></text>
         </card>
      );
   return (
      <card
         key="detail"
         head={svc.name}
         meta={svc.version}
         min={{ w: '44ch' }}
         max={{ w: '56ch' }}
         end={
            svc.state === 'canary' && (
               <button variant="primary" size="sm" keys={['p']} onClick={() => promote(svc.name)}>Promote</button>
            )
         }
      >
         <kv
            key="facts"
            items={[
               { k: 'State', v: [{ t: svc.state, s: WORD[svc.state] }, { t: ` · ${svc.note}`, s: 'muted' }] },
               { k: 'Instances', v: [{ t: `${svc.ready}/${svc.instances}`, s: 'mono' }] },
               { k: 'p95', v: [{ t: `${svc.p95} ms`, s: 'mono' }, { t: `  ${svc.was.p95} ms on ${svc.was.version}`, s: 'muted' }] },
               { k: 'Errors', v: [{ t: pct(svc.errors), s: 'mono' }, { t: `  ${pct(svc.was.errors)} on ${svc.was.version}`, s: 'muted' }] },
               { k: 'Image', v: [{ t: svc.image, s: 'mono' }] },
               { k: 'Deployed by', v: [{ t: svc.deployedBy }, { t: ` · ${ago(svc.deployedAt)}`, s: 'muted' }] },
            ]}
         />
         <row key="actions" gap="sm">
            <button size="sm" keys={['l']} onClick={() => openLogs(svc.name)}>Logs</button>
            <button size="sm" keys={['shift', 'r']} onClick={() => askRestart(svc.name)}>Restart</button>
            <button variant="danger" size="sm" icon="history" keys={['b']} onClick={() => askRollback(svc.name)}>
               Roll back
            </button>
         </row>
      </card>
   );
}
```

```lua
local TONE = { live = "success", degraded = "warning", down = "error", canary = "pending" }
local WORD = { live = "muted", degraded = "warning", down = "error", canary = "pending" }

local function detail(state)
	local svc = find(state, state.selected)
	if not svc then
		return ui.card("No service selected", { ui.text({ ui.span("Select a service", "muted") }) },
			{ key = "detail", min = { w = "44ch" }, max = { w = "56ch" } })
	end
	local children, props = {}, { key = "detail", meta = svc.version, min = { w = "44ch" }, max = { w = "56ch" } }
	if svc.state == "canary" then
		children[#children + 1] = ui.button("Promote", { key = "end", variant = "primary", size = "sm", keys = { "p" },
			actions = { click = "promote" } })
		props["end"] = "main.services.detail.end"
	end
	children[#children + 1] = ui.kv({
		{ "State", { ui.span(svc.state, WORD[svc.state]), ui.span(" · " .. svc.note, "muted") } },
		{ "Instances", { ui.span(svc.ready .. "/" .. svc.instances, "mono") } },
		{ "p95", { ui.span(svc.p95 .. " ms", "mono"), ui.span("  " .. svc.was.p95 .. " ms on " .. svc.was.version, "muted") } },
		{ "Errors", { ui.span(pct(svc.errors), "mono"), ui.span("  " .. pct(svc.was.errors) .. " on " .. svc.was.version, "muted") } },
		{ "Image", { ui.span(svc.image, "mono") } },
		{ "Deployed by", { ui.span(svc.deployed_by), ui.span(" · " .. ago(svc.deployed_at), "muted") } },
	})
	children[#children + 1] = ui.node("row", { key = "actions", gap = "sm" }, {
		ui.button("Logs", { key = "logs", size = "sm", keys = { "l" }, actions = { click = "logs" } }),
		ui.button("Restart", { key = "restart", size = "sm", keys = { "shift", "r" }, actions = { click = "restart" } }),
		ui.button("Roll back", { key = "rollback", variant = "danger", size = "sm", icon = "history", keys = { "b" },
			actions = { click = "rollback" } }),
	})
	return ui.card(svc.name, children, props)
end

local function services(state)
	local rows = {}
	for i, svc in shown(state) do
		local errors = pct(svc.errors)
		if svc.errors >= 0.01 then
			errors = { ui.span(errors, svc.state == "down" and "error" or "warning") }
		end
		rows[i] = {
			id = svc.name,
			menu = { "logs", "restart" },
			cells = {
				name = { text = svc.name, dot = TONE[svc.state] },
				state = { ui.span(svc.state, WORD[svc.state]) },
				version = svc.version,
				p95 = svc.p95 .. " ms",
				errors = errors,
				trend = { spark = { values = svc.latency } },
				deployed = { ui.span(ago(svc.deployed_at), "muted") },
			},
		}
	end
	return ui.node("row", { key = "services", gap = "lg", align = "stretch" }, {
		ui.node("col", { key = "list", grow = 1, basis = 0 }, {
			ui.node("row", { key = "bar", justify = "between", align = "center" }, {
				ui.text({ ui.span("Canaries first, then by health", "muted") }),
				ui.node("tabs", { key = "filter", variant = "segmented", active = state.filter, items = {
					{ id = "all", label = "All" },
					{ id = "attention", label = "Needs attention" },
				} }),
			}),
			ui.node("table", {
				key = "table",
				selectable = true,
				selected = state.selected,
				empty = "No service needs attention",
				cols = {
					{ id = "name", head = "Service", grow = 1, truncate = "middle", priority = 9 },
					{ id = "state", head = "State", priority = 6 },
					{ id = "version", head = "Version", mono = true, priority = 2 },
					{ id = "p95", head = "p95", align = "end", mono = true, priority = 8 },
					{ id = "errors", head = "Errors", align = "end", mono = true, priority = 7 },
					{ id = "trend", head = "Latency", priority = 3 },
					{ id = "deployed", head = "Deployed", align = "end", priority = 1 },
				},
				rows = rows,
			}),
		}),
		detail(state),
	})
end

-- event(state, ev, cx): the table is main.services.list.table, the filter main.services.list.bar.filter
if ev.ev == "select" and ev.id == "main.services.list.table" then
	state.selected = ev.item
elseif ev.ev == "select" and ev.id == "main.services.list.bar.filter" then
	state.filter = ev.item
elseif ev.ev == "activate" or (ev.ev == "action" and ev.act == "logs") then
	open_logs(cx, ev.item or state.selected)
elseif ev.ev == "action" and ev.act == "promote" then
	promote_service(state, state.selected)
elseif ev.ev == "action" and ev.act == "restart" then
	ask_restart(state, ev.item or state.selected)
elseif ev.ev == "action" and ev.act == "rollback" then
	ask_rollback(state, state.selected)
end
```

`p`、`l`、⇧R 和 `b` 按键作用于选中的服务，正如它的卡片所显示的。没有选中时保留卡片，附一条弱化行（"Select a service"），这样布局不会跳动。持有自己列表的卡片（该服务最近的部署）显示其最后几行，从数据中切片，而长文本（一份报告、一段日志）整篇显示：卡片长高，页面滚动。

### 没有详情卡片时

每行只有一个动作的短列表可以省掉卡片：动作是一个 `sm` 按钮单元格。只有选中行的是 `primary`，带它的按键；其他能承受该动作的行得到 `default` 的，这样屏幕保持一个 primary，而且它跟随选择。

```tsx
act:
   svc.state !== 'canary'
      ? ''
      : svc.name === s.selected
        ? { button: { text: 'Promote', act: 'promote', variant: 'primary', keys: ['p'] } }
        : { button: { text: 'Promote', act: 'promote' } },
```

```lua
local promote = nil
if svc.state == "canary" then
	promote = { text = "Promote", act = "promote" }
	if svc.name == state.selected then
		promote.variant, promote.keys = "primary", { "p" }
	end
end
-- in the row's cells
act = promote and { button = promote } or "",
```

`act` 列取 `align: "end"`，不 `grow`。

### 按键说明

页面的按键放在 `dock` 里：一条带 `key` span 的弱化 `text`，按人伸手够它们的顺序排列。位于按钮上的按键也在那里显示。

```tsx
const LEGEND: [string[], string][] = [
   [['tab'], 'views'], [['up', 'down'], 'select'], [['p'], 'promote'], [['l'], 'logs'],
   [['shift+r'], 'restart'], [['b'], 'roll back'], [['r'], 'refresh'], [['q'], 'quit'],
];

function Legend() {
   return (
      <text key="keys">
         {LEGEND.flatMap(([keys, what]) => [...keys.map(k => span(k, 'key')), span(` ${what}  `, 'muted')])}
      </text>
   );
}
```

```lua
local LEGEND = {
	{ { "tab" }, "views" }, { { "up", "down" }, "select" }, { { "p" }, "promote" }, { { "l" }, "logs" },
	{ { "shift+r" }, "restart" }, { { "b" }, "roll back" }, { { "r" }, "refresh" }, { { "q" }, "quit" },
}

local function legend()
	local spans = {}
	for _, entry in LEGEND do
		for _, k in entry[1] do
			spans[#spans + 1] = ui.span(k, "key")
		end
		spans[#spans + 1] = ui.span(" " .. entry[2] .. "  ", "muted")
	end
	return ui.node("text", { key = "keys", spans = spans })
end
```

底部沿边要显示事实（分支、时钟）的程序改用一条 [        ](/notes/tern/elements/chrome/#status) 栏，按键提示放在一个 segment 里。

### 确认条带

破坏性动作就地询问：一张 error 色调的卡片，用一句话点名后果，Cancel 和动作本身放在其头部的 `end`。Cancel 是 `quiet`，带 `keys: ['esc']`；动作是 `danger`，带 `keys: ['enter']`：Escape 取消，Enter 确认。任何可撤销的事都用撤销代替确认。

有分量但不破坏性的动作（它会消耗配额或无法收回，比如对一次计分运行的 Approve）用同样方式询问，`tone="accent"` 加一个 `primary` 确认按钮。该条带打开期间，它的按钮就是屏幕上唯一一个 primary：把详情卡片（或行）的按钮画成 `default`，直到条带关闭。

```tsx
<card
   key="confirm"
   tone="error"
   icon="history"
   head={`Roll back ${s.confirm.service} to ${s.confirm.to}?`}
   end={
      <row gap="sm">
         <button variant="quiet" keys={['esc']} onClick={cancel}>Cancel</button>
         <button variant="danger" keys={['enter']} busy={s.rollingBack} onClick={rollBack}>Roll back</button>
      </row>
   }
>
   <text>
      <span s="muted">Traffic moves to </span>
      <span s="mono">{s.confirm.to}</span>
      <span s="muted"> at once; the current version keeps running for 10 minutes.</span>
   </text>
</card>
```

```lua
ui.card("Roll back " .. c.service .. " to " .. c.to .. "?", {
	ui.node("row", { key = "end", gap = "sm" }, {
		ui.button("Cancel", { key = "cancel", variant = "quiet", keys = { "esc" }, actions = { click = "cancel" } }),
		ui.button("Roll back", { key = "go", variant = "danger", keys = { "enter" }, busy = state.rolling_back,
			actions = { click = "rollback-confirm" } }),
	}),
	ui.text({ ui.span("Traffic moves to ", "muted"), ui.span(c.to, "mono"),
		ui.span(" at once; the current version keeps running for 10 minutes.", "muted") }),
}, { key = "confirm", tone = "error", icon = "history", ["end"] = "main.confirm.end" })
```

有分量的那种，TSX 里是：

```tsx
<card
   key="confirm"
   tone="accent"
   icon="check"
   head={`Approve ${s.ask.step} as a scored run?`}
   end={
      <row gap="sm">
         <button variant="quiet" keys={['esc']} onClick={cancel}>Cancel</button>
         <button variant="primary" keys={['enter']} onClick={approve}>Approve</button>
      </row>
   }
>
   <text><span s="muted">It uses 1 of today's 3 scored runs.</span></text>
</card>
```

把条带放进 `dock`，在按键说明之上，这样页面滚动时它仍在视野内。按钮放在 `foot` 里的模态 [         ](/notes/tern/elements/chrome/#overlay) 留给需要超过一句话的决策。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/guides-design-confirm.light.png" srcset="../figures/guides-design-confirm.light.png 2x" alt="一张带红色描边和 history 图标的卡片，询问 Roll back api-gateway to 2.3.0?，头部右侧有一个带 esc 键帽的 quiet Cancel 按钮和一个带 return 键帽的红色调 Roll back 按钮，其下是一句弱化的话，版本用 mono">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/guides-design-confirm.dark.png" srcset="../figures/guides-design-confirm.dark.png 2x" alt="一张带红色描边和 history 图标的卡片，询问 Roll back api-gateway to 2.3.0?，头部右侧有一个带 esc 键帽的 quiet Cancel 按钮和一个带 return 键帽的红色调 Roll back 按钮，其下是一句弱化的话，版本用 mono">
<figcaption>一条确认条带：后果一句话，danger 按钮着色而非填充。</figcaption>
</figure>

## 四种状态

逐一设计它们；没有哪个是事后补的。

| 状态 | 显示 | 不要 |
| --- | --- | --- |
| Loading | 页面未来的样子：一个形状与视图一致、放在其数据位置上的 [          ](/notes/tern/elements/motion/#skeleton)，或点名这项工作的 `shimmer` 或 `spinner`（"Fetching services…"） | 空窗格里的裸 spinner，"Loading…" |
| Empty | 表格的 `empty` 行，或在视图的位置放一个 [       ](/notes/tern/elements/layout/#empty)：缺什么、为什么，以及能修好它的那一个 `button` | 空框子、缺失的视图 |
| Error | 在视图的位置放一张 `tone: "error"` 的 `card`：头部说明什么失败了，工具自己的消息放在 `code` 里，外加一个 Retry `button` | 一条会滚走的红行、给持久失败用的 toast |
| Success | 变化本身：行的状态翻转，计数跳动。效果在视野之外时才用 `toast` | 对话框、一直留着的横幅 |

```tsx
function Services({ s }: { s: State }) {
   if (s.loading && s.services.length === 0) return <shimmer key="services">Fetching services…</shimmer>;
   if (s.error)
      return (
         <card key="services" icon="server" head="Couldn't fetch services" tone="error"
            end={<button icon="repeat" keys={['r']} onClick={refresh}>Retry</button>}>
            <code>{s.error}</code>
         </card>
      );
   return <ServicesView s={s} />;
}
```

```lua
local function services_state(state)
	if state.loading and #state.services == 0 then
		return ui.node("shimmer", { key = "services", text = "Fetching services…" })
	end
	if state.error then
		return ui.card("Couldn't fetch services", {
			ui.button("Retry", { key = "end", icon = "repeat", keys = { "r" }, actions = { click = "refresh" } }),
			ui.code(state.error),
		}, { key = "services", icon = "server", tone = "error", ["end"] = "main.services.end" })
	end
	return services(state)
end
```

在各个状态之间保持视图的 key 不变，这样内容变化时它待在原地。头部行、统计和标签页始终绘制。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/guides-design-states.light.png" srcset="../figures/guides-design-states.light.png 2x" alt="Services 视图在带标注的规则之下的三种状态：Loading，表格位置上一行闪烁的 Fetching services…；Empty，工具栏的分段筛选器中 Needs attention 处于激活，覆盖表格的头部，以及居中的弱化行 No service needs attention；Error，一张带红色描边、标题为 Couldn't fetch services 的卡片，装着 mono 的工具错误，头部有一个带 R 键帽的 Retry 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/guides-design-states.dark.png" srcset="../figures/guides-design-states.dark.png 2x" alt="Services 视图在带标注的规则之下的三种状态：Loading，表格位置上一行闪烁的 Fetching services…；Empty，工具栏的分段筛选器中 Needs attention 处于激活，覆盖表格的头部，以及居中的弱化行 No service needs attention；Error，一张带红色描边、标题为 Couldn't fetch services 的卡片，装着 mono 的工具错误，头部有一个带 R 键帽的 Retry 按钮">
<figcaption>Loading、empty 和 error，在 Services 视图的位置上。</figcaption>
</figure>

## 键盘

指针能触达的每个动作，按键也能触达，而且按键会显示。

- 按键归你的程序：它们到达块的 `key` 处理器或 TSP 程序的输入，绝不到达节点。`button` 永不取得焦点，所以点它之后按键还在你手里。
- 在每个动作所在之处显示它的按键：按钮上的 `keys`，以及 `dock` 按键说明里的页面按键（一条带 `key` span 的弱化 `text`，或一个 `status` segment）。
- 用惯常的那些：Tab 和 ⇧Tab（或 `[` 和 `]`）切换视图，↑/↓ 和 j/k 移动选择，Enter 打开它，`r` 刷新，`/` 筛选，⌘Enter 提交。
- Escape 一次退出一层：先是确认条带，然后是筛选或搜索，然后是打开的详情。选择不是一层，所以 Escape 不清除它。没有可退的了，Escape 和 `q` 退出全屏应用。
- 用按键移动选择会改变 `selected`；表格把它滚动进视野。不要给一天发生一百次的事情加动画。

## 指针

Tern 在视图中一切可点击之物上显示指向手：按钮、可选中行、标签页、列表项、可折叠头部、链接、带 `click` 动作的节点，以及 `el` 的标签、复选框和单选钮。禁用和忙碌的控件显示箭头（[         ](/notes/tern/styles/#on-node-elements)）。绝不要自己设 `cursor`：一行带 `cursor: pointer` 而旁边的按钮没有，正是这些类型要避免的不一致。

## 什么时候写 CSS

很少。先伸手拿一个 prop：`tone`、span 标记、`gap`、`grow`、`min`/`max`、`variant`、`size`、`mono`、`align`。当某个东西确实没有 prop 时：

- 把每条规则限定到你的表面（`[data-surface='plugin.<plugin>.<block>']`）或你自己的 `role` 上；
- 用令牌上色：表面 `--bg-1`…`--bg-6`，洗色 `--fill-1`…`--fill-4`，文字 `--t1`…`--t4`，线 `--l1`…`--l4`，各色相经其角色（`--accent-ink`、`--ok-tint`、`--bad-fill` 等）和 `--tc`，绝不用 hex 值或 `#fff`；
- 发丝线是 `box-shadow: inset 0 0 0 1px var(--l2)`，不是 border；
- 不要重新设 Tern 的类型的样式、不要设 `cursor`，也不要从零为 `button` 和 `table` 元素设样式：它们的默认值已经匹配。

作用域和钩子见 [Styling Views](/notes/tern/styles/)。

## 反模式

这些来自用本文档早期版本构建的真实仪表盘。每一个都靠结构和 props 修复，而不是靠更多 CSS。

**卡片套卡片。** 一张里面装有 `stats` 井的头部卡片，或一张持有自己卡片的面板卡片：圈里套圈，每一层 padding 都在吃宽度。

```tsx
<card key="head" head="Arena">
   <stats key="stats" items={tiles} />
   <card key="lanes" head="Lanes"><table key="t" … /></card>
</card>
```

改后：头部行和统计条带直接放在 `main` 里，表格直接放在它的视图里；一张卡片装一个对象，且不装任何卡片状的东西。

**把仪表盘做成卡片网格。** 一个带 `wrap` 的 `row` 装六张卡片，每张带 `grow` 和一个 `min.w`，每张高度不同：边缘永远对不齐，视线来回折。改后：一条 `tabs` 条带，每个标签一个全宽视图，只有主从对并排。

**迷你走势图或数字列上的 `grow`。** `{ id: 'trend', grow: 1 }` 把表格撑开：多余宽度落在名字和它们的数字之间，走势图留下一段空隙。改后：只有名称列 `grow: 1`；数字 `align: "end"` 加 `mono`。

**把页面头部做成装下一切的卡片。** 第一张卡片装着名称、一行事实、徽章、一个统计井和一个 Refresh 按钮，页面顶部立刻显得又重又半空。改后：头部行（`title` 标记、弱化元信息、徽章和 Refresh 在右边）及其下的统计条带，都直接在页面上。

**所有面板同时显示。** Lanes、workers、steps、checks 和 models 堆叠或并排，每个被挤成几行。改后：带计数的标签页（`Steps 1,240`），只显示活动视图，Tab/⇧Tab 切换，以及说明这一点的一条按键说明。

**一份手制表格、按钮和颜色的样式表。** 七十行 CSS 重建这些类型画的东西，其中字面量 `#fff` 在主题中出问题，而且指针光标只在行上：

```css
.g { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.g th { text-align: left; font-weight: 400; color: var(--sf-c-muted); padding: 1px 6px; … }
.g tr.pick { cursor: pointer; }
.g tr.pick:hover td { background: var(--l1); }
.g tr.sel td { background: rgb(from var(--sf-c-accent) r g b / 14%); }
.ok { color: var(--sf-c-success); }
.warn { color: var(--sf-c-warning); }
.bad { color: var(--sf-c-error); }
button.btn { padding: 0 9px; margin-left: 6px; border-radius: 5px; background: var(--l1); … }
.g td button.btn { padding: 0 6px; line-height: 1.2; }
button.btn.go { background: var(--accent-fill); color: #fff; box-shadow: none; }
```

改后：没有样式表。`selectable` 和 `selected` 给出悬停、手形和选择；色调和 span 标记给出颜色；`button` 类型和按钮单元格给出按钮。

**一个带单元格内 accent 板块的 `html.table` 仪表盘。** 行是带 `onClick` 的 `html.tr`，迷你走势图嵌在 `td` 里，颜色靠类名，还有一个塞进行里的 accent 填充 `html.button`：

```tsx
<card key="lanes" head={[{ t: 'Lanes', s: 'strong' }, { t: '  1-5 select', s: 'dim' }]}>
   <html.table key="t" class="g">
      <html.tr key="h">
         <html.th key="a">Lane</html.th>
         <html.th key="b" class="n">Our best</html.th>
         <html.th key="c">Trend</html.th>
         <html.th key="f" class="n">Gap</html.th>
         <html.th key="i">Awaiting approval</html.th>
      </html.tr>
      {lanes.map(lane => (
         <html.tr key={lane.id} class={lane.id === m.lane ? 'pick sel' : 'pick'} onClick={() => selectLane(lane.id)}>
            <html.td key="lane" class="lane">{lane.name}</html.td>
            <html.td key="best" class="n"><html.span key="x" class="b">{x3(lane.best)}</html.span></html.td>
            <html.td key="trend" class="trend"><chart key="c" kind="spark" token="success" series={lane.series} /></html.td>
            <html.td key="gap" class={`n ${lane.gap < 0.1 ? 'warn' : 'bad'}`}>{pct(lane.gap)}</html.td>
            <html.td key="aw">
               {lane.awaiting ? <html.button key="b" class="btn go" onClick={() => askApprove(lane.id)}>Approve</html.button> : null}
            </html.td>
         </html.tr>
      ))}
   </html.table>
</card>
```

改后：页面结构。一条头部行和一条统计条带；Lanes、Steps 及其余的标签页；在 Lanes 视图里，一张自行定尺寸、选中、复制并隐藏列的全宽表格，只有 lane 的名称 `grow`，旁边是选中 lane 的卡片。卡片持有屏幕上唯一一个 primary——Approve——放在它的头部，带它的 `a` 按键；行上不带按钮，等待的步骤显示在 `pending` 圆点之后的文字单元格中。

```tsx
<row key="lanes" gap="lg" align="stretch">
   <col key="list" grow={1} basis={0}>
      <table
         key="table"
         selectable
         selected={m.lane}
         cols={[
            { id: 'lane', head: 'Lane', grow: 1, priority: 9 },
            { id: 'best', head: 'Our best', align: 'end', mono: true, priority: 8 },
            { id: 'trend', head: 'Trend', priority: 2 },
            { id: 'gap', head: 'Gap', align: 'end', mono: true, priority: 7 },
            { id: 'awaiting', head: 'Awaiting', priority: 6 },
         ]}
         rows={lanes.map(lane => ({
            id: lane.id,
            cells: {
               lane: lane.name,
               best: x3(lane.best),
               trend: { spark: { values: lane.series, tone: 'success' } },
               gap: [{ t: pct(lane.gap), s: lane.gap < 0.1 ? 'warning' : 'error' }],
               awaiting: lane.awaiting ? { text: lane.awaiting, dot: 'pending' } : '',
            },
         }))}
         onSelect={ev => selectLane(ev.item)}
      />
   </col>
   <card
      key="detail"
      head={sel.name}
      meta={`lane ${sel.n}`}
      min={{ w: '44ch' }}
      max={{ w: '56ch' }}
      end={
         sel.awaiting && (
            <button variant="primary" size="sm" keys={['a']} onClick={() => askApprove(sel.awaiting)}>
               {`Approve ${sel.awaiting}`}
            </button>
         )
      }
   >
      <kv
         key="facts"
         items={[
            { k: 'Our best', v: [{ t: x3(sel.best), s: 'mono' }, { t: `  CI ${ci(sel)}`, s: 'muted' }] },
            { k: 'Leader', v: [{ t: x3(sel.leader), s: 'mono' }] },
            { k: 'Gap', v: [{ t: `${pct(sel.gap)} to match`, s: 'error' }] },
            { k: 'Awaiting', v: sel.awaiting ? [{ t: sel.awaiting, s: 'pending' }] : [{ t: 'nothing', s: 'muted' }] },
         ]}
      />
   </card>
</row>
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/guides-design-before.light.png" srcset="../figures/guides-design-before.light.png 2x" alt="改前：一张 mono、手工设样式的表格，padding 不均，选择很淡，文字着色，单元格里挤着一块 accent 填充的 Approve 按钮">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/guides-design-before.dark.png" srcset="../figures/guides-design-before.dark.png 2x" alt="改前：一张 mono、手工设样式的表格，padding 不均，选择很淡，文字着色，单元格里挤着一块 accent 填充的 Approve 按钮">
<figcaption>改前：<code>html.table</code>、一张样式表，以及处处等宽。</figcaption>
</figure>

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/guides-design-after.light.png" srcset="../figures/guides-design-after.light.png 2x" alt="改后：一个以 sans 呈现的 Kernel arena 页面：标题及弱化的地址与运行时长，右侧是 Live judge 和 Connected 徽章，一条扁平的四格统计条带（紫色的 Awaiting approval 1、红色的 Checks left 0/100、GPU queue、Cost），下划线式标签页 Lanes、Steps 1,240、Checks 和 Models，以及一张四条 lane 的全宽表格，mono 数字右对齐，带走势图和着色的差距，选中的 softmax 行在一个紫色圆点后显示它等待的 step-41；旁边是一张 softmax 卡片，头部有带 A 键帽的渐变 Approve step-41 按钮，其下是键值事实；底部沿边是一条按键说明">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/guides-design-after.dark.png" srcset="../figures/guides-design-after.dark.png 2x" alt="改后：一个以 sans 呈现的 Kernel arena 页面：标题及弱化的地址与运行时长，右侧是 Live judge 和 Connected 徽章，一条扁平的四格统计条带（紫色的 Awaiting approval 1、红色的 Checks left 0/100、GPU queue、Cost），下划线式标签页 Lanes、Steps 1,240、Checks 和 Models，以及一张四条 lane 的全宽表格，mono 数字右对齐，带走势图和着色的差距，选中的 softmax 行在一个紫色圆点后显示它等待的 step-41；旁边是一张 softmax 卡片，头部有带 A 键帽的渐变 Approve step-41 按钮，其下是键值事实；底部沿边是一条按键说明">
<figcaption>改后：同样的数据作为一个页面：头部行、统计条带、标签页，以及选中 lane 卡片旁的表格。</figcaption>
</figure>

**事实串成长文。** 一行由 `muted` 标签和值组成的头部（`tokens 1.2M in / 340k out · cost ≈ $4.10`）把数字塞在眼睛找不到的地方。改后：头部行把身份事实（arena URL、运行时长）弱化地跟在标题之后，状态事实（live 还是 dry 判官、连接）作为徽章放在其右，然后一条至多四块瓦片的 `stats` 条带，单位和其余放在 `sub`。

**处处等宽。** 表面打开时没带 `font`，于是标签、头部和散文读起来像终端输出。改后：`font: "sans"`，而对标识符加 `mono: true` 或 `mono` 标记（等宽数字）。

**手制颜色。** `--sf-c-*` 变量上的 `.ok`、`.warn`、`.bad` 和 `.acc` 类。改后：`success`、`warning`、`error` 和 `accent` span 标记，或节点上的一个 `tone`。

**行上是指针，按钮上是箭头。** 只有 `tr.pick` 上有 `cursor: pointer`。改后：什么都不设；Tern 在一切可点击之物上显示手形。

## 发布前检查清单

发布一个视图之前，检查：

- [ ] 应用以 `font: "sans"` 打开；id、版本、路径、大小和时间用等宽数字（`mono` 列、`mono`/`path` 标记）；`kv` 和文字里的数字用 `mono`，而不是 `num`。
- [ ] 页面自上而下阅读：一条头部行（`title` 标记里的名称、弱化元信息、徽章和全局控件在右边），然后至多四块 `stats` 瓦片，然后当面板多于两个时是标签页。
- [ ] 没有卡片装着表格、`stats` 条带或另一张卡片；卡片是对象（选中项、确认条带、错误）。
- [ ] 一次显示一个视图，全宽；只有主从并排，卡片 44–56ch。
- [ ] 没有 `html.table` 装数据；表单之外没有 `html.button`；没有样式表重建类型。
- [ ] 没有 hex 颜色、没有你自己的颜色类、没有 `cursor`。
- [ ] 屏幕上至多一个 `primary` 按钮：在详情卡片的头部，或没有卡片时在选中行上（带它的按键），其余每行 `default`。
- [ ] 每张表格恰好一个 `grow` 列，即其主文本（网格：每个值列 `grow: 1`，行标签列不给）；数字是 `align: "end"` 加 `mono` 并带单位；`grow` 列的 `priority` 最高，迷你走势图和次要列最低。
- [ ] 破坏性动作在 error 色调的确认条带里询问，配一个 `danger` 按钮；有分量的在 accent 色调条带里，配一个 `primary`；Cancel 是 `quiet` 带 `esc`，确认带 `enter`，两者都放在条带的 `end`。
- [ ] 行、表格和详情卡片里的按钮是 `sm`；头部行、栏和确认条带里的按钮是 `md`。
- [ ] 每张卡片有 `head`、有帮助时的 `icon`、`meta` 里的事实，以及 `end` 里的动作和状态徽章。
- [ ] 状态取各自的色调：等待 `pending`，工作中 `accent`（第二个进行中状态 `info`），健康 `success`，降级 `warning`，失败 `error`，空闲 `muted`。
- [ ] 表格里的时长是文字，随变化重新渲染。
- [ ] 长路径在中间截断，完整值放进 `title`。
- [ ] 颜色只出现在表示状态之处：圆点、徽章、词。
- [ ] Loading、empty、error 和 success 各自看起来都经过设计。
- [ ] 每个动作有按键、按键有效，且 `keys` 或按键说明显示它；Tab 和 ⇧Tab 切换视图。
- [ ] Escape 一次退出一层（条带、筛选、打开的详情；不是选择），没有可退时用 `q` 退出。
- [ ] 亮色和暗色主题都读得清；80 列下没有东西被裁切。
- [ ] 在 Tern 之外，程序打印一份读得通的纯文本回退（或传入你自己的 `fallback`）。

## 相关页面

- [Elements](/notes/tern/elements/)：每个类型、prop 和事件。
- [Building Views](/notes/tern/guides/views/) 和 [Blocks](/notes/tern/guides/blocks/)：插件里的视图。
- [Surface Protocol](/notes/tern/protocol/) 和 [SDKs](/notes/tern/protocol/sdks/)：来自程序的视图。
- [Styling Views](/notes/tern/styles/)：prop 不够用的时候。
