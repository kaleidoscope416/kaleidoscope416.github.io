---
title: "Supported CSS"
pubDate: 2026-12-22
lang: 'en'
published: true
---

StencilKit's engine (`stencil-ui`) styles StencilKit apps and Tern's plugin views without a browser. It accepts a
defined subset of CSS, plus a few Stencil extensions. This page lists exactly what the engine accepts, what it
ignores, and what it rejects; [CSS at a glance](/notes/tern/styles/css-summary/) is the short list. For where a Tern plugin's sheet
comes from, see [Tern plugin and TSP sheets](#tern-plugin-and-tsp-sheets) and [Styling views](/notes/tern/styles/); for the
theme variables, [CSS variables](/notes/tern/styles/variables/).

## Errors

The parser never fails a whole sheet. It drops what it cannot use and keeps the rest, and reports each error with its
line and column (`Document::add_sheet` returns them):

| What | Result |
| --- | --- |
| Unknown property | Declaration dropped, error `unknown property` |
| Known property, invalid value | Declaration dropped, error |
| Ignored property (see below) | Declaration dropped silently |
| Unsupported selector, pseudo-class or pseudo-element | Whole rule dropped (all its selectors), error |
| Unsupported at-rule (`@import`, `@supports`, …) | At-rule dropped, error `unsupported at-rule` |
| Unsupported media or container query | The conditional block dropped, error |
| `var()` that resolves to nothing, without fallback | Property treated as `unset` for that element (no error) |
| `var()` that resolves to an invalid value | Property treated as `unset` for that element (no error) |

These properties are accepted and dropped with no error, for compatibility with web stylesheets:
`-moz-osx-font-smoothing`, `text-rendering`, `-webkit-tap-highlight-color`, `-webkit-box-orient`.

## Syntax

### Rules and nesting

Style rules, `@media`, `@layer`, `@scope`, `@container`, `@starting-style`, `@keyframes` (also `@-webkit-keyframes`) and
`@font-face` are the only rules. CSS Nesting works and flattens into plain rules at parse time:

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

- `&` stands for the parent selector list. Each `&` counts as the most specific parent for specificity.
- A nested selector without `&` is relative: a leading `>` or `+` uses that combinator, else descendant.
- A nested selector cannot both start with a combinator and contain `&`.
- Nothing can nest inside a rule whose selector ends in a pseudo-element.
- Only `@media` and `@starting-style` can nest inside a style rule. A nested `@keyframes` is an error.

### `!important`

`!important` works on any declaration, custom properties included. The cascade applies all normal declarations, then
all `!important` ones, so an important declaration beats any normal one.

### Cascade order

For one element, declarations win in this order (later wins):

1. Tern's user-agent sheet.
2. Author rules (Tern's built-in sheets, then plugin sheets), by cascade layer (see [`@layer`](#layer)), then by
   specificity, then by sheet order, then by position in the sheet. Because plugin sheets register after Tern's, your
   rule beats Tern's rule of equal layer and specificity.
3. The element's inline style.
4. Then `!important` declarations: author rules with the layers in reverse (unlayered lowest, the first layer
   highest), then the CSS theme, then inline `!important`.

A CSS theme ([Themes](/notes/tern/guides/themes/)) counts every declaration as `!important`: it beats every author rule and inline
style, and only inline `!important` beats it.

Running transitions, then CSS animations, then script animations paint over the cascaded value. See
[Styling views](/notes/tern/styles/) for how this plays with Tern's own classes.

### CSS-wide keywords

Every property accepts `inherit`, `initial` and `unset`. `revert` and `revert-layer` are not supported. The `all`
property accepts only these three keywords.

### Inheritance

Properties marked "Inherited: yes" in the tables below inherit by default; the rest reset to their initial value.
Custom properties always inherit.

## Values

### Lengths and percentages

| Unit | Meaning |
| --- | --- |
| `px` | CSS pixels |
| `in`, `cm`, `mm`, `q`, `pt`, `pc` | Absolute units, at 96 CSS px per inch |
| `em`, `rem` | Element and document-root font size, respectively (`em` in `font-size` uses the parent's size) |
| `ex`, `cap` | Font x-height and cap height |
| `ch`, `ic` | Advance of `0` and `水` in the font, respectively; fall back to `0.5em` and `1em` when unavailable |
| `lh`, `rlh` | Element and document-root line height, respectively |
| `vw`, `vh` | 1% of the window's width or height |
| `vmin`, `vmax` | 1% of the smaller or larger window dimension |
| `vi`, `vb` | 1% of the window's inline or block dimension, using the root writing mode |
| `%` | Percentage of the property's reference (containing block, etc.) |
| `0` | A bare zero is a length |

Units not listed here, such as `dvh`, are rejected with `unsupported length unit`. SVG geometry and stroke
lengths also accept bare numbers in SVG user units. Relative lengths compute to pixels before inheritance;
percentages can still depend on the receiving property's reference.

### Math functions

`calc()`, `min()`, `max()` and `clamp()` work wherever a length or percentage is accepted, and nest. They take `+`,
`-`, `*`, `/`, parentheses and the length units above:

```css
.side { width: clamp(160px, 30%, 320px); }
.gap  { margin-top: calc(1em + 2px); }
```

Times and angles also take math (`calc(2 * 30ms)`, `calc(var(--n) * 6deg)`), folded at parse time. Other math
functions (`round()`, `abs()`, `sin()`, …) are rejected.

### Other units

| Type | Units |
| --- | --- |
| `<time>` | `s`, `ms` |
| `<angle>` | `deg`, `rad`, `grad`, `turn` (a bare `0` is allowed) |
| Grid track | `fr` |

### Colors

| Syntax | Notes |
| --- | --- |
| `#rgb` `#rgba` `#rrggbb` `#rrggbbaa` | Hex |
| Named colors (`red`, `rebeccapurple`, …) | All CSS named colors |
| `transparent`, `currentColor` | `currentColor` stays live and follows the element's `color` |
| `rgb()` / `rgba()` | Legacy comma syntax and modern space syntax with `/ alpha` |
| `hsl()` / `hsla()` | Hue as a number or `deg`; saturation and lightness as percentages. Comma or space syntax. |
| `oklab()`, `oklch()` | Modern syntax, `none` components allowed (`rgb()` and `hsl()` take no `none`) |
| Relative colors: `rgb(from <color> r g b / a)` | Also `hsl(from …)` (`h s l`), `oklab(from …)` (`l a b`), `oklch(from …)` (`l c h`), with `alpha` and math on channels. The origin cannot be `currentColor`. |
| `color-mix(in <space> [<hue-method> hue], <color> [<p>%], <color> [<p>%])` | Spaces: `srgb` `srgb-linear` `hsl` `hwb` `lab` `lch` `oklab` `oklch` `xyz` `xyz-d50` `xyz-d65`. Hue methods: `shorter` `longer` `increasing` `decreasing`. Percentages 0–100%, not both zero. Operands cannot be `currentColor`. |
| `light-dark(<light>, <dark>)` | Picks a branch per element, from its computed `color-scheme`: `dark` when it lists `dark` and not `light`, else light. Works in any value and inside custom properties. |

`hwb()`, `lab()`, `lch()` and `color()` are not color functions here (they only name `color-mix()` spaces); they are
rejected with `unsupported color function`. System colors (`Canvas`, `ButtonText`, …) are rejected.

### Custom properties and `var()`

`--name: <anything>` declares a custom property; it inherits. `var(--name)` and `var(--name, fallback)` work in any
value, nest inside fallbacks, and can reference other custom properties. A reference cycle, or a chain more than 32
levels deep, fails like a missing variable. A value with `var()` or `light-dark()` is checked per element after
substitution, so a shorthand containing `var()` expands only then. `@property` is not supported: custom properties are
untyped and do not animate.

### Positions

A `<position>` (`background-position`, `mask-position`, `object-position`, `transform-origin`, a radial or conic
gradient's `at`) takes one, two or four components: `center`, `left 20%`, `30% 8px`, `right 8px bottom 4px`.
Keywords are `left`, `right`,
`top`, `bottom` and `center`. Three-value positions (`left 10px top`) are rejected.

### Images

`background-image`, `mask-image` and `list-style-image` accept `none`, `url()`, `linear-gradient()`,
`repeating-linear-gradient()`, `radial-gradient()`, `repeating-radial-gradient()`, `conic-gradient()` and
`repeating-conic-gradient()`:

- Linear direction: `<angle>` or `to <side or corner>` (default: to bottom).
- Radial: `circle` / `ellipse`, `closest-side` / `closest-corner` / `farthest-side` / `farthest-corner` or explicit
  sizes, `at <position>` (default: ellipse, farthest-corner, at center).
- Conic: `from <angle>` where the sweep starts, clockwise from up, and `at <position>` (default: from
  `0deg`, at center). Its stop positions are angles or percentages of the turn (`90deg` is `25%`).
- Each gradient takes `in srgb` or `in srgb-linear` before or after its direction or geometry. CSS gradients
  default to `srgb` and interpolate with premultiplied alpha.
- Color stops take one or two positions; a gradient needs at least two stops. A stop color cannot be
  `currentColor`.
- The `repeating-` forms repeat their stop range: stripes along the gradient line, concentric rings outward
  from the center, wedges around it.
- Animating between two conic gradients turns `from`: `conic-gradient(from 0deg, …)` to
  `conic-gradient(from 360deg, …)` spins the colors once.
- `background-image` and `mask-image` can load a `data:` image, or in a plugin's global sheets a file of the
  plugin ([Chrome and Styling](/notes/tern/guides/chrome/#images-url)). `mask-image` can also reference a local SVG
  `<mask>` with `url(#id)`. Scoped sheets reject all `url()` values. The document decodes text-free `data:` SVG
  itself; other images (files, `data:` rasters, `data:` SVG with `<text>`) come from the URL loader the host installs
  (`Document::set_url_loader`; apps list `stencil_ui_loaders::Files`), which reads and decodes them off the UI
  thread: such an image paints once it has loaded. An SVG image's `<text>` draws with the document's fonts
  (the installed fonts and the faces the app registers); without a loader, `data:` SVG text is not drawn.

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
<figcaption>The five rules above, one tile each.</figcaption>
</figure>

`image-set()` and `cross-fade()` are rejected with `unsupported image function`. Stencil adds
five native image functions. Coordinates are relative to the box's top-left corner; percentages are of its width
or height, and radius percentages of its shorter side:

| Function | Paints |
| --- | --- |
| `color-field(anchor(<color>, <x> <y>, <radius> [, <ax> <ay>, <fx> <fy>, <px> <py>])#)` | Soft color blobs, each fading out at its radius. The optional triple makes an anchor drift: amplitude (lengths), frequency (radians per second) and phase per axis, sampled at `-stencil-time`. |
| `flux(<heat>, <color>, <color>)` | A gradient from the first color to the second with energy streaming through it toward the second, sampled at `-stencil-time`. `<heat>` (0–1) sets how much moves: still at 0, then drifting noise that brightens and speeds up, bright filaments from about 0.3, and flames with twinkling sparks near 1. Every motion repeats over 60 s, so `-stencil-time` looping linearly from `0s` to `60s` never jumps. |
| `mesh-gradient(vertices(vertex(<color>, <x> <y>)#), triangles(triangle(<i> <j> <k>)#))` | Triangles with colors interpolated between their vertices. Needs at least three vertices; indices are 0-based and distinct. |
| `omp-intro(glyphs \| braille burst \| band \| mark, <ink>, <color>#{4} [, <x> <y> <width>, <clear> <sky>])` | omp's welcome intro in ASCII glyphs or braille dots, one layer per box. `burst` covers the pane, the horizon at the box's middle: a wave crosses it with omp's mark large over the composer, then the mark shrinks onto the lockup (its middle `<x>` right and `<y>` up from the horizon, its logo image `<width>` wide) and the rest dissolves; `<clear>` and `<sky>` are the room from the horizon up to the composer's top and the pane's top. It runs on `-stencil-time` from `0s` to `1.75s`, then draws nothing. `band` is the sky left over the horizon (the box's bottom edge): drifting glyph clouds or braille hills. `mark` fills omp's mark, centered in the box as in its logo image, with the medium. `<ink>` colors the cells; the four colors (omp's pink, violet, cyan and blue) light the wave and fill the mark. Bands and marks move with `-stencil-time` too. |
| `perimeter-gradient(<radius>, <phase>, <color-stops>)` | Color stops laid clockwise around a rounded rectangle of corner radius `<radius>`; `<phase>` (turns) rotates the start. |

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
<figcaption>The native image functions, and <code>-stencil-shape</code> (see <a href="#stencil-extensions">Stencil extensions</a>).</figcaption>
</figure>

### Transforms

`transform` takes `translate()`, `translateX()`, `translateY()`, `translateZ()`, `translate3d()`, `scale()`,
`scaleX()`, `scaleY()`, `scaleZ()`, `scale3d()`, `rotate()`, `rotateX()`, `rotateY()`, `rotateZ()`, `rotate3d()`,
`skew()`, `skewX()`, `skewY()`, `matrix()`, `matrix3d()` and `perspective()` (a length or `none`). The individual
`translate`, `rotate` and `scale` properties work too. A 3D rotation shows depth when an ancestor sets
`perspective`:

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
<figcaption>Each box against its untransformed slot (dashed).</figcaption>
</figure>

### Filters

`filter` and `backdrop-filter` take `blur()`, `brightness()`, `contrast()`, `grayscale()`, `invert()`, `opacity()`,
`saturate()`, `sepia()`, `hue-rotate()`, `drop-shadow()` and `url()`. Amounts are numbers or percentages (no
negatives); an empty function takes its default (`1` for amounts, `0` for `blur()` and `hue-rotate()`).
`drop-shadow()` takes `x y [blur]` and a color, without `inset` or spread.

`glass([clear | regular | frosted | <number>] [<percentage>] [, <color>])` is liquid glass over the backdrop
(`backdrop-filter` only; as `filter` it does nothing): a blurred, tinted face, a lens along the edge 0.6 × the largest
corner radius wide (none on square glass), and light just inside the top and bottom edges, along the element's
`-stencil-shape` when set, else its rounded border box. The frost is `clear` (0), `regular` (½, default), `frosted` (1)
or a number 0–1, and doubles as the short side grows from 64 to 160px (past frosted, the face passes less of the
backdrop: an eighth of frosted's at twice frosted, so a large `frosted` sheet is nearly opaque); the percentage is how
far the glass has formed (default 100%), and `none` or a shorter list ramps it from 0%, so glass forms by transition
instead of fading; the color is a tint whose alpha sets how far the face blends toward it. Glass follows the element's
`color-scheme` and is frosted under Increase Contrast.

The filtered backdrop replaces what lies under the element's border box (rounded by its `border-radius`), and the
element's opacity and mask apply to it. Where the filtered backdrop is translucent, as over a see-through window, what
shows through is that transparency rather than the unfiltered content. The Filter Effects 2 draft composites the
filtered backdrop over the original instead (its §2.1 step 7), which lets crisp content show through a blurred
translucent backdrop.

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
<figcaption>Top: <code>box-shadow</code> and <code>drop-shadow()</code>. Bottom: the same gradient through four filters.</figcaption>
</figure>

Stencil adds native filter functions:

| Function | Effect |
| --- | --- |
| `ripple(<x> <y>, <amplitude>, <frequency>, <decay>, <speed>)` | A ripple from `<x> <y>`, driven by `-stencil-time` (none at 0): displacement length, angular frequency, exponential decay, wavefront speed in px/s. |
| `color-matrix(<20 numbers>)` | Four rows of five: an affine RGBA color matrix. |
| `variable-blur(<sigma>, <image>)` | Blur up to `<sigma>`, scaled by the alpha of a gradient (or `url()`) mask over the box. |
| `snapshot-warp(<progress>, <x> <y> <w> <h> [, <curvature>])` | Warps the element toward the target rectangle as `<progress>` goes 0→1 (curvature default 0.35). |
| `dissolve(<progress> [, <seed>])` | Seeded dissolve of the element's coverage as `<progress>` rises from 0 (intact). |

### Easing functions

`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, `step-start`, `step-end`, `cubic-bezier(x1, y1, x2, y2)` (x in
0–1), `steps(n [, jump-start | jump-end | jump-none | jump-both | start | end])` (n ≥ 1, ≥ 2 with `jump-none`) and
the Stencil extension `spring(<duration>, <bounce>)` (duration > 0, bounce in −1…1, exclusive). The `linear(…)`
function with stops is not supported.

## Properties

Vendor aliases map to the standard property: `-webkit-backdrop-filter`, `-webkit-mask` and every `-webkit-mask-*`
longhand (legacy `-webkit-mask-composite` operators `xor`, `source-over`, `source-in`, `source-out` translate),
`-webkit-background-clip`, `-webkit-user-select`, `-webkit-transform`, `-webkit-filter`, `-webkit-app-region`,
`-webkit-line-clamp`, `word-wrap` (→ `overflow-wrap`), `grid-gap`, `grid-row-gap`, `grid-column-gap`.

"Animates" means transitions and animations interpolate the property; the others switch discretely. `#` marks a
comma-separated list.

¹ Alignment keywords: `normal` `auto` `stretch` `center` `start` `end` `flex-start` `flex-end` `self-start`
`self-end` `baseline` `space-between` `space-around` `space-evenly` `left` `right` `legacy`.<br>
² Track list: `<length-percentage>`, `<n>fr`, `auto`, `min-content`, `max-content`, `minmax(a, b)` (`a` not
`fr`), `fit-content(<length-percentage>)` and `repeat(<integer>, tracks…)`; the template lists also take one
`repeat(auto-fill, tracks…)` or `repeat(auto-fit, tracks…)` when every track has a fixed length at one end (the auto
lists take no `repeat()`). No named lines, no `grid-template-areas`.<br>
³ See [Images](#images).<br>
⁴ See [Transforms](#transforms). ⁵ See [Filters](#filters). ⁶ See [Easing functions](#easing-functions).

### Box and position

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `display` | `none` `block` `inline` `inline-block` `flex` `inline-flex` `grid` `inline-grid` `contents` `list-item` `flow-root` `table` `table-row` `table-cell` `table-row-group` `table-header-group` `-webkit-box` `-webkit-inline-box` | `inline` | no | no |
| `position` | `static` `relative` `absolute` `fixed` `sticky` | `static` | no | no |
| `float` | `none` `left` `right` | `none` | no | no |
| `clear` | `none` `left` `right` `both` | `none` | no | no |
| `top` | `auto` \| `<length-percentage>` | `auto` | no | yes |
| `right` | same as `top` | `auto` | no | yes |
| `bottom` | same as `top` | `auto` | no | yes |
| `left` | same as `top` | `auto` | no | yes |
| `z-index` | `auto` \| `<integer>` | `auto` | no | yes |
| `box-sizing` | `content-box` `border-box` | `content-box` | no | no |
| `width` | `auto` `min-content` `max-content` `content` \| `<length-percentage>` | `auto` | no | yes |
| `height` | same as `width` | `auto` | no | yes |
| `min-width` | same as `width` | `auto` | no | yes |
| `min-height` | same as `width` | `auto` | no | yes |
| `max-width` | `none` `min-content` `max-content` \| `<length-percentage>` | `none` | no | yes |
| `max-height` | same as `max-width` | `none` | no | yes |
| `margin-top` | `auto` \| `<length-percentage>` (negative allowed) | `0` | no | yes |
| `margin-right` | same as `margin-top` | `0` | no | yes |
| `margin-bottom` | same as `margin-top` | `0` | no | yes |
| `margin-left` | same as `margin-top` | `0` | no | yes |
| `padding-top` | `<length-percentage>` | `0` | no | yes |
| `padding-right` | `<length-percentage>` | `0` | no | yes |
| `padding-bottom` | `<length-percentage>` | `0` | no | yes |
| `padding-left` | `<length-percentage>` | `0` | no | yes |
| `overflow-x` | `visible` `hidden` `clip` `scroll` `auto` | `visible` | no | no |
| `overflow-y` | same as `overflow-x` | `visible` | no | no |
| `visibility` | `visible` `hidden` `collapse` | `visible` | yes | no |
| `zoom` | `normal` \| `<number>` \| `<percentage>` (≥ 0; `0` = `normal`) | `1` | yes | no |
| `content-visibility` | `visible` `auto` `hidden` | `visible` | no | no |
| `contain` | `none` \| `strict` \| `content` \| any of `size`/`inline-size` (one), `layout`, `style`, `paint` | `none` | no | no |
| `contain-intrinsic-width` | `none` \| `<length>` \| `auto <length>` \| `auto none` | `none` | no | no |
| `contain-intrinsic-height` | same as `contain-intrinsic-width` | `none` | no | no |

Logical sizing uses `[min- / max-]inline-size` and `[min- / max-]block-size`. Logical sides are available for
`margin`, `padding`, `inset`, `border` and `scroll-padding` (`-inline-start`, `-inline-end`, `-block-start`,
`-block-end`), and corners for `border-radius` (`border-start-start-radius`, etc.). `overflow`,
`overscroll-behavior` and `contain-intrinsic-size` have inline/block forms too. Logical declarations map to the
physical axes or sides using `writing-mode` and `direction`; where they overlap with physical declarations, the
cascade decides which wins.

### Flex and grid

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `flex-direction` | `row` `row-reverse` `column` `column-reverse` | `row` | no | no |
| `flex-wrap` | `nowrap` `wrap` `wrap-reverse` | `nowrap` | no | no |
| `flex-grow` | `<number>` ≥ 0 | `0` | no | yes |
| `flex-shrink` | `<number>` ≥ 0 | `1` | no | yes |
| `flex-basis` | same as `width` | `auto` | no | yes |
| `order` | `<integer>` | `0` | no | yes |
| `align-items` | alignment keywords¹ | `normal` | no | no |
| `align-self` | alignment keywords¹ | `auto` | no | no |
| `align-content` | alignment keywords¹ | `normal` | no | no |
| `justify-content` | alignment keywords¹ | `normal` | no | no |
| `justify-items` | alignment keywords¹ | `legacy` | no | no |
| `justify-self` | alignment keywords¹ | `auto` | no | no |
| `row-gap` | `normal` \| `<length-percentage>` | `normal` | no | yes |
| `column-gap` | `normal` \| `<length-percentage>` | `normal` | no | yes |
| `grid-template-columns` | `none` \| track list² | `none` | no | yes |
| `grid-template-rows` | `none` \| track list² | `none` | no | yes |
| `grid-column` | `<line> [/ <line>]`, line = `auto` \| `span <integer>` \| `<integer>` | `auto` | no | no |
| `grid-row` | same as `grid-column` | `auto` | no | no |
| `grid-auto-columns` | track list² of one or more sizes: implicit columns repeat it after the explicit grid, and backwards from its last size before it | `auto` | no | no |
| `grid-auto-rows` | same as `grid-auto-columns`, for implicit rows | `auto` | no | no |
| `grid-auto-flow` | `[row \| column] ‖ dense` | `row` | no | no |

### Color and background

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `color` | `<color>` | `black` | yes | yes |
| `color-scheme` | `normal` \| `light` and/or `dark` | `normal` | yes | no |
| `opacity` | `<number>` or `<percentage>`, clamped to 0–1 | `1` | no | yes |
| `background-color` | `<color>` | `transparent` | no | yes |
| `background-image` | `<image>#`³ | `none` | no | yes |
| `background-position` | `<position>#` | `0% 0%` | no | yes |
| `background-size` | (`cover` \| `contain` \| `auto`/`<length-percentage>` {1,2})# | `auto` | no | yes |
| `background-repeat` | (`repeat-x` \| `repeat-y` \| [`repeat` `no-repeat` `space` `round`]{1,2})# | `repeat` | no | no |
| `background-origin` | (`border-box` `padding-box` `content-box`)# | `padding-box` | no | no |
| `background-clip` | (`border-box` `padding-box` `content-box` `text`)# | `border-box` | no | no |
| `object-fit` | `fill` `contain` `cover` `none` `scale-down` | `fill` | no | no |
| `object-position` | `<position>` | `50% 50%` | no | yes |
| `image-rendering` | `auto` `smooth` `high-quality` `pixelated` `crisp-edges` | `auto` | yes | no |

`object-fit` sizes the pixels of an [`image` node](/notes/tern/elements/data/#image) in its box; `object-position` aligns
the fitted image within that box. Tern's sheet makes `contain` the image default.
`image-rendering: pixelated` and `crisp-edges` scale images, `url()` backgrounds included, with the nearest
pixel (hard pixel-art edges); the other values scale smoothly.

### Borders and outline

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `border-top-width` | `thin` (1px) `medium` (3px) `thick` (5px) \| `<length>` (no %) | `medium` | no | yes |
| `border-right-width` | same as `border-top-width` | `medium` | no | yes |
| `border-bottom-width` | same as `border-top-width` | `medium` | no | yes |
| `border-left-width` | same as `border-top-width` | `medium` | no | yes |
| `border-top-style` | `none` `hidden` `solid` `dashed` `dotted` `double` `groove` `ridge` `inset` `outset` `auto` | `none` | no | no |
| `border-right-style` | same as `border-top-style` | `none` | no | no |
| `border-bottom-style` | same as `border-top-style` | `none` | no | no |
| `border-left-style` | same as `border-top-style` | `none` | no | no |
| `border-top-color` | `<color>` | `currentcolor` | no | yes |
| `border-right-color` | `<color>` | `currentcolor` | no | yes |
| `border-bottom-color` | `<color>` | `currentcolor` | no | yes |
| `border-left-color` | `<color>` | `currentcolor` | no | yes |
| `border-top-left-radius` | `<length-percentage>` [`<length-percentage>`] (horizontal, vertical) | `0` | no | yes |
| `border-top-right-radius` | same | `0` | no | yes |
| `border-bottom-right-radius` | same | `0` | no | yes |
| `border-bottom-left-radius` | same | `0` | no | yes |
| `border-collapse` | `collapse` `separate` | `separate` | yes | no |
| `-stencil-table-shrink` | `auto` `widest` (on a table narrower than its columns' max-content widths: `auto` takes width from every column in proportion, as Chrome does; `widest` from the widest columns first: columns narrower than the wide ones' common cap, such as dates, keep one line, and the wide ones share the rest by the width they want, each keeping three quarters of that cap) | `auto` | no | no |
| `-stencil-table-break` | `none` `<length>` (a column whose cells break inside words (`overflow-wrap: break-word`) keeps a word longer than this whole only while the table has room: short of it the word breaks, down to this width, instead of squeezing the other columns to their longest words or overflowing the table) | `none` | no | no |
| `-stencil-table-floor` | `none` `<length-percentage>` (no column wanting more than this gets less: short of room the table overflows its container, which scrolls it, instead of squeezing prose columns to a few words a line; a column wanting less keeps its own width; percentages of the table's container) | `none` | no | no |
| `outline-width` | same as `border-top-width` | `medium` | no | yes |
| `outline-style` | same as `border-top-style` | `none` | no | no |
| `outline-color` | `<color>` | `currentcolor` | no | yes |
| `outline-offset` | `<length-percentage>` | `0` | no | yes |

### Effects, transforms and masks

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `box-shadow` | `none` \| (`inset`? x y [blur [spread]] `<color>`?)# | `none` | no | yes |
| `transform` | `none` \| transform functions⁴ | `none` | no | yes |
| `transform-origin` | `<position>` [z length, ignored] | `50% 50%` | no | yes |
| `transform-box` | `content-box` `border-box` `fill-box` `stroke-box` `view-box` | `view-box` | no | no |
| `translate` | `none` \| `<length-percentage>` [`<length-percentage>` [`<length>`]] | `none` | no | yes |
| `rotate` | `none` \| `<angle>` \| `x`/`y`/`z`/`<number>{3}` `<angle>` | `none` | no | yes |
| `scale` | `none` \| `<number>`/`<percentage>` {1,3} | `none` | no | yes |
| `perspective` | `none` \| `<length>` | `none` | no | yes |
| `perspective-origin` | `<position>` | `50% 50%` | no | yes |
| `filter` | `none` \| filter functions⁵ | `none` | no | yes |
| `backdrop-filter` | same as `filter` | `none` | no | yes |
| `mix-blend-mode` | `normal` `multiply` `screen` `overlay` `darken` `lighten` `color-dodge` `color-burn` `hard-light` `soft-light` `difference` `exclusion` `hue` `saturation` `color` `luminosity` `plus-lighter` | `normal` | no | no |
| `isolation` | `auto` `isolate` | `auto` | no | no |
| `clip-path` | `none` \| `url(#id)` \| a basic shape and/or a reference box (see below) | `none` | no | yes |
| `mask-image` | `<image>#`³ | `none` | no | no |
| `mask-position` | `<position>#` | `0% 0%` | no | yes |
| `mask-size` | same as `background-size` | `auto` | no | yes |
| `mask-repeat` | same as `background-repeat` | `repeat` | no | no |
| `mask-origin` | (`border-box` `padding-box` `content-box`)# | `border-box` | no | no |
| `mask-clip` | (`border-box` `padding-box` `content-box` `no-clip`)# | `border-box` | no | no |
| `mask-composite` | (`add` `subtract` `intersect` `exclude`)# | `add` | no | no |
| `mask-mode` | (`alpha` `luminance` `match-source`)# | `match-source` | no | no |
| `will-change` | `auto` \| idents# | `auto` | no | no |

`transform-box` selects the reference for `transform-origin` and percentage translations. On native boxes,
`fill-box` maps to the content box, and `stroke-box` and `view-box` to the border box. On SVG elements without a
layout box, `content-box` maps to the fill bounds, `border-box` to the stroke bounds, and `view-box` to the SVG
viewport or its view box.

On CSS layout boxes, `clip-path` takes `inset()` (with optional `round` radii), `circle()`, `ellipse()`,
`polygon()` or `path()`.
`polygon()` and `path()` take an optional `nonzero` or `evenodd` fill rule before the points or path string.
The reference box can appear before or after a shape, or by itself: `margin-box`, `border-box`, `padding-box`,
`content-box`, `fill-box`, `stroke-box` or `view-box`. With no box, native shapes use the border box.
Basic shapes limit hit testing as well as paint. Embedded OS child surfaces support only rectangular clips and
are hidden under nonrectangular clips. `url(#id)` refers to a local SVG `<clipPath>`.

Masks affect paint, not hit testing. Image masks use alpha by default, and SVG masks use their `mask-type` unless
`mask-mode` overrides it. Multiple mask layers combine using `mask-composite`. `mix-blend-mode` blends with the
backdrop; `isolation: isolate` keeps descendant blends within the group.

### Text and fonts

Nonzero `letter-spacing` suppresses optional ligatures unless their group is explicitly enabled, for example with `font-variant-ligatures: common-ligatures contextual`. `none` leaves script-required ligatures intact.

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `font-family` | family names (quoted or bare) and generics: `serif` `sans-serif` `monospace` `cursive` `fantasy` `system-ui` (`-apple-system`, `BlinkMacSystemFont`) `ui-monospace` `ui-sans-serif` `ui-serif` `ui-rounded` | `sans-serif` | yes | no |
| `font-size` | `<length-percentage>` | `16px` | yes | yes |
| `font-weight` | `normal` `bold` `bolder` `lighter` \| `<number>` 1–1000 | `normal` | yes | yes |
| `font-style` | `normal` `italic` `oblique` [`<angle>`] | `normal` | yes | no |
| `font-stretch` | `ultra-condensed` through `ultra-expanded` \| nonnegative `<percentage>` | `normal` | yes | no |
| `font-variation-settings` | `normal` \| (`"<axis>" <number>`)#; each axis tag is four printable ASCII characters | `normal` | yes | no |
| `font-optical-sizing` | `auto` `none` | `auto` | yes | no |
| `font-variant-caps` | `normal` `small-caps` | `normal` | yes | no |
| `font-variant-ligatures` | `normal` \| `none` \| at most one from each pair: `common-ligatures` / `no-common-ligatures`, `discretionary-ligatures` / `no-discretionary-ligatures`, `historical-ligatures` / `no-historical-ligatures`, `contextual` / `no-contextual` | `normal` | yes | no |
| `line-height` | `normal` \| `<number>` \| `<length-percentage>` | `normal` | yes | yes |
| `letter-spacing` | `normal` \| `<length-percentage>` | `normal` | yes | yes |
| `word-spacing` | `normal` \| `<length-percentage>` | `normal` | yes | yes |
| `writing-mode` | `horizontal-tb` `vertical-rl` `vertical-lr`; also SVG's legacy `lr`, `lr-tb`, `rl`, `rl-tb`, `tb`, `tb-rl` | `horizontal-tb` | yes | no |
| `direction` | `ltr` `rtl` | `ltr` | yes | no |
| `text-align` | `left` `right` `center` `justify` `start` `end` `match-parent` | `start` | yes | no |
| `text-decoration-line` | `none` \| any of `underline` `overline` `line-through` | `none` | no | no |
| `text-decoration-style` | `solid` `double` `dotted` `dashed` `wavy` | `solid` | no | no |
| `text-decoration-color` | `<color>` | `currentcolor` | no | yes |
| `text-decoration-skip-ink` | `auto` `none` (`auto`: underlines break where glyph ink crosses them, descenders kept clear) | `auto` | yes | no |
| `text-shadow` | `none` \| (x y [blur] `<color>`?)# (no spread or `inset`) | `none` | yes | yes |
| `-webkit-text-stroke-width` | nonnegative `<length>` | `0` | yes | yes |
| `-webkit-text-stroke-color` | `<color>` | `currentcolor` | yes | yes |
| `text-overflow` | `clip` `ellipsis` | `clip` | no | no |
| `-stencil-ellipsis-at` | `end` `middle` `path` (where `text-overflow: ellipsis` cuts a line: after its start, between both ends, or between `/` and `\` path segments keeping the last one whole when it fits; `line-clamp` always cuts at the end) | `end` | no | no |
| `line-clamp` | `none` \| `<integer>` ≥ 1 | `none` | no | no |
| `white-space` | `normal` `nowrap` `pre` `pre-wrap` `pre-line` `break-spaces` | `normal` | yes | no |
| `word-break` | `normal` `break-all` `keep-all` `break-word` | `normal` | yes | no |
| `overflow-wrap` | `normal` `break-word` `anywhere` (both break a word too long for its line; only `anywhere` shrinks min-content below the longest word) | `normal` | yes | no |
| `text-wrap` | `wrap` `nowrap` `balance` `pretty` `stable` (`balance` evens out up to six lines; under `overflow-wrap: anywhere` it also splits one long token evenly) | `wrap` | yes | no |
| `text-fit` | (`none` `grow` `shrink`) [`consistent` \| `per-line` \| `per-line-all`]? `<percentage>`? (CSS Text 5: after wrapping, each line's text scales to fill the line box; the percentage caps growth or floors shrinking) | `none` | yes | no |
| `text-transform` | `none` `uppercase` `lowercase` `capitalize` | `none` | yes | no |
| `font-variant-numeric` | `normal` \| any of `tabular-nums` `proportional-nums` `lining-nums` `oldstyle-nums` `diagonal-fractions` `stacked-fractions` `ordinal` `slashed-zero` | `normal` | yes | no |
| `font-variant-emoji` | `normal` `text` `emoji` `unicode` (the presentation of emoji characters without a variation selector: `text` draws them as monochrome glyphs in `color`, preferring a face without color glyphs, as if VS15 followed; `emoji` draws them in color, as if VS16 followed, except ASCII digits, `#` and `*`; `normal` and `unicode` follow each character's Unicode default; VS15/VS16 in the text always win) | `normal` | yes | no |
| `-webkit-font-smoothing` | `auto` `none` `antialiased` `subpixel-antialiased` | `auto` | yes | no |
| `-stencil-text-snap` | `none` `pixel` | `none` | yes | no |
| `-stencil-font-thicken` | `none` \| `<integer>` 0–255 (macOS: CoreGraphics font smoothing thickens strokes by that strength, 0 the lightest; over `-webkit-font-smoothing`) | `none` | yes | no |
| `tab-size` | `<number>` \| `<length>` | `8` | yes | yes |
| `vertical-align` | `baseline` `sub` `super` `text-top` `text-bottom` `middle` `top` `bottom` \| `<length-percentage>` | `baseline` | no | yes |
| `list-style-type` | `none` `disc` `circle` `square` `decimal` \| `<string>` | `disc` | yes | no |
| `list-style-position` | `inside` `outside` | `outside` | yes | no |
| `list-style-image` | `<image>` | `none` | yes | no |
| `content` | `normal` `none` \| sequence of `<string>` and `attr(<name>)` | `normal` | no | no |
| `caret-color` | `auto` \| `<color>` | `auto` | yes | yes |
| `field-sizing` | `fixed` `content` (`content`: a text input is as wide as its text, a textarea as tall as its wrapped lines, between `min-*` and `max-*` sizes; the placeholder sizes an empty field) | `fixed` | no | no |
| `accent-color` | `auto` \| `<color>` | `auto` | yes | yes |

In vertical writing, the inline axis runs vertically and the block axis progresses from right to left (`vertical-rl`)
or left to right (`vertical-lr`). `direction` controls inline start and end and sets the base text direction.

Explicit variation settings override the corresponding automatic font axes (for example, `"wght"` overrides the
axis value from `font-weight`); `font-optical-sizing: none` disables automatic `opsz`. These settings depend on
what the selected face offers. `small-caps` uses the font's small-cap glyphs when available. `font-feature-settings`
is accepted as an `@font-face` descriptor, not as a style property.

Native and SVG text draw underlines, overlines and strike-throughs in the requested style and color. The
`text-decoration` shorthand takes no thickness or offset. SVG text uses `fill` and `stroke` for its glyph paint;
the native glyph outline property is `-webkit-text-stroke`.

### Interaction and scrolling

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `cursor` | CSS UI keywords: `auto` `default` `none` `pointer` `text` `grab` `grabbing` `zoom-in` `zoom-out` `crosshair` `move` `not-allowed` `wait` `progress` `help` `context-menu` `cell` `vertical-text` `alias` `copy` `no-drop` `all-scroll` `col-resize` `row-resize` `n-resize` `e-resize` `s-resize` `w-resize` `ne-resize` `nw-resize` `se-resize` `sw-resize` `ew-resize` `ns-resize` `nesw-resize` `nwse-resize` (no `url()`) | `auto` | yes | no |
| `pointer-events` | `auto` `none` `all` `visible` `-stencil-wheel`; SVG also distinguishes `visiblePainted` `visibleFill` `visibleStroke` `painted` `fill` `stroke` `bounding-box` | `auto` | yes | no |
| `user-select` | `auto` `none` `text` `all` `contain` | `auto` | no | no |
| `resize` | `none` `both` `horizontal` `vertical` `block` `inline`: a scroll container (`overflow` `hidden`, `auto` or `scroll`) shows a grip in its bottom-right corner; dragging it sets the element's inline `width` and `height` along those axes. Text areas don't resize unless a sheet sets it | `none` | no | no |
| `touch-action` | `auto` `none` `manipulation` \| any of `pan-x` `pan-y` `pinch-zoom` | `auto` | no | no |
| `-stencil-aim` | `none` `auto`: somewhere the pointer goes once hover reveals it (a × beside a pill, a submenu, a tray). While the pointer heads for it from what its parent's hover covers (inside the triangle from where it left to the element's far corners, still closing in), hover stays on what it left, so a gap or other elements on the way neither hide it nor take hover; it lets go on arrival, a turn away or a 300 ms pause. Counts while it takes the pointer. A view links an overlay drawn elsewhere (a hover card) with `Document::set_aim_host` instead | `none` | no | no |
| `scrollbar-width` | `auto` `thin` `none` | `auto` | no | no |
| `scrollbar-color` | `auto` \| `<color> <color>` (thumb, track) | `auto` | yes | no |
| `overscroll-behavior-x`, `-y` | `auto` `contain` `none`: at a scroll container (`overflow` `hidden`, `auto` or `scroll`, with or without anything to scroll) anything but `auto` stops scroll chaining on that axis (travel along both axes stops whole), and on x keeps a sideways scroll from becoming a navigation swipe (on the root element too); `none` also turns the touch rubber band off on that axis | `auto` | no | no |
| `scroll-behavior` | `auto` `smooth` | `auto` | no | no |
| `overflow-anchor` | `auto` `none` | `auto` | no | no |
| `scroll-padding-top` | `auto` \| `<length-percentage>` | `auto` | no | no |
| `scroll-padding-right` | same | `auto` | no | no |
| `scroll-padding-bottom` | same | `auto` | no | no |
| `scroll-padding-left` | same | `auto` | no | no |
| `scroll-snap-type` | `none` \| (`x` `y` `block` `inline` `both`) [`mandatory` \| `proximity`] | `none` | no | no |
| `scroll-snap-align` | (`none` `start` `end` `center`){1,2} | `none` | no | no |
| `scroll-snap-stop` | `normal` `always` | `normal` | no | no |
| `app-region` | `none` `drag` `no-drag` | `none` | no | no |

On native boxes, `none` lets events through, and `-stencil-wheel` keeps scrolling while letting other pointer
events through. A descendant can use `none` to let the wheel through too. SVG `auto` acts like `visiblePainted`.
`visible*` modes require visibility; `painted` tests painted fill or stroke, while the `fill` and `stroke` modes
test that geometry even without paint.

### Transitions and animations

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `transition-property` | `all` \| `none` \| property names# (unknown names are accepted and ignored) | `all` | no | no |
| `transition-duration` | `<time>#` | `0s` | no | no |
| `transition-timing-function` | `<easing>#`⁶ | `ease` | no | no |
| `transition-delay` | `<time>#` | `0s` | no | no |
| `animation-name` | `none` \| name (ident or string)# | `none` | no | no |
| `animation-duration` | `<time>#` | `0s` | no | no |
| `animation-timing-function` | `<easing>#`⁶ | `ease` | no | no |
| `animation-delay` | `<time>#` | `0s` | no | no |
| `animation-iteration-count` | `infinite` \| `<number>` ≥ 0, # | `1` | no | no |
| `animation-direction` | (`normal` `reverse` `alternate` `alternate-reverse`)# | `normal` | no | no |
| `animation-fill-mode` | (`none` `forwards` `backwards` `both`)# | `none` | no | no |
| `animation-play-state` | (`running` `paused`)# | `running` | no | no |
| `animation-timeline` | (`auto` \| `none` \| `<dashed-ident>` \| `scroll(` [`nearest` \| `root` \| `self`] [`block` \| `inline` \| `x` \| `y`] `)`)# | `auto` | no | no |
| `animation-range` | (`normal` \| `<length-percentage>` [`normal` \| `<length-percentage>`])#: scroll offsets of progress 0 and 1 | `normal` | no | no |
| `scroll-timeline-name` | `none` \| `<dashed-ident>#` | `none` | no | no |
| `scroll-timeline-axis` | (`block` `inline` `x` `y`)# | `block` | no | no |
| `timeline-scope` | `none` \| `all` \| `<dashed-ident>#` | `none` | no | no |

Scroll-driven animations: an animation whose `animation-timeline` isn't `auto` follows a scroll position instead of time.
`scroll-timeline-name: --x` on a scroll container names a timeline for it and its descendants; `timeline-scope: --x`
on an ancestor shares the one a rendered descendant names with that ancestor's whole subtree (two such descendants:
inactive). `scroll()` follows the nearest ancestor scroll container, the root's (`<html>`, else `<body>`) or the
element's own. `animation-range` maps scroll offsets onto progress 0 and 1 (`normal`: the scroll range's ends;
percentages of the scroll range); progress covers the whole active interval, delay included, and `0s` durations run
over it all. Outside the range `animation-fill-mode` decides what shows, so give these animations `both`. A timeline
whose source has nothing to scroll on its axis, or isn't a rendered scroll container, is inactive: the animation
applies nothing. Time never moves them, so they cost no frames while nothing scrolls, fire no `animationend`, and
`animation-play-state: paused` holds them where the scroll had them. The `animation` shorthand neither sets nor resets
`animation-timeline` and `animation-range`. No view timelines (`view()`, named ranges). A view that scrolls by
itself rather than through an element's scroll offset (a terminal grid's scrollback) reports its position with
`Document::set_timeline_scroll`; that element then counts as a scroll container (Tern's grids report on `.tv`).

```css
.bar::after {
	animation: edge linear both;
	animation-timeline: --pane;
	animation-range: 0 24px;
}
.pane { overflow-y: auto; scroll-timeline-name: --pane; }
.shell { timeline-scope: --pane; }
```

### SVG painting and geometry

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `fill` | same as `stroke` | `black` | yes | yes |
| `fill-opacity` | alpha 0–1 | `1` | yes | yes |
| `stroke` | `none` `context-fill` `context-stroke` \| `<color>` \| `url(#id)` with optional color or `none` fallback | `none` | yes | yes |
| `stroke-width` | `<length-percentage>` or bare number | `1` | yes | yes |
| `stroke-linecap` | `butt` `round` `square` | `butt` | yes | no |
| `stroke-linejoin` | `miter` `round` `bevel` | `miter` | yes | no |
| `stroke-miterlimit` | `<number>` ≥ 0 | `4` | yes | yes |
| `stroke-dasharray` | `none` \| lengths/numbers (space or comma separated) | `none` | yes | yes |
| `stroke-dashoffset` | `<length-percentage>` or bare number | `0` | yes | yes |
| `stroke-opacity` | alpha 0–1 | `1` | yes | yes |
| `stop-color` | `<color>` | `black` | no | yes |
| `stop-opacity` | alpha 0–1 | `1` | no | yes |
| `color-interpolation` | `auto` `sRGB` `linearRGB` (SVG gradients) | `sRGB` | yes | no |
| `color-interpolation-filters` | `auto` `sRGB` `linearRGB` (SVG filter primitives) | `linearRGB` | yes | no |
| `x`, `cx` | `<length-percentage>` (viewport width) | `0` | no | yes |
| `y`, `cy` | `<length-percentage>` (viewport height) | `0` | no | yes |
| `r` | nonnegative `<length-percentage>` (normalized viewport diagonal) | `0` | no | yes |
| `rx`, `ry` | `auto` \| nonnegative `<length-percentage>` (viewport width and height, respectively) | `auto` | no | yes |
| `d` | `none` \| `path("<SVG path data>")` | `none` | no | yes |

An SVG gradient takes `color-interpolation` from the gradient element (including inheritance), not from the
element it paints. SVG gradients interpolate with straight alpha; `auto` uses `sRGB` for gradients and
`linearRGB` for filter primitives.

SVG geometry declarations can override presentation attributes. `cx`/`cy` locate circles and ellipses, `r` sizes
circles, and `rx`/`ry` size ellipses or round rectangle corners. One `auto` radius copies the other, and rectangle
radii clamp to half the rectangle's size. `d` interpolates when the path commands match; otherwise it switches
discretely.

### Reset

| Property | Values | Initial | Inherited | Animates |
| --- | --- | --- | --- | --- |
| `all` | CSS-wide keywords only | `unset` | no | no |

### Shorthands

A shorthand expands to its longhands when the sheet is parsed (or, with `var()`/`light-dark()` inside, per element).
Longhands you leave out reset to their initial value.

| Shorthand | Sets | Syntax |
| --- | --- | --- |
| `margin`, `padding`, `inset`, `scroll-padding` | the four sides | 1–4 values (top right bottom left) |
| `border-width`, `border-style`, `border-color` | the four sides | 1–4 values |
| `border-top`, `-right`, `-bottom`, `-left` | width, style, color of one side | `width ‖ style ‖ color` |
| `border` | all twelve side longhands | `width ‖ style ‖ color` |
| `border-radius` | the four corners | `h{1,4} [/ v{1,4}]` |
| `outline` | `outline-width`, `-style`, `-color` | `width ‖ style ‖ color` |
| `background` | color, image, position, size, repeat, origin, clip | layers#, `position [/ size]`; only the last layer may hold a color; `background-attachment` keywords are accepted and dropped |
| `mask` | image, position, size, repeat, origin, clip, composite, mode | layers# |
| `font` | style, caps, weight, stretch, size, line-height, family; resets ligature, numeric and emoji variants, variation settings and optical sizing | `[style ‖ small-caps ‖ weight ‖ stretch-keyword] size[/line-height] family` (no system font keywords) |
| `font-variant` | ligature, caps, numeric and emoji variants | `normal` \| `none` \| an unordered combination of supported variant keywords |
| `flex` | grow, shrink, basis | `none` (0 0 auto), `auto` (1 1 auto), `<grow> [<shrink>] ‖ <basis>` (omitted grow/shrink 1, basis 0%) |
| `flex-flow` | direction, wrap | `direction ‖ wrap` |
| `gap` | `row-gap`, `column-gap` | `row [column]` |
| `place-items` | `align-items`, `justify-items` | `align [justify]` |
| `place-content` | `align-content`, `justify-content` | `align [justify]` |
| `overflow` | `overflow-x`, `overflow-y` | `x [y]` |
| `overscroll-behavior` | `overscroll-behavior-x`, `-y` | `x [y]` |
| `contain-intrinsic-size` | `contain-intrinsic-width`, `-height` | `both` \| `width height` |
| `margin-inline`, `padding-inline`, `inset-inline`, `scroll-padding-inline` (also `-block` forms) | logical start and end sides | `start [end]` |
| `border-inline`, `border-block` (also `-start` and `-end` forms) | width, style and color on both logical sides or the named side | `width ‖ style ‖ color` |
| `border-inline-width`, `-style`, `-color` (also `border-block-*`) | the named longhand on the logical start and end sides | `start [end]` |
| `grid-template` | rows, columns | `none` \| `rows / columns` |
| `grid` | rows, columns, `grid-auto-flow`, `grid-auto-rows`, `grid-auto-columns` (not the gaps) | `grid-template` form \| `rows / auto-flow ‖ dense [auto-columns]` \| `auto-flow ‖ dense [auto-rows] / columns` |
| `text-decoration` | line, style, color | `line ‖ style ‖ color` |
| `-webkit-text-stroke` | width, color | `width ‖ color` |
| `list-style` | type, position, image | `type ‖ position ‖ image` (a lone `none` sets type and image) |
| `transition` | property, duration, timing function, delay | items#: `property ‖ duration ‖ easing ‖ delay` (first time is the duration) |
| `animation` | name, duration, timing function, delay, iteration count, direction, fill mode, play state | items# |

### Stencil extensions

Properties prefixed `-stencil-` drive native effects that CSS has no word for. They are Tern's engine features, not
web standards; Tern's own sheets use only `-stencil-time` and `-stencil-particles` today. All but
`-stencil-caret-animation` and `-stencil-vibrancy` come from the `stencil-effects` crate: an app lists its plugin first in
`#[app(plugins = [stencil_effects::Effects, ..])]`, which registers it before the first stylesheet parses, and
without it sheets drop them as unknown properties.

| Property | Values | Initial | Inherited | Animates | Effect |
| --- | --- | --- | --- | --- | --- |
| `-stencil-caret-animation` | `auto` `blink` `breathe` `steady` \| `caret(<on>, <off>, <fade>)` (times) | `auto` | yes | yes | Text caret blink in editable fields. |
| `-stencil-vibrancy` | `none` `primary` `secondary` `tertiary` | `none` | yes | no | Text and inline SVG icons on glass take their color from it: the glass's processed backdrop under each pixel plus a bias, clamped (light −1, −0.55, −0.3; dark +0.95, +0.55, +0.3, by level), with only the ink's alpha kept. Glass is the element itself or an ancestor with a `backdrop-filter`; dark when its used `color-scheme` is dark or it matches `:-stencil-backdrop-dark`. The element holding the inline content decides for all of it. With no glass or under Increase Contrast, the ink keeps its own `color`. |
| `-stencil-shape` | `none` \| `shape-union(<smoothness>, round-rect(<x> <y> <w> <h> / <radius> [/ <exponent 2–8>])#)` | `none` | no | yes | Paints the background as a smooth union of rounded rectangles. |
| `-stencil-progress` | `<number>` | `1` | no | yes | Drives `reveal` (0 hidden, 1 shown). Animate it with `@keyframes`. |
| `-stencil-time` | `<time>` | `0s` | no | yes | A clock for particles and other native effects; animate it with `@keyframes`. |
| `-stencil-text-effect` | `none` `reveal` `morph` `numeric` | `none` | no | no | Per-glyph text motion. `reveal` animates glyphs in as `-stencil-progress` goes 0→1; `morph` animates any text replacement; `numeric` animates changed digits. |
| `-stencil-text-stagger` | `<number>` ≥ 0 | `0` | no | yes | How much later each glyph starts than the one before it (0: all at once). |
| `-stencil-text-offset` | `<length> <length>` | `0 0` | no | yes | Where glyphs start from (x y), relative to their place. |
| `-stencil-text-scale` | `<number> <number>` | `1 1` | no | yes | Glyph start scale (x y). |
| `-stencil-text-blur` | `<length>` ≥ 0 | `0` | no | yes | Glyph start blur radius. |
| `-stencil-text-duration` | `<time>` ≥ 0 | `300ms` | no | yes | Duration of `morph` and `numeric` replacements. |
| `-stencil-snapshot-transition` | `none` `fade` `blur` `wipe-left` `wipe-right` `wipe-up` `wipe-down` `genie` `poof` | `none` | no | no | Exit effect played when the host captures a removed element. Tern triggers it; a plugin has no way to. |
| `-stencil-snapshot-duration` | `<time>` ≥ 0 | `300ms` | no | yes | Duration of that exit. |
| `-stencil-snapshot-target` | `<length>{4}` (x y w h) | `0 0 0 0` | no | yes | Where `genie` collapses to. |
| `-stencil-background-extension` | `none` `mirror` | `none` | no | no | Extends the background by mirroring. |
| `-stencil-particles` | `none` \| `particles(poof\|sparks\|confetti, <seed>, <count> [, <lifetime>] [, <gravity>])` | `none` | no | yes | Seeded particle burst painted in the element, sampled at `-stencil-time`. Defaults: lifetime 1s, gravity 120. |
| `-stencil-follow` | `none` \| `follow(<frequency> <damping> <response>)` | `none` | no | yes | Spring-follows `-stencil-follow-target` instead of jumping to it. |
| `-stencil-follow-target` | `<length> <length>` | `0 0` | no | yes | Translation the follower moves toward (x y). |
| `-stencil-squash` | `<number>` 0–0.15 | `0` | no | yes | Squash and stretch from the follower's acceleration. |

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

### Registered properties

A Rust app, effect crate or plugin adds typed longhands of its own with `stencil_css::register_property`, at any time
before parsing the sheets that use them (a sheet parsed earlier keeps the name unknown; a taken name panics). Styles
computed before the registration read the initial value. Each gets a name, a syntax (`<number>`, `<length>`,
`<length-percentage>`, `<time>`, `<angle>`, `<color>`, one identifier of a list, a pair of numbers or lengths, a
comma-separated list of times or identifiers, or a native grammar), an initial value, and whether it inherits and
animates. Sheets then use it like a built-in: the cascade, CSS-wide keywords, `var()`, transitions, `@keyframes` and
computed values all work.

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

### Registered functions

An app adds CSS functions the same way, at any time before parsing the sheets that use them (a taken or built-in name
panics): a filter function with `stencil_ui::register_filter_fn(FilterFnDesc { name, parse, identity, to_gfx, active,
spatial, reach, escapes })`, an image function with `stencil_ui::register_image_fn(name, parse, to_gfx)` and a paint source with
`stencil_ui::register_paint_source(name, paint)`. `parse` reads the function's arguments into values (they print back
space-separated, `name(a b c)`; a `css::Native` value prints as its own type does). A filter's `to_gfx` pushes the
`gfx::Filter`s an element's layer applies, given a `FilterCx` (the element, its size, layer bounds and scale, its layer
shape, and textures kept for it across paints); `active` says whether it changes anything (an inactive one takes no
layer), `spatial` whether it works in border-box space, `reach` how far its output grows the element's ink and `escapes`
whether it can land anywhere. An image function's `to_gfx` gives the `gfx::Paint` each background tile fills with.
`stencil_ui::register_layer_shape` adds an analytic shape an element's content and backdrop clip to (`-stencil-shape` in
`stencil-effects`); several may register, and a style takes the first whose `has` accepts it. A paint source draws
`background-image: paint(name[, <arg>]*)` itself, its arguments numbers, lengths, colors, strings or URLs: it runs only
for boxes that use it, given the image's tile in `PaintCx::content`, clipped to the layer's painting area. A registered
function interpolates argument by argument when both ends are the same function with as many arguments, else discretely;
its `identity` (given the other end's arguments, the arguments at which it changes nothing) lets a filter list without it
ramp to it.

An element extension (`stencil_ui::register_extension`, at any time; documents created afterwards instantiate it, up to
64 per process) is a native feature module that owns registered longhands: the document calls it when an element's style
declares one of them (or while it tracks the element), every frame and flush, on `seek_animations`, and when a tracked
element is removed; it paints content for elements whose style it claims (`ExtensionDesc::paints`) and may add a
transform before the authored one (`ExtensionDesc::transforms`). Elements that declare none of its longhands cost a
pointer compare per restyle. `stencil-effects` builds glyph motion, particles and follow this way.

Tern registers `monochrome([<color>] [<knockout>] [<stroke>])`: the content in one ink (default `currentColor`), its
light parts losing `<knockout>` (0–1, default 1) of it, a band `<stroke>` wide (default 0) inside its silhouette's
edge kept in full ink, so a color emoji reads like line art.

Tern also registers `retro([<length>] [<integer>] [<number>])`: the content as an 8-bit screen draws it. A grid of
square pixels `<length>` wide (default `2px`; `0` keeps the device pixels) each takes the color at its center, every
channel quantized to `<integer>` levels (2–256, default 4) through a 4×4 ordered dither over the grid, and the last rows
of each grid pixel dim by `<number>` (0–1, default `.3`) like a CRT's scanlines.

`crt([<curvature>] [<mask>] [<glow>])` puts the content on a CRT tube, each argument 0–1. The curvature (default `.5`)
bulges the picture, rounds the screen's corners with black glass past them, darkens the rim and lets the red and blue
beams converge a little off toward the edges; the mask (default `.5`) splits each triad of device columns into red,
green and blue like an aperture grille; the glow (default `.4`) bleeds light around bright parts.

In both an argument may be left out only with every one after it, and both interpolate, so a transition can sharpen
them away. Listed together, `retro()` first, they draw an 8-bit picture on a tube:

```css
.my-game {
	filter: retro(3px 4 .35) crt(.6 .5 .4);
}
```

### Layout

Layout supports block (with margin collapsing and floats), inline formatting (text, `inline`, `inline-block`), flex,
grid, tables, list items and absolute, fixed and sticky positioning.

| `display` | Lays out as |
| --- | --- |
| `block`, `list-item`, `table-cell`, `-webkit-box` | Block container (`-webkit-box` in its vertical, line-clamp form) |
| `flow-root` | Block container that starts a new formatting context |
| `inline` | Inline content of the nearest block |
| `inline-block`, `inline-flex`, `inline-grid`, `-webkit-inline-box` | Atomic inline box |
| `flex`, `grid` | Flex / grid container |
| `table`, `table-row`, `table-row-group`, `table-header-group` | Table (automatic column layout; `-stencil-table-shrink` picks which columns narrow first, `-stencil-table-break` lets them break words rather than overflow, `-stencil-table-floor` keeps them readable and overflows instead) |
| `contents` | No box; children take its place |
| `none` | Not rendered |

The root, flex and grid items, floats, and absolutely or fixed positioned boxes are blockified (`inline` → `block`,
`inline-flex` → `flex`, …). `position: sticky` applies its insets at paint time.

`float: left | right` takes a child of a block container, or a box among its inline content, out of the flow to that
side, as CSS 2.1 places floats: as high as the floats before it and the line it sits on let it, beside earlier floats
when it fits. A float with `width: auto` shrinks to fit its content. Line boxes beside floats are shortened (a line no
word fits beside moves below them), and a box that starts a formatting context (`flow-root`, `overflow` other than
`visible`, flex, grid and table boxes) goes beside the floats, narrowed, or below them; other blocks ignore them.
`clear` moves a block below the earlier left, right or all floats. A box that starts a formatting context grows to
contain its floats; other blocks do not. Absolutely positioned boxes and flex and grid items do not float. Floats paint
in document order with their siblings.

`content-visibility: auto` on a block, flex, grid or table box lays out, paints and exposes its contents only while
they are near the part of the window its scroll containers show (within one such extent on each side), hold focus, or
hold an element scrolled into view or focused by script. Meanwhile the box keeps the size `contain-intrinsic-width` /
`-height` give it (`auto` remembers its size from when it was last laid out), its contents keep their last styles,
and Tab passes them by. `hidden` skips its contents always. Give long lists of blocks
`content-visibility: auto; contain-intrinsic-height: auto 200px` so only what shows costs layout.

`contain: inline-size` sizes a box's width as if it were empty wherever its width comes from its content (a
shrink-to-fit parent, a float, a flex basis): it contributes only its padding, border and `contain-intrinsic-width`, and
its contents lay out inside the width it gets. Use it on a box whose text must never widen its container. `size` does the
same for the height too. `paint` clips descendants to the padding box like `overflow: clip`; `paint` and `layout` make
the box a stacking context and the containing block of absolutely positioned descendants. `style` is accepted and has
no effect. `content` is `layout style paint`; `strict` is `size layout style paint`.

Scroll containers keep what you read in place when content above it changes size (scroll anchoring): once scrolled
away from the top, the box at the top of the scrollport stays where it is. `overflow-anchor: none` turns this off for a
container or excludes a box from being the anchor.

Grid places items with `grid-template-columns` / `-rows` and `grid-column` / `grid-row` line numbers and spans;
unplaced items flow into the next free cell, row by row (`grid-auto-flow: column` fills column by column, `dense`
fills holes earlier items left), in implicit tracks sized by `grid-auto-rows` / `-columns`:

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

`repeat(auto-fill, …)` repeats its tracks as many times as fit the container, so
`grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))` makes as many columns at least 200px wide as fit and
shares the rest between them. `repeat(auto-fit, …)` then collapses the repeated tracks no item fills, so a few items
stretch across the whole width.

## Selectors

| Selector | Supported |
| --- | --- |
| Type `div`, universal `*`, class `.a`, id `#a` | Yes. Type names are case-insensitive, classes and ids are not. |
| `[attr]` `[attr=v]` `[attr~=v]` `[attr\|=v]` `[attr^=v]` `[attr$=v]` `[attr*=v]` | Yes, with the `i` (case-insensitive) or `s` flag |
| Descendant (space), child `>`, next sibling `+` | Yes |
| Subsequent sibling `~` | Yes |
| Column `\|\|`, namespaces `ns\|a` | No |
| Selector lists `a, b` | Yes. One invalid selector drops the whole rule. |
| `&` | In nested rules (see [Rules and nesting](#rules-and-nesting)) |

Specificity follows Selectors 4.

### Pseudo-classes

| Pseudo-class | Matches |
| --- | --- |
| `:hover`, `:active` | Under the pointer / being pressed |
| `:focus`, `:focus-visible`, `:focus-within` | Keyboard focus |
| `:checked`, `:disabled` | The element has a `checked` / `disabled` attribute (attribute test, like `[checked]`) |
| `:first-child`, `:last-child`, `:only-child` | Position among siblings |
| `:first-of-type`, `:last-of-type` | Position among same-tag siblings |
| `:nth-child(An+B [of S])`, `:nth-last-child(An+B [of S])` | Counted position; `of S` filters the siblings |
| `:nth-of-type(An+B)`, `:nth-last-of-type(An+B)` | Counted position among same-tag siblings |
| `:root` | The document root (never inside a scoped sheet) |
| `:empty` | No child elements or text |
| `:not(S#)`, `:is(S#)`, `:where(S#)` | `:where` adds no specificity |
| `:has(R#)` | An element below it (or after it, for `+ …`) matches an argument; specificity as `:is` |

The arguments of `:not()`, `:is()` and `:where()` are complex selectors: `:where(table.grid th)`,
`:is(.a > .b, .c + .d)` and `:not(.off *)` all work, the element being each argument's subject. `of S` takes
compound selectors only (`:nth-child(2n of .on)`). The arguments of `:has()` are relative to the element:
`.card:has(img)` (a descendant), `.list:has(> .on)` (a child), `li:has(+ li.sel)` (the next sibling); `:has()`
cannot stand inside another `:has()`. Everything else (`:enabled`, `:link`, `:visited`, `:target`,
`:placeholder-shown`, `:read-only`, …) is an unsupported pseudo-class.

### Pseudo-elements

| Pseudo-element | Notes |
| --- | --- |
| `::before`, `::after` (also `:before`, `:after`) | Generated box when `content` is set; not on text fields, `img` or `svg` |
| `::marker` | List markers of `display: list-item` with a `list-style-type` other than `none` |
| `::placeholder` | Text field placeholder |
| `::selection` | Selected text; only its colors apply |
| `::spelling-error` | A text field's misspelled words; only `text-decoration-color` applies (the dots' color, red by default) |
| `::highlight(name)` | A text field's atoms of custom highlight `name` (chat attachment tokens); `color` and `background-color` apply |
| `::-webkit-scrollbar` | Only `display: none` (hides the scrollbar) |

A pseudo-element must end the selector, and cannot appear inside `:is()`/`:not()`/`:where()`/`:has()`.

## At-rules

### `@media`

```css
@media (max-width: 720px) and (prefers-reduced-motion: reduce) { … }
```

| Feature | Values |
| --- | --- |
| `max-width`, `max-height` | `px` only; compares to the window's size (inclusive) |
| `prefers-reduced-motion` | `reduce` |
| `prefers-contrast` | `more`, `no-preference` |
| `prefers-color-scheme` | `light`, `dark`; the window's appearance (or the app's own pick, `Doc::preferences`) |

Features join with `and`; the words `screen`, `all` and `only` are allowed and ignored. Nested `@media` blocks combine
with their parents. Anything else is an error that drops the block: `min-width`, `min-height`, range syntax
(`width < 600px`), `orientation`, `hover`, `not`, `or`, comma lists and media types such as `print`. For light and
dark, `light-dark()` or the theme variables ([CSS variables](/notes/tern/styles/variables/)) read better than `prefers-color-scheme`
blocks.

Tern does not honor the system's Reduce Motion or Reduce Transparency settings:
`@media (prefers-reduced-motion: reduce)` parses and never matches.

### `@layer`

```css
@layer base, theme;              /* declares the order */
@layer theme { .row { color: var(--t2); } }
@layer theme.dark { … }          /* a sublayer of theme */
@layer { … }                     /* an anonymous layer */
```

Layers rank in the order their names first appear across all sheets (a later sheet's `@layer base` joins the same
layer); a layer's sublayers rank before its own rules, and unlayered rules rank above every layer, whatever their
specificity. For `!important` declarations the order reverses. `@layer` nests in `@media` and `@media` in `@layer`; it
cannot nest inside a style rule. `revert-layer` is not supported.

### `@scope`

```css
@scope (.task-list) to (.embedded-panel) {
    :scope { padding: 8px; }
    .row { color: var(--t2); }
}
```

The scope root is included; a matching limit and its descendants are excluded. Here the task-list selectors
do not reach into embedded panels. Scope roots and limits do not add specificity.
When otherwise equal scoping rules match, the nearer scope root wins before source order.
`:scope` matches the innermost scope root.

### `@container`

```css
.task-list { container: task-list / inline-size; }

@container task-list (width < 400px) {
    .task-list .secondary { display: none; }
}
```

Queries measure the content box of the nearest eligible ancestor in that container's CSS pixels.
The container name is optional. Set `container-type: inline-size` to query its inline axis without letting
descendants determine that size, or `container-type: size` for both axes. `container-name` sets its name
separately. Conditions support `width`, `height`, `inline-size`, and `block-size` in pixels, `min-` and `max-`
bounds, comparisons such as `320px <= width < 400px`, and multiple conditions joined by `and`.
A query cannot style its own container.

### `@starting-style`

```css
.toast {
    opacity: 1;
    transition: opacity 160ms;
    @starting-style { opacity: 0; }
}
```

Use starting styles to supply the initial value for a transition on an element just becoming displayed.
They can also wrap a group of style rules. They take part in the cascade only for that initial value,
so place them after ordinary declarations of the same specificity.

### `@keyframes`

`@keyframes name { from {…} 50%, 70% {…} to {…} }`. Offsets are `from`, `to` and percentages 0–100%. A keyframe may set
`animation-timing-function` for the segment that follows it. The last `@keyframes` with a name wins. Names are global
across sheets (except in scoped sheets), so prefix yours.

### `@font-face`

Parsed for errors and then ignored: plugins cannot load fonts. It needs `font-family` and `src`; `font-weight`,
`font-display`, `font-style`, `font-stretch`, `unicode-range` and `font-feature-settings` descriptors are accepted.

### Everything else

`@import`, `@supports`, `@property`, `@namespace`, `@page`, and `@counter-style` are rejected with
`unsupported at-rule`.

## Transitions and animations

Transitions follow CSS Transitions (with Chromium's reversing behavior); `@keyframes` animations follow CSS
Animations. A transition starts when a property in `transition-property` changes value through a style change (a
class toggled by your view, `:hover`, …). `transition-property: all` covers every property whose "Animates" column
says yes. Naming a property that does not animate does nothing; naming an unknown property is accepted and ignored.

Animations interpolate the "Animates: yes" properties (lengths, colors, numbers, shadows, transforms, filters, …).
Keyword properties (`display`, `visibility`, `position`, …) and custom properties switch discretely; so does a pair
of values that cannot interpolate.

`filter` and `backdrop-filter` lists interpolate function by function when they match by position; the shorter list
(`none` is empty) is padded with the identity of the longer one's functions (`blur(0)`, `saturate(1)`,
`brightness(1)`, the identity `color-matrix()`, `glass(… 0%)`, …), so
`backdrop-filter: none` → `glass()` forms the glass at `opacity: 1`. Lists that differ in kind at some position,
or hold `url()` or a registered function without an identity, switch discretely. Background colors interpolate with
their alpha in premultiplied sRGB, so a glass face can arrive from `transparent` at `opacity: 1`.

Under Reduce Motion (`prefers-reduced-motion: reduce`) the engine makes motion gentler for every sheet, with no rules
of yours:

- A transition of a travel property (`transform`, `translate`, `scale`, `rotate`, `top`/`right`/`bottom`/`left`,
  `width`/`height` and their `min-`/`max-` limits, margins, paddings, `flex-basis`, `gap`, `grid-template-rows` and
  `grid-template-columns`, `clip-path`, `background-position`, `stroke-dasharray`, `stroke-dashoffset`,
  `-stencil-shape`) does not run: the new value applies at once.
- A `@keyframes` animation (and a Rust `animate()` one) holds each travel property on the keyframe it rests on: where
  a finite animation ends, where an endless one starts.
- Everything else (opacity, colors, `filter` and `backdrop-filter`, shadows, custom properties) still animates. A
  finite transition or animation then lasts at most 150ms, and `spring()` easings lose their bounce. Endless
  animations keep their pace.
- Scroll-driven animations (`animation-timeline` other than `auto`) follow the user's own scrolling and are left as
  authored.

Use `@media (prefers-reduced-motion: reduce) { … }` only for what the engine cannot know, such as stopping a looping
pulse. The caret already does. Rust code that picks its own reduced form calls `Document::animate_exact`, which plays
its keyframes as given.

## Tern plugin and TSP sheets

| Source | Sheet name | Scope |
| --- | --- | --- |
| Manifest `styles` | `plugin:<host>:<id>:styles` (`plugin:local:<id>:styles` on this machine) | Global author sheet |
| `tern.css(name, source)` | `plugin:local:<id>:<name>` | Global author sheet |
| A TSP program's surface sheets | `tsp:<scope>:<name>` | Confined to its surface (see [Scoped sheets](#scoped-sheets)) |

A plugin sheet is a normal author sheet. Its rules can match anything in the window, so prefix your selectors with your
block's region (`[data-surface="plugin.<plugin>.<block>"]`) or your own classes. A new sheet goes last in the cascade;
replacing a sheet (a reload, or another `tern.css` call with the same name) keeps its place.

For a plugin sheet, Tern logs the errors as a warning `plugin style sheet has errors`, with the sheet name and each
error as `file:line:column: message`. Look for it in Tern's log. For a TSP surface sheet, the errors come back to the
program as one `error` event per sheet: `sheet` holds the sheet name and `msg` every error as
``line:column: message in `snippet` ``, joined with `; `:

```text
{"ev":"error","sheet":"main","msg":"2:6: unsupported length unit `dvh` in `width: 2dvh;`; 3:1: unsupported pseudo-class `:enabled` in `.t:enabled {`","sf":"s1"}
```

### Scoped sheets

Sheets that a TSP program ships with its surface are confined to that surface. Plugin sheets are not scoped. In a
scoped sheet:

- Every selector gets a leading `[data-scope="<scope>"]` ancestor (no extra specificity), so rules match only inside
  the surface and `:root` never matches.
- Its own `@keyframes` are private: `animation-name` declarations in the sheet refer to its own copy; other names stay
  global.
- Declarations that reach outside the surface are dropped with an error: any `url()` (including local SVG
  fragments) and `position: fixed`, also inside `@keyframes`.

## Coming from the web

- No column combinator `||` and no namespaced selectors.
- `:checked` and `:disabled` test attributes; there is no `:enabled`, `:link`, `:visited`, `:target` or form-state
  pseudo-class beyond those two.
- `@media` knows only `max-width`, `max-height` (px) and four preference features. No `min-width`. Colors that switch
  with the scheme read better as `light-dark()` than as `prefers-color-scheme` blocks.
- No `fit-content` sizing keyword, no `aspect-ratio`, no `grid-template-areas` or named grid lines, no three-value
  positions, no `linear()` easing, no math beyond `calc()`, `min()`, `max()` and `clamp()`.
- No `@property` and no counters (`counter()`, `counter-reset`, `counter-increment`).
- `cursor` takes no `url()`. `::-webkit-scrollbar` only hides the scrollbar; `::selection` only takes colors.
