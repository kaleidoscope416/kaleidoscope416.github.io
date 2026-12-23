---
title: "CSS 速览"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/styles/css-summary"
published: true
---

StencilKit（`stencil-ui`）用真正的 CSS 来为它的文档设置样式，而不需要浏览器。本页列出它接受和拒绝的内容；[支持的 CSS](/notes/tern/styles/css/) 包含每个值及其注意事项。一份样式表永远不会整体失败：未知属性、错误值、不支持的选择器或 at-rule 只会丢弃对应的那条声明、规则或代码块并报错（`Document::add_sheet` 会返回它们，附带行号和列号）；其余部分照常生效。

## 值

- 长度 `px` `em` `rem` `%` `vw` `vh` `vmin` `vmax` `ch` `ex` `lh` `pt` …；`calc()` `min()` `max()` `clamp()`；
  时间 `s` `ms`；角度 `deg` `rad` `grad` `turn`；`fr`。
- 颜色：十六进制、命名色、`transparent`、`currentColor`、`rgb()`、`hsl()`、`oklab()`、`oklch()`、相对颜色
  （`rgb(from …)`）、`color-mix()`、`light-dark()`。
- `--custom` 自定义属性及 `var(--x, fallback)`；`inherit`、`initial`、`unset`；`!important`。
- 图片：`linear-`、`radial-`、`conic-gradient()` 及其 `repeating-` 形式，带 `data:` 图片的 `url()`。
- `transform`：全部 2D/3D 函数（`translate*`、`scale*`、`rotate*`、`skew*`、`matrix*`、`perspective()`）；以及
  `translate`、`rotate`、`scale` 属性。
- `filter`、`backdrop-filter`：`blur()` `brightness()` `contrast()` `grayscale()` `invert()` `opacity()` `saturate()`
  `sepia()` `hue-rotate()` `drop-shadow()`，以及 `glass()`（液态玻璃，仅限 `backdrop-filter`）。
- 缓动：`linear`、`ease*`、`cubic-bezier()`、`steps()`、`step-start`、`step-end`、`spring(<duration>, <bounce>)`。

## 属性

- **盒模型：** `display`（`block` `inline` `inline-block` `flex` `grid` `contents` `list-item` `flow-root` `table…`
  `none`）、`position`（含 `sticky`、`fixed`）、`float`、`clear`、`inset` 及各边、`z-index`、`box-sizing`、
  `width`/`height` 及 `min-`/`max-`、`margin`、`padding`、`overflow`、`visibility`、`zoom`、`contain`。
- **Flex 与 grid：** `flex`、`flex-flow` 及其分写属性、`order`、`align-*`、`justify-*`、`place-*`、`gap`、
  `grid-template-columns`/`-rows`（`repeat()` 包括 `auto-fill`/`auto-fit`、`minmax()`、`fit-content()`）、
  `grid-column`、`grid-row`、`grid-auto-*`、`grid-template`、`grid`。
- **背景：** `color`、`opacity`、`background` 及其分写属性（也包括 `background-clip: text`）、`object-fit`、
  `object-position`、`image-rendering`、`color-scheme`。
- **边框：** `border` 及其全部分写属性、`border-radius`、`outline`、`outline-offset`、`border-collapse`。
- **效果：** `box-shadow`（列表、`inset`）、`transform-origin`、`perspective`、`filter`、`backdrop-filter`、
  `mix-blend-mode`、`isolation`、`clip-path`、`mask` 及其分写属性、`will-change`。
- **文本：** `font` 与 `font-*`（`family` `size` `weight` `style` `stretch` `variation-settings` `variant-numeric`
  等）、`line-height`、`letter-spacing`、`word-spacing`、`text-align`、`text-decoration`、`text-shadow`、
  `text-transform`、`text-overflow`、`line-clamp`、`white-space`、`word-break`、`overflow-wrap`、`text-wrap`、
  `vertical-align`、`list-style`、`content`（字符串、`attr()`）、`-webkit-text-stroke`、`writing-mode`、`direction`、
  `tab-size`、`caret-color`、`accent-color`。
- **交互：** `cursor`、`pointer-events`、`user-select`、`touch-action`、`scrollbar-width`/`-color`、
  `scroll-behavior`、`scroll-padding`、`scroll-snap-*`、`overscroll-behavior`。
- **动效：** `transition`、`animation` 及其全部分写属性；滚动驱动的 `animation-timeline`、
  `animation-range`。
- **SVG：** `fill`、`stroke`、`stroke-width`、`stroke-linecap`、`stroke-linejoin`、`stroke-dasharray`、
  `stroke-dashoffset`（可动画）、`fill-opacity`、`stroke-opacity`、`stop-color`、`d: path()`，以及作为长度的
  `x` `y` `cx` `cy` `r` `rx`（`cx: 4px`，而非 `cx: 4`）。

## 选择器与 at-rule

- 类型选择器、`*`、`.class`、`#id`、`[attr…]`（所有运算符，`i`/`s` 标志）；组合器：空格、`>`、`+`、`~`；选择器列表；使用 `&` 的嵌套。
- `:hover` `:active` `:focus` `:focus-visible` `:focus-within`、`:checked`/`:disabled`（属性测试）、
  `:first-child` `:last-child` `:only-child` `:first-of-type` `:last-of-type`、`:nth-child(An+B [of S])`、
  `:nth-last-child()`、`:nth-of-type()`、`:root`、`:empty`、`:not()` `:is()` `:where()` `:has()`。
- `::before`/`::after`、`::marker`、`::placeholder`、`::selection`。
- `@keyframes`；`@media` 支持 `max-width`/`max-height`（px）、`prefers-color-scheme`、`prefers-reduced-motion`、
  `prefers-contrast`，用 `and` 连接；`@layer`、`@scope`、`@container`、`@starting-style`。`@font-face` 被忽略：
  请从 Rust 侧注册字体（`doc.fonts.add_face_data`）。

## 不支持（报错）

- `@property`（自定义属性不可动画）、`@import`、`@supports`、`@namespace`、`@page`、`@counter-style`。
- `counter()`、`counters()`、`counter-reset`、`counter-increment`：请从 Rust 侧设置变化的数字（`set_text`）。
- `aspect-ratio`、`grid-template-areas`、`backface-visibility`、`-webkit-text-fill-color`（改用 `color: transparent`
  配合 `background-clip: text`）、`font-feature-settings` 属性、`animation-composition`、`offset-path`。
- `fit-content` 关键字、`linear(…)` 缓动、`round()` `abs()` `sin()` 等数学函数、`hwb()` `lab()` `lch()`
  `color()`、系统颜色、`dvh` `svh` `lvh`、`image-set()`、`cross-fade()`、三值 position、`revert`、
  `revert-layer`。
- `:enabled`、`:link`、`:visited`、`:target`、`:placeholder-shown`、`:read-only`；列组合器 `||`。
- `@media` 的 `min-width`、`min-height`、范围写法（`width < 600px`）、`not`、`or`、逗号列表、`print`。

## Stencil 扩展

- `spring()` 缓动、`glass()`、`-stencil-text-snap`（字形像素对齐）、`-stencil-caret-animation`、
  `-stencil-vibrancy`、`-stencil-aim`。
- 仅在启用 `stencil-effects` 插件时可用（`#[app(plugins = [stencil_effects::Effects])]`；未启用则无法识别）：
  `-stencil-shape`、`-stencil-text-effect` 与 `-stencil-text-*`、`-stencil-particles`、`-stencil-time`、
  `-stencil-follow`、`color-field()`、`mesh-gradient()`、`perimeter-gradient()`、`ripple()`、`color-matrix()`、
  `variable-blur()`。
