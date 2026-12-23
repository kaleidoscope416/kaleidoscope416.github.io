---
title: "CSS 变量"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/styles/variables"
published: true
---

你的插件的样式表与 Tern 共用同一套调色板。每种颜色、线条、圆角、字体和网格长度都用 CSS 自定义属性，
而不要硬编码数值。这样，你的视图就能自动跟随用户的主题、明暗外观、对比度和透明度设置，以及字号，
无需任何额外工作。

本页列出插件样式表可以读取的每一个自定义属性，按家族分组。对每一个变量，它给出定义它的作用域，
以及你是否可以依赖它。样式表的加载与级联方式见[视图样式](/notes/tern/styles/)。Tern 支持的 CSS 语法
（`var()`、`light-dark()`、相对颜色、`color-mix()`）见[支持的 CSS](/notes/tern/styles/css/)。

## 这些值从哪里来

三层会设置这些变量，每层覆盖前一层：

1. **工具包默认值。** `theme.css` 在 `:root` 上定义设计 token。`highlight.css` 添加
   `--tk-*` 语法高亮颜色。`termview.css` 添加终端的 `--tv-*` 和 `--ansi*` 颜色。`surface.css`
   添加表面色调和 span 颜色（`--sf-*`）。
2. **Tern 应用的主题。** 对选定的主题变体，Tern 把这些属性内联写在根元素上：`--t1`…`--t4`、`--bg-1`、
   `--bg-4`、`--bg-5`、`--bg-6`、
   `--accent`、`--accent-ink`、`--accent-fill`、`--a1`、`--a2`、`--grad-ink`、`--ok`、`--ok-fill`、`--bad`、
   `--bad-fill`、`--warn`、`--warn-fill`、`--warn-mark`、`--live`、`--live-fill`、`--tv-bg`、
   `--tv-fg`、`--tv-cur`、`--tv-cur-ink`、`--tv-sel-a`、`--tv-sel-b`、`--ansi0`…`--ansi15`，主题的
   `--omp-<token>` 颜色，以及内部的 `--tn-*` 通道。`html.tn-themed`（`themes.css`）接着从这些值推导出
   `--bg-2`、`--bg-3`、`--fill-1`…`--fill-4`、`--l1`…`--l4`、各色相角色（`--accent-tint` 等）、
   `--glass-tint`、`--pop-filter`、`--modal-filter`、`--topbar-bg` 和 `--tv-sel`。用户的
   [CSS 主题](/notes/tern/guides/themes/#css-themes)会把它的规则叠加在这一切之上，每条声明都
   `!important`，并且排在插件添加的每张样式表之后。
3. **表面视图。** 在每个 region 元素（`.sf-main`、`.sf-dock`、`.sf-layer`）上，视图会设置网格度量
   `--sf-zoom`、`--sf-fs`、`--sf-lh` 和 `--sf-cw`，以及制表符宽度 `--sf-tab`。

所以下面工具包各表格里的值都是**默认值**。在 Tern 主题之下，第 2 层的变量持有该主题的颜色。变量名
不变，因此读名字就好，永远不要照抄十六进制值。

## 明暗模式

工具包的 `:root` 设置 `color-scheme: light`，而 `[data-theme='dark']`（Tern 设置在根元素上）设置
`color-scheme: dark`。大多数颜色 token 写作
`light-dark(<light>, <dark>)`，因此每一个都会按当前显示的外观解析。你不需要为 token 写暗色模式的
规则。当你需要自己的双色值时，也照这个方式写：

```css
.sf-card[data-role='plugin.deploy.summary'] {
	background: light-dark(var(--bg-4), var(--bg-5));
}
```

要在选择器里瞄准暗色外观，则用 `[data-theme='dark'] .your-selector`。主题写入的颜色已经是按当前变体
解析好的（每种外观一个值），所以第 2 层的变量是纯颜色，不是 `light-dark()` 对。

工具包里的暗色模式是平面的。`[data-theme='dark']` 会把 `--sheet-rim`、`--sheet-in` 和 `--sheet-drop`
替换为发丝线与阴影值，并把 `--cv-glow` 设为 `none`。

`prefers-contrast: more` 会用近乎纯黑/白的阶梯覆盖 `--t1`…`--t4`，并把 `--l1`…`--l3` 调暗，使用
`!important`（`motion.css`）。由于这些覆盖都经由变量进行，你的样式表读取这些 token 时就会跟随它们。

## 带后备值读取变量

`var(--name, fallback)` 在 `--name` 于该元素上未定义时使用后备值。对每个只存在于某些上下文的变量都要
用后备值：region 之外的网格度量，以及本页标记为内部的任何变量。

```css
/* the terminal font size inside a surface region, 12px elsewhere */
.sf-text[data-role='plugin.logs.line'] {
	font-size: var(--sf-fs, 12px);
}
```

后备值可以嵌套。Tern 自己的规则就这么写，例如一个 region 的文本颜色是
`var(--tv-fg, var(--t1))`。

要某个色相的半透明版本，用它对应的角色 token（见[色相角色](#hue-roles)），而不要自己写相对颜色；
要中性薄雾，用 `--fill-1`…`--fill-4`：

```css
.sf-row[data-role='plugin.ci.failed'] {
	background: var(--bad-tint);
	box-shadow: inset 2px 0 0 var(--bad);
}
```

## 稳定性

| 标记 | 含义 |
| --- | --- |
| **stable** | 主题契约的一部分。每个主题都会设置它或推导出它。可以放心在插件样式表中读取。 |
| **stable, read-only** | 可以放心读取。Tern 会按 region 或元素写入它，因此你设置的值会被覆盖或无效。 |
| **context** | 只在某些上下文中定义（某个特定元素、你自己设置的变量）。读取它时始终带后备值。 |
| **internal** | Tern 自己的窗口件或某一种 kind 的渲染器的布局管线。记录在此只是为了让你认得它。版本之间可能改变或消失。 |

## 工具包 token：文本与线条

在 `theme.css` 的 `:root` 上定义。这些是你最常用到的 token。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-variables-kit.light.png" srcset="../figures/styles-variables-kit.light.png 2x" alt="工具包颜色 token 的色板：文本与线条阶梯、accent 与状态颜色、承载白色文字的填充色，以及各表面背景色">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-variables-kit.dark.png" srcset="../figures/styles-variables-kit.dark.png 2x" alt="工具包颜色 token 的色板：文本与线条阶梯、accent 与状态颜色、承载白色文字的填充色，以及各表面背景色">
<figcaption>每个单元格是表面中的 <code>background: var(--name)</code>：工具包默认值，明色与暗色。Tern 主题会替换第 2 层的值。</figcaption>
</figure>

| 变量 | 是什么 | 明 / 暗默认值 | 主题 | 稳定性 |
| --- | --- | --- | --- | --- |
| `--t1` | 主文本。 | `#1b1c20` / `#ededed` | set（主题墨色） | stable |
| `--t2` | 次要文本。 | `#55575f` / `#a1a1a1` | set | stable |
| `--t3` | 元信息文本：标签、提示。 | `#6a6c74` / `#8a8a92` | set | stable |
| `--t4` | 微弱文本：禁用、占位符。 | `#b3b5bb` / `#55555c` | set | stable |
| `--l1` | 最淡的发丝线：分隔线、卡片描边环。 | 墨色 6% / 白色 7% | derived（`--t1` 的 6%） | stable |
| `--l2` | 发丝线，边框。 | 9% / 10% | derived（9%） | stable |
| `--l3` | 较强的边框。 | 14% / 15% | derived（14%） | stable |
| `--l4` | 最强的线条。 | 22% / 24% | derived（22%） | stable |
| `--glass-t1`…`--glass-t4`、`--glass-l1`、`--glass-l2` | 小块玻璃上的文本与发丝线（条、胶囊）：它们随玻璃背后的底衬翻转。 | — | not set | stable |

线条（`--l1`…`--l4`）只用于发丝线、标尺、分隔线和描边环。背景要用表面（`--bg-*`）或填充
（`--fill-*`）；把线条 token 当背景用，只适合绘制 1–2 px 粗线条的元素。

`prefers-contrast: more` 会覆盖 `--t1`…`--t4` 和 `--l1`…`--l3`。

## 工具包 token：accent 与状态

每个语义色相 H（`accent`、`ok`、`warn`、`bad`、`live`）都有一个基色和一组角色 token。按你要画的
东西选角色，永远不要自己混基色：

| 变量 | 是什么 | 明 / 暗默认值 | 主题 | 稳定性 |
| --- | --- | --- | --- | --- |
| `--accent` | Accent 色。 | `#3d6fff` / `#5a8cff` | set | stable |
| `--ok` | 成功。 | `#2fae74` / `#3ecf8e` | set | stable |
| `--warn` | 警告。 | `#d98a0b` / `#f5a524` | set | stable |
| `--bad` | 错误、破坏性操作。 | `#e5484d` / `#ff6166` | set | stable |
| `--live` | 运行中、待处理、活动状态（紫色）。 | `#a86af4` | set | stable |
| `--a1`、`--a2` | 品牌渐变的两个端点。 | `#44cfff`、`#3b6cff` | set | stable |
| `--grad` | `linear-gradient(135deg, var(--a1), var(--a2))`。 | — | 跟随 `--a1`/`--a2` | stable |
| `--grad-ink` | 在 `--grad` 上可读的文本颜色。 | `#05070b` | set | stable |
| `--ink-pen` | 橙色笔色（Tern 用它表示用户自己的消息）。 | `#e8552d` / `#ff7040` | 主题不设置 | stable |
| `--ink-pen-fill` | 放白色文字的 `--ink-pen`。 | `#b43f1e` / `#a9391b` | not set | stable |

### 色相角色

| 角色 | 用途 | 值 |
| --- | --- | --- |
| `--H` | 圆点、条、图标、描边、焦点边缘。永远不做表面上的文字，永远不放白字下面。 | 基色 |
| `--H-ink` | 表面上的彩色文本与字形。 | 在 `--bg-*` 上可读 |
| `--H-fill` | 白色文字或字形下面的实心地面（实心徽章、主按钮、勾选）。 | 相对 `#fff` 至少 4.5:1 |
| `--H-fill-hover`、`--H-fill-press` | 那个地面在悬停和按下时（`accent`、`ok`、`warn`、`bad`）。 | `--H-fill` 加深 |
| `--H-tint` | 薄雾：带色的卡片、行或芯片。 | 10% / 12% |
| `--H-tint-strong` | 更强的薄雾：选中、标记、活动芯片。 | 16% / 20% |
| `--H-border` | 带色的发丝线或描边环。 | 22% |
| `--H-ring` | 焦点环、活动边框、拖放目标、较强的带色标记。 | 55% |

```css
.sf-card[data-role='plugin.deploy.failed'] {
	background: var(--bad-tint);
	box-shadow: inset 0 0 0 1px var(--bad-border);
	color: var(--bad-ink);
}
```

## 工具包 token：表面与材质

| 变量 | 是什么 | 明 / 暗默认值 | 主题 | 稳定性 |
| --- | --- | --- | --- | --- |
| `--bg-1` | 下陷的字段：文本和搜索输入框、井。 | `#ededeb` / `#070709` | set | stable |
| `--bg-2` | 页面：窗口件、侧栏地面、标签条。 | `#efefec` / `#09090b` | 从主题的页面色推导；玻璃窗口中为半透明 | stable |
| `--bg-3` | 窗格内容坐落的底面。在主题之下，即终端背景。 | `#fbfbfa` / `#0f0f12` | `var(--tv-bg)`（玻璃窗口中半透明） | stable |
| `--bg-4` | 窗格上的卡片：一个设置组、一段代码块、一个表头、一张工具卡片。 | `#f6f6f5` / `#17171a` | set | stable |
| `--bg-5` | 抬升或悬停的卡片，次级抬升表面。 | `#f0f0ef` / `#1d1d20` | set | stable |
| `--bg-6` | 不透明的悬浮面：提高对比度下的弹窗和模态框、实心浮层。 | `#f5f5f4` / `#232326` | set | stable |
| `--fill-1` | 淡淡的薄雾（3%）：玻璃上的容器、斑马条纹。 | 墨色 3% / 白色 3% | derived | stable |
| `--fill-2` | 静止时的平面控件或悬停行（6%）、行内芯片、徽章地面。 | 6% | derived | stable |
| `--fill-3` | 悬停的控件、空闲时的选中、活动芯片（10%）。 | 10% | derived | stable |
| `--fill-4` | 按下时的控件或行（15%）。 | 15% | derived | stable |
| `--plate-light`、`--plate-dark` | 为明色或暗色页面绘制的透明图片下面的实心地面，在主题的地面会把它藏起来的地方（会话里的 SVG 图表或 Markdown 图片、图片查看器的舞台）。 | 两种外观下都是 `#fff` / `#000` | not set | stable |
| `--row-cur`、`--row-press` | 列表的当前行，以及该行按下时。 | `--fill-3` / `--fill-4` | derived | stable |
| `--sel-bg`、`--sel-shadow` | 选中项的底板及其阴影（分段控件、选择器）。 | — | derived | stable |
| `--row-focus` | 行的键盘焦点环（box-shadow）。 | accent 50% | derived | stable |
| `--pop-filter` | 一切悬浮物（菜单、弹窗、tooltip、toast、条、胶囊）的背景滤镜：液态玻璃。 | `glass()` | `glass(regular, var(--glass-tint))` | stable |
| `--pop-fill` | 那些悬浮物的背景；玻璃在它下面不需要再涂色。 | `transparent` | not set；提高对比度下用主题的弹窗色 | stable |
| `--modal-filter` | 模态卡片（调色板、选择器、对话框、浮层）的背景滤镜。 | `glass()` | `glass(regular, var(--glass-tint))` | stable |
| `--modal-fill` | 模态卡片的背景。 | `transparent` | not set；提高对比度下用主题的弹窗色 | stable |
| `--glass-tint` | 玻璃面朝之混合的颜色。 | — | 从主题的弹窗色推导 | internal |
| `--glass-hi` | 实心抬升控件的顶部内嵌高光（永远不用于玻璃，玻璃自己点亮边缘）。 | `#fff` / 白色 5% | not set | stable |
| `--fog` | 不透明的柔和填充。 | `#f3f4f7` / `#0f0f12` | not set | stable |
| `--dim` | 模态浮层背后的遮罩。 | `rgba(244,244,241,.5)` / `rgba(0,0,0,.55)` | not set | stable |
| `--rail` | 轨线与导引线的颜色。 | `rgb(96,120,178)` / `rgb(110,150,255)` | not set | stable |
| `--grid-dot` | 点阵网格的颜色。 | 墨色 10% / 白色 6.5% | not set | stable |
| `--topbar-bg` | 应用顶栏材质。 | 半透明页面 | derived | internal |
| `--sheet-a`、`--sheet-b` | 浮层背景的两个端点。 | 半透明白 / `var(--bg-4)` | not set | internal |
| `--sheet-rim` | 浮层边框渐变。 | 白色渐变 / 9% 白色发丝线 | 暗色覆盖 | internal |
| `--sheet-in` | 浮层内部高光（box-shadow）。 | — | 暗色覆盖 | internal |
| `--sheet-drop` | 浮层投影（box-shadow）。 | — | 暗色覆盖 | internal |
| `--tile-a`、`--tile-b` | 画廊瓦片背景的端点。 | — | not set | internal |
| `--cv-base`、`--cv-glow` | 画布基色及其环境光晕（暗色下为 `none`）。 | — | not set | internal |

在玻璃和悬浮容器（弹窗、菜单、调色板、浮层、对话框）内部，主题会把 `--bg-1`、`--bg-4`、`--bg-5`、
`--row-cur` 和 `--row-press` 重新绑定为薄雾色，所以写成 `var(--bg-4)` 的卡片在不透明窗格上和磨砂
浮层上都是对的。不要为玻璃做特殊分支。

## 工具包 token：形状、字体、动效、布局

| 变量 | 是什么 | 值 | 稳定性 |
| --- | --- | --- | --- |
| `--r-chip` | 芯片和标签的圆角。 | `6px` | stable |
| `--r-ctl` | 控件（按钮、字段）的圆角。 | `8px` | stable |
| `--r-card` | 卡片的圆角。 | `12px` | stable |
| `--r-panel` | 面板和浮层的圆角。 | `16px` | stable |
| `--sans` | UI 字体栈。 | `'Geist', -apple-system, 'SF Pro Text', system-ui, sans-serif` | stable |
| `--mono` | 等宽字体栈。 | `'Ioskeley Mono Term', ui-monospace, 'SF Mono', SFMono-Regular, Menlo, monospace` | stable |
| `--hand` | 手写体字体栈。 | `'Excalifont', 'Bradley Hand', 'Segoe Print', cursive` | stable |
| `--ease` | 通用缓动。 | `cubic-bezier(0.2, 0.7, 0.2, 1)` | stable |
| `--out` | 入场动画的 ease-out。 | `cubic-bezier(0.16, 1, 0.3, 1)` | stable |
| `--top`、`--side` | 工具包应用壳的顶栏高度与侧栏宽度（`56px`、`244px`；1360px 以下为 `224px`，`html.side-collapsed` 时为 `0px`）。 | — | internal |
| `--W`、`--H`、`--tw`、`--th`、`--CW`、`--CH` | 工具包画廊与画布的尺寸。 | — | internal |

表面 region 设置自己的字体。它的 `font-family` 是 `var(--tv-font, var(--mono))`，字号是
`--sf-fs`，所以在 mono 视图中，`--sans` 用于你刻意让它有别于终端字体的文本。以 `font: "sans"` 打开的
表面 region（class `sf-sans`，见[表面](/notes/tern/protocol/surfaces/#open-and-close)）则用
`400 13px/18px var(--sans)`，标识符用等宽数字、只有代码用 `--mono`；在那里，只对刻意让它有别于 UI
字体的东西设置字体。

在 `prefers-reduced-motion: reduce` 下，工具包把所有动画和过渡的时长设为 `0s`。缓动变量保持其值。

## 语法高亮 token

在 `highlight.css` 的 `:root` 上定义。高亮的代码（`code`、`diff` 和 `md` kind）用
`.tk-<name>` class 标记 token，每个 class 读取与之对应的变量。

| 变量 | Class | 明 / 暗默认值 | 稳定性 |
| --- | --- | --- | --- |
| `--tk-comment` | `.tk-comment` | `var(--t3)` | stable |
| `--tk-doc` | `.tk-doc` | `#35726b` / `#7bb9b0` | stable |
| `--tk-keyword` | `.tk-keyword` | `#8a3fd6` / `#c29bff` | stable |
| `--tk-function` | `.tk-function` | `#2448c4` / `#8fb6ff` | stable |
| `--tk-macro` | `.tk-macro` | `#a52a9a` / `#f08ade` | stable |
| `--tk-variable` | `.tk-variable` | `var(--t1)` | stable |
| `--tk-property` | `.tk-property` | `#325a86` / `#a8d1ee` | stable |
| `--tk-string` | `.tk-string` | `#1d7f52` / `#5fd39c` | stable |
| `--tk-escape` | `.tk-escape` | `#055c3e` / `#a0f8c5` | stable |
| `--tk-number` | `.tk-number` | `#b25e00` / `#f5b54a` | stable |
| `--tk-constant` | `.tk-constant` | `#737007` / `#e0da69` | stable |
| `--tk-type` | `.tk-type` | `#0b7894` / `#4fd2ee` | stable |
| `--tk-tag` | `.tk-tag` | `#b63b32` / `#f8907f` | stable |
| `--tk-heading` | `.tk-heading` | `#6744c5` / `#b6a5fd` | stable |
| `--tk-link` | `.tk-link` | `#0070a6` / `#6fc1f6` | stable |
| `--tk-operator` | `.tk-operator` | `#c2335f` / `#ff8db2` | stable |
| `--tk-punct` | `.tk-punct` | `var(--t2)` | stable |
| `--tk-inserted` | `.tk-inserted` | `var(--ok)` | stable |
| `--tk-deleted` | `.tk-deleted` | `var(--bad)` | stable |

要只在你自己的 block 中重新着色高亮，就把变量设置在一个限定了范围的选择器上：

```css
[data-surface='plugin.notes.main'] {
	--tk-keyword: var(--accent-ink);
	--tk-string: var(--ok);
}
```

## 终端 token

在 `termview.css` 的 `:root` 上定义。主题会在根元素上覆盖它们。表面 region 读取它们作为文本颜色和
字体。当你视图的某一部分应当看起来像终端网格时，就使用它们。

| 变量 | 是什么 | 明 / 暗默认值 | 主题 | 稳定性 |
| --- | --- | --- | --- | --- |
| `--tv-font` | 终端字体族。 | `var(--mono)` | Tern 按用户的字体设置，内联写在 stage 和 peek 根元素上 | stable |
| `--tv-bg` | 终端背景。 | `#fcfcfb` / `#0b0b0c` | set | stable |
| `--tv-fg` | 终端前景。 | `#1f2126` / `#e4e4e7` | set | stable |
| `--tv-cur` | 光标颜色。 | `#2b2d33` / `#e4e4e7` | set | stable |
| `--tv-cur-ink` | 光标下的文字。 | `#fcfcfb` / `#0b0b0c` | set | stable |
| `--tv-sel` | 选区填充。 | accent 的 20% / 32% | 从主题的选区色推导（22% / 34%） | stable |
| `--tv-sel-a`、`--tv-sel-b` | 选区薄雾的顶部和底部端点。设置后会取代扁平的 `--tv-sel`。 | 未定义 | set | context |
| `--tv-m1` | 搜索匹配高亮（mark 组 1）。 | 琥珀色的 42% / 34% | not set | stable |
| `--tv-m2` | 当前匹配高亮（mark 组 2）。 | accent 的 26% / 34% | 跟随主题的 `--accent` | stable |
| `--tv-m3` | mark 组 3。 | `--live` 的 24% / 32% | 跟随主题的 `--live` | stable |
| `--ansi0` … `--ansi15` | 16 个 ANSI 颜色：0–7 为普通色（黑、红、绿、黄、蓝、洋红、青、白），8–15 为亮色。 | Tern 自带的调色板（`--ansi1` 是 `#cf3a3f` / `#ff6166`） | 从主题设置 | stable |

ANSI 颜色就是主题的真实调色板。要让一个插件颜色匹配 shell 程序会打印的"红色"，就用
`var(--ansi1)`。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-variables-terminal.light.png" srcset="../figures/styles-variables-terminal.light.png 2x" alt="终端 token 与十六种 ANSI 颜色的色板">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-variables-terminal.dark.png" srcset="../figures/styles-variables-terminal.dark.png 2x" alt="终端 token 与十六种 ANSI 颜色的色板">
<figcaption><code>termview.css</code> 中的 <code>--tv-*</code> 与 <code>--ansi*</code> 默认值。在 Tern 主题之下，它们持有主题的颜色。</figcaption>
</figure>

Tern 把以下属性内联写在终端元素 `.tv` 上。它们只在终端窗格内部定义，所以读取时要带后备值。

| 变量 | 是什么 | 稳定性 |
| --- | --- | --- |
| `--tv-fs` | 终端字号，单位 px。 | internal |
| `--tv-lh` | 终端行高，单位 px。 | internal |
| `--tv-px`、`--tv-py` | 网格的水平和竖直内边距。 | internal |
| `--tv-aside` | 停靠在窗格右边缘的浮层（`prefs` kind）的宽度。在 region 内部用 `--sf-zoom` 去除它。 | internal |
| `--tv-dock-h` | dock 的高度，写在 scroll-back 胶囊上。 | internal |

在表面内部，用 `--sf-fs`、`--sf-lh` 和 `--sf-cw` 取代 `--tv-fs`/`--tv-lh`。它们用 region 缩放后的
px 表示，始终保持精确。

## 表面网格度量

每当终端字体、UI 字号、单元格尺寸或制表符宽度变化时，视图就把它们内联设置在每个 region 元素
（`.sf-main`、`.sf-dock`、`.sf-layer`）上。它们继承进每个节点。

| 变量 | 是什么 | 稳定性 |
| --- | --- | --- |
| `--sf-fs` | 终端字号，以 region 的 px 表示。即 region 的 `font-size`（后备 `12px`）。 | stable, read-only |
| `--sf-lh` | region 的行高：终端行高（单元格高度），在 sans region（`.sf-sans`）中为 `18px`。即 region 的 `line-height`（后备 `17px`）。 | stable, read-only |
| `--sf-grid-lh` | 终端行高，在每个 region 中都有；mono kind（`code`、`diff`、`ansi` 等）在 sans region 中使用它。 | stable, read-only |
| `--sf-cw` | 终端单元格宽度（网格字体的一个 `ch`）。 | stable, read-only |
| `--sf-zoom` | region 的 CSS `zoom`（UI 字号 ÷ 13），一个普通数字。宿主 px 长度要除以它。 | stable, read-only |
| `--sf-tab` | `code`、`diff` 和 Markdown 代码中每个制表位的列数：Tern 的 Tab width 设置，一个可直接用于 `tab-size` 的普通数字。 | stable, read-only |

Tern 的样式表是按 13px 字体设计的，每个 region 按 UI 字号除以 13 缩放（设置 › 外观；终端字号，除非
用户把它单独设置过）。所以你样式表里的纯 px 会随视图周围的界面一起缩放。视图写入的终端度量已除以
zoom，因此缩放后在屏幕上是精确的：当两个字号一致时 `--sf-fs` 读作 `13px`，而 `--sf-lh` 和
`--sf-cw` 是同一设计单位下的单元格高与宽。按终端字号阅读的文本用 `--sf-fs`；长度必须精确落在网格
上时用 `--sf-lh` 和 `--sf-cw`。属性尺寸会编译成这些值：`"40ch"` 变成 `calc(40 * var(--sf-cw))`，
`"10lines"` 变成 `calc(10 * var(--sf-lh))`。

```css
/* a gutter exactly six cells wide, a list exactly eight lines tall */
.sf-row[data-role='plugin.blame.line'] > :first-child {
	width: calc(6 * var(--sf-cw));
}
.sf-list[data-role='plugin.blame.commits'] {
	max-height: calc(8 * var(--sf-lh));
}
```

## 表面节奏与填充

在 `surface.css` 的 `:root` 上定义。

| 变量 | 是什么 | 明 / 暗默认值 | 稳定性 |
| --- | --- | --- | --- |
| `--sf-block-gap` | `main` 中 block 之间的间隔（`.sf-main` 是带此 gap 的 flex 纵向列）。 | `16px` | stable |
| `--sf-inner-gap` | 同一 block 内部件之间的间隔（一张卡片的 body 行）。 | `8px` | stable |
| `--sf-card-bg` | 卡片背景（`.sf-card`）。 | `--bg-4` | stable |
| `--sf-shade` | 淡淡的阴影填充（代码行号沟槽、卡片头部）。 | `--fill-1` | stable |

Tern 控制节点之间的间距。程序从不发送它。要改变你 block 里的节奏，就在你的 region 上覆盖这些值：

```css
.sf-main[data-surface='plugin.todo.board'] {
	--sf-block-gap: 10px;
	--cn-gap: 10px; /* the Console chat style */
}
```

在 Console chat 样式下，`main` 用 `--cn-gap`（由 `.sf-chat-console` 设在 region 上）而不是
`--sf-block-gap` 来间隔它的 block，所以两者都要设。

## 色调颜色

在 `surface.css` 的 `:root` 上定义。其他色调直接使用工具包的颜色（见下表）。

| 变量 | Tone | 默认值 | 稳定性 |
| --- | --- | --- | --- |
| `--sf-info` | info | `--data-4` | stable |
| `--sf-user` | user | `var(--ink-pen)` | stable |

### 色调如何解析

每个带 `tone` 属性的节点都会得到 `data-tone="<tone>"`。在 `surface.css` 中，每种 tone 在该元素上
设置一个变量，`--tc`：

| `[data-tone]` | `--tc` |
| --- | --- |
| `neutral` | `var(--t1)` |
| `accent` | `var(--accent)` |
| `info` | `var(--sf-info)` |
| `success` | `var(--ok)` |
| `warning` | `var(--warn)` |
| `error` | `var(--bad)` |
| `pending` | `var(--live)` |
| `muted` | `var(--t3)` |
| `user` | `var(--sf-user)` |

每个 region 以 `--tc: var(--t1)` 开始。对 tone 敏感的 kind 用 `--tc` 以及由它做成的相对颜色上色。
例如徽章用 `color: var(--tc)`、`background: rgb(from var(--tc) r g b/10%)`
和 `box-shadow: inset 0 0 0 1px rgb(from var(--tc) r g b/22%)`。你的样式表也可以照做，这样规则就会
跟随节点携带的任何 tone：

```css
.sf-card[data-role='plugin.ci.job'] {
	border-left: 3px solid var(--tc);
	background: rgb(from var(--tc) r g b/6%);
}
```

要改写你 block 里的某一种 tone，就把 `--tc` 设置在带色的元素上，选择器的优先级至少要和 tone 规则
一样高：

```css
[data-surface='plugin.ci.main'] [data-tone='warning'] {
	--tc: var(--ansi3);
}
```

`--tc` 读取是稳定的。只在没有 `data-tone` 的元素上自己设置它。否则 tone 规则会凭优先级胜出。

## Span token 颜色

在 `surface.css` 的 `:root` 上定义。span 的样式 token 会变成 `.sf-t-<token>` class。每个带颜色的
token 读取一个 `--sf-c-<token>` 变量，它优先取最近的 omp token 的主题颜色
（[主题 token 颜色](#theme-token-colors)），主题没有时取 Tern 自己的颜色：

| 变量 | Class | 默认值 | 稳定性 |
| --- | --- | --- | --- |
| `--sf-c-muted` | `.sf-t-muted` | `--omp-muted`，否则 `var(--t3)` | stable |
| `--sf-c-dim` | `.sf-t-dim` | `--omp-dim`，否则 `var(--t4)` | stable |
| `--sf-c-accent` | `.sf-t-accent` | `--omp-accent`，否则 `var(--accent-ink)` | stable |
| `--sf-c-success` | `.sf-t-success` | `--omp-success`，否则 `var(--ok)` | stable |
| `--sf-c-warning` | `.sf-t-warning` | `--omp-warning`，否则 `var(--warn)` | stable |
| `--sf-c-error` | `.sf-t-error` | `--omp-error`，否则 `var(--bad)` | stable |
| `--sf-c-info` | `.sf-t-info` | `--omp-syntaxType`，否则 `var(--sf-info)` | stable |
| `--sf-c-link` | `.sf-t-link`、`.sf-link` | `--omp-mdLink`、`--omp-accent`，否则 `var(--accent)` | stable |
| `--sf-c-num` | `.sf-t-num` | `--omp-syntaxNumber`，否则 `#b25e00` / `#f5b54a` | stable |
| `--sf-c-path` | `.sf-t-path`（其 `.dir` 部分用 `--sf-c-muted`） | `--omp-statusLinePath`、`--omp-mdLinkUrl`，否则 `var(--t1)` | stable |
| `--sf-c-key` | `.sf-t-key` | `var(--t2)` | stable |
| `--sf-c-ins` | `.sf-t-ins` | `--omp-toolDiffAdded`、`--omp-success`，否则 `var(--ok)` | stable |
| `--sf-c-del` | `.sf-t-del` | `--omp-toolDiffRemoved`、`--omp-error`，否则 `var(--t3)` | stable |
| `--sf-c-code` | `.sf-t-code` | `--omp-mdCode`，否则 `currentColor` | stable |

其余 span token 不使用颜色变量。`strong` 用 `color: var(--t1)` 加 600 字重。`em`、
`mono`、`icon` 和 `hide` 只设置样式、等宽数字、字体或可见性。`mark` 用
`--accent-tint-strong` 填充。`typo` 用 `--bad` 画拼写圆点。`code` 和 `key` 加上
`--fill-2`/`--l1` 填充。

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-variables-surface.light.png" srcset="../figures/styles-variables-surface.light.png 2x" alt="九种 tone 的 --tc 色板，以及十四种 --sf-c span token 颜色的色板">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-variables-surface.dark.png" srcset="../figures/styles-variables-surface.dark.png 2x" alt="九种 tone 的 --tc 色板，以及十四种 --sf-c span token 颜色的色板">
<figcaption>上：<code>var(--tc)</code> 在带各种 <code>tone</code> 的 <code>el</code> 上。下：<code>var(--sf-c-&lt;token&gt;)</code>；<code>--sf-c-code</code> 是 <code>currentColor</code>，即 region 的文本颜色。</figcaption>
</figure>

接受颜色 `token` 的 kind（图表系列、meter 部件、effort）以同样的方式解析它。语义 token 变成
`var(--sf-c-<token>)`；omp token 变成 `var(--omp-<token>, …)` 叠在最近语义 token 的值之上。于是重新
着色 `--sf-c-success` 也会给 `token = "success"` 的 meter 部件重新着色。

```css
/* make "muted" spans quieter only in this block */
[data-surface='plugin.logs.main'] {
	--sf-c-muted: var(--t4);
}
```

完整的 span token class 列表见[视图样式](/notes/tern/styles/)。

### 主题 token 颜色

Tern 的主题就是 omp 主题（[自定义主题](/notes/tern/guides/themes/)），Tern 会把主题对 omp 各文本 token 自己
的颜色以 `--omp-<token>` 的形式设置在根元素上：`--omp-mdHeading`、
`--omp-syntaxKeyword`、`--omp-toolDiffAdded`，以及[文本与代码](/notes/tern/elements/text/#program-theme-tokens)
中列出的其余名字，但 `…Bg` 填充除外。每个都已经被重新调光，可在终端背景、代码块和弹窗上阅读。主题
省略的 token 不会被定义，所以读取时总要带后备值。

它们给 omp 的颜色会着色的东西着色：用 omp token 设置样式的 span（`toolTitle`、`statusLineModel`）
先读自己的变量、再读语义 class 的变量，高亮代码先读 `syntax*` 系列、再读 `--tk-*` 颜色，markdown 读
`mdHeading`、`mdLink`、`mdCode`、`mdQuote`、`mdQuoteBorder`、
`mdListBullet`、`mdHr` 和 `mdCodeBlock`，`md` 节点声明的链接（`links`）读
`mdExtensionLink`。

```css
/* a plugin's section titles in the theme's heading color */
[data-surface='plugin.ci.main'] .title {
	color: var(--omp-mdHeading, var(--t1));
}
```

## 卡片、选中与标记填充

Tern 用工具包 token 绘制这些；在你的 region 上用一条规则改写它们：

| 什么 | Token |
| --- | --- |
| `success`、`error`、`pending` 卡片 | `--ok-tint`、`--bad-tint`、`--live-tint` |
| `user` 或 `info` 卡片 | `--accent-tint` |
| 其他卡片 | `--bg-4` |
| 选中的列表项 | `--row-cur` |
| `mark` span | `--accent-tint-strong` |
| 状态栏 | `--bg-2` |

例如：

```css
/* give a plugin's selected list rows and highlights a green wash */
[data-surface='plugin.todo.main'] .sf-list .sel,
[data-surface='plugin.todo.main'] .sf-t-mark {
	background: var(--ok-tint-strong);
}
```

## 逐元素变量

少数几种 kind 会在自己的元素上内联写一个变量。这些值由渲染器持有。列出它们是为了让你能在针对该
kind 的规则里读取。它们全部是 **internal**。

| 变量 | 设置在 | 是什么 |
| --- | --- | --- |
| `--tc` | 任何 `[data-tone]` 元素、每个 region | 节点的 tone 颜色（见[色调如何解析](#how-tones-resolve)）。读取稳定。 |
| `--sf-gw` | `code`、`diff` | 行号沟槽宽度。 |
| `--ind`、`--ind-unit` | `diff` 行 | 缩进宽度与缩进单位，以 `--sf-cw` 计。 |
| `--sf-clamp` | 带预览的折叠 `card`/`section`（`.clamped`）、`tool` 主体 | 钳制高度，单位 px。 |
| `--sf-clip` | `term` | 内嵌终端的裁剪高度。 |
| `--sf-depth` | `agent` | 嵌套深度，0–6。 |
| `--sf-meter` | `meter` | 值，0–1。只在值已知时写入（未知值会加 `.unknown`）。 |
| `--sf-mt-gap` | `meter`（读取） | 轨道上标记周围的间隔（后备 `14px`）。你可以设置它。 |
| `--d` | `tree` 行 | 行深度（缩进 `calc(var(--d) * 14px)`）。 |
| `--sh-lo`、`--sh-mid`、`--sh-hi` | 带 `palette` 的 `shimmer` | 低、中、高三档颜色，形如 `var(--sf-c-<token>)`。后备 `--t3`、`--t2`、`--t1`。 |
| `--sh-band` | `shimmer`、`fx = "shimmer"`（读取） | 扫过条带的宽度（后备 `5em`，约十个字符）。你可以设置它。 |
| `--chart-c` | `chart` | 来自其 `token` 的系列颜色（默认 `var(--accent)`）。 |
| `--v`、`--x`、`--at` | `chart` 条形与热力图单元格 | 条的高度（0–1）、条或列的索引、月份标签所在的列。 |
| `--pf-room` | `prefs` 菜单 | 一个展开菜单的空间，单位 px。 |
| `--sf-spindle` | 加载动画（spinner） | `still` 让 spinner 停在静止帧。`.sf-still`、`.sf-paused`、`.sf-covered` 和减少动效会设置它。 |

## 示例

一个跟随主题、节点 tone 和终端网格的状态徽章与卡片：

```lua
local ui = tern.ui

local function view(state)
	return {
		main = ui.card({ "Deploy ", ui.span(state.version, "accent") }, {
			ui.badge(state.ok and "live" or "failed", state.ok and "success" or "error"),
		}),
	}
end
```

```css
[data-surface^='plugin.deploy.'] .sf-badge {
	border-radius: var(--r-chip);
	background: light-dark(rgb(from var(--tc) r g b/8%), rgb(from var(--tc) r g b/14%));
	box-shadow: inset 0 0 0 1px rgb(from var(--tc) r g b/24%);
	padding: 0 var(--sf-cw);
}
[data-surface^='plugin.deploy.'] .sf-card {
	border-radius: var(--r-card);
	margin-bottom: calc(var(--sf-lh) / 2);
}
[data-surface^='plugin.deploy.'] .sf-t-accent {
	color: var(--accent-ink);
	font-weight: 600;
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-variables-deploy.light.png" srcset="../figures/styles-variables-deploy.light.png 2x" alt="一张标题为 Deploy v1.4.2 的卡片，版本号用加粗的 accent 墨色，旁边有一个绿色的 live 徽章">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-variables-deploy.dark.png" srcset="../figures/styles-variables-deploy.dark.png 2x" alt="一张标题为 Deploy v1.4.2 的卡片，版本号用加粗的 accent 墨色，旁边有一个绿色的 live 徽章">
<figcaption><code>state.version = "v1.4.2"</code> 且 <code>state.ok = true</code> 时的视图。</figcaption>
</figure>

一个看起来像终端的面板，使用主题自己的 ANSI 颜色：

```css
.sf-col[data-role='plugin.logs.console'] {
	background: var(--tv-bg);
	color: var(--tv-fg);
	font-family: var(--tv-font, var(--mono));
	border: 1px solid var(--l2);
	border-radius: var(--r-ctl);
}
.sf-col[data-role='plugin.logs.console'] .sf-t-error {
	color: var(--ansi1);
}
.sf-col[data-role='plugin.logs.console'] .sf-t-warning {
	color: var(--ansi3);
}
```
