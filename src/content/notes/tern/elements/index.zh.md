---
title: "元素"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements"
published: true
---

视图是节点的树，每个节点都有一个种类（kind）：`text`、`card`、`table`、`el` 等等。
Tern 对每个种类做原生绘制：为节点布局、按主题着色、加动画并保存其视图状态，而
你的代码只声明屏幕上有什么。本书的这一部分记录每个种类：它的 props、行为方式、
发出的事件，以及样式表可以定位的元素和类。

**构建视图之前，先读[设计视图](/notes/tern/guides/design/)：**
该选哪个种类、应用用 sans 字体、按钮、可选择的表格、面板头部、四种状态，以及
哪些事不该做。遵循它的视图无需 CSS 就长得像 Tern 自己的界面。

```lua
type Node = {
	k: string,               -- the kind
	p: { [string]: any }?,   -- props
	c: { Node }?,            -- children
}
```

`tern.ui` 为常见种类提供了构建器（见 [UI 构建器](/notes/tern/reference/ui/)），
而 `tern.ui.node(kind, props, children)` 可构建任何种类：

```lua
local ui = tern.ui
ui.col({
	ui.card("Deploy", {
		ui.kv({ { "service", "api-gateway" }, { "region", "eu-west-1" } }),
		ui.progress(0.4, "uploading"),
	}),
	ui.row({
		ui.badge("v2.3.1", "accent"),
		ui.node("icon", { name = "success", tone = "success" }),
		ui.node("kbd", { keys = { "cmd", "K" } }),
		ui.node("spinner", { style = "dots", label = { ui.span("Waiting for CI", "muted") } }),
	}),
	ui.rule("log"),
	ui.code('fn main() {\n    println!("deployed");\n}', "rust"),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-index-overview.light.png" srcset="../figures/elements-index-overview.light.png 2x" alt="一张 Deploy 卡片，内含键值列表和进度条；一行中有一个强调色 badge、绿色对勾图标、⌘ K 键帽和一个圆点 spinner；还有一条带标签的分隔线和一个高亮的 Rust 片段">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-index-overview.dark.png" srcset="../figures/elements-index-overview.dark.png 2x" alt="一张 Deploy 卡片，内含键值列表和进度条；一行中有一个强调色 badge、绿色对勾图标、⌘ K 键帽和一个圆点 spinner；还有一条带标签的分隔线和一个高亮的 Rust 片段">
<figcaption>一次构建器调用得到十一个种类：col、card、kv、progress、row、badge、icon、kbd、spinner、rule 和 code。</figcaption>
</figure>

视图如何上屏、block 节点 id 与 key 如何工作、事件如何回传，见
[构建视图](/notes/tern/guides/views/)和[块](/notes/tern/guides/blocks/)。非插件的程序通过
[Surface 协议](/notes/tern/protocol/)发送相同的节点。如何为这些页面所描述的内容
写样式，见[样式化视图](/notes/tern/styles/)。

## 所有种类

| 种类 | 页面 | 构建器 | 子节点 | 绘制内容 |
| --- | --- | --- | --- | --- |
| `col` | [布局](/notes/tern/elements/layout/#col) | `col`、`lines` | 依次排列 | 垂直堆叠 |
| `row` | [布局](/notes/tern/elements/layout/#row) | `row` | 依次排列 | 水平 flex 行 |
| `card` | [布局](/notes/tern/elements/layout/#card) | `card`、`diagnostic` | 由 card 决定位置 | 面板：带图标、meta 与控件的头部叠在主体之上，可折叠 |
| `section` | [布局](/notes/tern/elements/layout/#section) | `section` | 由 section 决定位置 | 更轻量的展开分组，无描边环 |
| `rule` | [布局](/notes/tern/elements/layout/#rule) | `rule` | `end` 子节点，由 rule 决定位置 | 分隔细线、备注行，或固定在记录流中的标记（检查点、加入、压缩） |
| `spacer` | [布局](/notes/tern/elements/layout/#spacer) | `node` | 无 | 垂直留白 |
| `split` | [布局](/notes/tern/elements/layout/#split) | `node` | 各窗格，依次 | 并排或堆叠的窗格，用户拖动它们之间的手柄来调整大小 |
| `scroll` | [布局](/notes/tern/elements/layout/#scroll) | `node` | 依次排列 | 在自身边界内滚动其子节点的盒子，可选保持贴在末尾（日志、聊天） |
| `empty` | [布局](/notes/tern/elements/layout/#empty) | `node` | 其操作，依次 | 空状态：图标、标题、一行浅色说明文字，以及填充它的操作 |
| `text` | [文本与代码](/notes/tern/elements/text/#text) | `text`、`overflow` | 无 | 样式化的 span，可换行或截断，可选标注其来源 |
| `md` | [文本与代码](/notes/tern/elements/text/#md) | `md` | 无 | Markdown |
| `doc` | [文本与代码](/notes/tern/elements/text/#doc) | `node` | 无 | 用户阅读、就地编辑并在页边批注的 Markdown 文档 |
| `code` | [文本与代码](/notes/tern/elements/text/#code) | `code` | 无 | 高亮代码，可选行号 |
| `shell` | [文本与代码](/notes/tern/elements/text/#shell) | `node` | 无 | 带实时执行轨迹的 shell 命令：语句重排，每条都带状态、退出码与耗时 |
| `diff` | [文本与代码](/notes/tern/elements/text/#diff) | `diff` | 无 | 统一或分栏 diff |
| `ansi` | [文本与代码](/notes/tern/elements/text/#ansi) | `ansi` | 无 | 喂入转义序列的小型终端 |
| `rows` | [文本与代码](/notes/tern/elements/text/#rows) | `node` | 无 | 预渲染的 ANSI 行（迁移回退） |
| `math` | [文本与代码](/notes/tern/elements/text/#math) | `node` | 无 | TeX 数学公式 |
| `kv` | [数据](/notes/tern/elements/data/#kv) | `kv` | 无 | 对齐的键值列表 |
| `stats` | [数据](/notes/tern/elements/data/#stats) | `stats` | 无 | 一条平铺的统计磁贴条：标签、数值、副行 |
| `table` | [数据](/notes/tern/elements/data/#table) | `table` | 无 | 表格：列可按优先级隐藏，表头可排序，行可单选或多选并带选择条，单元格支持文本、徽章、按钮、迷你图与量表 |
| `tree` | [数据](/notes/tern/elements/data/#tree) | `tree`、`parse.json_tree` | 无 | 可展开的树 |
| `json` | [数据](/notes/tern/elements/data/#json) | `node` | 无 | 以可折叠树呈现的 JSON 值 |
| `badge` | [数据](/notes/tern/elements/data/#badge) | `badge` | 无 | 胶囊徽章 |
| `kbd` | [数据](/notes/tern/elements/data/#kbd) | `node` | 无 | 键帽 |
| `icon` | [数据](/notes/tern/elements/data/#icon) | `node` | 无 | 具名图标 |
| `avatar` | [数据](/notes/tern/elements/data/#avatar) | `node` | 无 | 人物、机器人或服务商的标识：种子渐变底上的首字母、着色方圆角磁贴、图标或图片，带状态点 |
| `avatars` | [数据](/notes/tern/elements/data/#avatars) | `node` | 无 | 头像的重叠堆叠，带 `+N` 溢出徽标和浅色标签 |
| `image` | [数据](/notes/tern/elements/data/#image) | `node` | 覆盖在图片上 | 来自 blob 的图片（动画会播放） |
| `media` | [数据](/notes/tern/elements/data/#media) | `node` | 无 | Tern 媒体查看器中按路径（或 git 版本）呈现的文件 |
| `web` | [数据](/notes/tern/elements/data/#web) | `node` | 无 | 记录流中按地址呈现的实时网页 |
| `carousel` | [数据](/notes/tern/elements/data/#carousel) | `node` | 各幻灯片，一次显示一张 | 在横向滑动轨道上的幻灯片：带预览与计数器、箭头与圆点，或胶片条样式 |
| `attachment` | [数据](/notes/tern/elements/data/#attachment) | `node` | 无 | 文件芯片、缩略图磁贴或输入区药丸，带上传进度、错误与操作 |
| `list` | [列表、菜单与导航](/notes/tern/elements/lists/#list) | `list` | 其 `item` | 可选择的列表 |
| `item` | [列表、菜单与导航](/notes/tern/elements/lists/#item) | `list` | 放在 label 的位置 | 一行列表项 |
| `tabs` | [列表、菜单与导航](/notes/tern/elements/lists/#tabs) | `node` | 无 | 标签条，下划线式或分段式 |
| `picker` | [列表、菜单与导航](/notes/tern/elements/lists/#picker) | `node` | 预览 | 可搜索的选择面板 |
| `menu` | [列表、菜单与导航](/notes/tern/elements/lists/#menu) | `node` | 无 | 打开命令下拉菜单的按钮：图标、按键、勾选、单选组、子菜单、两行富行 |
| `menubar` | [列表、菜单与导航](/notes/tern/elements/lists/#menubar) | `node` | 无 | 一排菜单标题，各自在其下方打开菜单：安静条状或悬浮玻璃药丸 |
| `nav` | [列表、菜单与导航](/notes/tern/elements/lists/#nav) | `node` | 无 | 导航药丸或链接；带子项的条目会打开菜单或富面板 |
| `breadcrumb` | [列表、菜单与导航](/notes/tern/elements/lists/#breadcrumb) | `node` | 无 | 从根到当前位置的路径：带图标的 V 形碎屑，或路径形式；过长的中段折叠为 "…" 菜单 |
| `pager` | [列表、菜单与导航](/notes/tern/elements/lists/#pager) | `node` | 无 | 分页：带箭头的范围、数字页码或"加载更多"行 |
| `spinner` | [进度与动效](/notes/tern/elements/motion/#spinner) | `node` | 无 | 活动指示器 |
| `shimmer` | [进度与动效](/notes/tern/elements/motion/#shimmer) | `node` | 无 | 微光闪烁的标签 |
| `skeleton` | [进度与动效](/notes/tern/elements/motion/#skeleton) | `node` | 无 | 内容尚在加载时的占位形状（线条、头像、行、磁贴或块） |
| `elapsed` | [进度与动效](/notes/tern/elements/motion/#elapsed) | `node` | 无 | 实时计时器 |
| `rate` | [进度与动效](/notes/tern/elements/motion/#rate) | `node` | 无 | 在更新间平滑过渡的数字 |
| `progress` | [进度与动效](/notes/tern/elements/motion/#progress) | `progress` | 无 | 进度条 |
| `meter` | [进度与动效](/notes/tern/elements/motion/#meter) | `meter`、`test_summary` | 无 | 以条、环或网格呈现的数值 |
| `chart` | [进度与动效](/notes/tern/elements/motion/#chart) | `bars`、`spark` | 无 | 柱状图、迷你图、热力图、随时间变化的折线或面积图（单系列或多系列），或占比环形图 |
| `effort` | [进度与动效](/notes/tern/elements/motion/#effort) | `node` | 无 | 思考强度标志 |
| `editor` | [输入与按钮](/notes/tern/elements/input/#editor) | `node` | 无 | 带光标的多行文本框 |
| `input` | [输入与按钮](/notes/tern/elements/input/#input) | `node` | 无 | 单行文本框，朴素或带框，可带图标、键帽、清除 ×、内嵌槽、按钮和步进器 |
| `button` | [输入与按钮](/notes/tern/elements/input/#button) | `button` | 无 | 按钮：标签、图标、键帽、样式变体与尺寸 |
| `buttons` | [输入与按钮](/notes/tern/elements/input/#buttons) | `node` | `button` 节点 | 画成一个控件的多个按钮：拼接式、分裂式或工具栏槽 |
| `select` | [输入与按钮](/notes/tern/elements/input/#select) | `node` | 无 | 从菜单中选择的值：字段式、安静触发器，或可搜索的组合框 |
| `switch` | [输入与按钮](/notes/tern/elements/input/#switch) | `node` | 无 | 开关设置：设置行、紧凑列表开关，或 Off \| On 分段 |
| `slider` | [输入与按钮](/notes/tern/elements/input/#slider) | `node` | 无 | 沿轨道拖动的值或范围 |
| `otp` | [输入与按钮](/notes/tern/elements/input/#otp) | `node` | 无 | 一次性验证码，每字符一格：分格、连接单框或下划线 |
| `calendar` | [输入与按钮](/notes/tern/elements/input/#calendar) | `node` | 无 | 月历网格，或周条旁的预设，用于选择日期或范围 |
| `date` | [输入与按钮](/notes/tern/elements/input/#date) | `node` | 无 | 日期字段，在其下方展开月历 |
| `field` | [输入与按钮](/notes/tern/elements/input/#field) | `node` | 其控件，依次 | 带标签的表单行：标签、控件、帮助或错误 |
| `status` | [状态条、提示与浮层](/notes/tern/elements/chrome/#status) | `node` | 其 `seg` | 状态条 |
| `seg` | [状态条、提示与浮层](/notes/tern/elements/chrome/#seg) | `node` | 依次，位于其图标与文本之间 | 状态条分段 |
| `toast` | [状态条、提示与浮层](/notes/tern/elements/chrome/#toast) | `node` | 无 | 瞬时通知 |
| `overlay` | [状态条、提示与浮层](/notes/tern/elements/chrome/#overlay) | `node` | 由 overlay 决定位置 | `layer` 区域中的浮动面板、对话框、边缘面板或底部抽屉，带头部与底栏 |
| `tool` | [代理、聊天与任务种类](/notes/tern/elements/work/#tool) | `node` | 由 tool 决定位置 | 一次编码代理的工具调用，或一次等待批准的调用 |
| `agent` | [代理、聊天与任务种类](/notes/tern/elements/work/#agent) | `node` | 由 agent 决定位置 | 一行子代理 |
| `trace` | [代理、聊天与任务种类](/notes/tern/elements/work/#trace) | `node` | 键名对应到行：置于该行之下；其余：主体 | 代理的步骤、思维链、带来源的推理块 |
| `checklist` | [代理、聊天与任务种类](/notes/tern/elements/work/#checklist) | `node` | 无 | 待办清单 |
| `message` | [代理、聊天与任务种类](/notes/tern/elements/work/#message) | `node` | `avatar` 子节点放头像槽，其余作为正文 | 一条聊天消息：作者、时间、头像、正文、表情回应、悬停操作与状态行 |
| `suggestions` | [代理、聊天与任务种类](/notes/tern/elements/work/#suggestions) | `node` | 无 | 以芯片、编号行或小卡片呈现的建议提示语；点击随条目发送 `activate` |
| `questions` | [代理、聊天与任务种类](/notes/tern/elements/work/#questions) | `node` | 其问题的 `input`，键为 `<id>.other` | 问卷：分步、内联芯片或可折叠列表 |
| `stacktrace` | [代理、聊天与任务种类](/notes/tern/elements/work/#stacktrace) | `node` | 无 | 错误及其栈帧：应用帧高亮、库帧折叠，帧处展示代码 |
| `block` | [代理、聊天与任务种类](/notes/tern/elements/work/#block) | Tern 自有 | 由 block 决定位置 | shell 命令的输出及其透镜视图 |
| `prefs` | [代理、聊天与任务种类](/notes/tern/elements/work/#prefs) | `node` | 按角色决定位置 | 设置页或设置面板 |
| `el` | [HTML 元素](/notes/tern/elements/el/) | `el` | 依次排列（`input` 和 `hr` 除外） | 普通 HTML 元素，或复选框/单选框 |

"依次排列"指 Tern 在节点内部把子节点一个接一个地绘制。"由…决定位置"指该种类
自行决定每个子节点放在哪，比如 card 把它的头部子节点放进头部行。标记为"无"的
种类，其子节点会被忽略。

文本类种类（`text`、`md`、`code`、`ansi`、`math`、`editor`、`input`、
`shimmer`、`el`）把文本保存在 `text` prop 里。在 block 视图中，按后缀增长的
`text` prop 会以追加方式发送给窗口，因此流式输出长内容只耗费新增字节（见
[Host API](/notes/tern/reference/api-host/#view-model)）。

## 所有节点都接受的 props

除种类自身的 props 外，以下 props 对所有种类都生效。

| Prop | 类型 | 效果 |
| --- | --- | --- |
| `key` | string | 在 block 视图中兄弟节点间的身份。它让节点在重排后保留 id。Tern 按此 key 在节点的兄弟间（而非整个 surface 范围）记住本地状态：在同一父节点下删除再用新 id、相同 key 添加节点，会保留该状态。同一 key 在另一个父节点下有独立状态。没有 key 时，本地状态以节点的 id 记。两个兄弟节点 key 相同是错误（`duplicate child key`） |
| `role` | string | 你自己起的名字，以 `data-role` 暴露给 CSS。请使用带你的插件 id 的名字（`myplugin.row`） |
| `composerPart` | string | 节点在 dock 输入区（composer）中的部件（`composer`、`bar`、`fold-row`、`attachments`、`exit`、`crumb`、`actions`、`model`、`rate`、`effort`、`usage`、`extras`）：它像 Tern 自己的 composer 一样折叠、自适应并作出应答。以 `data-composer-part` 暴露。见 [Composer 能力](/notes/tern/protocol/documents/#composer-capabilities) |
| `chatPart` | string | 节点在聊天记录中的部件（`prompt`、`reply`、`thought`、`note`、`working`、`hud`、`queue`、`welcome`、`notice`）：工作折叠、思维链、提示语标记及其他聊天行为都会看到它。仍在流式输出的 thought 还会设置 `live = true`。以 `data-chat-part`（及 `data-live`）暴露。见 [聊天能力](/notes/tern/protocol/documents/#chat-capabilities) |
| `tone` | `neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user` | 节点边框装饰的语义色（card 的描边环、badge 的胶囊、spinner、progress 的填充、列表行的图标）。以 `data-tone` 暴露，它把色调色 `--tc` 设到元素上；其他值被忽略 |
| `hidden` | boolean | 让节点保持挂载但不参与布局（类 `sf-hidden`，`display: none`）。比删除再重新添加更省 |
| `mark` | `pick`、`drop` | 在不改变节点样式的前提下叠加在其上的瞬时选择态，以 `data-mark` 暴露：`pick` 把节点放到中性选择底板上，`drop` 使其变暗。其他字符串只设置属性 |
| `actions` | `{click?, dblclick?, menu?, hold?, outside?, swipe?}` | 指针能做什么：`outside` 在节点外按下时触发，dock 输入区除外。对 `input` 和 `editor`，它在一次完整的节点外点击（包括输入区内）时触发。在 `modal` overlay 下，只有该 overlay 的节点会收到 `outside`；它的背景不算在 overlay 内。`menu` 列出右键点击提供的操作，若你没有列出 `copy` 会自动附上 Copy（`{ id = "copy", hidden = true }` 可将其去掉）；`hold` 列出手机上长按提供的操作（条目与 `menu` 相同；桌面端忽略它）。见 [操作与事件](/notes/tern/guides/views/#actions-and-events)。带单击或双击操作的节点获得类 `sf-act` 和手形光标，且对带 `dblclick` 操作的节点双击会直接执行该操作而不选中指针下的词（其中的文本框保留自己的双击行为）；`swipe`（`{left?, right?, up?, down?}`）让指针把节点甩向某个方向，触发该方向的操作（类 `sf-swipe`；见 [甩动节点](/notes/tern/protocol/input/#throwing-a-node)） |
| `drag` | string | 让节点的子节点可拖动：鼠标拖动，或在触摸屏上按住（此时不会打开菜单）再拖动，会把一个子节点抬起（类 `sf-lifted`，跟随指针），并在其将落入兄弟之间的位置打开一个同尺寸的槽（`div.sf-drag-slot`）；节点带类 `sf-drag`（拖动中为 `sf-dragging`），子节点为 `sf-drag-item`。移动过程中不发送任何东西；在另一个索引处松手会以该名字发送 `action`，`id` 为节点、`item` 为子节点 id、`value` 为其新的 0 基索引。见 [拖放](/notes/tern/protocol/input/#drag-and-drop) |
| `drop` | string | 接收另一个 `drag` 容器的子节点放到本节点上（类 `sf-drop`）：当有子节点悬于其上时，`sf-drop-at`（后一半为 `sf-drop-after`，兄弟横向排列时为 `sf-drop-across`）标明子节点将落在哪里，插入标记（`div.sf-drop-mark`，一条头部带环的线；行内节点旁为 `.sf-across`）显示在节点该侧的间隙中，松手时以该名字发送 `action`，`id` 为节点、`item` 为子节点 id、`value` 为 `"before"` 或 `"after"` |
| `title` | string | 工具提示 |
| `hovercard` | 节点树 `{k, p?, c?}` | 更丰富的工具提示：由无 id 的节点树（任意种类，通常是 `col`；内部的 `id`/`key` 被忽略）绘制的悬浮玻璃卡片。指针在节点上停留时打开（约 350 ms；刚显示过工具提示或卡片时为 200 ms），显示在节点下方（无空间时在上方），保持在面板内部。指针停在节点或卡片上时保持打开，离开（有 150 ms 宽限）、按下、按键或滚动时关闭。打开时取代 `title` 工具提示。内容只是一段 `md` 的卡片是文本的只读预览：宽 640 px，指针可穿透，因此只在节点上方时保持打开，移到另一个下方有卡片的节点会切换卡片。设置新的树即可更新它（Tern 做 diff，保留未变的部分）；`null` 移除它。卡片的节点不能通过 ops 寻址。旧版 Tern 忽略它并显示 `title`。同一张卡片也可以只贴在节点的一部分上：[`code`](/notes/tern/elements/text/#code) 元素的 `folds[].hovercard` 在折叠行上方打开 |
| `aria` | string | 不显示文本的节点的可访问名称（`aria-label`）。它会取代种类自带的名称（如 `kbd` 朗读的按键） |
| `href` | string | 节点的链接：⌘-点击打开它，`copy` 和 `open` 操作也使用它。以 `data-href` 暴露 |
| `grow`、`shrink` | number | 在 `row` 或 `col` 内的 flex 放大与收缩 |
| `basis` | number 或 `"content"` | flex basis：父级的比例（`0.5` 为一半），或 `"content"` 表示按节点自身尺寸且不收缩 |
| `min`、`max` | `{w?, h?}` | 尺寸界限。每个都是 `"<n>ch"`（字符格）、`"<n>lines"`（文本行）或一个表示父级比例的数字（`0.5` 为一半）；负数或其他值被忽略。绝不是像素，因此视图随字体缩放。`max.h` 还会裁剪节点（类 `sf-clip`，`overflow: hidden`）；当它切掉了内容时节点还会获得类 `sf-clipped`，且在 omp 自己的视图之外其最后两行会淡出。`seg` 的 `min.w` 不设置 CSS 界限：它表示状态条允许该分段截断到多窄（[`seg`](/notes/tern/elements/chrome/#seg)） |
| `transition` | `"layout"` | 把节点变成布局过渡容器：当一次更新移动、缩放、添加或移除其携带 `motionKey` 的后代时，它们从原位置和尺寸平滑滑到新位置和新尺寸而不是跳变，仅靠 `transform`，文字保持原尺寸。新 key 在落点处淡入；离开的 key 在原显示处淡出，覆盖在容器上且不响应点击。更新在动画中途到达时，从盒子的当前显示位置开始。视图立刻就是新的（id、事件、计数与焦点都是新树的）：只有绘制在追赶。减弱动效会关闭它。见 [布局过渡](/notes/tern/reference/api-window/#layout-transitions) |
| `transitionMs` | number | `transition` 容器的时长（ms）：默认 200，至多 1000；0 表示直接跳变 |
| `motionKey` | string | 节点在其最近的 `transition` 容器中的视觉身份（嵌套容器各保留自己的）。与 `key`（在兄弟间命名它）不同，它在移动到另一个父节点后依然有效，因此节点是滑过去，而不是在一处消失、在另一处出现。给所有应该移动的东西都设一个：卡片，以及被它们推开的 section 头部与兄弟节点。一个容器中两个节点共用一个 `motionKey` 时谁都不做动画（记录一次日志） |

各种类下的 tone 效果，以 badge、spinner、progress 和 card 的绘制为例：

```lua
local rows = {}
for _, tone in ipairs({ "neutral", "accent", "info", "success", "warning", "error", "pending", "muted", "user" }) do
	table.insert(rows, ui.row({
		ui.node("badge", { text = tone, tone = tone, min = { w = "9ch" } }),
		ui.node("spinner", { style = "dots", tone = tone }),
		ui.node("progress", { value = 0.6, tone = tone, grow = 1 }),
	}))
end
local function card(tone, note)
	local c = ui.card(tone, { ui.text({ ui.span(note, "muted") }) })
	c.p.tone, c.p.grow, c.p.basis = tone, 1, 0.3
	return c
end
table.insert(rows, ui.row({ card("success", "passed"), card("error", "2 failed"), card("info", "cached") }))
return ui.col(rows)
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-index-tones.light.png" srcset="../figures/elements-index-tones.light.png 2x" alt="九行，每种 tone 一行，每行是一个着色的 badge、一个圆点 spinner 和该 tone 颜色的进度条，随后是带各自 tone 描边环的 success、error、info 卡片">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-index-tones.dark.png" srcset="../figures/elements-index-tones.dark.png 2x" alt="九行，每种 tone 一行，每行是一个着色的 badge、一个圆点 spinner 和该 tone 颜色的进度条，随后是带各自 tone 描边环的 success、error、info 卡片">
<figcaption><code>neutral</code> badge 是灰色芯片，<code>neutral</code> 进度条以强调色填充。</figcaption>
</figure>

你自己的样式表也能用这个 tone 色：任何带 `tone` 的节点（包括 `el`）都会设置
`--tc`，因此 `color: var(--tc)` 会跟随它。

`collapsible` 和 `collapsed` 是 `card` 和 `section`（以及 tool、agent 种类）的
props；见[布局](/notes/tern/elements/layout/#card)。

## 节点变成什么

区域根节点之下的每个节点都变成窗口文档中的一个元素：

```html
<div class="sf sf-card" data-id="main.0" data-role="deploy.summary" data-tone="success">
	<!-- the kind's own parts, then its children -->
</div>
```

- 该元素是一个 `div`。行内种类（`badge`、`kbd`、`icon`、
  `spinner`、`shimmer`、`elapsed`、`rate`、`effort`）是 `span`。`el`
  使用其 `tag`，但 `form` 或未知标签是 `div`，复选框/单选框 `input`
  是 `span`。
- 类 `sf` 和 `sf-<kind>` 始终存在。`data-id` 是节点的 id。有些种类会向
  元素添加自己的类和属性（`kbd` 的 `kbds` 和 `role="img"`，`progress`
  的 `role="progressbar"`）。
- 通用 props 会添加 `data-role`、`data-composer-part`、`data-chat-part`
  （实时 thought 为 `data-live`）、`data-tone`、`data-mark`、
  `data-href`、`title` 和 `aria-label`，以及类 `sf-hidden`、
  `sf-act` 和 `sf-clip`。flex 与尺寸 props 变成元素的内联样式。
- 在内部，每个种类用自己的类构建部件，如 `.sf-card-head`。各种类页面会
  列出它们。它们是 Tern 的内部结构，版本之间可能变化。尽量按种类、role、
  tone 和你自己的 `el` 类来写样式。

区域根（`main`、`dock`、`layer`）本身不生成元素。它们的子节点进入三个
区域元素，每个区域一个：

```html
<div class="sf-region sf-main" data-scope="sf1" data-surface="plugin.deploy.status" data-role="deploy.main">
	<!-- the elements of main's children -->
</div>
```

- 类 `sf-region` 和 `sf-main`、`sf-dock` 或 `sf-layer`，外加 Tern 自己的
  状态类（面板不是正在输入的那个时为 `sf-unfocused`，同时折叠 dock 的
  输入区时为 `sf-folded`，markdown 标题保持正文大小时为
  `sf-h-annotated`）。
- `data-scope` 是视图的 scope 令牌（`sf<N>`）。Tern 把程序的样式表限制
  在携带它的区域上。
- `data-surface` 是 surface 的 role：block 为 `plugin.<plugin>.<block>`。
  surface 没有 role 时它不存在。
- `data-role` 是区域根的 `role` prop。

所有挂钩、级联与配方见[样式化视图](/notes/tern/styles/)。

## 错误

Tern 在每个节点到达时都会检查它。未知种类、对不存在节点的 op，或带未知
标签的 `el` 会被拒绝或画成普通 `div`，并通过 `error` 事件报告。这些事件
不会到达 block 的 `event` 处理器（它只接收用户事件），因此当节点没有出现时，
用控制套接字的 `tree` 命令列出 block 的元素（`tree "[data-surface='plugin.<plugin>.<block>']"`，
见[调试](/notes/tern/guides/debugging/)）。`tern.ui` 构建器能更早捕获大多数错误，
并带着参数路径抛出。
