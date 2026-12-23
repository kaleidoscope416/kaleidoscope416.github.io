---
title: "HTML 元素"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/elements/el"
published: true
---

`el` 从一个固定的标签列表中绘制普通的 HTML 元素，并由你自己的 CSS 来设置样式。当没有其他类型能描述你想要的东西时，就选它：一个带复选框和单选按钮的表单、一个自定义的小部件、一个你自己设计的网格。对于内置类型已经能绘制的东西（列表、表格、键值对、徽章、按钮），请优先使用那种类型：它免费带来 Tern 的外观、键盘和复制行为（参见[设计视图](/notes/tern/guides/design/#what-to-reach-for)）。

| 类型 | 构建器 | 绘制内容 |
| --- | --- | --- |
| [`el`](#el) | `tern.ui.el(tag, props?, children?)` 或 `tern.ui.node("el", { tag = … })` | 一个允许标签的 HTML 元素，先是它的 `text`，然后是它的子节点；`input` 绘制复选框或单选控件 |

## `el`

一个 `el` 就是一个元素：`<tag class="sf sf-el …your classes" data-id="<id>">`。除了该标签的用户代理默认样式（参见[标签](#tags)）、区域的字体，以及标签、控件、按钮和表格的默认外观（参见[默认外观](#default-look)）之外，Tern 不会给它添加任何东西。其余一切都来自你的样式表。

**构建方式：** `tern.ui.el(tag, props, children)`（参见 [UI 构建器](/notes/tern/reference/ui/#el)）。构建器把 `props` 中除 `tag` 之外的每个键都复制到节点中，所以 `tern.ui.el("p", { text = "Hi" })` 就是 `{k = "el", p = {tag = "p", text = "Hi"}}`。`tern.ui.node("el", { tag = "p", text = "Hi" })` 构建相同的节点。

| 属性 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `tag` | string | `"div"` | 该元素，是[允许的标签](#tags)之一。`form` 绘制为一个将控件分组的 `div`；`type` 为 `checkbox` 或 `radio` 的 `input` 绘制一个[控件](#controls)。其他任何标签（或其他类型的 `input`）绘制为 `div` 并被上报（参见[未知标签](#unknown-tags)）。 |
| `class` | string | 无 | 供你的样式表使用的、以空格分隔的类名。`sf` 和任何 `sf-*` 类属于 Tern，会被丢弃。从该属性中移除的类会在下一次更新时从元素上移除。 |
| `attrs` | string → string、number 或 boolean 的表 | 无 | 来自[允许列表](#attributes)的额外属性：`data-*`、`aria-*`、`role`、`colspan`、`rowspan`。其他名称和其他值类型会被忽略。 |
| `text` | string | `""` | 在子节点**之前**绘制的、作为文本节点的纯文本。空字符串会将其移除。 |
| `type` | `"checkbox"` \| `"radio"` | 无 | 仅用于 `input`：控件的类型。 |
| `name` | string | 无 | 仅用于 `input`：控件在其表单的 `values` 中以及其单选组中的名称。空字符串视为没有。 |
| `value` | string | `"on"` | 仅用于 `input`：它在 `change` 和 `values` 中上报的值。 |
| `checked` | boolean | `false` | 仅用于 `input`：你设置的选中状态（参见[本地状态与 `checked`](#local-state-and-checked)）。 |
| `disabled` | boolean | `false` | 仅用于 `input`：绘制为变暗，从不翻转，不进入 `values`。 |

每个[通用属性](/notes/tern/elements/)也同样适用。在 `el` 上它们的作用如下：

| 通用属性 | 对元素的效果 |
| --- | --- |
| `role` | `data-role="…"`，供你的选择器使用（不是 ARIA role；要设置那个请用 `attrs.role`） |
| `tone` | `data-tone="…"`，用于已知语气（`neutral`、`accent`、`info`、`success`、`warning`、`error`、`pending`、`muted`、`user`）；其他值不设置任何东西 |
| `mark` | `data-mark="…"` |
| `href` | `data-href="…"`：⌘-点击会打开它，与 `href` span 的行为一样 |
| `title` | `title="…"`：悬停提示 |
| `hovercard` | 悬停时显示该节点树的浮动卡片，取代 `title` 提示 |
| `aria` | `aria-label="…"`：元素的可访问名称 |
| `hidden` | 添加 `.sf-hidden`（`display: none`） |
| `key` | 兄弟节点间的身份；控件的本地翻转由这个 key 在其父节点下记住，而不是全 surface 范围 |
| `actions` | 使元素成为点击目标，带有 `.sf-act`，且在它有 `click` 或 `dblclick` 时显示指示手型光标（参见[任意 `el` 上的动作](#actions-on-any-el)） |
| `grow`, `shrink`, `basis`, `min`, `max` | 行内 flex 和尺寸样式，与任何节点上的一样 |

**子节点：** 任意类型，按顺序绘制在 `text` 之后。`input` 和 `hr` 不绘制子节点（其子节点被忽略）。

**事件：** 来自控件的 `change`（参见[`change` 事件](#the-change-event)）；来自 `actions` 的 `action`、`select` 和 `activate`，在 `form` 内会携带该表单的 `values`。未知标签的 `error` 属于协议流量：插件块的 `event` 处理器永远看不到它。

### 标签

Tern 为每个标签创建的元素、它的用户代理默认样式，以及辅助技术读取的 role。默认样式来自 Tern 的用户代理样式表，它是 Chrome 的一个子集；文本继承区域的字体（`--sf-fs` 大小的终端等宽字体，行高 `--sf-lh`），所以 `em` 尺寸是相对于它的。区域按 UI 字号相对 13 的倍数被缩放，因此 13px 以界面的大小绘制，其他每个长度也随之一同缩放；`--sf-fs` 以这些单位读取终端的大小（两者一致时为 13px）。Tern 的窗口加载的 Kit 基础样式表使每个盒子都是 `box-sizing: border-box`，并且 Tern 在此之上给 `button` 和表格标签一个[默认外观](#default-look)。

| 标签 | 绘制为 | Display | UA 边距、内边距、字体 | Role |
| --- | --- | --- | --- | --- |
| `div` | `div` | block | 无 | generic |
| `span` | `span` | inline | 无 | generic |
| `p` | `p` | block | margin `1em 0` | paragraph |
| `section` | `section` | block | 无 | 命名时为 region（`aria`、`title` 或 `aria-labelledby`），否则为 generic |
| `header` | `header` | block | 无 | banner；在 `article`、`aside`、`main`、`nav` 或 `section` 内为 section header |
| `footer` | `footer` | block | 无 | content info；在那些标签内为 section footer |
| `nav` | `nav` | block | 无 | navigation |
| `aside` | `aside` | block | 无 | complementary |
| `main` | `main` | block | 无 | main |
| `article` | `article` | block | 无 | article |
| `figure` | `figure` | block | margin `1em 40px` | figure |
| `blockquote` | `blockquote` | block | margin `1em 40px` | blockquote |
| `ul` | `ul` | block | margin `1em 0`、`padding-left: 40px`、`disc` 项目符号（嵌套一层为 `circle`，两层为 `square`）；嵌套列表失去其垂直 margin | list |
| `ol` | `ol` | block | margin `1em 0`、`padding-left: 40px`、`decimal` 数字 | list |
| `li` | `li` | list-item | 无 | list item |
| `dl` | `dl` | block | margin `1em 0` | description list |
| `dt` | `dt` | block | 无 | term |
| `dd` | `dd` | block | `margin-left: 40px` | definition |
| `h1` | `h1` | block | `2em`，加粗，margin `0.67em 0` | heading |
| `h2` | `h2` | block | `1.5em`，加粗，margin `0.83em 0` | heading |
| `h3` | `h3` | block | `1.17em`，加粗，margin `1em 0` | heading |
| `h4` | `h4` | block | 加粗，margin `1.33em 0` | heading |
| `pre` | `pre` | block | `white-space: pre`，margin `1em 0`，等宽字体 | generic |
| `code` | `code` | inline | 等宽字体 | code |
| `kbd` | `kbd` | inline | 等宽字体 | generic |
| `strong`, `b` | `strong`, `b` | inline | `font-weight: bolder` | generic |
| `em`, `i` | `em`, `i` | inline | 斜体 | generic |
| `del` | `del` | inline | line-through | content deletion |
| `mark` | `mark` | inline | 黄色背景，黑色文本 | mark |
| `hr` | `hr` | block | margin `0.5em auto`，1px inset 灰色边框，无子节点 | splitter |
| `table` | `table` | table | `border-collapse: collapse` 和表格数字（Tern），`box-sizing: border-box` | table |
| `thead` | `thead` | table-header-group | `vertical-align: middle` | row group |
| `tbody` | `tbody` | table-row-group | `vertical-align: middle` | row group |
| `tr` | `tr` | table-row | 无 | row |
| `th` | `th` | table-cell | Tern：`--t3` 颜色的 `500 11.5px/24px` sans，左对齐，`padding: 0 7px` | column header（不能设置 `scope`，见注） |
| `td` | `td` | table-cell | Tern：`padding: 3px 7px` | cell |
| `label` | `label` | inline-flex（Tern） | `gap: 6px`，条目居中 | generic；为其中的控件命名 |
| `button` | `button` | inline-flex（Tern） | `button` 类型的外观，见注 | button |
| `form` | `div` | block | 无 | generic |
| `input` | `span` | inline-block（Tern） | 15px 控件，见[默认外观](#default-look) | checkbox 或 radio |

注：

- **`form`** 绘制为一个普通的 `div`。使它成为表单的是分组：它内部的控件（不在嵌套 `form` 内的）是它的单选组和它的 [`values`](#form-values)。
- **`input`** 永远不是文本输入框：`type = "checkbox"` 或 `"radio"` 绘制一个 `span` 控件。其他任何类型绘制一个空 `div` 并上报 `unknown el tag input type <type>`（缺少 `type` 时为 `unknown el tag input`）。要输入文本请使用 [        类型](/notes/tern/elements/input/)。
- **`button`** 是真正的 `button` 元素（button role，由其内容命名），但在你给它 `actions` 之前它什么也不做。它开箱即用的外观与 [         类型](/notes/tern/elements/input/#button)一样，类 `primary`、`quiet`、`danger` 和 `sm` 选择其变体和尺寸（参见[默认外观](#default-look)）。在表单之外，请直接使用 `button` 类型：它额外带有图标、键帽、`busy` 和 `disabled` 原因。
- **表格部件**（`table`、`thead`、`tbody`、`tr`、`th`、`td`）构建真正的表格布局。`colspan`（通过 `attrs` 设置）像 HTML 中那样跨列：一个单元格占据其行中前一个单元格之后的 `colspan` 列。缺失、为零或非数字的 `colspan` 按 1 计，且最多到 1000。跨列单元格的宽度等于其各列的宽度加上它们之间的间距；当其内容需要更多时，各列变宽，每列按其内容宽度的份额增加。`rowspan` 被接受但被忽略：每个单元格都只占一行。`scope` 不在允许列表中，所以每个 `th` 都读取为列标题。它们默认以 Tern 的细线和表头字体绘制。对于数据表格，请使用 [        类型](/notes/tern/elements/data/#table)，它自带尺寸调整、选择、滚动和复制。
- **`hr`** 不接受子节点，也不接受 `text`。
- 没有 `a`、`img`、`textarea` 或 `select`。链接：`href` 通用属性，或 [       节点](/notes/tern/elements/text/)中的 `href` span；图片：[        类型](/notes/tern/elements/data/#image)。
- **在区域的顶层**，`el` 是一个 flex 项：`main` 是节点之间有 16px 间距的 flex 列，`ui.col` 也是 flex 列。那里的 inline 标签会被拉伸到全宽（顶层的 `mark` 涂满整行），margin 不折叠，而 `hr` 的 `auto` 侧边距会把它缩到没有。请像各菜谱那样，把你的元素放进一个容器 `el`（一个 `div` 或 `form`）中，以获得正常的块级流。

只有这些默认样式的文本类标签，放在一个 `div` 内：

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-el-text-tags.light.png" srcset="../figures/elements-el-text-tags.light.png 2x" alt="Headings h1 to h4 in decreasing sizes, a paragraph with strong, b, em, i, del, mark, code and kbd runs, a nested bulleted list with disc, circle and square markers, a numbered list, a description list with an indented definition, an indented blockquote, a pre line keeping its spaces, and a gray horizontal rule">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-el-text-tags.dark.png" srcset="../figures/elements-el-text-tags.dark.png 2x" alt="Headings h1 to h4 in decreasing sizes, a paragraph with strong, b, em, i, del, mark, code and kbd runs, a nested bulleted list with disc, circle and square markers, a numbered list, a description list with an indented definition, an indented blockquote, a pre line keeping its spaces, and a gray horizontal rule">
<figcaption>终端字体下的用户代理默认样式。<code>mark</code> 在两种主题中都保持黑底黄字；<code>code</code>、<code>kbd</code> 和 <code>pre</code> 在你的样式表设置另一种字体之前不改变任何东西。</figcaption>
</figure>

### 未知标签

列表之外的标签绘制为 `div`（照常带有它的类、属性、`text` 和子节点）；另一种类型或没有 `type` 的 `input` 绘制为空 `div`（有类和属性，没有 `text`，没有子节点）。Tern 发送 `{ev = "error", id, msg = "unknown el tag <tag>"}`（有类型的 input 为 `"unknown el tag input type <type>"`，无类型的为 `"unknown el tag input"`），每个节点版本一次：重绘不发送任何东西，节点发生变化时再次发送。插件块处理器不接收 `error` 事件；请改为检查标签列表，或用[调试](/notes/tern/guides/debugging/)中的工具观察 surface 流量。

### 更改 `tag`

不同的 `tag` 是不同的元素：Tern 丢弃旧元素并构建一个具有相同 id、`text` 和子节点的新元素。任何活在旧元素里的东西（悬停、正在运行的 CSS 过渡）都重新开始。类、属性和 `text` 在只有它们变化时原地修补。

### 属性

`attrs` 在元素上设置属性。一个名称在以下情况被允许：

| 名称 | 允许条件 |
| --- | --- |
| `data-<x>` | 当 `<x>` 为非空的小写 ASCII 字母、数字、`-` 或 `_` |
| `aria-<x>` | `<x>` 适用相同规则 |
| `role` | 除控件外的任何元素（控件的 role 是 `checkbox` 或 `radio`） |
| `aria-labelledby` | 除控件外的任何元素（由 Tern 设置，见[可访问性](#accessibility)） |
| `colspan`, `rowspan` | 总是 |

值可以是字符串、数字（写作 `2`、`1.5`）或布尔值（写作 `true`/`false`）；表、数组和 nil 被忽略。从 `attrs` 中移除的属性会在下一次更新时被移除。

Tern 拥有这些属性，`attrs` 永远不能设置它们：`data-id`、`data-role`、`data-tone`、`data-mark`、`data-href`、`data-scope`、`aria-label`、`aria-checked`。其中有通用属性可用的，请使用通用属性 `role`、`tone`、`mark`、`href` 和 `aria`。其余一切（`id`、`style`、`onclick`、`href`、`src`、`type`、`title`、…）都被忽略；`title` 有自己的通用属性。

```lua
ui.el("td", {
	class = "num",
	attrs = { colspan = 2, ["data-col"] = "size", ["aria-sort"] = "descending" },
	text = "4.2 MB",
})
-- <td class="sf sf-el num" data-id="…" colspan="2" data-col="size" aria-sort="descending">4.2 MB</td>
```

### 子节点之前的文本

`text` 是一个文本节点，是该元素的第一个子节点，随后是子节点们的元素，按顺序排列。它是节点的主要文本，所以 `splice` 操作编辑它，`copy` 先读取它。要给文本的一部分设置样式，把那一部分做成子节点：

```lua
ui.el("p", { class = "lead", text = "Deploy to " }, {
	ui.el("strong", { text = "production" }),
	ui.el("span", { text = "?" }),
})
-- <p class="sf sf-el lead">Deploy to <strong class="sf sf-el">production</strong><span class="sf sf-el">?</span></p>
```

`text` 是纯文本：没有 span、语气或链接。要带样式的文本段，请用 [       节点](/notes/tern/elements/text/)作为子节点。

### 控件

`tag = "input"` 且 `type = "checkbox"` 或 `type = "radio"` 就是一个控件。它绘制为一个空 `span`，带有 `role="checkbox"` 或 `role="radio"`、`aria-checked`、`aria-disabled`，以及在生效期间的属性 `checked` 和 `disabled`。它没有子节点也没有 `text`；把它的标签放在旁边，包在一个 `label` 里。

**仅指针操作。** 控件没有 `tabindex`，从不获取焦点，所以对它的点击永远不会把按键从你这里夺走：方向键和空格仍然到达你的块的 `key` 处理器。如果你想要键盘选择，自己处理按键并自己设置 `checked`。

**点击。**

- 点击复选框会切换它。
- 点击单选按钮会选中它；随着它的 `change` 被发送，其组中的其他单选按钮在下一次同步时取消选中。已选中的单选按钮再次被点击时保持选中（无事件）。
- 点击 `label` 中任何其他地方会翻转绘制在其中的第一个控件。点击 label 内的控件只属于该控件自己，所以带两个控件的 label 只翻转被点击的那个（当点击落在 label 的文本上时，翻转第一个）。
- 点击禁用的控件什么都不做，即使是在一个含有其他控件的 label 中也一样。点击第一个控件被禁用的 label 也什么都不做。

翻转立即显示，先于你的代码运行；`change` 在下一次同步时跟上。

**单选组。** 一个单选按钮的组是拥有相同 `name` 的其他单选按钮：

| 单选按钮所在位置 | 它的组 |
| --- | --- |
| 在某个 `form` 内 | 最近的包围 `form` 中同名单选按钮，不包括嵌套在它内部的 `form` 里的 |
| 在所有 `form` 之外 | 该视图文档中所有 `form` 之外的同名单选按钮 |
| 无 `name`（或 `name = ""`） | 没有组：点击它只会选中它 |

两个表单可以各自都有一个 `size` 组；它们从不互相取消选中。

**无响应的控件。** 控件只在其 surface 打开且其程序在监听时才会翻转。一个已关闭的 surface（一个已结束的块，其视图仍在屏幕上）和一个以 `listen:false` 打开的 surface 使每个控件保持绘制时的状态，且不发送任何东西。lens 视图绘制在终端的命令块内，而命令块是一个已关闭的 surface，所以 lens 视图中的控件也从不翻转：改为给 lens 视图 `actions`，它们能到达其 `event` 处理器。

### 本地状态与 `checked`

点击产生的翻转是本地状态，由节点的 `key` 在其兄弟中记住（否则按其 id），就像一张卡片的折叠状态那样。删除并以相同 key、新 id 在相同父节点下重新添加节点会保留翻转；相同 key 在另一个父节点下有独立的状态。
你的 `checked` 属性始终是所有者：

- **`checked` 的变化获胜。** 当一个节点带来与上次绘制的值不同的 `checked` 时，Tern 丢弃本地翻转并绘制你的值。以这种方式设为 `true` 的单选按钮还会丢弃其组的翻转，于是其他单选按钮显示它们自己的 `checked`。
- **其他属性保留翻转。** 改变 `class`、`text` 或除 `checked` 以外的任何东西的更新，会把用户的选择留在屏幕上。
- **镜像 `change` 以保持掌控。** 把 `ev.checked`（或 `ev.values`）存入你的状态并渲染为 `checked`。这样视图就与用户看到的一致，而你的后续变化也能生效。

如果你从不镜像，用户的翻转会在重绘中存活，直到你改变 `checked`。如果你渲染 `checked = state.x` 且 `state.x` 从不变化，一次重置为相同值就什么都不做：改变它（或节点的 `key`）来强制生效。

### `change` 事件

每次翻转在下次同步时发送：

```lua
{
	ev = "change",
	id = "<the control's id>",
	name = "size",        -- only when the control has a name
	value = "large",      -- its value ("on" by default)
	checked = true,       -- its new state
	values = { … },       -- only inside a form: the form's values after the flip
}
```

一个选中的单选按钮在事件之前取消其组的选中，所以 `values` 已经显示新的选择。插件块在 `event(state, ev, cx)` 中接收它。

### 表单值

来自 `el` `form` 内节点的每个 `action`、`select`、`activate` 和 `change` 事件都携带 `values`：那一刻按绘制状态呈现的该表单的控件，包括用户的翻转。算法：

1. 取围绕该节点的最近的 `form`（当节点本身就是表单时即该表单）。在所有表单之外没有 `values`。
2. 按文档顺序遍历该表单的子树，跳过嵌套表单及其中的一切。保留每个启用且有 `name` 的控件。
3. 按 `name` 分组，按每个 name 首次出现的顺序。
4. 对每个组：
   - 如果任一成员是单选按钮：选中单选按钮的 `value`，或当没有选中的时为 `nil`（线上为 `null`）。该组中的复选框被忽略。
   - 否则，单个复选框：`true` 或 `false`。
   - 否则，多个复选框：按文档顺序排列的已选中者的 `value` 数组（没有选中时为空数组）。

演示例：

```lua
ui.el("form", {}, {
	ui.el("input", { type = "radio", name = "size", value = "s" }),
	ui.el("input", { type = "radio", name = "size", value = "l" }),
	ui.el("input", { type = "checkbox", name = "notify", checked = true }),
	ui.el("input", { type = "checkbox", name = "tags", value = "a", checked = true }),
	ui.el("input", { type = "checkbox", name = "tags", value = "b" }),
	ui.el("input", { type = "checkbox", name = "tags", value = "c", checked = true }),
	ui.el("input", { type = "checkbox", name = "off", checked = true, disabled = true }),
	ui.el("input", { type = "checkbox", checked = true }),
	ui.el("button", { text = "Go", actions = { click = "submit" } }),
})
```

点击 Go 发送 `{ev = "action", act = "submit", values = {notify =
true, tags = {"a", "c"}}}`（`size` 存在但为 `nil`，所以 Lua 表不显示它；`off` 被禁用而最后一个复选框没有 name）。在用户点击 `l` 和 `b` 之后，Go 发送 `values = {size = "l", notify = true, tags =
{"a", "b", "c"}}`。表单之外的按钮不发送 `values`。

### 任意 `el` 上的动作

`actions` 作用于每个 `el`，不只是 `button`：一个 `div` 行、一个 `li`、一个 `td`。`{click = "show"}` 发送 `{ev = "action", id, act = "show"}`，按住了修饰键时带 `mods`，在表单内带 `values`。触发器是 `click` 和 `dblclick`（各一个动作 id；对带有 `dblclick` 的元素双击不会选中单词）和 `menu`（右键菜单的动作 id 列表，除非列出 `copy` 否则会得到一个 Copy 项）；参见[视图](/notes/tern/guides/views/)和[通用属性](/notes/tern/elements/)。Tern 为自己保留了 `toggle`、`copy`、`open`、`zoom` 和 `annotate`（`toggle`、`copy`、`open`、`zoom` 和 `annotate` 在没有可折叠、复制、打开、缩放或注释的对象时也以 `action` 事件到达），并把 `select` 和 `activate` 作为它们自己的事件发送；给你自己的动作选别的名字。对于单独的动作，[         类型](/notes/tern/elements/input/#button)是自然的选择；在表单内，无论它还是 `el` `button` 都会提交表单的 `values`。可点击的 `tr`（在其上设置 `actions`）默认获得悬停着色和指示手型光标；对于数据，`selectable` 的 [       ](/notes/tern/elements/data/#table) 用原生选择做到同样的事。

```lua
ui.el("li", { class = "file", text = path, actions = { click = "show", dblclick = "edit" } })
```

### 可访问性

- 每个标签都有其原生 role（参见[标签](#tags)）。`attrs.role` 用一个 ARIA role 名称在任何元素上覆盖它，控件除外。
- `aria`（通用属性）设置 `aria-label`，即元素的名称。其他 `aria-*` 属性通过 `attrs`（`aria-hidden`、`aria-describedby`、`aria-expanded`、…）。
- `label` 获得一个从 surface 及其节点 id 派生的 `id`。label 内、自身没有 `aria` 的控件获得指向其最近包围 label 的 `aria-labelledby`，因此它由 label 的文本命名。有 `aria` 的控件改由它命名。
- 要用另一个标签命名某个元素，设置 `attrs["aria-labelledby"]`；你无法读取生成的 `id`，所以除控件之外请优先用 `aria`。
- 控件在翻转时上报 `aria-checked` 和 `aria-disabled`。

### 默认外观

在你的样式之前 Tern 绘制的东西。`button` 和表格默认样式具有裸标签选择器的特异性（`button:where(.sf-el…)`，表格的那些完全没有特异性），而你的样式表在 Tern 的之后加载，所以你的任何规则都获胜。

- `label`：`inline-flex`，条目居中，`gap: 6px`；显示指示手型光标，除非其第一个控件被禁用。
- 复选框：15×15px 的正方形，圆角 4px，`--bg-4` 着色（暗色下是一层淡淡的白色），带一圈 1px 的 `--l4` 内嵌环，悬停时变为 `--t4`。选中时：`--accent-fill` 背景加白色对勾，对勾以缩放方式出现。
- 单选按钮：一样的，圆形，选中时有一个白点。
- 禁用：只在控件上 `opacity: 0.45`；其 label 文本保持绘制状态。启用的控件显示指示手型光标，禁用的显示箭头。
- 无焦点环：控件从不获取焦点。
- `button`：[         类型](/notes/tern/elements/input/#button)的 `md` 外观（28px，`500
  12.5px` sans，`--fill-2` 上的 `--t2` 带 `--l2` 环，8px 圆角）。类 `primary` 绘制渐变变体，`quiet` 绘制裸变体，`danger` 红色调，`sm` 22px 尺寸。带 `click` 或 `dblclick` 动作时显示指示手型光标。
- `table`：`border-collapse: collapse` 加表格数字。`th` 是 `--t3` 颜色的 `500
  11.5px/24px` sans，左对齐，`padding: 0 7px`，下面是一条 `--l2` 细线；`td` 是 `padding: 3px 7px`，下面是一条 `--l1` 细线，最后一行下没有。带 `click` 动作的 `tr` 在悬停时着色 `--l1` 并显示指示手型光标。

其他标签只有它们的用户代理默认样式。

一个以两列网格布局的表单中，每个控件在自己的 `label` 内；一个单元格是：

```lua
ui.el("label", {}, {
	ui.el("input", { type = "checkbox", name = "b", checked = true }),
	ui.el("span", { text = "Checked" }),
})
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-el-controls.light.png" srcset="../figures/elements-el-controls.light.png 2x" alt="A checkbox column and a radio column: unchecked, checked with an accent fill and white check or dot, disabled and faded, and checked and disabled, faded">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-el-controls.dark.png" srcset="../figures/elements-el-controls.dark.png 2x" alt="A checkbox column and a radio column: unchecked, checked with an accent fill and white check or dot, disabled and faded, and checked and disabled, faded">
<figcaption>没有任何你自己的样式表的复选框和单选按钮：未选中、选中、禁用、选中且禁用。</figcaption>
</figure>

### 样式化

```html
<div class="sf-region sf-main" data-scope="…" data-surface="plugin.shop.order">
	<div class="sf sf-el order" data-id="f">            <!-- tag "form" -->
		<p class="sf sf-el" data-id="q">Pick a size</p>
		<label class="sf sf-el opt" data-id="s" id="…-s">
			<span class="sf sf-el" data-id="s.r" role="radio" aria-checked="true"
				checked aria-disabled="false" aria-labelledby="…-s"></span>
			<span class="sf sf-el" data-id="s.t">Small</span>
		</label>
		<button class="sf sf-el sf-act go" data-id="go" data-role="shop.submit">Order</button>
	</div>
</div>
```

| 目标 | 选择器 |
| --- | --- |
| 任意 `el` | `.sf-el` |
| 某个标签 | `p.sf-el`、`label.sf-el`、`button.sf-el`（`form` 是 `div.sf-el`） |
| 你的类 | `.order`、`.opt` |
| 按 id 或 role | `[data-id='go']`、`[data-role='shop.submit']` |
| 你的属性 | `[data-col='size']`、`[aria-sort]` |
| 一个控件 | `.sf-el[aria-checked]` |
| 复选框 / 单选按钮 | `[role='checkbox']`、`[role='radio']` |
| 选中 | `:checked`（同 `[checked]`）或 `[aria-checked='true']` |
| 禁用 | `:disabled`（同 `[disabled]`） |
| 可点击 | `.sf-act`（一个 `click` 或 `dblclick` 动作） |
| 隐藏 | `.sf-hidden` |
| 语气 | `[data-tone='warning']` |
| 仅你的块 | 加前缀 `[data-surface='plugin.<plugin>.<block>']` |

这些都是稳定的挂钩：`.sf-el`、标签、你的类和属性、`[data-id]`、`[data-role]`、`[data-tone]`、`[data-mark]`、`[data-href]` 以及区域的 `[data-surface]`。label 生成的 `id` 不是：不要基于它选择。Tern 的样式表中没有 `:has()`；要按选中的控件来样式化 label，请使用兄弟选择器（`:checked + span`），就像下面的菜谱那样。参见[视图样式化](/notes/tern/styles/)、[CSS 变量](/notes/tern/styles/variables/)和[支持的 CSS](/notes/tern/styles/css/)。

## 菜谱：一个带样式的表单

插件 `deploy` 的一个块 `ask`，询问部署目标和选项，样式来自 manifest。

`plugin.toml`：

```toml
schema = 1
id = "deploy"
name = "Deploy"
version = "0.1.0"
host = "host.luau"
styles = ["deploy.css"]

[[blocks]]
id = "ask"
title = "Deploy"
```

`host.luau`：

```lua
local ui = tern.ui

local function radio(state, value, label)
	return ui.el("label", { class = "opt" }, {
		ui.el("input", { type = "radio", name = "env", value = value, checked = state.env == value }),
		ui.el("span", { text = label }),
	})
end

local function check(state, name, label, disabled)
	return ui.el("label", { class = "opt" }, {
		ui.el("input", { type = "checkbox", name = name, checked = state[name], disabled = disabled }),
		ui.el("span", { text = label }),
	})
end

tern.block.define("ask", {
	font = "sans",
	init = function(_cx, _args, saved)
		return saved or { env = "staging", migrate = true, notify = false }
	end,
	view = function(state, _cx)
		return { main = ui.col({
			ui.el("form", { class = "deploy" }, {
				ui.el("h3", { text = "Deploy" }),
				ui.el("p", { class = "hint", text = "Pick where the build goes." }),
				ui.el("div", { class = "group", aria = "Environment", attrs = { role = "radiogroup" } }, {
					radio(state, "staging", "Staging"),
					radio(state, "production", "Production"),
				}),
				check(state, "migrate", "Run migrations"),
				check(state, "notify", "Notify the channel", state.env ~= "production"),
				ui.el("div", { class = "actions" }, {
					ui.el("button", { class = "primary", text = "Deploy", actions = { click = "deploy" } }),
					ui.el("button", { class = "quiet", text = "Cancel", actions = { click = "cancel" } }),
				}),
			}),
		}) }
	end,
	event = function(state, ev, cx)
		if ev.ev == "change" then
			-- mirror the flip so `checked` stays yours
			if ev.name == "env" then
				state.env = ev.value
			else
				state[ev.name] = ev.checked
			end
		elseif ev.ev == "action" and ev.act == "deploy" then
			local v = ev.values
			cx:toast("info", "Deploying to " .. v.env, v.migrate and "with migrations" or nil)
			cx:exit(0)
		elseif ev.ev == "action" and ev.act == "cancel" then
			cx:exit(1)
		end
	end,
})
```

被禁用的复选框不会进入 `values`，所以在选中 staging 时
`v.notify` 为 `nil`。

`deploy.css`：

```css
[data-surface='plugin.deploy.ask'] .deploy {
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-width: calc(48 * var(--sf-cw, 8px));
	padding: 10px 12px;
	border-radius: 8px;
	background: var(--bg-4);
	box-shadow: inset 0 0 0 1px var(--l2);
}

[data-surface='plugin.deploy.ask'] .deploy h3 {
	margin: 0;
	font-size: 13px;
}

[data-surface='plugin.deploy.ask'] .hint {
	margin: 0;
	color: var(--t3);
}

[data-surface='plugin.deploy.ask'] .group {
	display: flex;
	gap: 14px;
}

[data-surface='plugin.deploy.ask'] .opt :checked + span {
	color: var(--accent);
}

[data-surface='plugin.deploy.ask'] .opt [role='checkbox']:disabled + span {
	color: var(--t4);
}

[data-surface='plugin.deploy.ask'] .actions {
	display: flex;
	gap: 8px;
	margin-top: 4px;
}
```

`[data-surface='plugin.<plugin>.<block>']` 前缀把规则限制在这个块的区域内；没有它，它们会触及每个具有相同类名的 surface。组的名称放在 `aria` 通用属性中：`aria-label` 属于 Tern，所以 `attrs` 不能设置它。按钮不需要规则：`primary` 和 `quiet` 选择它们的[默认外观](#default-look)，块上的 `font = "sans"` 用 UI 字体绘制表单。

首次打开时（选中 staging，开启 migrations，notify 被禁用）：

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-el-form.light.png" srcset="../figures/elements-el-form.light.png 2x" alt="A card titled Deploy with the hint Pick where the build goes, radios Staging (checked, accent text) and Production, a checked Run migrations checkbox in accent text, a faded disabled Notify the channel checkbox, and a gradient Deploy button beside a quiet Cancel button">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-el-form.dark.png" srcset="../figures/elements-el-form.dark.png 2x" alt="A card titled Deploy with the hint Pick where the build goes, radios Staging (checked, accent text) and Production, a checked Run migrations checkbox in accent text, a faded disabled Notify the channel checkbox, and a gradient Deploy button beside a quiet Cancel button">
</figure>

## 菜谱：分段控件

其盒子被隐藏的单选按钮，每个 label 绘制为一个分段。点击分段的任何位置都会翻转它的单选按钮，因为点击 label 会翻转其中的第一个控件，无论隐藏与否。用它来承载属于表单 `values` 的选择；要切换或过滤视图，`variant = "segmented"` 的 [      ](/notes/tern/elements/lists/#tabs) 无需 CSS 就能绘制同样的控件。

```lua
local ui = tern.ui

local function segmented(name, current, options)
	local segs = {}
	for _, o in ipairs(options) do
		segs[#segs + 1] = ui.el("label", { class = "seg" }, {
			ui.el("input", { type = "radio", name = name, value = o.value, checked = current == o.value }),
			ui.el("span", { text = o.label }),
		})
	end
	return ui.el("div", { class = "segs", aria = name, attrs = { role = "radiogroup" } }, segs)
end

-- in view:
segmented("view", state.view, {
	{ value = "list", label = "List" },
	{ value = "grid", label = "Grid" },
	{ value = "tree", label = "Tree" },
})

-- in event:
if ev.ev == "change" and ev.name == "view" then
	state.view = ev.value
end
```

在表单之外，名为 `view` 的单选按钮在整个视图中构成一个组；如果已存在另一个 `view` 组，把控件包进它自己的 `ui.el("form", …)` 中。

```css
[data-surface='plugin.files.browse'] .segs {
	display: inline-flex;
	align-self: flex-start;
	padding: 2px;
	gap: 2px;
	border-radius: 7px;
	background: var(--l2);
}

[data-surface='plugin.files.browse'] .seg {
	gap: 0;
}

[data-surface='plugin.files.browse'] .seg [role='radio'] {
	display: none;
}

[data-surface='plugin.files.browse'] .seg span {
	padding: 2px 10px;
	border-radius: 5px;
	color: var(--t3);
}

[data-surface='plugin.files.browse'] .seg span:hover {
	color: var(--t1);
}

[data-surface='plugin.files.browse'] .seg :checked + span {
	background: var(--bg-4);
	color: var(--t1);
	box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
}
```

当控件位于 flex 列（`main`、一个 `ui.col`）中时，`align-self: flex-start` 使控件保持自己的宽度，否则它会被拉伸。

在 `state.view = "grid"` 时：

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-el-segmented.light.png" srcset="../figures/elements-el-segmented.light.png 2x" alt="A segmented control on a gray track with List, Grid and Tree; Grid is a raised white segment">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-el-segmented.dark.png" srcset="../figures/elements-el-segmented.dark.png 2x" alt="A segmented control on a gray track with List, Grid and Tree; Grid is a raised white segment">
</figure>

## 菜谱：键值网格

一个绘制为两列网格的定义列表，其中一个值带语气。

```lua
local function grid(rows)
	local kids = {}
	for _, r in ipairs(rows) do
		kids[#kids + 1] = ui.el("dt", { text = r[1] })
		kids[#kids + 1] = ui.el("dd", { text = r[2], tone = r.tone, title = r.title })
	end
	return ui.el("dl", { class = "facts" }, kids)
end

grid({
	{ "Branch", "main" },
	{ "Commit", "4f2a9c1", title = "4f2a9c1e0b…" },
	{ "Status", "failing", tone = "error" },
})
```

```css
[data-surface='plugin.ci.run'] dl.facts {
	display: grid;
	grid-template-columns: max-content 1fr;
	gap: 2px 16px;
	margin: 0;
}

[data-surface='plugin.ci.run'] .facts dt {
	color: var(--t3);
}

[data-surface='plugin.ci.run'] .facts dd {
	margin: 0;
}

[data-surface='plugin.ci.run'] .facts dd[data-tone='error'] {
	color: var(--bad);
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-el-grid.light.png" srcset="../figures/elements-el-grid.light.png 2x" alt="Two columns: dim keys Branch, Commit and Status; values main, 4f2a9c1 and failing in red">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-el-grid.dark.png" srcset="../figures/elements-el-grid.dark.png 2x" alt="Two columns: dim keys Branch, Commit and Status; values main, 4f2a9c1 and failing in red">
</figure>

要一个带 Tern 外观和复制功能的朴素键值列表，[     类型](/notes/tern/elements/data/#kv)更简短。
