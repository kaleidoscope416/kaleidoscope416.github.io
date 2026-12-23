---
title: "支持的 CSS"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/styles/css"
published: true
---

StencilKit 的引擎（`stencil-ui`）在没有浏览器的情况下为 StencilKit 应用和 Tern 的插件视图设置样式。它接受一个已定义的 CSS 子集，外加少量 Stencil 扩展。本页精确列出该引擎接受什么、忽略什么、拒绝什么；[CSS 速览](/notes/tern/styles/css-summary/)是简短版清单。关于 Tern 插件的样式表来自哪里，见 [Tern 插件与 TSP 样式表](#tern-插件与-tsp-样式表)和[视图样式](/notes/tern/styles/)；主题变量见 [CSS 变量](/notes/tern/styles/variables/)。

## 错误

解析器从不让整个样式表失败。它会丢弃自己无法使用的内容并保留其余部分，并按行和列报告每个错误（`Document::add_sheet` 会返回这些信息）：

| 情况 | 结果 |
| --- | --- |
| 未知属性 | 声明被丢弃，错误 `unknown property` |
| 已知属性、值无效 | 声明被丢弃，报错 |
| 被忽略的属性（见下文） | 声明被静默丢弃 |
| 不支持的选择器、伪类或伪元素 | 整条规则（其所有选择器）被丢弃，报错 |
| 不支持的 at 规则（`@import`、`@supports` 等） | at 规则被丢弃，错误 `unsupported at-rule` |
| 不支持的媒体或容器查询 | 条件块被丢弃，报错 |
| 解析不出结果的 `var()` 且没有回退值 | 该属性对该元素按 `unset` 处理（不报错） |
| 解析出无效值的 `var()` | 该属性对该元素按 `unset` 处理（不报错） |

为兼容 Web 样式表，以下属性会被接受并静默丢弃、不报错：
`-moz-osx-font-smoothing`、`text-rendering`、`-webkit-tap-highlight-color`、`-webkit-box-orient`。

## 语法

### 规则与嵌套

样式规则、`@media`、`@layer`、`@scope`、`@container`、`@starting-style`、`@keyframes`（还有 `@-webkit-keyframes`）以及
`@font-face` 是仅有的几种规则。CSS 嵌套可用，并在解析时展平为普通规则：

```css
.my-panel {
	padding: 8px;

	& .title { font-weight: 600; }   /* .my-panel .title */
	> .row { display: flex; }        /* .my-panel > .row */
	.note { opacity: .7; }           /* .my-panel .note (no & means descendant) */
	&.busy { cursor: progress; }     /* .my-panel.busy */
	.dark & { color: white; }        /* .dark .my-panel */

	@media (max-width: 600px) { padding: 4px; }

	color: gray;  /* after nested rules: a later rule of its own, so it wins ties */
}
```

- `&` 代表父选择器列表。每个 `&` 都按最具体的父级计算特异性。
- 不带 `&` 的嵌套选择器是相对的：以 `>` 或 `+` 开头时使用该组合器，否则为后代关系。
- 嵌套选择器不能既以组合器开头又包含 `&`。
- 选择器以伪元素结尾的规则内不能再嵌套任何东西。
- 样式规则内只能嵌套 `@media` 和 `@starting-style`。嵌套的 `@keyframes` 是错误。

### `!important`

`!important` 对任何声明都有效，自定义属性也不例外。级联先应用所有普通声明，再应用所有 `!important`
声明，因此重要声明胜过任何普通声明。

### 级联顺序

对同一个元素，声明按以下顺序取胜（后者胜出）：

1. Tern 的 user-agent 样式表。
2. 作者规则（先是 Tern 内置样式表，再是插件样式表），按级联层（见 [`@layer`](#layer)），再按特异性，再按样式表顺序，再按表内位置。由于插件样式表在 Tern 的之后注册，你的规则会胜过 Tern 的层和特异性都相同的规则。
3. 元素的内联样式。
4. 然后是 `!important` 声明：作者规则按层的逆序（未分层最低，第一个层最高），然后是 CSS 主题，然后是内联 `!important`。

CSS 主题（[Themes](/notes/tern/guides/themes/)）把每条声明都视为 `!important`：它胜过所有作者规则和内联样式，只有内联 `!important` 能胜过它。

正在运行的过渡，然后是 CSS 动画，再是脚本动画，会覆盖在级联值之上。它如何与 Tern 自身的类配合，见
[视图样式](/notes/tern/styles/)。

### CSS 全局关键字

每个属性都接受 `inherit`、`initial` 和 `unset`。不支持 `revert` 和 `revert-layer`。`all`
属性只接受这三个关键字。

### 继承

下表中标"Inherited: yes"的属性默认继承；其余重置为初始值。自定义属性总是继承。

## 值

### 长度与百分比

| 单位 | 含义 |
| --- | --- |
| `px` | CSS 像素 |
| `in`, `cm`, `mm`, `q`, `pt`, `pc` | 绝对单位，按每英寸 96 CSS px |
| `em`, `rem` | 分别是元素的文档根字号（`font-size` 中的 `em` 使用父级的字号） |
| `ex`, `cap` | 字体的 x 高度和大写高度 |
| `ch`, `ic` | 分别是字体中 `0` 和 `水` 的进距；不可用时回退到 `0.5em` 和 `1em` |
| `lh`, `rlh` | 分别是元素的和文档根的行高 |
| `vw`, `vh` | 窗口宽度或高度的 1% |
| `vmin`, `vmax` | 较小或较大窗口维度的 1% |
| `vi`, `vb` | 按根书写模式计的窗口行内或块维度的 1% |
| `%` | 相对属性参照（包含块等）的百分比 |
| `0` | 裸零是长度 |

此处未列出的单位（例如 `dvh`）会被以 `unsupported length unit` 拒绝。SVG 几何与描边长度还接受以 SVG 用户
单位表示的裸数字。相对长度在继承之前先换算成像素；百分比仍可能依赖接收属性的参照。

### 数学函数

`calc()`、`min()`、`max()` 和 `clamp()` 在任何接受长度或百分比的地方都可用，并且可以嵌套。它们接受 `+`、
`-`、`*`、`/`、括号以及上述长度单位：

```css
.side { width: clamp(160px, 30%, 320px); }
.gap  { margin-top: calc(1em + 2px); }
```

时间和角度也可用数学函数（`calc(2 * 30ms)`、`calc(var(--n) * 6deg)`），并在解析时折叠求值。其他数学函数
（`round()`、`abs()`、`sin()` 等）会被拒绝。

### 其他单位

| 类型 | 单位 |
| --- | --- |
| `<time>` | `s`, `ms` |
| `<angle>` | `deg`, `rad`, `grad`, `turn`（允许裸 `0`） |
| 网格轨道 | `fr` |

### 颜色

| 语法 | 说明 |
| --- | --- |
| `#rgb` `#rgba` `#rrggbb` `#rrggbbaa` | 十六进制 |
| 具名颜色（`red`、`rebeccapurple` 等） | 所有 CSS 具名颜色 |
| `transparent`, `currentColor` | `currentColor` 保持活性，跟随元素的 `color` |
| `rgb()` / `rgba()` | 传统逗号语法和现代空格语法（带 `/ alpha`） |
| `hsl()` / `hsla()` | 色相为数字或 `deg`；饱和度和亮度为百分比。逗号或空格语法皆可。 |
| `oklab()`, `oklch()` | 现代语法，允许 `none` 分量（`rgb()` 和 `hsl()` 不接受 `none`） |
| 相对颜色：`rgb(from <color> r g b / a)` | 还有 `hsl(from …)`（`h s l`）、`oklab(from …)`（`l a b`）、`oklch(from …)`（`l c h`），支持 `alpha` 和对通道做数学运算。源头不能是 `currentColor`。 |
| `color-mix(in <space> [<hue-method> hue], <color> [<p>%], <color> [<p>%])` | 色彩空间：`srgb` `srgb-linear` `hsl` `hwb` `lab` `lch` `oklab` `oklch` `xyz` `xyz-d50` `xyz-d65`。色相方法：`shorter` `longer` `increasing` `decreasing`。百分比 0–100%，不能同时为零。操作数不能是 `currentColor`。 |
| `light-dark(<light>, <dark>)` | 按元素从其计算后的 `color-scheme` 选择分支：列出了 `dark` 而未列出 `light` 时取 `dark`，否则取 light。可用于任何值以及自定义属性内部。 |

`hwb()`、`lab()`、`lch()` 和 `color()` 在这里不是颜色函数（它们只是 `color-mix()` 的空间名）；它们会被以
`unsupported color function` 拒绝。系统颜色（`Canvas`、`ButtonText` 等）会被拒绝。

### 自定义属性与 `var()`

`--name: <anything>` 声明一个自定义属性；它继承。`var(--name)` 和 `var(--name, fallback)` 可用于任何值，
在回退值内部也能嵌套，并且可以引用其他自定义属性。引用成环，或链条超过 32 层深，都会像变量缺失一样失败。
含 `var()` 或 `light-dark()` 的值会在替换之后逐元素校验，因此含 `var()` 的简写只在那时展开。不支持
`@property`：自定义属性无类型，且不参与动画。

### 位置

`<position>`（`background-position`、`mask-position`、`object-position`、`transform-origin` 以及径向或锥形
渐变的 `at`）接受一、二或四个分量：`center`、`left 20%`、`30% 8px`、`right 8px bottom 4px`。关键字有
`left`、`right`、
`top`、`bottom` 和 `center`。三分量位置（`left 10px top`）会被拒绝。

### 图像

`background-image`、`mask-image` 和 `list-style-image` 接受 `none`、`url()`、`linear-gradient()`、
`repeating-linear-gradient()`、`radial-gradient()`、`repeating-radial-gradient()`、`conic-gradient()` 以及
`repeating-conic-gradient()`：

- 线性方向：`<angle>` 或 `to <side or corner>`（默认：to bottom）。
- 径向：`circle` / `ellipse`、`closest-side` / `closest-corner` / `farthest-side` / `farthest-corner` 或显式
  尺寸、`at <position>`（默认：ellipse、farthest-corner、at center）。
- 锥形：`from <angle>` 指定扫掠起点，自正上方顺时针；以及 `at <position>`（默认：from
  `0deg`，at center）。其停靠点位置是角度或整圈的百分比（`90deg` 即 `25%`）。
- 每个渐变可在其方向或几何之前或之后带 `in srgb` 或 `in srgb-linear`。CSS 渐变默认 `srgb`，并以预乘
  alpha 插值。
- 颜色停靠点可带一或两个位置；一个渐变至少需要两个停靠点。停靠点颜色不能是 `currentColor`。
- `repeating-` 形式重复其停靠范围：沿渐变线成条纹，自中心向外成同心环，绕中心成扇形。
- 两个锥形渐变之间的动画会转动 `from`：`conic-gradient(from 0deg, …)` 变到
  `conic-gradient(from 360deg, …)` 会让颜色转一整圈。
- `background-image` 和 `mask-image` 可以加载 `data:` 图像，或在插件的全局样式表中加载该插件的文件
  （[Chrome 与样式](/notes/tern/guides/chrome/#images-url)）。`mask-image` 还可以用 `url(#id)` 引用本地 SVG
  `<mask>`。作用域样式表拒绝一切 `url()` 值。文档自行解码不含文本的 `data:` SVG；其他图像（文件、`data:`
  光栅图、含 `<text>` 的 `data:` SVG）来自宿主安装的 URL 加载器（`Document::set_url_loader`；应用会列出
  `stencil_ui_loaders::Files`），它在 UI 线程之外读取并解码：这样的图像在加载完成后才绘制。SVG 图像的
  `<text>` 使用文档的字体绘制（已安装的字体和应用注册的字体族）；没有加载器时，`data:` SVG 的文本不会被绘制。

```css
.linear  { background: linear-gradient(135deg, var(--a1), var(--a2)); }
.stripes { background: repeating-linear-gradient(45deg, var(--accent) 0 6px, transparent 6px 12px); }
.radial  { background: radial-gradient(circle closest-side, #fff, var(--accent) 70%, transparent 72%); }
.rings   { background: repeating-radial-gradient(circle, var(--accent) 0 3px, transparent 3px 8px); }
.layers  {
	background:
		radial-gradient(circle at 25% 30%, rgb(255 255 255 / 60%), transparent 40%),
		linear-gradient(to right, var(--ok), var(--accent));
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-css-gradients.light.png" srcset="../figures/styles-css-gradients.light.png 2x" alt="Five tiles: a diagonal blue linear gradient, blue diagonal stripes, a white-to-blue radial disc, blue concentric rings, and a green-to-blue gradient with a white highlight layered on top">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-css-gradients.dark.png" srcset="../figures/styles-css-gradients.dark.png 2x" alt="Five tiles: a diagonal blue linear gradient, blue diagonal stripes, a white-to-blue radial disc, blue concentric rings, and a green-to-blue gradient with a white highlight layered on top">
<figcaption>上面的五条规则，各对应一块。</figcaption>
</figure>

`image-set()` 和 `cross-fade()` 会被以 `unsupported image function` 拒绝。Stencil 增加了五个原生图像函数。
坐标相对于盒子的左上角；百分比是相对其宽度或高度的，半径百分比相对其较短边：

| 函数 | 绘制内容 |
| --- | --- |
| `color-field(anchor(<color>, <x> <y>, <radius> [, <ax> <ay>, <fx> <fy>, <px> <py>])#)` | 柔和的颜色斑块，各自在其半径处淡出。可选的三元组让锚点漂移：每个轴的振幅（长度）、频率（弧度每秒）和相位，在 `-stencil-time` 处采样。 |
| `flux(<heat>, <color>, <color>)` | 从第一种颜色到第二种颜色的渐变，其中有能量向第二种颜色方向流动，在 `-stencil-time` 处采样。`<heat>`（0–1）决定运动量：0 时静止，然后是逐渐变亮加速的漂移噪声，大约从 0.3 起出现明亮的丝缕，接近 1 时是带闪烁火花的火焰。每种运动都以 60 s 为周期重复，因此 `-stencil-time` 从 `0s` 到 `60s` 线性循环不会跳变。 |
| `mesh-gradient(vertices(vertex(<color>, <x> <y>)#), triangles(triangle(<i> <j> <k>)#))` | 三角形，颜色在顶点之间插值。至少需要三个顶点；索引从 0 开始且互不相同。 |
| `omp-intro(glyphs \| braille burst \| band \| mark, <ink>, <color>#{4} [, <x> <y> <width>, <clear> <sky>])` | omp 的欢迎开场，以 ASCII 字形或盲文点绘制，每个盒子一层。`burst` 覆盖整个面板，地平线在盒子中部：一道波穿过它，omp 的标记大张在 composer 之上，然后标记收缩到 lockup 上（其中点在地平线之右 `<x>`、之上 `<y>`，其 logo 图像宽 `<width>`），其余部分消散；`<clear>` 和 `<sky>` 是从地平线到 composer 顶部以及到面板顶部的空间。它在 `-stencil-time` 下从 `0s` 运行到 `1.75s`，之后什么都不画。`band` 是留在地平线上方（盒子底边）的天空：漂移的字形云或盲文丘陵。`mark` 以介质色填满 omp 的标记，居中于盒子，与其 logo 图像中一样。`<ink>` 为格子着色；四种颜色（omp 的粉、紫、青和蓝）照亮波并填满标记。带状和标记也随 `-stencil-time` 运动。 |
| `perimeter-gradient(<radius>, <phase>, <color-stops>)` | 颜色停靠点沿一个圆角为 `<radius>` 的圆角矩形顺时针排布；`<phase>`（圈数）旋转起点。 |

```css
.field {
	border-radius: 10px;
	background: color-field(
		anchor(var(--a1), 20% 30%, 90%),
		anchor(var(--a2), 80% 70%, 90%),
		anchor(var(--ok), 75% 0, 50%));
}
.mesh {
	border-radius: 10px;
	background: mesh-gradient(
		vertices(vertex(var(--a1), 0 0), vertex(var(--a2), 100% 0),
			vertex(var(--ok), 100% 100%), vertex(var(--warn), 0 100%)),
		triangles(triangle(0 1 2), triangle(0 2 3)));
}
.edge {
	border-radius: 10px;
	background: perimeter-gradient(10px, 0, var(--a1), var(--a2), var(--ok), var(--a1));
}
.blob {
	background: var(--accent);
	-stencil-shape: shape-union(12px,
		round-rect(0 0 60% 60% / 12px),
		round-rect(40% 40% 60% 60% / 12px));
}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-css-native.light.png" srcset="../figures/styles-css-native.light.png 2x" alt="Four tiles: soft overlapping color blobs, a four-corner mesh gradient, a perimeter gradient whose colors run around the edge, and two rounded rectangles merged into one smooth shape">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-css-native.dark.png" srcset="../figures/styles-css-native.dark.png 2x" alt="Four tiles: soft overlapping color blobs, a four-corner mesh gradient, a perimeter gradient whose colors run around the edge, and two rounded rectangles merged into one smooth shape">
<figcaption>原生图像函数，以及 <code>-stencil-shape</code>（见 <a href="#stencil-扩展">Stencil 扩展</a>）。</figcaption>
</figure>

### 变换

`transform` 接受 `translate()`、`translateX()`、`translateY()`、`translateZ()`、`translate3d()`、`scale()`、
`scaleX()`、`scaleY()`、`scaleZ()`、`scale3d()`、`rotate()`、`rotateX()`、`rotateY()`、`rotateZ()`、`rotate3d()`、
`skew()`、`skewX()`、`skewY()`、`matrix()`、`matrix3d()` 和 `perspective()`（一个长度或 `none`）。单独的
`translate`、`rotate` 和 `scale` 属性同样可用。当某个祖先设置 `perspective` 时，3D 旋转会显出深度：

```css
.slot   { perspective: 200px; }
.rotate { transform: rotate(-12deg); }
.skew   { transform: skewX(-15deg); }
.scale  { transform: scale(.7) translateX(12px); }
.flip   { transform: rotateY(50deg); transform-origin: left center; }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-css-transforms.light.png" srcset="../figures/styles-css-transforms.light.png 2x" alt="Four dashed slots, each holding a gradient box: rotated, skewed, scaled down and shifted, and turned around its left edge in perspective">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-css-transforms.dark.png" srcset="../figures/styles-css-transforms.dark.png 2x" alt="Four dashed slots, each holding a gradient box: rotated, skewed, scaled down and shifted, and turned around its left edge in perspective">
<figcaption>每个盒子与其未变换的槽位（虚线）对照。</figcaption>
</figure>

### 滤镜

`filter` 和 `backdrop-filter` 接受 `blur()`、`brightness()`、`contrast()`、`grayscale()`、`invert()`、`opacity()`、
`saturate()`、`sepia()`、`hue-rotate()`、`drop-shadow()` 和 `url()`。量为数字或百分比（不可为负）；空的函数
取其默认值（量取 `1`，`blur()` 和 `hue-rotate()` 取 `0`）。`drop-shadow()` 接受 `x y [blur]` 和一个颜色，
不支持 `inset` 或扩散。

`glass([clear | regular | frosted | <number>] [<percentage>] [, <color>])` 是叠加在背景之上的液态玻璃
（仅限 `backdrop-filter`；作为 `filter` 时无效果）：一层模糊且着色的表面，一条沿边缘、宽为最大圆角半径
0.6 倍的透镜（方形玻璃上没有），以及顶边和底边内侧的微光；沿元素的 `-stencil-shape`（若设置），否则沿其
圆角边框盒。磨砂程度是 `clear`（0）、`regular`（½，默认）、`frosted`（1）或 0–1 的数字，并随短边从 64 增长到
160px 而加倍（超过 frosted 后，表面透出的背景越来越少：在两倍 frosted 处透出 frosted 的八分之一，因此大张
`frosted` 玻璃几乎不透明）；百分比表示玻璃成形到什么程度（默认 100%），`none` 或更短的列表会把它从 0%
起逐渐抬高，所以玻璃通过过渡成形而不是淡入；颜色是一个着色，其 alpha 决定表面向它混合的程度。玻璃跟随
元素的 `color-scheme`，在增强对比度下为磨砂。

被滤镜处理过的背景替换元素边框盒（按其 `border-radius` 圆角）之下原有的内容，元素的 opacity 和 mask 也作用于
它。在滤镜背景半透明处（例如位于一个可透视窗口上方），透出的是这种透明而不是未过滤的内容。Filter Effects 2
草案则把过滤后的背景合成在原图之上（其 §2.1 第 7 步），那样清晰内容可以透过模糊的半透明背景。

```css
.box  {
	height: 56px;
	border-radius: 8px;
	background: light-dark(#fff, #2c2e36);
	--shade: light-dark(rgb(0 0 0 / 35%), rgb(0 0 0 / 90%));
}
.gray, .blur, .hue, .dim { background: linear-gradient(135deg, var(--a1), var(--a2)); }
.glow { background: var(--accent); }
.soft { box-shadow: 0 6px 16px -4px var(--shade); }
.ring { box-shadow: 0 0 0 2px var(--accent), 0 0 0 6px var(--accent-border); }
.inset { box-shadow: inset 0 2px 6px var(--shade); }
.glow { filter: drop-shadow(0 0 8px var(--accent)); }
.gray { filter: grayscale(1); }
.blur { filter: blur(4px); }
.hue  { filter: hue-rotate(120deg) saturate(1.5); }
.dim  { filter: brightness(.6) contrast(1.4); }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-css-shadows.light.png" srcset="../figures/styles-css-shadows.light.png 2x" alt="Top row: boxes with a soft drop shadow, a two-ring focus outline, an inset shadow and a glowing drop-shadow filter. Bottom row: a gradient box grayscaled, blurred, hue-rotated and darkened">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-css-shadows.dark.png" srcset="../figures/styles-css-shadows.dark.png 2x" alt="Top row: boxes with a soft drop shadow, a two-ring focus outline, an inset shadow and a glowing drop-shadow filter. Bottom row: a gradient box grayscaled, blurred, hue-rotated and darkened">
<figcaption>上排：<code>box-shadow</code> 和 <code>drop-shadow()</code>。下排：同一个渐变经过四种滤镜。</figcaption>
</figure>

Stencil 增加的原生滤镜函数：

| 函数 | 效果 |
| --- | --- |
| `ripple(<x> <y>, <amplitude>, <frequency>, <decay>, <speed>)` | 从 `<x> <y>` 发出的波纹，由 `-stencil-time` 驱动（0 时静止）：位移长度、角频率、指数衰减、波前速度（px/s）。 |
| `color-matrix(<20 numbers>)` | 四行五列：一个仿射 RGBA 颜色矩阵。 |
| `variable-blur(<sigma>, <image>)` | 模糊至多 `<sigma>`，按覆盖盒子的渐变（或 `url()`）遮罩的 alpha 缩放。 |
| `snapshot-warp(<progress>, <x> <y> <w> <h> [, <curvature>])` | 当 `<progress>` 从 0→1 时，把元素向目标矩形扭曲（curvature 默认 0.35）。 |
| `dissolve(<progress> [, <seed>])` | 当 `<progress>` 从 0（完整）上升时，对元素的覆盖范围做带种子的溶解。 |

### 缓动函数

`linear`、`ease`、`ease-in`、`ease-out`、`ease-in-out`、`step-start`、`step-end`、`cubic-bezier(x1, y1, x2, y2)`（x 在
0–1 之间）、`steps(n [, jump-start | jump-end | jump-none | jump-both | start | end])`（n ≥ 1，用 `jump-none` 时
≥ 2），以及 Stencil 扩展 `spring(<duration>, <bounce>)`（duration > 0，bounce 在 −1…1 之间、不含端点）。带停靠点的
`linear(…)` 函数不受支持。

## 属性

厂商别名映射到标准属性：`-webkit-backdrop-filter`、`-webkit-mask` 以及所有 `-webkit-mask-*`
子属性（旧式 `-webkit-mask-composite` 的操作符 `xor`、`source-over`、`source-in`、`source-out` 会被转换）、
`-webkit-background-clip`、`-webkit-user-select`、`-webkit-transform`、`-webkit-filter`、`-webkit-app-region`、
`-webkit-line-clamp`、`word-wrap`（→ `overflow-wrap`）、`grid-gap`、`grid-row-gap`、`grid-column-gap`。

"Animates"指过渡和动画会插值该属性；其余的离散切换。`#` 表示逗号分隔的列表。

¹ 对齐关键字：`normal` `auto` `stretch` `center` `start` `end` `flex-start` `flex-end` `self-start`
`self-end` `baseline` `space-between` `space-around` `space-evenly` `left` `right` `legacy`。<br>
² 轨道列表：`<length-percentage>`、`<n>fr`、`auto`、`min-content`、`max-content`、`minmax(a, b)`（`a` 不能
为 `fr`）、`fit-content(<length-percentage>)` 和 `repeat(<integer>, tracks…)`；模板列表还可在每条轨道在一端
有固定长度时接受一个 `repeat(auto-fill, tracks…)` 或 `repeat(auto-fit, tracks…)`（auto 列表不接受
`repeat()`）。不支持命名线，也不支持 `grid-template-areas`。<br>
³ 见[图像](#图像)。<br>
⁴ 见[变换](#变换)。⁵ 见[滤镜](#滤镜)。⁶ 见[缓动函数](#缓动函数)。

### 盒与定位

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `display` | `none` `block` `inline` `inline-block` `flex` `inline-flex` `grid` `inline-grid` `contents` `list-item` `flow-root` `table` `table-row` `table-cell` `table-row-group` `table-header-group` `-webkit-box` `-webkit-inline-box` | `inline` | 否 | 否 |
| `position` | `static` `relative` `absolute` `fixed` `sticky` | `static` | 否 | 否 |
| `float` | `none` `left` `right` | `none` | 否 | 否 |
| `clear` | `none` `left` `right` `both` | `none` | 否 | 否 |
| `top` | `auto` \| `<length-percentage>` | `auto` | 否 | 是 |
| `right` | 同 `top` | `auto` | 否 | 是 |
| `bottom` | 同 `top` | `auto` | 否 | 是 |
| `left` | 同 `top` | `auto` | 否 | 是 |
| `z-index` | `auto` \| `<integer>` | `auto` | 否 | 是 |
| `box-sizing` | `content-box` `border-box` | `content-box` | 否 | 否 |
| `width` | `auto` `min-content` `max-content` `content` \| `<length-percentage>` | `auto` | 否 | 是 |
| `height` | 同 `width` | `auto` | 否 | 是 |
| `min-width` | 同 `width` | `auto` | 否 | 是 |
| `min-height` | 同 `width` | `auto` | 否 | 是 |
| `max-width` | `none` `min-content` `max-content` \| `<length-percentage>` | `none` | 否 | 是 |
| `max-height` | 同 `max-width` | `none` | 否 | 是 |
| `margin-top` | `auto` \| `<length-percentage>`（允许负值） | `0` | 否 | 是 |
| `margin-right` | 同 `margin-top` | `0` | 否 | 是 |
| `margin-bottom` | 同 `margin-top` | `0` | 否 | 是 |
| `margin-left` | 同 `margin-top` | `0` | 否 | 是 |
| `padding-top` | `<length-percentage>` | `0` | 否 | 是 |
| `padding-right` | `<length-percentage>` | `0` | 否 | 是 |
| `padding-bottom` | `<length-percentage>` | `0` | 否 | 是 |
| `padding-left` | `<length-percentage>` | `0` | 否 | 是 |
| `overflow-x` | `visible` `hidden` `clip` `scroll` `auto` | `visible` | 否 | 否 |
| `overflow-y` | 同 `overflow-x` | `visible` | 否 | 否 |
| `visibility` | `visible` `hidden` `collapse` | `visible` | 是 | 否 |
| `zoom` | `normal` \| `<number>` \| `<percentage>`（≥ 0；`0` = `normal`） | `1` | 是 | 否 |
| `content-visibility` | `visible` `auto` `hidden` | `visible` | 否 | 否 |
| `contain` | `none` \| `strict` \| `content` \| 可取 `size`/`inline-size`（其一）、`layout`、`style`、`paint` | `none` | 否 | 否 |
| `contain-intrinsic-width` | `none` \| `<length>` \| `auto <length>` \| `auto none` | `none` | 否 | 否 |
| `contain-intrinsic-height` | 同 `contain-intrinsic-width` | `none` | 否 | 否 |

逻辑尺寸使用 `[min- / max-]inline-size` 和 `[min- / max-]block-size`。`margin`、`padding`、`inset`、`border` 和
`scroll-padding` 提供逻辑边（`-inline-start`、`-inline-end`、`-block-start`、`-block-end`），`border-radius`
提供逻辑角（`border-start-start-radius` 等）。`overflow`、`overscroll-behavior` 和 `contain-intrinsic-size`
也有行内/块形式。逻辑声明根据 `writing-mode` 和 `direction` 映射到物理轴或物理边；在它们与物理声明重叠
之处，由级联决定谁胜出。

### Flex 与 grid

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `flex-direction` | `row` `row-reverse` `column` `column-reverse` | `row` | 否 | 否 |
| `flex-wrap` | `nowrap` `wrap` `wrap-reverse` | `nowrap` | 否 | 否 |
| `flex-grow` | `<number>` ≥ 0 | `0` | 否 | 是 |
| `flex-shrink` | `<number>` ≥ 0 | `1` | 否 | 是 |
| `flex-basis` | 同 `width` | `auto` | 否 | 是 |
| `order` | `<integer>` | `0` | 否 | 是 |
| `align-items` | 对齐关键字¹ | `normal` | 否 | 否 |
| `align-self` | 对齐关键字¹ | `auto` | 否 | 否 |
| `align-content` | 对齐关键字¹ | `normal` | 否 | 否 |
| `justify-content` | 对齐关键字¹ | `normal` | 否 | 否 |
| `justify-items` | 对齐关键字¹ | `legacy` | 否 | 否 |
| `justify-self` | 对齐关键字¹ | `auto` | 否 | 否 |
| `row-gap` | `normal` \| `<length-percentage>` | `normal` | 否 | 是 |
| `column-gap` | `normal` \| `<length-percentage>` | `normal` | 否 | 是 |
| `grid-template-columns` | `none` \| 轨道列表² | `none` | 否 | 是 |
| `grid-template-rows` | `none` \| 轨道列表² | `none` | 否 | 是 |
| `grid-column` | `<line> [/ <line>]`，line = `auto` \| `span <integer>` \| `<integer>` | `auto` | 否 | 否 |
| `grid-row` | 同 `grid-column` | `auto` | 否 | 否 |
| `grid-auto-columns` | 一条或多条尺寸的轨道列表²：隐式列在显式网格之后按此重复，并在其之前从最后一条尺寸向前重复 | `auto` | 否 | 否 |
| `grid-auto-rows` | 同 `grid-auto-columns`，用于隐式行 | `auto` | 否 | 否 |
| `grid-auto-flow` | `[row \| column] ‖ dense` | `row` | 否 | 否 |

### 颜色与背景

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `color` | `<color>` | `black` | 是 | 是 |
| `color-scheme` | `normal` \| `light` 和/或 `dark` | `normal` | 是 | 否 |
| `opacity` | `<number>` 或 `<percentage>`，钳制到 0–1 | `1` | 否 | 是 |
| `background-color` | `<color>` | `transparent` | 否 | 是 |
| `background-image` | `<image>#`³ | `none` | 否 | 是 |
| `background-position` | `<position>#` | `0% 0%` | 否 | 是 |
| `background-size` | (`cover` \| `contain` \| `auto`/`<length-percentage>` {1,2})# | `auto` | 否 | 是 |
| `background-repeat` | (`repeat-x` \| `repeat-y` \| [`repeat` `no-repeat` `space` `round`]{1,2})# | `repeat` | 否 | 否 |
| `background-origin` | (`border-box` `padding-box` `content-box`)# | `padding-box` | 否 | 否 |
| `background-clip` | (`border-box` `padding-box` `content-box` `text`)# | `border-box` | 否 | 否 |
| `object-fit` | `fill` `contain` `cover` `none` `scale-down` | `fill` | 否 | 否 |
| `object-position` | `<position>` | `50% 50%` | 否 | 是 |
| `image-rendering` | `auto` `smooth` `high-quality` `pixelated` `crisp-edges` | `auto` | 是 | 否 |

`object-fit` 决定[        节点](/notes/tern/elements/data/#image)的像素在其盒子中如何定尺寸；`object-position` 把
适配后的图像在该盒子内对齐。Tern 的样式表把 `contain` 设为图像默认值。
`image-rendering: pixelated` 和 `crisp-edges` 会以最近像素缩放图像（包括 `url()` 背景，硬边的像素风）；
其余值平滑缩放。

### 边框与轮廓

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `border-top-width` | `thin` (1px) `medium` (3px) `thick` (5px) \| `<length>`（无 %） | `medium` | 否 | 是 |
| `border-right-width` | 同 `border-top-width` | `medium` | 否 | 是 |
| `border-bottom-width` | 同 `border-top-width` | `medium` | 否 | 是 |
| `border-left-width` | 同 `border-top-width` | `medium` | 否 | 是 |
| `border-top-style` | `none` `hidden` `solid` `dashed` `dotted` `double` `groove` `ridge` `inset` `outset` `auto` | `none` | 否 | 否 |
| `border-right-style` | 同 `border-top-style` | `none` | 否 | 否 |
| `border-bottom-style` | 同 `border-top-style` | `none` | 否 | 否 |
| `border-left-style` | 同 `border-top-style` | `none` | 否 | 否 |
| `border-top-color` | `<color>` | `currentcolor` | 否 | 是 |
| `border-right-color` | `<color>` | `currentcolor` | 否 | 是 |
| `border-bottom-color` | `<color>` | `currentcolor` | 否 | 是 |
| `border-left-color` | `<color>` | `currentcolor` | 否 | 是 |
| `border-top-left-radius` | `<length-percentage>` [`<length-percentage>`]（水平、垂直） | `0` | 否 | 是 |
| `border-top-right-radius` | 同上 | `0` | 否 | 是 |
| `border-bottom-right-radius` | 同上 | `0` | 否 | 是 |
| `border-bottom-left-radius` | 同上 | `0` | 否 | 是 |
| `border-collapse` | `collapse` `separate` | `separate` | 是 | 否 |
| `-stencil-table-shrink` | `auto` `widest`（在一张比其各列的 max-content 宽度更窄的表上：`auto` 按比例从每一列取宽度，与 Chrome 一致；`widest` 先从最宽的列取：比宽列共同上限更窄的列（例如日期）保持单行，宽列按各自想要的宽度分摊剩余，各保留该上限的四分之三） | `auto` | 否 | 否 |
| `-stencil-table-break` | `none` `<length>`（单元格在词内断行（`overflow-wrap: break-word`）的列，仅在表还有余地时保留长于此限的整词：余地不足时该词在此宽度处断开，而不是把其他列挤到只剩最长词或让表溢出） | `none` | 否 | 否 |
| `-stencil-table-floor` | `none` `<length-percentage>`（想要多于这个值的列不会得到更少：余地不足时表会溢出其容器（由容器滚动），而不是把正文列挤到每行几个词；想要更少的列保持自己的宽度；百分比相对表的容器） | `none` | 否 | 否 |
| `outline-width` | 同 `border-top-width` | `medium` | 否 | 是 |
| `outline-style` | 同 `border-top-style` | `none` | 否 | 否 |
| `outline-color` | `<color>` | `currentcolor` | 否 | 是 |
| `outline-offset` | `<length-percentage>` | `0` | 否 | 是 |

### 效果、变换与遮罩

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `box-shadow` | `none` \| (`inset`? x y [blur [spread]] `<color>`?)# | `none` | 否 | 是 |
| `transform` | `none` \| 变换函数⁴ | `none` | 否 | 是 |
| `transform-origin` | `<position>` [z 长度，被忽略] | `50% 50%` | 否 | 是 |
| `transform-box` | `content-box` `border-box` `fill-box` `stroke-box` `view-box` | `view-box` | 否 | 否 |
| `translate` | `none` \| `<length-percentage>` [`<length-percentage>` [`<length>`]] | `none` | 否 | 是 |
| `rotate` | `none` \| `<angle>` \| `x`/`y`/`z`/`<number>{3}` `<angle>` | `none` | 否 | 是 |
| `scale` | `none` \| `<number>`/`<percentage>` {1,3} | `none` | 否 | 是 |
| `perspective` | `none` \| `<length>` | `none` | 否 | 是 |
| `perspective-origin` | `<position>` | `50% 50%` | 否 | 是 |
| `filter` | `none` \| 滤镜函数⁵ | `none` | 否 | 是 |
| `backdrop-filter` | 同 `filter` | `none` | 否 | 是 |
| `mix-blend-mode` | `normal` `multiply` `screen` `overlay` `darken` `lighten` `color-dodge` `color-burn` `hard-light` `soft-light` `difference` `exclusion` `hue` `saturation` `color` `luminosity` `plus-lighter` | `normal` | 否 | 否 |
| `isolation` | `auto` `isolate` | `auto` | 否 | 否 |
| `clip-path` | `none` \| `url(#id)` \| 一个基本形状和/或一个参照盒（见下文） | `none` | 否 | 是 |
| `mask-image` | `<image>#`³ | `none` | 否 | 否 |
| `mask-position` | `<position>#` | `0% 0%` | 否 | 是 |
| `mask-size` | 同 `background-size` | `auto` | 否 | 是 |
| `mask-repeat` | 同 `background-repeat` | `repeat` | 否 | 否 |
| `mask-origin` | (`border-box` `padding-box` `content-box`)# | `border-box` | 否 | 否 |
| `mask-clip` | (`border-box` `padding-box` `content-box` `no-clip`)# | `border-box` | 否 | 否 |
| `mask-composite` | (`add` `subtract` `intersect` `exclude`)# | `add` | 否 | 否 |
| `mask-mode` | (`alpha` `luminance` `match-source`)# | `match-source` | 否 | 否 |
| `will-change` | `auto` \| 标识符# | `auto` | 否 | 否 |

`transform-box` 选择 `transform-origin` 和百分比平移的参照。在原生盒子上，`fill-box` 映射到内容盒，
`stroke-box` 和 `view-box` 映射到边框盒。在没有布局盒的 SVG 元素上，`content-box` 映射到填充范围，
`border-box` 映射到描边范围，`view-box` 映射到 SVG 视口或其 view box。

在 CSS 布局盒子上，`clip-path` 接受 `inset()`（可带 `round` 半径）、`circle()`、`ellipse()`、
`polygon()` 或 `path()`。
`polygon()` 和 `path()` 可在点或路径串之前带可选的 `nonzero` 或 `evenodd` 填充规则。
参照盒可出现在形状之前或之后，或单独出现：`margin-box`、`border-box`、`padding-box`、
`content-box`、`fill-box`、`stroke-box` 或 `view-box`。没有盒子时，原生形状使用边框盒。
基本形状同时限制绘制和命中测试。内嵌 OS 子表面只支持矩形裁剪，在非矩形裁剪下会被隐藏。`url(#id)`
引用本地 SVG `<clipPath>`。

遮罩影响绘制，不影响命中测试。图像遮罩默认用 alpha，SVG 遮罩用其 `mask-type`，除非被 `mask-mode` 覆盖。
多层遮罩用 `mask-composite` 组合。`mix-blend-mode` 与背景混合；`isolation: isolate` 把后代混合限制在
组内。

### 文本与字体

非零 `letter-spacing` 会抑制可选连字，除非其组被显式启用，例如 `font-variant-ligatures: common-ligatures contextual`。`none` 保留文字系统必需的连字。

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `font-family` | 族名（可加引号或裸写）与通用族：`serif` `sans-serif` `monospace` `cursive` `fantasy` `system-ui`（`-apple-system`、`BlinkMacSystemFont`）`ui-monospace` `ui-sans-serif` `ui-serif` `ui-rounded` | `sans-serif` | 是 | 否 |
| `font-size` | `<length-percentage>` | `16px` | 是 | 是 |
| `font-weight` | `normal` `bold` `bolder` `lighter` \| `<number>` 1–1000 | `normal` | 是 | 是 |
| `font-style` | `normal` `italic` `oblique` [`<angle>`] | `normal` | 是 | 否 |
| `font-stretch` | `ultra-condensed` 到 `ultra-expanded` \| 非负 `<percentage>` | `normal` | 是 | 否 |
| `font-variation-settings` | `normal` \| (`"<axis>" <number>`)#；每个轴标签是四个可打印 ASCII 字符 | `normal` | 是 | 否 |
| `font-optical-sizing` | `auto` `none` | `auto` | 是 | 否 |
| `font-variant-caps` | `normal` `small-caps` | `normal` | 是 | 否 |
| `font-variant-ligatures` | `normal` \| `none` \| 每对至多取一：`common-ligatures` / `no-common-ligatures`、`discretionary-ligatures` / `no-discretionary-ligatures`、`historical-ligatures` / `no-historical-ligatures`、`contextual` / `no-contextual` | `normal` | 是 | 否 |
| `line-height` | `normal` \| `<number>` \| `<length-percentage>` | `normal` | 是 | 是 |
| `letter-spacing` | `normal` \| `<length-percentage>` | `normal` | 是 | 是 |
| `word-spacing` | `normal` \| `<length-percentage>` | `normal` | 是 | 是 |
| `writing-mode` | `horizontal-tb` `vertical-rl` `vertical-lr`；还有 SVG 的旧式 `lr`、`lr-tb`、`rl`、`rl-tb`、`tb`、`tb-rl` | `horizontal-tb` | 是 | 否 |
| `direction` | `ltr` `rtl` | `ltr` | 是 | 否 |
| `text-align` | `left` `right` `center` `justify` `start` `end` `match-parent` | `start` | 是 | 否 |
| `text-decoration-line` | `none` \| `underline` `overline` `line-through` 中任取 | `none` | 否 | 否 |
| `text-decoration-style` | `solid` `double` `dotted` `dashed` `wavy` | `solid` | 否 | 否 |
| `text-decoration-color` | `<color>` | `currentcolor` | 否 | 是 |
| `text-decoration-skip-ink` | `auto` `none`（`auto`：字形墨迹穿过下划线处断开，下伸部保持清晰） | `auto` | 是 | 否 |
| `text-shadow` | `none` \| (x y [blur] `<color>`?)#（无扩散或 `inset`） | `none` | 是 | 是 |
| `-webkit-text-stroke-width` | 非负 `<length>` | `0` | 是 | 是 |
| `-webkit-text-stroke-color` | `<color>` | `currentcolor` | 是 | 是 |
| `text-overflow` | `clip` `ellipsis` | `clip` | 否 | 否 |
| `-stencil-ellipsis-at` | `end` `middle` `path`（`text-overflow: ellipsis` 在何处截断一行：起点之后、两端之间，或在 `/` 与 `\` 路径段之间（放得下时保住最后一段完整）；`line-clamp` 总是在末尾截断） | `end` | 否 | 否 |
| `line-clamp` | `none` \| `<integer>` ≥ 1 | `none` | 否 | 否 |
| `white-space` | `normal` `nowrap` `pre` `pre-wrap` `pre-line` `break-spaces` | `normal` | 是 | 否 |
| `word-break` | `normal` `break-all` `keep-all` `break-word` | `normal` | 是 | 否 |
| `overflow-wrap` | `normal` `break-word` `anywhere`（两者都会断开超出行的词；只有 `anywhere` 会把 min-content 缩到最长词之下） | `normal` | 是 | 否 |
| `text-wrap` | `wrap` `nowrap` `balance` `pretty` `stable`（`balance` 使至多六行趋于均匀；在 `overflow-wrap: anywhere` 下还会把一个过长的词均匀拆分） | `wrap` | 是 | 否 |
| `text-fit` | (`none` `grow` `shrink`) [`consistent` \| `per-line` \| `per-line-all`]? `<percentage>`?（CSS Text 5：换行后，每行文本缩放以填满行盒；百分比限制增长或托底收缩） | `none` | 是 | 否 |
| `text-transform` | `none` `uppercase` `lowercase` `capitalize` | `none` | 是 | 否 |
| `font-variant-numeric` | `normal` \| `tabular-nums` `proportional-nums` `lining-nums` `oldstyle-nums` `diagonal-fractions` `stacked-fractions` `ordinal` `slashed-zero` 中任取 | `normal` | 是 | 否 |
| `font-variant-emoji` | `normal` `text` `emoji` `unicode`（没有变体选择符的 emoji 字符的呈现方式：`text` 以 `color` 中的单色字形绘制，优先选择没有彩色字形的字体族，如同跟着 VS15；`emoji` 以彩色绘制，如同跟着 VS16，ASCII 数字、`#` 和 `*` 除外；`normal` 和 `unicode` 跟随每个字符的 Unicode 默认；文本中的 VS15/VS16 总是胜出） | `normal` | 是 | 否 |
| `-webkit-font-smoothing` | `auto` `none` `antialiased` `subpixel-antialiased` | `auto` | 是 | 否 |
| `-stencil-text-snap` | `none` `pixel` | `none` | 是 | 否 |
| `-stencil-font-thicken` | `none` \| `<integer>` 0–255（macOS：CoreGraphics 字体平滑按该强度加粗笔画，0 最轻；优先于 `-webkit-font-smoothing`） | `none` | 是 | 否 |
| `tab-size` | `<number>` \| `<length>` | `8` | 是 | 是 |
| `vertical-align` | `baseline` `sub` `super` `text-top` `text-bottom` `middle` `top` `bottom` \| `<length-percentage>` | `baseline` | 否 | 是 |
| `list-style-type` | `none` `disc` `circle` `square` `decimal` \| `<string>` | `disc` | 是 | 否 |
| `list-style-position` | `inside` `outside` | `outside` | 是 | 否 |
| `list-style-image` | `<image>` | `none` | 是 | 否 |
| `content` | `normal` `none` \| `<string>` 和 `attr(<name>)` 的序列 | `normal` | 否 | 否 |
| `caret-color` | `auto` \| `<color>` | `auto` | 是 | 是 |
| `field-sizing` | `fixed` `content`（`content`：文本输入框与其文本一样宽，textarea 与其换行后的行一样高，介于 `min-*` 与 `max-*` 尺寸之间；占位符决定空字段的大小） | `fixed` | 否 | 否 |
| `accent-color` | `auto` \| `<color>` | `auto` | 是 | 是 |

在垂直书写中，行内轴纵向延伸，块轴从右到左（`vertical-rl`）或从左到右（`vertical-lr`）推进。`direction`
控制行内起点与终点，并设定基础文本方向。

显式的 variation 设置覆盖对应的自动字体轴（例如 `"wght"` 覆盖来自 `font-weight` 的轴值）；
`font-optical-sizing: none` 关闭自动 `opsz`。这些设置取决于所选字体族提供的轴。有可用字形时
`small-caps` 使用字体的小型大写字形。`font-feature-settings` 作为 `@font-face` 描述符接受，不作为样式
属性接受。

原生文本与 SVG 文本以请求的样式和颜色绘制下划线、上划线和删除线。`text-decoration` 简写不接受粗细或
偏移。SVG 文本用 `fill` 和 `stroke` 绘制字形；原生字形描边属性是 `-webkit-text-stroke`。

### 交互与滚动

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `cursor` | CSS UI 关键字：`auto` `default` `none` `pointer` `text` `grab` `grabbing` `zoom-in` `zoom-out` `crosshair` `move` `not-allowed` `wait` `progress` `help` `context-menu` `cell` `vertical-text` `alias` `copy` `no-drop` `all-scroll` `col-resize` `row-resize` `n-resize` `e-resize` `s-resize` `w-resize` `ne-resize` `nw-resize` `se-resize` `sw-resize` `ew-resize` `ns-resize` `nesw-resize` `nwse-resize`（不接受 `url()`） | `auto` | 是 | 否 |
| `pointer-events` | `auto` `none` `all` `visible` `-stencil-wheel`；SVG 还区分 `visiblePainted` `visibleFill` `visibleStroke` `painted` `fill` `stroke` `bounding-box` | `auto` | 是 | 否 |
| `user-select` | `auto` `none` `text` `all` `contain` | `auto` | 否 | 否 |
| `resize` | `none` `both` `horizontal` `vertical` `block` `inline`：滚动容器（`overflow` 为 `hidden`、`auto` 或 `scroll`）在其右下角显示一个握柄；拖动它沿这些轴设置元素的行内 `width` 和 `height`。文本域除非有样式表设置，否则不可调整大小 | `none` | 否 | 否 |
| `touch-action` | `auto` `none` `manipulation` \| `pan-x` `pan-y` `pinch-zoom` 中任取 | `auto` | 否 | 否 |
| `-stencil-aim` | `none` `auto`：指针正要去往的、由悬停揭示的某处（胶囊旁的 ×、子菜单、托盘）。当指针从其父级悬停覆盖的范围朝它而去（在从离开点到元素远角的三角形内、仍在靠近时），悬停保持在离开的对象上，因此路上的间隙或其他元素既不会把它藏掉也不会夺走悬停；到达后、转开时或 300 ms 停顿后释放。在其接收指针期间持续计数。视图若要关联一个画在别处的覆盖层（悬停卡片），改用 `Document::set_aim_host` | `none` | 否 | 否 |
| `scrollbar-width` | `auto` `thin` `none` | `auto` | 否 | 否 |
| `scrollbar-color` | `auto` \| `<color> <color>`（滑块、轨道） | `auto` | 是 | 否 |
| `overscroll-behavior-x`, `-y` | `auto` `contain` `none`：在滚动容器上（`overflow` 为 `hidden`、`auto` 或 `scroll`，无论是否有可滚动内容）除 `auto` 外的任何值都阻止该轴的滚动链接（沿两轴的行进整体停止），且在 x 轴上防止侧向滚动变成导航滑动手势（根元素上也一样）；`none` 还会在该轴上关闭触摸橡皮筋 | `auto` | 否 | 否 |
| `scroll-behavior` | `auto` `smooth` | `auto` | 否 | 否 |
| `overflow-anchor` | `auto` `none` | `auto` | 否 | 否 |
| `scroll-padding-top` | `auto` \| `<length-percentage>` | `auto` | 否 | 否 |
| `scroll-padding-right` | 同上 | `auto` | 否 | 否 |
| `scroll-padding-bottom` | 同上 | `auto` | 否 | 否 |
| `scroll-padding-left` | 同上 | `auto` | 否 | 否 |
| `scroll-snap-type` | `none` \| (`x` `y` `block` `inline` `both`) [`mandatory` \| `proximity`] | `none` | 否 | 否 |
| `scroll-snap-align` | (`none` `start` `end` `center`){1,2} | `none` | 否 | 否 |
| `scroll-snap-stop` | `normal` `always` | `normal` | 否 | 否 |
| `app-region` | `none` `drag` `no-drag` | `none` | 否 | 否 |

在原生盒子上，`none` 让事件穿透，`-stencil-wheel` 保持滚动同时让其他指针事件穿透。后代也可以用 `none`
让滚轮穿透。SVG 的 `auto` 行为如同 `visiblePainted`。`visible*` 模式要求可见性；`painted` 测试已绘制的
填充或描边，而 `fill` 和 `stroke` 模式即使无绘制也测试该几何。

### 过渡与动画

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `transition-property` | `all` \| `none` \| 属性名#（未知名字被接受并忽略） | `all` | 否 | 否 |
| `transition-duration` | `<time>#` | `0s` | 否 | 否 |
| `transition-timing-function` | `<easing>#`⁶ | `ease` | 否 | 否 |
| `transition-delay` | `<time>#` | `0s` | 否 | 否 |
| `animation-name` | `none` \| 名字（标识符或字符串）# | `none` | 否 | 否 |
| `animation-duration` | `<time>#` | `0s` | 否 | 否 |
| `animation-timing-function` | `<easing>#`⁶ | `ease` | 否 | 否 |
| `animation-delay` | `<time>#` | `0s` | 否 | 否 |
| `animation-iteration-count` | `infinite` \| `<number>` ≥ 0，# | `1` | 否 | 否 |
| `animation-direction` | (`normal` `reverse` `alternate` `alternate-reverse`)# | `normal` | 否 | 否 |
| `animation-fill-mode` | (`none` `forwards` `backwards` `both`)# | `none` | 否 | 否 |
| `animation-play-state` | (`running` `paused`)# | `running` | 否 | 否 |
| `animation-timeline` | (`auto` \| `none` \| `<dashed-ident>` \| `scroll(` [`nearest` \| `root` \| `self`] [`block` \| `inline` \| `x` \| `y`] `)`)# | `auto` | 否 | 否 |
| `animation-range` | (`normal` \| `<length-percentage>` [`normal` \| `<length-percentage>`])#: 进度 0 和 1 的滚动偏移 | `normal` | 否 | 否 |
| `scroll-timeline-name` | `none` \| `<dashed-ident>#` | `none` | 否 | 否 |
| `scroll-timeline-axis` | (`block` `inline` `x` `y`)# | `block` | 否 | 否 |
| `timeline-scope` | `none` \| `all` \| `<dashed-ident>#` | `none` | 否 | 否 |

滚动驱动动画：`animation-timeline` 不是 `auto` 的动画跟随滚动位置而不是时间。滚动容器上的
`scroll-timeline-name: --x` 为它及其后代命名一个时间线；祖先上的 `timeline-scope: --x` 把一个已渲染
后代命名的时间线共享给该祖先的整个子树（两个这样的后代：该时间线失效）。`scroll()` 跟随最近的祖先
滚动容器、根的（`<html>`，否则 `<body>`）或元素自身的。`animation-range` 把滚动偏移映射到进度 0 和 1
（`normal`：滚动范围的两端；相对滚动范围的百分比）；进度覆盖整个活动区间，包括延迟，`0s` 的时长也在
其上全程运行。区间之外由 `animation-fill-mode` 决定显示什么，所以给这些动画设 `both`。源在其轴上没有
可滚动内容，或不是已渲染的滚动容器的时间线是失效的：动画不产生任何效果。时间永远不驱动它们，因此
没有滚动时不耗费帧，也不触发 `animationend`，而 `animation-play-state: paused` 会把它们停在滚动所在的
位置。`animation` 简写既不设置也不重置 `animation-timeline` 和 `animation-range`。不支持视图时间线
（`view()`、命名区间）。不通过元素的滚动偏移而自行滚动的视图（终端网格的 scrollback）用
`Document::set_timeline_scroll` 报告其位置；该元素随后计为滚动容器（Tern 的网格在 `.tv` 上报告）。

```css
.bar::after {
	animation: edge linear both;
	animation-timeline: --pane;
	animation-range: 0 24px;
}
.pane { overflow-y: auto; scroll-timeline-name: --pane; }
.shell { timeline-scope: --pane; }
```

### SVG 绘制与几何

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `fill` | 同 `stroke` | `black` | 是 | 是 |
| `fill-opacity` | alpha 0–1 | `1` | 是 | 是 |
| `stroke` | `none` `context-fill` `context-stroke` \| `<color>` \| `url(#id)`，可带颜色或 `none` 回退 | `none` | 是 | 是 |
| `stroke-width` | `<length-percentage>` 或裸数字 | `1` | 是 | 是 |
| `stroke-linecap` | `butt` `round` `square` | `butt` | 是 | 否 |
| `stroke-linejoin` | `miter` `round` `bevel` | `miter` | 是 | 否 |
| `stroke-miterlimit` | `<number>` ≥ 0 | `4` | 是 | 是 |
| `stroke-dasharray` | `none` \| 长度/数字（空格或逗号分隔） | `none` | 是 | 是 |
| `stroke-dashoffset` | `<length-percentage>` 或裸数字 | `0` | 是 | 是 |
| `stroke-opacity` | alpha 0–1 | `1` | 是 | 是 |
| `stop-color` | `<color>` | `black` | 否 | 是 |
| `stop-opacity` | alpha 0–1 | `1` | 否 | 是 |
| `color-interpolation` | `auto` `sRGB` `linearRGB`（SVG 渐变） | `sRGB` | 是 | 否 |
| `color-interpolation-filters` | `auto` `sRGB` `linearRGB`（SVG 滤镜基元） | `linearRGB` | 是 | 否 |
| `x`, `cx` | `<length-percentage>`（视口宽度） | `0` | 否 | 是 |
| `y`, `cy` | `<length-percentage>`（视口高度） | `0` | 否 | 是 |
| `r` | 非负 `<length-percentage>`（归一化视口对角线） | `0` | 否 | 是 |
| `rx`, `ry` | `auto` \| 非负 `<length-percentage>`（分别为视口宽度和高度） | `auto` | 否 | 是 |
| `d` | `none` \| `path("<SVG path data>")` | `none` | 否 | 是 |

SVG 渐变从渐变元素本身（包括继承）取 `color-interpolation`，而不是从它绘制的元素。SVG 渐变用直
alpha 插值；`auto` 对渐变用 `sRGB`，对滤镜基元用 `linearRGB`。

SVG 几何声明可以覆盖表现属性。`cx`/`cy` 定位圆和椭圆，`r` 定圆的尺寸，`rx`/`ry` 定椭圆或矩形圆角的
尺寸。一个 `auto` 半径跟随另一个，矩形半径钳制到矩形尺寸的一半。路径命令匹配时 `d` 会插值；否则离散
切换。

### 重置

| 属性 | 值 | 初始值 | 继承 | 动画 |
| --- | --- | --- | --- | --- |
| `all` | 仅 CSS 全局关键字 | `unset` | 否 | 否 |

### 简写

简写在样式表解析时展开为其子属性（内部含 `var()`/`light-dark()` 时则按元素展开）。省略的子属性重置
为初始值。

| 简写 | 设置 | 语法 |
| --- | --- | --- |
| `margin`, `padding`, `inset`, `scroll-padding` | 四个边 | 1–4 个值（上 右 下 左） |
| `border-width`, `border-style`, `border-color` | 四个边 | 1–4 个值 |
| `border-top`, `-right`, `-bottom`, `-left` | 一个边的宽度、样式、颜色 | `width ‖ style ‖ color` |
| `border` | 全部十二个边的子属性 | `width ‖ style ‖ color` |
| `border-radius` | 四个角 | `h{1,4} [/ v{1,4}]` |
| `outline` | `outline-width`、`-style`、`-color` | `width ‖ style ‖ color` |
| `background` | 颜色、图像、位置、尺寸、重复、原点、裁剪 | 层#，`position [/ size]`；只有最后一层可以带颜色；`background-attachment` 关键字被接受并丢弃 |
| `mask` | 图像、位置、尺寸、重复、原点、裁剪、合成、模式 | 层# |
| `font` | 样式、小型大写、字重、拉伸、字号、行高、字体族；重置连字、数字和 emoji 变体、variation 设置和光学尺寸 | `[style ‖ small-caps ‖ weight ‖ stretch-keyword] size[/line-height] family`（无系统字体关键字） |
| `font-variant` | 连字、小型大写、数字和 emoji 变体 | `normal` \| `none` \| 受支持变体关键字的无序组合 |
| `flex` | grow、shrink、basis | `none`（0 0 auto）、`auto`（1 1 auto）、`<grow> [<shrink>] ‖ <basis>`（省略时 grow/shrink 为 1，basis 为 0%） |
| `flex-flow` | 方向、换行 | `direction ‖ wrap` |
| `gap` | `row-gap`、`column-gap` | `row [column]` |
| `place-items` | `align-items`、`justify-items` | `align [justify]` |
| `place-content` | `align-content`、`justify-content` | `align [justify]` |
| `overflow` | `overflow-x`、`overflow-y` | `x [y]` |
| `overscroll-behavior` | `overscroll-behavior-x`、`-y` | `x [y]` |
| `contain-intrinsic-size` | `contain-intrinsic-width`、`-height` | `both` \| `width height` |
| `margin-inline`, `padding-inline`, `inset-inline`, `scroll-padding-inline`（也有 `-block` 形式） | 逻辑起点和终点边 | `start [end]` |
| `border-inline`, `border-block`（也有 `-start` 和 `-end` 形式） | 两个逻辑边或指定边的宽度、样式和颜色 | `width ‖ style ‖ color` |
| `border-inline-width`, `-style`, `-color`（也有 `border-block-*`） | 指定子属性在逻辑起点和终点边 | `start [end]` |
| `grid-template` | 行、列 | `none` \| `rows / columns` |
| `grid` | 行、列、`grid-auto-flow`、`grid-auto-rows`、`grid-auto-columns`（不含间距） | `grid-template` 形式 \| `rows / auto-flow ‖ dense [auto-columns]` \| `auto-flow ‖ dense [auto-rows] / columns` |
| `text-decoration` | 线、样式、颜色 | `line ‖ style ‖ color` |
| `-webkit-text-stroke` | 宽度、颜色 | `width ‖ color` |
| `list-style` | 类型、位置、图像 | `type ‖ position ‖ image`（单独一个 `none` 同时设置类型和图像） |
| `transition` | 属性、时长、缓动函数、延迟 | 项#：`property ‖ duration ‖ easing ‖ delay`（第一个时间值是时长） |
| `animation` | 名字、时长、缓动函数、延迟、迭代次数、方向、填充模式、播放状态 | 项# |

### Stencil 扩展

以 `-stencil-` 为前缀的属性驱动 CSS 没有对应词语的原生效果。它们是 Tern 引擎的特性，不是 Web 标准；Tern
自己的样式表如今只用 `-stencil-time` 和 `-stencil-particles`。除 `-stencil-caret-animation` 和
`-stencil-vibrancy` 之外都来自 `stencil-effects` crate：应用在 `#[app(plugins = [stencil_effects::Effects, ..])]`
中把该插件列在最前，它会在第一个样式表解析之前注册；没有它时，样式表会把它们当作未知属性丢弃。

| 属性 | 值 | 初始值 | 继承 | 动画 | 效果 |
| --- | --- | --- | --- | --- | --- |
| `-stencil-caret-animation` | `auto` `blink` `breathe` `steady` \| `caret(<on>, <off>, <fade>)`（时间值） | `auto` | 是 | 是 | 可编辑字段中的文本光标闪烁。 |
| `-stencil-vibrancy` | `none` `primary` `secondary` `tertiary` | `none` | 是 | 否 | 玻璃上的文本和行内 SVG 图标从它取色：每像素处玻璃处理过的背景加一个偏置后钳制（light −1、−0.55、−0.3；dark +0.95、+0.55、+0.3，按级别），只保留墨迹的 alpha。玻璃是该元素自身，或带 `backdrop-filter` 的祖先；当其最终生效的 `color-scheme` 为 dark 或匹配 `:-stencil-backdrop-dark` 时为暗色。持有行内内容的元素为整体做决定。没有玻璃或在增强对比度下时，墨迹保留自己的 `color`。 |
| `-stencil-shape` | `none` \| `shape-union(<smoothness>, round-rect(<x> <y> <w> <h> / <radius> [/ <exponent 2–8>])#)` | `none` | 否 | 是 | 把背景绘制为圆角矩形的平滑并集。 |
| `-stencil-progress` | `<number>` | `1` | 否 | 是 | 驱动 `reveal`（0 隐藏，1 显示）。用 `@keyframes` 对它做动画。 |
| `-stencil-time` | `<time>` | `0s` | 否 | 是 | 粒子及其他原生效果的时钟；用 `@keyframes` 对它做动画。 |
| `-stencil-text-effect` | `none` `reveal` `morph` `numeric` | `none` | 否 | 否 | 逐字形的文本运动。`reveal` 在 `-stencil-progress` 从 0→1 时让字形进入；`morph` 对任何文本替换做动画；`numeric` 对变化的数字做动画。 |
| `-stencil-text-stagger` | `<number>` ≥ 0 | `0` | 否 | 是 | 每个字形比前一个晚多少开始（0：同时开始）。 |
| `-stencil-text-offset` | `<length> <length>` | `0 0` | 否 | 是 | 字形的起始位置（x y），相对其所在位置。 |
| `-stencil-text-scale` | `<number> <number>` | `1 1` | 否 | 是 | 字形起始缩放（x y）。 |
| `-stencil-text-blur` | `<length>` ≥ 0 | `0` | 否 | 是 | 字形起始模糊半径。 |
| `-stencil-text-duration` | `<time>` ≥ 0 | `300ms` | 否 | 是 | `morph` 和 `numeric` 替换的时长。 |
| `-stencil-snapshot-transition` | `none` `fade` `blur` `wipe-left` `wipe-right` `wipe-up` `wipe-down` `genie` `poof` | `none` | 否 | 否 | 宿主捕获被移除元素时播放的退场效果。由 Tern 触发；插件无法触发。 |
| `-stencil-snapshot-duration` | `<time>` ≥ 0 | `300ms` | 否 | 是 | 该退场的时长。 |
| `-stencil-snapshot-target` | `<length>{4}`（x y w h） | `0 0 0 0` | 否 | 是 | `genie` 收缩到何处。 |
| `-stencil-background-extension` | `none` `mirror` | `none` | 否 | 否 | 通过镜像延伸背景。 |
| `-stencil-particles` | `none` \| `particles(poof\|sparks\|confetti, <seed>, <count> [, <lifetime>] [, <gravity>])` | `none` | 否 | 是 | 带种子的粒子爆发，绘制在元素内，在 `-stencil-time` 处采样。默认：lifetime 1s，gravity 120。 |
| `-stencil-follow` | `none` \| `follow(<frequency> <damping> <response>)` | `none` | 否 | 是 | 弹簧跟随 `-stencil-follow-target`，而不是跳到该处。 |
| `-stencil-follow-target` | `<length> <length>` | `0 0` | 否 | 是 | 跟随者移向的平移（x y）。 |
| `-stencil-squash` | `<number>` 0–0.15 | `0` | 否 | 是 | 来自跟随者加速度的挤压与拉伸。 |

```css
.my-answer {
	-stencil-text-effect: reveal;
	-stencil-text-offset: 0 8px;
	-stencil-text-blur: 4px;
	-stencil-text-stagger: .025;
	animation: my-resolve 500ms ease-out both;
}
@keyframes my-resolve { from { -stencil-progress: 0 } to { -stencil-progress: 1 } }
```

### 注册属性

Rust 应用、效果 crate 或插件用 `stencil_css::register_property` 添加自己的带类型子属性，可在解析使用它们的
样式表之前的任何时刻（更早解析的样式表视该名字为未知；被占用的名字会 panic）。注册之前算出的样式读取
初始值。每个属性都有名字、语法（`<number>`、`<length>`、`<length-percentage>`、`<time>`、`<angle>`、
`<color>`、列表中的一个标识符、一对数字或长度、逗号分隔的时间或标识符列表，或一个原生文法）、初始值，
以及是否继承和是否参与动画。样式表随后像使用内置属性一样使用它：级联、CSS 全局关键字、`var()`、过渡、
`@keyframes` 和计算值都有效。

```rust
let level = stencil_css::register_property(stencil_css::PropertyDesc {
	name: "-myapp-level",
	syntax: stencil_css::Syntax::Number,
	initial: "0",
	inherited: false,
	animatable: true,
	invalidation: stencil_css::Invalidation::Paint,
});
```

### 注册函数

应用以同样的方式添加 CSS 函数，可在解析使用它们的样式表之前的任何时刻（名字被占用或是内置名会
panic）：用 `stencil_ui::register_filter_fn(FilterFnDesc { name, parse, identity, to_gfx, active,
spatial, reach, escapes })` 注册滤镜函数，用 `stencil_ui::register_image_fn(name, parse, to_gfx)` 注册图像
函数，用 `stencil_ui::register_paint_source(name, paint)` 注册绘制源。`parse` 把函数的参数读入值（它们回
打为空格分隔的形式，`name(a b c)`；`css::Native` 值按其自身类型打印）。滤镜的 `to_gfx` 推入该元素的层要
应用的 `gfx::Filter`，给到一个 `FilterCx`（元素、其尺寸、层的边界与缩放、其层形状，以及跨多次绘制为它
保留的纹理）；`active` 说明它是否改变任何东西（不活跃的不占用层），`spatial` 说明它是否在边框盒空间中
工作，`reach` 是其输出把元素的墨迹延伸多远，`escapes` 说明它能否落到任何地方。图像函数的 `to_gfx` 给出
每个背景瓦片要填充的 `gfx::Paint`。`stencil_ui::register_layer_shape` 添加一个解析形状，元素的内容和背景
裁剪到它（`stencil-effects` 中的 `-stencil-shape`）；可以注册多个，样式取第一个其 `has` 接受它的。绘制
源自绘 `background-image: paint(name[, <arg>]*)`，其参数为数字、长度、颜色、字符串或 URL：它只为使用它
的盒子运行，给到 `PaintCx::content` 中图像的瓦片，并裁剪到层的绘制区域。注册的函数按参数逐个插值，条件
是两端是参数数目相同的同一函数；否则离散切换；其 `identity`（给到另一端的参数，它不改变任何东西的参数
值）让不含它的滤镜列表可以过渡到它。

元素扩展（`stencil_ui::register_extension`，任意时刻；之后创建的文档会实例化它，每进程至多 64 个）是一个
原生特性模块，拥有已注册的子属性：当某元素的样式声明其中之一时（或在追踪该元素期间）、每帧和每次
flush、在 `seek_animations` 时、以及被追踪元素被移除时，文档会调用它；它为其样式所声明（
`ExtensionDesc::paints`）的元素绘制内容，并可以在作者变换之前添加一个变换（`ExtensionDesc::transforms`）。
未声明其任何子属性的元素每次重算样式只需一次指针比较。`stencil-effects` 就是这样构建字形运动、粒子和
跟随的。

Tern 注册了 `monochrome([<color>] [<knockout>] [<stroke>])`：内容以单一墨色绘制（默认 `currentColor`），
其亮部损失 `<knockout>`（0–1，默认 1）的墨色，轮廓边缘内侧一条 `<stroke>` 宽（默认 0）的带保持全墨，使
彩色 emoji 看起来像线稿。

Tern 还注册了 `retro([<length>] [<integer>] [<number>])`：内容按 8-bit 屏幕的方式绘制。宽 `<length>`
（默认 `2px`；`0` 保留设备像素）的方形像素网格，各自取其中心处的颜色，每个通道经 4×4 有序抖动在网格上
量化到 `<integer>` 级（2–256，默认 4），且每个网格像素的最后几行按 `<number>`（0–1，默认 `.3`）变暗，像
CRT 的扫描线。

`crt([<curvature>] [<mask>] [<glow>])` 把内容放到一个 CRT 显像管上，每个参数 0–1。曲率（默认 `.5`）使图
像鼓起，在其之外用黑色玻璃圆化屏幕的角，压暗边框，并让红蓝电子束在边缘处略微偏离会聚；荫罩（默认
`.5`）把每组三条设备列像荫罩栅格那样分为红、绿、蓝；辉光（默认 `.4`）让光在明亮部分周围晕开。

两者中，一个参数只有在其后的每个参数都省略时才可省略，且两者都可插值，因此过渡可以把它们锐化掉。
并列使用时，`retro()` 在前，它们在管子上画出一幅 8-bit 图像：

```css
.my-game {
	filter: retro(3px 4 .35) crt(.6 .5 .4);
}
```

### 布局

布局支持块（含外边距折叠和浮动）、行内格式化（文本、`inline`、`inline-block`）、flex、grid、表格、列表
项，以及绝对、固定和 sticky 定位。

| `display` | 布局方式 |
| --- | --- |
| `block`, `list-item`, `table-cell`, `-webkit-box` | 块容器（`-webkit-box` 为其纵向的 line-clamp 形式） |
| `flow-root` | 开启新格式化上下文的块容器 |
| `inline` | 最近块的行内内容 |
| `inline-block`, `inline-flex`, `inline-grid`, `-webkit-inline-box` | 原子行内盒 |
| `flex`, `grid` | Flex / grid 容器 |
| `table`, `table-row`, `table-row-group`, `table-header-group` | 表格（自动列布局；`-stencil-table-shrink` 决定哪些列先变窄，`-stencil-table-break` 让它们断词而不是溢出，`-stencil-table-floor` 保持其可读并改为溢出） |
| `contents` | 无盒子；子元素顶替其位置 |
| `none` | 不渲染 |

根元素、flex 和 grid 项、浮动，以及绝对或固定定位的盒子会被块化（`inline` → `block`、`inline-flex` →
`flex`，……）。`position: sticky` 在绘制时应用其 inset。

`float: left | right` 把块容器的子元素，或其行内内容中的一个盒子，从流中取出放到那一侧，放置方式如
CSS 2.1 对浮动的规定：在它之前的浮动和它所在的那一行允许的范围内尽量靠上，放得下时挨着更早的浮动。
`width: auto` 的浮动收缩以适配其内容。在浮动旁边的行盒被缩短（一个没有词能放在旁边的行移到它们下
方），而开启格式化上下文的盒子（`flow-root`、`overflow` 非 `visible`、flex、grid 和 table 盒）靠在浮动旁
边（被变窄）或移到其下方；其他块忽略浮动。`clear` 把一个块移到更早的左浮动、右浮动或全部浮动之下。
开启格式化上下文的盒子会长高以包含其浮动；其他块不会。绝对定位的盒子以及 flex 和 grid 项不浮动。浮
动按文档顺序与其兄弟一起绘制。

块、flex、grid 或 table 盒上的 `content-visibility: auto` 只有在其内容靠近其滚动容器在窗口中显示的部分
（两侧各一个这样的范围）、持有焦点，或持有被滚动进视野或被脚本聚焦的元素时，才布局、绘制并暴露其
内容。同时该盒子保持 `contain-intrinsic-width` / `-height` 给它的尺寸（`auto` 记住它上次布局时的尺寸），
其内容保留上次的样式，且 Tab 会跳过它们。`hidden` 总是跳过其内容。给很长的块列表设
`content-visibility: auto; contain-intrinsic-height: auto 200px`，让只有显示的部分才花费布局。

`contain: inline-size` 在盒子的宽度来自其内容（收缩适配的父级、浮动、flex basis）之处，按它为空来决定
其宽度：它只贡献其 padding、border 和 `contain-intrinsic-width`，其内容在它得到的宽度内布局。用在文本
绝不能加宽其容器的盒子上。`size` 对高度做同样的事。`paint` 像 `overflow: clip` 那样把后代裁剪到
padding 盒；`paint` 和 `layout` 让盒子成为堆叠上下文，并成为绝对定位后代的包含块。`style` 被接受但没有
效果。`content` 是 `layout style paint`；`strict` 是 `size layout style paint`。

滚动容器在其上方内容改变尺寸时让你读到的东西保持在原处（滚动锚定）：一旦从顶部滚开，滚动口顶部的
盒子就停留在原处。`overflow-anchor: none` 会为一个容器关闭该行为，或把一个盒子排除在锚之外。

Grid 用 `grid-template-columns` / `-rows` 和 `grid-column` / `grid-row` 的线号与跨度放置项目；未放置的项目
流入下一个空闲格，逐行（`grid-auto-flow: column` 逐列填充，`dense`
填补更早的项目留下的洞），进入由 `grid-auto-rows` / `-columns` 定尺寸的隐式轨道：

```css
.board {
	display: grid;
	grid-template-columns: 120px repeat(2, minmax(0, 1fr));
	gap: 6px;
}
.board > div { padding: 8px; border-radius: 6px; background: var(--accent-tint-strong); }
.board .tall { grid-row: span 2; }
.board .wide { grid-column: 2 / span 2; }
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/styles-css-grid.light.png" srcset="../figures/styles-css-grid.light.png 2x" alt="A three-column grid: a fixed 120 px column holding a cell two rows tall, two equal 1fr cells beside it, and a cell spanning both fr columns below them">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/styles-css-grid.dark.png" srcset="../figures/styles-css-grid.dark.png 2x" alt="A three-column grid: a fixed 120 px column holding a cell two rows tall, two equal 1fr cells beside it, and a cell spanning both fr columns below them">
</figure>

`repeat(auto-fill, …)` 按容器能放下多少次就重复其轨道多少次，因此
`grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))` 会生成尽可能多的至少 200px 宽的列，并把剩余
空间在它们之间分摊。`repeat(auto-fit, …)` 随后折叠没有任何项目填充的重复轨道，因此少量项目会拉伸到整
个宽度。

## 选择器

| 选择器 | 支持 |
| --- | --- |
| 类型 `div`、通配 `*`、类 `.a`、id `#a` | 是。类型名不区分大小写，类和 id 区分。 |
| `[attr]` `[attr=v]` `[attr~=v]` `[attr\|=v]` `[attr^=v]` `[attr$=v]` `[attr*=v]` | 是，可带 `i`（不区分大小写）或 `s` 标志 |
| 后代（空格）、子 `>`、下一个兄弟 `+` | 是 |
| 后续兄弟 `~` | 是 |
| 列组合器 `\|\|`、命名空间 `ns\|a` | 否 |
| 选择器列表 `a, b` | 是。一个无效选择器会丢弃整条规则。 |
| `&` | 在嵌套规则中（见[规则与嵌套](#规则与嵌套)） |

特异性遵循 Selectors 4。

### 伪类

| 伪类 | 匹配 |
| --- | --- |
| `:hover`, `:active` | 指针之下 / 正被按下 |
| `:focus`, `:focus-visible`, `:focus-within` | 键盘焦点 |
| `:checked`, `:disabled` | 元素带有 `checked` / `disabled` 属性（属性测试，如同 `[checked]`） |
| `:first-child`, `:last-child`, `:only-child` | 在兄弟中的位置 |
| `:first-of-type`, `:last-of-type` | 在同标签兄弟中的位置 |
| `:nth-child(An+B [of S])`, `:nth-last-child(An+B [of S])` | 计数位置；`of S` 过滤兄弟 |
| `:nth-of-type(An+B)`, `:nth-last-of-type(An+B)` | 在同标签兄弟中的计数位置 |
| `:root` | 文档根（在作用域样式表内永不匹配） |
| `:empty` | 没有子元素或文本 |
| `:not(S#)`, `:is(S#)`, `:where(S#)` | `:where` 不增加特异性 |
| `:has(R#)` | 其下方（或对 `+ …` 为其后方）有元素匹配某个参数；特异性按 `:is` 计算 |

`:not()`、`:is()` 和 `:where()` 的参数是复杂选择器：`:where(table.grid th)`、`:is(.a > .b, .c + .d)` 和
`:not(.off *)` 都可用，元素是每个参数的主语。`of S` 只接受复合选择器（`:nth-child(2n of .on)`）。
`:has()` 的参数相对该元素：`.card:has(img)`（后代）、`.list:has(> .on)`（子元素）、`li:has(+ li.sel)`
（下一个兄弟）；`:has()` 不能出现在另一个 `:has()` 之内。其余一切（`:enabled`、`:link`、`:visited`、
`:target`、`:placeholder-shown`、`:read-only` 等）都是不支持的伪类。

### 伪元素

| 伪元素 | 说明 |
| --- | --- |
| `::before`, `::after`（也有 `:before`、`:after`） | 设有 `content` 时生成的盒子；不在文本字段、`img` 或 `svg` 上 |
| `::marker` | `display: list-item` 且 `list-style-type` 非 `none` 的列表标记 |
| `::placeholder` | 文本字段占位符 |
| `::selection` | 选中的文本；只应用其颜色 |
| `::spelling-error` | 文本字段中拼写错误的词；只应用 `text-decoration-color`（点的颜色，默认红） |
| `::highlight(name)` | 文本字段中自定义高亮 `name` 的原子（聊天附件令牌）；应用 `color` 和 `background-color` |
| `::-webkit-scrollbar` | 只接受 `display: none`（隐藏滚动条） |

伪元素必须结束选择器，且不能出现在 `:is()`/`:not()`/`:where()`/`:has()` 之内。

## At 规则

### `@media`

```css
@media (max-width: 720px) and (prefers-reduced-motion: reduce) { … }
```

| 特性 | 值 |
| --- | --- |
| `max-width`, `max-height` | 仅 `px`；与窗口尺寸比较（含端点） |
| `prefers-reduced-motion` | `reduce` |
| `prefers-contrast` | `more`, `no-preference` |
| `prefers-color-scheme` | `light`, `dark`；窗口的外观（或应用自己的选择，`Doc::preferences`） |

特性用 `and` 连接；单词 `screen`、`all` 和 `only` 允许出现并被忽略。嵌套的 `@media` 块与其父块取交集。其
他任何东西都是丢弃该块的错误：`min-width`、`min-height`、范围语法（`width < 600px`）、`orientation`、
`hover`、`not`、`or`、逗号列表，以及诸如 `print` 的媒体类型。对于亮色与暗色，用 `light-dark()` 或主题变
量（[CSS 变量](/notes/tern/styles/variables/)）比 `prefers-color-scheme` 块更合适。

Tern 不理会系统的减弱动态效果或减弱透明度设置：
`@media (prefers-reduced-motion: reduce)` 可以解析但永不匹配。

### `@layer`

```css
@layer base, theme;              /* declares the order */
@layer theme { .row { color: var(--t2); } }
@layer theme.dark { … }          /* a sublayer of theme */
@layer { … }                     /* an anonymous layer */
```

层按其名字在所有样式表中首次出现的顺序排名（后面的样式表里的 `@layer base` 加入同一个层）；一层的
子层排在该层自身规则之前，未分层的规则排在所有层之上，无论其特异性。对 `!important` 声明，该顺序反
转。`@layer` 可嵌套在 `@media` 中，`@media` 也可嵌套在 `@layer` 中；它不能嵌套在样式规则内。不支持
`revert-layer`。

### `@scope`

```css
@scope (.task-list) to (.embedded-panel) {
    :scope { padding: 8px; }
    .row { color: var(--t2); }
}
```

作用域根包含在内；匹配上限及其后代被排除。这样任务列表的选择器就不会伸入内嵌面板。作用域根和上限
不增加特异性。
当其他方面相同的作用域规则同时匹配时，更近的作用域根先于源顺序胜出。
`:scope` 匹配最内层的作用域根。

### `@container`

```css
.task-list { container: task-list / inline-size; }

@container task-list (width < 400px) {
    .task-list .secondary { display: none; }
}
```

查询以该容器的 CSS 像素测量最近的合格祖先的内容盒。容器名可选。设 `container-type: inline-size` 查询
其行内轴而不让后代决定该尺寸，或设 `container-type: size` 查询两个轴。`container-name` 单独设置其名
字。条件支持以像素计的 `width`、`height`、`inline-size` 和 `block-size`、`min-` 和 `max-` 边界、诸如
`320px <= width < 400px` 的比较，以及用 `and` 连接的多个条件。
查询不能为其自身的容器设置样式。

### `@starting-style`

```css
.toast {
    opacity: 1;
    transition: opacity 160ms;
    @starting-style { opacity: 0; }
}
```

起始样式用来为刚变为显示的元素上的过渡提供初始值。它们也可以包住一组样式规则。它们只在那个初始值
上参与级联，因此把它们放在同等特异性的普通声明之后。

### `@keyframes`

`@keyframes name { from {…} 50%, 70% {…} to {…} }`。偏移是 `from`、`to` 和 0–100% 的百分比。关键帧可以为
其后那一段设置 `animation-timing-function`。同名时最后一个 `@keyframes` 胜出。名字跨样式表全局（作用
域样式表除外），所以要给你的名字加前缀。

### `@font-face`

解析以检查错误，然后被忽略：插件无法加载字体。它需要 `font-family` 和 `src`；`font-weight`、
`font-display`、`font-style`、`font-stretch`、`unicode-range` 和 `font-feature-settings` 描述符被接受。

### 其余一切

`@import`、`@supports`、`@property`、`@namespace`、`@page` 和 `@counter-style` 会被以 `unsupported at-rule`
拒绝。

## 过渡与动画

过渡遵循 CSS Transitions（带 Chromium 的反转行为）；`@keyframes` 动画遵循 CSS Animations。当
`transition-property` 中的属性因样式变化（你的视图切换的类、`:hover` 等）而改变值时，过渡开始。
`transition-property: all` 覆盖"动画"列为是的每个属性。指名一个不参与动画的属性没有任何作用；指名未
知属性被接受并忽略。

动画对"动画：是"的属性（长度、颜色、数字、阴影、变换、滤镜等）插值。关键字属性（`display`、
`visibility`、`position` 等）和自定义属性离散切换；无法插值的一对值也一样。

`filter` 和 `backdrop-filter` 列表在按位置匹配时逐函数插值；较短的列表（`none` 视为空）用较长列表各函
数的恒等式补齐（`blur(0)`、`saturate(1)`、`brightness(1)`、恒等的 `color-matrix()`、`glass(… 0%)`，……），
因此 `backdrop-filter: none` → `glass()` 会在 `opacity: 1` 时把玻璃成形。某位置上类型不同的列表，或含
`url()` 或没有恒等式的注册函数的列表，离散切换。背景颜色以预乘 sRGB 按其 alpha 插值，因此玻璃表面可
以从 `transparent` 在 `opacity: 1` 时到来。

在减弱动态效果（`prefers-reduced-motion: reduce`）下，引擎为每个样式表减弱运动，不需要你写任何规则：

- 位移属性（`transform`、`translate`、`scale`、`rotate`、`top`/`right`/`bottom`/`left`、`width`/`height` 及其
  `min-`/`max-` 上限、margin、padding、`flex-basis`、`gap`、`grid-template-rows` 和 `grid-template-columns`、
  `clip-path`、`background-position`、`stroke-dasharray`、`stroke-dashoffset`、`-stencil-shape`）的过渡不运
  行：新值立即生效。
- `@keyframes` 动画（以及 Rust 的 `animate()` 动画）把每个位移属性保持在其停留的关键帧上：有限动画停
  在结束处，无限动画停在开始处。
- 其他一切（opacity、颜色、`filter` 和 `backdrop-filter`、阴影、自定义属性）仍然动画。有限过渡或动画
  此时至多 150ms，`spring()` 缓动失去弹跳。无限动画保持其节奏。
- 滚动驱动动画（`animation-timeline` 非 `auto`）跟随用户自己的滚动，保持原样。

`@media (prefers-reduced-motion: reduce) { … }` 只用于引擎无法得知的事，例如停掉一个循环脉冲。光标
已经这样做了。自行选择减弱形式的 Rust 代码调用 `Document::animate_exact`，它会按给定内容播放关键帧。

## Tern 插件与 TSP 样式表

| 来源 | 样式表名 | 作用域 |
| --- | --- | --- |
| 清单 `styles` | `plugin:<host>:<id>:styles`（本机为 `plugin:local:<id>:styles`） | 全局作者样式表 |
| `tern.css(name, source)` | `plugin:local:<id>:<name>` | 全局作者样式表 |
| TSP 程序的表面样式表 | `tsp:<scope>:<name>` | 限于其表面（见[作用域样式表](#作用域样式表)） |

插件样式表是普通的作者样式表。其规则可以匹配窗口中的任何东西，因此要在你的选择器前加上你块的
region（`[data-surface="plugin.<plugin>.<block>"]`）或你自己的类。新样式表排在级联的最后；替换样式表
（一次重载，或用同名再次调用 `tern.css`）保持其位置。

对插件样式表，Tern 以警告 `plugin style sheet has errors` 记录错误，带样式表名，每个错误为
`file:line:column: message`。在 Tern 的日志里找它。对 TSP 表面样式表，错误作为每张表一个 `error` 事件
回到程序：`sheet` 是样式表名，`msg` 是每个错误按
``line:column: message in `snippet` `` 连接、以 `; ` 分隔：

```text
{"ev":"error","sheet":"main","msg":"2:6: unsupported length unit `dvh` in `width: 2dvh;`; 3:1: unsupported pseudo-class `:enabled` in `.t:enabled {`","sf":"s1"}
```

### 作用域样式表

TSP 程序随其表面附带的样式表限于该表面。插件样式表不作用域化。在作用域样式表中：

- 每个选择器前面加一个 `[data-scope="<scope>"]` 祖先（不增加特异性），因此规则只匹配表面之内，且
  `:root` 永不匹配。
- 它自己的 `@keyframes` 是私有的：该表内的 `animation-name` 声明引用它自己的副本；其他名字保持全局。
- 越出表面的声明被丢弃并报错：任何 `url()`（包括本地 SVG 片段）和 `position: fixed`，`@keyframes` 内
  也不例外。

## 从 Web 而来

- 没有列组合器 `||`，也没有命名空间选择器。
- `:checked` 和 `:disabled` 测试属性；除这两个之外没有 `:enabled`、`:link`、`:visited`、`:target` 或表单
  状态伪类。
- `@media` 只认识 `max-width`、`max-height`（px）和四个偏好特性。没有 `min-width`。随方案切换的颜色用
  `light-dark()` 比用 `prefers-color-scheme` 块更合适。
- 没有 `fit-content` 尺寸关键字，没有 `aspect-ratio`，没有 `grid-template-areas` 或命名网格线，没有三分
  量位置，没有 `linear()` 缓动，除 `calc()`、`min()`、`max()` 和 `clamp()` 之外没有其他数学函数。
- 没有 `@property`，也没有计数器（`counter()`、`counter-reset`、`counter-increment`）。
- `cursor` 不接受 `url()`。`::-webkit-scrollbar` 只隐藏滚动条；`::selection` 只接受颜色。
