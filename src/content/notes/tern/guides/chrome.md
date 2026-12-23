---
title: "Chrome and Styling"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A plugin's window half can retitle tabs and the window, offer widgets to the
widget bar along the window's foot (its host half can too:
[Widgets from the host half](#widgets-from-the-host-half)), add segments to its "Plugin segments"
widget, choose the icons programs show, and add global CSS. Titles, widgets
and segments come from chrome formatters: pure functions of a small input
table that Tern calls while it draws, so they run under a tight budget and
their results are cached.
Styles come from the manifest's `styles` files and from `tern.css`.

```lua
tern.chrome.tab_title(function(tab)
	if tab.name then
		return nil -- keep names the user gave
	end
	return string.match(tab.cwd or "", "([^/]+)/*$")
end)
```

## Formatters

| Formatter | Called for | Result | Several plugins |
| --- | --- | --- | --- |
| `tern.chrome.tab_title(fn)` | Each tab of the current session. | A title string, or `nil` for Tern's own. | The first plugin, in id order, that gives a title wins. |
| `tern.chrome.window_title(fn)` | The window. | A title string, or `nil` for Tern's own. | The first plugin that gives a title wins. |
| `tern.chrome.status(fn)` | The focused pane. | A list of segments, or `nil` for none. | Every plugin's segments show, in plugin id order. |
| `render` of `tern.chrome.widget(id, spec)` | The focused pane, or `nil` with none focused. | A [widget view](#widgets), or `nil` to show nothing. | Each widget is its own; the user places the ones they want. |

Each plugin has one formatter per slot (and one `render` per widget);
registering again replaces it. An
empty string counts as `nil`. A formatter's title replaces Tern's even for a
tab the user renamed, so check `tab.name` when user names should win.

Formatters are pure:

- **No `cx`.** A formatter receives only its input table. It can read
  `tern.kv`, `tern.fs` and upvalues, but it cannot act on the window.
- **4 ms budget.** A formatter that runs longer raises `tern: tab_title
  exceeded 4 ms` (or `window_title`, `status`, `widget <id>`), is toasted,
  and pauses:
  5 s at first, longer if it keeps tripping.
- **Cached by input.** Each distinct input table is formatted once; Tern
  reuses the result until the input changes. The cache keeps up to 256
  inputs per formatter and is dropped whenever a plugin reloads or registers
  anything (a command, bind, formatter or widget), and on
  `tern.chrome.refresh()`.

Failures (an error, a wrong return type, running over budget) are toasted as
`Plugin <name>: <slot> failed` (`widget <id>` for a widget's `render`) after
the frame that hit them; the frame uses Tern's own title, no segments, or an
empty widget.

## Refreshing

Tern redraws the chrome when the session changes (focus, a title, a
directory, a command starting or ending) and when a pane prints. A formatter
whose answer depends on something outside its input (the clock, a file, a
process result) would show its first answer until one of those happens.
Keep that data in an upvalue and call `tern.chrome.refresh()` after it
changes:

- It drops this window's cached results of every formatter (tab titles, the
  window title, status segments, widget views).
- It wakes the window and redraws its tabs, widget bar and title on the
  next frame, so every formatter runs again with the current input.

Only that window refreshes; each window has its own window half. Calling
`refresh` from a formatter raises `tern.chrome.refresh: not from a
formatter` (it would run the formatter again on every frame): call it from a
timer, a process or fetch callback, an event handler or a command.

A segment or widget that ticks calls it from a `tern.timer`, once a second
while there is something to count, and stops the timer when there isn't, so
an idle window runs no Lua. [Long-Running Commands](/notes/tern/examples/longrun/) shows
the focused pane's running time this way. The
[example below](#a-segment-fed-by-a-process) refreshes after each poll.

## Inputs

`tab_title(tab)` gets:

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | `number` | Tab id. |
| `name` | `string?` | The name the user gave the tab. |
| `cwd` | `string` | The focused pane's directory; `""` when unknown. |
| `program` | `string` | The focused pane's program. |
| `title` | `string` | The focused pane's title. |
| `panes` | `number` | How many panes the tab has. |
| `busy` | `boolean` | Whether a command is running in one of them. |

`window_title(win)` gets:

| Field | Type | Meaning |
| --- | --- | --- |
| `space` | `string` | The current session's name (Tern's own window title). |
| `tab` | `string?` | The active tab's title. |
| `pane` | `number?` | The focused pane's id. |
| `cwd` | `string?` | The focused pane's directory. |
| `tabs` | `number` | How many tabs the current session has. |

`status(pane)` and a widget's `render(pane)` get the focused pane (`render`
gets `nil` when no pane is focused):

| Field | Type | Meaning |
| --- | --- | --- |
| `pane` | `number` | Pane id. |
| `cwd` | `string` | Its directory; `""` when unknown. |
| `program` | `string` | Its program. |
| `title` | `string` | Its title. |

`cx.session:tabs()` and `cx.session:panes()` return tables of the same
shapes as `tab_title` and `status` receive. A pane on a remote host reports a
directory on that host; `tern.fs` reads the window's own machine.

## Widgets

The widget bar runs along the window's foot and holds the widgets the user
placed there: Tern's own (directory, branch, CPU, memory, usage limits, a
clock, …) and the ones plugins offer. The user adds, orders, restyles and
removes them in the bar's editor (palette › **Edit widgets…**, or the same
button in Settings › Appearance); a plugin only offers a widget, it never
places one. The bar shows while it holds a widget, unless the user put it
away (**Show/hide widget bar**, ⌘J or Ctrl+Alt+Shift+J, View › Hide Widget
Bar, or the bar's menu): it keeps its widgets and comes back the same way or
when its editor opens. The phone shell has none.
Resting the pointer on a widget, or clicking it, shows its card above it; a
plugin's widget's card lists its `title` line by line, or the rows of its
view's `card`: labels, links, section headings, tabs, meters, bar charts
with a tooltip per bar, and buttons and sliders that reach the plugin as
`widget_action` ([Widget cards](/notes/tern/reference/api-window/#widget-cards)).

`tern.chrome.widget(id, spec)` offers widget `id`, which the bar names
`<plugin>/<id>`:

```lua
local pending: number? = nil -- set by a poll, as in the example below

tern.chrome.widget("reviews", {
	name = "Reviews",
	description = "Pull requests awaiting your review",
	icon = "branch",
	styles = { "ring", "text" },
	render = function(_pane)
		if pending == nil then
			return nil
		end
		return {
			text = tostring(pending),
			value = pending / 10,
			command = "plugin.reviews.open",
		}
	end,
})
```

`id` is a lowercase letter, then up to 31 lowercase letters, digits and
`-`. Offering the same id again replaces the widget in place; `nil` as
`spec` takes it away (a placed widget whose plugin no longer offers it draws
nothing, and the editor offers to remove it). The spec:

| Field | Required | Meaning |
| --- | --- | --- |
| `name` | yes | The widget's name in the editor's gallery. |
| `description` | no | A line under the name in the gallery. |
| `icon` | no | A Tern icon name, or one of the package's own ([`[icons]`](/notes/tern/reference/manifest/#icons)), which wins, drawn before the widget; an unknown name raises. |
| `styles` | no | The styles the user may pick, its default first: `text`, `bar`, `ring`, `graph`. Default `{ "text" }`; an unknown word raises. |
| `render` | yes | `(pane: StatusPaneInfo?) -> WidgetView?`: what the widget shows for the focused pane (`nil` when none is), a [formatter](#formatters). |

`render` returns `nil` to show nothing, or a view table:

| Field | Required | Meaning |
| --- | --- | --- |
| `text` | yes | The widget's text (may be empty). |
| `icon` | no | A Tern icon name in place of the declared one (Tern's names only). |
| `tone` | no | Color, as a segment's `tone`. |
| `title` | no | Its tooltip. |
| `command` | no | An action name run on click, as a segment's `command`. |
| `value` | no | How full the `bar` and `ring` styles draw: 0 to 1, clamped. |
| `series` | no | The `graph` style's samples, 0 to 1 each (clamped), oldest first; the newest 120 are kept. |

Every style shows `text`; `bar` and `ring` draw `value` before it (empty
without one), and `graph` draws `series` as a sparkline. A field of the
wrong type (a number for `text`, a string in `series`) fails the render.

A widget's view is cached per focused pane like any formatter's, so one that
shows more than its input (a count a process fetched, a clock) calls
`tern.chrome.refresh()` when that changes: from a `tern.timer`, a process
callback or an event handler, as in [Refreshing](#refreshing). A `graph`
widget keeps its own samples in an upvalue, appends one per tick and
returns them as `series`.

### Widgets from the host half

A window half runs where the window runs. When the focused pane is on a
remote host, its `tern.kv`, `tern.fs` and `tern.process` still act on the
window's machine, so a widget there can't show what the host keeps: a
supervisor's queue, a build server's state. Offer such a widget from
`host.luau` instead. `tern.chrome.widget` takes the same spec there; its
`render` runs on the host (the session daemon) with no pane, when the widget
is offered and after each `tern.chrome.refresh()`, and its view reaches the
widget bar of every window attached to that host, local or remote:

```lua
-- host.luau
local held = 0

tern.chrome.widget("held", {
	name = "Held runs",
	icon = "pause",
	render = function()
		return held > 0 and { text = `{held} held`, tone = "accent" } or nil
	end,
})

local function poll()
	tern.process.run({ "kata", "status", "--json" }, {}, function(result)
		held = #(tern.json.decode(result.stdout).held or {})
		tern.chrome.refresh()
		tern.timer(5000, poll)
	end)
end
poll()
```

No `cx` is needed: a timer, a process callback or a host event refreshes
it. Windows hear only views that changed. See
[Host API](/notes/tern/reference/api-host/#ternchromewidget).

Each placed widget renders as `.wg` inside `#widgetbar`:

| What | Selector |
| --- | --- |
| A plugin's widget | `#widgetbar .wg[data-plugin='<plugin>']`, also `[data-widget='<plugin>/<id>']` |
| Its style | `[data-style='text'\|'bar'\|'ring'\|'graph']` |
| Its tone | `[data-tone='…']`, present when the view sets `tone` |
| One that runs a command | `.wg.on` (`role="button"`) |
| Its parts | `.wg-ico` (icon), `.wg-bar > .wg-fill` (bar), `.wg-ring`, `.wg-graph`, `.wg-v` (text) |

A widget is as wide as its text, so a number that changes moves the widgets
after it. To hold it still, name the widest text it can show as the
`content` of its `.wg-v::before` (Tern draws that unseen, in a line of no
height) and right-align the text, as Tern's own meters do:

```css
#widgetbar .wg[data-widget='ping/latency'] .wg-v {
	text-align: right;
	&::before {
		content: '999 ms';
	}
}
```

## Status segments

Segments are the older, lighter way to show a plugin's state: every plugin's
segments for the focused pane share one widget, **Plugin segments**
(`status`), which the user places like any other. A status formatter
returns a list of segment tables:

| Field | Required | Meaning |
| --- | --- | --- |
| `text` | yes | The segment's text. |
| `icon` | no | A Tern icon name shown before the text; an unknown name shows no icon. |
| `tone` | no | Color: `accent`, `muted`, `ok`, `warn`, `error` (or `bad`) have Tern styles; any other value is only an attribute for your CSS. |
| `command` | no | An action name run on click (`"new_tab"`, `"plugin.<plugin>.<id>"`). |

A segment without `text`, or a list item that isn't a table, fails the
formatter. A `command` is parsed when the segment is clicked; one that
doesn't parse toasts `A widget's command is unknown`.

Segments render inside the `status` widget as
`#widgetbar .wg-seg[data-plugin='<plugin>']`, in plugin id order.
`data-tone` is present only when the segment sets `tone`. A segment with a
`command` gets the class `on`, `role="button"` and its action name as the
tooltip. They show only while the user's bar holds the Plugin segments
widget.

## Files pane buttons

`tern.files.button` adds a button to the Files pane's header, beside its own
tools, and runs a handler with the folder the pane shows and its selection
when it is clicked. Unlike a formatter it is not pure: the handler gets a
`cx`, as a command's does. See
[Window API](/notes/tern/reference/api-window/#ternfilesbutton).

```lua
tern.files.button({
	id = "copy-paths",
	title = "Copy selected paths",
	icon = "copy",
	run = function(files, cx)
		if #files.selection > 0 then
			cx:copy(table.concat(files.selection, "\n"))
		end
	end,
})
```

```html
<header class="ft-head">
	…
	<div class="ft-tools">
		…
		<span class="ft-plugins on">
			<button class="icon-btn ft-hb ft-rv ft-plugin" data-plugin="ID" data-id="BUTTON" title="TITLE">ICON</button>
		</span>
		<button class="icon-btn ft-hb ft-rv" title="More">…</button>
		…
	</div>
</header>
```

## Program icons

Each tab shows an icon per pane for the program it runs: an app tile on
tabs with icons, a flat symbol in text-only tabs, the palette's pane rows
and parked cards. `tern.chrome.program_icon(program, icon)` chooses another
icon for a program, and the `program_icons` setting does the same for a user:

```lua
-- Codex tabs wear OpenAI's mark instead of Codex's tile.
tern.chrome.program_icon("codex", "provider-openai")
-- Neovim (not Vim) wears a sparkle; `nil` takes a choice back.
tern.chrome.program_icon("nvim", "sparkle")
```

```json
{ "program_icons": { "codex": "provider-openai", "nvim": "sparkle" } }
```

`program` (or the setting's key) is a program key or a command name,
matched ignoring case. The program key is what Tern detected, from the
command line, the program's title or the name a surface program says
`hello` with, and what each icon carries as `data-program`. The command name
is the running command's first word without its directory (`nvim`, `npm`;
the shell's, such as `zsh`, at the prompt), what `tab.program` gives; blocks
that run no terminal (files, git, browser) have none. The keys:

| Key | Programs |
| --- | --- |
| `shell` | The shell at its prompt |
| `vim`, `helix`, `emacs`, `editor` | Vim and Neovim; Helix; Emacs; nano, micro, kakoune and other editors |
| `btop`, `htop`, `top`, `monitor` | btop; htop; top; glances, k9s and other monitors, and task-manager blocks |
| `git`, `lazygit` | git, gh, tig and git blocks; lazygit, gitui |
| `claude`, `codex`, `omp`, `hermes`, `gemini`, `copilot`, `cursor-agent`, `opencode`, `agent` | Coding agents; `agent` for the rest (aider, amp, goose) |
| `cargo`, `node`, `bun`, `deno`, `python`, `ruby`, `java`, `go`, `lua`, `php`, `elixir`, `haskell`, `swift`, `zig`, `julia` | Languages, runtimes and their tools (`node` covers npm, pnpm, vite; `python` covers pip, uv and notebook blocks) |
| `docker`, `kubernetes`, `terraform`, `nix`, `packages` | Containers, clusters, infrastructure, Nix, system package managers |
| `tmux`, `make`, `build`, `ssh`, `pager`, `database` | Multiplexers; make and just; other builds; remote logins; pagers and man; database shells and SQLite blocks |
| `file`, `screen`, `board`, `carly`, `workplane` | File, screen, board and Carly blocks, and Workplanes |
| `other` | Any other program |

A pane's icon is, first to last: its session's own icon (omp's sessions set
one), the first plugin's choice (plugins in id order) for its command name,
then for its program key, the setting's for the command name, then for the
key, and Tern's own. `icon` is any Tern icon name
([Icon names](/notes/tern/elements/data/#icon-names)), a provider's logo as
`provider:<id>` too. An app tile (`tile-*`) stands in for the card as it is;
any other icon is drawn on a blank card, and flat in text-only tabs. An
unknown name raises in `program_icon`; in the setting it is passed over.
Settings › Appearance › Program icons edits the setting as `program=icon`
pairs separated by commas.

Every icon of a pane (`.tn-dk-c` tiles, `.tn-face` faces) carries
`data-program` with its program key, and `data-icon` with the chosen icon's
name when a plugin or the setting chose one, so CSS can restyle one
program's icons whatever draws them:

```css
.tn-dk-c[data-program='codex'] { opacity: 0.6; }
```

## Global CSS

Two sources install style sheets into every window on the machine:

| Source | Sheet name | When |
| --- | --- | --- |
| Manifest `styles` | `plugin:local:<id>:styles` | At load, before the window entry runs. The files are concatenated in order (at most 256 KiB in total). Works without a window entry, and stays when the window entry fails to load. |
| `tern.css(name, source)` | `plugin:local:<id>:<name>` | When the call that made it returns: after the entry finishes loading, or after the handler that called it. |

`name` is ASCII letters, digits, `_` and `-`, and not `styles`; anything else
raises `tern.css: bad name`. Calling `tern.css` again with the same name
replaces that sheet in place, so a plugin can restyle at run time (from a
command, an event, a timer).

A remote host's plugins style your windows too: each Ready plugin on an
attached host with manifest `styles` installs as `plugin:<slot>:<id>:styles`,
where `<slot>` is the window's number for that host. Only manifest styles
travel: `tern.css` belongs to window halves, and a remote host's window
halves don't run in your windows. See [Distribution](/notes/tern/guides/distribution/#remote-hosts).

The web tab runs no Lua, so `tern.css` sheets never reach it. It installs
the manifest `styles` of the Ready plugins of the daemon that served it, as
`plugin:0:<id>:styles`, and re-installs them when that daemon's plugins
reload.

### The cascade

Plugin sheets sit after Tern's own sheets, so a rule of equal specificity
wins over Tern's. A sheet goes last the first time its name is installed and
keeps its place when replaced. A reload removes every `plugin:local:*` sheet
and installs them again, manifest styles first, then `tern.css` sheets.
Order between plugins (and between local and remote hosts' sheets) shifts
with reloads; don't depend on it, and use specificity when two plugins style
the same elements. A user's [CSS theme](/notes/tern/guides/themes/#css-themes) comes after
every plugin sheet and wins over all of them.

CSS parse errors don't raise: they are logged as `plugin style sheet has
errors` with the sheet's name.

### Useful selectors

| What | Selector |
| --- | --- |
| A plugin's widgets | `#widgetbar .wg[data-plugin='<id>']`, one with `[data-widget='<id>/<widget>']`, with `[data-style='…']`, `[data-tone='…']` and `.on` ([Widgets](#widgets)) |
| A plugin's status segments | `#widgetbar .wg-seg[data-plugin='<id>']`, with `[data-tone='…']` and `.on` |
| A plugin's Files pane buttons | `.ft-head .ft-plugin[data-plugin='<id>']`, one with `[data-id='<button>']` |
| A pane's program icon on tabs, pane rows and parked cards | `.tn-dk-c` (an app tile) and `.tn-face` (a flat symbol), with `[data-program='<key>']` ([Program icons](#program-icons)), `[data-icon='<name>']` when one was chosen, `[data-pane='<id>']` and `[data-st='waiting'\|'failed'\|'working'\|'done'\|'bell']` |
| A plugin block's regions | `.sf-main[data-surface='plugin.<plugin>.<block>']`, likewise `.sf-dock` and `.sf-layer` |
| Nodes of a block or lens view | `.sf-<kind>` (`.sf-table`, `.sf-badge`, `.sf-card`, …); `[data-role='…']` from a node's `role` prop |
| A lens block | `.sf-block[data-role='lens.plugin.<plugin>.<lens>']`, with `[data-state='running']` or `[data-state='done']` and `.failed` after a failing exit |

A plugin block's kind reaches CSS as the `data-surface` attribute of its
region elements, not as `data-role`: `data-role` belongs to the nodes inside,
which carry their own `role` props.

Give your own nodes a `role` (any node takes one) and style by it: role
names are yours, and `[data-role='myplugin.row']` won't collide with Tern's
styles. Tern's sheets color through variables such as `--accent`, `--t1` to
`--t4` (text from strongest to faintest), `--ok`, `--warn` and `--bad`;
using them keeps a plugin's styles right in light and dark themes. Paint
white text or glyphs on `--accent-fill`, the theme's accent darkened until
white reads on it; `--accent` itself is for rings, tints and borders.

### Images: `url()`

A global sheet's `url()` names a file of the plugin: a path relative to the
plugin's directory (the one holding `plugin.toml`, whatever file of `styles`
the rule is in), such as `url(icons/ts.svg)` or `url('./icons/ts.svg')`.
Tern resolves it when it installs the sheet, in manifest `styles` and
`tern.css` sheets alike, and loads it once per image however many rules and
rows use it, off the UI thread: the rows paint it once it has loaded.

- `background-image` paints SVG, PNG, JPEG, GIF, WebP, BMP, ICO and TIFF
  files (an animation's first frame), up to 4096 px a side. A raster's
  natural CSS size is its pixel size.
  `background-size`, `-position` and `-repeat` apply as usual. An SVG
  loaded this way is a separate image: the sheet styles the element that
  uses it, not the shapes inside it. Put those styles in the SVG itself.
  Its `<text>` draws with the document's fonts: the installed fonts and
  the faces the app registers (Tern's bundled fonts).
- `data:` URLs (`data:image/svg+xml,…`, base64 or percent-encoded) work
  in image properties, also in a remote host's sheets. Local fragment
  references such as `url(#id)` for a filter or mask stay as written.
- Refused, and logged once per URL as `plugin style sheet url() …` with the
  plugin id: absolute paths, other schemes (`https:`, `file:`), `..`, links
  that lead out of the plugin's directory, missing files, and any file
  `url()` in a remote host's sheets (their files are on that host). A
  refused `url()` paints nothing; the rest of its rule applies.
- The path is literal: no percent-decoding, and `?query` or `#fragment`
  is ignored.
- `url()` also works inside custom properties (`--icon: url(a.svg)` then
  `background-image: var(--icon)`): it resolves where the property is
  declared.
- `mask-image` can paint a gradient, an image from `url()`, or a local SVG
  `<mask>` referenced by `url(#id)`. To tint a monochrome icon, use its
  transparent silhouette as the mask and set `background-color` to the
  color you want. File and `data:` image masks follow the same URL rules
  as backgrounds.

### File icons

The Files pane's rows name their entry so a sheet can give each one its own
icon, the way VS Code icon themes do. Each row, `.ft-row`, and its icon box,
`.ft-ic` (14×14 px, holding the stock `svg.ico`: Tern's own icon for the
entry, Material Icon Theme's glyph in the row's text color), carry:

| Attribute | Value |
| --- | --- |
| `data-name` | The entry's name, lowercased: `cargo.lock`, `.env`, `foo.test.ts`. A compact folder chain's row (`app/tern/src`) names its last folder. |
| `data-ext` | The text after the name's last dot, lowercased, without the dot: `lock`, `ts`, `gz` for `archive.tar.gz`. Empty for folders, for dotfiles such as `.env`, and for names without a dot (`justfile`) or ending in one. |
| `data-kind` | `dir` or `file` (a link counts as what it points at). |
| `data-open` | Folders only: `true` while expanded, `false` while collapsed. |

These hold for local and remote roots alike and follow the rows as they
scroll. `.ft-ic` has `background-repeat: no-repeat`, `background-position:
center` and `background-size: contain`, so a theme sets `background-image`
and hides the stock glyph:

```css
/* every file without a better match */
.ft-ic[data-kind='file'] { background-image: url(icons/file.svg); }
/* by extension */
.ft-ic[data-kind='file'][data-ext='ts'] { background-image: url(icons/typescript.svg); }
/* by a multi-part extension: a suffix match */
.ft-ic[data-kind='file'][data-name$='.test.ts'] { background-image: url(icons/test-ts.svg); }
/* by exact name */
.ft-ic[data-kind='file'][data-name='cargo.lock'] { background-image: url(icons/lock.svg); }
/* folders, collapsed and expanded, by name */
.ft-ic[data-kind='dir'] { background-image: url(icons/folder.svg); }
.ft-ic[data-kind='dir'][data-open='true'] { background-image: url(icons/folder-open.svg); }
.ft-ic[data-kind='dir'][data-name='src'] { background-image: url(icons/folder-src.svg); }
.ft-ic[data-kind='dir'][data-name='src'][data-open='true'] { background-image: url(icons/folder-src-open.svg); }
/* hide the stock glyph wherever the theme paints */
.ft-ic[data-kind] > svg.ico { display: none; }
```

Specificity decides between matches, so order a theme from general to
specific as above, the way VS Code resolves one: exact name
(`fileNames`, `folderNames` / `folderNamesExpanded`), then the longest
matching suffix (`$=` on `data-name`), then the extension
(`fileExtensions`), then the default (`file`, `folder` / `folderExpanded`).
Each attribute adds the same specificity, so give a more specific rule an
extra attribute (`[data-kind='file']`) or put it later in the sheet. Match
names lowercased: the attributes are. Generating the sheet from an icon
theme's JSON is a loop over its maps; a theme of a thousand rules costs only
the icons the visible rows use.

## Worked examples

### Tab and window titles

```lua
local function basename(path: string): string
	return string.match(path, "([^/]+)/*$") or path
end

tern.chrome.tab_title(function(tab)
	if tab.name then
		return nil
	end
	local cwd = tab.cwd or ""
	local dir = if cwd == "" then "~" else basename(cwd)
	local label = if tab.program == "" then dir else dir .. " · " .. tab.program
	if tab.panes > 1 then
		label ..= string.format(" (%d)", tab.panes)
	end
	return label
end)

tern.chrome.window_title(function(win)
	if win.tab == nil then
		return nil
	end
	return win.space .. " — " .. win.tab
end)
```

### A segment from the focused directory

The segment depends only on `pane.cwd`, which is part of the input, so the
cache is exactly right: the file is read once per directory.

```lua
local function first_word(path: string): string?
	if not tern.fs.exists(path) then
		return nil
	end
	local ok, text = pcall(tern.fs.read, path)
	if not ok then
		return nil
	end
	return string.match(text, "^%s*(%S+)")
end

tern.chrome.status(function(pane)
	local cwd = pane.cwd
	if cwd == nil or cwd == "" then
		return nil
	end
	local version = first_word(cwd .. "/.nvmrc")
	if version == nil then
		return nil
	end
	return { { text = "node " .. version, tone = "muted" } }
end)
```

### A segment fed by a process

This plugin polls `gh` every minute for the number of pull requests awaiting
review, and calls `tern.chrome.refresh()` after each answer so the segment
shows the new count. Clicking the segment runs the plugin's command.

```lua
local pending: number? = nil

local function segments(_pane: PaneInfo): { StatusSegment }?
	if pending == nil or pending == 0 then
		return nil
	end
	return {
		{ text = tostring(pending) .. " to review", icon = "branch", tone = "accent", command = "plugin.reviews.open" },
	}
end

local function poll()
	tern.process.run({ "gh", "search", "prs", "--review-requested=@me", "--state=open", "--json", "number" }, { timeout_ms = 15000 }, function(result, _cx)
		if result.status == 0 then
			local ok, list = pcall(tern.json.decode, result.stdout)
			if ok then
				pending = #list
				tern.chrome.refresh() -- drops the cached segments and redraws
			end
		end
		tern.timer(60000, poll)
	end)
end

tern.chrome.status(segments)
tern.command({
	id = "open",
	title = "Open review queue",
	run = function(cx)
		cx:open("https://github.com/pulls/review-requested")
	end,
})
poll()
```

`tern.process.run` raises on iOS; a plugin meant for iPad checks
`tern.runtime.os` first. See [Files, Processes, and Storage](/notes/tern/guides/io/).

### Styling segments, a widget and a block

`plugin.toml`:

```toml
styles = ["reviews.css"]
```

`reviews.css`:

```css
#widgetbar .wg-seg[data-plugin='reviews'] {
	padding: 0 6px;
	border-radius: 4px;
	background: var(--accent-fill);
	color: white;
}

#widgetbar .wg[data-widget='reviews/reviews'] .wg-ring {
	color: var(--warn);
}

.sf-main[data-surface='plugin.reviews.queue'] [data-role='reviews.stale'] {
	color: var(--t4);
}
```

And a sheet the window half switches at run time:

```lua
local compact = false

tern.command({
	id = "compact",
	title = "Toggle compact review rows",
	run = function(_cx)
		compact = not compact
		tern.css("density", if compact then ".sf-main[data-surface='plugin.reviews.queue'] .sf-item { min-height: var(--sf-lh); }" else "")
	end,
})
```

## See also

- [Building Views](/notes/tern/guides/views/): node kinds, `role` and `tone` props.
- [Styling Views](/notes/tern/styles/): the hooks of view nodes,
  [CSS variables](/notes/tern/styles/variables/) and [supported CSS](/notes/tern/styles/css/).
- [Commands, Keys, and Overrides](/notes/tern/guides/commands/#action-names): action names
  for segment `command`s.
- [Window API](/notes/tern/reference/api-window/): `TabInfo`, `PaneInfo`,
  `StatusSegment`, `WidgetSpec`, `WidgetView`.
- [Limits](/notes/tern/reference/limits/): budgets and the styles size limit.
- [Custom Themes](/notes/tern/guides/themes/): recolor and restyle Tern, its terminal palette
  included, with a CSS file instead of a plugin.
