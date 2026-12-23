---
title: "Elements"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A view is a tree of nodes, and every node has a kind: `text`, `card`,
`table`, `el`, and so on. Tern draws each kind natively. It lays the node
out, colors it from the theme, animates it and keeps its view state, while
your code only says what is on screen. This part of the book documents
every kind: its props, how it behaves, the events it sends, and the
elements and classes a style sheet can target.

**Before you build a view, read [Designing Views](/notes/tern/guides/design/):**
which kind to reach for, the sans face for apps, buttons, selectable tables,
panel heads, the four states, and what not to do. Views that follow it look
like Tern's own without CSS.

```lua
type Node = {
	k: string,               -- the kind
	p: { [string]: any }?,   -- props
	c: { Node }?,            -- children
}
```

`tern.ui` has builders for the common kinds (see [UI Builders](/notes/tern/reference/ui/)),
and `tern.ui.node(kind, props, children)` builds any kind:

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
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-index-overview.light.png" srcset="../figures/elements-index-overview.light.png 2x" alt="A Deploy card holding a key/value list and a progress bar, a row with an accent badge, a green check icon, ⌘ K keycaps and a dots spinner, a labeled rule and a highlighted Rust snippet">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-index-overview.dark.png" srcset="../figures/elements-index-overview.dark.png 2x" alt="A Deploy card holding a key/value list and a progress bar, a row with an accent badge, a green check icon, ⌘ K keycaps and a dots spinner, a labeled rule and a highlighted Rust snippet">
<figcaption>Eleven kinds from one builder call: col, card, kv, progress, row, badge, icon, kbd, spinner, rule and code.</figcaption>
</figure>

How your views reach the screen, how block node ids and keys work, and how
events come back are in [Building Views](/notes/tern/guides/views/) and
[Blocks](/notes/tern/guides/blocks/). A program that isn't a plugin sends the same
nodes over the [Surface Protocol](/notes/tern/protocol/). How to style what
these pages describe is in [Styling Views](/notes/tern/styles/).

## Every kind

| Kind | Page | Builder | Children | Draws |
| --- | --- | --- | --- | --- |
| `col` | [Layout](/notes/tern/elements/layout/#col) | `col`, `lines` | in order | A vertical stack |
| `row` | [Layout](/notes/tern/elements/layout/#row) | `row` | in order | A horizontal flex row |
| `card` | [Layout](/notes/tern/elements/layout/#card) | `card`, `diagnostic` | placed by the card | A panel: a head with icon, meta and controls over a body, optionally folding |
| `section` | [Layout](/notes/tern/elements/layout/#section) | `section` | placed by the section | A lighter disclosure group with no ring |
| `rule` | [Layout](/notes/tern/elements/layout/#rule) | `rule` | the `end` child, placed by the rule | A divider hairline, a note row or a pinned transcript marker (checkpoints, joins, compactions) |
| `spacer` | [Layout](/notes/tern/elements/layout/#spacer) | `node` | none | Vertical space |
| `split` | [Layout](/notes/tern/elements/layout/#split) | `node` | the panes, in order | Panes side by side or stacked that the user resizes by dragging the handles between them |
| `scroll` | [Layout](/notes/tern/elements/layout/#scroll) | `node` | in order | A box that scrolls its children inside its bound, optionally kept to its end (logs, chats) |
| `empty` | [Layout](/notes/tern/elements/layout/#empty) | `node` | its actions, in order | An empty state: icon, title, one muted line and the actions that fill it |
| `text` | [Text and Code](/notes/tern/elements/text/#text) | `text`, `overflow` | none | Styled spans, wrapped or truncated, optionally citing their sources |
| `md` | [Text and Code](/notes/tern/elements/text/#md) | `md` | none | Markdown |
| `doc` | [Text and Code](/notes/tern/elements/text/#doc) | `node` | none | A Markdown document the user reads, edits in place and comments on in a margin |
| `code` | [Text and Code](/notes/tern/elements/text/#code) | `code` | none | Highlighted code, optionally with line numbers |
| `shell` | [Text and Code](/notes/tern/elements/text/#shell) | `node` | none | A shell command with its live execution trace: statements reflowed, each with its state, exit and duration |

| `diff` | [Text and Code](/notes/tern/elements/text/#diff) | `diff` | none | A unified or split diff |
| `ansi` | [Text and Code](/notes/tern/elements/text/#ansi) | `ansi` | none | A small terminal fed escape sequences |
| `rows` | [Text and Code](/notes/tern/elements/text/#rows) | `node` | none | Pre-rendered ANSI rows (migration fallback) |
| `math` | [Text and Code](/notes/tern/elements/text/#math) | `node` | none | TeX math |
| `kv` | [Data](/notes/tern/elements/data/#kv) | `kv` | none | An aligned key/value list |
| `stats` | [Data](/notes/tern/elements/data/#stats) | `stats` | none | A flat strip of stat tiles: label, value, sub line |
| `table` | [Data](/notes/tern/elements/data/#table) | `table` | none | A table with priority-hidden columns, sortable headers, selectable or multi-picked rows with a selection bar, and text, badge, button, sparkline and meter cells |
| `tree` | [Data](/notes/tern/elements/data/#tree) | `tree`, `parse.json_tree` | none | A disclosure tree |
| `json` | [Data](/notes/tern/elements/data/#json) | `node` | none | A JSON value as a foldable tree |
| `badge` | [Data](/notes/tern/elements/data/#badge) | `badge` | none | A pill chip |
| `kbd` | [Data](/notes/tern/elements/data/#kbd) | `node` | none | Keycaps |
| `icon` | [Data](/notes/tern/elements/data/#icon) | `node` | none | A named icon |
| `avatar` | [Data](/notes/tern/elements/data/#avatar) | `node` | none | A person's, bot's or provider's mark: initials on a seeded gradient, a tinted squircle tile, an icon or a picture, with a status dot |
| `avatars` | [Data](/notes/tern/elements/data/#avatars) | `node` | none | An overlapping stack of avatars with a `+N` overflow chip and a muted label |
| `image` | [Data](/notes/tern/elements/data/#image) | `node` | over the picture | An image from a blob (animations play) |
| `media` | [Data](/notes/tern/elements/data/#media) | `node` | none | A file by path (or git revision) in Tern's media viewer |
| `web` | [Data](/notes/tern/elements/data/#web) | `node` | none | A live web page by address in the transcript |
| `carousel` | [Data](/notes/tern/elements/data/#carousel) | `node` | the slides, one shown at a time | Slides on a track that slides sideways: a peek and counter, arrows and dots, or a filmstrip |
| `attachment` | [Data](/notes/tern/elements/data/#attachment) | `node` | none | A file chip, thumbnail tile or composer pill with upload progress, error and actions |
| `list` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#list) | `list` | its `item`s | A selectable list |
| `item` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#item) | `list` | in the label's place | One list row |
| `tabs` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#tabs) | `node` | none | A tab strip, underlined or segmented |
| `picker` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#picker) | `node` | the preview | A searchable picker sheet |
| `menu` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#menu) | `node` | none | A button that opens a dropdown of commands: icons, keys, checks, radio groups, submenus, rich two-line rows |
| `menubar` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#menubar) | `node` | none | A row of menu titles, each opening a menu below it: a quiet strip or a floating glass pill |
| `nav` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#nav) | `node` | none | Navigation pills or links; items with sub-items open a menu or a rich panel |
| `breadcrumb` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#breadcrumb) | `node` | none | The trail from a root to the current place: chevron crumbs with icons, or a path; a long middle folds into a "…" menu |
| `pager` | [Lists, Menus and Navigation](/notes/tern/elements/lists/#pager) | `node` | none | Pagination: a range with arrows, numbered pages or a show-more row |
| `spinner` | [Progress and Motion](/notes/tern/elements/motion/#spinner) | `node` | none | An activity indicator |
| `shimmer` | [Progress and Motion](/notes/tern/elements/motion/#shimmer) | `node` | none | A shimmering label |
| `skeleton` | [Progress and Motion](/notes/tern/elements/motion/#skeleton) | `node` | none | Placeholder shapes (lines, an avatar, rows, tiles or a block) where content is still loading |
| `elapsed` | [Progress and Motion](/notes/tern/elements/motion/#elapsed) | `node` | none | A live timer |
| `rate` | [Progress and Motion](/notes/tern/elements/motion/#rate) | `node` | none | A number easing between updates |
| `progress` | [Progress and Motion](/notes/tern/elements/motion/#progress) | `progress` | none | A progress bar |
| `meter` | [Progress and Motion](/notes/tern/elements/motion/#meter) | `meter`, `test_summary` | none | A value as a bar, ring or grid |
| `chart` | [Progress and Motion](/notes/tern/elements/motion/#chart) | `bars`, `spark` | none | Bars, a sparkline, a heatmap, a line or area over time (one series or several) or a donut of shares |
| `effort` | [Progress and Motion](/notes/tern/elements/motion/#effort) | `node` | none | A thinking-effort glyph |
| `editor` | [Inputs and Buttons](/notes/tern/elements/input/#editor) | `node` | none | A multi-line text field with a caret |
| `input` | [Inputs and Buttons](/notes/tern/elements/input/#input) | `node` | none | A single-line text field, plain or framed, with icons, keycaps, a clear ×, attached wells, buttons and a stepper |
| `button` | [Inputs and Buttons](/notes/tern/elements/input/#button) | `button` | none | A button: label, icon, keycaps, variant and size |
| `buttons` | [Inputs and Buttons](/notes/tern/elements/input/#buttons) | `node` | `button` nodes | Buttons drawn as one control: joined, split or a toolbar well |
| `select` | [Inputs and Buttons](/notes/tern/elements/input/#select) | `node` | none | A value picked from a menu: a field, a quiet trigger, or a searchable combobox |
| `switch` | [Inputs and Buttons](/notes/tern/elements/input/#switch) | `node` | none | An on/off setting: a settings row, a compact list switch or an Off \| On segment |
| `slider` | [Inputs and Buttons](/notes/tern/elements/input/#slider) | `node` | none | A value, or a range, dragged along a track |
| `otp` | [Inputs and Buttons](/notes/tern/elements/input/#otp) | `node` | none | A one-time code, one cell per character: separate cells, one joined field or underlines |
| `calendar` | [Inputs and Buttons](/notes/tern/elements/input/#calendar) | `node` | none | A month grid, or presets beside a week strip, to pick a day or a range |
| `date` | [Inputs and Buttons](/notes/tern/elements/input/#date) | `node` | none | A date field that opens a month calendar under it |
| `field` | [Inputs and Buttons](/notes/tern/elements/input/#field) | `node` | its control(s), in order | A labelled form row: label, control, help or error |
| `status` | [Bars, Toasts and Overlays](/notes/tern/elements/chrome/#status) | `node` | its `seg`s | A status bar strip |
| `seg` | [Bars, Toasts and Overlays](/notes/tern/elements/chrome/#seg) | `node` | in order, between its icon and text | A status bar segment |
| `toast` | [Bars, Toasts and Overlays](/notes/tern/elements/chrome/#toast) | `node` | none | A transient notice |
| `overlay` | [Bars, Toasts and Overlays](/notes/tern/elements/chrome/#overlay) | `node` | placed by the overlay | A floating panel, dialog, edge sheet or bottom drawer in `layer`, with a head and a footer bar |
| `tool` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#tool) | `node` | placed by the tool | One coding-agent tool call, or one waiting for approval |
| `agent` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#agent) | `node` | placed by the agent | One subagent row |
| `trace` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#trace) | `node` | keyed to a line: under it; the rest: the body | An agent's steps, a chain of thought, a reasoning block with sources |
| `checklist` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#checklist) | `node` | none | A todo list |
| `message` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#message) | `node` | its `avatar` child in the avatar slot, the rest as the body | One chat message: author, time, avatar, body, reactions, hover actions and a status line |
| `suggestions` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#suggestions) | `node` | none | Suggested prompts as chips, numbered rows or small cards; a click sends `activate` with the item |
| `questions` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#questions) | `node` | its questions' `input`s keyed `<id>.other` | A questionnaire: steps, inline chips or a folding list |
| `stacktrace` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#stacktrace) | `node` | none | An error and its stack frames: lit app frames, folded library frames, code at a frame |
| `block` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#block) | Tern's own | placed by the block | A shell command's output and its lens view |
| `prefs` | [Agent, Chat and Task Kinds](/notes/tern/elements/work/#prefs) | `node` | placed by role | A settings page or sheet |
| `el` | [HTML Elements](/notes/tern/elements/el/) | `el` | in order (none for `input` and `hr`) | A plain HTML element, or a checkbox or radio |

"In order" means Tern draws the node's children one after another inside
it. "Placed by" means the kind decides where each child goes, such as a
card putting its head child in the header row. Children of a kind marked
"none" are ignored.

Text kinds (`text`, `md`, `code`, `ansi`, `math`, `editor`, `input`,
`shimmer`, `el`) keep their text in the `text` prop. In a block view, a
`text` prop that grows by a suffix goes to the window as an append, so
streaming long output costs only the new bytes (see
[Host API](/notes/tern/reference/api-host/#view-model)).

## Props every node takes

These work on every kind, in addition to the kind's own props.

| Prop | Type | Effect |
| --- | --- | --- |
| `key` | string | Identity among siblings in a block view. It keeps the node's id across reorders. Tern remembers local state by this key among the node's siblings, not across the whole surface: deleting and adding a node with a new id and the same key under the same parent preserves that state. The same key under another parent has independent state. Without a key, local state uses the node's id. Two siblings with the same key are an error (`duplicate child key`) |
| `role` | string | A name of yours, exposed to CSS as `data-role`. Use names under your plugin id (`myplugin.row`) |
| `composerPart` | string | The node's part in a dock composer (`composer`, `bar`, `fold-row`, `attachments`, `exit`, `crumb`, `actions`, `model`, `rate`, `effort`, `usage`, `extras`): it folds, fits and answers as Tern's composer does. Exposed as `data-composer-part`. See [Composer capabilities](/notes/tern/protocol/documents/#composer-capabilities) |
| `chatPart` | string | The node's part in a chat transcript (`prompt`, `reply`, `thought`, `note`, `working`, `hud`, `queue`, `welcome`, `notice`): the work fold, thought chains, prompt marks and the other chat behaviours see it. A thought that still streams also sets `live = true`. Exposed as `data-chat-part` (and `data-live`). See [Chat capabilities](/notes/tern/protocol/documents/#chat-capabilities) |
| `tone` | `neutral`, `accent`, `info`, `success`, `warning`, `error`, `pending`, `muted`, `user` | The semantic color of the node's chrome (a card's ring, a badge's pill, a spinner, a progress fill, a list row's icon). Exposed as `data-tone`, which sets the tone color `--tc` on the element; other values are ignored |
| `hidden` | boolean | Keeps the node mounted but not laid out (class `sf-hidden`, `display: none`). Cheaper than removing and adding it again |
| `mark` | `pick`, `drop` | Transient selection drawn over the node without restyling it, exposed as `data-mark`: `pick` sets the node on the neutral selection plate, `drop` dims it. Other strings only set the attribute |
| `actions` | `{click?, dblclick?, menu?, hold?, outside?, swipe?}` | What a pointer does: `outside` runs on a press outside the node, excluding the dock composer. For `input` and `editor` it runs on a completed outside click, including in the composer. Under a `modal` overlay only that overlay's nodes receive `outside`; its backdrop is outside the overlay. `menu` lists the actions a right-click offers, followed by Copy when you don't list `copy` (`{ id = "copy", hidden = true }` leaves it out); `hold` lists what a long press offers on a phone (same entries as `menu`; the desktop ignores it). See [Actions and events](/notes/tern/guides/views/#actions-and-events). A node with a click or double-click action gets class `sf-act` and the pointing-hand cursor, and a double click on a node with a `dblclick` action runs it without selecting the word under the pointer (a text field inside keeps its own double click); `swipe` (`{left?, right?, up?, down?}`) lets the pointer throw the node off toward a side, which sends that side's action (class `sf-swipe`; see [Throwing a node](/notes/tern/protocol/input/#throwing-a-node)) |
| `drag` | string | Makes the node's children draggable: a mouse drag, or on a touch screen a touch and hold (which then opens no menu) and a drag, lifts a child (class `sf-lifted`, following the pointer) and opens a slot of its size (`div.sf-drag-slot`) where it would land among its siblings; the node has class `sf-drag` (`sf-dragging` while one moves), its children `sf-drag-item`. Nothing is sent while it moves; the release at another index sends `action` with this name, `id` the node, `item` the child's id and `value` its new 0-based index. See [Drag and drop](/notes/tern/protocol/input/#drag-and-drop) |
| `drop` | string | Takes a child of another `drag` container dropped on the node (class `sf-drop`): while one is over it, `sf-drop-at` (with `sf-drop-after` for its later half, `sf-drop-across` when its siblings run across) names where the child would land, an insertion mark (`div.sf-drop-mark`, a line with a ring at its head; `.sf-across` beside a node in a row) shows in the gap on that side of the node, and the release sends `action` with this name, `id` the node, `item` the child's id and `value` `"before"` or `"after"` |
| `title` | string | A tooltip |
| `hovercard` | node tree `{k, p?, c?}` | A richer tooltip: a floating glass card drawn from an id-less node tree (any kind, usually a `col`; `id`/`key` inside are ignored). It opens when the pointer rests on the node (about 350 ms, 200 ms when a tooltip or card was just showing), below the node (above when there is no room), kept inside the pane. It stays open while the pointer is over the node or the card and closes on leave (after a 150 ms grace), press, key or scroll. While open it replaces the `title` tooltip. A card that is one `md` is a read-only preview of text: 640 px wide, and the pointer passes through it, so it stays open only over the node and moving onto another node with a card under it switches cards. Set a new tree to update it (Tern diffs it, keeping unchanged parts); `null` removes it. The card's nodes are not addressable by ops. An older Tern ignores it and shows the `title`. The same card can sit on part of a node: a [      ](/notes/tern/elements/text/#code) element's `folds[].hovercard` opens over that folded row |
| `aria` | string | The accessible name of a node that shows no text (`aria-label`). It replaces the name a kind gives itself (a `kbd`'s spoken keys) |
| `href` | string | A link for the node: ⌘-click opens it, and the `copy` and `open` actions use it. Exposed as `data-href` |
| `grow`, `shrink` | number | Flex grow and shrink inside a `row` or `col` |
| `basis` | number or `"content"` | Flex basis: a fraction of the parent (`0.5` is half), or `"content"` for the node's own size without shrinking |
| `min`, `max` | `{w?, h?}` | Size bounds. Each is `"<n>ch"` (character cells), `"<n>lines"` (text lines) or a number as a fraction of the parent (`0.5` is half); negative or other values are ignored. Never pixels, so a view scales with the font. A `max.h` also clips the node (class `sf-clip`, `overflow: hidden`); when it cuts something it also gets class `sf-clipped`, and outside omp's own views its last two lines fade out. A `seg`'s `min.w` sets no CSS bound: it is how far the status strip lets the segment truncate ([     ](/notes/tern/elements/chrome/#seg)) |
| `transition` | `"layout"` | Makes the node a layout-transition container: when an update moves, resizes, adds or removes its descendants that carry a `motionKey`, they glide from where they showed to their new place and size instead of jumping, on `transform` alone, their text kept at its size. New keys fade in where they land; a key that leaves fades out where it showed, laid over the container and taking no clicks. An update arriving mid-way starts from where the boxes show. The view is current at once (ids, events, counts and focus are the new tree's): only the drawing catches up. Reduced motion turns it off. See [Layout transitions](/notes/tern/reference/api-window/#layout-transitions) |
| `transitionMs` | number | A `transition` container's duration in ms: 200 by default, at most 1000; 0 snaps |
| `motionKey` | string | The node's visual identity in its nearest `transition` container (a nested container keeps its own). Unlike `key`, which names it among its siblings, it survives a move to another parent, so the node glides there rather than vanishing from one place and appearing in another. Give one to whatever should travel: cards, and the section heads and siblings they push. Two nodes with one `motionKey` in a container animate neither (logged once) |

Tone across kinds, as the badge, spinner, progress and card kinds draw it:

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
<img class="tn-light" loading="lazy" decoding="async" src="../figures/elements-index-tones.light.png" srcset="../figures/elements-index-tones.light.png 2x" alt="Nine rows, one per tone, each a tinted badge, a dots spinner and a progress bar in that tone's color, then success, error and info cards with rings in their tone">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/elements-index-tones.dark.png" srcset="../figures/elements-index-tones.dark.png 2x" alt="Nine rows, one per tone, each a tinted badge, a dots spinner and a progress bar in that tone's color, then success, error and info cards with rings in their tone">
<figcaption>A <code>neutral</code> badge is a gray chip and a <code>neutral</code> progress bar fills with the accent.</figcaption>
</figure>

Your own sheet can use the tone color too: any node with a `tone`, an
`el` included, has `--tc` set, so `color: var(--tc)` follows it.

`collapsible` and `collapsed` are props of `card` and `section` (and of
the tool and agent kinds); see [Layout](/notes/tern/elements/layout/#card).

## What a node becomes

Every node below a region root becomes one element in the window's
document:

```html
<div class="sf sf-card" data-id="main.0" data-role="deploy.summary" data-tone="success">
	<!-- the kind's own parts, then its children -->
</div>
```

- The element is a `div`. Inline kinds (`badge`, `kbd`, `icon`,
  `spinner`, `shimmer`, `elapsed`, `rate`, `effort`) are a `span`. An
  `el` uses its `tag`, except that a `form` or an unknown tag is a `div`
  and a checkbox or radio `input` is a `span`.
- Classes `sf` and `sf-<kind>` are always there. `data-id` is the node's
  id. Some kinds add classes and attributes of their own to the element
  (`kbds` and `role="img"` on a `kbd`, `role="progressbar"` on a
  `progress`).
- The common props add `data-role`, `data-composer-part`, `data-chat-part`
  (`data-live` on a live thought), `data-tone`, `data-mark`,
  `data-href`, `title` and `aria-label`, and the classes `sf-hidden`,
  `sf-act` and `sf-clip`. The flex and size props become the element's
  inline style.
- Inside, each kind builds its own parts with classes such as
  `.sf-card-head`. The kind pages list them. They are Tern's structure and
  may change between versions. Style by kind, role, tone and your own `el`
  classes where you can.

The region roots (`main`, `dock`, `layer`) don't get elements of their
own. Their children go into three region elements, one per region:

```html
<div class="sf-region sf-main" data-scope="sf1" data-surface="plugin.deploy.status" data-role="deploy.main">
	<!-- the elements of main's children -->
</div>
```

- Classes `sf-region` and `sf-main`, `sf-dock` or `sf-layer`, plus
  state classes of Tern's own (`sf-unfocused` while the pane isn't the
  one being typed in, `sf-folded` while it also folds the dock's composer,
  `sf-h-annotated` while markdown headings stay body size).
- `data-scope` is the view's scope token (`sf<N>`). Tern confines a
  program's style sheets to the regions carrying it.
- `data-surface` is the surface's role: `plugin.<plugin>.<block>` for a
  block. It is absent when the surface has no role.
- `data-role` is the region root's `role` prop.

See [Styling Views](/notes/tern/styles/) for every hook, the cascade and
recipes.

## Mistakes

Tern checks each node when it arrives. An unknown kind, an op on a node
that doesn't exist, or an `el` with an unknown tag is rejected or drawn as
a plain `div`, and reported with an `error` event. Those events don't
reach a block's `event` handler, which only hears user events, so when a
node doesn't show up, list the block's elements with the control socket's
`tree` command (`tree "[data-surface='plugin.<plugin>.<block>']"`, see
[Debugging](/notes/tern/guides/debugging/)). The `tern.ui` builders catch most
mistakes earlier and raise with the argument's path.
