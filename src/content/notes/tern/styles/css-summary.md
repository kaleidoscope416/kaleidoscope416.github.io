---
title: "CSS at a glance"
pubDate: 2026-12-22
lang: 'en'
published: true
---

StencilKit (`stencil-ui`) styles its document with real CSS, without a browser. This page lists what it accepts and
rejects; [Supported CSS](/notes/tern/styles/css/) has every value and caveat. A sheet never fails as a whole: an unknown property, bad
value, unsupported selector or at-rule drops just that declaration, rule or block with an error
(`Document::add_sheet` returns them, with line and column); the rest applies.

## Values

- Lengths `px` `em` `rem` `%` `vw` `vh` `vmin` `vmax` `ch` `ex` `lh` `pt` …; `calc()` `min()` `max()` `clamp()`;
  times `s` `ms`; angles `deg` `rad` `grad` `turn`; `fr`.
- Colors: hex, named, `transparent`, `currentColor`, `rgb()`, `hsl()`, `oklab()`, `oklch()`, relative colors
  (`rgb(from …)`), `color-mix()`, `light-dark()`.
- `--custom` properties with `var(--x, fallback)`; `inherit`, `initial`, `unset`; `!important`.
- Images: `linear-`, `radial-`, `conic-gradient()` and their `repeating-` forms, `url()` with `data:` images.
- `transform`: all 2D/3D functions (`translate*`, `scale*`, `rotate*`, `skew*`, `matrix*`, `perspective()`); the
  `translate`, `rotate`, `scale` properties.
- `filter`, `backdrop-filter`: `blur()` `brightness()` `contrast()` `grayscale()` `invert()` `opacity()` `saturate()`
  `sepia()` `hue-rotate()` `drop-shadow()`, and `glass()` (liquid glass, `backdrop-filter` only).
- Easing: `linear`, `ease*`, `cubic-bezier()`, `steps()`, `step-start`, `step-end`, `spring(<duration>, <bounce>)`.

## Properties

- **Box:** `display` (`block` `inline` `inline-block` `flex` `grid` `contents` `list-item` `flow-root` `table…`
  `none`), `position` (with `sticky`, `fixed`), `float`, `clear`, `inset` and sides, `z-index`, `box-sizing`,
  `width`/`height` and `min-`/`max-`, `margin`, `padding`, `overflow`, `visibility`, `zoom`, `contain`.
- **Flex and grid:** `flex`, `flex-flow` and longhands, `order`, `align-*`, `justify-*`, `place-*`, `gap`,
  `grid-template-columns`/`-rows` (`repeat()` incl. `auto-fill`/`auto-fit`, `minmax()`, `fit-content()`),
  `grid-column`, `grid-row`, `grid-auto-*`, `grid-template`, `grid`.
- **Background:** `color`, `opacity`, `background` and longhands (`background-clip: text` too), `object-fit`,
  `object-position`, `image-rendering`, `color-scheme`.
- **Borders:** `border` and all its longhands, `border-radius`, `outline`, `outline-offset`, `border-collapse`.
- **Effects:** `box-shadow` (lists, `inset`), `transform-origin`, `perspective`, `filter`, `backdrop-filter`,
  `mix-blend-mode`, `isolation`, `clip-path`, `mask` and longhands, `will-change`.
- **Text:** `font` and `font-*` (`family` `size` `weight` `style` `stretch` `variation-settings` `variant-numeric`
  …), `line-height`, `letter-spacing`, `word-spacing`, `text-align`, `text-decoration`, `text-shadow`,
  `text-transform`, `text-overflow`, `line-clamp`, `white-space`, `word-break`, `overflow-wrap`, `text-wrap`,
  `vertical-align`, `list-style`, `content` (strings, `attr()`), `-webkit-text-stroke`, `writing-mode`, `direction`,
  `tab-size`, `caret-color`, `accent-color`.
- **Interaction:** `cursor`, `pointer-events`, `user-select`, `touch-action`, `scrollbar-width`/`-color`,
  `scroll-behavior`, `scroll-padding`, `scroll-snap-*`, `overscroll-behavior`.
- **Motion:** `transition`, `animation` and all their longhands; scroll-driven `animation-timeline`,
  `animation-range`.
- **SVG:** `fill`, `stroke`, `stroke-width`, `stroke-linecap`, `stroke-linejoin`, `stroke-dasharray`,
  `stroke-dashoffset` (animates), `fill-opacity`, `stroke-opacity`, `stop-color`, `d: path()`, and `x` `y` `cx` `cy`
  `r` `rx` as lengths (`cx: 4px`, not `cx: 4`).

## Selectors and at-rules

- Type, `*`, `.class`, `#id`, `[attr…]` (every operator, `i`/`s` flags); combinators space, `>`, `+`, `~`; lists;
  nesting with `&`.
- `:hover` `:active` `:focus` `:focus-visible` `:focus-within`, `:checked`/`:disabled` (attribute tests),
  `:first-child` `:last-child` `:only-child` `:first-of-type` `:last-of-type`, `:nth-child(An+B [of S])`,
  `:nth-last-child()`, `:nth-of-type()`, `:root`, `:empty`, `:not()` `:is()` `:where()` `:has()`.
- `::before`/`::after`, `::marker`, `::placeholder`, `::selection`.
- `@keyframes`; `@media` with `max-width`/`max-height` (px), `prefers-color-scheme`, `prefers-reduced-motion`,
  `prefers-contrast`, joined by `and`; `@layer`, `@scope`, `@container`, `@starting-style`. `@font-face` is ignored:
  register fonts from Rust (`doc.fonts.add_face_data`).

## Not supported (reported as errors)

- `@property` (custom properties do not animate), `@import`, `@supports`, `@namespace`, `@page`, `@counter-style`.
- `counter()`, `counters()`, `counter-reset`, `counter-increment`: set changing numbers from Rust (`set_text`).
- `aspect-ratio`, `grid-template-areas`, `backface-visibility`, `-webkit-text-fill-color` (use `color: transparent`
  with `background-clip: text`), the `font-feature-settings` property, `animation-composition`, `offset-path`.
- The `fit-content` keyword, `linear(…)` easing, `round()` `abs()` `sin()` and other math, `hwb()` `lab()` `lch()`
  `color()`, system colors, `dvh` `svh` `lvh`, `image-set()`, `cross-fade()`, three-value positions, `revert`,
  `revert-layer`.
- `:enabled`, `:link`, `:visited`, `:target`, `:placeholder-shown`, `:read-only`; the column combinator `||`.
- `@media` `min-width`, `min-height`, ranges (`width < 600px`), `not`, `or`, comma lists, `print`.

## Stencil extensions

- `spring()` easing, `glass()`, `-stencil-text-snap` (glyph pixel snapping), `-stencil-caret-animation`,
  `-stencil-vibrancy`, `-stencil-aim`.
- Only with the `stencil-effects` plugin (`#[app(plugins = [stencil_effects::Effects])]`; unknown without it):
  `-stencil-shape`, `-stencil-text-effect` and `-stencil-text-*`, `-stencil-particles`, `-stencil-time`,
  `-stencil-follow`, `color-field()`, `mesh-gradient()`, `perimeter-gradient()`, `ripple()`, `color-matrix()`,
  `variable-blur()`.
